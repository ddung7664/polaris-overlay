# Project Polaris — Architecture & Implementation Spec

## 1. 프로젝트 개요 (Overview)

* **프로젝트명:** Polaris (`polaris.exe`)
* **컨셉:** 스텔라이브(StelLive) 시청자·팬덤 특화 오픈소스 데스크톱 브라우저
* **타깃 OS:** Windows 10/11 (x86_64)
* **기반 엔진:** Mozilla Gecko (`Firefox ESR` 업스트림 풀 소스 포크)
* **라이선스 및 저작권 정책:**
  * **프로젝트 전체 배포(Larger Work) 및 Polaris 자체 제작 코드(모듈·스크립트·WebExtension):** **GNU GPL v3.0 (`GPL-3.0-or-later`, `LICENSE`)** 적용 (MPL 2.0 제3.3조 Secondary License 호환 조항을 통해 타인의 클로즈드 소스 결합·재배포 차단)
  * **기존 Gecko 엔진 파일 및 Mozilla 파생 오버레이(`branding/polaris/` 등):** 원 라이선스인 **MPL 2.0 (`LICENSE-MPL-2.0`)** 및 원 저작권 고지(`about:license`, `NOTICE`) 그대로 유지
  * 상표권 분리: `Firefox` 이름과 로고를 완전히 제거하고 `Polaris` 자체 브랜딩으로 대체
  * **하이브리드 소스 공개 정책 (Internal Dev / Public Release):**
    * **개발 빌드 (비공개):** 개인 홈랩 Git 서버(`git.arenstudio.net`, Rocky 10.3 컴퓨트 + Xpenology NFS v4.1 백엔드)에서만 관리하며 소스 공개 의무 없음
    * **배포 빌드 (외부 릴리즈):** 인스톨러(`polaris-*.installer.exe`) 외부 배포 시, 해당 릴리즈 태그의 `polaris-overlay` 소스를 외부 GitHub 퍼블릭 저장소에 동시 공개하여 GPLv3 및 MPL 2.0 제3.2조·제3.3조를 준수하고 홈랩 외부 트래픽을 분리함
* **개발 원칙:**
  * Electron/WebView 래퍼 방식이 아닌 **순수 Gecko C++/Rust/XHTML 네이티브 엔진 풀 빌드**로 성능과 안정성 확보
  * 외부 상용 서비스나 클라우드 CDN에 의존하지 않는 **완전 자급자족형 로컬 빌드 및 자체 홈랩 인프라 배포 파이프라인** 구축
  * AI 에이전트(Antigravity)는 코드베이스 내비게이션, 패치 생성, 빌드·링커 디버깅 보조용으로 활용하며, 모든 핵심 아키텍처와 파이프라인 제어는 개발자가 직접 주도함

## 2. 인프라 아키텍처 및 저장소 구조 (Infrastructure & Git)

홈랩 서버(`potatoServer`, HPE ProLiant MicroServer Gen10 Plus, Xeon E-2246G, 32GB RAM, ESXi)의 **4계층 역할 분리 아키텍처(컴퓨트-스토리지 완전 분리)**와 외부 GitHub 퍼블릭 미러, 로컬 빌드 환경을 연동함.

* **네트워크 & 엣지 게이트웨이 계층 — NAVIX 10.3 (VM):**
  * DDNS 갱신, WireGuard(`10.10.10.1/24`), Xray(VLESS + Reality) 전담
  * **Nginx 리버스 프록시 + SSL 종단**을 통해 외부 HTTPS 트래픽(`*.arenstudio.net`)을 내부 백엔드 VM으로 라우팅
* **애플리케이션 서비스 계층 (Compute) — Rocky 10.3 (VM):**
  * 비공개 개발 Git 서버(`git.arenstudio.net`, 리포지토리: `polaris-overlay`) 데몬 운영 (`origin` 원격지)
  * Git 저장소 실제 데이터는 VM 로컬 디스크가 아닌 Xpenology의 NFS v4.1 마운트 경로(`/mnt/xpenology-git`)에 저장
  * `Polaris` 업데이트 메타데이터(`updates.xml`) 및 정적 배포 백엔드 서빙
* **외부 릴리즈 소스 미러 — GitHub Public Repository (`public` 원격지):**
  * 외부 배포용 릴리즈 바이너리 빌드 시에만 정제된 릴리즈 태그(`v*`)를 푸시하여 MPL 2.0 소스 공개 의무 충족 및 홈랩 Git 서버 부하 차단
* **로컬 AI 추론 계층 — AlmaLinux 10.3 (VM):**
  * CPU/RAM 기반 로컬 LLM 추론 엔진(`llama.cpp` 등) 전담
* **전담 스토리지 계층 (Storage) — Xpenology (`DDUNG2Station`, VM):**
  * **Git 저장소 백엔드 (`/volume1/git-repos`):** Rocky 10.3 VM에 **NFS v4.1**(`_netdev,noatime`)로 마운트하여 POSIX 파일 락킹 및 권한 호환성 확보 (SMB/CIFS 사용 금지)
  * **릴리즈 아티팩트 볼륨 (`/volume1/polaris-releases`, 1TB):** 빌드된 `polaris-*.installer.exe` 및 `SHA256SUMS` 보관 및 스냅샷 백업
* **로컬 빌드 노드 — Windows 11 Desktop:**
  * AMD Ryzen 5 5600X (6C/12T), 32GB DDR4 RAM
  * **`E:` (Seagate FireCuda 520 1TB NVMe):** 모든 빌드 도구(`E:\Tools`), 소스 트리, 컴파일 캐시(`E:\polaris-build`) 전담
  * **`C:` (Kioxia 512GB NVMe):** OS 및 최소 시스템 공용 SDK(`Windows Kits`) 외 빌드 데이터 쓰기 금지
  * **`D:` (Seagate BarraCuda 2TB HDD):** 완성된 `polaris-*.installer.exe` 로컬 아카이브 백업 전용 (빌드 I/O 미사용)

### 2.1 Rocky 10.3 ↔ Xpenology Git 스토리지 연동 규격
* **Xpenology 공유 폴더:** `/volume1/git-repos` (Rocky 10.3 내부 IP 전용 NFS 권한, Squash 매핑 안 함)
* **Rocky 10.3 마운트 (`/etc/fstab`):**
  ```text
  <Xpenology_IP>:/volume1/git-repos  /mnt/xpenology-git  nfs4  defaults,_netdev,noatime  0 0
  ```
* **Git 서버 저장소 루트:** `/mnt/xpenology-git` (Forgejo/Gitea `ROOT` 경로 또는 순정 Git SSH bare 저장소 경로)

### 2.2 로컬 `E:` 드라이브 전체 디렉터리 구조

거대한 Mozilla 전체 소스와 툴체인은 `E:` 드라이브에만 격리하고, Git 원격 저장소(`origin`: Rocky+Xpenology 내부 Git / `public`: 외부 GitHub)에는 **오버레이(Overlay) + 패치(Patch)** 저장소(`polaris-overlay`)만 관리함.

```text
E:\
├── Tools\                             # 빌드 툴체인 통합 경로 (C: 드라이브 점유 방지)
│   ├── VS2022\
│   │   ├── BuildTools\                # Visual Studio 2022 Build Tools 본체
│   │   ├── Cache\                     # VS 설치 패키지 캐시
│   │   └── Shared\                    # 공용 구성 요소 및 SDK
│   └── mozilla-build\                 # MozillaBuild (MSYS2 셸, Make, Python)
└── polaris-build\                     # 빌드 작업 및 컴파일 캐시 루트
    ├── state\                         # MOZBUILD_STATE_PATH (Clang, Node.js 등)
    ├── cargo\                         # CARGO_HOME (Rust 크레이트 캐시)
    ├── rustup\                        # RUSTUP_HOME (Rust 툴체인)
    ├── tmp\                           # TMPDIR (컴파일 임시 파일 경로)
    ├── mozilla-source\                # Firefox ESR 업스트림 로컬 캐시 (Git 추적 제외)
    └── polaris-overlay\               # Git 연동 저장소 (origin: 내부 Git / public: 외부 GitHub)
        ├── branding\polaris\          # browser/branding/unofficial 기반 Polaris 브랜딩 오버레이
        │   ├── branding.nsi           # Windows NSIS 인스톨러 표시 이름, 게시자, 설치 경로 정의
        │   ├── configure.sh           # MOZ_APP_DISPLAYNAME="Polaris" 등 빌드 변수
        │   ├── firefox.ico            # Polaris 메인 애플리케이션 아이콘
        │   └── content\               # about:dialog 로고 및 워드마크 리소스
        ├── patches\                   # Gecko ESR 엔진 및 UI 커스터마이징 .patch 목록
        │   └── series                 # 패치 적용 순서 정의 파일
        ├── policies\
        │   └── policies.json          # 기본 검색엔진, 텔레메트리 비활성화, 기본 확장 정책
        ├── scripts\
        │   ├── prepare.sh             # 업스트림 ESR 소스에 브랜딩, 정책, 패치 자동 적용
        │   └── publish.ps1            # 빌드된 Installer와 SHA-256 해시를 Xpenology/Rocky로 배포
        ├── LICENSE                    # GNU GPL v3.0 전문 (프로젝트 전체 및 자체 코드)
        ├── LICENSE-MPL-2.0            # MPL 2.0 전문 (업스트림 Gecko 및 Mozilla 파생 파일)
        ├── NOTICE                     # Mozilla Firefox(Gecko) 파생 저작물 및 상표권 분리 고지
        ├── mozconfig                  # Windows x64 ESR 릴리즈 빌드 설정
        └── POLARIS_SPEC.md            # 본 프로젝트 명세서
```

## 3. 로컬 빌드 환경, 보안 예외 및 `mozconfig` 명세

### 3.1 `E:` 드라이브 기반 툴체인 설치 및 환경 변수 격리
`C:` 드라이브 용량 소모를 막기 위해 빌드 도구 설치 경로와 툴체인 캐시 환경 변수를 모두 `E:`로 고정함.

1. **Visual Studio 2022 Build Tools (`E:\Tools\VS2022` 설치):**
   ```powershell
   winget install Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --norestart --installPath E:\Tools\VS2022\BuildTools --path cache=E:\Tools\VS2022\Cache --path shared=E:\Tools\VS2022\Shared --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```
2. **MozillaBuild (`E:\Tools\mozilla-build` 설치):**
   * 공식 `MozillaBuildSetup-Latest.exe` 설치 시 대상 경로를 `E:\Tools\mozilla-build`로 지정.
3. **영구 사용자 환경 변수 설정 (`C:\Users` 캐시 격리):**
   ```powershell
   $base = "E:\polaris-build"
   New-Item -ItemType Directory -Path "$base\mozilla-source", "$base\polaris-overlay", "$base\state", "$base\cargo", "$base\rustup", "$base\tmp" -Force
   [Environment]::SetEnvironmentVariable("MOZBUILD_STATE_PATH", "$base\state", "User")
   [Environment]::SetEnvironmentVariable("CARGO_HOME", "$base\cargo", "User")
   [Environment]::SetEnvironmentVariable("RUSTUP_HOME", "$base\rustup", "User")
   ```
   *(MozillaBuild 셸 진입 시 `export TMPDIR=/e/polaris-build/tmp`를 지정하여 컴파일 임시 파일도 `E:`로 격리함.)*

### 3.2 Bitdefender 보안 예외 등록 (필수)
로컬 환경에서 사용 중인 **Bitdefender**의 실시간 감시 및 **Advanced Threat Defense(ATD)**가 대량 오브젝트 파일 생성을 오탐하여 빌드를 지연·차단하는 것을 방지하기 위해 아래 경로를 예외(바이러스 백신 / 고급 위협 방어 / 온라인 위협 방어)에 등록함.
* `E:\polaris-build`
* `E:\Tools\mozilla-build`
* `E:\Tools\VS2022`

### 3.3 표준 `mozconfig` 설정

```ini
# 타깃 아키텍처 (Windows x86_64)
ac_add_options --target=x86_64-pc-windows-msvc

# 릴리즈 최적화
ac_add_options --enable-release
ac_add_options --enable-optimize
ac_add_options --disable-debug

# Polaris 브랜딩 및 바이너리 식별자
ac_add_options --with-branding=browser/branding/polaris
ac_add_options --with-app-name=polaris
ac_add_options --with-app-basename=Polaris

# MPL 2.0 소스 저장소 메타데이터 (about:buildconfig 자동 표기용)
export MOZ_SOURCE_REPO="https://github.com/arenstudio/polaris-overlay"
export MOZ_SOURCE_CHANGESET="$(git -C /e/polaris-build/polaris-overlay rev-parse HEAD)"

# 텔레메트리 및 불필요한 Mozilla 백그라운드 서비스 제거
ac_add_options --disable-crashreporter
ac_add_options --disable-updater
export MOZ_TELEMETRY_REPORTING=0
```

## 4. GPLv3 / MPL 2.0 및 상표권 분리 준수 기준 (외부 배포 시 필수)

1. **소스 제공 의무 (GPLv3 제6조 & MPL 2.0 제3.2조):**
   * 외부 배포 바이너리를 빌드할 때는 반드시 해당 커밋/태그를 외부 GitHub 퍼블릭 저장소(`public` 원격지)에 푸시하여 무상으로 접근 가능하게 유지하며, 마지막 배포일로부터 최소 3년간 보존함.
   * Project Polaris 전체 결합물(Larger Work) 및 자체 제작 모듈은 `GPL-3.0-or-later`로 배포되므로, 제3자가 이를 수정·결합해 재배포할 경우 전체 파생 소스 공개가 강제됨.
2. **필수 고지 유지 (MPL 2.0 제3.1조 & 제3.3조):**
   * 브라우저 내장 `about:license` 페이지를 보존하고, 수정된 기존 Mozilla 파일 및 `browser/branding/unofficial` 파생 파일 상단의 MPL 2.0 라이선스 헤더 주석을 삭제하지 않음 (`LICENSE-MPL-2.0` 동봉).
   * 배포 페이지 및 릴리즈 노트에 `GPL-3.0-or-later` 및 `MPL 2.0` 라이선스 안내, 공개 소스 저장소 URL, Mozilla 비제휴(Independent build) 안내 문구를 명시함.
3. **상표권 분리 (MPL 2.0 제2.1조 예외 사항):**
   * 실행 아이콘, 앱 이름(`Polaris`), 설치 경로, 레지스트리 키, User-Agent 식별자 및 기본 서비스 엔드포인트에서 공식 Firefox 상표 및 Mozilla 전용 백엔드 의존성을 완전히 제거함.

## 5. 스텔라이브 특화 기능 로드맵 (Feature Roadmap)

기본 브랜딩 빌드 파이프라인이 안정화된 후, 내장 WebExtension 및 오버레이 패치 형태로 아래 모듈을 순차 통합함.

1. **사이드바 라이브 허브 (Sidebar Live Panel):**
   * 치지직(CHZZK) 및 유튜브 공식 채널 실시간 온에어(On-Air) 상태, 방송 일정, 공식 공지 피드를 사이드바 패널에 통합.
2. **로컬 인증 기반 팔로우 경과일 조회 위젯:**
   * 외부 비공식 웹 서버에 네이버/치지직 세션 쿠키를 위임하지 않고, 브라우저 내부 Same-Origin 컨텍스트로 공식 API의 팔로우 시작일(`followingSince`)만 안전하게 파싱·표시.
3. **멀티뷰 & 다중 PIP(Picture-in-Picture) 최적화:**
   * 합방 및 동시 시청을 위한 분할 화면(Grid View) 레이아웃과 Gecko 순정 PIP 창 다중 실행/채팅 오버레이 지원.
4. **전용 UI 테마 및 커스텀 새 탭 (`about:newtab`):**
   * 북극성·스타라이트 콘셉트의 다크 테마 기본 적용 및 공식 채널·라운지·팬카페 퀵 링크 제공.

## 6. 단계별 실행 마일스톤 (Milestones)

* **Phase 1: `E:` 드라이브 빌드 환경 구축 및 1차 브랜딩 패키징 (현재 단계)**
  * [ ] Visual Studio 2022 Build Tools(`E:\Tools\VS2022`), MozillaBuild(`E:\Tools\mozilla-build`) 설치 및 `E:\polaris-build` 환경 변수(`MOZBUILD_STATE_PATH`, `CARGO_HOME`, `RUSTUP_HOME`) 적용 확인
  * [ ] Bitdefender 예외 목록에 `E:\polaris-build`, `E:\Tools\mozilla-build`, `E:\Tools\VS2022` 등록 확인
  * [ ] Xpenology(`/volume1/git-repos`) NFS v4.1 마운트 및 Rocky 10.3(`git.arenstudio.net`) 비공개 개발 저장소(`origin`) 생성 후 `polaris-overlay` 초기 푸시
  * [ ] `E:\polaris-build\mozilla-source`에 Firefox ESR 클론 및 `./mach bootstrap` 완료
  * [ ] `browser/branding/polaris` 구성 후 `./mach build` 및 `./mach package`로 첫 `polaris-*.installer.exe` 생성 검증
* **Phase 2: 4계층 홈랩 배포 및 하이브리드 Git 릴리즈 파이프라인 연동**
  * [ ] Xpenology (`DDUNG2Station`) 1TB 릴리즈 볼륨 및 Rocky 10.3 정적 서빙 경로 구성
  * [ ] NAVIX 10.3 Nginx 리버스 프록시 라우팅 및 SSL 종단 연결
  * [ ] 외부 배포용 GitHub 퍼블릭 저장소(`public` 원격지) 연동 및 `publish.ps1` 배포 자동화 구축
* **Phase 3: 스텔라이브 특화 기능 구현**
  * [ ] 전용 UI 테마, 커스텀 새 탭, 사이드바 라이브 패널, 로컬 팔로우 경과일 위젯 및 멀티뷰 통합
