# 개인정보처리방침 (Privacy Policy) — Project Polaris

시행일: 2026년 12월 14일  
운영/개발: ArenStudio (Project Polaris)

## 1. 개인정보 및 원격 측정(Telemetry) 비수집 원칙
Polaris는 사용자의 프라이버시를 최우선으로 하며, 개발자(ArenStudio)는 원격 측정·분석·크래시 수집 서버를 운영하지 않고 어떠한 개인정보나 브라우저 사용 데이터도 수집·저장·전송하지 않습니다.
- 원격 측정(Telemetry), 사용 통계, 크래시 리포트(Crash Reporter), 원격 실험(Studies / Normandy), Mozilla 계정 및 동기화(Sync), Pocket, Firefox Suggest, 브라우저 내장 AI 추천/채팅 기능은 기본 설정 및 엔터프라이즈 정책(`policies.json`)을 통해 비활성화되어 있습니다.
- ArenStudio는 사용자의 방문 기록, 북마크, 검색어, 쿠키, 로그인 자격 증명, 개인 식별 정보 등 어떠한 데이터도 수집·열람·판매하지 않습니다.

## 2. 로컬 데이터 저장 및 로컬 세션 처리
방문 기록, 북마크, 쿠키, 설정값(`prefs.js`), 사이트별 로컬 스토리지, 스타맵(StarMap) 사용자 정의 배경 파일(`IndexedDB`), 등대(Lighthouse) 북마크, 소나(Sonar) 뱅온 이력(Logbook)은 전적으로 사용자의 로컬 장치(브라우저 프로필 디렉터리)에만 저장됩니다.
- **선원수첩(CrewPass) 및 스타맵 X 피드:** 사용자가 브라우저에서 네이버/치지직 또는 X에 직접 로그인한 경우, 해당 기능은 브라우저 내부의 로컬 세션 쿠키를 직접 사용하여 팔로우·구독 상태 및 피드를 화면에 표시할 뿐, 인증 토큰이나 계정 정보를 ArenStudio 또는 제3자 중계 서버로 전송하지 않습니다.

## 3. 외부 네트워크 연결
Polaris는 사용자의 동의 없이 사용 데이터를 외부로 전송하지 않으며, 다음의 경우에만 필요한 서버와 직접 통신합니다.
1. **사용자 직접 탐색:** 사용자가 주소창에 입력하거나 링크를 클릭해 접속한 웹사이트 및 스트리밍 서버
2. **자체 자동 업데이트 채널:** 보안 핫픽스 및 새 버전 확인·배포를 위해 ArenStudio 업데이트 서버(`https://updates.arenstudio.net`) 및 보조 폴백(GitHub Releases)에 접속합니다. 이때 전달되는 정보는 업데이트 확인에 필요한 최소한의 기술 메타데이터(채널, 빌드 ID, OS 아키텍처)뿐이며, 개인 식별 정보나 사용 기록을 저장·추적하지 않습니다. 배포되는 업데이트 패키지(`.mar`)는 내장된 RSA-4096 공개키로 서명 검증을 통과한 경우에만 적용됩니다.
3. **내장 기능의 공개/세션 API 조회 (설정에서 비활성화 가능):**
   - **소나(Sonar):** 치지직 공개 API(`api.chzzk.naver.com`) 실시간 방송 상태 조회 및 공식 일정 API(`stellight.fans`) 조회
   - **스타맵(StarMap) & 항해 일지(Logbook):** 활성화된 위젯에 한해 유튜브 공개 RSS/oEmbed(`www.youtube.com`, `i.ytimg.com`), 네이버 카페 공지 API(`apis.naver.com`), 치지직 공개 VOD API(`api.chzzk.naver.com`), X GraphQL(`x.com`, 로그인 시) 조회
4. **DNS over HTTPS (DoH):** DNS 질의 암호화를 위해 기본값으로 **Quad9**(`https://dns.quad9.net/dns-query`)을 사용합니다. (`설정 > 개인 정보 및 보안`에서 변경 또는 해제 가능)
5. **보조선(Tender) 외부 브라우저 핸드오프:** DRM(Widevine VMP) 제약 OTT URL 감지 시 로컬 OS API를 통해 사용자 PC에 설치된 외부 브라우저로 URL을 전달할 뿐, 외부 서버로 URL을 전송하지 않습니다.
6. **확장 프로그램:** 기본 내장된 **uBlock Origin**의 공개 필터 목록 업데이트 및 사용자가 직접 설치·활성화한 확장 프로그램의 네트워크 요청

본 방침은 관련 오픈소스 코드 변경에 따라 갱신될 수 있으며, 최신 내용은 https://github.com/ddung7664/polaris-overlay 에서 확인할 수 있습니다.

---

# Privacy Policy — Project Polaris

Effective Date: December 14, 2026  
Developer: ArenStudio (Project Polaris)

1. **Zero Telemetry & No Usage Tracking:** ArenStudio operates no analytics, telemetry, or crash-collection servers. Polaris disables Mozilla telemetry, crash reporting, remote studies, Mozilla Accounts/Sync, Pocket, Firefox Suggest, and built-in AI features via default preferences and enterprise policies (`policies.json`). ArenStudio does not collect, store, or transmit your browsing history, bookmarks, searches, credentials, or usage analytics.
2. **Local-Only Storage & Session Processing:** All user preferences, bookmarks, history, cookies, site storage, StarMap custom backgrounds (`IndexedDB`), Lighthouse bookmarks, and Sonar logbook entries remain strictly on your local device. Features such as **CrewPass** and the **StarMap X feed** read your existing local browser session directly when you are signed in and never send tokens or credentials to ArenStudio or any intermediary proxy.
3. **External Connections:** Network requests are made directly from your device only to:
   - Websites, media servers, and WebExtensions explicitly accessed or enabled by you (including filter-list updates for the bundled **uBlock Origin** extension).
   - **Built-in Update Channel:** To check for and deliver signed updates (`.mar`), Polaris queries `https://updates.arenstudio.net` with a fallback to GitHub Releases. Only minimal technical metadata (update channel, build ID, OS target) is transmitted—no user identifiers or tracking data are collected, and packages are verified against the built-in RSA-4096 public keys before installation.
   - Public/session endpoints required by enabled built-in features: **Sonar** (`api.chzzk.naver.com`, `stellight.fans`), **StarMap / Logbook** (`www.youtube.com` RSS/oEmbed, `i.ytimg.com`, `apis.naver.com`, `api.chzzk.naver.com`, and `x.com` when signed in), each toggleable in Settings.
   - **DNS over HTTPS (DoH):** Configured by default to **Quad9** (`https://dns.quad9.net/dns-query`), which can be changed or disabled in Privacy & Security settings.
   - **Tender** checks DRM-restricted OTT URLs locally and hands off to an external browser installed on your machine via local OS APIs without transmitting URLs to ArenStudio.

Source & updates: https://github.com/ddung7664/polaris-overlay
