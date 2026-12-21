export type NativeShellKind = 'electron' | 'tauri' | 'capacitor' | 'pwa' | 'web';
export type RuntimeExperienceMode = 'full_downloadable' | 'web_lightweight';

export interface PhotoriumRuntimeStatus {
  shell: NativeShellKind;
  isNativeApp: boolean;
  mode: RuntimeExperienceMode;
  previewSimulated: boolean;
  version: string;
}

declare global {
  interface Window {
    __PHOTORIUM_DESKTOP__?: {
      isNativeElectron?: boolean;
      shell?: string;
      platform?: string;
      arch?: string;
      openExternal?: (url: string) => Promise<boolean>;
      getAppInfo?: () => Promise<Record<string, unknown>>;
    };
    __TAURI__?: Record<string, unknown>;
    __TAURI_INTERNALS__?: Record<string, unknown>;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
    sgRuntime?: {
      getStatus: () => PhotoriumRuntimeStatus;
      setPreviewMode: (mode: RuntimeExperienceMode) => PhotoriumRuntimeStatus;
      gateFeature: (featureKey: string, onProceed: () => void) => boolean;
      checkForUpdates: () => Promise<Record<string, unknown> | null>;
    };
  }
}

export function detectNativeShell(): NativeShellKind {
  if (typeof window === 'undefined') return 'web';
  if (window.__PHOTORIUM_DESKTOP__?.isNativeElectron) return 'electron';
  if (window.__TAURI_INTERNALS__ || window.__TAURI__) return 'tauri';
  if (window.Capacitor?.isNativePlatform?.()) return 'capacitor';
  try {
    if (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true) {
      return 'pwa';
    }
  } catch {
    // ignore media query error
  }
  return 'web';
}

export function getRuntimeStatus(): PhotoriumRuntimeStatus {
  if (typeof window !== 'undefined' && window.sgRuntime) {
    return window.sgRuntime.getStatus();
  }
  const shell = detectNativeShell();
  const isNativeApp = shell === 'electron' || shell === 'tauri' || shell === 'capacitor';
  let mode: RuntimeExperienceMode = 'full_downloadable';
  if (!isNativeApp && typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('sg.runtime.previewMode');
      if (saved === 'web_lightweight') mode = 'web_lightweight';
    } catch {
      // ignore storage failure
    }
  }
  return {
    shell,
    isNativeApp,
    mode,
    previewSimulated: !isNativeApp,
    version: (typeof window !== 'undefined' && (window as any).__PHOTORIUM_VERSION__) || '1.86.6',
  };
}
