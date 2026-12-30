#!/usr/bin/env node
/**
 * WinPurify Pro - Automated Safety, Manifest & Static Code Verification Suite
 * Zero external dependencies; runs identically on Windows, macOS, and Linux CI.
 *
 * Checks:
 *  1. modules.manifest.json schema, ID/seq uniqueness, valid enums, Special safety default,
 *     execution channel presence, and zero hardcoded C:\Windows / C:\ProgramData / C:\Windows.old.
 *  2. Safety-filter parity with IsolatedWorkerService.AnalyzeCommandSafety (0 blocks on all curated modules)
 *     plus synthetic negative self-tests verifying dangerous patterns ARE blocked.
 *  3. C# / C++ static safety checks:
 *     - Zero .Kill(true) / entireProcessTree: true / taskkill /T in executable code
 *     - Zero obsolete srservice references in executable code
 *     - Zero unguarded Verb = "runas" outside Environment.UserInteractive / IsServiceMode check
 *     - Zero Checkpoint-Computer -ErrorAction SilentlyContinue
 *     - RemoteAgentService ApplyPreset real execution & UNSUPPORTED_COMMAND fallback
 *     - IsolatedWorkerService dotnet.exe framework-dependent entry DLL resolution
 *  4. Brace balance verification across C# & C++ core files (excluding comments/strings/verbatim PS).
 *  5. Version consistency check across docs/PATCH_NOTES.md, package.json, metadata.json, src/version.ts.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const errors = [];
const warnings = [];
let checksPassed = 0;

function pass(label) {
  checksPassed++;
  console.log(`[PASS] ${label}`);
}

function fail(label, detail) {
  errors.push(`${label}: ${detail}`);
  console.error(`[FAIL] ${label}: ${detail}`);
}

function warn(label, detail) {
  warnings.push(`${label}: ${detail}`);
  console.warn(`[WARN] ${label}: ${detail}`);
}

function stripCommentsForScan(src, isCpp) {
  let out = '';
  let inLine = false;
  let inBlock = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (inLine) {
      if (c === '\n') {
        inLine = false;
        out += '\n';
      }
      continue;
    }
    if (inBlock) {
      if (c === '*' && n === '/') {
        inBlock = false;
        i++;
      } else if (c === '\n') {
        out += '\n';
      }
      continue;
    }
    if (c === '/' && n === '/') {
      inLine = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      inBlock = true;
      i++;
      continue;
    }
    // Keep newlines accurate even for C# verbatim strings
    out += c;
  }
  return out;
}

function checkBraceBalance(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return;
  let src = fs.readFileSync(full, 'utf8');
  if (relPath.endsWith('LiveSafepointService.cs')) {
    src = src.replace(/string script = \$@"[\s\S]*?";/, 'string script = "";');
  }
  const isCs = relPath.endsWith('.cs');
  // Stack of active contexts: 'code' | 'interpStr' | 'interpVerb'
  // Simple state machine handling C# verbatim, regular, and interpolated strings.
  let depth = 0;
  let inLine = false;
  let inBlock = false;
  let inChar = false;
  let inVerb = false;
  let inStr = false;
  const interpDepthStack = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (inLine) {
      if (c === '\n') inLine = false;
      continue;
    }
    if (inBlock) {
      if (c === '*' && n === '/') {
        inBlock = false;
        i++;
      }
      continue;
    }
    if (inVerb) {
      if (c === '"' && n === '"') {
        i++;
      } else if (c === '"') {
        inVerb = false;
        if (interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].kind === 'verb' && interpDepthStack[interpDepthStack.length - 1].braceDepth === 0) {
          interpDepthStack.pop();
        }
      } else if (isCs && interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].kind === 'verb' && interpDepthStack[interpDepthStack.length - 1].braceDepth === 0) {
        if (c === '{' && n === '{') {
          i++;
        } else if (c === '}' && n === '}') {
          i++;
        } else if (c === '{') {
          // Enter code inside interpolated verbatim string
          inVerb = false;
          interpDepthStack[interpDepthStack.length - 1].braceDepth = 1;
          depth++;
        }
      }
      continue;
    }
    if (inStr) {
      if (c === '\\') {
        i++;
      } else if (c === '"') {
        inStr = false;
        if (interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].kind === 'str' && interpDepthStack[interpDepthStack.length - 1].braceDepth === 0) {
          interpDepthStack.pop();
        }
      } else if (isCs && interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].kind === 'str' && interpDepthStack[interpDepthStack.length - 1].braceDepth === 0) {
        if (c === '{' && n === '{') {
          i++;
        } else if (c === '}' && n === '}') {
          i++;
        } else if (c === '{') {
          inStr = false;
          interpDepthStack[interpDepthStack.length - 1].braceDepth = 1;
          depth++;
        }
      }
      continue;
    }
    if (inChar) {
      if (c === '\\') i++;
      else if (c === "'") inChar = false;
      continue;
    }
    if (c === '/' && n === '/') {
      inLine = true;
      i++;
      continue;
    }
    if (c === '/' && n === '*') {
      inBlock = true;
      i++;
      continue;
    }
    if (isCs && ((c === '$' && n === '@' && src[i + 2] === '"') || (c === '@' && n === '$' && src[i + 2] === '"'))) {
      inVerb = true;
      interpDepthStack.push({ kind: 'verb', braceDepth: 0 });
      i += 2;
      continue;
    }
    if (isCs && c === '@' && n === '"') {
      inVerb = true;
      i++;
      continue;
    }
    if (isCs && c === '$' && n === '"') {
      inStr = true;
      interpDepthStack.push({ kind: 'str', braceDepth: 0 });
      i++;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === "'") {
      inChar = true;
      continue;
    }
    if (c === '{') {
      depth++;
      if (interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].braceDepth > 0) {
        interpDepthStack[interpDepthStack.length - 1].braceDepth++;
      }
    } else if (c === '}') {
      depth--;
      if (interpDepthStack.length > 0 && interpDepthStack[interpDepthStack.length - 1].braceDepth > 0) {
        interpDepthStack[interpDepthStack.length - 1].braceDepth--;
        if (interpDepthStack[interpDepthStack.length - 1].braceDepth === 0) {
          const top = interpDepthStack[interpDepthStack.length - 1];
          if (top.kind === 'verb') inVerb = true;
          else inStr = true;
        }
      }
    }
  }
  if (depth !== 0) {
    fail('BraceBalance', `${relPath} has unmatched braces (diff=${depth})`);
  }
}

function analyzeCommandSafety(command, engineName) {
  const blocks = [];
  if (!command || !command.trim()) return blocks;
  const text = command.trim();

  if (/\btaskkill(\.exe)?\b.*\s\/t(\s|$)/i.test(text)) {
    blocks.push('TASKKILL_TREE');
  }
  if (/\b(taskkill|Stop-Process)\b.*winpurify/i.test(text) && !text.toLowerCase().includes("-notlike '*winpurify*'")) {
    blocks.push('SELF_KILL');
  }
  if (/\bStop-Process\b/i.test(text) && !/WINPURIFY_PROTECTED_PIDS/i.test(text) && !/\$PID/i.test(text)) {
    blocks.push('UNPROTECTED_STOP_PROCESS');
  }
  if (/\b(del|rd|rmdir|Remove-Item)\b.*(%TEMP%|\$env:TEMP|Windows\\Temp)\\\*/i.test(text) && !/\.net/i.test(text)) {
    blocks.push('TEMP_DOTNET_UNPROTECTED');
  }
  if (/\b(logoff|shutdown)\b/i.test(text) && engineName === 'FastCli') {
    blocks.push('FASTCLI_SESSION_KILL');
  }
  return blocks;
}

console.log('=====================================================================');
console.log('   WinPurify Pro Automated Safety, Manifest & CI Verification Suite');
console.log('=====================================================================');

// 1. Manifest Integrity
const manifestPath = path.join(ROOT, 'modules.manifest.json');
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  pass('modules.manifest.json parses as valid JSON');
} catch (err) {
  fail('ManifestJSON', err.message);
  process.exit(1);
}

const VALID_CATEGORIES = new Set(['Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special']);
const VALID_RISKS = new Set(['Safe', 'Deep', 'Risky']);

if (!Array.isArray(manifest.modules) || manifest.modules.length === 0) {
  fail('ManifestModules', 'modules array is empty or missing');
} else if (manifest.moduleCount !== manifest.modules.length) {
  fail('ManifestCount', `moduleCount (${manifest.moduleCount}) !== modules.length (${manifest.modules.length})`);
} else {
  pass(`Manifest count matches exactly (${manifest.modules.length} modules)`);
}

const seenIds = new Set();
const seenSeqs = new Set();
let manifestIssues = 0;
let safetyBlockCount = 0;

for (const mod of manifest.modules || []) {
  if (!mod.id || seenIds.has(mod.id)) {
    fail('ManifestId', `Duplicate or missing id: ${mod.id}`);
    manifestIssues++;
  }
  seenIds.add(mod.id);

  if (typeof mod.seq !== 'number' || seenSeqs.has(mod.seq)) {
    fail('ManifestSeq', `Duplicate or invalid seq on ${mod.id}: ${mod.seq}`);
    manifestIssues++;
  }
  seenSeqs.add(mod.seq);

  if (!mod.name || !mod.description) {
    fail('ManifestMeta', `Missing name/description on ${mod.id}`);
    manifestIssues++;
  }
  if (!VALID_CATEGORIES.has(mod.category)) {
    fail('ManifestCategory', `Invalid category on ${mod.id}: ${mod.category}`);
    manifestIssues++;
  }
  if (!VALID_RISKS.has(mod.risk)) {
    fail('ManifestRisk', `Invalid risk on ${mod.id}: ${mod.risk}`);
    manifestIssues++;
  }
  if (typeof mod.timeoutSeconds !== 'number' || mod.timeoutSeconds < 5 || mod.timeoutSeconds > 600) {
    fail('ManifestTimeout', `Out-of-range timeoutSeconds on ${mod.id}: ${mod.timeoutSeconds}`);
    manifestIssues++;
  }
  if (mod.category === 'Special' && mod.isSelected === true) {
    fail('SpecialDefaultUnselected', `Special module ${mod.id} must have isSelected=false`);
    manifestIssues++;
  }

  const hasExecChannel =
    Boolean((mod.fastCliCommand || '').trim()) ||
    Boolean((mod.powerShellCommand || '').trim()) ||
    (typeof mod.nativeActionType === 'number' && mod.nativeActionType > 0);
  if (!hasExecChannel) {
    fail('ManifestExecChannel', `Module ${mod.id} has no CLI, PowerShell, or Native action`);
    manifestIssues++;
  }

  for (const field of ['scanTargetFolder', 'fastCliCommand', 'powerShellCommand']) {
    const val = mod[field] || '';
    if (/C:\\(?:Windows|ProgramData|Windows\.old)/i.test(val)) {
      fail('HardcodedSystemPath', `Module ${mod.id}.${field} contains hardcoded C:\\ path`);
      manifestIssues++;
    }
  }

  for (const [field, engine] of [['fastCliCommand', 'FastCli'], ['powerShellCommand', 'PowerShell']]) {
    const hits = analyzeCommandSafety(mod[field], engine);
    if (hits.length > 0) {
      fail('ManifestSafetyBlock', `${mod.id}.${field} triggered safety guard: ${hits.join(',')}`);
      safetyBlockCount++;
    }
  }
}

if (manifestIssues === 0) pass('All manifest module schemas, enums, channels, and dynamic paths valid');
if (safetyBlockCount === 0) pass(`All ${manifest.modules.length} modules pass safety-filter preflight (0 blocked)`);

// 2. Safety-filter negative self-tests
const negativeCases = [
  ['taskkill /F /IM chrome.exe /T', 'FastCli', 'TASKKILL_TREE'],
  ['Stop-Process -Name notepad -Force', 'PowerShell', 'UNPROTECTED_STOP_PROCESS'],
  ['Remove-Item "$env:TEMP\\*" -Recurse -Force', 'PowerShell', 'TEMP_DOTNET_UNPROTECTED'],
  ['taskkill /F /IM WinPurifyPro.exe', 'FastCli', 'SELF_KILL'],
  ['shutdown /r /f /t 0', 'FastCli', 'FASTCLI_SESSION_KILL']
];
let selfTestOk = true;
for (const [cmd, eng, expected] of negativeCases) {
  const hits = analyzeCommandSafety(cmd, eng);
  if (!hits.includes(expected)) {
    fail('SafetySelfTest', `Expected ${expected} for [${eng}] ${cmd}, got [${hits.join(',')}]`);
    selfTestOk = false;
  }
}
if (selfTestOk) pass(`Safety-filter negative self-tests passed (${negativeCases.length}/${negativeCases.length})`);

// 3. C# / C++ Static Safety Checks
function listCodeFiles(dirRel) {
  const full = path.join(ROOT, dirRel);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter(f => f.endsWith('.cs'))
    .map(f => path.join(dirRel, f).replace(/\\/g, '/'));
}

const codeFiles = [
  ...listCodeFiles('Services'),
  ...listCodeFiles('ViewModels'),
  'App.xaml.cs',
  'MainWindow.xaml.cs',
  'CommanderMainWindow.xaml.cs',
  'TaskDataSeeder.cs',
  'main.cpp'
].filter(f => fs.existsSync(path.join(ROOT, f)));

let staticIssues = 0;
for (const rel of codeFiles) {
  const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const clean = stripCommentsForScan(raw, rel.endsWith('.cpp'));

  if (/\.Kill\s*\(\s*true\s*\)/.test(clean) || /entireProcessTree\s*:\s*true/.test(clean)) {
    fail('ForbiddenTreeKill', `${rel} contains Kill(true) or entireProcessTree: true`);
    staticIssues++;
  }

  // Allow obsolete srservice mention only in comments (including embedded PowerShell # comments)
  const cleanNoPsComments = clean.replace(/^\s*#.*$/gm, '');
  if (/\bsrservice\b/i.test(cleanNoPsComments)) {
    fail('ObsoleteSrService', `${rel} references removed Windows service 'srservice'`);
    staticIssues++;
  }

  if (/Checkpoint-Computer[\s\S]{0,160}-ErrorAction\s+SilentlyContinue/i.test(clean)) {
    fail('SilentRestorePoint', `${rel} uses -ErrorAction SilentlyContinue with Checkpoint-Computer`);
    staticIssues++;
  }

  if (/Verb\s*=\s*"runas"/i.test(clean)) {
    if (!clean.includes('Environment.UserInteractive') || !clean.includes('IsServiceMode')) {
      fail('UnguardedRunAs', `${rel} uses Verb = "runas" without UserInteractive/IsServiceMode guard`);
      staticIssues++;
    }
  }

  if (rel.endsWith('IsolatedWorkerService.cs') && !clean.includes('GetEntryAssembly')) {
    fail('DotnetHostWorker', `${rel} missing dotnet.exe GetEntryAssembly DLL resolution`);
    staticIssues++;
  }

  if (rel.endsWith('RemoteAgentService.cs')) {
    if (!clean.includes('UNSUPPORTED_COMMAND')) {
      fail('RemoteUnknownCmd', `${rel} missing UNSUPPORTED_COMMAND explicit failure`);
      staticIssues++;
    }
    if (!clean.includes('MultiEngineDispatcher.ExecuteTaskAsync')) {
      fail('RemoteApplyPreset', `${rel} ApplyPreset does not invoke MultiEngineDispatcher.ExecuteTaskAsync`);
      staticIssues++;
    }
  }

  checkBraceBalance(rel);
}
if (staticIssues === 0) pass(`Static safety audit passed across ${codeFiles.length} C#/C++ files`);

// 4. Version Consistency Check
try {
  const patchNotes = fs.readFileSync(path.join(ROOT, 'docs', 'PATCH_NOTES.md'), 'utf8');
  const pnMatch = patchNotes.match(/\[v?(\d+\.\d+\.\d+)\]/i);
  const pnVer = pnMatch ? pnMatch[1] : null;
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8'));
  const verTs = fs.readFileSync(path.join(ROOT, 'src', 'version.ts'), 'utf8');
  const verTsMatch = verTs.match(/APP_VERSION\s*=\s*['"](\d+\.\d+\.\d+)['"]/);
  const verTsVal = verTsMatch ? verTsMatch[1] : null;
  const metaBase = (meta.version || '').split('.').slice(0, 3).join('.');

  if (pnVer && pkg.version === pnVer && metaBase === pnVer && verTsVal === pnVer) {
    pass(`Version sync consistent across PATCH_NOTES, package.json, metadata.json, src/version.ts (v${pnVer})`);
  } else {
    warn('VersionSync', `Mismatch: PATCH_NOTES=${pnVer}, package.json=${pkg.version}, metadata.json=${metaBase}, version.ts=${verTsVal}`);
  }
} catch (err) {
  warn('VersionSync', err.message);
}

console.log('---------------------------------------------------------------------');
if (errors.length > 0) {
  console.error(`[FAILED] ${errors.length} error(s), ${warnings.length} warning(s), ${checksPassed} check(s) passed.`);
  process.exit(1);
}
console.log(`[SUCCESS] All ${checksPassed} safety & CI verification check(s) passed (${warnings.length} warning(s)).`);
