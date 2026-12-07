/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { Preferences } from "chrome://global/content/preferences/Preferences.mjs";
import { SettingGroupManager } from "chrome://browser/content/preferences/config/SettingGroupManager.mjs";

Preferences.addAll([
  { id: "polaris.chzzk.direct_1080p.enabled", type: "bool" },
  { id: "polaris.chzzk.skip_video_ads.enabled", type: "bool" },
]);

Preferences.addSetting({
  id: "polarisChzzkDirect1080p",
  pref: "polaris.chzzk.direct_1080p.enabled",
});

Preferences.addSetting({
  id: "polarisChzzkSkipVideoAds",
  pref: "polaris.chzzk.skip_video_ads.enabled",
});

SettingGroupManager.registerGroups({
  polarisCompat: {
    l10nId: "polaris-compat-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisChzzkDirect1080p",
        l10nId: "polaris-chzzk-direct-1080p",
      },
      {
        id: "polarisChzzkSkipVideoAds",
        l10nId: "polaris-chzzk-skip-video-ads",
      },
    ],
  },
});
