import express, { type Express, type Request, type Response } from 'express';
import { ZipArchive } from 'archiver';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import sharp from './sharpCompat.js';
import { CLOUD_VAULT_DIR, PUBLIC_DIR, db, getPhotoRow, libPath, resolveOriginalPath, sourceId } from './db.js';
import { getLicenseSecret, verifyFirebaseIdToken } from './defender.js';
import {
  RAW_EXTS,
  addPhotoToLibraryWithMeta,
  parseExifFromMetadata,
  prepareSourceBuffer,
} from './imageOps.js';
import { extractFirebaseTokenHeader, readAuthAndTrial } from './publish.js';

const DEFAULT_CLOUD_QUOTA_BYTES = 15 * 1024 * 1024 * 1024; // 15 GB per account
const SIGNED_URL_TTL_MS = 6 * 3600 * 1000; // 6 hours
const SHARE_UNLOCK_TTL_MS = 12 * 3600 * 1000; // 12 hours
const SAFE_OWNER_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_CLOUD_ID_RE = /^cld_[a-f0-9]{16,64}$/;
const SAFE_SHARE_ID_RE = /^sh_[a-zA-Z0-9_-]{8,120}$/;
const SAFE_SHA_RE = /^[a-f0-9]{64}$/;
const ALLOWED_EXTS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'tif',
  'tiff',
  'heic',
  'heif',
  'avif',
  'gif',
  'bmp',
  ...Array.from(RAW_EXTS),
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024, files: 50 },
});

export interface CloudAssetRow {
  id: number;
  owner_uid: string;
  cloud_id: string;
  sha: string;
  filename: string;
  ext: string;
  mime_type: string;
  bytes: number;
  width: number;
  height: number;
  edit: string;
  rating: number;
  flag: string;
  keywords: string;
  camera: string;
  lens: string;
  focal: number | null;
  fnum: number | null;
  shutter: number | null;
  iso: number | null;
  sharp: number | null;
  taken: string | null;
  device_label: string;
  folder_category: string;
  deleted: number;
  created_at: string;
  updated_at: string;
}

export interface CloudOwnerContext {
  ownerUid: string;
  userId: number | null;
  email: string;
}

function sanitizeOwnerUid(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return SAFE_OWNER_RE.test(cleaned) ? cleaned : '';
}

function sanitizeExt(raw: string): string {
  const clean = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  if (clean && ALLOWED_EXTS.has(clean)) return clean;
  return 'jpg';
}

function mimeForExt(ext: string): string {
  switch (sanitizeExt(ext)) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'tif':
    case 'tiff':
      return 'image/tiff';
    case 'gif':
      return 'image/gif';
    case 'heic':
    case 'heif':
      return 'image/heic';
    case 'avif':
      return 'image/avif';
    default:
      return 'image/jpeg';
  }
}

function getQuotaBytes(): number {
  const envVal = Number(process.env.PHOTORIUM_CLOUD_QUOTA_BYTES || 0);
  if (Number.isFinite(envVal) && envVal >= 10 * 1024 * 1024) return Math.floor(envVal);
  return DEFAULT_CLOUD_QUOTA_BYTES;
}

function resolveVaultPaths(ownerUid: string, sha: string, ext: string): {
  userDir: string;
  originalPath: string;
  thumbPath: string;
} {
  const cleanOwner = sanitizeOwnerUid(ownerUid);
  if (!cleanOwner || !SAFE_SHA_RE.test(sha)) {
    throw new Error('Invalid cloud storage key.');
  }
  const cleanExt = sanitizeExt(ext);
  const vaultRoot = path.resolve(CLOUD_VAULT_DIR);
  const userDir = path.resolve(vaultRoot, cleanOwner);
  if (!userDir.startsWith(vaultRoot + path.sep)) {
    throw new Error('Invalid cloud owner vault path.');
  }
  const originalPath = path.resolve(userDir, `${sha}.${cleanExt}`);
  const thumbPath = path.resolve(userDir, `${sha}_thumb.jpg`);
  if (!originalPath.startsWith(userDir + path.sep) || !thumbPath.startsWith(userDir + path.sep)) {
    throw new Error('Invalid cloud file path.');
  }
  return { userDir, originalPath, thumbPath };
}

function signCloudAssetQuery(ownerUid: string, cloudId: string, kind: 'thumb' | 'preview' | 'file', expMs?: number): {
  exp: number;
  st: string;
} {
  const exp = expMs || Date.now() + SIGNED_URL_TTL_MS;
  const st = crypto
    .createHmac('sha256', getLicenseSecret())
    .update(`cloud:${kind}:${ownerUid}:${cloudId}:${exp}`)
    .digest('hex')
    .slice(0, 40);
  return { exp, st };
}

export function verifySignedCloudAssetRequest(req: Request): { ownerUid: string; cloudId: string; kind: 'thumb' | 'preview' | 'file' } | null {
  const reqPath = req.path || '';
  const m = /^\/api\/cloud\/(thumb|preview|file)\/(cld_[a-f0-9]{16,64})$/.exec(reqPath);
  if (!m) return null;
  const kind = m[1] as 'thumb' | 'preview' | 'file';
  const cloudId = m[2];
  const uidRaw = String(req.query?.uid || '').trim();
  const expRaw = Number(req.query?.exp || 0);
  const stRaw = String(req.query?.st || '').trim().toLowerCase();
  if (!SAFE_OWNER_RE.test(uidRaw) || !Number.isFinite(expRaw) || expRaw <= Date.now() || !/^[a-f0-9]{40}$/.test(stRaw)) {
    return null;
  }
  const expected = signCloudAssetQuery(uidRaw, cloudId, kind, expRaw).st;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(stRaw, 'utf8'), Buffer.from(expected, 'utf8'))) {
      return null;
    }
    return { ownerUid: uidRaw, cloudId, kind };
  } catch {
    return null;
  }
}

function hashSharePassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { hash, salt };
}

function verifySharePassword(password: string, row: any): boolean {
  if (row?.password_hash && row?.password_salt) {
    try {
      const derived = crypto
        .scryptSync(password, Buffer.from(String(row.password_salt), 'hex'), 64, { N: 16384, r: 8, p: 1 })
        .toString('hex');
      return crypto.timingSafeEqual(Buffer.from(derived, 'hex'), Buffer.from(String(row.password_hash), 'hex'));
    } catch {
      return false;
    }
  }
  return false;
}

function signShareUnlockToken(shareId: string, expMs?: number): string {
  const exp = expMs || Date.now() + SHARE_UNLOCK_TTL_MS;
  const sig = crypto
    .createHmac('sha256', getLicenseSecret())
    .update(`share_unlock:${shareId}:${exp}`)
    .digest('hex')
    .slice(0, 40);
  return `${exp}.${sig}`;
}

function verifyShareUnlockToken(shareId: string, tokenRaw: string): boolean {
  const parts = String(tokenRaw || '').trim().split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  const sig = parts[1].toLowerCase();
  if (!Number.isFinite(exp) || exp <= Date.now() || !/^[a-f0-9]{40}$/.test(sig)) return false;
  const expected = signShareUnlockToken(shareId, exp).split('.')[1];
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

function extractShareToken(req: Request): string {
  const hdr = String(req.headers['x-share-token'] || '').trim();
  if (hdr) return hdr;
  const q = String(req.query?.token || req.query?.st || '').trim();
  return q;
}

function parseSelections(raw: any): Record<string, { selected: boolean; clientNote?: string; updatedAt?: string }> {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getLikedCloudIds(selections: Record<string, any>): string[] {
  return Object.entries(selections)
    .filter(([, v]) => Boolean(v && v.selected))
    .map(([k]) => k);
}

function resolveShareAssets(row: any): CloudAssetRow[] {
  const ownerUid = sanitizeOwnerUid(String(row.owner_uid || ''));
  if (!ownerUid) return [];
  const targetType = row.target_type === 'folder' ? 'folder' : 'files';
  const folderName = String(row.folder_name || '').trim();

  if (targetType === 'folder' && folderName) {
    if (folderName === 'all') {
      return db
        .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 ORDER BY updated_at DESC, id DESC')
        .all(ownerUid) as CloudAssetRow[];
    }
    if (folderName === 'ai-sorted') {
      return db
        .prepare(
          "SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 AND folder_category != '' AND folder_category != 'Photos & Edits' ORDER BY updated_at DESC, id DESC"
        )
        .all(ownerUid) as CloudAssetRow[];
    }
    const folderRows = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 AND folder_category = ? ORDER BY updated_at DESC, id DESC')
      .all(ownerUid, folderName) as CloudAssetRow[];
    if (folderRows.length) return folderRows;
  }

  let cloudIds: string[] = [];
  try {
    cloudIds = (JSON.parse(row.cloud_ids_json || '[]') as string[]).filter((x) => SAFE_CLOUD_ID_RE.test(String(x)));
  } catch {
    cloudIds = [];
  }
  if (!cloudIds.length) return [];
  const placeholders = cloudIds.map(() => '?').join(',');
  return db
    .prepare(`SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id IN (${placeholders}) AND deleted = 0 ORDER BY updated_at DESC, id DESC`)
    .all(ownerUid, ...cloudIds) as CloudAssetRow[];
}

function serializeShareClientItem(row: CloudAssetRow, allowDownload: boolean, selections: Record<string, any>) {
  const thumbSig = signCloudAssetQuery(row.owner_uid, row.cloud_id, 'thumb');
  const previewSig = signCloudAssetQuery(row.owner_uid, row.cloud_id, 'preview');
  const qThumb = `uid=${encodeURIComponent(row.owner_uid)}&exp=${thumbSig.exp}&st=${thumbSig.st}`;
  const qPreview = `uid=${encodeURIComponent(row.owner_uid)}&exp=${previewSig.exp}&st=${previewSig.st}`;
  const sel = selections[row.cloud_id];
  const item: Record<string, any> = {
    cloudId: row.cloud_id,
    filename: row.filename,
    ext: row.ext,
    bytes: Number(row.bytes || 0),
    width: Number(row.width || 0),
    height: Number(row.height || 0),
    camera: row.camera || '',
    lens: row.lens || '',
    focal: row.focal ?? null,
    fnum: row.fnum ?? null,
    shutter: row.shutter ?? null,
    iso: row.iso ?? null,
    taken: row.taken ?? null,
    folderCategory: row.folder_category || 'Photos & Edits',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    thumbUrl: `/api/cloud/thumb/${row.cloud_id}?${qThumb}`,
    previewUrl: `/api/cloud/preview/${row.cloud_id}?${qPreview}`,
    liked: Boolean(sel && sel.selected),
    clientNote: sel && typeof sel.clientNote === 'string' ? sel.clientNote : '',
  };
  if (allowDownload) {
    const fileSig = signCloudAssetQuery(row.owner_uid, row.cloud_id, 'file');
    const qFile = `uid=${encodeURIComponent(row.owner_uid)}&exp=${fileSig.exp}&st=${fileSig.st}`;
    item.downloadUrl = `/api/cloud/file/${row.cloud_id}?${qFile}&download=1`;
  }
  return item;
}

async function resolveCloudOwner(req: Request): Promise<CloudOwnerContext | null> {
  const { user } = readAuthAndTrial(req);
  if (user) {
    const uid = sanitizeOwnerUid(String(user.firebase_uid || `local_${user.id}`));
    if (uid) {
      return {
        ownerUid: uid,
        userId: Number(user.id),
        email: String(user.email || '').trim().toLowerCase(),
      };
    }
  }
  const fbJwt = extractFirebaseTokenHeader(req);
  if (fbJwt) {
    const claims = await verifyFirebaseIdToken(fbJwt);
    if (claims.ok && claims.uid) {
      const uid = sanitizeOwnerUid(claims.uid);
      if (uid) {
        return {
          ownerUid: uid,
          userId: null,
          email: String(claims.email || '').trim().toLowerCase(),
        };
      }
    }
  }
  return null;
}

async function requireCloudOwner(req: Request, res: Response): Promise<CloudOwnerContext | null> {
  const ctx = await resolveCloudOwner(req);
  if (!ctx) {
    res.status(401).json({ error: 'Authentication required to access Photorium Cloud.', code: 'AUTH_REQUIRED' });
    return null;
  }
  return ctx;
}

function getOwnerUsage(ownerUid: string): { usedBytes: number; count: number; quotaBytes: number } {
  const row = db
    .prepare('SELECT COALESCE(SUM(bytes), 0) AS used_bytes, COUNT(*) AS cnt FROM cloud_assets WHERE owner_uid = ? AND deleted = 0')
    .get(ownerUid) as { used_bytes: number; cnt: number } | undefined;
  return {
    usedBytes: Number(row?.used_bytes || 0),
    count: Number(row?.cnt || 0),
    quotaBytes: getQuotaBytes(),
  };
}

function categorizeFolder(ext: string, filename: string, camera: string): string {
  const cl = ext.toLowerCase();
  if (RAW_EXTS.has(cl) || cl === 'dng' || cl === 'cr2' || cl === 'cr3' || cl === 'nef' || cl === 'arw') {
    return 'RAWs & Originals';
  }
  const fn = filename.toLowerCase();
  if (fn.includes('deliver') || fn.includes('client') || fn.includes('selected') || fn.includes('final')) {
    return 'Client Deliverables';
  }
  if (camera && camera.length > 2) {
    return 'Camera Captures';
  }
  return 'Photos & Edits';
}

function serializeCloudAsset(row: CloudAssetRow) {
  const thumbSig = signCloudAssetQuery(row.owner_uid, row.cloud_id, 'thumb');
  const fileSig = signCloudAssetQuery(row.owner_uid, row.cloud_id, 'file');
  const qThumb = `uid=${encodeURIComponent(row.owner_uid)}&exp=${thumbSig.exp}&st=${thumbSig.st}`;
  const qFile = `uid=${encodeURIComponent(row.owner_uid)}&exp=${fileSig.exp}&st=${fileSig.st}`;
  return {
    cloudId: row.cloud_id,
    sha: row.sha,
    filename: row.filename,
    ext: row.ext,
    mimeType: row.mime_type,
    bytes: Number(row.bytes || 0),
    width: Number(row.width || 0),
    height: Number(row.height || 0),
    edit: row.edit || '',
    rating: Number(row.rating || 0),
    flag: row.flag || 'none',
    keywords: row.keywords || '',
    camera: row.camera || '',
    lens: row.lens || '',
    focal: row.focal ?? null,
    fnum: row.fnum ?? null,
    shutter: row.shutter ?? null,
    iso: row.iso ?? null,
    sharp: row.sharp ?? null,
    taken: row.taken ?? null,
    deviceLabel: row.device_label || '',
    folderCategory: row.folder_category || categorizeFolder(row.ext, row.filename, row.camera),
    parentFolderPath: row.folder_category || categorizeFolder(row.ext, row.filename, row.camera),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    thumbUrl: `/api/cloud/thumb/${row.cloud_id}?${qThumb}`,
    fileUrl: `/api/cloud/file/${row.cloud_id}?${qFile}`,
    downloadUrl: `/api/cloud/file/${row.cloud_id}?${qFile}&download=1`,
  };
}

async function storeCloudBuffer(params: {
  ownerUid: string;
  data: Buffer;
  filename: string;
  ext: string;
  edit?: string;
  rating?: number;
  flag?: string;
  keywords?: string;
  sharp?: number | null;
  deviceLabel?: string;
}): Promise<ReturnType<typeof serializeCloudAsset>> {
  const cleanExt = sanitizeExt(params.ext || path.extname(params.filename).slice(1) || 'jpg');
  const cleanFilename = path.basename(String(params.filename || `photo.${cleanExt}`)).slice(0, 180) || `photo.${cleanExt}`;
  const sha = crypto.createHash('sha256').update(params.data).digest('hex');
  const cloudId = `cld_${sha.slice(0, 32)}`;
  const deviceLabel = String(params.deviceLabel || '').trim().slice(0, 80);

  const existing = db
    .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ?')
    .get(params.ownerUid, cloudId) as CloudAssetRow | undefined;

  const { userDir, originalPath, thumbPath } = resolveVaultPaths(params.ownerUid, sha, cleanExt);

  const needsWrite = !existing || existing.deleted === 1 || !fs.existsSync(originalPath);
  if (needsWrite) {
    const usage = getOwnerUsage(params.ownerUid);
    if (usage.usedBytes + params.data.length > usage.quotaBytes) {
      const err: any = new Error('Your 15 GB Photorium Cloud storage quota has been reached.');
      err.status = 413;
      err.code = 'CLOUD_QUOTA_EXCEEDED';
      throw err;
    }
  }

  const src = await prepareSourceBuffer(params.data, cleanExt);
  const [meta, thumbJpeg] = await Promise.all([
    sharp(src, { failOn: 'none' }).metadata(),
    sharp(src, { failOn: 'none' })
      .rotate()
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .removeAlpha()
      .toColorspace('srgb')
      .jpeg({ quality: 86 })
      .toBuffer(),
  ]);

  if (!meta.width || !meta.height) {
    const err: any = new Error('Uploaded file is not a supported image.');
    err.status = 400;
    throw err;
  }

  fs.mkdirSync(userDir, { recursive: true });
  await Promise.all([
    fs.existsSync(originalPath) ? Promise.resolve() : fs.promises.writeFile(originalPath, params.data),
    fs.promises.writeFile(thumbPath, thumbJpeg),
  ]);

  const exif = parseExifFromMetadata(meta);
  const cleanRating = Math.max(0, Math.min(5, Math.floor(Number(params.rating ?? existing?.rating ?? 0))));
  const cleanFlag = params.flag === 'picked' || params.flag === 'rejected' ? params.flag : existing?.flag === 'picked' || existing?.flag === 'rejected' ? existing.flag : 'none';
  const cleanKeywords = String(params.keywords ?? existing?.keywords ?? '').slice(0, 500);
  const cleanEdit = typeof params.edit === 'string' ? params.edit.slice(0, 120000) : existing?.edit || '';
  const sharpVal = typeof params.sharp === 'number' && Number.isFinite(params.sharp) ? params.sharp : existing?.sharp ?? null;
  const folderCat = categorizeFolder(cleanExt, cleanFilename, exif.camera || '');
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO cloud_assets(
      owner_uid, cloud_id, sha, filename, ext, mime_type, bytes, width, height,
      edit, rating, flag, keywords, camera, lens, focal, fnum, shutter, iso, sharp, taken,
      device_label, folder_category, deleted, created_at, updated_at
    ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(owner_uid, cloud_id) DO UPDATE SET
      filename = excluded.filename,
      ext = excluded.ext,
      mime_type = excluded.mime_type,
      bytes = excluded.bytes,
      width = excluded.width,
      height = excluded.height,
      edit = CASE WHEN length(excluded.edit) > 0 THEN excluded.edit ELSE cloud_assets.edit END,
      rating = excluded.rating,
      flag = excluded.flag,
      keywords = CASE WHEN length(excluded.keywords) > 0 THEN excluded.keywords ELSE cloud_assets.keywords END,
      camera = COALESCE(NULLIF(excluded.camera, ''), cloud_assets.camera),
      lens = COALESCE(NULLIF(excluded.lens, ''), cloud_assets.lens),
      focal = COALESCE(excluded.focal, cloud_assets.focal),
      fnum = COALESCE(excluded.fnum, cloud_assets.fnum),
      shutter = COALESCE(excluded.shutter, cloud_assets.shutter),
      iso = COALESCE(excluded.iso, cloud_assets.iso),
      sharp = COALESCE(excluded.sharp, cloud_assets.sharp),
      taken = COALESCE(excluded.taken, cloud_assets.taken),
      device_label = CASE WHEN length(excluded.device_label) > 0 THEN excluded.device_label ELSE cloud_assets.device_label END,
      folder_category = COALESCE(NULLIF(excluded.folder_category, ''), cloud_assets.folder_category),
      deleted = 0,
      updated_at = excluded.updated_at`
  ).run(
    params.ownerUid,
    cloudId,
    sha,
    cleanFilename,
    cleanExt,
    mimeForExt(cleanExt),
    params.data.length,
    Number(meta.width || 0),
    Number(meta.height || 0),
    cleanEdit,
    cleanRating,
    cleanFlag,
    cleanKeywords,
    exif.camera || '',
    exif.lens || '',
    exif.focal,
    exif.fnum,
    exif.shutter,
    exif.iso,
    sharpVal,
    exif.taken,
    deviceLabel,
    folderCat,
    nowIso,
    nowIso
  );

  const saved = db
    .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ?')
    .get(params.ownerUid, cloudId) as CloudAssetRow;
  return serializeCloudAsset(saved);
}

export function registerCloudRoutes(app: Express): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cloud_shares(
      share_id TEXT PRIMARY KEY,
      owner_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      target_type TEXT DEFAULT 'files',
      folder_name TEXT DEFAULT '',
      cloud_ids_json TEXT NOT NULL,
      access_mode TEXT DEFAULT 'public',
      password TEXT DEFAULT '',
      password_hash TEXT DEFAULT '',
      password_salt TEXT DEFAULT '',
      allow_download INTEGER DEFAULT 1,
      selections_json TEXT DEFAULT '{}',
      revoked INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cloud_folders(
      folder_id TEXT PRIMARY KEY,
      owner_uid TEXT NOT NULL,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      color TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Safe migrations for existing databases
  for (const sql of [
    `ALTER TABLE cloud_assets ADD COLUMN folder_category TEXT DEFAULT 'Photos & Edits'`,
    `ALTER TABLE cloud_shares ADD COLUMN target_type TEXT DEFAULT 'files'`,
    `ALTER TABLE cloud_shares ADD COLUMN folder_name TEXT DEFAULT ''`,
    `ALTER TABLE cloud_shares ADD COLUMN access_mode TEXT DEFAULT 'public'`,
    `ALTER TABLE cloud_shares ADD COLUMN password_hash TEXT DEFAULT ''`,
    `ALTER TABLE cloud_shares ADD COLUMN password_salt TEXT DEFAULT ''`,
    `ALTER TABLE cloud_shares ADD COLUMN revoked INTEGER DEFAULT 0`,
    `ALTER TABLE cloud_shares ADD COLUMN updated_at TEXT DEFAULT CURRENT_TIMESTAMP`,
  ]) {
    try {
      db.exec(sql);
    } catch {
      // already exists
    }
  }

  // Quota & summary
  app.get('/api/cloud/quota', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const usage = getOwnerUsage(owner.ownerUid);
    res.json({
      ok: true,
      ownerUid: owner.ownerUid,
      email: owner.email,
      ...usage,
    });
  });

  // List authenticated owner's cloud photos
  app.get('/api/cloud/list', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const rows = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 ORDER BY updated_at DESC, id DESC')
      .all(owner.ownerUid) as CloudAssetRow[];
    const usage = getOwnerUsage(owner.ownerUid);
    res.json({
      ok: true,
      ownerUid: owner.ownerUid,
      email: owner.email,
      ...usage,
      items: rows.map(serializeCloudAsset),
    });
  });

  // Upload files directly into user's online cloud
  app.post('/api/cloud/upload', upload.any(), async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const files = ((req.files as Express.Multer.File[]) || []).filter((f) => f && Buffer.isBuffer(f.buffer) && f.buffer.length > 0);
    if (!files.length) {
      res.status(400).json({ error: 'No files uploaded.' });
      return;
    }
    const deviceLabel = String(req.body?.deviceLabel || req.headers['x-device-label'] || 'Web Browser').slice(0, 80);
    const uploaded: ReturnType<typeof serializeCloudAsset>[] = [];
    const errors: string[] = [];

    for (const f of files) {
      const ext = (f.originalname.split('.').pop() || 'jpg').toLowerCase();
      try {
        const asset = await storeCloudBuffer({
          ownerUid: owner.ownerUid,
          data: f.buffer,
          filename: f.originalname || 'photo.jpg',
          ext,
          deviceLabel,
        });
        uploaded.push(asset);
      } catch (err: any) {
        if (err?.status === 413) {
          res.status(413).json({ error: err.message, code: err.code });
          return;
        }
        errors.push(`${f.originalname}: ${err?.message || 'Cloud upload failed'}`);
      }
    }

    const usage = getOwnerUsage(owner.ownerUid);
    res.json({
      ok: true,
      uploaded,
      errors,
      ...usage,
    });
  });

  // Sync workspace photo into cloud
  app.post('/api/cloud/sync-local', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const photoId = Number(body.photoId || 0);
    if (!Number.isInteger(photoId) || photoId <= 0) {
      res.status(400).json({ error: 'Valid photoId is required.' });
      return;
    }
    const row = getPhotoRow(photoId);
    if (!row) {
      res.status(404).json({ error: 'Workspace photo not found.' });
      return;
    }
    const origPath = resolveOriginalPath(row);
    if (!fs.existsSync(origPath)) {
      res.status(404).json({ error: 'Original file missing in workspace.' });
      return;
    }
    try {
      const data = await fs.promises.readFile(origPath);
      const asset = await storeCloudBuffer({
        ownerUid: owner.ownerUid,
        data,
        filename: row.filename || `photo-${row.id}.${row.ext || 'jpg'}`,
        ext: row.ext || 'jpg',
        edit: typeof body.edit === 'string' ? body.edit : row.edit || '',
        rating: body.rating !== undefined ? Number(body.rating) : row.rating,
        flag: body.flag !== undefined ? String(body.flag) : row.flag,
        keywords: body.keywords !== undefined ? String(body.keywords) : row.keywords || '',
        sharp: row.sharp,
        deviceLabel: String(body.deviceLabel || 'Studio Workspace'),
      });
      res.json({ ok: true, item: asset, ...getOwnerUsage(owner.ownerUid) });
    } catch (err: any) {
      const status = err?.status || 500;
      res.status(status).json({ error: err?.message || 'Failed to sync photo to cloud.' });
    }
  });

  // AI File Sorter integration for Cloud
  app.post('/api/cloud/ai-sort', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const rows = db.prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0').all(owner.ownerUid) as CloudAssetRow[];
    let sortedCount = 0;
    for (const r of rows) {
      let cat = 'Photos & Edits';
      const cl = r.ext.toLowerCase();
      if (RAW_EXTS.has(cl) || cl === 'dng' || cl === 'cr2' || cl === 'cr3' || cl === 'nef' || cl === 'arw') {
        cat = 'RAWs & Originals';
      } else if ((r.sharp || 0) >= 1.4 && r.rating >= 4) {
        cat = 'Client Deliverables';
      } else if (r.camera && r.camera.length > 2) {
        cat = 'Camera Captures';
      }
      if (cat !== r.folder_category) {
        db.prepare('UPDATE cloud_assets SET folder_category = ?, updated_at = ? WHERE owner_uid = ? AND cloud_id = ?').run(
          cat,
          new Date().toISOString(),
          owner.ownerUid,
          r.cloud_id
        );
        sortedCount++;
      }
    }
    const updatedRows = db.prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 ORDER BY updated_at DESC').all(owner.ownerUid) as CloudAssetRow[];
    res.json({ ok: true, sortedCount, items: updatedRows.map(serializeCloudAsset) });
  });

  // Folder management & organization
  app.get('/api/cloud/folders', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const customRows = db
      .prepare('SELECT folder_id, name, path, color, created_at FROM cloud_folders WHERE owner_uid = ? ORDER BY name ASC')
      .all(owner.ownerUid) as { folder_id: string; name: string; path: string; color: string; created_at: string }[];

    const counts = db
      .prepare('SELECT folder_category, COUNT(*) AS cnt FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 GROUP BY folder_category')
      .all(owner.ownerUid) as { folder_category: string; cnt: number }[];
    const countMap: Record<string, number> = {};
    let totalCount = 0;
    for (const c of counts) {
      countMap[c.folder_category] = Number(c.cnt || 0);
      totalCount += Number(c.cnt || 0);
    }
    const trashRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM cloud_assets WHERE owner_uid = ? AND deleted = 1')
      .get(owner.ownerUid) as { cnt: number } | undefined;

    const systemFolders = [
      { folderId: 'all', name: 'All Files', path: 'all', isSystem: true, count: totalCount },
      { folderId: 'raws', name: 'RAWs & Originals', path: 'RAWs & Originals', isSystem: true, count: countMap['RAWs & Originals'] || 0 },
      { folderId: 'deliverables', name: 'Client Deliverables', path: 'Client Deliverables', isSystem: true, count: countMap['Client Deliverables'] || 0 },
      { folderId: 'captures', name: 'Camera Captures', path: 'Camera Captures', isSystem: true, count: countMap['Camera Captures'] || 0 },
      { folderId: 'photos_edits', name: 'Photos & Edits', path: 'Photos & Edits', isSystem: true, count: countMap['Photos & Edits'] || 0 },
      { folderId: 'ai-sorted', name: 'AI Sorted', path: 'ai-sorted', isSystem: true, count: Object.entries(countMap).filter(([k]) => k !== 'Photos & Edits' && k !== 'all').reduce((acc, [, v]) => acc + v, 0) },
      { folderId: 'trash', name: 'Trash', path: 'trash', isSystem: true, count: Number(trashRow?.cnt || 0) },
    ];

    const userFolders = customRows.map((r) => ({
      folderId: r.folder_id,
      name: r.name,
      path: r.path || r.name,
      color: r.color || '',
      isSystem: false,
      count: countMap[r.name] || countMap[r.path] || 0,
      createdAt: r.created_at,
    }));

    res.json({
      ok: true,
      systemFolders,
      userFolders,
    });
  });

  app.post('/api/cloud/folders', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const name = String(body.name || '').trim().slice(0, 100);
    if (!name) {
      res.status(400).json({ error: 'Folder name is required.' });
      return;
    }
    const pathVal = String(body.path || `/${name}`).trim().slice(0, 160);
    const color = String(body.color || '').trim().slice(0, 32);
    const folderId = `fld_${crypto.randomBytes(6).toString('hex')}`;

    db.prepare('INSERT INTO cloud_folders(folder_id, owner_uid, name, path, color) VALUES(?, ?, ?, ?, ?)').run(
      folderId,
      owner.ownerUid,
      name,
      pathVal,
      color
    );

    res.json({
      ok: true,
      folder: { folderId, name, path: pathVal, color, isSystem: false, count: 0 },
    });
  });

  app.delete('/api/cloud/folders/:folderId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const folderId = String(req.params.folderId || '');
    const folder = db.prepare('SELECT * FROM cloud_folders WHERE owner_uid = ? AND folder_id = ?').get(owner.ownerUid, folderId) as any;
    if (!folder) {
      res.status(404).json({ error: 'Folder not found.' });
      return;
    }
    db.prepare('UPDATE cloud_assets SET folder_category = ? WHERE owner_uid = ? AND (folder_category = ? OR folder_category = ?)').run(
      'Photos & Edits',
      owner.ownerUid,
      folder.name,
      folder.path
    );
    db.prepare('DELETE FROM cloud_folders WHERE owner_uid = ? AND folder_id = ?').run(owner.ownerUid, folderId);
    res.json({ ok: true, folderId });
  });

  app.post('/api/cloud/move', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const targetFolder = String(body.targetFolder || '').trim().slice(0, 100);
    if (!targetFolder) {
      res.status(400).json({ error: 'Target folder is required.' });
      return;
    }
    const cloudIds = Array.isArray(body.cloudIds) ? body.cloudIds.map(String).filter((x) => SAFE_CLOUD_ID_RE.test(x)) : [];
    if (!cloudIds.length) {
      res.status(400).json({ error: 'Select at least one photo to move.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const isTrash = targetFolder.toLowerCase() === 'trash';
    const finalFolder = isTrash ? 'Trash' : targetFolder;

    const placeholders = cloudIds.map(() => '?').join(',');
    if (isTrash) {
      db.prepare(`UPDATE cloud_assets SET deleted = 1, updated_at = ? WHERE owner_uid = ? AND cloud_id IN (${placeholders})`).run(
        nowIso,
        owner.ownerUid,
        ...cloudIds
      );
    } else {
      db.prepare(`UPDATE cloud_assets SET folder_category = ?, deleted = 0, updated_at = ? WHERE owner_uid = ? AND cloud_id IN (${placeholders})`).run(
        finalFolder,
        nowIso,
        owner.ownerUid,
        ...cloudIds
      );
    }

    const updatedRows = db.prepare(`SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id IN (${placeholders})`).all(owner.ownerUid, ...cloudIds) as CloudAssetRow[];
    res.json({
      ok: true,
      movedCount: updatedRows.length,
      targetFolder: finalFolder,
      items: updatedRows.map(serializeCloudAsset),
    });
  });

  // Client Delivery Shares & Read-Only Client Preview
  app.get('/client/share/:shareId', (req: Request, res: Response) => {
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).send('Invalid share link.');
      return;
    }
    const htmlFile = path.resolve(PUBLIC_DIR, 'client-share.html');
    if (!htmlFile.startsWith(path.resolve(PUBLIC_DIR) + path.sep) || !fs.existsSync(htmlFile)) {
      res.status(404).send('Client preview page unavailable.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.type('text/html; charset=utf-8').sendFile(htmlFile);
  });

  app.post('/api/cloud/shares', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const title = String(body.title || 'Client Photo Delivery').trim().slice(0, 120) || 'Client Photo Delivery';
    const targetType: 'folder' | 'files' = body.targetType === 'folder' ? 'folder' : 'files';
    const folderName = String(body.folderName || '').trim().slice(0, 160);
    const accessMode: 'public' | 'private' = body.accessMode === 'private' ? 'private' : 'public';
    const rawPass = String(body.password || '').trim().slice(0, 64);

    if (accessMode === 'private' && rawPass.length < 4) {
      res.status(400).json({ error: 'Private share links require an access passcode of at least 4 characters.' });
      return;
    }

    let resolvedIds: string[] = [];
    if (targetType === 'folder' && folderName) {
      if (folderName === 'all') {
        resolvedIds = (
          db.prepare('SELECT cloud_id FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 ORDER BY updated_at DESC LIMIT 500').all(owner.ownerUid) as { cloud_id: string }[]
        ).map((r) => r.cloud_id);
      } else if (folderName === 'ai-sorted') {
        resolvedIds = (
          db
            .prepare(
              "SELECT cloud_id FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 AND folder_category != '' AND folder_category != 'Photos & Edits' ORDER BY updated_at DESC LIMIT 500"
            )
            .all(owner.ownerUid) as { cloud_id: string }[]
        ).map((r) => r.cloud_id);
      } else {
        resolvedIds = (
          db
            .prepare('SELECT cloud_id FROM cloud_assets WHERE owner_uid = ? AND deleted = 0 AND folder_category = ? ORDER BY updated_at DESC LIMIT 500')
            .all(owner.ownerUid, folderName) as { cloud_id: string }[]
        ).map((r) => r.cloud_id);
      }
    } else {
      const candidateIds = Array.isArray(body.cloudIds)
        ? body.cloudIds.map(String).filter((x) => SAFE_CLOUD_ID_RE.test(x)).slice(0, 500)
        : [];
      if (candidateIds.length) {
        const placeholders = candidateIds.map(() => '?').join(',');
        resolvedIds = (
          db
            .prepare(`SELECT cloud_id FROM cloud_assets WHERE owner_uid = ? AND cloud_id IN (${placeholders}) AND deleted = 0`)
            .all(owner.ownerUid, ...candidateIds) as { cloud_id: string }[]
        ).map((r) => r.cloud_id);
      }
    }

    if (!resolvedIds.length) {
      res.status(400).json({
        error:
          targetType === 'folder'
            ? `No active cloud photos found inside "${folderName || 'this folder'}".`
            : 'Select at least one photo for client delivery.',
      });
      return;
    }

    const allowDownload = body.allowDownload !== false ? 1 : 0;
    const shareId = `sh_${crypto.randomBytes(16).toString('hex')}`;
    const nowIso = new Date().toISOString();
    let passwordHash = '';
    let passwordSalt = '';
    if (accessMode === 'private') {
      const hashed = hashSharePassword(rawPass);
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    db.prepare(
      `INSERT INTO cloud_shares(
        share_id, owner_uid, title, target_type, folder_name, cloud_ids_json,
        access_mode, password, password_hash, password_salt, allow_download,
        selections_json, revoked, created_at, updated_at
      ) VALUES(?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, '{}', 0, ?, ?)`
    ).run(
      shareId,
      owner.ownerUid,
      title,
      targetType,
      folderName,
      JSON.stringify(resolvedIds),
      accessMode,
      passwordHash,
      passwordSalt,
      allowDownload,
      nowIso,
      nowIso
    );

    res.json({
      ok: true,
      shareId,
      shareUrl: `/client/share/${shareId}`,
      title,
      targetType,
      folderName,
      accessMode,
      allowDownload: Boolean(allowDownload),
      cloudIds: resolvedIds,
      likedCloudIds: [],
      revoked: false,
      count: resolvedIds.length,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  app.get('/api/cloud/shares', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const rows = db
      .prepare('SELECT * FROM cloud_shares WHERE owner_uid = ? ORDER BY created_at DESC')
      .all(owner.ownerUid) as any[];
    res.json({
      ok: true,
      shares: rows.map((s) => {
        const selections = parseSelections(s.selections_json);
        const cloudIds = JSON.parse(s.cloud_ids_json || '[]') as string[];
        const accessMode = s.access_mode === 'private' || (s.password && s.password.length > 0) ? 'private' : 'public';
        return {
          shareId: s.share_id,
          title: s.title,
          targetType: s.target_type === 'folder' ? 'folder' : 'files',
          folderName: String(s.folder_name || ''),
          cloudIds,
          accessMode,
          allowDownload: Boolean(s.allow_download),
          selections,
          likedCloudIds: getLikedCloudIds(selections),
          revoked: Boolean(s.revoked),
          createdAt: s.created_at,
          updatedAt: s.updated_at || s.created_at,
          shareUrl: `/client/share/${s.share_id}`,
        };
      }),
    });
  });

  app.patch('/api/cloud/shares/:shareId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share token.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM cloud_shares WHERE share_id = ? AND owner_uid = ?')
      .get(shareId, owner.ownerUid) as any;
    if (!existing) {
      res.status(404).json({ error: 'Share link not found.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : existing.title;
    const nextAllowDownload = body.allowDownload !== undefined ? (body.allowDownload ? 1 : 0) : existing.allow_download;
    const nextRevoked = body.revoked !== undefined ? (body.revoked ? 1 : 0) : existing.revoked;
    const nowIso = new Date().toISOString();

    db.prepare('UPDATE cloud_shares SET title = ?, allow_download = ?, revoked = ?, updated_at = ? WHERE share_id = ? AND owner_uid = ?').run(
      nextTitle,
      nextAllowDownload,
      nextRevoked,
      nowIso,
      shareId,
      owner.ownerUid
    );

    const selections = parseSelections(existing.selections_json);
    res.json({
      ok: true,
      share: {
        shareId: existing.share_id,
        title: nextTitle,
        targetType: existing.target_type === 'folder' ? 'folder' : 'files',
        folderName: String(existing.folder_name || ''),
        cloudIds: JSON.parse(existing.cloud_ids_json || '[]'),
        accessMode: existing.access_mode === 'private' ? 'private' : 'public',
        allowDownload: Boolean(nextAllowDownload),
        likedCloudIds: getLikedCloudIds(selections),
        revoked: Boolean(nextRevoked),
        updatedAt: nowIso,
      },
    });
  });

  app.delete('/api/cloud/shares/:shareId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share token.' });
      return;
    }
    const info = db.prepare('DELETE FROM cloud_shares WHERE share_id = ? AND owner_uid = ?').run(shareId, owner.ownerUid);
    if (!info.changes) {
      res.status(404).json({ error: 'Share link not found.' });
      return;
    }
    res.json({ ok: true, shareId });
  });

  app.get('/api/cloud/shares/:shareId', async (req: Request, res: Response) => {
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link.' });
      return;
    }
    const row = db.prepare('SELECT * FROM cloud_shares WHERE share_id = ?').get(shareId) as any;
    if (!row) {
      res.status(404).json({ error: 'Delivery gallery not found or expired.' });
      return;
    }
    if (row.revoked) {
      res.status(410).json({ error: 'This delivery link has been revoked by the photographer.', revoked: true });
      return;
    }

    const isPrivate = row.access_mode === 'private' || Boolean(row.password_hash) || Boolean(row.password && row.password.length > 0);
    const unlockTok = extractShareToken(req);
    const unlocked = !isPrivate || verifyShareUnlockToken(shareId, unlockTok);

    if (!unlocked) {
      res.json({
        ok: true,
        shareId: row.share_id,
        title: row.title,
        targetType: row.target_type === 'folder' ? 'folder' : 'files',
        folderName: String(row.folder_name || ''),
        accessMode: 'private',
        requiresPassword: true,
        locked: true,
        allowDownload: false,
        likedCloudIds: [],
        selections: {},
        items: [],
      });
      return;
    }

    const assets = resolveShareAssets(row);
    const selections = parseSelections(row.selections_json);
    const allowDownload = Boolean(row.allow_download);
    res.json({
      ok: true,
      shareId: row.share_id,
      title: row.title,
      targetType: row.target_type === 'folder' ? 'folder' : 'files',
      folderName: String(row.folder_name || ''),
      accessMode: isPrivate ? 'private' : 'public',
      requiresPassword: isPrivate,
      locked: false,
      allowDownload,
      likedCloudIds: getLikedCloudIds(selections),
      selections,
      createdAt: row.created_at,
      items: assets.map((a) => serializeShareClientItem(a, allowDownload, selections)),
    });
  });

  app.post('/api/cloud/shares/:shareId/unlock', async (req: Request, res: Response) => {
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link.' });
      return;
    }
    const row = db.prepare('SELECT * FROM cloud_shares WHERE share_id = ?').get(shareId) as any;
    if (!row) {
      res.status(404).json({ error: 'Delivery gallery not found.' });
      return;
    }
    if (row.revoked) {
      res.status(410).json({ error: 'This delivery link has been revoked by the photographer.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const password = String(body.password || '').trim();
    if (!verifySharePassword(password, row)) {
      res.status(403).json({ error: 'Incorrect gallery passcode. Please try again.' });
      return;
    }
    const unlockToken = signShareUnlockToken(shareId);
    const assets = resolveShareAssets(row);
    const selections = parseSelections(row.selections_json);
    const allowDownload = Boolean(row.allow_download);
    res.json({
      ok: true,
      unlockToken,
      shareId: row.share_id,
      title: row.title,
      targetType: row.target_type === 'folder' ? 'folder' : 'files',
      folderName: String(row.folder_name || ''),
      accessMode: 'private',
      requiresPassword: true,
      locked: false,
      allowDownload,
      likedCloudIds: getLikedCloudIds(selections),
      selections,
      createdAt: row.created_at,
      items: assets.map((a) => serializeShareClientItem(a, allowDownload, selections)),
    });
  });

  const handleShareLikeOrSelect = async (req: Request, res: Response) => {
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link.' });
      return;
    }
    const row = db.prepare('SELECT * FROM cloud_shares WHERE share_id = ?').get(shareId) as any;
    if (!row) {
      res.status(404).json({ error: 'Delivery gallery not found.' });
      return;
    }
    if (row.revoked) {
      res.status(410).json({ error: 'This delivery link has been revoked.' });
      return;
    }
    const isPrivate = row.access_mode === 'private' || Boolean(row.password_hash) || Boolean(row.password && row.password.length > 0);
    if (isPrivate && !verifyShareUnlockToken(shareId, extractShareToken(req))) {
      res.status(401).json({ error: 'Unlock this private gallery before selecting photos.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const cloudId = String(body.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).json({ error: 'Invalid photo reference.' });
      return;
    }
    const allowedAssets = resolveShareAssets(row);
    if (!allowedAssets.some((a) => a.cloud_id === cloudId)) {
      res.status(404).json({ error: 'Photo is not part of this delivery gallery.' });
      return;
    }
    const selected = body.liked !== undefined ? Boolean(body.liked) : Boolean(body.selected);
    const clientNote = typeof body.clientNote === 'string' ? body.clientNote.trim().slice(0, 200) : undefined;

    const selections = parseSelections(row.selections_json);
    const prev = selections[cloudId] || { selected: false, clientNote: '' };
    selections[cloudId] = {
      selected,
      clientNote: clientNote !== undefined ? clientNote : prev.clientNote || '',
      updatedAt: new Date().toISOString(),
    };

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE cloud_shares SET selections_json = ?, updated_at = ? WHERE share_id = ?').run(
      JSON.stringify(selections),
      nowIso,
      shareId
    );
    res.json({
      ok: true,
      cloudId,
      liked: selected,
      likedCloudIds: getLikedCloudIds(selections),
      selections,
    });
  };

  app.post('/api/cloud/shares/:shareId/select', handleShareLikeOrSelect);
  app.post('/api/cloud/shares/:shareId/like', handleShareLikeOrSelect);

  app.get('/api/cloud/shares/:shareId/download-selected', async (req: Request, res: Response) => {
    const shareId = String(req.params.shareId || '');
    if (!SAFE_SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link.' });
      return;
    }
    const row = db.prepare('SELECT * FROM cloud_shares WHERE share_id = ?').get(shareId) as any;
    if (!row || row.revoked) {
      res.status(404).json({ error: 'Delivery gallery not found or revoked.' });
      return;
    }
    if (!row.allow_download) {
      res.status(403).json({ error: 'Downloads are disabled for this gallery.' });
      return;
    }
    const isPrivate = row.access_mode === 'private' || Boolean(row.password_hash) || Boolean(row.password && row.password.length > 0);
    if (isPrivate && !verifyShareUnlockToken(shareId, extractShareToken(req))) {
      res.status(401).json({ error: 'Unlock token required to download files.' });
      return;
    }

    const assets = resolveShareAssets(row);
    const selections = parseSelections(row.selections_json);
    const includeAll = req.query?.all === '1';
    const picked = includeAll
      ? assets
      : assets.filter((a) => Boolean(selections[a.cloud_id]?.selected));

    if (!picked.length) {
      res.status(400).json({ error: 'No liked photos selected to download.' });
      return;
    }

    const ownerUid = sanitizeOwnerUid(String(row.owner_uid || ''));
    const safeTitle = String(row.title || 'Client-Delivery')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'Client-Delivery';

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}-photos.zip"`);

    const archive = new ZipArchive({ zlib: { level: 5 } });
    archive.on('error', (err: Error) => {
      if (!res.headersSent) res.status(500).end(err.message);
    });
    archive.pipe(res);

    const usedNames = new Set<string>();
    for (const asset of picked) {
      try {
        const { originalPath } = resolveVaultPaths(ownerUid, asset.sha, asset.ext);
        if (!fs.existsSync(originalPath)) continue;
        let name = path.basename(asset.filename || `${asset.cloud_id}.${asset.ext}`).replace(/["\r\n]/g, '_');
        if (usedNames.has(name.toLowerCase())) {
          const parsed = path.parse(name);
          name = `${parsed.name}-${asset.cloud_id.slice(-6)}${parsed.ext}`;
        }
        usedNames.add(name.toLowerCase());
        archive.file(originalPath, { name });
      } catch {
        // skip invalid path
      }
    }
    await archive.finalize();
  });

  // Update item metadata
  app.patch('/api/cloud/item/:cloudId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).json({ error: 'Invalid cloudId.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ? AND deleted = 0')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Cloud photo not found for this account.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const nextEdit = typeof body.edit === 'string' ? body.edit.slice(0, 120000) : existing.edit;
    const nextRating = body.rating !== undefined ? Math.max(0, Math.min(5, Math.floor(Number(body.rating)))) : existing.rating;
    const nextFlag =
      body.flag === 'picked' || body.flag === 'rejected' || body.flag === 'none' ? body.flag : existing.flag;
    const nextKeywords = typeof body.keywords === 'string' ? body.keywords.slice(0, 500) : existing.keywords;
    const nextFolder =
      typeof body.parentFolderPath === 'string' && body.parentFolderPath.trim()
        ? body.parentFolderPath.trim().slice(0, 80)
        : typeof body.folderCategory === 'string' && body.folderCategory.trim()
          ? body.folderCategory.trim().slice(0, 80)
          : existing.folder_category;
    const nextFilename =
      typeof body.filename === 'string' && body.filename.trim()
        ? path.basename(body.filename.trim()).slice(0, 180)
        : existing.filename;
    const nowIso = new Date().toISOString();

    db.prepare(
      'UPDATE cloud_assets SET edit = ?, rating = ?, flag = ?, keywords = ?, folder_category = ?, filename = ?, updated_at = ? WHERE owner_uid = ? AND cloud_id = ?'
    ).run(nextEdit, nextRating, nextFlag, nextKeywords, nextFolder, nextFilename, nowIso, owner.ownerUid, cloudId);

    const updated = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ?')
      .get(owner.ownerUid, cloudId) as CloudAssetRow;
    res.json({ ok: true, item: serializeCloudAsset(updated) });
  });

  // Delete from cloud vault
  app.delete('/api/cloud/item/:cloudId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).json({ error: 'Invalid cloudId.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ?')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Cloud photo not found.' });
      return;
    }
    db.prepare('DELETE FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ?').run(owner.ownerUid, cloudId);

    const remaining = db
      .prepare('SELECT COUNT(*) AS cnt FROM cloud_assets WHERE owner_uid = ? AND sha = ? AND deleted = 0')
      .get(owner.ownerUid, existing.sha) as { cnt: number };
    if (!remaining?.cnt) {
      try {
        const { originalPath, thumbPath } = resolveVaultPaths(owner.ownerUid, existing.sha, existing.ext);
        if (fs.existsSync(originalPath)) fs.unlinkSync(originalPath);
        if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
      } catch {
        // ignore
      }
    }
    res.json({ ok: true, cloudId, ...getOwnerUsage(owner.ownerUid) });
  });

  // Pull cloud photo into studio
  app.post('/api/cloud/pull/:cloudId', async (req: Request, res: Response) => {
    const owner = await requireCloudOwner(req, res);
    if (!owner) return;
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).json({ error: 'Invalid cloudId.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ? AND deleted = 0')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Cloud photo not found.' });
      return;
    }
    const { originalPath } = resolveVaultPaths(owner.ownerUid, row.sha, row.ext);
    if (!fs.existsSync(originalPath)) {
      res.status(404).json({ error: 'Cloud original file missing.' });
      return;
    }
    try {
      const buf = await fs.promises.readFile(originalPath);
      const { id, isNew } = await addPhotoToLibraryWithMeta(buf, row.filename, row.ext, row.keywords || '', row.sha);
      db.prepare('UPDATE photos SET edit = ?, rating = ?, flag = ?, keywords = ? WHERE id = ?').run(
        row.edit || null,
        Number(row.rating || 0),
        row.flag || 'none',
        row.keywords || '',
        id
      );
      res.json({ ok: true, id, isNew, cloudId });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to pull cloud photo into studio.' });
    }
  });

  // Thumb, high-res preview & file endpoints
  app.get('/api/cloud/thumb/:cloudId', async (req: Request, res: Response) => {
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).send('Invalid cloudId');
      return;
    }
    const signed = verifySignedCloudAssetRequest(req);
    const owner = signed && signed.kind === 'thumb' ? { ownerUid: signed.ownerUid } : await resolveCloudOwner(req);
    if (!owner) {
      res.status(401).send('Unauthorized');
      return;
    }
    const row = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ? AND deleted = 0')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!row) {
      res.status(404).send('Not found');
      return;
    }
    try {
      const { thumbPath } = resolveVaultPaths(owner.ownerUid, row.sha, row.ext);
      if (!fs.existsSync(thumbPath)) {
        res.status(404).send('Thumbnail not found');
        return;
      }
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.type('image/jpeg').sendFile(thumbPath);
    } catch {
      res.status(404).send('Not found');
    }
  });

  app.get('/api/cloud/preview/:cloudId', async (req: Request, res: Response) => {
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).send('Invalid cloudId');
      return;
    }
    const signed = verifySignedCloudAssetRequest(req);
    const owner = signed && signed.kind === 'preview' ? { ownerUid: signed.ownerUid } : await resolveCloudOwner(req);
    if (!owner) {
      res.status(401).send('Unauthorized');
      return;
    }
    const row = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ? AND deleted = 0')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!row) {
      res.status(404).send('Not found');
      return;
    }
    try {
      const { originalPath, thumbPath } = resolveVaultPaths(owner.ownerUid, row.sha, row.ext);
      if (!fs.existsSync(originalPath)) {
        if (fs.existsSync(thumbPath)) {
          res.setHeader('Cache-Control', 'private, max-age=1800');
          res.type('image/jpeg').sendFile(thumbPath);
          return;
        }
        res.status(404).send('Not found');
        return;
      }
      const rawBuf = await fs.promises.readFile(originalPath);
      const src = await prepareSourceBuffer(rawBuf, row.ext);
      const previewJpeg = await sharp(src, { failOn: 'none' })
        .rotate()
        .resize(1800, 1800, { fit: 'inside', withoutEnlargement: true })
        .removeAlpha()
        .toColorspace('srgb')
        .jpeg({ quality: 90 })
        .toBuffer();
      res.setHeader('Cache-Control', 'private, max-age=1800');
      res.type('image/jpeg').send(previewJpeg);
    } catch {
      res.status(404).send('Preview unavailable');
    }
  });

  app.get('/api/cloud/file/:cloudId', async (req: Request, res: Response) => {
    const cloudId = String(req.params.cloudId || '');
    if (!SAFE_CLOUD_ID_RE.test(cloudId)) {
      res.status(400).send('Invalid cloudId');
      return;
    }
    const signed = verifySignedCloudAssetRequest(req);
    const owner = signed && signed.kind === 'file' ? { ownerUid: signed.ownerUid } : await resolveCloudOwner(req);
    if (!owner) {
      res.status(401).send('Unauthorized');
      return;
    }
    const row = db
      .prepare('SELECT * FROM cloud_assets WHERE owner_uid = ? AND cloud_id = ? AND deleted = 0')
      .get(owner.ownerUid, cloudId) as CloudAssetRow | undefined;
    if (!row) {
      res.status(404).send('Not found');
      return;
    }
    try {
      const { originalPath } = resolveVaultPaths(owner.ownerUid, row.sha, row.ext);
      if (!fs.existsSync(originalPath)) {
        res.status(404).send('Original not found');
        return;
      }
      res.setHeader('Cache-Control', 'private, max-age=300');
      if (req.query?.download === '1') {
        const safeName = path.basename(row.filename || `${cloudId}.${row.ext}`).replace(/["\r\n]/g, '_');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      }
      res.type(row.mime_type || mimeForExt(row.ext)).sendFile(originalPath);
    } catch {
      res.status(404).send('Not found');
    }
  });
}
