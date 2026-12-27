using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// 클린 인수인계, 51개 정선 모듈 최적화, 고속 유지보수, 계정 정화·프로필 복원, LAN 원격 일괄 실행 결과를
    /// 영구 이력으로 통합 기록하고 HTML/CSV/JSON/Markdown 다중 포맷 리포트를 생성하는 서비스.
    /// </summary>
    public static class ResultsReporterService
    {
        private static readonly object SyncLock = new();
        private const int MaxStoredReports = 50;

        public static string GetReportsFilePath()
        {
            string dataDir = AppEnvironment.IsPortable
                ? AppDomain.CurrentDomain.BaseDirectory
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinPurifyPro");
            return Path.Combine(dataDir, "execution_reports_history.json");
        }

        public static List<ExecutionReportRecord> LoadReports()
        {
            lock (SyncLock)
            {
                try
                {
                    string file = GetReportsFilePath();
                    if (!File.Exists(file)) return new List<ExecutionReportRecord>();
                    string json = File.ReadAllText(file, Encoding.UTF8);
                    var items = JsonSerializer.Deserialize<List<ExecutionReportRecord>>(json) ?? new List<ExecutionReportRecord>();
                    return items
                        .OrderByDescending(r => r.GeneratedAt)
                        .Take(MaxStoredReports)
                        .ToList();
                }
                catch
                {
                    return new List<ExecutionReportRecord>();
                }
            }
        }

        public static void SaveReports(IEnumerable<ExecutionReportRecord> reports)
        {
            lock (SyncLock)
            {
                try
                {
                    string file = GetReportsFilePath();
                    string? dir = Path.GetDirectoryName(file);
                    if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                    {
                        Directory.CreateDirectory(dir);
                    }
                    var trimmed = reports
                        .OrderByDescending(r => r.GeneratedAt)
                        .Take(MaxStoredReports)
                        .ToList();
                    string json = JsonSerializer.Serialize(trimmed, new JsonSerializerOptions { WriteIndented = true });
                    string tempPath = $"{file}.{Guid.NewGuid():N}.tmp";
                    try
                    {
                        File.WriteAllText(tempPath, json, Encoding.UTF8);
                        File.Move(tempPath, file, overwrite: true);
                    }
                    catch
                    {
                        try { if (File.Exists(tempPath)) File.Delete(tempPath); } catch { }
                        throw;
                    }
                }
                catch { }
            }
        }

        public static List<ExecutionReportRecord> AddAndSaveReport(ExecutionReportRecord record)
        {
            EnsureDigest(record);
            lock (SyncLock)
            {
                var list = LoadReports();
                list.RemoveAll(r => r.Id.Equals(record.Id, StringComparison.OrdinalIgnoreCase));
                list.Insert(0, record);
                if (list.Count > MaxStoredReports)
                {
                    list = list.Take(MaxStoredReports).ToList();
                }
                SaveReports(list);
                return list;
            }
        }

        public static List<ExecutionReportRecord> DeleteReport(string reportId)
        {
            lock (SyncLock)
            {
                var list = LoadReports();
                list.RemoveAll(r => r.Id.Equals(reportId, StringComparison.OrdinalIgnoreCase));
                SaveReports(list);
                return list;
            }
        }

        public static void ClearAllReports()
        {
            lock (SyncLock)
            {
                try
                {
                    string file = GetReportsFilePath();
                    if (File.Exists(file))
                    {
                        File.Delete(file);
                    }
                }
                catch { }
            }
        }

        public static string EnsureDigest(ExecutionReportRecord record)
        {
            if (!string.IsNullOrWhiteSpace(record.VerificationDigest))
            {
                return record.VerificationDigest;
            }

            var sb = new StringBuilder();
            sb.Append(record.MachineName).Append('|')
              .Append(record.OperatorUser).Append('|')
              .Append(record.GeneratedAt.ToString("o")).Append('|')
              .Append(record.Category).Append('|')
              .Append(record.PolicyOrScope).Append('|')
              .Append(record.TotalCount).Append('|')
              .Append(record.SuccessCount).Append('|')
              .Append(record.FailedCount).Append('|')
              .Append(record.ReclaimedBytes).Append('|')
              .Append(record.IsFullyVerified);

            foreach (var item in record.Items)
            {
                sb.Append('|').Append(item.Title).Append(':').Append(item.Status).Append(':').Append(item.EstimatedBytes);
            }

            byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString()));
            record.VerificationDigest = Convert.ToHexString(hash).ToLowerInvariant();
            return record.VerificationDigest;
        }

        public static ExecutionReportRecord CreateFromHandoverSummary(
            HandoverVerificationSummary summary,
            long durationMs,
            string optionsSummary,
            string? safepointId = null)
        {
            var items = summary.PurgedItemsSnapshot.Select(item => new ExecutionReportItemEntry
            {
                Title = item.Title,
                Category = item.Category,
                Status = item.Status,
                EngineOrScope = summary.PresetUsed,
                DurationMs = 0,
                EstimatedBytes = item.EstimatedBytes,
                DetailNote = item.PathsSummary
            }).ToList();

            int successItems = items.Count(i => i.IsSuccessStatus);
            int attentionItems = items.Count(i => i.IsAttentionStatus);
            int totalItems = items.Count > 0 ? items.Count : (summary.PurgedProfilesCount + summary.PurgedSessionsCount);

            var notes = new List<string>();
            if (summary.PendingRebootPaths.Count > 0)
            {
                notes.Add($"잠겨 있던 파일 {summary.PendingRebootPaths.Count}건은 다음 Windows 부팅 시 자동 삭제(PendingFileRenameOperations)되도록 예약되었습니다.");
            }
            foreach (var hint in summary.LockedProcessHints)
            {
                if (!string.IsNullOrWhiteSpace(hint)) notes.Add($"잠금 프로세스 안내: {hint}");
            }

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = summary.CompletedAt,
                Category = ExecutionReportCategory.Handover,
                Title = $"클린 인수인계 결과 ({summary.PresetUsed})",
                MachineName = summary.MachineName,
                OperatorUser = summary.OperatorUser,
                PolicyOrScope = summary.PresetUsed,
                DurationMs = Math.Max(0, durationMs),
                TotalCount = totalItems,
                SuccessCount = successItems > 0 ? successItems : (summary.IsCleanHandoverVerified ? totalItems : 0),
                WarningOrPendingCount = Math.Max(summary.PendingRebootCount, attentionItems),
                FailedCount = (!summary.IsCleanHandoverVerified && summary.PendingRebootCount == 0 && summary.RemainingPreviousProfiles + summary.RemainingActiveSessions > 0) ? 1 : 0,
                ExcludedCount = summary.ExcludedItemsCount,
                PlannedOrEstimatedBytes = summary.DryRunEstimatedBytes > 0 ? summary.DryRunEstimatedBytes : summary.ReclaimedBytes,
                ReclaimedBytes = summary.ReclaimedBytes,
                RemainingCount = summary.RemainingPreviousProfiles + summary.RemainingActiveSessions,
                IsSnapshotOnly = false,
                IsFullyVerified = summary.IsCleanHandoverVerified,
                SafepointId = safepointId ?? string.Empty,
                ProvisionedAccountName = summary.ProvisionedAccountName,
                VerificationDigest = HandoverPolicyService.EnsureVerificationDigest(summary),
                OptionsSummary = optionsSummary,
                SummaryMessage = summary.SummaryMessage,
                PendingRebootPaths = new List<string>(summary.PendingRebootPaths),
                ActionableNotes = notes,
                Items = items
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromOptimizationRun(
            IReadOnlyList<ExecutionReportItemEntry> items,
            long totalEstimatedBytes,
            long totalReclaimedBytes,
            long durationMs,
            string? safepointId,
            string scopeLabel)
        {
            int ok = items.Count(i => i.IsSuccessStatus);
            int fail = items.Count(i => !i.IsSuccessStatus);
            var notes = items
                .Where(i => !i.IsSuccessStatus && !string.IsNullOrWhiteSpace(i.DetailNote))
                .Select(i => $"{i.Title}: {i.DetailNote}")
                .Take(12)
                .ToList();

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.Optimization,
                Title = $"시스템 모듈 최적화 결과 ({ok}/{items.Count} 성공)",
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = string.IsNullOrWhiteSpace(scopeLabel) ? "선택 모듈 정화" : scopeLabel,
                DurationMs = Math.Max(0, durationMs),
                TotalCount = items.Count,
                SuccessCount = ok,
                WarningOrPendingCount = 0,
                FailedCount = fail,
                ExcludedCount = 0,
                PlannedOrEstimatedBytes = totalEstimatedBytes,
                ReclaimedBytes = totalReclaimedBytes,
                RemainingCount = fail,
                IsSnapshotOnly = false,
                IsFullyVerified = fail == 0 && items.Count > 0,
                SafepointId = safepointId ?? string.Empty,
                OptionsSummary = $"3단계 Failover 엔진(Native C++ → Fast CLI → PS Sandbox) · {(string.IsNullOrWhiteSpace(safepointId) ? "세이프포인트 없음" : $"세이프포인트 {safepointId[..Math.Min(8, safepointId.Length)]}")}",
                SummaryMessage = $"총 {items.Count}개 모듈 중 {ok}개 성공 · 실패 {fail}건 · 회수 예상 {DetectedUserProfile.FormatBytes(totalReclaimedBytes)}",
                ActionableNotes = notes,
                Items = items.ToList()
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromQuickMaintenance(int tempRes, int dnsRes, int binRes, long durationMs)
        {
            var entries = new List<ExecutionReportItemEntry>
            {
                new()
                {
                    Title = "사용자/Windows Temp 임시 파일 정리",
                    Category = "QuickMaintenance",
                    Status = tempRes > 0 ? "정리 완료" : "대상 없음/건너뜀",
                    EngineOrScope = "PurifyEngineCore.dll (Native)",
                    DurationMs = durationMs / 3,
                    EstimatedBytes = 0,
                    DetailNote = "%TEMP% · C:\\Windows\\Temp"
                },
                new()
                {
                    Title = "DNS 리졸버 캐시 플러시",
                    Category = "QuickMaintenance",
                    Status = dnsRes > 0 ? "정리 완료" : "대상 없음/건너뜀",
                    EngineOrScope = "PurifyEngineCore.dll (Native)",
                    DurationMs = durationMs / 3,
                    EstimatedBytes = 0,
                    DetailNote = "DnsFlushResolverCache"
                },
                new()
                {
                    Title = "전 드라이브 휴지통 비우기",
                    Category = "QuickMaintenance",
                    Status = binRes > 0 ? "정리 완료" : "대상 없음/건너뜀",
                    EngineOrScope = "PurifyEngineCore.dll (Native)",
                    DurationMs = durationMs - (durationMs / 3) * 2,
                    EstimatedBytes = 0,
                    DetailNote = "SHEmptyRecycleBinW"
                }
            };

            int okCount = entries.Count(e => e.IsSuccessStatus);
            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.QuickMaintenance,
                Title = "고속 유지보수 실행 결과 (Temp·DNS·휴지통)",
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = "Native QuickMaintenance",
                DurationMs = Math.Max(0, durationMs),
                TotalCount = entries.Count,
                SuccessCount = okCount,
                WarningOrPendingCount = 0,
                FailedCount = 0,
                ExcludedCount = entries.Count - okCount,
                PlannedOrEstimatedBytes = 0,
                ReclaimedBytes = 0,
                RemainingCount = 0,
                IsSnapshotOnly = false,
                IsFullyVerified = true,
                OptionsSummary = "Native C++ PurifyEngineCore 고속 유지보수",
                SummaryMessage = $"Temp: {(tempRes > 0 ? "정리됨" : "스킵")} · DNS: {(dnsRes > 0 ? "완료" : "스킵")} · 휴지통: {(binRes > 0 ? "완료" : "스킵")}",
                Items = entries
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromFleetBatch(
            string policyLabel,
            bool dryRunOnly,
            IReadOnlyList<ExecutionReportItemEntry> nodeItems,
            long durationMs)
        {
            int ok = nodeItems.Count(n => n.IsSuccessStatus);
            int warn = nodeItems.Count(n => n.IsAttentionStatus);
            int fail = Math.Max(0, nodeItems.Count - ok - warn);
            long totalBytes = nodeItems.Sum(n => n.EstimatedBytes);

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.FleetHandover,
                Title = $"LAN 원격 일괄 {(dryRunOnly ? "드라이런 점검" : "인수인계")} ({ok}/{nodeItems.Count}대)",
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = $"{policyLabel}{(dryRunOnly ? " (DryRunOnly)" : string.Empty)}",
                DurationMs = Math.Max(0, durationMs),
                TotalCount = nodeItems.Count,
                SuccessCount = ok,
                WarningOrPendingCount = warn,
                FailedCount = fail,
                ExcludedCount = 0,
                PlannedOrEstimatedBytes = totalBytes,
                ReclaimedBytes = dryRunOnly ? 0 : totalBytes,
                RemainingCount = fail,
                IsSnapshotOnly = dryRunOnly,
                IsFullyVerified = fail == 0 && warn == 0 && nodeItems.Count > 0,
                OptionsSummary = "Central Commander TLS:9874 + Challenge Nonce 원격 배포",
                SummaryMessage = $"{nodeItems.Count}대 원격 노드 중 {ok}대 {(dryRunOnly ? "드라이런 완료" : "검증 통과")} · 주의/예약 {warn}대 · 실패 {fail}대",
                Items = nodeItems.ToList()
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromAccountPurge(
            IEnumerable<AccountSessionTarget> purgedTargets,
            bool terminateProcesses,
            long durationMs)
        {
            var list = purgedTargets?.ToList() ?? new List<AccountSessionTarget>();
            long perItemMs = list.Count > 0 ? Math.Max(1, durationMs / list.Count) : 0;
            var items = list.Select(t => new ExecutionReportItemEntry
            {
                Title = t.Name,
                Category = "AccountPurge",
                Status = string.IsNullOrWhiteSpace(t.Status) ? "로그아웃 완료" : t.Status,
                EngineOrScope = t.Category,
                DurationMs = perItemMs,
                EstimatedBytes = 0,
                DetailNote = t.TechnicalPaths
            }).ToList();

            int ok = items.Count(i => i.IsSuccessStatus);
            int fail = items.Count(i => !i.IsSuccessStatus);
            var notes = items
                .Where(i => !i.IsSuccessStatus)
                .Select(i => $"{i.Title}: {i.Status}")
                .ToList();

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.Optimization,
                Title = $"통합 계정 & 세션 정화 결과 ({ok}/{items.Count} 성공)",
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = "AccountPurge (Zero-Trace)",
                DurationMs = Math.Max(0, durationMs),
                TotalCount = items.Count,
                SuccessCount = ok,
                WarningOrPendingCount = 0,
                FailedCount = fail,
                ExcludedCount = 0,
                PlannedOrEstimatedBytes = 0,
                ReclaimedBytes = 0,
                RemainingCount = fail,
                IsSnapshotOnly = false,
                IsFullyVerified = fail == 0 && items.Count > 0,
                OptionsSummary = $"잠금 프로세스 선행 종료: {(terminateProcesses ? "ON" : "OFF")} · Advapi32 CredDeleteW & 토큰 캐시 소거",
                SummaryMessage = $"선택된 {items.Count}개 계정/세션 대상 중 {ok}개 강제 로그아웃 및 자격 증명 소거 완료{(fail > 0 ? $" · 실패 {fail}건" : string.Empty)}",
                ActionableNotes = notes,
                Items = items
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromProfileOperation(
            string operationTitle,
            string scope,
            bool success,
            string detail,
            long durationMs)
        {
            var items = new List<ExecutionReportItemEntry>
            {
                new()
                {
                    Title = operationTitle,
                    Category = "DefaultProfile",
                    Status = success ? "완료" : "실패",
                    EngineOrScope = scope,
                    DurationMs = Math.Max(0, durationMs),
                    EstimatedBytes = 0,
                    DetailNote = detail
                }
            };

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.Optimization,
                Title = operationTitle,
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = scope,
                DurationMs = Math.Max(0, durationMs),
                TotalCount = 1,
                SuccessCount = success ? 1 : 0,
                WarningOrPendingCount = 0,
                FailedCount = success ? 0 : 1,
                ExcludedCount = 0,
                PlannedOrEstimatedBytes = 0,
                ReclaimedBytes = 0,
                RemainingCount = success ? 0 : 1,
                IsSnapshotOnly = false,
                IsFullyVerified = success,
                OptionsSummary = "Windows Default Profile Template (최소 권한 SID ACL: *S-1-5-18 / *S-1-5-32-544 / *S-1-5-32-545)",
                SummaryMessage = detail,
                Items = items
            };
            EnsureDigest(rec);
            return rec;
        }

        public static ExecutionReportRecord CreateFromFleetSpecialOp(
            string title,
            string scope,
            string optionsSummary,
            IReadOnlyList<ExecutionReportItemEntry> nodeItems,
            long durationMs)
        {
            int ok = nodeItems.Count(n => n.IsSuccessStatus);
            int warn = nodeItems.Count(n => n.IsAttentionStatus);
            int fail = Math.Max(0, nodeItems.Count - ok - warn);

            var rec = new ExecutionReportRecord
            {
                GeneratedAt = DateTime.Now,
                Category = ExecutionReportCategory.FleetHandover,
                Title = $"{title} ({ok}/{nodeItems.Count}대)",
                MachineName = Environment.MachineName,
                OperatorUser = Environment.UserName,
                PolicyOrScope = scope,
                DurationMs = Math.Max(0, durationMs),
                TotalCount = nodeItems.Count,
                SuccessCount = ok,
                WarningOrPendingCount = warn,
                FailedCount = fail,
                ExcludedCount = 0,
                PlannedOrEstimatedBytes = 0,
                ReclaimedBytes = 0,
                RemainingCount = fail,
                IsSnapshotOnly = false,
                IsFullyVerified = fail == 0 && warn == 0 && nodeItems.Count > 0,
                OptionsSummary = optionsSummary,
                SummaryMessage = $"{nodeItems.Count}대 원격 노드 중 {ok}대 실행 성공 · 주의 {warn}대 · 실패 {fail}대",
                Items = nodeItems.ToList()
            };
            EnsureDigest(rec);
            return rec;
        }

        public static string BuildJsonReport(ExecutionReportRecord report)
        {
            EnsureDigest(report);
            var payload = new
            {
                product = "WinPurify Pro",
                version = AppEnvironment.DisplayVersion,
                documentType = "WinPurifyExecutionReport",
                reportId = report.Id,
                generatedAt = report.GeneratedAt.ToString("o"),
                category = report.Category.ToString(),
                categoryBadge = report.CategoryBadge,
                title = report.Title,
                machineName = report.MachineName,
                operatorUser = report.OperatorUser,
                policyOrScope = report.PolicyOrScope,
                durationMs = report.DurationMs,
                verificationDigestSha256 = report.VerificationDigest,
                isSnapshotOnly = report.IsSnapshotOnly,
                isFullyVerified = report.IsFullyVerified,
                counts = new
                {
                    total = report.TotalCount,
                    success = report.SuccessCount,
                    warningOrPending = report.WarningOrPendingCount,
                    failed = report.FailedCount,
                    excluded = report.ExcludedCount,
                    remaining = report.RemainingCount
                },
                space = new
                {
                    plannedOrEstimatedBytes = report.PlannedOrEstimatedBytes,
                    plannedFormatted = report.FormattedPlannedSize,
                    reclaimedBytes = report.ReclaimedBytes,
                    reclaimedFormatted = report.FormattedReclaimedSize
                },
                safepointId = report.SafepointId,
                provisionedAccountName = report.ProvisionedAccountName,
                optionsSummary = report.OptionsSummary,
                summaryMessage = report.SummaryMessage,
                pendingRebootPaths = report.PendingRebootPaths,
                actionableNotes = report.ActionableNotes,
                items = report.Items
            };
            return JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
        }

        public static string BuildCsvReport(ExecutionReportRecord report)
        {
            static string SafeCsvCell(string? raw)
            {
                string val = raw ?? string.Empty;
                if (val.Length > 0 && (val[0] == '=' || val[0] == '+' || val[0] == '-' || val[0] == '@' || val[0] == '\t' || val[0] == '\r'))
                {
                    val = "'" + val;
                }
                return $"\"{val.Replace("\"", "\"\"")}\"";
            }

            var sb = new StringBuilder();
            sb.AppendLine("ReportTitle,CategoryBadge,GeneratedAt,MachineName,Operator,PolicyOrScope,ItemTitle,ItemCategory,Status,EngineOrScope,DurationMs,Bytes,FormattedSize,DetailNote");
            if (report.Items.Count == 0)
            {
                sb.AppendLine(string.Join(",",
                    SafeCsvCell(report.Title),
                    SafeCsvCell(report.CategoryBadge),
                    SafeCsvCell(report.FormattedGeneratedAt),
                    SafeCsvCell(report.MachineName),
                    SafeCsvCell(report.OperatorUser),
                    SafeCsvCell(report.PolicyOrScope),
                    SafeCsvCell("(세부 항목 없음)"),
                    SafeCsvCell("-"),
                    SafeCsvCell(report.StatusBadgeText),
                    SafeCsvCell(report.OptionsSummary),
                    SafeCsvCell(report.DurationMs.ToString()),
                    SafeCsvCell(report.ReclaimedBytes.ToString()),
                    SafeCsvCell(report.FormattedReclaimedSize),
                    SafeCsvCell(report.SummaryMessage)));
            }
            else
            {
                foreach (var item in report.Items)
                {
                    sb.AppendLine(string.Join(",",
                        SafeCsvCell(report.Title),
                        SafeCsvCell(report.CategoryBadge),
                        SafeCsvCell(report.FormattedGeneratedAt),
                        SafeCsvCell(report.MachineName),
                        SafeCsvCell(report.OperatorUser),
                        SafeCsvCell(report.PolicyOrScope),
                        SafeCsvCell(item.Title),
                        SafeCsvCell(item.Category),
                        SafeCsvCell(item.Status),
                        SafeCsvCell(item.EngineOrScope),
                        SafeCsvCell(item.DurationMs.ToString()),
                        SafeCsvCell(item.EstimatedBytes.ToString()),
                        SafeCsvCell(item.FormattedSize),
                        SafeCsvCell(item.DetailNote)));
                }
            }
            return sb.ToString();
        }

        public static string BuildMarkdownReport(ExecutionReportRecord report)
        {
            EnsureDigest(report);
            var sb = new StringBuilder();
            sb.AppendLine($"# WinPurify Pro 결과 리포트 · {report.Title}");
            sb.AppendLine();
            sb.AppendLine($"- **리포트 유형**: `{report.CategoryBadge}` · **상태**: `{report.StatusBadgeText}`");
            sb.AppendLine($"- **생성 시각**: `{report.FormattedGeneratedAt}` · **소요 시간**: `{report.FormattedDuration}`");
            sb.AppendLine($"- **대상 PC / 실행 계정**: `{report.MachineName}` / `{report.OperatorUser}`");
            sb.AppendLine($"- **적용 정책·범위**: `{report.PolicyOrScope}`");
            if (!string.IsNullOrWhiteSpace(report.OptionsSummary))
                sb.AppendLine($"- **실행 옵션**: {report.OptionsSummary}");
            if (report.HasSafepointId)
                sb.AppendLine($"- **Safepoint 백업 ID**: `{report.SafepointId}`");
            if (report.HasProvisionedAccount)
                sb.AppendLine($"- **생성된 인수인계 계정**: `{report.ProvisionedAccountName}`");
            sb.AppendLine($"- **SHA-256 무결성 다이제스트**: `{report.VerificationDigest}`");
            sb.AppendLine();
            sb.AppendLine("## 요약 지표");
            sb.AppendLine($"- **총 대상**: {report.TotalCount}건 (성공 `{report.SuccessCount}` · 주의/예약 `{report.WarningOrPendingCount}` · 실패 `{report.FailedCount}` · 제외 `{report.ExcludedCount}`)");
            sb.AppendLine($"- **회수/정리 용량**: `{report.FormattedReclaimedSize}` (계획/예상 `{report.FormattedPlannedSize}`)");
            sb.AppendLine($"- **요약**: {report.SummaryMessage}");
            sb.AppendLine();
            sb.AppendLine("## 항목별 처리 상세 내역");
            sb.AppendLine("| 대상 항목 | 분류 | 상태 | 엔진/정책 | 크기 | 상세/경로 |");
            sb.AppendLine("|---|---|---|---|---:|---|");
            if (report.Items.Count == 0)
            {
                sb.AppendLine("| (기록된 세부 항목 없음) | - | - | - | 0 MB | - |");
            }
            else
            {
                static string SafeMdCell(string? raw) =>
                    (raw ?? "-").Replace("|", "\\|").Replace("\r", " ").Replace("\n", " ");

                foreach (var item in report.Items)
                {
                    sb.AppendLine($"| {SafeMdCell(item.Title)} | {SafeMdCell(item.Category)} | {SafeMdCell(item.Status)} | {SafeMdCell(item.EngineOrScope)} | {SafeMdCell(item.FormattedSize)} | {SafeMdCell(item.DetailNote)} |");
                }
            }

            if (report.PendingRebootPaths.Count > 0)
            {
                sb.AppendLine();
                sb.AppendLine("## 재부팅 자동 삭제 예약 목록 (`PendingFileRenameOperations`)");
                foreach (var p in report.PendingRebootPaths)
                {
                    sb.AppendLine($"- `{p}`");
                }
            }

            if (report.ActionableNotes.Count > 0)
            {
                sb.AppendLine();
                sb.AppendLine("## 확인 및 후속 조치 안내");
                foreach (var note in report.ActionableNotes)
                {
                    sb.AppendLine($"- {note}");
                }
            }

            sb.AppendLine();
            sb.AppendLine($"---");
            sb.AppendLine($"*Generated offline by WinPurify Pro v{AppEnvironment.DisplayVersion}*");
            return sb.ToString();
        }

        public static string BuildHtmlReport(ExecutionReportRecord report)
        {
            static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);
            string digest = EnsureDigest(report);

            string statusColor = report.IsSnapshotOnly
                ? "#0284C7"
                : report.IsFullyVerified
                    ? "#15803D"
                    : report.HasPendingReboot || report.WarningOrPendingCount > 0
                        ? "#B45309"
                        : "#BE123C";
            string statusBg = report.IsSnapshotOnly
                ? "#F0F9FF"
                : report.IsFullyVerified
                    ? "#ECFDF5"
                    : report.HasPendingReboot || report.WarningOrPendingCount > 0
                        ? "#FFFBEB"
                        : "#FFF1F2";

            var rowsSb = new StringBuilder();
            foreach (var item in report.Items)
            {
                string rowBadgeColor = item.IsSuccessStatus
                    ? "#15803D"
                    : item.IsAttentionStatus
                        ? "#B45309"
                        : item.IsExcludedStatus
                            ? "#475569"
                            : "#0369A1";
                rowsSb.AppendLine(
                    $"<tr>" +
                    $"<td><strong>{E(item.Title)}</strong></td>" +
                    $"<td>{E(item.Category)}</td>" +
                    $"<td><span style=\"color:{rowBadgeColor};font-weight:700;\">{E(item.Status)}</span></td>" +
                    $"<td class=\"mono\">{E(item.EngineOrScope)}</td>" +
                    $"<td class=\"mono num\">{E(item.FormattedSize)}</td>" +
                    $"<td class=\"mono\">{E(item.DetailNote)}</td>" +
                    $"</tr>");
            }
            if (report.Items.Count == 0)
            {
                rowsSb.AppendLine("<tr><td colspan=\"6\" style=\"text-align:center;color:#64748B;\">기록된 세부 항목이 없습니다.</td></tr>");
            }

            var notesSb = new StringBuilder();
            if (report.PendingRebootPaths.Count > 0)
            {
                notesSb.AppendLine("<h3>재부팅 시 자동 소거 예약 목록 (PendingFileRenameOperations)</h3><ul>");
                foreach (var p in report.PendingRebootPaths)
                    notesSb.AppendLine($"<li class=\"mono\">{E(p)}</li>");
                notesSb.AppendLine("</ul>");
            }
            if (report.ActionableNotes.Count > 0)
            {
                notesSb.AppendLine("<h3>안내 및 후속 점검 사항</h3><ul>");
                foreach (var n in report.ActionableNotes)
                    notesSb.AppendLine($"<li>{E(n)}</li>");
                notesSb.AppendLine("</ul>");
            }

            return $@"<!DOCTYPE html>
<html lang=""ko"">
<head>
<meta charset=""utf-8"" />
<title>WinPurify Pro - {E(report.Title)}</title>
<style>
  body {{ font-family: 'Segoe UI', system-ui, sans-serif; background:#F8FAFC; color:#0F172A; margin:32px; line-height:1.5; }}
  .sheet {{ max-width:1040px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:10px; padding:32px; }}
  .header {{ display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:1px solid #E2E8F0; padding-bottom:18px; margin-bottom:20px; }}
  .badge-cat {{ display:inline-block; font-size:11px; font-weight:700; padding:2px 8px; border-radius:4px; background:#E0F2FE; color:#0369A1; margin-bottom:6px; }}
  .title {{ font-size:21px; font-weight:700; margin:0; }}
  .sub {{ font-size:12.5px; color:#475569; margin-top:4px; }}
  .status {{ display:inline-block; padding:8px 14px; border-radius:6px; border:1px solid {statusColor}; background:{statusBg}; color:{statusColor}; font-weight:700; font-size:12.5px; white-space:nowrap; }}
  .grid {{ display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:18px 0; }}
  .metric {{ border:1px solid #E2E8F0; border-radius:8px; padding:12px 14px; background:#F8FAFC; }}
  .metric-label {{ font-size:11.5px; color:#64748B; }}
  .metric-val {{ font-size:18px; font-weight:700; margin-top:4px; font-variant-numeric:tabular-nums; }}
  .meta-box {{ background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:10px 14px; font-size:12px; color:#334155; margin-bottom:16px; }}
  table {{ width:100%; border-collapse:collapse; margin-top:12px; font-size:12.5px; }}
  th, td {{ border-bottom:1px solid #E2E8F0; padding:9px 10px; text-align:left; vertical-align:top; }}
  th {{ background:#F1F5F9; color:#334155; font-weight:600; }}
  .mono {{ font-family: Consolas, 'JetBrains Mono', monospace; font-size:11.5px; word-break:break-all; }}
  .num {{ text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }}
  .footer {{ margin-top:24px; padding-top:14px; border-top:1px solid #E2E8F0; font-size:11.5px; color:#64748B; display:flex; justify-content:space-between; }}
</style>
</head>
<body>
  <div class=""sheet"">
    <div class=""header"">
      <div>
        <div class=""badge-cat"">{E(report.CategoryBadge)}</div>
        <h1 class=""title"">WinPurify Pro · {E(report.Title)}</h1>
        <div class=""sub"">PC: {E(report.MachineName)} · 실행 계정: {E(report.OperatorUser)} · 정책/범위: {E(report.PolicyOrScope)} · 시각: {E(report.FormattedGeneratedAt)}</div>
        <div class=""sub mono"" style=""margin-top:4px;color:#334155;"">SHA-256 무결성 해시: {E(digest)}{(report.HasProvisionedAccount ? $" · 생성 계정: {E(report.ProvisionedAccountName)}" : string.Empty)}</div>
      </div>
      <div class=""status"">{E(report.StatusBadgeText)}</div>
    </div>

    <div class=""meta-box"">
      <div><strong>요약:</strong> {E(report.SummaryMessage)}</div>
      {(string.IsNullOrWhiteSpace(report.OptionsSummary) ? string.Empty : $"<div style=\"margin-top:4px;color:#475569;\"><strong>실행 옵션:</strong> {E(report.OptionsSummary)}</div>")}
    </div>

    <div class=""grid"">
      <div class=""metric""><div class=""metric-label"">처리 결과 (성공 / 전체)</div><div class=""metric-val"">{report.SuccessCount} / {report.TotalCount} ({report.SuccessRatePercent}%)</div></div>
      <div class=""metric""><div class=""metric-label"">회수 용량 (예상 대비)</div><div class=""metric-val"">{E(report.FormattedReclaimedSize)}</div></div>
      <div class=""metric""><div class=""metric-label"">주의 · 재부팅 / 실패 · 제외</div><div class=""metric-val"">{report.WarningOrPendingCount} / {report.FailedCount} · {report.ExcludedCount}</div></div>
      <div class=""metric""><div class=""metric-label"">실행 소요 시간</div><div class=""metric-val"">{E(report.FormattedDuration)}</div></div>
    </div>

    <h3>항목별 실행 및 검증 상세 내역</h3>
    <table>
      <thead>
        <tr>
          <th>대상 항목</th>
          <th>분류</th>
          <th>상태</th>
          <th>엔진 / 정책</th>
          <th class=""num"">크기</th>
          <th>상세 / 경로 요약</th>
        </tr>
      </thead>
      <tbody>
        {rowsSb}
      </tbody>
    </table>

    {notesSb}

    <div class=""footer"">
      <span>Generated offline by WinPurify Pro {E(AppEnvironment.DisplayVersion)} (Zero-Telemetry Verified)</span>
      <span>Report ID: {E(report.Id)}</span>
    </div>
  </div>
</body>
</html>";
        }
    }
}
