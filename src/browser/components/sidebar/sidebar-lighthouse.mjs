/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { MozLitElement } from "chrome://global/content/lit-utils.mjs";
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";
// eslint-disable-next-line import/no-unassigned-import
import "chrome://browser/content/sidebar/sidebar-panel-header.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  PolarisAstrolabe: "resource:///modules/PolarisAstrolabe.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
});

const PREF_BOOKMARKS = "polaris.lighthouse.bookmarks";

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

const OFFICIAL_LINKS = [
  {
    l10nId: "polaris-lighthouse-official-youtube",
    url: "https://www.youtube.com/@stellive_official",
  },
  {
    l10nId: "polaris-lighthouse-official-cafe",
    url: "https://cafe.naver.com/tteokbokk1",
  },
  {
    l10nId: "polaris-lighthouse-official-x",
    url: "https://x.com/StelLive_kr",
  },
  {
    l10nId: "polaris-lighthouse-official-chzzk",
    url: "https://chzzk.naver.com/search?query=%EC%8A%A4%ED%85%94%EB%9D%BC%EC%9D%B4%EB%B8%8C",
  },
];

function formatScheduleTime(isoString) {
  if (!isoString) {
    return "";
  }
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function getElapsedParts(openDate) {
  if (!openDate) {
    return null;
  }
  let normalized = String(openDate).trim();
  // Chzzk openDate is "YYYY-MM-DD HH:mm:ss" in KST (+09:00).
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

export class SidebarLighthouse extends MozLitElement {
  static properties = {
    activeTab: { type: String },
    snapshot: { type: Object },
    bookmarks: { type: Array },
    refreshing: { type: Boolean },
    showAddForm: { type: Boolean },
    draftTitle: { type: String },
    draftUrl: { type: String },
  };

  constructor() {
    super();
    this.activeTab = "all";
    this.snapshot = { channels: [], schedules: [], logbook: [] };
    this.bookmarks = [];
    this.refreshing = false;
    this.showAddForm = false;
    this.draftTitle = "";
    this.draftUrl = "";

    this._onSonarUpdate = snapshot => {
      this.snapshot = snapshot;
    };
    this._prefObserver = {
      observe: () => {
        this._loadBookmarks();
      },
    };
  }

  get topWindow() {
    return window.browsingContext.embedderWindowGlobal.browsingContext.window;
  }

  connectedCallback() {
    super.connectedCallback();
    lazy.PolarisSonar.init();
    this.snapshot = lazy.PolarisSonar.getSnapshot();
    lazy.PolarisSonar.addListener(this._onSonarUpdate);
    this._loadBookmarks();
    Services.prefs.addObserver(PREF_BOOKMARKS, this._prefObserver);
    this._elapsedTimer = setInterval(() => {
      this.requestUpdate();
    }, 30000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._elapsedTimer) {
      clearInterval(this._elapsedTimer);
      this._elapsedTimer = null;
    }
    lazy.PolarisSonar.removeListener(this._onSonarUpdate);
    try {
      Services.prefs.removeObserver(PREF_BOOKMARKS, this._prefObserver);
    } catch {}
  }

  _loadBookmarks() {
    try {
      const raw = Services.prefs.getStringPref(PREF_BOOKMARKS, "[]");
      const parsed = JSON.parse(raw);
      this.bookmarks = Array.isArray(parsed) ? parsed : [];
    } catch {
      this.bookmarks = [];
    }
  }

  _saveBookmarks(list) {
    this.bookmarks = list;
    Services.prefs.setStringPref(PREF_BOOKMARKS, JSON.stringify(list));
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

  async handleRefresh() {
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

  handleAddCurrentTab() {
    const win = this.topWindow;
    const browser = win?.gBrowser?.selectedBrowser;
    const spec = browser?.currentURI?.spec || "";
    if (!spec || (!spec.startsWith("http://") && !spec.startsWith("https://"))) {
      this.showAddForm = true;
      return;
    }
    const title =
      win.gBrowser.selectedTab?.label?.trim() ||
      browser.contentTitle?.trim() ||
      spec;
    const next = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        url: spec,
      },
      ...this.bookmarks.filter(b => b.url !== spec),
    ];
    this._saveBookmarks(next);
  }

  handleSaveDraft(e) {
    e.preventDefault();
    let url = this.draftUrl.trim();
    if (!url) {
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    const title = this.draftTitle.trim() || url;
    const next = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        url,
      },
      ...this.bookmarks,
    ];
    this._saveBookmarks(next);
    this.draftTitle = "";
    this.draftUrl = "";
    this.showAddForm = false;
  }

  handleRemoveBookmark(id) {
    this._saveBookmarks(this.bookmarks.filter(b => b.id !== id));
  }

  #openAstrolabe(liveChannels) {
    const win = window.browsingContext?.topChromeWindow || window.top;
    const entries = liveChannels.map(ch => ({
      url: ch.live?.liveUrl || `https://chzzk.naver.com/live/${ch.channelId}`,
      channelKey: ch.key,
      channelName: ch.name,
      title: ch.live?.liveTitle || ch.name,
      color: getMemberColor(ch),
    }));
    lazy.PolarisAstrolabe.openMultiview(win, entries);
  }

  #openSplitView(liveChannels) {
    const win = window.browsingContext?.topChromeWindow || window.top;
    const entries = liveChannels.slice(0, 2).map(ch => ({
      url: ch.live?.liveUrl || `https://chzzk.naver.com/live/${ch.channelId}`,
      channelKey: ch.key,
      channelName: ch.name,
      title: ch.live?.liveTitle || ch.name,
      color: getMemberColor(ch),
    }));
    lazy.PolarisAstrolabe.openSplitView(win, entries);
  }

  renderLiveSection(liveChannels) {
    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-lighthouse-section-live"
          ></h5>
          <div class="polaris-section-actions">
            <span
              class="polaris-badge ${liveChannels.length
                ? "polaris-badge--live"
                : ""}"
            >
              ${liveChannels.length
                ? html`<span class="polaris-dot polaris-dot--live"></span>`
                : nothing}
              <span
                data-l10n-id="polaris-lighthouse-live-count"
                data-l10n-args=${JSON.stringify({ count: liveChannels.length })}
              ></span>
            </span>
            ${liveChannels.length >= 2
              ? html`
                  <moz-button
                    iconsrc="chrome://browser/content/sidebar/polaris-astrolabe.svg"
                    data-l10n-id="polaris-lighthouse-open-astrolabe"
                    size="small"
                    type="icon ghost"
                    @click=${() => this.#openAstrolabe(liveChannels)}
                  ></moz-button>
                `
              : nothing}
            ${liveChannels.length === 2
              ? html`
                  <moz-button
                    iconsrc="chrome://browser/skin/sidebars.svg"
                    data-l10n-id="polaris-lighthouse-open-splitview"
                    size="small"
                    type="icon ghost"
                    @click=${() => this.#openSplitView(liveChannels)}
                  ></moz-button>
                `
              : nothing}
            <moz-button
              iconsrc="chrome://global/skin/icons/reload.svg"
              data-l10n-id="polaris-lighthouse-refresh"
              size="small"
              type="icon ghost"
              ?disabled=${this.refreshing}
              @click=${() => this.handleRefresh()}
            ></moz-button>
          </div>
        </div>
        ${liveChannels.length
          ? html`
              <div class="polaris-list">
                ${liveChannels.map(ch => {
                  const color = getMemberColor(ch);
                  const initial = (ch.name || "?").slice(0, 1);
                  const elapsed = getElapsedParts(ch.live.openDate);
                  return html`
                    <button
                      type="button"
                      class="polaris-card"
                      style="--accent-color: ${color}"
                      @click=${() => this.openUrl(ch.live.liveUrl)}
                    >
                      <span class="polaris-accent"></span>
                      <span class="polaris-avatar-wrap">
                        ${ch.live.imageUrl
                          ? html`<img
                              class="polaris-avatar"
                              src=${ch.live.imageUrl}
                              alt=""
                            />`
                          : html`<span class="polaris-avatar-fallback"
                              >${initial}</span
                            >`}
                      </span>
                      <span class="polaris-card-body">
                        <span class="polaris-card-top">
                          <span class="polaris-card-name">${ch.name}</span>
                        </span>
                        <span
                          class="polaris-card-title"
                          title=${ch.live.title || ch.name}
                          >${ch.live.title || ch.name}</span
                        >
                        <span class="polaris-card-footer">
                          ${ch.live.category
                            ? html`<span class="polaris-tag"
                                >${ch.live.category}</span
                              >`
                            : nothing}
                          <span class="polaris-card-stats">
                            <span
                              class="polaris-card-meta"
                              data-l10n-id="polaris-lighthouse-viewers"
                              data-l10n-args=${JSON.stringify({
                                count: ch.live.viewerCount ?? 0,
                              })}
                            ></span>
                            ${elapsed
                              ? html`<span
                                  class="polaris-card-meta"
                                  data-l10n-id=${elapsed.hours > 0
                                    ? "polaris-lighthouse-elapsed-hm"
                                    : "polaris-lighthouse-elapsed-m"}
                                  data-l10n-args=${JSON.stringify(elapsed)}
                                ></span>`
                              : nothing}
                          </span>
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
                data-l10n-id="polaris-lighthouse-no-live"
              ></div>
            `}
      </section>
    `;
  }

  renderScheduleSection(schedules) {
    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-lighthouse-section-schedule"
          ></h5>
        </div>
        ${schedules.length
          ? html`
              <div class="polaris-list">
                ${schedules.slice(0, 12).map(item => {
                  const memberName =
                    item.stellar?.nameKor || item.stellarName || "";
                  const matchedChannel = (this.snapshot?.channels || []).find(
                    ch => ch.name === memberName
                  );
                  const color =
                    normalizeHexColor(item.stellar?.personalColor) ||
                    (matchedChannel ? getMemberColor(matchedChannel) : "#867DDA");
                  const time = formatScheduleTime(item.startDateTime);
                  const url = item.url || item.liveUrl || "";
                  return html`
                    <button
                      type="button"
                      class="polaris-card"
                      style="--accent-color: ${color}"
                      ?disabled=${!url}
                      @click=${() => this.openUrl(url)}
                    >
                      <span class="polaris-accent"></span>
                      <span class="polaris-card-body">
                        <span class="polaris-card-top">
                          <span class="polaris-card-name">${memberName}</span>
                          <span class="polaris-card-meta">${time}</span>
                        </span>
                        <span
                          class="polaris-card-title polaris-card-title--full"
                          >${item.title || ""}</span
                        >
                      </span>
                    </button>
                  `;
                })}
              </div>
            `
          : html`
              <div
                class="polaris-empty"
                data-l10n-id="polaris-lighthouse-no-schedule"
              ></div>
            `}
      </section>
    `;
  }

  renderOfficialSection() {
    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-lighthouse-section-official"
          ></h5>
        </div>
        <div class="polaris-chip-grid">
          ${OFFICIAL_LINKS.map(
            link => html`
              <button
                type="button"
                class="polaris-chip"
                data-l10n-id=${link.l10nId}
                @click=${() => this.openUrl(link.url)}
              ></button>
            `
          )}
        </div>
      </section>
    `;
  }

  renderBookmarksSection() {
    return html`
      <section class="polaris-section">
        <div class="polaris-section-header">
          <h5
            class="polaris-section-title"
            data-l10n-id="polaris-lighthouse-section-bookmarks"
          ></h5>
        </div>
        <div class="polaris-toolbar-row">
          <button
            type="button"
            class="polaris-btn"
            data-l10n-id="polaris-lighthouse-add-current"
            @click=${() => this.handleAddCurrentTab()}
          ></button>
          <button
            type="button"
            class="polaris-btn"
            data-l10n-id="polaris-lighthouse-add-custom"
            @click=${() => {
              this.showAddForm = !this.showAddForm;
            }}
          ></button>
        </div>
        ${this.showAddForm
          ? html`
              <form
                class="polaris-form"
                @submit=${e => this.handleSaveDraft(e)}
              >
                <input
                  class="polaris-input"
                  type="text"
                  data-l10n-id="polaris-lighthouse-bookmark-title-placeholder"
                  data-l10n-attrs="placeholder"
                  .value=${this.draftTitle}
                  @input=${e => {
                    this.draftTitle = e.target.value;
                  }}
                />
                <input
                  class="polaris-input"
                  type="url"
                  required
                  data-l10n-id="polaris-lighthouse-bookmark-url-placeholder"
                  data-l10n-attrs="placeholder"
                  .value=${this.draftUrl}
                  @input=${e => {
                    this.draftUrl = e.target.value;
                  }}
                />
                <div class="polaris-toolbar-row">
                  <button
                    type="submit"
                    class="polaris-btn polaris-btn--primary"
                    data-l10n-id="polaris-lighthouse-bookmark-save"
                  ></button>
                  <button
                    type="button"
                    class="polaris-btn"
                    data-l10n-id="polaris-lighthouse-bookmark-cancel"
                    @click=${() => {
                      this.showAddForm = false;
                    }}
                  ></button>
                </div>
              </form>
            `
          : nothing}
        ${this.bookmarks.length
          ? html`
              <div class="polaris-list">
                ${this.bookmarks.map(
                  bm => html`
                    <div class="polaris-bookmark-row">
                      <button
                        type="button"
                        class="polaris-bookmark-link"
                        title=${bm.url}
                        @click=${() => this.openUrl(bm.url)}
                      >
                        <span class="polaris-card-title">${bm.title}</span>
                        <span class="polaris-card-sub">${bm.url}</span>
                      </button>
                      <moz-button
                        iconsrc="chrome://global/skin/icons/close.svg"
                        data-l10n-id="polaris-lighthouse-remove-bookmark"
                        size="small"
                        type="icon ghost"
                        @click=${() => this.handleRemoveBookmark(bm.id)}
                      ></moz-button>
                    </div>
                  `
                )}
              </div>
            `
          : html`
              <div
                class="polaris-empty"
                data-l10n-id="polaris-lighthouse-no-bookmarks"
              ></div>
            `}
      </section>
    `;
  }

  render() {
    const channels = this.snapshot?.channels || [];
    const liveChannels = channels.filter(ch => ch.live?.isLive);
    const schedules = this.snapshot?.schedules || [];
    const showLive = this.activeTab === "all" || this.activeTab === "live";
    const showSchedule =
      this.activeTab === "all" || this.activeTab === "schedule";
    const showLinks = this.activeTab === "all" || this.activeTab === "links";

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
                src="chrome://browser/content/sidebar/polaris-lighthouse.svg"
                alt=""
              />
            </span>
            <h2
              class="polaris-panel-title"
              data-l10n-id="polaris-lighthouse-title"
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
            { id: "all", l10nId: "polaris-lighthouse-tab-all" },
            { id: "live", l10nId: "polaris-lighthouse-tab-live" },
            { id: "schedule", l10nId: "polaris-lighthouse-tab-schedule" },
            { id: "links", l10nId: "polaris-lighthouse-tab-links" },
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
          ${showLive ? this.renderLiveSection(liveChannels) : nothing}
          ${showSchedule ? this.renderScheduleSection(schedules) : nothing}
          ${showLinks
            ? html`${this.renderOfficialSection()}
              ${this.renderBookmarksSection()}`
            : nothing}
        </div>
      </div>
    `;
  }
}

customElements.define("sidebar-lighthouse", SidebarLighthouse);
