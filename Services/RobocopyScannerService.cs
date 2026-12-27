using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace WinPurifyPro.Services
{
    public static class RobocopyScannerService
    {
        public static string ResolveEnvironmentPath(string rawPath, bool trimTrailingWildcard = true)
        {
            if (string.IsNullOrWhiteSpace(rawPath)) return string.Empty;

            string path = rawPath.Trim();
            path = path.Replace("$env:LOCALAPPDATA", Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:APPDATA", Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:TEMP", Path.GetTempPath().TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:ProgramData", Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:SystemRoot", Environment.GetFolderPath(Environment.SpecialFolder.Windows), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:WinDir", Environment.GetFolderPath(Environment.SpecialFolder.Windows), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("$env:SystemDrive", (Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\").TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("%LocalAppData%", Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("%AppData%", Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("%TEMP%", Path.GetTempPath().TrimEnd('\\'), StringComparison.OrdinalIgnoreCase);
            path = path.Replace("%ProgramData%", Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), StringComparison.OrdinalIgnoreCase);
            path = Environment.ExpandEnvironmentVariables(path);

            return trimTrailingWildcard ? path.TrimEnd('\\', '*', ' ') : path;
        }

        public static async Task<long> GetFolderSizeFastAsync(string rawPath)
        {
            return await Task.Run(() =>
            {
                string targetDir = ResolveEnvironmentPath(rawPath);
                if (string.IsNullOrWhiteSpace(targetDir) || !Directory.Exists(targetDir))
                {
                    return 0L;
                }

                // 1. Tier 1: PurifyEngineCore.dll Native C++ FindFirstFileExW Fast Scanner (0ms process spawn overhead)
                if (NativeEngineService.TryFastScanDirectory(targetDir, "*.*", out long nativeBytes, out int fileCount))
                {
                    return nativeBytes;
                }

                // 2. Tier 2: Robocopy Non-Copy Virtual Pipeline
                try
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = "robocopy.exe",
                        Arguments = $"\"{targetDir}\" NULL_VIRTUAL /L /S /NJH /NJS /BYTES /XJD /R:0 /W:0 /NDL /NFL",
                        UseShellExecute = false,
                        RedirectStandardOutput = true,
                        RedirectStandardError = true,
                        CreateNoWindow = true
                    };

                    using var process = Process.Start(psi);
                    if (process == null) return GetFallbackDirectorySize(targetDir);

                    var stdoutTask = process.StandardOutput.ReadToEndAsync();
                    var stderrTask = process.StandardError.ReadToEndAsync();
                    if (!process.WaitForExit(3000))
                    {
                        try { process.Kill(); } catch { }
                        return GetFallbackDirectorySize(targetDir);
                    }

                    Task.WaitAll(new Task[] { stdoutTask, stderrTask }, 500);
                    string output = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : string.Empty;

                    // 1. Regex match for English Bytes summary (Bytes : <digits>)
                    var match = Regex.Match(output, @"Bytes\s*:\s*(\d+)", RegexOptions.IgnoreCase);
                    if (match.Success && long.TryParse(match.Groups[1].Value, out long bytes))
                    {
                        return bytes;
                    }

                    // 2. Regex match for Localized (Korean: 바이트 : <digits>, Japanese: バイト, etc.)
                    var localizedMatch = Regex.Match(output, @"(?:바이트|バイト|Bytes|Octets|Bytes)\s*:\s*(\d+)", RegexOptions.IgnoreCase);
                    if (localizedMatch.Success && long.TryParse(localizedMatch.Groups[1].Value, out long locBytes))
                    {
                        return locBytes;
                    }

                    // 3. Language-Agnostic Byte Row Fallback
                    // Robocopy byte summary row format: Bytes : <totalBytes> <copied> <skipped> ...
                    var lines = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
                    foreach (var line in lines)
                    {
                        if (line.Contains(":") &&
                            (line.IndexOf("Bytes", StringComparison.OrdinalIgnoreCase) >= 0 ||
                             line.Contains("바이트") ||
                             line.Contains("バイト") ||
                             line.IndexOf("Octets", StringComparison.OrdinalIgnoreCase) >= 0))
                        {
                            var colonNumberMatch = Regex.Match(line, @":\s*(\d+)");
                            if (colonNumberMatch.Success && long.TryParse(colonNumberMatch.Groups[1].Value, out long parsedVal) && parsedVal >= 0)
                            {
                                return parsedVal;
                            }
                        }
                    }

                    return GetFallbackDirectorySize(targetDir);
                }
                catch
                {
                    return GetFallbackDirectorySize(targetDir);
                }
            });
        }

        private static long GetFallbackDirectorySize(string targetDir)
        {
            try
            {
                long total = 0;
                var di = new DirectoryInfo(targetDir);
                foreach (var fi in di.EnumerateFiles("*", new EnumerationOptions { IgnoreInaccessible = true, RecurseSubdirectories = true }))
                {
                    total += fi.Length;
                }
                return total;
            }
            catch
            {
                return 0L;
            }
        }
    }
}
