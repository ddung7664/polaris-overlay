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

const AD_CONTAINER_SELECTORS =
  '[class*="ad_container"], [class*="ad-container"], [data-ad], .pzp-pc-ad-container';
const AD_CONTAINER_OR_SKIP_SELECTORS = `${AD_CONTAINER_SELECTORS}, [class*="skip"]`;
const AD_SKIP_CLASS_SELECTORS =
  '.pzp-pc-ad-skip-button, button[class*="ad-skip"], button[class*="skip_btn"], .btn_skip, button[class*="skip"], [role="button"][class*="skip"], div[class*="skip"], span[class*="skip"]';
const AD_POLL_INTERVAL_MS = 150;
const MUTATION_THROTTLE_MS = 100;
const MENU_STEP_DELAY_MS = 80;
const MAX_RESTORE_ATTEMPTS = 10;

function normalizeQualityText(text) {
  const normalized = (text || "").trim().replace(/\s+/g, " ");
  if (!normalized) {
    return "";
  }
  const resMatch = normalized.match(/\b(\d{3,4}p)\b/i);
  if (resMatch) {
    return resMatch[1].toLowerCase();
  }
  return normalized.replace(/\bDirect\b/gi, "").trim().replace(/\s+/g, " ");
}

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
        replaceStr,
        normalizedReplace: normalizeQualityText(replaceStr),
      });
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
 * 1) Quality UI label sync, "Direct" badge marking, and one-time
 *    readyState-gated auto-restore + normalized "quality-text" persistence
 *    in top frames
 * 2) All-frame pre-roll / mid-roll HTML5 media ad auto-skip using capture
 *    play/loadedmetadata listeners, MutationObserver, and polling without
 *    network blocking
 */
export class PolarisMediaOptimizerChild extends JSWindowActorChild {
  #observer = null;
  #observedRoot = null;
  #adTimerId = null;
  #mutationTimerId = null;
  #mediaListenersAttached = false;
  #onMediaEvent = null;
  #boundItems = new WeakSet();
  #boundVideos = new WeakSet();
  #restoredUrl = null;
  #hasRestoredQuality = false;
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
    if (!isTopFrame && !skipEnabled) {
      return;
    }

    const isAdIframeHost =
      !isTopFrame &&
      matchesAdIframeHost(
        win.location?.hostname || "",
        Services.prefs.getStringPref(PREF_AD_IFRAME_HOSTS, "")
      );

    this.#runTasks(doc, win, isTopFrame, isAdIframeHost);

    if (!this.#observer || this.#observedRoot !== root) {
      this.#disconnectObserver();
      this.#observedRoot = root;
      this.#observer = new win.MutationObserver(() => {
        this.#scheduleTasks(doc, win, isTopFrame, isAdIframeHost);
      });
      this.#observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    if (skipEnabled) {
      if (!this.#mediaListenersAttached) {
        this.#mediaListenersAttached = true;
        this.#onMediaEvent = mediaEvent => {
          if (!Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
            return;
          }
          this.#handleCapturedMediaEvent(
            mediaEvent,
            doc,
            win,
            isTopFrame,
            isAdIframeHost
          );
        };
        win.addEventListener("play", this.#onMediaEvent, true);
        win.addEventListener("loadedmetadata", this.#onMediaEvent, true);
      }

      if (!this.#adTimerId) {
        this.#adTimerId = win.setInterval(() => {
          if (!Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
            return;
          }
          this.#trySkipVideoAds(doc, win, isTopFrame, isAdIframeHost);
        }, AD_POLL_INTERVAL_MS);
      }
    }
  }

  didDestroy() {
    this.#disconnectObserver();
    if (this.#mutationTimerId) {
      try {
        this.contentWindow?.clearTimeout(this.#mutationTimerId);
      } catch {}
      this.#mutationTimerId = null;
    }
    if (this.#adTimerId) {
      try {
        this.contentWindow?.clearInterval(this.#adTimerId);
      } catch {}
      this.#adTimerId = null;
    }
    if (this.#mediaListenersAttached && this.#onMediaEvent) {
      try {
        this.contentWindow?.removeEventListener(
          "play",
          this.#onMediaEvent,
          true
        );
        this.contentWindow?.removeEventListener(
          "loadedmetadata",
          this.#onMediaEvent,
          true
        );
      } catch {}
      this.#mediaListenersAttached = false;
      this.#onMediaEvent = null;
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

  #scheduleTasks(doc, win, isTopFrame, isAdIframeHost) {
    if (this.#mutationTimerId) {
      return;
    }
    this.#mutationTimerId = win.setTimeout(() => {
      this.#mutationTimerId = null;
      this.#runTasks(doc, win, isTopFrame, isAdIframeHost);
    }, MUTATION_THROTTLE_MS);
  }

  #runTasks(doc, win, isTopFrame, isAdIframeHost) {
    if (
      isTopFrame &&
      Services.prefs.getBoolPref(PREF_HLS_REWRITE_ENABLED, false)
    ) {
      this.#syncQualityUI(doc, win);
    }
    if (Services.prefs.getBoolPref(PREF_PREROLL_SKIP_ENABLED, false)) {
      this.#trySkipVideoAds(doc, win, isTopFrame, isAdIframeHost);
    }
  }

  #getCleanQualityLabel(item) {
    if (item?.dataset?.polarisQuality) {
      return normalizeQualityText(item.dataset.polarisQuality);
    }
    const clone = item?.cloneNode?.(true);
    if (!clone) {
      return normalizeQualityText(item?.textContent || "");
    }
    for (const badge of clone.querySelectorAll(
      ".polaris-quality-badge, .pzp-ui-setting-quality-item__prefix, .pzp-ui-setting-quality-item__badge, em"
    )) {
      badge.remove();
    }
    return normalizeQualityText(clone.textContent);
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
        let matchedQuality = "";
        const walker = doc.createTreeWalker(item, NodeFilterRef.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const text = node.nodeValue;
          if (!text) {
            continue;
          }
          for (const { searchStr, replaceStr, normalizedReplace } of pairs) {
            if (!text.includes(searchStr)) {
              continue;
            }
            node.nodeValue = text.replaceAll(searchStr, replaceStr);
            matchedQuality = normalizedReplace || normalizeQualityText(replaceStr);
            break;
          }
        }

        if (matchedQuality) {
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
          item.dataset.polarisQuality = matchedQuality;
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
    const normalizedSaved = normalizeQualityText(savedQuality);
    const primaryQuality =
      pairs[0]?.normalizedReplace || normalizeQualityText(pairs[0]?.replaceStr);

    const rewrittenMatches = listItems.filter(
      item => item.dataset.polarisRewritten === "1"
    );
    if (
      rewrittenMatches.length &&
      (!normalizedSaved || normalizedSaved === primaryQuality)
    ) {
      return rewrittenMatches[0];
    }

    if (normalizedSaved) {
      const exactMatch = listItems.find(
        item => this.#getCleanQualityLabel(item) === normalizedSaved
      );
      if (exactMatch) {
        return exactMatch;
      }
      return (
        listItems.find(item =>
          this.#getCleanQualityLabel(item).includes(normalizedSaved)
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
    if (this.#restoredUrl !== currentPath) {
      this.#restoredUrl = currentPath;
      this.#hasRestoredQuality = false;
      this.#restoreAttempts = 0;
    }

    const hasQualityNodes = Boolean(
      doc.querySelector(QUALITY_LIST_SELECTOR) ||
        doc.querySelector(QUALITY_INTRO_SELECTOR)
    );
    if (this.#hasRestoredQuality && !hasQualityNodes) {
      return;
    }

    this.#isSyncing = true;
    try {
      const { listItems, introEls } = hasQualityNodes
        ? this.#rewriteQualityNodes(doc, win, pairs)
        : { listItems: [], introEls: [] };

      if (this.#hasRestoredQuality || this.#isAutoRestoring) {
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
              this.#runTasks(doc, win, true, false);
            },
            { once: true }
          );
        }
        return;
      }

      let rawSaved = "";
      try {
        rawSaved = win.localStorage?.getItem(STORAGE_KEY) || "";
      } catch {}
      const desiredQuality =
        normalizeQualityText(rawSaved) ||
        pairs[0]?.normalizedReplace ||
        normalizeQualityText(pairs[0]?.replaceStr);

      if (listItems.length) {
        const targetItem = this.#findTargetQualityItem(
          listItems,
          desiredQuality,
          pairs
        );
        if (targetItem) {
          this.#isAutoRestoring = true;
          try {
            this.#hasRestoredQuality = true;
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
          this.#hasRestoredQuality = true;
        }
        return;
      }

      this.#isAutoRestoring = true;
      this.#hasRestoredQuality = true;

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

  #hasVisibleAdDom(doc, win, rootScope) {
    const scope = rootScope || doc;
    for (const el of scope.querySelectorAll(AD_CONTAINER_OR_SKIP_SELECTORS)) {
      if (el.tagName !== "A" && this.#isElementVisible(el, win)) {
        return true;
      }
    }
    return false;
  }

  #hasNearbyAdContainer(video, doc, win) {
    const ancestorAd = video.closest(AD_CONTAINER_SELECTORS);
    if (ancestorAd && this.#isElementVisible(ancestorAd, win)) {
      return true;
    }
    const parent = video.parentElement;
    const siblingScope = parent?.parentElement || parent;
    if (siblingScope) {
      return this.#hasVisibleAdDom(doc, win, siblingScope);
    }
    return false;
  }

  #isAdVideo(video, doc, win, isTopFrame, isAdIframeHost, docAdContainerVisible) {
    if (!video || video.tagName !== "VIDEO") {
      return false;
    }
    const src = video.currentSrc || video.src || "";
    const isMainPlayerStream =
      video.matches(MAIN_VIDEO_SELECTOR) && src.startsWith("blob:");

    if (!isTopFrame) {
      if (isAdIframeHost) {
        return true;
      }
      if (
        !isMainPlayerStream ||
        docAdContainerVisible ||
        this.#hasNearbyAdContainer(video, doc, win)
      ) {
        return true;
      }
      return false;
    }

    const nearbyAdDom =
      docAdContainerVisible || this.#hasNearbyAdContainer(video, doc, win);
    if (isMainPlayerStream && !nearbyAdDom) {
      return false;
    }
    if (src && !src.startsWith("blob:")) {
      return true;
    }
    return nearbyAdDom;
  }

  #hasVisibleStrictAdContainer(doc, win) {
    for (const el of doc.querySelectorAll(AD_CONTAINER_SELECTORS)) {
      if (this.#isElementVisible(el, win)) {
        return true;
      }
    }
    return false;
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

  #clickSkipButtons(doc, win) {
    const clicked = new Set();
    for (const btn of doc.querySelectorAll(AD_SKIP_CLASS_SELECTORS)) {
      if (!btn.disabled && this.#isElementVisible(btn, win)) {
        clicked.add(btn);
        btn.click();
      }
    }
    for (const btn of doc.querySelectorAll("button")) {
      if (clicked.has(btn) || btn.disabled || !this.#isElementVisible(btn, win)) {
        continue;
      }
      const text = (btn.textContent || "").trim();
      if (/skip/i.test(text) || text.includes("건너뛰기")) {
        btn.click();
      }
    }
  }

  #handleCapturedMediaEvent(event, doc, win, isTopFrame, isAdIframeHost) {
    try {
      const target = event?.target;
      if (!target || target.tagName !== "VIDEO") {
        return;
      }
      const docAdContainerVisible = this.#hasVisibleStrictAdContainer(doc, win);
      if (
        this.#isAdVideo(
          target,
          doc,
          win,
          isTopFrame,
          isAdIframeHost,
          docAdContainerVisible
        )
      ) {
        this.#forceSkipVideo(target);
        this.#clickSkipButtons(doc, win);
      }
    } catch {}
  }

  #trySkipVideoAds(doc, win, isTopFrame, isAdIframeHost) {
    try {
      const docAdContainerVisible = this.#hasVisibleStrictAdContainer(doc, win);
      let foundAd = docAdContainerVisible;

      for (const video of doc.querySelectorAll("video")) {
        if (
          this.#isAdVideo(
            video,
            doc,
            win,
            isTopFrame,
            isAdIframeHost,
            docAdContainerVisible
          )
        ) {
          foundAd = true;
          this.#forceSkipVideo(video);
        }
      }

      if (foundAd || !isTopFrame) {
        this.#clickSkipButtons(doc, win);
      }
    } catch {}
  }
}
