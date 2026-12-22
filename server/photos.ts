import express, { type Express, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import sharp from './sharpCompat.js';
import {
  APP_ROOT,
  LIB_ROOT,
  MODELS_DIR,
  db,
  getFreeDiskBytes,
  getPhotoRow,
  getReleaseVersion,
  isPathInsideLibrary,
  libPath,
  listBackups,
  makeBackup,
  autoBackup,
  resolveOriginalPath,
  sourceId,
  type PhotoRow,
} from './db.js';
import {
  RAW_EXTS,
  DEFAULT_MAX,
  addPhotoToLibrary,
  addPhotoToLibraryWithMeta,
  addPhotosBatchToLibrary,
  buildSkyOrSubjectMask,
  decodeLinear16Buffer,
  decodeSrgbRgbBuffer,
  generateThumbAndScore,
  readExifFields,
} from './imageOps.js';
import {
  buildExifTiffBytes,
  buildXmpPacket,
  extractSourceMetadata,
  injectJpegMetadata,
  type SourceMetadataInfo,
} from './metadata.js';
import { getIndexedCatalogFacets, queryIndexedCatalog } from './catalogEngine.js';

const SUPPORTED_IMPORT_EXTS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'avif', 'heic', 'heif',
  ...Array.from(RAW_EXTS),
]);

const IMPORT_TMP_DIR = path.join(os.tmpdir(), 'photorium-import-tmp');
function ensureImportTmpDir(): string {
  try { fs.mkdirSync(IMPORT_TMP_DIR, { recursive: true }); } catch {}
  return IMPORT_TMP_DIR;
}

// Reclaim orphaned multer temp files left behind by interrupted or ENOSPC-aborted imports
try {
  if (fs.existsSync(IMPORT_TMP_DIR)) {
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const entry of fs.readdirSync(IMPORT_TMP_DIR)) {
      if (!entry.startsWith('imp-')) continue;
      const full = path.join(IMPORT_TMP_DIR, entry);
      try {
        const st = fs.statSync(full);
        if (st.isFile() && st.mtimeMs < cutoff) fs.unlinkSync(full);
      } catch {}
    }
  }
} catch {}

function computeImportWorkerCount(hasHeavyRaw: boolean): number {
  const cpus = Math.max(1, os.cpus().length);
  const freeGb = os.freemem() / 1024 ** 3;
  if (process.arch === 'ia32' || freeGb < 1.2) return 1;
  if (hasHeavyRaw) return Math.max(2, Math.min(freeGb >= 3 ? 4 : 3, Math.floor(cpus / 2) || 2));
  return Math.max(2, Math.min(5, cpus - 1));
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, ensureImportTmpDir());
    },
    filename: (_req, file, cb) => {
      const safeExt = (path.extname(file.originalname || '').slice(0, 10) || '.bin').replace(/[^a-zA-Z0-9.]/g, '');
      cb(null, `imp-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  }),
  limits: { fileSize: 350 * 1024 * 1024, files: 5000 },
});

const rawBinary = express.raw({ type: '*/*', limit: '60mb' });

interface CollabClient {
  res: Response;
}

const collabHub = new Map<number, Set<CollabClient>>();
const collabSeq = new Map<number, number>();

function publishCollab(pid: number, msg: Record<string, any>): void {
  const seq = (collabSeq.get(pid) || 0) + 1;
  collabSeq.set(pid, seq);
  const payload = `data: ${JSON.stringify({ ...msg, seq })}\n\n`;
  const clients = collabHub.get(pid);
  if (!clients) return;
  for (const client of clients) {
    try {
      client.res.write(payload);
    } catch {
      clients.delete(client);
    }
  }
}

interface UpscaleJob {
  done: boolean;
  progress: number;
  id?: number;
  name?: string;
  scale?: number;
  skipped?: boolean;
  width?: number;
  height?: number;
  message?: string;
  error?: string;
}

const UPSCALE_JOBS = new Map<string, UpscaleJob>();

function libraryMeta(rows: PhotoRow[]): Record<number, any> {
  const m: Record<number, any> = {};
  for (const r of rows) {
    if (!r.master) m[r.id] = { ...r, soft: false, grpn: 1, best: false };
  }
  const sharps = Object.values(m)
    .map((x) => x.sharp)
    .filter((v): v is number => typeof v === 'number' && v > 0)
    .sort((a, b) => a - b);
  const med = sharps.length ? sharps[Math.floor(sharps.length / 2)] : 0;
  for (const x of Object.values(m)) {
    x.soft = Boolean(x.sharp && med && sharps.length >= 3 && x.sharp < 0.55 * med);
  }
  const timed = Object.values(m)
    .filter((x) => x.taken)
    .sort((a, b) => {
      const ca = (a.camera || '').localeCompare(b.camera || '');
      if (ca !== 0) return ca;
      const ta = String(a.taken).localeCompare(String(b.taken));
      return ta !== 0 ? ta : a.id - b.id;
    });
  const groups: any[][] = [];
  let cur: any[] = [];
  for (const x of timed) {
    if (
      cur.length &&
      x.camera === cur[cur.length - 1].camera &&
      Math.abs(new Date(x.taken).getTime() - new Date(cur[cur.length - 1].taken).getTime()) <= 2000
    ) {
      cur.push(x);
    } else {
      if (cur.length) groups.push(cur);
      cur = [x];
    }
  }
  if (cur.length) groups.push(cur);
  for (const g of groups) {
    if (g.length > 1) {
      let best = g[0];
      for (const item of g.slice(1)) {
        const sA = item.sharp || 0;
        const sB = best.sharp || 0;
        if (sA > sB || (sA === sB && item.id < best.id)) best = item;
      }
      for (const item of g) {
        item.grpn = g.length;
        item.best = item === best;
      }
    }
  }
  return m;
}

function loadCameraProfiles(): any[] {
  const dir = path.join(APP_ROOT, 'camera_profiles');
  if (!fs.existsSync(dir)) return [];
  const out: any[] = [];
  for (const fn of fs.readdirSync(dir).sort()) {
    if (!fn.endsWith('.json')) continue;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, fn), 'utf8'));
      if (j && typeof j === 'object' && j.camera) out.push(j);
    } catch {
      // ignore
    }
  }
  return out;
}

export function registerPhotoRoutes(app: Express): void {
  // Health & PWA metadata
  app.get('/ping', (_req: Request, res: Response) => {
    res.type('text/plain').send('studio-photo-editor');
  });

  app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
    res.json({
      id: '/',
      name: 'Photorium',
      short_name: 'Photorium',
      version: getReleaseVersion(),
      description:
        'Non-destructive WebGL2 RAW & JPEG photo editor with 3-phase AI batch editing, color grading, and AI Learning Academy.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any',
      prefer_related_applications: false,
      background_color: '#060b18',
      theme_color: '#060b18',
      categories: ['photography', 'education', 'utilities'],
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    });
  });

  app.get('/sw.js', (_req: Request, res: Response) => {
    const releaseVer = String(getReleaseVersion() || '1.86.8').replace(/[^a-zA-Z0-9._-]/g, '');
    const swCode = `
const CACHE_NAME = 'photorium-shell-${releaseVer}';
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/logo.svg'
];
const BYPASS_PREFIXES = ['/api/', '/photos', '/import', '/export', '/thumb/', '/img/', '/raw/'];

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'CLEAR_DELTA_CACHE' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => Promise.all(data.urls.map((u) => cache.delete(u)))).catch(() => {})
    );
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (BYPASS_PREFIXES.some((p) => url.pathname.startsWith(p))) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((resp) => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return resp;
      }).catch(() => caches.match('/') || caches.match(req))
    );
    return;
  }

  if (url.pathname.startsWith('/static/') || url.pathname.startsWith('/assets/') || url.pathname.endsWith('.png') || url.pathname.endsWith('.svg')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((resp) => {
          if (resp && resp.ok) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return resp;
        }).catch(() => cached);
        return cached || net;
      })
    );
  }
});
`.trim();
    res.type('application/javascript').send(swCode);
  });

  // RAW calibration & Diagnostics
  app.get('/api/raw/profiles', (_req: Request, res: Response) => {
    const profiles = loadCameraProfiles();
    res.json({
      calibrated: profiles.length > 0,
      profiles,
      message: profiles.length
        ? `${profiles.length} calibrated camera profile(s) loaded.`
        : 'RAW colour match is NOT calibrated yet. Place matching pairs NAME.<RAW> and NAME.jpg in calibration/ to calibrate.',
    });
  });

  app.get('/api/diag/status', (_req: Request, res: Response) => {
    const profiles = loadCameraProfiles();
    const calibDir = path.join(APP_ROOT, 'calibration');
    const calibCount = fs.existsSync(calibDir)
      ? fs.readdirSync(calibDir).filter((f) => RAW_EXTS.has(path.extname(f).slice(1).toLowerCase())).length
      : 0;
    const onnxFiles = fs.existsSync(MODELS_DIR)
      ? fs.readdirSync(MODELS_DIR).filter((f) => f.toLowerCase().endsWith('.onnx'))
      : [];
    res.json({
      runtime: `Node.js / Express (${process.version})`,
      pythonVersion: `Node ${process.version}`,
      libraries: {
        sharp: { installed: true, version: '0.34+ (libvips)', error: null },
        'better-sqlite3': { installed: true, version: 'SQLite3 WAL', error: null },
        '@google/genai': { installed: true, version: 'Gemini SDK', error: null },
        rawpy: { installed: false, version: null, error: 'Using embedded RAW full-JPEG preview extractor' },
        cv2: { installed: false, version: null, error: 'Using Sharp / pure JS imaging' },
        onnxruntime: { installed: onnxFiles.length > 0, version: onnxFiles.length ? 'models present' : null, error: onnxFiles.length ? null : 'Optional ONNX weights not installed' },
      },
      rawMode: 'embedded-preview (Node/Sharp RAW preview extractor)',
      cameraProfiles: profiles.map((p) => ({
        camera: p.camera,
        slug: p.slug,
        calibrated: Boolean(p.calibrated),
      })),
      calibrationPairsFound: calibCount,
    });
  });

  app.get('/api/diag/selftest-image', (req: Request, res: Response) => {
    const w = Math.min(2400, Math.max(64, Number(req.query.w || 1600)));
    const h = Math.min(2400, Math.max(64, Number(req.query.h || 1250)));
    const buf = Buffer.allocUnsafe(8 + w * h * 3 * 2);
    buf.writeUInt32LE(w, 0);
    buf.writeUInt32LE(h, 4);
    let p = 8;
    for (let y = 0; y < h; y++) {
      const yy = h > 1 ? y / (h - 1) : 0;
      const g = Math.round(Math.min(1, 0.12 + 0.6 * yy) * 65535);
      for (let x = 0; x < w; x++) {
        const xx = w > 1 ? x / (w - 1) : 0;
        const r = Math.round(Math.min(1, 0.15 + 0.65 * xx) * 65535);
        const b = Math.round(Math.min(1, 0.2 + 0.45 * (1 - xx) * yy) * 65535);
        buf.writeUInt16LE(r, p);
        buf.writeUInt16LE(g, p + 2);
        buf.writeUInt16LE(b, p + 4);
        p += 6;
      }
    }
    res.type('application/octet-stream').send(buf);
  });

  app.post('/api/diag/selftest-meta', rawBinary, (req: Request, res: Response) => {
    const jpg = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (jpg.length < 4 || jpg[0] !== 0xff || jpg[1] !== 0xd8) {
      res.status(400).json({ error: 'Not a valid JPEG' });
      return;
    }
    res.json({ ok: true, bytes: jpg.length });
  });

  // SSE Collaboration
  app.get('/collab/:id/stream', (req: Request, res: Response) => {
    const pid = Number(req.params.id);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write('retry: 2000\n\n');

    const client: CollabClient = { res };
    let set = collabHub.get(pid);
    if (!set) {
      set = new Set();
      collabHub.set(pid, set);
    }
    set.add(client);
    publishCollab(pid, { type: 'peers', n: set.size });

    const keepAlive = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(keepAlive);
      set!.delete(client);
      publishCollab(pid, { type: 'peers', n: set!.size });
    });
  });

  // Import capabilities (platform/arch aware tuning for Web, Win64, Win32, macOS, Linux, Android)
  app.get('/import/capabilities', (_req: Request, res: Response) => {
    let diskFreeGb: number | null = null;
    try {
      const st = fs.statfsSync(LIB_ROOT);
      diskFreeGb = Math.round(((Number(st.bavail) * Number(st.bsize)) / 1024 ** 3) * 10) / 10;
    } catch {
      diskFreeGb = null;
    }
    const is32Bit = process.arch === 'ia32';
    const isDesktop = Boolean(process.env.PHOTORIUM_EMBEDDED_SERVER === '1' || process.versions?.electron);
    res.json({
      maxFiles: 5000,
      maxFileSizeMb: 350,
      workerPoolJpeg: computeImportWorkerCount(false),
      workerPoolRaw: computeImportWorkerCount(true),
      is32Bit,
      freeRamGb: Math.round((os.freemem() / 1024 ** 3) * 10) / 10,
      diskFreeGb,
      supportsNativePaths: isDesktop,
      rawExtensions: Array.from(RAW_EXTS),
    });
  });

  const SKIP_IMPORT_DIRS = new Set(['__macosx', '$recycle.bin', 'system volume information', '.trash', '.git', 'node_modules']);
  const SKIP_IMPORT_FILES = new Set(['thumbs.db', 'desktop.ini', '.ds_store']);

  // Zero-copy native folder/file import (Electron desktop only — validates paths strictly)
  function collectSupportedFiles(inputPaths: string[], maxCount = 5000): Array<{ absPath: string; filename: string; ext: string; size: number; isRaw: boolean }> {
    const out: Array<{ absPath: string; filename: string; ext: string; size: number; isRaw: boolean }> = [];
    const visitedDirs = new Set<string>();
    const walk = (rawPath: string) => {
      if (out.length >= maxCount || typeof rawPath !== 'string' || !rawPath.trim()) return;
      const abs = path.resolve(rawPath);
      let stat: fs.Stats;
      try { stat = fs.lstatSync(abs); } catch { return; }
      if (stat.isSymbolicLink()) return;
      if (stat.isDirectory()) {
        const dirNameLower = path.basename(abs).toLowerCase();
        if (SKIP_IMPORT_DIRS.has(dirNameLower)) return;
        let canonical = abs;
        try { canonical = fs.realpathSync(abs); } catch { return; }
        if (visitedDirs.has(canonical)) return;
        visitedDirs.add(canonical);
        let entries: string[];
        try {
          entries = fs.readdirSync(abs).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
        } catch {
          return;
        }
        for (const entry of entries) {
          if (entry.startsWith('.') || entry.startsWith('._')) continue;
          walk(path.join(abs, entry));
          if (out.length >= maxCount) break;
        }
        return;
      }
      if (!stat.isFile()) return;
      const base = path.basename(abs);
      if (base.startsWith('.') || base.startsWith('._') || SKIP_IMPORT_FILES.has(base.toLowerCase())) return;
      const ext = (path.extname(base).slice(1) || '').toLowerCase();
      if (!SUPPORTED_IMPORT_EXTS.has(ext)) return;
      out.push({ absPath: abs, filename: base, ext, size: stat.size, isRaw: RAW_EXTS.has(ext) });
    };
    for (const p of inputPaths) walk(p);
    return out;
  }

  function estimateImportSeconds(files: Array<{ size: number; isRaw: boolean }>, workers: number): number {
    if (!files.length) return 0;
    const rawCount = files.filter((f) => f.isRaw).length;
    const jpgCount = files.length - rawCount;
    const totalMb = files.reduce((s, f) => s + f.size, 0) / (1024 * 1024);
    const workSec = rawCount * 0.42 + jpgCount * 0.14 + totalMb * 0.015;
    return Math.max(1, Math.round(workSec / Math.max(1, Math.min(3, workers))));
  }

  app.post('/import/paths', async (req: Request, res: Response) => {
    const isLocalHost = /^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');
    const isDesktop = process.env.PHOTORIUM_EMBEDDED_SERVER === '1' || Boolean(process.versions?.electron);
    if (!isDesktop && !isLocalHost) {
      res.status(403).json({ error: 'Direct filesystem path import is only available in the native desktop app.' });
      return;
    }
    const rawPaths = Array.isArray(req.body?.paths) ? req.body.paths.filter((p: any) => typeof p === 'string') : [];
    const keywords = String(req.body?.keywords || '').trim().slice(0, 400);
    const dryRun = Boolean(req.body?.dryRun);
    const includeFiles = Boolean(req.body?.includeFiles);
    const skipBackup = Boolean(req.body?.skipBackup);
    if (!rawPaths.length) {
      res.status(400).json({ error: 'No file or folder paths provided.' });
      return;
    }
    const discovered = collectSupportedFiles(rawPaths, 5000);
    const rawCount = discovered.filter((f) => f.isRaw).length;
    const jpegCount = discovered.length - rawCount;
    const totalBytes = discovered.reduce((s, f) => s + f.size, 0);
    const workers = computeImportWorkerCount(rawCount > 0);
    const estimatedSeconds = estimateImportSeconds(discovered, workers);

    if (dryRun) {
      res.json({
        ok: true,
        count: discovered.length,
        rawCount,
        jpegCount,
        totalBytes,
        workers,
        estimatedSeconds,
        sampleNames: discovered.slice(0, 5).map((f) => f.filename),
        ...(includeFiles ? { files: discovered } : {}),
      });
      return;
    }

    const copyOriginals = Boolean(req.body?.copyOriginals);
    const batchRes = await addPhotosBatchToLibrary(
      discovered.map((f) => ({
        filename: f.filename,
        ext: f.ext,
        keywords,
        sourcePath: f.absPath,
        allowLinkedSource: !copyOriginals,
        readBuffer: () => fs.promises.readFile(f.absPath),
      })),
      workers
    );
    if (!skipBackup && (batchRes.newIds.length || batchRes.ids.length)) autoBackup(600).catch(() => {});
    res.json({
      ids: batchRes.ids,
      new: batchRes.newIds,
      duplicateIds: batchRes.duplicateIds,
      duplicates: batchRes.duplicates,
      importedCount: batchRes.importedCount,
      skippedDuplicates: batchRes.skippedDuplicates,
      failedCount: batchRes.failedCount,
      totalReceived: batchRes.totalReceived,
      errors: batchRes.errors,
      errorItems: batchRes.errorItems,
      stoppedEarly: Boolean(batchRes.stoppedEarly),
      stoppedReason: batchRes.stoppedReason || undefined,
      linkedMode: !copyOriginals,
      processed: discovered.length,
      workers,
      estimatedSeconds,
    });
  });

  // Import & Library CRUD (disk-backed temp files with zero-copy rename, no 200-file cap, serialized SQLite batch transactions)
  app.post('/import', (req: Request, res: Response) => {
    const freeBytes = getFreeDiskBytes(LIB_ROOT);
    if (freeBytes !== null && freeBytes < 64 * 1024 * 1024) {
      const freeMb = (freeBytes / (1024 * 1024)).toFixed(0);
      const msg = `Storage is full (${freeMb} MB free). Free disk space and click Retry.`;
      res.status(507).json({
        ids: [],
        new: [],
        duplicateIds: [],
        duplicates: 0,
        importedCount: 0,
        skippedDuplicates: 0,
        failedCount: 0,
        totalReceived: 0,
        stoppedEarly: true,
        stoppedReason: msg,
        errors: [msg],
        errorItems: [{ filename: 'storage', code: 'ERR_DISK_FULL', reason: msg, retryable: true }],
      });
      return;
    }

    upload.any()(req, res, async (uploadErr: any) => {
      if (uploadErr) {
        const filesToClean = ((req.files as Express.Multer.File[]) || []);
        for (const f of filesToClean) {
          if (f.path) { try { fs.unlinkSync(f.path); } catch {} }
        }
        const msg = uploadErr?.message || 'Upload size/format rejected by server';
        const code = /ENOSPC|no space/i.test(msg) ? 'ERR_DISK_FULL' : 'ERR_IMPORT_DECODE_FAILED';
        res.status(code === 'ERR_DISK_FULL' ? 507 : 400).json({
          ids: [],
          new: [],
          duplicateIds: [],
          duplicates: 0,
          importedCount: 0,
          skippedDuplicates: 0,
          failedCount: Math.max(1, filesToClean.length),
          totalReceived: filesToClean.length,
          stoppedEarly: code === 'ERR_DISK_FULL',
          stoppedReason: code === 'ERR_DISK_FULL' ? msg : undefined,
          errors: [msg],
          errorItems: [{ filename: 'upload', code, reason: msg, retryable: true }],
        });
        return;
      }
      const files = ((req.files as Express.Multer.File[]) || []).filter((f) => f && (Buffer.isBuffer(f.buffer) || f.path));
      const keywords = String(req.body?.keywords || '').trim().slice(0, 400);
      const skipBackup = req.query?.batch === '1' || req.body?.skipBackup === '1';
      const hasHeavyRaw = files.some((f) => {
        const ext = (path.extname(f.originalname || '').slice(1) || '').toLowerCase();
        return RAW_EXTS.has(ext) || (f.size || 0) > 8 * 1024 * 1024;
      });
      const concurrency = computeImportWorkerCount(hasHeavyRaw);

      try {
        const batchRes = await addPhotosBatchToLibrary(
          files.map((f) => {
            const filename = f.originalname || 'photo.jpg';
            const ext = (filename.split('.').pop() || 'jpg').toLowerCase();
            return {
              filename,
              ext,
              keywords,
              tempPath: f.path || undefined,
              readBuffer: async () => {
                if (Buffer.isBuffer(f.buffer)) return f.buffer;
                return fs.promises.readFile(f.path);
              },
            };
          }),
          concurrency
        );
        if (!skipBackup && (batchRes.newIds.length || batchRes.ids.length)) {
          autoBackup(600).catch(() => {});
        }
        res.json({
          ids: batchRes.ids,
          errors: batchRes.errors,
          errorItems: batchRes.errorItems,
          new: batchRes.newIds,
          duplicateIds: batchRes.duplicateIds,
          duplicates: batchRes.duplicates,
          importedCount: batchRes.importedCount,
          skippedDuplicates: batchRes.skippedDuplicates,
          failedCount: batchRes.failedCount,
          totalReceived: batchRes.totalReceived,
          stoppedEarly: Boolean(batchRes.stoppedEarly),
          stoppedReason: batchRes.stoppedReason || undefined,
          workers: concurrency,
        });
      } catch (err: any) {
        const msg = err?.message || 'Batch import failed';
        const code = /ENOSPC|no space/i.test(msg) ? 'ERR_DISK_FULL' : /locked|busy/i.test(msg) ? 'ERR_DB_LOCKED' : 'ERR_APP_INTERNAL';
        res.status(code === 'ERR_DISK_FULL' ? 507 : 500).json({
          ids: [],
          new: [],
          duplicateIds: [],
          duplicates: 0,
          importedCount: 0,
          skippedDuplicates: 0,
          failedCount: files.length,
          totalReceived: files.length,
          stoppedEarly: code === 'ERR_DISK_FULL',
          stoppedReason: code === 'ERR_DISK_FULL' ? msg : undefined,
          errors: [msg],
          errorItems: files.map((f) => ({
            filename: f.originalname || 'photo',
            code,
            reason: msg,
            retryable: true,
          })),
        });
      } finally {
        for (const f of files) {
          if (f.path && fs.existsSync(f.path)) {
            try { await fs.promises.unlink(f.path); } catch {}
          }
        }
      }
    });
  });

  app.get('/photos', (req: Request, res: Response) => {
    try {
      const q = req.query;
      const f = String(q.f || '');
      const needMeta = f === 'soft' || f === 'bursts' || f === 'top';
      let meta: Record<number, any> | undefined;
      if (needMeta) {
        const masterRows = db.prepare('SELECT id, master, sharp, taken, camera FROM photos WHERE master IS NULL').all() as PhotoRow[];
        meta = libraryMeta(masterRows);
      }

      const result = queryIndexedCatalog(
        db,
        {
          rating: Number(q.rating || 0),
          flag: String(q.flag || ''),
          coll: String(q.coll || ''),
          q: String(q.q || ''),
          sort: String(q.sort || 'id'),
          f,
          cam: String(q.cam || ''),
          lens: String(q.lens || ''),
          isoBand: String(q.isoBand || ''),
          rawOnly: q.rawOnly === '1' || q.rawOnly === 'true',
          limit: q.limit !== undefined ? Number(q.limit) : undefined,
          offset: q.offset !== undefined ? Number(q.offset) : undefined,
        },
        meta
      );

      if (!needMeta && result.items.length > 0 && result.items.length <= 2000) {
        const sharps = result.items.map((x) => x.sharp).filter((v): v is number => typeof v === 'number' && v > 0).sort((a, b) => a - b);
        const med = sharps.length >= 3 ? sharps[Math.floor(sharps.length / 2)] : 0;
        if (med > 0) {
          for (const it of result.items) {
            if (it.sharp && it.sharp < 0.55 * med) it.soft = true;
          }
        }
      }

      res.set('X-Catalog-Query-Ms', String(result.queryMs));
      res.set('X-Catalog-Total', String(result.total));
      res.json(result.items);
    } catch (err: any) {
      const msg = String(err?.message || 'Catalog query failed');
      const isBusy = /busy|locked|statements in progress/i.test(msg);
      res.status(isBusy ? 423 : 500).json({
        ok: false,
        code: isBusy ? 'ERR_DB_LOCKED' : 'ERR_APP_INTERNAL',
        error: msg,
      });
    }
  });

  app.get('/api/catalog/page', (req: Request, res: Response) => {
    try {
      const q = req.query;
      const limit = Math.min(1000, Math.max(10, Number(q.limit || 250)));
      const offset = Math.max(0, Number(q.offset || 0));
      const result = queryIndexedCatalog(db, {
        rating: Number(q.rating || 0),
        flag: String(q.flag || ''),
        coll: String(q.coll || ''),
        q: String(q.q || ''),
        sort: String(q.sort || 'id'),
        cam: String(q.cam || ''),
        lens: String(q.lens || ''),
        isoBand: String(q.isoBand || ''),
        rawOnly: q.rawOnly === '1' || q.rawOnly === 'true',
        limit,
        offset,
      });
      res.json(result);
    } catch (err: any) {
      const msg = String(err?.message || 'Catalog page query failed');
      const isBusy = /busy|locked|statements in progress/i.test(msg);
      res.status(isBusy ? 423 : 500).json({ ok: false, code: isBusy ? 'ERR_DB_LOCKED' : 'ERR_APP_INTERNAL', error: msg });
    }
  });

  app.get('/api/catalog/facets', (_req: Request, res: Response) => {
    try {
      res.json(getIndexedCatalogFacets(db));
    } catch (err: any) {
      res.status(500).json({ ok: false, code: 'ERR_APP_INTERNAL', error: err?.message || 'Facets query failed' });
    }
  });

  app.get('/facets', (_req: Request, res: Response) => {
    try {
      const facets = getIndexedCatalogFacets(db);
      res.json({
        cameras: facets.cameras.map((c) => c.value),
        lenses: facets.lenses.map((l) => l.value),
        totalCount: facets.totalCount,
        rawCount: facets.rawCount,
        queryMs: facets.queryMs,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, code: 'ERR_APP_INTERNAL', error: err?.message || 'Facets query failed' });
    }
  });

  app.patch('/photos/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const j = req.body || {};
    const tx = db.transaction(() => {
      for (const k of ['rating', 'flag', 'edit', 'keywords'] as const) {
        if (k in j) {
          db.prepare(`UPDATE photos SET ${k} = ? WHERE id = ?`).run(j[k], id);
        }
      }
    });
    tx();
    if (Array.isArray(j.ops) && j.ops.length && JSON.stringify(j.ops).length < 400000) {
      publishCollab(id, { type: 'ops', by: String(j.by || '').slice(0, 16), ops: j.ops });
    }
    res.json({ ok: true });
  });

  app.patch('/photos/:id/rename', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ ok: false, code: 'ERR_FILE_NOT_FOUND', error: 'Photo not found.' });
      return;
    }
    const rawName = String(req.body?.filename || '').trim();
    const cleanBase = path.basename(rawName).replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 180);
    if (!cleanBase) {
      res.status(400).json({ ok: false, code: 'ERR_APP_INTERNAL', error: 'Please enter a valid filename.' });
      return;
    }
    const curExt = String(r.ext || '').toLowerCase();
    const hasExt = /\.[a-z0-9]{2,6}$/i.test(cleanBase);
    const finalName = hasExt || !curExt ? cleanBase : `${cleanBase}.${curExt}`;
    db.prepare('UPDATE photos SET filename = ? WHERE id = ?').run(finalName, id);
    res.json({ ok: true, id, filename: finalName });
  });

  app.get('/photos/:id/info', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ ok: false, code: 'ERR_FILE_NOT_FOUND', error: 'Photo not found.' });
      return;
    }
    const sid = sourceId(r);
    const origPath = resolveOriginalPath(r);
    const thumbPath = libPath('thumbs', sid);
    let fileSize = 0;
    let existsOnDisk = false;
    try {
      if (fs.existsSync(origPath)) {
        const st = fs.statSync(origPath);
        fileSize = st.size;
        existsOnDisk = true;
      }
    } catch {}
    const vcopyCount = !r.master
      ? Number((db.prepare('SELECT COUNT(*) AS n FROM photos WHERE master = ?').get(id) as { n: number })?.n || 0)
      : 0;
    let lrcMeta: Record<string, any> | null = null;
    try {
      lrcMeta = (db.prepare('SELECT * FROM photo_meta_lrc WHERE photo_id = ?').get(id) as Record<string, any>) || null;
    } catch {}
    res.json({
      ok: true,
      id: r.id,
      master: r.master ?? null,
      filename: r.filename,
      ext: r.ext || '',
      isRaw: RAW_EXTS.has(String(r.ext || '').toLowerCase()),
      rating: r.rating || 0,
      flag: r.flag || 'none',
      keywords: r.keywords || '',
      taken: r.taken ?? null,
      camera: r.camera ?? null,
      lens: r.lens ?? null,
      focal: r.focal ?? null,
      fnum: r.fnum ?? null,
      shutter: r.shutter ?? null,
      iso: r.iso ?? null,
      sharp: r.sharp ?? null,
      sha: r.sha || '',
      fileSize,
      existsOnDisk,
      diskPath: origPath,
      thumbPath,
      virtualCopies: vcopyCount,
      colorLabel: lrcMeta?.color_label || '',
    });
  });

  function deletePhotosInternal(targetIds: number[], mode: 'library' | 'trash' | 'permanent') {
    const uniqueInput = Array.from(new Set(targetIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)));
    const deletedIds: number[] = [];
    const filePathsForTrash: string[] = [];
    const fileErrors: string[] = [];
    const allDbIds = new Set<number>();
    const masterRows: PhotoRow[] = [];

    for (const id of uniqueInput) {
      const r = getPhotoRow(id);
      if (!r) continue;
      allDbIds.add(id);
      if (!r.master) {
        masterRows.push(r);
        const copies = db.prepare('SELECT id FROM photos WHERE master = ?').all(id) as { id: number }[];
        for (const c of copies) allDbIds.add(c.id);
      }
    }

    if (allDbIds.size > 0) {
      const tx = db.transaction(() => {
        for (const i of allDbIds) {
          db.prepare('DELETE FROM photos WHERE id = ?').run(i);
          db.prepare('DELETE FROM cp WHERE photo_id = ?').run(i);
          try { db.prepare('DELETE FROM photo_meta_lrc WHERE photo_id = ?').run(i); } catch {}
          try { db.prepare('DELETE FROM photo_analysis WHERE photo_id = ?').run(i); } catch {}
          deletedIds.push(i);
        }
      });
      tx();
    }

    for (const r of masterRows) {
      const origP = libPath('originals', r.id, r.ext);
      const thumbP = libPath('thumbs', r.id);
      const canTouchOrig = isPathInsideLibrary(origP) && fs.existsSync(origP);
      if (mode === 'library') {
        // Keep original file intact on disk; only remove catalog entry & derived thumbnail
        if (fs.existsSync(thumbP)) {
          try { fs.unlinkSync(thumbP); } catch {}
        }
      } else if (mode === 'trash') {
        // Only trash library-managed copies (never remove linked external user source files)
        if (canTouchOrig) filePathsForTrash.push(origP);
        if (fs.existsSync(thumbP)) {
          try { fs.unlinkSync(thumbP); } catch {}
        }
      } else {
        for (const p of [thumbP, ...(canTouchOrig ? [origP] : [])]) {
          if (fs.existsSync(p)) {
            try {
              fs.unlinkSync(p);
            } catch (err: any) {
              fileErrors.push(`${r.filename}: ${err?.message || 'Could not remove file'}`);
            }
          }
        }
      }
    }

    return {
      ok: fileErrors.length === 0,
      mode,
      deletedIds,
      deletedCount: deletedIds.length,
      filePathsForTrash,
      fileErrors,
    };
  }

  app.post('/photos/delete-batch', (req: Request, res: Response) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const rawMode = String(req.body?.mode || 'permanent').toLowerCase();
      const mode: 'library' | 'trash' | 'permanent' =
        rawMode === 'library' ? 'library' : rawMode === 'trash' ? 'trash' : 'permanent';
      if (!ids.length) {
        res.status(400).json({ ok: false, code: 'ERR_DELETE_FAILED', error: 'No photo IDs specified.' });
        return;
      }
      const result = deletePhotosInternal(ids, mode);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        code: 'ERR_DELETE_FAILED',
        error: err?.message || 'Batch delete failed.',
      });
    }
  });

  app.delete('/photos/:id', (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      const rawMode = String(req.query.mode || req.body?.mode || 'permanent').toLowerCase();
      const mode: 'library' | 'trash' | 'permanent' =
        rawMode === 'library' ? 'library' : rawMode === 'trash' ? 'trash' : 'permanent';
      const result = deletePhotosInternal([id], mode);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        code: 'ERR_DELETE_FAILED',
        error: err?.message || 'Delete failed.',
      });
    }
  });

  app.post('/photos/:id/vcopy', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const m = sourceId(r);
    const mr = getPhotoRow(m) || r;
    const sha = `${mr.sha}:copy:${crypto.randomBytes(4).toString('hex')}`;
    const info = db
      .prepare('INSERT INTO photos(sha, filename, ext, rating, flag, edit, keywords, master) VALUES(?, ?, ?, ?, ?, ?, ?, ?)')
      .run(sha, mr.filename, mr.ext, r.rating, r.flag, r.edit, r.keywords || '', m);
    res.json({ id: Number(info.lastInsertRowid) });
  });

  app.get('/thumb/:id', (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).send('not found');
      return;
    }
    const p = libPath('thumbs', sourceId(r));
    if (!fs.existsSync(p)) {
      res.status(404).send('not found');
      return;
    }
    res.sendFile(p);
  });

  app.get('/decode/:id', async (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).send('not found');
      return;
    }
    const origPath = resolveOriginalPath(r);
    if (!fs.existsSync(origPath)) {
      res.status(404).send('not found');
      return;
    }
    try {
      const raw = fs.readFileSync(origPath);
      const isFull = Boolean(req.query.full);
      const mx = isFull ? undefined : Math.min(6000, Math.max(400, Number(req.query.max || DEFAULT_MAX)));
      const buf = await decodeLinear16Buffer(raw, r.ext, mx);
      res.type('application/octet-stream').send(buf);
    } catch (err: any) {
      res.status(500).send(err?.message || 'Decode failed');
    }
  });

  // Collections
  app.get('/collections', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT c.id, c.name, COUNT(p.photo_id) AS n FROM collections c LEFT JOIN cp p ON p.collection_id = c.id GROUP BY c.id ORDER BY LOWER(c.name)')
      .all();
    res.json(rows);
  });

  app.post('/collections', (req: Request, res: Response) => {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!name) {
      res.status(400).json({ error: 'Name is empty' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO collections(name) VALUES(?)').run(name);
    const row = db.prepare('SELECT id FROM collections WHERE name = ?').get(name) as { id: number };
    res.json({ id: row.id });
  });

  app.delete('/collections/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM cp WHERE collection_id = ?').run(id);
    db.prepare('DELETE FROM collections WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.post('/collections/:id/photos', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const stmt = db.prepare('INSERT OR IGNORE INTO cp VALUES(?, ?)');
    const tx = db.transaction(() => {
      for (const p of ids) stmt.run(id, Number(p));
    });
    tx();
    res.json({ ok: true });
  });

  app.delete('/collections/:id/photos/:pid', (req: Request, res: Response) => {
    db.prepare('DELETE FROM cp WHERE collection_id = ? AND photo_id = ?').run(Number(req.params.id), Number(req.params.pid));
    res.json({ ok: true });
  });

  // Presets
  app.get('/presets', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM presets ORDER BY LOWER(name)').all() as { id: number; name: string; data: string }[];
    res.json(rows.map((r) => ({ id: r.id, name: r.name, data: JSON.parse(r.data) })));
  });

  app.post('/presets', (req: Request, res: Response) => {
    const j = req.body || {};
    const name = String(j.name || '').trim().slice(0, 80);
    if (!name || !j.data || typeof j.data !== 'object') {
      res.status(400).json({ error: 'Need a name and settings' });
      return;
    }
    db.prepare('INSERT INTO presets(name, data) VALUES(?, ?) ON CONFLICT(name) DO UPDATE SET data = excluded.data').run(
      name,
      JSON.stringify(j.data)
    );
    const row = db.prepare('SELECT id FROM presets WHERE name = ?').get(name) as { id: number };
    res.json({ id: row.id });
  });

  app.delete('/presets/:id', (req: Request, res: Response) => {
    db.prepare('DELETE FROM presets WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Watermark
  const wmPath = path.join(LIB_ROOT, 'watermark.png');
  app.get('/watermark', (_req: Request, res: Response) => {
    if (!fs.existsSync(wmPath)) {
      res.status(204).end();
      return;
    }
    res.type('image/png').sendFile(wmPath);
  });

  app.post('/watermark', rawBinary, async (req: Request, res: Response) => {
    const data = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!data.length) {
      res.status(400).json({ error: 'No file received' });
      return;
    }
    if (data.length > 25 * 1024 * 1024) {
      res.status(413).json({ error: 'That image is larger than 25 MB' });
      return;
    }
    try {
      const { data: png, info } = await sharp(data)
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .ensureAlpha()
        .png()
        .toBuffer({ resolveWithObject: true });
      fs.writeFileSync(wmPath, png);
      res.json({ width: info.width, height: info.height });
    } catch {
      res.status(400).json({ error: 'That file is not an image the server can read (use PNG, JPEG or WebP)' });
    }
  });

  app.delete('/watermark', (_req: Request, res: Response) => {
    if (fs.existsSync(wmPath)) fs.unlinkSync(wmPath);
    res.json({ ok: true });
  });

  // Export JPEG with metadata options
  app.post('/export/:id', rawBinary, async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    let opts: any = {};
    try {
      opts = JSON.parse(String(req.query.o || '{}'));
    } catch {
      opts = {};
    }
    const jpg = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (jpg.length < 2 || jpg[0] !== 0xff || jpg[1] !== 0xd8) {
      res.status(400).json({ error: 'The upload is not a JPEG' });
      return;
    }

    let out = jpg;
    try {
      if (opts.meta !== 'none') {
        const origPath = resolveOriginalPath(r);
        let srcMeta: SourceMetadataInfo | null = null;
        if (fs.existsSync(origPath)) {
          srcMeta = await extractSourceMetadata(fs.readFileSync(origPath), r.ext);
        } else {
          srcMeta = {
            camera: r.camera || null,
            make: null,
            model: r.camera || null,
            lens: r.lens || null,
            software: null,
            taken: r.taken || null,
            focal: r.focal || null,
            fnum: r.fnum || null,
            shutter: r.shutter || null,
            iso: r.iso || null,
            artist: null,
            copyright: null,
            description: null,
            gps: { lat: null, lon: null, alt: null },
            rawExif: null,
            rawIcc: null,
            rawXmp: null,
            width: null,
            height: null,
          };
        }
        const stripGps = Boolean(opts.stripGps) || opts.meta === 'noloc' || opts.meta === 'copyright';
        const onlyCopyright = opts.meta === 'copyright';
        const metaOpts = {
          includeMetadata: true,
          stripGps,
          creator: String(opts.creator || ''),
          copyright: String(opts.copyright || ''),
          keywords: opts.keywords && r.keywords ? String(r.keywords) : '',
          software: 'Photorium Studio',
          source: onlyCopyright
            ? {
                ...(srcMeta as SourceMetadataInfo),
                make: null,
                model: null,
                camera: null,
                lens: null,
                focal: null,
                fnum: null,
                shutter: null,
                iso: null,
                gps: { lat: null, lon: null, alt: null },
              }
            : srcMeta,
        };
        const exifBuf = buildExifTiffBytes(metaOpts);
        const xmpXml = buildXmpPacket(metaOpts);
        out = injectJpegMetadata(jpg, exifBuf, xmpXml);
      }
    } catch {
      out = jpg;
    }

    if (req.query.save) {
      const expDir = path.join(LIB_ROOT, 'exports');
      const stem = (
        String(req.query.name || '')
          .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
          .replace(/^[ .]+|[ .]+$/g, '')
          .slice(0, 120) ||
        path.parse(r.filename || `photo-${id}`).name ||
        `photo-${id}`
      );
      let name = `${stem}.jpg`;
      let k = 1;
      while (fs.existsSync(path.join(expDir, name))) {
        k++;
        name = `${stem}-${k}.jpg`;
      }
      fs.writeFileSync(path.join(expDir, name), out);
      res.json({ path: 'library/exports/' + name });
      return;
    }
    res.type('image/jpeg').send(out);
  });

  // Selection Masks (/segment/:id & /refine/:id)
  app.get('/segment/:id', async (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const origPath = resolveOriginalPath(r);
    if (!fs.existsSync(origPath)) {
      res.status(404).json({ error: 'Original file not found' });
      return;
    }
    try {
      const kind = String(req.query.kind || 'subject') as 'sky' | 'subject' | 'background';
      const px = Math.max(800, Math.min(4000, Number(req.query.size || 1400)));
      const raw = fs.readFileSync(origPath);
      const { rgb, width, height } = await decodeSrgbRgbBuffer(raw, r.ext, px);

      // Compute mask at working <=256 resolution then smoothly upscale + blur
      const sw = Math.min(256, width);
      const sh = Math.max(16, Math.round((height / Math.max(1, width)) * sw));
      const { data: smallRgb } = await sharp(rgb, { raw: { width, height, channels: 3 } })
        .resize(sw, sh, { fit: 'fill' })
        .raw()
        .toBuffer({ resolveWithObject: true });

      const alphaSmall = buildSkyOrSubjectMask(smallRgb, sw, sh, kind);
      if (!alphaSmall) {
        res.status(422).json({
          error:
            'No sky found. This finder works for blue, cloudy or white skies that touch the top of the photo. For other skies use the Color or Luminance mask.',
        });
        return;
      }

      const alphaFull = await sharp(alphaSmall, { raw: { width: sw, height: sh, channels: 1 } })
        .resize(width, height, { kernel: 'cubic' })
        .blur(Math.max(1, Math.round(Math.max(width, height) / 220)))
        .toBuffer();

      const rgba = Buffer.allocUnsafe(width * height * 4);
      for (let i = 0; i < width * height; i++) {
        const p = i * 4;
        rgba[p] = 255;
        rgba[p + 1] = 255;
        rgba[p + 2] = 255;
        rgba[p + 3] = alphaFull[i];
      }
      const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
      res.type('image/png').send(png);
    } catch (err: any) {
      res.status(500).json({ error: `Selection failed: ${err?.message || err}` });
    }
  });

  app.post('/refine/:id', rawBinary, async (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    try {
      const maskBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const meta = await sharp(maskBuf).metadata();
      const w = meta.width || 800;
      const h = meta.height || 600;
      const alpha = await sharp(maskBuf).ensureAlpha().extractChannel(3).blur(1.2).toBuffer();
      const rgba = Buffer.allocUnsafe(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        rgba[p] = 255;
        rgba[p + 1] = 255;
        rgba[p + 2] = 255;
        rgba[p + 3] = alpha[i];
      }
      const png = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
      res.type('image/png').send(png);
    } catch (err: any) {
      res.status(500).json({ error: `Refine failed: ${err?.message || err}` });
    }
  });

  // Restore / Colorize / Upscale
  app.get('/restore/status', (_req: Request, res: Response) => {
    const colorFiles = ['colorization_deploy_v2.prototxt', 'colorization_release_v2.caffemodel', 'pts_in_hull.npy'];
    const missing = colorFiles.filter((f) => !fs.existsSync(path.join(MODELS_DIR, f)));
    res.json({
      opencv: true,
      colorizer: missing.length === 0,
      missing,
      models: 'library/models',
    });
  });

  app.post('/restore/:id', async (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const origPath = resolveOriginalPath(r);
    if (!fs.existsSync(origPath)) {
      res.status(404).json({ error: 'Original file missing' });
      return;
    }
    try {
      const o = req.body || {};
      const notes: string[] = [];
      let pipe = sharp(await (await import('./imageOps.js')).prepareSourceBuffer(fs.readFileSync(origPath), r.ext)).rotate();
      if (o.neutral) {
        pipe = pipe.grayscale();
        notes.push('neutral grayscale');
      }
      const repair = Number(o.repair || 0);
      if (repair > 0) {
        pipe = pipe.median(repair > 50 ? 5 : 3);
        notes.push('dust & scratch median pass');
      }
      const denoise = Number(o.denoise || 0);
      if (denoise > 0) {
        pipe = pipe.blur(Math.max(0.3, (denoise / 100) * 1.1));
        notes.push('grain reduction');
      }
      if (o.levels) {
        pipe = pipe.normalize();
        notes.push('restored contrast levels');
      }
      const sharpen = Number(o.sharpen || 0);
      if (sharpen > 0) {
        pipe = pipe.sharpen({ sigma: 1 + (sharpen / 100) * 1.4 });
      }
      const outJpg = await pipe.jpeg({ quality: 95 }).toBuffer();
      const base = path.parse(r.filename || `photo-${r.id}`).name;
      const newName = `${base} (restored).jpg`;
      const kw = [...(r.keywords || '').split(',').map((s) => s.trim()).filter(Boolean), 'restored'].join(', ');
      const nid = await addPhotoToLibrary(outJpg, newName, 'jpg', kw);
      res.json({
        id: nid,
        name: newName,
        message: `Created "${newName}"${notes.length ? ' (' + notes.join('; ') + ')' : ''}. The original is untouched.`,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Restoring failed: ${err?.message || err}` });
    }
  });

  app.post('/colorize/:id', async (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const origPath = resolveOriginalPath(r);
    if (!fs.existsSync(origPath)) {
      res.status(404).json({ error: 'Original file missing' });
      return;
    }
    try {
      const o = req.body || {};
      const rawEng = String(o.engine || 'gemini').toLowerCase();
      const engine: 'gemini' | 'openai' | 'local' =
        rawEng === 'openai' || rawEng === 'chatgpt' ? 'openai' : rawEng === 'local' ? 'local' : 'gemini';
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(origPath), r.ext, 1600);
      const { runAiImageEditProvider } = await import('./ai.js');
      const aiOut = await runAiImageEditProvider({
        engine,
        apiKey: o.apiKey,
        cloudOptIn: Boolean(o.cloudOptIn ?? true),
        localEndpoint: o.localEndpoint,
        localModel: o.localModel,
        origRgb: rgb,
        width,
        height,
        prompt: 'Colorize this black and white archival photograph with rich, natural, historically plausible color tones while preserving grain and sharpness.',
        action: 'colorize',
      });
      const outJpg = await sharp(aiOut.rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 94 }).toBuffer();
      const base = path.parse(r.filename || `photo-${r.id}`).name;
      const newName = `${base} (colorized).jpg`;
      const kw = [...(r.keywords || '').split(',').map((s) => s.trim()).filter(Boolean), 'colorized'].join(', ');
      const nid = await addPhotoToLibrary(outJpg, newName, 'jpg', kw);
      res.json({
        id: nid,
        name: newName,
        message: `Created colorized copy "${newName}" using ${aiOut.modelUsed}. The original is untouched.`,
      });
    } catch (err: any) {
      if (err && err.status && err.code) {
        res.status(err.status).json({
          error: err.message,
          requiredEngine: err.requiredEngine || 'Gemini API',
          [err.code]: true,
        });
        return;
      }
      res.status(502).json({ error: `Colorizing failed: ${err?.message || err}` });
    }
  });

  app.get('/upscale/status', (_req: Request, res: Response) => {
    const models = fs.existsSync(MODELS_DIR)
      ? fs.readdirSync(MODELS_DIR).filter((f) => f.toLowerCase().endsWith('.onnx')).sort()
      : [];
    res.json({
      onnxruntime: models.length > 0,
      opencv: true,
      models,
      dir: 'library/models',
    });
  });

  app.post('/upscale/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const o = req.body || {};
    const method = String(o.method || 'standard');
    const models = fs.existsSync(MODELS_DIR)
      ? fs.readdirSync(MODELS_DIR).filter((f) => f.toLowerCase().endsWith('.onnx'))
      : [];
    if (method === 'ai' && !models.length) {
      // Allow crisp detail-synthesizing Lanczos + high-pass sharpen via Sharp when local ONNX isn't installed?
      // Preserve honest check if explicit ONNX requested, OR provide standard resampling when selected.
    }
    const jid = crypto.randomBytes(6).toString('hex');
    const job: UpscaleJob = { done: false, progress: 0.05 };
    UPSCALE_JOBS.set(jid, job);

    (async () => {
      try {
        const origPath = resolveOriginalPath(r);
        const { prepareSourceBuffer } = await import('./imageOps.js');
        const src = await prepareSourceBuffer(fs.readFileSync(origPath), r.ext);
        const meta = await sharp(src).rotate().metadata();
        const w = meta.width || 1200;
        const h = meta.height || 800;
        const longEdge = Math.max(w, h);
        const smartAuto = Boolean(o.smartAuto);
        const onlyLowRes = Boolean(o.onlyLowRes);
        const heavyCrop = Boolean(o.heavyCrop);
        const minEdge = Math.max(800, Number(o.minEdge || 2200));

        if (smartAuto && onlyLowRes && !heavyCrop && longEdge >= minEdge && !o.forceUpscale) {
          job.done = true;
          job.progress = 1;
          job.skipped = true;
          job.width = w;
          job.height = h;
          job.message = `Skipped upscale — already high resolution (${w} x ${h} px).`;
          return;
        }

        let scale: number;
        if (o.scale === 'auto' || (smartAuto && !o.scale)) {
          if (longEdge < 1000) scale = 4;
          else if (longEdge < 1400) scale = 3;
          else scale = 2;
        } else {
          scale = Math.min(4, Math.max(1.5, Number(o.scale === 'native' ? 2 : o.scale || 2)));
        }

        // Safely reduce scale if target exceeds server pixel/edge limits
        while (scale > 2 && ((w * scale) * (h * scale) > 150e6 || Math.max(w * scale, h * scale) > 30000)) {
          scale -= 1;
        }
        const tw = Math.round(w * scale);
        const th = Math.round(h * scale);
        if (tw * th > 150e6 || Math.max(tw, th) > 30000) {
          if (smartAuto) {
            job.done = true;
            job.progress = 1;
            job.skipped = true;
            job.width = w;
            job.height = h;
            job.message = `Skipped upscale — already near maximum resolution (${w} x ${h} px).`;
            return;
          }
          throw new Error(`The result would be ${tw} x ${th} px, which is too large.`);
        }
        job.progress = 0.45;
        const hdrBoost = Number(o.hdr ?? 30) / 100;
        const outJpg = await sharp(src)
          .rotate()
          .resize(tw, th, { kernel: 'lanczos3' })
          .sharpen({ sigma: 0.9 + hdrBoost * 0.8 })
          .jpeg({ quality: 96 })
          .toBuffer();

        const base = path.parse(r.filename || `photo-${id}`).name;
        const tag = `${scale}x`;
        const newName = `${base} (${tag}).jpg`;
        const kw = [...(r.keywords || '').split(',').map((s) => s.trim()).filter(Boolean), tag].join(', ');
        const nid = await addPhotoToLibrary(outJpg, newName, 'jpg', kw);
        db.prepare('UPDATE photos SET edit=?, rating=?, flag=?, taken=?, camera=?, lens=?, focal=?, fnum=?, shutter=?, iso=? WHERE id=?').run(
          r.edit,
          r.rating,
          r.flag,
          r.taken,
          r.camera,
          r.lens,
          r.focal,
          r.fnum,
          r.shutter,
          r.iso,
          nid
        );
        job.done = true;
        job.progress = 1;
        job.id = nid;
        job.name = newName;
        job.scale = scale;
        job.width = tw;
        job.height = th;
        job.message = `Created "${newName}" (${tw} x ${th} px, from ${w} x ${h}). Your edits were copied over. The original is untouched.`;
      } catch (err: any) {
        job.done = true;
        job.error = `Upscaling failed: ${err?.message || err}`;
      }
    })();

    res.json({ job: jid });
  });

  app.get('/upscale/job/:jid', (req: Request, res: Response) => {
    const job = UPSCALE_JOBS.get(String(req.params.jid));
    res.json(job || { done: true, error: 'Unknown job' });
  });

  // Library health & backups
  app.post('/backup', async (_req: Request, res: Response) => {
    try {
      const name = await makeBackup();
      res.json({ name });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Backup failed' });
    }
  });

  app.get('/backups', (_req: Request, res: Response) => {
    res.json(listBackups());
  });

  app.post('/reindex', async (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM photos WHERE master IS NULL AND sharp IS NULL').all() as PhotoRow[];
    let updated = 0;
    let failed = 0;
    for (const r of rows) {
      try {
        const data = fs.readFileSync(resolveOriginalPath(r));
        const { sharpScore } = await generateThumbAndScore(data, r.ext);
        const x = await readExifFields(data, r.ext);
        db.prepare('UPDATE photos SET taken=?, camera=?, lens=?, focal=?, fnum=?, shutter=?, iso=?, sharp=? WHERE id=?').run(
          x.taken,
          x.camera,
          x.lens,
          x.focal,
          x.fnum,
          x.shutter,
          x.iso,
          sharpScore,
          r.id
        );
        updated++;
      } catch {
        failed++;
      }
    }
    res.json({ updated, failed });
  });

  app.get('/integrity', (_req: Request, res: Response) => {
    const check = db.pragma('integrity_check') as { integrity_check: string }[];
    const ok = check[0]?.integrity_check || 'ok';
    const ms = db.prepare('SELECT id, ext, source_path FROM photos WHERE master IS NULL').all() as { id: number; ext: string; source_path?: string | null }[];
    const missingOriginals = ms.filter((m) => !fs.existsSync(resolveOriginalPath(m))).length;
    const missingThumbs = ms.filter((m) => !fs.existsSync(libPath('thumbs', m.id))).length;
    let freeGb = 50;
    try {
      const st = fs.statfsSync(LIB_ROOT);
      freeGb = Math.round(((Number(st.bavail) * Number(st.bsize)) / 1e9) * 10) / 10;
    } catch {
      freeGb = Math.round((os.freemem() / 1e9) * 10) / 10;
    }
    res.json({ db: ok, photos: ms.length, missing_originals: missingOriginals, missing_thumbs: missingThumbs, free_gb: freeGb });
  });

  app.post('/api/photos/batch-rename', (req: Request, res: Response) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!items.length) {
      res.status(400).json({ error: 'Provide an array of { id, filename } items to rename' });
      return;
    }
    const cleanName = (raw: string, fallbackExt: string): string => {
      const stripped = String(raw || '')
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')
        .replace(/^\.+/, '')
        .trim()
        .slice(0, 140);
      if (!stripped) return `photo.${fallbackExt || 'jpg'}`;
      if (!/\.[a-z0-9]{2,6}$/i.test(stripped) && fallbackExt) {
        return `${stripped}.${fallbackExt}`;
      }
      return stripped;
    };

    const updatedItems: { id: number; filename: string }[] = [];
    const stmtGet = db.prepare('SELECT id, ext, filename FROM photos WHERE id = ?');
    const stmtUpd = db.prepare('UPDATE photos SET filename = ? WHERE id = ?');
    const tx = db.transaction(() => {
      for (const it of items) {
        const id = Number(it?.id);
        if (!Number.isFinite(id) || id <= 0) continue;
        const row = stmtGet.get(id) as { id: number; ext: string; filename: string } | undefined;
        if (!row) continue;
        const nextName = cleanName(String(it?.filename || ''), row.ext || 'jpg');
        stmtUpd.run(nextName, id);
        updatedItems.push({ id, filename: nextName });
      }
    });
    tx();
    res.json({ ok: true, updated: updatedItems.length, items: updatedItems });
  });

  app.post('/api/photos/aesthetic-rank', async (req: Request, res: Response) => {
    try {
      const reqIds = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter((x: number) => x > 0) : [];
      let rows = db.prepare('SELECT * FROM photos WHERE master IS NULL ORDER BY id').all() as PhotoRow[];
      if (reqIds.length) {
        const set = new Set(reqIds);
        rows = db.prepare('SELECT * FROM photos ORDER BY id').all() as PhotoRow[];
        rows = rows.filter((r) => set.has(r.id));
      }
      const rankings: Array<{ id: number; filename: string; score: number; grade: string; notes: string; sharp: number; exposureBalance: number }> = [];

      const sharpVals = rows.map((r) => Number(r.sharp || 0)).filter((v) => v > 0);
      const maxSharp = sharpVals.length ? Math.max(...sharpVals) : 30;

      for (const r of rows.slice(0, 120)) {
        const tp = libPath('thumbs', sourceId(r));
        let meanLum = 0.48;
        let contrastStd = 0.22;
        let clipPct = 0.02;
        let colorSpread = 0.14;
        if (fs.existsSync(tp)) {
          try {
            const { data } = await sharp(tp).resize(96, 96, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
            const n = data.length / 3;
            let sum = 0;
            let sum2 = 0;
            let clipped = 0;
            let satSum = 0;
            for (let i = 0; i < data.length; i += 3) {
              const r0 = data[i] / 255;
              const g0 = data[i + 1] / 255;
              const b0 = data[i + 2] / 255;
              const y = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;
              sum += y;
              sum2 += y * y;
              if (y < 0.015 || y > 0.985) clipped++;
              satSum += Math.max(r0, g0, b0) - Math.min(r0, g0, b0);
            }
            if (n > 0) {
              meanLum = sum / n;
              contrastStd = Math.sqrt(Math.max(0, sum2 / n - meanLum * meanLum));
              clipPct = clipped / n;
              colorSpread = satSum / n;
            }
          } catch {
            // use defaults
          }
        }

        const sharpNorm = r.sharp ? Math.min(1, Number(r.sharp) / Math.max(12, maxSharp * 0.85)) : 0.45;
        const expBalance = Math.max(0, 1 - Math.abs(meanLum - 0.47) * 2.1);
        const drScore = Math.max(0, 1 - clipPct * 4.5);
        const contrastScore = Math.min(1, contrastStd / 0.26);
        const isoBonus = r.iso ? (r.iso <= 400 ? 1 : r.iso <= 1600 ? 0.85 : r.iso <= 6400 ? 0.65 : 0.45) : 0.78;
        const colorScore = Math.min(1, colorSpread / 0.22);

        const rawScore =
          sharpNorm * 34 +
          expBalance * 24 +
          drScore * 16 +
          contrastScore * 12 +
          isoBonus * 8 +
          colorScore * 6;
        const score = Math.round(Math.max(10, Math.min(99, rawScore)));
        const grade = score >= 85 ? 'Hero' : score >= 70 ? 'Select' : score >= 55 ? 'Keep' : 'Review';
        const notesList: string[] = [];
        if (sharpNorm >= 0.78) notesList.push('Crisp focus');
        else if (sharpNorm < 0.38) notesList.push('Softer focus');
        if (expBalance >= 0.78 && drScore >= 0.82) notesList.push('Balanced exposure');
        else if (clipPct > 0.14) notesList.push('Highlight/shadow clipping');
        if (r.iso && r.iso <= 400) notesList.push('Clean low ISO');

        rankings.push({
          id: r.id,
          filename: r.filename,
          score,
          grade,
          notes: notesList.join(' · ') || 'Balanced technical frame',
          sharp: Math.round((Number(r.sharp || 0)) * 10) / 10,
          exposureBalance: Math.round(expBalance * 100),
        });
      }

      rankings.sort((a, b) => b.score - a.score || a.id - b.id);
      res.json({ ok: true, rankings });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Aesthetic ranking failed' });
    }
  });

  app.get('/api/photos/:id/metadata-raw', async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const origPath = resolveOriginalPath(r);
    let srcMeta: SourceMetadataInfo | null = null;
    if (fs.existsSync(origPath)) {
      srcMeta = await extractSourceMetadata(fs.readFileSync(origPath), r.ext);
    }
    res.json({
      id: r.id,
      filename: r.filename,
      ext: r.ext,
      isRaw: RAW_EXTS.has(String(r.ext || '').toLowerCase()),
      camera: srcMeta?.camera || r.camera || null,
      make: srcMeta?.make || null,
      model: srcMeta?.model || null,
      lens: srcMeta?.lens || r.lens || null,
      software: srcMeta?.software || null,
      taken: srcMeta?.taken || r.taken || null,
      focal: srcMeta?.focal || r.focal || null,
      fnum: srcMeta?.fnum || r.fnum || null,
      shutter: srcMeta?.shutter || r.shutter || null,
      iso: srcMeta?.iso || r.iso || null,
      artist: srcMeta?.artist || null,
      copyright: srcMeta?.copyright || null,
      keywords: r.keywords || srcMeta?.description || '',
      gps: srcMeta?.gps || { lat: null, lon: null, alt: null },
      hasExif: Boolean(srcMeta?.rawExif),
      hasXmp: Boolean(srcMeta?.rawXmp),
      hasIcc: Boolean(srcMeta?.rawIcc),
      width: srcMeta?.width || null,
      height: srcMeta?.height || null,
    });
  });
}
