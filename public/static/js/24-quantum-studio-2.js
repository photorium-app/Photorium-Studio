/* Photorium Quantum Studio II: Anamorphic Cinema & Black Pro-Mist, Ansel 11-Zone X-Ray & Skin Truth Radar, Color Harmonics Sculptor, Macro Recorder, Smart Print & Gallery Wall Studio, AI Shoot Storyboard & Contact Sheet */
(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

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

  // ========== 1. Extend Develop Quantum Studio Accordion with Cinema Optics, Zone X-Ray, Harmonics & Macro Recorder ==========
  const qstSec = byId('qst-sec');
  const syncFns = [];

  const setRng = (id, outId, val, min, max, suffix = '') => {
    const el = byId(id);
    const out = byId(outId);
    if (el) {
      el.value = val;
      el.style.setProperty('--p', `${((val - min) / Math.max(1e-5, max - min)) * 100}%`);
    }
    if (out) out.textContent = `${Math.round(val)}${suffix}`;
  };

  const bindLrcRange = (id, outId, key, suffix = '') => {
    const el = byId(id);
    if (!el) return;
    el.oninput = () => {
      const val = Number(el.value);
      lrcObj()[key] = val;
      setRng(id, outId, val, Number(el.min), Number(el.max), suffix);
      if (typeof drawLive === 'function') drawLive();
    };
    el.onchange = () => { if (typeof push === 'function') push(); };
    syncFns.push(() => setRng(id, outId, Number(lrcObj()[key] ?? el.value), Number(el.min), Number(el.max), suffix));
  };

  if (qstSec) {
    const ext = document.createElement('div');
    ext.id = 'qst-sec-ext';
    ext.innerHTML = `
      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Anamorphic Cinema &amp; Optical Diffusion</b>
      <div class="row"><span class="nm">Anamorphic Flare</span><output class="lrc26-num" id="qst-ana-flo">0</output><input type="range" id="qst-ana-fl" min="0" max="100" value="0" aria-label="Anamorphic Flare"></div>
      <div class="row"><span class="nm">Streak Hue (°)</span><output class="lrc26-num" id="qst-ana-hueo">195°</output><input type="range" id="qst-ana-hue" min="0" max="360" value="195" aria-label="Streak Hue"></div>
      <div class="qst-grid-3" style="margin-bottom:6px">
        <button type="button" class="qst-btn" data-anahue="195">Sci-Fi Cyan</button>
        <button type="button" class="qst-btn" data-anahue="34">Warm Amber</button>
        <button type="button" class="qst-btn" data-anahue="330">Neon Rose</button>
      </div>
      <div class="row"><span class="nm">Black Pro-Mist</span><output class="lrc26-num" id="qst-pmisto">0</output><input type="range" id="qst-pmist" min="0" max="100" value="0" aria-label="Black Pro-Mist"></div>
      <div class="row"><span class="nm">Edge Lens Prism</span><output class="lrc26-num" id="qst-prismo">0</output><input type="range" id="qst-prism" min="0" max="100" value="0" aria-label="Edge Lens Prism"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Ansel 11-Zone X-Ray &amp; Skin Truth Radar</b>
      <label class="inline"><input type="checkbox" id="qst-zone-chk"> 11-Zone False-Color X-Ray (Preview Only)</label>
      <div class="qst-zone-bar" title="Zones 0-X: Deep Indigo Shadows -> Emerald 18% Gray -> Amber Skin Zone VI -> Crimson Clipping">
        <span style="background:#240a3d"></span><span style="background:#2e1f8f"></span><span style="background:#1a6be0"></span>
        <span style="background:#1fb8c7"></span><span style="background:#29cc6b"></span><span style="background:#f2c23d"></span>
        <span style="background:#fa8f38"></span><span style="background:#fae675"></span><span style="background:#fa2e4d"></span>
      </div>
      <div class="qst-zone-labels"><span>Z0 Dark</span><span>Z-V 18%</span><span>Z-VI Skin</span><span>Z-X Clip</span></div>
      <div class="qst-grid-2">
        <button type="button" id="qst-skin-scan" class="qst-btn">Skin I-Line Radar</button>
        <button type="button" id="qst-skin-fix" class="qst-btn">Snap Natural Skin</button>
      </div>
      <div id="qst-skin-card" class="qst-dna-card" hidden></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Color Harmonics Palette Sculptor</b>
      <div class="qst-swatches" id="qst-harm-swatches"><span class="muted" style="font-size:11px">Extract dominant colors to inspect harmony</span></div>
      <div class="qst-grid-2">
        <button type="button" id="qst-harm-ext" class="qst-btn">Extract Palette</button>
        <select id="qst-harm-sel" aria-label="Color Harmony Rule">
          <option value="0">Harmony Off</option>
          <option value="1">Teal &amp; Gold Split</option>
          <option value="2">Cobalt &amp; Crimson</option>
          <option value="3">Emerald &amp; Ochre</option>
          <option value="4">Silver Bleach Bypass</option>
          <option value="5">Portra Warm Silk</option>
        </select>
      </div>
      <div class="row"><span class="nm">Harmonic Pull</span><output class="lrc26-num" id="qst-harm-amto">0%</output><input type="range" id="qst-harm-amt" min="0" max="100" value="0" aria-label="Harmonic Pull"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Quantum Macro Workflow Recorder</b>
      <div class="qst-grid-2">
        <button type="button" id="qst-mac-rec" class="qst-btn qst-rec-btn">● Record Macro</button>
        <button type="button" id="qst-mac-del" class="qst-btn">Delete Saved</button>
      </div>
      <label style="margin-top:6px">Saved Macros
        <select id="qst-mac-sel"><option value="">No macros recorded yet</option></select>
      </label>
      <div class="qst-grid-2">
        <button type="button" id="qst-mac-run" class="qst-btn">Run on Frame</button>
        <button type="button" id="qst-mac-batch" class="qst-btn">Batch Selected</button>
      </div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Print &amp; Client Presentation</b>
      <button type="button" id="qst-open-print" class="qst-btn" style="width:100%">Open Smart Print &amp; Gallery Wall Studio…</button>
    `;
    qstSec.appendChild(ext);

    bindLrcRange('qst-ana-fl', 'qst-ana-flo', 'ana_flare');
    bindLrcRange('qst-ana-hue', 'qst-ana-hueo', 'ana_hue', '°');
    bindLrcRange('qst-pmist', 'qst-pmisto', 'pro_mist');
    bindLrcRange('qst-prism', 'qst-prismo', 'lens_prism');
    bindLrcRange('qst-harm-amt', 'qst-harm-amto', 'harm_amt', '%');

    ext.querySelectorAll('[data-anahue]').forEach((b) => {
      b.onclick = () => {
        const ls = lrcObj();
        ls.ana_hue = Number(b.dataset.anahue);
        if ((ls.ana_flare || 0) < 20) ls.ana_flare = 48;
        syncFns.forEach((f) => f());
        redrawAll(true);
        notify(`Anamorphic streak hue set to ${b.textContent}.`);
      };
    });

    const zoneChk = byId('qst-zone-chk');
    zoneChk.onchange = () => {
      lrcObj().zone_xray = zoneChk.checked ? 1 : 0;
      if (typeof draw === 'function') draw();
    };
    syncFns.push(() => { zoneChk.checked = !!lrcObj().zone_xray; });

    const harmSel = byId('qst-harm-sel');
    harmSel.onchange = () => {
      const ls = lrcObj();
      ls.harm_mode = Number(harmSel.value || 0);
      if (ls.harm_mode > 0 && (ls.harm_amt || 0) === 0) ls.harm_amt = 48;
      syncFns.forEach((f) => f());
      redrawAll(true);
    };
    syncFns.push(() => { harmSel.value = String(lrcObj().harm_mode || 0); });
  }

  // ========== 2. Skin Bloodline I-Line Radar & 1-Click Natural Skin Snap ==========
  function analyzeSkinPixels() {
    const cEl = byId('c');
    if (!loaded || !cEl || cEl.width < 8) return null;
    const tc = document.createElement('canvas');
    tc.width = 120;
    tc.height = Math.max(40, Math.round((120 * cEl.height) / Math.max(1, cEl.width)));
    const ctx = tc.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(cEl, 0, 0, tc.width, tc.height);
    const data = ctx.getImageData(0, 0, tc.width, tc.height).data;

    let count = 0;
    let sumHue = 0;
    let sumLum = 0;
    let clipCount = 0;
    let rgBias = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      const s = mx > 0 ? d / mx : 0;
      if (d < 0.02 || s < 0.11 || s > 0.68 || mx < 0.22) continue;
      let h = 0;
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
      // Skin hue corridor (-15° to 46°)
      const hSigned = h > 300 ? h - 360 : h;
      if (hSigned >= -12 && hSigned <= 46) {
        count++;
        sumHue += hSigned;
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sumLum += y;
        if (mx > 0.94) clipCount++;
        rgBias += (r - g);
      }
    }
    if (count < 18) return { found: false, count };
    const meanHue = sumHue / count;
    const meanLum = sumLum / count;
    const zone = Math.round((meanLum * 9 + 1) * 10) / 10;
    const iLineDelta = Math.round((meanHue - 22) * 10) / 10; // Ideal warm-peach I-line ~22°
    const clipPct = Math.round((clipCount / count) * 100);
    return {
      found: true,
      count,
      coveragePct: Math.round((count / (data.length / 4)) * 100),
      meanHue: Math.round(meanHue * 10) / 10,
      iLineDelta,
      zone,
      clipPct,
      rgBias: rgBias / count,
    };
  }

  if (byId('qst-skin-scan')) {
    byId('qst-skin-scan').onclick = () => {
      const res = analyzeSkinPixels();
      const card = byId('qst-skin-card');
      if (!card) return;
      if (!res) { notify('Open a photo in Develop first.'); return; }
      card.hidden = false;
      if (!res.found) {
        card.innerHTML = '<strong>No clear skin-hue region detected</strong><div class="muted" style="margin-top:4px">Try adjusting White Balance if subject skin is strongly tinted.</div>';
        return;
      }
      const status = Math.abs(res.iLineDelta) <= 4 ? 'On I-Line (Natural)' : res.iLineDelta < -4 ? 'Magenta/Red Shift' : 'Yellow/Olive Shift';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between"><strong>Skin Bloodline Radar</strong><span>${esc(status)}</span></div>
        <div class="qst-dna-pills">
          <div class="qst-dna-stat">${res.meanHue}°<span>Skin Hue</span></div>
          <div class="qst-dna-stat">${res.iLineDelta > 0 ? '+' : ''}${res.iLineDelta}°<span>I-Line Δ</span></div>
          <div class="qst-dna-stat">Z-${res.zone}<span>Zone Val</span></div>
          <div class="qst-dna-stat">${res.clipPct}%<span>Highlight Clip</span></div>
        </div>
      `;
    };
  }

  if (byId('qst-skin-fix')) {
    byId('qst-skin-fix').onclick = () => {
      const res = analyzeSkinPixels();
      if (!res || !res.found) { notify('Open a portrait with visible skin to calibrate.'); return; }
      // Pull hue toward natural ~22 deg I-line and place Zone around 5.8 - 6.8
      if (res.iLineDelta < -3) {
        V.ti = Math.round((Number(V.ti || 0) - 0.08) * 100) / 100;
        lrcObj().skin_even = Math.max(Number(lrcObj().skin_even || 0), 38);
      } else if (res.iLineDelta > 4) {
        V.ti = Math.round((Number(V.ti || 0) + 0.07) * 100) / 100;
        V.te = Math.round((Number(V.te || 0) - 0.06) * 100) / 100;
      }
      if (res.zone < 5.5) V.sh = Math.round(Math.min(1, Number(V.sh || 0) + 0.18) * 100) / 100;
      if (res.clipPct > 8) V.hi = Math.round(Math.max(-1, Number(V.hi || 0) - 0.25) * 100) / 100;
      if (window.LRC_SYNC_EXT) window.LRC_SYNC_EXT();
      redrawAll(true);
      byId('qst-skin-scan')?.click();
      notify('Calibrated skin tone toward natural Bloodline I-Line & Zone VI.');
    };
  }

  // ========== 3. Dominant Color Palette Extractor for Harmonics Sculptor ==========
  if (byId('qst-harm-ext')) {
    byId('qst-harm-ext').onclick = () => {
      const cEl = byId('c');
      const swEl = byId('qst-harm-swatches');
      if (!loaded || !cEl || !swEl) { notify('Open a photo first.'); return; }
      const tc = document.createElement('canvas');
      tc.width = 48; tc.height = 48;
      const ctx = tc.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(cEl, 0, 0, 48, 48);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      const buckets = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const qr = Math.round(data[i] / 36) * 36;
        const qg = Math.round(data[i + 1] / 36) * 36;
        const qb = Math.round(data[i + 2] / 36) * 36;
        const key = `${Math.min(255, qr)},${Math.min(255, qg)},${Math.min(255, qb)}`;
        buckets.set(key, (buckets.get(key) || 0) + 1);
      }
      const top5 = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
      swEl.innerHTML = top5
        .map(([rgb]) => {
          const hex = '#' + rgb.split(',').map((n) => Number(n).toString(16).padStart(2, '0')).join('');
          return `<div style="flex:1"><div class="qst-swatch" style="background:${hex}" title="${hex}"></div><div class="qst-swatch-lbl">${hex}</div></div>`;
        })
        .join('');
    };
  }

  // ========== 4. Quantum Macro Workflow Recorder & Batch Apply ==========
  const MACRO_KEY = 'photorium_quantum_macros_v1';
  let REC_BASE = null;

  const loadMacros = () => {
    try {
      const arr = JSON.parse(localStorage.getItem(MACRO_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  };
  const saveMacros = (arr) => {
    try { localStorage.setItem(MACRO_KEY, JSON.stringify(arr.slice(0, 30))); } catch {}
  };

  function renderMacroSelect() {
    const sel = byId('qst-mac-sel');
    if (!sel) return;
    const list = loadMacros();
    sel.innerHTML = list.length
      ? list.map((m, idx) => `<option value="${idx}">${esc(m.name)} (${m.stepCount} params)</option>`).join('')
      : '<option value="">No macros recorded yet</option>';
  }
  renderMacroSelect();

  const captureMacroSnap = () => ({
    V: {
      ex: Number(V.ex || 0), co: Number(V.co || 0), hi: Number(V.hi || 0), sh: Number(V.sh || 0),
      wh: Number(V.wh || 0), bl: Number(V.bl || 0), te: Number(V.te || 0), ti: Number(V.ti || 0),
      vi: Number(V.vi || 0), sa: Number(V.sa || 0), tx: Number(V.tx || 0), cy: Number(V.cy || 0),
      dh: Number(V.dh || 0), sp: Number(V.sp || 0), dl: Number(V.dl || 0), dc: Number(V.dc || 0),
      vg: Number(V.vg || 0), gr: Number(V.gr || 0),
    },
    pts: JSON.parse(JSON.stringify(typeof pts !== 'undefined' ? pts : [[0, 0], [1, 1]])),
    lrc: { ...lrcObj(), lut: null },
  });

  if (byId('qst-mac-rec')) {
    const recBtn = byId('qst-mac-rec');
    recBtn.onclick = () => {
      if (!loaded) { notify('Open a photo in Develop before recording a macro.'); return; }
      if (!REC_BASE) {
        REC_BASE = captureMacroSnap();
        recBtn.classList.add('recording');
        recBtn.textContent = '■ Stop & Save Macro';
        notify('Recording macro — adjust any sliders, 3D relight, cinema optics, or skin tools, then click Stop.');
      } else {
        const after = captureMacroSnap();
        const diffV = {};
        const diffLrc = {};
        let stepCount = 0;
        for (const k of Object.keys(after.V)) {
          if (Math.abs(after.V[k] - REC_BASE.V[k]) > 0.002) {
            diffV[k] = after.V[k];
            stepCount++;
          }
        }
        for (const k of Object.keys(after.lrc)) {
          if (k === 'lut' || k === 'zone_xray' || k === 'lens_depth_vis') continue;
          if (after.lrc[k] !== REC_BASE.lrc[k]) {
            diffLrc[k] = after.lrc[k];
            stepCount++;
          }
        }
        const curveChanged = JSON.stringify(after.pts) !== JSON.stringify(REC_BASE.pts);
        if (curveChanged) stepCount++;
        REC_BASE = null;
        recBtn.classList.remove('recording');
        recBtn.textContent = '● Record Macro';

        if (!stepCount) {
          notify('No slider or Quantum Studio changes detected during recording.');
          return;
        }
        const list = loadMacros();
        const name = `Signature Macro #${list.length + 1}`;
        list.unshift({
          name,
          stepCount,
          V: diffV,
          lrc: diffLrc,
          pts: curveChanged ? after.pts : null,
          createdAt: new Date().toISOString(),
        });
        saveMacros(list);
        renderMacroSelect();
        notify(`Saved "${name}" (${stepCount} changed controls). Run on any photo or batch!`);
      }
    };
  }

  if (byId('qst-mac-del')) {
    byId('qst-mac-del').onclick = () => {
      const sel = byId('qst-mac-sel');
      const idx = Number(sel?.value);
      const list = loadMacros();
      if (!Number.isInteger(idx) || !list[idx]) return;
      const removed = list.splice(idx, 1)[0];
      saveMacros(list);
      renderMacroSelect();
      notify(`Deleted macro "${removed.name}".`);
    };
  }

  if (byId('qst-mac-run')) {
    byId('qst-mac-run').onclick = () => {
      if (!loaded) { notify('Open a photo in Develop first.'); return; }
      const sel = byId('qst-mac-sel');
      const list = loadMacros();
      const m = list[Number(sel?.value)];
      if (!m) { notify('Record a macro first.'); return; }
      Object.assign(V, m.V || {});
      Object.assign(lrcObj(), m.lrc || {});
      if (Array.isArray(m.pts) && typeof pts !== 'undefined') {
        pts = m.pts.map((p) => [...p]);
        if (typeof drawCurve === 'function') drawCurve();
      }
      if (window.LRC_SYNC_EXT) window.LRC_SYNC_EXT();
      redrawAll(true);
      notify(`Executed macro "${m.name}".`);
    };
  }

  if (byId('qst-mac-batch')) {
    byId('qst-mac-batch').onclick = async () => {
      const sel = byId('qst-mac-sel');
      const list = loadMacros();
      const m = list[Number(sel?.value)];
      if (!m) { notify('Record a macro first.'); return; }
      const ids = typeof batchIds === 'function' && batchIds().length
        ? batchIds()
        : (Array.isArray(PH) ? PH.map((p) => p.id) : []);
      if (!ids.length) { notify('Import or select photos in Library first.'); return; }
      try {
        const res = await fetch('/api/ai/macro-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoIds: ids, macro: m }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Macro batch failed');
        if (typeof BAI !== 'undefined' && Array.isArray(j.previousEdits)) {
          const prevMap = {};
          for (const pe of j.previousEdits) prevMap[pe.id] = { es: pe.edit };
          BAI.undo = { prev: prevMap };
          if (typeof baiSync === 'function') baiSync();
        }
        if (typeof refresh === 'function') await refresh();
        notify(`Applied macro "${m.name}" to ${j.updated} photo(s). Undo available in AI Batch.`);
      } catch (err) {
        notify('Macro batch error: ' + err.message);
      }
    };
  }

  // ========== 5. Smart Print & Gallery Wall Studio Modal ==========
  const dlgHost = document.createElement('div');
  dlgHost.innerHTML = `
    <dialog id="qst-print-dlg" aria-labelledby="qst-pr-t">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <h3 id="qst-pr-t" style="margin:0">Smart Print &amp; 3D Gallery Wall Studio</h3>
        <span class="muted" id="qst-pr-dpi">300 DPI Archival Calculator</span>
        <span class="grow"></span>
        <button type="button" id="qst-pr-dl" class="qst-btn on">Export Framed Client Mockup PNG</button>
        <button type="button" id="qst-pr-x" class="qst-btn">Close</button>
      </div>
      <div class="qst-print-layout">
        <div class="qst-wall-stage">
          <canvas id="qst-wall-canvas" width="960" height="680"></canvas>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <label>Wall Context
            <select id="qst-pr-wall">
              <option value="plaster">Warm Museum Plaster</option>
              <option value="concrete">Architectural Studio Concrete</option>
              <option value="slate">Dark Luxury Gallery Slate</option>
            </select>
          </label>
          <label>Frame Material
            <select id="qst-pr-frame">
              <option value="oak">Natural White Oak</option>
              <option value="black">Matte Gallery Black</option>
              <option value="brass">Brushed Champagne Brass</option>
              <option value="acrylic">Frameless Acrylic Float</option>
            </select>
          </label>
          <label>Museum Mat Board
            <select id="qst-pr-mat">
              <option value="white">Crisp Archival White</option>
              <option value="cotton">Warm Rag Cotton</option>
              <option value="black">Deep Charcoal Mat</option>
              <option value="none">Full Bleed (No Mat)</option>
            </select>
          </label>
          <div class="row"><span class="nm">Mat Width</span><output class="lrc26-num" id="qst-pr-mato">14%</output><input type="range" id="qst-pr-matw" min="4" max="24" value="14" aria-label="Mat Width"></div>
          <label>Target Print Preset
            <select id="qst-pr-size">
              <option value="8x10">8 × 10 in (Desk / Gift)</option>
              <option value="16x20" selected>16 × 20 in (Statement Frame)</option>
              <option value="24x36">24 × 36 in (Gallery Anchor)</option>
              <option value="30x40">30 × 40 in (Large Format Museum)</option>
            </select>
          </label>
          <div id="qst-pr-specs" class="qst-dna-card"></div>
        </div>
      </div>
    </dialog>

    <dialog id="qst-story-dlg" aria-labelledby="qst-st-t">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <h3 id="qst-st-t" style="margin:0">AI Shoot Storyboard &amp; Contact Sheet Studio</h3>
        <span class="grow"></span>
        <input type="text" id="qst-st-title" class="in" value="Client Collection Story" style="width:185px" aria-label="Shoot title">
        <select id="qst-st-eng" aria-label="Storyboard engine">
          <option value="local">Local Narrative Engine (Instant)</option>
          <option value="gemini">Gemini 4 Hydrogen Vision (Deep Critique + Email)</option>
        </select>
        <button type="button" id="qst-st-build" class="qst-btn on">Build Storyboard</button>
        <button type="button" id="qst-st-sheet" class="qst-btn">Download Contact Sheet</button>
        <button type="button" id="qst-st-x" class="qst-btn">Close</button>
      </div>
      <div id="qst-story-wrap" class="qst-story-wrap">
        <p class="muted">Click <strong>Build Storyboard</strong> to sequence your shoot into narrative chapters and draft a client delivery email.</p>
      </div>
      <div id="qst-story-email-wrap" hidden style="margin-top:10px;border-top:1px solid rgba(255,255,255,.1);padding-top:10px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <strong style="font-size:12px">Client Delivery Email Draft</strong>
          <button type="button" id="qst-st-copy" class="qst-btn">Copy Email Draft</button>
        </div>
        <textarea id="qst-st-email" class="qst-email-box"></textarea>
      </div>
    </dialog>
  `;
  document.body.appendChild(dlgHost);

  const printDlg = byId('qst-print-dlg');
  const storyDlg = byId('qst-story-dlg');

  function drawWallMockup() {
    const wallCvs = byId('qst-wall-canvas');
    const srcCvs = byId('c');
    if (!wallCvs || !srcCvs || !loaded) return;
    const ctx = wallCvs.getContext('2d');
    const W2 = wallCvs.width, H2 = wallCvs.height;

    const wallType = byId('qst-pr-wall').value;
    const frameType = byId('qst-pr-frame').value;
    const matType = byId('qst-pr-mat').value;
    const matPct = Number(byId('qst-pr-matw').value) / 100;
    byId('qst-pr-mato').textContent = `${byId('qst-pr-matw').value}%`;
    byId('qst-pr-matw').style.setProperty('--p', `${((Number(byId('qst-pr-matw').value) - 4) / 20) * 100}%`);

    // 1. Directional Gallery Spotlight Wall Gradient
    const wallGrad = ctx.createRadialGradient(W2 * 0.5, H2 * 0.25, 40, W2 * 0.5, H2 * 0.52, W2 * 0.72);
    if (wallType === 'concrete') {
      wallGrad.addColorStop(0, '#5a6069');
      wallGrad.addColorStop(1, '#31363d');
    } else if (wallType === 'slate') {
      wallGrad.addColorStop(0, '#2a303c');
      wallGrad.addColorStop(1, '#12151c');
    } else {
      wallGrad.addColorStop(0, '#eae3d8');
      wallGrad.addColorStop(1, '#c5bbb0');
    }
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W2, H2);

    // Subtle wainscot / floor shelf line
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, H2 * 0.88, W2, H2 * 0.12);

    const imgAsp = srcCvs.width / Math.max(1, srcCvs.height);
    let artW = W2 * 0.48;
    let artH = artW / imgAsp;
    if (artH > H2 * 0.56) {
      artH = H2 * 0.56;
      artW = artH * imgAsp;
    }
    const pad = matType === 'none' ? 0 : Math.round(Math.min(artW, artH) * matPct);
    const frameThk = frameType === 'acrylic' ? 4 : 18;
    const outerW = artW + pad * 2 + frameThk * 2;
    const outerH = artH + pad * 2 + frameThk * 2;
    const ox = Math.round((W2 - outerW) / 2);
    const oy = Math.round((H2 - outerH) / 2 - 14);

    // 2. Gallery Drop Shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.46)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = frameType === 'oak' ? '#b88d62' : frameType === 'brass' ? '#c5a66a' : frameType === 'acrylic' ? 'rgba(220,235,245,0.45)' : '#141518';
    ctx.fillRect(ox, oy, outerW, outerH);
    ctx.restore();

    // 3. Frame bevel highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + 1, oy + 1, outerW - 2, outerH - 2);

    // 4. Museum Mat Board
    const mx = ox + frameThk, my = oy + frameThk;
    const mw = outerW - frameThk * 2, mh = outerH - frameThk * 2;
    ctx.fillStyle = matType === 'cotton' ? '#f3ede0' : matType === 'black' ? '#16181e' : '#fafaf8';
    ctx.fillRect(mx, my, mw, mh);

    // Inner mat bevel cutout shadow
    const ax = mx + pad, ay = my + pad;
    if (pad > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(ax - 2, ay - 2, artW + 4, artH + 4);
    }
    ctx.drawImage(srcCvs, ax, ay, artW, artH);

    // 5. Resolution / 300 DPI Suitability Advisor
    const p = Array.isArray(PH) ? PH.find((x) => x.id === curId) : null;
    const pxW = Number((p && p.w) || srcCvs.width);
    const pxH = Number((p && p.h) || srcCvs.height);
    const max300W = (pxW / 300).toFixed(1);
    const max300H = (pxH / 300).toFixed(1);
    const max180W = (pxW / 180).toFixed(1);
    const max180H = (pxH / 180).toFixed(1);
    const [tw, th] = byId('qst-pr-size').value.split('x').map(Number);
    const reqDpi = Math.round(Math.min(pxW / tw, pxH / th));
    const grade = reqDpi >= 240 ? 'Exhibition Grade (Crisp)' : reqDpi >= 150 ? 'Gallery Viewing Grade' : 'Soft at Close Range';

    const specs = byId('qst-pr-specs');
    if (specs) {
      specs.innerHTML = `
        <strong>Print Resolution Telemetry</strong>
        <div class="qst-dna-pills" style="grid-template-columns:repeat(2,1fr);margin-top:6px">
          <div class="qst-dna-stat">${max300W}×${max300H}"<span>Max @ 300 DPI</span></div>
          <div class="qst-dna-stat">${max180W}×${max180H}"<span>Max @ 180 DPI</span></div>
          <div class="qst-dna-stat">${reqDpi} DPI<span>At ${tw}×${th}"</span></div>
          <div class="qst-dna-stat">${pxW}×${pxH}<span>Source Pixels</span></div>
        </div>
        <div class="muted" style="font-size:11px;margin-top:4px">${esc(grade)}</div>
      `;
    }
  }

  function openPrintStudio() {
    if (!loaded || !curId) { notify('Open a photo in Develop first.'); return; }
    printDlg.showModal();
    drawWallMockup();
  }

  if (byId('qst-open-print')) byId('qst-open-print').onclick = openPrintStudio;
  if (byId('qst-pr-x')) byId('qst-pr-x').onclick = () => printDlg.close();
  ['qst-pr-wall', 'qst-pr-frame', 'qst-pr-mat', 'qst-pr-matw', 'qst-pr-size'].forEach((id) => {
    const el = byId(id);
    if (el) el.addEventListener('input', drawWallMockup);
    if (el) el.addEventListener('change', drawWallMockup);
  });
  if (byId('qst-pr-dl')) {
    byId('qst-pr-dl').onclick = async () => {
      const wallCvs = byId('qst-wall-canvas');
      if (!wallCvs) return;
      const blob = await new Promise((r) => wallCvs.toBlob(r, 'image/png'));
      const a = document.createElement('a');
      const u = URL.createObjectURL(blob);
      a.href = u;
      a.download = `gallery-wall-mockup-${curId || 'frame'}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(u), 20000);
      notify('Downloaded Framed Client Gallery Mockup PNG.');
    };
  }

  // ========== 6. AI Shoot Storyboard & Contact Sheet Studio ==========
  let STORY_DATA = null;

  function renderStoryboard() {
    const wrap = byId('qst-story-wrap');
    if (!wrap || !STORY_DATA) return;
    const chs = STORY_DATA.chapters || [];
    wrap.innerHTML = chs.map((ch, cIdx) => `
      <div class="qst-story-ch">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px">
          <strong>${esc(ch.title)}</strong>
          <span class="muted" style="font-size:11px">${esc(ch.arcNote)} (${ch.items.length} frames)</span>
        </div>
        <div class="qst-story-grid">
          ${ch.items.map((it, iIdx) => `
            <div class="qst-story-card">
              <img src="/thumb/${it.photoId}" alt="${esc(it.filename)}">
              <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.filename)}</strong>
              <span class="muted" style="font-size:10px">${esc(it.caption)}</span>
              <div style="display:flex;gap:4px;margin-top:auto">
                <button type="button" class="qst-btn qst-st-mv" data-c="${cIdx}" data-i="${iIdx}" data-d="-1" style="flex:1;padding:2px">◀</button>
                <button type="button" class="qst-btn qst-st-mv" data-c="${cIdx}" data-i="${iIdx}" data-d="1" style="flex:1;padding:2px">▶</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');

    wrap.querySelectorAll('.qst-st-mv').forEach((b) => {
      b.onclick = () => {
        const c = Number(b.dataset.c), i = Number(b.dataset.i), d = Number(b.dataset.d);
        const items = STORY_DATA.chapters[c]?.items;
        if (!items || i + d < 0 || i + d >= items.length) return;
        const [moved] = items.splice(i, 1);
        items.splice(i + d, 0, moved);
        renderStoryboard();
      };
    });

    const emWrap = byId('qst-story-email-wrap');
    const emBox = byId('qst-st-email');
    if (emWrap && emBox) {
      emWrap.hidden = false;
      emBox.value = STORY_DATA.clientEmail || '';
    }
  }

  async function buildStoryboard() {
    const btn = byId('qst-st-build');
    const wrap = byId('qst-story-wrap');
    const engine = byId('qst-st-eng')?.value || 'local';
    const shootTitle = byId('qst-st-title')?.value || 'Client Collection Story';
    const ids = typeof batchIds === 'function' && batchIds().length >= 2
      ? batchIds()
      : (Array.isArray(PH) ? PH.map((p) => p.id) : []);
    if (!ids.length) { notify('Import photos in Library first.'); return; }
    btn.disabled = true;
    wrap.innerHTML = '<p class="muted">Sequencing shoot narrative &amp; grouping story chapters...</p>';
    try {
      const cloud = typeof readAiCfg === 'function' ? readAiCfg() : {};
      const res = await fetch('/api/ai/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photoIds: ids,
          shootTitle,
          engine,
          apiKey: cloud.apiKey || undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Storyboard failed');
      STORY_DATA = j;
      renderStoryboard();
      notify(`Built Storyboard (${j.chapters.length} chapters, ${j.totalPhotos} frames).`);
    } catch (err) {
      wrap.innerHTML = `<p style="color:#fb7185">${esc(err.message)}</p>`;
    } finally {
      btn.disabled = false;
    }
  }

  if (byId('qst-st-eng')) {
    const stEng = byId('qst-st-eng');
    stEng.dataset.selectedEngine = stEng.value;
    stEng.addEventListener('change', (e) => {
      e.target.dataset.selectedEngine = e.target.value;
      const lbl = e.target.options[e.target.selectedIndex]?.textContent || e.target.value;
      notify(`Storyboard engine set to: ${lbl}`);
    });
  }

  async function downloadContactSheet() {
    const items = [];
    if (STORY_DATA && Array.isArray(STORY_DATA.chapters)) {
      for (const ch of STORY_DATA.chapters) {
        for (const it of ch.items) items.push({ ...it, chapter: ch.title });
      }
    } else if (Array.isArray(PH)) {
      for (const p of PH.slice(0, 24)) {
        items.push({ photoId: p.id, filename: p.filename, caption: p.camera || 'Gallery Frame', chapter: 'Contact Sheet' });
      }
    }
    if (!items.length) { notify('No photos available for Contact Sheet.'); return; }
    const cols = 4;
    const rowsN = Math.ceil(items.length / cols);
    const cellW = 360, cellH = 290, pad = 32, headerH = 92;
    const W2 = cols * cellW + pad * 2;
    const H2 = headerH + rowsN * cellH + pad;
    const cvs = document.createElement('canvas');
    cvs.width = W2; cvs.height = H2;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W2, H2);

    const title = byId('qst-st-title')?.value || 'PHOTORIUM ARCHIVAL CONTACT SHEET';
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 26px sans-serif';
    ctx.fillText(title.toUpperCase(), pad, 46);
    ctx.fillStyle = '#64748b';
    ctx.font = '400 14px sans-serif';
    ctx.fillText(`${items.length} Curated Frames · Generated ${new Date().toLocaleDateString()}`, pad, 70);

    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const r = Math.floor(idx / cols), c = idx % cols;
      const x = pad + c * cellW, y = headerH + r * cellH;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = `/thumb/${it.photoId}`;
      });
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x + 8, y + 6, cellW - 16, 210);
      if (img.naturalWidth > 0) {
        const scale = Math.min((cellW - 24) / img.naturalWidth, 200 / img.naturalHeight);
        const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
        ctx.drawImage(img, x + 8 + (cellW - 16 - dw) / 2, y + 11 + (200 - dh) / 2, dw, dh);
      }
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 12px monospace';
      ctx.fillText(`#${String(idx + 1).padStart(2, '0')} ${String(it.filename || '').slice(0, 32)}`, x + 10, y + 234);
      ctx.fillStyle = '#64748b';
      ctx.font = '400 11px sans-serif';
      ctx.fillText(String(it.caption || '').slice(0, 42), x + 10, y + 252);
    }

    const blob = await new Promise((r) => cvs.toBlob(r, 'image/jpeg', 0.94));
    const a = document.createElement('a');
    const u = URL.createObjectURL(blob);
    a.href = u;
    a.download = `contact-sheet-${Date.now()}.jpg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 20000);
    notify(`Exported HD Printable Contact Sheet (${items.length} frames).`);
  }

  function openStoryboardStudio() {
    storyDlg.showModal();
    if (!STORY_DATA) buildStoryboard();
  }

  if (byId('qst-st-x')) byId('qst-st-x').onclick = () => storyDlg.close();
  if (byId('qst-st-build')) byId('qst-st-build').onclick = buildStoryboard;
  if (byId('qst-st-sheet')) byId('qst-st-sheet').onclick = downloadContactSheet;
  if (byId('qst-st-copy')) {
    byId('qst-st-copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(byId('qst-st-email')?.value || '');
        notify('Copied client delivery email draft to clipboard.');
      } catch {
        notify('Select and copy the email draft text.');
      }
    };
  }

  // Inject Storyboard & Contact Sheet buttons into Library DAM & wire LRC_SYNC_EXT
  const damBox = byId('lrc-lib-dam');
  if (damBox) {
    const sRow = document.createElement('div');
    sRow.className = 'lrc-btn-row';
    sRow.style.marginTop = '6px';
    sRow.innerHTML = `
      <button type="button" id="qst-btn-story" class="lrc26-btn-sm">AI Shoot Storyboard</button>
      <button type="button" id="qst-btn-sheet" class="lrc26-btn-sm">Export Contact Sheet</button>
    `;
    const firstDet = damBox.querySelector('details');
    if (firstDet) firstDet.appendChild(sRow);
    else damBox.appendChild(sRow);

    byId('qst-btn-story').onclick = openStoryboardStudio;
    byId('qst-btn-sheet').onclick = downloadContactSheet;
  }

  const prevSyncExt = window.LRC_SYNC_EXT;
  window.LRC_SYNC_EXT = () => {
    if (typeof prevSyncExt === 'function') prevSyncExt();
    for (const fn of syncFns) {
      try { fn(); } catch (_) {}
    }
  };
  if (window.LRC_SYNC_EXT) window.LRC_SYNC_EXT();

  window.QST_OPEN_PRINT_STUDIO = openPrintStudio;
  window.QST_OPEN_STORYBOARD = openStoryboardStudio;
  window.QST_CONTACT_SHEET = downloadContactSheet;
})();
