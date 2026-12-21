/* ===== Photorium: In-App AI File Sorter Window & Two-Folders Visual Identity ===== */
(function () {
  'use strict';

  const TWO_FOLDERS_SVG =
    '<svg class="sg-two-folders-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l1.6 1.8h7.2A1.5 1.5 0 0 1 19 8.3v2.2"/>' +
    '<path d="M5.5 10.5A1.5 1.5 0 0 1 7 9h4.1l1.5 1.7h6.9A1.5 1.5 0 0 1 21 12.2v6.3a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 18.5v-8z" fill="currentColor" fill-opacity="0.14"/>' +
    '</svg>';

  const RAW_EXTS = new Set(['dng', 'cr2', 'cr3', 'nef', 'nrw', 'arw', 'raf', 'orf', 'rw2', 'pef', 'srw']);
  const IMG_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'bmp', 'heic', 'heif', 'avif', 'gif']);
  const VID_EXTS = new Set(['mp4', 'mov', 'webm', 'm4v', 'avi', 'mkv']);
  const DOC_EXTS = new Set(['pdf', 'txt', 'md', 'csv', 'json', 'xmp', 'doc', 'docx', 'xls', 'xlsx']);

  let dlgEl = null;
  let sourceType = 'library'; // 'library' | 'local'
  let libraryScope = 'all'; // 'all' | 'selected' | 'collection'
  let localItems = []; // [{ id, file, name, relPath, ext, size, lastModified, category, url, width, height, meanLuma }]
  let customRules = []; // [{ folderName, match }]
  let viewTab = 'tree'; // 'tree' | 'table'
  let currentPlan = null; // { mode: 'library'|'local', summary, collections: [...], flagChanges: [...], keywordAdds: [...], localFolders: [...] }
  let isBusy = false;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtBytes(bytes) {
    const b = Number(bytes || 0);
    if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  function getExt(name) {
    const parts = String(name || '').toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
  }

  function classifyExt(ext) {
    if (ext === 'jpg' || ext === 'jpeg') return { group: 'Images/JPEG', badge: 'JPEG' };
    if (RAW_EXTS.has(ext)) return { group: 'Images/RAW', badge: 'RAW' };
    if (IMG_EXTS.has(ext)) return { group: 'Images/PNG & Graphics', badge: ext.toUpperCase() };
    if (VID_EXTS.has(ext)) return { group: 'Videos', badge: 'VIDEO' };
    if (DOC_EXTS.has(ext)) return { group: 'Documents & Sidecars', badge: 'DOC' };
    return { group: 'Other Files', badge: ext ? ext.toUpperCase() : 'FILE' };
  }

  // Pure-JS CRC32 & STORE ZIP builder (works offline for local sorted downloads)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  async function buildZipBlob(entries) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const ent of entries) {
      const nameBytes = enc.encode(ent.path);
      const data = new Uint8Array(await ent.file.arrayBuffer());
      const crc = crc32(data);
      const len = data.length;

      const lh = new ArrayBuffer(30);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, len, true);
      lv.setUint32(22, len, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);

      localParts.push(new Uint8Array(lh), nameBytes, data);

      const ch = new ArrayBuffer(46);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, len, true);
      cv.setUint32(24, len, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);

      centralParts.push(new Uint8Array(ch), nameBytes);
      offset += 30 + nameBytes.length + len;
    }

    const centralSize = centralParts.reduce((s, a) => s + a.length, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
  }

  async function inspectLocalImageDimensions(file) {
    if (!/\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(file.name)) return null;
    try {
      const url = URL.createObjectURL(file);
      window.sgResourceGuard?.trackBlobUrl(url);
      const res = await new Promise((resolve) => {
        const im = new Image();
        im.onload = () => {
          let luma = 0.5;
          let sat = 0.2;
          try {
            const cv = document.createElement('canvas');
            cv.width = 32;
            cv.height = 32;
            const ctx = cv.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(im, 0, 0, 32, 32);
            const d = ctx.getImageData(0, 0, 32, 32).data;
            let sumL = 0, sumS = 0;
            for (let i = 0; i < 1024; i++) {
              const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
              sumL += 0.2126 * r + 0.7152 * g + 0.0722 * b;
              sumS += Math.max(r, g, b) - Math.min(r, g, b);
            }
            luma = sumL / 1024;
            sat = sumS / 1024;
          } catch (_) {}
          resolve({ url, width: im.naturalWidth, height: im.naturalHeight, luma, sat });
        };
        im.onerror = () => {
          window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(url) : URL.revokeObjectURL(url);
          resolve(null);
        };
        im.src = url;
      });
      return res;
    } catch (_) {
      return null;
    }
  }

  function releaseLocalPreviewUrls() {
    for (const old of localItems) {
      if (old.previewUrl) {
        if (window.sgResourceGuard) window.sgResourceGuard.revokeBlobUrl(old.previewUrl);
        else try { URL.revokeObjectURL(old.previewUrl); } catch (_) {}
        old.previewUrl = '';
      }
    }
  }

  async function ingestLocalFileList(filePairs) {
    releaseLocalPreviewUrls();
    const next = [];
    for (let i = 0; i < filePairs.length; i++) {
      const { file, relPath } = filePairs[i];
      if (!file || file.name.startsWith('.')) continue;
      const ext = getExt(file.name);
      const cls = classifyExt(ext);
      const probe = next.length < 180 ? await inspectLocalImageDimensions(file) : null;
      next.push({
        id: 'lf_' + i + '_' + file.name,
        file,
        name: file.name,
        relPath: relPath || file.webkitRelativePath || file.name,
        ext,
        group: cls.group,
        badge: cls.badge,
        size: file.size || 0,
        dateStr: file.lastModified ? new Date(file.lastModified).toISOString().slice(0, 10) : 'Undated',
        previewUrl: probe?.url || '',
        width: probe?.width || 0,
        height: probe?.height || 0,
        luma: probe?.luma ?? 0.5,
        sat: probe?.sat ?? 0.2,
      });
    }
    localItems = next;
    sourceType = 'local';
    currentPlan = null;
    buildPreviewPlan();
  }

  async function readDirectoryHandleRecursive(dirHandle, prefix = '') {
    const out = [];
    for await (const entry of dirHandle.values()) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === 'file') {
        const file = await entry.getFile();
        out.push({ file, relPath: rel });
      } else if (entry.kind === 'directory' && out.length < 1500) {
        const sub = await readDirectoryHandleRecursive(entry, rel);
        out.push(...sub);
      }
    }
    return out;
  }

  async function readDroppedEntries(dataTransfer) {
    const out = [];
    const items = [...(dataTransfer?.items || [])];
    const readEntry = (ent, prefix = '') =>
      new Promise((resolve) => {
        if (!ent) return resolve();
        if (ent.isFile) {
          ent.file(
            (f) => {
              out.push({ file: f, relPath: prefix ? `${prefix}/${f.name}` : f.name });
              resolve();
            },
            () => resolve()
          );
        } else if (ent.isDirectory) {
          const rdr = ent.createReader();
          const all = [];
          const step = () => {
            rdr.readEntries(async (batch) => {
              if (!batch || !batch.length) {
                for (const child of all) await readEntry(child, prefix ? `${prefix}/${ent.name}` : ent.name);
                resolve();
              } else {
                all.push(...batch);
                step();
              }
            }, () => resolve());
          };
          step();
        } else resolve();
      });

    const entries = items.map((it) => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
    if (entries.length) {
      for (const ent of entries) await readEntry(ent, '');
      return out;
    }
    return [...(dataTransfer?.files || [])].map((f) => ({ file: f, relPath: f.name }));
  }

  function getSelectedCriteria() {
    if (!dlgEl) return ['filetype', 'date', 'scene', 'duplicates'];
    return [...dlgEl.querySelectorAll('.sg-srt-crit input:checked')].map((cb) => cb.value);
  }

  function setStatus(msg, progressPct) {
    if (!dlgEl) return;
    const msgEl = dlgEl.querySelector('#sg-srt-status');
    const progEl = dlgEl.querySelector('#sg-srt-prog');
    if (msgEl && msg) msgEl.textContent = msg;
    if (progEl) {
      if (progressPct == null) progEl.hidden = true;
      else {
        progEl.hidden = false;
        progEl.value = Math.max(0, Math.min(100, progressPct));
      }
    }
  }

  function buildLocalPreviewPlan(criteriaList) {
    const criteria = new Set(criteriaList);
    const folderMap = new Map();
    const pushToFolder = (folderPath, item, reason) => {
      if (!folderMap.has(folderPath)) {
        folderMap.set(folderPath, { name: folderPath, accepted: true, reason, items: [] });
      }
      folderMap.get(folderPath).items.push(item);
    };

    for (const item of localItems) {
      let matchedCustom = false;
      const hay = `${item.name} ${item.relPath} ${item.ext}`.toLowerCase();
      for (const rule of customRules) {
        const tokens = String(rule.match || '').toLowerCase().split(/[,|]+/).map((s) => s.trim()).filter(Boolean);
        if (tokens.some((tok) => hay.includes(tok))) {
          pushToFolder(rule.folderName, item, `Matched rule "${rule.match}"`);
          matchedCustom = true;
          break;
        }
      }
      if (matchedCustom) continue;

      if (criteria.has('filetype')) {
        if (criteria.has('date') && item.dateStr !== 'Undated') {
          pushToFolder(`${item.group}/${item.dateStr.slice(0, 7)}`, item, 'File type + month');
        } else {
          pushToFolder(item.group, item, 'By file type');
        }
        continue;
      }

      if (criteria.has('scene') && item.width > 0) {
        let sceneDir = 'Balanced Color';
        if (item.sat < 0.045) sceneDir = 'Monochrome & B&W';
        else if (item.luma < 0.28) sceneDir = 'Night & Low-Key';
        else if (item.width > item.height * 1.65) sceneDir = 'Wide & Panoramic';
        else if (item.height > item.width) sceneDir = 'Portrait Framing';
        pushToFolder(`Scenes/${sceneDir}`, item, 'AI scene lighting & framing');
        continue;
      }

      if (criteria.has('date')) {
        pushToFolder(`By Date/${item.dateStr}`, item, 'By capture/modified date');
        continue;
      }

      pushToFolder(item.group, item, 'Auto-categorized');
    }

    const folders = [...folderMap.values()].sort((a, b) => a.name.localeCompare(b.name));
    return {
      mode: 'local',
      summary: `Preview ready: ${localItems.length} local file(s) staged into ${folders.length} destination folder(s). No disk writes yet.`,
      localFolders: folders,
      collections: [],
      flagChanges: [],
      keywordAdds: [],
    };
  }

  async function buildPreviewPlan() {
    if (!dlgEl) return;
    const criteria = getSelectedCriteria();
    if (sourceType === 'local') {
      currentPlan = buildLocalPreviewPlan(criteria);
      setStatus(currentPlan.summary, null);
      renderWorkspace();
      return;
    }

    setStatus('Analyzing & building Library preview...', 35);
    try {
      const selIds = typeof batchIds === 'function' ? batchIds() : [];
      const collEl = document.getElementById('fc');
      const analyzePayload = {
        scope: libraryScope,
        ids: selIds,
        collectionId: collEl ? collEl.value : '',
      };

      // Run fast offline analysis first if photos lack cached telemetry
      const anaRes = await fetch('/api/sort/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(analyzePayload),
      });
      if (anaRes.ok) {
        const aj = await anaRes.json();
        if (aj.id && aj.status !== 'completed') {
          for (let tries = 0; tries < 100; tries++) {
            await new Promise((r) => setTimeout(r, 50));
            const stRes = await fetch('/api/sort/jobs/' + aj.id);
            if (!stRes.ok) break;
            const sj = await stRes.json();
            setStatus(sj.message || 'Analyzing photos...', sj.progress || 50);
            if (sj.status === 'completed' || sj.status === 'stopped' || sj.status === 'failed') break;
          }
        }
      }

      const prevRes = await fetch('/api/sort/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...analyzePayload,
          criteria,
          customRules,
        }),
      });
      const prevJson = await prevRes.json();
      currentPlan = { mode: 'library', ...prevJson };
      setStatus('Preview ready — review destination folders below before confirming.', null);
      renderWorkspace();
    } catch (err) {
      setStatus('Preview error: ' + (err?.message || err), null);
    }
  }

  async function executeSortPlan() {
    if (!currentPlan || isBusy) return;
    isBusy = true;
    renderFooterState();

    try {
      if (currentPlan.mode === 'library') {
        setStatus('Applying non-destructive AI sort to Photorium Library...', 60);
        const r = await fetch('/api/sort/apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentPlan),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Failed to apply library sort.');
        if (typeof loadColls === 'function') await loadColls();
        if (typeof refresh === 'function') await refresh();
        const undoBtn = dlgEl.querySelector('#sg-srt-undo');
        if (undoBtn) undoBtn.disabled = false;
        setStatus(j.summary || 'AI File Sort applied cleanly to Photorium Library.', null);
        return;
      }

      // Local files mode -> Write into chosen destination folder if File System Access API available
      const acceptedFolders = (currentPlan.localFolders || []).filter((f) => f.accepted !== false);
      if (!acceptedFolders.length) {
        setStatus('Select at least one destination folder to export or write.', null);
        return;
      }

      if (typeof window.showDirectoryPicker === 'function') {
        if (window.sgRuntime && window.sgRuntime.getStatus().mode === 'web_lightweight') {
          window.sgRuntime.gateFeature('sorter_local_disk', () => executeSortPlan());
          return;
        }
        setStatus('Select a clean destination folder to write organized subfolders...', 15);
        const targetRoot = await window.showDirectoryPicker({ mode: 'readwrite' });
        let totalFiles = acceptedFolders.reduce((s, f) => s + f.items.length, 0);
        let written = 0;

        for (const folder of acceptedFolders) {
          const segments = folder.name.split('/').map((s) => s.replace(/[\\/:*?"<>|]/g, '-').trim()).filter(Boolean);
          let dirHandle = targetRoot;
          for (const seg of segments) {
            dirHandle = await dirHandle.getDirectoryHandle(seg, { create: true });
          }
          for (const item of folder.items) {
            const safeFile = item.name.replace(/[\\/:*?"<>|]/g, '-');
            const fh = await dirHandle.getFileHandle(safeFile, { create: true });
            const wr = await fh.createWritable();
            await wr.write(item.file);
            await wr.close();
            written++;
            setStatus(`Writing ${written}/${totalFiles}: ${folder.name}/${safeFile}`, Math.round((written / Math.max(1, totalFiles)) * 100));
          }
        }
        setStatus(`Organized ${written} file(s) across ${acceptedFolders.length} folder(s) cleanly on disk.`, null);
      } else {
        await downloadOrganizedZip();
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        setStatus('Folder destination picker cancelled — no files modified.', null);
      } else {
        setStatus('Sort execution notice: ' + (err?.message || err), null);
      }
    } finally {
      isBusy = false;
      renderFooterState();
    }
  }

  async function downloadOrganizedZip() {
    if (!currentPlan || currentPlan.mode !== 'local') return;
    const accepted = (currentPlan.localFolders || []).filter((f) => f.accepted !== false);
    const entries = [];
    for (const folder of accepted) {
      for (const item of folder.items) {
        const cleanFolder = folder.name.replace(/^\/+|\/+$/g, '');
        entries.push({ path: `${cleanFolder}/${item.name}`, file: item.file });
      }
    }
    if (!entries.length) return setStatus('No accepted folders to package.', null);
    if (entries.length > 20 && window.sgRuntime && window.sgRuntime.getStatus().mode === 'web_lightweight') {
      window.sgRuntime.gateFeature('sorter_local_disk', () => downloadOrganizedZip());
      return;
    }
    setStatus(`Building organized ZIP archive (${entries.length} files)...`, 50);
    const blob = await buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    window.sgResourceGuard?.trackBlobUrl(url);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Photorium-AI-Sorted-${new Date().toISOString().slice(0, 10)}.zip`;
    a.click();
    setTimeout(() => (window.sgResourceGuard ? window.sgResourceGuard.revokeBlobUrl(url) : URL.revokeObjectURL(url)), 60000);
    setStatus(`Downloaded organized ZIP (${entries.length} files across ${accepted.length} folders).`, null);
  }

  async function importLocalIntoLibrary() {
    const imgItems = localItems.filter((it) => IMG_EXTS.has(it.ext) || RAW_EXTS.has(it.ext));
    if (!imgItems.length) {
      return setStatus('No supported image or RAW files in local source to import.', null);
    }
    isBusy = true;
    renderFooterState();
    try {
      setStatus(`Importing ${imgItems.length} photo(s) into Photorium Library...`, 20);
      const fd = new FormData();
      for (const item of imgItems.slice(0, 150)) {
        fd.append('file', item.file, item.name);
      }
      const res = await fetch('/import', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('Import request failed (' + res.status + ')');
      if (typeof refresh === 'function') await refresh();
      sourceType = 'library';
      libraryScope = 'all';
      setStatus(`Imported ${imgItems.length} file(s) into Library — building organized AI folders...`, 65);
      await buildPreviewPlan();
    } catch (err) {
      setStatus('Import failed: ' + (err?.message || err), null);
    } finally {
      isBusy = false;
      renderFooterState();
    }
  }

  function applyNaturalLanguagePrompt(text) {
    const q = String(text || '').toLowerCase().trim();
    if (!q || !dlgEl) return;
    const setCb = (val, state) => {
      const cb = dlgEl.querySelector(`.sg-srt-crit input[value="${val}"]`);
      if (cb) cb.checked = !!state;
    };
    if (/raw|jpg|jpeg|type|format|png|video|doc/.test(q)) setCb('filetype', true);
    if (/date|day|month|session|chron/.test(q)) setCb('date', true);
    if (/blur|soft|sharp|quality|pick|best/.test(q)) setCb('blur', true);
    if (/dup|burst|similar|repeat/.test(q)) setCb('duplicates', true);
    if (/bw|mono|black/.test(q)) setCb('bw', true);
    if (/scene|portrait|night|landscape|subject|lighting/.test(q)) setCb('scene', true);
    if (/camera|lens|exif/.test(q)) setCb('camera', true);

    const ruleMatch = q.match(/(?:move|put|group|sort)\s+["']?([a-z0-9._\-\s]{2,24})["']?\s+(?:into|to|under)\s+["']?([a-z0-9_\-\s/]{2,30})["']?/i);
    if (ruleMatch) {
      customRules.push({ match: ruleMatch[1].trim(), folderName: ruleMatch[2].trim() });
      renderCustomRules();
    }
    buildPreviewPlan();
  }

  function renderCustomRules() {
    const box = dlgEl?.querySelector('#sg-srt-rules-list');
    if (!box) return;
    if (!customRules.length) {
      box.innerHTML = '<div class="sg-srt-sub">No custom keyword/extension rules added.</div>';
      return;
    }
    box.innerHTML = customRules
      .map(
        (r, i) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 7px;border-radius:6px;background:rgba(255,255,255,0.04);font-size:11.5px;">
          <span><code>${esc(r.match)}</code> &rarr; <b>${esc(r.folderName)}</b></span>
          <button type="button" class="sg-ss-btn" data-rm-rule="${i}" style="padding:2px 6px;">×</button>
        </div>`
      )
      .join('');
    box.querySelectorAll('[data-rm-rule]').forEach((b) => {
      b.onclick = () => {
        customRules.splice(Number(b.dataset.rmRule), 1);
        renderCustomRules();
        buildPreviewPlan();
      };
    });
  }

  function renderFooterState() {
    if (!dlgEl) return;
    const applyBtn = dlgEl.querySelector('#sg-srt-apply');
    const zipBtn = dlgEl.querySelector('#sg-srt-zip');
    const impBtn = dlgEl.querySelector('#sg-srt-import-lib');
    const prevBtn = dlgEl.querySelector('#sg-srt-refresh');
    if (prevBtn) prevBtn.disabled = isBusy;
    if (sourceType === 'library') {
      if (applyBtn) {
        applyBtn.textContent = 'Apply Sort to Library';
        applyBtn.disabled = isBusy || !currentPlan || !(currentPlan.collections?.length || currentPlan.flagChanges?.length);
      }
      if (zipBtn) zipBtn.hidden = true;
      if (impBtn) impBtn.hidden = true;
    } else {
      const hasFolders = !!(currentPlan && currentPlan.localFolders && currentPlan.localFolders.length);
      if (applyBtn) {
        applyBtn.textContent = typeof window.showDirectoryPicker === 'function' ? 'Write Sorted Folders to Disk' : 'Export Organized ZIP';
        applyBtn.disabled = isBusy || !hasFolders;
      }
      if (zipBtn) {
        zipBtn.hidden = false;
        zipBtn.disabled = isBusy || !hasFolders;
      }
      if (impBtn) {
        impBtn.hidden = false;
        impBtn.disabled = isBusy || !localItems.length;
      }
    }
  }

  function renderWorkspace() {
    if (!dlgEl) return;
    const rightEl = dlgEl.querySelector('#sg-srt-right');
    const countLabel = dlgEl.querySelector('#sg-srt-src-count');
    const libCount = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.filter((p) => !p.master).length : 0;
    const activeCount = sourceType === 'local' ? localItems.length : libCount;
    if (countLabel) {
      countLabel.textContent = sourceType === 'local' ? `${activeCount} local file(s)` : `${activeCount} library photo(s)`;
    }

    const colls = currentPlan?.mode === 'library' ? currentPlan.collections || [] : currentPlan?.localFolders || [];
    const totalFlags = currentPlan?.mode === 'library' ? (currentPlan.flagChanges || []).length : 0;
    const totalFilesPlanned = colls.reduce((s, c) => s + (c.photoIds ? c.photoIds.length : c.items ? c.items.length : 0), 0);

    let listHtml = '';
    if (viewTab === 'table') {
      if (sourceType === 'local') {
        listHtml = localItems.length
          ? `<div style="display:flex;flex-direction:column;gap:5px">${localItems
              .slice(0, 120)
              .map(
                (it) => `<div class="sg-srt-tree-card" style="padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(it.name)}</b> <span class="sg-srt-sub">(${esc(it.relPath)})</span></span>
                  <span class="sg-ss-dims">${esc(it.badge)} · ${fmtBytes(it.size)} · ${esc(it.dateStr)}</span>
                </div>`
              )
              .join('')}</div>`
          : '<div class="sg-srt-sub">Choose a local folder, select files, or drag & drop files to inspect them here.</div>';
      } else {
        const list = (typeof PH !== 'undefined' ? PH.filter((p) => !p.master) : []).slice(0, 120);
        listHtml = list.length
          ? `<div style="display:flex;flex-direction:column;gap:5px">${list
              .map(
                (p) => `<div class="sg-srt-tree-card" style="padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(p.filename)}</b></span>
                  <span class="sg-ss-dims">${esc((p.ext || '').toUpperCase())} · ★${p.rating || 0} · ${esc(p.flag || 'none')}</span>
                </div>`
              )
              .join('')}</div>`
          : '<div class="sg-srt-sub">Photorium Library has no imported photos yet. Load a local folder or import photos!</div>';
      }
    } else if (currentPlan?.mode === 'local') {
      const folders = currentPlan.localFolders || [];
      listHtml = folders.length
        ? folders
            .map(
              (f, idx) => `<div class="sg-srt-tree-card">
                <div class="sg-srt-tree-head">
                  <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:600">
                    <input type="checkbox" class="sg-srt-fcb" data-fidx="${idx}" ${f.accepted !== false ? 'checked' : ''}>
                    ${TWO_FOLDERS_SVG}
                    <span>${esc(f.name)}/</span>
                  </label>
                  <span class="sg-ss-dims">${f.items.length} file(s) · ${esc(f.reason)}</span>
                </div>
                <div class="sg-srt-tree-files">
                  ${f.items
                    .slice(0, 12)
                    .map(
                      (it) => `<span class="sg-srt-file-chip" title="${esc(it.relPath)}">
                        ${it.previewUrl ? `<img src="${it.previewUrl}" alt="">` : ''}
                        <span>${esc(it.name)}</span>
                      </span>`
                    )
                    .join('')}
                  ${f.items.length > 12 ? `<span class="sg-srt-file-chip">+${f.items.length - 12} more</span>` : ''}
                </div>
              </div>`
            )
            .join('')
        : '<div class="sg-srt-sub">Load local files or pick a folder on the left to preview organized subfolders cleanly.</div>';
    } else {
      const libGroups = currentPlan?.collections || [];
      const flags = currentPlan?.flagChanges || [];
      listHtml = libGroups.length
        ? libGroups
            .map(
              (g, idx) => `<div class="sg-srt-tree-card">
                <div class="sg-srt-tree-head">
                  <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-weight:600">
                    <input type="checkbox" class="sg-srt-lcb" data-lidx="${idx}" ${g.accepted !== false ? 'checked' : ''}>
                    ${TWO_FOLDERS_SVG}
                    <span>${esc(g.name)}</span>
                  </label>
                  <span class="sg-ss-dims">${(g.photoIds || []).length} photo(s) · ${g.isNew ? 'New collection' : 'Existing'}</span>
                </div>
                <div class="sg-srt-tree-files">
                  ${(g.photoIds || [])
                    .slice(0, 10)
                    .map((pid) => `<span class="sg-srt-file-chip"><img src="/thumb/${pid}" alt="">#${pid}</span>`)
                    .join('')}
                  ${(g.photoIds || []).length > 10 ? `<span class="sg-srt-file-chip">+${g.photoIds.length - 10} more</span>` : ''}
                </div>
              </div>`
            )
            .join('') +
          (flags.length
            ? `<div class="sg-srt-tree-card"><div class="sg-srt-tree-head"><b>Flag Recommendations (${flags.length})</b><span class="sg-ss-dims">Non-destructive Pick / Reject tags</span></div><div class="sg-srt-sub" style="margin-top:5px">${flags
                .slice(0, 8)
                .map((f) => `#${f.photoId}: ${esc(f.flag)} (${esc(f.reason || '')})`)
                .join(' · ')}</div></div>`
            : '')
        : '<div class="sg-srt-sub">Press Refresh Preview or select sorting criteria on the left to inspect proposed folders.</div>';
    }

    rightEl.innerHTML = `
      <div class="sg-srt-stats">
        <div class="sg-srt-stat"><div class="sg-srt-stat-k">Source Items</div><div class="sg-srt-stat-v">${activeCount}</div></div>
        <div class="sg-srt-stat"><div class="sg-srt-stat-k">Target Folders</div><div class="sg-srt-stat-v">${colls.length}</div></div>
        <div class="sg-srt-stat"><div class="sg-srt-stat-k">Items Grouped</div><div class="sg-srt-stat-v">${totalFilesPlanned}</div></div>
        <div class="sg-srt-stat"><div class="sg-srt-stat-k">Quality Flags</div><div class="sg-srt-stat-v">${totalFlags}</div></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div style="display:flex;gap:6px">
          <button type="button" class="sg-ss-btn ${viewTab === 'tree' ? 'on' : ''}" id="sg-srt-tab-tree">Proposed Folder Tree</button>
          <button type="button" class="sg-ss-btn ${viewTab === 'table' ? 'on' : ''}" id="sg-srt-tab-table">Source File Inventory</button>
        </div>
        <span class="sg-srt-sub">${currentPlan?.summary ? esc(currentPlan.summary) : 'Zero changes applied until you click Apply / Export.'}</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px">${listHtml}</div>
    `;

    rightEl.querySelector('#sg-srt-tab-tree')?.addEventListener('click', () => {
      viewTab = 'tree';
      renderWorkspace();
    });
    rightEl.querySelector('#sg-srt-tab-table')?.addEventListener('click', () => {
      viewTab = 'table';
      renderWorkspace();
    });
    rightEl.querySelectorAll('.sg-srt-fcb').forEach((cb) => {
      cb.onchange = () => {
        if (currentPlan?.localFolders?.[Number(cb.dataset.fidx)]) {
          currentPlan.localFolders[Number(cb.dataset.fidx)].accepted = cb.checked;
          renderFooterState();
        }
      };
    });
    rightEl.querySelectorAll('.sg-srt-lcb').forEach((cb) => {
      cb.onchange = () => {
        if (currentPlan?.collections?.[Number(cb.dataset.lidx)]) {
          currentPlan.collections[Number(cb.dataset.lidx)].accepted = cb.checked;
          renderFooterState();
        }
      };
    });

    renderFooterState();
  }

  function ensureWindow() {
    if (dlgEl) return dlgEl;
    dlgEl = document.createElement('dialog');
    dlgEl.id = 'sg-sorter-window';
    dlgEl.setAttribute('aria-labelledby', 'sg-srt-win-title');
    dlgEl.innerHTML = `
      <div class="sg-srt-shell">
        <div class="sg-srt-header">
          <div class="sg-srt-brand">
            <div class="sg-srt-brand-ico">${TWO_FOLDERS_SVG}</div>
            <div>
              <h2 class="sg-srt-title" id="sg-srt-win-title">AI File Sorter</h2>
              <div class="sg-srt-sub">Intelligent Library & Local Folder Organizer · <span id="sg-srt-src-count" style="font-variant-numeric:tabular-nums">0 items</span></div>
            </div>
          </div>
          <div class="sg-srt-head-acts">
            <button type="button" class="sg-ss-btn" id="sg-srt-undo">Undo Last Library Sort</button>
            <button type="button" class="sg-ss-btn" id="sg-srt-close">Close</button>
          </div>
        </div>

        <div class="sg-srt-tabs">
          <button type="button" class="sg-srt-step on" data-srt-src="library">1. Photorium Library</button>
          <button type="button" class="sg-srt-step" data-srt-src="local">2. Local Computer Folders & Files</button>
          <span style="flex:1"></span>
          <input type="text" id="sg-srt-nl-input" class="sg-ss-input" style="max-width:300px" placeholder="AI prompt: e.g. Move RAW into Negatives...">
          <button type="button" class="sg-ss-btn" id="sg-srt-nl-btn">Apply AI Prompt</button>
        </div>

        <div class="sg-srt-body">
          <div class="sg-srt-left">
            <div id="sg-srt-eng-bar"></div>
            <div class="sg-srt-sec" id="sg-srt-lib-controls">
              <h4>Library Scope</h4>
              <select id="sg-srt-lib-scope" class="sg-ss-select">
                <option value="all">Entire Photorium Library</option>
                <option value="selected">Selected Photos Only</option>
                <option value="collection">Active Collection</option>
              </select>
            </div>

            <div class="sg-srt-sec">
              <h4>Load Local Folder / Files</h4>
              <div class="sg-srt-drop" id="sg-srt-drop">
                Drop a folder or files here to organize non-destructively
                <div class="sg-srt-src-btns">
                  <button type="button" class="sg-ss-btn" id="sg-srt-pick-dir">${TWO_FOLDERS_SVG} Pick Folder</button>
                  <button type="button" class="sg-ss-btn" id="sg-srt-pick-files">Pick Files</button>
                </div>
                <input type="file" id="sg-srt-dir-inp" webkitdirectory directory multiple hidden>
                <input type="file" id="sg-srt-files-inp" multiple hidden>
              </div>
            </div>

            <div class="sg-srt-sec">
              <h4>Sorting Rules & AI Criteria</h4>
              <div class="sg-srt-crit-grid">
                <label class="sg-srt-crit"><input type="checkbox" value="filetype" checked> File Type</label>
                <label class="sg-srt-crit"><input type="checkbox" value="date" checked> Date / Session</label>
                <label class="sg-srt-crit"><input type="checkbox" value="scene" checked> Scene & Mood</label>
                <label class="sg-srt-crit"><input type="checkbox" value="duplicates" checked> Duplicates</label>
                <label class="sg-srt-crit"><input type="checkbox" value="blur"> Blurry Rejects</label>
                <label class="sg-srt-crit"><input type="checkbox" value="camera"> Camera & Lens</label>
                <label class="sg-srt-crit"><input type="checkbox" value="orientation"> Orientation</label>
                <label class="sg-srt-crit"><input type="checkbox" value="bw"> B&amp;W Look</label>
                <label class="sg-srt-crit"><input type="checkbox" value="under"> Underexposed</label>
                <label class="sg-srt-crit"><input type="checkbox" value="over"> Overexposed</label>
              </div>
            </div>

            <div class="sg-srt-sec">
              <h4>Custom Folder Rule</h4>
              <div class="sg-srt-rule-row">
                <input type="text" id="sg-srt-rule-match" class="sg-ss-input" placeholder="Match (e.g. wedding,.dng)">
                <input type="text" id="sg-srt-rule-dest" class="sg-ss-input" placeholder="Folder (e.g. Client)">
                <button type="button" class="sg-ss-btn" id="sg-srt-rule-add">Add</button>
              </div>
              <div id="sg-srt-rules-list" style="display:flex;flex-direction:column;gap:4px;margin-top:7px"></div>
            </div>
          </div>

          <div class="sg-srt-right" id="sg-srt-right"></div>
        </div>

        <div class="sg-srt-footer">
          <div class="sg-srt-prog-wrap">
            <progress id="sg-srt-prog" max="100" value="0" hidden></progress>
            <span class="sg-srt-sub" id="sg-srt-status">Review destination tree before confirming.</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <button type="button" class="sg-ss-btn" id="sg-srt-refresh">Refresh Preview</button>
            <button type="button" class="sg-ss-btn" id="sg-srt-import-lib" hidden>Import into Library</button>
            <button type="button" class="sg-ss-btn" id="sg-srt-zip" hidden>Download Organized ZIP</button>
            <button type="button" class="sg-ss-btn pri" id="sg-srt-apply">Apply Sort</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dlgEl);
    if (window.sgAiEngine && typeof window.sgAiEngine.mount === 'function') {
      window.sgAiEngine.mount(dlgEl.querySelector('#sg-srt-eng-bar'), 'file_sorter', { compact: true });
    }

    dlgEl.querySelector('#sg-srt-close').onclick = () => {
      releaseLocalPreviewUrls();
      dlgEl.close();
    };
    dlgEl.querySelector('#sg-srt-refresh').onclick = () => buildPreviewPlan();
    dlgEl.querySelector('#sg-srt-apply').onclick = () => executeSortPlan();
    dlgEl.querySelector('#sg-srt-zip').onclick = () => downloadOrganizedZip();
    dlgEl.querySelector('#sg-srt-import-lib').onclick = () => importLocalIntoLibrary();

    dlgEl.querySelector('#sg-srt-undo').onclick = async () => {
      const r = await fetch('/api/sort/undo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json();
      if (r.ok) {
        if (typeof loadColls === 'function') await loadColls();
        if (typeof refresh === 'function') await refresh();
        setStatus(j.message || 'Restored library before last AI sort.', null);
      } else {
        setStatus(j.error || 'Nothing to undo.', null);
      }
    };

    dlgEl.querySelectorAll('[data-srt-src]').forEach((tabBtn) => {
      tabBtn.onclick = () => {
        sourceType = tabBtn.dataset.srtSrc;
        dlgEl.querySelectorAll('[data-srt-src]').forEach((b) => b.classList.toggle('on', b === tabBtn));
        dlgEl.querySelector('#sg-srt-lib-controls').hidden = sourceType !== 'library';
        buildPreviewPlan();
      };
    });

    dlgEl.querySelector('#sg-srt-lib-scope').onchange = (e) => {
      libraryScope = e.target.value;
      buildPreviewPlan();
    };

    dlgEl.querySelectorAll('.sg-srt-crit input').forEach((cb) => {
      cb.onchange = () => buildPreviewPlan();
    });

    dlgEl.querySelector('#sg-srt-rule-add').onclick = () => {
      const mEl = dlgEl.querySelector('#sg-srt-rule-match');
      const dEl = dlgEl.querySelector('#sg-srt-rule-dest');
      const match = (mEl.value || '').trim();
      const folderName = (dEl.value || '').trim();
      if (!match || !folderName) return setStatus('Enter both match keyword/extension and target folder name.', null);
      customRules.push({ match, folderName });
      mEl.value = '';
      dEl.value = '';
      renderCustomRules();
      buildPreviewPlan();
    };

    dlgEl.querySelector('#sg-srt-nl-btn').onclick = () => {
      const nlInp = dlgEl.querySelector('#sg-srt-nl-input');
      if (window.sgAiEngine) {
        const chk = window.sgAiEngine.ensureReady('file_sorter', {
          toolName: 'AI File Sorter',
          allowBuiltinFallback: true,
          onUseBuiltin: () => applyNaturalLanguagePrompt(nlInp?.value || ''),
          onRetry: () => applyNaturalLanguagePrompt(nlInp?.value || ''),
        });
        if (!chk.ok) return;
      }
      applyNaturalLanguagePrompt(nlInp?.value || '');
    };

    const dirInp = dlgEl.querySelector('#sg-srt-dir-inp');
    const filesInp = dlgEl.querySelector('#sg-srt-files-inp');

    dlgEl.querySelector('#sg-srt-pick-dir').onclick = async () => {
      if (typeof window.showDirectoryPicker === 'function') {
        try {
          const handle = await window.showDirectoryPicker({ mode: 'read' });
          setStatus('Scanning folder contents...', 25);
          const pairs = await readDirectoryHandleRecursive(handle);
          await ingestLocalFileList(pairs);
          dlgEl.querySelectorAll('[data-srt-src]').forEach((b) => b.classList.toggle('on', b.dataset.srtSrc === 'local'));
          dlgEl.querySelector('#sg-srt-lib-controls').hidden = true;
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      dirInp.click();
    };

    dlgEl.querySelector('#sg-srt-pick-files').onclick = () => filesInp.click();

    dirInp.onchange = async () => {
      const pairs = [...(dirInp.files || [])].map((f) => ({ file: f, relPath: f.webkitRelativePath || f.name }));
      dirInp.value = '';
      if (!pairs.length) return;
      dlgEl.querySelectorAll('[data-srt-src]').forEach((b) => b.classList.toggle('on', b.dataset.srtSrc === 'local'));
      dlgEl.querySelector('#sg-srt-lib-controls').hidden = true;
      await ingestLocalFileList(pairs);
    };

    filesInp.onchange = async () => {
      const pairs = [...(filesInp.files || [])].map((f) => ({ file: f, relPath: f.name }));
      filesInp.value = '';
      if (!pairs.length) return;
      dlgEl.querySelectorAll('[data-srt-src]').forEach((b) => b.classList.toggle('on', b.dataset.srtSrc === 'local'));
      dlgEl.querySelector('#sg-srt-lib-controls').hidden = true;
      await ingestLocalFileList(pairs);
    };

    const dropEl = dlgEl.querySelector('#sg-srt-drop');
    dropEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropEl.classList.add('dragover');
    });
    dropEl.addEventListener('dragleave', () => dropEl.classList.remove('dragover'));
    dropEl.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropEl.classList.remove('dragover');
      const pairs = await readDroppedEntries(e.dataTransfer);
      if (pairs.length) {
        dlgEl.querySelectorAll('[data-srt-src]').forEach((b) => b.classList.toggle('on', b.dataset.srtSrc === 'local'));
        dlgEl.querySelector('#sg-srt-lib-controls').hidden = true;
        await ingestLocalFileList(pairs);
      }
    });

    renderCustomRules();
    return dlgEl;
  }

  function openAiFileSorterWindow(opts) {
    ensureWindow();
    if (opts && opts.onlyDuplicates) {
      dlgEl.querySelectorAll('.sg-srt-crit input').forEach((cb) => {
        cb.checked = cb.value === 'duplicates';
      });
    }
    if (!dlgEl.open) dlgEl.showModal();
    renderWorkspace();
    buildPreviewPlan();
  }

  function decorateTwoFoldersTriggers() {
    // 1. Upgrade #sort-open-btn with Two-Folders SVG + intercept click cleanly to open the rich AI File Sorter window
    const sortOpenBtn = document.getElementById('sort-open-btn');
    if (sortOpenBtn) {
      if (!sortOpenBtn.dataset.twoFoldersUpgraded) {
        sortOpenBtn.dataset.twoFoldersUpgraded = '1';
        sortOpenBtn.innerHTML = `${TWO_FOLDERS_SVG}<span>AI File Sorter</span>`;
        sortOpenBtn.title = 'Open In-App AI File Sorter Window (Library & Local Folders)';
      }
      sortOpenBtn.onclick = (e) => {
        e.preventDefault();
        openAiFileSorterWindow();
      };
    }

    // 2. Upgrade Library dropdown AI File Sorter entry
    const libDdItem = document.querySelector('#lrc-menu-lib [data-act="lib-sort"]');
    if (libDdItem && !libDdItem.dataset.twoFoldersUpgraded) {
      libDdItem.dataset.twoFoldersUpgraded = '1';
      libDdItem.innerHTML = `${TWO_FOLDERS_SVG} <span style="margin-left:5px">AI File Sorter…</span>`;
    }

    // 3. Add compact AI File Sorter Two-Folders trigger button inside Library top utility bar
    const topLibBtn = document.getElementById('tL');
    if (topLibBtn && topLibBtn.parentNode && !document.getElementById('sg-top-sorter-btn')) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.id = 'sg-top-sorter-btn';
      tb.title = 'Open AI File Sorter Window';
      tb.style.cssText = 'display:inline-flex;align-items:center;gap:5px;';
      tb.innerHTML = `${TWO_FOLDERS_SVG}<span>File Sorter</span>`;
      tb.onclick = () => openAiFileSorterWindow();
      topLibBtn.parentNode.appendChild(tb);
    }
  }

  window.sgAiFileSorter = {
    open: openAiFileSorterWindow,
    close: () => dlgEl?.close(),
    twoFoldersSvg: TWO_FOLDERS_SVG,
  };

  function init() {
    decorateTwoFoldersTriggers();
    // Ensure dropdown items rendered asynchronously by 08-lrc-pro also pick up the Two-Folders icon
    setTimeout(decorateTwoFoldersTriggers, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
