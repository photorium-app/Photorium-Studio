/* Time-Lapse Subject Lock & Smooth Video Generator (Daylight-to-Night Stabilized Video Studio) */
(() => {
  'use strict';

  const TL = {
    frames: [], // { id, name, taken, img, w, h, cx, cy, radius, tx, ty, scale, autoTx, autoTy, autoScale, thumbUrl }
    refIdx: 0,
    selIdx: 0,
    playing: false,
    playPos: 0,
    rafId: 0,
    lastTick: 0,
    lockScale: true,
    smoothMotion: true,
    showReticle: true,
    showBeforeRaw: false,
    featherPct: 24,
    kenBurnsPct: 3,
    holdSec: 1.0,
    fadeSec: 0.75,
    aspect: '16:9',
    resPreset: '1080p',
    fps: 30,
    mimeChoice: 'auto',
    recording: false,
  };

  let scratchCv = null;
  let featherCv = null;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    if (window.SG_STUDIO_PRO?.showToast) window.SG_STUDIO_PRO.showToast(msg);
  }

  function playSfx(kind) {
    if (window.SG_SOUND?.play) window.SG_SOUND.play(kind);
  }

  function detectSupportedVideoFormats() {
    if (typeof MediaRecorder === 'undefined') return [];
    const candidates = [
      { id: 'video/webm;codecs=vp9', label: 'WebM (VP9 High Quality)', ext: 'webm' },
      { id: 'video/webm;codecs=vp8', label: 'WebM (VP8 Compatible)', ext: 'webm' },
      { id: 'video/webm', label: 'WebM (Standard)', ext: 'webm' },
      { id: 'video/mp4;codecs=avc1.42E01E', label: 'MP4 (H.264)', ext: 'mp4' },
      { id: 'video/mp4', label: 'MP4 (Browser Native)', ext: 'mp4' },
    ];
    return candidates.filter((c) => {
      try {
        return typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.id);
      } catch (_) {
        return false;
      }
    });
  }

  // Analyze primary subject centroid (cx, cy) & effective radius via combined gradient + border-contrast saliency
  function analyzeSubjectMetrics(imgEl) {
    const N = 160;
    const w = imgEl.naturalWidth || imgEl.width || 1;
    const h = imgEl.naturalHeight || imgEl.height || 1;
    const scale = Math.min(N / w, N / h);
    const sw = Math.max(16, Math.round(w * scale));
    const sh = Math.max(16, Math.round(h * scale));

    const cv = document.createElement('canvas');
    cv.width = sw;
    cv.height = sh;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;

    // Mean border color for background-contrast saliency
    let bR = 0, bG = 0, bB = 0, bCnt = 0;
    const lum = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x;
        const p = i * 4;
        const r = data[p] / 255;
        const g = data[p + 1] / 255;
        const b = data[p + 2] / 255;
        lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (y < 4 || x < 4 || x >= sw - 4 || y >= sh - 4) {
          bR += r;
          bG += g;
          bB += b;
          bCnt++;
        }
      }
    }
    bR /= Math.max(1, bCnt);
    bG /= Math.max(1, bCnt);
    bB /= Math.max(1, bCnt);

    const sal = new Float32Array(sw * sh);
    let maxSal = 1e-4;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const i = y * sw + x;
        const gx = lum[i + 1] - lum[i - 1];
        const gy = lum[i + sw] - lum[i - sw];
        const grad = Math.sqrt(gx * gx + gy * gy);
        const p = i * 4;
        const dr = data[p] / 255 - bR;
        const dg = data[p + 1] / 255 - bG;
        const db = data[p + 2] / 255 - bB;
        const colDist = Math.sqrt(dr * dr + dg * dg + db * db);
        const xn = x / sw - 0.5;
        const yn = y / sh - 0.5;
        const prior = Math.exp(-((xn * xn) / 0.18 + (yn * yn) / 0.20));
        const val = (grad * 1.45 + colDist * 0.85) * (0.45 + 0.55 * prior);
        sal[i] = val;
        if (val > maxSal) maxSal = val;
      }
    }

    let sumW = 0, sumX = 0, sumY = 0;
    const thresh = maxSal * 0.28;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const v = sal[y * sw + x];
        if (v <= thresh) continue;
        const wgt = Math.pow(v / maxSal, 1.5);
        sumW += wgt;
        sumX += wgt * (x / sw);
        sumY += wgt * (y / sh);
      }
    }
    const cx = sumW > 1e-5 ? sumX / sumW : 0.5;
    const cy = sumW > 1e-5 ? sumY / sumW : 0.5;

    let varAcc = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const v = sal[y * sw + x];
        if (v <= thresh) continue;
        const wgt = Math.pow(v / maxSal, 1.5);
        const dx = x / sw - cx;
        const dy = y / sh - cy;
        varAcc += wgt * (dx * dx + dy * dy);
      }
    }
    const radius = sumW > 1e-5 ? clamp(Math.sqrt(varAcc / sumW), 0.11, 0.44) : 0.24;

    // Make small crisp thumbnail URL for timeline cards
    const th = document.createElement('canvas');
    th.width = 180;
    th.height = 112;
    const tctx = th.getContext('2d');
    const sc2 = Math.max(180 / w, 112 / h);
    tctx.drawImage(imgEl, (180 - w * sc2) / 2, (112 - h * sc2) / 2, w * sc2, h * sc2);

    return { cx, cy, radius, thumbUrl: th.toDataURL('image/jpeg', 0.78) };
  }

  function recomputeAutoAlignment(preserveManual = false) {
    if (!TL.frames.length) return;
    TL.refIdx = clamp(TL.refIdx, 0, TL.frames.length - 1);
    const ref = TL.frames[TL.refIdx];

    const rawTx = [];
    const rawTy = [];
    const rawSc = [];
    for (let i = 0; i < TL.frames.length; i++) {
      const fr = TL.frames[i];
      if (i === TL.refIdx) {
        rawTx.push(0);
        rawTy.push(0);
        rawSc.push(1);
      } else {
        const dx = clamp(ref.cx - fr.cx, -0.28, 0.28);
        const dy = clamp(ref.cy - fr.cy, -0.28, 0.28);
        const sc = TL.lockScale ? clamp(ref.radius / Math.max(0.08, fr.radius), 0.84, 1.24) : 1;
        rawTx.push(dx);
        rawTy.push(dy);
        rawSc.push(sc);
      }
    }

    for (let i = 0; i < TL.frames.length; i++) {
      const fr = TL.frames[i];
      let tx = rawTx[i];
      let ty = rawTy[i];
      let sc = rawSc[i];
      if (TL.smoothMotion && TL.frames.length >= 3 && i !== TL.refIdx) {
        const prev = Math.max(0, i - 1);
        const next = Math.min(TL.frames.length - 1, i + 1);
        tx = rawTx[prev] * 0.2 + rawTx[i] * 0.6 + rawTx[next] * 0.2;
        ty = rawTy[prev] * 0.2 + rawTy[i] * 0.6 + rawTy[next] * 0.2;
        sc = rawSc[prev] * 0.2 + rawSc[i] * 0.6 + rawSc[next] * 0.2;
      }
      fr.autoTx = tx;
      fr.autoTy = ty;
      fr.autoScale = sc;
      if (!preserveManual || fr.tx == null) {
        fr.tx = tx;
        fr.ty = ty;
        fr.scale = sc;
      }
    }
  }

  function getOutputDimensions(forExport = false) {
    const first = TL.frames[TL.refIdx] || TL.frames[0];
    const baseRatio = first ? first.w / Math.max(1, first.h) : 16 / 9;
    let ratio = baseRatio;
    if (TL.aspect === '16:9') ratio = 16 / 9;
    else if (TL.aspect === '9:16') ratio = 9 / 16;
    else if (TL.aspect === '4:5') ratio = 4 / 5;
    else if (TL.aspect === '1:1') ratio = 1;

    const longEdge = !forExport
      ? 720
      : TL.resPreset === '720p'
        ? 1280
        : TL.resPreset === '4k'
          ? 2560
          : 1920;

    let w, h;
    if (ratio >= 1) {
      w = longEdge;
      h = Math.round(longEdge / ratio);
    } else {
      h = longEdge;
      w = Math.round(longEdge * ratio);
    }
    // Even dimensions for clean video codecs
    return { width: w & ~1, height: h & ~1 };
  }

  function renderAlignedFrameLayer(targetCtx, fr, outW, outH, kenScale = 1, rawUnaligned = false) {
    if (!fr || !fr.img) return;
    const iw = fr.w;
    const ih = fr.h;
    const coverScale = Math.max(outW / iw, outH / ih);

    // 1. Paint soft atmospheric backdrop so shifted alignment edges never leave harsh black bars
    targetCtx.save();
    targetCtx.fillStyle = '#070a12';
    targetCtx.fillRect(0, 0, outW, outH);
    const bgScale = coverScale * 1.18;
    const bw = iw * bgScale;
    const bh = ih * bgScale;
    if ('filter' in targetCtx) targetCtx.filter = 'blur(26px) brightness(0.68) saturate(1.12)';
    targetCtx.drawImage(fr.img, (outW - bw) / 2, (outH - bh) / 2, bw, bh);
    if ('filter' in targetCtx) targetCtx.filter = 'none';
    targetCtx.restore();

    // 2. Render aligned subject foreground onto reusable scratch canvas with soft edge feathering
    if (!scratchCv) scratchCv = document.createElement('canvas');
    if (scratchCv.width !== outW || scratchCv.height !== outH) {
      scratchCv.width = outW;
      scratchCv.height = outH;
    }
    const sctx = scratchCv.getContext('2d');
    sctx.clearRect(0, 0, outW, outH);

    const txPx = rawUnaligned ? 0 : fr.tx * outW;
    const tyPx = rawUnaligned ? 0 : fr.ty * outH;
    const scAdj = (rawUnaligned ? 1 : fr.scale) * kenScale;
    const dw = iw * coverScale * scAdj;
    const dh = ih * coverScale * scAdj;
    const dx = (outW - dw) / 2 + txPx;
    const dy = (outH - dh) / 2 + tyPx;

    sctx.save();
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(fr.img, dx, dy, dw, dh);

    // Soft cosine perimeter feathering so frame edges blend organically into blurred backdrop
    const feather = clamp(TL.featherPct, 0, 50) / 100;
    if (!rawUnaligned && feather > 0.01) {
      if (!featherCv) featherCv = document.createElement('canvas');
      if (featherCv.width !== outW || featherCv.height !== outH) {
        featherCv.width = outW;
        featherCv.height = outH;
      }
      const fctx = featherCv.getContext('2d');
      fctx.clearRect(0, 0, outW, outH);
      const padX = Math.max(8, Math.round(outW * feather * 0.42));
      const padY = Math.max(8, Math.round(outH * feather * 0.42));
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, outW, outH);

      fctx.globalCompositeOperation = 'destination-in';
      const gxL = fctx.createLinearGradient(0, 0, padX, 0);
      gxL.addColorStop(0, 'rgba(0,0,0,0)');
      gxL.addColorStop(1, 'rgba(0,0,0,1)');
      fctx.fillStyle = gxL;
      fctx.fillRect(0, 0, padX, outH);

      const gxR = fctx.createLinearGradient(outW - padX, 0, outW, 0);
      gxR.addColorStop(0, 'rgba(0,0,0,1)');
      gxR.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = gxR;
      fctx.fillRect(outW - padX, 0, padX, outH);

      const gyT = fctx.createLinearGradient(0, 0, 0, padY);
      gyT.addColorStop(0, 'rgba(0,0,0,0)');
      gyT.addColorStop(1, 'rgba(0,0,0,1)');
      fctx.fillStyle = gyT;
      fctx.fillRect(0, 0, outW, padY);

      const gyB = fctx.createLinearGradient(0, outH - padY, 0, outH);
      gyB.addColorStop(0, 'rgba(0,0,0,1)');
      gyB.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = gyB;
      fctx.fillRect(0, outH - padY, outW, padY);
      fctx.globalCompositeOperation = 'source-over';

      sctx.globalCompositeOperation = 'destination-in';
      sctx.drawImage(featherCv, 0, 0);
      sctx.globalCompositeOperation = 'source-over';
    }
    sctx.restore();

    targetCtx.drawImage(scratchCv, 0, 0);
  }

  function getTotalTimelineSeconds() {
    const n = TL.frames.length;
    if (!n) return 0;
    if (n === 1) return Math.max(0.5, TL.holdSec);
    return n * TL.holdSec + (n - 1) * TL.fadeSec;
  }

  function renderTimelineAt(targetCanvas, timeSec, drawHudOverlay = false) {
    const ctx = targetCanvas.getContext('2d');
    const outW = targetCanvas.width;
    const outH = targetCanvas.height;
    ctx.clearRect(0, 0, outW, outH);

    if (!TL.frames.length) {
      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, outW, outH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Add 2+ photos of your subject (e.g. morning → sunset → night)', outW / 2, outH / 2 - 8);
      ctx.font = '400 12px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Subject Lock centers & stabilizes framing with soft edge feathering', outW / 2, outH / 2 + 16);
      ctx.textAlign = 'left';
      return;
    }

    const n = TL.frames.length;
    const stepDur = TL.holdSec + TL.fadeSec;
    const idxA = clamp(Math.floor(timeSec / stepDur), 0, n - 1);
    const localT = timeSec - idxA * stepDur;
    const kbAmt = TL.kenBurnsPct / 100;
    const kenA = 1 + kbAmt * (idxA / Math.max(1, n - 1));

    if (!renderTimelineAt._scratchB) {
      renderTimelineAt._scratchB = document.createElement('canvas');
    }
    const scratchB = renderTimelineAt._scratchB;
    if (scratchB.width !== outW || scratchB.height !== outH) {
      scratchB.width = outW;
      scratchB.height = outH;
    }

    if (idxA >= n - 1 || localT <= TL.holdSec || TL.fadeSec <= 0.01) {
      renderAlignedFrameLayer(ctx, TL.frames[idxA], outW, outH, kenA, TL.showBeforeRaw);
    } else {
      const idxB = Math.min(n - 1, idxA + 1);
      const rawBlend = clamp((localT - TL.holdSec) / TL.fadeSec, 0, 1);
      // Smooth S-curve optical cross-dissolve easing
      const alphaB = rawBlend * rawBlend * (3 - 2 * rawBlend);
      const kenB = 1 + kbAmt * (idxB / Math.max(1, n - 1));

      renderAlignedFrameLayer(ctx, TL.frames[idxA], outW, outH, kenA, TL.showBeforeRaw);
      renderAlignedFrameLayer(scratchB.getContext('2d'), TL.frames[idxB], outW, outH, kenB, TL.showBeforeRaw);

      ctx.save();
      ctx.globalAlpha = alphaB;
      ctx.drawImage(scratchB, 0, 0);
      ctx.restore();
    }

    if (drawHudOverlay && TL.showReticle) {
      const ref = TL.frames[TL.refIdx] || TL.frames[0];
      const rx = (TL.showBeforeRaw ? TL.frames[idxA].cx : ref.cx) * outW;
      const ry = (TL.showBeforeRaw ? TL.frames[idxA].cy : ref.cy) * outH;
      const rad = ref.radius * Math.min(outW, outH) * 0.9;

      ctx.save();
      ctx.strokeStyle = TL.showBeforeRaw ? 'rgba(251, 146, 60, 0.85)' : 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(rx - 16, ry); ctx.lineTo(rx + 16, ry);
      ctx.moveTo(rx, ry - 16); ctx.lineTo(rx, ry + 16);
      ctx.stroke();
      ctx.fillStyle = 'rgba(6, 12, 26, 0.84)';
      ctx.fillRect(10, 10, 212, 24);
      ctx.fillStyle = TL.showBeforeRaw ? '#fdba74' : '#7dd3fc';
      ctx.font = '700 11px monospace';
      ctx.fillText(
        `${TL.showBeforeRaw ? 'RAW UNALIGNED' : 'SUBJECT LOCKED'} · F${idxA + 1}/${n}`,
        18,
        26
      );
      ctx.restore();
    }
  }

  function loadImageFromSrc(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Could not decode image'));
      im.src = src;
    });
  }

  async function appendFilesToSequence(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith('image/'));
    if (!files.length) return;
    let added = 0;
    for (const file of files) {
      const url = URL.createObjectURL(file);
      window.sgResourceGuard?.trackBlobUrl(url);
      try {
        const img = await loadImageFromSrc(url);
        const metrics = analyzeSubjectMetrics(img);
        TL.frames.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          taken: file.lastModified ? new Date(file.lastModified).toISOString() : '',
          img,
          blobUrl: url,
          w: img.naturalWidth,
          h: img.naturalHeight,
          cx: metrics.cx,
          cy: metrics.cy,
          radius: metrics.radius,
          thumbUrl: metrics.thumbUrl,
          tx: 0,
          ty: 0,
          scale: 1,
          autoTx: 0,
          autoTy: 0,
          autoScale: 1,
        });
        added++;
      } catch (_) {
        window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(url) : URL.revokeObjectURL(url);
      }
    }
    if (added > 0) {
      recomputeAutoAlignment(false);
      playSfx('chime');
      toast(`Loaded ${added} photo${added > 1 ? 's' : ''} and locked subject alignment.`);
      refreshTimelapseUI();
    }
  }

  async function pullLibraryIntoSequence() {
    if (typeof PH === 'undefined' || !Array.isArray(PH) || !PH.length) {
      toast('Import photos into your Library first, or upload photos directly here.');
      return;
    }
    const selectedIds = typeof selSet !== 'undefined' && selSet && selSet.size ? [...selSet] : [];
    const targetRows = selectedIds.length
      ? PH.filter((p) => selectedIds.includes(p.id))
      : PH.slice(0, 16);
    if (!targetRows.length) return;

    let added = 0;
    for (const p of targetRows.slice(0, 24)) {
      if (TL.frames.some((f) => f.photoId === p.id)) continue;
      try {
        const img = await loadImageFromSrc(`/file/${p.id}?max=1920`);
        const metrics = analyzeSubjectMetrics(img);
        TL.frames.push({
          id: `lib-${p.id}`,
          photoId: p.id,
          name: p.filename || `photo-${p.id}.jpg`,
          taken: p.taken || '',
          img,
          w: img.naturalWidth,
          h: img.naturalHeight,
          cx: metrics.cx,
          cy: metrics.cy,
          radius: metrics.radius,
          thumbUrl: metrics.thumbUrl,
          tx: 0,
          ty: 0,
          scale: 1,
          autoTx: 0,
          autoTy: 0,
          autoScale: 1,
        });
        added++;
      } catch (_) {}
    }
    if (added > 0) {
      recomputeAutoAlignment(false);
      playSfx('chime');
      toast(`Imported ${added} Library frame${added > 1 ? 's' : ''} with Subject Lock active.`);
      refreshTimelapseUI();
    } else {
      toast('Selected Library frames are already in the sequence.');
    }
  }

  function sortSequenceChronological() {
    if (TL.frames.length < 2) return;
    TL.frames.sort((a, b) => {
      const ta = a.taken ? Date.parse(a.taken) || 0 : 0;
      const tb = b.taken ? Date.parse(b.taken) || 0 : 0;
      if (ta && tb && ta !== tb) return ta - tb;
      return String(a.name).localeCompare(String(b.name), undefined, { numeric: true });
    });
    recomputeAutoAlignment(false);
    playSfx('snap');
    refreshTimelapseUI();
    toast('Sorted frames chronologically.');
  }

  function buildVideoSidecarXmp(filename, ext) {
    const creator = (document.getElementById('xa')?.value || '').trim();
    const copyright = (document.getElementById('xc')?.value || '').trim();
    const frameList = TL.frames.map((f) => f.name).join(', ');
    return [
      '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
      '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
      '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">',
      '      <xmp:CreatorTool>Photorium Studio — Time-Lapse Subject Lock</xmp:CreatorTool>',
      creator ? `      <dc:creator><rdf:Seq><rdf:li>${esc(creator)}</rdf:li></rdf:Seq></dc:creator>` : '',
      copyright ? `      <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${esc(copyright)}</rdf:li></rdf:Alt></dc:rights>` : '',
      `      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">Time-Lapse Subject Lock video (${esc(filename)}.${esc(ext)}) generated from: ${esc(frameList)}</rdf:li></rdf:Alt></dc:description>`,
      '      <photoshop:Instructions>Attribution and copyright preserved in XMP sidecar due to browser MediaRecorder container limits.</photoshop:Instructions>',
      '    </rdf:Description>',
      '  </rdf:RDF>',
      '</x:xmpmeta>',
      '<?xpacket end="w"?>',
    ].filter(Boolean).join('\n');
  }

  async function exportTimelapseVideo() {
    if (window.sgRuntime && window.sgRuntime.getStatus().mode === 'web_lightweight') {
      window.sgRuntime.gateFeature('timelapse_video', () => exportTimelapseVideo());
      return;
    }
    if (TL.frames.length < 2) {
      toast('Add at least 2 photos to render a Time-Lapse video.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      toast('Video export requires MediaRecorder support in a modern Chromium/Firefox/Safari browser.');
      return;
    }
    if (TL.recording) return;

    TL.playing = false;
    TL.recording = true;
    const formats = detectSupportedVideoFormats();
    const chosenFmt = TL.mimeChoice === 'auto'
      ? (formats[0] || { id: '', ext: 'webm' })
      : (formats.find((f) => f.id === TL.mimeChoice) || formats[0] || { id: '', ext: 'webm' });

    const { width, height } = getOutputDimensions(true);
    const expCanvas = document.createElement('canvas');
    expCanvas.width = width;
    expCanvas.height = height;

    const bps = TL.resPreset === '720p' ? 8_000_000 : TL.resPreset === '4k' ? 24_000_000 : 14_000_000;
    const stream = expCanvas.captureStream(TL.fps);
    const recOpts = chosenFmt.id ? { mimeType: chosenFmt.id, videoBitsPerSecond: bps } : { videoBitsPerSecond: bps };
    const recorder = new MediaRecorder(stream, recOpts);
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: chosenFmt.id || 'video/webm' }));
    });

    const progBar = document.getElementById('sg-tl-prog-fill');
    const progLabel = document.getElementById('sg-tl-prog-txt');
    const exportBtn = document.getElementById('sg-tl-export-btn');
    if (exportBtn) exportBtn.disabled = true;

    const totalSec = getTotalTimelineSeconds();
    const totalSteps = Math.max(1, Math.ceil(totalSec * TL.fps));
    const frameIntervalMs = 1000 / TL.fps;

    renderTimelineAt(expCanvas, 0, false);
    recorder.start(250);

    try {
      for (let f = 0; f <= totalSteps; f++) {
        if (!TL.recording) break;
        const tSec = Math.min(totalSec, (f / TL.fps));
        renderTimelineAt(expCanvas, tSec, false);
        const pct = Math.round((f / totalSteps) * 100);
        if (progBar) progBar.style.width = `${pct}%`;
        if (progLabel) progLabel.textContent = `Rendering ${width}×${height} @ ${TL.fps}fps — ${pct}%`;
        await new Promise((r) => setTimeout(r, Math.max(8, Math.round(frameIntervalMs * 0.85))));
      }
      recorder.stop();
      const videoBlob = await donePromise;
      const baseStem = `photorium-timelapse-${TL.frames.length}f-${width}x${height}`;
      const ext = chosenFmt.ext || 'webm';

      const a = document.createElement('a');
      const vu = URL.createObjectURL(videoBlob);
      window.sgResourceGuard?.trackBlobUrl(vu);
      a.href = vu;
      a.download = `${baseStem}.${ext}`;
      a.click();
      setTimeout(() => (window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(vu) : URL.revokeObjectURL(vu)), 60000);

      // Export companion XMP sidecar for non-visual copyright/attribution
      const xmpText = buildVideoSidecarXmp(baseStem, ext);
      const xmpBlob = new Blob([xmpText], { type: 'application/rdf+xml' });
      const ax = document.createElement('a');
      const xu = URL.createObjectURL(xmpBlob);
      window.sgResourceGuard?.trackBlobUrl(xu);
      ax.href = xu;
      ax.download = `${baseStem}.${ext}.xmp`;
      ax.click();
      setTimeout(() => (window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(xu) : URL.revokeObjectURL(xu)), 60000);

      playSfx('export');
      if (progLabel) progLabel.textContent = `Exported ${baseStem}.${ext} (${(videoBlob.size / 1048576).toFixed(2)} MB) + .xmp sidecar.`;
      toast(`Time-Lapse video exported (${(videoBlob.size / 1048576).toFixed(2)} MB) with companion .xmp sidecar.`);
    } finally {
      TL.recording = false;
      try {
        stream.getTracks().forEach((tr) => tr.stop());
      } catch (_) {}
      expCanvas.width = 1;
      expCanvas.height = 1;
      if (exportBtn) exportBtn.disabled = false;
    }
  }

  function updatePreviewCanvas() {
    const cv = document.getElementById('sg-tl-canvas');
    if (!cv) return;
    const { width, height } = getOutputDimensions(false);
    if (cv.width !== width || cv.height !== height) {
      cv.width = width;
      cv.height = height;
    }
    renderTimelineAt(cv, TL.playPos, true);

    const scrub = document.getElementById('sg-tl-scrubber');
    const timeOut = document.getElementById('sg-tl-time-out');
    const total = Math.max(0.1, getTotalTimelineSeconds());
    if (scrub) scrub.value = String(Math.round((TL.playPos / total) * 1000));
    if (timeOut) timeOut.textContent = `${TL.playPos.toFixed(1)}s / ${total.toFixed(1)}s`;
  }

  function tickPlayback(now) {
    if (!TL.playing) return;
    if (!TL.lastTick) TL.lastTick = now;
    const dt = (now - TL.lastTick) / 1000;
    TL.lastTick = now;
    const total = Math.max(0.5, getTotalTimelineSeconds());
    TL.playPos = (TL.playPos + dt) % total;
    updatePreviewCanvas();
    TL.rafId = requestAnimationFrame(tickPlayback);
  }

  function togglePlayback() {
    if (TL.frames.length < 2) {
      toast('Add at least 2 photos to preview playback.');
      return;
    }
    TL.playing = !TL.playing;
    const playBtn = document.getElementById('sg-tl-play-btn');
    if (playBtn) playBtn.textContent = TL.playing ? '⏸ Pause' : '▶ Play Preview';
    if (TL.playing) {
      TL.lastTick = performance.now();
      TL.rafId = requestAnimationFrame(tickPlayback);
    } else if (TL.rafId) {
      cancelAnimationFrame(TL.rafId);
      TL.rafId = 0;
    }
  }

  function ensureDialog() {
    let dlg = document.getElementById('sg-tl-modal');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'sg-tl-modal';
    dlg.className = 'stpro-dlg wide';
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => {
      TL.playing = false;
      TL.recording = false;
      if (TL.rafId) {
        cancelAnimationFrame(TL.rafId);
        TL.rafId = 0;
      }
      if (renderTimelineAt._scratchB) {
        renderTimelineAt._scratchB.width = 1;
        renderTimelineAt._scratchB.height = 1;
      }
    });
    return dlg;
  }

  function refreshTimelapseUI() {
    const dlg = document.getElementById('sg-tl-modal');
    if (!dlg || !dlg.open) return;

    const grid = dlg.querySelector('#sg-tl-frames');
    if (grid) {
      if (!TL.frames.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;color:#94a3b8;font-size:12px;padding:12px;text-align:center;border:1px dashed rgba(255,255,255,0.16);border-radius:9px;">No sequence frames yet. Upload 2–24 photos or pull selected photos from your Library.</div>';
      } else {
        grid.innerHTML = TL.frames
          .map((fr, idx) => {
            const isSel = idx === TL.selIdx;
            const isRef = idx === TL.refIdx;
            return `
              <div class="stpro-tl-fcard ${isSel ? 'on' : ''} ${isRef ? 'ref' : ''}" data-tl-idx="${idx}">
                <span class="stpro-tl-badge">${isRef ? '★ Key #' + (idx + 1) : '#' + (idx + 1)}</span>
                <img src="${fr.thumbUrl}" alt="${esc(fr.name)}">
                <div class="stpro-tl-fmeta">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(fr.name)}</span>
                  <span>${(fr.scale * 100).toFixed(0)}%</span>
                </div>
                <div class="stpro-tl-facts">
                  <button type="button" data-tl-act="left" data-tl-i="${idx}" title="Move earlier">←</button>
                  <button type="button" data-tl-act="ref" data-tl-i="${idx}" title="Lock as Reference Subject">★</button>
                  <button type="button" data-tl-act="right" data-tl-i="${idx}" title="Move later">→</button>
                  <button type="button" data-tl-act="del" data-tl-i="${idx}" title="Remove frame">×</button>
                </div>
              </div>
            `;
          })
          .join('');

        grid.querySelectorAll('.stpro-tl-fcard').forEach((card) => {
          card.addEventListener('click', (e) => {
            if (e.target.closest('[data-tl-act]')) return;
            TL.selIdx = Number(card.dataset.tlIdx || 0);
            const stepDur = TL.holdSec + TL.fadeSec;
            TL.playPos = TL.selIdx * stepDur;
            refreshTimelapseUI();
          });
        });

        grid.querySelectorAll('[data-tl-act]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const act = btn.dataset.tlAct;
            const i = Number(btn.dataset.tlI);
            if (act === 'left' && i > 0) {
              const [m] = TL.frames.splice(i, 1);
              TL.frames.splice(i - 1, 0, m);
              if (TL.refIdx === i) TL.refIdx = i - 1;
              else if (TL.refIdx === i - 1) TL.refIdx = i;
              TL.selIdx = i - 1;
              recomputeAutoAlignment(true);
            } else if (act === 'right' && i < TL.frames.length - 1) {
              const [m] = TL.frames.splice(i, 1);
              TL.frames.splice(i + 1, 0, m);
              if (TL.refIdx === i) TL.refIdx = i + 1;
              else if (TL.refIdx === i + 1) TL.refIdx = i;
              TL.selIdx = i + 1;
              recomputeAutoAlignment(true);
            } else if (act === 'ref') {
              TL.refIdx = i;
              TL.selIdx = i;
              recomputeAutoAlignment(false);
              toast(`Frame #${i + 1} locked as Subject Reference.`);
            } else if (act === 'del') {
              const removed = TL.frames.splice(i, 1)[0];
              if (removed?.blobUrl) {
                window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(removed.blobUrl) : URL.revokeObjectURL(removed.blobUrl);
              }
              if (TL.selIdx >= TL.frames.length) TL.selIdx = Math.max(0, TL.frames.length - 1);
              if (TL.refIdx >= TL.frames.length) TL.refIdx = 0;
              recomputeAutoAlignment(true);
            }
            playSfx('tick');
            refreshTimelapseUI();
          });
        });
      }
    }

    // Update selected-frame fine tune controls
    const selFr = TL.frames[TL.selIdx];
    const fxEl = dlg.querySelector('#sg-tl-fx');
    const fyEl = dlg.querySelector('#sg-tl-fy');
    const fscEl = dlg.querySelector('#sg-tl-fsc');
    const fLbl = dlg.querySelector('#sg-tl-fsel-lbl');
    if (selFr && fxEl && fyEl && fscEl) {
      fxEl.disabled = fyEl.disabled = fscEl.disabled = false;
      fxEl.value = String(Math.round(selFr.tx * 100));
      fyEl.value = String(Math.round(selFr.ty * 100));
      fscEl.value = String(Math.round(selFr.scale * 100));
      dlg.querySelector('#sg-tl-fx-o').textContent = `${Math.round(selFr.tx * 100)}%`;
      dlg.querySelector('#sg-tl-fy-o').textContent = `${Math.round(selFr.ty * 100)}%`;
      dlg.querySelector('#sg-tl-fsc-o').textContent = `${Math.round(selFr.scale * 100)}%`;
      if (fLbl) fLbl.textContent = `Fine-Tune Frame #${TL.selIdx + 1} (${selFr.name})`;
    } else if (fxEl && fyEl && fscEl) {
      fxEl.disabled = fyEl.disabled = fscEl.disabled = true;
      if (fLbl) fLbl.textContent = 'Select a frame below to fine-tune offset & scale';
    }

    updatePreviewCanvas();
  }

  function openTimelapseStudio() {
    const dlg = ensureDialog();
    const formats = detectSupportedVideoFormats();
    const fmtOpts = [
      '<option value="auto">Auto Best Supported (Recommended)</option>',
      ...formats.map((f) => `<option value="${esc(f.id)}">${esc(f.label)}</option>`),
    ].join('');

    dlg.innerHTML = `
      <div class="stpro-hd">
        <div>
          <h3>Time-Lapse Subject Lock &amp; Smooth Video Studio</h3>
          <div class="stpro-sub">Align and center a stationary subject from morning to sunset to night, with seamless edge feathering &amp; cross-dissolve assembly.</div>
        </div>
        <button type="button" id="sg-tl-close">Close</button>
      </div>

      <div class="stpro-tl-layout">
        <div>
          <div class="stpro-tl-stage">
            <canvas id="sg-tl-canvas" width="720" height="404"></canvas>
            <div class="stpro-btns" style="align-items:center;justify-content:space-between;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button type="button" id="sg-tl-play-btn" class="stpro-btn-pri">${TL.playing ? '⏸ Pause' : '▶ Play Preview'}</button>
                <button type="button" id="sg-tl-ba-btn" class="${TL.showBeforeRaw ? 'stpro-btn-ok' : ''}">${TL.showBeforeRaw ? 'Showing Raw Unaligned' : 'Before / Raw View'}</button>
                <button type="button" id="sg-tl-reticle-btn" class="${TL.showReticle ? 'stpro-btn-ok' : ''}">Subject Reticle</button>
              </div>
              <output id="sg-tl-time-out" style="font-family:monospace;font-size:11px;color:#94a3b8;">0.0s / 0.0s</output>
            </div>
            <input type="range" id="sg-tl-scrubber" min="0" max="1000" value="0" style="width:100%;margin-top:8px;" aria-label="Time-lapse timeline scrubber">
          </div>

          <div class="stpro-card" style="margin-top:10px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <h4 style="margin:0;">Sequence Frames (Morning → Night)</h4>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <label class="stpro-btn-pri" style="padding:5px 10px;border-radius:7px;cursor:pointer;font-size:11.5px;">
                  + Add Photos
                  <input type="file" id="sg-tl-file-in" accept="image/*" multiple hidden>
                </label>
                <button type="button" id="sg-tl-lib-btn">Pull Library Photos</button>
                <button type="button" id="sg-tl-sort-btn">Sort by Time</button>
                <button type="button" id="sg-tl-realign-btn">Re-Lock Subject</button>
              </div>
            </div>
            <div class="stpro-tl-frames" id="sg-tl-frames"></div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="stpro-card">
            <h4>Subject Lock &amp; Edge Blending</h4>
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:6px;cursor:pointer;">
              <input type="checkbox" id="sg-tl-lock-scale" ${TL.lockScale ? 'checked' : ''}> Auto-match subject scale across focal/crop shifts
            </label>
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:8px;cursor:pointer;">
              <input type="checkbox" id="sg-tl-smooth-mot" ${TL.smoothMotion ? 'checked' : ''}> Temporal motion damping (ultra-smooth path)
            </label>
            <div class="stpro-row">
              <span>Edge feathering</span>
              <input type="range" id="sg-tl-feather" aria-label="Edge feathering" min="0" max="45" value="${TL.featherPct}">
              <output id="sg-tl-feather-o">${TL.featherPct}%</output>
            </div>
            <div class="stpro-row">
              <span>Gentle zoom</span>
              <input type="range" id="sg-tl-kb" aria-label="Gentle zoom" min="0" max="10" value="${TL.kenBurnsPct}">
              <output id="sg-tl-kb-o">${TL.kenBurnsPct}%</output>
            </div>
          </div>

          <div class="stpro-card">
            <h4 id="sg-tl-fsel-lbl">Fine-Tune Frame Offset</h4>
            <div class="stpro-row">
              <span>Offset X</span>
              <input type="range" id="sg-tl-fx" aria-label="Frame offset X" min="-35" max="35" value="0">
              <output id="sg-tl-fx-o">0%</output>
            </div>
            <div class="stpro-row">
              <span>Offset Y</span>
              <input type="range" id="sg-tl-fy" aria-label="Frame offset Y" min="-35" max="35" value="0">
              <output id="sg-tl-fy-o">0%</output>
            </div>
            <div class="stpro-row">
              <span>Scale %</span>
              <input type="range" id="sg-tl-fsc" aria-label="Frame scale percentage" min="75" max="135" value="100">
              <output id="sg-tl-fsc-o">100%</output>
            </div>
          </div>

          <div class="stpro-card">
            <h4>Video Assembly &amp; Export</h4>
            <div class="stpro-row">
              <span>Frame hold</span>
              <input type="range" id="sg-tl-hold" aria-label="Frame hold duration" min="0.3" max="4.0" step="0.1" value="${TL.holdSec}">
              <output id="sg-tl-hold-o">${TL.holdSec.toFixed(1)}s</output>
            </div>
            <div class="stpro-row">
              <span>Cross-dissolve</span>
              <input type="range" id="sg-tl-fade" aria-label="Cross-dissolve duration" min="0.2" max="2.4" step="0.05" value="${TL.fadeSec}">
              <output id="sg-tl-fade-o">${TL.fadeSec.toFixed(2)}s</output>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;font-size:11.5px;">
              <label>Aspect ratio
                <select id="sg-tl-aspect" style="width:100%;margin-top:3px;">
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="9:16">9:16 Vertical / Reels</option>
                  <option value="4:5">4:5 Portrait</option>
                  <option value="1:1">1:1 Square</option>
                  <option value="original">Original Ratio</option>
                </select>
              </label>
              <label>Resolution &amp; FPS
                <select id="sg-tl-res" style="width:100%;margin-top:3px;">
                  <option value="720p">720p HD (Fast)</option>
                  <option value="1080p" selected>1080p Full HD</option>
                  <option value="4k">2.5K / Studio High</option>
                </select>
              </label>
            </div>
            <div style="display:grid;grid-template-columns:1fr 90px;gap:8px;margin-top:8px;font-size:11.5px;">
              <label>Video format
                <select id="sg-tl-mime" style="width:100%;margin-top:3px;">${fmtOpts}</select>
              </label>
              <label>Frame rate
                <select id="sg-tl-fps" style="width:100%;margin-top:3px;">
                  <option value="24">24 fps</option>
                  <option value="30" selected>30 fps</option>
                  <option value="60">60 fps</option>
                </select>
              </label>
            </div>

            <div class="stpro-btns" style="margin-top:10px;">
              <button type="button" id="sg-tl-export-btn" class="stpro-btn-pri" style="width:100%;padding:9px 12px;">Render &amp; Download Smooth Video</button>
            </div>
            <div class="stpro-tl-prog"><i id="sg-tl-prog-fill"></i></div>
            <div id="sg-tl-prog-txt" style="font-size:11px;color:#94a3b8;margin-top:5px;">Exports high-bitrate video + companion .xmp sidecar (copyright &amp; attribution metadata).</div>
          </div>
        </div>
      </div>
    `;

    dlg.querySelector('#sg-tl-aspect').value = TL.aspect;
    dlg.querySelector('#sg-tl-res').value = TL.resPreset;
    dlg.querySelector('#sg-tl-fps').value = String(TL.fps);
    dlg.querySelector('#sg-tl-mime').value = TL.mimeChoice;

    dlg.querySelector('#sg-tl-close').onclick = () => {
      TL.recording = false;
      dlg.close();
    };
    dlg.querySelector('#sg-tl-play-btn').onclick = togglePlayback;
    dlg.querySelector('#sg-tl-ba-btn').onclick = () => {
      TL.showBeforeRaw = !TL.showBeforeRaw;
      const b = dlg.querySelector('#sg-tl-ba-btn');
      b.classList.toggle('stpro-btn-ok', TL.showBeforeRaw);
      b.textContent = TL.showBeforeRaw ? 'Showing Raw Unaligned' : 'Before / Raw View';
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-reticle-btn').onclick = () => {
      TL.showReticle = !TL.showReticle;
      dlg.querySelector('#sg-tl-reticle-btn').classList.toggle('stpro-btn-ok', TL.showReticle);
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-file-in').onchange = (e) => appendFilesToSequence(e.target.files);
    dlg.querySelector('#sg-tl-lib-btn').onclick = pullLibraryIntoSequence;
    dlg.querySelector('#sg-tl-sort-btn').onclick = sortSequenceChronological;
    dlg.querySelector('#sg-tl-realign-btn').onclick = () => {
      recomputeAutoAlignment(false);
      playSfx('snap');
      refreshTimelapseUI();
      toast('Re-locked all frames to Reference Subject.');
    };

    dlg.querySelector('#sg-tl-scrubber').oninput = (e) => {
      TL.playing = false;
      dlg.querySelector('#sg-tl-play-btn').textContent = '▶ Play Preview';
      const total = Math.max(0.1, getTotalTimelineSeconds());
      TL.playPos = (Number(e.target.value) / 1000) * total;
      updatePreviewCanvas();
    };

    dlg.querySelector('#sg-tl-lock-scale').onchange = (e) => {
      TL.lockScale = e.target.checked;
      recomputeAutoAlignment(false);
      refreshTimelapseUI();
    };
    dlg.querySelector('#sg-tl-smooth-mot').onchange = (e) => {
      TL.smoothMotion = e.target.checked;
      recomputeAutoAlignment(false);
      refreshTimelapseUI();
    };
    dlg.querySelector('#sg-tl-feather').oninput = (e) => {
      TL.featherPct = Number(e.target.value);
      dlg.querySelector('#sg-tl-feather-o').textContent = `${TL.featherPct}%`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-kb').oninput = (e) => {
      TL.kenBurnsPct = Number(e.target.value);
      dlg.querySelector('#sg-tl-kb-o').textContent = `${TL.kenBurnsPct}%`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-hold').oninput = (e) => {
      TL.holdSec = Number(e.target.value);
      dlg.querySelector('#sg-tl-hold-o').textContent = `${TL.holdSec.toFixed(1)}s`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-fade').oninput = (e) => {
      TL.fadeSec = Number(e.target.value);
      dlg.querySelector('#sg-tl-fade-o').textContent = `${TL.fadeSec.toFixed(2)}s`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-aspect').onchange = (e) => {
      TL.aspect = e.target.value;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-res').onchange = (e) => { TL.resPreset = e.target.value; };
    dlg.querySelector('#sg-tl-fps').onchange = (e) => { TL.fps = Number(e.target.value) || 30; };
    dlg.querySelector('#sg-tl-mime').onchange = (e) => { TL.mimeChoice = e.target.value; };

    dlg.querySelector('#sg-tl-fx').oninput = (e) => {
      const fr = TL.frames[TL.selIdx];
      if (!fr) return;
      fr.tx = Number(e.target.value) / 100;
      dlg.querySelector('#sg-tl-fx-o').textContent = `${e.target.value}%`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-fy').oninput = (e) => {
      const fr = TL.frames[TL.selIdx];
      if (!fr) return;
      fr.ty = Number(e.target.value) / 100;
      dlg.querySelector('#sg-tl-fy-o').textContent = `${e.target.value}%`;
      updatePreviewCanvas();
    };
    dlg.querySelector('#sg-tl-fsc').oninput = (e) => {
      const fr = TL.frames[TL.selIdx];
      if (!fr) return;
      fr.scale = Number(e.target.value) / 100;
      dlg.querySelector('#sg-tl-fsc-o').textContent = `${e.target.value}%`;
      updatePreviewCanvas();
    };

    dlg.querySelector('#sg-tl-export-btn').onclick = exportTimelapseVideo;

    dlg.showModal();
    refreshTimelapseUI();
  }

  if (window.SG_STUDIO_PRO?.registry) {
    window.SG_STUDIO_PRO.registry.openTimelapseStudio = openTimelapseStudio;
  }
  window.openTimelapseStudio = openTimelapseStudio;
})();
