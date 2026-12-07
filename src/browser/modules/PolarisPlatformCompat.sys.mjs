/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_ENABLED = "polaris.chzzk.direct_1080p.enabled";
const ALLOWED_HOST_SUFFIXES = [".navercdn.com", ".pstatic.net", ".akamaized.net"];
const HLS_480P_PATTERN = /^(.*)480p(.*\.m3u8.*)$/;

/**
 * Redirects matching 480p HLS manifest XHR requests on approved CDN hosts
 * to 1080p when polaris.chzzk.direct_1080p.enabled is true.
 */
export const PolarisPlatformCompat = {
  _initialized: false,
  _enabled: false,

  init() {
    if (this._initialized) {
      return;
    }
    this._initialized = true;
    this._reloadPrefs();

    Services.prefs.addObserver(PREF_ENABLED, this);
    Services.obs.addObserver(this, "http-on-modify-request");
    Services.obs.addObserver(this, "xpcom-shutdown");
  },

  uninit() {
    if (!this._initialized) {
      return;
    }
    this._initialized = false;

    try {
      Services.prefs.removeObserver(PREF_ENABLED, this);
    } catch {}
    try {
      Services.obs.removeObserver(this, "http-on-modify-request");
    } catch {}
    try {
      Services.obs.removeObserver(this, "xpcom-shutdown");
    } catch {}
  },

  _reloadPrefs() {
    this._enabled = Services.prefs.getBoolPref(PREF_ENABLED, false);
  },

  observe(subject, topic) {
    if (topic === "nsPref:changed") {
      this._reloadPrefs();
      return;
    }

    if (topic === "xpcom-shutdown") {
      this.uninit();
      return;
    }

    if (topic !== "http-on-modify-request" || !this._enabled) {
      return;
    }

    let channel;
    try {
      channel = subject.QueryInterface(Ci.nsIHttpChannel);
    } catch {
      return;
    }

    try {
      if (
        channel.loadInfo?.externalContentPolicyType !==
        Ci.nsIContentPolicy.TYPE_XMLHTTPREQUEST
      ) {
        return;
      }

      const uri = channel.URI;
      const host = (uri?.asciiHost || "").toLowerCase();
      if (!ALLOWED_HOST_SUFFIXES.some(suffix => host.endsWith(suffix))) {
        return;
      }

      const spec = uri?.spec;
      if (!spec || spec.includes("1080p")) {
        return;
      }

      const match = HLS_480P_PATTERN.exec(spec);
      if (!match) {
        return;
      }

      const targetSpec = `${match[1]}1080p${match[2]}`;
      const targetURI = Services.io.newURI(targetSpec);
      channel.redirectTo(targetURI);
    } catch {}
  },
};
