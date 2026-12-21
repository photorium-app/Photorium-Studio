/* ===== Photorium: Circle / Area Smart Selection + Contextual Actions & In-App AI ===== */
(function () {
  'use strict';

  const MARKS_KEY = 'sg.smartMarks.v1';
  const DECAL_CACHE = new Map();

  let ssActive = false;
  let ssMode = 'lasso'; // 'lasso' | 'box'
  let ssDrawing = false;
  let ssHasSelection = false;
  let ssViewPts = []; // [[vx, vy], ...] relative to #c bounding box
  let ssBoxView = null; // { x, y, w, h } relative to #c bounding box
  let ssNormPoly = []; // [[u, v], ...] normalized source coords (if loaded)
  let ssNormBox = null; // { x, y, w, h } normalized source coords (if loaded)
  let ssCropUrl = '';
  let ssDetectedType = 'subject';
  let ssAnalysis = null;
  let ssSubView = 'actions'; // 'actions' | 'text' | 'ai' | 'marks'
  let ssRafId = 0;

  let ovCanvas = null;
  let decalCanvas = null;
  let barEl = null;
  let menuEl = null;
  let holdRingEl = null;
  let longPressTimer = 0;
  let longPressStart = null;
  let lastPasteBufferUrl = '';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const stEl = document.getElementById('st');
    if (stEl) stEl.textContent = msg;
    const old = document.getElementById('sg-ss-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'sg-ss-toast';
    el.style.cssText =
      'position:fixed;bottom:68px;left:50%;transform:translateX(-50%);z-index:120;background:rgba(15,23,42,.95);border:1px solid rgba(56,189,248,.45);color:#f8fafc;padding:8px 14px;border-radius:8px;font-size:12px;box-shadow:0 12px 30px rgba(0,0,0,.5);max-width:90vw;text-align:center;';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function getStoredMarks() {
    try {
      const raw = JSON.parse(localStorage.getItem(MARKS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredMark(kind, dataUrl, width, height) {
    try {
      const list = getStoredMarks();
      list.unshift({
        id: 'mk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        kind,
        dataUrl,
        width,
        height,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(MARKS_KEY, JSON.stringify(list.slice(0, 16)));
    } catch (_) {}
  }

  function removeStoredMark(id) {
    try {
      const next = getStoredMarks().filter((m) => m.id !== id);
      localStorage.setItem(MARKS_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function ensureOverlays() {
    const cEl = document.getElementById('c');
    if (!cEl) return null;
    if (!decalCanvas) {
      decalCanvas = document.createElement('canvas');
      decalCanvas.id = 'sg-ss-decal-cv';
      cEl.parentNode?.appendChild(decalCanvas);
    }
    if (!ovCanvas) {
      ovCanvas = document.createElement('canvas');
      ovCanvas.id = 'sg-ss-ov';
      cEl.parentNode?.appendChild(ovCanvas);
    }
    if (!holdRingEl) {
      holdRingEl = document.createElement('div');
      holdRingEl.id = 'sg-ss-hold-ring';
      holdRingEl.hidden = true;
      document.body.appendChild(holdRingEl);
    }
    return { cEl, ovCanvas, decalCanvas };
  }

  function syncCanvasRect(targetCanvas, cEl) {
    if (!targetCanvas || !cEl) return null;
    const b = cEl.getBoundingClientRect();
    targetCanvas.style.left = b.left + 'px';
    targetCanvas.style.top = b.top + 'px';
    targetCanvas.style.width = b.width + 'px';
    targetCanvas.style.height = b.height + 'px';
    const w = Math.max(1, Math.round(b.width));
    const h = Math.max(1, Math.round(b.height));
    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }
    return b;
  }

  const MAX_DECAL_CACHE = 24;

  function loadDecalImage(dataUrl) {
    if (!dataUrl) return Promise.resolve(null);
    const hit = DECAL_CACHE.get(dataUrl);
    if (hit && hit.img) {
      // Refresh LRU order
      DECAL_CACHE.delete(dataUrl);
      DECAL_CACHE.set(dataUrl, hit);
      return Promise.resolve(hit.img);
    }
    if (hit && hit.promise) return hit.promise;
    const entry = { img: null, promise: null };
    entry.promise = new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        entry.img = im;
        resolve(im);
        drawDecalsOverlay();
      };
      im.onerror = () => {
        DECAL_CACHE.delete(dataUrl);
        resolve(null);
      };
      im.src = dataUrl;
    });
    DECAL_CACHE.set(dataUrl, entry);
    while (DECAL_CACHE.size > MAX_DECAL_CACHE) {
      const oldestKey = DECAL_CACHE.keys().next().value;
      DECAL_CACHE.delete(oldestKey);
    }
    return entry.promise;
  }

  function drawSmartOverlayListOnCtx(ctx, items, coordFn, fullW, fullH) {
    if (!ctx || !Array.isArray(items) || !items.length) return;
    for (const item of items) {
      if (!item) continue;
      if (item.kind === 'text') {
        const tl = coordFn([item.x, item.y]);
        const br = coordFn([item.x + item.w, item.y + item.h]);
        const rx = Math.min(tl[0], br[0]);
        const ry = Math.min(tl[1], br[1]);
        const rw = Math.max(12, Math.abs(br[0] - tl[0]));
        const rh = Math.max(10, Math.abs(br[1] - tl[1]));
        ctx.save();
        if (item.bgMode === 'solid' && item.bgColor) {
          ctx.fillStyle = item.bgColor;
          ctx.fillRect(rx, ry, rw, rh);
        }
        const txt = String(item.text || '').trim();
        if (txt) {
          const family =
            item.font === 'serif'
              ? 'Georgia, "Times New Roman", serif'
              : item.font === 'mono'
              ? '"JetBrains Mono", ui-monospace, monospace'
              : item.font === 'script'
              ? '"Brush Script MT", "Segoe Script", cursive'
              : 'Inter, system-ui, sans-serif';
          const wt = item.weight === '700' ? '700' : '500';
          let px = Math.max(10, Math.round(rh * 0.62));
          ctx.font = `${wt} ${px}px ${family}`;
          const m = ctx.measureText(txt);
          if (m.width > rw * 0.94) {
            px = Math.max(8, Math.floor(px * ((rw * 0.94) / Math.max(1, m.width))));
            ctx.font = `${wt} ${px}px ${family}`;
          }
          ctx.fillStyle = item.color || '#111827';
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.fillText(txt, rx + rw * 0.5, ry + rh * 0.52, rw * 0.96);
        }
        ctx.restore();
      } else if (item.kind === 'image' && item.dataUrl) {
        const entry = DECAL_CACHE.get(item.dataUrl);
        if (!entry || !entry.img) {
          loadDecalImage(item.dataUrl);
          continue;
        }
        const tl = coordFn([item.x, item.y]);
        const br = coordFn([item.x + item.w, item.y + item.h]);
        const rx = Math.min(tl[0], br[0]);
        const ry = Math.min(tl[1], br[1]);
        const rw = Math.max(8, Math.abs(br[0] - tl[0]));
        const rh = Math.max(8, Math.abs(br[1] - tl[1]));
        ctx.save();
        ctx.globalAlpha = Number.isFinite(Number(item.opacity)) ? Number(item.opacity) : 1;
        ctx.drawImage(entry.img, rx, ry, rw, rh);
        ctx.restore();
      }
    }
  }

  function drawDecalsOverlay() {
    const o = ensureOverlays();
    if (!o) return;
    const { cEl, decalCanvas: dcv } = o;
    const b = syncCanvasRect(dcv, cEl);
    if (!b) return;
    const ctx = dcv.getContext('2d');
    ctx.clearRect(0, 0, dcv.width, dcv.height);

    const bfEl = document.getElementById('bf');
    if (bfEl && bfEl.checked) return;
    if (typeof loaded === 'undefined' || !loaded || typeof V === 'undefined') return;
    const items = Array.isArray(V.smartOverlays) ? V.smartOverlays : [];
    if (!items.length || typeof window.toView !== 'function') return;

    ctx.save();
    if (typeof SPL !== 'undefined' && SPL && typeof SPX !== 'undefined') {
      const sx = Math.round(dcv.width * SPX);
      ctx.beginPath();
      ctx.rect(sx, 0, dcv.width - sx, dcv.height);
      ctx.clip();
    }
    drawSmartOverlayListOnCtx(ctx, items, (uv) => window.toView(uv), dcv.width, dcv.height);
    ctx.restore();
  }

  function installDrawAndExportHooks() {
    if (typeof window.draw === 'function' && !window.__sgSmartDrawHooked) {
      window.__sgSmartDrawHooked = true;
      const prevDraw = window.draw;
      window.draw = function () {
        const res = prevDraw.apply(this, arguments);
        drawDecalsOverlay();
        drawSelectionOverlay();
        return res;
      };
    }

    if (!window.__sgSmartExportHooked) {
      window.__sgSmartExportHooked = true;
      const prevLrcExport = window.LRC_APPLY_EXPORT;
      window.LRC_APPLY_EXPORT = async function (finCanvas, vObj, id) {
        let out = finCanvas;
        if (typeof prevLrcExport === 'function') {
          out = await prevLrcExport(out, vObj, id);
        }
        const items = vObj && Array.isArray(vObj.smartOverlays) ? vObj.smartOverlays : [];
        if (!items.length) return out;

        await Promise.all(items.filter((x) => x.kind === 'image' && x.dataUrl).map((x) => loadDecalImage(x.dataUrl)));
        const ow = out.width;
        const oh = out.height;
        const ctx = out.getContext('2d');
        const cl = Number(vObj.cl || 0);
        const cr = Number(vObj.cr || 0);
        const ct = Number(vObj.ct || 0);
        const cb = Number(vObj.cb || 0);
        const spanW = Math.max(0.01, 1 - cl - cr);
        const spanH = Math.max(0.01, 1 - ct - cb);
        const mapExportPt = ([u, v]) => [((u - cl) / spanW) * ow, ((v - ct) / spanH) * oh];
        drawSmartOverlayListOnCtx(ctx, items, mapExportPt, ow, oh);
        return out;
      };
    }
  }

  function drawSelectionOverlay() {
    const o = ensureOverlays();
    if (!o) return;
    const { cEl, ovCanvas: ov } = o;
    const b = syncCanvasRect(ov, cEl);
    if (!b) return;
    const ctx = ov.getContext('2d');
    ctx.clearRect(0, 0, ov.width, ov.height);

    if (!ssActive) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = reducedMotion ? 0 : performance.now() * 0.0025;

    // Dim non-selected backdrop gently once selection completes
    if (ssHasSelection && (ssBoxView || ssViewPts.length > 2)) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 14, 0.36)';
      ctx.fillRect(0, 0, ov.width, ov.height);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      if (ssMode === 'lasso' && ssViewPts.length > 2) {
        ssViewPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.closePath();
      } else if (ssBoxView) {
        ctx.rect(ssBoxView.x, ssBoxView.y, ssBoxView.w, ssBoxView.h);
      }
      ctx.fill();
      ctx.restore();
    }

    // Glowing Circle-to-Search gradient stroke
    if ((ssMode === 'lasso' && ssViewPts.length > 1) || (ssMode === 'box' && ssBoxView)) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, 0, ov.width, ov.height);
      const stop = 0.5 + 0.35 * Math.sin(now);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(Math.max(0.1, Math.min(0.9, stop)), '#c084fc');
      grad.addColorStop(1, '#34d399');

      ctx.shadowColor = 'rgba(56, 189, 248, 0.72)';
      ctx.shadowBlur = ssHasSelection ? 14 : 10;
      ctx.lineWidth = ssHasSelection ? 2.6 : 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = grad;

      ctx.beginPath();
      if (ssMode === 'lasso' && ssViewPts.length > 1) {
        ssViewPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        if (ssHasSelection) ctx.closePath();
      } else if (ssBoxView) {
        ctx.rect(ssBoxView.x, ssBoxView.y, ssBoxView.w, ssBoxView.h);
      }
      ctx.stroke();

      if (ssHasSelection && ssBoxView) {
        // Subtle dashed inner crisp guide + corner brackets
        ctx.shadowBlur = 0;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = reducedMotion ? 0 : -now * 16;
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(ssBoxView.x, ssBoxView.y, ssBoxView.w, ssBoxView.h);
        ctx.setLineDash([]);

        const cs = 10;
        const { x, y, w, h } = ssBoxView;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        [
          [x, y + cs, x, y, x + cs, y],
          [x + w - cs, y, x + w, y, x + w, y + cs],
          [x, y + h - cs, x, y + h, x + cs, y + h],
          [x + w - cs, y + h, x + w, y + h, x + w, y + h - cs],
        ].forEach(([x1, y1, x2, y2, x3, y3]) => {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.stroke();
        });
      }
      ctx.restore();
    }
  }

  function startAnimLoop() {
    if (ssRafId) return;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      drawSelectionOverlay();
      return;
    }
    const step = () => {
      if (!ssActive) {
        ssRafId = 0;
        return;
      }
      if (ssDrawing || ssHasSelection) {
        drawSelectionOverlay();
      }
      ssRafId = requestAnimationFrame(step);
    };
    ssRafId = requestAnimationFrame(step);
  }

  function stopAnimLoop() {
    if (ssRafId) {
      cancelAnimationFrame(ssRafId);
      ssRafId = 0;
    }
  }

  function computeBoundsFromPoints(pts) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of pts) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }

  function captureSelectedRegionCanvas(applyLassoMask) {
    const cEl = document.getElementById('c');
    if (!cEl || !ssBoxView) return null;
    const b = cEl.getBoundingClientRect();
    const scaleX = cEl.width / Math.max(1, b.width);
    const scaleY = cEl.height / Math.max(1, b.height);

    const sx = Math.max(0, Math.floor(ssBoxView.x * scaleX));
    const sy = Math.max(0, Math.floor(ssBoxView.y * scaleY));
    const sw = Math.max(8, Math.min(cEl.width - sx, Math.ceil(ssBoxView.w * scaleX)));
    const sh = Math.max(8, Math.min(cEl.height - sy, Math.ceil(ssBoxView.h * scaleY)));

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const ctx = out.getContext('2d', { willReadFrequently: true });

    if (applyLassoMask && ssMode === 'lasso' && ssViewPts.length > 2) {
      ctx.save();
      ctx.beginPath();
      ssViewPts.forEach((p, idx) => {
        const px = p[0] * scaleX - sx;
        const py = p[1] * scaleY - sy;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.clip();
    }

    // Force an immediate composite draw with preserveDrawingBuffer so WebGL pixels are fresh
    if (typeof window.draw === 'function') {
      const sp0 = typeof SPL !== 'undefined' ? SPL : 0;
      if (typeof SPL !== 'undefined') SPL = 0;
      window.draw();
      ctx.drawImage(cEl, sx, sy, sw, sh, 0, 0, sw, sh);
      if (typeof SPL !== 'undefined' && sp0) {
        SPL = sp0;
        window.draw();
      }
    } else {
      ctx.drawImage(cEl, sx, sy, sw, sh, 0, 0, sw, sh);
    }

    if (decalCanvas && decalCanvas.width > 1) {
      ctx.drawImage(
        decalCanvas,
        Math.max(0, Math.floor(ssBoxView.x)),
        Math.max(0, Math.floor(ssBoxView.y)),
        Math.max(1, Math.round(ssBoxView.w)),
        Math.max(1, Math.round(ssBoxView.h)),
        0,
        0,
        sw,
        sh
      );
    }
    if (applyLassoMask && ssMode === 'lasso' && ssViewPts.length > 2) {
      ctx.restore();
    }
    return out;
  }

  function analyzeSelectionHeuristic(cv) {
    if (!cv) return { detectedType: 'subject', bgColor: '#ffffff', inkColor: '#111827', summary: 'Selected region ready.' };
    const w = Math.min(96, cv.width);
    const h = Math.min(96, cv.height);
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tcx = tmp.getContext('2d', { willReadFrequently: true });
    tcx.drawImage(cv, 0, 0, w, h);
    const d = tcx.getImageData(0, 0, w, h).data;

    let rSum = 0,
      gSum = 0,
      bSum = 0,
      edgeCnt = 0,
      darkCnt = 0,
      lightCnt = 0,
      satCnt = 0;
    let rEdge = 0,
      gEdge = 0,
      bEdge = 0,
      edgePx = 0;
    const lum = new Float32Array(w * h);

    for (let i = 0; i < w * h; i++) {
      const k = i * 4;
      const r = d[k],
        g = d[k + 1],
        b = d[k + 2];
      const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      lum[i] = y;
      if (y < 0.36) darkCnt++;
      if (y > 0.68) lightCnt++;
      if ((Math.max(r, g, b) - Math.min(r, g, b)) / 255 > 0.2) satCnt++;
    }

    let minY = 1,
      maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        minY = Math.min(minY, lum[i]);
        maxY = Math.max(maxY, lum[i]);
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          const k = i * 4;
          rEdge += d[k];
          gEdge += d[k + 1];
          bEdge += d[k + 2];
          edgePx++;
        }
        if (x > 0 && y > 0 && Math.abs(lum[i] - lum[i - 1]) + Math.abs(lum[i] - lum[i - w]) > 0.24) {
          edgeCnt++;
          const k = i * 4;
          rSum += d[k];
          gSum += d[k + 1];
          bSum += d[k + 2];
        }
      }
    }

    const bgHex =
      '#' +
      [rEdge, gEdge, bEdge]
        .map((v) => Math.max(0, Math.min(255, Math.round(v / Math.max(1, edgePx)))).toString(16).padStart(2, '0'))
        .join('');
    const inkHex =
      edgeCnt > 4
        ? '#' +
          [rSum, gSum, bSum]
            .map((v) => Math.max(0, Math.min(255, Math.round(v / edgeCnt))).toString(16).padStart(2, '0'))
            .join('')
        : '#111827';

    const n = w * h;
    const aspect = cv.width / Math.max(1, cv.height);
    const lightFrac = lightCnt / n;
    const darkFrac = darkCnt / n;
    const satFrac = satCnt / n;
    const edgeDensity = edgeCnt / n;

    let detectedType = 'subject';
    if (lightFrac > 0.42 && darkFrac > 0.03 && darkFrac < 0.36 && satFrac < 0.18 && edgeDensity > 0.05) {
      detectedType = aspect > 1.7 ? 'signature' : 'text';
    } else if (satFrac > 0.22 && lightFrac > 0.25 && edgeDensity > 0.09 && Math.abs(aspect - 1) < 0.65) {
      detectedType = 'stamp';
    } else if (edgeDensity > 0.13 && satFrac < 0.22) {
      detectedType = 'text';
    }
    return {
      detectedType,
      bgColor: bgHex,
      inkColor: inkHex,
      summary: `${detectedType.charAt(0).toUpperCase() + detectedType.slice(1)} region (${cv.width}×${cv.height} px)`,
    };
  }

  function extractTransparentMarkCanvas(srcCanvas, mode /* 'signature' | 'stamp' */) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(srcCanvas, 0, 0);
    const im = ctx.getImageData(0, 0, w, h);
    const d = im.data;

    // Sample perimeter median brightness as paper / background key
    const bgVals = [];
    for (let x = 0; x < w; x++) {
      for (const y of [0, h - 1]) {
        const k = (y * w + x) * 4;
        if (d[k + 3] > 20) bgVals.push((d[k] + d[k + 1] + d[k + 2]) / 3);
      }
    }
    bgVals.sort((a, b) => a - b);
    const bgL = bgVals.length ? bgVals[Math.floor(bgVals.length * 0.5)] : 240;
    const isLightBg = bgL >= 118;

    let minX = w,
      minY = h,
      maxX = 0,
      maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        if (d[k + 3] < 10) continue;
        const r = d[k],
          g = d[k + 1],
          b = d[k + 2];
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        let alpha = 0;
        if (mode === 'signature') {
          const dist = isLightBg ? Math.max(0, bgL - l) : Math.max(0, l - bgL);
          const norm = Math.max(0, Math.min(1, (dist - 18) / 68));
          alpha = Math.round(norm * 255);
          if (alpha > 15 && isLightBg) {
            // Deepen dark ink strokes subtly for clean transparency
            const f = 0.85;
            d[k] = Math.round(r * f);
            d[k + 1] = Math.round(g * f);
            d[k + 2] = Math.round(b * f);
          }
        } else {
          // Stamp / seal preserves both dark strokes AND chromatic ink (red/blue/gold seals)
          const lDist = isLightBg ? Math.max(0, bgL - l) : Math.max(0, l - bgL);
          const signal = Math.max(lDist, chroma * 1.15);
          const norm = Math.max(0, Math.min(1, (signal - 18) / 56));
          alpha = Math.round(norm * 255);
        }
        d[k + 3] = Math.min(d[k + 3], alpha);
        if (d[k + 3] > 28) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    ctx.putImageData(im, 0, 0);

    if (maxX > minX + 4 && maxY > minY + 4) {
      const pad = 4;
      const cx0 = Math.max(0, minX - pad);
      const cy0 = Math.max(0, minY - pad);
      const cw = Math.min(w - cx0, maxX - minX + pad * 2);
      const ch = Math.min(h - cy0, maxY - minY + pad * 2);
      const trim = document.createElement('canvas');
      trim.width = cw;
      trim.height = ch;
      trim.getContext('2d').drawImage(out, cx0, cy0, cw, ch, 0, 0, cw, ch);
      return trim;
    }
    return out;
  }

  async function copyCanvasToClipboard(cv, label) {
    try {
      const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
      if (blob && navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast(`${label} copied cleanly to clipboard (transparent PNG).`);
        return blob;
      }
    } catch (_) {}
    showToast(`${label} extracted & saved inside Photorium Marks Bank.`);
    return await new Promise((res) => cv.toBlob(res, 'image/png'));
  }

  async function setBlobAsExportWatermark(blob, label) {
    if (!blob) return;
    try {
      const fd = new FormData();
      fd.append('file', blob, `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
      const r = await fetch('/watermark', { method: 'POST', body: blob });
      if (r.ok) {
        if (typeof XD !== 'undefined') {
          XD.wm = 1;
          XD.type = 'image';
          try { localStorage.setItem('studio.export', JSON.stringify(XD)); } catch (_) {}
        }
        if (typeof xsync === 'function') xsync();
        if (typeof xloadWM === 'function') await xloadWM();
        showToast(`${label} set as active Export Watermark.`);
      }
    } catch (_) {
      showToast('Could not upload watermark to server.');
    }
  }

  function addSmartOverlayDecal(overlayObj) {
    if (typeof V === 'undefined') return;
    if (!Array.isArray(V.smartOverlays)) V.smartOverlays = [];
    V.smartOverlays = V.smartOverlays.concat([overlayObj]);
    if (typeof window.draw === 'function') window.draw();
    if (typeof window.push === 'function') window.push();
  }

  async function eraseRegionBehindBox(boxNorm) {
    if (!boxNorm || typeof curId === 'undefined' || !curId) return false;
    try {
      const prev = Array.isArray(V.erases)
        ? V.erases.map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h, patchDataUrl: x.patchDataUrl }))
        : [];
      const polyPts =
        ssMode === 'lasso' && Array.isArray(ssNormPoly) && ssNormPoly.length >= 3
          ? ssNormPoly.map((pt) => (Array.isArray(pt) ? { x: pt[0], y: pt[1] } : pt))
          : [
              { x: boxNorm.x, y: boxNorm.y },
              { x: boxNorm.x + boxNorm.w, y: boxNorm.y },
              { x: boxNorm.x + boxNorm.w, y: boxNorm.y + boxNorm.h },
              { x: boxNorm.x, y: boxNorm.y + boxNorm.h },
            ];
      // Build clean binary white-on-black mask PNG matching selection region
      const mw = 512, mh = 512;
      const mCvs = document.createElement('canvas');
      mCvs.width = mw; mCvs.height = mh;
      const mx = mCvs.getContext('2d');
      mx.fillStyle = '#000000';
      mx.fillRect(0, 0, mw, mh);
      mx.fillStyle = '#FFFFFF';
      mx.beginPath();
      polyPts.forEach((pt, idx) => {
        if (idx === 0) mx.moveTo(pt.x * mw, pt.y * mh);
        else mx.lineTo(pt.x * mw, pt.y * mh);
      });
      mx.closePath();
      mx.fill();

      const engApi = window.sgAiEngine;
      if (engApi) {
        const chk = engApi.ensureReady('smart_select', { toolName: 'Smart Selection Erase', allowBuiltinFallback: true });
        if (!chk.ok) return false;
      }
      const engPayload = engApi ? engApi.getRequestPayload('smart_select') : {
        engine: 'builtin',
        cloudOptIn: !!(typeof AICFG !== 'undefined' && AICFG.cloudOptIn),
      };

      const res = await fetch('/api/ai/object-erase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({
          photoId: curId,
          mode: 'object',
          maskPngDataUrl: mCvs.toDataURL('image/png'),
          lassoPoints: polyPts,
          box: boxNorm,
          previousErases: prev,
        }, engPayload)),
      });
      const j = await res.json().catch(() => ({}));
      const patchUrl = j.patchPngDataUrl || j.patchDataUrl;
      if (res.ok && patchUrl) {
        const count = (Array.isArray(V.erases) ? V.erases.length : 0) + 1;
        V.erases = (Array.isArray(V.erases) ? V.erases : []).concat([
          {
            id: 'er_ss_' + Date.now(),
            label: `Smart Erase #${count}`,
            mode: 'object',
            x: j.box.x,
            y: j.box.y,
            w: j.box.w,
            h: j.box.h,
            patchDataUrl: patchUrl,
          },
        ]);
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
        return true;
      }
      const errMsg = j.error || `Object erase failed (HTTP ${res.status})`;
      showToast(errMsg);
      if ((j.needsApiKey || j.needsOptIn || j.needsLocalAi) && typeof window.sgShowAiRequirementDialog === 'function') {
        window.sgShowAiRequirementDialog({
          requiredEngine: j.requiredEngine || 'AI Engine',
          toolName: 'Smart Selection Erase',
          needsOptIn: !!j.needsOptIn,
          message: errMsg,
        });
      }
    } catch (err) {
      showToast('Smart Selection erase failed: ' + (err?.message || err));
    }
    return false;
  }

  function ensureBar() {
    if (barEl) return barEl;
    barEl = document.createElement('div');
    barEl.id = 'sg-ss-bar';
    barEl.hidden = true;
    barEl.innerHTML = `
      <span class="sg-ss-title">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8" stroke-dasharray="4 3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
        Smart Selection
      </span>
      <button type="button" class="sg-ss-btn on" data-ss-mode="lasso">Circle / Lasso</button>
      <button type="button" class="sg-ss-btn" data-ss-mode="box">Box Area</button>
      ${lastPasteBufferUrl ? '<button type="button" class="sg-ss-btn" id="sg-ss-paste-btn">Paste Cutout</button>' : ''}
      <button type="button" class="sg-ss-btn" id="sg-ss-clear">Clear</button>
      <button type="button" class="sg-ss-btn" id="sg-ss-done">Done <span class="sg-ss-kbd">Esc</span></button>
      <span class="sg-ss-hint" id="sg-ss-hint">Circle or drag around text, signatures, stamps, or subjects.</span>
    `;
    document.body.appendChild(barEl);

    barEl.querySelectorAll('[data-ss-mode]').forEach((b) => {
      b.onclick = () => {
        ssMode = b.dataset.ssMode;
        syncBar();
      };
    });
    barEl.querySelector('#sg-ss-clear').onclick = () => clearSelection(true);
    barEl.querySelector('#sg-ss-done').onclick = () => setSmartSelectActive(false);
    return barEl;
  }

  function syncBar() {
    if (!barEl) return;
    barEl.querySelectorAll('[data-ss-mode]').forEach((b) => {
      b.classList.toggle('on', b.dataset.ssMode === ssMode);
    });
    const pasteBtn = barEl.querySelector('#sg-ss-paste-btn');
    if (pasteBtn) {
      pasteBtn.onclick = () => pasteBufferedCutout();
    }
  }

  function ensureMenu() {
    if (menuEl) return menuEl;
    menuEl = document.createElement('div');
    menuEl.id = 'sg-ss-menu';
    menuEl.hidden = true;
    document.body.appendChild(menuEl);
    return menuEl;
  }

  function positionMenuNearSelection() {
    if (!menuEl || !ssBoxView) return;
    const cEl = document.getElementById('c');
    if (!cEl) return;
    const cb = cEl.getBoundingClientRect();
    const selLeft = cb.left + ssBoxView.x;
    const selTop = cb.top + ssBoxView.y;
    const selRight = selLeft + ssBoxView.w;
    const selBottom = selTop + ssBoxView.h;

    const mw = Math.min(358, window.innerWidth - 16);
    menuEl.style.width = mw + 'px';
    const mh = Math.min(440, window.innerHeight - 90);

    let left = selLeft + ssBoxView.w * 0.5 - mw * 0.5;
    left = Math.max(8, Math.min(window.innerWidth - mw - 8, left));

    const topClear = Math.ceil(document.getElementById('top')?.getBoundingClientRect()?.bottom || 54) + 12;
    let top = Math.max(topClear, selBottom + 12);
    if (top + mh > window.innerHeight - 16) {
      top = Math.max(topClear, selTop - mh - 12);
    }
    if (top + mh > window.innerHeight - 12) {
      top = Math.max(topClear, window.innerHeight - mh - 12);
    }
    menuEl.style.left = Math.round(left) + 'px';
    menuEl.style.top = Math.round(top) + 'px';
  }

  function pasteBufferedCutout(explicitUrl) {
    const url = explicitUrl || lastPasteBufferUrl;
    if (!url || !ssNormBox) {
      if (!url) return showToast('Copy or extract a selection first.');
    }
    const targetBox = ssNormBox
      ? {
          x: Math.min(0.8, ssNormBox.x + Math.min(0.06, ssNormBox.w * 0.18)),
          y: Math.min(0.8, ssNormBox.y + Math.min(0.06, ssNormBox.h * 0.18)),
          w: ssNormBox.w,
          h: ssNormBox.h,
        }
      : { x: 0.35, y: 0.35, w: 0.28, h: 0.28 };
    addSmartOverlayDecal({
      id: 'ov_paste_' + Date.now(),
      kind: 'image',
      label: 'Pasted Cutout',
      dataUrl: url,
      x: targetBox.x,
      y: targetBox.y,
      w: targetBox.w,
      h: targetBox.h,
      opacity: 1,
    });
    showToast('Pasted non-destructive cutout layer onto photo (Ctrl+Z to Undo).');
  }

  function renderMenu() {
    ensureMenu();
    if (!ssHasSelection || !ssBoxView) {
      menuEl.hidden = true;
      return;
    }

    const cropCv = captureSelectedRegionCanvas(ssMode === 'lasso');
    const dimsText = cropCv ? `${cropCv.width} × ${cropCv.height} px` : `${Math.round(ssBoxView.w)} × ${Math.round(ssBoxView.h)} px`;
    const typeLabelMap = {
      signature: 'Signature / Stroke',
      text: 'Text Region',
      stamp: 'Stamp / Seal / Mark',
      subject: 'Selected Subject',
      scene: 'Scene Area',
    };
    const det = ssAnalysis?.detectedType || ssDetectedType || 'subject';
    const overlaysCount = (typeof V !== 'undefined' && Array.isArray(V.smartOverlays)) ? V.smartOverlays.length : 0;

    let bodyHtml = '';
    if (ssSubView === 'actions') {
      const actions = [
        {
          id: 'edit-text',
          title: 'Edit / Replace Text',
          desc: 'Inpaint original & type clean replacement text',
          rec: det === 'text',
        },
        {
          id: 'copy-sig',
          title: 'Copy Signature',
          desc: 'Extract crisp transparent ink to clipboard & bank',
          rec: det === 'signature',
        },
        {
          id: 'copy-stamp',
          title: 'Copy Stamp / Seal',
          desc: 'Isolate badge or mark cleanly without background',
          rec: det === 'stamp',
        },
        {
          id: 'ask-ai',
          title: 'Ask In-App AI',
          desc: 'Send selection to Photorium AI for analysis or edits',
          rec: det === 'subject' || det === 'scene',
        },
        {
          id: 'crop-sel',
          title: 'Crop to Selection',
          desc: 'Frame photo non-destructively to selected area',
          rec: false,
        },
        {
          id: 'dup-layer',
          title: 'Duplicate Cutout Layer',
          desc: 'Clone selection as non-destructive overlay layer',
          rec: false,
        },
        {
          id: 'copy-sel',
          title: 'Copy Selection',
          desc: 'Copy cropped PNG to clipboard & Photorium buffer',
          rec: false,
        },
        {
          id: 'marks-bank',
          title: 'Saved Marks & Save Cutout',
          desc: 'View extracted signatures/stamps or save to Library',
          rec: false,
        },
      ];
      bodyHtml = `<div class="sg-ss-grid">${actions
        .map(
          (a) => `<button type="button" class="sg-ss-act ${a.rec ? 'recommended' : ''}" data-ss-act="${a.id}">
            <b>${esc(a.title)}</b>
            <span>${esc(a.desc)}</span>
          </button>`
        )
        .join('')}</div>`;
    } else if (ssSubView === 'text') {
      const bgDef = ssAnalysis?.bgColor || '#f8fafc';
      const inkDef = ssAnalysis?.inkColor || '#111827';
      bodyHtml = `
        <div class="sg-ss-subpanel">
          <div class="sg-ss-row" style="justify-content:space-between">
            <b>Edit / Replace Text in Selection</b>
            <button type="button" class="sg-ss-btn" data-ss-back>Back</button>
          </div>
          <input type="text" id="sg-ss-txt-val" class="sg-ss-input" placeholder="Enter replacement text..." autocomplete="off">
          <div class="sg-ss-row">
            <select id="sg-ss-txt-font" class="sg-ss-select" style="flex:1">
              <option value="sans">Clean Sans</option>
              <option value="serif">Editorial Serif</option>
              <option value="mono">Monospace</option>
              <option value="script">Signature Script</option>
            </select>
            <select id="sg-ss-txt-bg" class="sg-ss-select" style="flex:1">
              <option value="erase">Clean AI Inpaint Behind</option>
              <option value="solid">Solid Match Fill</option>
              <option value="none">Overlay Only</option>
            </select>
          </div>
          <div class="sg-ss-row">
            <label style="font-size:11px;display:flex;align-items:center;gap:5px">Ink <input type="color" id="sg-ss-txt-col" value="${esc(inkDef)}"></label>
            <label style="font-size:11px;display:flex;align-items:center;gap:5px">Fill <input type="color" id="sg-ss-txt-fill" value="${esc(bgDef)}"></label>
            <span style="flex:1"></span>
            <button type="button" class="sg-ss-btn pri" id="sg-ss-txt-apply">Apply Replacement</button>
          </div>
        </div>
      `;
    } else if (ssSubView === 'ai') {
      const aiSummary = ssAnalysis?.summary || 'Ready to analyze selected region exposure, sharpness, and tone.';
      const tweaks = ssAnalysis?.suggestedTweaks || {};
      const hasTweaks = Object.keys(tweaks).length > 0;
      bodyHtml = `
        <div class="sg-ss-subpanel">
          <div class="sg-ss-row" style="justify-content:space-between">
            <b>AI Region Analysis &amp; Chat</b>
            <button type="button" class="sg-ss-btn" data-ss-back>Back</button>
          </div>
          <div class="sg-ss-ai-ans" id="sg-ss-ai-out">${esc(aiSummary)}</div>
          <textarea id="sg-ss-ai-q" class="sg-ss-textarea" rows="2" placeholder="Ask AI about this region or request an edit (e.g. brighten face shadows, erase distraction)..."></textarea>
          <div class="sg-ss-row">
            <button type="button" class="sg-ss-btn pri" id="sg-ss-ai-send">Ask Photorium AI</button>
            <button type="button" class="sg-ss-btn" id="sg-ss-ai-chat">Open in AI Chat</button>
            ${hasTweaks ? '<button type="button" class="sg-ss-btn" id="sg-ss-ai-apply-rx">Apply AI Tweaks</button>' : ''}
            <button type="button" class="sg-ss-btn" id="sg-ss-ai-erase">Erase Selected</button>
          </div>
        </div>
      `;
    } else if (ssSubView === 'marks') {
      const marks = getStoredMarks();
      bodyHtml = `
        <div class="sg-ss-subpanel">
          <div class="sg-ss-row" style="justify-content:space-between">
            <b>Extracted Marks Bank (${marks.length})</b>
            <button type="button" class="sg-ss-btn" data-ss-back>Back</button>
          </div>
          <div class="sg-ss-row">
            <button type="button" class="sg-ss-btn pri" id="sg-ss-save-lib">Save Cutout to Library</button>
            ${lastPasteBufferUrl ? '<button type="button" class="sg-ss-btn" id="sg-ss-paste-now">Paste Cutout Layer</button>' : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto">
            ${
              marks.length
                ? marks
                    .map(
                      (m) => `<div class="sg-ss-mark-item" data-mk-id="${esc(m.id)}">
                        <img class="sg-ss-mark-prev" src="${m.dataUrl}" alt="${esc(m.kind)}">
                        <div style="flex:1;min-width:0">
                          <div style="font-size:11.5px;font-weight:600;text-transform:capitalize">${esc(m.kind)}</div>
                          <div class="sg-ss-dims">${m.width}×${m.height}</div>
                        </div>
                        <button type="button" class="sg-ss-btn" data-mk-use="paste">Paste</button>
                        <button type="button" class="sg-ss-btn" data-mk-use="wm">Watermark</button>
                        <button type="button" class="sg-ss-btn" data-mk-use="del" title="Remove">×</button>
                      </div>`
                    )
                    .join('')
                : '<div class="sg-ss-hint">Use Copy Signature or Copy Stamp to store reusable transparent marks here.</div>'
            }
          </div>
        </div>
      `;
    }

    menuEl.innerHTML = `
      <div class="sg-ss-menu-hdr">
        <div class="sg-ss-menu-meta">
          ${ssCropUrl ? `<img class="sg-ss-thumb" src="${ssCropUrl}" alt="Selected area">` : ''}
          <div>
            <div class="sg-ss-det">${esc(typeLabelMap[det] || 'Smart Selection')}</div>
            <div class="sg-ss-dims">${esc(dimsText)}</div>
          </div>
        </div>
        <button type="button" class="sg-ss-btn" id="sg-ss-menu-reselect" title="Clear & draw new selection">Reselect</button>
      </div>
      <div id="sg-ss-sel-eng-bar" style="margin-bottom:8px"></div>
      ${bodyHtml}
      ${
        overlaysCount > 0
          ? `<div class="sg-ss-decal-bar">
              <span>${overlaysCount} non-destructive overlay(s) on photo</span>
              <button type="button" class="sg-ss-btn" id="sg-ss-undo-overlay">Remove Last</button>
            </div>`
          : ''
      }
    `;

    if (window.sgAiEngine && typeof window.sgAiEngine.mount === 'function') {
      window.sgAiEngine.mount(menuEl.querySelector('#sg-ss-sel-eng-bar'), 'smart_select', { compact: true });
    }
    menuEl.hidden = false;
    positionMenuNearSelection();

    menuEl.querySelector('#sg-ss-menu-reselect')?.addEventListener('click', () => clearSelection(true));
    menuEl.querySelector('#sg-ss-undo-overlay')?.addEventListener('click', () => {
      if (typeof V !== 'undefined' && Array.isArray(V.smartOverlays) && V.smartOverlays.length) {
        V.smartOverlays = V.smartOverlays.slice(0, -1);
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
        renderMenu();
      }
    });
    menuEl.querySelectorAll('[data-ss-back]').forEach((b) => {
      b.onclick = () => {
        ssSubView = 'actions';
        renderMenu();
      };
    });

    menuEl.querySelectorAll('[data-ss-act]').forEach((b) => {
      b.onclick = () => handleAction(b.dataset.ssAct);
    });

    // Bind Text Replacement subview
    menuEl.querySelector('#sg-ss-txt-apply')?.addEventListener('click', async () => {
      const txt = (menuEl.querySelector('#sg-ss-txt-val')?.value || '').trim();
      const font = menuEl.querySelector('#sg-ss-txt-font')?.value || 'sans';
      const bgMode = menuEl.querySelector('#sg-ss-txt-bg')?.value || 'erase';
      const color = menuEl.querySelector('#sg-ss-txt-col')?.value || '#111827';
      const bgColor = menuEl.querySelector('#sg-ss-txt-fill')?.value || '#ffffff';
      if (!ssNormBox) return showToast('Open a photo in Develop first.');
      if (!txt) return showToast('Enter replacement text first.');

      const btn = menuEl.querySelector('#sg-ss-txt-apply');
      btn.disabled = true;
      btn.textContent = 'Applying...';
      try {
        if (bgMode === 'erase') {
          await eraseRegionBehindBox(ssNormBox);
        }
        addSmartOverlayDecal({
          id: 'ov_txt_' + Date.now(),
          kind: 'text',
          text: txt,
          font,
          weight: '700',
          color,
          bgMode,
          bgColor,
          x: ssNormBox.x,
          y: ssNormBox.y,
          w: ssNormBox.w,
          h: ssNormBox.h,
        });
        showToast(`Replaced text cleanly with "${txt}" (non-destructive).`);
        clearSelection(false);
        setSmartSelectActive(false);
      } finally {
        btn.disabled = false;
      }
    });

    // Bind AI subview
    menuEl.querySelector('#sg-ss-ai-send')?.addEventListener('click', async () => {
      const qEl = menuEl.querySelector('#sg-ss-ai-q');
      const outEl = menuEl.querySelector('#sg-ss-ai-out');
      const prompt = (qEl?.value || '').trim();
      const sendBtn = menuEl.querySelector('#sg-ss-ai-send');
      const engApi = window.sgAiEngine;
      if (engApi) {
        const chk = engApi.ensureReady('smart_select', {
          toolName: 'Smart Selection AI',
          allowBuiltinFallback: true,
          onUseBuiltin: () => sendBtn.click(),
          onRetry: () => sendBtn.click(),
        });
        if (!chk.ok) return;
      }
      const engPayload = engApi ? engApi.getRequestPayload('smart_select') : {
        engine: 'builtin',
        backend: typeof AICFG !== 'undefined' ? AICFG.backend : 'keyword',
        cloudOptIn: typeof AICFG !== 'undefined' ? !!AICFG.cloudOptIn : false,
      };
      sendBtn.disabled = true;
      sendBtn.textContent = 'Analyzing...';
      try {
        const res = await fetch('/api/ai/analyze-region', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({
            photoId: typeof curId !== 'undefined' ? curId : undefined,
            box: ssNormBox,
            imageDataUrl: ssCropUrl,
            mode: 'ask',
            prompt,
            backend: engPayload.engine === 'builtin' ? 'keyword' : engPayload.engine,
          }, engPayload)),
        });
        const j = await res.json();
        if (res.ok && j.summary) {
          ssAnalysis = j;
          if (outEl) outEl.textContent = j.summary;
        } else {
          if (outEl) outEl.textContent = j.error || 'Could not analyze selection.';
        }
      } catch (err) {
        if (outEl) outEl.textContent = 'AI request error: ' + (err?.message || err);
      } finally {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Ask Photorium AI';
      }
    });

    menuEl.querySelector('#sg-ss-ai-chat')?.addEventListener('click', () => {
      const promptText =
        (menuEl.querySelector('#sg-ss-ai-q')?.value || '').trim() ||
        `Analyze the selected ${det} region (${dimsText}) and suggest targeted lighting or color edits.`;
      const cmdEl = document.getElementById('cmd');
      if (cmdEl && cmdEl.classList.contains('closed')) {
        cmdEl.classList.remove('closed');
        document.getElementById('cmtog')?.classList.add('on');
      }
      const cmiEl = document.getElementById('cmi');
      if (cmiEl) {
        window.__SG_REGION_PREVIEW__ = ssCropUrl;
        cmiEl.value = promptText;
        cmiEl.focus();
      }
      showToast('Selection sent to Docked AI Chat.');
    });

    menuEl.querySelector('#sg-ss-ai-apply-rx')?.addEventListener('click', () => {
      const tw = ssAnalysis?.suggestedTweaks;
      if (!tw || typeof V === 'undefined') return;
      for (const [k, delta] of Object.entries(tw)) {
        if (typeof V[k] === 'number') {
          V[k] = Math.max(-2, Math.min(2, V[k] + Number(delta)));
        }
      }
      if (typeof sync === 'function') sync();
      if (typeof window.draw === 'function') window.draw();
      if (typeof window.push === 'function') window.push();
      showToast('Applied AI-recommended tone & clarity tweaks.');
    });

    menuEl.querySelector('#sg-ss-ai-erase')?.addEventListener('click', async () => {
      if (!ssNormBox) return;
      const ok = await eraseRegionBehindBox(ssNormBox);
      if (ok) {
        if (typeof window.push === 'function') window.push();
        showToast('Erased selected area cleanly.');
        clearSelection(false);
        setSmartSelectActive(false);
      }
    });

    // Bind Marks Bank subview
    menuEl.querySelector('#sg-ss-save-lib')?.addEventListener('click', async () => {
      const cv = captureSelectedRegionCanvas(ssMode === 'lasso');
      if (!cv) return;
      try {
        const res = await fetch('/api/compose/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: cv.toDataURL('image/png'),
            filename: `Cutout-${Date.now()}.png`,
            keywords: 'smart-selection, cutout',
          }),
        });
        const j = await res.json();
        if (res.ok) {
          if (typeof refresh === 'function') await refresh();
          showToast(`Saved cutout "${j.filename}" to Library.`);
        }
      } catch (_) {
        showToast('Failed saving cutout to Library.');
      }
    });

    menuEl.querySelector('#sg-ss-paste-now')?.addEventListener('click', () => {
      pasteBufferedCutout();
    });

    menuEl.querySelectorAll('.sg-ss-mark-item').forEach((row) => {
      const id = row.dataset.mkId;
      const mark = getStoredMarks().find((x) => x.id === id);
      if (!mark) return;
      row.querySelector('[data-mk-use="paste"]')?.addEventListener('click', () => {
        pasteBufferedCutout(mark.dataUrl);
      });
      row.querySelector('[data-mk-use="wm"]')?.addEventListener('click', async () => {
        const blob = await fetch(mark.dataUrl).then((r) => r.blob());
        await setBlobAsExportWatermark(blob, mark.kind);
      });
      row.querySelector('[data-mk-use="del"]')?.addEventListener('click', () => {
        removeStoredMark(id);
        renderMenu();
      });
    });
  }

  async function handleAction(actId) {
    const cv = captureSelectedRegionCanvas(ssMode === 'lasso');
    if (!cv) return;

    if (actId === 'edit-text') {
      ssSubView = 'text';
      renderMenu();
      setTimeout(() => menuEl?.querySelector('#sg-ss-txt-val')?.focus(), 20);
      return;
    }

    if (actId === 'ask-ai') {
      ssSubView = 'ai';
      renderMenu();
      return;
    }

    if (actId === 'marks-bank') {
      ssSubView = 'marks';
      renderMenu();
      return;
    }

    if (actId === 'copy-sig' || actId === 'copy-stamp') {
      const kind = actId === 'copy-sig' ? 'signature' : 'stamp';
      const extracted = extractTransparentMarkCanvas(cv, kind);
      const dataUrl = extracted.toDataURL('image/png');
      lastPasteBufferUrl = dataUrl;
      saveStoredMark(kind, dataUrl, extracted.width, extracted.height);
      const blob = await copyCanvasToClipboard(extracted, kind === 'signature' ? 'Signature' : 'Stamp / Mark');
      // Also open Marks Bank so user immediately sees it + Paste / Watermark options
      ssSubView = 'marks';
      renderMenu();
      // Keep blob ready in clipboard & bank
      void blob;
      return;
    }

    if (actId === 'copy-sel') {
      const dataUrl = cv.toDataURL('image/png');
      lastPasteBufferUrl = dataUrl;
      await copyCanvasToClipboard(cv, 'Selected region');
      syncBar();
      return;
    }

    if (actId === 'dup-layer') {
      const dataUrl = cv.toDataURL('image/png');
      lastPasteBufferUrl = dataUrl;
      pasteBufferedCutout(dataUrl);
      renderMenu();
      return;
    }

    if (actId === 'crop-sel') {
      if (typeof V === 'undefined' || !ssNormBox) return showToast('Open a photo in Develop first.');
      const left = Math.max(0, Math.min(0.49, ssNormBox.x));
      const top = Math.max(0, Math.min(0.49, ssNormBox.y));
      const right = Math.max(0, Math.min(0.49, 1 - (ssNormBox.x + ssNormBox.w)));
      const bottom = Math.max(0, Math.min(0.49, 1 - (ssNormBox.y + ssNormBox.h)));
      if (left + right < 0.92 && top + bottom < 0.92) {
        V.cl = left;
        V.cr = right;
        V.ct = top;
        V.cb = bottom;
        if (typeof sync === 'function') sync();
        if (typeof window.draw === 'function') window.draw();
        if (typeof window.push === 'function') window.push();
        showToast('Cropped photo to Smart Selection.');
        clearSelection(false);
        setSmartSelectActive(false);
      } else {
        showToast('Selection is too narrow to crop cleanly.');
      }
    }
  }

  async function finalizeSelection() {
    if (!ssBoxView || ssBoxView.w < 10 || ssBoxView.h < 10) {
      clearSelection(true);
      return;
    }
    ssHasSelection = true;
    ssSubView = 'actions';

    // Convert viewport selection box into normalized source coordinates
    const cEl = document.getElementById('c');
    if (cEl && typeof window.ap === 'function') {
      const b = cEl.getBoundingClientRect();
      const fakeEv = (vx, vy) => ({ clientX: b.left + vx, clientY: b.top + vy });
      const tl = window.ap(fakeEv(ssBoxView.x, ssBoxView.y));
      const br = window.ap(fakeEv(ssBoxView.x + ssBoxView.w, ssBoxView.y + ssBoxView.h));
      const minU = Math.max(0, Math.min(tl[0], br[0]));
      const minV = Math.max(0, Math.min(tl[1], br[1]));
      const maxU = Math.min(1, Math.max(tl[0], br[0]));
      const maxV = Math.min(1, Math.max(tl[1], br[1]));
      ssNormBox = { x: minU, y: minV, w: Math.max(0.01, maxU - minU), h: Math.max(0.01, maxV - minV) };
    } else {
      ssNormBox = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    }

    const cropCv = captureSelectedRegionCanvas(ssMode === 'lasso');
    if (cropCv) {
      // Scale thumbnail if needed <= 480px
      const scale = Math.min(1, 480 / Math.max(cropCv.width, cropCv.height));
      const sm = document.createElement('canvas');
      sm.width = Math.max(1, Math.round(cropCv.width * scale));
      sm.height = Math.max(1, Math.round(cropCv.height * scale));
      sm.getContext('2d').drawImage(cropCv, 0, 0, sm.width, sm.height);
      ssCropUrl = sm.toDataURL('image/png');
      ssAnalysis = analyzeSelectionHeuristic(sm);
      ssDetectedType = ssAnalysis.detectedType;
    }

    drawSelectionOverlay();
    renderMenu();

    // Refine classification via /api/ai/analyze-region asynchronously
    if (ssCropUrl) {
      try {
        const engApi = window.sgAiEngine;
        const ev = engApi ? engApi.evaluate('smart_select') : null;
        const engPayload = (engApi && ev && ev.canRun) ? engApi.getRequestPayload('smart_select') : { engine: 'builtin' };
        const res = await fetch('/api/ai/analyze-region', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.assign({
            photoId: typeof curId !== 'undefined' ? curId : undefined,
            box: ssNormBox,
            imageDataUrl: ssCropUrl,
            mode: 'inspect',
          }, engPayload)),
        });
        const j = await res.json();
        if (res.ok && j.detectedType && ssHasSelection) {
          ssAnalysis = { ...ssAnalysis, ...j };
          ssDetectedType = j.detectedType;
          renderMenu();
        }
      } catch (_) {}
    }
  }

  function clearSelection(redraw) {
    ssDrawing = false;
    ssHasSelection = false;
    ssViewPts = [];
    ssBoxView = null;
    ssNormPoly = [];
    ssNormBox = null;
    ssCropUrl = '';
    ssAnalysis = null;
    ssSubView = 'actions';
    if (menuEl) menuEl.hidden = true;
    if (redraw) drawSelectionOverlay();
  }

  async function setSmartSelectActive(on) {
    if (on && (typeof loaded === 'undefined' || !loaded)) {
      if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length && typeof openPhoto === 'function') {
        const tid = (typeof selId !== 'undefined' && selId) || PH[0].id;
        if (tid) await openPhoto(tid);
      }
      if (typeof loaded === 'undefined' || !loaded) {
        showToast('Open or import a photo in Develop first to use Smart Selection.');
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = 'Import or open a photo first to use Smart Selection.';
        return;
      }
    }
    if (on && document.body.dataset.m !== 'dev' && typeof setMod === 'function') {
      setMod('dev');
    }
    ssActive = !!on;
    ensureOverlays();
    ensureBar();
    barEl.hidden = !ssActive;
    const cEl = document.getElementById('c');
    if (cEl) cEl.style.cursor = ssActive ? 'crosshair' : '';
    const b1 = document.getElementById('sg-smart-sel-btn');
    const b2 = document.getElementById('sg-m-smart-sel-btn');
    if (b1) {
      b1.classList.toggle('on', ssActive);
      b1.setAttribute('aria-pressed', ssActive ? 'true' : 'false');
    }
    if (b2) {
      b2.classList.toggle('on', ssActive);
      b2.setAttribute('aria-pressed', ssActive ? 'true' : 'false');
    }

    if (ssActive) {
      if (typeof window.sgObjectEraser?.isActive === 'function' && window.sgObjectEraser.isActive()) {
        window.sgObjectEraser.close();
      }
      if (typeof window.__sgCancelHealInteraction === 'function') window.__sgCancelHealInteraction();
      if (typeof window.__sgCancelMaskInteraction === 'function') window.__sgCancelMaskInteraction();
      const topRect = document.getElementById('top')?.getBoundingClientRect();
      barEl.style.top = (Math.ceil(topRect ? topRect.bottom : 54) + 12) + 'px';
      syncBar();
      startAnimLoop();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Smart Selection active — circle, lasso, or box-select any subject or sky.';
    } else {
      clearSelection(false);
      stopAnimLoop();
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'Smart Selection off.';
    }
    drawSelectionOverlay();
  }

  function wireCanvasAndLongPress() {
    const cEl = document.getElementById('c');
    if (!cEl || cEl.__sgSmartSelWired) return;
    cEl.__sgSmartSelWired = true;

    let boxOrigin = null;

    // Capture phase ensures Smart Selection intercepts cleanly even above Object Eraser / Mask handlers
    cEl.addEventListener(
      'pointerdown',
      (e) => {
        if (window.__SG_PINCHING__) return;
        const bfEl = document.getElementById('bf');
        if (bfEl && bfEl.checked) return;

        // Touch long-press detection (~480ms hold without movement) activates Smart Selection automatically
        if (!ssActive && e.pointerType === 'touch' && e.isPrimary && typeof loaded !== 'undefined' && loaded) {
          longPressStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
          clearTimeout(longPressTimer);
          longPressTimer = setTimeout(() => {
            if (!longPressStart || ssActive) return;
            ensureOverlays();
            if (holdRingEl) {
              holdRingEl.style.left = longPressStart.x + 'px';
              holdRingEl.style.top = longPressStart.y + 'px';
              holdRingEl.hidden = false;
              holdRingEl.classList.add('active');
              setTimeout(() => {
                if (holdRingEl) {
                  holdRingEl.classList.remove('active');
                  holdRingEl.hidden = true;
                }
              }, 420);
            }
            if (navigator.vibrate) try { navigator.vibrate(18); } catch (_) {}
            setSmartSelectActive(true);
            showToast('Smart Selection ready — circle or drag around any area.');
          }, 480);
        }

        if (!ssActive) return;
        if (e.button && e.button !== 0) return;
        e.preventDefault();
        e.stopImmediatePropagation();

        clearSelection(false);
        const b = cEl.getBoundingClientRect();
        const vx = Math.max(0, Math.min(b.width, e.clientX - b.left));
        const vy = Math.max(0, Math.min(b.height, e.clientY - b.top));
        ssDrawing = true;
        try { cEl.setPointerCapture(e.pointerId); } catch (_) {}

        if (ssMode === 'lasso') {
          ssViewPts = [[vx, vy]];
          ssBoxView = { x: vx, y: vy, w: 1, h: 1 };
        } else {
          boxOrigin = [vx, vy];
          ssBoxView = { x: vx, y: vy, w: 1, h: 1 };
        }
        drawSelectionOverlay();
      },
      true
    );

    window.addEventListener(
      'pointermove',
      (e) => {
        if (longPressStart && (Math.hypot(e.clientX - longPressStart.x, e.clientY - longPressStart.y) > 10)) {
          clearTimeout(longPressTimer);
          longPressStart = null;
        }
        if (!ssActive || !ssDrawing) return;
        const b = cEl.getBoundingClientRect();
        const vx = Math.max(0, Math.min(b.width, e.clientX - b.left));
        const vy = Math.max(0, Math.min(b.height, e.clientY - b.top));
        if (ssMode === 'lasso') {
          const last = ssViewPts[ssViewPts.length - 1];
          if (!last || Math.hypot(vx - last[0], vy - last[1]) >= 2.5) {
            ssViewPts.push([vx, vy]);
            ssBoxView = computeBoundsFromPoints(ssViewPts);
          }
        } else if (boxOrigin) {
          ssBoxView = {
            x: Math.min(boxOrigin[0], vx),
            y: Math.min(boxOrigin[1], vy),
            w: Math.max(2, Math.abs(vx - boxOrigin[0])),
            h: Math.max(2, Math.abs(vy - boxOrigin[1])),
          };
        }
      },
      true
    );

    window.addEventListener(
      'pointerup',
      () => {
        clearTimeout(longPressTimer);
        longPressStart = null;
        if (!ssActive || !ssDrawing) return;
        ssDrawing = false;
        boxOrigin = null;
        finalizeSelection();
      },
      true
    );

    cEl.addEventListener('pointercancel', () => {
      clearTimeout(longPressTimer);
      longPressStart = null;
    });
  }

  function injectTriggers() {
    const topDev = document.querySelector('#top .devonly');
    const erBtn = document.getElementById('sg-top-eraser-btn') || document.getElementById('sv');
    if (topDev && erBtn && !document.getElementById('sg-smart-sel-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'sg-smart-sel-btn';
      btn.title = 'Smart Selection: Circle / Lasso / Box + Text, Signature & AI (Shift+S)';
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-right:4px"><circle cx="12" cy="12" r="8" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>Select';
      btn.onclick = () => setSmartSelectActive(!ssActive);
      erBtn.after(btn);
    }

    // Mobile header / compact trigger button inside Develop top bar
    const mBar = document.querySelector('#top .devonly');
    if (mBar && !document.getElementById('sg-m-smart-sel-btn')) {
      const mb = document.createElement('button');
      mb.type = 'button';
      mb.id = 'sg-m-smart-sel-btn';
      mb.className = 'sg-mob-only';
      mb.title = 'Circle / Area Smart Selection';
      mb.textContent = 'Select';
      mb.onclick = () => setSmartSelectActive(!ssActive);
      mBar.appendChild(mb);
    }
  }

  function wireShortcuts() {
    if (window.__sgSmartShortcutsWired) return;
    window.__sgSmartShortcutsWired = true;
    if (typeof window.setMod === 'function' && !window.__sgSmartSetModWrapped) {
      window.__sgSmartSetModWrapped = true;
      const _prevSmartSetMod = window.setMod;
      window.setMod = function (m) {
        if (m !== 'dev' && ssActive) setSmartSelectActive(false);
        return _prevSmartSetMod.apply(this, arguments);
      };
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ssActive) {
        e.preventDefault();
        setSmartSelectActive(false);
        return;
      }
      const t = e.target;
      if (t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable)) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSmartSelectActive(!ssActive);
      }
    }, true);
  }

  function init() {
    ensureOverlays();
    installDrawAndExportHooks();
    injectTriggers();
    wireCanvasAndLongPress();
    wireShortcuts();

    window.addEventListener('resize', () => {
      if (barEl && !barEl.hidden) {
        const topRect = document.getElementById('top')?.getBoundingClientRect();
        barEl.style.top = (Math.ceil(topRect ? topRect.bottom : 54) + 12) + 'px';
      }
      drawDecalsOverlay();
      drawSelectionOverlay();
      if (ssHasSelection) positionMenuNearSelection();
    });
    document.getElementById('v')?.addEventListener(
      'scroll',
      () => {
        drawDecalsOverlay();
        drawSelectionOverlay();
        if (ssHasSelection) positionMenuNearSelection();
      },
      { passive: true }
    );
  }

  window.sgSmartSelect = {
    open(mode) {
      if (mode === 'box' || mode === 'lasso') ssMode = mode;
      setSmartSelectActive(true);
    },
    close() {
      setSmartSelectActive(false);
    },
    toggle() {
      setSmartSelectActive(!ssActive);
    },
    isActive: () => ssActive,
    getMarks: getStoredMarks,
    pasteLast: () => pasteBufferedCutout(),
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
