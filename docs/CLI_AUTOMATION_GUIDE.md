# WinPurify Pro Command-Line Interface (CLI) Guide (`v4.80.17`)

WinPurify Pro provides comprehensive command-line switches for **unattended Fresh Handover sanitization (including 8 differentiated situational presets & custom user presets)**, scheduled system maintenance, automatic Results Reporter audit logging, Opt-In Windows Service management, and unified Central Commander execution.

---

## 💻 CLI Switches Summary

| Switch | Syntax | Description |
|---|---|---|
| **Clean Handover (Auto)** | `--handover-auto`, `--zero-trace` | Headless execution: runs the selected situational or custom handover preset (defaults to `PreviousUsersAndSessions`) with coupled safety/post-cleanup options, executes 2nd-pass SHA-256 verification, **saves a permanent report to `%LocalAppData%\WinPurifyPro\execution_reports_history.json` (`ResultsReporterService`)**, and exits (`0` = clean verified, `2` = residual items remain). |
| **Preset Selector (Any)** | `--preset=<Name>` | Selects any of the 8 built-in presets (`PreviousUsersAndSessions`, `SessionsOnly`, `FullMachineReset`, `CorporateTransfer`, `SharedClassroomReset`, `RepairShopOutbound`, `DevCredentialFocus`, `ResaleFactoryClean`). |
| **Custom Saved Preset** | `--custom-preset=<Name>` | Loads a custom preset saved in `%CommonApplicationData%\WinPurifyPro\handover_custom_presets.json` and applies its target domains/artifact IDs and 8 coupled execution safety/post-cleanup flags. |
| **Corporate Transfer Shortcut** | `--corporate-transfer` | Runs `CorporateTransfer` (퇴사자·부서이동 사내 PC 인수인계 — removes previous profiles, clears browsers/apps/remote tools/OS credentials, preserves corporate Wi-Fi, remote agent & personal folders). |
| **Shared / Classroom Shortcut** | `--classroom-reset` | Runs `SharedClassroomReset` (공용·교육장·키오스크 일회성 세션 리셋 — preserves Windows accounts, Wi-Fi, Credential Vault, Startup/Run autostart & remote agent while resetting browsers/messengers/Jump Lists & Recycle/DNS/Temp). |
| **Repair Shop Outbound Shortcut** | `--repair-outbound` | Runs `RepairShopOutbound` (수리점·작업실 출고 전 점검 초기화 — removes test accounts, bench Wi-Fi & remote tools, runs Temp/Recycle/DNS maintenance, and tears down remote agent/firewall traces). |
| **Developer Credential Shortcut** | `--dev-focus` | Runs `DevCredentialFocus` (개발자·AI·원격접속 자격증명 집중 소거 — targets only Browsers, Git/SSH/AWS/kube/npm, Claude/OpenAI/Cursor/VS Code/JetBrains, PuTTY/WinSCP/AnyDesk/TeamViewer/RustDesk, Office WAM, Credential Vault/RDP & Wi-Fi while preserving OS layout, messengers & accounts). |
| **Resale / Factory Clean Shortcut** | `--resale-clean` | Runs `ResaleFactoryClean` (중고 매각·반납 전 완전 환경 초기화 — purges previous accounts, all sessions/remote tools/OS/Wi-Fi, personal folders with KFM/ReparsePoint protection, Temp/Recycle/DNS & remote agent). |
| **Legacy Preset Shortcuts** | `--sessions-only`, `--full-reset` | Direct shortcuts for `SessionsOnly` and `FullMachineReset`. |
| **Safety & Post-Cleanup Overrides** | `--include-wlan` / `--keep-wlan`, `--no-safepoint`, `--restart-explorer` / `--no-restart-explorer`, `--teardown-remote` / `--keep-remote`, `--quick-maintenance` / `--no-quick-maintenance`, `--skip-autostart` / `--wipe-autostart`, `--logoff-disconnected` / `--no-logoff-disconnected`, `--restore-point` / `--no-restore-point` | Overrides the preset's coupled safety and post-cleanup flags at runtime (e.g., force Temp/Recycle/DNS cleanup, preserve Startup autostart entries, keep corporate Wi-Fi, toggle disconnected session logoff, create a native VSS System Restore Point, or keep remote bench agent alive). |
| **Scheduled Maintenance Run** | `--schedule-run`, `--silent`, `/silent`, `--automated-run` | Runs the configured Task Scheduler optimization maintenance pass headlessly, **records an `Optimization` execution report in `execution_reports_history.json`**, and exits cleanly. |
| **Service Mode (Opt-In)** | `--service`, `-service`, `/service` | Runs `WinPurifyPro.exe` as the `WinPurifyAgentService` background daemon (Session 0, TLS 9874 only). |
| **Install / Uninstall Service** | `--install-service`, `--uninstall-service` | Registers/starts or stops/removes `WinPurifyAgentService` via Windows SCM (off by default unless opted in). |
| **Commander Mode** | `--commander`, `-commander`, `/commander` | Launches the integrated Central Commander Fleet Management GUI (`CommanderMainWindow.xaml`) directly from `WinPurifyPro.exe`. |
| **Deep Clean & Auto-Exit** | `--deep`, `--auto-exit` | Enables Deep-risk modules during automated runs and exits automatically upon completion. |
| **Post-Update Relaunch** | `--post-update`, `/post-update` | Passed automatically by `installer.iss` after `/SELFUPDATE=1 /AUTORUN=1` finishes so the restarted app logs and displays the update completion toast. |

---

## 🧹 Unattended Clean Handover Examples

### 1. Corporate Transfer (Previous Users + Apps/OS/Wi-Fi, Keep Personal Folder)
```cmd
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --handover-auto --corporate-transfer
```

### 2. Shared Classroom / Kiosk Session Reset (Preserve Accounts & Wi-Fi)
```cmd
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --handover-auto --classroom-reset
```

### 3. Repair Shop Outbound Cleanup (Remove Bench Profiles, Wi-Fi & Remote Agent)
```cmd
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --handover-auto --repair-outbound
```

### 4. Developer / AI Workstation Credential Focus (Preserve OS Layout & Accounts)
```cmd
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --handover-auto --dev-focus
```

### 5. Custom Saved Preset with Runtime Safety Override
```cmd
"C:\Program Files\WinPurify Pro\WinPurifyPro.exe" --handover-auto --custom-preset="사내 회계팀 반납 표준" --keep-remote
```

---

## ⏰ Automated Scheduled Task Example (Windows Task Scheduler)

Create a weekly automated maintenance task via an elevated Command Prompt:

```cmd
schtasks /create /tn "WinPurifyPro_AutoMaintenance" /tr "\"C:\Program Files\WinPurify Pro\WinPurifyPro.exe\" --schedule-run" /sc weekly /d SUN /st 03:00 /rl highest
```
