/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const PREF_HLS_REWRITE_ENABLED = "polaris.media.hls_uri_rewrite.enabled";
const PREF_HLS_REWRITE_RULES = "polaris.media.hls_uri_rewrite.rules";
const PREF_PREROLL_SKIP_ENABLED = "polaris.media.preroll_skip.enabled";
const PREF_AD_IFRAME_HOSTS = "polaris.media.ad_iframe_hosts";

const STORAGE_KEY = "quality-text";
const QUALITY_LIST_SELECTOR = "ul.pzp-setting-quality-pane__list-container > li";
const QUALITY_INTRO_SELECTOR = "div.pzp-setting-intro-quality";
const SETTING_TOGGLE_SELECTOR =
  "button.pzp-setting-button[command='SettingCommands.Toggle'], button.pzp-setting-button";
const MAIN_VIDEO_SELECTOR = "video.webplayer-internal-video";

const AD_CONTAINER_SELECTOR = ".pzp-pc-ad-container";
const AD_SKIP_BUTTON_SELECTORS =
  '.pzp-pc-ad-skip-button, button[class*="ad-skip"], button[class*="skip_btn"], .btn_skip';
const IFRAME_SKIP_BUTTON_SELECTORS = `${AD_SKIP_BUTTON_SELECTORS}, button[class*="skip"]`;
const AD_POLL_INTERVAL_MS = 150;
const MENU_STEP_DELAY_MS = 80;
const MAX_RESTORE_ATTEMPTS = 10;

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
      parsed.push({ searchStr, replaceStr });
    }
  }
  return parsed;
}

function matchesAdIframeHost(hostname, hostsPref) {
  if (!hostname || !hostsPref || typeof hostsPref !== "string") {
    return false;
  }
  const lowerHost = hostname.toLowerCase();
  for (const rawEntry of hostsPref.split(/[,;]/)) {
    const entry = rawEntry.trim().toLowerCase();
    if (!entry) {
      continue;
    }
    if (lowerHost === entry || lowerHost.endsWith(`.${entry}`)) {
      return true;
    }
  }
  return false;
}

/**
 * Generic content actor providing:
 * 1) Quality UI label sync, "Direct" badge marking, and readyState-gated
 *    auto-restore + "quality-text" persistence based on
 *    polaris.media.hls_uri_rewrite.rules (top frame)
 * 2) Pre-roll / mid-roll HTML5 media ad auto-skip across top frames and
 *    configured ad_iframe_hosts iframes without network blocking
 */
export class PolarisMediaOptimizerChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
  #adTimerId = null;
  #boundItems = new WeakSet();
  #boundVideos = new WeakSet();
  #restoredPath = null;
  #restoreAttempts = 0;
  #isSyncing = false;
  #isAutoRestoring = false;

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

    const isTopFrame = this.#isTopWindow(win);
    if (!isTopFrame) {
      if (!skipEnabled) {
        return;
      }
      const adIframeHosts = Services.prefs.getStringPref(
        PREF_AD_IFRAME_HOSTS,
        ""
      );
      if (!matchesAdIframeHost(win.location?.hostname || "", adIframeHosts)) {
        return;
      }
    }

    this.#runTasks(doc, win, isTopFrame);

    if (!this.#observer || this.#observedRoot !== root) {
      this.#disconnectObserver();
      this.#observedRoot = root;
      this.#observer = new win.MutationObserver(() => {
        this.#runTasks(doc, win, isTopFrame);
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
        this.#trySkipVideoAds(doc, win, isTopFrame);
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

  #isTopWindow(win) {
    try {
      return win === win.top;
    } catch {
      return false;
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

  #runTasks(doc, win, isTopFrame) {
    if (
      isTopFrame &&
      Services.prefs.getBoolPref(PREF_HLS_REWRITE_ENABLED, false)
    ) {
      this.#syncQualityUI(doc, win);
    }
    if (Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
      this.#trySkipVideoAds(doc, win, isTopFrame);
    }
  }

  #getNormalizedText(el) {
    return (el?.textContent || "").trim().replace(/\s+/g, " ");
  }

  #getCleanQualityLabel(item) {
    if (item?.dataset?.polarisQuality) {
      return item.dataset.polarisQuality;
    }
    const clone = item?.cloneNode?.(true);
    if (!clone) {
      return this.#getNormalizedText(item);
    }
    for (const badge of clone.querySelectorAll(
      ".polaris-quality-badge, .pzp-ui-setting-quality-item__prefix, .pzp-ui-setting-quality-item__badge, em"
    )) {
      badge.remove();
    }
    return this.#getNormalizedText(clone).replace(/\bDirect\b/gi, "").trim();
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

  #rewriteQualityNodes(doc, win, pairs) {
    const listItems = [...doc.querySelectorAll(QUALITY_LIST_SELECTOR)];
    const introEls = [...doc.querySelectorAll(QUALITY_INTRO_SELECTOR)];
    if (!listItems.length && !introEls.length) {
      return { listItems, introEls };
    }

    const NodeFilterRef = win.NodeFilter || { SHOW_TEXT: 4 };

    for (const item of listItems) {
      if (item.dataset.polarisRewritten !== "1") {
        let matchedReplace = "";
        const walker = doc.createTreeWalker(item, NodeFilterRef.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue;
          if (!text) {
            continue;
          }
          for (const { searchStr, replaceStr } of pairs) {
            if (!text.includes(searchStr)) {
              continue;
            }
            node.nodeValue = text.replaceAll(searchStr, replaceStr);
            matchedReplace = replaceStr;
            break;
          }
        }

        if (matchedReplace) {
          const existingBadge = item.querySelector(
            ".pzp-ui-setting-quality-item__prefix, .pzp-ui-setting-quality-item__badge, em, .polaris-quality-badge"
          );
          if (existingBadge) {
            existingBadge.textContent = "Direct";
          } else {
            const badge = doc.createElement("span");
            badge.className = "polaris-quality-badge";
            badge.style.cssText =
              "margin-left:4px;font-size:11px;opacity:0.8;";
            badge.textContent = "Direct";
            item.appendChild(badge);
          }
          item.dataset.polarisRewritten = "1";
          item.dataset.polarisQuality = matchedReplace;
        }
      }

      if (!this.#boundItems.has(item)) {
        this.#boundItems.add(item);
        const saveSelection = () => {
          if (this.#isAutoRestoring) {
            return;
          }
          const label = this.#getCleanQualityLabel(item);
          if (!label) {
            return;
          }
          try {
            win.localStorage?.setItem(STORAGE_KEY, label);
          } catch {}
        };
        item.addEventListener("click", saveSelection);
        item.addEventListener("keydown", event => {
          if (event.key === "Enter") {
            saveSelection();
          }
        });
      }
    }

    for (const introEl of introEls) {
      const walker = doc.createTreeWalker(introEl, NodeFilterRef.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const text = node.nodeValue;
        if (!text) {
          continue;
        }
        for (const { searchStr, replaceStr } of pairs) {
          if (text.includes(searchStr)) {
            node.nodeValue = text.replaceAll(searchStr, replaceStr);
          }
        }
      }
    }

    return { listItems, introEls };
  }

  #findTargetQualityItem(listItems, savedQuality, pairs) {
    const primaryReplace = pairs[0]?.replaceStr || "";
    const rewrittenMatches = listItems.filter(
      item =>
        item.dataset.polarisRewritten === "1" &&
        (!savedQuality ||
          item.dataset.polarisQuality === savedQuality ||
          savedQuality === primaryReplace)
    );
    if (
      rewrittenMatches.length &&
      (!savedQuality || savedQuality === primaryReplace)
    ) {
      return rewrittenMatches[0];
    }

    if (savedQuality) {
      const exactMatch = listItems.find(
        item => this.#getCleanQualityLabel(item) === savedQuality
      );
      if (exactMatch) {
        return exactMatch;
      }
      return (
        listItems.find(item =>
          this.#getNormalizedText(item).includes(savedQuality)
        ) || null
      );
    }

    return rewrittenMatches[0] || null;
  }

  #selectQualityItem(doc, win, targetItem, toggleBtn) {
    if (!targetItem) {
      return;
    }
    const isChecked =
      targetItem.getAttribute("aria-checked") === "true" ||
      targetItem.getAttribute("aria-selected") === "true";
    if (!isChecked) {
      targetItem.dispatchEvent(
        new win.KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
        })
      );
    }
    const btn = toggleBtn || doc.querySelector(SETTING_TOGGLE_SELECTOR);
    if (btn && btn.getAttribute("aria-expanded") === "true") {
      btn.click();
    }
  }

  #syncQualityUI(doc, win) {
    if (this.#isSyncing) {
      return;
    }

    const pairs = parseRewriteRules(
      Services.prefs.getStringPref(PREF_HLS_REWRITE_RULES, "")
    );
    if (!pairs.length) {
      return;
    }

    const currentPath = win.location?.pathname || "";
    if (this.#restoredPath !== null && this.#restoredPath !== currentPath) {
      this.#restoredPath = null;
      this.#restoreAttempts = 0;
    }

    this.#isSyncing = true;
    try {
      const { listItems, introEls } = this.#rewriteQualityNodes(
        doc,
        win,
        pairs
      );

      if (this.#restoredPath === currentPath || this.#isAutoRestoring) {
        return;
      }

      const mainVideo = doc.querySelector(MAIN_VIDEO_SELECTOR);
      if (!mainVideo) {
        return;
      }

      if (mainVideo.readyState < 3) {
        if (!this.#boundVideos.has(mainVideo)) {
          this.#boundVideos.add(mainVideo);
          mainVideo.addEventListener(
            "canplay",
            () => {
              this.#runTasks(doc, win, true);
            },
            { once: true }
          );
        }
        return;
      }

      let savedQuality = "";
      try {
        savedQuality = win.localStorage?.getItem(STORAGE_KEY) || "";
      } catch {}
      const desiredQuality = savedQuality || pairs[0].replaceStr;

      if (listItems.length) {
        const targetItem = this.#findTargetQualityItem(
          listItems,
          desiredQuality,
          pairs
        );
        if (targetItem) {
          this.#isAutoRestoring = true;
          try {
            this.#restoredPath = currentPath;
            this.#selectQualityItem(doc, win, targetItem, null);
          } finally {
            this.#isAutoRestoring = false;
          }
          return;
        }
      }

      const toggleBtn = doc.querySelector(SETTING_TOGGLE_SELECTOR);
      const introEl = introEls[0] || doc.querySelector(QUALITY_INTRO_SELECTOR);
      if (!toggleBtn && !introEl) {
        this.#restoreAttempts++;
        if (this.#restoreAttempts >= MAX_RESTORE_ATTEMPTS) {
          this.#restoredPath = currentPath;
        }
        return;
      }

      this.#isAutoRestoring = true;
      this.#restoredPath = currentPath;

      const openQualityPane = () => {
        try {
          const intro = doc.querySelector(QUALITY_INTRO_SELECTOR);
          if (intro) {
            intro.click();
          }
        } catch {}

        win.setTimeout(() => {
          try {
            const { listItems: paneItems } = this.#rewriteQualityNodes(
              doc,
              win,
              pairs
            );
            const targetItem = this.#findTargetQualityItem(
              paneItems,
              desiredQuality,
              pairs
            );
            if (targetItem) {
              this.#selectQualityItem(doc, win, targetItem, toggleBtn);
            } else if (
              toggleBtn &&
              toggleBtn.getAttribute("aria-expanded") === "true"
            ) {
              toggleBtn.click();
            }
          } catch {} finally {
            this.#isAutoRestoring = false;
          }
        }, MENU_STEP_DELAY_MS);
      };

      if (toggleBtn && toggleBtn.getAttribute("aria-expanded") !== "true") {
        toggleBtn.click();
        win.setTimeout(openQualityPane, MENU_STEP_DELAY_MS);
      } else {
        openQualityPane();
      }
    } catch {} finally {
      this.#isSyncing = false;
    }
  }

  #forceSkipVideo(video) {
    try {
      if (!video.muted) {
        video.muted = true;
      }
      try {
        if (video.playbackRate !== 16) {
          video.playbackRate = 16;
        }
      } catch {
        try {
          video.playbackRate = 8;
        } catch {}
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

  #trySkipVideoAds(doc, win, isTopFrame) {
    try {
      if (!isTopFrame) {
        for (const video of doc.querySelectorAll("video")) {
          this.#forceSkipVideo(video);
        }
        for (const btn of doc.querySelectorAll(IFRAME_SKIP_BUTTON_SELECTORS)) {
          if (!btn.disabled && this.#isElementVisible(btn, win)) {
            btn.click();
          }
        }
        return;
      }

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
          video.matches(MAIN_VIDEO_SELECTOR) && src.startsWith("blob:");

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
        this.#forceSkipVideo(video);
      }

      for (const btn of doc.querySelectorAll(AD_SKIP_BUTTON_SELECTORS)) {
        if (!btn.disabled && this.#isElementVisible(btn, win)) {
          btn.click();
        }
      }
    } catch {}
  }
}
