using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Microsoft.Win32;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public partial class MainViewModel
    {
        private string _activeWorkspace = "Handover"; // "Handover" | "Modules"
        public string ActiveWorkspace
        {
            get => _activeWorkspace;
            set
            {
                if (_activeWorkspace != value)
                {
                    _activeWorkspace = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsHandoverWorkspace));
                    OnPropertyChanged(nameof(IsModulesWorkspace));
                    OnPropertyChanged(nameof(ActiveModuleCategoryHighlight));
                }
            }
        }

        public bool IsHandoverWorkspace => string.Equals(_activeWorkspace, "Handover", StringComparison.OrdinalIgnoreCase);
        public bool IsModulesWorkspace => string.Equals(_activeWorkspace, "Modules", StringComparison.OrdinalIgnoreCase);

        public ObservableCollection<DetectedUserProfile> HandoverProfiles { get; } = new();
        public ObservableCollection<DetectedSessionArtifact> HandoverArtifacts { get; } = new();
        public ObservableCollection<DetectedSessionArtifact> FilteredHandoverArtifacts { get; } = new();
        public ObservableCollection<HandoverExclusionRule> HandoverExclusions { get; } = new();
        public ObservableCollection<CustomHandoverPreset> CustomHandoverPresets { get; } = new();
        public ObservableCollection<HandoverReadinessCheck> HandoverReadinessChecks { get; } = new();
        public ObservableCollection<string> HandoverLiveLogs { get; } = new();

        private HandoverScanPhase _handoverPhase = HandoverScanPhase.Idle;
        public HandoverScanPhase HandoverPhase
        {
            get => _handoverPhase;
            set
            {
                if (_handoverPhase != value)
                {
                    _handoverPhase = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsHandoverScanning));
                    OnPropertyChanged(nameof(IsHandoverPurging));
                    OnPropertyChanged(nameof(IsHandoverBusy));
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanConfirmStartUpdate));
                    OnPropertyChanged(nameof(IsBusyWarningForUpdate));
                }
            }
        }

        public bool IsHandoverScanning => _handoverPhase == HandoverScanPhase.Scanning;
        public bool IsHandoverPurging => _handoverPhase == HandoverScanPhase.Purging;
        public bool IsHandoverBusy => IsHandoverScanning || IsHandoverPurging;

        private bool _hasUserAppliedHandoverPreset;
        private string? _activeCustomPresetId;
        private string? _activeCustomPresetName;

        private HandoverPresetMode _handoverPreset = HandoverPresetMode.PreviousUsersAndSessions;
        public HandoverPresetMode HandoverPreset
        {
            get => _handoverPreset;
            set
            {
                if (_handoverPreset != value)
                {
                    _handoverPreset = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(ActiveHandoverPolicySummary));
                }
            }
        }

        private CustomHandoverPreset? _selectedCustomPreset;
        public CustomHandoverPreset? SelectedCustomPreset
        {
            get => _selectedCustomPreset;
            set
            {
                if (_selectedCustomPreset != value)
                {
                    _selectedCustomPreset = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasSelectedCustomPreset));
                }
            }
        }

        public bool HasSelectedCustomPreset => _selectedCustomPreset != null;

        private bool _isCustomPresetBarOpen;
        public bool IsCustomPresetBarOpen
        {
            get => _isCustomPresetBarOpen;
            set { if (_isCustomPresetBarOpen != value) { _isCustomPresetBarOpen = value; OnPropertyChanged(); } }
        }

        private string _customPresetNameInput = string.Empty;
        public string CustomPresetNameInput
        {
            get => _customPresetNameInput;
            set { if (_customPresetNameInput != value) { _customPresetNameInput = value; OnPropertyChanged(); } }
        }

        private string _customPresetDescInput = string.Empty;
        public string CustomPresetDescInput
        {
            get => _customPresetDescInput;
            set { if (_customPresetDescInput != value) { _customPresetDescInput = value; OnPropertyChanged(); } }
        }

        public string ActiveHandoverPolicySummary
        {
            get
            {
                string title;
                if (!string.IsNullOrWhiteSpace(_activeCustomPresetName))
                {
                    title = $"사용자 정의: {_activeCustomPresetName}";
                }
                else
                {
                    title = FreshHandoverService.GetPresetDescriptor(HandoverPreset).Title;
                }

                string wlan = HandoverIncludeWlanReset ? "Wi-Fi 소거" : "Wi-Fi 유지";
                string explorer = HandoverRestartExplorer ? "Explorer 재시작" : "셸 유지";
                string startup = HandoverSkipAutostartWipe ? "Startup 보존" : "Startup 정리";
                string quickMaint = HandoverRunQuickMaintenance ? "Temp·휴지통 정리" : "Temp 생략";
                string remote = HandoverTeardownRemoteAgent ? "원격서비스 철수" : "원격서비스 유지";
                string safe = HandoverCreateSafepoint ? "세이프포인트 ON" : "세이프포인트 OFF";
                string logoffDisc = HandoverLogoffDisconnectedSessions ? "타세션 로그오프" : "타세션 유지";
                string vss = HandoverCreateSystemRestorePoint ? " · VSS복원지점 ON" : "";
                return $"활성 정책: {title}  ·  {safe}  ·  {wlan}  ·  {explorer}  ·  {startup}  ·  {quickMaint}  ·  {logoffDisc}  ·  {remote}{vss}";
            }
        }

        private string _handoverDomainFilter = "All";
        public string HandoverDomainFilter
        {
            get => _handoverDomainFilter;
            set
            {
                if (_handoverDomainFilter != value)
                {
                    _handoverDomainFilter = value;
                    OnPropertyChanged();
                    FilterHandoverArtifacts();
                }
            }
        }

        private string _handoverSearchQuery = string.Empty;
        public string HandoverSearchQuery
        {
            get => _handoverSearchQuery;
            set
            {
                if (_handoverSearchQuery != value)
                {
                    _handoverSearchQuery = value;
                    OnPropertyChanged();
                    FilterHandoverArtifacts();
                }
            }
        }

        private string _handoverStatusBanner = "앱 기동 중: 이전 사용자 프로필 및 로그인 세션을 자동 탐지하고 있습니다...";
        public string HandoverStatusBanner
        {
            get => _handoverStatusBanner;
            set { if (_handoverStatusBanner != value) { _handoverStatusBanner = value; OnPropertyChanged(); } }
        }

        private int _handoverProgressPercent;
        public int HandoverProgressPercent
        {
            get => _handoverProgressPercent;
            set { if (_handoverProgressPercent != value) { _handoverProgressPercent = value; OnPropertyChanged(); } }
        }

        private string _handoverCurrentStepText = "대기 중";
        public string HandoverCurrentStepText
        {
            get => _handoverCurrentStepText;
            set { if (_handoverCurrentStepText != value) { _handoverCurrentStepText = value; OnPropertyChanged(); } }
        }

        private bool _isHandoverConfirmModalOpen;
        public bool IsHandoverConfirmModalOpen
        {
            get => _isHandoverConfirmModalOpen;
            set
            {
                if (_isHandoverConfirmModalOpen != value)
                {
                    _isHandoverConfirmModalOpen = value;
                    if (!value) IsHandoverRiskAcknowledged = false;
                    OnPropertyChanged();
                }
            }
        }

        private bool _isHandoverRiskAcknowledged;
        public bool IsHandoverRiskAcknowledged
        {
            get => _isHandoverRiskAcknowledged;
            set
            {
                if (_isHandoverRiskAcknowledged != value)
                {
                    _isHandoverRiskAcknowledged = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanExecuteConfirmedHandover));
                    CommandManager.InvalidateRequerySuggested();
                }
            }
        }

        public bool NeedsHandoverRiskAck =>
            SelectedHandoverProfilesCount > 0 ||
            HandoverIncludeWlanReset ||
            DryRunTargetsCount > 0 ||
            HandoverPreset == HandoverPresetMode.FullMachineReset ||
            HandoverPreset == HandoverPresetMode.ResaleFactoryClean;

        public bool CanExecuteConfirmedHandover => !IsHandoverBusy && (!NeedsHandoverRiskAck || IsHandoverRiskAcknowledged);

        public string HandoverRiskWarningBanner
        {
            get
            {
                var parts = new List<string>();
                if (SelectedHandoverProfilesCount > 0)
                    parts.Add($"이전 사용자 프로필 {SelectedHandoverProfilesCount}개 영구 삭제(Win32 DeleteProfile)");
                if (DryRunTargetsCount > 0)
                    parts.Add($"총 {DryRunTargetsCount}건의 로그인·토큰·환경 흔적 소거");
                if (HandoverIncludeWlanReset)
                    parts.Add("저장된 Wi-Fi(WLAN) 프로파일 초기화");
                if (HandoverTerminateProcesses)
                    parts.Add("잠금 프로세스 강제 종료");
                if (parts.Count == 0)
                    parts.Add("선택한 세션 및 OS 흔적 소거");
                return $"⚠️ 영구 영향 범위: {string.Join(" · ", parts)}. (삭제된 사용자 데이터·자격증명은 복구할 수 없습니다)";
            }
        }

        private bool _handoverCreateSafepoint = true;
        public bool HandoverCreateSafepoint
        {
            get => _handoverCreateSafepoint;
            set { if (_handoverCreateSafepoint != value) { _handoverCreateSafepoint = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverTerminateProcesses = true;
        public bool HandoverTerminateProcesses
        {
            get => _handoverTerminateProcesses;
            set { if (_handoverTerminateProcesses != value) { _handoverTerminateProcesses = value; OnPropertyChanged(); } }
        }

        private bool _handoverSchedulePendingReboot = true;
        public bool HandoverSchedulePendingReboot
        {
            get => _handoverSchedulePendingReboot;
            set { if (_handoverSchedulePendingReboot != value) { _handoverSchedulePendingReboot = value; OnPropertyChanged(); } }
        }

        private bool _handoverIncludeWlanReset = true;
        public bool HandoverIncludeWlanReset
        {
            get => _handoverIncludeWlanReset;
            set
            {
                if (_handoverIncludeWlanReset != value)
                {
                    _handoverIncludeWlanReset = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(ActiveHandoverPolicySummary));
                    OnPropertyChanged(nameof(NeedsHandoverRiskAck));
                    OnPropertyChanged(nameof(CanExecuteConfirmedHandover));
                    OnPropertyChanged(nameof(HandoverRiskWarningBanner));
                }
            }
        }

        private bool _handoverRestartExplorer = true;
        public bool HandoverRestartExplorer
        {
            get => _handoverRestartExplorer;
            set { if (_handoverRestartExplorer != value) { _handoverRestartExplorer = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverTeardownRemoteAgent = false;
        public bool HandoverTeardownRemoteAgent
        {
            get => _handoverTeardownRemoteAgent;
            set { if (_handoverTeardownRemoteAgent != value) { _handoverTeardownRemoteAgent = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverRunQuickMaintenance = false;
        public bool HandoverRunQuickMaintenance
        {
            get => _handoverRunQuickMaintenance;
            set { if (_handoverRunQuickMaintenance != value) { _handoverRunQuickMaintenance = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverSkipAutostartWipe = false;
        public bool HandoverSkipAutostartWipe
        {
            get => _handoverSkipAutostartWipe;
            set { if (_handoverSkipAutostartWipe != value) { _handoverSkipAutostartWipe = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverLogoffDisconnectedSessions = true;
        public bool HandoverLogoffDisconnectedSessions
        {
            get => _handoverLogoffDisconnectedSessions;
            set { if (_handoverLogoffDisconnectedSessions != value) { _handoverLogoffDisconnectedSessions = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private bool _handoverCreateSystemRestorePoint = false;
        public bool HandoverCreateSystemRestorePoint
        {
            get => _handoverCreateSystemRestorePoint;
            set { if (_handoverCreateSystemRestorePoint != value) { _handoverCreateSystemRestorePoint = value; OnPropertyChanged(); OnPropertyChanged(nameof(ActiveHandoverPolicySummary)); } }
        }

        private HandoverReadinessReport? _handoverReadiness;
        public HandoverReadinessReport? HandoverReadiness
        {
            get => _handoverReadiness;
            set
            {
                _handoverReadiness = value;
                OnPropertyChanged();
                OnPropertyChanged(nameof(HasHandoverReadiness));
                OnPropertyChanged(nameof(HandoverReadinessOverallLabel));
                OnPropertyChanged(nameof(HandoverReadinessSummary));
            }
        }

        public bool HasHandoverReadiness => HandoverReadiness != null && HandoverReadiness.Checks.Count > 0;
        public string HandoverReadinessOverallLabel => HandoverReadiness?.OverallLabel ?? "사전 진단 대기";
        public string HandoverReadinessSummary => HandoverReadiness?.OverallSummary ?? "스캔 시 UAC·타 세션·잠금 프로세스·Default 백업을 자동 점검합니다.";

        public ObservableCollection<HandoverDryRunItem> FilteredDryRunItems { get; } = new();

        private HandoverDryRunReport? _currentDryRunReport;
        public HandoverDryRunReport? CurrentDryRunReport
        {
            get => _currentDryRunReport;
            set
            {
                _currentDryRunReport = value;
                OnPropertyChanged();
                OnPropertyChanged(nameof(DryRunTargetsCount));
                OnPropertyChanged(nameof(DryRunExcludedCount));
                OnPropertyChanged(nameof(DryRunLockedWarningCount));
                OnPropertyChanged(nameof(DryRunEstimatedReclaimText));
                OnPropertyChanged(nameof(DryRunLockingSummary));
                OnPropertyChanged(nameof(HasDryRunLockWarnings));
                OnPropertyChanged(nameof(NeedsHandoverRiskAck));
                OnPropertyChanged(nameof(CanExecuteConfirmedHandover));
                OnPropertyChanged(nameof(HandoverRiskWarningBanner));
                RefreshFilteredDryRunItems();
            }
        }

        private string _dryRunPreviewTab = "Targets"; // "Targets" | "Excluded"
        public string DryRunPreviewTab
        {
            get => _dryRunPreviewTab;
            set
            {
                if (_dryRunPreviewTab != value)
                {
                    _dryRunPreviewTab = value;
                    OnPropertyChanged();
                    RefreshFilteredDryRunItems();
                }
            }
        }

        public int DryRunTargetsCount => CurrentDryRunReport?.PlannedTargets.Count ?? 0;
        public int DryRunExcludedCount => CurrentDryRunReport?.ProtectedOrExcluded.Count ?? 0;
        public int DryRunLockedWarningCount => CurrentDryRunReport?.LockedWarningCount ?? 0;
        public string DryRunEstimatedReclaimText => CurrentDryRunReport?.FormattedEstimatedReclaim ?? "0 MB";
        public bool HasDryRunLockWarnings => (CurrentDryRunReport?.LockedWarningCount ?? 0) > 0;
        public string DryRunLockingSummary => CurrentDryRunReport != null && CurrentDryRunReport.ActiveLockingProcesses.Count > 0
            ? $"실행 중 잠금 프로세스 감지: {string.Join(", ", CurrentDryRunReport.ActiveLockingProcesses)} (선종료 옵션 권장)"
            : "실행 중 프로세스 충돌 위험 없음";

        private bool _hasHandoverVerification;
        public bool HasHandoverVerification
        {
            get => _hasHandoverVerification;
            set { if (_hasHandoverVerification != value) { _hasHandoverVerification = value; OnPropertyChanged(); } }
        }

        private bool _isHandoverCleanVerified = true;
        public bool IsHandoverCleanVerified
        {
            get => _isHandoverCleanVerified;
            set
            {
                if (_isHandoverCleanVerified != value)
                {
                    _isHandoverCleanVerified = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HandoverVerificationTitle));
                }
            }
        }

        private int _handoverPendingRebootCount;
        public int HandoverPendingRebootCount
        {
            get => _handoverPendingRebootCount;
            set
            {
                if (_handoverPendingRebootCount != value)
                {
                    _handoverPendingRebootCount = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasPendingRebootItems));
                    OnPropertyChanged(nameof(HandoverVerificationTitle));
                }
            }
        }

        public bool HasPendingRebootItems => _handoverPendingRebootCount > 0;

        public string HandoverVerificationTitle => IsHandoverCleanVerified
            ? "✅ 클린 인수인계 검증 완료: "
            : (HasPendingRebootItems
                ? "🕒 재부팅 자동 소거 예약 완료: "
                : "⚠️ 일부 잔여 항목 확인 필요: ");

        private string _handoverVerificationMessage = string.Empty;
        public string HandoverVerificationMessage
        {
            get => _handoverVerificationMessage;
            set { if (_handoverVerificationMessage != value) { _handoverVerificationMessage = value; OnPropertyChanged(); } }
        }

        private string _handoverVerificationDigestShort = string.Empty;
        public string HandoverVerificationDigestShort
        {
            get => _handoverVerificationDigestShort;
            set
            {
                if (_handoverVerificationDigestShort != value)
                {
                    _handoverVerificationDigestShort = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasHandoverDigest));
                }
            }
        }

        public bool HasHandoverDigest => !string.IsNullOrEmpty(_handoverVerificationDigestShort);

        private int _handoverCleanlinessScore = 100;
        public int HandoverCleanlinessScore
        {
            get => _handoverCleanlinessScore;
            set
            {
                if (_handoverCleanlinessScore != value)
                {
                    _handoverCleanlinessScore = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HandoverCleanlinessScoreText));
                }
            }
        }

        public string HandoverCleanlinessScoreText => $"청정도 {_handoverCleanlinessScore}점";

        private string _provisionedAccountName = string.Empty;

        public HandoverVerificationSummary? LastHandoverSummary { get; private set; }

        // Safe New Local User Account Creation & Transition Wizard State
        private bool _isAccountWizardModalOpen;
        public bool IsAccountWizardModalOpen
        {
            get => _isAccountWizardModalOpen;
            set { if (_isAccountWizardModalOpen != value) { _isAccountWizardModalOpen = value; OnPropertyChanged(); } }
        }

        private int _accountWizardStep = 1;
        public int AccountWizardStep
        {
            get => _accountWizardStep;
            set
            {
                if (_accountWizardStep != value)
                {
                    _accountWizardStep = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(AccountWizardStepStr));
                }
            }
        }

        public string AccountWizardStepStr => _accountWizardStep.ToString();

        private string _newAccountUsername = string.Empty;
        public string NewAccountUsername
        {
            get => _newAccountUsername;
            set { if (_newAccountUsername != value) { _newAccountUsername = value; OnPropertyChanged(); } }
        }

        private string _newAccountDisplayName = string.Empty;
        public string NewAccountDisplayName
        {
            get => _newAccountDisplayName;
            set { if (_newAccountDisplayName != value) { _newAccountDisplayName = value; OnPropertyChanged(); } }
        }

        private bool _newAccountIsAdmin;
        public bool NewAccountIsAdmin
        {
            get => _newAccountIsAdmin;
            set { if (_newAccountIsAdmin != value) { _newAccountIsAdmin = value; OnPropertyChanged(); } }
        }

        private bool _newAccountForcePwdChange = true;
        public bool NewAccountForcePwdChange
        {
            get => _newAccountForcePwdChange;
            set { if (_newAccountForcePwdChange != value) { _newAccountForcePwdChange = value; OnPropertyChanged(); } }
        }

        private bool _isProvisioningAccount;
        public bool IsProvisioningAccount
        {
            get => _isProvisioningAccount;
            set { if (_isProvisioningAccount != value) { _isProvisioningAccount = value; OnPropertyChanged(); } }
        }

        private string _accountWizardError = string.Empty;
        public string AccountWizardError
        {
            get => _accountWizardError;
            set
            {
                if (_accountWizardError != value)
                {
                    _accountWizardError = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasAccountWizardError));
                }
            }
        }

        public bool HasAccountWizardError => !string.IsNullOrEmpty(_accountWizardError);

        private LocalAccountProvisionResult? _lastProvisionedAccountResult;
        public LocalAccountProvisionResult? LastProvisionedAccountResult
        {
            get => _lastProvisionedAccountResult;
            set { _lastProvisionedAccountResult = value; OnPropertyChanged(); }
        }

        public string CurrentOperatorUserName => Environment.UserName;

        private DetectedSessionArtifact? _selectedInspectArtifact;
        public DetectedSessionArtifact? SelectedInspectArtifact
        {
            get => _selectedInspectArtifact;
            set
            {
                if (_selectedInspectArtifact != value)
                {
                    _selectedInspectArtifact = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsHandoverDetailOpen));
                    OnPropertyChanged(nameof(SelectedInspectArtifactPathsText));
                }
            }
        }

        public bool IsHandoverDetailOpen => _selectedInspectArtifact != null;

        public string SelectedInspectArtifactPathsText => _selectedInspectArtifact == null
            ? string.Empty
            : (_selectedInspectArtifact.MatchedPaths.Count > 0
                ? string.Join(Environment.NewLine, _selectedInspectArtifact.MatchedPaths)
                : _selectedInspectArtifact.TargetPathsSummary);

        private bool _isHandoverExclusionModalOpen;
        public bool IsHandoverExclusionModalOpen
        {
            get => _isHandoverExclusionModalOpen;
            set { if (_isHandoverExclusionModalOpen != value) { _isHandoverExclusionModalOpen = value; OnPropertyChanged(); } }
        }

        private string _newExclusionPathInput = string.Empty;
        public string NewExclusionPathInput
        {
            get => _newExclusionPathInput;
            set { if (_newExclusionPathInput != value) { _newExclusionPathInput = value; OnPropertyChanged(); } }
        }

        private string _newExclusionLabelInput = string.Empty;
        public string NewExclusionLabelInput
        {
            get => _newExclusionLabelInput;
            set { if (_newExclusionLabelInput != value) { _newExclusionLabelInput = value; OnPropertyChanged(); } }
        }

        public int SelectedHandoverProfilesCount => HandoverProfiles.Count(p => p.IsSelected);
        public int DetectedPreviousProfilesCount => HandoverProfiles.Count(p => !p.IsSystemProtected && !p.IsCurrentSession);
        public int SelectedHandoverArtifactsCount => HandoverArtifacts.Count(a => a.IsSelected);
        public int DetectedSessionArtifactsCount => HandoverArtifacts.Count(a => a.DetectedCount > 0 && !a.IsExcludedByWhitelist);
        public string HandoverEstimatedSpaceText
        {
            get
            {
                long total = HandoverProfiles.Where(p => p.IsSelected).Sum(p => p.EstimatedBytes)
                           + HandoverArtifacts.Where(a => a.IsSelected).Sum(a => a.EstimatedBytes);
                return DetectedUserProfile.FormatBytes(total);
            }
        }

        public ICommand? SwitchWorkspaceCommand { get; private set; }
        public ICommand? ScanHandoverCommand { get; private set; }
        public ICommand? ApplyHandoverPresetCommand { get; private set; }
        public ICommand? ToggleCustomPresetBarCommand { get; private set; }
        public ICommand? SaveCustomHandoverPresetCommand { get; private set; }
        public ICommand? ApplyCustomHandoverPresetCommand { get; private set; }
        public ICommand? DeleteCustomHandoverPresetCommand { get; private set; }
        public ICommand? SetHandoverDomainFilterCommand { get; private set; }
        public ICommand? SelectAllFilteredArtifactsCommand { get; private set; }
        public ICommand? DeselectAllFilteredArtifactsCommand { get; private set; }
        public ICommand? InspectHandoverArtifactCommand { get; private set; }
        public ICommand? CloseHandoverDetailCommand { get; private set; }
        private (bool TerminateProcesses, bool CreateSafepoint, bool SchedulePendingReboot, bool IncludeWlanReset, bool RestartExplorer, bool TeardownRemoteAgent, bool RunQuickMaintenance, bool SkipAutostartWipe, bool LogoffDisconnectedSessions, bool CreateSystemRestorePoint)? _handoverConfirmSnapshot;
        private (string Username, string DisplayName, bool IsAdmin, bool ForcePwdChange)? _accountWizardSnapshot;

        public ICommand? OpenHandoverExclusionModalCommand { get; private set; }
        public ICommand? CloseHandoverExclusionModalCommand { get; private set; }
        public ICommand? ResetHandoverExclusionsDefaultsCommand { get; private set; }
        public ICommand? AddArtifactExclusionCommand { get; private set; }
        public ICommand? AddPathExclusionCommand { get; private set; }
        public ICommand? RemoveExclusionRuleCommand { get; private set; }
        public ICommand? OpenHandoverConfirmModalCommand { get; private set; }
        public ICommand? CloseHandoverConfirmModalCommand { get; private set; }
        public ICommand? ResetHandoverConfirmDefaultsCommand { get; private set; }
        public ICommand? SetDryRunPreviewTabCommand { get; private set; }
        public ICommand? ExecuteHandoverPurgeCommand { get; private set; }
        public ICommand? ExportHandoverCertificateCommand { get; private set; }
        public ICommand? RebootNowForPendingPurgeCommand { get; private set; }

        public ICommand? OpenAccountWizardCommand { get; private set; }
        public ICommand? CloseAccountWizardCommand { get; private set; }
        public ICommand? ResetAccountWizardDefaultsCommand { get; private set; }
        public ICommand? ApplyAccountWizardPresetCommand { get; private set; }
        public ICommand? NextAccountWizardStepCommand { get; private set; }
        public ICommand? PrevAccountWizardStepCommand { get; private set; }
        public ICommand? ExecuteProvisionLocalAccountCommand { get; private set; }
        public ICommand? SignOutForHandoverCommand { get; private set; }

        private void ApplyExecutionOptionsToViewModel(HandoverExecutionOptions opts)
        {
            HandoverTerminateProcesses = opts.TerminateProcesses;
            HandoverCreateSafepoint = opts.CreateSafepoint;
            HandoverSchedulePendingReboot = opts.SchedulePendingReboot;
            HandoverIncludeWlanReset = opts.IncludeWlanReset;
            HandoverRestartExplorer = opts.RestartExplorer;
            HandoverTeardownRemoteAgent = opts.TeardownRemoteAgent;
            HandoverRunQuickMaintenance = opts.RunQuickMaintenance;
            HandoverSkipAutostartWipe = opts.SkipAutostartWipe;
            HandoverLogoffDisconnectedSessions = opts.LogoffDisconnectedSessions;
            HandoverCreateSystemRestorePoint = opts.CreateSystemRestorePoint;
            OnPropertyChanged(nameof(ActiveHandoverPolicySummary));
        }

        private void ReloadCustomPresetsCollection()
        {
            var items = HandoverPolicyService.LoadCustomPresets();
            RunOnUiThread(() =>
            {
                string? prevSelectedId = SelectedCustomPreset?.Id;
                CustomHandoverPresets.Clear();
                foreach (var p in items) CustomHandoverPresets.Add(p);
                SelectedCustomPreset = !string.IsNullOrEmpty(prevSelectedId)
                    ? CustomHandoverPresets.FirstOrDefault(p => p.Id == prevSelectedId)
                    : CustomHandoverPresets.FirstOrDefault();
            });
        }

        private void InitializeHandoverWorkspace()
        {
            ReloadExclusionCollection();
            ReloadCustomPresetsCollection();

            SwitchWorkspaceCommand = new RelayCommand(param =>
            {
                string target = param?.ToString() ?? "Handover";
                ActiveWorkspace = target;
            });

            ScanHandoverCommand = new RelayCommand(async _ => await ScanHandoverEnvironmentAsync(), _ => !IsHandoverBusy);

            ApplyHandoverPresetCommand = new RelayCommand(param =>
            {
                string modeStr = param?.ToString() ?? "PreviousUsersAndSessions";
                if (Enum.TryParse<HandoverPresetMode>(modeStr, true, out var mode))
                {
                    _hasUserAppliedHandoverPreset = true;
                    _activeCustomPresetId = null;
                    _activeCustomPresetName = null;
                    HandoverPreset = mode;
                    FreshHandoverService.ApplyHandoverPreset(HandoverProfiles, HandoverArtifacts, mode);
                    var opts = FreshHandoverService.GetDefaultExecutionOptions(mode);
                    ApplyExecutionOptionsToViewModel(opts);
                    UpdateHandoverCounters();
                    var desc = FreshHandoverService.GetPresetDescriptor(mode);
                    HandoverStatusBanner = $"정책 적용: {desc.Title} ({ActiveHandoverPolicySummary})";
                    AddLog($"[인수인계 프리셋] '{desc.Title}' 적용 (Wi-Fi 소거: {opts.IncludeWlanReset}, Explorer 재시작: {opts.RestartExplorer}, Startup 보존: {opts.SkipAutostartWipe}, Temp·휴지통 정리: {opts.RunQuickMaintenance}, 원격 철수: {opts.TeardownRemoteAgent})");
                    _ = RefreshHandoverReadinessAsync();
                }
            });

            ToggleCustomPresetBarCommand = new RelayCommand(_ =>
            {
                IsCustomPresetBarOpen = !IsCustomPresetBarOpen;
            });

            SaveCustomHandoverPresetCommand = new RelayCommand(_ =>
            {
                bool removeProfiles = HandoverProfiles.Any(p => p.IsSelected);
                var selectedDomains = HandoverArtifacts
                    .Where(a => a.IsSelected)
                    .Select(a => a.DomainCategory)
                    .Distinct()
                    .ToList();
                var selectedIds = HandoverArtifacts
                    .Where(a => a.IsSelected)
                    .Select(a => a.ArtifactId)
                    .ToList();

                var execOpts = new HandoverExecutionOptions
                {
                    TerminateProcesses = HandoverTerminateProcesses,
                    CreateSafepoint = HandoverCreateSafepoint,
                    SchedulePendingReboot = HandoverSchedulePendingReboot,
                    IncludeWlanReset = HandoverIncludeWlanReset,
                    RestartExplorer = HandoverRestartExplorer,
                    TeardownRemoteAgent = HandoverTeardownRemoteAgent,
                    RunQuickMaintenance = HandoverRunQuickMaintenance,
                    SkipAutostartWipe = HandoverSkipAutostartWipe,
                    LogoffDisconnectedSessions = HandoverLogoffDisconnectedSessions,
                    CreateSystemRestorePoint = HandoverCreateSystemRestorePoint
                };

                var (success, message, saved, all) = HandoverPolicyService.UpsertCustomPreset(
                    CustomPresetNameInput,
                    CustomPresetDescInput,
                    removeProfiles,
                    selectedDomains,
                    selectedIds,
                    execOpts);

                if (!success || saved == null)
                {
                    HandoverStatusBanner = message;
                    AddLog($"[사용자 정의 프리셋 경고] {message}");
                    return;
                }

                CustomPresetNameInput = string.Empty;
                CustomPresetDescInput = string.Empty;
                _hasUserAppliedHandoverPreset = true;
                _activeCustomPresetId = saved.Id;
                _activeCustomPresetName = saved.Name;
                ReloadCustomPresetsCollection();
                SelectedCustomPreset = CustomHandoverPresets.FirstOrDefault(p => p.Id == saved.Id);
                OnPropertyChanged(nameof(ActiveHandoverPolicySummary));
                HandoverStatusBanner = message;
                AddLog($"[사용자 정의 프리셋] {message} (영역 {selectedIds.Count}건, 안전옵션 연동)");
            }, _ => !IsHandoverBusy);

            ApplyCustomHandoverPresetCommand = new RelayCommand(param =>
            {
                var target = (param as CustomHandoverPreset) ?? SelectedCustomPreset;
                if (target == null) return;

                _hasUserAppliedHandoverPreset = true;
                _activeCustomPresetId = target.Id;
                _activeCustomPresetName = target.Name;
                FreshHandoverService.ApplyCustomHandoverPreset(HandoverProfiles, HandoverArtifacts, target);
                ApplyExecutionOptionsToViewModel(target.ExecutionOptions);
                UpdateHandoverCounters();
                HandoverStatusBanner = $"사용자 정의 프리셋 '{target.Name}' 적용 완료 ({target.SummaryMeta})";
                AddLog($"[사용자 정의 프리셋 적용] '{target.Name}' 적용 ({target.SummaryMeta})");
                _ = RefreshHandoverReadinessAsync();
            }, _ => !IsHandoverBusy && SelectedCustomPreset != null);

            DeleteCustomHandoverPresetCommand = new RelayCommand(param =>
            {
                var target = (param as CustomHandoverPreset) ?? SelectedCustomPreset;
                if (target == null) return;
                string deletedName = target.Name;
                if (_activeCustomPresetId == target.Id)
                {
                    _activeCustomPresetId = null;
                    _activeCustomPresetName = null;
                    OnPropertyChanged(nameof(ActiveHandoverPolicySummary));
                }
                HandoverPolicyService.DeleteCustomPreset(target.Id);
                ReloadCustomPresetsCollection();
                HandoverStatusBanner = $"사용자 정의 프리셋 '{deletedName}'을(를) 삭제했습니다.";
                AddLog($"[사용자 정의 프리셋 삭제] '{deletedName}' 제거됨");
            }, _ => !IsHandoverBusy && SelectedCustomPreset != null);

            SetHandoverDomainFilterCommand = new RelayCommand(param =>
            {
                HandoverDomainFilter = param?.ToString() ?? "All";
            });

            SelectAllFilteredArtifactsCommand = new RelayCommand(_ =>
            {
                foreach (var art in FilteredHandoverArtifacts)
                {
                    if (art.IsSelectable) art.IsSelected = true;
                }
                UpdateHandoverCounters();
            }, _ => !IsHandoverBusy);

            DeselectAllFilteredArtifactsCommand = new RelayCommand(_ =>
            {
                foreach (var art in FilteredHandoverArtifacts)
                {
                    art.IsSelected = false;
                }
                UpdateHandoverCounters();
            }, _ => !IsHandoverBusy);

            InspectHandoverArtifactCommand = new RelayCommand(param =>
            {
                if (param is DetectedSessionArtifact art)
                {
                    SelectedInspectArtifact = art;
                }
            });

            CloseHandoverDetailCommand = new RelayCommand(_ => SelectedInspectArtifact = null);

            OpenHandoverExclusionModalCommand = new RelayCommand(_ =>
            {
                ReloadExclusionCollection();
                IsHandoverExclusionModalOpen = true;
            });

            CloseHandoverExclusionModalCommand = new RelayCommand(_ =>
            {
                NewExclusionPathInput = string.Empty;
                NewExclusionLabelInput = string.Empty;
                IsHandoverExclusionModalOpen = false;
            });

            ResetHandoverExclusionsDefaultsCommand = new RelayCommand(async _ =>
            {
                NewExclusionPathInput = string.Empty;
                NewExclusionLabelInput = string.Empty;
                HandoverPolicyService.SaveExclusions(Array.Empty<HandoverExclusionRule>());
                ReloadExclusionCollection();
                AddLog("[보존 예외 초기화] 모든 보존 예외 규칙이 기본값(빈 목록)으로 복원되었습니다.");
                await ScanHandoverEnvironmentAsync();
            });

            AddArtifactExclusionCommand = new RelayCommand(async param =>
            {
                if (param is DetectedSessionArtifact art)
                {
                    HandoverPolicyService.AddExclusion("ArtifactId", art.ArtifactId, art.Title);
                    ReloadExclusionCollection();
                    SelectedInspectArtifact = null;
                    AddLog($"[보존 예외 등록] '{art.Title}' 항목이 영구 보존 목록에 추가되었습니다.");
                    await ScanHandoverEnvironmentAsync();
                }
            });

            AddPathExclusionCommand = new RelayCommand(async _ =>
            {
                if (string.IsNullOrWhiteSpace(NewExclusionPathInput)) return;
                string label = string.IsNullOrWhiteSpace(NewExclusionLabelInput) ? NewExclusionPathInput.Trim() : NewExclusionLabelInput.Trim();
                HandoverPolicyService.AddExclusion("PathPrefix", NewExclusionPathInput.Trim(), label);
                NewExclusionPathInput = string.Empty;
                NewExclusionLabelInput = string.Empty;
                ReloadExclusionCollection();
                AddLog($"[보존 예외 등록] 경로 예외 '{label}'이(가) 추가되었습니다.");
                await ScanHandoverEnvironmentAsync();
            });

            RemoveExclusionRuleCommand = new RelayCommand(async param =>
            {
                if (param is string id && !string.IsNullOrWhiteSpace(id))
                {
                    HandoverPolicyService.RemoveExclusion(id);
                    ReloadExclusionCollection();
                    AddLog("[보존 예외 해제] 선택한 예외 규칙을 제거했습니다.");
                    await ScanHandoverEnvironmentAsync();
                }
            });

            OpenHandoverConfirmModalCommand = new RelayCommand(_ =>
            {
                _handoverConfirmSnapshot = (HandoverTerminateProcesses, HandoverCreateSafepoint, HandoverSchedulePendingReboot, HandoverIncludeWlanReset, HandoverRestartExplorer, HandoverTeardownRemoteAgent, HandoverRunQuickMaintenance, HandoverSkipAutostartWipe, HandoverLogoffDisconnectedSessions, HandoverCreateSystemRestorePoint);
                DryRunPreviewTab = "Targets";
                IsHandoverRiskAcknowledged = false;
                string dryRunPresetLabel = string.IsNullOrWhiteSpace(_activeCustomPresetName)
                    ? HandoverPreset.ToString()
                    : $"Custom:{_activeCustomPresetName}";
                CurrentDryRunReport = FreshHandoverService.BuildDryRunReport(HandoverProfiles, HandoverArtifacts, dryRunPresetLabel);
                OnPropertyChanged(nameof(NeedsHandoverRiskAck));
                OnPropertyChanged(nameof(CanExecuteConfirmedHandover));
                OnPropertyChanged(nameof(HandoverRiskWarningBanner));
                IsHandoverConfirmModalOpen = true;
            }, _ => !IsHandoverBusy && (SelectedHandoverProfilesCount > 0 || SelectedHandoverArtifactsCount > 0));

            CloseHandoverConfirmModalCommand = new RelayCommand(_ =>
            {
                if (_handoverConfirmSnapshot.HasValue)
                {
                    var snap = _handoverConfirmSnapshot.Value;
                    HandoverTerminateProcesses = snap.TerminateProcesses;
                    HandoverCreateSafepoint = snap.CreateSafepoint;
                    HandoverSchedulePendingReboot = snap.SchedulePendingReboot;
                    HandoverIncludeWlanReset = snap.IncludeWlanReset;
                    HandoverRestartExplorer = snap.RestartExplorer;
                    HandoverTeardownRemoteAgent = snap.TeardownRemoteAgent;
                    HandoverRunQuickMaintenance = snap.RunQuickMaintenance;
                    HandoverSkipAutostartWipe = snap.SkipAutostartWipe;
                    HandoverLogoffDisconnectedSessions = snap.LogoffDisconnectedSessions;
                    HandoverCreateSystemRestorePoint = snap.CreateSystemRestorePoint;
                    _handoverConfirmSnapshot = null;
                }
                IsHandoverConfirmModalOpen = false;
            });

            ResetHandoverConfirmDefaultsCommand = new RelayCommand(_ =>
            {
                CustomHandoverPreset? activeCustom = !string.IsNullOrWhiteSpace(_activeCustomPresetId)
                    ? HandoverPolicyService.FindCustomPresetByName(_activeCustomPresetId)
                    : null;
                var defaults = activeCustom != null
                    ? activeCustom.ExecutionOptions.Clone()
                    : FreshHandoverService.GetDefaultExecutionOptions(HandoverPreset);
                ApplyExecutionOptionsToViewModel(defaults);
                AddLog($"[클린 인수인계] 실행 확인 옵션을 활성 정책({(activeCustom != null ? activeCustom.Name : HandoverPreset.ToString())}) 기본값으로 복원했습니다.");
            });

            SetDryRunPreviewTabCommand = new RelayCommand(param =>
            {
                DryRunPreviewTab = param?.ToString() ?? "Targets";
            });

            ExecuteHandoverPurgeCommand = new RelayCommand(async _ => await ExecuteHandoverPurgeFromUiAsync(), _ => CanExecuteConfirmedHandover);

            ExportHandoverCertificateCommand = new RelayCommand(_ => ExportHandoverCertificateDialog(), _ => LastHandoverSummary != null);

            RebootNowForPendingPurgeCommand = new RelayCommand(_ =>
            {
                var confirm = MessageBox.Show(
                    "잠겨 있던 잔여 파일 정리를 완료하기 위해 지금 시스템을 안전하게 재부팅하시겠습니까?\n(진행 중인 다른 작업은 먼저 저장해 주세요.)",
                    "WinPurify Pro - 안전 재부팅 확인",
                    MessageBoxButton.YesNo,
                    MessageBoxImage.Question);

                if (confirm == MessageBoxResult.Yes)
                {
                    AddLog("[인수인계 마무리] PendingFileRenameOperations 완료를 위해 3초 후 안전 재부팅을 시작합니다.");
                    SystemPowerService.ScheduleForceReboot(3, msg => AddLog(msg));
                }
            });

            OpenAccountWizardCommand = new RelayCommand(_ =>
            {
                _accountWizardSnapshot = (NewAccountUsername, NewAccountDisplayName, NewAccountIsAdmin, NewAccountForcePwdChange);
                AccountWizardError = string.Empty;
                AccountWizardStep = 1;
                IsAccountWizardModalOpen = true;
            }, _ => !IsHandoverBusy);

            CloseAccountWizardCommand = new RelayCommand(param =>
            {
                if (param is PasswordBox pwdBox) pwdBox.Clear();
                if (_accountWizardSnapshot.HasValue && AccountWizardStep < 3)
                {
                    var snap = _accountWizardSnapshot.Value;
                    NewAccountUsername = snap.Username;
                    NewAccountDisplayName = snap.DisplayName;
                    NewAccountIsAdmin = snap.IsAdmin;
                    NewAccountForcePwdChange = snap.ForcePwdChange;
                }
                _accountWizardSnapshot = null;
                AccountWizardError = string.Empty;
                IsAccountWizardModalOpen = false;
            });

            ResetAccountWizardDefaultsCommand = new RelayCommand(param =>
            {
                if (param is PasswordBox pwdBox) pwdBox.Clear();
                NewAccountUsername = string.Empty;
                NewAccountDisplayName = string.Empty;
                NewAccountIsAdmin = false;
                NewAccountForcePwdChange = true;
                AccountWizardError = string.Empty;
                AccountWizardStep = 1;
                AddLog("[새 계정 마법사] 입력 및 권한 옵션을 기본값으로 복원했습니다.");
            });

            ApplyAccountWizardPresetCommand = new RelayCommand(param =>
            {
                string key = param?.ToString() ?? "newstaff";
                AccountWizardError = string.Empty;
                switch (key)
                {
                    case "standard":
                        NewAccountUsername = "User";
                        NewAccountDisplayName = "Standard User";
                        NewAccountIsAdmin = false;
                        NewAccountForcePwdChange = false;
                        break;
                    case "repair":
                        NewAccountUsername = "Customer";
                        NewAccountDisplayName = "Customer Account";
                        NewAccountIsAdmin = true;
                        NewAccountForcePwdChange = true;
                        break;
                    case "admin":
                        NewAccountUsername = "ITAdmin";
                        NewAccountDisplayName = "IT Administrator";
                        NewAccountIsAdmin = true;
                        NewAccountForcePwdChange = true;
                        break;
                    default: // newstaff
                        NewAccountUsername = "NewStaff";
                        NewAccountDisplayName = "New Employee";
                        NewAccountIsAdmin = false;
                        NewAccountForcePwdChange = true;
                        break;
                }
            });

            NextAccountWizardStepCommand = new RelayCommand(_ =>
            {
                string trimmed = (NewAccountUsername ?? string.Empty).Trim();
                if (!Regex.IsMatch(trimmed, @"^[a-zA-Z0-9._-]{2,20}$") || trimmed.EndsWith(".", StringComparison.Ordinal))
                {
                    AccountWizardError = "계정 이름은 영문·숫자·밑줄(_)·하이픈(-)·점(.) 조합 2~20자여야 합니다.";
                    return;
                }
                if (string.Equals(trimmed, Environment.UserName, StringComparison.OrdinalIgnoreCase))
                {
                    AccountWizardError = $"현재 로그인된 계정('{Environment.UserName}')과 동일한 이름은 사용할 수 없습니다.";
                    return;
                }
                AccountWizardError = string.Empty;
                AccountWizardStep = 2;
            });

            PrevAccountWizardStepCommand = new RelayCommand(_ =>
            {
                AccountWizardError = string.Empty;
                AccountWizardStep = 1;
            });

            ExecuteProvisionLocalAccountCommand = new RelayCommand(async param =>
            {
                if (IsProvisioningAccount) return;
                var pwdBox = param as PasswordBox;
                string password = pwdBox?.Password ?? string.Empty;

                IsProvisioningAccount = true;
                AccountWizardError = string.Empty;

                try
                {
                    var result = await FreshHandoverService.ProvisionLocalHandoverAccountAsync(
                        NewAccountUsername,
                        password,
                        NewAccountDisplayName,
                        NewAccountIsAdmin,
                        NewAccountForcePwdChange,
                        msg => AddLog(msg));

                    RunOnUiThread(() =>
                    {
                        LastProvisionedAccountResult = result;
                        if (result.Success)
                        {
                            _provisionedAccountName = result.Username;
                            AccountWizardStep = 3;
                        }
                        else
                        {
                            AccountWizardError = result.Message;
                        }
                    });

                    if (result.Success)
                    {
                        await ScanHandoverEnvironmentAsync();
                    }
                }
                finally
                {
                    password = string.Empty;
                    pwdBox?.Clear();
                    RunOnUiThread(() => IsProvisioningAccount = false);
                }
            }, _ => !IsProvisioningAccount);

            SignOutForHandoverCommand = new RelayCommand(_ =>
            {
                string nextUser = !string.IsNullOrEmpty(_provisionedAccountName) ? _provisionedAccountName : "새 사용자";
                var confirm = MessageBox.Show(
                    $"현재 Windows 세션을 로그아웃하여 '{nextUser}' 계정으로 전환하시겠습니까?\n(현재 계정은 그대로 보존되며 Windows 로그인 화면으로 이동합니다.)",
                    "WinPurify Pro - 새 계정 전환 로그아웃",
                    MessageBoxButton.YesNo,
                    MessageBoxImage.Question);

                if (confirm == MessageBoxResult.Yes)
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo("logoff.exe")
                        {
                            UseShellExecute = false,
                            CreateNoWindow = true
                        });
                    }
                    catch (Exception ex)
                    {
                        AddLog($"[계정 전환 경고] 로그아웃 실행 실패: {ex.Message}");
                    }
                }
            });

            // 앱 실행 즉시 비파괴 자동 탐지 시작 (디자이너 환경 제외)
            if (!System.ComponentModel.DesignerProperties.GetIsInDesignMode(new DependencyObject()))
            {
                _ = Task.Run(async () =>
                {
                    await Task.Delay(350);
                    await ScanHandoverEnvironmentAsync();
                });
            }
        }

        private void ReloadExclusionCollection()
        {
            var rules = HandoverPolicyService.LoadExclusions();
            RunOnUiThread(() =>
            {
                HandoverExclusions.Clear();
                foreach (var r in rules) HandoverExclusions.Add(r);
            });
        }

        public async Task ScanHandoverEnvironmentAsync()
        {
            if (IsHandoverBusy) return;

            RunOnUiThread(() =>
            {
                HandoverPhase = HandoverScanPhase.Scanning;
                HasHandoverVerification = false;
                HandoverPendingRebootCount = 0;
                HandoverStatusBanner = "이전 Windows 사용자 프로필·앱 데이터·브라우저·개발 도구 로그인 세션을 스캔하는 중...";
                StatusText = "클린 인수인계 환경 자동 스캔 중...";
            });

            try
            {
                var profiles = await FreshHandoverService.ScanUserProfilesAsync(msg => AddLog(msg));
                var artifacts = await FreshHandoverService.ScanSessionArtifactsAsync(profiles, msg => AddLog(msg));
                if (!string.IsNullOrEmpty(_activeCustomPresetId))
                {
                    var custom = HandoverPolicyService.FindCustomPresetByName(_activeCustomPresetId);
                    if (custom != null)
                    {
                        FreshHandoverService.ApplyCustomHandoverPreset(profiles, artifacts, custom);
                    }
                    else if (_hasUserAppliedHandoverPreset)
                    {
                        FreshHandoverService.ApplyHandoverPreset(profiles, artifacts, HandoverPreset);
                    }
                }
                else if (_hasUserAppliedHandoverPreset)
                {
                    FreshHandoverService.ApplyHandoverPreset(profiles, artifacts, HandoverPreset);
                }

                var readiness = await FreshHandoverService.EvaluateHandoverReadinessAsync(profiles, artifacts, HandoverPreset);

                RunOnUiThread(() =>
                {
                    HandoverProfiles.Clear();
                    foreach (var p in profiles)
                    {
                        p.PropertyChanged += (_, _) => UpdateHandoverCounters();
                        HandoverProfiles.Add(p);
                    }

                    HandoverArtifacts.Clear();
                    foreach (var a in artifacts)
                    {
                        a.PropertyChanged += (_, _) => UpdateHandoverCounters();
                        HandoverArtifacts.Add(a);
                    }

                    HandoverReadinessChecks.Clear();
                    foreach (var c in readiness.Checks)
                    {
                        HandoverReadinessChecks.Add(c);
                    }
                    HandoverReadiness = readiness;

                    FilterHandoverArtifacts();
                    UpdateHandoverCounters();

                    HandoverPhase = HandoverScanPhase.Ready;
                    HandoverStatusBanner = _hasUserAppliedHandoverPreset
                        ? $"스캔 완료: 이전 사용자 {DetectedPreviousProfilesCount}개 · 활성 세션 영역 {DetectedSessionArtifactsCount}건 탐지됨 (총 {HandoverEstimatedSpaceText})"
                        : $"스캔 완료: 이전 사용자 {DetectedPreviousProfilesCount}개 · 활성 세션 영역 {DetectedSessionArtifactsCount}건 탐지됨 (기본 전체 해제 상태 · 원하는 항목 또는 정책 프리셋 선택)";
                    StatusText = HandoverStatusBanner;
                    AddLog($"[인수인계 스캔 완료] {HandoverStatusBanner} | 사전진단: {readiness.OverallLabel}");
                });
            }
            catch (Exception ex)
            {
                RunOnUiThread(() =>
                {
                    HandoverPhase = HandoverScanPhase.Ready;
                    HandoverStatusBanner = $"스캔 중 예외 발생: {ex.Message}";
                    AddLog($"[인수인계 스캔 오류] {ex.Message}");
                });
            }
        }

        private async Task RefreshHandoverReadinessAsync()
        {
            try
            {
                var profiles = HandoverProfiles.ToList();
                var artifacts = HandoverArtifacts.ToList();
                var readiness = await FreshHandoverService.EvaluateHandoverReadinessAsync(profiles, artifacts, HandoverPreset);
                RunOnUiThread(() =>
                {
                    HandoverReadinessChecks.Clear();
                    foreach (var c in readiness.Checks)
                    {
                        HandoverReadinessChecks.Add(c);
                    }
                    HandoverReadiness = readiness;
                });
            }
            catch { }
        }

        private async Task ExecuteHandoverPurgeFromUiAsync()
        {
            if (IsHandoverBusy) return;
            _handoverConfirmSnapshot = null;
            IsHandoverConfirmModalOpen = false;
            SelectedInspectArtifact = null;

            HandoverPhase = HandoverScanPhase.Purging;
            HandoverProgressPercent = 5;
            HandoverCurrentStepText = "Step 1/4: 초기화 파이프라인 준비 중...";
            HandoverLiveLogs.Clear();
            HandoverStatusBanner = "잠금 프로세스 종료 및 이전 사용자 데이터·로그인 세션 완전 소거 실행 중...";
            StatusText = "새 사용자 클린 환경 초기화 실행 중...";

            var progress = new Progress<HandoverProgressReport>(rep =>
            {
                HandoverProgressPercent = rep.Percent;
                HandoverCurrentStepText = $"Step {rep.StepIndex}/4 · {rep.StepTitle} ({rep.CurrentItemLabel})";
                if (!string.IsNullOrWhiteSpace(rep.LogLine))
                {
                    HandoverLiveLogs.Insert(0, rep.LogLine);
                    while (HandoverLiveLogs.Count > 6) HandoverLiveLogs.RemoveAt(HandoverLiveLogs.Count - 1);
                }
            });

            var handoverSw = Stopwatch.StartNew();
            try
            {
                var summary = await FreshHandoverService.ExecuteHandoverPurgeAsync(
                    HandoverProfiles.ToList(),
                    HandoverArtifacts.ToList(),
                    terminateProcessesBeforePurge: HandoverTerminateProcesses,
                    createSafepoint: HandoverCreateSafepoint,
                    logger: msg => AddLog(msg),
                    schedulePendingReboot: HandoverSchedulePendingReboot,
                    presetUsed: string.IsNullOrWhiteSpace(_activeCustomPresetName) ? HandoverPreset.ToString() : $"Custom:{_activeCustomPresetName}",
                    progress: progress,
                    includeWlanReset: HandoverIncludeWlanReset,
                    provisionedAccountName: _provisionedAccountName,
                    restartExplorerAfterOsReset: HandoverRestartExplorer,
                    teardownRemoteAgent: HandoverTeardownRemoteAgent,
                    runQuickMaintenance: HandoverRunQuickMaintenance,
                    skipAutostartWipe: HandoverSkipAutostartWipe,
                    logoffDisconnectedSessions: HandoverLogoffDisconnectedSessions,
                    createSystemRestorePoint: HandoverCreateSystemRestorePoint
                );
                handoverSw.Stop();

                RunOnUiThread(() =>
                {
                    if (HandoverCreateSafepoint)
                    {
                        LastSafepoint = LiveSafepointService.GetLatestSafepoint();
                    }

                    LastHandoverSummary = summary;
                    UpdateHandoverCounters();
                    FilterHandoverArtifacts();
                    HandoverPendingRebootCount = summary.PendingRebootCount;
                    IsHandoverCleanVerified = summary.IsCleanHandoverVerified;
                    HandoverCleanlinessScore = summary.CleanlinessScore;
                    HasHandoverVerification = true;
                    HandoverVerificationMessage = summary.SummaryMessage;
                    HandoverVerificationDigestShort = string.IsNullOrEmpty(summary.VerificationDigest)
                        ? string.Empty
                        : $"SHA-256: {summary.VerificationDigest.Substring(0, Math.Min(16, summary.VerificationDigest.Length))}… · 청정도 {summary.CleanlinessScore}점";
                    HandoverPhase = HandoverScanPhase.Verified;
                    HandoverStatusBanner = summary.SummaryMessage;
                    StatusText = summary.IsCleanHandoverVerified
                        ? "새 사용자 환경 초기화 및 검증 완료"
                        : (summary.HasPendingReboot
                            ? "초기화 및 재부팅 자동 소거 예약 완료"
                            : "인수인계 정화 완료 (일부 잔여 항목 확인 필요)");
                    CommandManager.InvalidateRequerySuggested();

                    var reportRecord = ResultsReporterService.CreateFromHandoverSummary(
                        summary,
                        handoverSw.ElapsedMilliseconds,
                        ActiveHandoverPolicySummary,
                        HandoverCreateSafepoint ? LastSafepoint?.Id : null);
                    RecordExecutionReport(reportRecord);

                    SystemTrayService.Instance.ShowTrayNotification(
                        summary.IsCleanHandoverVerified ? "✨ 새 사용자 환경 초기화 완료" : (summary.HasPendingReboot ? "🕒 재부팅 자동 삭제 예약 완료" : "⚠️ 인수인계 정화 일부 확인 필요"),
                        summary.SummaryMessage,
                        summary.IsCleanHandoverVerified ? TrayNotificationType.Success : TrayNotificationType.Warning);
                });
            }
            catch (Exception ex)
            {
                RunOnUiThread(() =>
                {
                    HandoverPhase = HandoverScanPhase.Ready;
                    HandoverStatusBanner = $"초기화 중 오류: {ex.Message}";
                    AddLog($"[인수인계 초기화 오류] {ex.Message}");
                });
            }
        }

        private void ExportHandoverCertificateDialog()
        {
            if (LastHandoverSummary == null) return;
            try
            {
                var dlg = new SaveFileDialog
                {
                    Title = "클린 환경 인수인계 검증 인증서 저장",
                    FileName = $"WinPurify_Handover_Report_{DateTime.Now:yyyyMMdd_HHmmss}",
                    DefaultExt = ".html",
                    Filter = "HTML 인증서 문서 (*.html)|*.html|JSON 감사 데이터 (*.json)|*.json"
                };

                if (dlg.ShowDialog() == true)
                {
                    bool isJson = string.Equals(Path.GetExtension(dlg.FileName), ".json", StringComparison.OrdinalIgnoreCase);
                    string content = isJson
                        ? HandoverPolicyService.BuildVerificationCertificateJson(LastHandoverSummary)
                        : HandoverPolicyService.BuildVerificationCertificateHtml(LastHandoverSummary);
                    File.WriteAllText(dlg.FileName, content, Encoding.UTF8);
                    AddLog($"[인수인계 리포트 저장] 검증 인증서가 저장되었습니다: {dlg.FileName}");
                }
            }
            catch (Exception ex)
            {
                AddLog($"[인수인계 리포트 오류] 저장 실패: {ex.Message}");
            }
        }

        private void FilterHandoverArtifacts()
        {
            FilteredHandoverArtifacts.Clear();
            string q = HandoverSearchQuery?.Trim().ToLowerInvariant() ?? string.Empty;
            string domain = HandoverDomainFilter ?? "All";

            foreach (var a in HandoverArtifacts)
            {
                if (!string.Equals(domain, "All", StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(a.DomainCategory.ToString(), domain, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (string.IsNullOrEmpty(q) ||
                    a.Title.ToLowerInvariant().Contains(q) ||
                    a.CategoryLabel.ToLowerInvariant().Contains(q) ||
                    a.TargetPathsSummary.ToLowerInvariant().Contains(q))
                {
                    FilteredHandoverArtifacts.Add(a);
                }
            }
        }

        private void RefreshFilteredDryRunItems()
        {
            FilteredDryRunItems.Clear();
            if (CurrentDryRunReport == null) return;

            var source = string.Equals(DryRunPreviewTab, "Excluded", StringComparison.OrdinalIgnoreCase)
                ? CurrentDryRunReport.ProtectedOrExcluded
                : CurrentDryRunReport.PlannedTargets;

            foreach (var item in source)
            {
                FilteredDryRunItems.Add(item);
            }
        }

        private void UpdateHandoverCounters()
        {
            OnPropertyChanged(nameof(SelectedHandoverProfilesCount));
            OnPropertyChanged(nameof(DetectedPreviousProfilesCount));
            OnPropertyChanged(nameof(SelectedHandoverArtifactsCount));
            OnPropertyChanged(nameof(DetectedSessionArtifactsCount));
            OnPropertyChanged(nameof(HandoverEstimatedSpaceText));
            RunOnUiThread(() => CommandManager.InvalidateRequerySuggested(), asyncDispatch: true);
        }
    }
}
