# Native Performance Extensions Technical Specification (v4.81.2)

## Overview
This document details the native C++ performance extensions integrated into `PurifyEngineCore.dll` to optimize kernel-cached directory scanning and Win32 safety instrumentation for the WinPurify Pro application.

## 1. Fast Volume Directory Scanner
### 동작 원리
- **목적**: .NET `System.IO` API보다 빠른 파일 시스템 탐색을 위해 Win32 API인 `FindFirstFileExW`를 최적화된 플래그(`FindExInfoBasic`, `FIND_FIRST_EX_LARGE_FETCH`)로 호출합니다.
- **주요 함수**:
  - `FastScanDirectoryNative(const wchar_t* rootPath, ...)`
- **세부사항**: 커널 레벨에서 파일 정보를 캐싱하여 관리하므로, 전체 스캔 속도가 비약적으로 향상됩니다. *(참고: 미사용 커스텀 풀 래퍼 `MemoryPool` / `NativeAllocate` / `NativeDeallocate`는 `v4.81.0` 코드 슬림화 과정에서 제거되었습니다.)*

## 2. 안정성 및 검증 (`v4.72.2` ~ `v4.81.0`)
- 모든 네이티브 함수는 CDecl 호출 규약을 따릅니다.
- `main.cpp`에서 스레드 안전성 보장을 위해 `g_IsEngineInitialized` 원자적 플래그와 `CalculateCpuLoadNative`의 `std::mutex` 잠금(`s_cpuMutex`)을 적용하며, `CreateNativeRestorePoint`의 `BEGIN_SYSTEM_CHANGE(100) -> END_SYSTEM_CHANGE(101)` 2단계 커밋, `PurifyApplicationSessionTokens`의 비존재 대상 내성(`& exit /b 0`), `PurifyWindowsCredentialsByFilter`의 `edge`/`chrome`/`browser`(`http*`) 키워드 분리 격리, `FlushIconAndFontCacheNative`의 `FILE_ATTRIBUTE_DIRECTORY | FILE_ATTRIBUTE_REPARSE_POINT` 가드 및 **`case 16` 네이티브 `SafeTerminateProcessesByImageNamesW` · `UnlockAndForceDeleteFile` Restart Manager의 Toolhelp32 조상 PID/`WinPurify*`/`RmCritical`/핵심 OS·셸 프로세스 보호(`CollectProtectedProcessIdsNative`, `IsPidProtectedNative`)**, `ExecuteProcessSilent` 타임아웃 시 `TerminateProcess` 고아 프로세스 회수와 `PurgeChromiumProfilesNative` 정션 안전 다중 프로필 정화·`GetDynamicSystemDriveW()` 동적 드라이브 해석을 제공합니다.
- `NativeEngineService.cs` 폴백 경로는 `IPAddress.TryParse`, 포트 경계(`1..65535`), `CryptographicOperations.FixedTimeEquals` 및 `AccountCredentialPurgeService`의 `try/finally` `CredFree` 핸들 해제를 통해 네이티브 DLL과 동일한 메모리·암호 안전성을 유지합니다.
- `build_dll.bat`는 CRLF 정규화 및 평탄화된 Visual Studio (`vswhere.exe`) 탐지 파이프라인으로 CI 릴리스 시 `PurifyEngineCore.dll`(`credui.lib`, `bcrypt.lib`)을 자동 컴파일합니다.
