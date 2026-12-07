# Project Polaris (`polaris.exe`)

**Polaris**는 스텔라이브(StelLive) 시청자와 팬덤을 위해 설계된 오픈소스 Windows(x86_64) 네이티브 데스크톱 브라우저입니다. Electron이나 WebView 래퍼가 아닌 **순수 Mozilla Gecko (`Firefox ESR`) 엔진 풀 빌드**를 기반으로 성능, 보안, 확장 프로그램 호환성을 모두 유지하면서 시청 편의 기능을 제공합니다.

**Polaris** is an open-source, native Windows (x86_64) desktop browser tailored for StelLive viewers and community members. Built as a **full native Mozilla Gecko (`Firefox ESR`) fork**—rather than an Electron or WebView wrapper—it preserves full browser performance, security, and WebExtension compatibility while adding dedicated viewing features.

---

## 1. Key Principles & Roadmap / 주요 원칙 및 로드맵

### Core Design / 핵심 설계
* **Pure Native Gecko Engine / 순수 Gecko 네이티브 빌드:** Full C++/Rust/XHTML build on top of Firefox ESR (`esr153`), supporting native multi-process isolation and hardware acceleration. / Firefox ESR 기반 C++/Rust/XHTML 풀 빌드로 네이티브 멀티프로세스 격리 및 하드웨어 가속 지원.
* **Privacy & Minimal Bloat / 텔레메트리 및 불필요 기능 제거:** Telemetry, crash reporter, Pocket, and Mozilla updater/accounts are disabled by default (`mozconfig` & `policies.json`). / 기본 설정에서 텔레메트리, 크래시 리포터, Pocket, Mozilla 계정 및 업데이터 비활성화.
* **Trademark Separation / 상표권 완전 분리:** Official Firefox trademarks, logos, and Mozilla-specific service endpoints are replaced with independent Polaris branding. / 공식 Firefox 상표, 로고 및 Mozilla 전용 백엔드 엔드포인트를 제거하고 Polaris 자체 브랜딩 적용.

### Planned Features / 스텔라이브 특화 기능 로드맵
1. **Sidebar Live Hub / 사이드바 라이브 허브:** Real-time CHZZK & YouTube official channel on-air status, schedules, and notice feeds in the browser sidebar. / 치지직·유튜브 공식 채널 실시간 온에어 상태, 방송 일정 및 공지 피드 통합.
2. **Local Same-Origin Follow Duration Widget / 로컬 인증 기반 팔로우 경과일 위젯:** Parses `followingSince` directly inside the browser's Same-Origin context without ever delegating Naver/CHZZK session cookies to external servers. / 외부 서버에 세션 쿠키를 위임하지 않고 브라우저 내부 Same-Origin 컨텍스트에서 안전하게 팔로우 경과일 표시.
3. **Multi-View & Multi-PIP / 멀티뷰 & 다중 PIP:** Split-screen grid layouts and native multi-window Picture-in-Picture with chat overlay support for collaborative streams. / 합방 동시 시청을 위한 분할 화면 및 Gecko 순정 다중 PIP·채팅 오버레이 지원.
4. **Custom Starlight Theme & New Tab / 전용 테마 & 커스텀 새 탭:** Polaris starlight dark theme and quick links to official channels, lounges, and fan cafes. / 북극성·스타라이트 콘셉트 다크 테마 및 공식 채널·라운지·팬카페 퀵 링크 제공.

---

## 2. Repository Layout / 저장소 구조

`polaris-overlay` manages only the branding overlay, engine patches, enterprise policies, build config, and helper scripts applied on top of upstream Firefox ESR source code.  
`polaris-overlay`는 거대한 Firefox ESR 원본 소스 위에 덧씌우는 브랜딩 오버레이, 패치, 정책, 빌드 설정(`mozconfig`) 및 보조 스크립트만 관리합니다.

```text
polaris-overlay/
├── branding/polaris/          # Polaris branding overlay (applied over browser/branding/unofficial)
│   ├── content/               # about:dialog logo & wordmark asset specs
│   ├── locales/en-US/         # Fluent & legacy brand strings
│   ├── branding.nsi           # Windows NSIS installer definitions
│   ├── configure.sh           # Build-time brand variables
│   └── firefox.ico            # Polaris application icon
├── patches/
│   ├── 0001-polaris-vendor.patch  # Sets MOZ_APP_VENDOR to ArenStudio
│   └── series                 # Ordered patch list applied to ESR source
├── policies/
│   └── policies.json          # Default enterprise policies (telemetry/Pocket disabled)
├── scripts/
│   └── prepare.sh             # Applies branding, mozconfig, policies, and patches to ESR source
├── LICENSE                    # GNU General Public License v3.0 (GPL-3.0-or-later)
├── LICENSE-MPL-2.0            # Mozilla Public License v2.0 (for upstream Gecko / Mozilla-derived files)
├── NOTICE                     # Attribution, non-affiliation, and trademark notices
└── mozconfig                  # Windows x86_64 release build configuration
```

---

## 3. Building from Source (Windows 10/11 x86_64) / 소스에서 빌드하기

### Prerequisites / 사전 요구 사항
* **Visual Studio 2022 Build Tools** (with `Desktop development with C++` / `Microsoft.VisualStudio.Workload.VCTools` and Windows 10/11 SDK)
* **MozillaBuild** (MSYS2 shell, Make, Python)
* **Git** & sufficient disk space (~60+ GB recommended for Firefox ESR source + object directory + toolchains)

### Build Steps / 빌드 순서

1. **Clone upstream Firefox ESR (`esr153`) / 업스트림 Firefox ESR 소스 클론:**
   Inside the MozillaBuild shell (`start-shell.bat`):
   ```bash
   git clone --depth 1 --single-branch --branch esr153 https://github.com/mozilla-firefox/firefox.git mozilla-source
   cd mozilla-source
   ```

2. **Bootstrap build toolchains / 빌드 툴체인 부트스트랩:**
   Select **Firefox for Desktop** (full build, not Artifact Mode):
   ```bash
   ./mach bootstrap --application-choice=browser
   ```
   *(Restart the MozillaBuild shell after bootstrap completes so updated `PATH` and toolchains take effect. / 완료 후 새 셸을 열어 툴체인 경로를 반영하세요.)*

3. **Apply the Polaris overlay / Polaris 오버레이 적용:**
   Adjust paths in `scripts/prepare.sh` and `mozconfig` if your local layout differs, then apply the overlay and patches:
   ```bash
   /path/to/polaris-overlay/scripts/prepare.sh
   ```

4. **Build & package the Windows installer / 빌드 및 인스톨러 패키징:**
   ```bash
   cd mozilla-source
   ./mach build
   ./mach package
   ```
   The generated installer (`polaris-*.installer.exe`) will be placed under `obj-x86_64-pc-windows-msvc/dist/install/sea/`.  
   생성된 인스톨러(`polaris-*.installer.exe`)는 `obj-x86_64-pc-windows-msvc/dist/install/sea/` 경로에 출력됩니다.

---

## 4. License & Notices / 라이선스 및 고지

* **Project Polaris (Larger Work) & Original Modules/Scripts:** Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** ([`LICENSE`](LICENSE)), pursuant to MPL 2.0 Section 3.3 (Secondary Licenses).
  * Project Polaris 전체 결합물(Larger Work) 및 자체 제작 모듈·스크립트는 **GNU GPL v3.0 이상**으로 배포됩니다.
* **Upstream Mozilla Gecko / Firefox ESR & Mozilla-Derived Files:** Remain licensed under the **Mozilla Public License v2.0 (`MPL-2.0`)** ([`LICENSE-MPL-2.0`](LICENSE-MPL-2.0)) with all original Mozilla copyright headers and `about:license` preserved intact.
  * 기존 Gecko 엔진 파일과 Mozilla 파생 오버레이 파일은 **MPL 2.0** 및 원 저작권 고지를 그대로 유지합니다.
* **Non-Affiliation / 비제휴 고지:**
  * Polaris is an independent open-source distribution maintained by ArenStudio and is **NOT** affiliated with, endorsed by, or sponsored by the **Mozilla Foundation** or **Mozilla Corporation**.
  * Polaris is an unofficial fan-made project for StelLive viewers and is **NOT** officially affiliated with, produced by, or endorsed by **StelLive (스텔라이브)**.
* See [`NOTICE`](NOTICE) for full legal, attribution, and trademark separation details. / 상세한 법적 고지 및 상표권 분리 안내는 [`NOTICE`](NOTICE)를 참고하세요.
