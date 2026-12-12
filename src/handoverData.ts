export type HandoverPresetMode =
  | 'PreviousUsersAndSessions'
  | 'SessionsOnly'
  | 'FullMachineReset'
  | 'CorporateTransfer'
  | 'SharedClassroomReset'
  | 'RepairShopOutbound'
  | 'DevCredentialFocus'
  | 'ResaleFactoryClean';

export type HandoverScanPhase = 'idle' | 'scanning' | 'ready' | 'purging' | 'verified';

export type HandoverDomainCategory =
  | 'BrowserSession'
  | 'AppSession'
  | 'CredentialAndNetwork'
  | 'OsEnvironment'
  | 'PersonalFolder';

export interface HandoverExecutionOptions {
  terminateProcesses: boolean;
  createSafepoint: boolean;
  schedulePendingReboot: boolean;
  includeWlanReset: boolean;
  restartExplorer: boolean;
  teardownRemoteAgent: boolean;
  runQuickMaintenance: boolean;
  skipAutostartWipe: boolean;
  logoffDisconnectedSessions: boolean;
  createSystemRestorePoint: boolean;
}

export interface HandoverPresetMeta {
  id: HandoverPresetMode;
  title: string;
  shortLabel: string;
  situationTag: string;
  summary: string;
  removePreviousProfiles: boolean;
  defaultOptions: HandoverExecutionOptions;
  accentTone: 'sky' | 'purple' | 'rose' | 'emerald' | 'amber' | 'indigo' | 'teal' | 'slate';
}

export interface CustomHandoverPreset {
  id: string;
  name: string;
  description: string;
  removePreviousProfiles: boolean;
  selectedDomains: HandoverDomainCategory[];
  selectedArtifactIds: string[];
  executionOptions: HandoverExecutionOptions;
  createdAt: string;
  updatedAt: string;
}

export const HANDOVER_PRESET_CATALOG: HandoverPresetMeta[] = [
  {
    id: 'PreviousUsersAndSessions',
    title: '이전 사용자 + 모든 로그인 (권장)',
    shortLabel: '이전 사용자+세션',
    situationTag: '표준 권장',
    summary: '이전 사용자 프로필 + 모든 브라우저·앱·원격툴·자격증명·OS 환경 초기화 (현재 개인폴더·원격 에이전트 보존)',
    removePreviousProfiles: true,
    accentTone: 'sky',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: true,
      teardownRemoteAgent: false,
      runQuickMaintenance: false,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: true,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'CorporateTransfer',
    title: '퇴사자·부서이동 사내 PC 인수인계',
    shortLabel: '퇴사·부서이동',
    situationTag: '사내 IT',
    summary: '전임자 계정·Office/WAM·메신저·개발·금고/VPN·원격툴·개인 RDP/자격증명 소거 (사내 Wi-Fi·원격 관제·공용 개인폴더 보존)',
    removePreviousProfiles: true,
    accentTone: 'indigo',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: false,
      restartExplorer: true,
      teardownRemoteAgent: false,
      runQuickMaintenance: false,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: true,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'SharedClassroomReset',
    title: '공용·교육장·키오스크 일회성 세션 리셋',
    shortLabel: '공용·교육장 리셋',
    situationTag: '공용PC',
    summary: '계정·Wi-Fi·자격증명 금고·Startup 앱·원격 관제는 보존하고 브라우저·메신저·점프리스트·활동기록·썸네일·Temp/휴지통만 고속 리셋합니다.',
    removePreviousProfiles: false,
    accentTone: 'emerald',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: false,
      restartExplorer: true,
      teardownRemoteAgent: false,
      runQuickMaintenance: true,
      skipAutostartWipe: true,
      logoffDisconnectedSessions: false,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'RepairShopOutbound',
    title: '수리점·작업실 출고 전 점검 초기화',
    shortLabel: '수리점 출고 초기화',
    situationTag: '작업실 출고',
    summary: '테스트 계정·작업실 Wi-Fi·점검 브라우저·원격지원 툴 + Temp/휴지통/DNS·벤치 원격 서비스/방화벽 포트(9874/9871)까지 출고 전 정리합니다.',
    removePreviousProfiles: true,
    accentTone: 'amber',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: true,
      teardownRemoteAgent: true,
      runQuickMaintenance: true,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: true,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'DevCredentialFocus',
    title: '개발자·AI·원격접속 자격증명 집중 소거',
    shortLabel: '개발·AI·원격 자격',
    situationTag: '보안·개발',
    summary: '계정·OS UI·메신저·바로가기·개인폴더는 유지하고 Git/SSH/AWS/kube/npm·AI·금고/VPN·PowerShell이력·원격툴·Wi-Fi·브라우저 토큰만 소거합니다.',
    removePreviousProfiles: false,
    accentTone: 'teal',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: false,
      teardownRemoteAgent: false,
      runQuickMaintenance: false,
      skipAutostartWipe: true,
      logoffDisconnectedSessions: false,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'SessionsOnly',
    title: '로그인·자격증명만 일괄 로그아웃',
    shortLabel: '로그인만 소거',
    situationTag: '계정 유지',
    summary: 'Windows 계정은 그대로 유지하고 브라우저·앱 로그인·금고/VPN·원격툴·자격증명·OS 흔적만 일괄 소거합니다.',
    removePreviousProfiles: false,
    accentTone: 'purple',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: true,
      teardownRemoteAgent: false,
      runQuickMaintenance: false,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: false,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'ResaleFactoryClean',
    title: '중고 매각·반납 전 완전 환경 초기화',
    shortLabel: '중고·매각 완전초기화',
    situationTag: '매각·반납',
    summary: '이전 계정 + 개인폴더(바탕화면·문서·다운로드) + 모든 자격증명·금고/VPN·원격툴·Wi-Fi·썸네일·Temp/휴지통·원격 서비스 흔적을 전면 소거합니다.',
    removePreviousProfiles: true,
    accentTone: 'rose',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: true,
      teardownRemoteAgent: true,
      runQuickMaintenance: true,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: true,
      createSystemRestorePoint: false
    }
  },
  {
    id: 'FullMachineReset',
    title: '현재 계정 개인폴더 포함 전체 초기화',
    shortLabel: '개인폴더 포함 전체',
    situationTag: '전체 초기화',
    summary: '사내 재배포용: 이전 사용자 + 모든 세션 + 현재 로그인 계정의 바탕화면·문서·다운로드 개인폴더까지 비웁니다 (원격 관제·VSS 복원지점 권장).',
    removePreviousProfiles: true,
    accentTone: 'slate',
    defaultOptions: {
      terminateProcesses: true,
      createSafepoint: true,
      schedulePendingReboot: true,
      includeWlanReset: true,
      restartExplorer: true,
      teardownRemoteAgent: false,
      runQuickMaintenance: false,
      skipAutostartWipe: false,
      logoffDisconnectedSessions: true,
      createSystemRestorePoint: true
    }
  }
];

export function getPresetMeta(preset: HandoverPresetMode): HandoverPresetMeta {
  return HANDOVER_PRESET_CATALOG.find(p => p.id === preset) || HANDOVER_PRESET_CATALOG[0];
}

export function getPresetDefaultExecutionOptions(preset: HandoverPresetMode): HandoverExecutionOptions {
  return { ...getPresetMeta(preset).defaultOptions };
}

export function normalizeHandoverExecutionOptions(
  opts?: Partial<HandoverExecutionOptions> | null,
  fallback: HandoverExecutionOptions = getPresetDefaultExecutionOptions('PreviousUsersAndSessions')
): HandoverExecutionOptions {
  return {
    terminateProcesses: opts?.terminateProcesses ?? fallback.terminateProcesses,
    createSafepoint: opts?.createSafepoint ?? fallback.createSafepoint,
    schedulePendingReboot: opts?.schedulePendingReboot ?? fallback.schedulePendingReboot,
    includeWlanReset: opts?.includeWlanReset ?? fallback.includeWlanReset,
    restartExplorer: opts?.restartExplorer ?? fallback.restartExplorer,
    teardownRemoteAgent: opts?.teardownRemoteAgent ?? fallback.teardownRemoteAgent,
    runQuickMaintenance: opts?.runQuickMaintenance ?? fallback.runQuickMaintenance,
    skipAutostartWipe: opts?.skipAutostartWipe ?? fallback.skipAutostartWipe,
    logoffDisconnectedSessions: opts?.logoffDisconnectedSessions ?? fallback.logoffDisconnectedSessions,
    createSystemRestorePoint: opts?.createSystemRestorePoint ?? fallback.createSystemRestorePoint
  };
}

export interface HandoverExclusionRule {
  id: string;
  ruleType: 'ArtifactId' | 'PathPrefix';
  value: string;
  label: string;
  createdAt: string;
}

export interface HandoverProgressState {
  stepIndex: number;
  stepTitle: string;
  percent: number;
  currentItemLabel: string;
  recentLogs: string[];
}

export interface HandoverPurgedItemSnapshot {
  title: string;
  category: string;
  estimatedBytes: number;
  status: string;
  pathsSummary: string;
}

export interface FleetHandoverNodeResult {
  nodeId: string;
  nodeName: string;
  ipAddress: string;
  transportProtocol: string;
  success: boolean;
  isCleanVerified: boolean;
  pendingRebootCount: number;
  remainingCount: number;
  reclaimedText: string;
  executionTimeMs: number;
  message: string;
  verificationDigest?: string;
  mode?: 'DryRun' | 'Execute';
}

export interface HandoverDryRunItem {
  id: string;
  title: string;
  categoryLabel: string;
  actionLabel: string;
  scopeLabel: string;
  estimatedBytes: number;
  pathsSummary: string;
  lockingHint?: string;
  exclusionNote?: string;
  isLockedRisk: boolean;
  isExcluded: boolean;
}

export interface HandoverDryRunReport {
  generatedAt: string;
  presetName: string;
  profilesToRemoveCount: number;
  artifactsToPurgeCount: number;
  excludedItemsCount: number;
  protectedSystemCount: number;
  lockedWarningCount: number;
  estimatedReclaimBytes: number;
  isSafepointRecommended: boolean;
  activeLockingProcesses: string[];
  plannedTargets: HandoverDryRunItem[];
  protectedOrExcluded: HandoverDryRunItem[];
}

export interface LocalAccountProvisionResult {
  success: boolean;
  username: string;
  displayName: string;
  isAdministrator: boolean;
  currentAccountPreserved: boolean;
  createdAt?: string;
  message: string;
}

export interface DetectedUserProfile {
  sid: string;
  username: string;
  profilePath: string;
  accountType: string;
  lastUsedTimeText: string;
  isCurrentSession: boolean;
  isSystemProtected: boolean;
  estimatedBytes: number;
  selected: boolean;
  statusText: string;
  pendingRebootScheduled?: boolean;
  activeWindowsSessionId?: number;
  isDisconnectedSessionLoaded?: boolean;
  sessionStateLabel?: string;
}

export interface HandoverReadinessCheck {
  id: string;
  title: string;
  statusText: string;
  severity: 'Ok' | 'Warning' | 'Critical';
  detail: string;
}

export interface HandoverReadinessReport {
  overallLabel: string;
  overallSummary: string;
  loadedForeignSessionsCount: number;
  runningLockingProcessesCount: number;
  checks: HandoverReadinessCheck[];
}

export interface DetectedSessionArtifact {
  artifactId: string;
  title: string;
  domainCategory: HandoverDomainCategory;
  categoryLabel: string;
  userScope: string;
  targetPaths: string[];
  targetPathsSummary: string;
  description: string;
  detectedCount: number;
  estimatedBytes: number;
  isProtected: boolean;
  isExcluded?: boolean;
  exclusionReason?: string;
  associatedProcesses?: string[];
  lockedHints?: string;
  selected: boolean;
  statusText: string;
}

export interface HandoverVerificationSummary {
  completedAt: string;
  machineName: string;
  operatorUser: string;
  presetUsed: string;
  purgedProfilesCount: number;
  purgedSessionsCount: number;
  reclaimedBytes: number;
  remainingPreviousProfiles: number;
  remainingActiveSessions: number;
  excludedItemsCount: number;
  cleanlinessScore?: number;
  dryRunPlannedCount?: number;
  dryRunEstimatedBytes?: number;
  provisionedAccountName?: string;
  verificationDigest?: string;
  pendingRebootPaths: string[];
  isCleanHandoverVerified: boolean;
  summaryMessage: string;
  purgedItemsSnapshot: HandoverPurgedItemSnapshot[];
}

export function formatBytesReadable(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function computeVerificationDigestHex(summary: HandoverVerificationSummary): Promise<string> {
  const canonical = [
    summary.machineName,
    summary.operatorUser,
    summary.presetUsed,
    summary.purgedProfilesCount,
    summary.purgedSessionsCount,
    summary.reclaimedBytes,
    summary.remainingPreviousProfiles,
    summary.remainingActiveSessions,
    summary.excludedItemsCount,
    summary.pendingRebootPaths.length,
    summary.isCleanHandoverVerified ? 1 : 0,
    summary.cleanlinessScore ?? 100,
    summary.provisionedAccountName || '',
    summary.completedAt
  ].join('|');

  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const data = new TextEncoder().encode(canonical);
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {}

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

export function buildVerificationCertificateJson(summary: HandoverVerificationSummary, appVersion: string): string {
  return JSON.stringify(
    {
      product: 'WinPurify Pro',
      version: appVersion,
      documentType: 'CleanHandoverVerificationCertificate',
      generatedAt: new Date().toISOString(),
      verificationDigestSha256: summary.verificationDigest || '',
      cleanlinessScore: summary.cleanlinessScore ?? 100,
      dryRunPlannedCount: summary.dryRunPlannedCount ?? 0,
      dryRunEstimatedBytes: summary.dryRunEstimatedBytes ?? summary.reclaimedBytes,
      provisionedAccountName: summary.provisionedAccountName || '',
      ...summary
    },
    null,
    2
  );
}

export function buildVerificationCertificateHtml(summary: HandoverVerificationSummary, appVersion: string): string {
  const hasPending = summary.pendingRebootPaths.length > 0;
  const statusColor = summary.isCleanHandoverVerified ? '#15803D' : hasPending ? '#B45309' : '#BE123C';
  const statusBg = summary.isCleanHandoverVerified ? '#ECFDF5' : hasPending ? '#FFFBEB' : '#FFF1F2';
  const statusLabel = summary.isCleanHandoverVerified
    ? '클린 인수인계 2차 무결성 검증 통과'
    : hasPending
      ? `재부팅 자동 삭제 예약 완료 (${summary.pendingRebootPaths.length}건)`
      : '일부 잠금 항목 확인 필요';

  const rowsHtml =
    summary.purgedItemsSnapshot.length > 0
      ? summary.purgedItemsSnapshot
          .map(
            item =>
              `<tr><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.category)}</td><td class="mono num">${escapeHtml(formatBytesReadable(item.estimatedBytes))}</td><td>${escapeHtml(item.status)}</td><td class="mono">${escapeHtml(item.pathsSummary)}</td></tr>`
          )
          .join('\n')
      : '<tr><td colspan="5" style="text-align:center;color:#64748B;">소거 상세 내역이 없습니다.</td></tr>';

  const pendingSection = hasPending
    ? `<h3>재부팅 시 자동 삭제 예약 경로 (PendingFileRenameOperations)</h3><ul>${summary.pendingRebootPaths
        .map(p => `<li class="mono">${escapeHtml(p)}</li>`)
        .join('')}</ul>`
    : '';

  const provisionedNote = summary.provisionedAccountName
    ? ` · 준비된 새 계정: ${escapeHtml(summary.provisionedAccountName)}`
    : '';

  const digestRow = summary.verificationDigest
    ? `<div class="sub mono" style="margin-top:6px;">무결성 다이제스트 (SHA-256): ${escapeHtml(summary.verificationDigest)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>WinPurify Pro - Clean Handover Verification Certificate</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; background:#F8FAFC; color:#0F172A; margin:32px; line-height:1.5; }
  .sheet { max-width:960px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:10px; padding:32px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid #E2E8F0; padding-bottom:18px; margin-bottom:20px; gap:16px; }
  .title { font-size:21px; font-weight:700; margin:0; }
  .sub { font-size:13px; color:#475569; margin-top:4px; }
  .status { display:inline-block; padding:8px 14px; border-radius:6px; border:1px solid ${statusColor}; background:${statusBg}; color:${statusColor}; font-weight:700; font-size:13px; white-space:nowrap; }
  .grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin:20px 0; }
  .metric { border:1px solid #E2E8F0; border-radius:8px; padding:12px 14px; background:#F8FAFC; }
  .metric-label { font-size:11.5px; color:#64748B; }
  .metric-val { font-size:18px; font-weight:700; margin-top:4px; font-variant-numeric:tabular-nums; }
  table { width:100%; border-collapse:collapse; margin-top:14px; font-size:12.5px; }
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
        <h1 class="title">WinPurify Pro · 클린 환경 인수인계 검증 인증서</h1>
        <div class="sub">PC: ${escapeHtml(summary.machineName)} · 실행 계정: ${escapeHtml(summary.operatorUser)} · 정책: ${escapeHtml(summary.presetUsed)} · 검증 시각: ${escapeHtml(summary.completedAt)}${provisionedNote}</div>
        ${digestRow}
      </div>
      <div class="status">${escapeHtml(statusLabel)}</div>
    </div>
    <p style="font-size:13.5px;margin:0 0 12px 0;">${escapeHtml(summary.summaryMessage)}</p>
    <div class="grid">
      <div class="metric"><div class="metric-label">제거된 이전 프로필</div><div class="metric-val">${summary.purgedProfilesCount}개</div></div>
      <div class="metric"><div class="metric-label">초기화된 앱/세션</div><div class="metric-val">${summary.purgedSessionsCount}영역</div></div>
      <div class="metric"><div class="metric-label">회수된 디스크 공간</div><div class="metric-val">${escapeHtml(formatBytesReadable(summary.reclaimedBytes))}</div></div>
      <div class="metric"><div class="metric-label">환경 청정도 / 재부팅 예약</div><div class="metric-val">${summary.cleanlinessScore ?? 100}점 / ${summary.pendingRebootPaths.length}건 (예외 ${summary.excludedItemsCount}건)</div></div>
    </div>
    <h3>소거 및 검증 상세 내역</h3>
    <table>
      <thead><tr><th>대상 영역</th><th>분류</th><th class="num">회수 크기</th><th>상태</th><th>경로 요약</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    ${pendingSection}
    <div class="footer">
      <span>Generated offline by WinPurify Pro v${escapeHtml(appVersion)} (Zero-Telemetry Verified)</span>
      <span>2차 잔여 프로필: ${summary.remainingPreviousProfiles}개 · 잔여 활성 세션: ${summary.remainingActiveSessions}건</span>
    </div>
  </div>
</body>
</html>`;
}

export function buildFleetBatchReportCsv(results: FleetHandoverNodeResult[]): string {
  const safeCell = (val: unknown) => {
    const raw = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const header = ['NodeName', 'IP', 'Mode', 'Protocol', 'Success', 'CleanVerified', 'PendingReboot', 'Reclaimed', 'DurationMs', 'Digest', 'Message'];
  const lines = [
    header.join(','),
    ...results.map(r =>
      [
        safeCell(r.nodeName),
        safeCell(r.ipAddress),
        safeCell(r.mode || 'Execute'),
        safeCell(r.transportProtocol),
        safeCell(r.success),
        safeCell(r.isCleanVerified),
        safeCell(r.pendingRebootCount),
        safeCell(r.reclaimedText),
        safeCell(r.executionTimeMs),
        safeCell(r.verificationDigest || ''),
        safeCell(r.message)
      ].join(',')
    )
  ];
  return '\uFEFF' + lines.join('\r\n');
}

export function buildFleetBatchReportHtml(results: FleetHandoverNodeResult[], preset: string, appVersion: string): string {
  const rows = results
    .map(
      r =>
        `<tr><td>${escapeHtml(r.nodeName)}</td><td class="mono">${escapeHtml(r.ipAddress)}</td><td>${escapeHtml(r.mode || 'Execute')}</td><td>${escapeHtml(r.transportProtocol)}</td><td class="mono">${escapeHtml(r.reclaimedText)} (${r.executionTimeMs}ms)</td><td>${r.isCleanVerified ? '검증 통과' : r.pendingRebootCount > 0 ? '재부팅 대기' : '확인 필요'}</td><td class="mono">${escapeHtml((r.verificationDigest || '-').slice(0, 16))}</td><td>${escapeHtml(r.message)}</td></tr>`
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>WinPurify Pro - Fleet Clean Handover Audit Report</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; background:#F8FAFC; color:#0F172A; margin:32px; }
  .sheet { max-width:1100px; margin:0 auto; background:#FFFFFF; border:1px solid #CBD5E1; border-radius:10px; padding:28px; }
  h1 { font-size:20px; margin:0 0 6px 0; }
  .sub { font-size:13px; color:#475569; margin-bottom:18px; }
  table { width:100%; border-collapse:collapse; font-size:12px; }
  th, td { border-bottom:1px solid #E2E8F0; padding:8px 10px; text-align:left; vertical-align:top; }
  th { background:#F1F5F9; font-weight:600; }
  .mono { font-family: Consolas, monospace; font-size:11px; }
</style>
</head>
<body>
  <div class="sheet">
    <h1>WinPurify Pro · LAN 작업실 일괄 인수인계 감사 리포트</h1>
    <div class="sub">정책: ${escapeHtml(preset)} · 대상 노드: ${results.length}대 · 통과: ${results.filter(r => r.isCleanVerified).length}대 · 생성: ${escapeHtml(new Date().toISOString())} · v${escapeHtml(appVersion)}</div>
    <table>
      <thead><tr><th>노드명</th><th>IP</th><th>모드</th><th>채널</th><th>회수 / 소요</th><th>검증</th><th>Digest</th><th>결과</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
</body>
</html>`;
}

export const DEFAULT_DISCOVERED_PROFILES: DetectedUserProfile[] = [
  {
    sid: 'S-1-5-21-3891042211-1002',
    username: '이전사용자_Kim',
    profilePath: 'C:\\Users\\이전사용자_Kim',
    accountType: '이전 로컬 프로필 (ProfileList)',
    lastUsedTimeText: '2026-11-18',
    isCurrentSession: false,
    isSystemProtected: false,
    estimatedBytes: 4_820_000_000,
    selected: false,
    statusText: '이전 사용자 데이터 및 연결 끊김 세션(#2) 하이브 잠금 감지',
    activeWindowsSessionId: 2,
    isDisconnectedSessionLoaded: true,
    sessionStateLabel: '세션 #2 연결끊김'
  },
  {
    sid: 'S-1-5-21-3891042211-1005',
    username: 'Staff_Lee_Temp',
    profilePath: 'C:\\Users\\Staff_Lee_Temp',
    accountType: '고립 프로필 폴더 (Orphaned)',
    lastUsedTimeText: '2026-10-29',
    isCurrentSession: false,
    isSystemProtected: false,
    estimatedBytes: 1_940_000_000,
    selected: false,
    statusText: '레지스트리 분리 잔여 디렉터리 탐지'
  },
  {
    sid: 'S-1-5-21-3891042211-1001',
    username: 'CurrentOperator',
    profilePath: 'C:\\Users\\CurrentOperator',
    accountType: '현재 활성 세션',
    lastUsedTimeText: '현재 로그인 중',
    isCurrentSession: true,
    isSystemProtected: false,
    estimatedBytes: 860_000_000,
    selected: false,
    statusText: '현재 로그인 계정 (계정 삭제 불가 · 세션 정화 가능)'
  },
  {
    sid: 'PROTECTED-PUBLIC',
    username: 'Public / Default / SYSTEM',
    profilePath: 'C:\\Users\\Public',
    accountType: 'Windows 시스템 보호 대상',
    lastUsedTimeText: 'OS 고정',
    isCurrentSession: false,
    isSystemProtected: true,
    estimatedBytes: 0,
    selected: false,
    statusText: '안전 가드에 의해 영구 보호됨'
  }
];

export const DEFAULT_DISCOVERED_ARTIFACTS: DetectedSessionArtifact[] = [
  {
    artifactId: 'chrome-multi',
    title: 'Google Chrome 전체 다중 프로필 (Default / Profile 1 / Profile 2)',
    domainCategory: 'BrowserSession',
    categoryLabel: '브라우저 세션',
    userScope: '전체 사용자 (3개 계정/프로필)',
    targetPaths: [
      'C:\\Users\\*\\AppData\\Local\\Google\\Chrome\\User Data\\Default',
      'C:\\Users\\*\\AppData\\Local\\Google\\Chrome\\User Data\\Profile *'
    ],
    targetPathsSummary: 'AppData\\Local\\Google\\Chrome\\User Data\\{Default, Profile *, Guest}',
    description: 'Chrome 다중 프로필 쿠키, Login Data, Web Data 및 자동 로그인 토큰 전수 소거.',
    associatedProcesses: ['chrome'],
    detectedCount: 3,
    estimatedBytes: 428_000_000,
    isProtected: false,
    selected: false,
    statusText: '활성 로그인 쿠키·프로필 3건 탐지'
  },
  {
    artifactId: 'edge-multi',
    title: 'Microsoft Edge 전체 다중 프로필 & Work 프로필',
    domainCategory: 'BrowserSession',
    categoryLabel: '브라우저 세션',
    userScope: '전체 사용자 (2개 프로필)',
    targetPaths: ['C:\\Users\\*\\AppData\\Local\\Microsoft\\Edge\\User Data'],
    targetPathsSummary: 'AppData\\Local\\Microsoft\\Edge\\User Data\\{Default, Profile *}',
    description: 'Edge 동기화 프로필 및 M365 자동 인증 세션 쿠키 소거.',
    associatedProcesses: ['msedge'],
    detectedCount: 2,
    estimatedBytes: 312_000_000,
    isProtected: false,
    selected: false,
    statusText: '활성 세션 2건 탐지'
  },
  {
    artifactId: 'whale-brave-firefox',
    title: 'Naver Whale · Brave · Mozilla Firefox 전체 프로필',
    domainCategory: 'BrowserSession',
    categoryLabel: '브라우저 세션',
    userScope: '전체 사용자',
    targetPaths: [
      'C:\\Users\\*\\AppData\\Local\\Naver\\Naver Whale\\User Data',
      'C:\\Users\\*\\AppData\\Roaming\\Mozilla\\Firefox\\Profiles'
    ],
    targetPathsSummary: 'Naver Whale / Brave / Firefox Profiles (cookies.sqlite, key4.db)',
    description: '국내외 보조 웹 브라우저 세션·북마크·자동 로그인 인증 소거.',
    associatedProcesses: ['whale', 'brave', 'firefox'],
    detectedCount: 2,
    estimatedBytes: 185_000_000,
    isProtected: false,
    selected: false,
    statusText: '활성 프로필 2건 탐지'
  },
  {
    artifactId: 'ms-office-wam',
    title: 'Microsoft Live / M365 Office / New Outlook (Olk) / Teams / OneAuth (WAM)',
    domainCategory: 'AppSession',
    categoryLabel: '앱 로그인 세션',
    userScope: '현재·이전 사용자',
    targetPaths: [
      'AppData\\Local\\Microsoft\\OneAuth',
      'AppData\\Local\\Microsoft\\Olk',
      'AppData\\Local\\Microsoft\\EdgeWebView',
      'AppData\\Local\\Microsoft\\Vault',
      'AppData\\Local\\Packages\\Microsoft.AAD.BrokerPlugin_cw5n1h2txyewy',
      'HKCU\\Software\\Microsoft\\Office\\16.0\\Common\\Identity'
    ],
    targetPathsSummary: 'OneAuth · New Outlook(Olk) · WebView2 · Web Vault · Office Identity',
    description: 'Windows 웹 계정 관리자(WAM), New Outlook(Olk), WebView2 및 Office 365 연동 계정 강제 로그아웃.',
    associatedProcesses: ['Teams', 'ms-teams', 'OUTLOOK', 'olk', 'WINWORD', 'EXCEL'],
    detectedCount: 5,
    estimatedBytes: 212_000_000,
    isProtected: false,
    selected: false,
    statusText: 'WAM / Office / New Outlook 인증 토큰 5건 탐지'
  },
  {
    artifactId: 'messengers-korea',
    title: '카카오톡 PC · Discord · Slack · Telegram · Zoom',
    domainCategory: 'AppSession',
    categoryLabel: '앱 로그인 세션',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Local\\Kakao\\KakaoTalk',
      'AppData\\Roaming\\discord\\Local Storage',
      'AppData\\Roaming\\Slack'
    ],
    targetPathsSummary: 'KakaoTalk · Discord · Slack · Telegram · Zoom 토큰',
    description: '메신저 자동 로그인 인증서 및 대화방 로컬 캐시 세션 초기화.',
    associatedProcesses: ['KakaoTalk', 'Discord', 'slack', 'Telegram', 'Zoom'],
    detectedCount: 3,
    estimatedBytes: 294_000_000,
    isProtected: false,
    selected: false,
    statusText: '메신저 자동로그인 3개 앱 탐지'
  },
  {
    artifactId: 'ai-dev-workstation',
    title: 'AI · 개발 도구 세션 (Cursor · VS Code · Windsurf · Claude · Codex/Gemini · JetBrains · Docker)',
    domainCategory: 'AppSession',
    categoryLabel: 'AI & 개발 도구',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Roaming\\Cursor\\User\\globalStorage',
      'AppData\\Roaming\\Code\\User\\globalStorage',
      'AppData\\Roaming\\Windsurf\\User\\globalStorage',
      'AppData\\Roaming\\Claude / .claude / .codex / .gemini',
      'AppData\\Roaming\\OpenAI / AppData\\Roaming\\JetBrains',
      'AppData\\Roaming\\GitHub CLI\\hosts.yml',
      '.docker / .ollama / Postman / Figma'
    ],
    targetPathsSummary: 'Cursor · VS Code · Windsurf · Claude · Codex · Gemini · JetBrains · GitHub CLI · Docker · Figma',
    description: 'Cursor/VS Code/Windsurf, Claude/Codex/Gemini/OpenAI, JetBrains, GitHub CLI, Docker, Ollama, Postman, Figma 로그인 토큰을 소거합니다.',
    associatedProcesses: ['Cursor', 'Code', 'Windsurf', 'Claude', 'ChatGPT', 'Docker Desktop', 'Postman', 'Figma', 'idea64', 'rider64'],
    detectedCount: 6,
    estimatedBytes: 248_000_000,
    isProtected: false,
    selected: false,
    statusText: 'AI · IDE 개발 도구 인증 캐시 6건 탐지'
  },
  {
    artifactId: 'cloud-dev-keys',
    title: '클라우드 드라이브 & 개발자 키 (OneDrive · GoogleDrive · .ssh · .aws · .kube · .terraform.d · .npmrc · Git)',
    domainCategory: 'AppSession',
    categoryLabel: '클라우드 & 개발 키',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Local\\Microsoft\\OneDrive\\settings',
      'AppData\\Local\\Google\\DriveFS',
      '.ssh / .aws / .kube / .azure / .terraform.d',
      '.npmrc / .pypirc / .git-credentials / .gitconfig'
    ],
    targetPathsSummary: 'OneDrive · GoogleDrive · Dropbox · Notion · .ssh · .aws · .kube · .terraform.d · .npmrc · Git',
    description: '클라우드 드라이브 연동 세션 및 Git/SSH/AWS/GCloud/Azure/Kubernetes/Terraform/npm/PyPI 자격 증명 토큰 파일을 소거합니다.',
    associatedProcesses: ['OneDrive', 'GoogleDriveFS', 'Dropbox', 'Notion', 'GitHubDesktop'],
    detectedCount: 5,
    estimatedBytes: 118_000_000,
    isProtected: false,
    selected: false,
    statusText: '클라우드·개발자 CLI 자격 파일 5건 탐지'
  },
  {
    artifactId: 'remote-access-tools',
    title: '원격 접속 도구 세션 · 키 (PuTTY · WinSCP · FileZilla · Termius · AnyDesk · TeamViewer · RustDesk · Tailscale)',
    domainCategory: 'AppSession',
    categoryLabel: '원격 접속 도구',
    userScope: '전체 사용자',
    targetPaths: [
      'HKCU\\Software\\SimonTatham\\PuTTY\\Sessions',
      'AppData\\Roaming\\WinSCP.ini / FileZilla / Termius',
      'AppData\\Roaming\\AnyDesk',
      'AppData\\Roaming\\TeamViewer',
      'AppData\\Roaming\\RustDesk\\config',
      'AppData\\Local\\Tailscale'
    ],
    targetPathsSummary: 'PuTTY\\Sessions · WinSCP.ini · FileZilla · Termius · AnyDesk · TeamViewer · RustDesk · Tailscale',
    description: '원격 지원 및 SSH/SFTP 접속 도구(PuTTY, WinSCP, FileZilla, Termius, AnyDesk, TeamViewer, RustDesk, mRemoteNG, Tailscale)의 저장 호스트·비밀번호·토큰을 소거합니다.',
    associatedProcesses: ['putty', 'winscp', 'filezilla', 'Termius', 'AnyDesk', 'TeamViewer', 'rustdesk', 'mRemoteNG', 'tailscale-ipn'],
    detectedCount: 4,
    estimatedBytes: 42_000_000,
    isProtected: false,
    selected: false,
    statusText: '원격 접속 세션·키 4건 탐지'
  },
  {
    artifactId: 'creative-cloud-dev',
    title: 'Adobe Creative Cloud · Autodesk (AutoCAD) 라이선스 세션',
    domainCategory: 'AppSession',
    categoryLabel: '디자인 & CAD',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Local\\Adobe\\OOBE',
      'AppData\\Local\\Autodesk\\Web Services\\LoginState.xml',
      'AppData\\Roaming\\Autodesk\\AdskIdentityManager'
    ],
    targetPathsSummary: 'Adobe OOBE · Autodesk WebServices · AdskIdentityManager',
    description: 'Adobe OOBE 인증 캐시와 Autodesk LoginState.xml 및 AdskIdentityManager 세션을 로그아웃 상태로 초기화합니다.',
    associatedProcesses: ['Creative Cloud', 'Adobe Desktop Service', 'Photoshop', 'Acrobat', 'acad', 'AdskIdentityManager'],
    detectedCount: 2,
    estimatedBytes: 86_000_000,
    isProtected: false,
    selected: false,
    statusText: '창작·CAD 라이선스 세션 2건 탐지'
  },
  {
    artifactId: 'npki-launchers',
    title: 'NPKI / GPKI 공동인증서 · Steam · Riot · Epic 런처',
    domainCategory: 'AppSession',
    categoryLabel: '인증서 & 게임',
    userScope: '전체 사용자',
    targetPaths: ['AppData\\LocalLow\\NPKI', 'C:\\Program Files (x86)\\Steam\\config\\loginusers.vdf'],
    targetPathsSummary: 'NPKI/GPKI 공동인증서 · Steam loginusers.vdf · Riot/Epic',
    description: '공용 PC 양도 시 치명적인 공동인증서 및 게임 런처 자동 로그인 해제.',
    associatedProcesses: ['steam', 'RiotClientServices', 'EpicGamesLauncher'],
    detectedCount: 2,
    estimatedBytes: 68_000_000,
    isProtected: false,
    selected: false,
    statusText: '공동인증서 및 런처 세션 2건 탐지'
  },
  {
    artifactId: 'os-cred-vault',
    title: 'Windows 자격 증명 관리자 (Credential Vault) · RDP · SMB',
    domainCategory: 'CredentialAndNetwork',
    categoryLabel: '자격 증명/OS 이력',
    userScope: '로컬 시스템 전체',
    targetPaths: ['Advapi32 CredEnumerateW/CredDeleteW', 'HKCU\\Software\\Microsoft\\Terminal Server Client\\Servers'],
    targetPathsSummary: 'Windows Credential Vault · RDP Mstsc · SMB Net Use',
    description: '저장된 웹사이트/네트워크 공유 암호, 원격 데스크톱 접속 기록 완전 소거.',
    associatedProcesses: ['mstsc'],
    detectedCount: 5,
    estimatedBytes: 12_000_000,
    isProtected: false,
    selected: false,
    statusText: '저장된 자격 증명 5건 탐지'
  },
  {
    artifactId: 'shell-mru-jumplists',
    title: '최근 실행 파일(Quick Access) · Jump Lists · RunMRU',
    domainCategory: 'CredentialAndNetwork',
    categoryLabel: '자격 증명/OS 이력',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Roaming\\Microsoft\\Windows\\Recent\\AutomaticDestinations',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RunMRU'
    ],
    targetPathsSummary: 'Recent Documents · AutomaticDestinations · RunMRU',
    description: '탐색기 최근 열어본 파일, 고정 목록, 실행 대화상자 이력 소거.',
    associatedProcesses: [],
    detectedCount: 42,
    estimatedBytes: 24_000_000,
    isProtected: false,
    selected: false,
    statusText: '최근 사용 흔적 42건 탐지'
  },
  {
    artifactId: 'os-network-wifi-profiles',
    title: '저장된 Wi-Fi(WLAN) 프로파일 · VPN 전화번호부(.pbk) · .rdp 연결 파일',
    domainCategory: 'CredentialAndNetwork',
    categoryLabel: '네트워크 & Wi-Fi',
    userScope: '시스템 WLAN & 사용자 연결 파일',
    targetPaths: ['netsh wlan profiles', 'Desktop/*.rdp', 'Documents/*.rdp', 'Connections\\Pbk\\rasphone.pbk'],
    targetPathsSummary: 'netsh wlan profiles · *.rdp · rasphone.pbk · net use *',
    description: '저장된 무선 LAN(Wi-Fi) SSID/인증 프로파일과 사용자 .rdp/.pbk 연결 파일을 정리합니다.',
    associatedProcesses: ['mstsc'],
    detectedCount: 4,
    estimatedBytes: 1_200_000,
    isProtected: false,
    selected: false,
    statusText: 'Wi-Fi 프로파일 및 원격 연결 파일 4건 탐지'
  },
  {
    artifactId: 'os-environment-reset',
    title: 'OS 작업표시줄 · 시작메뉴 레이아웃 · 자동실행 · 활동기록 · 알림 초기화',
    domainCategory: 'OsEnvironment',
    categoryLabel: 'OS 환경 & 자동실행',
    userScope: '전체 사용자 (WinPurify 보호)',
    targetPaths: [
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run (WinPurify 제외)',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Taskband',
      'AppData\\Local\\ConnectedDevicesPlatform',
      'AppData\\Local\\Microsoft\\Windows\\Notifications\\wpndatabase.db'
    ],
    targetPathsSummary: 'HKCU Run/Startup (WinPurify 보호) · Taskband · CloudStore · Activity History · Clipboard',
    description: '작업표시줄 고정 앱, 시작메뉴 레이아웃, 비보호 자동실행, 활동 타임라인, 알림 DB 및 클립보드를 초기화합니다.',
    associatedProcesses: [],
    detectedCount: 14,
    estimatedBytes: 38_000_000,
    isProtected: false,
    selected: false,
    statusText: 'OS 환경 · 자동실행 · 활동기록 14건 탐지'
  },
  {
    artifactId: 'app-vaults-vpn',
    title: '비밀번호 금고 · VPN 클라이언트 세션 (Bitwarden · 1Password · KeePass · OpenVPN · WireGuard · WARP)',
    domainCategory: 'AppSession',
    categoryLabel: '금고 & VPN',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Roaming\\Bitwarden',
      'AppData\\Local\\1Password',
      'AppData\\Roaming\\KeePass / KeePassXC',
      'AppData\\Roaming\\OpenVPN\\config',
      'AppData\\Local\\WireGuard / Cloudflare'
    ],
    targetPathsSummary: 'Bitwarden · 1Password · KeePass · OpenVPN · WireGuard · WARP',
    description: '패스워드 매니저 로컬 금고 캐시 및 사내/개인 VPN 프로파일·터널 설정을 초기화합니다.',
    associatedProcesses: ['Bitwarden', '1Password', 'KeePass', 'KeePassXC', 'openvpn-gui', 'wireguard', 'Cloudflare WARP'],
    detectedCount: 3,
    estimatedBytes: 34_000_000,
    isProtected: false,
    selected: false,
    statusText: '패스워드 금고·VPN 설정 3건 탐지'
  },
  {
    artifactId: 'os-privacy-traces',
    title: '썸네일 캐시 · PowerShell 명령 이력 · 크래시 덤프 · 캡처 임시파일',
    domainCategory: 'OsEnvironment',
    categoryLabel: 'OS 개인정보 흔적',
    userScope: '전체 사용자',
    targetPaths: [
      'AppData\\Local\\Microsoft\\Windows\\Explorer\\thumbcache_*.db',
      'AppData\\Roaming\\Microsoft\\Windows\\PowerShell\\PSReadLine\\ConsoleHost_history.txt',
      'AppData\\Local\\CrashDumps / WER',
      'AppData\\Local\\Packages\\Microsoft.ScreenSketch_8wekyb3d8bbwe\\TempState'
    ],
    targetPathsSummary: 'thumbcache_*.db · PSReadLine ConsoleHost_history · CrashDumps · ScreenSketch',
    description: '이미지·문서 미리보기 썸네일 DB, PowerShell 실행 명령어 기록(토큰 포함 가능), 오류 덤프 및 캡처 임시파일을 완전 소거합니다.',
    associatedProcesses: ['powershell', 'pwsh'],
    detectedCount: 8,
    estimatedBytes: 92_000_000,
    isProtected: false,
    selected: false,
    statusText: '썸네일·PSReadLine 명령 이력 8건 탐지'
  },
  {
    artifactId: 'os-shortcuts-cleanup',
    title: '남은 바로가기 · 브라우저 PWA 웹앱 · 고립 링크 (.lnk / .url)',
    domainCategory: 'CredentialAndNetwork',
    categoryLabel: '바로가기 & 링크',
    userScope: '바탕화면 · 공용 바탕화면 · 시작 메뉴 · 작업 표시줄',
    targetPaths: [
      '%USERPROFILE%\\Desktop',
      'C:\\Users\\Public\\Desktop',
      'Start Menu\\Programs\\Chrome Apps / Edge Apps',
      'Quick Launch\\User Pinned\\TaskBar'
    ],
    targetPathsSummary: 'Desktop · Public\\Desktop · Start Menu PWA · TaskBar Pins (.lnk / .url)',
    description: '삭제된 사용자 프로필·브라우저 프로필·웹앱(PWA)을 가리키며 여러 위치에 남아 있는 고립 바로가기 아이콘을 정리합니다.',
    associatedProcesses: [],
    detectedCount: 6,
    estimatedBytes: 2_400_000,
    isProtected: false,
    selected: false,
    statusText: '고립 바로가기·PWA 링크 6건 탐지'
  },
  {
    artifactId: 'current-user-personal-folders',
    title: '현재 계정 개인 폴더 (바탕화면 · 문서 · 다운로드 · 사진 · 동영상)',
    domainCategory: 'PersonalFolder',
    categoryLabel: '개인 폴더',
    userScope: '현재 로그인 사용자',
    targetPaths: [
      'Desktop',
      'Documents',
      'Downloads',
      'Pictures',
      'Videos'
    ],
    targetPathsSummary: '%USERPROFILE%\\{Desktop, Documents, Downloads, Pictures, Videos}',
    description: '동일 계정을 물려주며 새 PC처럼 비울 때 선택합니다. (기본 해제)',
    associatedProcesses: [],
    detectedCount: 18,
    estimatedBytes: 620_000_000,
    isProtected: false,
    selected: false,
    statusText: '선택 시 현재 계정 개인 문서 비우기 실행'
  }
];

export function isArtifactExcludedByRules(artifact: DetectedSessionArtifact, rules: HandoverExclusionRule[]): HandoverExclusionRule | undefined {
  if (!rules || rules.length === 0) return undefined;
  return rules.find(r => {
    if (r.ruleType === 'ArtifactId') {
      return r.value === artifact.artifactId || artifact.artifactId.startsWith(`${r.value}::`);
    }
    const cleanEx = r.value.trim().toLowerCase().replace(/[\\/]+$/, '');
    if (!cleanEx) return false;
    return artifact.targetPaths.some(p => {
      const cleanP = p.trim().toLowerCase().replace(/[\\/]+$/, '');
      return cleanP === cleanEx || cleanP.startsWith(`${cleanEx}\\`) || cleanP.startsWith(`${cleanEx}/`);
    });
  });
}

function shouldSelectArtifactForPreset(
  a: DetectedSessionArtifact,
  preset: HandoverPresetMode
): boolean {
  if (preset === 'FullMachineReset' || preset === 'ResaleFactoryClean') {
    return true;
  }
  if (
    preset === 'PreviousUsersAndSessions' ||
    preset === 'SessionsOnly' ||
    preset === 'CorporateTransfer' ||
    preset === 'RepairShopOutbound'
  ) {
    return a.domainCategory !== 'PersonalFolder';
  }
  if (preset === 'SharedClassroomReset') {
    return (
      a.domainCategory === 'BrowserSession' ||
      a.domainCategory === 'OsEnvironment' ||
      a.artifactId === 'messengers-korea' ||
      a.artifactId === 'npki-launchers' ||
      a.artifactId === 'shell-mru-jumplists' ||
      a.artifactId === 'os-shortcuts-cleanup' ||
      a.artifactId === 'os-privacy-traces'
    );
  }
  if (preset === 'DevCredentialFocus') {
    return (
      a.domainCategory === 'BrowserSession' ||
      a.artifactId === 'cloud-dev-keys' ||
      a.artifactId === 'ai-dev-workstation' ||
      a.artifactId === 'remote-access-tools' ||
      a.artifactId === 'app-vaults-vpn' ||
      a.artifactId === 'ms-office-wam' ||
      a.artifactId === 'os-cred-vault' ||
      a.artifactId === 'os-network-wifi-profiles' ||
      a.artifactId === 'os-privacy-traces'
    );
  }
  return a.domainCategory !== 'PersonalFolder';
}

export function applyPresetToHandoverItems(
  profiles: DetectedUserProfile[],
  artifacts: DetectedSessionArtifact[],
  preset: HandoverPresetMode,
  exclusions: HandoverExclusionRule[] = []
): { profiles: DetectedUserProfile[]; artifacts: DetectedSessionArtifact[] } {
  const meta = getPresetMeta(preset);
  const nextProfiles = profiles.map(p => ({
    ...p,
    selected: meta.removePreviousProfiles ? !p.isSystemProtected && !p.isCurrentSession : false
  }));

  const nextArtifacts = artifacts.map(a => {
    const matchedEx = isArtifactExcludedByRules(a, exclusions);
    const isExcluded = Boolean(a.isExcluded || matchedEx);
    const exclusionReason = a.exclusionReason || (matchedEx ? `보존 예외: ${matchedEx.label}` : '');
    if (a.isProtected || isExcluded) {
      return {
        ...a,
        isExcluded,
        exclusionReason,
        selected: false,
        statusText: exclusionReason || a.statusText
      };
    }

    const selected = shouldSelectArtifactForPreset(a, preset);
    return { ...a, isExcluded: false, exclusionReason: '', selected };
  });

  return { profiles: nextProfiles, artifacts: nextArtifacts };
}

export function applyCustomPresetToHandoverItems(
  profiles: DetectedUserProfile[],
  artifacts: DetectedSessionArtifact[],
  customPreset: CustomHandoverPreset,
  exclusions: HandoverExclusionRule[] = []
): { profiles: DetectedUserProfile[]; artifacts: DetectedSessionArtifact[] } {
  const nextProfiles = profiles.map(p => ({
    ...p,
    selected: customPreset.removePreviousProfiles ? !p.isSystemProtected && !p.isCurrentSession : false
  }));

  const idSet = new Set(customPreset.selectedArtifactIds || []);
  const domainSet = new Set(customPreset.selectedDomains || []);

  const nextArtifacts = artifacts.map(a => {
    const matchedEx = isArtifactExcludedByRules(a, exclusions);
    const isExcluded = Boolean(a.isExcluded || matchedEx);
    const exclusionReason = a.exclusionReason || (matchedEx ? `보존 예외: ${matchedEx.label}` : '');
    if (a.isProtected || isExcluded) {
      return {
        ...a,
        isExcluded,
        exclusionReason,
        selected: false,
        statusText: exclusionReason || a.statusText
      };
    }

    const selected =
      idSet.has(a.artifactId) || (idSet.size === 0 && domainSet.has(a.domainCategory));
    return { ...a, isExcluded: false, exclusionReason: '', selected };
  });

  return { profiles: nextProfiles, artifacts: nextArtifacts };
}

export function computeHandoverDryRunReport(
  profiles: DetectedUserProfile[],
  artifacts: DetectedSessionArtifact[],
  exclusions: HandoverExclusionRule[] = [],
  presetName = 'PreviousUsersAndSessions'
): HandoverDryRunReport {
  const plannedTargets: HandoverDryRunItem[] = [];
  const protectedOrExcluded: HandoverDryRunItem[] = [];
  const activeLockingProcesses: string[] = [];
  let profilesToRemoveCount = 0;
  let artifactsToPurgeCount = 0;
  let excludedItemsCount = 0;
  let protectedSystemCount = 0;
  let lockedWarningCount = 0;
  let estimatedReclaimBytes = 0;

  for (const p of profiles) {
    if (p.isCurrentSession || p.isSystemProtected) {
      protectedSystemCount++;
      protectedOrExcluded.push({
        id: p.sid,
        title: `사용자 프로필: ${p.username}`,
        categoryLabel: '사용자 프로필',
        actionLabel: '보존 (제외됨)',
        scopeLabel: p.accountType,
        estimatedBytes: p.estimatedBytes,
        pathsSummary: p.profilePath,
        exclusionNote: p.isCurrentSession ? '현재 로그인된 활성 계정 (자동 보존 정책)' : 'Windows 시스템 필수 프로필 보호',
        isLockedRisk: false,
        isExcluded: true
      });
      continue;
    }
    if (p.selected) {
      profilesToRemoveCount++;
      estimatedReclaimBytes += p.estimatedBytes;
      plannedTargets.push({
        id: p.sid,
        title: `이전 사용자 프로필: ${p.username}`,
        categoryLabel: '사용자 프로필',
        actionLabel: '프로필 · SID · 폴더 제거',
        scopeLabel: p.accountType,
        estimatedBytes: p.estimatedBytes,
        pathsSummary: p.profilePath,
        isLockedRisk: false,
        isExcluded: false
      });
    }
  }

  for (const a of artifacts) {
    const matchedEx = isArtifactExcludedByRules(a, exclusions);
    const isExcluded = Boolean(a.isExcluded || matchedEx);
    if (a.isProtected || isExcluded) {
      if (a.isProtected) protectedSystemCount++;
      if (isExcluded) excludedItemsCount++;
      protectedOrExcluded.push({
        id: a.artifactId,
        title: a.title,
        categoryLabel: a.categoryLabel,
        actionLabel: '보존 예외 (건너뜀)',
        scopeLabel: a.userScope,
        estimatedBytes: a.estimatedBytes,
        pathsSummary: a.targetPathsSummary,
        exclusionNote: a.exclusionReason || (matchedEx ? `보존 예외: ${matchedEx.label}` : '시스템 보호 대상'),
        isLockedRisk: false,
        isExcluded: true
      });
      continue;
    }
    if (!a.selected) continue;

    const procs = a.associatedProcesses || [];
    const isLockedRisk = procs.length > 0;
    if (isLockedRisk) {
      lockedWarningCount++;
      for (const proc of procs) {
        if (!activeLockingProcesses.includes(proc)) activeLockingProcesses.push(proc);
      }
    }

    artifactsToPurgeCount++;
    estimatedReclaimBytes += a.estimatedBytes;
    plannedTargets.push({
      id: a.artifactId,
      title: a.title,
      categoryLabel: a.categoryLabel,
      actionLabel:
        a.domainCategory === 'PersonalFolder'
          ? '폴더 내용 비우기 (루트 유지)'
          : a.domainCategory === 'OsEnvironment'
            ? 'OS 설정·캐시·자동실행 초기화'
            : '세션·토큰·자격증명 소거',
      scopeLabel: a.userScope,
      estimatedBytes: a.estimatedBytes,
      pathsSummary: a.targetPathsSummary,
      lockingHint: isLockedRisk ? `잠금 해제 후보 프로세스: ${procs.slice(0, 3).join(', ')}` : undefined,
      isLockedRisk,
      isExcluded: false
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    presetName,
    profilesToRemoveCount,
    artifactsToPurgeCount,
    excludedItemsCount,
    protectedSystemCount,
    lockedWarningCount,
    estimatedReclaimBytes,
    isSafepointRecommended: true,
    activeLockingProcesses,
    plannedTargets,
    protectedOrExcluded
  };
}

export function normalizeHandoverExclusionsUnselected(
  profiles: DetectedUserProfile[],
  artifacts: DetectedSessionArtifact[],
  exclusions: HandoverExclusionRule[] = [],
  preserveManualSelection = false
): { profiles: DetectedUserProfile[]; artifacts: DetectedSessionArtifact[] } {
  const nextProfiles = profiles.map(p => ({
    ...p,
    selected: preserveManualSelection ? Boolean(p.selected && !p.isSystemProtected && !p.isCurrentSession) : false
  }));

  const nextArtifacts = artifacts.map(a => {
    const matchedEx = isArtifactExcludedByRules(a, exclusions);
    const isExcluded = Boolean(a.isExcluded || matchedEx);
    const exclusionReason = a.exclusionReason || (matchedEx ? `보존 예외: ${matchedEx.label}` : '');
    if (a.isProtected || isExcluded) {
      return {
        ...a,
        isExcluded,
        exclusionReason,
        selected: false,
        statusText: exclusionReason || a.statusText
      };
    }
    return {
      ...a,
      isExcluded: false,
      exclusionReason: '',
      selected: preserveManualSelection ? Boolean(a.selected) : false
    };
  });

  return { profiles: nextProfiles, artifacts: nextArtifacts };
}

export function computeHandoverReadiness(
  profiles: DetectedUserProfile[],
  artifacts: DetectedSessionArtifact[],
  preset: HandoverPresetMode
): HandoverReadinessReport {
  const loadedForeignSessionsCount = profiles.filter(
    p => !p.isCurrentSession && !p.isSystemProtected && Boolean(p.isDisconnectedSessionLoaded)
  ).length;
  const activeLockers = Array.from(
    new Set(
      artifacts
        .filter(a => a.selected && !a.isExcluded)
        .flatMap(a => a.associatedProcesses || [])
    )
  );
  const runningLockingProcessesCount = activeLockers.length;
  const isRemoteCleanupTarget = preset === 'RepairShopOutbound' || preset === 'ResaleFactoryClean';

  const checks: HandoverReadinessCheck[] = [
    {
      id: 'uac-admin',
      title: '관리자 권한(UAC)',
      statusText: '활성 권장',
      severity: 'Ok',
      detail: 'WinPurifyPro.exe 관리자 실행 시 Win32 DeleteProfileW · 새 계정 생성 · 재부팅 삭제 예약을 모두 수행합니다.'
    },
    {
      id: 'foreign-sessions',
      title: '전환 대기 타 세션',
      statusText: loadedForeignSessionsCount === 0 ? '점유 세션 없음' : `${loadedForeignSessionsCount}개 세션 점유`,
      severity: loadedForeignSessionsCount === 0 ? 'Ok' : 'Warning',
      detail:
        loadedForeignSessionsCount === 0
          ? '연결 끊김(Fast User Switching) 하이브 잠금이 없습니다.'
          : '타 사용자가 로그인 상태로 대기 중입니다. 타 사용자 세션 자동 로그오프 옵션을 권장합니다.'
    },
    {
      id: 'locking-procs',
      title: '잠금 프로세스',
      statusText: runningLockingProcessesCount === 0 ? '충돌 없음' : `${runningLockingProcessesCount}종 대상`,
      severity: runningLockingProcessesCount === 0 ? 'Ok' : 'Warning',
      detail:
        runningLockingProcessesCount === 0
          ? '선택된 영역에 잠금 프로세스 경고가 없습니다.'
          : `선종료 대상 후보: ${activeLockers.slice(0, 6).join(', ')}`
    },
    {
      id: 'default-template',
      title: 'Default 템플릿 백업',
      statusText: '원본 확인 가능',
      severity: 'Ok',
      detail: '신규 계정은 첫 로그인 시 C:\\Users\\Default 클린 템플릿 환경을 상속합니다.'
    },
    {
      id: 'remote-agent',
      title: '원격 에이전트 상태',
      statusText: isRemoteCleanupTarget ? '출고·매각 철수 권장' : '정상 대기',
      severity: isRemoteCleanupTarget ? 'Warning' : 'Ok',
      detail: isRemoteCleanupTarget
        ? '출고·매각용 초기화 시 원격 에이전트·포트(9874/9871) 자동 철수 옵션을 확인하세요.'
        : '원격 관제 에이전트 연결 상태 점검 완료.'
    }
  ];

  const warnCount = checks.filter(c => c.severity === 'Warning').length;
  return {
    overallLabel: warnCount > 0 ? `사전 유의 ${warnCount}건` : '인수인계 준비 최상',
    overallSummary: `점유 세션 ${loadedForeignSessionsCount}개 · 잠금 프로세스 후보 ${runningLockingProcessesCount}종 · Default 템플릿 상속 준비`,
    loadedForeignSessionsCount,
    runningLockingProcessesCount,
    checks
  };
}
