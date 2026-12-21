/* Photorium Quantum Studio: 3D Relighting Simulator, Portrait Frequency Separation, Solar Atmosphere, Edit DNA Extractor, Social Safe-Zones & Multi-Aspect Export, Synchronized Burst 100% Loupe, Shoot Continuity Equalizer */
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

  // ========== 1. Develop Quantum Studio Panel (3D Relight + Portrait + Atmosphere + Edit DNA + Social Safe-Zone) ==========
  const devPanels = byId('lrc-dev-panels') || byId('pro-dev-sections') || document.querySelector('#p .devonly');
  let SAFE_MODE = 'none'; // none | 4:5 | 9:16 | 16:9 | 1:1
  let SAFE_CX = 0.5;
  let SAFE_CY = 0.5;

  if (devPanels) {
    const sec = document.createElement('details');
    sec.id = 'qst-sec';
    sec.className = 'lrc-pinned-open';
    sec.open = false;
    sec.innerHTML = `
      <summary>Quantum Studio (3D Relight · Portrait · DNA · Social)</summary>

      <b class="hd">3D Studio Relighting Simulator</b>
      <label class="inline"><input type="checkbox" id="qst-rl-on"> Enable 3D Virtual Key-Light</label>
      <div class="qst-orb-wrap">
        <div id="qst-orb" title="Drag to orbit 3D studio key light around subject"><div id="qst-orb-dot"></div></div>
        <div class="qst-orb-meta">
          <div class="qst-readout" id="qst-rl-read">Az 35° · El 38°</div>
          <button type="button" id="qst-rl-auto" class="qst-btn">AI Auto-Relight</button>
          <div class="qst-grid-2">
            <button type="button" class="qst-btn" data-rlp="rembrandt">Rembrandt</button>
            <button type="button" class="qst-btn" data-rlp="butterfly">Butterfly</button>
            <button type="button" class="qst-btn" data-rlp="rim">Rim Edge</button>
            <button type="button" class="qst-btn" data-rlp="softbox">Soft Fill</button>
          </div>
        </div>
      </div>
      <div class="row"><span class="nm">Key Intensity</span><output class="lrc26-num" id="qst-rl-into">45</output><input type="range" id="qst-rl-int" min="0" max="100" value="45" aria-label="Key Intensity"></div>
      <div class="row"><span class="nm">Key Kelvin</span><output class="lrc26-num" id="qst-rl-tmpo">18</output><input type="range" id="qst-rl-tmp" min="-100" max="100" value="18" aria-label="Key Kelvin"></div>
      <div class="row"><span class="nm">Shadow Fill</span><output class="lrc26-num" id="qst-rl-filo">30</output><input type="range" id="qst-rl-fil" min="0" max="100" value="30" aria-label="Shadow Fill"></div>
      <div class="row"><span class="nm">Rim Kick</span><output class="lrc26-num" id="qst-rl-rimo">25</output><input type="range" id="qst-rl-rim" min="0" max="100" value="25" aria-label="Rim Kick"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Portrait Frequency Separation &amp; Iris</b>
      <div class="row"><span class="nm">Skin Smooth</span><output class="lrc26-num" id="qst-sk-smo">0</output><input type="range" id="qst-sk-sm" min="0" max="100" value="0" aria-label="Skin Smooth"></div>
      <div class="row"><span class="nm">Tone Even</span><output class="lrc26-num" id="qst-sk-evo">0</output><input type="range" id="qst-sk-ev" min="0" max="100" value="0" aria-label="Tone Even"></div>
      <div class="row"><span class="nm">Iris Sparkle</span><output class="lrc26-num" id="qst-eye-o">0</output><input type="range" id="qst-eye" min="0" max="100" value="0" aria-label="Iris Sparkle"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Solar Atmosphere &amp; Volumetric Mist</b>
      <div class="row"><span class="nm">Blue ↔ Gold</span><output class="lrc26-num" id="qst-at-to">0</output><input type="range" id="qst-at-t" min="-100" max="100" value="0" aria-label="Blue to Gold Atmosphere"></div>
      <div class="row"><span class="nm">Morning Mist</span><output class="lrc26-num" id="qst-at-mo">0</output><input type="range" id="qst-at-m" min="0" max="100" value="0" aria-label="Morning Mist"></div>
      <div class="qst-grid-3">
        <button type="button" class="qst-btn" data-at="gold">Golden Hr</button>
        <button type="button" class="qst-btn" data-at="blue">Blue Hour</button>
        <button type="button" class="qst-btn" data-at="reset">Clear Sky</button>
      </div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">AI Edit DNA Extractor &amp; Blender</b>
      <div class="qst-grid-2">
        <button type="button" id="qst-dna-cur" class="qst-btn">Extract Frame DNA</button>
        <label class="qst-btn" style="margin:0;display:flex;align-items:center;justify-content:center">
          From Reference…
          <input type="file" id="qst-dna-file" accept="image/*" hidden>
        </label>
      </div>
      <div id="qst-dna-box" class="qst-dna-card" hidden></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Social Safe-Zone Reframer &amp; Pack</b>
      <label>Live Platform Safe-Zone Overlay
        <select id="qst-safe-sel">
          <option value="none">Off</option>
          <option value="4:5">Instagram Feed (4:5)</option>
          <option value="9:16">Reels / TikTok / Shorts (9:16)</option>
          <option value="16:9">YouTube / Cinema (16:9)</option>
          <option value="1:1">Square Grid (1:1)</option>
        </select>
      </label>
      <div class="qst-grid-2">
        <button type="button" id="qst-safe-center" class="qst-btn">AI Subject Center</button>
        <button type="button" id="qst-safe-pack" class="qst-btn">Export 4-Pack</button>
      </div>
    `;
    devPanels.appendChild(sec);

    // Sync helper
    const setRng = (id, outId, val, min, max) => {
      const el = byId(id);
      const out = byId(outId);
      if (el) {
        el.value = val;
        el.style.setProperty('--p', `${((val - min) / (max - min)) * 100}%`);
      }
      if (out) out.textContent = String(Math.round(val));
    };

    const syncOrbDot = (ls) => {
      const az = ((ls.rl_az ?? 35) * Math.PI) / 180;
      const el = Math.max(5, Math.min(85, ls.rl_el ?? 38));
      const rNorm = 1 - el / 90; // top elevation -> center, low elevation -> outer ring
      const px = 50 + Math.cos(az) * rNorm * 40;
      const py = 50 - Math.sin(az) * rNorm * 40;
      const dot = byId('qst-orb-dot');
      if (dot) {
        dot.style.left = `${px}%`;
        dot.style.top = `${py}%`;
      }
      const rd = byId('qst-rl-read');
      if (rd) rd.textContent = `Az ${Math.round(ls.rl_az ?? 35)}° · El ${Math.round(el)}°`;
    };

    const syncQstUI = () => {
      const ls = lrcObj();
      const chk = byId('qst-rl-on');
      if (chk) chk.checked = !!ls.rl_on;
      syncOrbDot(ls);
      setRng('qst-rl-int', 'qst-rl-into', ls.rl_int ?? 45, 0, 100);
      setRng('qst-rl-tmp', 'qst-rl-tmpo', ls.rl_temp ?? 18, -100, 100);
      setRng('qst-rl-fil', 'qst-rl-filo', ls.rl_fill ?? 30, 0, 100);
      setRng('qst-rl-rim', 'qst-rl-rimo', ls.rl_rim ?? 25, 0, 100);
      setRng('qst-sk-sm', 'qst-sk-smo', ls.skin_smooth ?? 0, 0, 100);
      setRng('qst-sk-ev', 'qst-sk-evo', ls.skin_even ?? 0, 0, 100);
      setRng('qst-eye', 'qst-eye-o', ls.eye_pop ?? 0, 0, 100);
      setRng('qst-at-t', 'qst-at-to', ls.atmo_time ?? 0, -100, 100);
      setRng('qst-at-m', 'qst-at-mo', ls.atmo_mist ?? 0, 0, 100);
    };

    const bindRange = (id, outId, key) => {
      const el = byId(id);
      if (!el) return;
      el.oninput = () => {
        const val = Number(el.value);
        lrcObj()[key] = val;
        if (key.startsWith('rl_')) lrcObj().rl_on = 1;
        if (byId('qst-rl-on') && key.startsWith('rl_')) byId('qst-rl-on').checked = true;
        setRng(id, outId, val, Number(el.min), Number(el.max));
        if (typeof drawLive === 'function') drawLive();
      };
      el.onchange = () => { if (typeof push === 'function') push(); };
    };

    byId('qst-rl-on').onchange = (e) => {
      lrcObj().rl_on = e.target.checked ? 1 : 0;
      redrawAll(true);
    };
    bindRange('qst-rl-int', 'qst-rl-into', 'rl_int');
    bindRange('qst-rl-tmp', 'qst-rl-tmpo', 'rl_temp');
    bindRange('qst-rl-fil', 'qst-rl-filo', 'rl_fill');
    bindRange('qst-rl-rim', 'qst-rl-rimo', 'rl_rim');
    bindRange('qst-sk-sm', 'qst-sk-smo', 'skin_smooth');
    bindRange('qst-sk-ev', 'qst-sk-evo', 'skin_even');
    bindRange('qst-eye', 'qst-eye-o', 'eye_pop');
    bindRange('qst-at-t', 'qst-at-to', 'atmo_time');
    bindRange('qst-at-m', 'qst-at-mo', 'atmo_mist');

    // Interactive 3D Light Orb Dragging
    const orb = byId('qst-orb');
    if (orb) {
      let dragging = false;
      const updateOrb = (clientX, clientY) => {
        const r = orb.getBoundingClientRect();
        const dx = (clientX - (r.left + r.width / 2)) / (r.width * 0.42);
        const dy = ((r.top + r.height / 2) - clientY) / (r.height * 0.42);
        const dist = Math.min(1, Math.hypot(dx, dy));
        const az = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
        const el = Math.round(Math.max(5, Math.min(88, (1 - dist) * 85)));
        const ls = lrcObj();
        ls.rl_on = 1;
        ls.rl_az = az;
        ls.rl_el = el;
        const chk = byId('qst-rl-on');
        if (chk) chk.checked = true;
        syncOrbDot(ls);
        if (typeof drawLive === 'function') drawLive();
      };
      orb.onpointerdown = (e) => {
        dragging = true;
        orb.setPointerCapture(e.pointerId);
        updateOrb(e.clientX, e.clientY);
      };
      orb.onpointermove = (e) => { if (dragging) updateOrb(e.clientX, e.clientY); };
      orb.onpointerup = () => { if (dragging) { dragging = false; if (typeof push === 'function') push(); } };
    }

    // Relight Presets & AI Auto-Relight
    const RL_PRESETS = {
      rembrandt: { rl_on: 1, rl_az: 42, rl_el: 40, rl_int: 55, rl_temp: 18, rl_fill: 24, rl_rim: 30 },
      butterfly: { rl_on: 1, rl_az: 90, rl_el: 54, rl_int: 48, rl_temp: 12, rl_fill: 42, rl_rim: 18 },
      rim: { rl_on: 1, rl_az: -155, rl_el: 22, rl_int: 34, rl_temp: -22, rl_fill: 28, rl_rim: 68 },
      softbox: { rl_on: 1, rl_az: 25, rl_el: 30, rl_int: 38, rl_temp: 8, rl_fill: 60, rl_rim: 15 },
    };
    sec.querySelectorAll('[data-rlp]').forEach((b) => {
      b.onclick = () => {
        Object.assign(lrcObj(), RL_PRESETS[b.dataset.rlp]);
        syncQstUI();
        redrawAll(true);
        notify(`Applied 3D studio key-light: ${b.textContent}.`);
      };
    });

    byId('qst-rl-auto').onclick = async () => {
      if (!loaded || !curId) { notify('Open a photo in Develop first.'); return; }
      const btn = byId('qst-rl-auto');
      btn.disabled = true;
      try {
        const res = await fetch('/api/ai/auto-relight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoId: curId }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Auto relight failed');
        Object.assign(lrcObj(), j.relight || {});
        syncQstUI();
        redrawAll(true);
        notify(j.note || 'AI Auto-Relight applied.');
      } catch (err) {
        notify('Auto-Relight error: ' + err.message);
      } finally {
        btn.disabled = false;
      }
    };

    // Atmosphere quick presets
    sec.querySelectorAll('[data-at]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.at;
        const ls = lrcObj();
        if (k === 'gold') { ls.atmo_time = 68; ls.atmo_mist = 24; }
        else if (k === 'blue') { ls.atmo_time = -68; ls.atmo_mist = 18; }
        else { ls.atmo_time = 0; ls.atmo_mist = 0; }
        syncQstUI();
        redrawAll(true);
      };
    });

    // AI Edit DNA Extractor & Live 0-100% Blender
    let ACTIVE_DNA = null;
    let DNA_BASE = null;

    const captureBase = () => ({
      V: {
        ex: Number(V.ex || 0), co: Number(V.co || 0), hi: Number(V.hi || 0),
        sh: Number(V.sh || 0), bl: Number(V.bl || 0), te: Number(V.te || 0),
        vi: Number(V.vi || 0), sa: Number(V.sa || 0),
      },
      pts: JSON.parse(JSON.stringify(typeof pts !== 'undefined' ? pts : [[0, 0], [1, 1]])),
      lrc: { ...lrcObj() },
    });

    const blendDna = (pct) => {
      if (!ACTIVE_DNA || !DNA_BASE || !loaded) return;
      const t = Math.max(0, Math.min(1, pct / 100));
      const lerp = (a, b) => Math.round((a + (b - a) * t) * 1000) / 1000;
      for (const k of Object.keys(DNA_BASE.V)) {
        if (k in ACTIVE_DNA.V) V[k] = lerp(DNA_BASE.V[k], ACTIVE_DNA.V[k]);
      }
      if (Array.isArray(ACTIVE_DNA.pts) && ACTIVE_DNA.pts.length === 5 && typeof pts !== 'undefined') {
        const base5 = [0, 0.25, 0.5, 0.75, 1].map((x) => [x, x]);
        pts = ACTIVE_DNA.pts.map((p, idx) => [p[0], lerp(base5[idx][1], p[1])]);
        if (typeof drawCurve === 'function') drawCurve();
      }
      const ls = lrcObj();
      for (const k of ['cg_sh_s', 'cg_md_s', 'cg_hi_s', 'halation', 'grain_amt']) {
        if (k in ACTIVE_DNA.lrc) ls[k] = lerp(DNA_BASE.lrc[k] || 0, ACTIVE_DNA.lrc[k]);
      }
      if (t > 0.02) {
        if (ACTIVE_DNA.lrc.cg_sh_s > 0) ls.cg_sh_h = ACTIVE_DNA.lrc.cg_sh_h;
        if (ACTIVE_DNA.lrc.cg_md_s > 0) ls.cg_md_h = ACTIVE_DNA.lrc.cg_md_h;
        if (ACTIVE_DNA.lrc.cg_hi_s > 0) ls.cg_hi_h = ACTIVE_DNA.lrc.cg_hi_h;
      }
      if (typeof sync === 'function') sync();
      if (typeof drawLive === 'function') drawLive();
    };

    const renderDnaCard = (dna) => {
      ACTIVE_DNA = dna;
      DNA_BASE = captureBase();
      const box = byId('qst-dna-box');
      if (!box) return;
      box.hidden = false;
      const m = dna.metrics || {};
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px">
          <strong>${esc(dna.name)}</strong>
          <span class="muted" style="font-size:10px">${esc(dna.sourceLabel)}</span>
        </div>
        <div class="qst-dna-pills">
          <div class="qst-dna-stat">${m.blackLift ?? 0}%<span>Black Lift</span></div>
          <div class="qst-dna-stat">${m.dynamicSpread ?? 0}%<span>Spread</span></div>
          <div class="qst-dna-stat">${m.warmthIndex ?? 0}<span>Warmth</span></div>
          <div class="qst-dna-stat">${m.chromaIndex ?? 0}%<span>Chroma</span></div>
        </div>
        <div class="row"><span class="nm">DNA Blend</span><output class="lrc26-num" id="qst-dna-bo">75%</output><input type="range" id="qst-dna-b" min="0" max="100" value="75" aria-label="DNA Blend"></div>
      `;
      const sl = byId('qst-dna-b');
      sl.style.setProperty('--p', '75%');
      blendDna(75);
      if (typeof push === 'function') push();
      sl.oninput = () => {
        byId('qst-dna-bo').textContent = `${sl.value}%`;
        sl.style.setProperty('--p', `${sl.value}%`);
        blendDna(Number(sl.value));
      };
      sl.onchange = () => { if (typeof push === 'function') push(); };
    };

    const runDnaExtract = async (payload) => {
      const res = await fetch('/api/ai/dna-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'DNA extraction failed');
      renderDnaCard(j.dna);
      notify(`Extracted "${j.dna.name}" — scrub DNA Blend 0–100% to tune.`);
    };

    byId('qst-dna-cur').onclick = () => {
      if (!curId) { notify('Open a photo first.'); return; }
      runDnaExtract({ photoId: curId }).catch((e) => notify(e.message));
    };

    byId('qst-dna-file').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const dataUrl = await new Promise((ok, no) => {
        const r = new FileReader();
        r.onload = () => ok(r.result);
        r.onerror = no;
        r.readAsDataURL(file);
      });
      e.target.value = '';
      runDnaExtract({ imageDataUrl: dataUrl, label: file.name }).catch((err) => notify(err.message));
    };

    // Social Safe-Zone Overlay & 4-Aspect Export Pack
    const viewEl = byId('v');
    const cEl = byId('c');
    let safeOv = null;
    if (viewEl) {
      safeOv = document.createElement('canvas');
      safeOv.id = 'qst-safe-ov';
      safeOv.hidden = true;
      viewEl.appendChild(safeOv);
    }

    const RATIO_MAP = { '4:5': 4 / 5, '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1 };

    function computeSafeRect(w, h, ratio) {
      const imgRatio = w / Math.max(1, h);
      let rw = w, rh = h;
      if (imgRatio > ratio) {
        rh = h;
        rw = Math.round(h * ratio);
      } else {
        rw = w;
        rh = Math.round(w / ratio);
      }
      const rx = Math.max(0, Math.min(w - rw, Math.round(SAFE_CX * w - rw / 2)));
      const ry = Math.max(0, Math.min(h - rh, Math.round(SAFE_CY * h - rh / 2)));
      return { rx, ry, rw, rh };
    }

    function drawSafeZoneOverlay() {
      if (!safeOv || !cEl || !loaded || SAFE_MODE === 'none' || (typeof mod !== 'undefined' && mod !== 'dev')) {
        if (safeOv) safeOv.hidden = true;
        return;
      }
      const ratio = RATIO_MAP[SAFE_MODE];
      if (!ratio) { safeOv.hidden = true; return; }
      const b = cEl.getBoundingClientRect();
      const a = viewEl.getBoundingClientRect();
      safeOv.hidden = false;
      safeOv.style.left = `${b.left - a.left + viewEl.scrollLeft}px`;
      safeOv.style.top = `${b.top - a.top + viewEl.scrollTop}px`;
      safeOv.style.width = `${b.width}px`;
      safeOv.style.height = `${b.height}px`;
      const dpr = devicePixelRatio || 1;
      const pw = Math.max(1, Math.round(b.width * dpr));
      const ph = Math.max(1, Math.round(b.height * dpr));
      if (safeOv.width !== pw || safeOv.height !== ph) { safeOv.width = pw; safeOv.height = ph; }
      const ctx = safeOv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W2 = b.width, H2 = b.height;
      ctx.clearRect(0, 0, W2, H2);

      const { rx, ry, rw, rh } = computeSafeRect(W2, H2, ratio);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.rect(0, 0, W2, H2);
      ctx.rect(rx, ry, rw, rh);
      ctx.fill('evenodd');

      ctx.strokeStyle = '#3dd6ff';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rx, ry, rw, rh);

      // Platform HUD unsafe zones (e.g., Reels bottom captions & right buttons)
      ctx.fillStyle = 'rgba(255, 86, 120, 0.22)';
      ctx.strokeStyle = 'rgba(255, 86, 120, 0.65)';
      ctx.lineWidth = 1;
      if (SAFE_MODE === '9:16') {
        ctx.fillRect(rx, ry, rw, rh * 0.13);
        ctx.fillRect(rx, ry + rh * 0.74, rw, rh * 0.26);
        ctx.fillRect(rx + rw * 0.82, ry + rh * 0.42, rw * 0.18, rh * 0.32);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '600 10px sans-serif';
        ctx.fillText('REELS / TIKTOK SAFE CENTER', rx + 8, ry + rh * 0.13 + 14);
      } else {
        ctx.strokeRect(rx + rw * 0.06, ry + rh * 0.06, rw * 0.88, rh * 0.88);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '600 10px sans-serif';
        ctx.fillText(`${SAFE_MODE} SAFE AREA`, rx + 8, ry + 16);
      }
    }

    if (typeof window.draw === 'function') {
      const _drawPrev = window.draw;
      window.draw = function () {
        const r = _drawPrev.apply(this, arguments);
        drawSafeZoneOverlay();
        return r;
      };
    }

    byId('qst-safe-sel').onchange = (e) => {
      SAFE_MODE = e.target.value;
      drawSafeZoneOverlay();
    };

    byId('qst-safe-center').onclick = () => {
      if (!loaded || typeof SRC === 'undefined' || !SRC) { notify('Open a photo first.'); return; }
      let sumX = 0, sumY = 0, sumW = 0;
      const step = Math.max(4, Math.floor(Math.sqrt((W * H) / 12000)));
      for (let y = step; y < H - step; y += step) {
        for (let x = step; x < W - step; x += step) {
          const i = (y * W + x) * 4;
          const r = (y * W + x + step) * 4;
          const d = ((y + step) * W + x) * 4;
          const grad = Math.abs(SRC[i] - SRC[r]) + Math.abs(SRC[i + 1] - SRC[d + 1]);
          const w = grad * grad;
          sumX += (x / W) * w;
          sumY += (y / H) * w;
          sumW += w;
        }
      }
      if (sumW > 0) {
        SAFE_CX = Math.max(0.15, Math.min(0.85, sumX / sumW));
        SAFE_CY = Math.max(0.15, Math.min(0.85, sumY / sumW));
      }
      if (SAFE_MODE === 'none') {
        SAFE_MODE = '4:5';
        byId('qst-safe-sel').value = '4:5';
      }
      drawSafeZoneOverlay();
      notify(`Smart subject anchor locked at (${Math.round(SAFE_CX * 100)}%, ${Math.round(SAFE_CY * 100)}%).`);
    };

    byId('qst-safe-pack').onclick = async () => {
      if (!loaded || !cEl || !curId) { notify('Open a photo in Develop first.'); return; }
      const photo = Array.isArray(PH) ? PH.find((x) => x.id === curId) : null;
      const stem = ((photo && photo.filename) || `photo-${curId}`).replace(/\.[^.]+$/, '');
      const wasBf = bf.checked;
      const prevSpl = typeof SPL !== 'undefined' ? SPL : 0;
      bf.checked = false;
      if (typeof SPL !== 'undefined') SPL = 0;
      if (typeof FULL !== 'undefined') FULL = 1;
      if (typeof draw === 'function') draw();
      if (typeof FULL !== 'undefined') FULL = 0;

      const specs = [
        ['4x5-IG-Feed', 4 / 5],
        ['9x16-Reels', 9 / 16],
        ['16x9-Cinema', 16 / 9],
        ['1x1-Square', 1],
      ];
      for (const [label, ratio] of specs) {
        const { rx, ry, rw, rh } = computeSafeRect(cEl.width, cEl.height, ratio);
        const out = document.createElement('canvas');
        out.width = rw;
        out.height = rh;
        out.getContext('2d').drawImage(cEl, rx, ry, rw, rh, 0, 0, rw, rh);
        const blob = await new Promise((res) => out.toBlob(res, 'image/jpeg', 0.94));
        const a = document.createElement('a');
        const u = URL.createObjectURL(blob);
        a.href = u;
        a.download = `${stem}-${label}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 20000);
        await new Promise((r) => setTimeout(r, 180));
      }
      bf.checked = wasBf;
      if (typeof SPL !== 'undefined') SPL = prevSpl;
      if (typeof draw === 'function') draw();
      notify(`Exported 4-Aspect Social Pack (${specs.map((s) => s[0]).join(', ')}).`);
    };

    // Hook into LRC sync & Clean Pro menu
    const prevExt = window.LRC_SYNC_EXT;
    window.LRC_SYNC_EXT = () => {
      if (typeof prevExt === 'function') prevExt();
      syncQstUI();
    };
    syncQstUI();

    const devMenu = byId('lrc-menu-dev');
    if (devMenu) {
      const coreSec = devMenu.querySelector('.lrc-dd-sec');
      if (coreSec) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lrc-dd-item';
        btn.innerHTML = '<span class="lrc-dd-item-main"><strong>Quantum Studio (3D Relight · DNA · Social)</strong><small>Virtual key light, portrait skin/iris, Edit DNA &amp; 4-aspect pack</small></span><span class="lrc-dd-k">QST</span>';
        btn.onclick = () => {
          devMenu.hidden = true;
          if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) window.setMod('dev');
          sec.classList.add('lrc-pinned-open');
          sec.open = true;
          try { sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        };
        coreSec.appendChild(btn);
      }
    }
  }

  // ========== 2. Synchronized Burst 100% Loupe Modal & Shoot Continuity Equalizer (Library DAM) ==========
  const burstHost = document.createElement('div');
  burstHost.innerHTML = `
    <dialog id="qst-burst-dlg" aria-labelledby="qst-burst-t">
      <div class="qst-burst-bar">
        <h3 id="qst-burst-t" style="margin:0">Synchronized Burst 100% Loupe</h3>
        <span class="muted" id="qst-burst-sub">Drag any pane to pan all frames simultaneously</span>
        <span class="grow"></span>
        <label style="display:flex;align-items:center;gap:4px;font-size:12px">Zoom
          <select id="qst-burst-zm">
            <option value="1.6">160%</option>
            <option value="2.4" selected>240%</option>
            <option value="3.5">350%</option>
          </select>
        </label>
        <button type="button" id="qst-burst-auto" class="qst-btn">Pick Sharpest &amp; Reject Rest</button>
        <button type="button" id="qst-burst-x" class="qst-btn">Close</button>
      </div>
      <div id="qst-burst-grid" class="qst-burst-grid"></div>
    </dialog>
  `;
  document.body.appendChild(burstHost);

  const burstDlg = byId('qst-burst-dlg');
  let BURST_ITEMS = []; // { photo, img, focusScore }
  let LOUPE_PAN_X = 0.5;
  let LOUPE_PAN_Y = 0.42;
  let LOUPE_ZM = 2.4;

  function renderBurstPanes() {
    const grid = byId('qst-burst-grid');
    if (!grid) return;
    const maxSharp = Math.max(1, ...BURST_ITEMS.map((x) => x.focusScore));
    grid.innerHTML = BURST_ITEMS.map((item, idx) => {
      const p = item.photo;
      const isSharpest = item.focusScore === maxSharp && BURST_ITEMS.length > 1;
      const cls = p.flag === 'picked' ? 'picked' : p.flag === 'rejected' ? 'rejected' : '';
      return `
        <div class="qst-loupe-card ${cls}" data-bidx="${idx}">
          <div style="display:flex;align-items:center;gap:6px;font-size:11.5px">
            <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.filename)}</strong>
            <span class="grow"></span>
            ${isSharpest ? '<span style="color:#3dd6ff;font-weight:700">★ Sharpest</span>' : ''}
            <span class="lrc26-num muted">${item.focusScore.toFixed(1)}</span>
          </div>
          <div class="qst-loupe-view" data-lv="${idx}"><canvas width="360" height="270"></canvas></div>
          <div class="qst-loupe-foot">
            <span>${p.flag === 'picked' ? '✓ Picked' : p.flag === 'rejected' ? '✕ Rejected' : 'Unflagged'}</span>
            <span style="display:flex;gap:4px">
              <button type="button" class="qst-btn qst-bf" data-id="${p.id}" data-f="picked">Pick (P)</button>
              <button type="button" class="qst-btn qst-bf" data-id="${p.id}" data-f="rejected">Reject (X)</button>
            </span>
          </div>
        </div>
      `;
    }).join('');

    const drawAllCanvases = () => {
      grid.querySelectorAll('.qst-loupe-view').forEach((box) => {
        const idx = Number(box.dataset.lv);
        const item = BURST_ITEMS[idx];
        const cvs = box.querySelector('canvas');
        if (!item || !item.img || !item.img.complete || !cvs) return;
        const ctx = cvs.getContext('2d');
        const iw = item.img.naturalWidth || 800;
        const ih = item.img.naturalHeight || 600;
        const sw = Math.max(40, iw / LOUPE_ZM);
        const sh = Math.max(30, ih / LOUPE_ZM);
        const sx = Math.max(0, Math.min(iw - sw, LOUPE_PAN_X * iw - sw / 2));
        const sy = Math.max(0, Math.min(ih - sh, LOUPE_PAN_Y * ih - sh / 2));
        ctx.clearRect(0, 0, cvs.width, cvs.height);
        ctx.drawImage(item.img, sx, sy, sw, sh, 0, 0, cvs.width, cvs.height);
        ctx.strokeStyle = 'rgba(61, 214, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cvs.width / 2 - 14, cvs.height / 2 - 14, 28, 28);
      });
    };

    grid.querySelectorAll('.qst-loupe-view').forEach((box) => {
      let drag = null;
      box.onpointerdown = (e) => {
        drag = { x: e.clientX, y: e.clientY, px: LOUPE_PAN_X, py: LOUPE_PAN_Y };
        box.setPointerCapture(e.pointerId);
      };
      box.onpointermove = (e) => {
        if (!drag) return;
        const r = box.getBoundingClientRect();
        LOUPE_PAN_X = Math.max(0.05, Math.min(0.95, drag.px - (e.clientX - drag.x) / (r.width * LOUPE_ZM)));
        LOUPE_PAN_Y = Math.max(0.05, Math.min(0.95, drag.py - (e.clientY - drag.y) / (r.height * LOUPE_ZM)));
        drawAllCanvases();
      };
      box.onpointerup = () => { drag = null; };
    });

    grid.querySelectorAll('.qst-bf').forEach((b) => {
      b.onclick = async () => {
        const id = Number(b.dataset.id);
        const flag = b.dataset.f;
        if (typeof patch === 'function') await patch(id, { flag });
        const item = BURST_ITEMS.find((x) => x.photo.id === id);
        if (item) item.photo.flag = flag;
        renderBurstPanes();
      };
    });

    drawAllCanvases();
  }

  async function openBurstLoupe() {
    const ids = typeof batchIds === 'function' && batchIds().length >= 2
      ? batchIds().slice(0, 6)
      : (Array.isArray(PH) ? PH.slice(0, 4).map((p) => p.id) : []);
    if (ids.length < 2) {
      notify('Select 2–6 burst photos in Library to open Synchronized 100% Loupe.');
      return;
    }
    LOUPE_PAN_X = 0.5;
    LOUPE_PAN_Y = 0.42;
    BURST_ITEMS = [];
    burstDlg.showModal();
    byId('qst-burst-grid').innerHTML = '<p class="muted" style="padding:16px">Loading full-detail burst previews &amp; computing acutance...</p>';

    for (const id of ids) {
      const photo = PH.find((x) => x.id === id);
      if (!photo) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = `/img/${id}?size=1400`;
      });
      BURST_ITEMS.push({ photo: { ...photo }, img, focusScore: Number(photo.sharp || 10) });
    }
    renderBurstPanes();
  }

  if (byId('qst-burst-x')) byId('qst-burst-x').onclick = () => burstDlg.close();
  if (byId('qst-burst-zm')) {
    byId('qst-burst-zm').onchange = (e) => {
      LOUPE_ZM = Number(e.target.value) || 2.4;
      renderBurstPanes();
    };
  }
  if (byId('qst-burst-auto')) {
    byId('qst-burst-auto').onclick = async () => {
      if (!BURST_ITEMS.length) return;
      const best = [...BURST_ITEMS].sort((a, b) => b.focusScore - a.focusScore)[0];
      for (const item of BURST_ITEMS) {
        const flag = item === best ? 'picked' : 'rejected';
        if (typeof patch === 'function') await patch(item.photo.id, { flag });
        item.photo.flag = flag;
      }
      renderBurstPanes();
      notify(`Picked sharpest frame "${best.photo.filename}" and rejected ${BURST_ITEMS.length - 1} burst duplicates.`);
    };
  }

  async function runContinuityEqualizer() {
    const ids = typeof batchIds === 'function' && batchIds().length >= 2
      ? batchIds()
      : (Array.isArray(PH) ? PH.map((p) => p.id) : []);
    if (ids.length < 2) {
      notify('Import or select at least 2 photos to equalize shoot continuity.');
      return;
    }
    notify(`Equalizing exposure, warmth & contrast continuity across ${ids.length} photos...`);
    try {
      const res = await fetch('/api/ai/continuity-equalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: ids, anchorId: selId || undefined }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Continuity equalize failed');
      if (typeof BAI !== 'undefined' && Array.isArray(j.previousEdits)) {
        const prevMap = {};
        for (const pe of j.previousEdits) prevMap[pe.id] = { es: pe.edit };
        BAI.undo = { prev: prevMap };
        if (typeof baiSync === 'function') baiSync();
      }
      if (typeof refresh === 'function') await refresh();
      notify(`Shoot Continuity Locked on ${j.updated} photos (Target Luma ${j.target.luminancePct}%). Undo available in AI Batch.`);
    } catch (err) {
      notify('Continuity Equalizer error: ' + err.message);
    }
  }

  // Inject Library DAM triggers into #lrc-lib-dam
  const damBox = byId('lrc-lib-dam');
  if (damBox) {
    const qRow = document.createElement('div');
    qRow.className = 'lrc-btn-row';
    qRow.style.marginTop = '6px';
    qRow.innerHTML = `
      <button type="button" id="qst-btn-burst" class="lrc26-btn-sm">Burst 100% Sync Loupe</button>
      <button type="button" id="qst-btn-cont" class="lrc26-btn-sm">Shoot Continuity Lock</button>
    `;
    const firstDet = damBox.querySelector('details');
    if (firstDet) firstDet.appendChild(qRow);
    else damBox.appendChild(qRow);

    byId('qst-btn-burst').onclick = openBurstLoupe;
    byId('qst-btn-cont').onclick = runContinuityEqualizer;
  }

  // Expose quick global triggers for Command Palette / Shortcuts
  window.QST_OPEN_BURST = openBurstLoupe;
  window.QST_CONTINUITY = runContinuityEqualizer;
})();
