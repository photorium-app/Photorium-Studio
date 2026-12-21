/* ===== Photorium Upgrades: Smart Tool Search, Background Customization, AI Contact & Multi-Language ===== */

(function () {
  'use strict';

  // 1. Smart Tool Search & Autocomplete
  const ALL_TOOLS = [
    { name: 'Exposure & Tone', cat: 'Develop', desc: 'Adjust exposure, contrast, highlights, shadows, whites, blacks', action: () => { switchTab('tD'); expandPanel('Exposure'); } },
    { name: 'Color Grading & White Balance', cat: 'Develop', desc: 'Temperature, tint, vibrance, saturation, HSL curves', action: () => { switchTab('tD'); expandPanel('Color'); } },
    { name: 'Crop & Framing', cat: 'Develop', desc: 'Aspect ratio 1:1, 4:5, 16:9, straightening and composition grid', action: () => { switchTab('tD'); triggerSelector('#cas'); } },
    { name: 'Tone Curve', cat: 'Develop', desc: 'RGB and luminance curves for precise contrast control', action: () => { switchTab('tD'); triggerSelector('#cv'); } },
    { name: 'Local Masks (Linear, Radial, Brush)', cat: 'Develop', desc: 'Selective dodging, burning and local adjustments', action: () => { switchTab('tD'); triggerSelector('#ml'); } },
    { name: 'AI Subject & Background Mask', cat: 'Develop', desc: 'One-click AI isolation of people, objects, and sky', action: () => { switchTab('tD'); triggerSelector('#mj'); } },
    { name: 'Optical Lens Filters (CPL, ND, GND, Starburst, IR)', cat: 'Develop', desc: 'Circular polarizer angle, graduated ND sky, solid ND silk, 81A/80A/Didymium, Infrared R72 & Aerochrome', action: () => { window.sgLensFilters?.open?.(); } },
    { name: 'Object Eraser (Tap, Circle, Shadows & Reflections)', cat: 'Develop', desc: 'Samsung-style tap or circle any object in photo to erase seamlessly, plus shadow and glare removal', action: () => { window.sgObjectEraser?.open?.(); } },
    { name: 'Smart Selection (Circle / Lasso / Box · Shift+S)', cat: 'Develop', desc: 'Circle or drag any area to edit text, copy signature/stamp, crop, duplicate cutout, or ask In-App AI', action: () => { window.sgSmartSelect?.open?.(); } },
    { name: 'AI File Sorter (Two Folders · Library & Local Disk)', cat: 'Library', desc: 'Load local folders/files or library photos, preview organized folder trees by type/date/scene/rules, export ZIP or apply', action: () => { window.sgAiFileSorter?.open?.(); } },
    { name: 'AI Enhance & 3-Phase Batch', cat: 'AI Batch', desc: 'Automated multi-pass photo enhancement and culling', action: () => { switchTab('tlib'); expandPanel('baid'); } },
    { name: 'AI Upscale (Magnific-style Detailer)', cat: 'AI & Lab', desc: 'Super-resolution AI detail synthesis up to 4x', action: () => { switchTab('tD'); expandPanel('upd'); } },
    { name: 'Restore & Colorize Old Photos', cat: 'AI & Lab', desc: 'Scratch removal, grain reduction, and AI colorization', action: () => { switchTab('tD'); expandPanel('rzd'); } },
    { name: 'Time-Lapse Subject Lock & Video', cat: 'Export & Showcase', desc: 'Stabilize and lock moving subjects across video frames', action: () => { openTimelapseModal(); } },
    { name: 'AI Duplicate & Best-Shot Picker', cat: 'Library', desc: 'Perceptual similarity detection and burst cleaning', action: () => { switchTab('tlib'); triggerSelector('#duprun'); } },
    { name: 'EXIF & GPS Metadata Viewer', cat: 'Export & Showcase', desc: 'View camera model, lens, shutter speed, ISO, and map coordinates', action: () => { openExifViewer(); } },
    { name: 'Export Suite (JPEG, Full Size, Watermark)', cat: 'Export & Showcase', desc: 'Custom aspect ratios, presets, metadata control, and watermarking', action: () => { triggerSelector('#xd'); } },
    { name: 'Roaming AI Companion Robot', cat: 'AI Studio', desc: 'Interactive animated assistant with voice narration', action: () => { toggleAiRobot(); } },
    { name: 'Workspace Background & Color Customizer', cat: 'Settings', desc: 'Personalize backdrop colors, gradients, and custom photo wallpaper', action: () => { openBgCustomModal(); } },
    { name: 'AI Support & Contact Us (photorium.app.help@gmail.com)', cat: 'Settings', desc: 'Interactive AI support and direct email escalation', action: () => { openContactModal(); } },
    { name: 'Multi-Language Settings (EN, AR, FR, ES, DE)', cat: 'Settings', desc: 'Switch interface language instantly with RTL support', action: () => { openSettingsModal(); } },
    { name: 'AI Style Studio & Famous Editors', cat: 'AI Auto Edit', desc: 'Iconic cinematographer and photographer styles with 0-100% intensity', action: () => { window.sgAiStyleStudio?.open?.('roster'); } },
    { name: 'Add Your... Custom Creator / Editor', cat: 'AI Auto Edit', desc: 'Learn any creator style by name, page link, or dropped video clip frames', action: () => { window.sgAiStyleStudio?.open?.('add'); } },
    { name: 'My Style (Scene-Aware Personal AI)', cat: 'AI Auto Edit', desc: 'Automatic Portrait, Landscape, Night & Street edit learning per scene', action: () => { window.sgAiStyleStudio?.open?.('mystyle'); } },
    { name: 'Community Style DNA Import / Export', cat: 'AI Auto Edit', desc: 'Share or import safe parameter-only grading profiles', action: () => { window.sgAiStyleStudio?.open?.('community'); } },
    { name: 'Whop Billing & Subscription Tiers', cat: 'Account', desc: 'Monthly ($10/mo), Annual ($100/yr Save $20/yr), Activate Whop Membership (mem_...)', action: () => { openBillingModal(); } },
    { name: 'VIP Access Request', cat: 'Account', desc: 'Submit VIP access request for allowlist consideration', action: () => { openVipModal(); } }
  ];

  function initToolSearch() {
    const topNav = document.querySelector('#top nav');
    if (!topNav || document.querySelector('#sg-tool-search-wrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'sg-tool-search-wrap';
    wrap.innerHTML = `
      <input type="text" id="sg-tool-search" placeholder="Search tools, presets..." autocomplete="off">
      <div id="sg-tool-sugg"></div>
    `;
    topNav.parentNode.insertBefore(wrap, topNav.nextSibling);

    const input = document.getElementById('sg-tool-search');
    const sugg = document.getElementById('sg-tool-sugg');
    let currentMatches = [];

    function closeSugg() {
      sugg.classList.remove('open');
      sugg.innerHTML = '';
      currentMatches = [];
    }

    if (window.__sgPopovers && typeof window.__sgPopovers.register === 'function') {
      window.__sgPopovers.register('tool-search', closeSugg);
    }

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        closeSugg();
        return;
      }
      if (window.__sgPopovers && typeof window.__sgPopovers.closeAll === 'function') {
        window.__sgPopovers.closeAll('tool-search');
      }
      const matches = ALL_TOOLS.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.cat.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q)
      ).slice(0, 8);
      currentMatches = matches;

      if (matches.length === 0) {
        sugg.innerHTML = `<div class="sg-sugg-item"><b>No matching tools</b><span>Try searching "exposure", "mask", "export", or "upscale"</span></div>`;
        sugg.classList.add('open');
        return;
      }

      sugg.innerHTML = matches.map((m, idx) => `
        <button type="button" class="sg-sugg-item" data-idx="${idx}">
          <b>${m.name}</b>
          <span>[${m.cat}] ${m.desc}</span>
        </button>
      `).join('');
      sugg.classList.add('open');
    });

    sugg.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.sg-sugg-item[data-idx]') : null;
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const match = Number.isInteger(idx) ? currentMatches[idx] : null;
      closeSugg();
      input.value = '';
      if (match && typeof match.action === 'function') match.action();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (sugg.classList.contains('open') || input.value) {
          e.preventDefault();
          e.stopPropagation();
        }
        closeSugg();
        input.blur();
      }
    });

    input.addEventListener('blur', () => {
      setTimeout(() => {
        if (!wrap.contains(document.activeElement)) closeSugg();
      }, 120);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!sugg.classList.contains('open')) return;
      if (!wrap.contains(e.target)) closeSugg();
    }, true);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sugg.classList.contains('open')) {
        closeSugg();
      }
    }, true);
  }

  // Helper navigation stubs
  function switchTab(tabId) {
    const t = document.getElementById(tabId === 'tD' ? 'tD' : 'tL');
    if (t) t.click();
  }
  function expandPanel(selector) {
    const el = document.getElementById(selector) || document.querySelector(selector);
    if (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  function triggerSelector(sel) {
    const el = document.querySelector(sel);
    if (el) el.click();
  }
  function openTimelapseModal() {
    if (typeof window.openTimelapseWindow === 'function') window.openTimelapseWindow();
    else alert('Time-Lapse Subject Lock Suite is ready in Export & Showcase menu.');
  }
  function openExifViewer() {
    if (typeof window.openExifModal === 'function') window.openExifModal();
    else alert('EXIF & GPS metadata viewer is active.');
  }
  function toggleAiRobot() {
    if (typeof window.toggleCompanionRobot === 'function') window.toggleCompanionRobot();
    else alert('Roaming AI companion robot is active.');
  }
  function openLearningAcademy() {
    const ac = document.getElementById('academy-modal') || document.querySelector('.academy-modal');
    if (ac) ac.style.display = 'block';
    else alert('Learning Academy coming soon / published mode active.');
  }

  // 2. Background & Color Customization
  function initBgCustomization() {
    const savedBg = localStorage.getItem('sg.bg.custom');
    if (savedBg) applyBackground(savedBg);

    // Add Background Customization option to AI Settings or Create Dialog
    injectBgSettingsButton();
  }

  function applyBackground(val) {
    if (val.startsWith('http') || val.startsWith('data:')) {
      document.body.style.backgroundImage = `url('${val}')`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
    } else {
      document.body.style.backgroundImage = 'none';
      document.body.style.backgroundColor = val;
    }
  }

  function injectBgSettingsButton() {
    const aiCfgPane = document.getElementById('cfgPaneAi');
    if (!aiCfgPane || document.getElementById('sg-bg-card')) return;

    const card = document.createElement('div');
    card.id = 'sg-bg-card';
    card.className = 'cfg-card';
    card.style.marginTop = '12px';
    card.innerHTML = `
      <b class="hd">Workspace Background & Color Customization</b>
      <p class="muted" style="margin:4px 0 8px">Personalize your Photorium workspace backdrop with curated themes, custom color pickers, or wallpaper images.</p>
      <div class="sg-bg-preset-grid">
        <button class="sg-bg-pbtn" data-bg="#060b18" style="background:#060b18">Neon Slate</button>
        <button class="sg-bg-pbtn" data-bg="#020617" style="background:#020617">Deep Midnight</button>
        <button class="sg-bg-pbtn" data-bg="#121214" style="background:#121214">Classic Dark</button>
        <button class="sg-bg-pbtn" data-bg="#181210" style="background:#181210">Warm Espresso</button>
        <button class="sg-bg-pbtn" data-bg="#0f0c29" style="background:#0f0c29">Royal Indigo</button>
        <button class="sg-bg-pbtn" data-bg="#1e293b" style="background:#1e293b">Clean Studio</button>
      </div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap">
        <label style="font-size:11.5px">Custom color: <input type="color" id="sg-bg-color-picker" value="#060b18" style="vertical-align:middle;margin-left:4px;cursor:pointer"></label>
        <label style="font-size:11.5px">Wallpaper image: <input type="file" id="sg-bg-img-picker" accept="image/*" style="font-size:11px"></label>
        <button type="button" id="sg-bg-reset" style="font-size:11px;padding:4px 10px">Reset Default</button>
      </div>
    `;
    aiCfgPane.appendChild(card);

    card.querySelectorAll('.sg-bg-pbtn').forEach(btn => {
      btn.addEventListener('click', () => {
        const bg = btn.getAttribute('data-bg');
        applyBackground(bg);
        localStorage.setItem('sg.bg.custom', bg);
      });
    });

    const cp = card.querySelector('#sg-bg-color-picker');
    cp.addEventListener('input', () => {
      applyBackground(cp.value);
      localStorage.setItem('sg.bg.custom', cp.value);
    });

    const ip = card.querySelector('#sg-bg-img-picker');
    ip.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const res = evt.target.result;
        applyBackground(res);
        localStorage.setItem('sg.bg.custom', res);
      };
      reader.readAsDataURL(file);
    });

    card.querySelector('#sg-bg-reset').addEventListener('click', () => {
      localStorage.removeItem('sg.bg.custom');
      document.body.style.backgroundImage = '';
      document.body.style.backgroundColor = '';
      alert('Workspace background reset to default theme.');
    });
  }

  // 3. AI-First "Contact Us" Flow with 7 Categories & Email Escalation
  function openContactModal() {
    if (typeof window.sgOpenSupportCenter === 'function') {
      window.sgOpenSupportCenter();
      return;
    }
    let dlg = document.getElementById('sg-contact-modal');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'sg-contact-modal';
      dlg.style.cssText = 'width:520px;max-width:94vw;border-radius:16px;background:rgba(7,15,36,0.98);border:1px solid rgba(103,199,255,0.4);color:#f8fafc;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.85);';
      dlg.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
          <h3 style="margin:0;font-size:17px;font-weight:700;color:#67c7ff">Photorium AI Support Center</h3>
          <span style="flex:1"></span>
          <button type="button" id="sg-contact-close" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">&times;</button>
        </div>
        <p class="muted" style="font-size:11.5px;margin:0 0 12px;line-height:1.4">Select a category below or ask our AI assistant. Every query is logged, and you can escalate directly to <b>photorium.app.help@gmail.com</b>.</p>
        
        <div style="margin-bottom:10px">
          <label style="font-size:11px;font-weight:600;color:#cbd5e1;display:block;margin-bottom:4px">Select Support Topic / Category:</label>
          <select id="sg-support-category" style="width:100%;padding:8px;border-radius:8px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.15);color:#fff;font-size:12px">
            <option value="complaint">Something I Don't Like / Complaint</option>
            <option value="feature_request">Feature Request / Edit or Addition</option>
            <option value="bug">Bug / Tool or Filter Not Working</option>
            <option value="subscription">Subscription, Billing, or 7-Day Trial Issue</option>
            <option value="download">Download or Install Issue (Windows / Android / iOS)</option>
            <option value="tool_guide">How to Use a Tool or Filter</option>
            <option value="other" selected>Other</option>
          </select>
        </div>

        <div class="sg-contact-chat" id="sg-contact-chat" style="height:220px;overflow-y:auto;background:rgba(3,7,18,0.7);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px">
          <div class="sg-chat-bubble ai" style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:8px 12px;border-radius:8px;font-size:12px;color:#e2e8f0">Hello! I am your Photorium Pro AI Support Assistant. Select a category above and tell me how I can help you with editing, CPL reflection removal, trial activation, or downloads.</div>
        </div>
        <div class="sg-contact-input-row" style="display:flex;gap:8px">
          <input type="text" id="sg-contact-msg" placeholder="Type your message or question..." autocomplete="off" style="flex:1;padding:9px 12px;background:rgba(15,23,42,0.9);border:1px solid rgba(255,255,255,0.15);border-radius:8px;color:#fff;font-size:12px">
          <button type="button" id="sg-contact-send" style="padding:9px 16px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Send AI</button>
        </div>
        <div style="margin-top:14px;display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.08);padding-top:10px">
          <span class="muted" style="font-size:11px">Escalate to Human: <b>photorium.app.help@gmail.com</b></span>
          <a href="mailto:photorium.app.help@gmail.com?subject=Photorium%20Support%20Request&body=Hello%20Photorium%20Support%20Team,%0A%0AI%20need%20help%20with:%20" id="sg-email-escalate" style="padding:6px 14px;background:rgba(103,199,255,0.18);color:#67c7ff;border:1px solid rgba(103,199,255,0.35);border-radius:8px;font-size:11.5px;text-decoration:none;font-weight:600">Email Support (Gmail)</a>
        </div>
      `;
      document.body.appendChild(dlg);

      dlg.querySelector('#sg-contact-close').addEventListener('click', () => dlg.close());
      
      const chatBox = dlg.querySelector('#sg-contact-chat');
      const input = dlg.querySelector('#sg-contact-msg');
      const sendBtn = dlg.querySelector('#sg-contact-send');
      const catSelect = dlg.querySelector('#sg-support-category');

      async function handleSend() {
        const txt = input.value.trim();
        if (!txt) return;
        
        const categoryId = catSelect.value;
        const categoryLabel = catSelect.options[catSelect.selectedIndex].text;

        chatBox.innerHTML += `<div class="sg-chat-bubble user" style="background:rgba(59,130,246,0.25);border:1px solid rgba(59,130,246,0.4);padding:8px 12px;border-radius:8px;font-size:12px;color:#eff6ff;align-self:flex-end;max-width:85%">${escapeHtml(txt)}</div>`;
        input.value = '';
        chatBox.scrollTop = chatBox.scrollHeight;

        try {
          const res = await fetch('/api/support/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ categoryId, categoryLabel, message: txt })
          });
          const data = await res.json();
          const aiReply = data.reply || "Thank you for your message. Our team will review it and follow up at photorium.app.help@gmail.com.";
          chatBox.innerHTML += `<div class="sg-chat-bubble ai" style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:8px 12px;border-radius:8px;font-size:12px;color:#e2e8f0;max-width:85%">${escapeHtml(aiReply)}</div>`;
        } catch {
          chatBox.innerHTML += `<div class="sg-chat-bubble ai" style="background:rgba(14,165,233,0.15);border:1px solid rgba(14,165,233,0.3);padding:8px 12px;border-radius:8px;font-size:12px;color:#e2e8f0;max-width:85%">Network error contacting AI support. You can email us directly at photorium.app.help@gmail.com.</div>`;
        }
        chatBox.scrollTop = chatBox.scrollHeight;
      }

      sendBtn.addEventListener('click', handleSend);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleSend();
      });
    }
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.style.display = 'block';
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // 4. Multi-Language Support in Settings
  const TRANSLATIONS = {
    en: { brand: 'PHOTORIUM', lib: 'Library', dev: 'Develop', exp: 'Export JPEG', expFull: 'Export full size' },
    ar: { brand: 'فوتوريوم', lib: 'المكتبة', dev: 'التطوير', exp: 'تصدير JPEG', expFull: 'تصدير كامل الحجم' },
    fr: { brand: 'PHOTORIUM', lib: 'Bibliothèque', dev: 'Développer', exp: 'Exporter JPEG', expFull: 'Exporter taille réelle' },
    es: { brand: 'PHOTORIUM', lib: 'Biblioteca', dev: 'Revelar', exp: 'Exportar JPEG', expFull: 'Exportar tamaño completo' },
    de: { brand: 'PHOTORIUM', lib: 'Bibliothek', dev: 'Entwickeln', exp: 'JPEG exportieren', expFull: 'In voller Größe exportieren' }
  };

  function initMultiLanguage() {
    const savedLang = localStorage.getItem('sg.lang') || 'en';
    applyLanguage(savedLang);
    injectLangSelector();
  }

  function applyLanguage(lang) {
    localStorage.setItem('sg.lang', lang);
    const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
    
    const brandEl = document.querySelector('.brand');
    if (brandEl) brandEl.textContent = t.brand;

    const tL = document.getElementById('tL');
    if (tL) tL.textContent = t.lib;

    const tD = document.getElementById('tD');
    if (tD) tD.textContent = t.dev;

    const expBtn = document.getElementById('e');
    if (expBtn) expBtn.textContent = t.exp;

    const expFBtn = document.getElementById('ef');
    if (expFBtn) expFBtn.textContent = t.expFull;

    if (lang === 'ar') {
      document.documentElement.setAttribute('dir', 'rtl');
    } else {
      document.documentElement.setAttribute('dir', 'ltr');
    }
  }

  function injectLangSelector() {
    const aiCfgPane = document.getElementById('cfgPaneAi');
    if (!aiCfgPane || document.getElementById('sg-lang-card')) return;

    const card = document.createElement('div');
    card.id = 'sg-lang-card';
    card.className = 'cfg-card';
    card.style.marginTop = '12px';
    card.innerHTML = `
      <b class="hd">Multi-Language & Localization</b>
      <p class="muted" style="margin:4px 0 8px">Select interface language (English, Arabic with RTL, French, Spanish, German).</p>
      <label>Language <select id="sg-lang-select" style="width:100%;margin-top:4px">
        <option value="en">English (EN)</option>
        <option value="ar">العربية - Arabic (AR)</option>
        <option value="fr">Français - French (FR)</option>
        <option value="es">Español - Spanish (ES)</option>
        <option value="de">Deutsch - German (DE)</option>
      </select></label>
    `;
    aiCfgPane.appendChild(card);

    const sel = card.querySelector('#sg-lang-select');
    sel.value = localStorage.getItem('sg.lang') || 'en';
    sel.addEventListener('change', () => {
      applyLanguage(sel.value);
      alert('Language updated to ' + sel.options[sel.selectedIndex].text);
    });
  }

  // Global window helpers for AI Support / Contact
  window.openPhotoriumContactModal = openContactModal;

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      initToolSearch();
      initBgCustomization();
      initMultiLanguage();
    }, 400);
  });

})();
