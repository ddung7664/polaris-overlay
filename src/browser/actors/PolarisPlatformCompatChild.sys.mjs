/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import {
  getPlatformProfile,
  matchesTargetRequest,
  parseTargetDomains,
} from "resource:///modules/PolarisPlatformCompat.sys.mjs";

const PREF_ENABLED = "polaris.compat.platform_override.enabled";
const PREF_TARGET_DOMAINS = "polaris.compat.platform_override.target_domains";
const PREF_PROFILE = "polaris.compat.platform_override.profile";

/**
 * Synchronizes DOM navigator.platform, navigator.userAgent, and navigator.oscpu
 * with the active non-Windows platform override profile on matching domains.
 */
export class PolarisPlatformCompatChild extends JSWindowActorChild {
  #appliedWindows = new WeakSet();

  handleEvent(event) {
    if (
      event.type !== "DOMWindowCreated" &&
      event.type !== "DOMDocElementInserted"
    ) {
      return;
    }

    if (!Services.prefs.getBoolPref(PREF_ENABLED, false)) {
      return;
    }

    const win = this.contentWindow;
    if (!win || this.#appliedWindows.has(win)) {
      return;
    }

    let hostname;
    let pathname = "";
    try {
      hostname = win.location?.hostname;
      pathname = win.location?.pathname || "";
    } catch {
      return;
    }

    const domains = parseTargetDomains(
      Services.prefs.getStringPref(PREF_TARGET_DOMAINS, "chzzk.naver.com,apis.naver.com")
    );
    if (!matchesTargetRequest(hostname, pathname, domains)) {
      return;
    }

    const profile = getPlatformProfile(
      Services.prefs.getStringPref(PREF_PROFILE, "linux_x86_64")
    );

    try {
      const rawWin = win.wrappedJSObject;
      const navProto = rawWin?.Navigator?.prototype;
      if (!navProto) {
        return;
      }

      for (const [prop, value] of [
        ["platform", profile.platform],
        ["userAgent", profile.userAgent],
        ["oscpu", profile.oscpu],
      ]) {
        const getter = Cu.exportFunction(() => value, rawWin);
        Object.defineProperty(navProto, prop, {
          get: getter,
          configurable: true,
          enumerable: true,
        });
      }

      this.#appliedWindows.add(win);
    } catch {}
  }
}
