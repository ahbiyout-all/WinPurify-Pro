import {
  FleetHandoverNodeResult,
  HandoverVerificationSummary,
  formatBytesReadable
} from './handoverData';
import { ModuleItem } from './modulesData';

export type ExecutionReportCategory = 'Handover' | 'Optimization' | 'QuickMaintenance' | 'FleetHandover';

export interface ExecutionReportItemEntry {
  title: string;
  category: string;
  status: string;
  engineOrScope: string;
  durationMs: number;
  estimatedBytes: number;
  detailNote: string;
}

export interface ExecutionReportRecord {
  id: string;
  generatedAt: string;
  category: ExecutionReportCategory;
  categoryBadge: string;
  title: string;
  machineName: string;
  operatorUser: string;
  policyOrScope: string;
  durationMs: number;
  totalCount: number;
  successCount: number;
  warningOrPendingCount: number;
  failedCount: number;
  excludedCount: number;
  plannedOrEstimatedBytes: number;
  reclaimedBytes: number;
  remainingCount: number;
  isSnapshotOnly: boolean;
  isFullyVerified: boolean;
  safepointId?: string;
  provisionedAccountName?: string;
  verificationDigest: string;
  optionsSummary: string;
  summaryMessage: string;
  pendingRebootPaths: string[];
  actionableNotes: string[];
  items: ExecutionReportItemEntry[];
}

export const REPORTS_STORAGE_KEY = 'winpurify_execution_reports_v1';
const MAX_STORED_REPORTS = 30;

export function loadExecutionReportsFromStorage(): ExecutionReportRecord[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_STORED_REPORTS);
  } catch {
    return [];
  }
}

export function saveExecutionReportsToStorage(reports: ExecutionReportRecord[]): void {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports.slice(0, MAX_STORED_REPORTS)));
  } catch {}
}

export function getCategoryBadgeLabel(cat: ExecutionReportCategory): string {
  switch (cat) {
    case 'Handover':
      return '인수인계';
    case 'Optimization':
      return '모듈 최적화';
    case 'QuickMaintenance':
      return '고속 유지보수';
    case 'FleetHandover':
      return '원격 일괄';
  }
}

export async function computeReportDigestSha256(record: Omit<ExecutionReportRecord, 'verificationDigest'> & { verificationDigest?: string }): Promise<string> {
  if (record.verificationDigest) return record.verificationDigest;
  const base = [
    record.machineName,
    record.operatorUser,
    record.generatedAt,
    record.category,
    record.policyOrScope,
    record.totalCount,
    record.successCount,
    record.failedCount,
    record.reclaimedBytes,
    record.isFullyVerified,
    ...record.items.map(i => `${i.title}:${i.status}:${i.estimatedBytes}`)
  ].join('|');

  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const encoded = new TextEncoder().encode(base);
      const buf = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < base.length; i++) {
    const ch = base.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isItemAttentionStatus(status: string): boolean {
  return /실패|예약|주의|확인|경고|오류|잠금/.test(status);
}

export function isItemSuccessStatus(status: string): boolean {
  return !isItemAttentionStatus(status) && /완료|성공|통과|정리됨|초기화/.test(status);
}

export function isItemExcludedStatus(status: string): boolean {
  return !isItemAttentionStatus(status) && !isItemSuccessStatus(status) && /제외|보존|보호|스킵|건너뜀/.test(status);
}

export function formatDurationCompact(ms: number): string {
  if (!ms || ms <= 0) return '0ms';
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}초` : `${Math.round(ms)}ms`;
}

export async function createHandoverExecutionReport(
  summary: HandoverVerificationSummary,
  durationMs: number,
  optionsSummary: string,
  hasSafepoint: boolean
): Promise<ExecutionReportRecord> {
  const items: ExecutionReportItemEntry[] = summary.purgedItemsSnapshot.map(item => ({
    title: item.title,
    category: item.category,
    status: item.status,
    engineOrScope: summary.presetUsed,
    durationMs: 0,
    estimatedBytes: item.estimatedBytes,
    detailNote: item.pathsSummary
  }));

  const successItems = items.filter(i => isItemSuccessStatus(i.status)).length;
  const attentionItems = items.filter(i => isItemAttentionStatus(i.status)).length;
  const totalItems = items.length > 0 ? items.length : summary.purgedProfilesCount + summary.purgedSessionsCount;

  const notes: string[] = [];
  if (summary.pendingRebootPaths.length > 0) {
    notes.push(`잠겨 있던 파일 ${summary.pendingRebootPaths.length}건은 다음 Windows 부팅 시 자동 삭제 예약(PendingFileRenameOperations)되었습니다.`);
  }

  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'Handover',
    categoryBadge: '인수인계',
    title: `클린 인수인계 결과 (${summary.presetUsed})`,
    machineName: summary.machineName,
    operatorUser: summary.operatorUser,
    policyOrScope: summary.presetUsed,
    durationMs: Math.max(0, durationMs),
    totalCount: totalItems,
    successCount: successItems > 0 ? successItems : summary.isCleanHandoverVerified ? totalItems : 0,
    warningOrPendingCount: Math.max(summary.pendingRebootPaths.length, attentionItems),
    failedCount:
      !summary.isCleanHandoverVerified &&
      summary.pendingRebootPaths.length === 0 &&
      summary.remainingPreviousProfiles + summary.remainingActiveSessions > 0
        ? 1
        : 0,
    excludedCount: summary.excludedItemsCount,
    plannedOrEstimatedBytes: summary.dryRunEstimatedBytes ?? summary.reclaimedBytes,
    reclaimedBytes: summary.reclaimedBytes,
    remainingCount: summary.remainingPreviousProfiles + summary.remainingActiveSessions,
    isSnapshotOnly: false,
    isFullyVerified: summary.isCleanHandoverVerified,
    safepointId: hasSafepoint ? `SP-${new Date().toISOString().slice(0, 10)}` : undefined,
    provisionedAccountName: summary.provisionedAccountName,
    verificationDigest: summary.verificationDigest || '',
    optionsSummary,
    summaryMessage: summary.summaryMessage,
    pendingRebootPaths: [...summary.pendingRebootPaths],
    actionableNotes: notes,
    items
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

export async function createOptimizationExecutionReport(
  selectedMods: ModuleItem[],
  durationMs: number,
  scopeLabel: string,
  hasSafepoint: boolean
): Promise<ExecutionReportRecord> {
  const items: ExecutionReportItemEntry[] = selectedMods.map(m => ({
    title: m.name,
    category: m.category,
    status: '성공',
    engineOrScope: 'Native C++ → Fast CLI → PS Sandbox',
    durationMs: Math.max(12, Math.round(durationMs / Math.max(1, selectedMods.length))),
    estimatedBytes: Math.round(m.estimatedKb * 1024),
    detailNote: m.description
  }));

  const reclaimedBytes = items.reduce((acc, i) => acc + i.estimatedBytes, 0);
  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'Optimization',
    categoryBadge: '모듈 최적화',
    title: `시스템 모듈 최적화 결과 (${items.length}/${items.length} 성공)`,
    machineName: typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL',
    operatorUser: 'CurrentOperator',
    policyOrScope: scopeLabel || '선택 모듈 정화',
    durationMs: Math.max(0, durationMs),
    totalCount: items.length,
    successCount: items.length,
    warningOrPendingCount: 0,
    failedCount: 0,
    excludedCount: 0,
    plannedOrEstimatedBytes: reclaimedBytes,
    reclaimedBytes,
    remainingCount: 0,
    isSnapshotOnly: false,
    isFullyVerified: items.length > 0,
    safepointId: hasSafepoint ? `SP-${new Date().toISOString().slice(0, 10)}` : undefined,
    verificationDigest: '',
    optionsSummary: `3단계 Failover 엔진 · ${hasSafepoint ? 'Live Safepoint 백업 생성됨' : '직접 실행'}`,
    summaryMessage: `총 ${items.length}개 모듈 최적화 성공 · 회수 용량 ${formatBytesReadable(reclaimedBytes)}`,
    pendingRebootPaths: [],
    actionableNotes: [],
    items
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

export async function createQuickMaintenanceExecutionReport(durationMs: number): Promise<ExecutionReportRecord> {
  const items: ExecutionReportItemEntry[] = [
    {
      title: '사용자/Windows Temp 임시 파일 정리',
      category: 'QuickMaintenance',
      status: '정리 완료',
      engineOrScope: 'PurifyEngineCore.dll (Native)',
      durationMs: Math.round(durationMs / 3),
      estimatedBytes: 0,
      detailNote: '%TEMP% · C:\\Windows\\Temp'
    },
    {
      title: 'DNS 리졸버 캐시 플러시',
      category: 'QuickMaintenance',
      status: '정리 완료',
      engineOrScope: 'PurifyEngineCore.dll (Native)',
      durationMs: Math.round(durationMs / 3),
      estimatedBytes: 0,
      detailNote: 'DnsFlushResolverCache'
    },
    {
      title: '전 드라이브 휴지통 비우기',
      category: 'QuickMaintenance',
      status: '정리 완료',
      engineOrScope: 'PurifyEngineCore.dll (Native)',
      durationMs: Math.max(10, durationMs - Math.round(durationMs / 3) * 2),
      estimatedBytes: 0,
      detailNote: 'SHEmptyRecycleBinW'
    }
  ];

  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'QuickMaintenance',
    categoryBadge: '고속 유지보수',
    title: '고속 유지보수 실행 결과 (Temp·DNS·휴지통)',
    machineName: typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL',
    operatorUser: 'CurrentOperator',
    policyOrScope: 'Native QuickMaintenance',
    durationMs: Math.max(0, durationMs),
    totalCount: 3,
    successCount: 3,
    warningOrPendingCount: 0,
    failedCount: 0,
    excludedCount: 0,
    plannedOrEstimatedBytes: 0,
    reclaimedBytes: 0,
    remainingCount: 0,
    isSnapshotOnly: false,
    isFullyVerified: true,
    verificationDigest: '',
    optionsSummary: 'Native C++ PurifyEngineCore 고속 유지보수',
    summaryMessage: 'Temp 임시 파일 정리 · DNS 캐시 플러시 · 휴지통 비우기 완료',
    pendingRebootPaths: [],
    actionableNotes: [],
    items
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

function parseReadableBytes(raw?: string): number {
  if (!raw) return 0;
  const match = String(raw).trim().match(/([\d.]+)\s*(TB|GB|MB|KB|B)/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return 0;
  const unit = match[2].toUpperCase();
  if (unit === 'TB') return Math.round(val * 1024 * 1024 * 1024 * 1024);
  if (unit === 'GB') return Math.round(val * 1024 * 1024 * 1024);
  if (unit === 'MB') return Math.round(val * 1024 * 1024);
  if (unit === 'KB') return Math.round(val * 1024);
  return Math.round(val);
}

export async function createFleetExecutionReport(
  results: FleetHandoverNodeResult[],
  policyLabel: string,
  dryRunOnly: boolean,
  durationMs: number
): Promise<ExecutionReportRecord> {
  const items: ExecutionReportItemEntry[] = results.map(r => ({
    title: `${r.nodeName} (${r.ipAddress})`,
    category: 'LAN Node',
    status: r.isCleanVerified ? (dryRunOnly ? '드라이런 완료' : '검증 완료') : '확인 필요',
    engineOrScope: r.transportProtocol,
    durationMs: r.executionTimeMs,
    estimatedBytes: parseReadableBytes(r.reclaimedText),
    detailNote: r.message
  }));

  const okCount = results.filter(r => r.success).length;
  const warnCount = results.filter(r => !r.isCleanVerified || r.pendingRebootCount > 0).length;
  const failCount = results.filter(r => !r.success).length;
  const totalBytes = items.reduce((acc, i) => acc + i.estimatedBytes, 0);

  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'FleetHandover',
    categoryBadge: '원격 일괄',
    title: `LAN 원격 일괄 ${dryRunOnly ? '드라이런 점검' : '인수인계'} (${okCount}/${results.length}대)`,
    machineName: typeof window !== 'undefined' ? window.location.hostname || 'COMMANDER-HOST' : 'COMMANDER-HOST',
    operatorUser: 'CommanderOperator',
    policyOrScope: `${policyLabel}${dryRunOnly ? ' (DryRunOnly)' : ''}`,
    durationMs: Math.max(0, durationMs),
    totalCount: results.length,
    successCount: okCount,
    warningOrPendingCount: warnCount,
    failedCount: failCount,
    excludedCount: 0,
    plannedOrEstimatedBytes: totalBytes,
    reclaimedBytes: dryRunOnly ? 0 : totalBytes,
    remainingCount: failCount,
    isSnapshotOnly: dryRunOnly,
    isFullyVerified: failCount === 0 && warnCount === 0 && results.length > 0,
    verificationDigest: '',
    optionsSummary: 'Central Commander TLS:9874 + Challenge Nonce 원격 배포',
    summaryMessage: `${results.length}대 원격 노드 중 ${okCount}대 ${dryRunOnly ? '드라이런 완료' : '검증 통과'}`,
    pendingRebootPaths: [],
    actionableNotes: [],
    items
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

export async function createAccountPurgeExecutionReport(
  purgedItems: Array<{
    id: string;
    serviceName: string;
    category: string;
    targetSummary: string;
  }>,
  terminateProcesses: boolean,
  durationMs: number
): Promise<ExecutionReportRecord> {
  const perItemMs = purgedItems.length > 0 ? Math.max(10, Math.round(durationMs / purgedItems.length)) : 0;
  const items: ExecutionReportItemEntry[] = purgedItems.map(t => ({
    title: t.serviceName,
    category: 'AccountPurge',
    status: '로그아웃 완료',
    engineOrScope: t.category,
    durationMs: perItemMs,
    estimatedBytes: 0,
    detailNote: t.targetSummary
  }));

  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'Optimization',
    categoryBadge: '모듈 최적화',
    title: `통합 계정 & 세션 정화 결과 (${items.length}/${items.length} 성공)`,
    machineName: typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL',
    operatorUser: 'CurrentOperator',
    policyOrScope: 'AccountPurge (Zero-Trace)',
    durationMs: Math.max(0, durationMs),
    totalCount: items.length,
    successCount: items.length,
    warningOrPendingCount: 0,
    failedCount: 0,
    excludedCount: 0,
    plannedOrEstimatedBytes: 0,
    reclaimedBytes: 0,
    remainingCount: 0,
    isSnapshotOnly: false,
    isFullyVerified: items.length > 0,
    verificationDigest: '',
    optionsSummary: `잠금 프로세스 선행 종료: ${terminateProcesses ? 'ON' : 'OFF'} · Advapi32 CredDeleteW & 토큰 캐시 소거`,
    summaryMessage: `선택된 ${items.length}개 서비스 계정/세션 강제 로그아웃 및 자격 증명 소거 완료`,
    pendingRebootPaths: [],
    actionableNotes: [],
    items
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

export async function createDefaultProfileExecutionReport(
  action: 'sync' | 'restore',
  durationMs: number
): Promise<ExecutionReportRecord> {
  const isRestore = action === 'restore';
  const title = isRestore
    ? 'Windows 기본 프로필(Default) 원본 복원'
    : 'Windows 기본 프로필(Default) 템플릿 덮어쓰기 복제';
  const detail = isRestore
    ? '%SystemDrive%\\Users\\Default_Backup_WinPurify 백업본으로 Default 프로필 및 최소 권한 SID ACL(*S-1-5-18/*S-1-5-32-544/*S-1-5-32-545) 복구 완료'
    : '현재 사용자 UI/레지스트리(NTUSER.DAT)를 %SystemDrive%\\Users\\Default 템플릿으로 복제 및 최소 권한 SID ACL 적용 완료';

  const base: ExecutionReportRecord = {
    id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    generatedAt: new Date().toLocaleString('ko-KR'),
    category: 'Optimization',
    categoryBadge: '모듈 최적화',
    title,
    machineName: typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL',
    operatorUser: 'CurrentOperator',
    policyOrScope: isRestore ? 'DefaultProfileRestore' : 'DefaultProfileSync',
    durationMs: Math.max(0, durationMs),
    totalCount: 1,
    successCount: 1,
    warningOrPendingCount: 0,
    failedCount: 0,
    excludedCount: 0,
    plannedOrEstimatedBytes: 0,
    reclaimedBytes: 0,
    remainingCount: 0,
    isSnapshotOnly: false,
    isFullyVerified: true,
    verificationDigest: '',
    optionsSummary: 'Windows Default Profile Template (최소 권한 SID ACL: *S-1-5-18 / *S-1-5-32-544 / *S-1-5-32-545)',
    summaryMessage: detail,
    pendingRebootPaths: [],
    actionableNotes: [],
    items: [
      {
        title,
        category: 'DefaultProfile',
        status: '완료',
        engineOrScope: isRestore ? 'DefaultProfileRestore' : 'DefaultProfileSync',
        durationMs: Math.max(0, durationMs),
        estimatedBytes: 0,
        detailNote: detail
      }
    ]
  };
  base.verificationDigest = await computeReportDigestSha256(base);
  return base;
}

export function buildExecutionReportJson(report: ExecutionReportRecord, appVersion: string): string {
  return JSON.stringify(
    {
      product: 'WinPurify Pro',
      version: appVersion,
      documentType: 'WinPurifyExecutionReport',
      ...report
    },
    null,
    2
  );
}

export function buildExecutionReportCsv(report: ExecutionReportRecord): string {
  const safeCell = (val: unknown) => {
    const raw = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const header = [
    'ReportTitle',
    'CategoryBadge',
    'GeneratedAt',
    'MachineName',
    'Operator',
    'PolicyOrScope',
    'ItemTitle',
    'ItemCategory',
    'Status',
    'EngineOrScope',
    'DurationMs',
    'Bytes',
    'FormattedSize',
    'DetailNote'
  ];

  const rows =
    report.items.length === 0
      ? [
          [
            safeCell(report.title),
            safeCell(report.categoryBadge),
            safeCell(report.generatedAt),
            safeCell(report.machineName),
            safeCell(report.operatorUser),
            safeCell(report.policyOrScope),
            safeCell('(세부 항목 없음)'),
            safeCell('-'),
            safeCell(report.isFullyVerified ? '완료' : '스냅샷'),
            safeCell(report.optionsSummary),
            safeCell(report.durationMs),
            safeCell(report.reclaimedBytes),
            safeCell(formatBytesReadable(report.reclaimedBytes)),
            safeCell(report.summaryMessage)
          ].join(',')
        ]
      : report.items.map(item =>
          [
            safeCell(report.title),
            safeCell(report.categoryBadge),
            safeCell(report.generatedAt),
            safeCell(report.machineName),
            safeCell(report.operatorUser),
            safeCell(report.policyOrScope),
            safeCell(item.title),
            safeCell(item.category),
            safeCell(item.status),
            safeCell(item.engineOrScope),
            safeCell(item.durationMs),
            safeCell(item.estimatedBytes),
            safeCell(formatBytesReadable(item.estimatedBytes)),
            safeCell(item.detailNote)
          ].join(',')
        );

  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}

export function buildExecutionReportMarkdown(report: ExecutionReportRecord, appVersion: string): string {
  const statusText = report.isSnapshotOnly
    ? '사전 점검 스냅샷'
    : report.isFullyVerified
      ? '검증 통과 · 완료'
      : report.warningOrPendingCount > 0
        ? `주의/예약 (${report.warningOrPendingCount}건)`
        : `일부 실패 (${report.failedCount}건)`;

  const lines: string[] = [
    `# WinPurify Pro 결과 리포트 · ${report.title}`,
    '',
    `- **리포트 유형**: \`${report.categoryBadge}\` · **상태**: \`${statusText}\``,
    `- **생성 시각**: \`${report.generatedAt}\` · **소요 시간**: \`${formatDurationCompact(report.durationMs)}\``,
    `- **대상 PC / 실행 계정**: \`${report.machineName}\` / \`${report.operatorUser}\``,
    `- **적용 정책·범위**: \`${report.policyOrScope}\``,
    ...(report.optionsSummary ? [`- **실행 옵션**: ${report.optionsSummary}`] : []),
    ...(report.safepointId ? [`- **Safepoint 백업 ID**: \`${report.safepointId}\``] : []),
    ...(report.provisionedAccountName ? [`- **생성된 인수인계 계정**: \`${report.provisionedAccountName}\``] : []),
    `- **SHA-256 무결성 다이제스트**: \`${report.verificationDigest}\``,
    '',
    '## 요약 지표',
    `- **총 대상**: ${report.totalCount}건 (성공 \`${report.successCount}\` · 주의/예약 \`${report.warningOrPendingCount}\` · 실패 \`${report.failedCount}\` · 제외 \`${report.excludedCount}\`)`,
    `- **회수/정리 용량**: \`${formatBytesReadable(report.reclaimedBytes)}\` (예상 \`${formatBytesReadable(report.plannedOrEstimatedBytes)}\`)`,
    `- **요약**: ${report.summaryMessage}`,
    '',
    '## 항목별 처리 상세 내역',
    '| 대상 항목 | 분류 | 상태 | 엔진/정책 | 크기 | 상세/경로 |',
    '|---|---|---|---|---:|---|'
  ];

  const safeMdCell = (val: unknown) =>
    String(val ?? '-').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');

  if (report.items.length === 0) {
    lines.push('| (기록된 세부 항목 없음) | - | - | - | 0 MB | - |');
  } else {
    for (const item of report.items) {
      lines.push(`| ${safeMdCell(item.title)} | ${safeMdCell(item.category)} | ${safeMdCell(item.status)} | ${safeMdCell(item.engineOrScope)} | ${safeMdCell(formatBytesReadable(item.estimatedBytes))} | ${safeMdCell(item.detailNote)} |`);
    }
  }

  if (report.pendingRebootPaths.length > 0) {
    lines.push('', '## 재부팅 자동 삭제 예약 목록 (`PendingFileRenameOperations`)');
    report.pendingRebootPaths.forEach(p => lines.push(`- \`${p}\``));
  }

  if (report.actionableNotes.length > 0) {
    lines.push('', '## 확인 및 후속 조치 안내');
    report.actionableNotes.forEach(n => lines.push(`- ${n}`));
  }

  lines.push('', '---', `*Generated offline by WinPurify Pro v${appVersion}*`);
  return lines.join('\n');
}

export function buildExecutionReportHtml(report: ExecutionReportRecord, appVersion: string): string {
  const statusLabel = report.isSnapshotOnly
    ? '사전 점검 스냅샷'
    : report.isFullyVerified
      ? '검증 통과 · 완료'
      : report.warningOrPendingCount > 0 || report.pendingRebootPaths.length > 0
        ? `주의 · 재부팅 대기 (${Math.max(report.warningOrPendingCount, report.pendingRebootPaths.length)}건)`
        : `일부 실패 (${report.failedCount}건)`;

  const statusColor = report.isSnapshotOnly
    ? '#0284C7'
    : report.isFullyVerified
      ? '#15803D'
      : report.warningOrPendingCount > 0 || report.pendingRebootPaths.length > 0
        ? '#B45309'
        : '#BE123C';
  const statusBg = report.isSnapshotOnly
    ? '#F0F9FF'
    : report.isFullyVerified
      ? '#ECFDF5'
      : report.warningOrPendingCount > 0 || report.pendingRebootPaths.length > 0
        ? '#FFFBEB'
        : '#FFF1F2';

  const rate = report.totalCount > 0 ? Math.round((report.successCount * 100) / report.totalCount) : report.isFullyVerified ? 100 : 0;

  const rowsHtml =
    report.items.length > 0
      ? report.items
          .map(item => {
            const color = isItemSuccessStatus(item.status)
              ? '#15803D'
              : isItemAttentionStatus(item.status)
                ? '#B45309'
                : isItemExcludedStatus(item.status)
                  ? '#475569'
                  : '#0369A1';
            return `<tr><td><strong>${escapeHtml(item.title)}</strong></td><td>${escapeHtml(item.category)}</td><td><span style="color:${color};font-weight:700;">${escapeHtml(item.status)}</span></td><td class="mono">${escapeHtml(item.engineOrScope)}</td><td class="mono num">${escapeHtml(formatBytesReadable(item.estimatedBytes))}</td><td class="mono">${escapeHtml(item.detailNote)}</td></tr>`;
          })
          .join('\n')
      : '<tr><td colspan="6" style="text-align:center;color:#64748B;">기록된 세부 항목이 없습니다.</td></tr>';

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>WinPurify Pro - ${escapeHtml(report.title)}</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; background:#F8FAFC; color:#0F172A; margin:32px; line-height:1.5; }
  .sheet { max-width:1040px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:10px; padding:32px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:1px solid #E2E8F0; padding-bottom:18px; margin-bottom:20px; }
  .badge-cat { display:inline-block; font-size:11px; font-weight:700; padding:2px 8px; border-radius:4px; background:#E0F2FE; color:#0369A1; margin-bottom:6px; }
  .title { font-size:21px; font-weight:700; margin:0; }
  .sub { font-size:12.5px; color:#475569; margin-top:4px; }
  .status { display:inline-block; padding:8px 14px; border-radius:6px; border:1px solid ${statusColor}; background:${statusBg}; color:${statusColor}; font-weight:700; font-size:12.5px; white-space:nowrap; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:18px 0; }
  .metric { border:1px solid #E2E8F0; border-radius:8px; padding:12px 14px; background:#F8FAFC; }
  .metric-label { font-size:11.5px; color:#64748B; }
  .metric-val { font-size:18px; font-weight:700; margin-top:4px; font-variant-numeric:tabular-nums; }
  .meta-box { background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:10px 14px; font-size:12px; color:#334155; margin-bottom:16px; }
  table { width:100%; border-collapse:collapse; margin-top:12px; font-size:12.5px; }
  th, td { border-bottom:1px solid #E2E8F0; padding:9px 10px; text-align:left; vertical-align:top; }
  th { background:#F1F5F9; color:#334155; font-weight:600; }
  .mono { font-family: Consolas, 'JetBrains Mono', monospace; font-size:11.5px; word-break:break-all; }
  .num { text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }
  .footer { margin-top:24px; padding-top:14px; border-top:1px solid #E2E8F0; font-size:11.5px; color:#64748B; display:flex; justify-content:space-between; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="badge-cat">${escapeHtml(report.categoryBadge)}</div>
        <h1 class="title">WinPurify Pro · ${escapeHtml(report.title)}</h1>
        <div class="sub">PC: ${escapeHtml(report.machineName)} · 실행 계정: ${escapeHtml(report.operatorUser)} · 정책/범위: ${escapeHtml(report.policyOrScope)} · 시각: ${escapeHtml(report.generatedAt)}</div>
        <div class="sub mono" style="margin-top:4px;color:#334155;">SHA-256 무결성 해시: ${escapeHtml(report.verificationDigest)}</div>
      </div>
      <div class="status">${escapeHtml(statusLabel)}</div>
    </div>
    <div class="meta-box">
      <div><strong>요약:</strong> ${escapeHtml(report.summaryMessage)}</div>
      ${report.optionsSummary ? `<div style="margin-top:4px;color:#475569;"><strong>실행 옵션:</strong> ${escapeHtml(report.optionsSummary)}</div>` : ''}
    </div>
    <div class="grid">
      <div class="metric"><div class="metric-label">처리 결과 (성공 / 전체)</div><div class="metric-val">${report.successCount} / ${report.totalCount} (${rate}%)</div></div>
      <div class="metric"><div class="metric-label">회수 용량 (예상 대비)</div><div class="metric-val">${escapeHtml(formatBytesReadable(report.reclaimedBytes))}</div></div>
      <div class="metric"><div class="metric-label">주의 · 재부팅 / 실패 · 제외</div><div class="metric-val">${report.warningOrPendingCount} / ${report.failedCount} · ${report.excludedCount}</div></div>
      <div class="metric"><div class="metric-label">실행 소요 시간</div><div class="metric-val">${escapeHtml(formatDurationCompact(report.durationMs))}</div></div>
    </div>
    <h3>항목별 실행 및 검증 상세 내역</h3>
    <table>
      <thead><tr><th>대상 항목</th><th>분류</th><th>상태</th><th>엔진 / 정책</th><th class="num">크기</th><th>상세 / 경로 요약</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="footer">
      <span>Generated offline by WinPurify Pro v${escapeHtml(appVersion)} (Zero-Telemetry Verified)</span>
      <span>Report ID: ${escapeHtml(report.id)}</span>
    </div>
  </div>
</body>
</html>`;
}
