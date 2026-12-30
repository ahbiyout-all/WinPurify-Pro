using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.Win32;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// 이전 사용자 계정·프로필·개인폴더 및 모든 애플리케이션/브라우저/자격증명 로그인 세션을
    /// 자동 탐지하고 완전히 소거하여 새 사용자에게 깨끗한 초기 환경을 제공하는 핵심 인수인계 엔진
    /// </summary>
    public static class FreshHandoverService
    {
        private const int CRED_TYPE_GENERIC = 1;
        private const int CRED_TYPE_DOMAIN_PASSWORD = 2;

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct CREDENTIAL
        {
            public uint Flags;
            public uint Type;
            public IntPtr TargetName;
            public IntPtr Comment;
            public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
            public uint CredentialBlobSize;
            public IntPtr CredentialBlob;
            public uint Persist;
            public uint AttributeCount;
            public IntPtr Attributes;
            public IntPtr TargetAlias;
            public IntPtr UserName;
        }

        [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool CredEnumerateW(string? filter, int flag, out uint count, out IntPtr pCredentials);

        [DllImport("Advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool CredDeleteW(string target, uint type, int flags);

        [DllImport("Advapi32.dll", SetLastError = true)]
        private static extern void CredFree(IntPtr buffer);

        [DllImport("userenv.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool DeleteProfileW(string lpSidString, string? lpProfilePath, string? lpComputerName);

        [DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool OpenClipboard(IntPtr hWndNewOwner);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool EmptyClipboard();

        [DllImport("user32.dll", SetLastError = true)]
        private static extern bool CloseClipboard();

        private const uint SHCNE_ASSOCCHANGED = 0x08000000;

        public static void RefreshShellIcons()
        {
            try
            {
                SHChangeNotify(SHCNE_ASSOCCHANGED, 0x0000, IntPtr.Zero, IntPtr.Zero);
            }
            catch { }
        }

        private static void ClearClipboardNative()
        {
            try
            {
                if (OpenClipboard(IntPtr.Zero))
                {
                    try { EmptyClipboard(); }
                    finally { CloseClipboard(); }
                }
            }
            catch { }
        }

        private static readonly Regex StrictDomainSidRegex = new(@"^S-1-5-21-\d+(-\d+)+$", RegexOptions.Compiled);

        private static readonly HashSet<string> ProtectedSystemSids = new(StringComparer.OrdinalIgnoreCase)
        {
            "S-1-5-18", // LocalSystem
            "S-1-5-19", // LocalService
            "S-1-5-20"  // NetworkService
        };

        private static readonly HashSet<string> ProtectedSystemFolderNames = new(StringComparer.OrdinalIgnoreCase)
        {
            "Public",
            "Default",
            "Default User",
            "All Users",
            "defaultuser0",
            "WDAGUtilityAccount"
        };

        /// <summary>
        /// 자기 보호(Self-Preservation) 및 OS 핵심 디렉터리 보호 가드
        /// </summary>
        public static bool IsPathProtected(string? candidatePath)
        {
            if (string.IsNullOrWhiteSpace(candidatePath)) return true;
            try
            {
                string fullCandidate = Path.GetFullPath(candidatePath).TrimEnd('\\');
                string appDir = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\');
                string appCtxDir = Path.GetFullPath(AppContext.BaseDirectory).TrimEnd('\\');
                string? processDir = !string.IsNullOrWhiteSpace(Environment.ProcessPath)
                    ? Path.GetFullPath(Path.GetDirectoryName(Environment.ProcessPath)!).TrimEnd('\\')
                    : null;
                string programDataWinPurify = Path.GetFullPath(
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "WinPurifyPro")
                ).TrimEnd('\\');
                string localAppDataWinPurify = Path.GetFullPath(
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinPurifyPro")
                ).TrimEnd('\\');
                string userTempNetCache = Path.GetFullPath(Path.Combine(Path.GetTempPath(), ".net")).TrimEnd('\\');
                string windowsTempNetCache = Path.GetFullPath(
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "Temp", ".net")
                ).TrimEnd('\\');

                static bool IsSameOrParentOf(string candidate, string? protectedPath)
                {
                    if (string.IsNullOrWhiteSpace(protectedPath)) return false;
                    return candidate.Equals(protectedPath, StringComparison.OrdinalIgnoreCase) ||
                           protectedPath.StartsWith(candidate + "\\", StringComparison.OrdinalIgnoreCase);
                }

                // WinPurify Pro 실행 경로(.NET 추출 캐시 포함)와 후보 경로가 포함/겹치면 절대 삭제 금지
                if (IsSameOrParentOf(fullCandidate, appDir) ||
                    IsSameOrParentOf(fullCandidate, appCtxDir) ||
                    IsSameOrParentOf(fullCandidate, processDir) ||
                    IsSameOrParentOf(fullCandidate, programDataWinPurify) ||
                    IsSameOrParentOf(fullCandidate, localAppDataWinPurify) ||
                    IsSameOrParentOf(fullCandidate, userTempNetCache) ||
                    IsSameOrParentOf(fullCandidate, windowsTempNetCache))
                {
                    return true;
                }

                string windowsDir = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.Windows)).TrimEnd('\\');
                string sysDriveRoot = Path.GetPathRoot(windowsDir)?.TrimEnd('\\') ?? "C:";
                string usersRoot = Path.Combine(sysDriveRoot + "\\", "Users").TrimEnd('\\');
                string programFiles = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)).TrimEnd('\\');
                string programFilesX86 = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86)).TrimEnd('\\');
                string commonAppData = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData)).TrimEnd('\\');
                string currentUserProfile = Path.GetFullPath(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)).TrimEnd('\\');

                if (fullCandidate.Equals(sysDriveRoot, StringComparison.OrdinalIgnoreCase) ||
                    fullCandidate.Equals(windowsDir, StringComparison.OrdinalIgnoreCase) ||
                    fullCandidate.Equals(usersRoot, StringComparison.OrdinalIgnoreCase) ||
                    (!string.IsNullOrEmpty(programFiles) && (fullCandidate.Equals(programFiles, StringComparison.OrdinalIgnoreCase) || programFiles.StartsWith(fullCandidate + "\\", StringComparison.OrdinalIgnoreCase))) ||
                    (!string.IsNullOrEmpty(programFilesX86) && (fullCandidate.Equals(programFilesX86, StringComparison.OrdinalIgnoreCase) || programFilesX86.StartsWith(fullCandidate + "\\", StringComparison.OrdinalIgnoreCase))) ||
                    (!string.IsNullOrEmpty(commonAppData) && (fullCandidate.Equals(commonAppData, StringComparison.OrdinalIgnoreCase) || commonAppData.StartsWith(fullCandidate + "\\", StringComparison.OrdinalIgnoreCase))) ||
                    (!string.IsNullOrEmpty(currentUserProfile) && (fullCandidate.Equals(currentUserProfile, StringComparison.OrdinalIgnoreCase) || currentUserProfile.StartsWith(fullCandidate + "\\", StringComparison.OrdinalIgnoreCase))))
                {
                    return true;
                }

                string folderName = Path.GetFileName(fullCandidate);
                if (fullCandidate.StartsWith(usersRoot + "\\", StringComparison.OrdinalIgnoreCase) &&
                    fullCandidate.Count(c => c == '\\') == usersRoot.Count(c => c == '\\') + 1 &&
                    ProtectedSystemFolderNames.Contains(folderName))
                {
                    return true;
                }
            }
            catch
            {
                return true;
            }
            return false;
        }

        private static bool IsReparsePointPath(string path)
        {
            try
            {
                if (File.Exists(path))
                {
                    return (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0;
                }
                if (Directory.Exists(path))
                {
                    return (new DirectoryInfo(path).Attributes & FileAttributes.ReparsePoint) != 0;
                }
            }
            catch { }
            return false;
        }

        private static HashSet<string> GetOneDriveKnownFolderRoots()
        {
            var roots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var envName in new[] { "OneDrive", "OneDriveConsumer", "OneDriveCommercial" })
            {
                try
                {
                    string? val = Environment.GetEnvironmentVariable(envName);
                    if (!string.IsNullOrWhiteSpace(val))
                    {
                        roots.Add(Path.GetFullPath(val).TrimEnd('\\'));
                    }
                }
                catch { }
            }

            try
            {
                using var accountsKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\OneDrive\Accounts", writable: false);
                if (accountsKey != null)
                {
                    foreach (var sub in accountsKey.GetSubKeyNames())
                    {
                        try
                        {
                            using var subKey = accountsKey.OpenSubKey(sub, writable: false);
                            string? folder = subKey?.GetValue("UserFolder")?.ToString();
                            if (!string.IsNullOrWhiteSpace(folder))
                            {
                                roots.Add(Path.GetFullPath(folder).TrimEnd('\\'));
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }

            return roots;
        }

        private static bool IsInsideOneDriveSyncRoot(string candidatePath, HashSet<string>? cachedRoots = null)
        {
            try
            {
                var roots = cachedRoots ?? GetOneDriveKnownFolderRoots();
                if (roots.Count == 0) return false;

                string full = Path.GetFullPath(candidatePath).TrimEnd('\\');
                foreach (var root in roots)
                {
                    if (full.Equals(root, StringComparison.OrdinalIgnoreCase) ||
                        full.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase))
                    {
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        public static string GetCurrentUserSid()
        {
            try
            {
                return WindowsIdentity.GetCurrent().User?.Value ?? string.Empty;
            }
            catch
            {
                return string.Empty;
            }
        }

        /// <summary>
        /// PC 내 모든 Windows 사용자 프로필(레지스트리 SID + C:\Users\* 잔여 폴더) 전수 스캔
        /// </summary>
        public static async Task<List<DetectedUserProfile>> ScanUserProfilesAsync(Action<string>? logger = null)
        {
            return await Task.Run(async () =>
            {
                var results = new List<DetectedUserProfile>();
                string currentSid = GetCurrentUserSid();
                string currentUsername = Environment.UserName;
                var seenPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                logger?.Invoke("[Handover Scan] Windows 사용자 프로필, SID 레지스트리 및 활성·전환 대기 세션 열거 시작...");
                var foreignSessions = EnumerateForeignWindowsSessions();

                try
                {
                    using var hklm = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
                    using var profileListKey = hklm.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList");
                    if (profileListKey != null)
                    {
                        foreach (string sid in profileListKey.GetSubKeyNames())
                        {
                            try
                            {
                                using var subKey = profileListKey.OpenSubKey(sid);
                                if (subKey == null) continue;

                                string rawPath = subKey.GetValue("ProfileImagePath")?.ToString() ?? string.Empty;
                                string expandedPath = Environment.ExpandEnvironmentVariables(rawPath).TrimEnd('\\');
                                if (string.IsNullOrWhiteSpace(expandedPath)) continue;

                                bool isProtectedSid = ProtectedSystemSids.Contains(sid) || !sid.StartsWith("S-1-5-21-", StringComparison.OrdinalIgnoreCase);
                                string folderName = Path.GetFileName(expandedPath);
                                bool isCurrent = !string.IsNullOrEmpty(currentSid)
                                    ? sid.Equals(currentSid, StringComparison.OrdinalIgnoreCase)
                                    : folderName.Equals(currentUsername, StringComparison.OrdinalIgnoreCase);

                                bool isSysProtected = isProtectedSid || ProtectedSystemFolderNames.Contains(folderName) || IsPathProtected(expandedPath);
                                string resolvedUsername = TryResolveAccountNameFromSid(sid) ?? folderName;
                                string shortUser = resolvedUsername.Contains('\\') ? resolvedUsername.Split('\\').Last() : resolvedUsername;

                                bool isHiveLoaded = false;
                                try
                                {
                                    using var loadedKey = Registry.Users.OpenSubKey(sid, writable: false);
                                    isHiveLoaded = loadedKey != null;
                                }
                                catch { }

                                int? sessionId = null;
                                string sessionStateLabel = string.Empty;
                                if (!isCurrent && !isSysProtected)
                                {
                                    if (foreignSessions.TryGetValue(shortUser, out var sessInfo) ||
                                        foreignSessions.TryGetValue(folderName, out sessInfo))
                                    {
                                        sessionId = sessInfo.SessionId;
                                        sessionStateLabel = $"세션 ID:{sessInfo.SessionId} ({sessInfo.State})";
                                    }
                                    else if (isHiveLoaded)
                                    {
                                        sessionStateLabel = "HKU 하이브 마운트됨";
                                    }
                                }

                                bool isForeignLoaded = !isCurrent && !isSysProtected && (sessionId.HasValue || isHiveLoaded);

                                DateTime? lastLoadTime = ReadProfileLoadTime(subKey);
                                long sizeBytes = Directory.Exists(expandedPath) && !isProtectedSid
                                    ? await RobocopyScannerService.GetFolderSizeFastAsync(expandedPath).ConfigureAwait(false)
                                    : 0L;

                                int appDataCount = CountAppDataSubdirs(expandedPath);
                                bool hasNtUser = Directory.Exists(expandedPath) && File.Exists(Path.Combine(expandedPath, "NTUSER.DAT"));

                                seenPaths.Add(expandedPath);

                                string statusText = isCurrent
                                    ? "현재 세션 (보호됨)"
                                    : isSysProtected
                                        ? "시스템 보호"
                                        : isForeignLoaded
                                            ? $"이전 사용자 ({sessionStateLabel} · 해제 후 제거 권장)"
                                            : "이전 사용자 감지됨";

                                results.Add(new DetectedUserProfile
                                {
                                    Sid = sid,
                                    Username = resolvedUsername,
                                    ProfilePath = expandedPath,
                                    AccountType = DetermineAccountType(sid, resolvedUsername),
                                    LastUsedTimeText = lastLoadTime?.ToString("yyyy-MM-dd HH:mm") ?? "기록 없음",
                                    IsCurrentSession = isCurrent,
                                    IsSystemProtected = isSysProtected,
                                    IsOrphanedDirectory = false,
                                    HasNtUserDat = hasNtUser,
                                    AppDataSubdirCount = appDataCount,
                                    ActiveWindowsSessionId = sessionId,
                                    IsDisconnectedSessionLoaded = isForeignLoaded,
                                    SessionStateLabel = sessionStateLabel,
                                    ProtectionReason = isCurrent
                                        ? "현재 로그인된 실행 계정 (OS 보호됨)"
                                        : (isSysProtected ? "Windows 시스템 필수 프로필 (보호됨)" : string.Empty),
                                    EstimatedBytes = sizeBytes,
                                    IsSelected = false,
                                    StatusText = statusText
                                });
                            }
                            catch { }
                        }
                    }
                }
                catch { }

                // 레지스트리에서 누락된 고립 C:\Users\<User> 디렉터리 추가 탐지
                try
                {
                    string sysDriveRoot = Path.GetPathRoot(Environment.GetFolderPath(Environment.SpecialFolder.Windows)) ?? @"C:\";
                    string usersDir = Path.Combine(sysDriveRoot, "Users");
                    if (Directory.Exists(usersDir))
                    {
                        foreach (string dir in Directory.GetDirectories(usersDir))
                        {
                            string cleanDir = dir.TrimEnd('\\');
                            if (seenPaths.Contains(cleanDir)) continue;

                            string folderName = Path.GetFileName(cleanDir);
                            if (ProtectedSystemFolderNames.Contains(folderName)) continue;

                            var di = new DirectoryInfo(cleanDir);
                            if ((di.Attributes & FileAttributes.ReparsePoint) != 0) continue;

                            bool isSysProtected = IsPathProtected(cleanDir);
                            bool isCurrent = folderName.Equals(currentUsername, StringComparison.OrdinalIgnoreCase);
                            long sizeBytes = await RobocopyScannerService.GetFolderSizeFastAsync(cleanDir).ConfigureAwait(false);
                            int appDataCount = CountAppDataSubdirs(cleanDir);
                            bool hasNtUser = File.Exists(Path.Combine(cleanDir, "NTUSER.DAT"));

                            results.Add(new DetectedUserProfile
                            {
                                Sid = "ORPHANED-FOLDER",
                                Username = folderName,
                                ProfilePath = cleanDir,
                                AccountType = "고립 프로필 폴더",
                                LastUsedTimeText = di.LastWriteTime.ToString("yyyy-MM-dd HH:mm"),
                                IsCurrentSession = isCurrent,
                                IsSystemProtected = isSysProtected,
                                IsOrphanedDirectory = true,
                                HasNtUserDat = hasNtUser,
                                AppDataSubdirCount = appDataCount,
                                ProtectionReason = isSysProtected ? "보호 경로 포함 (제외됨)" : string.Empty,
                                EstimatedBytes = sizeBytes,
                                IsSelected = false,
                                StatusText = isSysProtected ? "경로 보호" : "고립 사용자 폴더 감지됨"
                            });
                        }
                    }
                }
                catch { }

                return results
                    .OrderByDescending(p => !p.IsSystemProtected && !p.IsCurrentSession)
                    .ThenBy(p => p.IsSystemProtected)
                    .ThenByDescending(p => p.EstimatedBytes)
                    .ToList();
            }).ConfigureAwait(false);
        }

        /// <summary>
        /// 모든 사용자 프로필 및 다중 브라우저 프로필을 아우르는 앱 데이터/로그인 세션/자격증명 전수 스캔
        /// </summary>
        public static async Task<List<DetectedSessionArtifact>> ScanSessionArtifactsAsync(
            IEnumerable<DetectedUserProfile> profiles,
            Action<string>? logger = null)
        {
            return await Task.Run(async () =>
            {
                var artifacts = new List<DetectedSessionArtifact>();
                var scanProfileRoots = profiles
                    .Where(p => !p.IsSystemProtected && Directory.Exists(p.ProfilePath))
                    .Select(p => p.ProfilePath)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                string currentUserProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile).TrimEnd('\\');
                if (!string.IsNullOrEmpty(currentUserProfile) &&
                    Directory.Exists(currentUserProfile) &&
                    !scanProfileRoots.Contains(currentUserProfile, StringComparer.OrdinalIgnoreCase))
                {
                    scanProfileRoots.Insert(0, currentUserProfile);
                }

                logger?.Invoke($"[Handover Scan] {scanProfileRoots.Count}개 사용자 프로필 및 다중 브라우저/앱 세션 정밀 검사 중...");

                var credNames = GetAllWindowsCredentialNames();

                // 1. 웹 브라우저 다중 프로필 (Chrome, Edge, Naver Whale, Brave, Firefox)
                artifacts.Add(await ScanChromiumMultiProfileAsync(
                    id: "browser-chrome",
                    title: "Google Chrome 전 프로필 (계정 동기화 · 쿠키 · 저장 암호)",
                    browserRelPath: Path.Combine("AppData", "Local", "Google", "Chrome", "User Data"),
                    processNames: new[] { "chrome", "GoogleUpdate", "GoogleCrashHandler", "GoogleCrashHandler64", "elevation_service", "software_reporter_tool", "updater", "crashpad_handler" },
                    userRoots: scanProfileRoots,
                    roamingRelPath: Path.Combine("AppData", "Roaming", "Google", "Chrome"),
                    regDeleteCommands: new[]
                    {
                        @"reg delete ""HKCU\Software\Google\Chrome\PreferenceMACs"" /f",
                        @"reg delete ""HKCU\Software\Google\Chrome\BLBeacon"" /f"
                    }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanChromiumMultiProfileAsync(
                    id: "browser-edge",
                    title: "Microsoft Edge 전 프로필 (MS 계정 · 쿠키 · 암호 · 세션)",
                    browserRelPath: Path.Combine("AppData", "Local", "Microsoft", "Edge", "User Data"),
                    processNames: new[] { "msedge", "msedgewebview2", "MicrosoftEdgeUpdate", "elevation_service", "browser_broker", "crashpad_handler" },
                    userRoots: scanProfileRoots,
                    roamingRelPath: Path.Combine("AppData", "Roaming", "Microsoft", "Edge"),
                    regDeleteCommands: new[]
                    {
                        @"reg delete ""HKCU\Software\Microsoft\Edge\PreferenceMACs"" /f",
                        @"reg delete ""HKCU\Software\Microsoft\Edge\BLBeacon"" /f"
                    }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanChromiumMultiProfileAsync(
                    id: "browser-whale",
                    title: "Naver Whale 전 프로필 (네이버 로그인 · 쿠키 · 인증 데이터)",
                    browserRelPath: Path.Combine("AppData", "Local", "Naver", "Naver Whale", "User Data"),
                    processNames: new[] { "whale", "whale_updater", "crashpad_handler" },
                    userRoots: scanProfileRoots,
                    roamingRelPath: Path.Combine("AppData", "Roaming", "Naver", "Naver Whale"),
                    regDeleteCommands: new[]
                    {
                        @"reg delete ""HKCU\Software\Naver\Naver Whale\PreferenceMACs"" /f"
                    }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanChromiumMultiProfileAsync(
                    id: "browser-brave",
                    title: "Brave 브라우저 전 프로필 (세션 · 쿠키 · Web Data)",
                    browserRelPath: Path.Combine("AppData", "Local", "BraveSoftware", "Brave-Browser", "User Data"),
                    processNames: new[] { "brave", "BraveUpdate", "BraveCrashHandler", "BraveCrashHandler64", "elevation_service", "crashpad_handler" },
                    userRoots: scanProfileRoots,
                    roamingRelPath: Path.Combine("AppData", "Roaming", "BraveSoftware", "Brave-Browser"),
                    regDeleteCommands: new[]
                    {
                        @"reg delete ""HKCU\Software\BraveSoftware\Brave-Browser\PreferenceMACs"" /f"
                    }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "browser-firefox",
                    title: "Mozilla Firefox 전 프로필 (logins.json · cookies.sqlite · profiles.ini)",
                    category: HandoverDomainCategory.BrowserSession,
                    categoryLabel: "브라우저 세션",
                    description: "모든 사용자 계정의 Firefox Profiles(Roaming/Local), profiles.ini 및 저장된 비밀번호(logins.json/key4.db)·쿠키를 완전 초기화합니다.",
                    processNames: new[] { "firefox", "crashhelper", "maintenanceservice" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Roaming", "Mozilla", "Firefox", "Profiles"),
                        Path.Combine("AppData", "Roaming", "Mozilla", "Firefox", "profiles.ini"),
                        Path.Combine("AppData", "Roaming", "Mozilla", "Firefox", "installs.ini"),
                        Path.Combine("AppData", "Local", "Mozilla", "Firefox", "Profiles")
                    }
                ).ConfigureAwait(false));

                // 2. OS / 오피스 / 메신저 / 클라우드 / 크리에이티브 / 개발자 앱 데이터 및 로그인 세션
                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-microsoft-office",
                    title: "Microsoft 계정 · WAM TokenBroker · New Outlook · WebView2 인증",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "OS & 오피스",
                    description: "IdentityCache, OneAuth, TokenBroker, New Outlook(Olk), EdgeWebView, Windows Web Vault 및 Office/MicrosoftAccount 자격 증명을 일괄 제거합니다.",
                    processNames: new[] { "Teams", "ms-teams", "ONENOTE", "OUTLOOK", "olk", "WINWORD", "EXCEL", "msedgewebview2" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Local", "Microsoft", "IdentityCache"),
                        Path.Combine("AppData", "Local", "Microsoft", "OneAuth"),
                        Path.Combine("AppData", "Local", "Microsoft", "TokenBroker"),
                        Path.Combine("AppData", "Local", "Microsoft", "Olk"),
                        Path.Combine("AppData", "Local", "Microsoft", "EdgeWebView"),
                        Path.Combine("AppData", "Local", "Microsoft", "Vault"),
                        Path.Combine("AppData", "Local", "Microsoft", "Windows", "WebCache"),
                        Path.Combine("AppData", "Local", "Microsoft", "Windows", "INetCookies")
                    },
                    credKeywords: new[] { "microsoft", "windowslive", "sso_pop_", "office", "onedrive", "teams", "outlook" },
                    credNames: credNames,
                    regDeleteCommands: new[] { @"reg delete ""HKCU\Software\Microsoft\Office\16.0\Common\Identity"" /f" }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-messengers",
                    title: "메신저 자동 로그인 (카카오톡 · Discord · Telegram · Slack · Zoom)",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "메신저 & 협업",
                    description: "카카오톡 users 프로필, Discord LevelDB 토큰, Telegram tdata, Slack/Zoom 로컬 세션을 모든 사용자에서 제거합니다.",
                    processNames: new[] { "KakaoTalk", "Discord", "Telegram", "slack", "Zoom" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Local", "Kakao", "KakaoTalk", "users"),
                        Path.Combine("AppData", "Roaming", "Kakao", "KakaoTalk"),
                        Path.Combine("AppData", "Roaming", "discord", "Local Storage", "leveldb"),
                        Path.Combine("AppData", "Roaming", "discord", "Session Storage"),
                        Path.Combine("AppData", "Roaming", "Telegram Desktop", "tdata"),
                        Path.Combine("AppData", "Roaming", "Slack", "Local Storage"),
                        Path.Combine("AppData", "Roaming", "Zoom", "data")
                    },
                    regDeleteCommands: new[]
                    {
                        @"reg delete ""HKCU\Software\Kakao\KakaoTalk"" /v ""AutoLogin"" /f",
                        @"reg delete ""HKCU\Software\Kakao\KakaoTalk"" /v ""SavePassword"" /f"
                    }
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-creative-cad",
                    title: "Adobe Creative Cloud & Autodesk (AutoCAD) 로그인 세션",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "디자인 & CAD",
                    description: "Adobe OOBE 인증 캐시와 Autodesk LoginState.xml 및 AdskIdentityManager 세션을 로그아웃 상태로 초기화합니다.",
                    processNames: new[] { "Creative Cloud", "Adobe Desktop Service", "Photoshop", "Acrobat", "acad", "AdskIdentityManager" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Local", "Adobe", "OOBE"),
                        Path.Combine("AppData", "Roaming", "Adobe", "OOBE"),
                        Path.Combine("AppData", "Local", "Autodesk", "Web Services", "LoginState.xml"),
                        Path.Combine("AppData", "Roaming", "Autodesk", "AdskIdentityManager")
                    },
                    credKeywords: new[] { "adobe", "autodesk", "adsk" },
                    credNames: credNames
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-clouddrive-dev",
                    title: "클라우드 드라이브 & 개발자 키 (OneDrive/GoogleDrive/.ssh/.kube/.npmrc/.terraform.d/Git)",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "클라우드 & 개발",
                    description: "OneDrive/Google Drive/Dropbox/Notion 세션 및 Git/SSH/AWS/GCloud/Azure/Kubernetes/Terraform/npm/PyPI 자격 증명 토큰을 제거합니다.",
                    processNames: new[] { "GoogleDriveFS", "OneDrive", "Dropbox", "Notion", "GitHubDesktop" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Local", "Google", "DriveFS"),
                        Path.Combine("AppData", "Local", "Microsoft", "OneDrive", "settings"),
                        Path.Combine("AppData", "Local", "Dropbox"),
                        Path.Combine("AppData", "Roaming", "Notion", "Local Storage"),
                        Path.Combine("AppData", "Roaming", "Notion", "Session Storage"),
                        Path.Combine("AppData", "Roaming", "Notion", "Partitions"),
                        Path.Combine("AppData", "Roaming", "Notion", "Network", "Cookies"),
                        Path.Combine("AppData", "Roaming", "Notion", "Cookies"),
                        Path.Combine("AppData", "Roaming", "GitHub Desktop"),
                        ".ssh",
                        ".aws",
                        ".kube",
                        ".azure",
                        ".terraform.d",
                        ".npmrc",
                        ".pypirc",
                        ".git-credentials",
                        ".gitconfig",
                        Path.Combine("AppData", "Roaming", "gcloud")
                    },
                    credKeywords: new[] { "git", "github", "gitlab", "bitbucket", "azure", "aws", "npm", "nuget", "kubernetes", "terraform" },
                    credNames: credNames
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-certs-gaming",
                    title: "금융/공공 인증서(NPKI/GPKI) & 게임 플랫폼 (Steam/Riot/Epic)",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "인증서 & 게임",
                    description: "공동인증서(NPKI/GPKI)와 Steam/Riot/Epic Games 자동 로그인 토큰을 소거합니다.",
                    processNames: new[] { "steam", "RiotClientServices", "EpicGamesLauncher", "LeagueClient" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "LocalLow", "NPKI"),
                        Path.Combine("AppData", "LocalLow", "GPKI"),
                        Path.Combine("AppData", "Local", "Riot Games", "Riot Client", "Data"),
                        Path.Combine("AppData", "Local", "EpicGamesLauncher", "Saved", "Config")
                    },
                    extraAbsolutePaths: GetDynamicCertAndSteamAbsolutePaths()
                ).ConfigureAwait(false));

                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-ai-dev-workstation",
                    title: "AI · 개발 도구 세션 (Cursor · VS Code · Windsurf · Claude · Codex/Gemini · JetBrains · Docker)",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "AI & 개발 도구",
                    description: "Cursor/VS Code/Windsurf, Claude/Codex/Gemini/OpenAI, JetBrains, GitHub CLI, Docker, Ollama, Postman, Figma 로그인 토큰을 소거합니다.",
                    processNames: new[] { "Cursor", "Code", "Windsurf", "Claude", "ChatGPT", "Docker Desktop", "Postman", "Figma", "idea64", "rider64", "pycharm64" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Roaming", "Cursor", "User", "globalStorage"),
                        Path.Combine("AppData", "Roaming", "Code", "User", "globalStorage"),
                        Path.Combine("AppData", "Roaming", "Windsurf", "User", "globalStorage"),
                        Path.Combine("AppData", "Roaming", "Claude"),
                        ".claude",
                        ".codex",
                        ".gemini",
                        Path.Combine("AppData", "Roaming", "OpenAI"),
                        Path.Combine("AppData", "Local", "OpenAI"),
                        Path.Combine("AppData", "Roaming", "JetBrains"),
                        Path.Combine("AppData", "Roaming", "GitHub CLI"),
                        ".docker",
                        ".ollama",
                        Path.Combine("AppData", "Roaming", "Postman"),
                        Path.Combine("AppData", "Roaming", "Figma")
                    },
                    credKeywords: new[] { "vscode", "cursor", "windsurf", "github", "docker", "figma", "postman", "claude", "anthropic", "openai", "codex", "gemini", "jetbrains" },
                    credNames: credNames
                ).ConfigureAwait(false));

                // 2-1. 원격 접속 도구 세션 & 키 (PuTTY, WinSCP, AnyDesk, TeamViewer, RustDesk, Tailscale, mRemoteNG)
                artifacts.Add(await ScanRemoteAccessToolsAsync(scanProfileRoots, credNames).ConfigureAwait(false));

                // 2-2. 비밀번호 금고 · VPN 클라이언트 · 보안 토큰 (Bitwarden, 1Password, KeePass, OpenVPN, WireGuard, WARP)
                artifacts.Add(await ScanSimpleAppPathsAsync(
                    id: "app-vaults-vpn",
                    title: "비밀번호 금고 · VPN 클라이언트 (Bitwarden · 1Password · KeePass · OpenVPN · WireGuard · WARP)",
                    category: HandoverDomainCategory.AppSession,
                    categoryLabel: "보안 금고 & VPN",
                    description: "비밀번호 관리자 로컬 금고 캐시와 사내·개인 VPN 설정 파일(OpenVPN, WireGuard, Cloudflare WARP)을 초기화합니다.",
                    processNames: new[] { "Bitwarden", "1Password", "KeePassXC", "KeePass", "openvpn-gui", "wireguard", "Cloudflare WARP" },
                    userRoots: scanProfileRoots,
                    relativePaths: new[]
                    {
                        Path.Combine("AppData", "Roaming", "Bitwarden"),
                        Path.Combine("AppData", "Local", "1Password"),
                        Path.Combine("AppData", "Roaming", "KeePass"),
                        Path.Combine("AppData", "Roaming", "KeePassXC"),
                        Path.Combine("OpenVPN", "config"),
                        Path.Combine("AppData", "Local", "WireGuard"),
                        Path.Combine("AppData", "Local", "Cloudflare")
                    },
                    credKeywords: new[] { "bitwarden", "1password", "keepass", "openvpn", "wireguard", "nordvpn", "protonvpn", "cloudflare" },
                    credNames: credNames
                ).ConfigureAwait(false));

                // 3. Windows OS 자격 증명, RDP/SMB 공유 (점프리스트 분리됨)
                artifacts.Add(await ScanSystemCredentialAndHistoryAsync(scanProfileRoots, credNames).ConfigureAwait(false));

                // 3-00. 최근 실행 파일(Quick Access) · Jump Lists · RunMRU (공용/교육장 전용 분리)
                artifacts.Add(await ScanJumpListsAndRunMruAsync(scanProfileRoots).ConfigureAwait(false));

                // 3-0. 저장된 Wi-Fi(WLAN) 프로파일 · 네트워크 공유 인증 · .rdp/.pbk 연결 파일
                artifacts.Add(await ScanNetworkAndWifiProfilesAsync(scanProfileRoots).ConfigureAwait(false));

                // 3-1. OS 환경 · 작업표시줄 · 시작메뉴 레이아웃 · 자동실행 · 활동기록 · 알림 초기화
                artifacts.Add(await ScanOsEnvironmentAndAutostartAsync(scanProfileRoots).ConfigureAwait(false));

                // 3-1b. Windows 썸네일 캐시 · PowerShell 명령 기록(PSReadLine) · 캡처 임시파일 · 크래시 덤프
                artifacts.Add(await ScanOsPrivacyAndThumbnailTracesAsync(scanProfileRoots).ConfigureAwait(false));

                // 3-2. 바탕화면·시작메뉴·작업표시줄 고립 바로가기 및 브라우저 PWA 웹앱 아이콘 (.lnk / .url)
                artifacts.Add(await ScanLeftoverShortcutsAsync(scanProfileRoots).ConfigureAwait(false));

                // 4. 현재 사용자 개인 폴더 (바탕화면, 문서, 다운로드, 사진, 동영상) - FullMachineReset 시 선택
                artifacts.Add(await ScanPersonalFoldersAsync(currentUserProfile).ConfigureAwait(false));

                // 5. 사용자 지정 보존 예외(Whitelist) 정책 평가
                var exclusions = HandoverPolicyService.LoadExclusions();
                if (exclusions.Count > 0)
                {
                    foreach (var art in artifacts)
                    {
                        if (HandoverPolicyService.IsArtifactExcluded(art, exclusions, out string reason))
                        {
                            art.IsExcludedByWhitelist = true;
                            art.ExclusionReason = reason;
                            art.IsSelected = false;
                            art.StatusText = reason;
                        }
                        else if (art.MatchedPaths.Count > 0)
                        {
                            int beforeCount = art.MatchedPaths.Count;
                            art.MatchedPaths = art.MatchedPaths
                                .Where(p => !HandoverPolicyService.IsPathExcluded(p, exclusions, out _))
                                .ToList();

                            if (art.MatchedPaths.Count < beforeCount)
                            {
                                long recalcBytes = 0;
                                foreach (var remPath in art.MatchedPaths)
                                {
                                    try
                                    {
                                        if (File.Exists(remPath))
                                        {
                                            recalcBytes += new FileInfo(remPath).Length;
                                        }
                                        else if (Directory.Exists(remPath) && !IsReparsePointPath(remPath))
                                        {
                                            recalcBytes += await RobocopyScannerService.GetFolderSizeFastAsync(remPath).ConfigureAwait(false);
                                        }
                                    }
                                    catch { }
                                }
                                art.EstimatedBytes = recalcBytes;
                                if (art.MatchedPaths.Count == 0 && art.CredentialKeywords.Count == 0 && art.RegistryDeleteCommands.Count == 0)
                                {
                                    art.DetectedCount = 0;
                                    art.IsExcludedByWhitelist = true;
                                    art.ExclusionReason = "포함 경로 전체가 보존 예외로 설정됨";
                                    art.IsSelected = false;
                                    art.StatusText = art.ExclusionReason;
                                }
                                else
                                {
                                    int nonPathMatches = Math.Max(0, art.DetectedCount - beforeCount);
                                    art.DetectedCount = art.MatchedPaths.Count + nonPathMatches;
                                    art.StatusText = $"경로 {art.MatchedPaths.Count}건 (일부 보존 예외 제외됨)";
                                }
                            }
                        }
                    }
                }

                return artifacts;
            }).ConfigureAwait(false);
        }

        private static async Task<DetectedSessionArtifact> ScanChromiumMultiProfileAsync(
            string id,
            string title,
            string browserRelPath,
            string[] processNames,
            List<string> userRoots,
            string? roamingRelPath = null,
            string[]? regDeleteCommands = null)
        {
            var matchedPaths = new List<string>();
            int profileFoldersCount = 0;
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                string userDataDir = Path.Combine(root, browserRelPath);
                if (Directory.Exists(userDataDir))
                {
                    try
                    {
                        var candidateProfiles = new List<string>();
                        void TryAddCandidate(string dirPath)
                        {
                            if (Directory.Exists(dirPath) && !IsReparsePointPath(dirPath) && !IsPathProtected(dirPath))
                            {
                                candidateProfiles.Add(dirPath);
                            }
                        }

                        TryAddCandidate(Path.Combine(userDataDir, "Default"));
                        TryAddCandidate(Path.Combine(userDataDir, "Guest Profile"));
                        TryAddCandidate(Path.Combine(userDataDir, "System Profile"));

                        foreach (var sub in Directory.GetDirectories(userDataDir, "Profile *"))
                        {
                            TryAddCandidate(sub);
                        }
                        foreach (var sub in Directory.GetDirectories(userDataDir, "Person *"))
                        {
                            TryAddCandidate(sub);
                        }

                        foreach (var profDir in candidateProfiles.Distinct(StringComparer.OrdinalIgnoreCase))
                        {
                            string[] profileMarkers =
                            {
                                Path.Combine(profDir, "Preferences"),
                                Path.Combine(profDir, "Secure Preferences"),
                                Path.Combine(profDir, "Network", "Cookies"),
                                Path.Combine(profDir, "Cookies"),
                                Path.Combine(profDir, "Login Data"),
                                Path.Combine(profDir, "Login Data For Account"),
                                Path.Combine(profDir, "Web Data"),
                                Path.Combine(profDir, "History"),
                                Path.Combine(profDir, "Bookmarks"),
                                Path.Combine(profDir, "Accounts"),
                                Path.Combine(profDir, "Sessions"),
                                Path.Combine(profDir, "Session Storage"),
                                Path.Combine(profDir, "Local Storage"),
                                Path.Combine(profDir, "Sync Data"),
                                Path.Combine(profDir, "Extensions"),
                                Path.Combine(profDir, "Web Applications")
                            };

                            bool hasAnyProfileData = profileMarkers.Any(p => File.Exists(p) || Directory.Exists(p));
                            if (!hasAnyProfileData)
                            {
                                try { hasAnyProfileData = Directory.EnumerateFileSystemEntries(profDir).Any(); } catch { }
                            }

                            if (hasAnyProfileData)
                            {
                                // 프로필 디렉터리 자체를 포함시켜 프로필 카드·설정·확장프로그램까지 완전 소거
                                matchedPaths.Add(profDir);
                                totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(profDir).ConfigureAwait(false);
                                profileFoldersCount++;
                            }
                        }

                        // User Data 루트의 Local State(계정/프로필 매핑 인덱스), First Run, Snapshots, Web Applications 포함
                        string[] userDataMetaFiles = { "Local State", "First Run", "Variations", "Last Version" };
                        foreach (var mf in userDataMetaFiles)
                        {
                            string fp = Path.Combine(userDataDir, mf);
                            if (File.Exists(fp) && !IsReparsePointPath(fp) && !IsPathProtected(fp))
                            {
                                matchedPaths.Add(fp);
                                try { totalBytes += new FileInfo(fp).Length; } catch { }
                            }
                        }

                        string[] userDataMetaDirs = { "Snapshots", "Web Applications", "Avatars", "AccountCapabilities" };
                        foreach (var md in userDataMetaDirs)
                        {
                            string dp = Path.Combine(userDataDir, md);
                            if (Directory.Exists(dp) && !IsReparsePointPath(dp) && !IsPathProtected(dp))
                            {
                                matchedPaths.Add(dp);
                                totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(dp).ConfigureAwait(false);
                            }
                        }
                    }
                    catch { }
                }

                if (!string.IsNullOrWhiteSpace(roamingRelPath))
                {
                    string roamingDir = Path.Combine(root, roamingRelPath);
                    if (Directory.Exists(roamingDir) && !IsReparsePointPath(roamingDir) && !IsPathProtected(roamingDir))
                    {
                        matchedPaths.Add(roamingDir);
                        totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(roamingDir).ConfigureAwait(false);
                    }
                }
            }

            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            int detected = profileFoldersCount > 0 ? profileFoldersCount : matchedPaths.Count;

            return new DetectedSessionArtifact
            {
                ArtifactId = id,
                Title = title,
                DomainCategory = HandoverDomainCategory.BrowserSession,
                CategoryLabel = "브라우저 다중 프로필",
                UserScope = $"전체 사용자 ({userRoots.Count}개 프로필 스캔)",
                TargetPathsSummary = $@"%USERPROFILE%\{browserRelPath}\[Default / Profile * / Guest / Local State]",
                Description = "모든 Windows 사용자 계정의 Chromium 프로필 폴더(Default, Profile *, Guest, Person *), Local State 계정 인덱스 및 쿠키·비밀번호·확장·웹앱 데이터를 완전 초기화합니다.",
                AssociatedProcessNames = processNames,
                MatchedPaths = matchedPaths,
                RegistryDeleteCommands = regDeleteCommands?.ToList() ?? new List<string>(),
                DetectedCount = detected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = matchedPaths.Count > 0
                    ? (profileFoldersCount > 0 ? $"{profileFoldersCount}개 프로필 + Local State 감지" : $"브라우저 설정 데이터 {matchedPaths.Count}건 감지")
                    : "발견된 프로필 없음"
            };
        }

        private static async Task<DetectedSessionArtifact> ScanLeftoverShortcutsAsync(List<string> userRoots)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            try
            {
                var found = await FindLeftoverShortcutPathsAsync(
                    userRoots,
                    browserFilterTokens: null,
                    deletedProfileRoots: null,
                    includeGlobalPwaAndUrlSweep: true).ConfigureAwait(false);
                foreach (var p in found)
                {
                    if (!IsPathProtected(p))
                    {
                        matchedPaths.Add(p);
                        try
                        {
                            if (File.Exists(p)) totalBytes += new FileInfo(p).Length;
                            else if (Directory.Exists(p)) totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(p).ConfigureAwait(false);
                        }
                        catch { }
                    }
                }
            }
            catch { }

            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();

            return new DetectedSessionArtifact
            {
                ArtifactId = "os-shortcuts-cleanup",
                Title = "남은 바로가기 · 브라우저 PWA 웹앱 · 고립 링크 (.lnk / .url)",
                DomainCategory = HandoverDomainCategory.CredentialAndNetwork,
                CategoryLabel = "바로가기 & 링크",
                UserScope = "바탕화면 · 공용 바탕화면 · 시작 메뉴 · 작업 표시줄",
                TargetPathsSummary = @"Desktop, Public\Desktop, Start Menu\{Programs, Chrome/Edge/Whale/Brave Apps, Startup}, TaskBar Pins",
                Description = "제거된 사용자 계정·브라우저 프로필·웹앱(PWA)을 가리키며 바탕화면·시작 메뉴·작업 표시줄에 남아 있는 고립 바로가기(.lnk)와 인터넷 단축 아이콘(.url)을 일괄 정리합니다.",
                AssociatedProcessNames = Array.Empty<string>(),
                MatchedPaths = matchedPaths,
                DetectedCount = matchedPaths.Count,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = matchedPaths.Count > 0
                    ? $"잔여 바로가기/PWA 링크 {matchedPaths.Count}건 감지"
                    : "남아 있는 고립 바로가기 없음"
            };
        }

        private static async Task<List<string>> FindLeftoverShortcutPathsAsync(
            IEnumerable<string> userRoots,
            IEnumerable<string>? browserFilterTokens,
            IEnumerable<string>? deletedProfileRoots,
            bool includeGlobalPwaAndUrlSweep = false)
        {
            var results = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var candidateLnkFiles = new List<string>();
            var browserAppFolderNames = new[] { "Chrome Apps", "Edge Apps", "Brave Apps", "Whale Apps" };

            var deletedRootsSet = (deletedProfileRoots ?? Array.Empty<string>())
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r => Path.GetFullPath(r).TrimEnd('\\'))
                .ToList();

            bool IsUnderDeletedRoot(string candidatePath)
            {
                if (deletedRootsSet.Count == 0) return false;
                string norm = Path.GetFullPath(candidatePath).TrimEnd('\\');
                return deletedRootsSet.Any(dr =>
                    norm.Equals(dr, StringComparison.OrdinalIgnoreCase) ||
                    norm.StartsWith(dr + "\\", StringComparison.OrdinalIgnoreCase));
            }

            var searchRoots = new List<string>();
            foreach (var root in userRoots.Where(r => !string.IsNullOrWhiteSpace(r) && Directory.Exists(r)))
            {
                searchRoots.Add(Path.Combine(root, "Desktop"));
                searchRoots.Add(Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs"));
                searchRoots.Add(Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup"));
                searchRoots.Add(Path.Combine(root, "AppData", "Roaming", "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar"));
                searchRoots.Add(Path.Combine(root, "AppData", "Roaming", "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "ImplicitAppShortcuts"));
            }

            string publicDesktop = Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
            if (!string.IsNullOrWhiteSpace(publicDesktop) && Directory.Exists(publicDesktop)) searchRoots.Add(publicDesktop);
            string commonPrograms = Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms);
            if (!string.IsNullOrWhiteSpace(commonPrograms) && Directory.Exists(commonPrograms)) searchRoots.Add(commonPrograms);

            bool IsSelfWinPurifyPath(string filePath)
            {
                string name = Path.GetFileNameWithoutExtension(filePath);
                return name.Contains("WinPurify", StringComparison.OrdinalIgnoreCase);
            }

            var browserFilterSet = browserFilterTokens?.Where(t => !string.IsNullOrWhiteSpace(t)).ToList();
            bool hasBrowserFilter = browserFilterSet != null && browserFilterSet.Count > 0;

            foreach (var dir in searchRoots.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                if (!Directory.Exists(dir) || IsReparsePointPath(dir)) continue;

                // 1) Start Menu Chrome Apps / Edge Apps / Brave Apps / Whale Apps 폴더 자체 수집
                if (dir.EndsWith("Programs", StringComparison.OrdinalIgnoreCase) && (includeGlobalPwaAndUrlSweep || hasBrowserFilter || IsUnderDeletedRoot(dir)))
                {
                    foreach (var pwaFolder in browserAppFolderNames)
                    {
                        if (hasBrowserFilter && !includeGlobalPwaAndUrlSweep)
                        {
                            string tokenMatch = pwaFolder.Split(' ')[0];
                            if (!browserFilterSet!.Any(t => tokenMatch.Contains(t, StringComparison.OrdinalIgnoreCase) || t.Contains(tokenMatch, StringComparison.OrdinalIgnoreCase)))
                                continue;
                        }
                        string pwaPath = Path.Combine(dir, pwaFolder);
                        if (Directory.Exists(pwaPath) && !IsReparsePointPath(pwaPath) && !IsPathProtected(pwaPath))
                        {
                            results.Add(pwaPath);
                        }
                    }
                }

                // 2) 하위 2단계까지 .lnk / .url 수집
                try
                {
                    var stack = new Stack<(string Dir, int Depth)>();
                    stack.Push((dir, 0));
                    while (stack.Count > 0)
                    {
                        var (curDir, depth) = stack.Pop();
                        try
                        {
                            foreach (var f in Directory.GetFiles(curDir))
                            {
                                if (IsSelfWinPurifyPath(f) || IsPathProtected(f)) continue;
                                string ext = Path.GetExtension(f).ToLowerInvariant();
                                if (ext == ".url")
                                {
                                    if (includeGlobalPwaAndUrlSweep || IsUnderDeletedRoot(f))
                                    {
                                        results.Add(f);
                                    }
                                }
                                else if (ext == ".lnk")
                                {
                                    candidateLnkFiles.Add(f);
                                }
                            }
                            if (depth < 2)
                            {
                                foreach (var sub in Directory.GetDirectories(curDir))
                                {
                                    if (!IsReparsePointPath(sub))
                                    {
                                        stack.Push((sub, depth + 1));
                                    }
                                }
                            }
                        }
                        catch { }
                    }
                }
                catch { }
            }

            // 3) PowerShell WScript.Shell 일괄 검사 (broken target, --profile-directory, --app-id, 삭제된 사용자 경로, IconLocation)
            if (candidateLnkFiles.Count > 0)
            {
                string filterJoined = hasBrowserFilter ? string.Join("|", browserFilterSet!) : "";
                string deletedRootsJoined = deletedRootsSet.Count > 0 ? string.Join("|", deletedRootsSet) : "";
                string tempListFile = Path.Combine(Path.GetTempPath(), $"wpp_lnk_{Guid.NewGuid():N}.txt");
                try
                {
                    await File.WriteAllLinesAsync(tempListFile, candidateLnkFiles.Distinct(StringComparer.OrdinalIgnoreCase)).ConfigureAwait(false);

                    string psScript = @"
$ErrorActionPreference = 'SilentlyContinue'
$listPath = $env:WPP_LNK_LIST
$filterCsv = $env:WPP_BROWSER_TOKENS
$delRootsCsv = $env:WPP_DELETED_ROOTS
$globalSweep = ($env:WPP_GLOBAL_SWEEP -eq '1')
$sysDrive = if ($env:SystemDrive) { $env:SystemDrive } else { 'C:' }
$usersPrefix = $sysDrive + '\Users\'
$tokens = @()
if (-not [string]::IsNullOrWhiteSpace($filterCsv)) { $tokens = $filterCsv.Split('|') | Where-Object { $_ } }
$delRoots = @()
if (-not [string]::IsNullOrWhiteSpace($delRootsCsv)) { $delRoots = $delRootsCsv.Split('|') | Where-Object { $_ } }
$sysHosts = @('cmd.exe','powershell.exe','pwsh.exe','explorer.exe','rundll32.exe','control.exe','mmc.exe','msiexec.exe','conhost.exe','wt.exe')
$ws = New-Object -ComObject WScript.Shell
foreach ($lnk in (Get-Content -LiteralPath $listPath -Encoding UTF8)) {
  if ([string]::IsNullOrWhiteSpace($lnk) -or -not (Test-Path -LiteralPath $lnk)) { continue }
  try {
    $sc = $ws.CreateShortcut($lnk)
    $tgt = [string]$sc.TargetPath
    $scArgs = [string]$sc.Arguments
    $wd = [string]$sc.WorkingDirectory
    $icon = [string]$sc.IconLocation
    $combined = ($tgt + ' ' + $scArgs).ToLowerInvariant()
    if ($combined -like '*winpurify*') { continue }
    $isBrowserProfileArg = ($scArgs -match '(?i)--(?:profile-directory|app-id|app|user-data-dir)(?:=|\s+)')
    if ($isBrowserProfileArg) {
      if ($tokens.Count -gt 0) {
        $matchesTok = $false
        foreach ($t in $tokens) { if ($combined.Contains($t.ToLowerInvariant())) { $matchesTok = $true; break } }
        if ($matchesTok) { [Console]::Out.WriteLine($lnk); continue }
      } elseif ($globalSweep) {
        [Console]::Out.WriteLine($lnk); continue
      }
    }
    $pointsDeleted = $false
    foreach ($dr in $delRoots) {
      if ($tgt.StartsWith($dr, [System.StringComparison]::OrdinalIgnoreCase) -or
          $wd.StartsWith($dr, [System.StringComparison]::OrdinalIgnoreCase) -or
          $icon.StartsWith($dr, [System.StringComparison]::OrdinalIgnoreCase) -or
          $scArgs.IndexOf($dr, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
        $pointsDeleted = $true; break
      }
    }
    if ($pointsDeleted) { [Console]::Out.WriteLine($lnk); continue }
    if (-not [string]::IsNullOrWhiteSpace($tgt) -and ($tgt -match '^[A-Za-z]:\\')) {
      $exeName = [System.IO.Path]::GetFileName($tgt).ToLowerInvariant()
      if ($tgt.StartsWith($usersPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and -not (Test-Path -LiteralPath $tgt)) {
        [Console]::Out.WriteLine($lnk); continue
      }
      if (-not ($sysHosts -contains $exeName) -and -not (Test-Path -LiteralPath $tgt)) {
        [Console]::Out.WriteLine($lnk); continue
      }
    }
  } catch {}
}";
                    var psi = new ProcessStartInfo("powershell.exe")
                    {
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardOutput = true,
                        StandardOutputEncoding = System.Text.Encoding.UTF8
                    };
                    psi.ArgumentList.Add("-NoProfile");
                    psi.ArgumentList.Add("-NonInteractive");
                    psi.ArgumentList.Add("-Command");
                    psi.ArgumentList.Add(psScript);
                    psi.Environment["WPP_LNK_LIST"] = tempListFile;
                    psi.Environment["WPP_BROWSER_TOKENS"] = filterJoined;
                    psi.Environment["WPP_DELETED_ROOTS"] = deletedRootsJoined;
                    psi.Environment["WPP_GLOBAL_SWEEP"] = includeGlobalPwaAndUrlSweep ? "1" : "0";

                    using var proc = Process.Start(psi);
                    if (proc != null)
                    {
                        var stdoutTask = proc.StandardOutput.ReadToEndAsync();
                        var completedTask = await Task.WhenAny(stdoutTask, Task.Delay(15000)).ConfigureAwait(false);
                        if (completedTask != stdoutTask)
                        {
                            try { proc.Kill(false); } catch { }
                        }
                        else
                        {
                            string output = await stdoutTask.ConfigureAwait(false);
                            foreach (var line in output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                            {
                                string trimmed = line.Trim();
                                if (!string.IsNullOrEmpty(trimmed) && File.Exists(trimmed) && !IsSelfWinPurifyPath(trimmed) && !IsPathProtected(trimmed))
                                {
                                    results.Add(trimmed);
                                }
                            }
                        }
                    }
                }
                catch { }
                finally
                {
                    try { if (File.Exists(tempListFile)) File.Delete(tempListFile); } catch { }
                }
            }

            return results.ToList();
        }

        private static string[] GetDynamicCertAndSteamAbsolutePaths()
        {
            var results = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            string? sysDrive = Environment.GetEnvironmentVariable("SystemDrive");
            if (string.IsNullOrWhiteSpace(sysDrive))
            {
                sysDrive = Path.GetPathRoot(Environment.SystemDirectory)?.TrimEnd('\\') ?? "C:";
            }
            if (!sysDrive.EndsWith(":")) sysDrive += ":";

            results.Add(Path.Combine(sysDrive + @"\", "NPKI"));
            results.Add(Path.Combine(sysDrive + @"\", "GPKI"));

            var steamDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            try
            {
                using var key = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam");
                var regPath = key?.GetValue("SteamPath") as string;
                if (!string.IsNullOrWhiteSpace(regPath))
                {
                    steamDirs.Add(regPath.Replace('/', '\\'));
                }
            }
            catch { }

            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            if (!string.IsNullOrWhiteSpace(pf86)) steamDirs.Add(Path.Combine(pf86, "Steam"));
            string pf64 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            if (!string.IsNullOrWhiteSpace(pf64)) steamDirs.Add(Path.Combine(pf64, "Steam"));

            foreach (var steamDir in steamDirs)
            {
                results.Add(Path.Combine(steamDir, "config", "loginusers.vdf"));
                try
                {
                    if (Directory.Exists(steamDir))
                    {
                        foreach (var ssfn in Directory.GetFiles(steamDir, "ssfn*"))
                        {
                            results.Add(ssfn);
                        }
                    }
                }
                catch { }
            }

            return results.ToArray();
        }

        private static async Task<DetectedSessionArtifact> ScanSimpleAppPathsAsync(
            string id,
            string title,
            HandoverDomainCategory category,
            string categoryLabel,
            string description,
            string[] processNames,
            List<string> userRoots,
            string[] relativePaths,
            string[]? credKeywords = null,
            List<string>? credNames = null,
            string[]? extraAbsolutePaths = null,
            string[]? regDeleteCommands = null)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                foreach (var rel in relativePaths)
                {
                    string candidate = Path.Combine(root, rel);
                    if (IsPathProtected(candidate)) continue;

                    if (File.Exists(candidate) && !IsReparsePointPath(candidate))
                    {
                        matchedPaths.Add(candidate);
                        try { totalBytes += new FileInfo(candidate).Length; } catch { }
                    }
                    else if (Directory.Exists(candidate) && !IsReparsePointPath(candidate))
                    {
                        matchedPaths.Add(candidate);
                        totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(candidate).ConfigureAwait(false);
                    }
                }
            }

            if (extraAbsolutePaths != null)
            {
                foreach (var abs in extraAbsolutePaths)
                {
                    if (IsPathProtected(abs) || IsReparsePointPath(abs)) continue;
                    if (File.Exists(abs))
                    {
                        matchedPaths.Add(abs);
                        try { totalBytes += new FileInfo(abs).Length; } catch { }
                    }
                    else if (Directory.Exists(abs))
                    {
                        matchedPaths.Add(abs);
                        totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(abs).ConfigureAwait(false);
                    }
                }
            }

            int credMatches = 0;
            if (credKeywords != null && credNames != null)
            {
                credMatches = credNames.Count(c => credKeywords.Any(k => c.Contains(k, StringComparison.OrdinalIgnoreCase)));
            }

            int totalDetected = matchedPaths.Count + credMatches;

            return new DetectedSessionArtifact
            {
                ArtifactId = id,
                Title = title,
                DomainCategory = category,
                CategoryLabel = categoryLabel,
                UserScope = $"전체 사용자 ({userRoots.Count}개 계정)",
                TargetPathsSummary = string.Join(", ", relativePaths.Take(3)),
                Description = description,
                AssociatedProcessNames = processNames,
                MatchedPaths = matchedPaths,
                CredentialKeywords = credKeywords?.ToList() ?? new List<string>(),
                RegistryDeleteCommands = regDeleteCommands?.ToList() ?? new List<string>(),
                DetectedCount = totalDetected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"경로 {matchedPaths.Count}건{(credMatches > 0 ? $" / 자격증명 {credMatches}건" : "")}"
                    : "발견된 세션 없음"
            };
        }

        private static async Task<DetectedSessionArtifact> ScanRemoteAccessToolsAsync(
            List<string> userRoots,
            List<string> credNames)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            string[] relTargets =
            {
                Path.Combine("AppData", "Roaming", "WinSCP.ini"),
                Path.Combine("AppData", "Roaming", "FileZilla"),
                Path.Combine("AppData", "Roaming", "Termius"),
                Path.Combine("AppData", "Roaming", "AnyDesk"),
                Path.Combine("AppData", "Roaming", "TeamViewer"),
                Path.Combine("AppData", "Roaming", "RustDesk", "config"),
                Path.Combine("AppData", "Roaming", "mRemoteNG"),
                Path.Combine("AppData", "Local", "Tailscale")
            };

            foreach (var root in userRoots)
            {
                foreach (var rel in relTargets)
                {
                    string candidate = Path.Combine(root, rel);
                    if (IsPathProtected(candidate) || IsReparsePointPath(candidate)) continue;
                    if (File.Exists(candidate))
                    {
                        matchedPaths.Add(candidate);
                        try { totalBytes += new FileInfo(candidate).Length; } catch { }
                    }
                    else if (Directory.Exists(candidate))
                    {
                        matchedPaths.Add(candidate);
                        totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(candidate).ConfigureAwait(false);
                    }
                }
            }

            int regSessions = 0;
            foreach (var regSub in new[]
            {
                @"Software\SimonTatham\PuTTY\Sessions",
                @"Software\Martin Prikryl\WinSCP 2\Sessions",
                @"Software\TeamViewer"
            })
            {
                try
                {
                    using var k = Registry.CurrentUser.OpenSubKey(regSub);
                    if (k != null)
                    {
                        regSessions += k.SubKeyCount > 0 ? k.SubKeyCount : (k.ValueCount > 0 ? 1 : 0);
                    }
                }
                catch { }
            }

            string[] keywords = { "anydesk", "teamviewer", "winscp", "putty", "rustdesk", "tailscale", "filezilla", "termius" };
            int credMatches = credNames.Count(c => keywords.Any(k => c.Contains(k, StringComparison.OrdinalIgnoreCase)));
            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            int totalDetected = matchedPaths.Count + regSessions + credMatches;

            return new DetectedSessionArtifact
            {
                ArtifactId = "app-remote-access",
                Title = "원격 접속 도구 세션 · 키 (PuTTY · WinSCP · FileZilla · Termius · AnyDesk · TeamViewer · RustDesk · Tailscale)",
                DomainCategory = HandoverDomainCategory.AppSession,
                CategoryLabel = "원격 접속 도구",
                UserScope = $"전체 사용자 ({userRoots.Count}개 계정)",
                TargetPathsSummary = @"PuTTY\Sessions, WinSCP.ini, FileZilla, Termius, AnyDesk, TeamViewer, RustDesk, Tailscale",
                Description = "원격 지원 및 SSH/SFTP 접속 도구(PuTTY, WinSCP, FileZilla, Termius, AnyDesk, TeamViewer, RustDesk, mRemoteNG, Tailscale)의 저장 호스트·비밀번호·토큰을 소거합니다.",
                AssociatedProcessNames = new[] { "putty", "winscp", "filezilla", "Termius", "AnyDesk", "TeamViewer", "rustdesk", "mRemoteNG", "tailscale-ipn" },
                MatchedPaths = matchedPaths,
                CredentialKeywords = keywords.ToList(),
                RegistryDeleteCommands = new List<string>
                {
                    @"reg delete ""HKCU\Software\SimonTatham\PuTTY\Sessions"" /f",
                    @"reg delete ""HKCU\Software\SimonTatham\PuTTY\SshHostKeys"" /f",
                    @"reg delete ""HKCU\Software\Martin Prikryl\WinSCP 2\Sessions"" /f",
                    @"reg delete ""HKCU\Software\TeamViewer"" /f"
                },
                DetectedCount = totalDetected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"경로 {matchedPaths.Count}건 / 레지스트리 {regSessions}건{(credMatches > 0 ? $" / 자격증명 {credMatches}건" : "")}"
                    : "감지된 원격 접속 도구 세션 없음"
            };
        }

        private static Task<DetectedSessionArtifact> ScanSystemCredentialAndHistoryAsync(
            List<string> userRoots,
            List<string> credNames)
        {
            int rdpEntryCount = 0;
            try
            {
                using var rdpKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Terminal Server Client\Servers");
                if (rdpKey != null) rdpEntryCount = rdpKey.GetSubKeyNames().Length;
            }
            catch { }

            int rdpMruCount = 0;
            try
            {
                using var mruKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Terminal Server Client\Default");
                if (mruKey != null) rdpMruCount = mruKey.GetValueNames().Length;
            }
            catch { }

            int totalDetected = credNames.Count + rdpEntryCount + rdpMruCount;

            return Task.FromResult(new DetectedSessionArtifact
            {
                ArtifactId = "os-cred-rdp-mru",
                Title = "Windows 자격 증명 볼트 · RDP 접속 서버 · SMB 공유 인증",
                DomainCategory = HandoverDomainCategory.CredentialAndNetwork,
                CategoryLabel = "자격 증명 & RDP",
                UserScope = "시스템 전역 & 전 사용자",
                TargetPathsSummary = @"Credential Vault (Generic/Domain), RDP Servers & MRU, net use *",
                Description = "Windows 자격 증명 관리자의 저장 암호, 원격 데스크톱(RDP) 접속 서버 및 MRU 이력, 네트워크 드라이브(SMB) 인증을 소거합니다.",
                AssociatedProcessNames = new[] { "mstsc" },
                MatchedPaths = new List<string>(),
                CredentialKeywords = new List<string> { "*" },
                RegistryDeleteCommands = new List<string>
                {
                    @"reg delete ""HKCU\Software\Microsoft\Terminal Server Client\Servers"" /f",
                    @"reg delete ""HKCU\Software\Microsoft\Terminal Server Client\Default"" /f",
                    @"net use * /delete /y"
                },
                DetectedCount = totalDetected,
                EstimatedBytes = 0,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"자격증명 {credNames.Count}건 / RDP {rdpEntryCount + rdpMruCount}건"
                    : "저장된 자격 증명 및 RDP 이력 없음"
            });
        }

        private static async Task<DetectedSessionArtifact> ScanJumpListsAndRunMruAsync(List<string> userRoots)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                var shellTargets = new[]
                {
                    Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Recent", "AutomaticDestinations"),
                    Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Recent", "CustomDestinations")
                };

                foreach (var path in shellTargets)
                {
                    if (Directory.Exists(path) && !IsPathProtected(path) && !IsReparsePointPath(path))
                    {
                        try
                        {
                            if (Directory.EnumerateFileSystemEntries(path).Any())
                            {
                                matchedPaths.Add(path);
                                totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(path).ConfigureAwait(false);
                            }
                        }
                        catch { }
                    }
                }
            }

            int runMruCount = 0;
            try
            {
                using var runMru = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\RunMRU");
                if (runMru != null) runMruCount = runMru.ValueCount;
            }
            catch { }

            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            int totalDetected = matchedPaths.Count + runMruCount;

            return new DetectedSessionArtifact
            {
                ArtifactId = "os-jump-lists-mru",
                Title = "최근 실행 파일(Quick Access) · Jump Lists · 실행(RunMRU) 이력",
                DomainCategory = HandoverDomainCategory.CredentialAndNetwork,
                CategoryLabel = "점프리스트 & 이력",
                UserScope = $"전체 사용자 ({userRoots.Count}개 계정)",
                TargetPathsSummary = @"Recent\AutomaticDestinations, CustomDestinations, Explorer\RunMRU",
                Description = "탐색기 최근 열어본 파일, 작업표시줄 점프리스트 고정 기록, 실행(Win+R) 대화상자 명령 이력을 공용 자격증명 보존과 무관하게 정리합니다.",
                AssociatedProcessNames = Array.Empty<string>(),
                MatchedPaths = matchedPaths,
                CredentialKeywords = new List<string>(),
                RegistryDeleteCommands = new List<string>
                {
                    @"reg delete ""HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\RunMRU"" /f"
                },
                DetectedCount = totalDetected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"점프리스트 {matchedPaths.Count}건 / RunMRU {runMruCount}건"
                    : "남아 있는 점프리스트·실행 이력 없음"
            };
        }

        private static async Task<DetectedSessionArtifact> ScanNetworkAndWifiProfilesAsync(List<string> userRoots)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                var probeDirs = new[]
                {
                    Path.Combine(root, "Desktop"),
                    Path.Combine(root, "Documents"),
                    Path.Combine(root, "AppData", "Roaming", "Microsoft", "Network", "Connections", "Pbk")
                };

                foreach (var dir in probeDirs)
                {
                    if (!Directory.Exists(dir) || IsReparsePointPath(dir)) continue;
                    try
                    {
                        foreach (var file in Directory.GetFiles(dir))
                        {
                            string ext = Path.GetExtension(file).ToLowerInvariant();
                            if ((ext == ".rdp" || ext == ".pbk") && !IsPathProtected(file) && !IsReparsePointPath(file))
                            {
                                matchedPaths.Add(file);
                                try { totalBytes += new FileInfo(file).Length; } catch { }
                            }
                        }
                    }
                    catch { }
                }
            }

            int wifiCount = EnumerateWlanProfileNames().Count;
            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            int totalDetected = wifiCount + matchedPaths.Count;

            return await Task.FromResult(new DetectedSessionArtifact
            {
                ArtifactId = "os-network-wifi-profiles",
                Title = "저장된 Wi-Fi(WLAN) 프로파일 · VPN 전화번호부(.pbk) · .rdp 연결 파일",
                DomainCategory = HandoverDomainCategory.CredentialAndNetwork,
                CategoryLabel = "네트워크 & Wi-Fi",
                UserScope = "시스템 WLAN & 사용자 연결 파일",
                TargetPathsSummary = "netsh wlan profiles, *.rdp (Desktop/Documents), rasphone.pbk, net use *",
                Description = "저장된 무선 LAN(Wi-Fi) SSID/인증 프로파일과 사용자 바탕화면·문서의 원격 데스크톱(.rdp) 및 VPN(.pbk) 연결 파일을 정리합니다. (원격 실행 시 Wi-Fi 유지 옵션 지원)",
                AssociatedProcessNames = new[] { "mstsc" },
                MatchedPaths = matchedPaths,
                DetectedCount = totalDetected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"Wi-Fi 프로파일 {wifiCount}개 / 연결 파일 {matchedPaths.Count}건 감지"
                    : "저장된 Wi-Fi 및 연결 파일 없음"
            });
        }

        private static async Task<DetectedSessionArtifact> ScanOsEnvironmentAndAutostartAsync(List<string> userRoots)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                // 1. 사용자 Startup 폴더 내 비-WinPurify 항목
                string startupDir = Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
                if (Directory.Exists(startupDir) && !IsReparsePointPath(startupDir))
                {
                    try
                    {
                        foreach (var f in Directory.GetFiles(startupDir))
                        {
                            string name = Path.GetFileNameWithoutExtension(f);
                            if (name.Contains("WinPurify", StringComparison.OrdinalIgnoreCase) || IsPathProtected(f) || IsReparsePointPath(f)) continue;
                            matchedPaths.Add(f);
                            try { totalBytes += new FileInfo(f).Length; } catch { }
                        }
                    }
                    catch { }
                }

                // 2. 활동 기록(ConnectedDevicesPlatform), 알림 DB(wpndatabase), 시작메뉴 CloudStore 캐시, Recent 직속 항목
                var envDirs = new[]
                {
                    Path.Combine(root, "AppData", "Local", "ConnectedDevicesPlatform"),
                    Path.Combine(root, "AppData", "Local", "Packages", "Microsoft.Windows.StartMenuExperienceHost_cw5n1h2txyewy", "LocalState")
                };

                foreach (var dir in envDirs)
                {
                    if (Directory.Exists(dir) && !IsPathProtected(dir) && !IsReparsePointPath(dir))
                    {
                        try
                        {
                            if (Directory.EnumerateFileSystemEntries(dir).Any())
                            {
                                matchedPaths.Add(dir);
                                totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(dir).ConfigureAwait(false);
                            }
                        }
                        catch { }
                    }
                }

                var notifDir = Path.Combine(root, "AppData", "Local", "Microsoft", "Windows", "Notifications");
                if (Directory.Exists(notifDir) && !IsReparsePointPath(notifDir))
                {
                    foreach (var dbName in new[] { "wpndatabase.db", "wpndatabase.db-wal", "wpndatabase.db-shm" })
                    {
                        string dbPath = Path.Combine(notifDir, dbName);
                        if (File.Exists(dbPath) && !IsPathProtected(dbPath) && !IsReparsePointPath(dbPath))
                        {
                            matchedPaths.Add(dbPath);
                            try { totalBytes += new FileInfo(dbPath).Length; } catch { }
                        }
                    }
                }

                string recentDir = Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "Recent");
                if (Directory.Exists(recentDir) && !IsReparsePointPath(recentDir))
                {
                    try
                    {
                        foreach (var rf in Directory.GetFiles(recentDir))
                        {
                            if (!IsPathProtected(rf) && !IsReparsePointPath(rf))
                            {
                                matchedPaths.Add(rf);
                                try { totalBytes += new FileInfo(rf).Length; } catch { }
                            }
                        }
                    }
                    catch { }
                }
            }

            int autostartRegCount = CountNonProtectedAutostartValues();
            int regHistoryKeysCount = CountExistingEnvironmentRegKeys();
            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            int totalDetected = matchedPaths.Count + autostartRegCount + regHistoryKeysCount;

            return new DetectedSessionArtifact
            {
                ArtifactId = "os-environment-reset",
                Title = "OS 작업표시줄 · 시작메뉴 레이아웃 · 자동실행 · 활동기록 · 알림 초기화",
                DomainCategory = HandoverDomainCategory.OsEnvironment,
                CategoryLabel = "OS 환경 & 자동실행",
                UserScope = $"전체 사용자 ({userRoots.Count}개 계정)",
                TargetPathsSummary = @"HKCU Run/RunOnce (WinPurify 보호), Taskband, CloudStore, ConnectedDevicesPlatform, wpndatabase, Clipboard",
                Description = "작업표시줄 고정 앱·시작메뉴 레이아웃·탐색기 검색/입력 기록·자동실행(Run/Startup)·Windows 활동 타임라인·알림 DB·클립보드 이력을 일괄 초기화합니다. (WinPurify 항목은 자동 보호)",
                AssociatedProcessNames = Array.Empty<string>(),
                MatchedPaths = matchedPaths,
                RegistryDeleteCommands = new List<string>
                {
                    @"reg delete ""HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Taskband"" /f",
                    @"reg delete ""HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\TypedPaths"" /f",
                    @"reg delete ""HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\WordWheelQuery"" /f",
                    @"reg delete ""HKCU\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\Cache\DefaultAccount"" /f",
                    @"reg delete ""HKCU\Software\Microsoft\Clipboard\ClipboardData"" /f"
                },
                DetectedCount = totalDetected,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = totalDetected > 0
                    ? $"파일/캐시 {matchedPaths.Count}건 · 자동실행 {autostartRegCount}건 · 셸 키 {regHistoryKeysCount}건"
                    : "초기화할 OS 환경 흔적 없음"
            };
        }

        private static async Task<DetectedSessionArtifact> ScanOsPrivacyAndThumbnailTracesAsync(List<string> userRoots)
        {
            var matchedPaths = new List<string>();
            long totalBytes = 0;

            foreach (var root in userRoots)
            {
                string explorerDir = Path.Combine(root, "AppData", "Local", "Microsoft", "Windows", "Explorer");
                if (Directory.Exists(explorerDir) && !IsReparsePointPath(explorerDir))
                {
                    try
                    {
                        foreach (var f in Directory.GetFiles(explorerDir))
                        {
                            string fn = Path.GetFileName(f);
                            if ((fn.StartsWith("thumbcache_", StringComparison.OrdinalIgnoreCase) ||
                                 fn.StartsWith("iconcache_", StringComparison.OrdinalIgnoreCase)) &&
                                !IsPathProtected(f) && !IsReparsePointPath(f))
                            {
                                matchedPaths.Add(f);
                                try { totalBytes += new FileInfo(f).Length; } catch { }
                            }
                        }
                    }
                    catch { }
                }

                string[] targetPaths =
                {
                    Path.Combine(root, "AppData", "Roaming", "Microsoft", "Windows", "PowerShell", "PSReadLine", "ConsoleHost_history.txt"),
                    Path.Combine(root, "AppData", "Local", "CrashDumps"),
                    Path.Combine(root, "AppData", "Local", "Packages", "Microsoft.ScreenSketch_8wekyb3d8bbwe", "TempState"),
                    Path.Combine(root, "AppData", "Local", "Microsoft", "Windows", "WER", "ReportArchive"),
                    Path.Combine(root, "AppData", "Local", "Microsoft", "Windows", "WER", "ReportQueue")
                };

                foreach (var target in targetPaths)
                {
                    if (IsPathProtected(target) || IsReparsePointPath(target)) continue;
                    if (File.Exists(target))
                    {
                        matchedPaths.Add(target);
                        try { totalBytes += new FileInfo(target).Length; } catch { }
                    }
                    else if (Directory.Exists(target))
                    {
                        try
                        {
                            if (Directory.EnumerateFileSystemEntries(target).Any())
                            {
                                matchedPaths.Add(target);
                                totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(target).ConfigureAwait(false);
                            }
                        }
                        catch { }
                    }
                }
            }

            matchedPaths = matchedPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();

            return new DetectedSessionArtifact
            {
                ArtifactId = "os-privacy-traces",
                Title = "Windows 썸네일 캐시 · PowerShell 명령 기록 · 캡처 임시파일 · 오류 보고서",
                DomainCategory = HandoverDomainCategory.OsEnvironment,
                CategoryLabel = "썸네일 & CLI 기록",
                UserScope = $"전체 사용자 ({userRoots.Count}개 계정)",
                TargetPathsSummary = @"Explorer\thumbcache_*.db, PSReadLine\ConsoleHost_history.txt, CrashDumps, WER",
                Description = "이전 사용자의 이미지·문서 썸네일(thumbcache), PowerShell 실행 명령·토큰 이력(PSReadLine), 화면 캡처 임시파일 및 오류 보고서를 완전 소거합니다.",
                AssociatedProcessNames = new[] { "ScreenSketch" },
                MatchedPaths = matchedPaths,
                DetectedCount = matchedPaths.Count,
                EstimatedBytes = totalBytes,
                IsSelected = false,
                StatusText = matchedPaths.Count > 0
                    ? $"썸네일·CLI·덤프 흔적 {matchedPaths.Count}건 감지"
                    : "잔여 썸네일·PowerShell 이력 없음"
            };
        }

        private static async Task<DetectedSessionArtifact> ScanPersonalFoldersAsync(string currentUserProfile)
        {
            var matchedPaths = new List<string>();
            var protectedCloudSkipped = new List<string>();
            long totalBytes = 0;
            int filesCount = 0;
            var oneDriveRoots = GetOneDriveKnownFolderRoots();

            if (!string.IsNullOrWhiteSpace(currentUserProfile) && Directory.Exists(currentUserProfile))
            {
                var personalDirs = new[] { "Desktop", "Documents", "Downloads", "Pictures", "Videos" };
                foreach (var folder in personalDirs)
                {
                    string target = Path.Combine(currentUserProfile, folder);
                    if (!Directory.Exists(target) || IsPathProtected(target)) continue;

                    if (IsReparsePointPath(target) || IsInsideOneDriveSyncRoot(target, oneDriveRoots))
                    {
                        protectedCloudSkipped.Add(folder);
                        continue;
                    }

                    matchedPaths.Add(target);
                    totalBytes += await RobocopyScannerService.GetFolderSizeFastAsync(target).ConfigureAwait(false);
                    try
                    {
                        filesCount += Directory.EnumerateFileSystemEntries(target).Count();
                    }
                    catch { }
                }
            }

            string kfmSuffix = protectedCloudSkipped.Count > 0
                ? $" (OneDrive/링크 보호 제외: {string.Join(", ", protectedCloudSkipped)})"
                : string.Empty;

            return new DetectedSessionArtifact
            {
                ArtifactId = "current-personal-folders",
                Title = $"현재 사용자 개인 폴더 ({Path.GetFileName(currentUserProfile)}: 바탕화면·문서·다운로드 등)",
                DomainCategory = HandoverDomainCategory.PersonalFolder,
                CategoryLabel = "현재 계정 개인 파일",
                UserScope = Environment.UserName,
                TargetPathsSummary = $@"{currentUserProfile}\(Desktop, Documents, Downloads, Pictures, Videos)",
                Description = $"PC를 타인에게 완전 양도할 때 현재 로그인 계정의 로컬 바탕화면·문서·다운로드 내 잔여 파일을 비웁니다. OneDrive KFM 동기화·심볼릭 링크 폴더는 클라우드 삭제 전파 방지를 위해 자동 보호됩니다.{kfmSuffix}",
                AssociatedProcessNames = Array.Empty<string>(),
                MatchedPaths = matchedPaths,
                DetectedCount = filesCount,
                EstimatedBytes = totalBytes,
                IsSelected = false, // 기본 모드 보호: FullMachineReset 시에만 활성화
                StatusText = filesCount > 0
                    ? $"직접 항목 {filesCount}개 ({DetectedUserProfile.FormatBytes(totalBytes)}){kfmSuffix}"
                    : (protectedCloudSkipped.Count > 0 ? $"로컬 폴더 비어 있음{kfmSuffix}" : "개인 폴더 비어 있음")
            };
        }

        public static HandoverPresetDescriptor GetPresetDescriptor(HandoverPresetMode preset) => preset switch
        {
            HandoverPresetMode.PreviousUsersAndSessions => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.PreviousUsersAndSessions,
                Title = "이전 사용자 + 모든 로그인 (권장)",
                ShortLabel = "이전 사용자+세션",
                Summary = "이전 사용자 프로필 + 모든 브라우저·앱·금고/VPN·자격증명·OS·썸네일/CLI 이력 초기화 (현재 개인폴더·원격 에이전트 보존)",
                RemovePreviousProfiles = true,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = true,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = false,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = true,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.SessionsOnly => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.SessionsOnly,
                Title = "로그인·자격증명만 로그아웃",
                ShortLabel = "세션만 소거",
                Summary = "Windows 계정은 그대로 유지하고 브라우저·앱 로그인·금고/VPN·원격툴·자격증명·OS 흔적만 일괄 소거",
                RemovePreviousProfiles = false,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = true,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = false,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = false,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.FullMachineReset => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.FullMachineReset,
                Title = "현재 계정 개인폴더 포함 전체",
                ShortLabel = "개인폴더 포함 전체",
                Summary = "사내 재배포용: 이전 사용자 + 모든 세션 + 현재 계정 개인 폴더 초기화 (원격 관리·세이프포인트·VSS 복원지점 권장)",
                RemovePreviousProfiles = true,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = true,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = false,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = true,
                    CreateSystemRestorePoint = true
                }
            },
            HandoverPresetMode.CorporateTransfer => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.CorporateTransfer,
                Title = "퇴사자·부서이동 사내 PC 인수인계",
                ShortLabel = "퇴사·부서이동",
                Summary = "전임자 계정·Office/WAM·메신저·개발·금고/VPN·원격툴·개인 RDP/자격증명 소거 (사내 Wi-Fi · 원격 관제 · 공용 개인폴더 보존)",
                RemovePreviousProfiles = true,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = false,
                    RestartExplorer = true,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = false,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = true,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.SharedClassroomReset => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.SharedClassroomReset,
                Title = "공용·교육장·키오스크 일회성 세션 리셋",
                ShortLabel = "공용·교육장 리셋",
                Summary = "계정·Wi-Fi·자격증명 금고·Startup 앱·원격 관제는 보존하고 브라우저·메신저·점프리스트·활동기록·썸네일·Temp/휴지통만 고속 리셋",
                RemovePreviousProfiles = false,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = false,
                    RestartExplorer = true,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = true,
                    SkipAutostartWipe = true,
                    LogoffDisconnectedSessions = false,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.RepairShopOutbound => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.RepairShopOutbound,
                Title = "수리점·작업실 출고 전 점검 초기화",
                ShortLabel = "수리점 출고 초기화",
                Summary = "테스트 계정·작업실 Wi-Fi·점검 브라우저·원격지원 툴 + Temp/휴지통/DNS·벤치 원격 서비스/방화벽까지 출고 전 완전 정리",
                RemovePreviousProfiles = true,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = true,
                    TeardownRemoteAgent = true,
                    RunQuickMaintenance = true,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = true,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.DevCredentialFocus => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.DevCredentialFocus,
                Title = "개발자·AI·원격접속 자격증명 집중 소거",
                ShortLabel = "개발·AI·원격 자격증명",
                Summary = "계정·OS UI·메신저·바로가기·개인폴더는 유지하고 Git/SSH/AWS/kube/npm·AI·금고/VPN·PowerShell이력·원격툴·Wi-Fi·브라우저 토큰만 소거",
                RemovePreviousProfiles = false,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = false,
                    TeardownRemoteAgent = false,
                    RunQuickMaintenance = false,
                    SkipAutostartWipe = true,
                    LogoffDisconnectedSessions = false,
                    CreateSystemRestorePoint = false
                }
            },
            HandoverPresetMode.ResaleFactoryClean => new HandoverPresetDescriptor
            {
                Mode = HandoverPresetMode.ResaleFactoryClean,
                Title = "중고 매각·반납 전 완전 환경 초기화",
                ShortLabel = "중고·매각 완전초기화",
                Summary = "이전 계정 + 개인폴더(바탕화면·문서·다운로드) + 모든 자격증명·금고/VPN·원격툴·Wi-Fi·썸네일·Temp/휴지통·원격 서비스 흔적 전면 초기화",
                RemovePreviousProfiles = true,
                DefaultOptions = new HandoverExecutionOptions
                {
                    TerminateProcesses = true,
                    CreateSafepoint = true,
                    SchedulePendingReboot = true,
                    IncludeWlanReset = true,
                    RestartExplorer = true,
                    TeardownRemoteAgent = true,
                    RunQuickMaintenance = true,
                    SkipAutostartWipe = false,
                    LogoffDisconnectedSessions = true,
                    CreateSystemRestorePoint = false
                }
            },
            _ => GetPresetDescriptor(HandoverPresetMode.PreviousUsersAndSessions)
        };

        public static HandoverExecutionOptions GetDefaultExecutionOptions(HandoverPresetMode preset) =>
            GetPresetDescriptor(preset).DefaultOptions.Clone();

        private static bool ShouldArtifactBeSelectedForPreset(DetectedSessionArtifact artifact, HandoverPresetMode preset)
        {
            return preset switch
            {
                HandoverPresetMode.FullMachineReset or HandoverPresetMode.ResaleFactoryClean => true,

                HandoverPresetMode.PreviousUsersAndSessions
                    or HandoverPresetMode.SessionsOnly
                    or HandoverPresetMode.CorporateTransfer
                    or HandoverPresetMode.RepairShopOutbound =>
                    artifact.DomainCategory != HandoverDomainCategory.PersonalFolder,

                HandoverPresetMode.SharedClassroomReset =>
                    artifact.DomainCategory == HandoverDomainCategory.BrowserSession
                    || artifact.DomainCategory == HandoverDomainCategory.OsEnvironment
                    || artifact.ArtifactId.Equals("app-messengers", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("app-certs-gaming", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("os-jump-lists-mru", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("os-shortcuts-cleanup", StringComparison.OrdinalIgnoreCase),

                HandoverPresetMode.DevCredentialFocus =>
                    artifact.DomainCategory == HandoverDomainCategory.BrowserSession
                    || artifact.ArtifactId.Equals("app-clouddrive-dev", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("app-ai-dev-workstation", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("app-remote-access", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("app-vaults-vpn", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("app-microsoft-office", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("os-cred-rdp-mru", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("os-network-wifi-profiles", StringComparison.OrdinalIgnoreCase)
                    || artifact.ArtifactId.Equals("os-privacy-traces", StringComparison.OrdinalIgnoreCase),

                _ => artifact.DomainCategory != HandoverDomainCategory.PersonalFolder
            };
        }

        /// <summary>
        /// 시나리오 프리셋 일괄 적용
        /// </summary>
        public static void ApplyHandoverPreset(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            HandoverPresetMode preset)
        {
            var desc = GetPresetDescriptor(preset);
            foreach (var p in profiles)
            {
                if (p.IsSystemProtected || p.IsCurrentSession)
                {
                    p.IsSelected = false;
                    continue;
                }

                p.IsSelected = desc.RemovePreviousProfiles;
            }

            foreach (var a in artifacts)
            {
                if (a.IsProtected || a.IsExcludedByWhitelist)
                {
                    a.IsSelected = false;
                    continue;
                }

                bool hasFindings = a.DetectedCount > 0 || a.EstimatedBytes > 0 || a.MatchedPaths.Count > 0;
                a.IsSelected = hasFindings && ShouldArtifactBeSelectedForPreset(a, preset);
            }
        }

        /// <summary>
        /// 사용자 정의 프리셋 일괄 적용
        /// </summary>
        public static void ApplyCustomHandoverPreset(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            CustomHandoverPreset customPreset)
        {
            if (customPreset == null) return;

            foreach (var p in profiles)
            {
                p.IsSelected = customPreset.RemovePreviousProfiles && !p.IsSystemProtected && !p.IsCurrentSession;
            }

            var idSet = new HashSet<string>(customPreset.SelectedArtifactIds ?? new List<string>(), StringComparer.OrdinalIgnoreCase);
            var domainSet = new HashSet<HandoverDomainCategory>(customPreset.SelectedDomains ?? new List<HandoverDomainCategory>());

            foreach (var a in artifacts)
            {
                if (a.IsProtected || a.IsExcludedByWhitelist)
                {
                    a.IsSelected = false;
                    continue;
                }

                bool hasFindings = a.DetectedCount > 0 || a.EstimatedBytes > 0 || a.MatchedPaths.Count > 0;
                if (!hasFindings)
                {
                    a.IsSelected = false;
                    continue;
                }

                bool matchById = idSet.Contains(a.ArtifactId);
                bool matchByDomain = idSet.Count == 0 && domainSet.Contains(a.DomainCategory);
                a.IsSelected = matchById || matchByDomain;
            }
        }

        public static void ApplyRemoteCustomTargets(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            bool removePreviousProfiles,
            IEnumerable<string>? targetDomains,
            IEnumerable<string>? targetArtifactIds)
        {
            foreach (var p in profiles)
            {
                p.IsSelected = removePreviousProfiles && !p.IsSystemProtected && !p.IsCurrentSession;
            }

            var idSet = new HashSet<string>(targetArtifactIds ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
            var domainSet = new HashSet<HandoverDomainCategory>();
            if (targetDomains != null)
            {
                foreach (var d in targetDomains)
                {
                    if (Enum.TryParse<HandoverDomainCategory>(d, true, out var cat))
                    {
                        domainSet.Add(cat);
                    }
                }
            }

            foreach (var a in artifacts)
            {
                if (a.IsProtected || a.IsExcludedByWhitelist)
                {
                    a.IsSelected = false;
                    continue;
                }

                bool hasFindings = a.DetectedCount > 0 || a.EstimatedBytes > 0 || a.MatchedPaths.Count > 0;
                if (!hasFindings)
                {
                    a.IsSelected = false;
                    continue;
                }

                bool matchById = idSet.Contains(a.ArtifactId);
                bool matchByDomain = idSet.Count == 0 && domainSet.Contains(a.DomainCategory);
                a.IsSelected = matchById || matchByDomain;
            }
        }

        /// <summary>
        /// 초기화 실행 전 드라이런(Dry-Run) 시뮬레이션 리포트 생성
        /// </summary>
        public static HandoverDryRunReport BuildDryRunReport(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            string presetName = nameof(HandoverPresetMode.PreviousUsersAndSessions))
        {
            var report = new HandoverDryRunReport
            {
                GeneratedAt = DateTime.Now,
                PresetName = presetName,
                IsSafepointRecommended = true
            };

            var exclusions = HandoverPolicyService.LoadExclusions();
            var runningProcs = ProcessSafetyHelper.GetRunningKillableProcessNamesSnapshot();

            foreach (var p in profiles)
            {
                bool pathExcluded = HandoverPolicyService.IsPathExcluded(p.ProfilePath, exclusions, out string exclReason);
                if (p.IsCurrentSession || p.IsSystemProtected || pathExcluded)
                {
                    report.ProtectedSystemCount += p.IsCurrentSession || p.IsSystemProtected ? 1 : 0;
                    if (pathExcluded) report.ExcludedItemsCount++;

                    string note = p.IsCurrentSession
                        ? "현재 로그인된 활성 계정 (자동 보존 정책)"
                        : (p.IsSystemProtected ? "Windows 시스템 필수 프로필 보호" : exclReason);

                    report.ProtectedOrExcluded.Add(new HandoverDryRunItem
                    {
                        Id = p.Sid,
                        Title = $"사용자 프로필: {p.Username}",
                        CategoryLabel = "사용자 프로필",
                        ActionLabel = "보존 (제외됨)",
                        ScopeLabel = p.AccountType,
                        ItemCount = 1,
                        EstimatedBytes = p.EstimatedBytes,
                        PathsSummary = p.ProfilePath,
                        ExclusionNote = note,
                        IsExcluded = true
                    });
                    continue;
                }

                if (p.IsSelected)
                {
                    report.ProfilesToRemoveCount++;
                    report.EstimatedReclaimBytes += p.EstimatedBytes;
                    report.PlannedTargets.Add(new HandoverDryRunItem
                    {
                        Id = p.Sid,
                        Title = $"이전 사용자 프로필: {p.Username}",
                        CategoryLabel = "사용자 프로필",
                        ActionLabel = p.IsOrphanedDirectory ? "고립 폴더 완전 제거" : "SID·레지스트리·폴더 완전 제거",
                        ScopeLabel = p.AccountType,
                        ItemCount = 1,
                        EstimatedBytes = p.EstimatedBytes,
                        PathsSummary = p.ProfilePath,
                        IsLockedRisk = false,
                        IsExcluded = false
                    });
                }
            }

            foreach (var a in artifacts)
            {
                string policyReason = string.Empty;
                bool excludedByPolicy = a.IsExcludedByWhitelist || HandoverPolicyService.IsArtifactExcluded(a, exclusions, out policyReason);
                if (a.IsProtected || excludedByPolicy)
                {
                    if (a.IsProtected) report.ProtectedSystemCount++;
                    if (excludedByPolicy) report.ExcludedItemsCount++;

                    string note = !string.IsNullOrEmpty(a.ExclusionReason)
                        ? a.ExclusionReason
                        : (!string.IsNullOrEmpty(policyReason) ? policyReason : "시스템 보호 대상");

                    report.ProtectedOrExcluded.Add(new HandoverDryRunItem
                    {
                        Id = a.ArtifactId,
                        Title = a.Title,
                        CategoryLabel = a.CategoryLabel,
                        ActionLabel = "보존 예외 (건너뜀)",
                        ScopeLabel = a.UserScope,
                        ItemCount = a.DetectedCount,
                        EstimatedBytes = a.EstimatedBytes,
                        PathsSummary = a.TargetPathsSummary,
                        ExclusionNote = note,
                        IsExcluded = true
                    });
                    continue;
                }

                if (!a.IsSelected) continue;

                var activeMatches = a.AssociatedProcessNames
                    .Where(pn => !ProcessSafetyHelper.IsProtectedProcessName(pn) && runningProcs.Contains(ProcessSafetyHelper.NormalizeProcessImageName(pn)))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                bool isLockedRisk = activeMatches.Count > 0;
                if (isLockedRisk)
                {
                    report.LockedWarningCount++;
                    foreach (var m in activeMatches)
                    {
                        if (!report.ActiveLockingProcesses.Contains(m, StringComparer.OrdinalIgnoreCase))
                        {
                            report.ActiveLockingProcesses.Add(m);
                        }
                    }
                }

                report.ArtifactsToPurgeCount++;
                report.EstimatedReclaimBytes += a.EstimatedBytes;

                report.PlannedTargets.Add(new HandoverDryRunItem
                {
                    Id = a.ArtifactId,
                    Title = a.Title,
                    CategoryLabel = a.CategoryLabel,
                    ActionLabel = a.DomainCategory == HandoverDomainCategory.PersonalFolder
                        ? "폴더 내용 비우기 (루트 유지)"
                        : (a.DomainCategory == HandoverDomainCategory.OsEnvironment ? "OS 설정·캐시·자동실행 초기화" : "세션·토큰·자격증명 소거"),
                    ScopeLabel = a.UserScope,
                    ItemCount = a.DetectedCount,
                    EstimatedBytes = a.EstimatedBytes,
                    PathsSummary = a.TargetPathsSummary,
                    IsLockedRisk = isLockedRisk,
                    LockingHint = isLockedRisk ? $"실행 중 프로세스 선종료 예정: {string.Join(", ", activeMatches)}" : string.Empty,
                    IsExcluded = false
                });
            }

            return report;
        }

        /// <summary>
        /// 새 사용자 환경 초기화 사전 준비도(Readiness) 및 잠금 위험 5대 지표 평가
        /// </summary>
        public static async Task<HandoverReadinessReport> EvaluateHandoverReadinessAsync(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            HandoverPresetMode preset)
        {
            return await Task.Run(() =>
            {
                var profileList = profiles.ToList();
                var artifactList = artifacts.ToList();
                bool isAdmin = false;
                try
                {
                    using var identity = WindowsIdentity.GetCurrent();
                    var principal = new WindowsPrincipal(identity);
                    isAdmin = principal.IsInRole(WindowsBuiltInRole.Administrator);
                }
                catch { }

                string sysRoot = Path.GetPathRoot(Environment.GetFolderPath(Environment.SpecialFolder.Windows)) ?? @"C:\";
                string defaultBackupNtUser = Path.Combine(sysRoot, "Users", "Default_Backup_WinPurify", "NTUSER.DAT");
                bool hasDefaultBackup = File.Exists(defaultBackupNtUser);

                int loadedForeignSessions = profileList.Count(p => !p.IsCurrentSession && !p.IsSystemProtected && p.IsDisconnectedSessionLoaded);

                var runningProcs = ProcessSafetyHelper.GetRunningKillableProcessNamesSnapshot();

                var activeLockers = artifactList
                    .Where(a => a.IsSelected)
                    .SelectMany(a => a.AssociatedProcessNames)
                    .Where(pn => !ProcessSafetyHelper.IsProtectedProcessName(pn) && runningProcs.Contains(ProcessSafetyHelper.NormalizeProcessImageName(pn)))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                bool remoteAgentActive = RemoteAgentService.Instance.IsRunning || AppEnvironment.IsWindowsServiceRegistered();

                var checks = new List<HandoverReadinessCheck>
                {
                    new()
                    {
                        Id = "uac-admin",
                        Title = "관리자 권한(UAC)",
                        StatusText = isAdmin ? "관리자 권한 활성" : "일반 권한 (제한적)",
                        Severity = isAdmin ? "Ok" : "Critical",
                        Detail = isAdmin
                            ? "Win32 DeleteProfileW · 새 계정 생성 · 재부팅 삭제 예약을 모두 수행할 수 있습니다."
                            : "이전 사용자 프로필 삭제 및 새 계정 생성을 위해 관리자 권한 실행을 권장합니다."
                    },
                    new()
                    {
                        Id = "foreign-sessions",
                        Title = "전환 대기 타 세션",
                        StatusText = loadedForeignSessions == 0 ? "점유 세션 없음" : $"{loadedForeignSessions}개 세션 점유",
                        Severity = loadedForeignSessions == 0 ? "Ok" : "Warning",
                        Detail = loadedForeignSessions == 0
                            ? "다른 계정의 연결 끊김(Fast User Switching) 하이브 잠금이 없습니다."
                            : "다른 사용자가 로그인 상태로 대기 중입니다. '타 사용자 세션 자동 로그아웃' 옵션 사용을 권장합니다."
                    },
                    new()
                    {
                        Id = "locking-procs",
                        Title = "잠금 프로세스",
                        StatusText = activeLockers.Count == 0 ? "충돌 없음" : $"{activeLockers.Count}종 실행 중",
                        Severity = activeLockers.Count == 0 ? "Ok" : "Warning",
                        Detail = activeLockers.Count == 0
                            ? "선택 항목을 점유 중인 브라우저·IDE·메신저가 없습니다."
                            : $"실행 중: {string.Join(", ", activeLockers.Take(6))} (선종료 옵션 활성화 시 자동 해제)"
                    },
                    new()
                    {
                        Id = "default-template",
                        Title = "Default 템플릿 백업",
                        StatusText = hasDefaultBackup ? "원본 백업 보유" : "백업 미생성",
                        Severity = "Ok",
                        Detail = hasDefaultBackup
                            ? "C:\\Users\\Default_Backup_WinPurify 원본 백업이 확인되어 새 계정 프로비저닝 시 안전하게 복원할 수 있습니다."
                            : "신규 계정은 현재 C:\\Users\\Default 템플릿을 상속합니다."
                    },
                    new()
                    {
                        Id = "remote-agent",
                        Title = "원격 에이전트 상태",
                        StatusText = remoteAgentActive ? "원격 수신 활성" : "비활성(로컬 전용)",
                        Severity = (remoteAgentActive && (preset == HandoverPresetMode.RepairShopOutbound || preset == HandoverPresetMode.ResaleFactoryClean))
                            ? "Warning"
                            : "Ok",
                        Detail = remoteAgentActive
                            ? "출고·매각용 초기화 시 '원격 에이전트·포트(9874/9871) 자동 철수' 옵션을 확인하세요."
                            : "원격 에이전트 포트 및 백그라운드 서비스가 비활성 상태입니다."
                    }
                };

                int critCount = checks.Count(c => c.Severity == "Critical");
                int warnCount = checks.Count(c => c.Severity == "Warning");
                string overallLabel = critCount > 0 ? "권한 확인 필요" : (warnCount > 0 ? $"사전 유의 {warnCount}건" : "인수인계 준비 최상");
                string overallSummary =
                    $"UAC {(isAdmin ? "관리자" : "일반")} · 점유 세션 {loadedForeignSessions}개 · 잠금 프로세스 {activeLockers.Count}종 · Default 백업 {(hasDefaultBackup ? "보유" : "없음")}";

                return new HandoverReadinessReport
                {
                    EvaluatedAt = DateTime.Now,
                    IsAdministrator = isAdmin,
                    HasDefaultProfileBackup = hasDefaultBackup,
                    IsRemoteAgentRunning = remoteAgentActive,
                    LoadedForeignSessionsCount = loadedForeignSessions,
                    RunningLockingProcessesCount = activeLockers.Count,
                    OverallLabel = overallLabel,
                    OverallSummary = overallSummary,
                    Checks = checks
                };
            }).ConfigureAwait(false);
        }

        private static readonly Regex ValidLocalUsernameRegex = new(@"^[a-zA-Z0-9._-]{2,20}$", RegexOptions.Compiled);
        private static readonly HashSet<string> ReservedAccountNames = new(StringComparer.OrdinalIgnoreCase)
        {
            "Administrator", "DefaultAccount", "Guest", "WDAGUtilityAccount",
            "SYSTEM", "LocalService", "NetworkService", "Default", "Public", "All Users"
        };

        /// <summary>
        /// 새 로컬 Windows 사용자 계정 안전 생성 (현재 계정 유지 · 셸 우회 차단 · 암호 미보관)
        /// </summary>
        public static async Task<LocalAccountProvisionResult> ProvisionLocalHandoverAccountAsync(
            string username,
            string password,
            string? displayName = null,
            bool makeAdministrator = false,
            bool requirePasswordChangeAtNextLogon = true,
            Action<string>? logger = null)
        {
            return await Task.Run(() =>
            {
                string trimmedUser = (username ?? string.Empty).Trim();
                if (!ValidLocalUsernameRegex.IsMatch(trimmedUser) || trimmedUser.EndsWith(".", StringComparison.Ordinal))
                {
                    return new LocalAccountProvisionResult
                    {
                        Success = false,
                        Username = trimmedUser,
                        Message = "계정 이름은 영문·숫자·밑줄(_)·하이픈(-)·점(.) 조합 2~20자여야 합니다."
                    };
                }

                if (ReservedAccountNames.Contains(trimmedUser) ||
                    trimmedUser.Equals(Environment.UserName, StringComparison.OrdinalIgnoreCase))
                {
                    return new LocalAccountProvisionResult
                    {
                        Success = false,
                        Username = trimmedUser,
                        Message = "현재 로그인 계정이거나 Windows 예약 계정 이름은 사용할 수 없습니다."
                    };
                }

                if (string.IsNullOrEmpty(password) || password.Length < 6 || password.Length > 127 ||
                    password.IndexOfAny(new[] { '\r', '\n', '\0' }) >= 0)
                {
                    return new LocalAccountProvisionResult
                    {
                        Success = false,
                        Username = trimmedUser,
                        Message = "임시 비밀번호는 6~127자 범위여야 하며 제어 문자를 포함할 수 없습니다."
                    };
                }

                string cleanDisplayName = string.Concat((displayName ?? string.Empty).Trim()
                    .Where(ch => !char.IsControl(ch) && ch != '"' && ch != '&' && ch != '|' && ch != ';'));
                if (cleanDisplayName.Length > 48) cleanDisplayName = cleanDisplayName.Substring(0, 48);

                var (existsCode, _, _) = RunDirectProcessWithOutput("net.exe", new[] { "user", trimmedUser }, 5000);
                if (existsCode == 0)
                {
                    return new LocalAccountProvisionResult
                    {
                        Success = false,
                        Username = trimmedUser,
                        Message = $"'{trimmedUser}' 계정이 이미 이 PC에 존재합니다."
                    };
                }

                var args = new List<string>
                {
                    "user",
                    trimmedUser,
                    password,
                    "/add",
                    "/Y",
                    "/EXPIRES:NEVER",
                    requirePasswordChangeAtNextLogon ? "/LOGONPASSWORDCHG:YES" : "/LOGONPASSWORDCHG:NO"
                };

                if (!string.IsNullOrWhiteSpace(cleanDisplayName))
                {
                    args.Add($"/FULLNAME:{cleanDisplayName}");
                }

                var (addExit, addOut, addErr) = RunDirectProcessWithOutput("net.exe", args, 10000);
                if (addExit != 0)
                {
                    string reason = !string.IsNullOrWhiteSpace(addErr) ? addErr.Trim() : addOut.Trim();
                    if (reason.Length > 160) reason = reason.Substring(0, 160);
                    logger?.Invoke($"[Handover 계정 마법사 경고] '{trimmedUser}' 생성 실패 (Exit={addExit})");
                    return new LocalAccountProvisionResult
                    {
                        Success = false,
                        Username = trimmedUser,
                        DisplayName = cleanDisplayName,
                        Message = string.IsNullOrWhiteSpace(reason)
                            ? "Windows 계정 생성에 실패했습니다. 관리자 권한 실행 여부 및 암호 복잡성 정책을 확인하세요."
                            : $"계정 생성 실패: {reason}"
                    };
                }

                bool actuallyAdmin = false;
                string adminWarning = string.Empty;
                if (makeAdministrator)
                {
                    string adminGroupName = ResolveAdministratorsGroupName();
                    var (adminExit, adminOut, adminErr) = RunDirectProcessWithOutput("net.exe", new[] { "localgroup", adminGroupName, trimmedUser, "/add" }, 8000);
                    actuallyAdmin = adminExit == 0;
                    if (!actuallyAdmin)
                    {
                        string reason = !string.IsNullOrWhiteSpace(adminErr) ? adminErr.Trim() : adminOut.Trim();
                        if (reason.Length > 120) reason = reason.Substring(0, 120);
                        adminWarning = string.IsNullOrWhiteSpace(reason)
                            ? $"'{adminGroupName}' 그룹 편입에 실패했습니다 (Exit={adminExit})."
                            : $"'{adminGroupName}' 그룹 편입 실패: {reason}";
                        logger?.Invoke($"[Handover 계정 마법사 경고] '{trimmedUser}' 계정은 생성되었으나 관리자 권한 부여 실패 ({adminWarning})");
                    }
                }

                if (string.IsNullOrEmpty(adminWarning))
                {
                    logger?.Invoke($"[Handover 계정 마법사] 새 로컬 계정 '{trimmedUser}' ({(actuallyAdmin ? "관리자" : "표준 사용자")}) 준비 완료 (현재 계정 '{Environment.UserName}' 유지됨)");
                }

                string finalMessage = string.IsNullOrEmpty(adminWarning)
                    ? $"새 {(actuallyAdmin ? "관리자" : "표준 사용자")} 계정 '{trimmedUser}'이(가) 생성되었습니다. 현재 계정('{Environment.UserName}')은 그대로 유지됩니다."
                    : $"계정 '{trimmedUser}'이(가) 표준 사용자로 생성되었으나 관리자 권한 부여에 실패했습니다. ({adminWarning})";

                return new LocalAccountProvisionResult
                {
                    Success = true,
                    Username = trimmedUser,
                    DisplayName = string.IsNullOrWhiteSpace(cleanDisplayName) ? trimmedUser : cleanDisplayName,
                    IsAdministrator = actuallyAdmin,
                    CurrentAccountPreserved = true,
                    CreatedAt = DateTime.Now,
                    Message = finalMessage
                };
            }).ConfigureAwait(false);
        }

        /// <summary>
        /// 선택된 이전 사용자 프로필 + 앱/브라우저/자격증명 세션 일괄 소거, 잠금 항목 재부팅 삭제 예약 및 2차 검증 실행
        /// </summary>
        public static async Task<HandoverVerificationSummary> ExecuteHandoverPurgeAsync(
            IEnumerable<DetectedUserProfile> profiles,
            IEnumerable<DetectedSessionArtifact> artifacts,
            bool terminateProcessesBeforePurge = true,
            bool createSafepoint = true,
            Action<string>? logger = null,
            bool schedulePendingReboot = true,
            string presetUsed = nameof(HandoverPresetMode.PreviousUsersAndSessions),
            IProgress<HandoverProgressReport>? progress = null,
            bool includeWlanReset = true,
            string? provisionedAccountName = null,
            bool restartExplorerAfterOsReset = true,
            bool teardownRemoteAgent = false,
            bool runQuickMaintenance = false,
            bool skipAutostartWipe = false,
            bool logoffDisconnectedSessions = true,
            bool createSystemRestorePoint = false)
        {
            return await Task.Run(async () =>
            {
                var preDryRun = BuildDryRunReport(profiles, artifacts, presetUsed);
                var exclusions = HandoverPolicyService.LoadExclusions();
                var oneDriveRoots = GetOneDriveKnownFolderRoots();
                int excludedCount = artifacts.Count(a => a.IsExcludedByWhitelist || HandoverPolicyService.IsArtifactExcluded(a, exclusions, out _));

                var selectedProfiles = profiles
                    .Where(p => p.IsSelected && !p.IsSystemProtected && !p.IsCurrentSession && !HandoverPolicyService.IsPathExcluded(p.ProfilePath, exclusions, out _))
                    .ToList();
                var selectedArtifacts = artifacts
                    .Where(a => a.IsSelected && !a.IsProtected && !a.IsExcludedByWhitelist && !HandoverPolicyService.IsArtifactExcluded(a, exclusions, out _))
                    .ToList();

                long reclaimedBytes = 0;
                int purgedProfiles = 0;
                int purgedSessions = 0;
                bool hadUnresolvedErrors = false;
                bool osEnvResetPurged = false;
                var pendingRebootPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                var lockedHints = new List<string>();
                var snapshots = new List<HandoverPurgedItemSnapshot>();

                void EmitProgress(int step, string title, int pct, string item, string? log = null)
                {
                    if (!string.IsNullOrEmpty(log)) logger?.Invoke(log);
                    progress?.Report(new HandoverProgressReport
                    {
                        StepIndex = step,
                        StepTitle = title,
                        Percent = pct,
                        CurrentItemLabel = item,
                        LogLine = log
                    });
                }

                if (createSafepoint)
                {
                    EmitProgress(1, "Live Safepoint 스냅샷 백업", 8, "레지스트리 스냅샷", "[Handover Safepoint] 소거 전 레지스트리 세이프포인트 스냅샷 생성 중...");
                    var spRes = await LiveSafepointService.CreateSnapshotDetailedAsync("WinPurify Pro Fresh Handover Pre-Purge").ConfigureAwait(false);
                    EmitProgress(
                        1,
                        "Live Safepoint 스냅샷 백업",
                        12,
                        "스냅샷 결과 확인",
                        spRes.Success
                            ? $"[Handover Safepoint 완료] {spRes.Message} ({spRes.ElapsedMs}ms)"
                            : $"[Handover Safepoint 경고] {spRes.Message} ({spRes.ElapsedMs}ms) - 로컬 JSON 백업 유지 후 소거 진행");
                }

                if (createSystemRestorePoint)
                {
                    EmitProgress(1, "Windows VSS 복원 지점 생성", 14, "시스템 복원 지점", "[Handover VSS] 초기화 직전 Windows 시스템 복원 지점 생성 시도 중...");
                    var (rpSuccess, rpSeq, rpMsg) = NativeEngineService.TryCreateNativeRestorePoint($"WinPurify Pro Handover ({presetUsed})");
                    logger?.Invoke(rpSuccess
                        ? $"[Handover VSS 완료] 시스템 복원 지점 #{rpSeq} 생성됨 ({rpMsg})"
                        : $"[Handover VSS 안내] 시스템 복원 지점 생성 건너뜀 ({rpMsg})");
                }

                // 1. 잠금 프로세스 안전 해제 (자기·조상 트리·OS/셸 프로세스 철저 보호)
                if (terminateProcessesBeforePurge)
                {
                    EmitProgress(1, "잠금 프로세스 안전 해제", 16, "브라우저·메신저·개발도구 종료", "[Handover Step 1/4] 파일·세션 잠금 해제를 위한 비보호 연관 프로세스 안전 종료 중...");
                    var procNames = selectedArtifacts
                        .SelectMany(a => a.AssociatedProcessNames)
                        .Distinct(StringComparer.OrdinalIgnoreCase)
                        .ToList();

                    ProcessSafetyHelper.SafeTerminateProcessesByNames(procNames, logger);
                    await Task.Delay(250).ConfigureAwait(false);
                }
                else
                {
                    EmitProgress(1, "잠금 프로세스 확인 생략", 16, "사용자 옵션", "[Handover Step 1/4] 프로세스 선종료 옵션이 꺼져 있어 직접 소거로 진행합니다.");
                }

                // 2. 선택된 앱/브라우저 다중 프로필/자격증명/개인폴더 소거
                int totalArts = Math.Max(1, selectedArtifacts.Count);
                EmitProgress(2, "앱·브라우저·자격증명 소거", 20, $"{selectedArtifacts.Count}개 영역", $"[Handover Step 2/4] 선택된 세션·앱 데이터 {selectedArtifacts.Count}개 영역 소거 시작...");
                for (int idx = 0; idx < selectedArtifacts.Count; idx++)
                {
                    var artifact = selectedArtifacts[idx];
                    int pct = 20 + (int)((idx + 1) * 45.0 / totalArts);
                    EmitProgress(2, "앱·브라우저·자격증명 소거", pct, artifact.Title);
                    artifact.StatusText = "소거 중...";
                    artifact.PendingRebootPaths.Clear();
                    var artifactLockedPaths = new List<string>();
                    long itemBytes = artifact.EstimatedBytes;
                    string pathsSummary = artifact.TargetPathsSummary;

                    try
                    {
                        if (artifact.DomainCategory == HandoverDomainCategory.PersonalFolder)
                        {
                            foreach (var dir in artifact.MatchedPaths)
                            {
                                if (IsPathProtected(dir) || HandoverPolicyService.IsPathExcluded(dir, exclusions, out _)) continue;
                                if (IsReparsePointPath(dir) || IsInsideOneDriveSyncRoot(dir, oneDriveRoots))
                                {
                                    logger?.Invoke($"[Handover 클라우드 보호] OneDrive 동기화 또는 ReparsePoint 폴더 보호로 건너뜀: {dir}");
                                    continue;
                                }
                                if (Directory.Exists(dir))
                                {
                                    EmptyDirectoryContentsPreservingRoot(dir, artifactLockedPaths);
                                }
                            }
                        }
                        else
                        {
                            bool isOsEnvArtifact = artifact.ArtifactId.Equals("os-environment-reset", StringComparison.OrdinalIgnoreCase);
                            foreach (var targetPath in artifact.MatchedPaths)
                            {
                                if (IsPathProtected(targetPath) || HandoverPolicyService.IsPathExcluded(targetPath, exclusions, out _)) continue;
                                if (isOsEnvArtifact && skipAutostartWipe &&
                                    targetPath.IndexOf(@"\Start Menu\Programs\Startup", StringComparison.OrdinalIgnoreCase) >= 0)
                                {
                                    continue;
                                }
                                if (File.Exists(targetPath))
                                {
                                    if (!NativeEngineService.TryUnlockAndDelete(targetPath, terminateProcessesBeforePurge) && File.Exists(targetPath))
                                    {
                                        artifactLockedPaths.Add(targetPath);
                                    }
                                }
                                else if (Directory.Exists(targetPath))
                                {
                                    ForceDeleteDirectory(targetPath, terminateProcessesBeforePurge, artifactLockedPaths);
                                }
                            }
                        }

                        if (artifact.CredentialKeywords.Count > 0)
                        {
                            if (artifact.CredentialKeywords.Contains("*"))
                            {
                                NativeEngineService.TryPurifyCredentials("all");
                                DeleteCredentialsByKeywords(Array.Empty<string>(), deleteAllGeneric: true);
                            }
                            else
                            {
                                foreach (var kw in artifact.CredentialKeywords)
                                {
                                    NativeEngineService.TryPurifyCredentials(kw);
                                }
                                DeleteCredentialsByKeywords(artifact.CredentialKeywords, deleteAllGeneric: false);
                            }
                        }

                        foreach (var cmd in artifact.RegistryDeleteCommands)
                        {
                            ExecuteCleanupRuleWithoutShell(cmd);
                        }

                        if (artifact.ArtifactId.Equals("os-environment-reset", StringComparison.OrdinalIgnoreCase))
                        {
                            if (!skipAutostartWipe)
                            {
                                ClearNonProtectedAutostartRegistryValues(logger);
                            }
                            else
                            {
                                logger?.Invoke("[Handover 공용 보호] 공용·교육장/키오스크 유지를 위해 HKCU Run 및 Startup 자동실행 항목은 보존합니다.");
                            }
                            ClearClipboardNative();
                            RefreshShellIcons();
                            osEnvResetPurged = true;
                        }
                        else if (artifact.ArtifactId.Equals("os-network-wifi-profiles", StringComparison.OrdinalIgnoreCase))
                        {
                            RunDirectProcess("net.exe", new[] { "use", "*", "/delete", "/y" });
                            if (includeWlanReset)
                            {
                                DeleteAllWlanProfiles(logger);
                            }
                            else
                            {
                                logger?.Invoke("[Handover 네트워크 보호] 사내·공용 Wi-Fi 유지를 위해 저장된 WLAN 프로파일은 보존했습니다.");
                            }
                        }

                        int scheduledForArtifact = 0;
                        int unscheduledForArtifact = 0;
                        foreach (var locked in artifactLockedPaths.Distinct(StringComparer.OrdinalIgnoreCase))
                        {
                            if (schedulePendingReboot && HandoverPolicyService.SchedulePendingFileDelete(locked, out var norm))
                            {
                                pendingRebootPaths.Add(norm);
                                artifact.PendingRebootPaths.Add(norm);
                                scheduledForArtifact++;
                            }
                            else
                            {
                                unscheduledForArtifact++;
                            }
                        }

                        if (artifactLockedPaths.Count > 0)
                        {
                            string runningProcs = FindRunningAssociatedProcesses(artifact.AssociatedProcessNames);
                            string hint = string.IsNullOrEmpty(runningProcs)
                                ? $"{artifact.Title}: 시스템 서비스/커널 핸들 잠금 ({artifactLockedPaths.Count}건)"
                                : $"{artifact.Title}: 실행 중 프로세스({runningProcs}) 점유";
                            artifact.LockedHints = hint;
                            lockedHints.Add(hint);
                        }

                        artifact.IsSelected = false;

                        if (artifactLockedPaths.Count == 0)
                        {
                            reclaimedBytes += itemBytes;
                            purgedSessions++;
                            artifact.DetectedCount = 0;
                            artifact.EstimatedBytes = 0;
                            artifact.MatchedPaths.Clear();
                            artifact.StatusText = "소거 완료";
                            logger?.Invoke($"[Handover 완료] {artifact.Title}");
                            snapshots.Add(new HandoverPurgedItemSnapshot { Title = artifact.Title, Category = artifact.CategoryLabel, EstimatedBytes = itemBytes, Status = "소거 완료", PathsSummary = pathsSummary });
                        }
                        else if (unscheduledForArtifact == 0 && scheduledForArtifact > 0)
                        {
                            reclaimedBytes += itemBytes;
                            purgedSessions++;
                            artifact.StatusText = $"재부팅 삭제 예약 ({scheduledForArtifact}건)";
                            logger?.Invoke($"[Handover 재부팅 예약] {artifact.Title}: 잠금 {scheduledForArtifact}건을 PendingFileRenameOperations로 예약했습니다.");
                            snapshots.Add(new HandoverPurgedItemSnapshot { Title = artifact.Title, Category = artifact.CategoryLabel, EstimatedBytes = itemBytes, Status = $"재부팅 예약 ({scheduledForArtifact}건)", PathsSummary = pathsSummary });
                        }
                        else
                        {
                            hadUnresolvedErrors = true;
                            artifact.StatusText = "일부 잠금 항목 확인 필요";
                            logger?.Invoke($"[Handover 경고] {artifact.Title}: 일부 파일이 잠겨 있어 완전히 삭제되지 않았습니다.");
                            snapshots.Add(new HandoverPurgedItemSnapshot { Title = artifact.Title, Category = artifact.CategoryLabel, EstimatedBytes = 0, Status = "일부 잠금 잔존", PathsSummary = pathsSummary });
                        }
                    }
                    catch (Exception ex)
                    {
                        hadUnresolvedErrors = true;
                        artifact.StatusText = $"일부 오류: {ex.Message}";
                        logger?.Invoke($"[Handover 경고] {artifact.Title} 처리 중 예외: {ex.Message}");
                        snapshots.Add(new HandoverPurgedItemSnapshot { Title = artifact.Title, Category = artifact.CategoryLabel, EstimatedBytes = itemBytes, Status = $"오류: {ex.Message}", PathsSummary = pathsSummary });
                    }
                }

                // 3. 비활성 이전 Windows 사용자 프로필 및 SID 레지스트리 완전 제거
                int totalProfs = Math.Max(1, selectedProfiles.Count);
                EmitProgress(3, "이전 사용자 프로필·SID 제거", 68, $"{selectedProfiles.Count}개 계정", $"[Handover Step 3/4] 이전 Windows 사용자 프로필 {selectedProfiles.Count}개 제거 중...");
                for (int idx = 0; idx < selectedProfiles.Count; idx++)
                {
                    var profile = selectedProfiles[idx];
                    if (IsPathProtected(profile.ProfilePath) || profile.IsCurrentSession) continue;

                    int pct = 68 + (int)((idx + 1) * 20.0 / totalProfs);
                    EmitProgress(3, "이전 사용자 프로필·SID 제거", pct, profile.Username);
                    profile.StatusText = "프로필 제거 중...";
                    var profileLocked = new List<string>();
                    long profBytes = profile.EstimatedBytes;

                    try
                    {
                        if (logoffDisconnectedSessions && profile.ActiveWindowsSessionId.HasValue && !profile.IsCurrentSession)
                        {
                            int sidId = profile.ActiveWindowsSessionId.Value;
                            if (ProcessSafetyHelper.SafeLogoffDisconnectedSession(sidId, profile.Username, logger))
                            {
                                await Task.Delay(400).ConfigureAwait(false);
                            }
                        }

                        if (!string.IsNullOrWhiteSpace(profile.Sid) && StrictDomainSidRegex.IsMatch(profile.Sid))
                        {
                            RunDirectProcess("reg.exe", new[] { "unload", $@"HKU\{profile.Sid}" });
                            RunDirectProcess("reg.exe", new[] { "unload", $@"HKU\{profile.Sid}_Classes" });

                            bool deletedViaApi = false;
                            try
                            {
                                deletedViaApi = DeleteProfileW(profile.Sid, profile.ProfilePath, null);
                            }
                            catch { }

                            if (!deletedViaApi)
                            {
                                RunDirectProcess("powershell.exe", new[]
                                {
                                    "-NoProfile",
                                    "-Command",
                                    $"Get-CimInstance Win32_UserProfile | Where-Object {{ $_.SID -eq '{profile.Sid}' -and -not $_.Special -and -not $_.Loaded }} | Remove-CimInstance -ErrorAction SilentlyContinue"
                                });
                            }
                        }

                        bool dirClean = true;
                        if (Directory.Exists(profile.ProfilePath) && !IsPathProtected(profile.ProfilePath))
                        {
                            dirClean = ForceDeleteDirectory(profile.ProfilePath, terminateProcessesBeforePurge, profileLocked);
                        }

                        if (dirClean && !Directory.Exists(profile.ProfilePath))
                        {
                            reclaimedBytes += profBytes;
                            purgedProfiles++;
                            profile.EstimatedBytes = 0;
                            profile.IsSelected = false;
                            profile.StatusText = "완전 제거됨";
                            logger?.Invoke($"[Handover 프로필 제거] '{profile.Username}' ({profile.ProfilePath}) 소거 완료");
                            snapshots.Add(new HandoverPurgedItemSnapshot { Title = $"Windows 프로필: {profile.Username}", Category = "사용자 프로필", EstimatedBytes = profBytes, Status = "완전 제거됨", PathsSummary = profile.ProfilePath });
                        }
                        else
                        {
                            int queued = 0;
                            if (schedulePendingReboot)
                            {
                                foreach (var lp in profileLocked.Distinct(StringComparer.OrdinalIgnoreCase))
                                {
                                    if (HandoverPolicyService.SchedulePendingFileDelete(lp, out var norm))
                                    {
                                        pendingRebootPaths.Add(norm);
                                        queued++;
                                    }
                                }
                                if (Directory.Exists(profile.ProfilePath) && HandoverPolicyService.SchedulePendingFileDelete(profile.ProfilePath, out var normDir))
                                {
                                    pendingRebootPaths.Add(normDir);
                                    queued++;
                                }
                            }

                            profile.IsSelected = false;
                            if (queued > 0)
                            {
                                profile.PendingRebootScheduled = true;
                                profile.StatusText = $"재부팅 삭제 예약 ({queued}건)";
                                purgedProfiles++;
                                reclaimedBytes += profBytes;
                                lockedHints.Add($"프로필 '{profile.Username}': 잠금 파일 {queued}건 재부팅 시 자동 삭제 예약됨");
                                logger?.Invoke($"[Handover 재부팅 예약] 프로필 '{profile.Username}' 잠금 항목 {queued}건을 재부팅 삭제 대기열에 등록했습니다.");
                                snapshots.Add(new HandoverPurgedItemSnapshot { Title = $"Windows 프로필: {profile.Username}", Category = "사용자 프로필", EstimatedBytes = profBytes, Status = $"재부팅 예약 ({queued}건)", PathsSummary = profile.ProfilePath });
                            }
                            else
                            {
                                hadUnresolvedErrors = true;
                                profile.StatusText = "일부 파일 잠김 (수동 확인 필요)";
                                logger?.Invoke($"[Handover 경고] 프로필 '{profile.Username}' 일부 파일이 잠겨 남아 있습니다.");
                                snapshots.Add(new HandoverPurgedItemSnapshot { Title = $"Windows 프로필: {profile.Username}", Category = "사용자 프로필", EstimatedBytes = 0, Status = "일부 파일 잠김", PathsSummary = profile.ProfilePath });
                            }
                        }
                    }
                    catch (Exception ex)
                    {
                        hadUnresolvedErrors = true;
                        profile.StatusText = $"제거 오류: {ex.Message}";
                        logger?.Invoke($"[Handover 경고] 프로필 '{profile.Username}' 제거 실패: {ex.Message}");
                    }
                }

                // 3-1. 제거된 브라우저/프로필 관련 고립 바로가기 및 PWA 웹앱 아이콘 후처리 정리 + 셸 아이콘 캐시 갱신
                try
                {
                    bool purgedAnyBrowser = selectedArtifacts.Any(a => a.ArtifactId.StartsWith("browser-", StringComparison.OrdinalIgnoreCase));
                    bool purgedShortcutsArt = selectedArtifacts.Any(a => a.ArtifactId.Equals("os-shortcuts-cleanup", StringComparison.OrdinalIgnoreCase));
                    if (purgedAnyBrowser || selectedProfiles.Count > 0 || purgedShortcutsArt)
                    {
                        var browserTokens = new List<string>();
                        if (selectedArtifacts.Any(a => a.ArtifactId == "browser-chrome")) browserTokens.Add("chrome");
                        if (selectedArtifacts.Any(a => a.ArtifactId == "browser-edge")) browserTokens.Add("msedge");
                        if (selectedArtifacts.Any(a => a.ArtifactId == "browser-edge")) browserTokens.Add("edge");
                        if (selectedArtifacts.Any(a => a.ArtifactId == "browser-whale")) browserTokens.Add("whale");
                        if (selectedArtifacts.Any(a => a.ArtifactId == "browser-brave")) browserTokens.Add("brave");

                        var activeRoots = profiles
                            .Where(p => !p.IsSystemProtected && Directory.Exists(p.ProfilePath))
                            .Select(p => p.ProfilePath)
                            .Distinct(StringComparer.OrdinalIgnoreCase)
                            .ToList();

                        var orphanShortcuts = await FindLeftoverShortcutPathsAsync(
                            activeRoots,
                            browserTokens.Count > 0 ? browserTokens : null,
                            selectedProfiles.Select(p => p.ProfilePath),
                            includeGlobalPwaAndUrlSweep: purgedShortcutsArt).ConfigureAwait(false);

                        int cleanedLnk = 0;
                        foreach (var sp in orphanShortcuts)
                        {
                            if (IsPathProtected(sp) || HandoverPolicyService.IsPathExcluded(sp, exclusions, out _)) continue;
                            if (File.Exists(sp))
                            {
                                if (NativeEngineService.TryUnlockAndDelete(sp, false)) cleanedLnk++;
                            }
                            else if (Directory.Exists(sp))
                            {
                                if (ForceDeleteDirectory(sp, false)) cleanedLnk++;
                            }
                        }
                        if (cleanedLnk > 0)
                        {
                            logger?.Invoke($"[Handover 바로가기 정리] 제거된 프로필/웹앱 관련 고립 바로가기 {cleanedLnk}건 추가 정리 완료");
                        }
                        RefreshShellIcons();
                    }
                }
                catch { }

                // 3-2. OS 환경 초기화가 포함된 경우 Explorer 셸을 안전하게 재시작하여 작업표시줄/시작메뉴/CloudStore 변경사항 즉시 반영
                if (osEnvResetPurged && restartExplorerAfterOsReset)
                {
                    RestartExplorerSafely(logger);
                }

                // 3-3. 출고·공용·매각 프리셋 옵션 활성화 시 휴지통·DNS 캐시·Temp 임시 파일 고속 정리 연계
                if (runQuickMaintenance)
                {
                    EmitProgress(3, "Temp·휴지통·DNS 고속 정리", 90, "임시 파일 · 휴지통 · DNS", "[Handover Step 3-3] 휴지통 비우기 · DNS 캐시 플러시 · Temp 임시 파일 고속 정리 실행 중...");
                    try
                    {
                        NativeEngineService.TryExecuteQuickMaintenance(1);
                        NativeEngineService.TryExecuteQuickMaintenance(2);
                        NativeEngineService.TryExecuteQuickMaintenance(3);

                        string winTemp = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "Temp");
                        if (Directory.Exists(winTemp) && !IsReparsePointPath(winTemp))
                        {
                            foreach (var wf in Directory.EnumerateFiles(winTemp))
                            {
                                string wfName = Path.GetFileName(wf);
                                if (wfName.Contains("winpurify", StringComparison.OrdinalIgnoreCase) || IsPathProtected(wf) || IsReparsePointPath(wf)) continue;
                                try { File.SetAttributes(wf, FileAttributes.Normal); File.Delete(wf); } catch { }
                            }
                            foreach (var wd in Directory.EnumerateDirectories(winTemp))
                            {
                                string wdName = Path.GetFileName(wd);
                                if (wdName.Equals(".net", StringComparison.OrdinalIgnoreCase) ||
                                    wdName.Contains("winpurify", StringComparison.OrdinalIgnoreCase) ||
                                    IsPathProtected(wd) || IsReparsePointPath(wd))
                                {
                                    continue;
                                }
                                try { ForceDeleteDirectory(wd, terminateLockers: false); } catch { }
                            }
                        }
                        logger?.Invoke("[Handover 고속 유지보수] 휴지통 비우기 · DNS 캐시 플러시 · 사용자/시스템 Temp 정리를 완료했습니다.");
                    }
                    catch (Exception ex)
                    {
                        logger?.Invoke($"[Handover 고속 유지보수 경고] 일부 Temp 정리 건너뜀: {ex.Message}");
                    }
                }

                // 4. 2차 무결성 검증 재스캔 (디스크 및 자격 증명 실제 재확인)
                EmitProgress(4, "2차 무결성 검증 재스캔", 92, "잔여 흔적 교차 확인", "[Handover Step 4/4] 2차 무결성 검증 재스캔 실행 중...");
                var postProfiles = await ScanUserProfilesAsync(null).ConfigureAwait(false);
                var postArtifacts = await ScanSessionArtifactsAsync(postProfiles, null).ConfigureAwait(false);

                var selectedProfilePaths = new HashSet<string>(selectedProfiles.Select(p => p.ProfilePath), StringComparer.OrdinalIgnoreCase);
                int remainingSelectedProfiles = postProfiles.Count(p => selectedProfilePaths.Contains(p.ProfilePath));
                int remainingPrev = postProfiles.Count(p => !p.IsSystemProtected && !p.IsCurrentSession);

                var postArtifactMap = postArtifacts.ToDictionary(a => a.ArtifactId, StringComparer.OrdinalIgnoreCase);

                int remainingSessions = 0;
                foreach (var art in selectedArtifacts)
                {
                    if (art.DomainCategory == HandoverDomainCategory.PersonalFolder) continue;
                    if (!postArtifactMap.TryGetValue(art.ArtifactId, out var rescanned) || rescanned.IsExcludedByWhitelist) continue;

                    // Wi-Fi 보존 모드(!includeWlanReset)에서는 WLAN 프로파일 개수가 남는 것이 정상이므로 연결 파일(.rdp/.pbk) 잔여분만 검증
                    if (!includeWlanReset && art.ArtifactId.Equals("os-network-wifi-profiles", StringComparison.OrdinalIgnoreCase))
                    {
                        if (rescanned.MatchedPaths.Count > 0)
                        {
                            remainingSessions++;
                            art.DetectedCount = rescanned.MatchedPaths.Count;
                            art.EstimatedBytes = rescanned.EstimatedBytes;
                            art.MatchedPaths = rescanned.MatchedPaths;
                            if (art.PendingRebootPaths.Count == 0)
                            {
                                art.StatusText = $"연결 파일 잔여 {rescanned.MatchedPaths.Count}건 확인";
                            }
                        }
                        else
                        {
                            art.DetectedCount = 0;
                            art.EstimatedBytes = 0;
                            art.MatchedPaths.Clear();
                            art.StatusText = "연결 파일 소거 완료 (Wi-Fi 보존)";
                        }
                        continue;
                    }

                    // 공용 Startup 보존 모드(skipAutostartWipe)에서는 Startup 폴더 및 HKCU Run 항목 잔여를 정상 보존으로 처리
                    if (skipAutostartWipe && art.ArtifactId.Equals("os-environment-reset", StringComparison.OrdinalIgnoreCase))
                    {
                        var remainingNonStartupPaths = rescanned.MatchedPaths
                            .Where(p => p.IndexOf(@"\Start Menu\Programs\Startup", StringComparison.OrdinalIgnoreCase) < 0)
                            .ToList();
                        int remainingEnvKeys = CountExistingEnvironmentRegKeys();
                        int effectiveRemaining = remainingNonStartupPaths.Count + remainingEnvKeys;
                        if (effectiveRemaining > 0)
                        {
                            remainingSessions++;
                            art.DetectedCount = effectiveRemaining;
                            art.MatchedPaths = remainingNonStartupPaths;
                            if (art.PendingRebootPaths.Count == 0)
                            {
                                art.StatusText = $"잔여 OS 흔적 {effectiveRemaining}건 확인";
                            }
                        }
                        else
                        {
                            art.DetectedCount = 0;
                            art.EstimatedBytes = 0;
                            art.MatchedPaths.Clear();
                            art.StatusText = "OS 활동기록·알림 초기화 (Startup 보존)";
                        }
                        continue;
                    }

                    if (rescanned.DetectedCount > 0)
                    {
                        remainingSessions++;
                        art.DetectedCount = rescanned.DetectedCount;
                        art.EstimatedBytes = rescanned.EstimatedBytes;
                        art.MatchedPaths = rescanned.MatchedPaths;
                        if (art.PendingRebootPaths.Count == 0)
                        {
                            art.StatusText = $"잔여 항목 {rescanned.DetectedCount}건 확인";
                        }
                    }
                }

                bool remainingPersonal = selectedArtifacts.Any(a => a.DomainCategory == HandoverDomainCategory.PersonalFolder)
                    && postArtifactMap.TryGetValue("current-personal-folders", out var postPersonal)
                    && !postPersonal.IsExcludedByWhitelist
                    && postPersonal.DetectedCount > 0;

                bool hasPendingReboot = pendingRebootPaths.Count > 0;
                bool cleanVerified = remainingSelectedProfiles == 0 && remainingSessions == 0 && !remainingPersonal && !hadUnresolvedErrors && !hasPendingReboot;

                int cleanlinessScore = cleanVerified
                    ? 100
                    : Math.Clamp(
                        100
                        - (remainingSelectedProfiles * 20)
                        - (remainingSessions * 10)
                        - (remainingPersonal ? 15 : 0)
                        - (hadUnresolvedErrors ? 15 : 0)
                        - Math.Min(20, pendingRebootPaths.Count * 5),
                        10,
                        99);

                string summaryMsg;
                if (cleanVerified)
                {
                    summaryMsg = $"새 사용자 환경 인수인계 검증 완료 (청정도 {cleanlinessScore}점): 프로필 {purgedProfiles}개 · 세션 {purgedSessions}건 소거 ({DetectedUserProfile.FormatBytes(reclaimedBytes)} 확보 · 예외 보존 {excludedCount}건)";
                }
                else if (hasPendingReboot && !hadUnresolvedErrors)
                {
                    summaryMsg = $"초기화 및 재부팅 자동 소거 예약 완료 (청정도 {cleanlinessScore}점): 프로필 {purgedProfiles}개 · 세션 {purgedSessions}건 처리, 잠금 {pendingRebootPaths.Count}건 재부팅 시 자동 제거 대기";
                }
                else
                {
                    summaryMsg = $"인수인계 정화 완료 (청정도 {cleanlinessScore}점 · 확인 필요): 미제거 선택 프로필 {remainingSelectedProfiles}개 · 잔여 세션 {remainingSessions}건 · 재부팅 예약 {pendingRebootPaths.Count}건";
                }

                if (teardownRemoteAgent)
                {
                    await TeardownBenchRemoteAgentAsync(logger).ConfigureAwait(false);
                }

                EmitProgress(4, "검증 완료", 100, "완료", $"[Handover 검증] {summaryMsg}");

                var finalSummary = new HandoverVerificationSummary
                {
                    CompletedAt = DateTime.Now,
                    MachineName = Environment.MachineName,
                    OperatorUser = Environment.UserName,
                    PresetUsed = presetUsed,
                    PurgedProfilesCount = purgedProfiles,
                    PurgedSessionsCount = purgedSessions,
                    ReclaimedBytes = reclaimedBytes,
                    RemainingPreviousProfiles = remainingPrev,
                    RemainingActiveSessions = remainingSessions,
                    ExcludedItemsCount = excludedCount,
                    DryRunPlannedCount = preDryRun.PlannedTargets.Count,
                    DryRunEstimatedBytes = preDryRun.EstimatedReclaimBytes,
                    ProvisionedAccountName = (provisionedAccountName ?? string.Empty).Trim(),
                    CleanlinessScore = cleanlinessScore,
                    IsCleanHandoverVerified = cleanVerified,
                    SummaryMessage = summaryMsg,
                    PendingRebootPaths = pendingRebootPaths.OrderBy(p => p).ToList(),
                    LockedProcessHints = lockedHints.Distinct().ToList(),
                    PurgedItemsSnapshot = snapshots
                };
                HandoverPolicyService.EnsureVerificationDigest(finalSummary);
                return finalSummary;
            }).ConfigureAwait(false);
        }

        /// <summary>
        /// 무인 CLI 인수인계 모드 (--handover-auto / --zero-trace) 실행 엔트리
        /// </summary>
        public static async Task<int> ExecuteHeadlessHandoverAsync(string[] args)
        {
            var preset = HandoverPresetMode.PreviousUsersAndSessions;
            string? customPresetName = null;
            bool? overrideWlan = null;
            bool? overrideSafepoint = null;
            bool? overrideRestartExplorer = null;
            bool? overrideTeardown = null;
            bool? overrideQuickMaintenance = null;
            bool? overrideSkipAutostart = null;
            bool? overrideLogoffDisconnected = null;
            bool? overrideRestorePoint = null;

            foreach (string arg in args)
            {
                if (arg.Equals("--sessions-only", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.SessionsOnly;
                }
                else if (arg.Equals("--full-reset", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.FullMachineReset;
                }
                else if (arg.Equals("--corporate-transfer", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.CorporateTransfer;
                }
                else if (arg.Equals("--classroom-reset", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.SharedClassroomReset;
                }
                else if (arg.Equals("--repair-outbound", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.RepairShopOutbound;
                }
                else if (arg.Equals("--dev-focus", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.DevCredentialFocus;
                }
                else if (arg.Equals("--resale-clean", StringComparison.OrdinalIgnoreCase))
                {
                    preset = HandoverPresetMode.ResaleFactoryClean;
                }
                else if (arg.StartsWith("--preset=", StringComparison.OrdinalIgnoreCase))
                {
                    string val = arg.Substring("--preset=".Length).Trim().Trim('"');
                    if (Enum.TryParse<HandoverPresetMode>(val, true, out var parsed))
                    {
                        preset = parsed;
                    }
                    else
                    {
                        customPresetName = val;
                    }
                }
                else if (arg.StartsWith("--custom-preset=", StringComparison.OrdinalIgnoreCase))
                {
                    customPresetName = arg.Substring("--custom-preset=".Length).Trim().Trim('"');
                }
                else if (arg.Equals("--include-wlan", StringComparison.OrdinalIgnoreCase)) overrideWlan = true;
                else if (arg.Equals("--keep-wlan", StringComparison.OrdinalIgnoreCase)) overrideWlan = false;
                else if (arg.Equals("--no-safepoint", StringComparison.OrdinalIgnoreCase)) overrideSafepoint = false;
                else if (arg.Equals("--restart-explorer", StringComparison.OrdinalIgnoreCase)) overrideRestartExplorer = true;
                else if (arg.Equals("--no-restart-explorer", StringComparison.OrdinalIgnoreCase)) overrideRestartExplorer = false;
                else if (arg.Equals("--teardown-remote", StringComparison.OrdinalIgnoreCase)) overrideTeardown = true;
                else if (arg.Equals("--keep-remote", StringComparison.OrdinalIgnoreCase)) overrideTeardown = false;
                else if (arg.Equals("--quick-maintenance", StringComparison.OrdinalIgnoreCase)) overrideQuickMaintenance = true;
                else if (arg.Equals("--no-quick-maintenance", StringComparison.OrdinalIgnoreCase)) overrideQuickMaintenance = false;
                else if (arg.Equals("--skip-autostart", StringComparison.OrdinalIgnoreCase)) overrideSkipAutostart = true;
                else if (arg.Equals("--wipe-autostart", StringComparison.OrdinalIgnoreCase)) overrideSkipAutostart = false;
                else if (arg.Equals("--logoff-disconnected", StringComparison.OrdinalIgnoreCase)) overrideLogoffDisconnected = true;
                else if (arg.Equals("--no-logoff-disconnected", StringComparison.OrdinalIgnoreCase)) overrideLogoffDisconnected = false;
                else if (arg.Equals("--restore-point", StringComparison.OrdinalIgnoreCase)) overrideRestorePoint = true;
                else if (arg.Equals("--no-restore-point", StringComparison.OrdinalIgnoreCase)) overrideRestorePoint = false;
            }

            var customPreset = !string.IsNullOrWhiteSpace(customPresetName)
                ? HandoverPolicyService.FindCustomPresetByName(customPresetName)
                : null;

            if (!string.IsNullOrWhiteSpace(customPresetName) && customPreset == null)
            {
                LoggerService.Instance.LogMain($"[Headless Handover 경고] 사용자 정의 프리셋 '{customPresetName}'을(를) 찾을 수 없어 기본 프리셋({preset})으로 대체합니다.");
            }

            var execOpts = customPreset != null
                ? customPreset.ExecutionOptions.Clone()
                : GetDefaultExecutionOptions(preset);

            if (overrideWlan.HasValue) execOpts.IncludeWlanReset = overrideWlan.Value;
            if (overrideSafepoint.HasValue) execOpts.CreateSafepoint = overrideSafepoint.Value;
            if (overrideRestartExplorer.HasValue) execOpts.RestartExplorer = overrideRestartExplorer.Value;
            if (overrideTeardown.HasValue) execOpts.TeardownRemoteAgent = overrideTeardown.Value;
            if (overrideQuickMaintenance.HasValue) execOpts.RunQuickMaintenance = overrideQuickMaintenance.Value;
            if (overrideSkipAutostart.HasValue) execOpts.SkipAutostartWipe = overrideSkipAutostart.Value;
            if (overrideLogoffDisconnected.HasValue) execOpts.LogoffDisconnectedSessions = overrideLogoffDisconnected.Value;
            if (overrideRestorePoint.HasValue) execOpts.CreateSystemRestorePoint = overrideRestorePoint.Value;

            string presetLabel = customPreset != null ? $"Custom:{customPreset.Name}" : preset.ToString();
            LoggerService.Instance.LogMain($"[Headless Handover] 자동 클린 인수인계 시작 (Preset: {presetLabel}, WLAN: {execOpts.IncludeWlanReset}, QuickMaint: {execOpts.RunQuickMaintenance}, SkipAutostart: {execOpts.SkipAutostartWipe}, LogoffDisc: {execOpts.LogoffDisconnectedSessions}, RestorePoint: {execOpts.CreateSystemRestorePoint}, ExplorerRestart: {execOpts.RestartExplorer}, TeardownRemote: {execOpts.TeardownRemoteAgent})");

            var profiles = await ScanUserProfilesAsync(m => LoggerService.Instance.LogMain(m)).ConfigureAwait(false);
            var artifacts = await ScanSessionArtifactsAsync(profiles, m => LoggerService.Instance.LogMain(m)).ConfigureAwait(false);
            if (customPreset != null)
            {
                ApplyCustomHandoverPreset(profiles, artifacts, customPreset);
            }
            else
            {
                ApplyHandoverPreset(profiles, artifacts, preset);
            }

            var headlessSw = Stopwatch.StartNew();
            var summary = await ExecuteHandoverPurgeAsync(
                profiles,
                artifacts,
                terminateProcessesBeforePurge: execOpts.TerminateProcesses,
                createSafepoint: execOpts.CreateSafepoint,
                logger: m => LoggerService.Instance.LogMain(m),
                schedulePendingReboot: execOpts.SchedulePendingReboot,
                presetUsed: presetLabel,
                includeWlanReset: execOpts.IncludeWlanReset,
                restartExplorerAfterOsReset: execOpts.RestartExplorer,
                teardownRemoteAgent: execOpts.TeardownRemoteAgent,
                runQuickMaintenance: execOpts.RunQuickMaintenance,
                skipAutostartWipe: execOpts.SkipAutostartWipe,
                logoffDisconnectedSessions: execOpts.LogoffDisconnectedSessions,
                createSystemRestorePoint: execOpts.CreateSystemRestorePoint
            ).ConfigureAwait(false);
            headlessSw.Stop();

            try
            {
                string optsDesc = $"CLI 무인 실행 · Wi-Fi {(execOpts.IncludeWlanReset ? "소거" : "유지")} · Startup {(execOpts.SkipAutostartWipe ? "보존" : "정리")} · Temp {(execOpts.RunQuickMaintenance ? "정리" : "생략")} · 청정도 {summary.CleanlinessScore}점";
                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromHandoverSummary(
                    summary,
                    headlessSw.ElapsedMilliseconds,
                    optsDesc,
                    execOpts.CreateSafepoint ? LiveSafepointService.GetLatestSafepoint()?.Id : null));
            }
            catch { }

            LoggerService.Instance.LogMain($"[Headless Handover 완료] {summary.SummaryMessage}");
            return summary.IsCleanHandoverVerified || summary.HasPendingReboot ? 0 : 2;
        }

        // ====================================================================
        // Internal Win32 / Filesystem / Registry Helpers
        // ====================================================================

        private static Dictionary<string, (int SessionId, string State)> EnumerateForeignWindowsSessions()
        {
            return ProcessSafetyHelper.EnumerateForeignDisconnectedSessions();
        }

        private static string? TryResolveAccountNameFromSid(string sidString)
        {
            try
            {
                var sid = new SecurityIdentifier(sidString);
                var ntAccount = sid.Translate(typeof(NTAccount)) as NTAccount;
                return ntAccount?.Value;
            }
            catch
            {
                return null;
            }
        }

        private static string DetermineAccountType(string sid, string username)
        {
            if (ProtectedSystemSids.Contains(sid)) return "OS 시스템 서비스";
            if (username.Contains("AzureAD\\", StringComparison.OrdinalIgnoreCase)) return "Microsoft Entra / MS 계정";
            if (username.Contains("\\")) return "로컬/도메인 계정";
            return "사용자 계정";
        }

        private static DateTime? ReadProfileLoadTime(RegistryKey profileKey)
        {
            try
            {
                object? highObj = profileKey.GetValue("LocalProfileLoadTimeHigh");
                object? lowObj = profileKey.GetValue("LocalProfileLoadTimeLow");
                if (highObj is int high && lowObj is int low)
                {
                    long fileTime = ((long)(uint)high << 32) | (uint)low;
                    if (fileTime > 0)
                    {
                        return DateTime.FromFileTime(fileTime);
                    }
                }
            }
            catch { }
            return null;
        }

        private static int CountAppDataSubdirs(string profilePath)
        {
            int count = 0;
            try
            {
                string local = Path.Combine(profilePath, "AppData", "Local");
                string roaming = Path.Combine(profilePath, "AppData", "Roaming");
                if (Directory.Exists(local)) count += Directory.GetDirectories(local).Length;
                if (Directory.Exists(roaming)) count += Directory.GetDirectories(roaming).Length;
            }
            catch { }
            return count;
        }

        private static List<string> GetAllWindowsCredentialNames()
        {
            var list = new List<string>();
            IntPtr pCreds = IntPtr.Zero;
            try
            {
                if (CredEnumerateW(null, 0, out uint count, out pCreds) && pCreds != IntPtr.Zero)
                {
                    int ptrSize = Marshal.SizeOf<IntPtr>();
                    for (int i = 0; i < count; i++)
                    {
                        IntPtr credPtr = Marshal.ReadIntPtr(pCreds, i * ptrSize);
                        if (credPtr == IntPtr.Zero) continue;
                        var cred = Marshal.PtrToStructure<CREDENTIAL>(credPtr);
                        if (cred.TargetName != IntPtr.Zero)
                        {
                            string? targetName = Marshal.PtrToStringUni(cred.TargetName);
                            if (!string.IsNullOrWhiteSpace(targetName))
                            {
                                list.Add(targetName);
                            }
                        }
                    }
                }
            }
            catch { }
            finally
            {
                if (pCreds != IntPtr.Zero)
                {
                    try { CredFree(pCreds); } catch { }
                }
            }
            return list;
        }

        private static void DeleteCredentialsByKeywords(IEnumerable<string> keywords, bool deleteAllGeneric)
        {
            IntPtr pCreds = IntPtr.Zero;
            try
            {
                var kwList = keywords.ToList();
                if (!CredEnumerateW(null, 0, out uint count, out pCreds) || pCreds == IntPtr.Zero)
                {
                    return;
                }

                int ptrSize = Marshal.SizeOf<IntPtr>();
                var toDelete = new List<(string Target, uint Type)>();

                for (int i = 0; i < count; i++)
                {
                    IntPtr credPtr = Marshal.ReadIntPtr(pCreds, i * ptrSize);
                    if (credPtr == IntPtr.Zero) continue;
                    var cred = Marshal.PtrToStructure<CREDENTIAL>(credPtr);
                    if (cred.TargetName == IntPtr.Zero) continue;

                    string? target = Marshal.PtrToStringUni(cred.TargetName);
                    if (string.IsNullOrWhiteSpace(target)) continue;

                    if (deleteAllGeneric || kwList.Any(k => target.Contains(k, StringComparison.OrdinalIgnoreCase)))
                    {
                        toDelete.Add((target, cred.Type));
                    }
                }

                foreach (var item in toDelete)
                {
                    try
                    {
                        if (!CredDeleteW(item.Target, item.Type, 0))
                        {
                            CredDeleteW(item.Target, CRED_TYPE_GENERIC, 0);
                            CredDeleteW(item.Target, CRED_TYPE_DOMAIN_PASSWORD, 0);
                        }
                    }
                    catch { }
                }
            }
            catch { }
            finally
            {
                if (pCreds != IntPtr.Zero)
                {
                    try { CredFree(pCreds); } catch { }
                }
            }
        }

        private static string FindRunningAssociatedProcesses(string[] processNames)
        {
            if (processNames == null || processNames.Length == 0) return string.Empty;
            var killableRunning = ProcessSafetyHelper.GetRunningKillableProcessNamesSnapshot();
            var active = new List<string>();
            foreach (var name in processNames)
            {
                string norm = ProcessSafetyHelper.NormalizeProcessImageName(name);
                if (!ProcessSafetyHelper.IsProtectedProcessName(norm) && killableRunning.Contains(norm))
                {
                    active.Add(name);
                }
            }
            return string.Join(", ", active);
        }

        public static bool ForceDeleteDirectory(string dirPath, bool terminateLockers, List<string>? lockedCollector = null)
        {
            if (IsPathProtected(dirPath)) return false;
            if (!Directory.Exists(dirPath)) return true;

            if (IsReparsePointPath(dirPath))
            {
                try
                {
                    Directory.Delete(dirPath, false);
                    return !Directory.Exists(dirPath);
                }
                catch
                {
                    return false;
                }
            }

            static void ClearReadOnlyAttributesSafe(string path, bool isDir)
            {
                try
                {
                    var attrs = File.GetAttributes(path);
                    var cleaned = attrs & ~(FileAttributes.ReadOnly | FileAttributes.Hidden | FileAttributes.System);
                    if (cleaned != attrs) File.SetAttributes(path, isDir ? (cleaned | FileAttributes.Directory) : FileAttributes.Normal);
                }
                catch { }
            }

            try
            {
                ClearReadOnlyAttributesSafe(dirPath, isDir: true);

                foreach (string file in Directory.GetFiles(dirPath))
                {
                    if (IsReparsePointPath(file))
                    {
                        try { File.Delete(file); } catch { }
                        continue;
                    }
                    ClearReadOnlyAttributesSafe(file, isDir: false);
                    if (!NativeEngineService.TryUnlockAndDelete(file, terminateLockers) && File.Exists(file))
                    {
                        System.Threading.Thread.Sleep(60);
                        ClearReadOnlyAttributesSafe(file, isDir: false);
                        if (!NativeEngineService.TryUnlockAndDelete(file, terminateLockers) && File.Exists(file))
                        {
                            lockedCollector?.Add(file);
                        }
                    }
                }

                foreach (string sub in Directory.GetDirectories(dirPath))
                {
                    ForceDeleteDirectory(sub, terminateLockers, lockedCollector);
                }

                if (Directory.Exists(dirPath))
                {
                    ClearReadOnlyAttributesSafe(dirPath, isDir: true);
                    try
                    {
                        Directory.Delete(dirPath, false);
                    }
                    catch
                    {
                        System.Threading.Thread.Sleep(100);
                        ClearReadOnlyAttributesSafe(dirPath, isDir: true);
                        try { Directory.Delete(dirPath, false); } catch { }
                    }
                }
            }
            catch { }

            bool gone = !Directory.Exists(dirPath);
            if (!gone && lockedCollector != null)
            {
                lockedCollector.Add(dirPath);
            }
            return gone;
        }

        private static bool EmptyDirectoryContentsPreservingRoot(string dirPath, List<string>? lockedCollector = null)
        {
            if (IsPathProtected(dirPath)) return false;
            if (!Directory.Exists(dirPath) || IsReparsePointPath(dirPath)) return false;
            bool allClean = true;
            try
            {
                foreach (string file in Directory.GetFiles(dirPath))
                {
                    if (IsReparsePointPath(file))
                    {
                        try { File.Delete(file); } catch { }
                        continue;
                    }
                    if (!NativeEngineService.TryUnlockAndDelete(file, terminateLockingProcess: false) && File.Exists(file))
                    {
                        allClean = false;
                        lockedCollector?.Add(file);
                    }
                }
                foreach (string sub in Directory.GetDirectories(dirPath))
                {
                    if (!ForceDeleteDirectory(sub, terminateLockers: false, lockedCollector))
                    {
                        allClean = false;
                    }
                }
            }
            catch
            {
                allClean = false;
            }
            return allClean;
        }

        private static List<string> EnumerateWlanProfileNames()
        {
            var names = new List<string>();
            var (code, stdout, _) = RunDirectProcessWithOutput("netsh.exe", new[] { "wlan", "show", "profiles" }, 3500);
            if (code != 0 || string.IsNullOrWhiteSpace(stdout)) return names;

            foreach (var rawLine in stdout.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
            {
                int colonIdx = rawLine.IndexOf(':');
                if (colonIdx <= 0) continue;
                string left = rawLine.Substring(0, colonIdx);
                if (left.Contains("Profile", StringComparison.OrdinalIgnoreCase) || left.Contains("프로필", StringComparison.OrdinalIgnoreCase))
                {
                    string ssid = rawLine.Substring(colonIdx + 1).Trim();
                    if (!string.IsNullOrWhiteSpace(ssid))
                    {
                        names.Add(ssid);
                    }
                }
            }
            return names.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        }

        private static void DeleteAllWlanProfiles(Action<string>? logger)
        {
            var profiles = EnumerateWlanProfileNames();
            if (profiles.Count == 0) return;

            int removed = 0;
            foreach (var ssid in profiles)
            {
                var (code, _, _) = RunDirectProcessWithOutput("netsh.exe", new[] { "wlan", "delete", "profile", $"name={ssid}" }, 3500);
                if (code == 0) removed++;
            }
            if (removed > 0)
            {
                logger?.Invoke($"[Handover Wi-Fi 초기화] 저장된 WLAN 프로파일 {removed}개 제거 완료");
            }
        }

        private static int CountNonProtectedAutostartValues()
        {
            int count = 0;
            foreach (var subPath in new[]
            {
                @"Software\Microsoft\Windows\CurrentVersion\Run",
                @"Software\Microsoft\Windows\CurrentVersion\RunOnce"
            })
            {
                try
                {
                    using var key = Registry.CurrentUser.OpenSubKey(subPath, writable: false);
                    if (key == null) continue;
                    foreach (var valName in key.GetValueNames())
                    {
                        string valData = key.GetValue(valName)?.ToString() ?? string.Empty;
                        if (IsProtectedAutostartEntry(valName, valData)) continue;
                        count++;
                    }
                }
                catch { }
            }
            return count;
        }

        private static int CountExistingEnvironmentRegKeys()
        {
            int count = 0;
            foreach (var subPath in new[]
            {
                @"Software\Microsoft\Windows\CurrentVersion\Explorer\Taskband",
                @"Software\Microsoft\Windows\CurrentVersion\Explorer\TypedPaths",
                @"Software\Microsoft\Windows\CurrentVersion\Explorer\WordWheelQuery",
                @"Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\Cache\DefaultAccount",
                @"Software\Microsoft\Clipboard\ClipboardData"
            })
            {
                try
                {
                    using var key = Registry.CurrentUser.OpenSubKey(subPath, writable: false);
                    if (key != null) count++;
                }
                catch { }
            }
            return count;
        }

        private static readonly string[] ProtectedAutostartKeywords =
        {
            "WinPurify",
            "SecurityHealth",
            "OneDrive",
            "Realtek",
            "RtkAudUService",
            "Intel",
            "Igfx",
            "NVIDIA",
            "NvBackend",
            "AMD",
            "AMDRSServ",
            "RadeonSoftware",
            "Synaptics",
            "SynTPEnh",
            "ELAN",
            "ETDCtrl",
            "WavesSvc",
            "Dolby"
        };

        private static bool IsProtectedAutostartEntry(string valName, string valData)
        {
            foreach (var kw in ProtectedAutostartKeywords)
            {
                if (valName.Contains(kw, StringComparison.OrdinalIgnoreCase) ||
                    valData.Contains(kw, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
            return false;
        }

        private static void RestartExplorerSafely(Action<string>? logger)
        {
            if (!Environment.UserInteractive || AppEnvironment.IsServiceMode) return;
            try
            {
                logger?.Invoke("[Handover 셸 적용] 작업표시줄·시작메뉴 변경사항 즉시 반영을 위해 explorer.exe를 안전 재시작합니다...");
                foreach (var proc in Process.GetProcessesByName("explorer"))
                {
                    using (proc)
                    {
                        try
                        {
                            proc.Kill(false);
                            proc.WaitForExit(2000);
                        }
                        catch { }
                    }
                }

                System.Threading.Thread.Sleep(350);
                RefreshShellIcons();

                string explorerPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
                if (File.Exists(explorerPath))
                {
                    Process.Start(new ProcessStartInfo(explorerPath)
                    {
                        UseShellExecute = true
                    });
                }
            }
            catch (Exception ex)
            {
                logger?.Invoke($"[Handover 셸 경고] explorer.exe 재시작 중 예외 (로그아웃 시 반영됨): {ex.Message}");
            }
        }

        private static async Task TeardownBenchRemoteAgentAsync(Action<string>? logger)
        {
            try
            {
                RemoteAgentService.Instance.StopAgent();
                await FirewallService.RemoveRemotePortsFirewallRulesAsync(
                    RemoteAgentService.DefaultDiscoveryPort,
                    RemoteAgentService.DefaultTlsPort).ConfigureAwait(false);

                if (AppEnvironment.IsWindowsServiceRegistered())
                {
                    WindowsServiceHost.UninstallService();
                    logger?.Invoke("[Handover 원격 해제] 벤치용 원격 에이전트·서비스(WinPurifyAgentService)·방화벽 포트(9874/9871)를 안전 해제했습니다.");
                }
                else
                {
                    logger?.Invoke("[Handover 원격 해제] 벤치용 원격 에이전트 리스너 및 방화벽 포트(9874/9871)를 종료했습니다.");
                }
            }
            catch (Exception ex)
            {
                logger?.Invoke($"[Handover 원격 해제 경고] 정리 중 일부 예외: {ex.Message}");
            }
        }

        private static void ClearNonProtectedAutostartRegistryValues(Action<string>? logger)
        {
            int deleted = 0;
            foreach (var subPath in new[]
            {
                @"Software\Microsoft\Windows\CurrentVersion\Run",
                @"Software\Microsoft\Windows\CurrentVersion\RunOnce"
            })
            {
                try
                {
                    using var key = Registry.CurrentUser.OpenSubKey(subPath, writable: true);
                    if (key == null) continue;
                    foreach (var valName in key.GetValueNames().ToList())
                    {
                        string valData = key.GetValue(valName)?.ToString() ?? string.Empty;
                        if (IsProtectedAutostartEntry(valName, valData)) continue;
                        try
                        {
                            key.DeleteValue(valName, throwOnMissingValue: false);
                            deleted++;
                        }
                        catch { }
                    }
                }
                catch { }
            }

            if (deleted > 0)
            {
                logger?.Invoke($"[Handover 자동실행 초기화] HKCU Run/RunOnce 비보호 항목 {deleted}개 정리 완료");
            }
        }

        private static string ResolveAdministratorsGroupName()
        {
            try
            {
                var sid = new SecurityIdentifier("S-1-5-32-544");
                if (sid.Translate(typeof(NTAccount)) is NTAccount account && !string.IsNullOrWhiteSpace(account.Value))
                {
                    int slash = account.Value.LastIndexOf('\\');
                    return slash >= 0 ? account.Value.Substring(slash + 1) : account.Value;
                }
            }
            catch { }
            return "Administrators";
        }

        private static void ExecuteCleanupRuleWithoutShell(string rule)
        {
            if (string.IsNullOrWhiteSpace(rule)) return;
            try
            {
                var tokens = SplitCommandTokens(rule);
                if (tokens.Count == 0) return;

                string exe = tokens[0].ToLowerInvariant();
                if (exe == "reg" || exe == "reg.exe")
                {
                    RunDirectProcess("reg.exe", tokens.Skip(1));
                }
                else if (exe == "net" || exe == "net.exe")
                {
                    RunDirectProcess("net.exe", tokens.Skip(1));
                }
            }
            catch { }
        }

        private static List<string> SplitCommandTokens(string command)
        {
            var tokens = new List<string>();
            var current = new System.Text.StringBuilder();
            bool inQuotes = false;

            foreach (char c in command)
            {
                if (c == '"')
                {
                    inQuotes = !inQuotes;
                    continue;
                }
                if (char.IsWhiteSpace(c) && !inQuotes)
                {
                    if (current.Length > 0)
                    {
                        tokens.Add(current.ToString());
                        current.Clear();
                    }
                    continue;
                }
                current.Append(c);
            }

            if (current.Length > 0)
            {
                tokens.Add(current.ToString());
            }
            return tokens;
        }

        private static void RunDirectProcess(string fileName, IEnumerable<string> arguments)
        {
            try
            {
                var psi = new ProcessStartInfo(fileName)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                foreach (var arg in arguments)
                {
                    psi.ArgumentList.Add(arg);
                }
                using var proc = Process.Start(psi);
                if (proc != null && !proc.WaitForExit(5000))
                {
                    try { proc.Kill(false); } catch { }
                }
            }
            catch { }
        }

        private static (int ExitCode, string StdOut, string StdErr) RunDirectProcessWithOutput(
            string fileName,
            IEnumerable<string> arguments,
            int timeoutMs = 5000)
        {
            try
            {
                var psi = new ProcessStartInfo(fileName)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true
                };
                foreach (var arg in arguments)
                {
                    psi.ArgumentList.Add(arg);
                }
                using var proc = Process.Start(psi);
                if (proc == null) return (-1, string.Empty, string.Empty);

                var stdoutTask = proc.StandardOutput.ReadToEndAsync();
                var stderrTask = proc.StandardError.ReadToEndAsync();
                if (!proc.WaitForExit(timeoutMs))
                {
                    try { proc.Kill(false); } catch { }
                    Task.WhenAny(Task.WhenAll(stdoutTask, stderrTask), Task.Delay(300)).GetAwaiter().GetResult();
                    return (-2, stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty, stderrTask.IsCompletedSuccessfully ? stderrTask.Result : string.Empty);
                }
                Task.WhenAny(Task.WhenAll(stdoutTask, stderrTask), Task.Delay(500)).GetAwaiter().GetResult();
                string stdout = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty;
                string stderr = stderrTask.IsCompletedSuccessfully ? stderrTask.Result : string.Empty;
                return (proc.ExitCode, stdout, stderr);
            }
            catch
            {
                return (-1, string.Empty, string.Empty);
            }
        }
    }
}
