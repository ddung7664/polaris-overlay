/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_HLS_REWRITE_ENABLED = "polaris.media.hls_uri_rewrite.enabled";
const PREF_HLS_REWRITE_RULES = "polaris.media.hls_uri_rewrite.rules";
const PREF_AD_SHIELD_ENABLED = "polaris.media.ad_shield.enabled";
const PREF_P2P_DISABLE_ENABLED = "polaris.media.p2p_disable.enabled";
const PREF_PLAYER_TOOLS_ENABLED = "polaris.media.player_tools.enabled";
const PREF_ERROR_AUTORELOAD_ENABLED = "polaris.media.error_autoreload.enabled";
const PREF_AUTO_REWARD_ENABLED = "polaris.media.auto_reward_click.enabled";
const PREF_SITE_HOOKS_CONFIG = "polaris.media.site_hooks.config";

const STORAGE_KEY = "quality-text";
const LOW_LATENCY_STORAGE_KEY = "live-low-latency";
const QUALITY_LIST_SELECTOR = "ul.pzp-setting-quality-pane__list-container > li";
const QUALITY_INTRO_SELECTOR = "div.pzp-setting-intro-quality";
const SETTING_TOGGLE_SELECTOR =
  "button.pzp-setting-button[command='SettingCommands.Toggle'], button.pzp-setting-button";
const MAIN_VIDEO_SELECTOR = "video.webplayer-internal-video";
const PLAYER_SCOPE_SELECTORS =
  ".webplayer-internal-source-wrapper, #live_player_layout, .pzp-pc-ad-container";

const SVG_NS = "http://www.w3.org/2000/svg";
const MUTATION_THROTTLE_MS = 350;
const MENU_STEP_DELAY_MS = 80;
const MAX_RESTORE_ATTEMPTS = 10;
const REWARD_CLICK_COOLDOWN_MS = 3000;
const REWARD_SCAN_INTERVAL_MS = 1000;
const DISMISS_CLICK_COOLDOWN_MS = 1500;
const SKIP_CLICK_COOLDOWN_MS = 800;

let cachedConfigRaw = null;
let cachedConfigParsed = null;

function parseSiteHooksConfig() {
  const raw = Services.prefs.getStringPref(PREF_SITE_HOOKS_CONFIG, "");
  if (raw === cachedConfigRaw) {
    return cachedConfigParsed;
  }
  cachedConfigRaw = raw;
  if (!raw) {
    cachedConfigParsed = null;
    return null;
  }
  try {
    cachedConfigParsed = JSON.parse(raw);
  } catch {
    cachedConfigParsed = null;
  }
  return cachedConfigParsed;
}

function matchesHosts(hostname, hosts) {
  if (!hostname || !Array.isArray(hosts) || !hosts.length) {
    return false;
  }
  const normalized = hostname.toLowerCase();
  for (const rawHost of hosts) {
    if (typeof rawHost !== "string") {
      continue;
    }
    const target = rawHost.trim().toLowerCase();
    if (!target) {
      continue;
    }
    if (normalized === target || normalized.endsWith("." + target)) {
      return true;
    }
  }
  return false;
}

function getMatchingSiteConfig(hostname) {
  const cfg = parseSiteHooksConfig();
  if (!cfg || !hostname) {
    return null;
  }
  const entries = Array.isArray(cfg) ? cfg : [cfg];
  for (const entry of entries) {
    if (entry && matchesHosts(hostname, entry.hosts)) {
      return entry;
    }
  }
  return null;
}

function normalizeQualityText(text) {
  const normalized = (text || "").trim().replace(/\s+/g, " ");
  if (!normalized) {
    return "";
  }
  const resMatch = normalized.match(/\b(\d{3,4}p)\b/i);
  if (resMatch) {
    return resMatch[1].toLowerCase();
  }
  return normalized.replace(/\bDirect\b/gi, "").trim().replace(/\s+/g, " ");
}

function parseRewriteRules(rulesStr) {
  if (!rulesStr || typeof rulesStr !== "string") {
    return [];
  }
  const parsed = [];
  const seenPairs = new Set();
  for (const rawRule of rulesStr.split(";")) {
    const parts = rawRule.split(",").map(part => part.trim());
    if (parts.length !== 3) {
      continue;
    }
    const [, searchStr, replaceStr] = parts;
    if (!searchStr || !replaceStr || searchStr === replaceStr) {
      continue;
    }
    const key = `${searchStr}\0${replaceStr}`;
    if (!seenPairs.has(key)) {
      seenPairs.add(key);
      parsed.push({
        searchStr,
        replaceStr,
        normalizedReplace: normalizeQualityText(replaceStr),
      });
    }
  }
  return parsed;
}

function installPageHooks(targetWin, hookConfig) {
  if (targetWin.__polarisMediaHooksInstalled) {
    return;
  }
  targetWin.__polarisMediaHooksInstalled = true;

  const originalJsonParse = targetWin.JSON.parse;
  const resolveUrl = raw => {
    const value = String(raw || "");
    if (!value) {
      return "";
    }
    try {
      return new targetWin.URL(value, targetWin.location.href).href;
    } catch {
      return value;
    }
  };

  const matchesAnySubstring = (url, list) => {
    if (!url || !Array.isArray(list) || !list.length) {
      return false;
    }
    return list.some(s => typeof s === "string" && s && url.includes(s));
  };

  const compiledJsonPatches = [];
  if (hookConfig.adShield && Array.isArray(hookConfig.jsonPatches)) {
    for (const rule of hookConfig.jsonPatches) {
      if (!rule || !Array.isArray(rule.patches)) {
        continue;
      }
      let regex = null;
      if (typeof rule.urlRegex === "string" && rule.urlRegex) {
        try {
          regex = new RegExp(rule.urlRegex);
        } catch {}
      }
      compiledJsonPatches.push({
        urlSubstrings: Array.isArray(rule.urlSubstrings)
          ? rule.urlSubstrings
          : null,
        regex,
        patches: rule.patches,
      });
    }
  }

  const adMockJson =
    hookConfig.adShield && hookConfig.adMockResponse
      ? JSON.stringify(hookConfig.adMockResponse)
      : "";
  const adMockSubstrings = Array.isArray(hookConfig.adMockSubstrings)
    ? hookConfig.adMockSubstrings
    : [];
  const p2pMetadataSubstrings = Array.isArray(hookConfig.p2pMetadataSubstrings)
    ? hookConfig.p2pMetadataSubstrings
    : [];

  function matchesJsonPatchRule(url, rule) {
    if (matchesAnySubstring(url, rule.urlSubstrings)) {
      return true;
    }
    return Boolean(rule.regex && rule.regex.test(url));
  }

  function applyJsonPatches(url, data) {
    if (!data || typeof data !== "object") {
      return false;
    }
    let changed = false;
    for (const rule of compiledJsonPatches) {
      if (!matchesJsonPatchRule(url, rule)) {
        continue;
      }
      for (const patch of rule.patches) {
        if (!patch || !patch.values || typeof patch.values !== "object") {
          continue;
        }
        let target = data;
        let blocked = false;
        if (Array.isArray(patch.parentPath)) {
          for (const key of patch.parentPath) {
            if (
              key === "__proto__" ||
              key === "constructor" ||
              key === "prototype" ||
              !target ||
              typeof target !== "object" ||
              !Object.prototype.hasOwnProperty.call(target, key)
            ) {
              target = null;
              blocked = true;
              break;
            }
            target = target[key];
          }
        }
        if (blocked || !target || typeof target !== "object") {
          continue;
        }
        for (const [k, v] of Object.entries(patch.values)) {
          if (k === "__proto__" || k === "constructor" || k === "prototype") {
            continue;
          }
          target[k] = v;
        }
        changed = true;
      }
    }
    return changed;
  }

  function stripP2PServerHints(value, seen = new WeakSet()) {
    if (!value || typeof value !== "object") {
      return value;
    }
    if (seen.has(value)) {
      return value;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        stripP2PServerHints(item, seen);
      }
      return value;
    }
    if (Object.prototype.hasOwnProperty.call(value, "p2pQuality")) {
      value.p2pQuality = [];
    }
    if (Object.prototype.hasOwnProperty.call(value, "p2p")) {
      value.p2p = false;
    }
    delete value.p2pPath;
    delete value.p2pPathUrlEncoding;
    delete value.p2pPathUrl;
    delete value.p2pUrl;
    delete value.p2pURL;
    for (const key of Object.keys(value)) {
      stripP2PServerHints(value[key], seen);
    }
    return value;
  }

  function isPlaybackData(value) {
    return Boolean(
      value &&
        typeof value === "object" &&
        Array.isArray(value.media) &&
        value.media.some(mediaItem => Array.isArray(mediaItem?.encodingTrack))
    );
  }

  function patchPlaybackData(playback) {
    if (!isPlaybackData(playback)) {
      return playback;
    }
    if (playback.meta && typeof playback.meta === "object") {
      playback.meta.p2p = false;
    }
    stripP2PServerHints(playback);
    for (const mediaItem of playback.media) {
      if (!Array.isArray(mediaItem?.encodingTrack)) {
        continue;
      }
      mediaItem.encodingTrack = mediaItem.encodingTrack.filter(track => {
        const id = String(track?.id || "");
        const kind = String(track?.kind || "");
        return !/p2p/i.test(id) && !/p2p/i.test(kind);
      });
    }
    return playback;
  }

  function patchP2PResponseData(data) {
    try {
      if (!data?.content || typeof data.content !== "object") {
        return false;
      }
      for (const key of ["livePlaybackJson", "playbackJson"]) {
        let playback = data.content[key];
        const wasString = typeof playback === "string";
        if (wasString) {
          try {
            playback = originalJsonParse(playback);
          } catch {
            continue;
          }
        }
        if (!isPlaybackData(playback)) {
          continue;
        }
        const patched = patchPlaybackData(playback);
        data.content[key] = wasString ? JSON.stringify(patched) : patched;
      }
      stripP2PServerHints(data.content);
      return true;
    } catch {
      return false;
    }
  }

  if (hookConfig.p2pDisable) {
    targetWin.JSON.parse = function (text, reviver) {
      const parsed = originalJsonParse.call(this, text, reviver);
      try {
        const content = parsed?.content;
        if (
          content &&
          (Object.prototype.hasOwnProperty.call(content, "livePlaybackJson") ||
            Object.prototype.hasOwnProperty.call(content, "playbackJson") ||
            Object.prototype.hasOwnProperty.call(content, "p2pQuality"))
        ) {
          patchP2PResponseData(parsed);
          return parsed;
        }
        if (isPlaybackData(parsed)) {
          return patchPlaybackData(parsed);
        }
      } catch {}
      return parsed;
    };
  }

  if (
    hookConfig.adShield &&
    hookConfig.wsFilter?.urlSubstring &&
    hookConfig.wsFilter?.eventType &&
    typeof targetWin.WebSocket === "function"
  ) {
    const wsFilter = hookConfig.wsFilter;
    const OriginalWebSocket = targetWin.WebSocket;
    const hasEventType = (val, depth = 0) => {
      if (depth > 5 || val == null) {
        return false;
      }
      if (typeof val === "string") {
        if (!val.includes(wsFilter.eventType)) {
          return false;
        }
        try {
          return hasEventType(originalJsonParse(val), depth + 1);
        } catch {
          return val === wsFilter.eventType;
        }
      }
      if (Array.isArray(val)) {
        return val.some(item => hasEventType(item, depth + 1));
      }
      if (typeof val !== "object") {
        return false;
      }
      if (val.type === wsFilter.eventType) {
        return true;
      }
      for (const key of ["bdy", "body", "event", "data", "content", "extras"]) {
        if (hasEventType(val[key], depth + 1)) {
          return true;
        }
      }
      return false;
    };

    targetWin.WebSocket = class extends OriginalWebSocket {
      constructor(url, protocols) {
        super(url, protocols);
        try {
          const socketUrl = String(url || "");
          if (socketUrl.includes(wsFilter.urlSubstring)) {
            this.addEventListener("message", event => {
              if (
                typeof event.data !== "string" ||
                !event.data.includes(wsFilter.eventType)
              ) {
                return;
              }
              try {
                const msg = originalJsonParse(event.data);
                if (
                  (wsFilter.cmd === undefined ||
                    Number(msg?.cmd) === wsFilter.cmd) &&
                  hasEventType(msg?.bdy ?? msg)
                ) {
                  event.stopImmediatePropagation();
                }
              } catch {}
            });
          }
        } catch {}
      }
    };
  }

  const originalFetch = targetWin.fetch;
  if (typeof originalFetch === "function") {
    const wrappedFetch = async function (input) {
      const rawUrl =
        input instanceof targetWin.Request ? input.url : String(input || "");
      const url = resolveUrl(rawUrl);

      if (
        hookConfig.adShield &&
        adMockJson &&
        (matchesAnySubstring(url, adMockSubstrings) ||
          matchesAnySubstring(rawUrl, adMockSubstrings))
      ) {
        return new targetWin.Response(adMockJson, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      const response = await originalFetch.apply(targetWin, arguments);
      const effectiveUrl = resolveUrl(response.url || url);
      const needsJsonPatch =
        hookConfig.adShield &&
        compiledJsonPatches.some(rule => matchesJsonPatchRule(effectiveUrl, rule));
      const needsP2PPatch =
        hookConfig.p2pDisable &&
        matchesAnySubstring(effectiveUrl, p2pMetadataSubstrings);

      if (!needsJsonPatch && !needsP2PPatch) {
        return response;
      }

      try {
        const parsed = originalJsonParse(await response.clone().text());
        let changed = false;
        if (needsJsonPatch) {
          changed = applyJsonPatches(effectiveUrl, parsed) || changed;
        }
        if (needsP2PPatch) {
          changed = patchP2PResponseData(parsed) || changed;
        }
        if (!changed) {
          return response;
        }
        return new targetWin.Response(JSON.stringify(parsed), {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      } catch {}

      return response;
    };

    Object.defineProperty(targetWin, "fetch", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: wrappedFetch,
    });
  }

  const XHR = targetWin.XMLHttpRequest?.prototype;
  if (XHR) {
    const originalOpen = XHR.open;
    const originalSend = XHR.send;
    const PATCHED_RESPONSE = Symbol("polarisPatchedResponse");

    XHR.open = function (method, url) {
      this.__polarisRequestUrl = String(url || "");
      return originalOpen.apply(this, arguments);
    };

    XHR.send = function () {
      this.addEventListener("readystatechange", () => {
        if (this.readyState !== 4) {
          return;
        }
        if (this.responseType && this.responseType !== "text") {
          return;
        }
        const rawUrl = this.responseURL || this.__polarisRequestUrl || "";
        const url = resolveUrl(rawUrl);

        if (
          hookConfig.adShield &&
          adMockJson &&
          (matchesAnySubstring(url, adMockSubstrings) ||
            matchesAnySubstring(rawUrl, adMockSubstrings))
        ) {
          this[PATCHED_RESPONSE] = adMockJson;
          Object.defineProperty(this, "status", {
            configurable: true,
            get: () => 200,
          });
        } else {
          const needsJsonPatch =
            hookConfig.adShield &&
            compiledJsonPatches.some(rule => matchesJsonPatchRule(url, rule));
          const needsP2PPatch =
            hookConfig.p2pDisable &&
            matchesAnySubstring(url, p2pMetadataSubstrings);
          if (!needsJsonPatch && !needsP2PPatch) {
            return;
          }
          try {
            const parsed = originalJsonParse(this.responseText);
            let changed = false;
            if (needsJsonPatch) {
              changed = applyJsonPatches(url, parsed) || changed;
            }
            if (needsP2PPatch) {
              changed = patchP2PResponseData(parsed) || changed;
            }
            if (!changed) {
              return;
            }
            this[PATCHED_RESPONSE] = JSON.stringify(parsed);
          } catch {
            return;
          }
        }

        Object.defineProperty(this, "responseText", {
          configurable: true,
          get: () => this[PATCHED_RESPONSE],
        });
        Object.defineProperty(this, "response", {
          configurable: true,
          get: () => this[PATCHED_RESPONSE],
        });
      });

      return originalSend.apply(this, arguments);
    };
  }
}

const HOOK_BOOTSTRAP_SOURCE = installPageHooks.toString();

/**
 * Generic content actor providing top-frame:
 * 1) MAIN-world fetch/XHR/JSON.parse/WebSocket hooks (ad-shield & P2P strip)
 * 2) Safe PiP API fallback & HLS quality label sync / one-time auto-restore
 * 3) Live player tools (PNG capture & jump-to-live), error auto-reload,
 *    and viewer reward button auto-click
 */
export class PolarisMediaOptimizerChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
  #mutationTimerId = null;
  #boundItems = new WeakSet();
  #boundVideos = new WeakSet();
  #rewardClickTimes = new WeakMap();
  #dismissClickTimes = new WeakMap();
  #popstateWin = null;
  #popstateHandler = null;
  #restoredUrl = null;
  #adjustedBufferUrl = null;
  #hasRestoredQuality = false;
  #restoreAttempts = 0;
  #isSyncing = false;
  #isAutoRestoring = false;
  #lastSkipClickTime = 0;
  #lastRewardScanTime = 0;
  #domLastPath = "";
  #reloadedError = false;
  #toolsLivePath = "";
  #focusedPlayer = null;
  #toolsVideo = null;
  #captureButton = null;
  #liveButton = null;

  handleEvent(event) {
    if (event.type === "DOMWindowCreated") {
      this.#handleWindowCreated();
      return;
    }
    if (event.type !== "DOMContentLoaded" && event.type !== "pageshow") {
      return;
    }

    const doc = this.document;
    const win = this.contentWindow;
    const root = doc?.body || doc?.documentElement;
    if (!root || !win || !this.#isTopWindow(win)) {
      return;
    }

    const flags = this.#getFeatureFlags();
    const siteConfig = getMatchingSiteConfig(win.location?.hostname);
    if (!siteConfig) {
      return;
    }
    const hasDomWork =
      flags.hlsEnabled ||
      flags.adShield ||
      flags.p2pDisable ||
      flags.playerTools ||
      flags.errorAutoreload ||
      flags.autoReward;
    if (!hasDomWork) {
      return;
    }

    this.#ensureSafePiPApi(win);
    if (flags.hlsEnabled) {
      this.#syncQualityUI(doc, win);
    }
    this.#runSiteDomHelpers(doc, win, siteConfig, flags);

    if (this.#popstateWin !== win) {
      this.#removePopstateListener();
      this.#popstateWin = win;
      this.#popstateHandler = () => {
        this.#scheduleDomWork(doc, win);
      };
      win.addEventListener("popstate", this.#popstateHandler);
    }

    if (!this.#observer || this.#observedRoot !== root) {
      this.#disconnectObserver();
      this.#observedRoot = root;
      this.#observer = new win.MutationObserver(() => {
        this.#scheduleDomWork(doc, win);
      });
      this.#observer.observe(root, {
        childList: true,
        subtree: true,
      });
    }
  }

  didDestroy() {
    this.#disconnectObserver();
    this.#removePopstateListener();
    if (this.#mutationTimerId) {
      try {
        this.contentWindow?.clearTimeout(this.#mutationTimerId);
      } catch {}
      this.#mutationTimerId = null;
    }
  }

  #getFeatureFlags() {
    return {
      hlsEnabled: Services.prefs.getBoolPref(PREF_HLS_REWRITE_ENABLED, false),
      adShield: Services.prefs.getBoolPref(PREF_AD_SHIELD_ENABLED, false),
      p2pDisable: Services.prefs.getBoolPref(PREF_P2P_DISABLE_ENABLED, false),
      playerTools: Services.prefs.getBoolPref(PREF_PLAYER_TOOLS_ENABLED, false),
      errorAutoreload: Services.prefs.getBoolPref(
        PREF_ERROR_AUTORELOAD_ENABLED,
        false
      ),
      autoReward: Services.prefs.getBoolPref(PREF_AUTO_REWARD_ENABLED, false),
    };
  }

  #handleWindowCreated() {
    const doc = this.document;
    const win = this.contentWindow;
    if (!doc || !win || !this.#isTopWindow(win)) {
      return;
    }
    const flags = this.#getFeatureFlags();
    const siteConfig = getMatchingSiteConfig(win.location?.hostname);
    if (!siteConfig) {
      return;
    }

    if (flags.hlsEnabled) {
      try {
        const currentVal = win.localStorage?.getItem(LOW_LATENCY_STORAGE_KEY);
        if (currentVal === null || currentVal === "true") {
          win.localStorage?.setItem(LOW_LATENCY_STORAGE_KEY, "false");
        }
      } catch {}
    }

    if (!flags.adShield && !flags.p2pDisable) {
      return;
    }

    const hookConfig = {
      adShield: flags.adShield,
      p2pDisable: flags.p2pDisable,
      adMockSubstrings: siteConfig.adMockSubstrings || [],
      adMockResponse: siteConfig.adMockResponse || null,
      jsonPatches: siteConfig.jsonPatches || [],
      wsFilter: siteConfig.wsFilter || null,
      p2pMetadataSubstrings: siteConfig.p2pMetadataSubstrings || [],
    };

    const contentWin = win.wrappedJSObject || win;
    const payload = JSON.stringify(hookConfig);
    try {
      const mount = doc.documentElement || doc.head || doc.body;
      if (mount) {
        const script = doc.createElement("script");
        script.textContent = `(${HOOK_BOOTSTRAP_SOURCE})(window, ${payload});`;
        mount.prepend(script);
        script.remove();
      }
    } catch {}

    if (contentWin?.__polarisMediaHooksInstalled === true) {
      return;
    }

    const sandbox = Cu.Sandbox([doc.nodePrincipal], {
      sandboxName: "PolarisMediaOptimizerPageHook",
      sandboxPrototype: win,
      sameZoneAs: win,
      wantXrays: false,
    });
    sandbox.__polarisTargetWin = contentWin;
    try {
      Cu.evalInSandbox(
        `(${HOOK_BOOTSTRAP_SOURCE})(__polarisTargetWin, ${payload});`,
        sandbox,
        "latest",
        "PolarisMediaOptimizerPageHook",
        1
      );
    } catch {
      Cu.nukeSandbox(sandbox);
    }
  }

  #isTopWindow(win) {
    try {
      return win === win.top;
    } catch {
      return false;
    }
  }

  #disconnectObserver() {
    if (this.#observer) {
      try {
        this.#observer.disconnect();
      } catch {}
      this.#observer = null;
      this.#observedRoot = null;
    }
  }

  #removePopstateListener() {
    if (this.#popstateWin && this.#popstateHandler) {
      try {
        this.#popstateWin.removeEventListener("popstate", this.#popstateHandler);
      } catch {}
    }
    this.#popstateWin = null;
    this.#popstateHandler = null;
  }

  #scheduleDomWork(doc, win) {
    if (this.#mutationTimerId) {
      return;
    }
    this.#mutationTimerId = win.setTimeout(() => {
      this.#mutationTimerId = null;
      const flags = this.#getFeatureFlags();
      if (flags.hlsEnabled) {
        this.#syncQualityUI(doc, win);
      }
      const siteConfig = getMatchingSiteConfig(win.location?.hostname);
      if (siteConfig) {
        this.#runSiteDomHelpers(doc, win, siteConfig, flags);
      }
    }, MUTATION_THROTTLE_MS);
  }

  #ensureSafePiPApi(win) {
    try {
      const contentWin = win.wrappedJSObject;
      const proto = contentWin?.HTMLVideoElement?.prototype;
      if (!proto || typeof proto.requestPictureInPicture === "function") {
        return;
      }
      const fallback = Cu.exportFunction(
        () => contentWin.Promise.resolve(null),
        contentWin
      );
      proto.requestPictureInPicture = fallback;
    } catch {}
  }

  #runSiteDomHelpers(doc, win, siteConfig, flags) {
    const currentPath = win.location?.pathname || "";
    if (this.#domLastPath !== currentPath) {
      this.#domLastPath = currentPath;
      this.#reloadedError = false;
    }

    if (flags.adShield && siteConfig.dom) {
      this.#runAdShieldDom(doc, siteConfig.dom);
    }
    if (flags.playerTools && siteConfig.playerTools) {
      this.#updatePlayerTools(doc, win, siteConfig.playerTools);
    } else {
      this.#clearPlayerTools();
    }
    if (flags.errorAutoreload && siteConfig.errorReload) {
      this.#checkErrorAutoreload(doc, win, siteConfig.errorReload);
    }
    if (flags.autoReward && siteConfig.autoReward) {
      this.#clickAutoReward(doc, siteConfig.autoReward);
    }
    if (
      (flags.hlsEnabled || flags.p2pDisable) &&
      Array.isArray(siteConfig.dismissButtons) &&
      siteConfig.dismissButtons.length
    ) {
      this.#clickDismissButtons(doc, win, siteConfig.dismissButtons);
    }
  }

  #runAdShieldDom(doc, domConfig) {
    if (domConfig.skipButtonSelector) {
      const now = Date.now();
      if (now - this.#lastSkipClickTime >= SKIP_CLICK_COOLDOWN_MS) {
        const skipBtn = doc.querySelector(domConfig.skipButtonSelector);
        if (skipBtn && !skipBtn.disabled) {
          this.#lastSkipClickTime = now;
          try {
            skipBtn.click();
          } catch {}
        }
      }
    }
    if (
      domConfig.alertDialogSelector &&
      Array.isArray(domConfig.alertDialogKeywords) &&
      domConfig.alertDialogKeywords.length
    ) {
      for (const dialog of doc.querySelectorAll(domConfig.alertDialogSelector)) {
        const text = dialog.textContent || "";
        if (
          domConfig.alertDialogKeywords.some(kw => kw && text.includes(kw))
        ) {
          dialog.remove();
        }
      }
    }
  }

  #clearPlayerTools() {
    this.#captureButton?.remove();
    this.#liveButton?.remove();
    this.#captureButton = null;
    this.#liveButton = null;
    this.#toolsVideo = null;
  }

  #focusPlayer(doc, player) {
    if (!player) {
      return;
    }
    try {
      if (!player.hasAttribute("tabindex")) {
        player.tabIndex = -1;
      }
      player.focus({ preventScroll: true });
      if (doc.activeElement === player) {
        this.#focusedPlayer = player;
      }
    } catch {}
  }

  #createSvgElement(doc, tag, attrs) {
    const el = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  }

  #createToolButton(doc, clipButton, className, label, buildShapes, onClick) {
    const button = clipButton
      ? clipButton.cloneNode(true)
      : doc.createElement("button");
    if (clipButton) {
      button.classList.remove(clipButton.classList[0] || "custom__clip-button");
    } else {
      button.style.cssText =
        "display:inline-flex;align-items:center;justify-content:center;position:relative;width:36px;height:36px;padding:0;border:0;background:transparent;color:white;cursor:pointer;flex-shrink:0;";
    }
    button.classList.add("pzp-button", className);
    button.setAttribute("type", "button");

    let tooltip = button.querySelector(".pzp-button__tooltip");
    if (!tooltip) {
      tooltip = doc.createElement("span");
      tooltip.className = "pzp-button__tooltip";
      button.appendChild(tooltip);
    }

    let icon = button.querySelector("svg");
    if (!icon) {
      icon = this.#createSvgElement(doc, "svg", {});
      button.prepend(icon);
    }
    icon.setAttribute("viewBox", "0 0 36 36");
    icon.setAttribute("width", "36");
    icon.setAttribute("height", "36");
    icon.setAttribute("fill", "none");
    icon.setAttribute("aria-hidden", "true");
    while (icon.firstChild) {
      icon.firstChild.remove();
    }
    buildShapes(icon);

    button.removeAttribute("id");
    button.removeAttribute("disabled");
    button.removeAttribute("aria-disabled");
    button.setAttribute("aria-label", label);
    button.removeAttribute("title");
    tooltip.textContent = label;
    button.addEventListener("click", event => {
      if (event.detail > 0) {
        this.#focusPlayer(doc, button.closest(".pzp"));
      }
      onClick(event);
    });
    return button;
  }

  #captureFrame(doc, win, isLive, event) {
    event.preventDefault();
    event.stopPropagation();

    const video = this.#toolsVideo;
    if (
      !isLive ||
      !video?.isConnected ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      return;
    }

    const canvas = doc.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    try {
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return;
      }
      ctx.drawImage(video, 0, 0);
      canvas.toBlob(blob => {
        if (!blob) {
          return;
        }
        const url = win.URL.createObjectURL(blob);
        const link = doc.createElement("a");
        link.href = url;
        link.download = "capture.png";
        link.click();
        win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
      }, "image/png");
    } catch {}
  }

  async #jumpToLive(isLive, event) {
    event.preventDefault();
    event.stopPropagation();

    const video = this.#toolsVideo;
    if (!isLive || !video?.isConnected || !video.buffered?.length) {
      return;
    }
    try {
      const last = video.buffered.length - 1;
      video.currentTime = Math.max(
        video.buffered.start(last),
        video.buffered.end(last) - 1
      );
      await video.play();
    } catch {}
  }

  #updatePlayerTools(doc, win, pt) {
    const pathname = win.location?.pathname || "";
    let isLive = true;
    if (pt.livePathRegex) {
      try {
        isLive = new RegExp(pt.livePathRegex).test(pathname);
      } catch {
        isLive = false;
      }
    }
    const pathKey = isLive ? pathname : "";
    if (pathKey !== this.#toolsLivePath) {
      if (!pathKey && this.#focusedPlayer === doc.activeElement) {
        try {
          this.#focusedPlayer?.blur();
        } catch {}
      }
      this.#toolsLivePath = pathKey;
      this.#focusedPlayer = null;
    }

    if (!pathKey) {
      this.#clearPlayerTools();
      return;
    }

    const layout =
      (pt.layoutId ? doc.getElementById(pt.layoutId) : null) || doc;
    const video =
      layout.querySelector(".pzp video") || layout.querySelector("video");
    const player = pt.playerSelector
      ? video?.closest(pt.playerSelector)
      : null;
    const box =
      video && pt.controlsRightSelector
        ? (player || layout).querySelector(pt.controlsRightSelector)
        : null;

    if (player && player !== this.#focusedPlayer) {
      const active = doc.activeElement;
      if (active === doc.body || active === doc.documentElement) {
        this.#focusPlayer(doc, player);
      }
      if (player.contains(doc.activeElement)) {
        this.#focusedPlayer = player;
      }
    }

    if (
      video &&
      box &&
      video === this.#toolsVideo &&
      this.#captureButton?.isConnected &&
      this.#captureButton.parentNode === box &&
      this.#liveButton?.isConnected &&
      this.#liveButton.parentNode === box
    ) {
      return;
    }

    this.#clearPlayerTools();
    if (!video || !box) {
      return;
    }

    for (const stale of box.querySelectorAll(
      ".polaris__capture-button, .polaris__live-button"
    )) {
      stale.remove();
    }

    const clipButton = pt.clipButtonSelector
      ? doc.querySelector(pt.clipButtonSelector)
      : null;

    this.#captureButton = this.#createToolButton(
      doc,
      clipButton,
      "polaris__capture-button",
      pt.captureLabel || "Capture",
      svg => {
        svg.appendChild(
          this.#createSvgElement(doc, "rect", {
            x: "9",
            y: "12",
            width: "18",
            height: "13",
            rx: "2",
            stroke: "white",
            "stroke-width": "2",
          })
        );
        svg.appendChild(
          this.#createSvgElement(doc, "circle", {
            cx: "18",
            cy: "18.5",
            r: "4",
            stroke: "white",
            "stroke-width": "2",
          })
        );
      },
      event => this.#captureFrame(doc, win, true, event)
    );

    this.#liveButton = this.#createToolButton(
      doc,
      clipButton,
      "polaris__live-button",
      pt.liveLabel || "Live",
      svg => {
        svg.appendChild(
          this.#createSvgElement(doc, "circle", {
            cx: "18",
            cy: "18",
            r: "3",
            fill: "#ff4545",
          })
        );
        svg.appendChild(
          this.#createSvgElement(doc, "path", {
            d: "M12.5 12.5a7.8 7.8 0 0 0 0 11m11-11a7.8 7.8 0 0 1 0 11M9 9a12.7 12.7 0 0 0 0 18M27 9a12.7 12.7 0 0 1 0 18",
            stroke: "white",
            "stroke-width": "2",
            "stroke-linecap": "round",
          })
        );
      },
      event => this.#jumpToLive(true, event)
    );

    this.#toolsVideo = video;
    box.prepend(this.#liveButton, this.#captureButton);
  }

  #checkErrorAutoreload(doc, win, er) {
    if (this.#reloadedError || !er.messageSelector || !Array.isArray(er.messages)) {
      return;
    }
    if (er.dialogSelector) {
      const dialog = doc.querySelector(er.dialogSelector);
      if (!dialog) {
        return;
      }
      try {
        if (win.getComputedStyle(dialog)?.display === "none") {
          return;
        }
      } catch {}
    }
    const msgEl = doc.querySelector(er.messageSelector);
    const text = msgEl?.textContent || "";
    if (!text) {
      return;
    }
    if (er.messages.some(msg => msg && text.includes(msg))) {
      this.#reloadedError = true;
      try {
        win.location.reload();
      } catch {}
    }
  }

  #clickAutoReward(doc, ar) {
    if (!ar.buttonSelector || !ar.textKeyword) {
      return;
    }
    const now = Date.now();
    if (now - this.#lastRewardScanTime < REWARD_SCAN_INTERVAL_MS) {
      return;
    }
    this.#lastRewardScanTime = now;
    for (const btn of doc.querySelectorAll(ar.buttonSelector)) {
      const text = (btn.textContent || "").trim();
      if (!text.includes(ar.textKeyword)) {
        continue;
      }
      const last = this.#rewardClickTimes.get(btn) || 0;
      if (now - last < REWARD_CLICK_COOLDOWN_MS) {
        continue;
      }
      this.#rewardClickTimes.set(btn, now);
      try {
        btn.click();
      } catch {}
    }
  }

  #clickDismissButtons(doc, win, rules) {
    const now = Date.now();
    for (const rule of rules) {
      if (!rule || !Array.isArray(rule.textKeywords) || !rule.textKeywords.length) {
        continue;
      }
      const selector = rule.selector || "button";
      for (const btn of doc.querySelectorAll(selector)) {
        if (btn.disabled) {
          continue;
        }
        const text = (btn.textContent || "").trim();
        if (!rule.textKeywords.some(kw => kw && text.includes(kw))) {
          continue;
        }
        try {
          const style = win.getComputedStyle(btn);
          if (style?.display === "none" || style?.visibility === "hidden") {
            continue;
          }
        } catch {}
        const last = this.#dismissClickTimes.get(btn) || 0;
        if (now - last < DISMISS_CLICK_COOLDOWN_MS) {
          continue;
        }
        this.#dismissClickTimes.set(btn, now);
        try {
          btn.click();
        } catch {}
      }
    }
  }

  #getCleanQualityLabel(item) {
    if (item?.dataset?.polarisQuality) {
      return normalizeQualityText(item.dataset.polarisQuality);
    }
    const clone = item?.cloneNode?.(true);
    if (!clone) {
      return normalizeQualityText(item?.textContent || "");
    }
    for (const badge of clone.querySelectorAll(
      ".polaris-quality-badge, .pzp-ui-setting-quality-item__prefix, .pzp-ui-setting-quality-item__badge, em"
    )) {
      badge.remove();
    }
    return normalizeQualityText(clone.textContent);
  }

  #adjustLowLatencyBuffer(doc, win, currentPath) {
    if (this.#adjustedBufferUrl === currentPath) {
      return;
    }
    if (
      !doc.querySelector(PLAYER_SCOPE_SELECTORS) &&
      !doc.querySelector(MAIN_VIDEO_SELECTOR)
    ) {
      return;
    }
    this.#adjustedBufferUrl = currentPath;
    try {
      const currentVal = win.localStorage?.getItem(LOW_LATENCY_STORAGE_KEY);
      if (currentVal === null || currentVal === "true") {
        win.localStorage?.setItem(LOW_LATENCY_STORAGE_KEY, "false");
      }
    } catch {}
  }

  #rewriteQualityNodes(doc, win, pairs) {
    const listItems = [...doc.querySelectorAll(QUALITY_LIST_SELECTOR)];
    const introEls = [...doc.querySelectorAll(QUALITY_INTRO_SELECTOR)];
    if (!listItems.length && !introEls.length) {
      return { listItems, introEls };
    }

    const NodeFilterRef = win.NodeFilter || { SHOW_TEXT: 4 };

    for (const item of listItems) {
      if (item.dataset.polarisRewritten !== "1") {
        let matchedQuality = "";
        const walker = doc.createTreeWalker(item, NodeFilterRef.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue;
          if (!text) {
            continue;
          }
          for (const { searchStr, replaceStr, normalizedReplace } of pairs) {
            if (!text.includes(searchStr)) {
              continue;
            }
            node.nodeValue = text.replaceAll(searchStr, replaceStr);
            matchedQuality =
              normalizedReplace || normalizeQualityText(replaceStr);
            break;
          }
        }

        if (matchedQuality) {
          const existingBadge = item.querySelector(
            ".pzp-ui-setting-quality-item__prefix, .pzp-ui-setting-quality-item__badge, em, .polaris-quality-badge"
          );
          if (existingBadge) {
            existingBadge.textContent = "Direct";
          } else {
            const badge = doc.createElement("span");
            badge.className = "polaris-quality-badge";
            badge.style.cssText =
              "margin-left:4px;font-size:11px;opacity:0.8;";
            badge.textContent = "Direct";
            item.appendChild(badge);
          }
          item.dataset.polarisRewritten = "1";
          item.dataset.polarisQuality = matchedQuality;
        }
      }

      if (!this.#boundItems.has(item)) {
        this.#boundItems.add(item);
        const saveSelection = () => {
          if (this.#isAutoRestoring) {
            return;
          }
          const label = this.#getCleanQualityLabel(item);
          if (!label) {
            return;
          }
          try {
            win.localStorage?.setItem(STORAGE_KEY, label);
          } catch {}
        };
        item.addEventListener("click", saveSelection);
        item.addEventListener("keydown", event => {
          if (event.key === "Enter") {
            saveSelection();
          }
        });
      }
    }

    for (const introEl of introEls) {
      const walker = doc.createTreeWalker(introEl, NodeFilterRef.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const text = node.nodeValue;
        if (!text) {
          continue;
        }
        for (const { searchStr, replaceStr } of pairs) {
          if (text.includes(searchStr)) {
            node.nodeValue = text.replaceAll(searchStr, replaceStr);
          }
        }
      }
    }

    return { listItems, introEls };
  }

  #findTargetQualityItem(listItems, savedQuality, pairs) {
    const normalizedSaved = normalizeQualityText(savedQuality);
    const primaryQuality =
      pairs[0]?.normalizedReplace || normalizeQualityText(pairs[0]?.replaceStr);

    const rewrittenMatches = listItems.filter(
      item => item.dataset.polarisRewritten === "1"
    );
    if (
      rewrittenMatches.length &&
      (!normalizedSaved || normalizedSaved === primaryQuality)
    ) {
      return rewrittenMatches[0];
    }

    if (normalizedSaved) {
      const exactMatch = listItems.find(
        item => this.#getCleanQualityLabel(item) === normalizedSaved
      );
      if (exactMatch) {
        return exactMatch;
      }
      return (
        listItems.find(item =>
          this.#getCleanQualityLabel(item).includes(normalizedSaved)
        ) || null
      );
    }

    return rewrittenMatches[0] || null;
  }

  #selectQualityItem(doc, win, targetItem, toggleBtn) {
    if (!targetItem) {
      return;
    }
    const isChecked =
      targetItem.getAttribute("aria-checked") === "true" ||
      targetItem.getAttribute("aria-selected") === "true";
    if (!isChecked) {
      targetItem.click();
    }
    const btn = toggleBtn || doc.querySelector(SETTING_TOGGLE_SELECTOR);
    if (btn && btn.getAttribute("aria-expanded") === "true") {
      btn.click();
    }
    try {
      btn?.blur?.();
      if (doc.activeElement && doc.activeElement !== doc.body) {
        doc.activeElement.blur?.();
      }
    } catch {}
    win.setTimeout(() => {
      try {
        const video = doc.querySelector(MAIN_VIDEO_SELECTOR);
        if (video && !video.paused) {
          video.dispatchEvent(new win.Event("play"));
          video.dispatchEvent(new win.Event("playing"));
        }
      } catch {}
    }, 350);
  }

  #syncQualityUI(doc, win) {
    if (this.#isSyncing) {
      return;
    }

    const pairs = parseRewriteRules(
      Services.prefs.getStringPref(PREF_HLS_REWRITE_RULES, "")
    );
    if (!pairs.length) {
      return;
    }

    const currentPath = win.location?.pathname || "";
    if (this.#restoredUrl !== currentPath) {
      this.#restoredUrl = currentPath;
      this.#adjustedBufferUrl = null;
      this.#hasRestoredQuality = false;
      this.#restoreAttempts = 0;
    }

    this.#adjustLowLatencyBuffer(doc, win, currentPath);

    const hasQualityNodes = Boolean(
      doc.querySelector(QUALITY_LIST_SELECTOR) ||
        doc.querySelector(QUALITY_INTRO_SELECTOR)
    );
    if (this.#hasRestoredQuality && !hasQualityNodes) {
      return;
    }

    this.#isSyncing = true;
    try {
      const { listItems, introEls } = hasQualityNodes
        ? this.#rewriteQualityNodes(doc, win, pairs)
        : { listItems: [], introEls: [] };

      if (this.#hasRestoredQuality || this.#isAutoRestoring) {
        return;
      }

      const mainVideo = doc.querySelector(MAIN_VIDEO_SELECTOR);
      if (!mainVideo) {
        return;
      }

      if (mainVideo.readyState < 3) {
        if (!this.#boundVideos.has(mainVideo)) {
          this.#boundVideos.add(mainVideo);
          mainVideo.addEventListener(
            "canplay",
            () => {
              this.#syncQualityUI(doc, win);
            },
            { once: true }
          );
        }
        return;
      }

      let rawSaved = "";
      try {
        rawSaved = win.localStorage?.getItem(STORAGE_KEY) || "";
      } catch {}
      const primaryQuality =
        pairs[0]?.normalizedReplace ||
        normalizeQualityText(pairs[0]?.replaceStr);
      const desiredQuality = normalizeQualityText(rawSaved) || primaryQuality;

      if (
        (desiredQuality === "1080p" || desiredQuality === primaryQuality) &&
        mainVideo.videoHeight >= 1000
      ) {
        this.#hasRestoredQuality = true;
        return;
      }

      const introEl = introEls[0] || doc.querySelector(QUALITY_INTRO_SELECTOR);
      if (
        introEl &&
        normalizeQualityText(introEl.textContent) === desiredQuality
      ) {
        this.#hasRestoredQuality = true;
        return;
      }

      if (listItems.length) {
        const targetItem = this.#findTargetQualityItem(
          listItems,
          desiredQuality,
          pairs
        );
        if (targetItem) {
          this.#isAutoRestoring = true;
          try {
            this.#hasRestoredQuality = true;
            this.#selectQualityItem(doc, win, targetItem, null);
          } finally {
            this.#isAutoRestoring = false;
          }
          return;
        }
      }

      const toggleBtn = doc.querySelector(SETTING_TOGGLE_SELECTOR);
      if (!toggleBtn && !introEl) {
        this.#restoreAttempts++;
        if (this.#restoreAttempts >= MAX_RESTORE_ATTEMPTS) {
          this.#hasRestoredQuality = true;
        }
        return;
      }

      this.#isAutoRestoring = true;
      this.#hasRestoredQuality = true;

      const openQualityPane = () => {
        try {
          const intro = doc.querySelector(QUALITY_INTRO_SELECTOR);
          if (intro) {
            intro.click();
          }
        } catch {}

        win.setTimeout(() => {
          try {
            const { listItems: paneItems } = this.#rewriteQualityNodes(
              doc,
              win,
              pairs
            );
            const targetItem = this.#findTargetQualityItem(
              paneItems,
              desiredQuality,
              pairs
            );
            if (targetItem) {
              this.#selectQualityItem(doc, win, targetItem, toggleBtn);
            } else if (
              toggleBtn &&
              toggleBtn.getAttribute("aria-expanded") === "true"
            ) {
              toggleBtn.click();
            }
          } catch {} finally {
            this.#isAutoRestoring = false;
          }
        }, MENU_STEP_DELAY_MS);
      };

      if (toggleBtn && toggleBtn.getAttribute("aria-expanded") !== "true") {
        toggleBtn.click();
        win.setTimeout(openQualityPane, MENU_STEP_DELAY_MS);
      } else {
        openQualityPane();
      }
    } catch {} finally {
      this.#isSyncing = false;
    }
  }
}
