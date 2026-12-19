using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Threading.Tasks;
using System.Windows.Input;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public class CommanderViewModel : System.ComponentModel.INotifyPropertyChanged
    {
        public ObservableCollection<RemoteNodeItem> RemoteNodes { get; set; } = new();
        public ObservableCollection<string> CommanderLogs { get; set; } = new();

        private bool _isScanning;
        public bool IsScanning
        {
            get => _isScanning;
            set { if (_isScanning != value) { _isScanning = value; OnPropertyChanged(); } }
        }

        private bool _isExecutingBatch;
        public bool IsExecutingBatch
        {
            get => _isExecutingBatch;
            set { if (_isExecutingBatch != value) { _isExecutingBatch = value; OnPropertyChanged(); } }
        }

        private string _clusterSecretKey = ClusterSecurityVault.GetOrCreateClusterKey();
        public string ClusterSecretKey
        {
            get => _clusterSecretKey;
            set
            {
                if (_clusterSecretKey != value)
                {
                    _clusterSecretKey = value;
                    RemoteCommanderManager.Instance.ClusterSecretKey = value;
                    RemoteAgentService.Instance.ClusterSecretKey = value;
                    ClusterSecurityVault.SaveClusterKey(value);
                    OnPropertyChanged();
                }
            }
        }

        private string _activePairingPin = "------";
        public string ActivePairingPin
        {
            get => _activePairingPin;
            set { if (_activePairingPin != value) { _activePairingPin = value; OnPropertyChanged(); } }
        }

        private string _remotePairingPinInput = string.Empty;
        public string RemotePairingPinInput
        {
            get => _remotePairingPinInput;
            set { if (_remotePairingPinInput != value) { _remotePairingPinInput = value; OnPropertyChanged(); } }
        }

        private bool _isAgentServerRunning;
        public bool IsAgentServerRunning
        {
            get => _isAgentServerRunning;
            set
            {
                if (_isAgentServerRunning != value)
                {
                    _isAgentServerRunning = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(AgentButtonText));
                    OnPropertyChanged(nameof(AgentButtonBackground));
                }
            }
        }

        public bool IsPortableMode => AppEnvironment.IsPortable;
        public bool IsInstalledMode => AppEnvironment.IsInstalled;

        public string AgentButtonText
        {
            get
            {
                if (IsPortableMode)
                {
                    return "🔒 포터블: 명령 수신 차단됨";
                }
                return IsAgentServerRunning
                    ? "🔒 보안 에이전트: ON (TLS:9874)"
                    : "📡 보안 에이전트: OFF (시작)";
            }
        }

        public string AgentButtonBackground
        {
            get
            {
                if (IsPortableMode) return "#334155";
                return IsAgentServerRunning ? "#059669" : "#475569";
            }
        }
        public string CommanderVersion => $"WinPurify Pro Central Commander Engine v{AppEnvironment.AppVersion} (TLS 1.3 Studio Fleet)";

        private string _commanderStatus = "원격 관제 준비 완료 (Ready)";
        public string CommanderStatus
        {
            get => _commanderStatus;
            set { if (_commanderStatus != value) { _commanderStatus = value; OnPropertyChanged(); } }
        }

        private bool _isDetailTooltipEnabled = false;
        public bool IsDetailTooltipEnabled
        {
            get => _isDetailTooltipEnabled;
            set
            {
                if (_isDetailTooltipEnabled != value)
                {
                    _isDetailTooltipEnabled = value;
                    OnPropertyChanged();
                    AddCommanderLog(value
                        ? "[툴팁 설정] 상세 설명 툴팁 기능이 활성화되었습니다. 각 노드 카드 및 버튼에 마우스를 올리면 상세 정보가 표시됩니다."
                        : "[툴팁 설정] 상세 설명 툴팁 기능이 비활성화되었습니다.");
                }
            }
        }

        public int OnlineNodesCount => RemoteNodes.Count(n => n.IsOnline);
        public int SelectedNodesCount => RemoteNodes.Count(n => n.IsSelected && n.IsOnline);
        public int TotalNodesCount => RemoteNodes.Count;

        private string _selectedPreset = "Safe";
        public string SelectedPreset
        {
            get => _selectedPreset;
            set { if (_selectedPreset != value) { _selectedPreset = value; OnPropertyChanged(); } }
        }

        public class CommanderHandoverPresetOption
        {
            public string Key { get; set; } = string.Empty;
            public string DisplayName { get; set; } = string.Empty;
            public bool IsCustom { get; set; }
            public HandoverPresetMode BuiltInMode { get; set; } = HandoverPresetMode.PreviousUsersAndSessions;
            public CustomHandoverPreset? CustomPreset { get; set; }
        }

        public ObservableCollection<string> PresetList { get; } = new()
        {
            "Safe",
            "Deep",
            "Performance",
            "Privacy",
            "ZeroTrace"
        };

        public ObservableCollection<CommanderHandoverPresetOption> HandoverPresetList { get; } = new();

        private CommanderHandoverPresetOption? _selectedHandoverPreset;
        public CommanderHandoverPresetOption? SelectedHandoverPreset
        {
            get => _selectedHandoverPreset;
            set { if (_selectedHandoverPreset != value) { _selectedHandoverPreset = value; OnPropertyChanged(); } }
        }

        public void ReloadCommanderHandoverPresets()
        {
            string? prevKey = SelectedHandoverPreset?.Key;
            HandoverPresetList.Clear();
            foreach (HandoverPresetMode mode in Enum.GetValues(typeof(HandoverPresetMode)))
            {
                var desc = FreshHandoverService.GetPresetDescriptor(mode);
                HandoverPresetList.Add(new CommanderHandoverPresetOption
                {
                    Key = mode.ToString(),
                    DisplayName = desc.ShortLabel,
                    IsCustom = false,
                    BuiltInMode = mode
                });
            }

            foreach (var cp in HandoverPolicyService.LoadCustomPresets())
            {
                HandoverPresetList.Add(new CommanderHandoverPresetOption
                {
                    Key = $"Custom:{cp.Id}",
                    DisplayName = $"⭐ {cp.Name}",
                    IsCustom = true,
                    CustomPreset = cp
                });
            }

            SelectedHandoverPreset = !string.IsNullOrEmpty(prevKey)
                ? HandoverPresetList.FirstOrDefault(p => p.Key == prevKey) ?? HandoverPresetList.FirstOrDefault()
                : HandoverPresetList.FirstOrDefault();
        }

        // Fleet Auto-Scheduler Properties
        private bool _isScheduleModalOpen;
        public bool IsScheduleModalOpen
        {
            get => _isScheduleModalOpen;
            set { if (_isScheduleModalOpen != value) { _isScheduleModalOpen = value; OnPropertyChanged(); } }
        }

        private string _scheduleFrequency = "WEEKLY";
        public string ScheduleFrequency
        {
            get => _scheduleFrequency;
            set { if (_scheduleFrequency != value) { _scheduleFrequency = value; OnPropertyChanged(); } }
        }

        private int _scheduleDay = 0; // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
        public int ScheduleDay
        {
            get => _scheduleDay;
            set { if (_scheduleDay != value) { _scheduleDay = value; OnPropertyChanged(); } }
        }

        private int _scheduleHour = 3;
        public int ScheduleHour
        {
            get => _scheduleHour;
            set { if (_scheduleHour != value) { _scheduleHour = value; OnPropertyChanged(); } }
        }

        private int _scheduleMinute = 0;
        public int ScheduleMinute
        {
            get => _scheduleMinute;
            set { if (_scheduleMinute != value) { _scheduleMinute = value; OnPropertyChanged(); } }
        }

        private string _scheduleProfile = "Safe";
        public string ScheduleProfile
        {
            get => _scheduleProfile;
            set { if (_scheduleProfile != value) { _scheduleProfile = value; OnPropertyChanged(); } }
        }

        private bool _scheduleAutoTrimRam = false;
        public bool ScheduleAutoTrimRam
        {
            get => _scheduleAutoTrimRam;
            set { if (_scheduleAutoTrimRam != value) { _scheduleAutoTrimRam = value; OnPropertyChanged(); } }
        }

        public ObservableCollection<int> HoursList { get; } = new(Enumerable.Range(0, 24));
        public ObservableCollection<int> MinutesList { get; } = new(new[] { 0, 15, 30, 45 });

        // Account & Session Token Purge (Zero-Trace) Properties
        private bool _isAccountPurgeModalOpen;
        public bool IsAccountPurgeModalOpen
        {
            get => _isAccountPurgeModalOpen;
            set { if (_isAccountPurgeModalOpen != value) { _isAccountPurgeModalOpen = value; OnPropertyChanged(); } }
        }

        private string _accountPurgeScenario = "workplace"; // workplace, full, public, developer
        public string AccountPurgeScenario
        {
            get => _accountPurgeScenario;
            set { if (_accountPurgeScenario != value) { _accountPurgeScenario = value; OnPropertyChanged(); } }
        }

        private bool _terminateProcessesBeforePurge = true;
        public bool TerminateProcessesBeforePurge
        {
            get => _terminateProcessesBeforePurge;
            set { if (_terminateProcessesBeforePurge != value) { _terminateProcessesBeforePurge = value; OnPropertyChanged(); } }
        }

        // Special Fleet Operations Properties (Profile Sync, Browser Reset, Account Purge)
        private bool _isSpecialOpsModalOpen;
        public bool IsSpecialOpsModalOpen
        {
            get => _isSpecialOpsModalOpen;
            set { if (_isSpecialOpsModalOpen != value) { _isSpecialOpsModalOpen = value; OnPropertyChanged(); } }
        }

        private string _specialOpCategory = "All"; // "All", "Account", "Browser", "Profile"
        public string SpecialOpCategory
        {
            get => _specialOpCategory;
            set { if (_specialOpCategory != value) { _specialOpCategory = value; OnPropertyChanged(); } }
        }

        private string _browserResetTarget = "all"; // "all", "chrome", "edge", "whale", "brave", "firefox"
        public string BrowserResetTarget
        {
            get => _browserResetTarget;
            set { if (_browserResetTarget != value) { _browserResetTarget = value; OnPropertyChanged(); } }
        }

        private bool _backupDefaultProfile = true;
        public bool BackupDefaultProfile
        {
            get => _backupDefaultProfile;
            set { if (_backupDefaultProfile != value) { _backupDefaultProfile = value; OnPropertyChanged(); } }
        }

        private bool _isDiagnosticsOpen;
        public bool IsDiagnosticsOpen
        {
            get => _isDiagnosticsOpen;
            set { if (_isDiagnosticsOpen != value) { _isDiagnosticsOpen = value; OnPropertyChanged(); } }
        }

        // Fleet Danger Confirmation Modal Properties
        private bool _isFleetRiskConfirmOpen;
        public bool IsFleetRiskConfirmOpen
        {
            get => _isFleetRiskConfirmOpen;
            set { if (_isFleetRiskConfirmOpen != value) { _isFleetRiskConfirmOpen = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskTitle = "원격 클러스터 고위험 명령 실행 확인";
        public string FleetRiskTitle
        {
            get => _fleetRiskTitle;
            set { if (_fleetRiskTitle != value) { _fleetRiskTitle = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskSubtitle = "";
        public string FleetRiskSubtitle
        {
            get => _fleetRiskSubtitle;
            set { if (_fleetRiskSubtitle != value) { _fleetRiskSubtitle = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskSeverityLabel = "CRITICAL · 원격 일괄 실행";
        public string FleetRiskSeverityLabel
        {
            get => _fleetRiskSeverityLabel;
            set { if (_fleetRiskSeverityLabel != value) { _fleetRiskSeverityLabel = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskHeaderBrush = "#450A0A";
        public string FleetRiskHeaderBrush
        {
            get => _fleetRiskHeaderBrush;
            set { if (_fleetRiskHeaderBrush != value) { _fleetRiskHeaderBrush = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskBorderBrush = "#F43F5E";
        public string FleetRiskBorderBrush
        {
            get => _fleetRiskBorderBrush;
            set { if (_fleetRiskBorderBrush != value) { _fleetRiskBorderBrush = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskTargetNodesSummary = "";
        public string FleetRiskTargetNodesSummary
        {
            get => _fleetRiskTargetNodesSummary;
            set { if (_fleetRiskTargetNodesSummary != value) { _fleetRiskTargetNodesSummary = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskSafepointNotice = "";
        public string FleetRiskSafepointNotice
        {
            get => _fleetRiskSafepointNotice;
            set { if (_fleetRiskSafepointNotice != value) { _fleetRiskSafepointNotice = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskAckLabel = "원격 온라인 PC 일괄 작업의 위험성과 불가역적 영향을 확인했습니다.";
        public string FleetRiskAckLabel
        {
            get => _fleetRiskAckLabel;
            set { if (_fleetRiskAckLabel != value) { _fleetRiskAckLabel = value; OnPropertyChanged(); } }
        }

        private string _fleetRiskConfirmButtonText = "확인 후 원격 일괄 실행";
        public string FleetRiskConfirmButtonText
        {
            get => _fleetRiskConfirmButtonText;
            set { if (_fleetRiskConfirmButtonText != value) { _fleetRiskConfirmButtonText = value; OnPropertyChanged(); } }
        }

        private bool _isFleetRiskAcknowledged;
        public bool IsFleetRiskAcknowledged
        {
            get => _isFleetRiskAcknowledged;
            set
            {
                if (_isFleetRiskAcknowledged != value)
                {
                    _isFleetRiskAcknowledged = value;
                    OnPropertyChanged();
                    System.Windows.Input.CommandManager.InvalidateRequerySuggested();
                }
            }
        }

        public ObservableCollection<string> FleetRiskImpactPoints { get; } = new();
        private Func<Task>? _pendingFleetRiskAction;

        // Commands
        public ICommand DiscoverNodesCommand { get; }
        public ICommand ToggleAgentServerCommand { get; }
        public ICommand BatchRestorePointCommand { get; }
        public ICommand BatchQuickMaintenanceCommand { get; }
        public ICommand BatchFreshHandoverCommand { get; }
        public ICommand BatchApplyPresetCommand { get; }
        public ICommand BatchFlushDnsCommand { get; }
        public ICommand BatchDiagnosticsCommand { get; }
        public ICommand BatchRollbackCommand { get; }
        public ICommand BatchZeroTraceResetCommand { get; }
        private (string Frequency, int Day, int Hour, int Minute, string Profile, bool AutoTrimRam)? _scheduleSnapshot;
        private (string Scenario, bool TerminateProcesses)? _accountPurgeSnapshot;
        private (string Category, string BrowserTarget, bool BackupDefaultProfile, string AccountScenario, bool TerminateProcesses)? _specialOpsSnapshot;

        public ICommand OpenAccountPurgeModalCommand { get; }
        public ICommand CloseAccountPurgeModalCommand { get; }
        public ICommand ResetAccountPurgeDefaultsCommand { get; }
        public ICommand BatchAccountPurgeCommand { get; }
        public ICommand OpenSpecialOpsModalCommand { get; }
        public ICommand CloseSpecialOpsModalCommand { get; }
        public ICommand ResetSpecialOpsDefaultsCommand { get; }
        public ICommand SetSpecialCategoryCommand { get; }
        public ICommand BatchSyncDefaultProfileCommand { get; }
        public ICommand BatchRestoreDefaultProfileCommand { get; }
        public ICommand BatchBrowserFactoryResetCommand { get; }
        public ICommand BatchRebootCommand { get; }
        public ICommand BatchShutdownCommand { get; }
        public ICommand ConfirmFleetRiskCommand { get; }
        public ICommand CancelFleetRiskCommand { get; }
        public ICommand ToggleDiagnosticsCommand { get; }
        public ICommand OpenScheduleModalCommand { get; }
        public ICommand CloseScheduleModalCommand { get; }
        public ICommand ResetScheduleDefaultsCommand { get; }
        public ICommand BatchDeployScheduleCommand { get; }
        public ICommand BatchUnregisterScheduleCommand { get; }
        public ICommand RefreshTelemetryCommand { get; }
        public ICommand SelectAllNodesCommand { get; }
        public ICommand DeselectAllNodesCommand { get; }
        public ICommand AddCustomNodeCommand { get; }

        // Per-Node Quick Actions
        public ICommand SingleNodeRestorePointCommand { get; }
        public ICommand SingleNodeQuickCleanCommand { get; }
        public ICommand SingleNodeFreshHandoverCommand { get; }
        public ICommand SingleNodeRollbackCommand { get; }
        public ICommand SingleNodeAccountPurgeCommand { get; }
        public ICommand SingleNodeProfileSyncCommand { get; }
        public ICommand SingleNodeBrowserResetCommand { get; }
        public ICommand SingleNodeRebootCommand { get; }
        public ICommand SingleNodeShutdownCommand { get; }
        public ICommand RemoveNodeCommand { get; }
        public ICommand GenerateLocalPairingPinCommand { get; }
        public ICommand PairRemoteNodeCommand { get; }
        public ICommand ResetNodeTrustCommand { get; }

        // File Logging & Auto-Save Management (작업 log 기록 및 컴퓨터 자동 저장)
        private bool _autoSaveLogs = true;
        public bool AutoSaveLogs
        {
            get => _autoSaveLogs;
            set
            {
                if (_autoSaveLogs != value)
                {
                    _autoSaveLogs = value;
                    LoggerService.Instance.AutoSaveEnabled = value;
                    OnPropertyChanged();
                    AddCommanderLog(value ? "[로그 설정] 중앙 관제 작업 로그 컴퓨터 디스크 자동 저장이 활성화되었습니다." : "[로그 설정] 중앙 관제 작업 로그 컴퓨터 디스크 자동 저장이 비활성화되었습니다.");
                }
            }
        }

        public string LogDirectoryPath => LoggerService.Instance.GetLogDirectory();
        public string CommanderLogFilePath => LoggerService.Instance.GetCommanderLogFilePath();

        public ICommand OpenCommanderLogFolderCommand { get; }
        public ICommand ExportCommanderLogsCommand { get; }
        public ICommand ClearCommanderLogsCommand { get; }
        public ICommand ToggleAutoSaveLogsCommand { get; }

        public CommanderViewModel()
        {
            ReloadCommanderHandoverPresets();
            DiscoverNodesCommand = new RelayCommand(async _ => await DiscoverNodesAsync(), _ => !IsScanning);
            ToggleAgentServerCommand = new RelayCommand(_ => ToggleAgentServer());
            BatchRestorePointCommand = new RelayCommand(async _ => await ExecuteBatchRestorePointAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchQuickMaintenanceCommand = new RelayCommand(async _ => await ExecuteBatchQuickMaintenanceAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchFreshHandoverCommand = new RelayCommand(_ => RequestBatchFreshHandoverWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchApplyPresetCommand = new RelayCommand(async _ => await RequestBatchApplyPresetWithWarningAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchFlushDnsCommand = new RelayCommand(async _ => await ExecuteBatchFlushDnsAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchDiagnosticsCommand = new RelayCommand(async _ => await ExecuteBatchDiagnosticsAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchRollbackCommand = new RelayCommand(async _ => await ExecuteBatchRollbackAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchZeroTraceResetCommand = new RelayCommand(_ => RequestBatchZeroTraceResetWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            OpenAccountPurgeModalCommand = new RelayCommand(_ =>
            {
                _accountPurgeSnapshot = (AccountPurgeScenario, TerminateProcessesBeforePurge);
                IsAccountPurgeModalOpen = true;
            });
            CloseAccountPurgeModalCommand = new RelayCommand(_ =>
            {
                if (_accountPurgeSnapshot.HasValue)
                {
                    var snap = _accountPurgeSnapshot.Value;
                    AccountPurgeScenario = snap.Scenario;
                    TerminateProcessesBeforePurge = snap.TerminateProcesses;
                    _accountPurgeSnapshot = null;
                }
                IsAccountPurgeModalOpen = false;
            });
            ResetAccountPurgeDefaultsCommand = new RelayCommand(_ =>
            {
                AccountPurgeScenario = "workplace";
                TerminateProcessesBeforePurge = true;
                AddCommanderLog("[Account Purge] 계정 정화 시나리오 및 옵션을 기본값으로 복원했습니다.");
            });
            BatchAccountPurgeCommand = new RelayCommand(_ => RequestBatchAccountPurgeWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            
            OpenSpecialOpsModalCommand = new RelayCommand(param =>
            {
                _specialOpsSnapshot = (SpecialOpCategory, BrowserResetTarget, BackupDefaultProfile, AccountPurgeScenario, TerminateProcessesBeforePurge);
                if (param is string cat && !string.IsNullOrEmpty(cat))
                {
                    SpecialOpCategory = cat;
                }
                IsSpecialOpsModalOpen = true;
            });
            CloseSpecialOpsModalCommand = new RelayCommand(_ =>
            {
                if (_specialOpsSnapshot.HasValue)
                {
                    var snap = _specialOpsSnapshot.Value;
                    SpecialOpCategory = snap.Category;
                    BrowserResetTarget = snap.BrowserTarget;
                    BackupDefaultProfile = snap.BackupDefaultProfile;
                    AccountPurgeScenario = snap.AccountScenario;
                    TerminateProcessesBeforePurge = snap.TerminateProcesses;
                    _specialOpsSnapshot = null;
                }
                IsSpecialOpsModalOpen = false;
            });
            ResetSpecialOpsDefaultsCommand = new RelayCommand(_ =>
            {
                SpecialOpCategory = "All";
                BrowserResetTarget = "all";
                BackupDefaultProfile = true;
                AccountPurgeScenario = "workplace";
                TerminateProcessesBeforePurge = true;
                AddCommanderLog("[Special Ops] 원격 특수 기능 옵션을 기본값으로 복원했습니다.");
            });
            SetSpecialCategoryCommand = new RelayCommand(param =>
            {
                if (param is string cat && !string.IsNullOrWhiteSpace(cat))
                {
                    SpecialOpCategory = cat;
                }
            });
            BatchSyncDefaultProfileCommand = new RelayCommand(_ => RequestBatchSyncDefaultProfileWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchRestoreDefaultProfileCommand = new RelayCommand(_ => RequestBatchRestoreDefaultProfileWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchBrowserFactoryResetCommand = new RelayCommand(_ => RequestBatchBrowserFactoryResetWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);

            BatchRebootCommand = new RelayCommand(_ => RequestBatchRebootWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchShutdownCommand = new RelayCommand(_ => RequestBatchShutdownWithWarning(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            ConfirmFleetRiskCommand = new RelayCommand(async _ => await ExecuteConfirmedFleetRiskAsync(), _ => IsFleetRiskAcknowledged && _pendingFleetRiskAction != null);
            CancelFleetRiskCommand = new RelayCommand(_ => CancelFleetRiskModal());
            OpenScheduleModalCommand = new RelayCommand(_ =>
            {
                _scheduleSnapshot = (ScheduleFrequency, ScheduleDay, ScheduleHour, ScheduleMinute, ScheduleProfile, ScheduleAutoTrimRam);
                IsScheduleModalOpen = true;
            });
            CloseScheduleModalCommand = new RelayCommand(_ =>
            {
                if (_scheduleSnapshot.HasValue)
                {
                    var snap = _scheduleSnapshot.Value;
                    ScheduleFrequency = snap.Frequency;
                    ScheduleDay = snap.Day;
                    ScheduleHour = snap.Hour;
                    ScheduleMinute = snap.Minute;
                    ScheduleProfile = snap.Profile;
                    ScheduleAutoTrimRam = snap.AutoTrimRam;
                    _scheduleSnapshot = null;
                }
                IsScheduleModalOpen = false;
            });
            ResetScheduleDefaultsCommand = new RelayCommand(_ =>
            {
                ScheduleFrequency = "WEEKLY";
                ScheduleDay = 0;
                ScheduleHour = 3;
                ScheduleMinute = 0;
                ScheduleProfile = "Safe";
                ScheduleAutoTrimRam = false;
                AddCommanderLog("[Fleet Schedule] 클러스터 스케줄 설정을 기본값으로 복원했습니다.");
            });
            BatchDeployScheduleCommand = new RelayCommand(async _ => await ExecuteBatchDeployScheduleAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            BatchUnregisterScheduleCommand = new RelayCommand(async _ => await ExecuteBatchUnregisterScheduleAsync(), _ => !IsExecutingBatch && SelectedNodesCount > 0);
            ToggleDiagnosticsCommand = new RelayCommand(_ => IsDiagnosticsOpen = !IsDiagnosticsOpen);

            RefreshTelemetryCommand = new RelayCommand(async _ => await RefreshAllTelemetryAsync(), _ => !IsScanning);
            SelectAllNodesCommand = new RelayCommand(_ => SetAllSelection(true));
            DeselectAllNodesCommand = new RelayCommand(_ => SetAllSelection(false));
            AddCustomNodeCommand = new RelayCommand(param => AddCustomNode(param as string));

            // Single Node Quick Actions
            SingleNodeRestorePointCommand = new RelayCommand(async param => await ExecuteSingleNodeAsync(param as RemoteNodeItem, "CreateRestorePoint"), param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeQuickCleanCommand = new RelayCommand(async param => await ExecuteSingleNodeAsync(param as RemoteNodeItem, "QuickMaintenance", quickType: 0), param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeFreshHandoverCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 새 사용자 클린 초기화 경고",
                        "이 원격 PC의 이전 사용자·로그인 세션·자격증명을 즉시 초기화합니다.",
                        $"🚨 대상 정책: {SelectedHandoverPreset?.DisplayName ?? "이전 사용자+세션"}",
                        async () => await ExecuteFreshHandoverForNodesAsync(new[] { node }));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeRollbackCommand = new RelayCommand(async param => await ExecuteSingleNodeAsync(param as RemoteNodeItem, "Rollback"), param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeAccountPurgeCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 계정 & 세션 영구 파쇄 경고",
                        "원격 PC의 활성 로그인 세션, 브라우저 암호, 토큰 및 자격 증명을 즉시 삭제합니다.",
                        $"🔐 시나리오: {AccountPurgeScenario} (선행 프로세스 종료: {(TerminateProcessesBeforePurge ? "ON" : "OFF")})",
                        async () => await ExecuteSingleNodeAsync(node, "AccountPurge", accountPreset: AccountPurgeScenario, terminateProcesses: TerminateProcessesBeforePurge));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeProfileSyncCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 기본 프로필(Default) 복제 경고",
                        "원격 PC의 C:\\Users\\Default 시스템 템플릿을 덮어씁니다.",
                        "📁 신규 계정 상속용 Default 프로필 및 NTUSER.DAT 갱신",
                        async () => await ExecuteSingleNodeAsync(node, "ProfileSync"));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeBrowserResetCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 브라우저 공장 초기화 경고",
                        "원격 PC의 브라우저를 강제 종료하고 User Data 전체를 영구 삭제합니다.",
                        $"🌐 대상 브라우저: {BrowserResetTarget}",
                        async () => await ExecuteSingleNodeAsync(node, "BrowserFactoryReset", browserTarget: BrowserResetTarget));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeRebootCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 원격 강제 재부팅 경고",
                        "원격 PC의 실행 중인 모든 작업이 저장 없이 종료되고 즉시 재부팅됩니다.",
                        "⚡ 4-Tier 강제 재부팅 (/r /f /t 3)",
                        async () => await ExecuteSingleNodeAsync(node, "Reboot"));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            SingleNodeShutdownCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    RequestSingleNodeRiskWarning(
                        node,
                        "단일 노드 원격 강제 종료(전원 차단) 경고",
                        "원격 PC의 모든 앱이 강제 종료되고 전원이 꺼집니다. 전원 차단 후 원격 재접속이 불가능합니다.",
                        "🔌 4-Tier 강제 종료 (/s /f /t 3)",
                        async () => await ExecuteSingleNodeAsync(node, "Shutdown"));
                }
            }, param => !IsExecutingBatch && param is RemoteNodeItem);
            RemoveNodeCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem n)
                {
                    RemoteNodes.Remove(n);
                    NotifyCounts();
                    AddCommanderLog($"[Node 제거] {n.Name} ({n.IpAddress}) 관제 대시보드에서 제외됨");
                }
            });

            GenerateLocalPairingPinCommand = new RelayCommand(_ =>
            {
                var (pin, ttl) = ClusterSecurityVault.GeneratePairingPin(120);
                ActivePairingPin = pin;
                CommanderStatus = $"작업실 페어링 PIN 발급됨: {pin} ({ttl}초 유효)";
                AddCommanderLog($"[Zero-Config 페어링] 일회용 6자리 PIN 발급 완료: {pin} (유효시간 {ttl}초, TLS 채널 전용)");
            });

            PairRemoteNodeCommand = new RelayCommand(async param =>
            {
                if (param is RemoteNodeItem node && !string.IsNullOrWhiteSpace(RemotePairingPinInput))
                {
                    var res = await RemoteCommanderManager.Instance.PairWithNodeAsync(node.IpAddress, node.TlsPort, RemotePairingPinInput);
                    if (res.Success)
                    {
                        ClusterSecretKey = res.ClusterKey;
                        node.TlsThumbprint = res.TlsThumbprint;
                        node.TlsEnabled = true;
                        RemotePairingPinInput = string.Empty;
                        CommanderStatus = $"[{node.Name}] TLS 페어링 및 키 동기화 완료";
                        AddCommanderLog($"[페어링 성공] {node.Name} ({node.IpAddress}:{node.TlsPort}) TOFU 인증서 지문 고정 완료");
                    }
                    else
                    {
                        CommanderStatus = $"페어링 실패: {res.Message}";
                        AddCommanderLog($"[페어링 오류] {node.Name} -> {res.Message}");
                    }
                }
            });

            ResetNodeTrustCommand = new RelayCommand(param =>
            {
                if (param is RemoteNodeItem node)
                {
                    ClusterSecurityVault.ResetPinnedNodeCertificate(node.IpAddress, node.TlsPort);
                    node.TlsThumbprint = string.Empty;
                    AddCommanderLog($"[TOFU 초기화] {node.Name} ({node.IpAddress}:{node.TlsPort}) 고정 인증서 지문이 초기화되었습니다.");
                }
            });

            // Logging & File Auto-Save Commands (작업 log 기록 및 컴퓨터 자동 저장)
            OpenCommanderLogFolderCommand = new RelayCommand(_ =>
            {
                LoggerService.Instance.OpenLogFolder();
                AddCommanderLog($"[로그 탐색기] 컴퓨터 관제 로그 저장 폴더 열기: {LoggerService.Instance.GetLogDirectory()}");
            });

            ExportCommanderLogsCommand = new RelayCommand(_ =>
            {
                try
                {
                    string desktop = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
                    string targetFile = System.IO.Path.Combine(desktop, $"WinPurifyCommander_Log_{DateTime.Now:yyyyMMdd_HHmmss}.txt");
                    bool success = LoggerService.Instance.ExportLogs(targetFile, CommanderLogs, "WinPurify Central Commander Fleet Logs");
                    if (success)
                    {
                        AddCommanderLog($"[로그 내보내기] 관제 작업 로그를 바탕화면에 저장 완료: {System.IO.Path.GetFileName(targetFile)}");
                    }
                    else
                    {
                        AddCommanderLog("[로그 내보내기 오류] 로그 파일 저장 실패");
                    }
                }
                catch (Exception ex)
                {
                    AddCommanderLog($"[로그 내보내기 오류] {ex.Message}");
                }
            });

            ClearCommanderLogsCommand = new RelayCommand(_ =>
            {
                CommanderLogs.Clear();
                AddCommanderLog("[로그 초기화] 화면 상의 관제 로그 목록이 지워졌습니다. (컴퓨터 디스크 로그 파일은 영구 보존됨)");
            });

            ToggleAutoSaveLogsCommand = new RelayCommand(_ =>
            {
                AutoSaveLogs = !AutoSaveLogs;
            });

            // 기본 로컬 에이전트 서비스 로깅 바인딩 (수동 Opt-In 실행 전용 - 자동 시작 안 함)
            RemoteAgentService.Instance.LogOccurred += msg => AddCommanderLog(msg);

            IsAgentServerRunning = RemoteAgentService.Instance.IsRunning;
            CommanderStatus = IsPortableMode
                ? "포터블 모드: 원격 커맨더 명령 수신 비활성화됨 (송신 전용)"
                : "원격 관제 대기 중 (보안 에이전트는 수동 ON 시에만 수신)";
            InitialSeed();
        }

        private void InitialSeed()
        {
            try
            {
                var telemetry = RemoteAgentService.Instance.CollectCurrentTelemetry();
                string bestIp = RemoteAgentService.GetBestLocalIPv4Address();

                // 기본 감지 로컬 노드
                RemoteNodes.Add(new RemoteNodeItem
                {
                    Name = $"{Environment.MachineName} (로컬 호스트)",
                    IpAddress = "127.0.0.1",
                    Port = RemoteAgentService.DefaultTlsPort,
                    TlsPort = RemoteAgentService.DefaultTlsPort,
                    TlsEnabled = telemetry.TlsSupported,
                    TlsThumbprint = telemetry.TlsThumbprint,
                    GroupName = "관리자 콘솔 PC",
                    IsOnline = true,
                    CpuUsage = telemetry.CpuUsagePercent,
                    RamUsage = telemetry.RamUsagePercent,
                    RamText = telemetry.RamUsageText,
                    DiskText = telemetry.DiskFreeText,
                    OptimizationScore = telemetry.OptimizationScore,
                    AppliedRules = telemetry.AppliedRulesCount,
                    TotalRules = telemetry.TotalRulesCount,
                    LastSeen = IsPortableMode ? "포터블 로컬 (명령 수신 비활성화)" : (RemoteAgentService.Instance.IsRunning ? "TLS 보안 실행 중" : "로컬 대기 (에이전트 OFF)"),
                    IsSelected = false
                });

                if (IsPortableMode)
                {
                    AddCommanderLog($"[Commander v{AppEnvironment.AppVersion}] WinPurify Pro 중앙 관제 엔진 초기화 (포터블 송신 모드)");
                }
                else
                {
                    AddCommanderLog($"[Commander v{AppEnvironment.AppVersion}] WinPurify Pro 중앙 관제 엔진 초기화 완료 (TLS 1.3 + HMAC-SHA256, Opt-In 보안 수신기, IP: {bestIp})");
                }
            }
            catch (Exception ex)
            {
                // 로컬 호스트 기본 노드 수동 추가
                RemoteNodes.Add(new RemoteNodeItem
                {
                    Name = $"{Environment.MachineName} (로컬 호스트)",
                    IpAddress = "127.0.0.1",
                    Port = RemoteAgentService.DefaultTlsPort,
                    TlsPort = RemoteAgentService.DefaultTlsPort,
                    GroupName = "관리자 콘솔 PC",
                    IsOnline = true,
                    LastSeen = "로컬 실행 중",
                    IsSelected = false
                });
                AddCommanderLog($"[Commander 초기화 안내] 로컬 텔레메트리 기본값 적용 ({ex.Message})");
            }
        }

        public void ToggleAgentServer()
        {
            if (IsPortableMode)
            {
                CommanderStatus = "포터블 버전은 보안 정책상 원격 명령을 수신하지 않습니다. (정식 설치 필요)";
                AddCommanderLog("[보안 정책] 포터블 실행 파일은 원격 명령 수신을 지원하지 않습니다. 정식 설치 버전을 이용하세요.");
                return;
            }

            if (RemoteAgentService.Instance.IsRunning)
            {
                RemoteAgentService.Instance.StopAgent();
                IsAgentServerRunning = false;
                CommanderStatus = "로컬 보안 에이전트 수신 포트(TLS:9874)가 닫혔습니다.";
                AddCommanderLog("[Commander] 로컬 보안 에이전트 수신(TLS:9874) 중지됨");
            }
            else
            {
                RemoteAgentService.Instance.StartAgent();
                IsAgentServerRunning = RemoteAgentService.Instance.IsRunning;
                CommanderStatus = IsAgentServerRunning
                    ? "로컬 보안 에이전트 수신 활성화됨 (TLS:9874, UDP:9871)"
                    : "에이전트 시작 실패 (포트 점유 여부 확인 필요)";
                AddCommanderLog(IsAgentServerRunning
                    ? "[Commander] 로컬 보안 에이전트 수신(TLS:9874, UDP:9871) 시작됨"
                    : "[Commander] 로컬 보안 에이전트 수신 시작 실패");
            }
            OnPropertyChanged(nameof(AgentButtonText));
            OnPropertyChanged(nameof(AgentButtonBackground));
        }

        public async Task DiscoverNodesAsync()
        {
            if (IsScanning) return;
            IsScanning = true;
            CommanderStatus = "하이브리드 작업실 노드 탐색 중 (UDP 9871 + /24 서브넷 TLS 프로브)...";
            AddCommanderLog("[Discovery] UDP 9871 브로드캐스트 + 로컬 /24 서브넷 병렬 TLS:9874 하이브리드 스캔 개시...");

            try
            {
                var found = await RemoteCommanderManager.Instance.DiscoverLocalNodesAsync();
                foreach (var node in found)
                {
                    if (!RemoteNodes.Any(n => n.IpAddress == node.IpAddress && n.Port == node.Port))
                    {
                        RemoteNodes.Add(node);
                        AddCommanderLog($"[Discovery 발견] 새 노드 연결: {node.Name} ({node.IpAddress}:{node.TlsPort}, {node.SecurityBadge})");
                    }
                }

                await RefreshAllTelemetryAsync();
                CommanderStatus = $"하이브리드 탐색 완료 (총 {RemoteNodes.Count}대 등록됨)";
            }
            catch (Exception ex)
            {
                CommanderStatus = $"탐색 오류: {ex.Message}";
            }
            finally
            {
                IsScanning = false;
                NotifyCounts();
            }
        }

        public async Task RefreshAllTelemetryAsync()
        {
            foreach (var node in RemoteNodes.ToList())
            {
                var tel = await RemoteCommanderManager.Instance.FetchTelemetryAsync(node.IpAddress, node.Port, node.TlsPort);
                if (tel != null)
                {
                    node.IsOnline = true;
                    node.TlsEnabled = tel.TlsSupported;
                    if (tel.TlsPort > 0) node.TlsPort = tel.TlsPort;
                    if (!string.IsNullOrWhiteSpace(tel.TlsThumbprint)) node.TlsThumbprint = tel.TlsThumbprint;

                    if (!string.IsNullOrWhiteSpace(tel.ClientIp) && !tel.ClientIp.StartsWith("127.") && !tel.ClientIp.StartsWith("169.254."))
                    {
                        if (node.IpAddress.StartsWith("127.") || node.IpAddress.StartsWith("::1"))
                        {
                            node.IpAddress = tel.ClientIp;
                        }
                    }

                    node.CpuUsage = tel.CpuUsagePercent;
                    node.RamUsage = tel.RamUsagePercent;
                    node.RamText = tel.RamUsageText;
                    node.DiskText = tel.DiskFreeText;
                    node.OptimizationScore = tel.OptimizationScore;
                    node.AppliedRules = tel.AppliedRulesCount;
                    node.TotalRules = tel.TotalRulesCount;
                    node.LastSeen = tel.TlsSupported ? "TLS 1.3 동기화됨" : "응답 없음";
                }
                else
                {
                    node.LastSeen = "응답 대기";
                }
            }
            NotifyCounts();
        }

        private static string FormatTargetNodesSummary(IReadOnlyList<RemoteNodeItem> targets)
        {
            if (targets.Count == 0) return "선택된 온라인 노드 없음";
            var preview = string.Join(", ", targets.Take(4).Select(n => $"{n.Name} ({n.IpAddress})"));
            return targets.Count > 4
                ? $"대상 온라인 PC {targets.Count}대: {preview} 외 {targets.Count - 4}대"
                : $"대상 온라인 PC {targets.Count}대: {preview}";
        }

        private void OpenFleetRiskConfirmation(
            string title,
            string subtitle,
            string severityLabel,
            bool isCritical,
            IReadOnlyList<RemoteNodeItem> targets,
            IEnumerable<string> impactPoints,
            string safepointNotice,
            string ackLabel,
            string confirmButtonText,
            Func<Task> onConfirmed)
        {
            FleetRiskTitle = title;
            FleetRiskSubtitle = subtitle;
            FleetRiskSeverityLabel = severityLabel;
            FleetRiskHeaderBrush = isCritical ? "#450A0A" : "#451A03";
            FleetRiskBorderBrush = isCritical ? "#F43F5E" : "#F59E0B";
            FleetRiskTargetNodesSummary = FormatTargetNodesSummary(targets);
            FleetRiskSafepointNotice = safepointNotice;
            FleetRiskAckLabel = ackLabel;
            FleetRiskConfirmButtonText = confirmButtonText;

            FleetRiskImpactPoints.Clear();
            foreach (var p in impactPoints)
            {
                if (!string.IsNullOrWhiteSpace(p)) FleetRiskImpactPoints.Add(p);
            }

            IsFleetRiskAcknowledged = false;
            _pendingFleetRiskAction = onConfirmed;
            IsFleetRiskConfirmOpen = true;
            try { System.Media.SystemSounds.Exclamation.Play(); } catch { }
        }

        public void CancelFleetRiskModal()
        {
            _pendingFleetRiskAction = null;
            IsFleetRiskAcknowledged = false;
            IsFleetRiskConfirmOpen = false;
            AddCommanderLog("[안전 가드] 관리자가 원격 클러스터 고위험 명령 실행을 취소했습니다.");
        }

        public async Task ExecuteConfirmedFleetRiskAsync()
        {
            if (!IsFleetRiskAcknowledged || _pendingFleetRiskAction == null) return;
            var action = _pendingFleetRiskAction;
            _pendingFleetRiskAction = null;
            IsFleetRiskAcknowledged = false;
            IsFleetRiskConfirmOpen = false;
            await action();
        }

        private void RequestSingleNodeRiskWarning(
            RemoteNodeItem node,
            string title,
            string subtitle,
            string detailLine,
            Func<Task> action)
        {
            if (IsExecutingBatch) return;
            OpenFleetRiskConfirmation(
                title: title,
                subtitle: subtitle,
                severityLabel: "CRITICAL · 단일 원격 노드 실행",
                isCritical: true,
                targets: new[] { node },
                impactPoints: new[]
                {
                    $"🖥️ 대상 노드: {node.Name} ({node.IpAddress}:{node.TlsPort})",
                    detailLine,
                    "⚠️ 원격 명령은 TLS 1.3 채널로 즉시 하달되며 실행 중 작업 손실 또는 데이터 영구 삭제를 수반합니다."
                },
                safepointNotice: "🔒 실행 전 대상 노드의 작업 저장 상태 및 원격 접속 필요 여부를 반드시 확인하세요.",
                ackLabel: $"원격 PC '{node.Name}'에 대한 위 위험 작업을 즉시 실행함에 동의합니다.",
                confirmButtonText: "🚨 확인 후 원격 실행",
                onConfirmed: action);
        }

        public void RequestBatchFreshHandoverWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            var chosen = SelectedHandoverPreset ?? HandoverPresetList.FirstOrDefault();
            string label = chosen?.DisplayName ?? "이전 사용자+세션";
            bool isCustom = chosen?.IsCustom == true && chosen.CustomPreset != null;
            var mode = chosen?.BuiltInMode ?? HandoverPresetMode.PreviousUsersAndSessions;
            var opts = isCustom ? chosen!.CustomPreset!.ExecutionOptions : FreshHandoverService.GetDefaultExecutionOptions(mode);

            var points = new List<string>
            {
                $"🧹 적용 정책: [{label}] — 온라인 PC {targets.Count}대 동시 초기화",
                $"⚡ 잠금 프로세스 선종료: {(opts.TerminateProcesses ? "활성 (브라우저·메신저·IDE 강제 종료)" : "비활성")}",
                $"📶 Wi-Fi(WLAN) 소거: {(opts.IncludeWlanReset ? "포함 (무선 네트워크 연결 해제 주의!)" : "보존 (LAN/Wi-Fi 유지)")}",
                $"🛡️ 실행 전 세이프포인트 백업: {(opts.CreateSafepoint ? "ON" : "OFF")}"
            };

            OpenFleetRiskConfirmation(
                title: $"원격 일괄 클린 인수인계 배포 경고 ({targets.Count}대 PC)",
                subtitle: $"선택된 {targets.Count}대 온라인 PC의 이전 사용자 프로필, 로그인 세션 및 OS 흔적을 동시에 소거합니다.",
                severityLabel: $"CRITICAL · {targets.Count}대 원격 인수인계 소거",
                isCritical: true,
                targets: targets,
                impactPoints: points,
                safepointNotice: "⚠️ 경고: 삭제되는 이전 사용자 프로필과 저장된 계정 자격 증명·브라우저 데이터는 복구할 수 없습니다.",
                ackLabel: $"선택된 {targets.Count}대 PC에 대한 클린 환경 초기화 일괄 배포를 승인합니다.",
                confirmButtonText: $"🚨 {targets.Count}대 일괄 초기화 실행",
                onConfirmed: async () => await ExecuteFreshHandoverForNodesAsync(targets));
        }

        public async Task RequestBatchApplyPresetWithWarningAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            string preset = SelectedPreset ?? "Safe";
            if (!string.Equals(preset, "ZeroTrace", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(preset, "Deep", StringComparison.OrdinalIgnoreCase))
            {
                await ExecuteBatchApplyPresetAsync();
                return;
            }

            bool isZero = string.Equals(preset, "ZeroTrace", StringComparison.OrdinalIgnoreCase);
            OpenFleetRiskConfirmation(
                title: $"원격 클러스터 [{preset}] 고위험 프리셋 일괄 배포 경고",
                subtitle: isZero
                    ? "Zero-Trace 안티포렌식 프리셋은 모든 대상 PC의 계정·세션·쿠키·히스토리를 집중 삭제합니다."
                    : "Deep 프리셋은 고립 레지스트리, 업데이트 캐시, 시스템 진단 로그 등 심층 항목을 일괄 정화합니다.",
                severityLabel: isZero ? $"CRITICAL · Zero-Trace ({targets.Count}대)" : $"HIGH WARNING · Deep ({targets.Count}대)",
                isCritical: isZero,
                targets: targets,
                impactPoints: new[]
                {
                    $"📋 배포 프리셋: {preset} ({targets.Count}대 온라인 노드)",
                    isZero
                        ? "🚨 브라우저 세션·개인정보·보안 로그·덤프/휴지통/프리패치 등 포렌식 흔적이 일괄 삭제됩니다."
                        : "⚠️ 시스템 심층 캐시 및 고급 최적화 모듈이 원격 PC에 일괄 적용됩니다."
                },
                safepointNotice: "🛡️ 각 원격 노드에 Live Safepoint 레지스트리 백업이 생성되지만, 삭제된 파일·쿠키·세션은 복구되지 않습니다.",
                ackLabel: $"선택된 {targets.Count}대 PC에 [{preset}] 프리셋을 일괄 배포함을 확인했습니다.",
                confirmButtonText: $"확인 후 [{preset}] 배포",
                onConfirmed: async () => await ExecuteBatchApplyPresetAsync());
        }

        public void RequestBatchRebootWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 클러스터 강제 재부팅 경고 ({targets.Count}대 PC)",
                subtitle: "대상 PC에서 실행 중인 모든 프로그램이 저장 없이 강제 종료되고 3초 후 재부팅됩니다.",
                severityLabel: $"CRITICAL · 전원 제어 ({targets.Count}대 재부팅)",
                isCritical: true,
                targets: targets,
                impactPoints: new[]
                {
                    "⚡ 4-Tier SystemPower 엔진: shutdown.exe /r /f /t 0 및 커널 ExitWindowsEx 강제 재부팅",
                    "💥 저장하지 않은 문서·작업 파일이 즉시 유실될 수 있습니다."
                },
                safepointNotice: "ℹ️ 재부팅 완료 후 원격 에이전트 서비스/프로세스가 자동 복구되어야 다시 관제할 수 있습니다.",
                ackLabel: $"{targets.Count}대 PC의 즉시 강제 재부팅 및 미저장 작업 종료 위험을 확인했습니다.",
                confirmButtonText: $"🔄 {targets.Count}대 강제 재부팅",
                onConfirmed: async () => await ExecuteBatchRebootAsync());
        }

        public void RequestBatchShutdownWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 클러스터 전원 강제 종료 경고 ({targets.Count}대 PC)",
                subtitle: "대상 PC의 모든 앱이 강제 종료되고 전원이 완전히 차단됩니다.",
                severityLabel: $"CRITICAL · 전원 차단 ({targets.Count}대 종료)",
                isCritical: true,
                targets: targets,
                impactPoints: new[]
                {
                    "🔌 4-Tier SystemPower 엔진: shutdown.exe /s /f /t 0 및 EWX_SHUTDOWN 강제 전원 차단",
                    "🚫 전원 차단 이후에는 물리적으로 다시 켜기 전까지 Central Commander에서 재연결할 수 없습니다."
                },
                safepointNotice: "⚠️ 경고: 저장하지 않은 모든 작업이 손실되며 원격 관제 연결이 즉시 끊어집니다.",
                ackLabel: $"{targets.Count}대 PC의 전원 강제 차단에 동의합니다.",
                confirmButtonText: $"🔌 {targets.Count}대 강제 종료",
                onConfirmed: async () => await ExecuteBatchShutdownAsync());
        }

        public void RequestBatchZeroTraceResetWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"Zero-Trace 안티포렌식 일괄 초기화 경고 ({targets.Count}대 PC)",
                subtitle: "대상 PC 전체의 사용자 흔적, 브라우저 세션, 자격 증명, 이벤트 로그를 복구 불가능하게 소거합니다.",
                severityLabel: $"CRITICAL · Zero-Trace ({targets.Count}대)",
                isCritical: true,
                targets: targets,
                impactPoints: new[]
                {
                    "🚨 모든 브라우저 쿠키·암호·방문 기록·원격 데스크톱/탐색기 MRU·클라우드/메신저 토큰 파쇄",
                    "🔐 Windows 자격 증명 보관함(CredDeleteW) 및 보안 감사 로그 일괄 초기화"
                },
                safepointNotice: "💥 경고: Zero-Trace 초기화로 삭제된 자격 증명 및 파일은 절대 복구할 수 없습니다.",
                ackLabel: $"{targets.Count}대 PC의 Zero-Trace 영구 소거를 실행함에 동의합니다.",
                confirmButtonText: $"💥 {targets.Count}대 Zero-Trace 실행",
                onConfirmed: async () => await ExecuteBatchZeroTraceResetAsync());
        }

        public void RequestBatchAccountPurgeWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 클러스터 통합 계정 & 세션 영구 파쇄 경고 ({targets.Count}대 PC)",
                subtitle: "선택된 온라인 PC 전체에서 브라우저·메신저·개발자·Windows 자격증명 세션을 즉시 강제 로그아웃합니다.",
                severityLabel: $"CRITICAL · 원격 계정 파쇄 ({targets.Count}대)",
                isCritical: true,
                targets: targets,
                impactPoints: new[]
                {
                    $"🔐 정화 시나리오: {AccountPurgeScenario}",
                    $"⚡ 프로세스 선행 종료: {(TerminateProcessesBeforePurge ? "ON (Chrome/Edge/메신저/IDE 강제 종료)" : "OFF")}",
                    "💥 CredDeleteW 자격증명·토큰·SSH/Git/AI CLI 키·브라우저 저장 암호가 복구 불가 삭제됩니다."
                },
                safepointNotice: "⚠️ 실행 후 원격 PC의 모든 대상 앱에서 즉시 로그아웃되며 재로그인이 필요합니다.",
                ackLabel: $"{targets.Count}대 원격 PC의 계정 로그아웃 및 자격증명 영구 파쇄를 승인합니다.",
                confirmButtonText: $"⚡ {targets.Count}대 계정 정화 실행",
                onConfirmed: async () => await ExecuteBatchAccountPurgeAsync());
        }

        public void RequestBatchSyncDefaultProfileWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 Windows 기본 프로필(Default) 덮어쓰기 배포 경고 ({targets.Count}대)",
                subtitle: "대상 PC들의 C:\\Users\\Default 시스템 템플릿을 현재 구성으로 덮어씁니다.",
                severityLabel: $"HIGH RISK · Default 템플릿 복제 ({targets.Count}대)",
                isCritical: false,
                targets: targets,
                impactPoints: new[]
                {
                    "📁 각 원격 PC에서 새로 생성되는 모든 사용자 계정에 UI/테마/작업표시줄/탐색기 설정이 상속됩니다.",
                    $"💾 기존 Default_Backup_WinPurify 자동 백업: {(BackupDefaultProfile ? "ON (원본 백업 후 덮어쓰기)" : "OFF (백업 없이 덮어쓰기!)")}",
                    "🔐 완료 후 SYSTEM · Administrators · Users 최소 권한 SID ACL이 적용됩니다."
                },
                safepointNotice: BackupDefaultProfile
                    ? "🛡️ 순정 원본이 C:\\Users\\Default_Backup_WinPurify에 백업되므로 추후 롤백 복원이 가능합니다."
                    : "⚠️ 주의: 원본 백업 옵션이 꺼져 있어 기존 Default 템플릿을 롤백하지 못할 수 있습니다!",
                ackLabel: $"{targets.Count}대 원격 PC의 C:\\Users\\Default 템플릿 덮어쓰기를 확인했습니다.",
                confirmButtonText: $"📁 {targets.Count}대 프로필 복제 배포",
                onConfirmed: async () => await ExecuteBatchSyncDefaultProfileAsync());
        }

        public void RequestBatchRestoreDefaultProfileWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 Windows 기본 프로필(Default) 원본 롤백 경고 ({targets.Count}대)",
                subtitle: "대상 PC들의 Default 프로필을 백업본(Default_Backup_WinPurify)으로 덮어씁니다.",
                severityLabel: $"HIGH RISK · Default 원본 복원 ({targets.Count}대)",
                isCritical: false,
                targets: targets,
                impactPoints: new[]
                {
                    "↩️ Default_Backup_WinPurify → Default 복사 및 NTUSER.DAT·최소 권한 SID ACL 복원",
                    "⚠️ 현재 커스터마이징된 Default 템플릿 설정은 백업 시점으로 대체됩니다."
                },
                safepointNotice: "ℹ️ 이미 존재하는 사용자 계정에는 영향이 없으며 신규 생성 계정 템플릿만 복원됩니다.",
                ackLabel: $"{targets.Count}대 PC의 Default 프로필을 원본 백업으로 롤백함을 확인했습니다.",
                confirmButtonText: $"↩️ {targets.Count}대 원본 롤백 실행",
                onConfirmed: async () => await ExecuteBatchRestoreDefaultProfileAsync());
        }

        public void RequestBatchBrowserFactoryResetWithWarning()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            OpenFleetRiskConfirmation(
                title: $"원격 브라우저 공장 초기화 영구 삭제 경고 ({targets.Count}대 PC)",
                subtitle: "선택된 온라인 PC의 브라우저 프로세스를 강제 종료하고 User Data 전체를 완전히 삭제합니다.",
                severityLabel: $"CRITICAL · 브라우저 영구 초기화 ({targets.Count}대)",
                isCritical: true,
                targets: targets,
                impactPoints: new[]
                {
                    $"🌐 초기화 대상 브라우저: {BrowserResetTarget}",
                    "💥 북마크·저장된 비밀번호·확장 프로그램·쿠키·로그인 세션·암호화 키가 영구 파기됩니다.",
                    "⚡ 실행 중 브라우저가 저장 없이 강제 종료(/T)됩니다."
                },
                safepointNotice: "🚨 경고: 삭제된 브라우저 User Data와 북마크·저장 비밀번호는 절대 복구할 수 없습니다.",
                ackLabel: $"{targets.Count}대 PC의 브라우저 User Data 영구 소거 및 강제 종료에 동의합니다.",
                confirmButtonText: $"🌐 {targets.Count}대 공장 초기화 실행",
                onConfirmed: async () => await ExecuteBatchBrowserFactoryResetAsync());
        }

        public Task ExecuteBatchFreshHandoverAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            return ExecuteFreshHandoverForNodesAsync(targets);
        }

        private async Task ExecuteFreshHandoverForNodesAsync(IReadOnlyList<RemoteNodeItem> targets)
        {
            if (targets == null || targets.Count == 0 || IsExecutingBatch) return;

            var chosen = SelectedHandoverPreset ?? HandoverPresetList.FirstOrDefault();
            bool isCustom = chosen?.IsCustom == true && chosen.CustomPreset != null;
            var mode = chosen?.BuiltInMode ?? HandoverPresetMode.PreviousUsersAndSessions;
            var opts = isCustom
                ? chosen!.CustomPreset!.ExecutionOptions
                : FreshHandoverService.GetDefaultExecutionOptions(mode);

            string label = chosen?.DisplayName ?? "이전 사용자+세션";
            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 클린 인수인계 [{label}] 실행 중...";
            AddCommanderLog($"[Fleet Handover] {targets.Count}대 노드에 '{label}' 정책 배포 (WLAN={opts.IncludeWlanReset}, Explorer={opts.RestartExplorer}, QuickMaint={opts.RunQuickMaintenance}, SkipStartup={opts.SkipAutostartWipe})");

            var fleetSw = System.Diagnostics.Stopwatch.StartNew();
            try
            {
                var results = isCustom
                    ? await RemoteCommanderManager.Instance.BatchFreshHandoverAsync(
                        targets,
                        presetName: "PreviousUsersAndSessions",
                        terminateProcesses: opts.TerminateProcesses,
                        schedulePendingReboot: opts.SchedulePendingReboot,
                        includeWlanReset: opts.IncludeWlanReset,
                        dryRunOnly: false,
                        restartExplorerAfterReset: opts.RestartExplorer,
                        createSafepoint: opts.CreateSafepoint,
                        removePreviousProfiles: chosen!.CustomPreset!.RemovePreviousProfiles,
                        customPresetName: chosen.CustomPreset.Name,
                        customTargetDomains: chosen.CustomPreset.SelectedDomains.Select(d => d.ToString()).ToList(),
                        customTargetArtifactIds: chosen.CustomPreset.SelectedArtifactIds.ToList(),
                        runQuickMaintenance: opts.RunQuickMaintenance,
                        skipAutostartWipe: opts.SkipAutostartWipe)
                    : await RemoteCommanderManager.Instance.BatchFreshHandoverAsync(
                        targets,
                        presetName: mode.ToString(),
                        terminateProcesses: opts.TerminateProcesses,
                        schedulePendingReboot: opts.SchedulePendingReboot,
                        includeWlanReset: opts.IncludeWlanReset,
                        dryRunOnly: false,
                        restartExplorerAfterReset: opts.RestartExplorer,
                        createSafepoint: opts.CreateSafepoint,
                        runQuickMaintenance: opts.RunQuickMaintenance,
                        skipAutostartWipe: opts.SkipAutostartWipe);
                fleetSw.Stop();

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"클린 환경 인수인계 [{label}] 완료 (성공: {success}/{targets.Count}대)";
                var fleetEntries = new List<ExecutionReportItemEntry>();
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                    fleetEntries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"{res.Node.Name} ({res.Node.IpAddress})",
                        Category = "LAN Node",
                        Status = res.Response.Success ? "검증 완료" : "확인 필요",
                        EngineOrScope = $"TLS:{res.Node.TlsPort}",
                        DurationMs = res.Response.ExecutionTimeMs,
                        EstimatedBytes = res.Response.FreedBytes,
                        DetailNote = res.Response.Message
                    });
                }

                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromFleetBatch(
                    label,
                    dryRunOnly: false,
                    fleetEntries,
                    fleetSw.ElapsedMilliseconds));

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"클린 인수인계 실행 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 클린 인수인계 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchRestorePointAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 시스템 복원 지점 생성 및 보호 기능 활성화 명령 수행 중...";
            AddCommanderLog($"[Batch Action] {targets.Count}대 노드에 Windows 시스템 복원 지점 생성 (시스템 보호 비활성화 시 자동 활성화)");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchCreateRestorePointAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"일괄 복원지점 생성 완료 (성공: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    string icon = res.Response.Success ? "✅" : "⚠️";
                    LogNodeExecutionResult(res.Node, res.Response, $"{icon} ");
                }
            }
            catch (Exception ex)
            {
                CommanderStatus = $"복원지점 생성 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 복원지점 생성 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchQuickMaintenanceAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 C++ 고속 유지보수(휴지통/DNS/Temp) 일괄 실행 중...";
            AddCommanderLog($"[Batch Action] {targets.Count}대 노드에 통합 고속 하우스키핑 루틴 브로드캐스트 전송");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchQuickMaintenanceAsync(targets, 0);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"고속 유지보수 일괄 완료 (성공: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"고속 유지보수 실행 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 고속 유지보수 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchApplyPresetAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            string preset = SelectedPreset ?? "Safe";
            CommanderStatus = $"선택된 {targets.Count}대 PC에 [{preset}] 프리셋 일괄 배포 중...";
            AddCommanderLog($"[Batch Action] {targets.Count}대 노드에 [{preset}] 최적화 프로필 패키지 배포 명령 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchApplyPresetAsync(targets, preset);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"[{preset}] 프리셋 일괄 배포 완료 (성공: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"프리셋 배포 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 프리셋 배포 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchFlushDnsAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 DNS 캐시 플러시 & 네트워크 갱신 중...";
            AddCommanderLog($"[Batch Action] {targets.Count}대 노드에 DNS 캐시 초기화 및 Winsock 소켓 갱신 전송");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchFlushDnsAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"DNS 플러시 완료 (성공: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }
            }
            catch (Exception ex)
            {
                CommanderStatus = $"DNS 플러시 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] DNS 플러시 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchDiagnosticsAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC 상태 및 무결성 자가진단 수행 중...";
            AddCommanderLog($"[Batch Action] {targets.Count}대 노드에 헬스체크 및 51개 정밀 모듈 무결성 점검 요청");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchRunDiagnosticsAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"원격 자가진단 완료 (성공: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"원격 자가진단 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 원격 자가진단 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchRebootAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 원격 강제 재부팅 명령 전송 중...";
            AddCommanderLog($"[Batch Action 긴급] {targets.Count}대 노드에 4-Tier 시스템 강제 재부팅(/r /f /t 3) 명령 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchRebootAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"원격 강제 재부팅 명령 하달 완료 (전송: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }
            }
            catch (Exception ex)
            {
                CommanderStatus = $"원격 재부팅 전송 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 원격 재부팅 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteBatchShutdownAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (!targets.Any() || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 원격 강제 시스템 종료 명령 전송 중...";
            AddCommanderLog($"[Batch Action 긴급] {targets.Count}대 노드에 4-Tier 시스템 강제 종료(/s /f /t 3) 명령 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchShutdownAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"원격 강제 시스템 종료 명령 하달 완료 (전송: {success}/{targets.Count}대)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }
            }
            catch (Exception ex)
            {
                CommanderStatus = $"원격 종료 전송 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 원격 종료 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchRollbackAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC 세이프포인트(백업 레지스트리) 원격 롤백 실행 중...";
            AddCommanderLog($"[Fleet Action] {targets.Count}개 노드 대상 최신 세이프포인트 1-Click 롤백 복원 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchRollbackSafepointAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"세이프포인트 롤백 완료 ({success}/{targets.Count}대 복원 성공)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"세이프포인트 롤백 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 세이프포인트 롤백 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchZeroTraceResetAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC Zero-Trace 안티포렌식 완전 초기화 배포 중...";
            AddCommanderLog($"[Fleet Action] {targets.Count}개 노드 대상 Zero-Trace 완전 초기화(흔적/자격증명/세션 영구 소거) 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchZeroTraceResetAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"Zero-Trace 완전 초기화 완료 ({success}/{targets.Count}대 적용 성공)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"Zero-Trace 초기화 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] Zero-Trace 초기화 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchAccountPurgeAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            try
            {
                string scenarioName = AccountPurgeScenario.ToLowerInvariant() switch
                {
                    "workplace" => "사무실/업무 PC 반납 (Workplace)",
                    "full" => "PC 양도 / 판매 (Zero-Trace 전체)",
                    "public" => "공용 PC / PC방 이용 후 정리 (Public)",
                    "developer" => "개발자 / 보안 점검 (Developer)",
                    _ => AccountPurgeScenario
                };

                CommanderStatus = $"선택된 {targets.Count}대 PC 통합 계정 & 세션 토큰 원격 정화 배포 중 ({scenarioName})...";
                AddCommanderLog($"[Fleet Action] {targets.Count}개 노드 대상 계정·세션 정화 하달 (시나리오: {scenarioName}, 프로세스 사전종료: {(TerminateProcessesBeforePurge ? "ON" : "OFF")})");

                var fleetSw = Stopwatch.StartNew();
                var results = await RemoteCommanderManager.Instance.BatchPurgeAccountSessionsAsync(
                    targets,
                    AccountPurgeScenario,
                    TerminateProcessesBeforePurge);
                fleetSw.Stop();

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"계정 & 세션 토큰 정화 완료 ({success}/{targets.Count}대 적용 성공)";
                var entries = new List<ExecutionReportItemEntry>();
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"{res.Node.Name} ({res.Node.IpAddress})",
                        Category = "AccountPurge",
                        Status = res.Response.Success ? "완료" : "실패",
                        EngineOrScope = $"TLS:{res.Node.TlsPort}",
                        DurationMs = res.Response.ExecutionTimeMs,
                        EstimatedBytes = 0,
                        DetailNote = res.Response.Message
                    });
                }

                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromFleetSpecialOp(
                    $"원격 계정 & 세션 정화 ({scenarioName})",
                    $"AccountPurge:{AccountPurgeScenario}",
                    $"선행 종료: {(TerminateProcessesBeforePurge ? "ON" : "OFF")} · TLS 9874 Challenge Nonce",
                    entries,
                    fleetSw.ElapsedMilliseconds));

                _accountPurgeSnapshot = null;
                _specialOpsSnapshot = null;
                IsAccountPurgeModalOpen = false;
                IsSpecialOpsModalOpen = false;
                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"계정 & 세션 정화 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 계정 정화 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchSyncDefaultProfileAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC에 Windows 기본 프로필(Default) 덮어쓰기 복제 배포 중...";
            AddCommanderLog($"[Fleet Action] {targets.Count}개 노드 대상 Windows 기본 프로필(Default) 복제 배포 하달 (기존 원본 백업: {(BackupDefaultProfile ? "ON" : "OFF")})");

            var fleetSw = Stopwatch.StartNew();
            try
            {
                var results = await RemoteCommanderManager.Instance.BatchSyncDefaultProfileAsync(targets, BackupDefaultProfile);
                fleetSw.Stop();

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"기본 프로필 복제 완료 ({success}/{targets.Count}대 배포 성공)";
                var entries = new List<ExecutionReportItemEntry>();
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"{res.Node.Name} ({res.Node.IpAddress})",
                        Category = "DefaultProfileSync",
                        Status = res.Response.Success ? "완료" : "실패",
                        EngineOrScope = $"TLS:{res.Node.TlsPort}",
                        DurationMs = res.Response.ExecutionTimeMs,
                        EstimatedBytes = 0,
                        DetailNote = res.Response.Message
                    });
                }

                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromFleetSpecialOp(
                    "원격 기본 프로필(Default) 복제 배포",
                    "DefaultProfileSync",
                    $"순정 백업 생성: {(BackupDefaultProfile ? "ON" : "OFF")} · SID 최소 권한 ACL 적용",
                    entries,
                    fleetSw.ElapsedMilliseconds));

                _specialOpsSnapshot = null;
                IsSpecialOpsModalOpen = false;
                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"기본 프로필 복제 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 기본 프로필 복제 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchRestoreDefaultProfileAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC의 순정 Windows 기본 프로필(Default_Backup_WinPurify) 원격 롤백 복원 중...";
            AddCommanderLog($"[Fleet Action] {targets.Count}개 노드 대상 Default_Backup_WinPurify 원본 롤백 복원 하달");

            var fleetSw = Stopwatch.StartNew();
            try
            {
                var results = await RemoteCommanderManager.Instance.BatchRestoreDefaultProfileAsync(targets);
                fleetSw.Stop();

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"기본 프로필 원본 복원 완료 ({success}/{targets.Count}대 복원 성공)";
                var entries = new List<ExecutionReportItemEntry>();
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"{res.Node.Name} ({res.Node.IpAddress})",
                        Category = "DefaultProfileRestore",
                        Status = res.Response.Success ? "완료" : "실패",
                        EngineOrScope = $"TLS:{res.Node.TlsPort}",
                        DurationMs = res.Response.ExecutionTimeMs,
                        EstimatedBytes = 0,
                        DetailNote = res.Response.Message
                    });
                }

                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromFleetSpecialOp(
                    "원격 기본 프로필(Default) 원본 롤백 복원",
                    "DefaultProfileRestore",
                    "Default_Backup_WinPurify → Default 복원 · SID 최소 권한 ACL",
                    entries,
                    fleetSw.ElapsedMilliseconds));

                _specialOpsSnapshot = null;
                IsSpecialOpsModalOpen = false;
                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"기본 프로필 복원 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 기본 프로필 복원 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchBrowserFactoryResetAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            var fleetSw = Stopwatch.StartNew();
            try
            {
                string bTargetName = BrowserResetTarget.ToLowerInvariant() switch
                {
                    "all" => "전체 브라우저 (Chrome, Edge, Whale, Brave, Firefox)",
                    "chrome" => "Google Chrome",
                    "edge" => "Microsoft Edge",
                    "whale" => "Naver Whale",
                    "brave" => "Brave Browser",
                    "firefox" => "Mozilla Firefox",
                    _ => BrowserResetTarget
                };

                CommanderStatus = $"선택된 {targets.Count}대 PC에 브라우저 공장 초기화({bTargetName}) 배포 중...";
                AddCommanderLog($"[Fleet Action 경고] {targets.Count}개 노드 대상 브라우저 공장 초기화 하달 ({bTargetName} 프로필 영구 소거)");

                var results = await RemoteCommanderManager.Instance.BatchBrowserFactoryResetAsync(targets, BrowserResetTarget);
                fleetSw.Stop();

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"브라우저 공장 초기화 완료 ({success}/{targets.Count}대 초기화 성공)";
                var entries = new List<ExecutionReportItemEntry>();
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                    entries.Add(new ExecutionReportItemEntry
                    {
                        Title = $"{res.Node.Name} ({res.Node.IpAddress})",
                        Category = "BrowserFactoryReset",
                        Status = res.Response.Success ? "완료" : "실패",
                        EngineOrScope = bTargetName,
                        DurationMs = res.Response.ExecutionTimeMs,
                        EstimatedBytes = 0,
                        DetailNote = res.Response.Message
                    });
                }

                ResultsReporterService.AddAndSaveReport(ResultsReporterService.CreateFromFleetSpecialOp(
                    $"원격 브라우저 공장 초기화 ({bTargetName})",
                    $"BrowserFactoryReset:{BrowserResetTarget}",
                    "분리된 프로세스 그룹 안전 종료 + Roaming/StartMenu/User Data 완전 소거",
                    entries,
                    fleetSw.ElapsedMilliseconds));

                _specialOpsSnapshot = null;
                IsSpecialOpsModalOpen = false;
                await RefreshAllTelemetryAsync();
            }
            catch (Exception ex)
            {
                CommanderStatus = $"브라우저 공장 초기화 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 브라우저 공장 초기화 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchDeployScheduleAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            try
            {
                string dayStr = ScheduleDay switch { 1 => "월요일", 2 => "화요일", 3 => "수요일", 4 => "목요일", 5 => "금요일", 6 => "토요일", _ => "일요일" };
                string freqStr = ScheduleFrequency.Equals("DAILY", StringComparison.OrdinalIgnoreCase) ? "매일" : $"매주 {dayStr}";
                
                CommanderStatus = $"선택된 {targets.Count}대 PC에 주간 자동 스케줄러 일괄 배포 중...";
                AddCommanderLog($"[Fleet Schedule] {targets.Count}대 노드 대상 자동 스케줄러 배포 하달 ({freqStr} {ScheduleHour:D2}:{ScheduleMinute:D2}, 프로필: {ScheduleProfile})");

                var results = await RemoteCommanderManager.Instance.BatchConfigureScheduleAsync(
                    targets,
                    ScheduleFrequency,
                    ScheduleDay,
                    ScheduleHour,
                    ScheduleMinute,
                    ScheduleProfile,
                    ScheduleAutoTrimRam);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"주간 스케줄러 일괄 배포 완료 ({success}/{targets.Count}대 등록 성공)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                _scheduleSnapshot = null;
                IsScheduleModalOpen = false;
            }
            catch (Exception ex)
            {
                CommanderStatus = $"스케줄러 배포 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 스케줄러 배포 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        private async Task ExecuteBatchUnregisterScheduleAsync()
        {
            var targets = RemoteNodes.Where(n => n.IsSelected && n.IsOnline).ToList();
            if (targets.Count == 0 || IsExecutingBatch) return;

            IsExecutingBatch = true;
            CommanderStatus = $"선택된 {targets.Count}대 PC 자동 스케줄러 등록 일괄 해제 중...";
            AddCommanderLog($"[Fleet Schedule] {targets.Count}대 노드 대상 스케줄러 작업 일괄 삭제 하달");

            try
            {
                var results = await RemoteCommanderManager.Instance.BatchUnregisterScheduleAsync(targets);

                int success = results.Count(r => r.Response.Success);
                CommanderStatus = $"스케줄러 일괄 등록 해제 완료 ({success}/{targets.Count}대 해제 성공)";
                foreach (var res in results)
                {
                    UpdateNodeDiagnostics(res.Node, res.Response);
                    LogNodeExecutionResult(res.Node, res.Response);
                }

                _scheduleSnapshot = null;
                IsScheduleModalOpen = false;
            }
            catch (Exception ex)
            {
                CommanderStatus = $"스케줄러 해제 중 오류: {ex.Message}";
                AddCommanderLog($"[오류] 스케줄러 해제 예외: {ex.Message}");
            }
            finally
            {
                IsExecutingBatch = false;
            }
        }

        public async Task ExecuteSingleNodeAsync(
            RemoteNodeItem? node,
            string commandType,
            string? presetName = null,
            int quickType = 0,
            string? accountPreset = "workplace",
            bool terminateProcesses = true,
            string? browserTarget = "all",
            bool includeWlanReset = false)
        {
            if (node == null || IsExecutingBatch) return;

            AddCommanderLog($"[Single Action] 노드 [{node.Name}] ({node.IpAddress})에 개별 명령 전송: {commandType}");
            CommanderStatus = $"[{node.Name}]에 {commandType} 명령 전송 중...";

            var resp = await RemoteCommanderManager.Instance.SendSingleNodeCommandAsync(
                node,
                commandType,
                presetName,
                quickType,
                accountPreset,
                terminateProcesses,
                browserTarget,
                includeWlanReset);

            UpdateNodeDiagnostics(node, resp);

            if (resp.Success)
            {
                CommanderStatus = $"[{node.Name}] 명령 실행 성공: {resp.Message}";
                LogNodeExecutionResult(node, resp);
            }
            else
            {
                CommanderStatus = $"[{node.Name}] 오류: {resp.Message}";
                LogNodeExecutionResult(node, resp, "[오류] ");
            }

            // 개별 텔레메트리 갱신 (TLS 포트 전달)
            var tel = await RemoteCommanderManager.Instance.FetchTelemetryAsync(node.IpAddress, node.Port, node.TlsPort);
            if (tel != null)
            {
                node.CpuUsage = tel.CpuUsagePercent;
                node.RamUsage = tel.RamUsagePercent;
                node.RamText = tel.RamUsageText;
                node.DiskText = tel.DiskFreeText;
                node.OptimizationScore = tel.OptimizationScore;
            }
        }

        public void AddCustomNode(string? input)
        {
            if (string.IsNullOrWhiteSpace(input)) input = "192.168.1.100";
            input = input.Trim();

            string host = input;
            int port = RemoteAgentService.DefaultTlsPort;

            if (input.Contains(':'))
            {
                var parts = input.Split(':');
                host = parts[0];
                if (parts.Length > 1 && int.TryParse(parts[1], out int p)) port = p;
            }

            // 호스트명이 입력된 경우 실제 IPv4 주소 자동 해석
            string resolvedIp = host;
            try
            {
                if (!IPAddress.TryParse(host, out _))
                {
                    var addresses = Dns.GetHostAddresses(host);
                    var ipv4 = addresses.FirstOrDefault(a => a.AddressFamily == AddressFamily.InterNetwork);
                    if (ipv4 != null)
                    {
                        resolvedIp = ipv4.ToString();
                        AddCommanderLog($"[DNS 해석] 호스트 '{host}' -> 정확한 IPv4: {resolvedIp}");
                    }
                }
            }
            catch { }

            RemoteNodes.Add(new RemoteNodeItem
            {
                Name = $"PC-{host.ToUpperInvariant()}",
                IpAddress = resolvedIp,
                Port = port,
                TlsPort = port,
                GroupName = "수동 등록 PC",
                IsOnline = true,
                CpuUsage = 0,
                RamUsage = 0,
                RamText = "조회 대기",
                DiskText = "조회 대기",
                OptimizationScore = 100,
                LastSeen = "수동 추가됨",
                IsSelected = false
            });
            AddCommanderLog($"[Node 추가] PC 노드 등록 완료 ({resolvedIp}:{port} TLS)");
            NotifyCounts();
        }

        private void SetAllSelection(bool isSelected)
        {
            foreach (var node in RemoteNodes)
            {
                node.IsSelected = isSelected;
            }
            NotifyCounts();
        }

        public void AddCommanderLog(string msg)
        {
            // 1. 컴퓨터 디스크 파일에 실시간 자동 저장
            if (AutoSaveLogs)
            {
                LoggerService.Instance.LogCommander(msg);
            }

            string entry = $"[{DateTime.Now:HH:mm:ss}] {msg}";

            var dispatcher = System.Windows.Application.Current?.Dispatcher;
            if (dispatcher == null || dispatcher.HasShutdownStarted || dispatcher.HasShutdownFinished)
            {
                return;
            }

            if (!dispatcher.CheckAccess())
            {
                dispatcher.BeginInvoke(() =>
                {
                    CommanderLogs.Insert(0, entry);
                    if (CommanderLogs.Count > 120) CommanderLogs.RemoveAt(CommanderLogs.Count - 1);
                });
            }
            else
            {
                CommanderLogs.Insert(0, entry);
                if (CommanderLogs.Count > 120) CommanderLogs.RemoveAt(CommanderLogs.Count - 1);
            }
        }

        private void NotifyCounts()
        {
            OnPropertyChanged(nameof(OnlineNodesCount));
            OnPropertyChanged(nameof(SelectedNodesCount));
            OnPropertyChanged(nameof(TotalNodesCount));
        }

        private void UpdateNodeDiagnostics(RemoteNodeItem node, CommandResponseDto resp)
        {
            node.HandshakeLatencyMs = resp.HandshakeLatencyMs;
            node.LastAuthErrorPoint = resp.AuthErrorPoint ?? "None";
            node.LastAuthCategory = resp.AuthCategory ?? "None";
            node.LastIsolationMode = resp.IsolationMode ?? string.Empty;
            node.LastSafetyBlockCount = resp.SafetyBlocks?.Count ?? 0;
            node.LastStepLogSummary = (resp.StepLogs != null && resp.StepLogs.Count > 0)
                ? $"{resp.StepLogs.Count}단계 ({string.Join(" → ", resp.StepLogs.Take(3))})"
                : string.Empty;
        }

        private void LogNodeExecutionResult(RemoteNodeItem node, CommandResponseDto resp, string prefix = "")
        {
            string iso = !string.IsNullOrWhiteSpace(resp.IsolationMode)
                ? (resp.WorkerPid > 0 ? $" | 격리: {resp.IsolationMode}, PID={resp.WorkerPid}" : $" | 격리: {resp.IsolationMode}")
                : string.Empty;
            AddCommanderLog($"  └ {prefix}[{node.Name}] {resp.Message} ({resp.ExecutionTimeMs}ms){iso}");

            if (resp.SafetyBlocks != null && resp.SafetyBlocks.Count > 0)
            {
                foreach (var block in resp.SafetyBlocks)
                {
                    AddCommanderLog($"      [안전차단] {block}");
                }
            }

            if (resp.StepLogs != null && resp.StepLogs.Count > 0)
            {
                foreach (var step in resp.StepLogs)
                {
                    AddCommanderLog($"      [단계] {step}");
                }
            }

            if (!string.IsNullOrWhiteSpace(resp.FailureDiagnosis))
            {
                AddCommanderLog($"      [오류진단] {resp.FailureDiagnosis}");
            }
        }

        public event System.ComponentModel.PropertyChangedEventHandler? PropertyChanged;
        protected void OnPropertyChanged([System.Runtime.CompilerServices.CallerMemberName] string? propertyName = null)
        {
            PropertyChanged?.Invoke(this, new System.ComponentModel.PropertyChangedEventArgs(propertyName));
        }
    }
}
