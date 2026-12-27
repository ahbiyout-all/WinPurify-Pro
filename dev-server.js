const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec, execSync } = require('child_process');
const { promisify } = require('util');
const execPromise = promisify(exec);
const os = require('os');
const esbuild = require('esbuild');

// PORT must strictly be 3000 for the platform's nginx reverse proxy.
// Do NOT read or override process.env.PORT.
const PORT = 3000;

// Ensure dist-web assets exist on startup
function compileWebAssets() {
  const distDir = path.resolve('./dist-web');
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  const indexJsPath = path.resolve('./dist-web/index.js');
  const indexCssPath = path.resolve('./dist-web/index.css');

  if (fs.existsSync(indexJsPath) && fs.existsSync(indexCssPath)) {
    console.log('[Dev-Server] Pre-compiled web bundle assets found in dist-web.');
    return;
  }

  console.log('[Dev-Server] Compiling web bundle assets for initial launch...');

  try {
    esbuild.buildSync({
      entryPoints: ['index.tsx'],
      bundle: true,
      minify: false,
      sourcemap: 'inline',
      outfile: 'dist-web/index.js',
      platform: 'browser',
      target: ['chrome100'],
      define: {
        'process.env.NODE_ENV': '"development"'
      }
    });
    console.log('[Dev-Server] JS compilation finished successfully.');
  } catch (e) {
    console.error('[Dev-Server] JS compilation failed:', e.message);
  }

  try {
    execSync('npx @tailwindcss/cli -i input.css -o dist-web/index.css', { stdio: 'inherit' });
    console.log('[Dev-Server] Tailwind CSS compilation finished successfully.');
  } catch (e) {
    console.error('[Dev-Server] Tailwind CSS compilation failed:', e.message);
  }
}

// Compile assets once at dev server start
try {
  compileWebAssets();
} catch (err) {
  console.warn('[Dev-Server] Initial assets compilation failed:', err.message);
}

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.tsx': 'application/javascript',
  '.ts': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Simulated task size state (in bytes) dynamically derived from the curated modules in modules.manifest.json
const CURATED_MODULES = (() => {
  try {
    const raw = fs.readFileSync(path.resolve('./modules.manifest.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.modules) ? parsed.modules : [];
  } catch (e) {
    console.warn('[Dev-Server] Failed to load modules.manifest.json:', e.message);
    return [];
  }
})();

const CATEGORY_BASE_SIZE_MB = {
  Privacy: 48,
  Browser: 310,
  Security: 95,
  Registry: 24,
  Update: 420,
  System: 185,
  Storage: 640,
  Special: 150
};

const TASK_SIMULATED_SIZES = {};
for (const mod of CURATED_MODULES) {
  const baseMb = CATEGORY_BASE_SIZE_MB[mod.category] || 80;
  const weight = ((Number(mod.seq) || 1) % 7) + 1;
  TASK_SIMULATED_SIZES[mod.id] = Math.round((baseMb * 0.4 + weight * 38) * 1024 * 1024);
}

// Calculate initial total
let initialSimulatedSize = Object.values(TASK_SIMULATED_SIZES).reduce((a, b) => a + b, 0);

function findTaskIdFromCommand(command) {
  const cmd = String(command || '');
  const cmdLower = cmd.toLowerCase();

  for (const mod of CURATED_MODULES) {
    if (mod.id && cmdLower.includes(mod.id.toLowerCase())) return mod.id;
    const candidates = [mod.fastCliCommand, mod.powerShellCommand, mod.scanTargetFolder].filter(Boolean);
    for (const c of candidates) {
      const normalized = String(c).toLowerCase();
      if (normalized && cmdLower === normalized) return mod.id;
    }
  }

  for (const mod of CURATED_MODULES) {
    const folder = String(mod.scanTargetFolder || '').replace(/^C:\\/i, '').toLowerCase();
    if (folder && folder.length > 6 && cmdLower.includes(folder)) {
      return mod.id;
    }
  }

  if (cmdLower.includes('windows\\temp')) return 'stg-windows-temp';
  if (cmdLower.includes('$env:temp') || cmdLower.includes('%temp%')) return 'stg-user-temp-data';
  if (cmdLower.includes('clear-recyclebin') || cmdLower.includes('$recycle.bin')) return 'stg-recycle-bin-all';
  if (cmdLower.includes('softwaredistribution')) return 'upd-cache-clean';
  if (cmdLower.includes('brave')) return 'spc-brave-factory-reset';
  if (cmdLower.includes('whale')) return 'spc-whale-factory-reset';
  if (cmdLower.includes('chrome')) return 'brw-chrome-cache';
  if (cmdLower.includes('msedge')) return 'brw-edge-cache';
  if (cmdLower.includes('firefox')) return 'spc-firefox-factory-reset';

  return null;
}

function purgeSimulatedTask(taskId) {
  if (taskId && TASK_SIMULATED_SIZES[taskId] !== undefined) {
    TASK_SIMULATED_SIZES[taskId] = 0;
  }
}

const MAX_BODY_BYTES = 1024 * 1024; // 1MB cap

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let received = 0;
    let aborted = false;
    req.on('data', chunk => {
      if (aborted) return;
      received += chunk.length;
      if (received > MAX_BODY_BYTES) {
        aborted = true;
        reject(new Error('Payload too large'));
        return;
      }
      body += chunk.toString();
    });
    req.on('end', () => { if (!aborted) resolve(body); });
    req.on('error', err => { if (!aborted) reject(err); });
  });
}

function isAllowedOrigin(origin, reqHost) {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
    if (reqHost && parsed.host === reqHost) return true;
  } catch {}
  return false;
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const reqHost = req.headers.host;
  if (isAllowedOrigin(origin, reqHost)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const reqPathOnly = (req.url || '/').split('?')[0];
  if (reqPathOnly.startsWith('/api/') && req.headers['sec-fetch-site'] === 'cross-site') {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: false, error: 'Cross-site API requests are blocked' }));
    return;
  }

  // --- API ROUTE HANDLERS ---

  // 1) Diagnostic check for .NET 10.0 SDK
  if (req.url === '/api/dotnet-status') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    let hasNet10 = false;
    let dotnetPath = '';
    let sdks = '';
    let activePath = process.env.PATH || '';

    try {
      const pathResult = await execPromise(process.platform === 'win32' ? 'where dotnet' : 'which dotnet', { timeout: 5000 });
      dotnetPath = pathResult.stdout.trim();
    } catch (e) {
      dotnetPath = 'NOT_FOUND_IN_PATH';
    }

    try {
      const listResult = await execPromise('dotnet --list-sdks', { timeout: 5000 });
      sdks = listResult.stdout.trim();
      if (/10\./.test(sdks)) {
        hasNet10 = true;
      }
    } catch (e) {
      sdks = 'DOTNET_EXEC_ERROR_OR_NOT_INSTALLED';
    }

    res.end(JSON.stringify({
      success: true,
      hasNet10,
      dotnetPath,
      sdks,
      activePath,
      platform: process.platform
    }));
    return;
  }

  // 2) Run system command fallback
  if (req.url === '/api/run-system-command' && req.method === 'POST') {
    try {
      const bodyText = await readBody(req);
      const { command } = JSON.parse(bodyText);
      const cmdStr = typeof command === 'object' && command !== null ? command.command : String(command);
      
      console.log('[Dev-Server API] Simulating runCommand:', cmdStr);
      
      const taskId = findTaskIdFromCommand(cmdStr);
      if (taskId) {
        console.log(`[Dev-Server API] Matched taskId: ${taskId}. Purging simulated task size...`);
        purgeSimulatedTask(taskId);
      }

      let output = "Command execution simulated successfully on server sandbox.";
      if (cmdStr.includes('tasklist')) {
        output = ""; // return empty to denote no browser process running
      } else if (cmdStr.includes('$dotnetInstalled') || cmdStr.includes('dotnet')) {
        let hasNet10 = false;
        let dotnetPath = 'NOT_FOUND_IN_PATH';
        let sdksArr = [];
        try {
          const pathResult = await execPromise(process.platform === 'win32' ? 'where dotnet' : 'which dotnet', { timeout: 5000 });
          dotnetPath = pathResult.stdout.trim();
        } catch (e) {}
        try {
          const listResult = await execPromise('dotnet --list-sdks', { timeout: 5000 });
          const sdksText = listResult.stdout.trim();
          sdksArr = sdksText ? sdksText.split('\n') : [];
          if (/10\./.test(sdksText)) hasNet10 = true;
        } catch (e) {}
        output = JSON.stringify({
          installed: dotnetPath !== 'NOT_FOUND_IN_PATH',
          sdks: sdksArr,
          path: process.env.PATH || ''
        });
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, output, error: null }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, output: null, error: err.message }));
    }
    return;
  }

  // 3) Scan Folders Sizes Native
  if (req.url === '/api/scan-folders-sizes-native' && req.method === 'POST') {
    try {
      const bodyText = await readBody(req);
      const { taskIds } = JSON.parse(bodyText);
      const resultObj = {};
      if (Array.isArray(taskIds)) {
        for (const id of taskIds) {
          resultObj[id] = TASK_SIMULATED_SIZES[id] || 0;
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(resultObj));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 4) Get Disk Free Space
  if (req.url === '/api/get-disk-free-space') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    const baselineFreeSpace = 1024 * 1024 * 1024 * 150; // 150 GB baseline
    const currentSimulatedSize = Object.values(TASK_SIMULATED_SIZES).reduce((a, b) => a + b, 0);
    const delta = Math.max(0, initialSimulatedSize - currentSimulatedSize);
    res.end(JSON.stringify({ freeSpace: baselineFreeSpace + delta }));
    return;
  }

  // 5) Check Admin
  if (req.url === '/api/check-admin') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ isAdmin: true }));
    return;
  }

  // 6) Get Process Metrics & System Memory
  if (req.url === '/api/get-system-memory') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    const total = os.totalmem();
    const free = os.freemem();
    const used = total - free;
    const totalMB = Math.round(total / (1024 * 1024));
    const usedMB = Math.round(used / (1024 * 1024));
    const usagePercent = Math.round((used / total) * 100);
    res.end(JSON.stringify({ totalMB, usedMB, freeMB: Math.round(free / (1024 * 1024)), usagePercent }));
    return;
  }

  if (req.url === '/api/get-process-metrics') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    const total = os.totalmem();
    const free = os.freemem();
    const usedMB = Math.round((total - free) / 1024 / 1024);
    const cpu = Math.min(100, Math.max(1, Math.round(os.loadavg()[0] * 10) || 4));
    res.end(JSON.stringify({ cpu, memory: usedMB }));
    return;
  }

  // 7) Save and Open Log
  if (req.url === '/api/save-and-open-log' && req.method === 'POST') {
    try {
      const bodyText = await readBody(req);
      const { content } = JSON.parse(bodyText);
      if (typeof content !== 'string') {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: false, error: 'Invalid log content' }));
        return;
      }
      const logDir = path.resolve('./WinPurify_Logs');
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T');
      const fileName = `WinPurify_Log_${timestamp[0]}_${timestamp[1].slice(0, 8)}.txt`;
      const filePath = path.join(logDir, fileName);
      fs.writeFileSync(filePath, content, 'utf8');
      
      console.log(`[Dev-Server] Saved log file: ${filePath}`);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: true, path: filePath, fileName }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  // 8) Open Log Folder (Stub)
  if (req.url === '/api/open-log-folder' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true }));
    return;
  }

  // 9) Force Kill Command (Stub)
  if (req.url === '/api/force-kill-command' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ success: true }));
    return;
  }

  // Serve static web assets safely
  let decodedPath = '/';
  try {
    decodedPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }
  if (decodedPath.includes('\0')) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }

  const rootDir = path.resolve('.');
  const relRequest = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const segments = relRequest.split(/[\\/]+/).filter(Boolean);

  // Block hidden/dotfiles (.git, .env, .aistudio), logs, and sensitive source/config files
  const blockedTopDirs = new Set(['winpurify_logs', 'services', 'models', 'viewmodels', 'converters', 'nativeengine', 'node_modules', 'scripts']);
  const blockedExactFiles = new Set(['package.json', 'package-lock.json', 'bun.lock', 'dev-server.js', 'sync-version.js', 'build.js', 'validate-xaml.js']);
  const allowedExtensions = new Set(['.html', '.css', '.js', '.png', '.jpg', '.gif', '.svg', '.ico', '.json', '.md']);

  if (
    segments.some(seg => seg.startsWith('.')) ||
    (segments.length > 0 && blockedTopDirs.has(segments[0].toLowerCase())) ||
    blockedExactFiles.has(relRequest.toLowerCase())
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }

  const filePath = path.resolve(rootDir, relRequest);
  if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  if (!allowedExtensions.has(ext)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Access Denied');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`WinPurify Pro Dev Diagnostics Server listening on http://0.0.0.0:${PORT}`);
});
