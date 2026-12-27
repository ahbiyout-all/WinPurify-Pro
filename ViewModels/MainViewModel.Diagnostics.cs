using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Threading;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public partial class MainViewModel
    {
        private async void CheckScheduleStatus()
        {
            try
            {
                IsScheduled = await AutoSchedulerService.IsTaskScheduledAsync();
            }
            catch
            {
                IsScheduled = false;
            }
        }

        private DispatcherTimer? _remoteActionCloseTimer;

        private DispatcherTimer EnsureRemoteActionCloseTimer()
        {
            if (_remoteActionCloseTimer == null)
            {
                _remoteActionCloseTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
                _remoteActionCloseTimer.Tick += (s, args) =>
                {
                    RemoteActionAutoCloseSeconds--;
                    if (RemoteActionAutoCloseSeconds <= 0)
                    {
                        _remoteActionCloseTimer?.Stop();
                        IsRemoteActionModalOpen = false;
                    }
                };
            }
            return _remoteActionCloseTimer;
        }

        private void OnRemoteCommandExecuting(object? sender, RemoteCommandActionEventArgs e)
        {
            RunOnUiThread(() =>
            {
                _remoteActionCloseTimer?.Stop();

                try { System.Media.SystemSounds.Exclamation.Play(); } catch { }

                RemoteActionTitle = "🚨 중앙 관제(Commander) 원격 명령 동작 중";
                RemoteActionCommandName = e.CommandTitle;
                RemoteActionSourceIp = $"발신지 관제 콘솔: {e.ClientIp}";
                RemoteActionStatus = "원격 최적화 엔진 동작 중...";
                RemoteActionDetails = $"명령 타입: {e.CommandType} | 수신 시각: {e.Timestamp:HH:mm:ss}";
                IsRemoteActionActive = true;
                RemoteActionAutoCloseSeconds = 5;
                IsRemoteActionModalOpen = true;

                AddLog($"[원격 관제 수신] 중앙 콘솔({e.ClientIp})로부터 '{e.CommandTitle}' 명령을 수신하여 실행합니다.");
            });
        }

        private void OnRemoteCommandCompleted(object? sender, RemoteCommandActionEventArgs e)
        {
            RunOnUiThread(() =>
            {
                try { System.Media.SystemSounds.Asterisk.Play(); } catch { }

                RemoteActionTitle = e.Status == "Success"
                    ? "✅ 중앙 관제(Commander) 원격 명령 처리 완료"
                    : "⚠️ 중앙 관제(Commander) 원격 명령 오류";
                RemoteActionStatus = e.Status == "Success" ? "정상 완료" : "실패";
                RemoteActionDetails = $"{e.ResultMessage} (소요시간: {e.ElapsedMs}ms)";
                IsRemoteActionActive = false;

                RemoteExecutionHistory.Insert(0, new RemoteExecutionRecord
                {
                    CommanderIp = e.ClientIp,
                    CommandType = e.CommandType,
                    CommandTitle = e.CommandTitle,
                    Details = e.ResultMessage,
                    ExecutionTimeMs = e.ElapsedMs,
                    IsSuccess = e.Status == "Success",
                    Timestamp = e.Timestamp
                });
                if (RemoteExecutionHistory.Count > 100) RemoteExecutionHistory.RemoveAt(RemoteExecutionHistory.Count - 1);

                if (e.CommandType.Contains("Account", StringComparison.OrdinalIgnoreCase) ||
                    e.CommandType.Contains("ZeroTrace", StringComparison.OrdinalIgnoreCase) ||
                    e.CommandType.Contains("Purge", StringComparison.OrdinalIgnoreCase) ||
                    e.CommandType.Contains("Maintenance", StringComparison.OrdinalIgnoreCase))
                {
                    HasCommanderConfirmation = true;
                    LastCommanderConfirmationTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss");
                    LatestCommanderConfirmationStatus = e.Status == "Success"
                        ? $"✅ [Commander 원격 확인 완료] {e.ClientIp} -> {e.CommandTitle} ({e.ElapsedMs}ms)"
                        : $"⚠️ [Commander 원격 실패] {e.ClientIp} -> {e.CommandTitle} ({e.ResultMessage})";

                    CommanderZeroTraceLogs.Insert(0, new RemoteExecutionRecord
                    {
                        CommanderIp = e.ClientIp,
                        CommandType = e.CommandType,
                        CommandTitle = e.CommandTitle,
                        Details = $"[원격 확인 영수증] {e.ResultMessage}",
                        ExecutionTimeMs = e.ElapsedMs,
                        IsSuccess = e.Status == "Success",
                        Timestamp = DateTime.Now
                    });
                    if (CommanderZeroTraceLogs.Count > 30) CommanderZeroTraceLogs.RemoveAt(CommanderZeroTraceLogs.Count - 1);
                }

                AddLog($"[원격 관제 완료] '{e.CommandTitle}' 처리 완료 - {e.ResultMessage} ({e.ElapsedMs}ms)");

                RemoteActionAutoCloseSeconds = 5;
                var closeTimer = EnsureRemoteActionCloseTimer();
                closeTimer.Stop();
                closeTimer.Start();
            });
        }

        private (bool IsScheduled, string TriggerType, int IntervalHours, int StartupDelayMinutes, int DayOfWeek, int Hour, int Minute, string Profile, string ModuleScope, bool AutoTrimRam, bool CreateSafepoint)? _scheduleSnapshot;
        private bool _scheduleSnapshotPendingRefresh;

        public void OpenScheduleModal()
        {
            _scheduleSnapshot = (
                IsScheduled,
                ScheduleTriggerType,
                ScheduleIntervalHours,
                ScheduleStartupDelayMinutes,
                ScheduleDayOfWeek,
                ScheduleHour,
                ScheduleMinute,
                ScheduleProfile,
                ScheduleModuleScope,
                ScheduleAutoTrimRam,
                ScheduleCreateSafepoint
            );
            _scheduleSnapshotPendingRefresh = true;
            IsScheduleModalOpen = true;
            _ = RefreshScheduleStatusAsync();
        }

        public void CancelScheduleModal()
        {
            _scheduleSnapshotPendingRefresh = false;
            if (_scheduleSnapshot.HasValue)
            {
                var s = _scheduleSnapshot.Value;
                IsScheduled = s.IsScheduled;
                ScheduleTriggerType = s.TriggerType;
                ScheduleIntervalHours = s.IntervalHours;
                ScheduleStartupDelayMinutes = s.StartupDelayMinutes;
                ScheduleDayOfWeek = s.DayOfWeek;
                ScheduleHour = s.Hour;
                ScheduleMinute = s.Minute;
                ScheduleProfile = s.Profile;
                ScheduleModuleScope = s.ModuleScope;
                ScheduleAutoTrimRam = s.AutoTrimRam;
                ScheduleCreateSafepoint = s.CreateSafepoint;
                _scheduleSnapshot = null;
            }
            IsScheduleModalOpen = false;
        }

        public void ResetScheduleDefaults()
        {
            IsScheduled = false;
            ScheduleTriggerType = "WEEKLY";
            ScheduleDayOfWeek = 0;
            ScheduleHour = 3;
            ScheduleMinute = 0;
            ScheduleIntervalHours = 4;
            ScheduleStartupDelayMinutes = 1;
            ScheduleProfile = "safe";
            ScheduleModuleScope = "profile";
            ScheduleAutoTrimRam = false;
            ScheduleCreateSafepoint = true;
            AddLog("[Task Scheduler] 스케줄 설정을 기본값으로 복원했습니다.");
        }

        private void CaptureTraySettingsSnapshot()
        {
            _traySettingsSnapshot = (
                MinimizeToTray,
                CloseToTray,
                TrayNotificationsEnabled,
                TrayMilestoneNotifications,
                TrayLiveProgressTooltip,
                IsDetailTooltipEnabled
            );
        }

        public void CancelTraySettingsModal()
        {
            if (_traySettingsSnapshot.HasValue)
            {
                var t = _traySettingsSnapshot.Value;
                MinimizeToTray = t.MinimizeToTray;
                CloseToTray = t.CloseToTray;
                TrayNotificationsEnabled = t.NotificationsEnabled;
                TrayMilestoneNotifications = t.MilestoneNotificationsEnabled;
                TrayLiveProgressTooltip = t.LiveTooltipProgressEnabled;
                IsDetailTooltipEnabled = t.IsDetailTooltipEnabled;
                _traySettingsSnapshot = null;
            }
            IsTraySettingsModalOpen = false;
        }

        public void ResetTrayDefaults()
        {
            MinimizeToTray = true;
            CloseToTray = true;
            TrayLiveProgressTooltip = true;
            TrayNotificationsEnabled = true;
            TrayMilestoneNotifications = true;
            IsDetailTooltipEnabled = false;
            AddLog("[트레이 설정] 트레이 및 알림 설정을 기본값으로 복원했습니다.");
        }

        public async Task RefreshScheduleStatusAsync()
        {
            try
            {
                var details = await AutoSchedulerService.GetTaskStatusDetailsAsync();
                IsScheduled = details.Exists;
                NextRunTimeFormatted = details.NextRunTime;
                LastRunTimeFormatted = details.LastRunTime;
                LastRunStatus = details.Status;
                if (_scheduleSnapshotPendingRefresh && _scheduleSnapshot.HasValue)
                {
                    _scheduleSnapshot = _scheduleSnapshot.Value with { IsScheduled = details.Exists };
                    _scheduleSnapshotPendingRefresh = false;
                }
            }
            catch
            {
                _scheduleSnapshotPendingRefresh = false;
            }
        }

        public async Task SaveScheduleSettingsAsync()
        {
            if (IsBusy) return;
            IsBusy = true;

            try
            {
                if (!IsScheduled)
                {
                    await AutoSchedulerService.UnregisterScheduledTaskAsync();
                    _scheduleSnapshot = null;
                    _scheduleSnapshotPendingRefresh = false;
                    IsScheduleModalOpen = false;
                    StatusText = "자동 정화 스케줄이 비활성화되었습니다.";
                    AddLog("[Task Scheduler] 자동 정화 스케줄 비활성화 완료");
                    return;
                }

                string customIds = "";
                if (IsCustomModuleScope)
                {
                    var selectedModules = AllTasks.Where(t => t.IsSelected).Select(t => t.Id).ToList();
                    if (selectedModules.Count == 0)
                    {
                        StatusText = "사용자 정의 스케줄을 저장하려면 최소 1개 이상의 모듈을 선택해 주세요.";
                        AddLog("[Task Scheduler 경고] 선택된 모듈이 없어 스케줄 등록을 중단했습니다.");
                        return;
                    }
                    customIds = string.Join(",", selectedModules);
                }

                var config = new ScheduleConfig
                {
                    IsEnabled = true,
                    TriggerType = ScheduleTriggerType,
                    IntervalHours = ScheduleIntervalHours,
                    StartupDelayMinutes = ScheduleStartupDelayMinutes,
                    DayOfWeek = ScheduleDayOfWeek,
                    Hour = ScheduleHour,
                    Minute = ScheduleMinute,
                    Profile = IsCustomModuleScope ? "custom" : ScheduleProfile,
                    CustomModuleIds = customIds,
                    AutoTrimRam = ScheduleAutoTrimRam,
                    CreateSafepoint = ScheduleCreateSafepoint
                };

                bool registered = await AutoSchedulerService.RegisterAdvancedTaskAsync(config);

                if (registered)
                {
                    IsScheduled = true;
                    _scheduleSnapshot = null;
                    _scheduleSnapshotPendingRefresh = false;
                    IsScheduleModalOpen = false;
                    string triggerDesc = ScheduleTriggerType switch
                    {
                        "STARTUP" => $"시스템 부팅 시 ({ScheduleStartupDelayMinutes}분 지연)",
                        "LOGON" => $"사용자 로그인 시 ({ScheduleStartupDelayMinutes}분 지연)",
                        "INTERVAL" => $"{ScheduleIntervalHours}시간 간격 반복",
                        "DAILY" => $"매일 {ScheduleTimeFormatted}",
                        _ => $"매주 {ScheduleDayName} {ScheduleTimeFormatted}"
                    };

                    string targetDesc = IsCustomModuleScope
                        ? $"사용자 정의 선택 모듈 ({AllTasks.Count(t => t.IsSelected)}개)"
                        : (ScheduleProfile.Equals("all", StringComparison.OrdinalIgnoreCase)
                            ? $"일반 전체 모듈 ({AllTasks.Count(t => t.Category != TaskCategory.Special)}개)"
                            : ScheduleProfile.ToUpperInvariant());

                    StatusText = $"자동 정화 스케줄 등록 완료: {triggerDesc} | 대상: {targetDesc}";
                    AddLog($"[Task Scheduler] 자동 정화 설정 저장: 트리거={triggerDesc} | 대상={targetDesc}");

                    await RefreshScheduleStatusAsync();
                }
                else
                {
                    StatusText = "작업 스케줄러 등록 실패 (관리자 권한 확인 필요)";
                    AddLog("[Task Scheduler 경고] 스케줄 등록 실패 - 관리자 권한으로 실행하십시오.");
                }
            }
            catch (Exception ex)
            {
                StatusText = "작업 스케줄러 설정 중 오류 발생";
                AddLog($"[Task Scheduler 오류] {ex.Message}");
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public async Task RunScheduleNowAsync()
        {
            if (IsBusy) return;
            IsBusy = true;
            StatusText = "자동 정화 스케줄 작업 즉시 테스트 실행 중...";
            AddLog("[Task Scheduler] 등록된 Windows 작업 스케줄러 작업 즉시 트리거 실행");

            try
            {
                bool ok = await AutoSchedulerService.RunTaskNowAsync();
                if (ok)
                {
                    StatusText = "자동 정화 작업이 백그라운드에서 즉각 시작되었습니다.";
                    AddLog("[Task Scheduler] schtasks 백그라운드 태스크 기동 완료");
                    SystemTrayService.Instance.ShowTrayNotification("⏰ 자동 스케줄러 실행", "백그라운드 스케줄 정화 작업이 시작되었습니다.", TrayNotificationType.Info);
                }
                else
                {
                    AddLog("[Task Scheduler 경고] 등록된 예약 작업을 찾을 수 없거나 즉시 실행(schtasks /Run)에 실패했습니다. 먼저 스케줄을 저장·등록해 주세요.");
                    StatusText = "등록된 자동 스케줄 작업을 찾을 수 없거나 실행에 실패했습니다.";
                    SystemTrayService.Instance.ShowTrayNotification("⏰ 스케줄 실행 실패", "등록된 자동 스케줄 작업을 먼저 저장해 주세요.", TrayNotificationType.Warning);
                }

                await Task.Delay(1500);
                await RefreshScheduleStatusAsync();
            }
            catch (Exception ex)
            {
                StatusText = "스케줄 즉시 실행 중 오류 발생";
                AddLog($"[Task Scheduler 오류] {ex.Message}");
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public async Task RemoveScheduleAsync()
        {
            if (IsBusy) return;
            IsBusy = true;

            try
            {
                bool unregistered = await AutoSchedulerService.UnregisterScheduledTaskAsync();
                IsScheduled = false;
                _scheduleSnapshot = null;
                _scheduleSnapshotPendingRefresh = false;
                IsScheduleModalOpen = false;
                if (unregistered)
                {
                    StatusText = "등록된 자동 정화 스케줄이 완전히 제거되었습니다.";
                    AddLog("[Task Scheduler] Windows 작업 스케줄러 등록 작업(WinPurifyPro_AutoMaintenance) 제거 완료");
                }
                else
                {
                    StatusText = "스케줄 제거 완료 또는 등록된 작업 없음";
                    AddLog("[Task Scheduler] 등록된 스케줄이 없거나 삭제 처리되었습니다.");
                }

                await RefreshScheduleStatusAsync();
            }
            catch (Exception ex)
            {
                StatusText = "스케줄 제거 중 오류 발생";
                AddLog($"[Task Scheduler 오류] {ex.Message}");
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public Task ToggleScheduleAsync()
        {
            OpenScheduleModal();
            return Task.CompletedTask;
        }

        private void StartMetricsTracking()
        {
            _metricsTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromSeconds(1.5)
            };
            _metricsTimer.Tick += async (s, e) =>
            {
                if (_isMetricsExecuting) return;
                _isMetricsExecuting = true;
                try
                {
                    var m = await SystemDiagnosticsService.GetCurrentMetricsAsync();
                    CpuUsage = m.CpuUsagePercent;
                    RamUsagePercent = m.RamUsagePercent;
                    RamUsageText = $"{m.RamUsedGb:F1} / {m.RamTotalGb:F1} GB";
                    DiskFreeText = $"{m.SystemDriveFreeGb:F0} GB Free";
                    DiskUsagePercent = m.SystemDriveUsagePercent;

                    if (!IsBusy)
                    {
                        SystemTrayService.Instance.UpdateTooltip($"WinPurify Pro v{AppVersion}\nCPU: {m.CpuUsagePercent:F0}% | RAM: {m.RamUsagePercent:F0}%\n상태: {StatusText}");
                    }
                }
                catch (Exception ex)
                {
                    LoggerService.Instance.LogException("MainViewModel.MetricsTimer", ex);
                }
                finally
                {
                    _isMetricsExecuting = false;
                }
            };
            _metricsTimer.Start();
        }

        public void StopBackgroundTimers()
        {
            try { _metricsTimer?.Stop(); } catch { }
            try { _remoteActionCloseTimer?.Stop(); } catch { }
        }

        public async Task RunDiagnosticsAsync()
        {
            if (IsBusy) return;
            IsBusy = true;
            StatusText = "시스템 및 엔진 무결성 진단(Self-Diagnostics) 실행 중...";
            AddLog($"[셀프 진단] Native DLL, 관리자 권한, TLS 금고 및 {AllTasks.Count}개 모듈 무결성 검증 시작");

            try
            {
                var results = await SelfDiagnosticTester.RunFullSelfDiagnosticsAsync();

                RunOnUiThread(() =>
                {
                    DiagnosticResults.Clear();
                    foreach (var res in results)
                    {
                        DiagnosticResults.Add(res);
                        AddLog($"[진단] {res.Title}: {(res.Passed ? "PASS" : "WARN")} ({res.ResultDetail})");
                    }
                });

                int passedCount = results.Count(r => r.Passed);
                int failedCount = results.Count - passedCount;
                if (failedCount == 0)
                {
                    StatusText = $"진단 완료 - 검사 항목 {results.Count}개 전수 통과";
                    AddLog("[셀프 진단 완료] 모든 핵심 서브시스템의 가용성이 확인되었습니다.");
                }
                else
                {
                    StatusText = $"진단 완료 - 통과 {passedCount}개 / 주의 {failedCount}개 확인 필요";
                    AddLog($"[셀프 진단 주의] {results.Count}개 중 {failedCount}개 항목에서 주의 또는 제한 사항이 감지되었습니다.");
                }
            }
            catch (Exception ex)
            {
                StatusText = "자가 진단 실행 중 오류 발생";
                AddLog($"[셀프 진단 오류] {ex.Message}");
            }
            finally
            {
                IsBusy = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        private void OpenCommanderModal()
        {
            IsCommanderModalOpen = true;
        }

        private string? FindCommanderExecutable()
        {
            try
            {
                string? currentExe = Process.GetCurrentProcess().MainModule?.FileName;
                if (!string.IsNullOrEmpty(currentExe) && File.Exists(currentExe))
                    return currentExe;

                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string primaryExe = Path.Combine(baseDir, "WinPurifyPro.exe");
                if (File.Exists(primaryExe)) return primaryExe;
            }
            catch { }
            return null;
        }

        private void LaunchCommanderProcess(string? specificPath = null)
        {
            try
            {
                if (SingleInstanceService.IsCommanderRunning())
                {
                    SingleInstanceService.ActivateCommanderWindow();
                    AddLog("[Central Commander 동시 실행] 이미 실행 중인 Central Commander 콘솔 창을 화면 최상위로 활성화하였습니다.");
                    return;
                }

                string? exe = specificPath ?? FindCommanderExecutable();
                if (exe != null)
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = exe,
                        Arguments = "--commander",
                        UseShellExecute = true,
                        WorkingDirectory = Path.GetDirectoryName(exe)
                    };

                    Process.Start(psi);
                    AddLog("[Central Commander 동시 실행] WinPurifyPro.exe --commander 콘솔을 성공적으로 가동하였습니다.");
                }
                else
                {
                    MessageBox.Show("WinPurifyPro.exe 실행 파일을 찾을 수 없습니다.", "실행 오류", MessageBoxButton.OK, MessageBoxImage.Warning);
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show($"Central Commander 동시 실행 중 오류: {ex.Message}", "오류", MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }

        private (bool TerminateProcessesBeforePurge, Dictionary<string, bool> SelectedById)? _credentialPurgeSnapshot;

        public async void OpenCredentialPurgeModal()
        {
            try
            {
                if (AccountTargets.Count == 0)
                {
                    foreach (var t in AccountCredentialPurgeService.CreateDefaultTargets())
                    {
                        AccountTargets.Add(t);
                    }
                }
                _credentialPurgeSnapshot = (
                    TerminateProcessesBeforePurge,
                    AccountTargets.ToDictionary(t => t.Id, t => t.IsSelected)
                );
                IsCredentialPurgeModalOpen = true;
                await ScanAccountTargetsAsync();
            }
            catch (Exception ex)
            {
                AddLog($"[계정 정화 모달 오류] {ex.Message}");
            }
        }

        public void CancelCredentialPurgeModal()
        {
            if (_credentialPurgeSnapshot.HasValue)
            {
                var snap = _credentialPurgeSnapshot.Value;
                TerminateProcessesBeforePurge = snap.TerminateProcessesBeforePurge;
                foreach (var target in AccountTargets)
                {
                    if (snap.SelectedById.TryGetValue(target.Id, out bool prevSelected))
                    {
                        target.IsSelected = prevSelected;
                    }
                }
                _credentialPurgeSnapshot = null;
            }
            IsCredentialPurgeModalOpen = false;
        }

        public void ResetCredentialPurgeDefaults()
        {
            TerminateProcessesBeforePurge = true;
            foreach (var target in AccountTargets)
            {
                target.IsSelected = false;
            }
            CredentialPurgeStatus = "기본값으로 복원되었습니다 (모든 대상 선택 해제 · 프로세스 선행 종료 활성화).";
            AddLog("[계정 정화] 선택 대상 및 옵션을 기본값으로 복원했습니다.");
            _ = ScanAccountTargetsAsync();
        }

        public async Task ScanAccountTargetsAsync()
        {
            if (IsCredentialPurging) return;
            try
            {
                CredentialPurgeStatus = "시스템 계정 및 로그인 세션 검사 중...";
                await AccountCredentialPurgeService.ScanAllTargetsAsync(AccountTargets);
                int detectedCount = AccountTargets.Count(t => t.IsDetected);
                CredentialPurgeStatus = $"검사 완료: {detectedCount}개 서비스에서 활성 자격 증명 및 세션이 감지되었습니다.";
                AddLog($"[계정 정화] 계정 세션 스캔 완료 ({detectedCount}개 서비스 감지)");
            }
            catch (Exception ex)
            {
                CredentialPurgeStatus = $"계정 세션 스캔 중 오류 발생: {ex.Message}";
                AddLog($"[계정 정화 스캔 오류] {ex.Message}");
            }
        }

        public void RequestPurgeAccountsWithWarning()
        {
            if (IsCredentialPurging) return;
            var selectedList = AccountTargets.Where(t => t.IsSelected).ToList();
            if (selectedList.Count == 0) return;

            var bullets = selectedList
                .Take(10)
                .Select(t => $"🔐 [{t.Category}] {t.ServiceName} — {t.TargetSummary}")
                .ToList();
            if (selectedList.Count > 10)
            {
                bullets.Add($"🔐 ... 외 {selectedList.Count - 10}개 계정/세션 타깃 추가");
            }
            if (TerminateProcessesBeforePurge)
            {
                bullets.Add("⚡ [프로세스 선종료 활성] 실행 중인 Chrome·Edge·메신저·개발 IDE·클라우드 동기화 앱이 저장 없이 즉시 강제 종료됩니다.");
            }
            bullets.Add("💥 [복구 불가] CredDeleteW 네이티브 API 및 DPAPI 자격증명·토큰·쿠키·SSH/Git 키가 영구 파쇄됩니다.");

            OpenRiskConfirmationModal(
                title: "통합 계정 강제 로그아웃 & 자격 증명 영구 파쇄 경고",
                subtitle: "선택한 서비스의 활성 세션, 저장 암호, 토큰 및 Windows 자격 증명을 즉시 영구 소거합니다.",
                severityText: $"CRITICAL · {selectedList.Count}개 계정/세션 영구 파쇄",
                isCritical: true,
                targetsSummary: $"소거 대상 {selectedList.Count}개 서비스 · 프로세스 선행 종료: {(TerminateProcessesBeforePurge ? "ON (강제 종료)" : "OFF")}",
                impactBullets: bullets,
                safepointNotice: "⚠️ 경고: 파쇄된 인증 토큰·비밀번호·브라우저 세션은 Live Safepoint로 복원할 수 없으며, 실행 후 해당 서비스에 다시 로그인해야 합니다.",
                ackText: "실행 중 앱 강제 종료 및 계정/자격증명의 복구 불가능한 소거에 동의합니다.",
                confirmButtonText: $"🚨 {selectedList.Count}개 계정 일괄 파쇄 실행",
                onConfirmed: async () => await PurgeSelectedAccountsAsync());
        }

        public async Task PurgeSelectedAccountsAsync()
        {
            if (IsCredentialPurging) return;
            var selectedList = AccountTargets.Where(t => t.IsSelected).ToList();
            if (selectedList.Count == 0) return;

            IsCredentialPurging = true;
            CredentialPurgeStatus = "선택된 계정 강제 로그아웃 및 자격 증명 정화 진행 중...";
            var sw = Stopwatch.StartNew();

            try
            {
                try { System.Media.SystemSounds.Exclamation.Play(); } catch { }

                int purged = await AccountCredentialPurgeService.PurgeTargetsAsync(AccountTargets, TerminateProcessesBeforePurge, msg => AddLog(msg));
                sw.Stop();
                _credentialPurgeSnapshot = null;

                RecordExecutionReport(ResultsReporterService.CreateFromAccountPurge(
                    selectedList,
                    TerminateProcessesBeforePurge,
                    sw.ElapsedMilliseconds));

                try { System.Media.SystemSounds.Asterisk.Play(); } catch { }

                CredentialPurgeStatus = $"정화 완료: 총 {purged}개 계정/브라우저 세션이 성공적으로 로그아웃되었습니다.";
                AddLog($"[계정 정화 완료] 총 {purged}개 계정 세션 정화 및 로그아웃 완료");
            }
            catch (Exception ex)
            {
                CredentialPurgeStatus = $"계정 정화 중 오류 발생: {ex.Message}";
                AddLog($"[계정 정화 오류] {ex.Message}");
            }
            finally
            {
                IsCredentialPurging = false;
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        public void ConfirmDefaultProfileWarning()
        {
            if (!IsDefaultProfileRiskAcknowledged) return;
            var task = AllTasks.FirstOrDefault(t => t.Id == "spc-sync-default-user-profile");
            if (task != null)
            {
                _suppressDefaultProfileWarning = true;
                task.IsSelected = true;
                _suppressDefaultProfileWarning = false;
                OnPropertyChanged(nameof(SelectedCount));
                CalculateTotalReclaimable();
            }
            IsDefaultProfileRiskAcknowledged = false;
            IsDefaultProfileWarningModalOpen = false;
            AddLog("[경고 승인] Windows 기본 프로필(Default) 덮어쓰기 복제 특수 모듈이 활성화되었습니다.");
        }

        public void CloseDefaultProfileWarning()
        {
            var task = AllTasks.FirstOrDefault(t => t.Id == "spc-sync-default-user-profile");
            if (task != null && task.IsSelected)
            {
                _suppressDefaultProfileWarning = true;
                task.IsSelected = false;
                _suppressDefaultProfileWarning = false;
                OnPropertyChanged(nameof(SelectedCount));
                CalculateTotalReclaimable();
            }
            IsDefaultProfileRiskAcknowledged = false;
            IsDefaultProfileWarningModalOpen = false;
        }

        public void RequestRestoreDefaultProfileWithWarning()
        {
            if (IsBusy) return;
            string sysDrive = Environment.GetEnvironmentVariable("SystemDrive");
            if (string.IsNullOrWhiteSpace(sysDrive)) sysDrive = "C:";
            string defaultDir = Path.Combine(sysDrive + @"\", "Users", "Default");
            string backupDir = Path.Combine(sysDrive + @"\", "Users", "Default_Backup_WinPurify");

            var bullets = new[]
            {
                $"📂 원본 백업 경로: {backupDir}",
                $"🎯 덮어쓰기 대상 경로: {defaultDir} (NTUSER.DAT 포함)",
                "🔐 복원 후 SYSTEM(*S-1-5-18) · Administrators(*S-1-5-32-544) · Users(*S-1-5-32-545 RX) 최소 권한 SID ACL이 재적용됩니다.",
                "⚠️ 현재 Default 템플릿에 적용해 둔 사용자 지정 설정은 백업 시점 상태로 대체되며, 기존 생성 계정에는 영향이 없습니다."
            };

            OpenRiskConfirmationModal(
                title: "Windows 기본 프로필(Default) 원본 롤백 복원 확인",
                subtitle: "시스템 신규 계정 생성용 공용 템플릿(C:\\Users\\Default)을 순정 백업본으로 덮어씁니다.",
                severityText: "HIGH RISK · OS 공용 템플릿 덮어쓰기",
                isCritical: false,
                targetsSummary: $"{backupDir} → {defaultDir} (Robocopy + NTUSER.DAT + SID ACL)",
                impactBullets: bullets,
                safepointNotice: "ℹ️ 기존에 로그인 이력이 있는 사용자 프로필에는 영향이 없으며, 향후 새로 생성되는 계정부터 복원된 템플릿이 적용됩니다.",
                ackText: "현재 Default 프로필 템플릿이 백업본으로 덮어써짐을 확인했습니다.",
                confirmButtonText: "↩️ 확인 후 원본 복원 실행",
                onConfirmed: async () => await RestoreDefaultUserProfileAsync());
        }

        public async Task RestoreDefaultUserProfileAsync()
        {
            if (IsBusy) return;
            string sysDrive = Environment.GetEnvironmentVariable("SystemDrive");
            if (string.IsNullOrWhiteSpace(sysDrive)) sysDrive = "C:";
            string defaultDir = Path.Combine(sysDrive + @"\", "Users", "Default");
            string backupDir = Path.Combine(sysDrive + @"\", "Users", "Default_Backup_WinPurify");
            string backupNtUser = Path.Combine(backupDir, "NTUSER.DAT");

            if (!File.Exists(backupNtUser))
            {
                StatusText = "기본 프로필 원본 백업(Default_Backup_WinPurify)을 찾을 수 없습니다.";
                AddLog($"[프로필 복원] 백업 파일이 없습니다: {backupNtUser}");
                OnPropertyChanged(nameof(HasDefaultProfileBackup));
                return;
            }

            IsBusy = true;
            StatusText = "순정 Windows 기본 프로필(Default) 복원 중...";
            AddLog($"[기본 프로필 롤백] '{backupDir}' 원본을 '{defaultDir}'(으)로 복원 시작...");
            var sw = Stopwatch.StartNew();
            bool ok = false;
            string detail = string.Empty;

            try
            {
                (ok, detail) = await Task.Run(() =>
                {
                    try
                    {
                        var roboPsi = new ProcessStartInfo("robocopy.exe")
                        {
                            CreateNoWindow = true,
                            UseShellExecute = false
                        };
                        foreach (var arg in new[] { backupDir, defaultDir, "/E", "/IS", "/IT", "/ZB", "/R:1", "/W:1", "/NFL", "/NDL", "/NJH", "/NJS" })
                        {
                            roboPsi.ArgumentList.Add(arg);
                        }
                        using var roboProc = Process.Start(roboPsi);
                        if (roboProc == null)
                        {
                            return (false, "Robocopy 프로세스를 시작할 수 없습니다.");
                        }
                        if (!roboProc.WaitForExit(30000))
                        {
                            try { roboProc.Kill(); } catch { }
                            return (false, "Robocopy 복원 시간 초과 (30초)");
                        }
                        int rc = roboProc.ExitCode;
                        if (rc >= 8)
                        {
                            return (false, $"Robocopy 복원 오류 (ExitCode: {rc})");
                        }

                        string targetNtUser = Path.Combine(defaultDir, "NTUSER.DAT");
                        if (File.Exists(targetNtUser))
                        {
                            File.SetAttributes(targetNtUser, FileAttributes.Normal);
                        }
                        File.Copy(backupNtUser, targetNtUser, overwrite: true);
                        File.SetAttributes(targetNtUser, FileAttributes.Hidden | FileAttributes.System);

                        RunAclProcess("icacls.exe", defaultDir, "/grant", "*S-1-5-18:(OI)(CI)F", "*S-1-5-32-544:(OI)(CI)F", "*S-1-5-32-545:(OI)(CI)RX", "/T", "/C", "/Q");
                        RunAclProcess("icacls.exe", targetNtUser, "/grant", "*S-1-5-18:F", "*S-1-5-32-544:F", "*S-1-5-32-545:R", "/C", "/Q");

                        return (true, $"'{backupDir}' 백업에서 '{defaultDir}' 및 NTUSER.DAT·최소 권한 SID ACL(*S-1-5-18/*S-1-5-32-544/*S-1-5-32-545) 복원 완료");
                    }
                    catch (Exception ex)
                    {
                        return (false, $"기본 프로필 복원 예외: {ex.Message}");
                    }
                });

                sw.Stop();
                RecordExecutionReport(ResultsReporterService.CreateFromProfileOperation(
                    "Windows 기본 프로필(Default) 원본 복원",
                    "DefaultProfileRestore",
                    ok,
                    detail,
                    sw.ElapsedMilliseconds));

                if (ok)
                {
                    StatusText = "Windows 기본 프로필(Default) 원본 복원 완료";
                    AddLog($"[기본 프로필 롤백 완료] {detail}");
                    SystemTrayService.Instance.ShowTrayNotification("↩️ 기본 프로필 복원 완료", "순정 Windows Default 프로필이 안전하게 복구되었습니다.", TrayNotificationType.Success);
                }
                else
                {
                    StatusText = $"기본 프로필 복원 실패: {detail}";
                    AddLog($"[기본 프로필 롤백 오류] {detail}");
                    SystemTrayService.Instance.ShowTrayNotification("⚠️ 기본 프로필 복원 실패", detail, TrayNotificationType.Warning);
                }
            }
            catch (Exception ex)
            {
                StatusText = $"기본 프로필 복원 중 오류: {ex.Message}";
                AddLog($"[기본 프로필 롤백 예외] {ex.Message}");
            }
            finally
            {
                IsBusy = false;
                OnPropertyChanged(nameof(HasDefaultProfileBackup));
                System.Windows.Input.CommandManager.InvalidateRequerySuggested();
            }
        }

        private static void RunAclProcess(string fileName, params string[] arguments)
        {
            try
            {
                var psi = new ProcessStartInfo(fileName)
                {
                    CreateNoWindow = true,
                    UseShellExecute = false
                };
                foreach (var arg in arguments)
                {
                    psi.ArgumentList.Add(arg);
                }
                using var proc = Process.Start(psi);
                if (proc != null && !proc.WaitForExit(15000))
                {
                    try { proc.Kill(); } catch { }
                }
            }
            catch { }
        }

        private void InitializeLicenseTexts()
        {
            try
            {
                string baseDir = AppDomain.CurrentDomain.BaseDirectory;
                string koPath = Path.Combine(baseDir, "LICENSE_KO.txt");
                string enPath = Path.Combine(baseDir, "LICENSE_EN.txt");

                LicenseKoreanText = File.Exists(koPath)
                    ? File.ReadAllText(koPath)
                    : "WinPurify Pro 최종 사용자 사용권 계약서 (EULA - Korean Edition)\n\n" +
                      "제1조 (사용권의 부여): 개인 및 기업 사용자에게 비독점적이고 양도 불가능한 소프트웨어 사용 권한을 부여합니다.\n" +
                      "제2조 (보안 원격 관제): TLS 1.3 (TCP 9874) 및 UDP 9871 포트를 통한 선택적(Opt-In) 로컬 작업실 관제를 지원합니다.\n" +
                      "제3조 (저작권): 개발자 AhBiYout에 모든 지적재산권이 귀속됩니다.\n" +
                      "제4조 (데이터 보호): 모든 정화 작업은 로컬 장치 내에서 오프라인 완결형으로 실행됩니다.\n" +
                      "제5조 (보증의 한계): 소프트웨어는 AS-IS로 제공되며 세이프포인트 백업 사용을 권장합니다.";

                LicenseEnglishText = File.Exists(enPath)
                    ? File.ReadAllText(enPath)
                    : "WinPurify Pro End User License Agreement (EULA - Standard English Edition)\n\n" +
                      "1. Grant of License: Lead Developer AhBiYout grants a non-exclusive, non-transferable license to use WinPurify Pro.\n" +
                      "2. Secure Remote Ports: Optional bench agent operates strictly over TLS 1.3 (TCP 9874) and UDP 9871 for authorized administration.\n" +
                      "3. Intellectual Property: All title and copyright belong exclusively to Lead Developer AhBiYout.\n" +
                      "4. Data Privacy: Operates entirely offline with zero external telemetry transmission.\n" +
                      "5. Disclaimer: Provided 'AS IS'. Users are advised to utilize Live Safepoint registry backups.";
            }
            catch (Exception ex)
            {
                LicenseKoreanText = "라이선스 파일을 불러오는 중 오류가 발생했습니다: " + ex.Message;
                LicenseEnglishText = "Failed to load license agreement files: " + ex.Message;
            }
        }

        private void SaveUpdatePreferences()
        {
            GitHubUpdateService.SaveUpdatePreferences(new UpdatePreferences
            {
                AutoCheckOnStartup = AutoCheckUpdatesOnStartup,
                AutoRestartAfterUpdate = AutoRestartAfterUpdate,
                SkippedVersion = SkippedUpdateVersion
            });
        }

        private System.Threading.CancellationTokenSource? _updateCts;

        public void CancelUpdateDownload()
        {
            try
            {
                _updateCts?.Cancel();
                RunOnUiThread(() =>
                {
                    UpdateProgressStageText = "업데이트 다운로드 취소를 요청하는 중...";
                    UpdateStatusText = "업데이트 다운로드 취소를 요청하는 중...";
                }, asyncDispatch: true);
            }
            catch { }
        }

        public async Task CheckForUpdatesAsync(bool isManual = true)
        {
            if (!isManual && !AutoCheckUpdatesOnStartup) return;
            if (IsCheckingUpdate || IsDownloadingUpdate) return;

            if (isManual)
            {
                _dismissedUpdateVersionThisSession = "";
            }

            RunOnUiThread(() =>
            {
                IsCheckingUpdate = true;
                IsUpdateConfirmPending = false;
                UpdateStatusText = "GitHub Releases API를 통해 최신 버전을 확인하는 중...";
                if (isManual)
                {
                    IsUpdateModalOpen = true;
                }
            });

            if (isManual)
            {
                AddLog("[자동 업데이트] GitHub API (AhBiYout-all/WinPurifyPro) 최신 릴리스 검사 시작...");
            }
            else
            {
                AddLog("[백그라운드 업데이트 감지] GitHub API 최신 릴리스 자동 확인 중...");
            }

            try
            {
                var res = await GitHubUpdateService.Instance.CheckForUpdatesAsync();

                RunOnUiThread(() =>
                {
                    if (!res.Success)
                    {
                        UpdateStatusText = res.ErrorMessage;
                        if (isManual) AddLog($"[자동 업데이트 오류] {res.ErrorMessage}");
                        return;
                    }

                    LatestReleaseVersion = res.LatestVersion;
                    ReleaseTitle = res.ReleaseTitle;
                    ReleaseNotes = res.ReleaseNotes;
                    UpdateReleaseUrl = string.IsNullOrWhiteSpace(res.ReleaseUrl)
                        ? GitHubUpdateService.GitHubReleasesUrl
                        : res.ReleaseUrl;
                    UpdateDownloadUrl = res.DownloadUrl;
                    HasUpdateInstallerAsset = res.HasInstallerAsset;
                    UpdateAssetName = string.IsNullOrWhiteSpace(res.AssetName) ? "WinPurifyPro-Setup.exe" : res.AssetName;
                    UpdateAssetSizeText = res.AssetSizeBytes > 0
                        ? GitHubUpdateService.FormatMegabytes(res.AssetSizeBytes)
                        : (res.HasInstallerAsset ? "크기 확인 중" : "미첨부");
                    UpdateExpectedSha256 = res.ExpectedSha256;
                    UpdateSha256Source = res.Sha256Source;
                    IsUpdateAvailable = res.IsUpdateAvailable;

                    if (res.IsUpdateAvailable)
                    {
                        bool isSkipped = !string.IsNullOrWhiteSpace(SkippedUpdateVersion) &&
                                         string.Equals(SkippedUpdateVersion, res.LatestVersion, StringComparison.OrdinalIgnoreCase);
                        bool isSessionDismissed = string.Equals(_dismissedUpdateVersionThisSession, res.LatestVersion, StringComparison.OrdinalIgnoreCase);

                        if (!res.HasInstallerAsset)
                        {
                            UpdateStatusText = $"새 버전(v{res.LatestVersion})이 릴리스되었으나 설치 패키지(.exe)가 아직 업로드 중입니다. 잠시 후 다시 확인하거나 릴리스 페이지를 확인하세요.";
                            AddLog($"[업데이트 감지] 최신 태그 v{res.LatestVersion} 확인됨 (설치 파일 업로드 대기 중).");
                            if (isManual)
                            {
                                IsUpdateModalOpen = true;
                            }
                            return;
                        }

                        if (!isManual && (isSkipped || isSessionDismissed))
                        {
                            UpdateStatusText = isSkipped
                                ? $"새로운 버전(v{res.LatestVersion})이 있습니다. (현재 사용자가 알림 건너뛰기를 설정함)"
                                : $"새로운 버전(v{res.LatestVersion})이 확인되었습니다.";
                            AddLog($"[백그라운드 업데이트 감지] v{res.LatestVersion} 감지됨 ({(isSkipped ? "건너뛴 버전" : "세션 보류됨")} — 자동 팝업 생략).");
                            return;
                        }

                        if (IsBusy || IsHandoverBusy)
                        {
                            UpdateStatusText = $"새로운 버전(v{res.LatestVersion})이 확인되었으나 현재 정화/인수인계 작업이 진행 중입니다. 작업 완료 후 승인하여 적용하세요.";
                            AddLog($"[업데이트 발견] 현재 v{res.CurrentVersion} -> 최신 v{res.LatestVersion} ({UpdateAssetSizeText}). 활성 작업 완료 대기 중.");
                            SystemTrayService.Instance.ShowTrayNotification(
                                "🚀 WinPurify Pro 새 버전 출시",
                                $"새 버전 v{res.LatestVersion}이 준비되었습니다. 현재 작업 완료 후 업데이트 창에서 확인하세요.",
                                TrayNotificationType.Info);
                            return;
                        }

                        UpdateStatusText = $"새로운 버전(v{res.LatestVersion})이 발견되었습니다! 변경 사항을 확인한 뒤 [⚡ 셀프 업데이트 진행...]에서 승인하세요.";
                        AddLog($"[업데이트 발견] 현재: v{res.CurrentVersion} -> 최신: v{res.LatestVersion} ({UpdateAssetSizeText}). 사용자 확인 대기 중.");
                        if (!IsUpdateModalOpen)
                        {
                            IsUpdateModalOpen = true;
                        }
                        SystemTrayService.Instance.ShowTrayNotification(
                            "🚀 WinPurify Pro 새 버전 출시",
                            $"새로운 버전 v{res.LatestVersion}이 출시되었습니다. 업데이트 창에서 확인 후 적용하세요.",
                            TrayNotificationType.Info);
                    }
                    else
                    {
                        UpdateStatusText = $"현재 최신 버전(v{res.CurrentVersion})을 사용하고 있습니다.";
                        if (isManual) AddLog($"[업데이트 점검] 현재 최신 버전(v{res.CurrentVersion}) 사용 중.");
                    }
                });
            }
            catch (Exception ex)
            {
                RunOnUiThread(() =>
                {
                    UpdateStatusText = $"업데이트 확인 오류: {ex.Message}";
                });
                if (isManual) AddLog($"[자동 업데이트 예외] {ex.Message}");
            }
            finally
            {
                RunOnUiThread(() =>
                {
                    IsCheckingUpdate = false;
                    System.Windows.Input.CommandManager.InvalidateRequerySuggested();
                });
            }
        }

        public async Task DownloadAndApplyUpdateAsync()
        {
            if (IsDownloadingUpdate || !HasUpdateInstallerAsset || string.IsNullOrEmpty(UpdateDownloadUrl)) return;

            if (IsBusy || IsHandoverBusy)
            {
                RunOnUiThread(() =>
                {
                    UpdateStatusText = "진행 중인 정화 또는 인수인계 작업이 완료된 후 셀프 업데이트를 시작해 주세요.";
                });
                AddLog("[셀프 업데이트 보류] 현재 정화/인수인계 작업이 진행 중이어서 업데이트 종료를 보류했습니다.");
                return;
            }

            RunOnUiThread(() =>
            {
                IsUpdateConfirmPending = false;
                IsDownloadingUpdate = true;
                UpdateDownloadProgress = 0;
                UpdateProgressStageText = $"v{LatestReleaseVersion} 공식 GitHub 설치 패키지 연결 중...";
                UpdateStatusText = $"사용자 확인 완료 · v{LatestReleaseVersion} 설치 패키지 내려받기 준비 중...";
            });
            AddLog($"[셀프 업데이트 승인] v{LatestReleaseVersion} 다운로드 시작: {UpdateDownloadUrl}");

            _updateCts?.Dispose();
            _updateCts = new System.Threading.CancellationTokenSource();

            try
            {
                var progress = new Progress<UpdateDownloadProgress>(p =>
                {
                    UpdateDownloadProgress = p.Percent;
                    string stageMsg = !string.IsNullOrWhiteSpace(p.StatusMessage)
                        ? p.StatusMessage
                        : $"다운로드 진행 중... ({p.Percent}%)";
                    UpdateProgressStageText = stageMsg;
                    UpdateStatusText = stageMsg;
                });

                var result = await GitHubUpdateService.Instance.DownloadAndApplySelfUpdateAsync(
                    UpdateDownloadUrl,
                    LatestReleaseVersion,
                    UpdateExpectedSha256,
                    AutoRestartAfterUpdate,
                    progress,
                    _updateCts.Token,
                    () => { try { SystemTrayService.Instance.Dispose(); } catch { } });

                RunOnUiThread(() =>
                {
                    if (result.Canceled)
                    {
                        UpdateStatusText = result.Message;
                        UpdateProgressStageText = result.Message;
                        UpdateDownloadProgress = 0;
                        AddLog($"[셀프 업데이트 보류/취소] {result.Message}");
                    }
                    else if (!result.Success)
                    {
                        UpdateStatusText = string.IsNullOrWhiteSpace(result.Message)
                            ? "업데이트 다운로드 또는 설치 관리자 실행 실패."
                            : result.Message;
                        UpdateProgressStageText = UpdateStatusText;
                        AddLog($"[셀프 업데이트 오류] {UpdateStatusText}");
                    }
                    else
                    {
                        UpdateStatusText = result.Message;
                        UpdateProgressStageText = result.Message;
                        AddLog($"[셀프 업데이트 적용] {result.Message} (SHA-256: {result.Sha256Hex})");
                    }
                });
            }
            catch (Exception ex)
            {
                RunOnUiThread(() =>
                {
                    UpdateStatusText = $"업데이트 설치 중 오류 발생: {ex.Message}";
                    UpdateProgressStageText = UpdateStatusText;
                });
                AddLog($"[자동 업데이트 예외] {ex.Message}");
            }
            finally
            {
                _updateCts?.Dispose();
                _updateCts = null;
                RunOnUiThread(() =>
                {
                    IsDownloadingUpdate = false;
                    System.Windows.Input.CommandManager.InvalidateRequerySuggested();
                });
            }
        }
    }
}
