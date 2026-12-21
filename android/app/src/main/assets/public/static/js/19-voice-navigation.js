/* ShutterGlass client part 19: Voice-Controlled Navigation & Voice Chat via Web Speech API with Expanded Offline Synonym & Noise-Resilient Dictionary */
(() => {
  if (window.__SG_VOICE_INIT__) return;
  window.__SG_VOICE_INIT__ = true;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let isListening = false;

  // Create Voice HUD / Status element
  const hud = document.createElement('div');
  hud.id = 'sg-voice-hud';
  hud.setAttribute('role', 'status');
  hud.setAttribute('aria-live', 'polite');
  hud.hidden = true;
  hud.innerHTML = '<span class="sg-voice-mic">🎙️</span><span id="sg-voice-txt">Listening (Noise-Resilient Synonym Matcher Active)...</span>';
  document.body.appendChild(hud);

  // Create Voice Toggle Button in Header (#top)
  const topEl = document.getElementById('top');
  const voiceBtn = document.createElement('button');
  voiceBtn.id = 'sg-voice-btn';
  voiceBtn.type = 'button';
  voiceBtn.className = 'devonly';
  voiceBtn.title = 'Voice Control & Expanded Synonym Dictionary';
  voiceBtn.innerHTML = '🎙️ Voice: Off';
  if (topEl) {
    const hb = document.getElementById('hb');
    if (hb) topEl.insertBefore(voiceBtn, hb);
    else topEl.appendChild(voiceBtn);
  }

  const style = document.createElement('style');
  style.textContent = `
    #sg-voice-hud {
      position: fixed;
      top: 60px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 100003;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      border-radius: 999px;
      background: rgba(8, 14, 28, 0.92);
      border: 1px solid rgba(61, 214, 255, 0.5);
      color: #3dd6ff;
      font: 600 12.5px system-ui, sans-serif;
      box-shadow: 0 10px 30px rgba(0,0,0,0.6);
      backdrop-filter: blur(14px);
      pointer-events: none;
      animation: sgvoicepulse 1.2s infinite ease-in-out;
    }
    #sg-voice-hud[hidden] { display: none !important; }
    .sg-voice-mic { animation: sgmictilt 0.8s infinite alternate ease-in-out; }
    @keyframes sgvoicepulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(61,214,255,0.4); } 50% { box-shadow: 0 0 0 10px rgba(61,214,255,0); } }
    @keyframes sgmictilt { from { transform: rotate(-8deg); } to { transform: rotate(8deg); } }
    #sg-voice-btn.listening {
      background: rgba(61, 214, 255, 0.2);
      border-color: #3dd6ff;
      color: #3dd6ff;
    }
  `;
  document.head.appendChild(style);

  if (!SpeechRecognition) {
    voiceBtn.title = 'Web Speech API not supported in this browser';
    voiceBtn.disabled = true;
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onstart = () => {
    isListening = true;
    voiceBtn.textContent = '🎙️ Voice: On';
    voiceBtn.classList.add('listening');
    hud.hidden = false;
    document.getElementById('sg-voice-txt').textContent = 'Listening (synonym dictionary ready)...';
  };

  recognition.onend = () => {
    isListening = false;
    voiceBtn.textContent = '🎙️ Voice: Off';
    voiceBtn.classList.remove('listening');
    hud.hidden = true;
    if (window.__SG_VOICE_WANTED__) {
      try { recognition.start(); } catch (_) {}
    }
  };

  recognition.onresult = (event) => {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        final += event.results[i][0].transcript;
      } else {
        interim += event.results[i][0].transcript;
      }
    }
    const txt = (final || interim).trim().toLowerCase();
    if (txt) {
      document.getElementById('sg-voice-txt').textContent = `Heard: "${txt}"`;
      if (final) {
        processVoiceCommandWithSynonyms(final.trim());
      }
    }
  };

  // Expanded Noise-Resilient Synonym Dictionary
  const OFFLINE_SYNONYM_DICTIONARY = [
    { keys: ['undo', 'un do', 'on do', 'under', 'go back', 'revert', 'step back', 'cancel last', 'take back', 'oops'], act: () => { const un = document.getElementById('un'); if (un) un.click(); return 'Voice: Undo'; } },
    { keys: ['redo', 're do', 'do again', 'repeat', 'forward', 'step forward', 'do it again'], act: () => { const re = document.getElementById('re'); if (re) re.click(); return 'Voice: Redo'; } },
    { keys: ['next photo', 'next image', 'next picture', 'go next', 'forward photo', 'swipe right', 'next one', 'right arrow', 'next'], act: () => { if (typeof window.nav === 'function') { window.nav(1); return 'Voice: Next photo'; } } },
    { keys: ['previous photo', 'prev photo', 'previous image', 'last photo', 'go back photo', 'swipe left', 'previous one', 'left arrow', 'previous'], act: () => { if (typeof window.nav === 'function') { window.nav(-1); return 'Voice: Previous photo'; } } },
    { keys: ['library', 'grid', 'home', 'thumbnails', 'photos view', 'all photos', 'catalog'], act: () => { const tL = document.getElementById('tL'); if (tL) { tL.click(); return 'Voice: Library mode'; } } },
    { keys: ['develop', 'edit', 'darkroom', 'adjust', 'studio', 'editor'], act: () => { const tD = document.getElementById('tD'); if (tD) { tD.click(); return 'Voice: Develop mode'; } } },
    { keys: ['auto edit', 'auto', 'automatic edit', 'fix automatically', 'auto adjust'], act: () => { const aa = document.getElementById('aa'); if (aa) { aa.click(); return 'Voice: Auto edit applied'; } } },
    { keys: ['ai enhance', 'enhance', 'enhance ai', 'make it better', 'magic enhance'], act: () => { const aen = document.getElementById('aen'); if (aen) { aen.click(); return 'Voice: AI Enhance applied'; } } },
    { keys: ['split', 'before after', 'compare', 'split view', 'show before'], act: () => { const sv = document.getElementById('sv'); if (sv) { sv.click(); return 'Voice: Toggled Before/After split'; } } },
    { keys: ['clipping', 'highlight clipping', 'show clipping', 'clipping warning', 'shadow clipping'], act: () => { const clb = document.getElementById('clb'); if (clb) { clb.click(); return 'Voice: Toggled clipping overlay'; } } },
    { keys: ['fit', 'fit window', 'fit photo', 'zoom fit', 'scale to fit'], act: () => { const zf = document.getElementById('zf'); if (zf) { zf.click(); return 'Voice: Fit to window'; } } },
    { keys: ['zoom 100', 'one to one', 'actual size', 'real pixels', 'full resolution', 'zoom one'], act: () => { const zbt = document.getElementById('zbt'); if (zbt) { zbt.click(); return 'Voice: Zoom 100%'; } } },
    { keys: ['export', 'export jpeg', 'save photo', 'download jpeg', 'save image'], act: () => { const e = document.getElementById('e'); if (e) { e.click(); return 'Voice: Export JPEG'; } } },
    { keys: ['reset', 'reset edits', 'clear edits', 'start over', 'clear adjustments'], act: () => { const r = document.getElementById('r'); if (r) { r.click(); return 'Voice: Reset edits'; } } },
  ];

  function processVoiceCommandWithSynonyms(phrase) {
    const p = phrase.toLowerCase();
    const stEl = document.getElementById('st');
    const updateSt = (msg) => { if (stEl) stEl.textContent = msg; };

    // 1. Check AI Chat / Gemini chat inputs
    const aiInput = document.getElementById('cmi');
    const geminiInput = document.getElementById('gs-prompt') || document.querySelector('.gemini-chat-input');
    
    if (aiInput && document.activeElement === aiInput) {
      aiInput.value = phrase;
      if (p.includes('apply') || p.includes('send') || p.includes('enter')) {
        const mg = document.getElementById('cmg');
        if (mg) mg.click();
      }
      return;
    }

    if (geminiInput && document.activeElement === geminiInput) {
      geminiInput.value = phrase;
      return;
    }

    // 2. Match against expanded noise-resilient synonym dictionary
    for (const item of OFFLINE_SYNONYM_DICTIONARY) {
      if (item.keys.some(k => p.includes(k))) {
        const msg = item.act();
        if (msg) updateSt(msg);
        return;
      }
    }

    // 3. Slider adjustments with synonyms
    if (p.includes('exposure') || p.includes('brightness') || p.includes('light')) {
      const slider = document.getElementById('iex');
      if (slider) {
        let val = parseFloat(slider.value) || 0;
        if (p.includes('up') || p.includes('increase') || p.includes('more') || p.includes('brighter')) val += 25;
        else if (p.includes('down') || p.includes('decrease') || p.includes('less') || p.includes('darker')) val -= 25;
        slider.value = Math.max(-500, Math.min(500, val));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
        updateSt(`Voice: Exposure set to ${(slider.value/100).toFixed(2)}`);
      }
      return;
    }

    if (p.includes('contrast') || p.includes('punch')) {
      const slider = document.getElementById('ico');
      if (slider) {
        let val = parseFloat(slider.value) || 0;
        if (p.includes('up') || p.includes('increase') || p.includes('more')) val += 20;
        else if (p.includes('down') || p.includes('decrease') || p.includes('less')) val -= 20;
        slider.value = Math.max(-100, Math.min(100, val));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
        updateSt(`Voice: Contrast set to ${slider.value}`);
      }
      return;
    }

    // Default chat fallback if AI chat is open
    if (aiInput) {
      const cmtog = document.getElementById('cmtog');
      if (cmtog && !document.body.classList.contains('hp') && aiInput.offsetParent === null) cmtog.click();
      aiInput.value = phrase;
      const mg = document.getElementById('cmg');
      if (mg) mg.click();
      updateSt(`Voice (Chat): "${phrase}"`);
    }
  }

  voiceBtn.onclick = () => {
    if (isListening) {
      window.__SG_VOICE_WANTED__ = false;
      recognition.stop();
    } else {
      window.__SG_VOICE_WANTED__ = true;
      try {
        recognition.start();
      } catch (err) {
        console.warn('Speech recognition start error:', err);
      }
    }
  };
})();
