/* ShutterGlass client extension: Lens Profile Before/After Overlay (Distortion & Vignetting Highlight) */
(() => {
  'use strict';

  const CUSTOM_STORAGE_KEY = 'sg.customLensProfiles';
  const profileFetchCache = new Map();
  const profileInFlight = new Set();

  let LENS_BA_ON = false;
  let VIEW_MODE = 'split'; // 'split' | 'before' | 'after'
  let SPLIT_X = 0.5;
  let SHOW_GRID = true;
  let SHOW_VIG = true;
  let _renderingPair = false;
  let _draggingSplit = false;
  let _activeResolved = null;

  const _beforeBuf = document.createElement('canvas');

  function normKey(s) {
    return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function normCoeff(raw, fallback = 0) {
    if (raw === null || raw === undefined || raw === '') return fallback;
    let num = raw;
    if (typeof raw === 'string') {
      const cleaned = raw.trim().replace(/%$/, '');
      if (!cleaned) return fallback;
      num = Number(cleaned);
    }
    if (!Number.isFinite(Number(num))) return fallback;
    let v = Number(num);
    if (Math.abs(v) > 1.5) v = v / 100;
    return Math.max(-1, Math.min(1, v));
  }

  function loadCustomMap() {
    if (typeof window !== 'undefined' && window.CUSTOM_LENS_PROFILES && typeof window.CUSTOM_LENS_PROFILES === 'object') {
      return window.CUSTOM_LENS_PROFILES;
    }
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_STORAGE_KEY) || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function getActivePhoto() {
    const list = typeof PH !== 'undefined' && Array.isArray(PH) ? PH : [];
    const id = typeof curId !== 'undefined' && curId != null ? curId : (typeof selId !== 'undefined' ? selId : null);
    return id != null ? list.find((x) => x.id == id) || null : null;
  }

  function maybeFetchMatchedProfile(photo) {
    if (!photo || typeof fetch !== 'function') return;
    const cam = (photo.exif && (photo.exif.cameraModel || photo.exif.camera || photo.exif.model)) || photo.camera || '';
    const lens = (photo.exif && (photo.exif.lens || photo.exif.lensModel)) || photo.lens || '';
    const focal = (photo.exif && (photo.exif.focalLength || photo.exif.focal)) || photo.focal || 0;
    const cacheKey = `${photo.id}|${cam}|${lens}|${focal}`;
    if (profileFetchCache.has(cacheKey) || profileInFlight.has(cacheKey)) return;
    profileInFlight.add(cacheKey);
    const q = `?camera=${encodeURIComponent(cam)}&lens=${encodeURIComponent(lens)}&focal=${encodeURIComponent(focal || 0)}`;
    fetch('/api/lrc/lens-profiles' + q)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        profileInFlight.delete(cacheKey);
        if (j && j.suggestion && j.suggestion.profile) {
          profileFetchCache.set(cacheKey, j.suggestion);
          if (LENS_BA_ON && typeof window.draw === 'function') window.draw();
        } else {
          profileFetchCache.set(cacheKey, null);
        }
      })
      .catch(() => {
        profileInFlight.delete(cacheKey);
      });
  }

  function resolveSelectedLensProfile() {
    const photo = getActivePhoto();
    const curV = typeof V !== 'undefined' && V ? V : { dsx: 0, vg: 0, ca: 0 };
    const vDsx = Number(curV.dsx || 0);
    const vVg = Number(curV.vg || 0);
    const vCa = Number(curV.ca || 0);

    const exif = (photo && photo.exif && typeof photo.exif === 'object') ? photo.exif : {};
    const lensModel = (
      exif.lens ||
      exif.lensModel ||
      (photo && (photo.lens || photo.lensModel)) ||
      (typeof window !== 'undefined' && window.selectedLensModel) ||
      ''
    ).trim();

    // 1) Custom .LCP / XML / JSON profile associated in app state
    const customMap = loadCustomMap();
    const candidateKeys = [];
    if (lensModel) candidateKeys.push(normKey(lensModel));
    if (typeof window !== 'undefined' && window.selectedLensModel) {
      candidateKeys.push(normKey(window.selectedLensModel));
    }
    if (photo && photo.id != null) candidateKeys.push('photo:' + String(photo.id));
    if (photo && photo.filename) candidateKeys.push('photo:' + String(photo.filename));

    let customProf = photo && photo.customLensProfile && typeof photo.customLensProfile === 'object'
      ? photo.customLensProfile
      : null;
    if (!customProf) {
      for (const k of candidateKeys) {
        if (k && customMap[k]) { customProf = customMap[k]; break; }
      }
    }

    if (customProf) {
      const dsx = normCoeff(customProf.dsx !== undefined ? customProf.dsx : customProf.distortion, 0);
      const vg = normCoeff(customProf.vg !== undefined ? customProf.vg : customProf.vignetting, 0);
      const ca = normCoeff(customProf.ca !== undefined ? customProf.ca : customProf.chromaticAberration, 0);
      const hasNonZero = Math.abs(dsx) > 1e-4 || Math.abs(vg) > 1e-4;
      const afterDsx = hasNonZero ? dsx : vDsx;
      const afterVg = hasNonZero ? vg : vVg;
      const afterCa = hasNonZero ? ca : vCa;
      return {
        label: customProf.profileName || customProf.filename || 'Custom Lens Profile',
        source: customProf.source || 'Custom .LCP',
        lensModel: customProf.lensModel || lensModel || (photo && photo.filename) || 'Selected Lens',
        afterDsx,
        afterVg,
        afterCa,
        isCustom: true,
        isApplied: Math.abs(vDsx - afterDsx) < 0.005 && Math.abs(vVg - afterVg) < 0.005,
        hasProfileValues: Math.abs(afterDsx) > 1e-4 || Math.abs(afterVg) > 1e-4,
      };
    }

    // 2) Embedded EXIF calibration coefficients
    const calib =
      (exif.lensCalibration && typeof exif.lensCalibration === 'object' && exif.lensCalibration) ||
      (exif.calibration && typeof exif.calibration === 'object' && exif.calibration) ||
      (exif.lensCorrection && typeof exif.lensCorrection === 'object' && exif.lensCorrection) ||
      null;
    if (calib) {
      const dsx = normCoeff(calib.dsx !== undefined ? calib.dsx : calib.distortion, 0);
      const vg = normCoeff(calib.vg !== undefined ? calib.vg : calib.vignetting, 0);
      const ca = normCoeff(calib.ca !== undefined ? calib.ca : calib.chromaticAberration, 0);
      if (Math.abs(dsx) > 1e-4 || Math.abs(vg) > 1e-4) {
        return {
          label: calib.profileName || calib.label || calib.name || lensModel || 'EXIF Lens Profile',
          source: calib.source || 'EXIF Calibration',
          lensModel: lensModel || 'Embedded EXIF',
          afterDsx: dsx,
          afterVg: vg,
          afterCa: ca,
          isCustom: false,
          isApplied: Math.abs(vDsx - dsx) < 0.005 && Math.abs(vVg - vg) < 0.005,
          hasProfileValues: true,
        };
      }
    }

    // 3) Server-recognized curated / focal lens profile
    if (photo) {
      const cam = exif.cameraModel || exif.camera || exif.model || photo.camera || '';
      const focal = exif.focalLength || exif.focal || photo.focal || 0;
      const cacheKey = `${photo.id}|${cam}|${lensModel}|${focal}`;
      if (!profileFetchCache.has(cacheKey)) {
        maybeFetchMatchedProfile(photo);
      } else {
        const sug = profileFetchCache.get(cacheKey);
        if (sug && sug.profile) {
          const p = sug.profile;
          const dsx = normCoeff(p.dsx, 0);
          const vg = normCoeff(p.vg, 0);
          const ca = normCoeff(p.ca, 0);
          return {
            label: p.label || lensModel || 'Recognized Lens Profile',
            source: sug.matched ? 'Matched Profile' : 'Optical Estimate',
            lensModel: lensModel || p.label || 'Recognized Lens',
            afterDsx: dsx,
            afterVg: vg,
            afterCa: ca,
            isCustom: false,
            isApplied: Math.abs(vDsx - dsx) < 0.005 && Math.abs(vVg - vg) < 0.005,
            hasProfileValues: Math.abs(dsx) > 1e-4 || Math.abs(vg) > 1e-4,
          };
        }
      }
    }

    // 4) Fallback to manual Develop Lens & Vignette sliders
    const hasManual = Math.abs(vDsx) > 1e-4 || Math.abs(vVg) > 1e-4;
    return {
      label: lensModel || (hasManual ? 'Manual Lens Correction' : 'No Lens Profile Selected'),
      source: hasManual ? 'Active Sliders' : 'Neutral (0%)',
      lensModel: lensModel || 'Current Photo',
      afterDsx: vDsx,
      afterVg: vVg,
      afterCa: vCa,
      isCustom: false,
      isApplied: true,
      hasProfileValues: hasManual,
    };
  }

  // Create overlay canvas & HUD elements cleanly inside existing containers
  const vwEl = document.getElementById('v');
  const ovCanvas = document.createElement('canvas');
  ovCanvas.id = 'sg-lens-ov';
  ovCanvas.hidden = true;
  ovCanvas.setAttribute('data-testid', 'lens-ba-canvas');
  if (vwEl) vwEl.appendChild(ovCanvas);

  const hudEl = document.createElement('div');
  hudEl.id = 'sg-lens-hud';
  hudEl.hidden = true;
  hudEl.setAttribute('data-testid', 'lens-ba-hud');
  hudEl.setAttribute('role', 'region');
  hudEl.setAttribute('aria-label', 'Lens Profile Before and After Comparison');
  hudEl.innerHTML = `
    <div class="sg-lens-hud-top">
      <span class="sg-lens-title" id="sg-lens-name">Lens Profile</span>
      <span class="sg-lens-src" id="sg-lens-src">Profile</span>
      <span class="sg-lens-metric is-dist" id="sg-lens-dist">Dist 0%</span>
      <span class="sg-lens-metric is-vig" id="sg-lens-vig">Vig 0%</span>
    </div>
    <div class="sg-lens-hud-bar">
      <div class="sg-lens-seg" role="group" aria-label="Comparison view mode">
        <button type="button" data-lens-mode="split" class="on" id="sg-lens-m-split">Split</button>
        <button type="button" data-lens-mode="before" id="sg-lens-m-before">Before</button>
        <button type="button" data-lens-mode="after" id="sg-lens-m-after">After</button>
      </div>
      <label class="sg-lens-chk" title="Highlight barrel/pincushion radial distortion mesh">
        <input type="checkbox" id="sg-lens-chk-grid" checked> Grid
      </label>
      <label class="sg-lens-chk" title="Highlight peripheral vignetting falloff contours">
        <input type="checkbox" id="sg-lens-chk-vig" checked> Vignette
      </label>
      <span class="sg-lens-grow"></span>
      <button type="button" class="sg-lens-act sg-lens-apply" id="sg-lens-apply" hidden>Apply Profile</button>
      <button type="button" class="sg-lens-act" id="sg-lens-close">Close</button>
    </div>
  `;
  document.body.appendChild(hudEl);

  // Inject topbar button right after #sv and Develop panel button next to #lrc-auto-lens
  const svBtn = document.getElementById('sv');
  let topBtn = document.getElementById('lens-ba-btn');
  if (!topBtn && svBtn && svBtn.parentNode) {
    topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.id = 'lens-ba-btn';
    topBtn.className = 'ib';
    topBtn.setAttribute('data-testid', 'lens-ba-toggle');
    topBtn.setAttribute('aria-pressed', 'false');
    topBtn.setAttribute('aria-label', 'Lens Profile Before/After');
    topBtn.title = 'Lens Profile Before/After — Highlight Distortion & Vignetting (Shift+L)';
    topBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 3v18"/>' +
      '<path d="M5.5 7.5c2.2 1.2 4.3 1.7 6.5 1.8"/>' +
      '<path d="M5.5 16.5c2.2-1.2 4.3-1.7 6.5-1.8"/>' +
      '<path d="M12 7c2.4 0 4.6-.7 6.5-2"/>' +
      '<path d="M12 17c2.4 0 4.6.7 6.5 2"/>' +
      '</svg><span>Lens B/A</span>';
    svBtn.parentNode.insertBefore(topBtn, svBtn.nextSibling);
  }

  let panelBtn = document.getElementById('lrc-lens-ba-panel-btn');
  const autoLensBtn = document.getElementById('lrc-auto-lens');
  if (!panelBtn && autoLensBtn && autoLensBtn.parentNode) {
    panelBtn = document.createElement('button');
    panelBtn.type = 'button';
    panelBtn.id = 'lrc-lens-ba-panel-btn';
    panelBtn.textContent = 'Lens Before/After';
    panelBtn.setAttribute('data-testid', 'lens-ba-panel-toggle');
    panelBtn.setAttribute('aria-pressed', 'false');
    panelBtn.title = 'Visual Before/After overlay highlighting lens distortion & vignetting';
    autoLensBtn.parentNode.insertBefore(panelBtn, autoLensBtn.nextSibling);
  }

  function syncToggleButtons() {
    const active = Boolean(LENS_BA_ON && typeof mod !== 'undefined' && mod === 'dev');
    for (const btn of [topBtn, panelBtn]) {
      if (!btn) continue;
      btn.classList.toggle('on', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function fmtSignedPct(val) {
    const pct = Math.round((Number(val) || 0) * 100);
    return (pct > 0 ? '+' : '') + pct + '%';
  }

  function distKindLabel(dsx) {
    if (Math.abs(dsx) < 0.005) return 'Neutral';
    return dsx > 0 ? 'Pincushion' : 'Barrel';
  }

  function vigKindLabel(vg) {
    if (Math.abs(vg) < 0.005) return 'Neutral';
    return vg > 0 ? 'Corner Lift' : 'Edge Falloff';
  }

  function updateHud(prof) {
    if (!LENS_BA_ON || typeof loaded === 'undefined' || !loaded || (typeof mod !== 'undefined' && mod !== 'dev')) {
      hudEl.hidden = true;
      return;
    }
    hudEl.hidden = false;
    const nameEl = document.getElementById('sg-lens-name');
    const srcEl = document.getElementById('sg-lens-src');
    const distEl = document.getElementById('sg-lens-dist');
    const vigEl = document.getElementById('sg-lens-vig');
    const applyBtn = document.getElementById('sg-lens-apply');

    if (nameEl) nameEl.textContent = prof.label || 'Lens Profile';
    if (srcEl) srcEl.textContent = prof.source || 'Profile';
    if (distEl) distEl.textContent = `Dist ${fmtSignedPct(prof.afterDsx)} (${distKindLabel(prof.afterDsx)})`;
    if (vigEl) vigEl.textContent = `Vig ${fmtSignedPct(prof.afterVg)} (${vigKindLabel(prof.afterVg)})`;
    if (applyBtn) {
      applyBtn.hidden = !(prof.hasProfileValues && !prof.isApplied);
    }
    for (const m of ['split', 'before', 'after']) {
      const b = document.getElementById('sg-lens-m-' + m);
      if (b) b.classList.toggle('on', VIEW_MODE === m);
    }
    const cg = document.getElementById('sg-lens-chk-grid');
    const cv = document.getElementById('sg-lens-chk-vig');
    if (cg) cg.checked = SHOW_GRID;
    if (cv) cv.checked = SHOW_VIG;
  }

  // Exact shader geoQ mirror for radial distortion coordinates
  function evalGeoWarp(nx, ny, ar, dsx) {
    let gx = nx - 0.5;
    let gy = ny - 0.5;
    const r2 = gx * ar * gx * ar + gy * gy;
    const k = 1 + dsx * 0.6 * r2;
    return [gx * k + 0.5, gy * k + 0.5];
  }

  function drawPill(ctx, text, x, y, bg, border, fg, align) {
    ctx.save();
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const w = ctx.measureText(text).width + 14;
    const h = 21;
    let rx = x;
    if (align === 'right') rx = x - w;
    else if (align === 'center') rx = x - w / 2;
    rx = Math.max(6, Math.min(ctx.canvas.width / (devicePixelRatio || 1) - w - 6, rx));
    const ry = Math.max(6, y);

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(rx, ry, w, h, 6);
    else ctx.rect(rx, ry, w, h);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, rx + 7, ry + h / 2 + 0.5);
    ctx.restore();
  }

  function drawVigOverlay(ctx, W2, H2, vg, isAfterSide) {
    const cx = W2 * 0.5;
    const cy = H2 * 0.5;
    const unitR = H2; // Matches shader `pp = p - 0.5; pp.x *= O.x/O.y; length(pp)`
    const cornerR = Math.hypot(W2 * 0.5, H2 * 0.5);

    if (!isAfterSide || Math.abs(vg) < 1e-4) {
      // Uncorrected baseline contour
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(cornerR, unitR * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const absVg = Math.min(1, Math.abs(vg));
    const isLift = vg > 0;
    const rgb = isLift ? '52, 211, 153' : '245, 158, 11';
    const maxAlpha = Math.min(0.38, 0.10 + absVg * 0.34);

    // Translucent radial falloff highlight ring matching smoothstep(0.3, 0.9, length(pp))
    const grad = ctx.createRadialGradient(cx, cy, unitR * 0.28, cx, cy, Math.max(unitR * 0.92, cornerR));
    grad.addColorStop(0, `rgba(${rgb}, 0)`);
    grad.addColorStop(0.55, `rgba(${rgb}, ${(maxAlpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rgb}, ${maxAlpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W2, H2);

    // Dashed iso-illumination rings at shader falloff milestones (r = 0.30 onset, 0.60 mid, 0.88 outer)
    ctx.save();
    for (const [rNorm, alpha] of [[0.30, 0.38], [0.60, 0.62], [0.88, 0.84]]) {
      const rPx = unitR * rNorm;
      if (rPx > cornerR * 1.15) continue;
      ctx.setLineDash(rNorm === 0.30 ? [3, 4] : [6, 4]);
      ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
      ctx.lineWidth = rNorm === 0.88 ? 1.6 : 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (W2 > 220 && H2 > 140) {
      const vigTxt = `Vignetting ${fmtSignedPct(vg)} ${isLift ? 'Corner Lift' : 'Edge Falloff'}`;
      drawPill(
        ctx,
        vigTxt,
        W2 - 12,
        H2 - 32,
        'rgba(6, 12, 26, 0.84)',
        `rgba(${rgb}, 0.65)`,
        isLift ? '#6ee7b7' : '#fcd34d',
        'right',
      );
    }
  }

  function drawDistortionGridOverlay(ctx, W2, H2, dsx, isAfterSide) {
    const cols = 8;
    const rows = 6;
    const ar = W2 / Math.max(1, H2);

    // Reference rectilinear grid (subtle white dashed)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = isAfterSide ? 'rgba(255, 255, 255, 0.20)' : 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      const x = (i / cols) * W2;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H2);
    }
    for (let j = 1; j < rows; j++) {
      const y = (j / rows) * H2;
      ctx.moveTo(0, y);
      ctx.lineTo(W2, y);
    }
    ctx.stroke();
    ctx.restore();

    if (!isAfterSide || Math.abs(dsx) < 1e-4) return;

    // Emphasize visual curvature clearly while preserving true shader direction
    const visualDsx = Math.sign(dsx) * Math.max(Math.abs(dsx), 0.12) * 1.15;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const steps = 24;
    for (let i = 1; i < cols; i++) {
      const nx = i / cols;
      for (let s = 0; s <= steps; s++) {
        const ny = s / steps;
        const [wx, wy] = evalGeoWarp(nx, ny, ar, visualDsx);
        const px = wx * W2, py = wy * H2;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    for (let j = 1; j < rows; j++) {
      const ny = j / rows;
      for (let s = 0; s <= steps; s++) {
        const nx = s / steps;
        const [wx, wy] = evalGeoWarp(nx, ny, ar, visualDsx);
        const px = wx * W2, py = wy * H2;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();

    // Draw corner & outer radial displacement vectors
    ctx.strokeStyle = '#7dd3fc';
    ctx.fillStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < cols; i += 1) {
      for (let j = 1; j < rows; j += 1) {
        if (i > 1 && i < cols - 1 && j > 1 && j < rows - 1) continue;
        const nx = i / cols, ny = j / rows;
        const x0 = nx * W2, y0 = ny * H2;
        const [wx, wy] = evalGeoWarp(nx, ny, ar, visualDsx);
        const x1 = wx * W2, y1 = wy * H2;
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        if (len < 3) continue;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        const ang = Math.atan2(dy, dx);
        const ah = Math.min(6, len * 0.55);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 - ah * Math.cos(ang - 0.5), y1 - ah * Math.sin(ang - 0.5));
        ctx.lineTo(x1 - ah * Math.cos(ang + 0.5), y1 - ah * Math.sin(ang + 0.5));
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    if (W2 > 220 && H2 > 140) {
      const distTxt = `Distortion ${fmtSignedPct(dsx)} (${distKindLabel(dsx)})`;
      drawPill(
        ctx,
        distTxt,
        W2 - 12,
        H2 - 58,
        'rgba(6, 12, 26, 0.84)',
        'rgba(56, 189, 248, 0.65)',
        '#7dd3fc',
        'right',
      );
    }
  }

  function renderOverlay2D(prof) {
    const canvasEl = document.getElementById('c');
    if (
      !LENS_BA_ON ||
      typeof loaded === 'undefined' ||
      !loaded ||
      !canvasEl ||
      !vwEl ||
      (typeof mod !== 'undefined' && mod !== 'dev') ||
      (typeof bf !== 'undefined' && bf && bf.checked)
    ) {
      ovCanvas.hidden = true;
      hudEl.hidden = true;
      return;
    }

    const active = prof || _activeResolved || resolveSelectedLensProfile();
    _activeResolved = active;

    const b = canvasEl.getBoundingClientRect();
    const a = vwEl.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) {
      ovCanvas.hidden = true;
      return;
    }

    ovCanvas.hidden = false;
    ovCanvas.dataset.mode = VIEW_MODE;
    ovCanvas.style.left = (b.left - a.left + vwEl.scrollLeft) + 'px';
    ovCanvas.style.top = (b.top - a.top + vwEl.scrollTop) + 'px';
    ovCanvas.style.width = b.width + 'px';
    ovCanvas.style.height = b.height + 'px';

    const dpr = window.devicePixelRatio || 1;
    const pw = Math.max(1, Math.round(b.width * dpr));
    const ph = Math.max(1, Math.round(b.height * dpr));
    if (ovCanvas.width !== pw || ovCanvas.height !== ph) {
      ovCanvas.width = pw;
      ovCanvas.height = ph;
    }

    const W2 = b.width;
    const H2 = b.height;
    const splitPx = Math.max(8, Math.min(W2 - 8, SPLIT_X * W2));
    const ctx = ovCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W2, H2);

    // 1) Draw uncorrected Before pixels on Left of split (or full canvas in 'before' mode)
    if ((VIEW_MODE === 'split' || VIEW_MODE === 'before') && _beforeBuf.width > 0 && _beforeBuf.height > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_MODE === 'before' ? W2 : splitPx, H2);
      ctx.clip();
      ctx.drawImage(_beforeBuf, 0, 0, _beforeBuf.width, _beforeBuf.height, 0, 0, W2, H2);
      ctx.restore();
    }

    // 2) Draw optical Distortion Grid & Vignetting Falloff highlights per region
    if (VIEW_MODE === 'split') {
      // Left region: Before (Raw Optics 0% baseline)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitPx, H2);
      ctx.clip();
      if (SHOW_VIG) drawVigOverlay(ctx, W2, H2, 0, false);
      if (SHOW_GRID) drawDistortionGridOverlay(ctx, W2, H2, 0, false);
      ctx.restore();

      // Right region: After (Selected Lens Profile)
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitPx, 0, W2 - splitPx, H2);
      ctx.clip();
      if (SHOW_VIG) drawVigOverlay(ctx, W2, H2, active.afterVg, true);
      if (SHOW_GRID) drawDistortionGridOverlay(ctx, W2, H2, active.afterDsx, true);
      ctx.restore();
    } else if (VIEW_MODE === 'before') {
      if (SHOW_VIG) drawVigOverlay(ctx, W2, H2, 0, false);
      if (SHOW_GRID) drawDistortionGridOverlay(ctx, W2, H2, 0, false);
    } else {
      if (SHOW_VIG) drawVigOverlay(ctx, W2, H2, active.afterVg, true);
      if (SHOW_GRID) drawDistortionGridOverlay(ctx, W2, H2, active.afterDsx, true);
    }

    // 3) Split Curtain Divider Line, Handle & Before/After Labels
    if (VIEW_MODE === 'split') {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(splitPx, 0);
      ctx.lineTo(splitPx, H2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitPx, 0);
      ctx.lineTo(splitPx, H2);
      ctx.stroke();

      // Center grab knob
      const ky = H2 * 0.5;
      ctx.fillStyle = 'rgba(8, 14, 30, 0.92)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(splitPx, ky, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Left / right arrows inside handle
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(splitPx - 8, ky);
      ctx.lineTo(splitPx - 3, ky - 4);
      ctx.lineTo(splitPx - 3, ky + 4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(splitPx + 8, ky);
      ctx.lineTo(splitPx + 3, ky - 4);
      ctx.lineTo(splitPx + 3, ky + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (splitPx > 95) {
        drawPill(
          ctx,
          'BEFORE · Raw Optics',
          12,
          12,
          'rgba(6, 12, 26, 0.84)',
          'rgba(255, 255, 255, 0.25)',
          '#e2e8f0',
          'left',
        );
      }
      if (W2 - splitPx > 105) {
        drawPill(
          ctx,
          `AFTER · ${active.label}`,
          W2 - 12,
          12,
          'rgba(6, 12, 26, 0.84)',
          'rgba(56, 189, 248, 0.55)',
          '#7dd3fc',
          'right',
        );
      }
    } else if (VIEW_MODE === 'before') {
      drawPill(
        ctx,
        'BEFORE · Raw Uncorrected Optics (Dist 0%, Vig 0%)',
        12,
        12,
        'rgba(6, 12, 26, 0.84)',
        'rgba(255, 255, 255, 0.28)',
        '#e2e8f0',
        'left',
      );
    } else {
      drawPill(
        ctx,
        `AFTER · ${active.label}`,
        12,
        12,
        'rgba(6, 12, 26, 0.84)',
        'rgba(56, 189, 248, 0.55)',
        '#7dd3fc',
        'left',
      );
    }

    updateHud(active);
  }

  // Wrap window.draw cleanly AFTER 08-lrc-pro.js so Before/After lens split & optics overlay never breaks exports or base canvas
  if (typeof window.draw === 'function') {
    const _drawPrev = window.draw;
    window.draw = function () {
      const fullMode = typeof FULL !== 'undefined' && FULL;
      const isDev = typeof mod === 'undefined' || mod === 'dev';
      const isLoaded = typeof loaded !== 'undefined' && loaded;
      const isRawBefore = typeof bf !== 'undefined' && bf && bf.checked;

      if (_renderingPair || fullMode || !LENS_BA_ON || !isDev || !isLoaded || isRawBefore) {
        const r = _drawPrev.apply(this, arguments);
        if (!fullMode && !_renderingPair) {
          if (!LENS_BA_ON || !isDev || !isLoaded || isRawBefore) {
            ovCanvas.hidden = true;
            hudEl.hidden = true;
          }
        }
        return r;
      }

      const prof = resolveSelectedLensProfile();
      _activeResolved = prof;

      const curV = typeof V !== 'undefined' && V ? V : null;
      const canvasEl = document.getElementById('c');
      if (!curV || !canvasEl) {
        return _drawPrev.apply(this, arguments);
      }

      const savedDsx = curV.dsx;
      const savedVg = curV.vg;
      const savedCa = curV.ca;
      let res;
      _renderingPair = true;
      try {
        // 1) Render raw uncorrected optics (dsx=0, vg=0, ca=0) preserving all other edits
        curV.dsx = 0;
        curV.vg = 0;
        curV.ca = 0;
        res = _drawPrev.apply(this, arguments);

        if (canvasEl.width > 0 && canvasEl.height > 0) {
          if (_beforeBuf.width !== canvasEl.width) _beforeBuf.width = canvasEl.width;
          if (_beforeBuf.height !== canvasEl.height) _beforeBuf.height = canvasEl.height;
          const bctx = _beforeBuf.getContext('2d');
          if (bctx) bctx.drawImage(canvasEl, 0, 0);
        }

        // 2) Render selected Lens Profile optics onto #c when in Split or After mode
        if (VIEW_MODE !== 'before') {
          curV.dsx = prof.afterDsx;
          curV.vg = prof.afterVg;
          curV.ca = prof.afterCa;
          res = _drawPrev.apply(this, arguments);
        }
      } finally {
        curV.dsx = savedDsx;
        curV.vg = savedVg;
        curV.ca = savedCa;
        _renderingPair = false;
      }

      renderOverlay2D(prof);
      return res;
    };

    const bfEl = document.getElementById('bf');
    if (bfEl) bfEl.onchange = window.draw;
  }

  // Wrap window.setMod cleanly
  if (typeof window.setMod === 'function') {
    const _setModPrev = window.setMod;
    window.setMod = function (m) {
      const res = _setModPrev.apply(this, arguments);
      if (m !== 'dev') {
        ovCanvas.hidden = true;
        hudEl.hidden = true;
      } else if (LENS_BA_ON) {
        if (typeof window.draw === 'function') window.draw();
      }
      syncToggleButtons();
      return res;
    };
  }

  async function setActive(nextState) {
    if (nextState && (typeof loaded === 'undefined' || !loaded)) {
      if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof openPhoto === 'function') {
        const tid = (typeof selId !== 'undefined' && selId) || PH[0].id;
        if (tid) await openPhoto(tid);
      }
      if (typeof loaded === 'undefined' || !loaded) {
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = 'Import or open a photo first to preview Lens Before/After.';
        return;
      }
    }
    if (nextState && document.body.dataset.m !== 'dev' && typeof window.setMod === 'function') {
      window.setMod('dev');
    }
    LENS_BA_ON = Boolean(nextState);
    if (LENS_BA_ON) {
      if (typeof bf !== 'undefined' && bf && bf.checked) bf.checked = false;
      if (typeof SPL !== 'undefined' && SPL) {
        SPL = 0;
        if (svBtn) svBtn.classList.remove('on');
      }
    }
    syncToggleButtons();
    if (!LENS_BA_ON) {
      ovCanvas.hidden = true;
      hudEl.hidden = true;
    }
    const stEl = document.getElementById('st');
    if (stEl) {
      stEl.textContent = LENS_BA_ON
        ? 'Lens Before/After overlay active — drag divider or switch Split/Before/After.'
        : 'Lens Before/After overlay closed.';
    }
    if (typeof window.draw === 'function') window.draw();
  }

  function toggleOverlay() {
    void setActive(!LENS_BA_ON);
  }

  // Wire buttons & interactive split pointer scrubber
  if (topBtn) topBtn.onclick = toggleOverlay;
  if (panelBtn) panelBtn.onclick = toggleOverlay;

  if (svBtn) {
    const prevSv = svBtn.onclick;
    svBtn.onclick = function () {
      if (LENS_BA_ON) {
        LENS_BA_ON = false;
        ovCanvas.hidden = true;
        hudEl.hidden = true;
        syncToggleButtons();
      }
      if (typeof prevSv === 'function') return prevSv.apply(this, arguments);
    };
  }

  hudEl.querySelectorAll('[data-lens-mode]').forEach((btn) => {
    btn.onclick = () => {
      VIEW_MODE = btn.dataset.lensMode || 'split';
      if (typeof window.draw === 'function') window.draw();
    };
  });

  const chkGrid = document.getElementById('sg-lens-chk-grid');
  if (chkGrid) {
    chkGrid.onchange = () => {
      SHOW_GRID = chkGrid.checked;
      renderOverlay2D();
    };
  }

  const chkVig = document.getElementById('sg-lens-chk-vig');
  if (chkVig) {
    chkVig.onchange = () => {
      SHOW_VIG = chkVig.checked;
      renderOverlay2D();
    };
  }

  const closeBtn = document.getElementById('sg-lens-close');
  if (closeBtn) closeBtn.onclick = () => setActive(false);

  const applyBtn = document.getElementById('sg-lens-apply');
  if (applyBtn) {
    applyBtn.onclick = () => {
      const prof = resolveSelectedLensProfile();
      if (typeof V !== 'undefined' && V) {
        V.dsx = prof.afterDsx;
        V.vg = prof.afterVg;
        V.ca = prof.afterCa;
        if (typeof sync === 'function') sync();
        if (typeof window.draw === 'function') window.draw();
        if (typeof push === 'function') push();
        if (typeof st !== 'undefined' && st) {
          st.textContent = `Applied lens profile "${prof.label}" (Distortion ${fmtSignedPct(prof.afterDsx)}, Vignette ${fmtSignedPct(prof.afterVg)}).`;
        }
      }
    };
  }

  // Smooth 60fps draggable split curtain without recompiling WebGL shaders
  function updateSplitFromClientX(clientX) {
    const b = ovCanvas.getBoundingClientRect();
    if (b.width <= 0) return;
    SPLIT_X = Math.max(0.04, Math.min(0.96, (clientX - b.left) / b.width));
    renderOverlay2D();
  }

  ovCanvas.onpointerdown = (ev) => {
    if (!LENS_BA_ON || VIEW_MODE !== 'split') return;
    _draggingSplit = true;
    try { ovCanvas.setPointerCapture(ev.pointerId); } catch (_) {}
    updateSplitFromClientX(ev.clientX);
  };
  ovCanvas.onpointermove = (ev) => {
    if (!_draggingSplit) return;
    updateSplitFromClientX(ev.clientX);
  };
  ovCanvas.onpointerup = (ev) => {
    if (!_draggingSplit) return;
    _draggingSplit = false;
    try { ovCanvas.releasePointerCapture(ev.pointerId); } catch (_) {}
  };
  ovCanvas.onpointercancel = () => { _draggingSplit = false; };

  window.addEventListener('resize', () => {
    if (LENS_BA_ON) renderOverlay2D();
  });
  if (vwEl) {
    vwEl.addEventListener('scroll', () => {
      if (LENS_BA_ON) renderOverlay2D();
    });
  }

  // Refresh immediately if user uploads or removes a custom .lcp lens profile
  for (const evtName of ['lens-profile-associated', 'lens-profile-removed']) {
    window.addEventListener(evtName, () => {
      profileFetchCache.clear();
      if (LENS_BA_ON && typeof window.draw === 'function') window.draw();
    });
  }

  // Keyboard shortcut Shift+L & Escape to close
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && LENS_BA_ON) {
      setActive(false);
      return;
    }
    const t = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox')) return;
    if (e.shiftKey && e.key.toLowerCase() === 'l' && typeof loaded !== 'undefined' && loaded && typeof mod !== 'undefined' && mod === 'dev') {
      e.preventDefault();
      toggleOverlay();
    }
  });

  if (typeof SK_DATA !== 'undefined' && Array.isArray(SK_DATA)) {
    SK_DATA.push({
      c: 'Compare',
      k: 'Shift+L',
      d: 'Toggle Lens Profile Before/After distortion & vignetting overlay',
    });
  }

  window.sgLensOverlay = {
    open: () => setActive(true),
    close: () => setActive(false),
    toggle: toggleOverlay,
    setMode: (m) => {
      if (m === 'split' || m === 'before' || m === 'after') {
        VIEW_MODE = m;
        if (typeof window.draw === 'function') window.draw();
      }
    },
    setSplitX: (x) => {
      const n = Number(x);
      if (Number.isFinite(n)) {
        SPLIT_X = Math.max(0.04, Math.min(0.96, n));
        renderOverlay2D();
      }
    },
    resolveProfile: resolveSelectedLensProfile,
    getState: () => ({
      active: LENS_BA_ON,
      mode: VIEW_MODE,
      splitX: SPLIT_X,
      showGrid: SHOW_GRID,
      showVig: SHOW_VIG,
      profile: _activeResolved || resolveSelectedLensProfile(),
    }),
  };
})();
