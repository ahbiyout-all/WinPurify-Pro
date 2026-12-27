<#
.SYNOPSIS
    WinPurify Pro — Read-Only Windows Smoke Test Script (v4.80.17)

.DESCRIPTION
    Non-destructive preflight verification script for real Windows 10/11 machines.
    Makes ZERO changes to registry, files, services, tasks, credentials, or clipboard.
    Outputs a structured PASS / WARN / FAIL summary and optional JSON report.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\windows-smoke-test.ps1
    powershell -ExecutionPolicy Bypass -File .\scripts\windows-smoke-test.ps1 -AppDir "C:\Program Files\WinPurifyPro" -JsonOut ".\smoke-report.json"
#>

[CmdletBinding()]
param(
    [string]$AppDir = (Split-Path -Parent $PSScriptRoot),
    [string]$JsonOut = ""
)

$ErrorActionPreference = "Stop"
$Results = New-Object System.Collections.Generic.List[object]

function Add-CheckResult {
    param(
        [string]$Id,
        [string]$Title,
        [ValidateSet("PASS", "WARN", "FAIL")]
        [string]$Status,
        [string]$Detail
    )
    $entry = [PSCustomObject]@{
        Id     = $Id
        Title  = $Title
        Status = $Status
        Detail = $Detail
    }
    $Results.Add($entry) | Out-Null

    $color = switch ($Status) {
        "PASS" { "Green" }
        "WARN" { "Yellow" }
        "FAIL" { "Red" }
    }
    Write-Host ("[{0}] {1} - {2}: {3}" -f $Status, $Id, $Title, $Detail) -ForegroundColor $color
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " WinPurify Pro Read-Only Windows Smoke Test (v4.80.17)" -ForegroundColor Cyan
Write-Host " AppDir: $AppDir" -ForegroundColor DarkCyan
Write-Host " Mode  : STRICT READ-ONLY (No system changes performed)" -ForegroundColor DarkCyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. OS & PowerShell Runtime
try {
    $os = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction Stop
    $psVer = $PSVersionTable.PSVersion.ToString()
    Add-CheckResult "ENV-01" "OS & PowerShell" "PASS" "$($os.Caption) ($($os.Version)) | PS $psVer"
} catch {
    Add-CheckResult "ENV-01" "OS & PowerShell" "WARN" "Unable to query Win32_OperatingSystem: $($_.Exception.Message)"
}

# 2. Elevation status (informational, non-failing)
try {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    $isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($isAdmin) {
        Add-CheckResult "ENV-02" "Administrator Elevation" "PASS" "Running with elevated Administrator token."
    } else {
        Add-CheckResult "ENV-02" "Administrator Elevation" "WARN" "Not elevated; restore-point and service checks may return WARN."
    }
} catch {
    Add-CheckResult "ENV-02" "Administrator Elevation" "WARN" "Could not evaluate token elevation: $($_.Exception.Message)"
}

# 3. Manifest Validation (modules.manifest.json)
$manifestPath = Join-Path $AppDir "modules.manifest.json"
if (-not (Test-Path -LiteralPath $manifestPath)) {
    Add-CheckResult "MAN-01" "Manifest Presence" "FAIL" "Missing file: $manifestPath"
} else {
    try {
        $rawManifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8
        $manifest = $rawManifest | ConvertFrom-Json
        $moduleList = if ($manifest -is [array]) { $manifest } elseif ($manifest.modules) { $manifest.modules } else { @() }
        $count = $moduleList.Count
        $uniqueIds = ($moduleList | ForEach-Object { $_.id } | Where-Object { $_ } | Select-Object -Unique).Count
        $hasHardcodedWin = $rawManifest -match '(?i)C:\\\\Windows\\\\|C:\\\\ProgramData\\\\'

        if ($count -eq 51 -and $uniqueIds -eq 51 -and -not $hasHardcodedWin) {
            Add-CheckResult "MAN-01" "Manifest Integrity" "PASS" "Valid JSON, $count unique modules, 0 hardcoded C:\Windows/C:\ProgramData paths."
        } elseif ($hasHardcodedWin) {
            Add-CheckResult "MAN-01" "Manifest Integrity" "FAIL" "Found hardcoded C:\Windows or C:\ProgramData path in manifest (modules=$count, uniqueIds=$uniqueIds)."
        } else {
            Add-CheckResult "MAN-01" "Manifest Integrity" "WARN" "Unexpected module count or duplicate IDs (count=$count, uniqueIds=$uniqueIds, expected=51)."
        }
    } catch {
        Add-CheckResult "MAN-01" "Manifest Integrity" "FAIL" "Invalid JSON in manifest: $($_.Exception.Message)"
    }
}

# 4. Binary & Native Core Presence (metadata only; never executes)
$exeCandidates = @(
    (Join-Path $AppDir "WinPurifyPro.exe"),
    (Join-Path $AppDir "bin\Release\net8.0-windows\win-x64\WinPurifyPro.exe"),
    (Join-Path $AppDir "bin\Release\net8.0-windows\WinPurifyPro.exe"),
    (Join-Path $AppDir "dist\WinPurifyPro.exe")
)
$foundExe = $exeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($foundExe) {
    $ver = (Get-Item -LiteralPath $foundExe).VersionInfo.ProductVersion
    Add-CheckResult "BIN-01" "WinPurifyPro.exe Presence" "PASS" "$foundExe (ProductVersion=$ver)"
} else {
    Add-CheckResult "BIN-01" "WinPurifyPro.exe Presence" "WARN" "WinPurifyPro.exe not found under AppDir (build artifact may be elsewhere)."
}

$dllCandidates = @(
    (Join-Path $AppDir "PurifyEngineCore.dll"),
    (Join-Path $AppDir "bin\Release\net8.0-windows\win-x64\PurifyEngineCore.dll"),
    (Join-Path $AppDir "dist\PurifyEngineCore.dll")
)
$foundDll = $dllCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($foundDll) {
    $dllVer = (Get-Item -LiteralPath $foundDll).VersionInfo.FileVersion
    Add-CheckResult "BIN-02" "PurifyEngineCore.dll Presence" "PASS" "$foundDll (FileVersion=$dllVer)"
} else {
    Add-CheckResult "BIN-02" "PurifyEngineCore.dll Presence" "WARN" "PurifyEngineCore.dll not found under AppDir (native build artifact may be elsewhere)."
}

# 5. VSS & Software Shadow Copy Provider (Read-Only Service Query)
foreach ($svcName in @("VSS", "swprv")) {
    try {
        $svc = Get-Service -Name $svcName -ErrorAction Stop
        Add-CheckResult "SVC-$svcName" "Service Query ($svcName)" "PASS" "Status=$($svc.Status), StartType=$($svc.StartType)"
    } catch {
        Add-CheckResult "SVC-$svcName" "Service Query ($svcName)" "FAIL" "Service missing or inaccessible: $($_.Exception.Message)"
    }
}

# 6. Restore Point Read-Only Query
try {
    $rps = @(Get-ComputerRestorePoint -ErrorAction Stop)
    Add-CheckResult "SYS-01" "Restore Point Query" "PASS" "Accessible (existing restore points: $($rps.Count))."
} catch {
    Add-CheckResult "SYS-01" "Restore Point Query" "WARN" "Could not enumerate restore points (elevation or System Protection disabled): $($_.Exception.Message)"
}

# 7. cmdkey /list Locale Regex Dry-Check (Counts only — never logs credential names)
try {
    $cmdkeyOut = & cmdkey.exe /list 2>&1
    if ($LASTEXITCODE -eq 0) {
        $matchesCount = @($cmdkeyOut | Where-Object { $_ -match '^\s*(대상|Target)\s*:' }).Count
        Add-CheckResult "TOOL-01" "cmdkey /list Regex Check" "PASS" "Command succeeded; matched $matchesCount target header(s) (KO/EN pattern)."
    } else {
        Add-CheckResult "TOOL-01" "cmdkey /list Regex Check" "WARN" "cmdkey.exe returned exit code $LASTEXITCODE."
    }
} catch {
    Add-CheckResult "TOOL-01" "cmdkey /list Regex Check" "FAIL" "Failed to invoke cmdkey.exe: $($_.Exception.Message)"
}

# 8. clip.exe Availability (Does NOT read or overwrite clipboard)
try {
    $clipCmd = Get-Command "clip.exe" -ErrorAction Stop
    Add-CheckResult "TOOL-02" "clip.exe Availability" "PASS" "Found at $($clipCmd.Source) (clipboard untouched)."
} catch {
    Add-CheckResult "TOOL-02" "clip.exe Availability" "FAIL" "clip.exe not found in PATH."
}

# 9. schtasks.exe Availability & Read-Only WinPurify Task Query
try {
    $schtasksCmd = Get-Command "schtasks.exe" -ErrorAction Stop
    $taskOut = & $schtasksCmd.Source /Query /FO CSV /NH 2>$null
    $wpTasks = @($taskOut | Where-Object { $_ -match 'WinPurify' }).Count
    Add-CheckResult "TOOL-03" "schtasks.exe Query" "PASS" "Available; detected $wpTasks WinPurify-related scheduled task(s)."
} catch {
    Add-CheckResult "TOOL-03" "schtasks.exe Query" "FAIL" "schtasks.exe failed: $($_.Exception.Message)"
}

# 10. WinPurifyAgentService Read-Only Status Query
try {
    $scCmd = Get-Command "sc.exe" -ErrorAction Stop
    $scOut = (& $scCmd.Source query WinPurifyAgentService 2>&1 | Out-String)
    if ($scOut -match 'STATE\s*:\s*\d+\s+([A-Z_]+)') {
        Add-CheckResult "AGT-01" "WinPurifyAgentService Status" "PASS" "Registered (State=$($Matches[1]))."
    } else {
        Add-CheckResult "AGT-01" "WinPurifyAgentService Status" "WARN" "Service not registered on this host (expected for portable mode)."
    }
} catch {
    Add-CheckResult "AGT-01" "WinPurifyAgentService Status" "WARN" "sc.exe query unavailable: $($_.Exception.Message)"
}

# Summary
$passCount = @($Results | Where-Object { $_.Status -eq "PASS" }).Count
$warnCount = @($Results | Where-Object { $_.Status -eq "WARN" }).Count
$failCount = @($Results | Where-Object { $_.Status -eq "FAIL" }).Count

Write-Host ""
Write-Host "----------------------------------------------------------" -ForegroundColor Cyan
Write-Host ("Summary: PASS={0} | WARN={1} | FAIL={2} (Total={3})" -f $passCount, $warnCount, $failCount, $Results.Count) -ForegroundColor Cyan
Write-Host "----------------------------------------------------------" -ForegroundColor Cyan

if (-not [string]::IsNullOrWhiteSpace($JsonOut)) {
    try {
        $report = [PSCustomObject]@{
            SchemaVersion = "1.0"
            ToolVersion   = "4.80.17"
            ExecutedAt    = (Get-Date).ToString("o")
            AppDir        = $AppDir
            ReadOnly      = $true
            Summary       = [PSCustomObject]@{
                Pass  = $passCount
                Warn  = $warnCount
                Fail  = $failCount
                Total = $Results.Count
            }
            Checks        = $Results
        }
        $parentDir = Split-Path -Parent $JsonOut
        if (-not [string]::IsNullOrWhiteSpace($parentDir) -and -not (Test-Path -LiteralPath $parentDir)) {
            New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
        }
        $report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $JsonOut -Encoding UTF8
        Write-Host "JSON report written to: $JsonOut" -ForegroundColor Green
    } catch {
        Write-Host "Failed to write JSON report: $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

if ($failCount -gt 0) {
    exit 1
}
exit 0
