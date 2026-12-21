import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const INCLUDE_ROOTS = [
  'dist',
  'dist-server',
  'public/static',
  'public/assets',
  'public/legal',
  'public/store',
  'electron',
];
const INCLUDE_EXACT = [
  'VERSION',
  'package.json',
  'releases.json',
  'firebase-applet-config.json',
  'firestore.rules',
  'public/pricing.html',
  'public/client-share.html',
  'public/landing.html',
  'public/sw.js',
  'public/manifest.webmanifest',
  'public/logo.svg',
  'public/icon-192.png',
  'public/icon-512.png',
  'public/icon-maskable-512.png',
  'public/apple-touch-icon.png',
];

const EXCLUDE_SEGMENTS = new Set([
  'node_modules',
  'library',
  'download',
  'target',
  '.git',
  'dist-native',
  'android',
  'src-tauri',
]);

function isExcludedRelPath(rel) {
  const norm = rel.replace(/\\/g, '/');
  if (!norm || norm.startsWith('library/') || norm.endsWith('.db') || norm.endsWith('.db-wal') || norm.endsWith('.db-shm')) {
    return true;
  }
  if (norm === 'public/static/data/delta-manifest.json') return true;
  if (/(^|\/)(aistudio\/|eval_findings_|eval_report_|.*\.log$)/i.test(norm)) return true;
  if (/^\.env/.test(path.basename(norm)) || norm === '.photorium-trial-ledger.json') return true;
  const parts = norm.split('/');
  return parts.some((p) => EXCLUDE_SEGMENTS.has(p));
}

function collectFiles(absDir, list = []) {
  if (!fs.existsSync(absDir)) return list;
  const entries = fs.readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    if (EXCLUDE_SEGMENTS.has(e.name)) continue;
    const full = path.join(absDir, e.name);
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    if (isExcludedRelPath(rel)) continue;
    if (e.isDirectory()) collectFiles(full, list);
    else if (e.isFile()) list.push(rel);
  }
  return list;
}

function sha256File(absPath) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(absPath));
  return h.digest('hex');
}

function readReleaseMetadata() {
  let version = '1.86.6';
  try {
    if (fs.existsSync(path.join(ROOT, 'VERSION'))) {
      version = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim() || version;
    } else if (fs.existsSync(path.join(ROOT, 'package.json'))) {
      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
      if (pkg?.version) version = String(pkg.version).trim();
    }
  } catch {}

  let releaseNotes = [];
  let releaseTitle = `Photorium Studio v${version}`;
  try {
    const relPath = path.join(ROOT, 'releases.json');
    if (fs.existsSync(relPath)) {
      const rj = JSON.parse(fs.readFileSync(relPath, 'utf8'));
      const entry = Array.isArray(rj.releases)
        ? rj.releases.find((r) => String(r.version) === version) || rj.releases[0]
        : null;
      if (entry) {
        if (entry.title) releaseTitle = String(entry.title);
        releaseNotes = [
          ...(Array.isArray(entry.highlights) ? entry.highlights : []),
          ...(Array.isArray(entry.improvements) ? entry.improvements.slice(0, 2) : []),
        ];
      }
    }
  } catch {}

  return { version, releaseTitle, releaseNotes };
}

export function buildDeltaManifest() {
  const { version, releaseTitle, releaseNotes } = readReleaseMetadata();
  const relSet = new Set();

  for (const r of INCLUDE_ROOTS) {
    collectFiles(path.join(ROOT, r)).forEach((f) => relSet.add(f));
  }
  for (const exact of INCLUDE_EXACT) {
    const full = path.join(ROOT, exact);
    if (fs.existsSync(full) && fs.statSync(full).isFile() && !isExcludedRelPath(exact)) {
      relSet.add(exact.replace(/\\/g, '/'));
    }
  }

  const files = {};
  let totalBytes = 0;
  let fileCount = 0;
  for (const rel of Array.from(relSet).sort()) {
    const abs = path.join(ROOT, rel);
    const stat = fs.statSync(abs);
    const sha256 = sha256File(abs);
    const nativeCritical =
      rel.startsWith('electron/') ||
      /\.(node|dll|dylib|so(\..*)?)$/i.test(rel);
    files[rel] = {
      sha256,
      size: stat.size,
      nativeCritical,
    };
    totalBytes += stat.size;
    fileCount++;
  }

  const manifest = {
    schema: 1,
    app: 'Photorium Studio',
    version,
    title: releaseTitle,
    releaseNotes,
    generatedAt: new Date().toISOString(),
    fileCount,
    totalBytes,
    preservedUserPaths: [
      'library/',
      'library/library.db',
      '.photorium-trial-ledger.json',
      '.env',
    ],
    files,
  };

  const outJson = JSON.stringify(manifest, null, 2) + '\n';
  const publicOut = path.join(ROOT, 'public', 'static', 'data', 'delta-manifest.json');
  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, outJson, 'utf8');

  const distDataOut = path.join(ROOT, 'dist', 'static', 'data', 'delta-manifest.json');
  if (fs.existsSync(path.join(ROOT, 'dist'))) {
    fs.mkdirSync(path.dirname(distDataOut), { recursive: true });
    fs.writeFileSync(distDataOut, outJson, 'utf8');
  }

  const nativeOut = path.join(ROOT, 'dist-native', 'delta-manifest.json');
  if (fs.existsSync(path.join(ROOT, 'dist-native')) || process.argv.includes('--with-native')) {
    fs.mkdirSync(path.dirname(nativeOut), { recursive: true });
    fs.writeFileSync(nativeOut, outJson, 'utf8');
  }

  console.log(`[delta] Generated delta-manifest.json for v${version} (${fileCount} files, ${(totalBytes / 1048576).toFixed(2)} MB)`);
  return manifest;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('generate-delta-manifest.mjs')) {
  buildDeltaManifest();
}
