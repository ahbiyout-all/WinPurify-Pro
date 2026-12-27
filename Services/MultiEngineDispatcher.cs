using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    public class ExecutionResult
    {
        public bool Success { get; set; }
        public ExecutionMode UsedMode { get; set; }
        public string IsolationMode { get; set; } = "InProcessProcessGroup";
        public int WorkerPid { get; set; }
        public string OutputMessage { get; set; } = string.Empty;
        public string FailureDiagnosis { get; set; } = string.Empty;
        public long ExecutionTimeMs { get; set; }
        public List<EngineAttemptTrace> Traces { get; set; } = new();
        public List<WorkerStepLog> StepLogs { get; set; } = new();
        public List<string> SafetyBlocks { get; set; } = new();
    }

    public static class MultiEngineDispatcher
    {
        static MultiEngineDispatcher()
        {
            try
            {
                Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            }
            catch { }
        }

        private static Encoding GetConsoleOemEncoding()
        {
            try
            {
                Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
                int oemCp = CultureInfo.CurrentCulture.TextInfo.OEMCodePage;
                if (oemCp > 0) return Encoding.GetEncoding(oemCp);
            }
            catch { }
            return Encoding.UTF8;
        }

        private static bool ContainsRealFailureIndicator(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return false;
            string lower = text.ToLowerInvariant();
            return lower.Contains("access is denied") ||
                   lower.Contains("액세스가 거부") ||
                   lower.Contains("used by another process") ||
                   lower.Contains("다른 프로세스") ||
                   lower.Contains("sharing violation") ||
                   lower.Contains("timeout") ||
                   lower.Contains("not recognized") ||
                   lower.Contains("실행할 수 있는 프로그램") ||
                   lower.Contains("syntax") ||
                   lower.Contains("구문");
        }

        private static bool IsIdempotentAbsentResult(int exitCode, string stdout, string stderr)
        {
            if (exitCode != 1) return false;
            string combined = $"{stderr} {stdout}".Trim();
            if (string.IsNullOrWhiteSpace(combined) || ContainsRealFailureIndicator(combined)) return false;

            string lower = combined.ToLowerInvariant();
            return lower.Contains("cannot find") ||
                   lower.Contains("could not find") ||
                   lower.Contains("does not exist") ||
                   lower.Contains("not found") ||
                   lower.Contains("찾을 수 없") ||
                   lower.Contains("존재하지 않");
        }

        private static string StripClixmlNoise(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;
            if (!text.Contains("#< CLIXML", StringComparison.OrdinalIgnoreCase)) return text;
            string stripped = Regex.Replace(text, @"#<\s*CLIXML[\s\S]*?(?=</Objs>)\</Objs\>", string.Empty, RegexOptions.IgnoreCase);
            if (stripped.Contains("#< CLIXML", StringComparison.OrdinalIgnoreCase))
            {
                stripped = Regex.Replace(stripped, @"#<\s*CLIXML.*$", string.Empty, RegexOptions.IgnoreCase | RegexOptions.Singleline);
            }
            return stripped.Trim();
        }
        public static bool IsProcessElevated()
        {
            try
            {
                if (!OperatingSystem.IsWindows()) return false;
                using var identity = WindowsIdentity.GetCurrent();
                var principal = new WindowsPrincipal(identity);
                return principal.IsInRole(WindowsBuiltInRole.Administrator);
            }
            catch
            {
                return false;
            }
        }

        public static async Task<ExecutionResult> ExecuteTaskAsync(
            OptimizationTask task,
            CancellationToken cancellationToken = default,
            bool useDetachedWorker = true)
        {
            int timeoutMs = Math.Max(10, task.TimeoutSeconds > 0 ? task.TimeoutSeconds : 15) * 1000;

            // 0. Primary Isolation Boundary: Detached Helper Process (--worker-exec) + Job Breakaway / New Process Group
            if (useDetachedWorker && !AppEnvironment.IsWorkerMode && OperatingSystem.IsWindows())
            {
                var workerRes = await IsolatedWorkerService.ExecuteTaskInDetachedWorkerAsync(task, timeoutMs, cancellationToken).ConfigureAwait(false);
                if (workerRes != null)
                {
                    Enum.TryParse<ExecutionMode>(workerRes.UsedMode, true, out var parsedMode);
                    return new ExecutionResult
                    {
                        Success = workerRes.Success,
                        UsedMode = parsedMode,
                        IsolationMode = workerRes.IsolationMode,
                        WorkerPid = workerRes.WorkerPid,
                        OutputMessage = workerRes.OutputMessage,
                        FailureDiagnosis = workerRes.FailureDiagnosis,
                        ExecutionTimeMs = workerRes.ExecutionTimeMs,
                        Traces = workerRes.Traces ?? new List<EngineAttemptTrace>(),
                        StepLogs = workerRes.StepLogs ?? new List<WorkerStepLog>(),
                        SafetyBlocks = workerRes.SafetyBlocks ?? new List<string>()
                    };
                }
            }

            // Fallback (or inside --worker-exec itself): execute in current process with strict safety preflight & protected PID injection
            var localResult = await ExecuteTaskInCurrentProcessAsync(task, cancellationToken, null).ConfigureAwait(false);
            if (string.IsNullOrWhiteSpace(localResult.IsolationMode))
            {
                localResult.IsolationMode = AppEnvironment.IsWorkerMode
                    ? "DetachedWorkerInner"
                    : "InProcessFallback";
            }
            return localResult;
        }

        public static async Task<ExecutionResult> ExecuteTaskInCurrentProcessAsync(
            OptimizationTask task,
            CancellationToken cancellationToken = default,
            IEnumerable<int>? extraProtectedPids = null)
        {
            var sw = Stopwatch.StartNew();
            var traces = new List<EngineAttemptTrace>();
            var stepLogs = new List<WorkerStepLog>();
            var safetyBlocks = new List<string>();
            int timeoutMs = Math.Max(10, task.TimeoutSeconds > 0 ? task.TimeoutSeconds : 15) * 1000;
            bool isElevated = IsProcessElevated();
            string jobStatus = IsolatedWorkerService.QueryCurrentProcessJobStatus();

            var protectedPidSet = ProcessSafetyHelper.GetProtectedProcessIdsSnapshot();
            if (extraProtectedPids != null)
            {
                foreach (int pid in extraProtectedPids)
                {
                    if (pid >= 0) protectedPidSet.Add(pid);
                }
            }
            string protectedPidsCsv = string.Join(",", protectedPidSet);

            // 1. First-Class Pass: Native C++ Core
            if (task.NativeActionType > 0)
            {
                var nativeSw = Stopwatch.StartNew();
                if (NativeEngineService.IsNativeCoreAvailable())
                {
                    try
                    {
                        int res = NativeEngineService.ExecuteQuickMaintenance(task.NativeActionType);
                        nativeSw.Stop();
                        if (res == 1)
                        {
                            sw.Stop();
                            traces.Add(new EngineAttemptTrace
                            {
                                EngineName = "NativeDll",
                                Succeeded = true,
                                ExitCode = res,
                                DurationMs = nativeSw.ElapsedMilliseconds,
                                OutputSummary = $"NativeActionType={task.NativeActionType} succeeded"
                            });
                            stepLogs.Add(new WorkerStepLog
                            {
                                Step = "NativeDll",
                                Status = "OK",
                                DurationMs = nativeSw.ElapsedMilliseconds,
                                Detail = $"NativeActionType={task.NativeActionType} 커널 API 완료"
                            });
                            return new ExecutionResult
                            {
                                Success = true,
                                UsedMode = ExecutionMode.NativeDll,
                                IsolationMode = jobStatus,
                                WorkerPid = Environment.ProcessId,
                                OutputMessage = $"Native C++ Kernel API Success ({nativeSw.ElapsedMilliseconds}ms)",
                                ExecutionTimeMs = sw.ElapsedMilliseconds,
                                Traces = traces,
                                StepLogs = stepLogs,
                                SafetyBlocks = safetyBlocks
                            };
                        }

                        traces.Add(new EngineAttemptTrace
                        {
                            EngineName = "NativeDll",
                            Succeeded = false,
                            ExitCode = res,
                            DurationMs = nativeSw.ElapsedMilliseconds,
                            ErrorDetail = $"Native C++ returned non-success code ({res}); failing over to FastCli."
                        });
                        stepLogs.Add(new WorkerStepLog
                        {
                            Step = "NativeDll",
                            Status = "FALLBACK",
                            DurationMs = nativeSw.ElapsedMilliseconds,
                            Detail = $"비성공 코드({res}) 반환 — FastCli로 전환"
                        });
                    }
                    catch (Exception ex)
                    {
                        nativeSw.Stop();
                        traces.Add(new EngineAttemptTrace
                        {
                            EngineName = "NativeDll",
                            Succeeded = false,
                            ExitCode = -1,
                            DurationMs = nativeSw.ElapsedMilliseconds,
                            ErrorDetail = $"Native P/Invoke Exception: {ex.Message}"
                        });
                        stepLogs.Add(new WorkerStepLog
                        {
                            Step = "NativeDll",
                            Status = "ERROR",
                            DurationMs = nativeSw.ElapsedMilliseconds,
                            Detail = $"P/Invoke 예외: {ex.Message}"
                        });
                    }
                }
                else
                {
                    nativeSw.Stop();
                    traces.Add(new EngineAttemptTrace
                    {
                        EngineName = "NativeDll",
                        Succeeded = false,
                        ExitCode = -2,
                        DurationMs = nativeSw.ElapsedMilliseconds,
                        ErrorDetail = "PurifyEngineCore.dll unavailable; failing over to FastCli."
                    });
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "NativeDll",
                        Status = "SKIPPED",
                        DurationMs = nativeSw.ElapsedMilliseconds,
                        Detail = "PurifyEngineCore.dll 미사용 — FastCli로 전환"
                    });
                }
            }

            // 2. Second-Class Pass: Fast Windows CLI (sc / reg / del / DISM) with Safety Preflight & Dynamic Timeout
            if (!string.IsNullOrWhiteSpace(task.FastCliCommand))
            {
                var cliBlocks = IsolatedWorkerService.AnalyzeCommandSafety(task.FastCliCommand, "FastCli");
                if (cliBlocks.Count > 0)
                {
                    safetyBlocks.AddRange(cliBlocks);
                    string blockSummary = string.Join(" / ", cliBlocks);
                    traces.Add(new EngineAttemptTrace
                    {
                        EngineName = "FastCli",
                        Succeeded = false,
                        ExitCode = -403,
                        DurationMs = 0,
                        ErrorDetail = $"SAFETY_BLOCKED: {blockSummary}"
                    });
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "FastCli",
                        Status = "BLOCKED",
                        DurationMs = 0,
                        Detail = blockSummary
                    });
                }
                else
                {
                    var cliResult = await RunCliCommandAsync(task.FastCliCommand, timeoutMs, cancellationToken, protectedPidsCsv).ConfigureAwait(false);
                    traces.AddRange(cliResult.Traces);
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "FastCli",
                        Status = cliResult.Success ? "OK" : "FALLBACK",
                        DurationMs = cliResult.Traces.FirstOrDefault()?.DurationMs ?? 0,
                        Detail = cliResult.OutputMessage
                    });

                    if (cliResult.Success)
                    {
                        sw.Stop();
                        cliResult.ExecutionTimeMs = sw.ElapsedMilliseconds;
                        cliResult.IsolationMode = jobStatus;
                        cliResult.WorkerPid = Environment.ProcessId;
                        cliResult.Traces = traces;
                        cliResult.StepLogs = stepLogs;
                        cliResult.SafetyBlocks = safetyBlocks;
                        return cliResult;
                    }
                }
            }

            // 3. Third-Class Pass: PowerShell Graceful Sandbox with Safety Preflight & Stderr Telemetry
            if (!string.IsNullOrWhiteSpace(task.PowerShellCommand))
            {
                var psBlocks = IsolatedWorkerService.AnalyzeCommandSafety(task.PowerShellCommand, "PowerShellSandbox");
                if (psBlocks.Count > 0)
                {
                    safetyBlocks.AddRange(psBlocks);
                    string blockSummary = string.Join(" / ", psBlocks);
                    traces.Add(new EngineAttemptTrace
                    {
                        EngineName = "PowerShellSandbox",
                        Succeeded = false,
                        ExitCode = -403,
                        DurationMs = 0,
                        ErrorDetail = $"SAFETY_BLOCKED: {blockSummary}"
                    });
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "PowerShellSandbox",
                        Status = "BLOCKED",
                        DurationMs = 0,
                        Detail = blockSummary
                    });
                }
                else
                {
                    var psTimeoutMs = Math.Max(timeoutMs, 20000);
                    var psResult = await RunPowerShellCommandAsync(task.PowerShellCommand, psTimeoutMs, cancellationToken, protectedPidsCsv).ConfigureAwait(false);
                    traces.AddRange(psResult.Traces);
                    stepLogs.Add(new WorkerStepLog
                    {
                        Step = "PowerShellSandbox",
                        Status = psResult.Success ? "OK" : "ERROR",
                        DurationMs = psResult.Traces.FirstOrDefault()?.DurationMs ?? 0,
                        Detail = psResult.OutputMessage
                    });
                    sw.Stop();
                    psResult.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    psResult.IsolationMode = jobStatus;
                    psResult.WorkerPid = Environment.ProcessId;
                    psResult.Traces = traces;
                    psResult.StepLogs = stepLogs;
                    psResult.SafetyBlocks = safetyBlocks;

                    if (!psResult.Success)
                    {
                        psResult.FailureDiagnosis = BuildFailureDiagnosis(task, traces, isElevated, safetyBlocks);
                        psResult.OutputMessage = $"{psResult.OutputMessage} | 진단: {psResult.FailureDiagnosis}";
                    }
                    return psResult;
                }
            }

            // 4. Both FastCli and PowerShell absent, blocked by Safety Guard, or failed with no fallback
            sw.Stop();
            if (traces.Count > 0 && traces.All(t => !t.Succeeded))
            {
                string diag = BuildFailureDiagnosis(task, traces, isElevated, safetyBlocks);
                var lastTrace = traces.Last();
                return new ExecutionResult
                {
                    Success = false,
                    UsedMode = safetyBlocks.Count > 0 ? ExecutionMode.DetachedWorker : ExecutionMode.FastCli,
                    IsolationMode = jobStatus,
                    WorkerPid = Environment.ProcessId,
                    OutputMessage = $"{lastTrace.ErrorDetail} | 진단: {diag}",
                    FailureDiagnosis = diag,
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    Traces = traces,
                    StepLogs = stepLogs,
                    SafetyBlocks = safetyBlocks
                };
            }

            stepLogs.Add(new WorkerStepLog
            {
                Step = "Bypass",
                Status = "SKIPPED",
                DurationMs = sw.ElapsedMilliseconds,
                Detail = "실행 가능한 하위 명령 없음"
            });

            return new ExecutionResult
            {
                Success = true,
                UsedMode = ExecutionMode.FastCli,
                IsolationMode = jobStatus,
                WorkerPid = Environment.ProcessId,
                OutputMessage = "Task bypassed (no executable action required)",
                ExecutionTimeMs = sw.ElapsedMilliseconds,
                Traces = traces,
                StepLogs = stepLogs,
                SafetyBlocks = safetyBlocks
            };
        }

        private static string BuildFailureDiagnosis(OptimizationTask task, List<EngineAttemptTrace> traces, bool isElevated, List<string>? safetyBlocks = null)
        {
            if (safetyBlocks != null && safetyBlocks.Count > 0)
            {
                return $"SELF_KILL_BLOCKED: 안전 가드가 위험 명령({safetyBlocks.Count}건)을 사전 차단하여 호스트 앱 종료를 방지했습니다.";
            }

            string combinedErr = string.Join(" | ", traces.Where(t => !string.IsNullOrWhiteSpace(t.ErrorDetail)).Select(t => t.ErrorDetail));
            string lower = combinedErr.ToLowerInvariant();

            if (lower.Contains("safety_blocked"))
            {
                return "SELF_KILL_BLOCKED: 안전 가드가 자체 종료 또는 보호 규칙 누락 명령을 차단했습니다.";
            }

            if (lower.Contains("access is denied") || lower.Contains("액세스가 거부") || lower.Contains("exitcode=5"))
            {
                return isElevated
                    ? "ACCESS_DENIED: SYSTEM/TrustedInstaller 커널 보호 영역 또는 사용 중인 리소스 - 관리자 권한으로도 시스템 보호 키 변경이 제한됩니다."
                    : "ACCESS_DENIED: 관리자 권한(UAC) 부족 - 관리자 권한으로 앱을 재실행하십시오.";
            }

            if (task.RequiresAdmin && !isElevated)
            {
                return "ACCESS_DENIED: 관리자 권한(UAC) 부족 - 관리자 권한으로 앱을 재실행하십시오.";
            }

            if (lower.Contains("used by another process") || lower.Contains("다른 프로세스") || lower.Contains("sharing violation") || lower.Contains("exitcode=32"))
            {
                return "FILE_LOCKED: 파일 잠금 충돌(Sharing Violation) - 관련 앱 종료 또는 Native Lock Hunter 실행 필요.";
            }

            if (lower.Contains("timeout"))
            {
                return $"TIMEOUT: 지정된 타임아웃({task.TimeoutSeconds}초) 초과 - 대용량 캐시 또는 I/O 지연 감지.";
            }

            if (lower.Contains("cannot find") || lower.Contains("지정된 경로") || lower.Contains("찾을 수 없") || lower.Contains("not found"))
            {
                return "PATH_ABSENT: 대상 경로나 레지스트리 키가 이미 정리되었거나 시스템에 존재하지 않습니다.";
            }

            if (lower.Contains("exception"))
            {
                return $"RUNTIME_EXCEPTION: {TruncateText(combinedErr, 160)}";
            }

            return string.IsNullOrWhiteSpace(combinedErr)
                ? "다중 엔진(C++/CLI/PowerShell) 모두 0이 아닌 종료 코드를 반환했습니다."
                : TruncateText(combinedErr, 180);
        }

        private static async Task<ExecutionResult> RunCliCommandAsync(string command, int timeoutMs, CancellationToken cancellationToken, string? protectedPidsCsv = null)
        {
            var sw = Stopwatch.StartNew();
            string resolved = RobocopyScannerService.ResolveEnvironmentPath(command, trimTrailingWildcard: false);

            var consoleEncoding = GetConsoleOemEncoding();
            var psi = new ProcessStartInfo
            {
                FileName = "cmd.exe",
                Arguments = $"/s /c \"{resolved}\"",
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true,
                StandardOutputEncoding = consoleEncoding,
                StandardErrorEncoding = consoleEncoding
            };
            psi.Environment["WINPURIFY_PROTECTED_PIDS"] = string.IsNullOrWhiteSpace(protectedPidsCsv)
                ? string.Join(",", ProcessSafetyHelper.GetProtectedProcessIdsSnapshot())
                : protectedPidsCsv;
            psi.Environment["WINPURIFY_PARENT_PID"] = Environment.ProcessId.ToString();

            using var process = new Process { StartInfo = psi };
            try
            {
                if (!process.Start())
                {
                    sw.Stop();
                    var startErr = "cmd.exe 프로세스 시작 실패";
                    return new ExecutionResult
                    {
                        Success = false,
                        UsedMode = ExecutionMode.FastCli,
                        OutputMessage = startErr,
                        Traces = { new EngineAttemptTrace { EngineName = "FastCli", Succeeded = false, ExitCode = -1, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = startErr } }
                    };
                }

                // Read streams concurrently BEFORE WaitForExitAsync to prevent OS pipe buffer deadlocks
                var stdoutTask = process.StandardOutput.ReadToEndAsync();
                var stderrTask = process.StandardError.ReadToEndAsync();

                using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                cts.CancelAfter(timeoutMs);

                await process.WaitForExitAsync(cts.Token).ConfigureAwait(false);
                string rawStdout = (await stdoutTask.ConfigureAwait(false)).Trim();
                string rawStderr = (await stderrTask.ConfigureAwait(false)).Trim();
                string stdout = TruncateText(rawStdout, 200);
                string stderr = TruncateText(rawStderr, 200);
                sw.Stop();

                bool idempotentAbsent = IsIdempotentAbsentResult(process.ExitCode, rawStdout, rawStderr);
                bool ok = (process.ExitCode == 0) || idempotentAbsent;
                var trace = new EngineAttemptTrace
                {
                    EngineName = "FastCli",
                    Succeeded = ok,
                    ExitCode = ok ? 0 : process.ExitCode,
                    DurationMs = sw.ElapsedMilliseconds,
                    OutputSummary = idempotentAbsent ? "Already clean (target absent)" : stdout,
                    ErrorDetail = ok ? string.Empty : $"ExitCode={process.ExitCode}{(string.IsNullOrEmpty(stderr) ? "" : $", Stderr={stderr}")}"
                };

                return new ExecutionResult
                {
                    Success = ok,
                    UsedMode = ExecutionMode.FastCli,
                    OutputMessage = ok
                        ? (idempotentAbsent ? $"FastCli Already Clean ({sw.ElapsedMilliseconds}ms)" : $"FastCli Success ({sw.ElapsedMilliseconds}ms)")
                        : $"CLI ExitCode: {process.ExitCode}{(string.IsNullOrEmpty(stderr) ? "" : $" ({stderr})")}",
                    Traces = { trace }
                };
            }
            catch (OperationCanceledException)
            {
                sw.Stop();
                try { process.Kill(entireProcessTree: false); } catch { }
                string msg = $"CLI Execution Timeout ({timeoutMs / 1000}s)";
                return new ExecutionResult
                {
                    Success = false,
                    UsedMode = ExecutionMode.FastCli,
                    OutputMessage = msg,
                    Traces = { new EngineAttemptTrace { EngineName = "FastCli", Succeeded = false, ExitCode = -408, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = msg } }
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                string msg = $"CLI Exception: {ex.Message}";
                return new ExecutionResult
                {
                    Success = false,
                    UsedMode = ExecutionMode.FastCli,
                    OutputMessage = msg,
                    Traces = { new EngineAttemptTrace { EngineName = "FastCli", Succeeded = false, ExitCode = -1, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = msg } }
                };
            }
        }

        private static async Task<ExecutionResult> RunPowerShellCommandAsync(string script, int timeoutMs, CancellationToken cancellationToken, string? protectedPidsCsv = null)
        {
            var sw = Stopwatch.StartNew();
            string wrappedScript =
                "$ProgressPreference = 'SilentlyContinue'\n" +
                "try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}\n" +
                script;
            byte[] bytes = Encoding.Unicode.GetBytes(wrappedScript);
            string encoded = Convert.ToBase64String(bytes);

            var psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = $"-NoProfile -NonInteractive -OutputFormat Text -ExecutionPolicy Bypass -EncodedCommand {encoded}",
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };
            psi.Environment["WINPURIFY_PROTECTED_PIDS"] = string.IsNullOrWhiteSpace(protectedPidsCsv)
                ? string.Join(",", ProcessSafetyHelper.GetProtectedProcessIdsSnapshot())
                : protectedPidsCsv;
            psi.Environment["WINPURIFY_PARENT_PID"] = Environment.ProcessId.ToString();

            using var process = new Process { StartInfo = psi };
            try
            {
                if (!process.Start())
                {
                    sw.Stop();
                    string startErr = "powershell.exe 프로세스 시작 실패";
                    return new ExecutionResult
                    {
                        Success = false,
                        UsedMode = ExecutionMode.PowerShellSandbox,
                        OutputMessage = startErr,
                        Traces = { new EngineAttemptTrace { EngineName = "PowerShellSandbox", Succeeded = false, ExitCode = -1, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = startErr } }
                    };
                }

                var stdoutTask = process.StandardOutput.ReadToEndAsync();
                var stderrTask = process.StandardError.ReadToEndAsync();

                using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                cts.CancelAfter(timeoutMs);

                await process.WaitForExitAsync(cts.Token).ConfigureAwait(false);
                string rawStdout = StripClixmlNoise((await stdoutTask.ConfigureAwait(false)).Trim());
                string rawStderr = StripClixmlNoise((await stderrTask.ConfigureAwait(false)).Trim());
                string stdout = TruncateText(rawStdout, 200);
                string stderr = TruncateText(rawStderr, 200);
                sw.Stop();

                bool idempotentAbsent = IsIdempotentAbsentResult(process.ExitCode, rawStdout, rawStderr);
                bool ok = (process.ExitCode == 0) || idempotentAbsent;
                var trace = new EngineAttemptTrace
                {
                    EngineName = "PowerShellSandbox",
                    Succeeded = ok,
                    ExitCode = ok ? 0 : process.ExitCode,
                    DurationMs = sw.ElapsedMilliseconds,
                    OutputSummary = idempotentAbsent ? "Already clean (target absent)" : stdout,
                    ErrorDetail = ok ? string.Empty : $"ExitCode={process.ExitCode}{(string.IsNullOrEmpty(stderr) ? "" : $", Stderr={stderr}")}"
                };

                return new ExecutionResult
                {
                    Success = ok,
                    UsedMode = ExecutionMode.PowerShellSandbox,
                    OutputMessage = ok
                        ? (idempotentAbsent ? $"PowerShell Already Clean ({sw.ElapsedMilliseconds}ms)" : $"PowerShell Success ({sw.ElapsedMilliseconds}ms)")
                        : $"PowerShell ExitCode: {process.ExitCode}{(string.IsNullOrEmpty(stderr) ? "" : $" ({stderr})")}",
                    Traces = { trace }
                };
            }
            catch (OperationCanceledException)
            {
                sw.Stop();
                try { process.Kill(false); } catch { }
                string msg = $"PowerShell Execution Timeout ({timeoutMs / 1000}s)";
                return new ExecutionResult
                {
                    Success = false,
                    UsedMode = ExecutionMode.PowerShellSandbox,
                    OutputMessage = msg,
                    Traces = { new EngineAttemptTrace { EngineName = "PowerShellSandbox", Succeeded = false, ExitCode = -408, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = msg } }
                };
            }
            catch (Exception ex)
            {
                sw.Stop();
                string msg = $"PowerShell Exception: {ex.Message}";
                return new ExecutionResult
                {
                    Success = false,
                    UsedMode = ExecutionMode.PowerShellSandbox,
                    OutputMessage = msg,
                    Traces = { new EngineAttemptTrace { EngineName = "PowerShellSandbox", Succeeded = false, ExitCode = -1, DurationMs = sw.ElapsedMilliseconds, ErrorDetail = msg } }
                };
            }
        }

        private static string TruncateText(string input, int maxLen)
        {
            if (string.IsNullOrEmpty(input)) return string.Empty;
            string singleLine = input.Replace("\r", " ").Replace("\n", " ").Trim();
            return singleLine.Length <= maxLen ? singleLine : singleLine.Substring(0, maxLen) + "...";
        }
    }
}
