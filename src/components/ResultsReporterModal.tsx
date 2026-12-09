import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Search,
  Trash2,
  X
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatBytesReadable } from '../handoverData';
import {
  ExecutionReportCategory,
  ExecutionReportRecord,
  buildExecutionReportCsv,
  buildExecutionReportHtml,
  buildExecutionReportJson,
  buildExecutionReportMarkdown,
  formatDurationCompact,
  isItemAttentionStatus,
  isItemExcludedStatus,
  isItemSuccessStatus
} from '../reporterData';
import { ThemeId } from './HandoverWorkspace';

interface ResultsReporterModalProps {
  theme: ThemeId;
  isOpen: boolean;
  appVersion: string;
  reports: ExecutionReportRecord[];
  initialReportId?: string | null;
  onClose: () => void;
  onCreateSnapshot: () => void;
  onDeleteReport: (reportId: string) => void;
  onClearHistory: () => void;
  onLogAction: (msg: string) => void;
}

export const ResultsReporterModal: React.FC<ResultsReporterModalProps> = ({
  theme,
  isOpen,
  appVersion,
  reports,
  initialReportId,
  onClose,
  onCreateSnapshot,
  onDeleteReport,
  onClearHistory,
  onLogAction
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExecutionReportCategory>('All');
  const [selectedId, setSelectedId] = useState<string>('');
  const [itemStatusFilter, setItemStatusFilter] = useState<'all' | 'success' | 'attention' | 'excluded'>('all');
  const [itemSearch, setItemSearch] = useState<string>('');
  const [copiedMarkdown, setCopiedMarkdown] = useState<boolean>(false);
  const [exportFeedback, setExportFeedback] = useState<string>('');

  const isLight = theme === 'white' || theme === 'beige';

  const tokens = useMemo(() => {
    if (theme === 'white') {
      return {
        surface: 'bg-white border-slate-300 text-slate-900',
        surfaceSub: 'bg-slate-50 border-slate-200',
        card: 'bg-slate-50 border-slate-200',
        rowBorder: 'border-slate-200',
        muted: 'text-slate-600',
        input: 'bg-white border-slate-300 text-slate-900 placeholder-slate-400',
        btnSecondary: 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700',
        tabActive: 'bg-sky-600 text-white border-sky-600',
        tabIdle: 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100',
        accentSky: 'text-sky-700',
        accentEmerald: 'text-emerald-700',
        accentAmber: 'text-amber-700',
        accentRose: 'text-rose-700',
        badgeCategory: 'bg-sky-100 text-sky-800 border border-sky-200',
        noteBox: 'bg-amber-50 border-amber-300 text-amber-900'
      };
    }
    if (theme === 'beige') {
      return {
        surface: 'bg-[#FCFBF8] border-[#DED6C6] text-[#2C2824]',
        surfaceSub: 'bg-[#F5F0E6] border-[#DED6C6]',
        card: 'bg-[#F5F0E6] border-[#DED6C6]',
        rowBorder: 'border-[#E6DFD2]',
        muted: 'text-[#6B6257]',
        input: 'bg-white border-[#D6CCBA] text-[#2C2824] placeholder-[#94887A]',
        btnSecondary: 'bg-white hover:bg-[#F5F0E6] border-[#D6CCBA] text-[#4A433B]',
        tabActive: 'bg-[#0284C7] text-white border-[#0284C7]',
        tabIdle: 'bg-white text-[#6B6257] border-[#D6CCBA] hover:bg-[#F5F0E6]',
        accentSky: 'text-sky-800',
        accentEmerald: 'text-emerald-800',
        accentAmber: 'text-amber-800',
        accentRose: 'text-rose-800',
        badgeCategory: 'bg-sky-100 text-sky-900 border border-sky-300',
        noteBox: 'bg-[#FEF7E0] border-[#F6D58E] text-[#7A4B00]'
      };
    }
    if (theme === 'gray') {
      return {
        surface: 'bg-[#282F3A] border-[#3D4756] text-slate-100',
        surfaceSub: 'bg-[#202630] border-[#3D4756]',
        card: 'bg-[#1E232B] border-[#3D4756]',
        rowBorder: 'border-[#3D4756]',
        muted: 'text-slate-400',
        input: 'bg-[#1E232B] border-[#4B5563] text-slate-100 placeholder-slate-500',
        btnSecondary: 'bg-[#1E232B] hover:bg-[#323A48] border-[#4B5563] text-slate-200',
        tabActive: 'bg-sky-600 text-white border-sky-500',
        tabIdle: 'bg-[#1E232B] text-slate-300 border-[#3D4756] hover:bg-[#2F3746]',
        accentSky: 'text-sky-300',
        accentEmerald: 'text-emerald-300',
        accentAmber: 'text-amber-300',
        accentRose: 'text-rose-300',
        badgeCategory: 'bg-sky-500/15 text-sky-300',
        noteBox: 'bg-amber-950/50 border-amber-700/60 text-amber-200'
      };
    }
    return {
      surface: 'bg-slate-900 border-slate-700 text-slate-100',
      surfaceSub: 'bg-slate-950/90 border-slate-800',
      card: 'bg-slate-950/70 border-slate-800',
      rowBorder: 'border-slate-800',
      muted: 'text-slate-400',
      input: 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500',
      btnSecondary: 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200',
      tabActive: 'bg-sky-600 text-white border-sky-500',
      tabIdle: 'bg-slate-950 text-slate-400 border-slate-800 hover:bg-slate-800',
      accentSky: 'text-sky-400',
      accentEmerald: 'text-emerald-400',
      accentAmber: 'text-amber-400',
      accentRose: 'text-rose-400',
      badgeCategory: 'bg-sky-500/15 text-sky-400',
      noteBox: 'bg-amber-950/40 border-amber-700/60 text-amber-200'
    };
  }, [theme]);

  const filteredReports = useMemo(() => {
    if (categoryFilter === 'All') return reports;
    return reports.filter(r => r.category === categoryFilter);
  }, [reports, categoryFilter]);

  const lastAppliedInitialIdRef = React.useRef<string | null | undefined>(null);
  const wasOpenRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (
      initialReportId &&
      reports.some(r => r.id === initialReportId) &&
      (justOpened || initialReportId !== lastAppliedInitialIdRef.current)
    ) {
      lastAppliedInitialIdRef.current = initialReportId;
      setSelectedId(initialReportId);
      return;
    }
    if (!selectedId || !filteredReports.some(r => r.id === selectedId)) {
      setSelectedId(filteredReports[0]?.id || reports[0]?.id || '');
    }
  }, [isOpen, initialReportId, reports, filteredReports, selectedId]);

  const activeReport = useMemo(
    () => filteredReports.find(r => r.id === selectedId) || reports.find(r => r.id === selectedId) || filteredReports[0] || null,
    [filteredReports, reports, selectedId]
  );

  const filteredItems = useMemo(() => {
    if (!activeReport) return [];
    const q = itemSearch.trim().toLowerCase();
    return activeReport.items.filter(item => {
      if (itemStatusFilter === 'success' && !isItemSuccessStatus(item.status)) return false;
      if (itemStatusFilter === 'attention' && !isItemAttentionStatus(item.status)) return false;
      if (itemStatusFilter === 'excluded' && !isItemExcludedStatus(item.status)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.engineOrScope.toLowerCase().includes(q) ||
        item.detailNote.toLowerCase().includes(q)
      );
    });
  }, [activeReport, itemStatusFilter, itemSearch]);

  const categoryChartData = useMemo(() => {
    if (!activeReport || activeReport.items.length === 0) return [];
    const map = new Map<string, { category: string; count: number; mb: number }>();
    for (const item of activeReport.items) {
      const prev = map.get(item.category) || { category: item.category, count: 0, mb: 0 };
      prev.count += 1;
      prev.mb = Number((prev.mb + item.estimatedBytes / (1024 * 1024)).toFixed(1));
      map.set(item.category, prev);
    }
    return Array.from(map.values()).slice(0, 8);
  }, [activeReport]);

  if (!isOpen) return null;

  const handleDownload = (format: 'html' | 'csv' | 'json' | 'md') => {
    if (!activeReport) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `WinPurify_Report_${activeReport.category}_${stamp}.${format}`;
    const content =
      format === 'csv'
        ? buildExecutionReportCsv(activeReport)
        : format === 'json'
          ? buildExecutionReportJson(activeReport, appVersion)
          : format === 'md'
            ? buildExecutionReportMarkdown(activeReport, appVersion)
            : buildExecutionReportHtml(activeReport, appVersion);
    const mime =
      format === 'csv'
        ? 'text/csv;charset=utf-8'
        : format === 'json'
          ? 'application/json;charset=utf-8'
          : format === 'md'
            ? 'text/markdown;charset=utf-8'
            : 'text/html;charset=utf-8';

    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportFeedback(`${filename} 저장 완료`);
      onLogAction(`[결과 리포터] ${filename} 내보내기 완료`);
    } catch (err: any) {
      setExportFeedback(`내보내기 실패: ${err?.message || '알 수 없는 오류'}`);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!activeReport) return;
    try {
      const md = buildExecutionReportMarkdown(activeReport, appVersion);
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      setExportFeedback('Markdown 요약이 클립보드에 복사되었습니다.');
      onLogAction(`[결과 리포터] '${activeReport.title}' Markdown 클립보드 복사 완료`);
      setTimeout(() => setCopiedMarkdown(false), 2000);
    } catch {
      setExportFeedback('클립보드 복사 권한을 확인해 주세요.');
    }
  };

  const successRate = activeReport
    ? activeReport.totalCount > 0
      ? Math.round((activeReport.successCount * 100) / activeReport.totalCount)
      : activeReport.isFullyVerified
        ? 100
        : 0
    : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`w-full max-w-6xl border rounded-xl overflow-hidden flex flex-col max-h-[90vh] ${tokens.surface}`}>
        {/* Header */}
        <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold">통합 실행 결과 리포터 (Results Reporter)</h3>
                <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400">
                  이력 {reports.length}건
                </span>
              </div>
              <p className={`text-xs ${tokens.muted}`}>
                클린 인수인계·모듈 최적화·고속 유지보수·원격 일괄 실행 결과를 추적하고 HTML / CSV / JSON / Markdown으로 내보냅니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>현재 상태 스냅샷 생성</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-md border cursor-pointer ${tokens.btnSecondary}`}
              title="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Left: History List */}
          <div className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r flex flex-col min-h-0 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
            <div className={`p-3 border-b space-y-2 ${tokens.rowBorder}`}>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'All', label: '전체' },
                  { id: 'Handover', label: '인수인계' },
                  { id: 'Optimization', label: '최적화' },
                  { id: 'QuickMaintenance', label: '유지보수' },
                  { id: 'FleetHandover', label: '원격 일괄' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id as any)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                      categoryFilter === tab.id ? tokens.tabActive : tokens.tabIdle
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-[180px] max-h-[340px] lg:max-h-none">
              {filteredReports.length === 0 ? (
                <div className={`text-xs p-4 text-center ${tokens.muted}`}>
                  해당 유형의 실행 이력이 없습니다. 작업을 실행하거나 상단 스냅샷 버튼을 눌러 리포트를 생성하세요.
                </div>
              ) : (
                filteredReports.map(rep => {
                  const isActive = activeReport?.id === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(rep.id);
                        setExportFeedback('');
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                        isActive
                          ? isLight
                            ? 'bg-sky-50 border-sky-400'
                            : 'bg-sky-950/45 border-sky-500/70'
                          : `${tokens.card} hover:border-slate-500`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className={`px-1.5 py-0.5 rounded font-semibold ${tokens.badgeCategory}`}>
                          {rep.categoryBadge}
                        </span>
                        <span className={`font-mono ${tokens.muted}`}>{rep.generatedAt}</span>
                      </div>
                      <div className="text-xs font-semibold mt-1 truncate">{rep.title}</div>
                      <div className={`text-[11px] font-mono mt-1 flex items-center justify-between ${tokens.muted}`}>
                        <span>
                          {rep.successCount}/{rep.totalCount} 완료
                        </span>
                        <span className={`${tokens.accentEmerald} font-semibold`}>{formatBytesReadable(rep.reclaimedBytes)}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className={`p-2.5 border-t flex items-center justify-between gap-2 ${tokens.rowBorder}`}>
              <button
                type="button"
                disabled={!activeReport}
                onClick={() => activeReport && onDeleteReport(activeReport.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium disabled:opacity-40 cursor-pointer ${tokens.btnSecondary}`}
              >
                <Trash2 className="w-3 h-3 text-rose-400" />
                <span>선택 삭제</span>
              </button>
              <button
                type="button"
                disabled={reports.length === 0}
                onClick={onClearHistory}
                className="px-2.5 py-1 rounded border border-rose-700/60 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
              >
                이력 전체 비우기
              </button>
            </div>
          </div>

          {/* Right: Selected Report Detail */}
          <div className="lg:col-span-8 flex flex-col min-h-0 overflow-y-auto p-4 space-y-4">
            {!activeReport ? (
              <div className={`flex-1 flex flex-col items-center justify-center p-10 text-center ${tokens.muted}`}>
                <FileText className="w-10 h-10 opacity-40 mb-3" />
                <div className="text-sm font-semibold">표시할 실행 결과 리포트가 없습니다</div>
                <p className="text-xs mt-1 max-w-md">
                  클린 인수인계, 모듈 최적화, 고속 유지보수 또는 LAN 일괄 배포를 실행하면 자동으로 검증 리포트가 기록됩니다.
                </p>
              </div>
            ) : (
              <>
                {/* Report Header Card */}
                <div className={`p-3.5 rounded-lg border space-y-1.5 ${tokens.card}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{activeReport.title}</div>
                      <div className={`text-xs mt-0.5 ${tokens.muted}`}>
                        PC: {activeReport.machineName} · 실행: {activeReport.operatorUser} · 정책/범위: {activeReport.policyOrScope}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold ${
                        activeReport.isSnapshotOnly
                          ? `bg-sky-500/15 border-sky-500/40 ${tokens.accentSky}`
                          : activeReport.isFullyVerified
                            ? `bg-emerald-500/15 border-emerald-500/40 ${tokens.accentEmerald}`
                            : activeReport.warningOrPendingCount > 0 || activeReport.pendingRebootPaths.length > 0
                              ? `bg-amber-500/15 border-amber-500/40 ${tokens.accentAmber}`
                              : `bg-rose-500/15 border-rose-500/40 ${tokens.accentRose}`
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {activeReport.isSnapshotOnly
                          ? '사전 점검 스냅샷'
                          : activeReport.isFullyVerified
                            ? '검증 통과 · 완료'
                            : activeReport.warningOrPendingCount > 0 || activeReport.pendingRebootPaths.length > 0
                              ? `주의/예약 (${Math.max(activeReport.warningOrPendingCount, activeReport.pendingRebootPaths.length)}건)`
                              : activeReport.failedCount > 0
                                ? `일부 실패 (${activeReport.failedCount}건)`
                                : '완료'}
                      </span>
                    </span>
                  </div>
                  <div className="text-xs">{activeReport.summaryMessage}</div>
                  <div className={`text-[11px] font-mono break-all ${tokens.muted}`}>
                    SHA-256: {activeReport.verificationDigest}
                    {activeReport.optionsSummary ? ` · ${activeReport.optionsSummary}` : ''}
                  </div>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className={`p-3 rounded-lg border ${tokens.card}`}>
                    <div className={`text-[11px] ${tokens.muted}`}>처리 성공률</div>
                    <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${tokens.accentEmerald}`}>
                      {activeReport.successCount}/{activeReport.totalCount}{' '}
                      <span className={`text-xs font-normal ${tokens.muted}`}>({successRate}%)</span>
                    </div>
                  </div>
                  <div className={`p-3 rounded-lg border ${tokens.card}`}>
                    <div className={`text-[11px] ${tokens.muted}`}>회수 용량 (예상 대비)</div>
                    <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${tokens.accentSky}`}>
                      {formatBytesReadable(activeReport.reclaimedBytes)}
                    </div>
                  </div>
                  <div className={`p-3 rounded-lg border ${tokens.card}`}>
                    <div className={`text-[11px] ${tokens.muted}`}>주의·예약 / 실패</div>
                    <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${tokens.accentAmber}`}>
                      {activeReport.warningOrPendingCount}{' '}
                      <span className={tokens.accentRose}>/ {activeReport.failedCount}</span>
                    </div>
                  </div>
                  <div className={`p-3 rounded-lg border ${tokens.card}`}>
                    <div className={`text-[11px] ${tokens.muted}`}>실행 소요 시간</div>
                    <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                      {formatDurationCompact(activeReport.durationMs)}
                    </div>
                  </div>
                </div>

                {/* Category Distribution Chart (Strictly derived from actual report items) */}
                {categoryChartData.length > 1 && (
                  <div className={`p-3 rounded-lg border ${tokens.card}`}>
                    <div className={`text-xs font-semibold mb-2 ${tokens.muted}`}>
                      분류별 처리 항목 수 &amp; 회수 용량(MB) 분포
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryChartData} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={isLight ? '#E2E8F0' : '#334155'} />
                          <XAxis dataKey="category" tick={{ fontSize: 10, fill: isLight ? '#475569' : '#94A3B8' }} />
                          <YAxis tick={{ fontSize: 10, fill: isLight ? '#475569' : '#94A3B8' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: isLight ? '#FFFFFF' : '#0F172A',
                              borderColor: isLight ? '#CBD5E1' : '#334155',
                              fontSize: '11px'
                            }}
                          />
                          <Bar dataKey="mb" name="크기 (MB)" fill="#0284C7" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="count" name="항목 수" fill="#10B981" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Filter & Search Bar for Item Table */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {[
                      { id: 'all', label: '전체 항목' },
                      { id: 'success', label: '성공/완료' },
                      { id: 'attention', label: '주의/실패' },
                      { id: 'excluded', label: '보존/제외' }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setItemStatusFilter(f.id as any)}
                        className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                          itemStatusFilter === f.id ? tokens.tabActive : tokens.tabIdle
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative min-w-[200px] flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={itemSearch}
                      onChange={e => setItemSearch(e.target.value)}
                      placeholder="항목명, 엔진, 경로 검색..."
                      className={`w-full pl-8 pr-3 py-1 rounded-md border text-xs focus:outline-none ${tokens.input}`}
                    />
                  </div>
                </div>

                {/* Itemized Table */}
                <div className={`border rounded-lg overflow-hidden ${tokens.rowBorder}`}>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className={`${tokens.surfaceSub} sticky top-0`}>
                        <tr className={`border-b ${tokens.rowBorder}`}>
                          <th className="py-2 px-3 font-semibold">대상 항목</th>
                          <th className="py-2 px-2 font-semibold">분류</th>
                          <th className="py-2 px-2 font-semibold">상태</th>
                          <th className="py-2 px-2 font-semibold text-right">크기</th>
                          <th className="py-2 px-3 font-semibold">상세 / 경로</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredItems.length === 0 ? (
                          <tr>
                            <td colSpan={5} className={`py-6 text-center ${tokens.muted}`}>
                              조건에 맞는 항목이 없습니다.
                            </td>
                          </tr>
                        ) : (
                          filteredItems.map((item, idx) => (
                            <tr key={idx} className={`border-b last:border-b-0 ${tokens.rowBorder}`}>
                              <td className="py-2 px-3">
                                <div className="font-medium">{item.title}</div>
                                <div className={`text-[10.5px] font-mono ${tokens.muted}`}>{item.engineOrScope}</div>
                              </td>
                              <td className={`py-2 px-2 whitespace-nowrap ${tokens.muted}`}>{item.category}</td>
                              <td className={`py-2 px-2 whitespace-nowrap font-semibold ${tokens.accentSky}`}>{item.status}</td>
                              <td className={`py-2 px-2 whitespace-nowrap text-right font-mono tabular-nums ${tokens.accentEmerald}`}>
                                {formatBytesReadable(item.estimatedBytes)}
                              </td>
                              <td className={`py-2 px-3 font-mono text-[11px] max-w-[260px] truncate ${tokens.muted}`} title={item.detailNote}>
                                {item.detailNote}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {(activeReport.pendingRebootPaths.length > 0 || activeReport.actionableNotes.length > 0) && (
                  <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${tokens.noteBox}`}>
                    <div className="font-semibold">후속 조치 및 재부팅 예약 안내</div>
                    {activeReport.actionableNotes.map((note, idx) => (
                      <div key={`n-${idx}`}>• {note}</div>
                    ))}
                    {activeReport.pendingRebootPaths.slice(0, 6).map((p, idx) => (
                      <div key={`p-${idx}`} className="font-mono text-[11px] break-all">
                        • [부팅 삭제 예약] {p}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Export Bar */}
        <div className={`px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <div className={`text-xs font-medium ${tokens.accentEmerald}`}>{exportFeedback}</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!activeReport}
              onClick={() => void handleCopyMarkdown()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold disabled:opacity-40 cursor-pointer ${tokens.btnSecondary}`}
            >
              {copiedMarkdown ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedMarkdown ? '복사 완료' : 'Markdown 복사'}</span>
            </button>
            <button
              type="button"
              disabled={!activeReport}
              onClick={() => handleDownload('html')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>HTML (.html)</span>
            </button>
            <button
              type="button"
              disabled={!activeReport}
              onClick={() => handleDownload('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV (.csv)</span>
            </button>
            <button
              type="button"
              disabled={!activeReport}
              onClick={() => handleDownload('json')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold disabled:opacity-40 cursor-pointer ${tokens.btnSecondary}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON (.json)</span>
            </button>
            <button
              type="button"
              disabled={!activeReport}
              onClick={() => handleDownload('md')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold disabled:opacity-40 cursor-pointer ${tokens.btnSecondary}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown (.md)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
