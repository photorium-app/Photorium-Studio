import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';

const ROOT = process.cwd();
const STAMP_PATH = path.join(ROOT, '.version-stamp.json');
const RELEASES_PATH = path.join(ROOT, 'releases.json');
const PUBLIC_RELEASES_PATH = path.join(ROOT, 'public', 'static', 'data', 'releases.json');
const PKG_PATH = path.join(ROOT, 'package.json');
const VERSION_PATH = path.join(ROOT, 'VERSION');
const INDEX_PATH = path.join(ROOT, 'index.html');
const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md');
const TAURI_CONF_PATH = path.join(ROOT, 'src-tauri', 'tauri.conf.json');
const CARGO_TOML_PATH = path.join(ROOT, 'src-tauri', 'Cargo.toml');
const FB_BRIDGE_SRC = path.join(ROOT, 'src', 'firebase-bridge.ts');
const FB_BRIDGE_OUT = path.join(ROOT, 'public', 'static', 'js', '14-firebase-bridge.js');

const args = new Set(process.argv.slice(2));
const forceBump = args.has('--bump');
const useMinorBump = args.has('--minor');
const stampOnly = args.has('--stamp');

function rebuildFirebaseClassicBridge() {
  if (!fs.existsSync(FB_BRIDGE_SRC)) return;
  try {
    try {
      const req = createRequire(path.join(ROOT, 'package.json'));
      const esbuildMod = req('esbuild');
      if (esbuildMod && typeof esbuildMod.buildSync === 'function') {
        esbuildMod.buildSync({
          entryPoints: [FB_BRIDGE_SRC],
          bundle: true,
          format: 'iife',
          minify: true,
          outfile: FB_BRIDGE_OUT,
        });
        console.log('[sync] Rebuilt public/static/js/14-firebase-bridge.js from src/firebase-bridge.ts');
        return;
      }
    } catch {
      // fallback to CLI binary lookup below
    }
    const localEsbuild = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild');
    if (!fs.existsSync(localEsbuild)) return;
    execFileSync(
      localEsbuild,
      [FB_BRIDGE_SRC, '--bundle', '--format=iife', '--minify', `--outfile=${FB_BRIDGE_OUT}`],
      { cwd: ROOT, stdio: 'pipe', shell: process.platform === 'win32' }
    );
    console.log('[sync] Rebuilt public/static/js/14-firebase-bridge.js from src/firebase-bridge.ts');
  } catch (err) {
    console.warn('[sync] Warning: Could not rebuild 14-firebase-bridge.js via esbuild:', err?.message || err);
  }
}

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name === 'target' || e.name === 'library' || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(full, out);
    else out.push(full);
  }
  return out;
}

function computeSourceFingerprint() {
  const hash = crypto.createHash('sha256');
  const tracked = [
    ...collectFiles(path.join(ROOT, 'src')),
    ...collectFiles(path.join(ROOT, 'server')),
    ...collectFiles(path.join(ROOT, 'public', 'static', 'js')),
    ...collectFiles(path.join(ROOT, 'public', 'static', 'css')),
    ...collectFiles(path.join(ROOT, 'src-tauri')),
    ...collectFiles(path.join(ROOT, 'electron')),
    path.join(ROOT, 'electron-builder.yml'),
    path.join(ROOT, 'capacitor.config.ts'),
    INDEX_PATH,
    CHANGELOG_PATH,
  ].filter((p) => fs.existsSync(p));

  for (const f of tracked) {
    hash.update(path.relative(ROOT, f));
    hash.update('\0');
    hash.update(fs.readFileSync(f));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function bumpPatchVersion(ver) {
  const parts = String(ver || '1.0.0')
    .trim()
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const maj = parts[0] || 1;
  const min = parts[1] || 0;
  const pat = (parts[2] || 0) + 1;
  return `${maj}.${min}.${pat}`;
}

function bumpMinorVersion(ver) {
  const parts = String(ver || '1.0.0')
    .trim()
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const maj = parts[0] || 1;
  const min = (parts[1] || 0) + 1;
  return `${maj}.${min}.0`;
}

function parseTopChangelogNotes() {
  if (!fs.existsSync(CHANGELOG_PATH)) return null;
  const raw = fs.readFileSync(CHANGELOG_PATH, 'utf8');
  const match = raw.match(/^##\s+([^\n]+)\n([\s\S]*?)(?=\n##\s+|\n---|$)/m);
  if (!match) return null;
  const heading = match[1].trim();
  const body = match[2];
  const bullets = [];
  for (const line of body.split('\n')) {
    const m = line.match(/^\s*-\s+(?:\*\*([^*]+)\*\*:?\s*)?(.+)$/);
    if (m) {
      const txt = `${m[1] ? m[1].replace(/:$/, '') + ': ' : ''}${m[2]}`.replace(/\*\*|\`/g, '').trim();
      if (txt) bullets.push(txt);
    }
  }
  return {
    title: heading.replace(/^Part\s+\d+\s+[—-]\s*/i, '').trim() || heading,
    bullets: bullets.slice(0, 6),
  };
}

function run() {
  rebuildFirebaseClassicBridge();
  const fingerprint = computeSourceFingerprint();
  let prevStamp = null;
  if (fs.existsSync(STAMP_PATH)) {
    try {
      prevStamp = JSON.parse(fs.readFileSync(STAMP_PATH, 'utf8'));
    } catch {
      prevStamp = null;
    }
  }

  let pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  let releasesData = fs.existsSync(RELEASES_PATH)
    ? JSON.parse(fs.readFileSync(RELEASES_PATH, 'utf8'))
    : { currentVersion: pkg.version || '1.3.0', releases: [] };

  let currentVersion = String(releasesData.currentVersion || pkg.version || '1.86.6').trim();
  const changedSinceStamp = prevStamp && prevStamp.fingerprint && prevStamp.fingerprint !== fingerprint;
  const alreadyManuallyBumped = prevStamp && prevStamp.version && prevStamp.version !== currentVersion;
  const shouldBump = !stampOnly && (forceBump || (changedSinceStamp && !alreadyManuallyBumped));

  if (shouldBump) {
    currentVersion = useMinorBump ? bumpMinorVersion(currentVersion) : bumpPatchVersion(currentVersion);
    const parsed = parseTopChangelogNotes();
    const today = new Date().toISOString().slice(0, 10);
    const existingIdx = releasesData.releases.findIndex((r) => r.version === currentVersion);
    const entry = {
      version: currentVersion,
      date: today,
      title: (parsed && parsed.title) || `Photorium Studio v${currentVersion} Update`,
      highlights:
        (parsed && parsed.bullets.length ? parsed.bullets.slice(0, 3) : null) || [
          `Updated studio build to v${currentVersion} with latest performance & UI refinements.`,
        ],
      improvements: parsed && parsed.bullets.length > 3 ? parsed.bullets.slice(3, 6) : [],
      fixes: ['Stability, render responsiveness, and release-sync verification.'],
    };
    if (existingIdx >= 0) releasesData.releases[existingIdx] = entry;
    else releasesData.releases.unshift(entry);
    releasesData.currentVersion = currentVersion;
    console.log(`[version] Auto-incremented Photorium release -> v${currentVersion}`);
  } else {
    releasesData.currentVersion = currentVersion;
    console.log(`[version] Synced Photorium release v${currentVersion}`);
  }

  pkg.version = currentVersion;
  fs.writeFileSync(PKG_PATH, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  fs.writeFileSync(VERSION_PATH, currentVersion + '\n', 'utf8');

  const LOCK_PATH = path.join(ROOT, 'package-lock.json');
  if (fs.existsSync(LOCK_PATH)) {
    try {
      const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'));
      let lockDirty = false;
      if (lock.version !== currentVersion) { lock.version = currentVersion; lockDirty = true; }
      if (lock.packages && lock.packages[''] && lock.packages[''].version !== currentVersion) {
        lock.packages[''].version = currentVersion;
        lockDirty = true;
      }
      if (lockDirty) fs.writeFileSync(LOCK_PATH, JSON.stringify(lock, null, 2) + '\n', 'utf8');
    } catch {}
  }

  if (fs.existsSync(TAURI_CONF_PATH)) {
    try {
      const tc = JSON.parse(fs.readFileSync(TAURI_CONF_PATH, 'utf8'));
      if (tc.version !== currentVersion) {
        tc.version = currentVersion;
        fs.writeFileSync(TAURI_CONF_PATH, JSON.stringify(tc, null, 2) + '\n', 'utf8');
      }
    } catch {}
  }

  if (fs.existsSync(CARGO_TOML_PATH)) {
    try {
      const toml = fs.readFileSync(CARGO_TOML_PATH, 'utf8');
      const nextToml = toml.replace(/^(version\s*=\s*")[^"]+(")/m, `$1${currentVersion}$2`);
      if (nextToml !== toml) fs.writeFileSync(CARGO_TOML_PATH, nextToml, 'utf8');
    } catch {}
  }

  fs.mkdirSync(path.dirname(PUBLIC_RELEASES_PATH), { recursive: true });
  const relJson = JSON.stringify(releasesData, null, 2) + '\n';
  fs.writeFileSync(RELEASES_PATH, relJson, 'utf8');
  fs.writeFileSync(PUBLIC_RELEASES_PATH, relJson, 'utf8');

  if (fs.existsSync(INDEX_PATH)) {
    const html = fs.readFileSync(INDEX_PATH, 'utf8');
    const updatedHtml = html.replace(/"softwareVersion"\s*:\s*"[^"]*"/, `"softwareVersion":"${currentVersion}"`);
    if (updatedHtml !== html) fs.writeFileSync(INDEX_PATH, updatedHtml, 'utf8');
  }

  const finalFingerprint = computeSourceFingerprint();
  fs.writeFileSync(
    STAMP_PATH,
    JSON.stringify({ version: currentVersion, fingerprint: finalFingerprint, stampedAt: new Date().toISOString() }, null, 2) + '\n',
    'utf8',
  );
}

run();
