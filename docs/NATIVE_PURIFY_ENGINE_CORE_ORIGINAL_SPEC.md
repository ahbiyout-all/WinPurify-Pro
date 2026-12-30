# 🧠 WinPurify Pro - 순수 창작 Native DLL 코어 동작 원리 및 정밀 명세서
# (Pure Original Native C++ Core Engine: Architecture, Mechanics & Diagnostics)

> **문서 버전**: v4.81.1  
> **갱신 일자**: 2026-12-29  
> **대상 모듈**: `PurifyEngineCore.dll` (Pure Native C++ x64 Dynamic Link Library)  
> **소스 파일**: `/main.cpp`, `/version.rc`, `/build_dll.bat`, `Services/NativeEngineService.cs`  
> **개발 및 아키텍트**: WinPurify Pro (개발 총괄: AhBiYout)  

---

## 📌 1. 개요 및 순수 창작 DLL의 개발 목적

WinPurify Pro는 소규모 작업실·수리점의 단일 PC Clean Handover 및 다중 PC 플릿 관제 환경에서 동작합니다. 파일 점유 해제, 자격 증명 및 다중 브라우저 세션 소거, 시스템 복원 지점 생성, 고속 디렉터리 분석을 수행할 때 **.NET CLR 런타임 오버헤드 및 PowerShell/CMD 서브프로세스 지연 한계**를 극복하기 위해 **순수 창작 C++ 네이티브 DLL (`PurifyEngineCore.dll`)**을 탑재하고 있습니다.

(`v4.75.0` 아키텍처 슬림화에서 `PurgeSystemStandbyListNative`·`CompressPhysicalRAM`·`SetKernelGameBoost` 위약 익스포트를 폐기했으며, **`v4.81.0`에서는 WPF/C# 호출처가 없던 미사용 익스포트 5종(`BackupRegistryHiveNative`, `ClearZoneIdentifierStreamNative`, `FastArpQueryNative`, `NativeAllocate`, `NativeDeallocate`)을 추가 제거하고 `CalculateCpuLoadNative` 초기 기준 샘플을 `0.0`으로 교정했습니다.**)

---

## 🔍 2. Native DLL (`PurifyEngineCore.dll`) 핵심 개선 및 유지보수 내역

1. **복원 지점 2단계 커밋 (`v4.75.1` ~ `v4.81.0`)**: `CreateNativeRestorePoint`는 `BEGIN_SYSTEM_CHANGE (100)` 직후 동일 `llSequenceNumber`로 `END_SYSTEM_CHANGE (101)` 커밋을 완결합니다. (미사용 하이브 저장 `BackupRegistryHiveNative` 대신 관리 코드 `LiveSafepointService`가 `Registry`/`Privacy` 다중 키 `.reg` 백업을 담당합니다.)
2. **비재귀(Iterative) & ReparsePoint 안전 디렉터리 탐색**: `FastScanDirectoryNative` 및 `PurgeChromiumProfilesNative`는 힙 기반 벡터 스택(`std::vector<std::wstring>`)과 `FILE_ATTRIBUTE_REPARSE_POINT` 가드를 적용해 스택 오버플로와 NTFS 정션/심볼릭 링크 우회 삭제를 원천 차단합니다.
3. **고아 프로세스 회수 & 스레드 안전 CPU 계측 (`v4.75.1` ~ `v4.81.0`)**: `ExecuteProcessSilent`는 `WAIT_TIMEOUT` 발생 시 `TerminateProcess`로 하위 프로세스를 즉시 회수하며, `PurifyApplicationSessionTokens`는 미존재 경로 정리 시 `& exit /b 0`으로 정상 종료를 보장하고, `CalculateCpuLoadNative`는 `std::mutex` 잠금 및 첫 샘플 `0.0` 기준으로 다중 스레드 경합과 거짓 부하 표시를 차단합니다.
4. **동적 시스템 드라이브 해석 (`GetDynamicSystemDriveW`) & 자격증명/아이콘 캐시 안전 가드 (`v4.80.15`)**: `C:\` 하드코딩을 제거해 비표준 드라이브 문자가 부여된 Windows 설치 환경에서도 정확히 동작하며, `PurifyWindowsCredentialsByFilter`에서 `edge`/`chrome` 단독 필터와 `browser`(`http*`) 매칭을 분리해 타 브라우저/HTTP 자격증명 오삭제를 방지하고 `FlushIconAndFontCacheNative`에 `FILE_ATTRIBUTE_DIRECTORY | FILE_ATTRIBUTE_REPARSE_POINT` 가드를 적용했습니다.

---

## ⚡ 3. `PurifyEngineCore.dll` 5대 핵심 기능 및 동작 원리

### 🔓 [기능 1] Windows Restart Manager 기반 실시간 파일 점유 언락커 및 강제 소거
> **C-API**: `int UnlockAndForceDeleteFile(const wchar_t* filePath, int terminateLockingProcess)`, `int GetFileLockingProcesses(...)`
- `rstrtmgr.dll` (`RmStartSession` → `RmRegisterResources` → `RmGetList`)로 파일을 점유 중인 PID를 추출하고 시스템 핵심 프로세스(PID <= 4)와 자기 자신·조상 프로세스를 제외한 잠금 프로세스를 정리한 뒤 삭제하며, 불가피한 커널 잠금 파일은 `MoveFileExW(..., MOVEFILE_DELAY_UNTIL_REBOOT)`로 재부팅 소거를 예약합니다.

### 💾 [기능 2] 네이티브 시스템 복원 지점 & 고속 디렉터리 스캐너
> **C-API**: `int CreateNativeRestorePoint(...)`, `int FastScanDirectoryNative(...)`
- Live Safepoint 백업 게이트 직전 PowerShell 생성 지연 없이 시스템 복원 지점을 생성하며(PowerShell 폴백 설명 문자열 메타문자 살균 포함), 비재귀 `FindFirstFileExW(FindExInfoBasic | FIND_FIRST_EX_LARGE_FETCH)`로 볼륨 크기를 고속 집계합니다.

### 🔑 [기능 3] Windows 자격 증명(Vault) & 다중 브라우저/앱 세션 토큰 정화
> **C-API**: `int PurifyWindowsCredentialsByFilter(const wchar_t* filterKeyword)`, `int PurifyApplicationSessionTokens(int appType)`
- `CredEnumerateW`/`CredDeleteW`로 Windows 자격 증명 보관함을 필터별로 직접 소거하고, Chrome·Edge(`Default`, `Profile *`, `Guest Profile`, `Local State`) 및 MS/Adobe/Autodesk/Notion/네트워크 공유 세션을 `PurgeChromiumProfilesNative`로 정밀 초기화합니다.

### 🎨 [기능 4] Windows 셸 아이콘 캐시 복구 & 고속 유지보수 (`ExecuteQuickMaintenance`)
> **C-API**: `int FlushIconAndFontCacheNative()`, `int ExecuteQuickMaintenance(int type)`
- `SHChangeNotify(SHCNE_ASSOCCHANGED)` 기반 아이콘 캐시 즉시 갱신과 함께, `ExecuteQuickMaintenance`로 실무 유지보수 3종(`1: 휴지통 비우기 SHEmptyRecycleBinW`, `2: DNS 캐시 플러시 DnsFlushResolverCache`, `3: 임시 폴더 정리`)을 셸 호출 없이 고속 실행합니다.

### 🛡️ [기능 5] 하드웨어 WOL / ICMP & CNG HMAC-SHA256 인증 / 플릿 헬스 · 격리 진단
> **C-API**: `SendMagicPacketNative`, `FastIcmpPingNative`, `SignCommanderPayloadNative`, `VerifyCommanderPayloadNative`, `QuerySystemFleetHealthNative`, `GetProcessIsolationCapabilitiesNative`
- `bcrypt.dll` CNG 가속 및 Constant-Time XOR 비교(`strnlen(..., 65) != 64` 가드)로 커맨더 페이로드를 서명·검증하고, `GetSystemTimes`/`GlobalMemoryStatusEx` 기반으로 다중 PC 플릿 헬스를 서브밀리초 단위로 측정합니다.

---

## 💻 4. `PurifyEngineCore.dll` 공식 C-API 익스포트 목록 (`main.cpp`)

```cpp
extern "C" {
    __declspec(dllexport) int   __cdecl InitializeEngine();
    __declspec(dllexport) void  __cdecl ShutdownEngine();

    // 파일 언락 & 강제 소거
    __declspec(dllexport) int   __cdecl UnlockAndForceDeleteFile(const wchar_t* filePath, int terminateLockingProcess);
    __declspec(dllexport) int   __cdecl GetFileLockingProcesses(const wchar_t* filePath, DWORD* outPids, int maxPids, int* outCount);

    // 복원 지점 & 디렉터리 비재귀 스캐너
    __declspec(dllexport) int   __cdecl CreateNativeRestorePoint(const wchar_t* description, int eventType, int restorePointType);
    __declspec(dllexport) int   __cdecl FastScanDirectoryNative(const wchar_t* rootPath, const wchar_t* filterExtension, __int64* outTotalBytes, int* outCount);

    // 셸 캐시 & 고속 유지보수
    __declspec(dllexport) int   __cdecl FlushIconAndFontCacheNative();
    __declspec(dllexport) int   __cdecl ExecuteQuickMaintenance(int type);

    // 자격 증명 & 다중 브라우저/앱 세션 토큰 소거
    __declspec(dllexport) int   __cdecl PurifyWindowsCredentialsByFilter(const wchar_t* filterKeyword);
    __declspec(dllexport) int   __cdecl PurifyApplicationSessionTokens(int appType);

    // 커맨더 WOL / ICMP / CNG HMAC-SHA256 / 플릿 헬스 / 프로세스 격리 진단
    __declspec(dllexport) int   __cdecl SendMagicPacketNative(const char* macAddressStr, const char* broadcastIpStr, int port);
    __declspec(dllexport) int   __cdecl FastIcmpPingNative(const char* targetIpStr, DWORD timeoutMs, DWORD* outRoundTripTimeMs);
    __declspec(dllexport) int   __cdecl SignCommanderPayloadNative(const char* payload, const char* secretKey, char* outSignatureHex, int maxOutLen);
    __declspec(dllexport) int   __cdecl VerifyCommanderPayloadNative(const char* payload, const char* secretKey, const char* expectedSignatureHex);
    __declspec(dllexport) int   __cdecl QuerySystemFleetHealthNative(DWORD* outCpuUsagePercent, __int64* outFreeRamBytes, __int64* outTotalRamBytes, __int64* outFreeDiskBytes, int* outProcessCount);
    __declspec(dllexport) int   __cdecl GetProcessIsolationCapabilitiesNative();
}
```

---

## 🛡️ 5. 안정성 및 폴백 정책 (Safety Policy)

1. **`DllNotFoundException` 완전 격리**: `NativeEngineService.cs`는 `IsNativeCoreAvailable()` 게이트웨이로 DLL 존재를 사전 점검하며, DLL 미탑재 시 C# / Win32 시스템 DLL (`dnsapi.dll`, `shell32.dll`, `CryptographicOperations.FixedTimeEquals`, `UdpClient`) 폴백으로 안전하게 전환됩니다.
2. **입력 경계 & 메모리 무결성**: 모든 경로 버퍼는 `std::wstring` 힙 할당을 사용하며, IPv4(`inet_pton == 1`), 포트(`1..65535`), HMAC 64바이트(`strnlen == 64`) 경계 검증을 통과한 입력만 처리합니다.
