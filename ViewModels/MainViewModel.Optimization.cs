using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading.Tasks;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public partial class MainViewModel
    {
        private void LoadTasks()
        {
            var tasks = TaskDataSeeder.GetAllTasks();
            AllTasks.Clear();
            foreach (var t in tasks)
            {
                t.PropertyChanged += (s, e) =>
                {
                    if (e.PropertyName == nameof(OptimizationTask.IsSelected))
                    {
                        if (t.Id == "spc-sync-default-user-profile" && t.IsSelected && !_suppressDefaultProfileWarning)
                        {
                            _suppressDefaultProfileWarning = true;
                            t.IsSelected = false;
                            _suppressDefaultProfileWarning = false;
                            IsDefaultProfileWarningModalOpen = true;
                            return;
                        }
                        NotifyPreflightChanged();
                        CalculateTotalReclaimable();
                    }
                };
                AllTasks.Add(t);
            }
            ApplyFilter();
            OnPropertyChanged(nameof(TotalTasksCount));
            OnPropertyChanged(nameof(AllTasksCount));
            OnPropertyChanged(nameof(PrivacyTasksCount));
            OnPropertyChanged(nameof(BrowserTasksCount));
            OnPropertyChanged(nameof(SecurityTasksCount));
            OnPropertyChanged(nameof(RegistryTasksCount));
            OnPropertyChanged(nameof(UpdateTasksCount));
            OnPropertyChanged(nameof(SystemTasksCount));
            OnPropertyChanged(nameof(StorageTasksCount));
            OnPropertyChanged(nameof(SpecialTasksCount));
            OnPropertyChanged(nameof(SpecialSubCategoryCountAll));
            OnPropertyChanged(nameof(SpecialSubCategoryCountAccount));
            OnPropertyChanged(nameof(SpecialSubCategoryCountFactoryReset));
            OnPropertyChanged(nameof(SpecialSubCategoryCountProfile));
            OnPropertyChanged(nameof(HasDefaultProfileBackup));
            AddLog($"[엔진 초기화] v{AppEnvironment.AppVersion} 동적 JSON 카탈로그 엔진 가동 - {AllTasks.Count}개 모듈 로드 완료.");
            AddLog($"[인스턴스 식별] 고유 프로세스 ID: {ProcessInstanceId} (다중 인스턴스 및 Central Commander 동시 실행 전면 허용)");
        }

        public bool AddCustomStudioModule(string name, string category, string targetFolder, string fastCliCommand, string powerShellCommand, RiskLevel risk = RiskLevel.Safe, int timeoutSeconds = 30, bool requiresAdmin = false)
        {
            if (string.IsNullOrWhiteSpace(name)) return false;

            var dto = new ModuleManifestDto
            {
                Id = $"custom-{Guid.NewGuid():N}".Substring(0, 15),
                Name = name.Trim(),
                Description = $"사용자 정의 작업실 모듈 ({(string.IsNullOrWhiteSpace(targetFolder) ? "직접 명령" : targetFolder)})",
                Category = category,
                Risk = risk.ToString(),
                ScanTargetFolder = targetFolder.Trim(),
                FastCliCommand = fastCliCommand.Trim(),
                PowerShellCommand = powerShellCommand.Trim(),
                NativeActionType = 0,
                IsSelected = true,
                TimeoutSeconds = Math.Clamp(timeoutSeconds, 10, 300),
                RequiresAdmin = requiresAdmin
            };

            if (!CustomModuleService.SaveCustomModule(dto)) return false;
            LoadTasks();
            AddLog($"[커스텀 모듈 추가] '{dto.Name}' 작업실 모듈이 custom-modules.json에 등록되었습니다.");
            return true;
        }

        public bool RemoveCustomStudioModule(string moduleId)
        {
            if (!CustomModuleService.RemoveCustomModule(moduleId)) return false;
            LoadTasks();
            AddLog($"[커스텀 모듈 삭제] 모듈({moduleId})이 목록에서 제거되었습니다.");
            return true;
        }

        public void ApplyFilter()
        {
            FilteredTasks.Clear();
            var query = AllTasks.AsEnumerable();

            if (SelectedCategory.HasValue)
            {
                query = query.Where(t => t.Category == SelectedCategory.Value);

                if (SelectedCategory.Value == TaskCategory.Special &&
                    !string.IsNullOrEmpty(SelectedSpecialSubCategory) &&
                    !string.Equals(SelectedSpecialSubCategory, "All", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(t => string.Equals(t.SubCategory, SelectedSpecialSubCategory, StringComparison.OrdinalIgnoreCase));
                }
            }

            if (!string.IsNullOrWhiteSpace(SearchQuery))
            {
                string lower = SearchQuery.ToLower();
                query = query.Where(t => t.Name.ToLower().Contains(lower) || t.Description.ToLower().Contains(lower) || t.Id.ToLower().Contains(lower));
            }

            int seq = 1;
            foreach (var item in query)
            {
                item.SequenceNumber = seq++;
                FilteredTasks.Add(item);
            }
            NotifyPreflightChanged();
        }

        private void SetSelection(bool select)
        {
            foreach (var t in FilteredTasks)
            {
                if (select && t.Category == TaskCategory.Special && SelectedCategory != TaskCategory.Special)
                {
                    continue;
                }
                t.IsSelected = select;
            }
            CalculateTotalReclaimable();
            NotifyPreflightChanged();
        }

        private void ApplyPreset(RiskLevel maxRisk)
        {
            foreach (var t in AllTasks)
            {
                if (t.Category == TaskCategory.Special)
                {
                    t.IsSelected = false;
                    continue;
                }
                t.IsSelected = (t.Risk <= maxRisk);
            }
            CalculateTotalReclaimable();
            NotifyPreflightChanged();
            AddLog($"[프리셋] {maxRisk} 등급 이하 항목 자동 선택 완료 (선택: {SelectedCount}개 | {PreflightSummaryText})");
        }

        private void ApplyPerformanceProfile()
        {
            foreach (var t in AllTasks)
            {
                if (t.Category == TaskCategory.Special)
                {
                    t.IsSelected = false;
                    continue;
                }
                t.IsSelected = (t.Category == TaskCategory.System || t.Category == TaskCategory.Storage || t.Category == TaskCategory.Update) && (t.Risk <= RiskLevel.Deep);
            }
            CalculateTotalReclaimable();
            NotifyPreflightChanged();
            AddLog($"[프로필 적용] 성능/작업실 유지보수 프로필 활성화 (선택: {SelectedCount}개 모듈 | {PreflightSummaryText})");
        }

        private void ApplyPrivacyProfile()
        {
            foreach (var t in AllTasks)
            {
                if (t.Category == TaskCategory.Special)
                {
                    t.IsSelected = false;
                    continue;
                }
                t.IsSelected = (t.Category == TaskCategory.Privacy || t.Category == TaskCategory.Browser || t.Category == TaskCategory.Security);
            }
            CalculateTotalReclaimable();
            NotifyPreflightChanged();
            AddLog($"[프로필 적용] Deep Privacy Profile 활성화 (선택: {SelectedCount}개 모듈 | {PreflightSummaryText})");
        }

        private void ApplyZeroTraceProfile()
        {
            foreach (var t in AllTasks)
            {
                if (t.Category == TaskCategory.Special)
                {
                    t.IsSelected = false;
                    continue;
                }

                if (t.Category == TaskCategory.Privacy || t.Category == TaskCategory.Browser || t.Category == TaskCategory.Security)
                {
                    t.IsSelected = true;
                    continue;
                }

                if (t.Category == TaskCategory.Storage)
                {
                    bool isZeroTraceStorage = t.Id.Contains("recycle-bin") ||
                                              t.Id.Contains("wer-crash") ||
                                              t.Id.Contains("temp") ||
                                              t.Id.Contains("hiberfil");
                    t.IsSelected = isZeroTraceStorage;
                    continue;
                }

                t.IsSelected = false;
            }
            CalculateTotalReclaimable();
            NotifyPreflightChanged();
            AddLog($"[프로필 적용] Zero-Trace 안티포렌식 초기화 프로필 활성화 ({SelectedCount}개 모듈 | {PreflightSummaryText})");
        }

        public async Task ScanAllAsync()
        {
            if (IsBusy) return;
            IsBusy = true;
            ProgressValue = 0;
            TotalProgressMax = AllTasks.Count;
            StatusText = "초고속 I/O 용량 분석 중 (Robocopy / Win32 API)...";
            AddLog($"[스캔 시작] {AllTasks.Count}개 모듈 대상 Robocopy 초고속 가상 탐색 개시");

            long totalBytes = 0;
            int scanned = 0;

            try
            {
                await Task.Run(async () =>
                {
                    foreach (var task in AllTasks)
                    {
                        task.Status = Models.TaskStatus.Scanning;
                        if (!string.IsNullOrWhiteSpace(task.ScanTargetFolder))
                        {
                            long size = await RobocopyScannerService.GetFolderSizeFastAsync(task.ScanTargetFolder);
                            task.EstimatedBytes = size;
                            if (task.IsSelected) totalBytes += size;
                        }
                        task.Status = Models.TaskStatus.Scanned;
                        scanned++;

                        RunOnUiThread(() =>
                        {
                            ProgressValue = scanned;
                            TotalReclaimableBytes = totalBytes;
                        }, asyncDispatch: true);
                    }
                });

                StatusText = $"스캔 완료 - 확보 가능 공간: {FormattedTotalSize}";
                AddLog($"[스캔 완료] 총 {AllTasks.Count}개 모듈 분석 완료. 예상 절감 용량: {FormattedTotalSize}");
                SystemTrayService.Instance.ShowTrayNotification("🔍 전체 스캔 완료", $"총 {AllTasks.Count}개 모듈 분석 완료. 예상 절감 용량: {FormattedTotalSize}", TrayNotificationType.Info);
                SystemTrayService.Instance.UpdateTooltip($"WinPurify Pro v{AppVersion}\n스캔 완료 (확보 가능: {FormattedTotalSize})\n상태: 준비 완료");
            }
            catch (Exception ex)
            {
                StatusText = "스캔 중 오류 발생";
                AddLog($"[스캔 오류] {ex.Message}");
                SystemTrayService.Instance.ShowTrayNotification("⚠️ 스캔 오류", $"모듈 탐색 중 오류가 발생했습니다: {ex.Message}", TrayNotificationType.Warning);
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public void OpenRiskConfirmationModal(
            string title,
            string subtitle,
            string severityText,
            bool isCritical,
            string targetsSummary,
            IEnumerable<string> impactBullets,
            string safepointNotice,
            string ackText,
            string confirmButtonText,
            Func<Task> onConfirmed)
        {
            RiskConfirmTitle = title;
            RiskConfirmSubtitle = subtitle;
            RiskConfirmSeverityText = severityText;
            RiskConfirmHeaderBrush = isCritical ? "#450A0A" : "#451A03";
            RiskConfirmBorderBrush = isCritical ? "#F43F5E" : "#F59E0B";
            RiskConfirmTargetsSummary = targetsSummary;
            RiskConfirmSafepointNotice = safepointNotice;
            RiskConfirmAckRequiredText = ackText;
            RiskConfirmConfirmButtonText = confirmButtonText;

            RiskConfirmImpactBullets.Clear();
            foreach (var line in impactBullets)
            {
                if (!string.IsNullOrWhiteSpace(line))
                {
                    RiskConfirmImpactBullets.Add(line);
                }
            }

            IsRiskConfirmAcknowledged = false;
            _pendingRiskAction = onConfirmed;
            IsRiskConfirmModalOpen = true;
            try { System.Media.SystemSounds.Exclamation.Play(); } catch { }
        }

        public void CancelRiskConfirmationModal()
        {
            _pendingRiskAction = null;
            IsRiskConfirmAcknowledged = false;
            IsRiskConfirmModalOpen = false;
            AddLog("[안전 가드] 사용자가 고위험 작업 실행을 취소했습니다.");
        }

        public async Task ExecuteConfirmedRiskActionAsync()
        {
            if (!IsRiskConfirmAcknowledged || _pendingRiskAction == null) return;
            var action = _pendingRiskAction;
            _pendingRiskAction = null;
            IsRiskConfirmAcknowledged = false;
            IsRiskConfirmModalOpen = false;
            await action();
        }

        public async Task RequestOptimizeWithWarningAsync()
        {
            if (IsBusy) return;
            var targets = AllTasks.Where(t => t.IsSelected).ToList();
            if (!targets.Any()) return;

            var criticalTargets = targets
                .Where(t => t.Risk == RiskLevel.Risky || t.Category == TaskCategory.Special)
                .ToList();
            var deepTargets = targets
                .Where(t => t.Risk == RiskLevel.Deep && t.Category != TaskCategory.Special)
                .ToList();

            if (criticalTargets.Count == 0 && deepTargets.Count == 0)
            {
                await OptimizeSelectedAsync();
                return;
            }

            bool isCritical = criticalTargets.Count > 0;
            var bullets = new List<string>();
            foreach (var t in criticalTargets.Take(8))
            {
                string tag = t.Category == TaskCategory.Special ? "특수/고위험" : "위험(Risky)";
                bullets.Add($"🚨 [{tag}] {t.Name} — {t.Description}");
            }
            if (criticalTargets.Count > 8)
            {
                bullets.Add($"🚨 ... 외 고위험/특수 모듈 {criticalTargets.Count - 8}개 추가 선택됨");
            }
            foreach (var t in deepTargets.Take(isCritical ? 3 : 6))
            {
                bullets.Add($"⚠️ [심층(Deep)] {t.Name} — {t.Description}");
            }
            if (deepTargets.Count > (isCritical ? 3 : 6))
            {
                bullets.Add($"⚠️ ... 외 심층(Deep) 모듈 {deepTargets.Count - (isCritical ? 3 : 6)}개 추가 선택됨");
            }

            string severityText = isCritical
                ? $"CRITICAL · 고위험/특수 모듈 {criticalTargets.Count}개 포함"
                : $"HIGH WARNING · 심층(Deep) 정화 모듈 {deepTargets.Count}개 포함";

            string summary = $"전체 선택 {targets.Count}개 모듈 (고위험/특수 {criticalTargets.Count}개 · 심층 {deepTargets.Count}개 · 예상 회수 {FormattedTotalSize})";
            string safepointNote = isCritical
                ? "🛡️ 실행 직전 Live Safepoint 레지스트리 스냅샷이 생성되지만, 삭제된 파일·브라우저 User Data·자격증명·치환된 시스템 파일은 레지스트리 롤백으로 복구되지 않습니다."
                : "🛡️ 실행 직전 Live Safepoint 레지스트리 스냅샷이 자동 생성됩니다. 단, 캐시/임시파일/로그 삭제분은 휴지통을 거치지 않고 영구 제거됩니다.";

            OpenRiskConfirmationModal(
                title: isCritical ? "고위험 · 특수 모듈 정화 실행 경고" : "심층(Deep) 정화 모듈 실행 확인",
                subtitle: isCritical
                    ? "선택된 항목에 영구 데이터 파기 또는 OS 템플릿을 변경하는 고위험·특수 모듈이 포함되어 있습니다."
                    : "선택된 심층(Deep) 모듈이 시스템 캐시, 인증 토큰 또는 고급 Windows 설정을 변경합니다.",
                severityText: severityText,
                isCritical: isCritical,
                targetsSummary: summary,
                impactBullets: bullets,
                safepointNotice: safepointNote,
                ackText: "포함된 고위험/심층 모듈 목록과 영구 삭제·시스템 변경 영향을 확인했습니다.",
                confirmButtonText: $"확인 후 {targets.Count}개 모듈 실행",
                onConfirmed: async () => await OptimizeSelectedAsync());
        }

        public async Task OptimizeSelectedAsync()
        {
            if (IsBusy) return;
            var targets = AllTasks.Where(t => t.IsSelected).ToList();
            if (!targets.Any()) return;

            IsBusy = true;
            ProgressValue = 0;
            TotalProgressMax = targets.Count;
            StatusText = "하이브리드 다중화 엔진 최적화 진행 중...";

            var optSw = Stopwatch.StartNew();
            long plannedBytes = targets.Sum(t => t.EstimatedBytes);
            long reclaimedBytes = 0;
            var reportItems = new List<ExecutionReportItemEntry>();

            try
            {
                SystemTrayService.Instance.ResetProgressMilestone();
                SystemTrayService.Instance.ShowTrayNotification("🚀 시스템 최적화 시작", $"{targets.Count}개 모듈의 초고속 정화 작업을 시작합니다.", TrayNotificationType.Info);

                AddLog("[Safepoint] 최적화 전 레지스트리 백업 및 무결성 복원 지점 생성 중...");
                LastSafepoint = await LiveSafepointService.CreateSafepointAsync(targets, TotalReclaimableBytes);
                AddLog($"[Safepoint 완료] 복원 스냅샷 저장됨 ({LastSafepoint.BackupRegFiles.Count}개 레지스트리 키 백업 완료)");

                int completed = 0;
                int successCount = 0;

                foreach (var task in targets)
                {
                    task.Status = Models.TaskStatus.Optimizing;
                    task.LastFailureDiagnosis = string.Empty;
                    var res = await MultiEngineDispatcher.ExecuteTaskAsync(task);

                    string traceTrail = res.Traces.Count > 0
                        ? string.Join(" → ", res.Traces.Select(tr => $"{tr.EngineName}({(tr.Succeeded ? "OK" : $"E:{tr.ExitCode}")},{tr.DurationMs}ms)"))
                        : res.UsedMode.ToString();
                    string isolationBadge = res.WorkerPid > 0
                        ? $"{res.IsolationMode}, PID={res.WorkerPid}"
                        : res.IsolationMode;

                    foreach (var block in res.SafetyBlocks)
                    {
                        AddLog($"  [안전 차단] {task.Name}: {block}");
                    }

                    foreach (var step in res.StepLogs)
                    {
                        AddLog($"  [단계:{step.Step}] ({step.Status}, {step.DurationMs}ms) {step.Detail}");
                    }

                    if (res.Success)
                    {
                        task.Status = Models.TaskStatus.Completed;
                        task.StatusMessage = $"{res.UsedMode} · {res.IsolationMode} ({res.ExecutionTimeMs}ms)";
                        successCount++;
                        reclaimedBytes += task.EstimatedBytes;
                        AddLog($"[성공] {task.Name} -> [{traceTrail}] | 격리: {isolationBadge} ({res.ExecutionTimeMs}ms)");
                    }
                    else
                    {
                        task.Status = res.SafetyBlocks.Count > 0 ? Models.TaskStatus.Skipped : Models.TaskStatus.Failed;
                        task.LastFailureDiagnosis = res.FailureDiagnosis;
                        task.StatusMessage = string.IsNullOrWhiteSpace(res.FailureDiagnosis)
                            ? "실행 실패"
                            : $"{(res.SafetyBlocks.Count > 0 ? "차단" : "실패")}: {res.FailureDiagnosis}";
                        AddLog($"[{(res.SafetyBlocks.Count > 0 ? "안전차단" : "오류")}] {task.Name} -> [{traceTrail}] | 격리: {isolationBadge} | 진단: {res.OutputMessage}");
                    }

                    string detailNote = res.Success
                        ? $"{(string.IsNullOrWhiteSpace(task.ScanTargetFolder) ? "설정/명령 적용 완료" : task.ScanTargetFolder)} | 격리: {isolationBadge}"
                        : $"{(string.IsNullOrWhiteSpace(res.FailureDiagnosis) ? res.OutputMessage : res.FailureDiagnosis)} | 격리: {isolationBadge}{(res.SafetyBlocks.Count > 0 ? $" | 안전차단: {res.SafetyBlocks.Count}건" : "")}";

                    reportItems.Add(new ExecutionReportItemEntry
                    {
                        Title = task.Name,
                        Category = task.Category.ToString(),
                        Status = res.Success ? "성공" : (res.SafetyBlocks.Count > 0 ? "안전차단" : "실패"),
                        EngineOrScope = $"{traceTrail} [{res.IsolationMode}]",
                        DurationMs = res.ExecutionTimeMs,
                        EstimatedBytes = task.EstimatedBytes,
                        DetailNote = detailNote
                    });

                    completed++;
                    ProgressValue = completed;
                    SystemTrayService.Instance.UpdateProgress(completed, targets.Count, task.Name);
                }

                optSw.Stop();
                string scopeDesc = SelectedCategory.HasValue ? SelectedCategory.Value.ToString() : "선택 모듈 일괄 정화";
                RecordExecutionReport(ResultsReporterService.CreateFromOptimizationRun(
                    reportItems,
                    plannedBytes,
                    reclaimedBytes,
                    optSw.ElapsedMilliseconds,
                    LastSafepoint?.Id,
                    scopeDesc));

                OnPropertyChanged(nameof(HasDefaultProfileBackup));
                StatusText = $"최적화 완료 ({successCount}/{targets.Count} 모듈 성공)";
                AddLog($"[작업 완료] {successCount}개 모듈 최적화 성공. (실패/건너뜀: {targets.Count - successCount}개)");
                SystemTrayService.Instance.ShowTrayNotification("✨ 최적화 완료", $"총 {successCount}/{targets.Count}개 모듈 최적화 성공! 리소스가 회수되었습니다.", TrayNotificationType.Success);
                SystemTrayService.Instance.UpdateTooltip($"WinPurify Pro v{AppVersion}\n최적화 완료 ({successCount}/{targets.Count} 성공)\n상태: 준비 완료");
            }
            catch (Exception ex)
            {
                StatusText = "최적화 실행 중 예기치 않은 오류 발생";
                AddLog($"[최적화 치명 오류] {ex.Message}");
                SystemTrayService.Instance.ShowTrayNotification("⚠️ 최적화 오류", $"일부 최적화 작업 중 오류가 발생했습니다: {ex.Message}", TrayNotificationType.Warning);
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public async Task RollbackSafepointAsync()
        {
            if (LastSafepoint == null || IsBusy) return;
            IsBusy = true;
            StatusText = "세이프포인트 복원(Undo Rollback) 실행 중...";
            string shortSafepointId = LastSafepoint.Id.Length > 8 ? LastSafepoint.Id.Substring(0, 8) : LastSafepoint.Id;
            int regCount = LastSafepoint.BackupRegFiles.Count;
            AddLog($"[Rollback] 스냅샷({shortSafepointId}, .reg {regCount}건) 복원 개시... (삭제된 파일·세션은 복구 제외)");

            try
            {
                if (regCount == 0)
                {
                    StatusText = "복원할 레지스트리(.reg) 백업 없음 (파일/캐시 정리는 복원 불가)";
                    AddLog($"[Rollback 안내] 스냅샷({shortSafepointId})에는 복원 가능한 레지스트리(.reg) 백업이 없습니다. (일반 파일·캐시 정리는 복구 대상 제외)");
                    SystemTrayService.Instance.ShowTrayNotification("ℹ️ 복원 대상 없음", "선택된 스냅샷에 레지스트리(.reg) 백업 항목이 없습니다.", TrayNotificationType.Info);
                    return;
                }

                bool success = await LiveSafepointService.RollbackSafepointAsync(LastSafepoint);

                if (success)
                {
                    StatusText = $"세이프포인트 복원 성공 (레지스트리 {regCount}건 Undo 완료)";
                    AddLog($"[Rollback 완료] 백업된 레지스트리({regCount}건) 및 시스템 설정이 원래대로 복원되었습니다.");
                    SystemTrayService.Instance.ShowTrayNotification("↩️ 세이프포인트 복원 성공", "레지스트리 및 시스템 설정이 복원되었습니다.", TrayNotificationType.Success);
                }
                else
                {
                    StatusText = "세이프포인트 복원 중 일부 경고 발생";
                    AddLog("[Rollback 경고] 일부 레지스트리 항목 복원 중 권한 확인이 필요합니다.");
                    SystemTrayService.Instance.ShowTrayNotification("⚠️ 세이프포인트 복원 경고", "일부 레지스트리 복원 중 관리자 권한 확인이 필요합니다.", TrayNotificationType.Warning);
                }
            }
            catch (Exception ex)
            {
                StatusText = "세이프포인트 복원 오류";
                AddLog($"[Rollback 오류] {ex.Message}");
                SystemTrayService.Instance.ShowTrayNotification("⚠️ 복원 오류", $"세이프포인트 복원 중 오류가 발생했습니다: {ex.Message}", TrayNotificationType.Warning);
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public async Task RunQuickMaintenanceAsync()
        {
            if (IsBusy) return;
            IsBusy = true;
            StatusText = "고속 유지보수 실행 중 (임시 파일 · DNS 캐시 · 휴지통)...";
            AddLog("[고속 유지보수] Temp 임시 파일, DNS 리졸버 캐시 및 휴지통 일괄 정리 개시");

            var qmSw = Stopwatch.StartNew();
            try
            {
                var (tempRes, dnsRes, binRes) = await Task.Run(() =>
                {
                    int r3 = NativeEngineService.TryExecuteQuickMaintenance(3); // Temp
                    int r2 = NativeEngineService.TryExecuteQuickMaintenance(2); // DNS
                    int r1 = NativeEngineService.TryExecuteQuickMaintenance(1); // Recycle Bin
                    return (r3, r2, r1);
                });
                qmSw.Stop();

                RecordExecutionReport(ResultsReporterService.CreateFromQuickMaintenance(tempRes, dnsRes, binRes, qmSw.ElapsedMilliseconds));

                StatusText = "고속 유지보수 완료 (임시 파일 · DNS · 휴지통)";
                AddLog($"[고속 유지보수 완료] Temp: {(tempRes > 0 ? "정리됨" : "스킵")} | DNS 플러시: {(dnsRes > 0 ? "완료" : "스킵")} | 휴지통 비우기: {(binRes > 0 ? "완료" : "스킵")}");
                SystemTrayService.Instance.ShowTrayNotification(
                    "🧹 고속 유지보수 완료",
                    "임시 파일, DNS 캐시 및 휴지통이 안전하게 정리되었습니다.",
                    TrayNotificationType.Success);
            }
            catch (Exception ex)
            {
                StatusText = "고속 유지보수 중 오류 발생";
                AddLog($"[고속 유지보수 오류] {ex.Message}");
                SystemTrayService.Instance.ShowTrayNotification(
                    "⚠️ 고속 유지보수 경고",
                    $"유지보수 작업 중 오류가 발생했습니다: {ex.Message}",
                    TrayNotificationType.Warning);
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        private void CalculateTotalReclaimable()
        {
            TotalReclaimableBytes = AllTasks.Where(t => t.IsSelected).Sum(t => t.EstimatedBytes);
        }
    }
}
