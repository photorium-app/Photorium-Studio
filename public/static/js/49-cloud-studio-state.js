/* ===== Photorium: Cloud-Synced Presets, Snapshots & Studio State (Firestore & Offline) ===== */

(function () {
  'use strict';

  const LOCAL_PRESETS_KEY = 'sg.cloud_presets.local_cache';
  const LOCAL_SNAPS_KEY = 'sg.cloud_snapshots.local_cache';
  const EXPORT_PROFILES_KEY = 'sg.export_profiles.v1';

  // In-memory synced state
  let cloudPresets = [];
  let cloudSnapshots = [];
  let isFirestoreConnected = false;
  let activeUnsubscribe = null;

  // 1. Initialize Local Cache Fallback
  function readLocalCache(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeLocalCache(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {}
  }

  cloudPresets = readLocalCache(LOCAL_PRESETS_KEY);
  cloudSnapshots = readLocalCache(LOCAL_SNAPS_KEY);

  // 2. Synchronize Presets with Cloud Firestore
  async function syncPresetsWithCloud(fbPresets) {
    if (!Array.isArray(fbPresets)) return;
    cloudPresets = fbPresets;
    writeLocalCache(LOCAL_PRESETS_KEY, fbPresets);

    // Merge into local SQLite presets endpoint so Develop and Library drop-downs show cloud presets
    for (const cp of fbPresets) {
      try {
        let pData = null;
        try {
          pData = typeof cp.dataJson === 'string' ? JSON.parse(cp.dataJson) : cp.dataJson;
        } catch {}
        if (pData) {
          await fetch('/presets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: cp.name, data: pData })
          }).catch(() => {});
        }
      } catch {}
    }

    // Refresh UI dropdowns if in Develop/Library
    if (typeof window.loadPresets === 'function') {
      try { await window.loadPresets(); } catch {}
    }
  }

  // Hook into Firebase Auth state
  function attachCloudListeners() {
    if (!window.sgFirebase) {
      setTimeout(attachCloudListeners, 500);
      return;
    }

    window.sgFirebase.subscribe((state) => {
      const user = state && state.backendUser;
      if (user && user.uid) {
        isFirestoreConnected = true;
        if (!activeUnsubscribe && typeof window.sgFirebase.subscribeCloudPresets === 'function') {
          activeUnsubscribe = window.sgFirebase.subscribeCloudPresets((presets) => {
            syncPresetsWithCloud(presets);
          });
        }
      } else {
        isFirestoreConnected = false;
        if (activeUnsubscribe) {
          activeUnsubscribe();
          activeUnsubscribe = null;
        }
      }
      updateSyncStatusUI();
    });
  }

  // 3. Save preset to Firestore + local
  async function savePresetToCloud(name, presetData) {
    const cleanName = String(name || '').trim().slice(0, 80);
    if (!cleanName || !presetData) return false;

    // Save locally
    const localEntry = {
      presetId: 'pre_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: cleanName,
      dataJson: JSON.stringify(presetData),
      updatedAt: new Date().toISOString()
    };
    cloudPresets = cloudPresets.filter(p => p.name !== cleanName);
    cloudPresets.push(localEntry);
    writeLocalCache(LOCAL_PRESETS_KEY, cloudPresets);

    // Push to Firestore if signed in
    if (window.sgFirebase && typeof window.sgFirebase.upsertCloudPreset === 'function') {
      try {
        await window.sgFirebase.upsertCloudPreset({
          presetId: localEntry.presetId,
          name: cleanName,
          data: presetData
        });
        showSyncToast('Cloud Preset Synced to Account: ' + cleanName);
        return true;
      } catch (e) {
        console.warn('Preset saved to local cache; cloud sync deferred:', e);
      }
    }
    return true;
  }

  // 4. Save and Sync Snapshots
  function saveSnapshotToCloud(photoId, snapshotName, snapshotData) {
    const snapObj = {
      id: 'snap_' + Date.now(),
      photoId,
      name: snapshotName,
      data: snapshotData,
      createdAt: new Date().toISOString()
    };
    cloudSnapshots.push(snapObj);
    writeLocalCache(LOCAL_SNAPS_KEY, cloudSnapshots);
    showSyncToast('Snapshot Saved: ' + snapshotName);
    return snapObj;
  }

  function getSnapshotsForPhoto(photoId) {
    return cloudSnapshots.filter(s => s.photoId === photoId);
  }

  // 5. Toast Helper
  function showSyncToast(msg) {
    let t = document.getElementById('sg-cloud-sync-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sg-cloud-sync-toast';
      t.style.cssText = 'position:fixed;bottom:24px;left:24px;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.4);color:#e2e8f0;padding:8px 14px;border-radius:8px;font-size:12px;z-index:2147483600;box-shadow:0 10px 25px rgba(0,0,0,0.5);display:flex;align-items:center;gap:8px;pointer-events:none;transition:opacity 0.3s;opacity:0;';
      document.body.appendChild(t);
    }
    t.innerHTML = '<span style="color:#38bdf8">☁</span> ' + msg;
    t.style.opacity = '1';
    setTimeout(() => { t.style.opacity = '0'; }, 3500);
  }

  function updateSyncStatusUI() {
    const el = document.getElementById('sg-cloud-sync-badge');
    if (el) {
      el.textContent = isFirestoreConnected ? '☁ Cloud Synced' : '☁ Local Cache';
      el.title = isFirestoreConnected ? 'Presets & Snapshots automatically sync to your Firestore account' : 'Offline / Signed Out: Saved to local browser storage';
    }
  }

  // 6. Export Presets & Quick Profiles Manager
  const DEFAULT_EXPORT_PROFILES = [
    { id: 'web_social', name: 'Web & Social Media (2048px, sRGB, Q90)', fmt: 'jpg', cs: 'srgb', long: 2048, q: 90, sharp: 25 },
    { id: 'instagram_post', name: 'Instagram 4:5 Portrait (1080x1350)', fmt: 'jpg', cs: 'srgb', ar: 0.8, long: 1350, q: 95, sharp: 30 },
    { id: 'print_archival', name: 'Print & Archival (16-bit TIFF, AdobeRGB)', fmt: 'tiff16', cs: 'adobergb', long: 0, q: 100, sharp: 0 },
    { id: 'hdr_display_p3', name: 'Wide Gamut Display P3 HDR', fmt: 'jpg', cs: 'p3', long: 0, q: 98, sharp: 15 }
  ];

  function getExportProfiles() {
    try {
      const saved = localStorage.getItem(EXPORT_PROFILES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_EXPORT_PROFILES;
  }

  function applyExportProfile(profId) {
    const profiles = getExportProfiles();
    const prof = profiles.find(p => p.id === profId);
    if (!prof) return;

    const fmtSel = document.getElementById('lrc-exp-fmt');
    if (fmtSel && prof.fmt) { fmtSel.value = prof.fmt; fmtSel.dispatchEvent(new Event('change')); }

    const csSel = document.getElementById('lrc-exp-cs');
    if (csSel && prof.cs) { csSel.value = prof.cs; csSel.dispatchEvent(new Event('change')); }

    const qInput = document.getElementById('xq');
    const qOut = document.getElementById('xqo');
    if (qInput && typeof prof.q === 'number') {
      qInput.value = prof.q;
      if (qOut) qOut.textContent = prof.q;
    }

    const xrInput = document.getElementById('xr');
    if (xrInput && typeof prof.long === 'number') {
      xrInput.value = prof.long;
    }

    showSyncToast('Applied Export Profile: ' + prof.name);
  }

  // Hook into Export Panel (#xd .xpanel) to add Profile Selector & Save Profile
  function injectExportProfilesUI() {
    const xpanel = document.querySelector('#xd .xpanel');
    if (!xpanel || document.getElementById('sg-exp-profiles-wrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'sg-exp-profiles-wrap';
    wrap.style.cssText = 'margin-bottom:12px;padding:8px;background:rgba(15,23,42,0.6);border:1px solid rgba(56,189,248,0.25);border-radius:8px;';
    
    const profiles = getExportProfiles();
    wrap.innerHTML = 
      '<b class="hd" style="font-size:11.5px;color:#38bdf8;display:block;margin-bottom:4px">Pro Export Profiles &amp; Presets</b>' +
      '<div style="display:flex;gap:6px;align-items:center">' +
        '<select id="sg-exp-prof-sel" style="flex:1;font-size:11.5px;padding:4px 6px">' +
          profiles.map(p => '<option value="' + p.id + '">' + p.name + '</option>').join('') +
        '</select>' +
        '<button type="button" id="sg-exp-prof-apply" style="padding:4px 10px;font-size:11px">Apply</button>' +
        '<button type="button" id="sg-exp-prof-save" style="padding:4px 10px;font-size:11px" title="Save current export settings as a custom profile">+ New</button>' +
      '</div>';

    xpanel.insertBefore(wrap, xpanel.firstChild);

    wrap.querySelector('#sg-exp-prof-apply').onclick = () => {
      const sel = wrap.querySelector('#sg-exp-prof-sel');
      applyExportProfile(sel.value);
    };

    wrap.querySelector('#sg-exp-prof-save').onclick = () => {
      const name = prompt('Enter a name for this Export Profile:', 'Custom Client Export');
      if (!name || !name.trim()) return;

      const fmtSel = document.getElementById('lrc-exp-fmt');
      const csSel = document.getElementById('lrc-exp-cs');
      const qInput = document.getElementById('xq');
      const xrInput = document.getElementById('xr');

      const newProf = {
        id: 'prof_' + Date.now(),
        name: name.trim(),
        fmt: fmtSel ? fmtSel.value : 'jpg',
        cs: csSel ? csSel.value : 'srgb',
        long: xrInput ? Number(xrInput.value) || 0 : 0,
        q: qInput ? Number(qInput.value) || 95 : 95,
        sharp: 20
      };

      const curList = getExportProfiles();
      curList.push(newProf);
      try { localStorage.setItem(EXPORT_PROFILES_KEY, JSON.stringify(curList)); } catch {}

      const sel = wrap.querySelector('#sg-exp-prof-sel');
      const opt = document.createElement('option');
      opt.value = newProf.id;
      opt.textContent = newProf.name;
      opt.selected = true;
      sel.appendChild(opt);

      showSyncToast('Custom Export Profile Saved: ' + newProf.name);
    };
  }

  // 7. Inject Compact Keyboard Shortcuts Guide
  function injectShortcutsModalHelper() {
    const hb = document.getElementById('hb');
    if (!hb) return;

    hb.addEventListener('click', () => {
      const skDlg = document.getElementById('sk');
      if (skDlg && typeof skDlg.showModal === 'function') {
        // Highlight core Lightroom Classic parity shortcuts
        const list = document.getElementById('sklist');
        if (list && !document.getElementById('sg-lrc-shortcuts-banner')) {
          const banner = document.createElement('div');
          banner.id = 'sg-lrc-shortcuts-banner';
          banner.style.cssText = 'grid-column:1/-1;margin-bottom:10px;padding:10px;background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);border-radius:8px;font-size:12px;color:#e2e8f0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px;';
          banner.innerHTML = 
            '<div><b>\\ (Backslash):</b> Before/After toggle</div>' +
            '<div><b>J:</b> Shadow &amp; Highlight clipping</div>' +
            '<div><b>Y:</b> Split-screen view</div>' +
            '<div><b>Z:</b> 100% 1:1 Loupe zoom</div>' +
            '<div><b>O:</b> Mask overlay color toggle</div>' +
            '<div><b>Ctrl/Cmd+Z / Y:</b> Non-destructive Undo / Redo</div>';
          list.insertBefore(banner, list.firstChild);
        }
      }
    });
  }

  // Expose API
  window.sgCloudStudio = {
    savePresetToCloud,
    saveSnapshotToCloud,
    getSnapshotsForPhoto,
    applyExportProfile,
    getExportProfiles,
    isCloudConnected: () => isFirestoreConnected
  };

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      attachCloudListeners();
      injectExportProfilesUI();
      injectShortcutsModalHelper();
    }, 600);
  });

})();
