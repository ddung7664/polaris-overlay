# 이용 약관 (Terms of Use) — Project Polaris

시행일: 2026년 12월 15일  
운영/개발: ArenStudio (Project Polaris)

## 1. 목적 및 독립성 (비제휴 고지)
Project Polaris(`polaris.exe`, 이하 "Polaris")는 Mozilla Gecko / Firefox ESR을 기반으로 ArenStudio가 개발·배포하는 무료·비영리 오픈소스 웹 브라우저입니다.
- Polaris는 독립적인 오픈소스 프로젝트이며 **Mozilla Foundation** 또는 **Mozilla Corporation**과 제휴·후원 또는 공식적인 관련이 없습니다.
- Polaris는 스텔라이브(StelLive) 시청자를 위한 비공식 팬 메이드 프로젝트이며 **StelLive(스텔라이브)**와 공식적으로 제휴·제작·보증·후원된 소프트웨어가 아닙니다. 본 프로젝트는 스텔라이브 2차 창작 가이드라인(`https://stellive.me/guideline`)을 존중하며, 관련 상표, 이름, 캐릭터, 채널 및 콘텐츠의 모든 권리는 각 권리자에게 있습니다.

## 2. 오픈소스 라이선스 및 브랜드 분리
- Polaris 고유 소스 코드, 빌드 스크립트 및 결합물(Larger Work)은 **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** 조건에 따라 제공됩니다. ([LICENSE](LICENSE))
- 기반 엔진(Mozilla Gecko / Firefox ESR) 및 Mozilla에서 파생된 구성 요소·패치는 **Mozilla Public License 2.0 (`MPL-2.0`)** 조건을 따릅니다. ([LICENSE-MPL-2.0](LICENSE-MPL-2.0))
- 포함된 서드파티 오픈소스 구성 요소(`stellastatus`, `stellight-front` / `stellight-api`, `Zen Browser`, `uBlock Origin`)는 각 원 라이선스 조건을 따릅니다. ([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
- "Polaris", "Project Polaris", "ArenStudio" 명칭 및 로고·아이콘 등 브랜딩 자산의 사용 제한에 관한 사항은 [`NOTICE`](NOTICE)를 따릅니다. 본 약관의 어떠한 내용도 각 오픈소스 라이선스가 부여하는 권리를 제한하지 않습니다.

## 3. 공식 배포, 무결성 검증 및 자동 업데이트
- Polaris의 공식 설치 파일 및 업데이트 패키지는 공식 GitHub Releases(`https://github.com/ddung7664/polaris-overlay/releases`) 및 ArenStudio 업데이트 서버(`https://updates.arenstudio.net`)를 통해서만 배포됩니다.
- 자동 업데이트 패키지(`.mar`)는 내장된 RSA-4096 공개키 서명 검증을 통과한 경우에만 적용되며, 공개 릴리즈에는 무결성 확인을 위한 SHA-256 체크섬이 함께 제공됩니다.
- 커뮤니티·시험판 빌드의 경우 상용 코드 서명 인증서가 적용되지 않아 Windows SmartScreen 경고가 표시될 수 있습니다. 반드시 공식 배포처와 SHA-256 체크섬을 확인한 뒤 설치하시기 바랍니다.

## 4. 서드파티 서비스 및 DRM 제한 안내
- **외부 API 및 웹 서비스 의존성:** 소나(Sonar), 스타맵(StarMap), 항해 일지(Logbook), 선원수첩(CrewPass) 및 Quad9 DoH 등 외부 서비스와 연동되는 기능은 각 제공자(치지직/네이버, 유튜브, X, stellight.fans, Quad9 등)의 API 정책 변경, 장애 또는 서비스 중단에 따라 예고 없이 동작이 제한되거나 변경될 수 있으며, 해당 서비스들과의 제휴를 의미하지 않습니다.
- **DRM 및 보조선(Tender) 안내:** Polaris는 Google Widevine VMP 인증을 포함하지 않으므로, 해당 DRM을 요구하는 OTT 서비스 재생이 지원되지 않을 수 있습니다. 보조선(Tender)은 이러한 사이트를 사용자 PC에 설치된 외부 브라우저로 연결하는 편의 기능이며, 외부 브라우저 또는 각 OTT 서비스의 이용 가능성을 보증하지 않습니다.

## 5. 이용자 준수 사항 및 보안 취약점 제보
이용자는 Polaris 및 관련 배포 인프라를 이용함에 있어 다음 행위를 하여서는 안 됩니다.
1. 관련 법령을 위반하거나 타인의 지식재산권·권리를 침해하는 행위
2. Polaris 또는 관련 배포 채널을 스텔라이브(StelLive) 또는 Mozilla의 공식 소프트웨어·서비스로 사칭하는 행위
3. 공식 설치 파일이나 업데이트 패키지를 악의적으로 변조하여 "Polaris" 명칭으로 재배포하는 행위
4. 업데이트 서버(`updates.arenstudio.net`)에 대한 DDoS 공격, 비정상적 자동화 요청, 접근 통제 우회 또는 취약점 악용 행위

보안 취약점을 발견한 경우 공개 이슈에 노출하지 마시고 **GitHub Security Advisories**(`https://github.com/ddung7664/polaris-overlay/security/advisories`)를 통해 비공개로 제보해 주시기 바랍니다.

## 6. 보증의 부인 및 책임 제한
Polaris는 관련 법령이 허용하는 최대 범위 내에서 **"있는 그대로(AS IS)"**, 어떠한 명시적 또는 묵시적 보증(상업성, 특정 목적에의 적합성, 비침해성, 무오류성 등) 없이 제공됩니다.
- 사용자가 제3자 웹사이트에 접속하거나 외부 확장 프로그램·콘텐츠·외부 브라우저를 설치·이용함으로써 발생하는 모든 문제에 대한 책임은 해당 사용자 및 제3자 제공자에게 있습니다.
- 개발자(ArenStudio)는 본 소프트웨어의 사용, 사용 불가, 또는 서드파티 서비스 변경·중단으로 인해 발생하는 직접적·간접적·부수적·결과적 손해에 대해 책임을 지지 않습니다.
- 시험판(pre-release) 버전에는 예상치 못한 오류나 불안정성이 포함될 수 있습니다. 또한 개발자는 사용자의 저장된 비밀번호 및 로컬 데이터를 열람하거나 복구할 수 없으므로 중요한 정보는 직접 백업하시기 바랍니다.
- 위 책임 제한은 개발자의 고의 또는 중대한 과실 등 관련 법령상 책임을 제한할 수 없는 경우에는 적용되지 않습니다.

## 7. 변경·배포 중단 및 약관 개정
- 개발자는 기능 개선, 보안 대응 또는 외부 환경 변화에 따라 Polaris의 기능을 변경·중단할 수 있으며, 배포를 종료할 경우 긴급한 보안 사유가 없는 한 공식 저장소를 통해 사전에 안내합니다.
- 본 약관이 개정되는 경우 **시행일 최소 7일 전**(이용자에게 불리한 중대한 변경의 경우 **30일 전**)에 공식 저장소를 통해 공지합니다.

## 8. 준거법, 관할 및 문의
- 본 약관은 **대한민국 법령**에 따라 해석·적용되며, 분쟁이 발생할 경우 대한민국 「민사소송법」상 관할 법원을 전속 관할로 합니다.
- 국문본과 영문본 사이에 해석상 차이가 있는 경우 **국문본이 우선**합니다.
- 저장소 및 문의: https://github.com/ddung7664/polaris-overlay

---

# Terms of Use — Project Polaris

Effective Date: December 15, 2026  
Developer: ArenStudio (Project Polaris)

1. **Independence & Non-Affiliation:** Polaris is a free, non-profit, independent open-source web browser built upon Mozilla Gecko / Firefox ESR by ArenStudio. It is **NOT** affiliated with, endorsed by, or sponsored by the **Mozilla Foundation** or **Mozilla Corporation**, and it is an unofficial fan-made project **NOT** affiliated with, produced by, or endorsed by **StelLive**. Polaris respects the StelLive Secondary Creation Guidelines (`https://stellive.me/guideline`), and all rights to StelLive-related marks, names, characters, channels, and content belong to their respective rights holders.
2. **Open-Source Licenses & Branding:** Original Project Polaris scripts, modules, and the Larger Work are licensed under **GPL-3.0-or-later** ([LICENSE](LICENSE)), while upstream Mozilla Gecko and Mozilla-derived files remain under **MPL-2.0** ([LICENSE-MPL-2.0](LICENSE-MPL-2.0)). Third-party open-source notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Brand and trademark restrictions for forks/redistributions are set forth in [NOTICE](NOTICE). Nothing in these Terms restricts rights granted under the applicable open-source licenses.
3. **Official Distribution, Verification & Updates:** Official installers and update packages are distributed exclusively through GitHub Releases (`https://github.com/ddung7664/polaris-overlay/releases`) and ArenStudio's update server (`https://updates.arenstudio.net`). Signed `.mar` updates are verified against embedded RSA-4096 public keys, and SHA-256 checksums are provided for public releases. Community or pre-release builds may not carry commercial code-signing certificates and may trigger Windows SmartScreen warnings—always verify the official source and SHA-256 checksum before installing.
4. **Third-Party Services & DRM Limitation:** Features interacting with third-party APIs or services (including CHZZK/Naver, YouTube, X, `stellight.fans`, and Quad9 DoH) depend on external providers, imply no affiliation, and may change or cease functioning without notice. Polaris does not include Google Widevine VMP certification; the **Tender** feature merely hands off DRM-restricted OTT URLs to an external browser installed on your device without guaranteeing compatibility or playback.
5. **Prohibited Conduct & Vulnerability Reporting:** Users must not use Polaris for unlawful or infringing purposes, misrepresent Polaris as official StelLive or Mozilla software, redistribute tampered installers under the Polaris name, or launch DDoS/abuse/exploitation attempts against `updates.arenstudio.net`. Please report security vulnerabilities privately via **GitHub Security Advisories** (`https://github.com/ddung7664/polaris-overlay/security/advisories`).
6. **Disclaimer of Warranty & Limitation of Liability:** To the maximum extent permitted by applicable law, Polaris is provided **"AS IS"**, without warranty of any kind, express or implied. ArenStudio is not liable for any damages arising from the use or inability to use Polaris, third-party websites, third-party extensions, or changes to external services. Pre-release builds may contain bugs or instability, and ArenStudio cannot access or recover locally stored passwords or profile data—please back up important data yourself. Nothing in these terms limits liability where prohibited by applicable law (such as willful misconduct or gross negligence).
7. **Changes, Discontinuation & Amendments:** ArenStudio may modify features or discontinue distribution with advance notice on the official repository (except for urgent security matters). Amendments to these Terms will be announced at least **7 days** in advance (**30 days** for material changes unfavorable to users).
8. **Governing Law, Venue & Contact:** These Terms are governed by the **laws of the Republic of Korea**, with venue determined under the Korean Civil Procedure Act. In case of any discrepancy between the Korean and English versions, the **Korean version prevails**. Contact: https://github.com/ddung7664/polaris-overlay
