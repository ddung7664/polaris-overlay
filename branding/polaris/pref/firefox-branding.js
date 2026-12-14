/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

// Polaris branding-specific default preferences (de-Mozilla)

// Polaris browser version (displayed in About Polaris & Settings while keeping Gecko 153.x compatibility)
pref("polaris.version", "0.1.0-pre.1-hotfix");

pref("startup.homepage_override_url", "");
pref("startup.homepage_welcome_url", "");
pref("startup.homepage_welcome_url.additional", "");

// Update check intervals & Polaris release URLs
pref("app.update.interval", 21600);
pref("app.update.promptWaitTime", 86400);
pref("app.update.url.manual", "https://github.com/ddung7664/polaris-overlay/releases");
pref("app.update.url.details", "https://github.com/ddung7664/polaris-overlay/releases");
pref("polaris.update.url.fallback", "https://github.com/ddung7664/polaris-overlay/releases/download/update-channel-release/update-%BUILD_TARGET%.xml");
pref("app.update.BITS.enabled", false);
pref("app.update.checkInstallTime.days", 2);
pref("app.update.badgeWaitTime", 0);

// Replace Mozilla support / feedback / first-run privacy notice URLs
pref("datareporting.policy.firstRunURL", "");
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("datareporting.healthreport.uploadEnabled", false);
pref("app.support.baseURL", "https://github.com/ddung7664/polaris-overlay/issues#");
pref("app.feedback.baseURL", "https://github.com/ddung7664/polaris-overlay/issues");

// Disable Mozilla Sync / Firefox Accounts / Firefox View
pref("identity.fxaccounts.enabled", false);
pref("browser.tabs.firefox-view", false);
pref("browser.tabs.firefox-view-next", false);

// Disable Mozilla Telemetry, Studies, Discovery & Normandy
pref("toolkit.telemetry.unified", false);
pref("toolkit.telemetry.enabled", false);
pref("toolkit.telemetry.server", "data:,");
pref("browser.ping-centre.telemetry", false);
pref("app.normandy.enabled", false);
pref("app.shield.optoutstudies.enabled", false);
pref("browser.discovery.enabled", false);

// Default UI locale (Korean, falls back to en-US if ko pack is absent)
pref("intl.locale.requested", "ko");

// Firefox User-Agent compatibility (required for addons.mozilla.org & websites)
pref("general.useragent.compatMode.firefox", true);

// Zero AI Bloat (explicitly disable Mozilla ML / AI features)
pref("browser.ml.enable", false);
pref("browser.ml.chat.enabled", false);
pref("browser.ml.linkPreview.enabled", false);
pref("browser.tabs.groups.smart.enabled", false);

// Developer console paste protection
pref("devtools.selfxss.count", 5);

// Ensure Web Picture-in-Picture & Document Picture-in-Picture APIs are enabled
pref("dom.media-pip.enabled", true);
pref("dom.documentpip.enabled", true);
