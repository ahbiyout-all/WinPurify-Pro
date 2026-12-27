# WinPurify Pro - C# WPF MVVM 아키텍처 및 빌드 가이드 (`v4.80.17`)

본 문서는 **WinPurify Pro (`v4.80.17` — Clean Handover & Fresh Environment Suite)**의 단일 통합 C# .NET 10.0 / .NET 8.0 WPF Partial MVVM 아키텍처, 서비스 계층, 단일 진실 원천 JSON 카탈로그(`modules.manifest.json`, 51개 정선 모듈) 및 컴파일/패키징 방법을 상세히 설명합니다.

---

## 🏛️ 1. 솔루션 및 파일 구조 (Verified Repository Layout)

```
WinPurifyPro/
├── WinPurifyPro.sln                      # Visual Studio 솔루션 파일
├── WinPurifyPro.csproj                   # .NET 10.0 / .NET 8.0 통합 WPF 앱 (메인 + --commander + --service)
├── modules.manifest.json                 # 51개 정선 모듈 단일 진실 원천(Single Source of Truth, schema v3.0)
├── App.xaml / App.xaml.cs                # 전역 예외 처리, CLI 라우팅(--commander, --handover-auto, --schedule-run, --service)
├── MainWindow.xaml / MainWindow.xaml.cs  # Clean Handover 기본 워크스페이스 & 51모듈/특수 기능/트레이/모달 UI
├── CommanderMainWindow.xaml              # 내장 중앙 관제 WPF 대시보드 (--commander 플래그 실행)
├── app.manifest                          # UAC requireAdministrator 승격 매니페스트
│
├── 📂 Models/                            # [Model Layer] 도메인 모델 및 DTO
│   ├── HandoverModels.cs                 # HandoverPresetMode(8종), HandoverExecutionOptions, CustomHandoverPreset, DetectedUserProfile, DetectedSessionArtifact
│   ├── ReporterModels.cs                 # ExecutionReportCategory, ExecutionReportRecord, ExecutionReportItemDetail, ExecutionReportCounts
│   ├── OptimizationTask.cs               # OptimizationTask, TaskCategory, RiskLevel, SafepointRecord
│   └── RemoteCommanderModels.cs          # NodeTelemetryDto, BatchCommandRequest(CustomPreset/Safety 오버라이드 포함), StudioPair*Dto
│
├── 📂 ViewModels/                        # [ViewModel Layer] Partial ViewModel 분할 구조
│   ├── IMainViewModel.cs                 # 메인 뷰모델 계약 인터페이스
│   ├── RelayCommand.cs                   # ICommand 구현체
│   ├── MainViewModel.cs                  # 핵심 상태, 테마, 로그, 트레이, 커맨더 이벤트 바인딩
│   ├── MainViewModel.Handover.cs         # 8종 상황별·사용자 정의 프리셋(안전옵션 동시 전환), 스캔·드라이런·새 계정 마법사·소거·SHA-256 검증
│   ├── MainViewModel.Optimization.cs     # 51개/커스텀 모듈 스캔·필터링·고속 유지보수·세이프포인트 롤백
│   ├── MainViewModel.Reporter.cs         # 통합 실행 결과 리포터 이력 조회·유형/상태 필터·스냅샷·4종 오프라인 내보내기
│   ├── MainViewModel.Diagnostics.cs      # 자가 진단, 계정 정화, Default 프로필 원본 롤백, 하드웨어 텔레메트리, GitHub Fail-closed 셀프 업데이트
│   └── CommanderViewModel.cs             # Central Commander 다중 PC 플릿 관제 뷰모델 (핸드오버 프리셋·특수 기능·리포터 연동)
│
├── 📂 Services/                          # [Service Layer] OS·네트워크·보안·스케줄러 엔진
│   ├── FreshHandoverService.cs           # 8종 상황별/사용자 정의 프리셋 정책, 이전 사용자 SID/폴더·KFM/ReparsePoint/OEM 보호·OS 환경·Wi-Fi/RDP·계정 생성·2차 검증·CLI(`--preset`/`--custom-preset`)
│   ├── HandoverPolicyService.cs          # Whitelist 예외 영구 저장, 사용자 정의 프리셋(`handover_custom_presets.json`), PendingFileRenameOperations 예약, SHA-256 Digest & HTML/JSON 인증서
│   ├── ResultsReporterService.cs         # execution_reports_history.json 영구 이력 관리 및 HTML/CSV(수식 인젝션 방어)/JSON/Markdown 생성기
│   ├── AccountCredentialPurgeService.cs  # Win32 CredEnumerateW/CredDeleteW & 15종 계정/세션 정화 엔진
│   ├── MultiEngineDispatcher.cs          # 4중 Failover (Native C++ → Fast CLI → Embedded PS → Fallback)
│   ├── NativeEngineService.cs            # PurifyEngineCore.dll P/Invoke 브리지 (QuickMaintenance, 잠금 해제, 자격증명 정화 등)
│   ├── RobocopyScannerService.cs         # Stutter-Free 비동기 폴더 용량 스캐너
│   ├── LiveSafepointService.cs           # 정화 직전 .reg 스냅샷 생성 및 1-Click 복구
│   ├── CustomModuleService.cs            # modules.manifest.json(v3.0) 로더 및 사용자 동적 모듈 저장소
│   ├── ClusterSecurityVault.cs           # Win32 DPAPI 클러스터 키 금고, ECDSA P-256 TLS 인증서, 6자리 PIN
│   ├── RemoteTlsServer.cs                # 내장 SslStream TLS 1.2/1.3 수신기 (TCP:9874, Opt-In)
│   ├── RemoteAgentService.cs             # Opt-In TLS 9874 / UDP 9871 원격 에이전트 & 배치 디스패처 (평문 9870 폐지)
│   ├── RemoteAuthValidator.cs            # HMAC-SHA256, 1회용 Nonce, Challenge IP 바인딩, 평문 Secret 거부
│   ├── HybridNodeDiscoveryService.cs     # 멀티 NIC UDP 브로드캐스트 + /24 서브넷 TLS 병렬 탐색
│   ├── RemoteCommanderManager.cs         # Commander HTTPS(TOFU) 클라이언트 관리자
│   ├── RemoteExecutionAuditService.cs    # 원격 실행 감사 이력 (%LocalAppData%\WinPurifyPro 영구 저장)
│   ├── FirewallService.cs                # Windows 방화벽 TCP 9874 TLS · UDP 9871 Opt-In 규칙 및 레거시 9870 제거
│   ├── AutoSchedulerService.cs           # schtasks 기반 Startup/Interval/Daily/Weekly 무음 유지보수
│   ├── SystemTrayService.cs              # Win32 Shell_NotifyIconW 트레이 아이콘 & 실시간 진행률 툴팁
│   ├── SystemDiagnosticsService.cs       # CPU/RAM/Disk 실시간 메트릭 수집
│   ├── SystemPowerService.cs             # 4-Tier 강제 재부팅/종료 Failover
│   ├── WindowsServiceHost.cs             # WinPurifyAgentService (Session 0) Opt-In 호스트 및 SCM 설치/삭제
│   ├── SingleInstanceService.cs          # WinPurifyPro 메인/커맨더 독립 인스턴스 뮤텍스 관리
│   ├── GitHubUpdateService.cs            # GitHub Releases 실시간 버전 조회 및 Fail-closed SHA-256 업데이트
│   ├── ProfilePresetManager.cs           # Safe/Deep/Performance/Privacy/ZeroTrace 프리셋 관리자
│   ├── SelfDiagnosticTester.cs           # 시스템/모듈 무결성 자가 진단
│   ├── LoggerService.cs                  # 로컬 디스크 감사 로그 저장
│   └── AppEnvironment.cs                 # 포터블/서비스/버전 실행 환경 판별
│
├── 📂 Converters/                        # [Converters] XAML 데이터 바인딩 변환기
│   └── ValueConverters.cs                # RiskToBrush, CategoryToActive*, HandoverFilterActive*, BoolToVis, InvBool 등
│
└── main.cpp / version.rc                 # C++17 네이티브 가속 소스 (PurifyEngineCore.dll)
```

---

## 🧩 2. 핵심 설계 원칙 (Key Architecture Patterns)

1. **단일 통합 실행 파일 & Partial ViewModel 분할 패턴**:
   - 기존에 분리되어 있던 `WinPurifyCommander.csproj`, Electron, PWA 중복 런타임을 제거하고 `WinPurifyPro.exe` 단일 바이너리가 기본 앱·`--commander` 관제 콘솔·`--service` 데몬을 모두 담당합니다.
   - `MainViewModel`은 핵심 상태(`MainViewModel.cs`), 클린 인수인계(`MainViewModel.Handover.cs`), 모듈·고속 유지보수 실행(`MainViewModel.Optimization.cs`), 통합 실행 결과 리포터(`MainViewModel.Reporter.cs`), 진단·업데이트(`MainViewModel.Diagnostics.cs`) 5개 파일로 분할되어 유지보수성을 높였습니다.
2. **Clean Handover 8종 상황별 프리셋 · 사전 준비도 5대 진단 · 청정도 점수 & 고위험 확인 게이트 (`v4.75.0` ~ `v4.77.1` 고도화)**:
   - `MainViewModel` 생성 직후 백그라운드에서 `FreshHandoverService.ScanUserProfilesAsync()`(연결 끊김 Fast User Switching 타 세션 탐지 포함) 및 `ScanSessionArtifactsAsync()`(`app-vaults-vpn`, `os-privacy-traces`, New Outlook/WebView2, `app-remote-access`, `app-ai-dev-workstation`, `os-jump-lists-mru`, `OsEnvironment`, `os-network-wifi-profiles` 포함)와 `EvaluateHandoverReadinessAsync()` 5대 사전 준비도 진단을 비파괴 실행하며, 기동 시 모든 체크박스는 기본 해제(`false`) 상태로 시작합니다.
   - 8종 상황별 기본 프리셋(`PreviousUsersAndSessions`, `SessionsOnly`, `FullMachineReset`, `CorporateTransfer`, `SharedClassroomReset`, `RepairShopOutbound`, `DevCredentialFocus`, `ResaleFactoryClean`) 및 `HandoverPolicyService`의 사용자 정의 프리셋(`handover_custom_presets.json`) 선택 시 **대상 항목과 하단 10대 안전·후처리 실행 옵션(`HandoverExecutionOptions`: `LogoffDisconnectedSessions` · `CreateSystemRestorePoint` · `RunQuickMaintenance` · `SkipAutostartWipe` 포함)을 동시에 전환**합니다.
   - GUI(`MainViewModel` 클린 인수인계·최적화·계정 정화·Default 프로필 복제/롤백)·LAN 원격 플릿(핸드오버·특수 기능)·무인 CLI(`--handover-auto`, `--schedule-run`) 완료 시 `CleanlinessScore`(0~100점) 및 SHA-256 다이제스트를 산출해 `ResultsReporterService`가 `execution_reports_history.json`에 자동 저장하며, HTML/CSV/JSON/Markdown 내보내기를 제공합니다.
   - 실제 삭제 전 **`BuildDryRunReport` 드라이런 미리보기 + 통합 고위험 확인 게이트(`IsRiskConfirmModalOpen`/`IsFleetRiskConfirmOpen`/`IsHandoverConfirmModalOpen` + 명시적 체크박스 확인) + Live SafePoint(및 선택적 VSS 복원지점) 백업 게이트** 확인이 선행되며, 연결 끊김 타 세션 자동 로그오프, **OneDrive KFM 리디렉션 경로 보호**, **NTFS ReparsePoint 차단**, **OEM 자동실행 화이트리스트 보존**, **`RestartExplorerSafely` 실패 임계치 제어**, **`TeardownBenchRemoteAgent`** 작업실 에이전트 자동 철수, **`ExecuteQuickMaintenance`(휴지통·DNS·Temp) 후처리** 및 **`Default` 프로필 `LocalSystem` 가드·SID ACL·원본 롤백**을 수행합니다.
3. **단일 진실 원천 (`modules.manifest.json` v3.0) — 51개 정선 모듈 & 실용 유지보수**:
   - 효과가 없는 위약 트윅(RAM 압축·Standby List 강제 비우기·게이밍 부스트·레지스트리 조각모음 등 94종)을 제거하고 Brave 공장초기화(`spc-brave-factory-reset`)를 더한 **51개 정선 모듈**을 제공하며, `build.bat`·`build.ps1`·`dev-server.js`가 모두 동일 매니페스트를 참조합니다.
   - `ProfilePresetManager`는 `Safe` / `Deep` / `Performance`(작업실·성능) / `Privacy` / `ZeroTrace` 프리셋을 제공하며, 1-Click 유지보수로 `ExecuteQuickMaintenance`(휴지통 비우기·DNS 캐시 플러시·Temp 정리)를 실행합니다.
4. **Opt-In Zero-Trust 원격 관제 & Fail-Closed 셀프 업데이트**:
   - 평문 HTTP `TCP 9870`을 영구 폐지하고 `TLS 1.3 (TCP 9874)`만 허용하며, 원격 에이전트·Windows 서비스·방화벽 포트는 사용자가 명시적으로 활성화(Opt-In)한 경우에만 개방됩니다.
   - `RemoteAuthValidator`(서명 검증 후 Nonce 캐싱), `RemoteTlsServer`(`_lifecycleLock` 기반 `CancellationTokenSource` 결정적 취소·해제, `O(n)` 헤더 탐색 및 `400/413` 거부·헤더 제어문자 살균), `MainViewModel.Diagnostics` (`EnsureRemoteActionCloseTimer()` 단일 타이머 재사용 및 `StopBackgroundTimers()` 정리), `ClusterSecurityVault`(Fail-closed DPAPI), `AutoSchedulerService`(허용 프로필/모듈 ID 화이트리스트 및 범위 클램핑), `SingleInstanceService`(`Process` 핸들 전수 해제 및 타이틀 분기), `GitHubUpdateService`(파일명 일치 Fail-closed SHA-256 및 `Process` 핸들 해제)로 무결성을 보장합니다.

---

## 💻 3. 빌드 및 배포 방법 (Build & Publish)

### A. 프론트엔드 자산 컴파일 & XAML 구조 검증 (Linux/Windows 공통)
```bash
npm run build           # sync-version.js + esbuild + Tailwind CSS -> dist-web/
npm run validate:xaml   # MainWindow.xaml / CommanderMainWindow.xaml / App.xaml 정적 무결성 검증
```

### B. 통합 .NET 10 / .NET 8 WPF 빌드 (Windows)
```powershell
dotnet build WinPurifyPro.csproj -c Release -f net10.0-windows
```

### C. 원클릭 통합 빌드 스크립트 (`build.bat` / `build.ps1` / `build_dll.bat`)
루트 디렉터리의 `build.bat` 또는 `build.ps1`을 실행하면 `node sync-version.js` 버전 동기화(CRLF 자동 정규화 포함), `build_dll.bat` C++ Native DLL 빌드, 통합 `WinPurifyPro.exe` Unpacked/SingleFile/Standalone 실행 파일 및 Inno Setup 6 설치 프로그램 패키징(`openremoteport` 기본 Opt-In 해제)이 자동 실행됩니다.
