/* ===== Photorium: Physical Optical Lens Filters & Samsung-Style Object Eraser ===== */
(function () {
  'use strict';

  const LENS_DEFAULTS = {
    cpl_amt: 0,
    cpl_ang: 45,
    gnd_stops: 0,
    gnd_pos: 48,
    gnd_ang: 0,
    gnd_soft: 0,
    nd_stops: 0,
    nd_comp: 1,
    nd_silk: 0,
    star_amt: 0,
    star_pts: 6,
    star_ang: 15,
    opt_glass: 0,
    opt_str: 70,
  };

  const GLASS_FILTERS = [
    [0, 'None (Clear Optical Glass)'],
    [1, 'UV / Haze Skylight Cut'],
    [2, '81A Subtle Warming Amber'],
    [3, '81B Deep Sunset Warming'],
    [4, '80A Cooling Tungsten-to-Daylight'],
    [5, '85B Warm Amber Cinema'],
    [6, 'Didymium Redhancer (Autumn & Canyon)'],
    [7, 'FL-D Fluorescent Magenta Neutralizer'],
    [8, 'Infrared R72 (720nm Wood Effect B&W)'],
    [9, 'Kodak Aerochrome 1443 (IR False Color)'],
    [10, '80B Deep Daylight Cooling'],
    [11, 'Amber Gold Polarized Warmth'],
    [12, 'Green Foliage Contrast (X0)'],
    [13, 'Red 25A Monochrome Contrast'],
    [14, 'Polarized Neutral Haze+'],
  ];

  const LENS_PRESETS = [
    { id: 'reset', label: 'Reset Filters', vals: { ...LENS_DEFAULTS, pro_mist: 0 } },
    { id: 'cpl_sky', label: 'CPL Sky & Glare', vals: { cpl_amt: 82, cpl_ang: 45 } },
    { id: 'gnd_sun', label: 'GND 3-Stop Sky', vals: { gnd_stops: 2.8, gnd_pos: 46, gnd_ang: 0, gnd_soft: 0 } },
    { id: 'gnd_rev', label: 'Reverse GND Horizon', vals: { gnd_stops: 2.6, gnd_pos: 50, gnd_ang: 0, gnd_soft: 3 } },
    { id: 'nd64_silk', label: 'ND64 Water Silk', vals: { nd_stops: 6, nd_comp: 1, nd_silk: 72 } },
    { id: 'star_6', label: 'Starburst 6-Pt', vals: { star_amt: 76, star_pts: 6, star_ang: 15 } },
    { id: 'uv_cut', label: 'UV Haze Cut', vals: { opt_glass: 1, opt_str: 75 } },
    { id: 'w81a', label: '81A Warming', vals: { opt_glass: 2, opt_str: 70 } },
    { id: 'c80a', label: '80A Cooling Blue', vals: { opt_glass: 4, opt_str: 65 } },
    { id: 'didymium', label: 'Didymium Autumn', vals: { opt_glass: 6, opt_str: 72 } },
    { id: 'ir_r72', label: 'IR 720nm (R72)', vals: { opt_glass: 8, opt_str: 100 } },
    { id: 'aerochrome', label: 'Aerochrome IR', vals: { opt_glass: 9, opt_str: 92 } },
  ];

  function ensureLrc() {
    if (typeof V === 'undefined') return null;
    const def = typeof window.LRC_DEF === 'function' ? window.LRC_DEF() : { ...LENS_DEFAULTS };
    if (!V.lrc || typeof V.lrc !== 'object') {
      V.lrc = { ...def };
    } else {
      for (const k in LENS_DEFAULTS) {
        if (V.lrc[k] === undefined) V.lrc[k] = def[k] !== undefined ? def[k] : LENS_DEFAULTS[k];
      }
    }
    return V.lrc;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let gndGuideVisible = false;
  let gndGuideTimer = 0;

  function showGndGuideBrief() {
    gndGuideVisible = true;
    clearTimeout(gndGuideTimer);
    drawEraserOverlay();
    gndGuideTimer = setTimeout(() => {
      gndGuideVisible = false;
      drawEraserOverlay();
    }, 1600);
  }

  /* =====================================================================
   * 1. PHYSICAL OPTICAL LENS FILTERS PANEL
   * ===================================================================== */
  const lensControls = {};
  let lensSec = null;

  function setRangePaint(el) {
    const mn = Number(el.min || 0);
    const mx = Number(el.max || 100);
    const p = ((Number(el.value) - mn) / Math.max(1e-6, mx - mn)) * 100;
    el.style.setProperty('--p', p.toFixed(1) + '%');
  }

  function updateCplGauge() {
    const g = document.getElementById('sg-cpl-eff');
    const lrc = ensureLrc();
    if (!g || !lrc) return;
    const rad = ((Number(lrc.cpl_ang || 45) - 45) * Math.PI) / 180;
    const eff = Math.round(Math.pow(Math.cos(rad), 2) * 100);
    const lossStops = (Number(lrc.cpl_amt || 0) / 100) * 1.4;
    g.textContent = `Pol ${eff}% · -${lossStops.toFixed(1)} EV`;
  }

  function updateNdGauge() {
    const g = document.getElementById('sg-nd-eff');
    const lrc = ensureLrc();
    if (!g || !lrc) return;
    const stp = Number(lrc.nd_stops || 0);
    if (stp <= 0.05) {
      g.textContent = 'Bypass (1x)';
      return;
    }
    const factor = Math.pow(2, stp);
    g.textContent = factor >= 1000 ? `ND${Math.round(factor / 100) * 100} · -${stp.toFixed(1)} EV` : `ND${Math.round(factor)} · -${stp.toFixed(1)} EV`;
  }

  function syncLensUI() {
    if (!lensSec) return;
    const lrc = ensureLrc() || LENS_DEFAULTS;
    for (const [k, obj] of Object.entries(lensControls)) {
      const val = lrc[k] !== undefined ? lrc[k] : LENS_DEFAULTS[k];
      if (obj.type === 'range') {
        obj.el.value = val;
        setRangePaint(obj.el);
        if (obj.out) obj.out.value = obj.fmt(val);
      } else if (obj.type === 'checkbox') {
        obj.el.checked = Number(val) > 0.5;
      } else if (obj.type === 'select') {
        obj.el.value = String(val);
      } else if (obj.type === 'seg') {
        obj.btns.forEach((b) => b.classList.toggle('on', Number(b.dataset.val) === Number(val)));
      }
    }
    updateCplGauge();
    updateNdGauge();
    const activeBadge = document.getElementById('sg-lens-active-badge');
    if (activeBadge) {
      const activeCount =
        (Number(lrc.cpl_amt) > 0 ? 1 : 0) +
        (Number(lrc.gnd_stops) > 0 ? 1 : 0) +
        (Number(lrc.nd_stops) > 0 || Number(lrc.nd_silk) > 0 ? 1 : 0) +
        (Number(lrc.star_amt) > 0 ? 1 : 0) +
        (Number(lrc.opt_glass) > 0 ? 1 : 0) +
        (Number(lrc.pro_mist) > 0 ? 1 : 0);
      activeBadge.textContent = activeCount ? `${activeCount} mounted` : 'Optical Glass';
    }
  }

  function applyLensVals(vals) {
    const lrc = ensureLrc();
    if (!lrc) return;
    Object.assign(lrc, vals);
    syncLensUI();
    if (typeof window.sync === 'function') window.sync();
    if (typeof window.draw === 'function') window.draw();
    if (typeof window.push === 'function') window.push();
  }

  function buildSliderRow(parent, key, label, min, max, step, fmtFn, onLiveExtra) {
    const row = document.createElement('div');
    row.className = 'row';
    const defVal = LENS_DEFAULTS[key] ?? 0;
    const sid = 'sg-lens-' + String(key).replace(/[^a-zA-Z0-9_-]/g, '_');
    row.innerHTML = `<span class=nm>${label}</span><output>${fmtFn(defVal)}</output><input type=range id="${sid}" min=${min} max=${max} step=${step} value=${defVal}>`;
    const inp = row.querySelector('input');
    inp.setAttribute('aria-label', label);
    const out = row.querySelector('output');
    setRangePaint(inp);
    inp.oninput = () => {
      const lrc = ensureLrc();
      if (!lrc) return;
      lrc[key] = Number(inp.value);
      out.value = fmtFn(lrc[key]);
      setRangePaint(inp);
      if (onLiveExtra) onLiveExtra();
      if (typeof window.drawLive === 'function') window.drawLive();
    };
    inp.onchange = () => {
      syncLensUI();
      if (typeof window.push === 'function') window.push();
    };
    inp.ondblclick = () => {
      inp.value = defVal;
      inp.oninput();
      inp.onchange();
    };
    lensControls[key] = { type: 'range', el: inp, out, fmt: fmtFn };
    parent.appendChild(row);
  }

  function initLensFiltersPanel() {
    if (document.getElementById('sg-lens-sec')) return;
    const panel = document.querySelector('#p .devonly');
    if (!panel) return;

    lensSec = document.createElement('details');
    lensSec.id = 'sg-lens-sec';
    lensSec.open = false;
    lensSec.innerHTML = `<summary><span>Optical Lens Filters</span><span class="sg-lens-badge" id="sg-lens-active-badge">Optical Glass</span></summary>`;

    // Preset chips
    const preWrap = document.createElement('div');
    preWrap.className = 'sg-lens-presets';
    LENS_PRESETS.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sg-lens-preset-btn';
      b.textContent = p.label;
      b.onclick = () => {
        if (p.id === 'reset') {
          applyLensVals({ ...LENS_DEFAULTS, pro_mist: 0 });
        } else {
          applyLensVals(p.vals);
        }
        preWrap.querySelectorAll('.sg-lens-preset-btn').forEach((x) => x.classList.toggle('on', x === b && p.id !== 'reset'));
      };
      preWrap.appendChild(b);
    });
    lensSec.appendChild(preWrap);

    // Sub 1: Circular Polarizer (CPL)
    const cplBox = document.createElement('div');
    cplBox.className = 'sg-lens-sub';
    cplBox.innerHTML = `<div class="sg-lens-sub-hdr"><span>Circular Polarizer (CPL)</span><span class="sg-cpl-gauge" id="sg-cpl-eff">Pol 100% · -0.0 EV</span></div>`;
    buildSliderRow(cplBox, 'cpl_amt', 'Polarization', 0, 100, 1, (v) => `${Math.round(v)}%`, updateCplGauge);
    buildSliderRow(cplBox, 'cpl_ang', 'Ring Angle', 0, 180, 1, (v) => `${Math.round(v)}°`, updateCplGauge);
    const cplEngBar = document.createElement('div');
    cplEngBar.id = 'sg-cpl-eng-bar';
    cplBox.appendChild(cplEngBar);
    if (window.sgAiEngine && typeof window.sgAiEngine.mount === 'function') {
      window.sgAiEngine.mount(cplEngBar, 'cpl_deglare', { compact: true });
    }
    const cplAiRow = document.createElement('div');
    cplAiRow.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:6px;';
    cplAiRow.innerHTML = `
      <select id="sg-cpl-target" class="sg-lens-sel" style="margin:0;flex:1" aria-label="CPL Reflection Target">
        <option value="water">CPL: Water Surface (Reveal Underwater Depth)</option>
        <option value="glass">CPL: Car Windows & Glass (Cut Windshield Glare)</option>
        <option value="sky">CPL: Sky & Foliage Contrast</option>
      </select>
      <button type="button" id="sg-cpl-ai-btn" class="sg-er-btn smart" title="Apply AI-assisted deep reflection removal via Built-in, Gemini, ChatGPT, or Local AI">AI De-Glare</button>
    `;
    cplBox.appendChild(cplAiRow);
    cplBox.querySelector('#sg-cpl-ai-btn').onclick = async () => {
      if (typeof curId === 'undefined' || !curId || typeof loaded === 'undefined' || !loaded) {
        if (typeof st !== 'undefined' && st) st.textContent = 'Open a photo in Develop first.';
        return;
      }
      const targetSel = cplBox.querySelector('#sg-cpl-target');
      const cplTarget = targetSel ? targetSel.value : 'water';
      const engApi = window.sgAiEngine;
      if (engApi) {
        const chk = engApi.ensureReady('cpl_deglare', {
          toolName: 'CPL AI De-Glare',
          allowBuiltinFallback: true,
          onUseBuiltin: () => cplBox.querySelector('#sg-cpl-ai-btn').click(),
          onRetry: () => cplBox.querySelector('#sg-cpl-ai-btn').click(),
        });
        if (!chk.ok) return;
      }
      const engPayload = engApi ? engApi.getRequestPayload('cpl_deglare') : { engine: 'builtin' };
      if (typeof st !== 'undefined' && st) st.textContent = `Running AI CPL De-Glare (${cplTarget} · ${engPayload.engine})...`;
      try {
        const res = await fetch('/api/ai/reflection-remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({ photoId: curId, cplTarget, strength: 0.82 }, engPayload)),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Reflection removal failed');
        if (typeof refresh === 'function') await refresh();
        if (j.resultPhotoId || j.id) {
          if (typeof openPhoto === 'function') await openPhoto(j.resultPhotoId || j.id);
        }
        if (typeof st !== 'undefined' && st) st.textContent = `Saved CPL glare-free copy "${j.filename || 'clean'}" (${j.method || j.source}).`;
      } catch (err) {
        if (typeof st !== 'undefined' && st) st.textContent = `CPL AI De-Glare failed: ${err.message}`;
      }
    };
    lensSec.appendChild(cplBox);

    // Sub 2: Graduated Neutral Density (GND)
    const gndBox = document.createElement('div');
    gndBox.className = 'sg-lens-sub';
    gndBox.innerHTML = `<div class="sg-lens-sub-hdr"><span>Graduated ND (GND)</span><span class="sg-cpl-gauge">Sky & Horizon</span></div>`;
    buildSliderRow(gndBox, 'gnd_stops', 'ND Density', 0, 4, 0.1, (v) => `${Number(v).toFixed(1)} EV`, showGndGuideBrief);
    buildSliderRow(gndBox, 'gnd_pos', 'Horizon Pos', 5, 95, 1, (v) => `${Math.round(v)}%`, showGndGuideBrief);
    buildSliderRow(gndBox, 'gnd_ang', 'Horizon Tilt', -45, 45, 0.5, (v) => `${Number(v).toFixed(1)}°`, showGndGuideBrief);
    const seg = document.createElement('div');
    seg.className = 'sg-lens-seg';
    const gndModes = [[0, 'Soft'], [1, 'Medium'], [2, 'Hard'], [3, 'Reverse']];
    const segBtns = [];
    gndModes.forEach(([val, lbl]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.val = String(val);
      btn.textContent = lbl;
      btn.onclick = () => {
        const lrc = ensureLrc();
        if (!lrc) return;
        lrc.gnd_soft = val;
        showGndGuideBrief();
        syncLensUI();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
      };
      seg.appendChild(btn);
      segBtns.push(btn);
    });
    lensControls.gnd_soft = { type: 'seg', btns: segBtns };
    gndBox.appendChild(seg);
    lensSec.appendChild(gndBox);

    // Sub 3: Solid Neutral Density (ND) & Water Silk
    const ndBox = document.createElement('div');
    ndBox.className = 'sg-lens-sub';
    ndBox.innerHTML = `<div class="sg-lens-sub-hdr"><span>Solid ND & Long Exposure</span><span class="sg-cpl-gauge" id="sg-nd-eff">Bypass (1x)</span></div>`;
    buildSliderRow(ndBox, 'nd_stops', 'ND Stops', 0, 10, 0.2, (v) => `${Number(v).toFixed(1)} EV`, updateNdGauge);
    const ndCompLbl = document.createElement('label');
    ndCompLbl.className = 'sg-lens-check';
    ndCompLbl.innerHTML = `<input type="checkbox" checked> Auto Shutter Exposure Comp`;
    const ndCompInp = ndCompLbl.querySelector('input');
    ndCompInp.onchange = () => {
      const lrc = ensureLrc();
      if (!lrc) return;
      lrc.nd_comp = ndCompInp.checked ? 1 : 0;
      if (typeof window.draw === 'function') window.draw();
      if (typeof window.push === 'function') window.push();
    };
    lensControls.nd_comp = { type: 'checkbox', el: ndCompInp };
    ndBox.appendChild(ndCompLbl);
    buildSliderRow(ndBox, 'nd_silk', 'Water / Cloud Silk', 0, 100, 1, (v) => `${Math.round(v)}%`);
    lensSec.appendChild(ndBox);

    // Sub 4: Starburst Cross-Screen Diffraction
    const starBox = document.createElement('div');
    starBox.className = 'sg-lens-sub';
    starBox.innerHTML = `<div class="sg-lens-sub-hdr"><span>Starburst Diffraction Filter</span><span class="sg-cpl-gauge">Specular Points</span></div>`;
    buildSliderRow(starBox, 'star_amt', 'Star Intensity', 0, 100, 1, (v) => `${Math.round(v)}%`);
    const starSeg = document.createElement('div');
    starSeg.className = 'sg-lens-seg';
    starSeg.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    const starBtns = [];
    [[4, '4-Point'], [6, '6-Point'], [8, '8-Point']].forEach(([val, lbl]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.val = String(val);
      btn.textContent = lbl;
      btn.onclick = () => {
        const lrc = ensureLrc();
        if (!lrc) return;
        lrc.star_pts = val;
        syncLensUI();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
      };
      starSeg.appendChild(btn);
      starBtns.push(btn);
    });
    lensControls.star_pts = { type: 'seg', btns: starBtns };
    starBox.appendChild(starSeg);
    buildSliderRow(starBox, 'star_ang', 'Spike Angle', 0, 90, 1, (v) => `${Math.round(v)}°`);
    lensSec.appendChild(starBox);

    // Sub 5: Optical Screw-In Glass Filters (UV / Warming / Cooling / Didymium / IR / Pro-Mist)
    const optBox = document.createElement('div');
    optBox.className = 'sg-lens-sub';
    optBox.innerHTML = `<div class="sg-lens-sub-hdr"><span>Screw-In Optical Glass</span><span class="sg-cpl-gauge">Color & IR</span></div>`;
    const optSel = document.createElement('select');
    optSel.className = 'sg-lens-sel';
    optSel.innerHTML = GLASS_FILTERS.map(([val, lbl]) => `<option value="${val}">${esc(lbl)}</option>`).join('');
    optSel.onchange = () => {
      const lrc = ensureLrc();
      if (!lrc) return;
      lrc.opt_glass = Number(optSel.value);
      syncLensUI();
      if (typeof window.draw === 'function') window.draw();
      if (typeof window.push === 'function') window.push();
    };
    lensControls.opt_glass = { type: 'select', el: optSel };
    optBox.appendChild(optSel);
    buildSliderRow(optBox, 'opt_str', 'Filter Strength', 0, 100, 1, (v) => `${Math.round(v)}%`);
    buildSliderRow(optBox, 'pro_mist', 'Black Pro-Mist 1/4', 0, 100, 1, (v) => `${Math.round(v)}%`);
    lensSec.appendChild(optBox);

    const anchor = document.getElementById('apn')?.closest('details') || panel.lastElementChild;
    if (anchor && anchor.parentNode === panel) anchor.after(lensSec);
    else panel.appendChild(lensSec);
    syncLensUI();
  }

  /* =====================================================================
   * 2. NON-DESTRUCTIVE IN-PLACE OBJECT ERASER COMPOSITOR
   * ===================================================================== */
  const SRGB_TO_LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    SRGB_TO_LIN[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  const PATCH_CACHE = new Map();
  let ERASE_BK = [];
  let LAST_HB_KEY = '';
  let LAST_ERASE_KEY = '';

  function loadPatchLin(dataUrl) {
    if (!dataUrl) return Promise.resolve(null);
    const hit = PATCH_CACHE.get(dataUrl);
    if (hit && hit.ready) return Promise.resolve(hit);
    if (hit && hit.promise) return hit.promise;
    const entry = { ready: false, promise: null, w: 0, h: 0, rgba: null, img: null };
    entry.promise = new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        const w = im.naturalWidth || im.width;
        const h = im.naturalHeight || im.height;
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(im, 0, 0, w, h);
        const rgba = cx.getImageData(0, 0, w, h).data;
        entry.w = w;
        entry.h = h;
        entry.rgba = rgba;
        entry.img = im;
        entry.ready = true;
        resolve(entry);
      };
      im.onerror = () => resolve(null);
      im.src = dataUrl;
    });
    PATCH_CACHE.set(dataUrl, entry);
    return entry.promise;
  }

  function restoreEraseBackups() {
    if (!ERASE_BK.length || typeof SRC === 'undefined' || !SRC) return false;
    for (let i = ERASE_BK.length - 1; i >= 0; i--) {
      const b = ERASE_BK[i];
      for (let ly = 0; ly < b.rh; ly++) {
        for (let lx = 0; lx < b.rw; lx++) {
          const k = ((b.y0 + ly) * W + (b.x0 + lx)) * 4;
          const j = (ly * b.rw + lx) * 3;
          SRC[k] = b.data[j];
          SRC[k + 1] = b.data[j + 1];
          SRC[k + 2] = b.data[j + 2];
        }
      }
    }
    ERASE_BK = [];
    return true;
  }

  function applyEraseToSrc(item) {
    if (typeof SRC === 'undefined' || !SRC || !item?.patchDataUrl) return false;
    const cached = PATCH_CACHE.get(item.patchDataUrl);
    if (!cached || !cached.ready) {
      loadPatchLin(item.patchDataUrl).then(() => {
        LAST_ERASE_KEY = '__pending__';
        if (typeof loaded !== 'undefined' && loaded && typeof window.draw === 'function') window.draw();
      });
      return false;
    }
    const x0 = Math.max(0, Math.min(W - 1, Math.round((item.x || 0) * W)));
    const y0 = Math.max(0, Math.min(H - 1, Math.round((item.y || 0) * H)));
    const rw = Math.max(1, Math.min(W - x0, Math.round((item.w || 0) * W)));
    const rh = Math.max(1, Math.min(H - y0, Math.round((item.h || 0) * H)));

    const backup = new Float32Array(rw * rh * 3);
    const pw = cached.w, ph = cached.h, px = cached.rgba;
    for (let ly = 0; ly < rh; ly++) {
      const sy = Math.min(ph - 1, Math.floor((ly / rh) * ph));
      for (let lx = 0; lx < rw; lx++) {
        const sx = Math.min(pw - 1, Math.floor((lx / rw) * pw));
        const k = ((y0 + ly) * W + (x0 + lx)) * 4;
        const j = (ly * rw + lx) * 3;
        backup[j] = SRC[k];
        backup[j + 1] = SRC[k + 1];
        backup[j + 2] = SRC[k + 2];

        const si = (sy * pw + sx) * 4;
        const a = px[si + 3] / 255;
        if (a <= 0.002) continue;
        const lr = SRGB_TO_LIN[px[si]];
        const lg = SRGB_TO_LIN[px[si + 1]];
        const lb = SRGB_TO_LIN[px[si + 2]];
        SRC[k] = SRC[k] * (1 - a) + lr * a;
        SRC[k + 1] = SRC[k + 1] * (1 - a) + lg * a;
        SRC[k + 2] = SRC[k + 2] * (1 - a) + lb * a;
      }
    }
    ERASE_BK.push({ x0, y0, rw, rh, data: backup });
    return true;
  }

  window.sgEraseFull = async function (arr16, w, h, erases) {
    if (!arr16 || !Array.isArray(erases) || !erases.length) return;
    for (const item of erases) {
      if (!item?.patchDataUrl) continue;
      const cached = await loadPatchLin(item.patchDataUrl);
      if (!cached || !cached.ready || !cached.img) continue;
      const x0 = Math.max(0, Math.min(w - 1, Math.round((item.x || 0) * w)));
      const y0 = Math.max(0, Math.min(h - 1, Math.round((item.y || 0) * h)));
      const rw = Math.max(1, Math.min(w - x0, Math.round((item.w || 0) * w)));
      const rh = Math.max(1, Math.min(h - y0, Math.round((item.h || 0) * h)));
      const tc = document.createElement('canvas');
      tc.width = rw;
      tc.height = rh;
      const tx = tc.getContext('2d', { willReadFrequently: true });
      tx.imageSmoothingEnabled = true;
      tx.imageSmoothingQuality = 'high';
      tx.drawImage(cached.img, 0, 0, rw, rh);
      const rgba = tx.getImageData(0, 0, rw, rh).data;
      for (let ly = 0; ly < rh; ly++) {
        for (let lx = 0; lx < rw; lx++) {
          const si = (ly * rw + lx) * 4;
          const a = rgba[si + 3] / 255;
          if (a <= 0.002) continue;
          const k = ((y0 + ly) * w + (x0 + lx)) * 3;
          const lr = SRGB_TO_LIN[rgba[si]] * 65535;
          const lg = SRGB_TO_LIN[rgba[si + 1]] * 65535;
          const lb = SRGB_TO_LIN[rgba[si + 2]] * 65535;
          arr16[k] = Math.round(arr16[k] * (1 - a) + lr * a);
          arr16[k + 1] = Math.round(arr16[k + 1] * (1 - a) + lg * a);
          arr16[k + 2] = Math.round(arr16[k + 2] * (1 - a) + lb * a);
        }
      }
    }
  };

  function installHealAndLoadWrappers() {
    if (typeof window.healBake === 'function' && !window.healBake.__sgEraseWrapped) {
      const origHealBake = window.healBake;
      window.healBake = function (hbList) {
        if (typeof SRC === 'undefined' || !SRC) return;
        const targetErases = hbList === null ? [] : (typeof V !== 'undefined' && Array.isArray(V.erases) ? V.erases : []);
        const hbKey = hbList === null ? '__null__' : JSON.stringify(hbList || []);
        const eraseKey = JSON.stringify(targetErases.map((x) => String(x?.id || '') + ':' + (x?.patchDataUrl?.length || 0)));

        if (hbKey === LAST_HB_KEY && eraseKey === LAST_ERASE_KEY && typeof HB !== 'undefined' && HB.ref === hbList) {
          return;
        }

        const restored = restoreEraseBackups();
        if (hbKey !== LAST_HB_KEY) {
          origHealBake(hbList);
        } else if (typeof HB !== 'undefined') {
          HB.ref = hbList;
        }
        let appliedAny = false;
        for (const item of targetErases) {
          if (applyEraseToSrc(item)) appliedAny = true;
        }
        LAST_HB_KEY = hbKey;
        LAST_ERASE_KEY = eraseKey;
        if ((restored || appliedAny) && typeof window.hbUp === 'function') {
          window.hbUp();
        }
      };
      window.healBake.__sgEraseWrapped = true;
    }

    if (typeof window.loadBuf === 'function' && !window.loadBuf.__sgEraseWrapped) {
      const origLoadBuf = window.loadBuf;
      window.loadBuf = async function (b, edit) {
        ERASE_BK = [];
        LAST_HB_KEY = '__reset__';
        LAST_ERASE_KEY = '__reset__';
        const res = await origLoadBuf.call(this, b, edit);
        if (typeof V !== 'undefined' && Array.isArray(V.erases) && V.erases.length) {
          await Promise.all(V.erases.map((item) => loadPatchLin(item.patchDataUrl)));
          LAST_ERASE_KEY = '__reload__';
          if (typeof window.draw === 'function') window.draw();
        }
        renderEraseChips();
        return res;
      };
      window.loadBuf.__sgEraseWrapped = true;
    }

    if (typeof window.sync === 'function' && !window.sync.__sgLensWrapped) {
      const origSync = window.sync;
      window.sync = function () {
        const res = origSync.apply(this, arguments);
        syncLensUI();
        renderEraseChips();
        return res;
      };
      window.sync.__sgLensWrapped = true;
    }
  }

  /* =====================================================================
   * 3. SAMSUNG-STYLE INTERACTIVE OBJECT ERASER UI
   * ===================================================================== */
  let eraserActive = false;
  let eraserMode = 'tap'; // 'tap' | 'lasso' | 'brush'
  let brushSubtract = false;
  let brushSizePct = 6;
  let maskHasInk = false;
  let isErasingBusy = false;
  let lassoPts = [];
  let draggingTool = false;
  let lastBrushPos = null;
  let cursorPos = null;
  let maskHistory = [];
  let shimmerRaf = 0;

  const maskCvs = document.createElement('canvas');
  maskCvs.width = 512;
  maskCvs.height = 512;
  const maskCtx = maskCvs.getContext('2d', { willReadFrequently: true });

  let ovCvs = null;
  let barEl = null;

  function ensureMaskSize() {
    if (typeof W === 'undefined' || typeof H === 'undefined' || !W || !H) return;
    const aspect = W / Math.max(1, H);
    const tw = aspect >= 1 ? 640 : Math.max(128, Math.round(640 * aspect));
    const th = aspect >= 1 ? Math.max(128, Math.round(640 / aspect)) : 640;
    if (maskCvs.width !== tw || maskCvs.height !== th) {
      maskCvs.width = tw;
      maskCvs.height = th;
      maskCtx.clearRect(0, 0, tw, th);
      maskHasInk = false;
      maskHistory = [];
    }
  }

  function saveMaskUndoSnapshot() {
    ensureMaskSize();
    try {
      maskHistory.push(maskCtx.getImageData(0, 0, maskCvs.width, maskCvs.height));
      if (maskHistory.length > 25) maskHistory.shift();
    } catch (_) {}
  }

  function clearMask(pushUndo) {
    ensureMaskSize();
    if (pushUndo) saveMaskUndoSnapshot();
    maskCtx.clearRect(0, 0, maskCvs.width, maskCvs.height);
    maskHasInk = false;
    lassoPts = [];
    syncEraserBarState();
    drawEraserOverlay();
  }

  function undoMaskStroke() {
    if (maskHistory.length) {
      const snap = maskHistory.pop();
      maskCtx.putImageData(snap, 0, 0);
      const d = snap.data;
      let any = false;
      for (let i = 3; i < d.length; i += 16) {
        if (d[i] > 20) { any = true; break; }
      }
      maskHasInk = any;
    } else {
      clearMask(false);
    }
    syncEraserBarState();
    drawEraserOverlay();
  }

  function blendDataUrlOntoMask(dataUrl) {
    return new Promise((resolve) => {
      ensureMaskSize();
      const im = new Image();
      im.onload = () => {
        saveMaskUndoSnapshot();
        maskCtx.globalCompositeOperation = 'source-over';
        maskCtx.drawImage(im, 0, 0, maskCvs.width, maskCvs.height);
        maskHasInk = true;
        syncEraserBarState();
        drawEraserOverlay();
        resolve(true);
      };
      im.onerror = () => resolve(false);
      im.src = dataUrl;
    });
  }

  // Instant zero-latency client-side Lab region-grow preview on Tap so Samsung highlight appears immediately
  function instantLocalTapMask(u) {
    if (typeof SRC === 'undefined' || !SRC || !W || !H) return;
    ensureMaskSize();
    const mw = maskCvs.width, mh = maskCvs.height;
    const sw = Math.min(160, mw), sh = Math.max(16, Math.round((mh / mw) * sw));
    const sx = Math.max(0, Math.min(sw - 1, Math.round(u[0] * (sw - 1))));
    const sy = Math.max(0, Math.min(sh - 1, Math.round(u[1] * (sh - 1))));
    const pxAt = (x, y) => {
      const ix = Math.min(W - 1, Math.floor((x / sw) * W));
      const iy = Math.min(H - 1, Math.floor((y / sh) * H));
      const k = (iy * W + ix) * 4;
      const r = typeof enc1 === 'function' ? enc1(Math.max(0, SRC[k])) * 255 : Math.min(255, SRC[k] * 255);
      const g = typeof enc1 === 'function' ? enc1(Math.max(0, SRC[k + 1])) * 255 : Math.min(255, SRC[k + 1] * 255);
      const b = typeof enc1 === 'function' ? enc1(Math.max(0, SRC[k + 2])) * 255 : Math.min(255, SRC[k + 2] * 255);
      return [(0.299 * r + 0.587 * g + 0.114 * b) / 2.55, (r - g) * 0.5 + 128, (0.5 * (r + g) - b) * 0.5 + 128];
    };
    const [sL, sA, sB] = pxAt(sx, sy);
    const vis = new Uint8Array(sw * sh);
    const q = [sy * sw + sx];
    vis[sy * sw + sx] = 1;
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    const tx = tmp.getContext('2d');
    const img = tx.createImageData(sw, sh);
    let head = 0;
    const maxP = Math.round(sw * sh * 0.45);
    while (head < q.length && head < maxP) {
      const idx = q[head++];
      const x = idx % sw, y = (idx / sw) | 0;
      const di = idx * 4;
      img.data[di] = 255;
      img.data[di + 1] = 255;
      img.data[di + 2] = 255;
      img.data[di + 3] = 255;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= sw || ny < 0 || ny >= sh) continue;
        const ni = ny * sw + nx;
        if (vis[ni]) continue;
        vis[ni] = 1;
        const [nL, nA, nB] = pxAt(nx, ny);
        if (Math.hypot((nL - sL) * 0.9, (nA - sA) * 1.4, (nB - sB) * 1.4) < 25) q.push(ni);
      }
    }
    tx.putImageData(img, 0, 0);
    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.drawImage(tmp, 0, 0, mw, mh);
    maskHasInk = true;
    syncEraserBarState();
    drawEraserOverlay();
  }

  function paintBrushAt(u, prevU) {
    ensureMaskSize();
    const mw = maskCvs.width, mh = maskCvs.height;
    const r = Math.max(4, (brushSizePct / 100) * mw * 0.5);
    maskCtx.save();
    maskCtx.globalCompositeOperation = brushSubtract ? 'destination-out' : 'source-over';
    maskCtx.lineCap = 'round';
    maskCtx.lineJoin = 'round';
    maskCtx.strokeStyle = 'rgba(255,255,255,1)';
    maskCtx.fillStyle = 'rgba(255,255,255,1)';
    maskCtx.lineWidth = r * 2;
    const x1 = u[0] * mw, y1 = u[1] * mh;
    if (prevU) {
      maskCtx.beginPath();
      maskCtx.moveTo(prevU[0] * mw, prevU[1] * mh);
      maskCtx.lineTo(x1, y1);
      maskCtx.stroke();
    } else {
      maskCtx.beginPath();
      maskCtx.arc(x1, y1, r, 0, Math.PI * 2);
      maskCtx.fill();
    }
    maskCtx.restore();
    if (!brushSubtract) maskHasInk = true;
    syncEraserBarState();
    drawEraserOverlay();
  }

  function setStatus(msg) {
    const h = document.getElementById('sg-er-hint');
    if (h) h.textContent = msg;
    const stEl = document.getElementById('st');
    if (stEl) stEl.textContent = msg;
  }

  function syncEraserBarState() {
    if (!barEl) return;
    barEl.querySelectorAll('[data-er-mode]').forEach((b) => b.classList.toggle('on', b.dataset.erMode === eraserMode));
    const brushRow = document.getElementById('sg-er-brush-ctrl');
    if (brushRow) brushRow.hidden = eraserMode !== 'brush';
    const subBtn = document.getElementById('sg-er-sub');
    if (subBtn) subBtn.classList.toggle('on', brushSubtract);
    const runBtn = document.getElementById('sg-er-run');
    if (runBtn) {
      runBtn.disabled = isErasingBusy || !maskHasInk;
      runBtn.textContent = isErasingBusy ? 'Erasing...' : 'Erase';
    }
    const clrBtn = document.getElementById('sg-er-clear');
    if (clrBtn) clrBtn.disabled = isErasingBusy || !maskHasInk;
  }

  function renderEraseChips() {
    const wrap = document.getElementById('sg-er-chips');
    if (!wrap) return;
    const list = typeof V !== 'undefined' && Array.isArray(V.erases) ? V.erases : [];
    wrap.innerHTML = list
      .map(
        (item, idx) =>
          `<span class="sg-er-chip">${esc(item.label || `Removed #${idx + 1}`)} <button type="button" data-er-del="${idx}" title="Restore this object">×</button></span>`,
      )
      .join('');
    wrap.querySelectorAll('[data-er-del]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.erDel);
        if (typeof V === 'undefined' || !Array.isArray(V.erases)) return;
        V.erases = V.erases.filter((_, j) => j !== idx);
        renderEraseChips();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
      };
    });
  }

  function exportBinaryMaskPngDataUrl() {
    if (!maskHasInk) return '';
    ensureMaskSize();
    const bin = document.createElement('canvas');
    bin.width = maskCvs.width;
    bin.height = maskCvs.height;
    const bx = bin.getContext('2d');
    bx.fillStyle = '#000000';
    bx.fillRect(0, 0, bin.width, bin.height);
    bx.drawImage(maskCvs, 0, 0);
    return bin.toDataURL('image/png');
  }

  function getSelectedEraserEngine() {
    const sel = document.getElementById('sg-er-engine');
    const raw = (sel && sel.value) || (window.sgAiEngine ? window.sgAiEngine.getFeatureEngine('object_eraser') : 'auto');
    if (window.sgAiEngine) {
      return window.sgAiEngine.evaluate('object_eraser', raw).resolved;
    }
    if (raw && raw !== 'auto') return raw;
    const cfg = typeof window.sgGetAiConfig === 'function' ? window.sgGetAiConfig() : null;
    if (cfg && (cfg.genBackend === 'gemini' || cfg.genBackend === 'openai' || cfg.genBackend === 'local')) {
      return cfg.genBackend;
    }
    return 'builtin';
  }

  function updateEraserEngineBadge() {
    const badge = document.getElementById('sg-er-eng-badge');
    const noteEl = document.getElementById('sg-er-cap-note');
    const sel = document.getElementById('sg-er-engine');
    if (window.sgAiEngine) {
      const pref = (sel && sel.value) || window.sgAiEngine.getFeatureEngine('object_eraser');
      const ev = window.sgAiEngine.evaluate('object_eraser', pref);
      if (badge) {
        badge.dataset.eng = ev.badgeEng;
        badge.textContent = ev.badgeText;
      }
      if (noteEl) {
        noteEl.textContent = ev.note;
        noteEl.className = 'sg-ai-cap-note ' + (ev.tone === 'warn' ? 'warn' : 'ok');
      }
      return;
    }
    const eng = getSelectedEraserEngine();
    if (!badge) return;
    badge.dataset.eng = eng;
    badge.textContent =
      eng === 'gemini'
        ? 'Gemini API'
        : eng === 'openai'
          ? 'ChatGPT / OpenAI'
          : eng === 'local'
            ? 'Local AI'
            : 'Built-in (Offline)';
  }

  async function performErase(mode, autoDetect, forceEngine) {
    if (isErasingBusy || typeof curId === 'undefined' || !curId || typeof loaded === 'undefined' || !loaded) return;
    if (!maskHasInk && !autoDetect) {
      setStatus('Tap, circle, or brush over anything in the photo first.');
      return;
    }
    const eng = forceEngine || getSelectedEraserEngine();
    if (window.sgAiEngine && !forceEngine) {
      const chk = window.sgAiEngine.ensureReady('object_eraser', {
        toolName: 'Object Remover',
        allowBuiltinFallback: true,
        onUseBuiltin: () => {
          const selEl = document.getElementById('sg-er-engine');
          if (selEl) selEl.value = 'builtin';
          updateEraserEngineBadge();
          performErase(mode, autoDetect, 'builtin');
        },
        onRetry: () => performErase(mode, autoDetect),
      });
      if (!chk.ok) return;
    } else if (eng !== 'builtin' && typeof window.sgCheckAiEngine === 'function') {
      const chk = window.sgCheckAiEngine(eng, 'Object Remover', {
        allowBuiltinFallback: true,
        onUseBuiltin: () => {
          const selEl = document.getElementById('sg-er-engine');
          if (selEl) selEl.value = 'builtin';
          updateEraserEngineBadge();
          performErase(mode, autoDetect, 'builtin');
        },
        onRetry: () => performErase(mode, autoDetect, eng),
      });
      if (!chk.ok) return;
    }

    isErasingBusy = true;
    syncEraserBarState();
    startShimmerLoop();
    const engLabel =
      eng === 'gemini' ? 'Gemini Image AI' : eng === 'openai' ? 'ChatGPT Image AI' : eng === 'local' ? 'Local AI' : 'Built-in Eraser';
    setStatus(
      mode === 'shadow'
        ? `${engLabel}: Removing cast shadows...`
        : mode === 'reflection'
          ? `${engLabel}: Removing reflections & glare...`
          : `${engLabel}: Erasing selected object...`,
    );

    try {
      const cfg = typeof window.sgGetAiConfig === 'function' ? window.sgGetAiConfig() : null;
      const apiKey =
        eng === 'gemini'
          ? cfg?.keys?.gemini || ''
          : eng === 'openai'
            ? cfg?.keys?.openai || ''
            : '';
      const prev = Array.isArray(V.erases)
        ? V.erases.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h, patchDataUrl: x.patchDataUrl }))
        : [];
      const res = await fetch('/api/ai/object-erase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoId: curId,
          mode,
          engine: eng,
          apiKey,
          cloudOptIn: !!(cfg && cfg.cloudOptIn),
          localEndpoint: cfg?.localEndpoint || '',
          localModel: cfg?.localModel || '',
          autoDetect: !!autoDetect,
          maskPngDataUrl: maskHasInk ? exportBinaryMaskPngDataUrl() : '',
          previousErases: prev,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if ((j.needsApiKey || j.needsOptIn || j.needsLocalAi || j.uneditedCopy) && typeof window.sgShowAiRequirementDialog === 'function') {
          window.sgShowAiRequirementDialog({
            requiredEngine: j.requiredEngine || engLabel,
            toolName: 'Object Remover',
            needsOptIn: !!j.needsOptIn,
            message: j.error || `Object Remover failed (${res.status}).`,
            allowBuiltinFallback: eng !== 'builtin',
            onUseBuiltin: () => {
              const selEl = document.getElementById('sg-er-engine');
              if (selEl) selEl.value = 'builtin';
              updateEraserEngineBadge();
              performErase(mode, autoDetect, 'builtin');
            },
            onRetry: () => performErase(mode, autoDetect, eng),
          });
        }
        throw new Error(j.error || `Server error ${res.status}`);
      }
      if (j.empty || !j.patchPngDataUrl) {
        setStatus(j.error || j.message || 'No matching target pixels found to erase.');
        return;
      }

      await loadPatchLin(j.patchPngDataUrl);
      const count = (Array.isArray(V.erases) ? V.erases.length : 0) + 1;
      const lbl = mode === 'shadow' ? `Shadow #${count}` : mode === 'reflection' ? `Glare #${count}` : `Object #${count}`;
      V.erases = (Array.isArray(V.erases) ? V.erases : []).concat([
        {
          id: 'er_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          x: j.box.x,
          y: j.box.y,
          w: j.box.w,
          h: j.box.h,
          mode,
          label: lbl,
          patchDataUrl: j.patchPngDataUrl,
        },
      ]);
      clearMask(false);
      renderEraseChips();
      if (typeof window.draw === 'function') window.draw();
      if (typeof window.push === 'function') window.push();
      setStatus(`Removed seamlessly via ${j.modelUsed || engLabel} (${lbl}). Tap or circle another object, or click Done.`);
    } catch (err) {
      setStatus(`Object Eraser failed: ${err?.message || err}`);
    } finally {
      isErasingBusy = false;
      syncEraserBarState();
      drawEraserOverlay();
    }
  }

  function ensureOverlay() {
    if (!ovCvs) {
      ovCvs = document.createElement('canvas');
      ovCvs.id = 'sg-eraser-ov';
      ovCvs.hidden = true;
      const vw = document.getElementById('v');
      if (vw) vw.appendChild(ovCvs);
      else document.body.appendChild(ovCvs);
    }
  }

  function startShimmerLoop() {
    if (shimmerRaf) return;
    const tick = () => {
      if (!eraserActive && !gndGuideVisible && !isErasingBusy) {
        shimmerRaf = 0;
        return;
      }
      drawEraserOverlay();
      if (eraserActive && (maskHasInk || isErasingBusy || gndGuideVisible)) {
        shimmerRaf = requestAnimationFrame(tick);
      } else {
        shimmerRaf = 0;
      }
    };
    shimmerRaf = requestAnimationFrame(tick);
  }

  function drawEraserOverlay() {
    const cEl = document.getElementById('c');
    const vwEl = document.getElementById('v');
    if (!cEl || !vwEl || typeof loaded === 'undefined' || !loaded) {
      if (ovCvs) ovCvs.hidden = true;
      return;
    }
    const showForGnd = gndGuideVisible && Number(ensureLrc()?.gnd_stops || 0) > 0;
    const showForEraser = eraserActive && (!document.getElementById('bf')?.checked);
    if (!showForGnd && !showForEraser) {
      if (ovCvs) ovCvs.hidden = true;
      return;
    }
    ensureOverlay();
    const b = cEl.getBoundingClientRect();
    const a = vwEl.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) {
      ovCvs.hidden = true;
      return;
    }
    ovCvs.hidden = false;
    const dpr = window.devicePixelRatio || 1;
    ovCvs.style.left = (b.left - a.left + vwEl.scrollLeft) + 'px';
    ovCvs.style.top = (b.top - a.top + vwEl.scrollTop) + 'px';
    ovCvs.style.width = b.width + 'px';
    ovCvs.style.height = b.height + 'px';
    const pw = Math.round(b.width * dpr);
    const ph = Math.round(b.height * dpr);
    if (ovCvs.width !== pw || ovCvs.height !== ph) {
      ovCvs.width = pw;
      ovCvs.height = ph;
    }
    const ctx = ovCvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, b.width, b.height);

    // 1. GND Horizon Visual Placement Guide (shown transiently when dragging GND sliders)
    if (showForGnd) {
      const lrc = ensureLrc();
      const ang = (Number(lrc.gnd_ang || 0) * Math.PI) / 180;
      const py = (Number(lrc.gnd_pos || 48) / 100) * b.height;
      const cx = b.width * 0.5;
      const len = Math.hypot(b.width, b.height);
      const tx = Math.cos(ang) * len;
      const ty = Math.sin(ang) * len;
      ctx.save();
      ctx.strokeStyle = 'rgba(61, 214, 255, 0.92)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(cx - tx, py - ty);
      ctx.lineTo(cx + tx, py + ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = '#3dd6ff';
      ctx.fillText(`GND Horizon (${Number(lrc.gnd_stops).toFixed(1)} EV)`, 12, Math.max(18, Math.min(b.height - 10, py - 8)));
      ctx.restore();
    }

    if (!showForEraser) return;

    // 2. Render Samsung glowing purple-cyan selection mask
    if (maskHasInk) {
      const now = performance.now() * 0.003;
      const pulse = 0.42 + 0.14 * Math.sin(now);
      const tc = document.createElement('canvas');
      tc.width = maskCvs.width;
      tc.height = maskCvs.height;
      const tcx = tc.getContext('2d');
      tcx.drawImage(maskCvs, 0, 0);
      tcx.globalCompositeOperation = 'source-in';
      const grad = tcx.createLinearGradient(0, 0, tc.width, tc.height);
      const shift = (now * 0.12) % 1;
      grad.addColorStop(0, '#3dd6ff');
      grad.addColorStop(Math.max(0.05, Math.min(0.95, 0.5 + 0.35 * Math.sin(now))), '#a855f7');
      grad.addColorStop(1, '#3dd6ff');
      tcx.fillStyle = grad;
      tcx.fillRect(0, 0, tc.width, tc.height);

      ctx.save();
      ctx.globalAlpha = isErasingBusy ? 0.65 : pulse;
      ctx.drawImage(tc, 0, 0, b.width, b.height);
      if (isErasingBusy) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = `rgba(61, 214, 255, ${0.25 + 0.15 * Math.cos(shift * 6.28)})`;
        ctx.fillRect(0, 0, b.width, b.height);
      }
      ctx.restore();
    }

    // 3. Draw freehand Lasso stroke while circling object
    if (eraserMode === 'lasso' && lassoPts.length > 1 && typeof window.toView === 'function') {
      ctx.save();
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.beginPath();
      lassoPts.forEach((p, idx) => {
        const vp = window.toView(p);
        if (idx === 0) ctx.moveTo(vp[0], vp[1]);
        else ctx.lineTo(vp[0], vp[1]);
      });
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#3dd6ff';
      ctx.stroke();
      ctx.restore();
    }

    // 4. Draw Brush cursor ring
    if (eraserMode === 'brush' && cursorPos) {
      const r = Math.max(4, (brushSizePct / 100) * b.width * 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cursorPos[0], cursorPos[1], r, 0, Math.PI * 2);
      ctx.strokeStyle = brushSubtract ? '#fb7185' : '#3dd6ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function ensureEraserBar() {
    if (barEl) return barEl;
    barEl = document.createElement('div');
    barEl.id = 'sg-eraser-bar';
    barEl.hidden = true;
    barEl.innerHTML = `
      <div class="sg-er-top">
        <div class="sg-er-title"><span class="sg-er-spark">✦</span><span>Object Eraser</span><span class="sg-eng-badge" id="sg-er-eng-badge" data-eng="builtin">Built-in (Offline)</span></div>
        <div class="sg-er-modes">
          <button type="button" class="sg-er-btn on" data-er-mode="tap" title="Tap any object to auto-select it">Tap</button>
          <button type="button" class="sg-er-btn" data-er-mode="lasso" title="Draw a circle or loop around an object">Circle / Lasso</button>
          <button type="button" class="sg-er-btn" data-er-mode="brush" title="Paint directly over objects">Brush</button>
          <button type="button" class="sg-er-btn smart" id="sg-er-shadows" title="Detect & remove cast shadows cleanly">Erase Shadows</button>
          <button type="button" class="sg-er-btn smart" id="sg-er-reflect" title="Detect & remove glass reflections cleanly">Erase Reflections</button>
        </div>
        <div class="sg-er-modes">
          <select id="sg-er-engine" class="sg-er-btn" title="Choose Object Remover processing engine" aria-label="Object Remover Engine">
            <option value="auto">Engine: Auto / Best Available</option>
            <option value="builtin">Engine: Built-in (Offline)</option>
            <option value="gemini">Engine: Gemini API</option>
            <option value="openai">Engine: ChatGPT / OpenAI</option>
            <option value="local">Engine: Local Model</option>
          </select>
          <button type="button" class="sg-er-btn" id="sg-er-undo">Undo Mask</button>
          <button type="button" class="sg-er-btn" id="sg-er-clear">Clear</button>
          <button type="button" class="sg-er-btn primary" id="sg-er-run" disabled>Erase</button>
          <button type="button" class="sg-er-btn" id="sg-er-done">Done</button>
        </div>
      </div>
      <div class="sg-er-sub">
        <div class="sg-er-brush-ctrl" id="sg-er-brush-ctrl" hidden>
          <label>Size <input type="range" id="sg-er-bsize" min="2" max="20" step="1" value="6" aria-label="Eraser brush size"></label>
          <button type="button" class="sg-er-btn" id="sg-er-sub">Subtract</button>
        </div>
        <div class="sg-er-hint" id="sg-er-hint" role="status">Tap an object or draw a circle around anything to erase it.</div>
        <div class="sg-ai-cap-note" id="sg-er-cap-note" role="status"></div>
      </div>
      <div class="sg-er-chips" id="sg-er-chips"></div>
    `;
    document.body.appendChild(barEl);

    const engSel = document.getElementById('sg-er-engine');
    if (engSel) {
      if (window.sgAiEngine) engSel.value = window.sgAiEngine.getFeatureEngine('object_eraser');
      engSel.dataset.selectedEngine = engSel.value || 'auto';
      engSel.onchange = () => {
        if (window.sgAiEngine) window.sgAiEngine.setFeatureEngine('object_eraser', engSel.value);
        engSel.dataset.selectedEngine = engSel.value;
        updateEraserEngineBadge();
        const hintEl = document.getElementById('sg-er-hint');
        const lbl = engSel.options[engSel.selectedIndex]?.textContent || engSel.value;
        if (hintEl) hintEl.textContent = `${lbl} selected — draw around any object, shadow, or reflection to erase.`;
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = `Object Eraser engine set to: ${lbl}.`;
      };
      window.addEventListener('sg:aicfg-changed', () => {
        if (window.sgAiEngine && engSel) {
          engSel.value = window.sgAiEngine.getFeatureEngine('object_eraser');
          engSel.dataset.selectedEngine = engSel.value || 'auto';
        }
        updateEraserEngineBadge();
      });
      window.addEventListener('sg:models-updated', updateEraserEngineBadge);
      updateEraserEngineBadge();
    }

    barEl.querySelectorAll('[data-er-mode]').forEach((b) => {
      b.onclick = () => {
        eraserMode = b.dataset.erMode;
        syncEraserBarState();
        drawEraserOverlay();
      };
    });
    document.getElementById('sg-er-bsize').oninput = (ev) => {
      brushSizePct = Number(ev.target.value);
      drawEraserOverlay();
    };
    document.getElementById('sg-er-sub').onclick = () => {
      brushSubtract = !brushSubtract;
      syncEraserBarState();
    };
    document.getElementById('sg-er-undo').onclick = undoMaskStroke;
    document.getElementById('sg-er-clear').onclick = () => clearMask(true);
    document.getElementById('sg-er-run').onclick = () => performErase('object', false);
    document.getElementById('sg-er-shadows').onclick = () => performErase('shadow', !maskHasInk);
    document.getElementById('sg-er-reflect').onclick = () => performErase('reflection', !maskHasInk);
    document.getElementById('sg-er-done').onclick = () => setEraserActive(false);
    renderEraseChips();
    return barEl;
  }

  async function setEraserActive(on) {
    if (on && (typeof loaded === 'undefined' || !loaded)) {
      if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof window.openPhoto === 'function') {
        const targetId = (typeof selId !== 'undefined' && selId) || PH[0].id;
        if (targetId) await window.openPhoto(targetId);
        if (typeof setMod === 'function' && document.body.dataset.m !== 'dev') setMod('dev');
      } else {
        if (typeof st !== 'undefined' && st) st.textContent = 'Import or open a photo in Develop first to use Object Eraser.';
        return;
      }
    }
    if (on && document.body.dataset.m !== 'dev' && typeof setMod === 'function') setMod('dev');
    eraserActive = !!on;
    ensureEraserBar();
    ensureOverlay();
    barEl.hidden = !eraserActive;
    barEl.dataset.eraserActive = eraserActive ? 'true' : 'false';
    const cEl = document.getElementById('c');
    if (cEl) cEl.style.cursor = eraserActive ? (eraserMode === 'brush' ? 'none' : 'crosshair') : '';
    const objBtn = document.getElementById('sg-obj-eraser-btn');
    const topBtn = document.getElementById('sg-top-eraser-btn');
    if (objBtn) {
      objBtn.classList.toggle('on', eraserActive);
      objBtn.setAttribute('aria-pressed', eraserActive ? 'true' : 'false');
    }
    if (topBtn) {
      topBtn.classList.toggle('on', eraserActive);
      topBtn.setAttribute('aria-pressed', eraserActive ? 'true' : 'false');
    }
    const viewEl = document.getElementById('v');
    if (viewEl) viewEl.dataset.eraserActive = eraserActive ? 'true' : 'false';
    if (eraserActive) {
      if (typeof window.__sgCancelHealInteraction === 'function') window.__sgCancelHealInteraction();
      if (typeof window.__sgCancelMaskInteraction === 'function') window.__sgCancelMaskInteraction();
      renderEraseChips();
      syncEraserBarState();
      startShimmerLoop();
      if (typeof st !== 'undefined' && st) st.textContent = 'Object Eraser active: brush over an object, or click Erase Shadows / Reflections.';
    } else {
      draggingTool = false;
      lassoPts = [];
      if (typeof st !== 'undefined' && st) st.textContent = 'Object Eraser closed.';
    }
    drawEraserOverlay();
  }

  function wireCanvasInteractions() {
    const cEl = document.getElementById('c');
    if (!cEl || cEl.__sgEraserWired) return;
    cEl.__sgEraserWired = true;

    const origDown = cEl.onpointerdown;
    cEl.onpointerdown = function (e) {
      if (window.__SG_PINCHING__) return;
      if (eraserActive && typeof loaded !== 'undefined' && loaded && !document.getElementById('bf')?.checked && typeof ap === 'function') {
        if (e.button && e.button !== 0) return;
        e.preventDefault();
        draggingTool = true;
        try { cEl.setPointerCapture(e.pointerId); } catch (_) {}
        const u = ap(e);
        if (eraserMode === 'lasso') {
          lassoPts = [u];
        } else if (eraserMode === 'brush') {
          saveMaskUndoSnapshot();
          lastBrushPos = u;
          paintBrushAt(u, null);
        } else {
          lassoPts = [u];
        }
        drawEraserOverlay();
        return;
      }
      if (typeof origDown === 'function') origDown.call(this, e);
    };

    cEl.addEventListener('pointermove', (e) => {
      if (!eraserActive || typeof loaded === 'undefined' || !loaded) return;
      const b = cEl.getBoundingClientRect();
      cursorPos = [e.clientX - b.left, e.clientY - b.top];
      if (!draggingTool || typeof ap !== 'function') {
        if (eraserMode === 'brush') drawEraserOverlay();
        return;
      }
      const u = ap(e);
      if (eraserMode === 'lasso') {
        lassoPts.push(u);
        drawEraserOverlay();
      } else if (eraserMode === 'brush') {
        paintBrushAt(u, lastBrushPos);
        lastBrushPos = u;
      }
    });

    cEl.addEventListener('pointerup', async (e) => {
      if (!eraserActive || !draggingTool) return;
      draggingTool = false;
      lastBrushPos = null;
      if (typeof ap !== 'function') return;
      const u = ap(e);

      if (eraserMode === 'tap') {
        saveMaskUndoSnapshot();
        instantLocalTapMask(u);
        setStatus('Selecting object...');
        try {
          const prev = Array.isArray(V.erases)
            ? V.erases.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h, patchDataUrl: x.patchDataUrl }))
            : [];
          const res = await fetch('/api/gen/sam-mask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoId: curId, x: u[0], y: u[1], mode: 'tap', previousErases: prev }),
          });
          const j = await res.json();
          if (res.ok && j.maskPngDataUrl) {
            await blendDataUrlOntoMask(j.maskPngDataUrl);
            startShimmerLoop();
            setStatus(`Selected (${j.coveragePct || 0}% area). Tap more objects or press Erase.`);
          }
        } catch (_) {}
      } else if (eraserMode === 'lasso') {
        if (lassoPts.length < 3) {
          lassoPts = [];
          drawEraserOverlay();
          return;
        }
        const poly = lassoPts.slice();
        lassoPts = [];
        saveMaskUndoSnapshot();
        // Immediate local fill inside loop
        ensureMaskSize();
        maskCtx.save();
        maskCtx.globalCompositeOperation = 'source-over';
        maskCtx.fillStyle = 'rgba(255,255,255,0.6)';
        maskCtx.beginPath();
        poly.forEach((p, idx) => {
          const x = p[0] * maskCvs.width, y = p[1] * maskCvs.height;
          if (idx === 0) maskCtx.moveTo(x, y);
          else maskCtx.lineTo(x, y);
        });
        maskCtx.closePath();
        maskCtx.fill();
        maskCtx.restore();
        maskHasInk = true;
        syncEraserBarState();
        startShimmerLoop();

        setStatus('Refining circled object...');
        try {
          const prev = Array.isArray(V.erases)
            ? V.erases.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h, patchDataUrl: x.patchDataUrl }))
            : [];
          const res = await fetch('/api/gen/sam-mask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoId: curId, mode: 'lasso', lassoPoints: poly, previousErases: prev }),
          });
          const j = await res.json();
          if (res.ok && j.maskPngDataUrl) {
            // Undo loose polygon preview and apply refined silhouette
            if (maskHistory.length) {
              const snap = maskHistory.pop();
              maskCtx.putImageData(snap, 0, 0);
            }
            await blendDataUrlOntoMask(j.maskPngDataUrl);
            setStatus(`Object snapped (${j.coveragePct || 0}% area). Press Erase to remove.`);
          }
        } catch (_) {}
      }
      drawEraserOverlay();
    });

    cEl.addEventListener('pointerleave', () => {
      cursorPos = null;
      if (eraserActive) drawEraserOverlay();
    });
  }

  function injectEntryButtons() {
    // 1) In Healing details section right after hln / brush buttons
    const hlnEl = document.getElementById('hln');
    if (hlnEl && !document.getElementById('sg-obj-eraser-btn')) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'sg-obj-eraser-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = '✦ Object Eraser (Tap / Circle)';
      btn.onclick = () => setEraserActive(!eraserActive);
      wrap.appendChild(btn);
      hlnEl.before(wrap);
    }

    // 2) Top Develop bar quick access button
    const topDev = document.querySelector('#top .devonly');
    const svEl = document.getElementById('sv');
    if (topDev && svEl && !document.getElementById('sg-top-eraser-btn')) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.id = 'sg-top-eraser-btn';
      tb.setAttribute('aria-pressed', 'false');
      tb.title = 'Samsung-style Object, Shadow & Reflection Eraser';
      tb.textContent = '✦ Eraser';
      tb.onclick = () => setEraserActive(!eraserActive);
      svEl.after(tb);
    }
  }

  function init() {
    installHealAndLoadWrappers();
    initLensFiltersPanel();
    injectEntryButtons();
    wireCanvasInteractions();

    window.addEventListener('resize', drawEraserOverlay);
    document.getElementById('v')?.addEventListener('scroll', drawEraserOverlay, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && eraserActive) setEraserActive(false);
    });
  }

  window.sgLensFilters = {
    open() {
      if (document.body.dataset.m === 'lib' && typeof setMod === 'function') setMod('dev');
      initLensFiltersPanel();
      if (lensSec) {
        lensSec.open = true;
        try { lensSec.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
      }
      syncLensUI();
    },
    applyPreset(id) {
      const p = LENS_PRESETS.find((x) => x.id === id);
      if (p) applyLensVals(p.vals);
    },
    sync: syncLensUI,
    presets: LENS_PRESETS,
    glassFilters: GLASS_FILTERS,
  };

  window.sgObjectEraser = {
    open() { setEraserActive(true); },
    close() { setEraserActive(false); },
    toggle() { setEraserActive(!eraserActive); },
    isActive: () => eraserActive,
    eraseNow: () => performErase('object', false),
    eraseShadows: () => performErase('shadow', true),
    eraseReflections: () => performErase('reflection', true),
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
