// Frontend Whop subscription, checkout & verification service for Photorium.
// Strict rule: never store or reference secret API credentials on the client.
// Membership verification calls our public Cloudflare Worker endpoint directly.

export interface WhopPlan {
  id: 'pro_monthly' | 'pro_annual';
  name: string;
  priceCents: number;
  interval: 'month' | 'year';
  intervalLabel: string;
  savingsBadge?: string;
  checkoutUrl: string;
  features: string[];
}

export interface WhopMembershipRecord {
  membershipId: string;
  status: string;
  planId: string | null;
  renewsAt: string | number | null;
  verifiedAt: number;
}

export interface WhopVerifyResponse {
  valid: boolean;
  status: string;
  planId?: string | null;
  renewsAt?: string | number | null;
  error?: string;
  message?: string;
}

export const WHOP_CHECKOUT_URL = 'https://whop.com/photorium-2/photorium-subscription/';
export const WHOP_VERIFY_ENDPOINT = 'https://photorium-verify.kiroemad374.workers.dev';
export const WHOP_SUPPORT_EMAIL = 'photorium.app.help@gmail.com';
export const WHOP_GRANDFATHER_NOTICE =
  'Existing active subscribers receive a permanent 50% discount on any future price increases.';

export const WHOP_STORAGE_KEY = 'sg.whop.membership';
export const OFFLINE_LIBRARY_MODE_KEY = 'sg.offline.library.mode';
export const GUEST_MODE_KEY = 'sg.guest.mode.v1';

export const WHOP_PLANS: WhopPlan[] = [
  {
    id: 'pro_monthly',
    name: 'Monthly Plan',
    priceCents: 1000,
    interval: 'month',
    intervalLabel: '$10/month',
    checkoutUrl: WHOP_CHECKOUT_URL,
    features: [
      'Full RAW & WebGPU Develop Studio',
      'AI Chat, Denoise, Smart Select & Object Eraser',
      '10 GB Cloud Sync & Multi-Device Catalog',
      'Priority Support via photorium.app.help@gmail.com',
    ],
  },
  {
    id: 'pro_annual',
    name: 'Annual Plan',
    priceCents: 10000,
    interval: 'year',
    intervalLabel: '$100/year',
    savingsBadge: 'Save $20/yr',
    checkoutUrl: WHOP_CHECKOUT_URL,
    features: [
      'Everything in Monthly Plan (Save $20/yr)',
      '10 GB Cloud Sync & Cross-Device Versioning',
      'Grandfathered 50% rate-increase protection',
      'Priority Studio Updates & Support',
    ],
  },
];

export function getWhopVerifyEndpoint(): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    const configured = meta?.env?.VITE_WHOP_VERIFY_URL;
    if (configured && /^https:\/\//i.test(configured.trim())) {
      return configured.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore when evaluated outside Vite ESM environment
  }
  return WHOP_VERIFY_ENDPOINT;
}

export function isValidMembershipIdFormat(membershipId: string): boolean {
  return /^mem_[A-Za-z0-9_-]{3,128}$/.test(String(membershipId || '').trim());
}

export function getStoredWhopMembership(): WhopMembershipRecord | null {
  try {
    const raw = window.localStorage.getItem(WHOP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WhopMembershipRecord;
    if (!parsed || !isValidMembershipIdFormat(parsed.membershipId)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredWhopMembership(record: WhopMembershipRecord | null): void {
  try {
    if (!record) {
      window.localStorage.removeItem(WHOP_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(WHOP_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota issues
  }
}

export function isOfflineLibraryMode(): boolean {
  try {
    return window.localStorage.getItem(OFFLINE_LIBRARY_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOfflineLibraryMode(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(OFFLINE_LIBRARY_MODE_KEY, '1');
    } else {
      window.localStorage.removeItem(OFFLINE_LIBRARY_MODE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function isGuestMode(): boolean {
  try {
    return window.localStorage.getItem(GUEST_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGuestMode(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(GUEST_MODE_KEY, '1');
      document.cookie = 'sg_guest=1; path=/; SameSite=Lax';
    } else {
      window.localStorage.removeItem(GUEST_MODE_KEY);
      document.cookie = 'sg_guest=; path=/; Max-Age=0; SameSite=Lax';
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Opens Whop checkout in a new tab / external browser window so it works cleanly
 * across Web, Tauri desktop shells, and Capacitor mobile WebViews without custom domains.
 */
export function openWhopCheckout(_planId?: string): string {
  const url = WHOP_CHECKOUT_URL;
  try {
    const desktopWin = window as unknown as {
      __PHOTORIUM_DESKTOP__?: { openExternal?: (u: string) => Promise<boolean> };
      __TAURI__?: { shell?: { open?: (u: string) => Promise<void> } };
    };
    if (desktopWin.__PHOTORIUM_DESKTOP__?.openExternal) {
      void desktopWin.__PHOTORIUM_DESKTOP__.openExternal(url);
      return url;
    }
    if (desktopWin.__TAURI__?.shell?.open) {
      void desktopWin.__TAURI__.shell.open(url);
      return url;
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      try {
        anchor.remove();
      } catch {
        // Ignore cleanup failure
      }
    }, 100);
  } catch {
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      window.location.href = url;
    }
  }
  return url;
}

export async function verifyWhopMembership(rawMembershipId: string): Promise<WhopVerifyResponse> {
  const membershipId = String(rawMembershipId || '').trim();
  if (!isValidMembershipIdFormat(membershipId)) {
    return {
      valid: false,
      status: 'invalid',
      error: 'Membership ID must start with "mem_" (for example: mem_xxxxxxxx).',
    };
  }

  const endpoint = getWhopVerifyEndpoint();
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ membershipId }),
    });
  } catch {
    return {
      valid: false,
      status: 'network_error',
      error: 'Unable to reach Whop verification service. Check your connection and try again.',
    };
  }

  let rawData: Partial<WhopVerifyResponse> | null = null;
  try {
    rawData = (await res.json()) as Partial<WhopVerifyResponse>;
  } catch {
    rawData = null;
  }

  if (!rawData) {
    return {
      valid: false,
      status: res.ok ? 'invalid' : 'error',
      error: res.ok
        ? 'Invalid response from verification server.'
        : `Verification service returned HTTP ${res.status}. Please try again.`,
    };
  }

  const status = String(rawData.status || (rawData.valid ? 'active' : 'invalid')).toLowerCase();
  const errMsg = rawData.error || rawData.message;

  if (!res.ok || rawData.valid !== true) {
    return {
      valid: false,
      status,
      planId: rawData.planId ?? null,
      renewsAt: rawData.renewsAt ?? null,
      error:
        errMsg ||
        (status === 'invalid' || status === 'not_found'
          ? 'Whop Membership ID was not found or is inactive.'
          : `Membership status "${status}" is not active.`),
    };
  }

  const record: WhopMembershipRecord = {
    membershipId,
    status: status || 'active',
    planId: rawData.planId ?? null,
    renewsAt: rawData.renewsAt ?? null,
    verifiedAt: Date.now(),
  };
  saveStoredWhopMembership(record);
  setOfflineLibraryMode(false);
  setGuestMode(false);

  // Sync verified membership into Firebase Firestore user profile if signed in
  try {
    const fb = (window as unknown as {
      sgFirebase?: {
        recordWhopActivation?: (info: WhopMembershipRecord) => Promise<void>;
      };
    }).sgFirebase;
    if (fb?.recordWhopActivation) {
      await fb.recordWhopActivation(record);
    }
  } catch {
    // Non-fatal: localStorage already persisted the verified membership
  }

  return {
    valid: true,
    status: record.status,
    planId: record.planId,
    renewsAt: record.renewsAt,
  };
}

export async function silentReverifyWhopMembership(): Promise<WhopVerifyResponse | null> {
  let stored = getStoredWhopMembership();

  // If local storage is empty on a fresh device, check if Firebase user profile holds a mem_... ID
  if (!stored) {
    try {
      const fb = (window as unknown as {
        sgFirebase?: {
          getState?: () => { billing?: { whopMembershipId?: string; whopStatus?: string; whopPlanId?: string; whopRenewsAt?: string } };
        };
      }).sgFirebase;
      const fbId = fb?.getState?.()?.billing?.whopMembershipId;
      if (fbId && isValidMembershipIdFormat(fbId)) {
        stored = {
          membershipId: fbId.trim(),
          status: fb?.getState?.()?.billing?.whopStatus || 'active',
          planId: fb?.getState?.()?.billing?.whopPlanId ?? null,
          renewsAt: fb?.getState?.()?.billing?.whopRenewsAt ?? null,
          verifiedAt: 0,
        };
      }
    } catch {
      // Ignore profile lookup errors
    }
  }

  if (!stored || !stored.membershipId) return null;

  try {
    const res = await verifyWhopMembership(stored.membershipId);
    if (res.status === 'network_error') {
      // Preserve stored entitlement temporarily while device is offline
      return {
        valid: true,
        status: stored.status || 'active',
        planId: stored.planId,
        renewsAt: stored.renewsAt,
      };
    }
    if (!res.valid) {
      saveStoredWhopMembership(null);
      try {
        const fb = (window as unknown as {
          sgFirebase?: {
            clearWhopActivation?: (status?: string) => Promise<void>;
          };
        }).sgFirebase;
        if (fb?.clearWhopActivation) {
          await fb.clearWhopActivation(res.status);
        }
      } catch {
        // Non-fatal
      }
    }
    return res;
  } catch {
    return null;
  }
}

export function extractWhopMembershipIdFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(String(search || ''));
    const candidate = (params.get('membership_id') || params.get('mem_id') || '').trim();
    if (!candidate.startsWith('mem_') || !isValidMembershipIdFormat(candidate)) {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

export function cleanWhopMembershipParamsFromUrl(): void {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    const hadMembershipId = url.searchParams.has('membership_id');
    const hadMemId = url.searchParams.has('mem_id');
    if (!hadMembershipId && !hadMemId) return;
    url.searchParams.delete('membership_id');
    url.searchParams.delete('mem_id');
    const nextSearch = url.searchParams.toString();
    const cleanUrl = url.pathname + (nextSearch ? `?${nextSearch}` : '') + url.hash;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    // Ignore history API restrictions
  }
}

let pendingUrlActivationPromise: Promise<(WhopVerifyResponse & { membershipId?: string }) | null> | null = null;
let lastUrlActivationMembershipId = '';

export async function activateWhopFromUrlOnStartup(): Promise<(WhopVerifyResponse & { membershipId?: string }) | null> {
  if (typeof window === 'undefined') return null;
  const membershipId = extractWhopMembershipIdFromSearch(window.location.search || '');
  if (!membershipId) return null;

  if (pendingUrlActivationPromise && lastUrlActivationMembershipId === membershipId) {
    return pendingUrlActivationPromise;
  }

  lastUrlActivationMembershipId = membershipId;
  pendingUrlActivationPromise = (async () => {
    const res = await verifyWhopMembership(membershipId);
    if (res.valid) {
      cleanWhopMembershipParamsFromUrl();
      try {
        window.dispatchEvent(
          new CustomEvent('sg:whop-url-activated', {
            detail: { membershipId, ...res },
          }),
        );
      } catch {
        // Ignore event dispatch failure
      }
      const win = window as unknown as {
        sgRefreshEntitlement?: () => Promise<unknown>;
        sgRefreshBilling?: () => Promise<unknown>;
      };
      try {
        await win.sgRefreshEntitlement?.();
        await win.sgRefreshBilling?.();
      } catch {
        // Non-fatal UI refresh error
      }
    }
    return { ...res, membershipId };
  })();

  return pendingUrlActivationPromise;
}

export function clearStoredWhopMembership(): void {
  saveStoredWhopMembership(null);
}

export const whopService = {
  WHOP_CHECKOUT_URL,
  WHOP_VERIFY_ENDPOINT,
  WHOP_SUPPORT_EMAIL,
  WHOP_GRANDFATHER_NOTICE,
  WHOP_PLANS,
  getWhopVerifyEndpoint,
  isValidMembershipIdFormat,
  extractWhopMembershipIdFromSearch,
  cleanWhopMembershipParamsFromUrl,
  activateWhopFromUrlOnStartup,
  getStoredWhopMembership,
  saveStoredWhopMembership,
  clearStoredWhopMembership,
  isOfflineLibraryMode,
  setOfflineLibraryMode,
  isGuestMode,
  setGuestMode,
  openWhopCheckout,
  verifyWhopMembership,
  silentReverifyWhopMembership,
};

if (typeof window !== 'undefined') {
  (window as unknown as { sgWhopService?: typeof whopService }).sgWhopService = whopService;
}

export default whopService;
