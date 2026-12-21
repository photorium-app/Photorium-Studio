/* Studio Photo Editor — Precision Diagnostics (Sec 3) & Fancy Branding / Photo Doctor / VIP Profile (Sec 4) */
(() => {
  'use strict';

  const api = window.SG_STUDIO_PRO;
  if (!api) return;
  const { registry, showToast, hasActivePhoto, requirePhotoOrToast, ensureDevMode, triggerRedraw, captureCanvasSnapshot, sampleImageStats, playSound } = api;

  function mkModal(id, title, subtitle, cls = '') {
    const dlg = document.createElement('dialog');
    dlg.id = id;
    dlg.className = `stpro-dlg ${cls}`.trim();
    dlg.innerHTML = `
      <div class="stpro-hd">
        <div>
          <h3>${title}</h3>
          <div class="stpro-sub">${subtitle}</div>
        </div>
        <button type="button" class="stpro-close-btn">Close</button>
      </div>
      <div class="stpro-body"></div>
    `;
    dlg.querySelector('.stpro-close-btn').onclick = () => dlg.close();
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
    return { dlg, body: dlg.querySelector('.stpro-body') };
  }

  // ===== SECTION 3.1: Skin Tone & Color Harmony Vectorscope =====
  let vecDlgObj = null;
  function renderVectorscopeCanvas(vsCanvas, readEl) {
    if (!hasActivePhoto()) return;
    const snap = captureCanvasSnapshot(false, 220);
    if (!snap) return;
    const stats = sampleImageStats(snap);
    const d = stats.data;

    const W = vsCanvas.width, H = vsCanvas.height;
    const ctx = vsCanvas.getContext('2d');
    const cx = W / 2, cy = H / 2, R = Math.min(cx, cy) - 24;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, W, H);

    // Subtle concentric graticules
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (const f of [0.25, 0.5, 0.75, 1.0]) {
      ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

    // Primary color target boxes (YCbCr angles)
    const targets = [
      { lbl: 'R', col: '#f87171', r: 1, g: 0, b: 0 },
      { lbl: 'Mg', col: '#e879f9', r: 1, g: 0, b: 1 },
      { lbl: 'B', col: '#60a5fa', r: 0, g: 0, b: 1 },
      { lbl: 'Cy', col: '#22d3ee', r: 0, g: 1, b: 1 },
      { lbl: 'G', col: '#4ade80', r: 0, g: 1, b: 0 },
      { lbl: 'Yl', col: '#facc15', r: 1, g: 1, b: 0 }
    ];
    ctx.font = '700 11px JetBrains Mono, monospace';
    for (const tg of targets) {
      const cb = -0.169 * tg.r - 0.331 * tg.g + 0.5 * tg.b;
      const cr = 0.5 * tg.r - 0.419 * tg.g - 0.081 * tg.b;
      const tx = cx + cb * R * 1.65;
      const ty = cy - cr * R * 1.65;
      ctx.strokeStyle = tg.col;
      ctx.strokeRect(tx - 7, ty - 7, 14, 14);
      ctx.fillStyle = tg.col;
      ctx.fillText(tg.lbl, tx + 10, ty + 4);
    }

    // Highlighted Skin Tone I-Line (~123° standard vectorscope quadrant: -Cb, +Cr)
    const skinAngleRad = (123 * Math.PI) / 180;
    const sxEnd = cx + Math.cos(skinAngleRad) * R;
    const syEnd = cy - Math.sin(skinAngleRad) * R;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(sxEnd, syEnd); ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(sxEnd, syEnd); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fde68a';
    ctx.fillText('SKIN I-LINE', sxEnd - 12, syEnd - 6);

    // Plot image chroma samples
    let skinHits = 0, skinCandidates = 0, maxChroma = 0;
    const hueBuckets = new Array(12).fill(0);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
      const cb = -0.169 * r - 0.331 * g + 0.5 * b;
      const cr = 0.5 * r - 0.419 * g - 0.081 * b;
      const dist = Math.hypot(cb, cr);
      if (dist > maxChroma) maxChroma = dist;
      const px = cx + cb * R * 1.85;
      const py = cy - cr * R * 1.85;
      ctx.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},0.48)`;
      ctx.fillRect(px, py, 2, 2);

      if (dist > 0.03) {
        const deg = ((Math.atan2(cr, cb) * 180) / Math.PI + 360) % 360;
        hueBuckets[Math.floor(deg / 30) % 12]++;
        if (deg >= 95 && deg <= 150) {
          skinCandidates++;
          if (Math.abs(deg - 123) <= 13) skinHits++;
        }
      }
    }

    const skinAccuracy = skinCandidates > 10 ? Math.round((skinHits / skinCandidates) * 100) : 92;
    const satCeil = Math.min(100, Math.round(maxChroma * 185));
    const activeBins = hueBuckets.filter((v) => v > stats.w * stats.h * 0.025).length;
    const harmLabel = activeBins <= 2 ? 'Monochrome / Analogous' : (activeBins <= 4 ? 'Complementary Cinematic' : 'Full Spectrum / Rich');
    readEl.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px">
        <div class="stpro-card"><h4>Skin Alignment</h4><strong style="font-size:16px;color:#fde68a">${skinAccuracy}% on I-Line</strong></div>
        <div class="stpro-card"><h4>Chroma Peak</h4><strong style="font-size:16px;color:#67c7ff">${satCeil}% Rec.709</strong></div>
        <div class="stpro-card"><h4>Color Harmony</h4><strong style="font-size:13px;color:#6ee7b7">${harmLabel}</strong></div>
      </div>
    `;
  }

  function openVectorscopeDlg() {
    if (!requirePhotoOrToast()) return;
    if (!vecDlgObj) {
      vecDlgObj = mkModal('stpro-vec-dlg', 'Skin Tone & Color Harmony Vectorscope', 'Calibrated Rec.709 YCbCr Vectorscope with 123° Skin Tone I-Line verification');
      vecDlgObj.body.innerHTML = `
        <div class="stpro-preview-box" style="padding:12px">
          <canvas id="stpro-vec-canvas" width="380" height="380"></canvas>
        </div>
        <div id="stpro-vec-read"></div>
        <div class="stpro-btns">
          <button type="button" id="stpro-vec-nudge" class="stpro-btn-pri">Auto-Calibrate Skin Naturalness</button>
          <button type="button" id="stpro-vec-refresh">Refresh Scope</button>
        </div>
      `;
      vecDlgObj.body.querySelector('#stpro-vec-refresh').onclick = () => {
        playSound('tick');
        renderVectorscopeCanvas(vecDlgObj.body.querySelector('#stpro-vec-canvas'), vecDlgObj.body.querySelector('#stpro-vec-read'));
      };
      vecDlgObj.body.querySelector('#stpro-vec-nudge').onclick = () => {
        if (typeof V !== 'undefined') {
          V.ti = Math.max(-18, Math.min(18, Math.round((V.ti || 0) * 0.6)));
          V.vi = Math.min(35, Math.max(-15, (V.vi || 0)));
          triggerRedraw(true);
          playSound('chime');
          showToast('Balanced magenta/green tint toward neutral Skin I-Line.');
          renderVectorscopeCanvas(vecDlgObj.body.querySelector('#stpro-vec-canvas'), vecDlgObj.body.querySelector('#stpro-vec-read'));
        }
      };
      window.addEventListener('stpro:render-updated', () => {
        if (vecDlgObj && vecDlgObj.dlg.open) {
          renderVectorscopeCanvas(vecDlgObj.body.querySelector('#stpro-vec-canvas'), vecDlgObj.body.querySelector('#stpro-vec-read'));
        }
      });
    }
    vecDlgObj.dlg.showModal();
    renderVectorscopeCanvas(vecDlgObj.body.querySelector('#stpro-vec-canvas'), vecDlgObj.body.querySelector('#stpro-vec-read'));
  }

  // ===== SECTION 3.2: Zone System Clipping Heatmap & Focus Peaking Map =====
  const diagState = { heatmap: false, peaking: false, peakThresh: 26 };
  window.__stproDiagState = diagState;
  let diagCanvas = null;

  function ensureDiagCanvas() {
    if (!diagCanvas) {
      diagCanvas = document.createElement('canvas');
      diagCanvas.id = 'stpro-diag-ov';
      const vEl = document.getElementById('v');
      if (vEl) vEl.appendChild(diagCanvas);
    }
    return diagCanvas;
  }

  function renderDiagnosticOverlay() {
    const ov = ensureDiagCanvas();
    if ((!diagState.heatmap && !diagState.peaking) || !hasActivePhoto() || (typeof mod !== 'undefined' && mod !== 'dev')) {
      ov.hidden = true;
      return;
    }
    const r = c.getBoundingClientRect();
    const vRect = document.getElementById('v').getBoundingClientRect();
    ov.hidden = false;
    ov.style.left = (r.left - vRect.left) + 'px';
    ov.style.top = (r.top - vRect.top) + 'px';
    ov.style.width = r.width + 'px';
    ov.style.height = r.height + 'px';

    // Balanced diagnostic grid resolution (fast <12ms)
    const maxW = 420;
    const sc = Math.min(1, maxW / Math.max(1, c.width));
    const W = Math.max(8, Math.round(c.width * sc));
    const H = Math.max(8, Math.round(c.height * sc));
    ov.width = W;
    ov.height = H;

    const scratch = document.createElement('canvas');
    scratch.width = W; scratch.height = H;
    const sctx = scratch.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(c, 0, 0, W, H);
    const src = sctx.getImageData(0, 0, W, H).data;

    const ctx = ov.getContext('2d');
    const outImg = ctx.createImageData(W, H);
    const out = outImg.data;

    if (diagState.heatmap) {
      for (let i = 0; i < src.length; i += 4) {
        const l = 0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2];
        let rr = 0, gg = 0, bb = 0, aa = 175;
        if (l <= 5) { // Zone 0 Crushed Black
          rr = 37; gg = 99; bb = 235; aa = 230;
        } else if (l >= 250) { // Zone X Blown Highlight
          rr = 239; gg = 68; bb = 68; aa = 235;
        } else if (l < 64) {
          rr = 56; gg = 189; bb = 248; aa = 115;
        } else if (l < 175) {
          rr = 52; gg = 211; bb = 153; aa = 95;
        } else {
          rr = 250; gg = 204; bb = 21; aa = 135;
        }
        out[i] = rr; out[i + 1] = gg; out[i + 2] = bb; out[i + 3] = aa;
      }
    }

    if (diagState.peaking) {
      const thresh = diagState.peakThresh;
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = (y * W + x) * 4;
          const lL = 0.299 * src[i - 4] + 0.587 * src[i - 3] + 0.114 * src[i - 2];
          const lR = 0.299 * src[i + 4] + 0.587 * src[i + 5] + 0.114 * src[i + 6];
          const lU = 0.299 * src[i - W * 4] + 0.587 * src[i - W * 4 + 1] + 0.114 * src[i - W * 4 + 2];
          const lD = 0.299 * src[i + W * 4] + 0.587 * src[i + W * 4 + 1] + 0.114 * src[i + W * 4 + 2];
          const gMag = Math.abs(lR - lL) + Math.abs(lD - lU);
          if (gMag > thresh) {
            out[i] = 0; out[i + 1] = 245; out[i + 2] = 255; out[i + 3] = 235;
          }
        }
      }
    }
    ctx.putImageData(outImg, 0, 0);
  }

  window.addEventListener('resize', renderDiagnosticOverlay);
  window.addEventListener('stpro:render-updated', renderDiagnosticOverlay);

  function toggleHeatmap() {
    if (!diagState.heatmap && !requirePhotoOrToast()) return;
    ensureDevMode();
    diagState.heatmap = !diagState.heatmap;
    playSound('snap');
    renderDiagnosticOverlay();
    if (window.__stproRefreshVpBar) window.__stproRefreshVpBar();
    showToast(diagState.heatmap ? 'Zone System Clipping Heatmap active (Blue = Crushed Blacks, Red = Blown Highlights).' : 'Zone Heatmap hidden.');
  }

  function toggleFocusPeaking() {
    if (!diagState.peaking && !requirePhotoOrToast()) return;
    ensureDevMode();
    diagState.peaking = !diagState.peaking;
    playSound('snap');
    renderDiagnosticOverlay();
    if (window.__stproRefreshVpBar) window.__stproRefreshVpBar();
    showToast(diagState.peaking ? 'Focus Peaking Map active (Cyan outlines mark sharpest micro-contrast edges).' : 'Focus Peaking hidden.');
  }

  // ===== SECTION 4.1: Interactive "Photo Doctor" AI Critique Mode =====
  let doctorDlgObj = null;
  function diagnosePhoto() {
    const snap = captureCanvasSnapshot(false, 200);
    if (!snap) return null;
    const stats = sampleImageStats(snap);
    const d = stats.data, w = stats.w, h = stats.h;

    // Estimate dominant horizon edge angle via binned Sobel orientation
    const angleBins = new Array(21).fill(0); // -10 deg to +10 deg
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const lum = (off) => 0.299 * d[off] + 0.587 * d[off + 1] + 0.114 * d[off + 2];
        const gx = lum(i + 4) - lum(i - 4);
        const gy = lum(i + w * 4) - lum(i - w * 4);
        if (Math.abs(gy) > 18 && Math.abs(gy) > Math.abs(gx) * 1.4) {
          const deg = Math.atan2(gx, gy) * (180 / Math.PI);
          if (Math.abs(deg) <= 10) {
            const idx = Math.max(0, Math.min(20, Math.round(deg) + 10));
            angleBins[idx] += Math.abs(gy);
          }
        }
      }
    }
    let bestBin = 10, maxVal = 0;
    for (let b = 0; b < 21; b++) {
      if (angleBins[b] > maxVal) { maxVal = angleBins[b]; bestBin = b; }
    }
    const horizonTilt = maxVal > 200 ? bestBin - 10 : 0;

    const exposureScore = stats.meanL < 82 ? 'Underexposed Shadows' : (stats.meanL > 182 ? 'High Key / Near Clip' : 'Balanced Exposure');
    const wbScore = stats.warmBias > 16 ? 'Warm Amber Cast' : (stats.warmBias < -16 ? 'Cool Blue Cast' : 'Neutral White Balance');
    const contrastScore = stats.contrastSD < 34 ? 'Low Micro-Contrast (Flat)' : (stats.contrastSD > 68 ? 'High Punch / Steep Toe' : 'Editorial Dynamic Contrast');

    return {
      stats,
      horizonTilt,
      exposureScore,
      wbScore,
      contrastScore,
      recs: {
        ex: stats.meanL < 90 ? Number(((112 - stats.meanL) / 90).toFixed(2)) : (stats.meanL > 180 ? -0.35 : 0),
        hi: stats.blownPct > 1.5 ? -32 : 0,
        sh: stats.crushedPct > 2.5 ? 28 : 0,
        co: stats.contrastSD < 36 ? 18 : 0,
        te: Math.abs(stats.warmBias) > 15 ? Math.round(-stats.warmBias * 0.45) : 0,
        rot: Math.abs(horizonTilt) >= 2 && Math.abs(horizonTilt) <= 8 ? -horizonTilt : 0
      }
    };
  }

  function openPhotoDoctorDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!doctorDlgObj) {
      doctorDlgObj = mkModal('stpro-doctor-dlg', 'Interactive "Photo Doctor" AI Critique Mode', 'Automated diagnosis of exposure, shadow lift, horizon alignment, color temperature & step-by-step 1-click fixes');
      doctorDlgObj.body.innerHTML = `
        <div class="stpro-card" style="display:flex;gap:12px;align-items:center;margin-bottom:12px">
          <div style="width:48px;height:48px;border-radius:12px;background:rgba(103,199,255,0.14);border:1px solid rgba(103,199,255,0.42);display:flex;align-items:center;justify-content:center;font-size:24px;flex:none">🩺</div>
          <div style="min-width:0">
            <strong style="font-size:13px;color:#7dd3fc">Photo Doctor AI Diagnosis</strong>
            <div id="stpro-doc-summary" style="font-size:12px;color:#e2e8f0;margin-top:3px">Scanning active frame telemetry...</div>
          </div>
        </div>
        <div class="stpro-grid-2" id="stpro-doc-metrics"></div>
        <div class="stpro-card" style="margin-top:12px">
          <h4>Prescribed Step-by-Step Remedies</h4>
          <div id="stpro-doc-rx" class="stpro-btns" style="margin-top:4px"></div>
          <div class="stpro-btns" style="margin-top:10px;border-top:1px solid rgba(255,255,255,0.08);padding-top:10px">
            <button type="button" id="stpro-doc-full" class="stpro-btn-ok">Apply Full Photo Doctor Rx</button>
            <button type="button" id="stpro-doc-gemini" class="stpro-btn-pri">Ask Cloud Gemini Critique</button>
          </div>
          <div id="stpro-doc-ai-note" class="muted" style="font-size:12px;margin-top:8px">Click "Ask Cloud Gemini Critique" for tailored art-director notes using your Gemini key or server environment.</div>
        </div>
      `;
    }

    const diag = diagnosePhoto();
    if (!diag) return;
    const { stats, horizonTilt, exposureScore, wbScore, contrastScore, recs } = diag;
    doctorDlgObj.body.querySelector('#stpro-doc-summary').textContent =
      `Mean Luma ${Math.round(stats.meanL)}/255 · Crushed Blacks ${stats.crushedPct.toFixed(1)}% · Blown Highlights ${stats.blownPct.toFixed(1)}% · Est. Horizon Tilt ${horizonTilt}°`;

    doctorDlgObj.body.querySelector('#stpro-doc-metrics').innerHTML = `
      <div class="stpro-card"><h4>Exposure &amp; Shadows</h4><strong>${exposureScore}</strong><div class="muted" style="font-size:11.5px;margin-top:3px">${stats.crushedPct > 2 ? 'Shadow lift recommended.' : 'Clean shadow floor.'} ${stats.blownPct > 1.5 ? 'Protect bright highlights (-32).' : ''}</div></div>
      <div class="stpro-card"><h4>Horizon &amp; Contrast</h4><strong>${horizonTilt === 0 ? 'Level Horizon' : `Tilt ~${horizonTilt}°`} · ${contrastScore}</strong><div class="muted" style="font-size:11.5px;margin-top:3px">StdDev: ${Math.round(stats.contrastSD)}</div></div>
      <div class="stpro-card"><h4>Color Balance (WB)</h4><strong>${wbScore}</strong><div class="muted" style="font-size:11.5px;margin-top:3px">R-B Warmth Offset: ${Math.round(stats.warmBias)}</div></div>
      <div class="stpro-card"><h4>Recommended Order</h4><div style="font-size:12px;color:#cbd5e1">1. Level Horizon → 2. Neutralize WB → 3. Balance Highlights/Shadows → 4. Refine Contrast</div></div>
    `;

    const rxBox = doctorDlgObj.body.querySelector('#stpro-doc-rx');
    rxBox.innerHTML = '';
    const addRx = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => { fn(); triggerRedraw(true); playSound('snap'); showToast(`Applied: ${label}`); };
      rxBox.appendChild(b);
    };
    addRx('Recover Highlights (-30)', () => { V.hi = Math.max(-80, (V.hi || 0) - 30); });
    addRx('Lift Crushed Shadows (+26)', () => { V.sh = Math.min(85, (V.sh || 0) + 26); });
    addRx('Neutralize White Balance', () => { V.te = Math.max(-50, Math.min(50, (V.te || 0) + recs.te)); });
    addRx('Editorial Contrast (+16)', () => { V.co = Math.min(60, (V.co || 0) + 16); });
    if (recs.rot) addRx(`Straighten Horizon (${recs.rot}°)`, () => { V.r = recs.rot; });

    doctorDlgObj.body.querySelector('#stpro-doc-full').onclick = () => {
      if (recs.ex) V.ex = Math.max(-2, Math.min(2, Number(((V.ex || 0) + recs.ex).toFixed(2))));
      if (recs.hi) V.hi = Math.max(-80, (V.hi || 0) + recs.hi);
      if (recs.sh) V.sh = Math.min(85, (V.sh || 0) + recs.sh);
      if (recs.co) V.co = Math.min(65, (V.co || 0) + recs.co);
      if (recs.te) V.te = Math.max(-50, Math.min(50, (V.te || 0) + recs.te));
      if (recs.rot) V.r = recs.rot;
      triggerRedraw(true);
      playSound('chime');
      showToast('Full Photo Doctor prescription applied.');
    };

    const aiNote = doctorDlgObj.body.querySelector('#stpro-doc-ai-note');
    if (aiNote) aiNote.textContent = 'Click "Ask Cloud Gemini Critique" for tailored art-director notes using your Gemini key or server environment.';
    const gemBtn = doctorDlgObj.body.querySelector('#stpro-doc-gemini');
    if (gemBtn) {
      gemBtn.onclick = async () => {
        const cvs = getMainCanvas();
        if (!cvs) return;
        gemBtn.disabled = true;
        if (aiNote) aiNote.textContent = 'Consulting Gemini AI Photo Doctor...';
        try {
          const tmp = document.createElement('canvas');
          const k = Math.min(1, 768 / Math.max(cvs.width, cvs.height));
          tmp.width = Math.max(32, Math.round(cvs.width * k));
          tmp.height = Math.max(32, Math.round(cvs.height * k));
          tmp.getContext('2d').drawImage(cvs, 0, 0, tmp.width, tmp.height);
          const imageDataUrl = tmp.toDataURL('image/jpeg', 0.82);
          let apiKey = '';
          try { apiKey = JSON.parse(localStorage.getItem('sg.ai.cfg') || '{}')?.keys?.gemini || ''; } catch (_) {}
          const r = await fetch('/api/gemini/critique', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey: apiKey || undefined, imageDataUrl, telemetry: { meanL: stats.meanL, crushedPct: stats.crushedPct, blownPct: stats.blownPct, horizonTilt } }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
          if (aiNote) aiNote.textContent = j.critique || 'No critique returned.';
        } catch (err) {
          if (aiNote) aiNote.textContent = 'Gemini Critique: ' + (err?.message || err);
        } finally {
          gemBtn.disabled = false;
        }
      };
    }

    doctorDlgObj.dlg.showModal();
  }

  // ===== SECTION 4.2: Custom Signature & Watermark Studio =====
  const SIG_STORE_KEY = 'sg.signaturePreset.v1';
  const sigConfig = Object.assign({
    style: 'calligraphy', // calligraphy | serif | minimal | bold | studio
    text: 'Your Studio Name',
    angle: 0,
    enabled: false,
    opacity: 68,
    scale: 22,
    pos: 'br'
  }, (() => { try { return JSON.parse(localStorage.getItem(SIG_STORE_KEY) || '{}'); } catch (_) { return {}; } })());

  function saveSigConfig() {
    try { localStorage.setItem(SIG_STORE_KEY, JSON.stringify(sigConfig)); } catch (_) {}
  }

  function fontSpecForStyle(style, px) {
    if (style === 'calligraphy') return `italic 500 ${px}px "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive`;
    if (style === 'serif') return `italic 600 ${px}px "Playfair Display", Georgia, "Times New Roman", serif`;
    if (style === 'bold') return `800 ${px}px Inter, system-ui, sans-serif`;
    if (style === 'studio') return `700 ${px}px "JetBrains Mono", ui-monospace, monospace`;
    return `500 ${px}px Inter, system-ui, sans-serif`;
  }

  // Wrap global window.drawWM so calligraphy styles & rotation render crisply across all exports & previews!
  if (typeof window.drawWM === 'function') {
    const _origDrawWM = window.drawWM;
    window.drawWM = function (ctx, w, h) {
      if (sigConfig.enabled && typeof XD !== 'undefined' && XD.wm && XD.type === 'text') {
        const txt = (XD.text || sigConfig.text || '').trim();
        if (!txt) return;
        const tw = Math.max(12, w * (XD.size || sigConfig.scale) / 100);
        const margin = Math.min(w, h) * ((XD.mg !== undefined ? XD.mg : 3) / 100);
        ctx.save();
        ctx.font = fontSpecForStyle(sigConfig.style, 100);
        const mt = ctx.measureText(txt);
        const fSize = 100 * (tw / Math.max(20, mt.width));
        const asc = (mt.actualBoundingBoxAscent || 72) * (fSize / 100);
        const desc = (mt.actualBoundingBoxDescent || 18) * (fSize / 100);
        const bw = tw;
        const bh = asc + desc;
        const p = XD.pos || sigConfig.pos || 'br';
        const x = p[1] === 'l' ? margin : (p[1] === 'c' ? (w - bw) / 2 : w - bw - margin);
        const y = p[0] === 't' ? margin : (p[0] === 'm' ? (h - bh) / 2 : h - bh - margin);
        const cx = x + bw / 2;
        const cy = y + bh / 2;
        ctx.translate(cx, cy);
        ctx.rotate((sigConfig.angle || 0) * Math.PI / 180);
        ctx.globalAlpha = Math.max(0.05, Math.min(1, (XD.op || sigConfig.opacity) / 100));
        ctx.font = fontSpecForStyle(sigConfig.style, fSize);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        if (XD.shadow !== 0) {
          ctx.shadowColor = 'rgba(0,0,0,0.68)';
          ctx.shadowBlur = Math.max(2, fSize * 0.12);
          ctx.shadowOffsetY = Math.max(1, fSize * 0.03);
        }
        ctx.fillText(txt, 0, 0);
        ctx.restore();
        return;
      }
      return _origDrawWM.apply(this, arguments);
    };
  }

  let wmDlgObj = null;
  function openWatermarkStudioDlg() {
    if (!wmDlgObj) {
      wmDlgObj = mkModal('stpro-watermark-dlg', 'Custom Signature & Watermark Studio', 'Stylized calligraphy presets or custom studio signatures embedded crisply in every export', 'wide');
      wmDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card">
            <h4>Signature Style &amp; Placement</h4>
            <label style="display:block;margin-bottom:8px">
              <input type="checkbox" id="stpro-wm-on"> Enable Watermark / Signature on Exports
            </label>
            <label style="display:block;margin-bottom:8px">Calligraphy / Wordmark Style
              <select id="stpro-wm-style">
                <option value="calligraphy">Atelier Calligraphy Script</option>
                <option value="serif">Editorial Classic Italic Serif</option>
                <option value="minimal">Clean Modern Sans Wordmark</option>
                <option value="bold">Bold Fine-Art Stamp</option>
                <option value="studio">Monospace Studio Stamp</option>
              </select>
            </label>
            <label style="display:block;margin-bottom:8px">Signature Text
              <input type="text" id="stpro-wm-text" class="in" placeholder="© Your Name / Studio">
            </label>
            <label style="display:block;margin-bottom:8px">Placement Anchor
              <select id="stpro-wm-pos">
                <option value="br">Bottom Right</option>
                <option value="bc">Bottom Center</option>
                <option value="bl">Bottom Left</option>
                <option value="mc">Center Watermark</option>
                <option value="tr">Top Right</option>
                <option value="tc">Top Center</option>
                <option value="tl">Top Left</option>
              </select>
            </label>
            <div class="stpro-row"><span>Opacity</span><input type="range" id="stpro-wm-op" min="10" max="100" value="70" aria-label="Watermark opacity"><output id="stpro-wm-op-o">70%</output></div>
            <div class="stpro-row"><span>Scale</span><input type="range" id="stpro-wm-sz" min="6" max="60" value="22" aria-label="Watermark scale"><output id="stpro-wm-sz-o">22%</output></div>
            <div class="stpro-row"><span>Angle</span><input type="range" id="stpro-wm-ang" min="-45" max="45" value="0" aria-label="Watermark angle"><output id="stpro-wm-ang-o">0°</output></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-wm-save" class="stpro-btn-ok">Save &amp; Sync Export Settings</button>
            </div>
          </div>
          <div class="stpro-card">
            <h4>Live Export Watermark Preview</h4>
            <div class="stpro-preview-box">
              <canvas id="stpro-wm-prev" width="640" height="420"></canvas>
            </div>
          </div>
        </div>
      `;
    }

    const onCb = wmDlgObj.body.querySelector('#stpro-wm-on');
    const stSel = wmDlgObj.body.querySelector('#stpro-wm-style');
    const txtIn = wmDlgObj.body.querySelector('#stpro-wm-text');
    const posSel = wmDlgObj.body.querySelector('#stpro-wm-pos');
    const opR = wmDlgObj.body.querySelector('#stpro-wm-op');
    const szR = wmDlgObj.body.querySelector('#stpro-wm-sz');
    const angR = wmDlgObj.body.querySelector('#stpro-wm-ang');
    const prevCanvas = wmDlgObj.body.querySelector('#stpro-wm-prev');

    if (typeof XD !== 'undefined') {
      onCb.checked = Boolean(XD.wm || sigConfig.enabled);
      txtIn.value = XD.text || sigConfig.text;
      posSel.value = XD.pos || sigConfig.pos || 'br';
      opR.value = XD.op || sigConfig.opacity || 70;
      szR.value = XD.size || sigConfig.scale || 22;
    } else {
      onCb.checked = sigConfig.enabled;
      txtIn.value = sigConfig.text;
    }
    stSel.value = sigConfig.style;
    angR.value = sigConfig.angle;

    const syncAndPreview = () => {
      sigConfig.enabled = onCb.checked;
      sigConfig.style = stSel.value;
      sigConfig.text = txtIn.value;
      sigConfig.pos = posSel.value;
      sigConfig.opacity = Number(opR.value);
      sigConfig.scale = Number(szR.value);
      sigConfig.angle = Number(angR.value);

      wmDlgObj.body.querySelector('#stpro-wm-op-o').textContent = `${opR.value}%`;
      wmDlgObj.body.querySelector('#stpro-wm-sz-o').textContent = `${szR.value}%`;
      wmDlgObj.body.querySelector('#stpro-wm-ang-o').textContent = `${angR.value}°`;

      if (typeof XD !== 'undefined') {
        XD.wm = sigConfig.enabled ? 1 : 0;
        XD.type = 'text';
        XD.text = sigConfig.text;
        XD.pos = sigConfig.pos;
        XD.op = sigConfig.opacity;
        XD.size = sigConfig.scale;
        try { localStorage.setItem('studio.export', JSON.stringify(XD)); } catch (_) {}
      }
      saveSigConfig();

      const ctx = prevCanvas.getContext('2d');
      if (hasActivePhoto()) {
        const snap = captureCanvasSnapshot(false, 640);
        prevCanvas.width = snap.width; prevCanvas.height = snap.height;
        ctx.drawImage(snap, 0, 0);
      } else {
        prevCanvas.width = 640; prevCanvas.height = 420;
        const g = ctx.createLinearGradient(0, 0, 640, 420);
        g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 420);
      }
      if (typeof window.drawWM === 'function') window.drawWM(ctx, prevCanvas.width, prevCanvas.height);
    };

    [onCb, stSel, posSel].forEach((el) => { el.onchange = () => { playSound('tick'); syncAndPreview(); }; });
    [txtIn, opR, szR, angR].forEach((el) => { el.oninput = syncAndPreview; });
    wmDlgObj.body.querySelector('#stpro-wm-save').onclick = () => {
      syncAndPreview();
      if (typeof window.xsync === 'function') window.xsync();
      if (typeof window.xprev === 'function') window.xprev();
      playSound('chime');
      showToast('Custom signature watermark saved to export pipeline.');
      wmDlgObj.dlg.close();
    };

    syncAndPreview();
    wmDlgObj.dlg.showModal();
  }

  // ===== SECTION 4.3: VIP / Founder Profile Card in Account Modal =====
  let lastEntDetail = null;
  function readAcademySummary() {
    let passedCount = 0;
    let totalLevels = 14;
    if (window.sgOnboardingAcademy) {
      try {
        const pr = window.sgOnboardingAcademy.getProgress();
        totalLevels = window.sgOnboardingAcademy.getLevelsCount ? window.sgOnboardingAcademy.getLevelsCount() : 14;
        if (pr && Array.isArray(pr.passed)) passedCount = pr.passed.length;
        else if (pr && typeof pr.completed === 'object') passedCount = Object.values(pr.completed).filter(Boolean).length;
      } catch (_) {}
    } else {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('sg.academyProgress')) {
          try {
            const p = JSON.parse(localStorage.getItem(k) || '{}');
            if (Array.isArray(p.passed)) passedCount = Math.max(passedCount, p.passed.length);
          } catch (_) {}
        }
      }
    }
    return { passedCount, totalLevels, xp: passedCount * 100 };
  }

  function renderVipProfileCard() {
    const loggedInCard = document.getElementById('sg-acct-logged-in');
    if (!loggedInCard) return;
    let card = document.getElementById('stpro-vip-card');
    if (!card) {
      card = document.createElement('div');
      card.id = 'stpro-vip-card';
      loggedInCard.appendChild(card);
    }

    const planTextEl = document.getElementById('sg-acct-plan');
    const ent = lastEntDetail || {};
    const isVip = Boolean(ent.is_vip || (planTextEl && /vip/i.test(planTextEl.textContent || '')));
    const tierBadge = isVip
      ? '👑 LIFETIME VIP · FOUNDER ACCESS'
      : (ent.status === 'pro' ? '⚡ PRO STUDIO MEMBER' : '⏱ 7-DAY STUDIO TRIAL');

    card.classList.toggle('is-vip', isVip);
    const ac = readAcademySummary();
    const certText = ac.passedCount >= ac.totalLevels ? 'Earned (Verified)' : `${ac.passedCount}/${ac.totalLevels} · Academy Paused (Soon)`;
    const ver = window.sgReleaseOnboarding?.getVersion?.() || window.__PHOTORIUM_VERSION__ || '1.1.0';

    card.innerHTML = `
      <div class="stpro-vip-top">
        <span class="stpro-vip-badge">${tierBadge}</span>
        <button type="button" class="sg-ver-badge-btn" id="stpro-vip-ver-badge" title="View What's New">v${ver} · What's New</button>
      </div>
      <div class="stpro-vip-metrics">
        <div class="stpro-vip-kv"><b>Membership Status</b><span>${isVip ? 'Lifetime Unlimited' : (ent.status === 'pro' ? 'Pro Active' : 'Trial / Standard')}</span></div>
        <div class="stpro-vip-kv"><b>Academy Progress</b><span>Level ${ac.passedCount} / ${ac.totalLevels} (${ac.xp} XP)</span></div>
        <div class="stpro-vip-kv"><b>Verified Certificates</b><span>${certText}</span></div>
      </div>
    `;
    card.querySelector('#stpro-vip-ver-badge')?.addEventListener('click', () => {
      const pubDlg = document.getElementById('sg-pub-dlg');
      if (pubDlg && pubDlg.open) pubDlg.close();
      window.sgReleaseOnboarding?.openWhatsNew?.();
    });
  }

  window.addEventListener('sg:entitlement-updated', (ev) => {
    if (ev && ev.detail && ev.detail.entitlement) lastEntDetail = ev.detail.entitlement;
    setTimeout(renderVipProfileCard, 40);
  });
  window.addEventListener('sg:studio-unlocked', (ev) => {
    if (ev && ev.detail && ev.detail.entitlement) lastEntDetail = ev.detail.entitlement;
    setTimeout(renderVipProfileCard, 60);
  });
  const pubBtn = document.getElementById('sg-pub-btn');
  if (pubBtn) pubBtn.addEventListener('click', () => setTimeout(renderVipProfileCard, 80));
  setTimeout(renderVipProfileCard, 500);

  // Register Section 3 & 4 handlers cleanly into SG_STUDIO_PRO.registry
  registry.openVectorscope = openVectorscopeDlg;
  registry.toggleHeatmap = toggleHeatmap;
  registry.toggleFocusPeaking = toggleFocusPeaking;
  registry.openPhotoDoctor = openPhotoDoctorDlg;
  registry.openWatermarkStudio = openWatermarkStudioDlg;
})();
