# WinPurify Pro Enterprise Unattended Installation Guide (`v4.80.17`)

This guide covers silent, non-interactive (unattended) deployment strategies for **WinPurify Pro** across small workshops and corporate fleet environments via IT automation tools such as Microsoft Intune, SCCM (MECM), Group Policy (GPO), PDQ Deploy, and Ansible.

---

## 🚀 Quick Command Reference

| Deployment Scenario | Command Line | Description |
|---|---|---|
| **Standard Silent Install (Zero-Trust Opt-In)** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-` | Installs quietly with `openremoteport` **unchecked by default** (no open remote ports or background service unless opted in). |
| **Silent Install with Remote Agent Opt-In** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /TASKS="desktopicon,openremoteport"` | Explicitly enables TCP 9874 TLS 1.3 + UDP 9871 firewall rules and registers `WinPurifyAgentService` for workshop bench orchestration. |
| **Progress-Bar Only Silent Install** | `WinPurifyPro-Setup.exe /SILENT /SUPPRESSMSGBOXES /NORESTART /SP-` | Shows a minimal progress bar window without requiring user confirmation. |
| **Custom Installation Directory** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /DIR="D:\Apps\WinPurifyPro"` | Overrides the default install location (`C:\Program Files\WinPurify Pro`). |
| **Silent Logged Installation** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /LOG="C:\Logs\WinPurify_Install.log"` | Emits a complete installation log file for deployment verification. |
| **Clean Reinstall (Auto-Uninstall Previous)** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /CLEAN=1` | Silently removes any existing legacy version prior to installing the current version. |
| **Portable / No-Service Install** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /NOSERVICE=1` | Bypasses background Windows Service registration even if firewall tasks are requested. |
| **Auto-Launch Post-Install** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /AUTORUN=1` | Automatically launches `WinPurifyPro.exe` via elevated shell execution (`shellexec`) immediately after installation. |
| **In-Place Self-Update Handoff** | `WinPurifyPro-Setup.exe /SP- /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /SELFUPDATE=1 /AUTORUN=1` | Waits `2200ms` for the exiting client process to unlock handles, overwrites files in place, and relaunches `WinPurifyPro.exe --post-update`. |
| **No Desktop Icon** | `WinPurifyPro-Setup.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /TASKS="!desktopicon"` | Suppresses creation of the desktop shortcut icon. |
| **Silent Uninstallation** | `"C:\Program Files\WinPurify Pro\unins000.exe" /VERYSILENT /SUPPRESSMSGBOXES /NORESTART` | Removes the software and unregisters all services and firewall rules silently. |

---

## 🛠️ Automated Enterprise Deployment Scripts

### 1. PowerShell Script (`deploy-winpurify.ps1`)
```powershell
<#
.SYNOPSIS
    Automated Enterprise Installer for WinPurify Pro
.DESCRIPTION
    Installs WinPurify Pro silently, optionally opting in to remote agent provisioning.
#>
param (
    [string]$SetupPath = ".\WinPurifyPro-Setup.exe",
    [string]$InstallDir = "$env:ProgramFiles\WinPurify Pro",
    [switch]$EnableRemoteAgent,
    [switch]$Clean
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $SetupPath)) {
    Write-Error "[WinPurify Deploy] Installer not found at: $SetupPath"
    exit 1
}

$Arguments = @("/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-")
if ($InstallDir) { $Arguments += "/DIR=`"$InstallDir`"" }
if ($Clean) { $Arguments += "/CLEAN=1" }
if ($EnableRemoteAgent) {
    $Arguments += '/TASKS="desktopicon,openremoteport"'
} else {
    $Arguments += "/NOSERVICE=1"
}

Write-Host "[WinPurify Deploy] Executing silent installation..." -ForegroundColor Cyan
$Process = Start-Process -FilePath $SetupPath -ArgumentList $Arguments -Wait -PassThru

if ($Process.ExitCode -ne 0) {
    Write-Error "[WinPurify Deploy] Installer failed with exit code: $($Process.ExitCode)"
    exit $Process.ExitCode
}

Write-Host "[WinPurify Deploy] Installation completed successfully." -ForegroundColor Green

# Verify Windows Service state if opted in
if ($EnableRemoteAgent) {
    $Service = Get-Service -Name "WinPurifyAgentService" -ErrorAction SilentlyContinue
    if ($Service) {
        Write-Host "[WinPurify Deploy] Service 'WinPurifyAgentService' Status: $($Service.Status)" -ForegroundColor Green
    } else {
        Write-Warning "[WinPurify Deploy] Service not found. Attempting Opt-In registration..."
        $AppExe = Join-Path $InstallDir "WinPurifyPro.exe"
        if (Test-Path $AppExe) {
            Start-Process -FilePath $AppExe -ArgumentList "--install-service" -Wait
        }
    }
}
```

---

## 🛡️ Firewall & Network Configuration for Central Commander (Opt-In)

When `openremoteport` is explicitly selected during installation (or enabled inside Central Commander), WinPurify Pro provisions inbound/outbound Windows Firewall rules via `installer.iss` and `FirewallService.cs` (while removing any legacy plaintext `TCP 9870` rules):

- **TCP Port 9874**: Encrypted TLS 1.2/1.3 HTTPS API, Telemetry & 6-Digit PIN Pairing (Inbound on Client PC; plaintext HTTP `9870` is permanently disabled)
- **UDP Port 9871**: LAN Auto-Discovery Broadcast & Beacon (complemented by `/24` TLS discovery)
- **Security**: ECDSA P-256 TLS + TOFU Pinning, Win32 DPAPI Key Vault, HMAC-SHA256 + Mandatory 1-Time Nonce, Timestamp Match & Challenge IP Binding, `TeardownBenchRemoteAgent` cleanup after handover
