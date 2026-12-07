/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_ENABLED = "polaris.compat.platform_override.enabled";
const HLS_480P_PATTERN = /^(.*)480p(.*\.m3u8.*)$/;

/**
 * Redirects matching 480p HLS manifest requests to 1080p when Polaris
 * streaming compatibility mode is enabled.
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

    let spec;
    try {
      spec = channel.URI?.spec;
    } catch {
      return;
    }

    if (!spec || spec.includes("1080p")) {
      return;
    }

    const match = HLS_480P_PATTERN.exec(spec);
    if (!match) {
      return;
    }

    try {
      const targetSpec = `${match[1]}1080p${match[2]}`;
      const targetURI = Services.io.newURI(targetSpec);
      channel.redirectTo(targetURI);
    } catch {}
  },
};
