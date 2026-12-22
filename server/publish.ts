import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  APP_ROOT,
  DELTA_DIR,
  LIB_ROOT,
  PUBLIC_DIR,
  db,
  getReleaseVersion,
  resolveRuntimeAsset,
} from './db.js';
import { verifySignedCloudAssetRequest } from './cloud.js';
import {
  DEFENDER_VERSION,
  buildSignedIntegrityManifest,
  getLicenseSecret,
  getOrBindMachineTrial,
  getOrCreateHostKeyPair,
  getValidCachedLease,
  isLoopbackUrl,
  isTrackedIntegrityPath,
  issueLicenseLease,
  loadServerConfig,
  readHostTrialRecord,
  recordHostTrialWindow,
  recordUserPlanSeal,
  runDefenderSecurityCheck,
  sha256Buffer,
  syncRemoteLicense,
  upsertLicenseLease,
  verifyFirebaseIdToken,
  verifyLeaseToken,
  verifyUserRowIntegrity,
  type ServerDefenderConfig,
} from './defender.js';
import { createZipBuffer } from './lrc2026.js';
import {
  getFirestoreVipRequestState,
  resolveVipAccess,
  resolveVipAccessWithFirestore,
  type VipResolvedAccess,
} from './vip.js';
export const WHOP_CHECKOUT_URL = 'https://whop.com/photorium-2/photorium-subscription/';
const WHOP_MEMBERSHIP_ID_RE = /^mem_[A-Za-z0-9_-]{3,128}$/;
export function sanitizeWhopMembershipId(val: unknown): string {
  const s = String(val || '').trim();
  return WHOP_MEMBERSHIP_ID_RE.test(s) ? s : '';
}

export const DEVICE_TRIAL_BLOCKED_MSG =
  'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.';

export function sanitizeDeviceId(val: unknown): string {
  const s = String(val || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return s.length >= 8 ? s : '';
}

export function checkAndRecordDeviceTrial(input: {
  deviceId: string;
  uid?: string | null;
  email?: string | null;
  trialStartedAtIso: string;
  trialEndsAtIso: string;
  canceled?: boolean;
}): { blocked: boolean; reason: string; row: Record<string, any> | null } {
  const deviceId = sanitizeDeviceId(input.deviceId);
  if (!deviceId) return { blocked: false, reason: '', row: null };
  const uid = String(input.uid || '').trim();
  const email = String(input.email || '').trim().toLowerCase();

  const existing = db.prepare('SELECT * FROM device_trials WHERE device_id = ?').get(deviceId) as
    | Record<string, any>
    | undefined;
  if (existing) {
    const ownerUid = String(existing.first_uid || '').trim();
    const ownerEmail = String(existing.first_email || '').trim().toLowerCase();
    const differentUid = Boolean(uid && ownerUid && ownerUid !== uid);
    const differentEmail = Boolean(!differentUid && !ownerUid && email && ownerEmail && ownerEmail !== email);
    if (differentUid || differentEmail) {
      return { blocked: true, reason: DEVICE_TRIAL_BLOCKED_MSG, row: existing };
    }
    return { blocked: false, reason: '', row: existing };
  }

  db.prepare(
    'INSERT INTO device_trials(device_id, first_uid, first_email, trial_started_at, trial_ends_at, canceled) VALUES(?,?,?,?,?,?)'
  ).run(deviceId, uid, email, input.trialStartedAtIso, input.trialEndsAtIso, input.canceled ? 1 : 0);

  const inserted = db.prepare('SELECT * FROM device_trials WHERE device_id = ?').get(deviceId) as
    | Record<string, any>
    | undefined;
  return { blocked: false, reason: '', row: inserted || null };
}

export const TRIAL_DAYS = 7;
export const TRIAL_DURATION_MS = TRIAL_DAYS * 86400 * 1000;

export const GRANDFATHERED_POLICY = {
  title: 'Grandfathered Rate Protection',
  rule: 'Existing active subscribers receive a permanent 50% discount on any future price increases.',
  example: 'If the monthly plan increases from $10 to $15 (a $5 increase), a grandfathered subscriber receives a permanent 50% discount on the increase, renewing at $12.50/month.',
};

export const BILLING_PLANS: Record<string, any> = {
  pro_monthly: {
    id: 'pro_monthly',
    name: 'Monthly Plan',
    amountCents: 1000,
    currency: 'USD',
    interval: 'month',
    intervalLabel: '$10/month',
    trialDays: TRIAL_DAYS,
    badge: '7-Day Free Trial',
    checkoutUrl: WHOP_CHECKOUT_URL,
    tagline: '$10/month via Whop checkout. Existing active subscribers receive a permanent 50% discount on any future price increases.',
    features: [
      'Full non-destructive RAW & WebGPU Develop Studio',
      'Unlimited 3-Phase AI Batch Edit, Auto Denoise & Gemini Studio',
      '16-Bit Archival TIFF, Lossless PNG & Full-Resolution Export',
      '10 GB Cloud Sync & Cross-Device Catalog',
      'Existing active subscribers receive a permanent 50% discount on any future price increases.',
    ],
  },
  pro_annual: {
    id: 'pro_annual',
    name: 'Annual Plan',
    amountCents: 10000,
    currency: 'USD',
    interval: 'year',
    intervalLabel: '$100/year',
    trialDays: TRIAL_DAYS,
    badge: 'Save $20/yr',
    savingsText: '$100/year (Save $20/yr vs. Monthly)',
    checkoutUrl: WHOP_CHECKOUT_URL,
    tagline: '$100/year (Save $20/yr) via Whop checkout. Existing active subscribers receive a permanent 50% discount on any future price increases.',
    features: [
      'Everything in Monthly Plan (Save $20/yr)',
      'Priority Camera Profile, LCP & LUT Pack Updates',
      'Commercial Client Delivery & Batch Publishing',
      '10 GB Cloud Sync & Cross-Device Versioning',
      'Existing active subscribers receive a permanent 50% discount on any future price increases.',
    ],
  },
};

const SENSITIVE_KEY_RE = /password|token|secret|apikey|api_key|authorization|cookie|previewdataurl|rawbody|credit|card/i;

const PUBLIC_BOOTSTRAP_EXACT = new Set([
  '/',
  '/app',
  '/studio',
  '/index.html',
  '/landing',
  '/landing.html',
  '/pricing',
  '/pricing.html',
  '/refund',
  '/refund-policy',
  '/legal/refund-policy.html',
  '/legal/terms-of-service.html',
  '/legal/privacy-policy.html',
  '/ping',
  '/privacy',
  '/terms',
  '/manifest.webmanifest',
  '/sw.js',
  '/logo.svg',
  '/icon.svg',
  '/icon.png',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/store/store-banner.png',
  '/api/store/listing',
  '/api/release/legal',
  '/api/release/health',
  '/api/desktop/info',
  '/api/desktop/artifacts',
  '/api/desktop/export.zip',
  '/api/auth/firebase',
  '/api/auth/login',
  '/api/auth/register',
  '/api/health',
  '/health',
  '/api/auth/me',
  '/auth/status',
  '/api/entitlement',
  '/api/vip/request',
  '/api/vip/request/status',
  '/api/billing/plans',
  '/api/billing/entitlement',
  '/api/billing/checkout',
  '/api/billing/confirm',
  '/api/billing/verify-checkout',
  '/api/billing/webhook',
  '/api/billing/status',
  '/api/billing/cancel',
  '/api/verify-whop',
  '/api/license/verify',
  '/api/defender/status',
  '/api/analytics/event',
  '/api/version',
  '/api/version/metadata',
  '/api/version/releases',
  '/api/version/seen',
  '/api/app/updates.json',
  '/api/updates/delta-manifest',
  '/api/updates/file',
  '/api/updates/check',
  '/api/updates/apply-delta',
  '/api/gemini/status',
  '/api/ai/models/status',
  '/api/gen/status',
  '/api/ai/capabilities',
  '/api/raw/capabilities',
  '/api/raw/profiles',
  '/api/ai/style-presets',
  '/api/diag/status',
  '/restore/status',
  '/upscale/status',
]);

export function isPublicBootstrapPath(reqPath: string): boolean {
  const p = reqPath || '/';
  if (PUBLIC_BOOTSTRAP_EXACT.has(p)) return true;
  if (
    p.startsWith('/static/') ||
    p.startsWith('/assets/') ||
    p.startsWith('/legal/') ||
    p.startsWith('/store/') ||
    p.startsWith('/download/') ||
    p.startsWith('/@') ||
    p.startsWith('/src/') ||
    p.startsWith('/node_modules/')
  ) {
    return true;
  }
  return false;
}

function getWebhookSecret(): string {
  return String(
    process.env.WHOP_WEBHOOK_SECRET ||
      process.env.SPE_WEBHOOK_SECRET ||
      ''
  ).trim();
}

function getWhopConfig() {
  const apiKey = String(process.env.WHOP_API_KEY || '').trim();
  const webhookSecret = String(process.env.WHOP_WEBHOOK_SECRET || '').trim();
  return {
    apiKey,
    webhookSecret,
    checkoutUrl: WHOP_CHECKOUT_URL,
    configured: Boolean(apiKey),
  };
}

function getActivePaymentProvider(): 'whop' {
  return 'whop';
}

function isPaymentConfigured(): boolean {
  return getWhopConfig().configured;
}

function signOrderVerificationMac(orderId: string, userId: number, planId: string): string {
  return crypto
    .createHmac('sha256', getLicenseSecret())
    .update(`order:${orderId}:${userId}:${planId}`)
    .digest('hex');
}

function resolvePublicServerOrigin(req?: Request): string {
  const envUrl = String(process.env.SHUTTERGLASS_SERVER_URL || process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && !isLoopbackUrl(envUrl)) return envUrl;
  if (req) {
    const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const xfHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const host = xfHost || req.get('host') || '';
    if (host) {
      const proto = xfProto || req.protocol || (isLoopbackUrl(`http://${host}`) ? 'http' : 'https');
      const candidate = `${proto}://${host}`.replace(/\/+$/, '');
      if (!isLoopbackUrl(candidate)) return candidate;
      if (!envUrl) return candidate;
    }
  }
  return envUrl;
}

function resolveSafeCheckoutOrigin(req: Request, requestedOrigin?: unknown): string {
  const trustedOrigin = resolvePublicServerOrigin(req) || 'http://127.0.0.1:3000';
  const raw = String(requestedOrigin || '').trim();
  if (!raw) return trustedOrigin;
  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol)) return trustedOrigin;
    const normReq = parsed.origin;
    if (normReq === trustedOrigin) return normReq;
    const reqHost = parsed.hostname.toLowerCase();
    const trustedHost = new URL(trustedOrigin).hostname.toLowerCase();
    const isReqLoop = reqHost === '127.0.0.1' || reqHost === 'localhost';
    const isTrustedLoop = trustedHost === '127.0.0.1' || trustedHost === 'localhost';
    if (isReqLoop && isTrustedLoop && parsed.port === new URL(trustedOrigin).port) {
      return normReq;
    }
  } catch {
    // fallback below
  }
  return trustedOrigin;
}

function cookieOptionsForReq(req: Request, maxAgeMs: number) {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = Boolean(req.secure || xfProto === 'https');
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isHttps,
    maxAge: maxAgeMs,
    path: '/',
  };
}

function canUseSandboxConfirm(cfg: ServerDefenderConfig, paymentCfg: { configured: boolean } | boolean): boolean {
  const configured = typeof paymentCfg === 'boolean' ? paymentCfg : Boolean(paymentCfg?.configured);
  if (configured) return false;
  if (cfg.connectedLicenseRequired || !cfg.allowLocalSandboxConfirm) return false;
  if (process.env.NODE_ENV === 'production' && process.env.SHUTTERGLASS_ALLOW_SANDBOX_CONFIRM !== 'true') {
    return false;
  }
  return true;
}

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  return { hash: derived.toString('hex'), salt };
}

function verifyPassword(password: string, storedHashHex: string, storedSaltHex: string): boolean {
  try {
    const { hash } = hashPassword(password, storedSaltHex);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(storedHashHex, 'hex'));
  } catch {
    return false;
  }
}

function signWebhookPayload(payload: string, secret?: string): string {
  const sec = String(secret || getWebhookSecret()).trim();
  if (!sec) return '';
  return crypto.createHmac('sha256', sec).update(payload).digest('hex');
}

function verifyWebhookSignature(payload: string, sigHeader?: string | null, secret?: string): boolean {
  const sec = String(secret || getWebhookSecret()).trim();
  if (!sec || !sigHeader || typeof sigHeader !== 'string') return false;
  const clean = sigHeader.trim().replace(/^sha256=/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) return false;
  const expected = signWebhookPayload(payload, sec);
  if (!expected) return false;
  return crypto.timingSafeEqual(Buffer.from(clean.toLowerCase()), Buffer.from(expected.toLowerCase()));
}

function verifyWhopSignature(rawBody: string, whopSigHeader?: string | null, secret?: string): boolean {
  const sec = String(secret || getWhopConfig().webhookSecret || getWebhookSecret()).trim();
  if (!sec || !whopSigHeader || typeof whopSigHeader !== 'string') return false;
  const clean = whopSigHeader.trim().replace(/^v1=/i, '').replace(/^sha256=/i, '');
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) return false;
  const expected = crypto.createHmac('sha256', sec).update(rawBody).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(clean.toLowerCase()), Buffer.from(expected.toLowerCase()));
}

function sanitizeProps(raw: any): Record<string, any> {
  const out: Record<string, any> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (Object.keys(out).length >= 20) break;
    if (!k || SENSITIVE_KEY_RE.test(k)) continue;
    const ck = k.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40);
    if (!ck) continue;
    if (typeof v === 'string') out[ck] = v.slice(0, 120);
    else if (typeof v === 'number' || typeof v === 'boolean') out[ck] = v;
  }
  return out;
}

function parseDt(val?: string | null): Date | null {
  if (!val) return null;
  let s = String(val).trim();
  if (!s) return null;
  if (s.includes(' ') && !s.includes('T')) s = s.replace(' ', 'T');
  if (!/[zZ]|[+-]\d{2}:\d{2}$/.test(s)) s += 'Z';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseTimestampMs(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (!val) return null;
  const d = parseDt(String(val));
  return d ? d.getTime() : null;
}

export interface TrialWindowSource {
  startedAtMs?: unknown;
  endsAtMs?: unknown;
  canceled?: boolean | number | null;
}

export interface ReconciledTrialWindow {
  trialStartedAtMs: number;
  trialEndsAtMs: number;
  trialStartedAtIso: string;
  trialEndsAtIso: string;
  expired: boolean;
  canceled: boolean;
}

export function reconcileOneTimeTrialWindow(opts: {
  nowMs?: number;
  trialDurationMs?: number;
  sources: Array<TrialWindowSource | null | undefined>;
}): ReconciledTrialWindow {
  const nowMs = typeof opts.nowMs === 'number' && Number.isFinite(opts.nowMs) && opts.nowMs > 0 ? opts.nowMs : Date.now();
  const durationMs =
    typeof opts.trialDurationMs === 'number' && Number.isFinite(opts.trialDurationMs) && opts.trialDurationMs > 0
      ? opts.trialDurationMs
      : TRIAL_DURATION_MS;

  const starts: number[] = [];
  const rawEnds: number[] = [];
  let canceled = false;

  for (const src of opts.sources || []) {
    if (!src) continue;
    if (src.canceled) canceled = true;
    const sMs = parseTimestampMs(src.startedAtMs);
    const eMs = parseTimestampMs(src.endsAtMs);
    if (sMs !== null) {
      // Never accept a future trial start timestamp beyond nowMs
      starts.push(Math.min(sMs, nowMs));
    }
    if (eMs !== null) {
      rawEnds.push(eMs);
    }
  }

  const trialStartedAtMs = starts.length ? Math.min(...starts) : nowMs;
  const maxAllowedEnd = trialStartedAtMs + durationMs;
  const clampedEnds = rawEnds.map((e) => Math.min(e, maxAllowedEnd)).filter((e) => Number.isFinite(e) && e > 0);
  const trialEndsAtMs = clampedEnds.length ? Math.min(maxAllowedEnd, ...clampedEnds) : maxAllowedEnd;
  const expired = canceled || nowMs >= trialEndsAtMs;

  return {
    trialStartedAtMs,
    trialEndsAtMs,
    trialStartedAtIso: new Date(trialStartedAtMs).toISOString(),
    trialEndsAtIso: new Date(trialEndsAtMs).toISOString(),
    expired,
    canceled,
  };
}

interface FirestoreBillingDocParsed {
  plan: string;
  activePlanId: string;
  trialStartedAtMs: number | null;
  trialEndsAtMs: number | null;
  whopMembershipId: string;
  whopStatus: string;
  whopPlanId: string;
  whopRenewsAt: string;
}

async function fetchFirestoreBillingState(
  idToken: string | null | undefined,
  uid: string | null | undefined
): Promise<FirestoreBillingDocParsed | null> {
  const cleanTok = String(idToken || '').trim();
  const cleanUid = String(uid || '').trim();
  if (!cleanTok || !cleanUid) return null;

  let projectId = 'key-reference-vl37k';
  let firestoreDatabaseId = 'ai-studio-photoriumstudio-6064f8ee-0bbc-4252-a5e3-3842c2ffa3d1';
  try {
    const cfgPath = path.join(APP_ROOT, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed?.projectId) projectId = String(parsed.projectId).trim();
      if (parsed?.firestoreDatabaseId) firestoreDatabaseId = String(parsed.firestoreDatabaseId).trim();
    }
  } catch {
    // fallback defaults
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(cleanUid)}/billing/state`;
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${cleanTok}` },
      signal: controller.signal,
    }).catch(() => null);
    if (!r || !r.ok) return null;
    const raw = (await r.json().catch(() => null)) as Record<string, any> | null;
    const f = raw?.fields;
    if (!f || typeof f !== 'object') return null;
    const strVal = (v: any) => (typeof v?.stringValue === 'string' ? v.stringValue.trim() : '');
    const tsVal = (v: any) => parseTimestampMs(v?.timestampValue || v?.stringValue);
    return {
      plan: strVal(f.plan).toLowerCase(),
      activePlanId: strVal(f.activePlanId),
      trialStartedAtMs: tsVal(f.trialStartedAt) ?? tsVal(f.createdAt),
      trialEndsAtMs: tsVal(f.trialEndsAt),
      whopMembershipId: sanitizeWhopMembershipId(strVal(f.whopMembershipId)),
      whopStatus: strVal(f.whopStatus).toLowerCase(),
      whopPlanId: strVal(f.whopPlanId),
      whopRenewsAt: strVal(f.whopRenewsAt),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function computeEntitlement(
  user: Record<string, any> | null,
  deviceTrial: Record<string, any> | null = null,
  vipAccess?: VipResolvedAccess | null
): Record<string, any> {
  const nowDt = new Date();
  const serverNowMs = nowDt.getTime();
  if (user) {
    const startIso = user.trial_started_at || user.created_at;
    let endIso = user.trial_ends_at;
    if (!endIso && user.created_at) {
      const cdt = parseDt(user.created_at);
      if (cdt) endIso = new Date(cdt.getTime() + TRIAL_DURATION_MS).toISOString();
    }
    const vip = vipAccess ?? resolveVipAccess({ email: user.email, uid: user.firebase_uid || user.uid });
    if (vip.isVip && vip.accessLevel) {
      return {
        entitled: true,
        is_vip: true,
        plan: 'lifetime_vip',
        access_level: vip.accessLevel,
        status: 'pro',
        tier: vip.accessLevel === 'full_academy' ? 'vip_full_academy' : 'vip_pro',
        reason: 'lifetime_vip_allowlist',
        requiresSubscription: false,
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: 0,
        remainingMs: 0,
        trialStartedAt: startIso,
        trialEndsAt: endIso,
        serverNowMs,
      };
    }
    const plan = user.plan;
    if (plan === 'pro') {
      return {
        entitled: true,
        is_vip: false,
        plan: 'pro',
        access_level: null,
        status: 'pro',
        tier: 'pro',
        reason: 'active_subscription',
        requiresSubscription: false,
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: 0,
        remainingMs: 0,
        trialStartedAt: startIso,
        trialEndsAt: endIso,
        serverNowMs,
      };
    }
    if (plan === 'canceled' || deviceTrial?.canceled) {
      return {
        entitled: false,
        is_vip: false,
        plan: 'canceled',
        access_level: null,
        status: 'subscription_canceled',
        tier: 'locked',
        reason: 'subscription_canceled',
        requiresSubscription: true,
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: 0,
        remainingMs: 0,
        trialStartedAt: startIso,
        trialEndsAt: endIso,
        serverNowMs,
      };
    }
    if (plan === 'expired') {
      return {
        entitled: false,
        is_vip: false,
        plan: 'expired',
        access_level: null,
        status: 'trial_expired',
        tier: 'locked',
        reason: 'trial_expired',
        requiresSubscription: true,
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: 0,
        remainingMs: 0,
        trialStartedAt: startIso,
        trialEndsAt: endIso,
        serverNowMs,
      };
    }
    const uEnd = parseDt(endIso);
    const dEnd = deviceTrial ? parseDt(deviceTrial.trial_ends_at) : null;
    const effEnd = uEnd && dEnd ? (uEnd < dEnd ? uEnd : dEnd) : uEnd || dEnd;
    const effEndIso = effEnd ? effEnd.toISOString() : endIso;
    if (effEnd && effEnd > nowDt) {
      const remMs = effEnd.getTime() - serverNowMs;
      const daysRem = Math.max(1, Math.ceil(remMs / 86400000));
      return {
        entitled: true,
        is_vip: false,
        plan: 'trial',
        access_level: null,
        status: 'trial',
        tier: 'trial',
        reason: 'active_trial',
        requiresSubscription: false,
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: daysRem,
        remainingMs: remMs,
        trialStartedAt: startIso,
        trialEndsAt: effEndIso,
        serverNowMs,
      };
    }
    return {
      entitled: false,
      is_vip: false,
      plan: 'expired',
      access_level: null,
      status: 'trial_expired',
      tier: 'locked',
      reason: 'trial_expired',
      requiresSubscription: true,
      trialDaysTotal: TRIAL_DAYS,
      trialDaysRemaining: 0,
      remainingMs: 0,
      trialStartedAt: startIso,
      trialEndsAt: effEndIso,
      serverNowMs,
    };
  }

  return {
    entitled: false,
    is_vip: false,
    plan: null,
    access_level: null,
    status: 'auth_required',
    tier: 'locked',
    reason: 'auth_required',
    requiresAuth: true,
    requiresSubscription: false,
    trialDaysTotal: TRIAL_DAYS,
    trialDaysRemaining: 0,
    remainingMs: 0,
    trialStartedAt: deviceTrial?.trial_started_at || null,
    trialEndsAt: deviceTrial?.trial_ends_at || null,
    serverNowMs,
  };
}

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function extractToken(req: Request): string {
  const auth = String(req.headers.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return parseCookies(req).sg_session || '';
}

export function extractFirebaseTokenHeader(req: Request): string {
  const fbHeaderTok = String(req.headers['x-firebase-token'] || '').trim();
  if (fbHeaderTok && fbHeaderTok.split('.').length === 3) return fbHeaderTok;
  const auth = String(req.headers.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) {
    const candidate = auth.slice(7).trim();
    if (candidate.split('.').length === 3) return candidate;
  }
  return '';
}

async function isServerOwnerAdmin(
  identity: { email?: string; uid?: string; emailVerified?: boolean } | null,
  reqOrToken?: Request | string
): Promise<boolean> {
  if (!identity) return false;
  const email = String(identity.email || '').trim().toLowerCase();
  const uid = String(identity.uid || '').trim();
  const envEmails = String(
    process.env.OWNER_ADMIN_EMAILS || process.env.ADMIN_EMAILS || 'kiroemad374@gmail.com'
  ).toLowerCase();
  const ownerList = envEmails.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  if (identity.emailVerified && email && ownerList.includes(email)) {
    return true;
  }
  const idToken = typeof reqOrToken === 'string' ? reqOrToken : reqOrToken ? extractFirebaseTokenHeader(reqOrToken) : '';
  if (idToken) {
    try {
      const tokRes = await verifyFirebaseIdToken(idToken);
      if (tokRes.ok && tokRes.emailVerified && tokRes.email && ownerList.includes(tokRes.email.toLowerCase())) {
        return true;
      }
      const targetUid = uid || tokRes.uid || '';
      if (targetUid) {
        let projectId = 'key-reference-vl37k';
        let firestoreDatabaseId = 'ai-studio-photoriumstudio-6064f8ee-0bbc-4252-a5e3-3842c2ffa3d1';
        try {
          const cfgPath = path.join(APP_ROOT, 'firebase-applet-config.json');
          if (fs.existsSync(cfgPath)) {
            const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
            if (parsed?.projectId) projectId = String(parsed.projectId).trim();
            if (parsed?.firestoreDatabaseId) firestoreDatabaseId = String(parsed.firestoreDatabaseId).trim();
          }
        } catch {}
        const r = await fetch(
          `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/admins/${encodeURIComponent(targetUid)}`,
          { headers: { Authorization: `Bearer ${idToken}` } }
        );
        if (r.ok) return true;
      }
    } catch {}
  }
  return false;
}

async function resolveVerifiedVipFromReq(
  req: Request,
  user: Record<string, any> | null,
  machineId?: string,
  cfg?: ServerDefenderConfig
): Promise<{ vip: VipResolvedAccess; idToken: string; emailVerified: boolean }> {
  if (!user) {
    return {
      vip: { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null },
      idToken: '',
      emailVerified: false,
    };
  }
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const cleanUid = String(user.firebase_uid || user.uid || '').trim();
  const candidateJwt = extractFirebaseTokenHeader(req);

  if (candidateJwt) {
    const tokRes = await verifyFirebaseIdToken(candidateJwt);
    if (tokRes.ok && tokRes.uid) {
      const sameUser =
        (cleanUid && tokRes.uid === cleanUid) ||
        (cleanEmail && tokRes.email && tokRes.email.toLowerCase() === cleanEmail);
      if (sameUser) {
        const vip = await resolveVipAccessWithFirestore(candidateJwt, {
          uid: tokRes.uid,
          email: tokRes.email || cleanEmail,
          emailVerified: Boolean(tokRes.emailVerified),
        });
        const effCfg = cfg || loadServerConfig();
        if (!effCfg.connectedLicenseRequired && cleanEmail) {
          const leasePlan = vip.isVip
            ? 'pro'
            : user.plan === 'pro'
              ? 'pro'
              : user.plan === 'canceled'
                ? 'canceled'
                : user.plan === 'expired'
                  ? 'expired'
                  : 'trial';
          const { leaseToken, claims } = issueLicenseLease({
            uid: tokRes.uid,
            email: cleanEmail,
            plan: leasePlan,
            entitled: Boolean(vip.isVip || user.plan === 'pro' || user.plan === 'trial'),
            activePlanId: vip.isVip
              ? vip.accessLevel === 'pro'
                ? 'vip_pro'
                : 'vip_full_academy'
              : user.plan === 'pro'
                ? 'pro_monthly'
                : 'trial_7d',
            isVip: vip.isVip ? true : undefined,
            accessLevel: vip.accessLevel || undefined,
            trialStartedAt: user.trial_started_at || null,
            trialEndsAt: user.trial_ends_at || null,
            machineId: machineId || secMachineIdFallback(),
          });
          upsertLicenseLease(claims, leaseToken);
        }
        return { vip, idToken: candidateJwt, emailVerified: Boolean(tokRes.emailVerified) };
      }
    }
  }

  if (machineId && cleanEmail) {
    const cachedLease = getValidCachedLease(cleanEmail, machineId, cfg);
    if (cachedLease?.isVip) {
      return {
        vip: {
          isVip: true,
          plan: 'lifetime_vip',
          accessLevel: cachedLease.accessLevel === 'pro' ? 'pro' : 'full_academy',
          matchedBy: 'uid',
          source: 'firestore',
        },
        idToken: '',
        emailVerified: true,
      };
    }
  }

  const fallbackVip = resolveVipAccess({ email: cleanEmail, uid: cleanUid });
  if (fallbackVip.isVip && cleanEmail) {
    const effCfg = cfg || loadServerConfig();
    if (!effCfg.connectedLicenseRequired) {
      const { leaseToken, claims } = issueLicenseLease({
        uid: cleanUid || cleanEmail,
        email: cleanEmail,
        plan: 'pro',
        entitled: true,
        activePlanId: fallbackVip.accessLevel === 'pro' ? 'vip_pro' : 'vip_full_academy',
        isVip: true,
        accessLevel: fallbackVip.accessLevel || undefined,
        trialStartedAt: user.trial_started_at || null,
        trialEndsAt: user.trial_ends_at || null,
        machineId: machineId || secMachineIdFallback(),
      });
      upsertLicenseLease(claims, leaseToken);
    }
  }

  return {
    vip: fallbackVip,
    idToken: '',
    emailVerified: false,
  };
}

function secMachineIdFallback(): string {
  const row = db.prepare("SELECT v FROM sg_defender_state WHERE k = 'machine_id'").get() as { v: string } | undefined;
  return row?.v || 'local';
}

export function readAuthAndTrial(req: Request): {
  tok: string;
  tid: string;
  user: Record<string, any> | null;
  devTrial: Record<string, any> | null;
} {
  const tok = extractToken(req);
  const tid = parseCookies(req).sg_trial || '';
  let user: Record<string, any> | null = null;
  let devTrial: Record<string, any> | null = null;

  if (tok) {
    const s = db.prepare('SELECT user_id, expires_at FROM user_sessions WHERE token = ?').get(tok) as
      | { user_id: number; expires_at: string }
      | undefined;
    if (s) {
      const exp = parseDt(s.expires_at);
      if (!exp || exp <= new Date()) {
        db.prepare('DELETE FROM user_sessions WHERE token = ?').run(tok);
      } else {
        const u = db
          .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
          .get(s.user_id) as Record<string, any> | undefined;
        if (u) user = u;
      }
    }
  }
  if (tid) {
    const trow = db.prepare('SELECT * FROM app_trials WHERE trial_id = ?').get(tid) as Record<string, any> | undefined;
    if (trow) devTrial = trow;
  }
  return { tok, tid, user, devTrial };
}

function recordServerEvent(eventName: string, userId: number | null, props: Record<string, any>, reqPath = '/api'): void {
  try {
    db.prepare('INSERT INTO analytics_events(event_name, session_id, user_id, props_json, path) VALUES(?, ?, ?, ?, ?)').run(
      eventName,
      'server',
      userId,
      JSON.stringify(sanitizeProps(props)),
      reqPath
    );
  } catch {
    // ignore
  }
}

const GUEST_CORE_EXACT = new Set([
  '/photos',
  '/collections',
  '/import',
  '/presets',
  '/facets',
  '/backups',
  '/watermark',
  '/chat',
  '/api/brand-kits',
  '/api/gemini/status',
  '/api/ai/models/status',
  '/api/gen/status',
  '/api/lrc/lut/parse',
  '/api/ai/capabilities',
  '/api/ai/style-presets',
  '/api/ai/style-analyze',
  '/api/ai/preset-preview',
  '/api/ai/subject-mask',
  '/api/raw/capabilities',
  '/api/academy/certificate-eligibility',
]);

function isGuestCorePath(reqPath: string): boolean {
  const p = reqPath || '/';
  if (GUEST_CORE_EXACT.has(p)) return true;
  return (
    p.startsWith('/photos/') ||
    p.startsWith('/presets/') ||
    p.startsWith('/collections/') ||
    p.startsWith('/collab/') ||
    p.startsWith('/backups/') ||
    p.startsWith('/thumb/') ||
    p.startsWith('/decode/') ||
    p.startsWith('/export/') ||
    p.startsWith('/segment/') ||
    p.startsWith('/refine/') ||
    p.startsWith('/restore/') ||
    p.startsWith('/colorize/') ||
    p.startsWith('/upscale/') ||
    p.startsWith('/api/catalog/') ||
    p.startsWith('/api/lrc/') ||
    p.startsWith('/api/sort/') ||
    p.startsWith('/api/gen/') ||
    p.startsWith('/api/ai/') ||
    p.startsWith('/api/chat/') ||
    p.startsWith('/api/brand-kits/') ||
    p.startsWith('/api/raw/') ||
    p.startsWith('/api/diag/')
  );
}

function isGuestRequest(req: Request): boolean {
  const hdr = String(req.headers['x-photorium-guest'] || '').trim();
  if (hdr === '1') return true;
  const cookies = parseCookies(req);
  return cookies.sg_guest === '1';
}

function isLoopbackIp(ip: string | undefined | null): boolean {
  const clean = String(ip || '').trim().toLowerCase();
  return clean === '127.0.0.1' || clean === '::1' || clean === '::ffff:127.0.0.1' || clean === 'localhost';
}

function isLoopbackLocalRequest(req: Request): boolean {
  const remote = req.socket?.remoteAddress || req.ip || '';
  if (!isLoopbackIp(remote)) return false;
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (!isLoopbackIp(first)) return false;
  }
  const forwarded = String(req.headers['forwarded'] || '').trim();
  if (forwarded && !/for=("?\[?::1\]?"?|127\.0\.0\.1)/i.test(forwarded)) return false;
  const xri = String(req.headers['x-real-ip'] || '').trim();
  if (xri && !isLoopbackIp(xri)) return false;
  return true;
}

export async function paywallMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (
      req.path.startsWith('/static/') ||
      req.path.startsWith('/assets/') ||
      req.path.startsWith('/legal/') ||
      req.path.startsWith('/store/') ||
      req.path.startsWith('/@') ||
      req.path.startsWith('/src/') ||
      req.path.startsWith('/node_modules/')
    ) {
      next();
      return;
    }

    let { user, devTrial } = readAuthAndTrial(req);
    if (!user) {
      const candidateJwt = extractFirebaseTokenHeader(req);
      if (candidateJwt && candidateJwt.split('.').length === 3) {
        const tokRes = await verifyFirebaseIdToken(candidateJwt).catch(() => null);
        if (tokRes && tokRes.ok && tokRes.uid && tokRes.email) {
          const matchedRow = db
            .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE firebase_uid = ? OR email = ?')
            .get(tokRes.uid, tokRes.email) as Record<string, any> | undefined;
          user = matchedRow || {
            id: null,
            email: tokRes.email,
            name: tokRes.name || tokRes.email.split('@')[0],
            plan: 'trial',
            firebase_uid: tokRes.uid,
            whop_membership_id: '',
            trial_started_at: null,
            trial_ends_at: null,
            created_at: new Date().toISOString(),
          };
        }
      }
    }

    if (req.path === '/' || req.path === '/app' || req.path.startsWith('/app/') || req.path === '/studio' || req.path === '/index.html' || req.path === '/manifest.webmanifest' || req.path === '/sw.js' || req.path === '/favicon.ico') {
      next();
      return;
    }
    const sec = runDefenderSecurityCheck(user && user.id ? user : null);
    if (!sec.ok) {
      res.status(403).json({
        error: sec.message || 'Photorium Defender blocked an integrity or clock tampering attempt.',
        code: sec.code,
        tamperDetected: true,
        mismatched: sec.mismatched || [],
      });
      return;
    }

    if (isPublicBootstrapPath(req.path)) {
      next();
      return;
    }

    if (
      (req.method === 'GET' && /^\/client\/share\/sh_[a-zA-Z0-9_-]{8,120}$/.test(req.path)) ||
      (req.method === 'GET' && /^\/api\/cloud\/shares\/sh_[a-zA-Z0-9_-]{8,120}(?:\/download-selected)?$/.test(req.path)) ||
      (req.method === 'POST' && /^\/api\/cloud\/shares\/sh_[a-zA-Z0-9_-]{8,120}\/(?:unlock|select|like)$/.test(req.path))
    ) {
      next();
      return;
    }

    if (req.method === 'GET' && verifySignedCloudAssetRequest(req)) {
      next();
      return;
    }

    if (!user) {
      if (!sec.serverConfig.connectedLicenseRequired && (isGuestRequest(req) || isLoopbackLocalRequest(req)) && isGuestCorePath(req.path)) {
        next();
        return;
      }
      res.status(401).json({
        error: 'Sign in with Firebase required to use Photorium.',
        code: 'AUTH_REQUIRED',
        requiresAuth: true,
      });
      return;
    }

    const cfg = sec.serverConfig;
    let effectiveVip: VipResolvedAccess | undefined;
    const localVip = resolveVipAccess({ email: user.email, uid: user.firebase_uid || user.uid });
    if (localVip.isVip) {
      effectiveVip = localVip;
    }

    if (cfg.connectedLicenseRequired) {
      const cachedLease = getValidCachedLease(user.email, sec.machineId, cfg);
      if (cachedLease?.isVip && !effectiveVip?.isVip) {
        effectiveVip = {
          isVip: true,
          plan: 'lifetime_vip',
          accessLevel: cachedLease.accessLevel === 'pro' ? 'pro' : 'full_academy',
          matchedBy: 'email',
          source: 'firestore',
        };
      }
      if (!effectiveVip?.isVip && (!cachedLease || !cachedLease.entitled)) {
        if (extractFirebaseTokenHeader(req)) {
          const fbRes = await resolveVerifiedVipFromReq(req, user, sec.machineId, cfg).catch(() => null);
          if (fbRes?.vip?.isVip) {
            effectiveVip = fbRes.vip;
          }
        }
      }
      if (!effectiveVip?.isVip && (!cachedLease || !cachedLease.entitled)) {
        const lockedEnt = computeEntitlement({ ...user, plan: 'expired' }, null, {
          isVip: false,
          plan: null,
          accessLevel: null,
          matchedBy: null,
          source: null,
        });
        res.status(402).json({
          error: cachedLease
            ? 'Your Photorium subscription or 7-day trial has ended. Subscribe to continue.'
            : 'Online Photorium license verification required (offline lease missing or expired). Connect to the internet and sign in.',
          code: cachedLease ? 'SUBSCRIPTION_REQUIRED' : 'LICENSE_SERVER_UNREACHABLE',
          requiresSubscription: true,
          licenseError: !cachedLease,
          entitlement: lockedEnt,
        });
        return;
      }
    } else {
      const cachedLease = getValidCachedLease(user.email, sec.machineId, cfg);
      if (cachedLease?.isVip && !effectiveVip?.isVip) {
        effectiveVip = {
          isVip: true,
          plan: 'lifetime_vip',
          accessLevel: cachedLease.accessLevel === 'pro' ? 'pro' : 'full_academy',
          matchedBy: 'uid',
          source: 'firestore',
        };
      }
    }

    let effectiveUser = user;
    let ent = computeEntitlement(effectiveUser, effectiveUser.plan === 'pro' ? null : devTrial, effectiveVip);
    if (!ent.entitled && extractFirebaseTokenHeader(req)) {
      const fbRes = await resolveVerifiedVipFromReq(req, effectiveUser, sec.machineId, cfg).catch(() => null);
      if (fbRes?.vip?.isVip) {
        effectiveVip = fbRes.vip;
        ent = computeEntitlement(effectiveUser, effectiveUser.plan === 'pro' ? null : devTrial, effectiveVip);
      } else if (fbRes?.idToken && effectiveUser.plan !== 'pro') {
        const fsBilling = await fetchFirestoreBillingState(fbRes.idToken, effectiveUser.firebase_uid || effectiveUser.uid).catch(() => null);
        const hasFsWhopPro = Boolean(
          fsBilling?.plan === 'pro' &&
          fsBilling.whopMembershipId &&
          (!fsBilling.whopStatus || ['active', 'trialing', 'completed'].includes(fsBilling.whopStatus))
        );
        if (hasFsWhopPro) {
          if (effectiveUser.id) {
            db.prepare("UPDATE users SET plan = 'pro', whop_membership_id = ? WHERE id = ?").run(
              fsBilling!.whopMembershipId,
              effectiveUser.id
            );
            recordUserPlanSeal(effectiveUser.id, 'pro');
          }
          effectiveUser = { ...effectiveUser, plan: 'pro', whop_membership_id: fsBilling!.whopMembershipId };
          ent = computeEntitlement(effectiveUser, null, effectiveVip);
        }
      }
    }

    if (!ent.entitled) {
      const msg =
        ent.status === 'subscription_canceled'
          ? 'Your subscription was canceled. Choose Photorium Pro Monthly ($10/mo) or Pro Annual ($100/yr) to continue.'
          : 'Your 7-day free trial has expired. Subscribe to Photorium Pro to continue.';
      res.status(402).json({ error: msg, code: 'SUBSCRIPTION_REQUIRED', entitlement: ent });
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

function findDesktopZip(): string | null {
  for (const cand of [
    path.resolve(APP_ROOT, '..', 'StudioPhotoEditor-final.zip'),
    path.join(APP_ROOT, 'StudioPhotoEditor-final.zip'),
  ]) {
    if (fs.existsSync(cand)) return cand;
  }
  return null;
}

const LOCAL_BUNDLE_PREFIX = 'Photorium-Local-Studio';
const cachedLocalBundles = new Map<string, Promise<Buffer>>();

function collectDirEntries(
  baseDir: string,
  zipBase: string,
  entries: { name: string; content: Buffer | string; mode?: number }[],
  skipDirNames: Set<string> = new Set(['node_modules', 'dist', '.git', 'aistudio', 'target', 'build', 'Pods', 'library'])
): void {
  if (!fs.existsSync(baseDir)) return;
  for (const item of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (skipDirNames.has(item.name) || item.name.startsWith('.')) continue;
    const fullPath = path.join(baseDir, item.name);
    const zipPath = `${zipBase}/${item.name}`;
    if (item.isDirectory()) {
      collectDirEntries(fullPath, zipPath, entries, skipDirNames);
    } else if (item.isFile()) {
      const lower = item.name.toLowerCase();
      if (
        lower === '.env' ||
        lower.startsWith('.env.') ||
        lower === 'server_config.json' ||
        lower === '.sg-integrity.json' ||
        lower.endsWith('.pem') ||
        lower.endsWith('.key') ||
        lower.endsWith('.p12') ||
        lower.endsWith('.db') ||
        lower.includes('.sqlite') ||
        lower.endsWith('.db-wal') ||
        lower.endsWith('.db-shm')
      ) {
        continue;
      }
      entries.push({ name: zipPath, content: fs.readFileSync(fullPath) });
    }
  }
}

async function buildRunnableLocalZipBuffer(serverOrigin = ''): Promise<Buffer> {
  const entries: { name: string; content: Buffer | string; mode?: number }[] = [];
  const rootFiles = [
    'package.json',
    'package-lock.json',
    'tsconfig.json',
    'vite.config.ts',
    'index.html',
    'metadata.json',
    'firebase-applet-config.json',
    'firestore.rules',
    '.env.example',
    'README.txt',
    'CHANGELOG.md',
    'server.ts',
    'VERSION',
    'releases.json',
    'capacitor.config.ts',
    'electron-builder.yml',
    'STORE-RELEASE-GUIDE.md',
    '.version-stamp.json',
  ];
  for (const f of rootFiles) {
    const fp = path.join(APP_ROOT, f);
    if (fs.existsSync(fp)) {
      entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/${f}`, content: fs.readFileSync(fp) });
    }
  }
  collectDirEntries(path.join(APP_ROOT, 'server'), `${LOCAL_BUNDLE_PREFIX}/server`, entries);
  collectDirEntries(path.join(APP_ROOT, 'src'), `${LOCAL_BUNDLE_PREFIX}/src`, entries);
  collectDirEntries(path.join(APP_ROOT, 'public'), `${LOCAL_BUNDLE_PREFIX}/public`, entries);
  collectDirEntries(path.join(APP_ROOT, 'src-tauri'), `${LOCAL_BUNDLE_PREFIX}/src-tauri`, entries);
  collectDirEntries(path.join(APP_ROOT, 'capacitor'), `${LOCAL_BUNDLE_PREFIX}/capacitor`, entries);
  collectDirEntries(path.join(APP_ROOT, 'scripts'), `${LOCAL_BUNDLE_PREFIX}/scripts`, entries);
  collectDirEntries(path.join(APP_ROOT, 'electron'), `${LOCAL_BUNDLE_PREFIX}/electron`, entries);

  const cleanServerUrl = String(serverOrigin || '').trim().replace(/\/+$/, '');
  const hostKeys = getOrCreateHostKeyPair();
  const serverCfgObj = {
    serverUrl: cleanServerUrl,
    connectedLicenseRequired: true,
    allowLocalSandboxConfirm: false,
    allowLocalAuthFallback: false,
    requireIntegrityManifest: true,
    allowDebugger: false,
    allowLoopbackForDev: Boolean(cleanServerUrl && isLoopbackUrl(cleanServerUrl)),
    minDefenderVersion: DEFENDER_VERSION,
    publicKeyId: hostKeys.keyId,
    publicKeyPem: hostKeys.publicKeyPem,
  };
  const serverCfgJson = JSON.stringify(serverCfgObj, null, 2);
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/server_config.json`, content: serverCfgJson });

  const launchBat = `@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Photorium Studio - Launching...
color 0B

echo ========================================================
echo        PHOTORIUM STUDIO - PRO DESKTOP LAUNCHER
echo ========================================================
echo.

:: 1. Verify Node.js environment
where node >nul 2>nul
if %errorlevel% neq 0 goto NODE_MISSING

echo [1/3] Node.js environment detected.
goto CHECK_DEPS

:NODE_MISSING
echo.
echo [ERROR] Node.js 18+ was not found in PATH!
echo Please install Node.js LTS from https://nodejs.org/ and launch again.
echo.
pause
exit /b 1

:CHECK_DEPS
if exist "node_modules" goto DEPS_OK
echo [1/3] Installing studio dependencies for first launch. Please wait...
call npm install --legacy-peer-deps --include=optional --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo [WARNING] Standard install had an issue. Clearing cache and retrying...
call npm cache clean --force >nul 2>nul
call npm install --legacy-peer-deps --include=optional --force --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo.
echo [ERROR] Dependency installation failed.
echo Please review the error log above or run: npm install --legacy-peer-deps
echo.
pause
exit /b 1

:DEPS_OK
echo [1/3] Local dependencies verified.

if not exist ".env" if exist ".env.example" copy /Y ".env.example" ".env" >nul

del /f /q .server-port .server-status .server-error 2>nul

echo [2/3] Starting Photorium server engine...
start "Photorium Server Engine" /min cmd /k "npm start"

echo [3/3] Waiting for server port binding and readiness...
set ATTEMPT=0
set PORT=3000

:WAIT_READY
set /a ATTEMPT+=1
if %ATTEMPT% geq 45 goto TIMEOUT_ERROR

timeout /t 1 /nobreak >nul

if exist ".server-error" goto SERVER_CRASH

if exist ".server-port" set /p PORT=<.server-port

powershell -NoProfile -Command "$wc = New-Object System.Net.WebClient; try { $res = $wc.DownloadString('http://127.0.0.1:' + $env:PORT + '/api/health'); if ($res -match 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel% neq 0 goto WAIT_READY

echo.
echo ========================================================
echo  SUCCESS! Photorium is running at http://localhost:%PORT%
echo  Opening studio window...
echo ========================================================
echo.

set "URL=http://localhost:%PORT%"

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" goto LAUNCH_EDGE_X86
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" goto LAUNCH_EDGE
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" goto LAUNCH_CHROME
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" goto LAUNCH_CHROME_X86

start "" "%URL%"
exit /b 0

:LAUNCH_EDGE_X86
start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
exit /b 0

:LAUNCH_EDGE
start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%URL%
exit /b 0

:LAUNCH_CHROME
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%URL%
exit /b 0

:LAUNCH_CHROME_X86
start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app=%URL%
exit /b 0

:SERVER_CRASH
echo.
echo [ERROR] Server encountered a startup error:
type .server-error
echo.
pause
exit /b 1

:TIMEOUT_ERROR
echo.
echo [ERROR] Server readiness timed out after 45 seconds.
if exist ".server-error" type .server-error
if not exist ".server-error" echo Check the minimized Photorium Server Engine window in your taskbar.
echo.
pause
exit /b 1
`;

  const launchVbs = `' Photorium Silent Desktop Launcher
Option Explicit
Dim fso, sh, appDir, nodeCheck, nmDir, envFile, port, i, ready, edge1, edge2, chrome1, chrome2, url

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = appDir

' 1. Check Node.js
On Error Resume Next
nodeCheck = sh.Run("cmd /c where node >nul 2>nul", 0, True)
If Err.Number <> 0 Or nodeCheck <> 0 Then
  MsgBox "Node.js 18+ was not found on this computer." & vbCrLf & vbCrLf & "Please install Node.js LTS from https://nodejs.org/ and re-launch Photorium.", vbCritical, "Photorium Studio"
  WScript.Quit 1
End If
On Error GoTo 0

' 2. Check dependencies
nmDir = fso.BuildPath(appDir, "node_modules")
If Not fso.FolderExists(nmDir) Then
  sh.Run "cmd /c title Photorium First-Time Setup && echo Installing studio dependencies (first launch only)... && npm install --legacy-peer-deps --no-fund --no-audit", 1, True
End If

' 3. Prepare env
envFile = fso.BuildPath(appDir, ".env")
If Not fso.FileExists(envFile) And fso.FileExists(fso.BuildPath(appDir, ".env.example")) Then
  fso.CopyFile fso.BuildPath(appDir, ".env.example"), envFile, True
End If

' Clean old markers
On Error Resume Next
If fso.FileExists(fso.BuildPath(appDir, ".server-port")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-port"), True
If fso.FileExists(fso.BuildPath(appDir, ".server-status")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-status"), True
If fso.FileExists(fso.BuildPath(appDir, ".server-error")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-error"), True
On Error GoTo 0

' 4. Start server in background
sh.Run "cmd /c npm start", 0, False

' 5. Poll for server readiness using HTTP request
port = "3000"
ready = False

For i = 1 To 45
  WScript.Sleep 1000
  
  ' Check if port file written
  If fso.FileExists(fso.BuildPath(appDir, ".server-port")) Then
    On Error Resume Next
    Dim ts
    Set ts = fso.OpenTextFile(fso.BuildPath(appDir, ".server-port"), 1)
    port = Trim(ts.ReadLine())
    ts.Close
    Set ts = Nothing
    On Error GoTo 0
  End If
  
  ' Probe health check endpoint
  On Error Resume Next
  Dim http
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  If http Is Nothing Then Set http = CreateObject("MSXML2.ServerXMLHTTP")
  If http Is Nothing Then Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
  
  If Not http Is Nothing Then
    http.setTimeouts 800, 800, 800, 1000
    http.open "GET", "http://127.0.0.1:" & port & "/api/health", False
    http.send
    If Err.Number = 0 Then
      If http.status = 200 Then
        ready = True
        Set http = Nothing
        Exit For
      End If
    End If
    Set http = Nothing
    Err.Clear
  End If
  On Error GoTo 0
Next

If Not ready Then
  MsgBox "Photorium server timed out during startup." & vbCrLf & vbCrLf & "Please run 'Launch Photorium.bat' to see the console output and diagnose any startup errors.", vbExclamation, "Photorium Studio"
  WScript.Quit 1
End If

url = "http://localhost:" & port

' 6. Open standalone window (Edge/Chrome app mode or default browser)
edge1 = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\\Microsoft\\Edge\\Application\\msedge.exe"
edge2 = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\\Microsoft\\Edge\\Application\\msedge.exe"
chrome1 = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\\Google\\Chrome\\Application\\chrome.exe"
chrome2 = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\\Google\\Chrome\\Application\\chrome.exe"

If fso.FileExists(edge1) Then
  sh.Run Chr(34) & edge1 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(edge2) Then
  sh.Run Chr(34) & edge2 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(chrome1) Then
  sh.Run Chr(34) & chrome1 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(chrome2) Then
  sh.Run Chr(34) & chrome2 & Chr(34) & " --app=" & url, 1, False
Else
  sh.Run url, 1, False
End If
`;

  const buildWinExeBat = `@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Photorium - Build Standalone Windows EXE / MSI
color 0A

echo ========================================================
echo   BUILDING PHOTORIUM STUDIO WINDOWS DISTRIBUTION ZIP
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 goto NO_NODE

where cargo >nul 2>nul
if %errorlevel% neq 0 goto NO_CARGO

goto BUILD_BUNDLE

:NO_NODE
echo.
echo [ERROR] Node.js 18+ is required. Install from https://nodejs.org/
echo.
pause
exit /b 1

:NO_CARGO
echo.
echo [ERROR] Rust toolchain (cargo) is required to compile Photorium.exe / .msi.
echo Install Rust from https://rustup.rs/ and Visual Studio Build Tools, then run again.
echo.
pause
exit /b 1

:BUILD_BUNDLE
if not exist "node_modules" call npm install --legacy-peer-deps --no-fund --no-audit

echo.
echo [1/2] Building production web bundle...
call npm run build
if %errorlevel% neq 0 goto BUILD_FAIL

echo.
echo [2/2] Packaging standalone Windows EXE / MSI installer via Tauri...
call npx tauri build
if %errorlevel% neq 0 goto TAURI_FAIL

echo.
echo ========================================================
echo  [SUCCESS] Photorium Windows executable built!
echo  Check src-tauri\\target\\release\\bundle\\ for output files.
echo ========================================================
echo.
pause
exit /b 0

:BUILD_FAIL
echo.
echo [ERROR] Production build failed. Check error output above.
echo.
pause
exit /b 1

:TAURI_FAIL
echo.
echo [ERROR] Tauri build failed. Check error output above.
echo.
pause
exit /b 1
`;

  const winBat = `@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Photorium Studio
where node >nul 2>nul
if %errorlevel% neq 0 goto NODE_MISSING
goto CHECK_DEPS

:NODE_MISSING
echo.
echo [ERROR] Node.js 18+ was not found in PATH.
echo Please install Node.js LTS from https://nodejs.org/ and run this file again.
echo.
pause
exit /b 1

:CHECK_DEPS
if exist "node_modules" goto DEPS_OK
echo [Photorium] First-time setup: installing local dependencies...
call npm install --legacy-peer-deps --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo [Photorium] Retrying install with force flag...
call npm install --force --no-fund --no-audit
if %errorlevel% equ 0 goto DEPS_OK

echo.
echo [Photorium] npm install failed with exit code %errorlevel%.
echo Please check the error output above.
echo.
pause
exit /b 1

:DEPS_OK
if not exist ".env" if exist ".env.example" copy /Y ".env.example" ".env" >nul

del /f /q .server-port .server-status .server-error 2>nul

echo [Photorium] Starting studio server...
start "Photorium Server Engine" /min cmd /k "npm start"

echo [Photorium] Waiting for server to initialize...
set COUNT=0
set PORT=3000

:WAIT_PORT
set /a COUNT+=1
if %COUNT% geq 45 goto TIMEOUT_PORT

timeout /t 1 /nobreak >nul
if exist ".server-port" set /p PORT=<.server-port

powershell -NoProfile -Command "$wc = New-Object System.Net.WebClient; try { $res = $wc.DownloadString('http://127.0.0.1:' + $env:PORT + '/api/health'); if ($res -match 'ok') { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel% neq 0 goto WAIT_PORT

echo.
echo [Photorium] Studio ready on http://localhost:%PORT%
start "" "http://localhost:%PORT%"
exit /b 0

:TIMEOUT_PORT
echo.
echo [Photorium] Server took longer than expected to start.
echo Check the minimized Photorium Server Engine window in your taskbar.
echo.
pause
exit /b 1
`;

  const macCommand = `#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "[Photorium] Node.js 18+ is required. Install from https://nodejs.org/ or 'brew install node'."
  read -r -p "Press Enter to exit..."
  exit 1
fi
if [ ! -d "node_modules" ]; then
  echo "[Photorium] First-time setup: installing dependencies..."
  npm install --legacy-peer-deps --no-fund --no-audit
fi
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
fi

rm -f .server-port .server-status .server-error

echo "[Photorium] Starting studio server..."
(
  for i in $(seq 1 45); do
    sleep 1
    if [ -f .server-port ]; then
      PORT=$(cat .server-port 2>/dev/null || echo "3000")
    else
      PORT="3000"
    fi
    if curl -s -f "http://127.0.0.1:\${PORT}/api/health" >/dev/null 2>&1; then
      echo "[Photorium] Server is ready on http://localhost:\${PORT}. Opening browser..."
      open "http://localhost:\${PORT}"
      exit 0
    fi
  done
) &

npm start
`;

  const linuxSh = `#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "[Photorium] Node.js 18+ is required. Install via your package manager or https://nodejs.org/."
  exit 1
fi
if [ ! -d "node_modules" ]; then
  echo "[Photorium] First-time setup: installing dependencies..."
  npm install --legacy-peer-deps --no-fund --no-audit
fi
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp ".env.example" ".env"
fi

rm -f .server-port .server-status .server-error

echo "[Photorium] Starting studio server..."
(
  for i in $(seq 1 45); do
    sleep 1
    if [ -f .server-port ]; then
      PORT=$(cat .server-port 2>/dev/null || echo "3000")
    else
      PORT="3000"
    fi
    if curl -s -f "http://127.0.0.1:\${PORT}/api/health" >/dev/null 2>&1; then
      echo "[Photorium] Server is ready on http://localhost:\${PORT}. Opening browser..."
      if command -v xdg-open >/dev/null 2>&1; then
        xdg-open "http://localhost:\${PORT}"
      elif command -v termux-open-url >/dev/null 2>&1; then
        termux-open-url "http://localhost:\${PORT}"
      fi
      exit 0
    fi
  done
) &

npm start
`;

  const guideTxt = `PHOTORIUM (LOCAL & MULTI-DEVICE RUN GUIDE)
=========================================================================
Version: ${getReleaseVersion()}
Security: Photorium Defender v${DEFENDER_VERSION} (Signed Integrity + Connected License)
License Server: ${cleanServerUrl || 'Configured via SHUTTERGLASS_SERVER_URL'}
Requires: Node.js 18+ (https://nodejs.org/)

1. WINDOWS
   - Option A (Instant Silent App Window): Double-click "Launch Photorium.bat" or "Photorium.vbs" to open Photorium in a standalone app window with no terminal clutter.
   - Option B (Standalone .EXE / .MSI Installer): Double-click "Build-Windows-EXE.bat" (requires Rust) to build a native Photorium.exe / .msi installer with the Photorium icon.
   - Option C (Console Debug Mode): Double-click "start-windows.bat".

2. macOS
   - Extract this ZIP folder.
   - Right-click "start-mac.command" -> Open (or run: bash start-mac.command in Terminal).
   - It installs dependencies on first run and opens http://localhost:3000.

3. LINUX / CHROMEOS LINUX
   - Extract this ZIP folder and run: bash start-linux.sh
   - Or manually: npm install && npm run dev

4. ANDROID PHONE / TABLET
   - Option A (Native Android APK): Download Photorium.apk directly from the Download App dialog inside Photorium, or build via Capacitor ("npx cap sync android").
   - Option B (PWA App Install): Open Photorium in Chrome / Edge / Samsung Internet and tap "Install App".

5. iPHONE / iPAD (iOS & iPadOS)
   - Option A (Safari Standalone App): Open Photorium directly in Safari -> Share -> "Add to Home Screen".
   - Option B (Native iOS IPA via Xcode): Open ios/ in Xcode with Capacitor ("npx cap sync ios && npx cap open ios") to archive/export an .ipa.

DEFENDER & LICENSING NOTE:
   - Do not modify core server/client source files, server_config.json, or .sg-integrity.json.
   - An internet connection and Firebase sign-in are required to verify your active 7-day trial or paid subscription.
   - Offline license leases expire automatically; reconnect to continue after lease expiry.
`;

  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/Launch Photorium.bat`, content: launchBat });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/Photorium.vbs`, content: launchVbs });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/Build-Windows-EXE.bat`, content: buildWinExeBat });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/start-windows.bat`, content: winBat });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/start-mac.command`, content: macCommand, mode: 0o755 });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/start-linux.sh`, content: linuxSh, mode: 0o755 });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/LOCAL-RUN-GUIDE.txt`, content: guideTxt });
  entries.push({ name: `${LOCAL_BUNDLE_PREFIX}/.npmrc`, content: "legacy-peer-deps=true\nfund=false\naudit=false\n" });

  const integrityMap: Record<string, string> = {};
  const prefix = `${LOCAL_BUNDLE_PREFIX}/`;
  for (const e of entries) {
    if (!e.name.startsWith(prefix)) continue;
    const rel = e.name.slice(prefix.length);
    if (isTrackedIntegrityPath(rel)) {
      integrityMap[rel] = sha256Buffer(e.content);
    }
  }
  const manifest = buildSignedIntegrityManifest({
    version: getReleaseVersion(),
    serverUrl: cleanServerUrl,
    files: integrityMap,
  });
  entries.push({
    name: `${LOCAL_BUNDLE_PREFIX}/.sg-integrity.json`,
    content: JSON.stringify(manifest, null, 2),
  });

  return createZipBuffer(entries);
}

async function getLocalBundleBuffer(serverOrigin = ''): Promise<Buffer> {
  const key = `${String(serverOrigin || '').trim().replace(/\/+$/, '')}|v${getReleaseVersion()}`;
  let pending = cachedLocalBundles.get(key);
  if (!pending) {
    pending = buildRunnableLocalZipBuffer(serverOrigin).catch((err) => {
      cachedLocalBundles.delete(key);
      throw err;
    });
    cachedLocalBundles.set(key, pending);
  }
  return pending;
}

export function registerPublishRoutes(app: Express): void {
  const serveStoreIcon = (filename: string, res: Response) => {
    const p1 = path.join(PUBLIC_DIR, 'store', 'icons', filename);
    const p2 = path.join(PUBLIC_DIR, filename);
    const p3 = path.join(PUBLIC_DIR, 'assets', 'aistudio', 'icon_23ba8620.png');
    const target = fs.existsSync(p1) ? p1 : fs.existsSync(p2) ? p2 : p3;
    if (fs.existsSync(target)) res.sendFile(target);
    else res.status(404).send('Not found');
  };

  const GITHUB_REPO_SLUG = 'photorium-app/Photorium-Studio';
  const GITHUB_LATEST_RELEASE_PAGE_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest`;
  const GITHUB_LATEST_RELEASE_DOWNLOAD_BASE = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download`;

  interface NativeArtifactSpec {
    id: string;
    os: 'windows' | 'macos' | 'linux' | 'android' | 'ios';
    arch: string;
    label: string;
    filename: string;
    releaseFilename?: string;
    publishedInRelease?: boolean;
    altFilenames?: string[];
    mime: string;
    buildCommand: string;
  }

  const NATIVE_ARTIFACT_SPECS: NativeArtifactSpec[] = [
    {
      id: 'win-x64',
      os: 'windows',
      arch: 'x64',
      label: 'Windows 64-bit (x64 — Recommended)',
      filename: 'Photorium-Setup-win-x64.exe',
      releaseFilename: 'Photorium-Setup-win-x64.exe',
      publishedInRelease: true,
      mime: 'application/vnd.microsoft.portable-executable',
      buildCommand: 'npm run dist:win64',
    },
    {
      id: 'win-x86',
      os: 'windows',
      arch: 'x86',
      label: 'Windows 32-bit (x86 / ia32)',
      filename: 'Photorium-Setup-win-x86.exe',
      releaseFilename: 'Photorium-Setup-win-x86.exe',
      publishedInRelease: true,
      altFilenames: ['Photorium-Setup-win-ia32.exe'],
      mime: 'application/vnd.microsoft.portable-executable',
      buildCommand: 'npm run dist:win32',
    },
    {
      id: 'mac-universal',
      os: 'macos',
      arch: 'universal',
      label: 'macOS Universal (Apple Silicon & Intel .dmg)',
      filename: 'Photorium-mac-universal.dmg',
      releaseFilename: 'Photorium-mac-universal.dmg',
      publishedInRelease: true,
      mime: 'application/x-apple-diskimage',
      buildCommand: 'npm run dist:mac',
    },
    {
      id: 'linux-appimage',
      os: 'linux',
      arch: 'x64',
      label: 'Linux Portable App (.AppImage)',
      filename: 'Photorium-linux-x64.AppImage',
      releaseFilename: 'Photorium-linux-x64.AppImage',
      publishedInRelease: true,
      mime: 'application/x-executable',
      buildCommand: 'npm run dist:linux',
    },
    {
      id: 'linux-deb',
      os: 'linux',
      arch: 'x64',
      label: 'Debian / Ubuntu Package (.deb)',
      filename: 'Photorium-linux-x64.deb',
      releaseFilename: 'Photorium-linux-x64.deb',
      publishedInRelease: true,
      mime: 'application/vnd.debian.binary-package',
      buildCommand: 'npm run dist:linux',
    },
    {
      id: 'android-apk',
      os: 'android',
      arch: 'universal',
      label: 'Android Package (.apk)',
      filename: 'Photorium.apk',
      releaseFilename: 'photorium.apk',
      publishedInRelease: true,
      altFilenames: ['photorium.apk'],
      mime: 'application/vnd.android.package-archive',
      buildCommand: 'npm run build:apk',
    },
    {
      id: 'ios-ipa',
      os: 'ios',
      arch: 'arm64',
      label: 'iPhone & iPad Archive (.ipa)',
      filename: 'Photorium.ipa',
      publishedInRelease: false,
      mime: 'application/octet-stream',
      buildCommand: 'npm run build && npx cap sync ios',
    },
  ];

  const GITHUB_API_LATEST_URL = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest`;
  const GITHUB_API_RELEASES_LIST_URL = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases?per_page=10`;

  interface CachedReleaseInfo {
    tagName: string;
    version: string;
    releasePageUrl: string;
    downloadBase: string;
    assets: Array<{ name: string; browser_download_url: string; size: number }>;
  }

  let cachedGitHubReleaseInfo: CachedReleaseInfo | null = null;
  let cachedGitHubReleaseFetchTime = 0;
  let ghApiRateLimitUntil = 0;

  function noteGitHubRateLimit(headers?: { get(name: string): string | null }, fallbackMs = 15 * 60 * 1000): void {
    let waitMs = fallbackMs;
    try {
      const resetSec = Number(headers?.get('x-ratelimit-reset') || 0);
      if (Number.isFinite(resetSec) && resetSec > 0) {
        const diffMs = resetSec * 1000 - Date.now() + 5000;
        if (diffMs > 0) waitMs = Math.max(60_000, Math.min(diffMs, 60 * 60 * 1000));
      }
    } catch {}
    ghApiRateLimitUntil = Math.max(ghApiRateLimitUntil, Date.now() + waitMs);
  }

  async function fetchGitHubReleaseInfo(): Promise<CachedReleaseInfo> {
    const now = Date.now();
    if (cachedGitHubReleaseInfo && now - cachedGitHubReleaseFetchTime < 300000) {
      return cachedGitHubReleaseInfo;
    }

    const currentVer = getReleaseVersion();
    const cleanVer = currentVer.replace(/^v/i, '');

    if (now >= ghApiRateLimitUntil) {
      const currentTagUrl = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/tags/v${cleanVer}`;
      const candidates = [GITHUB_API_LATEST_URL, currentTagUrl, GITHUB_API_RELEASES_LIST_URL];
      const apiHeaders: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': `Photorium-Desktop-App/${cleanVer}`,
      };
      const envGhToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
      if (envGhToken) apiHeaders.Authorization = `Bearer ${envGhToken}`;

      for (const apiUrl of candidates) {
        try {
          const res = await fetch(apiUrl, { headers: apiHeaders });
          if (res.status === 403 || res.status === 429) {
            noteGitHubRateLimit(res.headers);
            break;
          }
          if (!res.ok) continue;
          const rawJson = await res.json();
          const releaseObj = Array.isArray(rawJson)
            ? rawJson.find((r: any) => r && !r.draft && Array.isArray(r.assets) && r.assets.length > 0) ||
              rawJson.find((r: any) => r && !r.draft) ||
              rawJson[0]
            : rawJson;

          if (releaseObj && typeof releaseObj === 'object') {
            const tagName = String(releaseObj.tag_name || `v${cleanVer}`).trim();
            const version = tagName.replace(/^v/i, '') || cleanVer;
            const releasePageUrl = String(releaseObj.html_url || GITHUB_LATEST_RELEASE_PAGE_URL);
            const assets = (Array.isArray(releaseObj.assets) ? releaseObj.assets : [])
              .map((a: any) => ({
                name: String(a.name || ''),
                browser_download_url: String(a.browser_download_url || ''),
                size: Number(a.size || 0),
              }))
              .filter((a: any) => a.name && a.browser_download_url) as Array<{
              name: string;
              browser_download_url: string;
              size: number;
            }>;

            if (assets.length > 0 || apiUrl === GITHUB_API_RELEASES_LIST_URL) {
              cachedGitHubReleaseInfo = {
                tagName,
                version,
                releasePageUrl,
                downloadBase: `https://github.com/${GITHUB_REPO_SLUG}/releases/download/${tagName}`,
                assets,
              };
              cachedGitHubReleaseFetchTime = now;
              return cachedGitHubReleaseInfo;
            }
          }
        } catch {
          // try next endpoint
        }
      }
    }

    cachedGitHubReleaseInfo = cachedGitHubReleaseInfo ?? {
      tagName: `v${cleanVer}`,
      version: cleanVer,
      releasePageUrl: GITHUB_LATEST_RELEASE_PAGE_URL,
      downloadBase: GITHUB_LATEST_RELEASE_DOWNLOAD_BASE,
      assets: [],
    };
    cachedGitHubReleaseFetchTime = now;
    return cachedGitHubReleaseInfo;
  }

  function matchGitHubReleaseAsset(
    spec: NativeArtifactSpec,
    assets: Array<{ name: string; browser_download_url: string; size: number }>
  ) {
    if (!assets.length) return undefined;
    const names = [spec.filename, spec.releaseFilename || '', ...(spec.altFilenames || [])].filter(Boolean);
    const exactMatch = assets.find((a) => {
      const lower = a.name.toLowerCase();
      return names.some((n) => n.toLowerCase() === lower);
    });
    if (exactMatch) return exactMatch;

    if (spec.id === 'win-x64') {
      return assets.find((a) => {
        const l = a.name.toLowerCase();
        return (l.endsWith('.exe') || l.endsWith('.msi')) && /(x64|win64|amd64)/i.test(l) && !/(x86|ia32|win32)/i.test(l);
      });
    }
    if (spec.id === 'win-x86') {
      return assets.find((a) => {
        const l = a.name.toLowerCase();
        return (l.endsWith('.exe') || l.endsWith('.msi')) && /(x86|ia32|win32)/i.test(l) && !/(x64|win64|amd64)/i.test(l);
      });
    }
    if (spec.id === 'mac-universal') {
      return assets.find((a) => a.name.toLowerCase().endsWith('.dmg'));
    }
    if (spec.id === 'linux-appimage') {
      return assets.find((a) => a.name.toLowerCase().endsWith('.appimage'));
    }
    if (spec.id === 'linux-deb') {
      return assets.find((a) => a.name.toLowerCase().endsWith('.deb'));
    }
    if (spec.id === 'android-apk') {
      return assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
    }
    return undefined;
  }

  async function resolveNativeArtifactAsync(spec: NativeArtifactSpec, preloadedRelease?: CachedReleaseInfo) {
    const names = [spec.filename, ...(spec.altFilenames || []), spec.releaseFilename || ''].filter(Boolean);
    const searchRoots = [path.join(PUBLIC_DIR, 'download'), path.join(APP_ROOT, 'dist-native')];
    const releaseInfo = preloadedRelease || (await fetchGitHubReleaseInfo());

    for (const root of searchRoots) {
      for (const name of names) {
        const candidate = path.join(root, name);
        try {
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            const stat = fs.statSync(candidate);
            if (spec.id === 'android-apk') {
              if (stat.size < 100_000) continue;
              const fd = fs.openSync(candidate, 'r');
              try {
                const sig = Buffer.alloc(4);
                fs.readSync(fd, sig, 0, 4, 0);
                if (sig[0] !== 0x50 || sig[1] !== 0x4b || sig[2] !== 0x03 || sig[3] !== 0x04) continue;
              } finally {
                fs.closeSync(fd);
              }
            }
            return {
              ...spec,
              available: true,
              releaseAssetConfirmed: true,
              source: 'local' as const,
              filePath: candidate,
              sizeBytes: stat.size,
              url: `/download/${spec.filename}`,
              releaseUrl: `/download/${spec.filename}`,
              releasePageUrl: releaseInfo.releasePageUrl || GITHUB_LATEST_RELEASE_PAGE_URL,
            };
          }
        } catch {}
      }
    }

    const matchedAsset = matchGitHubReleaseAsset(spec, releaseInfo.assets);
    if (matchedAsset) {
      return {
        ...spec,
        available: true,
        releaseAssetConfirmed: true,
        source: 'remote' as const,
        filePath: '',
        sizeBytes: matchedAsset.size,
        url: matchedAsset.browser_download_url,
        releaseUrl: matchedAsset.browser_download_url,
        releasePageUrl: releaseInfo.releasePageUrl || GITHUB_LATEST_RELEASE_PAGE_URL,
      };
    }

    const releaseAsset = spec.releaseFilename || spec.filename;
    const releaseUrl = spec.publishedInRelease
      ? `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/${releaseAsset}`
      : GITHUB_LATEST_RELEASE_PAGE_URL;

    return {
      ...spec,
      available: true,
      releaseAssetConfirmed: false,
      source: 'remote' as const,
      filePath: '',
      sizeBytes: 0,
      url: releaseUrl,
      releaseUrl,
      releasePageUrl: releaseInfo.releasePageUrl || GITHUB_LATEST_RELEASE_PAGE_URL,
    };
  }

  app.get('/api/desktop/artifacts', async (_req, res) => {
    const releaseInfo = await fetchGitHubReleaseInfo();
    const ver = releaseInfo.version || getReleaseVersion();
    const artifacts = [];
    for (const spec of NATIVE_ARTIFACT_SPECS) {
      const resolved = await resolveNativeArtifactAsync(spec, releaseInfo);
      artifacts.push({
        id: resolved.id,
        os: resolved.os,
        arch: resolved.arch,
        label: resolved.label,
        filename: resolved.filename,
        releaseFilename: resolved.releaseFilename || resolved.filename,
        publishedInRelease: Boolean(resolved.publishedInRelease),
        releaseAssetConfirmed: Boolean(resolved.releaseAssetConfirmed),
        available: resolved.available,
        source: resolved.source,
        sizeBytes: resolved.sizeBytes,
        url: resolved.url,
        releaseUrl: resolved.releaseUrl,
        releasePageUrl: resolved.releasePageUrl,
        buildCommand: resolved.buildCommand,
      });
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      ok: true,
      version: ver,
      releaseTag: releaseInfo.tagName,
      desktopShell: 'electron',
      releasePageUrl: releaseInfo.releasePageUrl || GITHUB_LATEST_RELEASE_PAGE_URL,
      releaseDownloadBase: GITHUB_LATEST_RELEASE_DOWNLOAD_BASE,
      portableZipUrl: '/api/desktop/export.zip',
      artifacts,
    });
  });

  app.get('/download/:artifact', async (req, res) => {
    const requested = path.basename(String(req.params.artifact || '').trim());
    const reqLower = requested.toLowerCase();
    const exactMatch = NATIVE_ARTIFACT_SPECS.find(
      (s) =>
        s.filename.toLowerCase() === reqLower ||
        (s.releaseFilename || '').toLowerCase() === reqLower ||
        (s.altFilenames || []).some((a) => a.toLowerCase() === reqLower)
    );
    const fuzzyWinMatch =
      !exactMatch && (reqLower.includes('win') || reqLower.endsWith('.exe'))
        ? NATIVE_ARTIFACT_SPECS.find((s) =>
            /(x86|ia32|win32)/i.test(reqLower) && !/x64|win64/i.test(reqLower)
              ? s.id === 'win-x86'
              : s.id === 'win-x64'
          )
        : undefined;
    const specToResolve = exactMatch || fuzzyWinMatch || null;
    if (!specToResolve) {
      res.redirect(302, GITHUB_LATEST_RELEASE_PAGE_URL);
      return;
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const resolved = await resolveNativeArtifactAsync(specToResolve);
    if (resolved.source === 'local' && resolved.filePath) {
      res.setHeader('Content-Type', specToResolve.mime);
      res.download(resolved.filePath, specToResolve.filename);
      return;
    }
    if (resolved.source === 'remote' && resolved.url) {
      res.redirect(302, resolved.url);
      return;
    }
    res.redirect(302, GITHUB_LATEST_RELEASE_PAGE_URL);
  });

  app.get('/api/app/updates.json', async (_req, res) => {
    const releaseInfo = await fetchGitHubReleaseInfo();
    const ver = releaseInfo.version || getReleaseVersion();
    const byId: Record<string, any> = {};
    for (const s of NATIVE_ARTIFACT_SPECS) {
      byId[s.id] = await resolveNativeArtifactAsync(s, releaseInfo);
    }
    res.json({
      version: ver,
      releaseUrl: releaseInfo.releasePageUrl || GITHUB_LATEST_RELEASE_PAGE_URL,
      notes: `Photorium Studio v${ver} cross-platform update available. True native desktop window (Electron), Android APK, WebGL2 GPU acceleration, Smart Search, and security hardening.`,
      pub_date: new Date().toISOString(),
      platforms: {
        'windows-x86_64': { signature: '', url: byId['win-x64']?.releaseUrl || `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/Photorium-Setup-win-x64.exe` },
        'windows-i686': { signature: '', url: byId['win-x86']?.releaseUrl || `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/Photorium-Setup-win-x86.exe` },
        'darwin-x86_64': { signature: '', url: byId['mac-universal']?.releaseUrl || `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/Photorium-mac-universal.dmg` },
        'darwin-aarch64': { signature: '', url: byId['mac-universal']?.releaseUrl || `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/Photorium-mac-universal.dmg` },
        'linux-x86_64': { signature: '', url: byId['linux-appimage']?.releaseUrl || `${GITHUB_LATEST_RELEASE_DOWNLOAD_BASE}/Photorium-linux-x64.AppImage` },
      },
    });
  });

  app.get('/icon-192.png', (_req, res) => serveStoreIcon('icon-192.png', res));
  app.get('/icon-512.png', (_req, res) => serveStoreIcon('icon-512.png', res));
  app.get('/icon-maskable-512.png', (_req, res) => serveStoreIcon('icon-maskable-512.png', res));
  app.get('/apple-touch-icon.png', (_req, res) => serveStoreIcon('apple-touch-icon.png', res));
  app.get('/icon.png', (_req, res) => serveStoreIcon('icon-512.png', res));
  app.get('/favicon.ico', (_req, res) => serveStoreIcon('icon-192.png', res));

  app.get('/logo.svg', (_req, res) => {
    const p = path.join(PUBLIC_DIR, 'logo.svg');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.status(404).send('Not found');
  });

  app.get('/store/store-banner.png', (_req, res) => {
    const p = path.join(PUBLIC_DIR, 'store', 'store-banner.png');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.status(404).send('Not found');
  });

  app.get('/api/store/listing', (_req, res) => {
    const p = path.join(PUBLIC_DIR, 'store', 'store-listing.json');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.status(404).json({ error: 'store-listing.json missing' });
  });

  app.get('/privacy', (_req, res) => {
    const p = path.join(PUBLIC_DIR, 'legal', 'privacy-policy.html');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.status(404).send('Privacy policy not found');
  });

  app.get('/terms', (_req, res) => {
    const p = path.join(PUBLIC_DIR, 'legal', 'terms-of-service.html');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.status(404).send('Terms of service not found');
  });

  app.get('/api/release/legal', (_req, res) => {
    res.json({
      version: getReleaseVersion(),
      effectiveDate: '2026-11-16',
      privacyUrl: '/privacy',
      termsUrl: '/terms',
      contactEmail: process.env.PHOTORIUM_CONTACT_EMAIL || 'photorium.app.help@gmail.com',
      privacyFinalized: fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'privacy-policy.html')),
      termsFinalized: fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'terms-of-service.html')),
    });
  });

  app.get('/api/desktop/info', async (req, res) => {
    try {
      const zp = findDesktopZip();
      const origin = resolvePublicServerOrigin(req);
      const buf = zp ? null : await getLocalBundleBuffer(origin);
      const sizeBytes = zp ? fs.statSync(zp).size : buf ? buf.length : 0;
      res.json({
        available: true,
        version: getReleaseVersion(),
        filename: 'Photorium-Local-Studio.zip',
        sizeBytes,
        defenderProtected: true,
        connectedLicenseServer: origin || null,
        runtime: 'Node.js 18+ (Windows, macOS, Linux, Android Termux) & PWA (iOS, iPadOS, Android, Desktop)',
        platforms: ['windows', 'macos', 'linux', 'android', 'ios', 'pwa'],
      });
    } catch {
      res.json({
        available: true,
        version: getReleaseVersion(),
        filename: 'Photorium-Local-Studio.zip',
        sizeBytes: 0,
        defenderProtected: true,
        platforms: ['windows', 'macos', 'linux', 'android', 'ios', 'pwa'],
      });
    }
  });

  app.get('/api/desktop/export.zip', async (req, res) => {
    const zp = findDesktopZip();
    if (zp) {
      res.download(zp, 'Photorium-Local-Studio.zip');
      return;
    }
    try {
      const origin = resolvePublicServerOrigin(req);
      const buf = await getLocalBundleBuffer(origin);
      res.set('Content-Type', 'application/zip');
      res.set('Content-Disposition', 'attachment; filename="Photorium-Local-Studio.zip"');
      res.set('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Archive failed' });
    }
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const cfg = loadServerConfig();
    if (cfg.connectedLicenseRequired || !cfg.allowLocalAuthFallback) {
      res.status(403).json({
        error: 'Local registration is disabled by Photorium Defender. Sign in with Firebase while connected to the internet.',
        code: 'LOCAL_AUTH_DISABLED',
      });
      return;
    }
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const email = String(j.email || '').trim().toLowerCase();
    const password = String(j.password || '');
    const name = String(j.name || '').trim().slice(0, 80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const { devTrial } = readAuthAndTrial(req);
    const nowDt = new Date();
    const trialStart = devTrial?.trial_started_at || nowDt.toISOString();
    const trialEnd = devTrial?.trial_ends_at || new Date(nowDt.getTime() + TRIAL_DURATION_MS).toISOString();
    const endDt = parseDt(trialEnd);
    const isCanceled = Boolean(devTrial?.canceled);
    const isExpired = isCanceled || Boolean(endDt && endDt <= nowDt);
    const initialPlan = isCanceled ? 'canceled' : isExpired ? 'expired' : 'trial';

    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const resInsert = db
      .prepare('INSERT INTO users(email, name, password_hash, password_salt, plan, trial_started_at, trial_ends_at) VALUES(?,?,?,?,?,?,?)')
      .run(email, name || email.split('@')[0], hash, salt, initialPlan, trialStart, trialEnd);
    const uid = Number(resInsert.lastInsertRowid);

    let newTid: string | null = null;
    if (devTrial) {
      db.prepare('UPDATE app_trials SET converted_user_id = ? WHERE trial_id = ?').run(uid, devTrial.trial_id);
    } else {
      newTid = `trl_${crypto.randomBytes(18).toString('hex')}`;
      db.prepare('INSERT INTO app_trials(trial_id, trial_started_at, trial_ends_at, canceled, converted_user_id) VALUES(?,?,?,?,?)').run(
        newTid,
        trialStart,
        trialEnd,
        0,
        uid
      );
    }

    const tok = crypto.randomBytes(24).toString('hex');
    const exp = new Date(nowDt.getTime() + 7 * 86400 * 1000).toISOString();
    db.prepare('INSERT INTO user_sessions(token, user_id, expires_at) VALUES(?,?,?)').run(tok, uid, exp);
    const user = db
      .prepare('SELECT id, email, name, plan, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
      .get(uid) as Record<string, any>;

    recordServerEvent('auth_register', uid, { plan: initialPlan, trialDays: TRIAL_DAYS }, '/api/auth/register');
    const ent = computeEntitlement(user, devTrial);
    res.cookie('sg_session', tok, cookieOptionsForReq(req, 604800 * 1000));
    if (newTid) {
      res.cookie('sg_trial', newTid, cookieOptionsForReq(req, 31536000 * 1000));
    }
    res.status(201).json({ ok: true, user, token: tok, entitlement: ent });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const cfg = loadServerConfig();
    if (cfg.connectedLicenseRequired || !cfg.allowLocalAuthFallback) {
      res.status(403).json({
        error: 'Local password login is disabled by Photorium Defender. Sign in with Firebase while connected to the internet.',
        code: 'LOCAL_AUTH_DISABLED',
      });
      return;
    }
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const email = String(j.email || '').trim().toLowerCase();
    const password = String(j.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const { devTrial } = readAuthAndTrial(req);
    const r = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, any> | undefined;
    if (!r || !verifyPassword(password, r.password_hash, r.password_salt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const tok = crypto.randomBytes(24).toString('hex');
    const exp = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    db.prepare('INSERT INTO user_sessions(token, user_id, expires_at) VALUES(?,?,?)').run(tok, r.id, exp);
    if (r.plan === 'pro' && devTrial) {
      db.prepare('UPDATE app_trials SET canceled = 0, converted_user_id = ? WHERE trial_id = ?').run(r.id, devTrial.trial_id);
      devTrial.canceled = 0;
    }
    const user = {
      id: r.id,
      email: r.email,
      name: r.name,
      plan: r.plan,
      whop_membership_id: sanitizeWhopMembershipId(r.whop_membership_id),
      whopMembershipId: sanitizeWhopMembershipId(r.whop_membership_id),
      trial_started_at: r.trial_started_at,
      trial_ends_at: r.trial_ends_at,
      created_at: r.created_at,
    };
    const ent = computeEntitlement(user, user.plan === 'pro' ? null : devTrial);
    recordServerEvent('auth_login', r.id, { plan: r.plan, status: ent.status }, '/api/auth/login');
    res.cookie('sg_session', tok, cookieOptionsForReq(req, 604800 * 1000));
    res.json({ ok: true, token: tok, user, entitlement: ent });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const { tok, user } = readAuthAndTrial(req);
    if (tok) db.prepare('DELETE FROM user_sessions WHERE token = ?').run(tok);
    recordServerEvent('auth_logout', user ? user.id : null, {}, '/api/auth/logout');
    res.clearCookie('sg_session', { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const { user, devTrial } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    const sec = runDefenderSecurityCheck(user);
    const { vip, idToken, emailVerified } = await resolveVerifiedVipFromReq(req, user, sec.machineId, sec.serverConfig);
    const ent = computeEntitlement(user, user.plan === 'pro' ? null : devTrial, vip);
    const isOwner = await isServerOwnerAdmin({ email: user.email, uid: user.firebase_uid || user.uid, emailVerified }, idToken || req);
    const whopMembershipId = sanitizeWhopMembershipId(user.whop_membership_id);
    res.json({ ok: true, user: { ...user, whopMembershipId, isOwnerAdmin: isOwner }, entitlement: ent });
  });

  app.get('/api/defender/status', (req: Request, res: Response) => {
    const { user } = readAuthAndTrial(req);
    const sec = runDefenderSecurityCheck(user);
    const cfg = sec.serverConfig;
    const cachedLease = user && cfg.connectedLicenseRequired ? getValidCachedLease(user.email, sec.machineId, cfg) : null;
    res.status(sec.ok ? 200 : 403).json({
      ok: sec.ok,
      code: sec.code,
      tamperDetected: sec.tamperDetected,
      error: sec.ok ? undefined : sec.message,
      mismatched: sec.mismatched || [],
      defenderVersion: DEFENDER_VERSION,
      machineId: sec.machineId,
      integrityVerified: Boolean(sec.ecdsaVerified),
      connectedLicenseRequired: cfg.connectedLicenseRequired,
      allowLocalSandboxConfirm: canUseSandboxConfirm(cfg, isPaymentConfigured()),
      allowLocalAuthFallback: !cfg.connectedLicenseRequired && cfg.allowLocalAuthFallback,
      leaseValid: Boolean(cachedLease && cachedLease.entitled),
      leaseExpiresAtMs: cachedLease?.expiresAtMs || 0,
      serverUrl: cfg.serverUrl || '',
    });
  });

  app.post('/api/license/verify', async (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const idToken = String(j.idToken || '').trim();
    const refreshLeaseToken = String(j.refreshLeaseToken || '').trim();
    const clientMachineId = String(j.machineId || '').trim().slice(0, 64);

    if (!clientMachineId || clientMachineId.length < 12) {
      res.status(400).json({ error: 'Valid machineId is required for license verification.', code: 'INVALID_MACHINE_ID' });
      return;
    }

    let verifiedUid = '';
    let verifiedEmail = '';
    let verifiedName = '';

    let verifiedEmailVerified = true;

    if (idToken) {
      const tokRes = await verifyFirebaseIdToken(idToken);
      if (!tokRes.ok || !tokRes.uid || !tokRes.email) {
        res.status(401).json({
          error: tokRes.message || 'Firebase authentication token could not be verified.',
          code: tokRes.code || 'INVALID_FIREBASE_TOKEN',
        });
        return;
      }
      verifiedUid = tokRes.uid;
      verifiedEmail = tokRes.email;
      verifiedName = tokRes.name || '';
      verifiedEmailVerified = Boolean(tokRes.emailVerified);
    } else if (refreshLeaseToken) {
      const leaseCheck = verifyLeaseToken(refreshLeaseToken, clientMachineId);
      if (!leaseCheck.ok && leaseCheck.code !== 'LEASE_EXPIRED') {
        res.status(403).json({ error: leaseCheck.message || 'Invalid license lease.', code: leaseCheck.code });
        return;
      }
      const claims = leaseCheck.claims;
      if (!claims?.email || claims.machineId !== clientMachineId) {
        res.status(401).json({ error: 'Sign in with Firebase required to refresh license lease.', code: 'AUTH_REQUIRED' });
        return;
      }
      verifiedUid = claims.uid;
      verifiedEmail = claims.email;
    } else {
      res.status(401).json({ error: 'Firebase idToken is required for license verification.', code: 'AUTH_REQUIRED' });
      return;
    }

    const existingMachineRow = db
      .prepare('SELECT trial_started_at, trial_ends_at, canceled FROM machine_trials WHERE machine_id = ?')
      .get(clientMachineId) as { trial_started_at: string; trial_ends_at: string; canceled: number } | undefined;
    const hostTrial = readHostTrialRecord({ uid: verifiedUid, email: verifiedEmail, machineId: clientMachineId });
    const fsBilling = idToken ? await fetchFirestoreBillingState(idToken, verifiedUid) : null;

    let userRow = db
      .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE firebase_uid = ? OR email = ?')
      .get(verifiedUid, verifiedEmail) as Record<string, any> | undefined;

    if (userRow) {
      const rowIntegrity = verifyUserRowIntegrity(userRow);
      if (!rowIntegrity.ok) {
        res.status(403).json({ error: rowIntegrity.message, code: rowIntegrity.code, tamperDetected: true });
        return;
      }
    }

    const nowMs = Date.now();
    const reconciled = reconcileOneTimeTrialWindow({
      nowMs,
      trialDurationMs: TRIAL_DURATION_MS,
      sources: [
        fsBilling
          ? {
              startedAtMs: fsBilling.trialStartedAtMs,
              endsAtMs: fsBilling.trialEndsAtMs,
              canceled: fsBilling.plan === 'canceled',
            }
          : null,
        userRow
          ? {
              startedAtMs: userRow.trial_started_at || userRow.created_at,
              endsAtMs: userRow.trial_ends_at,
              canceled: userRow.plan === 'canceled',
            }
          : null,
        existingMachineRow
          ? {
              startedAtMs: existingMachineRow.trial_started_at,
              endsAtMs: existingMachineRow.trial_ends_at,
              canceled: existingMachineRow.canceled,
            }
          : null,
        hostTrial,
        j.trialStartedAt || j.trialEndsAt ? { startedAtMs: j.trialStartedAt, endsAtMs: j.trialEndsAt } : null,
      ],
    });

    const machineTrial = getOrBindMachineTrial(clientMachineId, userRow?.id || null, TRIAL_DURATION_MS, {
      startedAtMs: reconciled.trialStartedAtMs,
      endsAtMs: reconciled.trialEndsAtMs,
      canceled: reconciled.canceled,
    });
    recordHostTrialWindow({
      uid: verifiedUid,
      email: verifiedEmail,
      machineId: clientMachineId,
      startedAtMs: reconciled.trialStartedAtMs,
      endsAtMs: reconciled.trialEndsAtMs,
      canceled: reconciled.canceled,
      trialDurationMs: TRIAL_DURATION_MS,
    });

    const hasFsWhopPro = Boolean(
      fsBilling?.plan === 'pro' &&
      fsBilling.whopMembershipId &&
      (!fsBilling.whopStatus || ['active', 'trialing', 'completed'].includes(fsBilling.whopStatus))
    );

    if (!userRow) {
      const initPlan = hasFsWhopPro
        ? 'pro'
        : reconciled.canceled
          ? 'canceled'
          : reconciled.expired
            ? 'expired'
            : 'trial';
      const placeholder = crypto.randomBytes(32).toString('hex');
      const r = db
        .prepare('INSERT INTO users(email, name, password_hash, password_salt, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(
          verifiedEmail,
          verifiedName || verifiedEmail.split('@')[0],
          placeholder,
          placeholder.slice(0, 32),
          initPlan,
          verifiedUid,
          hasFsWhopPro ? fsBilling!.whopMembershipId : '',
          reconciled.trialStartedAtIso,
          reconciled.trialEndsAtIso
        );
      userRow = db
        .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
        .get(Number(r.lastInsertRowid)) as Record<string, any>;
      if (initPlan === 'pro') recordUserPlanSeal(userRow.id, 'pro');
    } else {
      let nextPlan = userRow.plan;
      let nextWhopId = sanitizeWhopMembershipId(userRow.whop_membership_id);
      if (hasFsWhopPro && nextPlan !== 'pro') {
        nextPlan = 'pro';
        nextWhopId = fsBilling!.whopMembershipId;
      } else if (nextPlan !== 'pro' && nextPlan !== 'canceled') {
        nextPlan = reconciled.canceled ? 'canceled' : reconciled.expired ? 'expired' : 'trial';
      }
      if (
        nextPlan !== userRow.plan ||
        nextWhopId !== sanitizeWhopMembershipId(userRow.whop_membership_id) ||
        userRow.trial_started_at !== reconciled.trialStartedAtIso ||
        userRow.trial_ends_at !== reconciled.trialEndsAtIso
      ) {
        db.prepare('UPDATE users SET plan = ?, whop_membership_id = ?, trial_started_at = ?, trial_ends_at = ? WHERE id = ?').run(
          nextPlan,
          nextWhopId,
          reconciled.trialStartedAtIso,
          reconciled.trialEndsAtIso,
          userRow.id
        );
        if (nextPlan === 'pro') recordUserPlanSeal(userRow.id, 'pro');
        userRow = db
          .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
          .get(userRow.id) as Record<string, any>;
      }
    }

    const vip = await resolveVipAccessWithFirestore(idToken, {
      email: verifiedEmail,
      uid: verifiedUid,
      emailVerified: verifiedEmailVerified,
    });
    const ent = computeEntitlement(
      userRow,
      userRow.plan === 'pro' ? null : machineTrial,
      vip
    );
    const activePaid =
      userRow.plan === 'pro'
        ? (db.prepare("SELECT plan FROM orders WHERE user_id = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1").get(userRow.id) as
            | { plan: string }
            | undefined)
        : undefined;
    const activePlanId = vip.isVip
      ? vip.accessLevel === 'full_academy'
        ? 'vip_full_academy'
        : 'vip_pro'
      : userRow.plan === 'pro'
        ? activePaid?.plan || 'pro_monthly'
        : ent.status === 'trial'
          ? 'trial_7d'
          : 'locked';
    const leasePlan = (ent.status === 'pro'
      ? 'pro'
      : ent.status === 'trial'
        ? 'trial'
        : ent.status === 'subscription_canceled'
          ? 'canceled'
          : 'expired') as 'pro' | 'trial' | 'canceled' | 'expired';

    const { leaseToken, claims } = issueLicenseLease({
      uid: verifiedUid,
      email: verifiedEmail,
      plan: leasePlan,
      entitled: Boolean(ent.entitled),
      activePlanId,
      isVip: vip.isVip ? true : undefined,
      accessLevel: vip.accessLevel || undefined,
      trialStartedAt: ent.trialStartedAt || machineTrial.trial_started_at,
      trialEndsAt: ent.trialEndsAt || machineTrial.trial_ends_at,
      machineId: clientMachineId,
    });

    recordServerEvent('license_verify', userRow.id, { machineId: clientMachineId, plan: leasePlan, entitled: ent.entitled, isVip: vip.isVip }, '/api/license/verify');
    res.json({
      ok: true,
      entitled: Boolean(ent.entitled),
      is_vip: Boolean(vip.isVip),
      plan: vip.isVip ? 'lifetime_vip' : leasePlan,
      access_level: vip.accessLevel,
      activePlanId,
      trialStartedAt: claims.trialStartedAt,
      trialEndsAt: claims.trialEndsAt,
      leaseToken,
      expiresAtMs: claims.expiresAtMs,
      serverNowMs: Date.now(),
    });
  });

  app.post('/api/auth/firebase', async (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const idToken = String(j.idToken || '').trim();
    if (!idToken) {
      res.status(400).json({ error: 'Firebase idToken is required.' });
      return;
    }

    const sec = runDefenderSecurityCheck(null);
    if (!sec.ok) {
      res.status(403).json({ error: sec.message, code: sec.code, tamperDetected: true, mismatched: sec.mismatched || [] });
      return;
    }

    const cfg = sec.serverConfig;
    const nowDt = new Date();
    let email = '';
    let uid = '';
    let displayName = '';
    let emailVerified = false;
    let planVal = 'trial';
    let tStart = nowDt.toISOString();
    let tEnd = new Date(nowDt.getTime() + TRIAL_DURATION_MS).toISOString();

    const clientDeviceId = sanitizeDeviceId(j.deviceId || req.headers['x-device-id']);
    const clientDeviceBlocked = Boolean(j.deviceTrialBlocked);
    let deviceTrialBlocked = false;
    let trialBlockedReason = '';
    let existingPre: Record<string, any> | undefined;
    let syncedWhopId = sanitizeWhopMembershipId(j.whopMembershipId);
    let syncedFsBilling: FirestoreBillingDocParsed | null = null;

    if (cfg.connectedLicenseRequired) {
      const syncRes = await syncRemoteLicense({
        cfg,
        idToken,
        email: String(j.email || '').trim().toLowerCase(),
        uid: String(j.uid || '').trim(),
        machineId: sec.machineId,
        digest: sec.digest,
      });
      if (!syncRes.ok || !syncRes.claims) {
        res.status(syncRes.statusCode || 403).json({
          error: syncRes.message || 'License verification rejected by Photorium server.',
          code: syncRes.code || 'LICENSE_CHECK_FAILED',
        });
        return;
      }
      email = String(syncRes.claims.email || '').trim().toLowerCase();
      uid = String(syncRes.claims.uid || '').trim();
      displayName = String(j.displayName || (email ? email.split('@')[0] : 'Studio Photographer')).trim().slice(0, 80);
      emailVerified = Boolean(j.emailVerified);
      planVal = syncRes.claims.plan;
      tStart = syncRes.claims.trialStartedAt || tStart;
      tEnd = syncRes.claims.trialEndsAt || tEnd;
      existingPre = db.prepare('SELECT * FROM users WHERE firebase_uid = ? OR email = ?').get(uid, email) as
        | Record<string, any>
        | undefined;
      syncedWhopId = sanitizeWhopMembershipId(existingPre?.whop_membership_id || syncedWhopId);
      const devCheck = checkAndRecordDeviceTrial({
        deviceId: clientDeviceId,
        uid,
        email,
        trialStartedAtIso: tStart,
        trialEndsAtIso: tEnd,
        canceled: planVal === 'canceled',
      });
      if (planVal !== 'pro' && (devCheck.blocked || clientDeviceBlocked)) {
        deviceTrialBlocked = true;
        trialBlockedReason = devCheck.reason || String(j.trialBlockedReason || DEVICE_TRIAL_BLOCKED_MSG);
        planVal = 'expired';
      }
    } else {
      const tokRes = await verifyFirebaseIdToken(idToken);
      if (tokRes.ok && tokRes.uid) {
        uid = tokRes.uid;
        email =
          tokRes.email ||
          (tokRes.signInProvider && tokRes.signInProvider !== 'password'
            ? `${tokRes.uid}@users.photorium.app`
            : '');
        emailVerified = Boolean(tokRes.emailVerified);
        displayName = String(tokRes.name || j.displayName || (email ? email.split('@')[0] : 'Studio Photographer')).trim().slice(0, 80);
      } else {
        res.status(401).json({
          error: tokRes.message || 'Verified Firebase ID token is required.',
          code: tokRes.code || 'INVALID_FIREBASE_TOKEN',
        });
        return;
      }

      if (!email || !uid) {
        res.status(401).json({ error: 'Verified Firebase email and uid are required.' });
        return;
      }

      existingPre = db.prepare('SELECT * FROM users WHERE firebase_uid = ? OR email = ?').get(uid, email) as
        | Record<string, any>
        | undefined;
      syncedWhopId = sanitizeWhopMembershipId(existingPre?.whop_membership_id || syncedWhopId);

      if (existingPre) {
        const integrity = verifyUserRowIntegrity(existingPre);
        if (!integrity.ok) {
          res.status(403).json({ error: integrity.message, code: integrity.code, tamperDetected: true });
          return;
        }
      }

      const fsBilling = await fetchFirestoreBillingState(idToken, uid);
      syncedFsBilling = fsBilling;
      const hostTrial = readHostTrialRecord({
        uid,
        email,
        machineId: cfg.present ? sec.machineId : undefined,
      });
      const existingMachineRow = cfg.present
        ? (db
            .prepare('SELECT trial_started_at, trial_ends_at, canceled FROM machine_trials WHERE machine_id = ?')
            .get(sec.machineId) as { trial_started_at: string; trial_ends_at: string; canceled: number } | undefined)
        : undefined;
      const existingDeviceRow = clientDeviceId
        ? (db.prepare('SELECT * FROM device_trials WHERE device_id = ?').get(clientDeviceId) as
            | Record<string, any>
            | undefined)
        : undefined;

      const reconciled = reconcileOneTimeTrialWindow({
        nowMs: nowDt.getTime(),
        trialDurationMs: TRIAL_DURATION_MS,
        sources: [
          fsBilling
            ? {
                startedAtMs: fsBilling.trialStartedAtMs,
                endsAtMs: fsBilling.trialEndsAtMs,
                canceled: fsBilling.plan === 'canceled',
              }
            : null,
          existingPre
            ? {
                startedAtMs: existingPre.trial_started_at || existingPre.created_at,
                endsAtMs: existingPre.trial_ends_at,
                canceled: existingPre.plan === 'canceled',
              }
            : null,
          existingDeviceRow
            ? {
                startedAtMs: existingDeviceRow.trial_started_at,
                endsAtMs: existingDeviceRow.trial_ends_at,
                canceled: existingDeviceRow.canceled,
              }
            : null,
          existingMachineRow
            ? {
                startedAtMs: existingMachineRow.trial_started_at,
                endsAtMs: existingMachineRow.trial_ends_at,
                canceled: existingMachineRow.canceled,
              }
            : null,
          hostTrial,
          j.trialStartedAt || j.trialEndsAt ? { startedAtMs: j.trialStartedAt, endsAtMs: j.trialEndsAt } : null,
        ],
      });

      tStart = reconciled.trialStartedAtIso;
      tEnd = reconciled.trialEndsAtIso;

      const devCheck = checkAndRecordDeviceTrial({
        deviceId: clientDeviceId,
        uid,
        email,
        trialStartedAtIso: tStart,
        trialEndsAtIso: tEnd,
        canceled: reconciled.canceled,
      });

      const hasFsWhopPro = Boolean(
        fsBilling?.plan === 'pro' &&
        fsBilling.whopMembershipId &&
        (!fsBilling.whopStatus || ['active', 'trialing', 'completed'].includes(fsBilling.whopStatus))
      );
      if (hasFsWhopPro) {
        syncedWhopId = fsBilling!.whopMembershipId;
      }

      if (existingPre?.plan === 'pro' || hasFsWhopPro) {
        planVal = 'pro';
      } else if (devCheck.blocked || clientDeviceBlocked) {
        deviceTrialBlocked = true;
        trialBlockedReason = devCheck.reason || String(j.trialBlockedReason || DEVICE_TRIAL_BLOCKED_MSG);
        planVal = 'expired';
      } else if (existingPre?.plan === 'canceled' || fsBilling?.plan === 'canceled' || reconciled.canceled) {
        planVal = 'canceled';
      } else if (reconciled.expired || fsBilling?.plan === 'expired') {
        planVal = 'expired';
      } else {
        planVal = 'trial';
      }

      recordHostTrialWindow({
        uid,
        email,
        machineId: cfg.present ? sec.machineId : undefined,
        startedAtMs: reconciled.trialStartedAtMs,
        endsAtMs: reconciled.trialEndsAtMs,
        canceled: planVal === 'canceled',
        trialDurationMs: TRIAL_DURATION_MS,
      });

      if (cfg.present) {
        getOrBindMachineTrial(sec.machineId, existingPre?.id || null, TRIAL_DURATION_MS, {
          startedAtMs: reconciled.trialStartedAtMs,
          endsAtMs: reconciled.trialEndsAtMs,
          canceled: planVal === 'canceled',
        });
      }
    }

    const existing = db.prepare('SELECT * FROM users WHERE firebase_uid = ? OR email = ?').get(uid, email) as Record<string, any> | undefined;
    let userRow: Record<string, any>;
    if (!existing) {
      const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
      const r = db
        .prepare('INSERT INTO users(email, name, password_hash, password_salt, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(email, displayName, hash, salt, planVal, uid, syncedWhopId, tStart, tEnd);
      userRow = db
        .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
        .get(Number(r.lastInsertRowid)) as Record<string, any>;
    } else {
      const finalWhopId = sanitizeWhopMembershipId(existing.whop_membership_id) || syncedWhopId;
      db.prepare('UPDATE users SET firebase_uid = ?, name = ?, plan = ?, whop_membership_id = ?, trial_started_at = ?, trial_ends_at = ? WHERE id = ?').run(
        uid,
        displayName || existing.name,
        planVal,
        finalWhopId,
        tStart,
        tEnd,
        existing.id
      );
      userRow = db
        .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
        .get(existing.id) as Record<string, any>;
    }

    const resolvedVip: VipResolvedAccess = cfg.connectedLicenseRequired
      ? (() => {
          const cachedLease = getValidCachedLease(email, sec.machineId, cfg);
          if (cachedLease?.isVip) {
            return {
              isVip: true,
              plan: 'lifetime_vip',
              accessLevel: cachedLease.accessLevel === 'pro' ? 'pro' : 'full_academy',
              matchedBy: 'uid',
              source: 'firestore',
            };
          }
          return { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null };
        })()
      : await resolveVipAccessWithFirestore(idToken, { email, uid, emailVerified });

    if (resolvedVip.isVip || userRow.plan === 'pro') {
      deviceTrialBlocked = false;
      trialBlockedReason = '';
    }

    if (cfg.connectedLicenseRequired && resolvedVip.isVip && userRow.plan !== existing?.plan && !existing) {
      // Do not seal a temporary VIP as a Whop-paid pro row
      db.prepare("UPDATE users SET plan = 'trial' WHERE id = ?").run(userRow.id);
      userRow.plan = 'trial';
    }

    if (userRow.plan === 'pro' && !resolvedVip.isVip) recordUserPlanSeal(userRow.id, 'pro');

    if (!cfg.connectedLicenseRequired) {
      const entPre = computeEntitlement(userRow, null, resolvedVip);
      const { leaseToken, claims } = issueLicenseLease({
        uid,
        email,
        plan: (entPre.status === 'pro' ? 'pro' : entPre.status === 'trial' ? 'trial' : 'expired'),
        entitled: Boolean(entPre.entitled),
        activePlanId: resolvedVip.isVip
          ? resolvedVip.accessLevel === 'full_academy'
            ? 'vip_full_academy'
            : 'vip_pro'
          : entPre.status === 'pro'
            ? 'pro_monthly'
            : entPre.status === 'trial'
              ? 'trial_7d'
              : 'locked',
        isVip: resolvedVip.isVip ? true : undefined,
        accessLevel: resolvedVip.accessLevel || undefined,
        trialStartedAt: tStart,
        trialEndsAt: tEnd,
        machineId: sec.machineId,
      });
      upsertLicenseLease(claims, leaseToken);
    }

    const tok = crypto.randomBytes(24).toString('hex');
    const exp = new Date(nowDt.getTime() + 7 * 86400 * 1000).toISOString();
    db.prepare('INSERT INTO user_sessions(token, user_id, expires_at) VALUES(?,?,?)').run(tok, userRow.id, exp);

    const ent: Record<string, any> = {
      ...computeEntitlement(userRow, null, resolvedVip),
      deviceId: clientDeviceId || null,
      deviceTrialBlocked,
      trialBlockedReason,
      whopStatus: syncedFsBilling?.whopStatus || null,
      whopPlanId: syncedFsBilling?.whopPlanId || null,
      whopRenewsAt: syncedFsBilling?.whopRenewsAt || null,
    };
    const isOwner = await isServerOwnerAdmin({ email, uid, emailVerified }, idToken);
    const enrichedUser = {
      ...userRow,
      firebase_uid: uid,
      uid,
      whopMembershipId: sanitizeWhopMembershipId(userRow.whop_membership_id),
      isOwnerAdmin: isOwner,
    };
    recordServerEvent('auth_firebase_sync', userRow.id, { plan: userRow.plan, status: ent.status, isVip: resolvedVip.isVip, deviceTrialBlocked }, '/api/auth/firebase');
    res.cookie('sg_session', tok, cookieOptionsForReq(req, 604800 * 1000));
    res.json({ ok: true, token: tok, user: enrichedUser, entitlement: ent });
  });

  app.get('/api/billing/plans', (req: Request, res: Response) => {
    const whopCfg = getWhopConfig();
    const cfg = loadServerConfig();
    const { user } = readAuthAndTrial(req);
    const whopMembershipId = sanitizeWhopMembershipId(user?.whop_membership_id);
    res.json({
      provider: 'whop',
      processorName: 'Whop',
      checkoutUrl: WHOP_CHECKOUT_URL,
      whopMembershipId,
      mode: whopCfg.configured ? 'live' : 'whop_checkout',
      localizedPricingNote:
        'Monthly Plan ($10/month) and Annual Plan ($100/year — Save $20/yr) via Whop checkout. Existing active subscribers receive a permanent 50% discount on any future price increases.',
      grandfatheredPolicy: GRANDFATHERED_POLICY,
      allowLocalSandboxConfirm: canUseSandboxConfirm(cfg, whopCfg.configured),
      trialDays: TRIAL_DAYS,
      freeTierAvailable: false,
      plans: Object.values(BILLING_PLANS),
    });
  });

  const handleEntitlementCheck = async (req: Request, res: Response) => {
    let { user, devTrial } = readAuthAndTrial(req);

    // Optional direct Firebase JWT verification when caller supplies an ID token header/Bearer
    if (!user) {
      const rawBearer = extractToken(req);
      const fbHeaderTok = String(req.headers['x-firebase-token'] || '').trim();
      const candidateJwt = fbHeaderTok || (rawBearer.split('.').length === 3 ? rawBearer : '');
      if (candidateJwt && candidateJwt.split('.').length === 3) {
        const tokRes = await verifyFirebaseIdToken(candidateJwt);
        if (!tokRes.ok || !tokRes.uid || !tokRes.email) {
          res.status(401).json({
            ok: false,
            authenticated: false,
            error: tokRes.message || 'Invalid Firebase token.',
            code: tokRes.code || 'INVALID_FIREBASE_TOKEN',
            is_vip: false,
            plan: null,
            access_level: null,
            entitled: false,
            status: 'auth_required',
            tier: 'locked',
          });
          return;
        }
        const matchedRow = db
          .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE firebase_uid = ? OR email = ?')
          .get(tokRes.uid, tokRes.email) as Record<string, any> | undefined;
        user = matchedRow || {
          id: null,
          email: tokRes.email,
          name: tokRes.name || tokRes.email.split('@')[0],
          plan: 'trial',
          firebase_uid: tokRes.uid,
          whop_membership_id: '',
          trial_started_at: null,
          trial_ends_at: null,
          created_at: new Date().toISOString(),
        };
      }
    }

    const activeProvider = getActivePaymentProvider();
    const paymentConfigured = isPaymentConfigured();
    if (!user) {
      res.json({
        ok: true,
        authenticated: false,
        requiresAuth: true,
        provider: activeProvider,
        processorName: 'Whop',
        checkoutUrl: WHOP_CHECKOUT_URL,
        freeTierAvailable: false,
        mode: paymentConfigured ? 'live' : 'whop_checkout',
        user: null,
        is_vip: false,
        plan: null,
        access_level: null,
        entitled: false,
        status: 'auth_required',
        tier: 'locked',
        reason: 'auth_required',
        requiresSubscription: false,
        vip_request_status: 'none',
        vip_request_tier: null,
        vip_request_label: '',
        trialDaysTotal: TRIAL_DAYS,
        trialDaysRemaining: 0,
        remainingMs: 0,
        trialStartedAt: null,
        trialEndsAt: null,
      });
      return;
    }

    const sec = runDefenderSecurityCheck(user.id ? user : null);
    if (!sec.ok) {
      res.status(403).json({ error: sec.message, code: sec.code, tamperDetected: true, mismatched: sec.mismatched || [] });
      return;
    }

    const clientDeviceId = sanitizeDeviceId(req.headers['x-device-id'] || req.query.deviceId);
    let deviceTrialBlocked = false;
    let trialBlockedReason = '';
    let fsBillingCached: FirestoreBillingDocParsed | null = null;

    const cfg = sec.serverConfig;
    let effectiveUser = user;
    let leaseVip: VipResolvedAccess | undefined;
    let verifiedFbToken = '';
    let verifiedFbEmailVerified = false;
    if (cfg.connectedLicenseRequired) {
      let lease = getValidCachedLease(user.email, sec.machineId, cfg);
      if (!lease) {
        const lastRow = db.prepare('SELECT lease_token FROM sg_license_leases WHERE user_email = ?').get(String(user.email || '').toLowerCase()) as
          | { lease_token: string }
          | undefined;
        if (lastRow?.lease_token && cfg.serverUrl) {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 7000);
            const r = await fetch(`${cfg.serverUrl}/api/license/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                refreshLeaseToken: lastRow.lease_token,
                machineId: sec.machineId,
                clientVersion: getReleaseVersion(),
                integrityDigest: sec.digest || '',
              }),
            });
            clearTimeout(timer);
            if (r.ok) {
              const rj = (await r.json()) as any;
              const ver = verifyLeaseToken(String(rj?.leaseToken || ''), sec.machineId, cfg);
              if (ver.ok && ver.claims) {
                upsertLicenseLease(ver.claims, String(rj.leaseToken));
                lease = ver.claims;
              }
            }
          } catch {
            // network offline/unreachable -> fails closed below
          }
        }
      }

      if (!lease || !lease.entitled) {
        const lockedEnt = computeEntitlement({ ...user, plan: 'expired' }, null, {
          isVip: false,
          plan: null,
          accessLevel: null,
          matchedBy: null,
          source: null,
        });
        res.json({
          ok: true,
          authenticated: true,
          requiresAuth: false,
          provider: activeProvider,
          freeTierAvailable: false,
          mode: paymentConfigured ? 'live' : 'sandbox',
          activePlanId: 'locked',
          licenseError: !lease ? 'Offline license lease expired or server unreachable. Connect to the internet to verify.' : undefined,
          user: { id: user.id, email: user.email, name: user.name, plan: 'expired' },
          ...lockedEnt,
        });
        return;
      }

      if (lease.isVip) {
        leaseVip = {
          isVip: true,
          plan: 'lifetime_vip',
          accessLevel: lease.accessLevel === 'pro' ? 'pro' : 'full_academy',
          matchedBy: 'email',
          source: 'firestore',
        };
      } else {
        leaseVip = { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null };
        if (lease.plan !== user.plan && user.id) {
          db.prepare('UPDATE users SET plan = ?, trial_started_at = COALESCE(?, trial_started_at), trial_ends_at = COALESCE(?, trial_ends_at) WHERE id = ?').run(
            lease.plan,
            lease.trialStartedAt,
            lease.trialEndsAt,
            user.id
          );
          if (lease.plan === 'pro') recordUserPlanSeal(user.id, 'pro');
          effectiveUser = {
            ...user,
            plan: lease.plan,
            trial_started_at: lease.trialStartedAt || user.trial_started_at,
            trial_ends_at: lease.trialEndsAt || user.trial_ends_at,
          };
        }
      }
    } else {
      const fbRes = await resolveVerifiedVipFromReq(req, effectiveUser, sec.machineId, cfg);
      leaseVip = fbRes.vip;
      verifiedFbToken = fbRes.idToken;
      verifiedFbEmailVerified = fbRes.emailVerified;

      const fsBilling = verifiedFbToken
        ? await fetchFirestoreBillingState(verifiedFbToken, effectiveUser.firebase_uid || effectiveUser.uid)
        : null;
      fsBillingCached = fsBilling;
      const hostTrial = readHostTrialRecord({
        uid: effectiveUser.firebase_uid || effectiveUser.uid,
        email: effectiveUser.email,
        machineId: cfg.present ? sec.machineId : undefined,
      });
      const existingMachineRow = cfg.present
        ? (db
            .prepare('SELECT trial_started_at, trial_ends_at, canceled FROM machine_trials WHERE machine_id = ?')
            .get(sec.machineId) as { trial_started_at: string; trial_ends_at: string; canceled: number } | undefined)
        : undefined;
      const existingDeviceRow = clientDeviceId
        ? (db.prepare('SELECT * FROM device_trials WHERE device_id = ?').get(clientDeviceId) as
            | Record<string, any>
            | undefined)
        : undefined;

      const hasFsWhopPro = Boolean(
        fsBilling?.plan === 'pro' &&
        fsBilling.whopMembershipId &&
        (!fsBilling.whopStatus || ['active', 'trialing', 'completed'].includes(fsBilling.whopStatus))
      );

      if (hasFsWhopPro && effectiveUser.plan !== 'pro') {
        if (effectiveUser.id) {
          db.prepare("UPDATE users SET plan = 'pro', whop_membership_id = ? WHERE id = ?").run(
            fsBilling!.whopMembershipId,
            effectiveUser.id
          );
          recordUserPlanSeal(effectiveUser.id, 'pro');
        }
        effectiveUser = {
          ...effectiveUser,
          plan: 'pro',
          whop_membership_id: fsBilling!.whopMembershipId,
        };
      }

      if (effectiveUser.plan !== 'pro' || !effectiveUser.trial_started_at || !effectiveUser.trial_ends_at) {
        const reconciled = reconcileOneTimeTrialWindow({
          nowMs: Date.now(),
          trialDurationMs: TRIAL_DURATION_MS,
          sources: [
            fsBilling
              ? {
                  startedAtMs: fsBilling.trialStartedAtMs,
                  endsAtMs: fsBilling.trialEndsAtMs,
                  canceled: fsBilling.plan === 'canceled',
                }
              : null,
            {
              startedAtMs: effectiveUser.trial_started_at || effectiveUser.created_at,
              endsAtMs: effectiveUser.trial_ends_at,
              canceled: effectiveUser.plan === 'canceled',
            },
            devTrial
              ? {
                  startedAtMs: devTrial.trial_started_at,
                  endsAtMs: devTrial.trial_ends_at,
                  canceled: devTrial.canceled,
                }
              : null,
            existingDeviceRow
              ? {
                  startedAtMs: existingDeviceRow.trial_started_at,
                  endsAtMs: existingDeviceRow.trial_ends_at,
                  canceled: existingDeviceRow.canceled,
                }
              : null,
            existingMachineRow
              ? {
                  startedAtMs: existingMachineRow.trial_started_at,
                  endsAtMs: existingMachineRow.trial_ends_at,
                  canceled: existingMachineRow.canceled,
                }
              : null,
            hostTrial,
          ],
        });

        const devCheck = checkAndRecordDeviceTrial({
          deviceId: clientDeviceId,
          uid: effectiveUser.firebase_uid || effectiveUser.uid,
          email: effectiveUser.email,
          trialStartedAtIso: reconciled.trialStartedAtIso,
          trialEndsAtIso: reconciled.trialEndsAtIso,
          canceled: reconciled.canceled,
        });

        let nextPlan = effectiveUser.plan;
        if (nextPlan !== 'pro' && !leaseVip?.isVip && devCheck.blocked) {
          deviceTrialBlocked = true;
          trialBlockedReason = devCheck.reason || DEVICE_TRIAL_BLOCKED_MSG;
          nextPlan = 'expired';
        } else if (nextPlan !== 'pro' && nextPlan !== 'canceled') {
          if (reconciled.canceled || fsBilling?.plan === 'canceled') nextPlan = 'canceled';
          else if (reconciled.expired || fsBilling?.plan === 'expired') nextPlan = 'expired';
          else nextPlan = 'trial';
        }

        if (
          effectiveUser.id &&
          (nextPlan !== effectiveUser.plan ||
            effectiveUser.trial_started_at !== reconciled.trialStartedAtIso ||
            effectiveUser.trial_ends_at !== reconciled.trialEndsAtIso)
        ) {
          db.prepare('UPDATE users SET plan = ?, trial_started_at = ?, trial_ends_at = ? WHERE id = ?').run(
            nextPlan,
            reconciled.trialStartedAtIso,
            reconciled.trialEndsAtIso,
            effectiveUser.id
          );
        }

        recordHostTrialWindow({
          uid: effectiveUser.firebase_uid || effectiveUser.uid,
          email: effectiveUser.email,
          machineId: cfg.present ? sec.machineId : undefined,
          startedAtMs: reconciled.trialStartedAtMs,
          endsAtMs: reconciled.trialEndsAtMs,
          canceled: nextPlan === 'canceled',
          trialDurationMs: TRIAL_DURATION_MS,
        });

        effectiveUser = {
          ...effectiveUser,
          plan: nextPlan,
          trial_started_at: reconciled.trialStartedAtIso,
          trial_ends_at: reconciled.trialEndsAtIso,
        };
      }
    }

    const ent = computeEntitlement(effectiveUser, effectiveUser.plan === 'pro' ? null : devTrial, leaseVip);
    if (ent.is_vip || ent.status === 'pro') {
      deviceTrialBlocked = false;
      trialBlockedReason = '';
    }
    const activePaid =
      effectiveUser.plan === 'pro' && effectiveUser.id
        ? (db.prepare("SELECT plan FROM orders WHERE user_id = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1").get(effectiveUser.id) as
            | { plan: string }
            | undefined)
        : undefined;
    const activePlanId = ent.is_vip
      ? ent.access_level === 'full_academy'
        ? 'vip_full_academy'
        : 'vip_pro'
      : effectiveUser.plan === 'pro'
        ? activePaid?.plan || 'pro_monthly'
        : ent.status === 'trial'
          ? 'trial_7d'
          : 'locked';

    const reqState = ent.is_vip
      ? { status: 'approved' as const, requestedTier: ent.access_level || 'full_academy', stateLabel: 'Lifetime VIP active' }
      : await getFirestoreVipRequestState(verifiedFbToken, {
          email: effectiveUser.email,
          uid: effectiveUser.firebase_uid || effectiveUser.uid,
          emailVerified: verifiedFbEmailVerified,
        });

    const isOwner = await isServerOwnerAdmin(
      { email: effectiveUser.email, uid: effectiveUser.firebase_uid || effectiveUser.uid, emailVerified: verifiedFbEmailVerified },
      verifiedFbToken || req
    );

    const entWhopMembershipId = sanitizeWhopMembershipId(effectiveUser.whop_membership_id);
    const resolvedUid = String(effectiveUser.firebase_uid || effectiveUser.uid || '').trim();
    res.json({
      ok: true,
      authenticated: true,
      requiresAuth: false,
      provider: activeProvider,
      processorName: 'Whop',
      checkoutUrl: WHOP_CHECKOUT_URL,
      whopMembershipId: entWhopMembershipId,
      whopStatus: fsBillingCached?.whopStatus || null,
      whopPlanId: fsBillingCached?.whopPlanId || null,
      whopRenewsAt: fsBillingCached?.whopRenewsAt || null,
      deviceId: clientDeviceId || null,
      deviceTrialBlocked,
      trialBlockedReason,
      freeTierAvailable: false,
      mode: paymentConfigured ? 'live' : 'whop_checkout',
      activePlanId,
      vip_request_status: reqState.status,
      vip_request_tier: reqState.requestedTier,
      vip_request_label: reqState.stateLabel,
      user: {
        id: effectiveUser.id,
        uid: resolvedUid,
        firebase_uid: resolvedUid,
        email: effectiveUser.email,
        name: effectiveUser.name,
        plan: ent.is_vip ? 'lifetime_vip' : effectiveUser.plan,
        whopMembershipId: entWhopMembershipId,
        isOwnerAdmin: isOwner,
      },
      ...ent,
    });
  };

  app.get('/api/billing/entitlement', handleEntitlementCheck);
  app.get('/api/entitlement', handleEntitlementCheck);
  app.get('/auth/status', handleEntitlementCheck);

  const resolveCallerIdentity = async (
    req: Request
  ): Promise<{ id: number | null; email: string; uid: string; idToken: string; emailVerified: boolean } | null> => {
    const candidateJwt = extractFirebaseTokenHeader(req);
    let verifiedTok: Awaited<ReturnType<typeof verifyFirebaseIdToken>> | null = null;
    if (candidateJwt) {
      const tokRes = await verifyFirebaseIdToken(candidateJwt);
      if (tokRes.ok && tokRes.uid) {
        verifiedTok = tokRes;
      }
    }
    const { user } = readAuthAndTrial(req);
    if (user && user.email) {
      const cleanEmail = String(user.email).trim().toLowerCase();
      const cleanUid = String(user.firebase_uid || user.uid || '').trim();
      const tokMatches =
        verifiedTok &&
        ((cleanUid && verifiedTok.uid === cleanUid) ||
          (cleanEmail && verifiedTok.email && verifiedTok.email.toLowerCase() === cleanEmail));
      return {
        id: user.id || null,
        email: cleanEmail,
        uid: tokMatches && verifiedTok?.uid ? verifiedTok.uid : cleanUid,
        idToken: tokMatches ? candidateJwt : '',
        emailVerified: Boolean(tokMatches && verifiedTok?.emailVerified),
      };
    }
    if (verifiedTok && verifiedTok.uid && verifiedTok.email) {
      return {
        id: null,
        email: String(verifiedTok.email).trim().toLowerCase(),
        uid: String(verifiedTok.uid).trim(),
        idToken: candidateJwt,
        emailVerified: Boolean(verifiedTok.emailVerified),
      };
    }
    return null;
  };

  app.get('/api/vip/request/status', async (req: Request, res: Response) => {
    const identity = await resolveCallerIdentity(req);
    if (!identity) {
      res.json({
        ok: true,
        authenticated: false,
        status: 'none',
        requested_tier: null,
        stateLabel: '',
        createdAt: null,
      });
      return;
    }
    const reqState = await getFirestoreVipRequestState(identity.idToken, {
      email: identity.email,
      uid: identity.uid,
      emailVerified: identity.emailVerified,
    });
    res.json({
      ok: true,
      authenticated: true,
      status: reqState.status,
      requested_tier: reqState.requestedTier,
      stateLabel: reqState.stateLabel,
      createdAt: reqState.createdAt,
    });
  });

  app.post('/api/vip/request', (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}) as Record<string, any>;
    if (Object.prototype.hasOwnProperty.call(j, 'password')) {
      res.status(400).json({
        error: 'Passwords must never be submitted in a lifetime access request.',
        code: 'PASSWORD_NOT_ALLOWED',
      });
      return;
    }
    res.status(410).json({
      error: 'Lifetime VIP Access requests are stored and reviewed directly in Firebase Firestore (vip_requests collection). Sign in with Firebase and submit via the modal.',
      code: 'USE_FIREBASE_FIRESTORE',
    });
  });

  app.post('/api/verify-whop', async (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const membershipId = sanitizeWhopMembershipId(j.membershipId);
    if (!membershipId) {
      res.status(400).json({
        valid: false,
        status: 'invalid',
        error: 'membershipId must start with "mem_".',
      });
      return;
    }

    const whopCfg = getWhopConfig();
    if (!whopCfg.configured) {
      res.status(503).json({
        valid: false,
        status: 'unconfigured',
        error: 'WHOP_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const wResp = await fetch(`https://api.whop.com/api/v1/memberships/${encodeURIComponent(membershipId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${whopCfg.apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (wResp.status === 404) {
        res.status(200).json({ valid: false, status: 'invalid' });
        return;
      }

      const membership = (await wResp.json().catch(() => ({}))) as Record<string, any>;
      if (!wResp.ok) {
        res.status(200).json({
          valid: false,
          status: String(membership?.status || 'invalid').toLowerCase() || 'invalid',
        });
        return;
      }

      const status = String(membership?.status || '').toLowerCase();
      const isValid = status === 'active' || status === 'trialing' || status === 'completed';
      if (!isValid) {
        res.status(200).json({ valid: false, status: status || 'invalid' });
        return;
      }

      const whopPlanId = (membership.plan_id ?? null) as string | null;
      const renewsAt = (membership.current_period_end ?? null) as string | number | null;
      const resolvedPlanId =
        String(whopPlanId || '').toLowerCase().includes('year') || String(whopPlanId || '').toLowerCase().includes('annual')
          ? 'pro_annual'
          : 'pro_monthly';
      const amountCents = BILLING_PLANS[resolvedPlanId]?.amountCents || 1000;

      // Persist Pro unlock for active signed-in session or Firebase JWT user
      const { tid, user: sessUser } = readAuthAndTrial(req);
      let targetUser: Record<string, any> | null = sessUser;
      if (!targetUser) {
        const candidateJwt = extractFirebaseTokenHeader(req);
        if (candidateJwt) {
          const tokRes = await verifyFirebaseIdToken(candidateJwt);
          if (tokRes.ok && tokRes.uid && tokRes.email) {
            const matched = db
              .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE firebase_uid = ? OR email = ?')
              .get(tokRes.uid, tokRes.email) as Record<string, any> | undefined;
            if (matched) {
              targetUser = matched;
            } else {
              const placeholder = crypto.randomBytes(24).toString('hex');
              const hostTrial = readHostTrialRecord({ uid: tokRes.uid, email: tokRes.email });
              const reconciled = reconcileOneTimeTrialWindow({
                nowMs: Date.now(),
                trialDurationMs: TRIAL_DURATION_MS,
                sources: [hostTrial],
              });
              const ins = db
                .prepare('INSERT INTO users(email, name, password_hash, password_salt, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at) VALUES(?,?,?,?,?,?,?,?,?)')
                .run(tokRes.email, tokRes.name || tokRes.email.split('@')[0], placeholder, placeholder.slice(0, 32), 'pro', tokRes.uid, membershipId, reconciled.trialStartedAtIso, reconciled.trialEndsAtIso);
              targetUser = db
                .prepare('SELECT id, email, name, plan, firebase_uid, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
                .get(Number(ins.lastInsertRowid)) as Record<string, any>;
            }
          }
        }
      }

      let orderId = '';
      let verificationMac = '';
      if (targetUser?.id) {
        db.prepare("UPDATE users SET plan = 'pro', whop_membership_id = ? WHERE id = ?").run(membershipId, targetUser.id);
        recordUserPlanSeal(targetUser.id, 'pro');
        db.prepare('UPDATE app_trials SET canceled = 0 WHERE converted_user_id = ?').run(targetUser.id);
        if (tid) db.prepare('UPDATE app_trials SET canceled = 0, converted_user_id = ? WHERE trial_id = ?').run(targetUser.id, tid);

        const existingOrd = db
          .prepare("SELECT id, plan FROM orders WHERE user_id = ? AND external_id = ? AND provider = 'whop' ORDER BY created_at DESC LIMIT 1")
          .get(targetUser.id, membershipId) as { id: string; plan: string } | undefined;

        if (existingOrd) {
          orderId = existingOrd.id;
          db.prepare("UPDATE orders SET status = 'paid', paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP), mode = 'live' WHERE id = ?").run(orderId);
        } else {
          orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;
          db.prepare(
            "INSERT INTO orders(id, user_id, plan, amount_cents, currency, status, provider, mode, checkout_url, external_id, paid_at) VALUES(?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)"
          ).run(orderId, targetUser.id, resolvedPlanId, amountCents, 'USD', 'paid', 'whop', 'live', WHOP_CHECKOUT_URL, membershipId);
        }
        verificationMac = signOrderVerificationMac(orderId, targetUser.id, resolvedPlanId);
        recordServerEvent(
          'subscription_activated',
          targetUser.id,
          { orderId, plan: resolvedPlanId, amountCents, provider: 'whop', mode: 'live', membershipId },
          '/api/verify-whop'
        );
      }

      res.status(200).json({
        valid: true,
        status,
        planId: whopPlanId,
        renewsAt,
        ...(orderId ? { orderId, verificationMac } : {}),
      });
    } catch (err: any) {
      res.status(502).json({
        valid: false,
        status: 'error',
        error: err?.message || 'Whop verification request failed.',
      });
    }
  });

  app.post('/api/billing/checkout', async (req: Request, res: Response) => {
    const { user } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in or create an account before subscribing.' });
      return;
    }
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const planId = String(j.plan || 'pro_monthly');
    const plan = BILLING_PLANS[planId];
    if (!plan) {
      res.status(400).json({
        error: 'Select pro_monthly ($10/month) or pro_annual ($100/year).',
      });
      return;
    }

    const whopCfg = getWhopConfig();
    const orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;
    const checkoutUrl = WHOP_CHECKOUT_URL;
    const mode = whopCfg.configured ? 'live' : 'whop_checkout';

    db.prepare(
      'INSERT INTO orders(id, user_id, plan, amount_cents, currency, status, provider, mode, checkout_url, external_id) VALUES(?,?,?,?,?,?,?,?,?,?)'
    ).run(orderId, user.id, plan.id, plan.amountCents, 'USD', 'pending', 'whop', mode, checkoutUrl, '');

    recordServerEvent('subscription_checkout_started', user.id, { orderId, plan: plan.id, provider: 'whop', mode, amountCents: plan.amountCents }, '/api/billing/checkout');
    res.status(201).json({
      ok: true,
      orderId,
      plan: plan.id,
      planDetails: plan,
      amountCents: plan.amountCents,
      currency: plan.currency,
      provider: 'whop',
      processorName: 'Whop',
      whopMembershipId: sanitizeWhopMembershipId(user.whop_membership_id),
      localizedPricingNote: 'Monthly Plan ($10/month) and Annual Plan ($100/year — Save $20/yr) via Whop.',
      mode,
      externalId: '',
      status: 'pending',
      checkoutUrl,
    });
  });

  app.post('/api/billing/confirm', (req: Request, res: Response) => {
    const { tid, user } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const cfg = loadServerConfig();
    if (!canUseSandboxConfirm(cfg, isPaymentConfigured())) {
      res.status(403).json({
        error: 'Local sandbox confirmation is disabled. Complete checkout on Whop and activate with your Membership ID (mem_...).',
        code: 'SANDBOX_CONFIRM_BLOCKED',
      });
      return;
    }

    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const orderId = String(j.orderId || '').trim();
    if (!orderId) {
      res.status(400).json({ error: 'orderId required.' });
      return;
    }

    const ordRow = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, user.id) as Record<string, any> | undefined;
    if (!ordRow) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (ordRow.mode === 'live') {
      res.status(400).json({ error: 'Live orders must be verified using your Whop Membership ID (mem_...) or webhook.' });
      return;
    }

    let activated = false;
    if (ordRow.status !== 'paid') {
      db.prepare("UPDATE orders SET status = 'paid', paid_at = CURRENT_TIMESTAMP WHERE id = ?").run(orderId);
      db.prepare("UPDATE users SET plan = 'pro' WHERE id = ?").run(user.id);
      recordUserPlanSeal(user.id, 'pro');
      db.prepare('UPDATE app_trials SET canceled = 0 WHERE converted_user_id = ?').run(user.id);
      if (tid) db.prepare('UPDATE app_trials SET canceled = 0, converted_user_id = ? WHERE trial_id = ?').run(user.id, tid);
      activated = true;
    }

    const updated = db
      .prepare('SELECT id, email, name, plan, whop_membership_id, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
      .get(user.id) as Record<string, any>;
    if (activated) {
      recordServerEvent(
        'subscription_activated',
        user.id,
        { orderId, plan: ordRow.plan, amountCents: ordRow.amount_cents, mode: ordRow.mode, provider: 'whop', source: 'sandbox_confirm' },
        '/api/billing/confirm'
      );
    }
    const ent = computeEntitlement(updated, null);
    res.json({
      ok: true,
      orderId,
      planId: ordRow.plan,
      provider: 'whop',
      mode: ordRow.mode,
      status: 'paid',
      verificationMac: signOrderVerificationMac(orderId, user.id, ordRow.plan),
      user: updated,
      entitlement: ent,
    });
  });

  app.post('/api/billing/verify-checkout', async (req: Request, res: Response) => {
    const { tid, user } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const orderId = String(j.orderId || '').trim();
    const membershipId = sanitizeWhopMembershipId(j.membershipId || j.sessionId || j.transactionId || user.whop_membership_id);
    const ordRow = orderId
      ? (db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, user.id) as Record<string, any> | undefined)
      : (db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(user.id) as Record<string, any> | undefined);

    if (ordRow && ordRow.status === 'paid') {
      res.json({
        ok: true,
        paid: true,
        orderId: ordRow.id,
        planId: ordRow.plan,
        provider: 'whop',
        mode: ordRow.mode,
        externalId: ordRow.external_id || membershipId || '',
        whopMembershipId: sanitizeWhopMembershipId(ordRow.external_id || user.whop_membership_id),
        verificationMac: signOrderVerificationMac(ordRow.id, user.id, ordRow.plan),
      });
      return;
    }

    const whopCfg = getWhopConfig();
    if (!whopCfg.configured || !membershipId) {
      res.json({
        ok: true,
        paid: false,
        orderId: ordRow?.id || '',
        status: ordRow?.status || 'pending',
      });
      return;
    }

    try {
      const wResp = await fetch(`https://api.whop.com/api/v1/memberships/${encodeURIComponent(membershipId)}`, {
        headers: { Authorization: `Bearer ${whopCfg.apiKey}`, Accept: 'application/json' },
      });
      const wj = (await wResp.json().catch(() => ({}))) as Record<string, any>;
      const wStatus = String(wj?.status || '').toLowerCase();
      const isPaid = wResp.ok && (wStatus === 'active' || wStatus === 'trialing' || wStatus === 'completed');
      if (!isPaid) {
        res.json({ ok: true, paid: false, orderId: ordRow?.id || '', status: wStatus || 'pending' });
        return;
      }
      const targetOrderId = ordRow?.id || `ord_${crypto.randomBytes(6).toString('hex')}`;
      const targetPlan = ordRow?.plan || 'pro_monthly';
      if (ordRow) {
        db.prepare("UPDATE orders SET status = 'paid', paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP), external_id = ?, mode = 'live' WHERE id = ?").run(
          membershipId,
          targetOrderId
        );
      } else {
        db.prepare(
          "INSERT INTO orders(id, user_id, plan, amount_cents, currency, status, provider, mode, checkout_url, external_id, paid_at) VALUES(?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)"
        ).run(targetOrderId, user.id, targetPlan, BILLING_PLANS[targetPlan]?.amountCents || 1000, 'USD', 'paid', 'whop', 'live', WHOP_CHECKOUT_URL, membershipId);
      }
      db.prepare("UPDATE users SET plan = 'pro', whop_membership_id = ? WHERE id = ?").run(membershipId, user.id);
      recordUserPlanSeal(user.id, 'pro');
      db.prepare('UPDATE app_trials SET canceled = 0 WHERE converted_user_id = ?').run(user.id);
      if (tid) db.prepare('UPDATE app_trials SET canceled = 0, converted_user_id = ? WHERE trial_id = ?').run(user.id, tid);
      recordServerEvent(
        'subscription_activated',
        user.id,
        { orderId: targetOrderId, plan: targetPlan, amountCents: ordRow?.amount_cents || 1000, provider: 'whop', mode: 'live', source: 'whop_verify_checkout' },
        '/api/billing/verify-checkout'
      );
      res.json({
        ok: true,
        paid: true,
        orderId: targetOrderId,
        planId: targetPlan,
        provider: 'whop',
        mode: 'live',
        externalId: membershipId,
        whopMembershipId: membershipId,
        verificationMac: signOrderVerificationMac(targetOrderId, user.id, targetPlan),
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Whop checkout verification failed.' });
    }
  });

  app.post('/api/billing/webhook', async (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const rawBody = (req as any).rawBody || JSON.stringify(j);
    const canonical = JSON.stringify(j);
    const whopSig = req.header('X-Whop-Signature') || req.header('Whop-Signature');
    const sig = req.header('X-Webhook-Signature');

    const validWhop = verifyWhopSignature(rawBody, whopSig);
    const validGeneric = verifyWebhookSignature(rawBody, sig) || verifyWebhookSignature(canonical, sig);
    if (!validWhop && !validGeneric) {
      res.status(400).json({ error: 'Invalid or missing Whop webhook signature.' });
      return;
    }

    const eventId = String(j.id || j.event_id || '').trim();
    const eventType = String(j.action || j.event_type || j.type || '').trim();
    if (!eventId || !eventType) {
      res.status(400).json({ error: 'Webhook payload requires event id and event type.' });
      return;
    }

    if (db.prepare('SELECT event_id FROM payment_webhook_events WHERE event_id = ?').get(eventId)) {
      res.json({ ok: true, idempotent: true, eventId });
      return;
    }

    const data = j.data || {};
    const membershipId = sanitizeWhopMembershipId(data.id || data.membership_id || j.membership_id);
    const subStatus = String(data.status || '').toLowerCase();
    const buyerEmail = String(data.email || data.user?.email || '').trim().toLowerCase();
    const meta = data.metadata || {};
    const orderId = String(meta.order_id || data.orderId || '').trim();
    const customUid = /^\d+$/.test(String(meta.user_id || '')) ? Number(meta.user_id) : null;

    const isActivation =
      ['membership.went_valid', 'membership.created', 'membership.activated', 'payment.succeeded'].includes(eventType) ||
      ['active', 'trialing', 'completed'].includes(subStatus);
    const isCancellation =
      ['membership.went_invalid', 'membership.canceled', 'membership.expired', 'payment.failed'].includes(eventType) ||
      ['canceled', 'expired', 'past_due', 'invalid'].includes(subStatus);

    let ordRow = orderId ? (db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, any> | undefined) : undefined;
    if (!ordRow && membershipId) {
      ordRow = db.prepare('SELECT * FROM orders WHERE external_id = ? ORDER BY created_at DESC LIMIT 1').get(membershipId) as Record<string, any> | undefined;
    }
    let targetUid = ordRow?.user_id || customUid;
    if (!targetUid && buyerEmail) {
      const urow = db.prepare('SELECT id FROM users WHERE email = ?').get(buyerEmail) as { id: number } | undefined;
      if (urow) targetUid = urow.id;
    }

    db.prepare('INSERT INTO payment_webhook_events(event_id, event_type, order_id, payload_json) VALUES(?,?,?,?)').run(
      eventId,
      eventType,
      ordRow?.id || orderId || null,
      rawBody || canonical
    );

    if (isActivation && targetUid) {
      if (ordRow) {
        db.prepare(
          "UPDATE orders SET status='paid', paid_at=COALESCE(paid_at, CURRENT_TIMESTAMP), external_id=CASE WHEN ? != '' THEN ? ELSE external_id END WHERE id=?"
        ).run(membershipId, membershipId, ordRow.id);
      }
      db.prepare("UPDATE users SET plan='pro', whop_membership_id=CASE WHEN ? != '' THEN ? ELSE whop_membership_id END WHERE id=?").run(
        membershipId,
        membershipId,
        targetUid
      );
      recordUserPlanSeal(targetUid, 'pro');
      db.prepare('UPDATE app_trials SET canceled=0 WHERE converted_user_id=?').run(targetUid);
      recordServerEvent(
        'subscription_activated',
        targetUid,
        {
          orderId: ordRow?.id || orderId,
          plan: ordRow?.plan || meta.plan_id || 'pro_monthly',
          amountCents: ordRow?.amount_cents || 0,
          provider: 'whop',
          mode: 'live',
          source: 'whop_webhook',
          eventId,
          eventType,
        },
        '/api/billing/webhook'
      );
    } else if (isCancellation && targetUid) {
      if (ordRow) db.prepare("UPDATE orders SET status='canceled' WHERE id=?").run(ordRow.id);
      else db.prepare("UPDATE orders SET status='canceled' WHERE user_id=? AND status='paid'").run(targetUid);
      db.prepare("UPDATE users SET plan='canceled' WHERE id=?").run(targetUid);
      db.prepare('UPDATE app_trials SET canceled=1 WHERE converted_user_id=?').run(targetUid);
      recordServerEvent(
        'subscription_canceled',
        targetUid,
        {
          orderId: ordRow?.id || orderId,
          plan: ordRow?.plan || '',
          provider: 'whop',
          source: 'whop_webhook',
          eventId,
          eventType,
        },
        '/api/billing/webhook'
      );
    }

    res.json({ ok: true, idempotent: false, provider: 'whop', eventId, eventType });
  });

  app.get('/api/billing/status', async (req: Request, res: Response) => {
    const { user, devTrial } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const sec = runDefenderSecurityCheck(user);
    const { vip, idToken } = await resolveVerifiedVipFromReq(req, user, sec.machineId, sec.serverConfig);
    const fsBilling = idToken ? await fetchFirestoreBillingState(idToken, user.firebase_uid || user.uid) : null;
    const orders = db
      .prepare('SELECT id, plan, amount_cents, currency, status, provider, mode, external_id, created_at, paid_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(user.id) as Record<string, any>[];
    const activeOrder = orders.find((o) => o.status === 'paid');
    const ent = computeEntitlement(user, user.plan === 'pro' ? null : devTrial, vip);
    const activePlanId = ent.is_vip
      ? ent.access_level === 'full_academy'
        ? 'vip_full_academy'
        : 'vip_pro'
      : user.plan === 'pro'
        ? activeOrder?.plan || (fsBilling?.whopPlanId?.toLowerCase().includes('year') || fsBilling?.whopPlanId?.toLowerCase().includes('annual') ? 'pro_annual' : 'pro_monthly')
        : ent.status === 'trial'
          ? 'trial_7d'
          : 'locked';
    const activePlanName = ent.is_vip
      ? ent.access_level === 'full_academy'
        ? 'Lifetime VIP Access (Full Academy & Pro)'
        : 'Lifetime VIP Access (Pro Studio)'
      : user.plan === 'pro'
        ? BILLING_PLANS[activePlanId]?.name || 'Photorium Pro'
        : ent.status === 'trial'
          ? `7-Day Free Trial (${ent.trialDaysRemaining}d left)`
          : 'Subscription Required';
    res.json({
      ok: true,
      provider: 'whop',
      processorName: 'Whop',
      checkoutUrl: WHOP_CHECKOUT_URL,
      whopMembershipId: sanitizeWhopMembershipId(user.whop_membership_id),
      whopStatus: fsBilling?.whopStatus || null,
      whopPlanId: fsBilling?.whopPlanId || null,
      whopRenewsAt: fsBilling?.whopRenewsAt || null,
      is_vip: Boolean(ent.is_vip),
      access_level: ent.access_level || null,
      plan: ent.is_vip ? 'lifetime_vip' : user.plan,
      activePlanId,
      activePlanName,
      entitled: ent.entitled,
      freeTierAvailable: false,
      entitlement: ent,
      mode: isPaymentConfigured() ? 'live' : 'whop_checkout',
      orders: orders.map((o) => ({ ...o, planName: BILLING_PLANS[o.plan]?.name || o.plan })),
    });
  });

  app.post('/api/billing/cancel', async (req: Request, res: Response) => {
    const { tid, user } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const sec = runDefenderSecurityCheck(user);
    const { vip } = await resolveVerifiedVipFromReq(req, user, sec.machineId, sec.serverConfig);
    if (vip.isVip) {
      res.status(400).json({
        error: 'Lifetime VIP Access is managed in Firebase and cannot be canceled via billing.',
        code: 'VIP_CANNOT_CANCEL',
        entitlement: computeEntitlement(user, null, vip),
      });
      return;
    }
    db.prepare("UPDATE users SET plan = 'canceled' WHERE id = ?").run(user.id);
    db.prepare("UPDATE orders SET status = 'canceled' WHERE user_id = ? AND status IN ('paid','pending')").run(user.id);
    db.prepare('UPDATE app_trials SET canceled = 1 WHERE converted_user_id = ?').run(user.id);
    if (tid) db.prepare('UPDATE app_trials SET canceled = 1 WHERE trial_id = ?').run(tid);
    const updated = db
      .prepare('SELECT id, email, name, plan, trial_started_at, trial_ends_at, created_at FROM users WHERE id = ?')
      .get(user.id) as Record<string, any>;
    recordServerEvent('subscription_canceled', user.id, { source: 'user_cancel' }, '/api/billing/cancel');
    const ent = computeEntitlement(updated, { canceled: 1 });
    res.json({ ok: true, plan: 'canceled', entitled: false, entitlement: ent });
  });

  app.get('/api/academy/certificate-eligibility', async (req: Request, res: Response) => {
    const { user, devTrial } = readAuthAndTrial(req);
    if (!user) {
      res.status(200).json({
        ok: true,
        certificateUnlocked: false,
        requiresAuth: true,
        requiresSubscription: true,
        reason: 'AUTH_REQUIRED',
        message: 'Sign in required before checking certificate eligibility.',
      });
      return;
    }
    const sec = runDefenderSecurityCheck(user);
    const { vip } = await resolveVerifiedVipFromReq(req, user, sec.machineId, sec.serverConfig);
    const ent = computeEntitlement(user, user.plan === 'pro' ? null : devTrial, vip);
    const hasPaidSub = user.plan === 'pro';
    const unlocked = ent.is_vip
      ? ent.access_level === 'full_academy' || hasPaidSub
      : ent.status === 'pro';
    res.json({
      ok: true,
      certificateUnlocked: unlocked,
      entitlementStatus: ent.status,
      entitlement: ent,
      trialDaysRemaining: ent.trialDaysRemaining || 0,
      requiresSubscription: !unlocked,
      reason: ent.is_vip && ent.access_level === 'full_academy'
        ? 'LIFETIME_VIP_FULL_ACADEMY'
        : unlocked
          ? 'ACTIVE_PAID_SUBSCRIPTION'
          : ent.is_vip
            ? 'VIP_PRO_SCOPE_ONLY'
            : 'SUBSCRIPTION_REQUIRED_FOR_CERTIFICATE',
      message: unlocked
        ? 'Photorium Pro membership active.'
        : 'Subscribe to Photorium Pro ($10/mo or $100/yr) to continue.',
    });
  });

  app.post('/api/academy/certificate-issue', async (req: Request, res: Response) => {
    const { user, devTrial } = readAuthAndTrial(req);
    if (!user) {
      res.status(401).json({ error: 'Sign in required.', code: 'AUTH_REQUIRED' });
      return;
    }
    const sec = runDefenderSecurityCheck(user);
    const { vip } = await resolveVerifiedVipFromReq(req, user, sec.machineId, sec.serverConfig);
    const ent = computeEntitlement(user, user.plan === 'pro' ? null : devTrial, vip);
    const hasPaidSub = user.plan === 'pro';
    const unlocked = ent.is_vip
      ? ent.access_level === 'full_academy' || hasPaidSub
      : ent.status === 'pro';
    if (!unlocked) {
      res.status(402).json({
        error: ent.is_vip
          ? 'Your Lifetime VIP tier is scoped to Pro Studio. Verified Certificate requires Full Academy VIP scope or a paid subscription.'
          : 'An active paid subscription is required before claiming your Verified Certificate. Subscribe to Pro Monthly ($10/mo) or Pro Annual ($100/yr) first.',
        code: 'SUBSCRIPTION_REQUIRED_FOR_CERTIFICATE',
        certificateUnlocked: false,
        entitlement: ent,
      });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const recipientName = String(body.recipientName || user.name || user.email || 'Photorium Graduate').trim().slice(0, 64);
    const passedLevels = Math.max(0, Number(body.passedLevels || 14));
    if (passedLevels < 14) {
      res.status(400).json({ error: 'Complete all 14 Academy levels before claiming your certificate.', code: 'COURSE_INCOMPLETE' });
      return;
    }
    const issuedAt = String(body.completedAt || new Date().toISOString());
    const sig = crypto
      .createHmac('sha256', getLicenseSecret())
      .update(`cert:${user.id}:${recipientName}:${issuedAt}`)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    const certificateId = `SG-CERT-2026-${sig}`;
    recordServerEvent('academy_certificate_issued', user.id, { certificateId, passedLevels }, '/api/academy/certificate-issue');
    res.json({
      ok: true,
      certificateUnlocked: true,
      certificateId,
      recipientName,
      issuedAt,
    });
  });

  app.post('/api/analytics/event', (req: Request, res: Response) => {
    const j = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    if (j.optOut) {
      res.json({ ok: true, skipped: true });
      return;
    }
    const evName = String(j.eventName || '').trim().toLowerCase();
    if (!/^[a-z0-9_.:-]{1,64}$/.test(evName)) {
      res.status(400).json({ error: 'Invalid eventName.' });
      return;
    }
    const sessId = String(j.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const reqPath = String(j.path || '/').slice(0, 120);
    const props = sanitizeProps(j.props);
    const { user } = readAuthAndTrial(req);
    const r = db
      .prepare('INSERT INTO analytics_events(event_name, session_id, user_id, props_json, path) VALUES(?,?,?,?,?)')
      .run(evName, sessId, user?.id || null, JSON.stringify(props), reqPath);
    res.status(202).json({ ok: true, id: Number(r.lastInsertRowid) });
  });

  app.get('/api/analytics/summary', async (req: Request, res: Response) => {
    const identity = await resolveCallerIdentity(req);
    if (!identity) {
      res.status(401).json({ error: 'Authentication required to inspect analytics summary.', code: 'AUTH_REQUIRED' });
      return;
    }
    const isOwner = await isServerOwnerAdmin(identity, identity.idToken);
    const uid = identity.id;
    if (!isOwner && !uid) {
      res.json({
        trackingActive: true,
        scope: 'user',
        totalEvents: 0,
        byEvent: {},
        subscriptionMetrics: {
          checkoutsStarted: 0,
          activations: 0,
          cancellations: 0,
          paidOrders: 0,
          trackedRevenueCents: 0,
        },
        recent: [],
      });
      return;
    }

    const total = isOwner
      ? (db.prepare('SELECT COUNT(*) AS n FROM analytics_events').get() as { n: number }).n
      : (db.prepare('SELECT COUNT(*) AS n FROM analytics_events WHERE user_id = ?').get(uid) as { n: number }).n;
    const byRows = (isOwner
      ? db.prepare('SELECT event_name, COUNT(*) AS cnt FROM analytics_events GROUP BY event_name ORDER BY cnt DESC LIMIT 25').all()
      : db.prepare('SELECT event_name, COUNT(*) AS cnt FROM analytics_events WHERE user_id = ? GROUP BY event_name ORDER BY cnt DESC LIMIT 25').all(uid)) as { event_name: string; cnt: number }[];
    const recent = (isOwner
      ? db.prepare('SELECT id, event_name, path, props_json, created_at FROM analytics_events ORDER BY id DESC LIMIT 15').all()
      : db.prepare('SELECT id, event_name, path, props_json, created_at FROM analytics_events WHERE user_id = ? ORDER BY id DESC LIMIT 15').all(uid)) as { id: number; event_name: string; path: string; props_json: string; created_at: string }[];
    const paidRow = (isOwner
      ? db.prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_cents),0) AS rev FROM orders WHERE status = 'paid'").get()
      : db.prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_cents),0) AS rev FROM orders WHERE status = 'paid' AND user_id = ?").get(uid)) as {
      cnt: number;
      rev: number;
    };
    const byEvent: Record<string, number> = {};
    for (const r of byRows) byEvent[r.event_name] = r.cnt;

    res.json({
      trackingActive: true,
      scope: isOwner ? 'global' : 'user',
      totalEvents: total,
      byEvent,
      subscriptionMetrics: {
        checkoutsStarted: byEvent.subscription_checkout_started || 0,
        activations: byEvent.subscription_activated || 0,
        cancellations: byEvent.subscription_canceled || 0,
        paidOrders: paidRow?.cnt || 0,
        trackedRevenueCents: paidRow?.rev || 0,
      },
      recent: recent.map((r) => ({ ...r, props: JSON.parse(r.props_json || '{}') })),
    });
  });

  app.get('/api/release/health', (_req: Request, res: Response) => {
    const zp = findDesktopZip();
    const totalEv = (db.prepare('SELECT COUNT(*) AS n FROM analytics_events').get() as { n: number }).n;
    const iconsReady = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].every((f) =>
      fs.existsSync(path.join(PUBLIC_DIR, 'store', 'icons', f))
    );
    const whopCfg = getWhopConfig();
    const activeProvider = getActivePaymentProvider();
    const paymentConfigured = whopCfg.configured;
    const cfg = loadServerConfig();
    const webhookConfigured = Boolean(whopCfg.webhookSecret || process.env.SPE_WEBHOOK_SECRET);
    const legalReady =
      fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'privacy-policy.html')) &&
      fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'terms-of-service.html'));
    const storeReady = iconsReady && fs.existsSync(path.join(PUBLIC_DIR, 'store', 'store-banner.png'));

    res.json({
      status: 'ok',
      version: getReleaseVersion(),
      runtime: 'node-express-sqlite',
      db: 'ok',
      firebase: { configured: true, projectId: 'key-reference-vl37k' },
      defender: {
        version: DEFENDER_VERSION,
        connectedLicenseRequired: cfg.connectedLicenseRequired,
        integrityManifestActive: cfg.requireIntegrityManifest || fs.existsSync(path.join(APP_ROOT, '.sg-integrity.json')),
        antiCrackEnabled: true,
        clockRollbackGuard: true,
        machineTrialBinding: true,
      },
      storeAssets: {
        manifest: '/manifest.webmanifest',
        listing: '/api/store/listing',
        iconsReady,
        bannerReady: fs.existsSync(path.join(PUBLIC_DIR, 'store', 'store-banner.png')),
      },
      legal: {
        privacyUrl: '/privacy',
        termsUrl: '/terms',
        privacyFinalized: fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'privacy-policy.html')),
        termsFinalized: fs.existsSync(path.join(PUBLIC_DIR, 'legal', 'terms-of-service.html')),
      },
      analytics: { enabled: true, totalEvents: totalEv },
      auth: { enabled: true },
      billing: {
        enabled: true,
        provider: activeProvider,
        processorName: 'Whop',
        checkoutUrl: WHOP_CHECKOUT_URL,
        settlementCurrency: 'USD',
        trialDays: TRIAL_DAYS,
        freeTierAvailable: false,
        requiresSubscriptionAfterTrial: true,
        mode: paymentConfigured ? 'live' : 'whop_checkout',
        webhookSecretConfigured: webhookConfigured,
        allowLocalSandboxConfirm: canUseSandboxConfirm(cfg, paymentConfigured),
      },
      desktopPackage: {
        available: true,
        defenderProtected: true,
        sizeBytes: zp ? fs.statSync(zp).size : 0,
      },
      publishReadiness: {
        legalAndStoreReady: legalReady && storeReady,
        defenderReady: true,
        geminiEnvConfigured: Boolean(String(process.env.GEMINI_API_KEY || '').trim()),
        liveWhopConfigured: whopCfg.configured,
        customLicenseSecretConfigured: Boolean(process.env.SHUTTERGLASS_LICENSE_SECRET || webhookConfigured),
      },
    });
  });

  function readReleasesManifest(): { currentVersion: string; releases: any[] } {
    const fallbackVer = getReleaseVersion();
    const candidates = [
      resolveRuntimeAsset('releases.json'),
      resolveRuntimeAsset('public', 'static', 'data', 'releases.json'),
      path.join(APP_ROOT, 'releases.json'),
      path.join(PUBLIC_DIR, 'static', 'data', 'releases.json'),
    ];
    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
          if (parsed && Array.isArray(parsed.releases)) {
            return {
              currentVersion: String(parsed.currentVersion || fallbackVer),
              releases: parsed.releases,
            };
          }
        } catch {
          // ignore parse errors
        }
      }
    }
    return {
      currentVersion: fallbackVer,
      releases: [
        {
          version: fallbackVer,
          date: new Date().toISOString().slice(0, 10),
          title: `Photorium v${fallbackVer}`,
          highlights: ['Latest studio improvements, precision tools, and stability updates.'],
          improvements: [],
          fixes: [],
        },
      ],
    };
  }

  function resolveVersionUserKey(req: Request): string | null {
    const { user } = readAuthAndTrial(req);
    if (user) {
      if (user.firebase_uid) return `uid:${String(user.firebase_uid).trim()}`;
      if (user.email) return `email:${String(user.email).trim().toLowerCase()}`;
      if (user.id) return `id:${String(user.id)}`;
    }
    return null;
  }

  app.get('/api/version', (_req: Request, res: Response) => {
    res.json({ version: getReleaseVersion(), timestamp: Date.now() });
  });

  app.get('/api/version/releases', (_req: Request, res: Response) => {
    const manifest = readReleasesManifest();
    res.json({
      currentVersion: manifest.currentVersion,
      releases: manifest.releases,
      timestamp: Date.now(),
    });
  });

  app.get('/api/version/seen', (req: Request, res: Response) => {
    const currentVersion = getReleaseVersion();
    const userKey = resolveVersionUserKey(req);
    if (!userKey) {
      res.json({
        authenticated: false,
        currentVersion,
        lastSeenVersion: '',
        onboardingCompleted: false,
        preferredMode: 'pro',
      });
      return;
    }
    const row = db
      .prepare('SELECT last_seen_version, onboarding_completed, preferred_mode, updated_at FROM user_seen_versions WHERE user_key = ?')
      .get(userKey) as
      | { last_seen_version: string; onboarding_completed: number; preferred_mode: string; updated_at: string }
      | undefined;
    res.json({
      authenticated: true,
      currentVersion,
      lastSeenVersion: row?.last_seen_version || '',
      onboardingCompleted: Boolean(row?.onboarding_completed),
      preferredMode: row?.preferred_mode === 'beginner' ? 'beginner' : 'pro',
      updatedAt: row?.updated_at || null,
    });
  });

  app.post('/api/version/seen', (req: Request, res: Response) => {
    const currentVersion = getReleaseVersion();
    const userKey = resolveVersionUserKey(req);
    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    const nextVersion = String(body.version || currentVersion).trim().slice(0, 32);
    const onboardingCompleted = body.onboardingCompleted === true || body.onboardingCompleted === 1 ? 1 : 0;
    const preferredMode = body.preferredMode === 'beginner' ? 'beginner' : 'pro';

    if (!userKey) {
      res.json({
        ok: true,
        persistedServer: false,
        currentVersion,
        lastSeenVersion: nextVersion,
        onboardingCompleted: Boolean(onboardingCompleted),
      });
      return;
    }

    const existing = db
      .prepare('SELECT last_seen_version, onboarding_completed, preferred_mode FROM user_seen_versions WHERE user_key = ?')
      .get(userKey) as
      | { last_seen_version: string; onboarding_completed: number; preferred_mode: string }
      | undefined;

    const mergedOnboarding = existing?.onboarding_completed ? 1 : onboardingCompleted;
    const mergedMode = body.preferredMode ? preferredMode : (existing?.preferred_mode === 'beginner' ? 'beginner' : 'pro');

    db.prepare(
      `INSERT INTO user_seen_versions(user_key, last_seen_version, onboarding_completed, preferred_mode, updated_at)
       VALUES(?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_key) DO UPDATE SET
         last_seen_version = CASE WHEN excluded.last_seen_version <> '' THEN excluded.last_seen_version ELSE user_seen_versions.last_seen_version END,
         onboarding_completed = MAX(user_seen_versions.onboarding_completed, excluded.onboarding_completed),
         preferred_mode = excluded.preferred_mode,
         updated_at = CURRENT_TIMESTAMP`
    ).run(userKey, nextVersion, mergedOnboarding, mergedMode);

    res.json({
      ok: true,
      persistedServer: true,
      currentVersion,
      lastSeenVersion: nextVersion || existing?.last_seen_version || '',
      onboardingCompleted: Boolean(mergedOnboarding),
      preferredMode: mergedMode,
    });
  });

  app.get('/api/version/metadata', (_req: Request, res: Response) => {
    const manifest = readReleasesManifest();
    res.json({
      name: 'Photorium',
      version: manifest.currentVersion,
      latestRelease: manifest.releases[0] || null,
      timestamp: Date.now(),
      manifestUrl: '/manifest.webmanifest',
    });
  });

  function compareSemverStr(a: string, b: string): number {
    const pa = String(a || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
      const av = pa[i] || 0;
      const bv = pb[i] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  function isSafeDeltaRelPath(rawRel: string): boolean {
    const norm = String(rawRel || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!norm || norm.includes('..') || norm.includes('\0') || path.isAbsolute(norm)) return false;
    const lower = norm.toLowerCase();
    if (
      lower.startsWith('library/') ||
      lower === 'library' ||
      lower.includes('.photorium-trial-ledger') ||
      lower.startsWith('.env') ||
      lower.endsWith('.db') ||
      lower.endsWith('.db-wal') ||
      lower.endsWith('.db-shm') ||
      lower.endsWith('.sqlite') ||
      lower.includes('/node_modules/')
    ) {
      return false;
    }
    return (
      norm.startsWith('dist/') ||
      norm === 'dist-server/server.cjs' ||
      norm.startsWith('public/static/') ||
      norm.startsWith('public/assets/') ||
      norm.startsWith('public/legal/') ||
      norm.startsWith('public/store/') ||
      norm.startsWith('electron/') ||
      norm === 'VERSION' ||
      norm === 'package.json' ||
      norm === 'releases.json' ||
      norm === 'firebase-applet-config.json' ||
      norm === 'firestore.rules' ||
      norm === 'public/index.html' ||
      norm === 'public/landing.html' ||
      norm === 'public/client-share.html' ||
      norm === 'public/pricing.html' ||
      norm === 'public/manifest.webmanifest' ||
      norm === 'public/sw.js' ||
      norm === 'public/logo.svg' ||
      norm === 'public/icon-192.png' ||
      norm === 'public/icon-512.png' ||
      norm === 'public/icon-maskable-512.png' ||
      norm === 'public/apple-touch-icon.png'
    );
  }

  interface DeltaManifestEntry {
    sha256: string;
    size: number;
    nativeCritical?: boolean;
  }

  interface DeltaManifestDoc {
    version: string;
    generatedAt?: string;
    fileCount?: number;
    totalBytes?: number;
    files: Record<string, DeltaManifestEntry>;
  }

  function readLocalDeltaManifest(): DeltaManifestDoc {
    const curVer = getReleaseVersion();
    const candidates = [
      resolveRuntimeAsset('public', 'static', 'data', 'delta-manifest.json'),
      resolveRuntimeAsset('dist', 'static', 'data', 'delta-manifest.json'),
      path.join(APP_ROOT, 'dist-native', 'delta-manifest.json'),
      path.join(PUBLIC_DIR, 'static', 'data', 'delta-manifest.json'),
    ];
    let base: DeltaManifestDoc = { version: curVer, fileCount: 0, totalBytes: 0, files: {} };
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
          if (parsed && parsed.files && typeof parsed.files === 'object') {
            base = {
              version: String(parsed.version || curVer),
              generatedAt: parsed.generatedAt,
              fileCount: Object.keys(parsed.files).length,
              totalBytes: Number(parsed.totalBytes || 0),
              files: { ...parsed.files },
            };
            break;
          }
        } catch {
          // ignore malformed manifest
        }
      }
    }
    if (DELTA_DIR && fs.existsSync(DELTA_DIR)) {
      for (const rel of Object.keys(base.files)) {
        if (!isSafeDeltaRelPath(rel)) continue;
        const overlayFile = path.join(DELTA_DIR, ...rel.split('/'));
        if (fs.existsSync(overlayFile) && fs.statSync(overlayFile).isFile()) {
          try {
            const buf = fs.readFileSync(overlayFile);
            base.files[rel] = {
              ...base.files[rel],
              sha256: crypto.createHash('sha256').update(buf).digest('hex'),
              size: buf.length,
            };
          } catch {}
        }
      }
      base.version = curVer;
    }
    return base;
  }

  function extractPlatformReleaseAssets(assets: Array<{ name?: string; browser_download_url?: string }> | undefined) {
    const out: Record<string, string> = {};
    if (!Array.isArray(assets)) return out;
    for (const a of assets) {
      const n = String(a?.name || '').toLowerCase();
      const u = String(a?.browser_download_url || '');
      if (!u) continue;
      if (n.includes('win-x64') && n.endsWith('.exe')) out.winX64 = u;
      else if ((n.includes('win-x86') || n.includes('ia32')) && n.endsWith('.exe')) out.winX86 = u;
      else if (n.endsWith('.dmg')) out.macDmg = u;
      else if (n.endsWith('.appimage')) out.linuxAppImage = u;
      else if (n.endsWith('.deb')) out.linuxDeb = u;
      else if (n.endsWith('.apk')) out.androidApk = u;
      else if (n === 'delta-manifest.json') out.deltaManifest = u;
    }
    return out;
  }

  function pruneOldUpdateDirs(updatesRoot: string, keepVersion: string): void {
    try {
      const overlaysDir = path.join(updatesRoot, 'overlays');
      if (fs.existsSync(overlaysDir)) {
        for (const name of fs.readdirSync(overlaysDir)) {
          if (name === keepVersion) continue;
          try { fs.rmSync(path.join(overlaysDir, name), { recursive: true, force: true }); } catch {}
        }
      }
      if (fs.existsSync(updatesRoot)) {
        const backups = fs.readdirSync(updatesRoot)
          .filter((n) => n.startsWith('backup-') || n.startsWith('staging-'))
          .sort()
          .reverse();
        for (const old of backups.slice(1)) {
          try { fs.rmSync(path.join(updatesRoot, old), { recursive: true, force: true }); } catch {}
        }
      }
    } catch {}
  }

  type UpdateErrorCode = 'offline' | 'timeout' | 'tls_proxy' | 'rate_limited' | 'not_found' | 'no_releases' | 'http_error' | 'invalid_response' | 'unknown';

  function classifyUpdateFetchError(err: any, httpStatus?: number): { errorCode: UpdateErrorCode; errorDetail: string } {
    if (httpStatus === 403 || httpStatus === 429) {
      return { errorCode: 'rate_limited', errorDetail: `GitHub API rate limit reached (HTTP ${httpStatus}).` };
    }
    if (httpStatus === 404) {
      return { errorCode: 'not_found', errorDetail: 'No published release found yet (HTTP 404).' };
    }
    if (httpStatus && httpStatus >= 400) {
      return { errorCode: 'http_error', errorDetail: `Release endpoint returned HTTP ${httpStatus}.` };
    }
    const rawMsg = String(err?.cause?.message || err?.message || err || '');
    const code = String(err?.cause?.code || err?.code || '').toUpperCase();
    const name = String(err?.name || '');
    if (name === 'AbortError' || name === 'TimeoutError' || /timeout|timed out|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT/i.test(rawMsg + ' ' + code)) {
      return { errorCode: 'timeout', errorDetail: 'Connection timed out while checking for updates.' };
    }
    if (/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO_VERIFY|PROXY|ECONNRESET|EPROTO/i.test(rawMsg + ' ' + code)) {
      return { errorCode: 'tls_proxy', errorDetail: `TLS / proxy error (${code || 'network policy'}).` };
    }
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|fetch failed/i.test(rawMsg + ' ' + code)) {
      return { errorCode: 'offline', errorDetail: `Cannot reach release host (${code || 'network offline'}).` };
    }
    return { errorCode: 'unknown', errorDetail: rawMsg ? rawMsg.slice(0, 140) : 'Unable to reach GitHub Releases.' };
  }

  async function fetchWithUpdateTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<globalThis.Response> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: ac.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  let _updateCheckCache: { at: number; feedKey: string; payload: any } | null = null;

  async function resolveRemoteDeltaFeed(explicitFeed?: string, forceFresh = false): Promise<{
    manifest: DeltaManifestDoc | null;
    feedBaseUrl: string;
    releaseUrl: string;
    releaseNotes: string;
    source: string;
    targetLabel?: string;
    customFeedWarning?: string;
    rateLimited?: boolean;
    errorCode?: UpdateErrorCode;
    errorDetail?: string;
    httpStatus?: number;
    platformAssets?: Record<string, string>;
    error?: string;
  }> {
    const envFeed = String(explicitFeed || process.env.PHOTORIUM_UPDATE_FEED_URL || '').trim();
    const fallbackReleaseUrl = GITHUB_LATEST_RELEASE_PAGE_URL;
    const cacheBust = forceFresh ? `?_t=${Date.now()}` : `?_t=${Math.floor(Date.now() / 60000)}`;
    let customFeedErr: { targetLabel: string; httpStatus?: number; errorCode: UpdateErrorCode; errorDetail: string } | null = null;
    if (envFeed) {
      const cleanFeed = envFeed.replace(/\/+$/, '');
      const isDirectJson = cleanFeed.endsWith('.json') || cleanFeed.includes('/api/updates/delta-manifest');
      const manifestUrl = (isDirectJson ? cleanFeed : `${cleanFeed}/api/updates/delta-manifest`) + (cleanFeed.includes('?') ? '' : cacheBust);
      const feedBaseUrl = isDirectJson
        ? cleanFeed.replace(/\/(?:api\/updates\/delta-manifest|delta-manifest\.json)$/i, '')
        : cleanFeed;
      try {
        const resp = await fetchWithUpdateTimeout(manifestUrl, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' },
        });
        if (resp.ok) {
          const parsed = await resp.json() as DeltaManifestDoc;
          if (parsed && parsed.files && typeof parsed.files === 'object') {
            return {
              manifest: parsed,
              feedBaseUrl,
              releaseUrl: `${feedBaseUrl || fallbackReleaseUrl}`,
              releaseNotes: `Photorium v${parsed.version} differential update feed`,
              source: 'custom-feed',
              targetLabel: cleanFeed,
            };
          }
          customFeedErr = {
            targetLabel: cleanFeed,
            errorCode: 'invalid_response',
            errorDetail: `Custom feed (${cleanFeed}) returned invalid JSON.`,
          };
        } else {
          const cls = classifyUpdateFetchError(null, resp.status);
          customFeedErr = {
            targetLabel: cleanFeed,
            httpStatus: resp.status,
            errorCode: cls.errorCode,
            errorDetail: `Custom feed (${cleanFeed}) returned HTTP ${resp.status}.`,
          };
        }
      } catch (err: any) {
        const cls = classifyUpdateFetchError(err);
        customFeedErr = {
          targetLabel: cleanFeed,
          errorCode: cls.errorCode,
          errorDetail: `Custom feed (${cleanFeed}) failed: ${cls.errorDetail}`,
        };
      }
    }

    // Build GitHub headers (optional token prevents 60/hr IP rate limits)
    const ghHeaders: Record<string, string> = {
      'User-Agent': `Photorium-Studio-Updater/${getReleaseVersion()}`,
      Accept: 'application/vnd.github+json',
      'Cache-Control': 'no-cache, no-store',
      Pragma: 'no-cache',
    };
    const envGhToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    if (envGhToken) ghHeaders.Authorization = `Bearer ${envGhToken}`;

    let rateLimited = false;
    let lastErrorCode: UpdateErrorCode = 'unknown';
    let lastErrorDetail = '';
    let lastHttpStatus: number | undefined;

    const recordErr = (err: any, status?: number, headers?: { get(name: string): string | null }) => {
      const cls = classifyUpdateFetchError(err, status);
      if (cls.errorCode === 'rate_limited') {
        rateLimited = true;
        noteGitHubRateLimit(headers);
      }
      lastErrorCode = cls.errorCode;
      lastErrorDetail = status === 404
        ? `Release endpoint for ${GITHUB_REPO_SLUG} returned HTTP 404 (no published release found, or repo is private).`
        : cls.errorDetail;
      if (status) lastHttpStatus = status;
    };

    const pickReleasePayload = (gh: { tag_name?: string; html_url?: string; body?: string; assets?: Array<{ name: string; browser_download_url: string }> }) => {
      const tagVer = String(gh.tag_name || '').replace(/^v/i, '');
      const platformAssets = extractPlatformReleaseAssets(gh.assets);
      const rawBaseUrl = tagVer
        ? `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/v${tagVer}`
        : `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main`;
      return { tagVer, platformAssets, rawBaseUrl, htmlUrl: gh.html_url || fallbackReleaseUrl, body: String(gh.body || '') };
    };

    const loadManifestForTag = async (chosen: ReturnType<typeof pickReleasePayload>, sourceName: string) => {
      const manifestCandidates = [
        chosen.platformAssets.deltaManifest,
        `https://github.com/${GITHUB_REPO_SLUG}/releases/download/v${chosen.tagVer}/delta-manifest.json`,
        `${chosen.rawBaseUrl}/public/static/data/delta-manifest.json${cacheBust}`,
        `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@v${chosen.tagVer}/public/static/data/delta-manifest.json${cacheBust}`,
      ].filter((u): u is string => Boolean(u));
      for (const manifestUrl of manifestCandidates) {
        try {
          const mfRes = await fetchWithUpdateTimeout(manifestUrl, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' },
          }, 6000);
          if (mfRes.ok) {
            const parsed = await mfRes.json() as DeltaManifestDoc;
            if (parsed && parsed.files && typeof parsed.files === 'object') {
              return {
                manifest: { ...parsed, version: parsed.version || chosen.tagVer },
                feedBaseUrl: manifestUrl.includes('cdn.jsdelivr.net')
                  ? `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@v${chosen.tagVer}`
                  : chosen.rawBaseUrl,
                releaseUrl: chosen.htmlUrl,
                releaseNotes: chosen.body,
                source: `${sourceName}-delta`,
                targetLabel: GITHUB_REPO_SLUG,
                customFeedWarning: customFeedErr?.errorDetail,
                rateLimited,
                platformAssets: chosen.platformAssets,
              };
            }
          }
        } catch {}
      }
      return {
        manifest: { version: chosen.tagVer, files: {} },
        feedBaseUrl: '',
        releaseUrl: chosen.htmlUrl,
        releaseNotes: chosen.body,
        source: sourceName,
        targetLabel: GITHUB_REPO_SLUG,
        customFeedWarning: customFeedErr?.errorDetail,
        rateLimited,
        platformAssets: chosen.platformAssets,
      };
    };

    // 1. ZERO-QUOTA: GitHub Release asset delta-manifest.json direct download
    try {
      const dmUrl = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/delta-manifest.json${cacheBust}`;
      const dmRes = await fetchWithUpdateTimeout(dmUrl, {
        cache: 'no-store',
        headers: { 'User-Agent': `Photorium-Studio-Updater/${getReleaseVersion()}`, 'Cache-Control': 'no-cache, no-store' },
      }, 6500);
      if (dmRes.ok) {
        const parsed = await dmRes.json() as DeltaManifestDoc;
        if (parsed && parsed.version && /^\d+\.\d+\.\d+/.test(String(parsed.version).replace(/^v/i, ''))) {
          const v = String(parsed.version).replace(/^v/i, '');
          const files = (parsed.files && typeof parsed.files === 'object') ? parsed.files : {};
          return {
            manifest: { ...parsed, version: v, files },
            feedBaseUrl: Object.keys(files).length ? `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/v${v}` : '',
            releaseUrl: `https://github.com/${GITHUB_REPO_SLUG}/releases/tag/v${v}`,
            releaseNotes: `Photorium v${v}`,
            source: 'github-release-manifest',
            targetLabel: GITHUB_REPO_SLUG,
            customFeedWarning: customFeedErr?.errorDetail,
            rateLimited: false,
          };
        }
      }
    } catch (err: any) {
      if (!lastErrorDetail) recordErr(err);
    }

    // 2. ZERO-QUOTA: GitHub web redirect probe (302 Location: .../releases/tag/vX.Y.Z)
    try {
      const redirRes = await fetchWithUpdateTimeout(`https://github.com/${GITHUB_REPO_SLUG}/releases/latest${cacheBust}`, {
        redirect: 'manual',
        cache: 'no-store',
        headers: { 'User-Agent': `Photorium-Studio-Updater/${getReleaseVersion()}`, 'Cache-Control': 'no-cache, no-store' },
      }, 6000);
      const loc = redirRes.headers.get('location') || '';
      const tagMatch = loc.match(/\/releases\/tag\/v?(\d+\.\d+\.\d+[0-9A-Za-z._-]*)/i);
      if (tagMatch && tagMatch[1]) {
        const tagVer = tagMatch[1];
        const rawBaseUrl = `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/v${tagVer}`;
        return await loadManifestForTag({
          tagVer,
          rawBaseUrl,
          htmlUrl: `https://github.com/${GITHUB_REPO_SLUG}/releases/tag/v${tagVer}`,
          body: '',
          platformAssets: {},
        }, 'github-redirect-probe');
      }
    } catch (err: any) {
      if (!lastErrorDetail) recordErr(err);
    }

    // 3. ZERO-QUOTA: Independent CDN & raw mirror checks across main/master (zero api.github.com quota)
    const mirrorPairs = [
      {
        source: 'github-raw-main',
        versionUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main/VERSION${cacheBust}`,
        manifestUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main/public/static/data/delta-manifest.json${cacheBust}`,
        feedBaseUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main`,
      },
      {
        source: 'jsdelivr-mirror',
        versionUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@main/VERSION${cacheBust}`,
        manifestUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@main/public/static/data/delta-manifest.json${cacheBust}`,
        feedBaseUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@main`,
      },
      {
        source: 'github-raw-master',
        versionUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/master/VERSION${cacheBust}`,
        manifestUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/master/public/static/data/delta-manifest.json${cacheBust}`,
        feedBaseUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/master`,
      },
      {
        source: 'jsdelivr-master',
        versionUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@master/VERSION${cacheBust}`,
        manifestUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@master/public/static/data/delta-manifest.json${cacheBust}`,
        feedBaseUrl: `https://cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@master`,
      },
    ];
    for (const mp of mirrorPairs) {
      try {
        const verRes = await fetchWithUpdateTimeout(mp.versionUrl, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store' },
        }, 6000);
        if (verRes.ok) {
          const mainVer = (await verRes.text()).trim().replace(/^v/i, '');
          if (/^\d+\.\d+\.\d+/.test(mainVer)) {
            let files: Record<string, any> = {};
            try {
              const mfRes = await fetchWithUpdateTimeout(mp.manifestUrl, {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache, no-store' },
              }, 6000);
              if (mfRes.ok) {
                const mf = await mfRes.json() as DeltaManifestDoc;
                if (mf && mf.files && typeof mf.files === 'object') files = mf.files;
              }
            } catch {}
            return {
              manifest: { version: mainVer, files },
              feedBaseUrl: Object.keys(files).length ? mp.feedBaseUrl : '',
              releaseUrl: fallbackReleaseUrl,
              releaseNotes: `Photorium v${mainVer}`,
              source: mp.source,
              targetLabel: GITHUB_REPO_SLUG,
              customFeedWarning: customFeedErr?.errorDetail,
              rateLimited: false,
            };
          }
        }
      } catch (err: any) {
        if (!lastErrorDetail) recordErr(err);
      }
    }

    // 4. ZERO-QUOTA: GitHub Release latest.yml metadata probe
    try {
      const ymlRes = await fetchWithUpdateTimeout(`https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/latest.yml${cacheBust}`, {
        cache: 'no-store',
        headers: { 'User-Agent': `Photorium-Studio-Updater/${getReleaseVersion()}`, 'Cache-Control': 'no-cache, no-store' },
      }, 6000);
      if (ymlRes.ok) {
        const yml = await ymlRes.text();
        const ym = yml.match(/^version:\s*['"]?v?(\d+\.\d+\.\d+[0-9A-Za-z._-]*)/m);
        if (ym && ym[1]) {
          return await loadManifestForTag({
            tagVer: ym[1],
            rawBaseUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/v${ym[1]}`,
            htmlUrl: `https://github.com/${GITHUB_REPO_SLUG}/releases/tag/v${ym[1]}`,
            body: '',
            platformAssets: {},
          }, 'github-latest-yml');
        }
      }
    } catch (err: any) {
      if (!lastErrorDetail) recordErr(err);
    }

    // 5. LAST RESORT: GitHub REST API (skipped automatically during 403/429 cooldown)
    if (Date.now() < ghApiRateLimitUntil) {
      rateLimited = true;
      lastErrorCode = 'rate_limited';
      lastHttpStatus = 403;
      const waitMin = Math.max(1, Math.ceil((ghApiRateLimitUntil - Date.now()) / 60000));
      lastErrorDetail = `GitHub API cooldown active (~${waitMin}m remaining) and fallback mirrors were unreachable.`;
    } else {
      let chosen: ReturnType<typeof pickReleasePayload> | null = null;
      try {
        const ghRes = await fetchWithUpdateTimeout(`https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest${cacheBust}`, {
          cache: 'no-store',
          headers: ghHeaders,
        });
        if (ghRes.ok) {
          const gh = await ghRes.json() as any;
          if (gh && gh.tag_name) chosen = pickReleasePayload(gh);
        } else {
          recordErr(null, ghRes.status, ghRes.headers);
        }
      } catch (err: any) {
        recordErr(err);
      }

      if (!chosen && !rateLimited) {
        try {
          const listRes = await fetchWithUpdateTimeout(`https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases?per_page=10&_t=${Date.now()}`, {
            cache: 'no-store',
            headers: ghHeaders,
          });
          if (listRes.ok) {
            const list = await listRes.json() as any[];
            const published = (Array.isArray(list) ? list : [])
              .filter((r) => r && !r.draft && r.tag_name)
              .sort((a, b) => compareSemverStr(String(b.tag_name).replace(/^v/i, ''), String(a.tag_name).replace(/^v/i, '')));
            if (published[0]) chosen = pickReleasePayload(published[0]);
          } else {
            recordErr(null, listRes.status, listRes.headers);
          }
        } catch (err: any) {
          recordErr(err);
        }
      }

      if (chosen && chosen.tagVer) {
        return await loadManifestForTag(chosen, 'github-releases');
      }

      if (!rateLimited) {
        try {
          const tagsRes = await fetchWithUpdateTimeout(`https://api.github.com/repos/${GITHUB_REPO_SLUG}/tags?per_page=20&_t=${Date.now()}`, {
            cache: 'no-store',
            headers: ghHeaders,
          });
          if (tagsRes.ok) {
            const tags = await tagsRes.json() as any[];
            const semverTags = (Array.isArray(tags) ? tags : [])
              .map((t) => ({ name: String(t?.name || ''), ver: String(t?.name || '').replace(/^v/i, '') }))
              .filter((t) => /^\d+\.\d+\.\d+/.test(t.ver))
              .sort((a, b) => compareSemverStr(b.ver, a.ver));
            if (semverTags[0]) {
              return await loadManifestForTag({
                tagVer: semverTags[0].ver,
                rawBaseUrl: `https://raw.githubusercontent.com/${GITHUB_REPO_SLUG}/${semverTags[0].name}`,
                htmlUrl: `https://github.com/${GITHUB_REPO_SLUG}/releases/tag/${semverTags[0].name}`,
                body: '',
                platformAssets: {},
              }, 'github-tags');
            }
          } else if (!lastHttpStatus) {
            recordErr(null, tagsRes.status, tagsRes.headers);
          }
        } catch (err: any) {
          if (!lastErrorDetail) recordErr(err);
        }
      }

      if (lastHttpStatus === 404 && !rateLimited) {
        try {
          const repoProbe = await fetchWithUpdateTimeout(`https://api.github.com/repos/${GITHUB_REPO_SLUG}${cacheBust}`, {
            cache: 'no-store',
            headers: ghHeaders,
          }, 5000);
          if (repoProbe.ok) {
            lastErrorCode = 'no_releases' as UpdateErrorCode;
            lastErrorDetail = `Repository ${GITHUB_REPO_SLUG} is online, but no GitHub Release or tag has been published yet. Publish a release or configure Custom Feed.`;
          } else if (repoProbe.status === 403 || repoProbe.status === 429) {
            noteGitHubRateLimit(repoProbe.headers);
          }
        } catch {}
      }
    }

    if (customFeedErr) {
      return {
        manifest: null,
        feedBaseUrl: '',
        releaseUrl: fallbackReleaseUrl,
        releaseNotes: '',
        source: 'custom-feed',
        targetLabel: customFeedErr.targetLabel,
        customFeedWarning: customFeedErr.errorDetail,
        rateLimited,
        httpStatus: customFeedErr.httpStatus || lastHttpStatus,
        errorCode: customFeedErr.errorCode,
        errorDetail: `${customFeedErr.errorDetail} Fallback mirrors for ${GITHUB_REPO_SLUG} also failed (${lastErrorDetail || 'unreachable'}).`,
        error: customFeedErr.errorDetail,
      };
    }

    return {
      manifest: null,
      feedBaseUrl: '',
      releaseUrl: fallbackReleaseUrl,
      releaseNotes: '',
      source: 'unavailable',
      targetLabel: GITHUB_REPO_SLUG,
      rateLimited,
      httpStatus: lastHttpStatus,
      errorCode: lastErrorCode,
      errorDetail: lastErrorDetail || `Could not reach ${GITHUB_REPO_SLUG} GitHub Releases or fallback mirrors.`,
      error: lastErrorDetail || `Could not reach ${GITHUB_REPO_SLUG} GitHub Releases or fallback mirrors.`,
    };
  }

  function computeDeltaDiff(localManifest: DeltaManifestDoc, remoteManifest: DeltaManifestDoc) {
    const localFiles = localManifest.files || {};
    const remoteFiles = remoteManifest.files || {};
    const changedFiles: Array<{ path: string; sha256: string; size: number; nativeCritical: boolean }> = [];
    const removedFiles: string[] = [];
    let unchangedCount = 0;
    let deltaBytes = 0;
    let fullBytes = 0;

    for (const [rel, meta] of Object.entries(remoteFiles)) {
      if (!isSafeDeltaRelPath(rel) || !meta || !meta.sha256) continue;
      const size = Number(meta.size || 0);
      fullBytes += size;
      const localMeta = localFiles[rel];
      if (localMeta && String(localMeta.sha256 || '').toLowerCase() === String(meta.sha256).toLowerCase()) {
        unchangedCount++;
      } else {
        deltaBytes += size;
        changedFiles.push({
          path: rel,
          sha256: String(meta.sha256).toLowerCase(),
          size,
          nativeCritical: Boolean(meta.nativeCritical),
        });
      }
    }
    for (const rel of Object.keys(localFiles)) {
      if (isSafeDeltaRelPath(rel) && !Object.prototype.hasOwnProperty.call(remoteFiles, rel)) {
        removedFiles.push(rel);
      }
    }
    const effectiveFullBytes = fullBytes || Number(remoteManifest.totalBytes || 0) || Number(localManifest.totalBytes || 0);
    const savingsPct = effectiveFullBytes > 0
      ? Math.max(0, Math.min(100, Math.round((1 - deltaBytes / effectiveFullBytes) * 1000) / 10))
      : 0;
    return {
      changedFiles,
      removedFiles,
      unchangedCount,
      deltaBytes,
      fullBytes: effectiveFullBytes,
      savingsPct,
      deltaSupported: Object.keys(remoteFiles).length > 0,
    };
  }

  app.get('/api/updates/delta-manifest', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(readLocalDeltaManifest());
  });

  app.get('/api/updates/file', (req: Request, res: Response) => {
    const rel = String(req.query.path || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (!isSafeDeltaRelPath(rel)) {
      res.status(400).json({ error: 'Invalid or protected delta file path' });
      return;
    }
    const resolved = resolveRuntimeAsset(...rel.split('/'));
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      res.status(404).json({ error: 'Delta file not found' });
      return;
    }
    try {
      const buf = fs.readFileSync(resolved);
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('X-Sha256', sha);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.send(buf);
    } catch {
      res.status(500).json({ error: 'Failed to read delta asset' });
    }
  });

  app.get('/api/updates/check', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    const localManifest = readLocalDeltaManifest();
    const curVer = getReleaseVersion();
    const explicitFeed = typeof req.query.feed === 'string' ? req.query.feed : '';
    const forceFresh = req.query.force === '1' || req.query.force === 'true';
    const feedKey = explicitFeed || 'default';

    if (!forceFresh && _updateCheckCache && _updateCheckCache.feedKey === feedKey && Date.now() - _updateCheckCache.at < 60_000) {
      res.json({ ..._updateCheckCache.payload, cached: true });
      return;
    }

    const remote = await resolveRemoteDeltaFeed(explicitFeed, forceFresh);
    const checkedAt = new Date().toISOString();

    const effectiveManifest = remote.manifest;
    const releaseNotes = remote.releaseNotes || '';
    const releaseUrl = remote.releaseUrl;
    const feedBaseUrl = remote.feedBaseUrl;

    if (!effectiveManifest) {
      const payload = {
        ok: true,
        checkedAt,
        source: remote.source,
        targetLabel: remote.targetLabel || GITHUB_REPO_SLUG,
        customFeedWarning: remote.customFeedWarning || undefined,
        rateLimited: Boolean(remote.rateLimited),
        errorCode: remote.errorCode || 'unknown',
        errorDetail: remote.errorDetail || remote.error || 'Unable to verify latest GitHub release right now.',
        httpStatus: remote.httpStatus || null,
        currentVersion: curVer,
        latestVersion: curVer,
        hasUpdate: false,
        deltaSupported: false,
        changedFiles: [],
        unchangedCount: Object.keys(localManifest.files || {}).length,
        removedFiles: [],
        deltaBytes: 0,
        fullBytes: localManifest.totalBytes || 0,
        savingsPct: 0,
        releaseNotes: '',
        releaseUrl,
        feedBaseUrl,
        platformAssets: remote.platformAssets || {},
        apkDownloadUrl: remote.platformAssets?.androidApk || `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/photorium.apk`,
        offlineOrUnavailable: true,
        error: remote.errorDetail || remote.error || 'Unable to verify latest GitHub release right now.',
      };
      res.json(payload);
      return;
    }

    const latestVer = String(effectiveManifest.version || curVer).replace(/^v/i, '');
    const hasUpdate = compareSemverStr(latestVer, curVer) > 0;
    const diff = computeDeltaDiff(localManifest, effectiveManifest);

    const payload = {
      ok: true,
      checkedAt,
      source: remote.source,
      targetLabel: remote.targetLabel || GITHUB_REPO_SLUG,
      customFeedWarning: remote.customFeedWarning || undefined,
      rateLimited: Boolean(remote.rateLimited),
      currentVersion: curVer,
      latestVersion: latestVer,
      hasUpdate,
      deltaSupported: diff.deltaSupported,
      changedFiles: diff.changedFiles,
      unchangedCount: diff.unchangedCount,
      removedFiles: diff.removedFiles,
      deltaBytes: diff.deltaBytes,
      fullBytes: diff.fullBytes,
      savingsPct: diff.savingsPct,
      releaseNotes,
      releaseUrl,
      feedBaseUrl,
      platformAssets: remote.platformAssets || {},
      apkDownloadUrl: remote.platformAssets?.androidApk || `https://github.com/${GITHUB_REPO_SLUG}/releases/latest/download/photorium.apk`,
      offlineOrUnavailable: false,
      requiresNativeRebuild: diff.changedFiles.some((f) => f.nativeCritical),
    };
    _updateCheckCache = { at: Date.now(), feedKey, payload };
    res.json(payload);
  });

  app.post('/api/updates/apply-delta', async (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object') ? req.body as Record<string, any> : {};
    const curVer = getReleaseVersion();
    const localManifest = readLocalDeltaManifest();
    const explicitFeed = typeof body.feedUrl === 'string' ? body.feedUrl : '';

    let remoteManifest: DeltaManifestDoc | null =
      body.manifest && typeof body.manifest === 'object' && body.manifest.files
        ? (body.manifest as DeltaManifestDoc)
        : null;
    let feedBaseUrl = explicitFeed ? explicitFeed.replace(/\/+$/, '') : String(process.env.PHOTORIUM_UPDATE_FEED_URL || '').replace(/\/+$/, '');

    if (!remoteManifest) {
      const remote = await resolveRemoteDeltaFeed(explicitFeed);
      remoteManifest = remote.manifest;
      if (remote.feedBaseUrl) feedBaseUrl = remote.feedBaseUrl;
    }

    if (!remoteManifest || !remoteManifest.files || !Object.keys(remoteManifest.files).length) {
      res.status(400).json({ ok: false, error: 'No differential delta manifest available from update feed.' });
      return;
    }

    const targetVer = String(body.targetVersion || remoteManifest.version || curVer).replace(/^v/i, '').replace(/[^0-9A-Za-z._-]/g, '') || curVer;
    const diff = computeDeltaDiff(localManifest, remoteManifest);
    const requestedPaths = Array.isArray(body.changedFiles) && body.changedFiles.length
      ? body.changedFiles.map((x: any) => (typeof x === 'string' ? x : String(x?.path || ''))).filter(Boolean)
      : diff.changedFiles.map((f) => f.path);

    const filesToFetch = requestedPaths
      .filter((p) => isSafeDeltaRelPath(p) && remoteManifest!.files[p])
      .map((p) => ({
        path: p,
        sha256: String(remoteManifest!.files[p].sha256 || '').toLowerCase(),
        size: Number(remoteManifest!.files[p].size || 0),
      }));

    if (!filesToFetch.length) {
      res.json({
        ok: true,
        appliedVersion: targetVer,
        changedCount: 0,
        unchangedCount: diff.unchangedCount,
        deltaBytes: 0,
        requiresRestart: false,
      });
      return;
    }

    if (!feedBaseUrl) {
      res.status(400).json({ ok: false, error: 'Missing feedBaseUrl for differential file downloads.' });
      return;
    }

    const cleanFeedBase = feedBaseUrl.replace(/\/(?:api\/updates\/delta-manifest|delta-manifest\.json)$/i, '').replace(/\/+$/, '');
    const stagingDir = path.join(LIB_ROOT, `.delta-staging-${targetVer}-${Date.now()}`);
    fs.mkdirSync(stagingDir, { recursive: true });

    let downloadedBytes = 0;
    try {
      for (const item of filesToFetch) {
        const candidateUrls = cleanFeedBase.startsWith('http://127.0.0.1') ||
          cleanFeedBase.startsWith('http://localhost') ||
          cleanFeedBase.includes('/api/updates') ||
          body.feedMode === 'server'
          ? [`${cleanFeedBase}/api/updates/file?path=${encodeURIComponent(item.path)}`, `${cleanFeedBase}/${item.path}`]
          : [`${cleanFeedBase}/${item.path}`, `${cleanFeedBase}/api/updates/file?path=${encodeURIComponent(item.path)}`];

        let fileBuf: Buffer | null = null;
        let lastErr = '';
        for (const u of candidateUrls) {
          try {
            const resp = await fetch(u, { headers: { 'Cache-Control': 'no-cache' } });
            if (resp.ok) {
              fileBuf = Buffer.from(await resp.arrayBuffer());
              break;
            }
            lastErr = `HTTP ${resp.status}`;
          } catch (e: any) {
            lastErr = e?.message || 'fetch failed';
          }
        }
        if (!fileBuf) {
          throw new Error(`Failed to fetch changed file "${item.path}" (${lastErr})`);
        }
        const actualSha = crypto.createHash('sha256').update(fileBuf).digest('hex').toLowerCase();
        if (item.sha256 && actualSha !== item.sha256) {
          throw new Error(`SHA-256 verification failed for "${item.path}" (expected ${item.sha256}, got ${actualSha})`);
        }
        const stagedPath = path.join(stagingDir, ...item.path.split('/'));
        fs.mkdirSync(path.dirname(stagedPath), { recursive: true });
        fs.writeFileSync(stagedPath, fileBuf);
        downloadedBytes += fileBuf.length;
      }

      const userDataDir = process.env.PHOTORIUM_USER_DATA ? path.resolve(process.env.PHOTORIUM_USER_DATA) : '';
      let rootWritable = false;
      try {
        const probePath = path.join(APP_ROOT, `.delta-probe-${Date.now()}`);
        fs.writeFileSync(probePath, 'ok');
        fs.unlinkSync(probePath);
        rootWritable = true;
      } catch {
        rootWritable = false;
      }

      const useOverlayOnly = Boolean(userDataDir) || !rootWritable;
      const updatesRoot = useOverlayOnly ? path.join(userDataDir || path.join(LIB_ROOT, '..'), 'updates') : '';
      let targetBaseDir = APP_ROOT;
      let overlayDirExistedBefore = false;
      if (useOverlayOnly) {
        targetBaseDir = path.join(updatesRoot, 'overlays', targetVer);
        overlayDirExistedBefore = fs.existsSync(targetBaseDir);
        fs.mkdirSync(targetBaseDir, { recursive: true });
      }

      // Snapshot original file contents so partial/failed writes can be rolled back cleanly
      const backups = new Map<string, Buffer | null>();
      const snapshotTarget = (absPath: string) => {
        if (backups.has(absPath)) return;
        backups.set(absPath, fs.existsSync(absPath) ? fs.readFileSync(absPath) : null);
      };
      const activeOverlayPath = useOverlayOnly ? path.join(updatesRoot, 'active-overlay.json') : '';
      if (activeOverlayPath) snapshotTarget(activeOverlayPath);

      try {
        for (const item of filesToFetch) {
          const srcFile = path.join(stagingDir, ...item.path.split('/'));
          const destFile = path.join(targetBaseDir, ...item.path.split('/'));
          snapshotTarget(destFile);
          fs.mkdirSync(path.dirname(destFile), { recursive: true });
          fs.copyFileSync(srcFile, destFile);
        }

        // Persist updated VERSION and delta-manifest.json in targetBaseDir if not already updated
        const mfDest = path.join(targetBaseDir, 'public', 'static', 'data', 'delta-manifest.json');
        if (!filesToFetch.some((f) => f.path === 'public/static/data/delta-manifest.json')) {
          snapshotTarget(mfDest);
          fs.mkdirSync(path.dirname(mfDest), { recursive: true });
          fs.writeFileSync(mfDest, JSON.stringify({ ...remoteManifest, version: targetVer }, null, 2));
        }
        const verDest = path.join(targetBaseDir, 'VERSION');
        if (!filesToFetch.some((f) => f.path === 'VERSION')) {
          snapshotTarget(verDest);
          fs.mkdirSync(path.dirname(verDest), { recursive: true });
          fs.writeFileSync(verDest, `${targetVer}\n`);
        }

        if (useOverlayOnly) {
          fs.mkdirSync(updatesRoot, { recursive: true });
          fs.writeFileSync(
            activeOverlayPath,
            JSON.stringify({ version: targetVer, overlayDir: targetBaseDir, appliedAt: new Date().toISOString() }, null, 2),
          );
          pruneOldUpdateDirs(updatesRoot, targetVer);
        }
      } catch (commitErr: any) {
        // Automatic transactional rollback
        for (const [absPath, prevBuf] of Array.from(backups.entries()).reverse()) {
          try {
            if (prevBuf === null) {
              if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
            } else {
              fs.mkdirSync(path.dirname(absPath), { recursive: true });
              fs.writeFileSync(absPath, prevBuf);
            }
          } catch {}
        }
        if (useOverlayOnly && !overlayDirExistedBefore && fs.existsSync(targetBaseDir)) {
          try {
            fs.rmSync(targetBaseDir, { recursive: true, force: true });
          } catch {}
        }
        res.status(500).json({
          ok: false,
          rolledBack: true,
          error: commitErr?.message || 'Differential update commit failed; rolled back all changes.',
        });
        return;
      }

      res.json({
        ok: true,
        appliedVersion: targetVer,
        changedCount: filesToFetch.length,
        unchangedCount: diff.unchangedCount,
        removedCount: diff.removedFiles.length,
        deltaBytes: downloadedBytes,
        overlayDir: useOverlayOnly ? targetBaseDir : undefined,
        requiresRestart: true,
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, rolledBack: true, error: err?.message || 'Differential update failed; existing files preserved.' });
    } finally {
      try {
        fs.rmSync(stagingDir, { recursive: true, force: true });
      } catch {}
    }
  });
}

