# 🛡️ WinPurify Pro Central Commander - Architecture & Security Specification (`v4.80.17`)

**Version**: `v4.80.17`  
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
| **Layer 4: Challenge + Nonce + IP 바인딩** | HMAC-SHA256 + IP 검증 | 모든 요청에 ±300초 시계 오차 보정 타임스탬프·필수 1회용 `X-WinPurify-Nonce`(≥8자, 360초 리플레이 차단)·헤더/본문 Nonce/Timestamp 일치를 검증하며, 고위험 명령(`FreshHandover`, `AccountPurge`, `ZeroTraceReset`, `BrowserFactoryReset`, `ProfileSync`, `ProfileRestore`, `Reboot`, `Shutdown`, `Rollback`, `ForensicsWipe`)은 발급 IP와 일치하는 60초 유효 1회용 `ChallengeNonce`를 필수로 요구합니다. |

---

## 3. 📡 통신 프로토콜 및 포트 정의 (Ports & Headers)

- **TCP 9874 (Only TLS 1.2/1.3 Channel)**: HTTPS REST, 텔레메트리 및 PIN 페어링 전용 암호화 채널 (평문 HTTP `TCP 9870`은 `v4.75.0`에서 영구 제거됨)
- **UDP 9871 (Discovery Beacon)** + **`/24` 서브넷 병렬 TLS 스캔**: 공유기 브로드캐스트 차단 환경에서도 자동 노드 탐지(`HybridNodeDiscoveryService.cs`)

---

## 4. 🛠️ 핵심 API 엔드포인트 사양 (`RemoteAgentService.cs`)

### 4.1 인증 및 상태 조회
- **`GET /api/v1/telemetry`**: HMAC-SHA256 서명 인증을 거쳐 CPU/RAM/Disk, 51개 정선 모듈 적용 카운트, TLS 포트(`node.TlsPort`) 및 인증서 지문 반환
- **`GET /api/v1/auth/challenge`**: 클라이언트 IP에 바인딩된 60초 유효 일회용 `ChallengeNonce` 발급
- **`POST /api/v1/auth/pair`**: TLS 채널에서 6자리 PIN 검증 후 클러스터 키 및 TLS 지문 동기화

### 4.2 일괄 제어 명령 (`POST /api/v1/batch/*`)
- **`/api/v1/batch/fresh-handover`** (`FreshHandover`, Challenge 필수):
  - **8종 상황별 기본 프리셋**: `PreviousUsersAndSessions`, `SessionsOnly`, `FullMachineReset`, `CorporateTransfer`, `SharedClassroomReset`, `RepairShopOutbound`, `DevCredentialFocus`, `ResaleFactoryClean` 전체(원격접속 도구·AI/CLI 토큰·점프리스트 분리 타기팅 포함)를 `presetName`/`preset`로 지원하며, 사용자 정의 프리셋 배포 시 `customPresetName`, `customTargetDomains`, `customTargetArtifactIds`(지정 시 해당 ID만 정밀 선택), `removePreviousProfiles`를 함께 전달할 수 있습니다. (단일 노드/일괄 배포 모두 `ExecuteFreshHandoverForNodesAsync` 공용 경로 사용)
  - **안전·후처리 실행 옵션 오버라이드**: `terminateProcessesBeforePurge`, `createSafepoint`, `schedulePendingReboot`, `includeWlanReset`(미지정 시 프리셋 기본값 승계), `restartExplorerAfterReset`, `runQuickMaintenance`, `skipAutostartWipe`, `logoffDisconnectedSessions`, `createSystemRestorePoint`, `dryRunOnly`를 통해 원격 드라이런 점검 또는 실소거를 제어(`RemoteCommanderManager.BatchFreshHandoverAsync` 및 `CommanderViewModel.ExecuteFreshHandoverForNodesAsync` 전 항목 전파)하고 `CleanlinessScore`/`PendingReboot`/`RemainingProfiles`/`RemainingSessions`/`DryRunPlanned`/`Digest`/`Verified` 상세를 반환합니다. 완료된 일괄 실행 내역은 `ResultsReporter`(`FleetHandover` 유형) 이력에 자동 기록되어 HTML/CSV/JSON/Markdown 다중 감사 리포트로 통합 내보내기할 수 있습니다 (`CommanderMainWindow.xaml` 정책 선택 드롭다운 및 `HandoverFleetModal.tsx` `defaultCustomPresetId`/프리셋 연동 + CSV/HTML 일괄 감사 리포트 지원).
- **`/api/v1/batch/account-purge`** (`AccountPurge`, Challenge 필수): 15종 계정 및 세션 타깃 정화
- **`/api/v1/batch/zero-trace-reset`** (`ZeroTraceReset`, Challenge 필수): `ArgumentList` 기반 직접 실행으로 휴지통/DNS/Temp/고속 유지보수 및 클립보드·히스토리 초기화
- **`/api/v1/batch/quick-maintenance`** (`QuickMaintenance`): C++ Native / Win32 엔진 기반 고속 유지보수(휴지통 비우기·DNS 캐시 플러시·임시 파일 정리)
- **`/api/v1/batch/apply-preset`** (`ApplyPreset`): `Safe`, `Deep`, `Performance` (작업실·성능) 프리셋 배포
- **`/api/v1/batch/schedule`** / **`/unschedule`**: 자동 유지보수 작업 스케줄러 등록/해제
- **`/api/v1/batch/restore-point`** / **`/rollback`**: Live Safepoint 생성 및 롤백
- **`/api/v1/batch/browser-factory-reset`** / **`/forensics-wipe`** / **`/profile-sync`** / **`/profile-restore`** (Challenge 필수): 셸 호출 없는 안전한 단일 프로세스 종료(`ProcessSafetyHelper.SafeTerminateProcessesByNames` — 자체/조상 프로세스 및 트리 연쇄 종료 차단) 및 정션 안전 삭제(`ForceDeleteDirectory`)로 Chromium `User Data`/`Local State`(Chrome·Edge·Whale·Brave)/Firefox `profiles.ini`/PWA 앱 폴더까지 완전 초기화하고, `Default` 프로필 동기화는 `LocalSystem` 차단 + 최소 권한 SID ACL(`*S-1-5-18`, `*S-1-5-32-544`, `*S-1-5-32-545`) 적용 및 `/profile-restore` 원본 롤백과 `ResultsReporterService` 자동 기록을 지원합니다. (`CommanderMainWindow.xaml` 및 `HandoverFleetModal.tsx`는 조건부 상세 툴팁과 모달 스냅샷 복원/기본값 복원 및 위험 확인 게이트를 지원)
- **`/api/v1/batch/reboot`** / **`/shutdown`** (Challenge 필수): 4-Tier 강제 재부팅/종료
- **플릿 위험 작업 확인 게이트 (`v4.76.7` ~ `v4.76.8`)**: `CommanderMainWindow.xaml`의 `IsFleetRiskConfirmOpen` 모달(`IsFleetRiskAcknowledged` 변경 시 `CommandManager.InvalidateRequerySuggested()` 즉시 재평가) 및 `HandoverFleetModal.tsx`의 `fleetRiskAck` 체크박스를 통해 일괄/단일 고위험 명령(`FreshHandover` 실소거, `ZeroTrace`/`Deep` 프리셋, `Reboot`, `Shutdown`, `ZeroTraceReset`, `AccountPurge`, `ProfileSync`, `ProfileRestore`, `BrowserFactoryReset`) 실행 전 대상 PC·영향 내역·세이프포인트 안내 및 명시적 확인을 강제하며, 모든 `SingleNode*` 명령에도 `!IsExecutingBatch && param is RemoteNodeItem` 가드를 적용했습니다. (`DryRunOnly` 사전 점검은 경고 없이 즉시 실행)

---

## 5. 🧭 플릿 인벤토리 영속 저장 · 필터링 · 일괄 WOL/그룹 지정 (`v4.80.17`)

- **영속 저장소 (비민감 메타데이터 전용)**:
  - WPF: `%LocalAppData%\WinPurifyPro\commander_nodes.json` (임시 파일 원자적 교체 저장, `Services/FleetInventoryService.cs`)
  - 웹 프리뷰: `localStorage` 키 `winpurify_commander_nodes_v1` (`src/fleetInventory.ts`)
  - 저장 필드: `Name`, `IpAddress`, `Port`/`TlsPort`(기본 `9874`), `GroupName`, `MacAddress`(정규화 `AA:BB:CC:DD:EE:FF`), `TlsEnabled`, `TlsThumbprint`, `LastSeen` (클러스터 키·PIN·토큰 절대 미저장)
- **CSV / JSON 가져오기·내보내기**:
  - CSV 내보내기: UTF-8 BOM 및 스프레드시트 수식 인젝션(`=`, `+`, `-`, `@`, `\t`, `\r`) 중화
  - 가져오기: 5 MB 크기 제한, IP/호스트·포트(`1~65535`) 검증, MAC 정규화, `IP:TlsPort` 중복 병합 및 건너뜀 집계
- **실시간 필터링 & 동적 상태 표시**:
  - 검색어(노드명·IP·그룹·MAC·준비 상태), 그룹 필터, 상태 필터(`전체` / `온라인` / `오프라인` / `실패/점검` / `차단 있음`) 지원 (`CommanderMainWindow.xaml`, `index.tsx`, `HandoverFleetModal.tsx`)
  - 노드 카드 상태 배지를 `ONLINE`/`OFFLINE` 동적 전환으로 교정하고 MAC 배지 표시
- **일괄 Wake-on-LAN & 그룹 지정**:
  - `BatchWakeOnLanCommand`: 오프라인 선택 노드를 포함해 네이티브 매직 패킷(`RemoteCommanderManager.BatchWakeOnLanAsync`) 일괄 송신 및 오프라인 허용 실패 재시도
  - `BatchAssignGroupCommand`: 선택 노드의 그룹명을 일괄 변경 후 필터 옵션 및 영속 저장소에 즉시 반영
- **노드 편집 · 자동 갱신 · WOL 온라인 복귀 감시 (`v4.80.17`)**:
  - **인라인 노드 편집 모달**: 노드 카드 `✏️` 버튼/컨텍스트 메뉴로 이름·IP/호스트·TLS 포트(`1~65535`)·그룹·MAC 수정, 중복 `IP:Port` 차단, 엔드포인트 변경 시 고정 인증서 지문 및 온라인 상태 안전 초기화
  - **텔레메트리 자동 갱신**: Opt-In 토글 및 `15/30/60/120초` 주기 선택(`DispatcherTimer` / `setInterval`), 스캔·배치·WOL 감시 중 중복 실행 방지 및 종료 시 안전 해제(`StopBackgroundTimers()`)
  - **WOL 부팅 대기 폴링**: 오프라인 노드에 WOL 송신 후 3초 주기·최대 60초 응답 감시, 실시간 대기 배너 및 **`대기 중단`** 취소 버튼 제공

