/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { MozLitElement } from "chrome://global/content/lit-utils.mjs";
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  NewTabUtils: "resource://gre/modules/NewTabUtils.sys.mjs",
  PolarisAstrolabe: "resource:///modules/PolarisAstrolabe.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
  PrivateBrowsingUtils: "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
});

const PREF_PREFIX = "polaris.starmap.";
const PREF_SHORTCUTS = "polaris.starmap.shortcuts";
const PREF_BG_PRESET = "polaris.starmap.bg_preset";
const PREF_BG_CUSTOM_URL = "polaris.starmap.bg_custom_url";
const PREF_BG_DIM = "polaris.starmap.bg_dim";
const PREF_BG_BLUR = "polaris.starmap.bg_blur";
const PREF_MEMBER_THEME = "polaris.starmap.member_theme";
const PREF_CHROME_THEME = "polaris.starmap.chrome_theme";
const PREF_SHOW_CLOCK = "polaris.starmap.show_clock";
const PREF_CLOCK_24H = "polaris.starmap.clock_24h";
const PREF_SHOW_SEARCH = "polaris.starmap.show_search";
const PREF_SHOW_SHORTCUTS = "polaris.starmap.show_shortcuts";
const PREF_SHOW_TOPSITES = "polaris.starmap.show_topsites";
const PREF_SHOW_SONAR = "polaris.starmap.show_sonar";
const PREF_SHOW_FEEDS = "polaris.starmap.show_feeds";
const PREF_SHOW_COMMUNITY = "polaris.starmap.show_community";
const PREF_SELECTED_MEMBERS = "polaris.sonar.selected_members";

const CAFE_CLUB_ID = "29424353";
const CAFE_NOTICE_MENU_ID = "130";

const YOUTUBE_CHANNELS = [
  { key: "stellive-official", id: "UC2b4WRE5BZ6SIUWBeJU8rwg" },
  { key: "ayatsuno-yuni", id: "UClbYIn9LDbbFZ9w2shX3K0g" },
  { key: "sakihane-fuya", id: "UC0YQnenKBCu5sGb7H61n6HA" },
  { key: "neneko-mashiro", id: "UC_eeSpMBz8PG4ssdBPnP07g" },
  { key: "akane-lize", id: "UC7-m6jQLinZQWIbwm9W-1iw" },
  { key: "shirayuki-hina", id: "UC1afpiIuBDcjYlmruAa0HiA" },
  { key: "arahashi-tabi", id: "UCAHVQ44O81aehLWfy9O6Elw" },
  { key: "tenko-shibuki", id: "UCYxLMfeX1CbMBll9MsGlzmw" },
  { key: "hanako-nana", id: "UCoVa7q2koUz8Ulkw67N2EKw" },
  { key: "yuzuha-riko", id: "UCj0c1jUr91dTetIQP2pFeLA" },
  { key: "aokumo-rin", id: "UCQmcltnre6aG9SkDRYZqFIg" },
  { key: "shizuki-toa", id: "UClcSEuDF_g_6g4snw_nAavw" },
  { key: "cogane-rang", id: "UCQ6LlsI7Bbj2yhSqLMI1gGA" },
  { key: "hanayo-hiyori", id: "UCHAr9pWGS30akL4MQCQT4uQ" },
  { key: "tokino-mary", id: "UC-D0pxJSfCDLGR0QfmR3qgA" },
];

const MEMBER_X_HANDLES = {
  "ayatsuno-yuni": "AyatsunoYuni",
  "sakihane-fuya": "SakihaneHuya",
  "neneko-mashiro": "NenekoMashiro",
  "akane-lize": "AkaneLize",
  "shirayuki-hina": "Shirayukihina_",
  "arahashi-tabi": "ArahashiTabi",
  "tenko-shibuki": "TenkoShibuki",
  "hanako-nana": "HanakoNana",
  "yuzuha-riko": "YuzuhaRiko",
  "aokumo-rin": "AokumoRin",
  "shizuki-toa": "ShizukiToa_",
  "cogane-rang": "CoganeRang",
  "hanayo-hiyori": "HanayoHiyori",
  "tokino-mary": "TokinoMary",
};

const X_WEB_BEARER =
  "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

const X_DEFAULT_FEATURES = {
  rweb_tipjar_consumption_enabled: true,
  responsive_web_graphql_exclude_directive_enabled: true,
  verified_phone_label_enabled: false,
  creator_subscriptions_tweet_preview_api_enabled: true,
  responsive_web_graphql_timeline_navigation_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
  communities_web_enable_tweet_community_results_fetch: true,
  c9s_tweet_anatomy_moderator_badge_enabled: true,
  articles_preview_enabled: true,
  responsive_web_edit_tweet_api_enabled: true,
  graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
  view_counts_everywhere_api_enabled: true,
  longform_notetweets_consumption_enabled: true,
  responsive_web_twitter_article_tweet_consumption_enabled: true,
  tweet_awards_web_tipping_enabled: false,
  creator_subscriptions_quote_tweet_preview_api_enabled: false,
  freedom_of_speech_not_reach_fetch_enabled: true,
  standardized_nudges_misinfo: true,
  tweet_with_visibility_results_prefer_gql_limited_actions_manifest_enabled: true,
  rweb_video_timestamps_enabled: true,
  longform_notetweets_rich_text_read_enabled: true,
  longform_notetweets_inline_media_enabled: true,
  responsive_web_enhance_cards_enabled: false,
  hidden_profile_subscriptions_enabled: true,
  subscriptions_verification_info_is_identity_verified_enabled: true,
  subscriptions_verification_info_verified_since_enabled: true,
  highlights_tab_tweets_tab_enabled: true,
  responsive_web_twitter_article_notes_tab_enabled: true,
  responsive_web_media_download_video_enabled: false,
};

const FEED_CACHE_TTL_MS = 5 * 60 * 1000;
const X_USER_ID_STORAGE_KEY = "polaris.starmap.x_user_ids.v1";
const sysGlobal = Cu.getGlobalForObject(Services);
if (!sysGlobal.__polarisStarMapFeedCache) {
  sysGlobal.__polarisStarMapFeedCache = {
    videosTs: 0,
    videos: [],
    videosPromise: null,
    xConfig: null,
    xConfigPromise: null,
    postsByKey: new Map(),
    postsInFlight: new Map(),
  };
}
const feedCache = sysGlobal.__polarisStarMapFeedCache;

function getXSessionCookies() {
  try {
    if (lazy.PrivateBrowsingUtils.isContentWindowPrivate(window)) {
      return null;
    }
  } catch {}
  const hosts = ["x.com", "twitter.com"];
  const nowMs = Date.now();
  for (const host of hosts) {
    let hasAuthToken = false;
    let ct0 = "";
    try {
      for (const cookie of Services.cookies.getCookiesFromHost(host, {})) {
        if (cookie.expiry && cookie.expiry < nowMs) {
          continue;
        }
        if (cookie.name === "auth_token" && cookie.value) {
          hasAuthToken = true;
        } else if (cookie.name === "ct0" && cookie.value) {
          ct0 = cookie.value;
        }
      }
    } catch {}
    if (hasAuthToken && ct0) {
      return { ct0 };
    }
  }
  return null;
}

function getCachedXUserMeta(screenName) {
  try {
    const raw = localStorage.getItem(X_USER_ID_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const val = JSON.parse(raw)?.[screenName.toLowerCase()];
    if (!val) {
      return null;
    }
    if (typeof val === "string") {
      return { id: val, name: "", avatar: "" };
    }
    return val;
  } catch {
    return null;
  }
}

function setCachedXUserMeta(screenName, meta) {
  try {
    const raw = localStorage.getItem(X_USER_ID_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[screenName.toLowerCase()] = meta;
    localStorage.setItem(X_USER_ID_STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

const OFFICIAL_LINKS = [
  {
    l10nId: "polaris-starmap-official-youtube",
    url: "https://www.youtube.com/@stellive_official",
  },
  {
    l10nId: "polaris-starmap-official-cafe",
    url: "https://cafe.naver.com/tteokbokk1",
  },
  {
    l10nId: "polaris-starmap-official-x",
    url: "https://x.com/StelLive_kr",
  },
  {
    l10nId: "polaris-starmap-official-chzzk",
    url: "https://chzzk.naver.com/search?query=%EC%8A%A4%ED%85%94%EB%9D%BC%EC%9D%B4%EB%B8%8C",
  },
];

const BG_PRESETS = [
  { id: "minimal", l10nId: "polaris-starmap-bg-minimal", rich: false },
  { id: "polaris-night", l10nId: "polaris-starmap-bg-polaris-night", rich: true },
  { id: "deep-space", l10nId: "polaris-starmap-bg-deep-space", rich: true },
  { id: "aurora-mist", l10nId: "polaris-starmap-bg-aurora-mist", rich: true },
];

const DEFAULT_SHORTCUTS = [
  { title: "CHZZK", url: "https://chzzk.naver.com" },
  { title: "YouTube", url: "https://www.youtube.com" },
  { title: "Naver", url: "https://www.naver.com" },
  { title: "GitHub", url: "https://github.com" },
];

const MEMBER_COLOR_FALLBACK = {
  "ayatsuno-yuni": "#B77DE4",
  "sakihane-fuya": "#5C437C",
  "neneko-mashiro": "#757875",
  "akane-lize": "#D34344",
  "shirayuki-hina": "#DFB387",
  "arahashi-tabi": "#50D3F0",
  "tenko-shibuki": "#9B89BD",
  "hanako-nana": "#FF8CA1",
  "yuzuha-riko": "#6DD65C",
  "aokumo-rin": "#7299F4",
  "shizuki-toa": "#BC43A4",
  "cogane-rang": "#C19731",
  "hanayo-hiyori": "#F89BBD",
  "tokino-mary": "#D9BE69",
};

const MEMBER_THEME_OPTIONS = [
  { key: "ayatsuno-yuni", name: "아야츠노 유니" },
  { key: "sakihane-fuya", name: "사키하네 후야" },
  { key: "neneko-mashiro", name: "네네코 마시로" },
  { key: "akane-lize", name: "아카네 리제" },
  { key: "shirayuki-hina", name: "시라유키 히나" },
  { key: "arahashi-tabi", name: "아라하시 타비" },
  { key: "tenko-shibuki", name: "텐코 시부키" },
  { key: "hanako-nana", name: "하나코 나나" },
  { key: "yuzuha-riko", name: "유즈하 리코" },
  { key: "aokumo-rin", name: "아오쿠모 린" },
  { key: "shizuki-toa", name: "시즈키 토아" },
  { key: "cogane-rang", name: "코가네 랑" },
  { key: "hanayo-hiyori", name: "하나요 히요리" },
  { key: "tokino-mary", name: "토키노 메리" },
];

function normalizeHexColor(color) {
  if (typeof color !== "string") {
    return "";
  }
  const trimmed = color.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return `#${trimmed}`;
  }
  return "";
}

function getMemberColor(ch) {
  const normalized = normalizeHexColor(ch?.personalColor);
  if (normalized && normalized.toUpperCase() !== "#867DDA") {
    return normalized;
  }
  return MEMBER_COLOR_FALLBACK[ch?.key] || "#867DDA";
}

function getElapsedParts(openDate) {
  if (!openDate) {
    return null;
  }
  let normalized = String(openDate).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(normalized)) {
    normalized = normalized.replace(" ", "T") + "+09:00";
  }
  const startMs = Date.parse(normalized);
  if (Number.isNaN(startMs)) {
    return null;
  }
  const diffMin = Math.max(0, Math.floor((Date.now() - startMs) / 60000));
  return {
    hours: Math.floor(diffMin / 60),
    mins: diffMin % 60,
  };
}

function formatScheduleTime(isoString) {
  if (!isoString) {
    return "";
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

function fetchAnonText(url, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest({ mozAnon: true });
    xhr.open("GET", url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader("Accept", "text/html,application/xhtml+xml,*/*");
    xhr.onload = () => {
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, text: xhr.responseText || "" });
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.ontimeout = () => reject(new Error("Timeout"));
    xhr.send();
  });
}

function formatRelativeDate(dateInput) {
  const ts =
    typeof dateInput === "number" ? dateInput : Date.parse(String(dateInput || ""));
  if (Number.isNaN(ts)) {
    return "";
  }
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) {
    return `${diffMin}분 전`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `${diffHr}시간 전`;
  }
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) {
    return `${diffDay}일 전`;
  }
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function normalizeUrlInput(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return "";
  }
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {}
  return "";
}

function looksLikeUrl(input) {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return false;
  }
  if (/^https?:/i.test(trimmed)) {
    return true;
  }
  if (/^localhost(:\d+)?(\/|$)/i.test(trimmed)) {
    return true;
  }
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed);
}

const IDB_NAME = "PolarisStarMapDB";
const IDB_STORE = "wallpapers";
const IDB_KEY = "custom-bg";

function openWallpaperDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadLocalWallpaper() {
  try {
    const db = await openWallpaperDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (!val) {
          resolve({ url: "", mimeType: "" });
          return;
        }
        if (typeof val === "string") {
          resolve({ url: val, mimeType: "image/*" });
          return;
        }
        if (val.blob instanceof Blob) {
          resolve({
            url: URL.createObjectURL(val.blob),
            mimeType: val.mimeType || val.blob.type || "image/*",
          });
          return;
        }
        resolve({ url: "", mimeType: "" });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return { url: "", mimeType: "" };
  }
}

async function saveLocalWallpaper(file) {
  const db = await openWallpaperDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const req = tx.objectStore(IDB_STORE).put(
      { blob: file, mimeType: file.type || "image/*" },
      IDB_KEY
    );
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export class PolarisStarMap extends MozLitElement {
  static properties = {
    now: { type: Object },
    snapshot: { type: Object },
    refreshing: { type: Boolean },
    engines: { type: Array },
    selectedEngine: { type: Object },
    engineMenuOpen: { type: Boolean },
    searchQuery: { type: String },
    shortcuts: { type: Array },
    topSites: { type: Array },
    customizeOpen: { type: Boolean },
    bgPreset: { type: String },
    bgCustomUrl: { type: String },
    bgDraftUrl: { type: String },
    localWallpaperUrl: { type: String },
    localWallpaperMime: { type: String },
    bgDim: { type: Number },
    bgBlur: { type: Number },
    memberTheme: { type: String },
    selectedMembers: { type: Array },
    showClock: { type: Boolean },
    clock24h: { type: Boolean },
    showSearch: { type: Boolean },
    showShortcuts: { type: Boolean },
    showTopSites: { type: Boolean },
    showSonar: { type: Boolean },
    showFeeds: { type: Boolean },
    youtubeVideos: { type: Array },
    xPosts: { type: Array },
    xNeedsLogin: { type: Boolean },
    showCommunity: { type: Boolean },
    cafeNotices: { type: Array },
    chzzkVods: { type: Array },
    shortcutModalOpen: { type: Boolean },
    editingShortcutIndex: { type: Number },
    draftShortcutTitle: { type: String },
    draftShortcutUrl: { type: String },
  };

  #clockTimer = null;
  #sonarListener = null;
  #prefObserver = null;
  #keyHandler = null;
  #visibilityHandler = null;

  createRenderRoot() {
    return this;
  }

  constructor() {
    super();
    this.now = new Date();
    this.snapshot = { channels: [], schedules: [] };
    this.refreshing = false;
    this.engines = [];
    this.selectedEngine = null;
    this.engineMenuOpen = false;
    this.searchQuery = "";
    this.shortcuts = [];
    this.topSites = [];
    this.customizeOpen = false;
    this.bgPreset = "minimal";
    this.bgCustomUrl = "";
    this.bgDraftUrl = "";
    this.localWallpaperUrl = "";
    this.localWallpaperMime = "";
    this.bgDim = 30;
    this.bgBlur = 0;
    this.memberTheme = "";
    this.selectedMembers = [];
    this.showClock = true;
    this.clock24h = false;
    this.showSearch = true;
    this.showShortcuts = true;
    this.showTopSites = true;
    this.showSonar = true;
    this.showFeeds = true;
    this.youtubeVideos = [];
    this.xPosts = [];
    this.xNeedsLogin = false;
    this.showCommunity = true;
    this.cafeNotices = [];
    this.chzzkVods = [];
    this.shortcutModalOpen = false;
    this.editingShortcutIndex = -1;
    this.draftShortcutTitle = "";
    this.draftShortcutUrl = "";
  }

  connectedCallback() {
    super.connectedCallback();
    this.#loadPrefs();
    this.snapshot = lazy.PolarisSonar.getSnapshot();
    this.#sonarListener = snap => {
      this.snapshot = snap;
      if (this.showCommunity && !this.chzzkVods.length && snap?.channels?.length) {
        this.#fetchChzzkVods();
      }
    };
    lazy.PolarisSonar.addListener(this.#sonarListener);

    this.#initSearch();
    this.#initTopSites();
    this.#initFeeds();
    this.#initCommunity();
    this.#loadWallpaperFromDB();

    this.#prefObserver = {
      observe: () => this.#loadPrefs(),
    };
    Services.prefs.addObserver(PREF_PREFIX, this.#prefObserver);
    Services.prefs.addObserver(PREF_SELECTED_MEMBERS, this.#prefObserver);

    this.#clockTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        const next = new Date();
        if (next.getMinutes() !== this.now.getMinutes()) {
          this.now = next;
        }
      }
    }, 10000);

    this.#keyHandler = e => {
      const target = e.composedPath()[0];
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        this.engineMenuOpen = false;
        this.customizeOpen = false;
        this.shortcutModalOpen = false;
        return;
      }

      if (
        !inInput &&
        this.showSearch &&
        (e.key === "/" ||
          ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"))
      ) {
        e.preventDefault();
        this.querySelector(".starmap-search-input")?.focus();
      }
    };
    window.addEventListener("keydown", this.#keyHandler);

    this.#visibilityHandler = () => {
      if (document.visibilityState === "visible") {
        this.now = new Date();
        if (this.showFeeds && this.xNeedsLogin && getXSessionCookies()) {
          this.#fetchXPosts();
        }
      }
    };
    document.addEventListener("visibilitychange", this.#visibilityHandler);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.#clockTimer) {
      clearInterval(this.#clockTimer);
      this.#clockTimer = null;
    }
    if (this.#sonarListener) {
      lazy.PolarisSonar.removeListener(this.#sonarListener);
      this.#sonarListener = null;
    }
    if (this.#prefObserver) {
      try {
        Services.prefs.removeObserver(PREF_PREFIX, this.#prefObserver);
        Services.prefs.removeObserver(PREF_SELECTED_MEMBERS, this.#prefObserver);
      } catch {}
      this.#prefObserver = null;
    }
    if (this.#keyHandler) {
      window.removeEventListener("keydown", this.#keyHandler);
      this.#keyHandler = null;
    }
    if (this.#visibilityHandler) {
      document.removeEventListener("visibilitychange", this.#visibilityHandler);
      this.#visibilityHandler = null;
    }
    if (this.localWallpaperUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(this.localWallpaperUrl);
      this.localWallpaperUrl = "";
    }
  }

  async #loadWallpaperFromDB() {
    const { url, mimeType } = await loadLocalWallpaper();
    if (url) {
      if (this.localWallpaperUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(this.localWallpaperUrl);
      }
      this.localWallpaperUrl = url;
      this.localWallpaperMime = mimeType;
    }
  }

  #loadPrefs() {
    this.bgPreset = Services.prefs.getStringPref(PREF_BG_PRESET, "minimal");
    this.bgCustomUrl = Services.prefs.getStringPref(PREF_BG_CUSTOM_URL, "");
    if (!this.bgDraftUrl) {
      this.bgDraftUrl = this.bgCustomUrl;
    }
    this.bgDim = Math.max(
      0,
      Math.min(85, Services.prefs.getIntPref(PREF_BG_DIM, 30))
    );
    this.bgBlur = Math.max(
      0,
      Math.min(24, Services.prefs.getIntPref(PREF_BG_BLUR, 0))
    );
    const prevTheme = this.memberTheme;
    this.memberTheme = Services.prefs.getStringPref(PREF_MEMBER_THEME, "");
    this.chromeTheme = Services.prefs.getBoolPref(PREF_CHROME_THEME, true);
    if (this.memberTheme !== prevTheme && this.showFeeds) {
      this.#fetchXPosts();
    }
    this.showClock = Services.prefs.getBoolPref(PREF_SHOW_CLOCK, true);
    this.clock24h = Services.prefs.getBoolPref(PREF_CLOCK_24H, false);
    this.showSearch = Services.prefs.getBoolPref(PREF_SHOW_SEARCH, true);
    this.showShortcuts = Services.prefs.getBoolPref(PREF_SHOW_SHORTCUTS, true);
    this.showTopSites = Services.prefs.getBoolPref(PREF_SHOW_TOPSITES, true);
    this.showSonar = Services.prefs.getBoolPref(PREF_SHOW_SONAR, true);
    this.showFeeds = Services.prefs.getBoolPref(PREF_SHOW_FEEDS, true);
    this.showCommunity = Services.prefs.getBoolPref(PREF_SHOW_COMMUNITY, true);

    try {
      const rawSelected = Services.prefs.getStringPref(
        PREF_SELECTED_MEMBERS,
        "[]"
      );
      const parsedSelected = JSON.parse(rawSelected);
      this.selectedMembers = Array.isArray(parsedSelected)
        ? parsedSelected.filter(Boolean)
        : [];
    } catch {
      this.selectedMembers = [];
    }

    try {
      const raw = Services.prefs.getStringPref(PREF_SHORTCUTS, "");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.shortcuts = parsed.filter(item => item?.title && item?.url);
          return;
        }
      }
    } catch {}
    this.shortcuts = DEFAULT_SHORTCUTS.map(item => ({ ...item }));
  }

  async #initCommunity() {
    if (!this.showCommunity) {
      return;
    }
    this.#fetchCafeNotices();
    this.#fetchChzzkVods();
  }

  async #fetchCafeNotices() {
    if (
      feedCache.cafeNotices?.length &&
      Date.now() - (feedCache.cafeTs || 0) < FEED_CACHE_TTL_MS
    ) {
      this.cafeNotices = feedCache.cafeNotices;
      return;
    }
    if (!feedCache.cafePromise) {
      feedCache.cafePromise = (async () => {
        try {
          const resp = await fetch(
            `https://apis.naver.com/cafe-web/cafe2/ArticleListV2dot1.json?search.clubid=${CAFE_CLUB_ID}&search.menuid=${CAFE_NOTICE_MENU_ID}&search.page=1&search.perPage=6`,
            {
              credentials: "omit",
              signal: AbortSignal.timeout(8000),
            }
          );
          if (!resp.ok) {
            return [];
          }
          const json = await resp.json();
          const list = json?.message?.result?.articleList || [];
          const items = list.slice(0, 6).map(it => ({
            id: it.articleId,
            title: String(it.subject || "").trim(),
            author: it.writerNickname || "스텔라이브",
            ts: Number(it.writeDateTimestamp) || 0,
            url: `https://cafe.naver.com/f-e/cafes/${CAFE_CLUB_ID}/articles/${it.articleId}`,
          }));
          if (items.length) {
            feedCache.cafeNotices = items;
            feedCache.cafeTs = Date.now();
          }
          return items;
        } finally {
          feedCache.cafePromise = null;
        }
      })();
    }
    try {
      this.cafeNotices = await feedCache.cafePromise;
    } catch {
      this.cafeNotices = feedCache.cafeNotices || [];
    }
  }

  async #fetchChzzkVods() {
    if (
      feedCache.chzzkVods?.length &&
      Date.now() - (feedCache.chzzkVodsTs || 0) < FEED_CACHE_TTL_MS
    ) {
      this.chzzkVods = feedCache.chzzkVods;
      return;
    }
    const channels = this.snapshot?.channels?.length
      ? this.snapshot.channels
      : lazy.PolarisSonar.getSnapshot()?.channels || [];
    if (!channels.length) {
      return;
    }
    if (!feedCache.chzzkVodsPromise) {
      feedCache.chzzkVodsPromise = (async () => {
        try {
          const results = await Promise.allSettled(
            channels.map(async ch => {
              const cid = ch.channelId || ch.id;
              if (!cid) {
                return [];
              }
              const resp = await fetch(
                `https://api.chzzk.naver.com/service/v1/channels/${cid}/videos?sortType=LATEST&pagingType=PAGE&page=0&size=2`,
                {
                  credentials: "omit",
                  signal: AbortSignal.timeout(8000),
                }
              );
              if (!resp.ok) {
                return [];
              }
              const json = await resp.json();
              const list = json?.content?.data || [];
              return list
                .filter(v => v?.videoNo && v?.videoTitle)
                .map(v => {
                  let normalized = String(v.publishDate || "").trim();
                  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(normalized)) {
                    normalized = normalized.replace(" ", "T") + "+09:00";
                  }
                  return {
                    videoNo: v.videoNo,
                    title: v.videoTitle,
                    memberKey: ch.key,
                    memberName: ch.name,
                    ts: Date.parse(normalized) || 0,
                    url: `https://chzzk.naver.com/video/${v.videoNo}`,
                  };
                });
            })
          );
          const merged = results
            .filter(r => r.status === "fulfilled")
            .flatMap(r => r.value)
            .sort((a, b) => b.ts - a.ts)
            .slice(0, 24);
          if (merged.length) {
            feedCache.chzzkVods = merged;
            feedCache.chzzkVodsTs = Date.now();
          }
          return merged;
        } finally {
          feedCache.chzzkVodsPromise = null;
        }
      })();
    }
    try {
      this.chzzkVods = await feedCache.chzzkVodsPromise;
    } catch {
      this.chzzkVods = feedCache.chzzkVods || [];
    }
  }

  async #initFeeds() {
    if (!this.showFeeds) {
      return;
    }
    this.#fetchYouTubeVideos();
    this.#fetchXPosts();
  }

  async #fetchYouTubeVideos() {
    if (
      feedCache.videos.length &&
      Date.now() - feedCache.videosTs < FEED_CACHE_TTL_MS
    ) {
      this.youtubeVideos = feedCache.videos;
      return;
    }

    if (!feedCache.videosPromise) {
      feedCache.videosPromise = (async () => {
        try {
          const results = await Promise.allSettled(
            YOUTUBE_CHANNELS.map(async ch => {
              const resp = await fetch(
                `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`,
                {
                  credentials: "omit",
                  referrerPolicy: "no-referrer",
                  signal: AbortSignal.timeout(8000),
                }
              );
              if (!resp.ok) {
                return [];
              }
              const xmlText = await resp.text();
              const doc = new DOMParser().parseFromString(
                xmlText,
                "application/xml"
              );
              return Array.from(doc.querySelectorAll("entry"))
                .slice(0, 3)
                .map(entry => {
                  const videoId =
                    entry
                      .getElementsByTagName("yt:videoId")[0]
                      ?.textContent?.trim() || "";
                  const title =
                    entry.querySelector("title")?.textContent?.trim() || "";
                  const author =
                    entry.querySelector("author > name")?.textContent?.trim() ||
                    "";
                  const published =
                    entry.querySelector("published")?.textContent?.trim() || "";
                  if (!videoId) {
                    return null;
                  }
                  return {
                    videoId,
                    title,
                    author,
                    channelKey: ch.key,
                    published,
                    publishedTs: Date.parse(published) || 0,
                    url: `https://www.youtube.com/watch?v=${videoId}`,
                    thumb: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
                  };
                })
                .filter(Boolean);
            })
          );

          const merged = results
            .filter(r => r.status === "fulfilled")
            .flatMap(r => r.value)
            .sort((a, b) => b.publishedTs - a.publishedTs)
            .slice(0, 30);

          if (merged.length) {
            feedCache.videos = merged;
            feedCache.videosTs = Date.now();
          }
          return merged;
        } finally {
          feedCache.videosPromise = null;
        }
      })();
    }

    try {
      this.youtubeVideos = await feedCache.videosPromise;
    } catch {
      this.youtubeVideos = feedCache.videos || [];
    }
  }

  async #resolveXGraphQLConfig() {
    if (
      feedCache.xConfig &&
      Date.now() - feedCache.xConfig.ts < 60 * 60 * 1000
    ) {
      return feedCache.xConfig;
    }
    if (!feedCache.xConfigPromise) {
      feedCache.xConfigPromise = (async () => {
        try {
          const homeResp = await fetch("https://x.com/home", {
            credentials: "include",
            signal: AbortSignal.timeout(8000),
          });
          if (!homeResp.ok) {
            return null;
          }
          const html = await homeResp.text();
          const scriptMatches = Array.from(
            html.matchAll(
              /https:\/\/abs\.twimg\.com\/responsive-web\/client-web\/(?:main|api)\.[a-zA-Z0-9_-]+\.js/g
            )
          ).map(m => m[0]);
          const uniqueUrls = [...new Set(scriptMatches)].slice(0, 4);
          let userByScreenNameId = "";
          let userTweetsId = "";
          for (const scriptUrl of uniqueUrls) {
            try {
              const jsResp = await fetch(scriptUrl, {
                credentials: "omit",
                signal: AbortSignal.timeout(8000),
              });
              if (!jsResp.ok) {
                continue;
              }
              const jsText = await jsResp.text();
              if (!userByScreenNameId) {
                const m1 = jsText.match(
                  /queryId:"([A-Za-z0-9_-]+)",operationName:"UserByScreenName"/
                );
                if (m1) {
                  userByScreenNameId = m1[1];
                }
              }
              if (!userTweetsId) {
                const m2 = jsText.match(
                  /queryId:"([A-Za-z0-9_-]+)",operationName:"UserTweets"/
                );
                if (m2) {
                  userTweetsId = m2[1];
                }
              }
              if (userByScreenNameId && userTweetsId) {
                break;
              }
            } catch {}
          }
          if (!userByScreenNameId || !userTweetsId) {
            return null;
          }
          const cfg = {
            ts: Date.now(),
            userByScreenNameId,
            userTweetsId,
          };
          feedCache.xConfig = cfg;
          return cfg;
        } finally {
          feedCache.xConfigPromise = null;
        }
      })();
    }
    return feedCache.xConfigPromise;
  }

  async #fetchXGraphQL(url, ct0) {
    const resp = await fetch(url, {
      credentials: "include",
      headers: {
        authorization: `Bearer ${X_WEB_BEARER}`,
        "x-csrf-token": ct0,
        "x-twitter-active-user": "yes",
        "x-twitter-auth-type": "OAuth2Session",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return resp.json();
  }

  async #fetchSingleXTimeline(screenName) {
    const session = getXSessionCookies();
    if (!session) {
      return [];
    }

    const memCached = feedCache.postsByKey.get(screenName);
    if (memCached && Date.now() - memCached.ts < FEED_CACHE_TTL_MS) {
      return memCached.items;
    }

    if (!feedCache.postsInFlight.has(screenName)) {
      const promise = (async () => {
        try {
          const cfg = await this.#resolveXGraphQLConfig();
          if (!cfg) {
            return memCached?.items || [];
          }

          let userMeta = getCachedXUserMeta(screenName);
          if (!userMeta?.id || !userMeta?.avatar) {
            const vars = encodeURIComponent(
              JSON.stringify({
                screen_name: screenName,
                withSafetyModeUserFields: true,
              })
            );
            const feats = encodeURIComponent(JSON.stringify(X_DEFAULT_FEATURES));
            const userJson = await this.#fetchXGraphQL(
              `https://x.com/i/api/graphql/${cfg.userByScreenNameId}/UserByScreenName?variables=${vars}&features=${feats}`,
              session.ct0
            );
            const uRes = userJson?.data?.user?.result;
            const id = uRes?.rest_id || userMeta?.id || "";
            const name =
              uRes?.core?.name || uRes?.legacy?.name || userMeta?.name || "";
            const avatar =
              uRes?.avatar?.image_url ||
              uRes?.legacy?.profile_image_url_https ||
              userMeta?.avatar ||
              "";
            if (id) {
              userMeta = { id, name, avatar };
              setCachedXUserMeta(screenName, userMeta);
            }
          }
          if (!userMeta?.id) {
            return memCached?.items || [];
          }

          const tVars = encodeURIComponent(
            JSON.stringify({
              userId: userMeta.id,
              count: 15,
              includePromotedContent: false,
              withQuickPromoteEligibilityTweetFields: false,
              withVoice: true,
              withV2Timeline: true,
            })
          );
          const tFeats = encodeURIComponent(JSON.stringify(X_DEFAULT_FEATURES));
          const tweetsJson = await this.#fetchXGraphQL(
            `https://x.com/i/api/graphql/${cfg.userTweetsId}/UserTweets?variables=${tVars}&features=${tFeats}`,
            session.ct0
          );

          const instructions =
            tweetsJson?.data?.user?.result?.timeline_v2?.timeline?.instructions ||
            tweetsJson?.data?.user?.result?.timeline?.timeline?.instructions ||
            [];

          const rawTweets = [];
          for (const inst of instructions) {
            if (
              inst.type === "TimelineAddEntries" &&
              Array.isArray(inst.entries)
            ) {
              for (const entry of inst.entries) {
                const res = entry?.content?.itemContent?.tweet_results?.result;
                if (res) {
                  rawTweets.push(res);
                }
              }
            }
          }

          const items = rawTweets
            .map(r => (r.__typename === "TweetWithVisibilityResults" ? r.tweet : r))
            .filter(t => t?.rest_id && t?.legacy?.full_text)
            .map(t => {
              const uRes = t.core?.user_results?.result || {};
              const userLegacy = uRes.legacy || {};
              const userCore = uRes.core || {};
              const handle =
                userCore.screen_name || userLegacy.screen_name || screenName;
              const author =
                userCore.name ||
                userLegacy.name ||
                userMeta.name ||
                screenName;
              const avatar =
                uRes.avatar?.image_url ||
                userLegacy.profile_image_url_https ||
                userMeta.avatar ||
                "";
              return {
                id: t.rest_id,
                author,
                handle,
                avatar,
                createdAt: t.legacy.created_at || "",
                createdTs: Date.parse(t.legacy.created_at) || 0,
                text: String(t.legacy.full_text || "").trim(),
                url: `https://x.com/${handle}/status/${t.rest_id}`,
              };
            });

          if (items.length) {
            feedCache.postsByKey.set(screenName, { ts: Date.now(), items });
          }
          return items;
        } catch (e) {
          console.warn(`[StarMap] X GraphQL failed for ${screenName}:`, e);
          return memCached?.items || [];
        } finally {
          feedCache.postsInFlight.delete(screenName);
        }
      })();
      feedCache.postsInFlight.set(screenName, promise);
    }

    return feedCache.postsInFlight.get(screenName);
  }

  async #fetchXPosts() {
    const session = getXSessionCookies();
    if (!session) {
      this.xNeedsLogin = true;
      this.xPosts = [];
      return;
    }
    this.xNeedsLogin = false;

    try {
      const handles = ["StelLive_kr"];
      if (this.memberTheme && MEMBER_X_HANDLES[this.memberTheme]) {
        handles.push(MEMBER_X_HANDLES[this.memberTheme]);
      }
      const results = await Promise.allSettled(
        handles.map(h => this.#fetchSingleXTimeline(h))
      );
      const merged = results
        .filter(r => r.status === "fulfilled")
        .flatMap(r => r.value)
        .sort((a, b) => b.createdTs - a.createdTs)
        .slice(0, 10);
      this.xPosts = merged;
    } catch (e) {
      console.warn("[StarMap] X timeline fetch failed:", e);
      this.xPosts = [];
    }
  }

  async #initTopSites() {
    try {
      const sites = await lazy.NewTabUtils.activityStreamLinks.getTopSites({
        numItems: 10,
      });
      if (Array.isArray(sites)) {
        this.topSites = sites.filter(s => s?.url).slice(0, 6);
      }
    } catch {
      this.topSites = [];
    }
  }

  async #initSearch() {
    try {
      if (typeof Services.search.init === "function") {
        await Services.search.init();
      }
      const engines = await Services.search.getVisibleEngines();
      const defaultEngine = await Services.search.getDefault();
      this.engines = engines || [];
      this.selectedEngine = defaultEngine || this.engines[0] || null;
    } catch {
      this.engines = [];
      this.selectedEngine = null;
    }
  }

  #openUrl(url, inNewTab = false) {
    if (!url) {
      return;
    }
    const topWin = window.browsingContext?.topChromeWindow;
    if (url === "about:newtab") {
      if (topWin?.openTrustedLinkIn) {
        topWin.openTrustedLinkIn(url, inNewTab ? "tab" : "current");
      }
      return;
    }
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return;
    }
    if (topWin?.openWebLinkIn) {
      topWin.openWebLinkIn(parsed.href, inNewTab ? "tab" : "current");
    } else if (topWin?.openLinkIn) {
      topWin.openLinkIn(parsed.href, inNewTab ? "tab" : "current", {
        triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
      });
    }
  }

  #handleSearchSubmit(e) {
    e.preventDefault();
    const q = this.searchQuery.trim();
    if (!q) {
      return;
    }
    let targetUrl = "";
    if (looksLikeUrl(q)) {
      targetUrl = normalizeUrlInput(q);
    } else if (this.selectedEngine) {
      targetUrl = this.selectedEngine.getSubmission(q).uri.spec;
    } else {
      targetUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    }
    this.#openUrl(targetUrl, Boolean(e.ctrlKey || e.metaKey));
  }

  #saveShortcuts(next) {
    this.shortcuts = next;
    Services.prefs.setStringPref(PREF_SHORTCUTS, JSON.stringify(next));
  }

  #openAddShortcut() {
    this.editingShortcutIndex = -1;
    this.draftShortcutTitle = "";
    this.draftShortcutUrl = "";
    this.shortcutModalOpen = true;
  }

  #openEditShortcut(e, index) {
    e.preventDefault();
    e.stopPropagation();
    const item = this.shortcuts[index];
    if (!item) {
      return;
    }
    this.editingShortcutIndex = index;
    this.draftShortcutTitle = item.title;
    this.draftShortcutUrl = item.url;
    this.shortcutModalOpen = true;
  }

  #deleteShortcut(e, index) {
    e.preventDefault();
    e.stopPropagation();
    const next = this.shortcuts.filter((_, i) => i !== index);
    this.#saveShortcuts(next);
  }

  #submitShortcutModal(e) {
    e.preventDefault();
    const title = this.draftShortcutTitle.trim();
    const url = normalizeUrlInput(this.draftShortcutUrl);
    if (!title || !url) {
      return;
    }
    const next = [...this.shortcuts];
    if (this.editingShortcutIndex >= 0 && next[this.editingShortcutIndex]) {
      next[this.editingShortcutIndex] = { title, url };
    } else {
      next.push({ title, url });
    }
    this.#saveShortcuts(next);
    this.shortcutModalOpen = false;
  }

  async #refreshSonar() {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;
    try {
      await lazy.PolarisSonar.pingAll();
      this.snapshot = lazy.PolarisSonar.getSnapshot();
    } finally {
      this.refreshing = false;
    }
  }

  #openSidebar(commandId) {
    const topWin = window.browsingContext?.topChromeWindow;
    topWin?.SidebarController?.show(commandId);
  }

  #switchToDefaultHome() {
    Services.prefs.setBoolPref("polaris.starmap.enabled", false);
    const topWin = window.browsingContext?.topChromeWindow;
    if (topWin?.gBrowser?.preloadedBrowser) {
      try {
        topWin.NewTabPagePreloading?.removePreloadedBrowser(topWin);
      } catch {}
    }
    this.customizeOpen = false;
    this.#openUrl("about:newtab", false);
  }

  #selectBgPreset(presetId) {
    Services.prefs.setStringPref(PREF_BG_PRESET, presetId);
  }

  #applyCustomBgUrl() {
    const url = normalizeUrlInput(this.bgDraftUrl);
    if (!url) {
      return;
    }
    Services.prefs.setStringPref(PREF_BG_CUSTOM_URL, url);
    Services.prefs.setStringPref(PREF_BG_PRESET, "custom-url");
  }

  async #handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    await saveLocalWallpaper(file);
    if (this.localWallpaperUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(this.localWallpaperUrl);
    }
    this.localWallpaperUrl = URL.createObjectURL(file);
    this.localWallpaperMime = file.type || "";
    Services.prefs.setStringPref(PREF_BG_PRESET, "custom-file");
  }

  #isVideoWallpaper() {
    return (
      this.bgPreset === "custom-file" &&
      Boolean(this.localWallpaperUrl) &&
      this.localWallpaperMime.startsWith("video/")
    );
  }

  #getActiveAccentStyle() {
    if (!this.memberTheme) {
      return "";
    }
    const ch = (this.snapshot?.channels || []).find(
      c => c.key === this.memberTheme
    );
    const color = getMemberColor(ch || { key: this.memberTheme });
    return color ? `--starmap-accent: ${color}` : "";
  }

  #getBackgroundStyle() {
    let imageUrl = "";
    if (this.bgPreset === "custom-url" && this.bgCustomUrl) {
      imageUrl = this.bgCustomUrl;
    } else if (
      this.bgPreset === "custom-file" &&
      this.localWallpaperUrl &&
      !this.#isVideoWallpaper()
    ) {
      imageUrl = this.localWallpaperUrl;
    }

    const parts = [];
    if (imageUrl) {
      try {
        const parsed = new URL(imageUrl);
        if (
          parsed.protocol === "https:" ||
          parsed.protocol === "http:" ||
          parsed.protocol === "blob:"
        ) {
          const safeUrl = parsed.href
            .replace(/\\/g, "\\\\")
            .replace(/"/g, '\\"')
            .replace(/[\r\n]/g, "");
          parts.push(`background-image: url("${safeUrl}")`);
        }
      } catch {}
    }
    if (this.bgBlur > 0 && this.bgPreset !== "minimal") {
      parts.push(`filter: blur(${this.bgBlur}px)`);
    }
    return parts.join("; ");
  }

  #isRichBackground() {
    if (this.bgPreset === "minimal") {
      return false;
    }
    if (this.bgPreset === "custom-url") {
      return Boolean(this.bgCustomUrl);
    }
    if (this.bgPreset === "custom-file") {
      return Boolean(this.localWallpaperUrl);
    }
    return true;
  }

  #renderClockInline() {
    if (!this.showClock) {
      return nothing;
    }
    const timeFormatter = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: !this.clock24h,
    });
    const dateFormatter = new Intl.DateTimeFormat(undefined, {
      month: "long",
      day: "numeric",
      weekday: "short",
    });

    return html`
      <div class="starmap-clock-inline">
        <span class="starmap-clock-time">${timeFormatter.format(this.now)}</span>
        <span class="starmap-clock-date">${dateFormatter.format(this.now)}</span>
      </div>
    `;
  }

  #renderSearch() {
    if (!this.showSearch) {
      return nothing;
    }
    const engineName = this.selectedEngine?.name || "Search";
    const engineIcon =
      this.selectedEngine?.iconURI?.spec ||
      "chrome://global/skin/icons/search-glass.svg";

    return html`
      <div class="starmap-search-wrap">
        <form
          class="starmap-search-form"
          @submit=${e => this.#handleSearchSubmit(e)}
        >
          <button
            type="button"
            class="starmap-engine-btn"
            data-l10n-id="polaris-starmap-search-engine-label"
            data-l10n-attrs="title"
            @click=${() => {
              this.engineMenuOpen = !this.engineMenuOpen;
            }}
          >
            <img class="starmap-engine-icon" src=${engineIcon} alt="" />
          </button>

          <input
            type="text"
            class="starmap-search-input"
            .value=${this.searchQuery}
            data-l10n-id="polaris-starmap-search-placeholder"
            data-l10n-args=${JSON.stringify({ engine: engineName })}
            data-l10n-attrs="placeholder"
            @input=${e => {
              this.searchQuery = e.target.value;
            }}
          />
        </form>

        ${this.engineMenuOpen && this.engines.length
          ? html`
              <div class="starmap-engine-menu">
                ${this.engines.map(
                  engine => html`
                    <button
                      type="button"
                      class="starmap-engine-option ${engine === this.selectedEngine
                        ? "active"
                        : ""}"
                      @click=${() => {
                        this.selectedEngine = engine;
                        this.engineMenuOpen = false;
                      }}
                    >
                      <img
                        class="starmap-engine-icon"
                        src=${engine.iconURI?.spec ||
                        "chrome://global/skin/icons/search-glass.svg"}
                        alt=""
                      />
                      <span>${engine.name}</span>
                    </button>
                  `
                )}
              </div>
            `
          : nothing}
      </div>
    `;
  }

  #renderShortcuts() {
    const shortcutUrls = new Set(
      this.shortcuts.map(s => s.url.replace(/\/+$/, ""))
    );
    const filteredTopSites = this.showTopSites
      ? this.topSites.filter(
          s => !shortcutUrls.has(String(s.url).replace(/\/+$/, ""))
        )
      : [];

    if (!this.showShortcuts && !filteredTopSites.length) {
      return nothing;
    }

    return html`
      ${this.showShortcuts
        ? html`
            <div class="starmap-shortcuts-strip">
              ${this.shortcuts.map((item, index) => {
                const initial = (item.title || "?").trim().charAt(0).toUpperCase();
                return html`
                  <a
                    class="starmap-shortcut-tile"
                    href=${item.url}
                    @click=${e => {
                      if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                        e.preventDefault();
                        this.#openUrl(item.url, false);
                      }
                    }}
                  >
                    <span class="starmap-shortcut-actions">
                      <button
                        type="button"
                        class="starmap-shortcut-mini-btn"
                        data-l10n-id="polaris-starmap-shortcut-edit"
                        data-l10n-attrs="title"
                        @click=${e => this.#openEditShortcut(e, index)}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        class="starmap-shortcut-mini-btn"
                        data-l10n-id="polaris-starmap-shortcut-delete"
                        data-l10n-attrs="title"
                        @click=${e => this.#deleteShortcut(e, index)}
                      >
                        ✕
                      </button>
                    </span>
                    ${this.#renderShortcutIcon(item.url, item.title)}
                    <span class="starmap-shortcut-title">${item.title}</span>
                  </a>
                `;
              })}

              <button
                type="button"
                class="starmap-shortcut-tile"
                @click=${() => this.#openAddShortcut()}
              >
                <span class="starmap-shortcut-icon-box">+</span>
                <span
                  class="starmap-shortcut-title"
                  data-l10n-id="polaris-starmap-shortcut-add"
                ></span>
              </button>
            </div>
          `
        : nothing}

      ${filteredTopSites.length
        ? html`
            <div class="starmap-topsites-section">
              <div
                class="starmap-topsites-label"
                data-l10n-id="polaris-starmap-topsites-label"
              ></div>
              <div class="starmap-shortcuts-strip">
                ${filteredTopSites.map(site => {
                  let label = site.title || "";
                  if (!label) {
                    try {
                      label = new URL(site.url).hostname.replace(/^www\./, "");
                    } catch {
                      label = site.url;
                    }
                  }
                  return html`
                    <a
                      class="starmap-shortcut-tile"
                      href=${site.url}
                      title=${label}
                      @click=${e => {
                        if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                          e.preventDefault();
                          this.#openUrl(site.url, false);
                        }
                      }}
                    >
                      ${this.#renderShortcutIcon(site.url, label)}
                      <span class="starmap-shortcut-title">${label}</span>
                    </a>
                  `;
                })}
              </div>
            </div>
          `
        : nothing}
    `;
  }

  #renderShortcutIcon(url, label) {
    const cleaned = String(label || "")
      .replace(/^\(\d+\)\s*/, "")
      .trim();
    const initial = (
      cleaned.match(/[\p{L}\p{N}]/u)?.[0] ||
      cleaned.charAt(0) ||
      "?"
    ).toUpperCase();
    let iconUrl = "";
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        iconUrl = `page-icon:${parsed.href}`;
      }
    } catch {
      iconUrl = "";
    }
    return html`
      <span class="starmap-shortcut-icon-box">
        <span class="starmap-shortcut-initial">${initial}</span>
        ${iconUrl
          ? html`<img
              class="starmap-shortcut-favicon"
              src=${iconUrl}
              alt=""
              loading="lazy"
              @load=${e => {
                if (e.target.naturalWidth > 0) {
                  e.target.parentElement?.classList.add("has-favicon");
                }
              }}
              @error=${e => {
                e.target.remove();
              }}
            />`
          : nothing}
      </span>
    `;
  }

  #isMemberSelected(key) {
    if (!this.selectedMembers?.length) {
      return true;
    }
    return this.selectedMembers.includes(key);
  }

  #toggleMemberFilter(key) {
    const allKeys = (this.snapshot?.channels || []).map(c => c.key);
    const current = new Set(this.selectedMembers || []);
    if (current.has(key)) {
      current.delete(key);
    } else {
      current.add(key);
    }
    const next =
      current.size === 0 || (allKeys.length && current.size >= allKeys.length)
        ? []
        : [...current];
    this.selectedMembers = next;
    Services.prefs.setStringPref(PREF_SELECTED_MEMBERS, JSON.stringify(next));
  }

  #clearMemberFilter() {
    this.selectedMembers = [];
    Services.prefs.setStringPref(PREF_SELECTED_MEMBERS, "[]");
  }

  #renderSonar() {
    if (!this.showSonar) {
      return nothing;
    }
    const allChannels = this.snapshot?.channels || [];
    const channels = allChannels.filter(ch => this.#isMemberSelected(ch.key));
    const liveChannels = channels.filter(ch => ch.live?.isLive);
    const allSchedules = this.snapshot?.schedules || [];
    const schedules = this.selectedMembers?.length
      ? allSchedules.filter(item => {
          const matched = allChannels.find(c => c.name === item.stellarName);
          return matched ? this.#isMemberSelected(matched.key) : false;
        })
      : allSchedules;

    return html`
      <div class="starmap-deck">
        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-sonar-live-heading"
              ></h2>
              <span class="starmap-count-badge">${liveChannels.length}</span>
              ${this.selectedMembers?.length
                ? html`
                    <button
                      type="button"
                      class="starmap-icon-btn"
                      data-l10n-id="polaris-starmap-filter-active"
                      data-l10n-args=${JSON.stringify({
                        count: this.selectedMembers.length,
                      })}
                      @click=${() => {
                        this.customizeOpen = true;
                      }}
                    ></button>
                  `
                : nothing}
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              ${liveChannels.length === 2
                ? html`
                    <button
                      type="button"
                      class="starmap-icon-btn"
                      data-l10n-id="polaris-starmap-open-splitview"
                      @click=${() => {
                        const win =
                          window.browsingContext?.topChromeWindow || window.top;
                        lazy.PolarisAstrolabe.openSplitView(
                          win,
                          liveChannels.slice(0, 2).map(ch => ({
                            url:
                              ch.live?.liveUrl ||
                              `https://chzzk.naver.com/live/${ch.channelId}`,
                            channelKey: ch.key,
                            channelName: ch.name,
                            title: ch.live?.liveTitle || ch.name,
                            color: getMemberColor(ch),
                          }))
                        );
                      }}
                    ></button>
                  `
                : nothing}
              <button
                type="button"
                class="starmap-icon-btn"
                data-l10n-id="polaris-starmap-open-astrolabe"
                @click=${() => {
                  const win =
                    window.browsingContext?.topChromeWindow || window.top;
                  const entries = liveChannels.length
                    ? liveChannels.map(ch => ({
                        url:
                          ch.live?.liveUrl ||
                          `https://chzzk.naver.com/live/${ch.channelId}`,
                        channelKey: ch.key,
                        channelName: ch.name,
                        title: ch.live?.liveTitle || ch.name,
                        color: getMemberColor(ch),
                      }))
                    : null;
                  lazy.PolarisAstrolabe.openMultiview(win, entries);
                }}
              ></button>
              <button
                type="button"
                class="starmap-icon-btn"
                ?disabled=${this.refreshing}
                data-l10n-id="polaris-starmap-sonar-refresh"
                @click=${() => this.#refreshSonar()}
              ></button>
            </div>
          </div>

          ${liveChannels.length
            ? html`
                <div class="starmap-live-grid">
                  ${liveChannels.map(ch => {
                    const color = getMemberColor(ch);
                    const initial = (ch.name || "?").slice(0, 1);
                    const elapsed = getElapsedParts(ch.live?.openDate);
                    const liveUrl =
                      ch.live?.liveUrl ||
                      `https://chzzk.naver.com/live/${ch.channelId || ch.id}`;
                    return html`
                      <a
                        class="starmap-live-card"
                        href=${liveUrl}
                        style=${`--member-color: ${color}`}
                        @click=${e => {
                          if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                            e.preventDefault();
                            this.#openUrl(liveUrl, false);
                          }
                        }}
                      >
                        <div class="starmap-avatar-ring">
                          ${ch.live?.imageUrl
                            ? html`<img src=${ch.live.imageUrl} alt="" />`
                            : html`<span class="starmap-avatar-fallback"
                                >${initial}</span
                              >`}
                        </div>
                        <div class="starmap-live-meta">
                          <div class="starmap-live-top">
                            <span class="starmap-member-name">${ch.name}</span>
                            <span
                              class="starmap-live-pill"
                              data-l10n-id="polaris-starmap-sonar-live-badge"
                            ></span>
                          </div>
                          <div class="starmap-live-title">
                            ${ch.live?.title || ch.name}
                          </div>
                          <div class="starmap-live-sub">
                            ${ch.live?.category
                              ? html`<span class="starmap-tag"
                                  >${ch.live.category}</span
                                >`
                              : nothing}
                            ${typeof ch.live?.viewerCount === "number"
                              ? html`<span
                                  data-l10n-id="polaris-starmap-sonar-viewers"
                                  data-l10n-args=${JSON.stringify({
                                    count: ch.live.viewerCount.toLocaleString(),
                                  })}
                                ></span>`
                              : nothing}
                            ${elapsed
                              ? html`<span
                                  data-l10n-id=${elapsed.hours > 0
                                    ? "polaris-starmap-sonar-elapsed-hm"
                                    : "polaris-starmap-sonar-elapsed-m"}
                                  data-l10n-args=${JSON.stringify(elapsed)}
                                ></span>`
                              : nothing}
                          </div>
                        </div>
                      </a>
                    `;
                  })}
                </div>
              `
            : html`
                <div class="starmap-empty">
                  <div data-l10n-id="polaris-starmap-sonar-live-empty"></div>
                  ${channels.length
                    ? html`
                        <div class="starmap-offline-channels">
                          ${channels.map(ch => {
                            const color = getMemberColor(ch);
                            const chUrl = `https://chzzk.naver.com/${
                              ch.channelId || ch.id
                            }`;
                            return html`
                              <a
                                class="starmap-offline-chip"
                                href=${chUrl}
                                style=${`--member-color: ${color}`}
                                @click=${e => {
                                  if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                                    e.preventDefault();
                                    this.#openUrl(chUrl, false);
                                  }
                                }}
                              >
                                <span class="starmap-schedule-dot"></span>
                                <span>${ch.name}</span>
                              </a>
                            `;
                          })}
                        </div>
                      `
                    : nothing}
                </div>
              `}
        </section>

        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-sonar-schedule-heading"
              ></h2>
              <span class="starmap-count-badge">${schedules.length}</span>
            </div>
          </div>

          ${schedules.length
            ? html`
                <div class="starmap-schedule-list">
                  ${schedules.map(item => {
                    const matchedChannel = allChannels.find(
                      c => c.name === item.stellarName
                    );
                    const color = getMemberColor(matchedChannel || item);
                    const timeStr = item.isFixedTime
                      ? formatScheduleTime(item.startDateTime)
                      : "";
                    return html`
                      <div
                        class="starmap-schedule-item"
                        style=${`--member-color: ${color}`}
                      >
                        ${item.isFixedTime && timeStr
                          ? html`<span class="starmap-schedule-time"
                              >${timeStr}</span
                            >`
                          : html`<span
                              class="starmap-schedule-time"
                              data-l10n-id="polaris-starmap-schedule-unfixed"
                            ></span>`}
                        <span class="starmap-schedule-dot"></span>
                        <div class="starmap-schedule-body">
                          <div class="starmap-schedule-member">
                            ${item.stellarName || ""}
                          </div>
                          <div class="starmap-schedule-title">
                            ${item.title || ""}
                          </div>
                          ${item.remark
                            ? html`<div class="starmap-schedule-remark">
                                ${item.remark}
                              </div>`
                            : nothing}
                        </div>
                      </div>
                    `;
                  })}
                </div>
              `
            : html`<div
                class="starmap-empty"
                data-l10n-id="polaris-starmap-sonar-schedule-empty"
              ></div>`}
        </section>
      </div>
    `;
  }

  #renderCustomizePopover() {
    if (!this.customizeOpen) {
      return nothing;
    }
    return html`
      <div
        class="starmap-backdrop"
        @click=${() => {
          this.customizeOpen = false;
        }}
      ></div>
      <div class="starmap-drawer">
        <div class="starmap-drawer-header">
          <h3
            class="starmap-drawer-title"
            data-l10n-id="polaris-starmap-customize-title"
          ></h3>
          <button
            type="button"
            class="starmap-icon-btn"
            data-l10n-id="polaris-starmap-customize-close"
            @click=${() => {
              this.customizeOpen = false;
            }}
          ></button>
        </div>

        <div class="starmap-drawer-section">
          <h4
            class="starmap-drawer-section-title"
            data-l10n-id="polaris-starmap-customize-bg-section"
          ></h4>

          <div class="starmap-preset-grid">
            ${BG_PRESETS.map(
              preset => html`
                <button
                  type="button"
                  class="starmap-preset-btn ${this.bgPreset === preset.id
                    ? "active"
                    : ""}"
                  @click=${() => this.#selectBgPreset(preset.id)}
                >
                  <span
                    class="starmap-preset-swatch swatch-${preset.id}"
                  ></span>
                  <span data-l10n-id=${preset.l10nId}></span>
                </button>
              `
            )}
          </div>

          <div class="starmap-input-row">
            <input
              type="text"
              class="starmap-text-input"
              .value=${this.bgDraftUrl}
              data-l10n-id="polaris-starmap-bg-url-placeholder"
              data-l10n-attrs="placeholder"
              @input=${e => {
                this.bgDraftUrl = e.target.value;
              }}
            />
            <button
              type="button"
              class="starmap-btn-primary"
              data-l10n-id="polaris-starmap-bg-url-apply"
              @click=${() => this.#applyCustomBgUrl()}
            ></button>
          </div>

          <div>
            <input
              id="starmap-bg-file-input"
              type="file"
              accept="image/*,video/mp4,video/webm"
              hidden
              @change=${e => this.#handleFileUpload(e)}
            />
            <button
              type="button"
              class="starmap-btn-secondary"
              style="width: 100%"
              data-l10n-id="polaris-starmap-bg-file-choose"
              @click=${() =>
                this.querySelector("#starmap-bg-file-input")?.click()}
            ></button>
          </div>

          <label class="starmap-range-label">
            <span
              data-l10n-id="polaris-starmap-bg-dim"
              data-l10n-args=${JSON.stringify({ value: this.bgDim })}
            ></span>
            <input
              type="range"
              min="0"
              max="85"
              .value=${String(this.bgDim)}
              @input=${e => {
                Services.prefs.setIntPref(
                  PREF_BG_DIM,
                  Number(e.target.value) || 0
                );
              }}
            />
          </label>

          <label class="starmap-range-label">
            <span
              data-l10n-id="polaris-starmap-bg-blur"
              data-l10n-args=${JSON.stringify({ value: this.bgBlur })}
            ></span>
            <input
              type="range"
              min="0"
              max="24"
              .value=${String(this.bgBlur)}
              @input=${e => {
                Services.prefs.setIntPref(
                  PREF_BG_BLUR,
                  Number(e.target.value) || 0
                );
              }}
            />
          </label>
        </div>

        <div class="starmap-drawer-section">
          <h4
            class="starmap-drawer-section-title"
            data-l10n-id="polaris-starmap-customize-theme-section"
          ></h4>

          <div class="starmap-theme-grid">
            <button
              type="button"
              class="starmap-theme-chip ${!this.memberTheme ? "active" : ""}"
              @click=${() => {
                Services.prefs.setStringPref(PREF_MEMBER_THEME, "");
              }}
            >
              <span class="starmap-theme-dot"></span>
              <span data-l10n-id="polaris-starmap-theme-default"></span>
            </button>

            ${MEMBER_THEME_OPTIONS.map(opt => {
              const ch = (this.snapshot?.channels || []).find(
                c => c.key === opt.key
              );
              const color = getMemberColor(ch || opt);
              return html`
                <button
                  type="button"
                  class="starmap-theme-chip ${this.memberTheme === opt.key
                    ? "active"
                    : ""}"
                  style=${`--chip-color: ${color}`}
                  @click=${() => {
                    Services.prefs.setStringPref(PREF_MEMBER_THEME, opt.key);
                  }}
                >
                  <span class="starmap-theme-dot"></span>
                  <span>${opt.name}</span>
                </button>
              `;
            })}
          </div>
          <label class="starmap-toggle-row" style="margin-top: 8px;">
            <span data-l10n-id="polaris-starmap-toggle-chrome-theme"></span>
            <input
              type="checkbox"
              .checked=${this.chromeTheme}
              @change=${e => {
                Services.prefs.setBoolPref(
                  PREF_CHROME_THEME,
                  e.target.checked
                );
              }}
            />
          </label>
        </div>

        <div class="starmap-drawer-section">
          <h4
            class="starmap-drawer-section-title"
            data-l10n-id="polaris-starmap-customize-filter-section"
          ></h4>

          <div class="starmap-theme-grid">
            <button
              type="button"
              class="starmap-theme-chip ${!this.selectedMembers?.length
                ? "active"
                : ""}"
              @click=${() => this.#clearMemberFilter()}
            >
              <span data-l10n-id="polaris-starmap-filter-all"></span>
            </button>

            ${(this.snapshot?.channels || []).map(ch => {
              const isSelected = this.selectedMembers?.includes(ch.key);
              const color = getMemberColor(ch);
              return html`
                <button
                  type="button"
                  class="starmap-theme-chip ${isSelected ? "active" : ""}"
                  style=${`--chip-color: ${color}`}
                  @click=${() => this.#toggleMemberFilter(ch.key)}
                >
                  <span class="starmap-theme-dot"></span>
                  <span>${ch.name}</span>
                </button>
              `;
            })}
          </div>
        </div>

        <div class="starmap-drawer-section">
          <h4
            class="starmap-drawer-section-title"
            data-l10n-id="polaris-starmap-customize-widgets-section"
          ></h4>

          ${[
            [PREF_SHOW_CLOCK, this.showClock, "polaris-starmap-toggle-clock"],
            [PREF_CLOCK_24H, this.clock24h, "polaris-starmap-toggle-clock-24h"],
            [PREF_SHOW_SEARCH, this.showSearch, "polaris-starmap-toggle-search"],
            [
              PREF_SHOW_SHORTCUTS,
              this.showShortcuts,
              "polaris-starmap-toggle-shortcuts",
            ],
            [
              PREF_SHOW_TOPSITES,
              this.showTopSites,
              "polaris-starmap-toggle-topsites",
            ],
            [PREF_SHOW_SONAR, this.showSonar, "polaris-starmap-toggle-sonar"],
            [PREF_SHOW_FEEDS, this.showFeeds, "polaris-starmap-toggle-feeds"],
            [
              PREF_SHOW_COMMUNITY,
              this.showCommunity,
              "polaris-starmap-toggle-community",
            ],
          ].map(
            ([pref, checked, l10nId]) => html`
              <label class="starmap-toggle-row">
                <span data-l10n-id=${l10nId}></span>
                <input
                  type="checkbox"
                  .checked=${checked}
                  @change=${e => {
                    Services.prefs.setBoolPref(pref, e.target.checked);
                  }}
                />
              </label>
            `
          )}
        </div>

        <button
          type="button"
          class="starmap-btn-secondary"
          style="width: 100%"
          data-l10n-id="polaris-starmap-switch-default-home"
          @click=${() => this.#switchToDefaultHome()}
        ></button>
      </div>
    `;
  }

  #renderShortcutModal() {
    if (!this.shortcutModalOpen) {
      return nothing;
    }
    return html`
      <div
        class="starmap-backdrop"
        @click=${() => {
          this.shortcutModalOpen = false;
        }}
      ></div>
      <form
        class="starmap-modal"
        @submit=${e => this.#submitShortcutModal(e)}
      >
        <h3
          class="starmap-drawer-title"
          data-l10n-id=${this.editingShortcutIndex >= 0
            ? "polaris-starmap-shortcut-modal-edit"
            : "polaris-starmap-shortcut-modal-add"}
        ></h3>

        <label class="starmap-field">
          <span data-l10n-id="polaris-starmap-shortcut-name-label"></span>
          <input
            type="text"
            class="starmap-text-input"
            required
            .value=${this.draftShortcutTitle}
            data-l10n-id="polaris-starmap-shortcut-name-placeholder"
            data-l10n-attrs="placeholder"
            @input=${e => {
              this.draftShortcutTitle = e.target.value;
            }}
          />
        </label>

        <label class="starmap-field">
          <span data-l10n-id="polaris-starmap-shortcut-url-label"></span>
          <input
            type="text"
            class="starmap-text-input"
            required
            .value=${this.draftShortcutUrl}
            data-l10n-id="polaris-starmap-shortcut-url-placeholder"
            data-l10n-attrs="placeholder"
            @input=${e => {
              this.draftShortcutUrl = e.target.value;
            }}
          />
        </label>

        <div class="starmap-modal-actions">
          <button
            type="button"
            class="starmap-btn-secondary"
            data-l10n-id="polaris-starmap-shortcut-cancel"
            @click=${() => {
              this.shortcutModalOpen = false;
            }}
          ></button>
          <button
            type="submit"
            class="starmap-btn-primary"
            data-l10n-id="polaris-starmap-shortcut-save"
          ></button>
        </div>
      </form>
    `;
  }

  #renderFeedsRow() {
    if (!this.showFeeds) {
      return nothing;
    }
    const visibleVideos = (
      this.selectedMembers?.length
        ? this.youtubeVideos.filter(
            v =>
              v.channelKey === "stellive-official" ||
              this.#isMemberSelected(v.channelKey)
          )
        : this.youtubeVideos
    ).slice(0, 6);
    return html`
      <div class="starmap-deck-secondary">
        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-videos-heading"
              ></h2>
            </div>
            <button
              type="button"
              class="starmap-icon-btn"
              data-l10n-id="polaris-starmap-more"
              @click=${() =>
                this.#openUrl("https://www.youtube.com/@stellive_official", false)}
            ></button>
          </div>

          ${visibleVideos.length
            ? html`
                <div class="starmap-video-grid">
                  ${visibleVideos.map(
                    v => html`
                      <a
                        class="starmap-video-card"
                        href=${v.url}
                        @click=${e => {
                          if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                            e.preventDefault();
                            this.#openUrl(v.url, false);
                          }
                        }}
                      >
                        <img
                          class="starmap-video-thumb"
                          src=${v.thumb}
                          alt=""
                        />
                        <div class="starmap-video-title">${v.title}</div>
                        <div class="starmap-video-meta">
                          ${v.author} · ${formatRelativeDate(v.published)}
                        </div>
                      </a>
                    `
                  )}
                </div>
              `
            : html`<div
                class="starmap-empty"
                data-l10n-id="polaris-starmap-videos-empty"
              ></div>`}
        </section>

        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-posts-heading"
              ></h2>
            </div>
            <button
              type="button"
              class="starmap-icon-btn"
              data-l10n-id="polaris-starmap-more"
              @click=${() => this.#openUrl("https://x.com/StelLive_kr", false)}
            ></button>
          </div>

          ${this.xNeedsLogin
            ? html`
                <div class="starmap-empty">
                  <div data-l10n-id="polaris-starmap-posts-login-prompt"></div>
                  <div style="margin-top: 12px">
                    <button
                      type="button"
                      class="starmap-btn-primary"
                      data-l10n-id="polaris-starmap-posts-login-btn"
                      @click=${() =>
                        this.#openUrl("https://x.com/i/flow/login", true)}
                    ></button>
                  </div>
                </div>
              `
            : this.xPosts.length
              ? html`
                  <div class="starmap-post-list">
                    ${this.xPosts.map(
                      p => html`
                        <a
                          class="starmap-post-card"
                          href=${p.url}
                          @click=${e => {
                            if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                              e.preventDefault();
                              this.#openUrl(p.url, false);
                            }
                          }}
                        >
                          ${p.avatar
                            ? html`<img
                                class="starmap-post-avatar"
                                src=${p.avatar}
                                alt=""
                              />`
                            : nothing}
                          <div class="starmap-post-body">
                            <div class="starmap-post-header">
                              <span class="starmap-post-author"
                                >${p.author}</span
                              >
                              <span class="starmap-post-handle"
                                >@${p.handle} ·
                                ${formatRelativeDate(p.createdAt)}</span
                              >
                            </div>
                            <div class="starmap-post-text">${p.text}</div>
                          </div>
                        </a>
                      `
                    )}
                  </div>
                `
              : html`<div
                  class="starmap-empty"
                  data-l10n-id="polaris-starmap-posts-empty"
                ></div>`}
        </section>
      </div>
    `;
  }

  #renderActivityRow() {
    if (!this.showActivity) {
      return nothing;
    }
    const channels = this.snapshot?.channels || [];
    const logbook = (this.snapshot?.logbook || []).slice(0, 5);

    return html`
      <div class="starmap-deck-secondary">
        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-logbook-heading"
              ></h2>
              <span class="starmap-count-badge">${logbook.length}</span>
            </div>
            <button
              type="button"
              class="starmap-icon-btn"
              data-l10n-id="polaris-starmap-more"
              @click=${() => this.#openSidebar("viewPolarisLogbookSidebar")}
            ></button>
          </div>

          ${logbook.length
            ? html`
                <div class="starmap-logbook-list">
                  ${logbook.map(entry => {
                    const matchedChannel = channels.find(
                      c => c.key === entry.key
                    );
                    const color = getMemberColor(matchedChannel || entry);
                    const timeStr = entry.detectedAt
                      ? formatScheduleTime(new Date(entry.detectedAt).toISOString())
                      : "--:--";
                    const targetUrl =
                      entry.liveUrl ||
                      (entry.channelId
                        ? `https://chzzk.naver.com/live/${entry.channelId}`
                        : "");
                    return html`
                      <a
                        class="starmap-logbook-row"
                        href=${targetUrl || "#"}
                        style=${`--member-color: ${color}`}
                        @click=${e => {
                          if (targetUrl && !e.ctrlKey && !e.metaKey && e.button === 0) {
                            e.preventDefault();
                            this.#openUrl(targetUrl, false);
                          }
                        }}
                      >
                        <span class="starmap-schedule-time">${timeStr}</span>
                        <span class="starmap-schedule-dot"></span>
                        <span class="starmap-schedule-member">${entry.name}</span>
                        <span class="starmap-logbook-title"
                          >${entry.title || ""}</span
                        >
                      </a>
                    `;
                  })}
                </div>
              `
            : html`<div
                class="starmap-empty"
                data-l10n-id="polaris-starmap-logbook-empty"
              ></div>`}
        </section>

        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-links-heading"
              ></h2>
            </div>
            <button
              type="button"
              class="starmap-icon-btn"
              data-l10n-id="polaris-starmap-more"
              @click=${() => this.#openSidebar("viewPolarisLighthouseSidebar")}
            ></button>
          </div>

          <div class="starmap-links-grid">
            ${OFFICIAL_LINKS.map(
              link => html`
                <a
                  class="starmap-link-chip"
                  href=${link.url}
                  data-l10n-id=${link.l10nId}
                  @click=${e => {
                    if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                      e.preventDefault();
                      this.#openUrl(link.url, false);
                    }
                  }}
                ></a>
              `
            )}
            ${this.lighthouseBookmarks.map(
              bm => html`
                <a
                  class="starmap-link-chip"
                  href=${bm.url}
                  @click=${e => {
                    if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                      e.preventDefault();
                      this.#openUrl(bm.url, false);
                    }
                  }}
                >
                  ${bm.title}
                </a>
              `
            )}
          </div>
        </section>
      </div>
    `;
  }

  #renderCommunityRow() {
    if (!this.showCommunity) {
      return nothing;
    }
    const visibleVods = (
      this.selectedMembers?.length
        ? this.chzzkVods.filter(vod => this.#isMemberSelected(vod.memberKey))
        : this.chzzkVods
    ).slice(0, 6);
    return html`
      <div class="starmap-deck-secondary">
        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-cafe-heading"
              ></h2>
            </div>
            <button
              type="button"
              class="starmap-icon-btn"
              data-l10n-id="polaris-starmap-more"
              @click=${() =>
                this.#openUrl(
                  `https://cafe.naver.com/f-e/cafes/${CAFE_CLUB_ID}/menus/${CAFE_NOTICE_MENU_ID}`,
                  false
                )}
            ></button>
          </div>

          ${this.cafeNotices.length
            ? html`
                <div class="starmap-community-list">
                  ${this.cafeNotices.map(
                    item => html`
                      <a
                        class="starmap-community-item"
                        href=${item.url}
                        @click=${e => {
                          if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                            e.preventDefault();
                            this.#openUrl(item.url, false);
                          }
                        }}
                      >
                        <span class="starmap-community-main">
                          <span class="starmap-community-title"
                            >${item.title}</span
                          >
                        </span>
                        <span class="starmap-community-meta">
                          ${formatRelativeDate(item.ts)}
                        </span>
                      </a>
                    `
                  )}
                </div>
              `
            : html`<div
                class="starmap-empty"
                data-l10n-id="polaris-starmap-cafe-empty"
              ></div>`}
        </section>

        <section class="starmap-panel">
          <div class="starmap-panel-header">
            <div class="starmap-panel-title-group">
              <h2
                class="starmap-panel-title"
                data-l10n-id="polaris-starmap-vods-heading"
              ></h2>
            </div>
          </div>

          ${visibleVods.length
            ? html`
                <div class="starmap-community-list">
                  ${visibleVods.map(vod => {
                    const matchedCh = (this.snapshot?.channels || []).find(
                      c => c.key === vod.memberKey || c.name === vod.memberName
                    );
                    const color = getMemberColor(
                      matchedCh || { key: vod.memberKey }
                    );
                    return html`
                      <a
                        class="starmap-community-item"
                        href=${vod.url}
                        style=${`--member-color: ${color}`}
                        @click=${e => {
                          if (!e.ctrlKey && !e.metaKey && e.button === 0) {
                            e.preventDefault();
                            this.#openUrl(vod.url, false);
                          }
                        }}
                      >
                        <span class="starmap-community-main">
                          <span class="starmap-schedule-dot"></span>
                          <span class="starmap-schedule-member"
                            >${vod.memberName}</span
                          >
                          <span class="starmap-community-title"
                            >${vod.title}</span
                          >
                        </span>
                        <span class="starmap-community-meta">
                          ${formatRelativeDate(vod.ts)}
                        </span>
                      </a>
                    `;
                  })}
                </div>
              `
            : html`<div
                class="starmap-empty"
                data-l10n-id="polaris-starmap-vods-empty"
              ></div>`}
        </section>
      </div>
    `;
  }

  render() {
    const isRich = this.#isRichBackground();
    const presetClass =
      this.bgPreset === "custom-url" || this.bgPreset === "custom-file"
        ? "preset-polaris-night"
        : `preset-${this.bgPreset}`;
    const dimOpacity = isRich ? this.bgDim / 100 : 0;

    return html`
      <div
        class="starmap-root ${isRich ? "has-rich-bg" : ""}"
        style=${this.#getActiveAccentStyle()}
      >
        <div
          class="starmap-bg-layer ${presetClass}"
          style=${this.#getBackgroundStyle()}
        >
          ${this.#isVideoWallpaper()
            ? html`<video
                class="starmap-bg-video"
                autoplay
                loop
                muted
                playsinline
                .src=${this.localWallpaperUrl}
              ></video>`
            : nothing}
        </div>
        <div
          class="starmap-bg-dim"
          style=${`opacity: ${dimOpacity}`}
        ></div>

        <div class="starmap-shell">
          <header class="starmap-header">
            <div class="starmap-brand">
              <img
                class="starmap-brand-logo"
                src="chrome://branding/content/icon64.png"
                alt=""
              />
              <div class="starmap-brand-text">
                <div class="starmap-brand-titles">
                  <span class="starmap-brand-eyebrow">POLARIS</span>
                  <span class="starmap-brand-name">StarMap</span>
                </div>
                ${this.#renderClockInline()}
              </div>
            </div>

            <div class="starmap-actions">
              <button
                type="button"
                class="starmap-pill-btn"
                @click=${() => this.#openSidebar("viewPolarisLighthouseSidebar")}
              >
                <img
                  src="chrome://browser/content/sidebar/polaris-lighthouse.svg"
                  alt=""
                />
                <span data-l10n-id="polaris-starmap-sonar-open-lighthouse"></span>
              </button>

              <button
                type="button"
                class="starmap-pill-btn"
                @click=${() => this.#openSidebar("viewPolarisLogbookSidebar")}
              >
                <img
                  src="chrome://browser/content/sidebar/polaris-logbook.svg"
                  alt=""
                />
                <span data-l10n-id="polaris-starmap-sonar-open-logbook"></span>
              </button>

              <button
                type="button"
                class="starmap-pill-btn"
                @click=${() => this.#openSidebar("viewPolarisCrewPassSidebar")}
              >
                <img
                  src="chrome://browser/content/sidebar/polaris-crewpass.svg"
                  alt=""
                />
                <span data-l10n-id="polaris-starmap-sonar-open-crewpass"></span>
              </button>

              <button
                type="button"
                class="starmap-pill-btn"
                @click=${() => {
                  this.customizeOpen = !this.customizeOpen;
                }}
              >
                <span data-l10n-id="polaris-starmap-customize-button"></span>
              </button>
            </div>

            ${this.#renderCustomizePopover()}
          </header>

          <div class="starmap-command-row">
            ${this.#renderSearch()}
            ${this.#renderShortcuts()}
          </div>

          ${this.#renderSonar()}
          ${this.#renderFeedsRow()}
          ${this.#renderCommunityRow()}
        </div>

        ${this.#renderShortcutModal()}
      </div>
    `;
  }
}

customElements.define("polaris-starmap", PolarisStarMap);
