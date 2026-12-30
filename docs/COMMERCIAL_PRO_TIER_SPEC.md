> **[폐기 / Deprecated — v4.81.0]**  
> 본 문서의 웹 Pro 90일 임시 체험 키(`PRO-TRIAL-90DAYS-2026`) 및 티어 분기 UI는 주력 WPF 데스크톱 앱에 실구현이 없는 웹 시뮬레이션 요소였으므로 `v4.81.0` 웹 레이아웃 프리뷰 단순화 과정에서 제거되었습니다. 아래 내용은 설계 초안 보존용 아카이브입니다.

# 💎 WinPurify Pro 상용(Commercial) 라이선스 티어 명세서 (`Deprecated / Archive at v4.81.0`)

본 문서는 **WinPurify Pro**의 과거 상용화 초안(무료 Standard vs Pro / Enterprise 티어별 기능 차별화) 기록을 보존합니다.

---

## 📌 1. 라이선스 티어 매트릭스 (License Tier Matrix)

| 기능 항목 | 🆓 Standard (무료/개인) | 💎 Pro (상용 / 작업실·수리점) | 🏢 Enterprise Fleet (기업/원격관제) |
| :--- | :---: | :---: | :---: |
| **권장 타겟** | 일반 가정용 PC | 소규모 작업실, 수리점, IT 엔지니어 | 기업 전산팀, 다중 PC 관리실, 관공서 |
| **최적화 모듈 범위** | 기본 25개 안전 모듈 | **51개 정선 전 카테고리 모듈 전수** | **51개 전수 + 원격 일괄 정제/인수인계** |
| **C++ 네이티브 가속 코어** | C# 폴백 엔진 (표준) | **PurifyEngineCore.dll (Win32 커널)** | **PurifyEngineCore.dll (Win32 커널)** |
| **세이프포인트 복원** | 최근 1개 시점 복원 | **무제한 시점별 스냅샷 롤백** | **중앙 서버 일괄 세이프포인트 백업** |
| **무음 태스크 스케줄러** | 매일 1회 기본 스케줄 | **부팅 지연, N시간 주기, 무음 백그라운드** | **도메인 GPO / 그룹 정책 무인 스케줄러** |
| **원격 관제 (`--commander`)** | 미지원 | 제한적 단일 LAN 테스트 | **📡 통합 Central Commander 무제한 LAN 관제** |
| **고속 유지보수 · 성능 프리셋** | 수동 임시파일·휴지통 정리 | **QuickMaintenance (Temp·DNS·휴지통) + 작업실 성능 프리셋** | **플릿 원격 QuickMaintenance + Clean Handover** |
| **오프라인 스크립트 빌더** | 기본 배치(.bat) 지원 | **파워셸(.ps1) + 암호화 무음 빌더** | **파워셸(.ps1) + GPO 배치용 빌더** |
| **라이선스 정책** | 1 PC / 비영리 | 1~3 PC / 작업실·수리점 상용 가능 | 10~무제한 PC / 기업 라이선스 |

---

## 💎 2. Pro 버전의 5대 핵심 셀링 포인트 (Key Selling Points)

1. **⚡ C++ 네이티브 커널 하드웨어 가속 (`PurifyEngineCore.dll`)**:
   - Win32 `FindFirstFileExW`, RestartManager 락 헌터, VSS 네이티브 API 및 `ExecuteQuickMaintenance` 호출로 **신속·정밀한 파일/자격증명 정화**.
2. **🛡️ 무제한 세이프포인트 복구 (Safepoint Snapshot & Rollback)**:
   - 정화 작업 및 Clean Handover 직전의 레지스트리 및 시스템 상태를 안전하게 저장하여, 문제 발생 시 1-Click으로 이전 상태 복원.
3. **⏰ 무음 헤드리스 스케줄러 (Silent Headless Scheduler)**:
   - 부팅 초기 과부하 방지를 위한 **지연 실행(0~15분)** 및 **N시간 주기 무음 백그라운드 정제**.
4. **🚀 고속 유지보수 & 작업실 성능 프리셋 (`QuickMaintenance` & `Performance`)**:
   - 실효성 없는 RAM 압축/가짜 부스트 대신, 실제 OS 체감 개선이 검증된 **Temp/DNS/휴지통 고속 정리** 및 **작업실·성능 최적화 프리셋** 적용.
5. **📡 통합 Central Commander LAN 원격 플릿 관제 (`WinPurifyPro.exe --commander`)**:
   - Opt-In Zero-Trust **TLS 1.3(:9874) + UDP(:9871)** 기반으로 동일 LAN 내 작업대 PC를 탐색하고 일괄 최적화 및 Clean Handover 감사를 수행.

---

## 🔐 3. 라이선스 검증 메커니즘 (License Key Verification)

1. **라이선스 키 포맷**:
   - `PURIFY-PRO-XXXX-YYYY-ZZZZ-WWWW` (20자리 알파벳/숫자 조합)
2. **오프라인 HWID 오프라인 암호화 인증**:
   - 메인보드 UUID + CPU ID + MAC 주소 조합의 SHA-256 해시값으로 라이선스 생성.
   - **폐쇄망/수리실 벤치 PC**에서도 인터넷 연결 없이 오프라인 키로 즉시 Pro 인증 가능.
3. **앱 내 인증 다이얼로그 (`LicenseService.cs` & `index.tsx`)**:
   - 상단 **[라이선스]** 버튼 클릭 시 키 입력 다이얼로그 가동.
   - 키 인증 성공 시 UI 상단 뱃지가 **`v4.80.17 Pro Licensed`**로 즉각 변경되며 모든 락 해제.

---

## 🚀 4. 수익화 전략 및 가격 정책 제안

- **Pro 개인·작업실 라이선스 (Perpetual / 평생 소장)**: ￦29,000 (~$22 USD) / 2대 PC
- **Enterprise 기업 라이선스 (연간 구독 / 10대 PC)**: ￦190,000/년 (~$140 USD)
- **Enterprise Unlimited (무제한 관제 / 수리점 다중 벤치·관공서)**: ￦490,000/년 (~$360 USD)
