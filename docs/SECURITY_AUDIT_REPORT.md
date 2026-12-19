# 🛡️ WinPurify Pro - 종합 보안 점검 및 아키텍처 강화 보고서
# (Security Audit & Vulnerability Assessment Report)

> **문서 버전**: `v4.77.6`  
> **최종 점검 일자**: 2026-12-18  
> **점검 대상**: WinPurify Pro 코어 엔진(`FreshHandoverService`, `HandoverPolicyService`, `ResultsReporterService`, `AccountCredentialPurgeService`, `LiveSafepointService`, `GitHubUpdateService`, `AutoSchedulerService`, `SingleInstanceService`), 원격 에이전트(`RemoteAgentService`, `RemoteCommanderManager`, `RemoteTlsServer`, `RemoteAuthValidator`), 키 볼트(`ClusterSecurityVault`), 인스톨러(`installer.iss`), 웹 UI/개발 서버(`index.tsx`, `ResultsReporterModal.tsx`, `dev-server.js`), C++ 네이티브 코어(`PurifyEngineCore.dll`)  
> **개발 총괄**: AhBiYout  
> **소속회사**: (주)청운정보시스템 ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))  
> **공식 링크**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

---

## 📌 1. 개요 및 점검 목적 (Executive Summary)

WinPurify Pro(`v4.77.6`)는 PC 양도·초기화를 위한 **이전 사용자 프로필·연결 끊김 세션 자동 로그오프 및 로그인/볼트/VPN/OS 추적 완전 소거(Clean Handover)** 기능과 **분리 보조 워커(`--worker-exec`) + Windows Job-Breakaway/Process-Group 격리 실행 아키텍처(`IsolatedWorkerService`)**, **명령 실행 전 자체 종료·트리 종료·`.net` 캐시 파괴 차단 가드**, **사전 준비 상태 진단(5종 체크) · 사후 청정도 스코어링**, Opt-In LAN 원격 관제 시스템(**TLS 9874 / UDP 9871**, 평문 9870 폐지), **Fail-Closed SHA-256 무결성 검증 셀프 업데이트**, **최소 권한 SID ACL + `LocalSystem` 차단 기반 Default 프로필 복제/롤백**, **WPF·Central Commander·웹 전반의 고위험 작업 통합 경고 및 명시적 위험 인지 체크박스 확인 게이트**, 그리고 **다중 포맷 통합 실행 결과 리포터(`ResultsReporterService`)**를 제공합니다. 본 보고서는 통합 WPF + C++ 네이티브 + Web UI 전 영역에 대한 심층 감사 결과와 적용된 방어 체계를 기록합니다.

---

## 🔍 2. 핵심 보안 통제 및 조치 내역 (v4.69.0 ~ v4.75.1)

### ✅ 1. 클러스터 키 암호화 볼트 및 평문 비밀키 전송 전면 차단
- **적용 위치**: `Services/ClusterSecurityVault.cs`, `Services/RemoteAuthValidator.cs`, `src/securityVault.ts`
- **구현 내용**:
  - 하드코딩된 기본 클러스터 키를 완전 제거하고, 최초 구동 시 `RandomNumberGenerator`로 256-bit 암호학적 난수 키(`WPP-STD-...`)를 생성합니다.
  - C# 에이전트/커맨더는 `%ProgramData%\WinPurifyPro\Vault\cluster.key.dpapi`에 Windows **DPAPI (`DataProtectionScope.LocalMachine`) + `SYSTEM`/`BUILTIN\Administrators` 최소 권한 ACL**로 암호화 저장하며, **`v4.75.1`에서 `TryProtectBytesDpapi` Fail-Closed 가드를 도입해 DPAPI 암호화 실패 시 평문 기록을 원천 차단하고 PIN 상한(100000~999999) 및 지문 저장소 스레드 잠금을 보강**했습니다.
  - 요청 본문에 평문 `secretKey` 필드가 포함된 경우 `RemoteAuthValidator`가 `[plaintext_secret_deprecated]`로 즉시 `401 Unauthorized` 차단합니다.

### ✅ 2. Opt-In TLS 1.2/1.3 (TCP:9874) 전용화 · 평문 HTTP 9870 영구 폐지 · Teardown 자동 철수 (`v4.75.0` 강화)
- **적용 위치**: `Services/RemoteTlsServer.cs`, `Services/RemoteAgentService.cs`, `Services/FirewallService.cs`, `Services/FreshHandoverService.cs`, `installer.iss`
- **구현 내용**:
  - 평문 HTTP `TCP 9870` 수신기를 완전히 제거하고 ECDSA P-256 **TLS 1.2/1.3 (TCP 9874)**만 허용합니다.
  - `DefaultRemoteAgentEnabled = false` 및 `installer.iss` `openremoteport` 기본 `unchecked` 정책을 적용해 사용자가 명시적으로 Opt-In 한 경우에만 방화벽 포트와 Windows 서비스가 열립니다. 업그레이드 설치 시 레거시 `TCP 9870` / `WinPurifyCommander` 방화벽 규칙을 자동 삭제합니다.
  - 최초 연결 시 서버 인증서의 SHA-256 지문을 로컬 `trusted_nodes.json`에 기록(**TOFU**)하며 지문 변조 시 즉시 차단하고, 6자리 일회용 PIN 페어링(`POST /api/v1/auth/pair`)은 암호화된 TLS 채널 또는 루프백(`127.0.0.1`)에서만 허용합니다.
  - PC 인수인계 완료 시 **`TeardownBenchRemoteAgent`**가 작업실 원격 에이전트 서비스, 방화벽 규칙 및 클러스터 페어링 흔적을 깔끔히 철수해 출고 PC에 상시 포트가 남지 않도록 보장합니다.

### ✅ 3. Challenge-Response 페이로드 바인딩 + Verify-Before-Cache Nonce + TLS 헤더 검증 (`v4.71.3` ~ `v4.75.1` 강화)
- **적용 위치**: `Services/RemoteAuthValidator.cs`, `Services/RemoteAgentService.cs`, `Services/RemoteTlsServer.cs`, `Services/RemoteCommanderManager.cs`
- **구현 내용**:
  - Challenge-Response 서명 검증에서 본문과 명령 타입이 결합되지 않는 서명 후보를 제거하여 타 명령 재사용 가능성을 차단했으며, `RemoteCommanderManager.CreateSignedGetRequest`로 `GET` 텔레메트리 서명 규격을 일원화했습니다.
  - 모든 일반 HMAC 배치·텔레메트리 요청에 `X-WinPurify-Nonce` 헤더(최소 8자, 공백 불허)를 필수로 강제하고, **`v4.75.1`에서 타임스탬프와 HMAC-SHA256 서명 검증이 모두 성공한 뒤에만 리플레이 캐시에 Nonce를 기록**하도록 교정해 미인증 패킷에 의한 캐시 오염을 차단했습니다.
  - `RemoteTlsServer`는 `O(n)` 헤더 탐색, `\n\n` 개행 호환, 잘못된/2MB 초과 요청에 대한 명시적 `400 / 413` 거부 응답, `ExtraHeaders` 제어문자·개행 살균(`SanitizeHeaderToken`), 정밀 루프백 CORS 검증을 적용합니다.

### ✅ 4. OS 자격증명 `CredFree` 예외 안전성 & 100% 무셸(Shell-Free) 실행 (`v4.72.1` 강화)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/AccountCredentialPurgeService.cs`, `Services/LiveSafepointService.cs`, `Services/RemoteAgentService.cs`
- **구현 내용**:
  - `AccountCredentialPurgeService`의 `CredEnumerateW` 네이티브 포인터 해제를 `try/finally`로 보장해 예외 발생 시에도 `CredFree`가 누락되지 않도록 했으며, 열거와 삭제(`CredDeleteW`)를 2단계로 분리했습니다.
  - `ProcessStartInfo.ArgumentList` 직접 인자 전달(`RunDirectProcess`) 및 .NET 직접 API(Teams `LocalCache`, Steam `ssfn*`, `.ssh/id_*`)로 셸 인젝션을 원천 차단했습니다.
  - `LiveSafepointService`는 비동기 파이프 드레인 + 35초 프로세스 트리 타임아웃 가드 및 `reg.exe import/export` `ArgumentList` 직접 인자 전달 방식으로 동작합니다.

### ✅ 5. 자기 보호 · OneDrive KFM 보호 · NTFS Junction 차단 · OEM 자동실행 화이트리스트 (`v4.75.0` 강화)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/HandoverPolicyService.cs`, `installer.iss`
- **구현 내용**:
  - `WinPurify Pro` 실행 디렉터리, `%ProgramData%\WinPurifyPro`, 시스템 드라이브 루트, `Windows`, `ProgramFiles`, `ProgramFiles(x86)`, 시스템 보호 프로필(`Public`, `Default`, `Default User`, `All Users`, `defaultuser0`, `WDAGUtilityAccount`) 및 현재 로그인 사용자 홈 루트 자체 삭제를 차단합니다.
  - **OneDrive Known Folder Move(KFM) 리디렉션 가드**: 바탕화면/문서/사진 등 개인 폴더가 OneDrive KFM으로 리디렉션된 경우 클라우드 동기화 폴더 파손을 차단하고 안전 경고를 기록합니다.
  - **OEM 유틸리티 화이트리스트 & 탐색기 루프 방지**: `HKCU\...\Run` 정리 시 Realtek·Intel·AMD·NVIDIA·삼성/LG/ASUS/Lenovo/HP/Dell·Logitech 등 OEM 유틸리티를 보존하며, `RestartExplorerSafely` 실패 임계치 가드로 탐색기 무한 재시작 루프를 차단합니다.
  - `IsReparsePointPath` 및 C++ `FILE_ATTRIBUTE_REPARSE_POINT` 검사로 NTFS 정션·심볼릭 링크 내부 재귀 삭제를 막으며, 잠금 파일은 하위 파일 먼저·상위 폴더 나중(Bottom-Up)으로 `PendingFileRenameOperations`에 등록합니다.

### ✅ 6. Native C++ · 업데이터 · 스케줄러 · 단일 인스턴스 경계 검증 (`v4.75.0` ~ `v4.75.1` 강화)
- **적용 위치**: `main.cpp`, `Services/NativeEngineService.cs`, `Services/GitHubUpdateService.cs`, `Services/AutoSchedulerService.cs`, `Services/SingleInstanceService.cs`, `Services/SystemTrayService.cs`, `Services/WindowsServiceHost.cs`
- **구현 내용**:
  - `main.cpp` `VerifyCommanderPayloadNative` 64자 `strnlen` OOB 가드, `ExecuteProcessSilent` 타임아웃 회수, `CreateNativeRestorePoint` 2단계(`100→101`) 커밋, `CalculateCpuLoadNative` `std::mutex` 스레드 동기화를 적용했습니다.
  - **Fail-Closed SHA-256 업데이트 (`v4.75.1`)**: `GitHubUpdateService`는 모든 `3xx` 리다이렉트 홉에서 `https://` + GitHub 공식 호스트를 검증하고, 다중 라인 `SHA256SUMS`에서 대상 파일명이 정확히 일치하는 체크섬만 신뢰하며 Digest 누락·불일치 시 업데이트를 즉시 거부(Fail-closed)하고 `MZ` PE 헤더 및 최소 용량(`>= 512 KB`)을 대조합니다.
  - **`AutoSchedulerService` & `SingleInstanceService` (`v4.75.1`)**: 스케줄 프로필 Allowlist·모듈 ID 정규식·실행 경로 따옴표 차단·시간 값 클램핑, `/profile-sync` 시 `SystemDirectory\cmd.exe` 명시 및 종료 코드 검증, 프로세스 핸들 `try/finally` 해제 및 창 타이틀 필터링을 적용했습니다.
  - `WindowsServiceHost.EnsureServiceRegisteredAsync`는 `AppEnvironment.IsInstalled`일 때만 `System32\sc.exe`를 호출하며, `SystemTrayService.Dispose()`는 `_isDisposed` 플래그로 `CloseToTray` 종료 차단을 방지합니다.

### ✅ 7. 웹 개발 서버(`dev-server.js`) 경로 격리, Origin/CSRF 및 페이로드 보호
- **적용 위치**: `dev-server.js`
- **구현 내용**:
  - 정적 파일 서빙 시 `decodeURIComponent` 예외 및 NULL 바이트 차단, `path.resolve` + `rootDir + path.sep` 경계 확인으로 경로 순회를 차단하며 도트파일(`.git`, `.env`) 및 C#/C++ 소스 노출을 차단합니다.
  - `readBody` 본문 상한 1MB 제한 및 `Sec-Fetch-Site: cross-site` API 호출 거부를 적용합니다.

### ✅ 8. 무셸 새 로컬 계정 생성 보안 · Dry-Run 사전 검증 & SHA-256 감사 증적 (`v4.74.0`)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/HandoverPolicyService.cs`, `ViewModels/MainViewModel.Handover.cs`, `src/handoverData.ts`, `src/components/HandoverAccountWizardModal.tsx`
- **구현 내용**:
  - `^[a-zA-Z0-9._-]{2,20}$` 계정명 Allowlist, 끝 점(`.`) 및 Windows 예약 계정 차단, `net.exe` `ArgumentList` 실행, `S-1-5-32-544` SID 조회를 적용하며 비밀번호는 메모리·로그·디스크 어디에도 영구 저장하지 않습니다.
  - Fleet CSV 수식 인젝션 방어(`=`, `+`, `-`, `@`, `\t`, `\r` 이스케이프) 및 canonical `VerificationDigest` (SHA-256)를 생성합니다.

### ✅ 9. 통합 실행 결과 리포터 출력 살균 · 로컬 격리 · 실측 텔레메트리 · Default 프로필 SID ACL & 고위험 확인 게이트 (`v4.76.0` ~ `v4.76.8`)
- **적용 위치**: `Services/ResultsReporterService.cs`, `Models/ReporterModels.cs`, `Services/RemoteAgentService.cs`, `Services/RemoteCommanderManager.cs`, `src/reporterData.ts`, `src/components/ResultsReporterModal.tsx`, `index.tsx`
- **구현 내용**:
  - **로컬 완결 저장 & 이력 상한 관리**: 모든 실행 결과 리포트는 외부 서버 전송 없이 `%LocalAppData%\WinPurifyPro\execution_reports_history.json` 및 브라우저 `localStorage`에만 최대 50건 상한으로 저장되며, `v4.76.6`에서 로컬 계정 정화·Default 프로필 동기화/롤백 및 원격 특수 작업까지 자동 기록합니다.
  - **내보내기 데이터 안전 변환**: HTML 리포트 내 모든 파일명·경로·진단 메시지에 `WebUtility.HtmlEncode` / `escapeHtml`을 일관 적용하고, CSV 내보내기 시 UTF-8 BOM과 함께 `=`, `+`, `-`, `@`, `\t`, `\r` 접두 문자를 무해화하며, Markdown 코드/테이블 구조 분리를 유지합니다.
  - **Default 프로필 동기화/롤백 최소 권한 SID ACL & Challenge 보호 (`v4.76.6`)**: `LocalSystem`(`S-1-5-18`) 컨텍스트 실행 차단 가드, `%SystemDrive%` 동적 경로, `reg save &&` 단락 평가, 최소 권한 SID ACL(`*S-1-5-18`, `*S-1-5-32-544`, `*S-1-5-32-545`), 백업 기반 원본 롤백(`/api/v1/batch/profile-restore`) 및 `ProfileSync`/`ProfileRestore`/`BrowserFactoryReset` Challenge-Response 서명을 적용했습니다.
  - **고위험·파괴적 작업 통합 경고 및 명시적 확인 게이트 (`v4.76.7` ~ `v4.76.8`)**: WPF(`IsRiskConfirmModalOpen`, `IsHandoverRiskAcknowledged`, `IsDefaultProfileRiskAcknowledged` + `CommandManager.InvalidateRequerySuggested()` 실시간 재평가), Central Commander(`IsFleetRiskConfirmOpen`, 15종 일괄/단일 위험 명령 + 단일 노드 배치 잠금 가드), Web UI(`riskConfirmModal`, `HandoverWorkspace` `riskAck`, `HandoverFleetModal` `fleetRiskAck`) 전반에 위험 등급·영향 대상·세이프포인트 한계 안내 및 체크박스 기반 확인 게이트를 적용하고 `async void` 예외 가드까지 보강해 안정성을 확보했습니다.
  - **실측 기반 실행 통계**: 웹 텔레메트리 요약 모달이 정적 샘플 수치 대신 실제 누적된 `executionReports` 이력만 집계하도록 정비했습니다.

### ✅ 10. 자기·조상 프로세스 트리, `.NET` 런타임 캐시 및 활성 Windows 세션 강제 종료 원천 차단 (`v4.77.1` ~ `v4.77.2`)
- **적용 위치**: `Services/ProcessSafetyHelper.cs`, `Services/MultiEngineDispatcher.cs`, `Services/FreshHandoverService.cs`, `Services/AccountCredentialPurgeService.cs`, `Services/RemoteAgentService.cs`, `Services/NativeEngineService.cs`, `Services/SystemTrayService.cs`, `TaskDataSeeder.cs`, `main.cpp`, `modules.manifest.json`
- **구현 내용**:
  - **조상 PID 역추적 & 트리 종료(`/T`) 폐기 + `WINPURIFY_PROTECTED_PIDS` 전파**: `CreateToolhelp32Snapshot`으로 `WinPurifyPro.exe` 및 동반 `WinPurify*` 인스턴스의 전체 부모·조상 프로세스(PowerShell/pwsh/cmd/VS Code/Cursor/터미널 등), 전체 실행 경로 일치 프로세스, 확장된 OS/셸/보안 블랙리스트를 보호하고, `MultiEngineDispatcher`가 하위 CLI/PowerShell 프로세스에 `WINPURIFY_PROTECTED_PIDS`를 주입해 원시 `taskkill` 우회 제거와 함께 `seq 40~44, 46~49, 51`의 자체 종료 위험을 차단했습니다.
  - **`.NET` 단일 파일 추출 캐시(`.net`) & Temp 자기 보호 통일 (`v4.77.2`)**: C++ `ExecuteQuickMaintenance(3)`, C# 폴백, `FreshHandoverService.IsPathProtected`, `modules.manifest.json`(`seq 35~36`) 및 `TaskDataSeeder.cs`에서 `.net` 캐시, `WinPurify*` 업데이트/로그 파일 및 실행 경로 삭제를 차단하고 `SystemTrayService`의 `TaskbarCreated` 트레이 복구 및 비동기 타이머/메뉴 `try/catch`를 보강했습니다.
  - **Win32 WTS 3중 검증 세션 로그오프**: `WTSEnumerateSessionsW` · `WTSQuerySessionInformationW` · `WTSLogoffSession`을 사용해 `SessionId != currentSessionId`, `State == WTSDisconnected`, 타인 사용자 여부를 실행 직전까지 재검증해 활성 데스크톱 세션의 오인 로그오프를 방지합니다.
  - **C++ Restart Manager 방어**: `UnlockAndForceDeleteFile` 및 `case 16` 선행 종료에서도 조상 PID, `WinPurify*`, `RmCritical(1000)`, `RmService(3)`, `QueryFullProcessImageNameW` 전체 경로 및 핵심 OS/셸/IDE 이미지를 필터링해 잠금 해제 중 호스트 앱 종료를 막았습니다.

---

## 📦 3. 서드파티 패키지 감사 현황 (Dependency Audit Status)

- **웹 프론트엔드 런타임 번들(`react`, `react-dom`, `d3`, `recharts`, `lucide-react`, `esbuild`)**: 알려진 취약점 **0건**.
- **`devDependencies` 대폭 슬림화 (`v4.75.0`)**: `electron`, `electron-builder` 의존성 패키지를 `package.json`에서 완전 제거해 관련 빌드 체인 취약점 권고 19건을 일괄 해소했습니다.

---

## 📋 4. 종합 평가 (Summary)

- **보안 및 무결성 상태**: **PASS (Opt-In Zero-Trust TLS 9874 + Fail-Closed SHA-256 + DPAPI + KFM/OEM/ReparsePoint 보호 + Win32/C++ 경계 검증 아키텍처 확립)**
- 상세 검증 시나리오 및 릴리스 변경 내역은 [`docs/PATCH_NOTES.md`](./PATCH_NOTES.md)에서 확인할 수 있습니다.
