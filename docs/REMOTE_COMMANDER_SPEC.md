# 🛡️ WinPurify Pro Central Commander - Architecture & Security Specification (`v4.75.1`)

**Version**: `v4.75.1`  
**Target Platform**: Windows 10 / 11 (x64) — Unified Desktop Controller (`WinPurifyPro.exe --commander`)  
**Classification**: Small Workshop & Multi-PC LAN Handover Architecture (Opt-In Zero-Trust TLS 1.3)

---

## 1. 🌐 시스템 개요 (System Overview)

WinPurify Pro Central Commander는 동일 로컬 네트워크(LAN), 소규모 작업실 공유기, 수리점 테스트 벤치의 다중 Windows PC를 중앙에서 실시간 모니터링하고 원격으로 **클린 환경 인수인계(`FreshHandover`), 통합 계정 정화(`AccountPurge`), 고속 유지보수(`QuickMaintenance`), 작업실 성능 프리셋 배포 및 무음 스케줄러 설정**을 수행하는 통합 관제 모드(`WinPurifyPro.exe --commander`)입니다. (`v4.75.0`에서 별도 `WinPurifyCommander.exe` 및 Electron 중복 콘솔은 단일 통합 바이너리로 통합되었습니다.)

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│              [중앙 관제 콘솔] WinPurify Pro Central Commander                   │
│                 (통합 WPF WinPurifyPro.exe --commander 모드)                     │
│                                                                                 │
│  • 6자리 일회용 PIN 기반 TLS 페어링 (POST /api/v1/auth/pair)                    │
│  • 하이브리드 LAN 노드 탐색 (멀티 NIC UDP:9871 + /24 서브넷 TLS:9874 스캔)      │
│  • TOFU (Trust On First Use) ECDSA P-256 인증서 SHA-256 지문 피닝               │
│  • Win32 DPAPI 암호화 키 볼트 (평문 HTTP 9870 영구 폐지)                         │
└───────────────────────────────────────┬─────────────────────────────────────────┘
                                        │
             ┌──────────────────────────┼──────────────────────────┐
             │ HTTPS TLS 1.2/1.3 (:9874)│ (HMAC-SHA256 + Nonce)    │
             ▼                          ▼                          ▼
   ┌───────────────────┐      ┌───────────────────┐      ┌───────────────────┐
   │  [Target Node 1]  │      │  [Target Node 2]  │      │  [Target Node 3]  │
   │  WinPurifyAgent   │      │  WinPurifyAgent   │      │  WinPurifyAgent   │
   │  (Opt-In 활성화)   │      │  (Opt-In 활성화)   │      │  (Opt-In 활성화)   │
   │  TLS :9874 (전용) │      │  TLS :9874 (전용) │      │  TLS :9874 (전용) │
   │  UDP :9871 (탐색) │      │  UDP :9871 (탐색) │      │  UDP :9871 (탐색) │
   └───────────────────┘      └───────────────────┘      └───────────────────┘
```

---

## 2. 🔒 Opt-In Zero-Trust 보안 모델 (Security Architecture)

| 보안 계층 | 기술 사양 | 상세 동작 원리 |
| :--- | :--- | :--- |
| **Layer 0: Opt-In 수신 정책** | 기본 비활성 + 자동 철수 | `DefaultRemoteAgentEnabled = false` 및 `installer.iss` `openremoteport` 기본 `unchecked`. 인수인계 완료 시 `TeardownBenchRemoteAgent`가 서비스·방화벽·클러스터 키 흔적을 자동 철수합니다. |
| **Layer 1: 암호화 전송 채널** | ECDSA P-256 TLS 1.2/1.3 (:9874) | `RemoteTlsServer.cs` 내장 `SslStream` 서버만 허용(평문 HTTP `9870` 영구 폐지)하며, Commander는 최초 접속 지문을 고정(TOFU)합니다. |
| **Layer 2: 암호화 키 금고** | Win32 DPAPI | 256-bit 난수 마스터 키(`WPP-STD-...`)를 DPAPI(LocalMachine)로 암호화 보관하며 평문 `secretKey` 전송 시 `401` 거부합니다. |
| **Layer 3: 1-Click 6자리 PIN 페어링** | `POST /api/v1/auth/pair` | 암호화된 TLS 9874 채널 또는 루프백에서만 6자리 일회용 PIN을 검증하여 안전하게 클러스터 키와 TLS 지문을 동기화합니다. |
| **Layer 4: Challenge + Nonce + IP 바인딩** | HMAC-SHA256 + IP 검증 | 모든 요청에 ±300초 시계 오차 보정 타임스탬프·필수 1회용 `X-WinPurify-Nonce`(≥8자, 360초 리플레이 차단)·헤더/본문 Nonce/Timestamp 일치를 검증하며, 고위험 명령(`FreshHandover`, `AccountPurge`, `ZeroTraceReset`, `Reboot`, `Shutdown`, `Rollback`, `ForensicsWipe`)은 발급 IP와 일치하는 60초 유효 1회용 `ChallengeNonce`를 필수로 요구합니다. |

---

## 3. 📡 통신 프로토콜 및 포트 정의 (Ports & Headers)

- **TCP 9874 (Only TLS 1.2/1.3 Channel)**: HTTPS REST, 텔레메트리 및 PIN 페어링 전용 암호화 채널 (평문 HTTP `TCP 9870`은 `v4.75.0`에서 영구 제거됨)
- **UDP 9871 (Discovery Beacon)** + **`/24` 서브넷 병렬 TLS 스캔**: 공유기 브로드캐스트 차단 환경에서도 자동 노드 탐지(`HybridNodeDiscoveryService.cs`)

---

## 4. 🛠️ 핵심 API 엔드포인트 사양 (`RemoteAgentService.cs`)

### 4.1 인증 및 상태 조회
- **`GET /api/v1/telemetry`**: HMAC-SHA256 서명 인증을 거쳐 CPU/RAM/Disk, 50개 정선 모듈 적용 카운트, TLS 포트(`node.TlsPort`) 및 인증서 지문 반환
- **`GET /api/v1/auth/challenge`**: 클라이언트 IP에 바인딩된 60초 유효 일회용 `ChallengeNonce` 발급
- **`POST /api/v1/auth/pair`**: TLS 채널에서 6자리 PIN 검증 후 클러스터 키 및 TLS 지문 동기화

### 4.2 일괄 제어 명령 (`POST /api/v1/batch/*`)
- **`/api/v1/batch/fresh-handover`** (`FreshHandover`, Challenge 필수): `presetName`/`preset`(`PreviousUsersAndSessions`, `SessionsOnly`, `FullMachineReset`), `terminateProcessesBeforePurge`, `schedulePendingReboot`, **`dryRunOnly`**, **`includeWlanReset`** 기반으로 원격 PC를 사전 드라이런 점검하거나 이전 사용자·브라우저 다중 프로필·AI/개발도구·OS 환경/자동실행(OEM 보호)·자격 증명/WLAN 프로파일을 소거하고 `PendingReboot`/`RemainingProfiles`/`RemainingSessions`/`DryRunPlanned`/`Digest`/`Verified` 상세를 반환 (`HandoverFleetModal.tsx`에서 `Mode`/`Digest` 추적 및 **CSV/HTML 일괄 감사 리포트** 내보내기 지원)
- **`/api/v1/batch/account-purge`** (`AccountPurge`, Challenge 필수): 15종 계정 및 세션 타깃 정화
- **`/api/v1/batch/zero-trace-reset`** (`ZeroTraceReset`, Challenge 필수): `ArgumentList` 기반 직접 실행으로 휴지통/DNS/Temp/고속 유지보수 및 클립보드·히스토리 초기화
- **`/api/v1/batch/quick-maintenance`** (`QuickMaintenance`): C++ Native / Win32 엔진 기반 고속 유지보수(휴지통 비우기·DNS 캐시 플러시·임시 파일 정리)
- **`/api/v1/batch/apply-preset`** (`ApplyPreset`): `Safe`, `Deep`, `Performance` (작업실·성능) 프리셋 배포
- **`/api/v1/batch/schedule`** / **`/unschedule`**: 자동 유지보수 작업 스케줄러 등록/해제
- **`/api/v1/batch/restore-point`** / **`/rollback`**: Live Safepoint 생성 및 롤백
- **`/api/v1/batch/browser-factory-reset`** / **`/forensics-wipe`** / **`/profile-sync`**: 셸 호출 없는 직접 프로세스 트리 종료(`Kill(true)` + `taskkill /F /T`) 및 정션 안전 삭제(`ForceDeleteDirectory`)로 Chromium `User Data`/`Local State`/Firefox `profiles.ini`/PWA 앱 폴더까지 완전 초기화하며 `SHChangeNotify`로 셸 아이콘을 갱신합니다. (`CommanderMainWindow.xaml` 및 `HandoverFleetModal.tsx`는 조건부 상세 툴팁과 모달 스냅샷 복원/기본값 복원을 지원)
- **`/api/v1/batch/reboot`** / **`/shutdown`** (Challenge 필수): 4-Tier 강제 재부팅/종료
