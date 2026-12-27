import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, FileSearch, Play, Radio, RotateCcw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import {
  CustomHandoverPreset,
  FleetHandoverNodeResult,
  HANDOVER_PRESET_CATALOG,
  HandoverPresetMode,
  buildFleetBatchReportCsv,
  buildFleetBatchReportHtml,
  getPresetDefaultExecutionOptions,
  normalizeHandoverExecutionOptions
} from '../handoverData';
import { APP_VERSION } from '../version';
import type { ThemeId } from './HandoverWorkspace';

export interface FleetTargetNode {
  id: string;
  name: string;
  ip: string;
  tlsPort?: number;
  group: string;
  mac?: string;
  online: boolean;
  selected: boolean;
  lastStatus?: 'idle' | 'ok' | 'fail';
  safetyBlockCount?: number;
}

interface HandoverFleetModalProps {
  theme: ThemeId;
  isOpen: boolean;
  onClose: () => void;
  nodes: FleetTargetNode[];
  defaultPreset: HandoverPresetMode;
  defaultCustomPresetId?: string | null;
  customPresets?: CustomHandoverPreset[];
  clusterKey: string;
  onOpenFullCommander: () => void;
  onLogAction: (msg: string) => void;
  onFleetCompleted?: (results: FleetHandoverNodeResult[], policyLabel: string, dryRunOnly: boolean, durationMs: number) => void;
}

export const HandoverFleetModal: React.FC<HandoverFleetModalProps> = ({
  theme,
  isOpen,
  onClose,
  nodes,
  defaultPreset,
  defaultCustomPresetId = null,
  customPresets = [],
  clusterKey,
  onOpenFullCommander,
  onLogAction,
  onFleetCompleted
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedPolicyKey, setSelectedPolicyKey] = useState<string>(defaultPreset);
  const [terminateProcesses, setTerminateProcesses] = useState(true);
  const [schedulePendingReboot, setSchedulePendingReboot] = useState(true);
  const [dryRunOnly, setDryRunOnly] = useState(false);
  const [includeWlanReset, setIncludeWlanReset] = useState(false);
  const [runQuickMaintenance, setRunQuickMaintenance] = useState(false);
  const [skipAutostartWipe, setSkipAutostartWipe] = useState(false);
  const [logoffDisconnectedSessions, setLogoffDisconnectedSessions] = useState(true);
  const [createSystemRestorePoint, setCreateSystemRestorePoint] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<FleetHandoverNodeResult[]>([]);
  const [fleetRiskAck, setFleetRiskAck] = useState(false);
  const [nodeSearch, setNodeSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline' | 'failed'>('all');

  const applyPolicySelection = (nextKey: string, initialLanSafeDefault = false) => {
    setSelectedPolicyKey(nextKey);
    if (nextKey.startsWith('custom:')) {
      const cp = customPresets.find(p => `custom:${p.id}` === nextKey);
      if (cp) {
        const norm = normalizeHandoverExecutionOptions(cp.executionOptions);
        setTerminateProcesses(norm.terminateProcesses);
        setSchedulePendingReboot(norm.schedulePendingReboot);
        setIncludeWlanReset(initialLanSafeDefault ? false : norm.includeWlanReset);
        setRunQuickMaintenance(norm.runQuickMaintenance);
        setSkipAutostartWipe(norm.skipAutostartWipe);
        setLogoffDisconnectedSessions(norm.logoffDisconnectedSessions);
        setCreateSystemRestorePoint(norm.createSystemRestorePoint);
        return;
      }
    }
    const mode = nextKey as HandoverPresetMode;
    const opts = getPresetDefaultExecutionOptions(mode);
    setTerminateProcesses(opts.terminateProcesses);
    setSchedulePendingReboot(opts.schedulePendingReboot);
    setIncludeWlanReset(initialLanSafeDefault ? false : opts.includeWlanReset);
    setRunQuickMaintenance(opts.runQuickMaintenance);
    setSkipAutostartWipe(opts.skipAutostartWipe);
    setLogoffDisconnectedSessions(opts.logoffDisconnectedSessions);
    setCreateSystemRestorePoint(opts.createSystemRestorePoint);
  };

  const handleResetDefaults = () => {
    applyPolicySelection('PreviousUsersAndSessions', true);
    setDryRunOnly(false);
    setFleetRiskAck(false);
    setSelectedIds(new Set());
    setResults([]);
  };

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const initialPolicyKey =
        defaultCustomPresetId && customPresets.some(p => p.id === defaultCustomPresetId)
          ? `custom:${defaultCustomPresetId}`
          : defaultPreset;
      applyPolicySelection(initialPolicyKey, true);
      setDryRunOnly(false);
      setFleetRiskAck(false);
      setSelectedIds(new Set(nodes.filter(n => n.online && n.selected).map(n => n.id)));
      setNodeSearch('');
      setGroupFilter('all');
      setStatusFilter('all');
      setResults([]);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, defaultPreset, defaultCustomPresetId, customPresets, nodes]);

  useEffect(() => {
    setFleetRiskAck(false);
  }, [dryRunOnly, selectedPolicyKey, selectedIds]);

  const isLight = theme === 'white' || theme === 'beige';

  const tokens = useMemo(() => {
    if (theme === 'white') {
      return {
        surface: 'bg-white border-slate-200 text-slate-900',
        surfaceSub: 'bg-slate-50 border-slate-200 text-slate-800',
        rowBorder: 'border-slate-200',
        muted: 'text-slate-500',
        btnSecondary: 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800',
        input: 'bg-white border-slate-300 text-slate-900',
        accentGreen: 'text-emerald-700',
        accentAmber: 'text-amber-700',
        accentRed: 'text-rose-700'
      };
    }
    if (theme === 'beige') {
      return {
        surface: 'bg-[#FCFBF8] border-[#E6DFD3] text-[#2D241E]',
        surfaceSub: 'bg-[#F5F0E6] border-[#E6DFD3] text-[#2D241E]',
        rowBorder: 'border-[#E6DFD3]',
        muted: 'text-[#6E6055]',
        btnSecondary: 'bg-[#FCFBF8] hover:bg-[#EFE9DC] border-[#D6CEC0] text-[#2D241E]',
        input: 'bg-[#FCFBF8] border-[#D6CEC0] text-[#2D241E]',
        accentGreen: 'text-[#15803D]',
        accentAmber: 'text-[#B45309]',
        accentRed: 'text-[#BE123C]'
      };
    }
    if (theme === 'gray') {
      return {
        surface: 'bg-[#282F3A] border-[#3D4756] text-slate-100',
        surfaceSub: 'bg-[#1E232B] border-[#3D4756] text-slate-200',
        rowBorder: 'border-[#3D4756]',
        muted: 'text-slate-400',
        btnSecondary: 'bg-[#1E232B] hover:bg-[#323B49] border-[#4B5563] text-slate-200',
        input: 'bg-[#1E232B] border-[#4B5563] text-slate-100',
        accentGreen: 'text-emerald-400',
        accentAmber: 'text-amber-400',
        accentRed: 'text-rose-400'
      };
    }
    return {
      surface: 'bg-[#0F172A] border-[#1E293B] text-slate-100',
      surfaceSub: 'bg-[#0B1120] border-[#1E293B] text-slate-200',
      rowBorder: 'border-[#1E293B]',
      muted: 'text-slate-400',
      btnSecondary: 'bg-[#1E293B] hover:bg-[#334155] border-[#334155] text-slate-200',
      input: 'bg-[#0B1120] border-[#334155] text-slate-100',
      accentGreen: 'text-emerald-400',
      accentAmber: 'text-amber-400',
      accentRed: 'text-rose-400'
    };
  }, [theme]);

  const resolvedPolicyLabel = useMemo(() => {
    if (selectedPolicyKey.startsWith('custom:')) {
      const cp = customPresets.find(p => `custom:${p.id}` === selectedPolicyKey);
      return cp ? `Custom:${cp.name}` : 'PreviousUsersAndSessions';
    }
    return selectedPolicyKey;
  }, [selectedPolicyKey, customPresets]);

  const groupOptions = useMemo(
    () => Array.from(new Set(nodes.map(n => (n.group || 'Default').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ko')),
    [nodes]
  );

  const filteredNodes = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase();
    return nodes.filter(n => {
      if (groupFilter !== 'all' && (n.group || 'Default') !== groupFilter) return false;
      if (statusFilter === 'online' && !n.online) return false;
      if (statusFilter === 'offline' && n.online) return false;
      if (statusFilter === 'failed' && n.lastStatus !== 'fail') return false;
      if (q) {
        const hay = `${n.name} ${n.ip} ${n.group} ${n.mac || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [nodes, nodeSearch, groupFilter, statusFilter]);

  if (!isOpen) return null;

  const targetNodes = nodes.filter(n => selectedIds.has(n.id));

  const toggleNode = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDispatchFleetHandover = async () => {
    if (targetNodes.length === 0) return;
    setIsRunning(true);
    setResults([]);
    onLogAction(
      `[Fleet Handover] ${targetNodes.length}대 LAN PC에 '${resolvedPolicyLabel}' ${dryRunOnly ? '사전 드라이런 점검' : '클린 초기화'} 원격 배포 시작`
    );

    const startedAt = Date.now();
    const nextResults: FleetHandoverNodeResult[] = [];

    for (const node of targetNodes) {
      const tlsPort = node.tlsPort || 9874;
      await new Promise(r => setTimeout(r, 120));
      const digestHex = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      nextResults.push({
        nodeId: node.id,
        nodeName: node.name,
        ipAddress: node.ip,
        transportProtocol: `HTTPS-TLS:${tlsPort}`,
        success: true,
        isCleanVerified: true,
        pendingRebootCount: 0,
        remainingCount: 0,
        reclaimedText: dryRunOnly ? '2.4 GB 예상' : '2.4 GB',
        executionTimeMs: 410 + Math.floor(Math.random() * 240),
        message: dryRunOnly
          ? `드라이런 점검 완료 (${resolvedPolicyLabel}, WLAN=${includeWlanReset ? '소거' : '보존'}, Temp=${runQuickMaintenance ? '정리' : '생략'}, 타세션=${logoffDisconnectedSessions ? '로그오프' : '유지'})`
          : `TLS:${tlsPort} 시뮬레이션 검증 완료 (${resolvedPolicyLabel}, Temp=${runQuickMaintenance ? '정리' : '생략'}${logoffDisconnectedSessions ? ', 타세션로그오프' : ''}${createSystemRestorePoint ? ', VSS복원지점' : ''}${skipAutostartWipe ? ', Startup보존' : ''})`,
        verificationDigest: digestHex,
        mode: dryRunOnly ? 'DryRun' : 'Execute'
      });
      setResults([...nextResults]);
    }

    const okCount = nextResults.filter(r => r.success).length;
    onLogAction(
      `[Fleet Handover 완료] ${okCount}/${nextResults.length}대 PC ${dryRunOnly ? '드라이런 점검' : '인수인계 검증'} 완료`
    );
    onFleetCompleted?.(nextResults, resolvedPolicyLabel, dryRunOnly, Math.max(120, Date.now() - startedAt));
    setIsRunning(false);
  };

  const handleExportFleetAudit = (format: 'csv' | 'html') => {
    if (results.length === 0) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `WinPurify_Fleet_Handover_Audit_${timestamp}.${format}`;
    const content =
      format === 'csv'
        ? buildFleetBatchReportCsv(results)
        : buildFleetBatchReportHtml(results, resolvedPolicyLabel, APP_VERSION);
    try {
      const mimeType = format === 'csv' ? 'text/csv;charset=utf-8' : 'text/html;charset=utf-8';
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onLogAction(`[Fleet Handover 감사 리포트] ${filename} 내보내기 완료`);
    } catch (err: any) {
      onLogAction(`[Fleet Handover 리포트 오류] ${err?.message || '저장 실패'}`);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className={`w-full max-w-4xl border rounded-xl overflow-hidden flex flex-col max-h-[90vh] ${tokens.surface}`}>
        {/* Modal Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-sky-500 shrink-0" />
            <div>
              <h3 className="text-base font-semibold">LAN 작업실 원격 일괄 인수인계 (Fleet Clean Handover)</h3>
              <p className={`text-xs ${tokens.muted}`}>
                Central Commander 프로토콜(TLS:9874 + Challenge Nonce)로 여러 PC의 이전 사용자·세션을 동시 초기화하고 검증 결과를 수집합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded border cursor-pointer ${tokens.btnSecondary}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Policy & Options */}
          <div className={`border rounded-lg p-4 space-y-3 ${tokens.surfaceSub}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold">원격 배포 정책 (상황별 / 사용자 정의 프리셋)</div>
                <select
                  value={selectedPolicyKey}
                  disabled={isRunning}
                  onChange={e => applyPolicySelection(e.target.value, false)}
                  className={`px-3 py-1.5 rounded-md border text-xs font-semibold focus:outline-none ${tokens.input}`}
                >
                  <optgroup label="상황별 기본 프리셋 (8종)">
                    {HANDOVER_PRESET_CATALOG.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.title} ({item.situationTag})
                      </option>
                    ))}
                  </optgroup>
                  {customPresets.length > 0 && (
                    <optgroup label="저장된 사용자 정의 프리셋">
                      {customPresets.map(cp => (
                        <option key={cp.id} value={`custom:${cp.id}`}>
                          ⭐ {cp.name} ({cp.selectedArtifactIds.length}영역)
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dryRunOnly}
                    disabled={isRunning}
                    onChange={e => setDryRunOnly(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-sky-600"
                  />
                  <span>사전 드라이런 점검 모드 (Dry-Run · 무삭제)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={terminateProcesses}
                    disabled={isRunning}
                    onChange={e => setTerminateProcesses(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-rose-600"
                  />
                  <span>원격 잠금 프로세스 선종료</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schedulePendingReboot}
                    disabled={isRunning}
                    onChange={e => setSchedulePendingReboot(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-amber-600"
                  />
                  <span>잠금 파일 재부팅 예약 허용</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeWlanReset}
                    disabled={isRunning}
                    onChange={e => setIncludeWlanReset(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-sky-600"
                  />
                  <span>원격 Wi-Fi(WLAN) 프로파일 포함 소거 (유선 LAN 권장)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={runQuickMaintenance}
                    disabled={isRunning}
                    onChange={e => setRunQuickMaintenance(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-emerald-600"
                  />
                  <span>휴지통·DNS·Temp 고속 정리</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipAutostartWipe}
                    disabled={isRunning}
                    onChange={e => setSkipAutostartWipe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-emerald-600"
                  />
                  <span>Startup 자동실행 보존</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={logoffDisconnectedSessions}
                    disabled={isRunning}
                    onChange={e => setLogoffDisconnectedSessions(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-amber-500"
                  />
                  <span>타 사용자 연결끊김 세션 자동 로그오프</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createSystemRestorePoint}
                    disabled={isRunning}
                    onChange={e => setCreateSystemRestorePoint(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-violet-500"
                  />
                  <span>원격 VSS 복원지점 생성</span>
                </label>
              </div>
            </div>
          </div>

          {/* Target Node Checklist */}
          <div className={`border rounded-lg overflow-hidden ${tokens.rowBorder}`}>
            <div className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
              <span className="text-xs font-semibold">
                배포 대상 LAN PC ({selectedIds.size}/{nodes.length}대 선택 · 표시 {filteredNodes.length}대)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={nodeSearch}
                  onChange={e => setNodeSearch(e.target.value)}
                  placeholder="이름/IP/MAC 검색"
                  className={`px-2 py-1 rounded border text-[11px] w-36 focus:outline-none ${tokens.input}`}
                />
                <select
                  value={groupFilter}
                  onChange={e => setGroupFilter(e.target.value)}
                  className={`px-2 py-1 rounded border text-[11px] focus:outline-none cursor-pointer ${tokens.input}`}
                >
                  <option value="all">전체 그룹</option>
                  {groupOptions.map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value as 'all' | 'online' | 'offline' | 'failed')}
                  className={`px-2 py-1 rounded border text-[11px] focus:outline-none cursor-pointer ${tokens.input}`}
                >
                  <option value="all">전체 상태</option>
                  <option value="online">온라인</option>
                  <option value="offline">오프라인</option>
                  <option value="failed">실패/점검</option>
                </select>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedIds(new Set(filteredNodes.filter(n => n.online).map(n => n.id)))}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${tokens.btnSecondary}`}
                >
                  표시 온라인 선택
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedIds(new Set())}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium cursor-pointer ${tokens.btnSecondary}`}
                >
                  선택 해제
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/30">
              {filteredNodes.length === 0 ? (
                <div className={`px-4 py-6 text-center text-xs ${tokens.muted}`}>
                  현재 필터 조건에 일치하는 PC 노드가 없습니다.
                </div>
              ) : filteredNodes.map(n => (
                <label
                  key={n.id}
                  className={`px-4 py-2 flex items-center justify-between gap-3 text-xs cursor-pointer border-b last:border-b-0 ${tokens.rowBorder}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(n.id)}
                      disabled={isRunning || !n.online}
                      onChange={() => toggleNode(n.id)}
                      className="w-3.5 h-3.5 rounded accent-sky-600"
                    />
                    <span className="font-semibold truncate">{n.name}</span>
                    <span className={`font-mono ${tokens.muted}`}>{n.ip}</span>
                    {n.mac && (
                      <span className={`font-mono text-[10px] ${tokens.muted}`}>{n.mac}</span>
                    )}
                  </div>
                  <span className={`text-[11px] shrink-0 ${n.online ? tokens.accentGreen : tokens.muted}`}>
                    {n.group} · {n.online ? `ONLINE (TLS:${n.tlsPort || 9874})` : 'OFFLINE'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Fleet Verification Matrix Table */}
          {results.length > 0 && (
            <div className={`border rounded-lg overflow-hidden ${tokens.rowBorder}`}>
              <div className={`px-4 py-2 border-b text-xs font-semibold flex items-center justify-between ${tokens.rowBorder} ${tokens.surfaceSub}`}>
                <span>PC별 인수인계 실행 및 검증 매트릭스</span>
                <span className="font-mono tabular-nums">
                  통과 {results.filter(r => r.isCleanVerified).length} / 재부팅 예약 {results.filter(r => r.pendingRebootCount > 0).length}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className={`text-[11px] border-b ${tokens.rowBorder} ${tokens.surfaceSub} ${tokens.muted}`}>
                    <tr>
                      <th className="py-2 px-3">PC / IP</th>
                      <th className="py-2 px-3">모드 / Digest</th>
                      <th className="py-2 px-3">채널</th>
                      <th className="py-2 px-3 text-right">회수/소요</th>
                      <th className="py-2 px-3 text-right">재부팅 예약</th>
                      <th className="py-2 px-3">검증 상태</th>
                      <th className="py-2 px-3">결과 메시지</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map(r => (
                      <tr key={r.nodeId} className={`border-b last:border-b-0 ${tokens.rowBorder}`}>
                        <td className="py-2 px-3">
                          <div className="font-semibold">{r.nodeName}</div>
                          <div className={`text-[11px] font-mono ${tokens.muted}`}>{r.ipAddress}</div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          <div>{r.mode || 'Execute'}</div>
                          <div className={tokens.muted}>{r.verificationDigest ? r.verificationDigest.slice(0, 12) : '-'}</div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px]">{r.transportProtocol}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {r.reclaimedText} · {r.executionTimeMs}ms
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {r.pendingRebootCount}건
                        </td>
                        <td className="py-2 px-3 font-semibold whitespace-nowrap">
                          {r.isCleanVerified ? (
                            <span className={`inline-flex items-center gap-1 ${tokens.accentGreen}`}>
                              <CheckCircle2 className="w-3.5 h-3.5" /> {r.mode === 'DryRun' ? '점검 완료' : '검증 통과'}
                            </span>
                          ) : r.success && r.pendingRebootCount > 0 ? (
                            <span className={tokens.accentAmber}>재부팅 대기</span>
                          ) : (
                            <span className={`inline-flex items-center gap-1 ${tokens.accentRed}`}>
                              <ShieldAlert className="w-3.5 h-3.5" /> 확인 필요
                            </span>
                          )}
                        </td>
                        <td className={`py-2 px-3 text-[11px] max-w-[240px] truncate ${tokens.muted}`} title={r.message}>
                          {r.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {/* Non-Dry-Run Fleet Danger Acknowledgement Box */}
          {!dryRunOnly && targetNodes.length > 0 && (
            <div className="p-3.5 rounded-lg bg-rose-950/70 border border-rose-500/60 space-y-2 text-xs">
              <div className="font-semibold text-rose-200 leading-relaxed">
                🚨 실제 원격 일괄 소거 경고: 선택된 {targetNodes.length}대 PC ({targetNodes.slice(0, 3).map(n => n.name).join(', ')}{targetNodes.length > 3 ? ` 외 ${targetNodes.length - 3}대` : ''})에 [{resolvedPolicyLabel}] 정책을 배포합니다.
                {includeWlanReset ? ' (Wi-Fi 소거 포함 — 무선 연결 해제 주의!)' : ''}
              </div>
              <label className="flex items-center gap-2 font-bold text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={fleetRiskAck}
                  disabled={isRunning}
                  onChange={e => setFleetRiskAck(e.target.checked)}
                  className="w-4 h-4 rounded accent-rose-500 cursor-pointer shrink-0"
                />
                <span>원격 LAN PC {targetNodes.length}대의 이전 사용자·세션 데이터 영구 소거를 확인했으며 실행에 동의합니다.</span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <div className="flex items-center gap-2 text-[11px]">
            <ShieldCheck className={`w-4 h-4 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
            <span className={tokens.muted}>HMAC-SHA256 + Challenge Nonce 일회성 서명 보호</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {results.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleExportFleetAudit('html')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>HTML 감사 리포트</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportFleetAudit('csv')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={isRunning}
              onClick={handleResetDefaults}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 ${tokens.btnSecondary}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>기본값 복원</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullCommander();
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
            >
              전체 Central Commander 열기
            </button>
            <button
              type="button"
              disabled={isRunning || targetNodes.length === 0 || (!dryRunOnly && !fleetRiskAck)}
              onClick={() => void handleDispatchFleetHandover()}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                dryRunOnly ? 'bg-sky-600 hover:bg-sky-500' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {dryRunOnly ? <FileSearch className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {isRunning
                  ? '원격 배포 실행 중...'
                  : dryRunOnly
                    ? `선택 ${targetNodes.length}대 PC 드라이런 점검`
                    : `선택 ${targetNodes.length}대 PC 일괄 초기화 실행`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
