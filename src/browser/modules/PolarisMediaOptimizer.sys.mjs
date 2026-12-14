/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_AD_SHIELD_ENABLED = "polaris.media.ad_shield.enabled";
const PREF_MEDIA_BLOCK_RULES = "polaris.media.media_block_rules";

function hostMatches(host, allowedList) {
  if (!host || !Array.isArray(allowedList)) {
    return false;
  }
  const normalized = host.toLowerCase();
  for (const rawTarget of allowedList) {
    if (typeof rawTarget !== "string") {
      continue;
    }
    const target = rawTarget.trim().toLowerCase();
    if (!target) {
      continue;
    }
    if (normalized === target || normalized.endsWith("." + target)) {
      return true;
    }
  }
  return false;
}

function getPrincipalHost(principal) {
  if (!principal) {
    return "";
  }
  try {
    return (principal.asciiHost || principal.URI?.asciiHost || "").toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Generic media optimization and config-driven TYPE_MEDIA request blocker.
 * Rule-based HLS URI rewriting executes in C++ (nsHttpChannel::AsyncOpen),
 * while page hooks and player helpers run in PolarisMediaOptimizerChild.
 */
class PolarisMediaOptimizerImpl {
  #initialized = false;
  #adShieldEnabled = false;
  #mediaBlockRules = [];

  init() {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;
    this.#reloadPrefs();
    Services.prefs.addObserver(PREF_AD_SHIELD_ENABLED, this);
    Services.prefs.addObserver(PREF_MEDIA_BLOCK_RULES, this);
    Services.obs.addObserver(this, "http-on-modify-request");
  }

  uninit() {
    if (!this.#initialized) {
      return;
    }
    this.#initialized = false;
    try {
      Services.prefs.removeObserver(PREF_AD_SHIELD_ENABLED, this);
      Services.prefs.removeObserver(PREF_MEDIA_BLOCK_RULES, this);
      Services.obs.removeObserver(this, "http-on-modify-request");
    } catch {}
  }

  #reloadPrefs() {
    this.#adShieldEnabled = Services.prefs.getBoolPref(
      PREF_AD_SHIELD_ENABLED,
      false
    );
    const raw = Services.prefs.getStringPref(PREF_MEDIA_BLOCK_RULES, "");
    if (!raw) {
      this.#mediaBlockRules = [];
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      this.#mediaBlockRules = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.#mediaBlockRules = [];
    }
  }

  observe(subject, topic) {
    if (topic === "nsPref:changed") {
      this.#reloadPrefs();
      return;
    }
    if (topic !== "http-on-modify-request") {
      return;
    }
    if (!this.#adShieldEnabled || !this.#mediaBlockRules.length) {
      return;
    }

    let channel;
    try {
      channel = subject.QueryInterface(Ci.nsIHttpChannel);
    } catch {
      return;
    }

    const loadInfo = channel.loadInfo;
    if (
      !loadInfo ||
      loadInfo.externalContentPolicyType !== Ci.nsIContentPolicy.TYPE_MEDIA
    ) {
      return;
    }

    const initiatorHost =
      getPrincipalHost(loadInfo.triggeringPrincipal) ||
      getPrincipalHost(loadInfo.loadingPrincipal);
    if (!initiatorHost) {
      return;
    }

    let spec = "";
    let reqHost = "";
    try {
      spec = channel.URI.spec;
      reqHost = (channel.URI.asciiHost || "").toLowerCase();
    } catch {
      return;
    }

    for (const rule of this.#mediaBlockRules) {
      if (!rule || !hostMatches(initiatorHost, rule.initiatorHosts)) {
        continue;
      }
      if (
        Array.isArray(rule.allowSubstrings) &&
        rule.allowSubstrings.some(s => s && spec.includes(s))
      ) {
        return;
      }
      const blockedByHost =
        Array.isArray(rule.blockHosts) && hostMatches(reqHost, rule.blockHosts);
      const blockedBySub =
        Array.isArray(rule.blockSubstrings) &&
        rule.blockSubstrings.some(s => s && spec.includes(s));
      if (blockedByHost || blockedBySub) {
        try {
          channel.cancel(Cr.NS_BINDING_ABORTED);
        } catch {}
        return;
      }
    }
  }
}

export const PolarisMediaOptimizer = new PolarisMediaOptimizerImpl();
