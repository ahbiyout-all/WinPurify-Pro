# 🛡️ WinPurify Pro - 종합 보안 점검 및 아키텍처 강화 보고서
# (Security Audit & Vulnerability Assessment Report)

> **문서 버전**: `v4.74.0`  
> **최종 점검 일자**: 2026-12-04  
> **점검 대상**: WinPurify Pro 코어 엔진(`FreshHandoverService`, `HandoverPolicyService`, `AccountCredentialPurgeService`, `LiveSafepointService`, `GitHubUpdateService`), 원격 에이전트(`RemoteAgentService`, `RemoteTlsServer`, `RemoteAuthValidator`), 키 볼트(`ClusterSecurityVault`), 인스톨러(`installer.iss`), Electron IPC(`electron-ipc-shared.js`), 웹 개발 서버(`dev-server.js`), C++ 네이티브 코어(`PurifyEngineCore.dll`)  
> **개발 총괄**: AhBiYout  
> **공식 링크**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

---

## 📌 1. 개요 및 점검 목적 (Executive Summary)

WinPurify Pro(`v4.74.0`)는 PC 양도·초기화를 위한 **이전 사용자 프로필 및 로그인 세션 완전 소거(Clean Handover)** 기능과 사내/작업실 LAN 원격 관제 시스템(**TLS 9874 / HTTP 9870 / UDP 9871**), 그리고 **사용자 확인 기반 무결성 검증 셀프 업데이트**를 제공합니다. 본 보고서는 인증·키 보관, 원격 명령 검증, 파일시스템 및 자격증명 소거 안전성, 네이티브 C++ 경계 검증, 자동 업데이터 및 인스톨러 전 영역에 대한 심층 감사 결과와 적용된 방어 체계를 기록합니다.

---

## 🔍 2. 핵심 보안 통제 및 조치 내역 (v4.69.0 ~ v4.74.0)

### ✅ 1. 클러스터 키 암호화 볼트 및 평문 비밀키 전송 전면 차단
- **적용 위치**: `Services/ClusterSecurityVault.cs`, `Services/RemoteAuthValidator.cs`, `electron-ipc-shared.js`, `src/securityVault.ts`
- **구현 내용**:
  - 하드코딩된 기본 클러스터 키를 완전 제거하고, 최초 구동 시 `RandomNumberGenerator`로 256-bit 암호학적 난수 키(`WPP-STD-...`)를 생성합니다.
  - C# 에이전트/커맨더는 `%ProgramData%\WinPurifyPro\Vault\cluster.key.dpapi`에 Windows **DPAPI (`DataProtectionScope.LocalMachine`) + `SYSTEM`/`BUILTIN\Administrators` 최소 권한 ACL**로 암호화 저장합니다.
  - Electron 데스크톱 콘솔은 OS 키체인/DPAPI 기반 **`safeStorage`**로 클러스터 키를 암호화 저장합니다.
  - 요청 본문에 평문 `secretKey` 필드가 포함된 경우 `RemoteAuthValidator`가 `[plaintext_secret_deprecated]`로 즉시 `401 Unauthorized` 차단합니다.

### ✅ 2. Zero-Config TLS 1.2/1.3 (TCP:9874) + TOFU 인증서 피닝 + 6자리 PIN 페어링
- **적용 위치**: `Services/RemoteTlsServer.cs`, `Services/RemoteAgentService.cs`, `electron-ipc-shared.js`, `installer.iss`
- **구현 내용**:
  - 에이전트 기동 시 ECDSA P-256 자체 서명 X.509 인증서를 생성하고 **TCP 9874 HTTPS(TLS 1.2/1.3)** 수신기를 기본 활성화하며, 인스톨러 방화벽 규칙에도 TCP 9874 인바운드/아웃바운드 예외가 자동 등록됩니다.
  - 최초 연결 시 서버 인증서의 SHA-256 지문을 로컬 `trusted_nodes.json` / `trusted-nodes.json`에 기록(**TOFU**)하며, 이후 지문이 변조될 경우 즉시 연결을 차단합니다.
  - 6자리 일회용 페어링 PIN(`POST /api/v1/auth/pair`)은 암호화된 TLS 채널 또는 루프백(`127.0.0.1`)을 통해서만 허용됩니다.

### ✅ 3. Challenge-Response 페이로드 바인딩 + 필수 Nonce/타임스탬프 바인딩 (`v4.71.3` 강화)
- **적용 위치**: `Services/RemoteAuthValidator.cs`, `Services/RemoteAgentService.cs`, `Services/RemoteTlsServer.cs`, `electron-ipc-shared.js`
- **구현 내용**:
  - Challenge-Response 서명 검증에서 본문과 명령 타입이 결합되지 않는 서명 후보(`candidate3`)를 제거하여 Challenge 서명의 타 명령 재사용 가능성을 차단했습니다.
  - 모든 일반 HMAC 배치 명령(`POST /api/v1/batch/*`)에 `X-WinPurify-Nonce` 헤더(최소 8자)를 필수로 강제(`missing_nonce` 거부)하고, JSON 본문의 `Nonce`/`Timestamp`가 HTTP 헤더와 일치하지 않을 경우(`nonce_mismatch`, `timestamp_mismatch`) 즉시 `401` 거부합니다.
  - Nonce 재생 방지 캐시 보존 주기를 시계 허용 오차(300초)보다 긴 360초로 확장했습니다.
  - CORS `Origin` 검사 시 부분 문자열(`Contains("localhost")`) 대신 `Uri.TryCreate` 기반 정밀 루프백 호스트 검증(`IsAllowedLoopbackOrigin`)을 적용하고, HTTP `HttpListener` 수신 본문을 2MB로 제한(`413 Payload Too Large`)했습니다.

### ✅ 4. OS 자격증명 `CredFree` 예외 안전성 & 100% 무셸(Shell-Free) 실행 (`v4.72.1` 강화)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/AccountCredentialPurgeService.cs`, `Services/LiveSafepointService.cs`, `Services/RemoteAgentService.cs`
- **구현 내용**:
  - `AccountCredentialPurgeService`의 `CredEnumerateW` 네이티브 포인터 해제를 `try/finally`로 보장해 예외 발생 시에도 `CredFree`가 누락되지 않도록 했으며, 열거와 삭제(`CredDeleteW`)를 2단계로 분리했습니다.
  - `v4.72.1`에서 `AccountCredentialPurgeService`의 잔여 `cmd.exe /c` 호출(`SafeExecuteCli`)을 전면 제거하고, `ProcessStartInfo.ArgumentList` 직접 인자 전달(`RunDirectProcess`) 및 .NET 직접 API(Teams `LocalCache`, Steam `ssfn*`, `.ssh/id_*`)로 전환했습니다.
  - `LiveSafepointService`는 비동기 파이프 드레인 + 35초 프로세스 트리 타임아웃 가드 및 `reg.exe import/export` `ArgumentList` 직접 인자 전달 방식으로 동작합니다.
  - 원격 `/browser-factory-reset` 및 `/zero-trace-reset`에서도 `cmd.exe /c` 셸 실행 없이 직접 API 및 `ArgumentList`를 사용하며, SID 정리는 정규식(`^S-1-5-21-\d+(-\d+)+$`) 검증을 거칩니다.

### ✅ 5. 자기 보호(`IsPathProtected`), NTFS Junction 차단, 바로가기 스코프 및 재부팅 예약 가드 (`v4.72.2` 강화)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/HandoverPolicyService.cs`, `electron-ipc-shared.js`, `installer.iss`
- **구현 내용**:
  - C# 및 Electron 소거 엔진 모두 현재 `WinPurify Pro` 실행 디렉터리, `%ProgramData%\WinPurifyPro`, `ProgramData`, `userData`, 동적 시스템 드라이브 루트(`%SystemDrive%\`, `/`), `Windows`, `ProgramFiles`, `ProgramFiles(x86)`, 시스템 보호 프로필(`Public`, `Default`, `Default User`, `All Users`, `defaultuser0`, `WDAGUtilityAccount`) 및 현재 로그인 사용자 홈 루트 자체 삭제를 차단합니다.
  - `v4.72.0`~`v4.72.2`에서 공유 위치(`Public\Desktop`, `ProgramData\...\Programs`) 바로가기 정리 시 `WinPurify` 자기 보호, `os-shortcuts-cleanup`·브라우저 토큰·삭제 프로필 루트 기준 스코프 가드(`includeGlobalPwaAndUrlSweep`) 및 공유 `.url` HTTP/고립 아이콘 필터를 적용해 정상 사용자 바로가기/게임 링크 오삭제를 차단했습니다.
  - C# `IsReparsePointPath`, Electron `isSymbolicLink()` 및 Native C++ `FILE_ATTRIBUTE_REPARSE_POINT` 검사로 NTFS Junction 및 심볼릭 링크 내부로 재귀 탐색/삭제하지 않도록 방어합니다.
  - 잠금 파일은 하위 파일 먼저·상위 폴더 나중의 상향식 순서로 `PendingFileRenameOperations`에 등록하며, `installer.iss` 서비스 제어는 `{sys}\sc.exe` 명시 경로를 사용합니다.

### ✅ 6. Native C++ DLL 경계·타임아웃 검증, 상수 시간 HMAC 폴백 & 자동 업데이트 URL Allowlist (`v4.72.2` 강화)
- **적용 위치**: `main.cpp`, `Services/NativeEngineService.cs`, `Services/GitHubUpdateService.cs`, `Services/RemoteExecutionAuditService.cs`
- **구현 내용**:
  - `main.cpp`의 `VerifyCommanderPayloadNative`에 `strnlen(expectedSignatureHex, 65) != 64` 검사와 `(unsigned char)` 캐스팅을 추가해 짧은 서명 입력 시 메모리 초과 읽기를 원천 차단했고, `ExecuteProcessSilent` 타임아웃 시 `TerminateProcess`로 고아 프로세스를 즉시 회수합니다.
  - `SendMagicPacketNative` 및 C# WOL 폴백에 포트 범위(`1..65535`)와 IPv4 구문(`inet_pton`/`IPAddress.TryParse`) 검증을 추가했고, `CreateNativeRestorePoint` PowerShell 폴백 설명 문자열에서 메타문자(`\r`, `\n`, `"`, `;`, `$`, `` ` ``)를 살균하고 길이를 120자로 제한했습니다.
  - C# HMAC 검증 폴백은 `CryptographicOperations.FixedTimeEquals` 상수 시간 비교로 전환했고, `GitHubUpdateService` 다운로드 URL은 HTTPS + 공식 GitHub 도메인(`github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `api.github.com`)만 허용하도록 검증합니다.

### ✅ 7. 웹 개발 서버(`dev-server.js`) 경로 격리, Origin/CSRF 및 페이로드 보호
- **적용 위치**: `dev-server.js`
- **구현 내용**:
  - 정적 파일 서빙 시 `decodeURIComponent` 예외 및 NULL 바이트 차단, `path.resolve` + `rootDir + path.sep` 경계 확인으로 경로 순회를 차단하며 도트파일(`.git`, `.env`) 및 C#/C++ 소스 노출을 차단합니다.
  - `readBody` 본문 상한 1MB 제한 및 `Sec-Fetch-Site: cross-site` API 호출 거부를 적용합니다.

### ✅ 8. 사용자 확인 셀프 업데이트 무결성 검증 & 포터블 서비스 격리 (`v4.73.0` ~ `v4.73.2` 강화)
- **적용 위치**: `Services/GitHubUpdateService.cs`, `electron-ipc-shared.js`, `index.tsx`, `Services/SystemTrayService.cs`, `Services/WindowsServiceHost.cs`, `installer.iss`
- **구현 내용**:
  - **2단계 사용자 승인 의무화**: 신규 릴리스 감지 시 즉시 덮어쓰기나 앱 종료를 수행하지 않고, 패키지 크기·SHA-256 다이제스트·적용 모드를 노출한 뒤 명시적 확인 패널 승인 시에만 다운로드를 진행합니다.
  - **리다이렉트 전수 검증 & PE/SHA-256 대조**: `AllowAutoRedirect = false` 상태에서 최초 요청 및 모든 `3xx` 리다이렉트 홉(최대 6회)을 `https://` + GitHub 공식 호스트 allowlist로 검증하고, `%TEMP%\WinPurifyPro_Updates`에 `.part`로 수신 후 최소 용량(`>= 512 KB`), `MZ` PE 헤더, GitHub Release `digest`(`sha256:`)를 대조한 뒤에만 실행합니다.
  - **HTML 스푸핑·트레이 종료·포터블 서비스 보호**: React/Electron UI에서 `hasInstallerAsset` 플래그로 `.exe` 자산이 없는 릴리스 HTML 페이지 오인 다운로드를 차단하고, `SystemTrayService.Dispose()`가 `_isDisposed`/`CloseToTray = false`를 설정해 셀프 업데이트 종료가 차단되지 않도록 보호하며, `WindowsServiceHost.EnsureServiceRegisteredAsync`는 `AppEnvironment.IsInstalled`일 때만 `System32\sc.exe`를 호출하도록 격리했습니다.

### ✅ 9. 무셸 새 로컬 계정 생성 보안 · Dry-Run 사전 검증 & SHA-256 감사 증적 (`v4.74.0` 신설)
- **적용 위치**: `Services/FreshHandoverService.cs`, `Services/HandoverPolicyService.cs`, `ViewModels/MainViewModel.Handover.cs`, `electron-ipc-shared.js`, `src/handoverData.ts`, `src/components/HandoverAccountWizardModal.tsx`
- **구현 내용**:
  - **엄격한 계정명 Allowlist & 현재 계정 불변 보존**: 계정 생성 전 `^[a-zA-Z0-9._-]{2,20}$` 검증, 끝 점(`.`) 차단, Windows 예약 계정(`Administrator`, `Guest`, `SYSTEM`, `DefaultAccount` 등) 및 현재 로그인 계정 충돌 차단을 수행하며 `net.exe` `ArgumentList`/`execFileSync`로 셸 인젝션을 원천 배제했습니다. 관리자 그룹 부여는 `S-1-5-32-544` Well-Known SID 조회를 통해 다국어 OS에서도 정확히 동작합니다.
  - **Zero Password Persistence**: 임시 비밀번호는 MVVM ViewModel 문자열 속성으로 바인딩하지 않고 WPF `PasswordBox.Clear()` 및 React transient state 즉시 소거를 적용하며 로그·인증서·디스크 어디에도 기록하지 않습니다.
  - **CSV 수식 인젝션 방어 & SHA-256 검증 다이제스트**: Fleet 감사 CSV 내보내기 시 `=`, `+`, `-`, `@`, `\t`, `\r` 접두 셀에 아포스트로피 이스케이프를 적용하고, 로컬/원격 검증 결과마다 canonical `VerificationDigest` (SHA-256)를 산출·첨부합니다.

---

## 📦 3. 서드파티 패키지 감사 현황 (Dependency Audit Status)

- **웹 프론트엔드 런타임 번들(`react`, `react-dom`, `d3`, `recharts`, `lucide-react`, `esbuild`)**: 알려진 취약점 **0건**.
- **`npm audit --omit=dev`**: CSS 빌드 CLI인 `@tailwindcss/cli` 하위 전이 의존성 `source-map-js`에서 High 권고 1건이 보고되나, 해당 도구는 정적 CSS 생성 시에만 사용되며 Windows WPF 바이너리(`WinPurifyPro.exe`) 및 웹 프론트엔드 최종 번들에 포함되지 않습니다.
- **`devDependencies`**: `electron-builder@24.13.3` 하위 빌드 체인(`tar`, `tmp`)에서 개발/패키징 타임 전용 권고(19건)가 보고되며, 런타임 배포물에는 포함되지 않습니다.

---

## 📋 4. 종합 평가 (Summary)

- **보안 및 무결성 상태**: **PASS (로컬 오프라인 완결형 Zero-Telemetry + TLS/DPAPI + Win32/C++ 경계 검증 아키텍처 확립)**
- 상세 검증 시나리오 및 릴리스 변경 내역은 [`docs/PATCH_NOTES.md`](./PATCH_NOTES.md)에서 확인할 수 있습니다.
