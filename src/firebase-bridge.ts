import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  FacebookAuthProvider,
  OAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  reload,
  onAuthStateChanged,
  signOut as fbSignOut,
  type Auth,
  type AuthProvider,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  Timestamp,
  type Firestore,
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  getBlob,
  deleteObject,
  type FirebaseStorage,
} from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';
import {
  getStoredWhopMembership,
  saveStoredWhopMembership,
  isValidMembershipIdFormat,
} from './services/whopService';

const TRIAL_DURATION_MS = 7 * 86400 * 1000;
const SESSION_TOKEN_KEY = 'sg.sessionToken';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

function getAppInstance(): FirebaseApp {
  return cachedApp || (cachedApp = initializeApp(firebaseConfig));
}

function getDbInstance(): Firestore {
  return cachedDb || (cachedDb = getFirestore(getAppInstance(), firebaseConfig.firestoreDatabaseId));
}

function getAuthInstance(): Auth {
  return cachedAuth || (cachedAuth = getAuth(getAppInstance()));
}

const app = getAppInstance();
const db = getDbInstance();
const auth = getAuthInstance();
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const facebookProvider = new FacebookAuthProvider();
facebookProvider.addScope('email');
facebookProvider.addScope('public_profile');

const appleProvider = new OAuthProvider('apple.com');
appleProvider.addScope('email');
appleProvider.addScope('name');

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const cur = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: cur?.uid,
      email: cur?.email,
      emailVerified: cur?.emailVerified,
      isAnonymous: cur?.isAnonymous,
      tenantId: cur?.tenantId,
      providerInfo:
        cur?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
async function testConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

function sanitizeId(raw: unknown, maxLen = 128): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen) || 'id_default';
}

function cleanStr(raw: unknown, maxLen: number, fallback = ''): string {
  return String(raw ?? '').trim().slice(0, maxLen) || fallback;
}

function normalizePlanId(raw: unknown): 'pro_monthly' | 'pro_annual' {
  if (raw === 'pro_annual' || String(raw || '').toLowerCase().includes('annual') || String(raw || '').toLowerCase().includes('year')) {
    return 'pro_annual';
  }
  return 'pro_monthly';
}

function planAmountCents(planId: 'pro_monthly' | 'pro_annual'): number {
  if (planId === 'pro_annual') return 10000;
  return 1000;
}

function saveSessionToken(tok: string | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (tok) sessionStorage.setItem(SESSION_TOKEN_KEY, tok);
    else sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // ignore
  }
}

function readSessionToken(): string | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

const DEVICE_ID_STORAGE_KEY = 'sg.deviceId.v1';
const DEVICE_ID_IDB_NAME = 'photorium-meta';
const DEVICE_ID_IDB_STORE = 'meta';
let cachedDeviceId = '';

function sanitizeDeviceId(raw: unknown): string {
  const s = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return s.length >= 8 ? s : '';
}

function generateNewDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `dev_${hex}`;
    }
  } catch {
    // fallback
  }
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function readIndexedDbDeviceId(): Promise<string> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve('');
        return;
      }
      const req = indexedDB.open(DEVICE_ID_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          const idb = req.result;
          if (!idb.objectStoreNames.contains(DEVICE_ID_IDB_STORE)) {
            idb.createObjectStore(DEVICE_ID_IDB_STORE);
          }
        } catch {
          // ignore
        }
      };
      req.onsuccess = () => {
        try {
          const idb = req.result;
          const tx = idb.transaction(DEVICE_ID_IDB_STORE, 'readonly');
          const store = tx.objectStore(DEVICE_ID_IDB_STORE);
          const g = store.get('deviceId');
          g.onsuccess = () => {
            const val = sanitizeDeviceId(g.result);
            try { idb.close(); } catch {}
            resolve(val);
          };
          g.onerror = () => {
            try { idb.close(); } catch {}
            resolve('');
          };
        } catch {
          resolve('');
        }
      };
      req.onerror = () => resolve('');
      req.onblocked = () => resolve('');
    } catch {
      resolve('');
    }
  });
}

function writeIndexedDbDeviceId(deviceId: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined' || !deviceId) {
        resolve();
        return;
      }
      const req = indexedDB.open(DEVICE_ID_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          const idb = req.result;
          if (!idb.objectStoreNames.contains(DEVICE_ID_IDB_STORE)) {
            idb.createObjectStore(DEVICE_ID_IDB_STORE);
          }
        } catch {
          // ignore
        }
      };
      req.onsuccess = () => {
        try {
          const idb = req.result;
          const tx = idb.transaction(DEVICE_ID_IDB_STORE, 'readwrite');
          tx.objectStore(DEVICE_ID_IDB_STORE).put(deviceId, 'deviceId');
          tx.oncomplete = () => {
            try { idb.close(); } catch {}
            resolve();
          };
          tx.onerror = () => {
            try { idb.close(); } catch {}
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function getOrCreatePersistentDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  let lsId = '';
  try {
    if (typeof localStorage !== 'undefined') {
      lsId = sanitizeDeviceId(localStorage.getItem(DEVICE_ID_STORAGE_KEY));
    }
  } catch {
    lsId = '';
  }
  const idbId = await readIndexedDbDeviceId();
  const resolved = lsId || idbId || generateNewDeviceId();
  cachedDeviceId = resolved;
  try {
    if (typeof localStorage !== 'undefined' && lsId !== resolved) {
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, resolved);
    }
  } catch {
    // ignore storage quota errors
  }
  if (idbId !== resolved) {
    await writeIndexedDbDeviceId(resolved);
  }
  return resolved;
}

function readLocalTrialRecord(uid: string): { startedAtMs: number; endsAtMs: number; expired?: boolean } | null {
  try {
    if (typeof localStorage === 'undefined' || !uid) return null;
    const raw = localStorage.getItem(`sg.trial.v1.${sanitizeId(uid, 128)}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const sMs = Number(parsed?.startedAtMs);
    const eMs = Number(parsed?.endsAtMs);
    if (!Number.isFinite(sMs) || !Number.isFinite(eMs) || sMs <= 0 || eMs <= 0) return null;
    return {
      startedAtMs: sMs,
      endsAtMs: Math.min(eMs, sMs + TRIAL_DURATION_MS),
      expired: Boolean(parsed?.expired),
    };
  } catch {
    return null;
  }
}

function saveLocalTrialRecord(uid: string, startedAtMs: number, endsAtMs: number, expired = false): { startedAtMs: number; endsAtMs: number; expired: boolean } {
  const prev = readLocalTrialRecord(uid);
  const sMs = prev ? Math.min(prev.startedAtMs, startedAtMs) : startedAtMs;
  const maxAllowed = sMs + TRIAL_DURATION_MS;
  const eMs = Math.min(maxAllowed, prev ? Math.min(prev.endsAtMs, endsAtMs) : endsAtMs);
  const rec = { startedAtMs: sMs, endsAtMs: eMs, expired: Boolean(expired || prev?.expired || Date.now() >= eMs) };
  try {
    if (typeof localStorage !== 'undefined' && uid) {
      localStorage.setItem(`sg.trial.v1.${sanitizeId(uid, 128)}`, JSON.stringify(rec));
    }
  } catch {
    // ignore storage quota errors
  }
  return rec;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp || (val && typeof (val as any).toDate === 'function')) {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function detectAuthProvider(u: User): 'google' | 'facebook' | 'apple' | 'password' {
  const list = Array.isArray(u.providerData) ? u.providerData : [];
  if (list.some((p) => p?.providerId === 'google.com')) return 'google';
  if (list.some((p) => p?.providerId === 'facebook.com')) return 'facebook';
  if (list.some((p) => p?.providerId === 'apple.com')) return 'apple';
  return 'password';
}

function isUserAllowedForFirestore(u: User | null): boolean {
  if (!u) return false;
  if (u.emailVerified) return true;
  const p = detectAuthProvider(u);
  return p === 'google' || p === 'facebook' || p === 'apple';
}

function mapAuthError(err: any, providerLabel = 'Google'): { code: string; message: string } {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  if (
    code === 'auth/operation-not-allowed' ||
    msg.includes('PASSWORD_LOGIN_DISABLED') ||
    msg.includes('OPERATION_NOT_ALLOWED')
  ) {
    if (providerLabel === 'Facebook') {
      return {
        code: 'FACEBOOK_AUTH_DISABLED_IN_CONSOLE',
        message: `Facebook sign-in is not yet enabled in Firebase Console for project "${firebaseConfig.projectId}". Open Firebase Console -> Authentication -> Sign-in method -> Enable "Facebook", or continue with Google or Email.`,
      };
    }
    if (providerLabel === 'Apple') {
      return {
        code: 'APPLE_AUTH_DISABLED_IN_CONSOLE',
        message: `Sign in with Apple is not yet enabled in Firebase Console for project "${firebaseConfig.projectId}". Open Firebase Console -> Authentication -> Sign-in method -> Enable "Apple", or continue with Google or Email.`,
      };
    }
    return {
      code: 'EMAIL_AUTH_DISABLED_IN_CONSOLE',
      message: `Email/Password sign-in is currently disabled in Firebase Console for project "${firebaseConfig.projectId}". Open Firebase Console -> Authentication -> Sign-in method -> Enable "Email/Password", or click "Continue with Google" above.`,
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      message:
        'An account already exists with this email under another sign-in provider. Sign in using your original provider (Google, Facebook, Apple, or Email).',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return { code, message: 'An account with this email already exists in Firebase. Switch to Sign In and enter your password.' };
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return { code, message: 'Incorrect email or password. Double-check your credentials or click Create Account.' };
  }
  if (code === 'auth/weak-password') {
    return { code, message: 'Password is too weak. Use at least 8 characters with letters and numbers.' };
  }
  if (code === 'auth/invalid-email') {
    return { code, message: 'Please enter a valid email address.' };
  }
  if (code === 'auth/too-many-requests') {
    return { code, message: 'Too many authentication attempts. Wait a minute and try again.' };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return { code, message: `${providerLabel} sign-in popup was closed before completing authentication.` };
  }
  if (code === 'auth/popup-blocked') {
    return { code, message: `Browser blocked the ${providerLabel} sign-in popup. Allow popups for this site and try again.` };
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof location !== 'undefined' ? location.hostname : 'host';
    return {
      code,
      message: `This domain (${host}) is not authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.`,
    };
  }
  if (code === 'auth/network-request-failed') {
    return { code, message: 'Network error reaching Firebase servers. Check your connection and try again.' };
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/configuration-not-found') {
    return { code, message: 'Firebase Web configuration error. Verify firebase-applet-config.json project & API key.' };
  }
  return { code: code || 'AUTH_FAILED', message: msg || 'Firebase authentication failed.' };
}

async function trackEvent(input: { eventName: string; sessionId: string; path: string }): Promise<void> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const eventId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const eventName = cleanStr(input.eventName, 64, 'event')
    .toLowerCase()
    .replace(/[^a-z0-9_.:-]/g, '_')
    .slice(0, 64);
  const sessionId = sanitizeId(input.sessionId, 64);
  const reqPath = cleanStr(input.path, 120, '/');
  const docPath = `users/${uid}/analyticsEvents/${eventId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'analyticsEvents', eventId), {
      uid,
      eventName,
      sessionId,
      path: reqPath,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

const DEVICE_TRIAL_BLOCKED_MSG =
  'This device has already used its 7-day free trial. Please subscribe to unlock Photorium.';

async function syncUserFirestoreState(user: User, opts: { recordSignIn?: boolean; isNewAccount?: boolean } = {}) {
  const uid = sanitizeId(user.uid, 128);
  const email = cleanStr(user.email, 254, `${uid}@users.photorium.app`).toLowerCase();
  const displayName = cleanStr(user.displayName || email.split('@')[0], 80, 'Studio Photographer');
  const provider = detectAuthProvider(user);
  const deviceId = await getOrCreatePersistentDeviceId();
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let profile: Record<string, any> | null = null;
  let createdNewUser = false;

  let serverNowMs = Date.now();
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      createdNewUser = true;
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        role: 'user',
        authProvider: provider,
        signInCount: 1,
        deviceId,
        lastLoginAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const freshSnap = await getDoc(userRef).catch(() => null);
      const freshData = freshSnap?.exists() ? freshSnap.data() : null;
      if (freshData?.updatedAt) {
        const parsedMs = Date.parse(toIsoString(freshData.updatedAt));
        if (Number.isFinite(parsedMs) && parsedMs > 0) serverNowMs = parsedMs;
      }
      profile = freshData || { uid, email, displayName, role: 'user', authProvider: provider, signInCount: 1, deviceId };
    } else {
      profile = snap.data();
      const prevCount =
        typeof profile.signInCount === 'number' && Number.isFinite(profile.signInCount)
          ? Math.max(1, Math.floor(profile.signInCount))
          : 0;
      const shouldBump = opts.recordSignIn !== false || prevCount === 0;
      const nextCount = prevCount === 0 ? 1 : shouldBump ? prevCount + 1 : prevCount;
      const updatePatch: Record<string, any> = {
        email,
        displayName,
        authProvider: provider,
        signInCount: nextCount,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!profile.deviceId) {
        updatePatch.deviceId = deviceId;
      }
      if (
        shouldBump ||
        profile.email !== email ||
        profile.displayName !== displayName ||
        profile.authProvider !== provider ||
        !profile.deviceId ||
        !profile.lastLoginAt
      ) {
        await updateDoc(userRef, updatePatch);
        const freshSnap = await getDoc(userRef).catch(() => null);
        const freshData = freshSnap?.exists() ? freshSnap.data() : null;
        if (freshData?.updatedAt) {
          const parsedMs = Date.parse(toIsoString(freshData.updatedAt));
          if (Number.isFinite(parsedMs) && parsedMs > 0) serverNowMs = parsedMs;
        }
        profile = { ...profile, ...updatePatch, ...(freshData || {}) };
      } else if (profile.updatedAt) {
        const parsedMs = Date.parse(toIsoString(profile.updatedAt));
        if (Number.isFinite(parsedMs) && parsedMs > 0) serverNowMs = Math.max(serverNowMs, parsedMs);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  // Enforce 1-trial-per-device across accounts via /trialDevices/{deviceId}
  let deviceTrialBlocked = false;
  let trialBlockedReason = '';
  const deviceRef = doc(db, 'trialDevices', deviceId);
  try {
    const devSnap = await getDoc(deviceRef);
    if (!devSnap.exists()) {
      await setDoc(deviceRef, {
        deviceId,
        claimedByUid: uid,
        claimedAt: serverTimestamp(),
      });
    } else {
      const devData = devSnap.data();
      if (devData?.claimedByUid && String(devData.claimedByUid) !== uid) {
        deviceTrialBlocked = true;
        trialBlockedReason = DEVICE_TRIAL_BLOCKED_MSG;
      }
    }
  } catch {
    // non-fatal if read/write race occurs; server /api/auth/firebase also enforces device_trials
  }

  const billingPath = `users/${uid}/billing/state`;
  const billingRef = doc(db, 'users', uid, 'billing', 'state');
  let billingData: Record<string, any> | null = null;

  try {
    const bSnap = await getDoc(billingRef);
    const localRec = readLocalTrialRecord(uid);
    const effectiveNowMs = Math.max(Date.now(), serverNowMs);
    const localWhopCheck = getStoredWhopMembership();
    const localWhopSt = String(localWhopCheck?.status || '').toLowerCase();
    const hasLocalPaidWhop = Boolean(
      localWhopCheck &&
      isValidMembershipIdFormat(localWhopCheck.membershipId) &&
      (localWhopSt === 'active' || localWhopSt === 'trialing' || localWhopSt === 'completed')
    );

    if (bSnap.exists()) {
      billingData = bSnap.data();
      const rawStartMs = Date.parse(toIsoString(billingData.trialStartedAt));
      const rawEndsMs = Date.parse(toIsoString(billingData.trialEndsAt));
      const clampedEndMs = Number.isFinite(rawStartMs) && Number.isFinite(rawEndsMs)
        ? Math.min(rawEndsMs, rawStartMs + TRIAL_DURATION_MS)
        : rawEndsMs;
      const effStartMs = Number.isFinite(rawStartMs) ? rawStartMs : effectiveNowMs;
      const effEndMs = Number.isFinite(clampedEndMs) ? clampedEndMs : effStartMs + TRIAL_DURATION_MS;
      const shouldLock = billingData.plan === 'expired' || (deviceTrialBlocked && billingData.plan !== 'pro' && !hasLocalPaidWhop);
      const saved = saveLocalTrialRecord(uid, effStartMs, effEndMs, shouldLock);

      if (billingData.plan === 'trial' && (shouldLock || saved.expired || saved.endsAtMs <= effectiveNowMs)) {
        try {
          await updateDoc(billingRef, {
            plan: 'expired',
            activePlanId: 'locked',
            updatedAt: serverTimestamp(),
          });
        } catch {
          // best effort state transition
        }
        billingData = { ...billingData, plan: 'expired', activePlanId: 'locked' };
      }
      if (Number.isFinite(saved.endsAtMs)) {
        billingData = {
          ...billingData,
          trialStartedAt: new Date(saved.startedAtMs).toISOString(),
          trialEndsAt: new Date(saved.endsAtMs).toISOString(),
        };
      }
    } else {
      const blockNewTrial = Boolean(deviceTrialBlocked && !hasLocalPaidWhop);
      const targetEndMs = blockNewTrial
        ? serverNowMs
        : localRec
          ? Math.min(localRec.endsAtMs, serverNowMs + TRIAL_DURATION_MS)
          : serverNowMs + TRIAL_DURATION_MS;
      const alreadyExpired = Boolean(blockNewTrial || localRec?.expired || targetEndMs <= effectiveNowMs);
      const trialEndTs = alreadyExpired ? serverTimestamp() : Timestamp.fromMillis(targetEndMs);
      await setDoc(billingRef, {
        uid,
        plan: alreadyExpired ? 'expired' : 'trial',
        activePlanId: alreadyExpired ? 'locked' : 'trial_7d',
        provider: 'whop',
        trialStartedAt: serverTimestamp(),
        trialEndsAt: trialEndTs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdSnap = await getDoc(billingRef).catch(() => null);
      billingData = createdSnap?.data() || {
        uid,
        plan: alreadyExpired ? 'expired' : 'trial',
        activePlanId: alreadyExpired ? 'locked' : 'trial_7d',
        provider: 'whop',
        trialStartedAt: new Date(serverNowMs).toISOString(),
        trialEndsAt: new Date(targetEndMs).toISOString(),
      };
      const cStartMs = Date.parse(toIsoString(billingData.trialStartedAt));
      const cEndMs = Date.parse(toIsoString(billingData.trialEndsAt));
      saveLocalTrialRecord(
        uid,
        localRec ? Math.min(localRec.startedAtMs, Number.isFinite(cStartMs) ? cStartMs : serverNowMs) : (Number.isFinite(cStartMs) ? cStartMs : serverNowMs),
        Number.isFinite(cEndMs) ? cEndMs : targetEndMs,
        alreadyExpired
      );
    }

    // Backfill immutable trialStartedAt / trialEndsAt onto users/{uid} if absent
    if (profile && (!profile.trialStartedAt || !profile.trialEndsAt)) {
      const tStartVal = billingData?.trialStartedAt;
      const tEndVal = billingData?.trialEndsAt;
      const sMs = Date.parse(toIsoString(tStartVal));
      const eMs = Date.parse(toIsoString(tEndVal));
      if (Number.isFinite(sMs) && Number.isFinite(eMs)) {
        try {
          await updateDoc(userRef, {
            trialStartedAt: Timestamp.fromMillis(sMs),
            trialEndsAt: Timestamp.fromMillis(Math.min(eMs, serverNowMs + TRIAL_DURATION_MS)),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if constrained by rules
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, billingPath);
  }

  if (billingData?.plan === 'pro' || (getStoredWhopMembership()?.status && ['active', 'trialing', 'completed'].includes(String(getStoredWhopMembership()?.status || '').toLowerCase()))) {
    deviceTrialBlocked = false;
    trialBlockedReason = '';
  }

  if (opts.recordSignIn !== false || createdNewUser) {
    const evName = createdNewUser || opts.isNewAccount ? `auth_register_${provider}` : `auth_login_${provider}`;
    const sid = (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('sg.analyticsSid')) || 'sg_auth';
    const pathName = (typeof location !== 'undefined' && location.pathname) || '/';
    trackEvent({ eventName: evName, sessionId: sid, path: pathName }).catch(() => {});
  }

  const ordersPath = `users/${uid}/orders`;
  const orders: Record<string, any>[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'orders'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      orders.push({
        uid: String(d.uid || uid),
        orderId: String(d.orderId || docSnap.id),
        planId: normalizePlanId(d.planId),
        amountCents: Number(d.amountCents || 0),
        currency: 'USD',
        status: d.status === 'paid' ? 'paid' : d.status === 'canceled' ? 'canceled' : 'pending',
        provider: 'whop',
        mode: d.mode === 'live' ? 'live' : 'sandbox',
        externalId: d.externalId ? String(d.externalId) : undefined,
        verificationMac: d.verificationMac ? String(d.verificationMac) : undefined,
        createdAt: toIsoString(d.createdAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, ordersPath);
  }

  let syncedMembershipId = billingData?.whopMembershipId ? String(billingData.whopMembershipId) : '';
  let syncedWhopStatus = billingData?.whopStatus ? String(billingData.whopStatus) : undefined;
  let syncedWhopPlanId = billingData?.whopPlanId ? String(billingData.whopPlanId) : undefined;
  let syncedWhopRenewsAt = billingData?.whopRenewsAt ? String(billingData.whopRenewsAt) : undefined;

  const localWhop = getStoredWhopMembership();
  const localWhopStatus = String(localWhop?.status || '').toLowerCase();
  if (
    billingData?.plan !== 'pro' &&
    localWhop &&
    isValidMembershipIdFormat(localWhop.membershipId) &&
    (localWhopStatus === 'active' || localWhopStatus === 'trialing' || localWhopStatus === 'completed')
  ) {
    await recordWhopActivation(localWhop).catch(() => {});
    syncedMembershipId = localWhop.membershipId;
    syncedWhopStatus = localWhopStatus;
    syncedWhopPlanId = localWhop.planId ?? undefined;
    syncedWhopRenewsAt = localWhop.renewsAt != null ? String(localWhop.renewsAt) : undefined;
    billingData = {
      ...(billingData || {}),
      plan: 'pro',
      activePlanId: normalizePlanId(localWhop.planId || undefined),
      whopMembershipId: syncedMembershipId,
      whopStatus: syncedWhopStatus,
      whopPlanId: syncedWhopPlanId,
      whopRenewsAt: syncedWhopRenewsAt,
    };
  } else if (billingData?.plan === 'pro' && isValidMembershipIdFormat(syncedMembershipId) && !localWhop) {
    saveStoredWhopMembership({
      membershipId: syncedMembershipId,
      status: syncedWhopStatus || 'active',
      planId: syncedWhopPlanId ?? null,
      renewsAt: syncedWhopRenewsAt ?? null,
      verifiedAt: 0,
    });
  }

  return {
    profile: profile || { uid, email, displayName, role: 'user', authProvider: provider, signInCount: 1, deviceId },
    billing: {
      uid,
      plan: billingData?.plan || 'trial',
      activePlanId: billingData?.activePlanId || 'trial_7d',
      provider: 'whop',
      trialStartedAt: toIsoString(billingData?.trialStartedAt),
      trialEndsAt: toIsoString(billingData?.trialEndsAt),
      lastOrderId: billingData?.lastOrderId ? String(billingData.lastOrderId) : undefined,
      whopMembershipId: syncedMembershipId || undefined,
      whopStatus: syncedWhopStatus,
      whopPlanId: syncedWhopPlanId,
      whopRenewsAt: syncedWhopRenewsAt,
    },
    orders,
    createdNewUser,
    deviceId,
    deviceTrialBlocked,
    trialBlockedReason,
  };
}

async function recordOrderPending(input: {
  orderId: string;
  planId: string;
  provider?: string;
  mode?: string;
  externalId?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const orderId = sanitizeId(input.orderId, 128);
  const planId = normalizePlanId(input.planId);
  const path = `users/${uid}/orders/${orderId}`;
  try {
    const payload: Record<string, any> = {
      uid,
      orderId,
      planId,
      amountCents: planAmountCents(planId),
      currency: 'USD',
      status: 'pending',
      provider: 'whop',
      mode: input.mode === 'sandbox' ? 'sandbox' : 'live',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.externalId) payload.externalId = cleanStr(input.externalId, 128);
    await setDoc(doc(db, 'users', uid, 'orders', orderId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function recordOrderPaidAndUnlock(input: {
  orderId: string;
  planId: string;
  provider?: string;
  mode?: string;
  externalId?: string;
  whopPlanId?: string | null;
  whopRenewsAt?: string | number | null;
  verificationMac: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const orderId = sanitizeId(input.orderId, 128);
  const planId = normalizePlanId(input.planId);
  const amount = planAmountCents(planId);
  const orderRef = doc(db, 'users', uid, 'orders', orderId);
  const billingRef = doc(db, 'users', uid, 'billing', 'state');

  try {
    const snap = await getDoc(orderRef);
    const batch = writeBatch(db);
    if (snap.exists()) {
      if (snap.data().status === 'pending') {
        const upd: Record<string, any> = {
          status: 'paid',
          verificationMac: cleanStr(input.verificationMac, 128),
          updatedAt: serverTimestamp(),
        };
        if (input.externalId) upd.externalId = cleanStr(input.externalId, 128);
        batch.update(orderRef, upd);
      }
    } else {
      const created: Record<string, any> = {
        uid,
        orderId,
        planId,
        amountCents: amount,
        currency: 'USD',
        status: 'paid',
        provider: 'whop',
        mode: input.mode === 'sandbox' ? 'sandbox' : 'live',
        verificationMac: cleanStr(input.verificationMac, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.externalId) created.externalId = cleanStr(input.externalId, 128);
      batch.set(orderRef, created);
    }

    const billUpd: Record<string, any> = {
      plan: 'pro',
      provider: 'whop',
      activePlanId: planId,
      lastOrderId: orderId,
      updatedAt: serverTimestamp(),
    };
    if (input.externalId && /^[a-zA-Z0-9_-]{1,128}$/.test(input.externalId)) {
      billUpd.whopMembershipId = input.externalId;
    }
    if (input.whopPlanId) {
      billUpd.whopPlanId = cleanStr(input.whopPlanId, 128);
    }
    if (input.whopRenewsAt !== undefined && input.whopRenewsAt !== null) {
      billUpd.whopRenewsAt = cleanStr(String(input.whopRenewsAt), 128);
    }
    batch.update(billingRef, billUpd);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/billing/state`);
  }
}

async function recordWhopActivation(input: {
  membershipId: string;
  status?: string;
  planId?: string | null;
  renewsAt?: string | number | null;
  orderId?: string;
  verificationMac?: string;
}): Promise<void> {
  const membershipId = String(input.membershipId || '').trim();
  if (!isValidMembershipIdFormat(membershipId)) return;

  if (input.orderId && input.verificationMac && input.verificationMac.length >= 16) {
    await recordOrderPaidAndUnlock({
      orderId: input.orderId,
      planId: normalizePlanId(input.planId),
      provider: 'whop',
      mode: 'live',
      externalId: membershipId,
      whopPlanId: input.planId,
      whopRenewsAt: input.renewsAt,
      verificationMac: input.verificationMac,
    });
    return;
  }

  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const billingRef = doc(db, 'users', uid, 'billing', 'state');
  const rawStatus = cleanStr(input.status || 'active', 64, 'active').toLowerCase();
  const whopStatus = rawStatus === 'trialing' || rawStatus === 'completed' ? rawStatus : 'active';
  const activePlanId = normalizePlanId(input.planId);

  try {
    const snap = await getDoc(billingRef);
    if (!snap.exists()) {
      const trialEndTs = Timestamp.fromMillis(Date.now() + TRIAL_DURATION_MS);
      await setDoc(billingRef, {
        uid,
        plan: 'trial',
        activePlanId: 'trial_7d',
        provider: 'whop',
        trialStartedAt: serverTimestamp(),
        trialEndsAt: trialEndTs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const billUpd: Record<string, any> = {
      plan: 'pro',
      provider: 'whop',
      activePlanId,
      whopMembershipId: cleanStr(membershipId, 128),
      whopStatus,
      updatedAt: serverTimestamp(),
    };
    if (input.planId && String(input.planId).trim()) {
      billUpd.whopPlanId = cleanStr(input.planId, 128);
    }
    if (input.renewsAt !== undefined && input.renewsAt !== null && String(input.renewsAt).trim()) {
      billUpd.whopRenewsAt = cleanStr(String(input.renewsAt), 128);
    }
    await updateDoc(billingRef, billUpd);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/billing/state`);
  }
}

async function clearWhopActivation(status = 'canceled'): Promise<void> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const billingRef = doc(db, 'users', uid, 'billing', 'state');
  const normalized = cleanStr(status || 'canceled', 64, 'canceled').toLowerCase();
  const allowedStatus = ['canceled', 'expired', 'invalid', 'past_due', 'revoked'].includes(normalized)
    ? normalized
    : 'canceled';
  try {
    const snap = await getDoc(billingRef);
    if (snap.exists() && snap.data().plan === 'pro') {
      await updateDoc(billingRef, {
        plan: allowedStatus === 'expired' ? 'expired' : 'canceled',
        activePlanId: 'locked',
        whopStatus: allowedStatus,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/billing/state`);
  }
}

async function recordSubscriptionCanceled(): Promise<void> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return;
  const uid = sanitizeId(user!.uid, 128);
  const billingRef = doc(db, 'users', uid, 'billing', 'state');
  try {
    const snap = await getDoc(billingRef);
    if (snap.exists() && snap.data().plan === 'pro') {
      await updateDoc(billingRef, {
        plan: 'canceled',
        activePlanId: 'locked',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/billing/state`);
  }
}

// =========================================================================
// Firebase-Only Lifetime VIP Requests & Owner Approval Helpers
// =========================================================================

export interface VipRequestRecord {
  docId: string;
  uid: string;
  email: string;
  requested_tier: 'pro' | 'full_academy';
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
}

export interface MyVipRequestSummary {
  ok: boolean;
  authenticated: boolean;
  status: 'none' | 'pending' | 'approved' | 'rejected';
  requested_tier: 'pro' | 'full_academy' | null;
  note: string;
  stateLabel: string;
  createdAt: string | null;
  docId: string | null;
}

function normalizeVipTier(raw: unknown): 'pro' | 'full_academy' {
  return String(raw || '').trim().toLowerCase() === 'pro' ? 'pro' : 'full_academy';
}

function normalizeVipStatus(raw: unknown): 'pending' | 'approved' | 'rejected' {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'pending';
}

function vipStateLabel(status: 'none' | 'pending' | 'approved' | 'rejected'): string {
  if (status === 'approved') return 'Lifetime VIP active';
  if (status === 'pending') return 'Request pending approval';
  if (status === 'rejected') return 'Request declined';
  return '';
}

function mapVipDoc(docId: string, d: Record<string, any>): VipRequestRecord {
  return {
    docId,
    uid: String(d.uid || ''),
    email: String(d.email || '').trim().toLowerCase(),
    requested_tier: normalizeVipTier(d.requested_tier),
    note: String(d.note || ''),
    status: normalizeVipStatus(d.status),
    createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
    updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
    reviewedAt: d.reviewedAt ? toIsoString(d.reviewedAt) : null,
    reviewedBy: d.reviewedBy ? String(d.reviewedBy) : null,
  };
}

function pickBestVipRecord(records: VipRequestRecord[]): MyVipRequestSummary {
  if (!records.length) {
    return {
      ok: true,
      authenticated: true,
      status: 'none',
      requested_tier: null,
      note: '',
      stateLabel: '',
      createdAt: null,
      docId: null,
    };
  }
  const rank = (s: VipRequestRecord['status']) => (s === 'approved' ? 3 : s === 'pending' ? 2 : 1);
  const sorted = [...records].sort((a, b) => {
    const rd = rank(b.status) - rank(a.status);
    if (rd !== 0) return rd;
    if (a.status === 'approved' && b.status === 'approved') {
      const td = (b.requested_tier === 'full_academy' ? 2 : 1) - (a.requested_tier === 'full_academy' ? 2 : 1);
      if (td !== 0) return td;
    }
    return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
  });
  const best = sorted[0];
  return {
    ok: true,
    authenticated: true,
    status: best.status,
    requested_tier: best.requested_tier,
    note: best.note,
    stateLabel: vipStateLabel(best.status),
    createdAt: best.createdAt || null,
    docId: best.docId,
  };
}

let cachedAdminUid = '';
let cachedIsAdmin = false;
let currentBackendUser: any = null;

async function checkIsOwnerAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  if (currentBackendUser?.isOwnerAdmin) {
    cachedAdminUid = user.uid;
    cachedIsAdmin = true;
    return true;
  }
  if (cachedAdminUid === user.uid && cachedIsAdmin) return true;
  const uid = sanitizeId(user.uid, 128);
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      cachedAdminUid = user.uid;
      cachedIsAdmin = true;
      return true;
    }
  } catch {
    // continue to Firestore RBAC bootstrap probe
  }

  if (user.emailVerified) {
    try {
      await getDocs(query(collection(db, 'vip_requests'), limit(2)));
      cachedAdminUid = user.uid;
      cachedIsAdmin = true;
      const cleanEmail = cleanStr(user.email, 254, `${uid}@users.photorium.app`).toLowerCase();
      setDoc(doc(db, 'admins', uid), {
        uid,
        email: cleanEmail,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      return true;
    } catch {
      // standard user: collection-wide vip_requests list denied by rules
    }
  }

  cachedAdminUid = user.uid;
  cachedIsAdmin = Boolean(currentBackendUser?.isOwnerAdmin);
  return cachedIsAdmin;
}

function isOwnerAdminSync(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  if (currentBackendUser?.isOwnerAdmin) return true;
  return cachedAdminUid === user.uid && cachedIsAdmin;
}

async function getMyVipRequest(): Promise<MyVipRequestSummary> {
  const user = auth.currentUser;
  if (!user) {
    return {
      ok: true,
      authenticated: false,
      status: 'none',
      requested_tier: null,
      note: '',
      stateLabel: '',
      createdAt: null,
      docId: null,
    };
  }
  const uid = sanitizeId(user.uid, 128);
  const email = cleanStr(user.email, 254).toLowerCase();
  const found: VipRequestRecord[] = [];

  try {
    const snap = await getDoc(doc(db, 'vip_requests', uid));
    if (snap.exists()) {
      found.push(mapVipDoc(snap.id, snap.data()));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `vip_requests/${uid}`);
  }

  if (user.emailVerified && email) {
    try {
      const q = query(collection(db, 'vip_requests'), where('email', '==', email), limit(10));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        if (!found.some((x) => x.docId === docSnap.id)) {
          found.push(mapVipDoc(docSnap.id, docSnap.data()));
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'vip_requests');
    }
  }

  return pickBestVipRecord(found);
}

async function submitVipRequest(input: { requested_tier?: string; note?: string }): Promise<MyVipRequestSummary> {
  const user = auth.currentUser;
  if (!user) {
    const err: any = new Error('Please sign in with Google or Email first to submit your Lifetime Access request.');
    err.code = 'AUTH_REQUIRED';
    throw err;
  }
  if ((input as any).password !== undefined) {
    const err: any = new Error('Passwords must never be submitted in a lifetime access request.');
    err.code = 'PASSWORD_NOT_ALLOWED';
    throw err;
  }

  const uid = sanitizeId(user.uid, 128);
  const email = cleanStr(user.email, 254, `${uid}@users.photorium.app`).toLowerCase();
  const requestedTier = normalizeVipTier(input.requested_tier);
  const cleanNote = String(input.note || '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, 500);

  // Check if an existing request or Firebase-Console approval already applies
  const current = await getMyVipRequest();
  if (current.status === 'approved') {
    return current;
  }

  const docPath = `vip_requests/${uid}`;
  const reqRef = doc(db, 'vip_requests', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(reqRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(reqRef, {
        uid,
        email,
        requested_tier: requestedTier,
        note: cleanNote,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, docPath);
    }
    return {
      ok: true,
      authenticated: true,
      status: 'pending',
      requested_tier: requestedTier,
      note: cleanNote,
      stateLabel: 'Request pending approval',
      createdAt: new Date().toISOString(),
      docId: uid,
    };
  }

  const existingData = existingSnap.data();
  const existingStatus = normalizeVipStatus(existingData.status);
  if (existingStatus === 'approved') {
    return mapAndSummarize(existingSnap.id, existingData);
  }
  if (existingStatus === 'rejected') {
    const isAdmin = await checkIsOwnerAdmin();
    if (!isAdmin) {
      const err: any = new Error(
        'Your previous lifetime access request was declined in Firebase. Contact Photorium support at photorium.app.help@gmail.com to review or reopen it.'
      );
      err.code = 'VIP_REQUEST_DECLINED';
      throw err;
    }
  }

  try {
    await updateDoc(reqRef, {
      requested_tier: requestedTier,
      note: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }

  return {
    ok: true,
    authenticated: true,
    status: 'pending',
    requested_tier: requestedTier,
    note: cleanNote,
    stateLabel: 'Request pending approval',
    createdAt: existingData.createdAt ? toIsoString(existingData.createdAt) : new Date().toISOString(),
    docId: uid,
  };
}

function mapAndSummarize(docId: string, d: Record<string, any>): MyVipRequestSummary {
  const rec = mapVipDoc(docId, d);
  return {
    ok: true,
    authenticated: true,
    status: rec.status,
    requested_tier: rec.requested_tier,
    note: rec.note,
    stateLabel: vipStateLabel(rec.status),
    createdAt: rec.createdAt,
    docId: rec.docId,
  };
}

function subscribeMyVipRequest(cb: (summary: MyVipRequestSummary) => void): () => void {
  const user = auth.currentUser;
  if (!user) return () => {};
  const uid = sanitizeId(user.uid, 128);
  const email = cleanStr(user.email, 254).toLowerCase();

  let uidRecord: VipRequestRecord | null = null;
  let emailRecords: VipRequestRecord[] = [];
  const emit = () => {
    const merged: VipRequestRecord[] = [];
    if (uidRecord) merged.push(uidRecord);
    for (const r of emailRecords) {
      if (!merged.some((x) => x.docId === r.docId)) merged.push(r);
    }
    cb(pickBestVipRecord(merged));
  };

  const unsubUid = onSnapshot(
    doc(db, 'vip_requests', uid),
    (snap) => {
      uidRecord = snap.exists() ? mapVipDoc(snap.id, snap.data()) : null;
      emit();
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `vip_requests/${uid}`);
    }
  );

  let unsubEmail: (() => void) | null = null;
  if (user.emailVerified && email) {
    const q = query(collection(db, 'vip_requests'), where('email', '==', email), limit(10));
    unsubEmail = onSnapshot(
      q,
      (snap) => {
        const next: VipRequestRecord[] = [];
        snap.forEach((docSnap) => {
          next.push(mapVipDoc(docSnap.id, docSnap.data()));
        });
        emailRecords = next;
        emit();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'vip_requests');
      }
    );
  }

  return () => {
    try {
      unsubUid();
    } catch {
      // ignore
    }
    if (unsubEmail) {
      try {
        unsubEmail();
      } catch {
        // ignore
      }
    }
  };
}

function subscribeAllVipRequests(cb: (rows: VipRequestRecord[]) => void): () => void {
  if (!isOwnerAdminSync()) return () => {};
  const q = query(collection(db, 'vip_requests'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows: VipRequestRecord[] = [];
      snap.forEach((docSnap) => {
        rows.push(mapVipDoc(docSnap.id, docSnap.data()));
      });
      rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      cb(rows);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'vip_requests');
    }
  );
}

async function reviewVipRequest(
  docId: string,
  decision: { status: 'approved' | 'rejected' | 'pending'; requested_tier?: 'pro' | 'full_academy' }
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !(await checkIsOwnerAdmin())) {
    const err: any = new Error('Owner Firebase authentication is required to review VIP requests.');
    err.code = 'FORBIDDEN';
    throw err;
  }
  const cleanDocId = sanitizeId(docId, 128);
  const path = `vip_requests/${cleanDocId}`;
  try {
    const payload: Record<string, any> = {
      status: normalizeVipStatus(decision.status),
      reviewedAt: serverTimestamp(),
      reviewedBy: cleanStr(user.email || user.uid, 254),
      updatedAt: serverTimestamp(),
    };
    if (decision.requested_tier) {
      payload.requested_tier = normalizeVipTier(decision.requested_tier);
    }
    await updateDoc(doc(db, 'vip_requests', cleanDocId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function deleteVipRequest(docId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !(await checkIsOwnerAdmin())) {
    const err: any = new Error('Owner Firebase authentication is required to delete VIP requests.');
    err.code = 'FORBIDDEN';
    throw err;
  }
  const cleanDocId = sanitizeId(docId, 128);
  const path = `vip_requests/${cleanDocId}`;
  try {
    await deleteDoc(doc(db, 'vip_requests', cleanDocId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

async function grantManualVipInFirebase(input: {
  email: string;
  uid?: string;
  requested_tier?: 'pro' | 'full_academy';
  note?: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !(await checkIsOwnerAdmin())) {
    const err: any = new Error('Owner Firebase authentication is required.');
    err.code = 'FORBIDDEN';
    throw err;
  }
  const cleanEmail = cleanStr(input.email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const targetUid = input.uid ? sanitizeId(input.uid, 128) : '';
  const docId = targetUid || `vip_${cleanEmail.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96)}`;
  const path = `vip_requests/${docId}`;
  try {
    const ref = doc(db, 'vip_requests', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: 'approved',
        requested_tier: normalizeVipTier(input.requested_tier),
        reviewedAt: serverTimestamp(),
        reviewedBy: cleanStr(user.email || user.uid, 254),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: targetUid,
        email: cleanEmail,
        requested_tier: normalizeVipTier(input.requested_tier),
        note: cleanStr(input.note || 'Granted in Firebase Owner Console', 500),
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        reviewedAt: serverTimestamp(),
        reviewedBy: cleanStr(user.email || user.uid, 254),
      });
    }
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// =========================================================================
// Per-Account Cross-Device Cloud Sync (Firestore Real-Time Catalog & Presets)
// =========================================================================

export interface CloudPhotoDoc {
  uid: string;
  cloudId: string;
  sha: string;
  filename: string;
  ext: string;
  bytes: number;
  width: number;
  height: number;
  rating: number;
  flag: 'none' | 'picked' | 'rejected';
  keywords: string;
  editJson: string;
  camera: string;
  deviceLabel: string;
  deleted: boolean;
  parentFolderPath?: string;
  folderCategory?: string;
  thumbUrl?: string;
  fileUrl?: string;
  thumbDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudFolderDoc {
  uid: string;
  folderId: string;
  name: string;
  path: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudPresetDoc {
  uid: string;
  presetId: string;
  name: string;
  dataJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudCollectionDoc {
  uid: string;
  collId: string;
  name: string;
  photoCloudIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CloudShareDoc {
  shareId: string;
  ownerUid: string;
  title: string;
  targetType: 'folder' | 'files';
  folderName: string;
  cloudIds: string[];
  accessMode: 'public' | 'private';
  allowDownload: boolean;
  likedCloudIds: string[];
  revoked: boolean;
  createdAt: string;
  updatedAt: string;
}

function normalizeFlagVal(raw: unknown): 'none' | 'picked' | 'rejected' {
  if (raw === 'picked' || raw === 'rejected') return raw;
  return 'none';
}

function mapCloudPhoto(docId: string, d: Record<string, any>): CloudPhotoDoc {
  return {
    uid: String(d.uid || ''),
    cloudId: String(d.cloudId || docId),
    sha: String(d.sha || ''),
    filename: String(d.filename || 'photo.jpg'),
    ext: String(d.ext || 'jpg'),
    bytes: Number(d.bytes || 0),
    width: Number(d.width || 0),
    height: Number(d.height || 0),
    rating: Number(d.rating || 0),
    flag: normalizeFlagVal(d.flag),
    keywords: String(d.keywords || ''),
    editJson: String(d.editJson || ''),
    camera: String(d.camera || ''),
    deviceLabel: String(d.deviceLabel || ''),
    deleted: Boolean(d.deleted),
    parentFolderPath: String(d.parentFolderPath || d.folderCategory || 'Photos & Edits'),
    folderCategory: String(d.folderCategory || d.parentFolderPath || 'Photos & Edits'),
    thumbUrl: typeof d.thumbUrl === 'string' && d.thumbUrl ? d.thumbUrl : undefined,
    fileUrl: typeof d.fileUrl === 'string' && d.fileUrl ? d.fileUrl : undefined,
    thumbDataUrl: typeof d.thumbDataUrl === 'string' && d.thumbDataUrl ? d.thumbDataUrl : undefined,
    createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
    updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
  };
}

async function upsertCloudPhoto(input: {
  cloudId: string;
  sha: string;
  filename: string;
  ext: string;
  bytes?: number;
  width?: number;
  height?: number;
  rating?: number;
  flag?: string;
  keywords?: string;
  editJson?: string;
  edit?: string;
  camera?: string;
  deviceLabel?: string;
  deleted?: boolean;
  parentFolderPath?: string;
  folderCategory?: string;
  thumbUrl?: string;
  fileUrl?: string;
  thumbDataUrl?: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const cloudId = sanitizeId(input.cloudId, 128);
  const sha = String(input.sha || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(sha)) return false;

  const docPath = `users/${uid}/cloudPhotos/${cloudId}`;
  const ref = doc(db, 'users', uid, 'cloudPhotos', cloudId);
  const targetFolder = cleanStr(input.parentFolderPath || input.folderCategory || 'Photos & Edits', 160, 'Photos & Edits');
  const fields: Record<string, any> = {
    filename: cleanStr(input.filename, 180, 'photo.jpg'),
    ext: cleanStr(input.ext, 12, 'jpg').toLowerCase(),
    bytes: Math.max(0, Math.min(200000000, Math.floor(Number(input.bytes || 0)))),
    width: Math.max(0, Math.min(50000, Math.floor(Number(input.width || 0)))),
    height: Math.max(0, Math.min(50000, Math.floor(Number(input.height || 0)))),
    rating: Math.max(0, Math.min(5, Math.floor(Number(input.rating || 0)))),
    flag: normalizeFlagVal(input.flag),
    keywords: String(input.keywords || '').slice(0, 500),
    editJson: String(input.editJson ?? input.edit ?? '').slice(0, 150000),
    camera: String(input.camera || '').slice(0, 120),
    deviceLabel: String(input.deviceLabel || '').slice(0, 80),
    deleted: Boolean(input.deleted),
    parentFolderPath: targetFolder,
    folderCategory: targetFolder,
    updatedAt: serverTimestamp(),
  };

  if (typeof input.thumbUrl === 'string' && input.thumbUrl.trim() && /^https?:\/\//i.test(input.thumbUrl.trim())) {
    fields.thumbUrl = input.thumbUrl.trim().slice(0, 1024);
  }
  if (typeof input.fileUrl === 'string' && input.fileUrl.trim() && /^https?:\/\//i.test(input.fileUrl.trim())) {
    fields.fileUrl = input.fileUrl.trim().slice(0, 1024);
  }
  if (
    typeof input.thumbDataUrl === 'string' &&
    input.thumbDataUrl.startsWith('data:image/') &&
    input.thumbDataUrl.length <= 48000
  ) {
    fields.thumbDataUrl = input.thumbDataUrl;
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        uid,
        cloudId,
        sha,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

async function updateCloudPhotoFolder(cloudIdRaw: string, parentFolderPathRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const cloudId = sanitizeId(cloudIdRaw, 128);
  const targetFolder = cleanStr(parentFolderPathRaw, 160, 'Photos & Edits');
  const docPath = `users/${uid}/cloudPhotos/${cloudId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'cloudPhotos', cloudId), {
      parentFolderPath: targetFolder,
      folderCategory: targetFolder,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

async function upsertCloudFolder(input: { folderId?: string; name: string; path?: string; color?: string }): Promise<string | null> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return null;
  const uid = sanitizeId(user!.uid, 128);
  const name = cleanStr(input.name, 120);
  if (!name) return null;
  const folderPath = cleanStr(input.path || `/${name}`, 160);
  const folderId = sanitizeId(
    input.folderId || `fld_${name.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 48)}_${Date.now().toString(36)}`,
    128
  );
  const docPath = `users/${uid}/cloudFolders/${folderId}`;
  const ref = doc(db, 'users', uid, 'cloudFolders', folderId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name,
        path: folderPath,
        color: cleanStr(input.color || '', 32),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        folderId,
        name,
        path: folderPath,
        color: cleanStr(input.color || '', 32),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return folderId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

async function deleteCloudFolder(folderIdRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const folderId = sanitizeId(folderIdRaw, 128);
  const docPath = `users/${uid}/cloudFolders/${folderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cloudFolders', folderId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function fetchCloudFolders(): Promise<CloudFolderDoc[]> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return [];
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudFolders'),
    where('uid', '==', uid),
    limit(100)
  );
  try {
    const snap = await getDocs(q);
    const list: CloudFolderDoc[] = [];
    snap.forEach((dSnap) => {
      const d = dSnap.data();
      list.push({
        uid: String(d.uid || uid),
        folderId: String(d.folderId || dSnap.id),
        name: String(d.name || ''),
        path: String(d.path || `/${d.name || ''}`),
        color: d.color ? String(d.color) : undefined,
        createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
        updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
      });
    });
    list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudFolders`);
  }
}

function subscribeCloudFolders(cb: (folders: CloudFolderDoc[]) => void): () => void {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return () => {};
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudFolders'),
    where('uid', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudFolderDoc[] = [];
      snap.forEach((dSnap) => {
        const d = dSnap.data();
        list.push({
          uid: String(d.uid || uid),
          folderId: String(d.folderId || dSnap.id),
          name: String(d.name || ''),
          path: String(d.path || `/${d.name || ''}`),
          color: d.color ? String(d.color) : undefined,
          createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
        });
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudFolders`);
    }
  );
}

async function deleteCloudPhotoDoc(cloudIdRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const cloudId = sanitizeId(cloudIdRaw, 128);
  const docPath = `users/${uid}/cloudPhotos/${cloudId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cloudPhotos', cloudId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function fetchCloudPhotos(): Promise<CloudPhotoDoc[]> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return [];
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudPhotos'),
    where('uid', '==', uid),
    limit(500)
  );
  try {
    const snap = await getDocs(q);
    const list: CloudPhotoDoc[] = [];
    snap.forEach((dSnap) => {
      const rec = mapCloudPhoto(dSnap.id, dSnap.data());
      list.push(rec);
    });
    list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudPhotos`);
  }
}

function subscribeCloudPhotos(cb: (photos: CloudPhotoDoc[]) => void): () => void {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return () => {};
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudPhotos'),
    where('uid', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudPhotoDoc[] = [];
      snap.forEach((dSnap) => {
        const rec = mapCloudPhoto(dSnap.id, dSnap.data());
        list.push(rec);
      });
      list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudPhotos`);
    }
  );
}

async function upsertCloudPreset(input: { presetId?: string; name: string; data: any }): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const name = cleanStr(input.name, 80);
  if (!name) return false;
  const presetId = sanitizeId(
    input.presetId || `pre_${name.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 64)}`,
    128
  );
  const dataJson = typeof input.data === 'string' ? input.data : JSON.stringify(input.data || {});
  if (!dataJson || dataJson.length > 100000) return false;

  const docPath = `users/${uid}/cloudPresets/${presetId}`;
  const ref = doc(db, 'users', uid, 'cloudPresets', presetId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name,
        dataJson,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        presetId,
        name,
        dataJson,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

async function deleteCloudPreset(presetIdRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const presetId = sanitizeId(presetIdRaw, 128);
  const docPath = `users/${uid}/cloudPresets/${presetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cloudPresets', presetId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function fetchCloudPresets(): Promise<CloudPresetDoc[]> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return [];
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudPresets'),
    where('uid', '==', uid),
    limit(200)
  );
  try {
    const snap = await getDocs(q);
    const list: CloudPresetDoc[] = [];
    snap.forEach((dSnap) => {
      const d = dSnap.data();
      list.push({
        uid: String(d.uid || uid),
        presetId: String(d.presetId || dSnap.id),
        name: String(d.name || ''),
        dataJson: String(d.dataJson || '{}'),
        createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
        updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
      });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudPresets`);
  }
}

function subscribeCloudPresets(cb: (presets: CloudPresetDoc[]) => void): () => void {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return () => {};
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudPresets'),
    where('uid', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudPresetDoc[] = [];
      snap.forEach((dSnap) => {
        const d = dSnap.data();
        list.push({
          uid: String(d.uid || uid),
          presetId: String(d.presetId || dSnap.id),
          name: String(d.name || ''),
          dataJson: String(d.dataJson || '{}'),
          createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
        });
      });
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudPresets`);
    }
  );
}

async function upsertCloudCollection(input: { collId?: string; name: string; photoCloudIds?: string[] }): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const name = cleanStr(input.name, 80);
  if (!name) return false;
  const collId = sanitizeId(
    input.collId || `col_${name.toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 64)}`,
    128
  );
  const photoCloudIds = Array.isArray(input.photoCloudIds)
    ? input.photoCloudIds.map((x) => sanitizeId(x, 128)).filter(Boolean).slice(0, 5000)
    : [];

  const docPath = `users/${uid}/cloudCollections/${collId}`;
  const ref = doc(db, 'users', uid, 'cloudCollections', collId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name,
        photoCloudIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        collId,
        name,
        photoCloudIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

async function deleteCloudCollection(collIdRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const collId = sanitizeId(collIdRaw, 128);
  const docPath = `users/${uid}/cloudCollections/${collId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cloudCollections', collId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function fetchCloudCollections(): Promise<CloudCollectionDoc[]> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return [];
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudCollections'),
    where('uid', '==', uid),
    limit(200)
  );
  try {
    const snap = await getDocs(q);
    const list: CloudCollectionDoc[] = [];
    snap.forEach((dSnap) => {
      const d = dSnap.data();
      list.push({
        uid: String(d.uid || uid),
        collId: String(d.collId || dSnap.id),
        name: String(d.name || ''),
        photoCloudIds: Array.isArray(d.photoCloudIds) ? d.photoCloudIds.map(String) : [],
        createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
        updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
      });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudCollections`);
  }
}

function subscribeCloudCollections(cb: (cols: CloudCollectionDoc[]) => void): () => void {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return () => {};
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'users', uid, 'cloudCollections'),
    where('uid', '==', uid),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudCollectionDoc[] = [];
      snap.forEach((dSnap) => {
        const d = dSnap.data();
        list.push({
          uid: String(d.uid || uid),
          collId: String(d.collId || dSnap.id),
          name: String(d.name || ''),
          photoCloudIds: Array.isArray(d.photoCloudIds) ? d.photoCloudIds.map(String) : [],
          createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
        });
      });
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `users/${uid}/cloudCollections`);
    }
  );
}

async function upsertCloudShare(input: {
  shareId: string;
  title: string;
  targetType: 'folder' | 'files';
  folderName?: string;
  cloudIds: string[];
  accessMode: 'public' | 'private';
  allowDownload: boolean;
  likedCloudIds?: string[];
  revoked?: boolean;
}): Promise<string | null> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return null;
  const uid = sanitizeId(user!.uid, 128);
  const shareId = sanitizeId(input.shareId, 128);
  const title = cleanStr(input.title, 120, 'Client Photo Delivery');
  const targetType: 'folder' | 'files' = input.targetType === 'folder' ? 'folder' : 'files';
  const folderName = String(input.folderName || '').trim().slice(0, 160);
  const cloudIds = (Array.isArray(input.cloudIds) ? input.cloudIds : [])
    .map((x) => sanitizeId(x, 128))
    .slice(0, 500);
  const likedCloudIds = (Array.isArray(input.likedCloudIds) ? input.likedCloudIds : [])
    .map((x) => sanitizeId(x, 128))
    .slice(0, 500);
  const accessMode: 'public' | 'private' = input.accessMode === 'private' ? 'private' : 'public';
  const allowDownload = Boolean(input.allowDownload);
  const revoked = Boolean(input.revoked);

  const docPath = `cloudShares/${shareId}`;
  const ref = doc(db, 'cloudShares', shareId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title,
        targetType,
        folderName,
        cloudIds,
        accessMode,
        allowDownload,
        likedCloudIds,
        revoked,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        shareId,
        ownerUid: uid,
        title,
        targetType,
        folderName,
        cloudIds,
        accessMode,
        allowDownload,
        likedCloudIds,
        revoked,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}

async function deleteCloudShare(shareIdRaw: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const shareId = sanitizeId(shareIdRaw, 128);
  const docPath = `cloudShares/${shareId}`;
  try {
    await deleteDoc(doc(db, 'cloudShares', shareId));
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function getPublicCloudShare(shareIdRaw: string): Promise<CloudShareDoc | null> {
  const shareId = sanitizeId(shareIdRaw, 128);
  const docPath = `cloudShares/${shareId}`;
  try {
    const snap = await getDoc(doc(db, 'cloudShares', shareId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      shareId: String(d.shareId || snap.id),
      ownerUid: String(d.ownerUid || ''),
      title: String(d.title || 'Client Photo Delivery'),
      targetType: d.targetType === 'folder' ? 'folder' : 'files',
      folderName: String(d.folderName || ''),
      cloudIds: Array.isArray(d.cloudIds) ? d.cloudIds.map(String) : [],
      accessMode: d.accessMode === 'private' ? 'private' : 'public',
      allowDownload: Boolean(d.allowDownload),
      likedCloudIds: Array.isArray(d.likedCloudIds) ? d.likedCloudIds.map(String) : [],
      revoked: Boolean(d.revoked),
      createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
      updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }
}

function subscribeCloudShares(cb: (shares: CloudShareDoc[]) => void): () => void {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return () => {};
  const uid = sanitizeId(user!.uid, 128);
  const q = query(
    collection(db, 'cloudShares'),
    where('ownerUid', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudShareDoc[] = [];
      snap.forEach((dSnap) => {
        const d = dSnap.data();
        list.push({
          shareId: String(d.shareId || dSnap.id),
          ownerUid: String(d.ownerUid || uid),
          title: String(d.title || 'Client Photo Delivery'),
          targetType: d.targetType === 'folder' ? 'folder' : 'files',
          folderName: String(d.folderName || ''),
          cloudIds: Array.isArray(d.cloudIds) ? d.cloudIds.map(String) : [],
          accessMode: d.accessMode === 'private' ? 'private' : 'public',
          allowDownload: Boolean(d.allowDownload),
          likedCloudIds: Array.isArray(d.likedCloudIds) ? d.likedCloudIds.map(String) : [],
          revoked: Boolean(d.revoked),
          createdAt: d.createdAt ? toIsoString(d.createdAt) : new Date().toISOString(),
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : new Date().toISOString(),
        });
      });
      list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      cb(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `cloudShares?ownerUid=${uid}`);
    }
  );
}

// =========================================================================
// Firebase Storage Project Files & Library Binary Sync
// =========================================================================

let cachedStorage: FirebaseStorage | null = null;
function getStorageInstance(): FirebaseStorage {
  return cachedStorage || (cachedStorage = getStorage(getAppInstance()));
}

async function uploadProjectFileToStorage(cloudId: string, fileData: Blob | Uint8Array, ext = 'jpg'): Promise<string> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) throw new Error('Authentication required for storage upload.');
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const cleanExt = cleanStr(ext, 12, 'jpg').toLowerCase();
  const path = `users/${uid}/cloudFiles/${cleanId}.${cleanExt}`;
  const r = storageRef(getStorageInstance(), path);
  await uploadBytes(r, fileData);
  return await getDownloadURL(r);
}

async function getProjectFileUrlFromStorage(cloudId: string, ext = 'jpg'): Promise<string> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) throw new Error('Authentication required for storage download.');
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const cleanExt = cleanStr(ext, 12, 'jpg').toLowerCase();
  const path = `users/${uid}/cloudFiles/${cleanId}.${cleanExt}`;
  const r = storageRef(getStorageInstance(), path);
  return await getDownloadURL(r);
}

async function downloadProjectFileBlob(cloudId: string, ext = 'jpg', directUrl?: string): Promise<Blob> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) throw new Error('Authentication required for storage download.');
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const cleanExt = cleanStr(ext, 12, 'jpg').toLowerCase();
  const path = `users/${uid}/cloudFiles/${cleanId}.${cleanExt}`;
  try {
    return await getBlob(storageRef(getStorageInstance(), path));
  } catch (sdkErr) {
    const url = directUrl || (await getProjectFileUrlFromStorage(cleanId, cleanExt).catch(() => ''));
    if (url) {
      const resp = await fetch(url);
      if (resp.ok) return await resp.blob();
    }
    throw sdkErr;
  }
}

async function deleteProjectFileFromStorage(cloudId: string, ext = 'jpg'): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const cleanExt = cleanStr(ext, 12, 'jpg').toLowerCase();
  const path = `users/${uid}/cloudFiles/${cleanId}.${cleanExt}`;
  try {
    await deleteObject(storageRef(getStorageInstance(), path));
    return true;
  } catch {
    return false;
  }
}

async function uploadCloudThumbToStorage(cloudId: string, thumbData: Blob | Uint8Array): Promise<string> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) throw new Error('Authentication required for thumbnail upload.');
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const path = `users/${uid}/cloudThumbs/${cleanId}.jpg`;
  const r = storageRef(getStorageInstance(), path);
  await uploadBytes(r, thumbData, { contentType: 'image/jpeg' });
  return await getDownloadURL(r);
}

async function getCloudThumbUrlFromStorage(cloudId: string): Promise<string> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) throw new Error('Authentication required for thumbnail download.');
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const path = `users/${uid}/cloudThumbs/${cleanId}.jpg`;
  return await getDownloadURL(storageRef(getStorageInstance(), path));
}

async function deleteCloudThumbFromStorage(cloudId: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!isUserAllowedForFirestore(user)) return false;
  const uid = sanitizeId(user!.uid, 128);
  const cleanId = sanitizeId(cloudId, 128);
  const path = `users/${uid}/cloudThumbs/${cleanId}.jpg`;
  try {
    await deleteObject(storageRef(getStorageInstance(), path));
    return true;
  } catch {
    return false;
  }
}

// =========================================================================
// Backend Synchronization & Bridge Initialization
// =========================================================================

async function syncUserWithBackend(user: User, opts: { recordSignIn?: boolean; isNewAccount?: boolean } = {}) {
  const idToken = await user.getIdToken();
  const provider = detectAuthProvider(user);
  const email = cleanStr(user.email, 254, `${user.uid}@users.photorium.app`).toLowerCase();
  const displayName = cleanStr(user.displayName || email.split('@')[0], 80, 'Studio Photographer');
  const allowFirestore = isUserAllowedForFirestore(user);

  const fallbackDeviceId = await getOrCreatePersistentDeviceId();
  let state: Awaited<ReturnType<typeof syncUserFirestoreState>>;
  if (allowFirestore) {
    state = await syncUserFirestoreState(user, opts);
  } else {
    const nowMs = Date.now();
    const localRec = saveLocalTrialRecord(user.uid, nowMs, nowMs + TRIAL_DURATION_MS, false);
    const startIso = new Date(localRec.startedAtMs).toISOString();
    const endIso = new Date(localRec.endsAtMs).toISOString();
    const isExpired = localRec.expired || nowMs >= localRec.endsAtMs;
    state = {
      profile: { uid: user.uid, email, displayName, role: 'user', authProvider: provider, signInCount: 1, deviceId: fallbackDeviceId },
      billing: {
        uid: user.uid,
        plan: isExpired ? 'expired' : 'trial',
        activePlanId: isExpired ? 'locked' : 'trial_7d',
        provider: 'whop',
        trialStartedAt: startIso,
        trialEndsAt: endIso,
        lastOrderId: undefined,
        whopMembershipId: undefined,
        whopStatus: undefined,
        whopPlanId: undefined,
        whopRenewsAt: undefined,
      },
      orders: [],
      createdNewUser: Boolean(opts.isNewAccount),
      deviceId: fallbackDeviceId,
      deviceTrialBlocked: false,
      trialBlockedReason: '',
    };
  }

  const resolvedDeviceId = state.deviceId || fallbackDeviceId;
  const resp = await fetch('/api/auth/firebase', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Firebase-Token': idToken,
      ...(resolvedDeviceId ? { 'X-Device-Id': resolvedDeviceId } : {}),
    },
    credentials: 'same-origin',
    body: JSON.stringify({
      idToken,
      uid: user.uid,
      email,
      displayName,
      authProvider: provider,
      emailVerified: Boolean(user.emailVerified),
      deviceId: resolvedDeviceId,
      deviceTrialBlocked: Boolean(state.deviceTrialBlocked),
      trialBlockedReason: state.trialBlockedReason || '',
      trialStartedAt: state.billing.trialStartedAt,
      trialEndsAt: state.billing.trialEndsAt,
      plan: state.billing.plan,
      activePlanId: state.billing.activePlanId,
      whopMembershipId: state.billing.whopMembershipId || '',
      orders: state.orders,
    }),
  });
  const backend = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err: any = new Error(backend?.error || `Backend session sync failed (${resp.status}).`);
    err.code = backend?.code || `HTTP_${resp.status}`;
    throw err;
  }

  if (backend?.token) saveSessionToken(String(backend.token));
  if (allowFirestore && backend?.syncedOrder?.orderId && backend?.syncedOrder?.verificationMac) {
    await recordOrderPaidAndUnlock({
      orderId: backend.syncedOrder.orderId,
      planId: normalizePlanId(backend.syncedOrder.planId),
      provider: 'whop',
      mode: backend.syncedOrder.mode === 'sandbox' ? 'sandbox' : 'live',
      externalId: backend.syncedOrder.externalId,
      verificationMac: backend.syncedOrder.verificationMac,
    });
  }

  return { state, backend, ok: true, needsEmailVerification: false };
}

function initBridge() {
  testConnection().catch(() => {});
  getOrCreatePersistentDeviceId().catch(() => '');

  const listeners = new Set<(state: any) => void>();
  let authActionInFlight = false;
  const seenSignInUids = new Set<string>();

  let bridgeState: Record<string, any> = {
    enabled: true,
    ready: false,
    needsEmailVerification: false,
    backendSynced: false,
    backendError: null,
    backendToken: readSessionToken(),
    backendUser: null,
    backendEntitlement: null,
    isOwnerAdmin: false,
    deviceId: cachedDeviceId || null,
    deviceTrialBlocked: false,
    trialBlockedReason: '',
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId,
    user: null,
    billing: null,
    orders: [],
  };

  function notify(backend?: any) {
    listeners.forEach((fn) => {
      try {
        fn(bridgeState);
      } catch {
        // ignore subscriber error
      }
    });
    if (typeof window !== 'undefined' && backend !== undefined) {
      window.dispatchEvent(new CustomEvent('sg:firebase-synced', { detail: { ...bridgeState, backend } }));
    }
  }

  let resolveReady: ((s: any) => void) | null = null;
  const readyPromise = new Promise((res) => {
    resolveReady = res;
  });

  async function applySyncedUser(user: User, synced: Awaited<ReturnType<typeof syncUserWithBackend>>, overrideName?: string) {
    seenSignInUids.add(user.uid);
    const tok = synced?.backend?.token ? String(synced.backend.token) : readSessionToken();
    if (tok) saveSessionToken(tok);
    currentBackendUser = synced?.backend?.user || null;
    const ownerAdmin = await checkIsOwnerAdmin();
    bridgeState = {
      ...bridgeState,
      ready: true,
      needsEmailVerification: false,
      cloudAllowed: isUserAllowedForFirestore(user),
      backendSynced: Boolean(synced?.ok),
      backendError: null,
      backendToken: tok,
      backendUser: synced?.backend?.user || null,
      backendEntitlement: synced?.backend?.entitlement || null,
      isOwnerAdmin: ownerAdmin,
      deviceId: synced?.state?.deviceId || cachedDeviceId || null,
      deviceTrialBlocked: Boolean(synced?.backend?.entitlement?.deviceTrialBlocked || synced?.state?.deviceTrialBlocked),
      trialBlockedReason: String(synced?.backend?.entitlement?.trialBlockedReason || synced?.state?.trialBlockedReason || ''),
      user: {
        uid: user.uid,
        email: user.email,
        displayName: overrideName || user.displayName,
        emailVerified: user.emailVerified,
        cloudAllowed: isUserAllowedForFirestore(user),
        authProvider: detectAuthProvider(user),
      },
      billing: synced?.state?.billing || null,
      orders: synced?.state?.orders || [],
    };
    notify(synced?.backend || null);
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      seenSignInUids.clear();
      cachedAdminUid = '';
      cachedIsAdmin = false;
      currentBackendUser = null;
      saveSessionToken(null);
      bridgeState = {
        ...bridgeState,
        ready: true,
        needsEmailVerification: false,
        cloudAllowed: false,
        backendSynced: false,
        backendError: null,
        backendToken: null,
        backendUser: null,
        backendEntitlement: null,
        isOwnerAdmin: false,
        user: null,
        billing: null,
        orders: [],
      };
      notify(null);
      if (resolveReady) {
        resolveReady(bridgeState);
        resolveReady = null;
      }
      return;
    }

    if (!authActionInFlight) {
      try {
        const isFirst = !seenSignInUids.has(user.uid);
        const synced = await syncUserWithBackend(user, { recordSignIn: isFirst });
        await applySyncedUser(user, synced);
      } catch (err: any) {
        console.error('Firebase sync error:', err);
        const ownerAdmin = await checkIsOwnerAdmin().catch(() => false);
        bridgeState = {
          ...bridgeState,
          ready: true,
          needsEmailVerification: false,
          cloudAllowed: isUserAllowedForFirestore(user),
          backendSynced: false,
          backendError: err?.message || 'Could not sync Firebase session with Photorium server.',
          isOwnerAdmin: ownerAdmin,
          user: {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
            cloudAllowed: isUserAllowedForFirestore(user),
            authProvider: detectAuthProvider(user),
          },
          billing: null,
          orders: [],
        };
        notify(null);
      }
      if (resolveReady) {
        resolveReady(bridgeState);
        resolveReady = null;
      }
    }
  });

  async function signInWithOAuthProvider(providerInstance: AuthProvider, providerLabel: string) {
    authActionInFlight = true;
    try {
      const cred = await signInWithPopup(auth, providerInstance);
      const synced = await syncUserWithBackend(cred.user, { recordSignIn: true });
      await applySyncedUser(cred.user, synced);
      return synced;
    } catch (err: any) {
      const isBackendErr = Boolean(auth.currentUser) && !String(err?.code || '').startsWith('auth/');
      const mapped = mapAuthError(err, providerLabel);
      if (isBackendErr) {
        bridgeState = { ...bridgeState, ready: true, backendSynced: false, backendError: err?.message || mapped.message };
        notify(null);
      }
      const out: any = new Error((isBackendErr && err?.message) || mapped.message);
      out.code = err?.code || mapped.code;
      throw out;
    } finally {
      authActionInFlight = false;
    }
  }

  const api = {
    enabled: true,
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId,
    getState: () => bridgeState,
    getDeviceId: () => cachedDeviceId || null,
    ensureDeviceId: getOrCreatePersistentDeviceId,
    getBackendToken: () => bridgeState.backendToken || readSessionToken(),
    getIdToken: async (forceRefresh = false) => {
      if (!auth.currentUser) return null;
      try {
        return await auth.currentUser.getIdToken(forceRefresh);
      } catch {
        return null;
      }
    },
    waitUntilReady: () => readyPromise,
    subscribe: (fn: (s: any) => void) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    signInWithGoogle: () => signInWithOAuthProvider(googleProvider, 'Google'),
    signInWithFacebook: () => signInWithOAuthProvider(facebookProvider, 'Facebook'),
    signInWithApple: () => signInWithOAuthProvider(appleProvider, 'Apple'),
    signUpWithEmail: async (input: { email: string; password: string; name?: string }) => {
      authActionInFlight = true;
      try {
        const email = cleanStr(input.email, 254).toLowerCase();
        const password = String(input.password || '');
        const name = cleanStr(input.name || email.split('@')[0], 80, 'Studio Photographer');
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name && cred.user.displayName !== name) {
          await updateProfile(cred.user, { displayName: name }).catch(() => {});
        }
        if (!cred.user.emailVerified) {
          sendEmailVerification(cred.user).catch(() => {});
        }
        const synced = await syncUserWithBackend(cred.user, { recordSignIn: true, isNewAccount: true });
        await applySyncedUser(cred.user, synced, name);
        return synced;
      } catch (err: any) {
        const mapped = mapAuthError(err);
        const out: any = new Error(err?.code ? mapped.message : err?.message || mapped.message);
        out.code = err?.code ? mapped.code : err?.code || mapped.code;
        throw out;
      } finally {
        authActionInFlight = false;
      }
    },
    signInWithEmail: async (input: { email: string; password: string }) => {
      authActionInFlight = true;
      try {
        const email = cleanStr(input.email, 254).toLowerCase();
        const password = String(input.password || '');
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const synced = await syncUserWithBackend(cred.user, { recordSignIn: true });
        await applySyncedUser(cred.user, synced);
        return synced;
      } catch (err: any) {
        const mapped = mapAuthError(err);
        const out: any = new Error(err?.code ? mapped.message : err?.message || mapped.message);
        out.code = err?.code ? mapped.code : err?.code || mapped.code;
        throw out;
      } finally {
        authActionInFlight = false;
      }
    },
    resendVerificationEmail: async () => {
      if (!auth.currentUser) throw new Error('No pending account to verify.');
      await sendEmailVerification(auth.currentUser);
      return { ok: true, email: auth.currentUser.email };
    },
    refreshEmailVerification: async () => {
      if (!auth.currentUser) return { ok: false, emailVerified: false };
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) {
        return { ok: false, emailVerified: false, email: auth.currentUser.email };
      }
      const synced = await syncUserWithBackend(auth.currentUser, { recordSignIn: false });
      await applySyncedUser(auth.currentUser, synced);
      return { ok: true, emailVerified: true, synced };
    },
    signOut: async () => {
      seenSignInUids.clear();
      cachedAdminUid = '';
      cachedIsAdmin = false;
      saveSessionToken(null);
      bridgeState = {
        ...bridgeState,
        backendSynced: false,
        backendError: null,
        backendToken: null,
        backendUser: null,
        backendEntitlement: null,
        isOwnerAdmin: false,
      };
      await fbSignOut(auth);
    },
    syncNow: async () => {
      if (!auth.currentUser) return null;
      const synced = await syncUserWithBackend(auth.currentUser, { recordSignIn: false });
      await applySyncedUser(auth.currentUser, synced);
      return synced;
    },
    recordOrderPending,
    recordOrderPaidAndUnlock,
    recordWhopActivation,
    clearWhopActivation,
    recordSubscriptionCanceled,
    trackEvent,
    isOwnerAdmin: isOwnerAdminSync,
    checkIsOwnerAdmin,
    submitVipRequest,
    getMyVipRequest,
    subscribeMyVipRequest,
    subscribeAllVipRequests,
    reviewVipRequest,
    deleteVipRequest,
    grantManualVipInFirebase,
    isCloudAllowed: () => isUserAllowedForFirestore(auth.currentUser),
    upsertCloudPhoto,
    deleteCloudPhoto: deleteCloudPhotoDoc,
    updateCloudPhotoFolder,
    fetchCloudPhotos,
    subscribeCloudPhotos,
    upsertCloudFolder,
    deleteCloudFolder,
    fetchCloudFolders,
    subscribeCloudFolders,
    upsertCloudPreset,
    deleteCloudPreset,
    fetchCloudPresets,
    subscribeCloudPresets,
    upsertCloudCollection,
    deleteCloudCollection,
    fetchCloudCollections,
    subscribeCloudCollections,
    upsertCloudShare,
    deleteCloudShare,
    getPublicCloudShare,
    subscribeCloudShares,
    uploadProjectFileToStorage,
    getProjectFileUrlFromStorage,
    downloadProjectFileBlob,
    deleteProjectFileFromStorage,
    uploadCloudThumbToStorage,
    getCloudThumbUrlFromStorage,
    deleteCloudThumbFromStorage,
  };

  if (typeof window !== 'undefined') {
    (window as any).sgFirebase = api;
  }
  return api;
}

if (typeof window !== 'undefined' && !(window as any).sgFirebase) {
  initBridge();
}
