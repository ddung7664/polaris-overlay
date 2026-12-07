/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_ENABLED = "polaris.compat.platform_override.enabled";
const QUALITY_LIST_SELECTOR = "ul.pzp-setting-quality-pane__list-container > li";
const QUALITY_INTRO_SELECTOR = "div.pzp-setting-intro-quality";
const SOURCE_LABEL = "480p";
const TARGET_LABEL = "1080p (Direct)";

/**
 * Synchronizes player quality UI labels ("480p" -> "1080p (Direct)") on
 * chzzk.naver.com/live/ pages when streaming compatibility mode is enabled.
 */
export class PolarisPlatformCompatChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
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

  #syncQualityLabels(doc) {
    if (this.#isSyncing) {
      return;
    }

    const loc = this.contentWindow?.location;
    if (
      !loc ||
      loc.hostname !== "chzzk.naver.com" ||
      !loc.pathname.startsWith("/live/")
    ) {
      return;
    }

    this.#isSyncing = true;
    try {
      const elements = [
        ...doc.querySelectorAll(QUALITY_LIST_SELECTOR),
        ...doc.querySelectorAll(QUALITY_INTRO_SELECTOR),
      ];
      const NodeFilterRef = doc.defaultView?.NodeFilter || { SHOW_TEXT: 4 };

      for (const el of elements) {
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
    } catch {} finally {
      this.#isSyncing = false;
    }
  }
}
