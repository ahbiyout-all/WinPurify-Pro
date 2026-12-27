using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace WinPurifyPro.Services
{
    public class UpdateCheckResult
    {
        public bool IsUpdateAvailable { get; set; }
        public string CurrentVersion { get; set; } = "";
        public string LatestVersion { get; set; } = "";
        public string ReleaseTitle { get; set; } = "";
        public string ReleaseNotes { get; set; } = "";
        public string ReleaseUrl { get; set; } = "";
        public string DownloadUrl { get; set; } = "";
        public string AssetName { get; set; } = "";
        public long AssetSizeBytes { get; set; }
        public bool HasInstallerAsset { get; set; }
        public string ExpectedSha256 { get; set; } = "";
        public string Sha256Source { get; set; } = "";
        public string PublishedAt { get; set; } = "";
        public string ErrorMessage { get; set; } = "";
        public bool Success => string.IsNullOrEmpty(ErrorMessage);
    }

    public sealed class UpdatePreferences
    {
        public bool AutoCheckOnStartup { get; set; } = true;
        public bool AutoRestartAfterUpdate { get; set; } = true;
        public string SkippedVersion { get; set; } = "";
    }

    public sealed class UpdateDownloadProgress
    {
        public int Percent { get; set; }
        public long BytesReceived { get; set; }
        public long TotalBytes { get; set; }
        public string Stage { get; set; } = "Downloading";
        public string StatusMessage { get; set; } = "";
    }

    public sealed class SelfUpdateResult
    {
        public bool Success { get; set; }
        public bool Canceled { get; set; }
        public bool LaunchedInstaller { get; set; }
        public bool UsedSilentSelfUpdate { get; set; }
        public string InstallerPath { get; set; } = "";
        public string Sha256Hex { get; set; } = "";
        public string Message { get; set; } = "";
    }

    /// <summary>
    /// GitHub Releases 기반 실시간 자동 업데이트 및 사용자 확인 후 셀프 업데이트 서비스
    /// Author: AhBiYout (GitHub: AhBiYout-all)
    /// Repository: https://github.com/AhBiYout-all/WinPurifyPro
    /// Blog: https://ahbiyoutvibe.blogspot.com/
    /// </summary>
    public sealed class GitHubUpdateService
    {
        private static readonly Lazy<GitHubUpdateService> _instance = new(() => new GitHubUpdateService());
        public static GitHubUpdateService Instance => _instance.Value;

        public const string AuthorName = "AhBiYout";
        public const string GitHubOwner = "AhBiYout-all";
        public const string GitHubRepo = "WinPurifyPro";
        public const string GitHubReleasesApiUrl = "https://api.github.com/repos/AhBiYout-all/WinPurifyPro/releases/latest";
        public const string GitHubRepoUrl = "https://github.com/AhBiYout-all/WinPurifyPro";
        public const string GitHubReleasesUrl = "https://github.com/AhBiYout-all/WinPurifyPro/releases";
        public const string AuthorBlogUrl = "https://ahbiyoutvibe.blogspot.com/";

        private const long MinInstallerSizeBytes = 512L * 1024L; // 512 KB PE sanity floor
        private const int MaxRedirects = 6;

        private readonly HttpClient _apiClient;
        private readonly HttpClient _downloadClient;

        private GitHubUpdateService()
        {
            _apiClient = new HttpClient
            {
                Timeout = TimeSpan.FromSeconds(15)
            };
            _apiClient.DefaultRequestHeaders.Add("User-Agent", $"WinPurifyPro-AutoUpdater/{AppEnvironment.AppVersion} (AhBiYout-all)");
            _apiClient.DefaultRequestHeaders.Add("Accept", "application/vnd.github.v3+json");

            // Manual redirect handling guarantees every redirect hop remains on HTTPS & GitHub hosts
            var handler = new HttpClientHandler
            {
                AllowAutoRedirect = false
            };
            _downloadClient = new HttpClient(handler)
            {
                Timeout = TimeSpan.FromMinutes(10)
            };
            _downloadClient.DefaultRequestHeaders.Add("User-Agent", $"WinPurifyPro-AutoUpdater/{AppEnvironment.AppVersion} (AhBiYout-all)");
            _downloadClient.DefaultRequestHeaders.Add("Accept", "application/octet-stream");
        }

        public static bool IsAllowedGitHubHttpsUri(string? url, out Uri? parsedUri)
        {
            parsedUri = null;
            if (string.IsNullOrWhiteSpace(url)) return false;
            if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)) return false;
            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) return false;

            string host = uri.Host;
            if (string.Equals(host, "github.com", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(host, "objects.githubusercontent.com", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(host, "release-assets.githubusercontent.com", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(host, "api.github.com", StringComparison.OrdinalIgnoreCase))
            {
                parsedUri = uri;
                return true;
            }
            return false;
        }

        private static string GetUpdatePreferencesFilePath()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WinPurifyPro",
                "update_preferences.json");
        }

        public static UpdatePreferences LoadUpdatePreferences()
        {
            try
            {
                string path = GetUpdatePreferencesFilePath();
                if (File.Exists(path))
                {
                    string json = File.ReadAllText(path);
                    var prefs = JsonSerializer.Deserialize<UpdatePreferences>(json);
                    if (prefs != null)
                    {
                        prefs.SkippedVersion = (prefs.SkippedVersion ?? string.Empty).Trim();
                        return prefs;
                    }
                }
            }
            catch { }
            return new UpdatePreferences();
        }

        public static void SaveUpdatePreferences(UpdatePreferences prefs)
        {
            try
            {
                if (prefs == null) return;
                string path = GetUpdatePreferencesFilePath();
                string? dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir))
                {
                    Directory.CreateDirectory(dir);
                }
                string json = JsonSerializer.Serialize(prefs, new JsonSerializerOptions { WriteIndented = true });
                string tmpPath = $"{path}.{Guid.NewGuid():N}.tmp";
                try
                {
                    File.WriteAllText(tmpPath, json);
                    File.Move(tmpPath, path, overwrite: true);
                }
                finally
                {
                    if (File.Exists(tmpPath)) { try { File.Delete(tmpPath); } catch { } }
                }
            }
            catch { }
        }

        /// <summary>
        /// GitHub Releases API를 조회하여 최신 배포 버전 및 무결성 메타데이터 확인
        /// </summary>
        public async Task<UpdateCheckResult> CheckForUpdatesAsync()
        {
            string currentVer = AppEnvironment.AppVersion;
            var result = new UpdateCheckResult
            {
                CurrentVersion = currentVer
            };

            try
            {
                using var response = await _apiClient.GetAsync(GitHubReleasesApiUrl);
                if (!response.IsSuccessStatusCode)
                {
                    result.ErrorMessage = $"GitHub API 응답 오류 (HTTP {(int)response.StatusCode}: {response.ReasonPhrase})";
                    return result;
                }

                string json = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;

                string rawTag = root.TryGetProperty("tag_name", out var tagProp) ? tagProp.GetString() ?? "" : "";
                string cleanTag = rawTag.TrimStart('v', 'V').Trim();
                result.LatestVersion = cleanTag;
                result.ReleaseTitle = root.TryGetProperty("name", out var nameProp) ? nameProp.GetString() ?? "" : $"WinPurify Pro v{cleanTag}";
                result.ReleaseNotes = root.TryGetProperty("body", out var bodyProp) ? bodyProp.GetString() ?? "" : "";
                result.ReleaseUrl = root.TryGetProperty("html_url", out var urlProp) ? urlProp.GetString() ?? GitHubReleasesUrl : GitHubReleasesUrl;

                if (root.TryGetProperty("published_at", out var pubProp))
                {
                    string pubRaw = pubProp.GetString() ?? "";
                    if (DateTimeOffset.TryParse(pubRaw, out var dto))
                    {
                        result.PublishedAt = dto.LocalDateTime.ToString("yyyy-MM-dd HH:mm");
                    }
                }

                // Locate primary Windows Setup installer asset (.exe)
                if (root.TryGetProperty("assets", out var assetsProp) && assetsProp.ValueKind == JsonValueKind.Array)
                {
                    JsonElement? preferredAsset = null;
                    JsonElement? fallbackExeAsset = null;

                    foreach (var asset in assetsProp.EnumerateArray())
                    {
                        string assetName = asset.TryGetProperty("name", out var aName) ? aName.GetString() ?? "" : "";
                        if (!assetName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) continue;

                        if (assetName.Equals("WinPurifyPro-Setup.exe", StringComparison.OrdinalIgnoreCase) ||
                            assetName.IndexOf("Setup", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            preferredAsset = asset;
                            break;
                        }
                        fallbackExeAsset ??= asset;
                    }

                    var selectedAsset = preferredAsset ?? fallbackExeAsset;
                    if (selectedAsset.HasValue)
                    {
                        var asset = selectedAsset.Value;
                        result.AssetName = asset.TryGetProperty("name", out var aName) ? aName.GetString() ?? "" : "WinPurifyPro-Setup.exe";
                        result.DownloadUrl = asset.TryGetProperty("browser_download_url", out var dlProp) ? dlProp.GetString() ?? "" : "";
                        result.AssetSizeBytes = asset.TryGetProperty("size", out var sProp) ? sProp.GetInt64() : 0;
                        result.HasInstallerAsset = IsAllowedGitHubHttpsUri(result.DownloadUrl, out _);

                        if (asset.TryGetProperty("digest", out var digestProp))
                        {
                            string digest = (digestProp.GetString() ?? "").Trim();
                            if (digest.StartsWith("sha256:", StringComparison.OrdinalIgnoreCase))
                            {
                                string hex = digest.Substring(7).Trim().ToLowerInvariant();
                                if (Regex.IsMatch(hex, "^[0-9a-f]{64}$"))
                                {
                                    result.ExpectedSha256 = hex;
                                    result.Sha256Source = "GitHub Release Digest";
                                }
                            }
                        }
                    }

                    if (string.IsNullOrWhiteSpace(result.ExpectedSha256))
                    {
                        foreach (var asset in assetsProp.EnumerateArray())
                        {
                            string assetName = asset.TryGetProperty("name", out var aName) ? aName.GetString() ?? "" : "";
                            if (assetName.EndsWith(".sha256", StringComparison.OrdinalIgnoreCase) ||
                                assetName.Equals("SHA256SUMS", StringComparison.OrdinalIgnoreCase))
                            {
                                string shaUrl = asset.TryGetProperty("browser_download_url", out var dlProp) ? dlProp.GetString() ?? "" : "";
                                string? fetched = await TryFetchSha256FromSidecarAsync(shaUrl, result.AssetName);
                                if (!string.IsNullOrWhiteSpace(fetched))
                                {
                                    result.ExpectedSha256 = fetched;
                                    result.Sha256Source = $"Sidecar ({assetName})";
                                    break;
                                }
                            }
                        }
                    }
                }

                if (string.IsNullOrWhiteSpace(result.ExpectedSha256) && !string.IsNullOrWhiteSpace(result.ReleaseNotes))
                {
                    var match = Regex.Match(result.ReleaseNotes, @"SHA-?256[^0-9a-fA-F]{0,20}([0-9a-fA-F]{64})", RegexOptions.IgnoreCase);
                    if (match.Success)
                    {
                        result.ExpectedSha256 = match.Groups[1].Value.ToLowerInvariant();
                        result.Sha256Source = "Release Notes";
                    }
                }

                result.IsUpdateAvailable = IsNewerVersion(cleanTag, currentVer);
            }
            catch (Exception ex)
            {
                result.ErrorMessage = $"업데이트 확인 중 네트워크 오류: {ex.Message}";
                LoggerService.Instance.LogException("GitHubUpdateCheck", ex);
            }

            return result;
        }

        /// <summary>
        /// 사용자 확인 후 최신 인스톨러를 안전하게 다운로드·무결성 검증하고 셀프 업데이트를 적용
        /// </summary>
        public async Task<SelfUpdateResult> DownloadAndApplySelfUpdateAsync(
            string downloadUrl,
            string latestVersion,
            string? expectedSha256 = null,
            bool autoRestartAfterUpdate = true,
            IProgress<UpdateDownloadProgress>? progress = null,
            CancellationToken cancellationToken = default,
            Action? onBeforeShutdown = null)
        {
            if (!IsAllowedGitHubHttpsUri(downloadUrl, out var initialUri) || initialUri == null)
            {
                LoggerService.Instance.LogMain($"[GitHub Update 차단] 신뢰되지 않은 업데이트 URL 거부: {downloadUrl}");
                return new SelfUpdateResult
                {
                    Success = false,
                    Message = "신뢰할 수 있는 공식 GitHub HTTPS 다운로드 주소가 아닙니다."
                };
            }

            string safeVersion = new string((latestVersion ?? string.Empty).Where(c => char.IsLetterOrDigit(c) || c == '.' || c == '-').ToArray());
            if (string.IsNullOrWhiteSpace(safeVersion)) safeVersion = "latest";

            string tempDir = Path.Combine(Path.GetTempPath(), "WinPurifyPro_Updates");
            string installerPath = Path.Combine(tempDir, $"WinPurifyPro-v{safeVersion}-Setup.exe");
            string partialPath = installerPath + ".part";

            try
            {
                Directory.CreateDirectory(tempDir);
                CleanupOldUpdateFiles(tempDir, installerPath);
                if (File.Exists(partialPath)) File.Delete(partialPath);

                progress?.Report(new UpdateDownloadProgress
                {
                    Percent = 0,
                    Stage = "Connecting",
                    StatusMessage = $"공식 GitHub 릴리스(v{safeVersion}) 다운로드 서버에 연결 중..."
                });

                using var response = await SendWithValidatedRedirectsAsync(initialUri, cancellationToken);
                response.EnsureSuccessStatusCode();

                long totalBytes = response.Content.Headers.ContentLength ?? -1L;
                using (var contentStream = await response.Content.ReadAsStreamAsync(cancellationToken))
                using (var fileStream = new FileStream(partialPath, FileMode.Create, FileAccess.Write, FileShare.None, 32768, useAsync: true))
                {
                    byte[] buffer = new byte[32768];
                    long totalRead = 0L;
                    int lastReportedPercent = -1;
                    int bytesRead;

                    while ((bytesRead = await contentStream.ReadAsync(buffer, 0, buffer.Length, cancellationToken)) > 0)
                    {
                        await fileStream.WriteAsync(buffer, 0, bytesRead, cancellationToken);
                        totalRead += bytesRead;

                        int percent = totalBytes > 0 ? Math.Clamp((int)((totalRead * 100L) / totalBytes), 0, 100) : 0;
                        if (percent != lastReportedPercent || totalBytes <= 0)
                        {
                            lastReportedPercent = percent;
                            string sizeLabel = totalBytes > 0
                                ? $"{FormatMegabytes(totalRead)} / {FormatMegabytes(totalBytes)}"
                                : $"{FormatMegabytes(totalRead)} 수신됨";
                            progress?.Report(new UpdateDownloadProgress
                            {
                                Percent = percent,
                                BytesReceived = totalRead,
                                TotalBytes = totalBytes,
                                Stage = "Downloading",
                                StatusMessage = $"설치 패키지 다운로드 중... ({percent}% · {sizeLabel})"
                            });
                        }
                    }

                    await fileStream.FlushAsync(cancellationToken);
                }

                cancellationToken.ThrowIfCancellationRequested();

                // Integrity Verification Stage (File Size, Windows PE 'MZ' Header, Optional SHA-256 Digest)
                progress?.Report(new UpdateDownloadProgress
                {
                    Percent = 100,
                    Stage = "Verifying",
                    StatusMessage = "다운로드 완료 · 설치 패키지 무결성(PE 서명 및 SHA-256) 검증 중..."
                });

                var info = new FileInfo(partialPath);
                if (!info.Exists || info.Length < MinInstallerSizeBytes)
                {
                    TryDeleteFile(partialPath);
                    return new SelfUpdateResult
                    {
                        Success = false,
                        Message = $"다운로드된 설치 파일 크기가 비정상입니다 ({info.Length} bytes)."
                    };
                }

                string actualSha256;
                using (var verifyStream = new FileStream(partialPath, FileMode.Open, FileAccess.Read, FileShare.Read))
                {
                    byte[] magic = new byte[2];
                    int readMagic = verifyStream.Read(magic, 0, 2);
                    if (readMagic < 2 || magic[0] != 0x4D || magic[1] != 0x5A)
                    {
                        verifyStream.Dispose();
                        TryDeleteFile(partialPath);
                        return new SelfUpdateResult
                        {
                            Success = false,
                            Message = "유효한 Windows 실행 파일(PE/MZ 헤더)이 아니므로 업데이트를 중단했습니다."
                        };
                    }

                    verifyStream.Position = 0;
                    using var sha256 = SHA256.Create();
                    byte[] hashBytes = await sha256.ComputeHashAsync(verifyStream, cancellationToken);
                    actualSha256 = Convert.ToHexString(hashBytes).ToLowerInvariant();
                }

                string normalizedExpected = (expectedSha256 ?? string.Empty).Trim().ToLowerInvariant();
                if (!Regex.IsMatch(normalizedExpected, "^[0-9a-f]{64}$"))
                {
                    // Fallback: attempt official sidecar {DownloadUrl}.sha256 lookup before failing closed
                    string? expectedAsset = Path.GetFileName(initialUri.AbsolutePath);
                    string? sidecarSha = await TryFetchSha256FromSidecarAsync(downloadUrl.Trim() + ".sha256", expectedAsset, cancellationToken);
                    if (!string.IsNullOrWhiteSpace(sidecarSha))
                    {
                        normalizedExpected = sidecarSha;
                    }
                }

                if (!Regex.IsMatch(normalizedExpected, "^[0-9a-f]{64}$"))
                {
                    TryDeleteFile(partialPath);
                    LoggerService.Instance.LogMain($"[GitHub Update 차단] 공식 SHA-256 다이제스트 누락으로 Fail-Closed 차단 (Actual={actualSha256})");
                    return new SelfUpdateResult
                    {
                        Success = false,
                        Message = "릴리스에 공식 SHA-256 무결성 해시가 없어 보안 정책상 자동 설치를 차단했습니다."
                    };
                }

                if (!string.Equals(actualSha256, normalizedExpected, StringComparison.OrdinalIgnoreCase))
                {
                    TryDeleteFile(partialPath);
                    LoggerService.Instance.LogMain($"[GitHub Update 차단] SHA-256 불일치! Expected={normalizedExpected}, Actual={actualSha256}");
                    return new SelfUpdateResult
                    {
                        Success = false,
                        Message = "설치 파일 SHA-256 무결성 검증에 실패하여 업데이트를 취소했습니다."
                    };
                }

                File.Move(partialPath, installerPath, overwrite: true);
                LoggerService.Instance.LogMain($"[GitHub Update] v{safeVersion} 검증 완료 (Size: {info.Length} bytes, SHA256: {actualSha256[..16]}...)");

                // Self-Update Launch Stage
                bool isInstalledEnv = AppEnvironment.IsInstalled;
                string installDir = Path.TrimEndingDirectorySeparator(AppDomain.CurrentDomain.BaseDirectory);
                string updateLogPath = Path.Combine(tempDir, $"WinPurifyPro-v{safeVersion}-SelfUpdate.log");
                string installerArgs = isInstalledEnv
                    ? $"/SP- /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /SELFUPDATE=1 /DIR=\"{installDir}\" /LOG=\"{updateLogPath}\"" +
                      (autoRestartAfterUpdate ? " /AUTORUN=1" : "")
                    : $"/CLOSEAPPLICATIONS /SELFUPDATE=1 /LOG=\"{updateLogPath}\"" +
                      (autoRestartAfterUpdate ? " /AUTORUN=1" : "");

                progress?.Report(new UpdateDownloadProgress
                {
                    Percent = 100,
                    Stage = "Installing",
                    StatusMessage = isInstalledEnv
                        ? "무결성 검증 통과 · 현재 앱 종료 후 무소음 셀프 업데이트를 적용합니다..."
                        : "무결성 검증 통과 · 설치 마법사를 시작합니다..."
                });

                bool canPromptUac = Environment.UserInteractive && !AppEnvironment.IsServiceMode;
                var psi = new ProcessStartInfo
                {
                    FileName = installerPath,
                    Arguments = installerArgs,
                    UseShellExecute = canPromptUac,
                    Verb = canPromptUac ? "runas" : string.Empty
                };

                Process? startedProc;
                try
                {
                    startedProc = Process.Start(psi);
                }
                catch (System.ComponentModel.Win32Exception wex) when (wex.NativeErrorCode == 1223)
                {
                    LoggerService.Instance.LogMain("[셀프 업데이트 보류] 사용자가 Windows UAC 관리자 승인을 취소했습니다.");
                    return new SelfUpdateResult
                    {
                        Success = false,
                        Canceled = true,
                        InstallerPath = installerPath,
                        Sha256Hex = actualSha256,
                        Message = "관리자 권한(UAC) 승인이 취소되어 셀프 업데이트를 보류했습니다."
                    };
                }

                using Process? proc = startedProc;
                if (proc == null)
                {
                    return new SelfUpdateResult
                    {
                        Success = false,
                        InstallerPath = installerPath,
                        Sha256Hex = actualSha256,
                        Message = "설치 관리자 프로세스를 시작할 수 없습니다."
                    };
                }

                LoggerService.Instance.LogMain($"[셀프 업데이트 시작] Installer='{installerPath}', Mode={(isInstalledEnv ? "SilentSelfUpdate" : "Wizard")}, AutoRestart={autoRestartAfterUpdate}");

                // Cleanly invoke shutdown preparation (e.g., tray disposal) before terminating so Inno Setup overwrites files without handle locks
                try { onBeforeShutdown?.Invoke(); } catch { }

                System.Windows.Application.Current?.Dispatcher?.BeginInvoke(new Action(() =>
                {
                    try { System.Windows.Application.Current.Shutdown(0); } catch { }
                }));

                _ = Task.Run(async () =>
                {
                    await Task.Delay(900);
                    try { SystemTrayService.DisposeIfCreated(); } catch { }
                    try { LoggerService.ShutdownIfCreated(); } catch { }
                    Environment.Exit(0);
                });

                return new SelfUpdateResult
                {
                    Success = true,
                    LaunchedInstaller = true,
                    UsedSilentSelfUpdate = isInstalledEnv,
                    InstallerPath = installerPath,
                    Sha256Hex = actualSha256,
                    Message = isInstalledEnv
                        ? "셀프 업데이트가 시작되었습니다. 잠시 후 최신 버전으로 자동 전환됩니다."
                        : "설치 마법사가 시작되었습니다."
                };
            }
            catch (OperationCanceledException)
            {
                TryDeleteFile(partialPath);
                LoggerService.Instance.LogMain("[셀프 업데이트 취소] 사용자가 업데이트 다운로드를 취소했습니다.");
                return new SelfUpdateResult
                {
                    Success = false,
                    Canceled = true,
                    Message = "사용자가 업데이트 다운로드를 취소했습니다."
                };
            }
            catch (Exception ex) when (cancellationToken.IsCancellationRequested)
            {
                TryDeleteFile(partialPath);
                LoggerService.Instance.LogMain($"[셀프 업데이트 취소] 사용자 요청으로 다운로드가 중단되었습니다 ({ex.GetType().Name}).");
                return new SelfUpdateResult
                {
                    Success = false,
                    Canceled = true,
                    Message = "사용자가 업데이트 다운로드를 취소했습니다."
                };
            }
            catch (Exception ex)
            {
                TryDeleteFile(partialPath);
                LoggerService.Instance.LogException("GitHubUpdateDownload", ex);
                return new SelfUpdateResult
                {
                    Success = false,
                    Message = $"업데이트 처리 중 오류 발생: {ex.Message}"
                };
            }
        }

        /// <summary>
        /// 기존 호출 호환용 래퍼 메서드
        /// </summary>
        public async Task<bool> DownloadAndInstallUpdateAsync(string downloadUrl, string latestVersion, IProgress<int>? progress = null)
        {
            var mappedProgress = progress == null
                ? null
                : new Progress<UpdateDownloadProgress>(p => progress.Report(p.Percent));

            var latestCheck = await CheckForUpdatesAsync();
            var res = await DownloadAndApplySelfUpdateAsync(
                downloadUrl,
                latestVersion,
                expectedSha256: latestCheck.ExpectedSha256,
                autoRestartAfterUpdate: true,
                progress: mappedProgress);
            return res.Success;
        }

        private async Task<string?> TryFetchSha256FromSidecarAsync(string sidecarUrl, string? expectedAssetName = null, CancellationToken cancellationToken = default)
        {
            try
            {
                if (!IsAllowedGitHubHttpsUri(sidecarUrl, out var uri) || uri == null) return null;
                using var resp = await SendWithValidatedRedirectsAsync(uri, cancellationToken);
                if (!resp.IsSuccessStatusCode) return null;

                string body = (await resp.Content.ReadAsStringAsync(cancellationToken) ?? string.Empty).TrimStart('\uFEFF');
                var lines = body
                    .Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                if (lines.Length == 0) return null;

                if (!string.IsNullOrWhiteSpace(expectedAssetName))
                {
                    string targetFile = Path.GetFileName(expectedAssetName.Trim());
                    foreach (var line in lines)
                    {
                        var lineMatch = Regex.Match(line, @"^([0-9a-fA-F]{64})\s+\*?(.+)$");
                        if (lineMatch.Success)
                        {
                            string entryName = Path.GetFileName(lineMatch.Groups[2].Value.Trim());
                            if (string.Equals(entryName, targetFile, StringComparison.OrdinalIgnoreCase))
                            {
                                return lineMatch.Groups[1].Value.ToLowerInvariant();
                            }
                        }
                    }

                    // If the sidecar line carries an explicit filename, do not accept a mismatched asset hash
                    if (lines.Length > 1 || Regex.IsMatch(lines[0], @"^([0-9a-fA-F]{64})\s+\*?(.+)$"))
                    {
                        return null;
                    }
                }

                var match = Regex.Match(lines[0], @"\b([0-9a-fA-F]{64})\b");
                return match.Success ? match.Groups[1].Value.ToLowerInvariant() : null;
            }
            catch
            {
                return null;
            }
        }

        private async Task<HttpResponseMessage> SendWithValidatedRedirectsAsync(Uri currentUri, CancellationToken cancellationToken)
        {
            for (int hop = 0; hop <= MaxRedirects; hop++)
            {
                if (!IsAllowedGitHubHttpsUri(currentUri.AbsoluteUri, out _))
                {
                    throw new InvalidOperationException($"허용되지 않은 리다이렉트 대상입니다: {currentUri.Host}");
                }

                var request = new HttpRequestMessage(HttpMethod.Get, currentUri);
                var response = await _downloadClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);

                int code = (int)response.StatusCode;
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308)
                {
                    var location = response.Headers.Location;
                    response.Dispose();

                    if (location == null)
                    {
                        throw new InvalidOperationException("업데이트 다운로드 리다이렉트 Location 헤더가 비어 있습니다.");
                    }

                    currentUri = location.IsAbsoluteUri ? location : new Uri(currentUri, location);
                    continue;
                }

                return response;
            }

            throw new InvalidOperationException("업데이트 다운로드 리다이렉트 허용 횟수를 초과했습니다.");
        }

        private static void CleanupOldUpdateFiles(string tempDir, string keepPath)
        {
            try
            {
                foreach (var file in Directory.GetFiles(tempDir, "WinPurifyPro-*-Setup.exe*"))
                {
                    if (!string.Equals(file, keepPath, StringComparison.OrdinalIgnoreCase))
                    {
                        TryDeleteFile(file);
                    }
                }
            }
            catch { }
        }

        private static void TryDeleteFile(string path)
        {
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch { }
        }

        public static string FormatMegabytes(long bytes)
        {
            if (bytes <= 0) return "0.0 MB";
            return $"{bytes / (1024.0 * 1024.0):F1} MB";
        }

        /// <summary>
        /// SemVer 버전 비교 (latest > current)
        /// </summary>
        public static bool IsNewerVersion(string latest, string current)
        {
            try
            {
                static string StripSuffix(string v)
                {
                    string trimmed = (v ?? string.Empty).Trim().TrimStart('v', 'V');
                    int dash = trimmed.IndexOfAny(new[] { '-', '+' });
                    return dash >= 0 ? trimmed.Substring(0, dash) : trimmed;
                }

                string normLatest = StripSuffix(latest);
                string normCurrent = StripSuffix(current);

                if (Version.TryParse(normLatest, out var vLatest) && Version.TryParse(normCurrent, out var vCurrent))
                {
                    return vLatest > vCurrent;
                }

                var partsLatest = normLatest.Split('.').Select(p => int.TryParse(p, out var n) ? n : 0).ToArray();
                var partsCurrent = normCurrent.Split('.').Select(p => int.TryParse(p, out var n) ? n : 0).ToArray();

                int len = Math.Max(partsLatest.Length, partsCurrent.Length);
                for (int i = 0; i < len; i++)
                {
                    int l = i < partsLatest.Length ? partsLatest[i] : 0;
                    int c = i < partsCurrent.Length ? partsCurrent[i] : 0;
                    if (l > c) return true;
                    if (l < c) return false;
                }
            }
            catch { }

            return false;
        }
    }
}
