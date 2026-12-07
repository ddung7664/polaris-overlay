/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { Preferences } from "chrome://global/content/preferences/Preferences.mjs";
import { SettingGroupManager } from "chrome://browser/content/preferences/config/SettingGroupManager.mjs";

Preferences.addAll([
  { id: "polaris.compat.platform_override.enabled", type: "bool" },
]);

Preferences.addSetting({
  id: "polarisPlatformOverrideEnabled",
  pref: "polaris.compat.platform_override.enabled",
});

SettingGroupManager.registerGroups({
  polarisCompat: {
    l10nId: "polaris-compat-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisPlatformOverrideEnabled",
        l10nId: "polaris-compat-platform-override",
      },
    ],
  },
});
