/* ===== Photorium Cross-Platform Native Runtime Bridge (Tauri v2 + Capacitor v6) & Central Resource Guard ===== */
(function () {
  'use strict';

  const PREVIEW_MODE_KEY = 'sg.runtime.previewMode';
  const trackedBlobUrls = new Set();
  const cleanupCallbacks = new Set();
  const MAX_TRACKED_BLOBS = 48;

  const GATED_FEATURES = {
    timelapse_video: {
      title: 'Subject-Locked Time-Lapse Video Export',
      desc: 'Full frame-by-frame stabilization and high-bitrate WebM/MP4 encoding runs cleanly in the downloadable Photorium app without browser memory caps.',
    },
    sorter_local_disk: {
      title: 'Local Computer Folder Organization',
      desc: 'Direct hard-drive folder sorting, bulk RAW reorganization, and large archive writes require the downloadable Desktop or Mobile app.',
    },
    style_video_sample: {
      title: 'Multi-Frame Video Creator Analysis',
      desc: 'Extracting color grades directly from full-length video files runs locally on your GPU and storage inside the downloadable app.',
    },
    native_compute_override: {
      title: 'Native Hardware GPU 100% / Hybrid Engine',
      desc: 'Dedicated native WebGL2/WebGPU scheduling and 6000 px archival RAW batch exports unlock full hardware performance in the downloadable app.',
    },
  };

  function detectShell() {
    if (window.__PHOTORIUM_DESKTOP__ && window.__PHOTORIUM_DESKTOP__.isNativeElectron) return 'electron';
    if (window.__TAURI_INTERNALS__ || window.__TAURI__) return 'tauri';
    if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
      return 'capacitor';
    }
    try {
      if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
        return 'pwa';
      }
    } catch (_) {}
    return 'web';
  }

  function isNativeRuntime(shell) {
    return shell === 'electron' || shell === 'tauri' || shell === 'capacitor';
  }

  // IMPORTANT: Default preview & web mode to 'full_downloadable' so AI Studio preview stays 100% unlocked for testing,
  // while allowing users/testers to switch into 'web_lightweight' mode cleanly at any time.
  function readMode(shell) {
    if (isNativeRuntime(shell)) return 'full_downloadable';
    try {
      const saved = localStorage.getItem(PREVIEW_MODE_KEY);
      if (saved === 'web_lightweight') return 'web_lightweight';
    } catch (_) {}
    return 'full_downloadable';
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // -------- Central Resource & Memory Guard --------
  const resourceGuard = {
    trackBlobUrl(url) {
      if (!url || typeof url !== 'string' || !url.startsWith('blob:')) return url;
      if (trackedBlobUrls.has(url)) {
        trackedBlobUrls.delete(url);
      }
      trackedBlobUrls.add(url);
      while (trackedBlobUrls.size > MAX_TRACKED_BLOBS) {
        const oldest = trackedBlobUrls.values().next().value;
        trackedBlobUrls.delete(oldest);
        try { URL.revokeObjectURL(oldest); } catch (_) {}
      }
      return url;
    },
    revokeBlobUrl(url) {
      if (!url || typeof url !== 'string') return;
      trackedBlobUrls.delete(url);
      if (url.startsWith('blob:')) {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
    },
    revokeAllBlobUrls() {
      for (const url of trackedBlobUrls) {
        try { URL.revokeObjectURL(url); } catch (_) {}
      }
      trackedBlobUrls.clear();
    },
    registerCleanup(fn) {
      if (typeof fn === 'function') cleanupCallbacks.add(fn);
      return () => cleanupCallbacks.delete(fn);
    },
    runCleanups() {
      for (const fn of cleanupCallbacks) {
        try { fn(); } catch (_) {}
      }
    },
    getRecommendedMaxTextureEdge() {
      const shell = detectShell();
      const mem = Number(navigator.deviceMemory || 0);
      const isNarrow = window.innerWidth <= 900;
      if (shell === 'electron' || shell === 'tauri') return 6000;
      if (mem > 0 && mem <= 4) return 2400;
      if (isNarrow) return 2400;
      return 4096;
    },
  };

  window.sgResourceGuard = resourceGuard;

  window.addEventListener('pagehide', () => {
    resourceGuard.runCleanups();
    resourceGuard.revokeAllBlobUrls();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resourceGuard.runCleanups();
    }
  });

  // -------- Download Gate Modal ("Download the App to Use") --------
  function ensureGateDialog() {
    let dlg = document.getElementById('sg-download-gate-dlg');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'sg-download-gate-dlg';
    dlg.setAttribute('aria-labelledby', 'sg-dg-title');
    dlg.innerHTML = `
      <div class="sg-dg-head">
        <div class="sg-dg-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
        </div>
        <div>
          <h3 id="sg-dg-title" style="margin:0;font-size:16px">Download Photorium App to Use This Feature</h3>
          <span class="muted" id="sg-dg-subtitle" style="font-size:12px">Available for Windows, macOS, Linux (Tauri) &amp; iOS / Android (Capacitor)</span>
        </div>
      </div>
      <p id="sg-dg-desc" style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#cbd5e1"></p>
      <ul class="sg-dg-list">
        <li><b>Desktop App (Tauri):</b> Native GPU WebGL2 shaders, local disk RAW &amp; Time-Lapse workflows, Microsoft Store &amp; macOS support, automatic updates.</li>
        <li><b>Mobile &amp; Tablet App (Capacitor):</b> Hardware-accelerated editing tailored for iPhone, iPad (App Store) &amp; Android (Google Play).</li>
        <li><b>Zero Browser Tab Limits:</b> Heavy batch exports, local AI sorting, and video rendering stay smooth and private on your device.</li>
      </ul>
      <div class="sg-dg-actions">
        <button type="button" class="sg-dg-primary" id="sg-dg-download-btn">Download Photorium App</button>
        <button type="button" id="sg-dg-switch-full-btn">Switch Preview to Full App Mode</button>
        <span class="grow"></span>
        <button type="button" id="sg-dg-close-btn">Close</button>
      </div>
    `;
    document.body.appendChild(dlg);

    dlg.querySelector('#sg-dg-close-btn').onclick = () => dlg.close();
    dlg.querySelector('#sg-dg-download-btn').onclick = () => {
      dlg.close();
      if (typeof window.openDesktopDownloadDialog === 'function') {
        window.openDesktopDownloadDialog();
      } else {
        document.getElementById('ns-desktop-btn')?.click();
      }
    };
    dlg.querySelector('#sg-dg-switch-full-btn').onclick = () => {
      runtimeApi.setPreviewMode('full_downloadable');
      dlg.close();
      const cb = dlg.__pendingCallback;
      dlg.__pendingCallback = null;
      if (typeof cb === 'function') cb();
    };
    return dlg;
  }

  function showDownloadGateModal(featureKey, pendingCallback) {
    const info = GATED_FEATURES[featureKey] || {
      title: 'Downloadable App Feature',
      desc: 'This intensive local workflow runs inside the Photorium Desktop (Tauri) or Mobile (Capacitor) app.',
    };
    const dlg = ensureGateDialog();
    const titleEl = dlg.querySelector('#sg-dg-title');
    const descEl = dlg.querySelector('#sg-dg-desc');
    if (titleEl) titleEl.textContent = `Download the App to Use: ${info.title}`;
    if (descEl) descEl.textContent = info.desc;
    dlg.__pendingCallback = typeof pendingCallback === 'function' ? pendingCallback : null;
    if (!dlg.open) dlg.showModal();
  }

  // -------- Runtime Public API --------
  const runtimeApi = {
    getStatus() {
      const shell = detectShell();
      const nativeApp = isNativeRuntime(shell);
      const mode = readMode(shell);
      return {
        shell,
        isNativeApp: nativeApp,
        mode,
        previewSimulated: !nativeApp,
        version: window.__PHOTORIUM_VERSION__ || '1.86.2',
      };
    },

    setPreviewMode(nextMode) {
      const shell = detectShell();
      const nativeApp = isNativeRuntime(shell);
      const normalized = nextMode === 'web_lightweight' ? 'web_lightweight' : 'full_downloadable';
      try {
        localStorage.setItem(PREVIEW_MODE_KEY, normalized);
      } catch (_) {}
      const status = this.getStatus();
      syncRuntimeUi();
      const stEl = document.getElementById('st');
      if (stEl) {
        stEl.textContent = nativeApp && normalized === 'web_lightweight'
          ? 'Previewing Lightweight Web gating UI (native local capabilities remain active).'
          : `Experience mode set to: ${normalized === 'web_lightweight' ? 'Lightweight Web App Mode' : 'Full Downloadable App Experience'}.`;
      }
      window.dispatchEvent(new CustomEvent('sg:runtime-mode-changed', { detail: status }));
      return status;
    },

    gateFeature(featureKey, onProceed) {
      const st = this.getStatus();
      if (st.mode === 'full_downloadable') {
        if (typeof onProceed === 'function') onProceed();
        return true;
      }
      showDownloadGateModal(featureKey, onProceed);
      return false;
    },

    async checkForUpdates() {
      try {
        if (typeof window.checkForAppUpdates === 'function') {
          return await window.checkForAppUpdates();
        }
        const res = await fetch('/api/updates/check', { cache: 'no-store' });
        if (!res.ok) return null;
        return await res.json();
      } catch (_) {
        return null;
      }
    },
  };

  window.sgRuntime = runtimeApi;

  // -------- Settings & Download Modal UI Integration --------
  function syncRuntimeUi() {
    const st = runtimeApi.getStatus();
    document.body.dataset.runtimeShell = st.shell;
    document.body.dataset.runtimeMode = st.mode;

    const pill = document.getElementById('sg-rt-status-badge');
    const sel = document.getElementById('sg-rt-mode-select');
    const note = document.getElementById('sg-rt-note');
    if (pill) {
      if (st.isNativeApp) {
        pill.textContent =
          st.shell === 'electron'
            ? 'Native Desktop App (Full Local)'
            : st.shell === 'tauri'
              ? 'Tauri Desktop App (Full Local)'
              : 'Capacitor Mobile App';
        pill.className = 'sg-rt-badge';
      } else if (st.mode === 'web_lightweight') {
        pill.textContent = 'Lightweight Web App Mode';
        pill.className = 'sg-rt-badge is-web';
      } else {
        pill.textContent = 'Full Downloadable Preview (Default)';
        pill.className = 'sg-rt-badge';
      }
    }
    if (sel && sel.value !== st.mode) {
      sel.value = st.mode;
    }
    if (sel) {
      sel.disabled = false;
      sel.dataset.selectedMode = st.mode;
      sel.dataset.nativeShell = st.isNativeApp ? st.shell : 'web';
    }
    if (note) {
      note.textContent =
        st.mode === 'web_lightweight'
          ? (st.isNativeApp
              ? 'Lightweight Web preview active (prompts shown for gated heavy tools; native local capabilities stay unlocked).'
              : 'Heavy/local features (Time-Lapse Video, Local Folder Sort, Video Style Extraction, Native Compute Override) prompt users to download the desktop/mobile app.')
          : 'All full downloadable app features are active right now in preview & native builds.';
    }
  }

  function injectSettingsRuntimeCard() {
    const diagPane = document.getElementById('cfgPaneDiag');
    if (!diagPane || document.getElementById('sg-runtime-card')) return;

    const card = document.createElement('div');
    card.id = 'sg-runtime-card';
    card.className = 'cfg-card';
    card.style.marginTop = '12px';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <b class="hd" style="margin:0">App Runtime Architecture (Tauri + Capacitor vs Web)</b>
        <span class="sg-rt-badge" id="sg-rt-status-badge">Full Downloadable Preview</span>
      </div>
      <p class="muted" style="margin:6px 0 8px;font-size:12px">Choose how Photorium runs in browser previews. Native Tauri (Desktop) and Capacitor (iOS/Android) builds always unlock all local capabilities.</p>
      <label style="display:block;font-size:12px">
        Experience Mode
        <select id="sg-rt-mode-select" style="width:100%;margin-top:4px">
          <option value="full_downloadable">Full Downloadable App Experience (Default in Preview &amp; Native)</option>
          <option value="web_lightweight">Lightweight Web App Mode (Gates Heavy/Local Tools to App Download)</option>
        </select>
      </label>
      <p class="muted" id="sg-rt-note" role="status" style="margin:6px 0 0;font-size:11px;line-height:1.45"></p>
    `;

    const gpuCard = document.getElementById('sg-gpu-card');
    if (gpuCard && gpuCard.nextSibling) {
      diagPane.insertBefore(card, gpuCard.nextSibling);
    } else {
      diagPane.insertBefore(card, diagPane.firstChild);
    }

    card.querySelector('#sg-rt-mode-select').addEventListener('change', (e) => {
      runtimeApi.setPreviewMode(e.target.value);
    });
    syncRuntimeUi();
  }

  function init() {
    injectSettingsRuntimeCard();
    syncRuntimeUi();
    // Retry once after GPU card mounts
    setTimeout(() => {
      injectSettingsRuntimeCard();
      syncRuntimeUi();
    }, 650);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
