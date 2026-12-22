/* ShutterGlass client part 18: IndexedDB Offline-First Persistence & Sync Queue */
(() => {
  if (window.__SG_IDB_INIT__) return;
  window.__SG_IDB_INIT__ = true;

  const DB_NAME = 'ShutterGlassOfflineDB';
  const DB_VERSION = 1;
  let dbInstance = null;
  let openPromise = null;

  function isClosingError(err) {
    if (!err) return false;
    const name = String(err.name || '');
    const msg = String(err.message || err || '');
    return name === 'InvalidStateError' || /closing|closed|database connection is closing/i.test(msg);
  }

  function resetDB() {
    if (dbInstance) {
      try { dbInstance.close(); } catch (_) {}
    }
    dbInstance = null;
    openPromise = null;
  }

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    if (openPromise) return openPromise;
    openPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onerror = () => {
          openPromise = null;
          reject(req.error || new Error('IndexedDB open failed'));
        };
        req.onblocked = () => {
          openPromise = null;
          reject(new Error('IndexedDB blocked'));
        };
        req.onsuccess = () => {
          const db = req.result;
          dbInstance = db;
          openPromise = null;
          db.onclose = () => {
            if (dbInstance === db) dbInstance = null;
            openPromise = null;
          };
          db.onversionchange = () => {
            try { db.close(); } catch (_) {}
            if (dbInstance === db) dbInstance = null;
            openPromise = null;
          };
          db.onerror = () => {};
          resolve(db);
        };
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('photos')) {
            db.createObjectStore('photos', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('edits')) {
            db.createObjectStore('edits', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('blobs')) {
            db.createObjectStore('blobs', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('syncQueue')) {
            db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true });
          }
        };
      } catch (err) {
        openPromise = null;
        reject(err);
      }
    });
    return openPromise;
  }

  async function runIdbOp(storeNames, mode, executor, fallback = undefined) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const db = await openDB();
        const result = await new Promise((resolve, reject) => {
          let tx;
          try {
            tx = db.transaction(storeNames, mode);
          } catch (txErr) {
            reject(txErr);
            return;
          }
          let settled = false;
          let value = fallback;
          const finish = (ok, payload) => {
            if (settled) return;
            settled = true;
            if (ok) resolve(payload);
            else reject(payload);
          };
          tx.oncomplete = () => finish(true, value);
          tx.onerror = () => finish(false, tx.error || new Error('IndexedDB transaction error'));
          tx.onabort = () => finish(false, tx.error || new Error('IndexedDB transaction aborted'));
          try {
            const ret = executor(tx, (v) => { value = v; });
            if (ret && typeof ret.then === 'function') {
              ret.then((v) => { value = v; }).catch((e) => finish(false, e));
            }
          } catch (execErr) {
            finish(false, execErr);
          }
        });
        return result;
      } catch (err) {
        if (attempt === 0 && isClosingError(err)) {
          resetDB();
          continue;
        }
        return fallback;
      }
    }
    return fallback;
  }

  const sgIDB = {
    async savePhotos(photos) {
      if (!Array.isArray(photos) || !photos.length) return true;
      return Boolean(await runIdbOp('photos', 'readwrite', (tx, setVal) => {
        const store = tx.objectStore('photos');
        for (const p of photos) {
          if (p && p.id != null) store.put(p);
        }
        setVal(true);
      }, false));
    },
    async loadPhotos() {
      return await runIdbOp('photos', 'readonly', (tx, setVal) => {
        const req = tx.objectStore('photos').getAll();
        req.onsuccess = () => setVal(req.result || []);
        req.onerror = () => setVal([]);
      }, []);
    },
    async savePhotoEdit(id, editStr) {
      return Boolean(await runIdbOp('edits', 'readwrite', (tx, setVal) => {
        tx.objectStore('edits').put({ id, edit: editStr, updatedAt: Date.now() });
        setVal(true);
      }, false));
    },
    async loadPhotoEdit(id) {
      return await runIdbOp('edits', 'readonly', (tx, setVal) => {
        const req = tx.objectStore('edits').get(id);
        req.onsuccess = () => setVal(req.result ? req.result.edit : null);
        req.onerror = () => setVal(null);
      }, null);
    },
    async enqueueSync(method, url, body) {
      const ok = await runIdbOp('syncQueue', 'readwrite', (tx, setVal) => {
        tx.objectStore('syncQueue').add({ method, url, body, time: Date.now() });
        setVal(true);
      }, false);
      if (ok && typeof window.__refreshSyncIndicator === 'function') {
        window.__refreshSyncIndicator();
      }
      return Boolean(ok);
    },
    async processSyncQueue() {
      if (!navigator.onLine) return;
      const items = await this.getPendingItems();
      if (!items.length) return;
      for (const item of items) {
        try {
          const res = await fetch(item.url, {
            method: item.method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item.body),
          });
          if (res.ok) {
            await runIdbOp('syncQueue', 'readwrite', (tx, setVal) => {
              tx.objectStore('syncQueue').delete(item.id);
              setVal(true);
            }, false);
            if (typeof window.__refreshSyncIndicator === 'function') {
              window.__refreshSyncIndicator();
            }
          }
        } catch (_) {}
      }
    },
    async getPendingCount() {
      return await runIdbOp('syncQueue', 'readonly', (tx, setVal) => {
        const req = tx.objectStore('syncQueue').count();
        req.onsuccess = () => setVal(req.result || 0);
        req.onerror = () => setVal(0);
      }, 0);
    },
    async getPendingItems() {
      return await runIdbOp('syncQueue', 'readonly', (tx, setVal) => {
        const req = tx.objectStore('syncQueue').getAll();
        req.onsuccess = () => setVal(req.result || []);
        req.onerror = () => setVal([]);
      }, []);
    },
    async getStats() {
      const [photos, edits, pending] = await Promise.all([
        runIdbOp('photos', 'readonly', (tx, setVal) => {
          const req = tx.objectStore('photos').count();
          req.onsuccess = () => setVal(req.result || 0);
          req.onerror = () => setVal(0);
        }, 0),
        runIdbOp('edits', 'readonly', (tx, setVal) => {
          const req = tx.objectStore('edits').count();
          req.onsuccess = () => setVal(req.result || 0);
          req.onerror = () => setVal(0);
        }, 0),
        this.getPendingCount(),
      ]);
      return { photos, edits, pending };
    }
  };
  window.sgIDB = sgIDB;

  // Offline banner indicator
  const banner = document.createElement('div');
  banner.id = 'sg-offline-banner';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.hidden = true;
  banner.innerHTML = '<span class="sg-off-dot"></span><span>Offline Mode — Operating locally from IndexedDB persistence cache. Changes will sync when reconnected.</span>';
  document.body.appendChild(banner);

  const style = document.createElement('style');
  style.textContent = `
    #sg-offline-banner {
      position: fixed;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 100002;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(217, 119, 6, 0.95);
      border: 1px solid rgba(253, 230, 138, 0.4);
      color: #fff;
      font: 600 12px system-ui, sans-serif;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      backdrop-filter: blur(10px);
      transition: opacity .25s ease;
    }
    #sg-offline-banner[hidden] { display: none !important; }
    .sg-off-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #fef08a;
      box-shadow: 0 0 8px #fef08a;
      animation: sgoffpulse 1.5s infinite;
    }
    @keyframes sgoffpulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
  `;
  document.head.appendChild(style);

  function updateOnlineStatus() {
    const online = navigator.onLine;
    banner.hidden = online;
    if (!online) {
      if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Offline Mode', 'offline');
      sgIDB.processSyncQueue();
    } else {
      if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Synced', 'synced');
      sgIDB.processSyncQueue();
    }
  }

  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  setTimeout(updateOnlineStatus, 1000);

  // Hook into fetch / offline caching for robust offline resilience
  const origFetch = window.fetch;
  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const method = (init && init.method) || 'GET';
    if (!navigator.onLine) {
      if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Offline Mode', 'offline');
      if (method === 'GET' && url.includes('/photos?')) {
        const local = await sgIDB.loadPhotos();
        return new Response(JSON.stringify(local), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (method === 'PATCH' && url.includes('/photos/')) {
        const idMatch = url.match(/\/photos\/(\d+)/);
        if (idMatch) {
          const id = Number(idMatch[1]);
          try {
            const body = init && init.body ? JSON.parse(init.body) : {};
            if (body.edit) await sgIDB.savePhotoEdit(id, body.edit);
            await sgIDB.enqueueSync('PATCH', url, body);
            if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Offline Mode', 'offline');
            return new Response(JSON.stringify({ ok: true, offline: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
          } catch (_) {}
        }
      }
    } else {
      if (method === 'PATCH' || method === 'POST' || method === 'PUT') {
        if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Syncing...', 'syncing');
      }
    }
    try {
      const res = await origFetch(input, init);
      if (res.ok) {
        if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Synced', 'synced');
      }
      if (res.ok && method === 'GET' && url.includes('/photos') && !window.__SG_IMPORT_ACTIVE__) {
        const clone = res.clone();
        clone.json().then(data => {
          if (Array.isArray(data) && data.length <= 1000) {
            sgIDB.savePhotos(data).catch(() => {});
          }
        }).catch(() => {});
      }
      return res;
    } catch (err) {
      if (!navigator.onLine && method === 'GET' && url.includes('/photos')) {
        if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Offline Mode', 'offline');
        const local = await sgIDB.loadPhotos();
        return new Response(JSON.stringify(local), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (typeof window.setSyncStatus === 'function') window.setSyncStatus('Offline Mode', 'offline');
      throw err;
    }
  };

  // Subtle Sync Status Indicator in UI (#top)
  const syncStatusEl = document.createElement('div');
  syncStatusEl.id = 'sg-sync-status';
  syncStatusEl.className = 'sg-sync-pill';
  syncStatusEl.setAttribute('role', 'status');
  syncStatusEl.setAttribute('aria-haspopup', 'true');
  syncStatusEl.setAttribute('tabindex', '0');
  syncStatusEl.innerHTML = '<span class="sg-sync-dot synced" id="sg-sync-dot"></span><span id="sg-sync-label">Synced</span>';
  
  function attachSyncStatus() {
    const topBar = document.getElementById('top');
    if (topBar && !document.getElementById('sg-sync-status')) {
      topBar.appendChild(syncStatusEl);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachSyncStatus);
  } else {
    attachSyncStatus();
  }
  setTimeout(attachSyncStatus, 500);

  // Detailed Tooltip on Hover
  const syncTooltipEl = document.createElement('div');
  syncTooltipEl.id = 'sg-sync-tooltip';
  syncTooltipEl.className = 'sg-sync-tooltip';
  syncTooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(syncTooltipEl);

  const syncStyle = document.createElement('style');
  syncStyle.textContent = `
    .sg-sync-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(56, 189, 248, 0.25);
      color: #cbd5e1;
      font: 600 11px system-ui, sans-serif;
      white-space: nowrap;
      margin-left: 4px;
      margin-right: 4px;
      cursor: pointer;
      -webkit-backdrop-filter: blur(8px);
      backdrop-filter: blur(8px);
      transition: border-color 0.15s ease, background 0.15s ease;
      outline: none;
    }
    .sg-sync-pill:hover,
    .sg-sync-pill:focus-visible {
      border-color: rgba(0, 229, 255, 0.6);
      background: rgba(15, 28, 56, 0.9);
    }
    .sg-sync-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
    }
    .sg-sync-dot.synced {
      background: #4ade80;
      box-shadow: 0 0 6px #4ade80;
    }
    .sg-sync-dot.syncing {
      background: #38bdf8;
      box-shadow: 0 0 6px #38bdf8;
      animation: sgsyncpulse 1s infinite;
    }
    .sg-sync-dot.offline {
      background: #fbbf24;
      box-shadow: 0 0 6px #fbbf24;
    }
    @keyframes sgsyncpulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }

    /* Detailed Hover Tooltip Styles */
    .sg-sync-tooltip {
      position: fixed;
      z-index: 100020;
      width: 300px;
      max-width: calc(100vw - 20px);
      background: rgba(10, 18, 36, 0.98);
      border: 1px solid rgba(0, 229, 255, 0.45);
      border-radius: 10px;
      padding: 10px 12px;
      color: #f1f5f9;
      font: 500 11.5px/1.4 system-ui, -apple-system, sans-serif;
      box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7), 0 0 20px rgba(0, 229, 255, 0.16);
      -webkit-backdrop-filter: blur(16px);
      backdrop-filter: blur(16px);
      pointer-events: none;
      opacity: 0;
      transform: translateY(4px);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }
    .sg-sync-tooltip.visible {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }
    .sg-st-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .sg-st-title {
      font-weight: 700;
      font-size: 12px;
      color: #ffffff;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .sg-st-badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .sg-st-badge.synced {
      background: rgba(74, 222, 128, 0.16);
      color: #4ade80;
      border: 1px solid rgba(74, 222, 128, 0.35);
    }
    .sg-st-badge.syncing {
      background: rgba(56, 189, 248, 0.16);
      color: #38bdf8;
      border: 1px solid rgba(56, 189, 248, 0.35);
    }
    .sg-st-badge.offline {
      background: rgba(251, 191, 36, 0.16);
      color: #fbbf24;
      border: 1px solid rgba(251, 191, 36, 0.35);
    }
    .sg-st-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 4px 0;
      font-size: 11px;
    }
    .sg-st-lbl {
      color: #94a3b8;
    }
    .sg-st-val {
      font-weight: 600;
      color: #e2e8f0;
    }
    .sg-st-val.highlight-active {
      color: #38bdf8;
      font-weight: 700;
    }
    .sg-st-val.highlight-synced {
      color: #4ade80;
    }
    .sg-st-divider {
      height: 1px;
      background: rgba(255, 255, 255, 0.06);
      margin: 6px 0;
    }
    .sg-st-empty-queue {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 8px;
      background: rgba(74, 222, 128, 0.08);
      border: 1px solid rgba(74, 222, 128, 0.2);
      border-radius: 6px;
      color: #86efac;
      font-size: 10.5px;
      margin: 4px 0 6px;
    }
    .sg-st-queue-box {
      margin: 5px 0 6px;
    }
    .sg-st-queue-title {
      font-size: 10px;
      color: #94a3b8;
      margin-bottom: 3px;
      font-weight: 600;
    }
    .sg-st-queue-list {
      margin: 0;
      padding: 4px 6px;
      list-style: none;
      background: rgba(0, 0, 0, 0.32);
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.06);
      max-height: 84px;
      overflow-y: auto;
      font-family: var(--mono, monospace);
      font-size: 10px;
    }
    .sg-st-queue-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      color: #cbd5e1;
      padding: 2px 0;
    }
    .sg-st-queue-item + .sg-st-queue-item {
      border-top: 1px solid rgba(255, 255, 255, 0.04);
    }
    .sg-st-queue-method {
      color: var(--accent, #00e5ff);
      font-weight: 700;
    }
    .sg-st-queue-url {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1 1 auto;
      min-width: 0;
      color: #e2e8f0;
    }
    .sg-st-queue-time {
      color: #64748b;
      flex: none;
      font-size: 9.5px;
    }
    .sg-st-queue-more {
      color: #94a3b8;
      font-size: 9.5px;
      text-align: center;
      padding-top: 2px;
    }
    .sg-st-ftr {
      margin-top: 8px;
      padding-top: 6px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 10px;
      color: #64748b;
      display: flex;
      align-items: center;
      gap: 5px;
    }
  `;
  document.head.appendChild(syncStyle);

  let currentSyncText = 'Synced';
  let currentSyncMode = 'synced';

  async function renderTooltipDetails() {
    const stats = await sgIDB.getStats();
    const items = await sgIDB.getPendingItems();
    const isOnline = navigator.onLine;
    const mode = !isOnline ? 'offline' : (stats.pending > 0 ? 'syncing' : 'synced');
    const badgeLabel = !isOnline ? 'Offline' : (stats.pending > 0 ? 'Syncing' : 'Synced');

    let queueHtml = '';
    if (items && items.length > 0) {
      queueHtml = `
        <div class="sg-st-queue-box">
          <div class="sg-st-queue-title">Pending Upload Queue (${items.length}):</div>
          <ul class="sg-st-queue-list">
            ${items.slice(0, 5).map(it => {
              const urlPath = (it.url || '').replace(/^.*\/api\//, '/api/');
              const secAgo = Math.max(0, Math.round((Date.now() - (it.time || Date.now())) / 1000));
              return `<li class="sg-st-queue-item"><span class="sg-st-queue-method">${it.method || 'POST'}</span> <span class="sg-st-queue-url">${urlPath}</span> <span class="sg-st-queue-time">${secAgo}s ago</span></li>`;
            }).join('')}
            ${items.length > 5 ? `<li class="sg-st-queue-more">+${items.length - 5} more queued for upload</li>` : ''}
          </ul>
        </div>
      `;
    } else {
      queueHtml = `
        <div class="sg-st-empty-queue">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <span>0 pending items queued for upload (All changes synced)</span>
        </div>
      `;
    }

    syncTooltipEl.innerHTML = `
      <div class="sg-st-hdr">
        <span class="sg-st-title">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          IndexedDB Synchronization
        </span>
        <span class="sg-st-badge ${mode}">${badgeLabel}</span>
      </div>
      <div class="sg-st-row">
        <span class="sg-st-lbl">Pending for Upload:</span>
        <span class="sg-st-val ${stats.pending > 0 ? 'highlight-active' : 'highlight-synced'}">
          ${stats.pending} item${stats.pending === 1 ? '' : 's'} queued
        </span>
      </div>
      ${queueHtml}
      <div class="sg-st-divider"></div>
      <div class="sg-st-row">
        <span class="sg-st-lbl">Photos in IndexedDB:</span>
        <span class="sg-st-val">${stats.photos} photo records</span>
      </div>
      <div class="sg-st-row">
        <span class="sg-st-lbl">Stored Photo Edits:</span>
        <span class="sg-st-val">${stats.edits} cached history edits</span>
      </div>
      <div class="sg-st-row">
        <span class="sg-st-lbl">Local Database:</span>
        <span class="sg-st-val">ShutterGlassOfflineDB</span>
      </div>
      <div class="sg-st-ftr">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        <span>${stats.pending > 0 
          ? (isOnline ? 'Uploading queued items to server database...' : 'Queued in IndexedDB. Will auto-sync when online.') 
          : 'All edits and photo metadata are safe in IndexedDB.'}</span>
      </div>
    `;

    syncStatusEl.setAttribute('title', `IndexedDB Status: ${stats.pending} pending items queued for upload · ${stats.photos} photos cached · State: ${badgeLabel}`);
  }

  function positionSyncTooltip() {
    const rect = syncStatusEl.getBoundingClientRect();
    const tooltipWidth = 300;
    let left = rect.left + (rect.width / 2) - (tooltipWidth / 2);
    if (left + tooltipWidth > window.innerWidth - 12) {
      left = window.innerWidth - tooltipWidth - 12;
    }
    if (left < 12) left = 12;
    syncTooltipEl.style.top = (rect.bottom + 8) + 'px';
    syncTooltipEl.style.left = left + 'px';
  }

  let tooltipHideTimeout = null;
  async function showSyncTooltip() {
    clearTimeout(tooltipHideTimeout);
    await renderTooltipDetails();
    positionSyncTooltip();
    syncTooltipEl.classList.add('visible');
  }

  function hideSyncTooltip() {
    tooltipHideTimeout = setTimeout(() => {
      syncTooltipEl.classList.remove('visible');
    }, 150);
  }

  syncStatusEl.addEventListener('mouseenter', showSyncTooltip);
  syncStatusEl.addEventListener('mouseleave', hideSyncTooltip);
  syncStatusEl.addEventListener('focus', showSyncTooltip);
  syncStatusEl.addEventListener('blur', hideSyncTooltip);
  syncStatusEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (syncTooltipEl.classList.contains('visible')) {
      syncTooltipEl.classList.remove('visible');
    } else {
      showSyncTooltip();
    }
  });

  syncTooltipEl.addEventListener('mouseenter', () => clearTimeout(tooltipHideTimeout));
  syncTooltipEl.addEventListener('mouseleave', hideSyncTooltip);
  document.addEventListener('click', (e) => {
    if (!syncStatusEl.contains(e.target) && !syncTooltipEl.contains(e.target)) {
      syncTooltipEl.classList.remove('visible');
    }
  });

  window.__refreshSyncIndicator = async function() {
    const count = await sgIDB.getPendingCount();
    const online = navigator.onLine;
    if (!online) {
      window.setSyncStatus(count > 0 ? `Offline (${count})` : 'Offline Mode', 'offline');
    } else if (count > 0) {
      window.setSyncStatus(`Syncing (${count})...`, 'syncing');
    } else {
      window.setSyncStatus('Synced', 'synced');
    }
    if (syncTooltipEl.classList.contains('visible')) {
      await renderTooltipDetails();
      positionSyncTooltip();
    }
  };

  window.setSyncStatus = function(text, mode) {
    currentSyncText = text;
    currentSyncMode = mode || 'synced';
    const label = document.getElementById('sg-sync-label');
    const dot = document.getElementById('sg-sync-dot');
    if (label) label.textContent = text;
    if (dot) {
      dot.className = 'sg-sync-dot ' + currentSyncMode;
    }
    attachSyncStatus();
  };

  setInterval(() => {
    if (typeof window.__refreshSyncIndicator === 'function') {
      window.__refreshSyncIndicator();
    }
  }, 10000);

  // App Update Notification & Real Update mechanism for downloaded / standalone app
  const updateBanner = document.createElement('div');
  updateBanner.id = 'sg-update-notification';
  updateBanner.setAttribute('role', 'status');
  updateBanner.setAttribute('aria-live', 'polite');
  updateBanner.hidden = true;
  updateBanner.innerHTML = `
    <div class="sg-upd-content">
      <div class="sg-upd-icon">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      </div>
      <div class="sg-upd-body">
        <div class="sg-upd-title" id="sg-upd-title-text">New Update Available</div>
        <div class="sg-upd-desc" id="sg-upd-desc-text">A newer version of Photorium is ready. Refresh now to get the latest features.</div>
        <div class="sg-upd-notes" id="sg-upd-notes" hidden></div>
        <div class="sg-upd-prog-wrap" id="sg-upd-prog-wrap" hidden>
          <div class="sg-upd-prog-track"><div class="sg-upd-prog-bar" id="sg-upd-prog-bar"></div></div>
          <div class="sg-upd-prog-txt" id="sg-upd-prog-txt">Preparing differential download...</div>
        </div>
      </div>
      <div class="sg-upd-actions">
        <button type="button" id="sg-apply-update-btn">Update Now</button>
        <button type="button" id="sg-dismiss-update-btn" title="Dismiss" aria-label="Dismiss">&times;</button>
      </div>
    </div>
  `;
  document.body.appendChild(updateBanner);

  const updateStyle = document.createElement('style');
  updateStyle.textContent = `
    #sg-update-notification {
      position: fixed;
      top: 14px;
      right: 14px;
      z-index: 100005;
      max-width: min(450px, calc(100vw - 20px));
      background: rgba(11, 20, 38, 0.96);
      border: 1px solid rgba(0, 229, 255, 0.5);
      border-radius: 12px;
      padding: 10px 14px;
      color: #f8fafc;
      font: 500 12px system-ui, -apple-system, sans-serif;
      box-shadow: 0 16px 42px rgba(0, 0, 0, 0.65), 0 0 24px rgba(0, 229, 255, 0.18);
      -webkit-backdrop-filter: blur(18px);
      backdrop-filter: blur(18px);
      transition: transform .25s ease, opacity .25s ease;
      animation: sgSlideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes sgSlideDown {
      from { transform: translateY(-16px); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    #sg-update-notification[hidden] { display: none !important; }
    .sg-upd-content {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .sg-upd-icon {
      flex: none;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: rgba(0, 229, 255, 0.14);
      border: 1px solid rgba(0, 229, 255, 0.35);
      display: grid;
      place-items: center;
      color: var(--accent, #00e5ff);
    }
    #sg-update-notification.sg-upd-is-error {
      border-color: rgba(245, 158, 11, 0.62);
      box-shadow: 0 16px 42px rgba(0, 0, 0, 0.65), 0 0 24px rgba(245, 158, 11, 0.16);
    }
    #sg-update-notification.sg-upd-is-error .sg-upd-icon {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.42);
      color: #fbbf24;
    }
    .sg-upd-body {
      flex: 1 1 auto;
      min-width: 0;
    }
    .sg-upd-title {
      font-weight: 700;
      font-size: 13px;
      color: #ffffff;
      letter-spacing: 0.01em;
      line-height: 1.25;
    }
    .sg-upd-desc {
      font-size: 11px;
      color: #94a3b8;
      line-height: 1.35;
      margin-top: 1px;
    }
    .sg-upd-notes {
      font-size: 10.5px;
      color: #bae6fd;
      line-height: 1.35;
      margin-top: 4px;
      background: rgba(14, 165, 233, 0.1);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 6px;
      padding: 4px 7px;
      word-break: break-word;
    }
    .sg-upd-prog-wrap {
      margin-top: 6px;
    }
    .sg-upd-prog-track {
      height: 6px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.22);
      overflow: hidden;
    }
    .sg-upd-prog-bar {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #00e5ff, #38bdf8);
      transition: width 0.2s ease;
    }
    .sg-upd-prog-txt {
      font-size: 10px;
      color: #cbd5e1;
      margin-top: 3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sg-upd-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: none;
    }
    #sg-apply-update-btn {
      background: var(--accent, #00e5ff);
      color: var(--on-accent, #031525);
      border: 1px solid var(--accent, #00e5ff);
      border-radius: 7px;
      padding: 6px 12px;
      font-weight: 700;
      font-size: 11.5px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, transform 0.1s ease;
    }
    #sg-apply-update-btn:hover {
      background: #38bdf8;
    }
    #sg-apply-update-btn:active {
      transform: scale(0.97);
    }
    #sg-apply-update-btn:disabled {
      opacity: 0.65;
      cursor: default;
    }
    #sg-dismiss-update-btn {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
    }
    #sg-dismiss-update-btn:hover {
      color: #f1f5f9;
    }
    @media (max-width: 600px) {
      #sg-update-notification {
        top: 46px;
        left: 8px;
        right: 8px;
        max-width: none;
        padding: 8px 10px;
      }
    }
  `;
  document.head.appendChild(updateStyle);

  function compareSemver(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
      const av = pa[i] || 0;
      const bv = pb[i] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  function formatBytesShort(bytes) {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return '0 B';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  let readyToRestart = false;
  let unsubUpdateProgress = null;

  function setProgressUI(visible, pct, text) {
    const wrap = document.getElementById('sg-upd-prog-wrap');
    const bar = document.getElementById('sg-upd-prog-bar');
    const txt = document.getElementById('sg-upd-prog-txt');
    if (wrap) wrap.hidden = !visible;
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, Number(pct || 0)))}%`;
    if (txt && text !== undefined) txt.textContent = text;
  }

  async function performAppUpdate() {
    const btn = document.getElementById('sg-apply-update-btn');
    const desc = document.getElementById('sg-upd-desc-text');
    const notes = document.getElementById('sg-upd-notes');
    const latestCheck = window.__SG_LAST_UPDATE_CHECK__ || null;
    const isDesktop = Boolean(window.__PHOTORIUM_DESKTOP__);
    const isAndroid = /Android/i.test(navigator.userAgent) || Boolean(window.Capacitor);

    if (readyToRestart && isDesktop && typeof window.__PHOTORIUM_DESKTOP__.restartAndApplyUpdate === 'function') {
      if (btn) {
        btn.textContent = 'Restarting...';
        btn.disabled = true;
      }
      await window.__PHOTORIUM_DESKTOP__.restartAndApplyUpdate();
      return;
    }

    // 1. Desktop Electron differential delta update
    if (isDesktop && latestCheck && latestCheck.deltaSupported && Array.isArray(latestCheck.changedFiles) && latestCheck.changedFiles.length && latestCheck.feedBaseUrl && typeof window.__PHOTORIUM_DESKTOP__.applyDeltaUpdate === 'function') {
      if (btn) {
        btn.textContent = 'Applying Delta...';
        btn.disabled = true;
      }
      setProgressUI(true, 4, `Downloading ${latestCheck.changedFiles.length} changed files...`);
      if (typeof unsubUpdateProgress === 'function') unsubUpdateProgress();
      if (typeof window.__PHOTORIUM_DESKTOP__.onUpdateProgress === 'function') {
        unsubUpdateProgress = window.__PHOTORIUM_DESKTOP__.onUpdateProgress((p) => {
          if (!p) return;
          const pct = Math.max(0, Math.min(100, Number(p.percent || 0)));
          const bytesTxt = (p.downloadedBytes && p.totalBytes)
            ? ` · ${formatBytesShort(p.downloadedBytes)} / ${formatBytesShort(p.totalBytes)}`
            : (p.downloadedBytes ? ` · ${formatBytesShort(p.downloadedBytes)}` : '');
          const speedTxt = p.bytesPerSec ? ` · ${formatBytesShort(p.bytesPerSec)}/s` : '';
          const phaseTxt = p.phase === 'verify' ? 'Verifying SHA-256: ' : p.phase === 'prune' ? 'Cleaning old backups...' : '';
          const label = p.currentFile
            ? `${phaseTxt}${p.index || 0}/${p.total || 0}: ${p.currentFile} (${Math.round(pct)}%${bytesTxt}${speedTxt})`
            : (phaseTxt || `Updating... ${Math.round(pct)}%${bytesTxt}${speedTxt}`);
          setProgressUI(true, pct, label);
        });
      }
      try {
        const res = await window.__PHOTORIUM_DESKTOP__.applyDeltaUpdate({
          targetVersion: latestCheck.latestVersion,
          changedFiles: latestCheck.changedFiles,
          feedBaseUrl: latestCheck.feedBaseUrl,
        });
        if (typeof unsubUpdateProgress === 'function') {
          unsubUpdateProgress();
          unsubUpdateProgress = null;
        }
        if (res && res.ok) {
          readyToRestart = Boolean(res.requiresRestart);
          setProgressUI(true, 100, `Verified ${res.changedCount} changed files (${formatBytesShort(res.deltaBytes)})${res.removedCount ? ` · pruned ${res.removedCount} old backup(s)` : ''}.`);
          if (desc) desc.textContent = `Delta v${res.appliedVersion} staged cleanly without touching your library or database.`;
          if (btn) {
            btn.disabled = false;
            btn.hidden = false;
            btn.textContent = res.requiresRestart ? 'Restart & Apply' : 'Done';
          }
          window.dispatchEvent(new CustomEvent('sg:update-status-changed', { detail: { state: 'staged', result: res } }));
          return;
        }
        if (notes) {
          notes.hidden = false;
          notes.textContent = (res && res.error) ? `Delta fallback: ${res.error}` : 'Opening installer download...';
        }
      } catch (_) {}
      if (btn) btn.disabled = false;
    }

    // 2. Desktop fallback to GitHub releases / full installer when delta isn't available
    if (isDesktop && typeof window.__PHOTORIUM_DESKTOP__.openExternal === 'function') {
      const targetUrl = (latestCheck && latestCheck.releaseUrl) || 'https://github.com/photorium-app/Photorium-Studio/releases/latest';
      window.__PHOTORIUM_DESKTOP__.openExternal(targetUrl);
      updateBanner.hidden = true;
      return;
    }

    // 3. Android / Capacitor: differential asset sync when web-only delta applies, else direct APK update
    if (isAndroid) {
      const hasWebOnlyDelta = Boolean(
        latestCheck &&
        latestCheck.deltaSupported &&
        Array.isArray(latestCheck.changedFiles) &&
        latestCheck.changedFiles.length &&
        !latestCheck.requiresNativeRebuild &&
        !window.Capacitor?.isNativePlatform?.()
      );
      if (!hasWebOnlyDelta) {
        const apkUrl = (latestCheck && (latestCheck.platformAssets?.androidApk || latestCheck.apkDownloadUrl)) || 'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/photorium.apk';
        if (desc) desc.textContent = `Opening Android APK installer download (v${latestCheck?.latestVersion || '1.86.12'})...`;
        if (window.Capacitor && typeof window.Capacitor.openExternal === 'function') {
          window.Capacitor.openExternal(apkUrl);
        } else {
          window.location.href = apkUrl;
        }
        updateBanner.hidden = true;
        return;
      }
    }

    // 4. Local/portable Node Express backend differential delta update (when feedBaseUrl exists)
    if (latestCheck && latestCheck.deltaSupported && Array.isArray(latestCheck.changedFiles) && latestCheck.changedFiles.length && latestCheck.feedBaseUrl) {
      if (btn) {
        btn.textContent = 'Applying Delta...';
        btn.disabled = true;
      }
      setProgressUI(true, 25, `Applying ${latestCheck.changedFiles.length} changed files...`);
      try {
        const res = await fetch('/api/updates/apply-delta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetVersion: latestCheck.latestVersion,
            changedFiles: latestCheck.changedFiles,
            feedUrl: latestCheck.feedBaseUrl,
          }),
        }).then(r => r.json());
        if (res && res.ok) {
          setProgressUI(true, 100, `Applied ${res.changedCount} changed files (${formatBytesShort(res.deltaBytes)}). Reloading...`);
          if (window.__LATEST_DETECTED_VERSION__) {
            sessionStorage.setItem('sg_active_version', window.__LATEST_DETECTED_VERSION__);
            localStorage.setItem('sg_app_version', window.__LATEST_DETECTED_VERSION__);
          }
          setTimeout(() => window.location.reload(), 650);
          return;
        }
        if (window.sgNotifyError) {
          window.sgNotifyError({
            code: 'ERR_UPDATE_APPLY',
            title: 'Update apply failed',
            message: (res && res.error) || 'Differential update could not be applied.',
            retryLabel: 'Retry Update',
            onRetry: () => performAppUpdate(),
          });
        }
      } catch (err) {
        if (window.sgNotifyError) {
          window.sgNotifyError({
            code: 'ERR_UPDATE_APPLY',
            title: 'Update apply failed',
            message: (err && err.message) || 'Network interruption while applying differential update.',
            retryLabel: 'Retry Update',
            onRetry: () => performAppUpdate(),
          });
        }
      }
    }

    // 5. Web/PWA targeted shell cache refresh (preserves IndexedDB & user data)
    if (btn) {
      btn.textContent = 'Updating...';
      btn.disabled = true;
    }
    setProgressUI(true, 60, 'Refreshing updated app shell assets...');
    const deltaUrls = ['/'];
    if (latestCheck && Array.isArray(latestCheck.changedFiles)) {
      for (const f of latestCheck.changedFiles) {
        const rel = String(typeof f === 'string' ? f : f?.path || '');
        if (!rel) continue;
        if (rel.startsWith('public/')) deltaUrls.push('/' + rel.slice('public/'.length));
        else if (rel.startsWith('dist/')) deltaUrls.push('/' + rel.slice('dist/'.length));
      }
    }
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          try {
            if (reg.active) reg.active.postMessage({ type: 'CLEAR_DELTA_CACHE', urls: Array.from(new Set(deltaUrls)) });
            if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            await reg.update().catch(() => {});
          } catch (_) {}
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith('photorium-shell-')).map(k => caches.delete(k)));
      }
    } catch (_) {}
    if (window.__LATEST_DETECTED_VERSION__) {
      sessionStorage.setItem('sg_active_version', window.__LATEST_DETECTED_VERSION__);
      localStorage.setItem('sg_app_version', window.__LATEST_DETECTED_VERSION__);
    }
    window.location.reload();
  }

  document.addEventListener('click', e => {
    if (e.target && e.target.id === 'sg-apply-update-btn') {
      performAppUpdate();
    }
    if (e.target && e.target.id === 'sg-dismiss-update-btn') {
      updateBanner.hidden = true;
    }
  });

  // Track currently active version loaded in this session
  let activeAppVersion = sessionStorage.getItem('sg_active_version') || localStorage.getItem('sg_app_version') || '';

  const CUSTOM_FEED_KEY = 'sg_custom_update_feed';
  const GH_RL_KEY = 'sg_gh_rl_until';
  const AUTO_CHECK_MIN_INTERVAL_MS = 5 * 60 * 1000;
  let lastAutoUpdateCheckAt = 0;

  function getGhRateLimitUntil() {
    try { return Math.max(0, Number(localStorage.getItem(GH_RL_KEY) || 0) || 0); } catch (_) { return 0; }
  }
  function noteGhRateLimitHeaders(headers, fallbackMs = 15 * 60 * 1000) {
    let waitMs = fallbackMs;
    try {
      const resetSec = Number((headers && headers.get && headers.get('x-ratelimit-reset')) || 0);
      if (Number.isFinite(resetSec) && resetSec > 0) {
        const diff = resetSec * 1000 - Date.now() + 5000;
        if (diff > 0) waitMs = Math.max(60 * 1000, Math.min(diff, 60 * 60 * 1000));
      }
      const nextUntil = Math.max(getGhRateLimitUntil(), Date.now() + waitMs);
      localStorage.setItem(GH_RL_KEY, String(nextUntil));
    } catch (_) {}
  }

  function getStoredCustomFeed() {
    try { return String(localStorage.getItem(CUSTOM_FEED_KEY) || '').trim(); } catch (_) { return ''; }
  }
  function setStoredCustomFeed(url) {
    try {
      const clean = String(url || '').trim();
      if (clean) localStorage.setItem(CUSTOM_FEED_KEY, clean);
      else localStorage.removeItem(CUSTOM_FEED_KEY);
    } catch (_) {}
  }

  function setUpdateBannerHeading(mode, text) {
    const titleEl = document.getElementById('sg-upd-title-text');
    if (titleEl) titleEl.textContent = text;
    updateBanner.classList.toggle('sg-upd-is-error', mode === 'error');
  }

  function sgFormatUpdateError(c, curVer) {
    const ver = String((c && c.currentVersion) || curVer || window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
    if (c && (c.offline || c.errorCode === 'offline')) {
      return `Offline (v${ver}) — no internet connection or host unreachable.`;
    }
    if (c && (c.rateLimited || c.errorCode === 'rate_limited')) {
      return `GitHub API rate limit (HTTP ${c.httpStatus || 403}) · v${ver}. Fallback mirrors were unreachable — click Retry Check shortly.`;
    }
    if (c && c.errorCode === 'timeout') {
      return `Connection timed out checking releases (v${ver}). Click Retry Check.`;
    }
    if (c && c.errorCode === 'tls_proxy') {
      return `TLS / proxy blocked update check (v${ver}). Check firewall or proxy settings.`;
    }
    if (c && c.errorDetail) {
      return `${c.errorDetail} (v${ver})`;
    }
    return `Could not verify latest release online (v${ver}). Click Retry Check.`;
  }
  window.sgFormatUpdateError = sgFormatUpdateError;

  window.sgFormatUpdateDiagnostics = function(c, curVer) {
    const d = c || window.__SG_LAST_UPDATE_CHECK__ || {};
    const ver = String(d.currentVersion || curVer || window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
    const src = d.source || 'unavailable';
    const target = d.targetLabel || (src === 'custom-feed' ? (getStoredCustomFeed() || 'custom-feed') : 'photorium-app/Photorium-Studio');
    const lines = [
      'Photorium Update Diagnostics',
      `Version: v${ver}`,
      src === 'custom-feed' ? `Feed: ${target}` : `Repo: ${target}`,
      `Error Code: ${d.errorCode || (d.offlineOrUnavailable ? 'unavailable' : 'none')}`,
      `HTTP Status: ${d.httpStatus != null ? d.httpStatus : 'N/A'}`,
      `Detail: ${sgFormatUpdateError(d, ver)}`,
      `Source: ${src}`,
    ];
    if (d.customFeedWarning) lines.push(`Custom Feed Warning: ${d.customFeedWarning}`);
    lines.push(`Checked At: ${d.checkedAt || new Date().toISOString()}`);
    return lines.join('\n');
  };

  async function fetchUpdateWithTimeout(url, opts, ms = 7500) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { ...opts, signal: ac.signal }); } finally { clearTimeout(timer); }
  }

  async function queryRemoteVersion(forceFresh = false, feedUrl = '') {
    const curFallback = String(window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
    const cleanFeed = String(feedUrl || '').trim();
    const qp = [];
    if (forceFresh) qp.push('force=1');
    if (cleanFeed) qp.push('feed=' + encodeURIComponent(cleanFeed));
    qp.push('_t=' + Date.now());
    try {
      const res = await fetchUpdateWithTimeout('/api/updates/check?' + qp.join('&'), {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store' }
      }, 15000);
      if (res.ok) {
        const data = await res.json();
        if (data && (data.latestVersion || data.offlineOrUnavailable || data.rateLimited)) {
          return data;
        }
      }
    } catch (_) {}

    let customFeedWarn = '';
    if (cleanFeed) {
      try {
        const cfRes = await fetchUpdateWithTimeout(cleanFeed.replace(/\/+$/, '') + (cleanFeed.endsWith('.json') ? '' : '/api/updates/delta-manifest') + '?_t=' + Date.now(), {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store' },
        }, 7000);
        if (cfRes.ok) {
          const mf = await cfRes.json();
          if (mf && mf.files && typeof mf.files === 'object') {
            const v = String(mf.version || curFallback).replace(/^v/i, '');
            return {
              currentVersion: curFallback,
              latestVersion: v,
              hasUpdate: compareSemver(v, curFallback) > 0,
              source: 'custom-feed',
              targetLabel: cleanFeed,
              feedBaseUrl: cleanFeed.replace(/\/(?:api\/updates\/delta-manifest|delta-manifest\.json)$/i, '').replace(/\/+$/, ''),
              checkedAt: new Date().toISOString(),
              offlineOrUnavailable: false,
            };
          }
          customFeedWarn = `Custom feed (${cleanFeed}) returned invalid JSON.`;
        } else {
          customFeedWarn = `Custom feed (${cleanFeed}) returned HTTP ${cfRes.status}.`;
        }
      } catch (e) {
        customFeedWarn = `Custom feed (${cleanFeed}) failed (${(e && e.message) || 'network error'}).`;
      }
    }

    // Zero-quota CDN & raw mirror checks FIRST (never exhaust api.github.com 60/hr limit)
    const REPO = 'photorium-app/Photorium-Studio';
    const ghHeaders = { 'Cache-Control': 'no-cache, no-store', 'Accept': 'application/vnd.github+json' };
    let rateLimited = false;
    let errorCode = 'offline';
    let errorDetail = '';
    let httpStatus = null;
    const noteErr = (err, status, headers) => {
      if (status === 403 || status === 429) {
        rateLimited = true;
        errorCode = 'rate_limited';
        httpStatus = status;
        noteGhRateLimitHeaders(headers);
        errorDetail = `GitHub API rate limit reached (HTTP ${status}).`;
        return;
      }
      if (status === 404) { errorCode = 'not_found'; httpStatus = status; errorDetail = `Release endpoint for ${REPO} returned HTTP 404 (no published release found, or repo is private).`; return; }
      if (status && status >= 400) { errorCode = 'http_error'; httpStatus = status; errorDetail = `Release endpoint returned HTTP ${status}.`; return; }
      if (err && err.name === 'AbortError') { errorCode = 'timeout'; errorDetail = 'Connection timed out while checking updates.'; return; }
      const m = String((err && err.message) || '');
      if (/tls|ssl|cert|proxy/i.test(m)) { errorCode = 'tls_proxy'; errorDetail = 'TLS / proxy blocked direct update check.'; return; }
      errorCode = 'offline';
      errorDetail = m ? m.slice(0, 120) : 'Network unreachable.';
    };

    // 1. ZERO-QUOTA: GitHub Release direct delta-manifest.json download
    try {
      const dmRes = await fetchUpdateWithTimeout(`https://github.com/${REPO}/releases/latest/download/delta-manifest.json?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store' }
      }, 6500);
      if (dmRes.ok) {
        const mf = await dmRes.json();
        const v = String((mf && mf.version) || '').replace(/^v/i, '');
        if (/^\d+\.\d+\.\d+/.test(v)) {
          return {
            currentVersion: curFallback,
            latestVersion: v,
            hasUpdate: compareSemver(v, curFallback) > 0,
            releaseUrl: `https://github.com/${REPO}/releases/tag/v${v}`,
            source: 'github-release-manifest',
            targetLabel: REPO,
            customFeedWarning: customFeedWarn || undefined,
            checkedAt: new Date().toISOString(),
            offlineOrUnavailable: false,
          };
        }
      }
    } catch (e) { if (!errorDetail) noteErr(e); }

    // 2. ZERO-QUOTA: Raw GitHub + jsDelivr CDN mirrors across main/master
    for (const [mSrc, verUrl] of [
      ['github-raw-main', `https://raw.githubusercontent.com/${REPO}/main/VERSION?_t=${Date.now()}`],
      ['jsdelivr-mirror', `https://cdn.jsdelivr.net/gh/${REPO}@main/VERSION?_t=${Date.now()}`],
      ['github-raw-master', `https://raw.githubusercontent.com/${REPO}/master/VERSION?_t=${Date.now()}`],
      ['jsdelivr-master', `https://cdn.jsdelivr.net/gh/${REPO}@master/VERSION?_t=${Date.now()}`],
    ]) {
      try {
        const res = await fetchUpdateWithTimeout(verUrl, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache, no-store' }
        }, 6000);
        if (res.ok) {
          const v = (await res.text()).trim().replace(/^v/i, '');
          if (/^\d+\.\d+\.\d+/.test(v)) {
            return {
              currentVersion: curFallback,
              latestVersion: v,
              hasUpdate: compareSemver(v, curFallback) > 0,
              releaseUrl: `https://github.com/${REPO}/releases/latest`,
              source: mSrc,
              targetLabel: REPO,
              customFeedWarning: customFeedWarn || undefined,
              checkedAt: new Date().toISOString(),
              offlineOrUnavailable: false,
            };
          }
        }
      } catch (e) { if (!errorDetail) noteErr(e); }
    }

    // 3. ZERO-QUOTA: GitHub Release latest.yml metadata probe
    try {
      const ymlRes = await fetchUpdateWithTimeout(`https://github.com/${REPO}/releases/latest/download/latest.yml?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store' }
      }, 6000);
      if (ymlRes.ok) {
        const yml = await ymlRes.text();
        const ym = yml.match(/^version:\s*['"]?v?(\d+\.\d+\.\d+[0-9A-Za-z._-]*)/m);
        if (ym && ym[1]) {
          return {
            currentVersion: curFallback,
            latestVersion: ym[1],
            hasUpdate: compareSemver(ym[1], curFallback) > 0,
            releaseUrl: `https://github.com/${REPO}/releases/tag/v${ym[1]}`,
            source: 'github-latest-yml',
            targetLabel: REPO,
            customFeedWarning: customFeedWarn || undefined,
            checkedAt: new Date().toISOString(),
            offlineOrUnavailable: false,
          };
        }
      }
    } catch (e) { if (!errorDetail) noteErr(e); }

    // 4. LAST RESORT: GitHub REST API (skipped while rate-limit cooldown is active)
    if (Date.now() < getGhRateLimitUntil()) {
      rateLimited = true;
      errorCode = 'rate_limited';
      httpStatus = 403;
      const waitMin = Math.max(1, Math.ceil((getGhRateLimitUntil() - Date.now()) / 60000));
      errorDetail = `GitHub API cooldown active (~${waitMin}m remaining) and fallback mirrors were unreachable.`;
    } else {
      try {
        const res = await fetchUpdateWithTimeout(`https://api.github.com/repos/${REPO}/releases/latest?_t=${Date.now()}`, {
          cache: 'no-store',
          headers: ghHeaders
        }, 7500);
        if (res.ok) {
          const gh = await res.json();
          const tag = String(gh.tag_name || '').replace(/^v/i, '');
          if (tag) {
            const assets = Array.isArray(gh.assets) ? gh.assets : [];
            const apk = assets.find((a) => /\.apk$/i.test(String(a?.name || '')));
            return {
              currentVersion: curFallback,
              latestVersion: tag,
              hasUpdate: compareSemver(tag, curFallback) > 0,
              releaseNotes: gh.body || '',
              releaseUrl: gh.html_url || '',
              apkDownloadUrl: apk?.browser_download_url || '',
              platformAssets: apk?.browser_download_url ? { androidApk: apk.browser_download_url } : {},
              source: 'github-latest',
              targetLabel: REPO,
              customFeedWarning: customFeedWarn || undefined,
              checkedAt: new Date().toISOString(),
              offlineOrUnavailable: false,
            };
          }
        } else {
          noteErr(null, res.status, res.headers);
        }
      } catch (e) { noteErr(e); }

      if (!rateLimited) {
        try {
          const res = await fetchUpdateWithTimeout(`https://api.github.com/repos/${REPO}/releases?per_page=10&_t=${Date.now()}`, {
            cache: 'no-store',
            headers: ghHeaders
          }, 7500);
          if (res.ok) {
            const list = await res.json();
            const valid = Array.isArray(list) ? list.filter((r) => r && !r.draft && !r.prerelease && r.tag_name) : [];
            valid.sort((a, b) => compareSemver(String(b.tag_name || '').replace(/^v/i, ''), String(a.tag_name || '').replace(/^v/i, '')));
            const top = valid[0];
            if (top) {
              const tag = String(top.tag_name || '').replace(/^v/i, '');
              const assets = Array.isArray(top.assets) ? top.assets : [];
              const apk = assets.find((a) => /\.apk$/i.test(String(a?.name || '')));
              return {
                currentVersion: curFallback,
                latestVersion: tag,
                hasUpdate: compareSemver(tag, curFallback) > 0,
                releaseNotes: top.body || '',
                releaseUrl: top.html_url || '',
                apkDownloadUrl: apk?.browser_download_url || '',
                platformAssets: apk?.browser_download_url ? { androidApk: apk.browser_download_url } : {},
                source: 'github-releases-list',
                targetLabel: REPO,
                customFeedWarning: customFeedWarn || undefined,
                checkedAt: new Date().toISOString(),
                offlineOrUnavailable: false,
              };
            }
          } else {
            noteErr(null, res.status, res.headers);
          }
        } catch (e) { noteErr(e); }
      }

      if (!rateLimited) {
        try {
          const tagsRes = await fetchUpdateWithTimeout(`https://api.github.com/repos/${REPO}/tags?per_page=20&_t=${Date.now()}`, {
            cache: 'no-store',
            headers: ghHeaders
          }, 6500);
          if (tagsRes.ok) {
            const tags = await tagsRes.json();
            const semverTags = (Array.isArray(tags) ? tags : [])
              .map((t) => ({ name: String(t?.name || ''), ver: String(t?.name || '').replace(/^v/i, '') }))
              .filter((t) => /^\d+\.\d+\.\d+/.test(t.ver))
              .sort((a, b) => compareSemver(b.ver, a.ver));
            if (semverTags[0]) {
              return {
                currentVersion: curFallback,
                latestVersion: semverTags[0].ver,
                hasUpdate: compareSemver(semverTags[0].ver, curFallback) > 0,
                releaseUrl: `https://github.com/${REPO}/releases/tag/${semverTags[0].name}`,
                source: 'github-tags',
                targetLabel: REPO,
                customFeedWarning: customFeedWarn || undefined,
                checkedAt: new Date().toISOString(),
                offlineOrUnavailable: false,
              };
            }
          } else if (tagsRes.status === 403 || tagsRes.status === 429) {
            noteErr(null, tagsRes.status, tagsRes.headers);
          }
        } catch (_) {}
      }

      if (httpStatus === 404 && !rateLimited) {
        try {
          const repoRes = await fetchUpdateWithTimeout(`https://api.github.com/repos/${REPO}?_t=${Date.now()}`, {
            cache: 'no-store',
            headers: ghHeaders
          }, 5000);
          if (repoRes.ok) {
            errorCode = 'no_releases';
            errorDetail = `Repository ${REPO} is online, but no GitHub Release or tag has been published yet. Publish a release or click Custom Feed.`;
          } else if (repoRes.status === 403 || repoRes.status === 429) {
            noteGhRateLimitHeaders(repoRes.headers);
          }
        } catch (_) {}
      }
    }

    return {
      ok: false,
      currentVersion: curFallback,
      latestVersion: curFallback,
      hasUpdate: false,
      offlineOrUnavailable: true,
      rateLimited,
      errorCode,
      errorDetail: customFeedWarn ? `${customFeedWarn} Fallback check for ${REPO} also failed (${errorDetail}).` : (errorDetail || `Could not reach ${REPO} GitHub Releases or fallback mirrors.`),
      httpStatus,
      source: customFeedWarn ? 'custom-feed' : (rateLimited ? 'github-rate-limited' : 'offline-unavailable'),
      targetLabel: customFeedWarn ? cleanFeed : REPO,
      customFeedWarning: customFeedWarn || undefined,
      checkedAt: new Date().toISOString(),
    };
  }

  async function checkForUpdates(isManual = false, feedUrl = '', forceFresh = false) {
    const curVer = String(window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
    const doForce = Boolean(forceFresh || isManual);
    const activeFeed = String(feedUrl !== undefined && feedUrl !== '' ? feedUrl : getStoredCustomFeed()).trim();
    if (!doForce && lastAutoUpdateCheckAt > 0 && Date.now() - lastAutoUpdateCheckAt < AUTO_CHECK_MIN_INTERVAL_MS) {
      return window.__SG_LAST_UPDATE_CHECK__ || null;
    }
    if (!doForce) lastAutoUpdateCheckAt = Date.now();
    if (!navigator.onLine && !activeFeed) {
      const offRes = {
        ok: false,
        offline: true,
        offlineOrUnavailable: true,
        currentVersion: curVer,
        latestVersion: curVer,
        hasUpdate: false,
        source: 'offline',
        targetLabel: 'photorium-app/Photorium-Studio',
        checkedAt: new Date().toISOString(),
      };
      window.__SG_LAST_UPDATE_CHECK__ = offRes;
      window.dispatchEvent(new CustomEvent('sg:update-status-changed', { detail: { state: 'error', check: offRes } }));
      if (isManual && window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_NETWORK_OFFLINE',
          severity: 'warn',
          title: 'Update check skipped (offline)',
          message: 'No internet connection detected. Offline studio tools continue working normally.',
          retryLabel: 'Retry Check',
          onRetry: () => checkForUpdates(true, activeFeed, true),
        });
      }
      return offRes;
    }
    try {
      let checkData = null;
      if (window.__PHOTORIUM_DESKTOP__ && typeof window.__PHOTORIUM_DESKTOP__.checkForUpdates === 'function') {
        const opts = activeFeed ? { feedUrl: activeFeed, force: doForce } : { force: doForce };
        const desktopRes = await window.__PHOTORIUM_DESKTOP__.checkForUpdates(opts);
        if (desktopRes && (desktopRes.success || desktopRes.ok || desktopRes.latestVersion || desktopRes.offlineOrUnavailable)) {
          checkData = desktopRes;
        }
      }
      if (!checkData) {
        checkData = await queryRemoteVersion(doForce, activeFeed);
      }
      if (!checkData || checkData.offlineOrUnavailable || !checkData.latestVersion) {
        const errRes = {
          ...(checkData || {}),
          ok: false,
          offlineOrUnavailable: true,
          currentVersion: String((checkData && checkData.currentVersion) || curVer).replace(/^v/i, ''),
          latestVersion: String((checkData && checkData.latestVersion) || curVer).replace(/^v/i, ''),
          hasUpdate: false,
          checkedAt: (checkData && checkData.checkedAt) || new Date().toISOString(),
        };
        window.__SG_LAST_UPDATE_CHECK__ = errRes;
        window.dispatchEvent(new CustomEvent('sg:update-status-changed', { detail: { state: 'error', check: errRes } }));
        if (isManual) {
          const desc = document.getElementById('sg-upd-desc-text');
          const notes = document.getElementById('sg-upd-notes');
          const btn = document.getElementById('sg-apply-update-btn');
          const isRateLim = Boolean(errRes.rateLimited || errRes.errorCode === 'rate_limited');
          setUpdateBannerHeading('error', isRateLim ? 'Update Check Delayed' : 'Update Check Failed');
          if (btn) btn.hidden = true;
          if (notes) notes.hidden = true;
          setProgressUI(false, 0, '');
          if (desc) {
            desc.textContent = sgFormatUpdateError(errRes, curVer);
            updateBanner.hidden = false;
            setTimeout(() => { updateBanner.hidden = true; }, 4500);
          }
          if (window.sgNotifyError) {
            window.sgNotifyError({
              code: isRateLim ? 'ERR_UPDATE_RATE_LIMIT' : 'ERR_UPDATE_CHECK',
              severity: 'warn',
              title: 'Software update check failed',
              message: sgFormatUpdateError(errRes, curVer),
              detail: window.sgFormatUpdateDiagnostics(errRes, curVer),
              retryLabel: 'Retry Check',
              onRetry: () => checkForUpdates(true, activeFeed, true),
            });
          }
        }
        return errRes;
      }

      const effectiveCur = String(checkData.currentVersion || curVer).replace(/^v/i, '');
      const latestVer = String(checkData.latestVersion).replace(/^v/i, '');
      const isNewer = Boolean(checkData.hasUpdate) && compareSemver(latestVer, effectiveCur) > 0
        ? true
        : compareSemver(latestVer, effectiveCur) > 0;
      const mergedCheck = {
        ...checkData,
        currentVersion: effectiveCur,
        latestVersion: latestVer,
        hasUpdate: isNewer,
        offlineOrUnavailable: false,
        checkedAt: checkData.checkedAt || new Date().toISOString(),
      };
      window.__SG_LAST_UPDATE_CHECK__ = mergedCheck;
      window.dispatchEvent(new CustomEvent('sg:update-status-changed', { detail: { state: isNewer ? 'available' : 'current', check: mergedCheck } }));

      if (!activeAppVersion) {
        activeAppVersion = effectiveCur;
        sessionStorage.setItem('sg_active_version', effectiveCur);
        localStorage.setItem('sg_app_version', effectiveCur);
      }

      const btn = document.getElementById('sg-apply-update-btn');
      if (isNewer && latestVer !== activeAppVersion) {
        window.__LATEST_DETECTED_VERSION__ = latestVer;
        const desc = document.getElementById('sg-upd-desc-text');
        const notes = document.getElementById('sg-upd-notes');
        const isDesktop = Boolean(window.__PHOTORIUM_DESKTOP__);
        const isAndroid = /Android/i.test(navigator.userAgent) || Boolean(window.Capacitor);
        const platformName = isDesktop ? 'Desktop App' : isAndroid ? 'Android APK' : 'Web App';
        const hasDelta = Boolean(mergedCheck.deltaSupported && Array.isArray(mergedCheck.changedFiles) && mergedCheck.changedFiles.length && mergedCheck.feedBaseUrl);

        setUpdateBannerHeading('available', 'New Update Available');
        if (desc) {
          desc.textContent = `A newer version of Photorium ${platformName} (v${latestVer}) is available!`;
        }
        if (notes) {
          if (hasDelta) {
            notes.hidden = false;
            notes.textContent = `Differential update: ${mergedCheck.changedFiles.length} changed files (${formatBytesShort(mergedCheck.deltaBytes)} vs ${formatBytesShort(mergedCheck.fullBytes)} full · ${mergedCheck.savingsPct}% saved)`;
          } else if (mergedCheck.releaseNotes) {
            notes.hidden = false;
            notes.textContent = String(mergedCheck.releaseNotes).slice(0, 140);
          } else {
            notes.hidden = true;
          }
        }
        if (btn) {
          btn.hidden = false;
          btn.disabled = false;
          btn.textContent = readyToRestart
            ? 'Restart & Apply'
            : hasDelta
              ? 'Update Now'
              : isDesktop
                ? 'Download Installer'
                : isAndroid
                  ? 'Download APK'
                  : 'Refresh Now';
        }
        setProgressUI(false, 0, '');
        updateBanner.hidden = false;
      } else {
        if (btn) btn.hidden = true;
        if (isManual) {
          const desc = document.getElementById('sg-upd-desc-text');
          const notes = document.getElementById('sg-upd-notes');
          if (notes) notes.hidden = true;
          setProgressUI(false, 0, '');
          setUpdateBannerHeading('current', 'Up to Date');
          if (desc) {
            const old = desc.textContent;
            desc.textContent = `Photorium is currently up to date (v${effectiveCur}).`;
            updateBanner.hidden = false;
            setTimeout(() => { updateBanner.hidden = true; desc.textContent = old; }, 3500);
          }
        }
      }
      return mergedCheck;
    } catch (_) {
      const errRes = {
        ok: false,
        offlineOrUnavailable: true,
        currentVersion: curVer,
        latestVersion: curVer,
        hasUpdate: false,
        checkedAt: new Date().toISOString(),
      };
      window.__SG_LAST_UPDATE_CHECK__ = errRes;
      window.dispatchEvent(new CustomEvent('sg:update-status-changed', { detail: { state: 'error', check: errRes } }));
      return errRes;
    }
  }

  // Inject Refresh Status & Update now UI across Topbar, Diagnostics (#cfgPaneDiag), and Help (#sk)
  function syncGlobalUpdateSurfaces(detail) {
    const c = (detail && detail.check) || window.__SG_LAST_UPDATE_CHECK__ || null;
    const curVer = String((c && c.currentVersion) || window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
    const hasUpd = Boolean(c && c.hasUpdate && !c.offlineOrUnavailable);
    const isOfflineErr = Boolean(c && c.offlineOrUnavailable);
    const hasDelta = Boolean(c && c.deltaSupported && Array.isArray(c.changedFiles) && c.changedFiles.length);

    const topBtn = document.getElementById('sg-top-upd-btn');
    if (topBtn) {
      topBtn.textContent = hasUpd ? `Update v${c.latestVersion}` : `v${curVer}`;
      topBtn.title = hasUpd
        ? `Update v${c.latestVersion} available — click to review or apply`
        : isOfflineErr
          ? `Photorium v${curVer} · Update check offline (click to retry)`
          : `Photorium v${curVer} · Refresh update status`;
      topBtn.classList.toggle('on', hasUpd);
    }

    const diagStatus = document.getElementById('sg-diag-upd-status');
    const diagApply = document.getElementById('sg-diag-apply-upd');
    const diagCheck = document.getElementById('sg-diag-check-upd');
    if (diagStatus) {
      if (hasUpd) {
        const kb = Math.max(1, Math.round(Number(c.deltaBytes || 0) / 1024));
        diagStatus.textContent = hasDelta
          ? `v${c.latestVersion} available (${c.changedFiles.length} changed files · ${kb} KB differential delta, ${c.savingsPct || 0}% saved).`
          : `v${c.latestVersion} available (currently v${curVer}).`;
      } else if (isOfflineErr) {
        diagStatus.textContent = sgFormatUpdateError(c, curVer);
      } else {
        diagStatus.textContent = `Current version: v${curVer} (up to date) · Differential SHA-256 sync ready.`;
      }
    }
    if (diagCheck && !diagCheck.disabled) {
      diagCheck.textContent = isOfflineErr ? 'Retry Check' : 'Refresh Status';
    }
    if (diagApply) {
      diagApply.hidden = !hasUpd;
      diagApply.disabled = !hasUpd;
      if (hasUpd) {
        diagApply.textContent = readyToRestart ? 'Restart & Apply' : 'Update now';
      }
    }

    const skStatus = document.getElementById('sg-sk-upd-status');
    const skApply = document.getElementById('sg-sk-apply-upd');
    const skCheck = document.getElementById('sg-sk-check-upd');
    if (skStatus) {
      skStatus.textContent = hasUpd
        ? `Update v${c.latestVersion} available`
        : isOfflineErr
          ? sgFormatUpdateError(c, curVer)
          : `Photorium v${curVer} (up to date)`;
    }
    if (skCheck && !skCheck.disabled) {
      skCheck.textContent = isOfflineErr ? 'Retry Check' : 'Refresh Status';
    }
    if (skApply) {
      skApply.hidden = !hasUpd;
      skApply.disabled = !hasUpd;
    }

    const bannerApply = document.getElementById('sg-apply-update-btn');
    if (bannerApply && !hasUpd) {
      bannerApply.hidden = true;
    }
  }

  function injectUpdateSurfaces() {
    const hb = document.getElementById('hb');
    const topEl = document.getElementById('top');
    if (topEl && !document.getElementById('sg-top-upd-btn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'sg-top-upd-btn';
      b.setAttribute('aria-label', 'Refresh update status');
      b.title = 'Refresh update status';
      b.textContent = 'v' + String(window.__PHOTORIUM_VERSION__ || '1.86.12').replace(/^v/i, '');
      b.onclick = async () => {
        b.disabled = true;
        b.textContent = 'Checking…';
        try {
          await checkForUpdates(true, getStoredCustomFeed(), true);
        } finally {
          b.disabled = false;
          syncGlobalUpdateSurfaces();
        }
      };
      if (hb && hb.parentNode === topEl) topEl.insertBefore(b, hb);
      else topEl.appendChild(b);
    }

    const diagPane = document.getElementById('cfgPaneDiag');
    if (diagPane && !document.getElementById('sg-diag-update-card')) {
      const card = document.createElement('div');
      card.id = 'sg-diag-update-card';
      card.className = 'cfg-card';
      card.style.marginTop = '12px';
      card.innerHTML = `
        <b class="hd" style="margin-top:0">Software Updates &amp; Differential Sync</b>
        <p id="sg-diag-upd-status" class="muted" role="status" style="margin:4px 0 8px">Checking version status...</p>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" id="sg-diag-check-upd">Refresh Status</button>
          <button type="button" id="sg-diag-apply-upd" hidden>Update now</button>
        </div>
      `;
      diagPane.appendChild(card);
      card.querySelector('#sg-diag-check-upd')?.addEventListener('click', async () => {
        await checkForUpdates(true, getStoredCustomFeed(), true);
        syncGlobalUpdateSurfaces();
      });
      card.querySelector('#sg-diag-apply-upd')?.addEventListener('click', () => performAppUpdate());
    }

    const skDlg = document.getElementById('sk');
    if (skDlg && !document.getElementById('sg-sk-update-bar')) {
      const bar = document.createElement('div');
      bar.id = 'sg-sk-update-bar';
      bar.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid rgba(148,163,184,0.22);font-size:12px;';
      bar.innerHTML = `
        <span id="sg-sk-upd-status" class="muted" role="status" style="flex:1">Photorium v1.86.12</span>
        <button type="button" id="sg-sk-check-upd">Refresh Status</button>
        <button type="button" id="sg-sk-apply-upd" hidden>Update now</button>
      `;
      skDlg.appendChild(bar);
      bar.querySelector('#sg-sk-check-upd')?.addEventListener('click', async () => {
        await checkForUpdates(true, getStoredCustomFeed(), true);
        syncGlobalUpdateSurfaces();
      });
      bar.querySelector('#sg-sk-apply-upd')?.addEventListener('click', () => performAppUpdate());
    }
    syncGlobalUpdateSurfaces();
  }

  window.addEventListener('sg:update-status-changed', (ev) => syncGlobalUpdateSurfaces(ev?.detail));
  window.checkForAppUpdates = (feedUrl, forceFresh = true) => checkForUpdates(true, feedUrl, forceFresh);
  window.applyAppDeltaUpdate = () => performAppUpdate();
  window.sgUpdater = {
    check: (feedUrl, forceFresh = true) => checkForUpdates(true, feedUrl, forceFresh),
    checkQuiet: (feedUrl, forceFresh = false) => checkForUpdates(false, feedUrl, forceFresh),
    apply: () => performAppUpdate(),
    getStatus: () => window.__SG_LAST_UPDATE_CHECK__ || null,
    getCustomFeed: getStoredCustomFeed,
    setCustomFeed: (u) => setStoredCustomFeed(u),
    setProgress: setProgressUI,
  };
  window.simulateUpdateAvailable = (testVer = '1.86.12') => {
    window.__LATEST_DETECTED_VERSION__ = testVer;
    window.__SG_LAST_UPDATE_CHECK__ = {
      currentVersion: String(window.__PHOTORIUM_VERSION__ || '1.86.12'),
      latestVersion: testVer,
      hasUpdate: true,
      deltaSupported: false,
      changedFiles: [],
    };
    const desc = document.getElementById('sg-upd-desc-text');
    const btn = document.getElementById('sg-apply-update-btn');
    setUpdateBannerHeading('available', 'New Update Available');
    if (desc) {
      desc.textContent = `A newer version of Photorium (v${testVer}) is ready. Refresh now to get the latest features.`;
    }
    if (btn) btn.hidden = false;
    updateBanner.hidden = false;
    syncGlobalUpdateSurfaces({ check: window.__SG_LAST_UPDATE_CHECK__ });
  };

  injectUpdateSurfaces();
  setTimeout(() => checkForUpdates(false), 800);
  setInterval(() => checkForUpdates(false), 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdates(false);
  });
  window.addEventListener('focus', () => checkForUpdates(false));
  window.addEventListener('online', () => checkForUpdates(false));
})();
