/* Photorium Global Error Notification System + Troubleshooting Deep-Links (v1.86.6) */
(() => {
  'use strict';

  const ERROR_CATALOG = {
    ERR_IMPORT_DECODE_FAILED: {
      title: 'Photo could not be decoded',
      origin: 'File issue',
      summary: 'The file appears corrupted, truncated, or uses an unreadable image stream.',
      anchor: 'troubleshoot-ERR_IMPORT_DECODE_FAILED',
    },
    ERR_IMPORT_PARTIAL: {
      title: 'Some photos failed to import',
      origin: 'Mixed / File issue',
      summary: 'Part of the batch imported cleanly while one or more files could not be saved or decoded.',
      anchor: 'troubleshoot-ERR_IMPORT_PARTIAL',
    },
    ERR_UNSUPPORTED_RAW: {
      title: 'Unsupported RAW or codec format',
      origin: 'Format / Codec issue',
      summary: 'This camera RAW variant or container format is not supported by the current decoder.',
      anchor: 'troubleshoot-ERR_UNSUPPORTED_RAW',
    },
    ERR_DISK_FULL: {
      title: 'Storage is full',
      origin: 'Device storage issue',
      summary: 'Your drive ran out of free space while saving originals, thumbnails, or catalog data.',
      anchor: 'troubleshoot-ERR_DISK_FULL',
    },
    ERR_DB_LOCKED: {
      title: 'Catalog database is temporarily busy',
      origin: 'Catalog / Lock issue',
      summary: 'Another operation or background process briefly locked the SQLite catalog.',
      anchor: 'troubleshoot-ERR_DB_LOCKED',
    },
    ERR_FILE_PERMISSION: {
      title: 'Permission denied',
      origin: 'OS permission issue',
      summary: 'Photorium does not have read/write permission for this file or folder.',
      anchor: 'troubleshoot-ERR_FILE_PERMISSION',
    },
    ERR_FILE_NOT_FOUND: {
      title: 'File not found or disconnected drive',
      origin: 'File / Drive issue',
      summary: 'The source file was moved, deleted, or lives on a disconnected external drive.',
      anchor: 'troubleshoot-ERR_FILE_NOT_FOUND',
    },
    ERR_MODEL_DOWNLOAD_BLOCKED: {
      title: 'AI model download failed or blocked',
      origin: 'Network / Security issue',
      summary: 'The model host could not be reached, redirected unexpectedly, or was blocked by firewall/proxy.',
      anchor: 'troubleshoot-ERR_MODEL_DOWNLOAD_BLOCKED',
    },
    ERR_MODEL_CHECKSUM_FAILED: {
      title: 'AI model file verification failed',
      origin: 'Download integrity issue',
      summary: 'The downloaded weights did not match the expected SHA-256 checksum and were discarded safely.',
      anchor: 'troubleshoot-ERR_MODEL_CHECKSUM_FAILED',
    },
    ERR_UPDATE_UNREACHABLE: {
      title: 'Update server unreachable',
      origin: 'Network issue',
      summary: 'Could not reach GitHub Releases or mirror endpoints to verify the latest version.',
      anchor: 'troubleshoot-ERR_UPDATE_UNREACHABLE',
    },
    ERR_UPDATE_RATE_LIMIT: {
      title: 'Update check rate-limited',
      origin: 'Remote API limit',
      summary: 'GitHub temporarily limited unauthenticated update checks. Fallback mirrors are used automatically.',
      anchor: 'troubleshoot-ERR_UPDATE_RATE_LIMIT',
    },
    ERR_NETWORK_OFFLINE: {
      title: 'You appear to be offline',
      origin: 'Network issue',
      summary: 'No internet connection was detected. Offline editing tools remain fully usable.',
      anchor: 'troubleshoot-ERR_NETWORK_OFFLINE',
    },
    ERR_DELETE_FAILED: {
      title: 'Could not delete photo(s)',
      origin: 'File / Catalog issue',
      summary: 'One or more selected photos could not be removed from the library or disk.',
      anchor: 'troubleshoot-ERR_DELETE_FAILED',
    },
    ERR_APP_INTERNAL: {
      title: 'Unexpected app error',
      origin: 'App issue (on our side)',
      summary: 'An internal problem occurred in Photorium. Copy details below and check solutions or report it.',
      anchor: 'troubleshoot-ERR_APP_INTERNAL',
    },
  };

  window.SG_ERROR_CATALOG = ERROR_CATALOG;

  function escHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function truncateUrlInText(text, maxLen = 78) {
    const s = String(text || '');
    return s.replace(/https?:\/\/[^\s"'<>]+/gi, (u) => {
      if (u.length <= maxLen) return u;
      return u.slice(0, 48) + '...' + u.slice(-20);
    });
  }

  function resolveTroubleshootingUrl(code) {
    const entry = ERROR_CATALOG[code] || ERROR_CATALOG.ERR_APP_INTERNAL;
    const anchor = entry.anchor || ('troubleshoot-' + (code || 'ERR_APP_INTERNAL'));
    try {
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return `${location.origin}/landing.html#${anchor}`;
      }
    } catch (_) {}
    return `https://photorium.app/landing.html#${anchor}`;
  }

  window.sgGetTroubleshootUrl = resolveTroubleshootingUrl;

  function classifyErrorFromMessage(msg, fallback = 'ERR_APP_INTERNAL') {
    const s = String(msg || '').toLowerCase();
    if (!s) return fallback;
    if (/enospc|disk full|no space left|quota exceeded|out of space/.test(s)) return 'ERR_DISK_FULL';
    if (/sqlite_busy|database is locked|catalog.*lock|db.*locked/.test(s)) return 'ERR_DB_LOCKED';
    if (/eacces|eperm|permission denied|read-only|access is denied/.test(s)) return 'ERR_FILE_PERMISSION';
    if (/enoent|not found|no such file|disconnected/.test(s)) return 'ERR_FILE_NOT_FOUND';
    if (/unsupported raw|unknown raw|libraw|unsupported format|unsupported image/.test(s)) return 'ERR_UNSUPPORTED_RAW';
    if (/checksum|sha-?256|sha256|integrity/.test(s)) return 'ERR_MODEL_CHECKSUM_FAILED';
    if (/blocked untrusted model host|model download|hf\.co|huggingface|xet-bridge/.test(s)) return 'ERR_MODEL_DOWNLOAD_BLOCKED';
    if (/rate.?limit|403/.test(s) && /release|github|update/.test(s)) return 'ERR_UPDATE_RATE_LIMIT';
    if (/github releases|update check|could not reach.*release/.test(s)) return 'ERR_UPDATE_UNREACHABLE';
    if (/offline|enotfound|econnrefused|networkerror|failed to fetch|err_internet_disconnected/.test(s)) {
      return (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'ERR_NETWORK_OFFLINE' : fallback;
    }
    if (/decode|corrupt|invalid jpeg|premature end|vips|sharp|empty buffer|bad header/.test(s)) return 'ERR_IMPORT_DECODE_FAILED';
    return fallback;
  }

  window.sgClassifyError = classifyErrorFromMessage;

  function copyTextSafe(text) {
    return new Promise((resolve) => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).then(() => resolve(true)).catch(() => fallbackCopy(text, resolve));
      } else {
        fallbackCopy(text, resolve);
      }
    });
  }

  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      done(Boolean(ok));
    } catch (_) {
      done(false);
    }
  }

  window.sgCopyText = copyTextSafe;

  let toastContainer = null;
  const recentKeys = new Map();

  function ensureStylesAndContainer() {
    if (!document.getElementById('sg-err-toast-css')) {
      const css = document.createElement('style');
      css.id = 'sg-err-toast-css';
      css.textContent = `
        #sg-err-stack{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;flex-direction:column;gap:10px;max-width:min(420px,calc(100vw - 24px));pointer-events:none}
        .sg-err-card{pointer-events:auto;background:linear-gradient(180deg,rgba(24,20,32,.97),rgba(13,15,24,.97));border:1px solid rgba(255,99,112,.45);border-left:4px solid #ff5f6d;color:#f4f7fb;border-radius:12px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,.55);font:12.5px/1.42 Inter,system-ui,-apple-system,sans-serif;animation:sgErrIn .2s ease-out}
        .sg-err-card.warn{border-color:rgba(255,193,74,.45);border-left-color:#f5b942}
        .sg-err-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px}
        .sg-err-title{font-weight:700;font-size:13px;color:#fff;margin:0}
        .sg-err-meta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px}
        .sg-err-code{display:inline-flex;align-items:center;padding:2px 7px;border-radius:5px;background:rgba(255,95,109,.16);border:1px solid rgba(255,95,109,.35);color:#ff9aa3;font:600 10.5px/1.2 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.2px}
        .sg-err-card.warn .sg-err-code{background:rgba(245,185,66,.16);border-color:rgba(245,185,66,.35);color:#ffd885}
        .sg-err-origin{display:inline-flex;align-items:center;padding:2px 7px;border-radius:5px;background:rgba(255,255,255,.07);color:#cbd5e1;font-size:10.5px;font-weight:600}
        .sg-err-count{display:inline-flex;align-items:center;padding:2px 6px;border-radius:999px;background:rgba(255,95,109,.28);border:1px solid rgba(255,95,109,.5);color:#ffd5d9;font:700 10.5px/1.1 ui-monospace,SFMono-Regular,Consolas,monospace}
        .sg-err-card.warn .sg-err-count{background:rgba(245,185,66,.28);border-color:rgba(245,185,66,.5);color:#fff0c2}
        .sg-err-msg{color:#dbe4f0;font-size:12px;word-break:break-word;margin:0 0 8px}
        .sg-err-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
        .sg-err-acts button,.sg-err-acts a{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:7px;font-size:11.5px;font-weight:600;text-decoration:none;cursor:pointer;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#f1f5f9;line-height:1.3}
        .sg-err-acts button.sg-err-retry{background:rgba(61,214,255,.22);border-color:rgba(61,214,255,.55);color:#fff}
        .sg-err-acts button.sg-err-retry:disabled{opacity:.6;cursor:wait}
        .sg-err-acts a.sg-err-sol{background:rgba(61,214,255,.12);border-color:rgba(61,214,255,.35);color:#8be7ff}
        .sg-err-acts button:hover,.sg-err-acts a:hover{filter:brightness(1.12)}
        .sg-err-bar{pointer-events:auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;border-radius:10px;background:rgba(15,23,42,.95);border:1px solid rgba(61,214,255,.4);color:#e2e8f0;font:600 11.5px/1.2 Inter,system-ui,-apple-system,sans-serif;box-shadow:0 10px 26px rgba(0,0,0,.45)}
        .sg-err-bar button{padding:3px 10px;border-radius:6px;border:1px solid rgba(61,214,255,.55);background:rgba(61,214,255,.2);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer}
        .sg-err-bar button.sg-err-bar-clr{border-color:rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#cbd5e1;font-weight:600}
        .sg-err-x{background:transparent;border:0;color:#94a3b8;font-size:18px;line-height:1;padding:0 2px;cursor:pointer}
        .sg-err-x:hover{color:#fff}
        @keyframes sgErrIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      `;
      document.head.appendChild(css);
    }
    if (!toastContainer || !document.body.contains(toastContainer)) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'sg-err-stack';
      toastContainer.setAttribute('aria-live', 'assertive');
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function openExternalSafe(url) {
    try {
      if (window.__PHOTORIUM_DESKTOP__ && typeof window.__PHOTORIUM_DESKTOP__.openExternal === 'function') {
        window.__PHOTORIUM_DESKTOP__.openExternal(url);
        return;
      }
    } catch (_) {}
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (_) {}
  }

  const failedActions = new Map();

  function buildFallbackRetry(code, context) {
    if (context && context.retryable === false) return null;
    if (code === 'ERR_UPDATE_UNREACHABLE' || code === 'ERR_UPDATE_RATE_LIMIT') {
      return () => {
        if (window.sgCheckForUpdates) return window.sgCheckForUpdates({ manual: true, force: true });
        if (typeof window.checkPhotoriumUpdates === 'function') return window.checkPhotoriumUpdates({ manual: true, force: true });
        const btn = document.getElementById('dsk-upd-refresh');
        if (btn) btn.click();
      };
    }
    if (code === 'ERR_DB_LOCKED' || code === 'ERR_NETWORK_OFFLINE') {
      return () => {
        if (typeof window.refresh === 'function') return window.refresh();
        if (typeof refresh === 'function') return refresh();
      };
    }
    if (code === 'ERR_IMPORT_PARTIAL' && typeof window.openImportSummaryDrawer === 'function' && window.__SG_LAST_IMPORT_SUMMARY__) {
      return () => window.openImportSummaryDrawer(window.__SG_LAST_IMPORT_SUMMARY__);
    }
    if (code === 'ERR_MODEL_DOWNLOAD_BLOCKED' || code === 'ERR_MODEL_CHECKSUM_FAILED') {
      return () => {
        const aiBtn = document.getElementById('sg-ai-pkg-btn') || document.querySelector('[data-open-models], #ai-models-btn');
        if (aiBtn) aiBtn.click();
      };
    }
    return null;
  }

  function syncRetryAllBar(stack) {
    if (!stack) return;
    const retryableCards = Array.from(stack.children).filter((el) => el && el.classList && el.classList.contains('sg-err-card') && typeof el._onRetry === 'function');
    let bar = stack.querySelector ? stack.querySelector('.sg-err-bar') : Array.from(stack.children).find((c) => c.className === 'sg-err-bar');
    if (retryableCards.length < 2) {
      if (bar) { try { bar.remove(); } catch (_) {} }
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'sg-err-bar';
      bar.innerHTML = `<span class="sg-err-bar-txt"></span><div style="display:flex;gap:6px"><button type="button" class="sg-err-bar-retry">Retry All</button><button type="button" class="sg-err-bar-clr">Dismiss</button></div>`;
      if (stack.insertBefore && stack.firstChild) stack.insertBefore(bar, stack.firstChild);
      else stack.appendChild(bar);
      const retryAllBtn = bar.querySelector('.sg-err-bar-retry');
      if (retryAllBtn) retryAllBtn.onclick = () => window.sgRetryAllFailed();
      const clrBtn = bar.querySelector('.sg-err-bar-clr');
      if (clrBtn) clrBtn.onclick = () => window.sgClearFailedActions();
    }
    const txt = bar.querySelector('.sg-err-bar-txt');
    if (txt) txt.textContent = `${retryableCards.length} failed items`;
  }

  async function runCardRetry(card, btn, defaultLabel) {
    if (!card || typeof card._onRetry !== 'function') return false;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Retrying...';
    }
    try {
      const res = await card._onRetry();
      if (res !== false) {
        failedActions.delete(card.dataset.dedupeKey);
        const stack = card.parentNode;
        try { card.remove(); } catch (_) {}
        syncRetryAllBar(stack);
        return true;
      }
    } catch (_) {
      // Retry failed again — keep button ready for another attempt
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = defaultLabel || 'Retry';
    }
    return false;
  }

  window.sgRetryAllFailed = async function sgRetryAllFailed() {
    const stack = ensureStylesAndContainer();
    const cards = Array.from(stack.children).filter((el) => el && el.classList && el.classList.contains('sg-err-card') && typeof el._onRetry === 'function');
    let okCount = 0;
    for (const card of cards) {
      const btn = card.querySelector ? card.querySelector('.sg-err-retry') : null;
      const ok = await runCardRetry(card, btn, card._retryLabel || 'Retry');
      if (ok) okCount++;
    }
    syncRetryAllBar(stack);
    return okCount;
  };

  window.sgClearFailedActions = function sgClearFailedActions() {
    failedActions.clear();
    const stack = document.getElementById('sg-err-stack');
    if (stack) {
      for (const child of Array.from(stack.children)) {
        try { child.remove(); } catch (_) {}
      }
    }
  };

  window.sgGetFailedActionsCount = function sgGetFailedActionsCount() {
    return failedActions.size;
  };

  window.sgNotifyError = function sgNotifyError(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    const rawMsg = String(o.message || o.cause || '').trim();
    const code = (o.code && ERROR_CATALOG[o.code])
      ? o.code
      : classifyErrorFromMessage(rawMsg + ' ' + String(o.technical || ''), o.code && /^ERR_/.test(o.code) ? o.code : 'ERR_APP_INTERNAL');
    const meta = ERROR_CATALOG[code] || ERROR_CATALOG.ERR_APP_INTERNAL;
    const title = String(o.title || meta.title);
    const origin = String(o.origin || meta.origin);
    const bodyText = truncateUrlInText(rawMsg || meta.summary);
    const severity = o.severity === 'warn' ? 'warn' : 'error';
    const solUrl = resolveTroubleshootingUrl(code);
    const retryFn = typeof o.onRetry === 'function' ? o.onRetry : buildFallbackRetry(code, o);
    const retryLabel = String(o.retryLabel || 'Retry');
    const dedupeKey = `${code}|${title}|${bodyText.slice(0, 80)}`;
    const now = Date.now();
    const ver = String(window.__PHOTORIUM_VERSION__ || '1.86.8');
    const detailsPayload = [
      `Photorium Error Report (v${ver})`,
      `Code: ${code}`,
      `Category: ${origin}`,
      `Title: ${title}`,
      `Message: ${rawMsg || meta.summary}`,
      o.source ? `Source: ${o.source}` : '',
      o.details ? `Details: ${typeof o.details === 'string' ? o.details : JSON.stringify(o.details, null, 2)}` : '',
      o.technical ? `Technical: ${o.technical}` : '',
      `Platform: ${navigator.platform || 'unknown'} | Online: ${navigator.onLine}`,
      `Solutions: ${solUrl}`,
      `Time: ${new Date().toISOString()}`,
    ].filter(Boolean).join('\n');

    if (typeof retryFn === 'function') {
      failedActions.set(dedupeKey, { code, title, message: bodyText, onRetry: retryFn, retryLabel, time: now });
    }

    const stack = ensureStylesAndContainer();
    // Coalesce repeated identical errors into the existing visible card with an ×N badge
    const existingCard = Array.from(stack.children).find((el) => el && el.dataset && el.dataset.dedupeKey === dedupeKey);
    if (existingCard && !o.force) {
      const nextCount = (Number(existingCard.dataset.repeatCount) || 1) + 1;
      existingCard.dataset.repeatCount = String(nextCount);
      existingCard._detailsPayload = `${detailsPayload}\nOccurrences: ${nextCount}`;
      if (typeof retryFn === 'function') {
        existingCard._onRetry = retryFn;
        existingCard._retryLabel = retryLabel;
      }
      let badge = existingCard.querySelector('.sg-err-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'sg-err-count';
        const metaRow = existingCard.querySelector('.sg-err-meta');
        if (metaRow) metaRow.appendChild(badge);
      }
      badge.textContent = `\u00d7${nextCount}`;
      recentKeys.set(dedupeKey, now);
      syncRetryAllBar(stack);
      return existingCard;
    }

    if (!o.force && recentKeys.has(dedupeKey) && now - recentKeys.get(dedupeKey) < 4000) {
      return null;
    }
    recentKeys.set(dedupeKey, now);
    if (recentKeys.size > 40) {
      const cutoff = now - 15000;
      for (const [k, t] of recentKeys) if (t < cutoff) recentKeys.delete(k);
    }

    while (Array.from(stack.children).filter((el) => el && el.classList && el.classList.contains('sg-err-card')).length >= 3) {
      const oldestCard = Array.from(stack.children).find((el) => el && el.classList && el.classList.contains('sg-err-card'));
      if (!oldestCard) break;
      oldestCard.remove();
    }

    const card = document.createElement('div');
    card.className = 'sg-err-card' + (severity === 'warn' ? ' warn' : '');
    card.setAttribute('role', 'alert');
    card.dataset.errorCode = code;
    card.dataset.dedupeKey = dedupeKey;
    card.dataset.repeatCount = '1';
    card._detailsPayload = detailsPayload;
    card._onRetry = retryFn || null;
    card._retryLabel = retryLabel;
    card.innerHTML = `
      <div class="sg-err-head">
        <div class="sg-err-title">${escHtml(title)}</div>
        <button type="button" class="sg-err-x" aria-label="Dismiss error notification">&times;</button>
      </div>
      <div class="sg-err-meta">
        <span class="sg-err-code">${escHtml(code)}</span>
        <span class="sg-err-origin">${escHtml(origin)}</span>
      </div>
      <p class="sg-err-msg">${escHtml(bodyText)}</p>
      <div class="sg-err-acts">
        ${typeof retryFn === 'function' ? `<button type="button" class="sg-err-retry">${escHtml(retryLabel)}</button>` : ''}
        <button type="button" class="sg-err-copy">Copy Error Details</button>
        <a href="${escHtml(solUrl)}" target="_blank" rel="noopener noreferrer" class="sg-err-sol">View Solutions &rarr;</a>
      </div>
    `;

    const dismiss = () => {
      failedActions.delete(dedupeKey);
      try { card.remove(); } catch (_) {}
      syncRetryAllBar(stack);
    };
    card.querySelector('.sg-err-x').onclick = dismiss;
    const retryBtn = card.querySelector('.sg-err-retry');
    if (retryBtn) {
      retryBtn.onclick = () => runCardRetry(card, retryBtn, retryLabel);
    }
    const copyBtn = card.querySelector('.sg-err-copy');
    copyBtn.onclick = async () => {
      const ok = await copyTextSafe(card._detailsPayload || detailsPayload);
      copyBtn.textContent = ok ? 'Copied!' : 'Copy failed';
      setTimeout(() => { copyBtn.textContent = 'Copy Error Details'; }, 1800);
    };
    const solLink = card.querySelector('.sg-err-sol');
    solLink.onclick = (ev) => {
      if (window.__PHOTORIUM_DESKTOP__ && typeof window.__PHOTORIUM_DESKTOP__.openExternal === 'function') {
        ev.preventDefault();
        openExternalSafe(solUrl);
      }
    };

    stack.appendChild(card);
    syncRetryAllBar(stack);

    // Keep errors visible until dismissed unless explicitly marked autoClose
    if (o.autoCloseMs && o.autoCloseMs > 0) {
      setTimeout(dismiss, o.autoCloseMs);
    }

    try {
      window.dispatchEvent(new CustomEvent('sg:error-notified', { detail: { code, title, origin, message: bodyText, solUrl, retryable: typeof retryFn === 'function' } }));
    } catch (_) {}
    return card;
  };

  // Capture unexpected runtime errors & unhandled promise rejections
  const IGNORED_RE = /ResizeObserver loop|Script error\.|Non-Error promise rejection captured/i;
  window.addEventListener('error', (ev) => {
    const msg = String(ev && (ev.message || (ev.error && ev.error.message)) || '');
    if (!msg || IGNORED_RE.test(msg)) return;
    // Ignore external extension / favicon resource errors
    if (ev.target && ev.target !== window && ev.target.tagName) return;
    window.sgNotifyError({
      code: classifyErrorFromMessage(msg, 'ERR_APP_INTERNAL'),
      message: msg,
      source: ev.filename ? `${ev.filename}:${ev.lineno || 0}` : 'window.onerror',
      technical: ev.error && ev.error.stack ? String(ev.error.stack).slice(0, 1200) : '',
    });
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = ev && ev.reason;
    const msg = String(reason && (reason.message || reason) || '');
    if (!msg || IGNORED_RE.test(msg) || /AbortError|The user aborted a request/i.test(msg)) return;
    window.sgNotifyError({
      code: classifyErrorFromMessage(msg, 'ERR_APP_INTERNAL'),
      message: msg,
      source: 'unhandledrejection',
      technical: reason && reason.stack ? String(reason.stack).slice(0, 1200) : '',
    });
  });
})();
