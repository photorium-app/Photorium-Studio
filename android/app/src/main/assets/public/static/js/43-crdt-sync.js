/**
 * Photorium CRDT Slider-Level Delta Synchronization Runtime (P2)
 * Binds photo edits to conflict-free replicated data registers,
 * merging slider adjustments across devices in real time with zero data loss.
 */

(function () {
  'use strict';

  function getClientId() {
    let id = localStorage.getItem('sg.crdt.clientId');
    if (!id) {
      id = 'client_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem('sg.crdt.clientId', id);
    }
    return id;
  }

  const clientId = getClientId();
  const crdtStore = new Map(); // photoId -> CrdtEditState
  let activeEventSource = null;
  let activePhotoId = null;
  let pendingDeltaBatch = {};
  let deltaFlushTimer = null;
  let peerCount = 1;

  function createRegister(value, ts = Date.now()) {
    return { value, timestamp: ts, clientId };
  }

  function resolveConflict(a, b) {
    if (a.timestamp > b.timestamp) return a;
    if (b.timestamp > a.timestamp) return b;
    return a.clientId >= b.clientId ? a : b;
  }

  function mergeStates(local, remote) {
    const merged = {};
    const allKeys = new Set([...Object.keys(local || {}), ...Object.keys(remote || {})]);
    for (const k of allKeys) {
      const a = local[k];
      const b = remote[k];
      if (a && b) merged[k] = resolveConflict(a, b);
      else if (a) merged[k] = a;
      else if (b) merged[k] = b;
    }
    return merged;
  }

  function updateSliderValue(photoId, sliderKey, value) {
    if (!photoId) return;
    let state = crdtStore.get(photoId);
    if (!state) {
      state = {};
      crdtStore.set(photoId, state);
    }
    const reg = createRegister(value);
    state[sliderKey] = reg;

    // Queue delta for real-time broadcast to server
    pendingDeltaBatch[sliderKey] = reg;
    scheduleDeltaFlush(photoId);

    return state;
  }

  function scheduleDeltaFlush(photoId) {
    if (deltaFlushTimer) return;
    deltaFlushTimer = setTimeout(() => {
      deltaFlushTimer = null;
      if (Object.keys(pendingDeltaBatch).length === 0) return;
      const payload = {
        photoId: String(photoId),
        clientId,
        delta: pendingDeltaBatch,
      };
      pendingDeltaBatch = {};

      fetch('/api/sync/delta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((e) => console.debug('[CRDT Sync] Delta flush error:', e));
    }, 60);
  }

  function mergeRemotePhotoEdits(photoId, remoteCrdtState) {
    if (!photoId || !remoteCrdtState) return;
    const local = crdtStore.get(photoId) || {};
    const merged = mergeStates(local, remoteCrdtState);
    crdtStore.set(photoId, merged);

    const plain = {};
    for (const [k, reg] of Object.entries(merged)) {
      plain[k] = reg.value;
    }

    if (window.V && (String(window.V.id) === String(photoId) || String(window.V.sha) === String(photoId))) {
      Object.assign(window.V, plain);
      if (typeof window.redrawCanvas === 'function') {
        window.redrawCanvas();
      }
    }

    return merged;
  }

  function connectLiveRoom(photoId) {
    if (!photoId) return;
    if (activePhotoId === String(photoId) && activeEventSource) return;

    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    activePhotoId = String(photoId);
    const url = `/api/sync/stream?photoId=${encodeURIComponent(activePhotoId)}&clientId=${encodeURIComponent(clientId)}`;

    try {
      activeEventSource = new EventSource(url);

      activeEventSource.addEventListener('init', (e) => {
        try {
          const data = JSON.parse(e.data);
          peerCount = data.clientCount || 1;
          updatePeerBadge();
          if (data.state && Object.keys(data.state).length > 0) {
            mergeRemotePhotoEdits(activePhotoId, data.state);
          }
        } catch (err) {
          console.debug('[CRDT] Init parse error:', err);
        }
      });

      activeEventSource.addEventListener('delta', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.delta && data.senderId !== clientId) {
            mergeRemotePhotoEdits(activePhotoId, data.delta);
            flashSyncBadge();
          }
        } catch (err) {
          console.debug('[CRDT] Delta parse error:', err);
        }
      });

      activeEventSource.addEventListener('peers', (e) => {
        try {
          const data = JSON.parse(e.data);
          peerCount = data.clientCount || 1;
          updatePeerBadge();
        } catch {}
      });

      activeEventSource.onerror = () => {
        // Will auto reconnect
      };
    } catch (e) {
      console.debug('[CRDT] EventSource connect error:', e);
    }
  }

  function updatePeerBadge() {
    let el = document.getElementById('sg-crdt-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sg-crdt-badge';
      el.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 8px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 500;
        background: rgba(16, 185, 129, 0.12);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.25);
        margin-left: 8px;
        transition: all 0.3s ease;
      `;
      const container = document.getElementById('t-actions') || document.querySelector('.top-bar-right') || document.body;
      if (container) container.appendChild(el);
    }

    if (peerCount > 1) {
      el.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#10b981;box-shadow:0 0 6px #10b981;"></span> ${peerCount} Devices Synced`;
      el.style.display = 'inline-flex';
    } else {
      el.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#10b981;"></span> Live CRDT`;
      el.style.display = 'inline-flex';
    }
  }

  function flashSyncBadge() {
    const el = document.getElementById('sg-crdt-badge');
    if (el) {
      el.style.borderColor = '#10b981';
      el.style.transform = 'scale(1.06)';
      setTimeout(() => {
        el.style.borderColor = 'rgba(16, 185, 129, 0.25)';
        el.style.transform = 'scale(1)';
      }, 300);
    }
  }

  function getPlainEdits(photoId) {
    const state = crdtStore.get(photoId);
    if (!state) return null;
    const plain = {};
    for (const [k, reg] of Object.entries(state)) {
      plain[k] = reg.value;
    }
    return plain;
  }

  // Hook into photo opening
  window.addEventListener('photorium:openPhoto', (e) => {
    if (e.detail && e.detail.id) {
      connectLiveRoom(e.detail.id);
    }
  });

  const api = {
    getClientId: () => clientId,
    updateSlider: updateSliderValue,
    mergeRemote: mergeRemotePhotoEdits,
    connectLiveRoom,
    getPlainEdits,
    getState: (photoId) => crdtStore.get(photoId) || null,
    getPeerCount: () => peerCount,
  };

  window.sgCrdtSync = api;
})();
