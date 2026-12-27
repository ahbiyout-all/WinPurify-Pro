# 🚀 WinPurify Pro - GitHub 공식 운영 규칙, 배포 파이프라인 및 자동 업데이트 명세서
# (GitHub Rules, CI/CD Actions, Inno Setup Installer & Auto-Updater Specification)

> **문서 버전**: v4.80.17  
> **최종 갱신일**: 2026-12-26  
> **공식 개발자**: AhBiYout  
> **GitHub 조직/사용자명**: `AhBiYout-all`  
> **공식 저장소**: `https://github.com/AhBiYout-all/WinPurifyPro`  
> **공식 블로그**: `https://ahbiyoutvibe.blogspot.com/`

---

## 📌 1. 제작자 및 공식 채널 안내 (Official Creator & Channels)

WinPurify Pro의 모든 공식 배포 및 소스 코드는 아래 지정된 공인 채널을 통해서만 운영됩니다.

| 항목 | 공식 정보 | 설명 |
| :--- | :--- | :--- |
| **개발자 명칭** | **AhBiYout** | 프로젝트 총괄 설계 및 수석 엔지니어 |
| **GitHub 계정** | **AhBiYout-all** | 공식 GitHub 사용자/조직 식별자 |
| **GitHub 저장소** | **[`https://github.com/AhBiYout-all/WinPurifyPro`](https://github.com/AhBiYout-all/WinPurifyPro)** | 기본 앱 이름을 기반으로 생성된 공식 리포지토리 |
| **공식 구글 블로그** | **[`https://ahbiyoutvibe.blogspot.com/`](https://ahbiyoutvibe.blogspot.com/)** | 기술 블로그 및 공식 업데이트 소식지 |

---

## 🔒 2. 개인정보 보호 및 깃허브 업로드 보안 규칙

1. **개인정보 및 개인 이메일 업로드 원천 금지**:
   - 개발자의 개인 이메일(`ahbiyout@gmail.com` 등)과 민감 식별 정보는 소스 코드, 문서, 빌드 스크립트 어디에도 기록되지 않습니다.
   - `github_push.ps1` 스크립트 실행 시 정적 `git grep` 보안 스캐너가 자동 구동되어, 개인 이메일이나 민감 문자열이 발견될 경우 커밋을 즉시 중단합니다.
2. **불필요한 파일 동반 업로드 방지 (`.gitignore`)**:
   - 빌드 산출물(`bin/`, `obj/`, `publish/`, `Output/`), 임시 파일(`*.tmp`, `*.bak`, `*.log`), IDE 로컬 설정(`.vs/`, `.idea/`, `*.user`), Node.js 의존성(`node_modules/`)은 완벽히 제외됩니다.

---

## 🔄 3. GitHub Releases 기반 실시간 자동 업데이트 시스템

### 1) 동작 아키텍처 및 API 연동
- **API 엔드포인트**: `https://api.github.com/repos/AhBiYout-all/WinPurifyPro/releases/latest`
- **동작 주기**:
  - 앱 기동 시 사용자 설정(`update_preferences.json` / `AutoCheckOnStartup = true` 기본값)에 따라 2.5초 지연 후 백그라운드 자동 검사 수행 (`CheckForUpdatesAsync(isManual: false)`).
  - 사이드바 빠른 실행 버튼 ("🚀 GitHub 실시간 업데이트", 신규 버전 감지 시 `NEW` 배지 표시) 또는 웹 헤더 버튼 클릭 시 수동 검사.
- **버전 비교 (Semantic Versioning)**:
  - 현재 로컬 버전(`AppEnvironment.AppVersion`)과 GitHub 릴리스 태그(`tag_name`)에서 `-prerelease`·`+build` 접미사를 정규화한 뒤 4파트 SemVer 규칙으로 정밀 비교.

### 2) 사용자 확인 기반 셀프 업데이트 팝업 & Fail-Closed 무결성 검증 (`v4.75.0` ~ `v4.77.1` 강화)
- 신규 버전(`isNewer = true`) 발견 시 업데이트 안내 모달을 표시하며, **사용자의 명시적 확인 절차 없이 자동으로 파일을 덮어쓰거나 앱을 종료하지 않습니다.** 정화(`IsBusy`) 또는 클린 인수인계(`IsHandoverBusy`) 진행 중에는 백그라운드 자동 팝업 및 종료를 보류하고 작업 완료 후 승인할 수 있도록 보호합니다.
- **팝업창 핵심 구성 요소 및 실행 절차**:
  1. **패키지 메타데이터 & 설치 바이너리 자산 게이트 (`hasInstallerAsset`)**:
     - 현재 설치 버전, GitHub 최신 버전(예: `v4.80.17`), 패키지 파일명·용량, 출시 일자, 마크다운 패치노트 요약
     - GitHub 릴리스에 실제 `.exe` 인스톨러 자산(`exeAsset`)이 존재할 때만 자동 업데이트 버튼/실행을 허용하며, 자산 누락 시 허위 HTML 폴백 다운로드 URL을 생성하지 않습니다.
     - **Fail-Closed SHA-256 Digest 검증 (`v4.75.1` ~ `v4.77.1`)**: 릴리스 자산 메타데이터, UTF-8 BOM 제거 처리된 `.sha256`/`SHA256SUMS` 사이드카, 또는 릴리스 본문에서 대상 파일명과 일치하는 `sha256:...` 다이제스트가 누락되었거나 다운로드 파일의 해시와 일치하지 않으면 업데이트 적용을 즉시 거부합니다.
  2. **2단계 사용자 확인 · 선호 설정 저장 & 다운로드 제어**:
     - `⚡ 셀프 업데이트 진행...` 클릭 시 인라인 확인 패널(`⚠️ 셀프 업데이트 실행 확인`)이 열려 **버전 전환(`v현재 → v최신`) · 설치 파일명/크기 · SHA-256 출처**를 요약 표시하며, **`업데이트 완료 후 WinPurify Pro 최신 버전 자동 재실행` 체크박스(기본 활성)** 선택 후 `✅ 확인 및 셀프 업데이트 시작`을 눌러야만 다운로드가 진행됩니다.
     - `이 버전 건너뛰기` / `나중에` / `앱 시작 시 GitHub 최신 버전 자동 확인` 체크박스를 지원하며, 설정은 `%LocalAppData%\WinPurifyPro\update_preferences.json`(웹은 `localStorage`)에 영구 보관됩니다.
     - 다운로드 중 실시간 단계/전송량/진행률(`UpdateProgressStageText`) 표시 및 `🛑 다운로드 취소` 버튼(즉시 스트림 중단 및 `.part` 임시 파일 정리), Windows UAC 거부(`1223`) 안전 복구를 제공합니다.
  3. **전송·바이너리 검증 및 무소음 셀프 업데이트 핸드오프**:
     - 최초 요청과 모든 `3xx` 리다이렉트 홉마다 `https://` 및 GitHub 공식 호스트(`github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `api.github.com`)만 허용합니다.
     - `%TEMP%\WinPurifyPro_Updates`의 오래된 임시 설치 파일(`WinPurifyPro-*-Setup.exe*`)을 사전 정리하고 `.part`로 스트리밍 저장 후 최소 크기(`>= 512 KB`), PE/MZ 헤더(`0x4D 0x5A`), SHA-256 해시를 검증합니다.
     - 기존 설치 환경(`installed.tag` 또는 `unins000.exe` 확인)에서는 `/SP- /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /SELFUPDATE=1 /DIR="{exeDir}" /LOG="{tempDir}\WinPurifyPro-v{ver}-SelfUpdate.log"` (자동 재실행 시 `/AUTORUN=1`) 인자로 실행하고 트레이 종료 가드(`SystemTrayService.Dispose()` → `_isDisposed`)를 해제해 앱을 확실히 종료하며, 인스톨러는 `Sleep(2200)` 파일 핸들 해제 대기 및 `ShouldShowPostInstallLaunch()` 중복 실행 가드 후 `WinPurifyPro.exe --post-update`로 1회 안전 복귀합니다.

---

## ⚙️ 4. GitHub Actions CI/CD 워크플로 및 Node.js 22+ LTS 대응

### 1) Node.js 22 LTS 표준화
- 모든 워크플로 파일(`.github/workflows/*.yml`)에서 `node-version: 22` (LTS)를 채택하여 경고 없이 깨끗한 최신 러너 환경에서 빌드 및 `validate:xaml` 검증을 수행합니다.

### 2) 단일 통합 Windows PC 빌드 및 인스톨러 배포 파이프라인 (`.github/workflows/build-and-release.yml`)
1. **순수 Windows 64비트 엔터프라이즈 플랫폼 집중 (중복 릴리스 경합 제거)**:
   - `WinPurifyCommander.csproj`, Electron, PWA 중복 런타임을 제거하고 `WinPurifyPro.csproj` 단일 통합 바이너리(`WinPurifyPro.exe`: 기본 앱 + `--commander` + `--service`)로 일원화했습니다.
   - 자동 릴리스 푸시 트리거는 `build-and-release.yml`로 단일화하고 `release.yml`은 수동 실행(`workflow_dispatch`) 폴백 전용으로 분리해 동일 태그 릴리스 업로드 경합을 원천 차단했습니다.
2. **Windows PC 공식 인스톨러 빌드 & 사전 검증 게이트**:
   - `.NET 10.0 SDK` & `.NET 8.0 LTS` 멀티 타깃(`net8.0-windows;net10.0-windows`) 및 Inno Setup 6 연동.
   - `node sync-version.js`, `npm ci && npm run validate:xaml && npm run build` 정적·웹 검증 게이트 통과 후 `build_dll.bat` (`PurifyEngineCore.dll` 자동 컴파일, CRLF 강제), `modules.manifest.json` 동반 패키징, PowerShell `$LASTEXITCODE`/실행 파일(`WinPurifyPro.exe`) 존재 확인 및 `installer.iss` 컴파일 검증을 거쳐 `WinPurifyPro-Setup.exe`를 생성합니다.
3. **GitHub Release 배포 규칙 (인스톨 파일만 첨부)**:
   - **릴리스 자산에는 오직 공식 Windows 인스톨러 파일만 생성 및 첨부**:
     - `WinPurifyPro-Setup.exe` (Windows PC 공식 Inno Setup 정식 인스톨러)

---

## 📦 5. Inno Setup 설치 프로그램 표준 (`installer.iss`)

### 1) 폴더 풀림(Unpacked Multi-File) 개별 파일 설치
- `{app}` 설치 경로에 통합 실행 파일(`WinPurifyPro.exe`), 네이티브 C++ 코어 DLL(`PurifyEngineCore.dll`), 설정 및 종속 DLL들이 독립 개별 파일로 명확히 풀립니다.
- `[Files]` 최상단에서 `{#AppSourceDir}\{#MyAppExeName}`(`WinPurifyPro.exe`) 포함을 강제해 불완전 인스톨러 생성을 원천 차단합니다.

### 2) 기존 버전 설치 감지 및 삭제/덮어쓰기 질의 대화상자
- 시스템 레지스트리 및 디렉터리를 스캔하여 이전 버전 감지 시:
  - **[예]**: 기존 언인스톨러를 자동 호출하여 완전 삭제(Clean Install) 후 새로 설치.
  - **[아니오]**: 기존 설정을 보존하며 새 파일로 덮어쓰기(Update Install).
  - **[취소]**: 설치 중단.

### 3) 무인 설치(Silent Install) & Opt-In 원격 방화벽 정책
- 기업·작업실 배포 시 `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART` 스위치를 지원합니다.
- `openremoteport` 태스크는 Zero-Trust 보안 원칙에 따라 **기본 해제(`Flags: unchecked`)** 상태이며, 사용자가 설치 중 선택(또는 `/TASKS="desktopicon,openremoteport"` 지정)한 경우에만 **TCP 9874 (TLS 1.3)** 및 **UDP 9871 (탐색)** 방화벽 규칙과 `WinPurifyAgentService`를 등록합니다. 업그레이드·언인스톨 시 레거시 평문 `TCP 9870` 및 구 `WinPurifyCommander` 규칙은 자동으로 삭제됩니다.
- **설치 직후 자동 실행(UAC Error 740 방지)**: 관리자 매니페스트(`requireAdministrator`)가 적용된 `WinPurifyPro.exe`를 `Verb: "runas"` + `shellexec` 및 `ShellExec('runas', ...)`로 안전 실행합니다.

---

## 🛠️ 6. 깃허브용 원클릭 자동 푸시 스크립트 (`github_push.bat`)

로컬 개발 환경에서 더블 클릭 한 번으로 모든 동기화와 배포가 완료되는 스크립트를 제공합니다.

- **스크립트 파일**: `github_push.bat` (호출: `github_push.ps1`)
- **수행 절차**:
  1. `node sync-version.js`를 실행하여 18+개 프로젝트 파일의 Semantic Version 일괄 검증.
  2. 개인정보 스크리닝 (민감 이메일 검출 시 즉시 중단).
  3. Git remote origin을 `https://github.com/AhBiYout-all/WinPurifyPro.git`으로 자동 설정.
  4. 변경된 파일 일괄 스테이징 (`git add -A`).
  5. 버전 번호가 자동 결합된 커밋 메시지 작성 (`Release vX.Y.Z`).
  6. Git Release 태그 생성 (`vX.Y.Z`).
  7. GitHub 저장소로 안전 푸시 (`git push origin main --tags`).
