(() => {
  const SAFE_SHARE_RE = /^sh_[a-zA-Z0-9_-]{8,120}$/;

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function formatBytes(bytes) {
    const b = Math.max(0, Number(bytes || 0));
    if (b >= 1073741824) return (b / 1073741824).toFixed(2) + ' GB';
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  function formatShutter(shutter) {
    const s = Number(shutter);
    if (!Number.isFinite(s) || s <= 0) return '';
    if (s >= 1) return `${s.toFixed(1)}s`;
    return `1/${Math.round(1 / s)}s`;
  }

  function parseShareId() {
    const m = /^\/client\/share\/([^/?#]+)/.exec(window.location.pathname || '');
    const id = m ? decodeURIComponent(m[1]) : '';
    return SAFE_SHARE_RE.test(id) ? id : '';
  }

  const shareId = parseShareId();
  const tokenKey = shareId ? `sg.shareToken.${shareId}` : '';

  function getUnlockToken() {
    if (!tokenKey) return '';
    try {
      return sessionStorage.getItem(tokenKey) || '';
    } catch (_) {
      return '';
    }
  }

  function setUnlockToken(tok) {
    if (!tokenKey) return;
    try {
      if (tok) sessionStorage.setItem(tokenKey, tok);
      else sessionStorage.removeItem(tokenKey);
    } catch (_) {}
  }

  const state = {
    shareId,
    title: 'Client Preview',
    targetType: 'files',
    folderName: '',
    accessMode: 'public',
    locked: false,
    allowDownload: false,
    items: [],
    likedCloudIds: new Set(),
    filter: 'all', // all | liked
    lightboxIndex: -1,
    unlockError: '',
  };

  const titleEl = document.getElementById('cs-gallery-title');
  const pillsEl = document.getElementById('cs-meta-pills');
  const actionsEl = document.getElementById('cs-header-actions');
  const mainEl = document.getElementById('cs-main');
  const lightboxEl = document.getElementById('cs-lightbox');
  const lbImg = document.getElementById('cs-lb-img');
  const lbCounter = document.getElementById('cs-lb-counter');
  const lbFilename = document.getElementById('cs-lb-filename');
  const lbExif = document.getElementById('cs-lb-exif');
  const lbLikeBtn = document.getElementById('cs-lb-like-btn');
  const lbLikeLabel = document.getElementById('cs-lb-like-label');
  const lbDownloadBtn = document.getElementById('cs-lb-download-btn');
  const lbNoteInput = document.getElementById('cs-lb-note-input');
  const lbNoteForm = document.getElementById('cs-lb-note-form');
  const toastEl = document.getElementById('cs-toast');

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function visibleItems() {
    if (state.filter === 'liked') {
      return state.items.filter((it) => state.likedCloudIds.has(it.cloudId));
    }
    return state.items;
  }

  function buildDownloadZipUrl(all) {
    const params = new URLSearchParams();
    if (all) params.set('all', '1');
    const tok = getUnlockToken();
    if (tok) params.set('token', tok);
    const qs = params.toString();
    return `/api/cloud/shares/${encodeURIComponent(state.shareId)}/download-selected${qs ? '?' + qs : ''}`;
  }

  function triggerZipDownload(all) {
    const url = buildDownloadZipUrl(all);
    const a = document.createElement('a');
    a.href = url;
    a.download = '';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(all ? 'Preparing full gallery archive…' : 'Preparing your liked photos archive…');
  }

  function renderHeader() {
    document.title = `${state.title} — Photorium Client Preview`;
    if (titleEl) titleEl.textContent = state.title;

    if (pillsEl) {
      const targetBadge =
        state.targetType === 'folder' && state.folderName
          ? `<span class="cs-pill">Folder: ${esc(state.folderName === 'all' ? 'All Cloud Files' : state.folderName)}</span>`
          : `<span class="cs-pill">${state.items.length} Photo${state.items.length === 1 ? '' : 's'}</span>`;
      const modeBadge =
        state.accessMode === 'private'
          ? `<span class="cs-pill private">${state.locked ? 'Private · Locked' : 'Private · Unlocked'}</span>`
          : `<span class="cs-pill">Read-Only Preview</span>`;
      const likedBadge = !state.locked
        ? `<span class="cs-pill liked">♥ ${state.likedCloudIds.size} Liked</span>`
        : '';
      pillsEl.innerHTML = `${targetBadge}${modeBadge}${likedBadge}`;
    }

    if (actionsEl) {
      if (state.locked || !state.items.length) {
        actionsEl.innerHTML = '';
        return;
      }
      const likedCount = state.likedCloudIds.size;
      actionsEl.innerHTML = `
        <button type="button" class="cs-btn ${state.filter === 'all' ? 'active' : ''}" data-filter="all">
          All (${state.items.length})
        </button>
        <button type="button" class="cs-btn ${state.filter === 'liked' ? 'active' : ''}" data-filter="liked">
          ♥ Liked (${likedCount})
        </button>
        ${
          state.allowDownload
            ? `
          <button type="button" class="cs-btn cs-btn-primary" id="cs-dl-selected-btn" ${likedCount === 0 ? 'disabled' : ''}>
            ↓ Download Liked (${likedCount})
          </button>
          <button type="button" class="cs-btn" id="cs-dl-all-btn">
            ↓ Download All (.zip)
          </button>
        `
            : `<span class="cs-pill">View &amp; Proof Only</span>`
        }
      `;
    }
  }

  function renderError(title, message) {
    if (titleEl) titleEl.textContent = title;
    if (pillsEl) pillsEl.innerHTML = '';
    if (actionsEl) actionsEl.innerHTML = '';
    if (mainEl) {
      mainEl.innerHTML = `
        <div class="cs-state-card">
          <div class="cs-lock-icon">⚠</div>
          <h2>${esc(title)}</h2>
          <p>${esc(message)}</p>
        </div>
      `;
    }
  }

  function renderLockedGate() {
    renderHeader();
    if (!mainEl) return;
    mainEl.innerHTML = `
      <div class="cs-gate">
        <div class="cs-lock-icon">🔒</div>
        <h2>Private Client Gallery</h2>
        <p>Enter the access passcode shared by your photographer to view, like, and download photos from <b>${esc(state.title)}</b>.</p>
        <form class="cs-gate-form" id="cs-gate-form">
          <input type="password" id="cs-pass-input" placeholder="Enter gallery passcode…" autocomplete="current-password" required autofocus>
          ${state.unlockError ? `<div class="cs-error-msg">${esc(state.unlockError)}</div>` : ''}
          <button type="submit" class="cs-btn cs-btn-primary">Unlock Gallery</button>
        </form>
      </div>
    `;

    const form = document.getElementById('cs-gate-form');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pass = document.getElementById('cs-pass-input')?.value || '';
      if (!pass.trim()) return;
      state.unlockError = '';
      try {
        const r = await fetch(`/api/cloud/shares/${encodeURIComponent(state.shareId)}/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: pass }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.unlockToken) {
          state.unlockError = j.error || 'Incorrect passcode. Please try again.';
          renderLockedGate();
          return;
        }
        setUnlockToken(j.unlockToken);
        await loadShare();
      } catch (_) {
        state.unlockError = 'Could not reach server. Please try again.';
        renderLockedGate();
      }
    });
  }

  function renderGallery() {
    renderHeader();
    if (!mainEl) return;

    const list = visibleItems();
    if (!state.items.length) {
      mainEl.innerHTML = `
        <div class="cs-state-card">
          <h2>No Photos Available</h2>
          <p>This shared delivery folder currently has no active photos.</p>
        </div>
      `;
      return;
    }

    if (!list.length && state.filter === 'liked') {
      mainEl.innerHTML = `
        <div class="cs-state-card">
          <h2>No Liked Photos Yet</h2>
          <p>Click the heart button on any photo in the gallery to mark your favorites for selection or ZIP download.</p>
          <button type="button" class="cs-btn cs-btn-primary" id="cs-show-all-btn">Browse All Photos</button>
        </div>
      `;
      document.getElementById('cs-show-all-btn')?.addEventListener('click', () => {
        state.filter = 'all';
        renderGallery();
      });
      return;
    }

    mainEl.innerHTML = `
      <div class="cs-toolbar-note">
        <span>Click any photo for full-screen preview. Tap <b>♥</b> to mark favorites${state.allowDownload ? ', then download selected originals as a ZIP.' : '.'}</span>
        <span>Showing ${list.length} of ${state.items.length} photo${state.items.length === 1 ? '' : 's'}</span>
      </div>
      <div class="cs-grid" id="cs-grid">
        ${list
          .map((it) => {
            const isLiked = state.likedCloudIds.has(it.cloudId);
            const dims = it.width && it.height ? `${it.width}×${it.height}` : String(it.ext || '').toUpperCase();
            const metaParts = [dims, formatBytes(it.bytes)];
            if (it.camera) metaParts.push(it.camera);
            return `
              <article class="cs-card ${isLiked ? 'liked' : ''}" data-cloud-id="${esc(it.cloudId)}">
                <div class="cs-thumb-wrap" data-open-id="${esc(it.cloudId)}">
                  <img loading="lazy" decoding="async" src="${esc(it.thumbUrl)}" alt="${esc(it.filename)}">
                  <button type="button" class="cs-like-fab ${isLiked ? 'liked' : ''}" data-like-id="${esc(it.cloudId)}" aria-pressed="${isLiked ? 'true' : 'false'}" title="${isLiked ? 'Unlike photo' : 'Like photo'}">
                    <span>${isLiked ? '♥' : '♡'}</span>
                    <span>${isLiked ? 'Liked' : 'Like'}</span>
                  </button>
                  ${it.clientNote ? `<div class="cs-note-badge" title="${esc(it.clientNote)}">💬 ${esc(it.clientNote)}</div>` : ''}
                </div>
                <div class="cs-card-foot">
                  <div class="cs-card-meta">
                    <div class="cs-card-fn" title="${esc(it.filename)}">${esc(it.filename)}</div>
                    <div class="cs-card-sub">${esc(metaParts.join(' · '))}</div>
                  </div>
                  <div class="cs-card-acts">
                    <button type="button" class="cs-icon-btn" data-open-id="${esc(it.cloudId)}" title="Full-screen Preview">⤢</button>
                    ${
                      state.allowDownload && it.downloadUrl
                        ? `<a class="cs-icon-btn" href="${esc(it.downloadUrl)}" download="${esc(it.filename)}" title="Download Original">↓</a>`
                        : ''
                    }
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  async function toggleLike(cloudId) {
    const it = state.items.find((x) => x.cloudId === cloudId);
    if (!it) return;
    const nextLiked = !state.likedCloudIds.has(cloudId);

    // Optimistic update
    if (nextLiked) state.likedCloudIds.add(cloudId);
    else state.likedCloudIds.delete(cloudId);
    it.liked = nextLiked;
    renderGallery();
    if (state.lightboxIndex >= 0) renderLightbox();

    try {
      const headers = { 'Content-Type': 'application/json' };
      const tok = getUnlockToken();
      if (tok) headers['X-Share-Token'] = tok;
      const r = await fetch(`/api/cloud/shares/${encodeURIComponent(state.shareId)}/like`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ cloudId, liked: nextLiked }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (nextLiked) state.likedCloudIds.delete(cloudId);
        else state.likedCloudIds.add(cloudId);
        it.liked = !nextLiked;
        renderGallery();
        if (state.lightboxIndex >= 0) renderLightbox();
        showToast(j.error || 'Could not update favorite.');
        return;
      }
      if (Array.isArray(j.likedCloudIds)) {
        state.likedCloudIds = new Set(j.likedCloudIds);
        state.items.forEach((x) => {
          x.liked = state.likedCloudIds.has(x.cloudId);
        });
        renderGallery();
        if (state.lightboxIndex >= 0) renderLightbox();
      }
    } catch (_) {
      showToast('Network error saving selection.');
    }
  }

  async function saveClientNote(cloudId, note) {
    const it = state.items.find((x) => x.cloudId === cloudId);
    if (!it) return;
    const liked = state.likedCloudIds.has(cloudId);
    try {
      const headers = { 'Content-Type': 'application/json' };
      const tok = getUnlockToken();
      if (tok) headers['X-Share-Token'] = tok;
      const r = await fetch(`/api/cloud/shares/${encodeURIComponent(state.shareId)}/select`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ cloudId, liked, clientNote: note }),
      });
      if (!r.ok) throw new Error('Failed to save note');
      it.clientNote = note;
      renderGallery();
      showToast(note ? 'Proofing note saved.' : 'Proofing note cleared.');
    } catch (_) {
      showToast('Could not save note.');
    }
  }

  function renderLightbox() {
    const list = visibleItems();
    if (state.lightboxIndex < 0 || state.lightboxIndex >= list.length) {
      if (lightboxEl) lightboxEl.hidden = true;
      state.lightboxIndex = -1;
      return;
    }
    const it = list[state.lightboxIndex];
    const isLiked = state.likedCloudIds.has(it.cloudId);
    if (lightboxEl) lightboxEl.hidden = false;
    if (lbImg) {
      lbImg.src = it.previewUrl || it.thumbUrl;
      lbImg.alt = it.filename;
    }
    if (lbCounter) lbCounter.textContent = `${state.lightboxIndex + 1} / ${list.length}`;
    if (lbFilename) lbFilename.textContent = it.filename;
    if (lbExif) {
      const details = [];
      if (it.width && it.height) details.push(`${it.width}×${it.height}`);
      details.push(formatBytes(it.bytes));
      if (it.camera) details.push(it.camera);
      if (it.lens) details.push(it.lens);
      if (it.focal) details.push(`${it.focal}mm`);
      if (it.fnum) details.push(`f/${it.fnum}`);
      const sh = formatShutter(it.shutter);
      if (sh) details.push(sh);
      if (it.iso) details.push(`ISO ${it.iso}`);
      lbExif.innerHTML = details.map((d) => `<span>${esc(d)}</span>`).join('');
    }
    if (lbLikeBtn) {
      lbLikeBtn.classList.toggle('cs-btn-liked', isLiked);
      const heart = lbLikeBtn.querySelector('.cs-heart');
      if (heart) heart.textContent = isLiked ? '♥' : '♡';
    }
    if (lbLikeLabel) lbLikeLabel.textContent = isLiked ? 'Liked' : 'Like';
    if (lbDownloadBtn) {
      if (state.allowDownload && it.downloadUrl) {
        lbDownloadBtn.hidden = false;
        lbDownloadBtn.href = it.downloadUrl;
        lbDownloadBtn.download = it.filename;
      } else {
        lbDownloadBtn.hidden = true;
      }
    }
    if (lbNoteInput) lbNoteInput.value = it.clientNote || '';
  }

  function openLightboxById(cloudId) {
    const list = visibleItems();
    const idx = list.findIndex((x) => x.cloudId === cloudId);
    if (idx < 0) return;
    state.lightboxIndex = idx;
    renderLightbox();
  }

  function closeLightbox() {
    state.lightboxIndex = -1;
    if (lightboxEl) lightboxEl.hidden = true;
    if (lbImg) lbImg.src = '';
  }

  async function loadShare() {
    if (!state.shareId) {
      renderError('Invalid Gallery Link', 'This client preview link is malformed or incomplete.');
      return;
    }
    try {
      const headers = {};
      const tok = getUnlockToken();
      if (tok) headers['X-Share-Token'] = tok;
      const r = await fetch(`/api/cloud/shares/${encodeURIComponent(state.shareId)}`, { headers });
      const j = await r.json().catch(() => ({}));
      if (r.status === 410 || j.revoked) {
        renderError('Gallery Link Revoked', j.error || 'This delivery link has been disabled by the photographer.');
        return;
      }
      if (!r.ok) {
        renderError('Gallery Unavailable', j.error || 'This client gallery could not be found or has expired.');
        return;
      }

      state.title = j.title || 'Client Photo Delivery';
      state.targetType = j.targetType === 'folder' ? 'folder' : 'files';
      state.folderName = j.folderName || '';
      state.accessMode = j.accessMode === 'private' ? 'private' : 'public';
      state.locked = Boolean(j.locked);
      state.allowDownload = Boolean(j.allowDownload);
      state.items = Array.isArray(j.items) ? j.items : [];
      state.likedCloudIds = new Set(Array.isArray(j.likedCloudIds) ? j.likedCloudIds : []);

      if (state.locked) {
        if (tok) {
          setUnlockToken('');
          state.unlockError = 'Your session expired. Please re-enter the passcode.';
        }
        renderLockedGate();
      } else {
        renderGallery();
      }
    } catch (_) {
      renderError('Connection Error', 'Unable to load this gallery right now. Please refresh to retry.');
    }
  }

  // Event bindings
  actionsEl?.addEventListener('click', (ev) => {
    const filterBtn = ev.target?.closest?.('[data-filter]');
    if (filterBtn) {
      state.filter = filterBtn.dataset.filter === 'liked' ? 'liked' : 'all';
      renderGallery();
      return;
    }
    if (ev.target?.closest?.('#cs-dl-selected-btn')) {
      if (state.likedCloudIds.size > 0) triggerZipDownload(false);
      return;
    }
    if (ev.target?.closest?.('#cs-dl-all-btn')) {
      triggerZipDownload(true);
    }
  });

  mainEl?.addEventListener('click', (ev) => {
    const likeBtn = ev.target?.closest?.('[data-like-id]');
    if (likeBtn) {
      ev.stopPropagation();
      toggleLike(likeBtn.dataset.likeId);
      return;
    }
    const openEl = ev.target?.closest?.('[data-open-id]');
    if (openEl) {
      openLightboxById(openEl.dataset.openId);
    }
  });

  document.getElementById('cs-lb-close')?.addEventListener('click', closeLightbox);
  document.getElementById('cs-lb-backdrop')?.addEventListener('click', closeLightbox);
  document.getElementById('cs-lb-prev')?.addEventListener('click', () => {
    const list = visibleItems();
    if (!list.length) return;
    state.lightboxIndex = (state.lightboxIndex - 1 + list.length) % list.length;
    renderLightbox();
  });
  document.getElementById('cs-lb-next')?.addEventListener('click', () => {
    const list = visibleItems();
    if (!list.length) return;
    state.lightboxIndex = (state.lightboxIndex + 1) % list.length;
    renderLightbox();
  });
  lbLikeBtn?.addEventListener('click', () => {
    const list = visibleItems();
    const it = list[state.lightboxIndex];
    if (it) toggleLike(it.cloudId);
  });
  lbNoteForm?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const list = visibleItems();
    const it = list[state.lightboxIndex];
    if (!it) return;
    await saveClientNote(it.cloudId, (lbNoteInput?.value || '').trim());
  });

  window.addEventListener('keydown', (ev) => {
    if (state.lightboxIndex < 0) return;
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (ev.key === 'Escape') closeLightbox();
      return;
    }
    if (ev.key === 'Escape') {
      closeLightbox();
    } else if (ev.key === 'ArrowLeft') {
      const list = visibleItems();
      if (!list.length) return;
      state.lightboxIndex = (state.lightboxIndex - 1 + list.length) % list.length;
      renderLightbox();
    } else if (ev.key === 'ArrowRight') {
      const list = visibleItems();
      if (!list.length) return;
      state.lightboxIndex = (state.lightboxIndex + 1) % list.length;
      renderLightbox();
    } else if (ev.key === 'l' || ev.key === 'L') {
      const list = visibleItems();
      const it = list[state.lightboxIndex];
      if (it) toggleLike(it.cloudId);
    }
  });

  loadShare();
})();
