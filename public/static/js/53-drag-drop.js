/* Photorium Global Drag & Drop Import (Photos, Recursive RAW Folders, Presets, LUTs & Lens Profiles) v1.86.8 */
(() => {
  'use strict';
  if (window.__SG_DRAG_DROP_INIT__) return;
  window.__SG_DRAG_DROP_INIT__ = true;

  const PRESET_EXT_RE = /\.(xmp|lrtemplate|cube)$/i;
  const LCP_EXT_RE = /\.(lcp|xml|json)$/i;
  const JUNK_DIRS = new Set([
    '__macosx',
    '$recycle.bin',
    'system volume information',
    '.trash',
    '.trashes',
    '.git',
    'node_modules',
    '.thumbs',
  ]);
  const JUNK_FILES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini']);

  function isIgnoredEntryName(name, isDir) {
    const base = String(name || '').trim().toLowerCase();
    if (!base) return true;
    if (base.startsWith('._') || base.startsWith('.')) return true;
    return isDir ? JUNK_DIRS.has(base) : JUNK_FILES.has(base);
  }

  function hasFilePayload(dt) {
    if (!dt || !dt.types) return false;
    try {
      return Array.from(dt.types).includes('Files');
    } catch (_) {
      return false;
    }
  }

  function readAllDirectoryEntries(dirEntry) {
    return new Promise((resolve) => {
      const reader = dirEntry.createReader();
      const entries = [];
      const readNext = () => {
        try {
          reader.readEntries(
            (batch) => {
              if (!batch || !batch.length) return resolve(entries);
              entries.push(...batch);
              readNext();
            },
            () => resolve(entries)
          );
        } catch (_) {
          resolve(entries);
        }
      };
      readNext();
    });
  }

  function readFileFromEntry(fileEntry) {
    return new Promise((resolve) => {
      try {
        fileEntry.file(
          (f) => resolve(f || null),
          () => resolve(null)
        );
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function walkEntry(entry, outFiles, seenKeys) {
    if (!entry) return;
    if (entry.isDirectory) {
      if (isIgnoredEntryName(entry.name, true)) return;
      const children = await readAllDirectoryEntries(entry);
      for (const child of children) {
        await walkEntry(child, outFiles, seenKeys);
      }
      return;
    }
    if (entry.isFile) {
      if (isIgnoredEntryName(entry.name, false)) return;
      const file = await readFileFromEntry(entry);
      if (!file || isIgnoredEntryName(file.name, false)) return;
      const key = `${entry.fullPath || file.webkitRelativePath || file.name}:${file.size}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        outFiles.push(file);
      }
    }
  }

  async function collectDroppedFiles(dt) {
    const out = [];
    const seen = new Set();
    const items = dt && dt.items ? Array.from(dt.items) : [];
    const entries = items
      .map((it) => (it && it.kind === 'file' && typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null))
      .filter(Boolean);

    if (entries.length) {
      for (const entry of entries) {
        await walkEntry(entry, out, seen);
      }
      if (out.length) return out;
    }

    const rawFiles = dt && dt.files ? Array.from(dt.files) : [];
    for (const f of rawFiles) {
      if (!f || isIgnoredEntryName(f.name, false)) continue;
      const key = `${f.webkitRelativePath || f.name}:${f.size}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(f);
      }
    }
    return out;
  }

  async function importPresetFiles(presetFiles) {
    const stEl = document.getElementById('st');
    const bpEl = document.getElementById('bp');
    let imported = 0;
    let lastVal = '';
    let lastName = '';
    const failed = [];
    const errMsgs = [];

    for (const file of presetFiles) {
      try {
        const content = await file.text();
        const res = await fetch('/api/lrc/lut/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, content }),
        });
        const parsed = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(parsed.error || `HTTP ${res.status}`);

        let pname = '';
        let pdata = null;
        if (parsed.kind === 'cube') {
          pname = String(parsed.title || file.name.replace(/\.cube$/i, '')).trim().slice(0, 80);
          pdata = { V: { lrc: { lut: { title: pname, size: parsed.size, table: parsed.table } } } };
        } else {
          pname = String(parsed.name || file.name.replace(/\.(xmp|lrtemplate)$/i, '')).trim().slice(0, 80);
          const cleanV = { ...(parsed.V || {}) };
          if (parsed.lrc && typeof parsed.lrc === 'object') cleanV.lrc = parsed.lrc;
          pdata = { V: cleanV, pts: parsed.pts || null };
        }

        const saveRes = await fetch('/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: pname, data: pdata }),
        });
        if (!saveRes.ok) throw new Error(`Could not save preset "${pname}" (HTTP ${saveRes.status})`);
        const sj = await saveRes.json().catch(() => ({}));
        lastVal = sj.id ? `s${sj.id}` : '';
        lastName = pname;
        imported++;
      } catch (err) {
        failed.push(file);
        errMsgs.push(`${file.name}: ${err && err.message ? err.message : err}`);
      }
    }

    if (imported > 0) {
      if (typeof window.loadPresets === 'function') await window.loadPresets();
      if (bpEl && lastVal) bpEl.value = lastVal;
      try {
        if (lastVal) localStorage.setItem('studio.lrcQuickPreset', lastVal);
      } catch (_) {}
      if (typeof window.syncBatchPresetUi === 'function') window.syncBatchPresetUi();
      if (stEl) {
        stEl.textContent = `Imported ${imported} dropped preset${imported > 1 ? 's' : ''}${lastName ? ` ("${lastName}")` : ''}.`;
      }
    }

    if (failed.length && window.sgNotifyError) {
      window.sgNotifyError({
        code: 'ERR_APP_INTERNAL',
        title: `Failed to import ${failed.length} preset${failed.length > 1 ? 's' : ''}`,
        message: errMsgs[0] || 'Could not parse dropped preset file.',
        details: errMsgs,
        retryLabel: `Retry Presets (${failed.length})`,
        onRetry: () => importPresetFiles(failed),
      });
    }
  }

  async function importLcpFiles(lcpFiles) {
    const stEl = document.getElementById('st');
    let imported = 0;
    const failed = [];
    const errMsgs = [];

    for (const file of lcpFiles) {
      try {
        const content = await file.text();
        const res = await fetch('/api/lrc/lens-profiles/import-lcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, content }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
        imported++;
      } catch (err) {
        failed.push(file);
        errMsgs.push(`${file.name}: ${err && err.message ? err.message : err}`);
      }
    }

    if (imported > 0 && stEl) {
      stEl.textContent = `Imported ${imported} lens profile${imported > 1 ? 's' : ''} (.lcp / XML / JSON).`;
      try {
        window.dispatchEvent(new CustomEvent('sg:lcp-imported', { detail: { count: imported } }));
      } catch (_) {}
    }

    if (failed.length && window.sgNotifyError) {
      window.sgNotifyError({
        code: 'ERR_APP_INTERNAL',
        title: `Failed to import ${failed.length} lens profile${failed.length > 1 ? 's' : ''}`,
        message: errMsgs[0] || 'Could not parse lens profile file.',
        details: errMsgs,
        retryLabel: `Retry Profiles (${failed.length})`,
        onRetry: () => importLcpFiles(failed),
      });
    }
  }

  async function handleDroppedFiles(files) {
    const list = Array.from(files || []).filter(Boolean);
    if (!list.length) {
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = 'No supported files found in dropped selection.';
      return;
    }

    const presetFiles = [];
    const lcpFiles = [];
    const photoFiles = [];

    for (const f of list) {
      const name = String(f.name || '');
      if (PRESET_EXT_RE.test(name)) presetFiles.push(f);
      else if (LCP_EXT_RE.test(name)) lcpFiles.push(f);
      else photoFiles.push(f);
    }

    if (presetFiles.length) await importPresetFiles(presetFiles);
    if (lcpFiles.length) await importLcpFiles(lcpFiles);
    if (photoFiles.length) {
      if (typeof window.runBatchFileImport === 'function') {
        await window.runBatchFileImport(photoFiles);
      } else {
        const stEl = document.getElementById('st');
        if (stEl) stEl.textContent = 'Studio import pipeline is still initializing — please try dropping again.';
      }
    }
  }

  function ensureOverlay() {
    if (!document.getElementById('sg-drop-overlay-css')) {
      const style = document.createElement('style');
      style.id = 'sg-drop-overlay-css';
      style.textContent = `
        #sg-drop-overlay{position:fixed;inset:0;z-index:2147482800;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(4,9,22,.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);pointer-events:none;opacity:0;transition:opacity .14s ease}
        #sg-drop-overlay[data-active="1"]{opacity:1}
        #sg-drop-overlay[hidden]{display:none}
        .sg-drop-card{max-width:520px;width:100%;padding:32px 28px;border-radius:20px;border:2px dashed rgba(61,214,255,.72);background:linear-gradient(180deg,rgba(12,22,48,.94),rgba(7,13,28,.96));box-shadow:0 24px 64px rgba(0,0,0,.65),0 0 36px rgba(61,214,255,.18);text-align:center;color:#f1f5f9;font-family:Inter,system-ui,-apple-system,sans-serif}
        .sg-drop-icon{width:54px;height:54px;margin:0 auto 14px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:rgba(61,214,255,.14);border:1px solid rgba(61,214,255,.4);color:#3dd6ff}
        .sg-drop-card h3{margin:0 0 8px;font-size:18px;font-weight:700;color:#fff}
        .sg-drop-card p{margin:0;font-size:12.5px;line-height:1.5;color:#cbd5e1}
      `;
      document.head.appendChild(style);
    }

    let ov = document.getElementById('sg-drop-overlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'sg-drop-overlay';
      ov.hidden = true;
      ov.setAttribute('aria-hidden', 'true');
      ov.innerHTML = `
        <div class="sg-drop-card">
          <div class="sg-drop-icon">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V4"/>
              <path d="M7 9l5-5 5 5"/>
              <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>
            </svg>
          </div>
          <h3>Drop Photos, Folders, or Presets to Import</h3>
          <p>Supports JPEG, PNG, WebP, TIFF, HEIC, Canon .CR3 &amp; RAW folders (recursive), Lightroom .xmp / .lrtemplate / .cube, &amp; .lcp lens profiles.</p>
        </div>
      `;
      document.body.appendChild(ov);
    }
    return ov;
  }

  let dragDepth = 0;

  function showOverlay() {
    const ov = ensureOverlay();
    ov.hidden = false;
    ov.dataset.active = '1';
  }

  function hideOverlay() {
    dragDepth = 0;
    const ov = document.getElementById('sg-drop-overlay');
    if (!ov) return;
    ov.dataset.active = '0';
    ov.hidden = true;
  }

  window.addEventListener('dragenter', (ev) => {
    if (!hasFilePayload(ev.dataTransfer)) return;
    ev.preventDefault();
    dragDepth++;
    showOverlay();
  }, true);

  window.addEventListener('dragover', (ev) => {
    if (!hasFilePayload(ev.dataTransfer)) return;
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    showOverlay();
  }, true);

  window.addEventListener('dragleave', (ev) => {
    if (!hasFilePayload(ev.dataTransfer)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 || !ev.relatedTarget) {
      hideOverlay();
    }
  }, true);

  window.addEventListener('drop', async (ev) => {
    if (!hasFilePayload(ev.dataTransfer)) {
      hideOverlay();
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    const dt = ev.dataTransfer;
    hideOverlay();
    try {
      const getNativePath = window.__PHOTORIUM_DESKTOP__ && typeof window.__PHOTORIUM_DESKTOP__.getPathForFile === 'function'
        ? window.__PHOTORIUM_DESKTOP__.getPathForFile
        : null;
      if (getNativePath && typeof window.runDesktopFolderPaths === 'function' && dt && dt.files && dt.files.length) {
        const nativePaths = [];
        const rawDropped = Array.from(dt.files);
        let hasPresetOrLcp = false;
        for (const f of rawDropped) {
          const n = String(f.name || '');
          if (PRESET_EXT_RE.test(n) || LCP_EXT_RE.test(n)) {
            hasPresetOrLcp = true;
            break;
          }
          const p = getNativePath(f);
          if (p) nativePaths.push(p);
        }
        if (!hasPresetOrLcp && nativePaths.length === rawDropped.length) {
          await window.runDesktopFolderPaths(nativePaths);
          return;
        }
      }
      const files = await collectDroppedFiles(dt);
      await handleDroppedFiles(files);
    } catch (err) {
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Drag & drop import failed',
          message: err && err.message ? err.message : 'Could not read dropped files or folder.',
        });
      }
    }
  }, true);

  window.addEventListener('blur', hideOverlay);
  window.sgDragDrop = {
    collectDroppedFiles,
    handleDroppedFiles,
    importPresetFiles,
    importLcpFiles,
  };
})();
