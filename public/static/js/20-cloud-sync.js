/* Photorium Cloud — Cross-Device Account Cloud Vault + Real-Time Firestore Sync */
(() => {
  if (window.__SG_CLOUD_SYNC_INIT__) return;
  window.__SG_CLOUD_SYNC_INIT__ = true;

  const AUTO_SYNC_KEY = 'sg.cloudAutoSync';
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function detectDeviceLabel() {
    try {
      const ua = navigator.userAgent || '';
      const os = /iPhone/i.test(ua)
        ? 'iPhone'
        : /iPad/i.test(ua)
          ? 'iPad'
          : /Android/i.test(ua)
            ? 'Android'
            : /Mac OS X/i.test(ua)
              ? 'Mac'
              : /Windows/i.test(ua)
                ? 'Windows'
                : /Linux/i.test(ua)
                  ? 'Linux'
                  : 'Device';
      const br = /Edg\//i.test(ua)
        ? 'Edge'
        : /Chrome\//i.test(ua)
          ? 'Chrome'
          : /Firefox\//i.test(ua)
            ? 'Firefox'
            : /Safari\//i.test(ua)
              ? 'Safari'
              : 'Web';
      return `${os} · ${br}`.slice(0, 60);
    } catch (_) {
      return 'Web Device';
    }
  }

  function isAutoSyncEnabled() {
    try {
      return localStorage.getItem(AUTO_SYNC_KEY) !== '0';
    } catch (_) {
      return true;
    }
  }

  function setAutoSyncEnabled(v) {
    try {
      localStorage.setItem(AUTO_SYNC_KEY, v ? '1' : '0');
    } catch (_) {}
  }

  function formatBytes(bytes) {
    const b = Math.max(0, Number(bytes || 0));
    if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  const DEVICE_LABEL = detectDeviceLabel();
  const state = {
    uid: '',
    email: '',
    emailVerified: false,
    items: [],
    localItems: [],
    remoteDocs: [],
    presets: [],
    collections: [],
    usedBytes: 0,
    localUsedBytes: 0,
    quotaBytes: 15 * 1024 * 1024 * 1024,
    syncState: 'idle', // idle | syncing | synced | error
    statusText: 'Sign in to connect your cross-device Photorium Cloud.',
    activeTab: 'all', // all | local | remote | presets | shares
    selectedFolder: 'all', // all | RAWs & Originals | Client Deliverables | Camera Captures | Photos & Edits | ai-sorted | trash | custom folder
    customFolders: [],
    localFolders: [],
    remoteFolders: [],
    shares: [],
    localShares: [],
    remoteShares: [],
    selectedCloudIds: new Set(),
    showNewFolderInput: false,
    viewMode: (function () {
      try { return localStorage.getItem('sg.cloudView') || 'grid'; } catch (_) { return 'grid'; }
    })(),
    search: '',
    busy: false,
  };

  let unsubPhotos = null;
  let unsubPresets = null;
  let unsubCollections = null;
  let unsubFolders = null;
  let unsubShares = null;
  let draggedCloudId = null;
  let patchSyncTimer = null;
  const pendingPatchIds = new Set();
  const suppressedPatchIds = new Set();
  const suppressedPresetNames = new Set();
  const uploadedStorageCache = new Map();
  const inFlightDownloads = new Map();

  // Mount top-bar Cloud button next to Account/File controls
  const top = document.getElementById('top');
  const cloudBtn = document.createElement('button');
  cloudBtn.id = 'sg-cloud-btn';
  cloudBtn.type = 'button';
  cloudBtn.dataset.state = 'idle';
  cloudBtn.title = 'Photorium Cloud — Access your photos, edits & presets from every device online';
  cloudBtn.innerHTML = `<span class="sg-cld-dot" aria-hidden="true"></span><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg><span class="sg-cld-lbl">Cloud</span><span class="sg-cld-cnt muted" id="sg-cld-cnt"></span>`;
  if (top) {
    const pubBtn = document.getElementById('sg-pub-btn');
    const hb = document.getElementById('hb');
    if (pubBtn && pubBtn.parentNode === top) top.insertBefore(cloudBtn, pubBtn);
    else if (hb && hb.parentNode === top) top.insertBefore(cloudBtn, hb);
    else top.appendChild(cloudBtn);
  }

  // Create Cloud Drawer/Dialog
  const dlg = document.createElement('dialog');
  dlg.id = 'sg-cloud-dlg';
  dlg.setAttribute('aria-label', 'Photorium Cloud');
  dlg.innerHTML = `
    <div class="sg-cld-shell">
      <div class="sg-cld-head">
        <div class="sg-cld-title">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#3dd6ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
          <div>
            <h2>Photorium Cloud</h2>
            <div class="sg-cld-sub" id="sg-cld-account">Not signed in · ${esc(DEVICE_LABEL)}</div>
          </div>
        </div>
        <div class="sg-cld-head-acts">
          <button type="button" id="sg-cld-popout-btn" title="Toggle Fullscreen Google-Drive-Style Window">⛶ Drive Window</button>
          <button type="button" id="sg-cld-refresh">Refresh</button>
          <button type="button" id="sg-cld-close">Close</button>
        </div>
      </div>

      <div class="sg-cld-bar">
        <div class="sg-cld-quota-wrap">
          <div class="sg-cld-quota-top">
            <span id="sg-cld-quota-text">Cloud Storage: 0 B of 15.00 GB used · 0 items</span>
            <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12px">
              <input type="checkbox" id="sg-cld-autosync"> Auto-sync new imports, edits &amp; presets
            </label>
          </div>
          <div class="sg-cld-meter"><i id="sg-cld-meter-fill"></i></div>
        </div>
        <div class="sg-cld-actions">
          <input type="file" id="sg-cld-upload-input" multiple accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2,.pef,.srw" hidden>
          <button type="button" class="sg-cld-pri" id="sg-cld-upload-btn">+ Upload to Cloud</button>
          <button type="button" class="sg-cld-share-btn" id="sg-cld-generate-share-btn" title="Generate a Public or Private Client Delivery Link">↗ Generate Share Link</button>
          <button type="button" id="sg-cld-sync-up-btn">Sync Library → Cloud</button>
          <button type="button" id="sg-cld-sync-down-btn">Pull Cloud → Studio</button>
        </div>
      </div>

      <div class="sg-cld-controls">
        <div class="sg-cld-tabs" id="sg-cld-tabs">
          <button type="button" data-tab="all" class="on">All Cloud Photos</button>
          <button type="button" data-tab="local">On This Device</button>
          <button type="button" data-tab="remote">Cloud Only</button>
          <button type="button" data-tab="presets">Cloud Presets</button>
          <button type="button" data-tab="shares">Shared Links</button>
        </div>
        <div class="sg-cld-search-wrap">
          <input type="search" id="sg-cld-search" placeholder="Search filename, camera, keyword...">
          <div class="sg-cld-view-toggle" id="sg-cld-view-toggle">
            <button type="button" class="active" data-view="grid" title="Grid View">⊞ Grid</button>
            <button type="button" data-view="list" title="List View">☰ List</button>
          </div>
        </div>
      </div>

      <div class="sg-cld-status-strip">
        <span id="sg-cld-status-msg">Ready.</span>
        <span class="muted" id="sg-cld-rt-badge">Real-time sync inactive</span>
      </div>

      <div class="sg-cld-body" id="sg-cld-body"></div>
    </div>
  `;
  document.body.appendChild(dlg);

  const cntEl = document.getElementById('sg-cld-cnt');
  const accEl = document.getElementById('sg-cld-account');
  const quotaTextEl = document.getElementById('sg-cld-quota-text');
  const meterFillEl = document.getElementById('sg-cld-meter-fill');
  const autoSyncCb = document.getElementById('sg-cld-autosync');
  const statusMsgEl = document.getElementById('sg-cld-status-msg');
  const rtBadgeEl = document.getElementById('sg-cld-rt-badge');
  const bodyEl = document.getElementById('sg-cld-body');
  const uploadInput = document.getElementById('sg-cld-upload-input');
  const searchInput = document.getElementById('sg-cld-search');

  if (autoSyncCb) autoSyncCb.checked = isAutoSyncEnabled();

  function setButtonState(st, txt) {
    state.syncState = st;
    if (txt) state.statusText = txt;
    cloudBtn.dataset.state = st;
    const activeCount = state.items.filter((x) => !x.deleted).length;
    if (cntEl) cntEl.textContent = activeCount ? String(activeCount) : '';
    if (statusMsgEl && txt) statusMsgEl.textContent = txt;
  }

  function localPhotoBySha(sha) {
    if (!sha || !Array.isArray(window.PH)) return null;
    return window.PH.find((p) => p && p.sha && String(p.sha).toLowerCase() === String(sha).toLowerCase()) || null;
  }

  function localPhotoByCloudId(cloudId) {
    if (!cloudId || !Array.isArray(window.PH)) return null;
    const prefix = String(cloudId).replace(/^cld_/, '').toLowerCase();
    return window.PH.find((p) => p && p.sha && String(p.sha).toLowerCase().startsWith(prefix)) || null;
  }

  function countForFolder(name) {
    if (name === 'all') {
      return state.items.filter((x) => !x.deleted).length;
    }
    if (name === 'trash') {
      return state.items.filter((x) => Boolean(x.deleted)).length;
    }
    if (name === 'ai-sorted') {
      return state.items.filter(
        (x) =>
          !x.deleted &&
          x.folderCategory &&
          x.folderCategory !== 'Photos & Edits' &&
          x.folderCategory !== 'RAWs & Originals' &&
          x.folderCategory !== 'Client Deliverables' &&
          x.folderCategory !== 'Camera Captures'
      ).length;
    }
    return state.items.filter(
      (x) => !x.deleted && (x.parentFolderPath === name || x.folderCategory === name)
    ).length;
  }

  function rebuildMergedItems() {
    const byId = new Map();
    for (const loc of state.localItems || []) {
      if (!loc || !loc.cloudId) continue;
      byId.set(loc.cloudId, {
        ...loc,
        inLocalVault: true,
        remoteOnly: false,
      });
    }
    for (const rd of state.remoteDocs || []) {
      if (!rd || !rd.cloudId) continue;
      if (rd.thumbUrl || rd.fileUrl || rd.thumbDataUrl) {
        const prev = uploadedStorageCache.get(rd.cloudId) || {};
        uploadedStorageCache.set(rd.cloudId, {
          thumbUrl: rd.thumbUrl || prev.thumbUrl || '',
          fileUrl: rd.fileUrl || prev.fileUrl || '',
          thumbDataUrl: rd.thumbDataUrl || prev.thumbDataUrl || '',
        });
      }
      const existing = byId.get(rd.cloudId);
      if (existing) {
        const locTs = Date.parse(existing.updatedAt || existing.createdAt || 0) || 0;
        const remTs = Date.parse(rd.updatedAt || rd.createdAt || 0) || 0;
        if (remTs >= locTs || (!existing.edit && rd.editJson)) {
          existing.edit = rd.editJson || existing.edit || '';
          existing.rating = rd.rating !== undefined ? Number(rd.rating || 0) : existing.rating;
          existing.flag = rd.flag || existing.flag || 'none';
          existing.keywords = rd.keywords !== undefined ? rd.keywords : existing.keywords;
          if (rd.parentFolderPath) existing.parentFolderPath = rd.parentFolderPath;
          if (rd.folderCategory) existing.folderCategory = rd.folderCategory;
          if (rd.deleted !== undefined) existing.deleted = rd.deleted ? 1 : 0;
          if (rd.updatedAt) existing.updatedAt = rd.updatedAt;
        }
        existing.remoteThumbUrl = rd.thumbUrl || existing.remoteThumbUrl || '';
        existing.remoteFileUrl = rd.fileUrl || existing.remoteFileUrl || '';
        existing.thumbDataUrl = rd.thumbDataUrl || existing.thumbDataUrl || '';
        existing.inCloudFirestore = true;
      } else {
        const folderCat = rd.folderCategory || rd.parentFolderPath || 'Photos & Edits';
        byId.set(rd.cloudId, {
          cloudId: rd.cloudId,
          sha: rd.sha,
          filename: rd.filename || 'photo.jpg',
          ext: rd.ext || 'jpg',
          bytes: Number(rd.bytes || 0),
          width: Number(rd.width || 0),
          height: Number(rd.height || 0),
          edit: rd.editJson || '',
          rating: Number(rd.rating || 0),
          flag: rd.flag || 'none',
          keywords: rd.keywords || '',
          camera: rd.camera || '',
          deviceLabel: rd.deviceLabel || 'Cloud Device',
          folderCategory: folderCat,
          parentFolderPath: rd.parentFolderPath || folderCat,
          deleted: rd.deleted ? 1 : 0,
          createdAt: rd.createdAt || new Date().toISOString(),
          updatedAt: rd.updatedAt || rd.createdAt || new Date().toISOString(),
          thumbUrl: rd.thumbUrl || rd.thumbDataUrl || '',
          fileUrl: rd.fileUrl || '',
          downloadUrl: rd.fileUrl || '',
          thumbDataUrl: rd.thumbDataUrl || '',
          remoteOnly: true,
          inLocalVault: false,
          inCloudFirestore: true,
        });
      }
    }
    const merged = Array.from(byId.values()).sort(
      (a, b) => (Date.parse(b.updatedAt || b.createdAt || 0) || 0) - (Date.parse(a.updatedAt || a.createdAt || 0) || 0)
    );
    state.items = merged;
    const sumBytes = merged.reduce((acc, it) => acc + (it.deleted ? 0 : Number(it.bytes || 0)), 0);
    state.usedBytes = Math.max(Number(state.localUsedBytes || 0), sumBytes);
    const activeCount = merged.filter((x) => !x.deleted).length;
    if (cntEl) cntEl.textContent = activeCount ? String(activeCount) : '';
  }

  function rebuildMergedFolders() {
    const map = new Map();
    (state.localFolders || []).forEach((f) => {
      if (f && (f.folderId || f.name)) map.set(f.folderId || f.name, f);
    });
    (state.remoteFolders || []).forEach((rf) => {
      if (!rf || !rf.name) return;
      map.set(rf.folderId || rf.name, {
        folderId: rf.folderId,
        name: rf.name,
        path: rf.path || `/${rf.name}`,
        color: rf.color || '',
        createdAt: rf.createdAt,
      });
    });
    state.customFolders = Array.from(map.values()).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }

  function renderDialog() {
    if (accEl) {
      accEl.textContent = state.email
        ? `${state.email} · This device: ${DEVICE_LABEL}`
        : `Sign in required · ${DEVICE_LABEL}`;
    }
    const activeCount = state.items.filter((x) => !x.deleted).length;
    if (quotaTextEl) {
      quotaTextEl.textContent = `Cloud Storage: ${formatBytes(state.usedBytes)} of ${formatBytes(state.quotaBytes)} used · ${activeCount} photo${activeCount === 1 ? '' : 's'}`;
    }
    if (meterFillEl) {
      const pct = state.quotaBytes > 0 ? Math.min(100, (state.usedBytes / state.quotaBytes) * 100) : 0;
      meterFillEl.style.width = `${Math.max(activeCount ? 2 : 0, pct).toFixed(1)}%`;
    }
    if (rtBadgeEl) {
      rtBadgeEl.textContent = !state.uid
        ? 'Sign in for cross-device cloud access'
        : state.emailVerified
          ? 'Real-time cross-device sync active'
          : 'Local cloud active (verify email to sync across devices)';
    }

    const viewToggleBtns = document.querySelectorAll('#sg-cld-view-toggle button');
    viewToggleBtns.forEach((b) => b.classList.toggle('active', b.dataset.view === state.viewMode));

    if (!bodyEl) return;

    if (!state.uid) {
      bodyEl.innerHTML = `
        <div class="sg-cld-empty">
          <h3>Sign in to Access Your Online Cloud</h3>
          <p>Every Photorium account includes private online storage for your photos, non-destructive edits, presets, and collections across all your devices.</p>
          <button type="button" class="sg-cld-pri" id="sg-cld-signin-cta">Open Account Sign-In</button>
        </div>`;
      document.getElementById('sg-cld-signin-cta')?.addEventListener('click', () => {
        dlg.close();
        document.getElementById('sg-pub-btn')?.click();
      });
      return;
    }

    if (state.activeTab === 'presets') {
      if (!state.presets.length) {
        bodyEl.innerHTML = `
          <div class="sg-cld-empty">
            <h3>No Cloud Presets Synced Yet</h3>
            <p>Save any Develop preset or click "Sync Library → Cloud" to access your looks on every browser and device.</p>
          </div>`;
        return;
      }
      bodyEl.innerHTML = `
        <div class="sg-cld-preset-list">
          ${state.presets
            .map(
              (pr) => `
              <div class="sg-cld-preset-row">
                <div>
                  <div class="sg-cld-fn">${esc(pr.name)}</div>
                  <div class="sg-cld-info">Updated ${new Date(pr.updatedAt).toLocaleString()}</div>
                </div>
                <div style="display:flex;gap:6px">
                  <button type="button" data-preset-import="${esc(pr.presetId)}">Sync to Studio</button>
                  <button type="button" class="sg-cld-del" data-preset-del="${esc(pr.presetId)}">Delete</button>
                </div>
              </div>`
            )
            .join('')}
        </div>`;
      return;
    }

    if (state.activeTab === 'shares') {
      const sharesList = Array.isArray(state.shares) ? state.shares : [];
      if (!sharesList.length) {
        bodyEl.innerHTML = `
          <div class="sg-cld-empty">
            <h3>No Client Delivery Links Yet</h3>
            <p>Select one or more photos—or click "↗ Generate Share Link" on any folder—to create a public or passcode-protected read-only Client Preview gallery.</p>
            <button type="button" class="sg-cld-pri" id="sg-cld-empty-share">↗ Create Client Share Link</button>
          </div>`;
        document.getElementById('sg-cld-empty-share')?.addEventListener('click', () => {
          openShareModal({ targetType: 'folder', folderName: state.selectedFolder === 'trash' ? 'all' : state.selectedFolder });
        });
        return;
      }
      bodyEl.innerHTML = `
        <div class="sg-cld-shares-list">
          ${sharesList
            .map((sh) => {
              const targetLabel =
                sh.targetType === 'folder' && sh.folderName
                  ? `Folder: ${sh.folderName === 'all' ? 'All Cloud Files' : sh.folderName}`
                  : `${(sh.cloudIds || []).length} Photo(s)`;
              const likedCnt = Array.isArray(sh.likedCloudIds) ? sh.likedCloudIds.length : 0;
              const shareUrl = sh.shareUrl || `/client/share/${sh.shareId}`;
              return `
                <div class="sg-cld-share-row ${sh.revoked ? 'revoked' : ''}">
                  <div class="sg-cld-share-main">
                    <div class="sg-cld-fn">${esc(sh.title || 'Client Delivery')}</div>
                    <div class="sg-cld-info">Token: ${esc(sh.shareId)} · Created ${new Date(sh.createdAt || Date.now()).toLocaleString()}</div>
                    <div class="sg-cld-share-badges">
                      <span class="sg-cld-share-pill">${esc(targetLabel)}</span>
                      <span class="sg-cld-share-pill ${sh.accessMode === 'private' ? 'priv' : ''}">${sh.accessMode === 'private' ? '🔒 Private' : '🌐 Public'}</span>
                      <span class="sg-cld-share-pill likes">♥ ${likedCnt} Liked</span>
                      <span class="sg-cld-share-pill">${sh.allowDownload ? 'Downloads On' : 'View Only'}</span>
                      ${sh.revoked ? '<span class="sg-cld-share-pill revoked">Revoked</span>' : ''}
                    </div>
                  </div>
                  <div class="sg-cld-share-acts">
                    <a href="${esc(shareUrl)}" target="_blank" rel="noopener noreferrer" class="sg-cld-pri">Open Preview ↗</a>
                    <button type="button" data-share-copy="${esc(shareUrl)}">Copy Link</button>
                    <button type="button" data-share-toggle-dl="${esc(sh.shareId)}">${sh.allowDownload ? 'Disable DL' : 'Enable DL'}</button>
                    <button type="button" data-share-toggle-revoked="${esc(sh.shareId)}">${sh.revoked ? 'Restore' : 'Revoke'}</button>
                    <button type="button" class="sg-cld-del" data-share-del="${esc(sh.shareId)}">Delete</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>`;
      return;
    }

    const q = state.search.trim().toLowerCase();
    const filtered = state.items.filter((it) => {
      const localMatch = localPhotoBySha(it.sha);
      if (state.activeTab === 'local' && !localMatch) return false;
      if (state.activeTab === 'remote' && localMatch) return false;
      if (state.selectedFolder === 'trash') {
        if (!it.deleted) return false;
      } else {
        if (it.deleted) return false;
        if (state.selectedFolder !== 'all') {
          if (state.selectedFolder === 'ai-sorted') {
            if (!it.folderCategory || it.folderCategory === 'Photos & Edits') return false;
          } else {
            const matchCat =
              it.parentFolderPath === state.selectedFolder || it.folderCategory === state.selectedFolder;
            if (!matchCat) return false;
          }
        }
      }
      if (!q) return true;
      return (
        String(it.filename || '').toLowerCase().includes(q) ||
        String(it.camera || '').toLowerCase().includes(q) ||
        String(it.keywords || '').toLowerCase().includes(q) ||
        String(it.deviceLabel || '').toLowerCase().includes(q)
      );
    });

    const pctQuota = state.quotaBytes > 0 ? Math.min(100, (state.usedBytes / state.quotaBytes) * 100) : 0;

    const sidebarHtml = `
      <div class="sg-cld-sidebar">
        <div class="sg-cld-sidebar-head">
          <h4>Folders</h4>
        </div>
        <button type="button" class="sg-cld-new-folder-btn" id="sg-cld-new-folder-btn">
          + New Folder
        </button>
        ${
          state.showNewFolderInput
            ? `
          <form class="sg-cld-folder-form" id="sg-cld-new-folder-form">
            <input type="text" id="sg-cld-new-folder-name" placeholder="Folder name..." maxlength="50" required autofocus>
            <div class="sg-cld-folder-form-acts">
              <button type="button" id="sg-cld-cancel-folder">Cancel</button>
              <button type="submit" class="sg-cld-pri">Create</button>
            </div>
          </form>`
            : ''
        }
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'all' ? 'active' : ''}" data-folder="all">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">📁 All Files</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="all" title="Share All Files with Client">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('all')}</span>
        </button>
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'RAWs & Originals' ? 'active' : ''}" data-folder="RAWs & Originals">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">📷 RAWs & Originals</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="RAWs & Originals" title="Share Folder">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('RAWs & Originals')}</span>
        </button>
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'Client Deliverables' ? 'active' : ''}" data-folder="Client Deliverables">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">🎁 Client Deliverables</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="Client Deliverables" title="Share Folder">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('Client Deliverables')}</span>
        </button>
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'Camera Captures' ? 'active' : ''}" data-folder="Camera Captures">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">📸 Camera Captures</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="Camera Captures" title="Share Folder">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('Camera Captures')}</span>
        </button>
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'Photos & Edits' ? 'active' : ''}" data-folder="Photos & Edits">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">✨ Photos & Edits</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="Photos & Edits" title="Share Folder">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('Photos & Edits')}</span>
        </button>
        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'ai-sorted' ? 'active' : ''}" data-folder="ai-sorted">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">🤖 AI Sorted</span>
          <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="ai-sorted" title="Share Folder">↗</span>
          <span class="sg-cld-folder-badge">${countForFolder('ai-sorted')}</span>
        </button>

        ${
          state.customFolders.length
            ? `
          <div class="sg-cld-sidebar-head" style="margin-top:12px">
            <h4>My Folders</h4>
          </div>
          ${state.customFolders
            .map(
              (f) => `
            <button type="button" class="sg-cld-folder-item ${state.selectedFolder === f.name ? 'active' : ''}" data-folder="${esc(f.name)}" title="${esc(f.name)}">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">📁 ${esc(f.name)}</span>
              <span role="button" tabindex="0" class="sg-cld-folder-share" data-folder-share="${esc(f.name)}" title="Share Folder with Client">↗</span>
              <span class="sg-cld-folder-badge">${countForFolder(f.name)}</span>
              <span class="sg-cld-folder-del" data-folder-del="${esc(f.folderId)}" title="Delete Folder">✕</span>
            </button>`
            )
            .join('')}
        `
            : ''
        }

        <button type="button" class="sg-cld-folder-item ${state.selectedFolder === 'trash' ? 'active' : ''}" data-folder="trash" style="margin-top:auto">
          🗑️ Trash
          <span class="sg-cld-folder-badge">${countForFolder('trash')}</span>
        </button>

        <div style="padding:10px 4px 4px;border-top:1px solid rgba(140,180,255,0.1);margin-top:10px">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:#8ba2bf;margin-bottom:5px">
            <span>Quota (15 GB)</span>
            <span>${formatBytes(state.usedBytes)}</span>
          </div>
          <div class="sg-cld-meter" style="height:5px">
            <i style="width:${Math.max(state.items.length ? 2 : 0, pctQuota).toFixed(1)}%"></i>
          </div>
        </div>
      </div>
    `;

    const selCount = state.selectedCloudIds.size;
    const selBarHtml = selCount
      ? `
        <div class="sg-cld-sel-bar">
          <span><b>${selCount}</b> photo${selCount === 1 ? '' : 's'} selected</span>
          <div class="sg-cld-sel-acts">
            <button type="button" class="sg-cld-pri" id="sg-cld-sel-share">↗ Share Selected</button>
            <button type="button" id="sg-cld-sel-clear">Clear</button>
          </div>
        </div>`
      : '';

    let contentHtml = '';
    if (!filtered.length) {
      contentHtml = `
        <div class="sg-cld-empty" style="margin:20px">
          <h3>${state.items.length ? 'No Photos in this Folder' : 'Your Photorium Cloud is Empty'}</h3>
          <p>${state.items.length ? 'Try selecting another folder or clearing your search.' : 'Upload photos directly or sync your active Studio Library so you can edit them from any device online.'}</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="sg-cld-pri" id="sg-cld-empty-upload">+ Upload Photos to Cloud</button>
            <button type="button" id="sg-cld-empty-sync">Sync Library → Cloud</button>
          </div>
        </div>`;
    } else if (state.viewMode === 'list') {
      contentHtml = `
        <div class="sg-cld-list">
          <div class="sg-cld-list-head with-check">
            <span></span>
            <span></span>
            <span>File Name</span>
            <span>Folder</span>
            <span>Size</span>
            <span>Rating</span>
            <span>Date</span>
            <span style="text-align:right">Actions</span>
          </div>
          ${filtered
            .map((it) => {
              const localMatch = localPhotoBySha(it.sha) || localPhotoByCloudId(it.cloudId);
              const hasEdit = Boolean(it.edit && it.edit.length > 2);
              const stars = it.rating ? '★'.repeat(it.rating) : '—';
              const folderLabel = it.parentFolderPath || it.folderCategory || 'Photos & Edits';
              const checked = state.selectedCloudIds.has(it.cloudId);
              const thumbSrc = it.thumbUrl || it.remoteThumbUrl || it.thumbDataUrl || '';
              const fallbackAttr = it.thumbDataUrl && thumbSrc !== it.thumbDataUrl ? ` data-fb-thumb="${esc(it.thumbDataUrl)}"` : '';
              const dlHref = it.downloadUrl || it.fileUrl || it.remoteFileUrl || '';
              const statusLabel = localMatch ? 'In Workspace' : it.remoteOnly ? 'Cloud Only' : 'Synced Vault';
              return `
                <div class="sg-cld-list-row with-check ${checked ? 'selected' : ''}" draggable="true" data-cloud-id="${esc(it.cloudId)}">
                  <input type="checkbox" class="sg-cld-list-check" data-cloud-select="${esc(it.cloudId)}" ${checked ? 'checked' : ''} aria-label="Select ${esc(it.filename)}">
                  <div class="sg-cld-list-thumb">
                    ${thumbSrc
                      ? `<img loading="lazy" decoding="async" src="${esc(thumbSrc)}"${fallbackAttr} alt="${esc(it.filename)}" onerror="if(this.dataset.fbThumb&&this.src!==this.dataset.fbThumb){this.src=this.dataset.fbThumb;}else{this.style.opacity='0.25';}">`
                      : `<span class="muted" style="font-size:10px">${esc((it.ext || 'IMG').toUpperCase())}</span>`}
                  </div>
                  <div class="sg-cld-list-fn" title="${esc(it.filename)}">
                    ${esc(it.filename)}
                    <span class="sg-cld-badge ${localMatch ? 'local' : ''}" style="margin-left:6px;font-size:9.5px">${statusLabel}</span>
                    ${hasEdit ? '<span class="sg-cld-badge edited" style="margin-left:4px;font-size:9.5px">Edited</span>' : ''}
                  </div>
                  <div class="sg-cld-list-folder" title="${esc(folderLabel)}">
                    📁 ${esc(folderLabel)}
                  </div>
                  <div>${formatBytes(it.bytes)}</div>
                  <div style="color:#ffcc00">${stars}</div>
                  <div class="muted">${new Date(it.updatedAt).toLocaleDateString()}</div>
                  <div class="sg-cld-list-acts">
                    <button type="button" class="sg-cld-open" data-cloud-open="${esc(it.cloudId)}">Open</button>
                    <button type="button" class="sg-cld-share-btn" data-cloud-share="${esc(it.cloudId)}" title="Share with Client">Share ↗</button>
                    ${dlHref
                      ? `<a href="${esc(dlHref)}" target="_blank" rel="noopener noreferrer" download="${esc(it.filename)}" title="Download Original">↓</a>`
                      : `<button type="button" data-cloud-download="${esc(it.cloudId)}" title="Download to Device">↓</button>`}
                    <button type="button" class="sg-cld-del" data-cloud-del="${esc(it.cloudId)}" title="Remove">✕</button>
                  </div>
                </div>`;
            })
            .join('')}
        </div>`;
    } else {
      contentHtml = `
        <div class="sg-cld-grid" style="padding:16px;overflow-y:auto;max-height:calc(90vh - 210px)">
          ${filtered
            .map((it) => {
              const localMatch = localPhotoBySha(it.sha) || localPhotoByCloudId(it.cloudId);
              const hasEdit = Boolean(it.edit && it.edit.length > 2);
              const stars = it.rating ? '★'.repeat(it.rating) + ' ' : '';
              const dims = it.width && it.height ? `${it.width}×${it.height}` : (it.ext || 'IMG').toUpperCase();
              const folderLabel = it.parentFolderPath || it.folderCategory || 'Photos & Edits';
              const checked = state.selectedCloudIds.has(it.cloudId);
              const thumbSrc = it.thumbUrl || it.remoteThumbUrl || it.thumbDataUrl || '';
              const fallbackAttr = it.thumbDataUrl && thumbSrc !== it.thumbDataUrl ? ` data-fb-thumb="${esc(it.thumbDataUrl)}"` : '';
              const dlHref = it.downloadUrl || it.fileUrl || it.remoteFileUrl || '';
              const statusLabel = localMatch ? 'In Workspace' : it.remoteOnly ? 'Cloud Only' : 'Synced Vault';
              return `
                <article class="sg-cld-card ${checked ? 'selected' : ''}" draggable="true" data-cloud-id="${esc(it.cloudId)}">
                  <div class="sg-cld-thumb">
                    <label class="sg-cld-check" title="Select for Client Share">
                      <input type="checkbox" data-cloud-select="${esc(it.cloudId)}" ${checked ? 'checked' : ''}>
                    </label>
                    ${thumbSrc
                      ? `<img loading="lazy" decoding="async" src="${esc(thumbSrc)}"${fallbackAttr} alt="${esc(it.filename)}" onerror="if(this.dataset.fbThumb&&this.src!==this.dataset.fbThumb){this.src=this.dataset.fbThumb;}else{this.style.opacity='0.25';}">`
                      : `<div style="width:100%;height:100%;display:grid;place-items:center;color:#7e93b4;font-size:12px">${esc((it.ext || 'IMG').toUpperCase())}</div>`}
                    <div class="sg-cld-badges">
                      <span class="sg-cld-badge ${localMatch ? 'local' : ''}">${statusLabel}</span>
                      ${hasEdit ? '<span class="sg-cld-badge edited">Edited</span>' : ''}
                    </div>
                  </div>
                  <div class="sg-cld-meta">
                    <div class="sg-cld-fn" title="${esc(it.filename)}">${esc(it.filename)}</div>
                    <div class="sg-cld-info">${stars}${esc(dims)} · ${formatBytes(it.bytes)}${it.camera ? ' · ' + esc(it.camera) : ''}</div>
                    <div class="sg-cld-info" style="color:#6be4ff">📁 ${esc(folderLabel)}</div>
                    <div class="sg-cld-info">${esc(it.deviceLabel || 'Cloud Vault')} · ${new Date(it.updatedAt).toLocaleDateString()}</div>
                  </div>
                  <div class="sg-cld-card-acts">
                    <button type="button" class="sg-cld-open" data-cloud-open="${esc(it.cloudId)}">Open</button>
                    <button type="button" class="sg-cld-share-btn" data-cloud-share="${esc(it.cloudId)}" title="Share with Client">Share ↗</button>
                    ${dlHref
                      ? `<a href="${esc(dlHref)}" target="_blank" rel="noopener noreferrer" download="${esc(it.filename)}" title="Download Original">↓</a>`
                      : `<button type="button" data-cloud-download="${esc(it.cloudId)}" title="Download to Device">↓</button>`}
                    <button type="button" class="sg-cld-del" data-cloud-del="${esc(it.cloudId)}" title="Remove">✕</button>
                  </div>
                </article>`;
            })
            .join('')}
        </div>`;
    }

    bodyEl.innerHTML = `
      <div class="sg-cld-main-layout">
        ${sidebarHtml}
        <div class="sg-cld-content-area" id="sg-cld-content-area">
          ${selBarHtml}
          ${contentHtml}
        </div>
      </div>
    `;

    document.getElementById('sg-cld-sel-share')?.addEventListener('click', () => {
      openShareModal({ targetType: 'files', cloudIds: Array.from(state.selectedCloudIds) });
    });
    document.getElementById('sg-cld-sel-clear')?.addEventListener('click', () => {
      state.selectedCloudIds.clear();
      renderDialog();
    });

    document.getElementById('sg-cld-new-folder-btn')?.addEventListener('click', () => {
      state.showNewFolderInput = true;
      renderDialog();
      setTimeout(() => document.getElementById('sg-cld-new-folder-name')?.focus(), 50);
    });
    document.getElementById('sg-cld-cancel-folder')?.addEventListener('click', () => {
      state.showNewFolderInput = false;
      renderDialog();
    });
    document.getElementById('sg-cld-new-folder-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const inp = document.getElementById('sg-cld-new-folder-name');
      const val = inp?.value?.trim();
      if (val) await createCustomFolder(val);
    });

    document.getElementById('sg-cld-empty-upload')?.addEventListener('click', () => uploadInput?.click());
    document.getElementById('sg-cld-empty-sync')?.addEventListener('click', () => syncEntireLibraryToCloud());
  }

  async function fetchFolders() {
    if (!state.uid) return;
    try {
      const [localResp, remoteFolders] = await Promise.all([
        fetch('/api/cloud/folders').catch(() => null),
        state.emailVerified && window.sgFirebase?.fetchCloudFolders
          ? window.sgFirebase.fetchCloudFolders().catch(() => null)
          : Promise.resolve(null),
      ]);
      if (localResp && localResp.ok) {
        const j = await localResp.json().catch(() => ({}));
        if (Array.isArray(j.userFolders)) {
          state.localFolders = j.userFolders;
        }
      }
      if (Array.isArray(remoteFolders)) {
        state.remoteFolders = remoteFolders;
      }
      rebuildMergedFolders();
      if (dlg.open) renderDialog();
    } catch (_) {}
  }

  async function createCustomFolder(rawName) {
    const name = String(rawName || '').trim();
    if (!name) return;
    setButtonState('syncing', `Creating folder "${name}"...`);
    try {
      const r = await fetch('/api/cloud/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, path: '/' + name }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Failed to create folder');
      const fld = j.folder;
      if (fld) {
        if (!state.localFolders.some((f) => f.folderId === fld.folderId)) {
          state.localFolders.push(fld);
        }
        if (state.emailVerified && window.sgFirebase?.upsertCloudFolder) {
          await window.sgFirebase.upsertCloudFolder({
            folderId: fld.folderId,
            name: fld.name,
            path: fld.path,
          }).catch(() => {});
        }
        rebuildMergedFolders();
      }
      state.showNewFolderInput = false;
      state.selectedFolder = name;
      setButtonState('synced', `Folder "${name}" created.`);
      renderDialog();
    } catch (err) {
      setButtonState('error', `Create folder failed: ${err?.message || err}`);
      renderDialog();
    }
  }

  async function deleteCustomFolder(folderId) {
    const fld = state.customFolders.find((f) => f.folderId === folderId);
    if (!fld) return;
    if (!confirm(`Delete folder "${fld.name}"? Photos in this folder will be moved to "Photos & Edits".`)) return;
    setButtonState('syncing', `Deleting folder "${fld.name}"...`);
    try {
      const r = await fetch(`/api/cloud/folders/${encodeURIComponent(folderId)}`, {
        method: 'DELETE',
      });
      if (!r.ok && r.status !== 404) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to delete folder');
      }
      if (state.emailVerified && window.sgFirebase?.deleteCloudFolder) {
        await window.sgFirebase.deleteCloudFolder(folderId).catch(() => {});
      }
      state.localFolders = state.localFolders.filter((f) => f.folderId !== folderId);
      state.remoteFolders = state.remoteFolders.filter((f) => f.folderId !== folderId);
      rebuildMergedFolders();
      state.items.forEach((it) => {
        if (it.parentFolderPath === fld.name || it.folderCategory === fld.name) {
          it.parentFolderPath = 'Photos & Edits';
          it.folderCategory = 'Photos & Edits';
        }
      });
      if (state.selectedFolder === fld.name) {
        state.selectedFolder = 'all';
      }
      setButtonState('synced', `Folder "${fld.name}" deleted.`);
      renderDialog();
    } catch (err) {
      setButtonState('error', `Delete folder failed: ${err?.message || err}`);
      renderDialog();
    }
  }

  async function movePhotoToFolder(cloudId, targetFolder) {
    if (!cloudId || !targetFolder || targetFolder === 'all') return;
    const it = state.items.find((x) => x.cloudId === cloudId);
    const fname = it ? it.filename : 'photo';
    setButtonState('syncing', `Moving "${fname}" to ${targetFolder}...`);
    try {
      const isTrash = targetFolder.toLowerCase() === 'trash';
      const r = await fetch('/api/cloud/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cloudIds: [cloudId], targetFolder }),
      });
      if (!r.ok && r.status !== 404 && !it?.remoteOnly) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to move photo');
      }

      if (state.emailVerified && window.sgFirebase) {
        if (isTrash && it && typeof window.sgFirebase.upsertCloudPhoto === 'function') {
          await window.sgFirebase.upsertCloudPhoto({
            cloudId: it.cloudId,
            sha: it.sha,
            filename: it.filename,
            ext: it.ext,
            bytes: it.bytes,
            width: it.width,
            height: it.height,
            rating: it.rating,
            flag: it.flag,
            keywords: it.keywords,
            editJson: it.edit || '',
            camera: it.camera || '',
            deviceLabel: it.deviceLabel || DEVICE_LABEL,
            deleted: true,
            parentFolderPath: 'Trash',
            folderCategory: 'Trash',
          }).catch(() => {});
        } else if (typeof window.sgFirebase.updateCloudPhotoFolder === 'function') {
          await window.sgFirebase.updateCloudPhotoFolder(cloudId, targetFolder).catch(() => {});
        }
      }

      const updateItem = (obj) => {
        if (!obj) return;
        if (isTrash) {
          obj.deleted = 1;
        } else {
          obj.deleted = 0;
          obj.folderCategory = targetFolder;
          obj.parentFolderPath = targetFolder;
        }
      };
      updateItem(it);
      updateItem(state.localItems.find((x) => x.cloudId === cloudId));
      const rd = state.remoteDocs.find((x) => x.cloudId === cloudId);
      if (rd) {
        rd.deleted = isTrash;
        if (!isTrash) {
          rd.folderCategory = targetFolder;
          rd.parentFolderPath = targetFolder;
        }
      }
      setButtonState('synced', `Moved "${fname}" to ${targetFolder}.`);
      renderDialog();
    } catch (err) {
      setButtonState('error', `Move failed: ${err?.message || err}`);
      renderDialog();
    }
  }

  function applyRemoteCloudFolders(remoteFolders) {
    if (!Array.isArray(remoteFolders)) return;
    state.remoteFolders = remoteFolders;
    rebuildMergedFolders();
    if (dlg.open) renderDialog();
  }

  async function refreshCloudList(opts = { quiet: false }) {
    if (!state.uid) {
      state.localItems = [];
      state.remoteDocs = [];
      state.items = [];
      state.usedBytes = 0;
      state.localUsedBytes = 0;
      setButtonState('idle', 'Sign in to access Photorium Cloud.');
      if (dlg.open) renderDialog();
      return;
    }
    if (!opts.quiet) setButtonState('syncing', 'Refreshing Photorium Cloud...');
    try {
      const [localRes, remoteRes] = await Promise.all([
        fetch('/api/cloud/list').catch(() => null),
        state.emailVerified && window.sgFirebase?.fetchCloudPhotos
          ? window.sgFirebase.fetchCloudPhotos().catch(() => null)
          : Promise.resolve(null),
      ]);
      if (localRes && !localRes.ok) {
        if (localRes.status === 401 || localRes.status === 402) {
          if (Array.isArray(remoteRes)) {
            state.remoteDocs = remoteRes;
            rebuildMergedItems();
            if (dlg.open) renderDialog();
          }
          setButtonState('idle', 'Sign in with an active plan or VIP access to use Photorium Cloud.');
          return;
        }
        throw new Error(`HTTP ${localRes.status}`);
      }
      if (localRes && localRes.ok) {
        const j = await localRes.json();
        state.localItems = Array.isArray(j.items) ? j.items : [];
        state.localUsedBytes = Number(j.usedBytes || 0);
        state.quotaBytes = Number(j.quotaBytes || state.quotaBytes);
      }
      if (Array.isArray(remoteRes)) {
        state.remoteDocs = remoteRes;
      }
      rebuildMergedItems();
      const activeCount = state.items.filter((x) => !x.deleted).length;
      setButtonState('synced', `Cloud synced · ${activeCount} photo${activeCount === 1 ? '' : 's'} ready across devices.`);
      if (dlg.open) renderDialog();
    } catch (err) {
      setButtonState('error', `Cloud sync check failed: ${err?.message || 'offline'}`);
      if (dlg.open) renderDialog();
    }
  }

  async function buildCompactThumbDataUrl(blob) {
    try {
      if (!blob || !blob.size || typeof createImageBitmap !== 'function') return '';
      const bmp = await createImageBitmap(blob);
      try {
        const maxSide = 200;
        const scale = Math.min(1, maxSide / Math.max(1, bmp.width, bmp.height));
        const tw = Math.max(24, Math.round(bmp.width * scale));
        const th = Math.max(24, Math.round(bmp.height * scale));
        const cv = document.createElement('canvas');
        cv.width = tw;
        cv.height = th;
        const ctx = cv.getContext('2d');
        if (!ctx) return '';
        ctx.drawImage(bmp, 0, 0, tw, th);
        const dataUrl = cv.toDataURL('image/jpeg', 0.62);
        return dataUrl && dataUrl.length <= 46000 ? dataUrl : '';
      } finally {
        bmp.close();
      }
    } catch (_) {
      return '';
    }
  }

  async function mirrorAssetToFirestore(item, opts = {}) {
    if (!item || !state.emailVerified || !window.sgFirebase?.upsertCloudPhoto) return;
    const uploadBinary = opts.uploadBinary !== false;
    try {
      const cached = uploadedStorageCache.get(item.cloudId) || {};
      let fileUrl = cached.fileUrl || item.remoteFileUrl || (item.fileUrl && /^https?:\/\//i.test(item.fileUrl) ? item.fileUrl : '');
      let thumbUrl = cached.thumbUrl || item.remoteThumbUrl || '';
      let thumbDataUrl = cached.thumbDataUrl || item.thumbDataUrl || '';

      if (uploadBinary) {
        if (!fileUrl && typeof window.sgFirebase.uploadProjectFileToStorage === 'function' && item.fileUrl) {
          try {
            const fileResp = await fetch(item.fileUrl);
            if (fileResp.ok) {
              const fileBlob = await fileResp.blob();
              fileUrl = await window.sgFirebase.uploadProjectFileToStorage(item.cloudId, fileBlob, item.ext || 'jpg');
            }
          } catch (stErr) {
            console.warn('[Photorium Cloud] Original file Storage upload deferred:', stErr?.message || stErr);
          }
        }
        if ((!thumbUrl || !thumbDataUrl) && item.thumbUrl && !String(item.thumbUrl).startsWith('data:')) {
          try {
            const thumbResp = await fetch(item.thumbUrl);
            if (thumbResp.ok) {
              const thumbBlob = await thumbResp.blob();
              if (!thumbUrl && typeof window.sgFirebase.uploadCloudThumbToStorage === 'function') {
                try {
                  thumbUrl = await window.sgFirebase.uploadCloudThumbToStorage(item.cloudId, thumbBlob);
                } catch (thErr) {
                  console.warn('[Photorium Cloud] Thumbnail Storage upload fallback:', thErr?.message || thErr);
                }
              }
              if (!thumbUrl && !thumbDataUrl) {
                thumbDataUrl = await buildCompactThumbDataUrl(thumbBlob);
              }
            }
          } catch (_) {}
        }
      }

      if (fileUrl || thumbUrl || thumbDataUrl) {
        uploadedStorageCache.set(item.cloudId, { fileUrl, thumbUrl, thumbDataUrl });
      }

      await window.sgFirebase.upsertCloudPhoto({
        cloudId: item.cloudId,
        sha: item.sha,
        filename: item.filename,
        ext: item.ext,
        bytes: item.bytes,
        width: item.width,
        height: item.height,
        rating: item.rating,
        flag: item.flag,
        keywords: item.keywords,
        editJson: item.edit || '',
        camera: item.camera || '',
        deviceLabel: item.deviceLabel || DEVICE_LABEL,
        deleted: Boolean(item.deleted),
        parentFolderPath: item.parentFolderPath || item.folderCategory || 'Photos & Edits',
        folderCategory: item.folderCategory || item.parentFolderPath || 'Photos & Edits',
        thumbUrl: thumbUrl || undefined,
        fileUrl: fileUrl || undefined,
        thumbDataUrl: !thumbUrl && thumbDataUrl ? thumbDataUrl : undefined,
      });
    } catch (err) {
      console.warn('[Photorium Cloud] Firestore sync failed:', err?.message || err);
    }
  }

  async function ensureCloudAssetDownloadedLocally(item) {
    if (!item || !item.cloudId) throw new Error('Invalid cloud asset.');
    if (!item.remoteOnly) return item;
    if (inFlightDownloads.has(item.cloudId)) {
      return await inFlightDownloads.get(item.cloudId);
    }
    const task = (async () => {
      const fileUrl = item.fileUrl || item.remoteFileUrl || '';
      let fileBlob = null;
      if (window.sgFirebase?.downloadProjectFileBlob) {
        fileBlob = await window.sgFirebase.downloadProjectFileBlob(item.cloudId, item.ext || 'jpg', fileUrl);
      } else if (fileUrl) {
        const resp = await fetch(fileUrl);
        if (!resp.ok) throw new Error(`Remote download failed (${resp.status}).`);
        fileBlob = await resp.blob();
      }
      if (!fileBlob || !fileBlob.size) {
        throw new Error('This photo file was not uploaded to Cloud Storage from the original device yet.');
      }

      const fd = new FormData();
      fd.append('deviceLabel', item.deviceLabel || DEVICE_LABEL);
      const fileName = item.filename || `${item.cloudId}.${item.ext || 'jpg'}`;
      fd.append('files', new File([fileBlob], fileName, { type: fileBlob.type || 'application/octet-stream' }), fileName);
      const upResp = await fetch('/api/cloud/upload', { method: 'POST', body: fd });
      const upJson = await upResp.json().catch(() => ({}));
      if (!upResp.ok || !Array.isArray(upJson.uploaded) || !upJson.uploaded.length) {
        throw new Error(upJson.error || upJson.errors?.[0] || 'Could not save downloaded cloud file locally.');
      }
      const saved = upJson.uploaded[0];
      await fetch(`/api/cloud/item/${encodeURIComponent(saved.cloudId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          edit: item.edit || '',
          rating: Number(item.rating || 0),
          flag: item.flag || 'none',
          keywords: item.keywords || '',
          parentFolderPath: item.parentFolderPath || item.folderCategory || 'Photos & Edits',
          folderCategory: item.folderCategory || item.parentFolderPath || 'Photos & Edits',
        }),
      }).catch(() => {});

      saved.edit = item.edit || saved.edit || '';
      saved.rating = Number(item.rating || 0);
      saved.flag = item.flag || 'none';
      saved.keywords = item.keywords || '';
      saved.remoteOnly = false;
      const idx = state.localItems.findIndex((x) => x.cloudId === saved.cloudId);
      if (idx >= 0) state.localItems[idx] = saved;
      else state.localItems.unshift(saved);
      rebuildMergedItems();
      return saved;
    })();
    inFlightDownloads.set(item.cloudId, task);
    try {
      return await task;
    } finally {
      inFlightDownloads.delete(item.cloudId);
    }
  }

  async function syncLocalPhotoToCloud(photo) {
    if (!photo || !photo.id || !state.uid) return null;
    try {
      const r = await fetch('/api/cloud/sync-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoId: photo.id,
          edit: photo.edit || '',
          rating: Number(photo.rating || 0),
          flag: photo.flag || 'none',
          keywords: photo.keywords || '',
          deviceLabel: DEVICE_LABEL,
        }),
      });
      if (!r.ok) return null;
      const j = await r.json();
      if (j.item) {
        const idx = state.localItems.findIndex((x) => x.cloudId === j.item.cloudId);
        if (idx >= 0) state.localItems[idx] = j.item;
        else state.localItems.unshift(j.item);
        if (j.usedBytes !== undefined) state.localUsedBytes = Number(j.usedBytes);
        await mirrorAssetToFirestore(j.item, { uploadBinary: true });
        rebuildMergedItems();
      }
      return j.item || null;
    } catch (_) {
      return null;
    }
  }

  async function syncLocalPresetsToCloud() {
    if (!state.emailVerified || !window.sgFirebase?.upsertCloudPreset) return;
    try {
      const r = await fetch('/presets');
      if (!r.ok) return;
      const rows = await r.json();
      if (!Array.isArray(rows)) return;
      for (const pr of rows) {
        if (!pr?.name) continue;
        await window.sgFirebase.upsertCloudPreset({ name: pr.name, data: pr.data || {} });
      }
    } catch (_) {}
  }

  async function syncLocalCollectionsToCloud() {
    if (!state.emailVerified || !window.sgFirebase?.upsertCloudCollection) return;
    try {
      const r = await fetch('/collections');
      if (!r.ok) return;
      const cols = await r.json();
      if (!Array.isArray(cols)) return;
      for (const c of cols) {
        if (!c?.name) continue;
        const pr = await fetch('/photos?coll=' + encodeURIComponent(c.id));
        const cPhotos = pr.ok ? await pr.json() : [];
        const cloudIds = Array.isArray(cPhotos)
          ? cPhotos.filter((p) => p?.sha).map((p) => 'cld_' + String(p.sha).slice(0, 32))
          : [];
        await window.sgFirebase.upsertCloudCollection({ name: c.name, photoCloudIds: cloudIds });
      }
    } catch (_) {}
  }

  async function syncEntireLibraryToCloud() {
    if (!state.uid) {
      setButtonState('idle', 'Sign in first to sync your library to Cloud.');
      renderDialog();
      return;
    }
    if (state.busy) return;
    state.busy = true;
    setButtonState('syncing', 'Syncing workspace photos, edits & presets to Photorium Cloud...');
    renderDialog();
    try {
      if (typeof window.refresh === 'function') await window.refresh();
      const photos = Array.isArray(window.PH) ? window.PH.filter((p) => !p.master) : [];
      let done = 0;
      for (const p of photos) {
        await syncLocalPhotoToCloud(p);
        done++;
        setButtonState('syncing', `Syncing to Cloud (${done}/${photos.length}): ${p.filename}`);
      }
      await syncLocalPresetsToCloud();
      await syncLocalCollectionsToCloud();
      await refreshCloudList({ quiet: true });
      setButtonState('synced', `All ${done} workspace photos & presets synced to your Photorium Cloud.`);
    } finally {
      state.busy = false;
      if (dlg.open) renderDialog();
    }
  }

  async function pullAllFromCloud() {
    if (!state.uid) return;
    if (state.busy) return;
    state.busy = true;
    setButtonState('syncing', 'Pulling missing Cloud photos & latest edits into Studio...');
    renderDialog();
    try {
      await refreshCloudList({ quiet: true });
      const activeItems = state.items.filter((it) => !it.deleted);
      let pulled = 0;
      let skipped = 0;
      for (const it of activeItems) {
        const local = localPhotoBySha(it.sha) || localPhotoByCloudId(it.cloudId);
        if (!local) {
          try {
            if (it.remoteOnly) {
              await ensureCloudAssetDownloadedLocally(it);
            }
            const r = await fetch(`/api/cloud/pull/${encodeURIComponent(it.cloudId)}`, { method: 'POST' });
            if (r.ok) pulled++;
            else skipped++;
          } catch (_) {
            skipped++;
          }
        } else if (
          (it.edit && it.edit !== (local.edit || '')) ||
          Number(it.rating || 0) !== Number(local.rating || 0) ||
          (it.flag || 'none') !== (local.flag || 'none')
        ) {
          suppressedPatchIds.add(local.id);
          await fetch('/photos/' + local.id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              edit: it.edit || '',
              rating: Number(it.rating || 0),
              flag: it.flag || 'none',
              keywords: it.keywords || '',
            }),
          });
          setTimeout(() => suppressedPatchIds.delete(local.id), 1200);
        }
      }
      if (state.collections.length) {
        await applyRemoteCloudCollections(state.collections);
      }
      if (typeof window.refresh === 'function') await window.refresh();
      if (typeof window.loadPresets === 'function') await window.loadPresets();
      if (typeof window.loadColls === 'function') await window.loadColls();
      const note = skipped ? ` (${skipped} cloud item(s) had no binary file)` : '';
      setButtonState('synced', pulled ? `Pulled ${pulled} photo${pulled === 1 ? '' : 's'} & latest edits from Cloud.${note}` : `Studio workspace is up to date with Photorium Cloud.${note}`);
    } finally {
      state.busy = false;
      if (dlg.open) renderDialog();
    }
  }

  async function openCloudPhotoInDevelop(cloudId) {
    setButtonState('syncing', 'Opening cloud photo in Studio Develop...');
    try {
      const it = state.items.find((x) => x.cloudId === cloudId);
      if (it && it.remoteOnly) {
        setButtonState('syncing', `Downloading "${it.filename}" from Photorium Cloud...`);
        await ensureCloudAssetDownloadedLocally(it);
      }
      const r = await fetch(`/api/cloud/pull/${encodeURIComponent(cloudId)}`, { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.id) throw new Error(j.error || 'Pull failed');
      if (typeof window.refresh === 'function') await window.refresh();
      if (dlg.open) dlg.close();
      if (typeof window.openPhoto === 'function') await window.openPhoto(j.id);
      if (typeof window.setMod === 'function') window.setMod('dev');
      setButtonState('synced', 'Loaded from Photorium Cloud.');
    } catch (err) {
      setButtonState('error', `Could not open cloud photo: ${err?.message || err}`);
      if (dlg.open) renderDialog();
    }
  }

  async function deleteCloudAsset(cloudId) {
    if (!confirm('Remove this photo from your online Photorium Cloud across all devices?')) return;
    setButtonState('syncing', 'Removing photo from Photorium Cloud...');
    const target = state.items.find((x) => x.cloudId === cloudId);
    try {
      const r = await fetch(`/api/cloud/item/${encodeURIComponent(cloudId)}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok && r.status !== 404) throw new Error(j.error || 'Delete failed');
      if (state.emailVerified && window.sgFirebase) {
        if (window.sgFirebase.deleteCloudPhoto) {
          await window.sgFirebase.deleteCloudPhoto(cloudId).catch(() => {});
        }
        if (window.sgFirebase.deleteProjectFileFromStorage && target?.ext) {
          await window.sgFirebase.deleteProjectFileFromStorage(cloudId, target.ext).catch(() => {});
        }
        if (window.sgFirebase.deleteCloudThumbFromStorage) {
          await window.sgFirebase.deleteCloudThumbFromStorage(cloudId).catch(() => {});
        }
      }
      state.localItems = state.localItems.filter((x) => x.cloudId !== cloudId);
      state.remoteDocs = state.remoteDocs.filter((x) => x.cloudId !== cloudId);
      if (j.usedBytes !== undefined) state.localUsedBytes = Number(j.usedBytes);
      rebuildMergedItems();
      setButtonState('synced', 'Removed from Photorium Cloud.');
      renderDialog();
    } catch (err) {
      setButtonState('error', `Delete failed: ${err?.message || err}`);
    }
  }

  async function syncShareToFirestore(sh) {
    if (!sh || !sh.shareId || !state.emailVerified || !window.sgFirebase?.upsertCloudShare) return;
    try {
      await window.sgFirebase.upsertCloudShare({
        shareId: sh.shareId,
        title: sh.title || 'Client Photo Delivery',
        targetType: sh.targetType === 'folder' ? 'folder' : 'files',
        folderName: sh.folderName || '',
        cloudIds: Array.isArray(sh.cloudIds) ? sh.cloudIds : [],
        accessMode: sh.accessMode === 'private' ? 'private' : 'public',
        allowDownload: Boolean(sh.allowDownload),
        likedCloudIds: Array.isArray(sh.likedCloudIds) ? sh.likedCloudIds : [],
        revoked: Boolean(sh.revoked),
      });
    } catch (_) {}
  }

  async function fetchShares() {
    if (!state.uid) return;
    try {
      const r = await fetch('/api/cloud/shares');
      if (!r.ok) return;
      const j = await r.json().catch(() => ({}));
      if (Array.isArray(j.shares)) {
        const fsMap = new Map((state.shares || []).map((x) => [x.shareId, x]));
        state.shares = j.shares;
        if (state.emailVerified && window.sgFirebase?.upsertCloudShare) {
          for (const srv of j.shares) {
            const prev = fsMap.get(srv.shareId);
            const srvLikes = JSON.stringify(srv.likedCloudIds || []);
            const prevLikes = JSON.stringify(prev?.likedCloudIds || []);
            if (!prev || srvLikes !== prevLikes) {
              syncShareToFirestore(srv);
            }
          }
        }
        if (dlg.open && state.activeTab === 'shares') renderDialog();
      }
    } catch (_) {}
  }

  function applyRemoteCloudShares(remoteShares) {
    if (!Array.isArray(remoteShares)) return;
    const srvMap = new Map((state.shares || []).map((x) => [x.shareId, x]));
    const merged = remoteShares.map((rs) => {
      const existing = srvMap.get(rs.shareId);
      const liked = Array.isArray(existing?.likedCloudIds) && existing.likedCloudIds.length >= (rs.likedCloudIds || []).length
        ? existing.likedCloudIds
        : (rs.likedCloudIds || []);
      return {
        ...existing,
        ...rs,
        likedCloudIds: liked,
        shareUrl: `/client/share/${rs.shareId}`,
      };
    });
    for (const s of state.shares || []) {
      if (!merged.some((m) => m.shareId === s.shareId)) merged.push(s);
    }
    state.shares = merged;
    if (dlg.open && state.activeTab === 'shares') renderDialog();
  }

  async function toggleShareField(shareId, patch) {
    setButtonState('syncing', 'Updating client delivery link...');
    try {
      const r = await fetch(`/api/cloud/shares/${encodeURIComponent(shareId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.share) throw new Error(j.error || 'Failed to update share link');
      const idx = state.shares.findIndex((s) => s.shareId === shareId);
      if (idx >= 0) {
        state.shares[idx] = { ...state.shares[idx], ...j.share, shareUrl: `/client/share/${shareId}` };
        await syncShareToFirestore(state.shares[idx]);
      }
      setButtonState('synced', 'Delivery link updated.');
      if (dlg.open) renderDialog();
    } catch (err) {
      setButtonState('error', err?.message || 'Could not update share link.');
    }
  }

  async function deleteCloudShareItem(shareId) {
    if (!confirm('Delete this client share link permanently? Clients will no longer be able to access it.')) return;
    setButtonState('syncing', 'Deleting delivery link...');
    try {
      const r = await fetch(`/api/cloud/shares/${encodeURIComponent(shareId)}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Failed to delete share link');
      if (state.emailVerified && window.sgFirebase?.deleteCloudShare) {
        await window.sgFirebase.deleteCloudShare(shareId).catch(() => {});
      }
      state.shares = state.shares.filter((s) => s.shareId !== shareId);
      setButtonState('synced', 'Delivery link deleted.');
      if (dlg.open) renderDialog();
    } catch (err) {
      setButtonState('error', err?.message || 'Delete failed.');
    }
  }

  async function openShareModal(inputOpts) {
    const opts = Array.isArray(inputOpts)
      ? { targetType: 'files', cloudIds: inputOpts }
      : (inputOpts || {});
    const targetType = opts.targetType === 'folder' ? 'folder' : 'files';
    const folderName = String(opts.folderName || '').trim();
    const cloudIds = Array.isArray(opts.cloudIds) ? opts.cloudIds : [];
    if (targetType === 'files' && !cloudIds.length) {
      setButtonState('error', 'Select at least one photo or choose a folder to share.');
      return;
    }

    const defaultTitle =
      targetType === 'folder' && folderName && folderName !== 'all'
        ? folderName
        : 'Client Photo Delivery';
    const targetSummary =
      targetType === 'folder'
        ? `Folder: ${folderName === 'all' ? 'All Active Cloud Photos' : folderName}`
        : `${cloudIds.length} Selected Photo${cloudIds.length === 1 ? '' : 's'}`;

    const modal = document.createElement('div');
    modal.className = 'sg-cld-share-modal';
    let accessMode = 'public';

    modal.innerHTML = `
      <div class="sg-cld-share-box">
        <h3>Generate Client Share Link</h3>
        <div class="sg-cld-share-target">${esc(targetSummary)} · Read-only Client Preview</div>
        <label>Gallery Title
          <input type="text" id="sg-share-title" maxlength="120" value="${esc(defaultTitle)}">
        </label>
        <div>
          <div style="font-size:12.5px;color:#9fb0cb;margin-bottom:6px">Access Level</div>
          <div class="sg-cld-share-mode">
            <button type="button" class="on" data-mode="public">🌐 Public Link</button>
            <button type="button" data-mode="private">🔒 Private (Passcode)</button>
          </div>
        </div>
        <label id="sg-share-pass-wrap" style="display:none">Access Passcode (min 4 characters)
          <input type="password" id="sg-share-pass" maxlength="64" placeholder="Enter client passcode…">
        </label>
        <label style="flex-direction:row;align-items:center;gap:8px;cursor:pointer">
          <input type="checkbox" id="sg-share-dl" checked> Allow client to download liked/all original files
        </label>
        <div id="sg-share-err" class="sg-cld-share-err" style="display:none"></div>
        <div id="sg-share-result" style="display:none;padding:11px;background:rgba(53,212,154,0.12);border:1px solid rgba(53,212,154,0.4);border-radius:8px;font-size:12.5px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <b>Client Delivery Link Ready</b>
            <span id="sg-share-token-out" class="muted" style="font-size:11px"></span>
          </div>
          <input type="text" id="sg-share-url-out" readonly style="width:100%;margin-top:6px;background:rgba(0,0,0,0.3);color:#7df2c3;border:1px solid rgba(53,212,154,0.3);border-radius:6px;padding:6px">
          <div class="sg-cld-share-res-acts">
            <button type="button" id="sg-share-copy-btn">Copy Link</button>
            <a id="sg-share-preview-link" href="#" target="_blank" rel="noopener noreferrer" class="sg-cld-pri">Open Client Preview ↗</a>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px">
          <button type="button" id="sg-share-cancel">Close</button>
          <button type="button" class="sg-cld-pri" id="sg-share-submit">Generate Share Link</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const passWrap = modal.querySelector('#sg-share-pass-wrap');
    const errEl = modal.querySelector('#sg-share-err');
    const modeBtns = modal.querySelectorAll('.sg-cld-share-mode button');
    modeBtns.forEach((btn) => {
      btn.onclick = () => {
        accessMode = btn.dataset.mode === 'private' ? 'private' : 'public';
        modeBtns.forEach((b) => b.classList.toggle('on', b === btn));
        if (passWrap) passWrap.style.display = accessMode === 'private' ? 'flex' : 'none';
        if (errEl) errEl.style.display = 'none';
      };
    });

    modal.querySelector('#sg-share-cancel').onclick = () => modal.remove();
    modal.querySelector('#sg-share-submit').onclick = async () => {
      if (errEl) errEl.style.display = 'none';
      const title = modal.querySelector('#sg-share-title').value.trim() || defaultTitle;
      const password = modal.querySelector('#sg-share-pass').value.trim();
      const allowDownload = modal.querySelector('#sg-share-dl').checked;
      if (accessMode === 'private' && password.length < 4) {
        if (errEl) {
          errEl.textContent = 'Private share links require a passcode of at least 4 characters.';
          errEl.style.display = 'block';
        }
        return;
      }
      try {
        const r = await fetch('/api/cloud/shares', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            targetType,
            folderName,
            cloudIds,
            accessMode,
            password: accessMode === 'private' ? password : '',
            allowDownload,
          }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'Failed to create share link');

        await syncShareToFirestore(j);
        await fetchShares();

        const fullUrl = location.origin + j.shareUrl;
        const resBox = modal.querySelector('#sg-share-result');
        const outInp = modal.querySelector('#sg-share-url-out');
        const tokOut = modal.querySelector('#sg-share-token-out');
        const prevLink = modal.querySelector('#sg-share-preview-link');
        const copyBtn = modal.querySelector('#sg-share-copy-btn');

        resBox.style.display = 'block';
        outInp.value = fullUrl;
        if (tokOut) tokOut.textContent = j.shareId;
        if (prevLink) prevLink.href = j.shareUrl;
        outInp.select();
        try { await navigator.clipboard.writeText(fullUrl); } catch (_) {}
        if (copyBtn) {
          copyBtn.onclick = async () => {
            try { await navigator.clipboard.writeText(fullUrl); } catch (_) {}
            copyBtn.textContent = 'Copied!';
          };
        }
        modal.querySelector('#sg-share-submit').textContent = 'Link Copied!';
      } catch (err) {
        if (errEl) {
          errEl.textContent = err?.message || 'Failed to create share link';
          errEl.style.display = 'block';
        }
      }
    };
  }

  async function handleDirectUpload(files) {
    if (!files || !files.length) return;
    if (!state.uid) {
      setButtonState('idle', 'Sign in first before uploading to Photorium Cloud.');
      renderDialog();
      return;
    }
    setButtonState('syncing', `Uploading ${files.length} photo${files.length === 1 ? '' : 's'} to Photorium Cloud...`);
    renderDialog();
    try {
      const fd = new FormData();
      fd.append('deviceLabel', DEVICE_LABEL);
      for (const f of files) fd.append('files', f, f.name);
      const r = await fetch('/api/cloud/upload', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Upload failed (${r.status})`);
      const uploaded = Array.isArray(j.uploaded) ? j.uploaded : [];
      for (const it of uploaded) {
        await mirrorAssetToFirestore(it);
      }
      await refreshCloudList({ quiet: true });
      const msg = j.errors?.length
        ? `Uploaded ${uploaded.length} file(s); ${j.errors.length} skipped.`
        : `Uploaded ${uploaded.length} photo(s) to Photorium Cloud.`;
      setButtonState('synced', msg);
    } catch (err) {
      setButtonState('error', err?.message || 'Cloud upload failed.');
    }
    if (dlg.open) renderDialog();
  }

  async function applyRemoteCloudPhotos(remoteDocs) {
    if (!Array.isArray(remoteDocs)) return;
    state.remoteDocs = remoteDocs;
    rebuildMergedItems();
    let changedWorkspace = false;
    for (const rd of remoteDocs) {
      const local = localPhotoBySha(rd.sha) || localPhotoByCloudId(rd.cloudId);
      if (local && local.id) {
        const differs =
          (rd.editJson || '') !== (local.edit || '') ||
          Number(rd.rating || 0) !== Number(local.rating || 0) ||
          (rd.flag || 'none') !== (local.flag || 'none') ||
          (rd.keywords || '') !== (local.keywords || '');
        if (differs) {
          suppressedPatchIds.add(local.id);
          await fetch('/photos/' + local.id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              edit: rd.editJson || '',
              rating: Number(rd.rating || 0),
              flag: rd.flag || 'none',
              keywords: rd.keywords || '',
            }),
          }).catch(() => {});
          await fetch(`/api/cloud/item/${encodeURIComponent(rd.cloudId)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              edit: rd.editJson || '',
              rating: Number(rd.rating || 0),
              flag: rd.flag || 'none',
              keywords: rd.keywords || '',
            }),
          }).catch(() => {});
          Object.assign(local, {
            edit: rd.editJson || '',
            rating: Number(rd.rating || 0),
            flag: rd.flag || 'none',
            keywords: rd.keywords || '',
          });
          setTimeout(() => suppressedPatchIds.delete(local.id), 1500);
          changedWorkspace = true;
        }
      }
    }
    const activeCount = state.items.filter((x) => !x.deleted).length;
    if (changedWorkspace) {
      if (typeof window.refreshCls === 'function') window.refreshCls();
      if (typeof window.mark === 'function') window.mark();
      setButtonState('synced', `Synced live edits from another device (${activeCount} cloud items).`);
    } else if (activeCount > 0 && state.syncState !== 'syncing') {
      setButtonState('synced', `Cloud synced · ${activeCount} photo${activeCount === 1 ? '' : 's'} ready across devices.`);
    }
    if (dlg.open) renderDialog();
  }

  async function applyRemoteCloudPresets(remotePresets) {
    state.presets = Array.isArray(remotePresets) ? remotePresets : [];
    if (!state.presets.length) {
      if (dlg.open) renderDialog();
      return;
    }
    try {
      const r = await fetch('/presets');
      const existing = r.ok ? await r.json() : [];
      const existingNames = new Set((Array.isArray(existing) ? existing : []).map((p) => String(p.name || '').trim()));
      let added = 0;
      for (const rp of state.presets) {
        if (!rp?.name || existingNames.has(rp.name.trim())) continue;
        let parsed = {};
        try { parsed = JSON.parse(rp.dataJson || '{}'); } catch (_) {}
        suppressedPresetNames.add(rp.name.trim());
        const pr = await fetch('/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: rp.name, data: parsed }),
        });
        setTimeout(() => suppressedPresetNames.delete(rp.name.trim()), 1500);
        if (pr.ok) added++;
      }
      if (added > 0 && typeof window.loadPresets === 'function') {
        await window.loadPresets();
      }
    } catch (_) {}
    if (dlg.open) renderDialog();
  }

  async function applyRemoteCloudCollections(remoteCols) {
    state.collections = Array.isArray(remoteCols) ? remoteCols : [];
    if (!state.collections.length) return;
    try {
      const r = await fetch('/collections');
      if (!r.ok) return;
      const existing = await r.json();
      const byName = new Map((Array.isArray(existing) ? existing : []).map((c) => [String(c.name || '').trim().toLowerCase(), c]));
      let added = 0;
      for (const rc of state.collections) {
        if (!rc?.name) continue;
        let coll = byName.get(rc.name.trim().toLowerCase());
        if (!coll) {
          const cr = await fetch('/collections', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: rc.name }),
          });
          if (cr.ok) {
            coll = await cr.json().catch(() => null);
            added++;
          }
        }
        if (coll && coll.id && Array.isArray(rc.photoCloudIds) && rc.photoCloudIds.length) {
          const localIds = rc.photoCloudIds
            .map((cid) => localPhotoByCloudId(cid))
            .filter((p) => p && p.id)
            .map((p) => p.id);
          if (localIds.length) {
            await fetch('/collections/' + encodeURIComponent(coll.id) + '/photos', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids: localIds }),
            }).catch(() => {});
          }
        }
      }
      if (added > 0 && typeof window.loadColls === 'function') {
        await window.loadColls();
      }
    } catch (_) {}
  }

  function stopCloudSubscriptions() {
    [unsubPhotos, unsubPresets, unsubCollections, unsubFolders, unsubShares].forEach((fn) => {
      if (typeof fn === 'function') {
        try { fn(); } catch (_) {}
      }
    });
    unsubPhotos = unsubPresets = unsubCollections = unsubFolders = unsubShares = null;
  }

  function startAccountCloud(fbState) {
    const user = fbState && fbState.user ? fbState.user : null;
    const nextUid = user && user.uid ? String(user.uid) : '';
    const provider = String(user?.authProvider || '').toLowerCase();
    const nextVerified = Boolean(
      user &&
        (fbState?.cloudAllowed ||
          user.cloudAllowed ||
          user.emailVerified ||
          provider === 'google' ||
          provider === 'facebook' ||
          provider === 'apple' ||
          window.sgFirebase?.isCloudAllowed?.())
    );
    if (!nextUid) {
      stopCloudSubscriptions();
      state.uid = '';
      state.email = '';
      state.emailVerified = false;
      state.items = [];
      state.localItems = [];
      state.remoteDocs = [];
      state.presets = [];
      state.collections = [];
      state.customFolders = [];
      state.localFolders = [];
      state.remoteFolders = [];
      state.shares = [];
      state.selectedCloudIds.clear();
      state.usedBytes = 0;
      state.localUsedBytes = 0;
      setButtonState('idle', 'Sign in to connect your cross-device Photorium Cloud.');
      if (dlg.open) renderDialog();
      return;
    }

    const accountChanged = nextUid !== state.uid || nextVerified !== state.emailVerified;
    state.uid = nextUid;
    state.email = String(user.email || '');
    state.emailVerified = nextVerified;

    if (accountChanged) {
      stopCloudSubscriptions();
      refreshCloudList();
      fetchFolders();
      fetchShares();
      if (state.emailVerified && window.sgFirebase) {
        if (typeof window.sgFirebase.subscribeCloudPhotos === 'function') {
          unsubPhotos = window.sgFirebase.subscribeCloudPhotos((docs) => {
            applyRemoteCloudPhotos(docs);
          });
        }
        if (typeof window.sgFirebase.subscribeCloudFolders === 'function') {
          unsubFolders = window.sgFirebase.subscribeCloudFolders((folders) => {
            applyRemoteCloudFolders(folders);
          });
        }
        if (typeof window.sgFirebase.subscribeCloudPresets === 'function') {
          unsubPresets = window.sgFirebase.subscribeCloudPresets((presets) => {
            applyRemoteCloudPresets(presets);
          });
        }
        if (typeof window.sgFirebase.subscribeCloudCollections === 'function') {
          unsubCollections = window.sgFirebase.subscribeCloudCollections((cols) => {
            applyRemoteCloudCollections(cols);
          });
        }
        if (typeof window.sgFirebase.subscribeCloudShares === 'function') {
          unsubShares = window.sgFirebase.subscribeCloudShares((shares) => {
            applyRemoteCloudShares(shares);
          });
        }
        if (typeof window.sgFirebase.fetchCloudPresets === 'function') {
          window.sgFirebase.fetchCloudPresets().then((p) => applyRemoteCloudPresets(p)).catch(() => {});
        }
        if (typeof window.sgFirebase.fetchCloudCollections === 'function') {
          window.sgFirebase.fetchCloudCollections().then((c) => applyRemoteCloudCollections(c)).catch(() => {});
        }
      }
    }
  }

  // Non-invasive fetch observer to auto-sync imports, edits, presets & collections when Auto-Sync is ON
  if (typeof window.fetch === 'function' && !window.__SG_CLOUD_FETCH_HOOKED__) {
    window.__SG_CLOUD_FETCH_HOOKED__ = true;
    const prevFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const resp = await prevFetch(input, init);
      try {
        if (!state.uid || !isAutoSyncEnabled() || !resp || !resp.ok) return resp;
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const method = String(init?.method || 'GET').toUpperCase();
        const pathname = new URL(url, location.origin).pathname;

        if (method === 'POST' && pathname === '/import') {
          const cloned = resp.clone();
          cloned.json().then(async (j) => {
            const ids = Array.isArray(j?.ids) ? j.ids : [];
            if (!ids.length) return;
            if (typeof window.refresh === 'function') await window.refresh();
            setButtonState('syncing', `Auto-syncing ${ids.length} imported photo(s) to Cloud...`);
            for (const id of ids) {
              const row = (Array.isArray(window.PH) ? window.PH.find((p) => p.id == id) : null) || { id };
              await syncLocalPhotoToCloud(row);
            }
            setButtonState('synced', `Auto-synced ${ids.length} photo(s) to Photorium Cloud.`);
            if (dlg.open) renderDialog();
          }).catch(() => {});
        } else if (method === 'PATCH' && /^\/photos\/\d+$/.test(pathname)) {
          const pid = Number(pathname.split('/')[2]);
          if (pid && !suppressedPatchIds.has(pid)) {
            pendingPatchIds.add(pid);
            clearTimeout(patchSyncTimer);
            patchSyncTimer = setTimeout(async () => {
              const batch = Array.from(pendingPatchIds);
              pendingPatchIds.clear();
              for (const id of batch) {
                const p = Array.isArray(window.PH) ? window.PH.find((x) => x.id == id) : null;
                if (!p || p.master) continue;
                const cloudId = p.sha ? 'cld_' + String(p.sha).slice(0, 32) : '';
                if (cloudId && state.items.some((x) => x.cloudId === cloudId && !x.remoteOnly)) {
                  const r = await prevFetch(`/api/cloud/item/${encodeURIComponent(cloudId)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      edit: p.edit || '',
                      rating: Number(p.rating || 0),
                      flag: p.flag || 'none',
                      keywords: p.keywords || '',
                    }),
                  }).catch(() => null);
                  if (r && r.ok) {
                    const j = await r.json().catch(() => ({}));
                    if (j.item) await mirrorAssetToFirestore(j.item, { uploadBinary: false });
                  } else {
                    await syncLocalPhotoToCloud(p);
                  }
                } else {
                  await syncLocalPhotoToCloud(p);
                }
              }
              setButtonState('synced', `Cloud edits saved (${state.items.filter((x) => !x.deleted).length} synced).`);
            }, 900);
          }
        } else if (method === 'POST' && pathname === '/presets') {
          try {
            const parsed = init?.body ? JSON.parse(String(init.body)) : null;
            if (parsed?.name && !suppressedPresetNames.has(String(parsed.name).trim())) {
              window.sgFirebase?.upsertCloudPreset?.({ name: parsed.name, data: parsed.data || {} }).catch(() => {});
            }
          } catch (_) {}
        }
      } catch (_) {}
      return resp;
    };
  }

  // UI Event Bindings
  function openCloudDialog() {
    renderDialog();
    if (!dlg.open) dlg.showModal();
    if (state.uid) {
      refreshCloudList();
      fetchFolders();
      fetchShares();
    }
  }

  cloudBtn.onclick = openCloudDialog;
  document.getElementById('sg-cld-popout-btn')?.addEventListener('click', () => {
    dlg.classList.toggle('fullscreen-mode');
  });
  document.getElementById('sg-cld-close')?.addEventListener('click', () => dlg.close());
  document.getElementById('sg-cld-refresh')?.addEventListener('click', () => {
    refreshCloudList();
    fetchFolders();
    fetchShares();
  });
  document.getElementById('sg-cld-generate-share-btn')?.addEventListener('click', () => {
    if (!state.uid) return;
    if (state.selectedCloudIds.size > 0) {
      openShareModal({ targetType: 'files', cloudIds: Array.from(state.selectedCloudIds) });
    } else {
      const fld = state.selectedFolder === 'trash' ? 'all' : state.selectedFolder || 'all';
      openShareModal({ targetType: 'folder', folderName: fld });
    }
  });
  document.getElementById('sg-cld-upload-btn')?.addEventListener('click', () => uploadInput?.click());
  uploadInput?.addEventListener('change', (ev) => {
    const files = Array.from(ev.target?.files || []);
    ev.target.value = '';
    handleDirectUpload(files);
  });
  document.getElementById('sg-cld-sync-up-btn')?.addEventListener('click', syncEntireLibraryToCloud);
  document.getElementById('sg-cld-sync-down-btn')?.addEventListener('click', pullAllFromCloud);
  autoSyncCb?.addEventListener('change', (ev) => {
    const on = Boolean(ev.target?.checked);
    setAutoSyncEnabled(on);
    setButtonState(state.syncState, on ? 'Auto-sync enabled for all imports, edits & presets.' : 'Auto-sync paused (manual sync remains available).');
  });
  searchInput?.addEventListener('input', (ev) => {
    state.search = String(ev.target?.value || '');
    renderDialog();
  });
  document.getElementById('sg-cld-tabs')?.addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('button[data-tab]');
    if (!btn) return;
    state.activeTab = btn.dataset.tab || 'all';
    document.querySelectorAll('#sg-cld-tabs button').forEach((b) => b.classList.toggle('on', b === btn));
    if (state.activeTab === 'shares') fetchShares();
    renderDialog();
  });
  document.getElementById('sg-cld-view-toggle')?.addEventListener('click', (ev) => {
    const btn = ev.target?.closest?.('button[data-view]');
    if (!btn) return;
    state.viewMode = btn.dataset.view || 'grid';
    try { localStorage.setItem('sg.cloudView', state.viewMode); } catch (_) {}
    renderDialog();
  });

  bodyEl?.addEventListener('change', (ev) => {
    const selCb = ev.target?.closest?.('input[data-cloud-select]');
    if (!selCb) return;
    const cid = selCb.dataset.cloudSelect;
    if (!cid) return;
    if (selCb.checked) state.selectedCloudIds.add(cid);
    else state.selectedCloudIds.delete(cid);
    renderDialog();
  });

  bodyEl?.addEventListener('click', async (ev) => {
    const shareFldBtn = ev.target?.closest?.('[data-folder-share]');
    if (shareFldBtn) {
      ev.stopPropagation();
      openShareModal({ targetType: 'folder', folderName: shareFldBtn.dataset.folderShare });
      return;
    }
    const delFldBtn = ev.target?.closest?.('[data-folder-del]');
    if (delFldBtn) {
      ev.stopPropagation();
      deleteCustomFolder(delFldBtn.dataset.folderDel);
      return;
    }
    const folderBtn = ev.target?.closest?.('button[data-folder]');
    if (folderBtn) {
      state.selectedFolder = folderBtn.dataset.folder || 'all';
      renderDialog();
      return;
    }
    const copyShareBtn = ev.target?.closest?.('[data-share-copy]');
    if (copyShareBtn) {
      const fullUrl = location.origin + copyShareBtn.dataset.shareCopy;
      try { await navigator.clipboard.writeText(fullUrl); } catch (_) {}
      copyShareBtn.textContent = 'Copied!';
      setTimeout(() => { copyShareBtn.textContent = 'Copy Link'; }, 1500);
      return;
    }
    const toggleRevBtn = ev.target?.closest?.('[data-share-toggle-revoked]');
    if (toggleRevBtn) {
      const sid = toggleRevBtn.dataset.shareToggleRevoked;
      const sh = state.shares.find((x) => x.shareId === sid);
      if (sh) await toggleShareField(sid, { revoked: !sh.revoked });
      return;
    }
    const toggleDlBtn = ev.target?.closest?.('[data-share-toggle-dl]');
    if (toggleDlBtn) {
      const sid = toggleDlBtn.dataset.shareToggleDl;
      const sh = state.shares.find((x) => x.shareId === sid);
      if (sh) await toggleShareField(sid, { allowDownload: !sh.allowDownload });
      return;
    }
    const delShareBtn = ev.target?.closest?.('[data-share-del]');
    if (delShareBtn) {
      await deleteCloudShareItem(delShareBtn.dataset.shareDel);
      return;
    }
    const shareBtn = ev.target?.closest?.('button[data-cloud-share]');
    if (shareBtn) {
      await openShareModal({ targetType: 'files', cloudIds: [shareBtn.dataset.cloudShare] });
      return;
    }
    const openBtn = ev.target?.closest?.('button[data-cloud-open]');
    if (openBtn) {
      await openCloudPhotoInDevelop(openBtn.dataset.cloudOpen);
      return;
    }
    const dlBtn = ev.target?.closest?.('button[data-cloud-download]');
    if (dlBtn) {
      const cid = dlBtn.dataset.cloudDownload;
      const it = state.items.find((x) => x.cloudId === cid);
      if (it) {
        setButtonState('syncing', `Downloading "${it.filename}" from Photorium Cloud...`);
        try {
          const saved = await ensureCloudAssetDownloadedLocally(it);
          const url = saved?.downloadUrl || saved?.fileUrl;
          if (url) {
            const a = document.createElement('a');
            a.href = url;
            a.download = it.filename || 'photo';
            document.body.appendChild(a);
            a.click();
            a.remove();
          }
          setButtonState('synced', `Downloaded "${it.filename}".`);
          renderDialog();
        } catch (err) {
          setButtonState('error', err?.message || 'Download failed.');
        }
      }
      return;
    }
    const delBtn = ev.target?.closest?.('button[data-cloud-del]');
    if (delBtn) {
      await deleteCloudAsset(delBtn.dataset.cloudDel);
      return;
    }
    const preImp = ev.target?.closest?.('button[data-preset-import]');
    if (preImp) {
      const pr = state.presets.find((x) => x.presetId === preImp.dataset.presetImport);
      if (pr) {
        let data = {};
        try { data = JSON.parse(pr.dataJson || '{}'); } catch (_) {}
        suppressedPresetNames.add(pr.name);
        await fetch('/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: pr.name, data }),
        });
        setTimeout(() => suppressedPresetNames.delete(pr.name), 1200);
        if (typeof window.loadPresets === 'function') await window.loadPresets();
        setButtonState('synced', `Imported preset "${pr.name}" into Develop.`);
      }
      return;
    }
    const preDel = ev.target?.closest?.('button[data-preset-del]');
    if (preDel) {
      await window.sgFirebase?.deleteCloudPreset?.(preDel.dataset.presetDel);
      setButtonState('synced', 'Removed preset from Photorium Cloud.');
    }
  });

  // HTML5 Drag and Drop support for moving photos into folders
  dlg.addEventListener('dragstart', (ev) => {
    const item = ev.target?.closest?.('[data-cloud-id]');
    if (!item) return;
    const cid = item.dataset.cloudId;
    if (!cid) return;
    draggedCloudId = cid;
    if (ev.dataTransfer) {
      ev.dataTransfer.setData('text/plain', cid);
      ev.dataTransfer.effectAllowed = 'move';
    }
    item.classList.add('sg-cld-dragging');
  });

  dlg.addEventListener('dragend', (ev) => {
    draggedCloudId = null;
    const item = ev.target?.closest?.('[data-cloud-id]');
    if (item) item.classList.remove('sg-cld-dragging');
    dlg.querySelectorAll('.sg-cld-drop-target').forEach((el) => el.classList.remove('sg-cld-drop-target'));
  });

  dlg.addEventListener('dragover', (ev) => {
    const folderBtn = ev.target?.closest?.('button[data-folder]');
    if (folderBtn) {
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      if (!folderBtn.classList.contains('sg-cld-drop-target')) {
        folderBtn.classList.add('sg-cld-drop-target');
      }
    }
  });

  dlg.addEventListener('dragleave', (ev) => {
    const folderBtn = ev.target?.closest?.('button[data-folder]');
    if (folderBtn && (!ev.relatedTarget || !folderBtn.contains(ev.relatedTarget))) {
      folderBtn.classList.remove('sg-cld-drop-target');
    }
  });

  dlg.addEventListener('drop', (ev) => {
    const folderBtn = ev.target?.closest?.('button[data-folder]');
    if (!folderBtn) return;
    ev.preventDefault();
    folderBtn.classList.remove('sg-cld-drop-target');
    const targetFolder = folderBtn.dataset.folder;
    const cid = (ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || draggedCloudId;
    if (cid && targetFolder && targetFolder !== 'all') {
      movePhotoToFolder(cid, targetFolder);
    }
    draggedCloudId = null;
  });

  // Wire auth/entitlement events
  window.addEventListener('sg:firebase-synced', (ev) => {
    startAccountCloud(ev?.detail || window.sgFirebase?.getState?.());
  });
  window.addEventListener('sg:studio-unlocked', () => {
    const fbState = window.sgFirebase?.getState?.();
    if (fbState?.user) startAccountCloud(fbState);
    else refreshCloudList({ quiet: true });
  });
  if (window.sgFirebase && typeof window.sgFirebase.subscribe === 'function') {
    window.sgFirebase.subscribe((s) => startAccountCloud(s));
    const cur = window.sgFirebase.getState?.();
    if (cur?.user) startAccountCloud(cur);
  }

  window.sgCloudSync = {
    open: openCloudDialog,
    refreshCloud: () => refreshCloudList(),
    syncAllNow: syncEntireLibraryToCloud,
    pullAllFromCloud,
    getState: () => ({ ...state }),
  };
})();
