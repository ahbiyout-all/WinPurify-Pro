using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Input;
using Microsoft.Win32;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public partial class MainViewModel
    {
        public ObservableCollection<ExecutionReportRecord> ExecutionReportsHistory { get; } = new();
        public ObservableCollection<ExecutionReportRecord> FilteredExecutionReports { get; } = new();
        public ObservableCollection<ExecutionReportItemEntry> FilteredReportItems { get; } = new();

        private bool _isResultsReporterModalOpen;
        public bool IsResultsReporterModalOpen
        {
            get => _isResultsReporterModalOpen;
            set { if (_isResultsReporterModalOpen != value) { _isResultsReporterModalOpen = value; OnPropertyChanged(); } }
        }

        private ExecutionReportRecord? _selectedExecutionReport;
        public ExecutionReportRecord? SelectedExecutionReport
        {
            get => _selectedExecutionReport;
            set
            {
                if (_selectedExecutionReport != value)
                {
                    _selectedExecutionReport = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasSelectedExecutionReport));
                    OnPropertyChanged(nameof(SelectedReportMarkdownPreview));
                    RefreshFilteredReportItems();
                }
            }
        }

        private string _reporterCategoryFilter = "All";
        public string ReporterCategoryFilter
        {
            get => _reporterCategoryFilter;
            set
            {
                if (_reporterCategoryFilter != value)
                {
                    _reporterCategoryFilter = value;
                    OnPropertyChanged();
                    RefreshFilteredExecutionReports();
                }
            }
        }

        private string _reporterItemFilter = "All";
        public string ReporterItemFilter
        {
            get => _reporterItemFilter;
            set
            {
                if (_reporterItemFilter != value)
                {
                    _reporterItemFilter = value;
                    OnPropertyChanged();
                    RefreshFilteredReportItems();
                }
            }
        }

        private string _reporterItemSearchQuery = string.Empty;
        public string ReporterItemSearchQuery
        {
            get => _reporterItemSearchQuery;
            set
            {
                if (_reporterItemSearchQuery != value)
                {
                    _reporterItemSearchQuery = value;
                    OnPropertyChanged();
                    RefreshFilteredReportItems();
                }
            }
        }

        private string _reporterStatusMessage = string.Empty;
        public string ReporterStatusMessage
        {
            get => _reporterStatusMessage;
            set { if (_reporterStatusMessage != value) { _reporterStatusMessage = value; OnPropertyChanged(); OnPropertyChanged(nameof(HasReporterStatusMessage)); } }
        }

        public bool HasReporterStatusMessage => !string.IsNullOrEmpty(_reporterStatusMessage);
        public bool HasExecutionReports => ExecutionReportsHistory.Count > 0;
        public bool HasSelectedExecutionReport => _selectedExecutionReport != null;
        public int TotalSavedReportsCount => ExecutionReportsHistory.Count;
        public string SelectedReportMarkdownPreview => _selectedExecutionReport == null
            ? "아직 선택된 실행 리포트가 없습니다.\n클린 인수인계·모듈 최적화·고속 유지보수를 실행하거나 [현재 상태 스냅샷 생성]을 누르면 상세 감사 리포트가 자동 생성됩니다."
            : ResultsReporterService.BuildMarkdownReport(_selectedExecutionReport);

        public ICommand? OpenResultsReporterModalCommand { get; private set; }
        public ICommand? CloseResultsReporterModalCommand { get; private set; }
        public ICommand? SelectExecutionReportCommand { get; private set; }
        public ICommand? SetReporterCategoryFilterCommand { get; private set; }
        public ICommand? SetReporterItemFilterCommand { get; private set; }
        public ICommand? CreateCurrentSnapshotReportCommand { get; private set; }
        public ICommand? ExportSelectedReportCommand { get; private set; }
        public ICommand? CopySelectedReportMarkdownCommand { get; private set; }
        public ICommand? DeleteSelectedReportCommand { get; private set; }
        public ICommand? ClearAllReportsHistoryCommand { get; private set; }

        private void InitializeResultsReporter()
        {
            ReloadExecutionReports(selectFirst: true);

            OpenResultsReporterModalCommand = new RelayCommand(_ =>
            {
                ReloadExecutionReports(selectFirst: SelectedExecutionReport == null);
                ReporterStatusMessage = string.Empty;
                IsResultsReporterModalOpen = true;
            });

            CloseResultsReporterModalCommand = new RelayCommand(_ =>
            {
                ReporterStatusMessage = string.Empty;
                IsResultsReporterModalOpen = false;
            });

            SelectExecutionReportCommand = new RelayCommand(param =>
            {
                if (param is ExecutionReportRecord rec)
                {
                    SelectedExecutionReport = rec;
                    ReporterStatusMessage = string.Empty;
                }
            });

            SetReporterCategoryFilterCommand = new RelayCommand(param =>
            {
                ReporterCategoryFilter = param?.ToString() ?? "All";
            });

            SetReporterItemFilterCommand = new RelayCommand(param =>
            {
                ReporterItemFilter = param?.ToString() ?? "All";
            });

            CreateCurrentSnapshotReportCommand = new RelayCommand(_ => CreateCurrentSnapshotReport());

            ExportSelectedReportCommand = new RelayCommand(
                param => ExportSelectedReport(param?.ToString() ?? "html"),
                _ => SelectedExecutionReport != null);

            CopySelectedReportMarkdownCommand = new RelayCommand(
                _ => CopySelectedReportMarkdown(),
                _ => SelectedExecutionReport != null);

            DeleteSelectedReportCommand = new RelayCommand(
                param => DeleteSelectedReport(param as string),
                _ => SelectedExecutionReport != null);

            ClearAllReportsHistoryCommand = new RelayCommand(
                _ => ClearAllReportsHistory(),
                _ => ExecutionReportsHistory.Count > 0);
        }

        public void RecordExecutionReport(ExecutionReportRecord report)
        {
            var updated = ResultsReporterService.AddAndSaveReport(report);
            RunOnUiThread(() =>
            {
                SyncReportsCollection(updated, selectReportId: report.Id);
            });
        }

        private void ReloadExecutionReports(bool selectFirst)
        {
            var loaded = ResultsReporterService.LoadReports();
            SyncReportsCollection(loaded, selectReportId: selectFirst ? loaded.FirstOrDefault()?.Id : SelectedExecutionReport?.Id);
        }

        private void SyncReportsCollection(List<ExecutionReportRecord> items, string? selectReportId = null)
        {
            ExecutionReportsHistory.Clear();
            foreach (var r in items) ExecutionReportsHistory.Add(r);

            OnPropertyChanged(nameof(HasExecutionReports));
            OnPropertyChanged(nameof(TotalSavedReportsCount));
            RefreshFilteredExecutionReports();

            if (!string.IsNullOrEmpty(selectReportId))
            {
                SelectedExecutionReport = ExecutionReportsHistory.FirstOrDefault(r => r.Id == selectReportId)
                    ?? FilteredExecutionReports.FirstOrDefault()
                    ?? ExecutionReportsHistory.FirstOrDefault();
            }
            else if (SelectedExecutionReport != null)
            {
                SelectedExecutionReport = ExecutionReportsHistory.FirstOrDefault(r => r.Id == SelectedExecutionReport.Id)
                    ?? FilteredExecutionReports.FirstOrDefault()
                    ?? ExecutionReportsHistory.FirstOrDefault();
            }
            else
            {
                SelectedExecutionReport = FilteredExecutionReports.FirstOrDefault() ?? ExecutionReportsHistory.FirstOrDefault();
            }

            CommandManager.InvalidateRequerySuggested();
        }

        private void RefreshFilteredExecutionReports()
        {
            FilteredExecutionReports.Clear();
            foreach (var r in ExecutionReportsHistory)
            {
                if (string.Equals(ReporterCategoryFilter, "All", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(r.Category.ToString(), ReporterCategoryFilter, StringComparison.OrdinalIgnoreCase))
                {
                    FilteredExecutionReports.Add(r);
                }
            }

            if (SelectedExecutionReport == null || !FilteredExecutionReports.Any(r => r.Id == SelectedExecutionReport.Id))
            {
                SelectedExecutionReport = FilteredExecutionReports.FirstOrDefault();
            }
        }

        private void RefreshFilteredReportItems()
        {
            FilteredReportItems.Clear();
            if (SelectedExecutionReport == null) return;

            string q = ReporterItemSearchQuery?.Trim().ToLowerInvariant() ?? string.Empty;
            string f = ReporterItemFilter ?? "All";

            foreach (var item in SelectedExecutionReport.Items)
            {
                if (f.Equals("Success", StringComparison.OrdinalIgnoreCase) && !item.IsSuccessStatus) continue;
                if (f.Equals("Attention", StringComparison.OrdinalIgnoreCase) && !item.IsAttentionStatus) continue;
                if (f.Equals("Excluded", StringComparison.OrdinalIgnoreCase) && !item.IsExcludedStatus) continue;

                if (!string.IsNullOrEmpty(q) &&
                    !(item.Title ?? string.Empty).ToLowerInvariant().Contains(q) &&
                    !(item.Category ?? string.Empty).ToLowerInvariant().Contains(q) &&
                    !(item.DetailNote ?? string.Empty).ToLowerInvariant().Contains(q) &&
                    !(item.EngineOrScope ?? string.Empty).ToLowerInvariant().Contains(q))
                {
                    continue;
                }

                FilteredReportItems.Add(item);
            }
        }

        private void CreateCurrentSnapshotReport()
        {
            bool isHandoverMode = IsHandoverWorkspace;
            var entries = new List<ExecutionReportItemEntry>();
            long estimatedBytes = 0;

            if (isHandoverMode)
            {
                foreach (var prof in HandoverProfiles.Where(p => p.IsSelected))
                {
                    estimatedBytes += prof.EstimatedBytes;
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"사용자 프로필: {prof.Username}",
                        Category = "Windows Profile",
                        Status = "스냅샷 점검",
                        EngineOrScope = "Handover Scanner",
                        EstimatedBytes = prof.EstimatedBytes,
                        DetailNote = prof.ProfilePath
                    });
                }
                foreach (var art in HandoverArtifacts.Where(a => a.IsSelected || a.IsExcludedByWhitelist))
                {
                    if (art.IsSelected) estimatedBytes += art.EstimatedBytes;
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = art.Title,
                        Category = art.CategoryLabel,
                        Status = art.IsExcludedByWhitelist ? "보존 예외" : "스냅샷 대상",
                        EngineOrScope = art.DomainCategory.ToString(),
                        EstimatedBytes = art.EstimatedBytes,
                        DetailNote = art.IsExcludedByWhitelist ? art.ExclusionReason : art.TargetPathsSummary
                    });
                }

                string presetLabel = string.IsNullOrWhiteSpace(_activeCustomPresetName)
                    ? HandoverPreset.ToString()
                    : $"Custom:{_activeCustomPresetName}";

                var snapshot = new ExecutionReportRecord
                {
                    GeneratedAt = DateTime.Now,
                    Category = ExecutionReportCategory.Handover,
                    Title = $"사전 점검 스냅샷 ({presetLabel})",
                    MachineName = Environment.MachineName,
                    OperatorUser = Environment.UserName,
                    PolicyOrScope = presetLabel,
                    DurationMs = 0,
                    TotalCount = entries.Count,
                    SuccessCount = entries.Count(e => !e.IsExcludedStatus),
                    WarningOrPendingCount = 0,
                    FailedCount = 0,
                    ExcludedCount = entries.Count(e => e.IsExcludedStatus),
                    PlannedOrEstimatedBytes = estimatedBytes,
                    ReclaimedBytes = 0,
                    RemainingCount = entries.Count(e => !e.IsExcludedStatus),
                    IsSnapshotOnly = true,
                    IsFullyVerified = false,
                    OptionsSummary = ActiveHandoverPolicySummary,
                    SummaryMessage = $"현재 인수인계 선택 대상 {entries.Count(e => !e.IsExcludedStatus)}건 · 보존 예외 {entries.Count(e => e.IsExcludedStatus)}건 · 예상 회수 {DetectedUserProfile.FormatBytes(estimatedBytes)}",
                    Items = entries
                };
                RecordExecutionReport(snapshot);
                ReporterStatusMessage = "인수인계 사전 점검 스냅샷 리포트가 생성되었습니다.";
                AddLog($"[결과 리포터] {snapshot.Title} 생성 완료");
            }
            else
            {
                foreach (var t in AllTasks.Where(t => t.IsSelected))
                {
                    estimatedBytes += t.EstimatedBytes;
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = t.Name,
                        Category = t.Category.ToString(),
                        Status = t.Status == Models.TaskStatus.Completed ? "이전 실행 완료" : "스냅샷 대상",
                        EngineOrScope = t.Risk.ToString(),
                        EstimatedBytes = t.EstimatedBytes,
                        DetailNote = string.IsNullOrWhiteSpace(t.ScanTargetFolder) ? t.Description : t.ScanTargetFolder
                    });
                }

                var snapshot = new ExecutionReportRecord
                {
                    GeneratedAt = DateTime.Now,
                    Category = ExecutionReportCategory.Optimization,
                    Title = $"모듈 선택 현황 스냅샷 ({entries.Count}개)",
                    MachineName = Environment.MachineName,
                    OperatorUser = Environment.UserName,
                    PolicyOrScope = SelectedCategory?.ToString() ?? "전체 모듈",
                    DurationMs = 0,
                    TotalCount = entries.Count,
                    SuccessCount = entries.Count,
                    WarningOrPendingCount = 0,
                    FailedCount = 0,
                    ExcludedCount = 0,
                    PlannedOrEstimatedBytes = estimatedBytes,
                    ReclaimedBytes = 0,
                    RemainingCount = entries.Count,
                    IsSnapshotOnly = true,
                    IsFullyVerified = false,
                    OptionsSummary = $"선택 모듈 {entries.Count}/{AllTasks.Count}개 · 예상 회수 {DetectedUserProfile.FormatBytes(estimatedBytes)}",
                    SummaryMessage = $"현재 선택된 정화 모듈 {entries.Count}개 · 예상 확보 공간 {DetectedUserProfile.FormatBytes(estimatedBytes)}",
                    Items = entries
                };
                RecordExecutionReport(snapshot);
                ReporterStatusMessage = "모듈 현황 스냅샷 리포트가 생성되었습니다.";
                AddLog($"[결과 리포터] {snapshot.Title} 생성 완료");
            }
        }

        private void ExportSelectedReport(string format)
        {
            if (SelectedExecutionReport == null) return;
            string ext = format.ToLowerInvariant() switch
            {
                "csv" => ".csv",
                "json" => ".json",
                "md" => ".md",
                _ => ".html"
            };
            string filter = ext switch
            {
                ".csv" => "CSV 스프레드시트 (*.csv)|*.csv|HTML 감사 리포트 (*.html)|*.html|JSON 감사 데이터 (*.json)|*.json|Markdown 문서 (*.md)|*.md",
                ".json" => "JSON 감사 데이터 (*.json)|*.json|HTML 감사 리포트 (*.html)|*.html|CSV 스프레드시트 (*.csv)|*.csv|Markdown 문서 (*.md)|*.md",
                ".md" => "Markdown 문서 (*.md)|*.md|HTML 감사 리포트 (*.html)|*.html|CSV 스프레드시트 (*.csv)|*.csv|JSON 감사 데이터 (*.json)|*.json",
                _ => "HTML 감사 리포트 (*.html)|*.html|CSV 스프레드시트 (*.csv)|*.csv|JSON 감사 데이터 (*.json)|*.json|Markdown 문서 (*.md)|*.md"
            };

            try
            {
                var dlg = new SaveFileDialog
                {
                    Title = "WinPurify Pro 실행 결과 리포트 저장",
                    FileName = $"WinPurify_Report_{SelectedExecutionReport.Category}_{DateTime.Now:yyyyMMdd_HHmmss}",
                    DefaultExt = ext,
                    Filter = filter
                };

                if (dlg.ShowDialog() == true)
                {
                    string chosenExt = Path.GetExtension(dlg.FileName).ToLowerInvariant();
                    string content = chosenExt switch
                    {
                        ".csv" => ResultsReporterService.BuildCsvReport(SelectedExecutionReport),
                        ".json" => ResultsReporterService.BuildJsonReport(SelectedExecutionReport),
                        ".md" => ResultsReporterService.BuildMarkdownReport(SelectedExecutionReport),
                        _ => ResultsReporterService.BuildHtmlReport(SelectedExecutionReport)
                    };
                    var encoding = chosenExt == ".csv" ? new UTF8Encoding(encoderShouldEmitUTF8Identifier: true) : new UTF8Encoding(false);
                    File.WriteAllText(dlg.FileName, content, encoding);
                    ReporterStatusMessage = $"저장 완료: {Path.GetFileName(dlg.FileName)}";
                    AddLog($"[결과 리포터 저장] {dlg.FileName}");
                }
            }
            catch (Exception ex)
            {
                ReporterStatusMessage = $"저장 오류: {ex.Message}";
                AddLog($"[결과 리포터 오류] 저장 실패: {ex.Message}");
            }
        }

        private void CopySelectedReportMarkdown()
        {
            if (SelectedExecutionReport == null) return;
            try
            {
                string md = ResultsReporterService.BuildMarkdownReport(SelectedExecutionReport);
                Clipboard.SetText(md);
                ReporterStatusMessage = "Markdown 리포트를 클립보드에 복사했습니다.";
                AddLog($"[결과 리포터] '{SelectedExecutionReport.Title}' Markdown 클립보드 복사 완료");
            }
            catch (Exception ex)
            {
                ReporterStatusMessage = $"클립보드 복사 실패: {ex.Message}";
            }
        }

        private void DeleteSelectedReport(string? explicitId)
        {
            string? targetId = !string.IsNullOrWhiteSpace(explicitId) ? explicitId : SelectedExecutionReport?.Id;
            if (string.IsNullOrWhiteSpace(targetId)) return;
            var updated = ResultsReporterService.DeleteReport(targetId);
            SyncReportsCollection(updated);
            ReporterStatusMessage = "선택한 리포트 이력을 삭제했습니다.";
        }

        private void ClearAllReportsHistory()
        {
            ResultsReporterService.ClearAllReports();
            SyncReportsCollection(new List<ExecutionReportRecord>());
            ReporterStatusMessage = "저장된 모든 결과 리포트 이력을 초기화했습니다.";
            AddLog("[결과 리포터] 실행 결과 이력 전체 삭제 완료");
        }
    }
}
