/**
 * Photorium Unified Reactive State Hub (Phase C)
 * Centralizes cross-module state across Develop, Library, Shaders, Billing,
 * and Native Bridges with typed selectors and change notifications.
 */

export type ComputeEngineMode = 'gpu' | 'cpu' | 'hybrid';
export type WorkspaceViewMode = 'essential' | 'pro';
export type NativePlatform = 'electron' | 'tauri' | 'capacitor' | 'pwa' | 'web';
export type RuntimeGateMode = 'full_downloadable' | 'web_lightweight';

export interface PhotoriumState {
  runtime: {
    platform: NativePlatform;
    mode: RuntimeGateMode;
    version: string;
    isNative: boolean;
  };
  compute: {
    mode: ComputeEngineMode;
    gpuAvailable: boolean;
    activeRenderer: string;
    fps: number;
  };
  auth: {
    authenticated: boolean;
    uid: string | null;
    email: string | null;
    plan: 'trial' | 'pro' | 'expired' | 'canceled' | 'lifetime_vip';
    isVip: boolean;
    isOwnerAdmin: boolean;
    entitled: boolean;
  };
  workspace: {
    activeTab: 'library' | 'develop';
    viewMode: WorkspaceViewMode;
    activeModal: string | null;
    splitCompare: boolean;
  };
  photo: {
    activeId: string | null;
    filename: string | null;
    width: number;
    height: number;
    isRaw: boolean;
    historyIndex: number;
    historyLength: number;
  };
}

export type StateListener = (state: PhotoriumState, prev: PhotoriumState) => void;

class ReactiveStore {
  private state: PhotoriumState;
  private listeners: Set<StateListener> = new Set();

  constructor(initialState?: Partial<PhotoriumState>) {
    this.state = {
      runtime: {
        platform: 'web',
        mode: 'full_downloadable',
        version: '1.6.0',
        isNative: false,
        ...initialState?.runtime,
      },
      compute: {
        mode: 'gpu',
        gpuAvailable: true,
        activeRenderer: 'WebGL2',
        fps: 60,
        ...initialState?.compute,
      },
      auth: {
        authenticated: false,
        uid: null,
        email: null,
        plan: 'trial',
        isVip: false,
        isOwnerAdmin: false,
        entitled: true,
        ...initialState?.auth,
      },
      workspace: {
        activeTab: 'develop',
        viewMode: 'essential',
        activeModal: null,
        splitCompare: false,
        ...initialState?.workspace,
      },
      photo: {
        activeId: null,
        filename: null,
        width: 0,
        height: 0,
        isRaw: false,
        historyIndex: 0,
        historyLength: 0,
        ...initialState?.photo,
      },
    };
  }

  public getState(): PhotoriumState {
    return this.state;
  }

  public setState(updater: Partial<PhotoriumState> | ((prev: PhotoriumState) => Partial<PhotoriumState>)): void {
    const prev = this.state;
    const patch = typeof updater === 'function' ? updater(prev) : updater;
    this.state = {
      ...prev,
      ...patch,
      runtime: { ...prev.runtime, ...patch.runtime },
      compute: { ...prev.compute, ...patch.compute },
      auth: { ...prev.auth, ...patch.auth },
      workspace: { ...prev.workspace, ...patch.workspace },
      photo: { ...prev.photo, ...patch.photo },
    };

    this.listeners.forEach((fn) => {
      try {
        fn(this.state, prev);
      } catch (err) {
        console.error('[ReactiveStore] Listener error:', err);
      }
    });
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public select<T>(selector: (state: PhotoriumState) => T, onChange: (val: T, prevVal: T) => void): () => void {
    let currentVal = selector(this.state);
    return this.subscribe((state) => {
      const nextVal = selector(state);
      if (nextVal !== currentVal) {
        const oldVal = currentVal;
        currentVal = nextVal;
        onChange(nextVal, oldVal);
      }
    });
  }
}

export const photoriumStore = new ReactiveStore();
