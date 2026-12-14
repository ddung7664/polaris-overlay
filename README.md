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
  * 시계, 통합 검색창, 바로가기 타일, 소나 연동 실시간 뱅온·일정 요약, 유튜브·네이버 카페 공지·X(로그인 세션 기반)·치지직 다시보기 피드 및 배경/멤버 테마 커스터마이징을 제공합니다. (`about:preferences#polaris`에서 기본 홈과 언제든 전환 가능)
* **등대 (`Lighthouse`), 항해 일지 (`Logbook`), 선원수첩 (`CrewPass`) — 사이드바 패널**
  * **등대:** 실시간 방송·일정·공식 링크 및 사용자 클립/팬 링크 북마크를 한곳에서 확인합니다.
  * **항해 일지:** 뱅온 알림 이력과 치지직·유튜브 시청 기록(스텔라이브 필터 포함)을 조회합니다.
  * **선원수첩:** 브라우저 내 네이버/치지직 로그인 세션을 로컬에서 직접 읽어 팔로우 일수, 구독 개월 수, 최근 방송 정보를 표시합니다.
* **브릿지 (`Bridge`) & Zen 스타일 UI/UX**
  * 가로 탭 / 세로 탭 / 컴팩트 세로 탭(호버 확장) 3종 레이아웃, 둥근 콘텐츠 뷰포트, 컴팩트 툴바 밀도, 타 브라우저 데이터 가져오기, 치지직·미디어 최적화 프리셋 및 사용자 정의 미디어 규칙 편집기(`about:preferences#polarisMediaRules`)를 제공합니다.
* **보조선 (`Tender`) — DRM OTT 외부 브라우저 핸드오프**
  * Widevine VMP 제약이 있는 OTT 사이트(Netflix, Disney+, TVING, Wavve, Coupang Play 등) 감지 시 설치된 Chrome·Edge·Whale·Brave 등으로 안전하게 연결합니다.
* **자체 네이티브 자동 업데이트 채널**
  * Gecko 내장 업데이터(`updater.exe`)와 Polaris 전용 RSA-4096 MAR 서명 검증을 통해 백그라운드 자동 업데이트 및 신속한 보안 핫픽스 배포를 지원합니다 (`updates.arenstudio.net` → GitHub Releases 2계층 자동 페일오버).
* **프라이버시 & 기본 보안**
  * Mozilla Telemetry, Crash Reporter, Studies, Accounts/Sync, 내장 AI/Pocket/Suggest 비활성화, **Quad9 DNS over HTTPS (DoH)** 기본 적용, **uBlock Origin** 기본 내장.
* **예정된 기능 (Roadmap):** **아스트롤라베 (`Astrolabe`)** — 2인 네이티브 스플릿 뷰 및 다인 동시 시청 그리드 멀티뷰.

---

## 2. Repository Layout / 저장소 구조

`polaris-overlay`는 거대한 Firefox ESR 원본 소스 위에 덧씌우는 브랜딩 오버레이, 엔진 패치, 자체 모듈, 엔터프라이즈 정책, 빌드 설정(`mozconfig`) 및 보조 스크립트만 관리합니다.

```text
polaris-overlay/
├── branding/polaris/          # Polaris 브랜딩 오버레이 및 MAR 서명 공개키(certs/*.der)
├── patches/                   # Firefox ESR 소스에 적용되는 순차 패치 (0001 ~ 0026)
│   └── series                 # 패치 적용 순서 목록
├── policies/
│   └── policies.json          # 엔터프라이즈 정책 (Telemetry/AI/Pocket 비활성화, uBlock Origin 필터 등)
├── scripts/
│   ├── generate-mar-keys.ps1  # MAR 서명용 RSA-4096 키페어 생성 스크립트
│   ├── prepare.sh             # 브랜딩·src·mozconfig·정책·패치를 ESR 소스에 적용
│   ├── publish.ps1            # 인스톨러 아카이브 및 해시 생성 스크립트
│   ├── publish-update.ps1     # MAR 패키징·서명 및 업데이트 채널 배포 스크립트
│   ├── release-public.sh      # 공개 릴리스 아카이브/소스 정리 스크립트
│   └── setup-env.ps1          # Windows 빌드 환경 설정 보조 스크립트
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
