/* Multi-Format Export Suite with Camera EXIF/GPS & Non-Visual Attribution/Copyright Preservation */
(() => {
  'use strict';

  const STRIP_GPS_KEY = 'sg.export.stripGps';
  const xdPanel = document.querySelector('#xd .xpanel');
  const fmtSel = document.getElementById('lrc-exp-fmt');
  const csSel = document.getElementById('lrc-exp-cs');

  if (fmtSel) {
    const prevVal = fmtSel.value || 'jpg';
    fmtSel.innerHTML = [
      '<option value="jpg">JPEG (8-bit, EXIF + GPS &amp; XMP preserved)</option>',
      '<option value="png8">PNG (8-bit lossless, eXIf + XMP preserved)</option>',
      '<option value="png16">PNG (16-bit archival lossless, eXIf + XMP)</option>',
      '<option value="webp">WebP (High-efficiency / Lossless, EXIF + XMP)</option>',
      '<option value="tiff8">TIFF (8-bit uncompressed lossless)</option>',
      '<option value="tiff16">TIFF (16-bit uncompressed archival)</option>',
      '<option value="raw_master">RAW High-Precision Preservation (16-bit Archival TIFF)</option>',
    ].join('');
    if ([...fmtSel.options].some((o) => o.value === prevVal)) {
      fmtSel.value = prevVal;
    }
    fmtSel.setAttribute('data-guide-key', 'multi_format_export');
  }

  let stripGpsChk = document.getElementById('sg-exp-strip-gps');
  if (xdPanel && !stripGpsChk) {
    const xmEl = document.getElementById('xm');
    const lbl = document.createElement('label');
    lbl.className = 'sg-exp-gps-row';
    lbl.setAttribute('data-guide-key', 'metadata_preserve');
    lbl.innerHTML = '<input type="checkbox" id="sg-exp-strip-gps"> Strip GPS / Location coordinates on export';
    stripGpsChk = lbl.querySelector('#sg-exp-strip-gps');
    if (xmEl && xmEl.parentNode === xdPanel) {
      xmEl.insertAdjacentElement('afterend', lbl);
    } else {
      xdPanel.appendChild(lbl);
    }

    const savedStrip = localStorage.getItem(STRIP_GPS_KEY) === '1';
    if (stripGpsChk) {
      stripGpsChk.checked = savedStrip || (xmEl && (xmEl.value === 'noloc' || xmEl.value === 'copyright' || xmEl.value === 'none'));
      if (typeof XD !== 'undefined') XD.stripGps = stripGpsChk.checked;
      stripGpsChk.addEventListener('change', () => {
        localStorage.setItem(STRIP_GPS_KEY, stripGpsChk.checked ? '1' : '0');
        if (typeof XD !== 'undefined') XD.stripGps = stripGpsChk.checked;
        refreshMetaNote();
      });
    }
    if (xmEl) {
      xmEl.addEventListener('change', () => {
        if (stripGpsChk) {
          if (xmEl.value === 'noloc' || xmEl.value === 'copyright' || xmEl.value === 'none') {
            stripGpsChk.checked = true;
          } else {
            stripGpsChk.checked = localStorage.getItem(STRIP_GPS_KEY) === '1';
          }
          if (typeof XD !== 'undefined') XD.stripGps = stripGpsChk.checked;
        }
        refreshMetaNote();
      });
    }

    const noteBox = document.createElement('div');
    noteBox.id = 'sg-exp-meta-note';
    noteBox.style.cssText = 'margin:6px 0 4px;padding:7px 9px;border-radius:8px;background:rgba(15,23,42,0.68);border:1px solid rgba(103,199,255,0.22);font-size:10.5px;line-height:1.42;color:#cbd5e1;';
    const fmtRow = fmtSel ? fmtSel.closest('label') : null;
    if (fmtRow && fmtRow.parentNode === xdPanel) {
      fmtRow.insertAdjacentElement('afterend', noteBox);
    } else {
      xdPanel.appendChild(noteBox);
    }
  }

  function refreshMetaNote() {
    const box = document.getElementById('sg-exp-meta-note');
    if (!box) return;
    const fmt = fmtSel ? fmtSel.value : 'jpg';
    const gpsStripped = isGpsStripped();
    const gpsTxt = gpsStripped ? 'GPS stripped' : 'GPS & camera EXIF preserved';
    const rawNotice = fmt === 'raw_master'
      ? ' Exports an uncompressed 16-bit Archival Master TIFF (browsers cannot encode proprietary .CR3/.NEF/.ARW containers).'
      : '';
    box.innerHTML = `<strong style="color:#7dd3fc">Preservation &amp; Attribution:</strong> ${gpsTxt}. Attribution (<em>Photorium Studio</em>, Creator &amp; Copyright) is written in non-visual EXIF/XMP metadata without watermarks unless "Add a watermark" is enabled.${rawNotice}`;
  }

  function isGpsStripped() {
    const xmEl = document.getElementById('xm');
    const mode = xmEl ? xmEl.value : (typeof XD !== 'undefined' ? XD.meta : 'all');
    if (mode === 'noloc' || mode === 'copyright' || mode === 'none') return true;
    return Boolean(stripGpsChk && stripGpsChk.checked);
  }

  function getMetaParams(p) {
    const xmEl = document.getElementById('xm');
    const metaMode = xmEl ? xmEl.value : (typeof XD !== 'undefined' && XD.meta ? XD.meta : 'all');
    const creator = (document.getElementById('xa')?.value || (typeof XD !== 'undefined' && XD.creator) || '').trim();
    const copyright = (document.getElementById('xc')?.value || (typeof XD !== 'undefined' && XD.copyright) || '').trim();
    const incKw = document.getElementById('xk') ? document.getElementById('xk').checked : (typeof XD !== 'undefined' ? !!XD.kw : false);
    const keywords = incKw && p && p.keywords ? String(p.keywords) : '';
    const stripGps = isGpsStripped();
    return { metaMode, stripGps, creator, copyright, keywords };
  }

  if (fmtSel) {
    fmtSel.addEventListener('change', refreshMetaNote);
  }
  refreshMetaNote();

  // Enhanced multi-format export handler used by exportFull() & quick export
  window.LRC_HANDLE_FORMAT_EXPORT = async function (finCanvas, p, id) {
    const fmt = fmtSel ? fmtSel.value : 'jpg';
    const cs = csSel ? csSel.value : 'srgb';
    const m = getMetaParams(p);

    // Let exportFull standard JPEG flow handle sRGB JPEG with metadata/save options unless user chose ICC wide gamut
    if (fmt === 'jpg' && cs === 'srgb') {
      return null;
    }

    const w = finCanvas.width;
    const h = finCanvas.height;
    const ctx = finCanvas.getContext('2d');
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const rawBase = typeof window.outName === 'function'
      ? window.outName(p || { filename: 'photo' }, 1)
      : ((p && p.filename ? p.filename.replace(/\.[^.]+$/, '') : 'photo') + '-edited');
    const photoId = Number(id || (p && p.id) || (typeof curId !== 'undefined' ? curId : 0) || 0);

    const qs = new URLSearchParams({
      w: String(w),
      h: String(h),
      channels: '4',
      colorspace: cs,
      meta: m.metaMode,
      stripGps: m.stripGps ? '1' : '0',
    });
    if (photoId > 0) qs.set('photoId', String(photoId));
    if (m.creator) qs.set('creator', m.creator);
    if (m.copyright) qs.set('copyright', m.copyright);
    if (m.keywords) qs.set('keywords', m.keywords);

    let endpoint = '';
    let dlName = rawBase;
    let label = fmt.toUpperCase();

    if (fmt === 'jpg') {
      const qVal = document.getElementById('xq') ? Number(document.getElementById('xq').value || 95) : 95;
      qs.set('q', String(qVal));
      dlName = `${rawBase}-${cs}.jpg`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/icc?${qs.toString()}`;
      label = `JPEG (${cs.toUpperCase()})`;
    } else if (fmt === 'png8') {
      dlName = `${rawBase}.png`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/png8?${qs.toString()}`;
      label = 'PNG (8-bit lossless)';
    } else if (fmt === 'png16') {
      dlName = `${rawBase}-16bit.png`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/png16?${qs.toString()}`;
      label = 'PNG (16-bit lossless)';
    } else if (fmt === 'webp') {
      const qVal = document.getElementById('xq') ? Number(document.getElementById('xq').value || 95) : 95;
      qs.set('q', String(qVal));
      if (qVal >= 100) qs.set('lossless', '1');
      dlName = `${rawBase}.webp`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/webp?${qs.toString()}`;
      label = 'WebP';
    } else if (fmt === 'tiff8') {
      qs.set('bits', '8');
      dlName = `${rawBase}.tif`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/tiff?${qs.toString()}`;
      label = 'TIFF (8-bit lossless)';
    } else if (fmt === 'tiff16' || fmt === 'raw_master') {
      qs.set('bits', '16');
      if (fmt === 'raw_master') qs.set('rawMaster', '1');
      dlName = fmt === 'raw_master' ? `${rawBase}-raw-master-16bit.tif` : `${rawBase}-16bit.tif`;
      qs.set('name', dlName);
      endpoint = `/api/lrc/export/tiff?${qs.toString()}`;
      label = fmt === 'raw_master' ? 'RAW Master (16-bit Archival TIFF)' : 'TIFF (16-bit archival)';
    }

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: rgba,
    });
    if (!resp.ok) throw new Error(`Server format encode failed (HTTP ${resp.status})`);
    const blob = await resp.blob();
    const a = document.createElement('a');
    const du = URL.createObjectURL(blob);
    a.href = du;
    a.download = dlName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(du), 60000);
    if (window.SG_SOUND?.play) window.SG_SOUND.play('export');
    const gpsNote = m.metaMode === 'none'
      ? 'metadata stripped'
      : (m.stripGps ? 'EXIF/XMP preserved · GPS stripped' : 'EXIF/GPS/XMP preserved');
    return `Saved ${w} x ${h} ${label} (${(blob.size / 1048576).toFixed(2)} MB · ${gpsNote}).`;
  };

  // Upgrade Quick Export (#e) so it honors chosen export format + EXIF/GPS/XMP preservation cleanly
  const quickExpBtn = document.getElementById('e');
  if (quickExpBtn && typeof c !== 'undefined') {
    quickExpBtn.onclick = async () => {
      if (typeof loaded !== 'undefined' && !loaded) return;
      const was = typeof bf !== 'undefined' ? bf.checked : false;
      const sp0 = typeof SPL !== 'undefined' ? SPL : 0;
      const stEl = document.getElementById('st');
      try {
        if (typeof bf !== 'undefined') bf.checked = false;
        if (typeof SPL !== 'undefined') window.SPL = 0;
        window.FULL = 1;
        if (typeof window.draw === 'function') window.draw();
        window.FULL = 0;

        const fmt = fmtSel ? fmtSel.value : 'jpg';
        const cs = csSel ? csSel.value : 'srgb';
        const activeId = typeof curId !== 'undefined' ? curId : null;
        const p = (typeof PH !== 'undefined' && activeId) ? PH.find((x) => x.id == activeId) : null;

        if ((fmt !== 'jpg' || cs !== 'srgb') && typeof window.LRC_HANDLE_FORMAT_EXPORT === 'function') {
          const msg = await window.LRC_HANDLE_FORMAT_EXPORT(c, p, activeId);
          if (msg && stEl) stEl.textContent = msg;
          return;
        }

        const qVal = document.getElementById('xq') ? Math.min(1, Math.max(0.1, Number(document.getElementById('xq').value || 95) / 100)) : 0.95;
        const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', qVal));
        if (!blob) throw new Error('JPEG encoding failed');
        let finalBlob = blob;
        if (activeId) {
          const m = getMetaParams(p);
          const xopts = encodeURIComponent(JSON.stringify({
            meta: m.metaMode,
            stripGps: m.stripGps,
            creator: m.creator,
            copyright: m.copyright,
            keywords: !!m.keywords,
          }));
          try {
            const sr = await fetch(`/export/${activeId}?o=${xopts}`, {
              method: 'POST',
              headers: { 'Content-Type': 'image/jpeg' },
              body: blob,
            });
            if (sr.ok) finalBlob = await sr.blob();
          } catch (_) {}
        }
        const baseName = p && p.filename ? p.filename.replace(/\.[^.]+$/, '') + '-edited' : 'edited';
        const a = document.createElement('a');
        const eu = URL.createObjectURL(finalBlob);
        a.href = eu;
        a.download = `${baseName}.jpg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(eu), 60000);
        if (window.SG_SOUND?.play) window.SG_SOUND.play('export');
        if (stEl) {
          const note = isGpsStripped() ? 'GPS stripped' : 'EXIF/GPS/XMP preserved';
          stEl.textContent = `Exported ${c.width} x ${c.height} JPEG (${note}).`;
        }
      } catch (err) {
        if (stEl) stEl.textContent = 'Export failed: ' + (err && err.message ? err.message : err);
      } finally {
        if (typeof bf !== 'undefined') bf.checked = was;
        if (typeof SPL !== 'undefined') window.SPL = sp0;
        if (typeof window.draw === 'function') window.draw();
      }
    };
  }
})();
