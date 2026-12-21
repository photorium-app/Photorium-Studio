/* ===== Photorium: Smart Device & Hardware Detection & Capability Tiering ===== */

(function () {
  'use strict';

  function detectCapabilities() {
    const ua = navigator.userAgent || '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || window.innerWidth < 800;
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isCapacitor = Boolean(window.Capacitor || window.Capacitor?.isNativePlatform?.());

    let platform = 'Web Desktop';
    if (isCapacitor) {
      platform = isAndroid ? 'Capacitor Android Native' : isIOS ? 'Capacitor iOS Native' : 'Capacitor Native';
    } else if (isMobile) {
      platform = isAndroid ? 'Mobile Web Android' : isIOS ? 'Mobile Web iOS' : 'Mobile Web';
    } else {
      platform = 'Desktop Web / App';
    }

    const cpuCores = navigator.hardwareConcurrency || 4;
    const deviceMemoryGB = navigator.deviceMemory || (isMobile ? 4 : 8);

    let webgl2 = false;
    let webgpu = Boolean(navigator.gpu);
    try {
      const canvas = document.createElement('canvas');
      webgl2 = Boolean(canvas.getContext('webgl2'));
    } catch {}

    let tier = 'High-End / Flagship';
    if (cpuCores <= 4 || deviceMemoryGB < 4 || (isMobile && cpuCores <= 6)) {
      tier = 'Mid-Range / Balanced';
    }
    if (isMobile && (cpuCores <= 3 || deviceMemoryGB <= 3)) {
      tier = 'Low-End / Lightweight';
    }
    if (!isMobile && cpuCores >= 8 && deviceMemoryGB >= 8) {
      tier = 'Desktop Pro Workstation';
    }

    return {
      isMobile,
      isIOS,
      isAndroid,
      isCapacitor,
      platform,
      cpuCores,
      deviceMemoryGB,
      webgl2,
      webgpu,
      tier
    };
  }

  const caps = detectCapabilities();
  window.__PHOTORIUM_CAPS__ = caps;

  function initHardwareCompatibilityGuards() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('#upb, #rzb, #rzcb, #baigo, [data-requires-desktop]');
      if (!btn) return;

      const toolName = btn.textContent || 'Heavy AI Tool';
      if (caps.isMobile || caps.tier === 'Low-End / Lightweight') {
        if (!window.__SG_BYPASS_HW_WARNING__) {
          e.preventDefault();
          e.stopPropagation();
          showHardwareAdvisoryModal(toolName, caps);
        }
      }
    }, true);
  }

  function showHardwareAdvisoryModal(toolName, c) {
    let dlg = document.getElementById('sg-hw-advisory-modal');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'sg-hw-advisory-modal';
      dlg.style.cssText = 'width:460px;max-width:92vw;border-radius:14px;background:rgba(7,15,36,0.98);border:1px solid rgba(103,199,255,0.4);color:#f8fafc;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.85);z-index:2147483647;';
      document.body.appendChild(dlg);
    }

    dlg.innerHTML = 
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">' +
        '<h3 style="margin:0;font-size:16px;font-weight:700;color:#67c7ff">Device Capability &amp; Hardware Notice</h3>' +
        '<span style="flex:1"></span>' +
        '<button type="button" id="sg-hw-close" style="background:transparent;border:none;color:#94a3b8;font-size:18px;cursor:pointer">&times;</button>' +
      '</div>' +
      '<p class="muted" style="font-size:12px;margin:0 0 12px;line-height:1.4">' +
        'You are running on a <b>' + c.platform + '</b> (' + c.tier + ', ~' + c.deviceMemoryGB + 'GB RAM, ' + c.cpuCores + ' CPU cores). ' +
        '<b>' + toolName + '</b> is a heavy desktop-grade neural model that requires high GPU memory and compute power. On mobile devices, running local heavy weights may cause memory exhaustion.' +
      '</p>' +
      '<div style="background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.25);border-radius:8px;padding:10px;font-size:11.5px;color:#e2e8f0;margin-bottom:14px">' +
        '<b>Recommended Options:</b><br>' +
        '• <b>Cloud AI (Gemini / ChatGPT):</b> Zero device thermal load, instant high-precision 4K results.<br>' +
        '• <b>Mobile Local AI:</b> Lightweight quantized model (e.g., MobileNet/WASM or local micro LLM) optimized for your ' + c.tier + ' tier.<br>' +
        '• <b>Built-in Offline Engine:</b> Fast WebGL2 GPU shader processing with 0 MB model download.' +
      '</div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">' +
        '<button type="button" id="sg-hw-cloud" style="padding:8px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">Use Cloud AI</button>' +
        '<button type="button" id="sg-hw-offline" style="padding:8px 14px;background:rgba(14,165,233,0.2);color:#38bdf8;border:1px solid rgba(56,189,248,0.4);border-radius:8px;font-weight:600;cursor:pointer">Built-in (Offline)</button>' +
        '<button type="button" id="sg-hw-proceed" style="padding:8px 14px;background:rgba(255,255,255,0.1);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;font-weight:600;cursor:pointer">Proceed Anyway</button>' +
      '</div>';

    dlg.querySelector('#sg-hw-close').onclick = () => dlg.close();
    dlg.querySelector('#sg-hw-cloud').onclick = () => {
      dlg.close();
      const aiBtn = document.getElementById('cmcfg');
      if (aiBtn) aiBtn.click();
      else if (typeof window.openAiSettings === 'function') window.openAiSettings();
      else alert('Please open App Settings to configure your Gemini or OpenAI API key.');
    };
    dlg.querySelector('#sg-hw-offline').onclick = () => {
      dlg.close();
      const cfgBe = document.getElementById('cfgBe');
      if (cfgBe) { cfgBe.value = 'keyword'; cfgBe.dispatchEvent(new Event('change')); }
      if (typeof st !== 'undefined') st.textContent = 'Switched to lightweight Built-in (Offline) processing.';
    };
    dlg.querySelector('#sg-hw-proceed').onclick = () => {
      window.__SG_BYPASS_HW_WARNING__ = true;
      dlg.close();
    };

    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.style.display = 'block';
  }

  window.addEventListener('DOMContentLoaded', () => {
    initHardwareCompatibilityGuards();
  });

})();
