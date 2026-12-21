import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  APP_ROOT,
  LIB_ROOT,
  db,
  getDefenderState,
  getMachineId,
  getReleaseVersion,
  setDefenderState,
} from './db.js';

export const DEFENDER_VERSION = 2;
export const FIREBASE_PROJECT_ID = 'key-reference-vl37k';
export const OFFLINE_LEASE_TTL_MS = 10 * 60 * 1000; // 10 minutes max offline window before online re-verify is required
const CLOCK_ROLLBACK_TOLERANCE_MS = 120_000;

const ROOT_TRACKED_FILES = [
  'server.ts',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  'server_config.json',
  'VERSION',
  'releases.json',
  'capacitor.config.ts',
  'electron-builder.yml',
];

const TRACKED_SUBDIRS = [
  'server',
  'public/static/js',
  'public/static/css',
  'public/legal',
  'src',
  'src-tauri',
  'capacitor',
  'scripts',
  'electron',
];

const CRITICAL_FILES = [
  'server.ts',
  'server/defender.ts',
  'server/publish.ts',
  'server/db.ts',
  'server_config.json',
  'index.html',
  'public/static/js/10-publish-ready.js',
  'public/static/js/14-firebase-bridge.js',
  'public/static/js/16-onboarding-academy.js',
];

export interface ServerDefenderConfig {
  present: boolean;
  corruptConfig?: boolean;
  serverUrl: string;
  connectedLicenseRequired: boolean;
  allowLocalSandboxConfirm: boolean;
  allowLocalAuthFallback: boolean;
  requireIntegrityManifest: boolean;
  allowDebugger: boolean;
  allowLoopbackForDev: boolean;
  minDefenderVersion: number;
  publicKeyId: string;
  publicKeyPem: string;
}

export interface HostKeyPair {
  keyId: string;
  privateKeyPem: string;
  publicKeyPem: string;
}

let cachedHostKeys: HostKeyPair | null = null;
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
let cachedIntegrityResult: { checkedAt: number; result: IntegrityCheckResult; statSig: string } | null = null;

let cachedEphemeralSecret = '';

export function getLicenseSecret(): string {
  const fromEnv =
    process.env.SHUTTERGLASS_LICENSE_SECRET ||
    process.env.WHOP_WEBHOOK_SECRET ||
    process.env.SPE_WEBHOOK_SECRET ||
    '';
  if (fromEnv.trim()) return fromEnv.trim();
  if (cachedEphemeralSecret) return cachedEphemeralSecret;
  const stored = getDefenderState('ephemeral_license_secret');
  if (stored && /^[0-9a-f]{64}$/i.test(stored.trim())) {
    cachedEphemeralSecret = stored.trim();
    return cachedEphemeralSecret;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  setDefenderState('ephemeral_license_secret', generated);
  cachedEphemeralSecret = generated;
  return generated;
}

export function getOrCreateHostKeyPair(): HostKeyPair {
  if (cachedHostKeys) return cachedHostKeys;

  const envPriv = String(process.env.SHUTTERGLASS_LICENSE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const envPub = String(process.env.SHUTTERGLASS_LICENSE_PUBLIC_KEY || '').replace(/\\n/g, '\n').trim();
  if (envPriv && envPub) {
    const keyId = crypto.createHash('sha256').update(envPub).digest('hex').slice(0, 16);
    cachedHostKeys = { keyId, privateKeyPem: envPriv, publicKeyPem: envPub };
    return cachedHostKeys;
  }

  const privPath = path.join(LIB_ROOT, 'defender-private.pem');
  const pubPath = path.join(LIB_ROOT, 'defender-public.pem');

  if (fs.existsSync(privPath) && fs.existsSync(pubPath)) {
    try {
      const privateKeyPem = fs.readFileSync(privPath, 'utf8');
      const publicKeyPem = fs.readFileSync(pubPath, 'utf8');
      if (privateKeyPem.includes('PRIVATE KEY') && publicKeyPem.includes('PUBLIC KEY')) {
        const keyId = crypto.createHash('sha256').update(publicKeyPem).digest('hex').slice(0, 16);
        cachedHostKeys = { keyId, privateKeyPem, publicKeyPem };
        return cachedHostKeys;
      }
    } catch {
      // regenerate cleanly below
    }
  }

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  try {
    fs.mkdirSync(LIB_ROOT, { recursive: true });
    fs.writeFileSync(privPath, privateKey, { mode: 0o600 });
    fs.writeFileSync(pubPath, publicKey, { mode: 0o644 });
  } catch {
    // ignore read-only disk environments
  }
  const keyId = crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 16);
  cachedHostKeys = { keyId, privateKeyPem: privateKey, publicKeyPem: publicKey };
  return cachedHostKeys;
}

export function signPayloadEcdsa(payload: string): string {
  const { privateKeyPem } = getOrCreateHostKeyPair();
  const signer = crypto.createSign('SHA256');
  signer.update(payload, 'utf8');
  signer.end();
  return signer.sign(privateKeyPem).toString('hex');
}

export function verifyPayloadEcdsa(payload: string, sigHex: string, publicKeyPem: string): boolean {
  try {
    if (!sigHex || !publicKeyPem || !/^[0-9a-fA-F]+$/.test(sigHex)) return false;
    const verifier = crypto.createVerify('SHA256');
    verifier.update(payload, 'utf8');
    verifier.end();
    return verifier.verify(publicKeyPem, Buffer.from(sigHex, 'hex'));
  } catch {
    return false;
  }
}

export function isLoopbackUrl(urlStr: string): boolean {
  const low = String(urlStr || '').trim().toLowerCase();
  if (!low) return false;
  try {
    const u = new URL(low);
    const h = u.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h === '0.0.0.0';
  } catch {
    return (
      low.startsWith('http://127.0.0.1') ||
      low.startsWith('http://localhost') ||
      low.startsWith('https://127.0.0.1') ||
      low.startsWith('https://localhost')
    );
  }
}

export function loadServerConfig(hereDir = APP_ROOT): ServerDefenderConfig {
  const envUrl = String(process.env.SHUTTERGLASS_SERVER_URL || '').trim().replace(/\/+$/, '');
  const cfgPath = path.join(path.resolve(hereDir), 'server_config.json');
  const hostPub = getOrCreateHostKeyPair();

  const isRemoteClient = process.env.SHUTTERGLASS_REMOTE_LICENSE_CLIENT === 'true';
  const defaultCfg: ServerDefenderConfig = {
    present: false,
    serverUrl: envUrl,
    connectedLicenseRequired: isRemoteClient && Boolean(envUrl),
    allowLocalSandboxConfirm: process.env.NODE_ENV !== 'production',
    allowLocalAuthFallback: process.env.NODE_ENV !== 'production',
    requireIntegrityManifest: isRemoteClient,
    allowDebugger: process.env.NODE_ENV !== 'production',
    allowLoopbackForDev: process.env.NODE_ENV !== 'production',
    minDefenderVersion: DEFENDER_VERSION,
    publicKeyId: hostPub.keyId,
    publicKeyPem: String(process.env.SHUTTERGLASS_LICENSE_PUBLIC_KEY || '').replace(/\\n/g, '\n').trim() || hostPub.publicKeyPem,
  };

  if (!fs.existsSync(cfgPath)) return defaultCfg;

  try {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        ...defaultCfg,
        present: true,
        corruptConfig: true,
        connectedLicenseRequired: true,
        allowLocalSandboxConfirm: false,
        allowLocalAuthFallback: false,
        requireIntegrityManifest: true,
      };
    }
    const url = String(raw.serverUrl || envUrl || '').trim().replace(/\/+$/, '');
    const connected = Boolean(raw.connectedLicenseRequired ?? Boolean(url));
    return {
      present: true,
      serverUrl: url,
      connectedLicenseRequired: connected,
      allowLocalSandboxConfirm: Boolean(raw.allowLocalSandboxConfirm ?? !connected),
      allowLocalAuthFallback: Boolean(raw.allowLocalAuthFallback ?? !connected),
      requireIntegrityManifest: Boolean(raw.requireIntegrityManifest ?? connected),
      allowDebugger: Boolean(raw.allowDebugger ?? false),
      allowLoopbackForDev: Boolean(raw.allowLoopbackForDev ?? false),
      minDefenderVersion: Number(raw.minDefenderVersion || DEFENDER_VERSION),
      publicKeyId: String(raw.publicKeyId || ''),
      publicKeyPem: String(raw.publicKeyPem || '').trim(),
    };
  } catch {
    return {
      ...defaultCfg,
      present: true,
      corruptConfig: true,
      connectedLicenseRequired: true,
      allowLocalSandboxConfirm: false,
      allowLocalAuthFallback: false,
      requireIntegrityManifest: true,
    };
  }
}

export function sha256Buffer(buf: Buffer | string): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function collectTrackedFileHashesFromDisk(hereDir = APP_ROOT): { files: Record<string, string>; statSig: string } {
  const hereAbs = path.resolve(hereDir);
  const files: Record<string, string> = {};
  const statParts: string[] = [];

  const recordFile = (relPath: string, absPath: string) => {
    try {
      const st = fs.statSync(absPath);
      if (!st.isFile()) return;
      const normRel = relPath.replace(/\\/g, '/');
      files[normRel] = sha256Buffer(fs.readFileSync(absPath));
      statParts.push(`${normRel}:${st.size}:${Math.floor(st.mtimeMs)}`);
    } catch {
      // ignore missing optional files
    }
  };

  for (const rel of ROOT_TRACKED_FILES) {
    recordFile(rel, path.join(hereAbs, rel));
  }

  for (const sub of TRACKED_SUBDIRS) {
    const subAbs = path.join(hereAbs, sub);
    if (!fs.existsSync(subAbs)) continue;
    const walk = (dir: string) => {
      const items = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      for (const item of items) {
        if (item.name.startsWith('.')) continue;
        if (['target', 'build', 'Pods', 'node_modules', 'dist', 'library'].includes(item.name)) continue;
        const abs = path.join(dir, item.name);
        if (item.isDirectory()) {
          walk(abs);
        } else if (item.isFile()) {
          const rel = path.relative(hereAbs, abs).replace(/\\/g, '/');
          recordFile(rel, abs);
        }
      }
    };
    walk(subAbs);
  }

  const sorted: Record<string, string> = {};
  for (const k of Object.keys(files).sort()) sorted[k] = files[k];
  return { files: sorted, statSig: statParts.sort().join('|') };
}

export function isTrackedIntegrityPath(relZipPath: string): boolean {
  const norm = relZipPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (ROOT_TRACKED_FILES.includes(norm)) return true;
  return TRACKED_SUBDIRS.some((sub) => norm.startsWith(`${sub}/`));
}

export function computeFilesDigest(filesMap: Record<string, string>): string {
  const sorted: Record<string, string> = {};
  for (const k of Object.keys(filesMap).sort()) sorted[k] = filesMap[k];
  return sha256Buffer(JSON.stringify(sorted));
}

export interface IntegrityManifest {
  version: string;
  minDefenderVersion: number;
  generatedAt: string;
  serverUrl: string;
  keyId: string;
  files: Record<string, string>;
  digest: string;
  ecdsaSig: string;
}

export function buildSignedIntegrityManifest(opts: {
  version: string;
  serverUrl: string;
  files: Record<string, string>;
}): IntegrityManifest {
  const sorted: Record<string, string> = {};
  for (const k of Object.keys(opts.files).sort()) sorted[k] = opts.files[k];
  const digest = computeFilesDigest(sorted);
  const cleanUrl = String(opts.serverUrl || '').trim().replace(/\/+$/, '');
  const payload = `${opts.version}|${cleanUrl}|${digest}`;
  const { keyId } = getOrCreateHostKeyPair();
  return {
    version: opts.version,
    minDefenderVersion: DEFENDER_VERSION,
    generatedAt: new Date().toISOString(),
    serverUrl: cleanUrl,
    keyId,
    files: sorted,
    digest,
    ecdsaSig: signPayloadEcdsa(payload),
  };
}

export interface IntegrityCheckResult {
  ok: boolean;
  code: string;
  message?: string;
  mismatched: string[];
  digest?: string;
  ecdsaVerified?: boolean;
}

export function verifyFileIntegrity(hereDir = APP_ROOT, cfg?: ServerDefenderConfig): IntegrityCheckResult {
  const hereAbs = path.resolve(hereDir);
  const serverCfg = cfg || loadServerConfig(hereAbs);
  const manifestPath = path.join(hereAbs, '.sg-integrity.json');
  const hasManifest = fs.existsSync(manifestPath);
  const requireManifest = Boolean(serverCfg.requireIntegrityManifest || serverCfg.connectedLicenseRequired || hasManifest);

  if (!hasManifest) {
    if (requireManifest) {
      return {
        ok: false,
        code: 'MISSING_INTEGRITY_MANIFEST',
        message: 'Security integrity manifest (.sg-integrity.json) is missing or was removed.',
        mismatched: ['.sg-integrity.json'],
      };
    }
    return { ok: true, code: 'OK_HOST_DEV', mismatched: [], ecdsaVerified: false };
  }

  let manifest: IntegrityManifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as IntegrityManifest;
  } catch {
    return {
      ok: false,
      code: 'CORRUPT_INTEGRITY_MANIFEST',
      message: 'Security integrity manifest (.sg-integrity.json) is corrupted or unreadable.',
      mismatched: ['.sg-integrity.json'],
    };
  }

  if (!manifest?.files || typeof manifest.files !== 'object' || !Object.keys(manifest.files).length) {
    return {
      ok: false,
      code: 'CORRUPT_INTEGRITY_MANIFEST',
      message: 'Security manifest contains no file hashes.',
      mismatched: ['.sg-integrity.json'],
    };
  }

  const computedDigest = computeFilesDigest(manifest.files);
  if (manifest.digest !== computedDigest) {
    return {
      ok: false,
      code: 'MANIFEST_DIGEST_MISMATCH',
      message: 'Security manifest digest failed verification.',
      mismatched: ['.sg-integrity.json'],
    };
  }

  const manifestVer = String(manifest.version || '1.0.0');
  const manifestUrl = String(manifest.serverUrl || '').trim().replace(/\/+$/, '');
  const payload = `${manifestVer}|${manifestUrl}|${computedDigest}`;

  if (!serverCfg.publicKeyPem || !verifyPayloadEcdsa(payload, String(manifest.ecdsaSig || ''), serverCfg.publicKeyPem)) {
    return {
      ok: false,
      code: 'MANIFEST_SIGNATURE_INVALID',
      message: 'Security manifest ECDSA signature failed verification. Official signed release required.',
      mismatched: ['.sg-integrity.json'],
    };
  }

  if (serverCfg.connectedLicenseRequired && serverCfg.serverUrl && manifestUrl && serverCfg.serverUrl !== manifestUrl) {
    return {
      ok: false,
      code: 'SERVER_URL_MISMATCH',
      message: 'License server URL mismatch detected by Photorium Defender.',
      mismatched: ['server_config.json'],
    };
  }

  const now = Date.now();
  const { files: currentFiles, statSig } = collectTrackedFileHashesFromDisk(hereAbs);
  if (cachedIntegrityResult && cachedIntegrityResult.statSig === statSig && now - cachedIntegrityResult.checkedAt < 4000) {
    return cachedIntegrityResult.result;
  }

  const mismatched: string[] = [];
  for (const crit of CRITICAL_FILES) {
    if (manifest.files[crit] && currentFiles[crit] !== manifest.files[crit]) {
      mismatched.push(crit);
    }
  }
  for (const [rel, expectedHash] of Object.entries(manifest.files)) {
    if (!mismatched.includes(rel) && currentFiles[rel] !== expectedHash) {
      mismatched.push(rel);
    }
  }

  const result: IntegrityCheckResult = mismatched.length
    ? {
        ok: false,
        code: 'FILE_INTEGRITY_MISMATCH',
        message: `Modified or cracked application files detected: ${mismatched.slice(0, 5).join(', ')}`,
        mismatched,
        digest: computedDigest,
        ecdsaVerified: true,
      }
    : {
        ok: true,
        code: 'OK',
        mismatched: [],
        digest: computedDigest,
        ecdsaVerified: true,
      };

  cachedIntegrityResult = { checkedAt: now, result, statSig };
  return result;
}

export function checkRuntimeSecurity(cfg: ServerDefenderConfig): { ok: boolean; code: string; message?: string } {
  if (!cfg.present) return { ok: true, code: 'OK' };

  if (cfg.corruptConfig) {
    return {
      ok: false,
      code: 'CORRUPT_SERVER_CONFIG',
      message: 'server_config.json was corrupted or tampered with.',
    };
  }

  if (cfg.connectedLicenseRequired && cfg.serverUrl && !cfg.allowLoopbackForDev && isLoopbackUrl(cfg.serverUrl)) {
    return {
      ok: false,
      code: 'LOOPBACK_LICENSE_SERVER_BLOCKED',
      message: 'Redirecting the Photorium license server to localhost/127.0.0.1 is blocked by Defender.',
    };
  }

  if (!cfg.allowDebugger) {
    const badExec = process.execArgv.some((a) => /^--(inspect|inspect-brk|debug|require|-r\b)/.test(a));
    if (badExec) {
      return {
        ok: false,
        code: 'DEBUGGER_ATTACHED',
        message: 'Debugger or preload flag detected. Close attached debuggers to run Photorium.',
      };
    }
    const nodeOpts = String(process.env.NODE_OPTIONS || '');
    if (/--(inspect|inspect-brk|debug|require)\b/.test(nodeOpts) || process.env.LD_PRELOAD || process.env.DYLD_INSERT_LIBRARIES) {
      return {
        ok: false,
        code: 'ENV_INJECTION_DETECTED',
        message: 'Runtime injection environment variables are blocked by Photorium Defender.',
      };
    }
  }

  return { ok: true, code: 'OK' };
}

function stateMac(machineId: string, installSalt: string, maxSeenMs: number): string {
  return crypto.createHmac('sha256', getLicenseSecret()).update(`${machineId}|${installSalt}|${maxSeenMs}`).digest('hex');
}

export function signUserPlanSeal(userId: number, plan: string): string {
  return crypto.createHmac('sha256', getLicenseSecret()).update(`seal:${userId}:${plan}`).digest('hex');
}

export function recordUserPlanSeal(userId: number, plan: string): void {
  const seal = signUserPlanSeal(userId, plan);
  setDefenderState(`plan_seal:${userId}`, JSON.stringify({ plan, seal }));
  db.prepare(
    `INSERT INTO sg_plan_seals(user_id, plan, seal_mac, updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(user_id) DO UPDATE SET plan=excluded.plan, seal_mac=excluded.seal_mac, updated_at=CURRENT_TIMESTAMP`
  ).run(userId, plan, seal);
}

export function verifyMonotonicClock(cfg?: ServerDefenderConfig): { ok: boolean; code: string; message?: string; machineId: string } {
  const machineId = getMachineId();
  const curMs = Date.now();
  const curSecretFp = sha256Buffer(getLicenseSecret()).slice(0, 16);
  let installSalt = getDefenderState('install_salt');
  let maxSeenStr = getDefenderState('max_seen_utc_ms');
  let stateMacStr = getDefenderState('state_mac');
  const storedSecretFp = getDefenderState('clock_secret_fp');

  if (!installSalt || !maxSeenStr || !stateMacStr) {
    installSalt = crypto.randomBytes(16).toString('hex');
    const mac = stateMac(machineId, installSalt, curMs);
    setDefenderState('install_salt', installSalt);
    setDefenderState('max_seen_utc_ms', String(curMs));
    setDefenderState('state_mac', mac);
    setDefenderState('clock_secret_fp', curSecretFp);
    return { ok: true, code: 'OK', machineId };
  }

  let maxSeen = Number(maxSeenStr);
  const expectedMac = stateMac(machineId, installSalt, maxSeen);
  const macMatches =
    Number.isFinite(maxSeen) &&
    stateMacStr.length === expectedMac.length &&
    crypto.timingSafeEqual(Buffer.from(stateMacStr.toLowerCase()), Buffer.from(expectedMac.toLowerCase()));

  if (!macMatches) {
    if (!cfg?.present && Number.isFinite(maxSeen) && storedSecretFp !== curSecretFp) {
      if (curMs < maxSeen - CLOCK_ROLLBACK_TOLERANCE_MS) {
        return {
          ok: false,
          code: 'CLOCK_ROLLBACK_DETECTED',
          message: 'System clock rollback detected. Restore accurate network time to verify your 7-day trial or subscription.',
          machineId,
        };
      }
      maxSeen = Math.max(curMs, maxSeen);
      setDefenderState('max_seen_utc_ms', String(maxSeen));
      setDefenderState('state_mac', stateMac(machineId, installSalt, maxSeen));
      setDefenderState('clock_secret_fp', curSecretFp);
      return { ok: true, code: 'OK', machineId };
    }
    return {
      ok: false,
      code: 'DB_CLOCK_TAMPER_DETECTED',
      message: 'Defender clock watermark in SQLite was tampered with.',
      machineId,
    };
  }

  if (storedSecretFp !== curSecretFp) {
    setDefenderState('clock_secret_fp', curSecretFp);
  }

  if (curMs < maxSeen - CLOCK_ROLLBACK_TOLERANCE_MS) {
    return {
      ok: false,
      code: 'CLOCK_ROLLBACK_DETECTED',
      message: 'System clock rollback detected. Restore accurate network time to verify your 7-day trial or subscription.',
      machineId,
    };
  }

  if (curMs > maxSeen) {
    const nextMac = stateMac(machineId, installSalt, curMs);
    setDefenderState('max_seen_utc_ms', String(curMs));
    setDefenderState('state_mac', nextMac);
  }

  return { ok: true, code: 'OK', machineId };
}

export function verifyUserRowIntegrity(user: Record<string, any> | null): { ok: boolean; code: string; message?: string } {
  if (!user || user.plan !== 'pro') return { ok: true, code: 'OK' };
  const uid = Number(user.id);
  const expected = signUserPlanSeal(uid, 'pro');

  const sealRow = db.prepare('SELECT plan, seal_mac FROM sg_plan_seals WHERE user_id = ?').get(uid) as
    | { plan: string; seal_mac: string }
    | undefined;
  if (
    sealRow &&
    sealRow.plan === 'pro' &&
    sealRow.seal_mac.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sealRow.seal_mac.toLowerCase()), Buffer.from(expected.toLowerCase()))
  ) {
    return { ok: true, code: 'OK' };
  }

  const rawSeal = getDefenderState(`plan_seal:${uid}`);
  if (rawSeal) {
    try {
      const parsed = JSON.parse(rawSeal);
      if (
        parsed?.plan === 'pro' &&
        typeof parsed?.seal === 'string' &&
        parsed.seal.length === expected.length &&
        crypto.timingSafeEqual(Buffer.from(parsed.seal.toLowerCase()), Buffer.from(expected.toLowerCase()))
      ) {
        return { ok: true, code: 'OK' };
      }
    } catch {
      // fall through
    }
  }

  const paid = db.prepare("SELECT id FROM orders WHERE user_id = ? AND status = 'paid' LIMIT 1").get(uid);
  if (paid) {
    recordUserPlanSeal(uid, 'pro');
    return { ok: true, code: 'OK' };
  }

  return {
    ok: false,
    code: 'PLAN_TAMPER_DETECTED',
    message: 'Unauthorized database license modification detected for Pro plan.',
  };
}

export interface LicenseLeaseClaims {
  uid: string;
  email: string;
  plan: 'trial' | 'pro' | 'expired' | 'canceled';
  entitled: boolean;
  activePlanId: string;
  isVip?: boolean;
  accessLevel?: 'pro' | 'full_academy';
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  machineId: string;
  issuedAtMs: number;
  expiresAtMs: number;
  keyId: string;
}

export function issueLicenseLease(claims: Omit<LicenseLeaseClaims, 'issuedAtMs' | 'expiresAtMs' | 'keyId'>, ttlMs = OFFLINE_LEASE_TTL_MS): {
  leaseToken: string;
  claims: LicenseLeaseClaims;
} {
  const nowMs = Date.now();
  const { keyId } = getOrCreateHostKeyPair();
  let expMs = nowMs + Math.max(60_000, ttlMs);
  if (claims.plan === 'trial' && claims.trialEndsAt) {
    const tEnd = new Date(claims.trialEndsAt).getTime();
    if (Number.isFinite(tEnd) && tEnd > nowMs && tEnd < expMs) {
      expMs = tEnd;
    }
  }
  const fullClaims: LicenseLeaseClaims = {
    ...claims,
    issuedAtMs: nowMs,
    expiresAtMs: expMs,
    keyId,
  };
  const b64 = Buffer.from(JSON.stringify(fullClaims), 'utf8').toString('base64url');
  const sigHex = signPayloadEcdsa(b64);
  return { leaseToken: `${b64}.${sigHex}`, claims: fullClaims };
}

export function verifyLeaseToken(
  leaseToken: string,
  expectedMachineId?: string,
  cfg?: ServerDefenderConfig
): { ok: boolean; code: string; message?: string; claims?: LicenseLeaseClaims } {
  const tok = String(leaseToken || '').trim();
  const dotIdx = tok.indexOf('.');
  if (dotIdx <= 0) {
    return { ok: false, code: 'LEASE_INVALID', message: 'Malformed server license lease token.' };
  }
  const b64Part = tok.slice(0, dotIdx);
  const sigHex = tok.slice(dotIdx + 1).trim();
  const serverCfg = cfg || loadServerConfig();
  const pubPem = serverCfg.publicKeyPem || getOrCreateHostKeyPair().publicKeyPem;

  if (!verifyPayloadEcdsa(b64Part, sigHex, pubPem)) {
    return { ok: false, code: 'LEASE_SIGNATURE_INVALID', message: 'License lease signature rejected by Defender.' };
  }

  let claims: LicenseLeaseClaims;
  try {
    claims = JSON.parse(Buffer.from(b64Part, 'base64url').toString('utf8')) as LicenseLeaseClaims;
  } catch {
    return { ok: false, code: 'LEASE_DECODE_FAILED', message: 'Could not decode server license lease.' };
  }

  if (expectedMachineId && claims.machineId !== expectedMachineId) {
    return { ok: false, code: 'LEASE_MACHINE_MISMATCH', message: 'License lease is bound to a different machine.' };
  }

  const nowMs = Date.now();
  if (!Number.isFinite(claims.expiresAtMs) || claims.expiresAtMs <= nowMs) {
    return { ok: false, code: 'LEASE_EXPIRED', message: 'Offline license lease expired. Connect to the internet to re-verify your subscription.' };
  }

  return { ok: true, code: 'OK', claims };
}

export function upsertLicenseLease(claims: LicenseLeaseClaims, leaseToken: string): void {
  const email = String(claims.email || '').trim().toLowerCase();
  if (!email) return;
  db.prepare(
    `INSERT INTO sg_license_leases(user_email, uid, plan, entitled, lease_token, expires_at_ms, machine_id, verified_at)
     VALUES(?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(user_email) DO UPDATE SET
       uid=excluded.uid,
       plan=excluded.plan,
       entitled=excluded.entitled,
       lease_token=excluded.lease_token,
       expires_at_ms=excluded.expires_at_ms,
       machine_id=excluded.machine_id,
       verified_at=CURRENT_TIMESTAMP`
  ).run(
    email,
    String(claims.uid || ''),
    String(claims.plan || 'expired'),
    claims.entitled ? 1 : 0,
    leaseToken,
    Number(claims.expiresAtMs || 0),
    String(claims.machineId || '')
  );
}

export function getValidCachedLease(
  email: string,
  machineId: string,
  cfg?: ServerDefenderConfig
): LicenseLeaseClaims | null {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;
  const row = db.prepare('SELECT lease_token FROM sg_license_leases WHERE user_email = ?').get(cleanEmail) as
    | { lease_token: string }
    | undefined;
  if (!row?.lease_token) return null;
  const ver = verifyLeaseToken(row.lease_token, machineId, cfg);
  if (!ver.ok || !ver.claims) return null;
  return ver.claims;
}

export async function syncRemoteLicense(opts: {
  cfg: ServerDefenderConfig;
  idToken?: string;
  email: string;
  uid?: string;
  machineId: string;
  digest?: string;
}): Promise<{
  ok: boolean;
  statusCode: number;
  code: string;
  message?: string;
  claims?: LicenseLeaseClaims;
  leaseToken?: string;
}> {
  const cleanUrl = String(opts.cfg.serverUrl || '').trim().replace(/\/+$/, '');
  if (!cleanUrl || (!cleanUrl.startsWith('https://') && !cleanUrl.startsWith('http://'))) {
    return {
      ok: false,
      statusCode: 403,
      code: 'INVALID_LICENSE_SERVER',
      message: 'Photorium License Server URL is missing or invalid.',
    };
  }
  if (!opts.cfg.allowLoopbackForDev && isLoopbackUrl(cleanUrl)) {
    return {
      ok: false,
      statusCode: 403,
      code: 'LOOPBACK_LICENSE_SERVER_BLOCKED',
      message: 'Redirecting the license server to localhost/127.0.0.1 is blocked by Photorium Defender.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(`${cleanUrl}/api/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        idToken: opts.idToken || '',
        email: opts.email,
        uid: opts.uid || '',
        machineId: opts.machineId,
        clientVersion: getReleaseVersion(),
        integrityDigest: opts.digest || '',
      }),
    });
    clearTimeout(timer);

    const data = (await resp.json().catch(() => ({}))) as Record<string, any>;
    if (!resp.ok) {
      return {
        ok: false,
        statusCode: resp.status || 403,
        code: String(data?.code || `HTTP_${resp.status}`),
        message: String(data?.error || data?.message || `License server rejected verification (${resp.status}).`),
      };
    }

    const leaseToken = String(data?.leaseToken || '');
    const ver = verifyLeaseToken(leaseToken, opts.machineId, opts.cfg);
    if (!ver.ok || !ver.claims) {
      return {
        ok: false,
        statusCode: 403,
        code: ver.code || 'LEASE_INVALID',
        message: ver.message || 'Server license lease signature rejected.',
      };
    }

    upsertLicenseLease(ver.claims, leaseToken);
    return {
      ok: true,
      statusCode: 200,
      code: 'OK',
      claims: ver.claims,
      leaseToken,
    };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 503,
      code: 'LICENSE_SERVER_UNREACHABLE',
      message: `Cannot verify active subscription with Photorium server (${err?.message || 'offline'}). Connect to the internet and sign in.`,
    };
  }
}

export async function verifyFirebaseIdToken(idToken: string): Promise<{
  ok: boolean;
  code: string;
  message?: string;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  signInProvider?: string;
}> {
  const parts = String(idToken || '').trim().split('.');
  if (parts.length !== 3) {
    return { ok: false, code: 'INVALID_FIREBASE_TOKEN', message: 'Malformed Firebase ID token.' };
  }

  let header: Record<string, any>;
  let payload: Record<string, any>;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return { ok: false, code: 'INVALID_FIREBASE_TOKEN', message: 'Could not decode Firebase ID token.' };
  }

  if (header.alg !== 'RS256' || !header.kid) {
    return { ok: false, code: 'INVALID_FIREBASE_TOKEN', message: 'Unsupported Firebase token algorithm.' };
  }

  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIss ||
    !payload.sub ||
    typeof payload.sub !== 'string' ||
    !Number.isFinite(Number(payload.exp)) ||
    Number(payload.exp) <= nowSec - 60
  ) {
    return { ok: false, code: 'FIREBASE_TOKEN_EXPIRED', message: 'Firebase session token is expired or belongs to another project.' };
  }

  try {
    if (!cachedCerts || cachedCerts.expiresAt <= Date.now()) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!res.ok) {
        return { ok: false, code: 'FIREBASE_CERTS_UNAVAILABLE', message: 'Could not fetch Google Firebase signing certificates.' };
      }
      const certs = (await res.json()) as Record<string, string>;
      const cc = String(res.headers.get('cache-control') || '');
      const m = /max-age=(\d+)/i.exec(cc);
      const maxAgeMs = m ? Math.min(3600_000, Number(m[1]) * 1000) : 1800_000;
      cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
    }

    const certPem = cachedCerts.certs[String(header.kid)];
    if (!certPem) {
      cachedCerts = null;
      return { ok: false, code: 'FIREBASE_KEY_NOT_FOUND', message: 'Firebase token signing key not recognized.' };
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`, 'utf8');
    verifier.end();
    const validSig = verifier.verify(certPem, Buffer.from(parts[2], 'base64url'));
    if (!validSig) {
      return { ok: false, code: 'FIREBASE_SIGNATURE_INVALID', message: 'Firebase ID token signature failed verification.' };
    }

    return {
      ok: true,
      code: 'OK',
      uid: String(payload.sub),
      email: String(payload.email || '').trim().toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
      name: String(payload.name || '').trim(),
      signInProvider: String(payload.firebase?.sign_in_provider || '').trim(),
    };
  } catch (err: any) {
    return {
      ok: false,
      code: 'FIREBASE_VERIFICATION_OFFLINE',
      message: `Unable to verify Firebase token online (${err?.message || 'network unreachable'}).`,
    };
  }
}

export interface HostTrialRecord {
  startedAtMs: number;
  endsAtMs: number;
  canceled: boolean;
}

interface HostTrialLedgerFile {
  v: number;
  entries: Record<string, { startedAtMs: number; endsAtMs: number; canceled: boolean; updatedAtMs: number }>;
}

export function getHostTrialLedgerPath(): string {
  const override = String(process.env.PHOTORIUM_TRIAL_LEDGER_PATH || '').trim();
  if (override) return path.resolve(override);
  return path.join(os.homedir(), '.photorium', 'trial-ledger.json');
}

function hashLedgerKey(prefix: string, rawVal: string): string {
  return crypto.createHash('sha256').update(`${prefix}:${rawVal}`).digest('hex');
}

function buildLedgerKeys(opts: { uid?: string | null; email?: string | null; machineId?: string | null }): string[] {
  const keys: string[] = [];
  const uid = String(opts.uid || '').trim();
  const email = String(opts.email || '').trim().toLowerCase();
  const machineId = String(opts.machineId || '').trim();
  if (uid) keys.push(hashLedgerKey('uid', uid));
  if (email) keys.push(hashLedgerKey('email', email));
  if (machineId) keys.push(hashLedgerKey('machine', machineId));
  return keys;
}

function readHostTrialLedgerFile(): HostTrialLedgerFile {
  const filePath = getHostTrialLedgerPath();
  try {
    if (!fs.existsSync(filePath)) return { v: 1, entries: {} };
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
      return { v: 1, entries: parsed.entries };
    }
  } catch {
    // ignore corrupt ledger file
  }
  return { v: 1, entries: {} };
}

export function readHostTrialRecord(opts: {
  uid?: string | null;
  email?: string | null;
  machineId?: string | null;
}): HostTrialRecord | null {
  const keys = buildLedgerKeys(opts);
  if (!keys.length) return null;
  const ledger = readHostTrialLedgerFile();
  let minStart = Infinity;
  let minEnd = Infinity;
  let canceled = false;
  let found = false;

  for (const k of keys) {
    const entry = ledger.entries[k];
    if (!entry) continue;
    const s = Number(entry.startedAtMs);
    const e = Number(entry.endsAtMs);
    if (Number.isFinite(s) && s > 0 && Number.isFinite(e) && e > 0) {
      found = true;
      if (s < minStart) minStart = s;
      if (e < minEnd) minEnd = e;
      if (entry.canceled) canceled = true;
    }
  }

  if (!found || !Number.isFinite(minStart) || !Number.isFinite(minEnd)) return null;
  return { startedAtMs: minStart, endsAtMs: minEnd, canceled };
}

export function recordHostTrialWindow(opts: {
  uid?: string | null;
  email?: string | null;
  machineId?: string | null;
  startedAtMs: number;
  endsAtMs: number;
  canceled?: boolean;
  trialDurationMs: number;
}): HostTrialRecord {
  const keys = buildLedgerKeys(opts);
  const nowMs = Date.now();
  const baseStart = Number.isFinite(opts.startedAtMs) && opts.startedAtMs > 0 ? Math.min(opts.startedAtMs, nowMs) : nowMs;
  const baseEnd = Number.isFinite(opts.endsAtMs) && opts.endsAtMs > 0 ? Math.min(opts.endsAtMs, baseStart + opts.trialDurationMs) : baseStart + opts.trialDurationMs;

  const existing = readHostTrialRecord(opts);
  const finalStart = existing ? Math.min(existing.startedAtMs, baseStart) : baseStart;
  const maxAllowedEnd = finalStart + opts.trialDurationMs;
  const finalEnd = Math.min(maxAllowedEnd, existing ? Math.min(existing.endsAtMs, baseEnd) : baseEnd);
  const finalCanceled = Boolean(opts.canceled || existing?.canceled);

  if (keys.length) {
    try {
      const ledger = readHostTrialLedgerFile();
      for (const k of keys) {
        const prev = ledger.entries[k];
        const prevStart = Number(prev?.startedAtMs);
        const prevEnd = Number(prev?.endsAtMs);
        const mergedStart = Number.isFinite(prevStart) && prevStart > 0 ? Math.min(prevStart, finalStart) : finalStart;
        const mergedEnd = Math.min(
          mergedStart + opts.trialDurationMs,
          Number.isFinite(prevEnd) && prevEnd > 0 ? Math.min(prevEnd, finalEnd) : finalEnd
        );
        ledger.entries[k] = {
          startedAtMs: mergedStart,
          endsAtMs: mergedEnd,
          canceled: Boolean(finalCanceled || prev?.canceled),
          updatedAtMs: nowMs,
        };
      }
      const ledgerPath = getHostTrialLedgerPath();
      fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
      fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2), { mode: 0o600 });
    } catch {
      // ignore read-only home dirs
    }
  }

  return {
    startedAtMs: finalStart,
    endsAtMs: finalEnd,
    canceled: finalCanceled,
  };
}

export function getOrBindMachineTrial(
  machineId: string,
  userId: number | null,
  trialDurationMs: number,
  seed?: { startedAtMs?: number; endsAtMs?: number; canceled?: boolean }
): { trial_started_at: string; trial_ends_at: string; canceled: number } {
  const existing = db.prepare('SELECT * FROM machine_trials WHERE machine_id = ?').get(machineId) as
    | { machine_id: string; first_user_id: number | null; trial_started_at: string; trial_ends_at: string; canceled: number }
    | undefined;
  const nowMs = Date.now();
  const exStartMs = existing ? Date.parse(existing.trial_started_at) : NaN;
  const exEndMs = existing ? Date.parse(existing.trial_ends_at) : NaN;
  const candStartMs = Number.isFinite(seed?.startedAtMs) && Number(seed?.startedAtMs) > 0
    ? Number(seed!.startedAtMs)
    : Number.isFinite(exStartMs) && exStartMs > 0
      ? exStartMs
      : nowMs;
  const candEndMs = Number.isFinite(seed?.endsAtMs) && Number(seed?.endsAtMs) > 0
    ? Number(seed!.endsAtMs)
    : Number.isFinite(exEndMs) && exEndMs > 0
      ? exEndMs
      : candStartMs + trialDurationMs;

  const synced = recordHostTrialWindow({
    machineId,
    startedAtMs: Number.isFinite(exStartMs) && exStartMs > 0 ? Math.min(exStartMs, candStartMs) : candStartMs,
    endsAtMs: Number.isFinite(exEndMs) && exEndMs > 0 ? Math.min(exEndMs, candEndMs) : candEndMs,
    canceled: Boolean(existing?.canceled || seed?.canceled),
    trialDurationMs,
  });

  const startIso = new Date(synced.startedAtMs).toISOString();
  const endIso = new Date(synced.endsAtMs).toISOString();
  const canceledInt = synced.canceled ? 1 : 0;

  if (existing) {
    if (
      existing.trial_started_at !== startIso ||
      existing.trial_ends_at !== endIso ||
      Number(existing.canceled || 0) !== canceledInt
    ) {
      db.prepare('UPDATE machine_trials SET trial_started_at = ?, trial_ends_at = ?, canceled = ? WHERE machine_id = ?').run(
        startIso,
        endIso,
        canceledInt,
        machineId
      );
    }
    return {
      trial_started_at: startIso,
      trial_ends_at: endIso,
      canceled: canceledInt,
    };
  }

  db.prepare(
    'INSERT INTO machine_trials(machine_id, first_user_id, trial_started_at, trial_ends_at, canceled) VALUES(?,?,?,?,?)'
  ).run(machineId, userId, startIso, endIso, canceledInt);
  return { trial_started_at: startIso, trial_ends_at: endIso, canceled: canceledInt };
}

export interface DefenderCheckResult {
  ok: boolean;
  code: string;
  tamperDetected: boolean;
  message?: string;
  defenderVersion: number;
  machineId: string;
  digest?: string;
  ecdsaVerified?: boolean;
  mismatched?: string[];
  serverConfig: ServerDefenderConfig;
}

export function runDefenderSecurityCheck(user: Record<string, any> | null, hereDir = APP_ROOT): DefenderCheckResult {
  const cfg = loadServerConfig(hereDir);

  const rt = checkRuntimeSecurity(cfg);
  if (!rt.ok) {
    return {
      ok: false,
      code: rt.code,
      tamperDetected: true,
      message: rt.message,
      defenderVersion: DEFENDER_VERSION,
      machineId: getMachineId(),
      serverConfig: cfg,
    };
  }

  const integ = verifyFileIntegrity(hereDir, cfg);
  if (!integ.ok) {
    return {
      ok: false,
      code: integ.code,
      tamperDetected: true,
      message: integ.message,
      mismatched: integ.mismatched,
      defenderVersion: DEFENDER_VERSION,
      machineId: getMachineId(),
      serverConfig: cfg,
    };
  }

  const clk = verifyMonotonicClock(cfg);
  if (!clk.ok) {
    return {
      ok: false,
      code: clk.code,
      tamperDetected: true,
      message: clk.message,
      defenderVersion: DEFENDER_VERSION,
      machineId: clk.machineId,
      digest: integ.digest,
      ecdsaVerified: integ.ecdsaVerified,
      serverConfig: cfg,
    };
  }

  const rowChk = verifyUserRowIntegrity(user);
  if (!rowChk.ok) {
    return {
      ok: false,
      code: rowChk.code,
      tamperDetected: true,
      message: rowChk.message,
      defenderVersion: DEFENDER_VERSION,
      machineId: clk.machineId,
      digest: integ.digest,
      ecdsaVerified: integ.ecdsaVerified,
      serverConfig: cfg,
    };
  }

  return {
    ok: true,
    code: 'OK',
    tamperDetected: false,
    defenderVersion: DEFENDER_VERSION,
    machineId: clk.machineId,
    digest: integ.digest,
    ecdsaVerified: integ.ecdsaVerified,
    serverConfig: cfg,
  };
}
