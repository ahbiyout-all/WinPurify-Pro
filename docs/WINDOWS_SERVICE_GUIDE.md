# WinPurifyAgentService Architecture & Management Guide (`v4.80.17`)

This document details the background **Opt-In Windows Service (`WinPurifyAgentService`)** architecture in WinPurify Pro, enabling autonomous fleet maintenance and Zero-Trust remote management from **WinPurify Central Commander (`WinPurifyPro.exe --commander`)**.

---

## 🏛️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                 Central Commander Console                   │
│             (Unified WinPurifyPro.exe --commander)          │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────────┐
            │  TLS 1.2/1.3 + HMAC-SHA256 + Nonce      │
            │  • TCP 9874: Encrypted HTTPS TLS Only   │
            │  • UDP 9871: LAN Auto-Discovery Beacon  │
            └──────────────────┬──────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                       Client Endpoint                       │
├──────────────────────────────┬──────────────────────────────┤
│  Mode 1: Windows Service     │  Mode 2: Interactive Desktop │
│  (WinPurifyAgentService)     │  (WinPurifyPro.exe GUI)      │
│  - Opt-In (Off by default)   │  - User Interactive Session  │
│  - Session 0 Background      │  - Clean Handover Workspace  │
│  - LocalSystem Privileges    │  - Real-time HUD & Tray      │
│  - Disabled in Portable Mode │  - DPAPI Cluster Key Vault   │
└──────────────────────────────┴──────────────────────────────┘
```

> **Note (`v4.75.0`)**: Following the Zero-Trust Opt-In policy, plaintext HTTP `TCP 9870` has been permanently removed, `DefaultRemoteAgentEnabled = false`, and `installer.iss` leaves `openremoteport` unchecked by default. `WindowsServiceHost.EnsureServiceRegisteredAsync()` skips registration in Portable mode (`AppEnvironment.IsInstalled == false`) and invokes `%SystemRoot%\System32\sc.exe` explicitly. Upon completion of Clean Handover, `TeardownBenchRemoteAgent` automatically stops/removes temporary bench services and firewall exceptions.

---

## ⚙️ Service Specifications

- **Service Name**: `WinPurifyAgentService`
- **Display Name**: `WinPurify Pro Remote Agent Service`
- **Description**: `WinPurify Pro 중앙 관제(Central Commander) 원격 최적화 및 유지보수 명령 수신 백그라운드 서비스`
- **Binary Path**: `"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --service`
- **Startup Type**: Automatic (`SERVICE_AUTO_START`, when opted in)
- **Account**: `NT AUTHORITY\LocalSystem`

---

## 🔧 Service Management Commands

### 1. Built-in Application CLI Commands
```cmd
:: Opt-In Install and Start Service (provisions TCP 9874 TLS & UDP 9871 firewall rules)
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --install-service

:: Stop and Uninstall Service
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --uninstall-service

:: Run Service Interactively (Console Debug Mode)
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --service
```

### 2. Windows Native `sc.exe` Commands
```cmd
sc query WinPurifyAgentService
sc start WinPurifyAgentService
sc stop WinPurifyAgentService
sc delete WinPurifyAgentService
```

### 3. PowerShell Service Cmdlets
```powershell
Get-Service -Name WinPurifyAgentService
Start-Service -Name WinPurifyAgentService
Stop-Service -Name WinPurifyAgentService
Restart-Service -Name WinPurifyAgentService
```
