# 개인정보처리방침 (Privacy Policy) — Project Polaris

시행일: 2026년 12월 8일  
운영/개발: ArenStudio (Project Polaris)

## 1. 개인정보 및 원격 측정(Telemetry) 비수집 원칙
Polaris는 사용자의 프라이버시를 최우선으로 하며, 개발자(ArenStudio) 또는 제3자에게 브라우저 사용 데이터를 전송하지 않도록 설계되었습니다.
- 원격 측정(Telemetry), 사용 통계, 크래시 리포트(Crash Reporter), 실험(Studies / Normandy), Mozilla 계정 및 동기화, 브라우저 내장 AI 추천/채팅 기능은 기본 설정 및 엔터프라이즈 정책(`policies.json`)을 통해 비활성화되어 있습니다.
- ArenStudio는 사용자의 방문 기록, 북마크, 검색어, 쿠키, IP 주소 등 어떠한 개인정보도 수집·저장·판매하지 않습니다.

## 2. 로컬 데이터 저장
방문 기록, 북마크, 쿠키, 설정값(`prefs.js`), 사이트별 로컬 스토리지 데이터는 전적으로 사용자의 로컬 장치(프로필 디렉터리)에만 저장됩니다.

## 3. 외부 네트워크 연결
Polaris는 다음의 경우에만 외부 서버와 통신합니다.
- 사용자가 직접 주소창에 입력하거나 링크를 클릭해 접속한 웹사이트 및 스트리밍 서버
- 사용자가 직접 설치·활성화한 확장 프로그램(WebExtension) 또는 외부 서비스

본 방침은 관련 오픈소스 코드 변경에 따라 갱신될 수 있으며, 최신 내용은 https://github.com/ddung7664/polaris-overlay 에서 확인할 수 있습니다.

---

# Privacy Policy — Project Polaris

Effective Date: December 8, 2026  
Developer: ArenStudio (Project Polaris)

1. **Zero Telemetry & No Tracking:** Polaris disables telemetry, crash reporting, remote studies, Mozilla Accounts/Sync, and built-in Mozilla AI bloat via default preferences and enterprise policies (`policies.json`). ArenStudio does not collect, store, or transmit your browsing history, bookmarks, searches, or usage analytics.
2. **Local-Only Storage:** All user preferences, bookmarks, history, cookies, and site storage remain strictly on your local device.
3. **External Connections:** Network requests occur only to websites, media servers, or extensions explicitly accessed or enabled by you.

Source & updates: https://github.com/ddung7664/polaris-overlay
