/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_BRANCH = "polaris.compat.platform_override.";
const PREF_ENABLED = "polaris.compat.platform_override.enabled";
const PREF_TARGET_DOMAINS = "polaris.compat.platform_override.target_domains";
const PREF_PROFILE = "polaris.compat.platform_override.profile";

const DOMAIN_PATH_PREFIXES = {
  "apis.naver.com": ["/service/", "/nng_main/"],
};

function getGeckoMajorVersion() {
  const ver = Services.appinfo?.platformVersion || "153.0";
  const match = /^(\d+)/.exec(ver);
  return match ? match[1] : "153";
}

/**
 * Returns the platform override profile definition for the requested profile name.
 */
export function getPlatformProfile(profileName = "linux_x86_64") {
  const major = getGeckoMajorVersion();
  const normalized = (profileName || "linux_x86_64").trim().toLowerCase();

  const profiles = {
    linux_x86_64: {
      userAgent: `Mozilla/5.0 (X11; Linux x86_64; rv:${major}.0) Gecko/20100101 Firefox/${major}.0`,
      platform: "Linux x86_64",
      oscpu: "Linux x86_64",
      secChUaPlatform: '"Linux"',
    },
    macos_arm64: {
      userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:${major}.0) Gecko/20100101 Firefox/${major}.0`,
      platform: "MacIntel",
      oscpu: "Intel Mac OS X 10.15",
      secChUaPlatform: '"macOS"',
    },
    macos_x86_64: {
      userAgent: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:${major}.0) Gecko/20100101 Firefox/${major}.0`,
      platform: "MacIntel",
      oscpu: "Intel Mac OS X 10.15",
      secChUaPlatform: '"macOS"',
    },
  };

  return profiles[normalized] || profiles.linux_x86_64;
}

/**
 * Parses a comma-separated list of domain patterns into normalized lowercase hostnames.
 */
export function parseTargetDomains(csv) {
  if (!csv || typeof csv !== "string") {
    return [];
  }
  return csv
    .split(",")
    .map(entry => entry.trim().toLowerCase().replace(/^\.+/, ""))
    .filter(Boolean);
}

/**
 * Returns true if host matches or is a subdomain of any configured target domain.
 */
export function matchesTargetDomain(host, domains) {
  if (!host || !domains?.length) {
    return false;
  }
  const normalizedHost = host.toLowerCase();
  return domains.some(
    domain => normalizedHost === domain || normalizedHost.endsWith(`.${domain}`)
  );
}

/**
 * Checks host matching against target domains and applies domain-specific
 * path prefix restrictions (e.g. apis.naver.com -> /service/, /nng_main/).
 */
export function matchesTargetRequest(host, pathname, domains) {
  if (!matchesTargetDomain(host, domains)) {
    return false;
  }
  const normalizedHost = host.toLowerCase();
  for (const [domain, prefixes] of Object.entries(DOMAIN_PATH_PREFIXES)) {
    if (normalizedHost === domain || normalizedHost.endsWith(`.${domain}`)) {
      return (
        typeof pathname === "string" &&
        prefixes.some(prefix => pathname.startsWith(prefix))
      );
    }
  }
  return true;
}

/**
 * Rewrites User-Agent and Sec-CH-UA-Platform request headers for matching
 * streaming compatibility domains when enabled.
 */
export const PolarisPlatformCompat = {
  _initialized: false,
  _enabled: false,
  _targetDomains: [],
  _profileName: "linux_x86_64",

  init() {
    if (this._initialized) {
      return;
    }
    this._initialized = true;
    this._reloadPrefs();

    Services.prefs.addObserver(PREF_BRANCH, this);
    Services.obs.addObserver(this, "http-on-modify-request");
    Services.obs.addObserver(this, "xpcom-shutdown");
  },

  uninit() {
    if (!this._initialized) {
      return;
    }
    this._initialized = false;

    try {
      Services.prefs.removeObserver(PREF_BRANCH, this);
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
    this._targetDomains = parseTargetDomains(
      Services.prefs.getStringPref(PREF_TARGET_DOMAINS, "chzzk.naver.com,apis.naver.com")
    );
    this._profileName = Services.prefs.getStringPref(PREF_PROFILE, "linux_x86_64");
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

    let host;
    let path = "";
    try {
      host = channel.URI?.host;
      path = channel.URI?.filePath || channel.URI?.pathQueryRef || "";
    } catch {
      return;
    }

    if (!matchesTargetRequest(host, path, this._targetDomains)) {
      return;
    }

    const profile = getPlatformProfile(this._profileName);
    channel.setRequestHeader("User-Agent", profile.userAgent, false);
    channel.setRequestHeader("Sec-CH-UA-Platform", profile.secChUaPlatform, false);
  },
};
