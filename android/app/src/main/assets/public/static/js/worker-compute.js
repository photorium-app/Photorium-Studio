/**
 * Photorium Dedicated Web Worker (Phase B)
 * Executes heavy pixel processing, raw demosaic, inpaint calculations,
 * and perceptual hashing off the main thread with zero-copy Transferable ArrayBuffers.
 */

self.onmessage = function (e) {
  const { id, task, payload } = e.data;
  try {
    let result = null;
    let transfer = [];

    switch (task) {
      case 'raw_demosaic': {
        const { buffer, opts } = payload;
        const u16 = new Uint16Array(buffer);
        const width = opts.width || 1024;
        const height = opts.height || Math.floor(u16.length / width);
        const pattern = opts.pattern || 'RGGB';
        const total = width * height;
        const rgba = new Uint8ClampedArray(total * 4);

        const black = opts.blackLevel || 512;
        const white = opts.whiteLevel || 16383;
        const range = Math.max(1, white - black);
        const highlightRec = Math.max(0, Math.min(1.0, opts.highlightRecovery ?? 0.8));
        const expMult = Math.pow(2, opts.exposureCompensationStops ?? 0);

        const norm = new Float32Array(total);
        for (let i = 0; i < total; i++) {
          norm[i] = Math.max(0, Math.min(1.0, ((u16[i] || 0) - black) / range));
        }

        const idx = (x, y) => {
          const cx = x < 0 ? 0 : x >= width ? width - 1 : x;
          const cy = y < 0 ? 0 : y >= height ? height - 1 : y;
          return cy * width + cx;
        };

        const getCh = (x, y) => {
          const px = x & 1;
          const py = y & 1;
          if (pattern === 'RGGB') return py === 0 ? (px === 0 ? 'R' : 'G') : (px === 0 ? 'G' : 'B');
          if (pattern === 'BGGR') return py === 0 ? (px === 0 ? 'B' : 'G') : (px === 0 ? 'G' : 'R');
          if (pattern === 'GRBG') return py === 0 ? (px === 0 ? 'G' : 'R') : (px === 0 ? 'B' : 'G');
          return py === 0 ? (px === 0 ? 'G' : 'B') : (px === 0 ? 'R' : 'G');
        };

        const green = new Float32Array(total);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const p = idx(x, y);
            if (getCh(x, y) === 'G') {
              green[p] = norm[p];
            } else {
              const l = norm[idx(x - 1, y)];
              const r = norm[idx(x + 1, y)];
              const u = norm[idx(x, y - 1)];
              const d = norm[idx(x, y + 1)];
              const dh = Math.abs(l - r);
              const dv = Math.abs(u - d);
              green[p] = dh < dv ? (l + r) * 0.5 : dv < dh ? (u + d) * 0.5 : (l + r + u + d) * 0.25;
            }
          }
        }

        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const p = idx(x, y);
            const ch = getCh(x, y);
            const g = green[p];
            let r = 0;
            let b = 0;

            if (ch === 'R') {
              r = norm[p];
              b = Math.max(0, g + ((norm[idx(x - 1, y - 1)] - green[idx(x - 1, y - 1)]) +
                (norm[idx(x + 1, y - 1)] - green[idx(x + 1, y - 1)]) +
                (norm[idx(x - 1, y + 1)] - green[idx(x - 1, y + 1)]) +
                (norm[idx(x + 1, y + 1)] - green[idx(x + 1, y + 1)])) * 0.25);
            } else if (ch === 'B') {
              b = norm[p];
              r = Math.max(0, g + ((norm[idx(x - 1, y - 1)] - green[idx(x - 1, y - 1)]) +
                (norm[idx(x + 1, y - 1)] - green[idx(x + 1, y - 1)]) +
                (norm[idx(x - 1, y + 1)] - green[idx(x - 1, y + 1)]) +
                (norm[idx(x + 1, y + 1)] - green[idx(x + 1, y + 1)])) * 0.25);
            } else {
              const isRedRow = getCh(0, y) === 'R' || getCh(1, y) === 'R';
              if (isRedRow) {
                r = Math.max(0, g + ((norm[idx(x - 1, y)] - green[idx(x - 1, y)]) + (norm[idx(x + 1, y)] - green[idx(x + 1, y)])) * 0.5);
                b = Math.max(0, g + ((norm[idx(x, y - 1)] - green[idx(x, y - 1)]) + (norm[idx(x, y + 1)] - green[idx(x, y + 1)])) * 0.5);
              } else {
                b = Math.max(0, g + ((norm[idx(x - 1, y)] - green[idx(x - 1, y)]) + (norm[idx(x + 1, y)] - green[idx(x + 1, y)])) * 0.5);
                r = Math.max(0, g + ((norm[idx(x, y - 1)] - green[idx(x, y - 1)]) + (norm[idx(x, y + 1)] - green[idx(x, y + 1)])) * 0.5);
              }
            }

            r *= expMult;
            let finalG = g * expMult;
            b *= expMult;

            if (highlightRec > 0 && (r > 1.0 || finalG > 1.0 || b > 1.0)) {
              const blend = highlightRec * 0.75;
              r = r > 1.0 ? 1.0 + (r - 1.0) * (1.0 - blend) : r;
              finalG = finalG > 1.0 ? 1.0 + (finalG - 1.0) * (1.0 - blend) : finalG;
              b = b > 1.0 ? 1.0 + (b - 1.0) * (1.0 - blend) : b;
            }

            const o = p * 4;
            rgba[o] = Math.round(Math.min(1.0, Math.max(0, r)) * 255);
            rgba[o + 1] = Math.round(Math.min(1.0, Math.max(0, finalG)) * 255);
            rgba[o + 2] = Math.round(Math.min(1.0, Math.max(0, b)) * 255);
            rgba[o + 3] = 255;
          }
        }

        result = { width, height, rgba: rgba.buffer };
        transfer = [rgba.buffer];
        break;
      }

      case 'blur_detect': {
        const { pixels, width, height } = payload;
        const u8 = new Uint8ClampedArray(pixels);
        // Compute discrete Laplacian variance over 3x3 kernel
        let sum = 0;
        let sumSq = 0;
        let count = 0;
        const step = 2; // skip every 2 pixels for speed
        for (let y = 1; y < height - 1; y += step) {
          for (let x = 1; x < width - 1; x += step) {
            const idx = (y * width + x) * 4;
            // Greyscale luminance
            const c = u8[idx] * 0.299 + u8[idx + 1] * 0.587 + u8[idx + 2] * 0.114;
            const up = u8[((y - 1) * width + x) * 4];
            const dn = u8[((y + 1) * width + x) * 4];
            const lf = u8[(y * width + x - 1) * 4];
            const rt = u8[(y * width + x + 1) * 4];
            const lap = Math.abs(4 * c - up - dn - lf - rt);
            sum += lap;
            sumSq += lap * lap;
            count++;
          }
        }
        const mean = count ? sum / count : 0;
        const variance = count ? Math.max(0, sumSq / count - mean * mean) : 0;
        result = { variance, isBlurry: variance < 140 };
        break;
      }

      case 'histogram_256': {
        const { pixels, width, height } = payload;
        const u8 = new Uint8ClampedArray(pixels);
        const rHist = new Uint32Array(256);
        const gHist = new Uint32Array(256);
        const bHist = new Uint32Array(256);
        const lumHist = new Uint32Array(256);
        const len = width * height * 4;

        for (let i = 0; i < len; i += 4) {
          const r = u8[i];
          const g = u8[i + 1];
          const b = u8[i + 2];
          const lum = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
          rHist[r]++;
          gHist[g]++;
          bHist[b]++;
          lumHist[lum]++;
        }
        result = {
          r: rHist.buffer,
          g: gHist.buffer,
          b: bHist.buffer,
          lum: lumHist.buffer,
        };
        transfer = [rHist.buffer, gHist.buffer, bHist.buffer, lumHist.buffer];
        break;
      }

      default:
        throw new Error(`Unknown worker task: ${task}`);
    }

    self.postMessage({ id, ok: true, result }, transfer);
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message || String(err) });
  }
};
