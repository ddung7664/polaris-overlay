/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { Preferences } from "chrome://global/content/preferences/Preferences.mjs";
import { SettingGroupManager } from "chrome://browser/content/preferences/config/SettingGroupManager.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AddonManager: "resource://gre/modules/AddonManager.sys.mjs",
  MigrationUtils: "resource:///modules/MigrationUtils.sys.mjs",
  PolarisTender: "resource:///modules/PolarisTender.sys.mjs",
});

const BUILTIN_BLOCKER_ID = "uBlock0@raymondhill.net";

const MEDIA_TOGGLE_PREFS = {
  hlsUriRewrite: "polaris.media.hls_uri_rewrite.enabled",
  adShield: "polaris.media.ad_shield.enabled",
  p2pDisable: "polaris.media.p2p_disable.enabled",
  playerTools: "polaris.media.player_tools.enabled",
  errorAutoreload: "polaris.media.error_autoreload.enabled",
  autoRewardClick: "polaris.media.auto_reward_click.enabled",
};

const PREF_HLS_REWRITE_RULES = "polaris.media.hls_uri_rewrite.rules";
const PREF_SITE_HOOKS_CONFIG = "polaris.media.site_hooks.config";
const PREF_MEDIA_BLOCK_RULES = "polaris.media.media_block_rules";

function parseJsonPref(prefId, fallback) {
  const raw = Services.prefs.getStringPref(prefId, "").trim();
  if (!raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function buildRulesPayloadFromPrefs() {
  const toggles = {};
  for (const [key, prefId] of Object.entries(MEDIA_TOGGLE_PREFS)) {
    toggles[key] = Services.prefs.getBoolPref(prefId, false);
  }
  return {
    version: 1,
    toggles,
    hlsUriRewriteRules: parseJsonPref(PREF_HLS_REWRITE_RULES, []),
    siteHooksConfig: parseJsonPref(PREF_SITE_HOOKS_CONFIG, {}),
    mediaBlockRules: parseJsonPref(PREF_MEDIA_BLOCK_RULES, []),
  };
}

function applyRulesPayloadToPrefs(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Root JSON must be an object.");
  }

  if (payload.toggles && typeof payload.toggles === "object") {
    for (const [key, prefId] of Object.entries(MEDIA_TOGGLE_PREFS)) {
      if (typeof payload.toggles[key] === "boolean") {
        const pref = Preferences.get(prefId);
        if (pref) {
          pref.value = payload.toggles[key];
        } else {
          Services.prefs.setBoolPref(prefId, payload.toggles[key]);
        }
      }
    }
  }

  if ("hlsUriRewriteRules" in payload) {
    const val = payload.hlsUriRewriteRules;
    const serialized =
      typeof val === "string"
        ? val
        : Array.isArray(val) && val.length === 0
          ? ""
          : JSON.stringify(val ?? []);
    Services.prefs.setStringPref(PREF_HLS_REWRITE_RULES, serialized);
  }

  if ("siteHooksConfig" in payload) {
    const val = payload.siteHooksConfig;
    const serialized =
      typeof val === "string" ? val : JSON.stringify(val ?? {});
    Services.prefs.setStringPref(PREF_SITE_HOOKS_CONFIG, serialized);
  }

  if ("mediaBlockRules" in payload) {
    const val = payload.mediaBlockRules;
    const serialized =
      typeof val === "string" ? val : JSON.stringify(val ?? []);
    Services.prefs.setStringPref(PREF_MEDIA_BLOCK_RULES, serialized);
  }
}

function parseSiteHooksObject() {
  const parsed = parseJsonPref(PREF_SITE_HOOKS_CONFIG, {});
  if (Array.isArray(parsed)) {
    return parsed[0] && typeof parsed[0] === "object" ? parsed[0] : {};
  }
  return parsed && typeof parsed === "object" ? parsed : {};
}

function saveSiteHooksPatch(patchObj) {
  const current = parseJsonPref(PREF_SITE_HOOKS_CONFIG, {});
  if (Array.isArray(current)) {
    const first =
      current[0] && typeof current[0] === "object" ? { ...current[0] } : {};
    Object.assign(first, patchObj);
    const next = [first, ...current.slice(1)];
    Services.prefs.setStringPref(PREF_SITE_HOOKS_CONFIG, JSON.stringify(next));
  } else {
    const base =
      current && typeof current === "object" ? { ...current } : {};
    Object.assign(base, patchObj);
    Services.prefs.setStringPref(PREF_SITE_HOOKS_CONFIG, JSON.stringify(base));
  }
}

function getFeatureRuleDefs(isKo) {
  return [
    {
      id: "hlsRewrite",
      title: isKo
        ? "1. HLS 매니페스트 경로 치환 규칙"
        : "1. HLS Manifest Path Rewrite Rules",
      desc: isKo
        ? "polaris.media.hls_uri_rewrite.rules (세미콜론으로 구분된 도메인,찾을문자열,바꿀문자열)"
        : "polaris.media.hls_uri_rewrite.rules (semicolon-separated host,from,to)",
      rows: 3,
      isText: true,
      load: () => Services.prefs.getStringPref(PREF_HLS_REWRITE_RULES, ""),
      save: raw => {
        Services.prefs.setStringPref(PREF_HLS_REWRITE_RULES, raw.trim());
      },
    },
    {
      id: "adShield",
      title: isKo
        ? "2. 스트리밍 광고 차단 및 감지 우회 규칙"
        : "2. Streaming Ad Shield & Detection Bypass Rules",
      desc: isKo
        ? "대상 호스트(hosts), 광고 모의 응답(adMock*), JSON 패치(jsonPatches), 채팅 필터(wsFilter), DOM 스킵(dom, dismissButtons)"
        : "Target hosts, adMock*, jsonPatches, wsFilter, dom, and dismissButtons",
      rows: 7,
      load: () => {
        const s = parseSiteHooksObject();
        return {
          hosts: s.hosts ?? [],
          adMockSubstrings: s.adMockSubstrings ?? [],
          adMockResponse: s.adMockResponse ?? null,
          jsonPatches: s.jsonPatches ?? [],
          wsFilter: s.wsFilter ?? null,
          dom: s.dom ?? {},
          dismissButtons: s.dismissButtons ?? [],
        };
      },
      save: parsed => {
        saveSiteHooksPatch({
          hosts: parsed.hosts ?? [],
          adMockSubstrings: parsed.adMockSubstrings ?? [],
          adMockResponse: parsed.adMockResponse ?? null,
          jsonPatches: parsed.jsonPatches ?? [],
          wsFilter: parsed.wsFilter ?? null,
          dom: parsed.dom ?? {},
          dismissButtons: parsed.dismissButtons ?? [],
        });
      },
    },
    {
      id: "p2pDisable",
      title: isKo
        ? "3. 스트리밍 P2P 그리드 비활성화 규칙"
        : "3. Streaming P2P Grid Disable Rules",
      desc: isKo
        ? "메타데이터 P2P 제거 대상(p2pMetadataSubstrings) 및 네트워크 미디어 차단 규칙(mediaBlockRules)"
        : "p2pMetadataSubstrings and network mediaBlockRules",
      rows: 5,
      load: () => {
        const s = parseSiteHooksObject();
        return {
          p2pMetadataSubstrings: s.p2pMetadataSubstrings ?? [],
          mediaBlockRules: parseJsonPref(PREF_MEDIA_BLOCK_RULES, []),
        };
      },
      save: parsed => {
        saveSiteHooksPatch({
          p2pMetadataSubstrings: parsed.p2pMetadataSubstrings ?? [],
        });
        Services.prefs.setStringPref(
          PREF_MEDIA_BLOCK_RULES,
          JSON.stringify(parsed.mediaBlockRules ?? [])
        );
      },
    },
    {
      id: "playerTools",
      title: isKo
        ? "4. 라이브 플레이어 도구 모음 규칙"
        : "4. Live Player Tools Rules",
      desc: isKo
        ? "플레이어 컨테이너 셀렉터, 캡처/실시간 이동 버튼 라벨(playerTools)"
        : "playerTools selectors and button labels",
      rows: 5,
      load: () => {
        const s = parseSiteHooksObject();
        return s.playerTools ?? {};
      },
      save: parsed => {
        saveSiteHooksPatch({ playerTools: parsed });
      },
    },
    {
      id: "errorAutoreload",
      title: isKo
        ? "5. 스트리밍 재생 오류 자동 복구 규칙"
        : "5. Playback Error Auto-Recovery Rules",
      desc: isKo
        ? "오류 팝업 셀렉터 및 감지 문구 목록(errorReload)"
        : "errorReload dialog selectors and error messages",
      rows: 5,
      load: () => {
        const s = parseSiteHooksObject();
        return s.errorReload ?? {};
      },
      save: parsed => {
        saveSiteHooksPatch({ errorReload: parsed });
      },
    },
    {
      id: "autoReward",
      title: isKo
        ? "6. 시청 보상 자동 클릭 규칙"
        : "6. Viewer Reward Auto-Click Rules",
      desc: isKo
        ? "보상 버튼 셀렉터 및 텍스트 키워드(autoReward)"
        : "autoReward button selector and text keyword",
      rows: 4,
      load: () => {
        const s = parseSiteHooksObject();
        return s.autoReward ?? {};
      },
      save: parsed => {
        saveSiteHooksPatch({ autoReward: parsed });
      },
    },
  ];
}

function getEditorStrings() {
  const isKo = Services.locale.appLocaleAsBCP47.toLowerCase().startsWith("ko");
  if (isKo) {
    return {
      isKo: true,
      saveFeature: "이 규칙 저장",
      importBtn: "전체 JSON 가져오기",
      exportBtn: "전체 JSON 내보내기",
      resetBtn: "기본값으로 초기화",
      featureSaved: "규칙이 저장되어 즉시 반영되었습니다.",
      imported: "전체 JSON 규칙 파일을 불러와 적용했습니다.",
      exported: "현재 적용 중인 전체 규칙을 JSON 파일로 내보냈습니다.",
      resetDone: "모든 미디어 규칙을 기본값으로 초기화했습니다.",
      invalidJson: "JSON 형식이 올바르지 않습니다: ",
      fileError: "파일 처리 중 오류가 발생했습니다: ",
      pickImportTitle: "미디어 규칙 JSON 가져오기",
      pickExportTitle: "미디어 규칙 JSON 내보내기",
    };
  }
  return {
    isKo: false,
    saveFeature: "Save Rule",
    importBtn: "Import All JSON",
    exportBtn: "Export All JSON",
    resetBtn: "Reset to Defaults",
    featureSaved: "Rule saved and applied.",
    imported: "Imported and applied all rules from JSON file.",
    exported: "Exported all current rules to JSON file.",
    resetDone: "All media rules reset to defaults.",
    invalidJson: "Invalid JSON: ",
    fileError: "File error: ",
    pickImportTitle: "Import Media Rules JSON",
    pickExportTitle: "Export Media Rules JSON",
  };
}

class PolarisMediaRulesEditor extends HTMLElement {
  #built = false;
  #sections = new Map();
  #statusEl;
  #prefObserver = null;

  connectedCallback() {
    if (!this.#built) {
      this.#built = true;
      this.#render();
    }
    if (!this.#prefObserver) {
      this.#prefObserver = {
        observe: (_subject, topic) => {
          if (topic === "nsPref:changed") {
            this.#loadFromPrefs(true);
          }
        },
      };
      Services.prefs.addObserver("polaris.media.", this.#prefObserver);
    }
    this.#loadFromPrefs();
  }

  disconnectedCallback() {
    if (this.#prefObserver) {
      try {
        Services.prefs.removeObserver("polaris.media.", this.#prefObserver);
      } catch {}
      this.#prefObserver = null;
    }
  }

  #render() {
    const s = getEditorStrings();
    const defs = getFeatureRuleDefs(s.isKo);
    const doc = this.ownerDocument;
    const XHTML_NS = "http://www.w3.org/1999/xhtml";

    this.textContent = "";
    this.style.display = "block";
    this.style.width = "100%";
    this.style.marginTop = "8px";

    const wrap = doc.createElementNS(XHTML_NS, "div");
    wrap.style.display = "flex";
    wrap.style.flexDirection = "column";
    wrap.style.gap = "14px";
    wrap.style.width = "100%";

    this.#sections.clear();

    for (const def of defs) {
      const card = doc.createElementNS(XHTML_NS, "div");
      card.style.display = "flex";
      card.style.flexDirection = "column";
      card.style.gap = "6px";
      card.style.padding = "10px 12px";
      card.style.borderRadius = "6px";
      card.style.border =
        "1px solid var(--in-content-box-border-color, #cfcfd8)";

      const header = doc.createElementNS(XHTML_NS, "div");
      header.style.display = "flex";
      header.style.justifyContent = "space-between";
      header.style.alignItems = "center";
      header.style.gap = "8px";

      const title = doc.createElementNS(XHTML_NS, "strong");
      title.textContent = def.title;
      title.style.fontSize = "13px";

      const badge = doc.createElementNS(XHTML_NS, "span");
      badge.style.fontSize = "11px";
      badge.style.color = "GrayText";
      badge.style.marginInlineStart = "6px";
      title.append(badge);

      const saveBtn = doc.createElementNS(XHTML_NS, "button");
      saveBtn.type = "button";
      saveBtn.textContent = s.saveFeature;
      saveBtn.addEventListener("click", () => this.#handleSaveFeature(def));

      header.append(title, saveBtn);

      const desc = doc.createElementNS(XHTML_NS, "div");
      desc.textContent = def.desc;
      desc.style.fontSize = "12px";
      desc.style.color = "GrayText";

      const textarea = doc.createElementNS(XHTML_NS, "textarea");
      textarea.setAttribute("spellcheck", "false");
      textarea.rows = def.rows;
      textarea.style.width = "100%";
      textarea.style.boxSizing = "border-box";
      textarea.style.fontFamily =
        "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      textarea.style.fontSize = "12px";
      textarea.style.lineHeight = "1.4";
      textarea.style.padding = "8px";
      textarea.style.resize = "vertical";
      textarea.style.color = "CanvasText";
      textarea.style.backgroundColor = "Field";

      const entry = { def, textarea, badge, dirty: false };
      textarea.addEventListener("input", () => {
        entry.dirty = true;
      });

      card.append(header, desc, textarea);
      wrap.append(card);
      this.#sections.set(def.id, entry);
    }

    const actions = doc.createElementNS(XHTML_NS, "div");
    actions.style.display = "flex";
    actions.style.flexWrap = "wrap";
    actions.style.gap = "8px";
    actions.style.alignItems = "center";
    actions.style.paddingTop = "4px";

    const makeBtn = (label, isPrimary, handler) => {
      const btn = doc.createElementNS(XHTML_NS, "button");
      btn.type = "button";
      btn.textContent = label;
      if (isPrimary) {
        btn.className = "primary";
      }
      btn.addEventListener("click", handler);
      return btn;
    };

    actions.append(
      makeBtn(s.importBtn, true, () => this.#handleImport()),
      makeBtn(s.exportBtn, false, () => this.#handleExport()),
      makeBtn(s.resetBtn, false, () => this.#handleReset())
    );

    const statusEl = doc.createElementNS(XHTML_NS, "div");
    statusEl.style.fontSize = "12px";
    statusEl.style.minHeight = "18px";

    wrap.append(actions, statusEl);
    this.append(wrap);

    this.#statusEl = statusEl;
  }

  #setStatus(message, isError = false) {
    if (!this.#statusEl) {
      return;
    }
    this.#statusEl.textContent = message || "";
    this.#statusEl.style.color = isError
      ? "var(--in-content-error-text-color, #c50042)"
      : "var(--in-content-deemphasized-text, #666)";
  }

  #loadFromPrefs(skipDirty = false) {
    try {
      for (const entry of this.#sections.values()) {
        if (skipDirty && entry.dirty) {
          continue;
        }
        const rawVal = entry.def.load();
        const text = entry.def.isText
          ? String(rawVal ?? "")
          : JSON.stringify(rawVal, null, 2);
        entry.textarea.textContent = text;
        entry.textarea.value = text;
        entry.dirty = false;
        if (entry.badge) {
          entry.badge.textContent = `(${text.length}자)`;
        }
      }
    } catch (e) {
      this.#setStatus(`Load error: ${e?.message || e}`, true);
    }
  }

  #handleSaveFeature(def) {
    const s = getEditorStrings();
    const entry = this.#sections.get(def.id);
    if (!entry) {
      return;
    }
    try {
      if (def.isText) {
        def.save(entry.textarea.value);
      } else {
        const parsed = JSON.parse(entry.textarea.value || "{}");
        def.save(parsed);
      }
      entry.dirty = false;
      this.#loadFromPrefs(true);
      this.#setStatus(`[${def.title}] ${s.featureSaved}`, false);
    } catch (e) {
      this.#setStatus(`${s.invalidJson}${e.message}`, true);
    }
  }

  async #handleImport() {
    const s = getEditorStrings();
    try {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(
        Ci.nsIFilePicker
      );
      fp.init(
        window.browsingContext,
        s.pickImportTitle,
        Ci.nsIFilePicker.modeOpen
      );
      fp.appendFilter("JSON (*.json)", "*.json");
      fp.appendFilters(Ci.nsIFilePicker.filterAll);

      const rv = await new Promise(resolve => fp.open(resolve));
      if (rv !== Ci.nsIFilePicker.returnOK || !fp.file) {
        return;
      }

      const raw = await IOUtils.readUTF8(fp.file.path);
      const parsed = JSON.parse(raw);
      applyRulesPayloadToPrefs(parsed);
      this.#loadFromPrefs(false);
      this.#setStatus(s.imported, false);
    } catch (e) {
      this.#setStatus(`${s.fileError}${e.message}`, true);
    }
  }

  async #handleExport() {
    const s = getEditorStrings();
    try {
      const content = JSON.stringify(buildRulesPayloadFromPrefs(), null, 2);
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(
        Ci.nsIFilePicker
      );
      fp.init(
        window.browsingContext,
        s.pickExportTitle,
        Ci.nsIFilePicker.modeSave
      );
      fp.defaultString = "polaris-media-rules.json";
      fp.defaultExtension = "json";
      fp.appendFilter("JSON (*.json)", "*.json");

      const rv = await new Promise(resolve => fp.open(resolve));
      if (
        (rv !== Ci.nsIFilePicker.returnOK &&
          rv !== Ci.nsIFilePicker.returnReplace) ||
        !fp.file
      ) {
        return;
      }

      await IOUtils.writeUTF8(fp.file.path, content + "\n");
      this.#setStatus(s.exported, false);
    } catch (e) {
      this.#setStatus(`${s.fileError}${e.message}`, true);
    }
  }

  #handleReset() {
    const s = getEditorStrings();
    for (const prefId of Object.values(MEDIA_TOGGLE_PREFS)) {
      Services.prefs.clearUserPref(prefId);
    }
    Services.prefs.clearUserPref(PREF_HLS_REWRITE_RULES);
    Services.prefs.clearUserPref(PREF_SITE_HOOKS_CONFIG);
    Services.prefs.clearUserPref(PREF_MEDIA_BLOCK_RULES);
    this.#loadFromPrefs(false);
    this.#setStatus(s.resetDone, false);
  }
}

if (!customElements.get("polaris-media-rules-editor")) {
  customElements.define("polaris-media-rules-editor", PolarisMediaRulesEditor);
}

class PolarisTenderSitesControl extends HTMLElement {
  #initialized = false;
  #sitesContainer = null;
  #browsersRow = null;
  #autoHostsRow = null;
  #prefObserver = {
    observe: () => this.#render(),
  };

  connectedCallback() {
    if (!this.#initialized) {
      this.#initialized = true;
      this.#buildDOM();
    }
    Services.prefs.addObserver("polaris.tender.sites", this.#prefObserver);
    Services.prefs.addObserver("polaris.tender.auto_hosts", this.#prefObserver);
    Services.prefs.addObserver("polaris.tender.enabled", this.#prefObserver);
    this.#render();
  }

  disconnectedCallback() {
    Services.prefs.removeObserver("polaris.tender.sites", this.#prefObserver);
    Services.prefs.removeObserver("polaris.tender.auto_hosts", this.#prefObserver);
    Services.prefs.removeObserver("polaris.tender.enabled", this.#prefObserver);
  }

  #el(tag, attrs = {}, text = "") {
    const node = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else {
        node.setAttribute(k, v);
      }
    }
    if (text) {
      node.textContent = text;
    }
    return node;
  }

  #isKo() {
    return (Services.locale.appLocaleAsBCP47 || "").startsWith("ko");
  }

  #buildDOM() {
    const ko = this.#isKo();
    this.style.display = "block";
    this.style.marginTop = "6px";

    const card = this.#el("div", {
      style: {
        border: "1px solid var(--border-color, rgba(128,128,128,0.28))",
        borderRadius: "8px",
        padding: "12px 14px",
        background: "var(--background-color-box, rgba(128,128,128,0.06))",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      },
    });

    const detectedHeader = this.#el(
      "div",
      {
        style: {
          fontSize: "12px",
          fontWeight: "600",
          opacity: "0.85",
        },
      },
      ko ? "감지된 외부 브라우저" : "Detected external browsers"
    );
    this.#browsersRow = this.#el("div", {
      style: {
        display: "flex",
        flexWrap: "wrap",
        gap: "6px",
      },
    });

    const sitesHeader = this.#el(
      "div",
      {
        style: {
          fontSize: "12px",
          fontWeight: "600",
          opacity: "0.85",
        },
      },
      ko ? "기본 OTT 감지 목록 (Widevine VMP)" : "Built-in OTT sites (Widevine VMP)"
    );
    this.#sitesContainer = this.#el("div", {
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
        gap: "8px",
      },
    });

    this.#autoHostsRow = this.#el("div", {
      style: {
        display: "none",
        flexDirection: "column",
        gap: "6px",
        paddingTop: "8px",
        borderTop: "1px solid var(--border-color, rgba(128,128,128,0.2))",
      },
    });

    card.appendChild(detectedHeader);
    card.appendChild(this.#browsersRow);
    card.appendChild(sitesHeader);
    card.appendChild(this.#sitesContainer);
    card.appendChild(this.#autoHostsRow);
    this.appendChild(card);
  }

  #getSites() {
    const raw = Services.prefs.getStringPref("polaris.tender.sites", "").trim();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // Fallback to default sites.
      }
    }
    return lazy.PolarisTender.getDefaultSites();
  }

  #saveSites(sites) {
    Services.prefs.setStringPref("polaris.tender.sites", JSON.stringify(sites));
  }

  #render() {
    if (!this.#sitesContainer) {
      return;
    }
    const ko = this.#isKo();
    const enabled = Services.prefs.getBoolPref("polaris.tender.enabled", true);

    this.#browsersRow.replaceChildren();
    const browsers = lazy.PolarisTender.getAvailableBrowsers();
    if (!browsers.length) {
      this.#browsersRow.appendChild(
        this.#el(
          "span",
          {
            style: {
              fontSize: "12px",
              opacity: "0.75",
            },
          },
          ko
            ? "감지된 지원 브라우저 없음 (시스템 기본 브라우저 또는 사용자 지정 경로 사용)"
            : "No supported browser detected (uses system default or custom path)"
        )
      );
    } else {
      for (const b of browsers) {
        const chip = this.#el(
          "span",
          {
            title: b.path,
            style: {
              fontSize: "11px",
              padding: "3px 8px",
              borderRadius: "999px",
              background: "var(--button-background-color, rgba(128,128,128,0.14))",
              border: "1px solid var(--border-color, rgba(128,128,128,0.25))",
            },
          },
          `✓ ${b.label}`
        );
        this.#browsersRow.appendChild(chip);
      }
    }

    this.#sitesContainer.replaceChildren();
    const sites = this.#getSites();
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i];
      const label = this.#el("label", {
        style: {
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 8px",
          borderRadius: "6px",
          border: "1px solid var(--border-color, rgba(128,128,128,0.22))",
          cursor: enabled ? "pointer" : "default",
          opacity: enabled ? "1" : "0.55",
          fontSize: "12px",
        },
      });
      const cb = this.#el("input", { type: "checkbox" });
      cb.checked = Boolean(site.enabled);
      cb.disabled = !enabled;
      cb.addEventListener("change", () => {
        const next = this.#getSites();
        if (next[i]) {
          next[i].enabled = cb.checked;
          this.#saveSites(next);
        }
      });

      const textWrap = this.#el("div", {
        style: { display: "flex", flexDirection: "column", minWidth: "0" },
      });
      const nameEl = this.#el("span", { style: { fontWeight: "600" } }, site.name);
      const hostEl = this.#el(
        "span",
        { style: { fontSize: "11px", opacity: "0.7" } },
        (site.hosts || []).join(", ")
      );
      textWrap.appendChild(nameEl);
      textWrap.appendChild(hostEl);
      label.appendChild(cb);
      label.appendChild(textWrap);
      this.#sitesContainer.appendChild(label);
    }

    const autoRaw = Services.prefs.getStringPref("polaris.tender.auto_hosts", "").trim();
    const autoList = autoRaw
      ? autoRaw.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean)
      : [];

    this.#autoHostsRow.replaceChildren();
    if (autoList.length) {
      this.#autoHostsRow.style.display = "flex";
      this.#autoHostsRow.appendChild(
        this.#el(
          "div",
          { style: { fontSize: "12px", fontWeight: "600", opacity: "0.85" } },
          ko ? "항상 자동 열기 허용된 사이트" : "Always auto-open hosts"
        )
      );
      const chipsWrap = this.#el("div", {
        style: { display: "flex", flexWrap: "wrap", gap: "6px" },
      });
      for (const host of autoList) {
        const chip = this.#el("span", {
          style: {
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "11px",
            padding: "2px 8px",
            borderRadius: "999px",
            background: "var(--button-background-color, rgba(128,128,128,0.14))",
          },
        });
        chip.appendChild(this.#el("span", {}, host));
        const rmBtn = this.#el(
          "button",
          {
            type: "button",
            style: {
              border: "none",
              background: "transparent",
              cursor: "pointer",
              padding: "0 2px",
              color: "inherit",
              fontWeight: "700",
            },
          },
          "×"
        );
        rmBtn.addEventListener("click", () => {
          const filtered = autoList.filter(h => h !== host);
          Services.prefs.setStringPref(
            "polaris.tender.auto_hosts",
            filtered.join(", ")
          );
        });
        chip.appendChild(rmBtn);
        chipsWrap.appendChild(chip);
      }
      this.#autoHostsRow.appendChild(chipsWrap);
    } else {
      this.#autoHostsRow.style.display = "none";
    }
  }
}

if (!customElements.get("polaris-tender-sites")) {
  customElements.define("polaris-tender-sites", PolarisTenderSitesControl);
}

Preferences.addAll([
  { id: "polaris.media.hls_uri_rewrite.enabled", type: "bool" },
  { id: "polaris.media.ad_shield.enabled", type: "bool" },
  { id: "polaris.media.p2p_disable.enabled", type: "bool" },
  { id: "polaris.media.player_tools.enabled", type: "bool" },
  { id: "polaris.media.error_autoreload.enabled", type: "bool" },
  { id: "polaris.media.auto_reward_click.enabled", type: "bool" },
  { id: "polaris.sonar.enabled", type: "bool" },
  { id: "polaris.sonar.notify_on_live", type: "bool" },
  { id: "polaris.sonar.poll_interval_sec", type: "int" },
  { id: "polaris.bridge.zen_chrome.enabled", type: "bool" },
  { id: "polaris.bridge.floating_urlbar.enabled", type: "bool" },
  { id: "polaris.starmap.enabled", type: "bool" },
  { id: "polaris.tender.enabled", type: "bool" },
  { id: "polaris.tender.mode", type: "string" },
  { id: "polaris.tender.browser", type: "string" },
  { id: "polaris.tender.custom_path", type: "string" },
  { id: "polaris.tender.close_tab_on_handoff", type: "bool" },
  { id: "polaris.tender.custom_hosts", type: "string" },
  { id: "polaris.beacon.enabled", type: "bool" },
  { id: "polaris.beacon.show_chzzk", type: "bool" },
  { id: "polaris.beacon.show_youtube", type: "bool" },
  { id: "polaris.beacon.show_astrolabe", type: "bool" },
  { id: "polaris.beacon.privacy_mode", type: "bool" },
  { id: "polaris.sidebar.lighthouse.enabled", type: "bool" },
  { id: "polaris.sidebar.logbook.enabled", type: "bool" },
  { id: "polaris.sidebar.crewpass.enabled", type: "bool" },
  { id: "polaris.sidebar.cabin.enabled", type: "bool" },
  { id: "polaris.sidebar.astrolabe.enabled", type: "bool" },
]);

Preferences.addSetting(
  class extends Preferences.AsyncSetting {
    static id = "polarisBuiltinContentBlocker";
    defaultValue = true;

    setup() {
      const listener = {
        onEnabled: addon => {
          if (addon?.id === BUILTIN_BLOCKER_ID) {
            this.emitChange();
          }
        },
        onDisabled: addon => {
          if (addon?.id === BUILTIN_BLOCKER_ID) {
            this.emitChange();
          }
        },
        onInstalled: addon => {
          if (addon?.id === BUILTIN_BLOCKER_ID) {
            this.emitChange();
          }
        },
        onUninstalled: addon => {
          if (addon?.id === BUILTIN_BLOCKER_ID) {
            this.emitChange();
          }
        },
      };
      lazy.AddonManager.addAddonListener(listener);
      return () => {
        lazy.AddonManager.removeAddonListener(listener);
      };
    }

    async get() {
      const addon = await lazy.AddonManager.getAddonByID(BUILTIN_BLOCKER_ID);
      return Boolean(addon?.isActive);
    }

    async disabled() {
      const addon = await lazy.AddonManager.getAddonByID(BUILTIN_BLOCKER_ID);
      return !addon;
    }

    async set(value) {
      const addon = await lazy.AddonManager.getAddonByID(BUILTIN_BLOCKER_ID);
      if (!addon) {
        return;
      }
      if (value) {
        await addon.enable();
      } else {
        await addon.disable();
      }
    }
  }
);

Preferences.addSetting({
  id: "polarisMediaHlsUriRewrite",
  pref: "polaris.media.hls_uri_rewrite.enabled",
});

Preferences.addSetting({
  id: "polarisMediaAdShield",
  pref: "polaris.media.ad_shield.enabled",
});

Preferences.addSetting({
  id: "polarisMediaP2PDisable",
  pref: "polaris.media.p2p_disable.enabled",
});

Preferences.addSetting({
  id: "polarisMediaPlayerTools",
  pref: "polaris.media.player_tools.enabled",
});

Preferences.addSetting({
  id: "polarisMediaErrorAutoreload",
  pref: "polaris.media.error_autoreload.enabled",
});

Preferences.addSetting({
  id: "polarisMediaAutoRewardClick",
  pref: "polaris.media.auto_reward_click.enabled",
});

Preferences.addSetting({
  id: "polarisMediaRulesOpen",
  onUserClick: () => {
    window.gotoPref("polarisMediaRules");
  },
});

Preferences.addSetting({
  id: "polarisBridgeSidebarOpen",
  onUserClick: () => {
    window.gotoPref("polarisSidebar");
  },
});

function registerSidebarToolSetting({ id, pref, toolId }) {
  Preferences.addSetting(
    class extends Preferences.AsyncSetting {
      static id = id;

      setup() {
        const observer = { observe: () => this.emitChange() };
        Services.prefs.addObserver(pref, observer);
        return () => Services.prefs.removeObserver(pref, observer);
      }

      async get() {
        return Services.prefs.getBoolPref(pref, true);
      }

      async set(value) {
        const enabled = !!value;
        Services.prefs.setBoolPref(pref, enabled);
        if (enabled && toolId) {
          const raw = Services.prefs.getStringPref("sidebar.main.tools", "");
          const tools = raw
            .split(",")
            .map(s => s.trim())
            .filter(Boolean);
          if (tools.length && !tools.includes(toolId)) {
            tools.push(toolId);
            Services.prefs.setStringPref("sidebar.main.tools", tools.join(","));
          }
        }
        this.emitChange();
      }
    }
  );
}

registerSidebarToolSetting({
  id: "polarisSidebarLighthouseEnabled",
  pref: "polaris.sidebar.lighthouse.enabled",
  toolId: "lighthouse",
});

registerSidebarToolSetting({
  id: "polarisSidebarLogbookEnabled",
  pref: "polaris.sidebar.logbook.enabled",
  toolId: "logbook",
});

registerSidebarToolSetting({
  id: "polarisSidebarCrewPassEnabled",
  pref: "polaris.sidebar.crewpass.enabled",
  toolId: "crewpass",
});

registerSidebarToolSetting({
  id: "polarisSidebarCabinEnabled",
  pref: "polaris.sidebar.cabin.enabled",
  toolId: "cabin",
});

registerSidebarToolSetting({
  id: "polarisSidebarAstrolabeEnabled",
  pref: "polaris.sidebar.astrolabe.enabled",
  toolId: "astrolabe",
});

Preferences.addSetting({
  id: "polarisMediaRulesEditor",
  get: () => "",
});

function registerPrivacyPrefSetting({ id, pref, get, set }) {
  Preferences.addSetting(
    class extends Preferences.AsyncSetting {
      static id = id;

      setup() {
        const observer = { observe: () => this.emitChange() };
        Services.prefs.addObserver(pref, observer);
        return () => Services.prefs.removeObserver(pref, observer);
      }

      async get() {
        return get();
      }

      async set(value) {
        set(!!value);
        this.emitChange();
      }
    }
  );
}

registerPrivacyPrefSetting({
  id: "polarisPrivacyQueryStripping",
  pref: "privacy.query_stripping.enabled",
  get: () => Services.prefs.getBoolPref("privacy.query_stripping.enabled", false),
  set: checked => {
    Services.prefs.setBoolPref("privacy.query_stripping.enabled", checked);
    Services.prefs.setBoolPref("privacy.query_stripping.enabled.pbmode", checked);
  },
});

registerPrivacyPrefSetting({
  id: "polarisPrivacyHttpsOnly",
  pref: "dom.security.https_only_mode",
  get: () => Services.prefs.getBoolPref("dom.security.https_only_mode", false),
  set: checked => {
    Services.prefs.setBoolPref("dom.security.https_only_mode", checked);
  },
});

registerPrivacyPrefSetting({
  id: "polarisPrivacyTcp",
  pref: "network.cookie.cookieBehavior",
  get: () => Services.prefs.getIntPref("network.cookie.cookieBehavior", 5) === 5,
  set: checked => {
    Services.prefs.setIntPref("network.cookie.cookieBehavior", checked ? 5 : 4);
  },
});

registerPrivacyPrefSetting({
  id: "polarisPrivacyFpp",
  pref: "privacy.fingerprintingProtection",
  get: () =>
    Services.prefs.getBoolPref("privacy.fingerprintingProtection", false),
  set: checked => {
    Services.prefs.setBoolPref("privacy.fingerprintingProtection", checked);
  },
});

registerPrivacyPrefSetting({
  id: "polarisPrivacyQuad9Doh",
  pref: "network.trr.mode",
  get: () => {
    const mode = Services.prefs.getIntPref("network.trr.mode", 0);
    return mode === 2 || mode === 3;
  },
  set: checked => {
    if (
      checked &&
      !Services.prefs.getStringPref("network.trr.uri", "").trim()
    ) {
      Services.prefs.setStringPref(
        "network.trr.uri",
        "https://dns.quad9.net/dns-query"
      );
    }
    Services.prefs.setIntPref("network.trr.mode", checked ? 2 : 0);
  },
});

Preferences.addSetting({
  id: "polarisSonarEnabled",
  pref: "polaris.sonar.enabled",
});

Preferences.addSetting({
  id: "polarisSonarNotifyOnLive",
  pref: "polaris.sonar.notify_on_live",
  deps: ["polarisSonarEnabled"],
  disabled: ({ polarisSonarEnabled }) => !polarisSonarEnabled.value,
});

Preferences.addSetting({
  id: "polarisSonarPollInterval",
  pref: "polaris.sonar.poll_interval_sec",
  deps: ["polarisSonarEnabled"],
  disabled: ({ polarisSonarEnabled }) => !polarisSonarEnabled.value,
  get: prefVal => String(prefVal),
  set: inputVal => {
    const parsed = parseInt(inputVal, 10);
    return Number.isFinite(parsed) && parsed >= 30 ? parsed : 60;
  },
});

Preferences.addSetting({
  id: "polarisBeaconEnabled",
  pref: "polaris.beacon.enabled",
});

Preferences.addSetting({
  id: "polarisBeaconShowChzzk",
  pref: "polaris.beacon.show_chzzk",
  deps: ["polarisBeaconEnabled"],
  disabled: ({ polarisBeaconEnabled }) => !polarisBeaconEnabled.value,
});

Preferences.addSetting({
  id: "polarisBeaconShowYouTube",
  pref: "polaris.beacon.show_youtube",
  deps: ["polarisBeaconEnabled"],
  disabled: ({ polarisBeaconEnabled }) => !polarisBeaconEnabled.value,
});

Preferences.addSetting({
  id: "polarisBeaconShowAstrolabe",
  pref: "polaris.beacon.show_astrolabe",
  deps: ["polarisBeaconEnabled"],
  disabled: ({ polarisBeaconEnabled }) => !polarisBeaconEnabled.value,
});

Preferences.addSetting({
  id: "polarisBeaconPrivacyMode",
  pref: "polaris.beacon.privacy_mode",
  deps: ["polarisBeaconEnabled"],
  disabled: ({ polarisBeaconEnabled }) => !polarisBeaconEnabled.value,
});

Preferences.addSetting(
  class extends Preferences.AsyncSetting {
    static id = "polarisBridgeLayout";

    setup() {
      const observer = {
        observe: () => {
          this.emitChange();
        },
      };
      Services.prefs.addObserver("sidebar.verticalTabs", observer);
      Services.prefs.addObserver("sidebar.visibility", observer);
      return () => {
        Services.prefs.removeObserver("sidebar.verticalTabs", observer);
        Services.prefs.removeObserver("sidebar.visibility", observer);
      };
    }

    async get() {
      const vertical = Services.prefs.getBoolPref("sidebar.verticalTabs", false);
      if (!vertical) {
        return "horizontal";
      }
      const visibility = Services.prefs.getStringPref(
        "sidebar.visibility",
        "always-show"
      );
      return visibility === "expand-on-hover" ? "compact" : "vertical";
    }

    async set(value) {
      if (value === "horizontal") {
        Services.prefs.setBoolPref("sidebar.verticalTabs", false);
        Services.prefs.setBoolPref("sidebar.expandOnHover", false);
        Services.prefs.setStringPref("sidebar.visibility", "always-show");
      } else if (value === "compact") {
        Services.prefs.setBoolPref("sidebar.revamp", true);
        Services.prefs.setBoolPref("sidebar.verticalTabs", true);
        Services.prefs.setBoolPref("sidebar.expandOnHover", true);
        Services.prefs.setStringPref("sidebar.visibility", "expand-on-hover");
      } else {
        Services.prefs.setBoolPref("sidebar.revamp", true);
        Services.prefs.setBoolPref("sidebar.verticalTabs", true);
        Services.prefs.setBoolPref("sidebar.expandOnHover", false);
        Services.prefs.setStringPref("sidebar.visibility", "always-show");
      }
      this.emitChange();
    }
  }
);

Preferences.addSetting(
  class extends Preferences.AsyncSetting {
    static id = "polarisBridgeSidebarPosition";

    setup() {
      const observer = {
        observe: () => {
          this.emitChange();
        },
      };
      Services.prefs.addObserver("sidebar.position_start", observer);
      return () => {
        Services.prefs.removeObserver("sidebar.position_start", observer);
      };
    }

    async get() {
      return Services.prefs.getBoolPref("sidebar.position_start", true)
        ? "start"
        : "end";
    }

    async set(value) {
      Services.prefs.setBoolPref("sidebar.position_start", value !== "end");
      this.emitChange();
    }
  }
);

Preferences.addSetting(
  class extends Preferences.AsyncSetting {
    static id = "polarisBridgeRoundContentArea";

    setup() {
      const observer = {
        observe: () => {
          this.emitChange();
        },
      };
      Services.prefs.addObserver("sidebar.revamp.round-content-area", observer);
      return () => {
        Services.prefs.removeObserver(
          "sidebar.revamp.round-content-area",
          observer
        );
      };
    }

    async get() {
      return Services.prefs.getBoolPref(
        "sidebar.revamp.round-content-area",
        true
      );
    }

    async set(value) {
      Services.prefs.setBoolPref(
        "sidebar.revamp.round-content-area",
        Boolean(value)
      );
      this.emitChange();
    }
  }
);

Preferences.addSetting({
  id: "polarisBridgeZenChrome",
  pref: "polaris.bridge.zen_chrome.enabled",
});

Preferences.addSetting(
  class extends Preferences.AsyncSetting {
    static id = "polarisBridgeCompactToolbar";

    setup() {
      const observer = {
        observe: () => {
          this.emitChange();
        },
      };
      Services.prefs.addObserver("browser.uidensity", observer);
      return () => {
        Services.prefs.removeObserver("browser.uidensity", observer);
      };
    }

    async get() {
      return Services.prefs.getIntPref("browser.uidensity", 0) === 1;
    }

    async set(value) {
      Services.prefs.setIntPref("browser.uidensity", value ? 1 : 0);
      this.emitChange();
    }
  }
);

Preferences.addSetting({
  id: "polarisBridgeFloatingUrlbar",
  pref: "polaris.bridge.floating_urlbar.enabled",
});

Preferences.addSetting({
  id: "polarisStarMapEnabled",
  pref: "polaris.starmap.enabled",
});

Preferences.addSetting({
  id: "polarisBridgeImportData",
  onUserClick: () => {
    lazy.MigrationUtils.showMigrationWizard(window, {
      entrypoint: lazy.MigrationUtils.MIGRATION_ENTRYPOINTS.PREFERENCES,
    });
  },
});

Preferences.addSetting({
  id: "polarisTenderEnabled",
  pref: "polaris.tender.enabled",
});

Preferences.addSetting({
  id: "polarisTenderMode",
  pref: "polaris.tender.mode",
  deps: ["polarisTenderEnabled"],
  disabled: ({ polarisTenderEnabled }) => !polarisTenderEnabled.value,
});

Preferences.addSetting({
  id: "polarisTenderBrowser",
  pref: "polaris.tender.browser",
  deps: ["polarisTenderEnabled"],
  disabled: ({ polarisTenderEnabled }) => !polarisTenderEnabled.value,
});

Preferences.addSetting({
  id: "polarisTenderCustomPath",
  pref: "polaris.tender.custom_path",
  deps: ["polarisTenderEnabled", "polarisTenderBrowser"],
  visible: ({ polarisTenderBrowser }) =>
    polarisTenderBrowser.value === "custom",
  disabled: ({ polarisTenderEnabled, polarisTenderBrowser }) =>
    !polarisTenderEnabled.value || polarisTenderBrowser.value !== "custom",
});

Preferences.addSetting({
  id: "polarisTenderCloseTab",
  pref: "polaris.tender.close_tab_on_handoff",
  deps: ["polarisTenderEnabled"],
  disabled: ({ polarisTenderEnabled }) => !polarisTenderEnabled.value,
});

Preferences.addSetting({
  id: "polarisTenderCustomHosts",
  pref: "polaris.tender.custom_hosts",
  deps: ["polarisTenderEnabled"],
  disabled: ({ polarisTenderEnabled }) => !polarisTenderEnabled.value,
});

Preferences.addSetting({
  id: "polarisTenderSites",
  get: () => "",
});

SettingGroupManager.registerGroups({
  polarisBridge: {
    l10nId: "polaris-bridge-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisBridgeLayout",
        control: "moz-visual-picker",
        options: [
          {
            id: "polarisBridgeLayoutHorizontal",
            value: "horizontal",
            l10nId: "polaris-bridge-layout-horizontal",
            controlAttrs: {
              class: "setting-chooser-item",
              imagesrc:
                "chrome://browser/content/preferences/browser-layout-horizontal.svg",
            },
          },
          {
            id: "polarisBridgeLayoutVertical",
            value: "vertical",
            l10nId: "polaris-bridge-layout-vertical",
            controlAttrs: {
              class: "setting-chooser-item",
              imagesrc:
                "chrome://browser/content/preferences/browser-layout-vertical.svg",
            },
          },
          {
            id: "polarisBridgeLayoutCompact",
            value: "compact",
            l10nId: "polaris-bridge-layout-compact",
            controlAttrs: {
              class: "setting-chooser-item",
              imagesrc:
                "chrome://browser/content/preferences/polaris-layout-compact.svg",
            },
          },
        ],
      },
      {
        id: "polarisBridgeSidebarPosition",
        l10nId: "polaris-bridge-sidebar-position",
        control: "moz-select",
        options: [
          { value: "start", l10nId: "polaris-bridge-sidebar-position-start" },
          { value: "end", l10nId: "polaris-bridge-sidebar-position-end" },
        ],
      },
      {
        id: "polarisBridgeRoundContentArea",
        l10nId: "polaris-bridge-round-content-area",
        control: "moz-toggle",
      },
      {
        id: "polarisBridgeZenChrome",
        l10nId: "polaris-bridge-zen-chrome",
        control: "moz-toggle",
      },
      {
        id: "polarisBridgeCompactToolbar",
        l10nId: "polaris-bridge-compact-toolbar",
        control: "moz-toggle",
      },
      {
        id: "polarisBridgeFloatingUrlbar",
        l10nId: "polaris-bridge-floating-urlbar",
        control: "moz-toggle",
      },
      {
        id: "polarisStarMapEnabled",
        l10nId: "polaris-starmap-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisBridgeImportData",
        l10nId: "polaris-bridge-import-data",
        control: "moz-box-button",
      },
      {
        id: "polarisBridgeSidebarOpen",
        l10nId: "polaris-bridge-sidebar-open",
        control: "moz-box-button",
      },
    ],
  },
  polarisContentProtection: {
    l10nId: "polaris-content-protection-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisBuiltinContentBlocker",
        l10nId: "polaris-builtin-content-blocker",
        control: "moz-toggle",
      },
      {
        id: "polarisPrivacyQueryStripping",
        l10nId: "polaris-privacy-query-stripping",
        control: "moz-toggle",
      },
      {
        id: "polarisPrivacyHttpsOnly",
        l10nId: "polaris-privacy-https-only",
        control: "moz-toggle",
      },
      {
        id: "polarisPrivacyTcp",
        l10nId: "polaris-privacy-tcp",
        control: "moz-toggle",
      },
      {
        id: "polarisPrivacyFpp",
        l10nId: "polaris-privacy-fpp",
        control: "moz-toggle",
      },
      {
        id: "polarisPrivacyQuad9Doh",
        l10nId: "polaris-privacy-quad9-doh",
        control: "moz-toggle",
      },
    ],
  },
  polarisSonar: {
    l10nId: "polaris-sonar-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisSonarEnabled",
        l10nId: "polaris-sonar-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisSonarNotifyOnLive",
        l10nId: "polaris-sonar-notify-on-live",
      },
      {
        id: "polarisSonarPollInterval",
        l10nId: "polaris-sonar-poll-interval",
        control: "moz-select",
        options: [
          { value: "30", l10nId: "polaris-sonar-poll-interval-30s" },
          { value: "60", l10nId: "polaris-sonar-poll-interval-60s" },
          { value: "120", l10nId: "polaris-sonar-poll-interval-120s" },
          { value: "300", l10nId: "polaris-sonar-poll-interval-300s" },
        ],
      },
    ],
  },
  polarisTender: {
    l10nId: "polaris-tender-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisTenderEnabled",
        l10nId: "polaris-tender-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisTenderMode",
        l10nId: "polaris-tender-mode",
        control: "moz-select",
        options: [
          { value: "ask", l10nId: "polaris-tender-mode-ask" },
          { value: "auto", l10nId: "polaris-tender-mode-auto" },
        ],
      },
      {
        id: "polarisTenderBrowser",
        l10nId: "polaris-tender-browser",
        control: "moz-select",
        options: [
          { value: "auto", l10nId: "polaris-tender-browser-auto" },
          { value: "chrome", l10nId: "polaris-tender-browser-chrome" },
          { value: "edge", l10nId: "polaris-tender-browser-edge" },
          { value: "whale", l10nId: "polaris-tender-browser-whale" },
          { value: "brave", l10nId: "polaris-tender-browser-brave" },
          { value: "default", l10nId: "polaris-tender-browser-default" },
          { value: "custom", l10nId: "polaris-tender-browser-custom" },
        ],
      },
      {
        id: "polarisTenderCustomPath",
        l10nId: "polaris-tender-custom-path",
        control: "moz-input-text",
      },
      {
        id: "polarisTenderCloseTab",
        l10nId: "polaris-tender-close-tab",
        control: "moz-toggle",
      },
      {
        id: "polarisTenderCustomHosts",
        l10nId: "polaris-tender-custom-hosts",
        control: "moz-input-text",
      },
      {
        id: "polarisTenderSites",
        l10nId: "polaris-tender-sites",
        control: "polaris-tender-sites",
      },
    ],
  },
  polarisBeacon: {
    l10nId: "polaris-beacon-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisBeaconEnabled",
        l10nId: "polaris-beacon-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisBeaconShowChzzk",
        l10nId: "polaris-beacon-show-chzzk",
      },
      {
        id: "polarisBeaconShowYouTube",
        l10nId: "polaris-beacon-show-youtube",
      },
      {
        id: "polarisBeaconShowAstrolabe",
        l10nId: "polaris-beacon-show-astrolabe",
      },
      {
        id: "polarisBeaconPrivacyMode",
        l10nId: "polaris-beacon-privacy-mode",
      },
    ],
  },
  polarisCompat: {
    l10nId: "polaris-compat-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisMediaHlsUriRewrite",
        l10nId: "polaris-media-hls-uri-rewrite",
      },
      {
        id: "polarisMediaAdShield",
        l10nId: "polaris-media-ad-shield",
      },
      {
        id: "polarisMediaP2PDisable",
        l10nId: "polaris-media-p2p-disable",
      },
      {
        id: "polarisMediaPlayerTools",
        l10nId: "polaris-media-player-tools",
      },
      {
        id: "polarisMediaErrorAutoreload",
        l10nId: "polaris-media-error-autoreload",
      },
      {
        id: "polarisMediaAutoRewardClick",
        l10nId: "polaris-media-auto-reward-click",
      },
      {
        id: "polarisMediaRulesOpen",
        l10nId: "polaris-media-rules-open",
        control: "moz-box-button",
      },
    ],
  },
  polarisMediaRules: {
    l10nId: "polaris-media-rules-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisMediaRulesEditor",
        l10nId: "polaris-media-rules-editor",
        control: "polaris-media-rules-editor",
      },
    ],
  },
  polarisSidebar: {
    l10nId: "polaris-sidebar-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisSidebarLighthouseEnabled",
        l10nId: "polaris-sidebar-lighthouse-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisSidebarLogbookEnabled",
        l10nId: "polaris-sidebar-logbook-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisSidebarCrewPassEnabled",
        l10nId: "polaris-sidebar-crewpass-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisSidebarCabinEnabled",
        l10nId: "polaris-sidebar-cabin-enabled",
        control: "moz-toggle",
      },
      {
        id: "polarisSidebarAstrolabeEnabled",
        l10nId: "polaris-sidebar-astrolabe-enabled",
        control: "moz-toggle",
      },
    ],
  },
});
