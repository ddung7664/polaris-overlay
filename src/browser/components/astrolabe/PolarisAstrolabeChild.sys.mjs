/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const STYLE_ID = "polaris-astrolabe-video-only-style";
const ROOT_CLASS = "polaris-astrolabe-video-only";
const PREF_VIDEO_ONLY = "polaris.astrolabe.video_only";

const VIDEO_ONLY_CSS = `
html.${ROOT_CLASS},
html.${ROOT_CLASS} body {
  overflow: hidden !important;
  background: #000 !important;
  margin: 0 !important;
  padding: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
}

/* Chzzk */
html.${ROOT_CLASS} header,
html.${ROOT_CLASS} aside,
html.${ROOT_CLASS} nav,
html.${ROOT_CLASS} [class*="header_container"],
html.${ROOT_CLASS} [class*="navigator_wrapper"],
html.${ROOT_CLASS} [class*="live_chatting_area"],
html.${ROOT_CLASS} [class*="aside_content"],
html.${ROOT_CLASS} [class*="live_information_details"],
html.${ROOT_CLASS} [class*="footer_"] {
  display: none !important;
}

html.${ROOT_CLASS} #live_player_layout,
html.${ROOT_CLASS} .pzp-pc {
  position: fixed !important;
  inset: 0 !important;
  top: 0 !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  max-width: 100vw !important;
  max-height: 100vh !important;
  min-width: 100vw !important;
  min-height: 100vh !important;
  margin: 0 !important;
  padding: 0 !important;
  z-index: 2147483647 !important;
  background: #000 !important;
}

html.${ROOT_CLASS} .pzp-pc__video,
html.${ROOT_CLASS} .pzp-pc video,
html.${ROOT_CLASS} #live_player_layout video {
  width: 100% !important;
  height: 100% !important;
  object-fit: contain !important;
}

/* YouTube */
html.${ROOT_CLASS} #masthead-container,
html.${ROOT_CLASS} #secondary,
html.${ROOT_CLASS} #below,
html.${ROOT_CLASS} tp-yt-app-drawer,
html.${ROOT_CLASS} ytd-mini-guide-renderer {
  display: none !important;
}

html.${ROOT_CLASS} #movie_player,
html.${ROOT_CLASS} .html5-video-player {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  max-width: 100vw !important;
  max-height: 100vh !important;
  z-index: 2147483647 !important;
  background: #000 !important;
}

html.${ROOT_CLASS} video.html5-main-video {
  width: 100% !important;
  height: 100% !important;
  left: 0 !important;
  top: 0 !important;
  object-fit: contain !important;
}

/* Twitch */
html.${ROOT_CLASS} .top-nav,
html.${ROOT_CLASS} .side-nav,
html.${ROOT_CLASS} .right-column,
html.${ROOT_CLASS} .channel-info-content {
  display: none !important;
}

html.${ROOT_CLASS} [data-a-target="video-player"],
html.${ROOT_CLASS} .video-player__container {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 2147483647 !important;
  background: #000 !important;
}
`;

export class PolarisAstrolabeChild extends JSWindowActorChild {
  #observer = null;
  #enabled = true;

  actorCreated() {
    this.#enabled = Services.prefs.getBoolPref(PREF_VIDEO_ONLY, true);
  }

  handleEvent(event) {
    if (event.type === "DOMContentLoaded" || event.type === "load") {
      this.#enabled = Services.prefs.getBoolPref(PREF_VIDEO_ONLY, true);
      this.#applyState();
      this.#ensureObserver();
    }
  }

  receiveMessage(message) {
    if (message.name === "PolarisAstrolabe:SetVideoOnly") {
      this.#enabled = Boolean(message.data?.enabled);
      this.#applyState();
    }
  }

  didDestroy() {
    if (this.#observer) {
      try {
        this.#observer.disconnect();
      } catch {}
      this.#observer = null;
    }
  }

  #applyState() {
    const doc = this.document;
    const root = doc?.documentElement;
    if (!root) {
      return;
    }

    let style = doc.getElementById(STYLE_ID);
    if (this.#enabled) {
      if (!style) {
        style = doc.createElement("style");
        style.id = STYLE_ID;
        style.textContent = VIDEO_ONLY_CSS;
        (doc.head || root).appendChild(style);
      }
      root.classList.add(ROOT_CLASS);
      this.#untrapPlayerAncestors(doc);
    } else {
      root.classList.remove(ROOT_CLASS);
    }

    try {
      this.contentWindow?.dispatchEvent(new this.contentWindow.Event("resize"));
    } catch {}
  }

  #untrapPlayerAncestors(doc) {
    const player =
      doc.querySelector("#live_player_layout") ||
      doc.querySelector(".pzp-pc") ||
      doc.querySelector("#movie_player") ||
      doc.querySelector('[data-a-target="video-player"]');
    if (!player) {
      return;
    }
    let parent = player.parentElement;
    while (parent && parent !== doc.documentElement) {
      parent.style.setProperty("transform", "none", "important");
      parent.style.setProperty("contain", "none", "important");
      parent.style.setProperty("filter", "none", "important");
      parent = parent.parentElement;
    }
  }

  #ensureObserver() {
    if (this.#observer || !this.document?.documentElement) {
      return;
    }
    const win = this.contentWindow;
    if (!win?.MutationObserver) {
      return;
    }
    let timer = null;
    this.#observer = new win.MutationObserver(() => {
      if (!this.#enabled || timer) {
        return;
      }
      timer = win.setTimeout(() => {
        timer = null;
        this.#applyState();
      }, 250);
    });
    this.#observer.observe(this.document.documentElement, {
      childList: true,
      subtree: true,
    });
  }
}
