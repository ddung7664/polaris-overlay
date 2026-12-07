/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { Preferences } from "chrome://global/content/preferences/Preferences.mjs";
import { SettingGroupManager } from "chrome://browser/content/preferences/config/SettingGroupManager.mjs";

Preferences.addAll([
  { id: "polaris.media.hls_uri_rewrite.enabled", type: "bool" },
  { id: "polaris.media.preroll_skip.enabled", type: "bool" },
]);

Preferences.addSetting({
  id: "polarisMediaHlsUriRewrite",
  pref: "polaris.media.hls_uri_rewrite.enabled",
});

Preferences.addSetting({
  id: "polarisMediaPrerollSkip",
  pref: "polaris.media.preroll_skip.enabled",
});

SettingGroupManager.registerGroups({
  polarisCompat: {
    l10nId: "polaris-compat-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisMediaHlsUriRewrite",
        l10nId: "polaris-media-hls-uri-rewrite",
      },
      {
        id: "polarisMediaPrerollSkip",
        l10nId: "polaris-media-preroll-skip",
      },
    ],
  },
});
