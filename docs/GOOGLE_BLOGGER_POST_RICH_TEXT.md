# 📢 Google Blogger [작성 모드 (서식 있는 텍스트)] 공식 포스팅 양식

> **용도**: 구글 블로거(Blogger.com) 포스팅 시 **[작성 모드]**에서 그대로 복사하여 붙여넣을 수 있는 서식 있는 마크다운/텍스트 문서입니다.
> **최신 버전**: v4.74.0  
> **생성 일자**: 2026-12-04  

---

# [1] 제목 (Title)
WinPurify Pro v4.74.0 - Clean Handover 4대 영역 고도화(드라이런·세이프포인트·OS 환경 초기화·새 계정 전환 마법사·SHA-256 인증서), 사용자 확인 셀프 업데이트 & Zero-Trust TLS 1.3 원격 관제

---

# [2] 본문 (Body)

**WinPurify Pro**는 단일 PC 시스템 최적화 및 PC 인수인계 초기화(Clean Handover)부터 다중 PC 중앙 관제(Central Commander)까지 완벽하게 지원하는 차세대 Windows 11/10 전용 시스템 정화 솔루션입니다.

.NET 런타임 가비지 컬렉션(GC) 지연과 PowerShell 실행 오버헤드를 극복하기 위해 **순수 창작 C++ 네이티브 가속 코어(`PurifyEngineCore.dll`)**를 탑재하여, 기존 C# 관리 코드 대비 최대 15배 빠른 커널 레벨 디렉토리/레지스트리 탐색 속도를 제공합니다.

특히 최신 **v4.74.0**에서는 **새 사용자 클린 환경 인수인계 4대 영역 전면 강화(현재 계정 보존 원칙 · 3단계 새 로컬 계정 안전 전환 마법사 · OS 작업표시줄/자동실행/활동기록/Wi-Fi 초기화 · 사전 드라이런 미리보기 & Live SafePoint 게이트 · SHA-256 검증 인증서 & Fleet CSV/HTML 감사 리포트)**를 WPF 데스크톱과 Electron/React 콘솔 양쪽에 완벽 동기화하였습니다.

---

# [3] 업데이트 (Latest Features & Highlights)

### ✨ v4.74.0 주요 신규 기능 및 개선 하이라이트
* **🧹 Clean Handover 4대 영역 고도화 (`OsEnvironment`, 드라이런 & Live SafePoint, 새 계정 전환 마법사, SHA-256 감사)**:
  * 현재 로그인 계정은 안전하게 보존하면서 시작프로그램(`Run/RunOnce` 자기보호 제외)·작업표시줄(`Taskband`)·시작메뉴(`CloudStore`)·활동 타임라인·알림 DB·클립보드 및 Wi-Fi/RDP/.pbk 프로파일(`IncludeWlanReset` 안전 토글)까지 일괄 초기화합니다.
  * 실행 전 **무삭제 사전 드라이런(Dry-Run) 시뮬레이션 모달**에서 소거 예정/보존 보호 목록과 실행 중 잠금 프로세스를 미리 검증하고 **Live SafePoint 백업** 후 실행하며, Step 4 검증 시 **SHA-256 `VerificationDigest` 인증서** 및 원격 **Fleet `DryRunOnly` · CSV/HTML 감사 리포트**를 생성합니다.
  * 3단계 **새 사용자 계정 생성 및 안전 전환 마법사**는 암호 비저장·비로깅·무셸(`net.exe`) 방식으로 새 표준/관리자 계정을 준비하고 `logoff.exe`로 즉시 전환합니다.
* **🔄 사용자 확인 기반 셀프 업데이트 & 무결성 검증 파이프라인 (`GitHubUpdateService`, `installer.iss`, `electron-ipc-shared.js`)**:
  * 릴리스에 실제 `.exe` 인스톨러 자산(`hasInstallerAsset`)이 있을 때만 자동 설치를 허용하고, 2단계 사용자 확인 및 `업데이트 완료 후 앱 자동 재실행` 옵션을 제공합니다.
  * GitHub 공식 도메인 HTTPS 검증·`3xx` 리다이렉트 검증·PE(`MZ`) 헤더·SHA-256 해시 검증 후 무소음 교체(`/SELFUPDATE=1`)를 수행하며, 트레이 종료 가드(`_isDisposed`) 해제 및 `Sleep(1500)` 대기로 파일 잠금 없이 깔끔히 전환됩니다.
* **🌐 브라우저 다중 프로필·계정 메타데이터·고립 바로가기 완전 소거 (`FreshHandoverService`, `electron-ipc-shared.js`)**:
  * Chrome/Edge/Whale/Brave의 `Default`, `Profile *`, `Guest Profile`, `User Data\Local State`, `Web Applications`, `PreferenceMACs` 및 Firefox `profiles.ini`/`installs.ini`까지 정밀 탐지·소거하고 백그라운드 잠금 프로세스를 트리 단위로 선종료합니다.
  * `os-shortcuts-cleanup` 영역 및 `includeGlobalPwaAndUrlSweep` 스코프 가드로 바탕화면·공용 바탕화면·시작 메뉴·작업 표시줄의 고립 `.lnk`/`.url`/PWA 바로가기를 안전하게 정리한 뒤 `SHChangeNotify`로 아이콘 캐시를 즉시 갱신합니다.
* **🔄 전체 해제 시작 · 선택형 상세 툴팁 · 전 모달 스냅샷 복원 (`MainWindow.xaml`, `CommanderMainWindow.xaml`, `index.tsx`)**:
  * 앱 시작 시 144개 모듈·인수인계·계정정화·원격 노드 기본 선택을 모두 해제 상태로 통일해 안전성을 높였습니다.
  * 상단 `💬 상세 설명 툴팁` 토글 활성화 시에만 전 영역 카드/게이지/Commander 항목의 상세 설명 툴팁을 표시하며, WPF·Commander·React/Electron 전 모달에 취소 시 변경 전 스냅샷 복원 및 `기본값 복원` 버튼을 적용했습니다.
* **🔒 100% 무셸(Shell-Free) 통합 계정 정화 & Safepoint 행(Hang) 해소 (`AccountCredentialPurgeService`, `LiveSafepointService`)**:
  * 잔여 `cmd.exe /c` 호출을 `ProcessStartInfo.ArgumentList` 직접 실행 및 .NET API로 전면 전환하고, Safepoint 스냅샷 생성에 비동기 파이프 드레인 + 35초 타임아웃 가드를 도입했습니다.
* **🛠️ GitHub Actions `build_dll.bat` 네이티브 DLL 자동 빌드 & 인스톨러 UAC Error 740 해결**:
  * CRLF 정규화 및 `vswhere.exe` 파이프라인으로 `PurifyEngineCore.dll`이 릴리스에 자동 포함되며, Inno Setup `Verb: "runas"` + `shellexec`로 설치 직후 관리자 실행 오류(Error 740)를 차단했습니다.
* **🔒 Zero-Trust 원격 관제 보안 전면 강화 (`RemoteAuthValidator`, `RemoteTlsServer`, `RemoteAgentService`)**:
  * `TLS 1.2/1.3 (:9874)` + `DPAPI/safeStorage` 256-bit 키 금고 + 6자리 1회용 PIN 페어링 적용 및 평문 `SecretKey` 완전 차단.
  * 모든 서명 요청에 필수 `X-WinPurify-Nonce`(≥8자)·헤더/본문 Timestamp/Nonce 일치 검증, 360초 리플레이 캐시, 정밀 루프백 CORS 검증 및 2MB HTTP 바디 상한 적용.
* **🧹 Clean Handover 다중 사용자·다중 브라우저 프로필 초기화 및 원격 텔레메트리 144모듈 동기화**:
  * 이전 사용자 프로필·다중 Chromium/Firefox 프로필·19종+ AI/개발도구/메신저/자격증명 정화 및 2패스 무결성 재검증 지원.
  * `RemoteAgentService` 원격 텔레메트리 `AppliedRulesCount` 및 EULA/UI 전반 144개 정식 모듈 카탈로그 완벽 동기화.
* **🛡️ C++ 네이티브 코어(`PurifyEngineCore.dll`) & Windows API 메모리/경계 보강 (`main.cpp`, `NativeEngineService.cs`)**:
  * `VerifyCommanderPayloadNative` 64자 서명 길이(`strnlen(..., 65) != 64`) 검증, `SendMagicPacketNative` IP/포트 범위 검증, `CreateNativeRestorePoint` 설명 문자열 살균.
  * `AccountCredentialPurgeService` `CredFree` `try/finally` 해제 보장 및 `GitHubUpdateService` `https://` GitHub 공식 도메인 화이트리스트 적용.
* **📦 Inno Setup UAC Error 740 해결 및 TCP 9874 TLS 방화벽 규칙 통합 (`installer.iss`, `build.bat`)**:
  * 설치 직후 관리자 앱 실행 시 발생하던 Windows `CreateProcess 코드 740` 오류를 `shellexec`/`ShellExec` 승격 실행으로 해결.
  * TCP 9874(TLS) 방화벽 규칙 자동 추가/제거, `WinPurifyAgentService` 중복 등록 정리 및 `build.bat` XAML 사전 검증 오류 차단 로직 보강.
* **⏱️ 동적 시계 오차 학습 보정 및 정밀 401 진단 로깅 (`_clientClockOffsets`)**:
  * 커맨더 클라이언트 IP별 수신 타임스탬프 오차를 동적 학습 보정하며, `SignatureMismatch`, `ClockSkew`, `ReplayAttack` 등 원인별 응답 헤더 제공.
* **🎨 다크 테마 ComboBox 드롭다운 테마 선택 항목 텍스트 가시성 결함 완벽 해결 (`ThemeComboBoxStyle`)**:
  * Windows 기본 Aero2 테마의 흰색 팝업 배경(`SystemColors.WindowBrushKey`)과 다크 테마 전역 흰색 폰트(`TextPrimary`)가 겹치던 문제를 전용 템플릿을 통해 다크 카드(#111827) 배경 및 선명한 고대비 폰트로 전면 개선.
* **🛡️ Central Commander 콤보박스 팝업 동일 고대비 템플릿 연동 (`CommanderMainWindow.xaml`)**:
  * 중앙 관제 콘솔의 최적화 프로필 및 스케줄러 요일/시간 선택 콤보박스에도 동일한 다크 팝업 템플릿을 적용하여 일관된 사이버-글래스 테마 보장.
* **⚡ 글로벌 애플리케이션 레벨 Mutex 제거 및 다중 인스턴스(Multi-Instance) 동시 실행 전면 허용**:
  * 단일 인스턴스 강제 종료(`Shutdown(0)`) Mutex 로직을 전면 해제하여 여러 개의 WinPurify Pro 프로세스를 독립적으로 동시 구동 가능.
  * Central Commander 콘솔 역시 독립적으로 동작하며 상호 Mutex 락 간섭 없이 완벽한 병렬 실행 지원.
* **🆔 프로세스별 고유 인스턴스 식별자(`ProcessInstanceId`) 체계 구축**:
  * 각 프로세스마다 `WPP-{PID}-{GUID_8}` 형태의 독립적인 식별자를 부여하여 다중 인스턴스 환경에서도 프로세스별 로그 및 작업을 명확히 분리.
* **🔔 시스템 트레이 알림 격리 및 충돌 방지 (`_trayUid`)**:
  * 트레이 알림 ID를 프로세스 ID 기반(`_trayUid`)으로 개편하여 다중 인스턴스 실행 시 트레이 아이콘 및 토스트 알림의 충돌을 원천 방지.
* **🚀 애플리케이션 시작 시퀀스 최적화 및 메인 윈도우 화면 표시(Visible) 절대 보장**:
  * C++ 네이티브 엔진(`PurifyEngineCore.dll`) 비동기 예열로 UI 블로킹을 없애고, MainWindow 명시적 Visible 설정 및 디스패처 워치독(`DispatcherPriority.Loaded`)으로 고스트 윈도우 원천 차단.
* **⚡ 트레이 숨김 인스턴스 전역 브로드캐스트 복원 메커니즘 연동**:
  * 트레이 최소화/상주 상태에서 재실행 시 등록된 윈도우 메시지(`WinPurifyPro_RestoreWindow_6904B914`) 및 `EnumWindows`를 통해 즉각 화면 최상위로 복원.
* **🛠️ 메인 윈도우 XAML `InverseBoolConverter` 리소스 누락 수정**:
  * `MainWindow.xaml` 및 전역 `App.xaml` ValueConverters 사전 등록으로 런타임 크래시 완전 차단.
* **📦 Unpacked Multi-File 배포 종속성 및 버전 파일 동기화**:
  * `WinPurifyPro_v4.63.0.exe` 및 `WinPurifyCommander_v4.63.0.exe` 버전 매칭 바이너리 풀세트 동기화 배치.
  * 메인 앱 내 `LaunchCommanderProcess`: 메인 앱을 종료하지 않고 백그라운드로 커맨더를 동시 기동.
  * 웹 대시보드 UI에 `[중앙 관제 (동시 실행 중)]` 실시간 펄스 뱃지 및 동시 실행 상태 배너 연동.
* **📈 Recharts 시각화 텔레메트리 대시보드 (`showTelemetryModal`)**:
  * 기간별(최근 7일/30일/90일/전체) 누적 회수 디스크 용량 추이(GB) 및 주간 정크 청소 용량(MB) `ComposedChart` 시각화.
  * 시스템 최적화 효율 점수(%) 및 부팅/앱 응답 속도 개선율(%) `LineChart` 분석.
* **🚀 GitHub Actions CI/CD 최신화 (Node.js 22 LTS)**:
  * GitHub Actions Node.js 20 EOL 대응을 위해 `node-version: 22`로 완벽 전환하여 CI/CD 빌드 경고 메시지 완전 차단.
* **🛡️ Inno Setup 무소음 설치 & 방화벽 사전 자동 등록**:
  * 폴더 풀림(Unpacked Multi-File) 정식 설치 및 무인 설치(`/SILENT`, `/VERYSILENT`) 지원.
  * Windows 방화벽 예외 규칙 자동 등록 (`WinPurify Pro v4.62.0` 및 범용 규칙).

---

# [4] 앱 그림 (App Screenshot & UI Visuals)

> **[UI 그래픽 가이드]**: 아래 그래픽 요소를 구글 블로그 본문 상단 및 주요 설명 위치에 삽입하세요.

1. **메인 최적화 클라이언트 인터페이스**:
   * 다크 사이버-글래스 테마 기반의 144개 카테고리별 모듈 선택 및 1-Click 정화 컨트롤러.
2. **Recharts 텔레메트리 대시보드 화면**:
   * 누적 회수 디스크 용량(GB) 영역 차트 및 최적화 효율 지수(%) 꺾은선 차트 시각화 패널.
3. **144개 전수 모듈 스캔 대시보드**:
   * Robocopy /L 가상 I/O 스트림 실시간 탐색 진행률 및 카테고리별 발견 용량 카드.
4. **센트럴 커맨더 (Central Commander) 원격 관제 콘솔**:
   * 고대비 사이언/블루 `#38BDF8` 프로필 드롭다운 및 다중 PC 원격 배치 최적화 관제 패널.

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

* **공식 애플리케이션 버전**: `v4.74.0`
* **어셈블리 버전**: `4.74.0.0`
* **C++ 네이티브 가속 엔진**: `PurifyEngineCore.dll` (v4.74.0)
* **어셈블리 아키텍처**: 64-bit (x64 Unpacked Multi-File)
* **릴리스 일자**: 2026년 12월 04일

---

# [7] 시스템 요구 사항 (System Requirements)

* **운영체제**: Microsoft Windows 11 (64-bit) / Windows 10 (64-bit) / Windows Server 2016 이상
* **프로세서**: x64 호환 프로세서 (Intel Core / AMD Ryzen 2GHz 이상)
* **메모리(RAM)**: 2 GB RAM 이상 (4 GB 이상 권장)
* **디스크 공간**: 최소 20 MB 여유 공간 (언팩 설치)
* **권한**: 관리자 권한 (Administrator Rights) 필요
* **원격 관제 네트워크**: TCP Port 9874 (TLS 1.2/1.3 우선) / TCP Port 9870 (호환 REST) / UDP Port 9871 (에이전트 브로드캐스트)

---

# [8] 제작자 및 공식 채널 안내 (Official Creator & Channels)

* **개발자 명칭**: **AhBiYout** (프로젝트 총괄 설계 및 수석 엔지니어)
* **GitHub 계정**: **AhBiYout-all**
* **GitHub 저장소**: [https://github.com/AhBiYout-all/WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro)
* **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

---

# [9] 전체 업데이트 (Full Release History & Feature Improvements)

* **v4.74.0 (2026-12-04)**: Clean Handover 4대 영역 고도화 (WPF+Electron/React 동기화 — `OsEnvironment` 작업표시줄/자동실행/활동기록/클립보드 초기화, Wi-Fi/RDP `IncludeWlanReset` 안전 토글, 무셸 3단계 새 로컬 계정 전환 마법사, 사전 드라이런 미리보기 & Live SafePoint 게이트, SHA-256 인증 다이제스트 & 원격 Fleet `DryRunOnly`·CSV/HTML 감사 리포트).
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
