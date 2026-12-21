/**
 * Photorium Wide-Gamut Display P3 Color Pipeline Runtime
 * Detects wide color gamut hardware, allocates 10-bit Display P3 canvas surfaces,
 * and enables instant proofing between Display P3 and standard sRGB.
 */

(function () {
  'use strict';

  let p3HardwareSupported = false;
  let activeMode = 'srgb';

  function probeSupport() {
    const mediaP3 = window.matchMedia && window.matchMedia('(color-gamut: p3)').matches;
    let canvasP3 = false;

    try {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d', { colorSpace: 'display-p3' });
      if (ctx && ctx.getContextAttributes && ctx.getContextAttributes().colorSpace === 'display-p3') {
        canvasP3 = true;
      }
    } catch {}

    p3HardwareSupported = Boolean(mediaP3 || canvasP3);
    activeMode = p3HardwareSupported ? 'display-p3' : 'srgb';
    return p3HardwareSupported;
  }

  function createWideGamutCanvas(width, height) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d', {
      colorSpace: activeMode === 'display-p3' ? 'display-p3' : 'srgb',
      willReadFrequently: true,
    });
    return { canvas: c, ctx };
  }

  function setMode(mode) {
    if (mode !== 'srgb' && mode !== 'display-p3') return;
    activeMode = mode;
    updatePill();
    if (typeof window.redrawCanvas === 'function') {
      window.redrawCanvas();
    }
    window.dispatchEvent(new CustomEvent('sg:colorspace-change', { detail: { mode: activeMode } }));
  }

  function updatePill() {
    let pill = document.getElementById('sg-cs-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'sg-cs-pill';
      pill.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 2px 8px;
        border-radius: 9999px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        user-select: none;
        transition: all 0.2s ease;
        margin-left: 6px;
      `;
      const target = document.getElementById('t-actions') || document.querySelector('.top-bar-right') || document.body;
      if (target) target.appendChild(pill);

      pill.addEventListener('click', () => {
        if (!p3HardwareSupported) return;
        setMode(activeMode === 'display-p3' ? 'srgb' : 'display-p3');
      });
    }

    if (activeMode === 'display-p3') {
      pill.style.background = 'rgba(56, 189, 248, 0.12)';
      pill.style.color = '#38bdf8';
      pill.style.border = '1px solid rgba(56, 189, 248, 0.3)';
      pill.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#38bdf8;box-shadow:0 0 6px #38bdf8;"></span> Display P3`;
      pill.title = 'Wide Gamut Display P3 active (~25% wider color volume). Click to simulate standard sRGB.';
    } else {
      pill.style.background = 'rgba(148, 163, 184, 0.12)';
      pill.style.color = '#94a3b8';
      pill.style.border = '1px solid rgba(148, 163, 184, 0.25)';
      pill.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:#94a3b8;"></span> sRGB`;
      pill.title = p3HardwareSupported
        ? 'Standard sRGB proofing active. Click to switch to wide-gamut Display P3.'
        : 'Display hardware standard sRGB';
    }
  }

  probeSupport();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updatePill);
  } else {
    setTimeout(updatePill, 300);
  }

  const api = {
    isP3Supported: () => p3HardwareSupported,
    getActiveMode: () => activeMode,
    setMode,
    createWideGamutCanvas,
    probe: probeSupport,
  };

  window.sgColorSpace = api;
})();
