# 개인정보처리방침 (Privacy Policy) — Project Polaris

시행일: 2026년 12월 15일  
운영/개발: ArenStudio (Project Polaris)

본 방침은 대한민국 「개인정보 보호법」 제30조에 따라 Project Polaris(`polaris.exe`, 이하 "Polaris") 및 공식 배포 채널 이용 시 처리되는 정보와 이용자 권익 보호에 관한 사항을 안내합니다.

## 1. 철저한 무로그(No-Log)·무트래킹(Zero-Tracking) 및 외부 중계 배제 원칙
Polaris는 사용자의 프라이버시를 최우선으로 하며, 개발자(ArenStudio)는 원격 측정·분석·크래시 수집·회원 계정·중계 프록시 서버를 일절 운영하지 않고 어떠한 개인정보나 브라우저 사용 데이터도 수집·저장·전송하지 않습니다.
- 원격 측정(Telemetry), 사용 통계, 크래시 리포트(Crash Reporter), 원격 실험(Studies / Normandy), Mozilla 계정 및 동기화(Sync), Pocket, Firefox Suggest, 브라우저 내장 AI 추천/채팅 기능은 기본 설정 및 엔터프라이즈 정책(`policies.json`)을 통해 비활성화되어 있습니다.
- ArenStudio는 사용자의 방문 기록, 북마크, 검색어, 쿠키, 로그인 자격 증명, 저장된 비밀번호, 접속 IP, 개인 식별 정보 등 어떠한 데이터도 수집·기록·열람·판매하지 않습니다.
- **외부 중계 서버·CDN·트래커 배제:** 자체 업데이트 서버(`updates.arenstudio.net`)는 외부 CDN/프록시나 분석 도구를 거치지 않는 자체 호스팅 환경에서 운영되며, 내장 기능(소나·스타맵·선원수첩 등) 역시 개발자 중계 서버를 경유하지 않고 사용자의 PC에서 대상 서비스로 직접 통신합니다.

## 2. 로컬 데이터 저장 및 직접 삭제 방법
방문 기록, 북마크, 쿠키, 설정값(`prefs.js`), 저장된 비밀번호, 사이트별 로컬 스토리지, 스타맵(StarMap) 사용자 정의 배경 파일(`IndexedDB`), 등대(Lighthouse) 북마크, 소나(Sonar) 뱅온 이력(Logbook), 그리고 오류·크래시 로그는 전적으로 사용자의 로컬 장치(브라우저 프로필 디렉터리)에만 저장되며 개발자에게 자동 전송되지 않습니다.
- **선원수첩(CrewPass) 및 스타맵 X 피드:** 사용자가 브라우저에서 네이버/치지직 또는 X에 직접 로그인한 경우, 해당 기능은 브라우저 내부의 로컬 세션 쿠키를 직접 사용하여 팔로우·구독 상태 및 피드를 화면에 표시할 뿐, 인증 토큰이나 계정 정보를 ArenStudio 또는 제3자 중계 서버로 전송하지 않습니다.
- **로컬 데이터 삭제 방법:** 사용자는 언제든지 `설정 > 개인 정보 및 보안 > 쿠키 및 사이트 데이터 / 방문 기록`에서 데이터를 삭제할 수 있으며, `about:profiles`에서 프로필 폴더를 확인·삭제하거나 브라우저를 제거하여 모든 로컬 데이터를 완전히 파기할 수 있습니다.

## 3. 외부 네트워크 연결
Polaris는 사용자의 동의 없이 사용 데이터를 외부로 전송하지 않으며, 다음의 경우에만 필요한 서버와 직접 통신합니다.
1. **사용자 직접 탐색:** 사용자가 주소창에 입력하거나 링크를 클릭해 접속한 웹사이트 및 스트리밍 서버
2. **자체 자동 업데이트 채널:** 보안 핫픽스 및 새 버전 확인·배포를 위해 ArenStudio 자체 업데이트 서버(`https://updates.arenstudio.net`) 및 보조 폴백(GitHub Releases)에 접속합니다. 이때 전달되는 정보는 업데이트 확인에 필요한 최소한의 기술 메타데이터(채널, 빌드 ID, OS 아키텍처)뿐이며, 배포되는 업데이트 패키지(`.mar`)는 내장된 RSA-4096 공개키로 서명 검증을 통과한 경우에만 적용됩니다.
3. **내장 기능의 공개/세션 API 조회 (설정에서 비활성화 가능):**
   - **소나(Sonar):** 치지직 공개 API(`api.chzzk.naver.com`) 실시간 방송 상태 조회 및 공식 일정 API(`stellight.fans`) 조회
   - **스타맵(StarMap) & 항해 일지(Logbook):** 활성화된 위젯에 한해 유튜브 공개 RSS/oEmbed(`www.youtube.com`, `i.ytimg.com`), 네이버 카페 공지 API(`apis.naver.com`), 치지직 공개 VOD API(`api.chzzk.naver.com`), X GraphQL(`x.com`, 로그인 시) 조회
4. **DNS over HTTPS (DoH):** DNS 질의 암호화를 위해 기본값으로 **Quad9**(`https://dns.quad9.net/dns-query`)을 사용합니다. (`설정 > 개인 정보 및 보안`에서 변경 또는 해제 가능)
5. **보조선(Tender) 외부 브라우저 핸드오프:** DRM(Widevine VMP) 제약 OTT URL 감지 시 로컬 OS API를 통해 사용자 PC에 설치된 외부 브라우저로 URL을 전달할 뿐, 외부 서버로 URL을 전송하지 않습니다.
6. **비콘(Beacon) 로컬 Discord 연동 & 오프라인 번역:** Discord Rich Presence는 외부 중계 서버 없이 로컬 Named Pipe(`\\.\pipe\discord-ipc-*`)로만 통신하며 사생활 보호 창은 항상 제외됩니다. 로컬 오프라인 번역(Firefox Translations) 역시 기기 내 모델로 동작해 웹 페이지 본문을 외부 번역 서버로 전송하지 않습니다.
7. **확장 프로그램:** 기본 내장된 **uBlock Origin**의 공개 필터 목록 업데이트 및 사용자가 직접 설치·활성화한 확장 프로그램의 네트워크 요청

## 4. 자체 서버 무로그(Zero-Log) 운영 및 피드백 처리
1. **업데이트 서버 무로그(Zero-Log) 원칙:** ArenStudio가 직접 운영하는 `https://updates.arenstudio.net`은 웹 서버(`access_log off`) 및 애플리케이션 설정을 통해 이용자의 접속 IP, 요청 일시, 요청 경로 등 어떠한 접속 로그도 디스크에 기록하거나 보관하지 않으며, 리버스 프록시에서 백엔드로 클라이언트 IP 헤더(`X-Real-IP`, `X-Forwarded-For`)도 전달하지 않습니다.
2. **사용자 피드백 및 버그 제보:** 사용자가 GitHub Issues 또는 피드백 설문(Microsoft Forms)을 통해 자발적으로 제출한 의견·오류 제보는 기능 개선과 오류 수정 목적으로만 활용합니다. 피드백 설문을 통해 접수된 내용은 처리 완료 후 또는 이용자 삭제 요청 시 지체 없이 파기합니다. (공개 저장소인 GitHub Issues에 작성한 게시글은 GitHub 정책 및 이용자의 직접 삭제에 따릅니다.)

## 5. 제3자 제공 및 외부 플랫폼 접점(국외 이전) 안내
ArenStudio는 이용자의 정보를 수집하지 않으므로 제3자에게 제공·판매할 데이터가 존재하지 않습니다. 다만, 오픈소스 공개·업데이트 장애 시 보조 폴백·자발적 피드백 접수에 한해 아래 외부 플랫폼이 이용될 수 있습니다.

| 플랫폼 | 소재 국가 | 접점 시점 및 전달 항목 | 이용 목적 |
| :--- | :--- | :--- | :--- |
| **GitHub, Inc.** (GitHub Releases / Issues) | 미국 | 자체 업데이트 서버 장애 시 보조 폴백 다운로드 또는 이용자가 직접 저장소·이슈에 접속할 때의 접속 정보·작성 내용 | 오픈소스 코드 공개, 보조 업데이트 폴백, 이슈 관리 |
| **Microsoft Corporation** (Microsoft Forms) | 미국 | 이용자가 선택적 피드백 설문을 자발적으로 제출할 때 입력한 내용 | 사용자 피드백 및 버그 제보 접수 |

## 6. 개인정보 보호 문의 및 권익침해 구제방법
- **운영/개인정보 문의 창구:** ArenStudio (Project Polaris) — https://github.com/ddung7664/polaris-overlay/issues
- **보안 취약점 비공개 제보:** https://github.com/ddung7664/polaris-overlay/security/advisories
- 개인정보 침해에 대한 신고나 상담이 필요한 경우 아래 기관에 문의하실 수 있습니다.
  - 개인정보분쟁조정위원회: (국번없이) 1833-6972 (`www.kopico.go.kr`)
  - 개인정보침해신고센터 (KISA): (국번없이) 118 (`privacy.kisa.or.kr`)
  - 대검찰청: (국번없이) 1301 (`www.spo.go.kr`)
  - 경찰청: (국번없이) 182 (`ecrm.police.go.kr`)

## 7. 방침 변경 및 사전 고지
본 방침이 법령 또는 기능 변경에 따라 개정되는 경우, 변경 사항은 **시행일 최소 7일 전**에 공식 저장소(`https://github.com/ddung7664/polaris-overlay`)를 통해 공지합니다. 국문본과 영문본 사이에 해석상 차이가 있는 경우 국문본이 우선합니다.

---

# Privacy Policy — Project Polaris

Effective Date: December 15, 2026  
Developer: ArenStudio (Project Polaris)

1. **Strict No-Log, Zero-Tracking & No-Intermediary Architecture:** ArenStudio operates no analytics, telemetry, crash-collection, user-account, or intermediary proxy servers. Polaris disables Mozilla telemetry, crash reporting, remote studies, Mozilla Accounts/Sync, Pocket, Firefox Suggest, and built-in AI features via default preferences and enterprise policies (`policies.json`). ArenStudio does not collect, log, store, or transmit your browsing history, bookmarks, searches, saved passwords, credentials, IP addresses, or usage analytics. Built-in features communicate directly from your device without routing through ArenStudio servers.
2. **Local-Only Storage & User Deletion:** All user preferences, bookmarks, history, cookies, saved passwords, site storage, StarMap custom backgrounds (`IndexedDB`), Lighthouse bookmarks, Sonar logbook entries, and error/crash logs remain strictly on your local device and are never automatically transmitted to ArenStudio. Features such as **CrewPass** and the **StarMap X feed** read your existing local browser session directly when you are signed in and never send tokens or credentials to ArenStudio or any intermediary proxy. You may delete local data at any time via *Settings › Privacy & Security*, remove profile folders via `about:profiles`, or uninstall Polaris.
3. **External Connections:** Network requests are made directly from your device only to:
   - Websites, media servers, and WebExtensions explicitly accessed or enabled by you (including filter-list updates for the bundled **uBlock Origin** extension).
   - **Built-in Update Channel:** To check for and deliver signed updates (`.mar`), Polaris queries ArenStudio's self-hosted update server (`https://updates.arenstudio.net`) with a fallback to GitHub Releases. Only minimal technical metadata (update channel, build ID, OS target) is transmitted, and packages are verified against the built-in RSA-4096 public keys before installation.
   - Public/session endpoints required by enabled built-in features: **Sonar** (`api.chzzk.naver.com`, `stellight.fans`), **StarMap / Logbook** (`www.youtube.com` RSS/oEmbed, `i.ytimg.com`, `apis.naver.com`, `api.chzzk.naver.com`, and `x.com` when signed in), each toggleable in Settings.
   - **DNS over HTTPS (DoH):** Configured by default to **Quad9** (`https://dns.quad9.net/dns-query`), which can be changed or disabled in Privacy & Security settings.
   - **Tender** checks DRM-restricted OTT URLs locally and hands off to an external browser installed on your machine via local OS APIs without transmitting URLs to ArenStudio.
4. **Self-Hosted Zero-Log Update Server & Voluntary Feedback:**
   - ArenStudio's self-hosted update server (`updates.arenstudio.net`) operates under a **strict zero-log configuration** (`access_log off` at the reverse proxy and no client IP forwarding headers such as `X-Real-IP` / `X-Forwarded-For`), writing no visitor IPs or access histories to disk.
   - Information voluntarily submitted via GitHub Issues or optional feedback surveys (Microsoft Forms) is used solely to improve Polaris and fix bugs; survey responses are deleted promptly after resolution or upon request.
5. **Minimal External Platform Touchpoints:** Because ArenStudio collects no user data, there is no user data to share or sell. External platforms (**GitHub, Inc.** in the USA for source hosting, public issue tracking, and fallback update binaries when the primary server is unreachable; **Microsoft Corporation** in the USA only if you voluntarily submit a feedback form) are involved solely at those explicit touchpoints.
6. **Contact & Policy Updates:**
   - General & Privacy Inquiries: https://github.com/ddung7664/polaris-overlay/issues
   - Private Security Reports: https://github.com/ddung7664/polaris-overlay/security/advisories
   - Material changes to this policy will be announced at least **7 days** before taking effect at https://github.com/ddung7664/polaris-overlay. In the event of any discrepancy between the Korean and English versions, the Korean version shall prevail.
