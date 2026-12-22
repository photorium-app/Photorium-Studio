import type Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getSqliteEngineMode, openSqliteDatabase } from './sqliteAdapter.js';

function logDbStep(msg: string): void {
  const line = `[${new Date().toISOString()}] STEP: [db] ${msg}\n`;
  try {
    const logPath = process.env.PHOTORIUM_STARTUP_LOG_PATH;
    if (logPath) fs.appendFileSync(logPath, line, 'utf8');
    const crashPath = process.env.PHOTORIUM_CRASH_LOG_PATH;
    if (crashPath) fs.appendFileSync(crashPath, line, 'utf8');
  } catch {}
}

export const APP_ROOT = process.env.PHOTORIUM_APP_ROOT
  ? path.resolve(process.env.PHOTORIUM_APP_ROOT)
  : process.cwd();
export const DELTA_DIR = process.env.PHOTORIUM_DELTA_DIR
  ? path.resolve(process.env.PHOTORIUM_DELTA_DIR)
  : '';
export const LIB_ROOT = process.env.STUDIO_LIBRARY
  ? path.resolve(process.env.STUDIO_LIBRARY)
  : path.join(APP_ROOT, 'library');

export const PUBLIC_DIR = path.join(APP_ROOT, 'public');
export const DB_PATH = path.join(LIB_ROOT, 'library.db');
export const MODELS_DIR = path.join(LIB_ROOT, 'models');
export const TETHER_DIR = path.join(LIB_ROOT, 'tether_inbox');
export const PUBLISH_DIR = path.join(LIB_ROOT, 'exports', 'published');
export const CLOUD_VAULT_DIR = path.join(LIB_ROOT, 'cloud_vault');

export function resolveRuntimeAsset(...segments: string[]): string {
  if (DELTA_DIR) {
    const overlayCandidate = path.join(DELTA_DIR, ...segments);
    if (fs.existsSync(overlayCandidate)) return overlayCandidate;
  }
  return path.join(APP_ROOT, ...segments);
}

logDbStep(`Initializing directories under LIB_ROOT=${LIB_ROOT}`);
for (const sub of [
  'originals',
  'thumbs',
  'backups',
  'exports',
  'models',
  'tether_inbox',
  'cloud_vault',
  path.join('exports', 'published'),
]) {
  fs.mkdirSync(path.join(LIB_ROOT, sub), { recursive: true });
}

function removeStaleSidecar(targetPath: string): void {
  if (!fs.existsSync(targetPath)) return;
  try {
    fs.rmSync(targetPath, { recursive: true, force: true });
  } catch {}
}

function openSafeDatabase(dbFile: string): Database.Database {
  const dir = path.dirname(dbFile);
  fs.mkdirSync(dir, { recursive: true });
  for (const ext of ['-lock', '-journal', '.lock']) {
    removeStaleSidecar(dbFile + ext);
  }
  let conn = openSqliteDatabase(dbFile);
  try {
    const mode = getSqliteEngineMode();
    if (mode === 'better-sqlite3') {
      conn.pragma('journal_mode = WAL');
      conn.pragma('synchronous = NORMAL');
    }
    conn.pragma('busy_timeout = 10000');
    logDbStep(`SQLite PRAGMA setup complete (engine=${mode}).`);
    return conn;
  } catch (err: any) {
    logDbStep(`Initial DB pragma failed (${err?.message || err}); running recovery cleanup...`);
    try { conn.close(); } catch {}
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    for (const ext of ['-wal', '-shm', '-journal', '-lock', '.lock']) {
      const sidecar = dbFile + ext;
      if (fs.existsSync(sidecar)) {
        try {
          if (fs.statSync(sidecar).isDirectory()) {
            fs.rmSync(sidecar, { recursive: true, force: true });
          } else {
            fs.renameSync(sidecar, path.join(dir, 'backups', `recovery-${ts}${ext}.bak`));
          }
        } catch {
          removeStaleSidecar(sidecar);
        }
      }
    }
    conn = openSqliteDatabase(dbFile);
    if (getSqliteEngineMode() === 'better-sqlite3') {
      conn.pragma('journal_mode = WAL');
      conn.pragma('synchronous = NORMAL');
    }
    conn.pragma('busy_timeout = 10000');
    return conn;
  }
}

export const db = openSafeDatabase(DB_PATH);

export function ensureSchema(): void {
  logDbStep('Running ensureSchema()...');
  db.exec(`
    CREATE TABLE IF NOT EXISTS photos(
      id INTEGER PRIMARY KEY,
      sha TEXT UNIQUE,
      filename TEXT,
      ext TEXT,
      rating INTEGER DEFAULT 0,
      flag TEXT DEFAULT 'none',
      edit TEXT,
      created TEXT DEFAULT CURRENT_TIMESTAMP,
      keywords TEXT DEFAULT '',
      master INTEGER,
      taken TEXT,
      camera TEXT,
      lens TEXT,
      focal REAL,
      fnum REAL,
      shutter REAL,
      iso INTEGER,
      sharp REAL,
      source_path TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS collections(
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE
    );
    CREATE TABLE IF NOT EXISTS cp(
      collection_id INTEGER,
      photo_id INTEGER,
      PRIMARY KEY(collection_id, photo_id)
    );
    CREATE TABLE IF NOT EXISTS presets(
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE,
      data TEXT
    );
    CREATE TABLE IF NOT EXISTS photo_analysis(
      photo_id INTEGER PRIMARY KEY,
      sha TEXT,
      sharp REAL,
      mean_luma REAL,
      under_exposed INTEGER DEFAULT 0,
      over_exposed INTEGER DEFAULT 0,
      noise_est REAL,
      width INTEGER,
      height INTEGER,
      orientation TEXT,
      aspect_ratio TEXT,
      dominant_colors TEXT,
      is_bw INTEGER DEFAULT 0,
      brightness_class TEXT,
      dhash TEXT,
      phash TEXT,
      dup_group TEXT,
      is_dup_best INTEGER DEFAULT 0,
      faces_count INTEGER DEFAULT 0,
      faces_json TEXT,
      face_detector TEXT,
      iso_band TEXT,
      focal_range TEXT,
      analyzed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sort_history(
      id INTEGER PRIMARY KEY,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      summary TEXT,
      snapshot_json TEXT,
      undone INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS brand_kits(
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE,
      data_json TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS photo_meta_lrc(
      photo_id INTEGER PRIMARY KEY,
      color_label TEXT DEFAULT '',
      stack_id TEXT DEFAULT '',
      stack_order INTEGER DEFAULT 0,
      gps_lat REAL,
      gps_lon REAL,
      gps_place TEXT DEFAULT '',
      iptc_title TEXT DEFAULT '',
      iptc_caption TEXT DEFAULT '',
      iptc_creator TEXT DEFAULT '',
      iptc_copyright TEXT DEFAULT '',
      lens_profile TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS smart_collections(
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE,
      rules_json TEXT
    );
    CREATE TABLE IF NOT EXISTS watch_folders(
      id INTEGER PRIMARY KEY,
      folder TEXT UNIQUE,
      auto_import INTEGER DEFAULT 1,
      last_scan TEXT
    );
    CREATE TABLE IF NOT EXISTS publish_logs(
      id INTEGER PRIMARY KEY,
      service TEXT,
      photo_id INTEGER,
      published_at TEXT DEFAULT CURRENT_TIMESTAMP,
      target TEXT
    );
    CREATE TABLE IF NOT EXISTS support_tickets(
      id INTEGER PRIMARY KEY,
      category_id TEXT DEFAULT 'general',
      category_label TEXT DEFAULT '',
      message TEXT DEFAULT '',
      user_email TEXT DEFAULT '',
      user_uid TEXT DEFAULT '',
      platform TEXT DEFAULT '',
      status TEXT DEFAULT 'open',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS custom_lens_profiles(
      lens_key TEXT PRIMARY KEY,
      lens_model TEXT DEFAULT '',
      filename TEXT DEFAULT '',
      profile_json TEXT DEFAULT '{}',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS lrc_bridge_tokens(
      token TEXT PRIMARY KEY,
      user_id INTEGER,
      label TEXT DEFAULT 'Adobe Lightroom Classic 2026',
      last_used_at TEXT,
      sync_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS lrc_sync_events(
      id INTEGER PRIMARY KEY,
      direction TEXT NOT NULL,
      photo_id INTEGER,
      filename TEXT DEFAULT '',
      source TEXT DEFAULT 'lrc2026',
      summary TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS users(
      id INTEGER PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      plan TEXT DEFAULT 'trial',
      firebase_uid TEXT DEFAULT '',
      whop_membership_id TEXT DEFAULT '',
      trial_started_at TEXT,
      trial_ends_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS app_trials(
      trial_id TEXT PRIMARY KEY,
      trial_started_at TEXT NOT NULL,
      trial_ends_at TEXT NOT NULL,
      canceled INTEGER DEFAULT 0,
      converted_user_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS machine_trials(
      machine_id TEXT PRIMARY KEY,
      first_user_id INTEGER,
      trial_started_at TEXT NOT NULL,
      trial_ends_at TEXT NOT NULL,
      canceled INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS device_trials(
      device_id TEXT PRIMARY KEY,
      first_uid TEXT DEFAULT '',
      first_email TEXT DEFAULT '',
      trial_started_at TEXT NOT NULL,
      trial_ends_at TEXT NOT NULL,
      canceled INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS user_sessions(
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS orders(
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      plan TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      currency TEXT DEFAULT 'USD',
      status TEXT NOT NULL,
      provider TEXT DEFAULT 'whop',
      mode TEXT DEFAULT 'live',
      checkout_url TEXT DEFAULT '',
      external_id TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      paid_at TEXT
    );
    CREATE TABLE IF NOT EXISTS payment_webhook_events(
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      order_id TEXT,
      payload_json TEXT,
      received_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS analytics_events(
      id INTEGER PRIMARY KEY,
      event_name TEXT NOT NULL,
      session_id TEXT DEFAULT '',
      user_id INTEGER,
      props_json TEXT DEFAULT '{}',
      path TEXT DEFAULT '/',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sg_defender_state(
      k TEXT PRIMARY KEY,
      v TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sg_license_leases(
      user_email TEXT PRIMARY KEY,
      uid TEXT DEFAULT '',
      plan TEXT NOT NULL,
      entitled INTEGER NOT NULL,
      lease_token TEXT NOT NULL,
      expires_at_ms INTEGER NOT NULL,
      machine_id TEXT NOT NULL,
      verified_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sg_plan_seals(
      user_id INTEGER PRIMARY KEY,
      plan TEXT NOT NULL,
      seal_mac TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS vip_allowlist(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL,
      identifier_type TEXT NOT NULL CHECK(identifier_type IN ('email','uid')),
      tier_grant TEXT NOT NULL DEFAULT 'full_academy' CHECK(tier_grant IN ('pro','full_academy')),
      note TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(identifier, identifier_type)
    );
    CREATE INDEX IF NOT EXISTS idx_vip_allowlist_lookup
      ON vip_allowlist(identifier, identifier_type);
    CREATE TABLE IF NOT EXISTS cloud_assets(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_uid TEXT NOT NULL,
      cloud_id TEXT NOT NULL,
      sha TEXT NOT NULL,
      filename TEXT NOT NULL,
      ext TEXT DEFAULT 'jpg',
      mime_type TEXT DEFAULT 'image/jpeg',
      bytes INTEGER DEFAULT 0,
      width INTEGER DEFAULT 0,
      height INTEGER DEFAULT 0,
      edit TEXT DEFAULT '',
      rating INTEGER DEFAULT 0,
      flag TEXT DEFAULT 'none',
      keywords TEXT DEFAULT '',
      camera TEXT DEFAULT '',
      lens TEXT DEFAULT '',
      focal REAL,
      fnum REAL,
      shutter REAL,
      iso INTEGER,
      sharp REAL,
      taken TEXT,
      device_label TEXT DEFAULT '',
      deleted INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(owner_uid, cloud_id)
    );
    CREATE INDEX IF NOT EXISTS idx_cloud_assets_owner_active
      ON cloud_assets(owner_uid, deleted, updated_at);
    CREATE INDEX IF NOT EXISTS idx_cloud_assets_owner_sha
      ON cloud_assets(owner_uid, sha);
    CREATE TABLE IF NOT EXISTS user_seen_versions(
      user_key TEXT PRIMARY KEY,
      last_seen_version TEXT DEFAULT '',
      onboarding_completed INTEGER DEFAULT 0,
      preferred_mode TEXT DEFAULT 'pro',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS people_faces(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      photo_id INTEGER NOT NULL,
      person_name TEXT DEFAULT '',
      box_x REAL NOT NULL,
      box_y REAL NOT NULL,
      box_w REAL NOT NULL,
      box_h REAL NOT NULL,
      confidence REAL DEFAULT 0.75,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_photos_rating_flag ON photos(rating, flag, master);
    CREATE INDEX IF NOT EXISTS idx_photos_camera_lens ON photos(camera, lens, master);
    CREATE INDEX IF NOT EXISTS idx_photos_taken ON photos(taken);
    CREATE INDEX IF NOT EXISTS idx_photos_sharp ON photos(sharp);
    CREATE INDEX IF NOT EXISTS idx_photos_iso ON photos(iso);
    CREATE INDEX IF NOT EXISTS idx_photos_master ON photos(master, id);
    CREATE INDEX IF NOT EXISTS idx_photos_ext ON photos(ext);
    CREATE INDEX IF NOT EXISTS idx_cp_photo ON cp(photo_id, collection_id);
    CREATE INDEX IF NOT EXISTS idx_photo_meta_lrc_label ON photo_meta_lrc(color_label, stack_id);
    CREATE INDEX IF NOT EXISTS idx_people_faces_name ON people_faces(person_name, photo_id);
    CREATE INDEX IF NOT EXISTS idx_people_faces_photo ON people_faces(photo_id);
  `);

  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'whop_membership_id')) {
    db.exec("ALTER TABLE users ADD COLUMN whop_membership_id TEXT DEFAULT ''");
  }
  const photoCols = db.prepare('PRAGMA table_info(photos)').all() as Array<{ name: string }>;
  if (!photoCols.some((c) => c.name === 'source_path')) {
    db.exec("ALTER TABLE photos ADD COLUMN source_path TEXT DEFAULT ''");
  }
}

ensureSchema();

export interface PhotoRow {
  id: number;
  sha: string;
  filename: string;
  ext: string;
  rating: number;
  flag: string;
  edit: string | null;
  created: string;
  keywords: string | null;
  master: number | null;
  taken: string | null;
  camera: string | null;
  lens: string | null;
  focal: number | null;
  fnum: number | null;
  shutter: number | null;
  iso: number | null;
  sharp: number | null;
  source_path?: string | null;
}

export function libPath(kind: 'originals' | 'thumbs' | 'backups' | 'exports' | 'models', id: number | string, ext?: string): string {
  return path.join(LIB_ROOT, kind, `${id}.${ext || 'jpg'}`);
}

export function sourceId(row: { id: number; master?: number | null }): number {
  return row.master || row.id;
}

export function isPathInsideLibrary(filePath: string): boolean {
  if (!filePath) return false;
  const rel = path.relative(LIB_ROOT, path.resolve(filePath));
  return Boolean(rel && !rel.startsWith('..') && !path.isAbsolute(rel));
}

export function resolveOriginalPath(row: { id: number; master?: number | null; ext?: string | null; source_path?: string | null }): string {
  const sid = sourceId(row);
  const managed = libPath('originals', sid, row.ext || 'jpg');
  if (fs.existsSync(managed)) return managed;
  const direct = String(row.source_path || '').trim();
  if (direct && fs.existsSync(direct)) return direct;
  if (row.master) {
    const masterRow = db.prepare('SELECT id, ext, source_path FROM photos WHERE id = ?').get(row.master) as { id: number; ext: string; source_path?: string | null } | undefined;
    const masterDirect = String(masterRow?.source_path || '').trim();
    if (masterDirect && fs.existsSync(masterDirect)) return masterDirect;
  }
  return direct || managed;
}

export function getFreeDiskBytes(targetDir: string = LIB_ROOT): number | null {
  try {
    const statfs = (fs as any).statfsSync;
    if (typeof statfs === 'function') {
      const st = statfs(targetDir);
      const bavail = Number(st?.bavail ?? st?.bfree);
      const bsize = Number(st?.bsize);
      if (Number.isFinite(bavail) && Number.isFinite(bsize) && bsize > 0 && bavail >= 0) {
        return bavail * bsize;
      }
    }
  } catch {
    // ignore on platforms without statfsSync
  }
  return null;
}

export function getPhotoRow(id: number): PhotoRow | undefined {
  return db.prepare('SELECT * FROM photos WHERE id = ?').get(id) as PhotoRow | undefined;
}

export function getReleaseVersion(): string {
  const roots = DELTA_DIR ? [DELTA_DIR, APP_ROOT] : [APP_ROOT];
  for (const root of roots) {
    const manifestPath = path.join(root, 'releases.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        if (m?.currentVersion) return String(m.currentVersion).trim();
      } catch {
        // ignore
      }
    }
    const candidates = [
      path.join(root, 'VERSION'),
      path.join(root, 'package.json'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          if (p.endsWith('package.json')) {
            const pkg = JSON.parse(fs.readFileSync(p, 'utf8'));
            if (pkg?.version) return String(pkg.version);
          } else {
            const txt = fs.readFileSync(p, 'utf8').trim();
            if (txt) return txt;
          }
        } catch {
          // ignore
        }
      }
    }
  }
  return '1.86.8';
}

export interface BackupEntry {
  name: string;
  when: string;
  size: number;
}

export function listBackups(): BackupEntry[] {
  const dir = path.join(LIB_ROOT, 'backups');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).sort().reverse();
  const out: BackupEntry[] = [];
  for (const name of files) {
    const m = /^library-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})\.db$/.exec(name);
    if (!m) continue;
    const when = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
    const full = path.join(dir, name);
    try {
      out.push({ name, when, size: fs.statSync(full).size });
    } catch {
      // ignore
    }
  }
  return out;
}

let backupPromise: Promise<string> | null = null;

export async function makeBackup(): Promise<string> {
  if (backupPromise) return backupPromise;
  backupPromise = (async () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const name = `library-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.db`;
    const dst = path.join(LIB_ROOT, 'backups', name);
    await db.backup(dst);
    const all = listBackups();
    for (const old of all.slice(14)) {
      try {
        fs.unlinkSync(path.join(LIB_ROOT, 'backups', old.name));
      } catch {
        // ignore
      }
    }
    return name;
  })();
  try {
    return await backupPromise;
  } finally {
    backupPromise = null;
  }
}

export async function autoBackup(minAgeSec = 0): Promise<void> {
  if ((db as any).inTransaction || backupPromise) return;
  const b = listBackups();
  if (!b.length) {
    await makeBackup();
    return;
  }
  const ageSec = (Date.now() - new Date(b[0].when).getTime()) / 1000;
  if (ageSec > minAgeSec) {
    await makeBackup();
  }
}

export function getMachineId(): string {
  const row = db.prepare("SELECT v FROM sg_defender_state WHERE k = 'machine_id'").get() as { v: string } | undefined;
  if (row?.v) return row.v;
  const id = crypto.createHash('sha256').update(`${process.platform}:${process.arch}:${APP_ROOT}:${crypto.randomUUID()}`).digest('hex').slice(0, 32);
  db.prepare("INSERT OR REPLACE INTO sg_defender_state(k, v) VALUES('machine_id', ?)").run(id);
  return id;
}

export function getDefenderState(k: string): string | null {
  const row = db.prepare('SELECT v FROM sg_defender_state WHERE k = ?').get(k) as { v: string } | undefined;
  return row ? row.v : null;
}

export function setDefenderState(k: string, v: string): void {
  db.prepare('INSERT OR REPLACE INTO sg_defender_state(k, v) VALUES(?, ?)').run(k, v);
}
