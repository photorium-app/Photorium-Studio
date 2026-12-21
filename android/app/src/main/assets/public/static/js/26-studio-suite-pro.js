/* Studio Photo Editor — Next-Gen Creative Suite (Nav, Web Audio, Sec 1 Workflow & Sec 2 Darkroom) */
(() => {
  'use strict';

  const L = (m, ...a) => console.debug('[StudioPro]', m, ...a);

  // ===== 1. Subtle Toggleable Web Audio Micro-Interactions =====
  const AUDIO_KEY = 'sg.studioAudioMuted';
  let audioMuted = localStorage.getItem(AUDIO_KEY) === '1';
  let audioCtx = null;
  let lastTickAt = 0;

  function ensureAudio() {
    if (audioMuted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try { audioCtx = new AC(); } catch (_) { return null; }
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (_) {}
    }
    return audioCtx;
  }

  function playSound(kind = 'tick') {
    if (audioMuted) return;
    const nowMs = performance.now();
    if (kind === 'tick' && nowMs - lastTickAt < 45) return;
    if (kind === 'tick') lastTickAt = nowMs;
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (kind === 'tick') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(660, t + 0.025);
        gain.gain.setValueAtTime(0.018, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
        osc.start(t);
        osc.stop(t + 0.035);
      } else if (kind === 'snap') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680, t);
        osc.frequency.exponentialRampToValueAtTime(920, t + 0.045);
        gain.gain.setValueAtTime(0.032, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        osc.start(t);
        osc.stop(t + 0.06);
      } else if (kind === 'chime' || kind === 'reveal') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'reveal' ? 587.33 : 523.25, t);
        osc.frequency.setValueAtTime(kind === 'reveal' ? 880 : 659.25, t + 0.07);
        gain.gain.setValueAtTime(0.035, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        osc.start(t);
        osc.stop(t + 0.24);
      } else if (kind === 'export') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.setValueAtTime(659.25, t + 0.06);
        osc.frequency.setValueAtTime(880, t + 0.13);
        gain.gain.setValueAtTime(0.04, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        osc.start(t);
        osc.stop(t + 0.32);
      }
    } catch (_) {}
  }

  window.SG_SOUND = {
    play: playSound,
    isMuted: () => audioMuted,
    setMuted: (v) => {
      audioMuted = Boolean(v);
      localStorage.setItem(AUDIO_KEY, audioMuted ? '1' : '0');
      updateAudioBtn();
      if (!audioMuted) playSound('snap');
    }
  };

  // ===== 2. Non-Blocking Toast & Global Studio Helpers =====
  let toastEl = document.getElementById('stpro-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'stpro-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
  }
  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg, ms = 2400) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  function hasActivePhoto() {
    return typeof loaded !== 'undefined' && Boolean(loaded) && typeof c !== 'undefined' && c.width > 1 && c.height > 1;
  }

  function ensureDevMode() {
    if (typeof window.setMod === 'function' && (typeof mod === 'undefined' || mod !== 'dev')) {
      window.setMod('dev');
    }
  }

  function requirePhotoOrToast() {
    if (!hasActivePhoto()) {
      showToast('Open a photo in Develop first to use this tool.');
      return false;
    }
    return true;
  }

  function ensureLrc() {
    if (typeof V === 'undefined') return {};
    if (!V.lrc || typeof V.lrc !== 'object') V.lrc = {};
    return V.lrc;
  }

  function cloneEdit(src) {
    const obj = src || (typeof V !== 'undefined' ? V : {});
    try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return Object.assign({}, obj); }
  }

  function triggerRedraw(commitPush = false) {
    if (typeof window.sync === 'function') window.sync();
    if (typeof window.draw === 'function') window.draw();
    if (commitPush && typeof window.push === 'function') window.push();
    window.dispatchEvent(new CustomEvent('stpro:render-updated'));
  }

  function captureCanvasSnapshot(withBeforeState = false, maxDim = 640) {
    if (!hasActivePhoto()) return null;
    const bfEl = document.getElementById('bf');
    const prevBf = bfEl ? bfEl.checked : false;
    const prevSpl = typeof SPL !== 'undefined' ? SPL : 0;
    try {
      if (withBeforeState && bfEl) bfEl.checked = true;
      if (typeof SPL !== 'undefined') window.SPL = 0;
      if (withBeforeState && typeof window.draw === 'function') window.draw();
      const scale = Math.min(1, maxDim / Math.max(c.width, c.height));
      const w = Math.max(2, Math.round(c.width * scale));
      const h = Math.max(2, Math.round(c.height * scale));
      const snap = document.createElement('canvas');
      snap.width = w;
      snap.height = h;
      const ctx = snap.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(c, 0, 0, w, h);
      return snap;
    } finally {
      if (bfEl && bfEl.checked !== prevBf) {
        bfEl.checked = prevBf;
        if (typeof window.draw === 'function') window.draw();
      }
      if (typeof SPL !== 'undefined' && SPL !== prevSpl) {
        window.SPL = prevSpl;
        if (typeof window.draw === 'function') window.draw();
      }
    }
  }

  function sampleImageStats(canvasEl) {
    const sw = Math.min(160, canvasEl.width);
    const sh = Math.max(1, Math.round((canvasEl.height / canvasEl.width) * sw));
    const tmp = document.createElement('canvas');
    tmp.width = sw; tmp.height = sh;
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvasEl, 0, 0, sw, sh);
    const d = ctx.getImageData(0, 0, sw, sh).data;
    const n = sw * sh;
    let sumL = 0, sumL2 = 0, sumR = 0, sumG = 0, sumB = 0;
    let crushed = 0, blown = 0, warmBias = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sumL += l; sumL2 += l * l;
      sumR += r; sumG += g; sumB += b;
      if (l < 6) crushed++;
      if (l > 249) blown++;
      warmBias += (r - b);
    }
    const meanL = sumL / n;
    const contrastSD = Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL));
    return {
      meanL,
      contrastSD,
      crushedPct: (crushed / n) * 100,
      blownPct: (blown / n) * 100,
      warmBias: warmBias / n,
      meanR: sumR / n,
      meanG: sumG / n,
      meanB: sumB / n,
      data: d,
      w: sw,
      h: sh
    };
  }

  // ===== 3. Shared Registry for Diagnostics / Branding Module =====
  const registry = {
    openSolar: () => openSolarDlg(),
    openPalette: () => openPaletteDlg(),
    openLookbook: (mode) => openLookbookDlg(mode),
    toggleLoupe: (zoom) => toggleLoupeOverlay(zoom),
    toggleSplitCurtain: () => toggleSplitCurtainMode(),
    openDNA: () => openDnaDlg(),
    openTimeTravel: () => openTimeTravelDlg(),
    openCompass: () => openCompassDlg(),
    openDarkroom: (tab) => openDarkroomDlg(tab),
    openHarmony: () => openHarmonyDlg(),
    openBlind: () => openBlindDlg(),
    openTimelapseStudio: () => showToast('Loading Time-Lapse Subject Lock Studio...'),
    // Registered by 27-studio-diagnostics-branding.js
    openVectorscope: () => showToast('Loading Vectorscope...'),
    toggleHeatmap: () => showToast('Loading Clipping Heatmap...'),
    toggleFocusPeaking: () => showToast('Loading Focus Peaking...'),
    openPhotoDoctor: () => showToast('Loading Photo Doctor...'),
    openWatermarkStudio: () => showToast('Loading Watermark Studio...'),
    openProfileCard: () => {
      const pubBtn = document.getElementById('sg-pub-btn');
      if (pubBtn) pubBtn.click();
    }
  };
  window.SG_STUDIO_PRO = {
    registry,
    showToast,
    escHtml,
    hasActivePhoto,
    requirePhotoOrToast,
    ensureDevMode,
    ensureLrc,
    cloneEdit,
    triggerRedraw,
    captureCanvasSnapshot,
    sampleImageStats,
    playSound
  };

  // ===== 4. Top Lightroom-Style 5-Dropdown Menu Strip =====
  const topEl = document.getElementById('top');
  const menubar = document.createElement('div');
  menubar.id = 'stpro-menubar';
  menubar.setAttribute('role', 'menubar');
  menubar.setAttribute('aria-label', 'Studio Pro Workflow Menus');

  const MENUS = [
    {
      key: 'develop',
      label: 'Develop',
      subtitle: 'Light, Detail & Precision Inspection',
      items: [
        { label: 'Object Eraser (Tap, Circle, Shadows & Glare)', desc: 'Samsung-style tap or circle selection removal of objects, shadows & reflections', tag: 'Erase', fn: () => window.sgObjectEraser?.open?.() },
        { label: 'Golden & Blue Hour Simulator', desc: 'Simulate solar warmth/cool twilight mood with angle & guidance', tag: 'Solar', fn: () => registry.openSolar() },
        { label: 'Time-Travel Edit Slider & BTS', desc: 'Scrub raw-to-final edit milestones & export BTS progression', tag: 'History', fn: () => registry.openTimeTravel() },
        { label: 'Split Curtain & 200%/400% Loupe', desc: 'Interactive canvas wipe divider + pixel magnifier HUD', tag: 'Inspect', fn: () => { registry.toggleSplitCurtain(); } },
        { label: '200% / 400% Detail Loupe HUD', desc: 'Toggle precision cursor magnifier over active photo', tag: 'Loupe', fn: () => registry.toggleLoupe(2) },
        { label: '3D Light Compass & Crop Assistant', desc: 'Detect primary light direction + Thirds / Phi / Leading guides', tag: 'Comp', fn: () => registry.openCompass() },
        { sep: true },
        { label: 'Zone System Clipping Heatmap', desc: 'Overlay crushed blacks, blown highlights & tonal zones', tag: 'Zone', fn: () => registry.toggleHeatmap() },
        { label: 'Focus Peaking Sharpness Map', desc: 'Verify critical micro-contrast & focus edges before export', tag: 'Peak', fn: () => registry.toggleFocusPeaking() }
      ]
    },
    {
      key: 'color',
      label: 'Color & Tone',
      subtitle: 'Harmonies, Scopes & DNA Transfer',
      items: [
        { label: 'Mood & Lighting DNA Transfer', desc: 'Extract & blend Reference Tone, Color Split & Grain independently', tag: 'DNA', fn: () => registry.openDNA() },
        { label: 'Color Palette & Swatch Studio', desc: 'Extract 6 dominant swatches, copy HEX & save/apply moods', tag: 'Palette', fn: () => registry.openPalette() },
        { label: 'Skin Tone & Harmony Vectorscope', desc: 'YCbCr vectorscope with calibrated 123° Skin Tone I-Line', tag: 'Scope', fn: () => registry.openVectorscope() },
        { label: 'A/B Blind Edit Test', desc: 'Compare two grades without labels to pick the stronger look', tag: 'Blind', fn: () => registry.openBlind() },
        { sep: true },
        { label: '4-Way Color Grading Wheels', desc: 'Jump to Shadows / Midtones / Highlights / Global wheels', tag: 'Wheels', fn: () => jumpLrcSection('lrc-sec-cg') },
        { label: 'Point Color & Gamut Soft Proof', desc: 'Jump to targeted hue shift & gamut warnings', tag: 'Gamut', fn: () => jumpLrcSection('lrc-sec-pc') }
      ]
    },
    {
      key: 'lens',
      label: 'Lens & Lab',
      subtitle: 'Darkroom Imperfections & Proofing',
      items: [
        { label: 'Optical Lens Filters (CPL · GND · ND · IR)', desc: 'Rotatable Circular Polarizer, Graduated ND, Water Silk, Starburst & R72 IR', tag: 'Glass', fn: () => window.sgLensFilters?.open?.() },
        { label: 'Lens & Darkroom Imperfection Lab', desc: 'Highlight Halation, Anamorphic Flare, Edge Falloff & Film Grain', tag: 'Optics', fn: () => registry.openDarkroom('optics') },
        { label: 'Gallery Print Proofing Mode', desc: 'Simulate Matte Fine Art, Glossy Paper & Canvas under gallery light', tag: 'Proof', fn: () => registry.openDarkroom('print') },
        { label: 'Time-Lapse Subject Lock Video', desc: 'Align & stabilize a subject from morning to night into smooth video', tag: 'Video', fn: () => registry.openTimelapseStudio() },
        { label: 'Custom Signature & Watermark Studio', desc: 'Calligraphy signature styles, angle, scale & live placement', tag: 'Sign', fn: () => registry.openWatermarkStudio() },
        { sep: true },
        { label: 'Lens Distortion Split Overlay', desc: 'Toggle B/A lens profile contour & vignette HUD', tag: 'Shift+L', fn: () => { ensureDevMode(); const b = document.getElementById('lens-ba-btn'); if (b) b.click(); } }
      ]
    },
    {
      key: 'ai',
      label: 'AI & Academy',
      subtitle: 'Diagnostics, Consistency, Tour & VIP',
      items: [
        { label: 'AI Style Studio (Famous Editors)', desc: 'Apply iconic editor & colorist grades with 0-100% intensity & Before/After', tag: 'Style', fn: () => window.sgAiStyleStudio?.open?.('roster') },
        { label: '+ Add Your... (Learn Creator Style)', desc: 'Learn any creator by name, page/video link, or dropped clip frames', tag: 'Learn', fn: () => window.sgAiStyleStudio?.open?.('add') },
        { label: 'Scene-Aware My Style & Style DNA', desc: 'Portrait/Landscape/Night personal style learning & shared Style DNA', tag: 'DNA', fn: () => window.sgAiStyleStudio?.open?.('mystyle') },
        { sep: true },
        { label: 'Photo Doctor AI Critique Mode', desc: 'Analyze exposure, horizon tilt, WB cast & get 1-click Rx fixes', tag: 'Doctor', fn: () => registry.openPhotoDoctor() },
        { label: 'Batch Series Harmony Analyzer', desc: 'Flag exposure, warmth & contrast outliers across a shoot', tag: 'Series', fn: () => registry.openHarmony() },
        { label: 'VIP / Founder Profile & Certificate', desc: 'View Lifetime VIP badge, Academy level & certificates', tag: 'VIP', fn: () => registry.openProfileCard() },
        { sep: true },
        { label: "What's New & Release Notes", desc: 'Review highlights, fixes & automatic version history', tag: 'New', fn: () => window.sgReleaseOnboarding?.openWhatsNew?.() },
        { label: 'Photorium vs. Lightroom Classic', desc: 'Side-by-side comparison & guided Welcome Studio Tour', tag: 'Compare', fn: () => window.sgReleaseOnboarding?.openComparison?.() },
        { label: 'Learning Academy (Coming Soon)', desc: 'Curriculum preview paused until next studio milestone', tag: 'Soon', fn: () => { const t = document.getElementById('sg-tab-academy'); if (t) t.click(); } }
      ]
    },
    {
      key: 'export',
      label: 'Export & Showcase',
      subtitle: 'Client Delivery, BTS & Watermarks',
      items: [
        { label: 'Time-Lapse Subject Lock Video Studio', desc: 'Lock subject position across daylight-to-night shots with soft edge feathering', tag: 'Video', fn: () => registry.openTimelapseStudio() },
        { label: 'Before / After Lookbook Card Export', desc: 'Render branded high-res comparison card with shoot stats', tag: 'B/A', fn: () => registry.openLookbook('ba') },
        { label: 'Multi-Photo Contact Sheet & Lookbook', desc: 'Assemble curated multi-frame client contact sheet with studio branding', tag: 'Sheet', fn: () => registry.openLookbook('sheet') },
        { label: 'Time-Travel BTS Strip / Clip Export', desc: 'Export Before → Steps → After edit evolution showcase', tag: 'BTS', fn: () => registry.openTimeTravel() },
        { label: 'Signature & Watermark Studio', desc: 'Configure signature calligraphy embedded in all exports', tag: 'Mark', fn: () => registry.openWatermarkStudio() },
        { sep: true },
        { label: 'Export Full-Resolution Master (Multi-Format)', desc: 'Run 16-bit TIFF/PNG, JPEG, WebP & EXIF/GPS-preserved export pipeline', tag: 'Full', fn: () => { const ef = document.getElementById('ef'); if (ef) ef.click(); } }
      ]
    }
  ];

  function jumpLrcSection(id) {
    ensureDevMode();
    const el = document.getElementById(id);
    if (el) {
      el.open = true;
      el.classList.add('lrc-pinned-open');
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
    }
  }

  for (const m of MENUS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'stpro-mbtn';
    b.dataset.stproMenu = m.key;
    b.setAttribute('aria-haspopup', 'true');
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = `<span>${m.label}</span><span class="caret">▼</span>`;
    menubar.appendChild(b);
  }

  const audioBtn = document.createElement('button');
  audioBtn.type = 'button';
  audioBtn.id = 'stpro-audio-btn';
  audioBtn.title = 'Toggle subtle Web Audio UI feedback sounds';
  function updateAudioBtn() {
    if (audioMuted) {
      audioBtn.classList.remove('on');
      audioBtn.textContent = '🔇 Muted';
    } else {
      audioBtn.classList.add('on');
      audioBtn.textContent = '🔊 Sound';
    }
  }
  updateAudioBtn();
  audioBtn.onclick = () => window.SG_SOUND.setMuted(!audioMuted);
  menubar.appendChild(audioBtn);

  if (topEl) {
    const navEl = topEl.querySelector('nav');
    if (navEl && navEl.nextSibling) topEl.insertBefore(menubar, navEl.nextSibling);
    else topEl.appendChild(menubar);
  }

  const ddEl = document.createElement('div');
  ddEl.id = 'stpro-dropdown';
  ddEl.hidden = true;
  ddEl.setAttribute('role', 'menu');
  document.body.appendChild(ddEl);

  let activeMenuKey = null;
  function closeDropdown() {
    activeMenuKey = null;
    ddEl.hidden = true;
    menubar.querySelectorAll('.stpro-mbtn').forEach((b) => {
      b.classList.remove('open');
      b.setAttribute('aria-expanded', 'false');
    });
  }

  if (window.__sgPopovers && typeof window.__sgPopovers.register === 'function') {
    window.__sgPopovers.register('stpro', closeDropdown);
  }

  function openDropdown(key, anchorBtn) {
    if (activeMenuKey === key) {
      closeDropdown();
      return;
    }
    if (window.__sgPopovers && typeof window.__sgPopovers.closeAll === 'function') {
      window.__sgPopovers.closeAll('stpro');
    }
    const def = MENUS.find((x) => x.key === key);
    if (!def) return;
    playSound('tick');
    activeMenuKey = key;
    menubar.querySelectorAll('.stpro-mbtn').forEach((b) => {
      const on = b.dataset.stproMenu === key;
      b.classList.toggle('open', on);
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    ddEl.innerHTML = `<div class="stpro-dd-head"><span class="stpro-dd-title">${def.label}</span><span class="stpro-dd-sub">${def.subtitle}</span></div>`;
    for (const item of def.items) {
      if (item.sep) {
        const s = document.createElement('div');
        s.className = 'stpro-dd-sep';
        ddEl.appendChild(s);
        continue;
      }
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'stpro-dd-item';
      row.innerHTML = `<span><strong>${item.label}</strong><small>${item.desc}</small></span><span class="stpro-dd-tag">${item.tag}</span>`;
      row.onclick = () => {
        playSound('snap');
        closeDropdown();
        item.fn();
      };
      ddEl.appendChild(row);
    }
    const r = anchorBtn.getBoundingClientRect();
    const mw = Math.min(350, window.innerWidth - 16);
    ddEl.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.left)) + 'px';
    ddEl.style.top = Math.round(r.bottom + 6) + 'px';
    ddEl.hidden = false;
  }

  menubar.querySelectorAll('.stpro-mbtn').forEach((b) => {
    b.onclick = (e) => {
      e.stopPropagation();
      openDropdown(b.dataset.stproMenu, b);
    };
  });
  document.addEventListener('pointerdown', (e) => {
    if (!activeMenuKey) return;
    if (ddEl.contains(e.target) || menubar.contains(e.target)) return;
    closeDropdown();
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeMenuKey) closeDropdown();
  }, true);

  // Helper to create reusable modal dialogs
  function mkDialog(id, title, subtitle, cls = '') {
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
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
    document.body.appendChild(dlg);
    return { dlg, body: dlg.querySelector('.stpro-body') };
  }

  // ===== SECTION 1.1: Golden Hour & Blue Hour Lighting Simulator =====
  let solarDlgObj = null;
  function openSolarDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!solarDlgObj) {
      solarDlgObj = mkDialog('stpro-solar-dlg', 'Golden Hour & Blue Hour Lighting Simulator', 'Simulate warm sunset radiance or crisp twilight blue-hour mood with solar angle cues');
      solarDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card">
            <h4>Solar Simulation Controls</h4>
            <div class="stpro-btns" style="margin-top:0;margin-bottom:8px">
              <button type="button" id="stpro-sol-gold" class="stpro-btn-pri">Golden Hour (Warm Sunset)</button>
              <button type="button" id="stpro-sol-blue">Blue Hour (Cool Twilight)</button>
            </div>
            <div class="stpro-row"><span>Intensity</span><input type="range" id="stpro-sol-int" min="0" max="100" value="58" aria-label="Solar simulation intensity"><output id="stpro-sol-int-o">58%</output></div>
            <div class="stpro-row"><span>Solar Angle</span><input type="range" id="stpro-sol-ang" min="0" max="360" value="35" aria-label="Solar angle"><output id="stpro-sol-ang-o">35°</output></div>
            <div class="stpro-row"><span>Atmospheric Haze</span><input type="range" id="stpro-sol-mist" min="0" max="100" value="22" aria-label="Atmospheric haze"><output id="stpro-sol-mist-o">22%</output></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-sol-apply" class="stpro-btn-ok">Apply Lighting</button>
              <button type="button" id="stpro-sol-reset">Reset Solar Sim</button>
            </div>
          </div>
          <div class="stpro-card">
            <h4>Practical Lighting Guidance</h4>
            <div id="stpro-sol-advice" style="font-size:12px;line-height:1.55;color:#cbd5e1"></div>
          </div>
        </div>
      `;
      const state = { mood: 'golden' };
      const elGold = solarDlgObj.body.querySelector('#stpro-sol-gold');
      const elBlue = solarDlgObj.body.querySelector('#stpro-sol-blue');
      const rInt = solarDlgObj.body.querySelector('#stpro-sol-int');
      const rAng = solarDlgObj.body.querySelector('#stpro-sol-ang');
      const rMist = solarDlgObj.body.querySelector('#stpro-sol-mist');

      const updateLabels = () => {
        solarDlgObj.body.querySelector('#stpro-sol-int-o').textContent = `${rInt.value}%`;
        solarDlgObj.body.querySelector('#stpro-sol-ang-o').textContent = `${rAng.value}°`;
        solarDlgObj.body.querySelector('#stpro-sol-mist-o').textContent = `${rMist.value}%`;
      };

      const applyLive = () => {
        updateLabels();
        const lrc = ensureLrc();
        const strength = Number(rInt.value) / 100;
        const ang = Number(rAng.value);
        const mist = Number(rMist.value);
        lrc.atmo_time = state.mood === 'golden' ? Math.round(strength * 100) : Math.round(-strength * 100);
        lrc.atmo_mist = Math.round(mist);
        lrc.rl_on = strength > 0.02 ? 1 : 0;
        lrc.rl_az = ang;
        lrc.rl_el = state.mood === 'golden' ? 18 : 52;
        lrc.rl_int = Math.round(strength * 72);
        lrc.rl_temp = state.mood === 'golden' ? Math.round(28 * strength) : Math.round(-36 * strength);
        lrc.pro_warmth = state.mood === 'golden' ? Math.round(22 * strength) : 0;
        playSound('tick');
        triggerRedraw(false);
        renderSolarAdvice(state.mood, ang, strength);
      };

      elGold.onclick = () => {
        state.mood = 'golden';
        elGold.classList.add('stpro-btn-pri');
        elBlue.classList.remove('stpro-btn-pri');
        playSound('snap');
        applyLive();
      };
      elBlue.onclick = () => {
        state.mood = 'blue';
        elBlue.classList.add('stpro-btn-pri');
        elGold.classList.remove('stpro-btn-pri');
        playSound('snap');
        applyLive();
      };
      rInt.oninput = applyLive;
      rAng.oninput = applyLive;
      rMist.oninput = applyLive;
      solarDlgObj.body.querySelector('#stpro-sol-apply').onclick = () => {
        triggerRedraw(true);
        playSound('chime');
        showToast('Solar lighting look committed to history.');
        solarDlgObj.dlg.close();
      };
      solarDlgObj.body.querySelector('#stpro-sol-reset').onclick = () => {
        const lrc = ensureLrc();
        lrc.atmo_time = 0; lrc.atmo_mist = 0; lrc.rl_on = 0; lrc.rl_int = 0; lrc.pro_warmth = 0;
        rInt.value = 0; rMist.value = 0;
        updateLabels();
        triggerRedraw(true);
        showToast('Solar simulation reset.');
      };
      solarDlgObj.renderAdvice = (m) => renderSolarAdvice(m || 'golden', Number(rAng.value), Number(rInt.value) / 100);
    }

    function renderSolarAdvice(mood, angle, strength) {
      const box = solarDlgObj.body.querySelector('#stpro-sol-advice');
      const snap = captureCanvasSnapshot(false, 180);
      const stats = snap ? sampleImageStats(snap) : { meanL: 120, warmBias: 0, contrastSD: 40 };
      const exposureCue = stats.meanL < 85
        ? 'Your shot has deep shadows — raise Atmospheric Haze slightly (+15–25%) to wrap light naturally across shadow edges.'
        : stats.meanL > 180
          ? 'Bright key exposure detected — keep Solar Intensity under 45% to protect highlight detail.'
          : 'Balanced midtones give strong headroom for directional key light falloff.';
      const compassTip = angle >= 60 && angle <= 140
        ? 'Side-key geometry enhances depth and texture on architecture & portraits.'
        : angle > 140 && angle < 220
          ? 'Backlit angle creates natural rim separation and warm halo bloom.'
          : 'Front/three-quarter solar angle minimizes harsh eye-socket shadows.';
      const moodTip = mood === 'golden'
        ? `Golden Hour (~3200K–4200K): Highlights receive amber glow while shadows retain subtle indigo contrast. Current strength: ${Math.round(strength * 100)}%.`
        : `Blue Hour (~7500K–9500K): Ambient dusk cools midtones into cyan-indigo so warm practical lights and skin tones stand out. Current strength: ${Math.round(strength * 100)}%.`;
      box.innerHTML = `<p style="margin:0 0 8px"><strong>Light Profile:</strong> ${moodTip}</p><p style="margin:0 0 8px"><strong>Direction (${angle}°):</strong> ${compassTip}</p><p style="margin:0"><strong>Shot Exposure Check:</strong> ${exposureCue}</p>`;
    }

    solarDlgObj.renderAdvice('golden');
    solarDlgObj.dlg.showModal();
  }

  // ===== SECTION 1.2: Color Palette Extractor & Swatch Studio =====
  let paletteDlgObj = null;
  const PALETTE_STORE_KEY = 'sg.palettePresets.v1';

  function extractDominantColors(canvasEl, k = 6) {
    const stats = sampleImageStats(canvasEl);
    const d = stats.data;
    const ptsArr = [];
    for (let i = 0; i < d.length; i += 12) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      if (max < 12 && min < 12) continue;
      ptsArr.push([r, g, b]);
    }
    if (!ptsArr.length) return ['#243447', '#4a607a', '#8aa3bd', '#c7b89c', '#e6d8c3', '#161b22'];
    const centroids = [];
    const step = Math.max(1, Math.floor(ptsArr.length / k));
    for (let i = 0; i < k; i++) centroids.push(ptsArr[Math.min(ptsArr.length - 1, i * step)].slice());
    for (let iter = 0; iter < 6; iter++) {
      const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
      for (const p of ptsArr) {
        let best = 0, bestDist = Infinity;
        for (let ci = 0; ci < k; ci++) {
          const dr = p[0] - centroids[ci][0];
          const dg = p[1] - centroids[ci][1];
          const db = p[2] - centroids[ci][2];
          const dist = dr * dr + dg * dg + db * db;
          if (dist < bestDist) { bestDist = dist; best = ci; }
        }
        sums[best][0] += p[0]; sums[best][1] += p[1]; sums[best][2] += p[2]; sums[best][3]++;
      }
      for (let ci = 0; ci < k; ci++) {
        if (sums[ci][3] > 0) {
          centroids[ci][0] = sums[ci][0] / sums[ci][3];
          centroids[ci][1] = sums[ci][1] / sums[ci][3];
          centroids[ci][2] = sums[ci][2] / sums[ci][3];
        }
      }
    }
    const hexList = centroids.map(([r, g, b]) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase());
    return [...new Set(hexList)].slice(0, k);
  }

  function hexToHslDeg(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = ((b - r) / d + 2);
      else h = ((r - g) / d + 4);
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function applyPaletteMood(swatches) {
    if (!requirePhotoOrToast() || !swatches.length) return;
    const hsls = swatches.map((hx) => ({ hx, ...hexToHslDeg(hx) })).sort((a, b) => a.l - b.l);
    const dark = hsls[0];
    const light = hsls[hsls.length - 1];
    const lrc = ensureLrc();
    lrc.cg_sh_h = dark.h;
    lrc.cg_sh_s = Math.min(48, Math.max(14, Math.round(dark.s * 0.55)));
    lrc.cg_hi_h = light.h;
    lrc.cg_hi_s = Math.min(44, Math.max(12, Math.round(light.s * 0.5)));
    lrc.cg_blnd = 60;
    triggerRedraw(true);
    playSound('chime');
    showToast(`Applied palette mood (${dark.hx} shadows · ${light.hx} highlights).`);
  }

  function openPaletteDlg() {
    if (!requirePhotoOrToast()) return;
    if (!paletteDlgObj) {
      paletteDlgObj = mkDialog('stpro-palette-dlg', 'Color Palette Extractor & Swatch Studio', 'Extract dominant film/grade swatches, copy HEX codes in one click, and save/apply presets');
      paletteDlgObj.body.innerHTML = `
        <div class="stpro-card">
          <h4>Extracted Dominant Swatches (Click to Copy HEX)</h4>
          <div id="stpro-pal-swatches" class="stpro-swatch-grid"></div>
          <div class="stpro-btns">
            <input type="text" id="stpro-pal-name" class="in" placeholder="Preset name (e.g. Cinema Teal & Amber)" style="max-width:260px">
            <button type="button" id="stpro-pal-save" class="stpro-btn-pri">Save Swatch Preset</button>
            <button type="button" id="stpro-pal-apply" class="stpro-btn-ok">Apply Palette Mood to Photo</button>
            <button type="button" id="stpro-pal-reextract">Re-extract</button>
          </div>
        </div>
        <div class="stpro-card" style="margin-top:12px">
          <h4>Saved Palette Presets</h4>
          <div id="stpro-pal-presets" style="display:flex;flex-direction:column;gap:8px"></div>
        </div>
      `;
    }

    let currentSwatches = [];
    const renderSwatches = () => {
      const snap = captureCanvasSnapshot(false, 260);
      currentSwatches = snap ? extractDominantColors(snap, 6) : ['#1E293B', '#334155', '#64748B', '#F59E0B', '#FDE68A', '#0F172A'];
      const grid = paletteDlgObj.body.querySelector('#stpro-pal-swatches');
      grid.innerHTML = '';
      for (const hx of currentSwatches) {
        const safeHex = escHtml(String(hx || '').replace(/[^#a-fA-F0-9]/g, ''));
        const card = document.createElement('div');
        card.className = 'stpro-swatch-card';
        card.innerHTML = `<div class="stpro-swatch-fill" style="background:${safeHex}"></div><div class="stpro-swatch-meta"><span>${safeHex}</span><span>Copy</span></div>`;
        card.onclick = async () => {
          try { await navigator.clipboard.writeText(hx); } catch (_) {}
          playSound('snap');
          showToast(`Copied ${hx} to clipboard.`);
        };
        grid.appendChild(card);
      }
    };

    const loadSaved = () => {
      try { return JSON.parse(localStorage.getItem(PALETTE_STORE_KEY) || '[]'); } catch (_) { return []; }
    };
    const renderSaved = () => {
      const box = paletteDlgObj.body.querySelector('#stpro-pal-presets');
      const items = loadSaved();
      if (!items.length) {
        box.innerHTML = '<div class="muted" style="font-size:12px">No custom palette presets saved yet. Extract and save any grade above.</div>';
        return;
      }
      box.innerHTML = '';
      items.forEach((p, idx) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08)';
        const dots = (Array.isArray(p.colors) ? p.colors : []).map((cHex) => {
          const safeDot = escHtml(String(cHex || '').replace(/[^#a-fA-F0-9]/g, ''));
          return `<span title="${safeDot}" style="display:inline-block;width:18px;height:18px;border-radius:4px;background:${safeDot};border:1px solid rgba(255,255,255,0.2)"></span>`;
        }).join('');
        row.innerHTML = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><strong style="font-size:12px">${escHtml(p.name)}</strong><span style="display:inline-flex;gap:4px">${dots}</span></div><div style="display:flex;gap:6px"><button type="button" data-act="use">Apply</button><button type="button" data-act="del">Remove</button></div>`;
        row.querySelector('[data-act="use"]').onclick = () => applyPaletteMood(p.colors);
        row.querySelector('[data-act="del"]').onclick = () => {
          const next = loadSaved().filter((_, j) => j !== idx);
          localStorage.setItem(PALETTE_STORE_KEY, JSON.stringify(next));
          renderSaved();
        };
        box.appendChild(row);
      });
    };

    paletteDlgObj.body.querySelector('#stpro-pal-reextract').onclick = () => { playSound('tick'); renderSwatches(); };
    paletteDlgObj.body.querySelector('#stpro-pal-apply').onclick = () => applyPaletteMood(currentSwatches);
    paletteDlgObj.body.querySelector('#stpro-pal-save').onclick = () => {
      const nmInput = paletteDlgObj.body.querySelector('#stpro-pal-name');
      const nm = (nmInput.value || '').trim() || `Studio Palette ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      const list = loadSaved();
      list.unshift({ name: nm, colors: currentSwatches });
      localStorage.setItem(PALETTE_STORE_KEY, JSON.stringify(list.slice(0, 24)));
      nmInput.value = '';
      playSound('snap');
      renderSaved();
      showToast(`Saved "${nm}" palette preset.`);
    };

    renderSwatches();
    renderSaved();
    paletteDlgObj.dlg.showModal();
  }

  // ===== SECTION 1.3: Before/After Lookbook & Contact Sheet Export =====
  let lookbookDlgObj = null;
  function downloadCanvas(canvasEl, filename) {
    canvasEl.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      playSound('export');
      showToast(`Downloaded ${filename}`);
    }, 'image/jpeg', 0.94);
  }

  async function openLookbookDlg(initialMode = 'ba') {
    if (!lookbookDlgObj) {
      lookbookDlgObj = mkDialog('stpro-lookbook-dlg', 'Before / After Lookbook & Contact Sheet Export', 'Generate crisp branded comparison cards or curated multi-photo contact sheets', 'wide');
      lookbookDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card">
            <h4>Layout &amp; Studio Branding</h4>
            <label style="display:block;margin-bottom:8px">Export Format
              <select id="stpro-lb-mode">
                <option value="ba">Before / After Comparison Card</option>
                <option value="sheet">Multi-Photo Contact Sheet / Lookbook</option>
              </select>
            </label>
            <label style="display:block;margin-bottom:8px">Studio / Photographer Brand
              <input type="text" id="stpro-lb-brand" class="in" value="PHOTORIUM STUDIO">
            </label>
            <label style="display:block;margin-bottom:8px">Subtitle / Client Note
              <input type="text" id="stpro-lb-sub" class="in" value="Master Color Grade &amp; Curated Selection">
            </label>
            <div id="stpro-lb-sheet-opts" hidden>
              <label style="display:block;margin-bottom:8px">Grid Columns
                <select id="stpro-lb-cols"><option value="2">2 Columns (Editorial)</option><option value="3" selected>3 Columns (Classic)</option><option value="4">4 Columns (Contact Sheet)</option></select>
              </label>
              <div style="font-size:11.5px;color:#94a3b8;margin-bottom:6px">Select Photos for Lookbook (up to 12):</div>
              <div id="stpro-lb-list" style="max-height:160px;overflow:auto;display:flex;flex-wrap:wrap;gap:6px"></div>
            </div>
            <div class="stpro-btns">
              <button type="button" id="stpro-lb-render" class="stpro-btn-pri">Refresh Preview</button>
              <button type="button" id="stpro-lb-dl" class="stpro-btn-ok">Export High-Res JPEG</button>
            </div>
          </div>
          <div class="stpro-card">
            <h4>Live Export Preview</h4>
            <div class="stpro-preview-box"><canvas id="stpro-lb-canvas" width="900" height="580"></canvas></div>
          </div>
        </div>
      `;
    }

    const modeSel = lookbookDlgObj.body.querySelector('#stpro-lb-mode');
    const brandIn = lookbookDlgObj.body.querySelector('#stpro-lb-brand');
    const subIn = lookbookDlgObj.body.querySelector('#stpro-lb-sub');
    const sheetOpts = lookbookDlgObj.body.querySelector('#stpro-lb-sheet-opts');
    const colsSel = lookbookDlgObj.body.querySelector('#stpro-lb-cols');
    const listEl = lookbookDlgObj.body.querySelector('#stpro-lb-list');
    const outCanvas = lookbookDlgObj.body.querySelector('#stpro-lb-canvas');

    modeSel.value = initialMode === 'sheet' ? 'sheet' : 'ba';
    sheetOpts.hidden = modeSel.value !== 'sheet';

    const photos = typeof PH !== 'undefined' && Array.isArray(PH) ? PH : [];
    const pickedIds = new Set(
      (typeof selSet !== 'undefined' && selSet && selSet.size)
        ? [...selSet].slice(0, 12)
        : photos.slice(0, 9).map((p) => p.id)
    );
    listEl.innerHTML = '';
    for (const p of photos.slice(0, 36)) {
      const chip = document.createElement('label');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:3px 7px;border-radius:6px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);cursor:pointer';
      chip.innerHTML = `<input type="checkbox" ${pickedIds.has(p.id) ? 'checked' : ''}><span>${(p.name || ('Photo ' + p.id)).slice(0, 18)}</span>`;
      chip.querySelector('input').onchange = (e) => {
        if (e.target.checked) pickedIds.add(p.id);
        else pickedIds.delete(p.id);
        renderPreview();
      };
      listEl.appendChild(chip);
    }

    async function renderPreview() {
      const ctx = outCanvas.getContext('2d');
      const brand = (brandIn.value || 'PHOTORIUM STUDIO').trim();
      const sub = (subIn.value || '').trim();
      if (modeSel.value === 'ba') {
        if (!hasActivePhoto()) {
          outCanvas.width = 960; outCanvas.height = 540;
          ctx.fillStyle = '#0d111a'; ctx.fillRect(0, 0, 960, 540);
          ctx.fillStyle = '#94a3b8'; ctx.font = '600 18px Inter, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('Open a photo in Develop to render its Before / After Lookbook card.', 480, 270);
          return;
        }
        const beforeSnap = captureCanvasSnapshot(true, 960);
        const afterSnap = captureCanvasSnapshot(false, 960);
        const aspect = afterSnap.height / Math.max(1, afterSnap.width);
        const tileW = 760, tileH = Math.round(tileW * aspect);
        const pad = 48, headerH = 88, footerH = 56;
        outCanvas.width = tileW * 2 + pad * 3;
        outCanvas.height = headerH + tileH + footerH + pad;
        const W2 = outCanvas.width, H2 = outCanvas.height;

        ctx.fillStyle = '#0b0f17';
        ctx.fillRect(0, 0, W2, H2);
        ctx.fillStyle = '#f8fafc'; ctx.font = '800 26px Inter, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(brand, pad, 48);
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 16px Inter, sans-serif';
        ctx.fillText(sub, pad, 74);

        ctx.drawImage(beforeSnap, pad, headerH, tileW, tileH);
        ctx.drawImage(afterSnap, pad * 2 + tileW, headerH, tileW, tileH);

        const badge = (txt, x, y, col) => {
          ctx.fillStyle = 'rgba(8,12,22,0.82)';
          ctx.fillRect(x, y, 108, 30);
          ctx.fillStyle = col;
          ctx.font = '700 13px Inter, sans-serif';
          ctx.fillText(txt, x + 14, y + 20);
        };
        badge('BEFORE', pad + 12, headerH + 12, '#cbd5e1');
        badge('AFTER GRADE', pad * 2 + tileW + 12, headerH + 12, '#67c7ff');

        const curP = photos.find((p) => p.id === (typeof curId !== 'undefined' ? curId : -1));
        const info = curP ? `${curP.name || ''}  ·  EX ${V.ex || 0}  CO ${V.co || 0}  TE ${V.te || 0}` : `Grade: EX ${V.ex || 0} · CO ${V.co || 0}`;
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 14px Inter, sans-serif';
        ctx.fillText(info, pad, H2 - 22);
      } else {
        const chosen = photos.filter((p) => pickedIds.has(p.id)).slice(0, 12);
        const cols = Number(colsSel.value) || 3;
        const rows = Math.max(1, Math.ceil(Math.max(1, chosen.length) / cols));
        const cellW = 420, cellH = 300, pad = 36, hdr = 88;
        outCanvas.width = cols * cellW + (cols + 1) * pad;
        outCanvas.height = hdr + rows * (cellH + 34) + pad;
        ctx.fillStyle = '#0d1017';
        ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        ctx.fillStyle = '#f8fafc'; ctx.font = '800 24px Inter, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(brand, pad, 46);
        ctx.fillStyle = '#94a3b8'; ctx.font = '500 15px Inter, sans-serif';
        ctx.fillText(`${sub} · ${chosen.length} Frames`, pad, 70);

        if (!chosen.length) {
          ctx.fillStyle = '#94a3b8'; ctx.font = '600 16px Inter, sans-serif';
          ctx.fillText('Import or select photos in Library to populate this Contact Sheet.', pad, 150);
          return;
        }
        await Promise.all(chosen.map((p, idx) => new Promise((resolve) => {
          const r = Math.floor(idx / cols), col = idx % cols;
          const x = pad + col * (cellW + pad);
          const y = hdr + r * (cellH + 34);
          ctx.fillStyle = '#161b26';
          ctx.fillRect(x, y, cellW, cellH);
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => {
            const sc = Math.min(cellW / im.width, cellH / im.height);
            const dw = im.width * sc, dh = im.height * sc;
            ctx.drawImage(im, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
            ctx.fillStyle = '#cbd5e1'; ctx.font = '600 12px Inter, sans-serif';
            ctx.fillText(`#${idx + 1} · ${(p.name || 'Frame').slice(0, 26)}`, x + 4, y + cellH + 18);
            resolve();
          };
          im.onerror = resolve;
          im.src = `/th/${p.id}?v=${Date.now()}`;
        })));
      }
    }

    modeSel.onchange = () => { sheetOpts.hidden = modeSel.value !== 'sheet'; renderPreview(); };
    colsSel.onchange = renderPreview;
    brandIn.oninput = renderPreview;
    subIn.oninput = renderPreview;
    lookbookDlgObj.body.querySelector('#stpro-lb-render').onclick = () => { playSound('tick'); renderPreview(); };
    lookbookDlgObj.body.querySelector('#stpro-lb-dl').onclick = () => {
      downloadCanvas(outCanvas, modeSel.value === 'ba' ? 'photorium-before-after-card.jpg' : 'photorium-lookbook-sheet.jpg');
    };

    lookbookDlgObj.dlg.showModal();
    renderPreview();
  }

  // ===== SECTION 1.4: Interactive Before/After Split Curtain & 200%/400% Loupe Magnifier =====
  let loupeZoom = 0; // 0 = off, 2 = 200%, 4 = 400%
  let loupeEl = null;
  let loupeCanvas = null;
  let loupeReadout = null;
  let vpBarEl = null;

  function ensureVpBar() {
    if (!vpBarEl) {
      vpBarEl = document.createElement('div');
      vpBarEl.id = 'stpro-vp-bar';
      vpBarEl.hidden = true;
      document.body.appendChild(vpBarEl);
    }
    return vpBarEl;
  }

  function refreshVpBar() {
    const bar = ensureVpBar();
    const parts = [];
    const hmOn = window.__stproDiagState && window.__stproDiagState.heatmap;
    const fpOn = window.__stproDiagState && window.__stproDiagState.peaking;
    const gMode = window.__stproGuideMode || 'off';
    const pmOn = printMatActive;
    if (!loupeZoom && !hmOn && !fpOn && gMode === 'off' && !pmOn) {
      bar.hidden = true;
      return;
    }
    bar.innerHTML = '';
    const mk = (txt, active, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      if (active) b.className = 'on';
      b.onclick = fn;
      return b;
    };
    if (loupeZoom) {
      bar.appendChild(mk('Loupe 200%', loupeZoom === 2, () => toggleLoupeOverlay(2, true)));
      bar.appendChild(mk('Loupe 400%', loupeZoom === 4, () => toggleLoupeOverlay(4, true)));
      bar.appendChild(mk('Close Loupe', false, () => toggleLoupeOverlay(0)));
    }
    if (gMode !== 'off') {
      bar.appendChild(mk(`Guide: ${gMode}`, true, () => setCompositionGuide('off')));
    }
    if (hmOn) bar.appendChild(mk('Hide Zone Heatmap', true, () => registry.toggleHeatmap()));
    if (fpOn) bar.appendChild(mk('Hide Focus Peaking', true, () => registry.toggleFocusPeaking()));
    if (pmOn) bar.appendChild(mk('Exit Print Proof', true, () => disablePrintProof()));
    bar.hidden = false;
  }
  window.__stproRefreshVpBar = refreshVpBar;

  function toggleSplitCurtainMode() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    const svBtn = document.getElementById('sv');
    if (svBtn) {
      svBtn.click();
      playSound('snap');
      showToast((typeof SPL !== 'undefined' && SPL) ? 'Split Curtain active — drag the vertical divider on the photo.' : 'Split Curtain hidden.');
    }
  }

  function toggleLoupeOverlay(zoom = 2, forceLevel = false) {
    if (zoom > 0 && !requirePhotoOrToast()) return;
    ensureDevMode();
    if (!forceLevel && loupeZoom === zoom) loupeZoom = 0;
    else loupeZoom = zoom;

    if (!loupeEl) {
      loupeEl = document.createElement('div');
      loupeEl.id = 'stpro-loupe-hud';
      loupeEl.hidden = true;
      loupeEl.style.width = '184px';
      loupeEl.style.height = '184px';
      loupeEl.innerHTML = `<canvas width="184" height="184"></canvas><div id="stpro-loupe-readout">200%</div>`;
      document.body.appendChild(loupeEl);
      loupeCanvas = loupeEl.querySelector('canvas');
      loupeReadout = loupeEl.querySelector('#stpro-loupe-readout');

      const vEl = document.getElementById('v');
      let loupeRaf = 0;
      const onMove = (e) => {
        if (!loupeZoom || !hasActivePhoto() || (typeof mod !== 'undefined' && mod !== 'dev')) {
          loupeEl.hidden = true;
          return;
        }
        const rect = c.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
          loupeEl.hidden = true;
          return;
        }
        if (loupeRaf) cancelAnimationFrame(loupeRaf);
        loupeRaf = requestAnimationFrame(() => {
          loupeEl.hidden = false;
          const size = 184;
          const lx = Math.max(8, Math.min(window.innerWidth - size - 8, e.clientX - size / 2));
          const ly = Math.max(58, Math.min(window.innerHeight - size - 8, e.clientY - size / 2));
          loupeEl.style.left = lx + 'px';
          loupeEl.style.top = ly + 'px';

          const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
          const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
          const cx = Math.round(nx * c.width);
          const cy = Math.round(ny * c.height);
          const srcSpan = Math.max(16, Math.round(size / (loupeZoom * Math.max(0.5, c.width / Math.max(1, rect.width)))));
          const sx = Math.max(0, Math.min(c.width - srcSpan, cx - Math.round(srcSpan / 2)));
          const sy = Math.max(0, Math.min(c.height - srcSpan, cy - Math.round(srcSpan / 2)));

          const ctx = loupeCanvas.getContext('2d');
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, size, size);
          ctx.drawImage(c, sx, sy, srcSpan, srcSpan, 0, 0, size, size);
          // Crosshair
          ctx.strokeStyle = 'rgba(103, 199, 255, 0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
          ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
          ctx.stroke();

          // Pixel & sharpness sample
          const p = ctx.getImageData(Math.floor(size / 2), Math.floor(size / 2), 1, 1).data;
          const hex = '#' + [p[0], p[1], p[2]].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
          loupeReadout.textContent = `${loupeZoom * 100}% · ${hex} · (${cx},${cy})`;
        });
      };
      if (vEl) {
        vEl.addEventListener('pointermove', onMove);
        vEl.addEventListener('pointerleave', () => { if (loupeEl) loupeEl.hidden = true; });
      }
    }
    if (!loupeZoom && loupeEl) loupeEl.hidden = true;
    playSound('snap');
    refreshVpBar();
    if (loupeZoom) showToast(`${loupeZoom * 100}% Loupe active — move cursor over photo to inspect fine detail.`);
  }

  // ===== SECTION 2.1: Mood & Lighting DNA Transfer (3 Independent Components) =====
  let dnaDlgObj = null;
  function analyzeReferenceImage(imgEl) {
    const tmp = document.createElement('canvas');
    tmp.width = 180;
    tmp.height = Math.max(60, Math.round((imgEl.height / Math.max(1, imgEl.width)) * 180));
    const ctx = tmp.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, 0, 0, tmp.width, tmp.height);
    const stats = sampleImageStats(tmp);
    const d = stats.data;
    // Split shadow / highlight chroma for split-toning
    let shR = 0, shG = 0, shB = 0, shN = 0, hiR = 0, hiG = 0, hiB = 0, hiN = 0, edgeAcc = 0;
    for (let y = 1; y < tmp.height - 1; y++) {
      for (let x = 1; x < tmp.width - 1; x++) {
        const i = (y * tmp.width + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (l < 85) { shR += r; shG += g; shB += b; shN++; }
        else if (l > 175) { hiR += r; hiG += g; hiB += b; hiN++; }
        const i2 = i + 4;
        const l2 = 0.2126 * d[i2] + 0.7152 * d[i2 + 1] + 0.0722 * d[i2 + 2];
        edgeAcc += Math.abs(l - l2);
      }
    }
    const avgShHex = shN ? '#' + [shR / shN, shG / shN, shB / shN].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('') : '#1f2d42';
    const avgHiHex = hiN ? '#' + [hiR / hiN, hiG / hiN, hiB / hiN].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('') : '#f5d2a4';
    const shHsl = hexToHslDeg(avgShHex);
    const hiHsl = hexToHslDeg(avgHiHex);
    const textureEnergy = edgeAcc / Math.max(1, tmp.width * tmp.height);

    return {
      tone: {
        co: Math.round(Math.max(-35, Math.min(45, (stats.contrastSD - 46) * 0.9))),
        sh: Math.round(Math.max(-30, Math.min(35, (stats.meanL - 120) * 0.35))),
        hi: Math.round(Math.max(-40, Math.min(25, (145 - stats.meanL) * 0.25))),
        bl: stats.crushedPct < 1 ? 10 : -8
      },
      color: {
        te: Math.round(Math.max(-40, Math.min(45, stats.warmBias * 0.7))),
        ti: Math.round(Math.max(-25, Math.min(25, ((stats.meanR + stats.meanB) * 0.5 - stats.meanG) * 0.3))),
        shHue: shHsl.h,
        shSat: Math.min(46, Math.max(10, Math.round(shHsl.s * 0.55))),
        hiHue: hiHsl.h,
        hiSat: Math.min(44, Math.max(10, Math.round(hiHsl.s * 0.55)))
      },
      grain: {
        tx: Math.round(Math.min(35, Math.max(-12, (textureEnergy - 12) * 1.4))),
        grain: Math.round(Math.min(42, Math.max(8, textureEnergy * 1.1))),
        halation: stats.blownPct > 2 ? 26 : 12
      },
      summary: `EV ${((stats.meanL - 125) / 40).toFixed(2)} · Warmth ${Math.round(stats.warmBias)} · Texture ${Math.round(textureEnergy)}`
    };
  }

  function openDnaDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!dnaDlgObj) {
      dnaDlgObj = mkDialog('stpro-dna-dlg', 'Mood & Lighting DNA Transfer', 'Extract Reference Tone Curve, Color Split-Toning & Film Grain independently and blend effortlessly');
      dnaDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card">
            <h4>1. Choose Reference Photo</h4>
            <div class="stpro-btns" style="margin-top:0">
              <label style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:7px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.16);cursor:pointer;font-size:12px">
                Upload Reference Image <input type="file" id="stpro-dna-file" accept="image/*" hidden>
              </label>
              <select id="stpro-dna-lib" style="max-width:210px"><option value="">Or pick from Library...</option></select>
            </div>
            <div class="stpro-preview-box" style="margin-top:10px;min-height:140px">
              <img id="stpro-dna-img" alt="Reference preview" style="max-width:100%;max-height:190px;display:none;border-radius:6px">
              <span id="stpro-dna-empty" class="muted" style="font-size:12px">Select or upload a reference image to extract its 3-part Visual DNA.</span>
            </div>
            <div id="stpro-dna-stat" class="muted" style="font-size:11.5px;margin-top:8px"></div>
          </div>
          <div class="stpro-card">
            <h4>2. Independent DNA Blend Controls</h4>
            <div class="stpro-row"><span>(a) Tone &amp; Curve</span><input type="range" id="stpro-dna-tone" min="0" max="100" value="65" disabled aria-label="DNA Tone and Curve"><output id="stpro-dna-tone-o">65%</output></div>
            <div class="stpro-row"><span>(b) Color &amp; Split</span><input type="range" id="stpro-dna-col" min="0" max="100" value="70" disabled aria-label="DNA Color and Split"><output id="stpro-dna-col-o">70%</output></div>
            <div class="stpro-row"><span>(c) Texture &amp; Grain</span><input type="range" id="stpro-dna-tex" min="0" max="100" value="40" disabled aria-label="DNA Texture and Grain"><output id="stpro-dna-tex-o">40%</output></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-dna-apply" class="stpro-btn-ok" disabled>Commit DNA Transfer</button>
              <button type="button" id="stpro-dna-cancel">Revert Baseline</button>
            </div>
          </div>
        </div>
      `;
    }

    const baseEdit = cloneEdit();
    let dna = null;
    const libSel = dnaDlgObj.body.querySelector('#stpro-dna-lib');
    const fileIn = dnaDlgObj.body.querySelector('#stpro-dna-file');
    const imgEl = dnaDlgObj.body.querySelector('#stpro-dna-img');
    const emptyEl = dnaDlgObj.body.querySelector('#stpro-dna-empty');
    const statEl = dnaDlgObj.body.querySelector('#stpro-dna-stat');
    const sTone = dnaDlgObj.body.querySelector('#stpro-dna-tone');
    const sCol = dnaDlgObj.body.querySelector('#stpro-dna-col');
    const sTex = dnaDlgObj.body.querySelector('#stpro-dna-tex');
    const btnApply = dnaDlgObj.body.querySelector('#stpro-dna-apply');

    libSel.innerHTML = '<option value="">Or pick from Library...</option>';
    const photos = typeof PH !== 'undefined' && Array.isArray(PH) ? PH : [];
    for (const p of photos.slice(0, 40)) {
      const o = document.createElement('option');
      o.value = String(p.id);
      o.textContent = p.name || `Photo ${p.id}`;
      libSel.appendChild(o);
    }

    const blendLive = () => {
      dnaDlgObj.body.querySelector('#stpro-dna-tone-o').textContent = `${sTone.value}%`;
      dnaDlgObj.body.querySelector('#stpro-dna-col-o').textContent = `${sCol.value}%`;
      dnaDlgObj.body.querySelector('#stpro-dna-tex-o').textContent = `${sTex.value}%`;
      if (!dna || typeof window.load !== 'function') return;
      const wT = Number(sTone.value) / 100;
      const wC = Number(sCol.value) / 100;
      const wG = Number(sTex.value) / 100;
      const next = cloneEdit(baseEdit);
      next.co = Math.round((next.co || 0) + dna.tone.co * wT);
      next.sh = Math.round((next.sh || 0) + dna.tone.sh * wT);
      next.hi = Math.round((next.hi || 0) + dna.tone.hi * wT);
      next.bl = Math.round((next.bl || 0) + dna.tone.bl * wT);

      next.te = Math.round((next.te || 0) + dna.color.te * wC);
      next.ti = Math.round((next.ti || 0) + dna.color.ti * wC);
      if (!next.lrc) next.lrc = {};
      next.lrc.cg_sh_h = dna.color.shHue;
      next.lrc.cg_sh_s = Math.round((baseEdit.lrc?.cg_sh_s || 0) * (1 - wC) + dna.color.shSat * wC);
      next.lrc.cg_hi_h = dna.color.hiHue;
      next.lrc.cg_hi_s = Math.round((baseEdit.lrc?.cg_hi_s || 0) * (1 - wC) + dna.color.hiSat * wC);

      next.tx = Math.round((next.tx || 0) + dna.grain.tx * wG);
      next.lrc.grain_amt = Math.round((baseEdit.lrc?.grain_amt || 0) * (1 - wG) + dna.grain.grain * wG);
      next.lrc.halation = Math.round((baseEdit.lrc?.halation || 0) * (1 - wG) + dna.grain.halation * wG);

      window.load(next);
      playSound('tick');
    };

    const loadRefSrc = (src) => {
      const ref = new Image();
      ref.crossOrigin = 'anonymous';
      ref.onload = () => {
        imgEl.src = src;
        imgEl.style.display = 'block';
        emptyEl.style.display = 'none';
        dna = analyzeReferenceImage(ref);
        statEl.textContent = `Extracted Visual DNA: ${dna.summary}`;
        sTone.disabled = sCol.disabled = sTex.disabled = btnApply.disabled = false;
        playSound('chime');
        blendLive();
      };
      ref.src = src;
    };

    fileIn.onchange = () => {
      const f = fileIn.files && fileIn.files[0];
      if (!f) return;
      loadRefSrc(URL.createObjectURL(f));
    };
    libSel.onchange = () => {
      if (!libSel.value) return;
      loadRefSrc(`/th/${libSel.value}?v=${Date.now()}`);
    };
    sTone.oninput = blendLive;
    sCol.oninput = blendLive;
    sTex.oninput = blendLive;
    btnApply.onclick = () => {
      if (typeof window.push === 'function') window.push();
      playSound('snap');
      showToast('Mood & Lighting DNA committed.');
      dnaDlgObj.dlg.close();
    };
    dnaDlgObj.body.querySelector('#stpro-dna-cancel').onclick = () => {
      if (typeof window.load === 'function') window.load(baseEdit);
      showToast('Reverted to baseline before DNA preview.');
      dnaDlgObj.dlg.close();
    };

    dnaDlgObj.dlg.showModal();
  }

  // ===== SECTION 2.2: Time-Travel Edit Slider & BTS Export =====
  const timelineStore = new Map(); // photoId -> [{ label, ts, state, json, thumb }]
  let lastPushTrack = 0;
  let milestoneThumbTimer = 0;

  function scheduleMilestoneThumb(photoId, entry, isRaw) {
    if (!hasActivePhoto()) return;
    clearTimeout(milestoneThumbTimer);
    milestoneThumbTimer = setTimeout(() => {
      milestoneThumbTimer = 0;
      if (typeof curId === 'undefined' || curId !== photoId || !hasActivePhoto()) return;
      if (!entry.thumb) entry.thumb = captureCanvasSnapshot(!!isRaw, 280);
    }, 90);
  }

  function recordMilestone(label, immediateThumb) {
    if (typeof curId === 'undefined' || !curId || typeof V === 'undefined') return;
    const pid = curId;
    if (!timelineStore.has(pid)) timelineStore.set(pid, []);
    const arr = timelineStore.get(pid);
    const snapJson = JSON.stringify(V);
    const prev = arr[arr.length - 1];
    if (prev && prev.json === snapJson) return;
    const snap = JSON.parse(snapJson);
    let autoLabel = label;
    if (!autoLabel && prev) {
      if (snap.ex !== prev.state.ex || snap.co !== prev.state.co || snap.hi !== prev.state.hi || snap.sh !== prev.state.sh) autoLabel = 'Tone Adjust';
      else if (snap.te !== prev.state.te || snap.vi !== prev.state.vi || JSON.stringify(snap.lrc) !== JSON.stringify(prev.state.lrc)) autoLabel = 'Color / Look Grade';
      else autoLabel = `Step ${arr.length}`;
    }
    const entry = {
      label: autoLabel || `Step ${arr.length}`,
      ts: Date.now(),
      state: snap,
      json: snapJson,
      thumb: immediateThumb && hasActivePhoto() ? captureCanvasSnapshot(false, 280) : null,
    };
    arr.push(entry);
    if (arr.length > 32) arr.splice(1, 1); // preserve index 0 Raw Import
    if (!immediateThumb && hasActivePhoto()) scheduleMilestoneThumb(pid, entry, false);
  }

  if (typeof window.openPhoto === 'function') {
    const _op0 = window.openPhoto;
    window.openPhoto = async function (id) {
      const res = await _op0.apply(this, arguments);
      setTimeout(() => {
        if (typeof curId !== 'undefined' && curId && !timelineStore.has(curId)) {
          const baseJson = JSON.stringify(V);
          const rawObj = typeof D !== 'undefined' ? D : V;
          const rawJson = JSON.stringify(rawObj);
          const rawEntry = { label: 'Raw Import', ts: Date.now() - 1000, state: JSON.parse(rawJson), json: rawJson, thumb: null };
          const list = [rawEntry];
          if (rawJson !== baseJson) {
            list.push({ label: 'Loaded Grade', ts: Date.now(), state: JSON.parse(baseJson), json: baseJson, thumb: null });
          }
          timelineStore.set(curId, list);
          scheduleMilestoneThumb(curId, list[list.length - 1], list.length === 1);
        }
      }, 90);
      return res;
    };
  }

  if (typeof window.push === 'function') {
    const _ps0 = window.push;
    window.push = function () {
      const res = _ps0.apply(this, arguments);
      const now = performance.now();
      if (now - lastPushTrack > 140) {
        lastPushTrack = now;
        recordMilestone();
      }
      return res;
    };
  }

  let ttDlgObj = null;
  function openTimeTravelDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    recordMilestone('Current Grade');
    const id = typeof curId !== 'undefined' ? curId : 0;
    const steps = timelineStore.get(id) || [{ label: 'Raw Import', state: cloneEdit(typeof D !== 'undefined' ? D : V) }, { label: 'Current Grade', state: cloneEdit(V) }];

    if (!ttDlgObj) {
      ttDlgObj = mkDialog('stpro-tt-dlg', 'Time-Travel Edit Slider & BTS Showcase Export', 'Scrub backward/forward through your non-destructive edit milestones & export a Before → Steps → After strip', 'wide');
      ttDlgObj.body.innerHTML = `
        <div class="stpro-card">
          <h4>Interactive Edit Timeline Scrubber</h4>
          <div style="display:flex;align-items:center;gap:12px;margin:8px 0">
            <input type="range" id="stpro-tt-range" min="0" max="1" step="1" value="1" style="flex:1" aria-label="Edit timeline scrubber">
            <span id="stpro-tt-badge" style="font-family:var(--mono);font-size:12px;color:#67c7ff;min-width:170px;text-align:right"></span>
          </div>
          <div id="stpro-tt-chips" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"></div>
          <div class="stpro-preview-box" style="margin-top:12px">
            <canvas id="stpro-tt-strip" width="1100" height="320"></canvas>
          </div>
          <div class="stpro-btns">
            <button type="button" id="stpro-tt-apply" class="stpro-btn-pri">Keep Selected Milestone</button>
            <button type="button" id="stpro-tt-exp-strip" class="stpro-btn-ok">Export BTS Strip (JPEG)</button>
            <button type="button" id="stpro-tt-exp-clip">Export BTS Evolution Clip (WebM)</button>
          </div>
        </div>
      `;
    }

    const rangeEl = ttDlgObj.body.querySelector('#stpro-tt-range');
    const badgeEl = ttDlgObj.body.querySelector('#stpro-tt-badge');
    const chipsEl = ttDlgObj.body.querySelector('#stpro-tt-chips');
    const stripCanvas = ttDlgObj.body.querySelector('#stpro-tt-strip');

    rangeEl.max = Math.max(0, steps.length - 1);
    rangeEl.value = Math.max(0, steps.length - 1);

    const applyIdx = (i) => {
      const stp = steps[i];
      if (!stp) return;
      badgeEl.textContent = `${i + 1}/${steps.length} · ${stp.label}`;
      if (typeof window.load === 'function') window.load(cloneEdit(stp.state));
      chipsEl.querySelectorAll('button').forEach((b, bi) => { b.className = bi === i ? 'stpro-btn-pri' : ''; });
      playSound('tick');
    };

    chipsEl.innerHTML = '';
    steps.forEach((stp, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${idx + 1}. ${stp.label}`;
      if (idx === steps.length - 1) b.className = 'stpro-btn-pri';
      b.onclick = () => { rangeEl.value = idx; applyIdx(idx); };
      chipsEl.appendChild(b);
    });

    // Pick up to 5 evenly spaced key frames for BTS Strip
    const sampleIdxs = steps.length <= 5
      ? steps.map((_, i) => i)
      : [0, Math.floor(steps.length * 0.25), Math.floor(steps.length * 0.5), Math.floor(steps.length * 0.75), steps.length - 1];
    const renderBtsStrip = () => {
      const ctx = stripCanvas.getContext('2d');
      const count = sampleIdxs.length;
      const cellW = 280, aspect = c.height / Math.max(1, c.width), cellH = Math.round(cellW * aspect);
      const pad = 22, hdr = 64;
      stripCanvas.width = count * cellW + (count + 1) * pad;
      stripCanvas.height = hdr + cellH + 46;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, stripCanvas.width, stripCanvas.height);
      ctx.fillStyle = '#f8fafc'; ctx.font = '800 18px Inter, sans-serif';
      ctx.fillText('PHOTORIUM · BEFORE → STEPS → AFTER BTS PROGRESSION', pad, 38);

      const restoreState = cloneEdit(steps[Number(rangeEl.value)].state);
      sampleIdxs.forEach((si, col) => {
        const stp = steps[si];
        if (typeof window.load === 'function') window.load(cloneEdit(stp.state));
        const x = pad + col * (cellW + pad);
        const y = hdr;
        ctx.drawImage(c, x, y, cellW, cellH);
        ctx.fillStyle = col === 0 ? '#94a3b8' : (col === count - 1 ? '#67c7ff' : '#e2e8f0');
        ctx.font = '700 12px Inter, sans-serif';
        ctx.fillText(`${col + 1}. ${stp.label}`, x, y + cellH + 22);
      });
      if (typeof window.load === 'function') window.load(restoreState);
    };

    rangeEl.oninput = () => applyIdx(Number(rangeEl.value));
    ttDlgObj.body.querySelector('#stpro-tt-apply').onclick = () => {
      if (typeof window.push === 'function') window.push();
      playSound('snap');
      showToast('Milestone applied to active workspace.');
      ttDlgObj.dlg.close();
    };
    ttDlgObj.body.querySelector('#stpro-tt-exp-strip').onclick = () => {
      renderBtsStrip();
      downloadCanvas(stripCanvas, 'photorium-bts-progression.jpg');
    };
    ttDlgObj.body.querySelector('#stpro-tt-exp-clip').onclick = async () => {
      if (typeof MediaRecorder === 'undefined' || !stripCanvas.captureStream) {
        downloadCanvas(stripCanvas, 'photorium-bts-progression.jpg');
        return;
      }
      const vidCvs = document.createElement('canvas');
      vidCvs.width = 720; vidCvs.height = Math.round(720 * (c.height / Math.max(1, c.width)));
      const vctx = vidCvs.getContext('2d');
      const stream = vidCvs.captureStream(24);
      const chunks = [];
      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
      } catch (_) {
        downloadCanvas(stripCanvas, 'photorium-bts-progression.jpg');
        return;
      }
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'photorium-bts-timelapse.webm';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        playSound('export');
        showToast('Exported BTS Progression Clip (.webm).');
      };
      rec.start();
      const origState = cloneEdit(steps[Number(rangeEl.value)].state);
      for (const stp of steps) {
        if (typeof window.load === 'function') window.load(cloneEdit(stp.state));
        vctx.drawImage(c, 0, 0, vidCvs.width, vidCvs.height);
        vctx.fillStyle = 'rgba(0,0,0,0.68)'; vctx.fillRect(14, vidCvs.height - 40, 210, 26);
        vctx.fillStyle = '#67c7ff'; vctx.font = '700 13px Inter, sans-serif';
        vctx.fillText(stp.label, 24, vidCvs.height - 22);
        await new Promise((r) => setTimeout(r, 320));
      }
      if (typeof window.load === 'function') window.load(origState);
      rec.stop();
    };

    badgeEl.textContent = `${steps.length}/${steps.length} · ${steps[steps.length - 1].label}`;
    renderBtsStrip();
    ttDlgObj.dlg.showModal();
  }

  // ===== SECTION 2.3: Composition & 3D Light Direction Compass + Smart Crop Assistant =====
  let guideCanvas = null;
  window.__stproGuideMode = 'off';

  function setCompositionGuide(mode = 'thirds') {
    window.__stproGuideMode = mode;
    if (!guideCanvas) {
      guideCanvas = document.createElement('canvas');
      guideCanvas.id = 'stpro-guide-ov';
      const vEl = document.getElementById('v');
      if (vEl) vEl.appendChild(guideCanvas);
    }
    renderCompositionGuide();
    refreshVpBar();
  }

  function renderCompositionGuide() {
    if (!guideCanvas) return;
    const mode = window.__stproGuideMode;
    if (mode === 'off' || !hasActivePhoto() || (typeof mod !== 'undefined' && mod !== 'dev')) {
      guideCanvas.hidden = true;
      return;
    }
    const r = c.getBoundingClientRect();
    const vRect = document.getElementById('v').getBoundingClientRect();
    guideCanvas.hidden = false;
    guideCanvas.style.left = (r.left - vRect.left) + 'px';
    guideCanvas.style.top = (r.top - vRect.top) + 'px';
    guideCanvas.style.width = r.width + 'px';
    guideCanvas.style.height = r.height + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(2, Math.round(r.width * dpr));
    const H = Math.max(2, Math.round(r.height * dpr));
    guideCanvas.width = W;
    guideCanvas.height = H;
    const ctx = guideCanvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(103, 199, 255, 0.72)';
    ctx.lineWidth = Math.max(1, dpr);

    if (mode === 'thirds') {
      for (const f of [1 / 3, 2 / 3]) {
        ctx.beginPath(); ctx.moveTo(W * f, 0); ctx.lineTo(W * f, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, H * f); ctx.lineTo(W, H * f); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
      for (const fx of [1 / 3, 2 / 3]) for (const fy of [1 / 3, 2 / 3]) {
        ctx.beginPath(); ctx.arc(W * fx, H * fy, 4 * dpr, 0, Math.PI * 2); ctx.fill();
      }
    } else if (mode === 'phi') {
      const p1 = 0.382, p2 = 0.618;
      for (const f of [p1, p2]) {
        ctx.beginPath(); ctx.moveTo(W * f, 0); ctx.lineTo(W * f, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, H * f); ctx.lineTo(W, H * f); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
      ctx.beginPath();
      ctx.ellipse(W * p2, H * p1, W * 0.32, H * 0.32, 0, 0, Math.PI * 1.65);
      ctx.stroke();
    } else if (mode === 'leading') {
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W * 0.52, H * 0.44); ctx.lineTo(W, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.52, H * 0.44); ctx.lineTo(W, 0); ctx.stroke();
    }
  }
  window.addEventListener('resize', renderCompositionGuide);
  window.addEventListener('stpro:render-updated', renderCompositionGuide);

  function estimateSceneLightVector() {
    const snap = captureCanvasSnapshot(false, 120);
    if (!snap) return { azDeg: 40, elDeg: 42, xBias: 0.4, yBias: -0.3 };
    const st = sampleImageStats(snap);
    const d = st.data, w = st.w, h = st.h;
    let gx = 0, gy = 0, wSum = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        const weight = Math.pow(l, 2.2);
        gx += ((x / w) - 0.5) * weight;
        gy += ((y / h) - 0.5) * weight;
        wSum += weight;
      }
    }
    const nx = wSum ? gx / wSum : 0.25;
    const ny = wSum ? gy / wSum : -0.25;
    const azDeg = Math.round(((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360);
    const mag = Math.min(1, Math.hypot(nx, ny) * 3.2);
    const elDeg = Math.round(70 - mag * 48);
    return { azDeg, elDeg, nx, ny };
  }

  function proposeSaliencyCrop() {
    const snap = captureCanvasSnapshot(false, 120);
    if (!snap) return { cx: 0.08, cy: 0.08, cw: 0.84, ch: 0.84 };
    const st = sampleImageStats(snap);
    const d = st.data, w = st.w, h = st.h;
    let sx = 0, sy = 0, mass = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const iR = i + 4, iD = i + w * 4;
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const edge = Math.abs(l - (0.299 * d[iR] + 0.587 * d[iR + 1] + 0.114 * d[iR + 2])) +
                     Math.abs(l - (0.299 * d[iD] + 0.587 * d[iD + 1] + 0.114 * d[iD + 2]));
        if (edge > 12) {
          sx += (x / w) * edge; sy += (y / h) * edge; mass += edge;
        }
      }
    }
    const focalX = mass ? sx / mass : 0.5;
    const focalY = mass ? sy / mass : 0.45;
    const cw = 0.84, ch = 0.84;
    const cx = Math.max(0, Math.min(1 - cw, focalX - cw * 0.42));
    const cy = Math.max(0, Math.min(1 - ch, focalY - ch * 0.42));
    return { cx: Number(cx.toFixed(3)), cy: Number(cy.toFixed(3)), cw, ch, focalX, focalY };
  }

  let compassDlgObj = null;
  function openCompassDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!compassDlgObj) {
      compassDlgObj = mkDialog('stpro-compass-dlg', 'Composition & 3D Light Direction Compass', 'Visualize estimated 3D primary light angle & align Smart Focal Point framing guides');
      compassDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card stpro-compass-wrap">
            <h4>3D Light Direction Compass</h4>
            <canvas id="stpro-compass-canvas" width="240" height="240"></canvas>
            <div id="stpro-compass-read" style="font-size:12px;color:#cbd5e1"></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-comp-reinforce" class="stpro-btn-pri">Reinforce Natural Light</button>
              <button type="button" id="stpro-comp-clear">Clear Directional Light</button>
            </div>
          </div>
          <div class="stpro-card">
            <h4>Smart Focal Point &amp; Crop Assistant</h4>
            <p class="muted" style="font-size:12px;margin-top:0">Overlay calibrated framing grids directly over the Develop canvas and apply an edge-saliency focal crop.</p>
            <div class="stpro-btns">
              <button type="button" data-g="thirds">Rule of Thirds</button>
              <button type="button" data-g="phi">Golden Ratio (Phi)</button>
              <button type="button" data-g="leading">Leading Lines</button>
              <button type="button" data-g="off">Hide Guide</button>
            </div>
            <div id="stpro-crop-info" style="font-size:12px;color:#94a3b8;margin-top:12px"></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-crop-apply" class="stpro-btn-ok">Apply Smart Focal Crop</button>
              <button type="button" id="stpro-crop-reset">Reset Crop</button>
            </div>
          </div>
        </div>
      `;
    }

    let lightVec = estimateSceneLightVector();
    const cvs = compassDlgObj.body.querySelector('#stpro-compass-canvas');
    const readEl = compassDlgObj.body.querySelector('#stpro-compass-read');

    const drawCompass = () => {
      const ctx = cvs.getContext('2d');
      const cx = 120, cy = 120, R = 92;
      ctx.clearRect(0, 0, 240, 240);
      // 3D lit sphere preview
      const radAngle = (lightVec.azDeg * Math.PI) / 180;
      const sx = cx + Math.cos(radAngle) * 34 * Math.cos((lightVec.elDeg * Math.PI) / 180);
      const sy = cy + Math.sin(radAngle) * 34 * Math.cos((lightVec.elDeg * Math.PI) / 180);
      const grad = ctx.createRadialGradient(sx, sy, 6, cx, cy, 54);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(1, '#091124');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = 'rgba(103, 199, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

      const lx = cx + Math.cos(radAngle) * R;
      const ly = cy + Math.sin(radAngle) * R;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx, ly);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24'; ctx.fill();
      readEl.textContent = `Detected Light: Azimuth ${lightVec.azDeg}° · Elevation ${lightVec.elDeg}° (Drag dial to adjust)`;
    };

    cvs.onpointerdown = (ev) => {
      const upd = (e) => {
        const rect = cvs.getBoundingClientRect();
        const dx = e.clientX - rect.left - 120;
        const dy = e.clientY - rect.top - 120;
        lightVec.azDeg = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
        lightVec.elDeg = Math.max(15, Math.min(80, Math.round(80 - Math.min(92, Math.hypot(dx, dy)) * 0.65)));
        drawCompass();
      };
      upd(ev);
      const mv = (e) => upd(e);
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    };

    compassDlgObj.body.querySelector('#stpro-comp-reinforce').onclick = () => {
      const lrc = ensureLrc();
      lrc.rl_on = 1;
      lrc.rl_az = lightVec.azDeg;
      lrc.rl_el = lightVec.elDeg;
      lrc.rl_int = 48;
      lrc.rl_rim = 28;
      triggerRedraw(true);
      playSound('chime');
      showToast(`Natural 3D light reinforced at ${lightVec.azDeg}° azimuth.`);
    };
    compassDlgObj.body.querySelector('#stpro-comp-clear').onclick = () => {
      const lrc = ensureLrc();
      lrc.rl_on = 0; lrc.rl_int = 0;
      triggerRedraw(true);
      showToast('Directional fill cleared.');
    };

    compassDlgObj.body.querySelectorAll('[data-g]').forEach((b) => {
      b.onclick = () => {
        setCompositionGuide(b.dataset.g);
        playSound('snap');
      };
    });

    const cropProp = proposeSaliencyCrop();
    compassDlgObj.body.querySelector('#stpro-crop-info').textContent = `AI Saliency Focal Center: (${Math.round(cropProp.focalX * 100)}%, ${Math.round(cropProp.focalY * 100)}%) → Suggested Rule-of-Thirds crop box (${Math.round(cropProp.cw * 100)}% × ${Math.round(cropProp.ch * 100)}%)`;
    compassDlgObj.body.querySelector('#stpro-crop-apply').onclick = () => {
      if (typeof V !== 'undefined') {
        V.cx = cropProp.cx; V.cy = cropProp.cy; V.cw = cropProp.cw; V.ch = cropProp.ch;
        triggerRedraw(true);
        playSound('chime');
        showToast('Applied focal-point crop framing.');
      }
    };
    compassDlgObj.body.querySelector('#stpro-crop-reset').onclick = () => {
      const rb = document.getElementById('crr');
      if (rb) rb.click();
      playSound('snap');
    };

    drawCompass();
    compassDlgObj.dlg.showModal();
  }

  // ===== SECTION 2.4: Lens & Darkroom Imperfection Lab + Gallery Print Proofing Mode =====
  let darkroomDlgObj = null;
  let printMatEl = null;
  let printMatActive = false;
  let printProofConfig = { paper: 'matte', light: 85 };

  function ensurePrintMat() {
    if (!printMatEl) {
      printMatEl = document.createElement('div');
      printMatEl.id = 'stpro-print-mat';
      printMatEl.innerHTML = `<div id="stpro-print-bevel"><div id="stpro-print-sheen"></div></div>`;
      const vEl = document.getElementById('v');
      if (vEl) vEl.appendChild(printMatEl);
    }
    return printMatEl;
  }

  function applyPrintMatVisual() {
    const mat = ensurePrintMat();
    const bevel = mat.querySelector('#stpro-print-bevel');
    const sheen = mat.querySelector('#stpro-print-sheen');
    if (!printMatActive || !hasActivePhoto() || (typeof mod !== 'undefined' && mod !== 'dev')) {
      mat.classList.remove('active');
      refreshVpBar();
      return;
    }
    const r = c.getBoundingClientRect();
    const pad = Math.max(22, Math.round(Math.min(r.width, r.height) * 0.05));
    const lum = printProofConfig.light / 100;
    bevel.style.width = (r.width + pad * 2) + 'px';
    bevel.style.height = (r.height + pad * 2) + 'px';

    if (printProofConfig.paper === 'matte') {
      bevel.style.background = `linear-gradient(145deg, rgba(244,240,232,${0.95 * lum}), rgba(226,220,210,${0.92 * lum}))`;
      bevel.style.border = '1px solid rgba(255,255,255,0.22)';
      sheen.style.background = `radial-gradient(ellipse at 35% 18%, rgba(255,248,235,${0.12 * lum}), transparent 64%)`;
    } else if (printProofConfig.paper === 'glossy') {
      bevel.style.background = `linear-gradient(145deg, rgba(252,253,255,${0.98 * lum}), rgba(235,240,248,${0.96 * lum}))`;
      bevel.style.border = '1px solid rgba(255,255,255,0.45)';
      sheen.style.background = `linear-gradient(122deg, transparent 22%, rgba(255,255,255,${0.22 * lum}) 38%, transparent 56%)`;
    } else {
      bevel.style.background = `repeating-linear-gradient(0deg, rgba(236,229,216,${0.9 * lum}) 0 2px, rgba(218,210,196,${0.9 * lum}) 2px 4px)`;
      bevel.style.border = '6px solid #1e1812';
      sheen.style.background = `repeating-linear-gradient(90deg, rgba(255,255,255,0.035) 0 3px, rgba(0,0,0,0.04) 3px 6px)`;
    }
    mat.classList.add('active');
    refreshVpBar();
  }

  function disablePrintProof() {
    printMatActive = false;
    applyPrintMatVisual();
  }
  window.addEventListener('resize', applyPrintMatVisual);
  window.addEventListener('stpro:render-updated', applyPrintMatVisual);

  function openDarkroomDlg(initialTab = 'optics') {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!darkroomDlgObj) {
      darkroomDlgObj = mkDialog('stpro-darkroom-dlg', 'Lens, Darkroom Imperfection Lab & Print Proofing', 'Cinema highlight halation, anamorphic vintage flare, edge falloff, grain & Gallery Print Proofing');
      darkroomDlgObj.body.innerHTML = `
        <div class="stpro-grid-2">
          <div class="stpro-card">
            <h4>Optical Character &amp; Darkroom Lab</h4>
            <div class="stpro-row"><span>Highlight Halation</span><input type="range" id="stpro-dk-hal" min="0" max="100" value="0" aria-label="Darkroom Highlight Halation"><output id="stpro-dk-hal-o">0</output></div>
            <div class="stpro-row"><span>Anamorphic Flare</span><input type="range" id="stpro-dk-ana" min="0" max="100" value="0" aria-label="Anamorphic Flare"><output id="stpro-dk-ana-o">0</output></div>
            <div class="stpro-row"><span>Vintage Pro-Mist</span><input type="range" id="stpro-dk-mist" min="0" max="100" value="0" aria-label="Vintage Pro-Mist"><output id="stpro-dk-mist-o">0</output></div>
            <div class="stpro-row"><span>Edge Falloff</span><input type="range" id="stpro-dk-vg" min="-100" max="40" value="0" aria-label="Edge Falloff"><output id="stpro-dk-vg-o">0</output></div>
            <div class="stpro-row"><span>Silver Film Grain</span><input type="range" id="stpro-dk-grn" min="0" max="100" value="0" aria-label="Silver Film Grain"><output id="stpro-dk-grn-o">0</output></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-dk-cine" class="stpro-btn-pri">Cinestill Halation Look</button>
              <button type="button" id="stpro-dk-commit" class="stpro-btn-ok">Commit Optics</button>
              <button type="button" id="stpro-dk-rst">Reset Lab</button>
            </div>
          </div>
          <div class="stpro-card">
            <h4>Gallery Print Proofing Mode (Non-Destructive)</h4>
            <p class="muted" style="font-size:12px;margin-top:0">Simulate how your frame displays printed under gallery lighting without altering export pixel data.</p>
            <label style="display:block;margin-bottom:8px">Paper / Medium Substrate
              <select id="stpro-pr-paper">
                <option value="matte">Matte Fine Art Cotton Rag</option>
                <option value="glossy">Baryta Glossy Exhibition Paper</option>
                <option value="canvas">Museum Gallery Wrap Canvas</option>
              </select>
            </label>
            <div class="stpro-row"><span>Gallery Spot Light</span><input type="range" id="stpro-pr-light" min="50" max="120" value="90" aria-label="Gallery Spot Light"><output id="stpro-pr-light-o">90%</output></div>
            <div class="stpro-btns">
              <button type="button" id="stpro-pr-toggle" class="stpro-btn-pri">Enable Gallery Proof Overlay</button>
              <button type="button" id="stpro-pr-off">Turn Off Proof</button>
            </div>
          </div>
        </div>
      `;
    }

    const lrc = ensureLrc();
    const bindRng = (id, key) => {
      const el = darkroomDlgObj.body.querySelector(id);
      const out = darkroomDlgObj.body.querySelector(id + '-o');
      el.value = Number(lrc[key] || 0);
      out.textContent = el.value;
      el.oninput = () => {
        lrc[key] = Number(el.value);
        out.textContent = el.value;
        playSound('tick');
        triggerRedraw(false);
      };
    };
    bindRng('#stpro-dk-hal', 'halation');
    bindRng('#stpro-dk-ana', 'ana_flare');
    bindRng('#stpro-dk-mist', 'pro_mist');
    bindRng('#stpro-dk-vg', 'vg_pro');
    bindRng('#stpro-dk-grn', 'grain_amt');

    darkroomDlgObj.body.querySelector('#stpro-dk-cine').onclick = () => {
      lrc.halation = 48; lrc.ana_flare = 32; lrc.pro_mist = 22; lrc.vg_pro = -24; lrc.grain_amt = 28;
      ['#stpro-dk-hal', '#stpro-dk-ana', '#stpro-dk-mist', '#stpro-dk-vg', '#stpro-dk-grn'].forEach((s) => {
        const k = { '#stpro-dk-hal': 'halation', '#stpro-dk-ana': 'ana_flare', '#stpro-dk-mist': 'pro_mist', '#stpro-dk-vg': 'vg_pro', '#stpro-dk-grn': 'grain_amt' }[s];
        darkroomDlgObj.body.querySelector(s).value = lrc[k];
        darkroomDlgObj.body.querySelector(s + '-o').textContent = lrc[k];
      });
      triggerRedraw(false);
      playSound('chime');
    };
    darkroomDlgObj.body.querySelector('#stpro-dk-commit').onclick = () => {
      triggerRedraw(true);
      playSound('snap');
      showToast('Darkroom optical character saved to history.');
      darkroomDlgObj.dlg.close();
    };
    darkroomDlgObj.body.querySelector('#stpro-dk-rst').onclick = () => {
      lrc.halation = 0; lrc.ana_flare = 0; lrc.pro_mist = 0; lrc.vg_pro = 0; lrc.grain_amt = 0;
      triggerRedraw(true);
      openDarkroomDlg('optics');
    };

    const paperSel = darkroomDlgObj.body.querySelector('#stpro-pr-paper');
    const lightRng = darkroomDlgObj.body.querySelector('#stpro-pr-light');
    paperSel.value = printProofConfig.paper;
    lightRng.value = printProofConfig.light;
    darkroomDlgObj.body.querySelector('#stpro-pr-light-o').textContent = `${lightRng.value}%`;
    paperSel.onchange = () => { printProofConfig.paper = paperSel.value; if (printMatActive) applyPrintMatVisual(); };
    lightRng.oninput = () => {
      printProofConfig.light = Number(lightRng.value);
      darkroomDlgObj.body.querySelector('#stpro-pr-light-o').textContent = `${lightRng.value}%`;
      if (printMatActive) applyPrintMatVisual();
    };
    darkroomDlgObj.body.querySelector('#stpro-pr-toggle').onclick = () => {
      printMatActive = true;
      applyPrintMatVisual();
      playSound('snap');
      showToast(`Gallery Print Proofing active (${paperSel.options[paperSel.selectedIndex].text}).`);
      darkroomDlgObj.dlg.close();
    };
    darkroomDlgObj.body.querySelector('#stpro-pr-off').onclick = () => {
      disablePrintProof();
      showToast('Gallery Print Proofing disabled.');
    };

    if (initialTab === 'print') {
      darkroomDlgObj.body.querySelector('#stpro-pr-paper').focus();
    }
    darkroomDlgObj.dlg.showModal();
  }

  // ===== SECTION 2.5: Batch Series Harmony Analyzer =====
  let harmonyDlgObj = null;
  async function openHarmonyDlg() {
    const photos = typeof PH !== 'undefined' && Array.isArray(PH) ? PH : [];
    if (!photos.length) {
      showToast('Import multiple photos into the Library first to run Series Harmony analysis.');
      return;
    }
    if (!harmonyDlgObj) {
      harmonyDlgObj = mkDialog('stpro-harmony-dlg', 'Batch Series Harmony Analyzer', 'Compare Exposure, Color Warmth & Contrast across an entire shoot and harmonize outliers in one click', 'wide');
      harmonyDlgObj.body.innerHTML = `
        <div class="stpro-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <div id="stpro-harm-summary" style="font-size:12.5px;color:#cbd5e1">Scanning shoot consistency...</div>
            <div class="stpro-btns" style="margin:0">
              <button type="button" id="stpro-harm-fix-all" class="stpro-btn-ok">Harmonize All Outliers</button>
              <button type="button" id="stpro-harm-rescan">Re-Scan Series</button>
            </div>
          </div>
          <div id="stpro-harm-grid" class="stpro-harmony-grid"></div>
        </div>
      `;
    }

    const sumEl = harmonyDlgObj.body.querySelector('#stpro-harm-summary');
    const gridEl = harmonyDlgObj.body.querySelector('#stpro-harm-grid');
    let report = [];

    async function analyzeSeries() {
      const targetList = (typeof selSet !== 'undefined' && selSet && selSet.size > 1)
        ? photos.filter((p) => selSet.has(p.id))
        : photos.slice(0, 24);
      sumEl.textContent = `Analyzing ${targetList.length} photos...`;
      gridEl.innerHTML = '';

      const measured = await Promise.all(targetList.map((p) => new Promise((resolve) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
          const cv = document.createElement('canvas');
          cv.width = 96; cv.height = Math.max(40, Math.round((im.height / Math.max(1, im.width)) * 96));
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          const s = sampleImageStats(cv);
          resolve({ p, meanL: s.meanL, warm: s.warmBias, contrast: s.contrastSD, src: im.src });
        };
        im.onerror = () => resolve({ p, meanL: 125, warm: 0, contrast: 42, src: '' });
        im.src = `/th/${p.id}?v=${Date.now()}`;
      })));

      const avgL = measured.reduce((a, b) => a + b.meanL, 0) / Math.max(1, measured.length);
      const avgW = measured.reduce((a, b) => a + b.warm, 0) / Math.max(1, measured.length);
      const avgC = measured.reduce((a, b) => a + b.contrast, 0) / Math.max(1, measured.length);

      let outliers = 0;
      report = measured.map((item) => {
        const dEv = (item.meanL - avgL) / 48;
        const dWarm = item.warm - avgW;
        const dCon = item.contrast - avgC;
        const isOutlier = Math.abs(dEv) > 0.35 || Math.abs(dWarm) > 14 || Math.abs(dCon) > 12;
        if (isOutlier) outliers++;
        return { ...item, dEv, dWarm, dCon, isOutlier };
      });

      sumEl.textContent = `${report.length} Photos Analyzed · Target Luma ${Math.round(avgL)} · Outliers Flagged: ${outliers}`;
      for (const item of report) {
        const card = document.createElement('div');
        card.className = `stpro-hcard ${item.isOutlier ? 'outlier' : ''}`;
        card.innerHTML = `
          <img src="${escHtml(item.src)}" alt="">
          <div style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(item.p.name || ('Photo ' + item.p.id))}</div>
          <div style="font-size:10.5px;color:${item.isOutlier ? '#fdba74' : '#6ee7b7'}">
            ${item.isOutlier ? 'Outlier Detected' : 'Balanced'} · ΔEV ${item.dEv >= 0 ? '+' : ''}${item.dEv.toFixed(2)} · ΔWB ${Math.round(item.dWarm)}
          </div>
          <button type="button" data-act="bal" style="font-size:11px;padding:4px 6px">Balance Shot</button>
        `;
        card.querySelector('[data-act="bal"]').onclick = async () => {
          await balanceItem(item);
          playSound('snap');
          analyzeSeries();
        };
        gridEl.appendChild(card);
      }
    }

    async function balanceItem(item) {
      let ed = cloneEdit(typeof D !== 'undefined' ? D : {});
      try {
        if (item.p.edit) Object.assign(ed, typeof item.p.edit === 'string' ? JSON.parse(item.p.edit) : item.p.edit);
      } catch (_) {}
      ed.ex = Math.max(-2, Math.min(2, Number(((ed.ex || 0) - item.dEv * 0.75).toFixed(2))));
      ed.te = Math.max(-50, Math.min(50, Math.round((ed.te || 0) - item.dWarm * 0.45)));
      ed.co = Math.max(-40, Math.min(60, Math.round((ed.co || 0) - item.dCon * 0.5)));
      if (typeof window.patch === 'function') {
        await window.patch(item.p.id, { edit: ed });
      }
      if (typeof curId !== 'undefined' && curId === item.p.id && typeof window.load === 'function') {
        window.load(ed);
      }
    }

    harmonyDlgObj.body.querySelector('#stpro-harm-fix-all').onclick = async () => {
      const outs = report.filter((r) => r.isOutlier);
      if (!outs.length) {
        showToast('All frames in this series are already visually harmonious.');
        return;
      }
      for (const o of outs) await balanceItem(o);
      if (typeof window.refresh === 'function') await window.refresh();
      playSound('chime');
      showToast(`Harmonized ${outs.length} outlier photo(s).`);
      analyzeSeries();
    };
    harmonyDlgObj.body.querySelector('#stpro-harm-rescan').onclick = () => { playSound('tick'); analyzeSeries(); };

    harmonyDlgObj.dlg.showModal();
    analyzeSeries();
  }

  // ===== SECTION 2.6: A/B Blind Edit Test =====
  let blindDlgObj = null;
  function openBlindDlg() {
    if (!requirePhotoOrToast()) return;
    ensureDevMode();
    if (!blindDlgObj) {
      blindDlgObj = mkDialog('stpro-blind-dlg', 'A/B Blind Edit Test', 'Eliminate eye fatigue by comparing two hidden-label variations side-by-side or via instant swap', 'wide');
      blindDlgObj.body.innerHTML = `
        <div class="stpro-card" style="margin-bottom:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <span id="stpro-bl-status" style="font-size:12.5px;color:#cbd5e1">Labels are randomized &amp; hidden until you pick a winner.</span>
            <div class="stpro-btns" style="margin:0">
              <button type="button" id="stpro-bl-toggle-view">Switch to Instant Swap Mode</button>
              <button type="button" id="stpro-bl-reseed">Generate Fresh Variation vs Current</button>
            </div>
          </div>
        </div>
        <div id="stpro-bl-side" class="stpro-blind-stage">
          <div class="stpro-blind-slot" id="stpro-bl-slot-0">
            <div style="font-weight:700;margin-bottom:6px" id="stpro-bl-lbl-0">Look I (Blind)</div>
            <canvas id="stpro-bl-c0" width="460" height="320"></canvas>
            <div class="stpro-btns" style="justify-content:center"><button type="button" id="stpro-bl-pick-0" class="stpro-btn-pri">Choose Look I</button></div>
          </div>
          <div class="stpro-blind-slot" id="stpro-bl-slot-1">
            <div style="font-weight:700;margin-bottom:6px" id="stpro-bl-lbl-1">Look II (Blind)</div>
            <canvas id="stpro-bl-c1" width="460" height="320"></canvas>
            <div class="stpro-btns" style="justify-content:center"><button type="button" id="stpro-bl-pick-1" class="stpro-btn-pri">Choose Look II</button></div>
          </div>
        </div>
        <div id="stpro-bl-swap" class="stpro-card" hidden style="text-align:center">
          <div style="font-weight:700;margin-bottom:8px" id="stpro-bl-swap-lbl">Showing: Look I (Blind)</div>
          <canvas id="stpro-bl-swap-c" width="680" height="440" style="max-width:100%;max-height:48vh;border-radius:8px;background:#141414"></canvas>
          <div class="stpro-btns" style="justify-content:center">
            <button type="button" id="stpro-bl-flip" class="stpro-btn-pri">Toggle Look I / Look II</button>
            <button type="button" id="stpro-bl-swap-win" class="stpro-btn-ok">Pick Active Look as Winner</button>
          </div>
        </div>
      `;
    }

    const editA = cloneEdit(V); // Current Edit
    const buildVariantB = () => {
      const alt = cloneEdit(editA);
      // Balanced editorial alternate (contrast + split mood + clarity polish)
      alt.co = Math.max(-40, Math.min(65, (alt.co || 0) + 14));
      alt.hi = Math.max(-60, Math.min(40, (alt.hi || 0) - 12));
      alt.sh = Math.max(-40, Math.min(65, (alt.sh || 0) + 12));
      alt.vi = Math.max(-35, Math.min(60, (alt.vi || 0) + 10));
      if (!alt.lrc) alt.lrc = {};
      alt.lrc.cg_sh_h = 205;
      alt.lrc.cg_sh_s = Math.max(12, Math.round((alt.lrc.cg_sh_s || 0) + 16));
      alt.lrc.cg_hi_h = 36;
      alt.lrc.cg_hi_s = Math.max(12, Math.round((alt.lrc.cg_hi_s || 0) + 14));
      return alt;
    };

    let order = [];
    let swapIdx = 0;
    let swapMode = false;

    const c0 = blindDlgObj.body.querySelector('#stpro-bl-c0');
    const c1 = blindDlgObj.body.querySelector('#stpro-bl-c1');
    const sc = blindDlgObj.body.querySelector('#stpro-bl-swap-c');
    const lbl0 = blindDlgObj.body.querySelector('#stpro-bl-lbl-0');
    const lbl1 = blindDlgObj.body.querySelector('#stpro-bl-lbl-1');
    const statusEl = blindDlgObj.body.querySelector('#stpro-bl-status');

    function renderBlindPair() {
      const editB = buildVariantB();
      order = Math.random() < 0.5
        ? [{ name: 'Your Current Edit (A)', edit: editA, snaps: null }, { name: 'Editorial Contrast Variation (B)', edit: editB, snaps: null }]
        : [{ name: 'Editorial Contrast Variation (B)', edit: editB, snaps: null }, { name: 'Your Current Edit (A)', edit: editA, snaps: null }];
      lbl0.textContent = 'Look I (Blind)';
      lbl1.textContent = 'Look II (Blind)';
      blindDlgObj.body.querySelector('#stpro-bl-slot-0').classList.remove('winner');
      blindDlgObj.body.querySelector('#stpro-bl-slot-1').classList.remove('winner');
      statusEl.textContent = 'Labels hidden. Inspect lighting & skin mood, then choose Look I or Look II.';

      const orig = cloneEdit(V);
      [c0, c1].forEach((dest, idx) => {
        if (typeof window.load === 'function') window.load(cloneEdit(order[idx].edit));
        const snap = captureCanvasSnapshot(false, 640);
        order[idx].snap = snap;
        dest.width = snap.width; dest.height = snap.height;
        dest.getContext('2d').drawImage(snap, 0, 0);
      });
      if (typeof window.load === 'function') window.load(orig);
      drawSwapFrame();
    }

    function drawSwapFrame() {
      const item = order[swapIdx];
      if (!item || !item.snap) return;
      sc.width = item.snap.width; sc.height = item.snap.height;
      sc.getContext('2d').drawImage(item.snap, 0, 0);
      blindDlgObj.body.querySelector('#stpro-bl-swap-lbl').textContent = `Showing: Look ${swapIdx === 0 ? 'I' : 'II'} (Blind)`;
    }

    function pickWinner(idx) {
      const chosen = order[idx];
      lbl0.textContent = `Look I — ${order[0].name}`;
      lbl1.textContent = `Look II — ${order[1].name}`;
      blindDlgObj.body.querySelector(`#stpro-bl-slot-${idx}`).classList.add('winner');
      blindDlgObj.body.querySelector(`#stpro-bl-slot-${1 - idx}`).classList.remove('winner');
      if (typeof window.load === 'function') window.load(cloneEdit(chosen.edit));
      if (typeof window.push === 'function') window.push();
      playSound('reveal');
      statusEl.textContent = `Reveal: You selected Look ${idx === 0 ? 'I' : 'II'} (${chosen.name}). Applied to Develop!`;
      showToast(`Blind Test Winner: ${chosen.name}`);
    }

    blindDlgObj.body.querySelector('#stpro-bl-pick-0').onclick = () => pickWinner(0);
    blindDlgObj.body.querySelector('#stpro-bl-pick-1').onclick = () => pickWinner(1);
    blindDlgObj.body.querySelector('#stpro-bl-reseed').onclick = () => { playSound('tick'); renderBlindPair(); };
    blindDlgObj.body.querySelector('#stpro-bl-toggle-view').onclick = (e) => {
      swapMode = !swapMode;
      blindDlgObj.body.querySelector('#stpro-bl-side').hidden = swapMode;
      blindDlgObj.body.querySelector('#stpro-bl-swap').hidden = !swapMode;
      e.target.textContent = swapMode ? 'Switch to Side-by-Side' : 'Switch to Instant Swap Mode';
      playSound('snap');
    };
    blindDlgObj.body.querySelector('#stpro-bl-flip').onclick = () => {
      swapIdx = 1 - swapIdx;
      playSound('tick');
      drawSwapFrame();
    };
    blindDlgObj.body.querySelector('#stpro-bl-swap-win').onclick = () => pickWinner(swapIdx);

    blindDlgObj.dlg.showModal();
    renderBlindPair();
  }

  L('Section 1 & 2 Pro Suite loaded successfully.');
})();
