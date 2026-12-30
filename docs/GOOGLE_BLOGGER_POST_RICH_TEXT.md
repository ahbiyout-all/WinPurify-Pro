# 📢 Google Blogger [작성 모드 (서식 있는 텍스트)] 공식 포스팅 양식

> **용도**: 구글 블로거(Blogger.com) 포스팅 시 **[작성 모드]**에서 그대로 복사하여 붙여넣을 수 있는 서식 있는 마크다운/텍스트 문서입니다.
> **최신 버전**: v4.81.2  
> **생성 일자**: 2026-12-29  

---

# [1] 제목 (Title)
WinPurify Pro v4.81.2 - 실효성 대개편 44개 정선 모듈(표준 32 + 특수 12)·New Teams 정화, 19차 심층 감사 & CI 빌드 안정화, 8종 인수인계 프리셋, 단일 EXE(--commander) & Opt-In TLS 1.3(:9874)

---

# [2] 본문 (Body)

**WinPurify Pro**는 소규모 작업실·수리점·사내 IT 다중 PC 관리를 위해 단일 PC 최적화와 클린 환경 인수인계(Clean Handover)부터 LAN 원격 일괄 관제(`--commander`)까지 하나로 통합한 차세대 Windows 11/10 전용 시스템 정화·인수인계 솔루션입니다.

.NET 런타임 지연과 불필요한 셸 호출을 줄이기 위해 **순수 창작 C++ 네이티브 가속 코어(`PurifyEngineCore.dll`)**를 탑재하여, Win32 네이티브 API 기반의 빠른 파일·잠금 프로세스·자격증명 정화 속도를 제공합니다.

최신 **v4.81.2**에서는 **`WinPurifyPro.exe` 단일 바이너리**와 **44개 정선 모듈(`표준 32 + 특수 12`)** 위에 **스케줄러 `zerotrace` 보존·빈 휴지통 `E_UNEXPECTED` 오탐 차단·실시간 CPU 텔레메트리(`GetCurrentCpuUsagePercent`)·동적 Steam/GPKI 경로 해석·LAN 로컬 호스트 중복 병합·CI `dotnet publish` 컴파일 및 Nullable 경고 해소**와 함께 **New Teams Store 캐시 정화**, **Live Safepoint(`Registry`+`Privacy`) 백업 확장 및 거짓 Undo 차단**, **Central Commander 플릿 인벤토리 영속화·CSV/JSON 입출력·인라인 노드 편집·Opt-In 자동 갱신·WOL 복귀 감시**, **고위험 작업 확인 게이트**, **특수 기능(`Special`) 12종**, **사용자 확인 기반 셀프 업데이트**, **8종 업무 상황별 프리셋 + 사용자 정의 프리셋**까지 완벽하게 동기화했습니다.

---

# [3] 업데이트 (Latest Features & Highlights)

### ✨ v4.81.2 주요 개선 하이라이트
* **🛠️ CI `dotnet publish` 빌드 오류(`CS0103`) & Nullable 경고(`CS8600`) 해소 (`v4.81.2`)**: `ProcessSafetyHelper.cs`에 누락된 `using System.Threading.Tasks;` 지시문을 추가해 컴파일 차단 오류를 수정하고, `FreshHandoverService`·`MainViewModel`의 `SystemDrive` 환경 변수 Nullable 경고를 일괄 제거했습니다.
* **🛡️ 19차 심층 자아성찰 감사 & 실환경 정합성 9종 교정 (`v4.81.1`)**:
  * **스케줄러·고속 정화·원격 탐색 정밀 교정**: `AutoSchedulerService.AllowedScheduleProfiles`에 `"zerotrace"`를 추가해 Central Commander 스케줄 모달 선택 시 `"safe"`로 다운그레이드되던 결함을 해소하고, `SHQueryRecycleBinW` 사전 조회로 빈 휴지통 `E_UNEXPECTED` 실패 오탐을 차단했습니다. 또한 `RemoteAgentService`의 `QuickType` 범위(`0~3`) 검증 및 `LOGON`/`ONLOGON` 트리거 표시 보강, 원격 CPU 거짓 `12.0%` 폴백 제거(`GetCurrentCpuUsagePercent`), LAN 탐색 시 로컬 호스트(`127.0.0.1`↔LAN IP) 중복 병합, `%SystemDrive%\GPKI` 및 `HKCU\...\SteamPath` 동적 경로 탐색을 반영했습니다.
* **🎯 실효성 대개편 & 44개 정선 모듈 체제 (`표준 32 + 특수 12`, `v4.81.0`)**:
  * 현실 적용성이 낮은 플라시보·구버전 레거시(OneNote·IE 구 캐시·HomeGroup/SMB1·WSearch 인덱스 삭제·배달 최적화·레거시 Teams 등 8종)를 정리하고 **New Teams Store(`MSTeams_*`) 정화**를 포함해 **44개 모듈**(`Safe` 25 · `Deep` 12 · `Risky` 7)로 정예화했습니다.
  * 사문화된 `ScheduleAutoTrimRam`/`AutoTrimRam` 옵션과 미사용 C++ 익스포트 5종(`BackupRegistryHiveNative`, `ClearZoneIdentifierStreamNative`, `FastArpQueryNative`, `NativeAllocate`, `NativeDeallocate`)을 제거하고, `LiveSafepointService`(`Registry`+`Privacy` 백업 확장·거짓 Undo 차단) 및 CPU 진단(`0.0%` 정직한 폴백)을 강화했으며, 웹 앱은 WPF 데스크톱 앱 구조 검증용 레이아웃 프리뷰로 경량화했습니다.
* **🛡️ 17차 심층 자아성찰 감사 & 진단·TLS·업데이터·Notion 소거 정밀 교정 (`v4.80.17`)**:
  * 시스템 진단(`RunDiagnosticsAsync`) 실패 항목 존재 시에도 전수 통과로 표시되던 집계 오류를 실측 성공/실패 분기로 교정하고, `RemoteTlsServer` 수락 루프 취소 경쟁 시 `TcpClient` 누수를 차단했습니다.
  * `GitHubUpdateService` 단일 행 `.sha256` 사이드카 파일명 불일치 거부, `MultiEngineDispatcher` `cmd.exe /s /c` 따옴표 해석 교정, WPF/C++ `Notion` 스캔·소거 대상 정렬 및 웹 핸드오버 잔여 프로필 실측 계산을 반영했습니다.
* **🛡️ 16차 심층 자아성찰 감사 & 헤드리스/스냅샷 데드락 차단 (`v4.80.16`)**:
  * WPF `OnStartup` 헤드리스 CLI(`--schedule-run`/`--silent`/`--handover-auto`/`--worker-exec`) 및 `LiveSafepointService.CreateSnapshot()`의 미가동 `DispatcherSynchronizationContext` 캡처 교착을 `Task.Run` 스레드풀 오프로딩으로 해소하고, `IsolatedWorkerService`·`MultiEngineDispatcher`·`AutoSchedulerService`·`FreshHandoverService` 전 내부 `await`에 `.ConfigureAwait(false)`를 적용했습니다.
* **🛡️ 15차 심층 자아성찰 감사 & 실환경 결함 6종 수정 (`v4.80.15`)**:
  * Central Commander `apply-preset`에서 `Privacy`/`ZeroTrace`가 `Safe`로 fallback 실행되던 결함을 교정하고, `account-purge` 대상 0건/전체 실패 및 `browser-factory-reset` 잠금 파일 잔존 시 거짓 `Success` 반환을 차단했습니다.
  * `AutoSchedulerService` 무인 실행의 `all`/`deep` 등 모든 프리셋에서 파괴적 `Special` 모듈을 차단하고 WPF/웹 UI 카운트(`일반 전체 39개`, `Update` 필터)를 통일했으며, 트레이 `NIN_SELECT`/`NIN_KEYSELECT`·종료 가드 및 업데이트 바인딩 알림을 보강했습니다.
* **🛡️ 14차 심층 자아성찰 감사 & 실환경 결함 8종 수정 (`v4.80.14`)**:
  * 네이티브 `PurifyWindowsCredentialsByFilter`의 `edge`/`chrome` 단독 필터가 일반 `http` 자격증명까지 광범위 삭제하던 결함을 격리하고, `FlushIconAndFontCacheNative`에 디렉터리·정션 가드를 추가했습니다.
  * `RemoteTlsServer` `_lifecycleLock` 기반 `CancellationTokenSource` 취소·해제 동기화, `RobocopyScannerService` 바이트 요약 행(`>= 0`) 파싱, `BatchFreshHandoverAsync`의 `LogoffDisconnectedSessions`·`CreateSystemRestorePoint` 옵션 전파, Windows Temp 정션 안전 삭제, 업데이터 핸들·타이머 재사용 및 웹 `HandoverFleetModal` 커스텀 프리셋 연동을 완료했습니다.
* **🔍 Central Commander 플릿 영속화·편집·WOL 감시 & 1~13차 보안 하드닝 (`v4.78.1` ~ `v4.80.13`)**:
  * 플릿 인벤토리 영속 저장(`commander_nodes.json`/`localStorage`), 수식 인젝션 방어 CSV/JSON 입출력, 다중 필터, 인라인 노드 편집, Opt-In 자동 갱신, WOL 온라인 복귀 감시, 트레이 고위험 확인 게이트·`HICON` 핸들 해제, DPAPI 저장 확인 후 평문 키 삭제, `cmd.exe` 비괄호 `if`·서비스 미재시작 교정, `build.bat`/`build_dll.bat`/`build.ps1` 빌드 파이프라인 정상화를 모두 반영했습니다.
* **🛡️ 분리 보조 워커(`--worker-exec`) & 프로세스 그룹/Job Breakaway 격리 (`v4.77.5` ~ `v4.78.0`)**:
  * 최적화·정화 태스크를 독립 워커 프로세스와 OS 격리 플래그(`CREATE_NEW_PROCESS_GROUP | CREATE_BREAKAWAY_FROM_JOB`)로 실행해 메인 앱 동반 종료를 원천 차단하고, 사전 안전 차단(`SELF_KILL_BLOCKED`), 실패 노드 전용 재시도·진단 CSV/JSON 내보내기·노드 준비 배지·WPF·Central Commander 단계별 실행 로그 및 오류 진단을 제공합니다.
* **🧼 새 사용자 환경 초기화(Clean Handover) 정밀 강화 (`v4.77.0`)**:
  * **사전 준비 상태 실시간 진단 스트립 (`EvaluateHandoverReadiness`)**: 관리자 권한, 연결 끊김 타인 세션(`query user`/WTS 열거), 잔여 구 프로필 수, 볼트/원격 앱 락, SafePoint 안전옵션 등 5대 준비 상태를 `양호/경고/위험`으로 즉시 점검합니다.
  * **연결 끊김 타인 세션 자동 로그오프 & 선택적 VSS 복원 지점 (`10대 실행 옵션`)**: 파일/레지스트리 하이브(`NTUSER.DAT`) 점유를 유발하는 disconnected 세션을 실행 전 자동 로그오프하고 필요 시 원클릭 VSS 복원 지점을 생성합니다.
  * **볼트·VPN·신규 Outlook·OS 추적 확장 소거 & 사후 청정도 스코어(0~100)**: 1Password/Bitwarden/KeePass/OpenVPN/WireGuard/Tailscale/Cisco(`app-vaults-vpn`), New Outlook(`Olk`)·WebView2·Windows Web Vault(`app-microsoft-office`), 탐색기 썸네일 DB·PowerShell `PSReadLine` 명령 이력·타임라인(`os-privacy-traces`)을 정밀 소거하고 실행 후 청정도 점수를 산출합니다.
  * **새 계정 전환 마법사 강화**: 4종 빠른 역할 프리셋(`신규 임직원`, `일반 사용자`, `수리점 출고`, `관리자 계정`), `C:\Users\Default` 상속 안내 및 웹 UI 비밀번호 확인 검증을 제공합니다.
* **🔍 심층 자아성찰 감사 · WPF/커맨더/테마 안정화 (`v4.76.8`)**:
  * 위험 인지 체크박스 조작 즉시 실행 버튼의 `CanExecute`가 재평가되도록 `CommandManager.InvalidateRequerySuggested()`를 보강하고, `전체 모듈` 버튼 활성 하이라이트(`All`) 누락과 `Special`/`Handover` 필터 컨버터의 Light/Beige 테마 대비 결함을 수정했습니다.
  * 모달 체크박스 줄바꿈(`TextWrapping="Wrap"`), 단일 노드 명령 배치 잠금 가드, `async void` 예외 보호, 51개 모듈 표기 통일 및 `sync-version.js` CI 워크플로 자동 동기화를 반영했습니다.
* **⚠️ 고위험·파괴적 작업 통합 경고 모달 및 명시적 확인 게이트 (`v4.76.7`)**:
  * WPF(`IsRiskConfirmModalOpen` · `IsDefaultProfileRiskAcknowledged` · `IsHandoverRiskAcknowledged`), Central Commander(`IsFleetRiskConfirmOpen`, 일괄/단일 위험 명령 15종), 웹 대시보드(`riskConfirmModal` · `HandoverWorkspace` · `HandoverFleetModal`) 전반에 위험 등급·영향 대상·세이프포인트 한계 안내 및 체크박스 기반 확인 게이트를 도입했습니다.
  * `Safe` 모듈 최적화나 `Dry-Run` 사전 점검은 마찰 없이 즉시 실행되며, `Risky`/`Deep`/`Special` 정화, 계정·자격증명 정화, Default 프로필 복제/롤백, 원격 재부팅/종료/인수인계 실소거 시에만 명시적 확인을 요구합니다.
* **⚡ 특수 기능 전수 개선 · 51개 모듈 확장 & Default 프로필 롤백 (`v4.76.6`)**:
  * Brave 브라우저 공장초기화(`spc-brave-factory-reset`, `seq 51`)를 추가하고 Chrome/Edge/Whale/Firefox 공장초기화의 프로세스 트리 종료·`Roaming`·시작메뉴·`profiles.ini` 정리와 계정 정화 모듈(`seq 40~45`)의 한글/영문 `cmdkey` 호환성을 교정했습니다.
  * `Default` 프로필 동기화에 `LocalSystem` 차단·`%SystemDrive%` 동적 경로·최소 권한 SID ACL(`*S-1-5-18`, `*S-1-5-32-544`, `*S-1-5-32-545`) 및 로컬·원격 원본 롤백(`/api/v1/batch/profile-restore`, Challenge-Response 보호)을 구현했습니다.
  * Steam 레지스트리 동적 탐지, `net use` 공유 카운팅, New Teams(`MSTeams_*`)·Slack·Epic·개발/AI CLI(`.kube`, `.claude`, `.codex`, `.gemini`, `Cursor`/`Windsurf`) 정화를 추가하고 특수 기능 실행 결과를 `ResultsReporterService`에 자동 기록합니다.
* **🧹 `보안 · 관제 · 도구` 및 관제/인증/업데이트 모달 불필요·중복 요소 전면 정리 (`v4.76.5`)**:
  * 상단 헤더 및 `실행 결과 리포터`와 기능이 중복되던 사이드바 `고속 유지보수`·`효율 텔레메트리 분석` 항목/모달과 WPF 모듈 헤더 중복 버튼을 제거해 단일 진입 동선으로 정비했습니다.
  * 사문화된 충돌 경고 모달, 중복 TLS/채널/GitHub 안내 카드, 테스트용 시뮬레이션 더미 버튼(`원격 알람 수신 테스트`, `SimulateCommanderConfirmationCommand`, `스펙 변경 시뮬레이션`)을 제거해 실기능 중심으로 슬림화했습니다.
* **🔄 사용자 확인 후 셀프 업데이트 고도화 (`v4.76.4`)**:
  * GitHub 릴리스 조회 시 실제 `.exe` 설치 파일 존재 여부를 먼저 검증(`HasInstallerAsset`)하고, `앱 시작 시 자동 확인`·`완료 후 자동 재실행`·`이 버전 건너뛰기` 선호 설정을 영구 저장하며 **사이드바 `NEW` 배지 및 2단계 확인 패널(버전 전환·파일·SHA-256 출처 요약)**을 제공합니다.
  * 정화·인수인계 작업 진행 중에는 업데이트 종료를 차단하고, UAC 취소(`1223`) 안전 복구 및 Inno Setup `ShouldShowPostInstallLaunch()` 중복 실행 방지로 깔끔하게 최신 버전으로 전환합니다.
* **📊 통합 실행 결과 리포터 & 심층 감사 보강 (`v4.76.0` ~ `v4.76.3`)**:
  * 클린 인수인계·50모듈 최적화·고속 유지보수·LAN 원격 일괄·무인 CLI(`--handover-auto`, `--schedule-run`) 결과를 영구 이력(`execution_reports_history.json` / `localStorage`)으로 통합 기록하고, 사전 스냅샷 생성 및 HTML/CSV(수식 인젝션 방어)/JSON/Markdown 4종 내보내기를 제공합니다.
  * React 모달 Hook 순서 교정, 라이트 테마 고대비 토큰, 복합 상태 판별 우선순위 정규화, WPF 필터 자동 선택 및 실측 실행 통계 모달 전환을 완료했습니다.
* **🧭 클린 인수인계 8종 상황별 프리셋 & 사용자 정의 프리셋 (`v4.75.5` ~ `v4.75.7`)**:
  * 퇴사·부서이동(사내 Wi-Fi 보존), 공용·교육장(Startup 보존+Temp/휴지통 리셋), 수리점 출고, 개발·AI·원격접속 자격증명 집중(`PuTTY`/`WinSCP`/`AnyDesk`/`TeamViewer`/`RustDesk`/`Claude`/`Cursor`/`Codex`), 중고 매각 완전초기화 프리셋을 원격 플릿 및 CLI까지 일관 제공합니다.
* **🧩 런타임 단일화 & 50개 정선 모듈 슬림화 (`schemaVersion 3.0`)**:
  * 별도 `WinPurifyCommander.exe`·Electron·PWA 중복 런타임을 제거하고 `WinPurifyPro.exe` (`--commander`, `--service` 플래그) 단일 실행 파일 체계로 통합했습니다.
  * 144개에서 실효성·안전성이 검증된 **50개 정선 모듈**(`Safe` 31개 · `Deep` 13개 · `Risky` 6개)로 재편하고, RAM 강제 압축·StandbyList 비우기·가짜 게이밍 부스트를 제거한 대신 **고속 유지보수(`QuickMaintenance`: Temp·DNS·휴지통)**와 **작업실 성능 프리셋(`Performance`)**을 제공합니다.
* **🛡️ Clean Handover 작업실·수리점 실전 안전 가드 (`FreshHandoverService`, `main.cpp`)**:
  * **OneDrive KFM 리다이렉션 보호** 및 **NTFS 정션/심볼릭 링크(`ReparsePoint`) 탐색 차단**으로 클라우드 동기화 폴더나 시스템 링크가 실수로 소거되는 위험을 원천 차단했습니다.
  * 하드웨어 벤더 오디오/드라이버 등 **OEM 자동실행 화이트리스트** 보존, 안전 탐색기 재시작(`RestartExplorerSafely`), 벤치 작업 후 원격 에이전트·방화벽 예외 자동 회수(`TeardownBenchRemoteAgent`)를 지원합니다.
* **🔒 Opt-In Zero-Trust TLS 1.3(:9874) & Fail-Closed SHA-256 업데이트**:
  * 평문 HTTP(:9870) 리스너를 완전 제거하고 **TLS 1.2/1.3(:9874) + UDP 탐색(:9871)**만 Opt-In 벤치 모드로 운용하며, 설치 마법사 `openremoteport` 기본값도 비활성(`unchecked`)으로 전환했습니다.
  * `GitHubUpdateService`는 릴리스 본문/체크섬 파일에 **SHA-256 해시가 반드시 존재하고 일치할 때만** 설치를 허용하는 Fail-Closed 정책을 강제합니다.
* **🧹 Clean Handover 4대 영역 고도화 (`OsEnvironment`, 드라이런 & Live SafePoint, 새 계정 전환 마법사, SHA-256 감사)**:
  * 현재 로그인 계정은 안전하게 보존하면서 시작프로그램(`Run/RunOnce` 자기보호 제외)·작업표시줄(`Taskband`)·시작메뉴(`CloudStore`)·활동 타임라인·알림 DB·클립보드 및 Wi-Fi/RDP/.pbk 프로파일(`IncludeWlanReset` 안전 토글)까지 일괄 초기화합니다.
  * 실행 전 **무삭제 사전 드라이런(Dry-Run) 시뮬레이션 모달**에서 소거 예정/보존 보호 목록과 실행 중 잠금 프로세스를 미리 검증하고 **Live SafePoint 백업** 후 실행하며, Step 4 검증 시 **SHA-256 `VerificationDigest` 인증서** 및 원격 **Fleet `DryRunOnly` · CSV/HTML 감사 리포트**를 생성합니다.
  * 3단계 **새 사용자 계정 생성 및 안전 전환 마법사**는 암호 비저장·비로깅·무셸(`net.exe`) 방식으로 새 표준/관리자 계정을 준비하고 `logoff.exe`로 즉시 전환합니다.
* **🔄 사용자 확인 기반 셀프 업데이트 & 무결성 검증 파이프라인 (`GitHubUpdateService`, `installer.iss`)**:
  * 릴리스에 실제 `.exe` 인스톨러 자산(`hasInstallerAsset`)이 있을 때만 자동 설치를 허용하고, 2단계 사용자 확인 및 `업데이트 완료 후 앱 자동 재실행` 옵션을 제공합니다.
  * GitHub 공식 도메인 HTTPS 검증·`3xx` 리다이렉트 검증·PE(`MZ`) 헤더·SHA-256 해시 검증 후 무소음 교체(`/SELFUPDATE=1`)를 수행하며, 트레이 종료 가드(`_isDisposed`) 해제 및 `Sleep(1500)` 대기로 파일 잠금 없이 깔끔히 전환됩니다.
* **🌐 브라우저 다중 프로필·계정 메타데이터·고립 바로가기 완전 소거 (`FreshHandoverService`)**:
  * Chrome/Edge/Whale/Brave의 `Default`, `Profile *`, `Guest Profile`, `User Data\Local State`, `Web Applications`, `PreferenceMACs` 및 Firefox `profiles.ini`/`installs.ini`까지 정밀 탐지·소거하고 백그라운드 잠금 프로세스를 트리 단위로 선종료합니다.
  * `os-shortcuts-cleanup` 영역 및 `includeGlobalPwaAndUrlSweep` 스코프 가드로 바탕화면·공용 바탕화면·시작 메뉴·작업 표시줄의 고립 `.lnk`/`.url`/PWA 바로가기를 안전하게 정리한 뒤 `SHChangeNotify`로 아이콘 캐시를 즉시 갱신합니다.
* **🔄 전체 해제 시작 · 선택형 상세 툴팁 · 전 모달 스냅샷 복원 (`MainWindow.xaml`, `CommanderMainWindow.xaml`, `index.tsx`)**:
  * 앱 시작 시 50개 모듈·인수인계·계정정화·원격 노드 기본 선택을 모두 해제 상태로 통일해 안전성을 높였습니다.
  * 상단 `💬 상세 설명 툴팁` 토글 활성화 시에만 전 영역 카드/게이지/Commander 항목의 상세 설명 툴팁을 표시하며, WPF·Commander·React 전 모달에 취소 시 변경 전 스냅샷 복원 및 `기본값 복원` 버튼을 적용했습니다.
* **🔒 100% 무셸(Shell-Free) 통합 계정 정화 & Safepoint 행(Hang) 해소 (`AccountCredentialPurgeService`, `LiveSafepointService`)**:
  * 잔여 `cmd.exe /c` 호출을 `ProcessStartInfo.ArgumentList` 직접 실행 및 .NET API로 전면 전환하고, Safepoint 스냅샷 생성에 비동기 파이프 드레인 + 35초 타임아웃 가드를 도입했습니다.
* **🛠️ GitHub Actions `build_dll.bat` 네이티브 DLL 자동 빌드 & 인스톨러 UAC Error 740 해결**:
  * CRLF 정규화 및 `vswhere.exe` 파이프라인으로 `PurifyEngineCore.dll`이 릴리스에 자동 포함되며, Inno Setup `Verb: "runas"` + `shellexec`로 설치 직후 관리자 실행 오류(Error 740)를 차단했습니다.
* **🔒 Zero-Trust 원격 관제 보안 전면 강화 (`RemoteAuthValidator`, `RemoteTlsServer`, `RemoteAgentService`)**:
  * `TLS 1.2/1.3 (:9874)` + `DPAPI/safeStorage` 256-bit 키 금고 + 6자리 1회용 PIN 페어링 적용 및 평문 `SecretKey` 완전 차단.
  * 모든 서명 요청에 필수 `X-WinPurify-Nonce`(≥8자)·헤더/본문 Timestamp/Nonce 일치 검증, 360초 리플레이 캐시, 정밀 루프백 CORS 검증 및 2MB HTTP 바디 상한 적용.
* **🧹 Clean Handover 다중 사용자·다중 브라우저 프로필 초기화 및 원격 텔레메트리 50모듈 동기화**:
  * 이전 사용자 프로필·다중 Chromium/Firefox 프로필·주요 AI/개발도구/메신저/자격증명 정화 및 2패스 무결성 재검증 지원.
  * `RemoteAgentService` 원격 텔레메트리 `AppliedRulesCount` 및 EULA/UI 전반 50개 정선 모듈 카탈로그 완벽 동기화.
* **🛡️ C++ 네이티브 코어(`PurifyEngineCore.dll`) & Windows API 메모리/경계 보강 (`main.cpp`, `NativeEngineService.cs`)**:
  * `VerifyCommanderPayloadNative` 64자 서명 길이(`strnlen(..., 65) != 64`) 검증, `SendMagicPacketNative` IP/포트 범위 검증, `CreateNativeRestorePoint` 설명 문자열 살균.
  * `ExecuteQuickMaintenance` (휴지통·DNS·Temp 고속 정리) 탑재 및 `GitHubUpdateService` `https://` GitHub 공식 도메인·SHA-256 Fail-Closed 화이트리스트 적용.
* **📦 Inno Setup UAC Error 740 해결 및 TCP 9874 TLS 방화벽 규칙 통합 (`installer.iss`, `build.bat`)**:
  * 설치 직후 관리자 앱 실행 시 발생하던 Windows `CreateProcess 코드 740` 오류를 `shellexec`/`ShellExec` 승격 실행으로 해결.
  * `openremoteport` 기본값 비활성(Opt-In), TCP 9874(TLS) 방화벽 규칙 선택 등록 및 레거시 평문 TCP 9870 규칙 자동 삭제 적용.
* **⏱️ 동적 시계 오차 학습 보정 및 정밀 401 진단 로깅 (`_clientClockOffsets`)**:
  * 커맨더 클라이언트 IP별 수신 타임스탬프 오차를 동적 학습 보정하며, `SignatureMismatch`, `ClockSkew`, `ReplayAttack` 등 원인별 응답 헤더 제공.
* **🎨 다크 테마 ComboBox 드롭다운 테마 선택 항목 텍스트 가시성 결함 완벽 해결 (`ThemeComboBoxStyle`)**:
  * Windows 기본 Aero2 테마의 흰색 팝업 배경(`SystemColors.WindowBrushKey`)과 다크 테마 전역 흰색 폰트(`TextPrimary`)가 겹치던 문제를 전용 템플릿을 통해 다크 카드(#111827) 배경 및 선명한 고대비 폰트로 전면 개선.
* **🛡️ Central Commander 콤보박스 팝업 동일 고대비 템플릿 연동 (`CommanderMainWindow.xaml`)**:
  * 중앙 관제 콘솔의 최적화 프로필 및 스케줄러 요일/시간 선택 콤보박스에도 동일한 다크 팝업 템플릿을 적용하여 일관된 사이버-글래스 테마 보장.
* **⚡ 프로세스별 고유 인스턴스 식별자(`ProcessInstanceId`) & 통합 커맨더(`--commander`)**:
  * 단일 `WinPurifyPro.exe`에서 `--commander` 인수로 독립된 Central Commander 창을 동시 구동할 수 있으며, `WPP-{PID}-{GUID_8}` 식별자와 `_trayUid`로 로그·트레이 충돌을 방지합니다.
* **🚀 애플리케이션 시작 시퀀스 최적화 및 메인 윈도우 화면 표시(Visible) 절대 보장**:
  * C++ 네이티브 엔진(`PurifyEngineCore.dll`) 비동기 예열로 UI 블로킹을 없애고, MainWindow 명시적 Visible 설정 및 디스패처 워치독(`DispatcherPriority.Loaded`)으로 고스트 윈도우 원천 차단.
* **⚡ 트레이 숨김 인스턴스 전역 브로드캐스트 복원 메커니즘 연동**:
  * 트레이 최소화/상주 상태에서 재실행 시 등록된 윈도우 메시지(`WinPurifyPro_RestoreWindow_6904B914`) 및 `EnumWindows`를 통해 즉각 화면 최상위로 복원.
* **🛠️ 메인 윈도우 XAML `InverseBoolConverter` 리소스 누락 수정**:
  * `MainWindow.xaml` 및 전역 `App.xaml` ValueConverters 사전 등록으로 런타임 크래시 완전 차단.
* **📦 단일 `WinPurifyPro.exe` Unpacked Multi-File 배포 동기화**:
  * 별도 커맨더 EXE 없이 `WinPurifyPro.exe` 단독 배포로 용량과 유지보수 복잡도를 대폭 절감하고, 웹 대시보드와 WPF가 동일한 통합 커맨더 흐름을 제공합니다.
* **📈 Recharts 시각화 텔레메트리 대시보드 (`showTelemetryModal`)**:
  * 기간별(최근 7일/30일/90일/전체) 누적 회수 디스크 용량 추이(GB) 및 주간 정크 청소 용량(MB) `ComposedChart` 시각화.
  * 시스템 최적화 효율 점수(%) 및 부팅/앱 응답 속도 개선율(%) `LineChart` 분석.
* **🚀 GitHub Actions CI/CD 최신화 (Node.js 22 LTS)**:
  * GitHub Actions Node.js 20 EOL 대응을 위해 `node-version: 22`로 완벽 전환하여 CI/CD 빌드 경고 메시지 완전 차단.
* **🛡️ Inno Setup 무소음 설치 & 방화벽 선택 등록**:
  * 폴더 풀림(Unpacked Multi-File) 정식 설치 및 무인 설치(`/SILENT`, `/VERYSILENT`) 지원.
  * Opt-In 선택 시에만 TLS 9874 / UDP 9871 방화벽 규칙 등록 및 업그레이드 시 레거시 9870 규칙 자동 제거.

---

# [4] 앱 그림 (App Screenshot & UI Visuals)

> **[UI 그래픽 가이드]**: 아래 그래픽 요소를 구글 블로그 본문 상단 및 주요 설명 위치에 삽입하세요.

1. **메인 최적화 클라이언트 인터페이스**:
   * 다크 사이버-글래스 테마 기반의 44개 정선 카테고리별 모듈 선택 및 1-Click 정화·고속 유지보수 컨트롤러.
2. **Recharts 텔레메트리 대시보드 화면**:
   * 누적 회수 디스크 용량(GB) 영역 차트 및 최적화 효율 지수(%) 꺾은선 차트 시각화 패널.
3. **44개 정선 모듈 스캔 대시보드**:
   * 실시간 탐색 진행률 및 카테고리별 발견 용량 카드.
4. **통합 센트럴 커맨더 (`--commander`) 원격 관제 콘솔**:
   * 고대비 사이언/블루 `#38BDF8` 프로필 드롭다운 및 다중 PC 원격 배치 최적화·인수인계 관제 패널.

---

# [5] 다운로드 (Download Links)

* **공식 GitHub Release 다운로드**:  
  [https://github.com/AhBiYout-all/WinPurifyPro/releases](https://github.com/AhBiYout-all/WinPurifyPro/releases)
* **공식 Windows 정식 인스톨러 직접 다운로드 (WinPurifyPro-Setup.exe)**:  
  [https://github.com/AhBiYout-all/WinPurifyPro/releases/latest/download/WinPurifyPro-Setup.exe](https://github.com/AhBiYout-all/WinPurifyPro/releases/latest/download/WinPurifyPro-Setup.exe)
* **공식 GitHub 소스 코드 저장소**:  
  [https://github.com/AhBiYout-all/WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro)

---

# [6] 버전 정보 (Version Information)

* **공식 애플리케이션 버전**: `v4.81.2`
* **어셈블리 버전**: `4.81.2.0`
* **C++ 네이티브 가속 엔진**: `PurifyEngineCore.dll` (v4.81.2)
* **어셈블리 아키텍처**: 64-bit (x64 Unpacked Multi-File, `--commander` 통합 단일 EXE)
* **릴리스 일자**: 2026년 12월 29일

---

# [7] 시스템 요구 사항 (System Requirements)

* **운영체제**: Microsoft Windows 11 (64-bit) / Windows 10 (64-bit) / Windows Server 2016 이상
* **프로세서**: x64 호환 프로세서 (Intel Core / AMD Ryzen 2GHz 이상)
* **메모리(RAM)**: 2 GB RAM 이상 (4 GB 이상 권장)
* **디스크 공간**: 최소 20 MB 여유 공간 (언팩 설치)
* **권한**: 관리자 권한 (Administrator Rights) 필요
* **원격 관제 네트워크 (Opt-In)**: TCP Port 9874 (TLS 1.2/1.3 암호화 제어) / UDP Port 9871 (에이전트 브로드캐스트 탐색) · 평문 HTTP 9870 비활성

---

# [8] 제작자 및 공식 채널 안내 (Official Creator & Channels)

* **개발자 / 저작권**: **AhBiYout** / **AhBiYout**
* **소속회사**: **(주)청운정보시스템** ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))
* **GitHub 계정**: **AhBiYout-all**
* **GitHub 저장소**: [https://github.com/AhBiYout-all/WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro)
* **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

---

# [9] 전체 업데이트 (Full Release History & Feature Improvements)

* **v4.81.2 (2026-12-29)**: CI `dotnet publish` 컴파일 오류(`ProcessSafetyHelper` `using System.Threading.Tasks;` 누락) 및 `SystemDrive` Nullable 경고(`CS8600` 4건) 일괄 해소.
* **v4.81.1 (2026-12-29)**: 19차 심층 자아성찰 감사 — 스케줄러 `zerotrace` 보존·빈 휴지통 `SHQueryRecycleBinW` 오탐 차단·원격 CPU `GetCurrentCpuUsagePercent()` 실시간 계측·`QuickType` 범위 검증·LAN 로컬 호스트 중복 병합·`%SystemDrive%\GPKI`/Steam 동적 경로 해석 및 구형 ID/중첩 `cmd /c` 정리.
* **v4.81.0 (2026-12-29)**: 실효성 대개편 & WPF 중심 경량화 — 모듈 44개(`표준 32 + 특수 12`) 정예화·New Teams Store 지원, `ScheduleAutoTrimRam` 및 미사용 C++ 익스포트 5종 제거, Live Safepoint(`Registry`+`Privacy` 백업·거짓 Undo 차단) 및 CPU 진단(`0.0%`) 보강, 웹 앱 `[WPF 레이아웃 프리뷰]` 전환.
* **v4.80.17 (2026-12-27)**: 17차 심층 자아성찰 감사 — 진단 결과 실측 집계 교정, `RemoteTlsServer` 수락 루프 `TcpClient` 누수 차단, `.sha256` 사이드카 파일명 바인딩 검증, `cmd.exe /s /c` 인자 파싱 교정, WPF/C++ Notion 스캔·소거 대상 정렬, 웹 잔여 프로필 실측 계산 및 스모크/빌더 버전 동기화.
* **v4.80.16 (2026-12-26)**: 16차 심층 자아성찰 감사 및 데드락 해결 — WPF `OnStartup` 헤드리스 CLI(`--schedule-run`/`--silent`/`--handover-auto`/`--worker-exec`)와 `LiveSafepointService.CreateSnapshot()` `DispatcherSynchronizationContext` 교착을 `Task.Run` 오프로딩으로 해소하고 핵심 Service(`.ConfigureAwait(false)`) 전수 보강.
* **v4.80.15 (2026-12-26)**: 15차 심층 자아성찰 감사 및 오류 6종 수정 — 원격 `apply-preset`의 `Privacy`/`ZeroTrace` 오실행 교정, `account-purge`/`browser-factory-reset` 거짓 성공 차단, `AutoSchedulerService` 무인 스케줄러 `Special` 차단 및 WPF/웹 카운트(`일반 전체 39개`) 통일, 트레이 `NIN_SELECT`/종료 가드 및 업데이트 바인딩 알림 반영.
* **v4.80.14 (2026-12-26)**: 14차 심층 자아성찰 감사 및 오류 8종 수정 — Edge/Chrome 자격증명 `http` 오삭제 격리·아이콘 캐시 정션 가드, TLS 수명 락 동기화, Robocopy 바이트 행 정밀 파싱, 원격 `BatchFreshHandoverAsync` `LogoffDisconnectedSessions`/`CreateSystemRestorePoint` 전파, Windows Temp 정션 안전 삭제, 업데이터 핸들·타이머 정리 및 웹 플릿 모달 커스텀 프리셋 연동.
* **v4.80.1 ~ v4.80.13 (2026-12-26)**: 트레이 고위험 확인 게이트·`HICON` 해제, 커맨더 단일 노드 배치 잠금·텔레메트리 동기화, DPAPI 키 보존, 포터블/설치 모드 판별·`SeShutdownPrivilege` 검증, `cmd.exe` 비괄호 `if`·서비스 미재시작 교정, `build.bat`/`build_dll.bat`/`build.ps1` 빌드 파이프라인 정상화 등 전 영역 1~13차 심층 점검 완료.
* **v4.79.0 ~ v4.80.0 (2026-12-25)**: Central Commander 플릿 인벤토리 영속 저장, 수식 인젝션 방어 CSV/JSON 입출력, 다중 필터·일괄 WOL/그룹 지정, 인라인 노드 편집 모달, Opt-In 자동 갱신(15~120초) 및 WOL 온라인 복귀 감시.
* **v4.77.5 ~ v4.78.1 (2026-12-18 ~ 2026-12-24)**: 분리 보조 워커(`--worker-exec`) & Job Breakaway 격리, 실패 노드 전용 재시도·진단 CSV/JSON 내보내기, 원격 챌린지 중복 차단, 다단계 조상 PID 보호, 읽기 전용 Windows 스모크 테스트 도입.
* **v4.77.1 ~ v4.77.4 (2026-12-12 ~ 2026-12-13)**: 자체·조상 프로세스 트리 및 활성 세션 3중 WTS 보호, 트리 종료(`Kill(true)`) 전면 폐기, `.net` 추출 캐시 보호 및 `WINPURIFY_PROTECTED_PIDS` 전파.
* **v4.77.0 (2026-12-12)**: 새 사용자 환경 초기화(Clean Handover) 대폭 강화 — 사전 준비 상태 실시간 진단 5종, 연결 끊김 타인 세션 열거·자동 로그오프, 선택적 VSS 복원 지점, 패스워드 볼트/VPN·New Outlook/Web Vault·썸네일/PSReadLine 추적 소거, 사후 청정도 스코어(0~100), 역할별 빠른 프리셋 4종 새 계정 마법사 및 CLI/원격/웹/문서 전수 동기화.
* **v4.76.8 (2026-12-11)**: 전수 자아성찰 감사 수정(위험 체크박스 `CanExecute` 재평가, `All` 카테고리 활성 하이라이트, Light/Beige 테마 고대비, 모달 체크박스 줄바꿈, 단일 노드 배치 잠금, `async void` 예외 보호 & 51모듈/CI/문서 전수 동기화).
* **v4.76.7 (2026-12-11)**: WPF·Central Commander·웹 UI 고위험·파괴적 작업 통합 경고 모달 및 명시적 위험 인지 체크박스 확인 게이트 전면 도입.
* **v4.76.6 (2026-12-10)**: 특수 기능 전수 개선·51개 모듈 확장(Brave 공장초기화 추가), Default 프로필 원본 롤백 및 SID ACL 보안, Steam/New Teams/Slack/Epic/AI CLI 정화 확장 & 결과 리포터 연동.
* **v4.76.5 (2026-12-10)**: `보안 · 관제 · 도구` 사이드바 및 관제/계정 정화/하드웨어 검증/GitHub 업데이트 모달 내 중복 버튼·안내 카드·사문화 코드·시뮬레이션 더미 UI 전면 정리.
* **v4.76.4 (2026-12-10)**: 자동 업데이트 시 사용자 확인 후 셀프 업데이트 구조 고도화 (릴리스 `.exe` 자산 게이트, `update_preferences.json`/`localStorage` 선호설정, 건너뛰기/나중에 알림, UI 스레드 마샬링 & 작업 중 보호, UAC 취소 복구, `installer.iss` 중복 실행 차단).
* **v4.76.3 (2026-12-10)**: `CommandResponseDto.FreedBytes` 추가 및 `FirewallService.RemoveRemotePortsFirewallRulesAsync` 비동기 `Task` 반환 교정으로 `CS1061`·`CS4008` 컴파일 오류 수정 및 전수 C# 정합성·버전 동기화.
* **v4.76.2 (2026-12-10)**: `CommanderViewModel.cs` `using System.Collections.Generic;` 누락으로 발생한 `CS0246` 컴파일 오류 수정 및 전체 45개 `.cs` 파일 `using` 정합성·버전 전수 동기화.
* **v4.76.1 (2026-12-09)**: 심층 자아성찰 감사 및 수정 (`HandoverFleetModal` Hook 순서 교정, `ResultsReporterModal` 실패 배지·라이트 테마 대비·재부팅/권고 안내 렌더링, `index.tsx` 실측 실행 통계 모달 전환, 복합 상태 판별 우선순위 교정, 무인 CLI/스케줄러 자동 리포터 기록, `docs/` 및 버전 전수 동기화).
* **v4.76.0 (2026-12-09)**: 통합 실행 결과 리포터(`ResultsReporterService` & `ResultsReporterModal`) 구축 — 클린 인수인계·50모듈 최적화·고속 유지보수·LAN 원격 플릿 이력 영구 저장, 사전 스냅샷, HTML/CSV/JSON/Markdown 내보내기 및 필터/검색 지원.
* **v4.75.5 ~ v4.75.7 (2026-12-09)**: 클린 인수인계 8종 상황별 프리셋·사용자 정의 프리셋·8대 안전/후처리 실행 옵션 연동, 원격툴/AI 토큰/점프리스트 스캐너 분리, Wi-Fi·Startup 보존 2차 검증 오탐 및 원격 커스텀 타깃 누출 수정.
* **v4.75.2 ~ v4.75.4 (2026-12-07)**: CI `npm ci` 정합성 복구, `GitHubUpdateService` 사이드카 인자 수정, 제작자·저작권(AhBiYout)·(주)청운정보시스템 공식 채널 전수 동기화.
* **v4.75.1 (2026-12-07)**: 전수 자아성찰 심층 감사 및 오류 수정 (`RemoteCommanderManager` 서명 GET 보강, Verify-Before-Cache Nonce, Fail-closed DPAPI, `SHA256SUMS` 파일명 일치 검증, `AutoSchedulerService`/`SingleInstanceService` 하드닝, `main.cpp` 복원지점 커밋·뮤텍스, `MainWindow.xaml` `DynamicResource`, `dev-server.js` 50개 모듈 동기화 및 CI 검증 게이트 추가).
* **v4.75.0 (2026-12-07)**: 아키텍처 슬림화·실효성 개편 & 작업실 안전 인수인계 강화 (단일 `WinPurifyPro.exe --commander` 통합 및 Electron/PWA/별도 커맨더 제거, 144→**50개 정선 모듈** 재편 및 플라시보 RAM/부스트 제거·`QuickMaintenance`/`Performance` 프리셋 도입, OneDrive KFM/NTFS `ReparsePoint`/OEM 화이트리스트/탐색기 안전 재시작/`TeardownBenchRemoteAgent` 반영, Opt-In TLS 1.3(:9874) 전용 & Fail-Closed SHA-256 업데이트 강제).
* **v4.74.0 (2026-12-04)**: Clean Handover 4대 영역 고도화 (`OsEnvironment` 작업표시줄/자동실행/활동기록/클립보드 초기화, Wi-Fi/RDP `IncludeWlanReset` 안전 토글, 무셸 3단계 새 로컬 계정 전환 마법사, 사전 드라이런 미리보기 & Live SafePoint 게이트, SHA-256 인증 다이제스트 & 원격 Fleet `DryRunOnly`·CSV/HTML 감사 리포트).
* **v4.73.2 (2026-12-03)**: 3차 심층 감사 수정 (트레이 `CloseToTray` 종료 차단 `_isDisposed` 해제, SemVer `-prerelease`/`+build` 비교 및 다운로드 취소 IOException 처리, Electron `hasInstallerAsset` 자산 게이트·리스너 누수/임시파일 정리·인수 쿼팅 보강, 포터블 `AppEnvironment.IsInstalled` 서비스 등록 격리 및 `{sys}\sc.exe` 절대 경로 호출).
* **v4.73.0 ~ v4.73.1 (2026-12-02)**: 사용자 확인 기반 셀프 업데이트 아키텍처(WPF/Electron/React — PE/SHA-256 무결성 검증, 무소음 교체 `/SELFUPDATE=1` & `--post-update` 자동 재실행), `MainViewModel.Diagnostics.cs` `CS0246` 컴파일 오류 수정 및 `WinPurifyCommander` 트레이 의존성 분리.
* **v4.72.3 ~ v4.72.4 (2026-12-02)**: Native C++ `main.cpp` MSVC `C2065`/`C4190` 수정 및 인스톨러 설치 직후 `ShellExecuteEx 코드 2` 파일 검증 근본 수정.
* **v4.72.2 (2026-12-02)**: 2차 심층 감사 수정 (Native C++ `ExecuteProcessSilent` 타임아웃 회수·다중 Chromium 프로필 소거·동적 드라이브 해석, `SystemPowerService` Tier 3 종료 코드 검증, `LiveSafepointService` 타임아웃/동적 드라이브/길이 가드, ViewModel UI 종료 가드, 공유 `.url` 스코프 가드, `installer.iss` `{sys}\sc.exe` 명시).
* **v4.72.1 (2026-12-02)**: 심층 감사 수정 (고립 바로가기 `includeGlobalPwaAndUrlSweep` 스코프 가드·`IconLocation` 검사·동적 `SystemDrive`, `AccountCredentialPurgeService` 100% 무셸 전환, React 전 모달 스냅샷 복원/초기화 가드, `/docs/` 전면 최신화).
* **v4.72.0 (2026-12-01)**: 브라우저 다중 프로필·`Local State`·잠금 프로세스 트리 완전 소거, `os-shortcuts-cleanup`·`SHChangeNotify` 및 WPF·Commander·React 전 모달 기본값 복원/취소 롤백 도입.
* **v4.71.7 ~ v4.71.9 (2026-12-01)**: 전 영역 카드·게이지·Commander `IsDetailTooltipEnabled` 조건부 상세 설명 툴팁 토글 통일 및 Inno Setup `Verb: "runas"` UAC Error 740 해결.
* **v4.71.4 ~ v4.71.6 (2026-11-29)**: `LiveSafepointService` 35초 비동기 파이프 드레인 타임아웃, `build_dll.bat` CI CRLF/자동 빌드, 앱 시작 시 전체 체크박스 기본 해제(`false`) 및 30개 모듈 멱등성 보완.
* **v4.71.3 (2026-11-29)**: 전방위 보안·안정성 심층 감사 반영 (원격 Nonce/Challenge 바인딩·루프백 CORS·2MB 상한·GitHub HTTPS 제한·네이티브 OOB/IP/문자열 살균·ViewModel `try/finally`·인스톨러 UAC `shellexec` 및 TCP 9874 방화벽 규칙·144모듈 표기 통일).
* **v4.71.2 (2026-11-28)**: Clean Handover 다중 사용자·브라우저 프로필 소거 고도화, Re-scan 무결성 검증 및 Electron IPC 연동 강화.
* **v4.63.3 (2026-11-01)**: 원격 관제 REST API 동적 시계 오차 보정(`_clientClockOffsets`) 및 HTTP 401 5대 실패 사유 진단 로깅.
* **v4.63.1 (2026-11-01)**: 다크 테마 ComboBox 드롭다운 테마 선택 항목 가시성(흰색 배경 위 흰색 폰트) 결함 수정, 전용 `ThemeComboBoxStyle` 커스텀 템플릿 신설.
* **v4.63.0 (2026-11-01)**: 글로벌 뮤텍스 락 제거, 고유 프로세스 ID(PID+GUID) 기반 다중 인스턴스 및 Central Commander 동시 실행 전면 허용, 트레이 uID 동적 격리.
* **v4.62.3 (2026-11-01)**: 시작 시퀀스 UI 비차단 비동기 예열 및 디스패처 워치독 기반 화면 표시(Visible) 절대 보장 체계 도입.
* **v4.62.2 (2026-11-01)**: 메인 윈도우 XAML InverseBoolConverter 리소스 키 결함 수정 및 App.xaml 전역 사전 등록.
* **v4.60.0 (2026-11-01)**: Recharts 기반 누적 디스크 회수(GB) & 최적화 효율 지수(%) 텔레메트리 대시보드 탑재, 구글 블로거 포스팅용 공식 문서 생성 파이프라인 완성.
* **v4.59.0 (2026-11-01)**: Recharts 144개 모듈 실시간 탐색 I/O 스트림 영역 차트, 카테고리 공간 회수 막대 차트 및 정화 상태 도넛 차트 구현.
* **v4.58.0 (2026-11-01)**: GitHub Actions Node.js 22 LTS 런타임 최신화, .gitignore 로컬 푸시 스크립트 제외 규칙 및 Inno Setup 무소음 방화벽 사전 등록 강화.
* **v4.57.0 (2026-11-01)**: Recharts 라이브러리 신규 설치 및 시각화 데이터 연동 체계 수립.
* **v4.56.4 (2026-11-01)**: 프로젝트 전반 소속 표기 및 cisnet.co.kr 도메인 완전 Clean-up, WinPurify Pro 단독 브랜딩 확립.
* **v4.56.3 (2026-10-31)**: 센트럴 커맨더 최적화 프로필 시각 가독성 개선 (고대비 사이언/블루 `#38BDF8` 적용).
* **v4.56.2 (2026-10-31)**: Native C++ Core (`main.cpp`) 중복 함수 정의 (`error C2084`) 제거 및 MSVC 빌드 완벽 정상화.
* **v4.56.1 (2026-10-31)**: Native C++ Core 구문 오류 수정 및 11개 C++ Export API 링크 정상화.
* **v4.56.0 (2026-10-23)**: 144개 전수 모듈 실시간 스캔 진행률 대시보드 및 발견 사항 종합 요약 보고서 엔진 구축.
* **v4.55.0 (2026-10-18)**: 달라진 하드웨어 스펙 검증 센터 및 5대 검증 규칙 (`WPP-RULE-HW-2026-V1`) 탑재.
* **v4.54.0 (2026-10-09)**: 비동작 모바일 APK/iOS 빌드 설정 전면 제거 및 Windows PC 전용 64비트 플랫폼 단권화.
* **v4.53.0 (2026-10-09)**: GitHub Releases 기반 실시간 자동 업데이트 검사 및 1-Click 업데이트 알림 팝업창 구현.

---

# [10] 추천 태그 (Recommended Tags)

> **[태그 제약 조건 준수]**: 한글/영어 혼용, 20개 이하, 총 200글자 이내

WinPurifyPro, Windows11최적화, PC최적화, 레지스트리청소, 컴퓨터속도빠르게, C++네이티브, AhBiYout, SystemCleaner, PCPerformance, WindowsOptimizer, RegistryCleaner, SpeedUpPC
