/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_HLS_REWRITE_ENABLED = "polaris.media.hls_uri_rewrite.enabled";
const PREF_HLS_REWRITE_RULES = "polaris.media.hls_uri_rewrite.rules";
const PREF_PREROLL_SKIP_ENABLED = "polaris.media.preroll_skip.enabled";

const STORAGE_KEY = "quality-text";
const QUALITY_LIST_SELECTOR = "ul.pzp-setting-quality-pane__list-container > li";
const QUALITY_INTRO_SELECTOR = "div.pzp-setting-intro-quality";

const AD_CONTAINER_SELECTOR = ".pzp-pc-ad-container";
const AD_SKIP_BUTTON_SELECTORS =
  '.pzp-pc-ad-skip-button, button[class*="ad-skip"], button[class*="skip_btn"], .btn_skip';
const AD_POLL_INTERVAL_MS = 150;

function parseRewriteRules(rulesStr) {
  if (!rulesStr || typeof rulesStr !== "string") {
    return [];
  }
  const parsed = [];
  const seenPairs = new Set();
  for (const rawRule of rulesStr.split(";")) {
    const parts = rawRule.split(",").map(part => part.trim());
    if (parts.length !== 3) {
      continue;
    }
    const [, searchStr, replaceStr] = parts;
    if (!searchStr || !replaceStr || searchStr === replaceStr) {
      continue;
    }
    const key = `${searchStr}\0${replaceStr}`;
    if (!seenPairs.has(key)) {
      seenPairs.add(key);
      parsed.push({
        searchStr,
        targetLabel: `${replaceStr} (Direct)`,
      });
    }
  }
  return parsed;
}

/**
 * Generic content actor providing:
 * 1) Quality UI label sync based on polaris.media.hls_uri_rewrite.rules
 *    and "quality-text" persistence
 * 2) Pre-roll / mid-roll HTML5 media ad auto-skip without network blocking
 */
export class PolarisMediaOptimizerChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
  #adTimerId = null;
  #boundItems = new WeakSet();
  #restoredPath = null;
  #isSyncing = false;

  handleEvent(event) {
    if (event.type !== "DOMContentLoaded" && event.type !== "pageshow") {
      return;
    }

    const hlsEnabled = Services.prefs.getBoolPref(
      PREF_HLS_REWRITE_ENABLED,
      false
    );
    const skipEnabled = Services.prefs.getBoolPref(
      PREF_PREROLL_SKIP_ENABLED,
      false
    );
    if (!hlsEnabled && !skipEnabled) {
      return;
    }

    const doc = this.document;
    const win = this.contentWindow;
    const root = doc?.body || doc?.documentElement;
    if (!root || !win) {
      return;
    }

    this.#runTasks(doc, win);

    if (!this.#observer || this.#observedRoot !== root) {
      this.#disconnectObserver();
      this.#observedRoot = root;
      this.#observer = new win.MutationObserver(() => {
        this.#runTasks(doc, win);
      });
      this.#observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    if (skipEnabled && !this.#adTimerId) {
      this.#adTimerId = win.setInterval(() => {
        if (!Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
          return;
        }
        this.#trySkipVideoAds(doc, win);
      }, AD_POLL_INTERVAL_MS);
    }
  }

  didDestroy() {
    this.#disconnectObserver();
    if (this.#adTimerId) {
      try {
        this.contentWindow?.clearInterval(this.#adTimerId);
      } catch {}
      this.#adTimerId = null;
    }
  }

  #disconnectObserver() {
    if (this.#observer) {
      try {
        this.#observer.disconnect();
      } catch {}
      this.#observer = null;
      this.#observedRoot = null;
    }
  }

  #runTasks(doc, win) {
    if (Services.prefs.getBoolPref(PREF_HLS_REWRITE_ENABLED, false)) {
      this.#syncQualityLabels(doc, win);
    }
    if (Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
      this.#trySkipVideoAds(doc, win);
    }
  }

  #getNormalizedText(el) {
    return (el?.textContent || "").trim().replace(/\s+/g, " ");
  }

  #isElementVisible(el, win) {
    if (!el || el.hidden) {
      return false;
    }
    try {
      const style = win.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch {
      return false;
    }
  }

  #syncQualityLabels(doc, win) {
    if (this.#isSyncing) {
      return;
    }

    const listItems = [...doc.querySelectorAll(QUALITY_LIST_SELECTOR)];
    const introEls = [...doc.querySelectorAll(QUALITY_INTRO_SELECTOR)];
    if (!listItems.length && !introEls.length) {
      return;
    }

    const pairs = parseRewriteRules(
      Services.prefs.getStringPref(PREF_HLS_REWRITE_RULES, "")
    );
    if (!pairs.length) {
      return;
    }

    this.#isSyncing = true;
    try {
      const NodeFilterRef = win.NodeFilter || { SHOW_TEXT: 4 };

      for (const el of [...listItems, ...introEls]) {
        const walker = doc.createTreeWalker(el, NodeFilterRef.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue;
          if (!text) {
            continue;
          }
          for (const { searchStr, targetLabel } of pairs) {
            if (text.includes(targetLabel) || !text.includes(searchStr)) {
              continue;
            }
            node.nodeValue = text.replaceAll(searchStr, targetLabel);
            break;
          }
        }
      }

      for (const item of listItems) {
        if (!this.#boundItems.has(item)) {
          this.#boundItems.add(item);
          item.addEventListener("click", () => {
            const label = this.#getNormalizedText(item);
            if (!label) {
              return;
            }
            try {
              win.localStorage?.setItem(STORAGE_KEY, label);
            } catch {}
          });
        }
      }

      const currentPath = win.location?.pathname || "";
      if (listItems.length && this.#restoredPath !== currentPath) {
        let savedQuality = "";
        try {
          savedQuality = win.localStorage?.getItem(STORAGE_KEY) || "";
        } catch {}

        if (savedQuality) {
          const currentIntroText = this.#getNormalizedText(introEls[0]);
          const targetItem = listItems.find(item =>
            this.#getNormalizedText(item).includes(savedQuality)
          );
          if (targetItem) {
            this.#restoredPath = currentPath;
            const isAlreadySelected =
              targetItem.getAttribute("aria-checked") === "true" ||
              targetItem.getAttribute("aria-selected") === "true" ||
              (currentIntroText && currentIntroText.includes(savedQuality));
            if (!isAlreadySelected) {
              targetItem.click();
            }
          }
        } else {
          this.#restoredPath = currentPath;
        }
      }
    } catch {} finally {
      this.#isSyncing = false;
    }
  }

  #trySkipVideoAds(doc, win) {
    try {
      const adContainer = doc.querySelector(AD_CONTAINER_SELECTOR);
      const isAdContainerActive = this.#isElementVisible(adContainer, win);

      const adVideos = new Set();
      if (adContainer && isAdContainerActive) {
        for (const video of adContainer.querySelectorAll("video")) {
          adVideos.add(video);
        }
      }

      // Inspect standalone ad videos while strictly protecting the main blob stream.
      for (const video of doc.querySelectorAll("video")) {
        const src = video.currentSrc || video.src || "";
        const isMainBlobStream =
          video.matches("video.webplayer-internal-video") &&
          src.startsWith("blob:");

        if (isMainBlobStream && !isAdContainerActive) {
          continue;
        }

        if (
          isAdContainerActive ||
          (!isMainBlobStream &&
            !src.startsWith("blob:") &&
            video.closest('[class*="ad"]'))
        ) {
          adVideos.add(video);
        }
      }

      if (!isAdContainerActive && adVideos.size === 0) {
        return;
      }

      for (const video of adVideos) {
        try {
          if (!video.muted) {
            video.muted = true;
          }
          if (
            Number.isFinite(video.duration) &&
            video.duration > 0 &&
            video.currentTime < video.duration
          ) {
            video.currentTime = video.duration;
          }
        } catch {}
      }

      for (const btn of doc.querySelectorAll(AD_SKIP_BUTTON_SELECTORS)) {
        if (!btn.disabled && this.#isElementVisible(btn, win)) {
          btn.click();
        }
      }
    } catch {}
  }
}
