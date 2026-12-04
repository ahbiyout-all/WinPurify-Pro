# WinPurify Pro (`v4.74.0`)

**Clean Handover & Fresh Environment Suite** — 이전 Windows 사용자 프로필(현재 로그인 계정 보존), 다중 브라우저 프로필(Chrome·Edge·Whale·Brave·Firefox), 메신저/개발·AI 도구 자격 증명, OS 작업표시줄·자동실행·활동기록·Wi-Fi/RDP 프로파일까지 사전 드라이런 시뮬레이션과 Live Safepoint 백업 게이트로 안전하게 초기화하고, 3단계 새 계정 전환 마법사·SHA-256 검증 인증서·144개 최적화 모듈·Central Commander 원격 플릿 관제를 제공하는 Windows 10/11(x64) 전용 솔루션입니다.

- **공식 GitHub 저장소**: https://github.com/AhBiYout-all/WinPurifyPro
- **개발자 블로그**: https://ahbiyoutvibe.blogspot.com/
- **상세 문서 허브**: [`docs/README.md`](./docs/README.md) · [`docs/DOCUMENTATION_INDEX.md`](./docs/DOCUMENTATION_INDEX.md)

---

## 주요 구성 요소

- **WPF 네이티브 데스크톱 앱 (`WinPurifyPro.csproj` / `WinPurifyCommander.csproj`)**: .NET 10.0 Windows 기반 Clean Handover 워크스페이스(드라이런 미리보기·Live Safepoint·새 로컬 계정 전환 마법사·OS 환경/Wi-Fi 소거·SHA-256 인증서), 144개 모듈(`modules.manifest.json`, 기본 전체 해제), 조건부 상세 설명 툴팁(`IsDetailTooltipEnabled`), 전체 모달 스냅샷 복원/기본값 초기화, 사용자 확인 기반 GitHub 셀프 업데이트(PE/SHA-256 검증), 트레이 HUD 및 Central Commander 콘솔.
- **Native C++ 커널 코어 (`main.cpp` → `PurifyEngineCore.dll`)**: Standby List 정화, Restart Manager 잠금 해제, CNG HMAC-SHA256 가속, 하드웨어 WOL, 고속 디렉터리 스캐너 (`build_dll.bat` CI 자동 컴파일).
- **Zero-Trust 원격 관제 (`TLS 9874` + `TOFU` + `DPAPI`)**: 6자리 일회용 PIN 페어링, Challenge-Response Nonce 서명, `DryRunOnly` 사전 점검 & CSV/HTML 플릿 감사 리포트, `WinPurifyAgentService` 백그라운드 서비스.
- **웹 대시보드 & Electron 데스크톱 콘솔 (`index.tsx`, `electron-main.js`, `electron-remote-center.js`)**: React + Tailwind CSS UI 프리뷰 및 독립 실행형 Electron 관제 콘솔(WPF Clean Handover 전 기능 동기화).

---

## 로컬 웹 대시보드 & 검증 명령 (Node.js 22+)

1. 의존성 설치:
   ```bash
   npm install
   ```
2. 개발 서버 실행 (`http://localhost:3000`):
   ```bash
   npm run dev
   ```
3. 프론트엔드 빌드 및 XAML 무결성 검증:
   ```bash
   npm run build
   npm run validate:xaml
   ```

> 참고: 앱 전체는 완전 오프라인 완결형으로 동작하며, 외부 API 키나 원격 텔레메트리 수집 없이 로컬 환경에서 실행됩니다. (Windows 바이너리 및 설치 패키지 빌드는 `build.bat` 또는 `.NET 10.0 SDK` + `Inno Setup 6` 환경을 사용합니다.)
