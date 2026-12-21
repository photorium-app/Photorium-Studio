/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useState } from 'react';
import { Onboarding, type OnboardingCloseOptions, type WorkspaceMode } from './components/Onboarding.tsx';
import { activateWhopFromUrlOnStartup, isGuestMode, setGuestMode } from './services/whopService.ts';

const SEEN_VERSION_KEY = 'sg.lastSeenVersion';
const ONBOARDED_KEY = 'sg.onboardingCompleted';
const DONT_SHOW_ONBOARDING_KEY = 'sg.onboarding.dontShowAgain';
const PROFILE_KEY = 'sg.onboardingProfile.v1';

declare global {
  interface Window {
    __SG_ONBOARDING_ACTIVE__?: boolean;
    __SG_PENDING_ONBOARDING_STEP__?: number | null;
    __PHOTORIUM_VERSION__?: string;
    sgOnboardingReact?: {
      open: (step?: number) => void;
      openComparison: () => void;
      close: () => void;
    };
    sgProceedToAuthFromOnboarding?: (opts?: {
      mode?: 'signin' | 'signup' | 'guest';
      openVip?: boolean;
      keepCurrent?: boolean;
    }) => void;
    sgOnboardingAcademy?: {
      setUiMode?: (mode: WorkspaceMode) => void;
    };
    sgTrack?: (eventName: string, props?: Record<string, unknown>) => void;
  }
}

function getStartupUrlIntent(): { tour: boolean; guest: boolean; auth: 'signin' | 'signup' | '' } {
  try {
    const qs = new URLSearchParams(window.location.search || '');
    const authRaw = qs.get('auth');
    return {
      tour: qs.get('tour') === '1',
      guest: qs.get('guest') === '1',
      auth: authRaw === 'signin' || authRaw === 'signup' ? authRaw : '',
    };
  } catch {
    return { tour: false, guest: false, auth: '' };
  }
}

function hasSavedOnboardingProfile(): boolean {
  try {
    if (localStorage.getItem(DONT_SHOW_ONBOARDING_KEY) === '1') return true;
    if (localStorage.getItem(ONBOARDED_KEY) === '1') return true;
    if (localStorage.getItem(PROFILE_KEY)) return true;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PROFILE_KEY + ':')) return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function readDontShowOnboarding(): boolean {
  try {
    return localStorage.getItem(DONT_SHOW_ONBOARDING_KEY) === '1';
  } catch {
    return false;
  }
}

function readPreferredMode(): WorkspaceMode {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.mode === 'beginner') return 'beginner';
    }
  } catch {
    // ignore
  }
  return 'pro';
}

const initialIntent = typeof window !== 'undefined' ? getStartupUrlIntent() : { tour: false, guest: false, auth: '' as const };
const isAutomationEnv = typeof navigator !== 'undefined' && Boolean(navigator.webdriver);

if (typeof window !== 'undefined') {
  if (initialIntent.guest) {
    setGuestMode(true);
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // ignore
    }
  } else if (initialIntent.auth) {
    setGuestMode(false);
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // ignore
    }
  }
  if (initialIntent.tour || (!isAutomationEnv && !initialIntent.guest && !initialIntent.auth && !isGuestMode() && !hasSavedOnboardingProfile())) {
    window.__SG_ONBOARDING_ACTIVE__ = true;
  } else {
    window.__SG_ONBOARDING_ACTIVE__ = false;
  }
}

export default function App() {
  const [isOpen, setIsOpen] = useState<boolean>(
    () => initialIntent.tour || (!isAutomationEnv && !initialIntent.guest && !initialIntent.auth && !isGuestMode() && !hasSavedOnboardingProfile())
  );
  const [step, setStep] = useState<number>(0);
  const [version, setVersion] = useState<string>(() => window.__PHOTORIUM_VERSION__ || '1.86.6');
  const [isEntitled, setIsEntitled] = useState<boolean>(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() => readPreferredMode());
  const [dontShowDefault, setDontShowDefault] = useState<boolean>(() => readDontShowOnboarding());
  const [whopToast, setWhopToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const handleClose = useCallback(
    (opts: OnboardingCloseOptions = {}) => {
      const chosenMode: WorkspaceMode = opts.preferredMode === 'beginner' ? 'beginner' : 'pro';
      setWorkspaceMode(chosenMode);

      const persistSuppress = typeof opts.dontShowAgain === 'boolean' ? opts.dontShowAgain : dontShowDefault;
      setDontShowDefault(persistSuppress);

      try {
        localStorage.setItem(
          PROFILE_KEY,
          JSON.stringify({ mode: chosenMode, isFirstRun: false, updatedAt: new Date().toISOString() })
        );
        localStorage.setItem(ONBOARDED_KEY, '1');
        localStorage.setItem(SEEN_VERSION_KEY, version);
        if (persistSuppress) {
          localStorage.setItem(DONT_SHOW_ONBOARDING_KEY, '1');
        } else {
          localStorage.removeItem(DONT_SHOW_ONBOARDING_KEY);
        }
      } catch {
        // ignore storage restrictions
      }

      if (opts.mode === 'guest') {
        setGuestMode(true);
      } else if (opts.mode === 'signin' || opts.mode === 'signup') {
        setGuestMode(false);
      }

      if (window.sgOnboardingAcademy?.setUiMode) {
        try {
          window.sgOnboardingAcademy.setUiMode(chosenMode);
        } catch {
          // ignore
        }
      }

      fetch('/api/version/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version,
          onboardingCompleted: true,
          preferredMode: chosenMode,
        }),
      }).catch(() => {});

      window.__SG_ONBOARDING_ACTIVE__ = false;
      setIsOpen(false);

      if (typeof window.sgProceedToAuthFromOnboarding === 'function') {
        window.sgProceedToAuthFromOnboarding({
          mode: opts.mode === 'guest' ? 'guest' : opts.mode === 'signup' ? 'signup' : 'signin',
          openVip: Boolean(opts.openVip),
        });
      }

      if (typeof window.sgTrack === 'function') {
        window.sgTrack('onboarding_tour_complete', {
          action: opts.openVip ? 'vip' : opts.mode || 'guest',
          preferredMode: chosenMode,
          skipped: Boolean(opts.skipped),
          dontShowAgain: persistSuppress,
        });
      }
    },
    [version, dontShowDefault]
  );

  useEffect(() => {
    const fallback = document.getElementById('sg-first-run-tour-fallback');
    if (fallback) fallback.hidden = true;

    window.sgOnboardingReact = {
      open: (nextStep = 0) => {
        setStep(Math.max(0, Math.min(2, nextStep)));
        setDontShowDefault(readDontShowOnboarding());
        window.__SG_ONBOARDING_ACTIVE__ = true;
        setIsOpen(true);
      },
      openComparison: () => {
        setStep(1);
        setDontShowDefault(readDontShowOnboarding());
        window.__SG_ONBOARDING_ACTIVE__ = true;
        setIsOpen(true);
      },
      close: () => handleClose({ mode: 'guest', skipped: true }),
    };

    if (typeof window.__SG_PENDING_ONBOARDING_STEP__ === 'number') {
      const queuedStep = Math.max(0, Math.min(2, window.__SG_PENDING_ONBOARDING_STEP__));
      window.__SG_PENDING_ONBOARDING_STEP__ = null;
      setStep(queuedStep);
      setIsOpen(true);
    }

    if (initialIntent.guest && typeof window.sgProceedToAuthFromOnboarding === 'function') {
      window.sgProceedToAuthFromOnboarding({ mode: 'guest' });
    } else if (initialIntent.auth && typeof window.sgProceedToAuthFromOnboarding === 'function') {
      window.sgProceedToAuthFromOnboarding({ mode: initialIntent.auth });
    }

    const onOpenEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ step?: number }>)?.detail;
      setStep(Math.max(0, Math.min(2, Number(detail?.step) || 0)));
      setDontShowDefault(readDontShowOnboarding());
      window.__SG_ONBOARDING_ACTIVE__ = true;
      setIsOpen(true);
    };
    const onCloseEvent = () => {
      window.__SG_ONBOARDING_ACTIVE__ = false;
      setIsOpen(false);
    };
    const onUnlocked = (ev: Event) => {
      const ent = (ev as CustomEvent<{ entitlement?: { entitled?: boolean } }>)?.detail?.entitlement;
      if (ent && typeof ent.entitled === 'boolean') setIsEntitled(ent.entitled);
      else setIsEntitled(true);
    };
    const onEntUpdated = (ev: Event) => {
      const ent = (ev as CustomEvent<{ entitlement?: { entitled?: boolean } }>)?.detail?.entitlement;
      if (ent && typeof ent.entitled === 'boolean') setIsEntitled(ent.entitled);
    };

    window.addEventListener('sg:open-onboarding', onOpenEvent);
    window.addEventListener('sg:close-onboarding', onCloseEvent);
    window.addEventListener('sg:studio-unlocked', onUnlocked);
    window.addEventListener('sg:entitlement-updated', onEntUpdated);

    fetch('/api/version/releases', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.currentVersion) setVersion(String(j.currentVersion));
      })
      .catch(() => {});

    fetch('/api/version/seen', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.authenticated && s.onboardingCompleted && !initialIntent.tour) {
          window.__SG_ONBOARDING_ACTIVE__ = false;
          setIsOpen(false);
          if (typeof window.sgProceedToAuthFromOnboarding === 'function') {
            window.sgProceedToAuthFromOnboarding({ keepCurrent: true });
          }
        }
      })
      .catch(() => {});

    let toastTimer: ReturnType<typeof setTimeout> | null = null;
    const showToast = (kind: 'success' | 'error', message: string) => {
      setWhopToast({ kind, message });
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => setWhopToast(null), 5500);
    };

    void activateWhopFromUrlOnStartup()
      .then((res) => {
        if (!res) return;
        if (res.valid) {
          setIsEntitled(true);
          showToast('success', 'Whop Membership Activated!');
        } else {
          showToast('error', res.error || 'Could not verify Whop membership from URL.');
        }
      })
      .catch(() => {});

    return () => {
      if (toastTimer) clearTimeout(toastTimer);
      window.removeEventListener('sg:open-onboarding', onOpenEvent);
      window.removeEventListener('sg:close-onboarding', onCloseEvent);
      window.removeEventListener('sg:studio-unlocked', onUnlocked);
      window.removeEventListener('sg:entitlement-updated', onEntUpdated);
    };
  }, [handleClose]);

  return (
    <>
      {whopToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-[2147483200] flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-2xl backdrop-blur-md transition-all ${
            whopToast.kind === 'success'
              ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-100'
              : 'border-rose-400/50 bg-rose-950/90 text-rose-100'
          }`}
        >
          <span>{whopToast.message}</span>
          <button
            type="button"
            onClick={() => setWhopToast(null)}
            aria-label="Dismiss notification"
            className="rounded-md px-1.5 py-0.5 text-xs opacity-75 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}
      <Onboarding
        isOpen={isOpen}
        initialStep={step}
        currentVersion={version}
        isEntitled={isEntitled}
        initialWorkspaceMode={workspaceMode}
        initialDontShowAgain={dontShowDefault}
        onClose={handleClose}
      />
    </>
  );
}
