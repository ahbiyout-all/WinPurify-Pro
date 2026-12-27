@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"
title PurifyEngineCore.dll Native Builder

set "FINAL_EXIT=0"

echo =====================================================================
echo    PurifyEngineCore.dll Native C++ Compiler ^& Diagnostics
echo    Target: x64 Release Optimization /O2 /MT (or MinGW -O3)
echo =====================================================================
echo.

:: 1. Check if cl.exe is already available in current PATH
where cl.exe >nul 2>&1
if not errorlevel 1 (
    echo [*] Detected MSVC compiler (cl.exe^) in current environment.
    goto :DO_MSVC_COMPILE
)

:: 2. Locate Visual Studio using vswhere.exe (Official Locator)
echo [*] Searching for Visual Studio installation via vswhere...
set "VSWHERE="
if defined ProgramFiles(x86) if exist "%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" (
    set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
)
if not defined VSWHERE if defined ProgramFiles if exist "%ProgramFiles%\Microsoft Visual Studio\Installer\vswhere.exe" (
    set "VSWHERE=%ProgramFiles%\Microsoft Visual Studio\Installer\vswhere.exe"
)

if defined VSWHERE (
    set "VS_PATH="
    "%VSWHERE%" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath > "%TEMP%\winpurify_vswhere_dll.tmp" 2>nul
    if exist "%TEMP%\winpurify_vswhere_dll.tmp" (
        set /p VS_PATH=<"%TEMP%\winpurify_vswhere_dll.tmp"
        del /f /q "%TEMP%\winpurify_vswhere_dll.tmp" >nul 2>&1
    )
    if defined VS_PATH if exist "!VS_PATH!\VC\Auxiliary\Build\vcvars64.bat" (
        echo [+] Found Visual Studio at: !VS_PATH!
        call "!VS_PATH!\VC\Auxiliary\Build\vcvars64.bat" >nul 2>&1
        cd /d "%~dp0"
        where cl.exe >nul 2>&1
        if not errorlevel 1 goto :DO_MSVC_COMPILE
    )
)

:: 3. Fallback path scanning for VS 2022 / 2019 / 2017 / BuildTools (avoid parentheses inside FOR IN lists)
echo [*] Scanning standard Visual Studio directories...
if defined ProgramFiles call :SCAN_VS_ROOT "%ProgramFiles%"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

if defined ProgramFiles(x86) call :SCAN_VS_ROOT "%ProgramFiles(x86)%"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

call :SCAN_VS_ROOT "C:\Program Files"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

call :SCAN_VS_ROOT "C:\Program Files (x86)"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

call :SCAN_VS_ROOT "D:\Program Files"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

call :SCAN_VS_ROOT "D:\Program Files (x86)"
where cl.exe >nul 2>&1
if not errorlevel 1 goto :DO_MSVC_COMPILE

:: 4. Check for MinGW-w64 (g++.exe) or Clang (clang++.exe)
where g++.exe >nul 2>&1
if not errorlevel 1 (
    echo [*] MSVC not found, but GCC (g++.exe^) detected!
    goto :DO_GCC_COMPILE
)

where clang++.exe >nul 2>&1
if not errorlevel 1 (
    echo [*] MSVC not found, but LLVM Clang (clang++.exe^) detected!
    goto :DO_CLANG_COMPILE
)

:: 5. No C++ Compiler Found
goto :ERROR_NO_COMPILER

:SCAN_VS_ROOT
set "VS_ROOT=%~1"
for %%Y in (2022 2019 2017) do (
    for %%E in (Enterprise Professional Community BuildTools Preview) do (
        if exist "!VS_ROOT!\Microsoft Visual Studio\%%Y\%%E\VC\Auxiliary\Build\vcvars64.bat" (
            echo [+] Found Visual Studio vcvars64: !VS_ROOT!\Microsoft Visual Studio\%%Y\%%E
            call "!VS_ROOT!\Microsoft Visual Studio\%%Y\%%E\VC\Auxiliary\Build\vcvars64.bat" >nul 2>&1
            cd /d "%~dp0"
            where cl.exe >nul 2>&1
            if not errorlevel 1 goto :EOF
        )
    )
)
goto :EOF

:DO_MSVC_COMPILE
if not exist "main.cpp" goto :ERROR_NO_SOURCE

echo [+] Compiling main.cpp with MSVC cl.exe (x64 Release /O2 /MT^)...
set "BUILD_EXIT_CODE=1"
if exist "version.rc" rc.exe /nologo version.rc >nul 2>&1
if exist "version.res" (
    cl.exe /LD /O2 /MT /EHsc /std:c++17 /utf-8 /DUNICODE /D_UNICODE main.cpp version.res /Fe"PurifyEngineCore.dll" advapi32.lib shell32.lib psapi.lib user32.lib ole32.lib oleaut32.lib ws2_32.lib iphlpapi.lib credui.lib bcrypt.lib /link /OUT:"PurifyEngineCore.dll" /NOLOGO
    set "BUILD_EXIT_CODE=!errorlevel!"
    del /f /q "version.res" >nul 2>&1
) else (
    cl.exe /LD /O2 /MT /EHsc /std:c++17 /utf-8 /DUNICODE /D_UNICODE main.cpp /Fe"PurifyEngineCore.dll" advapi32.lib shell32.lib psapi.lib user32.lib ole32.lib oleaut32.lib ws2_32.lib iphlpapi.lib credui.lib bcrypt.lib /link /OUT:"PurifyEngineCore.dll" /NOLOGO
    set "BUILD_EXIT_CODE=!errorlevel!"
)
if exist "main.obj" del /f /q "main.obj" >nul 2>&1
if exist "main.exp" del /f /q "main.exp" >nul 2>&1
if exist "main.lib" del /f /q "main.lib" >nul 2>&1
if exist "PurifyEngineCore.exp" del /f /q "PurifyEngineCore.exp" >nul 2>&1
if exist "PurifyEngineCore.lib" del /f /q "PurifyEngineCore.lib" >nul 2>&1

if "!BUILD_EXIT_CODE!"=="0" if exist "PurifyEngineCore.dll" goto :SUCCESS_DLL
goto :ERROR_BUILD_FAIL

:DO_GCC_COMPILE
if not exist "main.cpp" goto :ERROR_NO_SOURCE

echo [+] Compiling main.cpp with MinGW-w64 g++ (x64 Release -O3^)...
set "BUILD_EXIT_CODE=1"
if exist "version.rc" windres version.rc -O coff -o version.res >nul 2>&1
if exist "version.res" (
    g++ -shared -O3 -std=c++17 -DUNICODE -D_UNICODE main.cpp version.res -o PurifyEngineCore.dll -ladvapi32 -lshell32 -lpsapi -luser32 -lole32 -loleaut32 -lws2_32 -liphlpapi -lcredui -lbcrypt -static -static-libgcc -static-libstdc++
    set "BUILD_EXIT_CODE=!errorlevel!"
    del /f /q "version.res" >nul 2>&1
) else (
    g++ -shared -O3 -std=c++17 -DUNICODE -D_UNICODE main.cpp -o PurifyEngineCore.dll -ladvapi32 -lshell32 -lpsapi -luser32 -lole32 -loleaut32 -lws2_32 -liphlpapi -lcredui -lbcrypt -static -static-libgcc -static-libstdc++
    set "BUILD_EXIT_CODE=!errorlevel!"
)

if "!BUILD_EXIT_CODE!"=="0" if exist "PurifyEngineCore.dll" goto :SUCCESS_DLL
goto :ERROR_BUILD_FAIL

:DO_CLANG_COMPILE
if not exist "main.cpp" goto :ERROR_NO_SOURCE

echo [+] Compiling main.cpp with LLVM clang++ (x64 Release -O3^)...
clang++ -shared -O3 -std=c++17 -DUNICODE -D_UNICODE main.cpp -o PurifyEngineCore.dll -ladvapi32 -lshell32 -lpsapi -luser32 -lole32 -loleaut32 -lws2_32 -liphlpapi -lcredui -lbcrypt
set "BUILD_EXIT_CODE=!errorlevel!"

if "!BUILD_EXIT_CODE!"=="0" if exist "PurifyEngineCore.dll" goto :SUCCESS_DLL
goto :ERROR_BUILD_FAIL

:SUCCESS_DLL
echo.
echo =====================================================================
echo    [SUCCESS] PurifyEngineCore.dll build succeeded!
echo    - Path: %~dp0PurifyEngineCore.dll
echo =====================================================================
set "FINAL_EXIT=0"
goto :FINISH_DLL

:ERROR_NO_SOURCE
echo.
echo [ERROR] main.cpp was not found in the current directory.
set "FINAL_EXIT=1"
goto :FINISH_DLL

:ERROR_BUILD_FAIL
echo.
echo [ERROR] Compiler execution failed to produce PurifyEngineCore.dll (Exit Code: %BUILD_EXIT_CODE%^).
set "FINAL_EXIT=1"
goto :FINISH_DLL

:ERROR_NO_COMPILER
echo.
echo ---------------------------------------------------------------------
echo  [INFO] No C++ compiler (MSVC, GCC, Clang^) detected in environment.
echo ---------------------------------------------------------------------
echo  * PurifyEngineCore.dll is the C++ Native acceleration module.
echo  * Without it, WinPurify Pro runs cleanly using the C# fallback engine.
echo ---------------------------------------------------------------------
set "FINAL_EXIT=1"
goto :FINISH_DLL

:FINISH_DLL
echo.
if /i "%~1"=="nopause" exit /b %FINAL_EXIT%
if /i "%~2"=="nopause" exit /b %FINAL_EXIT%
echo Press any key to continue...
pause
exit /b %FINAL_EXIT%
