/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  BrowserWindowTracker: "resource:///modules/BrowserWindowTracker.sys.mjs",
  setTimeout: "resource://gre/modules/Timer.sys.mjs",
  clearTimeout: "resource://gre/modules/Timer.sys.mjs",
});

const REQUEST_TIMEOUT_MS = 10000;
const MAX_NOTIFIED_LIVE_IDS = 100;
const MAX_LOGBOOK_ENTRIES = 50;

const PREF_SONAR_ENABLED = "polaris.sonar.enabled";
const PREF_SONAR_POLL_INTERVAL = "polaris.sonar.poll_interval_sec";
const PREF_SONAR_NOTIFY_LIVE = "polaris.sonar.notify_on_live";
const PREF_SONAR_SCHEDULE_URL = "polaris.sonar.schedule_api_url";
const PREF_SONAR_SELECTED_MEMBERS = "polaris.sonar.selected_members";

const CHZZK_PUBLIC_API = "https://api.chzzk.naver.com";
const DEFAULT_SCHEDULE_URL = "https://stellight.fans/api/v1";

const STELLIVE_ROSTER = [
  // 1기 — 에버리스 (EVERYS)
  { key: "ayatsuno-yuni", id: "45e71a76e949e16a34764deb962f9d9f", name: "아야츠노 유니", gen: 1, genName: "에버리스", color: "#B77DE4" },
  { key: "sakihane-fuya", id: "36ddb9bb4f17593b60f1b63cec86611d", name: "사키하네 후야", gen: 1, genName: "에버리스", color: "#5C437C" },
  // 2기 — 유니버스 (UNIVERSE)
  { key: "neneko-mashiro", id: "4515b179f86b67b4981e16190817c580", name: "네네코 마시로", gen: 2, genName: "유니버스", color: "#757875" },
  { key: "akane-lize", id: "4325b1d5bbc321fad3042306646e2e50", name: "아카네 리제", gen: 2, genName: "유니버스", color: "#D34344" },
  { key: "shirayuki-hina", id: "b044e3a3b9259246bc92e863e7d3f3b8", name: "시라유키 히나", gen: 2, genName: "유니버스", color: "#DFB387" },
  { key: "arahashi-tabi", id: "a6c4ddb09cdb160478996007bff35296", name: "아라하시 타비", gen: 2, genName: "유니버스", color: "#50D3F0" },
  // 3기 — 클리셰 (CLICHÉ)
  { key: "tenko-shibuki", id: "64d76089fba26b180d9c9e48a32600d9", name: "텐코 시부키", gen: 3, genName: "클리셰", color: "#9B89BD" },
  { key: "hanako-nana", id: "4d812b586ff63f8a2946e64fa860bbf5", name: "하나코 나나", gen: 3, genName: "클리셰", color: "#FF8CA1" },
  { key: "yuzuha-riko", id: "8fd39bb8de623317de90654718638b10", name: "유즈하 리코", gen: 3, genName: "클리셰", color: "#6DD65C" },
  { key: "aokumo-rin", id: "516937b5f85cbf2249ce31b0ad046b0f", name: "아오쿠모 린", gen: 3, genName: "클리셰", color: "#7299F4" },
  // 4기 — 어비스 (ABYSS)
  { key: "shizuki-toa", id: "2299fad4bebb504b0978e1ec08b2f7d3", name: "시즈키 토아", gen: 4, genName: "어비스", color: "#BC43A4" },
  { key: "cogane-rang", id: "c657aa3592260a2b59669a72ec151936", name: "코가네 랑", gen: 4, genName: "어비스", color: "#C19731" },
  { key: "hanayo-hiyori", id: "49d2c3cf8f0b2843d934ec15e82bb54c", name: "하나요 히요리", gen: 4, genName: "어비스", color: "#F89BBD" },
  { key: "tokino-mary", id: "792acf9ca28b42918710327e14b06b68", name: "토키노 메리", gen: 4, genName: "어비스", color: "#D9BE69" },
];

function getGroupRank(member) {
  if (!member.isGraduated && member.gen > 0) {
    return 0;
  }
  if (!member.isGraduated && member.gen === 0) {
    return 1;
  }
  if (member.isGraduated && member.gen > 0) {
    return 2;
  }
  return 3;
}

function formatLocalDateTime(date) {
  const p = n => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}` +
    `T${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
  );
}

/**
 * StelLive live stream radar and schedule aggregator.
 * Polls Chzzk public live-detail endpoints directly and syncs external
 * schedule metadata with isolated error handling.
 */
class PolarisSonarImpl {
  #initialized = false;
  #enabled = true;
  #pollIntervalSec = 60;
  #notifyOnLive = true;
  #scheduleApiUrl = DEFAULT_SCHEDULE_URL;
  #selectedMembers = new Set();

  #liveStates = new Map();
  #memberMetaMap = new Map();
  #todaySchedules = [];
  #logbookEntries = [];
  #lastScheduleFetch = 0;
  #lastScheduleDate = "";
  #pollTimer = null;
  #isPinging = false;
  #notifiedLiveIds = new Set();
  #listeners = new Set();

  init() {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;
    this.#reloadPrefs();

    Services.prefs.addObserver(PREF_SONAR_ENABLED, this);
    Services.prefs.addObserver(PREF_SONAR_POLL_INTERVAL, this);
    Services.prefs.addObserver(PREF_SONAR_NOTIFY_LIVE, this);
    Services.prefs.addObserver(PREF_SONAR_SCHEDULE_URL, this);
    Services.obs.addObserver(this, "quit-application");

    if (this.#enabled) {
      this.#scheduleNextPing(3000);
    }
  }

  uninit() {
    if (!this.#initialized) {
      return;
    }
    this.#initialized = false;
    this.#clearPollTimer();

    try {
      Services.obs.removeObserver(this, "quit-application");
    } catch {}

    try {
      Services.prefs.removeObserver(PREF_SONAR_ENABLED, this);
      Services.prefs.removeObserver(PREF_SONAR_POLL_INTERVAL, this);
      Services.prefs.removeObserver(PREF_SONAR_NOTIFY_LIVE, this);
      Services.prefs.removeObserver(PREF_SONAR_SCHEDULE_URL, this);
    } catch {}

    this.#listeners.clear();
  }

  observe(subject, topic) {
    if (topic === "quit-application") {
      this.uninit();
      return;
    }
    if (topic !== "nsPref:changed") {
      return;
    }
    const wasEnabled = this.#enabled;
    const prevInterval = this.#pollIntervalSec;
    const prevUrl = this.#scheduleApiUrl;
    this.#reloadPrefs();

    if (prevUrl !== this.#scheduleApiUrl) {
      this.#lastScheduleFetch = 0;
      this.#lastScheduleDate = "";
      this.#todaySchedules = [];
      this.#memberMetaMap.clear();
    }

    if (!wasEnabled && this.#enabled) {
      this.#scheduleNextPing(1000);
    } else if (wasEnabled && !this.#enabled) {
      this.#clearPollTimer();
    } else if (this.#enabled && prevInterval !== this.#pollIntervalSec && !this.#isPinging) {
      this.#scheduleNextPing(this.#pollIntervalSec * 1000);
    }
  }

  #reloadPrefs() {
    this.#enabled = Services.prefs.getBoolPref(PREF_SONAR_ENABLED, true);
    this.#pollIntervalSec = Math.max(
      30,
      Services.prefs.getIntPref(PREF_SONAR_POLL_INTERVAL, 60)
    );
    this.#notifyOnLive = Services.prefs.getBoolPref(
      PREF_SONAR_NOTIFY_LIVE,
      true
    );
    this.#scheduleApiUrl = Services.prefs
      .getStringPref(PREF_SONAR_SCHEDULE_URL, DEFAULT_SCHEDULE_URL)
      .trim()
      .replace(/\/$/, "");
    try {
      const rawSelected = Services.prefs.getStringPref(
        PREF_SONAR_SELECTED_MEMBERS,
        "[]"
      );
      const parsed = JSON.parse(rawSelected);
      this.#selectedMembers = new Set(
        Array.isArray(parsed) ? parsed.filter(Boolean) : []
      );
    } catch {
      this.#selectedMembers = new Set();
    }
  }

  #scheduleNextPing(delayMs) {
    this.#clearPollTimer();
    if (!this.#initialized || !this.#enabled) {
      return;
    }
    this.#pollTimer = lazy.setTimeout(() => {
      this.pingAll();
    }, delayMs);
  }

  #clearPollTimer() {
    if (this.#pollTimer) {
      lazy.clearTimeout(this.#pollTimer);
      this.#pollTimer = null;
    }
  }

  addListener(callback) {
    if (typeof callback === "function") {
      this.#listeners.add(callback);
    }
  }

  removeListener(callback) {
    this.#listeners.delete(callback);
  }

  #emitUpdate() {
    const snapshot = this.getSnapshot();
    for (const cb of this.#listeners) {
      try {
        cb(snapshot);
      } catch {}
    }
  }

  getSnapshot() {
    const channels = STELLIVE_ROSTER.map((ch, idx) => {
      const meta = this.#memberMetaMap.get(ch.name) || {};
      const live = this.#liveStates.get(ch.key) || { isLive: false };
      const rawColor = (meta.personalColor || "").trim();
      const hexMatch = rawColor.match(
        /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
      );
      const personalColor = hexMatch ? `#${hexMatch[1]}` : ch.color || "#867DDA";
      return {
        key: ch.key,
        channelId: ch.id,
        name: ch.name,
        gen: ch.gen,
        genName: ch.genName,
        personalColor,
        emoji: meta.emoji || "",
        debutOrder: meta.debutOrder ?? idx,
        isGraduated: Boolean(meta.isGraduated),
        live,
      };
    });

    channels.sort((a, b) => {
      if (a.live.isLive !== b.live.isLive) {
        return a.live.isLive ? -1 : 1;
      }
      const rankDiff = getGroupRank(a) - getGroupRank(b);
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return a.debutOrder - b.debutOrder;
    });

    return {
      updatedAt: Date.now(),
      channels,
      schedules: this.#todaySchedules,
      logbook: this.#logbookEntries.slice(),
    };
  }

  getLogbook() {
    return this.#logbookEntries.slice();
  }

  clearLogbook() {
    this.#logbookEntries = [];
    this.#emitUpdate();
  }

  async #fetchJson(url, timeoutMs = REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const timerId = lazy.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } finally {
      lazy.clearTimeout(timerId);
    }
  }

  async #fetchChzzkLiveDetail(ch) {
    const url = `${CHZZK_PUBLIC_API}/service/v2/channels/${ch.id}/live-detail`;
    const json = await this.#fetchJson(url);
    if (json?.code && json.code !== 200) {
      throw new Error(`Chzzk API error ${json.code}: ${json.message || "unknown"}`);
    }
    const content = json?.content;

    if (!content || content.status !== "OPEN") {
      return {
        key: ch.key,
        isLive: false,
        channelId: ch.id,
        name: ch.name,
        imageUrl: content?.channel?.channelImageUrl || null,
      };
    }

    return {
      key: ch.key,
      isLive: true,
      channelId: ch.id,
      name: ch.name,
      imageUrl: content.channel?.channelImageUrl || null,
      liveId: content.liveId ?? null,
      title: content.liveTitle ?? "",
      category: content.liveCategoryValue || content.liveCategory || "",
      viewerCount: content.concurrentUserCount ?? 0,
      openDate: content.openDate ?? null,
      thumbnail: content.liveImageUrl
        ? content.liveImageUrl.replace("{type}", "480")
        : null,
      liveUrl: `https://chzzk.naver.com/live/${ch.id}`,
    };
  }

  #recordNotifiedLiveId(liveKey) {
    this.#notifiedLiveIds.add(liveKey);
    if (this.#notifiedLiveIds.size > MAX_NOTIFIED_LIVE_IDS) {
      const oldest = this.#notifiedLiveIds.values().next().value;
      this.#notifiedLiveIds.delete(oldest);
    }
  }

  #recordLogbookEntry(status, liveKey, notified) {
    this.#logbookEntries.unshift({
      id: `${liveKey}:${Date.now()}`,
      key: status.key,
      channelId: status.channelId,
      name: status.name,
      title: status.title || "",
      category: status.category || "",
      liveUrl: status.liveUrl || "",
      imageUrl: status.imageUrl || null,
      detectedAt: Date.now(),
      notified,
    });
    if (this.#logbookEntries.length > MAX_LOGBOOK_ENTRIES) {
      this.#logbookEntries.length = MAX_LOGBOOK_ENTRIES;
    }
  }

  async pingAll() {
    if (!this.#initialized || !this.#enabled || this.#isPinging) {
      return;
    }

    this.#isPinging = true;
    this.#clearPollTimer();
    try {
      const results = await Promise.allSettled(
        STELLIVE_ROSTER.map(ch => this.#fetchChzzkLiveDetail(ch))
      );

      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        if (r.status !== "fulfilled") {
          console.warn("[PolarisSonar] Chzzk fetch failed:", r.reason);
          continue;
        }
        const status = r.value;
        const prev = this.#liveStates.get(status.key);

        if (status.isLive) {
          const liveKey = status.liveId
            ? `${status.key}:${status.liveId}`
            : `${status.key}:${status.openDate || "live"}`;
          if (prev === undefined) {
            // Suppress toast spam for streams already live at startup.
            this.#recordNotifiedLiveId(liveKey);
          } else if (!prev.isLive && !this.#notifiedLiveIds.has(liveKey)) {
            this.#recordNotifiedLiveId(liveKey);
            const memberAllowed =
              this.#selectedMembers.size === 0 ||
              this.#selectedMembers.has(status.key);
            const shouldNotify = this.#notifyOnLive && memberAllowed;
            this.#recordLogbookEntry(status, liveKey, shouldNotify);
            if (shouldNotify) {
              this.#triggerNotification(status);
            }
          }
        }

        this.#liveStates.set(status.key, status);
      }

      const now = Date.now();
      const todayKey = formatLocalDateTime(new Date()).slice(0, 10);
      if (
        this.#scheduleApiUrl &&
        (todayKey !== this.#lastScheduleDate ||
          now - this.#lastScheduleFetch > 15 * 60 * 1000)
      ) {
        await this.#syncExternalScheduleData(todayKey);
      }

      this.#emitUpdate();
    } finally {
      this.#isPinging = false;
      this.#scheduleNextPing(this.#pollIntervalSec * 1000);
    }
  }

  async #syncExternalScheduleData(todayKey = formatLocalDateTime(new Date()).slice(0, 10)) {
    try {
      const members = await this.#fetchJson(`${this.#scheduleApiUrl}/stellars`);
      if (Array.isArray(members)) {
        for (const m of members) {
          if (m?.nameKor) {
            this.#memberMetaMap.set(m.nameKor, m);
          }
        }
      }

      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 0);

      const qs = new URLSearchParams({
        startDateTimeAfter: formatLocalDateTime(start),
        startDateTimeBefore: formatLocalDateTime(end),
        size: "200",
        page: "0",
      });

      const schedJson = await this.#fetchJson(
        `${this.#scheduleApiUrl}/schedules?${qs.toString()}`
      );
      const list = Array.isArray(schedJson?.content)
        ? schedJson.content
        : Array.isArray(schedJson)
          ? schedJson
          : [];

      this.#todaySchedules = list
        .map(it => ({
          id: it.id,
          stellarName: it.stellarNameKor,
          startDateTime: it.startDateTime,
          isFixedTime: Boolean(it.isFixedTime),
          title: it.title || "",
          remark: it.remark || "",
        }))
        .sort((a, b) => a.startDateTime.localeCompare(b.startDateTime));

      this.#lastScheduleFetch = Date.now();
      this.#lastScheduleDate = todayKey;
    } catch (e) {
      console.warn("[PolarisSonar] Schedule sync failed:", e);
    }
  }

  #triggerNotification(status) {
    try {
      const alertsService = Cc["@mozilla.org/alerts-service;1"].getService(
        Ci.nsIAlertsService
      );
      const alertListener = {
        observe: async (_subject, topic, data) => {
          if (topic !== "alertclickcallback" || !data) {
            return;
          }
          try {
            const win =
              lazy.BrowserWindowTracker.getTopWindow({ private: false }) ??
              (await lazy.BrowserWindowTracker.promiseOpenWindow());
            if (win) {
              win.openWebLinkIn(data, "tab");
              win.focus();
            }
          } catch (err) {
            console.warn("[PolarisSonar] Failed to open live URL:", err);
          }
        },
      };
      alertsService.showAlertNotification(
        status.imageUrl || null,
        `[소나 감지] ${status.name} 뱅온`,
        status.title || "치지직 라이브 방송이 시작되었습니다.",
        true,
        status.liveUrl || "",
        alertListener,
        "polaris-sonar-alert"
      );
    } catch (e) {
      console.warn("[PolarisSonar] Notification failed:", e);
    }
  }
}

export const PolarisSonar = new PolarisSonarImpl();