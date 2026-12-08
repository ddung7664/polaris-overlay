/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

import { Preferences } from "chrome://global/content/preferences/Preferences.mjs";
import { SettingGroupManager } from "chrome://browser/content/preferences/config/SettingGroupManager.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AddonManager: "resource://gre/modules/AddonManager.sys.mjs",
});

const BUILTIN_BLOCKER_ID = "uBlock0@raymondhill.net";

Preferences.addAll([
  { id: "polaris.media.hls_uri_rewrite.enabled", type: "bool" },
  { id: "polaris.media.ad_shield.enabled", type: "bool" },
  { id: "polaris.media.p2p_disable.enabled", type: "bool" },
  { id: "polaris.media.player_tools.enabled", type: "bool" },
  { id: "polaris.media.error_autoreload.enabled", type: "bool" },
  { id: "polaris.media.auto_reward_click.enabled", type: "bool" },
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

SettingGroupManager.registerGroups({
  polarisContentProtection: {
    l10nId: "polaris-content-protection-group",
    headingLevel: 2,
    items: [
      {
        id: "polarisBuiltinContentBlocker",
        l10nId: "polaris-builtin-content-blocker",
        control: "moz-toggle",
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
    ],
  },
});
