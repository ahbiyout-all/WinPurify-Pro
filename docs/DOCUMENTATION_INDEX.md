# WinPurify Pro Technical Documentation Index

Welcome to the **WinPurify Pro (`v4.81.2`)** technical documentation repository. Below is the complete catalogue of architecture blueprints, Clean Handover & security audits, installation manuals, and release notes.

---

## 📚 Core Documentation Directory

| Document | Topic & Focus Area |
|---|---|
| **[`README.md`](./README.md)** | **Clean Handover & Fresh Environment Suite 개요 및 전체 문서 허브 (`v4.81.2`)** |
| **[`WPF_MVVM_ARCHITECTURE_GUIDE.md`](./WPF_MVVM_ARCHITECTURE_GUIDE.md)** | **단일 통합 C# .NET 10/.NET 8 WPF Partial MVVM 아키텍처, `FreshHandoverService`, `ResultsReporterService`, `modules.manifest.json` (44개) 가이드 (`v4.81.2`)** |
| **[`REMOTE_COMMANDER_SPEC.md`](./REMOTE_COMMANDER_SPEC.md)** | **통합 Central Commander (`WinPurifyPro.exe --commander`) 규격 — Opt-In TLS 9874 + TOFU, 6자리 PIN, 8종/사용자 정의 핸드오버 & 특수 기능 원격 배포 (`v4.81.2`)** |
| **[`SECURITY_AUDIT_REPORT.md`](./SECURITY_AUDIT_REPORT.md)** | **종합 보안 감사 보고서 — Zero-Trust Opt-In, Fail-closed SHA-256 업데이터, KFM/ReparsePoint 보호, SID ACL/LocalSystem 가드, 리포터 출력 살균 (`v4.81.2`)** |
| **[`MODULES_PRECISION_DIAGNOSTICS_REPORT.md`](./MODULES_PRECISION_DIAGNOSTICS_REPORT.md)** | **44개 정선 모듈(`modules.manifest.json` v3.0) + 다중 브라우저/앱 세션 정밀 진단 및 위약·저가치 모듈 정비 보고서 (`v4.81.2`)** |
| **[`CLI_AUTOMATION_GUIDE.md`](./CLI_AUTOMATION_GUIDE.md)** | **CLI 자동화 스위치 (`--handover-auto`, `--preset=`, `--custom-preset=`, `--corporate-transfer`, `--classroom-reset`, `--repair-outbound`, `--dev-focus`, `--resale-clean`, `--quick-maintenance`, `--skip-autostart`, `--commander`, `--schedule-run`, `--service`) & 자동 리포터 로깅 (`v4.81.2`)** |
| **[`WINDOWS_SERVICE_GUIDE.md`](./WINDOWS_SERVICE_GUIDE.md)** | **`WinPurifyAgentService` Opt-In 백그라운드 데몬 아키텍처 및 방화벽 포트 (`TCP 9874 TLS 1.3`, `UDP 9871`) (`v4.81.2`)** |
| **[`UNATTENDED_INSTALLATION_GUIDE.md`](./UNATTENDED_INSTALLATION_GUIDE.md)** | **Enterprise Silent Setup (Intune/SCCM/GPO), Inno Setup (`/SELFUPDATE=1`, `/AUTORUN=1`, `openremoteport` Opt-In) 가이드 (`v4.81.2`)** |
| **[`GITHUB_RULES_AND_DEPLOYMENT_GUIDE.md`](./GITHUB_RULES_AND_DEPLOYMENT_GUIDE.md)** | **GitHub 공식 운영 규칙, CI/CD 배포 파이프라인, Actions(Node 22 LTS) 및 Fail-closed 자동 업데이트 명세서 (`v4.81.2`)** |
| **[`PURE_CREATION_COMMANDER_DLL_SPEC.md`](./PURE_CREATION_COMMANDER_DLL_SPEC.md)** | **커맨더 순수 창작 DLL 기능 동작 원리, HMAC-SHA256 네이티브 서명 가속 및 무오류 검증 보고서 (`v4.81.2`)** |
| **[`NATIVE_PURIFY_ENGINE_CORE_ORIGINAL_SPEC.md`](./NATIVE_PURIFY_ENGINE_CORE_ORIGINAL_SPEC.md)** | **순수 창작 Native C++ 코어 DLL (`PurifyEngineCore.dll`) 동작 원리, `ExecuteQuickMaintenance` 및 커널 메커니즘 명세서 (`v4.81.2`)** |
| **[`NATIVE_PERFORMANCE_EXTENSIONS_SPEC.md`](./NATIVE_PERFORMANCE_EXTENSIONS_SPEC.md)** | **네이티브 고속 디렉터리 스캐너 (`FastScanDirectoryNative`) 및 안정성 명세서 (`v4.81.2`)** |
| **[`PATCH_NOTES.md`](./PATCH_NOTES.md)** | **Primary Release History & Semantic Version Changelog (`v4.81.2`)** |
| **[`WorkLog.md`](./WorkLog.md)** | **프로젝트 마일스톤 및 작업 로그 (`v4.81.2`)** |
| **[`LICENSE_KO.md`](./LICENSE_KO.md)** | **WinPurify Pro 최종 사용자 사용권 계약서 (EULA - 한국어 정식판)** |
| **[`LICENSE_EN.md`](./LICENSE_EN.md)** | **WinPurify Pro End User License Agreement (EULA - English Standard)** |
| **[아카이브/폐기] [`HARDWARE_SPEC_VERIFICATION_RULES.md`](./HARDWARE_SPEC_VERIFICATION_RULES.md)** | **[폐기 / Deprecated (`v4.81.0`)]** 웹 레이아웃 프리뷰 전환 시 제거된 하드웨어 스펙 검증 규칙 기록 |
| **[아카이브/폐기] [`COMMERCIAL_PRO_TIER_SPEC.md`](./COMMERCIAL_PRO_TIER_SPEC.md)** | **[폐기 / Deprecated (`v4.81.0`)]** 웹 레이아웃 프리뷰 전환 시 제거된 상용 Pro 티어 초안 기록 |

---

## 📌 Versioning & Build Policy (Semantic Versioning)
- **Major (X.0.0)**: Major architectural overhaul, platform migration, framework transition.
- **Minor (X.Y.0)**: New functional module, independent tool isolation, fleet management extension.
- **Patch (X.Y.Z)**: Bug fixes, security hardening, UI/UX polish, installer improvements, CLI bindings, service stabilization.
