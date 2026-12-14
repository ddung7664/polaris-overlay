/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  EveryWindow: "resource:///modules/EveryWindow.sys.mjs",
  setTimeout: "resource://gre/modules/Timer.sys.mjs",
});

const PREF_TENDER_ENABLED = "polaris.tender.enabled";
const PREF_TENDER_MODE = "polaris.tender.mode";
const PREF_TENDER_BROWSER = "polaris.tender.browser";
const PREF_TENDER_CUSTOM_PATH = "polaris.tender.custom_path";
const PREF_TENDER_CLOSE_TAB = "polaris.tender.close_tab_on_handoff";
const PREF_TENDER_SITES = "polaris.tender.sites";
const PREF_TENDER_CUSTOM_HOSTS = "polaris.tender.custom_hosts";
const PREF_TENDER_AUTO_HOSTS = "polaris.tender.auto_hosts";

const NOTIFICATION_VALUE = "polaris-tender-handoff";
const LAUNCH_COOLDOWN_MS = 500;

const AlertNotification = Components.Constructor(
  "@mozilla.org/alert-notification;1",
  "nsIAlertNotification",
  "initWithObject"
);

const DEFAULT_SITES = [
  { id: "netflix", name: "Netflix", hosts: ["netflix.com"], enabled: true },
  { id: "disneyplus", name: "Disney+", hosts: ["disneyplus.com"], enabled: true },
  { id: "tving", name: "TVING", hosts: ["tving.com"], enabled: true },
  { id: "wavve", name: "Wavve", hosts: ["wavve.com"], enabled: true },
  { id: "coupangplay", name: "Coupang Play", hosts: ["coupangplay.com"], enabled: true },
  { id: "watcha", name: "WATCHA", hosts: ["watcha.com"], enabled: true },
  { id: "appletv", name: "Apple TV+", hosts: ["tv.apple.com"], enabled: true },
  { id: "primevideo", name: "Prime Video", hosts: ["primevideo.com"], enabled: true },
];

const BROWSER_CANDIDATES = [
  {
    id: "chrome",
    label: "Google Chrome",
    exe: "chrome.exe",
    relPaths: ["Google\\Chrome\\Application\\chrome.exe"],
  },
  {
    id: "edge",
    label: "Microsoft Edge",
    exe: "msedge.exe",
    relPaths: ["Microsoft\\Edge\\Application\\msedge.exe"],
  },
  {
    id: "whale",
    label: "Naver Whale",
    exe: "whale.exe",
    relPaths: ["Naver\\Naver Whale\\Application\\whale.exe"],
  },
  {
    id: "brave",
    label: "Brave",
    exe: "brave.exe",
    relPaths: ["BraveSoftware\\Brave-Browser\\Application\\brave.exe"],
  },
];

function normalizeHostPattern(raw) {
  if (!raw || typeof raw !== "string") {
    return "";
  }
  let s = raw.trim().toLowerCase();
  if (!s) {
    return "";
  }
  s = s.replace(/^https?:\/\//, "");
  s = s.replace(/^\*\./, "");
  s = s.split("/")[0].split("?")[0].split("#")[0];
  s = s.split(":")[0];
  return s.replace(/^\.+|\.+$/g, "");
}

function hostMatches(host, pattern) {
  if (!host || !pattern) {
    return false;
  }
  return host === pattern || host.endsWith("." + pattern);
}

function createLocalFile(path) {
  if (!path) {
    return null;
  }
  try {
    const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    file.initWithPath(path);
    if (file.exists() && file.isFile() && file.isExecutable()) {
      if (
        Services.appinfo.OS === "WINNT" &&
        !file.leafName.toLowerCase().endsWith(".exe")
      ) {
        return null;
      }
      return file;
    }
  } catch {
    // Ignore invalid file path.
  }
  return null;
}

function readWindowsAppPath(exeName) {
  if (Services.appinfo.OS !== "WINNT") {
    return "";
  }
  const roots = [
    Ci.nsIWindowsRegKey.ROOT_KEY_LOCAL_MACHINE,
    Ci.nsIWindowsRegKey.ROOT_KEY_CURRENT_USER,
  ];
  const subKey = `SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exeName}`;
  for (const root of roots) {
    const regKey = Cc["@mozilla.org/windows-registry-key;1"].createInstance(
      Ci.nsIWindowsRegKey
    );
    try {
      regKey.open(root, subKey, Ci.nsIWindowsRegKey.ACCESS_READ);
      if (regKey.hasValue("")) {
        const val = regKey.readStringValue("").replace(/^"|"$/g, "").trim();
        if (val) {
          return val;
        }
      }
    } catch {
      // Registry entry absent or inaccessible.
    } finally {
      try {
        regKey.close();
      } catch {
        // Ignore close errors.
      }
    }
  }
  return "";
}

function findBrowserExecutable(browserDef) {
  if (Services.appinfo.OS !== "WINNT") {
    return null;
  }
  const regPath = readWindowsAppPath(browserDef.exe);
  const regFile = createLocalFile(regPath);
  if (regFile) {
    return regFile;
  }

  const env = Services.env;
  const baseDirs = [
    env.get("ProgramFiles"),
    env.get("ProgramFiles(x86)"),
    env.get("LocalAppData"),
  ].filter(Boolean);

  for (const base of baseDirs) {
    for (const rel of browserDef.relPaths) {
      const candidate = createLocalFile(`${base}\\${rel}`);
      if (candidate) {
        return candidate;
      }
    }
  }
  return null;
}

function isPolarisDefaultBrowser() {
  try {
    const shell = Cc["@mozilla.org/browser/shell-service;1"]?.getService(
      Ci.nsIShellService
    );
    return Boolean(shell?.isDefaultBrowser(false, false));
  } catch {
    return false;
  }
}

function isEmptyTabURI(uri) {
  if (!uri) {
    return true;
  }
  const spec = uri.spec;
  return (
    spec === "about:blank" ||
    spec === "about:newtab" ||
    spec === "about:home" ||
    spec.startsWith("chrome://browser/content/newtab/starmap.html")
  );
}

/**
 * Polaris Tender: detects Widevine VMP-restricted OTT URLs and hands them off
 * to a signed external browser (Chrome, Edge, Whale, Brave, or system default).
 */
class PolarisTenderImpl {
  #initialized = false;
  #enabled = true;
  #mode = "ask";
  #browserPref = "auto";
  #customPath = "";
  #closeTabOnHandoff = true;
  #sites = DEFAULT_SITES;
  #customHosts = [];
  #autoHosts = new Set();

  #sessionBypassHosts = new Set();
  #recentLaunches = new WeakMap();
  #askTokens = new WeakMap();
  #l10n = null;

  #prefObserver = {
    observe: () => {
      this.#loadPrefs();
      this.#syncRegistration();
    },
  };

  init() {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;
    this.#l10n = new Localization(["browser/preferences/polaris-tender.ftl"], false);
    this.#loadPrefs();

    for (const pref of [
      PREF_TENDER_ENABLED,
      PREF_TENDER_MODE,
      PREF_TENDER_BROWSER,
      PREF_TENDER_CUSTOM_PATH,
      PREF_TENDER_CLOSE_TAB,
      PREF_TENDER_SITES,
      PREF_TENDER_CUSTOM_HOSTS,
      PREF_TENDER_AUTO_HOSTS,
    ]) {
      Services.prefs.addObserver(pref, this.#prefObserver);
    }

    this.#syncRegistration();
  }

  #loadPrefs() {
    this.#enabled = Services.prefs.getBoolPref(PREF_TENDER_ENABLED, true);
    const mode = Services.prefs.getStringPref(PREF_TENDER_MODE, "ask");
    this.#mode = mode === "auto" ? "auto" : "ask";
    this.#browserPref = Services.prefs.getStringPref(PREF_TENDER_BROWSER, "auto");
    this.#customPath = Services.prefs.getStringPref(PREF_TENDER_CUSTOM_PATH, "").trim();
    this.#closeTabOnHandoff = Services.prefs.getBoolPref(
      PREF_TENDER_CLOSE_TAB,
      true
    );

    const rawSites = Services.prefs.getStringPref(PREF_TENDER_SITES, "").trim();
    if (rawSites) {
      try {
        const parsed = JSON.parse(rawSites);
        if (Array.isArray(parsed)) {
          this.#sites = parsed.filter(
            item => item && typeof item === "object" && Array.isArray(item.hosts)
          );
        } else {
          this.#sites = DEFAULT_SITES;
        }
      } catch {
        this.#sites = DEFAULT_SITES;
      }
    } else {
      this.#sites = DEFAULT_SITES;
    }

    const rawCustomHosts = Services.prefs.getStringPref(
      PREF_TENDER_CUSTOM_HOSTS,
      ""
    );
    this.#customHosts = rawCustomHosts
      .split(/[\s,;]+/)
      .map(normalizeHostPattern)
      .filter(Boolean);

    const rawAutoHosts = Services.prefs.getStringPref(PREF_TENDER_AUTO_HOSTS, "");
    this.#autoHosts = new Set(
      rawAutoHosts
        .split(/[\s,;]+/)
        .map(normalizeHostPattern)
        .filter(Boolean)
    );
  }

  #progressListenerRegistered = false;

  #syncRegistration() {
    if (this.#enabled && !this.#progressListenerRegistered) {
      this.#progressListenerRegistered = true;
      lazy.EveryWindow.registerCallback(
        "polaris-tender",
        win => {
          win.gBrowser?.addTabsProgressListener(this);
        },
        win => {
          win.gBrowser?.removeTabsProgressListener(this);
        }
      );
    } else if (!this.#enabled && this.#progressListenerRegistered) {
      this.#progressListenerRegistered = false;
      lazy.EveryWindow.unregisterCallback("polaris-tender");
    }
  }

  getDefaultSites() {
    return DEFAULT_SITES.map(site => ({
      ...site,
      hosts: [...site.hosts],
    }));
  }

  getAvailableBrowsers() {
    const found = [];
    for (const def of BROWSER_CANDIDATES) {
      const file = findBrowserExecutable(def);
      if (file) {
        found.push({
          id: def.id,
          label: def.label,
          path: file.path,
        });
      }
    }
    return found;
  }

  #resolveTargetBrowser() {
    const pref = this.#browserPref;
    if (pref === "custom") {
      const file = createLocalFile(this.#customPath);
      if (file) {
        return { type: "process", file, label: file.leafName };
      }
      return { type: "error", reason: "custom-not-found", label: "Custom" };
    }

    if (pref === "default") {
      if (isPolarisDefaultBrowser()) {
        return { type: "error", reason: "self-default", label: "System Default" };
      }
      return { type: "protocol", label: "System Default" };
    }

    if (pref !== "auto") {
      const specific = BROWSER_CANDIDATES.find(b => b.id === pref);
      if (specific) {
        const file = findBrowserExecutable(specific);
        if (file) {
          return { type: "process", file, label: specific.label };
        }
        return { type: "error", reason: "browser-not-found", label: specific.label };
      }
    }

    for (const candidate of BROWSER_CANDIDATES) {
      const file = findBrowserExecutable(candidate);
      if (file) {
        return { type: "process", file, label: candidate.label };
      }
    }

    if (!isPolarisDefaultBrowser()) {
      return { type: "protocol", label: "System Default" };
    }

    return { type: "error", reason: "no-browser-found", label: "" };
  }

  launchUrl(url) {
    let uri;
    try {
      uri = Services.io.newURI(url);
    } catch {
      return { ok: false, reason: "invalid-uri" };
    }

    if (!uri.schemeIs("http") && !uri.schemeIs("https")) {
      return { ok: false, reason: "unsupported-scheme" };
    }

    const target = this.#resolveTargetBrowser();
    if (target.type === "error") {
      return { ok: false, reason: target.reason, browserLabel: target.label };
    }

    if (target.type === "process") {
      try {
        const process = Cc["@mozilla.org/process/util;1"].createInstance(
          Ci.nsIProcess
        );
        process.init(target.file);
        const args = [uri.spec];
        process.runw(false, args, args.length);
        return { ok: true, browserLabel: target.label };
      } catch (err) {
        console.error("PolarisTender process launch failed:", err);
        return { ok: false, reason: "launch-failed", browserLabel: target.label };
      }
    }

    try {
      const extProto = Cc[
        "@mozilla.org/uriloader/external-protocol-service;1"
      ].getService(Ci.nsIExternalProtocolService);
      extProto.loadURI(uri);
      return { ok: true, browserLabel: target.label };
    } catch (err) {
      console.error("PolarisTender external protocol failed:", err);
      return { ok: false, reason: "launch-failed", browserLabel: target.label };
    }
  }

  #matchUri(uri) {
    if (!uri || (!uri.schemeIs("http") && !uri.schemeIs("https"))) {
      return null;
    }
    let host;
    try {
      host = uri.host.toLowerCase();
    } catch {
      return null;
    }
    if (!host) {
      return null;
    }

    for (const bypass of this.#sessionBypassHosts) {
      if (hostMatches(host, bypass)) {
        return null;
      }
    }

    for (const site of this.#sites) {
      if (!site.enabled) {
        continue;
      }
      for (const rawPattern of site.hosts) {
        const pattern = normalizeHostPattern(rawPattern);
        if (hostMatches(host, pattern)) {
          return {
            name: site.name || pattern,
            host,
            pattern,
            isAuto: this.#mode === "auto" || this.#isAutoHost(host),
          };
        }
      }
    }

    for (const pattern of this.#customHosts) {
      if (hostMatches(host, pattern)) {
        return {
          name: pattern,
          host,
          pattern,
          isAuto: this.#mode === "auto" || this.#isAutoHost(host),
        };
      }
    }

    return null;
  }

  #isAutoHost(host) {
    for (const pattern of this.#autoHosts) {
      if (hostMatches(host, pattern)) {
        return true;
      }
    }
    return false;
  }

  #addAutoHost(pattern) {
    const normalized = normalizeHostPattern(pattern);
    if (!normalized) {
      return;
    }
    this.#autoHosts.add(normalized);
    Services.prefs.setStringPref(
      PREF_TENDER_AUTO_HOSTS,
      Array.from(this.#autoHosts).join(", ")
    );
  }

  #isRecentlyLaunched(aBrowser, host) {
    const prev = this.#recentLaunches.get(aBrowser);
    if (!prev) {
      return false;
    }
    return prev.host === host && Date.now() - prev.ts < LAUNCH_COOLDOWN_MS;
  }

  #markLaunched(aBrowser, host) {
    this.#recentLaunches.set(aBrowser, { host, ts: Date.now() });
  }

  onStateChange(aBrowser, aWebProgress, aRequest, aStateFlags, _aStatus) {
    if (!this.#enabled || !aWebProgress?.isTopLevel) {
      return;
    }
    const isStart =
      (aStateFlags & Ci.nsIWebProgressListener.STATE_START) &&
      (aStateFlags & Ci.nsIWebProgressListener.STATE_IS_REQUEST) &&
      (aStateFlags & Ci.nsIWebProgressListener.STATE_IS_DOCUMENT);
    if (!isStart || !aRequest) {
      return;
    }

    let uri;
    try {
      uri = aRequest.QueryInterface(Ci.nsIChannel).URI;
    } catch {
      return;
    }

    const match = this.#matchUri(uri);
    if (!match || !match.isAuto) {
      return;
    }

    if (this.#isRecentlyLaunched(aBrowser, match.host)) {
      return;
    }
    this.#markLaunched(aBrowser, match.host);

    const prevUri = aBrowser.currentURI;
    const wasEmptyTab = isEmptyTabURI(prevUri) && !aBrowser.canGoBack;

    const result = this.launchUrl(uri.spec);
    if (!result.ok) {
      lazy.setTimeout(() => {
        this.#showErrorBanner(aBrowser, match, result.reason).catch(e =>
          console.error(e)
        );
      }, 0);
      return;
    }

    try {
      aRequest.cancel(Cr.NS_BINDING_ABORTED);
      aBrowser.stop();
    } catch {
      // Ignore cancel errors if request already completed.
    }

    const tabbrowser = aBrowser.getTabBrowser?.();
    const tab = tabbrowser?.getTabForBrowser?.(aBrowser);
    if (wasEmptyTab && this.#closeTabOnHandoff && tabbrowser && tab) {
      this.#cleanupTabAfterHandoff(aBrowser, match, result.browserLabel);
      return;
    }

    lazy.setTimeout(() => {
      this.#showLaunchedBanner(
        aBrowser,
        match,
        uri.spec,
        result.browserLabel
      ).catch(e => console.error(e));
    }, 0);
  }

  onLocationChange(aBrowser, aWebProgress, _aRequest, aLocation, aFlags) {
    if (!this.#enabled || !aWebProgress?.isTopLevel) {
      return;
    }
    if (aFlags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT) {
      return;
    }

    const match = this.#matchUri(aLocation);
    if (!match || match.isAuto) {
      return;
    }

    this.#showAskBanner(aBrowser, match, aLocation.spec).catch(e =>
      console.error(e)
    );
  }

  #cleanupTabAfterHandoff(aBrowser, match, browserLabel) {
    if (!this.#closeTabOnHandoff) {
      return;
    }
    this.#notifyToast(match.name, browserLabel).catch(e =>
      console.error(e)
    );
    const tabbrowser = aBrowser.getTabBrowser?.();
    const tab = tabbrowser?.getTabForBrowser?.(aBrowser);
    if (!tabbrowser || !tab) {
      return;
    }
    lazy.setTimeout(() => {
      try {
        if (tab.closing) {
          return;
        }
        if (tabbrowser.tabs.length > 1) {
          tabbrowser.removeTab(tab);
        } else {
          this.#recentLaunches.delete(aBrowser);
          aBrowser.loadURI(Services.io.newURI("about:newtab"), {
            triggeringPrincipal:
              Services.scriptSecurityManager.getSystemPrincipal(),
          });
        }
      } catch (e) {
        console.error(e);
      }
    }, 0);
  }

  async #formatMsg(id, args = {}) {
    try {
      return await this.#l10n.formatValue(id, args);
    } catch {
      return id;
    }
  }

  async #notifyToast(siteName, browserLabel) {
    const title = await this.#formatMsg("polaris-tender-toast-title");
    const body = await this.#formatMsg("polaris-tender-toast-body", {
      site: siteName,
      browser: browserLabel || "External Browser",
    });
    try {
      const alerts = Cc["@mozilla.org/alerts-service;1"].getService(
        Ci.nsIAlertsService
      );
      alerts.showAlert(
        new AlertNotification({
          imageURL: "chrome://branding/content/icon48.png",
          title,
          text: body,
          name: "polaris-tender-handoff",
        })
      );
    } catch (err) {
      console.error("PolarisTender toast failed:", err);
    }
  }

  async #showAskBanner(aBrowser, match, url) {
    const tabbrowser = aBrowser.getTabBrowser?.();
    if (!tabbrowser) {
      return;
    }
    const notificationBox = tabbrowser.getNotificationBox(aBrowser);
    if (!notificationBox) {
      return;
    }

    const existing = notificationBox.getNotificationWithValue(NOTIFICATION_VALUE);
    if (existing && existing.getAttribute("data-tender-pattern") === match.pattern) {
      return;
    }

    const token = (this.#askTokens.get(aBrowser) || 0) + 1;
    this.#askTokens.set(aBrowser, token);

    const target = this.#resolveTargetBrowser();
    const browserLabel = target.label || "External Browser";

    const message = await this.#formatMsg("polaris-tender-banner-ask", {
      site: match.name,
      browser: browserLabel,
    });
    const openLabel = await this.#formatMsg("polaris-tender-banner-open");
    const alwaysLabel = await this.#formatMsg("polaris-tender-banner-always");
    const ignoreLabel = await this.#formatMsg("polaris-tender-banner-ignore");

    if (this.#askTokens.get(aBrowser) !== token) {
      return;
    }
    const stale = notificationBox.getNotificationWithValue(NOTIFICATION_VALUE);
    if (stale) {
      notificationBox.removeNotification(stale);
    }

    const notif = await notificationBox.appendNotification(
      NOTIFICATION_VALUE,
      {
        label: message,
        image: "chrome://branding/content/icon16.png",
        priority: notificationBox.PRIORITY_INFO_HIGH,
      },
      [
        {
          label: openLabel,
          isDefault: true,
          callback: () => {
            const cur = aBrowser.currentURI;
            const targetUrl =
              cur && (cur.schemeIs("http") || cur.schemeIs("https"))
                ? cur.spec
                : url;
            const res = this.launchUrl(targetUrl);
            if (!res.ok) {
              this.#showErrorBanner(aBrowser, match, res.reason).catch(e =>
                console.error(e)
              );
              return;
            }
            this.#cleanupTabAfterHandoff(aBrowser, match, res.browserLabel);
          },
        },
        {
          label: alwaysLabel,
          callback: () => {
            this.#addAutoHost(match.pattern);
            const cur = aBrowser.currentURI;
            const targetUrl =
              cur && (cur.schemeIs("http") || cur.schemeIs("https"))
                ? cur.spec
                : url;
            const res = this.launchUrl(targetUrl);
            if (!res.ok) {
              this.#showErrorBanner(aBrowser, match, res.reason).catch(e =>
                console.error(e)
              );
              return;
            }
            this.#cleanupTabAfterHandoff(aBrowser, match, res.browserLabel);
          },
        },
        {
          label: ignoreLabel,
          callback: () => {
            this.#sessionBypassHosts.add(match.pattern);
          },
        },
      ]
    );
    notif?.setAttribute("data-tender-pattern", match.pattern);
  }

  async #showLaunchedBanner(aBrowser, match, url, browserLabel) {
    const tabbrowser = aBrowser.getTabBrowser?.();
    if (!tabbrowser) {
      return;
    }
    const notificationBox = tabbrowser.getNotificationBox(aBrowser);
    if (!notificationBox) {
      return;
    }

    const existing = notificationBox.getNotificationWithValue(NOTIFICATION_VALUE);
    if (existing) {
      notificationBox.removeNotification(existing);
    }

    const message = await this.#formatMsg("polaris-tender-banner-launched", {
      site: match.name,
      browser: browserLabel || "External Browser",
    });
    const continueHereLabel = await this.#formatMsg(
      "polaris-tender-banner-continue-here"
    );
    const reopenLabel = await this.#formatMsg("polaris-tender-banner-reopen");

    await notificationBox.appendNotification(
      NOTIFICATION_VALUE,
      {
        label: message,
        image: "chrome://branding/content/icon16.png",
        priority: notificationBox.PRIORITY_INFO_MEDIUM,
      },
      [
        {
          label: reopenLabel,
          callback: () => {
            this.launchUrl(url);
            return true;
          },
        },
        {
          label: continueHereLabel,
          callback: () => {
            this.#sessionBypassHosts.add(match.pattern);
            aBrowser.loadURI(Services.io.newURI(url), {
              triggeringPrincipal:
                Services.scriptSecurityManager.createNullPrincipal(
                  aBrowser.contentPrincipal?.originAttributes || {}
                ),
            });
          },
        },
      ]
    );
  }

  async #showErrorBanner(aBrowser, match, reason) {
    const tabbrowser = aBrowser.getTabBrowser?.();
    if (!tabbrowser) {
      return;
    }
    const notificationBox = tabbrowser.getNotificationBox(aBrowser);
    if (!notificationBox) {
      return;
    }

    const existing = notificationBox.getNotificationWithValue(NOTIFICATION_VALUE);
    if (existing) {
      notificationBox.removeNotification(existing);
    }

    const msgId =
      reason === "self-default"
        ? "polaris-tender-banner-error-self-default"
        : "polaris-tender-banner-error-no-browser";
    const message = await this.#formatMsg(msgId, { site: match.name });
    const settingsLabel = await this.#formatMsg(
      "polaris-tender-banner-open-settings"
    );

    await notificationBox.appendNotification(
      NOTIFICATION_VALUE,
      {
        label: message,
        image: "chrome://branding/content/icon16.png",
        priority: notificationBox.PRIORITY_WARNING_HIGH,
      },
      [
        {
          label: settingsLabel,
          callback: () => {
            const win = aBrowser.ownerGlobal;
            win?.openPreferences?.("polaris");
          },
        },
      ]
    );
  }

  QueryInterface = ChromeUtils.generateQI([
    "nsIWebProgressListener",
    "nsISupportsWeakReference",
  ]);
}

export const PolarisTender = new PolarisTenderImpl();
