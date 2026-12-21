/* ===== Photorium Full GPU-Accelerated Rendering Pipeline, GPU Mode & Compute Engine Selector ===== */

(function () {
  'use strict';

  const STORAGE_KEY = 'sg.gpu.mode';
  const COMPUTE_KEY = 'sg.compute.engine';

  let currentMode = localStorage.getItem(STORAGE_KEY) || 'auto';
  let currentCompute = localStorage.getItem(COMPUTE_KEY) || 'hybrid';

  let gpuContextInfo = { renderer: 'Probing...', vendor: 'Probing...', floatSupport: false, maxTexSize: 4096, activeMode: currentMode, computeEngine: currentCompute };

  const attachedGlCanvases = new WeakSet();

  // 1. GPU & Compute Manager
  window.__SG_GPU_MANAGER = {
    getMode: () => currentMode,
    setMode: (mode) => {
      currentMode = mode;
      localStorage.setItem(STORAGE_KEY, mode);
      gpuContextInfo.activeMode = mode;
      updateSettingsUI();
      initGpuPipeline();
    },
    getCompute: () => currentCompute,
    setCompute: (engine) => {
      const applyEngine = () => {
        currentCompute = engine;
        localStorage.setItem(COMPUTE_KEY, engine);
        gpuContextInfo.computeEngine = engine;
        updateSettingsUI();
        initGpuPipeline();
      };
      if ((engine === 'gpu' || engine === 'hybrid') && window.sgRuntime && window.sgRuntime.getStatus().mode === 'web_lightweight') {
        window.sgRuntime.gateFeature('native_compute_override', applyEngine);
        updateSettingsUI();
        return;
      }
      applyEngine();
    },
    getInfo: () => gpuContextInfo
  };

  function initGpuPipeline() {
    const canvas = document.getElementById('c');
    if (!canvas) return;

    if (currentCompute === 'cpu') {
      gpuContextInfo.renderer = 'CPU 100% (Software / 2D Canvas Pipeline)';
      gpuContextInfo.vendor = 'Photorium CPU Engine';
      updateSettingsUI();
      return;
    }

    let powerPref = 'default';
    if (currentMode === 'high-performance') powerPref = 'high-performance';
    else if (currentMode === 'low-power') powerPref = 'low-power';
    else if (currentMode === 'compat') {
      gpuContextInfo.renderer = 'Compatibility Mode (CPU / Software Fallback)';
      gpuContextInfo.vendor = 'Photorium Safe Fallback';
      updateSettingsUI();
      return;
    }

    let activeGl = (typeof window.gl !== 'undefined' && window.gl) ? window.gl : null;
    if (!activeGl) {
      const glOptions = {
        powerPreference: powerPref,
        preserveDrawingBuffer: true,
        antialias: true,
        alpha: false,
        depth: false,
        stencil: false
      };
      activeGl = canvas.getContext('webgl2', glOptions);
      if (!activeGl && currentMode !== 'compat') {
        activeGl = canvas.getContext('webgl', glOptions);
      }
    }

    if (activeGl) {
      const debugInfo = activeGl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        gpuContextInfo.renderer = activeGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        gpuContextInfo.vendor = activeGl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      } else {
        gpuContextInfo.renderer = activeGl.getParameter(activeGl.RENDERER);
        gpuContextInfo.vendor = activeGl.getParameter(activeGl.VENDOR);
      }

      gpuContextInfo.maxTexSize = activeGl.getParameter(activeGl.MAX_TEXTURE_SIZE);
      
      const extFloat = activeGl.getExtension('EXT_color_buffer_float') || activeGl.getExtension('WEBGL_color_buffer_float');
      const extHalfFloat = activeGl.getExtension('OES_texture_half_float');
      gpuContextInfo.floatSupport = !!(extFloat || extHalfFloat);

      if (currentCompute === 'hybrid') {
        gpuContextInfo.renderer += ' + CPU Worker Optimization (Hybrid)';
      }

      if (!attachedGlCanvases.has(canvas)) {
        attachedGlCanvases.add(canvas);
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          console.warn('Photorium WebGL context lost. Attempting automatic restoration...');
        }, false);

        canvas.addEventListener('webglcontextrestored', () => {
          console.log('Photorium WebGL context restored successfully.');
          initGpuPipeline();
        }, false);
      }
    } else {
      gpuContextInfo.renderer = 'CPU Software Fallback Engine';
      gpuContextInfo.vendor = 'Fallback Engine';
    }

    updateSettingsUI();
  }

  // 2. Settings Panel Integration
  function injectGpuSettings() {
    const diagPane = document.getElementById('cfgPaneDiag');
    if (!diagPane || document.getElementById('sg-gpu-card')) return;

    const card = document.createElement('div');
    card.id = 'sg-gpu-card';
    card.className = 'cfg-card';
    card.style.marginTop = '12px';
    card.innerHTML = `
      <b class="hd">Graphics Card & Compute Engine Settings</b>
      <p class="muted" style="margin:4px 0 8px">Choose hardware acceleration, power preference, and compute execution engines (GPU 100%, CPU 100%, or Both / Hybrid).</p>
      
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px">
        <label>GPU Mode <select id="sg-gpu-mode-select" style="width:100%;margin-top:4px">
          <option value="auto">Auto (Balanced)</option>
          <option value="high-performance">High-Performance GPU</option>
          <option value="low-power">Low-Power / Balanced GPU</option>
          <option value="compat">Compatibility Mode</option>
        </select></label>

        <label>Compute Engine <select id="sg-compute-engine-select" style="width:100%;margin-top:4px">
          <option value="hybrid">Both (GPU + CPU Hybrid — Max Speed)</option>
          <option value="gpu">GPU 100% (Exclusive Hardware Shaders)</option>
          <option value="cpu">CPU 100% (Software / Pure CPU Pipeline)</option>
        </select></label>
      </div>

      <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap">
        <span class="sg-gpu-status-badge" id="sg-gpu-status-pill" role="status">Hybrid Active</span>
        <span class="muted" id="sg-gpu-renderer-note" role="status" style="font-size:11px">Probing renderer...</span>
      </div>
      <p class="muted" style="font-size:10.5px;margin:6px 0 0">Browser sandboxing safely manages hardware allocation. Hybrid mode pairs GPU shader rendering with CPU background worker optimizations.</p>
    `;
    diagPane.insertBefore(card, diagPane.firstChild);

    const selMode = card.querySelector('#sg-gpu-mode-select');
    selMode.value = currentMode;
    selMode.dataset.selectedMode = currentMode;
    selMode.addEventListener('change', () => {
      selMode.dataset.selectedMode = selMode.value;
      window.__SG_GPU_MANAGER.setMode(selMode.value);
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `GPU Mode set to: ${selMode.options[selMode.selectedIndex]?.textContent || selMode.value}.`;
    });

    const selCompute = card.querySelector('#sg-compute-engine-select');
    selCompute.value = currentCompute;
    selCompute.dataset.selectedCompute = currentCompute;
    selCompute.addEventListener('change', () => {
      selCompute.dataset.selectedCompute = selCompute.value;
      window.__SG_GPU_MANAGER.setCompute(selCompute.value);
      const stEl = document.getElementById('st');
      if (stEl) stEl.textContent = `Compute Engine set to: ${selCompute.options[selCompute.selectedIndex]?.textContent || selCompute.value}.`;
    });

    updateSettingsUI();
  }

  function updateSettingsUI() {
    const selMode = document.getElementById('sg-gpu-mode-select');
    if (selMode && selMode.value !== currentMode) selMode.value = currentMode;

    const selCompute = document.getElementById('sg-compute-engine-select');
    if (selCompute && selCompute.value !== currentCompute) selCompute.value = currentCompute;

    const pill = document.getElementById('sg-gpu-status-pill');
    const note = document.getElementById('sg-gpu-renderer-note');
    if (pill && note) {
      if (currentCompute === 'cpu') {
        pill.textContent = 'CPU 100% Mode';
        pill.className = 'sg-gpu-status-badge compat';
      } else if (currentCompute === 'hybrid') {
        pill.textContent = 'Both (GPU + CPU Hybrid)';
        pill.className = 'sg-gpu-status-badge';
      } else {
        pill.textContent = 'GPU 100% Mode';
        pill.className = 'sg-gpu-status-badge';
      }
      note.textContent = `${gpuContextInfo.renderer}`;
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      initGpuPipeline();
      injectGpuSettings();
    }, 500);
  });

})();
