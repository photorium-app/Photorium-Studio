/**
 * Photorium Unified State Bridge (Phase C)
 * Exposes window.sgState and binds legacy script globals (V, sgRuntime, sgFirebase)
 * into a single reactive event-driven state container with zero breaking changes.
 */

(function () {
  'use strict';

  const listeners = new Set();
  let state = {
    runtime: {
      platform: 'web',
      mode: 'full_downloadable',
      version: '1.6.0',
      isNative: false,
    },
    compute: {
      mode: 'gpu',
      gpuAvailable: true,
      activeRenderer: 'WebGL2',
      fps: 60,
    },
    auth: {
      authenticated: false,
      uid: null,
      email: null,
      plan: 'trial',
      isVip: false,
      isOwnerAdmin: false,
      entitled: true,
    },
    workspace: {
      activeTab: 'develop',
      viewMode: 'essential',
      activeModal: null,
      splitCompare: false,
    },
    photo: {
      activeId: null,
      filename: null,
      width: 0,
      height: 0,
      isRaw: false,
      historyIndex: 0,
    },
  };

  function notify(prev) {
    listeners.forEach((fn) => {
      try {
        fn(state, prev);
      } catch (err) {
        console.error('[UnifiedState] listener error:', err);
      }
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sg:state-changed', { detail: { state, prev } }));
    }
  }

  function setState(patch) {
    const prev = Object.assign({}, state);
    state = {
      ...prev,
      ...patch,
      runtime: { ...prev.runtime, ...(patch.runtime || {}) },
      compute: { ...prev.compute, ...(patch.compute || {}) },
      auth: { ...prev.auth, ...(patch.auth || {}) },
      workspace: { ...prev.workspace, ...(patch.workspace || {}) },
      photo: { ...prev.photo, ...(patch.photo || {}) },
    };
    notify(prev);
  }

  // Auto-sync with existing modules
  function initAutoSync() {
    if (window.sgRuntime) {
      setState({
        runtime: {
          platform: window.sgRuntime.platform || 'web',
          mode: window.sgRuntime.mode || 'full_downloadable',
          isNative: Boolean(window.sgRuntime.isNative),
          version: '1.6.0',
        },
      });
    }

    // Compute mode from localStorage
    const savedEngine = localStorage.getItem('sg.compute.engine') || 'gpu';
    setState({ compute: { mode: savedEngine, gpuAvailable: true, activeRenderer: 'WebGL2', fps: 60 } });

    // Listen for Firebase sync event
    window.addEventListener('sg:firebase-synced', (e) => {
      const d = e.detail || {};
      setState({
        auth: {
          authenticated: Boolean(d.user),
          uid: d.user?.uid || null,
          email: d.user?.email || null,
          plan: d.billing?.plan || 'trial',
          isVip: Boolean(d.isVip),
          isOwnerAdmin: Boolean(d.isOwnerAdmin),
          entitled: Boolean(d.backendEntitlement?.entitled ?? true),
        },
      });
    });

    // Listen for tab changes
    const tL = document.getElementById('tL');
    const tD = document.getElementById('tD');
    if (tL) tL.addEventListener('click', () => setState({ workspace: { activeTab: 'library' } }));
    if (tD) tD.addEventListener('click', () => setState({ workspace: { activeTab: 'develop' } }));
  }

  const api = {
    getState: () => state,
    setState,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    select: (selector, onChange) => {
      let currentVal = selector(state);
      return api.subscribe((nextState, prevState) => {
        const nextVal = selector(nextState);
        if (nextVal !== currentVal) {
          const old = currentVal;
          currentVal = nextVal;
          onChange(nextVal, old);
        }
      });
    },
  };

  window.sgState = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAutoSync);
  } else {
    setTimeout(initAutoSync, 100);
  }
})();
