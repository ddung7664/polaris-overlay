/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  ASTROLABE_MAX_SLOTS: "resource:///modules/PolarisAstrolabe.sys.mjs",
  PolarisAstrolabe: "resource:///modules/PolarisAstrolabe.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
  getChatUrlForEntry: "resource:///modules/PolarisAstrolabe.sys.mjs",
  normalizeStreamUrl: "resource:///modules/PolarisAstrolabe.sys.mjs",
});

const SVG_NS = "http://www.w3.org/2000/svg";

const ICONS = {
  volumeOn: [
    "M11 5L6 9H2v6h4l5 4V5z",
    "M15.54 8.46a5 5 0 0 1 0 7.07",
    "M19.07 4.93a10 10 0 0 1 0 14.14",
  ],
  volumeOff: [
    "M11 5L6 9H2v6h4l5 4V5z",
    "M23 9l-6 6",
    "M17 9l6 6",
  ],
  focus: [
    "M15 3h6v6",
    "M9 21H3v-6",
    "M21 3l-7 7",
    "M3 21l7-7",
  ],
  prev: ["M15 18l-6-6 6-6"],
  next: ["M9 18l6-6-6-6"],
  reload: [
    "M23 4v6h-6",
    "M20.49 15a9 9 0 1 1-2.12-9.36L23 10",
  ],
  chat: [
    "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  ],
  close: ["M18 6L6 18", "M6 6l12 12"],
};

function makeSvgIcon(paths) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

function computeAutoGrid(count) {
  if (count <= 1) {
    return { cols: 1, rows: 1 };
  }
  if (count === 2) {
    return { cols: 2, rows: 1 };
  }
  if (count <= 4) {
    return { cols: 2, rows: 2 };
  }
  if (count <= 6) {
    return { cols: 3, rows: 2 };
  }
  if (count <= 9) {
    return { cols: 3, rows: 3 };
  }
  if (count <= 12) {
    return { cols: 4, rows: 3 };
  }
  return { cols: 4, rows: 4 };
}

function getLabelForEntry(entry) {
  if (entry.channelName) {
    return entry.channelName;
  }
  if (entry.title) {
    return entry.title;
  }
  try {
    const u = new URL(entry.url);
    return u.hostname.replace(/^www\./, "") + u.pathname;
  } catch {
    return entry.url;
  }
}

class AstrolabeController {
  #slots = [];
  #nextId = 1;
  #focusedId = null;
  #soloId = null;
  #allMuted = false;
  #videoOnly = true;
  #cinemaMode = false;
  #syncChat = true;
  #layoutMode = "auto";
  #cols = 1;
  #rows = 1;
  #colWeights = [];
  #rowWeights = [];
  #focusSideWidth = 280;
  #chatWidth = 340;
  #chatOpen = false;
  #chatSlotId = null;
  #chatBrowser = null;
  #chatLoadedUrl = "";
  #stageResizeObserver = null;
  #sonarListener = null;

  #els = {};

  init() {
    lazy.PolarisAstrolabe.ensureActor();
    this.#els = {
      app: document.getElementById("astrolabe-app"),
      dragShield: document.getElementById("drag-shield"),
      counter: document.getElementById("slot-counter"),
      form: document.getElementById("add-stream-form"),
      urlInput: document.getElementById("stream-url-input"),
      livePickerBtn: document.getElementById("toggle-live-picker-btn"),
      liveDrawer: document.getElementById("live-picker-drawer"),
      livePickerList: document.getElementById("live-picker-list"),
      openAllLiveBtn: document.getElementById("open-all-live-btn"),
      layoutSelect: document.getElementById("layout-select"),
      cleanOfflineBtn: document.getElementById("clean-offline-btn"),
      chatBtn: document.getElementById("toggle-chat-btn"),
      cinemaBtn: document.getElementById("cinema-mode-btn"),
      videoOnlyBtn: document.getElementById("video-only-btn"),
      nativeSplitBtn: document.getElementById("native-split-btn"),
      muteAllBtn: document.getElementById("mute-all-btn"),
      reloadAllBtn: document.getElementById("reload-all-btn"),
      clearAllBtn: document.getElementById("clear-all-btn"),
      emptyState: document.getElementById("empty-state"),
      emptyLiveChips: document.getElementById("empty-live-chips"),
      emptyOpenAllLiveBtn: document.getElementById("empty-open-all-live-btn"),
      stage: document.getElementById("astrolabe-stage"),
      grid: document.getElementById("astrolabe-grid"),
      resizerLayer: document.getElementById("grid-resizer-layer"),
      chatResizer: document.getElementById("chat-resizer"),
      chatPanel: document.getElementById("chat-panel"),
      chatMemberBar: document.getElementById("chat-member-bar"),
      chatEmptyMsg: document.getElementById("chat-empty-msg"),
      chatBrowserWrap: document.getElementById("chat-browser-wrap"),
      chatSyncBtn: document.getElementById("chat-sync-btn"),
      chatReloadBtn: document.getElementById("chat-reload-btn"),
      chatCloseBtn: document.getElementById("chat-close-btn"),
    };

    this.#els.chatReloadBtn.appendChild(makeSvgIcon(ICONS.reload));
    this.#els.chatCloseBtn.appendChild(makeSvgIcon(ICONS.close));

    this.#layoutMode = lazy.PolarisAstrolabe.getLayoutPref();
    this.#els.layoutSelect.value = this.#layoutMode;
    this.#videoOnly = lazy.PolarisAstrolabe.getVideoOnlyPref();
    this.#syncChat = lazy.PolarisAstrolabe.getSyncChatPref();
    this.#chatWidth = lazy.PolarisAstrolabe.getChatWidthPref();
    this.#els.chatPanel.style.width = `${this.#chatWidth}px`;
    this.#els.chatSyncBtn.classList.toggle("is-active", this.#syncChat);

    this.#bindEvents();
    this.#stageResizeObserver = new ResizeObserver(() => {
      this.#renderGridResizers();
    });
    this.#stageResizeObserver.observe(this.#els.stage);
    this.#sonarListener = () => {
      this.#renderLivePickers();
      this.#syncOfflineStates();
    };
    lazy.PolarisSonar.addListener(this.#sonarListener);
    Services.obs.addObserver(this, "polaris-astrolabe-reload-slots");
    window.addEventListener("unload", () => this.uninit(), { once: true });

    const pending = lazy.PolarisAstrolabe.consumePendingSlots();
    const initial = pending ?? lazy.PolarisAstrolabe.getSavedSlots();
    this.#renderLivePickers();

    // Defer initial <browser> creation until window load + layout paint so
    // nsFrameLoader has an active PresShell and primary frame.
    const startInitial = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          this.#loadInitialSlots(initial);
        });
      });
    };
    if (document.readyState === "complete") {
      startInitial();
    } else {
      window.addEventListener("load", startInitial, { once: true });
    }
  }

  uninit() {
    if (this.#sonarListener) {
      try {
        lazy.PolarisSonar.removeListener(this.#sonarListener);
      } catch {}
      this.#sonarListener = null;
    }
    try {
      Services.obs.removeObserver(this, "polaris-astrolabe-reload-slots");
    } catch {}

    if (this.#stageResizeObserver) {
      try {
        this.#stageResizeObserver.disconnect();
      } catch {}
      this.#stageResizeObserver = null;
    }

    for (const slot of this.#slots) {
      this.#destroyBrowser(slot.browser);
    }
    this.#slots = [];
    if (this.#chatBrowser) {
      this.#destroyBrowser(this.#chatBrowser);
      this.#chatBrowser = null;
    }
  }

  observe(subject, topic) {
    if (topic === "polaris-sonar-updated") {
      this.#renderLivePickers();
      this.#syncOfflineStates();
    } else if (topic === "polaris-astrolabe-reload-slots") {
      const pending = lazy.PolarisAstrolabe.consumePendingSlots();
      if (pending) {
        this.#replaceAllSlots(pending);
      }
    }
  }

  #bindEvents() {
    this.#els.form.addEventListener("submit", e => {
      e.preventDefault();
      const raw = this.#els.urlInput.value;
      const url = lazy.normalizeStreamUrl(raw);
      if (!url) {
        this.#els.urlInput.focus();
        return;
      }
      this.addSlot({ url });
      this.#els.urlInput.value = "";
    });

    this.#els.livePickerBtn.addEventListener("click", () => {
      const nextHidden = !this.#els.liveDrawer.hidden;
      this.#els.liveDrawer.hidden = nextHidden;
      this.#els.livePickerBtn.classList.toggle("is-active", !nextHidden);
    });

    this.#els.openAllLiveBtn.addEventListener("click", () => {
      this.openAllLiveChannels();
    });
    this.#els.emptyOpenAllLiveBtn.addEventListener("click", () => {
      this.openAllLiveChannels();
    });

    this.#els.layoutSelect.addEventListener("change", () => {
      this.#layoutMode = this.#els.layoutSelect.value;
      lazy.PolarisAstrolabe.setLayoutPref(this.#layoutMode);
      this.#updateGridLayout();
    });

    this.#els.chatBtn.addEventListener("click", () => {
      if (this.#chatOpen) {
        this.closeChat();
      } else {
        this.openChatForSlot(this.#pickDefaultChatSlotId());
      }
    });

    this.#els.chatCloseBtn.addEventListener("click", () => {
      this.closeChat();
    });

    this.#els.chatSyncBtn.addEventListener("click", () => {
      this.#syncChat = !this.#syncChat;
      lazy.PolarisAstrolabe.setSyncChatPref(this.#syncChat);
      this.#els.chatSyncBtn.classList.toggle("is-active", this.#syncChat);
    });

    this.#els.cinemaBtn.addEventListener("click", () => {
      this.#cinemaMode = !this.#cinemaMode;
      this.#els.app.classList.toggle("is-cinema", this.#cinemaMode);
      this.#updateToolbarState();
      requestAnimationFrame(() => this.#renderGridResizers());
    });

    this.#els.cleanOfflineBtn.addEventListener("click", () => {
      this.cleanOfflineSlots();
    });

    this.#bindChatResizer();

    this.#els.chatReloadBtn.addEventListener("click", () => {
      try {
        this.#chatBrowser?.reload();
      } catch {}
    });

    this.#els.videoOnlyBtn.addEventListener("click", () => {
      this.#videoOnly = !this.#videoOnly;
      lazy.PolarisAstrolabe.setVideoOnlyPref(this.#videoOnly);
      for (const slot of this.#slots) {
        try {
          const actor =
            slot.browser.browsingContext?.currentWindowGlobal?.getActor(
              "PolarisAstrolabe"
            );
          actor?.sendAsyncMessage("PolarisAstrolabe:SetVideoOnly", {
            enabled: this.#videoOnly,
          });
        } catch {}
      }
      this.#updateToolbarState();
    });

    this.#els.nativeSplitBtn.addEventListener("click", () => {
      if (this.#slots.length !== 2) {
        return;
      }
      const win = window.browsingContext?.topChromeWindow || window.top;
      lazy.PolarisAstrolabe.openSplitView(
        win,
        this.#slots.map(s => s.entry)
      );
    });

    this.#els.muteAllBtn.addEventListener("click", () => {
      this.#allMuted = !this.#allMuted;
      this.#soloId = null;
      for (const slot of this.#slots) {
        this.#setSlotMuted(slot, this.#allMuted);
      }
      this.#syncSlotButtons();
      this.#updateToolbarState();
    });

    this.#els.reloadAllBtn.addEventListener("click", () => {
      for (const slot of this.#slots) {
        try {
          slot.browser.reload();
        } catch {}
      }
    });

    this.#els.clearAllBtn.addEventListener("click", () => {
      this.#replaceAllSlots([]);
    });

    window.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (this.#focusedId !== null) {
          this.#focusedId = null;
          this.#updateGridLayout();
          this.#syncSlotButtons();
        } else if (this.#cinemaMode) {
          this.#cinemaMode = false;
          this.#els.app.classList.remove("is-cinema");
          this.#updateToolbarState();
          requestAnimationFrame(() => this.#renderGridResizers());
        }
      }
    });
  }

  #prepareGridForCount(count) {
    if (count <= 0) {
      return;
    }
    this.#els.emptyState.hidden = true;
    this.#els.grid.hidden = false;
    let cols;
    let rows;
    if (this.#layoutMode === "auto") {
      ({ cols, rows } = computeAutoGrid(count));
    } else {
      cols = Math.max(1, Math.min(4, Number(this.#layoutMode) || 2));
      rows = Math.max(1, Math.ceil(count / cols));
    }
    this.#els.grid.style.setProperty("--astro-cols", String(cols));
    this.#els.grid.style.setProperty("--astro-rows", String(rows));
  }

  #loadInitialSlots(entries) {
    this.#prepareGridForCount(entries.length);
    for (const entry of entries) {
      this.#createSlotElement(entry, { persist: false });
    }
    this.#updateGridLayout();
    this.#updateToolbarState();
    this.#renderLivePickers();
    this.#syncChatPanel();
  }

  #replaceAllSlots(entries) {
    for (const slot of this.#slots) {
      slot.card.remove();
      this.#destroyBrowser(slot.browser);
    }
    this.#slots = [];
    this.#focusedId = null;
    this.#soloId = null;
    this.#allMuted = false;

    const sliced = entries.slice(0, lazy.ASTROLABE_MAX_SLOTS);
    this.#prepareGridForCount(sliced.length);
    for (const entry of sliced) {
      this.#createSlotElement(entry, { persist: false });
    }
    this.#persistSlots();
    this.#updateGridLayout();
    this.#updateToolbarState();
    this.#renderLivePickers();
    this.#syncChatPanel();
  }

  addSlot(entry) {
    if (this.#slots.length >= lazy.ASTROLABE_MAX_SLOTS) {
      return null;
    }
    const url = lazy.normalizeStreamUrl(entry.url || "");
    if (!url) {
      return null;
    }
    const normalized = { ...entry, url };
    const slot = this.#createSlotElement(normalized, { persist: true });
    this.#updateGridLayout();
    this.#updateToolbarState();
    this.#renderLivePickers();
    this.#syncChatPanel();
    return slot;
  }

  removeSlot(id) {
    const idx = this.#slots.findIndex(s => s.id === id);
    if (idx === -1) {
      return;
    }
    const [slot] = this.#slots.splice(idx, 1);
    slot.card.remove();
    this.#destroyBrowser(slot.browser);

    if (this.#focusedId === id) {
      this.#focusedId = null;
    }
    if (this.#soloId === id) {
      this.#soloId = null;
    }

    this.#persistSlots();
    this.#updateGridLayout();
    this.#updateToolbarState();
    this.#renderLivePickers();
    this.#syncChatPanel();
  }

  moveSlot(id, delta) {
    const idx = this.#slots.findIndex(s => s.id === id);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= this.#slots.length) {
      return;
    }
    const [item] = this.#slots.splice(idx, 1);
    this.#slots.splice(targetIdx, 0, item);
    this.#persistSlots();
    this.#updateGridLayout();
  }

  toggleSolo(id) {
    if (this.#soloId === id) {
      this.#soloId = null;
      for (const slot of this.#slots) {
        this.#setSlotMuted(slot, false);
      }
      this.#allMuted = false;
    } else {
      this.#soloId = id;
      this.#allMuted = false;
      for (const slot of this.#slots) {
        this.#setSlotMuted(slot, slot.id !== id);
      }
      if (this.#syncChat && this.#chatOpen) {
        this.openChatForSlot(id);
      }
    }
    this.#syncSlotButtons();
    this.#updateToolbarState();
  }

  toggleMute(id) {
    const slot = this.#slots.find(s => s.id === id);
    if (!slot) {
      return;
    }
    this.#soloId = null;
    this.#setSlotMuted(slot, !slot.muted);
    this.#allMuted = this.#slots.length > 0 && this.#slots.every(s => s.muted);
    this.#syncSlotButtons();
    this.#updateToolbarState();
  }

  toggleFocus(id) {
    this.#focusedId = this.#focusedId === id ? null : id;
    if (this.#focusedId !== null && this.#syncChat && this.#chatOpen) {
      this.openChatForSlot(this.#focusedId);
    }
    this.#updateGridLayout();
    this.#syncSlotButtons();
  }

  cleanOfflineSlots() {
    const offlineIds = this.#slots
      .filter(s => s.isOffline)
      .map(s => s.id);
    for (const id of offlineIds) {
      this.removeSlot(id);
    }
  }

  #syncOfflineStates() {
    const snapshot = lazy.PolarisSonar.getSnapshot();
    const channels = snapshot.channels || [];
    const byKey = new Map();
    const byId = new Map();
    for (const ch of channels) {
      if (ch.key) {
        byKey.set(ch.key, ch);
      }
      if (ch.channelId) {
        byId.set(ch.channelId.toLowerCase(), ch);
      }
    }

    let offlineCount = 0;
    for (const slot of this.#slots) {
      let matched = slot.entry.channelKey
        ? byKey.get(slot.entry.channelKey)
        : null;
      if (!matched && slot.entry.url) {
        const m = slot.entry.url.match(
          /chzzk\.naver\.com\/(?:live\/)?([0-9a-f]{32})/i
        );
        if (m) {
          matched = byId.get(m[1].toLowerCase()) || null;
        }
      }
      const isOffline = Boolean(
        matched && matched.live && matched.live.channelId && !matched.live.isLive
      );
      slot.isOffline = isOffline;
      slot.card.classList.toggle("is-offline", isOffline);
      if (slot.offlineBadge) {
        slot.offlineBadge.hidden = !isOffline;
      }
      if (isOffline) {
        offlineCount++;
      }
    }

    if (offlineCount > 0) {
      this.#els.cleanOfflineBtn.hidden = false;
      document.l10n.setAttributes(
        this.#els.cleanOfflineBtn,
        "polaris-astrolabe-clean-offline-btn",
        { count: offlineCount }
      );
    } else {
      this.#els.cleanOfflineBtn.hidden = true;
    }
  }

  #bindChatResizer() {
    const resizer = this.#els.chatResizer;
    resizer.addEventListener("dblclick", () => {
      this.#chatWidth = 340;
      this.#els.chatPanel.style.width = `${this.#chatWidth}px`;
      lazy.PolarisAstrolabe.setChatWidthPref(this.#chatWidth);
      this.#renderGridResizers();
    });

    resizer.addEventListener("pointerdown", e => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = this.#chatWidth;
      resizer.classList.add("is-dragging");
      this.#els.dragShield.hidden = false;
      this.#els.dragShield.style.cursor = "col-resize";

      const onMove = ev => {
        const dx = startX - ev.clientX;
        this.#chatWidth = Math.max(240, Math.min(600, startWidth + dx));
        this.#els.chatPanel.style.width = `${this.#chatWidth}px`;
      };

      const onUp = () => {
        resizer.classList.remove("is-dragging");
        this.#els.dragShield.hidden = true;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        lazy.PolarisAstrolabe.setChatWidthPref(this.#chatWidth);
        this.#renderGridResizers();
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });
  }

  #renderGridResizers() {
    const layer = this.#els.resizerLayer;
    layer.replaceChildren();
    const count = this.#slots.length;
    if (count <= 1 || this.#els.grid.hidden) {
      return;
    }

    const rect = this.#els.grid.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const hasFocus = this.#els.grid.classList.contains("has-focus");
    if (hasFocus) {
      const handle = document.createElement("div");
      handle.className = "grid-resizer grid-resizer-col";
      handle.style.left = `${rect.width - this.#focusSideWidth - 4}px`;
      handle.addEventListener("dblclick", () => {
        this.#focusSideWidth = 280;
        this.#els.grid.style.setProperty("--astro-focus-side-width", "280px");
        this.#renderGridResizers();
      });
      handle.addEventListener("pointerdown", e => {
        e.preventDefault();
        const startX = e.clientX;
        const startSide = this.#focusSideWidth;
        handle.classList.add("is-dragging");
        this.#els.dragShield.hidden = false;
        this.#els.dragShield.style.cursor = "col-resize";

        const onMove = ev => {
          const dx = startX - ev.clientX;
          const maxSide = Math.max(240, Math.floor(rect.width * 0.55));
          this.#focusSideWidth = Math.max(180, Math.min(maxSide, startSide + dx));
          this.#els.grid.style.setProperty(
            "--astro-focus-side-width",
            `${this.#focusSideWidth}px`
          );
          handle.style.left = `${rect.width - this.#focusSideWidth - 4}px`;
        };

        const onUp = () => {
          handle.classList.remove("is-dragging");
          this.#els.dragShield.hidden = true;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          this.#renderGridResizers();
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      layer.appendChild(handle);
      return;
    }

    const totalColW = this.#colWeights.reduce((a, b) => a + b, 0) || 1;
    let accCol = 0;
    for (let i = 0; i < this.#cols - 1; i++) {
      accCol += this.#colWeights[i];
      const pct = (accCol / totalColW) * 100;
      const handle = document.createElement("div");
      handle.className = "grid-resizer grid-resizer-col";
      handle.style.left = `${pct}%`;

      handle.addEventListener("dblclick", () => {
        this.#colWeights = Array(this.#cols).fill(1);
        this.#applyGridTrackSizes();
      });

      handle.addEventListener("pointerdown", e => {
        e.preventDefault();
        const startX = e.clientX;
        const origA = this.#colWeights[i];
        const origB = this.#colWeights[i + 1];
        const pairSum = origA + origB;
        const totalPx = this.#els.grid.getBoundingClientRect().width;
        handle.classList.add("is-dragging");
        this.#els.dragShield.hidden = false;
        this.#els.dragShield.style.cursor = "col-resize";

        const onMove = ev => {
          const deltaWeight = ((ev.clientX - startX) / totalPx) * totalColW;
          const minW = totalColW * 0.12;
          const nextA = Math.max(minW, Math.min(pairSum - minW, origA + deltaWeight));
          this.#colWeights[i] = nextA;
          this.#colWeights[i + 1] = pairSum - nextA;
          this.#applyGridTrackSizes(false);
          const curAcc = this.#colWeights
            .slice(0, i + 1)
            .reduce((a, b) => a + b, 0);
          handle.style.left = `${(curAcc / totalColW) * 100}%`;
        };

        const onUp = () => {
          handle.classList.remove("is-dragging");
          this.#els.dragShield.hidden = true;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          this.#renderGridResizers();
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      layer.appendChild(handle);
    }

    const totalRowH = this.#rowWeights.reduce((a, b) => a + b, 0) || 1;
    let accRow = 0;
    for (let j = 0; j < this.#rows - 1; j++) {
      accRow += this.#rowWeights[j];
      const pct = (accRow / totalRowH) * 100;
      const handle = document.createElement("div");
      handle.className = "grid-resizer grid-resizer-row";
      handle.style.top = `${pct}%`;

      handle.addEventListener("dblclick", () => {
        this.#rowWeights = Array(this.#rows).fill(1);
        this.#applyGridTrackSizes();
      });

      handle.addEventListener("pointerdown", e => {
        e.preventDefault();
        const startY = e.clientY;
        const origA = this.#rowWeights[j];
        const origB = this.#rowWeights[j + 1];
        const pairSum = origA + origB;
        const totalPx = this.#els.grid.getBoundingClientRect().height;
        handle.classList.add("is-dragging");
        this.#els.dragShield.hidden = false;
        this.#els.dragShield.style.cursor = "row-resize";

        const onMove = ev => {
          const deltaWeight = ((ev.clientY - startY) / totalPx) * totalRowH;
          const minW = totalRowH * 0.12;
          const nextA = Math.max(minW, Math.min(pairSum - minW, origA + deltaWeight));
          this.#rowWeights[j] = nextA;
          this.#rowWeights[j + 1] = pairSum - nextA;
          this.#applyGridTrackSizes(false);
          const curAcc = this.#rowWeights
            .slice(0, j + 1)
            .reduce((a, b) => a + b, 0);
          handle.style.top = `${(curAcc / totalRowH) * 100}%`;
        };

        const onUp = () => {
          handle.classList.remove("is-dragging");
          this.#els.dragShield.hidden = true;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          this.#renderGridResizers();
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      layer.appendChild(handle);
    }
  }

  #applyGridTrackSizes(rebuildHandles = true) {
    const grid = this.#els.grid;
    grid.style.gridTemplateColumns = this.#colWeights
      .map(w => `minmax(0, ${w}fr)`)
      .join(" ");
    grid.style.gridTemplateRows = this.#rowWeights
      .map(w => `minmax(0, ${w}fr)`)
      .join(" ");
    if (rebuildHandles) {
      requestAnimationFrame(() => this.#renderGridResizers());
    }
  }

  #pickDefaultChatSlotId() {
    if (
      this.#chatSlotId !== null &&
      this.#slots.some(s => s.id === this.#chatSlotId)
    ) {
      return this.#chatSlotId;
    }
    if (
      this.#soloId !== null &&
      this.#slots.some(s => s.id === this.#soloId)
    ) {
      return this.#soloId;
    }
    if (
      this.#focusedId !== null &&
      this.#slots.some(s => s.id === this.#focusedId)
    ) {
      return this.#focusedId;
    }
    return this.#slots[0]?.id ?? null;
  }

  openChatForSlot(slotId) {
    this.#chatOpen = true;
    if (slotId !== null) {
      this.#chatSlotId = slotId;
    } else {
      this.#chatSlotId = this.#pickDefaultChatSlotId();
    }
    this.#syncChatPanel();
    this.#syncSlotButtons();
    this.#updateToolbarState();
  }

  closeChat() {
    this.#chatOpen = false;
    this.#els.chatPanel.hidden = true;
    this.#els.chatResizer.hidden = true;
    this.#syncSlotButtons();
    this.#updateToolbarState();
    requestAnimationFrame(() => this.#renderGridResizers());
  }

  #syncChatPanel() {
    if (!this.#chatOpen) {
      this.#els.chatPanel.hidden = true;
      this.#els.chatResizer.hidden = true;
      return;
    }
    this.#els.chatPanel.hidden = false;
    this.#els.chatResizer.hidden = false;
    requestAnimationFrame(() => this.#renderGridResizers());

    if (
      this.#chatSlotId === null ||
      !this.#slots.some(s => s.id === this.#chatSlotId)
    ) {
      this.#chatSlotId = this.#pickDefaultChatSlotId();
    }

    // Render member switcher chips
    this.#els.chatMemberBar.replaceChildren();
    for (const slot of this.#slots) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `chat-member-chip ${
        slot.id === this.#chatSlotId ? "is-active" : ""
      }`.trim();

      const dot = document.createElement("span");
      dot.className = "slot-color-dot";
      dot.style.background = slot.entry.color || "var(--astro-muted)";

      const label = document.createElement("span");
      label.textContent = getLabelForEntry(slot.entry);

      chip.append(dot, label);
      chip.addEventListener("click", () => this.openChatForSlot(slot.id));
      this.#els.chatMemberBar.appendChild(chip);
    }

    const activeSlot = this.#slots.find(s => s.id === this.#chatSlotId);
    const chatUrl = activeSlot
      ? lazy.getChatUrlForEntry(activeSlot.entry)
      : "";

    if (!chatUrl) {
      this.#els.chatEmptyMsg.hidden = false;
      this.#els.chatBrowserWrap.hidden = true;
      return;
    }

    this.#els.chatEmptyMsg.hidden = true;
    this.#els.chatBrowserWrap.hidden = false;

    if (this.#chatLoadedUrl === chatUrl && this.#chatBrowser) {
      return;
    }
    this.#chatLoadedUrl = chatUrl;
    this.#loadChatBrowser(chatUrl);
  }

  #loadChatBrowser(chatUrl) {
    if (!this.#chatBrowser) {
      const browser = document.createXULElement("browser");
      browser.className = "chat-browser";
      browser.setAttribute("disableglobalhistory", "true");
      browser.setAttribute("maychangeremoteness", "true");
      browser.setAttribute("messagemanagergroup", "browsers");
      browser.setAttribute("nodefaultsrc", "true");
      browser.setAttribute("remote", "true");
      browser.setAttribute("type", "content");
      try {
        const predicted = ChromeUtils.predictRemoteTypeForURI(chatUrl, {
          window,
        });
        if (predicted) {
          browser.setAttribute("remoteType", predicted);
        }
      } catch {}

      let frameLoaderReady;
      const readyPromise = new Promise(resolve => {
        frameLoaderReady = resolve;
        browser.addEventListener("XULFrameLoaderCreated", () => resolve(), {
          once: true,
        });
      });

      this.#els.chatBrowserWrap.replaceChildren(browser);
      this.#chatBrowser = browser;
      void browser.clientTop;
      void browser.getBoundingClientRect();

      const doLoad = () => {
        if (!browser.isConnected) {
          return;
        }
        try {
          browser.loadURI(Services.io.newURI(this.#chatLoadedUrl), {
            triggeringPrincipal:
              Services.scriptSecurityManager.getSystemPrincipal(),
          });
        } catch (ex) {
          console.error("Astrolabe failed to load chat URL:", ex);
        }
      };

      if (browser.frameLoader) {
        frameLoaderReady();
        doLoad();
      } else {
        const fallbackTimer = setTimeout(() => frameLoaderReady(), 1000);
        readyPromise.then(() => {
          clearTimeout(fallbackTimer);
          doLoad();
        });
      }
      return;
    }

    try {
      this.#chatBrowser.loadURI(Services.io.newURI(chatUrl), {
        triggeringPrincipal:
          Services.scriptSecurityManager.getSystemPrincipal(),
      });
    } catch (ex) {
      console.error("Astrolabe failed to navigate chat URL:", ex);
    }
  }

  openAllLiveChannels() {
    const snapshot = lazy.PolarisSonar.getSnapshot();
    const liveChannels = (snapshot.channels || []).filter(ch => ch.live?.isLive);
    if (!liveChannels.length) {
      return;
    }
    const entries = liveChannels.slice(0, lazy.ASTROLABE_MAX_SLOTS).map(ch => ({
      url: `https://chzzk.naver.com/live/${ch.channelId}`,
      channelKey: ch.key,
      channelName: ch.name,
      title: ch.live?.liveTitle || ch.name,
      color: ch.personalColor || "#867DDA",
    }));
    this.#replaceAllSlots(entries);
  }

  #createSlotElement(entry, { persist = true } = {}) {
    const id = this.#nextId++;
    const card = document.createElement("div");
    card.className = "slot-card";
    card.dataset.slotId = String(id);

    const header = document.createElement("div");
    header.className = "slot-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "slot-title-wrap";

    const dot = document.createElement("span");
    dot.className = "slot-color-dot";
    dot.style.background = entry.color || "var(--astro-accent)";

    const titleEl = document.createElement("span");
    titleEl.className = "slot-title";
    titleEl.textContent = getLabelForEntry(entry);
    titleEl.title = entry.url;

    const offlineBadge = document.createElement("span");
    offlineBadge.className = "slot-offline-badge";
    offlineBadge.hidden = true;
    document.l10n.setAttributes(offlineBadge, "polaris-astrolabe-slot-offline");

    titleWrap.append(dot, titleEl, offlineBadge);

    const controls = document.createElement("div");
    controls.className = "slot-controls";

    const makeBtn = (iconOrText, l10nId, extraClass, onClick) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `slot-btn ${extraClass || ""}`.trim();
      if (Array.isArray(iconOrText)) {
        btn.appendChild(makeSvgIcon(iconOrText));
      } else {
        btn.textContent = iconOrText;
      }
      if (l10nId) {
        document.l10n.setAttributes(btn, l10nId);
      }
      btn.addEventListener("click", onClick);
      return btn;
    };

    const soloBtn = makeBtn(
      "S",
      "polaris-astrolabe-slot-solo",
      "slot-btn-solo",
      () => this.toggleSolo(id)
    );
    const muteBtn = makeBtn(
      ICONS.volumeOn,
      "polaris-astrolabe-slot-mute",
      "slot-btn-mute",
      () => this.toggleMute(id)
    );
    const focusBtn = makeBtn(
      ICONS.focus,
      "polaris-astrolabe-slot-focus",
      "slot-btn-focus",
      () => this.toggleFocus(id)
    );
    const chatSlotBtn = makeBtn(
      ICONS.chat,
      "polaris-astrolabe-slot-chat",
      "slot-btn-chat",
      () => {
        if (this.#chatOpen && this.#chatSlotId === id) {
          this.closeChat();
        } else {
          this.openChatForSlot(id);
        }
      }
    );
    const prevBtn = makeBtn(
      ICONS.prev,
      "polaris-astrolabe-slot-move-left",
      "slot-btn-prev",
      () => this.moveSlot(id, -1)
    );
    const nextBtn = makeBtn(
      ICONS.next,
      "polaris-astrolabe-slot-move-right",
      "slot-btn-next",
      () => this.moveSlot(id, 1)
    );
    const reloadBtn = makeBtn(
      ICONS.reload,
      "polaris-astrolabe-slot-reload",
      "slot-btn-reload",
      () => {
        try {
          slot.browser.reload();
        } catch {}
      }
    );
    const closeBtn = makeBtn(
      ICONS.close,
      "polaris-astrolabe-slot-close",
      "slot-btn-close",
      () => this.removeSlot(id)
    );

    controls.append(
      soloBtn,
      muteBtn,
      chatSlotBtn,
      focusBtn,
      prevBtn,
      nextBtn,
      reloadBtn,
      closeBtn
    );
    header.append(titleWrap, controls);

    const browserWrap = document.createElement("div");
    browserWrap.className = "slot-browser-wrap";

    const browser = document.createXULElement("browser");
    browser.className = "slot-browser";
    browser.setAttribute("disableglobalhistory", "true");
    browser.setAttribute("maychangeremoteness", "true");
    browser.setAttribute("messagemanagergroup", "astrolabe-browsers");
    browser.setAttribute("nodefaultsrc", "true");
    browser.setAttribute("remote", "true");
    browser.setAttribute("type", "content");
    try {
      const predicted = ChromeUtils.predictRemoteTypeForURI(entry.url, {
        window,
      });
      if (predicted) {
        browser.setAttribute("remoteType", predicted);
      }
    } catch {}

    let frameLoaderReady;
    const readyPromise = new Promise(resolve => {
      frameLoaderReady = resolve;
      browser.addEventListener("XULFrameLoaderCreated", () => resolve(), {
        once: true,
      });
    });

    this.#els.emptyState.hidden = true;
    this.#els.grid.hidden = false;
    browserWrap.appendChild(browser);
    card.append(header, browserWrap);
    this.#els.grid.appendChild(card);

    // Force bindings & layout frame synchronously
    void browser.clientTop;
    void browser.getBoundingClientRect();

    const slot = {
      id,
      entry,
      muted: Boolean(entry.muted) || this.#allMuted || this.#soloId !== null,
      isOffline: false,
      card,
      offlineBadge,
      browser,
      buttons: { soloBtn, muteBtn, chatSlotBtn, focusBtn },
    };
    this.#slots.push(slot);

    const loadIntoBrowser = () => {
      if (!browser.isConnected) {
        return;
      }
      try {
        browser.loadURI(Services.io.newURI(entry.url), {
          triggeringPrincipal:
            Services.scriptSecurityManager.getSystemPrincipal(),
        });
      } catch (ex) {
        console.error("Astrolabe failed to load slot URL:", entry.url, ex);
      }
      if (slot.muted) {
        this.#setSlotMuted(slot, true);
      }
    };

    if (browser.frameLoader) {
      frameLoaderReady();
      loadIntoBrowser();
    } else {
      const fallbackTimer = setTimeout(() => frameLoaderReady(), 1000);
      readyPromise.then(() => {
        clearTimeout(fallbackTimer);
        loadIntoBrowser();
      });
    }

    if (persist) {
      this.#persistSlots();
    }
    this.#syncSlotButtons();
    return slot;
  }

  #setSlotMuted(slot, muted) {
    slot.muted = Boolean(muted);
    slot.entry.muted = slot.muted;
    try {
      if (slot.muted) {
        slot.browser.mute();
      } else {
        slot.browser.unmute();
      }
    } catch {}
  }

  #destroyBrowser(browser) {
    try {
      browser.destroy();
    } catch {}
  }

  #persistSlots() {
    lazy.PolarisAstrolabe.saveSlots(this.#slots.map(s => s.entry));
  }

  #syncSlotButtons() {
    for (const slot of this.#slots) {
      const isSolo = this.#soloId === slot.id;
      const isFocused = this.#focusedId === slot.id;
      slot.card.classList.toggle("is-solo", isSolo);
      slot.card.classList.toggle("is-focused", isFocused);
      slot.buttons.soloBtn.classList.toggle("is-active", isSolo);
      slot.buttons.focusBtn.classList.toggle("is-active", isFocused);
      slot.buttons.chatSlotBtn.classList.toggle(
        "is-active",
        this.#chatOpen && this.#chatSlotId === slot.id
      );
      slot.buttons.muteBtn.classList.toggle("is-muted", slot.muted);
      slot.buttons.muteBtn.replaceChildren(
        makeSvgIcon(slot.muted ? ICONS.volumeOff : ICONS.volumeOn)
      );
    }
  }

  #updateGridLayout() {
    const count = this.#slots.length;
    const grid = this.#els.grid;
    const isEmpty = count === 0;

    this.#els.emptyState.hidden = !isEmpty;
    grid.hidden = isEmpty;

    if (isEmpty) {
      this.#els.resizerLayer.replaceChildren();
      this.#syncOfflineStates();
      return;
    }

    // Preserve browser instances while reflecting logical slot order via CSS order
    this.#slots.forEach((slot, idx) => {
      slot.card.style.order = String(idx);
    });

    const hasFocus =
      this.#focusedId !== null &&
      this.#slots.some(s => s.id === this.#focusedId) &&
      count > 1;

    grid.classList.toggle("has-focus", hasFocus);
    if (hasFocus) {
      grid.style.gridTemplateColumns = "";
      grid.style.gridTemplateRows = "";
      grid.style.setProperty(
        "--astro-focus-side-width",
        `${this.#focusSideWidth}px`
      );
      grid.style.setProperty("--astro-side-count", String(count - 1));
      this.#syncOfflineStates();
      requestAnimationFrame(() => this.#renderGridResizers());
      return;
    }

    grid.style.removeProperty("--astro-side-count");
    let cols;
    let rows;
    if (this.#layoutMode === "auto") {
      ({ cols, rows } = computeAutoGrid(count));
    } else {
      cols = Math.max(1, Math.min(4, Number(this.#layoutMode) || 2));
      rows = Math.max(1, Math.ceil(count / cols));
    }
    if (cols !== this.#cols || this.#colWeights.length !== cols) {
      this.#cols = cols;
      this.#colWeights = Array(cols).fill(1);
    }
    if (rows !== this.#rows || this.#rowWeights.length !== rows) {
      this.#rows = rows;
      this.#rowWeights = Array(rows).fill(1);
    }
    grid.style.setProperty("--astro-cols", String(cols));
    grid.style.setProperty("--astro-rows", String(rows));
    this.#applyGridTrackSizes(true);
    this.#syncOfflineStates();
  }

  #updateToolbarState() {
    const count = this.#slots.length;
    this.#els.counter.textContent = `${count} / ${lazy.ASTROLABE_MAX_SLOTS}`;
    this.#els.nativeSplitBtn.hidden = count !== 2;
    this.#els.chatBtn.classList.toggle("is-active", this.#chatOpen);
    this.#els.cinemaBtn.classList.toggle("is-active", this.#cinemaMode);
    this.#els.videoOnlyBtn.classList.toggle("is-active", this.#videoOnly);
    this.#els.muteAllBtn.classList.toggle("is-active", this.#allMuted);
  }

  #renderLivePickers() {
    const snapshot = lazy.PolarisSonar.getSnapshot();
    const liveChannels = (snapshot.channels || []).filter(ch => ch.live?.isLive);
    const activeUrls = new Set(this.#slots.map(s => s.entry.url));

    const buildChips = container => {
      container.replaceChildren();
      if (!liveChannels.length) {
        const emptyMsg = document.createElement("span");
        emptyMsg.className = "live-picker-empty";
        document.l10n.setAttributes(
          emptyMsg,
          "polaris-astrolabe-no-live-channels"
        );
        container.appendChild(emptyMsg);
        return;
      }

      for (const ch of liveChannels) {
        const url = `https://chzzk.naver.com/live/${ch.channelId}`;
        const isAdded = activeUrls.has(url);

        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `live-chip ${isAdded ? "is-added" : ""}`.trim();
        chip.title = ch.live?.liveTitle || ch.name;

        const dot = document.createElement("span");
        dot.className = "live-chip-dot";
        dot.style.background = ch.personalColor || "#867DDA";

        const nameSpan = document.createElement("span");
        nameSpan.textContent = ch.name;

        const badge = document.createElement("span");
        badge.className = "live-chip-badge";
        badge.textContent = isAdded ? "✓" : "LIVE";

        chip.append(dot, nameSpan, badge);
        chip.addEventListener("click", () => {
          const existing = this.#slots.find(s => s.entry.url === url);
          if (existing) {
            this.removeSlot(existing.id);
          } else {
            this.addSlot({
              url,
              channelKey: ch.key,
              channelName: ch.name,
              title: ch.live?.liveTitle || ch.name,
              color: ch.personalColor || "#867DDA",
            });
          }
        });
        container.appendChild(chip);
      }
    };

    buildChips(this.#els.livePickerList);
    buildChips(this.#els.emptyLiveChips);
    this.#els.openAllLiveBtn.hidden = liveChannels.length === 0;
    this.#els.emptyOpenAllLiveBtn.hidden = liveChannels.length === 0;
  }
}

const controller = new AstrolabeController();
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => controller.init(), {
    once: true,
  });
} else {
  controller.init();
}
