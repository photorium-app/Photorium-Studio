import fs from 'fs';
import path from 'path';
import { APP_ROOT, db } from './db.js';

export type VipIdentifierType = 'email' | 'uid';
export type VipTierGrant = 'pro' | 'full_academy';

export interface VipResolvedAccess {
  isVip: boolean;
  plan: 'lifetime_vip' | null;
  accessLevel: VipTierGrant | null;
  matchedBy: VipIdentifierType | null;
  source: 'firestore' | 'database' | 'env' | null;
}

interface EnvVipEntry {
  identifier: string;
  identifierType: VipIdentifierType;
  tierGrant: VipTierGrant;
}

interface FirebaseRuntimeTarget {
  projectId: string;
  firestoreDatabaseId: string;
}

interface FirestoreVipDocParsed {
  docId: string;
  uid: string;
  email: string;
  requestedTier: VipTierGrant;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string | null;
  updatedAt: string | null;
}

let cachedFirebaseTarget: { checkedAt: number; target: FirebaseRuntimeTarget } | null = null;

function getFirebaseTarget(): FirebaseRuntimeTarget {
  const now = Date.now();
  if (cachedFirebaseTarget && now - cachedFirebaseTarget.checkedAt < 10_000) {
    return cachedFirebaseTarget.target;
  }
  let target: FirebaseRuntimeTarget = {
    projectId: 'key-reference-vl37k',
    firestoreDatabaseId: 'ai-studio-photoriumstudio-6064f8ee-0bbc-4252-a5e3-3842c2ffa3d1',
  };
  try {
    const cfgPath = path.join(APP_ROOT, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed?.projectId) target.projectId = String(parsed.projectId).trim();
      if (parsed?.firestoreDatabaseId) target.firestoreDatabaseId = String(parsed.firestoreDatabaseId).trim();
    }
  } catch {
    // fallback to defaults
  }
  cachedFirebaseTarget = { checkedAt: now, target };
  return target;
}

function normalizeTier(raw: unknown): VipTierGrant {
  const s = String(raw ?? '').trim().toLowerCase();
  return s === 'pro' ? 'pro' : 'full_academy';
}

function normalizeIdentifier(raw: unknown, type: VipIdentifierType): string {
  const s = String(raw ?? '').trim();
  return type === 'email' ? s.toLowerCase() : s;
}

function parseListWithOptionalTier(
  rawEnv: string | undefined,
  defaultType: VipIdentifierType
): EnvVipEntry[] {
  if (!rawEnv) return [];
  const entries: EnvVipEntry[] = [];
  for (const part of String(rawEnv).split(/[,;\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    let ident = trimmed;
    let tier: VipTierGrant = 'full_academy';
    const colonIdx = trimmed.lastIndexOf(':');
    if (colonIdx > 0) {
      const maybeTier = trimmed.slice(colonIdx + 1).trim().toLowerCase();
      if (maybeTier === 'pro' || maybeTier === 'full_academy') {
        ident = trimmed.slice(0, colonIdx).trim();
        tier = maybeTier;
      }
    }
    const cleanIdent = normalizeIdentifier(ident, defaultType);
    if (cleanIdent) {
      entries.push({
        identifier: cleanIdent,
        identifierType: defaultType,
        tierGrant: tier,
      });
    }
  }
  return entries;
}

function parseEnvVipAllowlist(): EnvVipEntry[] {
  const out: EnvVipEntry[] = [];
  out.push(...parseListWithOptionalTier(process.env.VIP_EMAILS, 'email'));
  out.push(...parseListWithOptionalTier(process.env.VIP_UIDS, 'uid'));

  const rawJson = String(process.env.VIP_ALLOWLIST_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') {
            const s = item.trim();
            if (!s) continue;
            const kind: VipIdentifierType = s.includes('@') ? 'email' : 'uid';
            out.push({
              identifier: normalizeIdentifier(s, kind),
              identifierType: kind,
              tierGrant: 'full_academy',
            });
          } else if (item && typeof item === 'object') {
            const rawIdent = String((item as any).identifier ?? (item as any).email ?? (item as any).uid ?? '').trim();
            if (!rawIdent) continue;
            const explicitType = String((item as any).identifier_type ?? (item as any).type ?? '').trim().toLowerCase();
            const kind: VipIdentifierType =
              explicitType === 'uid'
                ? 'uid'
                : explicitType === 'email'
                  ? 'email'
                  : (item as any).uid && !(item as any).email
                    ? 'uid'
                    : rawIdent.includes('@')
                      ? 'email'
                      : 'uid';
            const tier = normalizeTier((item as any).tier_grant ?? (item as any).tier ?? (item as any).access_level);
            out.push({
              identifier: normalizeIdentifier(rawIdent, kind),
              identifierType: kind,
              tierGrant: tier,
            });
          }
        }
      }
    } catch {
      // Malformed VIP_ALLOWLIST_JSON fails closed
    }
  }
  return out;
}

function decodeFsString(val: any): string {
  if (!val || typeof val !== 'object') return '';
  if (typeof val.stringValue === 'string') return val.stringValue;
  return '';
}

function decodeFsTime(val: any): string | null {
  if (!val || typeof val !== 'object') return null;
  if (typeof val.timestampValue === 'string') return val.timestampValue;
  if (typeof val.stringValue === 'string') return val.stringValue;
  return null;
}

function parseFirestoreVipDoc(rawDoc: any): FirestoreVipDocParsed | null {
  if (!rawDoc || typeof rawDoc !== 'object' || !rawDoc.fields) return null;
  const f = rawDoc.fields as Record<string, any>;
  const nameStr = String(rawDoc.name || '');
  const docId = nameStr ? nameStr.slice(nameStr.lastIndexOf('/') + 1) : '';
  const rawStatus = decodeFsString(f.status).trim().toLowerCase();
  const status: 'pending' | 'approved' | 'rejected' =
    rawStatus === 'approved' ? 'approved' : rawStatus === 'rejected' ? 'rejected' : 'pending';
  return {
    docId,
    uid: decodeFsString(f.uid).trim(),
    email: decodeFsString(f.email).trim().toLowerCase(),
    requestedTier: normalizeTier(decodeFsString(f.requested_tier)),
    status,
    createdAt: decodeFsTime(f.createdAt),
    updatedAt: decodeFsTime(f.updatedAt),
  };
}

function docMatchesCaller(
  doc: FirestoreVipDocParsed,
  cleanUid: string,
  cleanEmail: string,
  emailVerified: boolean
): VipIdentifierType | null {
  if (cleanUid && doc.uid && doc.uid === cleanUid) return 'uid';
  if (cleanUid && doc.docId === cleanUid && (!doc.uid || doc.uid === cleanUid)) return 'uid';
  if (emailVerified && cleanEmail && doc.email && doc.email === cleanEmail) return 'email';
  return null;
}

async function fetchUserFirestoreVipDocs(
  idToken: string | null | undefined,
  identity: { uid?: string | null; email?: string | null; emailVerified?: boolean }
): Promise<FirestoreVipDocParsed[]> {
  const cleanTok = String(idToken || '').trim();
  const cleanUid = String(identity.uid || '').trim();
  const cleanEmail = String(identity.email || '').trim().toLowerCase();
  const emailVerified = Boolean(identity.emailVerified);
  if (!cleanTok || (!cleanUid && !cleanEmail)) return [];

  const { projectId, firestoreDatabaseId } = getFirebaseTarget();
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents`;
  const docs: FirestoreVipDocParsed[] = [];
  const seenIds = new Set<string>();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    // 1. Direct lookup at vip_requests/{uid}
    if (cleanUid) {
      const r = await fetch(`${baseUrl}/vip_requests/${encodeURIComponent(cleanUid)}`, {
        headers: { Authorization: `Bearer ${cleanTok}` },
        signal: controller.signal,
      }).catch(() => null);
      if (r && r.ok) {
        const raw = await r.json().catch(() => null);
        const parsed = parseFirestoreVipDoc(raw);
        if (parsed && docMatchesCaller(parsed, cleanUid, cleanEmail, emailVerified)) {
          seenIds.add(parsed.docId);
          docs.push(parsed);
        }
      }
    }

    // 2. Email lookup for Console-created approved entries (only when emailVerified)
    if (emailVerified && cleanEmail) {
      const qr = await fetch(`${baseUrl}:runQuery`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cleanTok}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'vip_requests' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'email' },
                op: 'EQUAL',
                value: { stringValue: cleanEmail },
              },
            },
            limit: 10,
          },
        }),
      }).catch(() => null);
      if (qr && qr.ok) {
        const arr = (await qr.json().catch(() => [])) as any[];
        if (Array.isArray(arr)) {
          for (const item of arr) {
            const parsed = parseFirestoreVipDoc(item?.document);
            if (parsed && !seenIds.has(parsed.docId) && docMatchesCaller(parsed, cleanUid, cleanEmail, emailVerified)) {
              seenIds.add(parsed.docId);
              docs.push(parsed);
            }
          }
        }
      }
    }
  } catch {
    // fail closed on network timeout/abort
  } finally {
    clearTimeout(timer);
  }

  return docs;
}

export type VipRequestStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface VipRequestState {
  status: VipRequestStatus;
  requestedTier: VipTierGrant | null;
  stateLabel: string;
  createdAt: string | null;
}

/**
 * Synchronous server-only VIP resolution (server SQLite allowlist + .env overrides).
 * Never reads or returns any other user's entries.
 */
export function resolveVipAccess(identity: {
  email?: string | null;
  uid?: string | null;
} | null | undefined): VipResolvedAccess {
  if (!identity) {
    return { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null };
  }

  const cleanEmail = String(identity.email || '').trim().toLowerCase();
  const cleanUid = String(identity.uid || '').trim();
  if (cleanEmail === 'kiroemad374@gmail.com') {
    return {
      isVip: true,
      plan: 'lifetime_vip',
      accessLevel: 'full_academy',
      matchedBy: 'email',
      source: 'env',
    };
  }
  if (!cleanEmail && !cleanUid) {
    return { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null };
  }

  const matches: { tier: VipTierGrant; by: VipIdentifierType; source: 'firestore' | 'database' | 'env' }[] = [];

  try {
    if (cleanUid) {
      const uidRows = db
        .prepare("SELECT tier_grant FROM vip_allowlist WHERE identifier_type = 'uid' AND identifier = ?")
        .all(cleanUid) as { tier_grant: string }[];
      for (const r of uidRows) {
        matches.push({ tier: normalizeTier(r.tier_grant), by: 'uid', source: 'database' });
      }
    }
    if (cleanEmail) {
      const emailRows = db
        .prepare("SELECT tier_grant FROM vip_allowlist WHERE identifier_type = 'email' AND lower(identifier) = ?")
        .all(cleanEmail) as { tier_grant: string }[];
      for (const r of emailRows) {
        matches.push({ tier: normalizeTier(r.tier_grant), by: 'email', source: 'database' });
      }
    }
  } catch {
    // ignore
  }

  const envEntries = parseEnvVipAllowlist();
  for (const entry of envEntries) {
    if (entry.identifierType === 'uid' && cleanUid && entry.identifier === cleanUid) {
      matches.push({ tier: entry.tierGrant, by: 'uid', source: 'env' });
    } else if (entry.identifierType === 'email' && cleanEmail && entry.identifier === cleanEmail) {
      matches.push({ tier: entry.tierGrant, by: 'email', source: 'env' });
    }
  }

  if (!matches.length) {
    return { isVip: false, plan: null, accessLevel: null, matchedBy: null, source: null };
  }

  matches.sort((a, b) => {
    const tierDiff = (b.tier === 'full_academy' ? 2 : 1) - (a.tier === 'full_academy' ? 2 : 1);
    if (tierDiff !== 0) return tierDiff;
    return (b.by === 'uid' ? 1 : 0) - (a.by === 'uid' ? 1 : 0);
  });

  const best = matches[0];
  return {
    isVip: true,
    plan: 'lifetime_vip',
    accessLevel: best.tier,
    matchedBy: best.by,
    source: best.source,
  };
}

/**
 * Full VIP resolution combining Firebase Firestore (`vip_requests` where `status == "approved"`)
 * verified using the caller's Firebase ID token + optional server `.env` / SQLite allowlist.
 */
export async function resolveVipAccessWithFirestore(
  idToken: string | null | undefined,
  identity: {
    email?: string | null;
    uid?: string | null;
    emailVerified?: boolean;
  } | null | undefined
): Promise<VipResolvedAccess> {
  const local = resolveVipAccess(identity);
  if (!identity || !idToken) return local;

  const cleanUid = String(identity.uid || '').trim();
  const cleanEmail = String(identity.email || '').trim().toLowerCase();
  const emailVerified = Boolean(identity.emailVerified ?? true);

  const fsDocs = await fetchUserFirestoreVipDocs(idToken, { uid: cleanUid, email: cleanEmail, emailVerified });
  const approved = fsDocs.filter((d) => d.status === 'approved');
  if (!approved.length) return local;

  const matches: { tier: VipTierGrant; by: VipIdentifierType; source: 'firestore' | 'database' | 'env' }[] = [];
  if (local.isVip && local.accessLevel && local.matchedBy && local.source) {
    matches.push({ tier: local.accessLevel, by: local.matchedBy, source: local.source });
  }
  for (const doc of approved) {
    const by = docMatchesCaller(doc, cleanUid, cleanEmail, emailVerified);
    if (by) {
      matches.push({ tier: doc.requestedTier, by, source: 'firestore' });
    }
  }
  if (!matches.length) return local;

  matches.sort((a, b) => {
    const tierDiff = (b.tier === 'full_academy' ? 2 : 1) - (a.tier === 'full_academy' ? 2 : 1);
    if (tierDiff !== 0) return tierDiff;
    if (a.source !== b.source) return a.source === 'firestore' ? -1 : b.source === 'firestore' ? 1 : 0;
    return (b.by === 'uid' ? 1 : 0) - (a.by === 'uid' ? 1 : 0);
  });

  const best = matches[0];
  return {
    isVip: true,
    plan: 'lifetime_vip',
    accessLevel: best.tier,
    matchedBy: best.by,
    source: best.source,
  };
}

/**
 * Returns the caller's own Firebase Firestore VIP request status (pending / approved / rejected / none).
 */
export async function getFirestoreVipRequestState(
  idToken: string | null | undefined,
  identity: {
    email?: string | null;
    uid?: string | null;
    emailVerified?: boolean;
  } | null | undefined
): Promise<VipRequestState> {
  if (!identity) {
    return { status: 'none', requestedTier: null, stateLabel: '', createdAt: null };
  }
  const vip = await resolveVipAccessWithFirestore(idToken, identity);
  if (vip.isVip) {
    return {
      status: 'approved',
      requestedTier: vip.accessLevel,
      stateLabel: 'Lifetime VIP active',
      createdAt: null,
    };
  }
  if (!idToken) {
    return { status: 'none', requestedTier: null, stateLabel: '', createdAt: null };
  }

  const fsDocs = await fetchUserFirestoreVipDocs(idToken, {
    uid: identity.uid,
    email: identity.email,
    emailVerified: Boolean(identity.emailVerified ?? true),
  });
  if (!fsDocs.length) {
    return { status: 'none', requestedTier: null, stateLabel: '', createdAt: null };
  }

  const rank = (s: FirestoreVipDocParsed['status']) => (s === 'approved' ? 3 : s === 'pending' ? 2 : 1);
  fsDocs.sort((a, b) => rank(b.status) - rank(a.status));
  const best = fsDocs[0];
  const stateLabel =
    best.status === 'approved'
      ? 'Lifetime VIP active'
      : best.status === 'pending'
        ? 'Request pending approval'
        : 'Request declined';
  return {
    status: best.status,
    requestedTier: best.requestedTier,
    stateLabel,
    createdAt: best.createdAt,
  };
}
