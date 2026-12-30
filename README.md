# WinPurify Pro (`v4.81.1`)

**Clean Handover & Fresh Environment Suite (Workshop & Multi-PC Edition)** — 소규모 작업실·수리점·사내 다수 PC 인수인계를 위해 **8종 업무 상황별 프리셋과 사용자 정의 프리셋**, 대상+10대 안전·후처리 실행 옵션(`LogoffDisconnectedSessions` · `CreateSystemRestorePoint` · `RunQuickMaintenance` · `SkipAutostartWipe` 포함) 동시 전환, **사전 준비도 5대 진단(UAC·연결끊김 타 세션·잠금 프로세스·Default 백업·원격 에이전트)**, 이전 Windows 사용자 프로필(현재 로그인 계정 보존 + 타 세션 자동 로그오프), 다중 브라우저 프로필(Chrome·Edge·Whale·Brave·Firefox), 메신저·New Teams·New Outlook/WebView2·비밀번호 금고/VPN·개발·AI·원격 접속 도구, OS 작업표시줄·점프리스트·썸네일/PSReadLine 이력·자동실행·클립보드·Wi-Fi/RDP 프로파일까지 사전 드라이런 시뮬레이션과 Live Safepoint(다중 키 백업 및 선택적 VSS 복원지점) 게이트로 안전하게 초기화하고, 빠른 역할 템플릿 기반 3단계 새 계정 전환 마법사·통합 실행 결과 리포터·환경 청정도 점수(0~100점) 및 SHA-256 검증 인증서·44개 정선 최적화 모듈·통합 Central Commander 원격 플릿 관제 및 무인 CLI 자동화를 제공하는 Windows 10/11(x64) 전용 WPF 솔루션입니다.

### 제작자 및 공식 채널 안내
- **개발자**: AhBiYout
- **저작권**: AhBiYout
- **GitHub 저장소**: https://github.com/AhBiYout-all ([WinPurifyPro](https://github.com/AhBiYout-all/WinPurifyPro))
- **공식 구글 블로그**: https://ahbiyoutvibe.blogspot.com/
- **소속**: https://www.cisnet.co.kr
- **소속회사**: (주)청운정보시스템
- **상세 문서 허브**: [`docs/README.md`](./docs/README.md) · [`docs/DOCUMENTATION_INDEX.md`](./docs/DOCUMENTATION_INDEX.md)

---

## 주요 구성 요소

- **단일 통합 WPF 데스크톱 앱 (`WinPurifyPro.csproj` → `WinPurifyPro.exe`)**: .NET 10.0 / .NET 8.0 LTS Windows 기반 Clean Handover 워크스페이스(8종 상황별·사용자 정의 프리셋·10대 안전/후처리 실행 옵션 연동·사전 준비도 5대 진단·타 세션 자동 로그오프·금고/VPN/원격툴/AI/CLI/썸네일·PSReadLine 이력 스캐너·드라이런 미리보기·Live Safepoint·선택적 VSS 복원지점·빠른 역할 템플릿 새 로컬 계정 마법사·환경 청정도 점수·SHA-256 인증서), **44개 정선 모듈**(`modules.manifest.json`, 표준 32개 + 특수 12개, 기본 전체 해제), 고위험/파괴적 작업 통합 경고 및 명시적 확인 체크박스 게이트, 조건부 상세 설명 툴팁(`IsDetailTooltipEnabled`), 전체 모달 스냅샷 복원/기본값 초기화, 사용자 확인 기반 Fail-closed SHA-256 검증 GitHub 셀프 업데이트, 트레이 HUD 및 `--commander` 플래그 기반 내장 Central Commander 콘솔.
- **Native C++ 커널 코어 (`main.cpp` → `PurifyEngineCore.dll`)**: Restart Manager 잠금 해제·소거, 자격 증명/세션 토큰 정화, 고속 유지보수(`ExecuteQuickMaintenance`: 휴지통·DNS·Temp), CNG HMAC-SHA256 가속, 하드웨어 WOL/ICMP, 고속 디렉터리 스캐너 (`build_dll.bat` CI 자동 컴파일).
- **Opt-In Zero-Trust 원격 관제 (`TLS 9874` + `TOFU` + `DPAPI`)**: 평문 HTTP `9870` 영구 폐지, 기본 비활성(Opt-In) 정책, 6자리 일회용 PIN 페어링, Challenge-Response Nonce 서명, 8종/사용자 정의 프리셋(단일/일괄) 원격 배포, `DryRunOnly` 사전 점검 & CSV/HTML 플릿 감사 리포트, `TeardownBenchRemoteAgent` 인수인계 자동 정리, `WinPurifyAgentService` 백그라운드 서비스.
- **웹 UI 레이아웃 프리뷰 (`index.tsx`, `src/*`)**: WPF 데스크톱 앱(`WinPurifyPro.exe`)의 Clean Handover · 44개 정선 모듈 · 계정 정화 · Central Commander UI 구조를 브라우저에서 사전 검증하기 위한 React + Tailwind CSS 레이아웃 프리뷰 워크스페이스.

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

> 참고: 앱 전체는 완전 오프라인 완결형으로 동작하며, 외부 API 키나 원격 텔레메트리 수집 없이 로컬 환경에서 실행됩니다. (Windows 바이너리 및 설치 패키지 빌드는 `build.bat` / `build.ps1` 및 `.NET 10.0 SDK` + `Inno Setup 6` 환경을 사용합니다.)
