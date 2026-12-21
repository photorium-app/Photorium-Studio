/* Photorium LrC 2026 Ultra Suite (Command Palette, Edit History, Reference View, Lights Out, Parametric Curve, HDR/Transform/Halation/Grain Pro, Lens Blur 2.0, AI Semantic Sub-Masks, Adaptive Presets, Visualize Spots, Reflection Removal, AI Art Director, 4-Col Metadata Matrix, Batch Rename, AI Aesthetic Ranker) */
(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const lrcObj = () => (typeof window.LRC_PRO_STATE === 'function' ? window.LRC_PRO_STATE() : (V.lrc = V.lrc || {}));
  const notify = (msg) => {
    const stEl = byId('st');
    if (stEl) stEl.textContent = msg;
  };
  const redrawAll = (save = false) => {
    if (typeof sync === 'function') sync();
    if (typeof draw === 'function') draw();
    if (save && typeof push === 'function') push();
  };

  // ========== 1. Topbar Precision Triggers & Command Palette (Ctrl+P / Cmd+P) ==========
  const topBar = byId('top');
  const hbBtn = byId('hb');
  if (topBar && hbBtn) {
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.id = 'lrc26-ref-btn';
    refBtn.className = 'devonly';
    refBtn.title = 'Side-by-Side Reference View (Shift+Y)';
    refBtn.textContent = 'Ref View';

    const lightsBtn = document.createElement('button');
    lightsBtn.type = 'button';
    lightsBtn.id = 'lrc26-lights-btn';
    lightsBtn.title = 'Lights Out Studio Mode (Shift+L)';
    lightsBtn.textContent = 'Lights Out';

    const cmdBtn = document.createElement('button');
    cmdBtn.type = 'button';
    cmdBtn.id = 'lrc26-cmd-btn';
    cmdBtn.title = 'Command Palette — Jump to any tool, AI feature, or preset (Ctrl+P)';
    cmdBtn.innerHTML = 'Commands <kbd>Ctrl+P</kbd>';

    topBar.insertBefore(refBtn, hbBtn);
    topBar.insertBefore(lightsBtn, hbBtn);
    topBar.insertBefore(cmdBtn, hbBtn);
  }

  // ========== 2. Side-by-Side Reference View (Shift+Y) & Lights Out (Shift+L) ==========
  let REF_PHOTO_ID = null;
  const viewBox = byId('v');
  const canvasEl = byId('c');
  let refPane = null;
  if (viewBox && canvasEl) {
    refPane = document.createElement('div');
    refPane.id = 'lrc26-ref-pane';
    refPane.innerHTML = `
      <div class="lrc26-ref-bar">
        <span>Reference: <strong id="lrc26-ref-name">None locked</strong></span>
        <span style="display:flex;gap:4px">
          <button type="button" id="lrc26-ref-lock" class="lrc26-btn-sm">Lock Current</button>
          <button type="button" id="lrc26-ref-next" class="lrc26-btn-sm">Next</button>
          <button type="button" id="lrc26-ref-close" class="lrc26-btn-sm">Close</button>
        </span>
      </div>
      <div class="lrc26-ref-stage">
        <img id="lrc26-ref-img" alt="Reference frame">
      </div>
    `;
    viewBox.insertBefore(refPane, canvasEl);
  }

  function updateReferencePane() {
    if (!refPane) return;
    const active = document.body.classList.contains('lrc26-ref-on');
    const refBtn = byId('lrc26-ref-btn');
    if (refBtn) refBtn.classList.toggle('on', active);
    if (!active) return;

    const list = Array.isArray(PH) ? PH : [];
    if (!REF_PHOTO_ID && list.length) {
      const idx = list.findIndex((p) => p.id === curId);
      const fallback = idx >= 0 && list.length > 1 ? list[(idx + 1) % list.length] : list[0];
      REF_PHOTO_ID = fallback ? fallback.id : null;
    }
    const refPhoto = list.find((p) => p.id === REF_PHOTO_ID);
    const nameEl = byId('lrc26-ref-name');
    const imgEl = byId('lrc26-ref-img');
    if (refPhoto && imgEl) {
      nameEl.textContent = refPhoto.filename || `#${refPhoto.id}`;
      imgEl.src = `/thumb/${refPhoto.id}?v=ref`;
    } else if (nameEl) {
      nameEl.textContent = 'Import photos to lock reference';
    }
  }

  function toggleReferenceView(force) {
    if (typeof mod !== 'undefined' && mod !== 'dev') {
      if (typeof window.setMod === 'function') window.setMod('dev');
    }
    const next = force !== undefined ? !!force : !document.body.classList.contains('lrc26-ref-on');
    document.body.classList.toggle('lrc26-ref-on', next);
    updateReferencePane();
    if (typeof draw === 'function' && loaded) setTimeout(() => draw(), 30);
  }

  function toggleLightsOut(force) {
    const next = force !== undefined ? !!force : !document.body.classList.contains('lrc26-lights-out');
    document.body.classList.toggle('lrc26-lights-out', next);
    const lb = byId('lrc26-lights-btn');
    if (lb) {
      lb.classList.toggle('on', next);
      lb.setAttribute('aria-pressed', next ? 'true' : 'false');
    }
    notify(next ? 'Lights Out Studio Mode enabled (Shift+L).' : 'Lights Out Studio Mode restored.');
  }

  if (byId('lrc26-ref-btn')) byId('lrc26-ref-btn').onclick = () => toggleReferenceView();
  if (byId('lrc26-lights-btn')) {
    byId('lrc26-lights-btn').setAttribute('aria-pressed', 'false');
    byId('lrc26-lights-btn').onclick = () => toggleLightsOut();
  }
  if (byId('lrc26-ref-close')) byId('lrc26-ref-close').onclick = () => toggleReferenceView(false);
  if (byId('lrc26-ref-lock')) {
    byId('lrc26-ref-lock').onclick = () => {
      if (curId) { REF_PHOTO_ID = curId; updateReferencePane(); notify('Locked current photo as Side-by-Side Reference.'); }
    };
  }
  if (byId('lrc26-ref-next')) {
    byId('lrc26-ref-next').onclick = () => {
      if (!Array.isArray(PH) || !PH.length) return;
      const idx = Math.max(0, PH.findIndex((p) => p.id === REF_PHOTO_ID));
      REF_PHOTO_ID = PH[(idx + 1) % PH.length].id;
      updateReferencePane();
    };
  }

  // ========== 3. Interactive Edit History Stack ==========
  const devPanel = document.querySelector('#p .devonly');
  const histLabels = [];
  let prevSnapObj = null;

  function describeSnapDiff(prev, cur) {
    if (!prev) return 'Initial State';
    try {
      const a = typeof prev === 'string' ? JSON.parse(prev) : prev;
      const b = typeof cur === 'string' ? JSON.parse(cur) : cur;
      const aM = (a.masks || []).length;
      const bM = (b.masks || []).length;
      if (bM !== aM) return bM > aM ? `Mask Added (${bM})` : `Mask Removed (${bM})`;
      if (JSON.stringify(a.masks) !== JSON.stringify(b.masks)) return 'Mask Edit';
      if (JSON.stringify(a.layers) !== JSON.stringify(b.layers)) return 'Layer Adjustment';
      if (JSON.stringify(a.pts) !== JSON.stringify(b.pts)) return 'Tone Curve';
      const va = a.V || {};
      const vb = b.V || {};
      const names = {
        ex: 'Exposure', co: 'Contrast', hi: 'Highlights', sh: 'Shadows', wh: 'Whites', bl: 'Blacks',
        te: 'Temperature', ti: 'Tint', vi: 'Vibrance', sa: 'Saturation', dl: 'Denoise Luma', dc: 'Denoise Color',
        sp: 'Sharpening', tx: 'Texture', cy: 'Clarity', dh: 'Dehaze', vg: 'Vignette', gr: 'Grain',
        dsx: 'Distortion', vt: 'Vertical', hz: 'Horizontal', zm: 'Zoom', ca: 'Chromatic Aberr.',
        an: 'Straighten', cl: 'Crop', cr: 'Crop', ct: 'Crop', cb: 'Crop', ap: 'Lens Blur',
      };
      for (const k of Object.keys(names)) {
        if (Math.abs(Number(va[k] || 0) - Number(vb[k] || 0)) > 0.001) return names[k];
      }
      if (JSON.stringify(va.lrc || {}) !== JSON.stringify(vb.lrc || {})) {
        const la = va.lrc || {};
        const lb = vb.lrc || {};
        if (la.profile !== lb.profile) return `Profile: ${lb.profile || 'standard'}`;
        if ((la.halation || 0) !== (lb.halation || 0)) return 'Film Halation';
        if ((la.hdr_on || 0) !== (lb.hdr_on || 0) || (la.hdr_trim || 0) !== (lb.hdr_trim || 0)) return 'HDR Edit';
        if ((la.p_sh || 0) !== (lb.p_sh || 0) || (la.p_dk || 0) !== (lb.p_dk || 0) || (la.p_lt || 0) !== (lb.p_lt || 0) || (la.p_hi || 0) !== (lb.p_hi || 0)) return 'Parametric Curve';
        if ((la.grain_amt || 0) !== (lb.grain_amt || 0) || (la.grain_sz || 25) !== (lb.grain_sz || 25)) return 'Film Grain';
        if ((la.vg_pro || 0) !== (lb.vg_pro || 0) || (la.vg_fth || 50) !== (lb.vg_fth || 50)) return 'Post-Crop Vignette';
        if ((la.tr_asp || 0) !== (lb.tr_asp || 0) || (la.tr_scl || 0) !== (lb.tr_scl || 0)) return 'Transform Geometry';
        return 'Color Grade / LUT';
      }
      if (JSON.stringify(va.hs || []) !== JSON.stringify(vb.hs || []) || JSON.stringify(va.hb || []) !== JSON.stringify(vb.hb || [])) return 'Spot / Heal';
      return 'Adjustment';
    } catch (_) {
      return 'Edit Step';
    }
  }

  let _lastHistKey = '';
  let _histListBound = false;
  function renderHistoryPanel() {
    const listEl = byId('lrc26-hist-list');
    const histSecEl = byId('lrc26-sec-history');
    if (!listEl || typeof hist === 'undefined' || !Array.isArray(hist)) return;
    if (histSecEl && !histSecEl.open) return;
    if (!_histListBound) {
      _histListBound = true;
      listEl.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('[data-hi]') : null;
        if (!btn) return;
        const idx = Number(btn.dataset.hi);
        if (idx >= 0 && idx < hist.length && typeof load === 'function') {
          hx = idx;
          load(hist[idx]);
          if (typeof queueSave === 'function') queueSave();
          _lastHistKey = '';
          renderHistoryPanel();
        }
      });
    }
    const tailLen = hist.length ? (hist[hist.length - 1] ? hist[hist.length - 1].length : 0) : 0;
    const hKey = `${hist.length}:${hx}:${hist[hx] ? hist[hx].length : 0}:${tailLen}`;
    if (hKey === _lastHistKey) return;
    _lastHistKey = hKey;
    while (histLabels.length < hist.length) {
      const idx = histLabels.length;
      histLabels.push(describeSnapDiff(idx > 0 ? hist[idx - 1] : null, hist[idx]));
    }
    if (histLabels.length > hist.length) histLabels.length = hist.length;
    if (!hist.length) {
      listEl.innerHTML = '<div class="lrc26-hi-row">No history steps yet</div>';
      return;
    }
    const items = [];
    for (let i = hist.length - 1; i >= 0; i--) {
      const cls = i === hx ? 'cur' : i > hx ? 'future' : '';
      items.push(`<button type="button" class="lrc26-hi-row ${cls}" data-hi="${i}"><span class="lrc26-hi-idx">#${i + 1}</span><span>${esc(histLabels[i] || 'Edit Step')}</span></button>`);
    }
    listEl.innerHTML = items.join('');
  }

  if (devPanel) {
    const snlEl = byId('snl');
    const snapSec = snlEl ? snlEl.closest('details') : null;
    const histSec = document.createElement('details');
    histSec.id = 'lrc26-sec-history';
    histSec.innerHTML = `
      <summary>History Stack</summary>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="lrc26-hist-snap" class="lrc26-btn-sm" style="flex:1">+ Save Snapshot</button>
        <button type="button" id="lrc26-hist-undo" class="lrc26-btn-sm">Undo</button>
        <button type="button" id="lrc26-hist-redo" class="lrc26-btn-sm">Redo</button>
      </div>
      <div id="lrc26-hist-list"></div>
    `;
    if (snapSec && snapSec.parentNode === devPanel) devPanel.insertBefore(histSec, snapSec);
    else devPanel.prepend(histSec);
    histSec.addEventListener('toggle', () => { if (histSec.open) { _lastHistKey = ''; renderHistoryPanel(); } });

    byId('lrc26-hist-snap').onclick = () => { const snaBtn = byId('sna'); if (snaBtn) snaBtn.click(); };
    byId('lrc26-hist-undo').onclick = () => { const u = byId('un'); if (u) u.click(); };
    byId('lrc26-hist-redo').onclick = () => { const r = byId('re'); if (r) r.click(); };
  }

  if (typeof window.push === 'function') {
    const _pushOrig = window.push;
    window.push = function () {
      const prevLen = Array.isArray(hist) ? hist.length : 0;
      const prevCur = prevSnapObj;
      const r = _pushOrig.apply(this, arguments);
      if (Array.isArray(hist)) {
        if (hist.length <= prevLen && hx + 1 < histLabels.length) histLabels.length = hx + 1;
        while (histLabels.length < hist.length) {
          const i = histLabels.length;
          histLabels[i] = describeSnapDiff(i > 0 ? hist[i - 1] : prevCur, hist[i]);
        }
        prevSnapObj = hist[hx] || null;
      }
      renderHistoryPanel();
      return r;
    };
  }
  if (typeof window.load === 'function') {
    const _loadOrig = window.load;
    window.load = function () {
      const r = _loadOrig.apply(this, arguments);
      renderHistoryPanel();
      return r;
    };
  }
  window.addEventListener('sg:history-changed', () => {
    _lastHistKey = '';
    renderHistoryPanel();
  });

  // ========== 4. Parametric Tone Curve & Curve Presets ==========
  const cvEl = byId('cv');
  const curveSec = cvEl ? cvEl.closest('details') : null;
  const syncExtFns = [];

  const _proSliderIds = new Set();
  function nextProSliderId(label) {
    const base = 'lrc26-rng-' + String(label || 'slider').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    let id = base;
    let n = 2;
    while (_proSliderIds.has(id) || document.getElementById(id)) {
      id = `${base}-${n++}`;
    }
    _proSliderIds.add(id);
    return id;
  }

  function mkProSlider(parent, label, min, max, step, getVal, setVal, unit = '') {
    const row = document.createElement('div');
    row.className = 'row';
    const sid = nextProSliderId(label);
    row.innerHTML = `<span class="nm">${esc(label)}</span><output class="lrc26-num">0</output><input type="range" id="${sid}" min="${min}" max="${max}" step="${step}" value="0">`;
    const inp = row.querySelector('input');
    inp.setAttribute('aria-label', label);
    const out = row.querySelector('output');
    const paintRow = () => {
      const val = Number(inp.value);
      const pct = ((val - min) / Math.max(1e-5, max - min)) * 100;
      inp.style.setProperty('--p', `${pct}%`);
      out.textContent = (val > 0 && min < 0 ? '+' : '') + val + unit;
    };
    const syncMe = () => {
      inp.value = Math.round(Number(getVal() || 0));
      paintRow();
    };
    inp.oninput = () => {
      setVal(Number(inp.value));
      paintRow();
      if (typeof drawLive === 'function') drawLive();
    };
    inp.onchange = () => { if (typeof push === 'function') push(); };
    inp.ondblclick = () => {
      const def = min === 0 && label.includes('Midpoint') ? 50 : (label.includes('Feather') ? 50 : (label.includes('Roughness') ? 50 : (label.includes('Size') ? 25 : 0)));
      inp.value = def;
      setVal(def);
      paintRow();
      if (typeof draw === 'function') draw();
      if (typeof push === 'function') push();
    };
    syncExtFns.push(syncMe);
    parent.appendChild(row);
    syncMe();
  }

  if (curveSec) {
    const cTools = document.createElement('div');
    cTools.className = 'lrc26-curve-tools';
    cTools.innerHTML = `
      <select id="lrc26-curve-preset" aria-label="Tone curve preset">
        <option value="">Curve Preset...</option>
        <option value="linear">Linear (Reset Point Curve)</option>
        <option value="med">Medium Contrast (S-Curve)</option>
        <option value="strong">Strong Contrast</option>
        <option value="matte">Filmic Matte Fade</option>
        <option value="fade">Cinematic Shadow Lift</option>
      </select>
      <button type="button" id="lrc26-curve-rst" class="lrc26-btn-sm">Reset</button>
    `;
    cvEl.after(cTools);

    const paramBox = document.createElement('div');
    paramBox.style.marginTop = '8px';
    paramBox.innerHTML = '<b class="hd" style="margin-top:6px">Parametric Regions</b>';
    cTools.after(paramBox);

    mkProSlider(paramBox, 'Highlights', -100, 100, 1, () => lrcObj().p_hi, (v) => { lrcObj().p_hi = v; });
    mkProSlider(paramBox, 'Lights', -100, 100, 1, () => lrcObj().p_lt, (v) => { lrcObj().p_lt = v; });
    mkProSlider(paramBox, 'Darks', -100, 100, 1, () => lrcObj().p_dk, (v) => { lrcObj().p_dk = v; });
    mkProSlider(paramBox, 'Shadows', -100, 100, 1, () => lrcObj().p_sh, (v) => { lrcObj().p_sh = v; });

    const curvePresets = {
      linear: [[0, 0], [1, 1]],
      med: [[0, 0], [0.25, 0.21], [0.5, 0.5], [0.75, 0.79], [1, 1]],
      strong: [[0, 0], [0.22, 0.14], [0.5, 0.5], [0.78, 0.86], [1, 1]],
      matte: [[0, 0.07], [0.22, 0.21], [0.52, 0.52], [0.8, 0.83], [1, 0.96]],
      fade: [[0, 0.05], [0.3, 0.28], [0.7, 0.72], [1, 1]],
    };
    byId('lrc26-curve-preset').onchange = (e) => {
      const k = e.target.value;
      if (!k || !curvePresets[k]) return;
      pts = curvePresets[k].map((p) => [...p]);
      e.target.value = '';
      redrawAll(true);
      notify(`Applied Tone Curve preset.`);
    };
    byId('lrc26-curve-rst').onclick = () => {
      pts = [[0, 0], [1, 1]];
      const ls = lrcObj();
      ls.p_hi = 0; ls.p_lt = 0; ls.p_dk = 0; ls.p_sh = 0;
      syncExtFns.forEach((f) => f());
      redrawAll(true);
    };
  }

  // ========== 5. HDR Edit Mode, Transform Pro, Vignette Sculpt, Film Grain & Halation ==========
  const lrcMount = byId('lrc-dev-panels');
  if (lrcMount) {
    const proSec26 = document.createElement('details');
    proSec26.id = 'lrc26-sec-effects-hdr';
    proSec26.innerHTML = `
      <summary>HDR · Transform · Grain · Halation</summary>
      <label class="inline"><input type="checkbox" id="lrc26-hdr-on"> HDR Edit Mode (Highlight Headroom)</label>
      <div id="lrc26-hdr-box"></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
      <b class="hd" style="margin-top:0">Transform Pro</b>
      <div id="lrc26-tr-box"></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
      <b class="hd" style="margin-top:0">Post-Crop Vignette Sculpt</b>
      <div id="lrc26-vg-box"></div>
      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
      <b class="hd" style="margin-top:0">Film Grain &amp; Optical Halation</b>
      <div id="lrc26-grain-box"></div>
    `;
    lrcMount.appendChild(proSec26);

    const hdrChk = byId('lrc26-hdr-on');
    hdrChk.onchange = () => { lrcObj().hdr_on = hdrChk.checked ? 1 : 0; redrawAll(true); };
    syncExtFns.push(() => { hdrChk.checked = !!lrcObj().hdr_on; });

    mkProSlider(byId('lrc26-hdr-box'), 'SDR Highlight Trim', -100, 100, 1, () => lrcObj().hdr_trim, (v) => { lrcObj().hdr_trim = v; });

    const trBox = byId('lrc26-tr-box');
    mkProSlider(trBox, 'Aspect Squeeze', -100, 100, 1, () => lrcObj().tr_asp, (v) => { lrcObj().tr_asp = v; });
    mkProSlider(trBox, 'Transform Scale', -50, 100, 1, () => lrcObj().tr_scl, (v) => { lrcObj().tr_scl = v; });
    mkProSlider(trBox, 'X Offset', -50, 50, 1, () => lrcObj().tr_x, (v) => { lrcObj().tr_x = v; });
    mkProSlider(trBox, 'Y Offset', -50, 50, 1, () => lrcObj().tr_y, (v) => { lrcObj().tr_y = v; });

    const vgBox = byId('lrc26-vg-box');
    mkProSlider(vgBox, 'Pro Vignette Amount', -100, 100, 1, () => lrcObj().vg_pro, (v) => { lrcObj().vg_pro = v; });
    mkProSlider(vgBox, 'Vignette Midpoint', 0, 100, 1, () => lrcObj().vg_mid ?? 50, (v) => { lrcObj().vg_mid = v; });
    mkProSlider(vgBox, 'Vignette Roundness', -100, 100, 1, () => lrcObj().vg_rnd, (v) => { lrcObj().vg_rnd = v; });
    mkProSlider(vgBox, 'Vignette Feather', 0, 100, 1, () => lrcObj().vg_fth ?? 50, (v) => { lrcObj().vg_fth = v; });

    const grBox = byId('lrc26-grain-box');
    mkProSlider(grBox, 'Film Grain Amount', 0, 100, 1, () => lrcObj().grain_amt, (v) => { lrcObj().grain_amt = v; });
    mkProSlider(grBox, 'Grain Size', 0, 100, 1, () => lrcObj().grain_sz ?? 25, (v) => { lrcObj().grain_sz = v; });
    mkProSlider(grBox, 'Grain Roughness', 0, 100, 1, () => lrcObj().grain_rg ?? 50, (v) => { lrcObj().grain_rg = v; });
    mkProSlider(grBox, 'Optical Halation', 0, 100, 1, () => lrcObj().halation, (v) => { lrcObj().halation = v; });
  }

  // ========== 6. Lens Blur 2.0 (Bokeh Shape, Depth Map Preview, Subject Focus) ==========
  if (typeof apS !== 'undefined' && apS) {
    const lbExtra = document.createElement('div');
    lbExtra.style.marginTop = '8px';
    lbExtra.innerHTML = `
      <label>Bokeh Aperture Blade
        <select id="lrc26-bokeh-shape">
          <option value="0">Circular (Smooth)</option>
          <option value="1">Pentagonal (5-Blade Vintage)</option>
          <option value="2">Soap Bubble (Bright Ring)</option>
          <option value="3">Swirl / Cat-Eye</option>
        </select>
      </label>
      <label class="inline" style="margin-top:6px"><input type="checkbox" id="lrc26-depth-vis"> Visualize Depth Map</label>
      <div class="lrc26-grid-2">
        <button type="button" id="lrc26-focus-subj" class="lrc26-btn-sm">Focus on Subject</button>
        <button type="button" id="lrc26-blur-bg" class="lrc26-btn-sm">Subject Mask Blur</button>
      </div>
    `;
    apS.appendChild(lbExtra);

    const shapeSel = byId('lrc26-bokeh-shape');
    const depthChk = byId('lrc26-depth-vis');
    shapeSel.onchange = () => {
      const sh = Number(shapeSel.value);
      lrcObj().lens_shape = sh;
      if (sh === 2) V.bk = 0.92;
      else if (sh === 1) V.bk = 0.65;
      else V.bk = 0.5;
      redrawAll(true);
    };
    depthChk.onchange = () => { lrcObj().lens_depth_vis = depthChk.checked ? 1 : 0; if (typeof draw === 'function') draw(); };
    syncExtFns.push(() => {
      shapeSel.value = String(lrcObj().lens_shape || 0);
      depthChk.checked = !!lrcObj().lens_depth_vis;
    });

    byId('lrc26-focus-subj').onclick = async () => {
      if (!loaded || !curId) { notify('Open a photo first.'); return; }
      notify('Detecting main subject focus center...');
      try {
        const res = await fetch('/api/ai/semantic-mask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoId: curId, target: 'subject' }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Subject detection failed');
        const im = new Image();
        im.onload = () => {
          const tc = document.createElement('canvas');
          tc.width = 64; tc.height = 64;
          const tctx = tc.getContext('2d');
          tctx.drawImage(im, 0, 0, 64, 64);
          const d = tctx.getImageData(0, 0, 64, 64).data;
          let sx = 0, sy = 0, sw = 0;
          for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
              const a = d[(y * 64 + x) * 4 + 3];
              if (a > 90) { sx += x * a; sy += y * a; sw += a; }
            }
          }
          if (sw > 0) {
            V.fx = +(sx / sw / 63).toFixed(3);
            V.fy = +(sy / sw / 63).toFixed(3);
          }
          if ((V.ap || 0) < 0.2) V.ap = 2.8;
          V.fm = 0;
          redrawAll(true);
          notify(`Focused bokeh center on subject (${Math.round(V.fx * 100)}%, ${Math.round(V.fy * 100)}%).`);
        };
        im.src = j.maskPngDataUrl;
      } catch (err) {
        notify('Subject focus failed: ' + err.message);
      }
    };
    byId('lrc26-blur-bg').onclick = () => {
      const btn = byId('msblur');
      if (btn) btn.click();
    };
  }

  // ========== 7. AI Masking 2.0 (People/Landscape Sub-Masks, Mask Math, Adaptive Presets) ==========
  const msBox = byId('ms');
  const maskSection = msBox ? msBox.closest('details') : null;
  async function createAiSemanticMask(target, label) {
    if (!loaded || !curId) { notify('Open a photo in Develop first.'); return null; }
    if (masks.length >= 4) { notify('Maximum 4 shader masks reached. Delete a mask to add another.'); return null; }
    const engApi = window.sgAiEngine;
    if (engApi) {
      const chk = engApi.ensureReady('masks', { toolName: `AI ${label} Mask`, allowBuiltinFallback: true });
      if (!chk.ok) return null;
    }
    const engPayload = engApi ? engApi.getRequestPayload('masks') : { engine: 'builtin' };
    notify(`Detecting ${label} AI mask (${engPayload.engine})...`);
    const res = await fetch('/api/ai/semantic-mask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ photoId: curId, kind: target, target }, engPayload)),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { notify(j.error || `No ${label} region detected.`); return null; }
    addMask('br');
    const m = masks[sel];
    m.ai = j.maskPngDataUrl;
    m.nm = label;
    if (typeof renderBrush === 'function') renderBrush(m);
    if (typeof ui === 'function') ui();
    if (typeof draw === 'function') draw();
    if (typeof push === 'function') push();
    notify(`Added AI ${label} mask (${j.coveragePct || 0}% frame).`);
    return m;
  }

  if (maskSection) {
    const maskProEl = document.createElement('div');
    maskProEl.style.marginTop = '8px';
    maskProEl.innerHTML = `
      <b class="hd" style="margin-top:4px">People &amp; Landscape Semantic AI Masks</b>
      <div class="lrc26-grid-3">
        <button type="button" class="lrc26-btn-sm" data-sem="skin:Skin">+ Skin</button>
        <button type="button" class="lrc26-btn-sm" data-sem="eyes:Eyes & Lips">+ Eyes</button>
        <button type="button" class="lrc26-btn-sm" data-sem="hair:Hair">+ Hair</button>
        <button type="button" class="lrc26-btn-sm" data-sem="clothing:Clothing">+ Clothes</button>
        <button type="button" class="lrc26-btn-sm" data-sem="vegetation:Foliage">+ Foliage</button>
        <button type="button" class="lrc26-btn-sm" data-sem="water:Water">+ Water</button>
        <button type="button" class="lrc26-btn-sm" data-sem="architecture:Architecture">+ Arch.</button>
      </div>
      <b class="hd" style="margin-top:8px">Mask Math &amp; Master Amount</b>
      <div class="row"><span class="nm">Mask Amount</span><output class="lrc26-num" id="lrc26-mask-amto">100%</output><input type="range" id="lrc26-mask-amt" min="-100" max="200" step="5" value="100" aria-label="Mask Amount"></div>
      <div class="lrc26-grid-3">
        <button type="button" id="lrc26-mask-dup" class="lrc26-btn-sm">Duplicate</button>
        <button type="button" id="lrc26-mask-inv" class="lrc26-btn-sm">Invert</button>
        <button type="button" id="lrc26-mask-subsky" class="lrc26-btn-sm" title="Subtract sky from current brush mask">− Sky</button>
      </div>
      <b class="hd" style="margin-top:8px">Adaptive AI Presets (Auto-Masked)</b>
      <div class="lrc26-grid-2">
        <button type="button" class="lrc26-btn-sm" data-ap="portrait">Adaptive Portrait Glow</button>
        <button type="button" class="lrc26-btn-sm" data-ap="sky">Dramatic Sky Pop</button>
        <button type="button" class="lrc26-btn-sm" data-ap="editorial">Moody Editorial Film</button>
        <button type="button" class="lrc26-btn-sm" data-ap="arch">Crisp Architecture</button>
        <button type="button" class="lrc26-btn-sm" data-ap="golden" style="grid-column:1/-1">Golden Hour Adaptive Glow</button>
      </div>
    `;
    const mpEl = byId('mp');
    if (mpEl) mpEl.after(maskProEl);
    else maskSection.appendChild(maskProEl);

    maskProEl.querySelectorAll('[data-sem]').forEach((b) => {
      b.onclick = () => {
        const [t, lbl] = b.dataset.sem.split(':');
        createAiSemanticMask(t, lbl);
      };
    });

    let maskBaseAdj = null;
    const amtSlider = byId('lrc26-mask-amt');
    const amtOut = byId('lrc26-mask-amto');
    amtSlider.onpointerdown = () => {
      const m = masks[sel];
      maskBaseAdj = m ? { ...m.a } : null;
    };
    amtSlider.oninput = () => {
      const m = masks[sel];
      if (!m) return;
      if (!maskBaseAdj) maskBaseAdj = { ...m.a };
      const k = Number(amtSlider.value) / 100;
      amtOut.textContent = `${amtSlider.value}%`;
      amtSlider.style.setProperty('--p', `${((Number(amtSlider.value) + 100) / 300) * 100}%`);
      for (const fld of ['ex', 'co', 'sa', 'te', 'sh', 'sp', 'nr']) {
        m.a[fld] = Math.round((Number(maskBaseAdj[fld] || 0) * k) * 1000) / 1000;
      }
      if (typeof drawLive === 'function') drawLive();
    };
    amtSlider.onchange = () => {
      maskBaseAdj = null;
      if (typeof ui === 'function') ui();
      if (typeof push === 'function') push();
    };

    byId('lrc26-mask-dup').onclick = () => {
      const m = masks[sel];
      if (!m) { notify('Select a mask first.'); return; }
      if (masks.length >= 4) { notify('Maximum 4 masks reached.'); return; }
      const cp = JSON.parse(JSON.stringify(m));
      cp.id = ++mid;
      cp.nm = (cp.nm || 'Mask') + ' Copy';
      masks.push(cp);
      sel = masks.length - 1;
      if (cp.t === 'br' && typeof renderBrush === 'function') renderBrush(cp);
      if (typeof ui === 'function') ui();
      redrawAll(true);
    };

    byId('lrc26-mask-inv').onclick = () => {
      const m = masks[sel];
      if (!m) { notify('Select a mask first.'); return; }
      m.inv = m.inv ? 0 : 1;
      if (typeof ui === 'function') ui();
      redrawAll(true);
    };

    byId('lrc26-mask-subsky').onclick = async () => {
      const m = masks[sel];
      if (!m || m.t !== 'br' || !curId) { notify('Select a Brush/AI mask first.'); return; }
      const engPayload = window.sgAiEngine ? window.sgAiEngine.getRequestPayload('masks') : { engine: 'builtin' };
      notify('Subtracting sky from active mask...');
      const res = await fetch('/api/ai/semantic-mask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ photoId: curId, kind: 'sky', target: 'sky' }, engPayload)),
      });
      if (!res.ok) { notify('No sky detected to subtract.'); return; }
      const j = await res.json();
      const skyImg = new Image();
      skyImg.onload = () => {
        const cvsTarget = bc(m);
        const ctx = cvsTarget.getContext('2d');
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(skyImg, 0, 0, bw, bh);
        ctx.restore();
        m.ai = cvsTarget.toDataURL('image/png');
        brushDirty = true;
        if (typeof draw === 'function') draw();
        if (typeof push === 'function') push();
        notify('Subtracted Sky region from active mask.');
      };
      skyImg.src = j.maskPngDataUrl;
    };

    async function applyAdaptivePreset(kind) {
      if (!loaded || !curId) { notify('Open a photo in Develop first.'); return; }
      const ls = lrcObj();
      if (kind === 'portrait') {
        V.ex = 0.22; V.sh = 0.28; V.hi = -0.22; V.vi = 0.14; V.te = 0.08;
        ls.profile = 'portrait'; ls.pro_bloom = 18; ls.grain_amt = 14;
        if (masks.length < 4) {
          const sm = await createAiSemanticMask('skin', 'Portrait Skin');
          if (sm) sm.a = { ex: 0.14, co: -0.08, sa: -0.04, te: 0.06, sh: 0.18, sp: 0, nr: 0.3 };
        }
      } else if (kind === 'sky') {
        V.co = 0.18; V.dh = 0.22; V.vi = 0.18;
        ls.profile = 'landscape';
        if (masks.length < 4) {
          const sk = await createAiSemanticMask('sky', 'Adaptive Sky');
          if (sk) sk.a = { ex: -0.45, co: 0.28, sa: 0.26, te: -0.14, sh: 0, sp: 0.12, nr: 0 };
        }
      } else if (kind === 'editorial') {
        V.co = 0.16; V.sh = 0.2; V.sa = -0.16; V.vi = 0.12;
        pts = [[0, 0.06], [0.24, 0.2], [0.52, 0.51], [0.8, 0.84], [1, 0.96]];
        ls.cg_sh_h = 205; ls.cg_sh_s = 28; ls.cg_hi_h = 38; ls.cg_hi_s = 24;
        ls.halation = 24; ls.grain_amt = 22; ls.grain_sz = 34; ls.vg_pro = -22;
      } else if (kind === 'arch') {
        V.tx = 0.34; V.cy = 0.36; V.dh = 0.18; V.sp = 0.38; V.co = 0.22;
        ls.profile = 'flat';
        if (masks.length < 4) {
          const ar = await createAiSemanticMask('architecture', 'Architecture');
          if (ar) ar.a = { ex: 0.12, co: 0.24, sa: 0.08, te: 0, sh: 0.15, sp: 0.35, nr: 0 };
        }
      } else if (kind === 'golden') {
        V.te = 0.24; V.vi = 0.22; V.hi = -0.25; V.sh = 0.24;
        ls.pro_warmth = 42; ls.halation = 32; ls.pro_bloom = 22;
        ls.cg_hi_h = 42; ls.cg_hi_s = 34; ls.cg_sh_h = 230; ls.cg_sh_s = 18;
      }
      syncExtFns.forEach((f) => f());
      if (typeof ui === 'function') ui();
      redrawAll(true);
      notify(`Applied Adaptive AI Preset: ${kind}.`);
    }

    maskProEl.querySelectorAll('[data-ap]').forEach((b) => {
      b.onclick = () => applyAdaptivePreset(b.dataset.ap);
    });
  }

  // ========== 8. Distraction Removal 2026: Visualize Spots, Gen Remove, Reflection Removal ==========
  let SPOTS_ON = false;
  let SPOTS_TH = 35;
  let spotsOv = null;
  if (viewBox) {
    spotsOv = document.createElement('canvas');
    spotsOv.id = 'lrc26-spots-ov';
    spotsOv.hidden = true;
    viewBox.appendChild(spotsOv);
  }

  function renderVisualizeSpots() {
    if (!spotsOv || !canvasEl || !loaded || !SPOTS_ON || (typeof mod !== 'undefined' && mod !== 'dev')) {
      if (spotsOv) spotsOv.hidden = true;
      return;
    }
    const b = canvasEl.getBoundingClientRect();
    const a = viewBox.getBoundingClientRect();
    const w = Math.min(360, Math.max(64, canvasEl.width));
    const h = Math.max(48, Math.round((w * canvasEl.height) / Math.max(1, canvasEl.width)));
    spotsOv.width = w;
    spotsOv.height = h;
    spotsOv.style.left = `${b.left - a.left + viewBox.scrollLeft}px`;
    spotsOv.style.top = `${b.top - a.top + viewBox.scrollTop}px`;
    spotsOv.style.width = `${b.width}px`;
    spotsOv.style.height = `${b.height}px`;
    spotsOv.hidden = false;

    const ctx = spotsOv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvasEl, 0, 0, w, h);
    const im = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(im.data);
    const dst = im.data;
    const gain = 1.6 + (SPOTS_TH / 100) * 5.2;
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      lum[i] = src[p] * 0.299 + src[p + 1] * 0.587 + src[p + 2] * 0.114;
    }
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const lap = Math.abs(4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]);
        const v = Math.max(0, Math.min(255, Math.round(lap * gain)));
        const p = i * 4;
        dst[p] = v;
        dst[p + 1] = v;
        dst[p + 2] = v;
        dst[p + 3] = 240;
      }
    }
    ctx.putImageData(im, 0, 0);
  }

  if (typeof window.draw === 'function') {
    const _drawPrev2 = window.draw;
    window.draw = function () {
      const r = _drawPrev2.apply(this, arguments);
      renderVisualizeSpots();
      return r;
    };
  }

  if (typeof hlS !== 'undefined' && hlS) {
    const healExtra = document.createElement('div');
    healExtra.style.marginTop = '8px';
    healExtra.innerHTML = `
      <label class="inline"><input type="checkbox" id="lrc26-spots-chk"> Visualize Sensor Spots / Dust</label>
      <div class="row"><span class="nm">Spot Sensitivity</span><output class="lrc26-num" id="lrc26-spots-tho">35</output><input type="range" id="lrc26-spots-th" min="5" max="100" value="35" aria-label="Spot Sensitivity"></div>
      <div class="lrc26-grid-2">
        <button type="button" id="lrc26-gen-remove" class="lrc26-btn-sm" title="Remove masked object via Exemplar Patch Synthesis">AI Gen Remove</button>
        <button type="button" id="lrc26-refl-remove" class="lrc26-btn-sm" title="Reduce window glare and specular reflections">Remove Glare</button>
      </div>
    `;
    hlS.appendChild(healExtra);

    byId('lrc26-spots-chk').onchange = (e) => { SPOTS_ON = e.target.checked; renderVisualizeSpots(); };
    const spTh = byId('lrc26-spots-th');
    spTh.oninput = () => {
      SPOTS_TH = Number(spTh.value);
      byId('lrc26-spots-tho').textContent = spTh.value;
      spTh.style.setProperty('--p', `${((SPOTS_TH - 5) / 95) * 100}%`);
      renderVisualizeSpots();
    };

    byId('lrc26-gen-remove').onclick = async () => {
      if (!loaded || !curId) { notify('Open a photo first.'); return; }
      const m = masks[sel];
      if (!m || m.t !== 'br') {
        notify('Paint over the distraction with a Brush mask (+ Brush) or select an AI mask first.');
        return;
      }
      const maskDataUrl = bc(m).toDataURL('image/png');
      notify('Running AI Exemplar Generative Remove...');
      try {
        const res = await fetch('/api/gen/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            photoId: curId,
            action: 'remove_object',
            backend: 'builtin_inpaint',
            maskDataUrl,
            prompt: 'local spot heal',
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Spot heal failed');
        const jid = j.jobId || j.id;
        for (let step = 0; step < 60; step++) {
          await new Promise((r) => setTimeout(r, 350));
          const q = await (await fetch('/api/gen/jobs/' + jid)).json();
          if (q.status === 'done' && q.resultPhotoId) {
            if (typeof refresh === 'function') await refresh();
            if (typeof openPhoto === 'function') await openPhoto(q.resultPhotoId);
            notify('Created clean non-destructive Spot Heal copy.');
            return;
          }
          if (q.status === 'failed' || q.status === 'stopped') throw new Error(q.error || 'Stopped');
        }
      } catch (err) {
        notify('Spot heal failed: ' + err.message);
      }
    };

    byId('lrc26-refl-remove').onclick = async () => {
      if (!loaded || !curId) { notify('Open a photo first.'); return; }
      const engApi = window.sgAiEngine;
      if (engApi) {
        const chk = engApi.ensureReady('cpl_deglare', {
          toolName: 'Reflection Removal',
          allowBuiltinFallback: true,
          onUseBuiltin: () => byId('lrc26-refl-remove').click(),
          onRetry: () => byId('lrc26-refl-remove').click(),
        });
        if (!chk.ok) return;
      }
      const btn = byId('lrc26-refl-remove');
      btn.disabled = true;
      notify('Removing glass glare & specular reflections...');
      try {
        const engPayload = engApi ? engApi.getRequestPayload('cpl_deglare') : { engine: 'builtin' };
        const res = await fetch('/api/ai/reflection-remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ photoId: curId, strength: 0.72 }, engPayload)),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Reflection removal failed');
        if (typeof refresh === 'function') await refresh();
        if (j.id && typeof openPhoto === 'function') await openPhoto(j.id);
        notify(`Saved reflection-cleaned copy "${j.filename}" (${j.source}).`);
      } catch (err) {
        notify('Reflection removal error: ' + err.message);
      } finally {
        btn.disabled = false;
      }
    };
  }

  // ========== 9. AI Art Director Critique & Actionable Recipe ==========
  const dirSec = byId('pro-sec-director');
  if (dirSec) {
    const adBox = document.createElement('div');
    adBox.innerHTML = `
      <div id="lrc26-art-eng-bar" style="margin-top:6px"></div>
      <div style="margin-top:8px">
        <button type="button" id="lrc26-art-run" style="width:100%" class="lrc26-btn-sm">AI Art Director Critique</button>
      </div>
      <div id="lrc26-art-out" class="lrc26-art-card" hidden></div>
    `;
    dirSec.appendChild(adBox);
    if (window.sgAiEngine && typeof window.sgAiEngine.mount === 'function') {
      window.sgAiEngine.mount('lrc26-art-eng-bar', 'art_director', { compact: true });
    }

    byId('lrc26-art-run').onclick = async () => {
      if (!loaded || !curId) { notify('Open a photo in Develop first.'); return; }
      const engApi = window.sgAiEngine;
      if (engApi) {
        const chk = engApi.ensureReady('art_director', {
          toolName: 'AI Art Director',
          allowBuiltinFallback: true,
          onUseBuiltin: () => byId('lrc26-art-run').click(),
          onRetry: () => byId('lrc26-art-run').click(),
        });
        if (!chk.ok) return;
      }
      const btn = byId('lrc26-art-run');
      const outEl = byId('lrc26-art-out');
      btn.disabled = true;
      btn.textContent = 'Analyzing frame...';
      try {
        let previewDataUrl = '';
        if (canvasEl && canvasEl.width > 10) {
          const tc = document.createElement('canvas');
          const sc = Math.min(1, 420 / Math.max(canvasEl.width, canvasEl.height));
          tc.width = Math.max(64, Math.round(canvasEl.width * sc));
          tc.height = Math.max(64, Math.round(canvasEl.height * sc));
          tc.getContext('2d').drawImage(canvasEl, 0, 0, tc.width, tc.height);
          previewDataUrl = tc.toDataURL('image/jpeg', 0.82);
        }
        const engPayload = engApi ? engApi.getRequestPayload('art_director') : { engine: 'builtin' };
        const res = await fetch('/api/ai/art-director', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ photoId: curId, previewDataUrl }, engPayload)),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Analysis failed');
        const sc = j.scores || {};
        const srcBadge = j.source === 'openai-director' ? 'ChatGPT Director' : j.source === 'local-llm' ? 'Local Vision LLM' : j.source === 'gemini-4-hydrogen' ? 'Gemini Director' : 'Built-in Telemetry';
        outEl.hidden = false;
        outEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
            <strong>${esc(j.mood || j.styleName || 'Editorial Analysis')}</strong>
            <span class="muted" style="font-size:10.5px">${esc(srcBadge)}</span>
          </div>
          <p style="margin:6px 0;line-height:1.45">${esc(j.critique || '')}</p>
          <div class="lrc26-art-scores" id="lrc26-art-scores">
            <div class="lrc26-sc-cell"><div class="lrc26-sc-val">${sc.exposure ?? '-'}</div><span>Exp</span></div>
            <div class="lrc26-sc-cell"><div class="lrc26-sc-val">${sc.color ?? '-'}</div><span>Color</span></div>
            <div class="lrc26-sc-cell"><div class="lrc26-sc-val">${sc.composition ?? '-'}</div><span>Comp</span></div>
            <div class="lrc26-sc-cell"><div class="lrc26-sc-val">${sc.detail ?? '-'}</div><span>Detail</span></div>
          </div>
          <button type="button" id="lrc26-art-apply" class="lrc26-btn-sm" style="width:100%">Apply Director Recipe</button>
        `;
        byId('lrc26-art-apply').onclick = () => {
          const rec = j.recipe || {};
          for (const [k, val] of Object.entries(rec)) {
            if (typeof val === 'number' && k in V) V[k] = val;
          }
          if (rec.lrc && typeof rec.lrc === 'object') {
            Object.assign(lrcObj(), rec.lrc);
          }
          syncExtFns.forEach((f) => f());
          redrawAll(true);
          notify('Applied AI Art Director develop recipe.');
        };
      } catch (err) {
        outEl.hidden = false;
        outEl.textContent = 'Director error: ' + err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = 'AI Art Director Critique';
      }
    };
  }

  // ========== 10. Library DAM 2026: 4-Column Metadata Filter Matrix (\), Batch Rename (F2), AI Aesthetic Ranker ==========
  const thEl = byId('th');
  const META_FILTER = { date: '', camera: '', lens: '', status: '' };
  let metaBarEl = null;

  if (thEl && thEl.parentNode) {
    metaBarEl = document.createElement('div');
    metaBarEl.id = 'lrc26-meta-bar';
    metaBarEl.hidden = true;
    metaBarEl.innerHTML = `
      <div class="lrc26-mbar-head">
        <strong>Metadata Filter Matrix</strong>
        <span class="muted">Date · Camera · Lens · Flag/Rating</span>
        <span class="grow"></span>
        <button type="button" id="lrc26-mbar-clear" class="lrc26-btn-sm">Reset Filters</button>
        <button type="button" id="lrc26-mbar-close" class="lrc26-btn-sm">Close (\\)</button>
      </div>
      <div class="lrc26-mbar-cols" id="lrc26-mbar-cols"></div>
    `;
    thEl.parentNode.insertBefore(metaBarEl, thEl);
    byId('lrc26-mbar-clear').onclick = () => {
      META_FILTER.date = META_FILTER.camera = META_FILTER.lens = META_FILTER.status = '';
      renderMetaMatrix();
      applyMetaMatrixFilter();
    };
    byId('lrc26-mbar-close').onclick = () => { metaBarEl.hidden = true; };
  }

  let _metaColsBound = false;
  function renderMetaMatrix() {
    const colsEl = byId('lrc26-mbar-cols');
    if (!colsEl || !Array.isArray(PH)) return;
    if (!_metaColsBound) {
      _metaColsBound = true;
      colsEl.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('.lrc26-mcol-item') : null;
        if (!b) return;
        META_FILTER[b.dataset.mk] = b.dataset.mv;
        renderMetaMatrix();
        applyMetaMatrixFilter();
      });
    }
    const countMap = (fn) => {
      const m = new Map();
      for (const p of PH) {
        const k = fn(p) || 'Unknown';
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const dates = countMap((p) => (p.taken ? String(p.taken).slice(0, 7) : 'Undated'));
    const cams = countMap((p) => p.camera || 'No Camera EXIF');
    const lenses = countMap((p) => p.lens || 'No Lens EXIF');
    const stats = countMap((p) => (p.flag === 'picked' ? 'Picked' : p.flag === 'rejected' ? 'Rejected' : (p.rating >= 4 ? `${p.rating}★ Top` : 'Unflagged')));

    const mkCol = (title, key, entries) => `
      <div class="lrc26-mcol">
        <div class="lrc26-mcol-hd">${title}</div>
        <div class="lrc26-mcol-list">
          <button type="button" class="lrc26-mcol-item ${META_FILTER[key] === '' ? 'on' : ''}" data-mk="${key}" data-mv=""><span>All (${PH.length})</span><span class="lrc26-mcol-cnt">${entries.length}</span></button>
          ${entries.map(([k, n]) => `<button type="button" class="lrc26-mcol-item ${META_FILTER[key] === k ? 'on' : ''}" data-mk="${key}" data-mv="${esc(k)}"><span>${esc(k)}</span><span class="lrc26-mcol-cnt">${n}</span></button>`).join('')}
        </div>
      </div>
    `;
    colsEl.innerHTML =
      mkCol('Date (YYYY-MM)', 'date', dates) +
      mkCol('Camera Body', 'camera', cams) +
      mkCol('Lens Optic', 'lens', lenses) +
      mkCol('Cull Status', 'status', stats);
  }

  function applyMetaMatrixFilter() {
    const hasFilter = META_FILTER.date || META_FILTER.camera || META_FILTER.lens || META_FILTER.status;
    if (!hasFilter) return;
    const imgs = document.querySelectorAll('#th .cell img[data-id]');
    if (!imgs.length) return;
    const phMap = new Map((Array.isArray(PH) ? PH : []).map((x) => [Number(x.id), x]));
    for (const img of imgs) {
      const cell = img.parentElement;
      if (cell.style.display === 'none') continue;
      const p = phMap.get(Number(img.dataset.id));
      if (!p) continue;
      let hide = false;
      if (META_FILTER.date && (p.taken ? String(p.taken).slice(0, 7) : 'Undated') !== META_FILTER.date) hide = true;
      if (META_FILTER.camera && (p.camera || 'No Camera EXIF') !== META_FILTER.camera) hide = true;
      if (META_FILTER.lens && (p.lens || 'No Lens EXIF') !== META_FILTER.lens) hide = true;
      const stTxt = p.flag === 'picked' ? 'Picked' : p.flag === 'rejected' ? 'Rejected' : (p.rating >= 4 ? `${p.rating}★ Top` : 'Unflagged');
      if (META_FILTER.status && stTxt !== META_FILTER.status) hide = true;
      if (hide) cell.style.display = 'none';
    }
  }

  if (typeof window.renderTh === 'function') {
    const _rth2 = window.renderTh;
    window.renderTh = function () {
      const r = _rth2.apply(this, arguments);
      if (metaBarEl && !metaBarEl.hidden) renderMetaMatrix();
      applyMetaMatrixFilter();
      return r;
    };
  }

  // Batch Rename + AI Aesthetic Ranker Modals
  const dlgWrap = document.createElement('div');
  dlgWrap.innerHTML = `
    <dialog id="lrc26-rename-dlg" class="lrc26-dlg" aria-labelledby="lrc26-rn-t">
      <div style="display:flex;align-items:center;gap:8px">
        <h3 id="lrc26-rn-t" style="margin:0">Batch Rename Photos (F2)</h3>
        <span class="grow"></span>
        <button type="button" id="lrc26-rn-close">Close</button>
      </div>
      <label>Filename Template
        <input type="text" class="in" id="lrc26-rn-tpl" value="{date}_{seq:001}_{name}">
      </label>
      <p class="muted" style="font-size:11.5px;margin:6px 0">Tokens: <code>{seq:001}</code> · <code>{name}</code> · <code>{date}</code> · <code>{camera}</code> · <code>{rating}</code></p>
      <div style="max-height:240px;overflow:auto;border:1px solid var(--border);border-radius:6px">
        <table class="lrc26-table"><thead><tr><th>Current</th><th>New Filename</th></tr></thead><tbody id="lrc26-rn-prev"></tbody></table>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">
        <button type="button" id="lrc26-rn-go">Rename Selected</button>
      </div>
    </dialog>

    <dialog id="lrc26-rank-dlg" class="lrc26-dlg" aria-labelledby="lrc26-rk-t">
      <div style="display:flex;align-items:center;gap:8px">
        <h3 id="lrc26-rk-t" style="margin:0">AI Aesthetic &amp; Focus Ranker</h3>
        <span class="grow"></span>
        <button type="button" id="lrc26-rk-pick">Auto-Pick ≥ 75</button>
        <button type="button" id="lrc26-rk-close">Close</button>
      </div>
      <p class="muted" id="lrc26-rk-sub" style="font-size:11.5px;margin:6px 0">Scores exposure balance, dynamic range headroom, focus sharpness, and ISO cleanliness.</p>
      <div style="max-height:320px;overflow:auto;border:1px solid var(--border);border-radius:6px">
        <table class="lrc26-table" id="lrc26-rank-table"><thead><tr><th>Photo</th><th>Grade</th><th>Score</th><th>Notes</th></tr></thead><tbody id="lrc26-rk-body"></tbody></table>
      </div>
    </dialog>
  `;
  document.body.appendChild(dlgWrap);

  const rnDlg = byId('lrc26-rename-dlg');
  const rkDlg = byId('lrc26-rank-dlg');
  let RANK_CACHE = [];

  function buildRenameItems() {
    const ids = typeof batchIds === 'function' && batchIds().length ? batchIds() : (selId ? [selId] : PH.slice(0, 20).map((p) => p.id));
    const tpl = byId('lrc26-rn-tpl').value || '{name}';
    return ids.map((id, i) => {
      const p = PH.find((x) => x.id === id);
      if (!p) return null;
      const stem = (p.filename || `photo-${id}`).replace(/\.[^.]+$/, '');
      const ext = (p.filename || '').includes('.') ? p.filename.split('.').pop() : 'jpg';
      const dateStr = p.taken ? String(p.taken).slice(0, 10).replace(/-/g, '') : 'undated';
      const camStr = (p.camera || 'camera').replace(/\s+/g, '-');
      let out = tpl
        .replace(/\{seq:(0+)\}/g, (_, z) => String(i + 1).padStart(z.length, '0'))
        .replace(/\{seq\}/g, String(i + 1))
        .replace(/\{name\}/g, stem)
        .replace(/\{date\}/g, dateStr)
        .replace(/\{camera\}/g, camStr)
        .replace(/\{rating\}/g, `${p.rating || 0}star`);
      return { id, oldName: p.filename, filename: `${out}.${ext}` };
    }).filter(Boolean);
  }

  function openBatchRename() {
    const renderPrev = () => {
      const items = buildRenameItems();
      byId('lrc26-rn-prev').innerHTML = items.length
        ? items.slice(0, 40).map((it) => `<tr><td>${esc(it.oldName)}</td><td><strong>${esc(it.filename)}</strong></td></tr>`).join('')
        : '<tr><td colspan="2">Select photos in Library first.</td></tr>';
    };
    byId('lrc26-rn-tpl').oninput = renderPrev;
    renderPrev();
    rnDlg.showModal();
  }

  byId('lrc26-rn-close').onclick = () => rnDlg.close();
  byId('lrc26-rn-go').onclick = async () => {
    const items = buildRenameItems();
    if (!items.length) return;
    const res = await fetch('/api/photos/batch-rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const j = await res.json();
    if (res.ok) {
      rnDlg.close();
      if (typeof refresh === 'function') await refresh();
      notify(`Batch renamed ${j.updated || 0} photo(s).`);
    }
  };

  async function openAestheticRanker() {
    rkDlg.showModal();
    byId('lrc26-rk-body').innerHTML = '<tr><td colspan="4">Scoring catalog aesthetics & focus...</td></tr>';
    const ids = typeof batchIds === 'function' && batchIds().length > 1 ? batchIds() : [];
    const res = await fetch('/api/photos/aesthetic-rank', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    const j = await res.json();
    RANK_CACHE = j.rankings || [];
    byId('lrc26-rk-body').innerHTML = RANK_CACHE.length
      ? RANK_CACHE.map((r) => `<tr><td>${esc(r.filename)}</td><td>${esc(r.grade)}</td><td>${r.score}</td><td class="muted">${esc(r.notes)}</td></tr>`).join('')
      : '<tr><td colspan="4">No photos to rank.</td></tr>';
  }

  byId('lrc26-rk-close').onclick = () => rkDlg.close();
  byId('lrc26-rk-pick').onclick = async () => {
    const tops = RANK_CACHE.filter((r) => r.score >= 75);
    for (const t of tops) {
      if (typeof patch === 'function') await patch(t.id, { flag: 'picked' });
    }
    rkDlg.close();
    notify(`Auto-picked ${tops.length} high-scoring photo(s).`);
  };

  // Inject Library Bar Triggers into #lrc-lib-dam
  const damBox = byId('lrc-lib-dam');
  if (damBox) {
    const damRow = document.createElement('div');
    damRow.className = 'lrc-btn-row';
    damRow.style.marginTop = '8px';
    damRow.innerHTML = `
      <button type="button" id="lrc26-btn-mbar" class="lrc26-btn-sm">Filter Matrix (\\)</button>
      <button type="button" id="lrc26-btn-rename" class="lrc26-btn-sm">Batch Rename (F2)</button>
      <button type="button" id="lrc26-btn-rank" class="lrc26-btn-sm">AI Aesthetic Rank</button>
    `;
    const firstDet = damBox.querySelector('details');
    if (firstDet) firstDet.appendChild(damRow);
    else damBox.appendChild(damRow);

    byId('lrc26-btn-mbar').onclick = () => {
      if (!metaBarEl) return;
      metaBarEl.hidden = !metaBarEl.hidden;
      if (!metaBarEl.hidden) { renderMetaMatrix(); applyMetaMatrixFilter(); }
      else if (typeof renderTh === 'function') renderTh(true);
    };
    byId('lrc26-btn-rename').onclick = openBatchRename;
    byId('lrc26-btn-rank').onclick = openAestheticRanker;
  }

  // ========== 11. Export Pro Presets inside #xd .xpanel ==========
  const xdPanel = document.querySelector('#xd .xpanel');
  if (xdPanel) {
    const expRow = document.createElement('div');
    expRow.innerHTML = `
      <b class="hd">Pro Delivery Presets</b>
      <div class="lrc26-grid-2">
        <button type="button" class="lrc26-btn-sm" data-ep="archival">16-bit Archival TIFF</button>
        <button type="button" class="lrc26-btn-sm" data-ep="p3hdr">Display P3 HDR JPEG</button>
        <button type="button" class="lrc26-btn-sm" data-ep="web">Web Gallery 2048 sRGB</button>
        <button type="button" class="lrc26-btn-sm" data-ep="print">Adobe RGB Print 16-bit</button>
      </div>
    `;
    const firstEl = xdPanel.firstElementChild;
    if (firstEl) xdPanel.insertBefore(expRow, firstEl);
    else xdPanel.appendChild(expRow);

    expRow.querySelectorAll('[data-ep]').forEach((b) => {
      b.onclick = () => {
        const fmt = byId('lrc-exp-fmt');
        const cs = byId('lrc-exp-cs');
        const xr = byId('xr');
        const xq = byId('xq');
        const k = b.dataset.ep;
        if (k === 'archival') {
          if (fmt) { fmt.value = 'tiff16'; fmt.dispatchEvent(new Event('change')); }
          if (cs) { cs.value = 'prophoto'; cs.dispatchEvent(new Event('change')); }
          if (xr) { xr.value = 0; xr.dispatchEvent(new Event('input')); }
        } else if (k === 'p3hdr') {
          if (fmt) { fmt.value = 'jpg'; fmt.dispatchEvent(new Event('change')); }
          if (cs) { cs.value = 'p3'; cs.dispatchEvent(new Event('change')); }
          if (xq) { xq.value = 98; xq.dispatchEvent(new Event('input')); }
        } else if (k === 'web') {
          if (fmt) { fmt.value = 'jpg'; fmt.dispatchEvent(new Event('change')); }
          if (cs) { cs.value = 'srgb'; cs.dispatchEvent(new Event('change')); }
          if (xr) { xr.value = 2048; xr.dispatchEvent(new Event('input')); }
        } else if (k === 'print') {
          if (fmt) { fmt.value = 'png16'; fmt.dispatchEvent(new Event('change')); }
          if (cs) { cs.value = 'adobergb'; cs.dispatchEvent(new Event('change')); }
          if (xr) { xr.value = 0; xr.dispatchEvent(new Event('input')); }
        }
        notify(`Loaded export delivery preset: ${b.textContent}.`);
      };
    });
  }

  // ========== Command Palette Engine & Hotkeys ==========
  const cmdHost = document.createElement('div');
  cmdHost.id = 'lrc26-cmd-ov';
  cmdHost.hidden = true;
  cmdHost.innerHTML = `
    <div class="lrc26-cmd-card" role="dialog" aria-label="Command Palette">
      <div class="lrc26-cmd-head">
        <input type="search" id="lrc26-cmd-inp" placeholder="Search tools, AI masks, presets, Library actions..." autocomplete="off">
        <button type="button" id="lrc26-cmd-x" class="lrc26-btn-sm">Esc</button>
      </div>
      <div id="lrc26-cmd-list"></div>
    </div>
  `;
  document.body.appendChild(cmdHost);

  const COMMANDS = [
    { name: 'Open Gemini Studio (Chat · Image · Video)', cat: 'AI Studio', run: () => byId('gs-open-btn')?.click() },
    { name: 'AI Auto Enhance', cat: 'Develop AI', run: () => byId('aen')?.click() },
    { name: 'AI Art Director Critique', cat: 'Develop AI', run: () => { byId('pro-sec-director')?.classList.add('lrc-pinned-open'); if (byId('pro-sec-director')) byId('pro-sec-director').open = true; byId('lrc26-art-run')?.click(); } },
    { name: 'AI Subject Mask', cat: 'Masking 2.0', run: () => byId('mj')?.click() },
    { name: 'AI Sky Mask', cat: 'Masking 2.0', run: () => byId('msk')?.click() },
    { name: 'AI People Skin Mask', cat: 'Masking 2.0', run: () => createAiSemanticMask('skin', 'Skin') },
    { name: 'AI SAM Click-to-Mask', cat: 'Masking 2.0', run: () => byId('msam')?.click() },
    { name: 'Remove Glass Reflections & Glare', cat: 'Removal 2026', run: () => byId('lrc26-refl-remove')?.click() },
    { name: 'Toggle Visualize Sensor Spots', cat: 'Removal 2026', run: () => { const c = byId('lrc26-spots-chk'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change')); } } },
    { name: 'HDR Edit Mode Toggle', cat: 'HDR / Color', run: () => { const c = byId('lrc26-hdr-on'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change')); } } },
    { name: 'Side-by-Side Reference View (Shift+Y)', cat: 'Develop', run: () => toggleReferenceView() },
    { name: 'Lights Out Studio Mode (Shift+L)', cat: 'View', run: () => toggleLightsOut() },
    { name: 'Focus Lens Blur on Subject', cat: 'Lens Blur 2.0', run: () => byId('lrc26-focus-subj')?.click() },
    { name: 'Metadata Filter Matrix (\\)', cat: 'Library DAM', run: () => { if (typeof setMod === 'function') setMod('lib'); byId('lrc26-btn-mbar')?.click(); } },
    { name: 'Batch Rename Photos (F2)', cat: 'Library DAM', run: () => openBatchRename() },
    { name: 'AI Aesthetic & Focus Ranker', cat: 'Library AI', run: () => openAestheticRanker() },
    { name: 'AI Smart Cull (Pick Heroes / Reject Flaws)', cat: 'Library AI', run: () => { if (typeof setMod === 'function') setMod('lib'); const bm = byId('baimode'); if (bm) { bm.value = 'cull'; bm.dispatchEvent(new Event('change')); } byId('baid')?.setAttribute('open', ''); byId('baigo')?.click(); } },
    { name: 'Quantum 3D Studio Relighting & AI Auto-Relight', cat: 'Quantum Studio', run: () => { if (typeof setMod === 'function') setMod('dev'); const qs = byId('qst-sec'); if (qs) { qs.classList.add('lrc-pinned-open'); qs.open = true; } byId('qst-rl-auto')?.click(); } },
    { name: 'Extract Edit DNA from Current Frame', cat: 'Quantum Studio', run: () => { if (typeof setMod === 'function') setMod('dev'); const qs = byId('qst-sec'); if (qs) { qs.classList.add('lrc-pinned-open'); qs.open = true; } byId('qst-dna-cur')?.click(); } },
    { name: 'Export 4-Aspect Social Pack (4:5, 9:16, 16:9, 1:1)', cat: 'Quantum Studio', run: () => byId('qst-safe-pack')?.click() },
    { name: 'Burst 100% Synchronized Loupe', cat: 'Library AI', run: () => { if (typeof setMod === 'function') setMod('lib'); window.QST_OPEN_BURST && window.QST_OPEN_BURST(); } },
    { name: 'Shoot Continuity Auto-Equalizer', cat: 'Library AI', run: () => { if (typeof setMod === 'function') setMod('lib'); window.QST_CONTINUITY && window.QST_CONTINUITY(); } },
    { name: 'Ansel 11-Zone X-Ray Toggle', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('dev'); const c = byId('qst-zone-chk'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change')); } } },
    { name: 'Skin Bloodline I-Line Radar', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('dev'); const qs = byId('qst-sec'); if (qs) { qs.classList.add('lrc-pinned-open'); qs.open = true; } byId('qst-skin-scan')?.click(); } },
    { name: 'Smart Print & 3D Gallery Wall Studio', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('dev'); window.QST_OPEN_PRINT_STUDIO && window.QST_OPEN_PRINT_STUDIO(); } },
    { name: 'AI Shoot Storyboard & Client Email', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('lib'); window.QST_OPEN_STORYBOARD && window.QST_OPEN_STORYBOARD(); } },
    { name: 'Download Archival Contact Sheet', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('lib'); window.QST_CONTACT_SHEET && window.QST_CONTACT_SHEET(); } },
    { name: 'Record / Stop Quantum Edit Macro', cat: 'Quantum II', run: () => { if (typeof setMod === 'function') setMod('dev'); byId('qst-mac-rec')?.click(); } },
    { name: 'Toggle Develop Solo Mode', cat: 'Develop', run: () => { if (typeof setMod === 'function') setMod('dev'); window.LRC3_TOGGLE_SOLO && window.LRC3_TOGGLE_SOLO(); } },
    { name: 'B&W 8-Channel Monochrome Mix', cat: 'Develop', run: () => { if (typeof setMod === 'function') setMod('dev'); const p = byId('lrc3-sec-parity'); if (p) p.open = true; const b = byId('lrc3-bw-on'); if (b) { b.checked = !b.checked; b.dispatchEvent(new Event('change')); } } },
    { name: '1-Click Auto Upright Perspective', cat: 'Optics', run: () => { if (typeof setMod === 'function') setMod('dev'); window.LRC3_AUTO_UPRIGHT && window.LRC3_AUTO_UPRIGHT('full'); } },
    { name: 'AI Golden-Ratio Auto-Compose Crop', cat: 'Quantum III', run: () => { if (typeof setMod === 'function') setMod('dev'); window.LRC3_AUTO_GOLDEN_CROP && window.LRC3_AUTO_GOLDEN_CROP(); } },
    { name: 'Dual-Gel Chromatic Studio Rim Mixer', cat: 'Quantum III', run: () => { if (typeof setMod === 'function') setMod('dev'); const qs = byId('qst-sec'); if (qs) { qs.classList.add('lrc-pinned-open'); qs.open = true; } const g = byId('qst3-gel-on'); if (g) { g.checked = !g.checked; g.dispatchEvent(new Event('change')); } } },
    { name: 'Library Painter (Spray Can) Toggle', cat: 'Library DAM', run: () => { if (typeof setMod === 'function') setMod('lib'); byId('lrc3-paint-btn')?.click(); } },
    { name: 'Add to Target Collection (B)', cat: 'Library DAM', run: () => { window.LRC3_TARGET_ADD && window.LRC3_TARGET_ADD(); } },
    { name: 'Photorium vs. Lightroom Classic 2026 Comparison Sheet', cat: 'Compare', run: () => { window.QST_OPEN_COMPARE_SHEET && window.QST_OPEN_COMPARE_SHEET(); } },
    { name: 'Open Cloud Drive Sync', cat: 'Cloud Sync', run: () => byId('csync-open-btn')?.click() },
    { name: 'Export LrC 2026 .XMP Sidecar', cat: 'LrC Bridge', run: () => window.sgOpenLrc2026 && window.sgOpenLrc2026('xmp') },
  ];

  let cmdIdx = 0;
  let cmdFiltered = [];
  const cmdListEl = byId('lrc26-cmd-list');
  function closeCmdPalette() {
    if (!cmdHost.hidden) cmdHost.hidden = true;
    document.body.classList.remove('lrc26-cmd-open');
  }
  if (window.__sgPopovers) window.__sgPopovers.register('cmd', closeCmdPalette);

  if (cmdListEl) {
    cmdListEl.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-ci]') : null;
      if (!b) return;
      const chosen = cmdFiltered[Number(b.dataset.ci)];
      closeCmdPalette();
      if (chosen && typeof chosen.run === 'function') chosen.run();
    });
  }

  function renderCommands() {
    const q = (byId('lrc26-cmd-inp').value || '').trim().toLowerCase();
    cmdFiltered = COMMANDS.filter((c) => !q || c.name.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q));
    if (cmdIdx >= cmdFiltered.length) cmdIdx = 0;
    cmdListEl.innerHTML = cmdFiltered.length
      ? cmdFiltered.map((c, i) => `<button type="button" class="lrc26-cmd-item ${i === cmdIdx ? 'on' : ''}" data-ci="${i}"><span class="lrc26-cmd-item-main"><strong>${esc(c.name)}</strong></span><span class="lrc26-cmd-cat">${esc(c.cat)}</span></button>`).join('')
      : '<div class="lrc26-cmd-item"><span class="lrc26-cmd-item-main"><small>No matching command</small></span></div>';
  }

  function openCmdPalette() {
    if (window.__sgPopovers) window.__sgPopovers.closeAll('cmd');
    cmdHost.hidden = false;
    document.body.classList.add('lrc26-cmd-open');
    const inp = byId('lrc26-cmd-inp');
    inp.value = '';
    cmdIdx = 0;
    renderCommands();
    inp.focus();
  }

  if (byId('lrc26-cmd-btn')) byId('lrc26-cmd-btn').onclick = () => (cmdHost.hidden ? openCmdPalette() : closeCmdPalette());
  byId('lrc26-cmd-x').onclick = closeCmdPalette;
  cmdHost.onclick = (e) => { if (e.target === cmdHost) closeCmdPalette(); };
  document.addEventListener('pointerdown', (e) => {
    if (cmdHost.hidden) return;
    if (e.target && e.target.closest && (e.target.closest('.lrc26-cmd-card') || e.target.closest('#lrc26-cmd-btn'))) return;
    closeCmdPalette();
  }, true);
  byId('lrc26-cmd-inp').oninput = () => { cmdIdx = 0; renderCommands(); };
  byId('lrc26-cmd-inp').onkeydown = (e) => {
    const items = [...cmdHost.querySelectorAll('[data-ci]')];
    if (e.key === 'Escape') { e.preventDefault(); closeCmdPalette(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdIdx = (cmdIdx + 1) % Math.max(1, items.length); renderCommands(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cmdIdx = (cmdIdx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); renderCommands(); }
    else if (e.key === 'Enter' && items[cmdIdx]) { e.preventDefault(); items[cmdIdx].click(); }
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !cmdHost.hidden) {
      closeCmdPalette();
      return;
    }
    const t = e.target;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      if (cmdHost.hidden) openCmdPalette();
      else closeCmdPalette();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox')) return;
    if (e.key === 'F2' && typeof mod !== 'undefined' && mod === 'lib') {
      e.preventDefault();
      openBatchRename();
    } else if (e.key === '\\' && typeof mod !== 'undefined' && mod === 'lib') {
      e.preventDefault();
      byId('lrc26-btn-mbar')?.click();
    } else if (e.shiftKey && e.key.toLowerCase() === 'y' && typeof mod !== 'undefined' && mod === 'dev') {
      e.preventDefault();
      toggleReferenceView();
    } else if (e.shiftKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      toggleLightsOut();
    }
  }, true);

  if (typeof SK_DATA !== 'undefined' && Array.isArray(SK_DATA)) {
    SK_DATA.push(
      { c: 'Everywhere', k: 'Ctrl+P', d: 'Open Command Palette' },
      { c: 'Everywhere', k: 'Shift+L', d: 'Toggle Lights Out darkroom focus' },
      { c: 'Develop', k: 'Shift+Y', d: 'Toggle Side-by-Side Reference View' },
      { c: 'Library', k: '\\', d: 'Toggle 4-Column Metadata Filter Matrix' },
      { c: 'Library', k: 'F2', d: 'Batch Rename selected photos' },
      { c: 'Everywhere', k: 'B', d: 'Add active/selected photo(s) to Target Collection' }
    );
  }

  window.LRC_SYNC_EXT = () => {
    for (const fn of syncExtFns) {
      try { fn(); } catch (_) {}
    }
    renderHistoryPanel();
  };

  // Ensure Clean LrC Rack respects our new #lrc26-sec-effects-hdr too (add quick menu trigger inside Develop menu)
  const devMenu = byId('lrc-menu-dev');
  if (devMenu) {
    const coreSec = devMenu.querySelector('.lrc-dd-sec');
    if (coreSec) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lrc-dd-item';
      btn.innerHTML = '<span class="lrc-dd-item-main"><strong>HDR · Transform · Grain &amp; Halation</strong><small>Parametric curve, HDR trim, grain size &amp; halation</small></span><span class="lrc-dd-k">HDR</span>';
      btn.onclick = () => {
        devMenu.hidden = true;
        if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) window.setMod('dev');
        const sec = byId('lrc26-sec-effects-hdr');
        if (sec) {
          sec.classList.add('lrc-pinned-open');
          sec.open = true;
          try { sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
      };
      coreSec.appendChild(btn);
    }
  }
})();
