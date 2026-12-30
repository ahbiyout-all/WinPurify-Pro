using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    public class SafepointRecord
    {
        public string Id { get; set; } = Guid.NewGuid().ToString("N");
        public DateTime Timestamp { get; set; } = DateTime.Now;
        public string Description { get; set; } = "Pre-Optimization Snapshot";
        public List<string> OptimizedTaskIds { get; set; } = new();
        public List<string> BackupRegFiles { get; set; } = new();
        public long ReclaimedBytes { get; set; }
    }

    public static class LiveSafepointService
    {
        private static readonly string BackupDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "WinPurifyPro",
            "Safepoints"
        );

        static LiveSafepointService()
        {
            try
            {
                Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            }
            catch { }
            try
            {
                if (!Directory.Exists(BackupDir))
                {
                    Directory.CreateDirectory(BackupDir);
                }
            }
            catch { }
        }

        public static async Task<SafepointRecord> CreateSafepointAsync(List<OptimizationTask> tasks, long totalReclaimed)
        {
            return await Task.Run(() =>
            {
                var record = new SafepointRecord
                {
                    Timestamp = DateTime.Now,
                    Description = $"Live Snapshot before {tasks.Count} Tasks",
                    ReclaimedBytes = totalReclaimed
                };

                foreach (var t in tasks)
                {
                    record.OptimizedTaskIds.Add(t.Id);
                    // Backup sensitive registry targets before clean (Registry & Privacy reg delete commands)
                    if ((t.Category == TaskCategory.Registry || t.Category == TaskCategory.Privacy) &&
                        !string.IsNullOrWhiteSpace(t.FastCliCommand) &&
                        t.FastCliCommand.Contains("reg delete", StringComparison.OrdinalIgnoreCase))
                    {
                        var regPaths = ExtractRegPaths(t.FastCliCommand);
                        for (int idx = 0; idx < regPaths.Count; idx++)
                        {
                            string backupFile = Path.Combine(BackupDir, $"{record.Id}_{t.Id}_{idx}.reg");
                            if (ExportRegistryKey(regPaths[idx], backupFile))
                            {
                                record.BackupRegFiles.Add(backupFile);
                            }
                        }
                    }
                }

                try
                {
                    string shortId = record.Id.Length >= 6 ? record.Id.Substring(0, 6) : record.Id;
                    string filePath = Path.Combine(BackupDir, $"safepoint_{record.Timestamp:yyyyMMdd_HHmmss}_{shortId}.json");
                    string json = JsonSerializer.Serialize(record, new JsonSerializerOptions { WriteIndented = true });
                    WriteSafepointJsonAtomic(filePath, json);
                }
                catch { }

                return record;
            }).ConfigureAwait(false);
        }

        public static async Task<bool> RollbackSafepointAsync(SafepointRecord record)
        {
            return await Task.Run(() =>
            {
                if (record.BackupRegFiles == null || record.BackupRegFiles.Count == 0)
                {
                    return false;
                }

                bool allSuccess = true;
                int importedCount = 0;
                foreach (var regFile in record.BackupRegFiles)
                {
                    if (!File.Exists(regFile))
                    {
                        allSuccess = false;
                        continue;
                    }

                    var psi = new ProcessStartInfo
                    {
                        FileName = "reg.exe",
                        UseShellExecute = false,
                        CreateNoWindow = true
                    };
                    psi.ArgumentList.Add("import");
                    psi.ArgumentList.Add(regFile);
                    using var proc = Process.Start(psi);
                    if (proc == null)
                    {
                        allSuccess = false;
                        continue;
                    }
                    if (!proc.WaitForExit(3000))
                    {
                        try { proc.Kill(); } catch { }
                        allSuccess = false;
                        continue;
                    }
                    if (proc.ExitCode == 0)
                    {
                        importedCount++;
                    }
                    else
                    {
                        allSuccess = false;
                    }
                }
                return allSuccess && importedCount > 0;
            }).ConfigureAwait(false);
        }

        private static List<string> ExtractRegPaths(string cmd)
        {
            var results = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                var matches = Regex.Matches(
                    cmd,
                    @"reg(?:\.exe)?\s+delete\s+(?:""([^""]+)""|([^\s&|;""]+))",
                    RegexOptions.IgnoreCase);

                foreach (Match match in matches)
                {
                    string keyPath = match.Groups[1].Success ? match.Groups[1].Value : match.Groups[2].Value;
                    keyPath = keyPath.Trim();
                    if (!string.IsNullOrWhiteSpace(keyPath) && seen.Add(keyPath))
                    {
                        results.Add(keyPath);
                    }
                }
            }
            catch { }
            return results;
        }

        private static void WriteSafepointJsonAtomic(string filePath, string json)
        {
            string tempPath = $"{filePath}.{Guid.NewGuid():N}.tmp";
            try
            {
                if (!Directory.Exists(BackupDir))
                {
                    Directory.CreateDirectory(BackupDir);
                }
                File.WriteAllText(tempPath, json);
                File.Move(tempPath, filePath, overwrite: true);
            }
            finally
            {
                if (File.Exists(tempPath))
                {
                    try { File.Delete(tempPath); } catch { }
                }
            }
        }

        private static bool ExportRegistryKey(string keyPath, string targetFile)
        {
            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = "reg.exe",
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                psi.ArgumentList.Add("export");
                psi.ArgumentList.Add(keyPath);
                psi.ArgumentList.Add(targetFile);
                psi.ArgumentList.Add("/y");
                using var proc = Process.Start(psi);
                if (proc == null) return false;
                if (!proc.WaitForExit(3000))
                {
                    try { proc.Kill(); } catch { }
                    return false;
                }
                return proc.ExitCode == 0;
            }
            catch
            {
                return false;
            }
        }

        /// <summary>
        /// 윈도우 시스템 복원(System Protection) 상태를 사전 점검하고, 비활성화되어 있을 경우
        /// C: 드라이브 보호 강제 활성화 및 24시간 빈도 제한(Frequency)을 해제한 후 복원 지점을 확실하게 생성합니다.
        /// </summary>
        public static async Task<(bool Success, string Message, long ElapsedMs)> CreateSnapshotDetailedAsync(string description = "WinPurify Pro Snapshot")
        {
            var sw = Stopwatch.StartNew();
            var record = new SafepointRecord
            {
                Timestamp = DateTime.Now,
                Description = description,
                ReclaimedBytes = 0
            };

            // 1. 로컬 세이프포인트 JSON 백업 기록 (이중 백업 안전장치)
            try
            {
                string shortId = record.Id.Length >= 6 ? record.Id.Substring(0, 6) : record.Id;
                string filePath = Path.Combine(BackupDir, $"safepoint_{record.Timestamp:yyyyMMdd_HHmmss}_{shortId}.json");
                string json = JsonSerializer.Serialize(record, new JsonSerializerOptions { WriteIndented = true });
                WriteSafepointJsonAtomic(filePath, json);
            }
            catch { }

            // 2. Native C++ 초고속 1차 시도 (PowerShell 오버헤드 없는 네이티브 복원 지점 생성)
            if (NativeEngineService.IsNativeCoreAvailable())
            {
                var (nSuccess, nSeq, nMsg) = NativeEngineService.TryCreateNativeRestorePoint(description);
                if (nSuccess)
                {
                    sw.Stop();
                    return (true, $"{nMsg} [Native C++ 초고속]", sw.ElapsedMilliseconds);
                }
            }

            // 3. Windows 시스템 복원 지점 생성 및 자동 활성화 파이프라인 (PowerShell 다단계 폴백)
            var (psSuccess, psMessage) = await Task.Run(() =>
            {
                try
                {
                    // PowerShell 스크립트 구성:
                    // 1) 레지스트리 시스템 복원 정책(DisableSR=0) 및 24시간 생성 제한(Frequency=0) 해제
                    // 2) VSS, swprv 서비스 시작 (srservice는 Vista+에서 제거됨)
                    // 3) 시스템 드라이브 보호 활성화(Enable-ComputerRestore)
                    // 4) 기존 최신 시퀀스 번호 기록 후 Checkpoint-Computer 실행, 실패 시 WMI SystemRestore 클래스로 폴백
                    // 5) Get-ComputerRestorePoint 시퀀스 번호 증가 또는 생성 성공 검증
                    string script = $@"
$ProgressPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Continue'
try {{
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
}} catch {{}}
$log = @()

# 1. 시스템 복원 레지스트리 정책 및 24시간 빈도 제한 해제
try {{
    $srKey = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\SystemRestore'
    if (-not (Test-Path $srKey)) {{
        New-Item -Path $srKey -Force | Out-Null
    }}
    Set-ItemProperty -Path $srKey -Name 'DisableSR' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
    Set-ItemProperty -Path $srKey -Name 'RPSessionInterval' -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
    # Windows 기본 24시간(1440분) 1회 생성 제한을 0분으로 변경하여 즉시 강제 생성 허용
    Set-ItemProperty -Path $srKey -Name 'SystemRestorePointCreationFrequency' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue

    $policyKey = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\SystemRestore'
    if (Test-Path $policyKey) {{
        Set-ItemProperty -Path $policyKey -Name 'DisableSR' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
        Set-ItemProperty -Path $policyKey -Name 'DisableConfig' -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
    }}
    $log += 'RegConfigured'
}} catch {{
    $log += ('RegErr:' + $_.Exception.Message)
}}

# 2. 필수 서비스 (VSS, swprv) 비블로킹 활성화 및 가동 (srservice는 Vista+에서 제거됨)
try {{
    foreach ($svcName in @('vss', 'swprv')) {{
        try {{
            $svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
            if ($svc) {{
                if ($svc.StartType -eq 'Disabled') {{
                    Set-Service -Name $svcName -StartupType Manual -ErrorAction SilentlyContinue
                }}
                if ($svc.Status -ne 'Running') {{
                    $svc.Start()
                    $svc.WaitForStatus('Running', [TimeSpan]::FromSeconds(4))
                }}
            }}
        }} catch {{}}
    }}
    $log += 'ServicesStarted'
}} catch {{
    $log += ('SvcErr:' + $_.Exception.Message)
}}

# 3. 시스템 드라이브 보호(ComputerRestore) 자동 활성화
$sysDrive = if ($env:SystemDrive) {{ $env:SystemDrive }} else {{ 'C:' }}
$sysDriveRoot = $sysDrive + '\'
$protectionAutoEnabled = $false
try {{
    Enable-ComputerRestore -Drive $sysDriveRoot -ErrorAction Stop
    $protectionAutoEnabled = $true
    $log += 'ProtectionAutoEnabled'
}} catch {{
    # 이미 활성화되어 있거나 WMI 폴백
    $log += ('ProtectionInfo:' + $_.Exception.Message)
    try {{
        $vssProc = Start-Process -FilePath 'vssadmin.exe' -ArgumentList ""resize shadowstorage /for=$sysDrive /on=$sysDrive /maxsize=5%"" -WindowStyle Hidden -PassThru -ErrorAction SilentlyContinue
        if ($vssProc -and -not $vssProc.WaitForExit(8000)) {{
            try {{ $vssProc.Kill() }} catch {{}}
        }}
    }} catch {{}}
}}

# 4. 복원 지점 생성 전 기존 최신 시퀀스 번호 기록
$beforeSeq = 0
try {{
    $existingLatest = Get-ComputerRestorePoint -ErrorAction SilentlyContinue | Sort-Object SequenceNumber -Descending | Select-Object -First 1
    if ($existingLatest) {{
        $beforeSeq = [int64]$existingLatest.SequenceNumber
    }}
}} catch {{}}

# 5. 복원 지점 생성 (Checkpoint-Computer 및 WMI 다단계 시도)
$created = $false
$desc = '{(description ?? string.Empty).Replace("\r", " ").Replace("\n", " ").Replace("'", "''")}'
try {{
    Checkpoint-Computer -Description $desc -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop
    $created = $true
    $log += 'CheckpointSuccess'
}} catch {{
    $chkErr = $_.Exception.Message
    $log += ('CheckpointErr:' + $chkErr)

    # WMI 폴백 시도
    try {{
        $wmi = [wmiclass]'\\localhost\root\default:SystemRestore'
        $wmiRes = $wmi.CreateRestorePoint($desc, 0, 100)
        if ($wmiRes.ReturnValue -eq 0) {{
            $created = $true
            $log += 'WmiSuccess'
        }} else {{
            $log += ('WmiFailCode:' + $wmiRes.ReturnValue)
        }}
    }} catch {{
        $log += ('WmiExc:' + $_.Exception.Message)
    }}
}}

# 6. 최종 검증 (실제 신규 시퀀스 번호 증가 또는 생성 성공 확인)
$latest = $null
$afterSeq = 0
try {{
    $latest = Get-ComputerRestorePoint -ErrorAction SilentlyContinue | Sort-Object SequenceNumber -Descending | Select-Object -First 1
    if ($latest) {{
        $afterSeq = [int64]$latest.SequenceNumber
    }}
}} catch {{}}

if ($created -or ($afterSeq -gt $beforeSeq)) {{
    $seq = if ($afterSeq -gt 0) {{ $afterSeq }} else {{ 0 }}
    $autoText = if ($protectionAutoEnabled) {{ '[시스템 보호 자동 활성화됨]' }} else {{ '' }}
    Write-Output ""RESULT_SUCCESS|Seq:$seq|$autoText|Log:$($log -join ';')""
}} else {{
    Write-Output ""RESULT_FAILED|Log:$($log -join ';')""
}}
";
                    // Base64 인코딩을 통해 따옴표나 공백, 특수문자 에러 원천 차단
                    string encodedScript = Convert.ToBase64String(Encoding.Unicode.GetBytes(script));

                    var psi = new ProcessStartInfo
                    {
                        FileName = "powershell.exe",
                        Arguments = $"-NoProfile -NonInteractive -OutputFormat Text -ExecutionPolicy Bypass -EncodedCommand {encodedScript}",
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        StandardOutputEncoding = Encoding.UTF8,
                        StandardErrorEncoding = Encoding.UTF8
                    };

                    using var proc = Process.Start(psi);
                    if (proc == null)
                    {
                        return (false, "PowerShell 프로세스를 시작할 수 없습니다.");
                    }

                    // 파이프 버퍼 데드락 방지: StdOut/StdErr를 먼저 비동기 드레인 시작 후 엄격한 프로세스 트리 타임아웃(35초) 적용
                    var stdoutTask = proc.StandardOutput.ReadToEndAsync();
                    var stderrTask = proc.StandardError.ReadToEndAsync();

                    if (!proc.WaitForExit(35000))
                    {
                        try { proc.Kill(entireProcessTree: false); } catch { }
                        return (false, "시스템 복원 지점 생성 제한시간(35초) 초과 - 로컬 JSON 백업은 정상 저장되었습니다.");
                    }

                    // 자식 프로세스 핸들 상속 잔류 시에도 최대 2초 이내 반환 보장
                    Task.WhenAny(Task.WhenAll(stdoutTask, stderrTask), Task.Delay(2000)).GetAwaiter().GetResult();
                    string stdOut = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty;
                    string stdErr = stderrTask.IsCompletedSuccessfully ? stderrTask.Result : string.Empty;

                    if (stdOut.Contains("RESULT_SUCCESS"))
                    {
                        string sysDriveTag = Path.GetPathRoot(Environment.SystemDirectory)?.TrimEnd('\\') ?? "C:";
                        string details = "복원 지점 생성 성공";
                        if (stdOut.Contains("[시스템 보호 자동 활성화됨]"))
                        {
                            details += $" (비활성화되어 있던 {sysDriveTag} 시스템 보호 자동 활성화 완료)";
                        }
                        return (true, details);
                    }
                    else
                    {
                        string reason = !string.IsNullOrWhiteSpace(stdErr) ? stdErr : stdOut;
                        if (reason.Length > 200) reason = reason.Substring(0, 200) + "...";
                        return (false, $"복원 지점 생성 실패 (원인: {reason})");
                    }
                }
                catch (Exception ex)
                {
                    return (false, $"복원 지점 엔진 예외: {ex.Message}");
                }
            }).ConfigureAwait(false);

            sw.Stop();
            return (psSuccess, psMessage, sw.ElapsedMilliseconds);
        }

        public static bool CreateSnapshot(string description = "WinPurify Pro Remote Commander Snapshot")
        {
            try
            {
                var task = Task.Run(() => CreateSnapshotDetailedAsync(description));
                if (!task.Wait(65000))
                {
                    return false;
                }
                return task.GetAwaiter().GetResult().Success;
            }
            catch
            {
                return false;
            }
        }

        public static SafepointRecord? GetLatestSafepoint()
        {
            var points = GetAvailableSafepoints();
            if (points.Count == 0) return null;
            points.Sort((a, b) => b.Timestamp.CompareTo(a.Timestamp));
            return points[0];
        }

        public static List<SafepointRecord> GetAvailableSafepoints()
        {
            var list = new List<SafepointRecord>();
            try
            {
                if (!Directory.Exists(BackupDir)) return list;
                foreach (var file in Directory.GetFiles(BackupDir, "safepoint_*.json"))
                {
                    try
                    {
                        string json = File.ReadAllText(file);
                        var record = JsonSerializer.Deserialize<SafepointRecord>(json);
                        if (record != null) list.Add(record);
                    }
                    catch { }
                }
            }
            catch { }
            return list;
        }

        public static async Task<(bool Success, string Message)> RollbackLatestSafepointAsync()
        {
            var points = GetAvailableSafepoints();
            if (points.Count == 0)
            {
                return (false, "복원 가능한 로컬 세이프포인트(백업 레코드)가 존재하지 않습니다.");
            }

            points.Sort((a, b) => b.Timestamp.CompareTo(a.Timestamp));
            var latest = points[0];
            if (latest.BackupRegFiles == null || latest.BackupRegFiles.Count == 0)
            {
                return (false, "최신 세이프포인트 스냅샷에 복원할 레지스트리(.reg) 백업 파일이 없습니다.");
            }

            bool ok = await RollbackSafepointAsync(latest).ConfigureAwait(false);
            if (ok)
            {
                return (true, $"최신 스냅샷({latest.Timestamp:yyyy-MM-dd HH:mm:ss}, {latest.BackupRegFiles.Count}개 레지스트리 키)으로 롤백 복원 완료");
            }
            else
            {
                string shortId = latest.Id.Length > 8 ? latest.Id.Substring(0, 8) : latest.Id;
                return (false, $"스냅샷({shortId}) 복원 중 일부 항목 처리 실패");
            }
        }
    }
}
