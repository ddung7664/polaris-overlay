# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

polaris-tender-group =
    .label = 보조선 (외부 브라우저 핸드오프)
    .description = Widevine VMP DRM 제약이 있는 OTT 사이트를 감지하면 Chrome·Edge 등 공식 서명된 외부 브라우저로 연결합니다.

polaris-tender-enabled =
    .label = 보조선(Tender) DRM 핸드오프 활성화
    .description = Widevine VMP 제약 OTT 사이트 방문 시 외부 브라우저로 열기를 제안하거나 자동으로 전환합니다.

polaris-tender-mode =
    .label = 동작 방식
    .description = 상단 알림바로 먼저 물어볼지, 즉시 외부 브라우저로 열지 선택합니다.

polaris-tender-mode-ask =
    .label = 상단 알림바로 물어보기 (기본값)

polaris-tender-mode-auto =
    .label = 자동으로 외부 브라우저에서 열기

polaris-tender-browser =
    .label = 연결할 외부 브라우저

polaris-tender-browser-auto =
    .label = 자동 감지 (Chrome → Edge → Whale → Brave)

polaris-tender-browser-chrome =
    .label = Google Chrome

polaris-tender-browser-edge =
    .label = Microsoft Edge

polaris-tender-browser-whale =
    .label = 네이버 웨일 (Whale)

polaris-tender-browser-brave =
    .label = Brave

polaris-tender-browser-default =
    .label = 시스템 기본 브라우저

polaris-tender-browser-custom =
    .label = 사용자 지정 실행 파일 경로

polaris-tender-custom-path =
    .label = 외부 브라우저 실행 파일 경로
    .placeholder = C:\Program Files\Google\Chrome\Application\chrome.exe

polaris-tender-close-tab =
    .label = 자동 핸드오프 시 빈 새 탭 닫기
    .description = 새 탭에서 OTT 사이트를 자동으로 외부 브라우저에 넘겼을 때 남은 빈 탭을 닫습니다.

polaris-tender-custom-hosts =
    .label = 추가 감지 도메인
    .description = 기본 OTT 목록 외에 추가로 외부 브라우저로 연결할 도메인을 쉼표로 구분해 입력합니다.
    .placeholder = example.com, ott.example.kr

polaris-tender-sites =
    .label = 감지된 브라우저 및 OTT 사이트 목록

polaris-tender-toast-title = Polaris 보조선
polaris-tender-toast-body = { $site } 페이지를 { $browser }에서 열었습니다.

polaris-tender-banner-ask = [보조선] { $site }은(는) Widevine VMP DRM 제약으로 재생이 제한될 수 있습니다. { $browser }(으)로 열까요?
polaris-tender-banner-open = 외부 브라우저로 열기
polaris-tender-banner-always = 이 사이트 항상 자동 열기
polaris-tender-banner-ignore = 이번 세션에서는 무시

polaris-tender-banner-launched = [보조선] { $site } 페이지를 { $browser }에서 열었습니다.
polaris-tender-banner-reopen = 다시 열기
polaris-tender-banner-continue-here = Polaris에서 계속 열기 (이번 세션)

polaris-tender-banner-error-self-default = [보조선] Polaris가 시스템 기본 브라우저로 설정되어 있어 { $site }을(를) 넘길 수 없습니다. 설정에서 Chrome 또는 Edge를 선택해 주세요.
polaris-tender-banner-error-no-browser = [보조선] { $site }을(를) 열 수 있는 외부 브라우저를 찾지 못했습니다. 보조선 설정을 확인해 주세요.
polaris-tender-banner-open-settings = 설정 열기
