import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  KeyRound,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserX,
  X
} from 'lucide-react';
import {
  CustomHandoverPreset,
  DetectedSessionArtifact,
  DetectedUserProfile,
  HANDOVER_PRESET_CATALOG,
  HandoverDryRunReport,
  HandoverExclusionRule,
  HandoverExecutionOptions,
  HandoverPresetMode,
  HandoverProgressState,
  HandoverScanPhase,
  HandoverVerificationSummary,
  computeHandoverReadiness,
  formatBytesReadable,
  getPresetDefaultExecutionOptions,
  getPresetMeta,
  normalizeHandoverExecutionOptions
} from '../handoverData';

export type ThemeId = 'dark' | 'gray' | 'white' | 'beige';

interface HandoverWorkspaceProps {
  theme: ThemeId;
  phase: HandoverScanPhase;
  statusBanner: string;
  preset: HandoverPresetMode;
  activeCustomPresetId: string | null;
  customPresets: CustomHandoverPreset[];
  executionOptions: HandoverExecutionOptions;
  profiles: DetectedUserProfile[];
  artifacts: DetectedSessionArtifact[];
  exclusions: HandoverExclusionRule[];
  progressState: HandoverProgressState | null;
  verification: HandoverVerificationSummary | null;
  dryRunReport: HandoverDryRunReport | null;
  isConfirmModalOpen: boolean;
  showDetailTooltips?: boolean;
  onRescan: () => void;
  onApplyPreset: (preset: HandoverPresetMode) => void;
  onChangeExecutionOptions: (next: HandoverExecutionOptions) => void;
  onSaveCustomPreset: (name: string, description: string) => { success: boolean; message: string };
  onApplyCustomPreset: (presetId: string) => void;
  onDeleteCustomPreset: (presetId: string) => void;
  onToggleProfile: (sid: string) => void;
  onToggleArtifact: (artifactId: string) => void;
  onSelectAllFiltered: (artifactIds: string[]) => void;
  onDeselectAllFiltered: (artifactIds: string[]) => void;
  onSaveExclusions: (rules: HandoverExclusionRule[]) => void;
  onExportReport: (format: 'html' | 'json') => void;
  onOpenReporter: () => void;
  onTriggerReboot: () => void;
  onOpenAccountWizard: () => void;
  onOpenConfirmModal: () => void;
  onCloseConfirmModal: () => void;
  onExecutePurge: (opts: HandoverExecutionOptions) => void;
  onDeployToLanFleet: () => void;
}

export const HandoverWorkspace: React.FC<HandoverWorkspaceProps> = ({
  theme,
  phase,
  statusBanner,
  preset,
  activeCustomPresetId,
  customPresets,
  executionOptions,
  profiles,
  artifacts,
  exclusions,
  progressState,
  verification,
  dryRunReport,
  isConfirmModalOpen,
  showDetailTooltips = false,
  onRescan,
  onApplyPreset,
  onChangeExecutionOptions,
  onSaveCustomPreset,
  onApplyCustomPreset,
  onDeleteCustomPreset,
  onToggleProfile,
  onToggleArtifact,
  onSelectAllFiltered,
  onDeselectAllFiltered,
  onSaveExclusions,
  onExportReport,
  onOpenReporter,
  onTriggerReboot,
  onOpenAccountWizard,
  onOpenConfirmModal,
  onCloseConfirmModal,
  onExecutePurge,
  onDeployToLanFleet
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<
    'all' | 'BrowserSession' | 'AppSession' | 'CredentialAndNetwork' | 'OsEnvironment' | 'PersonalFolder'
  >('all');
  const [dryRunTab, setDryRunTab] = useState<'targets' | 'excluded' | 'diff'>('targets');
  const [isCustomPresetOpen, setIsCustomPresetOpen] = useState(false);
  const [customPresetName, setCustomPresetName] = useState('');
  const [customPresetDesc, setCustomPresetDesc] = useState('');
  const [customPresetFeedback, setCustomPresetFeedback] = useState<string | null>(null);
  const confirmSnapshotRef = useRef<HandoverExecutionOptions | null>(null);
  const wasConfirmOpenRef = useRef(false);
  const [riskAck, setRiskAck] = useState(false);

  useEffect(() => {
    if (isConfirmModalOpen && !wasConfirmOpenRef.current) {
      confirmSnapshotRef.current = { ...executionOptions };
      setDryRunTab('targets');
      setRiskAck(false);
    }
    wasConfirmOpenRef.current = isConfirmModalOpen;
  }, [isConfirmModalOpen, executionOptions]);
  const [inspectedArtifactId, setInspectedArtifactId] = useState<string | null>(null);
  const [isExclusionModalOpen, setIsExclusionModalOpen] = useState(false);
  const [newExPath, setNewExPath] = useState('');
  const [newExLabel, setNewExLabel] = useState('');
  const [confirmRebootInline, setConfirmRebootInline] = useState(false);
  const [hoveredCardTooltip, setHoveredCardTooltip] = useState<{
    x: number;
    y: number;
    placement: 'top' | 'bottom';
    title: string;
    badge?: string;
    description: string;
    metaLeft?: string;
    metaRight?: string;
  } | null>(null);

  const showRowTooltip = (
    e: React.MouseEvent<HTMLElement>,
    payload: { title: string; badge?: string; description: string; metaLeft?: string; metaRight?: string }
  ) => {
    if (!showDetailTooltips) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const placement: 'top' | 'bottom' = rect.top < 170 ? 'bottom' : 'top';
    const x = Math.min(Math.max(rect.left + rect.width / 2, 176), (typeof window !== 'undefined' ? window.innerWidth : 1280) - 176);
    const y = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setHoveredCardTooltip({ x, y, placement, ...payload });
  };

  const hideRowTooltip = () => {
    setHoveredCardTooltip(null);
  };

  const isLight = theme === 'white' || theme === 'beige';

  const tokens = useMemo(() => {
    if (theme === 'white') {
      return {
        surface: 'bg-white border-slate-200 text-slate-900',
        surfaceSub: 'bg-slate-50 border-slate-200 text-slate-800',
        rowHover: 'hover:bg-slate-50',
        rowSelected: 'bg-sky-50/70',
        rowBorder: 'border-slate-200',
        muted: 'text-slate-500',
        secondary: 'text-slate-700',
        input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400',
        btnSecondary: 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800',
        progressTrack: 'bg-slate-200',
        logBox: 'bg-slate-900 text-slate-200 border-slate-300',
        accentBlue: 'text-blue-700',
        accentGreen: 'text-emerald-700',
        accentAmber: 'text-amber-700',
        accentRed: 'text-rose-700'
      };
    }
    if (theme === 'beige') {
      return {
        surface: 'bg-[#FCFBF8] border-[#E6DFD3] text-[#2D241E]',
        surfaceSub: 'bg-[#F5F0E6] border-[#E6DFD3] text-[#2D241E]',
        rowHover: 'hover:bg-[#F5F0E6]/60',
        rowSelected: 'bg-[#EFE9DC]',
        rowBorder: 'border-[#E6DFD3]',
        muted: 'text-[#6E6055]',
        secondary: 'text-[#4A3F37]',
        input: 'bg-[#FCFBF8] border-[#D6CEC0] text-[#2D241E] placeholder:text-[#8C7E72]',
        btnSecondary: 'bg-[#FCFBF8] hover:bg-[#EFE9DC] border-[#D6CEC0] text-[#2D241E]',
        progressTrack: 'bg-[#E6DFD3]',
        logBox: 'bg-[#2D241E] text-[#F5F0E6] border-[#D6CEC0]',
        accentBlue: 'text-[#0369A1]',
        accentGreen: 'text-[#15803D]',
        accentAmber: 'text-[#B45309]',
        accentRed: 'text-[#BE123C]'
      };
    }
    if (theme === 'gray') {
      return {
        surface: 'bg-[#282F3A] border-[#3D4756] text-slate-100',
        surfaceSub: 'bg-[#1E232B] border-[#3D4756] text-slate-200',
        rowHover: 'hover:bg-[#323B49]',
        rowSelected: 'bg-[#323B49]/80',
        rowBorder: 'border-[#3D4756]',
        muted: 'text-slate-400',
        secondary: 'text-slate-300',
        input: 'bg-[#1E232B] border-[#4B5563] text-slate-100 placeholder:text-slate-400',
        btnSecondary: 'bg-[#1E232B] hover:bg-[#323B49] border-[#4B5563] text-slate-200',
        progressTrack: 'bg-[#151920]',
        logBox: 'bg-[#151920] text-slate-300 border-[#3D4756]',
        accentBlue: 'text-sky-400',
        accentGreen: 'text-emerald-400',
        accentAmber: 'text-amber-400',
        accentRed: 'text-rose-400'
      };
    }
    return {
      surface: 'bg-[#0F172A] border-[#1E293B] text-slate-100',
      surfaceSub: 'bg-[#0B1120] border-[#1E293B] text-slate-200',
      rowHover: 'hover:bg-[#1E293B]/60',
      rowSelected: 'bg-[#1E293B]/75',
      rowBorder: 'border-[#1E293B]',
      muted: 'text-slate-400',
      secondary: 'text-slate-300',
      input: 'bg-[#0B1120] border-[#334155] text-slate-100 placeholder:text-slate-500',
      btnSecondary: 'bg-[#1E293B] hover:bg-[#334155] border-[#334155] text-slate-200',
      progressTrack: 'bg-slate-800',
      logBox: 'bg-[#070B14] text-slate-300 border-[#1E293B]',
      accentBlue: 'text-sky-400',
      accentGreen: 'text-emerald-400',
      accentAmber: 'text-amber-400',
      accentRed: 'text-rose-400'
    };
  }, [theme]);

  const previousProfilesCount = profiles.filter(p => !p.isSystemProtected && !p.isCurrentSession).length;
  const selectedProfilesCount = profiles.filter(p => p.selected).length;
  const activeArtifactsCount = artifacts.filter(a => a.detectedCount > 0 && !a.isExcluded).length;
  const selectedArtifactsCount = artifacts.filter(a => a.selected).length;

  const selectedReclaimBytes = useMemo(() => {
    const pBytes = profiles.filter(p => p.selected).reduce((acc, p) => acc + p.estimatedBytes, 0);
    const aBytes = artifacts.filter(a => a.selected).reduce((acc, a) => acc + a.estimatedBytes, 0);
    return pBytes + aBytes;
  }, [profiles, artifacts]);

  const filteredArtifacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artifacts.filter(a => {
      if (domainFilter !== 'all' && a.domainCategory !== domainFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.categoryLabel.toLowerCase().includes(q) ||
        a.targetPathsSummary.toLowerCase().includes(q) ||
        a.userScope.toLowerCase().includes(q)
      );
    });
  }, [artifacts, domainFilter, searchQuery]);

  const inspectedArtifact = useMemo(
    () => artifacts.find(a => a.artifactId === inspectedArtifactId) || null,
    [artifacts, inspectedArtifactId]
  );

  const isBusy = phase === 'scanning' || phase === 'purging';

  const readiness = useMemo(
    () => computeHandoverReadiness(profiles, artifacts, preset),
    [profiles, artifacts, preset]
  );

  const handleAddArtifactExclusion = (item: DetectedSessionArtifact) => {
    const baseId = item.artifactId.split('::')[0];
    if (exclusions.some(e => e.ruleType === 'ArtifactId' && (e.value === baseId || e.value === item.artifactId))) {
      return;
    }
    const nextRule: HandoverExclusionRule = {
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleType: 'ArtifactId',
      value: item.artifactId,
      label: item.title,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    onSaveExclusions([...exclusions, nextRule]);
  };

  const handleAddPathExclusion = () => {
    const trimmedPath = newExPath.trim();
    if (!trimmedPath) return;
    const label = newExLabel.trim() || trimmedPath;
    if (exclusions.some(e => e.ruleType === 'PathPrefix' && e.value.toLowerCase() === trimmedPath.toLowerCase())) {
      return;
    }
    const nextRule: HandoverExclusionRule = {
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ruleType: 'PathPrefix',
      value: trimmedPath,
      label,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    onSaveExclusions([...exclusions, nextRule]);
    setNewExPath('');
    setNewExLabel('');
  };

  const handleRemoveExclusion = (id: string) => {
    onSaveExclusions(exclusions.filter(r => r.id !== id));
  };

  const filteredIds = filteredArtifacts
    .filter(a => !a.isProtected && !a.isExcluded)
    .map(a => a.artifactId);

  const hasPendingReboot = Boolean(verification && verification.pendingRebootPaths.length > 0);

  return (
    <div className="space-y-4">
      {/* Top Action & Metric Strip (Single-Elevation) */}
      <div className={`border rounded-lg p-5 ${tokens.surface}`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-[18px] font-semibold tracking-tight break-keep">
              새 사용자 클린 환경 인수인계
            </h2>
            <p className={`text-[13px] break-words ${tokens.muted}`}>
              {statusBanner}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onRescan}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-50 ${tokens.btnSecondary}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${phase === 'scanning' ? 'animate-spin' : ''}`} />
              <span>환경 다시 스캔</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsExclusionModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-50 ${tokens.btnSecondary}`}
              title={showDetailTooltips ? '초기화 대상에서 영구 보존할 앱 또는 폴더 경로 예외 규칙을 관리합니다.' : undefined}
            >
              <Shield className="w-3.5 h-3.5 text-sky-500" />
              <span>예외 관리 ({exclusions.length})</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onOpenAccountWizard}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-50 ${tokens.btnSecondary}`}
              title={showDetailTooltips ? '현재 계정은 유지한 채 새 Windows 표준/관리자 계정을 안전하게 생성하고 전환합니다.' : undefined}
            >
              <UserPlus className="w-3.5 h-3.5 text-emerald-500" />
              <span>새 계정 마법사</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onDeployToLanFleet}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-50 ${tokens.btnSecondary}`}
              title={showDetailTooltips ? '작업실 LAN PC 전체에 새 사용자 클린 초기화 명령을 배포하고 PC별 검증 결과를 확인합니다.' : undefined}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>LAN PC 일괄 배포</span>
            </button>

            <button
              type="button"
              disabled={isBusy || (selectedProfilesCount === 0 && selectedArtifactsCount === 0)}
              onClick={onOpenConfirmModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap transition cursor-pointer disabled:opacity-45"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>드라이런 및 클린 초기화</span>
            </button>
          </div>
        </div>

        {/* Minimal 3-Metric Operational Strip (Zero Pills, Tabular Nums) */}
        <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t ${tokens.rowBorder}`}>
          <div
            className="flex items-baseline justify-between sm:block cursor-default"
            title={showDetailTooltips ? '현재 PC의 ProfileList 및 C:\\Users에서 탐지된 이전 사용자 프로필 계정 현황입니다.' : undefined}
            onMouseEnter={e =>
              showRowTooltip(e, {
                title: '탐지된 이전 사용자 프로필',
                badge: `${previousProfilesCount} 계정`,
                description: '현재 PC의 ProfileList 레지스트리 및 C:\\Users 경로에서 탐지된 이전 사용자 계정 프로필 현황입니다.',
                metaLeft: '대상: C:\\Users\\*',
                metaRight: `선택됨: ${selectedProfilesCount}개`
              })
            }
            onMouseLeave={hideRowTooltip}
          >
            <span className={`text-[12px] font-medium ${tokens.muted}`}>탐지된 이전 사용자 프로필</span>
            <div className={`text-[22px] font-semibold tabular-nums font-mono mt-0.5 ${previousProfilesCount > 0 ? tokens.accentRed : tokens.accentGreen}`}>
              {previousProfilesCount} <span className={`text-xs font-sans font-normal ${tokens.muted}`}>계정 (선택 {selectedProfilesCount})</span>
            </div>
          </div>
          <div
            className="flex items-baseline justify-between sm:block cursor-default"
            title={showDetailTooltips ? '브라우저, 메신저, 개발/AI 도구 및 OS 자격 증명 저장소에서 탐지된 로그인 흔적 영역입니다.' : undefined}
            onMouseEnter={e =>
              showRowTooltip(e, {
                title: '탐지된 로그인·앱·OS 자격 흔적',
                badge: `${activeArtifactsCount} 영역`,
                description: '웹 브라우저 세션, 메신저·업무 앱, AI/개발 도구 토큰, Windows 자격 증명 관리자 등에서 탐지된 잔여 흔적입니다.',
                metaLeft: `보존 예외: ${exclusions.length}건`,
                metaRight: `선택됨: ${selectedArtifactsCount}건`
              })
            }
            onMouseLeave={hideRowTooltip}
          >
            <span className={`text-[12px] font-medium ${tokens.muted}`}>탐지된 로그인·앱·OS 자격 흔적</span>
            <div className={`text-[22px] font-semibold tabular-nums font-mono mt-0.5 ${activeArtifactsCount > 0 ? tokens.accentAmber : tokens.accentGreen}`}>
              {activeArtifactsCount} <span className={`text-xs font-sans font-normal ${tokens.muted}`}>영역 (선택 {selectedArtifactsCount} · 보존 예외 {exclusions.length})</span>
            </div>
          </div>
          <div
            className="flex items-baseline justify-between sm:block cursor-default"
            title={showDetailTooltips ? '선택된 프로필 및 세션 캐시를 모두 소거했을 때 확보되는 디스크 공간 합계입니다.' : undefined}
            onMouseEnter={e =>
              showRowTooltip(e, {
                title: '회수 예정 공간 (선택 합계)',
                badge: formatBytesReadable(selectedReclaimBytes),
                description: '선택된 이전 사용자 프로필 폴더, 앱 캐시, 브라우저 데이터 및 개인 폴더를 정리할 때 즉시 확보되는 예상 디스크 용량입니다.',
                metaLeft: `선택 프로필 ${selectedProfilesCount}개 · 영역 ${selectedArtifactsCount}건`,
                metaRight: formatBytesReadable(selectedReclaimBytes)
              })
            }
            onMouseLeave={hideRowTooltip}
          >
            <span className={`text-[12px] font-medium ${tokens.muted}`}>회수 예정 공간 (선택 합계)</span>
            <div className={`text-[22px] font-semibold tabular-nums font-mono mt-0.5 ${tokens.accentGreen}`}>
              {formatBytesReadable(selectedReclaimBytes)}
            </div>
          </div>
        </div>
        {/* Pre-Flight Readiness Audit Strip */}
        <div className={`mt-4 pt-3 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs ${tokens.rowBorder}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className={`font-semibold ${tokens.accentBlue}`}>사전 준비도: {readiness.overallLabel}</span>
            <span className={tokens.muted}>· {readiness.overallSummary}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {readiness.checks.map(chk => (
              <span
                key={chk.id}
                title={chk.detail}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium cursor-default ${
                  chk.severity === 'Critical'
                    ? isLight
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-rose-950/50 border-rose-700/70 text-rose-300'
                    : chk.severity === 'Warning'
                      ? isLight
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-amber-950/45 border-amber-700/70 text-amber-300'
                      : isLight
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-emerald-950/45 border-emerald-700/70 text-emerald-300'
                }`}
              >
                <span className="opacity-80">{chk.title}</span>
                <span className="font-semibold">{chk.statusText}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Verification Proof Banner (Post-Purge) */}
      {verification && (
        <div
          className={`border rounded-lg p-4 space-y-3 ${
            verification.isCleanHandoverVerified
              ? isLight
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/35 border-emerald-700/70 text-emerald-100'
              : hasPendingReboot
                ? isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-amber-950/35 border-amber-700/70 text-amber-100'
                : isLight
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : 'bg-rose-950/35 border-rose-700/70 text-rose-100'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  verification.isCleanHandoverVerified
                    ? isLight ? 'text-emerald-700' : 'text-emerald-400'
                    : hasPendingReboot
                      ? isLight ? 'text-amber-700' : 'text-amber-400'
                      : isLight ? 'text-rose-700' : 'text-rose-400'
                }`}
              />
              <div className="text-[13px]">
                <div className="font-semibold flex flex-wrap items-center gap-2">
                  <span>
                    {verification.isCleanHandoverVerified
                      ? '클린 환경 검증 완료 — 새 사용자 인수인계 준비됨'
                      : hasPendingReboot
                        ? `사용 중 파일 ${verification.pendingRebootPaths.length}건 재부팅 자동 삭제 예약 완료`
                        : '부분 초기화 완료 (일부 잠금 항목 확인 필요)'}
                  </span>
                  <span className="px-2 py-0.5 rounded border border-emerald-500/50 bg-emerald-950/60 text-emerald-300 text-[11px] font-mono tabular-nums">
                    청정도 {verification.cleanlinessScore ?? 100}점
                  </span>
                </div>
                <div className="text-xs mt-0.5 font-mono tabular-nums opacity-90">
                  {verification.summaryMessage} · 검증 시각 {verification.completedAt}
                  {verification.provisionedAccountName ? ` · 새 계정 ${verification.provisionedAccountName}` : ''}
                  {verification.verificationDigest ? ` · SHA-256 ${verification.verificationDigest.slice(0, 16)}` : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAccountWizard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>새 계정 · 전환</span>
              </button>
              <button
                type="button"
                onClick={onOpenReporter}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>결과 리포터</span>
              </button>
              <button
                type="button"
                onClick={() => onExportReport('html')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>HTML 인증서</span>
              </button>
              <button
                type="button"
                onClick={() => onExportReport('json')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON 리포트</span>
              </button>
              {hasPendingReboot && !confirmRebootInline && (
                <button
                  type="button"
                  onClick={() => setConfirmRebootInline(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>지금 안전 재부팅</span>
                </button>
              )}
            </div>
          </div>

          {hasPendingReboot && (
            <div className={`border-t pt-2.5 text-xs space-y-1.5 ${isLight ? 'border-amber-200' : 'border-amber-800/60'}`}>
              <div className="font-medium">
                Windows Session Manager(PendingFileRenameOperations) 예약 경로:
              </div>
              <div className="font-mono text-[11px] max-h-20 overflow-y-auto space-y-0.5 opacity-90">
                {verification.pendingRebootPaths.map((p, idx) => (
                  <div key={idx} className="truncate">• {p}</div>
                ))}
              </div>
              {confirmRebootInline && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                  <span className="font-semibold">
                    재부팅 시 예약된 잠금 파일이 자동 삭제됩니다. 지금 시스템을 재부팅할까요?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmRebootInline(false)}
                      className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${tokens.btnSecondary}`}
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRebootInline(false);
                        onTriggerReboot();
                      }}
                      className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      5초 후 재부팅 실행
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Purging Real-Time 4-Step Stepper & Live Log State */}
      {phase === 'purging' && (
        <div className={`border rounded-lg p-4 space-y-3 ${tokens.surface}`}>
          <div className="flex items-center justify-between text-xs font-semibold gap-2">
            <span>
              [단계 {progressState?.stepIndex || 1}/4] {progressState?.stepTitle || '잠금 프로세스 해제 및 파일/자격증명 소거 중...'}
            </span>
            <span className="font-mono tabular-nums text-rose-500 shrink-0">
              {progressState?.percent ?? 45}%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-[11px]">
            {[
              { step: 1, label: '1. 잠금/예외 검증' },
              { step: 2, label: '2. 프로필/앱 소거' },
              { step: 3, label: '3. 재부팅 예약/정리' },
              { step: 4, label: '4. 2차 재스캔 검증' }
            ].map(s => {
              const current = progressState?.stepIndex || 1;
              const active = current >= s.step;
              return (
                <div
                  key={s.step}
                  className={`px-2.5 py-1.5 rounded border text-center font-medium truncate ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-rose-950/60 text-rose-200 border-rose-700/70'
                      : `${tokens.surfaceSub} ${tokens.muted}`
                  }`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>

          <div className={`w-full h-2 rounded overflow-hidden ${tokens.progressTrack}`}>
            <div
              className="h-full bg-rose-500 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(8, progressState?.percent ?? 35))}%` }}
            />
          </div>

          {progressState && (
            <div className={`rounded border p-2.5 font-mono text-[11px] space-y-1 max-h-24 overflow-y-auto ${tokens.logBox}`}>
              {progressState.currentItemLabel && (
                <div className="text-sky-400">▶ 현재 처리 대상: {progressState.currentItemLabel}</div>
              )}
              {progressState.recentLogs.slice(0, 4).map((line, i) => (
                <div key={i} className="truncate opacity-85">{line}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Situational Preset Policy Matrix, Custom Presets & Search */}
      <div className={`border rounded-lg p-3.5 space-y-3 ${tokens.surface}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="text-xs">
            <span className="font-semibold">상황별 클린 인수인계 정책</span>
            <span className={`mx-2 ${tokens.muted}`}>·</span>
            <span className={tokens.muted}>
              {activeCustomPresetId
                ? `활성: 사용자 정의 '${customPresets.find(p => p.id === activeCustomPresetId)?.name ?? ''}'`
                : `활성: ${getPresetMeta(preset).title}`}
            </span>
            <span className={`mx-2 ${tokens.muted}`}>·</span>
            <span className={`font-mono text-[11px] ${tokens.secondary}`}>
              Wi-Fi {executionOptions.includeWlanReset ? '소거' : '유지'} · Explorer{' '}
              {executionOptions.restartExplorer ? '재시작' : '유지'} · Startup{' '}
              {executionOptions.skipAutostartWipe ? '보존' : '정리'} · Temp/휴지통{' '}
              {executionOptions.runQuickMaintenance ? '정리' : '생략'} · 타세션{' '}
              {executionOptions.logoffDisconnectedSessions ? '로그오프' : '유지'} · 원격서비스{' '}
              {executionOptions.teardownRemoteAgent ? '철수' : '유지'} · 세이프포인트{' '}
              {executionOptions.createSafepoint ? 'ON' : 'OFF'}
              {executionOptions.createSystemRestorePoint ? ' · VSS복원지점 ON' : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsCustomPresetOpen(prev => !prev);
                setCustomPresetFeedback(null);
              }}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                isCustomPresetOpen
                  ? isLight
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-700 text-white border-slate-600'
                  : tokens.btnSecondary
              }`}
            >
              사용자 정의 프리셋 ({customPresets.length})
            </button>
            <div className="relative w-full sm:w-64">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${tokens.muted}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="브라우저, AI/개발도구, 앱, 경로 검색..."
                className={`w-full pl-8 pr-3 py-1.5 rounded-md border text-xs focus:outline-none ${tokens.input}`}
              />
            </div>
          </div>
        </div>

        {/* 8 Built-in Situational Presets (Single-Level 4-Col Grid) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {HANDOVER_PRESET_CATALOG.map(item => {
            const active = !activeCustomPresetId && preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isBusy}
                onClick={() => onApplyPreset(item.id)}
                title={showDetailTooltips ? item.summary : undefined}
                onMouseEnter={e =>
                  showRowTooltip(e, {
                    title: item.title,
                    badge: active ? '활성 정책' : item.situationTag,
                    description: item.summary,
                    metaLeft: `${item.removePreviousProfiles ? '이전 계정 제거' : '계정 유지 · 세션만 정리'} · Startup ${item.defaultOptions.skipAutostartWipe ? '보존' : '초기화'}`,
                    metaRight: `Wi-Fi ${item.defaultOptions.includeWlanReset ? '소거' : '유지'} · Temp ${item.defaultOptions.runQuickMaintenance ? '정리' : '유지'} · 원격 ${item.defaultOptions.teardownRemoteAgent ? '철수' : '유지'}`
                  })
                }
                onMouseLeave={hideRowTooltip}
                className={`text-left px-3 py-2 rounded-md border transition cursor-pointer disabled:opacity-50 ${
                  active
                    ? isLight
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-sky-950/60 text-sky-100 border-sky-500'
                    : `${tokens.surfaceSub} ${tokens.rowHover}`
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{item.shortLabel}</span>
                  <span className={`text-[10px] font-mono shrink-0 ${active ? 'opacity-90' : tokens.muted}`}>
                    {item.situationTag}
                  </span>
                </div>
                <div className={`text-[10.5px] mt-0.5 truncate ${active ? 'opacity-85' : tokens.muted}`}>
                  {item.removePreviousProfiles ? '프로필 제거' : '계정 유지'} ·{' '}
                  {item.defaultOptions.includeWlanReset ? 'Wi-Fi 소거' : 'Wi-Fi 보존'} ·{' '}
                  {item.defaultOptions.teardownRemoteAgent
                    ? '원격 철수'
                    : item.defaultOptions.runQuickMaintenance
                      ? 'Temp·휴지통 정리'
                      : '에이전트 유지'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Collapsible Custom Preset Manager */}
        {isCustomPresetOpen && (
          <div className={`border-t pt-3 space-y-2.5 ${tokens.rowBorder}`}>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customPresetName}
                onChange={e => setCustomPresetName(e.target.value)}
                placeholder="새 프리셋 이름 (예: 사내 노트북 반납용)"
                className={`flex-1 min-w-[180px] px-2.5 py-1.5 rounded-md border text-xs focus:outline-none ${tokens.input}`}
              />
              <input
                type="text"
                value={customPresetDesc}
                onChange={e => setCustomPresetDesc(e.target.value)}
                placeholder="설명 (선택: Wi-Fi 보존, 개발툴 포함 등)"
                className={`flex-1 min-w-[200px] px-2.5 py-1.5 rounded-md border text-xs focus:outline-none ${tokens.input}`}
              />
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  const res = onSaveCustomPreset(customPresetName, customPresetDesc);
                  setCustomPresetFeedback(res.message);
                  if (res.success) {
                    setCustomPresetName('');
                    setCustomPresetDesc('');
                  }
                }}
                className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                현재 선택 + 안전옵션 저장
              </button>
              {customPresetFeedback && (
                <span className={`text-[11px] font-medium ${tokens.accentBlue}`}>{customPresetFeedback}</span>
              )}
            </div>

            {customPresets.length === 0 ? (
              <div className={`text-[11px] ${tokens.muted}`}>
                저장된 사용자 정의 프리셋이 없습니다. 위 목록에서 대상과 안전 옵션을 조합한 뒤 이름을 입력해 저장하세요.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {customPresets.map(cp => {
                  const isActiveCustom = activeCustomPresetId === cp.id;
                  return (
                    <div
                      key={cp.id}
                      className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs ${
                        isActiveCustom
                          ? isLight
                            ? 'border-slate-900 bg-slate-100'
                            : 'border-sky-500 bg-sky-950/35'
                          : tokens.surfaceSub
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{cp.name}</div>
                        <div className={`text-[10.5px] font-mono truncate ${tokens.muted}`}>
                          {cp.removePreviousProfiles ? '프로필 제거' : '계정 유지'} · {cp.selectedArtifactIds.length}영역 · Wi-Fi{' '}
                          {cp.executionOptions.includeWlanReset ? '소거' : '유지'} · Temp{' '}
                          {cp.executionOptions.runQuickMaintenance ? '정리' : '생략'} · 원격{' '}
                          {cp.executionOptions.teardownRemoteAgent ? '철수' : '유지'}
                          {cp.description ? ` · ${cp.description}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onApplyCustomPreset(cp.id)}
                          className={`px-2 py-1 rounded border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
                        >
                          적용
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeleteCustomPreset(cp.id)}
                          className={`px-2 py-1 rounded border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${tokens.accentRed} ${tokens.rowBorder}`}
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Discovery Data Grid: 12-Col Bento Split (5 : 7) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Windows User Profiles & SID Table (5 cols) */}
        <section className={`xl:col-span-5 border rounded-lg overflow-hidden flex flex-col ${tokens.surface}`}>
          <div className={`px-4 py-2.5 border-b flex items-center justify-between ${tokens.rowBorder} ${tokens.surfaceSub}`}>
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <UserX className="w-4 h-4 text-rose-400" />
              <span>Windows 사용자 프로필 (ProfileList · C:\Users)</span>
            </div>
            <span className={`text-[11px] font-mono tabular-nums ${tokens.muted}`}>{profiles.length}건</span>
          </div>

          <div className="max-h-[420px] overflow-y-auto" onScroll={hideRowTooltip}>
            {phase === 'scanning' ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3].map(idx => (
                  <div key={idx} className={`h-10 rounded border animate-pulse ${tokens.surfaceSub}`} />
                ))}
              </div>
            ) : profiles.length === 0 ? (
              <div className={`p-8 text-center text-xs ${tokens.muted}`}>
                삭제 가능한 이전 사용자 프로필이 발견되지 않았습니다.
              </div>
            ) : (
              profiles.map(p => {
                const locked = p.isSystemProtected || p.isCurrentSession;
                return (
                  <div
                    key={p.sid}
                    title={showDetailTooltips ? `${p.username} (${p.accountType}): ${p.statusText} | ${p.profilePath}` : undefined}
                    onMouseEnter={e =>
                      showRowTooltip(e, {
                        title: p.username,
                        badge: p.accountType,
                        description: p.statusText,
                        metaLeft: p.profilePath,
                        metaRight: p.isSystemProtected ? '보호됨' : formatBytesReadable(p.estimatedBytes)
                      })
                    }
                    onMouseLeave={hideRowTooltip}
                    onClick={() => !locked && !isBusy && onToggleProfile(p.sid)}
                    className={`px-4 py-2.5 flex items-center gap-3 border-b last:border-b-0 ${tokens.rowBorder} ${
                      locked ? 'opacity-65 cursor-not-allowed' : `cursor-pointer ${tokens.rowHover}`
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={p.selected}
                      disabled={locked || isBusy}
                      onChange={() => {}}
                      className="w-3.5 h-3.5 rounded accent-rose-600 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[13px] font-semibold truncate">{p.username}</span>
                          {p.isDisconnectedSessionLoaded && p.sessionStateLabel && (
                            <span className="px-1.5 py-0.5 rounded border border-amber-500/50 bg-amber-950/50 text-amber-300 text-[10px] font-mono shrink-0">
                              {p.sessionStateLabel}
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] font-mono tabular-nums font-medium shrink-0">
                          {p.isSystemProtected ? '보호됨' : formatBytesReadable(p.estimatedBytes)}
                        </span>
                      </div>
                      <div className={`flex items-center justify-between gap-2 text-[11px] mt-0.5 ${tokens.muted}`}>
                        <span className="font-mono truncate">{p.profilePath}</span>
                        <span className="font-mono tabular-nums shrink-0">{p.lastUsedTimeText}</span>
                      </div>
                      <div className={`text-[11px] mt-0.5 ${p.isSystemProtected ? tokens.accentGreen : tokens.muted}`}>
                        {p.accountType}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: App / Browser / AI Dev Tools / Credential / Folder Table (7 cols) */}
        <section className={`xl:col-span-7 border rounded-lg overflow-hidden flex flex-col ${tokens.surface}`}>
          <div className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <KeyRound className="w-4 h-4 text-sky-400" />
              <span>앱 · 브라우저 · AI/개발도구 · 자격증명 · 개인폴더</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 text-[11px]">
                {(
                  [
                    { id: 'all', label: '전체' },
                    { id: 'BrowserSession', label: '브라우저' },
                    { id: 'AppSession', label: '앱/AI/메신저' },
                    { id: 'CredentialAndNetwork', label: '자격증명/네트워크' },
                    { id: 'OsEnvironment', label: 'OS 환경/자동실행' },
                    { id: 'PersonalFolder', label: '개인폴더' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDomainFilter(tab.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer transition ${
                      domainFilter === tab.id
                        ? isLight
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-700 text-white'
                        : `${tokens.muted} hover:opacity-80`
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className={`flex items-center gap-1 pl-2 border-l ${tokens.rowBorder}`}>
                <button
                  type="button"
                  disabled={isBusy || filteredIds.length === 0}
                  onClick={() => onSelectAllFiltered(filteredIds)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-40 ${tokens.btnSecondary}`}
                >
                  전체 선택
                </button>
                <button
                  type="button"
                  disabled={isBusy || filteredIds.length === 0}
                  onClick={() => onDeselectAllFiltered(filteredIds)}
                  className={`px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-40 ${tokens.btnSecondary}`}
                >
                  선택 해제
                </button>
              </div>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto" onScroll={hideRowTooltip}>
            {phase === 'scanning' ? (
              <div className="p-4 space-y-2">
                {[1, 2, 3, 4, 5].map(idx => (
                  <div key={idx} className={`h-10 rounded border animate-pulse ${tokens.surfaceSub}`} />
                ))}
              </div>
            ) : filteredArtifacts.length === 0 ? (
              <div className={`p-10 text-center text-xs ${tokens.muted}`}>
                {searchQuery
                  ? `'${searchQuery}' 조건과 일치하는 탐지 항목이 없습니다.`
                  : '남아 있는 앱/브라우저 세션 또는 자격 증명 흔적이 없습니다.'}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className={`text-[11px] border-b ${tokens.rowBorder} ${tokens.surfaceSub} ${tokens.muted}`}>
                  <tr>
                    <th className="py-2 pl-4 pr-2 w-8">선택</th>
                    <th className="py-2 px-2">대상 영역 및 경로 (행 클릭 시 상세·잠금 확인)</th>
                    <th className="py-2 px-2 w-16 text-right">탐지</th>
                    <th className="py-2 px-2 w-20 text-right">용량</th>
                    <th className="py-2 pl-1 pr-3 w-12 text-right">상세</th>
                  </tr>
                </thead>
                <tbody className="text-[12.5px]">
                  {filteredArtifacts.map(item => {
                    const isInspected = inspectedArtifactId === item.artifactId;
                    const disabled = Boolean(item.isProtected || item.isExcluded || isBusy);
                    return (
                      <tr
                        key={item.artifactId}
                        title={showDetailTooltips ? `${item.title}: ${item.description}` : undefined}
                        onMouseEnter={e =>
                          showRowTooltip(e, {
                            title: item.title,
                            badge: item.categoryLabel,
                            description: item.description,
                            metaLeft: `${item.userScope} · ${item.targetPathsSummary}`,
                            metaRight: formatBytesReadable(item.estimatedBytes)
                          })
                        }
                        onMouseLeave={hideRowTooltip}
                        onClick={() => setInspectedArtifactId(isInspected ? null : item.artifactId)}
                        className={`border-b last:border-b-0 ${tokens.rowBorder} ${
                          isInspected
                            ? tokens.rowSelected
                            : item.isProtected || item.isExcluded
                              ? 'opacity-65 cursor-pointer'
                              : `cursor-pointer ${tokens.rowHover}`
                        }`}
                      >
                        <td
                          className="py-2.5 pl-4 pr-2 align-middle"
                          onClick={e => {
                            e.stopPropagation();
                            if (!disabled) onToggleArtifact(item.artifactId);
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={item.selected}
                            disabled={disabled}
                            onChange={() => {}}
                            className="w-3.5 h-3.5 rounded accent-sky-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-medium leading-snug">
                            {item.title}
                          </div>
                          <div className={`text-[11px] font-mono truncate max-w-[390px] ${item.isExcluded ? tokens.accentBlue : tokens.muted}`}>
                            {item.categoryLabel} · {item.userScope} · {item.isExcluded ? item.exclusionReason || '보존 예외 적용됨' : item.targetPathsSummary}
                          </div>
                        </td>
                        <td className={`py-2.5 px-2 text-right font-mono tabular-nums text-[12px] ${item.detectedCount > 0 ? tokens.accentAmber : tokens.muted}`}>
                          {item.detectedCount}건
                        </td>
                        <td className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-[12px] ${tokens.accentGreen}`}>
                          {formatBytesReadable(item.estimatedBytes)}
                        </td>
                        <td className="py-2.5 pl-1 pr-3 text-right">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setInspectedArtifactId(isInspected ? null : item.artifactId);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
                            title={showDetailTooltips ? '실제 파일 경로 및 잠금 프로세스 힌트 상세 보기' : undefined}
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* Detail & Lock Inspector Panel (Opens when inspecting an artifact) */}
      {inspectedArtifact && (
        <div className={`border rounded-lg p-4 space-y-3 ${tokens.surface}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold">{inspectedArtifact.title}</div>
              <div className={`text-xs mt-0.5 ${tokens.muted}`}>
                {inspectedArtifact.categoryLabel} · 범위: {inspectedArtifact.userScope}{showDetailTooltips && inspectedArtifact.description ? ` · ${inspectedArtifact.description}` : ''}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!inspectedArtifact.isExcluded && !inspectedArtifact.isProtected && (
                <button
                  type="button"
                  onClick={() => handleAddArtifactExclusion(inspectedArtifact)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-semibold whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
                >
                  <Shield className="w-3.5 h-3.5 text-sky-500" />
                  <span>이 항목 보존 예외 추가</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setInspectedArtifactId(null)}
                className={`p-1.5 rounded border cursor-pointer ${tokens.btnSecondary}`}
                title="상세 패널 닫기"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className={`border rounded-md p-3 ${tokens.surfaceSub}`}>
              <div className={`font-semibold mb-1.5 ${tokens.secondary}`}>탐지된 로컬 / 레지스트리 대상 경로</div>
              <div className="font-mono text-[11px] space-y-1 max-h-28 overflow-y-auto">
                {inspectedArtifact.targetPaths.length > 0 ? (
                  inspectedArtifact.targetPaths.map((p, idx) => (
                    <div key={idx} className="break-all">• {p}</div>
                  ))
                ) : (
                  <div className={tokens.muted}>경로 정보 없음</div>
                )}
              </div>
            </div>

            <div className={`border rounded-md p-3 ${tokens.surfaceSub}`}>
              <div className={`font-semibold mb-1.5 ${tokens.secondary}`}>잠금 해제 및 연관 프로세스 힌트</div>
              <div className="text-[11px] space-y-1.5">
                <div>
                  <span className={tokens.muted}>선종료 대상 프로세스: </span>
                  <span className="font-mono">
                    {inspectedArtifact.associatedProcesses && inspectedArtifact.associatedProcesses.length > 0
                      ? inspectedArtifact.associatedProcesses.join(', ')
                      : '연관 백그라운드 프로세스 없음'}
                  </span>
                </div>
                {inspectedArtifact.lockedHints && (
                  <div className={tokens.accentAmber}>잠금 안내: {inspectedArtifact.lockedHints}</div>
                )}
                {inspectedArtifact.isExcluded && (
                  <div className={tokens.accentBlue}>
                    예외 상태: {inspectedArtifact.exclusionReason || '보존 예외 목록에 의해 초기화에서 제외됨'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Dry-Run Simulation & Live SafePoint Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-2xl border rounded-xl p-6 space-y-4 max-h-[90vh] flex flex-col ${tokens.surface}`}>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-rose-500/15 text-rose-500 border border-rose-500/30 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold">사전 드라이런 미리보기 및 세이프포인트 초기화 확인</h3>
                <p className={`text-xs mt-1 leading-relaxed ${tokens.muted}`}>
                  삭제 전 실제 영향 범위와 보호 대상을 시뮬레이션 검증합니다. 현재 로그인 계정과 시스템 필수 계정(SYSTEM · Public · Default), 보존 예외 목록({exclusions.length}건)은 안전 가드에 의해 보호됩니다.
                </p>
              </div>
            </div>

            {/* 4-Metric Dry-Run Summary Row (Hairline Strip, Zero Nested Cards) */}
            <div className={`grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y text-xs ${tokens.rowBorder}`}>
              <div>
                <div className={tokens.muted}>제거 이전 프로필</div>
                <div className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${tokens.accentRed}`}>
                  {dryRunReport ? dryRunReport.profilesToRemoveCount : selectedProfilesCount}개
                </div>
              </div>
              <div>
                <div className={tokens.muted}>초기화 영역</div>
                <div className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${tokens.accentBlue}`}>
                  {dryRunReport ? dryRunReport.artifactsToPurgeCount : selectedArtifactsCount}영역
                </div>
              </div>
              <div>
                <div className={tokens.muted}>예외 · 시스템 보호</div>
                <div className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${tokens.accentGreen}`}>
                  {dryRunReport ? dryRunReport.protectedSystemCount + dryRunReport.excludedItemsCount : exclusions.length}건
                </div>
              </div>
              <div>
                <div className={tokens.muted}>회수 예정 용량</div>
                <div className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${tokens.accentGreen}`}>
                  {formatBytesReadable(dryRunReport ? dryRunReport.estimatedReclaimBytes : selectedReclaimBytes)}
                </div>
              </div>
            </div>

            {dryRunReport && dryRunReport.activeLockingProcesses.length > 0 && (
              <div className={`text-[11px] font-mono px-3 py-2 border rounded-md ${tokens.surfaceSub}`}>
                <span className={tokens.accentAmber}>실행 중 잠금 프로세스 감지: </span>
                <span>{dryRunReport.activeLockingProcesses.join(', ')}</span>
              </div>
            )}

            {/* Dry-Run Preview Tabs + Scrollable List */}
            <div className={`border rounded-lg overflow-hidden flex-1 min-h-0 flex flex-col ${tokens.rowBorder}`}>
              <div className={`px-3 py-2 border-b flex items-center justify-between gap-2 text-xs ${tokens.rowBorder} ${tokens.surfaceSub}`}>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDryRunTab('targets')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      dryRunTab === 'targets'
                        ? isLight ? 'bg-slate-900 text-white' : 'bg-rose-600 text-white'
                        : tokens.btnSecondary
                    }`}
                  >
                    소거 예정 ({dryRunReport ? dryRunReport.plannedTargets.length : selectedProfilesCount + selectedArtifactsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDryRunTab('excluded')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      dryRunTab === 'excluded'
                        ? isLight ? 'bg-slate-900 text-white' : 'bg-emerald-700 text-white'
                        : tokens.btnSecondary
                    }`}
                  >
                    보존 · 보호 목록 ({dryRunReport ? dryRunReport.protectedOrExcluded.length : exclusions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDryRunTab('diff')}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      dryRunTab === 'diff'
                        ? isLight ? 'bg-slate-900 text-white' : 'bg-sky-600 text-white'
                        : tokens.btnSecondary
                    }`}
                  >
                    변경 전후(Diff)
                  </button>
                </div>
                <span className={`text-[11px] ${tokens.muted}`}>무삭제 시뮬레이션 결과</span>
              </div>

              <div className={`max-h-44 overflow-y-auto divide-y text-xs ${tokens.rowBorder}`}>
                {dryRunTab === 'targets' ? (
                  dryRunReport && dryRunReport.plannedTargets.length > 0 ? (
                    dryRunReport.plannedTargets.map(item => (
                      <div key={item.id} className={`px-3 py-2 flex items-center justify-between gap-3 border-b last:border-b-0 ${tokens.rowBorder}`}>
                        <div className="min-w-0">
                          <div className="font-medium truncate">{item.title}</div>
                          <div className={`text-[11px] font-mono truncate ${tokens.muted}`}>
                            {item.actionLabel} · {item.pathsSummary}
                          </div>
                        </div>
                        <span className={`font-mono tabular-nums text-[11px] shrink-0 ${tokens.accentGreen}`}>
                          {formatBytesReadable(item.estimatedBytes)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className={`p-4 text-center text-xs ${tokens.muted}`}>선택된 소거 대상이 없습니다.</div>
                  )
                ) : dryRunTab === 'excluded' ? (
                  dryRunReport && dryRunReport.protectedOrExcluded.length > 0 ? (
                    dryRunReport.protectedOrExcluded.map(item => (
                      <div key={item.id} className={`px-3 py-2 flex items-center justify-between gap-3 border-b last:border-b-0 ${tokens.rowBorder}`}>
                        <div className="min-w-0">
                          <div className="font-medium truncate">{item.title}</div>
                          <div className={`text-[11px] font-mono truncate ${tokens.accentGreen}`}>
                            {item.exclusionNote || item.actionLabel} · {item.pathsSummary}
                          </div>
                        </div>
                        <span className={`text-[11px] shrink-0 ${tokens.muted}`}>보존됨</span>
                      </div>
                    ))
                  ) : (
                    <div className={`p-4 text-center text-xs ${tokens.muted}`}>현재 계정 및 시스템 보호 항목이 여기에 표시됩니다.</div>
                  )
                ) : (
                  <div className="p-3 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className={tokens.muted}>사용자 프로필 변경</span>
                      <span className={`font-mono font-semibold ${selectedProfilesCount > 0 ? tokens.accentRed : tokens.accentGreen}`}>
                        {profiles.length}개 중 -{selectedProfilesCount}개 제거 ({profiles.length - selectedProfilesCount}개 유지)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={tokens.muted}>세션 · 자격증명 · 앱 영역</span>
                      <span className={`font-mono font-semibold ${selectedArtifactsCount > 0 ? tokens.accentBlue : tokens.muted}`}>
                        {artifacts.length}개 중 -{selectedArtifactsCount}개 초기화 (제외/보호 {exclusions.length}건)
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={tokens.muted}>사전 스냅샷 / 복구 가능성</span>
                      <span className={`font-mono font-semibold ${executionOptions.createSafepoint ? tokens.accentGreen : tokens.accentAmber}`}>
                        {executionOptions.createSafepoint ? 'Live Safepoint (.reg) 생성 · 파일/세션 영구 삭제' : '스냅샷 미사용 · 즉시 영구 변경'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={tokens.muted}>옵션 변경 내역</span>
                      <span className="font-mono text-right">
                        {[
                          executionOptions.terminateProcesses ? '잠금 프로세스 안전 종료' : null,
                          executionOptions.logoffDisconnectedSessions ? '연결 끊김 세션 로그오프' : null,
                          executionOptions.includeWlanReset ? 'Wi-Fi 프로필 초기화' : null,
                          executionOptions.runQuickMaintenance ? '고속 유지보수(임시/DNS/휴지통)' : null,
                          executionOptions.createSystemRestorePoint ? 'Windows 복원 지점 생성' : null,
                          executionOptions.restartExplorer ? 'Explorer 재시작' : null
                        ].filter(Boolean).join(' · ') || '추가 옵션 없음'}
                      </span>
                    </div>
                    <div className={`pt-1.5 border-t ${tokens.rowBorder} ${tokens.muted}`}>
                      ※ --worker-exec 분리 워커와 보호 PID 가드로 메인 앱 프로세스 및 현재 활성 계정은 보호됩니다.
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.terminateProcesses}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, terminateProcesses: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-rose-600"
                />
                <span>잠금 프로세스 선종료 (Chrome, Edge, Cursor, VS Code, 카카오톡, Office 프로세스 종료)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.createSafepoint}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, createSafepoint: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>실행 직전 Live Safepoint 레지스트리 스냅샷 자동 백업 (권장)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.schedulePendingReboot}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, schedulePendingReboot: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-amber-600"
                />
                <span>사용 중인 잠금 파일이 남으면 재부팅 시 자동 삭제 예약 (PendingFileRenameOperations)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.includeWlanReset}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, includeWlanReset: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>저장된 Wi-Fi(WLAN) 프로파일 및 네트워크 공유 인증까지 함께 소거 (공용·교육장/원격 작업 시 해제 권장)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.restartExplorer}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, restartExplorer: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>OS 환경 초기화 후 explorer.exe 안전 재시작 (작업표시줄·시작메뉴 캐시 즉시 반영)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.teardownRemoteAgent}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, teardownRemoteAgent: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-emerald-600"
                />
                <span>인수인계 완료 후 벤치 원격 에이전트·서비스(WinPurifyAgentService)·방화벽 포트(9874/9871) 자동 정리</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.runQuickMaintenance}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, runQuickMaintenance: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>초기화 완료 후 휴지통 비우기 · DNS 캐시 플러시 · Temp 임시 파일 고속 정리 (출고·매각·공용 리셋 권장)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.skipAutostartWipe}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, skipAutostartWipe: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-emerald-600"
                />
                <span>공용 Startup/Run 자동실행 프로그램 보존 (키오스크·교육장 고정 프로그램 유지)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.logoffDisconnectedSessions}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, logoffDisconnectedSessions: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-amber-500"
                />
                <span>연결 끊김(Fast User Switching) 상태의 이전 사용자 Windows 세션 자동 로그오프 후 프로필 삭제 (권장)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={executionOptions.createSystemRestorePoint}
                  onChange={e => onChangeExecutionOptions({ ...executionOptions, createSystemRestorePoint: e.target.checked })}
                  className="w-3.5 h-3.5 rounded accent-violet-500"
                />
                <span>초기화 실행 직전 Windows 시스템 복원 지점(VSS Restore Point) 추가 생성 (선택 · 약 10~20초 소요)</span>
              </label>
            </div>

            {(() => {
              const profilesCount = dryRunReport ? dryRunReport.profilesToRemoveCount : selectedProfilesCount;
              const artifactsCount = dryRunReport ? dryRunReport.artifactsToPurgeCount : selectedArtifactsCount;
              const needsAck =
                profilesCount > 0 ||
                artifactsCount > 0 ||
                executionOptions.includeWlanReset ||
                preset === 'FullMachineReset' ||
                preset === 'ResaleFactoryClean';

              return (
                <>
                  {needsAck && (
                    <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/60 space-y-1.5 text-xs">
                      <div className="font-semibold text-rose-200 leading-relaxed">
                        ⚠️ 영구 영향 범위: {profilesCount > 0 ? `이전 사용자 프로필 ${profilesCount}개 영구 삭제 · ` : ''}
                        소거 영역 {artifactsCount}건{executionOptions.includeWlanReset ? ' · Wi-Fi(WLAN) 프로파일 초기화' : ''}
                        {executionOptions.terminateProcesses ? ' · 잠금 프로세스 강제 종료' : ''} (삭제된 데이터·자격증명은 복구 불가)
                      </div>
                      <label className="flex items-center gap-2 font-bold text-white cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={riskAck}
                          onChange={e => setRiskAck(e.target.checked)}
                          className="w-4 h-4 rounded accent-rose-500 cursor-pointer shrink-0"
                        />
                        <span>위 드라이런 소거 목록과 영구 삭제·자격증명 파기 영향을 모두 확인했으며 실행에 동의합니다.</span>
                      </label>
                    </div>
                  )}

                  <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${tokens.rowBorder}`}>
                    <span className={`inline-flex items-center gap-1.5 text-[11px] ${tokens.muted}`}>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>비파괴 드라이런 + Live SafePoint 백업 후 실행</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const activeCustom = activeCustomPresetId
                            ? customPresets.find(p => p.id === activeCustomPresetId)
                            : undefined;
                          onChangeExecutionOptions(
                            activeCustom
                              ? normalizeHandoverExecutionOptions(activeCustom.executionOptions)
                              : getPresetDefaultExecutionOptions(preset)
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                      >
                        정책 기본값 복원
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const snap = confirmSnapshotRef.current;
                          if (snap) {
                            onChangeExecutionOptions(snap);
                          }
                          setRiskAck(false);
                          onCloseConfirmModal();
                        }}
                        className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        disabled={needsAck && !riskAck}
                        onClick={() => onExecutePurge(executionOptions)}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        세이프포인트 백업 후 초기화 실행
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Whitelist / Exclusion Manager Modal */}
      {isExclusionModalOpen && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-xl border rounded-xl p-6 space-y-4 ${tokens.surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-sky-500 shrink-0" />
                <div>
                  <h3 className="text-base font-semibold">인수인계 보존 예외 목록 (Whitelist Manager)</h3>
                  <p className={`text-xs mt-0.5 ${tokens.muted}`}>
                    여기에 등록된 앱 세션 또는 폴더 경로는 초기화 스캔 및 삭제에서 자동으로 보호됩니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewExPath('');
                  setNewExLabel('');
                  setIsExclusionModalOpen(false);
                }}
                className={`p-1.5 rounded border cursor-pointer ${tokens.btnSecondary}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`border rounded-lg p-3.5 space-y-2.5 ${tokens.surfaceSub}`}>
              <div className="text-xs font-semibold">새 경로 예외 규칙 추가</div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newExPath}
                  onChange={e => setNewExPath(e.target.value)}
                  placeholder="예: C:\WorkData\SharedTemplates"
                  className={`sm:col-span-7 px-3 py-1.5 rounded border text-xs font-mono focus:outline-none ${tokens.input}`}
                />
                <input
                  type="text"
                  value={newExLabel}
                  onChange={e => setNewExLabel(e.target.value)}
                  placeholder="설명 라벨 (선택)"
                  className={`sm:col-span-3 px-3 py-1.5 rounded border text-xs focus:outline-none ${tokens.input}`}
                />
                <button
                  type="button"
                  onClick={handleAddPathExclusion}
                  disabled={!newExPath.trim()}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>추가</span>
                </button>
              </div>
            </div>

            <div className={`border rounded-lg overflow-hidden ${tokens.rowBorder}`}>
              <div className={`px-3.5 py-2 border-b text-xs font-semibold flex justify-between ${tokens.rowBorder} ${tokens.surfaceSub}`}>
                <span>등록된 보존 예외 규칙</span>
                <span className="font-mono tabular-nums">{exclusions.length}건</span>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-800/30">
                {exclusions.length === 0 ? (
                  <div className={`p-6 text-center text-xs ${tokens.muted}`}>
                    등록된 보존 예외가 없습니다. 항목 상세 패널이나 위 입력창에서 추가할 수 있습니다.
                  </div>
                ) : (
                  exclusions.map(rule => (
                    <div key={rule.id} className={`px-3.5 py-2.5 flex items-center justify-between gap-3 border-b last:border-b-0 ${tokens.rowBorder}`}>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{rule.label}</div>
                        <div className={`text-[11px] font-mono truncate ${tokens.muted}`}>
                          [{rule.ruleType}] {rule.value} · 등록일 {rule.createdAt}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveExclusion(rule.id)}
                        className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${tokens.btnSecondary}`}
                      >
                        해제
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewExPath('');
                  setNewExLabel('');
                  if (exclusions.length > 0) {
                    onSaveExclusions([]);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
              >
                기본값 복원 (예외 초기화)
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewExPath('');
                  setNewExLabel('');
                  setIsExclusionModalOpen(false);
                }}
                className={`px-4 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
      {showDetailTooltips && hoveredCardTooltip && (
        <div
          style={{
            left: `${hoveredCardTooltip.x}px`,
            top: `${hoveredCardTooltip.y}px`,
            transform: hoveredCardTooltip.placement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)'
          }}
          className={`pointer-events-none fixed z-[9999] w-80 p-3 rounded-xl border shadow-2xl backdrop-blur-md ${
            isLight
              ? 'bg-white/95 border-sky-400/70 text-slate-900'
              : 'bg-slate-950/95 border-sky-500/70 text-slate-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-700/40 mb-1.5">
            <div className="font-bold text-xs truncate">{hoveredCardTooltip.title}</div>
            {hoveredCardTooltip.badge && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/15 text-sky-400 shrink-0">
                {hoveredCardTooltip.badge}
              </span>
            )}
          </div>
          <p className="text-[11px] opacity-90 leading-relaxed mb-2 font-normal">{hoveredCardTooltip.description}</p>
          {(hoveredCardTooltip.metaLeft || hoveredCardTooltip.metaRight) && (
            <div className="flex items-center justify-between gap-2 text-[10px] opacity-80 pt-1.5 border-t border-slate-700/40">
              <span className="truncate font-mono">{hoveredCardTooltip.metaLeft}</span>
              <span className="font-bold shrink-0">{hoveredCardTooltip.metaRight}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
