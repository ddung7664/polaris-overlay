/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { MozLitElement } from "chrome://global/content/lit-utils.mjs";
import { html, nothing } from "chrome://global/content/vendor/lit.all.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  ContextualIdentityService:
    "resource://gre/modules/ContextualIdentityService.sys.mjs",
});

const CONTAINER_COLORS = [
  { id: "blue", label: "Blue", hex: "#37adff" },
  { id: "turquoise", label: "Turquoise", hex: "#00c79a" },
  { id: "green", label: "Green", hex: "#51cd00" },
  { id: "yellow", label: "Yellow", hex: "#ffcb00" },
  { id: "orange", label: "Orange", hex: "#ff9f00" },
  { id: "red", label: "Red", hex: "#ff613d" },
  { id: "pink", label: "Pink", hex: "#ff4bda" },
  { id: "purple", label: "Purple", hex: "#af51f5" },
];

const CONTAINER_ICONS = [
  "circle",
  "fingerprint",
  "briefcase",
  "cart",
  "dollar",
  "chill",
  "pet",
  "vacation",
  "gift",
  "tree",
];

const QUICK_PRESETS = [
  { name: "치지직 부계정", icon: "circle", color: "turquoise" },
  { name: "YouTube 부계정", icon: "chill", color: "red" },
  { name: "X (트위터) 부계정", icon: "pet", color: "blue" },
  { name: "작업 · 개발", icon: "briefcase", color: "purple" },
];

function getColorHex(colorId) {
  return CONTAINER_COLORS.find(c => c.id === colorId)?.hex || "#867dda";
}

function getIconUrl(iconId) {
  const safe = CONTAINER_ICONS.includes(iconId) ? iconId : "circle";
  return `resource://usercontext-content/${safe}.svg`;
}

export class SidebarCabin extends MozLitElement {
  static properties = {
    identities: { type: Array },
    tabsByContext: { type: Object },
    activeTab: { type: Object },
    expandedId: { type: Number },
    showCreateForm: { type: Boolean },
    editingId: { type: Number },
    formName: { type: String },
    formColor: { type: String },
    formIcon: { type: String },
  };

  constructor() {
    super();
    this.identities = [];
    this.tabsByContext = {};
    this.activeTab = null;
    this.expandedId = null;
    this.showCreateForm = false;
    this.editingId = null;
    this.formName = "";
    this.formColor = "blue";
    this.formIcon = "circle";

    this._identityObserver = null;
    this._tabListeners = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#refresh();

    this._identityObserver = {
      observe: () => this.#refresh(),
    };
    Services.obs.addObserver(
      this._identityObserver,
      "contextual-identity-updated"
    );

    const win = this.#getBrowserWindow();
    if (win?.gBrowser) {
      const onTabEvent = () => this.#refreshTabs();
      win.gBrowser.tabContainer.addEventListener("TabOpen", onTabEvent);
      win.gBrowser.tabContainer.addEventListener("TabClose", onTabEvent);
      win.gBrowser.tabContainer.addEventListener("TabSelect", onTabEvent);
      win.gBrowser.tabContainer.addEventListener("TabAttrModified", onTabEvent);
      this._tabListeners = { win, onTabEvent };
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._identityObserver) {
      try {
        Services.obs.removeObserver(
          this._identityObserver,
          "contextual-identity-updated"
        );
      } catch {}
      this._identityObserver = null;
    }
    if (this._tabListeners) {
      const { win, onTabEvent } = this._tabListeners;
      if (win?.gBrowser?.tabContainer) {
        win.gBrowser.tabContainer.removeEventListener("TabOpen", onTabEvent);
        win.gBrowser.tabContainer.removeEventListener("TabClose", onTabEvent);
        win.gBrowser.tabContainer.removeEventListener("TabSelect", onTabEvent);
        win.gBrowser.tabContainer.removeEventListener(
          "TabAttrModified",
          onTabEvent
        );
      }
      this._tabListeners = null;
    }
  }

  #getBrowserWindow() {
    return (
      window.browsingContext?.embedderWindowGlobal?.browsingContext?.window ||
      window.browsingContext?.topChromeWindow ||
      Services.wm.getMostRecentWindow("navigator:browser")
    );
  }

  #refresh() {
    try {
      const list = lazy.ContextualIdentityService.getPublicIdentities();
      this.identities = list.map(id => ({
        userContextId: id.userContextId,
        name:
          lazy.ContextualIdentityService.getUserContextLabel(
            id.userContextId
          ) || id.name,
        icon: id.icon || "circle",
        color: id.color || "blue",
      }));
    } catch {
      this.identities = [];
    }
    this.#refreshTabs();
  }

  #refreshTabs() {
    const win = this.#getBrowserWindow();
    const map = {};
    let activeInfo = null;

    if (win?.gBrowser) {
      const selected = win.gBrowser.selectedTab;
      for (const tab of win.gBrowser.tabs) {
        const ctxId = tab.userContextId || 0;
        const url = tab.linkedBrowser?.currentURI?.spec || "";
        const entry = {
          tab,
          title: tab.label || url || "새 탭",
          url,
          selected: tab === selected,
        };
        if (!map[ctxId]) {
          map[ctxId] = [];
        }
        map[ctxId].push(entry);
        if (tab === selected) {
          activeInfo = { userContextId: ctxId, url, title: entry.title };
        }
      }
    }

    this.tabsByContext = map;
    this.activeTab = activeInfo;
  }

  #openInCabin(userContextId, url = "about:newtab") {
    const win = this.#getBrowserWindow();
    if (!win) {
      return;
    }
    if (typeof win.openTrustedLinkIn === "function") {
      win.openTrustedLinkIn(url, "tab", { userContextId });
    } else if (win.gBrowser?.addTrustedTab) {
      const newTab = win.gBrowser.addTrustedTab(url, { userContextId });
      win.gBrowser.selectedTab = newTab;
    }
    this.#refreshTabs();
  }

  #reopenCurrentTabInCabin(userContextId) {
    const url = this.activeTab?.url || "";
    if (!url || !/^https?:\/\//i.test(url)) {
      this.#openInCabin(userContextId, "about:newtab");
      return;
    }
    this.#openInCabin(userContextId, url);
  }

  #focusTab(tab) {
    const win = this.#getBrowserWindow();
    if (win?.gBrowser && tab && !tab.closing) {
      win.gBrowser.selectedTab = tab;
      win.focus();
      this.#refreshTabs();
    }
  }

  #closeCabinTabs(userContextId) {
    const win = this.#getBrowserWindow();
    if (!win?.gBrowser) {
      return;
    }
    const entries = this.tabsByContext[userContextId] || [];
    for (const entry of entries) {
      if (entry.tab && !entry.tab.closing) {
        win.gBrowser.removeTab(entry.tab);
      }
    }
    this.#refreshTabs();
  }

  #addPreset(preset) {
    const exists = this.identities.find(
      id => id.name.toLowerCase() === preset.name.toLowerCase()
    );
    if (exists) {
      this.#openInCabin(exists.userContextId);
      return;
    }
    const created = lazy.ContextualIdentityService.create(
      preset.name,
      preset.icon,
      preset.color
    );
    this.#refresh();
    if (created?.userContextId) {
      this.#openInCabin(created.userContextId);
    }
  }

  #startCreate() {
    this.editingId = null;
    this.formName = "";
    this.formColor = "blue";
    this.formIcon = "circle";
    this.showCreateForm = true;
  }

  #startEdit(cabin) {
    this.editingId = cabin.userContextId;
    this.formName = cabin.name;
    this.formColor = cabin.color || "blue";
    this.formIcon = cabin.icon || "circle";
    this.showCreateForm = true;
  }

  #cancelForm() {
    this.showCreateForm = false;
    this.editingId = null;
  }

  #saveForm(e) {
    e.preventDefault();
    const name = this.formName.trim();
    if (!name) {
      return;
    }
    if (this.editingId !== null) {
      lazy.ContextualIdentityService.update(
        this.editingId,
        name,
        this.formIcon,
        this.formColor
      );
    } else {
      lazy.ContextualIdentityService.create(
        name,
        this.formIcon,
        this.formColor
      );
    }
    this.showCreateForm = false;
    this.editingId = null;
    this.#refresh();
  }

  #deleteCabin(cabin) {
    this.#closeCabinTabs(cabin.userContextId);
    lazy.ContextualIdentityService.remove(cabin.userContextId);
    if (this.expandedId === cabin.userContextId) {
      this.expandedId = null;
    }
    this.#refresh();
  }

  #toggleExpand(userContextId) {
    this.expandedId =
      this.expandedId === userContextId ? null : userContextId;
  }

  render() {
    const win = this.#getBrowserWindow();
    const canReopenCurrent =
      this.activeTab?.url && /^https?:\/\//i.test(this.activeTab.url);

    return html`
      <link
        rel="stylesheet"
        href="chrome://browser/content/sidebar/polaris-sidebar.css"
      />
      <style>
        .cabin-desc {
          margin: 0;
          font-size: 11.5px;
          line-height: 1.48;
          color: light-dark(rgba(15, 23, 42, 0.65), rgba(226, 232, 240, 0.68));
        }
        .cabin-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .cabin-section-label {
          font-size: 11.5px;
          font-weight: 600;
          color: light-dark(rgba(15, 23, 42, 0.6), rgba(226, 232, 240, 0.65));
        }
        .cabin-new-btn {
          border: 1px solid color-mix(in srgb, #6366f1 35%, transparent);
          background: color-mix(in srgb, #6366f1 14%, transparent);
          color: light-dark(#4f46e5, #c7d2fe);
          border-radius: 999px;
          padding: 4px 11px;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          transition: background 120ms ease, transform 120ms ease;
        }
        .cabin-new-btn:hover {
          background: color-mix(in srgb, #6366f1 24%, transparent);
        }
        .cabin-form {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 12px;
          border-radius: 12px;
          background: light-dark(
            rgba(15, 23, 42, 0.035),
            rgba(255, 255, 255, 0.05)
          );
          border: 1px solid
            light-dark(rgba(15, 23, 42, 0.1), rgba(255, 255, 255, 0.12));
        }
        .cabin-input {
          width: 100%;
          box-sizing: border-box;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid
            light-dark(rgba(15, 23, 42, 0.14), rgba(255, 255, 255, 0.14));
          background: light-dark(#ffffff, rgba(0, 0, 0, 0.25));
          color: inherit;
          font-size: 12.5px;
          outline: none;
        }
        .cabin-input:focus {
          border-color: #6366f1;
        }
        .swatch-row {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }
        .swatch-btn {
          width: 18px;
          height: 18px;
          border-radius: 999px;
          border: 2px solid transparent;
          cursor: pointer;
          padding: 0;
          transition: transform 120ms ease;
        }
        .swatch-btn.selected {
          border-color: light-dark(#0f172a, #ffffff);
          transform: scale(1.15);
        }
        .icon-btn {
          width: 26px;
          height: 26px;
          border-radius: 7px;
          border: 1px solid transparent;
          background: light-dark(
            rgba(15, 23, 42, 0.05),
            rgba(255, 255, 255, 0.06)
          );
          color: inherit;
          cursor: pointer;
          font-size: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .icon-btn.selected {
          background: color-mix(in srgb, #6366f1 22%, transparent);
          border-color: color-mix(in srgb, #6366f1 55%, transparent);
        }
        .cabin-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .cabin-card {
          position: relative;
          border-radius: 12px;
          padding: 10px 11px;
          background: light-dark(
            rgba(15, 23, 42, 0.025),
            rgba(255, 255, 255, 0.04)
          );
          border: 1px solid
            light-dark(rgba(15, 23, 42, 0.08), rgba(255, 255, 255, 0.08));
          display: flex;
          flex-direction: column;
          gap: 8px;
          transition: border-color 140ms ease, background 140ms ease;
        }
        .cabin-card:hover {
          background: light-dark(
            rgba(15, 23, 42, 0.04),
            rgba(255, 255, 255, 0.065)
          );
          border-color: color-mix(in srgb, var(--cabin-color) 48%, transparent);
        }
        .cabin-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .cabin-identity {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          flex: 1;
          cursor: pointer;
        }
        .cabin-avatar {
          width: 28px;
          height: 28px;
          border-radius: 9px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          color: var(--cabin-color);
          background: color-mix(in srgb, var(--cabin-color) 16%, transparent);
          border: 1px solid
            color-mix(in srgb, var(--cabin-color) 30%, transparent);
        }
        .cabin-svg-icon {
          width: 14px;
          height: 14px;
          -moz-context-properties: fill;
          fill: currentColor;
        }
        .cabin-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .cabin-name {
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cabin-sub {
          font-size: 10.5px;
          color: light-dark(rgba(15, 23, 42, 0.55), rgba(226, 232, 240, 0.55));
        }
        .cabin-head-actions {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
        }
        .cabin-open-pill {
          border: none;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          color: var(--cabin-color);
          background: color-mix(in srgb, var(--cabin-color) 15%, transparent);
          transition: background 120ms ease;
        }
        .cabin-open-pill:hover {
          background: color-mix(in srgb, var(--cabin-color) 28%, transparent);
        }
        .cabin-ghost-icon {
          border: none;
          background: transparent;
          color: light-dark(rgba(15, 23, 42, 0.45), rgba(226, 232, 240, 0.48));
          width: 22px;
          height: 22px;
          border-radius: 6px;
          cursor: pointer;
          font-size: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          opacity: 0.4;
          transition: opacity 120ms ease, background 120ms ease, color 120ms ease;
        }
        .cabin-card:hover .cabin-ghost-icon {
          opacity: 1;
        }
        .cabin-ghost-icon:hover {
          background: light-dark(
            rgba(15, 23, 42, 0.08),
            rgba(255, 255, 255, 0.1)
          );
          color: inherit;
        }
        .cabin-ghost-icon.danger:hover {
          color: #ef4444;
          background: color-mix(in srgb, #ef4444 14%, transparent);
        }
        .cabin-sub-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          padding-top: 2px;
        }
        .cabin-link-btn {
          border: none;
          background: light-dark(
            rgba(15, 23, 42, 0.045),
            rgba(255, 255, 255, 0.06)
          );
          color: light-dark(rgba(15, 23, 42, 0.72), rgba(226, 232, 240, 0.78));
          border-radius: 6px;
          padding: 3px 8px;
          font-size: 11px;
          cursor: pointer;
        }
        .cabin-link-btn:hover {
          background: light-dark(
            rgba(15, 23, 42, 0.09),
            rgba(255, 255, 255, 0.12)
          );
        }
        .tab-list {
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding-top: 6px;
          border-top: 1px solid
            light-dark(rgba(15, 23, 42, 0.07), rgba(255, 255, 255, 0.08));
        }
        .tab-item {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 5px 8px;
          border-radius: 7px;
          font-size: 11.5px;
          cursor: pointer;
          background: transparent;
          border: none;
          color: inherit;
          text-align: left;
          width: 100%;
        }
        .tab-item:hover {
          background: light-dark(
            rgba(15, 23, 42, 0.05),
            rgba(255, 255, 255, 0.07)
          );
        }
        .tab-item.active {
          background: color-mix(in srgb, var(--cabin-color) 14%, transparent);
          font-weight: 600;
        }
        .tab-item-title {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .presets-box {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 10px 11px;
          border-radius: 12px;
          background: light-dark(
            rgba(15, 23, 42, 0.02),
            rgba(255, 255, 255, 0.03)
          );
          border: 1px dashed
            light-dark(rgba(15, 23, 42, 0.14), rgba(255, 255, 255, 0.14));
        }
        .presets-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .preset-chip {
          border: 1px solid
            light-dark(rgba(15, 23, 42, 0.1), rgba(255, 255, 255, 0.1));
          background: light-dark(#ffffff, rgba(255, 255, 255, 0.04));
          color: inherit;
          border-radius: 999px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: border-color 120ms ease, background 120ms ease;
        }
        .preset-chip:hover {
          border-color: color-mix(in srgb, var(--preset-color) 55%, transparent);
          background: color-mix(in srgb, var(--preset-color) 12%, transparent);
        }
        .dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          flex-shrink: 0;
        }
      </style>

      <div class="polaris-panel">
        <div class="polaris-panel-header">
          <div class="polaris-panel-title-wrap">
            <span class="polaris-panel-icon">
              <img
                src="chrome://browser/content/sidebar/polaris-cabin.svg"
                alt=""
              />
            </span>
            <h2
              class="polaris-panel-title"
              data-l10n-id="polaris-cabin-title"
            ></h2>
          </div>
          <moz-button
            iconsrc="chrome://global/skin/icons/close.svg"
            data-l10n-id="sidebar-panel-header-close-button"
            size="default"
            type="icon ghost"
            @click=${() => win?.SidebarController?.hide()}
          ></moz-button>
        </div>

        <div class="polaris-scroll">
          <p class="cabin-desc" data-l10n-id="polaris-cabin-intro"></p>

          <div class="cabin-toolbar">
            <span class="cabin-section-label">
              활성 선실 ${this.identities.length}개
            </span>
            <button
              type="button"
              class="cabin-new-btn"
              @click=${this.#startCreate}
            >
              + 새 선실
            </button>
          </div>

          ${this.showCreateForm
            ? html`
                <form class="cabin-form" @submit=${this.#saveForm}>
                  <span class="cabin-section-label">
                    ${this.editingId !== null
                      ? "선실 이름 · 색상 변경"
                      : "새 선실 만들기"}
                  </span>
                  <input
                    class="cabin-input"
                    type="text"
                    placeholder="예: 치지직 부계정, 작업 공간"
                    .value=${this.formName}
                    @input=${e => (this.formName = e.target.value)}
                    required
                  />
                  <div class="swatch-row">
                    ${CONTAINER_COLORS.map(
                      c => html`
                        <button
                          type="button"
                          class="swatch-btn ${this.formColor === c.id
                            ? "selected"
                            : ""}"
                          style="background:${c.hex}"
                          title=${c.label}
                          @click=${() => (this.formColor = c.id)}
                        ></button>
                      `
                    )}
                  </div>
                  <div class="swatch-row">
                    ${CONTAINER_ICONS.map(
                      ic => html`
                        <button
                          type="button"
                          class="icon-btn ${this.formIcon === ic
                            ? "selected"
                            : ""}"
                          @click=${() => (this.formIcon = ic)}
                        >
                          <img
                            class="cabin-svg-icon"
                            src=${getIconUrl(ic)}
                            alt=""
                          />
                        </button>
                      `
                    )}
                  </div>
                  <div
                    style="display:flex; gap:6px; justify-content:flex-end;"
                  >
                    <button
                      type="button"
                      class="cabin-link-btn"
                      @click=${this.#cancelForm}
                    >
                      취소
                    </button>
                    <button type="submit" class="cabin-new-btn">저장</button>
                  </div>
                </form>
              `
            : nothing}

          <div class="cabin-list">
            ${this.identities.map(cabin => {
              const hex = getColorHex(cabin.color);
              const tabs = this.tabsByContext[cabin.userContextId] || [];
              const isExpanded = this.expandedId === cabin.userContextId;
              return html`
                <div class="cabin-card" style="--cabin-color: ${hex}">
                  <div class="cabin-card-top">
                    <div
                      class="cabin-identity"
                      @click=${() =>
                        tabs.length > 0
                          ? this.#toggleExpand(cabin.userContextId)
                          : this.#openInCabin(cabin.userContextId)}
                    >
                      <span class="cabin-avatar">
                        <img
                          class="cabin-svg-icon"
                          src=${getIconUrl(cabin.icon)}
                          alt=""
                        />
                      </span>
                      <div class="cabin-meta">
                        <span class="cabin-name">${cabin.name}</span>
                        <span class="cabin-sub">
                          ${tabs.length > 0
                            ? `${tabs.length}개 탭 열림`
                            : "열린 탭 없음"}
                        </span>
                      </div>
                    </div>

                    <div class="cabin-head-actions">
                      <button
                        type="button"
                        class="cabin-open-pill"
                        @click=${() => this.#openInCabin(cabin.userContextId)}
                      >
                        + 새 탭
                      </button>
                      <button
                        type="button"
                        class="cabin-ghost-icon"
                        title="선실 편집"
                        @click=${() => this.#startEdit(cabin)}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        class="cabin-ghost-icon danger"
                        title="선실 삭제"
                        @click=${() => this.#deleteCabin(cabin)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  ${canReopenCurrent || tabs.length > 0
                    ? html`
                        <div class="cabin-sub-actions">
                          ${canReopenCurrent
                            ? html`
                                <button
                                  type="button"
                                  class="cabin-link-btn"
                                  @click=${() =>
                                    this.#reopenCurrentTabInCabin(
                                      cabin.userContextId
                                    )}
                                >
                                  현재 페이지 열기
                                </button>
                              `
                            : nothing}
                          ${tabs.length > 0
                            ? html`
                                <button
                                  type="button"
                                  class="cabin-link-btn"
                                  @click=${() =>
                                    this.#toggleExpand(cabin.userContextId)}
                                >
                                  ${isExpanded ? "탭 숨기기" : `탭 보기 (${tabs.length})`}
                                </button>
                                <button
                                  type="button"
                                  class="cabin-link-btn"
                                  @click=${() =>
                                    this.#closeCabinTabs(cabin.userContextId)}
                                >
                                  모두 닫기
                                </button>
                              `
                            : nothing}
                        </div>
                      `
                    : nothing}

                  ${isExpanded && tabs.length > 0
                    ? html`
                        <div class="tab-list">
                          ${tabs.map(
                            t => html`
                              <button
                                type="button"
                                class="tab-item ${t.selected ? "active" : ""}"
                                @click=${() => this.#focusTab(t.tab)}
                              >
                                <span
                                  class="dot"
                                  style="background:${hex}"
                                ></span>
                                <span class="tab-item-title">${t.title}</span>
                              </button>
                            `
                          )}
                        </div>
                      `
                    : nothing}
                </div>
              `;
            })}
          </div>

          <div class="presets-box">
            <span class="cabin-section-label">빠른 선실 추가 · 바로 열기</span>
            <div class="presets-grid">
              ${QUICK_PRESETS.map(
                p => html`
                  <button
                    type="button"
                    class="preset-chip"
                    style="--preset-color: ${getColorHex(p.color)}"
                    @click=${() => this.#addPreset(p)}
                  >
                    <span
                      class="dot"
                      style="background:${getColorHex(p.color)}"
                    ></span>
                    <span>${p.name}</span>
                  </button>
                `
              )}
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

customElements.define("sidebar-cabin", SidebarCabin);
