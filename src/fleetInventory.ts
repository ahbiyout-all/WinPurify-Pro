export interface FleetNodeRecord {
  id: string;
  name: string;
  ip: string;
  group: string;
  mac?: string;
  port?: number;
  online: boolean;
  cpu: number;
  ram: string;
  score: number;
  selected: boolean;
  lastRun: string;
  tlsEnabled?: boolean;
  tlsThumbprint?: string;
  isolationMode?: 'DetachedWorker' | 'InProcessFallback' | 'Unknown';
  safetyBlockCount?: number;
  lastStatus?: 'idle' | 'ok' | 'fail';
  lastDiagnosis?: string;
  lastCommand?: string;
  lastTimestamp?: string;
}

export type FleetStatusFilter = 'all' | 'online' | 'offline' | 'failed' | 'blocked';

export const FLEET_STORAGE_KEY = 'winpurify_commander_nodes_v1';

export const DEFAULT_FLEET_NODES: FleetNodeRecord[] = [
  {
    id: 'local',
    name: 'DESKTOP-MAIN-01 (관리자 콘솔)',
    ip: '127.0.0.1',
    group: '관리자 PC',
    mac: 'A4:BB:6D:10:00:01',
    port: 9874,
    online: true,
    cpu: 18,
    ram: '9.2 / 32 GB',
    score: 96,
    selected: true,
    lastRun: '방금 전',
    tlsEnabled: true,
    tlsThumbprint: '9F4A2C8B1E7D3310',
    isolationMode: 'DetachedWorker',
    safetyBlockCount: 0,
    lastStatus: 'ok',
    lastCommand: 'TelemetrySync',
    lastTimestamp: '2026-12-25 02:10:00',
  },
  {
    id: 'node-2',
    name: 'OFFICE-DEV-02 (개발실)',
    ip: '192.168.1.102',
    group: '개발팀',
    mac: 'A4:BB:6D:10:01:02',
    port: 9874,
    online: true,
    cpu: 24,
    ram: '14.5 / 32 GB',
    score: 88,
    selected: true,
    lastRun: '30분 전',
    tlsEnabled: true,
    tlsThumbprint: '7C1D5E9A0B3F8821',
    isolationMode: 'DetachedWorker',
    safetyBlockCount: 1,
    lastStatus: 'ok',
    lastCommand: 'QuickMaintenance',
    lastTimestamp: '2026-12-25 01:40:00',
  },
  {
    id: 'node-3',
    name: 'STUDIO-EDIT-03 (편집실)',
    ip: '192.168.1.105',
    group: '디자인팀',
    mac: 'A4:BB:6D:10:01:05',
    port: 9874,
    online: true,
    cpu: 42,
    ram: '28.1 / 64 GB',
    score: 79,
    selected: false,
    lastRun: '어제',
    tlsEnabled: true,
    tlsThumbprint: '',
    isolationMode: 'Unknown',
    safetyBlockCount: 0,
    lastStatus: 'fail',
    lastDiagnosis: 'TOFU 인증서 지문 미고정 (PIN 페어링 필요)',
    lastCommand: 'FreshHandover',
    lastTimestamp: '2026-12-24 22:15:00',
  },
  {
    id: 'node-4',
    name: 'KIOSK-LOBBY-01 (안내 키오스크)',
    ip: '192.168.1.110',
    group: '공용 PC',
    mac: 'A4:BB:6D:10:01:10',
    port: 9874,
    online: true,
    cpu: 9,
    ram: '3.1 / 16 GB',
    score: 94,
    selected: false,
    lastRun: '2시간 전',
    tlsEnabled: true,
    tlsThumbprint: '4D2E8F1A6B9C5540',
    isolationMode: 'DetachedWorker',
    safetyBlockCount: 2,
    lastStatus: 'ok',
    lastCommand: 'ZeroTraceReset',
    lastTimestamp: '2026-12-25 00:05:00',
  },
  {
    id: 'node-5',
    name: 'ROOM-B-07 (세미나실 PC)',
    ip: '192.168.1.120',
    group: '공용 PC',
    mac: 'A4:BB:6D:10:01:20',
    port: 9874,
    online: false,
    cpu: 0,
    ram: '조회 대기',
    score: 100,
    selected: false,
    lastRun: '오프라인 (WOL 대기)',
    tlsEnabled: true,
    tlsThumbprint: '5B7C9D1E2F3A4412',
    isolationMode: 'Unknown',
    safetyBlockCount: 0,
    lastStatus: 'idle',
  },
];

const HOSTNAME_RE =
  /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const IPV4_RE = /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function isValidIpv6(value: string): boolean {
  if (!value.includes(':') || /[^0-9a-fA-F:.]/.test(value)) return false;
  try {
    const parsed = new URL(`http://[${value}]/`);
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidIpOrHost(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (IPV4_RE.test(trimmed)) return true;
  if (isValidIpv6(trimmed)) return true;
  return HOSTNAME_RE.test(trimmed);
}

export interface ParsedHostPort {
  ok: boolean;
  host: string;
  port: number;
  error?: string;
}

export function parseHostPort(rawInput: string, defaultPort = 9874): ParsedHostPort {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, host: '', port: defaultPort, error: 'IP 주소 또는 호스트명을 입력하세요.' };
  }

  let host = '';
  let port = defaultPort;

  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx < 0) {
      return { ok: false, host: '', port: defaultPort, error: 'IPv6 대괄호 형식이 올바르지 않습니다. (예: [::1]:9874)' };
    }
    host = trimmed.slice(1, closeIdx).trim();
    const remainder = trimmed.slice(closeIdx + 1).trim();
    if (remainder) {
      if (!remainder.startsWith(':')) {
        return { ok: false, host: '', port: defaultPort, error: "포트 구분자는 ':' 이어야 합니다. (예: [::1]:9874)" };
      }
      const portText = remainder.slice(1).trim();
      if (!/^\d+$/.test(portText)) {
        return { ok: false, host: '', port: defaultPort, error: `유효하지 않은 포트 번호입니다: '${portText}' (1~65535)` };
      }
      const parsedPort = Number(portText);
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        return { ok: false, host: '', port: defaultPort, error: `유효하지 않은 포트 번호입니다: '${portText}' (1~65535)` };
      }
      port = parsedPort;
    }
  } else if (isValidIpv6(trimmed)) {
    host = trimmed;
  } else {
    const firstColon = trimmed.indexOf(':');
    const lastColon = trimmed.lastIndexOf(':');
    if (firstColon >= 0 && firstColon === lastColon) {
      host = trimmed.slice(0, firstColon).trim();
      const portText = trimmed.slice(firstColon + 1).trim();
      if (!/^\d+$/.test(portText)) {
        return { ok: false, host: '', port: defaultPort, error: `유효하지 않은 포트 번호입니다: '${portText}' (1~65535)` };
      }
      const parsedPort = Number(portText);
      if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
        return { ok: false, host: '', port: defaultPort, error: `유효하지 않은 포트 번호입니다: '${portText}' (1~65535)` };
      }
      port = parsedPort;
    } else {
      host = trimmed;
    }
  }

  if (!isValidIpOrHost(host)) {
    return { ok: false, host: '', port: defaultPort, error: `유효하지 않은 IP/호스트명 형식입니다: '${host}'` };
  }

  return { ok: true, host, port };
}

export function normalizeMacAddress(raw?: string): string {
  if (!raw) return '';
  const hex = raw.trim().replace(/[:\-.\s]/g, '');
  if (!/^[0-9a-fA-F]{12}$/.test(hex)) return '';
  const upper = hex.toUpperCase();
  return `${upper.slice(0, 2)}:${upper.slice(2, 4)}:${upper.slice(4, 6)}:${upper.slice(6, 8)}:${upper.slice(8, 10)}:${upper.slice(10, 12)}`;
}

function stripFormulaPrefix(val: string): string {
  if (val.length >= 2 && val[0] === "'" && /^[=+\-@\t\r]/.test(val[1])) {
    return val.slice(1);
  }
  return val;
}

export function escapeCsvCell(val: unknown): string {
  let s = String(val ?? '');
  if (s.length > 0 && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  s = s.replace(/"/g, '""');
  return /[",\r\n]/.test(s) ? `"${s}"` : s;
}

function buildNodeKey(ip: string, port?: number): string {
  return `${ip.trim().toLowerCase()}:${port && port >= 1 && port <= 65535 ? port : 9874}`;
}

export function loadFleetNodesFromStorage(): FleetNodeRecord[] {
  try {
    const raw = localStorage.getItem(FLEET_STORAGE_KEY);
    if (raw === null) return DEFAULT_FLEET_NODES.map((n) => ({ ...n }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_FLEET_NODES.map((n) => ({ ...n }));
    }
    if (parsed.length === 0) {
      return [];
    }
    const valid: FleetNodeRecord[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const ip = String(item.ip ?? item.IpAddress ?? '').trim();
      if (!isValidIpOrHost(ip)) continue;
      const portNum = Number(item.port ?? item.TlsPort ?? 9874);
      const port = Number.isFinite(portNum) && portNum >= 1 && portNum <= 65535 ? Math.floor(portNum) : 9874;
      const key = buildNodeKey(ip, port);
      if (seen.has(key)) continue;
      seen.add(key);
      valid.push({
        id: String(item.id || `node-${key}`),
        name: String(item.name || item.Name || `Node-${ip}`).slice(0, 80),
        ip,
        group: String(item.group || item.GroupName || 'Default').slice(0, 40),
        mac: normalizeMacAddress(item.mac || item.MacAddress),
        port,
        online: Boolean(item.online),
        cpu: Number.isFinite(Number(item.cpu)) ? Number(item.cpu) : 0,
        ram: String(item.ram || '조회 대기'),
        score: Number.isFinite(Number(item.score)) ? Number(item.score) : 100,
        selected: Boolean(item.selected),
        lastRun: String(item.lastRun || item.LastSeen || '저장된 노드'),
        tlsEnabled: item.tlsEnabled !== undefined ? Boolean(item.tlsEnabled) : item.TlsEnabled !== false,
        tlsThumbprint: String(item.tlsThumbprint ?? item.TlsThumbprint ?? '').slice(0, 128),
        isolationMode: item.isolationMode || 'Unknown',
        safetyBlockCount: Number.isFinite(Number(item.safetyBlockCount)) ? Number(item.safetyBlockCount) : 0,
        lastStatus: item.lastStatus || 'idle',
        lastDiagnosis: item.lastDiagnosis ? String(item.lastDiagnosis) : undefined,
        lastCommand: item.lastCommand ? String(item.lastCommand) : undefined,
        lastTimestamp: item.lastTimestamp ? String(item.lastTimestamp) : undefined,
      });
    }
    return valid;
  } catch {
    return DEFAULT_FLEET_NODES.map((n) => ({ ...n }));
  }
}

export function saveFleetNodesToStorage(nodes: FleetNodeRecord[]): void {
  try {
    // 민감 정보(클러스터 키, PIN, 토큰)는 제외하고 비민감 인벤토리 메타데이터만 영속화
    const safeNodes = nodes.map((n) => ({
      id: n.id,
      name: n.name,
      ip: n.ip,
      group: n.group,
      mac: normalizeMacAddress(n.mac),
      port: n.port || 9874,
      online: n.online,
      cpu: n.cpu,
      ram: n.ram,
      score: n.score,
      selected: n.selected,
      lastRun: n.lastRun,
      tlsEnabled: n.tlsEnabled !== false,
      tlsThumbprint: (n.tlsThumbprint || '').slice(0, 128),
      isolationMode: n.isolationMode || 'Unknown',
      safetyBlockCount: n.safetyBlockCount || 0,
      lastStatus: n.lastStatus || 'idle',
      lastDiagnosis: n.lastDiagnosis,
      lastCommand: n.lastCommand,
      lastTimestamp: n.lastTimestamp,
    }));
    localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(safeNodes));
  } catch {
    // ignore storage quota failures
  }
}

export function getDistinctFleetGroups(nodes: FleetNodeRecord[]): string[] {
  const set = new Set<string>();
  for (const n of nodes) {
    const g = (n.group || 'Default').trim();
    if (g) set.add(g);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ko'));
}

export function filterFleetNodes(
  nodes: FleetNodeRecord[],
  searchText: string,
  groupFilter: string,
  statusFilter: FleetStatusFilter
): FleetNodeRecord[] {
  const q = searchText.trim().toLowerCase();
  return nodes.filter((n) => {
    if (groupFilter && groupFilter !== 'all' && (n.group || 'Default').toLowerCase() !== groupFilter.toLowerCase()) {
      return false;
    }
    if (statusFilter === 'online' && !n.online) return false;
    if (statusFilter === 'offline' && n.online) return false;
    if (statusFilter === 'failed' && n.lastStatus !== 'fail') return false;
    if (statusFilter === 'blocked' && (n.safetyBlockCount || 0) <= 0) return false;

    if (q) {
      const hay = `${n.name} ${n.ip} ${n.group} ${n.mac || ''} ${n.lastDiagnosis || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function exportFleetNodesToJson(nodes: FleetNodeRecord[]): string {
  const records = nodes.map((n) => ({
    Name: n.name,
    IpAddress: n.ip,
    Port: n.port || 9874,
    TlsPort: n.port || 9874,
    GroupName: n.group || 'Default',
    MacAddress: normalizeMacAddress(n.mac),
    TlsEnabled: n.tlsEnabled !== false,
    TlsThumbprint: (n.tlsThumbprint || '').slice(0, 128),
    LastSeen: n.lastRun || '',
  }));
  return JSON.stringify(records, null, 2);
}

export function exportFleetNodesToCsv(nodes: FleetNodeRecord[]): string {
  const header = 'Name,IpAddress,Port,TlsPort,GroupName,MacAddress,TlsEnabled,TlsThumbprint,LastSeen';
  const rows = nodes.map((n) =>
    [
      escapeCsvCell(n.name),
      escapeCsvCell(n.ip),
      n.port || 9874,
      n.port || 9874,
      escapeCsvCell(n.group || 'Default'),
      escapeCsvCell(normalizeMacAddress(n.mac)),
      n.tlsEnabled !== false ? 'true' : 'false',
      escapeCsvCell((n.tlsThumbprint || '').slice(0, 128)),
      escapeCsvCell(n.lastRun || ''),
    ].join(',')
  );
  return `\uFEFF${header}\n${rows.join('\n')}`;
}

function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < content.length && content[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (i + 1 < content.length && content[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export interface ParsedFleetImportItem {
  name: string;
  ip: string;
  port: number;
  group: string;
  mac: string;
  tlsEnabled: boolean;
  tlsThumbprint: string;
  lastRun: string;
}

export interface FleetImportParseResult {
  items: ParsedFleetImportItem[];
  skipped: number;
  error?: string;
}

export function parseImportedFleetNodes(fileName: string, rawContent: string): FleetImportParseResult {
  if (rawContent.length > 5 * 1024 * 1024) {
    return { items: [], skipped: 0, error: '파일 크기가 5MB 제한을 초과했습니다.' };
  }
  const clean = rawContent.replace(/^\uFEFF/, '');
  const lower = fileName.toLowerCase();
  const isJson = lower.endsWith('.json') || clean.trimStart().startsWith('[');

  const readStr = (val: unknown): string => (val === null || val === undefined ? '' : String(val));

  const normalize = (obj: Record<string, unknown>): ParsedFleetImportItem | null => {
    const ip = stripFormulaPrefix(readStr(obj.IpAddress ?? obj.ip ?? obj.host)).trim();
    if (!isValidIpOrHost(ip)) return null;
    const rawPortVal = obj.TlsPort ?? obj.tlsPort ?? obj.Port ?? obj.port;
    const rawPortStr = readStr(rawPortVal).trim();
    const rawPort = rawPortStr ? Number(rawPortStr) : 9874;
    const port = Number.isFinite(rawPort) && rawPort >= 1 && rawPort <= 65535 ? Math.floor(rawPort) : 9874;
    const group = stripFormulaPrefix(readStr(obj.GroupName ?? obj.group)).trim() || 'Default';
    const name = stripFormulaPrefix(readStr(obj.Name ?? obj.name)).trim() || `Node-${ip}`;
    const mac = normalizeMacAddress(stripFormulaPrefix(readStr(obj.MacAddress ?? obj.mac)));
    const tlsRaw = obj.TlsEnabled ?? obj.tlsEnabled;
    const tlsEnabled =
      tlsRaw === undefined || tlsRaw === null || tlsRaw === ''
        ? true
        : typeof tlsRaw === 'boolean'
          ? tlsRaw
          : ['true', '1', 'yes'].includes(readStr(tlsRaw).toLowerCase());
    const tlsThumbprint = stripFormulaPrefix(readStr(obj.TlsThumbprint ?? obj.tlsThumbprint)).trim().slice(0, 128);
    const lastRun = stripFormulaPrefix(readStr(obj.LastSeen ?? obj.lastRun)).trim() || '가져온 노드';
    return { name: name.slice(0, 80), ip, port, group: group.slice(0, 40), mac, tlsEnabled, tlsThumbprint, lastRun };
  };

  const items: ParsedFleetImportItem[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  if (isJson) {
    try {
      const parsed = JSON.parse(clean);
      if (!Array.isArray(parsed)) {
        return { items: [], skipped: 0, error: 'JSON 최상위가 배열([]) 형식이어야 합니다.' };
      }
      for (const entry of parsed) {
        if (!entry || typeof entry !== 'object') {
          skipped++;
          continue;
        }
        const norm = normalize(entry as Record<string, unknown>);
        if (!norm) {
          skipped++;
          continue;
        }
        const key = buildNodeKey(norm.ip, norm.port);
        if (seen.has(key)) {
          skipped++;
          continue;
        }
        seen.add(key);
        items.push(norm);
      }
      return { items, skipped };
    } catch {
      return { items: [], skipped: 0, error: 'JSON 파일 구문 분석에 실패했습니다.' };
    }
  }

  const rows = parseCsvRows(clean);
  if (rows.length === 0) return { items: [], skipped: 0, error: 'CSV 파일이 비어 있습니다.' };

  const header = rows[0].map((c) => stripFormulaPrefix(c).trim().toLowerCase());
  const findCol = (...names: string[]) => header.findIndex((h) => names.includes(h));

  let idxName = findCol('name', 'hostname', 'pc', '노드명', '이름');
  let idxIp = findCol('ipaddress', 'ip', 'host', 'address', 'ip주소');
  let idxPort = findCol('tlsport', 'port', 'httpsport', 'httpport');
  let idxGroup = findCol('groupname', 'group', '그룹');
  let idxMac = findCol('macaddress', 'mac', 'mac주소');
  let idxTls = findCol('tlsenabled', 'tls');
  let idxThumb = findCol('tlsthumbprint', 'thumbprint');
  let idxSeen = findCol('lastseen', 'lastrun');
  let startRow = 1;

  if (idxIp < 0) {
    if (rows[0].length === 1 && isValidIpOrHost(stripFormulaPrefix(rows[0][0]))) {
      idxIp = 0;
      startRow = 0;
    } else if (rows[0].length >= 2 && isValidIpOrHost(stripFormulaPrefix(rows[0][1]))) {
      idxName = 0;
      idxIp = 1;
      idxGroup = rows[0].length > 2 ? 2 : -1;
      idxMac = rows[0].length > 3 ? 3 : -1;
      startRow = 0;
    } else {
      return { items: [], skipped: 0, error: 'CSV에서 IpAddress(또는 ip/host) 컬럼을 찾을 수 없습니다.' };
    }
  }

  for (let i = startRow; i < rows.length; i++) {
    const r = rows[i];
    if (r.every((c) => !c.trim())) continue;
    const get = (idx: number) => (idx >= 0 && idx < r.length ? r[idx] : '');
    const norm = normalize({
      Name: get(idxName),
      IpAddress: get(idxIp),
      TlsPort: get(idxPort),
      GroupName: get(idxGroup),
      MacAddress: get(idxMac),
      TlsEnabled: get(idxTls),
      TlsThumbprint: get(idxThumb),
      LastSeen: get(idxSeen),
    });
    if (!norm) {
      skipped++;
      continue;
    }
    const key = buildNodeKey(norm.ip, norm.port);
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);
    items.push(norm);
  }

  return { items, skipped };
}

export function mergeImportedFleetNodes(
  current: FleetNodeRecord[],
  imported: ParsedFleetImportItem[]
): { nextNodes: FleetNodeRecord[]; added: number; updated: number } {
  const nextNodes = current.map((n) => ({ ...n }));
  let added = 0;
  let updated = 0;

  for (const item of imported) {
    const key = buildNodeKey(item.ip, item.port);
    const existing = nextNodes.find((n) => buildNodeKey(n.ip, n.port) === key);
    if (existing) {
      existing.name = item.name || existing.name;
      existing.group = item.group || existing.group;
      if (item.mac) existing.mac = item.mac;
      existing.tlsEnabled = item.tlsEnabled;
      if (item.tlsThumbprint && !existing.tlsThumbprint) existing.tlsThumbprint = item.tlsThumbprint;
      updated++;
    } else {
      nextNodes.push({
        id: `node-${key}-${Date.now().toString(36).slice(-4)}`,
        name: item.name,
        ip: item.ip,
        port: item.port,
        group: item.group,
        mac: item.mac,
        online: false,
        cpu: 0,
        ram: '조회 대기',
        score: 100,
        selected: false,
        lastRun: item.lastRun || '가져온 노드',
        tlsEnabled: item.tlsEnabled,
        tlsThumbprint: item.tlsThumbprint,
        isolationMode: 'Unknown',
        safetyBlockCount: 0,
        lastStatus: 'idle',
      });
      added++;
    }
  }

  return { nextNodes, added, updated };
}
