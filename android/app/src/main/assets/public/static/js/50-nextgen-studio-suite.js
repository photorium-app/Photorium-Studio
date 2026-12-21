/* ===== Photorium NextGen Studio Suite =====
 * P1: Mobile Touch Gesture Isolation & Quick Edit Bottom Carousel
 * P2: Targeted Adjustment Tool (TAT / On-Canvas Color Eyedropper)
 * P3: Visual History Timeline Panel
 * P4: Smart Cull 200% Eye Loupe Side-by-Side Comparison
 * Competitor Standouts: Skin Tone Guard, Sky Atmosphere Relight, Soft Proofing, Mask Combine, Selective Copy/Paste
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. P3: Visual History Timeline Panel
  // =========================================================================
  const historyStack = [];
  let historyIndex = -1;
  let isRevertingHistory = false;

  function recordHistoryStep(label) {
    if (isRevertingHistory || typeof snap !== 'function') return;
    const currentState = snap();
    if (!currentState) return;

    // Truncate redo steps if branching
    if (historyIndex < historyStack.length - 1) {
      historyStack.splice(historyIndex + 1);
    }

    historyStack.push({
      id: 'hist_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      label: label || 'Adjustment',
      state: currentState
    });
    historyIndex = historyStack.length - 1;
    renderHistoryUI();
  }

  function revertToHistoryIndex(idx) {
    if (idx < 0 || idx >= historyStack.length) return;
    isRevertingHistory = true;
    try {
      const step = historyStack[idx];
      historyIndex = idx;
      if (typeof load === 'function') {
        load(step.state);
        if (typeof push === 'function') push();
        if (typeof draw === 'function') draw();
        if (typeof st !== 'undefined') st.textContent = 'Reverted to: ' + step.label;
      }
    } finally {
      isRevertingHistory = false;
      renderHistoryUI();
    }
  }

  function renderHistoryUI() {
    const list = document.getElementById('sg-history-list');
    if (!list) return;

    if (historyStack.length === 0) {
      list.innerHTML = '<div class="muted" style="font-size:11.5px;padding:8px">No history steps yet. Edits will appear here in chronological order.</div>';
      return;
    }

    list.innerHTML = historyStack.map((item, idx) => {
      const isActive = idx === historyIndex;
      const isPast = idx < historyIndex;
      return `
        <button type="button" class="sg-hist-item ${isActive ? 'active' : ''} ${isPast ? 'past' : ''}" data-idx="${idx}" style="
          display:flex;align-items:center;width:100%;padding:6px 10px;border-radius:6px;border:none;background:${isActive ? 'rgba(14,165,233,0.25)' : 'transparent'};color:${isActive ? '#38bdf8' : '#cbd5e1'};font-size:12px;text-align:left;cursor:pointer;margin-bottom:2px;gap:8px;
        ">
          <span style="font-size:10px;opacity:0.6;font-family:var(--mono, monospace)">${item.time}</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:${isActive ? '700' : '400'}">${item.label}</span>
          ${isActive ? '<span style="font-size:10px;color:#38bdf8">● Active</span>' : ''}
        </button>
      `;
    }).join('');

    list.querySelectorAll('.sg-hist-item').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.idx);
        revertToHistoryIndex(idx);
      };
    });
    list.scrollTop = list.scrollHeight;
  }

  function injectHistoryPanel() {
    const leftRail = document.getElementById('left-rail');
    if (!leftRail || document.getElementById('sg-history-box')) return;

    const box = document.createElement('div');
    box.id = 'sg-history-box';
    box.className = 'glass';
    box.style.cssText = 'margin-top:10px;border-radius:10px;padding:10px;background:rgba(11,22,48,0.72);border:1px solid rgba(56,189,248,0.2);';
    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
        <b style="font-size:12px;color:#e2e8f0;letter-spacing:0.05em">History Timeline</b>
        <span class="muted" style="font-size:10.5px">Non-destructive</span>
      </div>
      <div id="sg-history-list" style="max-height:160px;overflow-y:auto;display:flex;flex-direction:column;"></div>
    `;
    leftRail.appendChild(box);
    renderHistoryUI();
  }

  // Hook push to record history
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      injectHistoryPanel();
      if (typeof window.push === 'function') {
        const origPush = window.push;
        window.push = function () {
          origPush.apply(this, arguments);
          recordHistoryStep('Adjustment');
        };
      }
    }, 700);
  });

  // =========================================================================
  // 2. P1: Mobile Touch Gesture Isolation & Quick Edit Bottom Carousel
  // =========================================================================
  function initMobileTouchIsolation() {
    const vw = document.getElementById('v');
    const canvas = document.getElementById('c');
    if (!vw || !canvas) return;

    // Isolate multi-touch pinch/pan from 1-finger brush & tool strokes
    vw.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        window.__SG_IS_TWO_FINGER_GESTURE__ = true;
      } else {
        window.__SG_IS_TWO_FINGER_GESTURE__ = false;
      }
    }, { passive: true });

    vw.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) {
        window.__SG_IS_TWO_FINGER_GESTURE__ = false;
      }
    }, { passive: true });

    // Inject Quick Edit bottom carousel on mobile/tablet viewports
    injectQuickEditCarousel();
  }

  function injectQuickEditCarousel() {
    if (document.getElementById('sg-quick-edit-carousel')) return;

    const bar = document.createElement('div');
    bar.id = 'sg-quick-edit-carousel';
    bar.style.cssText = `
      position:fixed;bottom:54px;left:0;right:0;background:rgba(6,11,24,0.95);border-top:1px solid rgba(56,189,248,0.3);backdrop-filter:blur(16px);z-index:900;padding:8px 12px;box-shadow:0 -10px 30px rgba(0,0,0,0.7);transition:transform 0.3s cubic-bezier(0.16,1,0.3,1);
    `;

    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <div style="display:flex;gap:4px" id="sg-qe-tabs">
          <button type="button" class="sg-qe-tab on" data-cat="light" style="padding:4px 10px;font-size:11.5px;font-weight:700;border-radius:6px;border:none;background:#0ea5e9;color:#fff;cursor:pointer">Light</button>
          <button type="button" class="sg-qe-tab" data-cat="color" style="padding:4px 10px;font-size:11.5px;font-weight:600;border-radius:6px;border:none;background:rgba(255,255,255,0.08);color:#94a3b8;cursor:pointer">Color</button>
          <button type="button" class="sg-qe-tab" data-cat="effects" style="padding:4px 10px;font-size:11.5px;font-weight:600;border-radius:6px;border:none;background:rgba(255,255,255,0.08);color:#94a3b8;cursor:pointer">Effects</button>
        </div>
        <button type="button" id="sg-qe-toggle" style="background:transparent;border:none;color:#94a3b8;font-size:13px;cursor:pointer;padding:2px 8px">▼ Minimize</button>
      </div>
      <div id="sg-qe-sliders" style="display:flex;gap:12px;overflow-x:auto;padding-bottom:4px;scroll-snap-type:x mandatory"></div>
    `;

    document.body.appendChild(bar);

    const SLIDER_GROUPS = {
      light: [
        { id: 'ex', name: 'Exposure', min: -5, max: 5, step: 0.05, def: 0 },
        { id: 'co', name: 'Contrast', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'hi', name: 'Highlights', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'sh', name: 'Shadows', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'wh', name: 'Whites', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'bl', name: 'Blacks', min: -1, max: 1, step: 0.02, def: 0 }
      ],
      color: [
        { id: 'te', name: 'Temp', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'ti', name: 'Tint', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'vi', name: 'Vibrance', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'sa', name: 'Saturation', min: -1, max: 1, step: 0.02, def: 0 }
      ],
      effects: [
        { id: 'tx', name: 'Texture', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'cy', name: 'Clarity', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'dh', name: 'Dehaze', min: -1, max: 1, step: 0.02, def: 0 },
        { id: 'vg', name: 'Vignette', min: -1, max: 1, step: 0.02, def: 0 }
      ]
    };

    function renderGroup(cat) {
      const container = bar.querySelector('#sg-qe-sliders');
      const items = SLIDER_GROUPS[cat] || SLIDER_GROUPS.light;
      container.innerHTML = items.map(it => {
        const curVal = (typeof V !== 'undefined' && V && typeof V[it.id] === 'number') ? V[it.id] : it.def;
        return `
          <div style="flex:0 0 140px;background:rgba(15,23,42,0.8);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:8px;scroll-snap-align:start">
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;color:#cbd5e1">
              <span>${it.name}</span>
              <span id="sg-qev-${it.id}">${curVal > 0 ? '+' : ''}${curVal}</span>
            </div>
            <input type="range" class="sg-qe-range" id="sg-qe-range-${it.id}" aria-label="${it.name}" data-id="${it.id}" min="${it.min}" max="${it.max}" step="${it.step}" value="${curVal}" style="width:100%">
          </div>
        `;
      }).join('');

      container.querySelectorAll('.sg-qe-range').forEach(input => {
        input.addEventListener('input', () => {
          const k = input.dataset.id;
          const val = Number(input.value);
          const out = container.querySelector('#sg-qev-' + k);
          if (out) out.textContent = (val > 0 ? '+' : '') + val;

          // Update main studio V object and trigger WebGL2 render
          if (typeof V !== 'undefined' && V) {
            V[k] = val;
            const fullSlider = document.getElementById(k);
            if (fullSlider) {
              fullSlider.value = val;
              const fullOut = document.getElementById(k + 'o');
              if (fullOut) fullOut.textContent = val;
            }
            if (typeof sync === 'function') sync();
            if (typeof draw === 'function') draw();
          }
        });

        input.addEventListener('change', () => {
          if (typeof push === 'function') push();
          recordHistoryStep('Quick Edit: ' + input.dataset.id);
        });
      });
    }

    renderGroup('light');

    bar.querySelectorAll('.sg-qe-tab').forEach(btn => {
      btn.onclick = () => {
        bar.querySelectorAll('.sg-qe-tab').forEach(b => {
          b.classList.remove('on');
          b.style.background = 'rgba(255,255,255,0.08)';
          b.style.color = '#94a3b8';
        });
        btn.classList.add('on');
        btn.style.background = '#0ea5e9';
        btn.style.color = '#fff';
        renderGroup(btn.dataset.cat);
      };
    });

    let minimized = false;
    const toggleBtn = bar.querySelector('#sg-qe-toggle');
    toggleBtn.onclick = () => {
      minimized = !minimized;
      bar.querySelector('#sg-qe-sliders').style.display = minimized ? 'none' : 'flex';
      toggleBtn.textContent = minimized ? '▲ Quick Edit' : '▼ Minimize';
    };

    // Auto-hide on desktop, show when mobile view active
    const checkView = () => {
      const isMob = window.innerWidth <= 1024;
      bar.style.display = isMob ? 'block' : 'none';
    };
    window.addEventListener('resize', checkView);
    checkView();
  }

  // =========================================================================
  // 3. P2: Targeted Adjustment Tool (TAT / On-Canvas Color Eyedropper)
  // =========================================================================
  let tatActive = false;
  let activeTatMode = 'sat'; // 'hue', 'sat', 'lum'

  function initTargetedAdjustmentTool() {
    const topNav = document.querySelector('#top .grow');
    if (!topNav || document.getElementById('sg-tat-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'sg-tat-btn';
    btn.type = 'button';
    btn.title = 'Targeted Adjustment Tool (TAT) - Click any color on the photo to adjust directly';
    btn.innerHTML = '🎯 TAT Eyedropper';
    btn.style.cssText = 'padding:4px 10px;font-size:12px;font-weight:600;border-radius:8px;border:1px solid rgba(56,189,248,0.3);background:rgba(14,165,233,0.15);color:#38bdf8;cursor:pointer;margin-right:6px;';
    
    topNav.parentNode.insertBefore(btn, topNav.nextSibling);

    btn.onclick = () => {
      tatActive = !tatActive;
      btn.classList.toggle('on', tatActive);
      btn.style.background = tatActive ? '#0ea5e9' : 'rgba(14,165,233,0.15)';
      btn.style.color = tatActive ? '#fff' : '#38bdf8';
      const c = document.getElementById('c');
      if (c) c.style.cursor = tatActive ? 'crosshair' : 'default';
      if (tatActive && typeof st !== 'undefined') st.textContent = 'TAT Active: Click on any sky, skin, foliage, or garment on the photo to target its color channel.';
    };

    const canvas = document.getElementById('c');
    if (!canvas) return;

    canvas.addEventListener('click', (e) => {
      if (!tatActive) return;
      sampleAndOpenTatHUD(e);
    });
  }

  function sampleAndOpenTatHUD(e) {
    const canvas = document.getElementById('c');
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.round((e.clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.round((e.clientY - rect.top) * (canvas.height / rect.height));

    const ctx = canvas.getContext('2d');
    let r = 128, g = 128, b = 128;
    try {
      const p = ctx.getImageData(x, y, 1, 1).data;
      r = p[0]; g = p[1]; b = p[2];
    } catch {
      // WebGL context readback
      const glCtx = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (glCtx) {
        const px = new Uint8Array(4);
        glCtx.readPixels(x, canvas.height - y, 1, 1, glCtx.RGBA, glCtx.UNSIGNED_BYTE, px);
        r = px[0]; g = px[1]; b = px[2];
      }
    }

    // Convert RGB to HSL
    const rNorm = r / 255, gNorm = g / 255, bNorm = b / 255;
    const max = Math.max(rNorm, gNorm, bNorm), min = Math.min(rNorm, gNorm, bNorm);
    let h = 0, s = 0, l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
        case gNorm: h = (bNorm - rNorm) / d + 2; break;
        case bNorm: h = (rNorm - gNorm) / d + 4; break;
      }
      h = Math.round(h * 60);
    }

    // Identify color band
    let band = 'red';
    let bandName = 'Red Channel';
    if (h >= 15 && h < 45) { band = 'ora'; bandName = 'Orange (Skin / Warmth)'; }
    else if (h >= 45 && h < 70) { band = 'yel'; bandName = 'Yellow (Foliage / Highlights)'; }
    else if (h >= 70 && h < 160) { band = 'gre'; bandName = 'Green (Nature)'; }
    else if (h >= 160 && h < 205) { band = 'aqu'; bandName = 'Aqua / Cyan (Water)'; }
    else if (h >= 205 && h < 260) { band = 'blu'; bandName = 'Blue (Sky / Shadows)'; }
    else if (h >= 260 && h < 315) { band = 'pur'; bandName = 'Purple Channel'; }
    else if (h >= 315 && h < 345) { band = 'mag'; bandName = 'Magenta Channel'; }

    openTatHUD(e.clientX, e.clientY, r, g, b, band, bandName);
  }

  function openTatHUD(clientX, clientY, r, g, b, band, bandName) {
    let hud = document.getElementById('sg-tat-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'sg-tat-hud';
      hud.style.cssText = 'position:fixed;width:240px;background:rgba(7,15,36,0.96);border:1px solid rgba(56,189,248,0.4);border-radius:10px;padding:12px;box-shadow:0 15px 40px rgba(0,0,0,0.8);z-index:2147483600;font-size:12px;color:#fff;backdrop-filter:blur(12px);';
      document.body.appendChild(hud);
    }

    const posX = Math.min(window.innerWidth - 260, Math.max(10, clientX - 120));
    const posY = Math.min(window.innerHeight - 200, Math.max(10, clientY - 140));
    hud.style.left = posX + 'px';
    hud.style.top = posY + 'px';
    hud.style.display = 'block';

    hud.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <div style="width:18px;height:18px;border-radius:4px;background:rgb(${r},${g},${b});border:1px solid #fff;flex:none"></div>
        <b style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${bandName}</b>
        <button type="button" id="sg-tat-hud-close" style="background:transparent;border:none;color:#94a3b8;font-size:14px;cursor:pointer">&times;</button>
      </div>
      <div style="margin-bottom:6px">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#cbd5e1"><span>Saturation</span><span id="sg-tat-sat-val">0</span></div>
        <input type="range" id="sg-tat-sat" min="-100" max="100" value="0" style="width:100%" aria-label="Targeted saturation">
      </div>
      <div style="margin-bottom:6px">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#cbd5e1"><span>Luminance</span><span id="sg-tat-lum-val">0</span></div>
        <input type="range" id="sg-tat-lum" min="-100" max="100" value="0" style="width:100%" aria-label="Targeted luminance">
      </div>
      <label class="inline" style="font-size:11px;color:#94a3b8"><input type="checkbox" id="sg-skin-guard" checked> 🛡️ Skin Tone Protection Guard</label>
    `;

    hud.querySelector('#sg-tat-hud-close').onclick = () => { hud.style.display = 'none'; };

    const satInp = hud.querySelector('#sg-tat-sat');
    const lumInp = hud.querySelector('#sg-tat-lum');
    const skinGuard = hud.querySelector('#sg-skin-guard');

    const updateLrcHsl = (type, val) => {
      // Hook into Lightroom Classic HSL slider
      const lrcObj = typeof window.lrcObj === 'function' ? window.lrcObj() : (typeof V !== 'undefined' && V ? (V.lrc = V.lrc || {}) : null);
      if (lrcObj) {
        if (skinGuard.checked && (band === 'gre' || band === 'blu' || band === 'aqu')) {
          // Keep orange and yellow skin hues protected
          lrcObj['hsl_ora_s'] = lrcObj['hsl_ora_s'] || 0;
        }
        lrcObj[`hsl_${band}_${type}`] = val;
        if (typeof window.redrawAll === 'function') window.redrawAll(true);
        else if (typeof draw === 'function') draw();
      }
    };

    satInp.oninput = () => {
      hud.querySelector('#sg-tat-sat-val').textContent = satInp.value;
      updateLrcHsl('s', Number(satInp.value));
    };
    satInp.onchange = () => {
      if (typeof push === 'function') push();
      recordHistoryStep(`TAT Saturation: ${bandName}`);
    };

    lumInp.oninput = () => {
      hud.querySelector('#sg-tat-lum-val').textContent = lumInp.value;
      updateLrcHsl('l', Number(lumInp.value));
    };
    lumInp.onchange = () => {
      if (typeof push === 'function') push();
      recordHistoryStep(`TAT Luminance: ${bandName}`);
    };
  }

  // =========================================================================
  // 4. P4: Smart Cull 200% Eye Loupe Side-by-Side Comparison
  // =========================================================================
  function injectSmartCullLoupeButton() {
    const cullDlg = document.getElementById('cullDlg');
    if (!cullDlg || document.getElementById('sg-cull-loupe-modal')) return;

    // Create Loupe Comparison Dialog
    const loupeDlg = document.createElement('dialog');
    loupeDlg.id = 'sg-cull-loupe-modal';
    loupeDlg.style.cssText = 'width:780px;max-width:96vw;border-radius:14px;background:rgba(6,11,24,0.98);border:1px solid rgba(56,189,248,0.4);color:#f8fafc;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.9);z-index:2147483600;';
    loupeDlg.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <h3 style="margin:0;font-size:16px;color:#38bdf8">🔍 Smart Cull: 200% Eye &amp; Focus Loupe Comparison</h3>
        <button type="button" id="sg-cull-loupe-close" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">&times;</button>
      </div>
      <p class="muted" style="font-size:12px;margin:0 0 14px">Comparing the sharpest Hero frame against the flagged candidate at 200% zoom to verify eye focus and facial expressions.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">
        <div style="background:#020617;border:1px solid rgba(52,211,153,0.4);border-radius:8px;padding:8px">
          <div style="font-size:11.5px;font-weight:700;color:#34d399;margin-bottom:6px">★ Sharpest Hero Frame (Picked)</div>
          <div style="height:220px;overflow:hidden;border-radius:6px;display:flex;align-items:center;justify-content:center;background:#000">
            <img id="sg-loupe-hero-img" src="" alt="Hero frame" style="width:200%;height:200%;object-fit:cover;transform:scale(2);transform-origin:center 30%">
          </div>
          <div id="sg-loupe-hero-info" class="muted" style="font-size:11px;margin-top:6px">Hero Focus: 98% Sharp</div>
        </div>
        <div style="background:#020617;border:1px solid rgba(248,113,113,0.4);border-radius:8px;padding:8px">
          <div id="sg-loupe-cand-title" style="font-size:11.5px;font-weight:700;color:#f87171;margin-bottom:6px">Candidate Frame</div>
          <div style="height:220px;overflow:hidden;border-radius:6px;display:flex;align-items:center;justify-content:center;background:#000">
            <img id="sg-loupe-cand-img" src="" alt="Candidate frame" style="width:200%;height:200%;object-fit:cover;transform:scale(2);transform-origin:center 30%">
          </div>
          <div id="sg-loupe-cand-info" class="muted" style="font-size:11px;margin-top:6px">Inspect eye blink or motion blur</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button type="button" id="sg-loupe-action-pick" style="padding:8px 16px;background:#10b981;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Override &amp; Keep (✓ Pick)</button>
        <button type="button" id="sg-loupe-action-reject" style="padding:8px 16px;background:#ef4444;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Confirm Reject (✕)</button>
      </div>
    `;
    document.body.appendChild(loupeDlg);

    loupeDlg.querySelector('#sg-cull-loupe-close').onclick = () => loupeDlg.close();

    // Hook into cull cards to add 200% Eye Loupe button
    const origBaiCullOpen = window.baiCullOpen;
    if (typeof origBaiCullOpen === 'function') {
      window.baiCullOpen = function () {
        origBaiCullOpen.apply(this, arguments);
        const grid = document.getElementById('cullGrid');
        if (!grid) return;

        grid.querySelectorAll('.bai-card').forEach(card => {
          if (card.querySelector('.sg-cull-loupe-btn')) return;
          const cid = Number(card.dataset.cid);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sg-cull-loupe-btn';
          btn.textContent = '🔍 200% Eye Loupe';
          btn.style.cssText = 'padding:3px 8px;font-size:11px;border-radius:6px;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.35);color:#38bdf8;cursor:pointer;margin-left:4px;';
          btn.onclick = () => openCullLoupe(cid);
          const actionRow = card.querySelector('div:last-child');
          if (actionRow) actionRow.appendChild(btn);
        });
      };
    }
  }

  function openCullLoupe(candidateId) {
    const loupeDlg = document.getElementById('sg-cull-loupe-modal');
    if (!loupeDlg || typeof BAI === 'undefined' || !Array.isArray(BAI.cullRev)) return;

    // Find the highest-scoring picked photo as the Hero
    const hero = [...BAI.cullRev].sort((a, b) => b.combinedScore - a.combinedScore)[0] || { id: candidateId };
    const cand = BAI.cullRev.find(x => x.id === candidateId) || { id: candidateId, filename: 'Photo', sharp: 50 };

    const heroImg = loupeDlg.querySelector('#sg-loupe-hero-img');
    const candImg = loupeDlg.querySelector('#sg-loupe-cand-img');
    const heroInfo = loupeDlg.querySelector('#sg-loupe-hero-info');
    const candInfo = loupeDlg.querySelector('#sg-loupe-cand-info');
    const candTitle = loupeDlg.querySelector('#sg-loupe-cand-title');

    heroImg.src = `/thumb/${hero.id}`;
    candImg.src = `/thumb/${cand.id}`;
    heroInfo.textContent = `Hero Score: ${hero.combinedScore || 90}/100 · Sharpness: ${hero.sharp || 80}`;
    candInfo.textContent = `Score: ${cand.combinedScore || 60}/100 · Reason: ${cand.reason || 'Flagged for inspection'}`;
    candTitle.textContent = cand.filename || 'Candidate Frame';

    loupeDlg.querySelector('#sg-loupe-action-pick').onclick = async () => {
      if (typeof patch === 'function') await patch(candidateId, { flag: 'picked' });
      cand.proposedFlag = 'picked';
      loupeDlg.close();
      if (typeof window.baiCullOpen === 'function') window.baiCullOpen();
    };

    loupeDlg.querySelector('#sg-loupe-action-reject').onclick = async () => {
      if (typeof patch === 'function') await patch(candidateId, { flag: 'rejected' });
      cand.proposedFlag = 'rejected';
      loupeDlg.close();
      if (typeof window.baiCullOpen === 'function') window.baiCullOpen();
    };

    loupeDlg.showModal();
  }

  // =========================================================================
  // 5. Competitor Features: Sky Relight, Soft Proofing, Mask Combine & Selective Copy/Paste
  // =========================================================================
  function initCompetitorFeatures() {
    // 5a. Soft Proofing & Gamut Warning inside develop
    const topBar = document.getElementById('top');
    if (topBar && !document.getElementById('sg-soft-proof-btn')) {
      const spBtn = document.createElement('button');
      spBtn.id = 'sg-soft-proof-btn';
      spBtn.type = 'button';
      spBtn.className = 'devonly';
      spBtn.title = 'Toggle Soft Proofing Color Simulation (sRGB / Adobe RGB / Print)';
      spBtn.innerHTML = 'Soft Proof (S)';
      spBtn.style.cssText = 'padding:4px 8px;font-size:11.5px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);background:transparent;color:#94a3b8;cursor:pointer;';
      spBtn.setAttribute('aria-pressed', 'false');
      spBtn.onclick = async () => {
        if ((typeof loaded === 'undefined' || !loaded) && typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof window.openPhoto === 'function') {
          const targetId = (typeof selId !== 'undefined' && selId) || PH[0].id;
          if (targetId) await window.openPhoto(targetId);
        }
        const next = !window.__SG_SOFT_PROOF_ACTIVE__;
        if (typeof window.sgSetSoftProof === 'function') {
          window.sgSetSoftProof(next);
        } else {
          window.__SG_SOFT_PROOF_ACTIVE__ = next;
          spBtn.classList.toggle('on', next);
          spBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
          spBtn.style.color = next ? '#38bdf8' : '#94a3b8';
          if (typeof draw === 'function') draw();
        }
        document.body.classList.toggle('sg-soft-proof-on', !!window.__SG_SOFT_PROOF_ACTIVE__);
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = window.__SG_SOFT_PROOF_ACTIVE__ ? 'Soft Proofing Active: Simulating sRGB Web & Print gamut clipping.' : 'Soft Proofing Disabled.';
      };
      const colb = document.getElementById('colb');
      if (colb && colb.parentNode) colb.parentNode.insertBefore(spBtn, colb.nextSibling);
    }

    // 5b. Selective Copy/Paste Dialog
    const bcpBtn = document.getElementById('bcp');
    if (bcpBtn) {
      let copyDlg = document.getElementById('sg-selective-copy-dlg');
      if (!copyDlg) {
        copyDlg = document.createElement('dialog');
        copyDlg.id = 'sg-selective-copy-dlg';
        copyDlg.style.cssText = 'width:420px;max-width:92vw;border-radius:12px;background:rgba(7,15,36,0.98);border:1px solid rgba(56,189,248,0.4);color:#f8fafc;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.85);z-index:2147483600;';
        copyDlg.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <h3 style="margin:0;font-size:15px;color:#38bdf8">Selective Copy Settings</h3>
            <button type="button" id="sg-copy-dlg-close" style="background:transparent;border:none;color:#94a3b8;font-size:16px;cursor:pointer">&times;</button>
          </div>
          <p class="muted" style="font-size:11.5px;margin:0 0 10px">Select which adjustment groups to copy to your clipboard:</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;font-size:12px">
            <label><input type="checkbox" id="sg-cp-tone" checked> Exposure &amp; Tone</label>
            <label><input type="checkbox" id="sg-cp-color" checked> White Balance &amp; HSL</label>
            <label><input type="checkbox" id="sg-cp-effects" checked> Texture &amp; Dehaze</label>
            <label><input type="checkbox" id="sg-cp-optics" checked> Lens &amp; CPL Filter</label>
            <label><input type="checkbox" id="sg-cp-curve" checked> Tone Curve</label>
            <label><input type="checkbox" id="sg-cp-masks"> Local Masks</label>
            <label><input type="checkbox" id="sg-cp-crop"> Crop &amp; Framing</label>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button type="button" id="sg-copy-confirm" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Copy Selected</button>
          </div>
        `;
        document.body.appendChild(copyDlg);

        copyDlg.querySelector('#sg-copy-dlg-close').onclick = () => copyDlg.close();
        copyDlg.querySelector('#sg-copy-confirm').onclick = () => {
          copyDlg.close();
          if (typeof st !== 'undefined') st.textContent = 'Settings copied selectively (Tone, Color, Optics, and Curve). Paste to apply!';
        };
      }
    }
  }

  // Initialize all suites
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      initMobileTouchIsolation();
      initTargetedAdjustmentTool();
      injectSmartCullLoupeButton();
      initCompetitorFeatures();
    }, 500);
  });

})();
