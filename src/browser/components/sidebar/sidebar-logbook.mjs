/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { MozLitElement } from "chrome://global/content/lit-utils.mjs";
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
// eslint-disable-next-line import/no-unassigned-import
import "chrome://browser/content/sidebar/sidebar-panel-header.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  PlacesUtils: "resource://gre/modules/PlacesUtils.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
});

function formatTimestamp(ms) {
  if (!ms) {
    return "";
  }
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${min}`;
}

const STELLIVE_EXTRA_KEYWORDS = [
  "스텔라이브",
  "stellive",
  "에버리스",
  "클리셰",
  "아오쿠모",
  "코가네",
  "gangzi",
  "강지",
  "yuni",
  "fuya",
  "mashiro",
  "lize",
  "hina",
  "tabi",
  "shibuki",
  "nana",
  "riko",
  "rin",
  "toa",
  "rang",
  "hiyori",
  "mary",
];

// Cache YouTube videoId -> { authorName, authorUrl } across panel renders.
const ytMetaCache = new Map();

function extractYouTubeVideoId(url) {
  if (!url) {
    return null;
  }
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") {
      return u.pathname.slice(1).split("/")[0] || null;
    }
    if (u.hostname.endsWith("youtube.com")) {
      if (u.pathname === "/watch") {
        return u.searchParams.get("v");
      }
      if (u.pathname.startsWith("/live/")) {
        return u.pathname.slice(6).split("/")[0] || null;
      }
      if (u.pathname.startsWith("/shorts/")) {
        return u.pathname.slice(8).split("/")[0] || null;
      }
    }
  } catch {}
  return null;
}

async function fetchYouTubeAuthor(videoId) {
  if (!videoId) {
    return null;
  }
  if (ytMetaCache.has(videoId)) {
    return ytMetaCache.get(videoId);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const target = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(target)}&format=json`,
      { signal: controller.signal }
    );
    if (!res.ok) {
      ytMetaCache.set(videoId, null);
      return null;
    }
    const data = await res.json();
    const meta = {
      authorName: data?.author_name || "",
      authorUrl: data?.author_url || "",
    };
    ytMetaCache.set(videoId, meta);
    return meta;
  } catch {
    ytMetaCache.set(videoId, null);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isStelLiveHistoryItem(url, title, channelIds, memberKeywords, authorName = "") {
  const lowerUrl = (url || "").toLowerCase();
  for (const id of channelIds) {
    if (lowerUrl.includes(id)) {
      return true;
    }
  }
  const lowerTitle = (title || "").toLowerCase();
  const lowerAuthor = (authorName || "").toLowerCase();
  for (const kw of memberKeywords) {
    if (lowerTitle.includes(kw) || lowerAuthor.includes(kw)) {
      return true;
    }
  }
  return false;
}

export class SidebarLogbook extends MozLitElement {
  static properties = {
    activeTab: { type: String },
    historyMode: { type: String },
    logbookEntries: { type: Array },
    historyItems: { type: Array },
    loadingHistory: { type: Boolean },
  };

  constructor() {
    super();
    this.activeTab = "all";
    this.historyMode = "stellive";
    this.logbookEntries = [];
    this.historyItems = [];
    this.loadingHistory = true;

    this._onSonarUpdate = snapshot => {
      this.logbookEntries = snapshot?.logbook || [];
    };
    this._historyRefreshTimer = null;
    this._onPlacesChanged = () => {
      if (this._historyRefreshTimer) {
        clearTimeout(this._historyRefreshTimer);
      }
      this._historyRefreshTimer = setTimeout(() => {
        this._historyRefreshTimer = null;
        this._loadWatchHistory();
      }, 150);
    };
  }

  get topWindow() {
    return window.browsingContext.embedderWindowGlobal.browsingContext.window;
  }

  connectedCallback() {
    super.connectedCallback();
    lazy.PolarisSonar.init();
    this.logbookEntries = lazy.PolarisSonar.getLogbook();
    lazy.PolarisSonar.addListener(this._onSonarUpdate);

    PlacesObservers.addListener(
      ["page-visited", "page-title-changed", "page-removed", "history-cleared"],
      this._onPlacesChanged
    );
    this._loadWatchHistory();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._historyRefreshTimer) {
      clearTimeout(this._historyRefreshTimer);
      this._historyRefreshTimer = null;
    }
    lazy.PolarisSonar.removeListener(this._onSonarUpdate);
    PlacesObservers.removeListener(
      ["page-visited", "page-title-changed", "page-removed", "history-cleared"],
      this._onPlacesChanged
    );
  }

  async _loadWatchHistory() {
    this.loadingHistory = true;
    const isStelliveOnly = this.historyMode === "stellive";
    const limit = isStelliveOnly ? 200 : 20;
    try {
      const rows = await lazy.PlacesUtils.withConnectionWrapper(
        "PolarisLogbook:fetchHistory",
        async db => {
          return db.execute(
            `SELECT url, title, last_visit_date
             FROM moz_places
             WHERE hidden = 0
               AND last_visit_date IS NOT NULL
               AND (
                 url LIKE 'https://chzzk.naver.com/%' OR
                 url LIKE 'https://www.youtube.com/watch%' OR
                 url LIKE 'https://www.youtube.com/live%' OR
                 url LIKE 'https://www.youtube.com/shorts/%' OR
                 url LIKE 'https://youtu.be/%'
               )
             ORDER BY last_visit_date DESC
             LIMIT :limit`,
            { limit }
          );
        }
      );

      let items = rows.map(row => ({
        url: row.getResultByName("url"),
        title: row.getResultByName("title") || row.getResultByName("url"),
        visitedAt: Math.floor(
          (row.getResultByName("last_visit_date") || 0) / 1000
        ),
      }));

      if (isStelliveOnly) {
        const snapshot = lazy.PolarisSonar.getSnapshot();
        const channels = snapshot?.channels || [];
        const channelIds = channels
          .map(ch => ch.channelId?.toLowerCase())
          .filter(Boolean);
        const memberKeywords = [...STELLIVE_EXTRA_KEYWORDS];
        for (const ch of channels) {
          if (ch.name) {
            memberKeywords.push(ch.name.toLowerCase());
            const parts = ch.name.trim().split(/\s+/);
            const givenName = parts[parts.length - 1];
            if (givenName && givenName.length >= 2) {
              memberKeywords.push(givenName.toLowerCase());
            }
          }
        }

        const applyFilter = list =>
          list
            .filter(item =>
              isStelLiveHistoryItem(
                item.url,
                item.title,
                channelIds,
                memberKeywords,
                item.authorName
              )
            )
            .slice(0, 20);

        // Attach cached YouTube channel names immediately.
        for (const item of items) {
          const vid = extractYouTubeVideoId(item.url);
          if (vid && ytMetaCache.has(vid)) {
            item.authorName = ytMetaCache.get(vid)?.authorName || "";
          }
        }
        this.historyItems = applyFilter(items);

        // Fetch YouTube oEmbed author_name for recent uncached videos.
        const toResolve = items
          .slice(0, 40)
          .filter(item => {
            const vid = extractYouTubeVideoId(item.url);
            return vid && !ytMetaCache.has(vid);
          });
        if (toResolve.length) {
          await Promise.allSettled(
            toResolve.map(async item => {
              const vid = extractYouTubeVideoId(item.url);
              const meta = await fetchYouTubeAuthor(vid);
              if (meta?.authorName) {
                item.authorName = meta.authorName;
              }
            })
          );
          if (this.historyMode === "stellive") {
            this.historyItems = applyFilter(items);
          }
        }
      } else {
        this.historyItems = items;
      }
    } catch (ex) {
      console.warn("[PolarisLogbook] Failed to load watch history:", ex);
      this.historyItems = [];
    } finally {
      this.loadingHistory = false;
    }
  }

  setHistoryMode(mode) {
    if (this.historyMode === mode) {
      return;
    }
    this.historyMode = mode;
    this._loadWatchHistory();
  }

  openUrl(url) {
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

  handleClearLogbook() {
    lazy.PolarisSonar.clearLogbook();
    this.logbookEntries = lazy.PolarisSonar.getLogbook();
  }

  renderAlertsSection() {
    const channelMap = new Map(
      (lazy.PolarisSonar.getSnapshot()?.channels || []).map(c => [c.key, c])
    );
    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-logbook-section-alerts"
          ></h5>
          ${this.logbookEntries.length
            ? html`
                <moz-button
                  size="small"
                  type="ghost"
                  data-l10n-id="polaris-logbook-clear"
                  @click=${() => this.handleClearLogbook()}
                ></moz-button>
              `
            : nothing}
        </div>
        ${this.logbookEntries.length
          ? html`
              <div class="polaris-list">
                ${this.logbookEntries.map(entry => {
                  const ch = channelMap.get(entry.key);
                  const rawColor = String(ch?.personalColor || "").trim();
                  const hexMatch = rawColor.match(/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
                  const color = hexMatch ? `#${hexMatch[1]}` : "#867DDA";
                  return html`
                    <button
                      type="button"
                      class="polaris-card"
                      style="--accent-color: ${color}"
                      @click=${() => this.openUrl(entry.liveUrl)}
                    >
                      <span class="polaris-accent"></span>
                      <span class="polaris-card-body">
                        <span class="polaris-card-top">
                          <span class="polaris-card-name">${entry.name}</span>
                          <span class="polaris-card-meta">
                            ${formatTimestamp(entry.detectedAt)}
                          </span>
                        </span>
                        <span class="polaris-card-title"
                          >${entry.title || entry.name}</span
                        >
                        <span class="polaris-card-sub">
                          <span
                            data-l10n-id=${entry.notified
                              ? "polaris-logbook-notified"
                              : "polaris-logbook-detected"}
                          ></span>
                          ${entry.category ? ` · ${entry.category}` : ""}
                        </span>
                      </span>
                    </button>
                  `;
                })}
              </div>
            `
          : html`
              <div
                class="polaris-empty"
                data-l10n-id="polaris-logbook-no-alerts"
              ></div>
            `}
      </section>
    `;
  }

  renderHistorySection() {
    let content;
    if (this.loadingHistory && !this.historyItems.length) {
      content = html`
        <div
          class="polaris-empty"
          data-l10n-id="polaris-logbook-history-loading"
        ></div>
      `;
    } else if (!this.historyItems.length) {
      content = html`
        <div
          class="polaris-empty"
          data-l10n-id=${this.historyMode === "stellive"
            ? "polaris-logbook-no-history-stellive"
            : "polaris-logbook-no-history"}
        ></div>
      `;
    } else {
      content = html`
        <div class="polaris-list">
          ${this.historyItems.map(item => {
            const isChzzk = item.url.includes("chzzk.naver.com");
            const platformLabel = isChzzk ? "CHZZK" : "YouTube";
            const platformClass = isChzzk
              ? "polaris-tag--chzzk"
              : "polaris-tag--youtube";
            return html`
              <button
                type="button"
                class="polaris-card"
                title=${item.url}
                @click=${() => this.openUrl(item.url)}
              >
                <span class="polaris-card-body">
                  <span class="polaris-card-top">
                    <span class="polaris-card-name">${item.title}</span>
                    <span class="polaris-card-meta">
                      ${formatTimestamp(item.visitedAt)}
                    </span>
                  </span>
                  <span class="polaris-card-footer">
                    <span class="polaris-tag ${platformClass}"
                      >${platformLabel}</span
                    >
                    ${item.authorName
                      ? html`<span class="polaris-card-sub"
                          >${item.authorName}</span
                        >`
                      : nothing}
                  </span>
                </span>
              </button>
            `;
          })}
        </div>
      `;
    }

    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-logbook-section-history"
          ></h5>
          <div class="polaris-segmented" role="group">
            <button
              type="button"
              class="polaris-segmented-btn"
              aria-pressed=${String(this.historyMode === "stellive")}
              data-l10n-id="polaris-logbook-history-mode-stellive"
              @click=${() => this.setHistoryMode("stellive")}
            ></button>
            <button
              type="button"
              class="polaris-segmented-btn"
              aria-pressed=${String(this.historyMode === "all")}
              data-l10n-id="polaris-logbook-history-mode-all"
              @click=${() => this.setHistoryMode("all")}
            ></button>
          </div>
        </div>
        ${content}
      </section>
    `;
  }

  render() {
    const showAlerts = this.activeTab === "all" || this.activeTab === "alerts";
    const showHistory =
      this.activeTab === "all" || this.activeTab === "history";

    return html`
      <link
        rel="stylesheet"
        href="chrome://browser/content/sidebar/polaris-sidebar.css"
      />
      <div class="polaris-panel">
        <div class="polaris-panel-header">
          <div class="polaris-panel-title-wrap">
            <span class="polaris-panel-icon">
              <img
                src="chrome://browser/content/sidebar/polaris-logbook.svg"
                alt=""
              />
            </span>
            <h2
              class="polaris-panel-title"
              data-l10n-id="polaris-logbook-title"
            ></h2>
          </div>
          <moz-button
            iconsrc="chrome://global/skin/icons/close.svg"
            data-l10n-id="sidebar-panel-header-close-button"
            size="default"
            type="icon ghost"
            @click=${() => this.topWindow?.SidebarController?.hide()}
          ></moz-button>
        </div>
        <div class="polaris-tabs" role="tablist">
          ${[
            { id: "all", l10nId: "polaris-logbook-tab-all" },
            { id: "alerts", l10nId: "polaris-logbook-tab-alerts" },
            { id: "history", l10nId: "polaris-logbook-tab-history" },
          ].map(
            tab => html`
              <button
                type="button"
                role="tab"
                class="polaris-tab"
                aria-selected=${String(this.activeTab === tab.id)}
                data-l10n-id=${tab.l10nId}
                @click=${() => {
                  this.activeTab = tab.id;
                }}
              ></button>
            `
          )}
        </div>
        <div class="polaris-scroll">
          ${showAlerts ? this.renderAlertsSection() : nothing}
          ${showHistory ? this.renderHistorySection() : nothing}
        </div>
      </div>
    `;
  }
}

customElements.define("sidebar-logbook", SidebarLogbook);
