using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using WinPurifyPro.Models;
using WinPurifyPro.Services;

namespace WinPurifyPro.ViewModels
{
    public partial class MainViewModel : IMainViewModel, INotifyPropertyChanged
    {
        public string AppVersion => AppEnvironment.AppVersion;
        public string ProcessInstanceId => AppEnvironment.ProcessInstanceId;

        public string WindowTitle => $"WinPurify Pro v{AppVersion} - Clean Handover & Fresh Environment Suite";
        public string AppHeaderSubtitle => $"v{AppVersion} 클린 환경 초기화 ({ProcessInstanceId})";

        public ObservableCollection<OptimizationTask> AllTasks { get; set; } = new();
        public ObservableCollection<OptimizationTask> FilteredTasks { get; set; } = new();
        public ObservableCollection<string> LogConsole { get; set; } = new();
        public ObservableCollection<DiagnosticCheckItem> DiagnosticResults { get; set; } = new();

        private DispatcherTimer? _metricsTimer;
        private bool _isMetricsExecuting = false;

        // Hardware Metrics
        private double _cpuUsage;
        public double CpuUsage
        {
            get => _cpuUsage;
            set { if (_cpuUsage != value) { _cpuUsage = value; OnPropertyChanged(); } }
        }

        private double _ramUsagePercent;
        public double RamUsagePercent
        {
            get => _ramUsagePercent;
            set { if (_ramUsagePercent != value) { _ramUsagePercent = value; OnPropertyChanged(); } }
        }

        private string _ramUsageText = "0 / 0 GB";
        public string RamUsageText
        {
            get => _ramUsageText;
            set { if (_ramUsageText != value) { _ramUsageText = value; OnPropertyChanged(); } }
        }

        private string _diskFreeText = "0 GB Free";
        public string DiskFreeText
        {
            get => _diskFreeText;
            set { if (_diskFreeText != value) { _diskFreeText = value; OnPropertyChanged(); } }
        }

        private double _diskUsagePercent = 35.0;
        public double DiskUsagePercent
        {
            get => _diskUsagePercent;
            set { if (_diskUsagePercent != value) { _diskUsagePercent = value; OnPropertyChanged(); } }
        }

        private bool _isScheduled;
        public bool IsScheduled
        {
            get => _isScheduled;
            set { if (_isScheduled != value) { _isScheduled = value; OnPropertyChanged(); } }
        }

        // Schedule Configuration Properties (User Customization)
        private bool _isScheduleModalOpen;
        public bool IsScheduleModalOpen
        {
            get => _isScheduleModalOpen;
            set { if (_isScheduleModalOpen != value) { _isScheduleModalOpen = value; OnPropertyChanged(); } }
        }

        // System Tray & Notification Center Properties
        private (bool MinimizeToTray, bool CloseToTray, bool NotificationsEnabled, bool MilestoneNotificationsEnabled, bool LiveTooltipProgressEnabled, bool IsDetailTooltipEnabled)? _traySettingsSnapshot;
        private bool _isTraySettingsModalOpen;
        public bool IsTraySettingsModalOpen
        {
            get => _isTraySettingsModalOpen;
            set
            {
                if (_isTraySettingsModalOpen != value)
                {
                    if (value)
                    {
                        CaptureTraySettingsSnapshot();
                    }
                    _isTraySettingsModalOpen = value;
                    OnPropertyChanged();
                }
            }
        }

        public bool MinimizeToTray
        {
            get => SystemTrayService.Instance.MinimizeToTray;
            set
            {
                if (SystemTrayService.Instance.MinimizeToTray != value)
                {
                    SystemTrayService.Instance.MinimizeToTray = value;
                    OnPropertyChanged();
                    AddLog(value ? "[트레이 설정] 창 최소화 시 시스템 트레이로 축소 활성화" : "[트레이 설정] 창 최소화 시 트레이 축소 비활성화");
                }
            }
        }

        public bool CloseToTray
        {
            get => SystemTrayService.Instance.CloseToTray;
            set
            {
                if (SystemTrayService.Instance.CloseToTray != value)
                {
                    SystemTrayService.Instance.CloseToTray = value;
                    OnPropertyChanged();
                    AddLog(value ? "[트레이 설정] 창 닫기(X) 시 백그라운드 트레이 상주 활성화" : "[트레이 설정] 창 닫기 시 즉시 종료 활성화");
                }
            }
        }

        public bool TrayNotificationsEnabled
        {
            get => SystemTrayService.Instance.NotificationsEnabled;
            set
            {
                if (SystemTrayService.Instance.NotificationsEnabled != value)
                {
                    SystemTrayService.Instance.NotificationsEnabled = value;
                    OnPropertyChanged();
                    AddLog(value ? "[트레이 설정] 시스템 트레이 토스트/풍선 알림 활성화" : "[트레이 설정] 시스템 트레이 알림 비활성화");
                }
            }
        }

        public bool TrayMilestoneNotifications
        {
            get => SystemTrayService.Instance.MilestoneNotificationsEnabled;
            set
            {
                if (SystemTrayService.Instance.MilestoneNotificationsEnabled != value)
                {
                    SystemTrayService.Instance.MilestoneNotificationsEnabled = value;
                    OnPropertyChanged();
                }
            }
        }

        public bool TrayLiveProgressTooltip
        {
            get => SystemTrayService.Instance.LiveTooltipProgressEnabled;
            set
            {
                if (SystemTrayService.Instance.LiveTooltipProgressEnabled != value)
                {
                    SystemTrayService.Instance.LiveTooltipProgressEnabled = value;
                    OnPropertyChanged();
                }
            }
        }

        private bool _isDetailTooltipEnabled;
        public bool IsDetailTooltipEnabled
        {
            get => _isDetailTooltipEnabled;
            set
            {
                if (_isDetailTooltipEnabled != value)
                {
                    _isDetailTooltipEnabled = value;
                    OnPropertyChanged();
                    AddLog(value
                        ? "[UI 설정] 상세 설명 툴팁 기능이 활성화되었습니다 (항목 호버 시 상세 설명 표시)."
                        : "[UI 설정] 상세 설명 툴팁 기능이 비활성화되었습니다.");
                }
            }
        }

        // Multi-PC Central Commander Modal
        private bool _isCommanderModalOpen;
        public bool IsCommanderModalOpen
        {
            get => _isCommanderModalOpen;
            set { if (_isCommanderModalOpen != value) { _isCommanderModalOpen = value; OnPropertyChanged(); } }
        }

        // Multi-PC Central Commander Menu Visibility (일반 사용자 오동작 방지를 위해 메인 메뉴에 기본 미노출)
        private bool _isCommanderMenuVisible;
        public bool IsCommanderMenuVisible
        {
            get => _isCommanderMenuVisible;
            set { if (_isCommanderMenuVisible != value) { _isCommanderMenuVisible = value; OnPropertyChanged(); } }
        }

        // Remote Action Modal (Central Commander Incoming Command HUD & Animation)
        private bool _isRemoteActionModalOpen;
        public bool IsRemoteActionModalOpen
        {
            get => _isRemoteActionModalOpen;
            set { if (_isRemoteActionModalOpen != value) { _isRemoteActionModalOpen = value; OnPropertyChanged(); } }
        }

        // License Agreement Modal (Korean & English Dual Support)
        private bool _isLicenseModalOpen;
        public bool IsLicenseModalOpen
        {
            get => _isLicenseModalOpen;
            set { if (_isLicenseModalOpen != value) { _isLicenseModalOpen = value; OnPropertyChanged(); } }
        }

        private string _licenseLanguage = "KO"; // "KO" or "EN"
        public string LicenseLanguage
        {
            get => _licenseLanguage;
            set
            {
                if (_licenseLanguage != value)
                {
                    _licenseLanguage = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CurrentLicenseText));
                    OnPropertyChanged(nameof(IsLicenseKorean));
                    OnPropertyChanged(nameof(IsLicenseEnglish));
                }
            }
        }

        public bool IsLicenseKorean => _licenseLanguage == "KO";
        public bool IsLicenseEnglish => _licenseLanguage == "EN";

        public string CurrentLicenseText => _licenseLanguage == "KO" ? LicenseKoreanText : LicenseEnglishText;

        public string LicenseKoreanText { get; private set; } = "";
        public string LicenseEnglishText { get; private set; } = "";

        private string _remoteActionTitle = "🚨 중앙 관제(Commander) 원격 명령 동작 중";
        public string RemoteActionTitle
        {
            get => _remoteActionTitle;
            set { if (_remoteActionTitle != value) { _remoteActionTitle = value; OnPropertyChanged(); } }
        }

        private string _remoteActionCommandName = "";
        public string RemoteActionCommandName
        {
            get => _remoteActionCommandName;
            set { if (_remoteActionCommandName != value) { _remoteActionCommandName = value; OnPropertyChanged(); } }
        }

        private string _remoteActionSourceIp = "";
        public string RemoteActionSourceIp
        {
            get => _remoteActionSourceIp;
            set { if (_remoteActionSourceIp != value) { _remoteActionSourceIp = value; OnPropertyChanged(); } }
        }

        private string _remoteActionStatus = "";
        public string RemoteActionStatus
        {
            get => _remoteActionStatus;
            set { if (_remoteActionStatus != value) { _remoteActionStatus = value; OnPropertyChanged(); } }
        }

        private string _remoteActionDetails = "";
        public string RemoteActionDetails
        {
            get => _remoteActionDetails;
            set { if (_remoteActionDetails != value) { _remoteActionDetails = value; OnPropertyChanged(); } }
        }

        private bool _isRemoteActionActive = false;
        public bool IsRemoteActionActive
        {
            get => _isRemoteActionActive;
            set { if (_isRemoteActionActive != value) { _isRemoteActionActive = value; OnPropertyChanged(); } }
        }

        private int _remoteActionAutoCloseSeconds = 5;
        public int RemoteActionAutoCloseSeconds
        {
            get => _remoteActionAutoCloseSeconds;
            set { if (_remoteActionAutoCloseSeconds != value) { _remoteActionAutoCloseSeconds = value; OnPropertyChanged(); } }
        }

        public ObservableCollection<RemoteExecutionRecord> RemoteExecutionHistory { get; } = new();

        // Account & Credential Purge Modal Properties
        private bool _isCredentialPurgeModalOpen;
        public bool IsCredentialPurgeModalOpen
        {
            get => _isCredentialPurgeModalOpen;
            set { if (_isCredentialPurgeModalOpen != value) { _isCredentialPurgeModalOpen = value; OnPropertyChanged(); } }
        }

        // Default Profile Overwrite Warning Modal Properties
        private bool _isDefaultProfileWarningModalOpen;
        public bool IsDefaultProfileWarningModalOpen
        {
            get => _isDefaultProfileWarningModalOpen;
            set
            {
                if (_isDefaultProfileWarningModalOpen != value)
                {
                    _isDefaultProfileWarningModalOpen = value;
                    if (value) IsDefaultProfileRiskAcknowledged = false;
                    OnPropertyChanged();
                }
            }
        }
        private bool _suppressDefaultProfileWarning = false;

        private bool _isDefaultProfileRiskAcknowledged;
        public bool IsDefaultProfileRiskAcknowledged
        {
            get => _isDefaultProfileRiskAcknowledged;
            set
            {
                if (_isDefaultProfileRiskAcknowledged != value)
                {
                    _isDefaultProfileRiskAcknowledged = value;
                    OnPropertyChanged();
                    System.Windows.Input.CommandManager.InvalidateRequerySuggested();
                }
            }
        }

        // Unified High-Risk Operation Confirmation Modal Properties
        private bool _isRiskConfirmModalOpen;
        public bool IsRiskConfirmModalOpen
        {
            get => _isRiskConfirmModalOpen;
            set { if (_isRiskConfirmModalOpen != value) { _isRiskConfirmModalOpen = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmTitle = "고위험 시스템 작업 실행 확인";
        public string RiskConfirmTitle
        {
            get => _riskConfirmTitle;
            set { if (_riskConfirmTitle != value) { _riskConfirmTitle = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmSubtitle = "";
        public string RiskConfirmSubtitle
        {
            get => _riskConfirmSubtitle;
            set { if (_riskConfirmSubtitle != value) { _riskConfirmSubtitle = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmSeverityText = "HIGH RISK · 영구 변경";
        public string RiskConfirmSeverityText
        {
            get => _riskConfirmSeverityText;
            set { if (_riskConfirmSeverityText != value) { _riskConfirmSeverityText = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmHeaderBrush = "#450A0A";
        public string RiskConfirmHeaderBrush
        {
            get => _riskConfirmHeaderBrush;
            set { if (_riskConfirmHeaderBrush != value) { _riskConfirmHeaderBrush = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmBorderBrush = "#F43F5E";
        public string RiskConfirmBorderBrush
        {
            get => _riskConfirmBorderBrush;
            set { if (_riskConfirmBorderBrush != value) { _riskConfirmBorderBrush = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmTargetsSummary = "";
        public string RiskConfirmTargetsSummary
        {
            get => _riskConfirmTargetsSummary;
            set { if (_riskConfirmTargetsSummary != value) { _riskConfirmTargetsSummary = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmSafepointNotice = "";
        public string RiskConfirmSafepointNotice
        {
            get => _riskConfirmSafepointNotice;
            set { if (_riskConfirmSafepointNotice != value) { _riskConfirmSafepointNotice = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmAckRequiredText = "위 위험 내용 및 영구 삭제·시스템 변경 영향을 모두 확인했습니다.";
        public string RiskConfirmAckRequiredText
        {
            get => _riskConfirmAckRequiredText;
            set { if (_riskConfirmAckRequiredText != value) { _riskConfirmAckRequiredText = value; OnPropertyChanged(); } }
        }

        private string _riskConfirmConfirmButtonText = "위험 확인 후 즉시 실행";
        public string RiskConfirmConfirmButtonText
        {
            get => _riskConfirmConfirmButtonText;
            set { if (_riskConfirmConfirmButtonText != value) { _riskConfirmConfirmButtonText = value; OnPropertyChanged(); } }
        }

        private bool _isRiskConfirmAcknowledged;
        public bool IsRiskConfirmAcknowledged
        {
            get => _isRiskConfirmAcknowledged;
            set
            {
                if (_isRiskConfirmAcknowledged != value)
                {
                    _isRiskConfirmAcknowledged = value;
                    OnPropertyChanged();
                    System.Windows.Input.CommandManager.InvalidateRequerySuggested();
                }
            }
        }

        public ObservableCollection<string> RiskConfirmImpactBullets { get; } = new();
        private Func<Task>? _pendingRiskAction;

        public bool HasDefaultProfileBackup
        {
            get
            {
                try
                {
                    string sysDrive = Environment.GetEnvironmentVariable("SystemDrive");
                    if (string.IsNullOrWhiteSpace(sysDrive)) sysDrive = "C:";
                    string backupNtUser = Path.Combine(sysDrive + @"\", "Users", "Default_Backup_WinPurify", "NTUSER.DAT");
                    return File.Exists(backupNtUser);
                }
                catch
                {
                    return false;
                }
            }
        }

        private bool _isCredentialPurging;
        public bool IsCredentialPurging
        {
            get => _isCredentialPurging;
            set { if (_isCredentialPurging != value) { _isCredentialPurging = value; OnPropertyChanged(); } }
        }

        private string _credentialPurgeStatus = "스캔 완료: 선택된 계정을 안전하게 정화할 수 있습니다.";
        public string CredentialPurgeStatus
        {
            get => _credentialPurgeStatus;
            set { if (_credentialPurgeStatus != value) { _credentialPurgeStatus = value; OnPropertyChanged(); } }
        }

        private bool _terminateProcessesBeforePurge = true;
        public bool TerminateProcessesBeforePurge
        {
            get => _terminateProcessesBeforePurge;
            set { if (_terminateProcessesBeforePurge != value) { _terminateProcessesBeforePurge = value; OnPropertyChanged(); } }
        }

        public ObservableCollection<AccountSessionTarget> AccountTargets { get; } = new();
        public ObservableCollection<RemoteExecutionRecord> CommanderZeroTraceLogs { get; } = new();

        private string _latestCommanderConfirmationStatus = "🟢 원격 관제 채널 대기 중 (TLS 9874 / HMAC-SHA256 보호됨)";
        public string LatestCommanderConfirmationStatus
        {
            get => _latestCommanderConfirmationStatus;
            set { if (_latestCommanderConfirmationStatus != value) { _latestCommanderConfirmationStatus = value; OnPropertyChanged(); } }
        }

        private bool _hasCommanderConfirmation = false;
        public bool HasCommanderConfirmation
        {
            get => _hasCommanderConfirmation;
            set { if (_hasCommanderConfirmation != value) { _hasCommanderConfirmation = value; OnPropertyChanged(); } }
        }

        private string _lastCommanderConfirmationTime = "-";
        public string LastCommanderConfirmationTime
        {
            get => _lastCommanderConfirmationTime;
            set { if (_lastCommanderConfirmationTime != value) { _lastCommanderConfirmationTime = value; OnPropertyChanged(); } }
        }

        public ICommand OpenCredentialPurgeModalCommand { get; }
        public ICommand CloseCredentialPurgeModalCommand { get; }
        public ICommand ResetCredentialPurgeDefaultsCommand { get; }
        public ICommand ScanAccountTargetsCommand { get; }
        public ICommand PurgeSelectedAccountsCommand { get; }
        public ICommand SelectAllAccountTargetsCommand { get; }
        public ICommand DeselectAllAccountTargetsCommand { get; }
        public ICommand ApplyAccountScenarioCommand { get; }
        public ICommand ClearCommanderZeroTraceLogsCommand { get; }

        public ICommand CloseRemoteActionModalCommand { get; }
        public ICommand ClearRemoteExecutionHistoryCommand { get; }

        public ICommand ConfirmDefaultProfileWarningCommand { get; }
        public ICommand CloseDefaultProfileWarningCommand { get; }
        public ICommand RestoreDefaultProfileCommand { get; }
        public ICommand ConfirmRiskActionCommand { get; }
        public ICommand CancelRiskActionCommand { get; }

        public ICommand OpenLicenseModalCommand { get; }
        public ICommand CloseLicenseModalCommand { get; }
        public ICommand ResetLicenseDefaultsCommand { get; }
        public ICommand SwitchLicenseLanguageCommand { get; }

        // System Tray & Notification Center Commands
        public ICommand OpenTraySettingsModalCommand { get; }
        public ICommand CloseTraySettingsModalCommand { get; }
        public ICommand CancelTraySettingsModalCommand { get; }
        public ICommand SaveTraySettingsModalCommand { get; }
        public ICommand ResetTrayDefaultsCommand { get; }
        public ICommand SendTestTrayNotificationCommand { get; }
        public ICommand MinimizeToTrayCommand { get; }

        // GitHub Releases Live Auto-Update Properties & Commands
        private bool _isUpdateModalOpen;
        public bool IsUpdateModalOpen
        {
            get => _isUpdateModalOpen;
            set { if (_isUpdateModalOpen != value) { _isUpdateModalOpen = value; OnPropertyChanged(); } }
        }

        private bool _isCheckingUpdate;
        public bool IsCheckingUpdate
        {
            get => _isCheckingUpdate;
            set
            {
                if (_isCheckingUpdate != value)
                {
                    _isCheckingUpdate = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanCheckUpdate));
                }
            }
        }

        private bool _isUpdateAvailable;
        public bool IsUpdateAvailable
        {
            get => _isUpdateAvailable;
            set
            {
                if (_isUpdateAvailable != value)
                {
                    _isUpdateAvailable = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanConfirmStartUpdate));
                }
            }
        }

        private string _latestReleaseVersion = "";
        public string LatestReleaseVersion
        {
            get => _latestReleaseVersion;
            set
            {
                if (_latestReleaseVersion != value)
                {
                    _latestReleaseVersion = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsCurrentReleaseSkipped));
                }
            }
        }

        private string _releaseTitle = "";
        public string ReleaseTitle
        {
            get => _releaseTitle;
            set { if (_releaseTitle != value) { _releaseTitle = value; OnPropertyChanged(); } }
        }

        private string _releaseNotes = "";
        public string ReleaseNotes
        {
            get => _releaseNotes;
            set { if (_releaseNotes != value) { _releaseNotes = value; OnPropertyChanged(); } }
        }

        private string _updateDownloadUrl = "";
        public string UpdateDownloadUrl
        {
            get => _updateDownloadUrl;
            set { if (_updateDownloadUrl != value) { _updateDownloadUrl = value; OnPropertyChanged(); } }
        }

        private string _updateReleaseUrl = GitHubUpdateService.GitHubReleasesUrl;
        public string UpdateReleaseUrl
        {
            get => _updateReleaseUrl;
            set { if (_updateReleaseUrl != value) { _updateReleaseUrl = value; OnPropertyChanged(); } }
        }

        private bool _hasUpdateInstallerAsset;
        public bool HasUpdateInstallerAsset
        {
            get => _hasUpdateInstallerAsset;
            set
            {
                if (_hasUpdateInstallerAsset != value)
                {
                    _hasUpdateInstallerAsset = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanConfirmStartUpdate));
                }
            }
        }

        private string _updateAssetName = "WinPurifyPro-Setup.exe";
        public string UpdateAssetName
        {
            get => _updateAssetName;
            set { if (_updateAssetName != value) { _updateAssetName = value; OnPropertyChanged(); } }
        }

        private string _updateAssetSizeText = "확인 대기";
        public string UpdateAssetSizeText
        {
            get => _updateAssetSizeText;
            set { if (_updateAssetSizeText != value) { _updateAssetSizeText = value; OnPropertyChanged(); } }
        }

        private string _updateExpectedSha256 = "";
        public string UpdateExpectedSha256
        {
            get => _updateExpectedSha256;
            set
            {
                if (_updateExpectedSha256 != value)
                {
                    _updateExpectedSha256 = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(UpdateSha256Preview));
                }
            }
        }

        private string _updateSha256Source = "";
        public string UpdateSha256Source
        {
            get => _updateSha256Source;
            set
            {
                if (_updateSha256Source != value)
                {
                    _updateSha256Source = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(UpdateSha256Preview));
                }
            }
        }

        public string UpdateSha256Preview => string.IsNullOrWhiteSpace(UpdateExpectedSha256)
            ? "공식 .sha256 Fail-Closed 검증 대기"
            : string.IsNullOrWhiteSpace(UpdateSha256Source)
                ? $"SHA-256: {UpdateExpectedSha256[..Math.Min(16, UpdateExpectedSha256.Length)]}..."
                : $"SHA-256 ({UpdateSha256Source}): {UpdateExpectedSha256[..Math.Min(12, UpdateExpectedSha256.Length)]}...";

        public string UpdateExecutionModeText => AppEnvironment.IsInstalled
            ? "무소음 덮어쓰기 셀프 업데이트 (설정 보존)"
            : "설치 마법사 연동 업데이트 (경로 선택)";

        private bool _isUpdateConfirmPending;
        public bool IsUpdateConfirmPending
        {
            get => _isUpdateConfirmPending;
            set
            {
                if (_isUpdateConfirmPending != value)
                {
                    _isUpdateConfirmPending = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(ShowUpdateConfirmPanel));
                    OnPropertyChanged(nameof(ShowUpdateActionButtons));
                }
            }
        }

        private bool _autoCheckUpdatesOnStartup = true;
        public bool AutoCheckUpdatesOnStartup
        {
            get => _autoCheckUpdatesOnStartup;
            set
            {
                if (_autoCheckUpdatesOnStartup != value)
                {
                    _autoCheckUpdatesOnStartup = value;
                    OnPropertyChanged();
                    SaveUpdatePreferences();
                    AddLog(value
                        ? "[업데이트 설정] 앱 시작 시 GitHub 최신 버전 자동 확인이 활성화되었습니다."
                        : "[업데이트 설정] 앱 시작 시 자동 업데이트 확인이 비활성화되었습니다. (수동 확인 가능)");
                }
            }
        }

        private string _skippedUpdateVersion = "";
        public string SkippedUpdateVersion
        {
            get => _skippedUpdateVersion;
            set
            {
                string normalized = (value ?? string.Empty).Trim();
                if (!string.Equals(_skippedUpdateVersion, normalized, StringComparison.Ordinal))
                {
                    _skippedUpdateVersion = normalized;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsCurrentReleaseSkipped));
                    SaveUpdatePreferences();
                }
            }
        }

        private string _dismissedUpdateVersionThisSession = "";
        public bool IsCurrentReleaseSkipped =>
            !string.IsNullOrWhiteSpace(SkippedUpdateVersion) &&
            string.Equals(SkippedUpdateVersion, LatestReleaseVersion, StringComparison.OrdinalIgnoreCase);

        private bool _autoRestartAfterUpdate = true;
        public bool AutoRestartAfterUpdate
        {
            get => _autoRestartAfterUpdate;
            set
            {
                if (_autoRestartAfterUpdate != value)
                {
                    _autoRestartAfterUpdate = value;
                    OnPropertyChanged();
                    SaveUpdatePreferences();
                }
            }
        }

        private bool _isDownloadingUpdate;
        public bool IsDownloadingUpdate
        {
            get => _isDownloadingUpdate;
            set
            {
                if (_isDownloadingUpdate != value)
                {
                    _isDownloadingUpdate = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanConfirmStartUpdate));
                    OnPropertyChanged(nameof(CanCheckUpdate));
                    OnPropertyChanged(nameof(ShowUpdateConfirmPanel));
                    OnPropertyChanged(nameof(ShowUpdateActionButtons));
                }
            }
        }

        public bool IsBusyWarningForUpdate => (IsBusy || IsHandoverBusy) && IsUpdateAvailable;
        public bool CanStartUpdate => IsUpdateAvailable && HasUpdateInstallerAsset && !IsDownloadingUpdate && !IsCheckingUpdate && !IsBusy && !IsHandoverBusy;
        public bool CanConfirmStartUpdate => IsUpdateAvailable && HasUpdateInstallerAsset && !IsDownloadingUpdate && !IsBusy && !IsHandoverBusy;
        public bool CanCheckUpdate => !IsCheckingUpdate && !IsDownloadingUpdate;
        public bool ShowUpdateConfirmPanel => IsUpdateConfirmPending && !IsDownloadingUpdate;
        public bool ShowUpdateActionButtons => !IsUpdateConfirmPending && !IsDownloadingUpdate;

        private int _updateDownloadProgress;
        public int UpdateDownloadProgress
        {
            get => _updateDownloadProgress;
            set { if (_updateDownloadProgress != value) { _updateDownloadProgress = value; OnPropertyChanged(); } }
        }

        private string _updateProgressStageText = "셀프 업데이트 패키지 다운로드 및 무결성 검증 중...";
        public string UpdateProgressStageText
        {
            get => _updateProgressStageText;
            set { if (_updateProgressStageText != value) { _updateProgressStageText = value; OnPropertyChanged(); } }
        }

        private string _updateStatusText = "GitHub Releases 최신 버전 확인 대기 중";
        public string UpdateStatusText
        {
            get => _updateStatusText;
            set { if (_updateStatusText != value) { _updateStatusText = value; OnPropertyChanged(); } }
        }

        public ICommand CheckUpdateCommand { get; }
        public ICommand InstallUpdateCommand { get; }
        public ICommand ConfirmInstallUpdateCommand { get; }
        public ICommand CancelUpdateConfirmCommand { get; }
        public ICommand CancelUpdateDownloadCommand { get; }
        public ICommand OpenUpdateModalCommand { get; }
        public ICommand CloseUpdateModalCommand { get; }
        public ICommand OpenGitHubRepoCommand { get; }
        public ICommand OpenReleasesPageCommand { get; }
        public ICommand SkipThisUpdateVersionCommand { get; }
        public ICommand RemindLaterUpdateCommand { get; }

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
                    AddLog(value ? "[로그 설정] 작업 로그 컴퓨터 디스크 자동 저장이 활성화되었습니다." : "[로그 설정] 작업 로그 컴퓨터 디스크 자동 저장이 비활성화되었습니다.");
                }
            }
        }

        public string LogDirectoryPath => LoggerService.Instance.GetLogDirectory();
        public string CurrentLogFilePath => LoggerService.Instance.GetMainLogFilePath();

        public ICommand OpenLogFolderCommand { get; }
        public ICommand ExportLogsCommand { get; }
        public ICommand ClearLogConsoleCommand { get; }
        public ICommand ToggleAutoSaveLogsCommand { get; }

        // Theme Style Management (다크 / 회색 / 화이트 / 베이지)
        private string _currentTheme = "Dark";
        public string CurrentTheme
        {
            get => _currentTheme;
            set
            {
                if (_currentTheme != value)
                {
                    _currentTheme = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsDarkTheme));
                    OnPropertyChanged(nameof(IsGrayTheme));
                    OnPropertyChanged(nameof(IsWhiteTheme));
                    OnPropertyChanged(nameof(IsBeigeTheme));
                    ApplyTheme(value);
                }
            }
        }

        public bool IsDarkTheme => CurrentTheme == "Dark";
        public bool IsGrayTheme => CurrentTheme == "Gray";
        public bool IsWhiteTheme => CurrentTheme == "White";
        public bool IsBeigeTheme => CurrentTheme == "Beige";

        public ICommand ChangeThemeCommand { get; }

        public void ApplyTheme(string theme)
        {
            try
            {
                var app = System.Windows.Application.Current;
                if (app == null) return;

                switch (theme)
                {
                    case "Gray":
                        app.Resources["BgDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1E232B"));
                        app.Resources["BgCard"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#282F3A"));
                        app.Resources["BgCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#232933"));
                        app.Resources["BgSidebar"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#232933"));
                        app.Resources["BorderDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#3D4756"));
                        app.Resources["BorderCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#3D4756"));
                        app.Resources["TextPrimary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#F1F5F9"));
                        app.Resources["TextSecondary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#CBD5E1"));
                        app.Resources["TextMuted"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8"));
                        app.Resources["AccentCyan"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#38BDF8"));
                        app.Resources["AccentGreen"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#4ADE80"));
                        app.Resources["AccentAmber"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FBBF24"));
                        break;

                    case "White":
                        app.Resources["BgDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#F8FAFC"));
                        app.Resources["BgCard"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FFFFFF"));
                        app.Resources["BgCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FFFFFF"));
                        app.Resources["BgSidebar"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#F1F5F9"));
                        app.Resources["BorderDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#CBD5E1"));
                        app.Resources["BorderCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E2E8F0"));
                        app.Resources["TextPrimary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0F172A"));
                        app.Resources["TextSecondary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#334155"));
                        app.Resources["TextMuted"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"));
                        app.Resources["AccentCyan"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0284C7"));
                        app.Resources["AccentGreen"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#15803D"));
                        app.Resources["AccentAmber"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#B45309"));
                        break;

                    case "Beige":
                        app.Resources["BgDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#F5F0E6"));
                        app.Resources["BgCard"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FCFBF8"));
                        app.Resources["BgCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FCFBF8"));
                        app.Resources["BgSidebar"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FAF7F0"));
                        app.Resources["BorderDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E6DFD3"));
                        app.Resources["BorderCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#E6DFD3"));
                        app.Resources["TextPrimary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#2D241E"));
                        app.Resources["TextSecondary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#4A3F37"));
                        app.Resources["TextMuted"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#7A6B5E"));
                        app.Resources["AccentCyan"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0369A1"));
                        app.Resources["AccentGreen"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#166534"));
                        app.Resources["AccentAmber"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#92400E"));
                        break;

                    case "Dark":
                    default:
                        app.Resources["BgDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0B0F19"));
                        app.Resources["BgCard"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#111827"));
                        app.Resources["BgCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0F172A"));
                        app.Resources["BgSidebar"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#0F172A"));
                        app.Resources["BorderDark"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1E293B"));
                        app.Resources["BorderCardItem"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#1E293B"));
                        app.Resources["TextPrimary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#F8FAFC"));
                        app.Resources["TextSecondary"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#94A3B8"));
                        app.Resources["TextMuted"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#64748B"));
                        app.Resources["AccentCyan"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#38BDF8"));
                        app.Resources["AccentGreen"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#4ADE80"));
                        app.Resources["AccentAmber"] = new SolidColorBrush((Color)ColorConverter.ConvertFromString("#FBBF24"));
                        break;
                }

                OnPropertyChanged(nameof(SelectedCategory));
                OnPropertyChanged(nameof(ActiveModuleCategoryHighlight));
                OnPropertyChanged(nameof(SelectedSpecialSubCategory));
                OnPropertyChanged(nameof(HandoverDomainFilter));
                ApplyFilter();

                AddLog($"[테마 변경] {theme} 테마 스타일 적용 완료");
            }
            catch { }
        }

        public CommanderViewModel Commander { get; } = new CommanderViewModel();

        public string ScheduleFrequency
        {
            get => _scheduleTriggerType;
            set => ScheduleTriggerType = value;
        }

        private string _scheduleTriggerType = "WEEKLY"; // "STARTUP", "INTERVAL", "DAILY", "WEEKLY"
        public string ScheduleTriggerType
        {
            get => _scheduleTriggerType;
            set
            {
                if (_scheduleTriggerType != value)
                {
                    _scheduleTriggerType = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(ScheduleFrequency));
                    OnPropertyChanged(nameof(IsStartupSchedule));
                    OnPropertyChanged(nameof(IsIntervalSchedule));
                    OnPropertyChanged(nameof(IsDailySchedule));
                    OnPropertyChanged(nameof(IsWeeklySchedule));
                }
            }
        }

        public bool IsStartupSchedule => _scheduleTriggerType.Equals("STARTUP", StringComparison.OrdinalIgnoreCase);
        public bool IsIntervalSchedule => _scheduleTriggerType.Equals("INTERVAL", StringComparison.OrdinalIgnoreCase);
        public bool IsDailySchedule => _scheduleTriggerType.Equals("DAILY", StringComparison.OrdinalIgnoreCase);
        public bool IsWeeklySchedule => _scheduleTriggerType.Equals("WEEKLY", StringComparison.OrdinalIgnoreCase);

        private int _scheduleIntervalHours = 4;
        public int ScheduleIntervalHours
        {
            get => _scheduleIntervalHours;
            set { if (_scheduleIntervalHours != value) { _scheduleIntervalHours = Math.Clamp(value, 1, 24); OnPropertyChanged(); } }
        }

        private int _scheduleStartupDelayMinutes = 1;
        public int ScheduleStartupDelayMinutes
        {
            get => _scheduleStartupDelayMinutes;
            set { if (_scheduleStartupDelayMinutes != value) { _scheduleStartupDelayMinutes = Math.Clamp(value, 0, 15); OnPropertyChanged(); } }
        }

        private bool _scheduleRunOnLogon = false;
        public bool ScheduleRunOnLogon
        {
            get => _scheduleRunOnLogon;
            set { if (_scheduleRunOnLogon != value) { _scheduleRunOnLogon = value; OnPropertyChanged(); } }
        }

        private bool _scheduleCreateSafepoint = true;
        public bool ScheduleCreateSafepoint
        {
            get => _scheduleCreateSafepoint;
            set { if (_scheduleCreateSafepoint != value) { _scheduleCreateSafepoint = value; OnPropertyChanged(); } }
        }

        private string _scheduleModuleScope = "profile"; // "profile" or "custom"
        public string ScheduleModuleScope
        {
            get => _scheduleModuleScope;
            set
            {
                if (_scheduleModuleScope != value)
                {
                    _scheduleModuleScope = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(IsCustomModuleScope));
                }
            }
        }
        public bool IsCustomModuleScope => _scheduleModuleScope.Equals("custom", StringComparison.OrdinalIgnoreCase);

        private string _nextRunTimeFormatted = "조회 대기";
        public string NextRunTimeFormatted
        {
            get => _nextRunTimeFormatted;
            set { if (_nextRunTimeFormatted != value) { _nextRunTimeFormatted = value; OnPropertyChanged(); } }
        }

        private string _lastRunTimeFormatted = "없음";
        public string LastRunTimeFormatted
        {
            get => _lastRunTimeFormatted;
            set { if (_lastRunTimeFormatted != value) { _lastRunTimeFormatted = value; OnPropertyChanged(); } }
        }

        private string _lastRunStatus = "준비 완료";
        public string LastRunStatus
        {
            get => _lastRunStatus;
            set { if (_lastRunStatus != value) { _lastRunStatus = value; OnPropertyChanged(); } }
        }

        private int _scheduleDayOfWeek = 0; // 0: SUN, 1: MON, ..., 6: SAT
        public int ScheduleDayOfWeek
        {
            get => _scheduleDayOfWeek;
            set { if (_scheduleDayOfWeek != value) { _scheduleDayOfWeek = value; OnPropertyChanged(); OnPropertyChanged(nameof(ScheduleDayName)); } }
        }

        public string ScheduleDayName => ScheduleDayOfWeek switch
        {
            1 => "월요일 (MON)",
            2 => "화요일 (TUE)",
            3 => "수요일 (WED)",
            4 => "목요일 (THU)",
            5 => "금요일 (FRI)",
            6 => "토요일 (SAT)",
            _ => "일요일 (SUN)"
        };

        private int _scheduleHour = 3;
        public int ScheduleHour
        {
            get => _scheduleHour;
            set { if (_scheduleHour != value) { _scheduleHour = Math.Clamp(value, 0, 23); OnPropertyChanged(); OnPropertyChanged(nameof(ScheduleTimeFormatted)); } }
        }

        private int _scheduleMinute = 0;
        public int ScheduleMinute
        {
            get => _scheduleMinute;
            set { if (_scheduleMinute != value) { _scheduleMinute = Math.Clamp(value, 0, 59); OnPropertyChanged(); OnPropertyChanged(nameof(ScheduleTimeFormatted)); } }
        }

        public string ScheduleTimeFormatted => $"{ScheduleHour:D2}:{ScheduleMinute:D2}";

        private string _scheduleProfile = "safe"; // "all", "safe", "deep", "performance", "privacy", "custom"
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

        private SafepointRecord? _lastSafepoint = null;
        public SafepointRecord? LastSafepoint
        {
            get => _lastSafepoint;
            set
            {
                if (_lastSafepoint != value)
                {
                    _lastSafepoint = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(HasSafepoint));
                    OnPropertyChanged(nameof(SafepointStatusSummary));
                    OnPropertyChanged(nameof(SafepointTooltipText));
                }
            }
        }
        public bool HasSafepoint => LastSafepoint != null;
        public string SafepointStatusSummary => LastSafepoint == null
            ? "스냅샷 대기 중 (정화 실행 시 자동 생성)"
            : $"#{LastSafepoint.Id.Substring(0, Math.Min(6, LastSafepoint.Id.Length))} · {LastSafepoint.Timestamp:HH:mm:ss} · .reg {LastSafepoint.BackupRegFiles.Count}건";
        public string SafepointTooltipText => LastSafepoint == null
            ? "아직 생성된 Live Safepoint가 없습니다. 정화 실행 직전에 레지스트리 스냅샷이 자동으로 저장됩니다."
            : $"스냅샷 ID: {LastSafepoint.Id}\n생성 시각: {LastSafepoint.Timestamp:yyyy-MM-dd HH:mm:ss}\n백업된 레지스트리 파일: {LastSafepoint.BackupRegFiles.Count}건\n※ 삭제된 파일·브라우저 세션·자격증명은 레지스트리 롤백으로 복구되지 않습니다.";

        public object? ActiveModuleCategoryHighlight => IsModulesWorkspace ? (_selectedCategory ?? (object)"All") : "__NONE__";

        private TaskCategory? _selectedCategory = null;
        public TaskCategory? SelectedCategory
        {
            get => _selectedCategory;
            set
            {
                if (_selectedCategory != value)
                {
                    _selectedCategory = value;
                    if (_selectedCategory != TaskCategory.Special)
                    {
                        _selectedSpecialSubCategory = "All";
                        OnPropertyChanged(nameof(SelectedSpecialSubCategory));
                    }
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(ActiveModuleCategoryHighlight));
                    ApplyFilter();
                }
            }
        }

        private string _selectedSpecialSubCategory = "All";
        public string SelectedSpecialSubCategory
        {
            get => _selectedSpecialSubCategory;
            set
            {
                if (_selectedSpecialSubCategory != value)
                {
                    _selectedSpecialSubCategory = value;
                    OnPropertyChanged();
                    ApplyFilter();
                }
            }
        }

        public int SpecialSubCategoryCountAll => AllTasks.Count(t => t.Category == TaskCategory.Special);
        public int SpecialSubCategoryCountAccount => AllTasks.Count(t => t.Category == TaskCategory.Special && string.Equals(t.SubCategory, "Account", StringComparison.OrdinalIgnoreCase));
        public int SpecialSubCategoryCountFactoryReset => AllTasks.Count(t => t.Category == TaskCategory.Special && string.Equals(t.SubCategory, "FactoryReset", StringComparison.OrdinalIgnoreCase));
        public int SpecialSubCategoryCountProfile => AllTasks.Count(t => t.Category == TaskCategory.Special && string.Equals(t.SubCategory, "Profile", StringComparison.OrdinalIgnoreCase));

        private string _searchQuery = string.Empty;
        public string SearchQuery
        {
            get => _searchQuery;
            set
            {
                if (_searchQuery != value)
                {
                    _searchQuery = value;
                    OnPropertyChanged();
                    ApplyFilter();
                }
            }
        }

        private bool _isBusy;
        public bool IsBusy
        {
            get => _isBusy;
            set
            {
                if (_isBusy != value)
                {
                    _isBusy = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(CanStartUpdate));
                    OnPropertyChanged(nameof(CanConfirmStartUpdate));
                    OnPropertyChanged(nameof(IsBusyWarningForUpdate));
                }
            }
        }

        private string _statusText = "준비 완료 (Ready)";
        public string StatusText
        {
            get => _statusText;
            set { if (_statusText != value) { _statusText = value; OnPropertyChanged(); } }
        }

        private int _progressValue;
        public int ProgressValue
        {
            get => _progressValue;
            set { if (_progressValue != value) { _progressValue = value; OnPropertyChanged(); } }
        }

        private int _totalProgressMax = 100;
        public int TotalProgressMax
        {
            get => _totalProgressMax;
            set { if (_totalProgressMax != value) { _totalProgressMax = value; OnPropertyChanged(); } }
        }

        private long _totalReclaimableBytes;
        public long TotalReclaimableBytes
        {
            get => _totalReclaimableBytes;
            set
            {
                if (_totalReclaimableBytes != value)
                {
                    _totalReclaimableBytes = value;
                    OnPropertyChanged();
                    OnPropertyChanged(nameof(FormattedTotalSize));
                }
            }
        }

        public string FormattedTotalSize
        {
            get
            {
                if (TotalReclaimableBytes <= 0) return "0 MB";
                if (TotalReclaimableBytes < 1024 * 1024 * 1024)
                    return $"{(TotalReclaimableBytes / (1024.0 * 1024.0)):F1} MB";
                return $"{(TotalReclaimableBytes / (1024.0 * 1024.0 * 1024.0)):F2} GB";
            }
        }

        public int SelectedCount => AllTasks.Count(t => t.IsSelected);
        public int PreflightSafeCount => AllTasks.Count(t => t.IsSelected && t.Risk == RiskLevel.Safe && t.Category != TaskCategory.Special);
        public int PreflightDeepCount => AllTasks.Count(t => t.IsSelected && t.Risk == RiskLevel.Deep && t.Category != TaskCategory.Special);
        public int PreflightCriticalCount => AllTasks.Count(t => t.IsSelected && (t.Risk == RiskLevel.Risky || t.Category == TaskCategory.Special));
        public int PreflightRequiresAdminCount => AllTasks.Count(t => t.IsSelected && t.RequiresAdmin);
        public string PreflightSummaryText => SelectedCount == 0
            ? "사전 안전 점검: 선택된 모듈이 없습니다 (--worker-exec 격리 · 보호 PID 가드 대기 중)"
            : $"사전 점검 · 안전 {PreflightSafeCount} · 심층 {PreflightDeepCount} · 고위험/특수 {PreflightCriticalCount} · 관리자 필요 {PreflightRequiresAdminCount}개 · 격리: --worker-exec";
        public string PreflightRiskBadgeText => PreflightCriticalCount > 0
            ? $"CRITICAL ({PreflightCriticalCount})"
            : PreflightDeepCount > 0
                ? $"DEEP ({PreflightDeepCount})"
                : SelectedCount > 0 ? "SAFE" : "IDLE";

        private void NotifyPreflightChanged()
        {
            OnPropertyChanged(nameof(SelectedCount));
            OnPropertyChanged(nameof(PreflightSafeCount));
            OnPropertyChanged(nameof(PreflightDeepCount));
            OnPropertyChanged(nameof(PreflightCriticalCount));
            OnPropertyChanged(nameof(PreflightRequiresAdminCount));
            OnPropertyChanged(nameof(PreflightSummaryText));
            OnPropertyChanged(nameof(PreflightRiskBadgeText));
        }
        public int TotalTasksCount => AllTasks.Count;
        public int AllTasksCount => AllTasks.Count;
        public int PrivacyTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Privacy);
        public int BrowserTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Browser);
        public int SecurityTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Security);
        public int RegistryTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Registry);
        public int UpdateTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Update);
        public int SystemTasksCount => AllTasks.Count(t => t.Category == TaskCategory.System);
        public int StorageTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Storage);
        public int SpecialTasksCount => AllTasks.Count(t => t.Category == TaskCategory.Special);

        // Commands
        public ICommand ScanAllCommand { get; }
        public ICommand OptimizeSelectedCommand { get; }
        public ICommand RollbackSafepointCommand { get; }
        public ICommand QuickMaintenanceCommand { get; }
        public ICommand RunDiagnosticsCommand { get; }
        public ICommand ToggleScheduleCommand { get; }
        public ICommand OpenScheduleModalCommand { get; }
        public ICommand CloseScheduleModalCommand { get; }
        public ICommand ResetScheduleDefaultsCommand { get; }
        public ICommand SaveScheduleSettingsCommand { get; }
        public ICommand UnregisterScheduleCommand { get; }
        public ICommand RunScheduleNowCommand { get; }
        public ICommand RefreshScheduleStatusCommand { get; }
        public ICommand OpenCommanderModalCommand { get; }
        public ICommand CloseCommanderModalCommand { get; }
        public ICommand LaunchCommanderProcessCommand { get; }
        public ICommand SelectAllCommand { get; }
        public ICommand DeselectAllCommand { get; }
        public ICommand SelectSafePresetCommand { get; }
        public ICommand SelectDeepPresetCommand { get; }
        public ICommand SelectPerformancePresetCommand { get; }
        public ICommand SelectPrivacyPresetCommand { get; }
        public ICommand SelectZeroTracePresetCommand { get; }
        public ICommand FilterCategoryCommand { get; }
        public ICommand FilterSpecialSubCategoryCommand { get; }

        public MainViewModel()
        {
            ScanAllCommand = new RelayCommand(async _ => await ScanAllAsync(), _ => !IsBusy);
            OptimizeSelectedCommand = new RelayCommand(async _ => await RequestOptimizeWithWarningAsync(), _ => !IsBusy && SelectedCount > 0);
            RollbackSafepointCommand = new RelayCommand(async _ => await RollbackSafepointAsync(), _ => !IsBusy && HasSafepoint);
            QuickMaintenanceCommand = new RelayCommand(async _ => await RunQuickMaintenanceAsync(), _ => !IsBusy);
            RunDiagnosticsCommand = new RelayCommand(async _ => await RunDiagnosticsAsync(), _ => !IsBusy);
            ToggleScheduleCommand = new RelayCommand(_ => OpenScheduleModal());
            OpenScheduleModalCommand = new RelayCommand(_ => OpenScheduleModal());
            CloseScheduleModalCommand = new RelayCommand(_ => CancelScheduleModal());
            ResetScheduleDefaultsCommand = new RelayCommand(_ => ResetScheduleDefaults());
            SaveScheduleSettingsCommand = new RelayCommand(async _ => await SaveScheduleSettingsAsync(), _ => !IsBusy);
            UnregisterScheduleCommand = new RelayCommand(async _ => await RemoveScheduleAsync(), _ => !IsBusy);
            RunScheduleNowCommand = new RelayCommand(async _ => await RunScheduleNowAsync(), _ => !IsBusy);
            RefreshScheduleStatusCommand = new RelayCommand(async _ => await RefreshScheduleStatusAsync(), _ => !IsBusy);
            OpenCommanderModalCommand = new RelayCommand(_ => IsCommanderModalOpen = true);
            CloseCommanderModalCommand = new RelayCommand(_ => IsCommanderModalOpen = false);
            LaunchCommanderProcessCommand = new RelayCommand(_ => LaunchCommanderProcess());

            // Account & Credential Purge Command Bindings
            OpenCredentialPurgeModalCommand = new RelayCommand(_ => OpenCredentialPurgeModal());
            CloseCredentialPurgeModalCommand = new RelayCommand(_ => CancelCredentialPurgeModal());
            ResetCredentialPurgeDefaultsCommand = new RelayCommand(_ => ResetCredentialPurgeDefaults());
            ScanAccountTargetsCommand = new RelayCommand(async _ => await ScanAccountTargetsAsync(), _ => !IsCredentialPurging);
            PurgeSelectedAccountsCommand = new RelayCommand(_ => RequestPurgeAccountsWithWarning(), _ => !IsCredentialPurging && AccountTargets.Any(t => t.IsSelected));
            SelectAllAccountTargetsCommand = new RelayCommand(_ => { foreach (var t in AccountTargets) t.IsSelected = true; });
            DeselectAllAccountTargetsCommand = new RelayCommand(_ => { foreach (var t in AccountTargets) t.IsSelected = false; });
            ApplyAccountScenarioCommand = new RelayCommand(param =>
            {
                if (param is string presetId)
                {
                    AccountCredentialPurgeService.ApplyScenarioPreset(AccountTargets, presetId);
                    AddLog($"[계정 정화] 시나리오 프리셋 적용: {presetId}");
                }
            });

            ClearCommanderZeroTraceLogsCommand = new RelayCommand(_ =>
            {
                CommanderZeroTraceLogs.Clear();
                HasCommanderConfirmation = false;
                LatestCommanderConfirmationStatus = "🟢 원격 관제 채널 대기 중 (TLS 9874 / HMAC-SHA256 보호됨)";
            });

            CloseRemoteActionModalCommand = new RelayCommand(_ =>
            {
                _remoteActionCloseTimer?.Stop();
                IsRemoteActionModalOpen = false;
            });

            ClearRemoteExecutionHistoryCommand = new RelayCommand(_ =>
            {
                RemoteExecutionAuditService.Instance.ClearHistory();
                RemoteExecutionHistory.Clear();
                AddLog("[감사] 원격 실행 이력 초기화 완료");
            });

            ConfirmDefaultProfileWarningCommand = new RelayCommand(_ => ConfirmDefaultProfileWarning(), _ => IsDefaultProfileRiskAcknowledged);
            CloseDefaultProfileWarningCommand = new RelayCommand(_ => CloseDefaultProfileWarning());
            RestoreDefaultProfileCommand = new RelayCommand(_ => RequestRestoreDefaultProfileWithWarning(), _ => !IsBusy && HasDefaultProfileBackup);
            ConfirmRiskActionCommand = new RelayCommand(async _ => await ExecuteConfirmedRiskActionAsync(), _ => IsRiskConfirmAcknowledged && _pendingRiskAction != null);
            CancelRiskActionCommand = new RelayCommand(_ => CancelRiskConfirmationModal());

            // Dual-Language License Agreement Command Bindings (KO & EN)
            InitializeLicenseTexts();
            OpenLicenseModalCommand = new RelayCommand(_ =>
            {
                LicenseLanguage = "KO";
                IsLicenseModalOpen = true;
            });
            CloseLicenseModalCommand = new RelayCommand(_ =>
            {
                LicenseLanguage = "KO";
                IsLicenseModalOpen = false;
            });
            ResetLicenseDefaultsCommand = new RelayCommand(_ =>
            {
                LicenseLanguage = "KO";
                AddLog("[라이선스] 기본 보기 언어(한국어)로 복원했습니다.");
            });
            SwitchLicenseLanguageCommand = new RelayCommand(lang =>
            {
                if (lang is string s && (s == "KO" || s == "EN"))
                {
                    LicenseLanguage = s;
                }
            });

            // System Tray & Notification Center Command Bindings
            OpenTraySettingsModalCommand = new RelayCommand(_ => IsTraySettingsModalOpen = true);
            CancelTraySettingsModalCommand = new RelayCommand(_ => CancelTraySettingsModal());
            SaveTraySettingsModalCommand = new RelayCommand(_ =>
            {
                _traySettingsSnapshot = null;
                IsTraySettingsModalOpen = false;
            });
            CloseTraySettingsModalCommand = new RelayCommand(_ => CancelTraySettingsModal());
            ResetTrayDefaultsCommand = new RelayCommand(_ => ResetTrayDefaults());
            SendTestTrayNotificationCommand = new RelayCommand(_ =>
            {
                SystemTrayService.Instance.ShowTrayNotification(
                    "🔔 WinPurify Pro 트레이 알림 센터",
                    "시스템 트레이 작업 감시 및 알림 기능이 정상 작동 중입니다.",
                    TrayNotificationType.Info
                );
                AddLog("[트레이 알림] 테스트 트레이 알림 발송 완료");
            });
            MinimizeToTrayCommand = new RelayCommand(_ =>
            {
                SystemTrayService.Instance.ToggleMainWindow();
            });

            // 원격 실행 이력 초기 로드
            try
            {
                foreach (var rec in RemoteExecutionAuditService.Instance.GetRecentRecords(50))
                {
                    RemoteExecutionHistory.Add(rec);
                }
            }
            catch { }

            // 중앙 관제 콘솔 원격 명령 실행 이벤트 구독 (알람 및 동작 HUD 연동)
            RemoteAgentService.RemoteCommandExecuting += OnRemoteCommandExecuting;
            RemoteAgentService.RemoteCommandCompleted += OnRemoteCommandCompleted;

            SelectAllCommand = new RelayCommand(_ => SetSelection(true));
            DeselectAllCommand = new RelayCommand(_ => SetSelection(false));
            SelectSafePresetCommand = new RelayCommand(_ => ApplyPreset(RiskLevel.Safe));
            SelectDeepPresetCommand = new RelayCommand(_ => ApplyPreset(RiskLevel.Deep));
            SelectPerformancePresetCommand = new RelayCommand(_ => ApplyPerformanceProfile());
            SelectPrivacyPresetCommand = new RelayCommand(_ => ApplyPrivacyProfile());
            SelectZeroTracePresetCommand = new RelayCommand(_ => ApplyZeroTraceProfile());
            FilterCategoryCommand = new RelayCommand(cat =>
            {
                ActiveWorkspace = "Modules";
                if (cat is TaskCategory c) SelectedCategory = c;
                else SelectedCategory = null;
            });
            FilterSpecialSubCategoryCommand = new RelayCommand(sub =>
            {
                SelectedSpecialSubCategory = sub?.ToString() ?? "All";
            });

            ChangeThemeCommand = new RelayCommand(param =>
            {
                if (param is string t) CurrentTheme = t;
            });

            // Logging & File Auto-Save Commands (작업 log 기록 및 컴퓨터 자동 저장)
            OpenLogFolderCommand = new RelayCommand(_ =>
            {
                LoggerService.Instance.OpenLogFolder();
                AddLog($"[로그 탐색기] 컴퓨터 로그 저장 폴더 열기: {LoggerService.Instance.GetLogDirectory()}");
            });

            ExportLogsCommand = new RelayCommand(_ =>
            {
                try
                {
                    string desktop = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
                    string targetFile = Path.Combine(desktop, $"WinPurifyPro_Log_{DateTime.Now:yyyyMMdd_HHmmss}.txt");
                    bool success = LoggerService.Instance.ExportLogs(targetFile, LogConsole, "WinPurify Pro Main Client Operation Logs");
                    if (success)
                    {
                        AddLog($"[로그 내보내기] 현재 작업 로그를 바탕화면에 저장 완료: {Path.GetFileName(targetFile)}");
                    }
                    else
                    {
                        AddLog("[로그 내보내기 오류] 로그 파일 저장 실패");
                    }
                }
                catch (Exception ex)
                {
                    AddLog($"[로그 내보내기 오류] {ex.Message}");
                }
            });

            ClearLogConsoleCommand = new RelayCommand(_ =>
            {
                LogConsole.Clear();
                AddLog("[로그 초기화] 화면 상의 작업 로그 목록이 지워졌습니다. (컴퓨터 디스크 로그 파일은 영구 보존됨)");
            });

            ToggleAutoSaveLogsCommand = new RelayCommand(_ =>
            {
                AutoSaveLogs = !AutoSaveLogs;
            });

            // Load persisted auto-update user preferences before constructing commands/startup timer
            var updatePrefs = GitHubUpdateService.LoadUpdatePreferences();
            _autoCheckUpdatesOnStartup = updatePrefs.AutoCheckOnStartup;
            _autoRestartAfterUpdate = updatePrefs.AutoRestartAfterUpdate;
            _skippedUpdateVersion = updatePrefs.SkippedVersion ?? "";

            // GitHub Releases Live Auto-Update Command Bindings
            OpenUpdateModalCommand = new RelayCommand(_ =>
            {
                IsUpdateConfirmPending = false;
                IsUpdateModalOpen = true;
                _ = CheckForUpdatesAsync(isManual: true);
            });
            CloseUpdateModalCommand = new RelayCommand(_ =>
            {
                if (IsDownloadingUpdate)
                {
                    CancelUpdateDownload();
                }
                if (IsUpdateAvailable && !string.IsNullOrWhiteSpace(LatestReleaseVersion))
                {
                    _dismissedUpdateVersionThisSession = LatestReleaseVersion;
                }
                IsUpdateConfirmPending = false;
                IsUpdateModalOpen = false;
            });
            CheckUpdateCommand = new RelayCommand(async _ => await CheckForUpdatesAsync(isManual: true), _ => CanCheckUpdate);
            InstallUpdateCommand = new RelayCommand(_ =>
            {
                if (!CanStartUpdate) return;
                IsUpdateConfirmPending = true;
                UpdateStatusText = $"v{LatestReleaseVersion} 셀프 업데이트 진행 전 사용자 확인이 필요합니다.";
            }, _ => CanStartUpdate);
            ConfirmInstallUpdateCommand = new RelayCommand(async _ =>
            {
                if (!CanConfirmStartUpdate) return;
                IsUpdateConfirmPending = false;
                await DownloadAndApplyUpdateAsync();
            }, _ => CanConfirmStartUpdate);
            CancelUpdateConfirmCommand = new RelayCommand(_ =>
            {
                IsUpdateConfirmPending = false;
                UpdateStatusText = IsUpdateAvailable
                    ? $"새로운 버전(v{LatestReleaseVersion})이 발견되었습니다! 내용을 확인한 뒤 진행하세요."
                    : "GitHub Releases 최신 버전 확인 대기 중";
            });
            CancelUpdateDownloadCommand = new RelayCommand(_ => CancelUpdateDownload(), _ => IsDownloadingUpdate);
            OpenGitHubRepoCommand = new RelayCommand(_ =>
            {
                try
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = GitHubUpdateService.GitHubRepoUrl,
                        UseShellExecute = true
                    });
                }
                catch { }
            });
            OpenReleasesPageCommand = new RelayCommand(_ =>
            {
                try
                {
                    string target = GitHubUpdateService.IsAllowedGitHubHttpsUri(UpdateReleaseUrl, out var validated) && validated != null
                        ? validated.AbsoluteUri
                        : GitHubUpdateService.GitHubReleasesUrl;
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = target,
                        UseShellExecute = true
                    });
                }
                catch { }
            });
            SkipThisUpdateVersionCommand = new RelayCommand(_ =>
            {
                if (string.IsNullOrWhiteSpace(LatestReleaseVersion)) return;
                SkippedUpdateVersion = LatestReleaseVersion;
                _dismissedUpdateVersionThisSession = LatestReleaseVersion;
                IsUpdateConfirmPending = false;
                IsUpdateModalOpen = false;
                UpdateStatusText = $"v{LatestReleaseVersion} 업데이트 자동 알림을 건너뛰도록 설정했습니다. (수동 확인 가능)";
                AddLog($"[업데이트 건너뛰기] 사용자가 v{LatestReleaseVersion} 자동 업데이트 알림을 건너뛰었습니다.");
            }, _ => IsUpdateAvailable && !IsDownloadingUpdate);
            RemindLaterUpdateCommand = new RelayCommand(_ =>
            {
                if (!string.IsNullOrWhiteSpace(LatestReleaseVersion))
                {
                    _dismissedUpdateVersionThisSession = LatestReleaseVersion;
                }
                IsUpdateConfirmPending = false;
                IsUpdateModalOpen = false;
                UpdateStatusText = IsUpdateAvailable
                    ? $"v{LatestReleaseVersion} 업데이트를 나중에 적용하도록 보류했습니다."
                    : UpdateStatusText;
                AddLog($"[업데이트 보류] 사용자가 v{LatestReleaseVersion} 셀프 업데이트를 나중에 적용하기로 선택했습니다.");
            }, _ => !IsDownloadingUpdate);

            LoadTasks();
            InitializeHandoverWorkspace();
            InitializeResultsReporter();
            StartMetricsTracking();
            CheckScheduleStatus();

            // 다중 PC 중앙 관제 (Commander): 메뉴는 상시 접근 가능하되 클릭 시 관리자 확인 대화상자로 사용자 오동작 완벽 차단
            IsCommanderMenuVisible = true;

            if (AppEnvironment.IsPostUpdateLaunch)
            {
                StatusText = $"🎉 셀프 업데이트 완료 — WinPurify Pro v{AppVersion} 최신 버전 적용됨";
                UpdateStatusText = $"🎉 WinPurify Pro v{AppVersion} 셀프 업데이트가 성공적으로 완료되어 재실행되었습니다.";
                AddLog($"[셀프 업데이트 완료] WinPurify Pro v{AppVersion} 업데이트가 성공적으로 적용되어 자동 재실행되었습니다.");
                RunOnUiThread(() =>
                {
                    try
                    {
                        SystemTrayService.Instance.ShowTrayNotification(
                            "🎉 셀프 업데이트 완료",
                            $"WinPurify Pro v{AppVersion} 업데이트가 성공적으로 적용되었습니다.",
                            TrayNotificationType.Info);
                    }
                    catch { }
                }, asyncDispatch: true);
            }

            // 앱 기동 2.5초 후 백그라운드 최신 업데이트 자동 감지 -> 사용자 설정에 따라 알림 팝업 표시 (자동 설치 금지, 확인 후 적용)
            if (AutoCheckUpdatesOnStartup)
            {
                _ = Task.Run(async () =>
                {
                    await Task.Delay(2500);
                    await CheckForUpdatesAsync(isManual: false);
                });
            }
            else
            {
                AddLog("[백그라운드 업데이트 감지] 사용자 설정에 따라 앱 시작 시 자동 업데이트 확인을 건너뛰었습니다.");
            }
        }

        public void AddLog(string msg)
        {
            // 1. 컴퓨터 디스크 파일에 실시간 자동 저장
            if (AutoSaveLogs)
            {
                LoggerService.Instance.LogMain(msg);
            }

            // 2. UI 실시간 콘솔 갱신 (워커 스레드 데드락 및 앱 종료 시 예외 방지)
            try
            {
                var dispatcher = System.Windows.Application.Current?.Dispatcher;
                if (dispatcher == null || dispatcher.HasShutdownStarted || dispatcher.HasShutdownFinished)
                {
                    return;
                }

                void AppendUiLog()
                {
                    string timestamp = DateTime.Now.ToString("HH:mm:ss");
                    LogConsole.Insert(0, $"[{timestamp}] {msg}");
                    if (LogConsole.Count > 120) LogConsole.RemoveAt(LogConsole.Count - 1);
                }

                if (dispatcher.CheckAccess())
                {
                    AppendUiLog();
                }
                else
                {
                    dispatcher.BeginInvoke((Action)AppendUiLog);
                }
            }
            catch { }
        }

        private static void RunOnUiThread(Action action, bool asyncDispatch = false)
        {
            try
            {
                var dispatcher = System.Windows.Application.Current?.Dispatcher;
                if (dispatcher == null || dispatcher.HasShutdownStarted || dispatcher.HasShutdownFinished)
                {
                    return;
                }

                if (dispatcher.CheckAccess())
                {
                    action();
                }
                else if (asyncDispatch)
                {
                    dispatcher.BeginInvoke(action);
                }
                else
                {
                    dispatcher.Invoke(action);
                }
            }
            catch { }
        }

        public event PropertyChangedEventHandler? PropertyChanged;
        protected void OnPropertyChanged([CallerMemberName] string? propertyName = null)
        {
            PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
        }
    }
}
