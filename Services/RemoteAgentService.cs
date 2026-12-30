using System;
using System.Collections.Generic;
using System.Collections.Specialized;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// 대상 PC에서 실행되는 선택적(Opt-In) 백그라운드 관리 에이전트 서비스
    /// - TCP 9874 TLS 1.2/1.3 암호화 HTTPS 수신기 (Zero-Config ECDSA 자체 서명 인증서)
    /// - UDP 9871 포트 자동 브로드캐스트 탐색 응답 (TLS 지문/포트 광고 포함)
    /// - Win32 DPAPI 클러스터 키 금고 + 평문 통신(HTTP 9870) 전면 폐기
    /// </summary>
    public class RemoteAgentService : IDisposable
    {
        public static RemoteAgentService Instance { get; } = new RemoteAgentService();

        public const int DefaultDiscoveryPort = 9871;
        public const int DefaultTlsPort = 9874;

        private RemoteTlsServer? _tlsServer;
        private UdpClient? _udpDiscoveryListener;
        private CancellationTokenSource? _cts;
        private bool _isRunning = false;

        public bool IsRunning => _isRunning;
        public bool IsTlsActive => _tlsServer?.IsListening == true;
        public int ActiveTlsPort { get; private set; } = DefaultTlsPort;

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
            set
            {
                if (!string.IsNullOrWhiteSpace(value))
                {
                    _clusterSecretKey = value.Trim();
                    ClusterSecurityVault.SaveClusterKey(_clusterSecretKey);
                }
            }
        }

        public string AllowedAdminIp { get; set; } = "*";

        public event Action<string>? LogOccurred;

        public static event EventHandler<RemoteCommandActionEventArgs>? RemoteCommandExecuting;
        public static event EventHandler<RemoteCommandActionEventArgs>? RemoteCommandCompleted;

        private RemoteAgentService() { }

        public void StartAgent(int tlsPort = DefaultTlsPort, int udpPort = DefaultDiscoveryPort)
        {
            if (_isRunning) return;

            if (AppEnvironment.IsPortable)
            {
                LogOccurred?.Invoke("[RemoteAgent] 포터블 모드 감지: 보안 정책에 따라 원격 커맨더 명령 수신 에이전트가 가동되지 않습니다 (데스크탑 정식 설치 전용).");
                return;
            }

            try
            {
                _ = ClusterSecretKey;
                ActiveTlsPort = tlsPort;
                _cts = new CancellationTokenSource();

                // 0. Embedded Zero-Config TLS 1.3 Server (TCP 9874)
                bool tlsStarted = false;
                try
                {
                    var cert = ClusterSecurityVault.GetOrCreateTlsCertificate();
                    _tlsServer = new RemoteTlsServer(tlsPort, cert, HandleApiRequestAsync);
                    _tlsServer.Start(_cts.Token);
                    tlsStarted = _tlsServer.IsListening;
                }
                catch (Exception tlsEx)
                {
                    LogOccurred?.Invoke($"[RemoteAgent 경고] TLS 서버 시작 실패 (TCP:{tlsPort}): {tlsEx.Message}");
                }

                if (!tlsStarted)
                {
                    LogOccurred?.Invoke($"[RemoteAgent 중단] TLS 에이전트 포트(TCP:{tlsPort})를 열 수 없습니다.");
                    _cts.Dispose();
                    _cts = null;
                    return;
                }

                // 1. UDP Discovery Listener (UDP 9871 with SO_REUSEADDR)
                try
                {
                    var udpSocket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
                    udpSocket.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
                    udpSocket.Bind(new IPEndPoint(IPAddress.Any, udpPort));
                    _udpDiscoveryListener = new UdpClient { Client = udpSocket };
                    _ = Task.Run(() => ProcessUdpDiscoveryAsync(_cts.Token));
                }
                catch (Exception ex)
                {
                    LogOccurred?.Invoke($"[RemoteAgent] UDP Discovery 포트 바인딩 스킵 ({udpPort}): {ex.Message}");
                }

                _isRunning = true;
                string thumbShort = ClusterSecurityVault.GetLocalTlsThumbprint();
                if (thumbShort.Length > 12) thumbShort = thumbShort.Substring(0, 12);
                LogOccurred?.Invoke($"[RemoteAgent] 보안 원격 에이전트 가동 완료 (TLS:{tlsPort} [{thumbShort}], UDP:{udpPort}, DPAPI 금고 활성)");

                FirewallService.EnsureRemotePortsFirewallRulesAsync(udpPort, tlsPort);
            }
            catch (Exception ex)
            {
                LogOccurred?.Invoke($"[RemoteAgent] 에이전트 시작 실패: {ex.Message}");
                StopAgent();
            }
        }

        public void StopAgent()
        {
            bool wasRunning = _isRunning;
            if (!wasRunning && _cts == null && _tlsServer == null && _udpDiscoveryListener == null) return;

            try
            {
                try { _cts?.Cancel(); } catch { }
                try { _tlsServer?.Stop(); } catch { }
                try { _tlsServer?.Dispose(); } catch { }
                _tlsServer = null;
                try { _udpDiscoveryListener?.Close(); } catch { }
                try { _udpDiscoveryListener?.Dispose(); } catch { }
                _udpDiscoveryListener = null;
            }
            catch { }
            finally
            {
                try { _cts?.Dispose(); } catch { }
                _cts = null;
                _isRunning = false;
                if (wasRunning)
                {
                    LogOccurred?.Invoke("[RemoteAgent] 원격 관제 에이전트 중지됨");
                }
            }
        }

        private async Task ProcessUdpDiscoveryAsync(CancellationToken token)
        {
            while (!token.IsCancellationRequested && _udpDiscoveryListener != null)
            {
                try
                {
                    var result = await _udpDiscoveryListener.ReceiveAsync(token);
                    string message = Encoding.UTF8.GetString(result.Buffer);

                    if (message.StartsWith("WINPURIFY_DISCOVER_PING"))
                    {
                        string bestLocalIp = GetBestLocalIPv4Address();
                        string thumbprint = ClusterSecurityVault.GetLocalTlsThumbprint();
                        int advertisedTls = IsTlsActive ? ActiveTlsPort : DefaultTlsPort;
                        string response = $"WINPURIFY_DISCOVER_PONG|{Environment.MachineName}|{advertisedTls}|{Environment.OSVersion}|ONLINE|{bestLocalIp}|{advertisedTls}|{thumbprint}";
                        byte[] respBytes = Encoding.UTF8.GetBytes(response);
                        await _udpDiscoveryListener.SendAsync(respBytes, respBytes.Length, result.RemoteEndPoint);
                        LogOccurred?.Invoke($"[RemoteAgent] 콘솔({result.RemoteEndPoint.Address}) 탐색 응답 (IP: {bestLocalIp}, TLS: {advertisedTls})");
                    }
                }
                catch (OperationCanceledException) { break; }
                catch (Exception ex)
                {
                    if (token.IsCancellationRequested) break;
                    Debug.WriteLine($"[RemoteAgent] UDP Discovery Error: {ex.Message}");
                }
            }
        }

        public static string GetBestLocalIPv4Address()
        {
            try
            {
                using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
                socket.Connect("8.8.8.8", 65530);
                if (socket.LocalEndPoint is IPEndPoint endPoint && endPoint.Address != null)
                {
                    var ip = endPoint.Address;
                    if (!IPAddress.IsLoopback(ip) && ip.AddressFamily == AddressFamily.InterNetwork)
                    {
                        string ipStr = ip.ToString();
                        if (!ipStr.StartsWith("169.254.")) return ipStr;
                    }
                }
            }
            catch { }

            try
            {
                var interfaces = NetworkInterface.GetAllNetworkInterfaces()
                    .Where(nic => nic.OperationalStatus == OperationalStatus.Up
                               && nic.NetworkInterfaceType != NetworkInterfaceType.Loopback)
                    .OrderByDescending(nic => GetAdapterPriority(nic));

                foreach (var adapter in interfaces)
                {
                    var ipProps = adapter.GetIPProperties();
                    bool hasGateway = ipProps.GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.Any.Equals(g.Address));

                    foreach (var uni in ipProps.UnicastAddresses)
                    {
                        if (uni.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(uni.Address))
                        {
                            string addrStr = uni.Address.ToString();
                            if (!addrStr.StartsWith("169.254.") && hasGateway) return addrStr;
                        }
                    }
                }

                foreach (var adapter in interfaces)
                {
                    var ipProps = adapter.GetIPProperties();
                    foreach (var uni in ipProps.UnicastAddresses)
                    {
                        if (uni.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(uni.Address))
                        {
                            string addrStr = uni.Address.ToString();
                            if (!addrStr.StartsWith("169.254.")) return addrStr;
                        }
                    }
                }
            }
            catch { }

            return "127.0.0.1";
        }

        private static int GetAdapterPriority(NetworkInterface nic)
        {
            string desc = (nic.Description + " " + nic.Name).ToLowerInvariant();
            if (desc.Contains("virtual") || desc.Contains("hyper-v") || desc.Contains("vethernet") ||
                desc.Contains("wsl") || desc.Contains("vmware") || desc.Contains("virtualbox") ||
                desc.Contains("npcap") || desc.Contains("tap") || desc.Contains("vpn") ||
                desc.Contains("bluetooth") || desc.Contains("pseudo") || desc.Contains("tunnel"))
            {
                return 10;
            }
            if (nic.NetworkInterfaceType == NetworkInterfaceType.Ethernet) return 100;
            if (nic.NetworkInterfaceType == NetworkInterfaceType.Wireless80211) return 90;
            return 50;
        }

        public async Task<ApiDispatchResponse> HandleApiRequestAsync(
            string httpMethod,
            string path,
            NameValueCollection headers,
            string body,
            string clientIp,
            bool isTls)
        {
            var resp = new ApiDispatchResponse();

            if (AllowedAdminIp != "*" && AllowedAdminIp != clientIp && clientIp != "127.0.0.1" && clientIp != "::1")
            {
                LogOccurred?.Invoke($"[RemoteAgent 보안 차단] 비인가 IP 접속 시도: {clientIp}");
                resp.StatusCode = 403;
                resp.JsonBody = JsonSerializer.Serialize(new { error = "Unauthorized IP Address" });
                return resp;
            }

            if (AppEnvironment.IsPortable)
            {
                LogOccurred?.Invoke($"[RemoteAgent 보안 정책 차단] 포터블 모드는 원격 커맨더 명령을 수신하지 않습니다. (Client: {clientIp})");
                resp.StatusCode = 403;
                resp.JsonBody = JsonSerializer.Serialize(new CommandResponseDto
                {
                    Success = false,
                    Message = "포터블 실행 파일은 원격 커맨더 명령을 수신하지 않습니다. (Windows 서비스 정식 설치 환경 전용)"
                });
                return resp;
            }

            try
            {
                if (httpMethod == "GET" && path == "/api/v1/telemetry")
                {
                    string? secFetchSite = headers["Sec-Fetch-Site"];
                    var (isAuth, errPoint, reason) = RemoteAuthValidator.VerifyTelemetryRequest(
                        headers, secFetchSite, httpMethod, path, clientIp, ClusterSecretKey);

                    if (!isAuth)
                    {
                        resp.StatusCode = 401;
                        resp.ExtraHeaders["X-WinPurify-AuthCategory"] = "TelemetryAuthRequired";
                        resp.ExtraHeaders["X-WinPurify-Auth-Error-Point"] = errPoint;
                        resp.JsonBody = JsonSerializer.Serialize(new
                        {
                            success = false,
                            error = reason,
                            errorPoint = errPoint,
                            tlsPort = ActiveTlsPort,
                            tlsThumbprint = ClusterSecurityVault.GetLocalTlsThumbprint()
                        });
                        return resp;
                    }

                    var telemetry = CollectCurrentTelemetry();
                    resp.StatusCode = 200;
                    resp.JsonBody = JsonSerializer.Serialize(telemetry);
                    return resp;
                }

                if ((httpMethod == "GET" || httpMethod == "POST") && path == "/api/v1/auth/challenge")
                {
                    var challenge = RemoteAuthValidator.IssueChallenge(clientIp);
                    LogOccurred?.Invoke($"[RemoteAgent Challenge] Challenge Nonce 발급 (Client: {clientIp}, TLS: {isTls})");
                    resp.StatusCode = 200;
                    resp.JsonBody = JsonSerializer.Serialize(challenge);
                    return resp;
                }

                if (httpMethod == "POST" && path == "/api/v1/auth/pair")
                {
                    // Zero-Config 6-Digit PIN Studio Pairing (Only over TLS or localhost to protect key exchange)
                    if (!isTls && clientIp != "127.0.0.1" && clientIp != "::1")
                    {
                        resp.StatusCode = 403;
                        resp.JsonBody = JsonSerializer.Serialize(new StudioPairResponseDto
                        {
                            Success = false,
                            Message = "페어링 키 교환은 암호화된 TLS 1.3 채널(TCP:9874)을 통해서만 허용됩니다."
                        });
                        return resp;
                    }

                    StudioPairRequestDto? pairReq = null;
                    if (!string.IsNullOrWhiteSpace(body))
                    {
                        try
                        {
                            pairReq = JsonSerializer.Deserialize<StudioPairRequestDto>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                        }
                        catch (JsonException)
                        {
                            resp.StatusCode = 400;
                            resp.JsonBody = JsonSerializer.Serialize(new StudioPairResponseDto
                            {
                                Success = false,
                                Message = "유효하지 않은 페어링 요청 JSON 형식입니다."
                            });
                            return resp;
                        }
                    }
                    if (pairReq == null || !ClusterSecurityVault.VerifyAndConsumePairingPin(pairReq.PairingPin))
                    {
                        LogOccurred?.Invoke($"[RemoteAgent 페어링 거부] 잘못되었거나 만료된 6자리 PIN ({clientIp})");
                        resp.StatusCode = 401;
                        resp.JsonBody = JsonSerializer.Serialize(new StudioPairResponseDto
                        {
                            Success = false,
                            Message = "페어링 PIN이 일치하지 않거나 만료되었습니다."
                        });
                        return resp;
                    }

                    LogOccurred?.Invoke($"[RemoteAgent 페어링 성공] '{pairReq.CommanderMachineName}' ({clientIp})에 DPAPI 클러스터 키 안전 동기화 완료");
                    resp.StatusCode = 200;
                    resp.JsonBody = JsonSerializer.Serialize(new StudioPairResponseDto
                    {
                        Success = true,
                        Message = "작업실 Zero-Config TLS 페어링 및 클러스터 키 동기화 성공",
                        ClusterKey = ClusterSecretKey,
                        TlsThumbprint = ClusterSecurityVault.GetLocalTlsThumbprint(),
                        TlsPort = ActiveTlsPort
                    });
                    return resp;
                }

                if (httpMethod == "POST" && path.StartsWith("/api/v1/batch/"))
                {
                    BatchCommandRequest? batchReq = null;
                    if (!string.IsNullOrWhiteSpace(body))
                    {
                        try
                        {
                            batchReq = JsonSerializer.Deserialize<BatchCommandRequest>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                        }
                        catch (JsonException)
                        {
                            resp.StatusCode = 400;
                            resp.JsonBody = JsonSerializer.Serialize(new CommandResponseDto
                            {
                                Success = false,
                                Message = "유효하지 않은 배치 명령 JSON 형식입니다.",
                                ExecutionTimeMs = 0,
                                TransportProtocol = "TLS 1.3/HTTPS"
                            });
                            return resp;
                        }
                    }

                    var authResult = RemoteAuthValidator.VerifySecurityToken(
                        batchReq,
                        body,
                        headers,
                        headers["Sec-Fetch-Site"],
                        clientIp,
                        ClusterSecretKey,
                        msg => LogOccurred?.Invoke(msg));

                    if (!authResult.IsValid)
                    {
                        LogOccurred?.Invoke($"[RemoteAgent 보안 401 거부] ({clientIp}) -> [{authResult.ErrorPoint}] ({authResult.FailureCategory}): {authResult.FailureReason}");
                        resp.StatusCode = 401;
                        resp.ExtraHeaders["X-WinPurify-NodeTimestamp"] = authResult.NodeTimestamp.ToString();
                        resp.ExtraHeaders["X-WinPurify-ClockOffset"] = authResult.ClockOffsetSeconds.ToString();
                        resp.ExtraHeaders["X-WinPurify-AuthCategory"] = authResult.FailureCategory;
                        resp.ExtraHeaders["X-WinPurify-Auth-Error-Point"] = authResult.ErrorPoint;
                        resp.ExtraHeaders["X-WinPurify-Error-Point"] = authResult.ErrorPoint;

                        resp.JsonBody = JsonSerializer.Serialize(new CommandResponseDto
                        {
                            Success = false,
                            Message = $"[{authResult.ErrorPoint}] {authResult.FailureReason}",
                            ExecutionDetails = authResult.ExecutionDetails,
                            ExecutionTimeMs = 0,
                            TransportProtocol = "TLS 1.3/HTTPS"
                        });
                        return resp;
                    }

                    if (batchReq == null)
                    {
                        resp.StatusCode = 400;
                        resp.JsonBody = JsonSerializer.Serialize(new CommandResponseDto { Success = false, Message = "Invalid request payload" });
                        return resp;
                    }

                    var result = await ExecuteBatchCommandAsync(path, batchReq, clientIp);
                    result.TransportProtocol = "TLS 1.3/HTTPS";
                    resp.StatusCode = 200;
                    resp.JsonBody = JsonSerializer.Serialize(result);
                    return resp;
                }

                resp.StatusCode = 404;
                resp.JsonBody = JsonSerializer.Serialize(new { error = "Not Found" });
                return resp;
            }
            catch (Exception ex)
            {
                resp.StatusCode = 500;
                resp.JsonBody = JsonSerializer.Serialize(new { error = ex.Message });
                return resp;
            }
        }

        public NodeTelemetryDto CollectCurrentTelemetry()
        {
            int totalModules = CustomModuleService.LoadAllModules().Count;
            var dto = new NodeTelemetryDto
            {
                NodeName = Environment.MachineName,
                OsVersion = Environment.OSVersion.ToString(),
                ClientIp = GetBestLocalIPv4Address(),
                IsNativeCoreActive = NativeEngineService.IsNativeCoreAvailable(),
                AppliedRulesCount = totalModules,
                TotalRulesCount = totalModules,
                OptimizationScore = 95,
                TlsPort = ActiveTlsPort,
                TlsSupported = IsTlsActive,
                TlsThumbprint = ClusterSecurityVault.GetLocalTlsThumbprint(),
                SecurityMode = IsTlsActive ? "TLS 1.3 + HMAC-SHA256" : "Offline"
            };

            try
            {
                if (NativeEngineService.TryQueryFleetHealth(out uint cpu, out long freeRam, out long totalRam, out long freeDisk, out int procCount))
                {
                    double usedRamGb = (totalRam - freeRam) / (1024.0 * 1024.0 * 1024.0);
                    double totalRamGb = totalRam / (1024.0 * 1024.0 * 1024.0);
                    double diskFreeGb = freeDisk / (1024.0 * 1024.0 * 1024.0);
                    double ramPct = (totalRam > 0) ? ((double)(totalRam - freeRam) / totalRam) * 100.0 : 0;

                    dto.CpuUsagePercent = cpu;
                    dto.RamUsagePercent = ramPct;
                    dto.RamUsageText = $"{usedRamGb:F1} / {totalRamGb:F1} GB";
                    dto.DiskFreeText = $"{diskFreeGb:F1} GB Free";
                }
                else
                {
                    var mem = SystemDiagnosticsService.GetSystemMemoryInfo();
                    dto.RamUsagePercent = mem.usagePercent;
                    dto.RamUsageText = $"{mem.usedGb:F1} / {mem.totalGb:F1} GB";
                    dto.DiskFreeText = $"{SystemDiagnosticsService.GetSystemDriveFreeSpaceGb():F1} GB Free";
                    dto.CpuUsagePercent = SystemDiagnosticsService.GetCurrentCpuUsagePercent();
                }
            }
            catch { }

            return dto;
        }

        public async Task<CommandResponseDto> ExecuteBatchCommandAsync(string path, BatchCommandRequest req, string clientIp = "127.0.0.1")
        {
            var sw = Stopwatch.StartNew();
            var response = new CommandResponseDto
            {
                Success = true,
                IsolationMode = IsolatedWorkerService.QueryCurrentProcessJobStatus(),
                WorkerPid = Environment.ProcessId
            };

            string cmdType = req.CommandType;
            if (string.IsNullOrEmpty(cmdType))
            {
                if (path.EndsWith("/restore-point")) cmdType = "CreateRestorePoint";
                else if (path.EndsWith("/quick-maintenance")) cmdType = "QuickMaintenance";
                else if (path.EndsWith("/dns-flush")) cmdType = "FlushDns";
                else if (path.EndsWith("/apply-preset")) cmdType = "ApplyPreset";
                else if (path.EndsWith("/schedule")) cmdType = "ConfigureSchedule";
                else if (path.EndsWith("/unschedule")) cmdType = "UnregisterSchedule";
                else if (path.EndsWith("/diagnostics")) cmdType = "Diagnostics";
                else if (path.EndsWith("/reboot")) cmdType = "Reboot";
                else if (path.EndsWith("/rollback")) cmdType = "Rollback";
                else if (path.EndsWith("/zero-trace-reset")) cmdType = "ZeroTraceReset";
                else if (path.EndsWith("/account-purge")) cmdType = "AccountPurge";
                else if (path.EndsWith("/profile-sync")) cmdType = "ProfileSync";
                else if (path.EndsWith("/profile-restore")) cmdType = "ProfileRestore";
                else if (path.EndsWith("/browser-factory-reset")) cmdType = "BrowserFactoryReset";
                else if (path.EndsWith("/fresh-handover")) cmdType = "FreshHandover";
                else if (path.EndsWith("/shutdown")) cmdType = "Shutdown";
                else cmdType = "RemoteCommand";
            }

            string title = cmdType switch
            {
                "CreateRestorePoint" => "Windows 시스템 복원 지점 생성",
                "QuickMaintenance" => req.QuickType switch
                {
                    1 => "휴지통 비우기 고속 정화",
                    2 => "DNS 캐시 플러시 & 소켓 갱신",
                    3 => "임시 파일(Temp) 청소",
                    _ => "통합 고속 정화 (휴지통/DNS/Temp)"
                },
                "FlushDns" => "DNS 캐시 플러시 & 소켓 갱신",
                "ApplyPreset" => $"[{req.PresetName ?? "Safe"}] 원격 최적화 프리셋 일괄 배포",
                "ConfigureSchedule" => "자동 정화 스케줄러 등록",
                "UnregisterSchedule" => "자동 정화 스케줄러 해제",
                "Diagnostics" or "Benchmark" => "시스템 하드웨어/OS 원격 정밀 진단",
                "Reboot" => "원격 시스템 안전 재부팅",
                "Shutdown" => "원격 시스템 안전 종료",
                "Rollback" => "최신 세이프포인트 원격 롤백 복원",
                "ZeroTraceReset" => "Zero-Trace 보안 정화 & 실행 흔적 초기화",
                "FreshHandover" => $"새 사용자 클린 환경 인수인계 초기화 ({req.PresetName ?? req.Preset ?? "PreviousUsersAndSessions"})",
                "AccountPurge" or "ZeroTraceAccountPurge" or "AccountSessionPurge" => "통합 계정 & 세션 토큰 정화 (Zero-Trace)",
                "ProfileSync" or "DefaultProfileReplication" => "Windows 기본 프로필(Default) 덮어쓰기 복제 배포",
                "ProfileRestore" or "DefaultProfileRestore" => "Windows 기본 프로필(Default) 순정 원본 롤백 복원",
                "BrowserFactoryReset" => $"브라우저 공장 초기화 ({req.BrowserTarget ?? "All"})",
                _ => $"원격 명령 실행 ({cmdType})"
            };

            var execArgs = new RemoteCommandActionEventArgs
            {
                CommandType = cmdType,
                CommandTitle = title,
                ClientIp = clientIp,
                Status = "Running",
                Timestamp = DateTime.Now
            };

            try { RemoteCommandExecuting?.Invoke(this, execArgs); } catch { }

            try
            {
                if (path.EndsWith("/restore-point") || string.Equals(req.CommandType, "CreateRestorePoint", StringComparison.OrdinalIgnoreCase))
                {
                    string desc = !string.IsNullOrWhiteSpace(req.PresetName)
                        ? $"WinPurify Pro Remote ({req.PresetName})"
                        : "WinPurify Pro Remote Commander Snapshot";

                    var (resSuccess, resMessage, resElapsed) = await LiveSafepointService.CreateSnapshotDetailedAsync(desc);
                    sw.Stop();
                    response.Success = resSuccess;
                    response.Message = resMessage;
                    response.ExecutionTimeMs = resElapsed > 0 ? resElapsed : sw.ElapsedMilliseconds;
                    LogOccurred?.Invoke($"[RemoteAgent] 중앙 관제 콘솔 명령: 시스템 복원 지점 생성 결과 - {resMessage} ({response.ExecutionTimeMs}ms)");
                }
                else if (path.EndsWith("/quick-maintenance") || string.Equals(req.CommandType, "QuickMaintenance", StringComparison.OrdinalIgnoreCase))
                {
                    if (req.QuickType == 0)
                    {
                        int r1 = NativeEngineService.TryExecuteQuickMaintenance(1);
                        response.StepLogs.Add($"[RecycleBin] Code={r1}");
                        int r2 = NativeEngineService.TryExecuteQuickMaintenance(2);
                        response.StepLogs.Add($"[DNS] Code={r2}");
                        int r3 = NativeEngineService.TryExecuteQuickMaintenance(3);
                        response.StepLogs.Add($"[TempPurge] Code={r3}");
                        sw.Stop();
                        response.Success = (r1 > 0 || r2 > 0 || r3 > 0);
                        if (!response.Success)
                        {
                            response.FailureDiagnosis = "QUICK_MAINTENANCE_ALL_FAILED";
                        }
                        response.Message = response.Success
                            ? "통합 고속 정화 완료 (휴지통/DNS/Temp 일괄 실행됨)"
                            : "통합 고속 정화 실행 실패 또는 대상 없음 (Recycle/DNS/Temp 모두 Code=0)";
                        response.ExecutionDetails = $"RecycleBin: {r1}, DNS: {r2}, Temp: {r3}, Isolation: {response.IsolationMode}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    else if (req.QuickType >= 1 && req.QuickType <= 3)
                    {
                        int res = NativeEngineService.TryExecuteQuickMaintenance(req.QuickType);
                        sw.Stop();
                        string typeName = req.QuickType == 1 ? "휴지통 비우기" : req.QuickType == 2 ? "DNS 캐시 플러시" : "임시 파일 청소";
                        response.StepLogs.Add($"[{typeName}] Code={res}");
                        response.Success = res > 0;
                        if (!response.Success)
                        {
                            response.FailureDiagnosis = $"QUICK_MAINTENANCE_TYPE_{req.QuickType}_FAILED";
                        }
                        response.Message = response.Success
                            ? $"{typeName} 실행 완료 (Code: {res})"
                            : $"{typeName} 실행 실패 (Code: {res})";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    else
                    {
                        sw.Stop();
                        response.Success = false;
                        response.FailureDiagnosis = $"INVALID_QUICK_MAINTENANCE_TYPE_{req.QuickType}";
                        response.Message = $"지원되지 않는 고속 유지보수 작업 코드입니다 (QuickType: {req.QuickType}, 허용 범위: 0~3)";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    LogOccurred?.Invoke($"[RemoteAgent] 중앙 관제 콘솔 명령: 고속 유지보수 실행 (Type: {req.QuickType}, Success: {response.Success})");
                }
                else if (path.EndsWith("/dns-flush") || string.Equals(req.CommandType, "FlushDns", StringComparison.OrdinalIgnoreCase))
                {
                    int res = NativeEngineService.TryExecuteQuickMaintenance(2);
                    sw.Stop();
                    response.StepLogs.Add($"[DNS] Code={res}");
                    response.Success = res > 0;
                    if (!response.Success)
                    {
                        response.FailureDiagnosis = "DNS_FLUSH_FAILED";
                    }
                    response.Message = response.Success
                        ? "DNS 캐시 플러시 및 네트워크 소켓 갱신 완료"
                        : $"DNS 캐시 플러시 실패 (Code: {res})";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    LogOccurred?.Invoke($"[RemoteAgent] 중앙 관제 콘솔 명령: DNS 캐시 플러시 (Code: {res})");
                }
                else if (path.EndsWith("/apply-preset") || string.Equals(req.CommandType, "ApplyPreset", StringComparison.OrdinalIgnoreCase))
                {
                    string preset = (req.PresetName ?? "Safe").Trim();
                    var allTasks = TaskDataSeeder.GetAllTasks();
                    List<OptimizationTask> targetTasks;

                    if (preset.Equals("Performance", StringComparison.OrdinalIgnoreCase) ||
                        preset.Equals("Gaming", StringComparison.OrdinalIgnoreCase))
                    {
                        preset = "Performance";
                        targetTasks = allTasks.Where(t =>
                            t.Category != TaskCategory.Special &&
                            (t.Category == TaskCategory.System ||
                             t.Category == TaskCategory.Storage ||
                             t.Category == TaskCategory.Update) &&
                            t.Risk <= RiskLevel.Deep).ToList();
                    }
                    else if (preset.Equals("Privacy", StringComparison.OrdinalIgnoreCase))
                    {
                        preset = "Privacy";
                        targetTasks = allTasks.Where(t =>
                            t.Category != TaskCategory.Special &&
                            (t.Category == TaskCategory.Privacy ||
                             t.Category == TaskCategory.Browser ||
                             t.Category == TaskCategory.Security)).ToList();
                    }
                    else if (preset.Equals("ZeroTrace", StringComparison.OrdinalIgnoreCase))
                    {
                        preset = "ZeroTrace";
                        targetTasks = allTasks.Where(t =>
                        {
                            if (t.Category == TaskCategory.Special) return false;
                            if (t.Category == TaskCategory.Privacy ||
                                t.Category == TaskCategory.Browser ||
                                t.Category == TaskCategory.Security)
                            {
                                return true;
                            }
                            if (t.Category == TaskCategory.Storage)
                            {
                                string lid = (t.Id ?? string.Empty).ToLowerInvariant();
                                return lid.Contains("recycle-bin") || lid.Contains("wer-crash") ||
                                       lid.Contains("temp") || lid.Contains("hiberfil");
                            }
                            return false;
                        }).ToList();
                    }
                    else if (preset.Equals("Deep", StringComparison.OrdinalIgnoreCase))
                    {
                        preset = "Deep";
                        targetTasks = allTasks.Where(t =>
                            t.Category != TaskCategory.Special &&
                            t.Risk <= RiskLevel.Deep).ToList();
                    }
                    else
                    {
                        preset = "Safe";
                        targetTasks = allTasks.Where(t =>
                            t.Category != TaskCategory.Special &&
                            t.Risk == RiskLevel.Safe).ToList();
                    }

                    int successCount = 0;
                    int failCount = 0;
                    long reclaimedEstimate = 0;
                    using var presetCts = new CancellationTokenSource(TimeSpan.FromMinutes(5));

                    foreach (var task in targetTasks)
                    {
                        if (presetCts.IsCancellationRequested)
                        {
                            failCount++;
                            if (response.StepLogs.Count < 60)
                                response.StepLogs.Add($"[TIMEOUT] {task.Id} - 프리셋 실행 시간 제한(5분) 초과");
                            break;
                        }

                        try
                        {
                            var execRes = await MultiEngineDispatcher.ExecuteTaskAsync(task, presetCts.Token);
                            if (execRes.SafetyBlocks != null && execRes.SafetyBlocks.Count > 0)
                            {
                                foreach (var blk in execRes.SafetyBlocks)
                                {
                                    response.SafetyBlocks.Add(blk);
                                }
                            }

                            if (execRes.Success)
                            {
                                successCount++;
                                reclaimedEstimate += task.EstimatedBytes;
                                if (response.StepLogs.Count < 60)
                                    response.StepLogs.Add($"[OK] {task.Id} - {task.Name} ({execRes.UsedMode}, {execRes.ExecutionTimeMs}ms)");
                            }
                            else
                            {
                                failCount++;
                                string reason = string.IsNullOrWhiteSpace(execRes.FailureDiagnosis) ? execRes.OutputMessage : execRes.FailureDiagnosis;
                                if (response.StepLogs.Count < 60)
                                    response.StepLogs.Add($"[FAIL] {task.Id} - {task.Name}: {reason}");
                            }
                        }
                        catch (Exception taskEx)
                        {
                            failCount++;
                            if (response.StepLogs.Count < 60)
                                response.StepLogs.Add($"[ERROR] {task.Id} - {task.Name}: {taskEx.Message}");
                        }
                    }

                    sw.Stop();
                    response.Success = targetTasks.Count > 0 && successCount > 0;
                    response.FreedBytes = reclaimedEstimate;
                    if (!response.Success)
                    {
                        response.FailureDiagnosis = targetTasks.Count == 0
                            ? "PRESET_NO_MATCHING_MODULES"
                            : "PRESET_EXECUTION_FAILED";
                    }
                    else if (failCount > 0)
                    {
                        response.FailureDiagnosis = $"PRESET_PARTIAL_FAILURE: {failCount}/{targetTasks.Count}개 모듈 실패";
                    }
                    response.Message = $"[{preset}] 프리셋 원격 배포 실행 완료 ({successCount}/{targetTasks.Count}개 모듈 성공, 실패 {failCount}개)";
                    response.ExecutionDetails = $"Preset: {preset}, Total: {targetTasks.Count}, Succeeded: {successCount}, Failed: {failCount}, SafetyBlocks: {response.SafetyBlocks.Count}, Isolation: {response.IsolationMode}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    LogOccurred?.Invoke($"[RemoteAgent] 중앙 관제 콘솔 명령: [{preset}] 프리셋 실제 모듈 실행 완료 ({successCount}/{targetTasks.Count})");
                }
                else if (path.EndsWith("/schedule") || string.Equals(req.CommandType, "ConfigureSchedule", StringComparison.OrdinalIgnoreCase))
                {
                    string freq = (req.ScheduleFrequency ?? "WEEKLY").Trim();
                    int day = ((req.ScheduleDay % 7) + 7) % 7;
                    int hour = Math.Clamp(req.ScheduleHour, 0, 23);
                    int minute = Math.Clamp(req.ScheduleMinute, 0, 59);
                    int delayMins = Math.Clamp(req.ScheduleStartupDelayMinutes, 0, 15);
                    string profile = AutoSchedulerService.NormalizeScheduleProfile(req.ScheduleProfile ?? req.PresetName);

                    var config = new ScheduleConfig
                    {
                        IsEnabled = true,
                        TriggerType = freq,
                        IntervalHours = req.ScheduleIntervalHours > 0 ? Math.Clamp(req.ScheduleIntervalHours, 1, 24) : 4,
                        StartupDelayMinutes = delayMins,
                        DayOfWeek = day,
                        Hour = hour,
                        Minute = minute,
                        Profile = profile,
                        CustomModuleIds = AutoSchedulerService.SanitizeCustomModuleIds(req.ScheduleCustomModules),
                        CreateSafepoint = req.ScheduleCreateSafepoint
                    };

                    bool registered = await AutoSchedulerService.RegisterAdvancedTaskAsync(config);
                    sw.Stop();

                    string dayStr = day switch { 1 => "월요일", 2 => "화요일", 3 => "수요일", 4 => "목요일", 5 => "금요일", 6 => "토요일", _ => "일요일" };
                    string triggerStr = freq.ToUpperInvariant() switch
                    {
                        "STARTUP" or "BOOT" or "ONSTART" => $"부팅 시 ({delayMins}분 지연)",
                        "LOGON" or "ONLOGON" => $"사용자 로그인 시 ({delayMins}분 지연)",
                        "INTERVAL" or "INTERVAL_HOURS" => $"{config.IntervalHours}시간 주기 간격",
                        "INTERVAL_MINUTES" => $"{Math.Clamp(config.IntervalMinutes, 1, 1440)}분 주기 간격",
                        "DAILY" => $"매일 {hour:D2}:{minute:D2}",
                        _ => $"매주 {dayStr} {hour:D2}:{minute:D2}"
                    };

                    response.Success = registered;
                    response.Message = registered
                        ? $"자동 스케줄러 등록 완료 ({triggerStr}, 프로필: {profile})"
                        : "스케줄러 작업 스케줄(schtasks) 등록 실패 (관리자 권한 필요)";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/unschedule") || string.Equals(req.CommandType, "UnregisterSchedule", StringComparison.OrdinalIgnoreCase))
                {
                    bool unregistered = await AutoSchedulerService.UnregisterScheduledTaskAsync();
                    sw.Stop();
                    response.Success = unregistered;
                    response.Message = unregistered ? "자동 스케줄러 등록 해제 완료" : "스케줄러 작업 삭제 실패 또는 등록된 작업 없음";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/diagnostics") || string.Equals(req.CommandType, "Diagnostics", StringComparison.OrdinalIgnoreCase) || string.Equals(req.CommandType, "Benchmark", StringComparison.OrdinalIgnoreCase))
                {
                    var mem = SystemDiagnosticsService.GetSystemMemoryInfo();
                    double diskFree = SystemDiagnosticsService.GetSystemDriveFreeSpaceGb();
                    bool isNative = NativeEngineService.IsNativeCoreAvailable();
                    sw.Stop();
                    response.Message = $"자가진단 완료 - RAM: {mem.usedGb:F1}/{mem.totalGb:F1}GB ({mem.usagePercent:F0}%), Disk: {diskFree:F1}GB 여유, C++ Native: {(isNative ? "Active" : "Fallback")}";
                    response.ExecutionDetails = $"OS: {Environment.OSVersion}, Cores: {Environment.ProcessorCount}, NativeCore: {isNative}, TLS: {IsTlsActive}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/reboot") || string.Equals(req.CommandType, "Reboot", StringComparison.OrdinalIgnoreCase))
                {
                    sw.Stop();
                    response.Message = "원격 시스템 강제 재부팅이 예약되었습니다 (3초 후 /r /f 안전 재시작).";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    SystemPowerService.ScheduleForceReboot(3, msg => LogOccurred?.Invoke(msg));
                }
                else if (path.EndsWith("/shutdown") || string.Equals(req.CommandType, "Shutdown", StringComparison.OrdinalIgnoreCase))
                {
                    sw.Stop();
                    response.Message = "원격 시스템 강제 종료가 예약되었습니다 (3초 후 /s /f 전원 차단).";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    SystemPowerService.ScheduleForceShutdown(3, msg => LogOccurred?.Invoke(msg));
                }
                else if (path.EndsWith("/rollback") || string.Equals(req.CommandType, "Rollback", StringComparison.OrdinalIgnoreCase))
                {
                    var (rbSuccess, rbMessage) = await LiveSafepointService.RollbackLatestSafepointAsync();
                    sw.Stop();
                    response.Success = rbSuccess;
                    response.Message = rbMessage;
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/account-purge") || string.Equals(req.CommandType, "AccountPurge", StringComparison.OrdinalIgnoreCase) || string.Equals(req.CommandType, "ZeroTraceAccountPurge", StringComparison.OrdinalIgnoreCase) || string.Equals(req.CommandType, "AccountSessionPurge", StringComparison.OrdinalIgnoreCase))
                {
                    var targets = AccountCredentialPurgeService.CreateDefaultTargets();
                    string preset = req.AccountPurgePreset ?? req.PresetName ?? "workplace";

                    if (req.TargetAccountIds != null && req.TargetAccountIds.Count > 0)
                    {
                        var idSet = new HashSet<string>(req.TargetAccountIds, StringComparer.OrdinalIgnoreCase);
                        foreach (var t in targets) t.IsSelected = idSet.Contains(t.Id);
                    }
                    else
                    {
                        AccountCredentialPurgeService.ApplyScenarioPreset(targets, preset);
                    }

                    int selectedCount = targets.Count(t => t.IsSelected);
                    bool terminate = req.TerminateProcessesBeforePurge;
                    int purgedCount = selectedCount > 0
                        ? await AccountCredentialPurgeService.PurgeTargetsAsync(targets, terminate, msg =>
                        {
                            LogOccurred?.Invoke(msg);
                            if (response.StepLogs.Count < 40) response.StepLogs.Add(msg);
                        })
                        : 0;

                    sw.Stop();
                    response.Success = selectedCount > 0 && purgedCount > 0;
                    if (!response.Success)
                    {
                        response.FailureDiagnosis = selectedCount == 0 ? "ACCOUNT_PURGE_NO_MATCHING_TARGETS" : "ACCOUNT_PURGE_FAILED";
                        response.Message = selectedCount == 0
                            ? $"일치하는 계정 정화 대상이 선택되지 않았습니다 (시나리오: {preset})"
                            : $"선택된 {selectedCount}개 타깃 정화 중 모든 항목이 실패했습니다 (시나리오: {preset})";
                    }
                    else
                    {
                        response.Message = $"통합 계정 & 세션 토큰 정화 완료 ({purgedCount}/{selectedCount}개 타깃 로그아웃 및 토큰 파쇄, 시나리오: {preset})";
                    }
                    response.ExecutionDetails = $"Scenario: {preset}, SelectedTargets: {selectedCount}, PurgedTargets: {purgedCount}, PreTerminate: {terminate}, Isolation: {response.IsolationMode}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/zero-trace-reset") || string.Equals(req.CommandType, "ZeroTraceReset", StringComparison.OrdinalIgnoreCase))
                {
                    int r1 = NativeEngineService.TryExecuteQuickMaintenance(1);
                    response.StepLogs.Add($"[RecycleBin] Code={r1}");
                    int r2 = NativeEngineService.TryExecuteQuickMaintenance(2);
                    response.StepLogs.Add($"[DNS] Code={r2}");
                    int r3 = NativeEngineService.TryExecuteQuickMaintenance(3);
                    response.StepLogs.Add($"[TempPurge] Code={r3}");

                    bool clipDone = false;
                    try
                    {
                        var psi = new ProcessStartInfo("powershell.exe")
                        {
                            UseShellExecute = false,
                            CreateNoWindow = true
                        };
                        psi.ArgumentList.Add("-NoProfile");
                        psi.ArgumentList.Add("-NonInteractive");
                        psi.ArgumentList.Add("-Command");
                        psi.ArgumentList.Add("Clear-History; Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue; [System.Windows.Forms.Clipboard]::Clear()");
                        using var p = Process.Start(psi);
                        if (p != null && !p.WaitForExit(2000))
                        {
                            try { p.Kill(); } catch { }
                            clipDone = false;
                        }
                        else
                        {
                            clipDone = p != null && p.ExitCode == 0;
                        }
                        response.StepLogs.Add($"[Clipboard/History] Completed={clipDone}");
                    }
                    catch (Exception clipEx)
                    {
                        response.StepLogs.Add($"[Clipboard/History] Skipped={clipEx.Message}");
                    }

                    sw.Stop();
                    response.Success = (r1 > 0 || r2 > 0 || r3 > 0 || clipDone);
                    if (!response.Success)
                    {
                        response.FailureDiagnosis = "ZERO_TRACE_RESET_FAILED";
                    }
                    response.Message = response.Success
                        ? "Zero-Trace 초기화 완료 (임시파일/휴지통/DNS/클립보드/히스토리 전면 소거)"
                        : "Zero-Trace 초기화 일부 실패 또는 실행 불가 (권한/경로 확인 필요)";
                    response.ExecutionDetails = $"Recycle: {r1}, DNS: {r2}, Temp: {r3}, ClipDone: {clipDone}, Isolation: {response.IsolationMode}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else if (path.EndsWith("/fresh-handover") || string.Equals(req.CommandType, "FreshHandover", StringComparison.OrdinalIgnoreCase))
                {
                    string requestedPreset = req.PresetName ?? req.Preset ?? "PreviousUsersAndSessions";
                    if (!Enum.TryParse<HandoverPresetMode>(requestedPreset, true, out var preset))
                    {
                        preset = HandoverPresetMode.PreviousUsersAndSessions;
                    }

                    var defaultOpts = FreshHandoverService.GetDefaultExecutionOptions(preset);
                    bool terminateProcs = req.TerminateProcessesBeforePurge;
                    bool scheduleReboot = req.SchedulePendingReboot;
                    bool createSafepoint = req.CreateSafepoint ?? defaultOpts.CreateSafepoint;
                    bool restartExplorer = req.RestartExplorerAfterReset ?? defaultOpts.RestartExplorer;
                    bool includeWlan = req.IncludeWlanReset ?? defaultOpts.IncludeWlanReset;
                    bool runQuickMaint = req.RunQuickMaintenance ?? defaultOpts.RunQuickMaintenance;
                    bool skipAutostart = req.SkipAutostartWipe ?? defaultOpts.SkipAutostartWipe;
                    bool logoffDisc = req.LogoffDisconnectedSessions ?? defaultOpts.LogoffDisconnectedSessions;
                    bool restorePoint = req.CreateSystemRestorePoint ?? defaultOpts.CreateSystemRestorePoint;

                    bool hasCustomTargets =
                        (req.CustomTargetArtifactIds != null && req.CustomTargetArtifactIds.Count > 0) ||
                        (req.CustomTargetDomains != null && req.CustomTargetDomains.Count > 0) ||
                        req.RemovePreviousProfiles.HasValue;

                    string presetLabel = !string.IsNullOrWhiteSpace(req.CustomPresetName)
                        ? $"Custom:{req.CustomPresetName}"
                        : preset.ToString();

                    var profiles = await FreshHandoverService.ScanUserProfilesAsync(msg => LogOccurred?.Invoke(msg));
                    var artifacts = await FreshHandoverService.ScanSessionArtifactsAsync(profiles, msg => LogOccurred?.Invoke(msg));
                    if (hasCustomTargets)
                    {
                        FreshHandoverService.ApplyRemoteCustomTargets(
                            profiles,
                            artifacts,
                            req.RemovePreviousProfiles ?? false,
                            req.CustomTargetDomains,
                            req.CustomTargetArtifactIds);
                    }
                    else
                    {
                        FreshHandoverService.ApplyHandoverPreset(profiles, artifacts, preset);
                    }

                    if (req.DryRunOnly)
                    {
                        var dryReport = FreshHandoverService.BuildDryRunReport(profiles, artifacts, presetLabel);
                        sw.Stop();
                        response.Success = true;
                        response.Message = $"[사전 드라이런] 제거 예정 프로필 {dryReport.ProfilesToRemoveCount}개 · 세션 {dryReport.ArtifactsToPurgeCount}건 · 예외 {dryReport.ExcludedItemsCount}건 (예상 확보 {dryReport.FormattedEstimatedReclaim})";
                        response.ExecutionDetails = $"Mode: DryRun, Preset: {presetLabel}, DryRunPlanned: {dryReport.PlannedTargets.Count}, ProfilesPlanned: {dryReport.ProfilesToRemoveCount}, ArtifactsPlanned: {dryReport.ArtifactsToPurgeCount}, Excluded: {dryReport.ExcludedItemsCount}, LockedWarnings: {dryReport.LockedWarningCount}, EstimatedReclaim: {dryReport.FormattedEstimatedReclaim}, WlanReset: {includeWlan}, QuickMaint: {runQuickMaint}, SkipAutostart: {skipAutostart}, LogoffDisc: {logoffDisc}, RestorePoint: {restorePoint}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                        response.FreedBytes = dryReport.EstimatedReclaimBytes;
                    }
                    else
                    {
                        var summary = await FreshHandoverService.ExecuteHandoverPurgeAsync(
                            profiles,
                            artifacts,
                            terminateProcessesBeforePurge: terminateProcs,
                            createSafepoint: createSafepoint,
                            logger: msg =>
                            {
                                LogOccurred?.Invoke(msg);
                                if (msg.Contains("Safety Block", StringComparison.OrdinalIgnoreCase) || msg.Contains("차단", StringComparison.OrdinalIgnoreCase))
                                {
                                    response.SafetyBlocks.Add(msg);
                                }
                                if (response.StepLogs.Count < 60) response.StepLogs.Add(msg);
                            },
                            schedulePendingReboot: scheduleReboot,
                            presetUsed: presetLabel,
                            includeWlanReset: includeWlan,
                            restartExplorerAfterOsReset: restartExplorer,
                            teardownRemoteAgent: false,
                            runQuickMaintenance: runQuickMaint,
                            skipAutostartWipe: skipAutostart,
                            logoffDisconnectedSessions: logoffDisc,
                            createSystemRestorePoint: restorePoint);

                        sw.Stop();
                        response.Success = summary.IsCleanHandoverVerified || summary.HasPendingReboot;
                        response.Message = summary.SummaryMessage;
                        response.ExecutionDetails = $"Preset: {presetLabel}, PurgedProfiles: {summary.PurgedProfilesCount}, PurgedSessions: {summary.PurgedSessionsCount}, DryRunPlanned: {summary.DryRunPlannedCount}, PendingReboot: {summary.PendingRebootCount}, RemainingProfiles: {summary.RemainingPreviousProfiles}, RemainingSessions: {summary.RemainingActiveSessions}, Reclaimed: {summary.FormattedReclaimedSize}, CleanlinessScore: {summary.CleanlinessScore}, WlanReset: {includeWlan}, ExplorerRestart: {restartExplorer}, QuickMaint: {runQuickMaint}, SkipAutostart: {skipAutostart}, LogoffDisc: {logoffDisc}, RestorePoint: {restorePoint}, Verified: {summary.IsCleanHandoverVerified}, Digest: {summary.VerificationDigest}, Isolation: {response.IsolationMode}, SafetyBlocks: {response.SafetyBlocks.Count}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                        response.FreedBytes = summary.ReclaimedBytes;
                    }
                }
                else if (path.EndsWith("/profile-sync") || string.Equals(req.CommandType, "ProfileSync", StringComparison.OrdinalIgnoreCase) || string.Equals(req.CommandType, "DefaultProfileReplication", StringComparison.OrdinalIgnoreCase))
                {
                    bool isLocalSystem = false;
                    try
                    {
                        using var identity = WindowsIdentity.GetCurrent();
                        isLocalSystem = identity.User?.IsWellKnown(WellKnownSidType.LocalSystemSid) == true;
                    }
                    catch { }

                    string sysRoot = Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\";
                    string defaultUserDir = Path.Combine(sysRoot, "Users", "Default");
                    string defaultBackupDir = Path.Combine(sysRoot, "Users", "Default_Backup_WinPurify");

                    if (isLocalSystem)
                    {
                        sw.Stop();
                        response.Success = false;
                        response.Message = "LocalSystem 서비스 세션에서는 현재 사용자의 HKCU 하이브를 복제할 수 없습니다. 대화형 관리자 계정에서 실행하십시오.";
                        response.ExecutionDetails = "Blocked: LocalSystem (S-1-5-18) HKCU replication rejected";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    else if (!Directory.Exists(defaultUserDir))
                    {
                        sw.Stop();
                        response.Success = false;
                        response.Message = $"기본 프로필 경로({defaultUserDir})를 찾을 수 없습니다.";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    else
                    {
                        string backupStep = req.BackupExistingDefaultProfile
                            ? $@"if not exist ""{defaultBackupDir}"" (robocopy ""{defaultUserDir}"" ""{defaultBackupDir}"" /E /ZB /R:1 /W:1 >nul 2>&1 & copy /y ""{defaultUserDir}\NTUSER.DAT"" ""{defaultBackupDir}\NTUSER.DAT"" >nul 2>&1) & "
                            : string.Empty;

                        string cmdArgs = $@"/v:on /c ""{backupStep}reg save HKCU ""%TEMP%\winpurify_ntuser.dat"" /y & set ""REGERR=!ERRORLEVEL!"" & (if !REGERR! NEQ 0 exit /b !REGERR!) & attrib -h -s -r ""{defaultUserDir}\NTUSER.DAT"" 2>nul & copy /y ""%TEMP%\winpurify_ntuser.dat"" ""{defaultUserDir}\NTUSER.DAT"" & set ""CPERR=!ERRORLEVEL!"" & attrib +h +s ""{defaultUserDir}\NTUSER.DAT"" 2>nul & del /f /q ""%TEMP%\winpurify_ntuser.dat"" 2>nul & robocopy ""%APPDATA%\Microsoft\Windows\Themes"" ""{defaultUserDir}\AppData\Roaming\Microsoft\Windows\Themes"" /E /ZB /R:1 /W:1 >nul 2>&1 & icacls ""{defaultUserDir}"" /grant ""*S-1-5-18:(OI)(CI)F"" /grant ""*S-1-5-32-544:(OI)(CI)F"" /grant ""*S-1-5-32-545:(OI)(CI)RX"" /inheritance:e /T /C /Q >nul 2>&1 & icacls ""{defaultUserDir}\NTUSER.DAT"" /grant ""*S-1-5-18:F"" /grant ""*S-1-5-32-544:F"" /grant ""*S-1-5-32-545:R"" /inheritance:e /C /Q >nul 2>&1 & exit /b !CPERR!""";

                        var psi = new ProcessStartInfo
                        {
                            FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe"),
                            Arguments = cmdArgs,
                            UseShellExecute = false,
                            CreateNoWindow = true
                        };

                        using var p = Process.Start(psi);
                        bool exited = p != null && p.WaitForExit(30000);
                        if (p != null && !exited)
                        {
                            try { p.Kill(); } catch { }
                        }
                        int exitCode = (p != null && exited) ? p.ExitCode : -1;
                        sw.Stop();

                        response.Success = exited && exitCode == 0;
                        response.Message = response.Success
                            ? "Windows 기본 프로필(Default) 복제 및 권한 상속 완료"
                            : $"Windows 기본 프로필(Default) 복제 실패 (ExitCode: {exitCode})";
                        response.ExecutionDetails = $"Backup: {(req.BackupExistingDefaultProfile ? defaultBackupDir : "Skipped")}, Hive: NTUSER.DAT, ExitCode: {exitCode}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                }
                else if (path.EndsWith("/profile-restore") || string.Equals(req.CommandType, "ProfileRestore", StringComparison.OrdinalIgnoreCase) || string.Equals(req.CommandType, "DefaultProfileRestore", StringComparison.OrdinalIgnoreCase))
                {
                    string sysRoot = Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\";
                    string defaultUserDir = Path.Combine(sysRoot, "Users", "Default");
                    string defaultBackupDir = Path.Combine(sysRoot, "Users", "Default_Backup_WinPurify");
                    string backupNtuser = Path.Combine(defaultBackupDir, "NTUSER.DAT");

                    if (!Directory.Exists(defaultBackupDir) || !File.Exists(backupNtuser))
                    {
                        sw.Stop();
                        response.Success = false;
                        response.Message = $"원본 백업({defaultBackupDir})을 찾을 수 없어 복원할 수 없습니다.";
                        response.ExecutionDetails = $"MissingBackup: {defaultBackupDir}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                    else
                    {
                        string cmdArgs = $@"/v:on /c ""robocopy ""{defaultBackupDir}"" ""{defaultUserDir}"" /E /IS /IT /ZB /R:1 /W:1 >nul 2>&1 & attrib -h -s -r ""{defaultUserDir}\NTUSER.DAT"" 2>nul & copy /y ""{backupNtuser}"" ""{defaultUserDir}\NTUSER.DAT"" & set ""CPERR=!ERRORLEVEL!"" & attrib +h +s ""{defaultUserDir}\NTUSER.DAT"" 2>nul & icacls ""{defaultUserDir}"" /grant ""*S-1-5-18:(OI)(CI)F"" /grant ""*S-1-5-32-544:(OI)(CI)F"" /grant ""*S-1-5-32-545:(OI)(CI)RX"" /inheritance:e /T /C /Q >nul 2>&1 & icacls ""{defaultUserDir}\NTUSER.DAT"" /grant ""*S-1-5-18:F"" /grant ""*S-1-5-32-544:F"" /grant ""*S-1-5-32-545:R"" /inheritance:e /C /Q >nul 2>&1 & exit /b !CPERR!""";

                        var psi = new ProcessStartInfo
                        {
                            FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe"),
                            Arguments = cmdArgs,
                            UseShellExecute = false,
                            CreateNoWindow = true
                        };

                        using var p = Process.Start(psi);
                        bool exited = p != null && p.WaitForExit(30000);
                        if (p != null && !exited)
                        {
                            try { p.Kill(); } catch { }
                        }
                        int exitCode = (p != null && exited) ? p.ExitCode : -1;
                        sw.Stop();

                        response.Success = exited && exitCode == 0;
                        response.Message = response.Success
                            ? $"순정 기본 프로필({defaultBackupDir} → {defaultUserDir}) 원본 복원 완료"
                            : $"순정 기본 프로필 원본 복원 실패 (ExitCode: {exitCode})";
                        response.ExecutionDetails = $"Source: {defaultBackupDir}, Target: {defaultUserDir}, ExitCode: {exitCode}";
                        response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                    }
                }
                else if (path.EndsWith("/browser-factory-reset") || string.Equals(req.CommandType, "BrowserFactoryReset", StringComparison.OrdinalIgnoreCase))
                {
                    string rawTarget = (req.BrowserTarget ?? "all").Trim().ToLowerInvariant();
                    var allowedTargets = new HashSet<string> { "all", "chrome", "edge", "whale", "brave", "firefox" };
                    string target = allowedTargets.Contains(rawTarget) ? rawTarget : "all";

                    var killedList = new List<string>();
                    var cleanedList = new List<string>();
                    var lockedRemaining = new List<string>();
                    string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                    string roamingAppData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
                    string startMenuPrograms = Path.Combine(roamingAppData, "Microsoft", "Windows", "Start Menu", "Programs");

                    void KillNamedProcessSafe(params string[] procNames)
                    {
                        int killed = ProcessSafetyHelper.SafeTerminateProcessesByNames(
                            procNames,
                            logger: msg => LogOccurred?.Invoke(msg),
                            waitExitMs: 1500,
                            onSafetyBlock: block => response.SafetyBlocks.Add(block));
                        response.StepLogs.Add($"[ProcessGuard] 대상={string.Join("/", procNames)} → 안전 종료 {killed}건");
                    }

                    if (target == "all" || target == "chrome")
                    {
                        KillNamedProcessSafe("chrome", "GoogleUpdate", "GoogleCrashHandler", "GoogleCrashHandler64", "elevation_service", "software_reporter_tool", "updater", "crashpad_handler");
                        Thread.Sleep(150);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(localAppData, "Google", "Chrome", "User Data"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(roamingAppData, "Google", "Chrome"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(startMenuPrograms, "Chrome Apps"), false, lockedRemaining);
                        killedList.Add("Chrome");
                        cleanedList.Add("Google\\Chrome\\User Data");
                        response.StepLogs.Add("[Chrome] 프로필·Roaming·StartMenu 초기화 완료");
                    }
                    if (target == "all" || target == "edge")
                    {
                        KillNamedProcessSafe("msedge", "msedgewebview2", "MicrosoftEdgeUpdate", "elevation_service", "browser_broker", "crashpad_handler");
                        Thread.Sleep(150);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(localAppData, "Microsoft", "Edge", "User Data"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(roamingAppData, "Microsoft", "Edge"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(startMenuPrograms, "Edge Apps"), false, lockedRemaining);
                        killedList.Add("Edge");
                        cleanedList.Add("Microsoft\\Edge\\User Data");
                        response.StepLogs.Add("[Edge] 프로필·Roaming·StartMenu 초기화 완료");
                    }
                    if (target == "all" || target == "whale")
                    {
                        KillNamedProcessSafe("whale", "whale_updater", "crashpad_handler");
                        Thread.Sleep(150);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(localAppData, "Naver", "Naver Whale", "User Data"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(roamingAppData, "Naver", "Naver Whale"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(startMenuPrograms, "Whale Apps"), false, lockedRemaining);
                        killedList.Add("Whale");
                        cleanedList.Add("Naver\\Naver Whale\\User Data");
                        response.StepLogs.Add("[Whale] 프로필·Roaming·StartMenu 초기화 완료");
                    }
                    if (target == "all" || target == "brave")
                    {
                        KillNamedProcessSafe("brave", "BraveUpdate", "BraveCrashHandler", "BraveCrashHandler64", "elevation_service", "crashpad_handler");
                        Thread.Sleep(150);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(localAppData, "BraveSoftware", "Brave-Browser", "User Data"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(roamingAppData, "BraveSoftware", "Brave-Browser"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(startMenuPrograms, "Brave Apps"), false, lockedRemaining);
                        killedList.Add("Brave");
                        cleanedList.Add("BraveSoftware\\Brave-Browser\\User Data");
                        response.StepLogs.Add("[Brave] 프로필·Roaming·StartMenu 초기화 완료");
                    }
                    if (target == "all" || target == "firefox")
                    {
                        KillNamedProcessSafe("firefox", "crashhelper", "maintenanceservice");
                        Thread.Sleep(150);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(roamingAppData, "Mozilla", "Firefox", "Profiles"), true, lockedRemaining);
                        FreshHandoverService.ForceDeleteDirectory(Path.Combine(localAppData, "Mozilla", "Firefox", "Profiles"), true, lockedRemaining);
                        try
                        {
                            var ini1 = Path.Combine(roamingAppData, "Mozilla", "Firefox", "profiles.ini");
                            var ini2 = Path.Combine(roamingAppData, "Mozilla", "Firefox", "installs.ini");
                            if (File.Exists(ini1)) File.Delete(ini1);
                            if (File.Exists(ini2)) File.Delete(ini2);
                        }
                        catch { }
                        killedList.Add("Firefox");
                        cleanedList.Add("Mozilla\\Firefox\\Profiles");
                        response.StepLogs.Add("[Firefox] 프로필·ini 초기화 완료");
                    }

                    FreshHandoverService.RefreshShellIcons();
                    sw.Stop();
                    if (lockedRemaining.Count > 0)
                    {
                        response.Success = false;
                        response.FailureDiagnosis = "BROWSER_FACTORY_RESET_LOCKED_FILES";
                        response.Message = $"브라우저 공장 초기화 부분 실패 ({string.Join(", ", killedList)} · 미삭제 잠금 항목 {lockedRemaining.Count}건)";
                        if (response.StepLogs.Count < 60)
                        {
                            response.StepLogs.Add($"[WARN] 잠금으로 인해 미삭제된 경로 {lockedRemaining.Count}건: {string.Join("; ", lockedRemaining.Take(5))}");
                        }
                    }
                    else
                    {
                        response.Success = killedList.Count > 0;
                        response.Message = $"브라우저 공장 초기화 완료 ({string.Join(", ", killedList)})";
                    }
                    response.ExecutionDetails = $"Targets: {string.Join(", ", cleanedList)}, RemainingLocked: {lockedRemaining.Count}, Isolation: {response.IsolationMode}, SafetyBlocks: {response.SafetyBlocks.Count}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
                else
                {
                    sw.Stop();
                    response.Success = false;
                    response.FailureDiagnosis = "UNSUPPORTED_COMMAND";
                    response.Message = $"지원되지 않는 원격 명령입니다: {req.CommandType}";
                    response.ExecutionTimeMs = sw.ElapsedMilliseconds;
                }
            }
            catch (Exception ex)
            {
                sw.Stop();
                response.Success = false;
                response.Message = $"명령 실행 중 오류: {ex.Message}";
                response.FailureDiagnosis = $"RUNTIME_EXCEPTION: {ex.GetType().Name} - {ex.Message}";
                response.StepLogs.Add($"[Exception] {ex.GetType().Name}: {ex.Message}");
                response.ExecutionTimeMs = sw.ElapsedMilliseconds;
            }

            execArgs.Status = response.Success ? "Success" : "Failed";
            execArgs.ResultMessage = response.Message;
            execArgs.ElapsedMs = sw.ElapsedMilliseconds;

            try { RemoteCommandCompleted?.Invoke(this, execArgs); } catch { }

            try
            {
                RemoteExecutionAuditService.Instance.AddRecord(new RemoteExecutionRecord
                {
                    CommanderIp = clientIp,
                    CommandType = cmdType,
                    CommandTitle = title,
                    Details = response.Message,
                    ExecutionTimeMs = sw.ElapsedMilliseconds,
                    IsSuccess = response.Success,
                    Timestamp = execArgs.Timestamp
                });
            }
            catch { }

            LogOccurred?.Invoke($"[RemoteAgent 작업 감사] {title} 결과: {response.Message} (소요시간: {sw.ElapsedMilliseconds}ms, 발신: {clientIp})");

            return response;
        }

        public static string ComputeHmacSha256(string data, string key)
        {
            string signed = NativeEngineService.SignCommanderPayload(data, key);
            if (!string.IsNullOrEmpty(signed)) return signed;

            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(key));
            byte[] hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
            return Convert.ToHexString(hash);
        }

        public void Dispose()
        {
            StopAgent();
        }
    }

    public class RemoteCommandActionEventArgs : EventArgs
    {
        public string CommandType { get; set; } = "";
        public string CommandTitle { get; set; } = "";
        public string ClientIp { get; set; } = "127.0.0.1";
        public string Status { get; set; } = "Running";
        public string ResultMessage { get; set; } = "";
        public long ElapsedMs { get; set; }
        public DateTime Timestamp { get; set; } = DateTime.Now;
    }
}
