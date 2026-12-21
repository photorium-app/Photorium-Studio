/* Photorium Adobe-Takeover Pro Suite:
 * 1. People & Face Indexing View (Scan Faces, Name People, Filter Grid & Create Person Collections)
 * 2. 14-Bit Uncompressed DNG Sensor Inspector + Edge-Preserving AI Denoise + Panorama Boundary Warp (0-100%)
 * 3. GPX Tracklog Auto-Geotagger + Saved Export Presets + 1-Click 3-Deliverable Pack (Master + Web 2048px + Watermarked Proof)
 */
(() => {
  'use strict';

  const PRESETS_KEY = 'sg.exportPresets.v1';
  const byId = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const notify = (msg) => {
    const st = byId('st');
    if (st) st.textContent = msg;
  };

  let ACTIVE_PERSON_IDS = null;
  let PEOPLE_CACHE = { faces: [], people: [] };

  function injectCss() {
    if (byId('tk-suite-css')) return;
    const st = document.createElement('style');
    st.id = 'tk-suite-css';
    st.textContent = `
      #tk-dlg {
        width: min(920px, calc(100vw - 24px));
        max-height: 88vh;
        background: rgba(7, 15, 36, 0.97);
        color: #f1f5f9;
        border: 1px solid rgba(56, 189, 248, 0.34);
        border-radius: 14px;
        padding: 18px 20px;
        box-shadow: 0 24px 64px rgba(2, 6, 20, 0.85);
      }
      #tk-dlg::backdrop {
        background: rgba(2, 6, 20, 0.72);
        backdrop-filter: blur(6px);
      }
      .tk-head {
        display: flex;
        align-items: center;
        gap: 10px;
        border-bottom: 1px solid rgba(56, 189, 248, 0.2);
        padding-bottom: 10px;
        margin-bottom: 12px;
      }
      .tk-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
      }
      .tk-tab {
        padding: 7px 14px;
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 600;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(148, 163, 184, 0.25);
        color: #cbd5e1;
        white-space: nowrap;
      }
      .tk-tab.on {
        background: #00e5ff;
        color: #031525;
        border-color: #00e5ff;
      }
      .tk-pane {
        max-height: 62vh;
        overflow: auto;
        padding-right: 4px;
      }
      .tk-sec {
        padding: 12px 0;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      }
      .tk-sec:last-child { border-bottom: 0; }
      .tk-grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
      }
      @media (max-width: 720px) { .tk-grid-2 { grid-template-columns: 1fr; } }
      .tk-people-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
        margin-top: 12px;
      }
      .tk-face-card {
        background: rgba(15, 30, 64, 0.55);
        border: 1px solid rgba(56, 189, 248, 0.22);
        border-radius: 10px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .tk-face-thumb {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        border-radius: 8px;
        overflow: hidden;
        background: #0b1224;
      }
      .tk-face-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .tk-face-box {
        position: absolute;
        border: 2px solid #00e5ff;
        border-radius: 6px;
        pointer-events: none;
        box-shadow: 0 0 0 9999px rgba(2, 6, 20, 0.25);
      }
      .tk-meta {
        font-size: 11.5px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
      }
      .tk-primary {
        background: #00e5ff !important;
        color: #031525 !important;
        border-color: #00e5ff !important;
        font-weight: 700 !important;
      }
      .tk-preset-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      }
    `;
    document.head.appendChild(st);
  }

  function ensureDialog() {
    let dlg = byId('tk-dlg');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'tk-dlg';
    dlg.setAttribute('aria-labelledby', 'tk-dlg-title');
    dlg.innerHTML = `
      <div class="tk-head">
        <strong id="tk-dlg-title" style="font-size:15px">Photorium Studio Engine — People, 14-Bit RAW, GPX &amp; Export Pack</strong>
        <span class="grow"></span>
        <button type="button" id="tk-dlg-close">Close</button>
      </div>
      <div class="tk-tabs" id="tk-tabs" role="tablist">
        <button type="button" class="tk-tab on" data-tk-tab="people">People &amp; Faces</button>
        <button type="button" class="tk-tab" data-tk-tab="raw">14-Bit RAW · AI Denoise · Pano Warp</button>
        <button type="button" class="tk-tab" data-tk-tab="delivery">GPX Tracklog &amp; Multi-Export Pack</button>
      </div>

      <!-- TAB 1: People & Face Indexing -->
      <div class="tk-pane" id="tk-pane-people">
        <div class="tk-sec" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="tk-people-scan" class="tk-primary">Scan Catalog Faces</button>
          <button type="button" id="tk-people-clear-filter">Show All Catalog Photos</button>
          <span class="tk-meta" id="tk-people-status">Scan your library to group portraits and filter by person.</span>
        </div>
        <div id="tk-people-groups" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"></div>
        <div class="tk-people-grid" id="tk-people-grid"></div>
      </div>

      <!-- TAB 2: 14-Bit RAW Sensor, Edge-Preserving AI Denoise & Panorama Boundary Warp -->
      <div class="tk-pane" id="tk-pane-raw" hidden>
        <div class="tk-grid-2">
          <div class="tk-sec">
            <strong style="display:block;margin-bottom:6px">14/16-Bit RAW Sensor &amp; Highlight Recovery</strong>
            <p class="tk-meta" style="margin:0 0 8px">Inspect DNG/TIFF CFA Bayer patterns, Black/White levels &amp; As-Shot WB, or decode uncompressed 14-bit linear sensor data directly.</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
              <button type="button" id="tk-raw-inspect">Inspect Active Photo</button>
              <button type="button" id="tk-raw-decode" class="tk-primary">Decode 14-Bit DNG Master</button>
            </div>
            <label>Highlight Recovery: <output id="tk-raw-hlo">85%</output>
              <input type="range" id="tk-raw-hl" min="0" max="100" value="85" aria-label="Highlight Recovery">
            </label>
            <label>Linear Exposure Trim: <output id="tk-raw-evo">0.0 EV</output>
              <input type="range" id="tk-raw-ev" min="-2" max="2" step="0.1" value="0" aria-label="Linear Exposure Trim">
            </label>
            <pre id="tk-raw-out" class="tk-meta" style="margin:8px 0 0;white-space:pre-wrap;font-family:var(--mono,monospace)"></pre>
          </div>

          <div class="tk-sec">
            <strong style="display:block;margin-bottom:6px">AI Detail-Preserving Bilateral Denoise</strong>
            <p class="tk-meta" style="margin:0 0 8px">Suppresses high-ISO noise in smooth skies and shadows while locking sharp edges on eyes, hair, and architecture.</p>
            <label>Luminance Noise Reduction: <output id="tk-dn-lo">68</output>
              <input type="range" id="tk-dn-l" min="0" max="100" value="68" aria-label="Luminance Noise Reduction">
            </label>
            <label>Chroma Color Smoothing: <output id="tk-dn-co">85</output>
              <input type="range" id="tk-dn-c" min="0" max="100" value="85" aria-label="Chroma Color Smoothing">
            </label>
            <label>Preserve Edge Detail: <output id="tk-dn-eo">64</output>
              <input type="range" id="tk-dn-e" min="5" max="100" value="64" aria-label="Preserve Edge Detail">
            </label>
            <button type="button" id="tk-dn-run" class="tk-primary" style="width:100%;margin-top:8px">Render AI Denoised Copy</button>
            <p id="tk-dn-msg" class="tk-meta" style="margin:6px 0 0"></p>
          </div>
        </div>

        <div class="tk-sec">
          <strong style="display:block;margin-bottom:6px">Panorama Stitch with Boundary Warp (0–100%)</strong>
          <p class="tk-meta" style="margin:0 0 8px">Select 2 to 6 overlapping frames in Library, then warp curved edges cleanly to 100% rectangular fill without losing sky or ground.</p>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <label style="flex:1;min-width:200px">Boundary Warp: <output id="tk-pano-wo">85%</output>
              <input type="range" id="tk-pano-w" min="0" max="100" value="85" aria-label="Boundary Warp">
            </label>
            <button type="button" id="tk-pano-run" class="tk-primary">Stitch Selected Panorama</button>
          </div>
          <p id="tk-pano-msg" class="tk-meta" style="margin:6px 0 0"></p>
        </div>
      </div>

      <!-- TAB 3: GPX Tracklog Auto-Geotagger & Multi-Deliverable Export Pack -->
      <div class="tk-pane" id="tk-pane-delivery" hidden>
        <div class="tk-grid-2">
          <div class="tk-sec">
            <strong style="display:block;margin-bottom:6px">GPX Tracklog Auto-Geotagger</strong>
            <p class="tk-meta" style="margin:0 0 8px">Match capture timestamps against any phone, watch, or GPS logger <code>.gpx</code> file to pin coordinates across your entire shoot.</p>
            <label>Place Label (optional)
              <input type="text" class="in" id="tk-gpx-place" placeholder="e.g. Dolomites Trail">
            </label>
            <label>Camera Clock Offset (minutes)
              <input type="number" class="in" id="tk-gpx-off" value="0" step="1">
            </label>
            <input type="file" id="tk-gpx-file" accept=".gpx,.xml" hidden>
            <button type="button" id="tk-gpx-pick" class="tk-primary" style="width:100%;margin-top:8px">Import .GPX Tracklog &amp; Geotag</button>
            <p id="tk-gpx-msg" class="tk-meta" style="margin:6px 0 0"></p>
          </div>

          <div class="tk-sec">
            <strong style="display:block;margin-bottom:6px">3-Deliverable Export Pack &amp; Custom Presets</strong>
            <label>Watermark Text (Proof deliverable)
              <input type="text" class="in" id="tk-exp-wm" placeholder="© Studio Photography">
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
              <label>Output Sharpening
                <select id="tk-exp-sharp">
                  <option value="screen">Screen / Web</option>
                  <option value="matte">Matte Paper</option>
                  <option value="glossy">Glossy Print</option>
                </select>
              </label>
              <label>Watermark Opacity: <output id="tk-exp-wmo">65%</output>
                <input type="range" id="tk-exp-wmop" min="15" max="100" value="65" aria-label="Watermark Opacity">
              </label>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
              <button type="button" id="tk-exp-pack" class="tk-primary" style="flex:1">Export All 3 Deliverables</button>
              <button type="button" id="tk-exp-save-preset">Save Export Preset</button>
            </div>
            <p id="tk-exp-msg" class="tk-meta" style="margin:6px 0 0">Downloads Full-Res Master, Web 2048px sRGB, and Watermarked Client Proof.</p>
          </div>
        </div>
        <div class="tk-sec">
          <strong style="display:block;margin-bottom:4px">Saved Export Presets</strong>
          <div id="tk-exp-presets-list"></div>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);

    byId('tk-dlg-close').onclick = () => dlg.close();
    dlg.querySelectorAll('.tk-tab').forEach((b) => {
      b.onclick = () => selectTab(b.dataset.tkTab);
    });

    wirePeopleTab();
    wireRawAndDenoiseTab();
    wireDeliveryTab();
    return dlg;
  }

  function selectTab(key) {
    const dlg = ensureDialog();
    dlg.querySelectorAll('.tk-tab').forEach((b) => b.classList.toggle('on', b.dataset.tkTab === key));
    ['people', 'raw', 'delivery'].forEach((k) => {
      const p = byId('tk-pane-' + k);
      if (p) p.hidden = k !== key;
    });
    if (key === 'people') loadPeopleList();
    if (key === 'delivery') renderSavedExportPresets();
  }

  function openTakeoverDialog(tab = 'people') {
    const dlg = ensureDialog();
    selectTab(tab);
    if (!dlg.open) dlg.showModal();
  }

  // ===== 1. People & Face Indexing =====
  function wirePeopleTab() {
    byId('tk-people-scan').onclick = async () => {
      const btn = byId('tk-people-scan');
      const status = byId('tk-people-status');
      btn.disabled = true;
      status.textContent = 'Scanning catalog photos for faces...';
      try {
        const res = await fetch('/api/people/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ limit: 50 }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Scan failed');
        status.textContent = j.message || `Indexed ${j.detectedFaces} face(s).`;
        await loadPeopleList();
      } catch (err) {
        status.textContent = err.message || 'Face scan failed';
      } finally {
        btn.disabled = false;
      }
    };

    byId('tk-people-clear-filter').onclick = () => {
      ACTIVE_PERSON_IDS = null;
      applyPersonGridFilter();
      notify('Showing all catalog photos.');
    };
  }

  async function loadPeopleList() {
    try {
      const res = await fetch('/api/people/list');
      if (!res.ok) return;
      PEOPLE_CACHE = await res.json();
      renderPeopleUi();
    } catch (_) {}
  }

  function renderPeopleUi() {
    const groupsEl = byId('tk-people-groups');
    const gridEl = byId('tk-people-grid');
    if (!groupsEl || !gridEl) return;

    const people = PEOPLE_CACHE.people || [];
    const faces = PEOPLE_CACHE.faces || [];

    groupsEl.innerHTML = people.length
      ? people
          .map(
            (pg, idx) =>
              `<button type="button" class="tk-tab" data-pg-idx="${idx}">${esc(pg.name)} (${pg.photoIds.length})</button>`
          )
          .join('')
      : '<span class="tk-meta">No faces indexed yet. Click "Scan Catalog Faces".</span>';

    groupsEl.querySelectorAll('[data-pg-idx]').forEach((btn) => {
      btn.onclick = () => {
        const pg = people[Number(btn.dataset.pgIdx)];
        if (!pg) return;
        ACTIVE_PERSON_IDS = new Set(pg.photoIds.map(Number));
        applyPersonGridFilter();
        byId('tk-dlg')?.close();
        if (typeof window.setMod === 'function') window.setMod('lib');
        notify(`Filtered Library to ${pg.name} (${pg.photoIds.length} photo(s)).`);
      };
    });

    gridEl.innerHTML = faces
      .map(
        (f) => `
      <div class="tk-face-card" data-fid="${f.id}">
        <div class="tk-face-thumb">
          <img src="/thumb/${f.photoId}" alt="${esc(f.personName || f.filename)}" referrerpolicy="no-referrer" loading="lazy">
          <div class="tk-face-box" style="left:${(f.boxX * 100).toFixed(1)}%;top:${(f.boxY * 100).toFixed(1)}%;width:${(f.boxW * 100).toFixed(1)}%;height:${(f.boxH * 100).toFixed(1)}%"></div>
        </div>
        <div class="tk-meta">${esc(f.filename)} · ${Math.round((f.confidence || 0.75) * 100)}% match</div>
        <div style="display:flex;gap:6px">
          <input type="text" class="in tk-pname" value="${esc(f.personName || '')}" placeholder="Name person..." style="flex:1;min-width:0">
          <button type="button" class="tk-psave">Save</button>
        </div>
      </div>`
      )
      .join('');

    gridEl.querySelectorAll('.tk-face-card').forEach((card) => {
      const fid = Number(card.dataset.fid);
      const inp = card.querySelector('.tk-pname');
      const saveBtn = card.querySelector('.tk-psave');
      saveBtn.onclick = async () => {
        const nm = (inp.value || '').trim();
        if (!nm) return;
        saveBtn.disabled = true;
        try {
          const r = await fetch('/api/people/tag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ faceId: fid, personName: nm, createCollection: true }),
          });
          if (r.ok) {
            if (typeof window.loadColls === 'function') window.loadColls();
            await loadPeopleList();
            notify(`Tagged "${nm}" and synced collection.`);
          }
        } finally {
          saveBtn.disabled = false;
        }
      };
    });
  }

  function applyPersonGridFilter() {
    if (!ACTIVE_PERSON_IDS) {
      document.querySelectorAll('#th .cell').forEach((c) => { c.style.display = ''; });
      return;
    }
    document.querySelectorAll('#th .cell img[data-id]').forEach((img) => {
      const id = Number(img.dataset.id);
      img.parentElement.style.display = ACTIVE_PERSON_IDS.has(id) ? '' : 'none';
    });
  }

  // ===== 2. 14-Bit RAW Sensor, Bilateral Denoise & Panorama Boundary Warp =====
  function wireRawAndDenoiseTab() {
    const hlIn = byId('tk-raw-hl');
    const evIn = byId('tk-raw-ev');
    const lIn = byId('tk-dn-l');
    const cIn = byId('tk-dn-c');
    const eIn = byId('tk-dn-e');
    const pIn = byId('tk-pano-w');

    hlIn.oninput = () => { byId('tk-raw-hlo').textContent = `${hlIn.value}%`; };
    evIn.oninput = () => { byId('tk-raw-evo').textContent = `${Number(evIn.value).toFixed(1)} EV`; };
    lIn.oninput = () => { byId('tk-dn-lo').textContent = lIn.value; };
    cIn.oninput = () => { byId('tk-dn-co').textContent = cIn.value; };
    eIn.oninput = () => { byId('tk-dn-eo').textContent = eIn.value; };
    pIn.oninput = () => { byId('tk-pano-wo').textContent = `${pIn.value}%`; };

    async function runSensorInspect(applyDecode) {
      const pid = window.curId || window.selId;
      const out = byId('tk-raw-out');
      if (!pid) { out.textContent = 'Select or open a photo first.'; return; }
      out.textContent = applyDecode ? 'Decoding uncompressed 14-bit sensor buffer...' : 'Inspecting sensor IFD metadata...';
      try {
        const res = await fetch('/api/lrc/raw-sensor/inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            photoId: pid,
            applyDecode,
            highlightRecovery: Number(hlIn.value) / 100,
            exposureCompStops: Number(evIn.value),
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Inspect failed');
        if (applyDecode && j.id) {
          out.textContent = `Decoded 14-bit linear DNG master -> ${j.filename}`;
          if (typeof window.refresh === 'function') await window.refresh();
          if (typeof window.openPhoto === 'function') await window.openPhoto(j.id);
        } else if (j.dngInfo) {
          const d = j.dngInfo;
          out.textContent =
            `Format: ${d.isDng ? 'DNG RAW' : 'TIFF'} (${d.endian}) · ${d.width}x${d.height} · ${d.bitsPerSample}-bit\n` +
            `Bayer CFA: ${d.cfaPattern} · Black: ${d.blackLevel} · White: ${d.whiteLevel}\n` +
            `As-Shot WB Gains: [${d.wbGains.map((x) => x.toFixed(2)).join(', ')}] · Sensor Decode Ready: ${d.decodableRaw ? 'YES' : 'Compressed/Fallback'}`;
        } else {
          out.textContent = `${j.filename} (${Math.round((j.bytes || 0) / 1024)} KB) · ${j.fallbackMeta?.width || '?'}x${j.fallbackMeta?.height || '?'} ${j.fallbackMeta?.format || j.ext}`;
        }
      } catch (err) {
        out.textContent = err.message;
      }
    }

    byId('tk-raw-inspect').onclick = () => runSensorInspect(false);
    byId('tk-raw-decode').onclick = () => runSensorInspect(true);

    byId('tk-dn-run').onclick = async () => {
      const pid = window.curId || window.selId;
      const msg = byId('tk-dn-msg');
      const btn = byId('tk-dn-run');
      if (!pid) { msg.textContent = 'Select or open a photo first.'; return; }
      btn.disabled = true;
      msg.textContent = 'Running edge-preserving bilateral AI denoise...';
      try {
        const res = await fetch(`/api/lrc/ai-denoise/${pid}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lumaStrength: Number(lIn.value),
            chromaStrength: Number(cIn.value),
            detailPreserve: Number(eIn.value),
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Denoise failed');
        msg.textContent = j.message || `Created ${j.filename}`;
        if (typeof window.refresh === 'function') await window.refresh();
        if (j.id && typeof window.openPhoto === 'function') await window.openPhoto(j.id);
      } catch (err) {
        msg.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    };

    byId('tk-pano-run').onclick = async () => {
      const ids = typeof window.batchIds === 'function' ? window.batchIds() : [];
      const msg = byId('tk-pano-msg');
      if (ids.length < 2) {
        msg.textContent = 'Select 2 to 6 overlapping photos in Library (Shift+Click or checkboxes) first.';
        return;
      }
      const btn = byId('tk-pano-run');
      btn.disabled = true;
      msg.textContent = `Stitching ${ids.length} frames with ${pIn.value}% Boundary Warp...`;
      try {
        const res = await fetch('/api/lrc/panorama-merge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: ids.slice(0, 6), boundaryWarp: Number(pIn.value) }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Panorama failed');
        msg.textContent = j.message;
        if (typeof window.refresh === 'function') await window.refresh();
        if (j.id && typeof window.openPhoto === 'function') await window.openPhoto(j.id);
      } catch (err) {
        msg.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    };
  }

  // ===== 3. GPX Auto-Geotagger + Saved Export Presets & 3-Deliverable Pack =====
  function readExportPresets() {
    try {
      const raw = localStorage.getItem(PRESETS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeExportPresets(list) {
    try { localStorage.setItem(PRESETS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function renderSavedExportPresets() {
    const box = byId('tk-exp-presets-list');
    if (!box) return;
    const list = readExportPresets();
    if (!list.length) {
      box.innerHTML = '<div class="tk-meta">No custom export presets saved yet.</div>';
      return;
    }
    box.innerHTML = list
      .map(
        (p, idx) => `
      <div class="tk-preset-row">
        <div>
          <strong style="font-size:12.5px">${esc(p.name)}</strong>
          <div class="tk-meta">${esc(p.sharp)} sharpening · Watermark "${esc(p.wm || 'None')}" (${p.wmOp}%)</div>
        </div>
        <div style="display:flex;gap:6px">
          <button type="button" data-ep-apply="${idx}">Load</button>
          <button type="button" data-ep-del="${idx}">Remove</button>
        </div>
      </div>`
      )
      .join('');
    box.querySelectorAll('[data-ep-apply]').forEach((b) => {
      b.onclick = () => {
        const p = list[Number(b.dataset.epApply)];
        if (!p) return;
        byId('tk-exp-wm').value = p.wm || '';
        byId('tk-exp-sharp').value = p.sharp || 'screen';
        byId('tk-exp-wmop').value = p.wmOp ?? 65;
        byId('tk-exp-wmo').textContent = `${p.wmOp ?? 65}%`;
        notify(`Loaded Export Preset "${p.name}".`);
      };
    });
    box.querySelectorAll('[data-ep-del]').forEach((b) => {
      b.onclick = () => {
        const next = list.filter((_, i) => i !== Number(b.dataset.epDel));
        writeExportPresets(next);
        renderSavedExportPresets();
      };
    });
  }

  function wireDeliveryTab() {
    const wmOp = byId('tk-exp-wmop');
    wmOp.oninput = () => { byId('tk-exp-wmo').textContent = `${wmOp.value}%`; };

    const gpxIn = byId('tk-gpx-file');
    byId('tk-gpx-pick').onclick = () => gpxIn.click();
    gpxIn.onchange = async () => {
      const f = gpxIn.files?.[0];
      if (!f) return;
      const msg = byId('tk-gpx-msg');
      msg.textContent = 'Parsing GPX coordinates and matching photo capture timestamps...';
      try {
        const gpxXml = await f.text();
        const res = await fetch('/api/lrc/map/import-gpx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gpxXml,
            offsetMinutes: Number(byId('tk-gpx-off').value || 0),
            placeName: byId('tk-gpx-place').value || f.name.replace(/\.gpx$/i, ''),
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'GPX import failed');
        msg.textContent = j.message;
        notify(j.message);
      } catch (err) {
        msg.textContent = err.message;
      } finally {
        gpxIn.value = '';
      }
    };

    byId('tk-exp-save-preset').onclick = () => {
      const list = readExportPresets();
      const wm = (byId('tk-exp-wm').value || '').trim();
      const sharp = byId('tk-exp-sharp').value || 'screen';
      const op = Number(wmOp.value || 65);
      const name = `Pack ${list.length + 1} (${sharp}${wm ? ' · WM' : ''})`;
      list.unshift({ name, wm, sharp, wmOp: op });
      writeExportPresets(list.slice(0, 12));
      renderSavedExportPresets();
      notify(`Saved Export Preset "${name}".`);
    };

    byId('tk-exp-pack').onclick = async () => {
      const src = byId('c');
      const msg = byId('tk-exp-msg');
      if (!src || src.width < 2 || !window.loaded) {
        msg.textContent = 'Open a photo in Develop first to export deliverables.';
        return;
      }
      const wmTxt = (byId('tk-exp-wm').value || '© Photorium Studio').trim();
      const op = Math.max(0.15, Math.min(1, Number(wmOp.value || 65) / 100));
      const base = `photorium-pack-${window.curId || 'photo'}`;

      const downloadCanvas = (cvs, filename, mime, q) =>
        new Promise((resolve) => {
          cvs.toBlob((blob) => {
            if (blob) {
              const a = document.createElement('a');
              const u = URL.createObjectURL(blob);
              a.href = u;
              a.download = filename;
              a.click();
              setTimeout(() => URL.revokeObjectURL(u), 30000);
            }
            resolve();
          }, mime, q);
        });

      const makeScaled = (maxEdge, watermark) => {
        const sc = Math.min(1, maxEdge / Math.max(src.width, src.height));
        const w = Math.max(2, Math.round(src.width * sc));
        const h = Math.max(2, Math.round(src.height * sc));
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(src, 0, 0, w, h);
        if (watermark && wmTxt) {
          const fs = Math.max(18, Math.round(w * 0.024));
          ctx.save();
          ctx.font = `600 ${fs}px sans-serif`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = `rgba(0, 0, 0, ${(op * 0.45).toFixed(2)})`;
          ctx.fillText(wmTxt, w - 22, h - 18);
          ctx.fillStyle = `rgba(255, 255, 255, ${op.toFixed(2)})`;
          ctx.fillText(wmTxt, w - 24, h - 20);
          ctx.restore();
        }
        return out;
      };

      msg.textContent = 'Rendering Archival Master, Web 2048px, and Client Proof...';
      await downloadCanvas(src, `${base}-master.png`, 'image/png', 1);
      await downloadCanvas(makeScaled(2048, false), `${base}-web-2048.jpg`, 'image/jpeg', 0.92);
      await downloadCanvas(makeScaled(1600, true), `${base}-client-proof.jpg`, 'image/jpeg', 0.88);
      msg.textContent = 'Exported all 3 deliverables (Master PNG, Web 2048px JPEG, Watermarked Proof).';
      notify('Exported 3-Deliverable Pack.');
    };
  }

  // ===== 4. Mount Entry Points Cleanly =====
  function mountHooks() {
    const libBar = byId('ak-lib-bar');
    if (libBar && !byId('tk-lib-people-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'tk-lib-people-btn';
      btn.textContent = 'People & Faces Index · GPX · AI Denoise';
      btn.style.cssText = 'font-size:11.5px;width:100%';
      btn.onclick = () => openTakeoverDialog('people');
      libBar.appendChild(btn);
    }

    const devMenu = byId('lrc-menu-dev');
    if (devMenu && !byId('tk-dd-item')) {
      const sec = devMenu.querySelector('.lrc-dd-sec');
      if (sec) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'tk-dd-item';
        btn.className = 'lrc-dd-item';
        btn.innerHTML = `<span class="lrc-dd-item-main"><strong>People, 14-Bit RAW, AI Denoise &amp; Export Pack</strong><small>Face indexing, DNG decode, Boundary Warp &amp; GPX geotagger</small></span><span class="lrc-dd-k">PRO</span>`;
        btn.onclick = () => {
          devMenu.hidden = true;
          openTakeoverDialog('raw');
        };
        sec.appendChild(btn);
      }
    }

    const xdPanel = document.querySelector('#xd .xpanel');
    if (xdPanel && !byId('tk-xd-pack-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'tk-xd-pack-btn';
      btn.textContent = 'Export Presets & 3-Deliverable Pack';
      btn.style.cssText = 'width:100%;margin-top:8px';
      btn.onclick = () => openTakeoverDialog('delivery');
      xdPanel.appendChild(btn);
    }

    if (typeof window.renderTh === 'function' && !window.renderTh.__tkWrapped) {
      const origRth = window.renderTh;
      window.renderTh = function () {
        const res = origRth.apply(this, arguments);
        if (ACTIVE_PERSON_IDS) applyPersonGridFilter();
        return res;
      };
      window.renderTh.__tkWrapped = true;
    }
  }

  window.SG_OPEN_PEOPLE_VIEW = () => openTakeoverDialog('people');
  window.SG_OPEN_RAW_DENOISE = () => openTakeoverDialog('raw');
  window.SG_OPEN_EXPORT_PACK = () => openTakeoverDialog('delivery');

  function init() {
    injectCss();
    mountHooks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
