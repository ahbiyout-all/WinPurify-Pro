using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    public sealed class WorkerJobRequest
    {
        public string JobId { get; set; } = Guid.NewGuid().ToString("N");
        public int ParentPid { get; set; } = Environment.ProcessId;
        public List<int> ProtectedPids { get; set; } = new();
        public OptimizationTaskPayload Task { get; set; } = new();
        public int TimeoutSeconds { get; set; } = 30;
        public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    }

    public sealed class OptimizationTaskPayload
    {
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Risk { get; set; } = string.Empty;
        public string ScanTargetFolder { get; set; } = string.Empty;
        public string FastCliCommand { get; set; } = string.Empty;
        public string PowerShellCommand { get; set; } = string.Empty;
        public int NativeActionType { get; set; }
        public int TimeoutSeconds { get; set; } = 15;
        public bool RequiresAdmin { get; set; }
    }

    public sealed class WorkerJobResult
    {
        public string JobId { get; set; } = string.Empty;
        public int WorkerPid { get; set; }
        public bool Success { get; set; }
        public bool WorkerTerminatedExternally { get; set; }
        public string UsedMode { get; set; } = nameof(ExecutionMode.DetachedWorker);
        public string IsolationMode { get; set; } = "InProcessFallback";
        public string OutputMessage { get; set; } = string.Empty;
        public string FailureDiagnosis { get; set; } = string.Empty;
        public long ExecutionTimeMs { get; set; }
        public List<EngineAttemptTrace> Traces { get; set; } = new();
        public List<WorkerStepLog> StepLogs { get; set; } = new();
        public List<string> SafetyBlocks { get; set; } = new();
    }

    public sealed class IsolatedProcessLaunchResult
    {
        public int ProcessId { get; set; }
        public string IsolationMode { get; set; } = "Standard";
        public IntPtr ProcessHandle { get; set; } = IntPtr.Zero;
        public int Win32Error { get; set; }
        public bool Succeeded => ProcessHandle != IntPtr.Zero && ProcessId > 0;
    }

    /// <summary>
    /// 분리된 보조 워커 프로세스(--worker-exec) 및 Windows 프로세스 그룹/Job 분리 실행 서비스.
    /// 작업 실행 중 강제 종료·예외·타임아웃·Job 상속 종료가 발생하더라도
    /// 메인 WinPurifyPro GUI 및 Central Commander 호스트 프로세스가 절대 종료되지 않도록 격리합니다.
    /// </summary>
    public static class IsolatedWorkerService
    {
        public const string WorkerArg = "--worker-exec";
        private const uint CREATE_NEW_PROCESS_GROUP = 0x00000200;
        private const uint CREATE_NO_WINDOW = 0x08000000;
        private const uint CREATE_BREAKAWAY_FROM_JOB = 0x01000000;
        private const uint CREATE_UNICODE_ENVIRONMENT = 0x00000400;
        private const uint STARTF_USESHOWWINDOW = 0x00000001;
        private const short SW_HIDE = 0;
        private const uint WAIT_OBJECT_0 = 0x00000000;
        private const uint WAIT_TIMEOUT = 0x00000102;
        private const uint ERROR_ACCESS_DENIED = 5;
        private const uint STILL_ACTIVE = 259;

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct STARTUPINFOW
        {
            public int cb;
            public string? lpReserved;
            public string? lpDesktop;
            public string? lpTitle;
            public int dwX;
            public int dwY;
            public int dwXSize;
            public int dwYSize;
            public int dwXCountChars;
            public int dwYCountChars;
            public int dwFillAttribute;
            public uint dwFlags;
            public short wShowWindow;
            public short cbReserved2;
            public IntPtr lpReserved2;
            public IntPtr hStdInput;
            public IntPtr hStdOutput;
            public IntPtr hStdError;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct PROCESS_INFORMATION
        {
            public IntPtr hProcess;
            public IntPtr hThread;
            public int dwProcessId;
            public int dwThreadId;
        }

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool CreateProcessW(
            string? lpApplicationName,
            StringBuilder lpCommandLine,
            IntPtr lpProcessAttributes,
            IntPtr lpThreadAttributes,
            bool bInheritHandles,
            uint dwCreationFlags,
            IntPtr lpEnvironment,
            string? lpCurrentDirectory,
            ref STARTUPINFOW lpStartupInfo,
            out PROCESS_INFORMATION lpProcessInformation);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern uint WaitForSingleObject(IntPtr hHandle, uint dwMilliseconds);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool GetExitCodeProcess(IntPtr hProcess, out uint lpExitCode);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool TerminateProcess(IntPtr hProcess, uint uExitCode);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool IsProcessInJob(IntPtr hProcess, IntPtr hJob, out bool result);

        [DllImport("kernel32.dll")]
        private static extern IntPtr GetCurrentProcess();

        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            WriteIndented = false,
            PropertyNameCaseInsensitive = true
        };

        /// <summary>
        /// Temp 정화 대상과 완전히 격리된 %LocalAppData%\WinPurifyPro\WorkerJobs 디렉터리 반환
        /// </summary>
        public static string GetWorkerJobsDirectory()
        {
            string baseDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WinPurifyPro",
                "WorkerJobs");
            try
            {
                if (!Directory.Exists(baseDir))
                {
                    Directory.CreateDirectory(baseDir);
                }
            }
            catch { }
            return baseDir;
        }

        /// <summary>
        /// 오래된 잔여 워커 IPC JSON 파일(10분 경과) 자동 정리
        /// </summary>
        public static void CleanupStaleJobFiles()
        {
            try
            {
                string dir = GetWorkerJobsDirectory();
                if (!Directory.Exists(dir)) return;
                DateTime cutoff = DateTime.UtcNow.AddMinutes(-10);
                foreach (string file in Directory.EnumerateFiles(dir, "*.json"))
                {
                    try
                    {
                        if (File.GetLastWriteTimeUtc(file) < cutoff)
                        {
                            File.Delete(file);
                        }
                    }
                    catch { }
                }
            }
            catch { }
        }

        /// <summary>
        /// 현재 프로세스가 Windows Job Object에 소속되어 있는지 확인하여 격리 전략 진단 문자열 반환
        /// </summary>
        public static string QueryCurrentProcessJobStatus()
        {
            try
            {
                if (!OperatingSystem.IsWindows()) return "NonWindows";
                if (IsProcessInJob(GetCurrentProcess(), IntPtr.Zero, out bool inJob))
                {
                    return inJob ? "InJobObject (Breakaway우선+ProcessGroup격리)" : "Standalone (ProcessGroup격리)";
                }
            }
            catch { }
            return "Unknown";
        }

        /// <summary>
        /// CLI/PowerShell 명령 문자열 내 자체 종료·트리 종료·.net 캐시 파괴 위험 패턴을 사전 점검합니다.
        /// </summary>
        public static List<string> AnalyzeCommandSafety(string? command, string engineName)
        {
            var blocks = new List<string>();
            if (string.IsNullOrWhiteSpace(command)) return blocks;

            string text = command.Trim();

            if (Regex.IsMatch(text, @"\btaskkill(\.exe)?\b.*\s/t(\s|$)", RegexOptions.IgnoreCase))
            {
                blocks.Add($"[{engineName} Safety Block] taskkill /T 프로세스 트리 연쇄 종료 플래그 감지 — 호스트 보호를 위해 실행을 차단했습니다.");
            }

            if (Regex.IsMatch(text, @"\b(taskkill|Stop-Process)\b.*winpurify", RegexOptions.IgnoreCase) &&
                !text.Contains("-notlike '*WinPurify*'", StringComparison.OrdinalIgnoreCase))
            {
                blocks.Add($"[{engineName} Safety Block] WinPurify 자체 프로세스를 대상으로 한 종료 명령 감지 — 실행을 차단했습니다.");
            }

            if (Regex.IsMatch(text, @"\bStop-Process\b", RegexOptions.IgnoreCase) &&
                !text.Contains("WINPURIFY_PROTECTED_PIDS", StringComparison.OrdinalIgnoreCase) &&
                !text.Contains("$PID", StringComparison.OrdinalIgnoreCase))
            {
                blocks.Add($"[{engineName} Safety Block] 보호 PID 필터(WINPURIFY_PROTECTED_PIDS/$PID)가 누락된 Stop-Process 명령 감지 — 안전 가드가 차단했습니다.");
            }

            if (Regex.IsMatch(text, @"\b(del|rd|rmdir|Remove-Item)\b.*(%TEMP%|\$env:TEMP|Windows\\Temp)\\\*", RegexOptions.IgnoreCase) &&
                !text.Contains(".net", StringComparison.OrdinalIgnoreCase))
            {
                blocks.Add($"[{engineName} Safety Block] .NET 단일 파일 캐시(.net) 보호 조건이 누락된 Temp 일괄 삭제 명령 감지 — 실행을 차단했습니다.");
            }

            if (Regex.IsMatch(text, @"\b(logoff|shutdown)\b", RegexOptions.IgnoreCase) &&
                engineName.Equals("FastCli", StringComparison.OrdinalIgnoreCase))
            {
                blocks.Add($"[{engineName} Safety Block] 비보호 세션 로그오프/종료 명령 감지 — 안전 가드가 차단했습니다.");
            }

            return blocks;
        }

        private static string QuoteWin32Arg(string arg)
        {
            if (string.IsNullOrEmpty(arg)) return "\"\"";
            if (!arg.Any(c => c == ' ' || c == '\t' || c == '"')) return arg;
            var sb = new StringBuilder("\"");
            int backslashes = 0;
            foreach (char c in arg)
            {
                if (c == '\\')
                {
                    backslashes++;
                }
                else if (c == '"')
                {
                    sb.Append('\\', backslashes * 2 + 1);
                    sb.Append('"');
                    backslashes = 0;
                }
                else
                {
                    if (backslashes > 0) sb.Append('\\', backslashes);
                    backslashes = 0;
                    sb.Append(c);
                }
            }
            if (backslashes > 0) sb.Append('\\', backslashes * 2);
            sb.Append('"');
            return sb.ToString();
        }

        /// <summary>
        /// Win32 CreateProcessW로 새 프로세스 그룹 및 Job Breakaway(허용 시) 분리 실행을 수행합니다.
        /// (부모 프로세스의 콘솔 그룹·핸들·Job 종료 시그널 공유 방지)
        /// </summary>
        public static IsolatedProcessLaunchResult LaunchIsolatedProcess(
            string executablePath,
            string arguments,
            string? workingDirectory = null)
        {
            var result = new IsolatedProcessLaunchResult();
            if (!OperatingSystem.IsWindows() || string.IsNullOrWhiteSpace(executablePath))
            {
                return result;
            }

            var si = new STARTUPINFOW
            {
                cb = Marshal.SizeOf<STARTUPINFOW>(),
                dwFlags = STARTF_USESHOWWINDOW,
                wShowWindow = SW_HIDE
            };

            string cmdText = $"{QuoteWin32Arg(executablePath)} {arguments}";
            uint baseFlags = CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP | CREATE_UNICODE_ENVIRONMENT;

            // 1차 시도: CREATE_BREAKAWAY_FROM_JOB 포함 (호스트 Job 종료와 완전 분리)
            var cmd1 = new StringBuilder(cmdText);
            if (CreateProcessW(
                executablePath,
                cmd1,
                IntPtr.Zero,
                IntPtr.Zero,
                false,
                baseFlags | CREATE_BREAKAWAY_FROM_JOB,
                IntPtr.Zero,
                workingDirectory,
                ref si,
                out var pi))
            {
                CloseHandle(pi.hThread);
                result.ProcessHandle = pi.hProcess;
                result.ProcessId = pi.dwProcessId;
                result.IsolationMode = "DetachedJobBreakaway";
                return result;
            }

            int err1 = Marshal.GetLastWin32Error();

            // 2차 폴백: Job Breakaway가 정책상 금지된 경우(ERROR_ACCESS_DENIED 등) CREATE_NEW_PROCESS_GROUP 단독 격리
            var cmd2 = new StringBuilder(cmdText);
            if (CreateProcessW(
                executablePath,
                cmd2,
                IntPtr.Zero,
                IntPtr.Zero,
                false,
                baseFlags,
                IntPtr.Zero,
                workingDirectory,
                ref si,
                out pi))
            {
                CloseHandle(pi.hThread);
                result.ProcessHandle = pi.hProcess;
                result.ProcessId = pi.dwProcessId;
                result.IsolationMode = "DetachedProcessGroup";
                result.Win32Error = err1;
                return result;
            }

            result.Win32Error = Marshal.GetLastWin32Error();
            return result;
        }

        /// <summary>
        /// 단일 최적/정화 태스크를 분리된 WinPurifyPro.exe --worker-exec 보조 프로세스에서 실행합니다.
        /// 보조 프로세스가 크래시·강제종료·타임아웃되어도 메인 앱은 100% 생존하며 단계별 로그와 진단을 반환합니다.
        /// </summary>
        public static async Task<WorkerJobResult?> ExecuteTaskInDetachedWorkerAsync(
            OptimizationTask task,
            int timeoutMs,
            CancellationToken cancellationToken)
        {
            if (!OperatingSystem.IsWindows() || AppEnvironment.IsWorkerMode)
            {
                return null;
            }

            string? selfExe = Environment.ProcessPath;
            if (string.IsNullOrWhiteSpace(selfExe) || !File.Exists(selfExe))
            {
                return null;
            }

            CleanupStaleJobFiles();

            string jobId = Guid.NewGuid().ToString("N");
            string dir = GetWorkerJobsDirectory();
            string jobFile = Path.Combine(dir, $"job_{jobId}.json");
            string resultFile = Path.Combine(dir, $"res_{jobId}.json");

            var protectedPids = ProcessSafetyHelper.GetProtectedProcessIdsSnapshot(Environment.ProcessId).ToList();
            var request = new WorkerJobRequest
            {
                JobId = jobId,
                ParentPid = Environment.ProcessId,
                ProtectedPids = protectedPids,
                TimeoutSeconds = Math.Max(10, timeoutMs / 1000),
                Task = new OptimizationTaskPayload
                {
                    Id = task.Id,
                    Name = task.Name,
                    Category = task.Category.ToString(),
                    Risk = task.Risk.ToString(),
                    ScanTargetFolder = task.ScanTargetFolder,
                    FastCliCommand = task.FastCliCommand,
                    PowerShellCommand = task.PowerShellCommand,
                    NativeActionType = task.NativeActionType,
                    TimeoutSeconds = task.TimeoutSeconds > 0 ? task.TimeoutSeconds : 15,
                    RequiresAdmin = task.RequiresAdmin
                }
            };

            var sw = Stopwatch.StartNew();
            var stepLogs = new List<WorkerStepLog>();
            IsolatedProcessLaunchResult? launched = null;

            try
            {
                await File.WriteAllTextAsync(jobFile, JsonSerializer.Serialize(request, JsonOptions), Encoding.UTF8, cancellationToken).ConfigureAwait(false);

                string args = $"{WorkerArg} --job={QuoteWin32Arg(jobFile)} --result={QuoteWin32Arg(resultFile)} --parent-pid={Environment.ProcessId}";
                if (Path.GetFileNameWithoutExtension(selfExe).Equals("dotnet", StringComparison.OrdinalIgnoreCase))
                {
                    string? entryDll = System.Reflection.Assembly.GetEntryAssembly()?.Location;
                    if (string.IsNullOrWhiteSpace(entryDll) || !File.Exists(entryDll))
                    {
                        return null;
                    }
                    args = $"{QuoteWin32Arg(entryDll)} {args}";
                }
                launched = LaunchIsolatedProcess(selfExe, args, AppContext.BaseDirectory);
                if (!launched.Succeeded)
                {
                    return null; // 호출자(MultiEngineDispatcher)가 프로세스 그룹 격리 직접 실행으로 폴백
                }

                stepLogs.Add(new WorkerStepLog
                {
                    Step = "WorkerLaunch",
                    Status = "OK",
                    Detail = $"보조 워커 실행 (PID={launched.ProcessId}, 격리={launched.IsolationMode}, 보호PID={protectedPids.Count}개)"
                });

                // 워커 종료 대기 (부모 앱은 비동기 폴링으로 UI 프리징 없이 안전 대기)
                int waitBudgetMs = Math.Max(timeoutMs + 15000, 35000);
                uint exitCode = STILL_ACTIVE;
                bool timedOut = false;

                while (true)
                {
                    if (cancellationToken.IsCancellationRequested)
                    {
                        try { TerminateProcess(launched.ProcessHandle, 0xC000013A); } catch { }
                        sw.Stop();
                        return new WorkerJobResult
                        {
                            JobId = jobId,
                            WorkerPid = launched.ProcessId,
                            Success = false,
                            IsolationMode = launched.IsolationMode,
                            UsedMode = nameof(ExecutionMode.DetachedWorker),
                            OutputMessage = "사용자에 의해 작업이 취소되어 분리된 워커만 안전 종료했습니다.",
                            FailureDiagnosis = "CANCELED_BY_USER: 메인 앱 프로세스는 영향 없이 유지됩니다.",
                            ExecutionTimeMs = sw.ElapsedMilliseconds,
                            StepLogs = stepLogs
                        };
                    }

                    uint wr = WaitForSingleObject(launched.ProcessHandle, 80);
                    if (wr == WAIT_OBJECT_0)
                    {
                        GetExitCodeProcess(launched.ProcessHandle, out exitCode);
                        break;
                    }

                    if (sw.ElapsedMilliseconds >= waitBudgetMs)
                    {
                        timedOut = true;
                        try { TerminateProcess(launched.ProcessHandle, 408); } catch { }
                        WaitForSingleObject(launched.ProcessHandle, 500);
                        break;
                    }

                    await Task.Delay(40, cancellationToken).ConfigureAwait(false);
                }

                sw.Stop();

                if (timedOut)
                {
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "WorkerTimeout",
                        Status = "TIMEOUT",
                        DurationMs = sw.ElapsedMilliseconds,
                        Detail = $"워커 제한시간({waitBudgetMs / 1000}s) 초과 — 개별 PID({launched.ProcessId})만 안전 종료 (부모 앱 생존)"
                    });
                    return new WorkerJobResult
                    {
                        JobId = jobId,
                        WorkerPid = launched.ProcessId,
                        Success = false,
                        IsolationMode = launched.IsolationMode,
                        UsedMode = nameof(ExecutionMode.DetachedWorker),
                        OutputMessage = $"분리된 워커 제한시간 초과 ({waitBudgetMs / 1000}s) — 메인 앱은 안전하게 유지됩니다.",
                        FailureDiagnosis = $"WORKER_TIMEOUT: PID {launched.ProcessId}만 격리 종료됨. 대용량 I/O 또는 잠긴 리소스 확인 필요.",
                        ExecutionTimeMs = sw.ElapsedMilliseconds,
                        StepLogs = stepLogs
                    };
                }

                if (File.Exists(resultFile))
                {
                    string json = await File.ReadAllTextAsync(resultFile, Encoding.UTF8).ConfigureAwait(false);
                    var workerResult = JsonSerializer.Deserialize<WorkerJobResult>(json, JsonOptions);
                    if (workerResult != null)
                    {
                        workerResult.WorkerPid = launched.ProcessId;
                        workerResult.IsolationMode = launched.IsolationMode;
                        workerResult.StepLogs.InsertRange(0, stepLogs);
                        return workerResult;
                    }
                }

                // 결과 파일 없이 워커가 외부에서 종료된 경우에도 메인 앱은 100% 보호되고 정확한 진단 반환!
                stepLogs.Add(new WorkerStepLog
                {
                    Step = "WorkerExit",
                    Status = "BLOCKED",
                    DurationMs = sw.ElapsedMilliseconds,
                    Detail = $"보조 워커(PID={launched.ProcessId})가 결과 기록 전 종료됨 (ExitCode=0x{exitCode:X8}) — 메인 앱 생존 및 다음 작업 계속 가능"
                });

                return new WorkerJobResult
                {
                    JobId = jobId,
                    WorkerPid = launched.ProcessId,
                    Success = false,
                    WorkerTerminatedExternally = true,
                    IsolationMode = launched.IsolationMode,
                    UsedMode = nameof(ExecutionMode.DetachedWorker),
                    OutputMessage = $"보조 워커(PID {launched.ProcessId})가 비정상 종료되었지만 메인 앱은 격리 보호되어 정상 유지됩니다 (ExitCode={exitCode}).",
                    FailureDiagnosis = $"DETACHED_WORKER_TERMINATED: 작업 내부 또는 보안 소프트웨어에 의해 워커가 종료됨(ExitCode=0x{exitCode:X8}). 후속 작업은 계속 진행됩니다.",
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    StepLogs = stepLogs,
                    SafetyBlocks = new List<string>
                    {
                        $"[Isolation Shield] 보조 워커(PID={launched.ProcessId}) 비정상 종료를 흡수하여 메인 앱 강제 종료를 방지했습니다."
                    }
                };
            }
            catch (OperationCanceledException)
            {
                if (launched != null && launched.ProcessHandle != IntPtr.Zero)
                {
                    try
                    {
                        TerminateProcess(launched.ProcessHandle, 0xC000013A);
                        WaitForSingleObject(launched.ProcessHandle, 300);
                    }
                    catch { }
                }
                sw.Stop();
                return new WorkerJobResult
                {
                    JobId = jobId,
                    WorkerPid = launched?.ProcessId ?? 0,
                    Success = false,
                    IsolationMode = launched?.IsolationMode ?? "DetachedProcessGroup",
                    UsedMode = nameof(ExecutionMode.DetachedWorker),
                    OutputMessage = "작업 취소됨 (메인 앱 안전 유지)",
                    FailureDiagnosis = "CANCELED_BY_USER",
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    StepLogs = stepLogs
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                stepLogs.Add(new WorkerStepLog
                {
                    Step = "WorkerIPC",
                    Status = "ERROR",
                    DurationMs = sw.ElapsedMilliseconds,
                    Detail = $"워커 IPC 예외: {ex.Message}"
                });
                return null;
            }
            finally
            {
                if (launched != null && launched.ProcessHandle != IntPtr.Zero)
                {
                    try { CloseHandle(launched.ProcessHandle); } catch { }
                }
                try { if (File.Exists(jobFile)) File.Delete(jobFile); } catch { }
                try { if (File.Exists(resultFile)) File.Delete(resultFile); } catch { }
            }
        }

        /// <summary>
        /// WinPurifyPro.exe --worker-exec 진입점.
        /// GUI 없이 단일 태스크를 격리 실행하고 결과 JSON을 기록한 뒤 종료 코드를 반환합니다.
        /// </summary>
        public static async Task<int> RunWorkerEntryPointAsync(string[] args)
        {
            string? jobPath = null;
            string? resultPath = null;
            int parentPid = 0;

            foreach (var arg in args)
            {
                if (arg.StartsWith("--job=", StringComparison.OrdinalIgnoreCase))
                {
                    jobPath = arg.Substring("--job=".Length).Trim('"');
                }
                else if (arg.StartsWith("--result=", StringComparison.OrdinalIgnoreCase))
                {
                    resultPath = arg.Substring("--result=".Length).Trim('"');
                }
                else if (arg.StartsWith("--parent-pid=", StringComparison.OrdinalIgnoreCase))
                {
                    int.TryParse(arg.Substring("--parent-pid=".Length).Trim('"'), out parentPid);
                }
            }

            if (string.IsNullOrWhiteSpace(jobPath) || string.IsNullOrWhiteSpace(resultPath) || !File.Exists(jobPath))
            {
                return 2;
            }

            try
            {
                Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            }
            catch { }

            WorkerJobResult result;
            var sw = Stopwatch.StartNew();
            try
            {
                string jobJson = await File.ReadAllTextAsync(jobPath, Encoding.UTF8).ConfigureAwait(false);
                var req = JsonSerializer.Deserialize<WorkerJobRequest>(jobJson, JsonOptions);
                if (req == null) return 3;

                // 부모 PID 및 전달된 보호 PID 목록을 워커 환경에 주입
                var mergedProtected = new HashSet<int>(ProcessSafetyHelper.GetProtectedProcessIdsSnapshot(parentPid > 0 ? parentPid : req.ParentPid));
                if (req.ProtectedPids != null)
                {
                    foreach (int p in req.ProtectedPids)
                    {
                        if (p >= 0) mergedProtected.Add(p);
                    }
                }
                if (parentPid > 0) mergedProtected.Add(parentPid);
                if (req.ParentPid > 0) mergedProtected.Add(req.ParentPid);

                Environment.SetEnvironmentVariable("WINPURIFY_PROTECTED_PIDS", string.Join(",", mergedProtected));
                if (parentPid > 0) Environment.SetEnvironmentVariable("WINPURIFY_PARENT_PID", parentPid.ToString());

                var task = new OptimizationTask
                {
                    Id = req.Task.Id,
                    Name = req.Task.Name,
                    Category = Enum.TryParse<TaskCategory>(req.Task.Category, true, out var cat) ? cat : TaskCategory.System,
                    Risk = Enum.TryParse<RiskLevel>(req.Task.Risk, true, out var risk) ? risk : RiskLevel.Safe,
                    ScanTargetFolder = req.Task.ScanTargetFolder,
                    FastCliCommand = req.Task.FastCliCommand,
                    PowerShellCommand = req.Task.PowerShellCommand,
                    NativeActionType = req.Task.NativeActionType,
                    TimeoutSeconds = req.Task.TimeoutSeconds > 0 ? req.Task.TimeoutSeconds : req.TimeoutSeconds,
                    RequiresAdmin = req.Task.RequiresAdmin
                };

                var execRes = await MultiEngineDispatcher.ExecuteTaskInCurrentProcessAsync(task, CancellationToken.None, mergedProtected).ConfigureAwait(false);
                sw.Stop();

                result = new WorkerJobResult
                {
                    JobId = req.JobId,
                    WorkerPid = Environment.ProcessId,
                    Success = execRes.Success,
                    UsedMode = execRes.UsedMode.ToString(),
                    IsolationMode = execRes.IsolationMode,
                    OutputMessage = execRes.OutputMessage,
                    FailureDiagnosis = execRes.FailureDiagnosis,
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    Traces = execRes.Traces,
                    StepLogs = execRes.StepLogs,
                    SafetyBlocks = execRes.SafetyBlocks
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                result = new WorkerJobResult
                {
                    WorkerPid = Environment.ProcessId,
                    Success = false,
                    UsedMode = nameof(ExecutionMode.DetachedWorker),
                    IsolationMode = "WorkerExceptionCaught",
                    OutputMessage = $"워커 내부 예외: {ex.Message}",
                    FailureDiagnosis = $"WORKER_EXCEPTION: {ex.GetType().Name} - {ex.Message}",
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    StepLogs = new List<WorkerStepLog>
                    {
                        new() { Step = "WorkerException", Status = "ERROR", DurationMs = sw.ElapsedMilliseconds, Detail = ex.Message }
                    }
                };
            }

            try
            {
                string tmpOut = resultPath + ".tmp";
                await File.WriteAllTextAsync(tmpOut, JsonSerializer.Serialize(result, JsonOptions), Encoding.UTF8).ConfigureAwait(false);
                File.Move(tmpOut, resultPath, overwrite: true);
            }
            catch { }

            return result.Success ? 0 : 1;
        }
    }
}
