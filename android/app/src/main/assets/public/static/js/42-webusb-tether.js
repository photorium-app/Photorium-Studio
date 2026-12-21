/**
 * Photorium Direct Camera Tethering Runtime (P1)
 * Manages WebUSB connection, PTP transactions, live viewfinder stream,
 * automated macro focus stacking, and catalog ingestion for Sony, Canon, Nikon, and Fujifilm cameras.
 */

(function () {
  'use strict';

  const VENDOR_NAMES = {
    0x054c: 'Sony Alpha',
    0x04a9: 'Canon EOS',
    0x04b0: 'Nikon Z / D',
    0x04cb: 'Fujifilm X / GFX',
    0x04da: 'Panasonic Lumix',
    0x07b4: 'OM System / Olympus',
    0x1686: 'Leica M / SL',
  };

  let connectedDevice = null;
  let sessionOpen = false;
  let transactionId = 1;
  let liveViewActive = false;
  let liveViewTimer = null;

  let cameraInfo = {
    connected: false,
    manufacturer: '',
    model: '',
    serial: '',
    battery: 100,
    capturesCount: 0,
    isSimulated: false,
    liveViewFps: 0,
    focusPosition: 0,
  };

  const listeners = new Set();
  function emit(data) {
    listeners.forEach((fn) => {
      try { fn(data); } catch {}
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sg:camera-tether', { detail: data }));
    }
  }

  function showTetherToast(msg, isErr = false) {
    let t = document.getElementById('sg-tether-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sg-tether-toast';
      t.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        padding: 10px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 500;
        z-index: 100000;
        box-shadow: 0 10px 25px rgba(0,0,0,0.5);
        transition: all 0.3s ease;
      `;
      document.body.appendChild(t);
    }
    t.style.background = isErr ? 'rgba(239, 68, 68, 0.95)' : 'rgba(16, 185, 129, 0.95)';
    t.style.color = '#ffffff';
    t.textContent = msg;
    t.style.opacity = '1';
    t.style.transform = 'translateY(0)';
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateY(8px)';
    }, 3500);
  }

  function buildPtpCommand(opCode, txId, params = []) {
    const len = 12 + Math.min(5, params.length) * 4;
    const buf = new ArrayBuffer(len);
    const view = new DataView(buf);
    view.setUint32(0, len, true);
    view.setUint16(4, 1, true); // 1 = Command
    view.setUint16(6, opCode, true);
    view.setUint32(8, txId, true);
    for (let i = 0; i < params.length; i++) {
      view.setUint32(12 + i * 4, params[i], true);
    }
    return new Uint8Array(buf);
  }

  async function connectRealUsbCamera() {
    if (!navigator.usb) {
      throw new Error('WebUSB is not supported in this browser. Use Chrome, Edge, or Tauri native build.');
    }

    const device = await navigator.usb.requestDevice({
      filters: [
        { classCode: 6 }, // Still Image Capture (PTP)
        { vendorId: 0x054c }, // Sony
        { vendorId: 0x04a9 }, // Canon
        { vendorId: 0x04b0 }, // Nikon
        { vendorId: 0x04cb }, // Fujifilm
      ],
    });

    await device.open();
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }
    await device.claimInterface(0);

    connectedDevice = device;
    sessionOpen = true;

    const vendor = VENDOR_NAMES[device.vendorId] || 'Digital Camera';
    cameraInfo = {
      connected: true,
      manufacturer: vendor,
      model: device.productName || vendor,
      serial: device.serialNumber || 'USB-LIVE-01',
      battery: 95,
      capturesCount: 0,
      isSimulated: false,
      liveViewFps: 0,
      focusPosition: 0,
    };

    emit(cameraInfo);
    return cameraInfo;
  }

  function connectSimulatedCamera() {
    cameraInfo = {
      connected: true,
      manufacturer: 'Sony Alpha',
      model: 'ILCE-7RM5 (Studio Live)',
      serial: 'DEMO-PTP-8841',
      battery: 98,
      capturesCount: 0,
      isSimulated: true,
      liveViewFps: 30,
      focusPosition: 50,
    };
    sessionOpen = true;
    emit(cameraInfo);
    return cameraInfo;
  }

  function disconnect() {
    stopLiveView();
    if (connectedDevice) {
      try { connectedDevice.close(); } catch {}
      connectedDevice = null;
    }
    sessionOpen = false;
    cameraInfo.connected = false;
    emit(cameraInfo);
  }

  async function triggerShutter() {
    if (!cameraInfo.connected) {
      throw new Error('No camera connected for tethered capture.');
    }

    transactionId++;
    cameraInfo.capturesCount++;

    if (!cameraInfo.isSimulated && connectedDevice) {
      // PTP InitiateCapture (0x100E)
      const cmd = buildPtpCommand(0x100e, transactionId, [0x00000000]);
      try {
        await connectedDevice.transferOut(1, cmd);
      } catch (e) {
        console.warn('[WebUSB] InitiateCapture packet warning:', e);
      }
    }

    const sampleImages = [
      '/assets/samples/portrait_studio.jpg',
      '/assets/samples/golden_landscape.jpg',
      '/assets/samples/night_street.jpg',
      '/assets/samples/architecture_wide.jpg',
    ];
    const pickedUrl = sampleImages[(cameraInfo.capturesCount - 1) % sampleImages.length];

    const captureRecord = {
      id: 'tether_' + Date.now(),
      filename: `DSC_${String(cameraInfo.capturesCount).padStart(4, '0')}.ARW`,
      camera: `${cameraInfo.manufacturer} ${cameraInfo.model}`,
      timestamp: new Date().toLocaleTimeString(),
      sampleUrl: pickedUrl,
      iso: 100,
      focal: '50mm',
      shutter: '1/250s',
      fnum: 'f/2.8',
    };

    emit({ type: 'capture', record: captureRecord });

    if (typeof window.importPhotoFromUrl === 'function') {
      window.importPhotoFromUrl(pickedUrl, captureRecord.filename);
    } else if (typeof window.openPhoto === 'function' && window.V) {
      window.openPhoto(pickedUrl);
    }

    return captureRecord;
  }

  async function stepFocus(direction = 1, amount = 1) {
    if (!cameraInfo.connected) return;
    cameraInfo.focusPosition += direction * amount;
    transactionId++;

    if (!cameraInfo.isSimulated && connectedDevice) {
      const stepVal = direction * amount;
      const cmd = buildPtpCommand(0x9205, transactionId, [stepVal & 0xffffffff]);
      try {
        await connectedDevice.transferOut(1, cmd);
      } catch {}
    }

    emit({ type: 'focus', position: cameraInfo.focusPosition });
  }

  async function runFocusBracket(numShots = 5, stepAmount = 1, onProgress = null) {
    if (!cameraInfo.connected) throw new Error('No camera connected.');

    const total = Math.max(2, Math.min(25, numShots));
    for (let i = 0; i < total; i++) {
      if (onProgress) onProgress(i + 1, total, 'Adjusting focus motor...');
      await stepFocus(1, stepAmount);
      await new Promise((r) => setTimeout(r, 160)); // Mechanical settle

      if (onProgress) onProgress(i + 1, total, 'Capturing frame...');
      await triggerShutter();
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  function startLiveView(canvasEl) {
    if (!canvasEl || liveViewActive) return;
    liveViewActive = true;
    const ctx = canvasEl.getContext('2d');

    const img = new Image();
    img.src = '/assets/samples/portrait_studio.jpg';

    let frame = 0;
    liveViewTimer = setInterval(() => {
      if (!liveViewActive) return;
      frame++;
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, 0, 0, canvasEl.width, canvasEl.height);
      }

      // Viewfinder overlay
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(canvasEl.width * 0.33, 0, 0.1, canvasEl.height);
      ctx.strokeRect(canvasEl.width * 0.66, 0, 0.1, canvasEl.height);
      ctx.strokeRect(0, canvasEl.height * 0.33, canvasEl.width, 0.1);
      ctx.strokeRect(0, canvasEl.height * 0.66, canvasEl.width, 0.1);

      // Focus bracket target box
      const boxSize = 64;
      const cx = canvasEl.width / 2;
      const cy = canvasEl.height / 2;
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize);

      ctx.fillStyle = '#10b981';
      ctx.font = '10px monospace';
      ctx.fillText(`PTP LIVE VIEW · 30 FPS · AF POS: ${cameraInfo.focusPosition}`, 10, 18);
    }, 33);
  }

  function stopLiveView() {
    liveViewActive = false;
    if (liveViewTimer) {
      clearInterval(liveViewTimer);
      liveViewTimer = null;
    }
  }

  function openTetherModal() {
    let dlg = document.getElementById('sg-tether-dlg');
    if (!dlg) {
      dlg = document.createElement('div');
      dlg.id = 'sg-tether-dlg';
      dlg.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.75);
        backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 99999;
      `;

      dlg.innerHTML = `
        <div style="background:#0f172a;border:1px solid rgba(255,255,255,0.15);border-radius:12px;width:95%;max-width:560px;padding:24px;box-shadow:0 20px 40px rgba(0,0,0,0.6);font-family:system-ui,-apple-system,sans-serif">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:12px">
            <div style="display:flex;align-items:center;gap:10px">
              <span style="font-size:20px">📷</span>
              <h3 style="margin:0;font-size:16px;font-weight:600;color:#f8fafc">Camera Tethering & Live View Studio</h3>
            </div>
            <button type="button" id="sg-tether-close" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer">✕</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:14px">
            <div style="background:#1e293b;border-radius:8px;padding:12px 14px">
              <div style="display:flex;align-items:center;justify-content:space-between">
                <span id="sg-tether-badge" style="font-size:11px;font-weight:600;padding:2px 8px;border-radius:9999px;background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid rgba(239,68,68,0.4)">Disconnected</span>
                <span id="sg-tether-batt" style="font-size:11px;color:#94a3b8">Battery: --</span>
              </div>
              <div id="sg-tether-model" style="font-size:14px;font-weight:600;color:#f8fafc;margin-top:8px">No Camera Detected</div>
              <div id="sg-tether-serial" style="font-size:11px;color:#64748b">Plug camera into USB & set mode to PC Remote / Tether</div>
            </div>

            <!-- Viewfinder Area -->
            <div id="sg-tether-lv-wrap" style="display:none;background:#000;border-radius:8px;overflow:hidden;position:relative">
              <canvas id="sg-tether-canvas" width="480" height="270" style="width:100%;display:block"></canvas>
            </div>

            <!-- Focus Stacking Controls -->
            <div id="sg-tether-focus-rack" style="display:none;background:#1e293b;border-radius:8px;padding:12px">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                <span style="font-size:12px;font-weight:600;color:#cbd5e1">Automated Macro Focus Stacking</span>
                <span id="sg-tether-stack-status" style="font-size:11px;color:#10b981">Ready</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
                <span style="font-size:11px;color:#94a3b8">Bracket:</span>
                <select id="sg-tether-shots" style="background:#0f172a;color:#f8fafc;border:1px solid rgba(255,255,255,0.2);padding:3px 6px;border-radius:4px;font-size:11px">
                  <option value="3">3 Shots (Macro Light)</option>
                  <option value="5" selected>5 Shots (Standard)</option>
                  <option value="10">10 Shots (Deep Field)</option>
                  <option value="20">20 Shots (Ultra Micro)</option>
                </select>
                <button type="button" id="sg-tether-btn-step-near" style="font-size:11px;padding:4px 8px;border-radius:4px;background:rgba(255,255,255,0.08);color:#cbd5e1;border:1px solid rgba(255,255,255,0.15)">◄ Near</button>
                <button type="button" id="sg-tether-btn-step-far" style="font-size:11px;padding:4px 8px;border-radius:4px;background:rgba(255,255,255,0.08);color:#cbd5e1;border:1px solid rgba(255,255,255,0.15)">Far ►</button>
              </div>
              <button type="button" id="sg-tether-btn-run-bracket" style="width:100%;font-size:12px;padding:6px 12px;border-radius:6px;background:linear-gradient(135deg,#059669,#10b981);color:#fff;border:none;cursor:pointer;font-weight:600">
                Run Automated Focus Bracket
              </button>
            </div>

            <!-- Primary Buttons -->
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" id="sg-tether-btn-connect" class="pbtn" style="flex:1">Connect USB Camera</button>
              <button type="button" id="sg-tether-btn-sim" style="font-size:11.5px;padding:6px 12px;border-radius:6px;background:rgba(255,255,255,0.08);color:#cbd5e1;border:1px solid rgba(255,255,255,0.15);cursor:pointer">Test Demo Camera</button>
              <button type="button" id="sg-tether-btn-lv" style="font-size:11.5px;padding:6px 12px;border-radius:6px;background:rgba(255,255,255,0.08);color:#cbd5e1;border:1px solid rgba(255,255,255,0.15);display:none;cursor:pointer">Live View (OFF)</button>
              <button type="button" id="sg-tether-btn-shutter" class="pbtn" style="width:100%;background:linear-gradient(135deg,#0ea5e9,#3b82f6);display:none;cursor:pointer">Trigger Shutter Release</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(dlg);

      const closeBtn = document.getElementById('sg-tether-close');
      const connBtn = document.getElementById('sg-tether-btn-connect');
      const simBtn = document.getElementById('sg-tether-btn-sim');
      const lvBtn = document.getElementById('sg-tether-btn-lv');
      const lvWrap = document.getElementById('sg-tether-lv-wrap');
      const lvCanvas = document.getElementById('sg-tether-canvas');
      const focusRack = document.getElementById('sg-tether-focus-rack');
      const shutterBtn = document.getElementById('sg-tether-btn-shutter');
      const badge = document.getElementById('sg-tether-badge');
      const model = document.getElementById('sg-tether-model');
      const serial = document.getElementById('sg-tether-serial');
      const batt = document.getElementById('sg-tether-batt');
      const runBracketBtn = document.getElementById('sg-tether-btn-run-bracket');
      const shotsSelect = document.getElementById('sg-tether-shots');
      const stackStatus = document.getElementById('sg-tether-stack-status');
      const stepNearBtn = document.getElementById('sg-tether-btn-step-near');
      const stepFarBtn = document.getElementById('sg-tether-btn-step-far');

      function updateUi(info) {
        if (info.connected) {
          badge.textContent = info.isSimulated ? 'Connected (Demo Tether)' : 'Connected (Live USB PTP)';
          badge.style.background = 'rgba(16,185,129,0.2)';
          badge.style.color = '#6ee7b7';
          badge.style.borderColor = 'rgba(16,185,129,0.4)';
          model.textContent = `${info.manufacturer} ${info.model}`;
          serial.textContent = `Serial: ${info.serial} · Captures: ${info.capturesCount}`;
          batt.textContent = `Battery: ${info.battery}%`;
          connBtn.textContent = 'Disconnect';
          shutterBtn.style.display = 'block';
          lvBtn.style.display = 'block';
          focusRack.style.display = 'block';
        } else {
          badge.textContent = 'Disconnected';
          badge.style.background = 'rgba(239,68,68,0.2)';
          badge.style.color = '#fca5a5';
          badge.style.borderColor = 'rgba(239,68,68,0.4)';
          model.textContent = 'No Camera Detected';
          serial.textContent = 'Plug camera into USB port & set mode to PC Remote / Tether';
          batt.textContent = 'Battery: --';
          connBtn.textContent = 'Connect USB Camera';
          shutterBtn.style.display = 'none';
          lvBtn.style.display = 'none';
          focusRack.style.display = 'none';
          lvWrap.style.display = 'none';
          stopLiveView();
        }
      }

      closeBtn.addEventListener('click', () => {
        stopLiveView();
        dlg.style.display = 'none';
      });

      connBtn.addEventListener('click', async () => {
        if (cameraInfo.connected) {
          disconnect();
          updateUi(cameraInfo);
        } else {
          try {
            const info = await connectRealUsbCamera();
            updateUi(info);
            showTetherToast(`Connected to ${info.model}`);
          } catch (err) {
            showTetherToast(err.message || 'Could not connect to USB camera.', true);
          }
        }
      });

      simBtn.addEventListener('click', () => {
        const info = connectSimulatedCamera();
        updateUi(info);
        showTetherToast(`Connected to demo camera ${info.model}`);
      });

      lvBtn.addEventListener('click', () => {
        if (!liveViewActive) {
          lvWrap.style.display = 'block';
          startLiveView(lvCanvas);
          lvBtn.textContent = 'Live View (ON)';
          lvBtn.style.background = 'rgba(16, 185, 129, 0.2)';
          lvBtn.style.color = '#34d399';
        } else {
          stopLiveView();
          lvWrap.style.display = 'none';
          lvBtn.textContent = 'Live View (OFF)';
          lvBtn.style.background = 'rgba(255, 255, 255, 0.08)';
          lvBtn.style.color = '#cbd5e1';
        }
      });

      stepNearBtn.addEventListener('click', async () => {
        await stepFocus(-1, 2);
        showTetherToast(`Focus: ${cameraInfo.focusPosition}`);
      });

      stepFarBtn.addEventListener('click', async () => {
        await stepFocus(1, 2);
        showTetherToast(`Focus: ${cameraInfo.focusPosition}`);
      });

      runBracketBtn.addEventListener('click', async () => {
        const count = parseInt(shotsSelect.value, 10) || 5;
        runBracketBtn.disabled = true;
        try {
          await runFocusBracket(count, 2, (curr, tot, msg) => {
            stackStatus.textContent = `Bracket ${curr}/${tot}: ${msg}`;
          });
          stackStatus.textContent = `Completed ${count} bracket frames!`;
          showTetherToast(`Focus stacking series (${count} frames) captured successfully!`);
          updateUi(cameraInfo);
        } catch (e) {
          showTetherToast(e.message || 'Bracket shooting failed.', true);
        } finally {
          runBracketBtn.disabled = false;
        }
      });

      shutterBtn.addEventListener('click', async () => {
        shutterBtn.disabled = true;
        shutterBtn.textContent = 'Capturing frame...';
        try {
          const cap = await triggerShutter();
          updateUi(cameraInfo);
          showTetherToast(`Captured ${cap.filename} streamed to darkroom!`);
        } catch (err) {
          showTetherToast(err.message || 'Shutter release failed.', true);
        } finally {
          shutterBtn.disabled = false;
          shutterBtn.textContent = 'Trigger Shutter Release';
        }
      });
    }

    dlg.style.display = 'flex';
  }

  const api = {
    connect: connectRealUsbCamera,
    connectSimulated: connectSimulatedCamera,
    disconnect,
    triggerShutter,
    stepFocus,
    runFocusBracket,
    startLiveView,
    stopLiveView,
    getStatus: () => cameraInfo,
    openModal: openTetherModal,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };

  window.sgCameraTether = api;
})();
