/**
 * WinPurify Pro - Shared Electron Cluster Security, Discovery & Telemetry IPC Module
 * Version: v4.74.0
 *
 * Shared by both electron-main.js (Unified Desktop App) and electron-remote-center.js (Standalone Commander).
 */

const path = require('path');
const dgram = require('dgram');
const http = require('http');
const https = require('https');
const net = require('net');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const { execFile, execFileSync, spawn } = require('child_process');

function createVaultAndIpcHelpers({ app, shell, safeStorage, dialog }) {
  function getElectronDialog() {
    if (dialog) return dialog;
    try {
      return require('electron').dialog || null;
    } catch {
      return null;
    }
  }

  function getHandoverExclusionsPath() {
    return path.join(app.getPath('userData'), 'handover-exclusions.json');
  }

  function loadHandoverExclusions() {
    try {
      const f = getHandoverExclusionsPath();
      if (!fs.existsSync(f)) return [];
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHandoverExclusions(rules) {
    const clean = (Array.isArray(rules) ? rules : [])
      .filter(r => r && typeof r.value === 'string' && r.value.trim().length > 0)
      .slice(0, 200)
      .map(r => ({
        id: String(r.id || crypto.randomBytes(8).toString('hex')),
        ruleType: r.ruleType === 'ArtifactId' ? 'ArtifactId' : 'PathPrefix',
        value: r.ruleType === 'ArtifactId' ? r.value.trim() : path.resolve(r.value.trim()),
        label: String(r.label || r.value).trim(),
        createdAt: String(r.createdAt || new Date().toISOString())
      }));
    const dir = path.dirname(getHandoverExclusionsPath());
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(getHandoverExclusionsPath(), JSON.stringify(clean, null, 2), { encoding: 'utf8', mode: 0o600 });
    return clean;
  }
  function getVaultDir() {
    const dir = path.join(app.getPath('userData'), 'security-vault');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    return dir;
  }

  function generateRandomClusterKey() {
    return `WPP-STD-${crypto.randomBytes(24).toString('hex').toUpperCase()}`;
  }

  function savePersistedClusterKey(key) {
    if (!key || typeof key !== 'string' || key.trim().length < 8) {
      throw new Error('Cluster key must be at least 8 characters.');
    }
    const cleanKey = key.trim();
    const keyFile = path.join(getVaultDir(), 'cluster-key.json');
    let payload;
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(cleanKey);
      payload = {
        encrypted: true,
        cipherBase64: encrypted.toString('base64'),
        updatedAt: new Date().toISOString()
      };
    } else {
      payload = {
        encrypted: false,
        key: cleanKey,
        updatedAt: new Date().toISOString()
      };
    }
    fs.writeFileSync(keyFile, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    return cleanKey;
  }

  function readPersistedClusterKey() {
    const keyFile = path.join(getVaultDir(), 'cluster-key.json');
    try {
      if (fs.existsSync(keyFile)) {
        const raw = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
        if (raw.encrypted && raw.cipherBase64 && safeStorage && safeStorage.isEncryptionAvailable()) {
          const plain = safeStorage.decryptString(Buffer.from(raw.cipherBase64, 'base64'));
          if (plain && plain.length >= 16) return plain;
        } else if (raw.key && typeof raw.key === 'string' && raw.key.length >= 16) {
          return raw.key;
        }
      }
    } catch (err) {
      console.warn('[SecurityVault] Cluster key read warning:', err.message);
    }

    const newKey = generateRandomClusterKey();
    savePersistedClusterKey(newKey);
    return newKey;
  }

  function getTrustedNodesPath() {
    return path.join(getVaultDir(), 'trusted-nodes.json');
  }

  function loadTrustedNodes() {
    const file = getTrustedNodesPath();
    try {
      if (fs.existsSync(file)) {
        return JSON.parse(fs.readFileSync(file, 'utf8')) || {};
      }
    } catch {}
    return {};
  }

  function saveTrustedNodes(map) {
    fs.writeFileSync(getTrustedNodesPath(), JSON.stringify(map, null, 2), { encoding: 'utf8', mode: 0o600 });
  }

  function verifyOrPinTofuThumbprint(ip, thumbprint) {
    if (!thumbprint) return { trusted: false, reason: 'missing_peer_certificate' };
    const cleanThumb = thumbprint.replace(/:/g, '').toUpperCase();
    const trustedMap = loadTrustedNodes();
    const existing = trustedMap[ip];

    if (existing && existing.thumbprint) {
      if (existing.thumbprint.toUpperCase() === cleanThumb) {
        return { trusted: true, status: 'verified', thumbprint: cleanThumb };
      }
      return {
        trusted: false,
        status: 'mismatch',
        expectedThumbprint: existing.thumbprint,
        actualThumbprint: cleanThumb,
        reason: 'tofu_pin_mismatch'
      };
    }

    trustedMap[ip] = {
      thumbprint: cleanThumb,
      trustedAt: new Date().toISOString()
    };
    saveTrustedNodes(trustedMap);
    return { trusted: true, status: 'newly_pinned', thumbprint: cleanThumb };
  }

  function computeBroadcast(ip, mask) {
    const ipParts = ip.split('.').map(Number);
    const maskParts = mask.split('.').map(Number);
    if (ipParts.length !== 4 || maskParts.length !== 4) return '255.255.255.255';
    return ipParts.map((oct, i) => (oct | (~maskParts[i] & 255))).join('.');
  }

  function getLocalIpInfos() {
    const interfaces = os.networkInterfaces();
    const infos = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
          infos.push({
            address: iface.address,
            netmask: iface.netmask || '255.255.255.0',
            broadcast: computeBroadcast(iface.address, iface.netmask || '255.255.255.0')
          });
        }
      }
    }
    return infos;
  }

  function computeHmacSha256(data, key) {
    return crypto.createHmac('sha256', key).update(data).digest('hex').toUpperCase();
  }

  function buildSignedGetHeaders(reqPath, key) {
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = crypto.randomBytes(16).toString('hex');
    const signature = computeHmacSha256(`GET:${reqPath}:${timestamp}:${nonce}`, key);
    return {
      'X-WinPurify-Signature': signature,
      'X-WinPurify-Timestamp': timestamp.toString(),
      'X-WinPurify-Nonce': nonce
    };
  }

  function probeTcpPort(ip, port, timeoutMs = 160) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let done = false;
      const finish = (open) => {
        if (done) return;
        done = true;
        try { socket.destroy(); } catch {}
        resolve(open);
      };
      socket.setTimeout(timeoutMs);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
      socket.connect(port, ip);
    });
  }

  function sendNodeRequest({ ip, port = 9870, tlsPort = 9874, reqPath, method = 'GET', headers = {}, body = null, timeoutMs = 4000, allowHttpFallback = true }) {
    const attemptHttps = () => new Promise((resolve, reject) => {
      let tofuCheck = null;
      const req = https.request({
        hostname: ip,
        port: tlsPort || 9874,
        path: reqPath,
        method,
        headers,
        timeout: timeoutMs,
        rejectUnauthorized: false, // Explicit TOFU fingerprint verification handled below
        agent: false
      }, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data,
            protocol: 'HTTPS-TLS',
            tofuCheck
          });
        });
      });

      req.on('socket', (socket) => {
        socket.on('secureConnect', () => {
          try {
            const cert = socket.getPeerCertificate(true);
            const fp = cert && cert.fingerprint256 ? cert.fingerprint256 : '';
            tofuCheck = verifyOrPinTofuThumbprint(ip, fp);
            if (!tofuCheck.trusted) {
              req.destroy(new Error(`TOFU 인증서 지문 불일치 (${tofuCheck.reason})`));
            }
          } catch (err) {
            req.destroy(err);
          }
        });
      });

      req.on('error', (err) => reject(err));
      req.on('timeout', () => { req.destroy(new Error('timeout')); });

      if (body) req.write(body);
      req.end();
    });

    const attemptHttp = () => new Promise((resolve, reject) => {
      const req = http.request({
        hostname: ip,
        port: port || 9870,
        path: reqPath,
        method,
        headers,
        timeout: timeoutMs
      }, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data,
            protocol: 'HTTP-Legacy',
            tofuCheck: null
          });
        });
      });
      req.on('error', (err) => reject(err));
      req.on('timeout', () => { req.destroy(new Error('timeout')); });
      if (body) req.write(body);
      req.end();
    });

    return attemptHttps().catch((tlsErr) => {
      if (tlsErr.message && tlsErr.message.includes('TOFU')) {
        throw tlsErr; // Never fall back to plaintext HTTP if peer cert failed TOFU verification
      }
      if (!allowHttpFallback) {
        throw tlsErr;
      }
      return attemptHttp();
    });
  }

  function registerClusterIpcHandlers(ipcMain) {
    ipcMain.handle('get-cluster-key', () => {
      return {
        success: true,
        clusterKey: readPersistedClusterKey(),
        encryptedVault: Boolean(safeStorage && safeStorage.isEncryptionAvailable())
      };
    });

    ipcMain.handle('save-cluster-key', (_, newKey) => {
      try {
        const saved = savePersistedClusterKey(newKey);
        return { success: true, clusterKey: saved };
      } catch (err) {
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('regenerate-cluster-key', () => {
      const generated = generateRandomClusterKey();
      savePersistedClusterKey(generated);
      return { success: true, clusterKey: generated };
    });

    ipcMain.handle('reset-node-trust', (_, arg) => {
      const ip = typeof arg === 'string' ? arg : arg?.ip;
      if (!ip) return { success: false, error: 'Missing IP' };
      const map = loadTrustedNodes();
      delete map[ip];
      saveTrustedNodes(map);
      return { success: true };
    });

    ipcMain.handle('open-log-folder', () => {
      const logDir = path.join(os.homedir(), 'AppData', 'Roaming', 'WinPurifyPro', 'Logs');
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      shell.openPath(logDir);
      return { success: true, path: logDir };
    });

    ipcMain.handle('save-logs', async (_, { content, filename } = {}) => {
      try {
        const desktopDir = path.join(os.homedir(), 'Desktop');
        const safeName = path.basename(filename || `WinPurify_Commander_${Date.now()}.txt`) || `WinPurify_Commander_${Date.now()}.txt`;
        const targetFile = path.join(desktopDir, safeName);
        fs.writeFileSync(targetFile, typeof content === 'string' ? content : String(content || ''), 'utf8');
        return { success: true, path: targetFile };
      } catch (err) {
        return { success: false, error: err.message };
      }
    });

    ipcMain.handle('discover-nodes', async (_, timeoutMs = 2500) => {
      const discoveredNodes = [];
      const localInfos = getLocalIpInfos();
      const localIps = localInfos.map(i => i.address);

      const upsertNode = (node) => {
        const idx = discoveredNodes.findIndex(n => n.ipAddress === node.ipAddress);
        if (idx === -1) {
          discoveredNodes.push(node);
        } else {
          discoveredNodes[idx] = { ...discoveredNodes[idx], ...node };
        }
      };

      const udpPromise = new Promise((resolve) => {
        const client = dgram.createSocket('udp4');

        client.on('error', (err) => {
          console.warn('[UDP Discovery Error]', err.message);
          try { client.close(); } catch {}
          resolve();
        });

        client.on('message', (msg, rinfo) => {
          const message = msg.toString('utf8');
          if (message.startsWith('WINPURIFY_DISCOVER_PONG')) {
            const parts = message.split('|');
            const nodeName = parts[1] || rinfo.address;
            const port = parseInt(parts[2], 10) || 9870;
            const osVer = parts[3] || 'Windows 11 x64';
            const parsedCount = parseInt(parts[4], 10);
            const modulesCount = Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : 144;
            const reportedIp = parts[5] || rinfo.address;
            const tlsPort = parseInt(parts[6], 10) || 9874;
            const tlsThumbprint = (parts[7] || '').trim();

            let finalIp = reportedIp;
            if (!finalIp || finalIp === '127.0.0.1') {
              finalIp = rinfo.address;
            }

            upsertNode({
              name: nodeName,
              ipAddress: finalIp,
              port,
              tlsPort,
              tlsSupported: tlsPort > 0,
              tlsThumbprint,
              activeModulesCount: modulesCount,
              osVersion: osVer,
              discoverySource: 'UDP:9871',
              isOnline: true,
              lastSeen: '방금 전'
            });
          }
        });

        client.bind(0, () => {
          client.setBroadcast(true);
          const pingPacket = Buffer.from('WINPURIFY_DISCOVER_PING');
          const targets = new Set(['255.255.255.255', '127.0.0.1']);
          for (const info of localInfos) {
            targets.add(info.broadcast);
          }
          for (const targetIp of targets) {
            client.send(pingPacket, 0, pingPacket.length, 9871, targetIp, () => {});
          }
        });

        setTimeout(() => {
          try { client.close(); } catch {}
          resolve();
        }, timeoutMs);
      });

      const tcpFallbackPromise = (async () => {
        const candidates = [];
        for (const info of localInfos) {
          const octets = info.address.split('.');
          if (octets.length !== 4) continue;
          const prefix = `${octets[0]}.${octets[1]}.${octets[2]}`;
          for (let host = 1; host <= 254; host++) {
            const ip = `${prefix}.${host}`;
            if (!localIps.includes(ip)) {
              candidates.push(ip);
            }
          }
        }

        const batchSize = 48;
        for (let i = 0; i < candidates.length; i += batchSize) {
          const chunk = candidates.slice(i, i + batchSize);
          await Promise.all(chunk.map(async (ip) => {
            if (discoveredNodes.some(n => n.ipAddress === ip)) return;
            const tlsOpen = await probeTcpPort(ip, 9874, 150);
            if (tlsOpen) {
              upsertNode({
                name: `WinPurify-LAN (${ip})`,
                ipAddress: ip,
                port: 9870,
                tlsPort: 9874,
                tlsSupported: true,
                tlsThumbprint: '',
                osVersion: 'Windows LAN Node',
                discoverySource: 'TCP:9874 Probe',
                isOnline: true,
                lastSeen: 'LAN 탐지됨'
              });
              return;
            }
            const legacyOpen = await probeTcpPort(ip, 9870, 140);
            if (legacyOpen) {
              upsertNode({
                name: `WinPurify-LAN (${ip})`,
                ipAddress: ip,
                port: 9870,
                tlsPort: 0,
                tlsSupported: false,
                tlsThumbprint: '',
                osVersion: 'Windows LAN Node',
                discoverySource: 'TCP:9870 Probe',
                isOnline: true,
                lastSeen: 'LAN 탐지됨'
              });
            }
          }));
        }
      })();

      await Promise.all([udpPromise, tcpFallbackPromise]);

      if (!discoveredNodes.some(n => n.ipAddress === '127.0.0.1' || localIps.includes(n.ipAddress))) {
        discoveredNodes.unshift({
          name: `${os.hostname()} (현재 PC)`,
          ipAddress: localIps[0] || '127.0.0.1',
          port: 9870,
          tlsPort: 9874,
          tlsSupported: true,
          osVersion: `${os.type()} ${os.release()}`,
          discoverySource: 'Localhost',
          isOnline: true,
          lastSeen: '로컬 실행 중'
        });
      }

      return discoveredNodes;
    });

    ipcMain.handle('fetch-telemetry', async (_, opts = {}) => {
      const { ip, port, tlsPort, secretKey } = typeof opts === 'string' ? { ip: opts } : (opts || {});
      if (!ip) return null;
      const key = (secretKey && secretKey.trim()) || readPersistedClusterKey();
      const headers = buildSignedGetHeaders('/api/v1/telemetry', key);
      try {
        const resp = await sendNodeRequest({
          ip,
          port: port || 9870,
          tlsPort: tlsPort || 9874,
          reqPath: '/api/v1/telemetry',
          method: 'GET',
          headers,
          timeoutMs: 3000
        });
        const parsed = JSON.parse(resp.body);
        return {
          ...parsed,
          activeModulesCount: parsed.totalRulesCount || parsed.activeModulesCount || 144,
          transportProtocol: resp.protocol,
          tofuStatus: resp.tofuCheck ? resp.tofuCheck.status : 'legacy'
        };
      } catch {
        return null;
      }
    });

    ipcMain.handle('fetch-challenge', async (_, opts = {}) => {
      const { ip, port, tlsPort } = typeof opts === 'string' ? { ip: opts } : (opts || {});
      if (!ip) return null;
      try {
        const resp = await sendNodeRequest({
          ip,
          port: port || 9870,
          tlsPort: tlsPort || 9874,
          reqPath: '/api/v1/auth/challenge',
          method: 'GET',
          timeoutMs: 4000
        });
        const json = JSON.parse(resp.body);
        return json.challengeNonce || null;
      } catch {
        return null;
      }
    });

    ipcMain.handle('pair-node', async (_, { ip, tlsPort, pairingPin } = {}) => {
      const startTime = Date.now();
      if (!ip || !pairingPin) {
        return {
          success: false,
          message: '대상 IP 또는 6자리 페어링 PIN이 누락되었습니다.',
          elapsedMs: 0
        };
      }
      try {
        const machineLabel = `${os.hostname()} (Electron Commander)`;
        const bodyJson = JSON.stringify({
          pairingPin: String(pairingPin).trim(),
          commanderMachineName: machineLabel,
          commanderName: machineLabel
        });

        const resp = await sendNodeRequest({
          ip,
          port: 9870,
          tlsPort: tlsPort || 9874,
          reqPath: '/api/v1/auth/pair',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(bodyJson)
          },
          body: bodyJson,
          timeoutMs: 8000,
          allowHttpFallback: false
        });

        const parsed = JSON.parse(resp.body);
        const ok = resp.statusCode >= 200 && resp.statusCode < 300 && parsed.success;
        if (ok && parsed.clusterKey) {
          savePersistedClusterKey(parsed.clusterKey);
        }

        return {
          success: ok,
          clusterKey: parsed.clusterKey || null,
          tlsThumbprint: (resp.tofuCheck && resp.tofuCheck.thumbprint) || parsed.tlsThumbprint || '',
          message: parsed.message || (ok ? '페어링 완료' : `HTTP ${resp.statusCode}`),
          elapsedMs: Date.now() - startTime
        };
      } catch (err) {
        return {
          success: false,
          message: `TLS 페어링 실패: ${err.message}`,
          elapsedMs: Date.now() - startTime
        };
      }
    });

    ipcMain.handle('send-batch-command', async (_, { ip, port, tlsPort, path: reqPath, payload, secretKey } = {}) => {
      const key = (secretKey && secretKey.trim()) || readPersistedClusterKey();
      const startTime = Date.now();
      let handshakeLatency = 0;
      const safeInput = payload || {};

      const isSensitive = ['Reboot', 'Shutdown', 'ZeroTraceReset', 'Rollback', 'ForensicsWipe', 'AccountPurge', 'FreshHandover']
        .some(cmd => safeInput.commandType && String(safeInput.commandType).toLowerCase() === cmd.toLowerCase());

      let challengeNonce = null;
      if (isSensitive) {
        const hsStart = Date.now();
        try {
          const cResp = await sendNodeRequest({
            ip,
            port: port || 9870,
            tlsPort: tlsPort || 9874,
            reqPath: '/api/v1/auth/challenge',
            method: 'GET',
            timeoutMs: 4000
          });
          const cJson = JSON.parse(cResp.body);
          challengeNonce = cJson.challengeNonce || null;
        } catch {}
        handshakeLatency = Date.now() - hsStart;
      }

      // Strip any accidental secretKey field before serialization
      const { secretKey: _discarded, ...safePayload } = safeInput;
      const timestamp = Math.floor(Date.now() / 1000);
      const nonce = crypto.randomBytes(16).toString('hex');
      const bodyObj = {
        ...safePayload,
        timestamp,
        nonce,
        challengeNonce: challengeNonce || undefined
      };

      const rawJson = JSON.stringify(bodyObj);
      const signature = challengeNonce
        ? computeHmacSha256(`${challengeNonce}:${safePayload.commandType || ''}:${rawJson}`, key)
        : computeHmacSha256(rawJson, key);

      try {
        const resp = await sendNodeRequest({
          ip,
          port: port || 9870,
          tlsPort: tlsPort || 9874,
          reqPath,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(rawJson),
            'X-WinPurify-Signature': signature,
            'X-WinPurify-Timestamp': timestamp.toString(),
            'X-WinPurify-Nonce': nonce,
            ...(challengeNonce ? {
              'X-WinPurify-Challenge-Nonce': challengeNonce,
              'X-WinPurify-Challenge-Signature': signature
            } : {})
          },
          body: rawJson,
          timeoutMs: 90000
        });

        const elapsed = Date.now() - startTime;
        const errPoint = resp.headers['x-winpurify-auth-error-point'] || resp.headers['x-winpurify-error-point'] || null;
        const authCat = resp.headers['x-winpurify-authcategory'] || null;

        try {
          const parsed = JSON.parse(resp.body);
          return {
            success: resp.statusCode >= 200 && resp.statusCode < 300 && (parsed.success !== false),
            statusCode: resp.statusCode,
            message: parsed.message || (resp.statusCode === 200 ? '성공' : `HTTP ${resp.statusCode}`),
            executionDetails: parsed.executionDetails || '',
            executionTimeMs: elapsed,
            handshakeLatencyMs: handshakeLatency,
            transportProtocol: resp.protocol,
            authErrorPoint: errPoint,
            authCategory: authCat
          };
        } catch {
          return {
            success: resp.statusCode >= 200 && resp.statusCode < 300,
            statusCode: resp.statusCode,
            message: `HTTP ${resp.statusCode}: ${resp.body.slice(0, 100)}`,
            executionTimeMs: elapsed,
            handshakeLatencyMs: handshakeLatency,
            transportProtocol: resp.protocol,
            authErrorPoint: errPoint,
            authCategory: authCat
          };
        }
      } catch (err) {
        const isTofuErr = err.message && err.message.includes('TOFU');
        return {
          success: false,
          message: `통신 오류: ${err.message}`,
          executionTimeMs: Date.now() - startTime,
          handshakeLatencyMs: handshakeLatency,
          transportProtocol: 'TLS Error',
          authErrorPoint: isTofuErr ? 'tofu_pin_mismatch' : 'connection_refused'
        };
      }
    });
    ipcMain.handle('get-handover-exclusions', async () => {
      return { success: true, rules: loadHandoverExclusions() };
    });

    ipcMain.handle('save-handover-exclusions', async (_, rules = []) => {
      try {
        const saved = saveHandoverExclusions(rules);
        return { success: true, rules: saved };
      } catch (err) {
        return { success: false, error: err.message, rules: loadHandoverExclusions() };
      }
    });

    ipcMain.handle('scan-handover', async () => {
      const protectedNames = new Set(['default', 'default user', 'public', 'all users', 'defaultuser0', 'wdagutilityaccount']);
      const currentUser = (os.userInfo().username || '').toLowerCase();
      const usersRoot = process.platform === 'win32'
        ? path.join(process.env.SystemDrive || 'C:', 'Users')
        : path.dirname(os.homedir());
      const exclusions = loadHandoverExclusions();
      const profiles = [];
      const artifacts = [];

      function isPathExcluded(targetPath) {
        const norm = path.resolve(targetPath).toLowerCase().replace(/[\\/]+$/, '');
        return exclusions.some(r => {
          if (r.ruleType !== 'PathPrefix' || !r.value) return false;
          const ex = path.resolve(r.value).toLowerCase().replace(/[\\/]+$/, '');
          return norm === ex || norm.startsWith(ex + path.sep);
        });
      }

      function estimateDirBytes(dirPath, maxDepth = 2, depth = 0) {
        let total = 0;
        try {
          const entries = fs.readdirSync(dirPath, { withFileTypes: true });
          for (const entry of entries) {
            const full = path.join(dirPath, entry.name);
            try {
              const lstat = fs.lstatSync(full);
              if (lstat.isSymbolicLink()) continue;
              if (lstat.isFile()) {
                total += lstat.size;
              } else if (lstat.isDirectory() && depth < maxDepth) {
                total += estimateDirBytes(full, maxDepth, depth + 1);
              }
            } catch {}
          }
        } catch {}
        return total;
      }

      try {
        if (fs.existsSync(usersRoot)) {
          const dirs = fs.readdirSync(usersRoot, { withFileTypes: true }).filter(d => d.isDirectory());
          for (const d of dirs) {
            const lower = d.name.toLowerCase();
            const fullPath = path.join(usersRoot, d.name);
            try {
              if (fs.lstatSync(fullPath).isSymbolicLink()) continue;
            } catch {
              continue;
            }
            const isSystemProtected = protectedNames.has(lower);
            const isCurrentSession = lower === currentUser || fullPath.toLowerCase() === os.homedir().toLowerCase();
            let lastUsed = '-';
            try {
              lastUsed = fs.statSync(fullPath).mtime.toISOString().slice(0, 10);
            } catch {}
            const estimatedBytes = isSystemProtected ? 0 : estimateDirBytes(fullPath, 2);
            profiles.push({
              sid: isCurrentSession ? 'CURRENT-SESSION' : `LOCAL-${d.name.toUpperCase()}`,
              username: d.name,
              profilePath: fullPath,
              accountType: isSystemProtected ? 'Windows 보호 프로필' : isCurrentSession ? '현재 활성 계정' : '이전 사용자 프로필',
              lastUsedTimeText: lastUsed,
              isCurrentSession,
              isSystemProtected,
              estimatedBytes
            });
          }
        }
      } catch (err) {
        console.warn('[Handover IPC Scan] profile scan warning:', err.message);
      }

      const browserDefs = [
        {
          id: 'chrome-multi',
          title: 'Google Chrome 전체 다중 프로필 (Default / Profile * / Local State)',
          type: 'chromium',
          rel: path.join('AppData', 'Local', 'Google', 'Chrome', 'User Data'),
          roamingRel: path.join('AppData', 'Roaming', 'Google', 'Chrome'),
          cat: 'BrowserSession',
          procs: ['chrome', 'GoogleUpdate', 'GoogleCrashHandler', 'GoogleCrashHandler64', 'elevation_service', 'software_reporter_tool', 'updater', 'crashpad_handler']
        },
        {
          id: 'edge-multi',
          title: 'Microsoft Edge 전체 다중 프로필 (Default / Profile * / Local State)',
          type: 'chromium',
          rel: path.join('AppData', 'Local', 'Microsoft', 'Edge', 'User Data'),
          roamingRel: path.join('AppData', 'Roaming', 'Microsoft', 'Edge'),
          cat: 'BrowserSession',
          procs: ['msedge', 'msedgewebview2', 'MicrosoftEdgeUpdate', 'elevation_service', 'browser_broker', 'crashpad_handler']
        },
        {
          id: 'whale-multi',
          title: 'Naver Whale 다중 프로필 (Default / Profile * / Local State)',
          type: 'chromium',
          rel: path.join('AppData', 'Local', 'Naver', 'Naver Whale', 'User Data'),
          roamingRel: path.join('AppData', 'Roaming', 'Naver', 'Naver Whale'),
          cat: 'BrowserSession',
          procs: ['whale', 'whale_updater', 'crashpad_handler']
        },
        {
          id: 'brave-multi',
          title: 'Brave Browser 다중 프로필 (Default / Profile * / Local State)',
          type: 'chromium',
          rel: path.join('AppData', 'Local', 'BraveSoftware', 'Brave-Browser', 'User Data'),
          roamingRel: path.join('AppData', 'Roaming', 'BraveSoftware', 'Brave-Browser'),
          cat: 'BrowserSession',
          procs: ['brave', 'BraveUpdate', 'BraveCrashHandler', 'BraveCrashHandler64', 'elevation_service', 'crashpad_handler']
        },
        {
          id: 'firefox-multi',
          title: 'Mozilla Firefox 프로필 & cookies.sqlite & profiles.ini',
          type: 'firefox',
          rel: path.join('AppData', 'Roaming', 'Mozilla', 'Firefox', 'Profiles'),
          extraRels: [
            path.join('AppData', 'Roaming', 'Mozilla', 'Firefox', 'profiles.ini'),
            path.join('AppData', 'Roaming', 'Mozilla', 'Firefox', 'installs.ini'),
            path.join('AppData', 'Local', 'Mozilla', 'Firefox', 'Profiles')
          ],
          cat: 'BrowserSession',
          procs: ['firefox', 'crashhelper', 'maintenanceservice']
        },
        { id: 'kakao-session', title: '카카오톡 PC 인증서 & 자동 로그인 토큰', rel: path.join('AppData', 'Local', 'Kakao', 'KakaoTalk'), cat: 'AppSession', procs: ['KakaoTalk'] },
        { id: 'discord-session', title: 'Discord 데스크톱 토큰 캐시', rel: path.join('AppData', 'Roaming', 'discord', 'Local Storage'), cat: 'AppSession', procs: ['Discord'] },
        { id: 'slack-session', title: 'Slack 워크스페이스 로그인 캐시', rel: path.join('AppData', 'Roaming', 'Slack'), cat: 'AppSession', procs: ['slack'] },
        { id: 'telegram-session', title: 'Telegram Desktop 세션 데이터 (tdata)', rel: path.join('AppData', 'Roaming', 'Telegram Desktop', 'tdata'), cat: 'AppSession', procs: ['Telegram'] },
        { id: 'zoom-session', title: 'Zoom 데스크톱 계정·회의 캐시', rel: path.join('AppData', 'Roaming', 'Zoom', 'data'), cat: 'AppSession', procs: ['Zoom'] },
        { id: 'teams-wam', title: 'Microsoft Teams / WAM TokenBroker', rel: path.join('AppData', 'Local', 'Packages', 'Microsoft.AAD.BrokerPlugin_cw5n1h2txyewy'), cat: 'AppSession', procs: ['Teams', 'ms-teams'] },
        { id: 'ms-oneauth', title: 'Microsoft OneAuth / Office 인증 캐시', rel: path.join('AppData', 'Local', 'Microsoft', 'OneAuth'), cat: 'AppSession', procs: ['OUTLOOK', 'WINWORD', 'EXCEL'] },
        { id: 'cursor-ai-session', title: 'Cursor AI 에디터 세션 & 인증 캐시', rel: path.join('AppData', 'Roaming', 'Cursor', 'User', 'globalStorage'), cat: 'AppSession', procs: ['Cursor'] },
        { id: 'vscode-copilot-session', title: 'VS Code · Copilot · GitHub 인증 상태', rel: path.join('AppData', 'Roaming', 'Code', 'User', 'globalStorage'), cat: 'AppSession', procs: ['Code'] },
        { id: 'github-cli-session', title: 'GitHub CLI (hosts.yml) 인증 토큰', rel: path.join('AppData', 'Roaming', 'GitHub CLI'), cat: 'AppSession', procs: ['gh'] },
        { id: 'docker-session', title: 'Docker Desktop 자격 증명 설정 (.docker)', rel: '.docker', cat: 'AppSession', procs: ['Docker Desktop'] },
        { id: 'postman-figma-session', title: 'Postman / Figma 데스크톱 세션 캐시', rel: path.join('AppData', 'Roaming', 'Postman'), cat: 'AppSession', procs: ['Postman', 'Figma'] },
        { id: 'adobe-oobe-session', title: 'Adobe Creative Cloud (OOBE) 인증 캐시', rel: path.join('AppData', 'Local', 'Adobe', 'OOBE'), cat: 'AppSession', procs: ['Creative Cloud', 'Adobe Desktop Service'] },
        { id: 'onedrive-session', title: 'Microsoft OneDrive 동기화 계정 설정', rel: path.join('AppData', 'Local', 'Microsoft', 'OneDrive', 'settings'), cat: 'AppSession', procs: ['OneDrive'] },
        { id: 'ssh-keys-session', title: 'SSH 개인키 및 호스트 신뢰 목록 (.ssh)', rel: '.ssh', cat: 'AppSession', procs: [] },
        { id: 'npki-certs-session', title: '공동인증서 저장소 (NPKI)', rel: path.join('AppData', 'LocalLow', 'NPKI'), cat: 'AppSession', procs: [] },
        { id: 'recent-jumplists', title: 'Windows 최근 실행 파일 · Jump Lists (AutomaticDestinations)', rel: path.join('AppData', 'Roaming', 'Microsoft', 'Windows', 'Recent', 'AutomaticDestinations'), cat: 'CredentialAndNetwork', procs: [] }
      ];

      function collectChromiumTargets(userDataDir, roamingDir) {
        const targets = [];
        let profileCount = 0;
        try {
          if (fs.existsSync(userDataDir) && !fs.lstatSync(userDataDir).isSymbolicLink()) {
            const entries = fs.readdirSync(userDataDir, { withFileTypes: true });
            for (const entry of entries) {
              const name = entry.name;
              const full = path.join(userDataDir, name);
              try {
                if (fs.lstatSync(full).isSymbolicLink()) continue;
              } catch {
                continue;
              }
              if (
                entry.isDirectory() &&
                (name === 'Default' ||
                  name === 'Guest Profile' ||
                  name === 'System Profile' ||
                  /^Profile\s+/i.test(name) ||
                  /^Person\s+/i.test(name))
              ) {
                targets.push(full);
                profileCount++;
              } else if (
                entry.isDirectory() &&
                ['Snapshots', 'Web Applications', 'Avatars', 'AccountCapabilities'].includes(name)
              ) {
                targets.push(full);
              } else if (
                entry.isFile() &&
                ['Local State', 'First Run', 'Variations', 'Last Version'].includes(name)
              ) {
                targets.push(full);
              }
            }
          }
        } catch {}
        try {
          if (roamingDir && fs.existsSync(roamingDir) && !fs.lstatSync(roamingDir).isSymbolicLink()) {
            targets.push(roamingDir);
          }
        } catch {}
        return { targets: [...new Set(targets)], profileCount };
      }

      for (const prof of profiles.filter(p => !p.isSystemProtected)) {
        for (const def of browserDefs) {
          if (def.type === 'chromium') {
            const userDataDir = path.join(prof.profilePath, def.rel);
            const roamingDir = def.roamingRel ? path.join(prof.profilePath, def.roamingRel) : null;
            const { targets, profileCount } = collectChromiumTargets(userDataDir, roamingDir);
            if (targets.length > 0) {
              const activeTargets = targets.filter(t => !isPathExcluded(t));
              let bytes = 0;
              for (const t of activeTargets) {
                try {
                  const st = fs.lstatSync(t);
                  bytes += st.isDirectory() ? estimateDirBytes(t, 2) : st.size;
                } catch {}
              }
              const artifactId = `${def.id}::${prof.username}`;
              const matchedRule = exclusions.find(
                r =>
                  (r.ruleType === 'ArtifactId' && (r.value === artifactId || r.value === def.id)) ||
                  (r.ruleType === 'PathPrefix' && activeTargets.length === 0)
              );
              artifacts.push({
                artifactId,
                title: def.title,
                domainCategory: def.cat,
                userScope: prof.username,
                targetPaths: activeTargets,
                detectedCount: profileCount > 0 ? profileCount : activeTargets.length,
                estimatedBytes: bytes,
                associatedProcesses: def.procs,
                isExcluded: Boolean(matchedRule) || activeTargets.length === 0,
                exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
              });
            }
            continue;
          }

          if (def.type === 'firefox') {
            const candidatePaths = [def.rel, ...(def.extraRels || [])].map(r => path.join(prof.profilePath, r));
            const existing = [];
            let bytes = 0;
            for (const cand of candidatePaths) {
              try {
                if (fs.existsSync(cand) && !fs.lstatSync(cand).isSymbolicLink() && !isPathExcluded(cand)) {
                  existing.push(cand);
                  const st = fs.lstatSync(cand);
                  bytes += st.isDirectory() ? estimateDirBytes(cand, 2) : st.size;
                }
              } catch {}
            }
            if (existing.length > 0) {
              const artifactId = `${def.id}::${prof.username}`;
              const matchedRule = exclusions.find(
                r => r.ruleType === 'ArtifactId' && (r.value === artifactId || r.value === def.id)
              );
              artifacts.push({
                artifactId,
                title: def.title,
                domainCategory: def.cat,
                userScope: prof.username,
                targetPaths: existing,
                detectedCount: existing.length,
                estimatedBytes: bytes,
                associatedProcesses: def.procs,
                isExcluded: Boolean(matchedRule),
                exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
              });
            }
            continue;
          }

          const target = path.join(prof.profilePath, def.rel);
          try {
            if (fs.existsSync(target) && !fs.lstatSync(target).isSymbolicLink()) {
              const bytes = estimateDirBytes(target, 2);
              const artifactId = `${def.id}::${prof.username}`;
              const matchedRule = exclusions.find(
                r => (r.ruleType === 'ArtifactId' && (r.value === artifactId || r.value === def.id)) ||
                     (r.ruleType === 'PathPrefix' && isPathExcluded(target))
              );
              artifacts.push({
                artifactId,
                title: def.title,
                domainCategory: def.cat,
                userScope: prof.username,
                targetPaths: [target],
                detectedCount: 1,
                estimatedBytes: bytes,
                associatedProcesses: def.procs,
                isExcluded: Boolean(matchedRule),
                exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
              });
            }
          } catch {}
        }
      }

      // Scan leftover browser PWA / profile shortcuts & broken .lnk / .url shortcuts (Windows)
      if (process.platform === 'win32') {
        try {
          const searchDirs = [];
          for (const prof of profiles.filter(p => !p.isSystemProtected)) {
            searchDirs.push(path.join(prof.profilePath, 'Desktop'));
            searchDirs.push(path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
            searchDirs.push(path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'));
            searchDirs.push(path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'));
            searchDirs.push(path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'ImplicitAppShortcuts'));
          }
          searchDirs.push(path.join(usersRoot, 'Public', 'Desktop'));
          searchDirs.push(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'));

          const shortcutTargets = new Set();
          const candidateLnks = [];
          const pwaDirNames = new Set(['Chrome Apps', 'Edge Apps', 'Brave Apps', 'Whale Apps']);

          const publicDesktopDir = path.join(usersRoot, 'Public', 'Desktop').toLowerCase();
          const commonProgramsDir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs').toLowerCase();
          const sysUsersPrefixLower = path.join(process.env.SystemDrive || 'C:', 'Users').toLowerCase() + path.sep;

          function isScopedUrlShortcut(filePath, searchRoot) {
            const rootLower = searchRoot.toLowerCase();
            const isShared = rootLower === publicDesktopDir || rootLower === commonProgramsDir;
            if (!isShared) return true;
            try {
              const raw = fs.readFileSync(filePath, 'utf8');
              const urlMatch = raw.match(/^URL\s*=\s*(.+)$/im);
              const iconMatch = raw.match(/^IconFile\s*=\s*(.+)$/im);
              const urlVal = urlMatch ? urlMatch[1].trim().toLowerCase() : '';
              const iconPath = iconMatch ? iconMatch[1].trim() : '';
              if (/^https?:\/\//.test(urlVal)) return true;
              if (iconPath && iconPath.toLowerCase().startsWith(sysUsersPrefixLower) && !fs.existsSync(iconPath)) {
                return true;
              }
              return false;
            } catch {
              return false;
            }
          }

          for (const rootDir of [...new Set(searchDirs)]) {
            try {
              if (!fs.existsSync(rootDir) || fs.lstatSync(rootDir).isSymbolicLink()) continue;
              const stack = [{ dir: rootDir, depth: 0 }];
              while (stack.length > 0) {
                const { dir, depth } = stack.pop();
                let entries = [];
                try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
                for (const ent of entries) {
                  const full = path.join(dir, ent.name);
                  if (/winpurify/i.test(ent.name) || isPathExcluded(full)) continue;
                  try { if (fs.lstatSync(full).isSymbolicLink()) continue; } catch { continue; }
                  if (ent.isDirectory()) {
                    if (depth === 0 && pwaDirNames.has(ent.name)) {
                      shortcutTargets.add(full);
                    } else if (depth < 2) {
                      stack.push({ dir: full, depth: depth + 1 });
                    }
                  } else if (ent.isFile()) {
                    const ext = path.extname(ent.name).toLowerCase();
                    if (ext === '.url') {
                      if (isScopedUrlShortcut(full, rootDir)) {
                        shortcutTargets.add(full);
                      }
                    } else if (ext === '.lnk') {
                      candidateLnks.push(full);
                    }
                  }
                }
              }
            } catch {}
          }

          if (candidateLnks.length > 0) {
            const tempList = path.join(os.tmpdir(), `wpp_sc_${Date.now()}_${Math.random().toString(36).slice(2)}.txt`);
            try {
              fs.writeFileSync(tempList, candidateLnks.join('\n'), 'utf8');
              const psCmd = [
                "$ErrorActionPreference = 'SilentlyContinue'",
                "$sysDrive = if ($env:SystemDrive) { $env:SystemDrive } else { 'C:' }",
                "$usersPrefix = $sysDrive + '\\Users\\'",
                "$sys = @('cmd.exe','powershell.exe','pwsh.exe','explorer.exe','rundll32.exe','control.exe','mmc.exe','msiexec.exe','conhost.exe','wt.exe')",
                "$ws = New-Object -ComObject WScript.Shell",
                "foreach ($lnk in (Get-Content -LiteralPath $env:WPP_LNK_LIST -Encoding UTF8)) {",
                "  if ([string]::IsNullOrWhiteSpace($lnk) -or -not (Test-Path -LiteralPath $lnk)) { continue }",
                "  try {",
                "    $sc = $ws.CreateShortcut($lnk)",
                "    $tgt = [string]$sc.TargetPath; $scArgs = [string]$sc.Arguments; $icon = [string]$sc.IconLocation",
                "    if (($tgt + ' ' + $scArgs).ToLowerInvariant() -like '*winpurify*') { continue }",
                "    if ($scArgs -match '(?i)--(?:profile-directory|app-id|app|user-data-dir)(?:=|\\s+)') { [Console]::Out.WriteLine($lnk); continue }",
                "    if (-not [string]::IsNullOrWhiteSpace($icon) -and $icon.StartsWith($usersPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {",
                "      $iconFile = ($icon -split ',')[0].Trim()",
                "      if ($iconFile -and -not (Test-Path -LiteralPath $iconFile)) { [Console]::Out.WriteLine($lnk); continue }",
                "    }",
                "    if (-not [string]::IsNullOrWhiteSpace($tgt) -and ($tgt -match '^[A-Za-z]:\\\\')) {",
                "      $exe = [System.IO.Path]::GetFileName($tgt).ToLowerInvariant()",
                "      if ($tgt.StartsWith($usersPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and -not (Test-Path -LiteralPath $tgt)) { [Console]::Out.WriteLine($lnk); continue }",
                "      if (-not ($sys -contains $exe) -and -not (Test-Path -LiteralPath $tgt)) { [Console]::Out.WriteLine($lnk); continue }",
                "    }",
                "  } catch {}",
                "}"
              ].join('; ');
              const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
                env: { ...process.env, WPP_LNK_LIST: tempList },
                encoding: 'utf8',
                timeout: 12000,
                windowsHide: true
              });
              for (const line of String(out || '').split(/\r?\n/)) {
                const p = line.trim();
                if (p && fs.existsSync(p) && !isPathExcluded(p) && !/winpurify/i.test(path.basename(p))) {
                  shortcutTargets.add(p);
                }
              }
            } catch {}
            finally {
              try { if (fs.existsSync(tempList)) fs.unlinkSync(tempList); } catch {}
            }
          }

          if (shortcutTargets.size > 0) {
            const targetList = [...shortcutTargets];
            let shortcutBytes = 0;
            for (const sp of targetList) {
              try {
                const st = fs.lstatSync(sp);
                shortcutBytes += st.isDirectory() ? estimateDirBytes(sp, 2) : st.size;
              } catch {}
            }
            const matchedRule = exclusions.find(r => r.ruleType === 'ArtifactId' && r.value === 'os-shortcuts-cleanup');
            artifacts.push({
              artifactId: 'os-shortcuts-cleanup',
              title: '남은 바로가기 · 브라우저 PWA 웹앱 · 고립 링크 (.lnk / .url)',
              domainCategory: 'CredentialAndNetwork',
              userScope: '바탕화면 · 공용 바탕화면 · 시작 메뉴 · 작업 표시줄',
              targetPaths: targetList,
              detectedCount: targetList.length,
              estimatedBytes: shortcutBytes,
              associatedProcesses: [],
              isExcluded: Boolean(matchedRule),
              exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
            });
          }
        } catch {}
      }

      // OS environment, taskbar/Start layout cache, autostart, activity history, notification DB & Clipboard
      if (process.platform === 'win32') {
        try {
          const osEnvPaths = new Set();
          let osEnvBytes = 0;
          for (const prof of profiles.filter(p => !p.isSystemProtected)) {
            const startupDir = path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
            if (fs.existsSync(startupDir)) {
              try {
                for (const ent of fs.readdirSync(startupDir, { withFileTypes: true })) {
                  if (!ent.isFile() || /winpurify/i.test(ent.name)) continue;
                  const full = path.join(startupDir, ent.name);
                  if (!isPathExcluded(full)) osEnvPaths.add(full);
                }
              } catch {}
            }
            const envDirs = [
              path.join(prof.profilePath, 'AppData', 'Local', 'ConnectedDevicesPlatform'),
              path.join(prof.profilePath, 'AppData', 'Local', 'Packages', 'Microsoft.Windows.StartMenuExperienceHost_cw5n1h2txyewy', 'LocalState')
            ];
            for (const dir of envDirs) {
              try {
                if (fs.existsSync(dir) && !fs.lstatSync(dir).isSymbolicLink() && !isPathExcluded(dir) && fs.readdirSync(dir).length > 0) {
                  osEnvPaths.add(dir);
                }
              } catch {}
            }
            const notifDir = path.join(prof.profilePath, 'AppData', 'Local', 'Microsoft', 'Windows', 'Notifications');
            for (const db of ['wpndatabase.db', 'wpndatabase.db-wal', 'wpndatabase.db-shm']) {
              const dbPath = path.join(notifDir, db);
              try {
                if (fs.existsSync(dbPath) && !isPathExcluded(dbPath)) osEnvPaths.add(dbPath);
              } catch {}
            }
            const recentDir = path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Recent');
            if (fs.existsSync(recentDir)) {
              try {
                for (const ent of fs.readdirSync(recentDir, { withFileTypes: true })) {
                  if (!ent.isFile()) continue;
                  const full = path.join(recentDir, ent.name);
                  if (!isPathExcluded(full)) osEnvPaths.add(full);
                }
              } catch {}
            }
          }

          let autostartCount = 0;
          for (const regPath of ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce']) {
            try {
              const qOut = execFileSync('reg.exe', ['query', regPath], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
              for (const line of String(qOut || '').split(/\r?\n/)) {
                if (!/^\s+\S+\s+REG_/i.test(line) || /winpurify|securityhealth/i.test(line)) continue;
                autostartCount++;
              }
            } catch {}
          }

          const envTargetList = [...osEnvPaths];
          for (const tp of envTargetList) {
            try {
              const st = fs.lstatSync(tp);
              osEnvBytes += st.isDirectory() ? estimateDirBytes(tp, 2) : st.size;
            } catch {}
          }
          const matchedRule = exclusions.find(r => r.ruleType === 'ArtifactId' && r.value === 'os-environment-reset');
          artifacts.push({
            artifactId: 'os-environment-reset',
            title: 'OS 작업표시줄 · 시작메뉴 레이아웃 · 자동실행 · 활동기록 · 알림 초기화',
            domainCategory: 'OsEnvironment',
            userScope: `전체 사용자 (${profiles.filter(p => !p.isSystemProtected).length}개 계정)`,
            targetPaths: envTargetList,
            detectedCount: envTargetList.length + autostartCount,
            estimatedBytes: osEnvBytes,
            associatedProcesses: [],
            isExcluded: Boolean(matchedRule),
            exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
          });
        } catch {}

        // Saved Wi-Fi profiles, .rdp / .pbk network connection files
        try {
          const netPaths = new Set();
          let netBytes = 0;
          for (const prof of profiles.filter(p => !p.isSystemProtected)) {
            for (const dir of [
              path.join(prof.profilePath, 'Desktop'),
              path.join(prof.profilePath, 'Documents'),
              path.join(prof.profilePath, 'AppData', 'Roaming', 'Microsoft', 'Network', 'Connections', 'Pbk')
            ]) {
              if (!fs.existsSync(dir)) continue;
              try {
                for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
                  if (!ent.isFile()) continue;
                  const ext = path.extname(ent.name).toLowerCase();
                  if (ext === '.rdp' || ext === '.pbk') {
                    const full = path.join(dir, ent.name);
                    if (!isPathExcluded(full)) netPaths.add(full);
                  }
                }
              } catch {}
            }
          }
          let wlanCount = 0;
          try {
            const wlanOut = execFileSync('netsh.exe', ['wlan', 'show', 'profiles'], { encoding: 'utf8', windowsHide: true, timeout: 3500 });
            for (const line of String(wlanOut || '').split(/\r?\n/)) {
              if (/:/.test(line) && /(Profile|프로필)/i.test(line.split(':')[0]) && line.split(':')[1].trim()) {
                wlanCount++;
              }
            }
          } catch {}

          const netTargetList = [...netPaths];
          for (const np of netTargetList) {
            try { netBytes += fs.lstatSync(np).size; } catch {}
          }
          const matchedRule = exclusions.find(r => r.ruleType === 'ArtifactId' && r.value === 'os-network-wifi-profiles');
          artifacts.push({
            artifactId: 'os-network-wifi-profiles',
            title: '저장된 Wi-Fi(WLAN) 프로파일 · VPN 전화번호부(.pbk) · .rdp 연결 파일',
            domainCategory: 'CredentialAndNetwork',
            userScope: `시스템 WLAN (${wlanCount}개) & 사용자 연결 파일`,
            targetPaths: netTargetList,
            detectedCount: netTargetList.length + wlanCount,
            estimatedBytes: netBytes,
            associatedProcesses: ['mstsc'],
            isExcluded: Boolean(matchedRule),
            exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
          });
        } catch {}
      }

      // Current user personal folders (only selected in FullMachineReset mode)
      const currentHome = os.homedir();
      const personalFolders = ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Videos']
        .map(folder => path.join(currentHome, folder))
        .filter(p => {
          try { return fs.existsSync(p) && !fs.lstatSync(p).isSymbolicLink() && !isPathExcluded(p); } catch { return false; }
        });

      if (personalFolders.length > 0) {
        let personalBytes = 0;
        let itemCount = 0;
        for (const pf of personalFolders) {
          personalBytes += estimateDirBytes(pf, 2);
          try { itemCount += fs.readdirSync(pf).length; } catch {}
        }
        if (itemCount > 0) {
          const matchedRule = exclusions.find(r => r.ruleType === 'ArtifactId' && r.value === 'current-personal-folders');
          artifacts.push({
            artifactId: 'current-personal-folders',
            title: `현재 사용자 개인 폴더 (${path.basename(currentHome)}: 바탕화면·문서·다운로드 등)`,
            domainCategory: 'PersonalFolder',
            userScope: os.userInfo().username || path.basename(currentHome),
            targetPaths: personalFolders,
            detectedCount: itemCount,
            estimatedBytes: personalBytes,
            associatedProcesses: [],
            isExcluded: Boolean(matchedRule),
            exclusionReason: matchedRule ? `보존 예외: ${matchedRule.label}` : ''
          });
        }
      }

      return {
        success: true,
        platform: process.platform,
        scannedAt: new Date().toISOString(),
        profiles,
        artifacts
      };
    });

    ipcMain.handle('dry-run-handover', async (_, { selectedProfileSids = [], selectedArtifactIds = [], allProfiles = [], allArtifacts = [], presetName = 'PreviousUsersAndSessions' } = {}) => {
      const selectedProfSet = new Set(Array.isArray(selectedProfileSids) ? selectedProfileSids : []);
      const selectedArtSet = new Set(Array.isArray(selectedArtifactIds) ? selectedArtifactIds : []);
      const runningProcs = new Set();

      if (process.platform === 'win32') {
        try {
          const tOut = execFileSync('tasklist.exe', ['/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true, timeout: 4000 });
          for (const line of String(tOut || '').split(/\r?\n/)) {
            const m = line.match(/^"([^"]+)"/);
            if (m && m[1]) runningProcs.add(m[1].replace(/\.exe$/i, '').toLowerCase());
          }
        } catch {}
      }

      const plannedTargets = [];
      const protectedOrExcluded = [];
      const activeLockingProcesses = [];
      let profilesToRemoveCount = 0;
      let artifactsToPurgeCount = 0;
      let excludedItemsCount = 0;
      let protectedSystemCount = 0;
      let lockedWarningCount = 0;
      let estimatedReclaimBytes = 0;

      for (const p of Array.isArray(allProfiles) ? allProfiles : []) {
        if (p.isCurrentSession || p.isSystemProtected) {
          protectedSystemCount++;
          protectedOrExcluded.push({
            id: p.sid,
            title: `사용자 프로필: ${p.username}`,
            categoryLabel: '사용자 프로필',
            actionLabel: '보존 (제외됨)',
            scopeLabel: p.accountType || '계정',
            estimatedBytes: Number(p.estimatedBytes) || 0,
            pathsSummary: p.profilePath || '',
            exclusionNote: p.isCurrentSession ? '현재 로그인된 활성 계정 (자동 보존 정책)' : 'Windows 시스템 필수 프로필 보호',
            isLockedRisk: false,
            isExcluded: true
          });
          continue;
        }
        if (selectedProfSet.has(p.sid)) {
          const bytes = Number(p.estimatedBytes) || 0;
          profilesToRemoveCount++;
          estimatedReclaimBytes += bytes;
          plannedTargets.push({
            id: p.sid,
            title: `이전 사용자 프로필: ${p.username}`,
            categoryLabel: '사용자 프로필',
            actionLabel: '프로필 폴더·SID 제거',
            scopeLabel: p.accountType || '이전 계정',
            estimatedBytes: bytes,
            pathsSummary: p.profilePath || '',
            isLockedRisk: false,
            isExcluded: false
          });
        }
      }

      for (const a of Array.isArray(allArtifacts) ? allArtifacts : []) {
        if (a.isProtected || a.isExcluded) {
          if (a.isProtected) protectedSystemCount++;
          if (a.isExcluded) excludedItemsCount++;
          protectedOrExcluded.push({
            id: a.artifactId,
            title: a.title,
            categoryLabel: a.categoryLabel || a.domainCategory,
            actionLabel: '보존 예외 (건너뜀)',
            scopeLabel: a.userScope || '',
            estimatedBytes: Number(a.estimatedBytes) || 0,
            pathsSummary: a.targetPathsSummary || (Array.isArray(a.targetPaths) ? a.targetPaths.slice(0, 2).join(', ') : ''),
            exclusionNote: a.exclusionReason || '시스템 보호 대상',
            isLockedRisk: false,
            isExcluded: true
          });
          continue;
        }
        if (!selectedArtSet.has(a.artifactId)) continue;

        const procs = Array.isArray(a.associatedProcesses) ? a.associatedProcesses : [];
        const activeMatches = procs.filter(pn => runningProcs.has(String(pn).replace(/\.exe$/i, '').toLowerCase()));
        const isLockedRisk = activeMatches.length > 0;
        if (isLockedRisk) {
          lockedWarningCount++;
          for (const m of activeMatches) {
            if (!activeLockingProcesses.includes(m)) activeLockingProcesses.push(m);
          }
        }

        const bytes = Number(a.estimatedBytes) || 0;
        artifactsToPurgeCount++;
        estimatedReclaimBytes += bytes;
        plannedTargets.push({
          id: a.artifactId,
          title: a.title,
          categoryLabel: a.categoryLabel || a.domainCategory,
          actionLabel: a.domainCategory === 'PersonalFolder'
            ? '폴더 내용 비우기 (루트 유지)'
            : (a.domainCategory === 'OsEnvironment' ? 'OS 설정·캐시·자동실행 초기화' : '세션·토큰·자격증명 소거'),
          scopeLabel: a.userScope || '',
          estimatedBytes: bytes,
          pathsSummary: a.targetPathsSummary || (Array.isArray(a.targetPaths) ? a.targetPaths.slice(0, 2).join(', ') : ''),
          lockingHint: isLockedRisk ? `실행 중 프로세스 선종료 예정: ${activeMatches.join(', ')}` : '',
          isLockedRisk,
          isExcluded: false
        });
      }

      return {
        success: true,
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
    });

    ipcMain.handle('execute-handover-purge', async (event, {
      targetPaths = [],
      emptyRootPaths = [],
      schedulePendingReboot = true,
      terminateProcesses = false,
      processNames = [],
      clearOsEnvironment = false,
      clearAutostartReg = false,
      clearCredsAndNetwork = false,
      includeWlanReset = true,
      createSafepoint = false
    } = {}) => {
      const appBaseLower = path.resolve(__dirname).toLowerCase();
      const homeLower = path.resolve(os.homedir()).toLowerCase();
      const exclusions = loadHandoverExclusions();
      const usersRoot = process.platform === 'win32'
        ? path.resolve(process.env.SystemDrive ? `${process.env.SystemDrive}\\Users` : 'C:\\Users')
        : path.resolve(path.dirname(os.homedir()));
      const publicDesktopLower = path.join(usersRoot, 'Public', 'Desktop').toLowerCase();
      const programDataLower = (process.env.ProgramData || 'C:\\ProgramData').toLowerCase().replace(/[\\/]+$/, '');
      const commonProgramsLower = path.join(programDataLower, 'Microsoft', 'Windows', 'Start Menu', 'Programs').toLowerCase();
      const pwaSubFoldersLower = ['chrome apps', 'edge apps', 'brave apps', 'whale apps'].map(n => path.join(commonProgramsLower, n));

      const sysRootParsed = path.parse(usersRoot).root.toLowerCase();
      const protectedExactLower = new Set([
        sysRootParsed.replace(/[\\/]+$/, '') || '/',
        sysRootParsed || '/',
        '/',
        'c:',
        'c:\\',
        usersRoot.toLowerCase(),
        homeLower,
        path.join(usersRoot, 'Public').toLowerCase(),
        publicDesktopLower,
        programDataLower,
        commonProgramsLower,
        '/home',
        '/users',
        '/etc',
        '/usr',
        '/bin',
        '/sbin',
        '/var'
      ]);

      const protectedPrefixesLower = [
        appBaseLower,
        (process.env.SystemRoot || 'C:\\Windows').toLowerCase(),
        (process.env.ProgramFiles || 'C:\\Program Files').toLowerCase(),
        (process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)').toLowerCase(),
        path.join(programDataLower, 'WinPurifyPro').toLowerCase(),
        path.join(usersRoot, 'Default').toLowerCase(),
        path.join(usersRoot, 'Default User').toLowerCase(),
        path.join(usersRoot, 'All Users').toLowerCase(),
        path.join(usersRoot, 'defaultuser0').toLowerCase(),
        path.join(usersRoot, 'WDAGUtilityAccount').toLowerCase()
      ].map(p => p.replace(/[\\/]+$/, ''));

      try {
        protectedPrefixesLower.push(path.resolve(app.getPath('userData')).toLowerCase());
        protectedPrefixesLower.push(path.resolve(path.dirname(app.getPath('exe'))).toLowerCase());
      } catch {}

      function isSafeSharedShortcutPath(cleanLower) {
        if (/winpurify/i.test(path.basename(cleanLower))) return false;
        const isAllowedShortcutExt = cleanLower.endsWith('.lnk') || cleanLower.endsWith('.url');
        if (cleanLower.startsWith(publicDesktopLower + path.sep) && isAllowedShortcutExt) return true;
        if (cleanLower.startsWith(commonProgramsLower + path.sep)) {
          if (pwaSubFoldersLower.some(p => cleanLower === p || cleanLower.startsWith(p + path.sep))) return true;
          if (isAllowedShortcutExt) return true;
        }
        return false;
      }

      function emitProgress(stepIndex, stepTitle, percent, currentItemLabel, logLine) {
        try {
          event.sender.send('handover-progress', { stepIndex, stepTitle, percent, currentItemLabel, logLine });
        } catch {}
      }

      function checkProtectedReason(resolved) {
        const cleanLower = resolved.toLowerCase().replace(/[\\/]+$/, '') || '/';
        if (protectedExactLower.has(cleanLower)) {
          return `Protected OS/Home root path skipped: ${resolved}`;
        }
        if (appBaseLower.startsWith(cleanLower + path.sep) || cleanLower === appBaseLower || cleanLower.startsWith(appBaseLower + path.sep)) {
          return `Protected WinPurify path skipped: ${resolved}`;
        }
        if (cleanLower.startsWith(path.join(usersRoot, 'Public').toLowerCase() + path.sep) && !isSafeSharedShortcutPath(cleanLower)) {
          return `Protected Public profile path skipped: ${resolved}`;
        }
        if (cleanLower.startsWith(programDataLower + path.sep) && !isSafeSharedShortcutPath(cleanLower)) {
          return `Protected ProgramData path skipped: ${resolved}`;
        }
        if (protectedPrefixesLower.some(p => p && (cleanLower === p || cleanLower.startsWith(p + path.sep) || p.startsWith(cleanLower + path.sep)))) {
          return `Protected OS/System path skipped: ${resolved}`;
        }
        const matchedEx = exclusions.find(r => {
          if (r.ruleType !== 'PathPrefix' || !r.value) return false;
          const exLower = path.resolve(r.value).toLowerCase().replace(/[\\/]+$/, '');
          return cleanLower === exLower || cleanLower.startsWith(exLower + path.sep);
        });
        if (matchedEx) {
          return `Whitelist exclusion preserved: ${resolved}`;
        }
        try {
          if (fs.existsSync(resolved) && fs.lstatSync(resolved).isSymbolicLink()) {
            return `Symlink/Reparse point skipped for safety: ${resolved}`;
          }
        } catch {}
        return null;
      }

      const SAFE_HANDOVER_PROCESS_SET = new Set([
        'chrome', 'googleupdate', 'googlecrashhandler', 'googlecrashhandler64', 'elevation_service', 'software_reporter_tool', 'updater', 'crashpad_handler',
        'msedge', 'msedgewebview2', 'microsoftedgeupdate', 'browser_broker',
        'whale', 'whale_updater',
        'brave', 'braveupdate', 'bravecrashhandler', 'bravecrashhandler64',
        'firefox', 'crashhelper', 'maintenanceservice',
        'kakaotalk', 'discord', 'slack', 'telegram', 'zoom',
        'teams', 'ms-teams', 'outlook', 'winword', 'excel',
        'cursor', 'code', 'gh', 'docker desktop', 'postman', 'figma',
        'creative cloud', 'adobe desktop service', 'onedrive',
        'googledrivefs', 'steam', 'riotclientservices', 'epicgameslauncher'
      ]);

      function stripWindowsAttributes(targetPath, recursive = false) {
        if (process.platform !== 'win32') return;
        try {
          const args = ['-R', '-H', '-S', targetPath];
          if (recursive) args.push('/S', '/D');
          execFileSync('attrib.exe', args, { windowsHide: true, timeout: 4000 });
        } catch {}
      }

      function scheduleWindowsPendingDelete(resolved) {
        if (process.platform !== 'win32') return false;
        try {
          const psScript = [
            "$p = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager'",
            "$nt = $env:WPP_PENDING_TARGET",
            "if ([string]::IsNullOrWhiteSpace($nt)) { exit 1 }",
            "$cur = @()",
            "try { $v = (Get-ItemProperty -Path $p -Name 'PendingFileRenameOperations' -ErrorAction SilentlyContinue).PendingFileRenameOperations; if ($v) { $cur = [string[]]$v } } catch {}",
            "$list = New-Object System.Collections.Generic.List[string]",
            "foreach ($item in $cur) { $list.Add($item) }",
            "$exists = $false",
            "for ($i = 0; $i + 1 -lt $list.Count; $i += 2) { if ($list[$i] -eq $nt -and [string]::IsNullOrEmpty($list[$i+1])) { $exists = $true; break } }",
            "if (-not $exists) { $list.Add($nt); $list.Add(''); Set-ItemProperty -Path $p -Name 'PendingFileRenameOperations' -Value ([string[]]$list.ToArray()) -Type MultiString }",
            "exit 0"
          ].join('; ');
          execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], {
            env: { ...process.env, WPP_PENDING_TARGET: `\\??\\${resolved}` },
            timeout: 5000,
            windowsHide: true
          });
          return true;
        } catch {
          return false;
        }
      }

      const targetList = Array.isArray(targetPaths) ? targetPaths.filter(p => p && typeof p === 'string') : [];
      const emptyList = Array.isArray(emptyRootPaths) ? emptyRootPaths.filter(p => p && typeof p === 'string') : [];
      const totalOps = Math.max(1, targetList.length + emptyList.length);
      let completedOps = 0;
      let removedCount = 0;
      const errors = [];
      const pendingRebootPaths = [];
      const pendingSet = new Set();

      function queuePendingOnce(p) {
        const key = p.toLowerCase();
        if (pendingSet.has(key)) return true;
        if (scheduleWindowsPendingDelete(p)) {
          pendingSet.add(key);
          pendingRebootPaths.push(p);
          return true;
        }
        return false;
      }

      function removeOrQueueBottomUp(targetPath, pct, label) {
        const reason = checkProtectedReason(targetPath);
        if (reason) {
          errors.push(reason);
          return;
        }
        if (!fs.existsSync(targetPath)) return;

        let lstat;
        try {
          lstat = fs.lstatSync(targetPath);
        } catch (err) {
          errors.push(`${targetPath}: ${err.message}`);
          return;
        }

        if (lstat.isSymbolicLink()) {
          errors.push(`Symlink/Reparse point skipped for safety: ${targetPath}`);
          return;
        }

        if (!lstat.isDirectory()) {
          try {
            fs.rmSync(targetPath, { force: true });
            removedCount++;
          } catch {
            stripWindowsAttributes(targetPath, false);
            try {
              fs.rmSync(targetPath, { force: true });
              removedCount++;
            } catch (err) {
              if (schedulePendingReboot && queuePendingOnce(targetPath)) {
                emitProgress(3, '잠금 항목 재부팅 예약', pct, label, `[재부팅 예약] 잠긴 파일 예약 등록: ${targetPath}`);
              } else {
                errors.push(`${targetPath}: ${err.message}`);
              }
            }
          }
          return;
        }

        try {
          fs.rmSync(targetPath, { recursive: true, force: true });
          removedCount++;
          return;
        } catch {
          stripWindowsAttributes(targetPath, true);
          try {
            fs.rmSync(targetPath, { recursive: true, force: true });
            removedCount++;
            return;
          } catch {}
        }

        let allChildrenHandled = true;
        try {
          for (const entry of fs.readdirSync(targetPath)) {
            removeOrQueueBottomUp(path.join(targetPath, entry), pct, label);
          }
          stripWindowsAttributes(targetPath, false);
          fs.rmdirSync(targetPath);
          removedCount++;
          return;
        } catch {
          allChildrenHandled = false;
        }

        if (!allChildrenHandled && fs.existsSync(targetPath)) {
          if (schedulePendingReboot && queuePendingOnce(targetPath)) {
            emitProgress(3, '잠금 항목 재부팅 예약', pct, label, `[재부팅 예약] 잔여 디렉터리 예약 등록: ${targetPath}`);
          } else {
            errors.push(`${targetPath}: directory remains locked`);
          }
        }
      }

      if (createSafepoint && process.platform === 'win32') {
        try {
          const spDir = path.join(os.homedir(), 'AppData', 'Local', 'WinPurifyPro', 'Safepoints');
          if (!fs.existsSync(spDir)) fs.mkdirSync(spDir, { recursive: true });
          const regBackup = path.join(spDir, `Handover_PrePurge_${Date.now()}.reg`);
          emitProgress(1, 'Live Safepoint 스냅샷 백업', 10, 'HKCU Run/Explorer 백업', `[Handover Safepoint] 레지스트리 스냅샷 백업 생성 중`);
          execFileSync('reg.exe', ['export', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', regBackup, '/y'], { windowsHide: true, timeout: 4000 });
        } catch {}
      }

      emitProgress(1, '보호 가드 및 잠금 검증', 15, `${totalOps}개 경로 검증`, `[Handover Step 1/4] 보호 경계 및 보존 예외 목록(${exclusions.length}건) 교차 검증 시작`);

      if (terminateProcesses && process.platform === 'win32' && Array.isArray(processNames)) {
        const expandedProcs = [...processNames];
        if (expandedProcs.some(n => /chrome|msedge|whale|brave|firefox/i.test(String(n || '')))) {
          expandedProcs.push('msedgewebview2', 'MicrosoftEdgeUpdate', 'GoogleUpdate', 'elevation_service', 'crashpad_handler', 'updater', 'browser_broker');
        }
        const uniqProcs = [...new Set(expandedProcs.map(n => String(n || '').trim().replace(/\.exe$/i, '')).filter(Boolean))];
        for (const proc of uniqProcs) {
          if (!SAFE_HANDOVER_PROCESS_SET.has(proc.toLowerCase())) continue;
          try {
            execFileSync('taskkill.exe', ['/F', '/T', '/IM', `${proc}.exe`], { windowsHide: true, timeout: 4000 });
          } catch {}
        }
        await new Promise(resolve => setTimeout(resolve, 250));
      }

      for (const rawPath of targetList) {
        const resolved = path.resolve(rawPath);
        completedOps++;
        const pct = 20 + Math.round((completedOps / totalOps) * 60);
        const label = path.basename(resolved) || resolved;
        emitProgress(2, '앱·브라우저·프로필 경로 소거', pct, label);
        removeOrQueueBottomUp(resolved, pct, label);
      }

      for (const rawDir of emptyList) {
        const resolved = path.resolve(rawDir);
        completedOps++;
        const pct = 20 + Math.round((completedOps / totalOps) * 60);
        const label = path.basename(resolved) || resolved;
        emitProgress(3, '개인 폴더 내부 비우기', pct, label);

        const reason = checkProtectedReason(resolved);
        if (reason) {
          errors.push(reason);
          continue;
        }
        try {
          if (fs.existsSync(resolved)) {
            for (const entry of fs.readdirSync(resolved)) {
              removeOrQueueBottomUp(path.join(resolved, entry), pct, label);
            }
          }
        } catch (err) {
          errors.push(`${resolved}: ${err.message}`);
        }
      }

      // OS Environment & Non-Protected Autostart Registry Wipe (Windows)
      if (process.platform === 'win32' && (clearOsEnvironment || clearAutostartReg)) {
        emitProgress(3, 'OS 작업표시줄·자동실행·활동기록 초기화', 86, '셸/자동실행 레지스트리', '[Handover Step 3/4] OS 작업표시줄·시작메뉴·자동실행 안전 초기화');
        const envRegKeys = [
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Taskband',
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\TypedPaths',
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\WordWheelQuery',
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\Cache\\DefaultAccount',
          'HKCU\\Software\\Microsoft\\Clipboard\\ClipboardData'
        ];
        if (clearOsEnvironment) {
          for (const rk of envRegKeys) {
            try { execFileSync('reg.exe', ['delete', rk, '/f'], { windowsHide: true, timeout: 3000 }); } catch {}
          }
        }
        if (clearAutostartReg) {
          for (const runKey of [
            'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
            'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce'
          ]) {
            try {
              const qOut = execFileSync('reg.exe', ['query', runKey], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
              for (const line of String(qOut || '').split(/\r?\n/)) {
                const m = line.match(/^\s+([^\s].*?)\s{2,}REG_/i);
                if (!m || !m[1]) continue;
                const valName = m[1].trim();
                if (/winpurify|securityhealth/i.test(valName) || /winpurify/i.test(line)) continue;
                try {
                  execFileSync('reg.exe', ['delete', runKey, '/v', valName, '/f'], { windowsHide: true, timeout: 3000 });
                  removedCount++;
                } catch {}
              }
            } catch {}
          }
        }
      }

      // Windows RDP MRU, SMB Sessions & Saved WLAN Profiles Wipe (Windows)
      if (process.platform === 'win32' && clearCredsAndNetwork) {
        emitProgress(3, 'RDP · SMB · Wi-Fi 네트워크 프로파일 정리', 90, '네트워크/RDP/SMB', '[Handover Step 3/4] RDP/SMB 연결 기록 및 네트워크 프로파일 정리');
        for (const rk of [
          'HKCU\\Software\\Microsoft\\Terminal Server Client\\Servers',
          'HKCU\\Software\\Microsoft\\Terminal Server Client\\Default',
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RunMRU'
        ]) {
          try { execFileSync('reg.exe', ['delete', rk, '/f'], { windowsHide: true, timeout: 3000 }); } catch {}
        }
        try { execFileSync('net.exe', ['use', '*', '/delete', '/y'], { windowsHide: true, timeout: 4000 }); } catch {}
        if (includeWlanReset) {
          try {
            const wlanOut = execFileSync('netsh.exe', ['wlan', 'show', 'profiles'], { encoding: 'utf8', windowsHide: true, timeout: 3500 });
            for (const line of String(wlanOut || '').split(/\r?\n/)) {
              if (!/:/.test(line)) continue;
              const [left, right] = line.split(':');
              if (/(Profile|프로필)/i.test(left) && right && right.trim()) {
                try {
                  execFileSync('netsh.exe', ['wlan', 'delete', 'profile', `name=${right.trim()}`], { windowsHide: true, timeout: 3500 });
                  removedCount++;
                } catch {}
              }
            }
          } catch {}
        }
      }

      // Post-purge Windows shell icon cache refresh (clears deleted desktop/StartMenu/taskbar icon ghosts)
      if (process.platform === 'win32') {
        try {
          execFileSync(
            'powershell.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class WppShell { [DllImport(\"shell32.dll\")] public static extern void SHChangeNotify(int e, int f, IntPtr d1, IntPtr d2); }'; [WppShell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)"
            ],
            { windowsHide: true, timeout: 4000 }
          );
        } catch {}
      }

      emitProgress(4, '2차 잔여물 재스캔 및 무결성 검증', 95, '디스크 재검증 중', `[Handover Step 4/4] 소거 ${removedCount}건 · 재부팅 예약 ${pendingRebootPaths.length}건 · 재스캔 진행`);

      return {
        success: errors.length === 0,
        removedCount,
        errors,
        pendingRebootPaths
      };
    });

    ipcMain.handle('provision-local-account', async (_, { username = '', password = '', displayName = '', makeAdministrator = false, requirePasswordChangeAtNextLogon = true } = {}) => {
      const trimmedUser = String(username || '').trim();
      const reserved = new Set(['administrator', 'defaultaccount', 'guest', 'wdagutilityaccount', 'system', 'localservice', 'networkservice', 'default', 'public', 'all users']);
      const currentUser = (os.userInfo().username || '').toLowerCase();

      if (!/^[a-zA-Z0-9._-]{2,20}$/.test(trimmedUser) || trimmedUser.endsWith('.')) {
        return {
          success: false,
          username: trimmedUser,
          displayName: '',
          isAdministrator: false,
          currentAccountPreserved: true,
          message: '계정 이름은 영문·숫자·밑줄(_)·하이픈(-)·점(.) 조합 2~20자여야 합니다.'
        };
      }
      if (reserved.has(trimmedUser.toLowerCase()) || trimmedUser.toLowerCase() === currentUser) {
        return {
          success: false,
          username: trimmedUser,
          displayName: '',
          isAdministrator: false,
          currentAccountPreserved: true,
          message: '현재 로그인 계정이거나 Windows 예약 계정 이름은 사용할 수 없습니다.'
        };
      }
      if (typeof password !== 'string' || password.length < 6 || password.length > 127 || /[\r\n\0]/.test(password)) {
        return {
          success: false,
          username: trimmedUser,
          displayName: '',
          isAdministrator: false,
          currentAccountPreserved: true,
          message: '임시 비밀번호는 6~127자 범위여야 하며 제어 문자를 포함할 수 없습니다.'
        };
      }

      const cleanDisplayName = String(displayName || '').trim().replace(/[\x00-\x1F"&|;]/g, '').slice(0, 48);

      if (process.platform !== 'win32') {
        return {
          success: false,
          username: trimmedUser,
          displayName: cleanDisplayName || trimmedUser,
          isAdministrator: Boolean(makeAdministrator),
          currentAccountPreserved: true,
          message: '새 Windows 로컬 계정 생성은 Windows 관리자 권한 데스크톱 환경에서만 실행됩니다.'
        };
      }

      let exists = false;
      try {
        execFileSync('net.exe', ['user', trimmedUser], { windowsHide: true, timeout: 4000 });
        exists = true;
      } catch {}
      if (exists) {
        return {
          success: false,
          username: trimmedUser,
          displayName: cleanDisplayName || trimmedUser,
          isAdministrator: Boolean(makeAdministrator),
          currentAccountPreserved: true,
          message: `'${trimmedUser}' 계정이 이미 이 PC에 존재합니다.`
        };
      }

      const args = [
        'user',
        trimmedUser,
        password,
        '/add',
        '/Y',
        '/EXPIRES:NEVER',
        requirePasswordChangeAtNextLogon ? '/LOGONPASSWORDCHG:YES' : '/LOGONPASSWORDCHG:NO'
      ];
      if (cleanDisplayName) {
        args.push(`/FULLNAME:${cleanDisplayName}`);
      }

      try {
        execFileSync('net.exe', args, { windowsHide: true, timeout: 10000 });
      } catch (err) {
        return {
          success: false,
          username: trimmedUser,
          displayName: cleanDisplayName || trimmedUser,
          isAdministrator: Boolean(makeAdministrator),
          currentAccountPreserved: true,
          message: `Windows 계정 생성 실패 (관리자 권한 및 암호 복잡성 정책 확인 필요): ${err.message}`
        };
      }

      if (makeAdministrator) {
        let adminGroup = 'Administrators';
        try {
          const psGroup = "(New-Object System.Security.Principal.SecurityIdentifier('S-1-5-32-544')).Translate([System.Security.Principal.NTAccount]).Value.Split('\\')[-1]";
          const resolved = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psGroup], { encoding: 'utf8', windowsHide: true, timeout: 4000 }).trim();
          if (resolved) adminGroup = resolved;
        } catch {}
        try {
          execFileSync('net.exe', ['localgroup', adminGroup, trimmedUser, '/add'], { windowsHide: true, timeout: 8000 });
        } catch {}
      }

      return {
        success: true,
        username: trimmedUser,
        displayName: cleanDisplayName || trimmedUser,
        isAdministrator: Boolean(makeAdministrator),
        currentAccountPreserved: true,
        createdAt: new Date().toISOString(),
        message: `새 ${makeAdministrator ? '관리자' : '표준 사용자'} 계정 '${trimmedUser}'이(가) 생성되었습니다. 현재 계정('${os.userInfo().username}')은 그대로 유지됩니다.`
      };
    });

    ipcMain.handle('sign-out-session', async () => {
      if (process.platform !== 'win32') {
        return { success: false, message: 'Windows 환경에서만 세션 로그아웃을 지원합니다.' };
      }
      try {
        execFileSync('logoff.exe', [], { windowsHide: true, timeout: 5000 });
        return { success: true };
      } catch (err) {
        return { success: false, message: err.message };
      }
    });

    ipcMain.handle('export-handover-report', async (_, { content, defaultFilename } = {}) => {
      if (typeof content !== 'string' || !content.trim()) {
        return { success: false, error: 'Empty report content' };
      }
      const safeName = path.basename(String(defaultFilename || `WinPurify_Handover_Report_${Date.now()}.html`)).replace(/[^a-zA-Z0-9._-]/g, '_');
      const resolvedDialog = getElectronDialog();

      if (resolvedDialog && typeof resolvedDialog.showSaveDialog === 'function') {
        try {
          const dlgRes = await resolvedDialog.showSaveDialog({
            title: '클린 환경 인수인계 검증 인증서 저장',
            defaultPath: path.join(app.getPath('desktop'), safeName),
            filters: [
              { name: 'HTML 인증서 (*.html)', extensions: ['html'] },
              { name: 'JSON 리포트 (*.json)', extensions: ['json'] }
            ]
          });
          if (dlgRes.canceled || !dlgRes.filePath) {
            return { success: false, canceled: true };
          }
          fs.writeFileSync(dlgRes.filePath, content, 'utf8');
          return { success: true, filePath: dlgRes.filePath };
        } catch (err) {
          return { success: false, error: err.message };
        }
      }

      const reportsDir = path.join(app.getPath('desktop'), 'WinPurify_Reports');
      if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
      const targetFile = path.resolve(reportsDir, safeName);
      if (!targetFile.startsWith(path.resolve(reportsDir) + path.sep)) {
        return { success: false, error: 'Invalid report filename' };
      }
      fs.writeFileSync(targetFile, content, 'utf8');
      return { success: true, filePath: targetFile };
    });

    ipcMain.handle('trigger-safe-reboot', async () => {
      if (process.platform !== 'win32') {
        return { success: false, message: 'Windows 환경에서만 안전 재부팅 명령(shutdown.exe)이 지원됩니다.' };
      }
      return await new Promise((resolve) => {
        execFile('shutdown.exe', ['/r', '/f', '/t', '5', '/c', 'WinPurify Pro: 재부팅 후 잠금 잔여 항목 자동 정리'], { windowsHide: true }, (err) => {
          if (err) {
            resolve({ success: false, message: `재부팅 예약 실패 (관리자 권한 확인): ${err.message}` });
          } else {
            resolve({ success: true, message: '5초 후 시스템이 안전하게 재부팅됩니다.' });
          }
        });
      });
    });

    // =========================================================================
    // GitHub Releases User-Confirmed Self-Update IPC Pipeline
    // =========================================================================
    let activeSelfUpdateController = null;

    function isAllowedGitHubHttpsUrl(rawUrl) {
      try {
        const u = new URL(String(rawUrl || '').trim());
        if (u.protocol !== 'https:') return false;
        const host = u.hostname.toLowerCase();
        return (
          host === 'github.com' ||
          host === 'objects.githubusercontent.com' ||
          host === 'release-assets.githubusercontent.com' ||
          host === 'api.github.com'
        );
      } catch {
        return false;
      }
    }

    function downloadWithValidatedRedirects(initialUrl, destPartPath, onProgress, signal, redirectsLeft = 6) {
      return new Promise((resolve, reject) => {
        if (signal.aborted) {
          return reject(new Error('USER_CANCELED'));
        }
        if (!isAllowedGitHubHttpsUrl(initialUrl)) {
          return reject(new Error('허용되지 않은 업데이트 다운로드 URL입니다.'));
        }

        let settled = false;
        let out = null;
        let req = null;
        let resRef = null;

        const onSignalAbort = () => {
          try { req?.destroy(); } catch {}
          try { resRef?.destroy(); } catch {}
          try { out?.destroy(); } catch {}
          finishReject(new Error('USER_CANCELED'));
        };

        const cleanupListeners = () => {
          signal.removeEventListener('abort', onSignalAbort);
        };

        const finishResolve = (val) => {
          if (settled) return;
          settled = true;
          cleanupListeners();
          resolve(val);
        };

        const finishReject = (err) => {
          if (settled) return;
          settled = true;
          cleanupListeners();
          reject(err);
        };

        signal.addEventListener('abort', onSignalAbort, { once: true });

        req = https.get(
          initialUrl,
          {
            headers: {
              'User-Agent': `WinPurifyPro-AutoUpdater/${typeof app?.getVersion === 'function' ? app.getVersion() : '4.73.2'} (AhBiYout-all)`,
              Accept: 'application/octet-stream'
            },
            timeout: 60000
          },
          (res) => {
            resRef = res;
            const status = res.statusCode || 0;
            if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
              res.resume();
              cleanupListeners();
              if (redirectsLeft <= 0) {
                return finishReject(new Error('다운로드 리다이렉트 한도를 초과했습니다.'));
              }
              let nextUrl;
              try {
                nextUrl = new URL(res.headers.location, initialUrl).toString();
              } catch {
                return finishReject(new Error('잘못된 리다이렉트 경로입니다.'));
              }
              return downloadWithValidatedRedirects(nextUrl, destPartPath, onProgress, signal, redirectsLeft - 1)
                .then(finishResolve)
                .catch(finishReject);
            }

            if (status < 200 || status >= 300) {
              res.resume();
              return finishReject(new Error(`GitHub 다운로드 응답 오류 (HTTP ${status})`));
            }

            const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
            let receivedBytes = 0;
            let lastPercent = -1;
            out = fs.createWriteStream(destPartPath);

            res.on('data', (chunk) => {
              receivedBytes += chunk.length;
              const percent = totalBytes > 0 ? Math.min(100, Math.floor((receivedBytes * 100) / totalBytes)) : 0;
              if (percent !== lastPercent || totalBytes === 0) {
                lastPercent = percent;
                onProgress({ stage: 'Downloading', percent, receivedBytes, totalBytes });
              }
            });

            out.on('finish', () => {
              out.close(() => {
                if (signal.aborted) {
                  return finishReject(new Error('USER_CANCELED'));
                }
                finishResolve({ receivedBytes, totalBytes });
              });
            });

            out.on('error', (err) => {
              finishReject(err);
            });

            res.on('error', (err) => {
              try { out?.destroy(); } catch {}
              finishReject(err);
            });

            res.pipe(out);
          }
        );

        req.on('timeout', () => {
          req.destroy(new Error('다운로드 연결 시간 초과'));
        });
        req.on('error', (err) => {
          finishReject(err);
        });
      });
    }

    ipcMain.handle('cancel-self-update', async () => {
      if (activeSelfUpdateController) {
        try {
          activeSelfUpdateController.abort();
          return { success: true };
        } catch {
          return { success: false };
        }
      }
      return { success: false };
    });

    ipcMain.handle('execute-self-update', async (event, { downloadUrl, latestVersion, expectedSha256, autoRestart = true } = {}) => {
      if (!isAllowedGitHubHttpsUrl(downloadUrl)) {
        return { success: false, message: '신뢰할 수 있는 공식 GitHub HTTPS URL이 아닙니다.' };
      }
      if (activeSelfUpdateController) {
        return { success: false, message: '이미 셀프 업데이트 다운로드가 진행 중입니다.' };
      }

      const updateDir = path.resolve(os.tmpdir(), 'WinPurifyPro_Updates');
      if (!fs.existsSync(updateDir)) fs.mkdirSync(updateDir, { recursive: true });
      const safeVer = String(latestVersion || 'latest').replace(/[^a-zA-Z0-9.-]/g, '') || 'latest';
      const installerPath = path.resolve(updateDir, `WinPurifyPro-v${safeVer}-Setup.exe`);
      if (!installerPath.startsWith(updateDir + path.sep)) {
        return { success: false, message: '유효하지 않은 업데이트 저장 경로입니다.' };
      }
      const partPath = `${installerPath}.part`;

      const controller = new AbortController();
      activeSelfUpdateController = controller;

      const emitUpdateProgress = (payload) => {
        try {
          if (event?.sender && !event.sender.isDestroyed()) {
            event.sender.send('self-update-progress', payload);
          }
        } catch {}
      };

      try {
        try {
          for (const existing of fs.readdirSync(updateDir)) {
            if (/^WinPurifyPro-.*-Setup\.exe(\.part)?$/i.test(existing)) {
              const oldFile = path.resolve(updateDir, existing);
              if (oldFile !== installerPath) {
                try { fs.unlinkSync(oldFile); } catch {}
              }
            }
          }
        } catch {}
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
        emitUpdateProgress({ stage: 'Connecting', percent: 0, receivedBytes: 0, totalBytes: 0 });

        await downloadWithValidatedRedirects(
          downloadUrl,
          partPath,
          (p) => emitUpdateProgress(p),
          controller.signal
        );

        emitUpdateProgress({ stage: 'Verifying', percent: 100, receivedBytes: 0, totalBytes: 0 });

        const stat = fs.statSync(partPath);
        if (!stat || stat.size < 512 * 1024) {
          try { fs.unlinkSync(partPath); } catch {}
          return { success: false, message: `다운로드된 설치 파일 크기가 비정상입니다 (${stat?.size || 0} bytes).` };
        }

        const headerBuf = Buffer.alloc(2);
        const fd = fs.openSync(partPath, 'r');
        try {
          fs.readSync(fd, headerBuf, 0, 2, 0);
        } finally {
          fs.closeSync(fd);
        }
        if (headerBuf[0] !== 0x4d || headerBuf[1] !== 0x5a) {
          try { fs.unlinkSync(partPath); } catch {}
          return { success: false, message: '유효한 Windows 실행 파일(PE/MZ 헤더)이 아닙니다.' };
        }

        const actualSha256 = await new Promise((resolve, reject) => {
          const hash = crypto.createHash('sha256');
          const rs = fs.createReadStream(partPath);
          rs.on('data', (chunk) => hash.update(chunk));
          rs.on('end', () => resolve(hash.digest('hex').toLowerCase()));
          rs.on('error', reject);
        });

        if (expectedSha256 && String(expectedSha256).trim()) {
          const expected = String(expectedSha256).trim().toLowerCase();
          if (actualSha256 !== expected) {
            try { fs.unlinkSync(partPath); } catch {}
            return { success: false, message: 'SHA-256 무결성 검증에 실패하여 업데이트를 중단했습니다.' };
          }
        }

        fs.renameSync(partPath, installerPath);

        if (process.platform !== 'win32') {
          return {
            success: true,
            launchedInstaller: false,
            filePath: installerPath,
            sha256: actualSha256,
            message: '설치 패키지 다운로드 및 무결성 검증이 완료되었습니다. (Windows 환경에서만 자동 설치가 실행됩니다.)'
          };
        }

        const exeDir = path.dirname(process.execPath);
        const isInstalledEnv = fs.existsSync(path.join(exeDir, 'installed.tag')) || fs.existsSync(path.join(exeDir, 'unins000.exe'));
        const installerArgs = isInstalledEnv
          ? ['/SP-', '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CLOSEAPPLICATIONS', '/SELFUPDATE=1', `/DIR="${exeDir}"`, ...(autoRestart ? ['/AUTORUN=1'] : [])]
          : ['/CLOSEAPPLICATIONS', '/SELFUPDATE=1', ...(autoRestart ? ['/AUTORUN=1'] : [])];

        emitUpdateProgress({ stage: 'Installing', percent: 100, receivedBytes: stat.size, totalBytes: stat.size });

        const child = spawn(installerPath, installerArgs, {
          detached: true,
          stdio: 'ignore',
          windowsHide: false,
          windowsVerbatimArguments: true
        });
        child.unref();

        setTimeout(() => {
          try { app.quit(); } catch {}
        }, 450);

        return {
          success: true,
          launchedInstaller: true,
          usedSilentSelfUpdate: isInstalledEnv,
          filePath: installerPath,
          sha256: actualSha256,
          message: isInstalledEnv
            ? '무소음 셀프 업데이트가 시작되었습니다. 앱 종료 후 최신 버전으로 자동 교체됩니다.'
            : '설치 마법사가 시작되었습니다.'
        };
      } catch (err) {
        try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch {}
        if (err && err.message === 'USER_CANCELED') {
          return { success: false, canceled: true, message: '사용자가 업데이트 다운로드를 취소했습니다.' };
        }
        return { success: false, message: `셀프 업데이트 오류: ${err?.message || err}` };
      } finally {
        if (activeSelfUpdateController === controller) {
          activeSelfUpdateController = null;
        }
      }
    });
  }

  return {
    registerClusterIpcHandlers,
    readPersistedClusterKey,
    savePersistedClusterKey
  };
}

module.exports = { createVaultAndIpcHelpers };
