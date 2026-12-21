/* Photorium Global Drag & Drop System (v1.86.6)
 * - Full-window recursive File & Folder import (bypasses Chrome 100-entry directory cap)
 * - Lightroom Classic .xmp / .lrtemplate / .cube preset & LUT drop import
 * - In-app Library thumbnail drag-to-Collection (multi-select aware)
 */
(() => {
  'use strict';

  const PRESET_RE = /\.(xmp|lrtemplate|cube)$/i;
  const OWN_DROP_SEL = '#sg-exif-dlg[open], #sg-sorter-dlg[open], #cs-dlg[open], #sg-style-dlg[open], #sg-lrc2026-dlg[open], #ai-style-dlg[open], .sg-own-drop';
  const INTERNAL_MIME = 'application/x-photorium-photo-ids';

  if (!document.getElementById('sg-dnd-css')) {
    const css = document.createElement('style');
    css.id = 'sg-dnd-css';
    css.textContent = `
      #sg-dnd-overlay{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;background:rgba(6,11,24,.78);backdrop-filter:blur(8px);pointer-events:none;opacity:0;transition:opacity .15s ease}
      #sg-dnd-overlay.is-active{opacity:1;pointer-events:auto}
      #sg-dnd-overlay[hidden]{display:none}
      .sg-dnd-card{max-width:460px;width:min(90vw,460px);padding:34px 28px;border-radius:20px;border:2px dashed rgba(61,214,255,.78);background:linear-gradient(180deg,rgba(15,24,46,.95),rgba(10,16,32,.95));box-shadow:0 28px 80px rgba(0,0,0,.65);text-align:center;color:#f1f5f9;font-family:Inter,system-ui,-apple-system,sans-serif}
      .sg-dnd-icon{width:56px;height:56px;margin:0 auto 14px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:rgba(61,214,255,.16);border:1px solid rgba(61,214,255,.45);color:#7dd3fc}
      .sg-dnd-card h3{margin:0 0 6px;font-size:19px;font-weight:700;color:#fff}
      .sg-dnd-card p{margin:0;font-size:13px;color:#94a3b8;line-height:1.45}
      .sg-dnd-pills{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:14px}
      .sg-dnd-pills span{font-size:11px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:#cbd5e1}
      #sg-coll-dropdock{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147482100;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;max-width:min(92vw,760px);padding:10px 14px;border-radius:14px;background:rgba(12,18,34,.96);border:1px solid rgba(61,214,255,.45);box-shadow:0 20px 50px rgba(0,0,0,.65);font:12.5px Inter,system-ui,sans-serif;color:#e2e8f0;backdrop-filter:blur(10px)}
      #sg-coll-dropdock[hidden]{display:none}
      .sg-cdd-lbl{font-weight:700;color:#7dd3fc;margin-right:4px;white-space:nowrap}
      .sg-cdd-chip{padding:6px 12px;border-radius:8px;border:1px dashed rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#f1f5f9;font-size:12px;font-weight:600;cursor:default;transition:background .12s,border-color .12s,transform .12s}
      .sg-cdd-chip.is-over{background:rgba(61,214,255,.26);border:1px solid #3dd6ff;color:#fff;transform:scale(1.05)}
      #fc.sg-drop-hover,#ac.sg-drop-hover{outline:2px solid #3dd6ff;outline-offset:2px}
      #th img.sg-dragging{opacity:.42}
    `;
    document.head.appendChild(css);
  }

  function ensureOverlay() {
    let el = document.getElementById('sg-dnd-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'sg-dnd-overlay';
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="sg-dnd-card">
        <div class="sg-dnd-icon">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 16V4m0 0l-4 4m4-4l4 4"/><path d="M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/>
          </svg>
        </div>
        <h3>Drop photos, folders, or presets</h3>
        <p>Release anywhere to import into your Photorium Library with full progress, duplicate detection, and error reporting.</p>
        <div class="sg-dnd-pills">
          <span>RAW (CR3 / NEF / ARW / DNG)</span>
          <span>JPEG / PNG / WebP / HEIC</span>
          <span>Folders (300+)</span>
          <span>.xmp / .cube Presets</span>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    return el;
  }

  function hasExternalFiles(dt) {
    if (!dt) return false;
    const types = Array.from(dt.types || []);
    if (types.includes(INTERNAL_MIME)) return false;
    return types.includes('Files');
  }

  function readAllDirEntries(dirReader) {
    return new Promise((resolve) => {
      const all = [];
      const pump = () => {
        dirReader.readEntries(
          (batch) => {
            if (!batch || !batch.length) {
              resolve(all);
              return;
            }
            all.push(...batch);
            pump();
          },
          () => resolve(all)
        );
      };
      pump();
    });
  }

  const IGNORED_DIRS = new Set(['__macosx', '$recycle.bin', 'system volume information', '.trash', '.trashes', 'node_modules']);
  async function walkEntry(entry, outFiles) {
    if (!entry) return;
    const name = String(entry.name || '');
    const lower = name.toLowerCase();
    if (entry.isFile) {
      if (name.startsWith('._') || lower === 'thumbs.db' || lower === 'desktop.ini') return;
      await new Promise((resolve) => {
        entry.file(
          (file) => {
            if (file) outFiles.push(file);
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory && typeof entry.createReader === 'function') {
      if (name.startsWith('.') || IGNORED_DIRS.has(lower)) return;
      const reader = entry.createReader();
      const children = await readAllDirEntries(reader);
      for (const child of children) {
        await walkEntry(child, outFiles);
      }
    }
  }

  async function extractDroppedFiles(dataTransfer) {
    const items = Array.from(dataTransfer?.items || []);
    const entries = items
      .map((it) => (it && it.kind === 'file' && typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null))
      .filter(Boolean);

    if (entries.length) {
      const out = [];
      for (const entry of entries) {
        await walkEntry(entry, out);
      }
      if (out.length) return out;
    }
    return Array.from(dataTransfer?.files || []);
  }

  async function importDroppedPresets(presetFiles) {
    let okCount = 0;
    let lastName = '';
    for (const file of presetFiles) {
      try {
        const content = await file.text();
        const prRes = await fetch('/api/lrc/lut/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, content }),
        });
        const parsed = await prRes.json();
        if (!prRes.ok) throw new Error(parsed.error || 'Parse failed');
        let pname = '';
        let pdata = null;
        if (parsed.kind === 'cube') {
          pname = (parsed.title || file.name.replace(/\.cube$/i, '')).trim().slice(0, 80);
          pdata = { V: { lrc: { lut: { title: pname, size: parsed.size, table: parsed.table } } } };
        } else {
          pname = (parsed.name || file.name.replace(/\.(xmp|lrtemplate)$/i, '')).trim().slice(0, 80);
          const cleanV = {};
          const noCopy = typeof NOCOPY !== 'undefined' && Array.isArray(NOCOPY) ? NOCOPY : [];
          for (const [k, v] of Object.entries(parsed.V || {})) {
            if (!noCopy.includes(k)) cleanV[k] = v;
          }
          if (parsed.lrc && typeof parsed.lrc === 'object') cleanV.lrc = parsed.lrc;
          pdata = { V: cleanV, pts: parsed.pts || null };
        }
        const saveRes = await fetch('/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: pname, data: pdata }),
        });
        if (saveRes.ok) {
          okCount++;
          lastName = pname;
        }
      } catch (err) {
        if (window.sgNotifyError) {
          window.sgNotifyError({
            code: 'ERR_IMPORT_DECODE_FAILED',
            title: `Could not import preset "${file.name}"`,
            message: String(err && err.message || err),
            onRetry: () => importDroppedPresets([file]),
          });
        }
      }
    }
    if (okCount > 0) {
      if (typeof loadPresets === 'function') await loadPresets();
      if (typeof st !== 'undefined' && st) {
        st.textContent = `Imported ${okCount} preset${okCount === 1 ? '' : 's'}${lastName ? ` ("${lastName}")` : ''} via drag & drop.`;
      }
    }
  }

  let dragDepth = 0;
  let hideForceTimer = 0;

  function showOverlay() {
    clearTimeout(hideForceTimer);
    const ov = ensureOverlay();
    ov.hidden = false;
    requestAnimationFrame(() => ov.classList.add('is-active'));
  }

  function hideOverlay() {
    dragDepth = 0;
    const ov = document.getElementById('sg-dnd-overlay');
    if (!ov) return;
    ov.classList.remove('is-active');
    clearTimeout(hideForceTimer);
    hideForceTimer = setTimeout(() => {
      if (dragDepth === 0) ov.hidden = true;
    }, 160);
  }

  function isHandledByModal(target) {
    try {
      return Boolean(document.querySelector(OWN_DROP_SEL)) && Boolean(target && target.closest && target.closest(OWN_DROP_SEL));
    } catch (_) {
      return false;
    }
  }

  window.addEventListener('dragenter', (e) => {
    if (!hasExternalFiles(e.dataTransfer)) return;
    if (isHandledByModal(e.target)) return;
    dragDepth++;
    showOverlay();
  });

  window.addEventListener('dragover', (e) => {
    if (!hasExternalFiles(e.dataTransfer)) return;
    if (isHandledByModal(e.target)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });

  window.addEventListener('dragleave', (e) => {
    if (!hasExternalFiles(e.dataTransfer)) return;
    if (dragDepth > 0) dragDepth--;
    if (dragDepth === 0 || (e.clientX <= 0 && e.clientY <= 0)) {
      hideOverlay();
    }
  });

  window.addEventListener('drop', async (e) => {
    if (!hasExternalFiles(e.dataTransfer)) return;
    if (e.defaultPrevented || isHandledByModal(e.target)) {
      hideOverlay();
      return;
    }
    e.preventDefault();
    hideOverlay();

    const files = await extractDroppedFiles(e.dataTransfer);
    if (!files.length) return;

    const presetFiles = files.filter((f) => PRESET_RE.test(f.name || ''));
    const photoFiles = files.filter((f) => !PRESET_RE.test(f.name || ''));

    if (presetFiles.length) {
      await importDroppedPresets(presetFiles);
    }
    if (photoFiles.length) {
      if (typeof window.runBatchFileImport === 'function') {
        await window.runBatchFileImport(photoFiles);
      } else if (typeof runBatchFileImport === 'function') {
        await runBatchFileImport(photoFiles);
      } else if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          message: 'Batch importer is not ready yet. Please try again.',
          onRetry: () => {
            if (typeof window.runBatchFileImport === 'function') return window.runBatchFileImport(photoFiles);
            if (typeof runBatchFileImport === 'function') return runBatchFileImport(photoFiles);
            return false;
          },
        });
      }
    }
  });

  window.addEventListener('dragend', hideOverlay);
  window.addEventListener('blur', hideOverlay);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideOverlay();
  });

  // ===== In-App Thumbnail Drag-to-Collection =====
  let activeDragIds = [];
  let dockEl = null;

  async function addIdsToCollection(collId, collName, ids) {
    if (!collId || !ids.length) return;
    try {
      const r = await fetch(`/collections/${collId}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (typeof loadColls === 'function') await loadColls();
      if (typeof st !== 'undefined' && st) {
        st.textContent = `Added ${ids.length} photo${ids.length === 1 ? '' : 's'} to "${collName || 'collection'}".`;
      }
    } catch (err) {
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Could not add to collection',
          message: String(err && err.message || err),
          onRetry: () => addIdsToCollection(collId, collName, ids),
        });
      }
    }
  }

  function showCollectionDock(ids) {
    const fcEl = document.getElementById('fc');
    if (!fcEl) return;
    const opts = Array.from(fcEl.options || []).filter((o) => o.value);
    if (!opts.length) return;
    if (!dockEl) {
      dockEl = document.createElement('div');
      dockEl.id = 'sg-coll-dropdock';
      document.body.appendChild(dockEl);
    }
    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    dockEl.innerHTML = `<span class="sg-cdd-lbl">Drop ${ids.length} photo${ids.length === 1 ? '' : 's'} into:</span>` +
      opts.slice(0, 8).map((o) => {
        const cleanName = String(o.textContent || '').replace(/\s*\(\d+\)\s*$/, '');
        return `<div class="sg-cdd-chip" data-coll-id="${esc(o.value)}" data-coll-name="${esc(cleanName)}">${esc(cleanName)}</div>`;
      }).join('');
    dockEl.hidden = false;

    dockEl.querySelectorAll('.sg-cdd-chip').forEach((chip) => {
      chip.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        chip.classList.add('is-over');
      });
      chip.addEventListener('dragleave', () => chip.classList.remove('is-over'));
      chip.addEventListener('drop', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        chip.classList.remove('is-over');
        const cid = chip.dataset.collId;
        const cname = chip.dataset.collName;
        const idsToAdd = [...activeDragIds];
        hideCollectionDock();
        await addIdsToCollection(cid, cname, idsToAdd);
      });
    });
  }

  function hideCollectionDock() {
    if (dockEl) dockEl.hidden = true;
    document.querySelectorAll('.sg-dragging').forEach((el) => el.classList.remove('sg-dragging'));
    document.querySelectorAll('.sg-drop-hover').forEach((el) => el.classList.remove('sg-drop-hover'));
  }

  const thEl = document.getElementById('th');
  if (thEl) {
    thEl.addEventListener('dragstart', (e) => {
      const img = e.target && e.target.closest ? e.target.closest('img[data-id]') : null;
      if (!img) return;
      const pid = +img.dataset.id;
      const selected = typeof window.getSelectedPhotoIds === 'function' ? window.getSelectedPhotoIds() : [];
      activeDragIds = selected.includes(pid) && selected.length > 1 ? selected : [pid];
      img.classList.add('sg-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.setData(INTERNAL_MIME, JSON.stringify(activeDragIds));
        e.dataTransfer.setData('text/plain', String(pid));
        e.dataTransfer.effectAllowed = 'copy';
      }
      showCollectionDock(activeDragIds);
    });
    thEl.addEventListener('dragend', () => {
      activeDragIds = [];
      hideCollectionDock();
    });
  }

  // Allow dropping dragged photos onto the Collections dropdowns directly too
  for (const sid of ['fc', 'ac']) {
    const sel = document.getElementById(sid);
    if (!sel) continue;
    sel.addEventListener('dragover', (e) => {
      if (!activeDragIds.length) return;
      e.preventDefault();
      sel.classList.add('sg-drop-hover');
    });
    sel.addEventListener('dragleave', () => sel.classList.remove('sg-drop-hover'));
    sel.addEventListener('drop', async (e) => {
      if (!activeDragIds.length) return;
      e.preventDefault();
      sel.classList.remove('sg-drop-hover');
      const val = sel.value;
      if (val) {
        const name = sel.options[sel.selectedIndex]?.textContent?.replace(/\s*\(\d+\)\s*$/, '') || 'collection';
        const idsToAdd = [...activeDragIds];
        hideCollectionDock();
        await addIdsToCollection(val, name, idsToAdd);
      }
    });
  }

  // Expose helper for programmatic tests & diagnostics
  window.sgDragDrop = {
    extractDroppedFiles,
    showOverlay,
    hideOverlay,
    version: '1.86.6',
  };
})();
