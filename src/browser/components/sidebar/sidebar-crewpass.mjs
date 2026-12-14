/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { MozLitElement } from "chrome://global/content/lit-utils.mjs";
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
// eslint-disable-next-line import/no-unassigned-import
import "chrome://browser/content/sidebar/sidebar-panel-header.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
});

const CHZZK_LOGIN_URL =
  "https://nid.naver.com/nidlogin.login?url=https%3A%2F%2Fchzzk.naver.com%2F";
const USER_STATUS_URL =
  "https://comm-api.game.naver.com/nng_main/v1/user/getUserStatus";
const FOLLOWINGS_URL =
  "https://api.chzzk.naver.com/service/v1/channels/followings?size=505&page=0";
const SUBSCRIPTIONS_URL =
  "https://api.chzzk.naver.com/commercial/v1/subscribe/channels?page=0&size=50";

const REQUEST_TIMEOUT_MS = 8000;

const STELLIVE_MEMBERS = [
  { key: "ayatsuno-yuni", id: "45e71a76e949e16a34764deb962f9d9f", name: "아야츠노 유니", enName: "Ayatsuno Yuni", gen: 1, genName: "에버리스", color: "#B77DE4" },
  { key: "sakihane-fuya", id: "36ddb9bb4f17593b60f1b63cec86611d", name: "사키하네 후야", enName: "Sakihane Fuya", gen: 1, genName: "에버리스", color: "#5C437C" },
  { key: "neneko-mashiro", id: "4515b179f86b67b4981e16190817c580", name: "네네코 마시로", enName: "Neneko Mashiro", gen: 2, genName: "유니버스", color: "#757875" },
  { key: "akane-lize", id: "4325b1d5bbc321fad3042306646e2e50", name: "아카네 리제", enName: "Akane Lize", gen: 2, genName: "유니버스", color: "#D34344" },
  { key: "shirayuki-hina", id: "b044e3a3b9259246bc92e863e7d3f3b8", name: "시라유키 히나", enName: "Shirayuki Hina", gen: 2, genName: "유니버스", color: "#DFB387" },
  { key: "arahashi-tabi", id: "a6c4ddb09cdb160478996007bff35296", name: "아라하시 타비", enName: "Arahashi Tabi", gen: 2, genName: "유니버스", color: "#50D3F0" },
  { key: "tenko-shibuki", id: "64d76089fba26b180d9c9e48a32600d9", name: "텐코 시부키", enName: "Tenko Shibuki", gen: 3, genName: "클리셰", color: "#9B89BD" },
  { key: "hanako-nana", id: "4d812b586ff63f8a2946e64fa860bbf5", name: "하나코 나나", enName: "Hanako Nana", gen: 3, genName: "클리셰", color: "#FF8CA1" },
  { key: "yuzuha-riko", id: "8fd39bb8de623317de90654718638b10", name: "유즈하 리코", enName: "Yuzuha Riko", gen: 3, genName: "클리셰", color: "#6DD65C" },
  { key: "aokumo-rin", id: "516937b5f85cbf2249ce31b0ad046b0f", name: "아오쿠모 린", enName: "Aokumo Rin", gen: 3, genName: "클리셰", color: "#7299F4" },
  { key: "shizuki-toa", id: "2299fad4bebb504b0978e1ec08b2f7d3", name: "시즈키 토아", enName: "Shizuki Toa", gen: 4, genName: "어비스", color: "#BC43A4" },
  { key: "cogane-rang", id: "c657aa3592260a2b59669a72ec151936", name: "코가네 랑", enName: "Cogane Rang", gen: 4, genName: "어비스", color: "#C19731" },
  { key: "hanayo-hiyori", id: "49d2c3cf8f0b2843d934ec15e82bb54c", name: "하나요 히요리", enName: "Hanayo Hiyori", gen: 4, genName: "어비스", color: "#F89BBD" },
  { key: "tokino-mary", id: "792acf9ca28b42918710327e14b06b68", name: "토키노 메리", enName: "Tokino Mary", gen: 4, genName: "어비스", color: "#D9BE69" },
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

function hasNaverSessionCookie() {
  const hosts = ["naver.com", "chzzk.naver.com"];
  for (const host of hosts) {
    let hasAut = false;
    let hasSes = false;
    try {
      for (const cookie of Services.cookies.getCookiesFromHost(host, {})) {
        if (cookie.name === "NID_AUT" && cookie.value) {
          hasAut = true;
        } else if (cookie.name === "NID_SES" && cookie.value) {
          hasSes = true;
        }
      }
    } catch {}
    if (hasAut && hasSes) {
      return true;
    }
  }
  return false;
}

function parseChzzkDate(dateValue) {
  if (!dateValue) {
    return null;
  }
  let normalized = String(dateValue).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(normalized)) {
    normalized = normalized.replace(" ", "T") + "+09:00";
  }
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatYmd(dateValue) {
  const d = parseChzzkDate(dateValue);
  if (!d) {
    return "";
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function calcFollowDays(dateValue) {
  const d = parseChzzkDate(dateValue);
  if (!d) {
    return 0;
  }
  const startDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((today - startDay) / 86400000) + 1;
  return Math.max(1, diffDays);
}

async function fetchChzzkJson(url) {
  const res = await fetch(url, {
    credentials: "include",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    return { status: res.status, data: null };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json?.code && json.code !== 200) {
    return { status: json.code, data: null };
  }
  return { status: 200, data: json?.content ?? null };
}

function extractSubMonths(obj) {
  if (!obj || typeof obj !== "object") {
    return 0;
  }
  const raw =
    obj.totalMonth ??
    obj.accumulateMonth ??
    obj.subscriptionMonth ??
    obj.subscribeMonth ??
    obj.month ??
    obj.months ??
    0;
  return Number(raw) || 0;
}

function extractSubTier(obj) {
  if (!obj || typeof obj !== "object") {
    return "";
  }
  if (obj.tierName) {
    return obj.tierName;
  }
  if (obj.tierNo) {
    return `Tier ${obj.tierNo}`;
  }
  return "";
}

export class SidebarCrewPass extends MozLitElement {
  static properties = {
    filterMode: { type: String },
    selectedMemberId: { type: String },
    loading: { type: Boolean },
    refreshing: { type: Boolean },
    loggedIn: { type: Boolean },
    userProfile: { type: Object },
    members: { type: Array },
    errorMessage: { type: String },
  };

  constructor() {
    super();
    this.filterMode = "all";
    this.selectedMemberId = "";
    this.loading = true;
    this.refreshing = false;
    this.loggedIn = false;
    this.userProfile = null;
    this.members = STELLIVE_MEMBERS.map(m => ({
      ...m,
      channelImageUrl: "",
      isLive: false,
      liveTitle: "",
      liveUrl: `https://chzzk.naver.com/live/${m.id}`,
      channelUrl: `https://chzzk.naver.com/${m.id}`,
      following: false,
      followDate: "",
      followDays: 0,
      subscribed: false,
      subMonths: 0,
      subTier: "",
      recentTitle: "",
      recentDate: "",
      recentUrl: `https://chzzk.naver.com/${m.id}`,
    }));
    this.errorMessage = "";

    this._sonarSnapshot = { channels: [] };
    this._onSonarUpdate = snapshot => {
      this._sonarSnapshot = snapshot || { channels: [] };
      this._mergeSonarSnapshot();
    };

    this._onVisibilityChange = () => {
      if (!document.hidden && !this.loggedIn && hasNaverSessionCookie()) {
        this.refreshAll();
      }
    };
  }

  get topWindow() {
    return window.browsingContext.embedderWindowGlobal.browsingContext.window;
  }

  connectedCallback() {
    super.connectedCallback();
    lazy.PolarisSonar.init();
    this._sonarSnapshot = lazy.PolarisSonar.getSnapshot() || { channels: [] };
    lazy.PolarisSonar.addListener(this._onSonarUpdate);
    document.addEventListener("visibilitychange", this._onVisibilityChange);
    this._mergeSonarSnapshot();
    this.refreshAll();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    lazy.PolarisSonar.removeListener(this._onSonarUpdate);
    document.removeEventListener("visibilitychange", this._onVisibilityChange);
  }

  _openUrl(url) {
    if (!url) {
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
    const win = this.topWindow;
    if (win?.openWebLinkIn) {
      win.openWebLinkIn(parsed.href, "tab");
    } else if (win?.openLinkIn) {
      win.openLinkIn(parsed.href, "tab", {
        triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
      });
    }
  }

  _mergeSonarSnapshot() {
    const sonarMap = new Map();
    for (const ch of this._sonarSnapshot?.channels || []) {
      const id = ch.channelId || ch.id;
      if (id) {
        sonarMap.set(id, ch);
      }
    }
    this.members = this.members.map(m => {
      const s = sonarMap.get(m.id);
      if (!s) {
        return m;
      }
      const liveObj = s.live || s;
      const isLive = Boolean(liveObj.isLive);
      const liveTitle = liveObj.title || liveObj.liveTitle || m.liveTitle;
      const openDate = liveObj.openDate || "";
      const color = normalizeHexColor(s.personalColor) || m.color;
      return {
        ...m,
        color,
        channelImageUrl:
          s.channelImageUrl || liveObj.imageUrl || liveObj.channelImageUrl || m.channelImageUrl,
        isLive,
        liveTitle,
        recentTitle: isLive && liveTitle ? liveTitle : m.recentTitle,
        recentDate: isLive && openDate ? formatYmd(openDate) : m.recentDate,
        recentUrl: isLive ? `https://chzzk.naver.com/live/${m.id}` : m.recentUrl,
      };
    });
  }

  async refreshAll() {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;
    this.errorMessage = "";
    try {
      await this._loadUserAndRelations();
      this._sonarSnapshot = lazy.PolarisSonar.getSnapshot() || { channels: [] };
      this._mergeSonarSnapshot();
      if (this.selectedMemberId) {
        await this._loadMemberActivity(this.selectedMemberId);
      }
    } catch (e) {
      console.warn("[PolarisCrewPass] Refresh failed:", e);
      this.errorMessage = String(e?.message || e);
    } finally {
      this.loading = false;
      this.refreshing = false;
    }
  }

  async _loadUserAndRelations() {
    if (!hasNaverSessionCookie()) {
      this.loggedIn = false;
      this.userProfile = null;
      return;
    }

    const statusRes = await fetchChzzkJson(USER_STATUS_URL);
    const status = statusRes.data;
    if (!status?.loggedIn) {
      this.loggedIn = false;
      this.userProfile = null;
      return;
    }

    this.loggedIn = true;
    this.userProfile = {
      userIdHash: status.userIdHash || "",
      nickname: status.nickname || "Crew",
      profileImageUrl: status.profileImageUrl || "",
    };

    const [followRes, subListRes] = await Promise.allSettled([
      fetchChzzkJson(FOLLOWINGS_URL),
      fetchChzzkJson(SUBSCRIPTIONS_URL),
    ]);

    const followMap = new Map();
    if (followRes.status === "fulfilled" && followRes.value?.data) {
      const list =
        followRes.value.data.followingList ||
        followRes.value.data.data ||
        [];
      for (const item of list) {
        const ch = item.channel || item;
        const cid = item.channelId || ch.channelId;
        if (!cid) {
          continue;
        }
        const fMeta = ch.personalData?.following || item.personalData?.following;
        followMap.set(cid, {
          following: true,
          createdDate:
            item.followDate ||
            fMeta?.followDate ||
            fMeta?.createdDate ||
            item.createdDate ||
            ch.followDate ||
            "",
          channelImageUrl: ch.channelImageUrl || item.channelImageUrl || "",
        });
      }
    }

    const subMap = new Map();
    if (subListRes.status === "fulfilled" && subListRes.value?.data) {
      const raw = subListRes.value.data;
      const list = Array.isArray(raw)
        ? raw
        : raw.data ||
          raw.subscribeList ||
          raw.subscriptionList ||
          raw.channels ||
          [];
      for (const item of list) {
        const ch = item.channel || item;
        const cid = item.channelId || ch.channelId;
        if (!cid) {
          continue;
        }
        subMap.set(cid, {
          subscribed: true,
          months: extractSubMonths(item),
          tier: extractSubTier(item),
        });
      }
    }

    // Fetch per-member channel/subscription details for StelLive members
    // so follow date & subscription months are always accurate even if bulk
    // endpoints omit fields.
    const perMemberResults = await Promise.allSettled(
      STELLIVE_MEMBERS.map(async m => {
        const [chRes, subRes] = await Promise.allSettled([
          fetchChzzkJson(`https://api.chzzk.naver.com/service/v1/channels/${m.id}`),
          subMap.has(m.id)
            ? Promise.resolve(null)
            : fetchChzzkJson(
                `https://api.chzzk.naver.com/service/v1/channels/${m.id}/subscription`
              ),
        ]);
        let chData = null;
        if (chRes.status === "fulfilled") {
          chData = chRes.value?.data;
        }
        let subData = null;
        if (subRes.status === "fulfilled" && subRes.value?.data) {
          subData = subRes.value.data;
        }
        if (!subData && !subMap.has(m.id)) {
          const commRes = await fetchChzzkJson(
            `https://api.chzzk.naver.com/commercial/v1/subscribe/channels/${m.id}`
          ).catch(() => null);
          if (commRes?.data) {
            subData = commRes.data;
          }
        }
        return { id: m.id, chData, subData };
      })
    );

    const detailMap = new Map();
    for (const r of perMemberResults) {
      if (r.status === "fulfilled" && r.value) {
        detailMap.set(r.value.id, r.value);
      }
    }

    this.members = this.members.map(m => {
      const f = followMap.get(m.id);
      const s = subMap.get(m.id);
      const d = detailMap.get(m.id);
      const chFollowing = d?.chData?.personalData?.following;
      const chSub = d?.chData?.personalData?.subscription;
      const subObj = d?.subData || chSub;

      const isFollowing = Boolean(f?.following || chFollowing?.following);
      const rawFollowDate =
        f?.createdDate ||
        chFollowing?.followDate ||
        chFollowing?.createdDate ||
        "";
      const followDate = formatYmd(rawFollowDate);
      const followDays = isFollowing ? calcFollowDays(rawFollowDate) : 0;

      const monthsFromDetail = extractSubMonths(subObj);
      const isSubscribed = Boolean(
        s?.subscribed ||
          subObj?.subscribed ||
          subObj?.isSubscribed ||
          monthsFromDetail > 0
      );
      const subMonths = s?.months || monthsFromDetail || 0;
      const subTier = s?.tier || extractSubTier(subObj);

      return {
        ...m,
        channelImageUrl:
          m.channelImageUrl ||
          d?.chData?.channelImageUrl ||
          f?.channelImageUrl ||
          "",
        isLive: Boolean(m.isLive || d?.chData?.openLive),
        following: isFollowing,
        followDate,
        followDays,
        subscribed: isSubscribed,
        subMonths,
        subTier,
      };
    });
  }

  async _loadMemberActivity(memberId) {
    const member = this.members.find(m => m.id === memberId);
    if (!member) {
      return;
    }
    try {
      const res = await fetchChzzkJson(
        `https://api.chzzk.naver.com/service/v1/channels/${encodeURIComponent(memberId)}/videos?sortType=LATEST&pagingType=PAGE&page=0&size=1`
      );
      const video = res?.data?.data?.[0] || null;
      if (!video) {
        return;
      }
      this.members = this.members.map(m => {
        if (m.id !== memberId) {
          return m;
        }
        const chImg = m.channelImageUrl || video?.channel?.channelImageUrl || "";
        if (m.isLive && m.liveTitle) {
          return {
            ...m,
            channelImageUrl: chImg,
            recentTitle: m.liveTitle,
            recentDate: m.recentDate || formatYmd(new Date().toISOString()),
            recentUrl: m.liveUrl,
          };
        }
        return {
          ...m,
          channelImageUrl: chImg,
          recentTitle: video.videoTitle || "",
          recentDate: formatYmd(video.publishDate || video.publishDateAt),
          recentUrl: /^\d+$/.test(String(video.videoNo || ""))
            ? `https://chzzk.naver.com/video/${video.videoNo}`
            : m.channelUrl,
        };
      });
    } catch {}
  }

  async _loadAllMemberActivities() {
    const results = await Promise.allSettled(
      STELLIVE_MEMBERS.map(async m => {
        const res = await fetchChzzkJson(
          `https://api.chzzk.naver.com/service/v1/channels/${m.id}/videos?sortType=LATEST&pagingType=PAGE&page=0&size=1`
        );
        const video = res?.data?.data?.[0] || null;
        return { id: m.id, video };
      })
    );

    const videoMap = new Map();
    for (const r of results) {
      if (r.status === "fulfilled" && r.value?.video) {
        videoMap.set(r.value.id, r.value.video);
      }
    }

    this.members = this.members.map(m => {
      const video = videoMap.get(m.id);
      const chImg = m.channelImageUrl || video?.channel?.channelImageUrl || "";
      if (m.isLive && m.liveTitle) {
        return {
          ...m,
          channelImageUrl: chImg,
          recentTitle: m.liveTitle,
          recentDate: m.recentDate || formatYmd(new Date().toISOString()),
          recentUrl: m.liveUrl,
        };
      }
      if (!video) {
        return { ...m, channelImageUrl: chImg };
      }
      return {
        ...m,
        channelImageUrl: chImg,
        recentTitle: video.videoTitle || "",
        recentDate: formatYmd(video.publishDate || video.publishDateAt),
        recentUrl: /^\d+$/.test(String(video.videoNo || ""))
          ? `https://chzzk.naver.com/video/${video.videoNo}`
          : m.channelUrl,
      };
    });
  }

  _getVisibleMembers() {
    let list = this.loggedIn
      ? this.members.filter(m => m.following)
      : [...this.members];
    if (this.filterMode === "subscribed") {
      list = list.filter(m => m.subscribed);
    } else if (this.filterMode === "live") {
      list = list.filter(m => m.isLive);
    }
    list.sort((a, b) => {
      if (a.subscribed !== b.subscribed) {
        return a.subscribed ? -1 : 1;
      }
      if (a.isLive !== b.isLive) {
        return a.isLive ? -1 : 1;
      }
      return a.gen - b.gen;
    });
    return list;
  }

  _renderAvatar(url, name, accentColor, size = "md") {
    return html`
      <div
        class="polaris-avatar-wrap ${size === "lg" ? "is-lg" : ""}"
        style=${`--accent-color: ${accentColor || "#867dda"}`}
      >
        ${url
          ? html`<img class="polaris-avatar" src=${url} alt="" loading="lazy" />`
          : html`<span class="polaris-avatar-fallback"
              >${(name || "?").slice(0, 1)}</span
            >`}
      </div>
    `;
  }

  _renderLoginCard() {
    return html`
      <div class="polaris-crew-login-card">
        <div
          class="polaris-crew-login-title"
          data-l10n-id="polaris-crewpass-login-title"
        ></div>
        <div
          class="polaris-crew-login-desc"
          data-l10n-id="polaris-crewpass-login-desc"
        ></div>
        <div class="polaris-crew-login-actions">
          <button
            type="button"
            class="polaris-btn polaris-btn--primary"
            data-l10n-id="polaris-crewpass-login-btn"
            @click=${() => this._openUrl(CHZZK_LOGIN_URL)}
          ></button>
          <button
            type="button"
            class="polaris-btn"
            data-l10n-id="polaris-crewpass-retry-btn"
            @click=${() => this.refreshAll()}
          ></button>
        </div>
      </div>
    `;
  }

  _renderCrewCard() {
    if (!this.loggedIn || !this.userProfile) {
      return this._renderLoginCard();
    }
    const followCount = this.members.filter(m => m.following).length;
    const subCount = this.members.filter(m => m.subscribed).length;
    const liveCount = this.members.filter(
      m => (!this.loggedIn || m.following) && m.isLive
    ).length;
    return html`
      <div class="polaris-crew-card">
        <div class="polaris-crew-card-top">
          ${this._renderAvatar(
            this.userProfile.profileImageUrl,
            this.userProfile.nickname,
            "#6366f1"
          )}
          <div class="polaris-crew-card-meta">
            <div class="polaris-crew-name">${this.userProfile.nickname}</div>
            <div
              class="polaris-crew-live-pill"
              data-l10n-id="polaris-crewpass-stellive-summary"
              data-l10n-args=${JSON.stringify({ live: liveCount })}
            ></div>
          </div>
        </div>
        <div class="polaris-crew-stats">
          <button
            type="button"
            class="polaris-crew-stat"
            @click=${() => {
              this.filterMode = "all";
            }}
          >
            <span class="polaris-crew-stat-val">${followCount}</span>
            <span
              class="polaris-crew-stat-lbl"
              data-l10n-id="polaris-crewpass-stat-following"
            ></span>
          </button>
          <button
            type="button"
            class="polaris-crew-stat"
            @click=${() => {
              this.filterMode = "subscribed";
            }}
          >
            <span class="polaris-crew-stat-val">${subCount}</span>
            <span
              class="polaris-crew-stat-lbl"
              data-l10n-id="polaris-crewpass-stat-subs"
            ></span>
          </button>
          <button
            type="button"
            class="polaris-crew-stat"
            @click=${() => {
              this.filterMode = "live";
            }}
          >
            <span class="polaris-crew-stat-val">${liveCount}</span>
            <span
              class="polaris-crew-stat-lbl"
              data-l10n-id="polaris-crewpass-stat-live"
            ></span>
          </button>
        </div>
      </div>
    `;
  }

  _renderDetailView(member) {
    const viewerName = this.userProfile?.nickname || "Guest";
    return html`
      <div
        class="polaris-crew-detail"
        style=${`--accent-color: ${member.color}`}
      >
        <div class="polaris-crew-detail-head">
          <button
            type="button"
            class="polaris-btn"
            data-l10n-id="polaris-crewpass-back"
            @click=${() => {
              this.selectedMemberId = "";
            }}
          ></button>
          <span
            class="polaris-crew-detail-badge"
            data-l10n-id="polaris-crewpass-gen-badge"
            data-l10n-args=${JSON.stringify({
              gen: member.gen,
              genName: member.genName,
            })}
          ></span>
        </div>

        <div class="polaris-crew-detail-hero">
          ${this._renderAvatar(
            member.channelImageUrl,
            member.name,
            member.color,
            "lg"
          )}
          <div class="polaris-crew-detail-name">${member.name}</div>
          <div class="polaris-crew-detail-en">(${member.enName})</div>
          ${this.loggedIn
            ? html`<div
                class="polaris-crew-detail-sub"
                data-l10n-id="polaris-crewpass-lookup-subtitle"
                data-l10n-args=${JSON.stringify({
                  user: viewerName,
                  member: member.name,
                })}
              ></div>`
            : nothing}
        </div>

        <div class="polaris-crew-detail-section">
          <div
            class="polaris-crew-detail-section-title"
            data-l10n-id="polaris-crewpass-detail-follow-section"
          ></div>
          <div class="polaris-crew-kv">
            <span
              class="polaris-crew-k"
              data-l10n-id="polaris-crewpass-detail-follow-date"
            ></span>
            <span class="polaris-crew-v">
              ${member.following && member.followDate
                ? member.followDate
                : member.following
                  ? html`<span
                      data-l10n-id="polaris-crewpass-following-no-date"
                    ></span>`
                  : html`<span
                      data-l10n-id="polaris-crewpass-not-following"
                    ></span>`}
            </span>
          </div>
          <div class="polaris-crew-kv">
            <span
              class="polaris-crew-k"
              data-l10n-id="polaris-crewpass-detail-follow-days"
            ></span>
            <span class="polaris-crew-v is-accent">
              ${member.following && member.followDays > 0
                ? html`<span
                    data-l10n-id="polaris-crewpass-days-count"
                    data-l10n-args=${JSON.stringify({ days: member.followDays })}
                  ></span>`
                : "-"}
            </span>
          </div>
          <div class="polaris-crew-kv">
            <span
              class="polaris-crew-k"
              data-l10n-id="polaris-crewpass-detail-sub-months"
            ></span>
            <span class="polaris-crew-v is-accent">
              ${member.subscribed
                ? html`<span
                    data-l10n-id="polaris-crewpass-months-count"
                    data-l10n-args=${JSON.stringify({
                      months: Math.max(1, member.subMonths),
                    })}
                  ></span>`
                : html`<span data-l10n-id="polaris-crewpass-not-sub"></span>`}
            </span>
          </div>
        </div>

        <div class="polaris-crew-detail-section">
          <div
            class="polaris-crew-detail-section-title"
            data-l10n-id="polaris-crewpass-detail-activity-section"
          ></div>
          <div class="polaris-crew-kv is-stack">
            <span
              class="polaris-crew-k"
              data-l10n-id="polaris-crewpass-detail-recent-title"
            ></span>
            ${member.recentTitle
              ? html`<button
                  type="button"
                  class="polaris-crew-recent-link"
                  @click=${() => this._openUrl(member.recentUrl)}
                >
                  ${member.isLive
                    ? html`<span class="polaris-pill polaris-pill-live"
                        >LIVE</span
                      > `
                    : nothing}"${member.recentTitle}"
                </button>`
              : html`<span class="polaris-crew-v">-</span>`}
          </div>
          <div class="polaris-crew-kv">
            <span
              class="polaris-crew-k"
              data-l10n-id="polaris-crewpass-detail-recent-date"
            ></span>
            <span class="polaris-crew-v is-accent">
              ${member.recentDate || "-"}
            </span>
          </div>
        </div>

        <div class="polaris-crew-detail-actions">
          <button
            type="button"
            class="polaris-btn polaris-btn--primary"
            data-l10n-id="polaris-crewpass-open-channel"
            @click=${() =>
              this._openUrl(
                member.isLive ? member.liveUrl : member.channelUrl
              )}
          ></button>
          <button
            type="button"
            class="polaris-btn"
            data-l10n-id="polaris-crewpass-close-detail"
            @click=${() => {
              this.selectedMemberId = "";
            }}
          ></button>
        </div>
      </div>
    `;
  }

  _renderMemberCard(m) {
    return html`
      <button
        type="button"
        class="polaris-card polaris-crew-item"
        style=${`--accent-color: ${m.color}`}
        @click=${() => {
          this.selectedMemberId = m.id;
          this._loadMemberActivity(m.id);
        }}
      >
        <div class="polaris-accent"></div>
        ${this._renderAvatar(m.channelImageUrl, m.name, m.color)}
        <div class="polaris-card-body">
          <div class="polaris-card-row">
            <span class="polaris-card-name">${m.name}</span>
            ${m.isLive
              ? html`<span class="polaris-pill polaris-pill-live">LIVE</span>`
              : nothing}
            ${m.subscribed
              ? html`<span
                  class="polaris-pill polaris-pill-sub"
                  data-l10n-id="polaris-crewpass-sub-badge"
                  data-l10n-args=${JSON.stringify({
                    months: Math.max(1, m.subMonths),
                  })}
                ></span>`
              : nothing}
          </div>
          <div class="polaris-card-meta">
            ${m.following && m.followDays > 0
              ? html`<span
                  data-l10n-id="polaris-crewpass-follow-summary"
                  data-l10n-args=${JSON.stringify({
                    date: m.followDate,
                    days: m.followDays,
                  })}
                ></span>`
              : html`<span
                  data-l10n-id="polaris-crewpass-gen-badge"
                  data-l10n-args=${JSON.stringify({
                    gen: m.gen,
                    genName: m.genName,
                  })}
                ></span>`}
          </div>
        </div>
      </button>
    `;
  }

  render() {
    const selectedMember = this.selectedMemberId
      ? this.members.find(m => m.id === this.selectedMemberId)
      : null;
    const visibleMembers = this._getVisibleMembers();

    return html`
      <link
        rel="stylesheet"
        href="chrome://browser/content/sidebar/polaris-sidebar.css"
      />
      <div class="polaris-panel">
        <div class="polaris-panel-header">
          <div class="polaris-panel-title-wrap">
            <div class="polaris-panel-icon">
              <img
                src="chrome://browser/content/sidebar/polaris-crewpass.svg"
                alt=""
              />
            </div>
            <h2
              class="polaris-panel-title"
              data-l10n-id="polaris-crewpass-title"
            ></h2>
          </div>
          <button
            type="button"
            class="polaris-icon-btn ${this.refreshing ? "is-spinning" : ""}"
            data-l10n-id="polaris-crewpass-refresh"
            @click=${() => this.refreshAll()}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
              <path
                d="M13.65 2.35A7.96 7.96 0 0 0 8 0C3.58 0 0 3.58 0 8s3.58 8 8 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 8 14 6 6 0 1 1 8 2c1.66 0 3.14.69 4.22 1.78L9 7h7V0l-2.35 2.35z"
              />
            </svg>
          </button>
        </div>

        <div class="polaris-scroll">
          ${selectedMember
            ? this._renderDetailView(selectedMember)
            : html`
                ${this._renderCrewCard()}
                ${this.errorMessage
                  ? html`<div class="polaris-empty">${this.errorMessage}</div>`
                  : nothing}
                <div class="polaris-segmented">
                  ${[
                    ["all", "polaris-crewpass-filter-all"],
                    ["subscribed", "polaris-crewpass-filter-subscribed"],
                    ["live", "polaris-crewpass-filter-live"],
                  ].map(
                    ([id, l10nId]) => html`
                      <button
                        type="button"
                        class="polaris-segmented-btn"
                        aria-pressed=${this.filterMode === id ? "true" : "false"}
                        data-l10n-id=${l10nId}
                        @click=${() => {
                          this.filterMode = id;
                        }}
                      ></button>
                    `
                  )}
                </div>
                ${visibleMembers.length
                  ? html`<div class="polaris-list">
                      ${visibleMembers.map(m => this._renderMemberCard(m))}
                    </div>`
                  : html`<div
                      class="polaris-empty"
                      data-l10n-id="polaris-crewpass-no-members"
                    ></div>`}
              `}
        </div>
      </div>
    `;
  }
}

customElements.define("sidebar-crewpass", SidebarCrewPass);
