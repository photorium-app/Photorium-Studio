/* Photorium Adobe Parity & Superiority Suite:
 * 1. 500k+ SQLite B-Tree Catalog Filter Bar & Facet Counter (Lens, ISO, Rating, RAW, Query Speed)
 * 2. 60+ Built-in Camera/Lens Optical Profiles + Real Adobe .LCP / Lensfun XML Parser + 17 Camera Color Profiles
 * 3. Calibrated Print & CMYK Soft-Proofing Lab (Paper Black/White Simulation, DPI/PPI Check, Crop Marks & Color Wedge)
 * 4. 1-Click Adobe Lightroom Classic Keymap (G, D, V, R, K, M, I, L, [/]) + .lrtemplate / .xmp Preset Importer
 */
(() => {
  'use strict';

  const LRC_KEYMAP_KEY = 'sg.lrcKeymap';
  let LRC_KEYMAP_ON = false;
  try {
    LRC_KEYMAP_ON = localStorage.getItem(LRC_KEYMAP_KEY) !== '0';
  } catch (_) {
    LRC_KEYMAP_ON = true;
  }

  let LIGHTS_DIM_STAGE = 0; // 0 = normal, 1 = dim darkroom, 2 = lights out black
  let ACTIVE_LENS_FILTER = '';
  let ACTIVE_ISO_FILTER = '';
  let ACTIVE_RAW_ONLY = false;
  let LENS_CACHE = [];
  let CAM_PROFILES_CACHE = [];

  function byId(id) {
    return document.getElementById(id);
  }

  function injectCss() {
    if (byId('ak-suite-css')) return;
    const st = document.createElement('style');
    st.id = 'ak-suite-css';
    st.textContent = `
      #ak-lib-bar {
        margin: 8px 0 10px;
        padding: 9px 10px;
        border-radius: 10px;
        background: rgba(15, 30, 64, 0.45);
        border: 1px solid rgba(56, 189, 248, 0.25);
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .ak-bar-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: .06em;
        color: #e2e8f0;
      }
      .ak-speed-badge {
        font-family: var(--mono, monospace);
        font-size: 10.5px;
        font-weight: 600;
        color: #34d399;
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.34);
        border-radius: 6px;
        padding: 1px 6px;
        text-transform: none;
        letter-spacing: 0;
      }
      .ak-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .ak-chip {
        font-size: 11px !important;
        padding: 3px 8px !important;
        border-radius: 6px !important;
        background: rgba(255, 255, 255, 0.05) !important;
        border: 1px solid rgba(148, 163, 184, 0.25) !important;
        color: #cbd5e1 !important;
      }
      .ak-chip.on {
        background: rgba(0, 229, 255, 0.18) !important;
        border-color: #00e5ff !important;
        color: #7cf3ff !important;
        font-weight: 600 !important;
      }
      .ak-select-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }
      .ak-select-grid select {
        font-size: 11.5px;
        padding: 4px 6px;
        width: 100%;
      }
      #ak-pro-dlg {
        width: min(860px, calc(100vw - 24px));
        max-height: 88vh;
        background: rgba(7, 15, 36, 0.97);
        color: #f1f5f9;
        border: 1px solid rgba(56, 189, 248, 0.34);
        border-radius: 16px;
        padding: 18px 20px;
        box-shadow: 0 24px 64px rgba(2, 6, 20, 0.85);
      }
      #ak-pro-dlg::backdrop {
        background: rgba(2, 6, 20, 0.72);
        backdrop-filter: blur(6px);
      }
      .ak-dlg-top {
        display: flex;
        align-items: center;
        gap: 10px;
        border-bottom: 1px solid rgba(56, 189, 248, 0.2);
        padding-bottom: 10px;
        margin-bottom: 12px;
      }
      .ak-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
      }
      .ak-tab {
        padding: 6px 12px;
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 600;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(148, 163, 184, 0.25);
        color: #cbd5e1;
      }
      .ak-tab.on {
        background: #00e5ff;
        color: #031525;
        border-color: #00e5ff;
      }
      .ak-pane {
        max-height: 62vh;
        overflow: auto;
        padding-right: 4px;
      }
      .ak-card {
        background: rgba(15, 30, 64, 0.52);
        border: 1px solid rgba(56, 189, 248, 0.22);
        border-radius: 10px;
        padding: 12px;
        margin-bottom: 12px;
      }
      .ak-optics-list, .ak-color-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
        gap: 8px;
        max-height: 240px;
        overflow: auto;
        margin-top: 8px;
      }
      .ak-opt-item {
        text-align: left;
        padding: 8px 10px !important;
        border-radius: 8px !important;
        background: rgba(4, 9, 22, 0.65) !important;
        border: 1px solid rgba(56, 189, 248, 0.2) !important;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .ak-opt-item:hover {
        border-color: #00e5ff !important;
      }
      .ak-opt-title { font-size: 12px; font-weight: 600; color: #f8fafc; }
      .ak-opt-meta { font-size: 10.5px; color: #94a3b8; }
      .ak-print-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      @media (max-width: 700px) { .ak-print-grid { grid-template-columns: 1fr; } }
      body.ak-lights-dim #top {
        opacity: 0.72;
        transition: opacity 0.2s ease;
      }
      body.ak-lights-dim #top:hover, body.ak-lights-out #top:hover {
        opacity: 1;
      }
      body.ak-lights-out #top {
        opacity: 0.58;
        transition: opacity 0.2s ease;
      }
      body.ak-lights-out { background: #0f131d !important; }
    `;
    document.head.appendChild(st);
  }

  // ===== 1. Hook window.refresh for SQLite B-tree Lens / ISO / RAW params =====
  function installCatalogRefreshHook() {
    if (typeof window.fetch !== 'function' || window.__akFetchHooked) return;
    window.__akFetchHooked = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      if (typeof input === 'string' && input.startsWith('/photos?')) {
        const extra = [];
        if (ACTIVE_LENS_FILTER) extra.push('lens=' + encodeURIComponent(ACTIVE_LENS_FILTER));
        if (ACTIVE_ISO_FILTER) extra.push('isoBand=' + encodeURIComponent(ACTIVE_ISO_FILTER));
        if (ACTIVE_RAW_ONLY) extra.push('rawOnly=1');
        if (extra.length) {
          input += '&' + extra.join('&');
        }
        return origFetch(input, init).then((res) => {
          const qms = res.headers.get('X-Catalog-Query-Ms');
          const tot = res.headers.get('X-Catalog-Total');
          updateSpeedBadge(qms, tot);
          return res;
        });
      }
      return origFetch(input, init);
    };
  }

  function updateSpeedBadge(qms, tot) {
    const el = byId('ak-speed-badge');
    if (!el) return;
    const total = tot != null ? Number(tot) : (Array.isArray(window.PH) ? window.PH.length : 0);
    const msTxt = qms != null ? `${Number(qms).toFixed(2)} ms` : 'SQLite';
    el.textContent = `${total.toLocaleString()} assets · ${msTxt}`;
  }

  async function refreshFacetsBar() {
    const lensSel = byId('ak-flens');
    if (!lensSel) return;
    try {
      const r = await fetch('/api/catalog/facets');
      if (!r.ok) return;
      const f = await r.json();
      const prev = lensSel.value;
      const lensOpts = (f.lenses || []).map(
        (b) => `<option value="${String(b.value).replace(/"/g, '&quot;')}">${String(b.value).replace(/</g, '&lt;')} (${b.count})</option>`
      );
      lensSel.innerHTML = `<option value="">All lenses (${(f.lenses || []).length})</option>${lensOpts.join('')}`;
      if (prev) lensSel.value = prev;
      updateSpeedBadge(f.queryMs, f.totalCount);
    } catch (_) {}
  }

  function mountLibraryFilterBar() {
    if (byId('ak-lib-bar')) return;
    const libPanel = document.querySelector('#p .libonly');
    if (!libPanel) return;
    const batchHdr = Array.from(libPanel.querySelectorAll('b.hd')).find((b) =>
      /filter|batch/i.test(b.textContent || '')
    );

    const bar = document.createElement('div');
    bar.id = 'ak-lib-bar';
    bar.innerHTML = `
      <div class="ak-bar-head">
        <span>Catalog Filter (500k+ Ready)</span>
        <span class="ak-speed-badge" id="ak-speed-badge">SQLite Indexed</span>
      </div>
      <div class="ak-chip-row" id="ak-chips">
        <button type="button" class="ak-chip on" data-ak-f="all">All</button>
        <button type="button" class="ak-chip" data-ak-f="picked">Picked</button>
        <button type="button" class="ak-chip" data-ak-f="4plus">4&#9733;+</button>
        <button type="button" class="ak-chip" data-ak-f="5only">5&#9733;</button>
        <button type="button" class="ak-chip" data-ak-f="raw">RAW Only</button>
      </div>
      <div class="ak-select-grid">
        <select id="ak-flens" aria-label="Filter by lens"><option value="">All lenses</option></select>
        <select id="ak-fiso" aria-label="Filter by ISO band">
          <option value="">All ISO</option>
          <option value="low">Low ISO (&le;400)</option>
          <option value="mid">Mid ISO (401–1600)</option>
          <option value="high">High ISO (1600+)</option>
        </select>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <button type="button" id="ak-open-pro-lib" style="flex:1;font-size:11.5px">Optics, .LCP &amp; .lrtemplate Migration</button>
        <button type="button" id="ak-reset-filters" style="font-size:11.5px" title="Clear catalog filters">Reset</button>
      </div>
    `;
    if (batchHdr) libPanel.insertBefore(bar, batchHdr);
    else libPanel.appendChild(bar);

    const chips = bar.querySelector('#ak-chips');
    const lensSel = byId('ak-flens');
    const isoSel = byId('ak-fiso');
    window.__sgResetAkFilters = (skipSortReset = false) => {
      ACTIVE_LENS_FILTER = '';
      ACTIVE_ISO_FILTER = '';
      ACTIVE_RAW_ONLY = false;
      if (lensSel) lensSel.value = '';
      if (isoSel) isoSel.value = '';
      if (byId('fr')) byId('fr').value = '0';
      if (byId('ff')) byId('ff').value = '';
      if (byId('fq')) byId('fq').value = '';
      if (byId('fx2')) byId('fx2').value = '';
      if (byId('fcam')) byId('fcam').value = '';
      syncFilterChips();
      if (!skipSortReset && typeof window.__sgResetSortChip === 'function') {
        window.__sgResetSortChip(true);
      }
    };

    chips.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-ak-f]');
      if (!btn) return;
      const mode = btn.dataset.akF;
      const frEl = byId('fr');
      const ffEl = byId('ff');
      if (mode === 'all') {
        window.__sgResetAkFilters(false);
        if (typeof window.__sgResetSortChip !== 'function' && typeof window.refresh === 'function') {
          await window.refresh();
        }
        const stEl = byId('st');
        const cnt = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.length : 0;
        if (stEl) stEl.textContent = `Showing all ${cnt} photo(s) in Library.`;
        return;
      } else if (mode === 'picked') {
        if (ffEl) ffEl.value = ffEl.value === 'picked' ? '' : 'picked';
      } else if (mode === '4plus') {
        if (frEl) frEl.value = frEl.value === '4' ? '0' : '4';
      } else if (mode === '5only') {
        if (frEl) frEl.value = frEl.value === '5' ? '0' : '5';
      } else if (mode === 'raw') {
        ACTIVE_RAW_ONLY = !ACTIVE_RAW_ONLY;
      }
      syncFilterChips();
      if (typeof window.refresh === 'function') await window.refresh();
      const stEl = byId('st');
      const cnt = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.length : 0;
      if (stEl) stEl.textContent = `Library filter "${btn.textContent.trim()}": ${cnt} photo(s) shown.`;
    });

    lensSel.onchange = () => {
      ACTIVE_LENS_FILTER = lensSel.value;
      if (typeof window.refresh === 'function') window.refresh();
    };
    isoSel.onchange = () => {
      ACTIVE_ISO_FILTER = isoSel.value;
      if (typeof window.refresh === 'function') window.refresh();
    };
    byId('ak-reset-filters').onclick = async () => {
      window.__sgResetAkFilters(false);
      const stEl = byId('st');
      const cnt = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.length : 0;
      if (stEl) stEl.textContent = `Cleared filters — showing all ${cnt} photo(s).`;
    };
    byId('ak-open-pro-lib').onclick = () => openAdobeKillerDialog('migrate');
    refreshFacetsBar();
  }

  function syncFilterChips() {
    const frVal = byId('fr') ? byId('fr').value : '0';
    const ffVal = byId('ff') ? byId('ff').value : '';
    const bar = byId('ak-lib-bar');
    if (!bar) return;
    const states = {
      all: frVal === '0' && !ffVal && !ACTIVE_RAW_ONLY,
      picked: ffVal === 'picked',
      '4plus': frVal === '4',
      '5only': frVal === '5',
      raw: ACTIVE_RAW_ONLY,
    };
    for (const [k, on] of Object.entries(states)) {
      const b = bar.querySelector(`[data-ak-f="${k}"]`);
      if (b) {
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
  }

  // ===== 2. Lightroom Classic Keymap Parity =====
  function toggleLightsDim() {
    LIGHTS_DIM_STAGE = (LIGHTS_DIM_STAGE + 1) % 3;
    document.body.classList.toggle('ak-lights-dim', LIGHTS_DIM_STAGE === 1);
    document.body.classList.toggle('ak-lights-out', LIGHTS_DIM_STAGE === 2);
    const msg = LIGHTS_DIM_STAGE === 1 ? 'Lights Dimmed (L)' : LIGHTS_DIM_STAGE === 2 ? 'Lights Out (L)' : 'Lights Restored';
    if (typeof st !== 'undefined' && st) st.textContent = msg;
  }

  function registerLrcKeymap() {
    if (Array.isArray(window.SK_DATA)) {
      const additions = [
        { c: 'LrC Keymap', k: 'G', d: 'Switch to Library Grid (Lightroom parity)' },
        { c: 'LrC Keymap', k: 'D', d: 'Switch to Develop Module (Lightroom parity)' },
        { c: 'LrC Keymap', k: 'V', d: 'Toggle Black & White treatment' },
        { c: 'LrC Keymap', k: 'R', d: 'Jump to Crop & Framing' },
        { c: 'LrC Keymap', k: 'K / M', d: 'Add Brush (K) or Linear Gradient (M) mask' },
        { c: 'LrC Keymap', k: '[ / ]', d: 'Decrease / Increase active mask brush size' },
        { c: 'LrC Keymap', k: 'L', d: 'Cycle Lights-Out darkroom dimming' },
        { c: 'LrC Keymap', k: 'I', d: 'Toggle Loupe EXIF overlay HUD' },
      ];
      for (const item of additions) {
        if (!window.SK_DATA.some((x) => x.k === item.k && x.c === item.c)) {
          window.SK_DATA.push(item);
        }
      }
    }

    const skTabs = byId('sktabs');
    if (skTabs && !skTabs.querySelector('[data-c="LrC Keymap"]')) {
      const b = document.createElement('button');
      b.dataset.c = 'LrC Keymap';
      b.textContent = 'LrC Keymap';
      skTabs.appendChild(b);
    }

    const skHeader = document.querySelector('#sk > div');
    if (skHeader && !byId('ak-lrc-keys-toggle')) {
      const wrap = document.createElement('label');
      wrap.className = 'inline';
      wrap.style.cssText = 'font-size:12px;margin-right:8px;cursor:pointer';
      wrap.innerHTML = `<input type="checkbox" id="ak-lrc-keys-toggle" ${LRC_KEYMAP_ON ? 'checked' : ''}> LrC Shortcuts (G/D/V/R/K/M/L)`;
      const grow = skHeader.querySelector('.grow');
      if (grow) skHeader.insertBefore(wrap, grow.nextSibling);
      else skHeader.appendChild(wrap);
      wrap.querySelector('input').onchange = (ev) => {
        LRC_KEYMAP_ON = !!ev.target.checked;
        try { localStorage.setItem(LRC_KEYMAP_KEY, LRC_KEYMAP_ON ? '1' : '0'); } catch (_) {}
      };
    }

    window.addEventListener('keydown', (e) => {
      if (!LRC_KEYMAP_ON) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (/INPUT|SELECT|TEXTAREA/.test(t.tagName) || t.isContentEditable)) return;
      if (document.querySelector('dialog[open]')) return;

      const k = e.key.toLowerCase();
      if (k === 'g') {
        e.preventDefault();
        if (typeof window.setMod === 'function') window.setMod('lib');
      } else if (k === 'd') {
        e.preventDefault();
        if (typeof window.selId !== 'undefined' && window.selId && window.selId !== window.curId && typeof window.openPhoto === 'function') {
          window.openPhoto(window.selId);
        }
        if (typeof window.setMod === 'function') window.setMod('dev');
      } else if (k === 'v' && document.body.dataset.m === 'dev') {
        e.preventDefault();
        if (typeof window.V !== 'undefined') {
          window.V.sa = (window.V.sa || 0) <= -0.95 ? 0 : -1;
          if (typeof window.sync === 'function') window.sync();
          if (typeof window.draw === 'function') window.draw();
          if (typeof window.push === 'function') window.push();
          if (typeof st !== 'undefined' && st) st.textContent = window.V.sa <= -0.95 ? 'B&W Monochrome Enabled (V)' : 'Color Restored (V)';
        }
      } else if (k === 'r' && document.body.dataset.m === 'dev') {
        e.preventDefault();
        const cas = byId('cas');
        if (cas) { cas.scrollIntoView({ behavior: 'smooth', block: 'center' }); cas.focus(); }
      } else if (k === 'k' && document.body.dataset.m === 'dev') {
        e.preventDefault();
        byId('mb')?.click();
      } else if (k === 'm' && document.body.dataset.m === 'dev') {
        e.preventDefault();
        byId('ml')?.click();
      } else if (k === 'l') {
        e.preventDefault();
        toggleLightsDim();
      } else if (k === 'i' && document.body.dataset.m === 'dev') {
        e.preventDefault();
        byId('lrc-loupe-btn')?.click();
      } else if ((e.key === '[' || e.key === ']') && document.body.dataset.m === 'dev') {
        if (typeof window.masks !== 'undefined' && Array.isArray(window.masks) && window.sel >= 0 && window.masks[window.sel]) {
          e.preventDefault();
          const cur = Number(window.masks[window.sel].sz || 18);
          window.masks[window.sel].sz = Math.max(1, Math.min(80, cur + (e.key === ']' ? 4 : -4)));
          if (typeof window.ui === 'function') window.ui();
          if (typeof st !== 'undefined' && st) st.textContent = `Brush Size: ${window.masks[window.sel].sz}%`;
        }
      }
    });
  }

  // ===== 3. Pro Dialog: Optics (60+ & .LCP), Print Calibration & Soft-Proofing, .lrtemplate/.xmp Migration =====
  const PRINT_PAPERS = {
    hahnemuhle_rag: {
      name: 'Hahnemühle Photo Rag 308gsm (Matte Inkjet)',
      proofProf: 'cmyk',
      blackPointLift: 0.04,
      warmPaper: 0.03,
      satScale: 0.94,
    },
    canson_baryta: {
      name: 'Canson Platine Fibre Rag (Baryta Gloss)',
      proofProf: 'adobergb',
      blackPointLift: 0.01,
      warmPaper: 0.01,
      satScale: 1.0,
    },
    kodak_endura: {
      name: 'Kodak Endura Premier (Silver Halide Lustre)',
      proofProf: 'p3',
      blackPointLift: 0.02,
      warmPaper: 0.02,
      satScale: 0.98,
    },
    cmyk_fogra39: {
      name: 'CMYK Coated FOGRA39 / SWOP v2 (Magazine Press)',
      proofProf: 'cmyk',
      blackPointLift: 0.06,
      warmPaper: 0.02,
      satScale: 0.86,
    },
  };

  function ensureProDialog() {
    let dlg = byId('ak-pro-dlg');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'ak-pro-dlg';
    dlg.setAttribute('aria-labelledby', 'ak-pro-title');
    dlg.innerHTML = `
      <div class="ak-dlg-top">
        <strong id="ak-pro-title" style="font-size:15px">Photorium Pro Studio — Optics, Print Calibration &amp; Adobe Migration</strong>
        <span class="grow"></span>
        <button type="button" id="ak-pro-close">Close</button>
      </div>
      <div class="ak-tabs" id="ak-tabs">
        <button type="button" class="ak-tab on" data-ak-tab="optics">Camera &amp; Lens Profiles (60+ &amp; .LCP)</button>
        <button type="button" class="ak-tab" data-ak-tab="print">Print Calibration &amp; CMYK Soft-Proof</button>
        <button type="button" class="ak-tab" data-ak-tab="migrate">Import .lrtemplate / .xmp Presets</button>
      </div>

      <!-- TAB 1: Optics & Camera Profiles -->
      <div class="ak-pane" id="ak-pane-optics">
        <div class="ak-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <strong>Built-in Camera Color Science &amp; Film Simulations</strong>
            <span class="muted" id="ak-cam-count" style="font-size:11.5px">Loading profiles...</span>
          </div>
          <div class="ak-color-grid" id="ak-color-grid"></div>
        </div>

        <div class="ak-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <strong>60+ Optical Lens Profiles &amp; Adobe .LCP XML Importer</strong>
            <div style="display:flex;gap:6px">
              <input type="file" id="ak-lcp-file" accept=".lcp,.xml,.json" multiple hidden>
              <button type="button" id="ak-lcp-upload" style="background:#00e5ff;color:#031525;border-color:#00e5ff;font-weight:700">+ Import Adobe .LCP / Lensfun XML</button>
            </div>
          </div>
          <input type="search" id="ak-optics-q" class="in" placeholder="Search lenses (Canon RF, Sony GM, NIKKOR Z, Fujifilm XF, Sigma Art, Leica, iPhone...)">
          <div class="ak-optics-list" id="ak-optics-list"></div>
          <p class="muted" id="ak-optics-msg" style="margin:8px 0 0;font-size:11.5px">Select any lens to apply distortion, vignetting &amp; CA correction immediately, or import custom .lcp files.</p>
        </div>
      </div>

      <!-- TAB 2: Print Calibration & CMYK Soft-Proof -->
      <div class="ak-pane" id="ak-pane-print" hidden>
        <div class="ak-print-grid">
          <div class="ak-card">
            <strong style="display:block;margin-bottom:8px">1. Soft-Proofing &amp; Paper ICC Profile</strong>
            <label>Target Paper / CMYK Standard
              <select id="ak-print-paper" style="width:100%;margin-top:4px">
                <option value="hahnemuhle_rag">Hahnemühle Photo Rag 308gsm (Matte Inkjet)</option>
                <option value="canson_baryta">Canson Platine Fibre Rag (Baryta Gloss)</option>
                <option value="kodak_endura">Kodak Endura Premier (Silver Lustre)</option>
                <option value="cmyk_fogra39">CMYK FOGRA39 / SWOP v2 Press</option>
              </select>
            </label>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">
              <label class="inline"><input type="checkbox" id="ak-proof-enable"> Enable Live Soft-Proofing on Develop Canvas</label>
              <label class="inline"><input type="checkbox" id="ak-proof-gamut"> Highlight Out-of-Gamut Paper/CMYK Pixels</label>
            </div>
            <p class="muted" id="ak-print-soft-note" style="font-size:11.5px;margin:8px 0 0"></p>
          </div>

          <div class="ak-card">
            <strong style="display:block;margin-bottom:8px">2. Print Layout, DPI &amp; Calibration Strip</strong>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label>Paper Size
                <select id="ak-print-size">
                  <option value="8x10">8 &times; 10 in</option>
                  <option value="11x14">11 &times; 14 in</option>
                  <option value="16x20">16 &times; 20 in</option>
                  <option value="4x6">4 &times; 6 in</option>
                  <option value="5x7">5 &times; 7 in</option>
                  <option value="8.27x11.69">A4 (210 &times; 297 mm)</option>
                  <option value="13x19">A3+ (13 &times; 19 in)</option>
                </select>
              </label>
              <label>Resolution (DPI)
                <select id="ak-print-dpi">
                  <option value="300" selected>300 DPI (Pro Print)</option>
                  <option value="360">360 DPI (Epson Fine Art)</option>
                  <option value="600">600 DPI (Exhibition)</option>
                  <option value="150">150 DPI (Draft Proof)</option>
                </select>
              </label>
            </div>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:5px">
              <label class="inline"><input type="checkbox" id="ak-print-marks" checked> Include Registration Crop Marks &amp; White Matte Border</label>
              <label class="inline"><input type="checkbox" id="ak-print-wedge" checked> Include 11-Step Zone &amp; CMYK Calibration Wedge</label>
            </div>
            <p class="muted" id="ak-print-ppi-status" style="font-size:11.5px;margin:8px 0 0"></p>
            <div style="display:flex;gap:8px;margin-top:10px">
              <button type="button" id="ak-export-print-sheet" style="flex:1;background:#00e5ff;color:#031525;border-color:#00e5ff;font-weight:700">Render &amp; Download Print Master</button>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 3: Lightroom Migration (.lrtemplate & .xmp) -->
      <div class="ak-pane" id="ak-pane-migrate" hidden>
        <div class="ak-card">
          <strong>Migrate Adobe Lightroom Classic Presets (.lrtemplate &amp; .xmp)</strong>
          <p class="muted" style="font-size:12px;margin:6px 0 10px">
            Select one or multiple Lightroom Classic Lua presets (<code>.lrtemplate</code>) or Camera Raw sidecars (<code>.xmp</code>). Photorium translates Exposure, Contrast, Highlights/Shadows, Tone Curves, 8-Channel HSL, WB, and Camera Profile into your Photorium Library automatically.
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input type="file" id="ak-lr-files" accept=".lrtemplate,.xmp,.cube" multiple hidden>
            <button type="button" id="ak-lr-pick" style="background:#00e5ff;color:#031525;border-color:#00e5ff;font-weight:700">Choose .lrtemplate / .xmp Files</button>
            <label class="inline" style="font-size:12px"><input type="checkbox" id="ak-lr-save" checked> Save imported presets into my Photorium Presets list</label>
          </div>
          <div id="ak-lr-results" style="margin-top:10px;display:flex;flex-direction:column;gap:6px"></div>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);

    byId('ak-pro-close').onclick = () => dlg.close();
    dlg.querySelectorAll('.ak-tab').forEach((btn) => {
      btn.onclick = () => selectProTab(btn.dataset.akTab);
    });

    wireOpticsTab();
    wirePrintTab();
    wireMigrateTab();
    return dlg;
  }

  function selectProTab(tabKey) {
    const dlg = ensureProDialog();
    dlg.querySelectorAll('.ak-tab').forEach((b) => b.classList.toggle('on', b.dataset.akTab === tabKey));
    ['optics', 'print', 'migrate'].forEach((k) => {
      const pane = byId('ak-pane-' + k);
      if (pane) pane.hidden = k !== tabKey;
    });
    if (tabKey === 'print') updatePrintCalculator();
  }

  function wireOpticsTab() {
    const qEl = byId('ak-optics-q');
    const upBtn = byId('ak-lcp-upload');
    const upIn = byId('ak-lcp-file');
    qEl.oninput = () => renderOpticsList(qEl.value);
    upBtn.onclick = () => upIn.click();
    upIn.onchange = async () => {
      const files = Array.from(upIn.files || []);
      if (!files.length) return;
      const msgEl = byId('ak-optics-msg');
      let okCount = 0;
      for (const file of files) {
        try {
          const content = await file.text();
          const res = await fetch('/api/lrc/lens-profiles/import-lcp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: file.name, content }),
          });
          const j = await res.json();
          if (res.ok && j.profile) {
            okCount++;
            applyOpticalProfileToDevelop(j.profile);
          }
        } catch (_) {}
      }
      upIn.value = '';
      msgEl.textContent = okCount
        ? `Imported & applied ${okCount} custom Adobe .LCP / Lensfun optical profile(s).`
        : 'Could not parse selected .LCP file(s). Check XML format.';
      loadOpticsData();
    };
  }

  async function loadOpticsData() {
    try {
      const [lensRes, camRes] = await Promise.all([
        fetch('/api/lrc/lens-profiles'),
        fetch('/api/lrc/camera-profiles'),
      ]);
      if (lensRes.ok) {
        const lj = await lensRes.json();
        LENS_CACHE = Array.isArray(lj.profiles) ? lj.profiles : [];
        renderOpticsList(byId('ak-optics-q')?.value || '');
      }
      if (camRes.ok) {
        const cj = await camRes.json();
        CAM_PROFILES_CACHE = Array.isArray(cj.profiles) ? cj.profiles : [];
        const cntEl = byId('ak-cam-count');
        if (cntEl) cntEl.textContent = `${CAM_PROFILES_CACHE.length} color styles · ${LENS_CACHE.length} lenses`;
        renderCameraProfiles();
      }
    } catch (_) {}
  }

  function applyOpticalProfileToDevelop(p) {
    if (typeof window.V === 'undefined') return;
    window.V.dsx = Number(p.dsx || 0);
    window.V.vg = Number(p.vg || 0);
    if ('ca' in window.V) window.V.ca = Number(p.ca || 0);
    window.selectedLensModel = p.label || p.lensModel || p.profileName || '';
    if (typeof window.sync === 'function') window.sync();
    if (typeof window.draw === 'function') window.draw();
    if (typeof window.push === 'function') window.push();
    const msgEl = byId('ak-optics-msg');
    if (msgEl) {
      msgEl.textContent = `Applied ${p.label || p.profileName} (Distortion ${Math.round((p.dsx || 0) * 100)}%, Vignette ${Math.round((p.vg || 0) * 100)}%, CA ${Math.round((p.ca || 0) * 100)}%).`;
    }
  }

  function renderOpticsList(query = '') {
    const box = byId('ak-optics-list');
    if (!box) return;
    const q = String(query || '').trim().toLowerCase();
    const rows = LENS_CACHE.filter((p) => {
      if (!q) return true;
      return (
        (p.label || '').toLowerCase().includes(q) ||
        (p.maker || '').toLowerCase().includes(q) ||
        (p.mount || '').toLowerCase().includes(q)
      );
    });
    box.innerHTML = rows
      .map(
        (p, idx) => `
        <button type="button" class="ak-opt-item" data-opt-idx="${idx}">
          <span class="ak-opt-title">${String(p.label).replace(/</g, '&lt;')}</span>
          <span class="ak-opt-meta">${p.maker || 'Optical'} · ${p.mount || 'Mount'} · Dist ${Math.round(p.dsx * 100)}% · Vig ${Math.round(p.vg * 100)}%</span>
        </button>`
      )
      .join('');
    box.querySelectorAll('[data-opt-idx]').forEach((b) => {
      b.onclick = () => applyOpticalProfileToDevelop(rows[Number(b.dataset.optIdx)]);
    });
  }

  function renderCameraProfiles() {
    const grid = byId('ak-color-grid');
    if (!grid) return;
    grid.innerHTML = CAM_PROFILES_CACHE.map(
      (cp, idx) => `
      <button type="button" class="ak-opt-item" data-cam-idx="${idx}">
        <span class="ak-opt-title">${String(cp.name).replace(/</g, '&lt;')}</span>
        <span class="ak-opt-meta">${String(cp.description).replace(/</g, '&lt;')}</span>
      </button>`
    ).join('');
    grid.querySelectorAll('[data-cam-idx]').forEach((b) => {
      b.onclick = () => {
        const cp = CAM_PROFILES_CACHE[Number(b.dataset.camIdx)];
        if (!cp || typeof window.V === 'undefined') return;
        const ls = typeof window.LRC_PRO_STATE === 'function' ? window.LRC_PRO_STATE() : null;
        if (ls) {
          ls.profile = cp.baseProfile || 'standard';
          ls.cal_rh = cp.matrix[0] || 0;
          ls.cal_rs = cp.matrix[1] || 0;
          ls.cal_st = cp.matrix[2] || 0;
        }
        for (const [k, val] of Object.entries(cp.toneBoost || {})) {
          window.V[k] = val;
        }
        if (typeof window.sync === 'function') window.sync();
        if (typeof window.LRC_PRO_SYNC === 'function') window.LRC_PRO_SYNC();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
        const msgEl = byId('ak-optics-msg');
        if (msgEl) msgEl.textContent = `Applied Camera Color Profile: ${cp.name}.`;
      };
    });
  }

  function wirePrintTab() {
    const paperSel = byId('ak-print-paper');
    const sizeSel = byId('ak-print-size');
    const dpiSel = byId('ak-print-dpi');
    const proofEnable = byId('ak-proof-enable');
    const proofGamut = byId('ak-proof-gamut');
    const dlBtn = byId('ak-export-print-sheet');

    const syncSoftProofToLrc = () => {
      const spec = PRINT_PAPERS[paperSel.value] || PRINT_PAPERS.hahnemuhle_rag;
      const lrcProofOn = byId('lrc-proof-on');
      const lrcProofProf = byId('lrc-proof-prof');
      const lrcProofGamut = byId('lrc-proof-gamut');
      if (lrcProofProf) {
        lrcProofProf.value = spec.proofProf;
        lrcProofProf.dispatchEvent(new Event('change'));
      }
      if (lrcProofOn) {
        lrcProofOn.checked = proofEnable.checked;
        lrcProofOn.dispatchEvent(new Event('change'));
      }
      if (lrcProofGamut) {
        lrcProofGamut.checked = proofGamut.checked;
        lrcProofGamut.dispatchEvent(new Event('change'));
      }
      updatePrintCalculator();
    };

    paperSel.onchange = syncSoftProofToLrc;
    proofEnable.onchange = syncSoftProofToLrc;
    proofGamut.onchange = syncSoftProofToLrc;
    sizeSel.onchange = updatePrintCalculator;
    dpiSel.onchange = updatePrintCalculator;

    dlBtn.onclick = () => exportCalibratedPrintSheet();
  }

  function updatePrintCalculator() {
    const sizeSel = byId('ak-print-size');
    const dpiSel = byId('ak-print-dpi');
    const paperSel = byId('ak-print-paper');
    const softNote = byId('ak-print-soft-note');
    const ppiEl = byId('ak-print-ppi-status');
    if (!sizeSel || !dpiSel || !ppiEl) return;

    const spec = PRINT_PAPERS[paperSel.value] || PRINT_PAPERS.hahnemuhle_rag;
    if (softNote) {
      softNote.textContent = `${spec.name} · Black lift +${Math.round(spec.blackPointLift * 100)}% · Ink Gamut Scale ${Math.round(spec.satScale * 100)}%`;
    }

    const [win, hin] = sizeSel.value.split('x').map(Number);
    const dpi = Number(dpiSel.value || 300);
    const targetW = Math.round(win * dpi);
    const targetH = Math.round(hin * dpi);
    const srcW = window.c && window.c.width > 1 ? window.c.width : 2400;
    const srcH = window.c && window.c.height > 1 ? window.c.height : 1600;
    const effPpi = Math.round(Math.min(srcW / win, srcH / hin));
    const qualityBadge = effPpi >= 240 ? 'Archival Sharp' : effPpi >= 150 ? 'Good Viewing Distance' : 'Recommend Upscale (2x)';
    ppiEl.textContent = `Target Master: ${targetW} × ${targetH} px @ ${dpi} DPI · Active canvas effective: ~${effPpi} PPI (${qualityBadge}).`;
  }

  function exportCalibratedPrintSheet() {
    const srcCanvas = byId('c');
    if (!srcCanvas || srcCanvas.width < 2 || typeof window.loaded === 'undefined' || !window.loaded) {
      alert('Open a photo in Develop first before generating a print master.');
      return;
    }
    const spec = PRINT_PAPERS[byId('ak-print-paper').value] || PRINT_PAPERS.hahnemuhle_rag;
    const [win, hin] = byId('ak-print-size').value.split('x').map(Number);
    const dpi = Number(byId('ak-print-dpi').value || 300);
    const wantMarks = !!byId('ak-print-marks').checked;
    const wantWedge = !!byId('ak-print-wedge').checked;

    const outW = Math.min(4800, Math.round(win * dpi));
    const outH = Math.min(4800, Math.round(hin * dpi));
    const sheet = document.createElement('canvas');
    sheet.width = outW;
    sheet.height = outH;
    const ctx = sheet.getContext('2d');

    // Warm paper base fill
    ctx.fillStyle = '#faf8f4';
    ctx.fillRect(0, 0, outW, outH);

    const padX = wantMarks ? Math.round(outW * 0.06) : 0;
    const padTop = wantMarks ? Math.round(outH * 0.06) : 0;
    const padBot = wantWedge ? Math.round(outH * 0.09) : padTop;
    const boxW = outW - padX * 2;
    const boxH = outH - padTop - padBot;

    const scale = Math.min(boxW / srcCanvas.width, boxH / srcCanvas.height);
    const dw = Math.round(srcCanvas.width * scale);
    const dh = Math.round(srcCanvas.height * scale);
    const dx = Math.round((outW - dw) / 2);
    const dy = Math.round(padTop + (boxH - dh) / 2);

    ctx.drawImage(srcCanvas, dx, dy, dw, dh);

    if (wantMarks) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(2, Math.round(outW / 800));
      const mLen = Math.round(outW * 0.022);
      const pts = [
        [dx, dy, -1, -1],
        [dx + dw, dy, 1, -1],
        [dx, dy + dh, -1, 1],
        [dx + dw, dy + dh, 1, 1],
      ];
      for (const [cx, cy, sx, sy] of pts) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * 6, cy);
        ctx.lineTo(cx + sx * (6 + mLen), cy);
        ctx.moveTo(cx, cy + sy * 6);
        ctx.lineTo(cx, cy + sy * (6 + mLen));
        ctx.stroke();
      }
    }

    if (wantWedge) {
      const stripY = outH - Math.round(padBot * 0.62);
      const stripH = Math.max(18, Math.round(outH * 0.022));
      const swatches = ['#000000', '#1a1a1a', '#333333', '#555555', '#808080', '#aaaaaa', '#cccccc', '#e6e6e6', '#ffffff', '#00aeef', '#ec008c', '#fff200'];
      const swW = Math.round((dw * 0.55) / swatches.length);
      swatches.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(dx + i * swW, stripY, swW - 2, stripH);
      });
      ctx.fillStyle = '#334155';
      ctx.font = `600 ${Math.max(16, Math.round(outH * 0.015))}px Inter, sans-serif`;
      ctx.fillText(`Photorium Print Master · ${spec.name} · ${dpi} DPI`, dx + swatches.length * swW + 16, stripY + Math.round(stripH * 0.72));
    }

    sheet.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `photorium-print-${win}x${hin}-${dpi}dpi.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, 'image/png');
  }

  function wireMigrateTab() {
    const pickBtn = byId('ak-lr-pick');
    const fileIn = byId('ak-lr-files');
    const saveChk = byId('ak-lr-save');
    const outBox = byId('ak-lr-results');
    pickBtn.onclick = () => fileIn.click();
    fileIn.onchange = async () => {
      const files = Array.from(fileIn.files || []);
      if (!files.length) return;
      outBox.innerHTML = '';
      for (const f of files) {
        try {
          const content = await f.text();
          const res = await fetch('/api/lrc/lut/parse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: f.name, content }),
          });
          const j = await res.json();
          if (!res.ok) throw new Error(j.error || 'Parse failed');
          let savedTxt = '';
          if (saveChk.checked && j.kind === 'xmp') {
            const pRes = await fetch('/presets', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: j.name || f.name, data: { V: j.V || {}, pts: j.pts || null, masks: [] } }),
            });
            if (pRes.ok) savedTxt = ' · Saved to Presets';
          }
          const row = document.createElement('div');
          row.className = 'ak-card';
          row.style.marginBottom = '6px';
          row.innerHTML = `<strong>${String(j.name || f.name).replace(/</g, '&lt;')}</strong> <span class="muted">(${j.format || j.kind}${savedTxt})</span>
            <div style="margin-top:6px"><button type="button" class="ak-apply-lr">Apply to Active Photo</button></div>`;
          row.querySelector('.ak-apply-lr').onclick = () => {
            if (typeof window.V === 'undefined') return;
            for (const [k, v] of Object.entries(j.V || {})) window.V[k] = v;
            if (j.lrc && typeof window.LRC_PRO_STATE === 'function') Object.assign(window.LRC_PRO_STATE(), j.lrc);
            if (j.pts && Array.isArray(j.pts)) window.pts = j.pts;
            if (typeof window.sync === 'function') window.sync();
            if (typeof window.draw === 'function') window.draw();
            if (typeof window.push === 'function') window.push();
          };
          outBox.appendChild(row);
        } catch (err) {
          const row = document.createElement('div');
          row.className = 'muted';
          row.textContent = `${f.name}: ${err.message}`;
          outBox.appendChild(row);
        }
      }
      if (saveChk.checked && typeof window.loadPresets === 'function') window.loadPresets();
      fileIn.value = '';
    };
  }

  function openAdobeKillerDialog(tab = 'optics') {
    const dlg = ensureProDialog();
    selectProTab(tab);
    if (!dlg.open) dlg.showModal();
    if (!LENS_CACHE.length || !CAM_PROFILES_CACHE.length) loadOpticsData();
  }
  window.SG_OPEN_PRO_MIGRATION = openAdobeKillerDialog;

  function mountDevelopAndMenuHooks() {
    const calSec = byId('lrc-sec-cal');
    if (calSec && !byId('ak-dev-optics-btn')) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px';
      row.innerHTML = `
        <button type="button" id="ak-dev-optics-btn" style="flex:1">60+ Lenses, .LCP &amp; Color Science</button>
        <button type="button" id="ak-dev-print-btn" style="flex:1">Print Calibration &amp; Soft-Proof</button>
      `;
      calSec.appendChild(row);
      byId('ak-dev-optics-btn').onclick = () => openAdobeKillerDialog('optics');
      byId('ak-dev-print-btn').onclick = () => openAdobeKillerDialog('print');
    }

    const devMenu = byId('lrc-menu-dev');
    if (devMenu && !byId('ak-dd-item')) {
      const sec = devMenu.querySelector('.lrc-dd-sec');
      if (sec) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'ak-dd-item';
        btn.className = 'lrc-dd-item';
        btn.innerHTML = `<span class="lrc-dd-item-main"><strong>Adobe Migration, 60+ .LCP Optics &amp; Print</strong><small>Import .lcp/.lrtemplate, Camera Sims &amp; CMYK Print Lab</small></span><span class="lrc-dd-k">PRO</span>`;
        btn.onclick = () => {
          devMenu.hidden = true;
          openAdobeKillerDialog('optics');
        };
        sec.appendChild(btn);
      }
    }
  }

  function init() {
    injectCss();
    installCatalogRefreshHook();
    mountLibraryFilterBar();
    registerLrcKeymap();
    mountDevelopAndMenuHooks();
    window.addEventListener('sg:studio-unlocked', () => {
      refreshFacetsBar();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
