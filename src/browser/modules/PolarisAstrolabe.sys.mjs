/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  BrowserWindowTracker: "resource:///modules/BrowserWindowTracker.sys.mjs",
});

export const ASTROLABE_MAX_SLOTS = 15;
export const ASTROLABE_URL = "about:astrolabe";

const PREF_SAVED_SLOTS = "polaris.astrolabe.saved_slots";
const PREF_LAST_LAYOUT = "polaris.astrolabe.layout";
const PREF_VIDEO_ONLY = "polaris.astrolabe.video_only";
const PREF_SYNC_CHAT = "polaris.astrolabe.sync_chat";
const PREF_CHAT_WIDTH = "polaris.astrolabe.chat_width";

let gActorRegistered = false;
function ensureAstrolabeActor() {
  if (gActorRegistered) {
    return;
  }
  gActorRegistered = true;
  try {
    ChromeUtils.registerWindowActor("PolarisAstrolabe", {
      child: {
        esModuleURI:
          "chrome://browser/content/astrolabe/PolarisAstrolabeChild.sys.mjs",
        events: {
          DOMContentLoaded: { capture: true },
          load: { capture: true },
        },
      },
      matches: ["https://*/*", "http://*/*"],
      messageManagerGroups: ["astrolabe-browsers"],
    });
  } catch (ex) {
    // Ignore if already registered
    console.debug("PolarisAstrolabe actor registration:", ex);
  }
}

/**
 * Normalize a user-entered stream URL or Chzzk channel ID into an https URL.
 *
 * @param {string} raw
 * @returns {string}
 */
export function normalizeStreamUrl(raw) {
  if (typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }

  // Raw 32-char Chzzk channel ID
  if (/^[0-9a-f]{32}$/i.test(trimmed)) {
    return `https://chzzk.naver.com/live/${trimmed}`;
  }

  let withProto = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(withProto)) {
    withProto = `https://${withProto}`;
  }

  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    // Convert chzzk.naver.com/<32-hex> channel page to /live/<32-hex>
    if (
      parsed.hostname === "chzzk.naver.com" &&
      /^\/([0-9a-f]{32})\/?$/i.test(parsed.pathname)
    ) {
      const id = parsed.pathname.match(/^\/([0-9a-f]{32})\/?$/i)[1];
      return `https://chzzk.naver.com/live/${id}`;
    }
    return parsed.href;
  } catch {
    return "";
  }
}

/**
 * Derive a dedicated popout chat URL for supported streaming platforms.
 *
 * @param {string|object} entry
 * @returns {string}
 */
export function getChatUrlForEntry(entry) {
  const urlStr = typeof entry === "string" ? entry : entry?.url || "";
  if (!urlStr) {
    return "";
  }
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    // Chzzk: https://chzzk.naver.com/live/<32-hex> -> /live/<32-hex>/chat
    if (host === "chzzk.naver.com") {
      const m = parsed.pathname.match(/^\/(?:live\/)?([0-9a-f]{32})/i);
      if (m) {
        return `https://chzzk.naver.com/live/${m[1]}/chat`;
      }
    }

    // YouTube: watch?v=<id> or /live/<id>
    if (host === "youtube.com" || host === "m.youtube.com") {
      let videoId = parsed.searchParams.get("v");
      if (!videoId) {
        const lm = parsed.pathname.match(/^\/live\/([a-zA-Z0-9_-]+)/);
        if (lm) {
          videoId = lm[1];
        }
      }
      if (videoId) {
        return `https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(videoId)}`;
      }
    }
    if (host === "youtu.be") {
      const videoId = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (videoId) {
        return `https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(videoId)}`;
      }
    }

    // Twitch: twitch.tv/<channel>
    if (host === "twitch.tv") {
      const channel = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (channel && !["directory", "videos", "popout"].includes(channel)) {
        return `https://www.twitch.tv/popout/${encodeURIComponent(channel)}/chat?darkpopout`;
      }
    }

    return "";
  } catch {
    return "";
  }
}

/**
 * Normalize a slot entry (string URL or descriptor object).
 *
 * @param {string|object} entry
 * @returns {object|null}
 */
function normalizeEntry(entry) {
  if (typeof entry === "string") {
    const url = normalizeStreamUrl(entry);
    return url ? { url } : null;
  }
  if (!entry || typeof entry !== "object") {
    return null;
  }
  const url = normalizeStreamUrl(entry.url || entry.channelId || "");
  if (!url) {
    return null;
  }
  return {
    url,
    title: typeof entry.title === "string" ? entry.title : "",
    channelKey: typeof entry.channelKey === "string" ? entry.channelKey : "",
    channelName: typeof entry.channelName === "string" ? entry.channelName : "",
    color: typeof entry.color === "string" ? entry.color : "",
    muted: Boolean(entry.muted),
  };
}

class PolarisAstrolabeImpl {
  #pendingSlots = null;

  getSavedSlots() {
    try {
      const raw = Services.prefs.getStringPref(PREF_SAVED_SLOTS, "[]");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .map(normalizeEntry)
        .filter(Boolean)
        .slice(0, ASTROLABE_MAX_SLOTS);
    } catch {
      return [];
    }
  }

  saveSlots(slots) {
    const normalized = (Array.isArray(slots) ? slots : [])
      .map(normalizeEntry)
      .filter(Boolean)
      .slice(0, ASTROLABE_MAX_SLOTS);
    Services.prefs.setStringPref(PREF_SAVED_SLOTS, JSON.stringify(normalized));
    return normalized;
  }

  getLayoutPref() {
    return Services.prefs.getStringPref(PREF_LAST_LAYOUT, "auto");
  }

  setLayoutPref(layout) {
    Services.prefs.setStringPref(PREF_LAST_LAYOUT, String(layout || "auto"));
  }

  getVideoOnlyPref() {
    return Services.prefs.getBoolPref(PREF_VIDEO_ONLY, true);
  }

  setVideoOnlyPref(enabled) {
    Services.prefs.setBoolPref(PREF_VIDEO_ONLY, Boolean(enabled));
  }

  getSyncChatPref() {
    return Services.prefs.getBoolPref(PREF_SYNC_CHAT, true);
  }

  setSyncChatPref(enabled) {
    Services.prefs.setBoolPref(PREF_SYNC_CHAT, Boolean(enabled));
  }

  getChatWidthPref() {
    const val = Services.prefs.getIntPref(PREF_CHAT_WIDTH, 340);
    return Math.max(240, Math.min(600, val));
  }

  setChatWidthPref(width) {
    const clamped = Math.max(240, Math.min(600, Math.round(width)));
    Services.prefs.setIntPref(PREF_CHAT_WIDTH, clamped);
  }

  ensureActor() {
    ensureAstrolabeActor();
  }

  consumePendingSlots() {
    const pending = this.#pendingSlots;
    this.#pendingSlots = null;
    return pending;
  }

  /**
   * Open two streams side-by-side using Gecko's native Tab Split View.
   *
   * @param {Window|null} win
   * @param {Array<string|object>} entries
   * @returns {object|null}
   */
  openSplitView(win, entries) {
    const targetWin = win || lazy.BrowserWindowTracker.getTopWindow();
    if (!targetWin?.gBrowser) {
      return null;
    }

    const normalized = (Array.isArray(entries) ? entries : [])
      .map(normalizeEntry)
      .filter(Boolean)
      .slice(0, 2);

    if (normalized.length < 2) {
      return null;
    }

    const gBrowser = targetWin.gBrowser;
    const triggeringPrincipal =
      Services.scriptSecurityManager.getSystemPrincipal();

    const tab1 = gBrowser.addTab(normalized[0].url, {
      triggeringPrincipal,
      inBackground: false,
    });
    const tab2 = gBrowser.addTab(normalized[1].url, {
      triggeringPrincipal,
      inBackground: true,
    });

    const splitView = gBrowser.addTabSplitView([tab1, tab2], {
      trigger: "menu_open",
    });
    gBrowser.selectedTab = tab1;
    targetWin.focus();
    return splitView;
  }

  /**
   * Open or reuse the dedicated Astrolabe multiview tab.
   *
   * @param {Window|null} win
   * @param {Array<string|object>|null} entries
   * @param {object} [options]
   * @param {boolean} [options.append=false]
   * @param {boolean} [options.persist=true]
   */
  openMultiview(win, entries = null, options = {}) {
    const targetWin = win || lazy.BrowserWindowTracker.getTopWindow();
    if (!targetWin?.gBrowser) {
      return null;
    }

    const { append = false, persist = true } = options;

    if (Array.isArray(entries) && entries.length) {
      const incoming = entries
        .map(normalizeEntry)
        .filter(Boolean)
        .slice(0, ASTROLABE_MAX_SLOTS);

      let nextSlots = incoming;
      if (append) {
        const existing = this.getSavedSlots();
        const seen = new Set(existing.map(s => s.url));
        const merged = [...existing];
        for (const item of incoming) {
          if (!seen.has(item.url) && merged.length < ASTROLABE_MAX_SLOTS) {
            seen.add(item.url);
            merged.push(item);
          }
        }
        nextSlots = merged;
      }

      if (persist) {
        this.saveSlots(nextSlots);
      }
      this.#pendingSlots = nextSlots;
    }

    const gBrowser = targetWin.gBrowser;
    const existingTab = gBrowser.tabs.find(tab =>
      tab.linkedBrowser?.currentURI?.spec?.startsWith(ASTROLABE_URL)
    );

    if (existingTab) {
      gBrowser.selectedTab = existingTab;
      targetWin.focus();
      if (this.#pendingSlots) {
        Services.obs.notifyObservers(null, "polaris-astrolabe-reload-slots");
      }
      return existingTab;
    }

    const tab = gBrowser.addTab(ASTROLABE_URL, {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      inBackground: false,
    });
    gBrowser.selectedTab = tab;
    targetWin.focus();
    return tab;
  }
}

export const PolarisAstrolabe = new PolarisAstrolabeImpl();
