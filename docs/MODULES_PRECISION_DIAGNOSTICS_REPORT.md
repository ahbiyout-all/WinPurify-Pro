# 🩺 WinPurify Pro - 51개 정선 모듈 정밀 진단 및 위약 정비 보고서
# (Curated 51-Module Precision Diagnostics & Audit Report)

> **진단 일자**: 2026-12-26  
> **진단 버전**: `v4.80.17`  
> **진단 대상**: WinPurify Pro 코어 엔진, `modules.manifest.json` (`schemaVersion: 3.0`), `CustomModuleService.cs`, `FreshHandoverService.cs`, `ProcessSafetyHelper.cs`, `AccountCredentialPurgeService.cs`, `ResultsReporterService.cs`, `src/modulesData.ts`, `PurifyEngineCore.dll`, `index.tsx`, `MainWindow.xaml`  
> **총 진단 모듈**: **51개 정선 모듈 (기존 144개 중 위약·중복 94종 제거 후 Brave 공장초기화 포함 51개 정선 카탈로그) + 사용자 동적 JSON 모듈 + Clean Handover 다중 프로필 엔진 + 통합 결과 리포터**  
> **개발 및 보안 총괄**: WinPurify Pro (총괄 아키텍트: AhBiYout)  

---

## 📌 1. 진단 개요 및 아키텍처 총평 (Executive Summary)

WinPurify Pro(`v4.80.17`)는 소규모 작업실·PC 수리점·다수 PC 인수인계 실무 환경을 대상으로 객관적 실효성 점검을 거쳐, 기존 144개 모듈 중 효과가 없거나 Windows OS 안정성을 해치는 **위약(Placebo) 트윅 94종(RAM 압축·Standby List 강제 비우기·커널 게이밍 부스트·레지스트리 조각모음 등)을 폐기**하고 Brave 브라우저 공장초기화(`spc-brave-factory-reset`), 특수 기능 보안 하드닝·고위험 모듈(`Risky`/`Deep`/`Special`) 확인 모달 및 조상·자기 프로세스 보호 가드까지 반영한 **총 8대 카테고리, 51개 정선 모듈** 체제를 갖추었습니다.

본 정밀 진단은 각 모듈의 **고유 식별자(ID) 정합성, 카테고리 분류 타당성, 위험도(Safe / Deep / Risky) 지정의 안전성, 4계층(Native C++ / Fast CLI / PowerShell Sandbox / Fallback) 실행 파이프라인의 안전장치, C# WPF 백엔드와 웹 대시보드 간의 100% 동기화 상태**를 종합 검증하였습니다.

### 📊 진단 핵심 요약 지표
- **모듈 인벤토리 정합성**: **100% 일치 (51개 중 누락 0건, 중복 ID 0건)**
- **위험도 등급 분포** (앱 기동 시 전 모듈·인수인계·계정정화 대상 **기본 전체 해제** 시작):
  - 🟢 **Safe (안전 모듈)**: **31개 (60.8%)** - 시스템 부작용 전무, 프리셋(`Safe`/`Deep`/`Performance`) 또는 수동 선택 시 활성화
  - 🟡 **Deep (심층 모듈)**: **13개 (25.5%)** - 백업 및 안전 확인 권장, Live Safepoint 연동
  - 🔴 **Risky (고위험/파괴적 특수 모듈)**: **7개 (13.7%)** - 기본 선택 완전 해제, 2단계 확인 및 Safepoint 보호 필수
- **실행 파이프라인 Failover 커버리지**: **100% 무중단 복원력 확보** (Native ➡️ Fast CLI ➡️ Embedded PS ➡️ Fallback)

---

## 📋 2. 카테고리별 51개 정선 모듈 정밀 진단 매트릭스

| No | 카테고리 (Category) | 모듈 수 | Safe | Deep | Risky | 주요 대상 및 특징 | 정밀 진단 결과 |
|:---:|:---|:---:|:---:|:---:|:---:|:---|:---:|
| 1 | **개인정보 보호 (Privacy)** | **9개** | 8 | 1 | 0 | 텔레메트리, 최근 항목, 검색기록, 활동기록, 점프목록, RDP/USB MRU, 클립보드 | **PASS (100% 검증)** |
| 2 | **브라우저 최적화 (Browser)** | **7개** | 4 | 3 | 0 | Chrome, Edge, Whale, Brave, Firefox, 카카오톡/메신저 캐시 & 추적 데이터 | **PASS (100% 검증)** |
| 3 | **보안 센터 (Security)** | **4개** | 4 | 0 | 0 | Defender 검사 이력, 방화벽 로그, SmartScreen/Zone.Identifier, 자격증명 캐시 점검 | **PASS (안전 격리 완료)** |
| 4 | **레지스트리 (Registry)** | **4개** | 4 | 0 | 0 | MUI 캐시, 호환성 레이어, 단절된 셸 확장, 앱 경로(AppPaths) 정리 | **PASS (Safepoint 연동)** |
| 5 | **업데이트 관리 (Update)** | **5개** | 3 | 2 | 0 | 업데이트 다운로드 캐시, Delivery Optimization, BITS 큐, WinSxS 압축, Windows.old | **PASS (대용량 공간 회수)** |
| 6 | **시스템 최적화 (System)** | **5개** | 4 | 1 | 0 | DNS 플러시, 아이콘/폰트 캐시 리셋, DirectX 셰이더, 네트워크 스택, 전원 균형 | **PASS (실효성 검증)** |
| 7 | **저장공간 정리 (Storage)** | **5개** | 4 | 1 | 0 | Temp 폴더, 휴지통 전체 비우기, MEMORY.DMP, WER 리포트, DriverStore 구버전 백업 | **PASS (초고속 I/O 스캔)** |
| 8 | **특수 기능 (Special Features)** | **12개** | 0 | 5 | 7 | MS/Adobe/CAD/브라우저 로그인 강제 로그아웃, Chrome·Edge·Whale·Firefox·Brave 공장초기화, Default 프로필 복제/롤백(SID ACL), 자격증명 일괄 소거 | **PASS (기본선택 전면해제)** |
| **합계** | **8대 전 카테고리** | **51개** | **31개** | **13개** | **7개** | **실효성 중심 전수 정화 및 인수인계 최적화** | **전수 무결성 PASS** |

*(주: `v4.76.6`에서 `spc-brave-factory-reset`(`seq 51`)이 추가되어 `Special` 카테고리가 12개(`Deep 5`, `Risky 7`)로 확장되었으며, `seq 40~45` 계정 정화 명령과 `seq 46~50` 브라우저 공장초기화·Default 프로필 동기화/롤백 보안 가드가 전면 보강되었습니다.)*

---

## 🧹 3. `v4.75.0` 위약(Placebo) 트윅 94종 제거 및 실용 기능 전환 내역

1. **메모리·커널 위약 트윅 전면 폐기**:
   - OS의 정상 페이지 캐시와 프리페치를 파괴해 오히려 앱 재로딩 지연을 유발하던 `CompressPhysicalRAM`, `PurgeSystemStandbyListNative`, `AutoTrimRam` 타이머, 근거 없는 커널 게이밍 부스트(`SetKernelGameBoost`)를 네이티브 C++(`main.cpp`)·C#(`NativeEngineService.cs`)·스케줄러·웹 UI에서 완전히 제거했습니다.
2. **실무형 고속 유지보수 (`QuickMaintenance`) 및 작업실 프리셋 (`Performance`) 대체**:
   - 트레이 HUD·커맨더 단건/배치 버튼은 실제 디스크/네트워크 정리에 도움이 되는 **`ExecuteQuickMaintenance` (휴지통 비우기 · DNS 캐시 플러시 · Temp 정리)**로 교체했습니다.
   - 기존 `Gaming` 프리셋은 작업실 출고 검수용 **`Performance` (작업실·성능 균형 프리셋)**로 재정의했습니다.
3. **고립·과잉 레지스트리 스캔 정비**:
   - 오탐 위험이 높던 COM/TypeLib 무차별 레지스트리 스캔을 제거하고, MUI/호환성/단절된 AppPaths 등 부작용 없는 4개 핵심 항목만 Live Safepoint 백업과 함께 유지했습니다.

---

## 🛠️ 4. Clean Handover 통합 정합성 검증 내역 (`v4.71.4` ~ `v4.80.17`)

1. **단일 진실 원천(`modules.manifest.json` v3.0) & 기본 전체 해제**:
   - C# 백엔드(`CustomModuleService.cs`), TypeScript 프론트엔드(`src/modulesData.ts`) 및 `dev-server.js`/`build.bat`/`build.ps1`가 모두 `modules.manifest.json` 51개 정선 카탈로그를 일관 참조하며, 앱 기동 시 전 모듈(`isSelected: false`)·인수인계·계정정화·원격 노드 기본 해제 정책을 유지합니다. (`v4.77.1`에서 브라우저 공장 초기화 `taskkill /t` 제거 및 PowerShell `$PID`/`WinPurify*` 가드를 적용했고, **`v4.80.15`에서는 `PurifyWindowsCredentialsByFilter`의 Edge/Chrome 단독 필터 `http` 광역 삭제 격리, `FlushIconAndFontCacheNative` 디렉터리/정션 가드, `RobocopyScannerService` 바이트 요약 행 정밀 파싱 및 Windows Temp `ForceDeleteDirectory` 정션 보호까지 보강했습니다.**)
2. **Clean Handover 안전 가드 강화 & 통합 결과 리포터 (`FreshHandoverService.cs`, `ProcessSafetyHelper.cs`, `ResultsReporterService.cs`)**:
   - Chrome/Edge/Whale/Brave/Firefox 다중 프로필, `app-vaults-vpn`(패스워드 볼트/VPN), `os-privacy-traces`(썸네일/PSReadLine/타임라인 · `pwsh`/`powershell` 종료 제외), New Outlook/Windows Web Vault, `os-shortcuts-cleanup`(`SHChangeNotify`), `OsEnvironment`, 8종 상황별 프리셋, 10대 안전/후처리 실행 옵션(Win32 WTS 3중 검증 연결 끊김 타인 세션 자동 로그오프 & 선택적 VSS 복원 지점 포함), 사전 준비 상태 진단(5종) · 사후 청정도 스코어(0~100) 및 `ResultsReporterService`에 더해 `ProcessSafetyHelper` 조상·자기 프로세스 보호, OneDrive KFM 리디렉션 보호, NTFS ReparsePoint 차단, OEM 유틸리티 자동실행 화이트리스트 보존, `RestartExplorerSafely` 무한루프 차단, `TeardownBenchRemoteAgent` 자동 철수, Default 프로필 원본 롤백 및 SID ACL 보안을 완비했습니다.
3. **고위험 작업 통합 경고 체크박스 게이트 · 조건부 툴팁 & Fail-Closed 검증**:
   - `Risky`/`Deep`/`Special` 모듈 실행, 계정·자격증명 정화, Default 프로필 복제/롤백, 클린 인수인계 및 Central Commander 일괄/단일 위험 명령 직전에 위험 등급·영향 대상·세이프포인트 한계를 고지하고 명시적 체크박스 확인 없이는 실행을 차단하며, 전역 `IsDetailTooltipEnabled` / `showDetailTooltips`(기본값 `false`), 전 모달 스냅샷 복원 및 `기본값 복원`, 비동기 `try/catch/finally` 복구 가드, `LiveSafepointService` 35초 타임아웃 보호 및 `GitHubUpdateService` Fail-closed SHA-256 검증을 완비했습니다.

---

## 🏁 5. 종합 결론

WinPurify Pro(`v4.80.17`)의 **8개 카테고리 51개 정선 모듈** 및 **Clean Handover 다중 사용자·다중 브라우저·볼트/VPN·OS 환경 초기화 · 사전 준비 진단/청정도 스코어 · 특수 기능·통합 결과 리포터 엔진**은 통합 WPF (`WinPurifyPro.exe`), Native C++ DLL (`PurifyEngineCore.dll`), `dev-server.js` 및 React 대시보드 전반에서 위약 트윅 없이 100% 일관된 실효성과 안전 가드를 갖추고 동작합니다.
