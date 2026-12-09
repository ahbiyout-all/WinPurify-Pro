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
                        OnPropertyChanged(nameof(SelectedCount));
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
            OnPropertyChanged(nameof(SelectedCount));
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
            OnPropertyChanged(nameof(SelectedCount));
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
            OnPropertyChanged(nameof(SelectedCount));
            AddLog($"[프리셋] {maxRisk} 등급 이하 항목 자동 선택 완료 (선택: {SelectedCount}개)");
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
            OnPropertyChanged(nameof(SelectedCount));
            AddLog($"[프로필 적용] 성능/작업실 유지보수 프로필 활성화 (선택: {SelectedCount}개 모듈)");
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
            OnPropertyChanged(nameof(SelectedCount));
            AddLog($"[프로필 적용] Deep Privacy Profile 활성화 (선택: {SelectedCount}개 모듈)");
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
                                              t.Id.Contains("crash-memory") ||
                                              t.Id.Contains("wer-reports") ||
                                              t.Id.Contains("temp") ||
                                              t.Id.Contains("hiberfil") ||
                                              t.Id.Contains("wsearch-edb") ||
                                              t.Id.Contains("prefetch");
                    t.IsSelected = isZeroTraceStorage;
                    continue;
                }

                t.IsSelected = false;
            }
            CalculateTotalReclaimable();
            OnPropertyChanged(nameof(SelectedCount));
            AddLog($"[프로필 적용] Zero-Trace 안티포렌식 초기화 프로필 활성화 ({SelectedCount}개 사용자 흔적/자격증명/세션 모듈 집중 선별)");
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

                    if (res.Success)
                    {
                        task.Status = Models.TaskStatus.Completed;
                        task.StatusMessage = $"{res.UsedMode} ({res.ExecutionTimeMs}ms)";
                        successCount++;
                        reclaimedBytes += task.EstimatedBytes;
                        AddLog($"[성공] {task.Name} -> [{traceTrail}] ({res.ExecutionTimeMs}ms)");
                    }
                    else
                    {
                        task.Status = Models.TaskStatus.Failed;
                        task.LastFailureDiagnosis = res.FailureDiagnosis;
                        task.StatusMessage = string.IsNullOrWhiteSpace(res.FailureDiagnosis)
                            ? "실행 실패"
                            : $"실패: {res.FailureDiagnosis}";
                        AddLog($"[오류] {task.Name} -> [{traceTrail}] | 진단: {res.OutputMessage}");
                    }

                    reportItems.Add(new ExecutionReportItemEntry
                    {
                        Title = task.Name,
                        Category = task.Category.ToString(),
                        Status = res.Success ? "성공" : "실패",
                        EngineOrScope = traceTrail,
                        DurationMs = res.ExecutionTimeMs,
                        EstimatedBytes = task.EstimatedBytes,
                        DetailNote = res.Success
                            ? (string.IsNullOrWhiteSpace(task.ScanTargetFolder) ? "설정/명령 적용 완료" : task.ScanTargetFolder)
                            : (string.IsNullOrWhiteSpace(res.FailureDiagnosis) ? res.OutputMessage : res.FailureDiagnosis)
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
            AddLog($"[Rollback] 스냅샷({shortSafepointId}) 복원 개시...");

            try
            {
                bool success = await LiveSafepointService.RollbackSafepointAsync(LastSafepoint);

                if (success)
                {
                    StatusText = "세이프포인트 복원 성공 (1-Click Undo 완료)";
                    AddLog("[Rollback 완료] 백업된 레지스트리 및 시스템 설정이 원래대로 복원되었습니다.");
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
