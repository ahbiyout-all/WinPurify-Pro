using System;
using System.Collections.Generic;

namespace WinPurifyPro.Models
{
    public enum ExecutionReportCategory
    {
        Handover,
        Optimization,
        QuickMaintenance,
        FleetHandover
    }

    public class ExecutionReportItemEntry
    {
        public string Title { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty; // "성공" | "경고" | "실패" | "제외" | "스냅샷"
        public string EngineOrScope { get; set; } = string.Empty;
        public long DurationMs { get; set; }
        public long EstimatedBytes { get; set; }
        public string DetailNote { get; set; } = string.Empty;

        public string FormattedSize => DetectedUserProfile.FormatBytes(EstimatedBytes);
        public string FormattedDuration => DurationMs > 0 ? $"{DurationMs}ms" : "-";
        public bool IsAttentionStatus =>
            Status.Contains("실패") || Status.Contains("예약") || Status.Contains("주의") || Status.Contains("확인") || Status.Contains("경고") || Status.Contains("오류") || Status.Contains("잠금");
        public bool IsSuccessStatus =>
            !IsAttentionStatus &&
            (Status.Contains("완료") || Status.Contains("성공") || Status.Contains("통과") || Status.Contains("정리됨") || Status.Contains("초기화"));
        public bool IsExcludedStatus =>
            !IsAttentionStatus && !IsSuccessStatus &&
            (Status.Contains("제외") || Status.Contains("보존") || Status.Contains("보호") || Status.Contains("스킵") || Status.Contains("건너뜀"));
    }

    public class ExecutionReportRecord
    {
        public string Id { get; set; } = Guid.NewGuid().ToString("N");
        public DateTime GeneratedAt { get; set; } = DateTime.Now;
        public ExecutionReportCategory Category { get; set; } = ExecutionReportCategory.Handover;
        public string Title { get; set; } = string.Empty;
        public string MachineName { get; set; } = Environment.MachineName;
        public string OperatorUser { get; set; } = Environment.UserName;
        public string PolicyOrScope { get; set; } = string.Empty;
        public long DurationMs { get; set; }

        public int TotalCount { get; set; }
        public int SuccessCount { get; set; }
        public int WarningOrPendingCount { get; set; }
        public int FailedCount { get; set; }
        public int ExcludedCount { get; set; }

        public long PlannedOrEstimatedBytes { get; set; }
        public long ReclaimedBytes { get; set; }
        public int RemainingCount { get; set; }

        public bool IsSnapshotOnly { get; set; }
        public bool IsFullyVerified { get; set; }
        public string SafepointId { get; set; } = string.Empty;
        public string ProvisionedAccountName { get; set; } = string.Empty;
        public string VerificationDigest { get; set; } = string.Empty;
        public string OptionsSummary { get; set; } = string.Empty;
        public string SummaryMessage { get; set; } = string.Empty;

        public List<string> PendingRebootPaths { get; set; } = new();
        public List<string> ActionableNotes { get; set; } = new();
        public List<ExecutionReportItemEntry> Items { get; set; } = new();

        public string CategoryBadge => Category switch
        {
            ExecutionReportCategory.Handover => "인수인계",
            ExecutionReportCategory.Optimization => "모듈 최적화",
            ExecutionReportCategory.QuickMaintenance => "고속 유지보수",
            ExecutionReportCategory.FleetHandover => "원격 일괄",
            _ => "실행 리포트"
        };

        public string FormattedGeneratedAt => GeneratedAt.ToString("yyyy-MM-dd HH:mm:ss");
        public string FormattedDuration => DurationMs >= 1000 ? $"{DurationMs / 1000.0:F2}초" : $"{DurationMs}ms";
        public string FormattedReclaimedSize => DetectedUserProfile.FormatBytes(ReclaimedBytes);
        public string FormattedPlannedSize => DetectedUserProfile.FormatBytes(PlannedOrEstimatedBytes);
        public int SuccessRatePercent => TotalCount > 0 ? (int)Math.Round(SuccessCount * 100.0 / TotalCount) : (IsFullyVerified ? 100 : 0);

        public string StatusBadgeText => IsSnapshotOnly
            ? "사전 점검 스냅샷"
            : IsFullyVerified
                ? "검증 통과 · 완료"
                : PendingRebootPaths.Count > 0 || WarningOrPendingCount > 0
                    ? $"재부팅 대기/주의 ({Math.Max(PendingRebootPaths.Count, WarningOrPendingCount)}건)"
                    : FailedCount > 0
                        ? $"일부 실패 ({FailedCount}건)"
                        : "완료";

        public string DigestShort => string.IsNullOrWhiteSpace(VerificationDigest)
            ? "-"
            : $"SHA-256: {VerificationDigest[..Math.Min(16, VerificationDigest.Length)]}…";

        public bool HasDigest => !string.IsNullOrWhiteSpace(VerificationDigest);
        public bool HasSafepointId => !string.IsNullOrWhiteSpace(SafepointId);
        public bool HasProvisionedAccount => !string.IsNullOrWhiteSpace(ProvisionedAccountName);
        public bool HasPendingReboot => PendingRebootPaths.Count > 0;
        public bool HasActionableNotes => ActionableNotes.Count > 0;
    }
}
