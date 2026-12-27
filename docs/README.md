# WinPurify Pro Documentation Hub (문서 센터)

WinPurify Pro 프로젝트의 주요 아키텍처, 클린 환경 인수인계 파이프라인, 원격 관제 규격 및 보안 감사 문서 모음입니다.

> **현재 공식 버전**: `v4.80.17`  
> **앱 정체성**: **Clean Handover & Fresh Environment Suite (Workshop & Multi-PC Edition)** (사전 준비 상태 실시간 진단 5종 게이트, 8종 상황별 프리셋 & 사용자 정의 프리셋, 대상·10대 안전/후처리 옵션 동시 전환, 연결 끊김 타인 세션 자동 로그오프 & 선택적 VSS 복원 지점, 패스워드 볼트/VPN·New Outlook/Windows Web Vault·썸네일/PSReadLine 추적 소거, 사후 청정도 스코어(0~100), 통합 실행 결과 리포터, 역할별 빠른 프리셋 새 계정 전환 마법사 · Fail-closed SHA-256 셀프 업데이트)  
> **개발자 / 저작권**: AhBiYout / AhBiYout  
> **소속회사 / 소속**: (주)청운정보시스템 ([https://www.cisnet.co.kr](https://www.cisnet.co.kr))  
> **GitHub 저장소**: [https://github.com/AhBiYout-all](https://github.com/AhBiYout-all) ([WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro))  
> **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)

---

## 📚 문서 목차 (Document Index)

1. [GitHub 공식 운영 규칙 및 배포 파이프라인 가이드 (GITHUB_RULES_AND_DEPLOYMENT_GUIDE.md)](./GITHUB_RULES_AND_DEPLOYMENT_GUIDE.md)
   - GitHub Actions CI/CD (Node.js 22 LTS), Inno Setup 무소음 설치, Fail-closed SHA-256 업데이터 및 `.gitignore` 규칙 명세.
2. [C# WPF MVVM 아키텍처 & 빌드 가이드 (WPF_MVVM_ARCHITECTURE_GUIDE.md)](./WPF_MVVM_ARCHITECTURE_GUIDE.md)
   - 단일 통합 `WinPurifyPro.csproj`(.NET 10.0 / .NET 8.0) 구조, Partial ViewModel 분할(`Handover`/`Optimization`/`Reporter`/`Diagnostics`), `ResultsReporterService`, DPAPI 보안 금고, `modules.manifest.json`(51개 정선 모듈) 단일 진실 원천 및 빌드 가이드.
3. [중앙 관제 콘솔 원격 제어 명세서 (REMOTE_COMMANDER_SPEC.md)](./REMOTE_COMMANDER_SPEC.md)
   - 통합 `WinPurifyPro.exe --commander` 콘솔, Opt-In TLS 1.3(TCP:9874) + TOFU 인증서 피닝(평문 9870 폐지), 6자리 일회용 PIN 페어링, Challenge-Response Nonce, 하이브리드 LAN 탐색(UDP:9871 + `/24` 스캔) 및 `/api/v1/batch/fresh-handover`.
4. [종합 보안 취약점 점검 보고서 (SECURITY_AUDIT_REPORT.md)](./SECURITY_AUDIT_REPORT.md)
   - DPAPI 키 금고(Fail-closed), Zero Plaintext Secret, Verify-Before-Cache Nonce, 파일명 일치 Fail-closed SHA-256 업데이트, OneDrive KFM/ReparsePoint 보호, `TeardownBenchRemoteAgent` 및 개발 서버 격리 점검 내역.
5. [CLI 자동화 & 무인 인수인계 가이드 (CLI_AUTOMATION_GUIDE.md)](./CLI_AUTOMATION_GUIDE.md)
   - `--handover-auto`, `--zero-trace`, `--preset=`, `--custom-preset=`, `--corporate-transfer`, `--classroom-reset`, `--repair-outbound`, `--dev-focus`, `--resale-clean`, `--logoff-disconnected`, `--restore-point`, `--quick-maintenance`, `--skip-autostart`, `--commander`, `--schedule-run`, `--service` 자동화 스위치 및 작업 스케줄러 연동.
6. [Windows 백그라운드 서비스 가이드 (WINDOWS_SERVICE_GUIDE.md)](./WINDOWS_SERVICE_GUIDE.md)
   - `WinPurifyAgentService` Opt-In SCM 서비스 아키텍처 및 방화벽 포트(`TCP 9874 TLS 1.3`, `UDP 9871`).
7. [엔터프라이즈 무인 설치 가이드 (UNATTENDED_INSTALLATION_GUIDE.md)](./UNATTENDED_INSTALLATION_GUIDE.md)
   - Intune / SCCM / GPO 무소음 설치 스위치(`openremoteport` 기본 Opt-In 해제) 및 방화벽/서비스 검증 스크립트.
8. [51개 정선 모듈 정밀 진단 & 감사 보고서 (MODULES_PRECISION_DIAGNOSTICS_REPORT.md)](./MODULES_PRECISION_DIAGNOSTICS_REPORT.md)
   - 8대 카테고리 51개 정선 모듈 + `modules.manifest.json` 동적 커스텀 모듈 + 다중 브라우저 프로필 정밀 진단(위약 트윅 제거 및 Brave 공장초기화·Default 프로필 롤백 내역 포함).
9. [Native C++ PurifyEngineCore 설계 명세서 (NATIVE_PURIFY_ENGINE_CORE_ORIGINAL_SPEC.md)](./NATIVE_PURIFY_ENGINE_CORE_ORIGINAL_SPEC.md)
   - C++17 `PurifyEngineCore.dll` 핵심 파이프라인, `ExecuteQuickMaintenance` 및 Win32 커널 P/Invoke 규격.
10. [Native 성능 확장 & Commander DLL 명세서 (NATIVE_PERFORMANCE_EXTENSIONS_SPEC.md / PURE_CREATION_COMMANDER_DLL_SPEC.md)](./NATIVE_PERFORMANCE_EXTENSIONS_SPEC.md)
    - 메모리 풀링, 고속 디렉터리 스캐너 및 HMAC-SHA256 네이티브 서명 가속 명세.
11. [하드웨어 스펙 검증 5대 규칙 (HARDWARE_SPEC_VERIFICATION_RULES.md)](./HARDWARE_SPEC_VERIFICATION_RULES.md)
    - CPU/RAM/스토리지/GPU/보안 드리프트 탐지 규칙.
12. [상용(Commercial) Pro 라이선스 티어 명세서 (COMMERCIAL_PRO_TIER_SPEC.md)](./COMMERCIAL_PRO_TIER_SPEC.md)
    - Standard / Pro / Enterprise 티어별 기능 차별화 및 오프라인 HWID 검증.
13. [구글 블로그 홍보 양식 (GOOGLE_BLOGGER_POST_RICH_TEXT.md / GOOGLE_BLOGGER_POST_HTML.html)](./GOOGLE_BLOGGER_POST_RICH_TEXT.md)
    - Blogger.com 작성 모드 및 HTML 편집 모드 공식 게시 양식.
14. [소프트웨어 사용권 계약서 2종 (LICENSE_KO.md / LICENSE_EN.md)](./LICENSE_KO.md)
    - WinPurify Pro 정식 한국어/영어 EULA 라이선스 계약서.
15. [패치 노트 & 변경 이력 (PATCH_NOTES.md / WorkLog.md)](./PATCH_NOTES.md)
    - 시맨틱 버전별 상세 변경 이력 및 마일스톤 기록.

---

## 🛠️ 주요 하이라이트 기능 (Key Features)

- **새 사용자 클린 환경 인수인계 (`Clean Handover`, 기본 워크스페이스)**: **8종 업무 상황별 프리셋**과 **사용자 정의 프리셋** 선택 시 대상 항목 및 10대 안전·후처리 실행 옵션(`LogoffDisconnectedSessions` · `CreateSystemRestorePoint` · `IncludeWlanReset` · `RunQuickMaintenance` · `SkipAutostartWipe` 포함)이 함께 전환되며, 스캔 시 **5대 사전 준비도 진단(UAC·타 세션 점유·잠금 프로세스·Default 백업·원격 에이전트)**을 수행합니다. 현재 로그인 계정을 보존한 채 이전 Windows 사용자 프로필(`ProfileList` SID + 연결 끊김 세션 자동 로그오프 + 고립 폴더), **Chrome·Edge·Whale·Brave·Firefox 다중 프로필**, New Outlook/WebView2·카카오톡/Discord/Teams/Adobe/Git/NPKI, **비밀번호 금고·VPN(Bitwarden·1Password·KeePass·OpenVPN·WireGuard·WARP)**, **Cursor·VS Code·Claude·OpenAI·JetBrains·GitHub CLI·Docker·Ollama·Figma**, **PuTTY·WinSCP·AnyDesk·TeamViewer·RustDesk·mRemoteNG·Tailscale**, **썸네일·PSReadLine 명령 이력·크래시 덤프(`os-privacy-traces`)**, **점프리스트·RunMRU**, **OS 작업표시줄·시작메뉴·자동실행·활동기록·알림 DB·클립보드**, **Wi-Fi/RDP/.pbk 프로파일** 및 **고립 바로가기·PWA 링크**를 비파괴 자동 탐지하고, OneDrive KFM 리디렉션·NTFS ReparsePoint 보호, **사전 드라이런 시뮬레이션**, **Live Safepoint/선택적 VSS 복원지점**, **빠른 역할 템플릿 3단계 새 로컬 계정 마법사**, **청정도 점수(0~100점) 및 SHA-256 검증 인증서(HTML/JSON)**까지 제공합니다.
- **통합 실행 결과 리포터 (`ResultsReporterService` · `ResultsReporterModal`)**: 클린 인수인계, 51개 정선 모듈 최적화, 고속 유지보수, 계정·자격증명 정화, Default 프로필 복제/롤백, LAN 원격 일괄 실행 및 무인 CLI(`--handover-auto`, `--schedule-run`) 실행 결과를 영구 이력으로 통합 기록하며 사전 점검 스냅샷 생성·유형/상태 필터·HTML/CSV/JSON/Markdown 다중 내보내기 및 클립보드 복사를 지원합니다.
- **중복 플랫폼 통합 & 51개 정선 모듈 확장 (`v4.75.0` ~ `v4.80.17`)**: 별도 `WinPurifyCommander.csproj`, Electron, PWA 중복 런타임을 제거하고 `WinPurifyPro.exe`(`--commander`/`--service`)로 통합했으며, 위약 트윅 94개를 제거한 뒤 `spc-brave-factory-reset`과 Default 프로필 원본 롤백·SID ACL 보안·확장 계정/AI CLI 정화 및 통합 고위험 작업 경고 체크박스 게이트·새 사용자 환경 초기화 강화·1~16차 심층 자아성찰 보안/안정성 감사(헤드리스 CLI·워커 `DispatcherSynchronizationContext` 데드락 해결 및 전체 Service `.ConfigureAwait(false)` 보강)까지 더해 **51개 정선 모듈**과 **`Performance` (작업실·성능)** 프리셋·**`QuickMaintenance` (`Temp·DNS·휴지통`)** 유틸리티를 제공합니다. `dev-server.js`·`build.bat`·`build.ps1`·C++ 코어(`CreateNativeRestorePoint` 2단계 커밋, `CalculateCpuLoadNative` 뮤텍스 동기화, 자격증명 필터 격리, 아이콘 캐시 정션 가드)·사용자 확인 기반 셀프 업데이트까지 전수 동기화했습니다.
- **Opt-In Zero-Trust LAN 일괄 인수인계 & 감사 리포트 (`HandoverFleetModal`, `Central Commander`)**: 평문 9870 포트를 영구 폐지하고 기본 비활성(Opt-In) 정책 하에 ECDSA P-256 TLS 9874 + TOFU 피닝, DPAPI 키 금고, 6자리 PIN 페어링, Challenge Nonce 서명으로 작업실 다중 PC에 **8종/사용자 정의 프리셋, `DryRunOnly` 사전 점검 또는 클린 초기화**를 동시 배포하며 인수인계 완료 시 **`TeardownBenchRemoteAgent`**로 작업실 원격 에이전트 흔적까지 자동 철수합니다.
- **실시간 Live Safepoint & 시스템 트레이**: 소거 직전 비동기 `.reg`/VSS 스냅샷 백업(35초 프로세스 트리 타임아웃 가드) 및 1-Click 롤백, `Shell_NotifyIconW` 기반 진행률 툴팁 및 토스트 알림, `RestartExplorerSafely` 다중 실패 임계치 탐색기 재시작을 지원합니다.
