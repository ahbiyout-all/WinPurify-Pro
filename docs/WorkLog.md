# 📝 WinPurify Pro - 작업 로그 (Work Log)

> **프로젝트**: WinPurify Pro (Remix WinPurify3-windowform-net)  
> **개발자 / 저작권**: AhBiYout / AhBiYout  
> **소속회사 / 소속**: (주)청운정보시스템 ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))  
> **현재 공식 버전**: `v4.81.2`  
> **GitHub 저장소**: [https://github.com/AhBiYout-all](https://github.com/AhBiYout-all) ([WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro))  
> **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)  

---

## 📅 작업 내역 요약 (Recent Milestones)

### [2026-12-29] v4.81.2 CI `dotnet publish` 컴파일 오류(`CS0103`) 및 Nullable 경고(`CS8600`) 4건 해소
1. **빌드 오류·경고 수정 (`Services/ProcessSafetyHelper.cs`, `Services/FreshHandoverService.cs`, `ViewModels/MainViewModel.cs`, `ViewModels/MainViewModel.Diagnostics.cs`)**: `ProcessSafetyHelper.cs`에 누락된 `using System.Threading.Tasks;`를 추가해 `CS0103`(`Task`) 빌드 오류를 해소하고, `SystemDrive` 환경 변수 조회 지점 4곳을 `string?`으로 교정해 `CS8600` Nullable 경고를 제거한 뒤 `node sync-version.js`로 전 바이너리·문서를 동기화했습니다.

### [2026-12-29] v4.81.1 19차 심층 자아성찰 감사 — 스케줄러 ZeroTrace 다운그레이드·로컬 호스트 중복·빈 휴지통 오탐·실시간 CPU 폴백·Steam/GPKI 동적 경로 등 9종 수정
1. **스케줄러·고속 정화·원격 탐색 정합성 (`AutoSchedulerService.cs`, `main.cpp`, `NativeEngineService.cs`, `RemoteAgentService.cs`, `CommanderViewModel.cs`, `SystemDiagnosticsService.cs`, `MainViewModel*.cs`)**: `AllowedScheduleProfiles`에 `"zerotrace"` 누락으로 인한 `Safe` 다운그레이드 교정, `SHQueryRecycleBinW` 사전 조회로 빈 휴지통 `E_UNEXPECTED` 실패 오탐 제거, `QuickType` `0~3` 범위 검증, 원격 CPU 거짓 `12.0%` 폴백 → `GetCurrentCpuUsagePercent()` 실시간 계측 전환, `DiscoverNodesAsync()` 로컬 호스트(`127.0.0.1`↔LAN IP) 중복 노드 병합, `LOGON`/`ONLOGON` 트리거 표시 보강 및 `_diskUsagePercent` 초기값 `0.0` 교정을 완료했습니다.
2. **동적 경로 해석·매니페스트/필터 정리·문서 동기화 (`AccountCredentialPurgeService.cs`, `FreshHandoverService.cs`, `modules.manifest.json`, `PreflightStatusBar.tsx`, `index.tsx`, `/docs/`)**: `%SystemDrive%\GPKI` 스캔 추가 및 `C:\NPKI`/`C:\GPKI`/Steam 경로 하드코딩 제거(`GetDynamicCertAndSteamAbsolutePaths`), 제거된 ZeroTrace 구형 ID 잔존 필터 정리, `pri-clipboard` 중첩 `cmd /c` 제거 및 `/docs/` 전 문서와 버전을 `v4.81.1`로 일괄 동기화했습니다.

### [2026-12-29] v4.81.0 실무 가치 기반 기능 슬림화 · 44개 정선 모듈 체제 · 미사용 C++ 익스포트 제거 · LiveSafepoint 다중 키 백업 · 웹 WPF 레이아웃 프리뷰 전환
1. **모듈 카탈로그 44개 정예화 & 사문화 옵션 제거 (`modules.manifest.json`, `MainWindow.xaml`, `Models/`, `Services/`, `ViewModels/`)**: 저가치·고위험/부작용 모듈 7종(`pri-activity-timeline`, `reg-mui-cache-clean`, `reg-compat-flags`, `upd-bits-queue-reset`, `sys-net-stack-reset`, `sys-winhttp-proxy`, `sys-wmi-salvage`)을 제거해 **44개(표준 32 + 특수 12)**로 재편하고, New Teams 스토어 캐시 경로 추가 및 사문화된 `ScheduleAutoTrimRam` / `AutoTrimRam` 잔존 바인딩을 전수 정리했습니다.
2. **네이티브 C++ 정리 · LiveSafepoint & 진단 정확성 보강 (`main.cpp`, `NativeEngineService.cs`, `LiveSafepointService.cs`, `MainViewModel.Optimization.cs`, `SystemDiagnosticsService.cs`)**: 미사용 C++ 익스포트 5종(`BackupRegistryHiveNative`, `ClearZoneIdentifierStreamNative`, `FastArpQueryNative`, `NativeAllocate`/`NativeDeallocate`)을 제거하고, `LiveSafepointService`가 `Registry`/`Privacy`의 다중 `reg delete` 키를 모두 백업하며 `.reg` 백업 0건 시 거짓 롤백 성공 대신 `false`를 반환하도록 교정했으며, CPU 진단 불가 시 하드코딩 `5.0%` 폴백을 `0.0%`로 수정했습니다.
3. **웹 UI WPF 레이아웃 프리뷰 전환 & 문서·버전 동기화 (`index.tsx`, `/docs/`, `README.md`)**: WPF와 무관한 웹 전용 모달(`showHwVerifyModal`)과 가짜 90일 Pro 체험 키 UI·2초 난수 게이지 지터를 제거하고 `WPF 레이아웃 프리뷰` 뱃지를 추가했으며, `/docs/` 전 문서를 `v4.81.0`으로 업데이트한 뒤 `node sync-version.js`로 일괄 동기화했습니다.

### [2026-12-27] v4.80.17 17차 심층 자아성찰 감사 — 셀프 진단 거짓 전수 통과·TLS 소켓 누수·단일행 SHA-256 파일명 불일치·Notion 세션 스캔/소거 불일치·웹 핸드오버 카운트 등 6종 수정
1. **진단·네트워크·업데이터 정확성 (`ViewModels/MainViewModel.Diagnostics.cs`, `Services/RemoteTlsServer.cs`, `Services/GitHubUpdateService.cs`)**: 셀프 진단 실패 항목 존재 시에도 `"전수 통과"`를 출력하던 표시 오류를 실제 통과/주의 건수 집계로 교정하고, TLS 수락 소켓의 `Task.Run(..., token)` 취소 레이스 누수 차단 및 1행 SHA-256 사이드카 자산명 불일치 폴백 거부를 반영했습니다.
2. **Notion 세션 정합성·CLI 인용·웹 핸드오버·버전 동기화 (`AccountCredentialPurgeService.cs`, `FreshHandoverService.cs`, `main.cpp`, `MultiEngineDispatcher.cs`, `index.tsx`, `sync-version.js`)**: Notion 세션 탐지·소거 경로(`Local Storage`/`Session Storage`/`Partitions`/`Cookies`/`Network\Cookies`) 일원화, `cmd.exe /s /c` 인용 안정화, 웹 핸드오버 검증 `remainingPrevProfiles` 동적 집계 및 `windows-smoke-test.ps1`/`build.ps1` 폴백 자동 버전 동기화를 완료하고 `/docs/` 전 문서를 `v4.80.17`로 갱신했습니다.

### [2026-12-26] v4.80.16 16차 심층 자아성찰 감사 — 헤드리스 CLI·보조 워커 DispatcherSynchronizationContext 데드락·LiveSafepoint UI 블로킹 교착 해결 및 전체 Service .ConfigureAwait(false) 전수 보강
1. **헤드리스 CLI & `LiveSafepointService` 데드락 원천 차단 (`App.xaml.cs`, `Services/LiveSafepointService.cs`)**: `OnStartup`의 `--schedule-run`/`--silent`/`--handover-auto`/`--worker-exec` 동기 대기 및 `LiveSafepointService.CreateSnapshot()`의 UI 스레드 대기 지점을 `Task.Run(...)`으로 스레드풀 오프로딩하여 미가동 `DispatcherSynchronizationContext` 캡처로 인한 영구 교착(35초 `WORKER_TIMEOUT` 및 무인 CLI/스냅샷 정지)을 완전히 해결했습니다.
2. **핵심 백그라운드·워커·인수인계 파이프라인 `.ConfigureAwait(false)` 전수 적용 (`IsolatedWorkerService.cs`, `MultiEngineDispatcher.cs`, `AutoSchedulerService.cs`, `FreshHandoverService.cs`, `LiveSafepointService.cs`)**: 전체 비동기 내부 `await` 지점에 `.ConfigureAwait(false)`를 일괄 적용해 UI·콘솔·워커 어느 진입점에서도 컨텍스트 캡처 데드락이 발생하지 않도록 교정했으며 `/docs/` 전 문서와 버전을 `v4.80.16`으로 일괄 동기화했습니다.

### [2026-12-26] v4.80.15 15차 심층 자아성찰 감사 — 원격 Privacy/ZeroTrace 오실행·계정/브라우저 초기화 거짓 성공·스케줄러 Special 무인실행 차단·트레이 NIN_SELECT 등 6종 수정
1. **Central Commander 원격 에이전트 정합성 (`RemoteAgentService.cs`)**: `/api/v1/batch/apply-preset`에서 `Privacy`/`ZeroTrace`가 `Safe`로 fallback 되던 결함을 교정하고, `/account-purge`의 대상 0건/전체 실패 및 `/browser-factory-reset`의 잠금 파일 잔존(`lockedRemaining > 0`) 시 거짓 `Success=true` 반환을 차단(`FailureDiagnosis` 기록)했습니다.
2. **자동 스케줄러 특수 모듈 격리 & 트레이/뷰모델 보강 (`AutoSchedulerService.cs`, `MainWindow.xaml`, `MainViewModel.Diagnostics.cs`, `MainViewModel.cs`, `SystemTrayService.cs`, `index.tsx`)**: 무인 스케줄러의 `all`/`deep` 등 모든 프리셋에서 `TaskCategory.Special`을 제외하고 `privacy`에 `Security` 포함·`zerotrace` 지원·WPF/웹 UI 카운트(`일반 전체 39개` 및 `Update` 필터)를 통일했으며, 트레이 `NIN_SELECT`/`NIN_KEYSELECT`·디스패처 종료 가드와 `CanConfirmStartUpdate`/`IsCurrentReleaseSkipped` 바인딩 알림을 추가한 뒤 `/docs/` 전 문서와 버전을 `v4.80.15`로 동기화했습니다.

### [2026-12-26] v4.80.14 14차 심층 자아성찰 감사 — 자격증명 필터 격리·TLS 수명 동기화·Robocopy 소용량 파싱·커맨더 핸드오버 옵션 전파 등 8종 수정
1. **네이티브/보안/스캐너 정밀화 (`main.cpp`, `RemoteTlsServer.cs`, `RobocopyScannerService.cs`, `FreshHandoverService.cs`)**: `PurifyWindowsCredentialsByFilter`의 `edge`/`chrome`/`browser` 필터와 `http` 매칭을 격리하고 `FlushIconAndFontCacheNative`에 디렉터리/정션 가드를 추가했습니다. `RemoteTlsServer` `_lifecycleLock` 기반 `CancellationTokenSource` 결정적 해제, `RobocopyScannerService` 바이트 요약 행(`>= 0`) 정밀 파싱, `FreshHandoverService` Windows Temp 정리 시 `ForceDeleteDirectory` 재귀 보호를 반영했습니다.
2. **원격 옵션 전파·리소스/타이머·웹 동기화 (`RemoteCommanderManager.cs`, `CommanderViewModel.cs`, `GitHubUpdateService.cs`, `MainViewModel.Diagnostics.cs`, `HandoverFleetModal.tsx`, `index.tsx`)**: 플릿 핸드오버 실행 시 `LogoffDisconnectedSessions`/`CreateSystemRestorePoint` 전파 누락을 교정하고, 셀프 업데이터 `Process` `using` 해제, `_remoteActionCloseTimer` 단일 인스턴스 재사용, 웹 플릿 모달 `defaultCustomPresetId` 승계를 반영한 뒤 `/docs/` 전 문서와 버전을 `v4.80.14`로 일괄 동기화했습니다.

### [2026-12-26] v4.80.13 13차 심층 점검 — 트레이 고위험 확인 가드·아이콘 핸들 해제·커맨더 하이퍼링크/단일 노드 동시성·텔레메트리 동기화 4종 수정
1. **시스템 트레이 안전 가드·핸들 정리 (`SystemTrayService.cs`, `IMainViewModel.cs`)**: 트레이 `선택 항목 즉시 정화`가 `RequestOptimizeWithWarningAsync()`를 거치도록 교정해 고위험/심층 확인 모달 우회를 차단(확인 시 자동 창 복원)하고, `_ownsIconHandle` + `DestroyIcon()` 기반 네이티브 `HICON` 핸들 결정적 해제를 적용했습니다.
2. **커맨더 링크 가드·단일 노드 동시성 (`CommanderMainWindow.xaml.cs`, `CommanderViewModel.cs`)**: 커맨더 하이퍼링크 `http`/`https` 스킴 검증, `ExecuteSingleNodeAsync()`의 `IsExecutingBatch` `try/catch/finally` 잠금 보호 및 `AppliedRules`/`TotalRules`/`LastSeen`/`TLS` 텔레메트리 동기화를 반영하고 `v4.80.13` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.12 12차 심층 점검 — DPAPI 키 보존·원격 에이전트 리소스/JSON 가드·HTTP 응답 해제·세이프포인트 격리·URI 스킴 검증 6종 수정
1. **보안 금고·링크 방어 (`ClusterSecurityVault.cs`, `MainWindow.xaml.cs`)**: DPAPI 저장(`SaveClusterKey`) 성공 확인 후에만 레거시 평문 키 파일을 파기하도록 교정하고, 하이퍼링크 실행 전 `http`/`https` 스킴 검증을 추가했습니다.
2. **원격 리소스·JSON·세이프포인트 격리 (`RemoteAgentService.cs`, `RemoteCommanderManager.cs`, `LiveSafepointService.cs`, `dev-server.js`)**: `StopAgent()`의 `_udpDiscoveryListener`/`_cts` 완전 해제, 페어링/배치 API 잘못된 JSON의 HTTP 400 응답, `HttpResponseMessage` `using` 해제, 손상 세이프포인트 파일별 예외 격리 및 개발 서버 `dotnet` 조회 5초 타임아웃을 반영하고 `v4.80.12` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.11 11차 심층 점검 — 포터블/설치 모드 오판 차단·SeShutdownPrivilege 검증·프로필 로더 격리·CPU 카운터 동기화·업데이트 종료 플러시 5종 수정
1. **환경 감지·권한 검증 (`AppEnvironment.cs`, `SystemPowerService.cs`)**: `InstallLocation`/서비스 `ImagePath` 디렉터리 일치를 확인해 설치 PC 내 포터블 사본의 `IsInstalled` 오판을 차단하고, `AdjustTokenPrivileges` 후 `GetLastWin32Error() == 0` 검증을 추가했습니다.
2. **안정성·종료 정리 (`ProfilePresetManager.cs`, `SystemDiagnosticsService.cs`, `GitHubUpdateService.cs`)**: 손상 프로필 JSON의 개별 예외 격리, `PerformanceCounter.NextValue()` 락 직렬화, 셀프 업데이트 강제 종료 전 트레이 정리/로그 플러시 및 로그 오타 교정을 반영한 뒤 `v4.80.11` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.10 10차 심층 점검 — 종료 시 트레이/로그 정리·DragMove 예외 가드·스케줄러 분 단위/빈 커스텀 보호 6종 수정
1. **종료 정리 및 창 제어 안정화 (`App.xaml.cs`, `MainWindow.xaml.cs`, `CommanderMainWindow.xaml.cs`, `SystemTrayService.cs`, `LoggerService.cs`)**: `DisposeIfCreated()`/`ShutdownIfCreated()` 헬퍼 및 `Interlocked` 단일 종료 가드를 추가해 `OnExit`/`Closed`에서 트레이 잔존과 로그 유실을 방지하고, `CommanderMainWindow` `DragMove()` 예외 가드 및 더블클릭 최대화 토글을 적용했습니다.
2. **자동 스케줄러 정합성 (`AutoSchedulerService.cs`, `MainViewModel.Diagnostics.cs`)**: `INTERVAL` + `MINUTES` 조합의 분 단위 등록 누락을 교정하고, 빈 `custom` 프로필의 `safe` 오실행 방지 및 0개 선택 저장 차단을 반영한 뒤 `v4.80.10` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.9 9차 심층 점검 — 네이티브 DLL 거짓 성공·세션 오로그오프 차단·비상 폴백 ID·파이프 무한 대기·세이프포인트 원자성 6종 수정
1. **네이티브 DLL 빌드 검증 (`build_dll.bat`, `build.bat`)**: `cl.exe`/`g++`/`clang++` 직후 `!errorlevel!`을 즉시 캡처하고 종료 코드 `0`과 DLL 존재 여부를 함께 확인해 구버전 DLL 잔류 시 실패를 성공으로 오인하던 결함을 교정했습니다.
2. **안전성·원자성·폴백 정합성 (`ProcessSafetyHelper.cs`, `NativeEngineService.cs`, `TaskDataSeeder.cs`, `LiveSafepointService.cs`)**: `SafeLogoffDisconnectedSession`의 `expectedUsername` 검증, `RunSilentCli` 종료 후 `WaitForExit(1000)` 제한, 비상 폴백 모듈 ID 통일(`stg-user-temp-data`, `sys-dns-cache-flush`), 세이프포인트 JSON 원자적 저장 및 PowerShell `$desc` 개행 정제를 적용하고 `v4.80.9` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.8 8차 심층 점검 — build.bat CLI 인자 유실/XAML 폴백·build.ps1 ISCC 인용·Zero-Trace 크래시 덤프 누락·플릿 TLS 포트 표시 6종 수정
1. **빌드·패키징 파이프라인 (`build.bat`, `build.ps1`)**: `:ARG_PARSE_LOOP`의 `shift`로 인한 CLI 프로필 인자 유실(`CLI_PROFILE` 보존 및 `!CLI_PROFILE!` 분기), `node.exe` 미설치 환경 `validate-xaml.ps1` 폴백, `build.ps1` Inno Setup `/DMyAppVersion` 추가 및 전체 경로 인용을 수정했습니다.
2. **프리셋·원격 모달 정합성 (`ViewModels/MainViewModel.Optimization.cs`, `src/components/PreflightStatusBar.tsx`, `index.tsx`, `src/components/HandoverFleetModal.tsx`)**: Zero-Trace 프로필의 `stg-wer-crash-dumps` 누락을 WPF/웹 3곳에서 동시 교정하고, 플릿 일괄 인수인계 모달의 온라인 배지가 실제 `tlsPort`를 표시하도록 수정했으며 `v4.80.8` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.7 7차 심층 점검 — dev-server 매핑/보안 차단·네이티브 MAC 검증·파이프 드레인·정책 동시성·마크다운 리포트 7종 수정
1. **웹 개발 서버 및 리포트 정합성 (`dev-server.js`, `ResultsReporterService.cs`, `src/reporterData.ts`)**: `findTaskIdFromCommand()`의 구형 모듈 ID 4건을 실제 매니페스트 ID로 교정하고 정적 차단 목록에 `scripts/`·`build.js`·`validate-xaml.js`를 추가했습니다. WPF/웹 마크다운 표 전 열 이스케이프 및 웹 빈 줄 보존을 반영했습니다.
2. **네이티브/관리 코드 안정성 및 동시성 (`main.cpp`, `NativeEngineService.cs`, `LoggerService.cs`, `HandoverPolicyService.cs`)**: `ParseMacAddressInternal` 옥텟 범위(`0~255`)·구분자 검증, `RunSilentCli` 비동기 파이프 드레인, C# WOL 폴백 MAC 정규화 통일, 로거 임시 디렉터리 생성 예외 가드, 인수인계 예외/프리셋 읽기-수정-쓰기 `SyncLock` 보호를 적용하고 `v4.80.7` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.6 `cmd.exe` 침묵 스킵·서비스 미재시작 치명 결함 및 외부 프로세스 데드락 10종 수정
1. **`cmd.exe` 비괄호 `if` 및 매니페스트 수정 (`RemoteAgentService.cs`, `modules.manifest.json`)**: `ProfileSync`의 `reg save` 성공 시 후속 복사/ACL이 통째로 스킵되던 결함, `spc-sync-default-user-profile`의 파싱 시점 `%ERRORLEVEL%`/`%CPERR%` 결함, `CDPSvc`/`wuauserv`/`DoSvc`/`Spooler` 미재시작 결함을 괄호 가드 및 런타임 `&&`/`||` 체이닝으로 교정했습니다.
2. **외부 프로세스 타임아웃 정리 및 원자적 저장 (`FreshHandoverService.cs`, `MainViewModel.Diagnostics.cs`, `RemoteAgentService.cs`, `SystemPowerService.cs`, `SelfDiagnosticTester.cs`, `GitHubUpdateService.cs`)**: `RunDirectProcessWithOutput` 비동기 드레인, 바로가기 스캐너 15초 타임아웃 레이스, 기본 프로필 복원(`robocopy`/`icacls`)·전원 제어 Tier 3·진단 프로브 타임아웃 종료 및 업데이트 설정 원자적 교체를 적용하고 `v4.80.6` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.5 설치 스크립트·자식 프로세스·보안 금고·리포터 심층 점검 및 결함 10종 수정
1. **설치 방화벽·외부 프로세스 타임아웃 정리 (`installer.iss`, `AutoSchedulerService.cs`, `ProcessSafetyHelper.cs`, `AccountCredentialPurgeService.cs`, `LiveSafepointService.cs`, `SystemPowerService.cs`)**: `netsh` 방화벽 `program=` 이중 따옴표 오류를 교정했고, `schtasks`/`query`/`logoff`/`cmdkey`/`net use`/`reg`/`shutdown` 호출에 비동기 파이프 드레인, 타임아웃 `Kill()` 및 안전 반환 처리를 적용했습니다.
2. **CLI 와일드카드·진단·보안 금고·리포터 정합성 (`RobocopyScannerService.cs`, `MultiEngineDispatcher.cs`, `RemoteAuthValidator.cs`, `ClusterSecurityVault.cs`, `src/reporterData.ts`)**: 커스텀 CLI 끝 `\*` 보존, 비숫자 타임스탬프의 `invalid_timestamp` 진단 분리, 보안 금고 파일 원자적 저장 및 `X509Certificate2` 해제, 세이프포인트 파일명 충돌 방지 및 대소문자 무시 `"reg delete"` 매칭, 웹 플릿 리포트 실용량(`reclaimedText`) 파싱을 반영하고 `v4.80.5` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.4 시작/서비스/탐색/스캐너 인프라 심층 점검 및 결함 6종 수정
1. **헤드리스 예외·Robocopy 데드락·타임아웃 정리 (`App.xaml.cs`, `RobocopyScannerService.cs`, `FirewallService.cs`, `WindowsServiceHost.cs`)**: 비대화형 CLI/서비스/워커 모드에서 `MessageBox.Show` 대기 없이 로그 플러시 후 종료하도록 `IsHeadlessMode()` 가드를 추가했고, `robocopy` stdout/stderr 비동기 드레인 및 타임아웃 초과 시 `robocopy`/`netsh`/`sc` 단건 종료를 적용했습니다.
2. **인스턴스 감지·UDP 탐색·SCM 동기화 (`SingleInstanceService.cs`, `HybridNodeDiscoveryService.cs`, `WindowsServiceHost.cs`)**: 백그라운드 서비스/워커를 GUI 앱으로 오판하던 `IsAppRunning()` 조건 교정, 취소 가능한 `udp.ReceiveAsync(cts.Token)` 및 대소문자 무시 IP 중복 체크, `UpdateStatus()` 락 및 시작 실패 시 Win32 오류 코드(`1064`) 보고를 반영하고 `v4.80.4` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.3 네이티브 P/Invoke·인수인계·빌드 스크립트 심층 점검 및 결함 5종 수정
1. **계정 승격·빌드 스크립트 교정 (`FreshHandoverService.cs`, `build.bat`)**: `net localgroup <Administrators> /add` 종료 코드 검증으로 관리자 권한 부여 실패 시 실제 표준 사용자 상태·경고를 정확히 보고하도록 수정했고, `build.bat`의 Clang DLL 빌드 명령에 누락된 `-lcredui -lbcrypt` 링크 플래그를 추가했습니다.
2. **프로필 파일명 정제 및 원자적 저장 (`ProfilePresetManager.cs`, `HandoverPolicyService.cs`, `RemoteExecutionAuditService.cs`)**: 공백/점(`"."`, `".."`) 전용 프로필명 정제와 함께 프로필·인수인계 제외 규칙/프리셋·원격 실행 감사 로그에 고유 GUID `.tmp` 원자적 교체를 적용하고 `v4.80.3` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.2 전체 모듈 심층 점검 및 결함 6종 수정
1. **테마·트레이·타이머 안정성 (`App.xaml`, `MainViewModel.cs`, `MainViewModel.Diagnostics.cs`, `MainWindow.xaml.cs`, `SystemTrayService.cs`)**: 누락된 `TextMuted` `DynamicResource` 정의 및 4종 테마(`Dark/Gray/White/Beige`) 색상을 등록해 요약 문구 가독성을 복구했고, `MainWindow.Closed` 시 백그라운드 타이머(`_metricsTimer`, `_remoteActionCloseTimer`) 중지 및 트레이 `lParam.ToInt64()` 안전 마스킹을 적용했습니다.
2. **TLS 타임아웃 및 원자적 저장 (`RemoteTlsServer.cs`, `ResultsReporterService.cs`, `CustomModuleService.cs`)**: `SslStream` 비동기 핸드셰이크/수신·송신에 연결별 15초 취소 타임아웃을 강제하고 중복·불일치 `Content-Length`를 `400`으로 거부했으며, 리포트 이력·커스텀 모듈 JSON을 고유 GUID 임시 파일 기반 원자적 교체로 보강하고 `v4.80.2` 문서·버전을 전수 동기화했습니다.

### [2026-12-26] v4.80.1 Central Commander 기능 점검 및 실환경 버그 10종 수정 (WPF & Web 동기화)
1. **저장소·동시성·레거시 포트 교정 (`FleetInventoryService.cs`, `CommanderViewModel.cs`)**: 로컬 호스트(`127.0.0.1`) 재시작 중복 방지, `RefreshAllTelemetryAsync()` `Interlocked` 재진입 가드, `SaveNodes()` GUID 고유 `.tmp` 교체, 레거시 기본 포트(`9190`/`9191`) → `9874` 통일, CSV 단일 포트 컬럼 정렬, `DiscoverNodesAsync()` `IP:TlsPort` 대소문자 무시 중복 판정을 적용했습니다.
2. **IPv6/포트/MAC 검증 · 인증서 캐시 · WOL 폴링 · UI 정합성 (`RemoteCommanderManager.cs`, `CommanderMainWindow.xaml`, `src/fleetInventory.ts`, `index.tsx`)**: HTTPS URL IPv6 브래킷 처리, `TryParseHostPort`/`parseHostPort` 엄격 검증, 엔드포인트 변경 시 이전 인증서 핀/캐시 초기화, WOL 폴링 중 삭제·온라인 노드 제외 및 웹 타이머 churn 제거, Aero2 `ToggleButton` 명시적 `ControlTemplate`, 웹 빈 목록 복원 방지 및 JSON `null` 방어를 반영하고 `v4.80.1` 문서·버전을 전수 동기화했습니다.

### [2026-12-25] v4.80.0 Central Commander 노드 정보 인라인 편집 모달 · 텔레메트리 자동 갱신 · WOL 온라인 복귀 감시 (WPF & Web 동기화)
1. **인라인 노드 편집 모달 (`CommanderViewModel.cs`, `CommanderMainWindow.xaml`, `index.tsx`)**: 노드별 `✏️` 버튼 및 컨텍스트 메뉴를 통해 이름·IP/호스트·TLS 포트·그룹·MAC 주소를 편집하고, 중복 `IP:Port`·MAC 정규화·엔드포인트 변경 시 인증서 지문 초기화를 적용했습니다.
2. **자동 갱신 & WOL 부팅 대기 감시 (`CommanderViewModel.cs`, `CommanderMainWindow.xaml.cs`, `index.tsx`)**: `15/30/60/120초` 주기 Opt-In 텔레메트리 자동 갱신(중복 스캔 스킵 + 창 종료 시 타이머 해제)과 WOL 후 3초 간격·최대 60초 온라인 복귀 폴링 배너/취소 컨트롤을 WPF와 웹 프리뷰에 동시 반영했습니다.

### [2026-12-25] v4.79.0 Central Commander 플릿 인벤토리 영속 저장 · 다중 필터링 · CSV/JSON 입출력 · 일괄 WOL/그룹 지정 (WPF & Web 동기화)
1. **영속 인벤토리 & 안전한 CSV/JSON 가져오기·내보내기 (`Services/FleetInventoryService.cs`, `src/fleetInventory.ts`)**: `%LocalAppData%\WinPurifyPro\commander_nodes.json` 원자적 저장 및 웹 `localStorage` 영속화, 비민감 메타데이터 전용 스키마, UTF-8 BOM + 수식 인젝션 방어 CSV, 5MB 제한·IP/포트/MAC 검증·`IP:TlsPort` 중복 병합 가져오기를 구현했습니다.
2. **필터링 · 일괄 WOL · 일괄 그룹 지정 (`CommanderViewModel.cs`, `CommanderMainWindow.xaml`, `HandoverFleetModal.tsx`, `index.tsx`)**: 검색/그룹/상태 다중 필터(`FilteredRemoteNodes`), 동적 `ONLINE`/`OFFLINE` 및 `MAC` 배지, 오프라인 포함 일괄 Wake-on-LAN 및 재시도 허용, 일괄 그룹 지정, 선택적 그룹/MAC 수동 등록을 WPF와 웹 프리뷰에 동시 동기화했습니다.

### [2026-12-24] v4.78.1 자아성찰 및 심층 감사 — 원격 챌린지·CMD 확장·자격증명·격리·스케줄러 실환경 결함 9종 수정
1. **원격 챌린지·TLS·CMD 지연 확장 수정 (`RemoteCommanderManager.cs`, `RemoteTlsServer.cs`, `RemoteAgentService.cs`)**: `SendSignedCommandAsync` 비-401 응답 시 비챌린지 중복 재전송 차단, `ResetNodeTrustCommand` 시 인메모리 `_expectedThumbprints` 캐시 동기 초기화, `RemoteTlsServer` 불완전 본문 `400` 거부, `ProfileSync`/`ProfileRestore`의 `cmd /v:on` `!ERRORLEVEL!` 런타임 평가 교정 및 `QuickMaintenance`/`FlushDns`/`ZeroTraceReset` 반환 코드 검증을 반영했습니다.
2. **격리 보호·자격증명 스캔·스케줄러·커맨더 UX 교정 (`ProcessSafetyHelper.cs`, `IsolatedWorkerService.cs`, `AccountCredentialPurgeService.cs`, `AutoSchedulerService.cs`, `MainViewModel.Diagnostics.cs`, `CommanderViewModel.cs`)**: 다단계 재귀 조상 PID 보호, 워커 취소 시 프로세스 종료 대기(`WaitForSingleObject`), `cmdkey /list` 전체 타깃 파싱 및 타깃별 스캔 예외 가드, 스케줄러 0~15분 부팅 지연 및 `RunScheduleNowAsync` 실패 알림 정확화, 커맨더 텔레메트리 병렬 프로브·오프라인 상태 반영·로그 폴백 경로 통일을 완료하고 `v4.78.1` 문서·버전을 전수 동기화했습니다.

### [2026-12-19] v4.78.0 Central Commander 실패 노드 전용 재시도 · 진단 CSV/JSON 내보내기 · 노드 준비 배지 · 읽기 전용 Windows 스모크 테스트
1. **실패 노드 전용 재시도 (`CommanderViewModel.cs`, `CommanderMainWindow.xaml`)**: 전 배치 명령이 실패 노드 추적(`RecordBatchOutcome`) 및 `overrideTargets` 재실행을 지원하며, **`🔁 실패 재시도 (N대)`** 버튼이 직전 명령·파라미터로 온라인 실패 노드만 안전하게 재시도합니다.
2. **노드별 사전 안전·격리 준비 배지 (`RemoteCommanderModels.cs`, `CommanderMainWindow.xaml`)**: TLS 고정/TOFU, 인증 점검, 격리 모드, 안전 차단 건수, 최근 실패 진단을 종합한 `PreflightReadinessBadge`와 멀티라인 툴팁을 노드 카드에 추가했습니다.
3. **진단 CSV/JSON 내보내기 & 읽기 전용 스모크 테스트 (`CommanderViewModel.cs`, `scripts/windows-smoke-test.ps1`)**: 수식 인젝션 방어 UTF-8 BOM CSV 및 JSON 내보내기 버튼과 무변경 Windows 실환경 검증 PowerShell 스크립트를 추가하고 전 문서를 `v4.78.0`으로 동기화했습니다.

### [2026-12-19] v4.77.7 자동 안전성/CI 검증 파이프라인 · 사전 안전 점검 & 롤백 가시화 · Dry-Run Diff 및 웹-WPF 패리티
1. **CI 자동 안전성 검증 (`scripts/safety-audit.js`, `package.json`, `.github/workflows/*.yml`)**: 51개 모듈 매니페스트, 안전 필터(0 blocked + 음성 셀프 테스트 5/5), C#/C++ 43개 파일 정적 보안 감사·중괄호 검증·버전 일관성 검사를 자동화하고, 적발된 `GitHubUpdateService.cs` Session 0 `runas` 누락을 즉시 수정했습니다.
2. **사전 안전 점검 & 1-Click 롤백 상태 가시화 (`MainViewModel.cs`, `MainViewModel.Optimization.cs`, `MainWindow.xaml`, `PreflightStatusBar.tsx`)**: 실행 전 등급/관리자 권한 요약과 Safepoint ID·시각·`.reg` 건수 및 복구 제외 안내를 WPF와 웹 프리뷰에 동시 반영했습니다.
3. **Dry-Run Diff 비교 & 웹-WPF 패리티 (`PreflightStatusBar.tsx`, `HandoverWorkspace.tsx`, `index.tsx`)**: 최적화 프리셋 변경 전후(추가/해제/유지/용량) 비교 모달, Fresh Handover `변경 전후(Diff)` 탭, 웹 `Deep` 프리셋의 `Risky` 제외 패리티 수정을 완료했습니다.

### [2026-12-18] v4.77.6 실환경 Windows 오동작·허위 성공·호환성 결함 10종 일괄 수정
1. **원격 명령 허위 성공 제거 (`RemoteAgentService.cs`)**: `ApplyPreset`을 실제 모듈(`TaskDataSeeder` + `MultiEngineDispatcher`) 실행으로 교체하고, 미지원 명령에 `Success = false` (`UNSUPPORTED_COMMAND`)를 반환하도록 수정했습니다.
2. **복원 지점 & 네이티브 경로 안전성 강화 (`LiveSafepointService.cs`, `main.cpp`)**: 폐지된 `srservice` 제거, 복원 지점 시퀀스 번호 증가 검증, `Checkpoint-Computer` `-ErrorAction Stop` 및 `SHGetFolderPathW` 빈 경로 가드를 반영했습니다.
3. **서비스·워커·스케줄러·전원·방화벽·매니페스트 수정**: `sc.exe` 종료 코드 검증, `dotnet.exe` 워커 진입 DLL 보정, `schtasks /TR` 중첩 따옴표 제거, Session 0 `runas` 차단, 비관리자 `netsh` 조기 반환, 클립보드(`clip < nul`), 한국어 `cmdkey`, 동적 OS 경로 치환을 완료했습니다.

### [2026-12-18] v4.77.5 분리 보조 워커(`--worker-exec`) & 프로세스 그룹/Job Breakaway 격리 · 단계별 로그/오류 진단 고도화
1. **분리 보조 워커 및 OS 레벨 프로세스 격리 전환 (`IsolatedWorkerService.cs`, `AppEnvironment.cs`, `App.xaml.cs`, `main.cpp`)**:
   - 모든 최적화/정화 태스크를 `WinPurifyPro.exe --worker-exec` 독립 워커 프로세스와 `CREATE_NEW_PROCESS_GROUP | CREATE_BREAKAWAY_FROM_JOB` 플래그로 격리 실행해 메인 앱 동반 종료를 원천 차단했습니다.
   - `main.cpp` `ExecuteProcessSilent` 격리 실행 업그레이드 및 `GetProcessIsolationCapabilitiesNative()` 진단을 추가하고, `MultiEngineDispatcher` 잔여 `Kill(true)` 호출을 제거했습니다.
2. **안전 차단 · 단계별 로그 · 오류 진단 UI/원격 관제 연동 (`MultiEngineDispatcher.cs`, `MainViewModel.Optimization.cs`, `RemoteCommanderModels.cs`, `RemoteAgentService.cs`, `CommanderViewModel.cs`)**:
   - 위험 명령 사전 차단(`SELF_KILL_BLOCKED`), 보호 PID 환경 상속, `StepLogs`/`SafetyBlocks`/`FailureDiagnosis` 상세 로그를 WPF 메인 앱과 Central Commander 전 명령에 반영했습니다.
3. **전 문서군 버전 완전 동기화**:
   - `docs/` 전체 문서 및 `README.md`, `DOC/PATCH_NOTES.md`의 현행 버전을 `v4.77.5`로 통일하고 `node sync-version.js` 정합성을 확보했습니다.

### [2026-12-13] v4.77.4 종합 자아성찰 및 심층 감사 · 전 서비스 프로세스 자가 보호 및 문서 정합성 최종 고도화
1. **심층 자아성찰 및 아키텍처 감사 (Self-Reflection & Deep Audit)**:
   - 전 서비스의 자가 프로세스 및 호스트 환경 보호 체계(트리 종료 전면 폐기, `.net` 캐시 격리, `WINPURIFY_PROTECTED_PIDS` 자동 주입, 트레이 `TaskbarCreated` 복구)를 심층 검증했습니다.
   - `docs/` 내 모든 기술 문서를 `v4.77.4` 기준으로 동기화하고 정합성을 검증했습니다.

### [2026-12-12] v4.77.3 작업 중 앱 자체 프로세스 종료 원천 방어 — 전 서비스 프로세스 트리 강제 종료(`Kill(true)`) 전면 폐기
1. **프로세스 트리 연쇄 종료(`Kill(true)` / `entireProcessTree: true`) 전면 폐기 (`MultiEngineDispatcher.cs`, `LiveSafepointService.cs`, `NativeEngineService.cs`, `AutoSchedulerService.cs`)**:
   - 도우미 프로세스 타임아웃 시 부모·호스트 프로세스까지 연쇄 종료시킬 위험이 있던 `Kill(true)` 및 `entireProcessTree: true` 호출을 전면 제거하고 개별 단일 프로세스 종료인 `Kill(false)`로 일원화하여, 잡 오브젝트 상속으로 인해 작업 도중 앱 자체가 종료되던 문제를 완전히 해결했습니다.

### [2026-12-12] v4.77.2 `.NET` 런타임 캐시(`.net`)·`fastCliCommand` 우회·트레이 복원 & UI 비동기 예외 2차 심층 보완
1. **하위 CLI/PowerShell 보호 PID 전파 & `taskkill` 우회 경로 제거 (`ProcessSafetyHelper.cs`, `MultiEngineDispatcher.cs`, `modules.manifest.json`)**:
   - `CriticalProtectedProcessNames`를 최신 Windows 셸/보안/IDE 프로세스로 확장하고 `QueryFullProcessImageNameW` 전체 경로 검증 및 `WINPURIFY_PROTECTED_PIDS` 환경 변수 주입을 구현했습니다.
   - `seq 46~49, 51` 브라우저 공장초기화 `fastCliCommand` 원시 `taskkill` 우회를 제거하고 `seq 40~44, 46~49, 51` PowerShell `Stop-Process` 파이프라인에 `$env:WINPURIFY_PROTECTED_PIDS`·`$PID`·`*WinPurify*` 가드를 적용했습니다.
2. **`.net` 런타임 캐시 보호 및 C++/트레이/타이머 안정성 보강 (`main.cpp`, `NativeEngineService.cs`, `FreshHandoverService.cs`, `TaskDataSeeder.cs`, `SystemTrayService.cs`, `MainViewModel.Diagnostics.cs`)**:
   - Native/관리형/PowerShell/인수인계 Temp 정리 전 경로에서 `.net`, `WinPurify*`, `ReparsePoint`, 자체 실행 경로를 보호하고 `IsPidProtectedNative`에 `RmService(3)`·전체 이미지 경로 검사를 추가했습니다.
   - `SystemTrayService`의 `TaskbarCreated` 트레이 자동 복구, 트레이 비동기 메뉴 `try/catch`, `_metricsTimer.Tick` 예외 가드를 추가해 `v4.77.2`로 동기화했습니다.

### [2026-12-12] v4.77.1 작업 중 자체 프로세스·조상 셸 트리·활성 세션 강제 종료 방지 핫픽스
1. **공통 프로세스·세션 보호 엔진 신설 (`Services/ProcessSafetyHelper.cs`)**:
   - `CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS)` 기반 조상 PID 역추적(`WinPurifyPro` 및 모든 조상 셸/IDE/터미널 프로세스)과 핵심 OS/셸 보호 블랙리스트를 결합한 `SafeTerminateProcessesByNames`를 구현하고, `Kill(true)`/`taskkill /F /T /IM` 일괄 트리 종료를 전면 제거했습니다.
   - `wtsapi32.dll` (`WTSEnumerateSessionsW` · `WTSQuerySessionInformationW` · `WTSLogoffSession`) 기반 `EnumerateForeignDisconnectedSessions` 및 `SafeLogoffDisconnectedSession` 3중 검증을 도입해 현재 `SessionId` 또는 활성(`WTSActive`) 데스크톱 세션 오인 로그오프를 원천 차단했습니다.
2. **전 서비스·네이티브 C++·모듈 카탈로그 방어 일괄 적용 (`FreshHandoverService.cs`, `AccountCredentialPurgeService.cs`, `RemoteAgentService.cs`, `main.cpp`, `modules.manifest.json`, `src/handoverData.ts`)**:
   - `os-privacy-traces` 연관 프로세스에서 `pwsh`/`powershell`을 제거(`ScreenSketch`만 유지)하고, 계정 정화/원격 브라우저 초기화/Restart Manager 잠금 해제(`IsPidProtectedNative` · `case 16` 네이티브 전환) 및 브라우저 공장초기화 `fastCliCommand`의 `/t` 플래그 제거까지 전 경로를 정비해 `v4.77.1`로 동기화했습니다.

### [2026-12-12] v4.77.0 새 사용자 환경 초기화 기능 강화 (사전 준비도 5대 진단 · 타 세션 자동 로그오프 · 금고/VPN/OS 흔적 확장 · 청정도 점수 · 마법사 고도화)
1. **심층 세션/흔적 스캐너 확장 & 사전 준비도 진단 (`FreshHandoverService.cs`, `HandoverModels.cs`, `src/handoverData.ts`)**:
   - `EnumerateForeignWindowsSessions()` 기반 Fast User Switching 타 세션 잠금 탐지(`SessionStateLabel`), New Outlook(`Olk`)/WebView2, 비밀번호 금고·VPN(`app-vaults-vpn`) 및 썸네일·`PSReadLine` 명령 이력·크래시 덤프(`os-privacy-traces`) 탐지를 추가했습니다.
   - `EvaluateHandoverReadinessAsync` 5대 사전 준비도 진단(UAC 권한·타 세션 점유·잠금 프로세스·Default 백업·원격 에이전트 상태)을 구축하고 `HandoverExecutionOptions`에 `LogoffDisconnectedSessions`·`CreateSystemRestorePoint` 옵션을 신설했습니다.
2. **사전 세션 로그오프 · VSS 복원지점 · 청정도 점수 · 마법사 고도화 (`MainViewModel.Handover.cs`, `MainWindow.xaml`, `RemoteAgentService.cs`, `HandoverWorkspace.tsx`, `HandoverAccountWizardModal.tsx`, `HandoverFleetModal.tsx`)**:
   - `DeleteProfileW` 직전 연결 끊김 타 세션 자동 `logoff.exe` 해제, 선택적 네이티브 VSS 복원지점 생성, 0~100점 `CleanlinessScore` 산출/인증서/원격 응답 통합, 빠른 역할 템플릿 4종 및 암호 재확인 검증을 WPF·CLI·원격 에이전트·웹 프리뷰 전반에 반영했습니다.
3. **CI/문서/버전 전수 동기화 (`docs/*`, `README.md`, `node sync-version.js`)**:
   - `PATCH_NOTES.md`, `WorkLog.md`, `CLI_AUTOMATION_GUIDE.md`, `WPF_MVVM_ARCHITECTURE_GUIDE.md`, `REMOTE_COMMANDER_SPEC.md` 등 문서군 및 전 프로젝트 바이너리/워크플로 버전을 `v4.77.0`으로 동기화했습니다.

### [2026-12-11] v4.76.8 심층 자아성찰 감사 · WPF/커맨더/테마/비동기 결함 수정 및 문서·버전 전수 정합성 정렬
1. **WPF 명령·컨버터·비동기 예외 안전성 교정 (`MainViewModel*.cs`, `CommanderViewModel.cs`, `ValueConverters.cs`)**:
   - `IsRiskConfirmAcknowledged`, `IsDefaultProfileRiskAcknowledged`, `IsHandoverRiskAcknowledged`, `IsFleetRiskAcknowledged` 세터에 `CommandManager.InvalidateRequerySuggested()`를 추가해 확인 체크박스 조작 즉시 실행 버튼의 `CanExecute`가 갱신되도록 수정했습니다.
   - `CategoryToActive*` 컨버터 `IsCategoryMatch`의 `"All"` 문자열 미인식 결함(전체 모듈 탭 활성 하이라이트 누락)을 수정하고, `SpecialSubCategoryToActive*`·`HandoverFilterActive*`의 하드코딩 다크 색상을 동적 테마 리소스로 전환해 `ApplyTheme` 호출 시 White/Beige 테마가 즉시 재평가되도록 개선했습니다.
   - `MainViewModel.Diagnostics.cs`의 `async void` 2종(`CheckScheduleStatus`, `OpenCredentialPurgeModal`)에 `try/catch`를 적용하고 `CommanderViewModel.cs` 단일 노드 명령 8종에 `!IsExecutingBatch && param is RemoteNodeItem` 가드를 보강했습니다.
2. **테마 대비·체크박스 줄바꿈·51개 모듈 표기 정렬 (`MainWindow.xaml`, `CommanderMainWindow.xaml`, `index.tsx`, `installer.iss`)**:
   - 두 WPF 창 모달의 장문 `CheckBox` 레이블에 `<TextBlock TextWrapping="Wrap" />`를 적용하고, `MainWindow.xaml`·`index.tsx`·`docs/LICENSE_EN.md`·`docs/HARDWARE_SPEC_VERIFICATION_RULES.md`의 구 `50개`/`11개`/`4개` 모듈 표기를 `51개`(`39개 표준` + `12개 특수 기능`, 브라우저 공장 초기화 `5`)로 일치시켰으며 White/Beige 웹 테마 배지·서브탭 대비를 개선했습니다.
3. **CI 워크플로 & `docs/` 전 문서군 v4.76.8 전수 동기화 (`sync-version.js`, `.github/workflows/*.yml`, `docs/*`)**:
   - `sync-version.js`에 `.github/workflows/*.yml` `version_tag` 자동 동기화 단계를 추가하고, `docs/` 21종 문서와 `README.md`를 `v4.76.8` 기준으로 일괄 업데이트했습니다.

### [2026-12-11] v4.76.7 고위험·파괴적 작업 통합 경고 모달 및 명시적 위험 확인 게이트 전면 도입
1. **WPF 메인 앱 통합 고위험 확인 모달 & 체크박스 게이트 (`MainViewModel*.cs`, `MainWindow.xaml`)**:
   - `IsRiskConfirmModalOpen`(`Panel.ZIndex="1600"`)을 신설해 `Risky`/`Deep`/`Special` 포함 최적화(`RequestOptimizeWithWarningAsync`), 계정·자격증명 정화(`RequestPurgeAccountsWithWarning`), Default 프로필 원본 복원(`RequestRestoreDefaultProfileWithWarning`) 실행 전 영향 범위·세이프포인트 한계를 고지하고 `IsRiskConfirmAcknowledged` 체크 시에만 실행을 허용하도록 개선했습니다.
   - Default 프로필 동기화 경고 모달(`IsDefaultProfileRiskAcknowledged`) 및 클린 인수인계 확인 모달(`NeedsHandoverRiskAck` · `IsHandoverRiskAcknowledged`)에도 명시적 위험 인지 체크박스를 추가했습니다.
2. **Central Commander 원격 플릿 위험 제어 게이트 (`CommanderViewModel.cs`, `CommanderMainWindow.xaml`)**:
   - `IsFleetRiskConfirmOpen`(`Panel.ZIndex="200"`)을 구축해 일괄/단일 노드 고위험 원격 명령(FreshHandover 실소거, ZeroTrace/Deep 프리셋 배포, Reboot, Shutdown, ZeroTraceReset, AccountPurge, ProfileSync/Restore, BrowserFactoryReset) 전송 전 대상 노드·파급 내역 고지 및 `IsFleetRiskAcknowledged` 체크박스를 의무화했습니다.
3. **웹 대시보드·워크스페이스·플릿 모달 경고 UX 동기화 (`index.tsx`, `HandoverWorkspace.tsx`, `HandoverFleetModal.tsx`)**:
   - `riskConfirmModal`/`riskConfirmAck`(`z-[1350]`), `defaultProfileRiskAck`, `HandoverWorkspace` `riskAck`, `HandoverFleetModal` `fleetRiskAck`(Dry-Run 제외 실소거 시) 확인 게이트를 웹 UI 전반에 반영하고 `v4.76.7` 문서·버전을 동기화했습니다.

### [2026-12-10] v4.76.6 특수 기능 전수 개선·보안 하드닝 · 51개 모듈(Brave 공장초기화 추가) & 결과 리포터 연동
1. **계정 정화·브라우저 공장초기화·Default 프로필 복제/롤백 전면 보강 (`modules.manifest.json`, `RemoteAgentService.cs`, `RemoteCommanderManager.cs`, `MainViewModel*.cs`, `MainWindow.xaml`, `CommanderViewModel.cs`, `CommanderMainWindow.xaml`, `index.tsx`)**:
   - `seq 40~45` 계정 정화 모듈의 깨진 `fastCliCommand`를 정리하고 한글/영문 `cmdkey` regex·프로세스 선종료·Chromium 다중 프로필 지원으로 교정했으며, `spc-brave-factory-reset`(`seq 51`)을 추가해 51개 정선 모듈 체제로 확장했습니다.
   - `spc-sync-default-user-profile` 및 원격 `ProfileSync`/`ProfileRestore`에 `LocalSystem`/`S-1-5-18` 가드, `%SystemDrive%` 동적 경로, `reg save &&` 체인, 최소 권한 SID ACL(`*S-1-5-18`, `*S-1-5-32-544`, `*S-1-5-32-545`) 및 백업 기반 원본 롤백(`HasDefaultProfileBackup` · `/api/v1/batch/profile-restore` · Challenge-Response 보호)을 구현했습니다.
2. **계정 정화 스캐너 확장 & 특수 기능 통합 결과 리포터 연동 (`AccountCredentialPurgeService.cs`, `ResultsReporterService.cs`, `src/reporterData.ts`, `index.tsx`)**:
   - Steam 레지스트리 동적 경로, `net use` 네트워크 공유 카운트, New Teams(`MSTeams_*`)·Slack, Epic `webcache*`, 개발·AI CLI(`.kube`, `.npmrc`, `.docker/config.json`, `.azure`, `.claude`, `.codex`, `.gemini`, `Cursor`/`Windsurf` `state.vscdb`)를 정화 대상으로 추가하고, 계정 정화·프로필 동기화/롤백·원격 특수 기능 실행 결과를 `ResultsReporterService` 및 웹 리포터에 자동 기록했습니다.
3. **문서 및 버전 일괄 동기화**:
   - `docs/*`, `README.md`, `LICENSE_KO/EN.txt`, `installer.iss`, `.github/workflows/*.yml`, `node sync-version.js`를 통해 전 프로젝트를 `v4.76.6`으로 동기화했습니다.

### [2026-12-10] v4.76.5 `보안 · 관제 · 도구` 및 관련 모달 불필요·중복 UI 정리
1. **웹 · WPF 사이드바 도구 및 중복 버튼 통합 (`index.tsx`, `MainWindow.xaml`)**:
   - 상단 헤더 및 `실행 결과 리포터`와 기능이 중복되던 `고속 유지보수`·`효율 텔레메트리 분석` 사이드바 항목·모달(`showTelemetryModal`)과 모듈 헤더 중복 버튼(`결과 리포터`·`계정 로그아웃`)을 제거했습니다.
2. **시뮬레이션 더미 · 사문화 코드 · 중복 카드 정리 (`index.tsx`, `CommanderSecurityStrip.tsx`, `MainWindow.xaml`, `MainViewModel*.cs`)**:
   - 사문화된 `showCommanderConflictModal`, 상단 관제 공존 배너, 중복 TLS/채널/GitHub 안내 카드, `원격 알람/모달 수신 테스트`, `SimulateCommanderConfirmationCommand`/`handleSimulateCommanderConfirmation`, `스펙 변경 시뮬레이션` 더미 버튼을 제거해 실기능 위주로 슬림화했습니다.
3. **문서 및 버전 일괄 동기화**:
   - `docs/*`, `README.md`, `.github/workflows/*.yml`, `node sync-version.js`를 통해 전 프로젝트를 `v4.76.5`로 동기화했습니다.

### [2026-12-10] v4.76.4 사용자 확인 후 셀프 업데이트 구조 고도화 · 스레드/작업 보호 · 인스톨러 핸드오프 정비
1. **사용자 확인 기반 셀프 업데이트 파이프라인 완비 (`GitHubUpdateService.cs`, `MainViewModel*.cs`, `MainWindow.xaml`, `index.tsx`)**:
   - 릴리스 `.exe` 자산 게이트(`HasInstallerAsset`), UTF-8 BOM 사이드카 정리, `update_preferences.json`/`localStorage` 영구 설정(시작 시 자동 확인, 완료 후 자동 재실행, 버전 건너뛰기), 세션 보류(`나중에`), 사이드바 `NEW` 배지 및 2단계 확인 패널(버전 전환/파일/SHA-256 출처 요약)을 WPF·웹 양쪽에 동기화했습니다.
   - `CheckForUpdatesAsync`/`DownloadAndApplyUpdateAsync` UI 스레드 마샬링, `IsBusy`/`IsHandoverBusy` 활성 작업 보호, UAC 거부(`1223`) 복구, `installer.iss` `ShouldShowPostInstallLaunch()` 중복 실행 방지 및 `--post-update` 로그 추적을 적용했습니다.
2. **문서 및 버전 일괄 동기화**:
   - `docs/*`, `README.md`, `.github/workflows/*.yml`, `node sync-version.js`를 통해 전 프로젝트를 `v4.76.4`로 동기화했습니다.

### [2026-12-10] v4.76.3 `CS1061`/`CS4008` 컴파일 오류 수정 & 전수 `await`/DTO 정합성 검증
1. **`CommandResponseDto.FreedBytes` 추가 및 `FirewallService.RemoveRemotePortsFirewallRulesAsync` 비동기 `Task` 반환 교정**:
   - `Models/RemoteCommanderModels.cs`의 `CommandResponseDto`에 `FreedBytes` 속성을 추가하고 `Services/RemoteAgentService.cs`의 드라이런·실소거 응답에 실제 바이트를 채워 `CommanderViewModel.cs` `CS1061` 오류를 해결했습니다.
   - `Services/FirewallService.cs`의 `RemoveRemotePortsFirewallRulesAsync`를 `void`에서 `Task` 반환(`Task.Run`)으로 변경해 `FreshHandoverService.cs` `CS4008` 오류를 수정하고, 45개 전체 `.cs` 파일의 `await`/DTO 참조를 전수 검증했습니다.
2. **문서 및 버전 일괄 동기화**:
   - `docs/*`, `README.md`, `.github/workflows/*.yml`, `node sync-version.js`를 통해 전 프로젝트를 `v4.76.3`으로 동기화했습니다.

### [2026-12-10] v4.76.2 `CommanderViewModel` `CS0246` 컴파일 오류 수정 & 전수 `using` 감사
1. **`ViewModels/CommanderViewModel.cs` `CS0246` 오류 수정 및 45개 `.cs` 파일 전수 감사**:
   - `IReadOnlyList<RemoteNodeItem>` 및 `List<ExecutionReportItemEntry>` 사용 시 `using System.Collections.Generic;` 누락으로 발생하던 `dotnet publish` `CS0246` 오류를 해결하고, 전체 45개 C# 소스 파일의 `using` 지시문 정합성을 전수 점검했습니다.
2. **문서 및 버전 일괄 동기화**:
   - `docs/*`, `README.md`, `.github/workflows/*.yml`, `node sync-version.js`를 통해 전 프로젝트를 `v4.76.2`로 동기화했습니다.

### [2026-12-09] v4.76.1 심층 자아성찰 감사 · 리포터/모달/헤드리스 오류 수정 · 문서 및 버전 전수 동기화
1. **React · WPF 통합 리포터 및 모달 결함 수정 (`HandoverFleetModal.tsx`, `ResultsReporterModal.tsx`, `index.tsx`, `ReporterModels.cs`, `MainViewModel.Reporter.cs`, `MainWindow.xaml`)**:
   - `HandoverFleetModal.tsx`의 `useMemo`를 조건부 반환 상단으로 이동해 Hook 호출 순서 일관성을 확보하고, `ResultsReporterModal.tsx`의 실패 전용 배지·라이트 테마 대비·선택 리셋 가드·재부팅/권고 안내 렌더링을 보완했습니다.
   - `index.tsx` 최적화 클로저 스냅샷 고정 및 `showTelemetryModal`의 정적 수치를 실제 `executionReports` 기반 실시간 통계·차트로 전환했으며, `ReporterModels.cs`/`reporterData.ts` 복합 상태 판별 우선순위와 WPF 필터 동기화·XAML 동적 배지를 교정했습니다.
2. **무인 CLI · 예약 실행 결과 리포터 자동 기록 & 전 문서/버전 동기화 (`FreshHandoverService.cs`, `AutoSchedulerService.cs`, `docs/*`, `.github/workflows/*`)**:
   - `--handover-auto`/`--zero-trace` 및 `--schedule-run` 헤드리스 실행 결과를 `ResultsReporterService`에 영구 기록하도록 연동하고, `docs/` 21종 문서·`README.md`·워크플로 태그를 `v4.76.1`로 일괄 현행화했습니다.

### [2026-12-09] v4.76.0 통합 실행 결과 리포터 (Results Reporter) 구축
1. **WPF · Web 통합 결과 리포터 아키텍처 구현 (`ReporterModels.cs`, `ResultsReporterService.cs`, `MainViewModel.Reporter.cs`, `reporterData.ts`, `ResultsReporterModal.tsx`)**:
   - 클린 인수인계, 모듈 최적화, 고속 유지보수, LAN 원격 일괄 실행 결과를 영구 이력(`execution_reports_history.json` / `localStorage`)으로 통합 기록하고, 사전 점검 스냅샷 생성·상태/유형 필터·검색·SHA-256 검증 다이제스트 조회 UI를 추가했습니다.
2. **4종 오프라인 감사 리포트 내보내기 (`MainWindow.xaml`, `HandoverWorkspace.tsx`, `HandoverFleetModal.tsx`, `index.tsx`)**:
   - HTML, CSV(UTF-8 BOM + 수식 인젝션 방어), JSON, Markdown 파일 저장 및 Markdown 클립보드 복사를 양 플랫폼에 동기화했습니다.

### [2026-12-09] v4.75.7 프리셋별 제거 항목 재검증 · 보존 옵션 2차 무결성 검증 교정 · 원격 커스텀 타깃 누출 수정
1. **Wi-Fi·Startup 보존 모드 2차 검증 오탐 및 원격 커스텀 타깃 누출 수정 (`FreshHandoverService.cs`, `MainViewModel.Handover.cs`)**:
   - `IncludeWlanReset = false` 시 남은 WLAN 프로파일 및 `SkipAutostartWipe = true` 시 남은 Startup/Run 항목으로 인해 2차 검증이 실패(`IsCleanHandoverVerified = false`)로 판정되던 문제를 수정했습니다.
   - `ApplyRemoteCustomTargets`가 `CustomTargetArtifactIds` 지정 시에도 도메인 전체 항목을 함께 선택하던 문제를 `idSet.Count == 0` 가드로 교정하고, `TeardownBenchRemoteAgentAsync`에서 방화벽 제거 비동기 대기를 보장했습니다.
2. **개발·AI·원격접속 타깃 보강 및 `DevCredentialFocus` 옵션 정합화 (`FreshHandoverService.cs`, `handoverData.ts`)**:
   - `DevCredentialFocus`의 `SkipAutostartWipe = true` 기본값 동기화와 함께 FileZilla/Termius, Windsurf/`.codex`/`.gemini`, `.terraform.d` 자격증명 탐지 경로를 추가했습니다.

### [2026-12-09] v4.75.6 상황별 8종 프리셋 정밀 점검·전용 타깃 분리·원격툴/AI 토큰 스캐너 확장·후처리 차별화
1. **8종 프리셋 전면 차별화 & 8대 안전/후처리 실행 옵션 (`HandoverModels.cs`, `FreshHandoverService.cs`, `handoverData.ts`)**:
   - `RunQuickMaintenance`(휴지통·DNS·Temp 고속 정리) 및 `SkipAutostartWipe`(공용 Startup/Run 보존) 옵션을 추가해 `CorporateTransfer`(사내 Wi-Fi·원격 관제 보존), `SharedClassroomReset`(계정·Wi-Fi·자격증명 볼트·Startup 보존 + Temp/휴지통 리셋), `RepairShopOutbound`(Temp/휴지통·원격 에이전트 철수), `ResaleFactoryClean`(개인폴더+Temp/휴지통+원격 철수)을 중복 없이 분리했습니다.
2. **원격접속 도구·AI/CLI 토큰 스캐너 확장 & Jump Lists 분리 (`FreshHandoverService.cs`, `handoverData.ts`)**:
   - `app-remote-access`(`remote-access-tools`: PuTTY, WinSCP, AnyDesk, TeamViewer, RustDesk, mRemoteNG, Tailscale) 및 `os-jump-lists-mru`(`Recent`, `AutomaticDestinations`, `RunMRU`)를 분리·신설하고, Claude/OpenAI/JetBrains/Ollama/`.kube`/`.npmrc`/`.azure`를 반영해 `DevCredentialFocus`가 디자인·메신저·OS UI 없이 자격증명·원격툴·AI 토큰만 타기팅하도록 보완했습니다.
3. **WPF/Web 모달·단일 노드 원격·CLI 스위치 정합성 수정 (`MainViewModel.Handover.cs`, `RemoteAgentService.cs`, `CommanderViewModel.cs`, `HandoverWorkspace.tsx`, `HandoverFleetModal.tsx`)**:
   - `RemoteCommanderManager`/`RemoteAgentService`에서 Nullable `IncludeWlanReset`, `RunQuickMaintenance`, `SkipAutostartWipe`를 지원하고 `CommanderViewModel.SingleNodeFreshHandoverCommand`가 사용자 정의·상황별 프리셋 전체 옵션을 유지하도록 통합했으며, CLI `--quick-maintenance`/`--skip-autostart` 스위치를 추가했습니다.

### [2026-12-09] v4.75.5 클린 환경 인수인계 8종 상황별 프리셋·안전옵션 연동·사용자 정의 프리셋·원격/CLI 통합
1. **5종 실무 상황별 프리셋 신설 & 대상/안전옵션 동시 전환 (`HandoverModels.cs`, `FreshHandoverService.cs`, `handoverData.ts`, `MainViewModel.Handover.cs`, `index.tsx`)**:
   - 기존 3종에 더해 `CorporateTransfer`(퇴사·부서이동), `SharedClassroomReset`(공용·교육장), `RepairShopOutbound`(수리점 출고), `DevCredentialFocus`(개발·AI·원격 자격), `ResaleFactoryClean`(중고·매각 완전초기화)를 추가해 총 8종 프리셋 카탈로그를 구축하고, 프리셋 전환 시 대상 체크박스와 6대 안전 실행 옵션(`HandoverExecutionOptions`)이 함께 바뀌도록 연동했습니다.
2. **사용자 정의 프리셋 영구 저장 & WPF/웹 UI 동기화 (`HandoverPolicyService.cs`, `MainWindow.xaml`, `HandoverWorkspace.tsx`)**:
   - WPF(`%CommonApplicationData%\WinPurifyPro\handover_custom_presets.json`)와 웹(`localStorage`)에 도메인·항목·프로필·6대 안전 옵션을 함께 저장/재적용/삭제하는 관리 UI를 구현하고, 확인 모달에 `탐색기 안전 재시작` 및 `원격 에이전트 자동 철수` 토글을 직접 노출했습니다.
3. **Central Commander · Web Fleet · Headless CLI 연동 (`RemoteAgentService.cs`, `RemoteCommanderManager.cs`, `CommanderViewModel.cs`, `CommanderMainWindow.xaml`, `HandoverFleetModal.tsx`)**:
   - 원격 일괄/단일 인수인계와 CLI(`--preset=`, `--custom-preset=`, `--corporate-transfer`, `--classroom-reset`, `--repair-outbound`, `--dev-focus`, `--resale-clean` 및 안전옵션 오버라이드)까지 8종/사용자 정의 프리셋을 완전 지원합니다.

### [2026-12-07] v4.75.4 제작자·저작권·소속((주)청운정보시스템)·공식 채널 안내 전수 반영
1. **WPF·웹 UI·라이선스·메타데이터 공식 채널 동기화 (`MainWindow.xaml`, `CommanderMainWindow.xaml`, `index.tsx`, `LICENSE_*.txt`, `WinPurifyPro.csproj`, `version.rc`, `installer.iss`, `README.md`, `docs/*`)**:
   - 개발자(`AhBiYout`), 저작권(`AhBiYout`), GitHub 저장소(`https://github.com/AhBiYout-all`), 공식 구글 블로그(`https://ahbiyoutvibe.blogspot.com/`), 소속(`https://www.cisnet.co.kr`), 소속회사(`(주)청운정보시스템`) 정보를 데스크톱 사이드바·푸터·웹 헤더/업데이트·라이선스 카드·EULA 문서 및 빌드/설치 메타데이터에 일괄 반영했습니다.

### [2026-12-07] v4.75.3 `GitHubUpdateService` 사이드카 해시 조회 인수 CS1503 수정
1. **`Services/GitHubUpdateService.cs` 인수 전달 정정**:
   - `DownloadAndApplySelfUpdateAsync` 내부의 `TryFetchSha256FromSidecarAsync` 폴백 호출 시 `expectedAsset`(`Path.GetFileName(initialUri.AbsolutePath)`)과 `cancellationToken`을 정확한 매개변수 순서로 전달해 `dotnet publish` `CS1503` 컴파일 오류를 해소했습니다.

### [2026-12-07] v4.75.2 CI `npm ci` Lockfile 정합성 복구 & PowerShell 종료 코드 게이트 강화
1. **`package-lock.json` 의존성 트리 재동기화 & `sync-version.js` 보강**:
   - `package.json`의 `recharts` 및 하위 전이 패키지와 불일치하던 `package-lock.json`을 재생성하고, `sync-version.js`가 `package-lock.json`의 루트/`packages[""]` 버전을 함께 동기화하도록 수정해 `npm ci --no-audit --no-fund` 실패(`EUSAGE`)를 해결했습니다.
2. **GitHub Actions CI 검증 게이트 엄격화 (`.github/workflows/build-and-release.yml`, `.github/workflows/release.yml`)**:
   - `Install Node Dependencies & Verify XAML / Web Build` 단계에 `shell: pwsh`, `$ErrorActionPreference = 'Stop'`, 명령별 `$LASTEXITCODE` 검사를 추가해 `npm ci` 실패 후 후속 `esbuild` 빌드가 이어지지 않고 즉시 오류를 보고하도록 개선했습니다.

### [2026-12-07] v4.75.1 자아성찰 심층 감사 & 컴파일·네이티브·보안·UI·CI 전수 오류 수정
1. **C# 컴파일 오류 수정 및 서비스 보안·리소스 하드닝 (`Services/*`)**:
   - `RemoteCommanderManager.CreateSignedGetRequest` 누락 본문 구현, `RemoteTlsServer` `O(n)` 헤더 탐색·`400/413` 처리·응답 헤더 제어문자 차단, `RemoteAuthValidator` 서명 검증 후 Nonce 캐시 기록, `ClusterSecurityVault` Fail-closed DPAPI·PIN 상한·잠금 보호, `GitHubUpdateService` 파일명 일치 SHA256SUMS 파싱, `AutoSchedulerService`/`RemoteAgentService` 입력 화이트리스트·클램핑, `SingleInstanceService` `Process` 핸들 전수 해제 및 `titleKeyword` 분기 보강.
2. **Native C++ 코어·XAML·빌드/CI 파이프라인 결함 수정 (`main.cpp`, `MainWindow.xaml`, `sync-version.js`, `build.*`, `.github/workflows/*.yml`)**:
   - `CreateNativeRestorePoint` `END_SYSTEM_CHANGE (101)` 커밋 추가, `PurifyApplicationSessionTokens` `& exit /b 0` 보강, `CalculateCpuLoadNative` `std::mutex` 스레드 안전화, `MainWindow.xaml` `DynamicResource` 테마 바인딩 전환, `build.bat`/`sync-version.js` 동적 버전 파싱 보존 및 `modules.manifest.json` 복사, GitHub Actions 중복 릴리스 트리거 제거 및 `validate:xaml`/`npm run build` 검증 게이트 추가.
3. **Web/Dev-Server 50개 모듈 동기화 & `/docs/` 전수 업데이트 (`dev-server.js`, `index.tsx`, `HandoverFleetModal.tsx`, `docs/*`)**:
   - `dev-server.js` `modules.manifest.json` 동적 로딩, `index.tsx` `resumeScan` 텔레메트리 및 `RamTrim`/`Working Set` 잔여 문구 정리, 미사용 헬퍼 제거 및 전 문서 `v4.75.1` 동기화.

### [2026-12-07] v4.75.0 객관적 아키텍처 비판·구조 슬림화 · 50개 정선 모듈 & Zero-Trust Opt-In 전환
1. **중복 플랫폼 제거 & 단일 바이너리 통합 (`WinPurifyPro.csproj`, `App.xaml.cs`, `build.bat`, `build.ps1`, `.github/workflows/*.yml`)**:
   - `WinPurifyCommander.csproj`, Electron(`electron-*.js`, `preload.js`, `remote-center.html`), PWA(`manifest.json`, `sw.js`)를 삭제하고 `WinPurifyPro.exe` (`--commander`, `--service`) 단일 바이너리 체계로 통합.
2. **위약 트윅 정비 & 50개 정선 모듈 재편 (`modules.manifest.json`, `main.cpp`, `Services/NativeEngineService.cs`, `MainViewModel.Optimization.cs`, `index.tsx`, `src/modulesData.ts`)**:
   - Standby List/RAM 압축/`SetKernelGameBoost`/레지스트리 위약 모듈 등 94종을 제거해 50개 정선 모듈로 슬림화하고, `ExecuteQuickMaintenance`(휴지통·DNS·Temp) 및 `Performance`(작업실·성능) 프리셋으로 대체.
3. **클린 인수인계 안전 가드 & Zero-Trust Opt-In 보안 (`FreshHandoverService.cs`, `RemoteAgentService.cs`, `GitHubUpdateService.cs`, `installer.iss`)**:
   - OneDrive KFM 리디렉션·NTFS ReparsePoint·OEM 자동실행 화이트리스트 보호, `RestartExplorerSafely`, `TeardownBenchRemoteAgent` 추가, 평문 9870 제거 및 `openremoteport` 기본 `unchecked` Opt-In, Fail-closed SHA-256 업데이터 및 `/docs/` 전수 동기화.

### [2026-12-06] v4.74.2 새 사용자 클린 환경 인수인계 화면 글자 짤림 정리 & UI/레이아웃 개선
1. **클린 환경 인수인계 헤더/패널 레이아웃 개편 (`MainWindow.xaml`, `HandoverWorkspace.tsx`)**:
   - 상단 요약 카드 2단 분리(제목·상태/테마 컨트롤 + 탐지 수치/실행 버튼), 우측 세션 패널 헤더 2단 분리(`OS 환경`·`개인폴더` 필터 탭 짤림 복원), 검색창 플레이스홀더 추가 및 목록 `TextTrimming="CharacterEllipsis"` 적용.
2. **사이드바·하단 툴바 가독성·아이콘 보정 (`MainWindow.xaml`, `MainViewModel.cs`)**:
   - 사이드바 폭 `282px` 확장 및 `AppHeaderSubtitle` 축약, `🩺`/`🧹` 깨짐·잘림 글리프를 `✅`/`🗑️ 지우기`/`⚡`로 교체, 하단 상태 표시줄 말줄임 처리.

### [2026-12-04] v4.74.1 C# 컴파일 오류(`CS0165`) 및 null 경고(`CS8601`) 수정
1. **`Services/FreshHandoverService.cs`**: `BuildDryRunReport`에서 `||` 단락 평가 시 `out policyReason` 미할당으로 발생하던 `CS0165` 컴파일 오류 수정(`string policyReason = string.Empty;` 사전 초기화).
2. **`Services/RemoteCommanderManager.cs`**: `SendSingleNodeCommandAsync`의 `CommandType = safeCmd` 치환으로 `CS8601` 경고 제거.

### [2026-12-04] v4.74.0 새 사용자 클린 환경 인수인계 4대 영역 고도화 (WPF + Electron/React 동시 동기화)
1. **OS 환경/자동실행/활동기록 초기화 (`OsEnvironment`) & 네트워크/Wi-Fi 심층 소거 (`FreshHandoverService.cs`, `electron-ipc-shared.js`, `handoverData.ts`)**:
   - `os-environment-reset`(HKCU Run/RunOnce, Taskband, CloudStore, Explorer TypedPaths/WordWheelQuery, ConnectedDevicesPlatform, wpndatabase.db, Clipboard) 및 `os-network-wifi-profiles`(.rdp/.pbk/`netsh wlan`) 추가와 원격 안전용 `IncludeWlanReset` 토글 도입.
2. **현재 계정 보존 · 3단계 새 사용자 계정 안전 전환 마법사 (`MainViewModel.Handover.cs`, `MainWindow.xaml`, `HandoverAccountWizardModal.tsx`)**:
   - 엄격한 계정명 화이트리스트 및 무셸 `net.exe` 실행 + `S-1-5-32-544` SID 조회로 표준/관리자 로컬 계정 생성(`logoff.exe` 전환 옵션), 비밀번호 비저장·비로깅·즉시 메모리 소거 적용.
3. **사전 드라이런 미리보기 + 세이프포인트 게이트 & SHA-256 감사 리포트 (`HandoverPolicyService.cs`, `RemoteAgentService.cs`, `HandoverWorkspace.tsx`, `HandoverFleetModal.tsx`, `index.tsx`)**:
   - 삭제 전 `BuildDryRunReport`/`dry-run-handover` 시뮬레이션 모달, `VerificationDigest` SHA-256 인증서 내장, 원격 `DryRunOnly` 모드 및 Fleet CSV/HTML 일괄 리포트 내보내기 구현.

### [2026-12-03] v4.73.2 3차 자아성찰 심층 감사 · 트레이 종료 가드·셀프 업데이트 안정화·포터블 서비스 격리 & `/docs/` 전수 갱신
1. **셀프 업데이트 종료·무결성·취소 엣지 케이스 수정 (`SystemTrayService.cs`, `GitHubUpdateService.cs`, `installer.iss`, `electron-ipc-shared.js`, `index.tsx`)**:
   - `SystemTrayService.Dispose()` 시 `_isDisposed = true` 및 `CloseToTray = false` 설정으로 셀프 업데이트 직전 `CloseToTray`가 `Application.Current.Shutdown(0)`을 가로채던 문제를 해결.
   - `index.tsx` `hasInstallerAsset` 체크로 `.exe` 자산 누락 릴리스 오동작을 차단하고, Electron `downloadWithValidatedRedirects` `settled`/리스너 정리 + `windowsVerbatimArguments` `/DIR` 인용 + `installer.iss` `Sleep(1500)` 보강.
2. **포터블 모드 Windows 서비스 오등록 차단 (`WindowsServiceHost.cs`)**: `EnsureServiceRegisteredAsync`에 `AppEnvironment.IsInstalled` 가드 및 `Environment.SystemDirectory\sc.exe` 명시 경로 적용.
3. **`/docs/` 전수 21종 문서 `v4.73.2` 최신화**: 아키텍처, 보안 감사, CLI/무인설치/서비스, 네이티브/커맨더, 블로그 홍보 문서 일괄 동기화.

### [2026-12-02] v4.73.1 `MainViewModel.Diagnostics.cs` `CS0246` 컴파일 오류 수정 & `GitHubUpdateService` 트레이 의존성 분리
1. **`using System.Collections.Generic;` 복구**: `_credentialPurgeSnapshot` (`Dictionary<string, bool>`) 컴파일 오류(`CS0246`) 해결.
2. **`WinPurifyCommander.csproj` 빌드 보호**: `GitHubUpdateService.DownloadAndApplySelfUpdateAsync`에서 `SystemTrayService` 직접 참조를 `onBeforeShutdown` 콜백으로 분리해 다중 타깃 컴파일 안전성 확보.

### [2026-12-02] v4.73.0 사용자 확인 기반 셀프 업데이트 아키텍처 구축 · PE/SHA-256 무결성 검증 · 자동 재실행
1. **사용자 확인 우선 셀프 업데이트 UX (`MainViewModel`, `MainWindow.xaml`, `index.tsx`)**: 패키지 용량/SHA-256 다이제스트/실행 모드를 표시하고, `업데이트 완료 후 앱 자동 재실행` 옵션과 명시적 확인 단계 및 진행 중 다운로드 취소(`CancellationTokenSource`/`AbortController`)를 제공.
2. **WPF & Electron 무결성 검증·스트리밍 업데이터 (`GitHubUpdateService.cs`, `electron-ipc-shared.js`, `preload.js`)**: GitHub 공식 HTTPS 도메인 리다이렉트 홉 전수 검증, 10분 스트리밍 다운로드, `>= 512 KB` + `MZ` PE 헤더 + SHA-256 대조 후 설치 환경 무소음 교체(`/SELFUPDATE=1 /AUTORUN=1`) 및 깨끗한 앱 종료 처리.
3. **Inno Setup 핸드오프 & 완료 알림 (`installer.iss`, `AppEnvironment.cs`, `MainViewModel.Diagnostics.cs`)**: `/SELFUPDATE=1` 대기 및 `--post-update` 자동 재실행 플래그 감지로 업데이트 완료 트레이/로그 알림 제공.

### [2026-12-02] v4.72.4 설치 후 실행 오류(`ShellExecuteEx 실패; 코드 2`) 근본 수정 · CI/인스톨러 검증 강화
1. **`ViewModels/CommanderViewModel.cs` `CS0103` 컴파일 오류 수정**: `AddCommanderLog` 내 누락된 `entry` 선언을 복구하여 `WinPurifyPro.exe` 및 `WinPurifyCommander.exe` 빌드가 정상 생성되도록 교정.
2. **CI 워크플로 & 빌드 스크립트 침묵 실패 차단**: `build-and-release.yml`, `release.yml`, `build.ps1`, `build.bat`에 `$LASTEXITCODE`/종료 코드 검사 및 `WinPurifyPro.exe`·`Setup.exe` 존재 필수 검증 추가.
3. **`installer.iss` 필수 바이너리 가드**: `[Files]`에 `{#AppSourceDir}\{#MyAppExeName}` 명시 항목을 추가해 메인 실행 파일 누락 시 Inno Setup 컴파일 즉시 중단 보장.

### [2026-12-02] v4.72.3 Native C++ MSVC 컴파일 오류(C2065/C4190) 수정 (`main.cpp`)
- `PurgeChromiumProfilesNative`의 `INVALID_FILE_VALUE` 오타를 `INVALID_HANDLE_VALUE`로 교정하고, `std::wstring` 내부 정적 헬퍼 함수들을 `extern "C"` 블록 외부로 이동해 `warning C4190`을 제거했습니다.

### [2026-12-02] v4.72.2 2차 자아성찰 심층 감사 · Native C++ 다중 프로필/타임아웃 격리 · 전원/Safepoint 폴백 · ViewModel 종료 가드 & `/docs/` 갱신
1. **Native C++ 코어 타임아웃/다중 프로필/동적 드라이브 정합성 보강 (`main.cpp`)**:
   - `ExecuteProcessSilent`에서 `WAIT_TIMEOUT` 시 `TerminateProcess`로 고아 프로세스를 즉시 정리하고 `false` 반환하도록 교정.
   - `PurifyApplicationSessionTokens` Chrome/Edge가 `Default` 외 `Profile *`, `Guest Profile`, `Local State`까지 Win32 API로 전수 소거하도록 `PurgeChromiumProfilesNative` 도입(정션 차단 가드 포함).
   - NPKI/GPKI, Steam(`CSIDL_PROGRAM_FILESX86`), `QuerySystemFleetHealthNative` 디스크 조회의 하드코딩 `C:\`를 동적 `GetDynamicSystemDriveW()`로 전환.
2. **전원 제어 4-Tier, Safepoint, 원격 에이전트 & Electron IPC 하드닝 (`SystemPowerService.cs`, `LiveSafepointService.cs`, `RemoteAgentService.cs`, `electron-ipc-shared.js`, `installer.iss`)**:
   - `SystemPowerService` Tier 3 PowerShell 실패/타임아웃 시 Tier 4 `runas` 폴백이 정상 이어지도록 `ExitCode == 0` 조건 검사 적용.
   - `LiveSafepointService.CreateSnapshot` 65초 타임아웃 시 `.Result` 영구 블록 해소, 동적 `$env:SystemDrive` VSS/복원 지점 활성화, `Id.Substring(0, 8)` 길이 가드 적용.
   - `RemoteAgentService`(`/profile-sync`, `/forensics-wipe`)·`CommanderViewModel.ForensicsTargetDrive` 동적 드라이브 해석, `electron-ipc-shared.js` 공유 `.url` 스코프 가드, `installer.iss` `{sys}\sc.exe` 경로 명시.
3. **WPF ViewModel 종료 시 디스패처 예외 차단 (`MainViewModel*.cs`, `CommanderViewModel.cs`)**:
   - `RunOnUiThread` 통합 헬퍼(`HasShutdownStarted`/`HasShutdownFinished` 가드) 적용 및 `ScanAccountTargetsAsync` 예외/동시 실행 보호 추가.

### [2026-12-02] v4.72.1 전수 자아성찰 심층 감사 · 바로가기 스코프/무셸/모달 스냅샷 수정 & `/docs/` 최신화
1. **클린 인수인계 바로가기 정리 가드 & 셸 검사 정밀화 (`FreshHandoverService.cs`, `electron-ipc-shared.js`)**:
   - `FindLeftoverShortcutPathsAsync`에 `includeGlobalPwaAndUrlSweep` 분리 가드를 적용해 `os-shortcuts-cleanup` 미선택·프로필 단독 제거 시 정상 사용자 바로가기/PWA가 과잉 정리되지 않도록 수정.
   - PowerShell `.lnk` 검사에서 `$delRoots`/깨진 경로 검사 누락 제거, 공백 구분 Chromium 플래그(`(?:=|\s+)`)·`IconLocation` 확인, 동적 `$env:SystemDrive\Users\` 경로 및 빈 Jump List 폴더 오탐 제외 적용.
2. **계정 정화 무셸 전환 & React 모달 스냅샷/상태 보호 (`AccountCredentialPurgeService.cs`, `index.tsx`, `HandoverWorkspace.tsx`, `HandoverFleetModal.tsx`)**:
   - `AccountCredentialPurgeService`의 `cmd.exe /c`를 `ArgumentList` 기반 `RunDirectProcess` 및 순수 .NET 파일/폴더 삭제로 전면 대체.
   - `AccountPurgeModal` 취소 시 스냅샷 복원, `HandoverWorkspace` 확인 모달 취소 스냅샷 원복, `HandoverFleetModal` `wasOpenRef` 초기화 가드 적용.
3. **`/docs/` 및 `README.md` 전면 동기화**:
   - 아키텍처·보안·모듈·네이티브·블로그·운영 문서 전수를 `v4.72.1` 및 최신 기능(전체 해제 기본값, 조건부 상세 툴팁, 다중 브라우저·바로가기 소거, 모달 복원, 무셸 정화) 기준으로 업데이트.

### [2026-12-01] v4.72.0 브라우저 다중 프로필 완전 소거 · 고립 바로가기 일괄 정리 · 전체 모달 기본값 복원
1. **브라우저 다중 프로필·계정 메타데이터(`Local State`/`profiles.ini`) 및 백그라운드 잠금 프로세스 트리 완전 소거**.
2. **`os-shortcuts-cleanup` 고립 바로가기/PWA 정리 및 Win32 `SHChangeNotify` 셸 아이콘 캐시 즉시 갱신**.
3. **WPF 메인·Central Commander·React/Electron 전체 모달 취소 스냅샷 복원 및 `기본값 복원` 지원**.

### [2026-12-01] v4.71.7 ~ v4.71.9 상세 설명 툴팁 조건부 토글 통합 & 인스톨러 Error 740 승격 실행 보강
1. **전역 상세 설명 툴팁(`IsDetailTooltipEnabled` / `showDetailTooltips`, 기본값 `false`) 도입 및 전 카드/게이지/Commander 일원화**.
2. **Inno Setup `postinstall` / `/AUTORUN`에 `Verb: "runas"` + `shellexec` 명시로 UAC Error 740 차단**.

### [2026-11-29] v4.71.4 ~ v4.71.6 Safepoint 행(Hang) 해소 · CI DLL 자동 빌드 · 전체 해제 기본값 · `build_dll.bat` CRLF 수정
1. **`LiveSafepointService` 비동기 파이프 드레인 + 35초 프로세스 트리 타임아웃으로 Safepoint 무한 대기 교착 해소**.
2. **GitHub Actions CI `build_dll.bat` 통합, `build_dll.bat` Exit Code 255 수정 및 `.bat`/`.ps1`/`.iss` CRLF 정규화**.
3. **앱 시작 시 144개 모듈·인수인계·계정정화·원격 노드 기본 선택 전체 해제(`false`) 통일 및 CP949/CLIXML 디코딩·30개 모듈 멱등성 보완**.

### [2026-11-29] v4.71.3 전수 자아성찰 심층 감사 · 인스톨러/XAML/보안/ViewModel 수정 & 문서 최신화
1. **인스톨러·빌드·XAML 안정화 (`installer.iss`, `build.bat`, `CommanderApp.xaml`, `MainWindow.xaml`)**:
   - UAC 매니페스트 충돌(Error 740) 해소를 위해 `[Run]`/`/AUTORUN`을 `shellexec`/`ShellExec`로 전환하고 중복 `sc.exe create` 라인 제거 및 TCP 9874 TLS 방화벽 규칙 추가.
   - `build.bat` Pre-build XAML 훅 오류 전파 교정, `CommanderApp.xaml` 누락 `WindowDropShadow` 복구, UI/EULA/에이전트 모듈 수(`144개`) 일원화.
2. **보안 심층 감사 및 네이티브/서비스 하드닝 (`RemoteAuthValidator`, `RemoteTlsServer`, `RemoteAgentService`, `main.cpp`, `NativeEngineService`, `AccountCredentialPurgeService`, `GitHubUpdateService`, `LiveSafepointService`, `RemoteExecutionAuditService`)**:
   - 본문 없는 Challenge 서명 후보 제거, 필수 `X-WinPurify-Nonce` + 본문 `Nonce`/`Timestamp` 일치 강제, Nonce TTL 360초 확장, 엄격한 루프백 CORS 검증 및 2MB HTTP 상한 적용.
   - `main.cpp` `VerifyCommanderPayloadNative` 64자 `strnlen` OOB 가드, `SendMagicPacketNative` IP/포트 검증, `CreateNativeRestorePoint` PowerShell 문자열 살균 적용.
   - `CredFree` `finally` 보호, GitHub HTTPS 도메인 화이트리스트, `ArgumentList` 무셸 레지스트리 백업/복원 및 `%LocalAppData%\WinPurifyPro` 감사 경로 이전.
3. **ViewModel 비동기 상태 보호 & `/docs/` 현행화 (`MainViewModel*.cs`, `CommanderViewModel.cs`, `docs/*.md`, `README.md`)**:
   - `AddLog` 비동기 디스패처 보완 및 `MainViewModel`/`CommanderViewModel` 전체 비동기 작업에 `try/catch/finally` 보호 적용, `ExecuteSingleNodeAsync` TLS 포트 전달 교정.
   - 전체 문서의 x64 설치 경로(`C:\Program Files\WinPurify Pro`), TCP 9874 TLS, .NET 10, 144모듈 및 보안 점검 내역 최신화.

### [2026-11-28] v4.71.2 게이밍 부스트 모드 오류 수정 & Win32 관리 폴백·UI 프리셋 정합성 강화
1. **게이밍 부스트·RAM 압축 예외 및 UI 잠금 해결 (`MainViewModel.Optimization.cs`, `NativeEngineService.cs`)**:
   - `PurifyEngineCore.dll` 미탑재 시 `ApplyGameBoostAsync()`/`CompressRamAsync()`에서 발생하던 `DllNotFoundException`과 `IsBusy` 영구 잠금을 `try/catch/finally` 및 C#/Win32 시스템 DLL 폴백(`EmptyWorkingSet`, `DnsFlushResolverCache`, `Process.PriorityClass`)으로 해결.
2. **원격 관제·자동 스케줄러·네이티브 엔진 보완 (`RemoteAgentService.cs`, `AutoSchedulerService.cs`, `main.cpp`)**:
   - 원격 `/game-boost`·`/apply-preset`·`/ram-clean` 및 스케줄러 `--trim-ram`이 안전 래퍼(`Try*`)를 사용하도록 일괄 전환하고, `main.cpp` `SetKernelGameBoost(0)` 복원 및 `ExecuteQuickMaintenance(4)` 분기 추가.
3. **React/Electron 게이밍 프로필 수정 (`index.tsx`)**:
   - `handleGamingProfile`의 `m.risk <= 'Deep'` 문자열 비교 버그를 `(m.risk === 'Safe' || m.risk === 'Deep')`로 수정하고 사이드바 `게이밍 부스트 모드` 퀵 실행 버튼 추가.

### [2026-11-27] v4.71.1 전수 자아성찰(Self-Reflection) 및 보안·재부팅 예약·원격 매트릭스·UI 수정
1. **보호 경로 & Junction 차단 & 재부팅 예약 순서 교정 (`FreshHandoverService.cs`, `HandoverPolicyService.cs`, `electron-ipc-shared.js`)**:
   - `ProgramFiles`, `ProgramFiles(x86)`, `CommonApplicationData`, 현재 `UserProfile` 루트 보호를 추가하고 NTFS `ReparsePoint` 재귀 진입을 차단.
   - `PendingFileRenameOperations` 등록 시 잠금 하위 파일을 먼저 예약하고 상위 디렉터리를 후순위 예약하는 상향식(Bottom-Up) 소거로 교정.
   - 부분 예외(`PathPrefix`) 적용 시 `DetectedCount`/`EstimatedBytes` 재계산 및 오류 시 회수 용량 과다 계상 방지.
2. **원격 제어 무셸 전환 & Fleet 검증 매트릭스 수정 (`RemoteAgentService.cs`, `HandoverFleetModal.tsx`, `index.tsx`)**:
   - `/browser-factory-reset`에서 `RunHiddenCmd`를 제거해 직접 프로세스 종료 + 안전 디렉터리 소거로 전환.
   - `HandoverFleetModal`의 `RemainingProfiles`/`RemainingSessions`/`Reclaimed`/`Verified` 파싱 정규식 교정 및 Commander `clusterKey` 전달 누락 수정.
3. **Electron 스캐너 확장 & WPF UI 보완 (`electron-ipc-shared.js`, `ValueConverters.cs`, `MainWindow.xaml`, `MainViewModel.Handover.cs`)**:
   - Slack/Telegram/Zoom/Adobe OOBE/OneDrive/.ssh/NPKI/JumpLists 스캔 및 안전 프로세스 허용 목록 선종료 추가, WPF 필터 활성 버튼 하이라이트 및 예약 건수 표시 반영.

### [2026-11-27] v4.71.0 Clean Handover 4대 기능 고도화 (WPF & React/Electron 통합 구현)
1. **클린 인수인계 완결성 · 잠금 파일 재부팅 예약 · 인증서 발급 (`HandoverPolicyService.cs`, `FreshHandoverService.cs`, `electron-ipc-shared.js`, `HandoverWorkspace.tsx`)**:
   - 잠긴 파일/폴더를 `HKLM\...\Session Manager\PendingFileRenameOperations`에 등록하고, 정화 배너에서 예약 목록 확인·안전 재부팅 실행·HTML/JSON 오프라인 인증서 내보내기 구현.
2. **AI/개발도구 탐지 확장 · 영구 보존 예외(Whitelist) 관리자**:
   - `Cursor`, `VS Code Auth/Copilot`, `GitHub CLI`, `Docker Desktop`, `Postman`, `Figma` 세션을 탐지 대상으로 추가하고 `ArtifactId`/`PathPrefix` 예외 규칙 영구 저장(`handover_exclusions.json` / `handover-exclusions.json`) 구현.
3. **실시간 4단계 진행률 · 필터별 일괄 선택 · 상세/잠금 드로어 UX**:
   - WPF(`IProgress`) 및 Electron(`handover-progress`) 실시간 4단계 진행 바, 필터 범위 `전체 선택/선택 해제` 및 경로·잠금 프로세스 힌트 상세 패널 구축.
4. **LAN 작업실 일괄 인수인계 검증 매트릭스 (`HandoverFleetModal.tsx`, `RemoteAgentService.cs`, `remote-center.html`)**:
   - 다중 PC 대상 일괄 배포 모달과 PC별 검증 상태(`검증 통과`/`재부팅 대기`) 매트릭스 및 `remote-center.html` 프리셋 선택기 구현.

### [2026-11-27] v4.70.1 전수 자아성찰(Self-Reflection) 및 보안·기능·문서 일괄 수정
1. **보안 및 무결성 강화 (`FreshHandoverService.cs`, `electron-ipc-shared.js`, `dev-server.js`)**:
   - Windows 자격증명 삭제를 `cmdkey` 셸 호출에서 Win32 `Advapi32.dll` (`CredEnumerateW`/`CredDeleteW`) 직접 P/Invoke로 전환하고, `reg.exe`/`net.exe`/CIM 정리를 `ArgumentList` 무셸 실행 및 엄격한 SID 정규식 검증으로 강화.
   - `FreshHandoverService` Step 4 2차 검증에서 실제 디스크/자격증명 재스캔을 수행하도록 교정하고 `Process` 핸들 누수 및 부분 실패 상태 보고를 정확히 반영.
   - Electron `execute-handover-purge`에 `os.homedir()`, 드라이브 루트, `SystemRoot`, `userData`, `defaultuser0` 및 심볼릭 링크 차단 가드와 개인 폴더 보존 비우기(`emptyRootPaths`)를 추가하고 `FreshHandover` 원격 명령에 Challenge-Response 핸드셰이크를 강제.
   - `dev-server.js` 정적 경로 경계 확인(`+ path.sep`), 도트파일/소스 차단, 1MB 페이로드 상한 및 `cross-site` 차단 적용.
2. **WPF / Electron / Commander UI 연동 교정 (`MainWindow.xaml`, `MainViewModel.Handover.cs`, `RemoteAgentService.cs`, `index.tsx`, `remote-center.html`)**:
   - 사이드바 워크스페이스/카테고리 활성 하이라이트 충돌 해결, 보호 프로필/항목 체크박스 비활성화 바인딩, `FreshHandover` DTO(`presetName`/`preset`) 일관화 및 `remote-center.html` 일괄 초기화 버튼 추가.
3. **`/docs/` 문서 현행화 & 검증 기록 (`walkthrough.md`)**:
   - `README.md`, `SECURITY_AUDIT_REPORT.md`, `WPF_MVVM_ARCHITECTURE_GUIDE.md`, `REMOTE_COMMANDER_SPEC.md`, `CLI_AUTOMATION_GUIDE.md`, `WINDOWS_SERVICE_GUIDE.md`, `UNATTENDED_INSTALLATION_GUIDE.md`, `MODULES_PRECISION_DIAGNOSTICS_REPORT.md`를 `v4.70.1` 기준으로 전면 동기화.

### [2026-11-22] v4.70.0 Clean Handover & Fresh Environment Suite 전면 개편
1. **앱 정체성 재확립**: 실행 즉시 이전 사용자 프로필(`ProfileList` SID + 고립 폴더), 다중 브라우저 프로필, 앱/메신저 세션, OS 자격 증명을 비파괴 자동 탐지하여 새 사용자에게 깨끗한 PC 환경을 제공하는 워크스페이스를 기본 화면으로 구축.

### [2026-11-15 ~ 11-22] v4.69.0 ~ v4.69.2 TLS 9874 · DPAPI 금고 · JSON 단일 카탈로그 · XAML 검증 정비
1. ECDSA P-256 TLS(9874) + TOFU 피닝 + DPAPI/`safeStorage` 키 금고 + 6자리 PIN 페어링 + `modules.manifest.json` 단일화 + `validate-xaml.ps1` 보간 구문(`${var}`) 교정.

### [2026-11-01] v4.62.0 Central Commander & WinPurify Pro 한 PC 동시 실행(Coexistence) 전면 지원
1. **사용자 요청 사항 완벽 반영**: "커맨더와 WinPurifyPro가 한 pc에서 동시에 실행 되게 하고 싶다."
2. **동시 실행 아키텍처 구축**:
   - 상호 차단 로직 전면 해제: Central Commander와 WinPurify Pro 메인 앱이 한 머신에서 나란히 동시 실행 가능.
   - 독립 뮤텍스 분리: `AppMutexName`, `CommanderMutexName` 각자 자기 자신의 중복만 방지.
   - 소켓 포트 충돌 방지: UDP Discovery에 `SO_REUSEADDR` 적용, TCP 에이전트 포트 이미 가동 시 공유 채널 자동 전환.
   - `LaunchCommanderProcess`: 메인 앱 종료 없이 Central Commander 프로세스를 동시 기동.
   - 웹 UI: 동시 실행 상태 뱃지 `[중앙 관제 (동시 실행 중)]`, 상단 동시 실행 안내 배너 및 검사/최적화 병행 지원.
3. **버전 자동 동기화 및 패치노트 기록**:
   - `v4.62.0` 패치노트 작성 및 `node sync-version.js`로 전체 파일 동기화 완료.

### [2026-11-01] v4.61.0 Central Commander 구동 시 WinPurify Pro 상호 배타적 단일 인스턴스 보호 시스템 도입
1. **사용자 요청 사항 완벽 반영**: "커멘더가 실행되고 있을때 WinPurify Pro는 실행 안됨"
2. **상호 배타적 단일 인스턴스 보호 시스템 구축 (`SingleInstanceService.cs`)**:
   - Central Commander(중앙 관제 콘솔)가 실행 중인 상태에서 WinPurify Pro 기동 시, 포트(TCP 9870/UDP 9871), 서비스 및 C++ 커널 가속 엔진 충돌 방지 안내 팝업을 표시하고 안전하게 종료(`Shutdown`).
   - 이미 켜져 있는 Central Commander 윈도우를 자동 감지하여 포그라운드 최상위로 활성화(`SetForegroundWindow`).
   - 글로벌 뮤텍스 분리: `Global\WinPurifyPro_App_Mutex_Global_6904B914` 및 `Global\WinPurifyPro_Commander_Mutex_Global_6904B914`.
   - `Inno Setup` 설치 프로그램(`installer.iss`)의 `AppMutex`에 두 뮤텍스를 동시 등록하여 설치/업데이트 중 프로세스 실행 상태 감지 보강.
   - 웹 UI(`index.tsx`)에 상호 배타성 알림 배너, 헤더 펄스 뱃지 및 충돌 감지 대화상자 탑재.
3. **버전 자동 동기화 및 패치노트 기록**:
   - `docs/PATCH_NOTES.md` 및 `DOC/PATCH_NOTES.md`에 v4.61.0 작성 및 `node sync-version.js`를 통해 15개 파일 일괄 동기화 완료.

### [2026-10-04] v4.43.0 GitHub Releases 중복 바이너리 배포 전면 정리 (Zero Duplicates)
1. **사용자 요청 사항 완벽 반영**: "중복해서 빌드 올리는 것들 정리"
2. **배포 파이프라인 정돈 (`.github/workflows/release.yml`)**:
   - 기존 별칭(Alias)으로 2중 생성되던 중복 바이너리 복사본 제거.
   - 5대 핵심 바이너리(`WinPurifyPro-Slim.exe`, `WinPurifyCommander-Slim.exe`, `WinPurifyPro-Slim-Portable.zip`, `WinPurifyPro-Setup.exe`, `WinPurifyPro-Portable-x64.zip`)로 고유 단권화.

---

### [2026-10-04] v4.42.0 GitHub Actions Node.js 22 LTS 런타임 전환 & SxS 매니페스트 4자리 규격 보강
1. **GitHub 공식 EOL 정책 반영**:
   - `build-windows` 및 `publish-release` 잡을 `node-version: 22` (LTS)로 업그레이드하여 노란색 경고 완전 제거.
2. **Win32 SxS Side-by-Side 실행 오류 해결**:
   - `app.manifest`에 `version="4.43.0.0"` 4자리 어셈블리 포맷 적용 및 `sync-version.js` 매니페스트 동기화 정규식 보강.
   - `github_push.bat`을 PowerShell 무인 실행 기반으로 이관하여 폴더명 괄호 `(2)` 파싱 예외 완전 해결.

---

### [2026-10-04] v4.41.0 5MB대 초경량 슬림(Ultra-Slim) 단일 실행 바이너리 및 포터블 자동 빌드 파이프라인
1. **5MB대 초경량 단일 실행 바이너리 추가**:
   - `WinPurifyPro-Slim.exe` (~7.9MB) 및 `WinPurifyCommander-Slim.exe` (~4.5MB) Framework-Dependent 단일 파일 패키징.
2. **웹 UI 다운로드 모달 라인업 확장 (`index.tsx`)**:
   - 실시간 업데이트 모달 다이얼로그에 초경량 단일 파일 바로가기 뱃지 추가.

---

### [2026-10-04] v4.40.0 상단 헤더 서브타이틀 텍스트 간소화 및 레이아웃 정리
1. **웹 클라이언트 (`index.tsx`) 상단 브랜딩 레이아웃 정제**:
   - 부제목 문구(`Decoupled Native C++...`)를 제거하고 `블로그 • 라이선스` 미니멀 링크 구성.

---

### [2026-09-27] v4.34.0 시스템 트레이 작업 진행사항 실시간 툴팁 및 Windows 액션 센터 알림 기능 탑재
1. **사용자 요청 사항 완벽 구현**:
   - "시스템 트레이에서 작업 진행사항 및 알림 기능."
2. **Win32 P/Invoke 기반 네이티브 시스템 트레이 서비스 구축 (`Services/SystemTrayService.cs`)**:
   - `Shell_NotifyIconW` 기반 초저지연 트레이 아이콘 등록/갱신/삭제 엔진 탑재.
   - 트레이 아이콘 더블 클릭 시 메인 윈도우 즉각 최상위 복원 및 활성화(`SetForegroundWindow`).
   - 우클릭 시 빠른 컨텍스트 메뉴(빠른 정화, 전체 스캔, RAM 압축, 스케줄러, 트레이 설정, 로그 폴더, 종료) 제공.
3. **작업 진행사항(Progress) 실시간 툴팁 동적 갱신**:
   - 최적화 작업 중 마우스 오버 시 실시간 처리 퍼센트(%), 현재 처리 모듈명, 처리 건수를 툴팁으로 실시간 표출.
   - 대기 상태에서는 CPU/RAM 실시간 텔레메트리 및 시스템 상태 정보 제공.
4. **Windows 시스템 트레이 토스트/풍선 알림 파이프라인 탑재**:
   - 최적화 시작 알림, 25%/50%/75% 마일스톤 경과 알림, 최종 성공 및 공간 회수 완료 알림.
   - RAM 압축 완료 알림, Robocopy 스캔 완료 알림, 스케줄러 자동 실행 알림, 세이프포인트 복원 알림 완비.
   - Web UI 브라우저 환경에서 OS 네이티브 `Notification API` 지원.
5. **트레이 상주 정책 & UI/UX 전면 연동**:
   - 창 최소화 시 트레이 축소(Minimize to Tray) 및 창 닫기 시 트레이 상주(Close to Tray) 옵션 제공.
   - `MainWindow.xaml`: 사이드바 트레이 설정 버튼 및 전용 모달 다이얼로그 탑재.
   - `index.tsx`: Windows 11 작업 표시줄 트레이 시뮬레이터 HUD 및 플로팅 토스트 알림 센터 구현.

---

### [2026-09-27] v4.33.0 자동 최적화 태스크 스케줄러 인터페이스 구축 및 부팅/주기별 무음 정화 파이프라인 탑재
1. **사용자 요청 사항 완벽 구현**:
   - "Implement a task scheduler interface that allows users to configure automated runs for the optimization modules at specific intervals or on system startup."
2. **트리거 유형 4종 전면 지원**:
   - **🚀 시스템 부팅 시 (Startup/Logon)**: `/SC ONSTART` (부팅 즉시) 및 `/SC ONLOGON` (사용자 로그인 시) 트리거.
   - **부팅 안정화 대기 지연(Startup Delay)**: 0~15분 (기본 1분 지연) 설정으로 부팅 초기 과부하 방지.
   - **⏱️ 특정 주기 간격 반복 (Interval)**: 매 1, 2, 4, 6, 12, 24시간 간격 반복 실행 (`/SC HOURLY /MO N`).
   - **🔄 매일 정시 (Daily)** 및 **📅 매주 지정 요일 (Weekly)** 정밀 시각(시:분) 스케줄링.
3. **정화 대상 모듈 범위(Scope) 유연화**:
   - **프로필 프리셋 모드**: 안전 권장(Safe), 딥클린(Deep), 게이밍(Gaming), 개인정보(Privacy), 전체(All 115개).
   - **사용자 개별 모듈 지정 모드(Custom)**: 카테고리 필터링(개인정보/시스템/브라우저/스토리지/보안 등), 실시간 검색, 전체/안전 선택 토글을 통한 특정 모듈 타겟팅 정화.
4. **무음 헤드리스(Silent Headless) 백그라운드 런타임 구축**:
   - `App.xaml.cs` 및 `Services/AutoSchedulerService.cs`: `--schedule-run`, `--silent` 수신 시 GUI 창 표시 없이 백그라운드에서 지정 모듈 순차 실행 후 정상 종료.
   - 실행 결과 및 감사 로그를 `%ProgramData%\WinPurifyPro\Logs\AutoScheduler.log`에 실시간 기록.
   - **실시간 세이프포인트(Live Safepoint) 자동 백업** 및 **RAM Working Set 즉시 압축** 연동.
   - AC 전원 전용 옵션 및 절전 모드 자동 해제(Wake-to-run) 지원.
5. **UI/UX 대대적 고도화 및 즉시 테스트(Run Now) 인터랙션 탑재**:
   - `index.tsx`: 4개 탭(`실행 트리거`, `정화 모듈 범위`, `안전/전원 옵션`, `CLI 명령어 및 상태`) 구성.
   - 실시간 Windows `schtasks.exe` 명령어 미리보기 및 원클릭 복사 버튼.
   - **⚡ 지금 즉시 테스트 실행**: 백그라운드 자동 정화 시뮬레이션 및 실시간 프로그레스 바/단계별 피드백 제공.
   - `MainWindow.xaml` 및 `ViewModels/MainViewModel.cs`: 부팅 지연, 간격 시간, 모듈 스코프, 즉시 테스트 커맨드(`RunScheduleNowCommand`) 전면 바인딩.

---

### [2026-09-26] v4.32.0 보안 취약점 전면 보완 및 앱 정보 정합성 전수 동기화
1. **보안 헛점 정밀 점검 및 4-Tier 방어 아키텍처 구축**:
   - `X-WinPurify-Nonce` 120초 만료 캐시 기반 재전송 공격(Replay Attack) 방어 실드 탑재.
   - `RandomNumberGenerator` 기반 256-bit 고유 암호학적 클러스터 키 생성 및 `%ProgramData%\WinPurifyPro\cluster.key` 안전 보관.
   - CORS 와일드카드 제거, `localhost`/`127.0.0.1` 신뢰 도메인 한정 및 브라우저 드라이브바이(Drive-by) 차단 보안 헤더 적용.
   - Windows 기본 프로필(`C:\Users\Default`) 복제 최소 권한(Least Privilege) ACL 강화 (`SYSTEM:F`, `Administrators:F`, `Users:(OI)(CI)RX`).
   - 원격 실행 명령 입력값 정규식 화이트리스트 검증(`ForensicsTargetDrive: ^[A-Z]:$` 등).
   - 종합 보안 점검 보고서(`docs/SECURITY_AUDIT_REPORT.md`) 신설.

2. **현재 앱 정보 정합성 전수 검사 및 불일치 수정**:
   - `build.bat`: 하드코딩된 구버전 `APP_VERSION=4.23.7`을 최신 버전 `v4.32.0`으로 전면 보정.
   - `build.ps1`: Inno Setup 인스톨러 생성 파일명의 하드코딩 구버전 `v4.23.5`를 최신 버전 `v4.32.0`으로 전면 보정.
   - `WinPurifyCommander.csproj`: `<InformationalVersion>4.10.0</InformationalVersion>`을 `4.32.0 (AhBiYout)`으로 일치화.
   - `WinPurifyPro.csproj`: `<InformationalVersion>4.4.0</InformationalVersion>`을 `4.32.0 (AhBiYout)`으로 일치화.
   - `CommanderMainWindow.xaml`: 타이틀 및 헤더 배지 `v4.27.0`을 `v4.32.0`으로 일치화.
   - `app.manifest`: `assemblyIdentity version="4.0.0.0"`을 `4.32.0.0`으로 갱신.
   - `ViewModels/MainViewModel.cs`: 하드코딩된 `"115개 모듈"` 스캔/스케줄 로그를 실제 적재된 동적 모듈 수치(`{AllTasks.Count}개 모듈`)로 전환.
   - `sync-version.js`: 14개 전 파일(C#, C++, XAML, Inno Setup, PowerShell, Batch, Web, Manifest, Metadata) 일괄 자동 동기화 엔진으로 전면 고도화.

---

### [2026-09-26] v4.31.0 소프트웨어 라이선스 정의 한국어/영어 2종 체계 탑재
1. **정식 EULA 라이선스 계약서 2종 신설**:
   - `LICENSE_KO.txt` & `docs/LICENSE_KO.md`: 한국어 최종 사용자 사용권 계약서.
   - `LICENSE_EN.txt` & `docs/LICENSE_EN.md`: 영문 글로벌 표준 End User License Agreement.
2. **Inno Setup 6 다국어 설치 마법사 연동**:
   - 한국어 설치 시 `LICENSE_KO.txt`, 영어 설치 시 `LICENSE_EN.txt` 자동 출력 및 동의 필수 절차 연동.
   - 시작 메뉴 및 프로그램 폴더에 2종 라이선스 바로가기 자동 배치.
3. **WPF 데스크톱 및 웹 관제 UI 라이선스 뷰어 탑재**:
   - WPF: 사이드바 '📜 라이선스 정의 (KO / EN)' 버튼 및 탭 전환 모달 연동.
   - Web: 헤더 브랜드 배지 및 모달 팝업, 클립보드 복사 및 다운로드 지원.

---

## 📊 현재 프로젝트 상태 요약
- **UI/UX 계층**: WPF (C# .NET 8 / .NET 10) + React 18 웹 관제 대시보드
- **엔진 코어**: C++17 x64 Native DLL (`PurifyEngineCore.dll`) + C# P/Invoke 계층
- **모듈 수**: 144개 전수 세부 최적화/정화 모듈
- **통신 포트**: TCP 9870 (REST 관제), UDP 9871 (LAN 탐색)
- **라이선스 체계**: 한국어 및 영어 2종 정식 EULA 완비
- **보안 등급**: Grade A+ (Nonce 재전송 방어, 256-bit 클러스터 키, 최소 권한 ACL 적용)
