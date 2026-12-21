/* Modular Gemini Studio Modal (Multi-turn Chat, Create/Edit Image, Animate Video via @google/genai) */
(() => {
  'use strict';
  if (window.__SG_GEMINI_STUDIO_INIT__) return;
  window.__SG_GEMINI_STUDIO_INIT__ = true;

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function readStoredAiCfg() {
    if (typeof AICFG !== 'undefined' && AICFG && AICFG.keys) return AICFG;
    try {
      return JSON.parse(localStorage.getItem('sg.ai.cfg') || '{}');
    } catch (_) {
      return {};
    }
  }

  function getGeminiKey() {
    const cfg = readStoredAiCfg();
    return String(cfg?.keys?.gemini || '').trim();
  }

  function saveGeminiKey(val) {
    const k = String(val || '').trim();
    if (typeof AICFG !== 'undefined' && AICFG) {
      if (!AICFG.keys) AICFG.keys = {};
      AICFG.keys.gemini = k;
      if (typeof cfgSave === 'function') cfgSave();
      if (typeof cfgSyncUI === 'function') cfgSyncUI();
      return;
    }
    const cfg = readStoredAiCfg();
    if (!cfg.keys) cfg.keys = {};
    cfg.keys.gemini = k;
    try {
      localStorage.setItem('sg.ai.cfg', JSON.stringify(cfg));
    } catch (_) {}
    try {
      window.dispatchEvent(new CustomEvent('sg:aicfg-changed'));
    } catch (_) {}
  }

  function captureActiveCanvasDataUrl(maxDim = 1024) {
    const c = document.getElementById('c');
    const isLoaded = typeof loaded !== 'undefined' ? !!loaded : c && c.width > 16;
    if (!c || !isLoaded || c.width < 16 || c.height < 16) return '';
    try {
      const k = Math.min(1, maxDim / Math.max(c.width, c.height));
      const tmp = document.createElement('canvas');
      tmp.width = Math.max(16, Math.round(c.width * k));
      tmp.height = Math.max(16, Math.round(c.height * k));
      tmp.getContext('2d').drawImage(c, 0, 0, tmp.width, tmp.height);
      return tmp.toDataURL('image/jpeg', 0.88);
    } catch (_) {
      return '';
    }
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('Could not read selected file.'));
      fr.readAsDataURL(file);
    });
  }

  // Mount topbar trigger button cleanly before AI Settings / Account / Help
  const topEl = document.getElementById('top');
  let openBtn = document.getElementById('gs-open-btn');
  if (topEl && !openBtn) {
    openBtn = document.createElement('button');
    openBtn.id = 'gs-open-btn';
    openBtn.type = 'button';
    openBtn.innerHTML = '✦ Gemini Studio';
    openBtn.title = 'Open Gemini Studio: Chat, Create & Edit Images, Animate Video';
    const anchor =
      document.getElementById('ns-aicfg-btn') ||
      document.getElementById('sg-pub-btn') ||
      document.getElementById('hb');
    if (anchor && anchor.parentNode === topEl) topEl.insertBefore(openBtn, anchor);
    else topEl.appendChild(openBtn);
  }

  // Create Dialog
  const dlg = document.createElement('dialog');
  dlg.id = 'gs-dlg';
  dlg.setAttribute('aria-labelledby', 'gs-dlg-title');
  dlg.innerHTML = `
    <div class="gs-head">
      <h3 id="gs-dlg-title">✦ Gemini Studio</h3>
      <span class="sg-eng-badge" data-eng="gemini">Gemini API</span>
      <button type="button" id="gs-key-badge" class="gs-key-badge missing" title="Configure your Gemini API Key">Checking key…</button>
      <span class="grow"></span>
      <button type="button" id="gs-close-btn">Close</button>
    </div>

    <div id="gs-key-bar" class="gs-key-bar" hidden>
      <div style="font-size:12px;color:#bae6fd">Enter a Google Gemini API key (stored locally in this browser) or configure <code>GEMINI_API_KEY</code> on the server.</div>
      <div class="gs-key-bar-row">
        <input type="password" id="gs-key-input" placeholder="AIza... Gemini API key" autocomplete="off">
        <button type="button" id="gs-key-save" class="gs-btn-primary">Save Key</button>
        <button type="button" id="gs-key-clear">Clear</button>
      </div>
    </div>
    <div class="sg-ai-cap-note warn" style="margin:6px 0 8px;padding:6px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.28);color:#bae6fd">Cloud-Only Tool (Google Gemini API Required): Chat, Create/Edit Image, and Animate Video require a Gemini API key &amp; internet connection — they cannot run offline or via Local/ChatGPT models. Use Quick AI, Style Studio, or Batch Edit for offline built-in AI.</div>

    <div class="gs-tabs" role="tablist">
      <button type="button" class="on" data-gs-tab="chat" role="tab" aria-selected="true">Chat</button>
      <button type="button" data-gs-tab="image" role="tab" aria-selected="false">Create / Edit Image</button>
      <button type="button" data-gs-tab="video" role="tab" aria-selected="false">Animate Video</button>
    </div>

    <!-- Chat Pane -->
    <div id="gs-pane-chat" class="gs-pane">
      <div class="gs-card gs-row">
        <label class="gs-field">
          <span>Model</span>
          <select id="gs-chat-model">
            <option value="gemini-2.5-flash">gemini-2.5-flash (Fast Multimodal)</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro (Deep Reasoning)</option>
            <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Instant)</option>
          </select>
        </label>
        <label class="gs-field">
          <span>Attach Reference Photo</span>
          <div class="gs-ref-wrap">
            <button type="button" id="gs-chat-use-cur">Active Photo</button>
            <input type="file" id="gs-chat-file" accept="image/*" style="max-width:170px;font-size:11px">
            <button type="button" id="gs-chat-clear-ref" hidden>Clear</button>
            <img id="gs-chat-thumb" class="gs-ref-thumb" alt="Chat reference" hidden>
          </div>
        </label>
      </div>
      <div id="gs-chat-thread" class="gs-chat-thread">
        <div class="gs-msg model">
          <div class="gs-msg-meta"><span>Gemini Studio</span><span class="gs-model-tag">ready</span></div>
          Ask for lighting critiques, color grading recipes, RAW workflow guidance, or attach a frame for visual feedback.
        </div>
      </div>
      <div class="gs-chat-compose">
        <textarea id="gs-chat-input" placeholder="Ask Gemini anything about your photo, color grade, composition, or lighting..."></textarea>
        <div style="display:flex;flex-direction:column;gap:6px">
          <button type="button" id="gs-chat-send" class="gs-btn-primary">Send</button>
          <button type="button" id="gs-chat-reset">New Chat</button>
        </div>
      </div>
      <div id="gs-chat-status" class="gs-status"></div>
    </div>

    <!-- Image Pane -->
    <div id="gs-pane-image" class="gs-pane" hidden>
      <div class="gs-card">
        <label class="gs-field">
          <span>Prompt (Text-to-Image or Instruction to Edit Reference Photo)</span>
          <textarea id="gs-img-prompt" rows="3" placeholder="e.g. Golden hour coastal portrait on 35mm Kodak Portra 400 with warm rim light, OR describe edits to the attached photo..."></textarea>
        </label>
        <div class="gs-row" style="margin-top:8px">
          <label class="gs-field">
            <span>Aspect Ratio</span>
            <select id="gs-img-ar">
              <option value="1:1">1:1 (Square)</option>
              <option value="4:3">4:3 (Classic)</option>
              <option value="3:4">3:4 (Portrait)</option>
              <option value="16:9">16:9 (Widescreen)</option>
              <option value="9:16">9:16 (Vertical)</option>
            </select>
          </label>
          <label class="gs-field">
            <span>Resolution</span>
            <select id="gs-img-size">
              <option value="1K">1K Standard</option>
              <option value="2K">2K High Detail</option>
              <option value="4K">4K Ultra Detail</option>
            </select>
          </label>
          <label class="gs-field">
            <span>Optional Reference Photo</span>
            <div class="gs-ref-wrap">
              <button type="button" id="gs-img-use-cur">Active Photo</button>
              <input type="file" id="gs-img-file" accept="image/*" style="max-width:165px;font-size:11px">
              <button type="button" id="gs-img-clear-ref" hidden>Clear</button>
              <img id="gs-img-thumb" class="gs-ref-thumb" alt="Edit reference" hidden>
            </div>
          </label>
        </div>
        <div class="gs-actions">
          <button type="button" id="gs-img-go" class="gs-btn-primary">✦ Generate / Edit Image</button>
          <button type="button" id="gs-img-retry" hidden>Retry</button>
          <span id="gs-img-status" class="gs-status"></span>
        </div>
      </div>
      <div id="gs-img-stage" class="gs-stage" hidden>
        <img id="gs-img-out" alt="Generated Gemini output">
        <div class="gs-actions">
          <button type="button" id="gs-img-save" class="gs-btn-primary">Save to Photorium Library</button>
          <a id="gs-img-dl" class="gs-link-btn" download="gemini-studio.png" href="#">Download PNG</a>
        </div>
      </div>
    </div>

    <!-- Video Pane -->
    <div id="gs-pane-video" class="gs-pane" hidden>
      <div class="gs-card">
        <label class="gs-field">
          <span>Motion Prompt</span>
          <textarea id="gs-vid-prompt" rows="3" placeholder="e.g. Slow cinematic push-in with subtle wind movement through tall grass and drifting golden clouds..."></textarea>
        </label>
        <div class="gs-row" style="margin-top:8px">
          <div class="gs-field">
            <span>Aspect Ratio</span>
            <div class="gs-ar-toggle" id="gs-vid-ar-wrap">
              <button type="button" class="on" data-vid-ar="16:9">16:9 Landscape</button>
              <button type="button" data-vid-ar="9:16">9:16 Portrait</button>
            </div>
          </div>
          <label class="gs-field">
            <span>Starting Frame (Optional)</span>
            <div class="gs-ref-wrap">
              <button type="button" id="gs-vid-use-cur">Active Photo</button>
              <input type="file" id="gs-vid-file" accept="image/*" style="max-width:165px;font-size:11px">
              <button type="button" id="gs-vid-clear-ref" hidden>Clear</button>
              <img id="gs-vid-thumb" class="gs-ref-thumb" alt="Video start frame" hidden>
            </div>
          </label>
        </div>
        <div class="gs-actions">
          <button type="button" id="gs-vid-go" class="gs-btn-primary">✦ Animate to Video</button>
          <button type="button" id="gs-vid-retry" hidden>Retry</button>
          <span id="gs-vid-status" class="gs-status"></span>
        </div>
      </div>
      <div id="gs-vid-stage" class="gs-stage" hidden>
        <video id="gs-vid-out" controls autoplay loop playsinline></video>
        <div class="gs-actions">
          <a id="gs-vid-dl" class="gs-link-btn" download="gemini-video.mp4" href="#">Download MP4</a>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);

  let serverHasEnvKey = false;
  let chatHistory = [];
  let chatRefDataUrl = '';
  let imgRefDataUrl = '';
  let vidRefDataUrl = '';
  let lastGeneratedImageUrl = '';
  let vidAspectRatio = '16:9';

  const keyBadge = dlg.querySelector('#gs-key-badge');
  const keyBar = dlg.querySelector('#gs-key-bar');
  const keyInput = dlg.querySelector('#gs-key-input');

  function refreshKeyBadge() {
    const k = getGeminiKey();
    if (k || serverHasEnvKey) {
      keyBadge.textContent = k ? 'Browser Key Ready' : 'Server Key Ready';
      keyBadge.className = 'gs-key-badge ready';
    } else {
      keyBadge.textContent = 'Add API Key';
      keyBadge.className = 'gs-key-badge missing';
    }
    if (document.activeElement !== keyInput) keyInput.value = k;
  }

  async function loadGeminiStatus() {
    try {
      const r = await fetch('/api/gemini/status');
      const j = await r.json().catch(() => ({}));
      serverHasEnvKey = !!j.hasEnvKey;
      const selEl = dlg.querySelector('#gs-chat-model');
      if (selEl && Array.isArray(j.chatModels) && j.chatModels.length) {
        const curVal = selEl.value;
        const normalized = j.chatModels.map((m) => (typeof m === 'string' ? { id: m, label: m } : m));
        selEl.innerHTML = normalized
          .map((m) => `<option value="${esc(m.id)}">${esc(m.label || m.id)}</option>`)
          .join('');
        if (normalized.some((m) => m.id === curVal)) selEl.value = curVal;
      }
    } catch (_) {}
    refreshKeyBadge();
  }

  keyBadge.onclick = () => {
    keyBar.hidden = !keyBar.hidden;
    if (!keyBar.hidden) keyInput.focus();
  };
  dlg.querySelector('#gs-key-save').onclick = () => {
    saveGeminiKey(keyInput.value);
    refreshKeyBadge();
    keyBar.hidden = true;
  };
  dlg.querySelector('#gs-key-clear').onclick = () => {
    keyInput.value = '';
    saveGeminiKey('');
    refreshKeyBadge();
  };
  window.addEventListener('sg:aicfg-changed', refreshKeyBadge);

  const gsModelSel = dlg.querySelector('#gs-chat-model');
  if (gsModelSel) {
    gsModelSel.dataset.selectedModel = gsModelSel.value;
    const gsStInit = dlg.querySelector('#gs-chat-status');
    if (gsStInit) gsStInit.setAttribute('role', 'status');
    gsModelSel.addEventListener('change', () => {
      gsModelSel.dataset.selectedModel = gsModelSel.value;
      const lbl = gsModelSel.options[gsModelSel.selectedIndex]?.textContent || gsModelSel.value;
      const gsSt = dlg.querySelector('#gs-chat-status');
      if (gsSt) {
        gsSt.setAttribute('role', 'status');
        gsSt.textContent = `Active Gemini model: ${lbl}`;
      }
      const mainSt = document.getElementById('st');
      if (mainSt) mainSt.textContent = `Gemini Studio model: ${lbl}`;
    });
  }

  dlg.querySelector('#gs-close-btn').onclick = () => dlg.close();

  function switchTab(tabName) {
    dlg.querySelectorAll('[data-gs-tab]').forEach((b) => {
      const on = b.dataset.gsTab === tabName;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    dlg.querySelectorAll('.gs-pane').forEach((p) => {
      p.hidden = p.id !== `gs-pane-${tabName}`;
    });
  }

  dlg.querySelectorAll('[data-gs-tab]').forEach((b) => {
    b.onclick = () => switchTab(b.dataset.gsTab);
  });

  function bindRefControls(prefix, setter) {
    const curBtn = dlg.querySelector(`#gs-${prefix}-use-cur`);
    const fileIn = dlg.querySelector(`#gs-${prefix}-file`);
    const clearBtn = dlg.querySelector(`#gs-${prefix}-clear-ref`);
    const thumb = dlg.querySelector(`#gs-${prefix}-thumb`);

    const applyUrl = (url) => {
      setter(url);
      if (url) {
        thumb.src = url;
        thumb.hidden = false;
        clearBtn.hidden = false;
      } else {
        thumb.removeAttribute('src');
        thumb.hidden = true;
        clearBtn.hidden = true;
      }
    };

    curBtn.onclick = () => {
      const url = captureActiveCanvasDataUrl(1024);
      if (!url) {
        const stEl = dlg.querySelector(`#gs-${prefix}-status`);
        if (stEl) stEl.textContent = 'Open a photo in Develop first to attach it.';
        return;
      }
      applyUrl(url);
    };

    fileIn.onchange = async () => {
      const f = fileIn.files?.[0];
      if (!f) return;
      try {
        const url = await fileToDataUrl(f);
        applyUrl(url);
      } catch (err) {
        const stEl = dlg.querySelector(`#gs-${prefix}-status`);
        if (stEl) stEl.textContent = err.message;
      }
    };

    clearBtn.onclick = () => {
      fileIn.value = '';
      applyUrl('');
    };
  }

  bindRefControls('chat', (v) => { chatRefDataUrl = v; });
  bindRefControls('img', (v) => { imgRefDataUrl = v; });
  bindRefControls('vid', (v) => { vidRefDataUrl = v; });

  // Chat logic
  const chatThread = dlg.querySelector('#gs-chat-thread');
  const chatInput = dlg.querySelector('#gs-chat-input');
  const chatSend = dlg.querySelector('#gs-chat-send');
  const chatStatus = dlg.querySelector('#gs-chat-status');

  function appendChatMsg(role, text, tag = '', onRetry = null) {
    const div = document.createElement('div');
    div.className = `gs-msg ${role === 'user' ? 'user' : 'model'}`;
    div.innerHTML = `
      <div class="gs-msg-meta">
        <span>${role === 'user' ? 'You' : 'Gemini Studio'}</span>
        ${tag ? `<span class="gs-model-tag">${esc(tag)}</span>` : ''}
      </div>
      <div class="gs-msg-body">${esc(text)}</div>
    `;
    if (typeof onRetry === 'function') {
      const act = document.createElement('div');
      act.style.cssText = 'margin-top:6px;display:flex;gap:6px';
      const rb = document.createElement('button');
      rb.type = 'button';
      rb.textContent = 'Retry';
      rb.onclick = () => { div.remove(); onRetry(); };
      act.appendChild(rb);
      div.appendChild(act);
    }
    chatThread.appendChild(div);
    chatThread.scrollTop = chatThread.scrollHeight;
  }

  async function sendChat(overridePayload = null) {
    const message = overridePayload ? overridePayload.message : chatInput.value.trim();
    if (!message) return;
    if (!serverHasEnvKey && !getGeminiKey()) {
      keyBar.hidden = false;
      keyInput.focus();
      chatStatus.className = 'gs-status err';
      chatStatus.textContent = 'Missing Gemini API Key. Paste your Gemini API key above to use Gemini Studio.';
      return;
    }
    const model = overridePayload ? overridePayload.model : (dlg.querySelector('#gs-chat-model').value || 'gemini-2.5-flash');
    const refUrl = overridePayload ? overridePayload.imageDataUrl : chatRefDataUrl;
    if (!overridePayload) {
      appendChatMsg('user', message);
      chatInput.value = '';
    }
    chatSend.disabled = true;
    chatStatus.className = 'gs-status';
    chatStatus.textContent = `Sending to ${model}...`;

    const retryThisChat = () => sendChat({ message, model, imageDataUrl: refUrl });
    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: getGeminiKey() || undefined,
          model,
          message,
          history: chatHistory,
          imageDataUrl: refUrl || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      chatHistory.push({ role: 'user', text: message });
      chatHistory.push({ role: 'model', text: j.reply || '' });
      appendChatMsg('model', j.reply || '(empty response)', j.modelUsed || j.model || model);
      chatStatus.className = 'gs-status ok';
      chatStatus.textContent = `Responded via ${j.modelUsed || j.model || model}`;
    } catch (err) {
      const em = err.message || 'Chat request failed.';
      appendChatMsg('model', em, 'error', retryThisChat);
      chatStatus.className = 'gs-status err';
      chatStatus.textContent = em;
      if (/API key/i.test(String(em))) keyBar.hidden = false;
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Gemini chat failed',
          message: em,
          retryLabel: 'Retry Chat',
          onRetry: retryThisChat,
        });
      }
    } finally {
      chatSend.disabled = false;
    }
  }

  chatSend.onclick = () => sendChat();
  chatInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChat();
    }
  });
  dlg.querySelector('#gs-chat-reset').onclick = () => {
    chatHistory = [];
    chatThread.innerHTML =
      '<div class="gs-msg model"><div class="gs-msg-meta"><span>Gemini Studio</span><span class="gs-model-tag">new session</span></div>Started a fresh conversation.</div>';
    chatStatus.textContent = '';
  };

  // Image generation / edit logic
  const imgGo = dlg.querySelector('#gs-img-go');
  const imgRetry = dlg.querySelector('#gs-img-retry');
  const imgStatus = dlg.querySelector('#gs-img-status');
  const imgStage = dlg.querySelector('#gs-img-stage');
  const imgOut = dlg.querySelector('#gs-img-out');
  const imgSave = dlg.querySelector('#gs-img-save');
  const imgDl = dlg.querySelector('#gs-img-dl');

  const runImgGen = async () => {
    const prompt = dlg.querySelector('#gs-img-prompt').value.trim();
    if (!prompt) {
      imgStatus.className = 'gs-status err';
      imgStatus.textContent = 'Enter a prompt first.';
      return;
    }
    if (!serverHasEnvKey && !getGeminiKey()) {
      keyBar.hidden = false;
      keyInput.focus();
      imgStatus.className = 'gs-status err';
      imgStatus.textContent = 'Missing Gemini API Key. Add your Gemini API key above or in AI Settings.';
      return;
    }
    imgGo.disabled = true;
    if (imgRetry) imgRetry.hidden = true;
    imgStatus.className = 'gs-status';
    imgStatus.textContent = imgRefDataUrl ? 'Editing image with Gemini...' : 'Creating image with Gemini...';
    try {
      const res = await fetch('/api/gemini/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: getGeminiKey() || undefined,
          prompt,
          aspectRatio: dlg.querySelector('#gs-img-ar').value,
          imageSize: dlg.querySelector('#gs-img-size').value,
          imageDataUrl: imgRefDataUrl || undefined,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      lastGeneratedImageUrl = j.imageDataUrl;
      imgOut.src = lastGeneratedImageUrl;
      imgDl.href = lastGeneratedImageUrl;
      imgStage.hidden = false;
      imgStatus.className = 'gs-status ok';
      imgStatus.textContent = `Ready (${j.modelUsed || j.model || 'gemini-nano-banana-2.1'}).`;
    } catch (err) {
      const em = err.message || 'Image generation failed.';
      imgStatus.className = 'gs-status err';
      imgStatus.textContent = em;
      if (imgRetry) imgRetry.hidden = false;
      if (/API key/i.test(String(em))) keyBar.hidden = false;
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Gemini image generation failed',
          message: em,
          retryLabel: 'Retry Image',
          onRetry: runImgGen,
        });
      }
    } finally {
      imgGo.disabled = false;
    }
  };
  imgGo.onclick = runImgGen;
  if (imgRetry) imgRetry.onclick = runImgGen;

  const runImgSave = async () => {
    if (!lastGeneratedImageUrl) return;
    imgSave.disabled = true;
    imgStatus.className = 'gs-status';
    imgStatus.textContent = 'Saving to Photorium Library...';
    try {
      const res = await fetch('/api/compose/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: lastGeneratedImageUrl,
          filename: `Gemini-${Date.now()}.png`,
          keywords: 'gemini-studio, ai',
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Could not save image');
      if (typeof refresh === 'function') await refresh();
      if (j.id && typeof openPhoto === 'function') await openPhoto(j.id);
      imgStatus.className = 'gs-status ok';
      imgStatus.textContent = `Saved "${j.filename}" to Library.`;
    } catch (err) {
      const em = err.message || 'Failed to save image.';
      imgStatus.className = 'gs-status err';
      imgStatus.textContent = em;
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Could not save AI image',
          message: em,
          retryLabel: 'Retry Save',
          onRetry: runImgSave,
        });
      }
    } finally {
      imgSave.disabled = false;
    }
  };
  imgSave.onclick = runImgSave;

  // Video generation logic
  dlg.querySelectorAll('[data-vid-ar]').forEach((b) => {
    b.onclick = () => {
      vidAspectRatio = b.dataset.vidAr;
      dlg.querySelectorAll('[data-vid-ar]').forEach((x) => x.classList.toggle('on', x === b));
    };
  });

  const vidGo = dlg.querySelector('#gs-vid-go');
  const vidRetry = dlg.querySelector('#gs-vid-retry');
  const vidStatus = dlg.querySelector('#gs-vid-status');
  const vidStage = dlg.querySelector('#gs-vid-stage');
  const vidOut = dlg.querySelector('#gs-vid-out');
  const vidDl = dlg.querySelector('#gs-vid-dl');

  const runVidGen = async () => {
    const prompt = dlg.querySelector('#gs-vid-prompt').value.trim();
    if (!prompt && !vidRefDataUrl) {
      vidStatus.className = 'gs-status err';
      vidStatus.textContent = 'Enter a motion prompt or attach a starting frame.';
      return;
    }
    if (!serverHasEnvKey && !getGeminiKey()) {
      keyBar.hidden = false;
      keyInput.focus();
      vidStatus.className = 'gs-status err';
      vidStatus.textContent = 'Missing Gemini API Key. Add your Gemini API key above or in AI Settings.';
      return;
    }
    vidGo.disabled = true;
    if (vidRetry) vidRetry.hidden = true;
    vidStatus.className = 'gs-status';
    vidStatus.textContent = 'Starting Gemini Video render job...';
    try {
      const startRes = await fetch('/api/gemini/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: getGeminiKey() || undefined,
          prompt,
          aspectRatio: vidAspectRatio,
          imageDataUrl: vidRefDataUrl || undefined,
        }),
      });
      const sj = await startRes.json().catch(() => ({}));
      if (!startRes.ok) throw new Error(sj.error || `HTTP ${startRes.status}`);
      const jid = sj.jobId;
      for (;;) {
        await new Promise((r) => setTimeout(r, 2500));
        const jr = await fetch('/api/gemini/video/jobs/' + encodeURIComponent(jid));
        const jq = await jr.json().catch(() => ({}));
        if (jq.message) vidStatus.textContent = jq.message;
        const readyUrl = jq.videoUrl || jq.downloadUrl;
        if ((jq.status === 'completed' || jq.status === 'done') && readyUrl) {
          vidOut.src = readyUrl;
          vidDl.href = readyUrl;
          vidStage.hidden = false;
          vidStatus.className = 'gs-status ok';
          vidStatus.textContent = 'Video ready!';
          break;
        }
        if (jq.status === 'failed') {
          throw new Error(jq.error || 'Video generation failed.');
        }
      }
    } catch (err) {
      const em = err.message || 'Video generation failed.';
      vidStatus.className = 'gs-status err';
      vidStatus.textContent = em;
      if (vidRetry) vidRetry.hidden = false;
      if (/API key/i.test(String(em))) keyBar.hidden = false;
      if (window.sgNotifyError) {
        window.sgNotifyError({
          code: 'ERR_APP_INTERNAL',
          title: 'Gemini video render failed',
          message: em,
          retryLabel: 'Retry Video',
          onRetry: runVidGen,
        });
      }
    } finally {
      vidGo.disabled = false;
    }
  };
  vidGo.onclick = runVidGen;
  if (vidRetry) vidRetry.onclick = runVidGen;

  function openGeminiModal(tab) {
    try { window.__sgPopovers?.closeAll?.(); } catch (_) {}
    try { window.closeActiveStudioModals?.(dlg); } catch (_) {}
    loadGeminiStatus();
    if (tab) switchTab(tab);
    if (!dlg.open) dlg.showModal();
  }

  if (openBtn) openBtn.onclick = () => openGeminiModal();
  window.sgOpenGeminiStudio = openGeminiModal;
})();
