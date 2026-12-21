/* Responsive Mobile & Tablet Shell (<= 1024px): Lightroom Mobile Develop Dock, Compact Header & Bottom Bar */
(() => {
  if (window.__SG_RESPONSIVE_INIT__) return;
  window.__SG_RESPONSIVE_INIT__ = true;

  const isCompact = () => window.matchMedia('(max-width: 1024px)').matches;
  const topEl = document.getElementById('top');
  const hbEl = document.getElementById('hb');

  // 1. Compact Header Actions Container + Overflow Trigger (#sg-mob-top-actions & #sg-mobile-more-btn)
  const mobTopActions = document.createElement('div');
  mobTopActions.id = 'sg-mob-top-actions';

  const moreBtn = document.createElement('button');
  moreBtn.id = 'sg-mobile-more-btn';
  moreBtn.type = 'button';
  moreBtn.textContent = 'Tools';
  moreBtn.setAttribute('aria-label', 'Open modules and tools menu');

  if (topEl) {
    if (hbEl && hbEl.parentNode === topEl) {
      topEl.insertBefore(mobTopActions, hbEl);
      topEl.insertBefore(moreBtn, hbEl);
    } else {
      topEl.appendChild(mobTopActions);
      topEl.appendChild(moreBtn);
    }
  }

  // 2. Drawer Backdrop
  const backdrop = document.createElement('div');
  backdrop.id = 'sg-drawer-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.appendChild(backdrop);

  // 3. Inject Sticky Sheet Headers inside existing panels (#p, #left-rail, .lrc-ws-panel)
  function ensureSheetHeader(container, titleText) {
    if (!container || container.querySelector('.sg-sheet-head')) return;
    const hd = document.createElement('div');
    hd.className = 'sg-sheet-head';
    hd.innerHTML = `<b>${titleText}</b><button type="button" class="sg-sheet-close">Done</button>`;
    hd.querySelector('.sg-sheet-close').addEventListener('click', () => setDrawer(''));
    container.prepend(hd);
  }

  function syncSheetHeaders() {
    ensureSheetHeader(
      document.getElementById('p'),
      document.body.dataset.m === 'lib' ? 'Library, Filters & AI Batch' : 'All Adjustments & Masks',
    );
    ensureSheetHeader(document.getElementById('left-rail'), 'Layers & AI Chat');
    ensureSheetHeader(document.querySelector('#lrc-workspace .lrc-ws-panel'), 'Module Controls');
    const pTitle = document.querySelector('#p > .sg-sheet-head b');
    if (pTitle) {
      pTitle.textContent =
        document.body.dataset.m === 'lib' ? 'Library, Filters & AI Batch' : 'All Adjustments & Masks';
    }
  }

  // 4. Fixed Bottom Navigation Bar
  const mobileBar = document.createElement('nav');
  mobileBar.id = 'sg-mobile-bar';
  mobileBar.setAttribute('aria-label', 'Mobile studio navigation');
  document.body.appendChild(mobileBar);

  // 5. Overflow Tools & Modules Drawer
  const moreSheet = document.createElement('div');
  moreSheet.id = 'sg-more-sheet';
  moreSheet.setAttribute('role', 'dialog');
  moreSheet.setAttribute('aria-label', 'Modules and Studio Tools');
  document.body.appendChild(moreSheet);

  // 5b. Mobile Library Multi-Select Batch Action Bar (#sg-mob-batch-bar)
  const batchBar = document.createElement('div');
  batchBar.id = 'sg-mob-batch-bar';
  batchBar.setAttribute('role', 'toolbar');
  batchBar.setAttribute('aria-label', 'Batch actions for selected photos');
  document.body.appendChild(batchBar);

  let mobDelArmedUntil = 0;
  function getSelectedBatchIds() {
    if (typeof selSet !== 'undefined' && selSet && selSet.size) {
      return typeof PH !== 'undefined' && Array.isArray(PH)
        ? PH.filter((p) => selSet.has(p.id)).map((p) => p.id)
        : [...selSet];
    }
    return [];
  }

  function syncMobBatchBar() {
    const mode = document.body.dataset.m || 'lib';
    const show = isCompact() && mode === 'lib' && !!window.SG_MOBILE_SELECT && !document.body.dataset.mDrawer;
    batchBar.classList.toggle('on', show);
    if (!show) {
      mobDelArmedUntil = 0;
      return;
    }
    const ids = getSelectedBatchIds();
    const total = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.length : 0;
    const allSelected = total > 0 && ids.length >= total;
    const delArmed = Date.now() < mobDelArmedUntil;

    batchBar.innerHTML = `
      <span id="sg-mb-cnt">${ids.length} selected</span>
      <button type="button" id="sg-mb-all">${allSelected ? 'None' : 'All'}</button>
      <button type="button" id="sg-mb-pick" ${ids.length ? '' : 'disabled'}>Pick</button>
      <button type="button" id="sg-mb-rej" ${ids.length ? '' : 'disabled'}>Reject</button>
      <button type="button" id="sg-mb-auto" class="sg-mb-pri" ${ids.length ? '' : 'disabled'}>Auto AI</button>
      <button type="button" id="sg-mb-lrc" ${ids.length ? '' : 'disabled'}>LrC Preset</button>
      <button type="button" id="sg-mb-exp" ${ids.length ? '' : 'disabled'}>Export</button>
      <button type="button" id="sg-mb-del" class="sg-mb-danger" ${ids.length ? '' : 'disabled'}>${delArmed ? 'Confirm Delete' : 'Delete'}</button>
    `;

    batchBar.querySelector('#sg-mb-all')?.addEventListener('click', () => {
      if (typeof selSet === 'undefined' || typeof mark !== 'function') return;
      if (allSelected) selSet.clear();
      else if (typeof PH !== 'undefined') selSet = new Set(PH.map((p) => p.id));
      mark();
      syncMobBatchBar();
    });

    batchBar.querySelector('#sg-mb-pick')?.addEventListener('click', async () => {
      if (!ids.length || typeof patch !== 'function') return;
      for (const id of ids) await patch(id, { flag: 'picked' });
    });

    batchBar.querySelector('#sg-mb-rej')?.addEventListener('click', async () => {
      if (!ids.length || typeof patch !== 'function') return;
      for (const id of ids) await patch(id, { flag: 'rejected' });
    });

    batchBar.querySelector('#sg-mb-auto')?.addEventListener('click', () => {
      if (!ids.length) return;
      const modeSel = document.getElementById('baimode');
      const runBtn = document.getElementById('baigo');
      if (modeSel) {
        modeSel.value = 'enhance';
        modeSel.dispatchEvent(new Event('change'));
      }
      runBtn?.click();
    });

    batchBar.querySelector('#sg-mb-lrc')?.addEventListener('click', () => {
      if (!ids.length) return;
      document.getElementById('blrc-quick')?.click();
    });

    batchBar.querySelector('#sg-mb-exp')?.addEventListener('click', () => {
      if (!ids.length) return;
      document.getElementById('bx')?.click();
    });

    batchBar.querySelector('#sg-mb-del')?.addEventListener('click', async () => {
      if (!ids.length) return;
      if (Date.now() >= mobDelArmedUntil) {
        mobDelArmedUntil = Date.now() + 3500;
        syncMobBatchBar();
        setTimeout(() => {
          if (Date.now() >= mobDelArmedUntil) syncMobBatchBar();
        }, 3600);
        return;
      }
      mobDelArmedUntil = 0;
      for (const id of ids) {
        await fetch('/photos/' + id, { method: 'DELETE' });
        if (typeof curId !== 'undefined' && id === curId) {
          curId = null;
          if (typeof loaded !== 'undefined') loaded = false;
        }
        if (typeof selSet !== 'undefined' && selSet.delete) selSet.delete(id);
      }
      if (typeof selId !== 'undefined' && selSet && !selSet.size) selId = null;
      if (typeof refresh === 'function') await refresh();
      syncMobBatchBar();
    });
  }
  batchBar.addEventListener('touchstart', () => {}, { passive: true });

  // 6. Floating Compare Controls (#sg-lr-compare) inside #v
  const compareOv = document.createElement('div');
  compareOv.id = 'sg-lr-compare';
  compareOv.innerHTML = `
    <button type="button" id="sg-lr-bef-btn">Before</button>
    <button type="button" id="sg-lr-spl-btn">Split</button>
  `;
  const vEl = document.getElementById('v');
  if (vEl) vEl.appendChild(compareOv);
  else document.body.appendChild(compareOv);

  // 7. Lightroom Mobile Develop Bottom Tool Dock (#sg-lr-dock)
  const lrDock = document.createElement('div');
  lrDock.id = 'sg-lr-dock';
  lrDock.setAttribute('aria-label', 'Quick Lightroom Mobile Develop tools');
  lrDock.innerHTML = `
    <div id="sg-lr-tray"></div>
    <div id="sg-lr-rail" role="tablist" aria-label="Develop tool categories"></div>
  `;
  document.body.appendChild(lrDock);

  const lrTray = lrDock.querySelector('#sg-lr-tray');
  const lrRail = lrDock.querySelector('#sg-lr-rail');
  lrRail.addEventListener('touchstart', () => {}, { passive: true });
  lrRail.addEventListener('touchmove', () => {}, { passive: true });

  const TOOL_GROUPS = [
    { id: 'presets', label: 'Presets' },
    { id: 'auto', label: 'Auto' },
    {
      id: 'light',
      label: 'Light',
      sliders: [
        ['ex', 'Exposure'],
        ['co', 'Contrast'],
        ['hi', 'Highlights'],
        ['sh', 'Shadows'],
        ['wh', 'Whites'],
        ['bl', 'Blacks'],
      ],
    },
    {
      id: 'color',
      label: 'Color',
      sliders: [
        ['te', 'Temp'],
        ['ti', 'Tint'],
        ['vi', 'Vibrance'],
        ['sa', 'Saturation'],
      ],
    },
    {
      id: 'grade',
      label: 'Grade',
      lrcSliders: [
        ['cg_sh_h', 'Shadow Hue', 0, 360, 1, '°'],
        ['cg_sh_s', 'Shadow Sat', 0, 100, 1, '%'],
        ['cg_hi_h', 'High Hue', 0, 360, 1, '°'],
        ['cg_hi_s', 'High Sat', 0, 100, 1, '%'],
      ],
    },
    {
      id: 'effects',
      label: 'Effects',
      sliders: [
        ['tx', 'Texture'],
        ['cy', 'Clarity'],
        ['dh', 'Dehaze'],
        ['vg', 'Vignette'],
        ['gr', 'Grain'],
      ],
    },
    {
      id: 'optics',
      label: 'Optics',
      lrcSliders: [
        ['halation', 'Halation', 0, 100, 1, ''],
        ['ana_flare', 'Anamorphic', 0, 100, 1, ''],
        ['pro_mist', 'Pro-Mist', 0, 100, 1, ''],
        ['vg_pro', 'Edge Falloff', -100, 40, 1, ''],
        ['grain_amt', 'Silver Grain', 0, 100, 1, ''],
      ],
    },
    {
      id: 'detail',
      label: 'Detail',
      sliders: [
        ['sp', 'Sharpen'],
        ['dl', 'Luma NR'],
        ['dc', 'Color NR'],
      ],
    },
    {
      id: 'crop',
      label: 'Crop',
      sliders: [
        ['an', 'Rotate'],
        ['cl', 'Left'],
        ['cr', 'Right'],
        ['ct', 'Top'],
        ['cb', 'Bottom'],
      ],
    },
    {
      id: 'filters',
      label: 'Filters',
      lrcSliders: [
        ['cpl_amt', 'CPL Pol', 0, 100, 1, '%'],
        ['cpl_ang', 'CPL Angle', 0, 180, 1, '°'],
        ['gnd_stops', 'GND Sky', 0, 4, 0.1, ' EV'],
        ['gnd_pos', 'Horizon', 5, 95, 1, '%'],
        ['nd_stops', 'Solid ND', 0, 10, 0.2, ' EV'],
        ['nd_silk', 'ND Silk', 0, 100, 1, '%'],
        ['star_amt', 'Starburst', 0, 100, 1, '%'],
        ['opt_str', 'Glass Str', 0, 100, 1, '%'],
      ],
    },
    { id: 'smartselect', label: 'Smart Select' },
    { id: 'eraser', label: 'Eraser' },
    { id: 'aichat', label: 'AI Chat' },
    { id: 'masks', label: 'Masks' },
  ];

  let activeLrTool = 'light';
  let trayCollapsed = false;
  const activeSliderByTool = {
    light: 'ex',
    color: 'te',
    grade: 'cg_sh_h',
    effects: 'tx',
    optics: 'halation',
    filters: 'cpl_amt',
    detail: 'sp',
    crop: 'an',
  };
  let lrLastTapTime = 0;

  function isLoadedFlag() {
    return typeof loaded !== 'undefined' && !!loaded;
  }

  function syncLoadedAttr() {
    const next = isLoadedFlag() ? '1' : '0';
    if (document.body.dataset.loaded !== next) {
      document.body.dataset.loaded = next;
    }
  }

  function updateDockHeight() {
    syncLoadedAttr();
    const compact = isCompact();
    const mbH = compact && mobileBar ? (mobileBar.offsetHeight || 48) : 0;
    document.documentElement.style.setProperty('--sg-mb-h', mbH + 'px');

    let dockH = 0;
    if (compact && document.body.dataset.m === 'dev' && document.body.dataset.loaded === '1') {
      const drawer = document.body.dataset.mDrawer || '';
      if (!drawer) {
        dockH = lrDock.offsetHeight || 0;
      } else if (drawer === 'panel') {
        dockH = document.getElementById('p')?.offsetHeight || 0;
      } else if (drawer === 'layers') {
        dockH = document.getElementById('left-rail')?.offsetHeight || 0;
      } else if (drawer === 'strip') {
        dockH = document.getElementById('th')?.offsetHeight || 0;
      } else if (drawer === 'more') {
        dockH = moreSheet?.offsetHeight || 0;
      }
    }
    document.documentElement.style.setProperty('--sg-lr-dock-h', dockH + 'px');
  }

  if (window.ResizeObserver) {
    let _dockRoRaf = 0;
    const dockRo = new ResizeObserver(() => {
      if (_dockRoRaf) return;
      _dockRoRaf = requestAnimationFrame(() => {
        _dockRoRaf = 0;
        updateDockHeight();
        if (isCompact() && document.body.dataset.m === 'dev' && isLoadedFlag() && typeof window.drawLive === 'function') {
          window.drawLive();
        }
      });
    });
    dockRo.observe(lrDock);
    if (mobileBar) dockRo.observe(mobileBar);
    const pEl = document.getElementById('p');
    const lrEl = document.getElementById('left-rail');
    const thEl = document.getElementById('th');
    if (pEl) dockRo.observe(pEl);
    if (lrEl) dockRo.observe(lrEl);
    if (thEl) dockRo.observe(thEl);
    if (moreSheet) dockRo.observe(moreSheet);
  }

  function syncCompareButtons() {
    const befEl = document.getElementById('bf');
    const splEl = document.getElementById('sv');
    document.getElementById('sg-lr-bef-btn')?.classList.toggle('on', Boolean(befEl && befEl.checked));
    document.getElementById('sg-lr-spl-btn')?.classList.toggle('on', Boolean(splEl && splEl.classList.contains('on')));
  }

  document.getElementById('sg-lr-bef-btn')?.addEventListener('click', () => {
    const befEl = document.getElementById('bf');
    if (befEl) {
      befEl.checked = !befEl.checked;
      if (typeof befEl.onchange === 'function') befEl.onchange();
      else befEl.dispatchEvent(new Event('change'));
      syncCompareButtons();
    }
  });

  document.getElementById('sg-lr-spl-btn')?.addEventListener('click', () => {
    const splEl = document.getElementById('sv');
    if (splEl) {
      splEl.click();
      syncCompareButtons();
    }
  });

  function formatSliderValue(k, rawVal) {
    if (typeof fmt === 'function') return fmt(k, rawVal);
    return Number(rawVal).toFixed(k === 'ex' ? 2 : 0);
  }

  function syncActiveRangeFromDesktop() {
    const range = document.getElementById('sg-lr-range');
    const valOut = document.getElementById('sg-lr-sval');
    if (!range) return;
    const key = range.dataset.skey;
    const src = typeof EL !== 'undefined' && key ? EL[key] : null;
    if (!src) return;
    range.min = src.min;
    range.max = src.max;
    range.step = src.step;
    range.value = src.value;
    const pct = ((Number(src.value) - Number(src.min)) / Math.max(1e-6, Number(src.max) - Number(src.min))) * 100;
    range.style.setProperty('--p', pct + '%');
    if (valOut) valOut.textContent = formatSliderValue(key, src.value);

    lrTray.querySelectorAll('.sg-lr-chip[data-skey]').forEach((chip) => {
      const ck = chip.dataset.skey;
      const curVal = typeof V !== 'undefined' ? Number(V[ck] || 0) : 0;
      const defVal = typeof D !== 'undefined' ? Number(D[ck] || 0) : 0;
      chip.classList.toggle('mod', Math.abs(curVal - defVal) > 1e-4);
    });
  }

  function getAiBackendLabel() {
    const b = window.AICFG?.backend || 'keyword';
    if (b === 'gemini') return 'Gemini';
    if (b === 'openai') return 'ChatGPT';
    if (b === 'local') return 'Local LLM';
    return 'Keyword';
  }

  function renderLrTray() {
    const grp = TOOL_GROUPS.find((g) => g.id === activeLrTool) || TOOL_GROUPS[2];

    lrRail.innerHTML = TOOL_GROUPS.map(
      (g) =>
        `<button type="button" role="tab" aria-selected="${!trayCollapsed && g.id === activeLrTool ? 'true' : 'false'}" class="sg-lr-tool ${!trayCollapsed && g.id === activeLrTool ? 'on' : ''}" data-lr-tool="${g.id}">${g.label}</button>`,
    ).join('');

    lrRail.querySelectorAll('.sg-lr-tool').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clicked = btn.dataset.lrTool;
        if (clicked === activeLrTool) {
          trayCollapsed = !trayCollapsed;
        } else {
          activeLrTool = clicked;
          trayCollapsed = false;
        }
        renderLrTray();
      });
    });

    lrTray.classList.toggle('collapsed', trayCollapsed);
    if (trayCollapsed) {
      updateDockHeight();
      if (isCompact() && document.body.dataset.m === 'dev' && isLoadedFlag() && typeof window.drawLive === 'function') {
        setTimeout(() => window.drawLive(), 30);
      }
      return;
    }

    if (grp.lrcSliders) {
      const skey = activeSliderByTool[grp.id] || grp.lrcSliders[0][0];
      const activeDef = grp.lrcSliders.find(([k]) => k === skey) || grp.lrcSliders[0];
      const [k, lbl, minV, maxV, stepV, unit] = activeDef;
      if (typeof V !== 'undefined' && (!V.lrc || typeof V.lrc !== 'object')) V.lrc = {};
      const curVal = typeof V !== 'undefined' && V.lrc ? Number(V.lrc[k] || 0) : 0;

      const chipsHtml = grp.lrcSliders
        .map(([ck, clbl]) => {
          const cv = typeof V !== 'undefined' && V.lrc ? Number(V.lrc[ck] || 0) : 0;
          return `<button type="button" class="sg-lr-chip ${ck === k ? 'on' : ''} ${Math.abs(cv) > 0 ? 'mod' : ''}" data-lrc-skey="${ck}">${clbl}</button>`;
        })
        .join('');

      lrTray.innerHTML = `
        <div class="sg-lr-chips">${chipsHtml}</div>
        <div class="sg-lr-slider-hdr">
          <span id="sg-lr-sname">${lbl}</span>
          <output id="sg-lr-sval">${curVal}${unit}</output>
          <button type="button" id="sg-lr-sreset">Reset</button>
          <button type="button" id="sg-lr-shide" title="Hide control strip">Hide</button>
        </div>
        <input type="range" id="sg-lr-range" min="${minV}" max="${maxV}" step="${stepV}" value="${curVal}" aria-label="${lbl}">
      `;
      const rangeEl = lrTray.querySelector('#sg-lr-range');
      const valOut = lrTray.querySelector('#sg-lr-sval');
      const setPct = () => {
        const pct = ((Number(rangeEl.value) - minV) / Math.max(1e-6, maxV - minV)) * 100;
        rangeEl.style.setProperty('--p', pct + '%');
      };
      setPct();

      lrTray.querySelectorAll('[data-lrc-skey]').forEach((chip) => {
        chip.addEventListener('click', () => {
          activeSliderByTool[grp.id] = chip.dataset.lrcSkey;
          renderLrTray();
        });
      });
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      rangeEl.addEventListener('input', () => {
        if (typeof V !== 'undefined') {
          if (!V.lrc) V.lrc = {};
          V.lrc[k] = Number(rangeEl.value);
          valOut.textContent = `${rangeEl.value}${unit}`;
          setPct();
          if (typeof window.sync === 'function') window.sync();
          if (typeof window.draw === 'function') window.draw();
        }
      });
      rangeEl.addEventListener('change', () => {
        if (typeof window.push === 'function') window.push();
      });
      lrTray.querySelector('#sg-lr-sreset')?.addEventListener('click', () => {
        if (typeof V !== 'undefined' && V.lrc) {
          V.lrc[k] = 0;
          rangeEl.value = 0;
          valOut.textContent = `0${unit}`;
          setPct();
          if (typeof window.sync === 'function') window.sync();
          if (typeof window.draw === 'function') window.draw();
          if (typeof window.push === 'function') window.push();
        }
      });
    } else if (grp.sliders) {
      const skey = activeSliderByTool[grp.id] || grp.sliders[0][0];
      const activePair = grp.sliders.find(([k]) => k === skey) || grp.sliders[0];
      const chipsHtml = grp.sliders
        .map(([k, lbl]) => {
          const curVal = typeof V !== 'undefined' ? Number(V[k] || 0) : 0;
          const defVal = typeof D !== 'undefined' ? Number(D[k] || 0) : 0;
          const isMod = Math.abs(curVal - defVal) > 1e-4;
          return `<button type="button" class="sg-lr-chip ${k === activePair[0] ? 'on' : ''} ${isMod ? 'mod' : ''}" data-skey="${k}">${lbl}</button>`;
        })
        .join('');

      const extraCropHtml =
        grp.id === 'crop'
          ? `<button type="button" class="sg-lr-chip" id="sg-lr-flip-btn">Flip H</button><button type="button" class="sg-lr-chip" id="sg-lr-crr-btn">Reset Crop</button>`
          : '';

      lrTray.innerHTML = `
        <div class="sg-lr-chips">${chipsHtml}${extraCropHtml}</div>
        <div class="sg-lr-slider-hdr">
          <span id="sg-lr-sname">${activePair[1]}</span>
          <output id="sg-lr-sval">0</output>
          <button type="button" id="sg-lr-sreset">Reset</button>
          <button type="button" id="sg-lr-shide" title="Hide control strip">Hide</button>
        </div>
        <input type="range" id="sg-lr-range" data-skey="${activePair[0]}" aria-label="${activePair[1]}">
      `;

      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });

      lrTray.querySelectorAll('.sg-lr-chip[data-skey]').forEach((chip) => {
        chip.addEventListener('click', () => {
          activeSliderByTool[grp.id] = chip.dataset.skey;
          renderLrTray();
        });
      });

      lrTray.querySelector('#sg-lr-flip-btn')?.addEventListener('click', () => {
        const iflEl = document.getElementById('ifl');
        if (iflEl) {
          iflEl.checked = !iflEl.checked;
          if (typeof iflEl.onchange === 'function') iflEl.onchange();
          else iflEl.dispatchEvent(new Event('change'));
        }
      });

      lrTray.querySelector('#sg-lr-crr-btn')?.addEventListener('click', () => {
        document.getElementById('crr')?.click();
        syncActiveRangeFromDesktop();
      });

      const rangeEl = lrTray.querySelector('#sg-lr-range');
      const resetBtn = lrTray.querySelector('#sg-lr-sreset');
      syncActiveRangeFromDesktop();

      rangeEl.addEventListener('input', () => {
        const key = rangeEl.dataset.skey;
        const src = typeof EL !== 'undefined' ? EL[key] : null;
        if (!src) return;
        src.value = rangeEl.value;
        if (typeof src.oninput === 'function') src.oninput();
        else src.dispatchEvent(new Event('input'));
        syncActiveRangeFromDesktop();
      });

      rangeEl.addEventListener('change', () => {
        const key = rangeEl.dataset.skey;
        const src = typeof EL !== 'undefined' ? EL[key] : null;
        if (!src) return;
        if (typeof src.onchange === 'function') src.onchange();
        else src.dispatchEvent(new Event('change'));
      });

      const resetCurrentSlider = () => {
        const key = rangeEl.dataset.skey;
        const src = typeof EL !== 'undefined' ? EL[key] : null;
        if (!src) return;
        src.value = 0;
        if (typeof src.oninput === 'function') src.oninput();
        if (typeof src.onchange === 'function') src.onchange();
        syncActiveRangeFromDesktop();
      };

      resetBtn?.addEventListener('click', resetCurrentSlider);
      rangeEl.addEventListener('touchstart', () => {}, { passive: true });
      rangeEl.addEventListener('touchmove', () => {}, { passive: true });
      rangeEl.addEventListener('touchend', () => {
        const now = Date.now();
        if (now - lrLastTapTime < 280) {
          resetCurrentSlider();
          lrLastTapTime = 0;
        } else {
          lrLastTapTime = now;
        }
      }, { passive: true });
      lrTray.querySelector('.sg-lr-chips')?.addEventListener('touchstart', () => {}, { passive: true });
    } else if (grp.id === 'presets') {
      const lrcBuilt = typeof LRC_BUILTIN !== 'undefined' && Array.isArray(LRC_BUILTIN) ? LRC_BUILTIN : [];
      const built = typeof BUILTIN !== 'undefined' && Array.isArray(BUILTIN) ? BUILTIN : [];
      const custom = typeof SP !== 'undefined' && Array.isArray(SP) ? SP : [];
      const chips = [
        ...custom.map((x) => `<button type="button" class="sg-lr-chip" data-preset="s${x.id}">${String(x.name).replace(/</g, '&lt;')}</button>`),
        ...lrcBuilt.map(([name], idx) => `<button type="button" class="sg-lr-chip" data-preset="l${idx}">LrC · ${String(name).replace(/</g, '&lt;')}</button>`),
        ...built.map(([name], idx) => `<button type="button" class="sg-lr-chip" data-preset="b${idx}">${String(name).replace(/</g, '&lt;')}</button>`),
        `<button type="button" class="sg-lr-chip on" id="sg-lr-save-preset">+ Save Preset</button>`,
        `<button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button>`,
      ].join('');
      lrTray.innerHTML = `<div class="sg-lr-chips">${chips}</div>`;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      lrTray.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.preset;
          const pr = typeof presetOf === 'function' ? presetOf(val) : null;
          if (pr && typeof applyCurrent === 'function') {
            applyCurrent(pr);
            const dpEl = document.getElementById('dp');
            if (dpEl) dpEl.value = val;
          }
        });
      });
      lrTray.querySelector('#sg-lr-save-preset')?.addEventListener('click', () => {
        document.getElementById('ps')?.click();
      });
    } else if (grp.id === 'auto') {
      const acts = [
        ['sg-style-studio-btn', 'AI Styles'],
        ['sg-add-creator-btn', '+ Add Your...'],
        ['aen', 'AI Enhance'],
        ['aa', 'Auto AI Edit'],
        ['acb', 'Auto Color'],
        ['at', 'Auto Tone'],
        ['an2', 'Auto Denoise'],
        ['r', 'Reset All'],
      ];
      lrTray.innerHTML = `<div class="sg-lr-chips">${acts
        .map(([id, lbl]) => `<button type="button" class="sg-lr-chip ${id === 'aen' ? 'on' : ''}" data-act-id="${id}">${lbl}</button>`)
        .join('')}<button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button></div>`;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      lrTray.querySelectorAll('[data-act-id]').forEach((btn) => {
        btn.addEventListener('click', () => document.getElementById(btn.dataset.actId)?.click());
      });
    } else if (grp.id === 'masks') {
      const acts = [
        ['mj', '+ Subject (AI)'],
        ['msk', '+ Sky'],
        ['mbg', '+ Background'],
        ['msblur', 'AI Subject Blur'],
        ['ml', '+ Linear'],
        ['mr', '+ Radial'],
        ['mb', '+ Brush'],
      ];
      const activeMask = typeof masks !== 'undefined' && typeof sel !== 'undefined' ? masks[sel] : null;
      const showOn = typeof tool !== 'undefined' && !!tool.show;
      const invOn = !!(activeMask && activeMask.inv);
      const quickHtml = activeMask
        ? `<button type="button" class="sg-lr-chip ${showOn ? 'on' : ''}" id="sg-lr-mask-show">Show Mask</button>` +
          `<button type="button" class="sg-lr-chip ${invOn ? 'on' : ''}" id="sg-lr-mask-inv">Invert</button>` +
          (activeMask.t === 'br' ? `<button type="button" class="sg-lr-chip" id="sg-lr-mask-ref">Refine Edges</button>` : '') +
          `<button type="button" class="sg-lr-chip" id="sg-lr-mask-del">Delete Mask</button>`
        : '';
      lrTray.innerHTML = `<div class="sg-lr-chips">${acts
        .map(([id, lbl]) => `<button type="button" class="sg-lr-chip" data-act-id="${id}">${lbl}</button>`)
        .join('')}${quickHtml}<button type="button" class="sg-lr-chip on" id="sg-lr-mask-panel">Mask Sliders</button><button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button></div>`;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      lrTray.querySelectorAll('[data-act-id]').forEach((btn) => {
        btn.addEventListener('click', () => document.getElementById(btn.dataset.actId)?.click());
      });
      lrTray.querySelector('#sg-lr-mask-show')?.addEventListener('click', () => {
        if (typeof tool === 'undefined') return;
        tool.show = tool.show ? 0 : 1;
        if (typeof draw === 'function') draw();
        renderLrTray();
      });
      lrTray.querySelector('#sg-lr-mask-inv')?.addEventListener('click', () => {
        if (!activeMask) return;
        activeMask.inv = activeMask.inv ? 0 : 1;
        if (typeof ui === 'function') ui();
        if (typeof draw === 'function') draw();
        if (typeof push === 'function') push();
        renderLrTray();
      });
      lrTray.querySelector('#sg-lr-mask-ref')?.addEventListener('click', () => {
        if (typeof refineEdges === 'function') refineEdges();
      });
      lrTray.querySelector('#sg-lr-mask-del')?.addEventListener('click', () => {
        if (typeof delM === 'function' && typeof sel !== 'undefined' && sel >= 0) delM(sel);
      });
      lrTray.querySelector('#sg-lr-mask-panel')?.addEventListener('click', () => setDrawer('panel'));
      lrTray.querySelector('.sg-lr-chips')?.addEventListener('touchstart', () => {}, { passive: true });
    } else if (grp.id === 'eraser') {
      lrTray.innerHTML = `<div class="sg-lr-chips">
        <button type="button" class="sg-lr-chip on" id="sg-lr-er-open">✦ Open Object Eraser</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-er-sh">Erase Shadows</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-er-ref">Erase Reflections</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button>
      </div>`;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      lrTray.querySelector('#sg-lr-er-open')?.addEventListener('click', () => window.sgObjectEraser?.open?.());
      lrTray.querySelector('#sg-lr-er-sh')?.addEventListener('click', () => {
        window.sgObjectEraser?.open?.();
        window.sgObjectEraser?.eraseShadows?.();
      });
      lrTray.querySelector('#sg-lr-er-ref')?.addEventListener('click', () => {
        window.sgObjectEraser?.open?.();
        window.sgObjectEraser?.eraseReflections?.();
      });
    } else if (grp.id === 'smartselect') {
      lrTray.innerHTML = `<div class="sg-lr-chips">
        <button type="button" class="sg-lr-chip on" id="sg-lr-ss-lasso">Circle / Lasso</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-ss-box">Box Selection</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-ss-paste">Paste Cutout</button>
        <button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button>
      </div>`;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      lrTray.querySelector('#sg-lr-ss-lasso')?.addEventListener('click', () => window.sgSmartSelect?.open?.('lasso'));
      lrTray.querySelector('#sg-lr-ss-box')?.addEventListener('click', () => window.sgSmartSelect?.open?.('box'));
      lrTray.querySelector('#sg-lr-ss-paste')?.addEventListener('click', () => window.sgSmartSelect?.pasteLast?.());
    } else if (grp.id === 'aichat') {
      const prompts = [
        ['Golden hour', 'golden hour warm glow, soft shadows'],
        ['Moody film', 'moody dark teal cinema film look'],
        ['Brighten face', 'brighten shadows and clean skin tones'],
        ['Clean ISO', 'reduce noise cleanly and crisp texture'],
        ['Crisp dehaze', 'add clarity, dehaze and subtle punch'],
      ];
      const curMsg = document.getElementById('cmm')?.textContent || 'Describe a look or ask AI anything.';
      lrTray.innerHTML = `
        <div class="sg-lr-chat-top">
          <button type="button" class="sg-lr-chat-be" id="sg-lr-chat-be">${getAiBackendLabel()} ⚙</button>
          <button type="button" class="sg-lr-chip" id="sg-lr-chat-undo">Undo AI</button>
          <button type="button" class="sg-lr-chip" id="sg-lr-shide">Hide</button>
          ${prompts.map(([lbl, p]) => `<button type="button" class="sg-lr-chip" data-aiprompt="${p.replace(/"/g, '&quot;')}">${lbl}</button>`).join('')}
        </div>
        <div id="sg-lr-chat-msg"></div>
        <div class="sg-lr-chat-row">
          <input type="text" id="sg-lr-chat-in" placeholder='Ask AI: "golden hour", "brighter", "why is this soft?"' aria-label="Ask AI to edit or answer">
          <button type="button" id="sg-lr-chat-go">Apply</button>
        </div>
      `;
      lrTray.querySelector('#sg-lr-shide')?.addEventListener('click', () => {
        trayCollapsed = true;
        renderLrTray();
      });
      const msgEl = lrTray.querySelector('#sg-lr-chat-msg');
      msgEl.textContent = curMsg;

      const runMobChat = (promptText) => {
        const clean = String(promptText || '').trim();
        if (!clean) return;
        const desktopIn = document.getElementById('cmi');
        if (desktopIn) desktopIn.value = clean;
        if (typeof window.cmApply === 'function') {
          msgEl.textContent = 'Thinking...';
          window.cmApply(clean);
        } else {
          document.getElementById('cmg')?.click();
        }
      };

      lrTray.querySelectorAll('[data-aiprompt]').forEach((btn) => {
        btn.addEventListener('click', () => runMobChat(btn.dataset.aiprompt));
      });
      lrTray.querySelector('#sg-lr-chat-be')?.addEventListener('click', () => {
        document.getElementById('cmcfg')?.click();
      });
      lrTray.querySelector('#sg-lr-chat-undo')?.addEventListener('click', () => {
        document.getElementById('cmundo')?.click();
      });

      const chatIn = lrTray.querySelector('#sg-lr-chat-in');
      const chatGo = lrTray.querySelector('#sg-lr-chat-go');
      chatGo?.addEventListener('click', () => {
        const val = chatIn.value.trim();
        if (!val) return;
        chatIn.value = '';
        runMobChat(val);
      });
      chatIn?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          chatGo.click();
        }
      });
    }

    updateDockHeight();
  }

  // Listen to AI Chat updates & AI settings changes to mirror immediately into mobile dock
  window.addEventListener('sg:cm-message', (ev) => {
    const txt = ev?.detail?.text;
    const msgEl = document.getElementById('sg-lr-chat-msg');
    if (msgEl && txt) msgEl.textContent = txt;
  });
  window.addEventListener('sg:aicfg-changed', () => {
    const beBtn = document.getElementById('sg-lr-chat-be');
    if (beBtn) beBtn.textContent = `${getAiBackendLabel()} ⚙`;
  });

  function renderMobTopActions() {
    const mode = document.body.dataset.m || 'lib';
    if (mode === 'lib') {
      const selOn = !!window.SG_MOBILE_SELECT;
      mobTopActions.innerHTML = `
        <button type="button" id="sg-mob-select" class="${selOn ? 'on' : ''}">${selOn ? 'Done' : 'Select'}</button>
        <button type="button" id="sg-mob-import" class="sg-mob-pri">+ Import</button>
      `;
      mobTopActions.querySelector('#sg-mob-select')?.addEventListener('click', () => {
        window.SG_MOBILE_SELECT = !window.SG_MOBILE_SELECT;
        if (!window.SG_MOBILE_SELECT && typeof selSet !== 'undefined' && selSet.clear && typeof mark === 'function') {
          selSet.clear();
          mark();
        }
        renderMobTopActions();
        syncMobBatchBar();
      });
      mobTopActions.querySelector('#sg-mob-import')?.addEventListener('click', () => {
        document.getElementById('f')?.click();
      });
    } else if (mode === 'dev') {
      mobTopActions.innerHTML = `
        <button type="button" id="sg-mob-back" class="sg-mob-left">&#8249; Photos</button>
        <button type="button" id="sg-mob-undo">Undo</button>
        <button type="button" id="sg-mob-auto">Auto</button>
        <button type="button" id="sg-mob-export" class="sg-mob-pri">Export</button>
      `;
      mobTopActions.querySelector('#sg-mob-back')?.addEventListener('click', () => {
        if (typeof window.setMod === 'function') window.setMod('lib');
      });
      mobTopActions.querySelector('#sg-mob-undo')?.addEventListener('click', () => {
        document.getElementById('un')?.click();
      });
      mobTopActions.querySelector('#sg-mob-auto')?.addEventListener('click', () => {
        document.getElementById('aen')?.click();
      });
      mobTopActions.querySelector('#sg-mob-export')?.addEventListener('click', () => {
        document.getElementById('e')?.click();
      });
    } else {
      mobTopActions.innerHTML = `
        <button type="button" id="sg-mob-back">&#8249; Photos</button>
        <button type="button" id="sg-mob-tone">AI Chat</button>
      `;
      mobTopActions.querySelector('#sg-mob-back')?.addEventListener('click', () => {
        if (typeof window.setMod === 'function') window.setMod('lib');
      });
      mobTopActions.querySelector('#sg-mob-tone')?.addEventListener('click', () => {
        if (typeof window.setMod === 'function') window.setMod('dev');
        document.getElementById('cmtog')?.click();
      });
    }
    syncMobBatchBar();
  }

  const SVG_ICONS = {
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 3 21 8 12 13 3 8 12 3"/><polyline points="3 13 12 18 21 13"/><polyline points="3 17.5 12 22 21 17.5"/></svg>',
    strip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="8" y1="5" x2="8" y2="19"/><line x1="16" y1="5" x2="16" y2="19"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-6 6-2-2-5 5"/></svg>',
    sparkles: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M5 18l.9 2.1L8 21l-2.1.9L5 24l-.9-2.1L2 21l2.1-.9L5 18z"/></svg>',
    academy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M2 10l10-5 10 5-10 5-10-5z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg>',
  };

  function buildMoreSheet() {
    const mode = document.body.dataset.m || 'lib';
    const isDev = mode === 'dev';

    const mirrorDefs = [
      {
        title: 'AI & Studio Modules',
        items: [
          { id: 'gs-open-btn', label: 'Gemini Studio' },
          { id: 'sg-style-studio-btn', label: 'AI Style Studio' },
          { id: 'sg-add-creator-btn', label: '+ Add Your Creator' },
          { id: 'tL', label: 'Library' },
          { id: 'tD', label: 'Develop' },
          { id: 'lrc-tab-map', label: 'Map' },
          { id: 'lrc-tab-book', label: 'Book' },
          { id: 'lrc-tab-slide', label: 'Slideshow' },
          { id: 'lrc-tab-print', label: 'Print' },
          { id: 'lrc-tab-web', label: 'Web Gallery' },
        ],
      },
    ];

    if (isDev) {
      mirrorDefs.push({
        title: 'Develop & Zoom',
        items: [
          { id: 're', label: 'Redo' },
          { id: 'bf', label: 'Before', isCheckbox: true },
          { id: 'sv', label: 'Split View' },
          { id: 'clb', label: 'Clipping' },
          { id: 'zf', label: 'Zoom Fit' },
          { id: 'zfl', label: 'Zoom Fill' },
          { id: 'zbt', label: 'Zoom 100%' },
          { id: 'ef', label: 'Export Full' },
        ],
      });
    } else {
      mirrorDefs.push({
        title: 'Import & File Actions',
        items: [
          { id: 'sort-open-btn', label: 'AI File Sorter' },
          { id: 'sg-file-btn', label: 'File Menu' },
          { id: 'bkp', label: 'Back up Library' },
          { id: 'duprun', label: 'Find Duplicates' },
        ],
      });
    }

    mirrorDefs.push({
      title: 'Account, Cloud & Pro Lab',
      items: [
        { id: 'sg-pub-btn', label: 'Account / VIP' },
        { id: 'sg-cloud-btn', label: 'Photorium Cloud' },
        { id: 'sg-ask-vip-btn', label: 'Ask Lifetime VIP' },
        { id: 'sg-ui-mode-btn', useLiveText: true },
        { id: 'ns-theme-btn', useLiveText: true },
        { id: 'ns-aicfg-btn', label: 'AI Settings' },
        { id: 'ns-desktop-btn', label: 'Download App' },
        { id: 'hb', label: 'Shortcuts (?)' },
      ],
    });

    const proTools = [
      { act: 'openSmartSelect', label: 'Smart Selection' },
      { act: 'openAiFileSorter', label: 'AI File Sorter' },
      { act: 'openSolar', label: 'Golden/Blue Hour' },
      { act: 'openPalette', label: 'Palette Studio' },
      { act: 'openDNA', label: 'Mood DNA' },
      { act: 'openCompass', label: 'Light Compass' },
      { act: 'openTimeTravel', label: 'Time-Travel BTS' },
      { act: 'openDarkroom', label: 'Darkroom & Print' },
      { act: 'openPhotoDoctor', label: 'Photo Doctor AI' },
      { act: 'openVectorscope', label: 'Vectorscope' },
      { act: 'toggleHeatmap', label: 'Zone Heatmap' },
      { act: 'toggleFocusPeaking', label: 'Focus Peaking' },
      { act: 'openBlind', label: 'Blind A/B Test' },
      { act: 'openLookbook', label: 'Lookbook Export' },
      { act: 'openTimelapseStudio', label: 'Time-Lapse Video' },
      { act: 'openWatermarkStudio', label: 'Signature Mark' },
    ];

    const secHtml = mirrorDefs
      .map((sec) => {
        const btns = sec.items
          .map((item) => {
            const src = document.getElementById(item.id);
            if (!src) return '';
            const label = item.useLiveText ? (src.textContent || item.id).trim() : item.label;
            const active = item.isCheckbox ? src.checked : src.classList.contains('on');
            return `<button type="button" data-mirror-id="${item.id}" class="${active ? 'on' : ''}">${label.replace(/</g, '&lt;')}</button>`;
          })
          .filter(Boolean)
          .join('');
        if (!btns) return '';
        return `<div class="sg-more-sec"><h4>${sec.title}</h4><div class="sg-more-grid">${btns}</div></div>`;
      })
      .join('');

    const proHtml = window.SG_STUDIO_PRO
      ? `<div class="sg-more-sec"><h4>Creative &amp; Diagnostic Labs</h4><div class="sg-more-grid">${proTools.map((t) => `<button type="button" data-stpro-act="${t.act}">${t.label}</button>`).join('')}</div></div>`
      : '';

    const relVer = window.sgReleaseOnboarding?.getVersion?.() || window.__PHOTORIUM_VERSION__ || '1.1.0';
    const relHtml = window.sgReleaseOnboarding
      ? `<div class="sg-more-sec"><h4>Release &amp; Guides (v${relVer})</h4><div class="sg-more-grid"><button type="button" data-rel-act="whatsNew">What's New</button><button type="button" data-rel-act="compare">vs. Lightroom</button><button type="button" data-rel-act="tour">Welcome Tour</button></div></div>`
      : '';

    moreSheet.innerHTML = `
      <div class="sg-sheet-head">
        <b>Studio Modules &amp; Tools</b>
        <button type="button" class="sg-sheet-close" id="sg-more-close">Done</button>
      </div>
      ${secHtml}
      ${proHtml}
      ${relHtml}
    `;

    moreSheet.querySelector('#sg-more-close')?.addEventListener('click', () => setDrawer(''));
    moreSheet.querySelectorAll('[data-mirror-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.mirrorId;
        const target = document.getElementById(id);
        setDrawer('');
        if (target) {
          target.click();
          setTimeout(renderMobileBar, 30);
        }
      });
    });
    moreSheet.querySelectorAll('[data-stpro-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.stproAct;
        setDrawer('');
        if (act === 'openSmartSelect') {
          window.sgSmartSelect?.open?.();
        } else if (act === 'openAiFileSorter') {
          window.sgAiFileSorter?.open?.();
        } else if (window.SG_STUDIO_PRO && window.SG_STUDIO_PRO.registry && typeof window.SG_STUDIO_PRO.registry[act] === 'function') {
          window.SG_STUDIO_PRO.registry[act]();
        }
      });
    });
    moreSheet.querySelectorAll('[data-rel-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.relAct;
        setDrawer('');
        if (!window.sgReleaseOnboarding) return;
        if (act === 'whatsNew') window.sgReleaseOnboarding.openWhatsNew();
        else if (act === 'compare') window.sgReleaseOnboarding.openComparison();
        else if (act === 'tour') window.sgReleaseOnboarding.openTour(0);
      });
    });
  }

  function setDrawer(name) {
    const next = !isCompact() ? '' : (name || '');
    const prev = document.body.dataset.mDrawer || '';
    const finalName = next === prev ? '' : next;
    document.body.dataset.mDrawer = finalName;

    if (finalName) {
      syncSheetHeaders();
      const fileMenu = document.getElementById('sg-file-menu');
      const fileBtn = document.getElementById('sg-file-btn');
      if (fileMenu && !fileMenu.hidden) {
        fileMenu.hidden = true;
        fileBtn?.classList.remove('on');
        fileBtn?.setAttribute('aria-expanded', 'false');
      }
      if (finalName === 'layers') {
        const cmdEl = document.getElementById('cmd');
        if (cmdEl && cmdEl.classList.contains('closed')) {
          cmdEl.classList.remove('closed');
          document.getElementById('cmtog')?.classList.add('on');
        }
      }
      if (finalName === 'more') {
        buildMoreSheet();
      }
    }
    renderMobileBar();
    updateDockHeight();
    syncMobBatchBar();
  }

  function renderMobileBar() {
    const mode = document.body.dataset.m || 'lib';
    const drawer = document.body.dataset.mDrawer || '';
    let tabs = [];

    if (mode === 'dev') {
      tabs = [
        { key: 'canvas', label: 'Edit', icon: SVG_ICONS.image, active: drawer === '', onClick: () => setDrawer('') },
        { key: 'panel', label: 'All Sliders', icon: SVG_ICONS.sliders, active: drawer === 'panel', onClick: () => setDrawer('panel') },
        { key: 'layers', label: 'Layers / AI', icon: SVG_ICONS.layers, active: drawer === 'layers', onClick: () => setDrawer('layers') },
        { key: 'strip', label: 'Filmstrip', icon: SVG_ICONS.strip, active: drawer === 'strip', onClick: () => setDrawer('strip') },
        { key: 'more', label: 'Modules', icon: SVG_ICONS.more, active: drawer === 'more', onClick: () => setDrawer('more') },
      ];
    } else if (mode === 'academy') {
      tabs = [
        {
          key: 'path',
          label: 'Units & Path',
          icon: SVG_ICONS.academy,
          active: false,
          onClick: () => {
            setDrawer('');
            document.getElementById('sg-academy-view')?.scrollTo({ top: 0, behavior: 'smooth' });
          },
        },
        {
          key: 'quiz',
          label: 'Stage & Quiz',
          icon: SVG_ICONS.sliders,
          active: false,
          onClick: () => {
            setDrawer('');
            document.querySelector('#sg-academy-view .sg-ac-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        },
        {
          key: 'editor',
          label: 'Photos',
          icon: SVG_ICONS.grid,
          active: false,
          onClick: () => {
            setDrawer('');
            document.getElementById('sg-ac-back-editor')?.click();
          },
        },
        { key: 'more', label: 'Tools', icon: SVG_ICONS.more, active: drawer === 'more', onClick: () => setDrawer('more') },
      ];
    } else if (['map', 'book', 'slide', 'print', 'web'].includes(mode)) {
      tabs = [
        { key: 'stage', label: 'Stage', icon: SVG_ICONS.image, active: drawer === '', onClick: () => setDrawer('') },
        { key: 'ws', label: 'Controls', icon: SVG_ICONS.sliders, active: drawer === 'ws', onClick: () => setDrawer('ws') },
        {
          key: 'lib',
          label: 'Photos',
          icon: SVG_ICONS.grid,
          active: false,
          onClick: () => {
            setDrawer('');
            if (typeof window.setMod === 'function') window.setMod('lib');
          },
        },
        {
          key: 'dev',
          label: 'Develop',
          icon: SVG_ICONS.layers,
          active: false,
          onClick: () => {
            setDrawer('');
            if (typeof window.setMod === 'function') window.setMod('dev');
          },
        },
        { key: 'more', label: 'Modules', icon: SVG_ICONS.more, active: drawer === 'more', onClick: () => setDrawer('more') },
      ];
    } else {
      // Library mode
      tabs = [
        { key: 'grid', label: 'Photos', icon: SVG_ICONS.grid, active: drawer === '', onClick: () => setDrawer('') },
        { key: 'panel', label: 'Filter & AI', icon: SVG_ICONS.sliders, active: drawer === 'panel', onClick: () => setDrawer('panel') },
        {
          key: 'import',
          label: 'Import',
          icon: SVG_ICONS.image,
          active: false,
          onClick: () => {
            setDrawer('');
            document.getElementById('f')?.click();
          },
        },
        {
          key: 'gemini',
          label: 'Gemini',
          icon: SVG_ICONS.sparkles,
          active: false,
          onClick: () => {
            setDrawer('');
            document.getElementById('gs-open-btn')?.click();
          },
        },
        { key: 'more', label: 'Modules', icon: SVG_ICONS.more, active: drawer === 'more', onClick: () => setDrawer('more') },
      ];
    }

    mobileBar.innerHTML = tabs
      .map(
        (t) =>
          `<button type="button" class="sg-mb-btn ${t.active ? 'on' : ''}" data-mb-key="${t.key}">${t.icon}<span>${t.label}</span></button>`,
      )
      .join('');

    tabs.forEach((t) => {
      mobileBar.querySelector(`[data-mb-key="${t.key}"]`)?.addEventListener('click', t.onClick);
    });
  }

  moreBtn.addEventListener('click', () => setDrawer('more'));
  backdrop.addEventListener('click', () => setDrawer(''));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && document.body.dataset.mDrawer) {
      setDrawer('');
    }
  });

  // Wrap window.setMod cleanly so mode changes reset drawers, update top bar, bottom bar & dock
  if (typeof window.setMod === 'function') {
    const _prevSetMod = window.setMod;
    window.setMod = function (m) {
      document.body.dataset.mDrawer = '';
      if (m !== 'lib') window.SG_MOBILE_SELECT = false;
      const res = _prevSetMod.apply(this, arguments);
      syncSheetHeaders();
      renderMobTopActions();
      renderMobileBar();
      renderLrTray();
      syncCompareButtons();
      if (isCompact()) {
        document.documentElement.style.setProperty('--hh', '46px');
        setTimeout(() => {
          updateDockHeight();
          try { if (typeof window.draw === 'function') window.draw(); } catch (_) {}
        }, 40);
      }
      return res;
    };
  }

  // Wrap window.openPhoto so mobile library tap closes open drawer & syncs dock once loaded
  if (typeof window.openPhoto === 'function') {
    const _prevOpenPhoto = window.openPhoto;
    window.openPhoto = async function () {
      if (isCompact()) document.body.dataset.mDrawer = '';
      const res = await _prevOpenPhoto.apply(this, arguments);
      syncLoadedAttr();
      renderLrTray();
      syncCompareButtons();
      updateDockHeight();
      return res;
    };
  }

  // Wrap window.sync & window.draw so external edits (Undo, AI Chat, Presets) refresh the Lightroom dock slider immediately
  if (typeof window.sync === 'function') {
    const _prevSync = window.sync;
    window.sync = function () {
      const res = _prevSync.apply(this, arguments);
      syncLoadedAttr();
      syncActiveRangeFromDesktop();
      syncCompareButtons();
      return res;
    };
  }

  if (typeof window.draw === 'function') {
    const _prevDraw = window.draw;
    window.draw = function () {
      const prevLoaded = document.body.dataset.loaded;
      syncLoadedAttr();
      if (prevLoaded !== document.body.dataset.loaded) {
        updateDockHeight();
      }
      return _prevDraw.apply(this, arguments);
    };
  }

  if (typeof window.mark === 'function') {
    const _prevMark = window.mark;
    window.mark = function () {
      const res = _prevMark.apply(this, arguments);
      syncMobBatchBar();
      return res;
    };
  }

  if (typeof window.ui === 'function') {
    const _prevUi = window.ui;
    window.ui = function () {
      const res = _prevUi.apply(this, arguments);
      if (activeLrTool === 'masks') renderLrTray();
      return res;
    };
  }

  // Handle responsive breakpoint crossings cleanly
  let wasCompact = isCompact();
  function syncViewportShell() {
    const nowCompact = isCompact();
    if (nowCompact) {
      document.documentElement.style.setProperty('--hh', '46px');
      syncSheetHeaders();
    } else if (wasCompact) {
      document.body.dataset.mDrawer = '';
      window.SG_MOBILE_SELECT = false;
    }
    wasCompact = nowCompact;
    renderMobTopActions();
    renderMobileBar();
    renderLrTray();
    updateDockHeight();
    if (typeof window.renderTh === 'function') {
      try { window.renderTh(true); } catch (_) {}
    }
  }

  window.addEventListener('resize', () => {
    clearTimeout(window.__sgMobResizeT);
    window.__sgMobResizeT = setTimeout(syncViewportShell, 100);
  });

  window.addEventListener('sg:studio-unlocked', () => {
    syncSheetHeaders();
    renderMobTopActions();
    renderMobileBar();
    renderLrTray();
    updateDockHeight();
  });

  syncSheetHeaders();
  syncLoadedAttr();
  renderMobTopActions();
  renderMobileBar();
  renderLrTray();
  syncCompareButtons();
  updateDockHeight();
  syncMobBatchBar();
  if (isCompact()) {
    document.documentElement.style.setProperty('--hh', '46px');
  }
})();
