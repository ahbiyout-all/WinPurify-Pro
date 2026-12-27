import React, { useMemo, useState } from 'react';
import { Eye, Play, RotateCcw, Shield, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { ModuleItem } from '../modulesData';
import type { ThemeId } from './HandoverWorkspace';

export type OptimizationPresetId = 'Safe' | 'Deep' | 'Performance' | 'Privacy' | 'ZeroTrace';

export interface SafepointMeta {
  id: string;
  timestamp: string;
  regFileCount: number;
  note?: string;
}

interface PreflightStatusBarProps {
  theme: ThemeId;
  modules: ModuleItem[];
  hasSafepoint: boolean;
  safepointMeta: SafepointMeta | null;
  isProcessing: boolean;
  onRollback: () => void;
  onApplyPresetById: (preset: OptimizationPresetId) => void;
  formatSize: (bytes: number) => string;
}

const PRESET_OPTIONS: Array<{ id: OptimizationPresetId; label: string; desc: string }> = [
  { id: 'Safe', label: 'Safe', desc: '안전 등급(Safe) 모듈만 선택 (특수 제외)' },
  { id: 'Performance', label: '작업실·성능', desc: 'System·Storage·Update (Safe/Deep, 특수 제외)' },
  { id: 'Privacy', label: '개인정보', desc: 'Privacy·Browser·Security 전체 (특수 제외)' },
  { id: 'Deep', label: 'Deep', desc: 'Safe/Deep 등급 전체 (Risky·특수 제외)' },
  { id: 'ZeroTrace', label: '완전 초기화', desc: '개인정보·브라우저·보안 + 핵심 정크 (특수 제외)' }
];

export function matchesOptimizationPreset(m: ModuleItem, preset: OptimizationPresetId): boolean {
  if (m.category === 'Special') return false;
  switch (preset) {
    case 'Safe':
      return m.risk === 'Safe';
    case 'Deep':
      return m.risk === 'Safe' || m.risk === 'Deep';
    case 'Performance':
      return (
        (m.category === 'System' || m.category === 'Storage' || m.category === 'Update') &&
        (m.risk === 'Safe' || m.risk === 'Deep')
      );
    case 'Privacy':
      return m.category === 'Privacy' || m.category === 'Browser' || m.category === 'Security';
    case 'ZeroTrace':
      if (m.category === 'Privacy' || m.category === 'Browser' || m.category === 'Security') {
        return true;
      }
      if (m.category === 'Storage') {
        return (
          m.id.includes('recycle-bin') ||
          m.id.includes('wer-crash') ||
          m.id.includes('crash-dumps') ||
          m.id.includes('crash-memory') ||
          m.id.includes('wer-reports') ||
          m.id.includes('temp') ||
          m.id.includes('hiberfil') ||
          m.id.includes('wsearch-edb') ||
          m.id.includes('prefetch')
        );
      }
      return false;
    default:
      return false;
  }
}

export const PreflightStatusBar: React.FC<PreflightStatusBarProps> = ({
  theme,
  modules,
  hasSafepoint,
  safepointMeta,
  isProcessing,
  onRollback,
  onApplyPresetById,
  formatSize
}) => {
  const [isDiffOpen, setIsDiffOpen] = useState(false);
  const [previewPreset, setPreviewPreset] = useState<OptimizationPresetId>('Safe');
  const [diffTab, setDiffTab] = useState<'added' | 'removed' | 'kept'>('added');

  const isLight = theme === 'white' || theme === 'beige';

  const tokens = useMemo(() => {
    if (theme === 'white') {
      return {
        panel: 'bg-white border-slate-200 text-slate-900',
        sub: 'bg-slate-50 border-slate-200 text-slate-700',
        muted: 'text-slate-500',
        btn: 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800',
        modal: 'bg-white border-slate-300 text-slate-900'
      };
    }
    if (theme === 'beige') {
      return {
        panel: 'bg-[#FAF7F2] border-[#DDD3C4] text-[#2D241E]',
        sub: 'bg-[#F3EDE3] border-[#DDD3C4] text-[#4A3F36]',
        muted: 'text-[#7A6B5E]',
        btn: 'bg-[#EFE7DB] hover:bg-[#E5DAC9] border-[#CFC3B2] text-[#2D241E]',
        modal: 'bg-[#FAF7F2] border-[#CFC3B2] text-[#2D241E]'
      };
    }
    if (theme === 'gray') {
      return {
        panel: 'bg-[#2A2F38] border-[#3E4552] text-slate-100',
        sub: 'bg-[#22272F] border-[#3E4552] text-slate-200',
        muted: 'text-slate-400',
        btn: 'bg-[#343A46] hover:bg-[#414957] border-[#4B5563] text-slate-100',
        modal: 'bg-[#262B33] border-[#4B5563] text-slate-100'
      };
    }
    return {
      panel: 'bg-slate-900/90 border-slate-800 text-slate-100',
      sub: 'bg-slate-950/70 border-slate-800 text-slate-200',
      muted: 'text-slate-400',
      btn: 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100',
      modal: 'bg-slate-900 border-slate-700 text-slate-100'
    };
  }, [theme]);

  const stats = useMemo(() => {
    const selected = modules.filter(m => m.selected);
    const safeCount = selected.filter(m => m.risk === 'Safe' && m.category !== 'Special').length;
    const deepCount = selected.filter(m => m.risk === 'Deep' && m.category !== 'Special').length;
    const criticalCount = selected.filter(m => m.risk === 'Risky' || m.category === 'Special').length;
    const adminCount = selected.filter(m => m.requiresAdmin).length;
    const bytes = selected.reduce((acc, m) => acc + (m.estimatedKb || 0) * 1024, 0);
    return { total: selected.length, safeCount, deepCount, criticalCount, adminCount, bytes };
  }, [modules]);

  const diff = useMemo(() => {
    const added: ModuleItem[] = [];
    const removed: ModuleItem[] = [];
    const kept: ModuleItem[] = [];
    let currentBytes = 0;
    let nextBytes = 0;

    for (const m of modules) {
      const mBytes = (m.estimatedKb || 0) * 1024;
      const willSelect = matchesOptimizationPreset(m, previewPreset);
      if (m.selected) currentBytes += mBytes;
      if (willSelect) nextBytes += mBytes;

      if (!m.selected && willSelect) added.push(m);
      else if (m.selected && !willSelect) removed.push(m);
      else if (m.selected && willSelect) kept.push(m);
    }

    return {
      added,
      removed,
      kept,
      currentBytes,
      nextBytes,
      deltaBytes: nextBytes - currentBytes
    };
  }, [modules, previewPreset]);

  const riskBadge = stats.criticalCount > 0
    ? { label: `CRITICAL (${stats.criticalCount})`, cls: isLight ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-rose-950 text-rose-300 border-rose-700', Icon: ShieldAlert }
    : stats.deepCount > 0
      ? { label: `DEEP (${stats.deepCount})`, cls: isLight ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-amber-950 text-amber-300 border-amber-700', Icon: Shield }
      : stats.total > 0
        ? { label: 'SAFE', cls: isLight ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-950 text-emerald-300 border-emerald-700', Icon: ShieldCheck }
        : { label: 'IDLE', cls: isLight ? 'bg-slate-100 text-slate-600 border-slate-300' : 'bg-slate-800 text-slate-400 border-slate-700', Icon: Shield };

  const RiskIcon = riskBadge.Icon;
  const activeDiffList = diffTab === 'added' ? diff.added : diffTab === 'removed' ? diff.removed : diff.kept;

  return (
    <>
      <div className={`p-3 rounded-lg border space-y-2.5 ${tokens.panel}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${riskBadge.cls}`}>
              <RiskIcon className="w-3 h-3" />
              <span>{riskBadge.label}</span>
            </span>
            <span className="font-semibold">실시간 사전 안전 점검</span>
            <span className={`font-mono text-[11px] tabular-nums ${tokens.muted}`}>
              안전 {stats.safeCount} · 심층 {stats.deepCount} · 고위험/특수 {stats.criticalCount} · 관리자 필요 {stats.adminCount}개
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsDiffOpen(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold transition cursor-pointer ${tokens.btn}`}
          >
            <Eye className="w-3.5 h-3.5 text-sky-500" />
            <span>프리셋 변경 비교 (Dry-Run Diff)</span>
          </button>
        </div>

        <div className={`px-3 py-2 rounded-md border flex flex-wrap items-center justify-between gap-2 text-[11px] ${tokens.sub}`}>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className={`font-semibold ${hasSafepoint ? (isLight ? 'text-purple-700' : 'text-purple-300') : tokens.muted}`}>
              {hasSafepoint && safepointMeta
                ? `복원 지점 준비됨 (#${safepointMeta.id} · ${safepointMeta.timestamp} · .reg ${safepointMeta.regFileCount}건)`
                : hasSafepoint
                  ? '복원 지점 준비됨 (1-Click Undo 가능)'
                  : '복원 지점 대기 중 (정화 실행 직전 자동 생성)'}
            </span>
            <span className={`font-mono ${tokens.muted}`}>
              격리: --worker-exec · 보호 PID 가드 · ※ 삭제된 파일·세션은 .reg 롤백 제외
            </span>
          </div>
          <button
            type="button"
            disabled={!hasSafepoint || isProcessing}
            onClick={onRollback}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-purple-700 hover:bg-purple-600 text-white text-[11px] font-semibold transition disabled:opacity-40 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>1-Click 롤백</span>
          </button>
        </div>
      </div>

      {isDiffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className={`w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${tokens.modal}`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${tokens.sub}`}>
              <div>
                <h3 className="text-sm font-bold">프리셋 변경 전후 비교 (Dry-Run Diff)</h3>
                <p className={`text-[11px] mt-0.5 ${tokens.muted}`}>
                  현재 선택 상태를 기준으로 선택한 프리셋을 적용했을 때 추가·해제·유지되는 모듈을 미리 확인합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDiffOpen(false)}
                className={`p-1 rounded border cursor-pointer ${tokens.btn}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <div className="flex flex-wrap gap-1.5">
                {PRESET_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPreviewPreset(opt.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold transition cursor-pointer ${
                      previewPreset === opt.id
                        ? 'bg-sky-600 text-white border-sky-500'
                        : tokens.btn
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className={`p-3 rounded-lg border grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs ${tokens.sub}`}>
                <div>
                  <div className={tokens.muted}>추가될 모듈</div>
                  <div className={`text-base font-mono font-bold tabular-nums ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>
                    +{diff.added.length}개
                  </div>
                </div>
                <div>
                  <div className={tokens.muted}>해제될 모듈</div>
                  <div className={`text-base font-mono font-bold tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                    -{diff.removed.length}개
                  </div>
                </div>
                <div>
                  <div className={tokens.muted}>유지될 모듈</div>
                  <div className="text-base font-mono font-bold tabular-nums">
                    ={diff.kept.length}개
                  </div>
                </div>
                <div>
                  <div className={tokens.muted}>예상 회수 변화</div>
                  <div className={`text-base font-mono font-bold tabular-nums ${diff.deltaBytes >= 0 ? (isLight ? 'text-sky-700' : 'text-sky-400') : (isLight ? 'text-amber-700' : 'text-amber-400')}`}>
                    {diff.deltaBytes >= 0 ? '+' : '-'}{formatSize(Math.abs(diff.deltaBytes))}
                  </div>
                </div>
              </div>

              <div className={`text-[11px] px-2.5 py-1.5 rounded border ${tokens.sub}`}>
                {PRESET_OPTIONS.find(o => o.id === previewPreset)?.desc}
              </div>

              <div className={`border rounded-lg overflow-hidden ${tokens.panel}`}>
                <div className={`px-3 py-2 border-b flex items-center gap-1.5 text-xs ${tokens.sub}`}>
                  <button
                    type="button"
                    onClick={() => setDiffTab('added')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      diffTab === 'added' ? 'bg-emerald-600 text-white' : tokens.btn
                    }`}
                  >
                    추가됨 ({diff.added.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiffTab('removed')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      diffTab === 'removed' ? 'bg-rose-600 text-white' : tokens.btn
                    }`}
                  >
                    해제됨 ({diff.removed.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiffTab('kept')}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      diffTab === 'kept' ? 'bg-slate-600 text-white' : tokens.btn
                    }`}
                  >
                    유지됨 ({diff.kept.length})
                  </button>
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-slate-500/20 text-xs">
                  {activeDiffList.length === 0 ? (
                    <div className={`p-4 text-center ${tokens.muted}`}>해당하는 변경 모듈이 없습니다.</div>
                  ) : (
                    activeDiffList.map(m => (
                      <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{m.name}</div>
                          <div className={`text-[10px] font-mono ${tokens.muted}`}>
                            {m.category} · {m.risk}{m.requiresAdmin ? ' · 관리자 필요' : ''}
                          </div>
                        </div>
                        <span className={`font-mono text-[11px] shrink-0 ${tokens.muted}`}>
                          {formatSize((m.estimatedKb || 0) * 1024)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className={`px-4 py-3 border-t flex items-center justify-end gap-2 ${tokens.sub}`}>
              <button
                type="button"
                onClick={() => setIsDiffOpen(false)}
                className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${tokens.btn}`}
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyPresetById(previewPreset);
                  setIsDiffOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{PRESET_OPTIONS.find(o => o.id === previewPreset)?.label} 프리셋 적용</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
