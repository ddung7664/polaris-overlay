/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { ctypes } from "resource://gre/modules/ctypes.sys.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  BrowserWindowTracker: "resource:///modules/BrowserWindowTracker.sys.mjs",
  EveryWindow: "resource:///modules/EveryWindow.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
  PrivateBrowsingUtils: "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
  clearInterval: "resource://gre/modules/Timer.sys.mjs",
  clearTimeout: "resource://gre/modules/Timer.sys.mjs",
  setInterval: "resource://gre/modules/Timer.sys.mjs",
  setTimeout: "resource://gre/modules/Timer.sys.mjs",
});

const PREF_BRANCH = "polaris.beacon.";
const PREF_ENABLED = "polaris.beacon.enabled";
const PREF_CLIENT_ID = "polaris.beacon.client_id";
const PREF_SHOW_CHZZK = "polaris.beacon.show_chzzk";
const PREF_SHOW_YOUTUBE = "polaris.beacon.show_youtube";
const PREF_SHOW_ASTROLABE = "polaris.beacon.show_astrolabe";
const PREF_PRIVACY_MODE = "polaris.beacon.privacy_mode";

const DEFAULT_CLIENT_ID = "1582338083670466614";

// Discord IPC opcodes
const OP_HANDSHAKE = 0;
const OP_FRAME = 1;
const OP_CLOSE = 2;
const OP_PING = 3;
const OP_PONG = 4;

// Windows CreateFileW constants
const GENERIC_READ = 0x80000000;
const GENERIC_WRITE = 0x40000000;
const OPEN_EXISTING = 3;
const PIPE_SLOTS = 10;

const UPDATE_DEBOUNCE_MS = 450;
const RECONNECT_INTERVAL_MS = 15000;

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8");

function clampText(text, maxLen = 128) {
  if (!text || typeof text !== "string") {
    return "";
  }
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.length <= maxLen) {
    return trimmed;
  }
  return trimmed.slice(0, Math.max(1, maxLen - 1)) + "…";
}

function ensureMinLen(text, fallback = "Polaris") {
  const s = clampText(text, 128);
  if (s.length >= 2) {
    return s;
  }
  return fallback;
}

function parseStartEpochSec(dateStr) {
  if (!dateStr || typeof dateStr !== "string") {
    return null;
  }
  // Chzzk openDate format: "YYYY-MM-DD HH:mm:ss" (KST +09:00) or ISO
  let normalized = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(normalized)) {
    normalized = normalized.replace(" ", "T") + "+09:00";
  }
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) {
    return null;
  }
  return Math.floor(ms / 1000);
}

class WinDiscordPipeClient {
  #lib = null;
  #CreateFileW = null;
  #WriteFile = null;
  #ReadFile = null;
  #PeekNamedPipe = null;
  #CloseHandle = null;
  #invalidHandleStr = null;

  #handle = null;
  #connectedClientId = "";
  #initFailed = false;

  #ensureLib() {
    if (this.#lib) {
      return true;
    }
    if (this.#initFailed || Services.appinfo.OS !== "WINNT") {
      return false;
    }
    try {
      const lib = ctypes.open("kernel32.dll");
      this.#CreateFileW = lib.declare(
        "CreateFileW",
        ctypes.winapi_abi,
        ctypes.uintptr_t,
        ctypes.jschar.ptr, // lpFileName
        ctypes.uint32_t,   // dwDesiredAccess
        ctypes.uint32_t,   // dwShareMode
        ctypes.voidptr_t,  // lpSecurityAttributes
        ctypes.uint32_t,   // dwCreationDisposition
        ctypes.uint32_t,   // dwFlagsAndAttributes
        ctypes.voidptr_t   // hTemplateFile
      );
      this.#WriteFile = lib.declare(
        "WriteFile",
        ctypes.winapi_abi,
        ctypes.int32_t,
        ctypes.uintptr_t,
        ctypes.uint8_t.ptr,
        ctypes.uint32_t,
        ctypes.uint32_t.ptr,
        ctypes.voidptr_t
      );
      this.#ReadFile = lib.declare(
        "ReadFile",
        ctypes.winapi_abi,
        ctypes.int32_t,
        ctypes.uintptr_t,
        ctypes.uint8_t.ptr,
        ctypes.uint32_t,
        ctypes.uint32_t.ptr,
        ctypes.voidptr_t
      );
      this.#PeekNamedPipe = lib.declare(
        "PeekNamedPipe",
        ctypes.winapi_abi,
        ctypes.int32_t,
        ctypes.uintptr_t,
        ctypes.voidptr_t,
        ctypes.uint32_t,
        ctypes.uint32_t.ptr,
        ctypes.uint32_t.ptr,
        ctypes.uint32_t.ptr
      );
      this.#CloseHandle = lib.declare(
        "CloseHandle",
        ctypes.winapi_abi,
        ctypes.int32_t,
        ctypes.uintptr_t
      );
      this.#invalidHandleStr = String(
        ctypes.cast(ctypes.voidptr_t(-1), ctypes.uintptr_t).value
      );
      this.#lib = lib;
      return true;
    } catch {
      this.#initFailed = true;
      return false;
    }
  }

  get isConnected() {
    return this.#handle !== null;
  }

  connect(clientId) {
    if (!this.#ensureLib() || !clientId) {
      return false;
    }
    if (this.#handle !== null) {
      if (this.#connectedClientId === clientId) {
        return true;
      }
      this.disconnect();
    }

    const access = (GENERIC_READ | GENERIC_WRITE) >>> 0;
    for (let i = 0; i < PIPE_SLOTS; i++) {
      const pipeName = `\\\\.\\pipe\\discord-ipc-${i}`;
      try {
        const handle = this.#CreateFileW(
          pipeName,
          access,
          0,
          null,
          OPEN_EXISTING,
          0,
          null
        );
        const handleStr = String(handle);
        if (handleStr === "0" || handleStr === this.#invalidHandleStr) {
          continue;
        }
        this.#handle = handle;
        this.#connectedClientId = clientId;
        if (!this.#writeFrame(OP_HANDSHAKE, { v: 1, client_id: clientId })) {
          this.disconnect();
          continue;
        }
        return true;
      } catch {
        this.disconnect();
      }
    }
    return false;
  }

  #writeFrame(opcode, payloadObj) {
    if (this.#handle === null) {
      return false;
    }
    try {
      const jsonStr = JSON.stringify(payloadObj);
      const body = encoder.encode(jsonStr);
      const packet = new Uint8Array(8 + body.length);
      const view = new DataView(packet.buffer);
      view.setUint32(0, opcode >>> 0, true);
      view.setUint32(4, body.length >>> 0, true);
      packet.set(body, 8);

      const buf = ctypes.uint8_t.array(packet.length)(packet);
      const bytesWritten = ctypes.uint32_t(0);
      const ok = this.#WriteFile(
        this.#handle,
        buf,
        packet.length,
        bytesWritten.address(),
        null
      );
      if (!ok || bytesWritten.value !== packet.length) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  drainIncoming() {
    if (this.#handle === null || !this.#PeekNamedPipe || !this.#ReadFile) {
      return;
    }
    try {
      for (let round = 0; round < 8; round++) {
        const bytesAvail = ctypes.uint32_t(0);
        const okPeek = this.#PeekNamedPipe(
          this.#handle,
          null,
          0,
          null,
          bytesAvail.address(),
          null
        );
        if (!okPeek) {
          this.disconnect();
          return;
        }
        if (bytesAvail.value < 8) {
          return;
        }
        const headerBuf = ctypes.uint8_t.array(8)();
        const headerRead = ctypes.uint32_t(0);
        if (
          !this.#ReadFile(
            this.#handle,
            headerBuf,
            8,
            headerRead.address(),
            null
          ) ||
          headerRead.value < 8
        ) {
          this.disconnect();
          return;
        }
        const hBytes = new Uint8Array(8);
        for (let i = 0; i < 8; i++) {
          hBytes[i] = headerBuf[i];
        }
        const hView = new DataView(hBytes.buffer);
        const op = hView.getUint32(0, true);
        const len = hView.getUint32(4, true);

        let payloadData = null;
        if (len > 0 && len <= 1024 * 1024) {
          const bodyBuf = ctypes.uint8_t.array(len)();
          const bodyRead = ctypes.uint32_t(0);
          if (
            !this.#ReadFile(
              this.#handle,
              bodyBuf,
              len,
              bodyRead.address(),
              null
            )
          ) {
            this.disconnect();
            return;
          }
          const raw = new Uint8Array(bodyRead.value);
          for (let i = 0; i < bodyRead.value; i++) {
            raw[i] = bodyBuf[i];
          }
          try {
            payloadData = JSON.parse(decoder.decode(raw));
          } catch {
            payloadData = null;
          }
        } else if (len > 1024 * 1024) {
          this.disconnect();
          return;
        }

        if (op === OP_CLOSE) {
          this.disconnect();
          return;
        }
        if (op === OP_PING) {
          if (!this.#writeFrame(OP_PONG, payloadData || {})) {
            this.disconnect();
            return;
          }
        }
      }
    } catch {
      this.disconnect();
    }
  }

  setActivity(clientId, activity) {
    if (!this.connect(clientId)) {
      return false;
    }
    this.drainIncoming();
    if (this.#handle === null && !this.connect(clientId)) {
      return false;
    }
    const payload = {
      cmd: "SET_ACTIVITY",
      args: {
        pid: Services.appinfo.processID || 1,
        activity,
      },
      nonce: Services.uuid.generateUUID().toString().slice(1, -1),
    };
    const ok = this.#writeFrame(OP_FRAME, payload);
    if (!ok) {
      this.disconnect();
      return false;
    }
    return true;
  }

  clearActivity() {
    if (this.#handle === null) {
      return true;
    }
    const payload = {
      cmd: "SET_ACTIVITY",
      args: {
        pid: Services.appinfo.processID || 1,
      },
      nonce: Services.uuid.generateUUID().toString().slice(1, -1),
    };
    const ok = this.#writeFrame(OP_FRAME, payload);
    if (!ok) {
      this.disconnect();
      return false;
    }
    return true;
  }

  disconnect() {
    if (this.#handle !== null) {
      try {
        this.#writeFrame(OP_CLOSE, {});
      } catch {}
      try {
        this.#CloseHandle(this.#handle);
      } catch {}
      this.#handle = null;
      this.#connectedClientId = "";
    }
  }

  destroy() {
    this.disconnect();
    if (this.#lib) {
      try {
        this.#lib.close();
      } catch {}
      this.#lib = null;
    }
  }
}

class PolarisBeaconService {
  #initialized = false;
  #pipe = new WinDiscordPipeClient();
  #windowMap = new WeakMap();
  #debounceTimer = null;
  #reconnectTimer = null;
  #lastActivityJson = "";
  #sessionStartMap = new Map();
  #sonarListener = null;
  #prefObserver = null;
  #quitObserver = null;

  init() {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;

    this.#prefObserver = {
      observe: () => {
        this.#scheduleUpdate(true);
      },
    };
    Services.prefs.addObserver(PREF_BRANCH, this.#prefObserver);

    this.#sonarListener = () => {
      this.#scheduleUpdate(false);
    };
    try {
      lazy.PolarisSonar.addListener(this.#sonarListener);
    } catch {}

    this.#quitObserver = {
      observe: () => {
        this.#shutdown();
      },
    };
    Services.obs.addObserver(this.#quitObserver, "quit-application");

    lazy.EveryWindow.registerCallback(
      "polaris-beacon",
      win => this.#attachWindow(win),
      win => this.#detachWindow(win)
    );

    this.#reconnectTimer = lazy.setInterval(() => {
      if (this.#isEnabled()) {
        this.#pipe.drainIncoming();
        this.#updateNow(false);
      }
    }, RECONNECT_INTERVAL_MS);

    this.#scheduleUpdate(false);
  }

  #shutdown() {
    if (this.#debounceTimer) {
      lazy.clearTimeout(this.#debounceTimer);
      this.#debounceTimer = null;
    }
    if (this.#reconnectTimer) {
      lazy.clearInterval(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
    if (this.#prefObserver) {
      try {
        Services.prefs.removeObserver(PREF_BRANCH, this.#prefObserver);
      } catch {}
      this.#prefObserver = null;
    }
    if (this.#sonarListener) {
      try {
        lazy.PolarisSonar.removeListener(this.#sonarListener);
      } catch {}
      this.#sonarListener = null;
    }
    if (this.#quitObserver) {
      try {
        Services.obs.removeObserver(this.#quitObserver, "quit-application");
      } catch {}
      this.#quitObserver = null;
    }
    try {
      lazy.EveryWindow.unregisterCallback("polaris-beacon");
    } catch {}
    this.#pipe.clearActivity();
    this.#pipe.destroy();
  }

  #attachWindow(win) {
    if (!win || !win.gBrowser || this.#windowMap.has(win)) {
      return;
    }
    const onTabSelect = () => this.#scheduleUpdate(false);
    const onTabClose = () => this.#scheduleUpdate(false);
    const onActivate = () => this.#scheduleUpdate(false);
    const onTitleChange = () => this.#scheduleUpdate(false);

    const progressListener = {
      onLocationChange: (_browser, _webProgress, _request, _location, _flags) => {
        this.#scheduleUpdate(false);
      },
    };

    win.gBrowser.tabContainer.addEventListener("TabSelect", onTabSelect);
    win.gBrowser.tabContainer.addEventListener("TabClose", onTabClose);
    win.gBrowser.addTabsProgressListener(progressListener);
    win.addEventListener("activate", onActivate);
    win.addEventListener("DOMTitleChanged", onTitleChange);

    this.#windowMap.set(win, {
      onTabSelect,
      onTabClose,
      onActivate,
      onTitleChange,
      progressListener,
    });
  }

  #detachWindow(win) {
    const handlers = this.#windowMap.get(win);
    if (!handlers || !win?.gBrowser) {
      return;
    }
    win.gBrowser.tabContainer.removeEventListener(
      "TabSelect",
      handlers.onTabSelect
    );
    win.gBrowser.tabContainer.removeEventListener(
      "TabClose",
      handlers.onTabClose
    );
    win.gBrowser.removeTabsProgressListener(handlers.progressListener);
    win.removeEventListener("activate", handlers.onActivate);
    win.removeEventListener("DOMTitleChanged", handlers.onTitleChange);
    this.#windowMap.delete(win);
    this.#scheduleUpdate(false);
  }

  #isEnabled() {
    return (
      Services.appinfo.OS === "WINNT" &&
      Services.prefs.getBoolPref(PREF_ENABLED, true)
    );
  }

  #getClientId() {
    const custom = Services.prefs
      .getStringPref(PREF_CLIENT_ID, DEFAULT_CLIENT_ID)
      .trim();
    return /^\d{17,22}$/.test(custom) ? custom : DEFAULT_CLIENT_ID;
  }

  #scheduleUpdate(force) {
    if (this.#debounceTimer) {
      lazy.clearTimeout(this.#debounceTimer);
    }
    this.#debounceTimer = lazy.setTimeout(() => {
      this.#debounceTimer = null;
      this.#updateNow(force);
    }, UPDATE_DEBOUNCE_MS);
  }

  #getSessionStartSec(key) {
    const nowSec = Math.floor(Date.now() / 1000);
    if (!this.#sessionStartMap.has(key)) {
      if (this.#sessionStartMap.size > 50) {
        this.#sessionStartMap.clear();
      }
      this.#sessionStartMap.set(key, nowSec);
    }
    return this.#sessionStartMap.get(key);
  }

  #buildActivityForActiveTab() {
    const win = lazy.BrowserWindowTracker.getTopWindow({ allowPopups: false });
    if (!win || win.closed || !win.gBrowser) {
      return null;
    }
    // Never expose activity from private browsing windows
    if (lazy.PrivateBrowsingUtils.isWindowPrivate(win)) {
      return null;
    }

    const tab = win.gBrowser.selectedTab;
    const browser = tab?.linkedBrowser;
    if (!browser) {
      return null;
    }

    const rawUrl = browser.currentURI?.spec || "";
    if (!rawUrl) {
      return null;
    }

    const privacyMode = Services.prefs.getBoolPref(PREF_PRIVACY_MODE, false);
    const rawTitle = (browser.contentTitle || tab.label || "").trim();

    // 1. Polaris Astrolabe Multiview
    if (
      rawUrl.startsWith("about:astrolabe") &&
      Services.prefs.getBoolPref(PREF_SHOW_ASTROLABE, true)
    ) {
      let liveCount = 0;
      try {
        const snap = lazy.PolarisSonar.getSnapshot();
        liveCount = (snap?.channels || []).filter(c => c.live?.isLive).length;
      } catch {}
      return {
        type: 3, // Watching
        details: privacyMode
          ? "Polaris 멀티뷰 시청 중"
          : "아스트롤라베 멀티뷰",
        state:
          !privacyMode && liveCount > 0
            ? `스텔라이브 ${liveCount}명 방송 중`
            : "Polaris Astrolabe",
        timestamps: {
          start: this.#getSessionStartSec("about:astrolabe"),
        },
      };
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return null;
    }
    const host = parsedUrl.hostname.toLowerCase();

    // 2. CHZZK (Live / VOD / Clips)
    if (
      (host === "chzzk.naver.com" || host.endsWith(".chzzk.naver.com")) &&
      Services.prefs.getBoolPref(PREF_SHOW_CHZZK, true)
    ) {
      return this.#buildChzzkActivity(parsedUrl, rawTitle, privacyMode);
    }

    // 3. YouTube (Watch / Shorts / Live)
    if (
      (host === "www.youtube.com" ||
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host === "youtu.be") &&
      Services.prefs.getBoolPref(PREF_SHOW_YOUTUBE, true)
    ) {
      return this.#buildYouTubeActivity(parsedUrl, rawTitle, privacyMode);
    }

    return null;
  }

  #buildChzzkActivity(url, rawTitle, privacyMode) {
    const path = url.pathname;
    const liveMatch = path.match(/^\/live\/([a-zA-Z0-9_-]+)/);
    const videoMatch = path.match(/^\/video\/(\d+)/);
    const clipMatch = path.match(/^\/clips\/([a-zA-Z0-9_-]+)/);

    if (!liveMatch && !videoMatch && !clipMatch) {
      return null;
    }

    if (privacyMode) {
      return {
        type: 3,
        details: liveMatch
          ? "치지직 생방송 시청 중"
          : videoMatch
            ? "치지직 다시보기 시청 중"
            : "치지직 클립 시청 중",
        state: "CHZZK",
        timestamps: {
          start: this.#getSessionStartSec(`chzzk:${path}`),
        },
      };
    }

    if (liveMatch) {
      const channelId = liveMatch[1];
      let member = null;
      try {
        const snap = lazy.PolarisSonar.getSnapshot();
        member = (snap?.channels || []).find(c => c.channelId === channelId);
      } catch {}

      if (member) {
        const liveTitle = member.live?.liveTitle || "";
        const cleanedTabTitle = rawTitle
          .replace(/\s*-\s*CHZZK$/i, "")
          .replace(/\s*:\s*치지직$/i, "")
          .trim();
        const details = ensureMinLen(
          liveTitle || cleanedTabTitle || `${member.name} 방송`,
          `${member.name} 방송`
        );
        const state = ensureMinLen(
          `${member.name}${member.genName ? ` · ${member.genName}` : ""} (치지직)`
        );
        const startSec =
          parseStartEpochSec(member.live?.openDate) ||
          this.#getSessionStartSec(`chzzk:live:${channelId}`);

        const activity = {
          type: 3,
          details,
          state,
          timestamps: { start: startSec },
          buttons: [
            {
              label: "방송 보러 가기",
              url: `https://chzzk.naver.com/live/${channelId}`,
            },
          ],
        };
        const imgUrl = member.live?.imageUrl || member.live?.thumbnail;
        if (imgUrl && imgUrl.length <= 256 && /^https:\/\//i.test(imgUrl)) {
          activity.assets = {
            large_image: imgUrl,
            large_text: ensureMinLen(member.name),
          };
        }
        return activity;
      }

      // General CHZZK live stream
      const cleaned = rawTitle
        .replace(/\s*-\s*CHZZK$/i, "")
        .replace(/\s*:\s*치지직$/i, "")
        .trim();
      return {
        type: 3,
        details: ensureMinLen(cleaned || "치지직 생방송", "치지직 생방송"),
        state: "치지직 생방송 시청 중",
        timestamps: {
          start: this.#getSessionStartSec(`chzzk:live:${channelId}`),
        },
        buttons: [
          {
            label: "방송 보러 가기",
            url: `https://chzzk.naver.com/live/${channelId}`,
          },
        ],
      };
    }

    // VOD or Clip
    const cleaned = rawTitle
      .replace(/\s*-\s*CHZZK$/i, "")
      .replace(/\s*:\s*치지직$/i, "")
      .trim();
    const kindLabel = videoMatch ? "치지직 다시보기" : "치지직 클립";
    return {
      type: 3,
      details: ensureMinLen(cleaned || kindLabel, kindLabel),
      state: `${kindLabel} 시청 중`,
      timestamps: {
        start: this.#getSessionStartSec(`chzzk:${path}`),
      },
      buttons: [
        {
          label: "영상 열기",
          url: url.href.slice(0, 512),
        },
      ],
    };
  }

  #buildYouTubeActivity(url, rawTitle, privacyMode) {
    const path = url.pathname;
    const isWatch = path === "/watch" && url.searchParams.has("v");
    const isShorts = path.startsWith("/shorts/");
    const isLive = path.startsWith("/live/");
    const isShortDomain = url.hostname.toLowerCase() === "youtu.be" && path.length > 1;

    if (!isWatch && !isShorts && !isLive && !isShortDomain) {
      return null;
    }

    const videoKey = isWatch
      ? url.searchParams.get("v")
      : path;

    if (privacyMode) {
      return {
        type: 3,
        details: isShorts ? "YouTube Shorts 시청 중" : "YouTube 시청 중",
        state: "YouTube",
        timestamps: {
          start: this.#getSessionStartSec(`yt:${videoKey}`),
        },
      };
    }

    const cleanedTitle = rawTitle
      .replace(/\s*-\s*YouTube$/i, "")
      .replace(/^\(\d+\)\s*/, "")
      .trim();

    const kindState = isShorts
      ? "YouTube Shorts 시청 중"
      : isLive
        ? "YouTube 라이브 시청 중"
        : "YouTube 시청 중";

    const cleanUrl = isWatch
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(url.searchParams.get("v"))}`
      : `${url.origin}${path}`;

    return {
      type: 3,
      details: ensureMinLen(cleanedTitle || kindState, kindState),
      state: kindState,
      timestamps: {
        start: this.#getSessionStartSec(`yt:${videoKey}`),
      },
      buttons: [
        {
          label: "YouTube에서 보기",
          url: cleanUrl.slice(0, 512),
        },
      ],
    };
  }

  #updateNow(force) {
    if (!this.#isEnabled()) {
      if (this.#pipe.isConnected) {
        this.#pipe.clearActivity();
        this.#pipe.disconnect();
      }
      this.#lastActivityJson = "";
      return;
    }

    const activity = this.#buildActivityForActiveTab();
    if (!activity) {
      if (this.#lastActivityJson !== "" || force) {
        this.#pipe.clearActivity();
        this.#lastActivityJson = "";
      }
      return;
    }

    const serialized = JSON.stringify(activity);
    if (!force && serialized === this.#lastActivityJson && this.#pipe.isConnected) {
      return;
    }

    const ok = this.#pipe.setActivity(this.#getClientId(), activity);
    if (ok) {
      this.#lastActivityJson = serialized;
    } else {
      this.#lastActivityJson = "";
    }
  }
}

export const PolarisBeacon = new PolarisBeaconService();
