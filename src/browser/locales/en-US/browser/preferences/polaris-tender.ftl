# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

polaris-tender-group =
    .label = Tender (External Browser Handoff)
    .description = Detects OTT services restricted by Widevine VMP DRM and hands them off to a signed external browser such as Chrome or Edge.

polaris-tender-enabled =
    .label = Enable Tender DRM handoff
    .description = Monitors navigation to Widevine VMP-restricted OTT sites and offers or performs external browser handoff.

polaris-tender-mode =
    .label = Handoff behavior
    .description = Choose whether to ask via an info bar or automatically launch the external browser.

polaris-tender-mode-ask =
    .label = Ask before opening (Info bar)

polaris-tender-mode-auto =
    .label = Open automatically in external browser

polaris-tender-browser =
    .label = Target external browser

polaris-tender-browser-auto =
    .label = Auto-detect (Chrome → Edge → Whale → Brave)

polaris-tender-browser-chrome =
    .label = Google Chrome

polaris-tender-browser-edge =
    .label = Microsoft Edge

polaris-tender-browser-whale =
    .label = Naver Whale

polaris-tender-browser-brave =
    .label = Brave

polaris-tender-browser-default =
    .label = System default browser

polaris-tender-browser-custom =
    .label = Custom executable path

polaris-tender-custom-path =
    .label = Custom browser executable path
    .placeholder = C:\Program Files\Google\Chrome\Application\chrome.exe

polaris-tender-close-tab =
    .label = Close empty tab after automatic handoff
    .description = Closes the newly opened blank tab when Tender automatically hands off a link.

polaris-tender-custom-hosts =
    .label = Additional domains
    .description = Comma-separated hostnames to hand off in addition to the built-in OTT list.
    .placeholder = example.com, ott.example.kr

polaris-tender-sites =
    .label = Detected browsers & OTT site list

polaris-tender-toast-title = Polaris Tender
polaris-tender-toast-body = Opened { $site } in { $browser }.

polaris-tender-banner-ask = [Tender] { $site } may fail to play due to Widevine VMP DRM restrictions. Open in { $browser }?
polaris-tender-banner-open = Open in external browser
polaris-tender-banner-always = Always auto-open this site
polaris-tender-banner-ignore = Ignore for this session

polaris-tender-banner-launched = [Tender] Opened { $site } in { $browser }.
polaris-tender-banner-reopen = Open again
polaris-tender-banner-continue-here = Continue in Polaris (this session)

polaris-tender-banner-error-self-default = [Tender] Could not hand off { $site } because Polaris is currently the system default browser. Choose Chrome or Edge in Settings.
polaris-tender-banner-error-no-browser = [Tender] Could not find a supported external browser for { $site }. Check your Tender browser settings.
polaris-tender-banner-open-settings = Open Settings
