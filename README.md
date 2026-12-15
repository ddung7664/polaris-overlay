![Project Polaris](assets/banner.jpg)

# Project Polaris (`polaris.exe`)

**Polaris**는 스텔라이브(StelLive) 시청자와 팬덤을 위해 설계된 오픈소스 Windows(x86_64) 네이티브 데스크톱 브라우저입니다. **순수 Mozilla Gecko (`Firefox ESR 153`) 엔진 풀 빌드**를 기반으로 브라우저 본연의 성능, 보안, 확장 프로그램 호환성을 유지하면서 시청 편의 기능과 프라이버시 중심 기본값을 제공합니다.

**Polaris** is an open-source, native Windows (x86_64) desktop browser tailored for StelLive viewers and community members. Built as a **full native Mozilla Gecko (`Firefox ESR 153`) fork**, it preserves full browser performance, security, and WebExtension compatibility while adding dedicated viewing features and privacy-first defaults.

---

## 1. Key Features / 주요 기능

Polaris는 **항해술(Celestial Navigation)** 콘셉트의 내장 모듈로 구성되어 있습니다.

* **소나 (`Sonar`) — 실시간 방송 및 일정 백그라운드 허브**
  * 치지직(CHZZK) 실시간 방송 상태 폴링, 오늘의 공식 방송 일정 동기화(`stellight.fans` 연동), 데스크톱 뱅온 알림(클릭 시 방송 탭 바로 열기)을 지원합니다.
* **스타맵 (`StarMap`) — 커스텀 새 탭 & 홈 대시보드**
  * 시계, 통합 검색창, 바로가기 타일, 소나 연동 실시간 뱅온·일정 요약, 유튜브·네이버 카페 공지·X(테마와 분리된 독립 구독, 최대 3명 · 요청 제한 보호)·치지직 다시보기 피드 및 화이트 기반 **폴라리스 오로라** / 멤버 테마·브라우저 UI 툴바 연동을 제공합니다. (`about:preferences#polaris`에서 기본 홈과 언제든 전환 가능)
* **등대 (`Lighthouse`), 항해 일지 (`Logbook`), 선원수첩 (`CrewPass`), 선실 (`Cabin`) — 사이드바 패널**
  * **등대:** 실시간 방송·일정·공식 링크 및 사용자 클립/팬 링크 북마크를 한곳에서 확인합니다.
  * **항해 일지:** 뱅온 알림 이력과 치지직·유튜브 시청 기록(스텔라이브 필터 포함)을 조회합니다.
  * **선원수첩:** 브라우저 내 네이버/치지직 로그인 세션을 로컬에서 직접 읽어 팔로우 일수, 구독 개월 수, 최근 방송 정보를 표시합니다.
  * **선실 (`Cabin`):** Gecko 컨테이너 탭(`ContextualIdentityService`) 기반으로 치지직·유튜브·X 부계정 및 작업 공간의 로그인과 쿠키를 분리합니다.
  * **미디어 재생 카드:** 다른 탭에서 재생 중인 방송·영상을 사이드바에서 바로 일시정지/재생, 음소거, 탭 이동할 수 있습니다.
* **아스트롤라베 (`Astrolabe`) — 멀티뷰 & 스플릿 뷰**
  * 2인 네이티브 스플릿 뷰 연동 및 최대 15인 동시 시청 전용 그리드 멀티뷰(`about:astrolabe`, 기본 전체 음소거 진입, 솔로 오디오 `S`, 포커스 확대 `Esc`, 영상만 보기, 창/채팅 경계선 드래그 및 더블클릭 초기화, 우측 멤버별 실시간 채팅)를 제공합니다.
  * **참고:** 현재 각 슬롯이 독립된 웹 플레이어로 동작해 CPU·GPU·메모리 부하가 크므로, **4인 이상의 방송을 한 번에 시청하는 것은 권장하지 않습니다.**
* **비콘 (`Beacon`) — 로컬 Discord Rich Presence**
  * 외부 중계 서버 없이 로컬 Discord IPC(`\\.\pipe\discord-ipc-*`)로 치지직·유튜브·아스트롤라베 시청 상태를 표시합니다(사생활 보호 창 자동 제외, 프라이버시 모드 지원).
* **브릿지 (`Bridge`) & 첫 실행 온보딩 · 내장 편의 기능**
  * 가로 탭 / 세로 탭 / 컴팩트 세로 탭(호버 확장) 3종 레이아웃, 둥근 콘텐츠 뷰포트, 컴팩트 툴바 밀도, 첫 실행 온보딩 마법사, 타 브라우저 데이터 가져오기, 네이티브 구역 캡처(`Ctrl+Shift+S`)·로컬 오프라인 번역(Firefox Translations)·비활성 탭 자동 언로드 노출, 치지직·미디어 최적화 프리셋 및 사용자 정의 미디어 규칙 편집기(`about:preferences#polarisMediaRules`)를 제공합니다.
* **보조선 (`Tender`) — DRM OTT 외부 브라우저 핸드오프**
  * Widevine VMP 제약이 있는 OTT 사이트(Netflix, Disney+, TVING, Wavve, Coupang Play 등) 감지 시 설치된 Chrome·Edge·Whale·Brave 등으로 안전하게 연결합니다.
* **자체 네이티브 자동 업데이트 채널 & 공식 웹 포털**
  * Gecko 내장 업데이터(`updater.exe`)와 Polaris 전용 RSA-4096 MAR 서명 검증을 통해 백그라운드 자동 업데이트 및 신속한 보안 핫픽스 배포를 지원합니다 (`updates.arenstudio.net` → GitHub Releases 2계층 자동 페일오버).
  * 공식 웹 포털(`https://polaris.arenstudio.net`)에서 다운로드, 기능 소개, 도움말(`/help`), 이용약관(`/terms`), 개인정보처리방침(`/privacy`)을 제공합니다.
* **프라이버시 & 기본 보안**
  * Mozilla Telemetry, Crash Reporter, Studies, Accounts/Sync, 내장 AI/Pocket/Suggest 비활성화, **Quad9 DNS over HTTPS (DoH)** 기본 적용, **uBlock Origin** 기본 내장.

### Next Update Milestone / 다음 업데이트 마일스톤 (`v0.2.1`)

* **아스트롤라베 (`Astrolabe`) 멀티뷰 경량화 및 Gecko 엔진 최적화:**
  * 비포커스/소형 슬롯 자동 저화질(ABR) 유도 및 프레임 레이트(FPS) 스로틀링을 통한 GPU·CPU 디코딩 부하 절감
  * 엔진 네트워크·콘텐츠 정책 단계에서의 불필요 리소스(채팅 WebSocket·썸네일·트래커) 차단 및 비포커스 JS 타이머 스로틀링
  * 비가시 슬롯 레이어 합성 중지, 전용 콘텐츠 프로세스 풀링 및 하이브리드 스트림 직결 재생 구조 검토

---

## 2. Repository Layout / 저장소 구조

`polaris-overlay`는 거대한 Firefox ESR 원본 소스 위에 덧씌우는 브랜딩 오버레이, 엔진 패치, 자체 모듈, 엔터프라이즈 정책, 빌드 설정(`mozconfig`) 및 보조 스크립트만 관리합니다.

```text
polaris-overlay/
├── branding/polaris/          # Polaris 브랜딩 오버레이 및 MAR 서명 공개키(certs/*.der)
├── patches/                   # Firefox ESR 소스에 적용되는 순차 패치 (0001 ~ 0031)
│   └── series                 # 패치 적용 순서 목록
├── policies/
│   └── policies.json          # 엔터프라이즈 정책 (Telemetry/AI/Pocket 비활성화, uBlock Origin 필터 등)
├── scripts/
│   ├── generate-mar-keys.ps1  # MAR 서명용 RSA-4096 키페어 생성 스크립트
│   └── prepare.sh             # 브랜딩·src·mozconfig·정책·패치를 ESR 소스에 적용
├── server/PolarisUpdateServer/# 경량 ASP.NET Core 업데이트 메타데이터 및 MAR 서빙 서버
├── src/                       # Polaris 자체 브라우저 모듈, UI, FTL 번역 및 내장 확장
├── LICENSE                    # GNU General Public License v3.0 or later (GPL-3.0-or-later)
├── LICENSE-MPL-2.0            # Mozilla Public License v2.0 (업스트림 Gecko / Mozilla 파생 파일)
├── NOTICE                     # 법적 고지, 저작자 표시 및 상표권 분리 안내
├── THIRD_PARTY_NOTICES.md     # 서드파티 오픈소스 라이선스 고지 (stellastatus, Zen Browser, uBlock Origin 등)
├── PRIVACY.md                 # 개인정보처리방침 (Privacy Policy)
├── TERMS.md                   # 이용 약관 (Terms of Use)
└── mozconfig                  # Windows x86_64 릴리스 빌드 설정
```

---

## 3. Building from Source (Windows 10/11 x86_64) / 소스에서 빌드하기

### Prerequisites / 사전 요구 사항
* **Visual Studio 2022 Build Tools** (`Desktop development with C++` / `Microsoft.VisualStudio.Workload.VCTools` 및 Windows 10/11 SDK)
* **MozillaBuild** (MSYS2 셸, Make, Python)
* **Git** 및 충분한 디스크 여유 공간 (Firefox ESR 소스 + 빌드 결과물 + 툴체인 포함 약 60 GB 이상 권장)

### Build Steps / 빌드 순서

1. **업스트림 Firefox ESR (`esr153`) 소스 클론:**
   MozillaBuild 셸(`start-shell.bat`)에서 실행합니다:
   ```bash
   git clone --depth 1 --single-branch --branch esr153 https://github.com/mozilla-firefox/firefox.git mozilla-source
   cd mozilla-source
   ```

2. **빌드 툴체인 부트스트랩:**
   **Firefox for Desktop** (Artifact Mode가 아닌 풀 빌드)을 선택합니다:
   ```bash
   ./mach bootstrap --application-choice=browser
   ```
   *(완료 후 `PATH` 및 툴체인 반영을 위해 MozillaBuild 셸을 다시 열어 주세요.)*

3. **Polaris 오버레이 적용:**
   로컬 경로에 맞게 `scripts/prepare.sh`와 `mozconfig`를 확인한 뒤 오버레이와 패치를 적용합니다:
   ```bash
   /path/to/polaris-overlay/scripts/prepare.sh
   ```

4. **빌드 및 Windows 인스톨러(한국어판 포함) 패키징:**
   ```bash
   cd mozilla-source
   ./mach build
   ./mach package
   ./mach build installers-ko
   ```
   생성된 한국어 인스톨러(`polaris-*.ko.win64.installer.exe`)는 `obj-x86_64-pc-windows-msvc/dist/` 경로에 출력됩니다. (소스에서 직접 빌드할 때는 자체 MAR 서명 키를 생성해야 하며, 미생성 시 `mozconfig`에서 `--disable-updater`를 사용하세요.)

---

## 4. License, Legal & Policies / 라이선스 및 정책

* **Project Polaris (Larger Work) & Original Modules/Scripts:** Licensed under **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** ([`LICENSE`](LICENSE)), pursuant to MPL 2.0 Section 3.3 (Secondary Licenses).
  * Project Polaris 전체 결합물 및 자체 제작 모듈·스크립트는 **GNU GPL v3.0 이상**으로 배포됩니다.
* **Upstream Mozilla Gecko / Firefox ESR & Mozilla-Derived Files:** Remain licensed under **Mozilla Public License v2.0 (`MPL-2.0`)** ([`LICENSE-MPL-2.0`](LICENSE-MPL-2.0)) with all original Mozilla copyright headers and `about:license` preserved intact.
* **Third-Party Components:** See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) (`stellastatus`, `stellight-front` / `stellight-api`, `Zen Browser`, `uBlock Origin`).
* **Privacy & Terms:** See [`PRIVACY.md`](PRIVACY.md) and [`TERMS.md`](TERMS.md).
* **Non-Affiliation / 비제휴 고지:**
  * Polaris is an independent open-source distribution maintained by ArenStudio and is **NOT** affiliated with, endorsed by, or sponsored by the **Mozilla Foundation** or **Mozilla Corporation**.
  * Polaris is an unofficial fan-made project for StelLive viewers and is **NOT** officially affiliated with, produced by, or endorsed by **StelLive (스텔라이브)**.
  * See [`NOTICE`](NOTICE) for full legal, attribution, and trademark separation details.
