using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// 프로세스 종료 및 Windows 세션 로그오프 시 자기 자신(WinPurifyPro.exe),
    /// 부모/조상 프로세스 트리(터미널·셸·IDE), 핵심 OS/셸 프로세스 및 현재 활성 데스크톱 세션을
    /// 절대 종료하지 않도록 보호하는 통합 Win32 안전 가드 헬퍼.
    /// </summary>
    public static class ProcessSafetyHelper
    {
        private const uint TH32CS_SNAPPROCESS = 0x00000002;
        private static readonly IntPtr INVALID_HANDLE_VALUE = new(-1);
        private static readonly IntPtr WTS_CURRENT_SERVER_HANDLE = IntPtr.Zero;

        private static readonly HashSet<string> CriticalProtectedProcessNames = new(StringComparer.OrdinalIgnoreCase)
        {
            "winpurifypro",
            "winpurify",
            "winpurifyagentservice",
            "winpurifycommander",
            "system",
            "idle",
            "smss",
            "csrss",
            "wininit",
            "winlogon",
            "lsass",
            "services",
            "svchost",
            "dwm",
            "conhost",
            "openconsole",
            "sihost",
            "fontdrvhost",
            "audiodg",
            "taskmgr",
            "dllhost",
            "runtimebroker",
            "searchindexer",
            "shellexperiencehost",
            "startmenuexperiencehost",
            "searchhost",
            "searchapp",
            "searchui",
            "applicationframehost",
            "textinputhost",
            "ctfmon",
            "taskhostw",
            "backgroundtaskhost",
            "smartscreen",
            "securityhealthservice",
            "securityhealthsystray",
            "msmpeng",
            "nissrv",
            "trustedinstaller",
            "tiworker",
            "wmiprvse",
            "vssvc",
            "werfault",
            "wermgr",
            "widgets",
            "widgetservice",
            "explorer",
            "cmd",
            "powershell",
            "pwsh",
            "windowsterminal",
            "wt",
            "dotnet",
            "code",
            "devenv",
            "cursor",
            "windsurf",
            "rider64"
        };

        private enum WTS_CONNECTSTATE_CLASS
        {
            WTSActive = 0,
            WTSConnected = 1,
            WTSConnectQuery = 2,
            WTSShadow = 3,
            WTSDisconnected = 4,
            WTSIdle = 5,
            WTSListen = 6,
            WTSReset = 7,
            WTSDown = 8,
            WTSInit = 9
        }

        private enum WTS_INFO_CLASS
        {
            WTSUserName = 5,
            WTSDomainName = 7,
            WTSConnectState = 8
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct PROCESSENTRY32W
        {
            public uint dwSize;
            public uint cntUsage;
            public uint th32ProcessID;
            public IntPtr th32DefaultHeapID;
            public uint th32ModuleID;
            public uint cntThreads;
            public uint th32ParentProcessID;
            public int pcPriClassBase;
            public uint dwFlags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
            public string szExeFile;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WTS_SESSION_INFOW
        {
            public int SessionId;
            public IntPtr pWinStationName;
            public WTS_CONNECTSTATE_CLASS State;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr CreateToolhelp32Snapshot(uint dwFlags, uint th32ProcessID);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool Process32FirstW(IntPtr hSnapshot, ref PROCESSENTRY32W lppe);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool Process32NextW(IntPtr hSnapshot, ref PROCESSENTRY32W lppe);

        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool QueryFullProcessImageNameW(IntPtr hProcess, uint dwFlags, System.Text.StringBuilder lpExeName, ref uint lpdwSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        [DllImport("wtsapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool WTSEnumerateSessionsW(
            IntPtr hServer,
            int Reserved,
            int Version,
            out IntPtr ppSessionInfo,
            out int pCount);

        [DllImport("wtsapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool WTSQuerySessionInformationW(
            IntPtr hServer,
            int SessionId,
            WTS_INFO_CLASS WTSInfoClass,
            out IntPtr ppBuffer,
            out int pBytesReturned);

        [DllImport("wtsapi32.dll", SetLastError = false)]
        private static extern void WTSFreeMemory(IntPtr pMemory);

        [DllImport("wtsapi32.dll", SetLastError = true)]
        private static extern bool WTSLogoffSession(IntPtr hServer, int SessionId, bool bWait);

        private sealed class ProcessTreeSnapshot
        {
            public HashSet<int> ProtectedPids { get; } = new();
            public Dictionary<int, string> NamesByPid { get; } = new();
            public Dictionary<int, int> ParentByPid { get; } = new();
            public Dictionary<int, List<int>> ChildrenByParent { get; } = new();
        }

        public static string NormalizeProcessImageName(string? processName)
        {
            if (string.IsNullOrWhiteSpace(processName)) return string.Empty;
            string trimmed = processName.Trim();
            if (trimmed.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
            {
                trimmed = trimmed.Substring(0, trimmed.Length - 4);
            }
            return trimmed;
        }

        public static bool IsProtectedProcessName(string? processName)
        {
            string normalized = NormalizeProcessImageName(processName);
            if (string.IsNullOrWhiteSpace(normalized)) return true;
            if (normalized.Contains("winpurify", StringComparison.OrdinalIgnoreCase)) return true;
            return CriticalProtectedProcessNames.Contains(normalized);
        }

        private static string? TryGetProcessImagePath(int pid)
        {
            if (pid <= 4) return null;
            IntPtr hProcess = IntPtr.Zero;
            try
            {
                hProcess = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
                if (hProcess == IntPtr.Zero) return null;
                var sb = new System.Text.StringBuilder(1024);
                uint size = (uint)sb.Capacity;
                if (QueryFullProcessImageNameW(hProcess, 0, sb, ref size) && size > 0)
                {
                    return sb.ToString();
                }
            }
            catch { }
            finally
            {
                if (hProcess != IntPtr.Zero)
                {
                    try { CloseHandle(hProcess); } catch { }
                }
            }
            return null;
        }

        private static bool IsProtectedExecutablePath(string? fullExePath)
        {
            if (string.IsNullOrWhiteSpace(fullExePath)) return false;
            try
            {
                string full = Path.GetFullPath(fullExePath);
                string fileName = Path.GetFileNameWithoutExtension(full);
                if (IsProtectedProcessName(fileName)) return true;

                string? selfExePath = Environment.ProcessPath;
                if (!string.IsNullOrWhiteSpace(selfExePath) &&
                    full.Equals(Path.GetFullPath(selfExePath), StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }

                string appBase = Path.GetFullPath(AppContext.BaseDirectory).TrimEnd('\\');
                if (!string.IsNullOrEmpty(appBase) &&
                    appBase.Contains("winpurify", StringComparison.OrdinalIgnoreCase) &&
                    full.StartsWith(appBase + "\\", StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
            catch { }
            return false;
        }

        public static HashSet<int> GetProtectedProcessIdsSnapshot()
        {
            return GetProtectedProcessIdsSnapshot(null);
        }

        public static HashSet<int> GetProtectedProcessIdsSnapshot(int? extraProtectedPid)
        {
            var tree = BuildProcessTreeSnapshot();
            var result = tree.ProtectedPids;

            void AddPidWithAncestors(int seedPid)
            {
                int cursor = seedPid;
                var visited = new HashSet<int>();
                for (int depth = 0; depth < 64; depth++)
                {
                    if (cursor <= 4 || !visited.Add(cursor)) break;
                    result.Add(cursor);
                    if (!tree.ParentByPid.TryGetValue(cursor, out int parentPid) || parentPid == cursor) break;
                    cursor = parentPid;
                }
            }

            if (extraProtectedPid.HasValue && extraProtectedPid.Value > 0)
            {
                AddPidWithAncestors(extraProtectedPid.Value);
            }

            // 분리된 보조 워커(--worker-exec) 실행 시 부모가 전달한 보호 PID 목록 병합
            try
            {
                string? envPids = Environment.GetEnvironmentVariable("WINPURIFY_PROTECTED_PIDS");
                if (!string.IsNullOrWhiteSpace(envPids))
                {
                    foreach (string token in envPids.Split(',', StringSplitOptions.RemoveEmptyEntries))
                    {
                        if (int.TryParse(token.Trim(), out int pid) && pid >= 0)
                        {
                            result.Add(pid);
                        }
                    }
                }

                string? envParent = Environment.GetEnvironmentVariable("WINPURIFY_PARENT_PID");
                if (!string.IsNullOrWhiteSpace(envParent) && int.TryParse(envParent.Trim(), out int parentPid) && parentPid > 0)
                {
                    AddPidWithAncestors(parentPid);
                }
            }
            catch { }

            return result;
        }

        private static ProcessTreeSnapshot BuildProcessTreeSnapshot()
        {
            var snap = new ProcessTreeSnapshot();
            var parentByPid = new Dictionary<int, int>();

            int currentPid = Environment.ProcessId;
            snap.ProtectedPids.Add(0);
            snap.ProtectedPids.Add(4);
            snap.ProtectedPids.Add(currentPid);

            IntPtr hSnapshot = IntPtr.Zero;
            try
            {
                hSnapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
                if (hSnapshot != IntPtr.Zero && hSnapshot != INVALID_HANDLE_VALUE)
                {
                    var entry = new PROCESSENTRY32W
                    {
                        dwSize = (uint)Marshal.SizeOf<PROCESSENTRY32W>()
                    };

                    if (Process32FirstW(hSnapshot, ref entry))
                    {
                        do
                        {
                            int pid = unchecked((int)entry.th32ProcessID);
                            int ppid = unchecked((int)entry.th32ParentProcessID);
                            string exeName = NormalizeProcessImageName(entry.szExeFile);

                            snap.NamesByPid[pid] = exeName;
                            parentByPid[pid] = ppid;
                            snap.ParentByPid[pid] = ppid;

                            if (!snap.ChildrenByParent.TryGetValue(ppid, out var children))
                            {
                                children = new List<int>();
                                snap.ChildrenByParent[ppid] = children;
                            }
                            children.Add(pid);
                        }
                        while (Process32NextW(hSnapshot, ref entry));
                    }
                }
            }
            catch { }
            finally
            {
                if (hSnapshot != IntPtr.Zero && hSnapshot != INVALID_HANDLE_VALUE)
                {
                    try { CloseHandle(hSnapshot); } catch { }
                }
            }

            void ProtectPidAndAncestors(int seedPid)
            {
                int cursor = seedPid;
                var visited = new HashSet<int>();
                for (int depth = 0; depth < 64; depth++)
                {
                    if (cursor <= 4 || !visited.Add(cursor)) break;
                    snap.ProtectedPids.Add(cursor);
                    if (!parentByPid.TryGetValue(cursor, out int parentPid) || parentPid == cursor) break;
                    cursor = parentPid;
                }
            }

            ProtectPidAndAncestors(currentPid);

            // 동반 실행 중인 다른 WinPurify 인스턴스(--commander, --service, 업데이터) 및 그 조상도 모두 보호
            foreach (var kv in snap.NamesByPid)
            {
                if (IsProtectedProcessName(kv.Value))
                {
                    snap.ProtectedPids.Add(kv.Key);
                    if (kv.Value.Contains("winpurify", StringComparison.OrdinalIgnoreCase))
                    {
                        ProtectPidAndAncestors(kv.Key);
                    }
                }
            }

            return snap;
        }

        /// <summary>
        /// 현재 실행 중인 비보호 연관 프로세스 이름만 안전하게 반환합니다.
        /// </summary>
        public static HashSet<string> GetRunningKillableProcessNamesSnapshot()
        {
            var running = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                var tree = BuildProcessTreeSnapshot();
                foreach (var kv in tree.NamesByPid)
                {
                    if (tree.ProtectedPids.Contains(kv.Key)) continue;
                    if (string.IsNullOrWhiteSpace(kv.Value) || IsProtectedProcessName(kv.Value)) continue;
                    running.Add(kv.Value);
                }

                if (running.Count == 0)
                {
                    foreach (var proc in Process.GetProcesses())
                    {
                        using (proc)
                        {
                            try
                            {
                                if (tree.ProtectedPids.Contains(proc.Id)) continue;
                                string name = NormalizeProcessImageName(proc.ProcessName);
                                if (!IsProtectedProcessName(name))
                                {
                                    running.Add(name);
                                }
                            }
                            catch { }
                        }
                    }
                }
            }
            catch { }
            return running;
        }

        /// <summary>
        /// WinPurifyPro 자신, 모든 조상 프로세스(PowerShell/VS Code/터미널 등), 핵심 OS/셸 프로세스를
        /// 철저히 제외한 뒤 대상 프로세스 및 그 비보호 자식 프로세스만 안전하게 개별 종료합니다.
        /// (taskkill /F /T /IM 또는 Process.Kill(true) 사용 전면 금지)
        /// </summary>
        public static int SafeTerminateProcessesByNames(
            IEnumerable<string>? processNames,
            Action<string>? logger = null,
            int waitExitMs = 1500,
            Action<string>? onSafetyBlock = null)
        {
            if (processNames == null) return 0;

            var rawTargets = processNames
                .Select(NormalizeProcessImageName)
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var normalizedTargets = new List<string>();
            foreach (string name in rawTargets)
            {
                if (IsProtectedProcessName(name))
                {
                    string blockMsg = $"[Process Guard Safety Block] 보호 대상 프로세스 '{name}' 종료 요청을 차단했습니다.";
                    logger?.Invoke(blockMsg);
                    onSafetyBlock?.Invoke(blockMsg);
                    continue;
                }
                normalizedTargets.Add(name);
            }

            if (normalizedTargets.Count == 0) return 0;

            var targetNameSet = new HashSet<string>(normalizedTargets, StringComparer.OrdinalIgnoreCase);
            var tree = BuildProcessTreeSnapshot();
            var envProtected = GetProtectedProcessIdsSnapshot();
            foreach (int ep in envProtected)
            {
                tree.ProtectedPids.Add(ep);
            }

            var orderedKillPids = new List<int>();
            var enqueued = new HashSet<int>();

            void CollectSubtreeSafe(int pid)
            {
                if (pid <= 4 || !enqueued.Add(pid)) return;
                if (tree.ProtectedPids.Contains(pid))
                {
                    tree.NamesByPid.TryGetValue(pid, out var guardedName);
                    string blockMsg = $"[Process Guard Safety Block] 보호 PID({pid}, {guardedName ?? "host"}) 종료를 차단했습니다.";
                    onSafetyBlock?.Invoke(blockMsg);
                    return;
                }

                if (tree.NamesByPid.TryGetValue(pid, out var pname) && IsProtectedProcessName(pname))
                {
                    string blockMsg = $"[Process Guard Safety Block] 보호 프로세스 '{pname}'(PID={pid}) 종료를 차단했습니다.";
                    onSafetyBlock?.Invoke(blockMsg);
                    return;
                }

                // 자식 프로세스를 먼저 수집(Bottom-Up)하되 보호 대상 분기는 절대 진입하지 않음
                if (tree.ChildrenByParent.TryGetValue(pid, out var children))
                {
                    foreach (int childPid in children)
                    {
                        CollectSubtreeSafe(childPid);
                    }
                }

                orderedKillPids.Add(pid);
            }

            foreach (var kv in tree.NamesByPid)
            {
                if (targetNameSet.Contains(kv.Value))
                {
                    if (tree.ProtectedPids.Contains(kv.Key))
                    {
                        string blockMsg = $"[Process Guard Safety Block] 보호 트리 소속 '{kv.Value}'(PID={kv.Key}) 종료를 차단했습니다.";
                        onSafetyBlock?.Invoke(blockMsg);
                        continue;
                    }
                    CollectSubtreeSafe(kv.Key);
                }
            }

            // Toolhelp32 스냅샷 이후 막 시작되었거나 이름이 길어 잘린 프로세스 보완 조회
            foreach (string targetName in normalizedTargets)
            {
                try
                {
                    foreach (var proc in Process.GetProcessesByName(targetName))
                    {
                        using (proc)
                        {
                            try
                            {
                                if (proc.Id <= 4) continue;
                                if (tree.ProtectedPids.Contains(proc.Id) || IsProtectedProcessName(proc.ProcessName))
                                {
                                    onSafetyBlock?.Invoke($"[Process Guard Safety Block] 보호 프로세스 '{proc.ProcessName}'(PID={proc.Id}) 종료를 차단했습니다.");
                                    continue;
                                }
                                CollectSubtreeSafe(proc.Id);
                            }
                            catch { }
                        }
                    }
                }
                catch { }
            }

            int killedCount = 0;
            foreach (int pid in orderedKillPids)
            {
                if (pid <= 4 || tree.ProtectedPids.Contains(pid)) continue;
                try
                {
                    using var proc = Process.GetProcessById(pid);
                    if (proc.HasExited) continue;
                    string actualName = NormalizeProcessImageName(proc.ProcessName);
                    if (IsProtectedProcessName(actualName))
                    {
                        onSafetyBlock?.Invoke($"[Process Guard Safety Block] 보호 프로세스 '{actualName}'(PID={pid}) 실행 직전 차단했습니다.");
                        continue;
                    }

                    string? exePath = TryGetProcessImagePath(pid);
                    if (IsProtectedExecutablePath(exePath))
                    {
                        onSafetyBlock?.Invoke($"[Process Guard Safety Block] 보호 경로 실행 파일 '{exePath}'(PID={pid}) 종료를 차단했습니다.");
                        continue;
                    }

                    proc.Kill(entireProcessTree: false);
                    proc.WaitForExit(waitExitMs);
                    killedCount++;
                }
                catch { }
            }

            if (killedCount > 0)
            {
                logger?.Invoke($"[Process Guard] 잠금 대상 비보호 프로세스 {killedCount}개 안전 종료 완료 (자기·조상 트리 보호됨)");
            }

            return killedCount;
        }

        public static int GetCurrentWindowsSessionId()
        {
            try
            {
                using var current = Process.GetCurrentProcess();
                return current.SessionId;
            }
            catch
            {
                return -1;
            }
        }

        private static string? QueryWtsSessionUserName(int sessionId)
        {
            IntPtr pBuffer = IntPtr.Zero;
            try
            {
                if (WTSQuerySessionInformationW(WTS_CURRENT_SERVER_HANDLE, sessionId, WTS_INFO_CLASS.WTSUserName, out pBuffer, out int bytesReturned) &&
                    pBuffer != IntPtr.Zero && bytesReturned > 0)
                {
                    return Marshal.PtrToStringUni(pBuffer)?.Trim();
                }
            }
            catch { }
            finally
            {
                if (pBuffer != IntPtr.Zero)
                {
                    try { WTSFreeMemory(pBuffer); } catch { }
                }
            }
            return null;
        }

        private static WTS_CONNECTSTATE_CLASS? QueryWtsSessionConnectState(int sessionId)
        {
            IntPtr pBuffer = IntPtr.Zero;
            try
            {
                if (WTSQuerySessionInformationW(WTS_CURRENT_SERVER_HANDLE, sessionId, WTS_INFO_CLASS.WTSConnectState, out pBuffer, out int bytesReturned) &&
                    pBuffer != IntPtr.Zero && bytesReturned >= sizeof(int))
                {
                    return (WTS_CONNECTSTATE_CLASS)Marshal.ReadInt32(pBuffer);
                }
            }
            catch { }
            finally
            {
                if (pBuffer != IntPtr.Zero)
                {
                    try { WTSFreeMemory(pBuffer); } catch { }
                }
            }
            return null;
        }

        private static bool IsDisconnectedStateToken(string? state)
        {
            if (string.IsNullOrWhiteSpace(state)) return false;
            string s = state.Trim();
            return s.Equals("Disc", StringComparison.OrdinalIgnoreCase) ||
                   s.Equals("Disconnected", StringComparison.OrdinalIgnoreCase) ||
                   s.Contains("끊김", StringComparison.OrdinalIgnoreCase);
        }

        /// <summary>
        /// 현재 실행 세션(SessionId)과 활성(Active) 세션을 철저히 제외하고,
        /// 실제로 연결이 끊긴(WTSDisconnected) 타 사용자 세션만 Win32 WTS API로 안전 열거합니다.
        /// </summary>
        public static Dictionary<string, (int SessionId, string State)> EnumerateForeignDisconnectedSessions()
        {
            var map = new Dictionary<string, (int SessionId, string State)>(StringComparer.OrdinalIgnoreCase);
            int currentSessionId = GetCurrentWindowsSessionId();
            string currentUser = Environment.UserName;

            IntPtr pSessionInfo = IntPtr.Zero;
            try
            {
                if (WTSEnumerateSessionsW(WTS_CURRENT_SERVER_HANDLE, 0, 1, out pSessionInfo, out int count) &&
                    pSessionInfo != IntPtr.Zero && count > 0)
                {
                    int stride = Marshal.SizeOf<WTS_SESSION_INFOW>();
                    for (int i = 0; i < count; i++)
                    {
                        var info = Marshal.PtrToStructure<WTS_SESSION_INFOW>(IntPtr.Add(pSessionInfo, i * stride));

                        // 현재 세션, Session 0(서비스), 비-Disconnected(Active 등) 세션은 절대 수집 금지
                        if (info.SessionId <= 0 || info.SessionId == currentSessionId) continue;
                        if (info.State != WTS_CONNECTSTATE_CLASS.WTSDisconnected) continue;

                        string? user = QueryWtsSessionUserName(info.SessionId);
                        if (string.IsNullOrWhiteSpace(user) ||
                            user.Equals(currentUser, StringComparison.OrdinalIgnoreCase) ||
                            user.Equals("services", StringComparison.OrdinalIgnoreCase) ||
                            user.Equals("console", StringComparison.OrdinalIgnoreCase))
                        {
                            continue;
                        }

                        if (!map.ContainsKey(user))
                        {
                            map[user] = (info.SessionId, "Disconnected");
                        }
                    }
                    return map;
                }
            }
            catch { }
            finally
            {
                if (pSessionInfo != IntPtr.Zero)
                {
                    try { WTSFreeMemory(pSessionInfo); } catch { }
                }
            }

            // Fallback (WTS API 호출 실패 시에만 query session 사용, 동일하게 currentSessionId 및 Disconnected 엄격 검증)
            try
            {
                using var proc = Process.Start(new ProcessStartInfo("query.exe", "session")
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true
                });

                if (proc == null) return map;
                var stdoutTask = proc.StandardOutput.ReadToEndAsync();
                var stderrTask = proc.StandardError.ReadToEndAsync();
                if (!proc.WaitForExit(3000))
                {
                    try { proc.Kill(false); } catch { }
                    return map;
                }
                Task.WhenAny(Task.WhenAll(stdoutTask, stderrTask), Task.Delay(500)).GetAwaiter().GetResult();
                string stdout = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty;

                if (string.IsNullOrWhiteSpace(stdout)) return map;

                var lines = stdout.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                foreach (var raw in lines.Skip(1))
                {
                    if (raw.TrimStart().StartsWith(">", StringComparison.Ordinal)) continue;

                    var line = raw.TrimStart('>', ' ');
                    var tokens = Regex.Split(line.Trim(), @"\s{2,}");
                    if (tokens.Length < 3) continue;

                    int idIdx = -1;
                    int parsedId = -1;
                    for (int i = 0; i < Math.Min(tokens.Length, 4); i++)
                    {
                        if (int.TryParse(tokens[i], out int candidateId) && candidateId > 0 && candidateId < 65535)
                        {
                            idIdx = i;
                            parsedId = candidateId;
                            break;
                        }
                    }

                    if (idIdx <= 0 || parsedId == currentSessionId) continue;

                    string user = tokens[idIdx - 1].Trim();
                    string state = idIdx + 1 < tokens.Length ? tokens[idIdx + 1].Trim() : string.Empty;
                    if (!IsDisconnectedStateToken(state)) continue;

                    if (string.IsNullOrWhiteSpace(user) ||
                        user.Equals(currentUser, StringComparison.OrdinalIgnoreCase) ||
                        user.Equals("services", StringComparison.OrdinalIgnoreCase) ||
                        user.Equals("console", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    if (!map.ContainsKey(user))
                    {
                        map[user] = (parsedId, state);
                    }
                }
            }
            catch { }

            return map;
        }

        /// <summary>
        /// 로그오프 실행 직전 대상 SessionId가 현재 세션이 아니며 여전히 WTSDisconnected 상태인지 재검증 후
        /// Win32 WTSLogoffSession으로 안전 로그오프합니다.
        /// </summary>
        public static bool SafeLogoffDisconnectedSession(int sessionId, string? expectedUsername = null, Action<string>? logger = null)
        {
            int currentSessionId = GetCurrentWindowsSessionId();
            if (sessionId <= 0 || sessionId == currentSessionId)
            {
                logger?.Invoke($"[Session Guard] 현재 활성 세션(ID:{sessionId}) 보호: 자동 로그오프를 차단했습니다.");
                return false;
            }

            var liveState = QueryWtsSessionConnectState(sessionId);
            if (liveState != WTS_CONNECTSTATE_CLASS.WTSDisconnected)
            {
                logger?.Invoke($"[Session Guard] 세션 ID:{sessionId} 상태가 Disconnected가 아님({liveState?.ToString() ?? "Unknown"}): 자동 로그오프를 건너뜁니다.");
                return false;
            }

            string? liveUser = QueryWtsSessionUserName(sessionId);
            if (string.IsNullOrWhiteSpace(liveUser) || liveUser.Equals(Environment.UserName, StringComparison.OrdinalIgnoreCase))
            {
                logger?.Invoke($"[Session Guard] 세션 ID:{sessionId} 사용자({liveUser ?? "Empty"})가 현재 계정과 같거나 유효하지 않아 로그오프를 차단했습니다.");
                return false;
            }

            if (!string.IsNullOrWhiteSpace(expectedUsername))
            {
                string expectedLeaf = expectedUsername.Trim();
                int slashIdx = expectedLeaf.LastIndexOf('\\');
                if (slashIdx >= 0 && slashIdx + 1 < expectedLeaf.Length)
                {
                    expectedLeaf = expectedLeaf.Substring(slashIdx + 1);
                }

                string liveLeaf = liveUser.Trim();
                int liveSlashIdx = liveLeaf.LastIndexOf('\\');
                if (liveSlashIdx >= 0 && liveSlashIdx + 1 < liveLeaf.Length)
                {
                    liveLeaf = liveLeaf.Substring(liveSlashIdx + 1);
                }

                if (!liveUser.Equals(expectedUsername.Trim(), StringComparison.OrdinalIgnoreCase) &&
                    !liveLeaf.Equals(expectedLeaf, StringComparison.OrdinalIgnoreCase))
                {
                    logger?.Invoke($"[Session Guard] 세션 ID:{sessionId} 사용자 변경 감지 (예상={expectedUsername}, 현재={liveUser}): 오로그오프 방지를 위해 건너뜁니다.");
                    return false;
                }
            }

            try
            {
                if (WTSLogoffSession(WTS_CURRENT_SERVER_HANDLE, sessionId, true))
                {
                    logger?.Invoke($"[Handover 세션 해제] 전환 대기 세션 '{liveUser}' (ID:{sessionId}) 안전 로그오프 완료");
                    return true;
                }
            }
            catch { }

            // 최종 폴백 (이미 3중 검증 통과한 non-current WTSDisconnected 세션 ID에 한해 1회 실행)
            try
            {
                using var proc = Process.Start(new ProcessStartInfo("logoff.exe", sessionId.ToString())
                {
                    UseShellExecute = false,
                    CreateNoWindow = true
                });
                if (proc == null) return false;
                if (!proc.WaitForExit(5000))
                {
                    try { proc.Kill(false); } catch { }
                    return false;
                }
                return proc.ExitCode == 0;
            }
            catch
            {
                return false;
            }
        }
    }
}
