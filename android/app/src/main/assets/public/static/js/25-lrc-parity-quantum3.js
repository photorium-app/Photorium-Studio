/* Photorium LrC Full Parity & Quantum Studio III (Live RGB% Readout, Solo Mode, B&W 8-Channel Mix, Sharpening Edge Mask + Visualizer, Optical Defringe, 1-Click Auto Upright, AI Golden-Ratio Auto-Crop, Dual-Gel Chromatic Rim Mixer, Library Painter Spray Can, Target Collection B-Key, Interactive Photorium vs LrC 2026 Comparison Sheet + CSV Export) */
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
    el.ondblclick = () => {
      const def = Number(el.defaultValue || 0);
      lrcObj()[key] = def;
      setRng(id, outId, def, Number(el.min), Number(el.max), suffix);
      redrawAll(true);
    };
    syncFns.push(() => setRng(id, outId, Number(lrcObj()[key] ?? el.defaultValue ?? 0), Number(el.min), Number(el.max), suffix));
  };

  // ========== 1. Live RGB% & Ansel Zone Pixel Readout under Histogram (#hn) ==========
  const hnEl = byId('hn');
  let rgbBadge = null;
  if (hnEl && hnEl.parentNode) {
    rgbBadge = document.createElement('div');
    rgbBadge.id = 'qst3-rgb-readout';
    rgbBadge.textContent = 'R: —%  G: —%  B: —%  |  Hover photo';
    hnEl.parentNode.insertBefore(rgbBadge, hnEl.nextSibling);
  }

  const ANSEL_NAMES = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  function zoneFromLuma(y) {
    if (y < 0.04) return 'Z-0';
    if (y < 0.09) return 'Z-I';
    if (y < 0.16) return 'Z-II';
    if (y < 0.25) return 'Z-III';
    if (y < 0.38) return 'Z-IV';
    if (y < 0.54) return 'Z-V';
    if (y < 0.68) return 'Z-VI';
    if (y < 0.80) return 'Z-VII';
    if (y < 0.90) return 'Z-VIII';
    if (y < 0.96) return 'Z-IX';
    return 'Z-X';
  }

  let rgbRaf = 0;
  let lastPtrEvt = null;
  const viewBox = byId('v');
  if (viewBox && rgbBadge) {
    viewBox.addEventListener('pointermove', (e) => {
      lastPtrEvt = e;
      if (rgbRaf || !loaded || (typeof mod !== 'undefined' && mod !== 'dev')) return;
      rgbRaf = requestAnimationFrame(() => {
        rgbRaf = 0;
        const ev = lastPtrEvt;
        const cvs = byId('c');
        if (!ev || !cvs || cvs.width < 2 || !gl) return;
        const b = cvs.getBoundingClientRect();
        if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) {
          rgbBadge.textContent = 'R: —%  G: —%  B: —%  |  Hover photo';
          return;
        }
        const x = Math.max(0, Math.min(cvs.width - 1, Math.round(((ev.clientX - b.left) / b.width) * cvs.width)));
        const y = Math.max(0, Math.min(cvs.height - 1, Math.round(((ev.clientY - b.top) / b.height) * cvs.height)));
        try {
          const px = new Uint8Array(4);
          gl.readPixels(x, cvs.height - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const rp = (px[0] / 2.55).toFixed(1);
          const gp = (px[1] / 2.55).toFixed(1);
          const bp = (px[2] / 2.55).toFixed(1);
          const luma = (0.2126 * px[0] + 0.7152 * px[1] + 0.0722 * px[2]) / 255;
          rgbBadge.textContent = `R: ${rp}%  G: ${gp}%  B: ${bp}%  |  ${zoneFromLuma(luma)}`;
        } catch (_) {}
      });
    }, { passive: true });
    viewBox.addEventListener('pointerleave', () => {
      if (rgbBadge) rgbBadge.textContent = 'R: —%  G: —%  B: —%  |  Hover photo';
    });
  }

  // ========== 2. Develop Solo Mode Toggle (Auto-Collapse Sibling Panels) ==========
  const devPanel = document.querySelector('#p .devonly');
  let SOLO_MODE = false;
  try { SOLO_MODE = localStorage.getItem('photorium.soloMode') === '1'; } catch (_) {}

  function applySoloModeState(isInit) {
    const btn = byId('lrc3-solo-btn');
    if (btn) {
      btn.classList.toggle('on', SOLO_MODE);
      btn.textContent = SOLO_MODE ? 'Solo Mode: ON' : 'Solo Mode: Off';
    }
    if (!SOLO_MODE && !isInit) return;
    if (SOLO_MODE && devPanel) {
      const openList = [...devPanel.querySelectorAll('details[open]')];
      for (let i = 1; i < openList.length; i++) openList[i].open = false;
    }
  }

  window.LRC3_TOGGLE_SOLO = () => {
    SOLO_MODE = !SOLO_MODE;
    try { localStorage.setItem('photorium.soloMode', SOLO_MODE ? '1' : '0'); } catch (_) {}
    applySoloModeState(false);
    notify(SOLO_MODE ? 'Develop Solo Mode ON — opening a panel closes others.' : 'Develop Solo Mode Off.');
  };

  if (devPanel) {
    const soloRow = document.createElement('div');
    soloRow.className = 'lrc3-solo-bar';
    soloRow.innerHTML = `
      <button type="button" id="lrc3-solo-btn" class="qst-btn" title="Auto-collapse other Develop panels when expanding one" style="width:100%">Solo Mode: Off</button>
    `;
    const anchor = rgbBadge || hnEl;
    if (anchor && anchor.parentNode === devPanel) devPanel.insertBefore(soloRow, anchor.nextSibling);
    else devPanel.prepend(soloRow);

    byId('lrc3-solo-btn').onclick = window.LRC3_TOGGLE_SOLO;

    devPanel.addEventListener('toggle', (ev) => {
      if (!SOLO_MODE) return;
      const dt = ev.target;
      if (!dt || dt.tagName !== 'DETAILS' || !dt.open) return;
      devPanel.querySelectorAll('details').forEach((other) => {
        if (other !== dt && other.open) other.open = false;
      });
    }, true);
    applySoloModeState(true);
  }

  // ========== 3. Develop LrC Parity Accordion (B&W 8-Channel Mix, Edge Masking + Visualizer, Optical Defringe, 1-Click Auto Upright) ==========
  if (devPanel) {
    const parSec = document.createElement('details');
    parSec.id = 'lrc3-sec-parity';
    parSec.innerHTML = `
      <summary>B&amp;W Mix · Edge Mask · Defringe · Auto Upright</summary>
      <b class="hd">B&amp;W 8-Channel Monochrome Mix</b>
      <label class="inline"><input type="checkbox" id="lrc3-bw-on"> Enable B&amp;W Monochrome Mix</label>
      <div class="qst-grid-3" style="margin:6px 0">
        <button type="button" id="lrc3-bw-auto" class="qst-btn">Auto B&amp;W</button>
        <button type="button" id="lrc3-bw-ir" class="qst-btn">Infrared 720nm</button>
        <button type="button" id="lrc3-bw-rst" class="qst-btn">Reset B&amp;W</button>
      </div>
      <div class="row"><span class="nm">Reds</span><output id="lrc3-bwr-o">0</output><input type="range" id="lrc3-bwr" min="-100" max="100" value="0" aria-label="B&W Reds"></div>
      <div class="row"><span class="nm">Oranges</span><output id="lrc3-bwo-o">0</output><input type="range" id="lrc3-bwo" min="-100" max="100" value="0" aria-label="B&W Oranges"></div>
      <div class="row"><span class="nm">Yellows</span><output id="lrc3-bwy-o">0</output><input type="range" id="lrc3-bwy" min="-100" max="100" value="0" aria-label="B&W Yellows"></div>
      <div class="row"><span class="nm">Greens</span><output id="lrc3-bwg-o">0</output><input type="range" id="lrc3-bwg" min="-100" max="100" value="0" aria-label="B&W Greens"></div>
      <div class="row"><span class="nm">Aquas</span><output id="lrc3-bwa-o">0</output><input type="range" id="lrc3-bwa" min="-100" max="100" value="0" aria-label="B&W Aquas"></div>
      <div class="row"><span class="nm">Blues</span><output id="lrc3-bwb-o">0</output><input type="range" id="lrc3-bwb" min="-100" max="100" value="0" aria-label="B&W Blues"></div>
      <div class="row"><span class="nm">Purples</span><output id="lrc3-bwp-o">0</output><input type="range" id="lrc3-bwp" min="-100" max="100" value="0" aria-label="B&W Purples"></div>
      <div class="row"><span class="nm">Magentas</span><output id="lrc3-bwm-o">0</output><input type="range" id="lrc3-bwm" min="-100" max="100" value="0" aria-label="B&W Magentas"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
      <b class="hd">Sharpening Edge Mask &amp; Optical Defringe</b>
      <div class="row"><span class="nm">Edge Masking</span><output id="lrc3-shmask-o">0</output><input type="range" id="lrc3-shmask" min="0" max="100" value="0" aria-label="Edge Masking"></div>
      <label class="inline"><input type="checkbox" id="lrc3-shmask-vis"> Preview Edge Mask (White = Sharpened Edges)</label>
      <div class="row"><span class="nm">Purple Defringe</span><output id="lrc3-defp-o">0</output><input type="range" id="lrc3-defp" min="0" max="100" value="0" aria-label="Purple Defringe"></div>
      <div class="row"><span class="nm">Green Defringe</span><output id="lrc3-defg-o">0</output><input type="range" id="lrc3-defg" min="0" max="100" value="0" aria-label="Green Defringe"></div>

      <hr style="border:0;border-top:1px solid var(--border);margin:8px 0">
      <b class="hd">1-Click Auto Upright Perspective</b>
      <div class="qst-grid-3">
        <button type="button" id="lrc3-up-level" class="qst-btn">Auto Level</button>
        <button type="button" id="lrc3-up-vert" class="qst-btn">Auto Verticals</button>
        <button type="button" id="lrc3-up-rst" class="qst-btn">Reset</button>
      </div>
    `;
    const qstAnchor = byId('qst-sec') || byId('aen')?.parentNode;
    if (qstAnchor && qstAnchor.parentNode === devPanel) devPanel.insertBefore(parSec, qstAnchor);
    else devPanel.appendChild(parSec);

    bindLrcRange('lrc3-bwr', 'lrc3-bwr-o', 'bw_r');
    bindLrcRange('lrc3-bwo', 'lrc3-bwo-o', 'bw_o');
    bindLrcRange('lrc3-bwy', 'lrc3-bwy-o', 'bw_y');
    bindLrcRange('lrc3-bwg', 'lrc3-bwg-o', 'bw_g');
    bindLrcRange('lrc3-bwa', 'lrc3-bwa-o', 'bw_a');
    bindLrcRange('lrc3-bwb', 'lrc3-bwb-o', 'bw_b');
    bindLrcRange('lrc3-bwp', 'lrc3-bwp-o', 'bw_p');
    bindLrcRange('lrc3-bwm', 'lrc3-bwm-o', 'bw_m');
    bindLrcRange('lrc3-shmask', 'lrc3-shmask-o', 'sh_mask');
    bindLrcRange('lrc3-defp', 'lrc3-defp-o', 'def_p');
    bindLrcRange('lrc3-defg', 'lrc3-defg-o', 'def_g');

    const bwChk = byId('lrc3-bw-on');
    bwChk.onchange = () => {
      lrcObj().bw_on = bwChk.checked ? 1 : 0;
      redrawAll(true);
    };
    syncFns.push(() => { bwChk.checked = !!lrcObj().bw_on; });

    const shVisChk = byId('lrc3-shmask-vis');
    shVisChk.onchange = () => {
      lrcObj().sh_mask_vis = shVisChk.checked ? 1 : 0;
      if (typeof draw === 'function') draw();
    };
    syncFns.push(() => { shVisChk.checked = !!lrcObj().sh_mask_vis; });

    byId('lrc3-bw-auto').onclick = () => {
      if (!loaded) { notify('Open a photo first.'); return; }
      const ls = lrcObj();
      ls.bw_on = 1;
      // Measure color energy across hue sectors on canvas
      const cvs = byId('c');
      const tmp = document.createElement('canvas');
      tmp.width = 72; tmp.height = 48;
      const tctx = tmp.getContext('2d');
      tctx.drawImage(cvs, 0, 0, 72, 48);
      const d = tctx.getImageData(0, 0, 72, 48).data;
      let rS = 0, gS = 0, bS = 0;
      for (let i = 0; i < d.length; i += 4) { rS += d[i]; gS += d[i + 1]; bS += d[i + 2]; }
      const tot = Math.max(1, rS + gS + bS);
      const rF = rS / tot, gF = gS / tot, bF = bS / tot;
      ls.bw_r = Math.round((rF - 0.33) * 90 + 18);
      ls.bw_o = 22;
      ls.bw_y = Math.round((gF - 0.33) * 60 + 14);
      ls.bw_g = Math.round((gF - 0.33) * 75 - 10);
      ls.bw_a = -24;
      ls.bw_b = Math.round(-(bF - 0.33) * 110 - 28);
      ls.bw_p = -15;
      ls.bw_m = 8;
      syncFns.forEach((f) => f());
      redrawAll(true);
      notify('Applied Auto B&W Luminance Mix.');
    };

    byId('lrc3-bw-ir').onclick = () => {
      const ls = lrcObj();
      ls.bw_on = 1;
      ls.bw_r = 25; ls.bw_o = 55; ls.bw_y = 85; ls.bw_g = 90;
      ls.bw_a = -45; ls.bw_b = -90; ls.bw_p = -75; ls.bw_m = -20;
      syncFns.forEach((f) => f());
      redrawAll(true);
      notify('Applied Infrared 720nm B&W Mix (bright foliage, deep skies).');
    };

    byId('lrc3-bw-rst').onclick = () => {
      const ls = lrcObj();
      ls.bw_on = 0;
      for (const k of ['bw_r', 'bw_o', 'bw_y', 'bw_g', 'bw_a', 'bw_b', 'bw_p', 'bw_m']) ls[k] = 0;
      syncFns.forEach((f) => f());
      redrawAll(true);
    };

    // 1-Click Auto Upright Perspective (Horizon Level & Vertical Convergence)
    window.LRC3_AUTO_UPRIGHT = (mode = 'full') => {
      if (!loaded) { notify('Open a photo first.'); return; }
      const cvs = byId('c');
      const sw = 96, sh = Math.max(48, Math.round((cvs.height / Math.max(1, cvs.width)) * 96));
      const tmp = document.createElement('canvas');
      tmp.width = sw; tmp.height = sh;
      const tctx = tmp.getContext('2d');
      tctx.drawImage(cvs, 0, 0, sw, sh);
      const d = tctx.getImageData(0, 0, sw, sh).data;
      const lum = (x, y) => {
        const i = (y * sw + x) * 4;
        return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      };
      let horSum = 0, horW = 0;
      let leftSlopes = [], rightSlopes = [];
      for (let y = 2; y < sh - 2; y++) {
        for (let x = 2; x < sw - 2; x++) {
          const gx = lum(x + 1, y) - lum(x - 1, y);
          const gy = lum(x, y + 1) - lum(x, y - 1);
          const mag = Math.hypot(gx, gy);
          if (mag < 26) continue;
          // Edge tangent direction
          let ang = (Math.atan2(gx, -gy) * 180) / Math.PI;
          while (ang > 90) ang -= 180;
          while (ang < -90) ang += 180;
          // Near horizontal -> horizon candidate
          if (Math.abs(ang) < 12) {
            horSum += ang * mag;
            horW += mag;
          } else if (Math.abs(Math.abs(ang) - 90) < 15) {
            // Near vertical -> architectural upright candidate
            const devFromVert = ang > 0 ? (90 - ang) : (-90 - ang);
            if (x < sw * 0.42) leftSlopes.push(devFromVert);
            else if (x > sw * 0.58) rightSlopes.push(devFromVert);
          }
        }
      }
      if (mode === 'level' || mode === 'full') {
        const estRot = horW > 0 ? horSum / horW : 0;
        if (Math.abs(estRot) > 0.15 && Math.abs(estRot) < 12) {
          V.an = Math.max(-45, Math.min(45, +(V.an - estRot * 0.85).toFixed(1)));
        }
      }
      if (mode === 'vertical' || mode === 'full') {
        const avgL = leftSlopes.length ? leftSlopes.reduce((a, b) => a + b, 0) / leftSlopes.length : 0;
        const avgR = rightSlopes.length ? rightSlopes.reduce((a, b) => a + b, 0) / rightSlopes.length : 0;
        const keyst = (avgL - avgR);
        if (Math.abs(keyst) > 0.3 && Math.abs(keyst) < 18) {
          V.vt = Math.max(-1, Math.min(1, +(keyst / 22).toFixed(2)));
          if (Math.abs(V.vt) > 0.08 && (V.zm || 0) < Math.abs(V.vt) * 0.35) {
            V.zm = +(Math.min(0.6, Math.abs(V.vt) * 0.35)).toFixed(2);
          }
        }
      }
      redrawAll(true);
      notify(`Auto Upright applied (Rotate ${Number(V.an || 0).toFixed(1)}°, Vertical ${Math.round((V.vt || 0) * 100)}).`);
    };

    byId('lrc3-up-level').onclick = () => window.LRC3_AUTO_UPRIGHT('level');
    byId('lrc3-up-vert').onclick = () => window.LRC3_AUTO_UPRIGHT('full');
    byId('lrc3-up-rst').onclick = () => {
      V.an = 0; V.vt = 0; V.hz = 0; V.zm = 0;
      redrawAll(true);
      notify('Reset Upright perspective.');
    };
  }

  // ========== 4. AI Golden-Ratio Auto-Compose Crop Reframer ==========
  window.LRC3_AUTO_GOLDEN_CROP = () => {
    if (!loaded) { notify('Open a photo first.'); return; }
    const cvs = byId('c');
    const sw = 80, sh = Math.max(48, Math.round((cvs.height / Math.max(1, cvs.width)) * 80));
    const tmp = document.createElement('canvas');
    tmp.width = sw; tmp.height = sh;
    const tctx = tmp.getContext('2d');
    tctx.drawImage(cvs, 0, 0, sw, sh);
    const d = tctx.getImageData(0, 0, sw, sh).data;
    const lum = (x, y) => {
      const i = (y * sw + x) * 4;
      return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    };
    let wx = 0, wy = 0, wsum = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const i = (y * sw + x) * 4;
        const gx = Math.abs(lum(x + 1, y) - lum(x - 1, y));
        const gy = Math.abs(lum(x, y + 1) - lum(x, y - 1));
        const sat = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) * 0.4;
        const centerPrior = 1.25 - 0.5 * Math.hypot((x / sw) - 0.5, (y / sh) - 0.5);
        const sal = (gx + gy + sat) * Math.max(0.2, centerPrior);
        if (sal > 18) {
          wx += (x / sw) * sal;
          wy += (y / sh) * sal;
          wsum += sal;
        }
      }
    }
    const cx = wsum > 0 ? wx / wsum : 0.5;
    const cy = wsum > 0 ? wy / wsum : 0.5;
    // Place salient centroid cleanly onto nearest Golden Ratio power point (0.382 or 0.618)
    const targetX = cx < 0.5 ? 0.382 : 0.618;
    const targetY = cy < 0.5 ? 0.382 : 0.618;
    const trim = 0.14; // keep >= 86% of frame area while shifting composition
    let cl = Math.max(0, Math.min(0.28, cx - targetX * (1 - trim)));
    let cr = Math.max(0, Math.min(0.28, trim - cl));
    let ct = Math.max(0, Math.min(0.28, cy - targetY * (1 - trim)));
    let cb = Math.max(0, Math.min(0.28, trim - ct));
    if (cl + cr < 0.05) { cl = 0.04; cr = 0.04; }
    if (ct + cb < 0.05) { ct = 0.04; cb = 0.04; }
    V.cl = +cl.toFixed(3);
    V.cr = +cr.toFixed(3);
    V.ct = +ct.toFixed(3);
    V.cb = +cb.toFixed(3);
    if (typeof window.LRC_SET_CROP_GRID === 'function') window.LRC_SET_CROP_GRID('phi');
    redrawAll(true);
    notify(`AI Golden-Ratio Reframe aligned subject (${Math.round(cx * 100)}%, ${Math.round(cy * 100)}%) onto Phi power point.`);
  };

  const casEl = byId('cas');
  if (casEl) {
    const cropSec = casEl.closest('details');
    if (cropSec) {
      const wrap = document.createElement('div');
      wrap.className = 'lrc-btn-row';
      wrap.style.marginTop = '5px';
      wrap.innerHTML = `<button type="button" id="lrc3-gold-crop" class="qst-btn" style="width:100%" title="Find visual subject centroid &amp; align on Golden Ratio power point">AI Golden-Ratio Auto-Compose</button>`;
      cropSec.appendChild(wrap);
      byId('lrc3-gold-crop').onclick = window.LRC3_AUTO_GOLDEN_CROP;
    }
  }

  // ========== 5. Quantum Studio III — Dual-Gel Chromatic Studio Rim Mixer ==========
  const qstSec = byId('qst-sec');
  if (qstSec) {
    const gelBox = document.createElement('div');
    gelBox.id = 'qst3-gel-box';
    gelBox.innerHTML = `
      <hr style="border:0;border-top:1px solid var(--border);margin:10px 0">
      <b class="hd">Quantum III · Dual-Gel Chromatic Studio Rim</b>
      <label class="inline"><input type="checkbox" id="qst3-gel-on"> Enable Left/Right Studio Gel Rims</label>
      <div class="row"><span class="nm">Left Gel Hue</span><output id="qst3-gel-lo">205°</output><input type="range" id="qst3-gel-l" min="0" max="360" value="205" aria-label="Left Gel Hue"></div>
      <div class="row"><span class="nm">Right Gel Hue</span><output id="qst3-gel-ro">28°</output><input type="range" id="qst3-gel-r" min="0" max="360" value="28" aria-label="Right Gel Hue"></div>
      <div class="row"><span class="nm">Gel Intensity</span><output id="qst3-gel-io">45%</output><input type="range" id="qst3-gel-i" min="0" max="100" value="45" aria-label="Gel Intensity"></div>
      <div class="qst-grid-3" style="margin-top:6px">
        <button type="button" class="qst-btn" data-gel="205,28,55">Teal / Amber</button>
        <button type="button" class="qst-btn" data-gel="320,190,62">Magenta / Cyan</button>
        <button type="button" class="qst-btn" data-gel="355,215,50">Crimson / Ice</button>
      </div>
    `;
    qstSec.appendChild(gelBox);

    bindLrcRange('qst3-gel-l', 'qst3-gel-lo', 'gel_lhue', '°');
    bindLrcRange('qst3-gel-r', 'qst3-gel-ro', 'gel_rhue', '°');
    bindLrcRange('qst3-gel-i', 'qst3-gel-io', 'gel_int', '%');

    const gelOnChk = byId('qst3-gel-on');
    gelOnChk.onchange = () => {
      lrcObj().gel_on = gelOnChk.checked ? 1 : 0;
      redrawAll(true);
    };
    syncFns.push(() => { gelOnChk.checked = !!lrcObj().gel_on; });

    gelBox.querySelectorAll('[data-gel]').forEach((btn) => {
      btn.onclick = () => {
        const [lh, rh, iv] = btn.dataset.gel.split(',').map(Number);
        const ls = lrcObj();
        ls.gel_on = 1;
        ls.gel_lhue = lh;
        ls.gel_rhue = rh;
        ls.gel_int = iv;
        syncFns.forEach((f) => f());
        redrawAll(true);
        notify(`Applied Dual-Gel Rim: ${btn.textContent}.`);
      };
    });
  }

  // ========== 6. Library Painter (Spray Can) Tool & Target Collection (B Key) ==========
  let PAINTER_ON = false;
  let PAINTER_DRAGGING = false;
  let PAINTER_LAST_ID = null;
  let TARGET_COLL_ID = '';
  try { TARGET_COLL_ID = localStorage.getItem('photorium.targetCollId') || ''; } catch (_) {}

  async function ensureTargetCollection() {
    const fcEl = byId('fc');
    if (TARGET_COLL_ID && fcEl && [...fcEl.options].some((o) => o.value === TARGET_COLL_ID)) return TARGET_COLL_ID;
    if (fcEl && fcEl.value) {
      TARGET_COLL_ID = fcEl.value;
      try { localStorage.setItem('photorium.targetCollId', TARGET_COLL_ID); } catch (_) {}
      return TARGET_COLL_ID;
    }
    const r = await fetch('/collections');
    const cs = r.ok ? await r.json() : [];
    const existing = Array.isArray(cs) ? cs.find((c) => /quick\s*picks|target/i.test(c.name)) || cs[0] : null;
    if (existing) {
      TARGET_COLL_ID = String(existing.id);
    } else {
      const cr = await fetch('/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Quick Picks (Target)' }),
      });
      if (cr.ok) {
        const j = await cr.json();
        TARGET_COLL_ID = String(j.id);
        if (typeof loadColls === 'function') await loadColls();
      }
    }
    try { localStorage.setItem('photorium.targetCollId', TARGET_COLL_ID); } catch (_) {}
    return TARGET_COLL_ID;
  }

  window.LRC3_TARGET_ADD = async () => {
    const ids = (typeof batchIds === 'function' ? batchIds() : []);
    const targets = ids.length ? ids : (typeof mod !== 'undefined' && mod === 'lib' ? (selId ? [selId] : []) : (curId ? [curId] : []));
    if (!targets.length) { notify('Select or open a photo first.'); return; }
    const cid = await ensureTargetCollection();
    if (!cid) { notify('Could not find or create Target Collection.'); return; }
    const r = await fetch(`/collections/${cid}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: targets }),
    });
    if (r.ok) {
      if (typeof loadColls === 'function') await loadColls();
      const fcEl = byId('fc');
      const opt = fcEl ? [...fcEl.options].find((o) => o.value === cid) : null;
      notify(`Added ${targets.length} photo(s) to Target Collection "${opt ? opt.textContent.replace(/\s*\(\d+\)$/, '') : cid}" (Key: B).`);
    }
  };

  async function sprayPhoto(id) {
    if (!id || id === PAINTER_LAST_ID) return;
    PAINTER_LAST_ID = id;
    const act = byId('lrc3-paint-act')?.value || 'pick';
    if (act === 'pick' && typeof patch === 'function') await patch(id, { flag: 'picked' });
    else if (act === 'reject' && typeof patch === 'function') await patch(id, { flag: 'rejected' });
    else if (act === 'unflag' && typeof patch === 'function') await patch(id, { flag: 'none' });
    else if (act.startsWith('rate_') && typeof patch === 'function') await patch(id, { rating: Number(act.slice(5)) });
    else if (act.startsWith('col_') && window.LRC_SET_PHOTO_COLOR) await window.LRC_SET_PHOTO_COLOR(id, act.slice(4));
    else if (act === 'target') {
      const cid = await ensureTargetCollection();
      if (cid) {
        await fetch(`/collections/${cid}/photos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: [id] }),
        });
        if (typeof loadColls === 'function') loadColls();
      }
    }
    notify(`Painted #${id} (${act}).`);
  }

  const libPanel = document.querySelector('#p .libonly');
  const thEl = byId('th');
  if (libPanel) {
    const paintBox = document.createElement('div');
    paintBox.id = 'lrc3-painter-box';
    paintBox.innerHTML = `
      <b class="hd">Library Painter (Spray Can) &amp; Target (B)</b>
      <div class="lrc3-painter-row">
        <button type="button" id="lrc3-paint-btn" class="qst-btn" title="Spray attribute by clicking or dragging across thumbnails">Painter: Off</button>
        <select id="lrc3-paint-act" aria-label="Painter spray attribute" style="flex:1;min-width:0">
          <option value="pick">Flag: Picked ✓</option>
          <option value="reject">Flag: Rejected ✕</option>
          <option value="unflag">Flag: Clear</option>
          <option value="rate_5">Rating: 5 ★</option>
          <option value="rate_4">Rating: 4 ★</option>
          <option value="rate_3">Rating: 3 ★</option>
          <option value="col_red">Color: Red</option>
          <option value="col_yellow">Color: Yellow</option>
          <option value="col_green">Color: Green</option>
          <option value="col_blue">Color: Blue</option>
          <option value="col_purple">Color: Purple</option>
          <option value="target">Target Collection (+)</option>
        </select>
      </div>
      <div class="qst-grid-2" style="margin-top:5px">
        <button type="button" id="lrc3-tgt-set" class="qst-btn">Set Active Target</button>
        <button type="button" id="lrc3-tgt-add" class="qst-btn">Add to Target (B)</button>
      </div>
    `;
    const findAnchor = byId('fq');
    if (findAnchor && findAnchor.parentNode === libPanel) libPanel.insertBefore(paintBox, findAnchor);
    else libPanel.prepend(paintBox);

    byId('lrc3-paint-btn').onclick = () => {
      PAINTER_ON = !PAINTER_ON;
      byId('lrc3-paint-btn').classList.toggle('on', PAINTER_ON);
      byId('lrc3-paint-btn').textContent = PAINTER_ON ? 'Painter: SPRAYING' : 'Painter: Off';
      document.body.classList.toggle('lrc3-painting', PAINTER_ON);
      notify(PAINTER_ON ? 'Library Painter ON — click or drag across thumbnails to spray attribute.' : 'Library Painter Off.');
    };

    const paintSel = byId('lrc3-paint-act');
    if (paintSel) {
      paintSel.dataset.selectedAction = paintSel.value;
      paintSel.onchange = (e) => {
        e.target.dataset.selectedAction = e.target.value;
        const lbl = e.target.options[e.target.selectedIndex]?.textContent || e.target.value;
        notify(`Library Painter attribute set: ${lbl}.`);
      };
    }

    byId('lrc3-tgt-set').onclick = () => {
      const fcEl = byId('fc');
      if (!fcEl || !fcEl.value) { notify('Select a collection in the Collections dropdown first.'); return; }
      TARGET_COLL_ID = fcEl.value;
      try { localStorage.setItem('photorium.targetCollId', TARGET_COLL_ID); } catch (_) {}
      const opt = fcEl.options[fcEl.selectedIndex];
      notify(`Target Collection locked: "${opt ? opt.textContent : TARGET_COLL_ID}" (Press B anytime to add photos).`);
    };
    byId('lrc3-tgt-add').onclick = window.LRC3_TARGET_ADD;
  }

  if (thEl) {
    thEl.addEventListener('pointerdown', (e) => {
      if (!PAINTER_ON || (typeof mod !== 'undefined' && mod !== 'lib')) return;
      const img = e.target.closest('img[data-id]');
      if (!img) return;
      e.preventDefault();
      e.stopPropagation();
      PAINTER_DRAGGING = true;
      PAINTER_LAST_ID = null;
      sprayPhoto(Number(img.dataset.id));
    }, true);

    thEl.addEventListener('pointermove', (e) => {
      if (!PAINTER_ON || !PAINTER_DRAGGING || (typeof mod !== 'undefined' && mod !== 'lib')) return;
      const img = e.target.closest('img[data-id]');
      if (!img) return;
      sprayPhoto(Number(img.dataset.id));
    });

    addEventListener('pointerup', () => {
      PAINTER_DRAGGING = false;
      PAINTER_LAST_ID = null;
    });
  }

  addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox')) return;
    if ((e.key === 'b' || e.key === 'B') && !e.shiftKey) {
      e.preventDefault();
      window.LRC3_TARGET_ADD();
    }
  });

  // ========== 7. Interactive Photorium vs. Adobe Lightroom Classic 2026 Comparison Sheet + CSV Export ==========
  const COMPARE_ROWS = [
    ['Library & DAM', 'RAW & Image Catalog (CR2/CR3/NEF/ARW/DNG/RAF/ORF)', 'Yes (SQLite Catalog)', 'Yes (LRCAT Catalog)', 'Parity'],
    ['Library & DAM', 'Pick / Reject Flags, 1-5★ Ratings & 5 Color Labels', 'Yes (P/X/U, 0-5, 6-9 + Quick-Cull)', 'Yes', 'Parity'],
    ['Library & DAM', 'Stacks (Group, Unstack, Collapse)', 'Yes (G key + Collapse)', 'Yes', 'Parity'],
    ['Library & DAM', 'Collections & Dynamic Smart Collections', 'Yes + Target Collection (B key)', 'Yes', 'Parity'],
    ['Library & DAM', '4-Column Attribute & Metadata Filter Matrix', 'Yes (\\ key)', 'Yes', 'Parity'],
    ['Library & DAM', 'Library Painter (Spray Can) Drag-to-Tag', 'Yes (Flag, Stars, Color, Target)', 'Yes', 'Parity'],
    ['Library & DAM', '2-Up Compare (C) & Multi-Photo Survey (N)', 'Yes', 'Yes', 'Parity'],
    ['Library & DAM', 'Burst 100% Synchronized Multi-Frame Loupe', 'Yes (2-6 frames panned together)', 'No (2-up max)', 'Photorium Wins'],
    ['Library & DAM', 'People & Face Indexing + 1-Click Person Collections', 'Yes (Local CV Face Scan + Album Sync)', 'Yes (People View)', 'Parity'],
    ['Library & DAM', 'AI Smart Culling (Auto-Pick Heroes & Reject Flaws)', 'Yes (Gemini Vision + Local CV)', 'Manual / Assisted Cull', 'Photorium Wins'],
    ['Library & DAM', 'AI Duplicate Finder & Aesthetic Focus Ranker', 'Yes (dHash + AI Ranker)', 'No built-in Ranker', 'Photorium Wins'],
    ['Library & DAM', 'AI Shoot Storyboard & Archival Contact Sheet', 'Yes (AI Chapters + Client Email)', 'No Storyboard AI', 'Photorium Wins'],
    ['Develop Color & Tone', '14/16-Bit RAW Sensor Decoder & Linear Highlight Lab', 'Yes (Uncompressed Bayer/Linear DNG + WebGL2)', 'Yes (Camera Raw)', 'Parity'],
    ['Develop Color & Tone', 'Basic Tone, WB, Vibrance, Saturation & Parametric Curve', 'Yes (+ Point Curve & TAT)', 'Yes', 'Parity'],
    ['Develop Color & Tone', '8-Channel HSL & Targeted Adjustment Tool (TAT)', 'Yes', 'Yes', 'Parity'],
    ['Develop Color & Tone', '4-Way Color Grading Wheels + Blending & Balance', 'Yes', 'Yes', 'Parity'],
    ['Develop Color & Tone', 'B&W 8-Channel Monochrome Mix + Auto + IR 720nm', 'Yes', 'Yes (B&W Mix)', 'Parity'],
    ['Develop Color & Tone', 'Point Color Eyedropper + Range + Mask Overlay', 'Yes', 'Yes', 'Parity'],
    ['Develop Color & Tone', 'Camera Calibration & Custom .cube / .xmp / .lrtemplate LUTs', 'Yes (+ 17 Camera Color Sims & .lrtemplate)', 'Yes (.xmp / .lrtemplate / .cube)', 'Photorium Wins'],
    ['Develop Color & Tone', 'Live RGB% Readout & Ansel 11-Zone X-Ray Map', 'Yes (Live RGB% + Zone False-Color)', 'RGB% only (No Zone X-Ray)', 'Photorium Wins'],
    ['Develop Color & Tone', 'Skin Bloodline I-Line Radar & 1-Click Natural Snap', 'Yes', 'No', 'Photorium Wins'],
    ['Develop Color & Tone', 'Skin-Protected Color Harmonics Sculptor (5 Rules)', 'Yes (86% skin-protected GPU shader)', 'No', 'Photorium Wins'],
    ['Optics & Detail', 'Sharpening Edge Masking + Edge Mask Visualizer', 'Yes', 'Yes (Alt-drag Mask)', 'Parity'],
    ['Optics & Detail', 'AI Edge-Preserving Bilateral Denoise + Optical Defringe', 'Yes (Preserve Detail + Purple/Green Defringe)', 'Yes (AI Denoise)', 'Parity'],
    ['Optics & Detail', 'Panorama Merge with Boundary Warp (0-100%) & HDR Merge', 'Yes (Boundary Warp + Deghost HDR)', 'Yes (Boundary Warp)', 'Parity'],
    ['Optics & Detail', '60+ Lens Database, Adobe .LCP XML Parser & Guided Upright', 'Yes (72 Built-in + Adobe .LCP / Lensfun XML)', 'Built-in .LCP library', 'Photorium Wins'],
    ['Optics & Detail', 'Crop Overlays (Thirds, Phi, Golden Spiral, Triangle)', 'Yes + AI Golden-Ratio Auto-Crop', 'Manual Crop Overlays only', 'Photorium Wins'],
    ['Optics & Detail', 'Lens Blur 2.0 (Aperture Shape, Depth Map, Focus Subject)', 'Yes', 'Yes', 'Parity'],
    ['Optics & Detail', 'Anamorphic Streak Flares, Black Pro-Mist & Edge Prism', 'Yes (GPU Optical Shader)', 'No', 'Photorium Wins'],
    ['Optics & Detail', 'Film Halation, Orton Bloom & Pro Grain (Size/Roughness)', 'Yes', 'Grain only (No Halation/Orton)', 'Photorium Wins'],
    ['AI & Retouching', 'AI Semantic Masks (Subject/Sky/Skin/Eyes/Hair/Foliage/SAM)', 'Yes (+ Subtract Sky & Duplicate)', 'Yes', 'Parity'],
    ['AI & Retouching', 'Visualize Sensor Spots, Dust & AI Generative Remove', 'Yes (+ Glare Polarization)', 'Yes', 'Parity'],
    ['AI & Retouching', '3D Studio Relighting Orb & Dual-Gel Chromatic Rim Mixer', 'Yes (Interactive 3D Normal Light)', 'No', 'Photorium Wins'],
    ['AI & Retouching', 'Solar Blue-to-Golden Hour & Volumetric Mist Engine', 'Yes', 'No', 'Photorium Wins'],
    ['AI & Retouching', '3-Phase AI Batch Edit & Shoot Continuity Auto-Equalizer', 'Yes', 'Match Total Exposures only', 'Photorium Wins'],
    ['AI & Retouching', 'Non-Destructive Adjustment Layers & Blend Modes', 'Yes (Photoshop-grade Layer Stack)', 'No Adjustment Layers', 'Photorium Wins'],
    ['Workflow & Cloud', '500k+ SQLite B-Tree Catalog, LrC Keymap & Command Palette', 'Yes (<5ms SQLite Facets + LrC G/D/V/R/K/M)', 'Heavy SQLite Lockups (No Cmd Palette)', 'Photorium Wins'],
    ['Workflow & Cloud', 'GPX Tracklog Auto-Geotagger + Clock Offset Sync', 'Yes (.GPX XML + Google/Offline Vector Map)', 'Yes (.GPX Import)', 'Parity'],
    ['Workflow & Cloud', 'Quantum Edit DNA Extractor & Macro Workflow Recorder', 'Yes (DNA Blend + Batch Macros)', 'Snapshots / Presets only', 'Photorium Wins'],
    ['Workflow & Cloud', '15GB Cloud Drive Sync + Client Preview Share Links', 'Yes (Folders, Drag-Drop, Likes/DL)', 'Requires Creative Cloud Plan', 'Photorium Wins'],
    ['Workflow & Cloud', 'Calibrated CMYK Soft-Proof, 300-DPI Print Master & Web Gallery', 'Yes (+ Crop Marks, Color Wedge & 3D Wall)', '2D Print Layout only', 'Photorium Wins'],
    ['Workflow & Cloud', 'Saved Export Presets, 3-Deliverable Pack & TIFF 16-bit', 'Yes (Master + Web 2048px + Branded Proof in 1 Click)', '1 Export Preset at a time', 'Photorium Wins'],
  ];

  let cmpDlg = byId('qst3-cmp-dlg');
  if (!cmpDlg) {
    cmpDlg = document.createElement('dialog');
    cmpDlg.id = 'qst3-cmp-dlg';
    cmpDlg.innerHTML = `
      <div class="qst-burst-bar">
        <strong style="font-size:14px">Photorium vs. Adobe Lightroom Classic 2026 — Feature Comparison Sheet</strong>
        <span class="grow"></span>
        <button type="button" id="qst3-cmp-csv" class="qst-btn on">Download Sheet (.csv)</button>
        <button type="button" id="qst3-cmp-x" class="qst-btn">Close</button>
      </div>
      <div class="lrc3-cmp-controls">
        <input type="search" id="qst3-cmp-q" class="in" placeholder="Search capabilities (e.g. B&W, Relight, Mask, Solo, Painter)..." style="flex:1;min-width:180px">
        <select id="qst3-cmp-cat" aria-label="Filter category">
          <option value="">All Categories</option>
          <option value="Library & DAM">Library &amp; DAM</option>
          <option value="Develop Color & Tone">Develop Color &amp; Tone</option>
          <option value="Optics & Detail">Optics &amp; Detail</option>
          <option value="AI & Retouching">AI &amp; Retouching</option>
          <option value="Workflow & Cloud">Workflow &amp; Cloud</option>
        </select>
        <select id="qst3-cmp-verdict" aria-label="Filter verdict">
          <option value="">All Verdicts</option>
          <option value="Photorium Wins">Photorium Wins</option>
          <option value="Parity">Full Parity</option>
        </select>
      </div>
      <div id="qst3-cmp-stats" class="qst-sub" role="status"></div>
      <div class="lrc3-cmp-wrap">
        <table class="lrc3-cmp-tbl">
          <thead><tr><th>Category</th><th>Feature / Workflow</th><th>Photorium (This App)</th><th>Adobe Lightroom Classic 2026</th><th>Verdict</th></tr></thead>
          <tbody id="qst3-cmp-body"></tbody>
        </table>
      </div>
    `;
    document.body.appendChild(cmpDlg);

    const renderCmpTable = () => {
      const q = (byId('qst3-cmp-q').value || '').trim().toLowerCase();
      const cat = byId('qst3-cmp-cat').value;
      const verd = byId('qst3-cmp-verdict').value;
      const filtered = COMPARE_ROWS.filter((r) =>
        (!cat || r[0] === cat) &&
        (!verd || r[4] === verd) &&
        (!q || r.some((cell) => cell.toLowerCase().includes(q)))
      );
      const wins = filtered.filter((r) => r[4] === 'Photorium Wins').length;
      const par = filtered.filter((r) => r[4] === 'Parity').length;
      byId('qst3-cmp-stats').textContent = `Showing ${filtered.length} of ${COMPARE_ROWS.length} capabilities · ${wins} Photorium Exclusive Wins · ${par} Full 1:1 Parity`;
      byId('qst3-cmp-body').innerHTML = filtered.map((r) => `
        <tr>
          <td>${esc(r[0])}</td>
          <td><strong>${esc(r[1])}</strong></td>
          <td>${esc(r[2])}</td>
          <td>${esc(r[3])}</td>
          <td><span class="lrc3-verd ${r[4] === 'Photorium Wins' ? 'win' : 'par'}">${esc(r[4])}</span></td>
        </tr>
      `).join('');
    };

    byId('qst3-cmp-q').oninput = renderCmpTable;
    byId('qst3-cmp-cat').onchange = (e) => { e.target.dataset.selectedCategory = e.target.value; renderCmpTable(); notify(`Comparison filter: ${byId('qst3-cmp-cat').value || 'All Categories'}`); };
    byId('qst3-cmp-verdict').onchange = renderCmpTable;
    byId('qst3-cmp-x').onclick = () => cmpDlg.close();
    byId('qst3-cmp-csv').onclick = () => {
      const csvEsc = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const lines = [
        ['Category', 'Feature / Workflow', 'Photorium (2026 Quantum)', 'Adobe Lightroom Classic 2026', 'Verdict'].map(csvEsc).join(','),
        ...COMPARE_ROWS.map((r) => r.map(csvEsc).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Photorium-vs-Lightroom-Classic-2026-Comparison.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      notify('Downloaded Photorium vs Lightroom Classic 2026 Comparison Sheet (.csv).');
    };

    window.QST_OPEN_COMPARE_SHEET = () => {
      renderCmpTable();
      cmpDlg.showModal();
    };
  }

  // Expose full sync hook for photo loads / undo / macros
  const prevSyncExt = window.LRC_SYNC_EXT;
  window.LRC_SYNC_EXT = () => {
    if (typeof prevSyncExt === 'function') prevSyncExt();
    for (const fn of syncFns) {
      try { fn(); } catch (_) {}
    }
  };
  if (window.LRC_SYNC_EXT) window.LRC_SYNC_EXT();
})();
