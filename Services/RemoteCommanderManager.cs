using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// 중앙 관제 콘솔(Commander)에서 네트워크 상의 다중 PC 노드를 원격 제어하는 클라이언트 매니저
    /// - TLS 1.3 (TCP 9874) 우선 암호화 채널 및 TOFU 인증서 지문 고정
    /// - 텔레메트리 요청 HMAC-SHA256 서명 인증 및 6자리 일회용 PIN 페어링 지원
    /// - 평문 SecretKey 네트워크 전송 완전 폐기
    /// </summary>
    public class RemoteCommanderManager
    {
        public static RemoteCommanderManager Instance { get; } = new RemoteCommanderManager();

        private readonly HttpClient _tlsHttpClient;
        private readonly ConcurrentDictionary<string, string> _expectedThumbprints = new(StringComparer.OrdinalIgnoreCase);

        private string _clusterSecretKey = string.Empty;
        public string ClusterSecretKey
        {
            get
            {
                if (string.IsNullOrEmpty(_clusterSecretKey))
                {
                    _clusterSecretKey = ClusterSecurityVault.GetOrCreateClusterKey();
                }
                return _clusterSecretKey;
            }
            set => _clusterSecretKey = value;
        }

        private RemoteCommanderManager()
        {
            var tlsHandler = new HttpClientHandler
            {
                ServerCertificateCustomValidationCallback = (requestMessage, cert, chain, sslPolicyErrors) =>
                {
                    if (requestMessage?.RequestUri == null || cert == null) return false;
                    string host = requestMessage.RequestUri.Host;
                    int port = requestMessage.RequestUri.Port;

                    _expectedThumbprints.TryGetValue(host, out string? expected);
                    var (isTrusted, _) = ClusterSecurityVault.VerifyOrPinNodeCertificate(host, port, cert, expected);
                    return isTrusted;
                }
            };

            _tlsHttpClient = new HttpClient(tlsHandler) { Timeout = TimeSpan.FromSeconds(90) };
        }

        public void RegisterExpectedThumbprint(string ip, string? thumbprint)
        {
            if (!string.IsNullOrWhiteSpace(ip) && !string.IsNullOrWhiteSpace(thumbprint))
            {
                _expectedThumbprints[ip.Trim()] = thumbprint.Trim();
            }
        }

        public void ClearExpectedThumbprint(string? ip)
        {
            if (!string.IsNullOrWhiteSpace(ip))
            {
                _expectedThumbprints.TryRemove(ip.Trim(), out _);
            }
        }

        public async Task<List<RemoteNodeItem>> DiscoverLocalNodesAsync(int timeoutMs = 2500)
        {
            var nodes = await HybridNodeDiscoveryService.DiscoverStudioNodesAsync(timeoutMs, enableSubnetProbeFallback: true);
            foreach (var node in nodes)
            {
                if (!string.IsNullOrWhiteSpace(node.TlsThumbprint))
                {
                    RegisterExpectedThumbprint(node.IpAddress, node.TlsThumbprint);
                }
            }
            return nodes;
        }

        private static string FormatHostForUri(string ip)
        {
            string trimmed = (ip ?? string.Empty).Trim();
            return trimmed.Contains(':') && !trimmed.StartsWith("[", StringComparison.Ordinal)
                ? $"[{trimmed}]"
                : trimmed;
        }

        /// <summary>
        /// 작업실 노드와 6자리 일회용 PIN으로 TLS 페어링하여 클러스터 키를 안전하게 동기화합니다.
        /// </summary>
        public async Task<StudioPairResponseDto> PairWithNodeAsync(string ip, int tlsPort, string pairingPin)
        {
            try
            {
                var reqDto = new StudioPairRequestDto
                {
                    PairingPin = pairingPin.Trim(),
                    CommanderMachineName = Environment.MachineName
                };
                string json = JsonSerializer.Serialize(reqDto);
                string url = $"https://{FormatHostForUri(ip)}:{tlsPort}/api/v1/auth/pair";

                using var cts = new CancellationTokenSource(8000);
                using var content = new StringContent(json, Encoding.UTF8, "application/json");
                using var resp = await _tlsHttpClient.PostAsync(url, content, cts.Token);
                string respJson = await resp.Content.ReadAsStringAsync(cts.Token);

                var pairResp = JsonSerializer.Deserialize<StudioPairResponseDto>(respJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
                               ?? new StudioPairResponseDto { Success = false, Message = "응답 파싱 실패" };

                if (resp.IsSuccessStatusCode && pairResp.Success && !string.IsNullOrWhiteSpace(pairResp.ClusterKey))
                {
                    ClusterSecretKey = pairResp.ClusterKey;
                    ClusterSecurityVault.SaveClusterKey(pairResp.ClusterKey);
                    RegisterExpectedThumbprint(ip, pairResp.TlsThumbprint);
                }

                return pairResp;
            }
            catch (Exception ex)
            {
                return new StudioPairResponseDto
                {
                    Success = false,
                    Message = $"TLS 페어링 연결 오류 ({ip}:{tlsPort}): {ex.Message}"
                };
            }
        }

        /// <summary>
        /// 특정 노드의 최신 텔레메트리 정보를 TLS 우선 + HMAC 서명 헤더로 조회합니다.
        /// </summary>
        public async Task<NodeTelemetryDto?> FetchTelemetryAsync(string ip, int port, int tlsPort = RemoteAgentService.DefaultTlsPort)
        {
            string localLanIp = RemoteAgentService.GetBestLocalIPv4Address();
            bool isLocal = (ip == "127.0.0.1" || ip == "localhost" || ip == "::1" || ip == localLanIp);
            int targetPort = tlsPort > 0 ? tlsPort : (port > 0 ? port : RemoteAgentService.DefaultTlsPort);

            try
            {
                using var cts = new CancellationTokenSource(3500);
                using var reqMsg = CreateSignedGetRequest($"https://{FormatHostForUri(ip)}:{targetPort}/api/v1/telemetry", "/api/v1/telemetry");
                using var resp = await _tlsHttpClient.SendAsync(reqMsg, cts.Token);
                if (resp.IsSuccessStatusCode)
                {
                    string json = await resp.Content.ReadAsStringAsync(cts.Token);
                    var dto = JsonSerializer.Deserialize<NodeTelemetryDto>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                    if (dto != null)
                    {
                        dto.TlsSupported = true;
                        RegisterExpectedThumbprint(ip, dto.TlsThumbprint);
                        return dto;
                    }
                }
            }
            catch { }

            if (isLocal)
            {
                try { return RemoteAgentService.Instance.CollectCurrentTelemetry(); } catch { }
            }

            return null;
        }

        private HttpRequestMessage CreateSignedGetRequest(string url, string canonicalPath)
        {
            string ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
            string nonce = Guid.NewGuid().ToString("N");
            string canonical = $"GET:{canonicalPath.ToLowerInvariant()}:{ts}:{nonce}";
            string signature = RemoteAgentService.ComputeHmacSha256(canonical, ClusterSecretKey);

            var req = new HttpRequestMessage(HttpMethod.Get, url);
            req.Headers.TryAddWithoutValidation("X-WinPurify-Signature", signature);
            req.Headers.TryAddWithoutValidation("X-WinPurify-Timestamp", ts);
            req.Headers.TryAddWithoutValidation("X-WinPurify-Nonce", nonce);
            return req;
        }

        public async Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchWakeOnLanAsync(IEnumerable<RemoteNodeItem> targetNodes)
        {
            var results = new List<(RemoteNodeItem Node, CommandResponseDto Response)>();
            var tasks = targetNodes.Select(node => Task.Run(() =>
            {
                bool sent = !string.IsNullOrWhiteSpace(node.MacAddress) && NativeEngineService.TrySendMagicPacket(node.MacAddress);
                var resp = new CommandResponseDto
                {
                    Success = sent,
                    Message = sent
                        ? $"네이티브 하드웨어 WOL 매직 패킷 송신 완료 ({node.Name} / {node.MacAddress})"
                        : $"WOL 패킷 송신 실패 (MAC 주소 미등록 또는 소켓 오류: {node.Name})"
                };
                lock (results) results.Add((node, resp));
            })).ToList();

            await Task.WhenAll(tasks);
            return results;
        }

        public uint PingNodeNative(string ip)
            => NativeEngineService.TryFastIcmpPing(ip, 1000, out uint rtt) ? rtt : 0;

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchCreateRestorePointAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/restore-point", new BatchCommandRequest { CommandType = "CreateRestorePoint" }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchApplyPresetAsync(IEnumerable<RemoteNodeItem> targetNodes, string presetName) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/apply-preset", new BatchCommandRequest { CommandType = "ApplyPreset", PresetName = presetName }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchQuickMaintenanceAsync(IEnumerable<RemoteNodeItem> targetNodes, int quickType = 0) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/quick-maintenance", new BatchCommandRequest { CommandType = "QuickMaintenance", QuickType = quickType }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchFlushDnsAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/dns-flush", new BatchCommandRequest { CommandType = "FlushDns" }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchRunDiagnosticsAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/diagnostics", new BatchCommandRequest { CommandType = "Diagnostics" }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchConfigureScheduleAsync(
            IEnumerable<RemoteNodeItem> targetNodes, string frequency, int dayOfWeek, int hour, int minute, string profile, bool autoTrimRam) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/schedule", new BatchCommandRequest
            {
                CommandType = "ConfigureSchedule",
                ScheduleFrequency = frequency,
                ScheduleDay = dayOfWeek,
                ScheduleHour = hour,
                ScheduleMinute = minute,
                ScheduleProfile = profile,
                ScheduleAutoTrimRam = autoTrimRam
            }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchUnregisterScheduleAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/unschedule", new BatchCommandRequest { CommandType = "UnregisterSchedule" }));

        public async Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchRebootAsync(IEnumerable<RemoteNodeItem> targetNodes)
        {
            return await ExecuteOrderedPowerBatchAsync(targetNodes, "Reboot", "/api/v1/batch/reboot", isReboot: true);
        }

        public async Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchShutdownAsync(IEnumerable<RemoteNodeItem> targetNodes)
        {
            return await ExecuteOrderedPowerBatchAsync(targetNodes, "Shutdown", "/api/v1/batch/shutdown", isReboot: false);
        }

        private async Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> ExecuteOrderedPowerBatchAsync(
            IEnumerable<RemoteNodeItem> targetNodes, string cmdType, string path, bool isReboot)
        {
            var results = new List<(RemoteNodeItem Node, CommandResponseDto Response)>();
            string localLan = RemoteAgentService.GetBestLocalIPv4Address();

            var nodeList = targetNodes.ToList();
            var remoteOnly = nodeList.Where(n => !(n.IpAddress == "127.0.0.1" || n.IpAddress == "localhost" || n.IpAddress == "::1" || n.IpAddress == localLan)).ToList();
            var localOnly = nodeList.Where(n => (n.IpAddress == "127.0.0.1" || n.IpAddress == "localhost" || n.IpAddress == "::1" || n.IpAddress == localLan)).ToList();

            if (remoteOnly.Count > 0)
            {
                var remoteResults = await ExecuteBatchFanOutAsync(remoteOnly, _ => (path, new BatchCommandRequest { CommandType = cmdType }));
                results.AddRange(remoteResults);
            }

            foreach (var node in localOnly)
            {
                var resp = await SendSignedCommandAsync(node.IpAddress, node.Port, node.TlsPort, path, new BatchCommandRequest { CommandType = cmdType });
                if (!resp.Success)
                {
                    try
                    {
                        if (isReboot) SystemPowerService.ScheduleForceReboot(3);
                        else SystemPowerService.ScheduleForceShutdown(3);
                        resp = new CommandResponseDto
                        {
                            Success = true,
                            Message = isReboot
                                ? "[로컬 직접 실행] 3초 후 4-Tier 시스템 강제 재부팅(/r /f) 시작"
                                : "[로컬 직접 실행] 3초 후 4-Tier 시스템 강제 종료(/s /f) 시작"
                        };
                    }
                    catch { }
                }
                results.Add((node, resp));
            }

            return results;
        }

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchRollbackSafepointAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/rollback", new BatchCommandRequest { CommandType = "Rollback" }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchZeroTraceResetAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/zero-trace-reset", new BatchCommandRequest { CommandType = "ZeroTraceReset" }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchPurgeAccountSessionsAsync(
            IEnumerable<RemoteNodeItem> targetNodes, string scenarioPreset = "workplace", bool terminateProcesses = true, List<string>? targetIds = null) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/account-purge", new BatchCommandRequest
            {
                CommandType = "AccountPurge",
                AccountPurgePreset = scenarioPreset,
                TerminateProcessesBeforePurge = terminateProcesses,
                TargetAccountIds = targetIds
            }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchSyncDefaultProfileAsync(IEnumerable<RemoteNodeItem> targetNodes, bool backupExisting = true) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/profile-sync", new BatchCommandRequest
            {
                CommandType = "ProfileSync",
                BackupExistingDefaultProfile = backupExisting
            }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchRestoreDefaultProfileAsync(IEnumerable<RemoteNodeItem> targetNodes) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/profile-restore", new BatchCommandRequest
            {
                CommandType = "ProfileRestore"
            }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchBrowserFactoryResetAsync(IEnumerable<RemoteNodeItem> targetNodes, string browserTarget = "all") =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/browser-factory-reset", new BatchCommandRequest
            {
                CommandType = "BrowserFactoryReset",
                BrowserTarget = browserTarget
            }));

        public Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> BatchFreshHandoverAsync(
            IEnumerable<RemoteNodeItem> targetNodes,
            string presetName = "PreviousUsersAndSessions",
            bool terminateProcesses = true,
            bool schedulePendingReboot = true,
            bool? includeWlanReset = null,
            bool dryRunOnly = false,
            bool? restartExplorerAfterReset = null,
            bool? createSafepoint = null,
            bool? removePreviousProfiles = null,
            string? customPresetName = null,
            List<string>? customTargetDomains = null,
            List<string>? customTargetArtifactIds = null,
            bool? runQuickMaintenance = null,
            bool? skipAutostartWipe = null,
            bool? logoffDisconnectedSessions = null,
            bool? createSystemRestorePoint = null) =>
            ExecuteBatchFanOutAsync(targetNodes, _ => ("/api/v1/batch/fresh-handover", new BatchCommandRequest
            {
                CommandType = "FreshHandover",
                PresetName = presetName,
                Preset = presetName,
                TerminateProcessesBeforePurge = terminateProcesses,
                SchedulePendingReboot = schedulePendingReboot,
                IncludeWlanReset = includeWlanReset,
                DryRunOnly = dryRunOnly,
                RestartExplorerAfterReset = restartExplorerAfterReset,
                CreateSafepoint = createSafepoint,
                RemovePreviousProfiles = removePreviousProfiles,
                CustomPresetName = customPresetName,
                CustomTargetDomains = customTargetDomains,
                CustomTargetArtifactIds = customTargetArtifactIds,
                RunQuickMaintenance = runQuickMaintenance,
                SkipAutostartWipe = skipAutostartWipe,
                LogoffDisconnectedSessions = logoffDisconnectedSessions,
                CreateSystemRestorePoint = createSystemRestorePoint
            }));

        private async Task<List<(RemoteNodeItem Node, CommandResponseDto Response)>> ExecuteBatchFanOutAsync(
            IEnumerable<RemoteNodeItem> targetNodes,
            Func<RemoteNodeItem, (string Path, BatchCommandRequest Request)> requestFactory)
        {
            var results = new List<(RemoteNodeItem Node, CommandResponseDto Response)>();
            var tasks = targetNodes.Select(node => Task.Run(async () =>
            {
                var (path, req) = requestFactory(node);
                var resp = await SendSignedCommandAsync(node.IpAddress, node.Port, node.TlsPort, path, req);
                lock (results) results.Add((node, resp));
            })).ToList();

            await Task.WhenAll(tasks);
            return results;
        }

        public async Task<CommandResponseDto> SendSingleNodeCommandAsync(
            RemoteNodeItem node,
            string commandType,
            string? presetName = null,
            int quickType = 0,
            string? accountPreset = "workplace",
            bool terminateProcesses = true,
            string? browserTarget = "all",
            bool? includeWlanReset = null)
        {
            string safeCmd = (commandType ?? string.Empty).Trim();
            string path = safeCmd.ToLowerInvariant() switch
            {
                "createrestorepoint" => "/api/v1/batch/restore-point",
                "quickmaintenance" => "/api/v1/batch/quick-maintenance",
                "applypreset" => "/api/v1/batch/apply-preset",
                "flushdns" => "/api/v1/batch/dns-flush",
                "diagnostics" => "/api/v1/batch/diagnostics",
                "rollback" => "/api/v1/batch/rollback",
                "zerotracereset" => "/api/v1/batch/zero-trace-reset",
                "accountpurge" or "zerotraceaccountpurge" or "accountsessionpurge" => "/api/v1/batch/account-purge",
                "profilesync" or "defaultprofilereplication" => "/api/v1/batch/profile-sync",
                "profilerestore" or "defaultprofilerestore" => "/api/v1/batch/profile-restore",
                "browserfactoryreset" => "/api/v1/batch/browser-factory-reset",
                "freshhandover" => "/api/v1/batch/fresh-handover",
                "reboot" => "/api/v1/batch/reboot",
                "shutdown" => "/api/v1/batch/shutdown",
                _ => $"/api/v1/batch/{safeCmd.ToLowerInvariant()}"
            };

            return await SendSignedCommandAsync(node.IpAddress, node.Port, node.TlsPort, path, new BatchCommandRequest
            {
                CommandType = safeCmd,
                PresetName = presetName,
                Preset = presetName,
                QuickType = quickType,
                AccountPurgePreset = accountPreset,
                TerminateProcessesBeforePurge = terminateProcesses,
                BrowserTarget = browserTarget ?? "all",
                IncludeWlanReset = includeWlanReset
            });
        }

        public async Task<(string? Nonce, bool UsedTls)> FetchChallengeNonceAsync(string ip, int port, int tlsPort = RemoteAgentService.DefaultTlsPort)
        {
            int targetPort = tlsPort > 0 ? tlsPort : (port > 0 ? port : RemoteAgentService.DefaultTlsPort);
            try
            {
                using var cts = new CancellationTokenSource(3500);
                using var resp = await _tlsHttpClient.GetAsync($"https://{FormatHostForUri(ip)}:{targetPort}/api/v1/auth/challenge", cts.Token);
                if (resp.IsSuccessStatusCode)
                {
                    string json = await resp.Content.ReadAsStringAsync(cts.Token);
                    var obj = JsonSerializer.Deserialize<AuthChallengeResponseDto>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                    return (obj?.ChallengeNonce, true);
                }
            }
            catch { }

            return (null, false);
        }

        private async Task<CommandResponseDto> SendSignedCommandAsync(
            string ip,
            int tlsOrLegacyPort,
            int tlsPort,
            string path,
            BatchCommandRequest req,
            bool forceChallengeHandshake = false)
        {
            string localLanIp = RemoteAgentService.GetBestLocalIPv4Address();
            bool isLocal = (ip == "127.0.0.1" || ip == "localhost" || ip == "::1" || ip == localLanIp);
            int targetTlsPort = tlsPort > 0 ? tlsPort : (tlsOrLegacyPort > 0 ? tlsOrLegacyPort : RemoteAgentService.DefaultTlsPort);

            // NEVER transmit SecretKey in JSON payload body
            req.SecretKey = string.Empty;

            bool isSensitiveCommand = forceChallengeHandshake ||
                string.Equals(req.CommandType, "Reboot", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "Shutdown", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "ZeroTraceReset", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "Rollback", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "FreshHandover", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "AccountPurge", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "ProfileSync", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "ProfileRestore", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(req.CommandType, "BrowserFactoryReset", StringComparison.OrdinalIgnoreCase);

            long handshakeLatency = 0;

            if (isSensitiveCommand)
            {
                var swHandshake = System.Diagnostics.Stopwatch.StartNew();
                var (challengeNonce, _) = await FetchChallengeNonceAsync(ip, targetTlsPort, targetTlsPort);
                swHandshake.Stop();
                handshakeLatency = swHandshake.ElapsedMilliseconds;

                if (!string.IsNullOrEmpty(challengeNonce))
                {
                    try
                    {
                        long ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                        string nonce = Guid.NewGuid().ToString("N");
                        req.Timestamp = ts;
                        req.Nonce = nonce;
                        req.ChallengeNonce = challengeNonce;

                        string rawJson = JsonSerializer.Serialize(req);
                        string challengePayload = $"{challengeNonce}:{req.CommandType}:{rawJson}";
                        string challengeSig = RemoteAgentService.ComputeHmacSha256(challengePayload, ClusterSecretKey);

                        using var response = await PostWithTlsAsync(ip, targetTlsPort, path, rawJson, challengeSig, ts, nonce, challengeNonce);
                        string respJson = await response.Content.ReadAsStringAsync();

                        if (response.IsSuccessStatusCode)
                        {
                            var dto = JsonSerializer.Deserialize<CommandResponseDto>(respJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
                                   ?? new CommandResponseDto { Success = true, Message = "Executed via TLS + Challenge-Response" };
                            dto.HandshakeLatencyMs = handshakeLatency;
                            return dto;
                        }

                        // HTTP 응답(400/401/403/500 등)을 이미 수신한 경우 비챌린지 경로로 중복 재전송하지 않고 즉시 반환
                        return BuildAuthFailureDto(response, respJson, handshakeLatency);
                    }
                    catch (Exception ex)
                    {
                        if (isLocal)
                        {
                            var localFallback = await TryLocalDirectExecutionAsync(path, req, handshakeLatency);
                            if (localFallback != null) return localFallback;
                        }
                        return new CommandResponseDto
                        {
                            Success = false,
                            Message = $"Challenge-Response Connection Error: {ex.Message} ({ip}:{targetTlsPort})",
                            HandshakeLatencyMs = handshakeLatency
                        };
                    }
                }
            }

            try
            {
                long ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                string nonce = Guid.NewGuid().ToString("N");
                req.Timestamp = ts;
                req.Nonce = nonce;
                req.ChallengeNonce = null;
                req.ChallengeSignature = null;

                string json = JsonSerializer.Serialize(req);
                string signature = RemoteAgentService.ComputeHmacSha256(json, ClusterSecretKey);

                bool shouldRetryChallenge = false;
                CommandResponseDto? failureDto = null;

                using (var response = await PostWithTlsAsync(ip, targetTlsPort, path, json, signature, ts, nonce, null))
                {
                    string respJson = await response.Content.ReadAsStringAsync();

                    if (response.IsSuccessStatusCode)
                    {
                        var successDto = JsonSerializer.Deserialize<CommandResponseDto>(respJson, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })
                               ?? new CommandResponseDto { Success = true, Message = "Command executed successfully" };
                        successDto.HandshakeLatencyMs = handshakeLatency;
                        return successDto;
                    }

                    if (response.StatusCode == HttpStatusCode.Unauthorized && !forceChallengeHandshake)
                    {
                        shouldRetryChallenge = true;
                    }
                    else
                    {
                        failureDto = BuildAuthFailureDto(response, respJson, handshakeLatency);
                    }
                }

                if (shouldRetryChallenge)
                {
                    return await SendSignedCommandAsync(ip, targetTlsPort, targetTlsPort, path, req, forceChallengeHandshake: true);
                }

                if (isLocal)
                {
                    var localFallback = await TryLocalDirectExecutionAsync(path, req, handshakeLatency);
                    if (localFallback != null) return localFallback;
                }

                return failureDto!;
            }
            catch (Exception ex)
            {
                if (isLocal)
                {
                    var localFallback = await TryLocalDirectExecutionAsync(path, req, handshakeLatency);
                    if (localFallback != null) return localFallback;
                }

                return new CommandResponseDto { Success = false, Message = $"Connection Error: {ex.Message} ({ip}:{targetTlsPort})", HandshakeLatencyMs = handshakeLatency };
            }
        }

        private async Task<HttpResponseMessage> PostWithTlsAsync(
            string ip, int tlsPort, string path, string jsonBody,
            string signature, long ts, string nonce, string? challengeNonce)
        {
            var msg = new HttpRequestMessage(HttpMethod.Post, $"https://{FormatHostForUri(ip)}:{tlsPort}{path}")
            {
                Content = new StringContent(jsonBody, Encoding.UTF8, "application/json")
            };
            msg.Headers.Add("X-WinPurify-Signature", signature);
            msg.Headers.Add("X-WinPurify-Timestamp", ts.ToString());
            msg.Headers.Add("X-WinPurify-Nonce", nonce);
            if (!string.IsNullOrEmpty(challengeNonce))
            {
                msg.Headers.Add("X-WinPurify-Challenge-Nonce", challengeNonce);
                msg.Headers.Add("X-WinPurify-Challenge-Signature", signature);
            }
            using (msg)
            {
                return await _tlsHttpClient.SendAsync(msg);
            }
        }

        private static CommandResponseDto BuildAuthFailureDto(HttpResponseMessage response, string respJson, long handshakeLatency)
        {
            var failDto = new CommandResponseDto
            {
                Success = false,
                Message = $"HTTP {(int)response.StatusCode}: {respJson}",
                HandshakeLatencyMs = handshakeLatency
            };
            if (response.Headers.TryGetValues("X-WinPurify-Auth-Error-Point", out var errPoints)) failDto.AuthErrorPoint = errPoints.FirstOrDefault();
            if (response.Headers.TryGetValues("X-WinPurify-AuthCategory", out var categories)) failDto.AuthCategory = categories.FirstOrDefault();
            return failDto;
        }

        private static async Task<CommandResponseDto?> TryLocalDirectExecutionAsync(string path, BatchCommandRequest req, long handshakeLatency)
        {
            try
            {
                var directResp = await RemoteAgentService.Instance.ExecuteBatchCommandAsync(path, req);
                directResp.Message = $"[로컬 엔진 직접 실행] {directResp.Message}";
                directResp.HandshakeLatencyMs = handshakeLatency;
                directResp.TransportProtocol = "Local In-Process";
                return directResp;
            }
            catch
            {
                if (string.Equals(req.CommandType, "Reboot", StringComparison.OrdinalIgnoreCase))
                {
                    SystemPowerService.ScheduleForceReboot(3);
                    return new CommandResponseDto { Success = true, Message = "[로컬 비상 직접 실행] 3초 후 4-Tier 시스템 강제 재부팅(/r /f) 시작", HandshakeLatencyMs = handshakeLatency };
                }
                if (string.Equals(req.CommandType, "Shutdown", StringComparison.OrdinalIgnoreCase))
                {
                    SystemPowerService.ScheduleForceShutdown(3);
                    return new CommandResponseDto { Success = true, Message = "[로컬 비상 직접 실행] 3초 후 4-Tier 시스템 강제 종료(/s /f) 시작", HandshakeLatencyMs = handshakeLatency };
                }
                return null;
            }
        }
    }
}
