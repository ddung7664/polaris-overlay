/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  EveryWindow: "resource:///modules/EveryWindow.sys.mjs",
  PolarisSonar: "resource:///modules/PolarisSonar.sys.mjs",
});

const PREF_MEMBER_THEME = "polaris.starmap.member_theme";
const PREF_CHROME_THEME = "polaris.starmap.chrome_theme";

const FALLBACK_MEMBER_COLORS = {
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

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== "string") {
    return `rgba(134, 125, 218, ${alpha})`;
  }
  let clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map(c => c + c)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(clean)) {
    return `rgba(134, 125, 218, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

class PolarisThemeService {
  #initialized = false;
  #prefObserver = null;
  #sonarListener = null;
  #quitObserver = null;

  init() {
    if (this.#initialized) {
      return;
    }
    this.#initialized = true;

    this.#prefObserver = {
      observe: () => {
        this.#applyToAllWindows();
      },
    };
    Services.prefs.addObserver(PREF_MEMBER_THEME, this.#prefObserver);
    Services.prefs.addObserver(PREF_CHROME_THEME, this.#prefObserver);

    this.#sonarListener = () => {
      this.#applyToAllWindows();
    };
    try {
      lazy.PolarisSonar.addListener(this.#sonarListener);
    } catch {}

    this.#quitObserver = {
      observe: () => this.#shutdown(),
    };
    Services.obs.addObserver(this.#quitObserver, "quit-application");

    lazy.EveryWindow.registerCallback(
      "polaris-theme",
      win => this.#applyToWindow(win),
      win => this.#clearWindow(win)
    );
  }

  #shutdown() {
    if (this.#prefObserver) {
      try {
        Services.prefs.removeObserver(PREF_MEMBER_THEME, this.#prefObserver);
        Services.prefs.removeObserver(PREF_CHROME_THEME, this.#prefObserver);
      } catch {}
      this.#prefObserver = null;
    }
    if (this.#sonarListener) {
      try {
        lazy.PolarisSonar.removeListener(this.#sonarListener);
      } catch {}
      this.#sonarListener = null;
    }
    if (this.#quitObserver) {
      try {
        Services.obs.removeObserver(this.#quitObserver, "quit-application");
      } catch {}
      this.#quitObserver = null;
    }
    try {
      lazy.EveryWindow.unregisterCallback("polaris-theme");
    } catch {}
  }

  #resolveMemberColor(memberKey) {
    if (!memberKey) {
      return "";
    }
    try {
      const snap = lazy.PolarisSonar.getSnapshot();
      const ch = (snap?.channels || []).find(c => c.key === memberKey);
      if (ch?.personalColor) {
        return ch.personalColor;
      }
    } catch {}
    return FALLBACK_MEMBER_COLORS[memberKey] || "";
  }

  #applyToAllWindows() {
    for (const win of Services.wm.getEnumerator("navigator:browser")) {
      if (win && !win.closed) {
        this.#applyToWindow(win);
      }
    }
  }

  #applyToWindow(win) {
    const root = win?.document?.documentElement;
    if (!root) {
      return;
    }
    const enabled = Services.prefs.getBoolPref(PREF_CHROME_THEME, true);
    const memberKey = Services.prefs
      .getStringPref(PREF_MEMBER_THEME, "")
      .trim();
    const color = enabled ? this.#resolveMemberColor(memberKey) : "";

    if (!color) {
      this.#clearWindow(win);
      return;
    }

    root.setAttribute("polaris-member-theme", memberKey);
    root.style.setProperty("--polaris-member-accent", color);
    root.style.setProperty(
      "--polaris-member-accent-tint",
      hexToRgba(color, 0.14)
    );
    root.style.setProperty(
      "--polaris-member-accent-soft",
      hexToRgba(color, 0.22)
    );
    root.style.setProperty(
      "--polaris-member-accent-border",
      hexToRgba(color, 0.45)
    );
  }

  #clearWindow(win) {
    const root = win?.document?.documentElement;
    if (!root) {
      return;
    }
    root.removeAttribute("polaris-member-theme");
    root.style.removeProperty("--polaris-member-accent");
    root.style.removeProperty("--polaris-member-accent-tint");
    root.style.removeProperty("--polaris-member-accent-soft");
    root.style.removeProperty("--polaris-member-accent-border");
  }
}

export const PolarisTheme = new PolarisThemeService();
