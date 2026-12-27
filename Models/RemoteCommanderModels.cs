using System;
using System.Collections.Generic;

namespace WinPurifyPro.Models
{
    public class NodeTelemetryDto
    {
        public string NodeName { get; set; } = Environment.MachineName;
        public string OsVersion { get; set; } = Environment.OSVersion.ToString();
        public string ClientIp { get; set; } = string.Empty;
        public double CpuUsagePercent { get; set; }
        public double RamUsagePercent { get; set; }
        public string RamUsageText { get; set; } = string.Empty;
        public string DiskFreeText { get; set; } = string.Empty;
        public int AppliedRulesCount { get; set; }
        public int TotalRulesCount { get; set; } = 51;
        public int OptimizationScore { get; set; }
        public bool IsNativeCoreActive { get; set; }
        public string LastCleanTime { get; set; } = "미실행";
        public string AgentStatus { get; set; } = "Online";
        public int TlsPort { get; set; } = 9874;
        public bool TlsSupported { get; set; } = true;
        public string TlsThumbprint { get; set; } = string.Empty;
        public string SecurityMode { get; set; } = "TLS+HMAC-SHA256";
        public long Timestamp { get; set; } = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    }

    public class BatchCommandRequest
    {
        public string CommandType { get; set; } = string.Empty;
        public string? PresetName { get; set; }
        public string? Preset { get; set; }
        public int QuickType { get; set; }
        public string? AccountPurgePreset { get; set; } = "workplace";
        public bool TerminateProcessesBeforePurge { get; set; } = true;
        public bool SchedulePendingReboot { get; set; } = true;
        public bool DryRunOnly { get; set; }
        public bool? IncludeWlanReset { get; set; }
        public bool? RestartExplorerAfterReset { get; set; }
        public bool? CreateSafepoint { get; set; }
        public bool? RunQuickMaintenance { get; set; }
        public bool? SkipAutostartWipe { get; set; }
        public bool? LogoffDisconnectedSessions { get; set; }
        public bool? CreateSystemRestorePoint { get; set; }
        public bool? RemovePreviousProfiles { get; set; }
        public string? CustomPresetName { get; set; }
        public List<string>? CustomTargetDomains { get; set; }
        public List<string>? CustomTargetArtifactIds { get; set; }
        public List<string>? TargetAccountIds { get; set; }
        public string? BrowserTarget { get; set; } = "all";
        public bool BackupExistingDefaultProfile { get; set; } = true;
        public string? ScheduleFrequency { get; set; } = "WEEKLY";
        public int ScheduleIntervalHours { get; set; } = 4;
        public int ScheduleStartupDelayMinutes { get; set; } = 1;
        public string? ScheduleCustomModules { get; set; }
        public bool ScheduleCreateSafepoint { get; set; } = true;
        public int ScheduleDay { get; set; } = 0;
        public int ScheduleHour { get; set; } = 3;
        public int ScheduleMinute { get; set; } = 0;
        public string? ScheduleProfile { get; set; } = "Safe";
        public bool ScheduleAutoTrimRam { get; set; } = false;
        // NOTE: Plaintext SecretKey transmission is deprecated & rejected; kept empty for DTO schema compatibility
        public string SecretKey { get; set; } = string.Empty;
        public long Timestamp { get; set; }
        public string Nonce { get; set; } = string.Empty;
        public string Signature { get; set; } = string.Empty;
        public string? ChallengeNonce { get; set; }
        public string? ChallengeSignature { get; set; }
    }

    public class StudioPairRequestDto
    {
        public string PairingPin { get; set; } = string.Empty;
        public string CommanderMachineName { get; set; } = Environment.MachineName;
    }

    public class StudioPairResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public string ClusterKey { get; set; } = string.Empty;
        public string TlsThumbprint { get; set; } = string.Empty;
        public int TlsPort { get; set; } = 9874;
    }

    public class AuthChallengeResponseDto
    {
        public bool Success { get; set; } = true;
        public string ChallengeNonce { get; set; } = string.Empty;
        public long ExpiresInSeconds { get; set; } = 60;
        public long ServerTimestamp { get; set; } = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        public string Message { get; set; } = "Challenge nonce issued successfully";
    }

    public class CommandResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public string ExecutionDetails { get; set; } = string.Empty;
        public long ExecutionTimeMs { get; set; }
        public long FreedBytes { get; set; }
        public string? AuthErrorPoint { get; set; }
        public string? AuthCategory { get; set; }
        public long HandshakeLatencyMs { get; set; }
        public string? TransportProtocol { get; set; }
        public string IsolationMode { get; set; } = string.Empty;
        public int WorkerPid { get; set; }
        public string FailureDiagnosis { get; set; } = string.Empty;
        public List<string> StepLogs { get; set; } = new();
        public List<string> SafetyBlocks { get; set; } = new();
    }

    public class RemoteNodeItem : System.ComponentModel.INotifyPropertyChanged
    {
        public event System.ComponentModel.PropertyChangedEventHandler? PropertyChanged;
        protected virtual void OnPropertyChanged([System.Runtime.CompilerServices.CallerMemberName] string? propertyName = null)
            => PropertyChanged?.Invoke(this, new System.ComponentModel.PropertyChangedEventArgs(propertyName));

        public string Id { get; set; } = Guid.NewGuid().ToString("N");
        
        private string _name = "Unknown Node";
        public string Name { get => _name; set { _name = value; OnPropertyChanged(); } }

        private string _ipAddress = "127.0.0.1";
        public string IpAddress { get => _ipAddress; set { _ipAddress = value; OnPropertyChanged(); OnPropertyChanged(nameof(ClientIp)); } }
        public string ClientIp { get => IpAddress; set => IpAddress = value; }

        private int _port = 9874;
        public int Port { get => _port; set { _port = value; OnPropertyChanged(); } }

        private int _tlsPort = 9874;
        public int TlsPort { get => _tlsPort; set { _tlsPort = value; OnPropertyChanged(); } }

        private bool _tlsEnabled = true;
        public bool TlsEnabled
        {
            get => _tlsEnabled;
            set { _tlsEnabled = value; OnPropertyChanged(); OnPropertyChanged(nameof(SecurityBadge)); NotifyPreflightReadiness(); }
        }

        private string _tlsThumbprint = string.Empty;
        public string TlsThumbprint
        {
            get => _tlsThumbprint;
            set { _tlsThumbprint = value; OnPropertyChanged(); OnPropertyChanged(nameof(SecurityBadge)); NotifyPreflightReadiness(); }
        }

        public string SecurityBadge => TlsEnabled
            ? (string.IsNullOrEmpty(TlsThumbprint) ? "🔒 TLS 1.3 (TOFU)" : $"🔒 TLS ({TlsThumbprint.Substring(0, Math.Min(8, TlsThumbprint.Length))})")
            : "🔒 TLS 1.3 (미pin)";

        private string _groupName = "기본 그룹";
        public string GroupName { get => _groupName; set { _groupName = value; OnPropertyChanged(); } }

        private bool _isOnline;
        public bool IsOnline { get => _isOnline; set { _isOnline = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private double _cpuUsage;
        public double CpuUsage { get => _cpuUsage; set { _cpuUsage = value; OnPropertyChanged(); } }

        private double _ramUsage;
        public double RamUsage { get => _ramUsage; set { _ramUsage = value; OnPropertyChanged(); } }

        private string _ramText = "0 / 0 GB";
        public string RamText { get => _ramText; set { _ramText = value; OnPropertyChanged(); } }

        private string _diskText = "0 GB Free";
        public string DiskText { get => _diskText; set { _diskText = value; OnPropertyChanged(); } }

        private int _optimizationScore = 100;
        public int OptimizationScore { get => _optimizationScore; set { _optimizationScore = value; OnPropertyChanged(); } }

        private int _appliedRules;
        public int AppliedRules { get => _appliedRules; set { _appliedRules = value; OnPropertyChanged(); } }

        private int _totalRules = 51;
        public int TotalRules { get => _totalRules; set { _totalRules = value; OnPropertyChanged(); } }

        private string _lastSeen = "방금 전";
        public string LastSeen { get => _lastSeen; set { _lastSeen = value; OnPropertyChanged(); } }

        private string _macAddress = string.Empty;
        public string MacAddress
        {
            get => _macAddress;
            set { _macAddress = value; OnPropertyChanged(); OnPropertyChanged(nameof(HasMacAddress)); }
        }
        public bool HasMacAddress => !string.IsNullOrWhiteSpace(MacAddress);

        private uint _pingMs;
        public uint PingMs { get => _pingMs; set { _pingMs = value; OnPropertyChanged(); } }

        private bool _isSelected = false;
        public bool IsSelected { get => _isSelected; set { _isSelected = value; OnPropertyChanged(); } }

        private long _handshakeLatencyMs;
        public long HandshakeLatencyMs { get => _handshakeLatencyMs; set { _handshakeLatencyMs = value; OnPropertyChanged(); } }

        private string _lastAuthErrorPoint = "None";
        public string LastAuthErrorPoint { get => _lastAuthErrorPoint; set { _lastAuthErrorPoint = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastAuthCategory = "None";
        public string LastAuthCategory { get => _lastAuthCategory; set { _lastAuthCategory = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastIsolationMode = string.Empty;
        public string LastIsolationMode { get => _lastIsolationMode; set { _lastIsolationMode = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastStepLogSummary = string.Empty;
        public string LastStepLogSummary { get => _lastStepLogSummary; set { _lastStepLogSummary = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private int _lastSafetyBlockCount;
        public int LastSafetyBlockCount { get => _lastSafetyBlockCount; set { _lastSafetyBlockCount = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastFailureDiagnosis = string.Empty;
        public string LastFailureDiagnosis { get => _lastFailureDiagnosis; set { _lastFailureDiagnosis = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastBatchCommandType = string.Empty;
        public string LastBatchCommandType { get => _lastBatchCommandType; set { _lastBatchCommandType = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private bool? _lastBatchSucceeded;
        public bool? LastBatchSucceeded { get => _lastBatchSucceeded; set { _lastBatchSucceeded = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastSafetyBlocksSummary = string.Empty;
        public string LastSafetyBlocksSummary { get => _lastSafetyBlocksSummary; set { _lastSafetyBlocksSummary = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        private string _lastRunTimestamp = string.Empty;
        public string LastRunTimestamp { get => _lastRunTimestamp; set { _lastRunTimestamp = value; OnPropertyChanged(); NotifyPreflightReadiness(); } }

        public string PreflightReadinessBadge
        {
            get
            {
                if (!IsOnline) return "⚪ 오프라인";
                if (!string.IsNullOrWhiteSpace(LastAuthErrorPoint) && !LastAuthErrorPoint.Equals("None", StringComparison.OrdinalIgnoreCase))
                    return "🔴 인증 점검";
                if (LastBatchSucceeded == false) return "🔴 재시도 필요";
                if (LastSafetyBlockCount > 0) return $"🟠 차단 {LastSafetyBlockCount}건";
                if (!TlsEnabled) return "🟡 TLS 미고정";
                if (!string.IsNullOrWhiteSpace(LastIsolationMode)) return $"🟢 준비 ({LastIsolationMode})";
                if (string.IsNullOrWhiteSpace(TlsThumbprint)) return "🟡 TOFU 대기";
                return "🟢 준비 (TLS)";
            }
        }

        public string PreflightReadinessColor
        {
            get
            {
                if (!IsOnline) return "#94A3B8";
                if (!string.IsNullOrWhiteSpace(LastAuthErrorPoint) && !LastAuthErrorPoint.Equals("None", StringComparison.OrdinalIgnoreCase))
                    return "#FB7185";
                if (LastBatchSucceeded == false) return "#FB7185";
                if (LastSafetyBlockCount > 0) return "#FBBF24";
                if (!TlsEnabled || string.IsNullOrWhiteSpace(TlsThumbprint)) return "#FACC15";
                return "#34D399";
            }
        }

        public string PreflightReadinessBg
        {
            get
            {
                if (!IsOnline) return "#1E293B";
                if (!string.IsNullOrWhiteSpace(LastAuthErrorPoint) && !LastAuthErrorPoint.Equals("None", StringComparison.OrdinalIgnoreCase))
                    return "#4C0519";
                if (LastBatchSucceeded == false) return "#4C0519";
                if (LastSafetyBlockCount > 0) return "#451A03";
                if (!TlsEnabled || string.IsNullOrWhiteSpace(TlsThumbprint)) return "#422006";
                return "#064E3B";
            }
        }

        public string PreflightReadinessTooltip
        {
            get
            {
                var lines = new List<string>
                {
                    $"[{Name}] 사전 안전·격리 준비 상태: {PreflightReadinessBadge}",
                    $"• 연결 상태: {(IsOnline ? "ONLINE" : "OFFLINE")} · 보안: {SecurityBadge}"
                };

                if (!string.IsNullOrWhiteSpace(LastAuthErrorPoint) && !LastAuthErrorPoint.Equals("None", StringComparison.OrdinalIgnoreCase))
                {
                    lines.Add($"• 인증 점검: {LastAuthErrorPoint} ({LastAuthCategory})");
                }
                lines.Add($"• 격리 모드: {(string.IsNullOrWhiteSpace(LastIsolationMode) ? "미확인 (실행 후 보고됨)" : LastIsolationMode)}");
                lines.Add($"• 안전 차단: {LastSafetyBlockCount}건{(string.IsNullOrWhiteSpace(LastSafetyBlocksSummary) ? string.Empty : $" ({LastSafetyBlocksSummary})")}");

                if (!string.IsNullOrWhiteSpace(LastBatchCommandType))
                {
                    string outcome = LastBatchSucceeded.HasValue ? (LastBatchSucceeded.Value ? "성공" : "실패") : "미실행";
                    string ts = string.IsNullOrWhiteSpace(LastRunTimestamp) ? string.Empty : $" · {LastRunTimestamp}";
                    lines.Add($"• 최근 명령: {LastBatchCommandType} [{outcome}]{ts}");
                }
                if (!string.IsNullOrWhiteSpace(LastFailureDiagnosis))
                {
                    lines.Add($"• 오류 진단: {LastFailureDiagnosis}");
                }
                return string.Join(Environment.NewLine, lines);
            }
        }

        private void NotifyPreflightReadiness()
        {
            OnPropertyChanged(nameof(PreflightReadinessBadge));
            OnPropertyChanged(nameof(PreflightReadinessColor));
            OnPropertyChanged(nameof(PreflightReadinessBg));
            OnPropertyChanged(nameof(PreflightReadinessTooltip));
        }
    }
}
