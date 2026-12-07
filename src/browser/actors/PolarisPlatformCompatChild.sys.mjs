/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_ENABLED = "polaris.chzzk.direct_1080p.enabled";
const STORAGE_KEY = "polaris_chzzk_selected_quality";
const QUALITY_LIST_SELECTOR = "ul.pzp-setting-quality-pane__list-container > li";
const QUALITY_INTRO_SELECTOR = "div.pzp-setting-intro-quality";
const SOURCE_LABEL = "480p";
const TARGET_LABEL = "1080p (Direct)";

/**
 * Synchronizes player quality UI labels ("480p" -> "1080p (Direct)") and
 * saves/restores the selected quality via localStorage on chzzk.naver.com/live/
 * when polaris.chzzk.direct_1080p.enabled is true.
 */
export class PolarisPlatformCompatChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
  #boundItems = new WeakSet();
  #restoredPath = null;
  #isSyncing = false;

  handleEvent(event) {
    if (event.type !== "DOMContentLoaded" && event.type !== "pageshow") {
      return;
    }

    if (!Services.prefs.getBoolPref(PREF_ENABLED, false)) {
      return;
    }

    const doc = this.document;
    const root = doc?.body || doc?.documentElement;
    if (!root) {
      return;
    }

    this.#syncQualityLabels(doc);

    if (this.#observer && this.#observedRoot === root) {
      return;
    }

    this.#disconnectObserver();
    this.#observedRoot = root;
    this.#observer = new doc.defaultView.MutationObserver(() => {
      this.#syncQualityLabels(doc);
    });
    this.#observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  didDestroy() {
    this.#disconnectObserver();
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

  #getNormalizedQualityLabel(el) {
    return (el?.textContent || "").trim().replace(/\s+/g, " ");
  }

  #syncQualityLabels(doc) {
    if (this.#isSyncing) {
      return;
    }

    const win = this.contentWindow;
    const loc = win?.location;
    if (
      !loc ||
      loc.hostname !== "chzzk.naver.com" ||
      !loc.pathname.startsWith("/live/")
    ) {
      return;
    }

    this.#isSyncing = true;
    try {
      const listItems = [...doc.querySelectorAll(QUALITY_LIST_SELECTOR)];
      const introEls = [...doc.querySelectorAll(QUALITY_INTRO_SELECTOR)];
      const NodeFilterRef = doc.defaultView?.NodeFilter || { SHOW_TEXT: 4 };

      for (const el of [...listItems, ...introEls]) {
        const walker = doc.createTreeWalker(el, NodeFilterRef.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue;
          if (
            !text ||
            text.includes(TARGET_LABEL) ||
            !text.includes(SOURCE_LABEL)
          ) {
            continue;
          }
          node.nodeValue = text.replaceAll(SOURCE_LABEL, TARGET_LABEL);
        }
      }

      for (const item of listItems) {
        if (!this.#boundItems.has(item)) {
          this.#boundItems.add(item);
          item.addEventListener("click", () => {
            const label = this.#getNormalizedQualityLabel(item);
            if (!label) {
              return;
            }
            try {
              win.localStorage?.setItem(STORAGE_KEY, label);
            } catch {}
          });
        }
      }

      if (listItems.length && this.#restoredPath !== loc.pathname) {
        let savedQuality = "";
        try {
          savedQuality = win.localStorage?.getItem(STORAGE_KEY) || "";
        } catch {}

        if (savedQuality) {
          const currentIntroText = this.#getNormalizedQualityLabel(introEls[0]);
          const targetItem = listItems.find(item =>
            this.#getNormalizedQualityLabel(item).includes(savedQuality)
          );
          if (targetItem) {
            this.#restoredPath = loc.pathname;
            const isAlreadySelected =
              targetItem.getAttribute("aria-checked") === "true" ||
              targetItem.getAttribute("aria-selected") === "true" ||
              (currentIntroText && currentIntroText.includes(savedQuality));
            if (!isAlreadySelected) {
              targetItem.click();
            }
          }
        } else {
          this.#restoredPath = loc.pathname;
        }
      }
    } catch {} finally {
      this.#isSyncing = false;
    }
  }
}
