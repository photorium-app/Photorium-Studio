/* Photorium Bridge for Adobe Lightroom Classic 2026 (Lua SDK Plugin + Two-Way XMP Sync + Develop Presets) */
(() => {
  'use strict';

  let CURRENT_TOKEN = '';
  let CURRENT_ORIGIN = window.location.origin;

  function activePhotoId() {
    if (typeof curId !== 'undefined' && curId && typeof mod !== 'undefined' && mod === 'dev') return curId;
    if (typeof selId !== 'undefined' && selId) return selId;
    if (typeof curId !== 'undefined' && curId) return curId;
    if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length) return PH[0].id;
    return null;
  }

  function selectedOrAllPhotoIds() {
    if (typeof selSet !== 'undefined' && selSet && selSet.size > 0) {
      return Array.from(selSet).map(Number).filter((n) => n > 0);
    }
    if (typeof PH !== 'undefined' && Array.isArray(PH) && PH.length > 0) {
      return PH.map((p) => Number(p.id)).filter((n) => n > 0);
    }
    const id = activePhotoId();
    return id ? [id] : [];
  }

  function handlePaywallOrError(status, json, fallbackMsg) {
    if (status === 402 && json && json.code === 'SUBSCRIPTION_REQUIRED') {
      if (typeof window.sgOpenPaywall === 'function') {
        window.sgOpenPaywall(json.error);
      }
      return json.error || 'Subscription required after 7-day trial.';
    }
    return (json && json.error) || fallbackMsg || 'Operation failed';
  }

  async function saveActiveEditBeforeExport(id) {
    if (!id) return;
    if (typeof curId !== 'undefined' && curId === id && typeof saveStr === 'function') {
      try {
        await fetch('/photos/' + id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ edit: saveStr() }),
        });
      } catch (_) {}
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  // Build Modal
  const dlg = document.createElement('dialog');
  dlg.id = 'lrc2026-dlg';
  dlg.className = 'lrc-dlg';
  dlg.setAttribute('aria-labelledby', 'lrc26-title');
  dlg.innerHTML = `
    <div class="lrc26-head">
      <div>
        <h3 id="lrc26-title">Adobe Lightroom Classic 2026 Bridge</h3>
        <div class="lrc26-meta" id="lrc26-subtitle">ACR 17.0 / ProcessVersion 11.0 · LrC SDK 14.0+ · Bidirectional XMP &amp; Plugin Sync</div>
      </div>
      <button type="button" id="lrc26-close">Close</button>
    </div>

    <div class="lrc26-tabs" role="tablist">
      <button type="button" class="on" data-tab="plugin" role="tab" aria-selected="true">LrC 2026 Plugin</button>
      <button type="button" data-tab="xmp" role="tab" aria-selected="false">Catalog (.lrcat) &amp; XMP</button>
      <button type="button" data-tab="activity" role="tab" aria-selected="false">Sync Log &amp; Tokens</button>
    </div>

    <div class="lrc26-pane" id="lrc26-pane-plugin">
      <div class="lrc26-sec">
        <h4>Install Photorium.lrplugin in Lightroom Classic 2026</h4>
        <p class="lrc26-note">Download the native Lightroom Classic Lua SDK plugin pre-configured with this studio endpoint and your pairing token. Send RAW/TIFF/JPEG + XMP edits &amp; Target Collection straight from LrC Export, and pull Photorium edits back into Lightroom Classic.</p>
        <div class="lrc26-kv" style="margin-top:10px">
          <label for="lrc26-url">Server URL</label>
          <input type="text" class="in" id="lrc26-url" readonly>
          <button type="button" id="lrc26-copy-url">Copy URL</button>
        </div>
        <div class="lrc26-kv">
          <label for="lrc26-tok">Bridge Token</label>
          <input type="text" class="in" id="lrc26-tok" readonly placeholder="Generating...">
          <button type="button" id="lrc26-copy-tok">Copy Token</button>
        </div>
        <div class="lrc26-actions">
          <button type="button" class="lrc26-primary" id="lrc26-dl-plugin">Download Photorium.lrplugin.zip</button>
          <button type="button" id="lrc26-rotate-tok">Generate New Token</button>
        </div>
        <ol class="lrc26-steps">
          <li><strong>01. Add to Lightroom Classic 2026:</strong> Unzip <code>Photorium.lrplugin.zip</code>, then in Lightroom Classic open <strong>File &rarr; Plug-in Manager &rarr; Add</strong> and select the <code>Photorium.lrplugin</code> folder.</li>
          <li><strong>02. Push photos &amp; collections:</strong> Press <strong>Ctrl+S / Cmd+S</strong> in LrC to save XMP, choose <strong>File &rarr; Export &rarr; Photorium Darkroom (2026)</strong>, optionally enter a Target Collection name, and click Export.</li>
          <li><strong>03. Pull Photorium edits back to Lightroom:</strong> In LrC select photos, click <strong>Library &rarr; Plug-in Extras &rarr; Pull Edits &amp; XMP Sidecars</strong>, then choose <strong>Metadata &rarr; Read Metadata from Files</strong>.</li>
        </ol>
      </div>
    </div>

    <div class="lrc26-pane" id="lrc26-pane-xmp" hidden>
      <div class="lrc26-sec">
        <h4>Import Adobe Lightroom Classic Catalog (.lrcat)</h4>
        <p class="lrc26-note">Reads standard LrC SQLite catalog tables (<code>Adobe_images</code>, develop Lua settings, ratings, pick flags, color labels, keywords &amp; collections) directly into matched photos in your Photorium catalog.</p>
        <div class="lrc26-actions">
          <input type="file" id="lrc26-lrcat-file" accept=".lrcat,.sqlite,.db" hidden>
          <button type="button" class="lrc26-primary" id="lrc26-lrcat-btn">Choose .lrcat Catalog File...</button>
          <button type="button" id="lrc26-sr-action">Enhance Active 2x Super Res</button>
          <button type="button" id="lrc26-pano-action">Merge Panorama (Selected)</button>
        </div>
      </div>

      <div class="lrc26-sec">
        <h4>Import Photo + .xmp Sidecar Pair from Lightroom Classic</h4>
        <div class="lrc26-kv" style="margin-bottom:8px">
          <label for="lrc26-ingest-coll">Target Collection</label>
          <input type="text" class="in" id="lrc26-ingest-coll" placeholder="Optional collection name (e.g. Client Selects 2026)">
        </div>
        <div class="lrc26-drop" id="lrc26-pair-drop" tabindex="0">
          <div style="font-weight:600;margin-bottom:4px">Drop or choose a Photo + matching .xmp sidecar together</div>
          <div class="lrc26-note">Imports sliders, tone curves, 8-band HSL, 4-way color grading, calibration, crop, ratings, color labels, keywords &amp; IPTC/GPS.</div>
          <input type="file" id="lrc26-pair-file" multiple accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2,.pef,.srw,.xmp" hidden>
          <button type="button" id="lrc26-pair-btn" style="margin-top:8px">Choose Photo + .xmp Files</button>
        </div>
      </div>

      <div class="lrc26-sec">
        <h4>Two-Way XMP &amp; Develop Preset Exchange</h4>
        <p class="lrc26-note" id="lrc26-active-photo-lbl">Active photo: none selected</p>
        <div class="lrc26-actions">
          <input type="file" id="lrc26-apply-xmp-file" accept=".xmp" hidden>
          <button type="button" id="lrc26-apply-xmp-btn">Apply .xmp Sidecar to Active Photo</button>
          <button type="button" id="lrc26-export-xmp-btn">Export Active .xmp Sidecar</button>
          <button type="button" class="lrc26-primary" id="lrc26-batch-zip-btn">Batch Export .xmp Sidecars (.zip)</button>
        </div>
        <div class="lrc26-kv" style="margin-top:12px;margin-bottom:0">
          <label for="lrc26-preset-name">Preset Name</label>
          <input type="text" class="in" id="lrc26-preset-name" placeholder="Photorium Cinema 2026">
          <button type="button" id="lrc26-export-preset-btn">Export LrC 2026 Preset (.xmp)</button>
        </div>
      </div>
    </div>

    <div class="lrc26-pane" id="lrc26-pane-activity" hidden>
      <div class="lrc26-sec">
        <h4>Connected Lightroom Classic Plugins</h4>
        <div id="lrc26-tokens-wrap"><p class="lrc26-note">Loading paired plugins...</p></div>
      </div>
      <div class="lrc26-sec">
        <h4>Recent Sync Activity</h4>
        <div id="lrc26-events-wrap"><p class="lrc26-note">No sync events yet.</p></div>
      </div>
    </div>

    <div class="lrc26-msg" id="lrc26-msg" role="status" aria-live="polite"></div>
  `;
  document.body.appendChild(dlg);

  const msgEl = document.getElementById('lrc26-msg');
  function setMsg(text, isErr) {
    if (!msgEl) return;
    msgEl.textContent = text || '';
    msgEl.classList.toggle('err', Boolean(isErr));
  }

  function updateActiveLabel() {
    const lbl = document.getElementById('lrc26-active-photo-lbl');
    if (!lbl) return;
    const id = activePhotoId();
    const p = id && typeof PH !== 'undefined' && Array.isArray(PH) ? PH.find((x) => Number(x.id) === Number(id)) : null;
    const selCount = typeof selSet !== 'undefined' && selSet ? selSet.size : 0;
    const totalCount = typeof PH !== 'undefined' && Array.isArray(PH) ? PH.length : 0;
    lbl.textContent = p
      ? `Active photo: ${p.filename} · Batch target: ${selCount > 0 ? selCount + ' selected' : totalCount + ' photo(s)'}`
      : `No photo selected · Library photos: ${totalCount}`;
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function refreshStatus(ensureToken) {
    try {
      if (ensureToken && !CURRENT_TOKEN) {
        const tr = await fetch('/api/lrc/2026/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label: 'Adobe Lightroom Classic 2026' }),
        });
        const tj = await tr.json().catch(() => ({}));
        if (tr.ok && tj.token) CURRENT_TOKEN = tj.token;
      }

      const r = await fetch('/api/lrc/2026/status');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return;

      CURRENT_ORIGIN = window.location.origin || j.serverOrigin || CURRENT_ORIGIN;
      if (!CURRENT_TOKEN && Array.isArray(j.tokens) && j.tokens[0]?.token) {
        CURRENT_TOKEN = j.tokens[0].token;
      }

      const urlIn = document.getElementById('lrc26-url');
      const tokIn = document.getElementById('lrc26-tok');
      if (urlIn) urlIn.value = CURRENT_ORIGIN;
      if (tokIn) tokIn.value = CURRENT_TOKEN || 'Click Generate New Token';

      const sub = document.getElementById('lrc26-subtitle');
      if (sub) {
        sub.textContent = `ACR 17.0 / ProcessVersion 11.0 · LrC SDK ${j.lrcSdkVersion || '14.0'} · ${j.photoCount || 0} catalog photo(s)`;
      }

      const tokWrap = document.getElementById('lrc26-tokens-wrap');
      if (tokWrap) {
        const list = Array.isArray(j.tokens) ? j.tokens : [];
        if (!list.length) {
          tokWrap.innerHTML = '<p class="lrc26-note">No paired plugins yet. Download Photorium.lrplugin.zip to create one automatically.</p>';
        } else {
          tokWrap.innerHTML = `
            <table class="lrc26-tbl">
              <thead><tr><th>Label</th><th>Token</th><th>Syncs</th><th>Last Used</th><th></th></tr></thead>
              <tbody>
                ${list
                  .map(
                    (t) => `<tr>
                      <td>${esc(t.label)}</td>
                      <td><code>${esc(t.tokenPreview)}</code></td>
                      <td>${Number(t.syncCount || 0)}</td>
                      <td>${esc(t.lastUsedAt || 'Never')}</td>
                      <td><button type="button" class="lrc26-rev-tok" data-tok="${esc(t.token)}">Revoke</button></td>
                    </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>`;
          tokWrap.querySelectorAll('.lrc26-rev-tok').forEach((b) => {
            b.onclick = async () => {
              const tok = b.dataset.tok;
              await fetch('/api/lrc/2026/token/' + encodeURIComponent(tok), { method: 'DELETE' });
              if (CURRENT_TOKEN === tok) CURRENT_TOKEN = '';
              setMsg('Bridge token revoked.');
              refreshStatus(false);
            };
          });
        }
      }

      const evWrap = document.getElementById('lrc26-events-wrap');
      if (evWrap) {
        const evs = Array.isArray(j.recentEvents) ? j.recentEvents : [];
        if (!evs.length) {
          evWrap.innerHTML = '<p class="lrc26-note">No Lightroom Classic 2026 sync activity recorded yet.</p>';
        } else {
          evWrap.innerHTML = `
            <table class="lrc26-tbl">
              <thead><tr><th>Direction</th><th>File</th><th>Details</th><th>Time</th></tr></thead>
              <tbody>
                ${evs
                  .map(
                    (e) => `<tr>
                      <td>${esc(e.direction)}</td>
                      <td>${esc(e.filename)}</td>
                      <td>${esc(e.summary)}</td>
                      <td>${esc(e.created_at)}</td>
                    </tr>`,
                  )
                  .join('')}
              </tbody>
            </table>`;
        }
      }
    } catch (_) {}
  }

  function setTab(name) {
    dlg.querySelectorAll('.lrc26-tabs button[data-tab]').forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['plugin', 'xmp', 'activity'].forEach((t) => {
      const pane = document.getElementById('lrc26-pane-' + t);
      if (pane) pane.hidden = t !== name;
    });
    if (name === 'xmp') updateActiveLabel();
    if (name === 'activity') refreshStatus(false);
  }

  dlg.querySelectorAll('.lrc26-tabs button[data-tab]').forEach((b) => {
    b.onclick = () => setTab(b.dataset.tab);
  });

  document.getElementById('lrc26-close').onclick = () => dlg.close();

  document.getElementById('lrc26-copy-url').onclick = async () => {
    const val = document.getElementById('lrc26-url')?.value || CURRENT_ORIGIN;
    try {
      await navigator.clipboard.writeText(val);
      setMsg('Copied Photorium URL to clipboard.');
    } catch (_) {
      setMsg('Select and copy the URL field manually.');
    }
  };

  document.getElementById('lrc26-copy-tok').onclick = async () => {
    const val = document.getElementById('lrc26-tok')?.value || CURRENT_TOKEN;
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setMsg('Copied Lightroom Classic Bridge token.');
    } catch (_) {
      setMsg('Select and copy the token field manually.');
    }
  };

  document.getElementById('lrc26-rotate-tok').onclick = async () => {
    try {
      const r = await fetch('/api/lrc/2026/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotate: true, label: 'Adobe Lightroom Classic 2026' }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Could not generate token');
      CURRENT_TOKEN = j.token;
      setMsg('Generated a new pairing token. Download Photorium.lrplugin.zip or paste it into LrC Plug-in Manager.');
      await refreshStatus(false);
    } catch (err) {
      setMsg(err.message, true);
    }
  };

  document.getElementById('lrc26-dl-plugin').onclick = async () => {
    setMsg('Preparing Photorium.lrplugin.zip...');
    await refreshStatus(true);
    const params = new URLSearchParams({
      origin: window.location.origin,
      token: CURRENT_TOKEN || '',
    });
    window.location.href = '/api/lrc/2026/plugin.zip?' + params.toString();
    setMsg('Downloaded Photorium.lrplugin.zip. Unzip and add the folder in Lightroom Classic File -> Plug-in Manager.');
    if (typeof window.sgTrack === 'function') window.sgTrack('lrc2026_plugin_download');
  };

  // Photo + XMP Pair Ingest (with optional Target Collection)
  async function ingestPairFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setMsg('Uploading Photo + .xmp sidecar pair to catalog...');
    const fd = new FormData();
    const collVal = (document.getElementById('lrc26-ingest-coll')?.value || '').trim();
    if (collVal) fd.append('collection', collVal);
    for (const f of files) {
      if (/\.xmp$/i.test(f.name)) fd.append('xmp', f, f.name);
      else fd.append('photo', f, f.name);
    }
    try {
      const r = await fetch('/api/lrc/2026/ingest', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(handlePaywallOrError(r.status, j, 'Ingest failed'), true);
        return;
      }
      if (typeof refresh === 'function') await refresh();
      if (j.id && typeof openPhoto === 'function') {
        await openPhoto(j.id);
        if (typeof setMod === 'function') setMod('dev');
      }
      setMsg(
        (j.appliedFromXmp
          ? `Imported ${j.filename} and applied Lightroom Classic XMP edits & metadata.`
          : `Imported ${j.filename} into Photorium catalog.`) +
          (j.collection ? ` Assigned to collection "${j.collection}".` : ''),
      );
      if (typeof window.sgTrack === 'function') window.sgTrack('lrc2026_ingest_pair', { count: (j.imported || []).length });
      refreshStatus(false);
    } catch (err) {
      setMsg(err.message || 'Ingest failed', true);
    }
  }

  // Direct .lrcat Catalog Importer
  const lrcatFile = document.getElementById('lrc26-lrcat-file');
  document.getElementById('lrc26-lrcat-btn').onclick = () => lrcatFile.click();
  lrcatFile.onchange = async () => {
    const f = lrcatFile.files[0];
    lrcatFile.value = '';
    if (!f) return;
    setMsg(`Reading Adobe catalog "${f.name}"...`);
    try {
      const fd = new FormData();
      fd.append('lrcat', f, f.name);
      const r = await fetch('/api/lrc/2026/import-lrcat', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(handlePaywallOrError(r.status, j, 'Failed to read .lrcat catalog'), true);
        return;
      }
      if (typeof refresh === 'function') await refresh();
      setMsg(`Synced "${f.name}": ${j.updatedCount} matching photo(s) updated from ${j.totalCatalogImages} catalog record(s), ${j.collectionsSynced || 0} collection links synced.`);
      refreshStatus(false);
    } catch (err) {
      setMsg(err.message || 'Catalog import failed', true);
    }
  };

  // Enhance 2x Super Res & Panorama quick buttons inside Bridge modal
  document.getElementById('lrc26-sr-action').onclick = async () => {
    const id = activePhotoId();
    if (!id) { setMsg('Select or open a photo first.', true); return; }
    setMsg('Running 2x Super Resolution...');
    try {
      const r = await fetch('/api/lrc/super-res/' + id, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scale: 2, sharpen: 0.38 }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(handlePaywallOrError(r.status, j, '2x Super Resolution failed'), true); return; }
      if (typeof refresh === 'function') await refresh();
      setMsg(j.message || `Created 2x Super Resolution "${j.filename}".`);
    } catch (err) {
      setMsg(err.message || '2x Super Resolution failed', true);
    }
  };

  document.getElementById('lrc26-pano-action').onclick = async () => {
    const ids = selectedOrAllPhotoIds().slice(0, 6);
    if (ids.length < 2) { setMsg('Select at least 2 photos in Library to stitch a Panorama.', true); return; }
    setMsg(`Stitching ${ids.length} frames into wide Panorama...`);
    try {
      const r = await fetch('/api/lrc/panorama-merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, balanceExposure: true }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(handlePaywallOrError(r.status, j, 'Panorama merge failed'), true); return; }
      if (typeof refresh === 'function') await refresh();
      setMsg(j.message || `Created Panorama "${j.filename}".`);
    } catch (err) {
      setMsg(err.message || 'Panorama merge failed', true);
    }
  };

  const pairDrop = document.getElementById('lrc26-pair-drop');
  const pairFile = document.getElementById('lrc26-pair-file');
  document.getElementById('lrc26-pair-btn').onclick = (e) => {
    e.stopPropagation();
    pairFile.click();
  };
  pairDrop.onclick = () => pairFile.click();
  pairFile.onchange = () => {
    ingestPairFiles(pairFile.files);
    pairFile.value = '';
  };
  pairDrop.ondragover = (e) => {
    e.preventDefault();
    pairDrop.classList.add('drag');
  };
  pairDrop.ondragleave = () => pairDrop.classList.remove('drag');
  pairDrop.ondrop = (e) => {
    e.preventDefault();
    pairDrop.classList.remove('drag');
    ingestPairFiles(e.dataTransfer?.files);
  };

  // Apply XMP Sidecar to Active Photo
  const applyXmpFile = document.getElementById('lrc26-apply-xmp-file');
  document.getElementById('lrc26-apply-xmp-btn').onclick = () => {
    if (!activePhotoId()) {
      setMsg('Select or open a photo first.', true);
      return;
    }
    applyXmpFile.click();
  };
  applyXmpFile.onchange = async () => {
    const f = applyXmpFile.files[0];
    applyXmpFile.value = '';
    const id = activePhotoId();
    if (!f || !id) return;
    try {
      const content = await f.text();
      const r = await fetch('/api/lrc/2026/xmp/apply/' + id, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xmp: content }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(handlePaywallOrError(r.status, j, 'Could not apply XMP sidecar'), true);
        return;
      }
      if (typeof refresh === 'function') await refresh();
      if (typeof openPhoto === 'function') await openPhoto(id);
      if (typeof st !== 'undefined' && st) st.textContent = `Applied Lightroom Classic XMP "${f.name}".`;
      setMsg(`Applied "${f.name}" (sliders, curves, HSL, color grading, rating, labels & IPTC) to active photo.`);
      refreshStatus(false);
    } catch (err) {
      setMsg(err.message || 'Apply XMP failed', true);
    }
  };

  // Export Active Photo XMP Sidecar
  async function exportSingleXmp(mode) {
    const id = activePhotoId();
    if (!id) {
      setMsg('Select or open a photo first.', true);
      return;
    }
    await saveActiveEditBeforeExport(id);
    const params = new URLSearchParams({ mode: mode === 'preset' ? 'preset' : 'sidecar' });
    if (mode === 'preset') {
      const pname = (document.getElementById('lrc26-preset-name')?.value || '').trim();
      if (pname) params.set('name', pname);
    }
    window.location.href = `/api/lrc/2026/xmp/${id}?${params.toString()}`;
    setMsg(
      mode === 'preset'
        ? 'Downloaded LrC 2026 Develop Preset (.xmp). Import in Lightroom Classic via Presets -> Import Presets...'
        : 'Downloaded .xmp Sidecar. Place beside the RAW/photo in Lightroom Classic and click Metadata -> Read Metadata from Files.',
    );
    if (typeof window.sgTrack === 'function') window.sgTrack('lrc2026_export_xmp', { mode });
  }

  document.getElementById('lrc26-export-xmp-btn').onclick = () => exportSingleXmp('sidecar');
  document.getElementById('lrc26-export-preset-btn').onclick = () => exportSingleXmp('preset');

  // Batch Export XMP Sidecars ZIP
  document.getElementById('lrc26-batch-zip-btn').onclick = async () => {
    const ids = selectedOrAllPhotoIds();
    if (!ids.length) {
      setMsg('No photos in library to export.', true);
      return;
    }
    const active = activePhotoId();
    if (active) await saveActiveEditBeforeExport(active);
    setMsg(`Packaging ${ids.length} .xmp sidecar(s)...`);
    try {
      const r = await fetch('/api/lrc/2026/xmp/batch.zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setMsg(handlePaywallOrError(r.status, j, 'Batch export failed'), true);
        return;
      }
      const blob = await r.blob();
      downloadBlob(blob, 'photorium-lrc2026-sidecars.zip');
      setMsg(`Downloaded ${ids.length} .xmp sidecar(s) in photorium-lrc2026-sidecars.zip.`);
      refreshStatus(false);
    } catch (err) {
      setMsg(err.message || 'Batch export failed', true);
    }
  };

  window.sgOpenLrc2026 = async function (tab) {
    setMsg('');
    setTab(tab || 'plugin');
    updateActiveLabel();
    dlg.showModal();
    await refreshStatus(true);
  };

  // Inject into File Menu (#sg-file-menu), Develop Calibration Drawer (#lrc-sec-cal), and Library DAM Panel
  function mountTriggers() {
    const fileMenu = document.getElementById('sg-file-menu');
    if (fileMenu && !document.getElementById('sg-file-lrc26-sec')) {
      const sec = document.createElement('div');
      sec.className = 'sg-file-sec';
      sec.id = 'sg-file-lrc26-sec';
      sec.innerHTML = `
        <h4>Adobe Lightroom Classic 2026</h4>
        <div class="sg-file-export-btns">
          <button type="button" id="sg-file-lrc26-open">LrC 2026 Bridge &amp; Plugin...</button>
          <button type="button" id="sg-file-lrc26-xmp">Export .xmp Sidecar</button>
          <button type="button" id="sg-file-lrc26-preset">Export LrC Preset (.xmp)</button>
        </div>
      `;
      fileMenu.appendChild(sec);
      document.getElementById('sg-file-lrc26-open').onclick = () => {
        const closeBtn = document.getElementById('sg-file-close');
        if (closeBtn) closeBtn.click();
        window.sgOpenLrc2026('plugin');
      };
      document.getElementById('sg-file-lrc26-xmp').onclick = () => exportSingleXmp('sidecar');
      document.getElementById('sg-file-lrc26-preset').onclick = () => exportSingleXmp('preset');
    }

    const calSec = document.getElementById('lrc-sec-cal');
    if (calSec && !document.getElementById('lrc26-cal-row')) {
      const row = document.createElement('div');
      row.id = 'lrc26-cal-row';
      row.className = 'lrc-btn-row';
      row.style.marginTop = '6px';
      row.innerHTML = `
        <button type="button" id="lrc26-cal-export" style="flex:1">Export LrC 2026 Preset (.xmp)</button>
        <button type="button" id="lrc26-cal-bridge" style="flex:1">Lightroom Classic 2026...</button>
      `;
      calSec.appendChild(row);
      document.getElementById('lrc26-cal-export').onclick = () => exportSingleXmp('preset');
      document.getElementById('lrc26-cal-bridge').onclick = () => window.sgOpenLrc2026('xmp');
    }

    const tetherBtn = document.getElementById('lrc-tether-open');
    if (tetherBtn && !document.getElementById('lrc26-lib-open')) {
      const wrap = document.createElement('div');
      wrap.className = 'lrc-btn-row';
      wrap.innerHTML = `<button type="button" id="lrc26-lib-open">Adobe Lightroom Classic 2026 Bridge...</button>`;
      tetherBtn.parentNode.parentNode.insertBefore(wrap, tetherBtn.parentNode.nextSibling);
      document.getElementById('lrc26-lib-open').onclick = () => window.sgOpenLrc2026('plugin');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(mountTriggers, 120));
  } else {
    setTimeout(mountTriggers, 120);
  }
})();
