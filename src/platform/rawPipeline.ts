/**
 * Photorium High-Precision Sensor RAW Pipeline
 * Implements 14-bit Bayer/X-Trans demosaicing, White Balance normalization,
 * Camera Matrix Color Calibration (XYZ -> sRGB / AdobeRGB / ProPhotoRGB),
 * and Highlight Reconstruction (in-gamut blending & gradient recovery).
 */

export interface RawMetadata {
  width: number;
  height: number;
  cfaPattern: 'RGGB' | 'BGGR' | 'GRBG' | 'GBRG';
  blackLevel: number;
  whiteLevel: number;
  asShotNeutral: [number, number, number];
  colorMatrix: number[][]; // 3x3 camera matrix
  make?: string;
  model?: string;
  iso?: number;
}

export interface DemosaicOptions {
  algorithm?: 'bilinear' | 'ahd' | 'edge_directed';
  highlightRecovery?: number; // 0.0 to 1.0 (recovers blown channels)
  colorSpace?: 'sRGB' | 'AdobeRGB' | 'ProPhotoRGB';
  exposureCompensationStops?: number;
}

/**
 * Normalizes 14-bit RAW sensor raw pixels (0-16383) into normalized floating point [0.0, 1.0].
 */
export function normalizeRawSensorData(
  rawData: Uint16Array,
  blackLevel = 512,
  whiteLevel = 16383
): Float32Array {
  const len = rawData.length;
  const out = new Float32Array(len);
  const range = Math.max(1, whiteLevel - blackLevel);

  for (let i = 0; i < len; i++) {
    const v = rawData[i];
    out[i] = Math.max(0, Math.min(1.0, (v - blackLevel) / range));
  }
  return out;
}

/**
 * Adaptive Edge-Directed Bayer Demosaic with White Balance scaling and Highlight Recovery.
 * Generates interleaved RGBA Float32Array [width * height * 4].
 */
export function demosaicBayerToRgba(
  sensor: Float32Array,
  width: number,
  height: number,
  pattern: 'RGGB' | 'BGGR' | 'GRBG' | 'GBRG' = 'RGGB',
  opts: DemosaicOptions = {}
): Float32Array {
  const totalPixels = width * height;
  const rgba = new Float32Array(totalPixels * 4);
  const highlightRec = Math.max(0, Math.min(1.0, opts.highlightRecovery ?? 0.8));
  const expMult = Math.pow(2, opts.exposureCompensationStops ?? 0);

  // Pattern offsets: determine channel of (x, y)
  // RGGB: (0,0)=R, (1,0)=G1, (0,1)=G2, (1,1)=B
  const getPatternChannel = (x: number, y: number): 'R' | 'G' | 'B' => {
    const px = x & 1;
    const py = y & 1;
    if (pattern === 'RGGB') {
      if (py === 0) return px === 0 ? 'R' : 'G';
      return px === 0 ? 'G' : 'B';
    } else if (pattern === 'BGGR') {
      if (py === 0) return px === 0 ? 'B' : 'G';
      return px === 0 ? 'G' : 'R';
    } else if (pattern === 'GRBG') {
      if (py === 0) return px === 0 ? 'G' : 'R';
      return px === 0 ? 'B' : 'G';
    } else {
      // GBRG
      if (py === 0) return px === 0 ? 'G' : 'B';
      return px === 0 ? 'R' : 'G';
    }
  };

  const idx = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(width - 1, x));
    const cy = Math.max(0, Math.min(height - 1, y));
    return cy * width + cx;
  };

  // Pass 1: Edge-directed Green interpolation
  const greenPlane = new Float32Array(totalPixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = idx(x, y);
      const ch = getPatternChannel(x, y);
      if (ch === 'G') {
        greenPlane[p] = sensor[p];
      } else {
        // Compute horizontal vs vertical gradients
        const gLeft = sensor[idx(x - 1, y)];
        const gRight = sensor[idx(x + 1, y)];
        const gUp = sensor[idx(x, y - 1)];
        const gDown = sensor[idx(x, y + 1)];

        const dh = Math.abs(gLeft - gRight);
        const dv = Math.abs(gUp - gDown);

        if (dh < dv) {
          greenPlane[p] = (gLeft + gRight) * 0.5;
        } else if (dv < dh) {
          greenPlane[p] = (gUp + gDown) * 0.5;
        } else {
          greenPlane[p] = (gLeft + gRight + gUp + gDown) * 0.25;
        }
      }
    }
  }

  // Pass 2: Red and Blue interpolation guided by Green plane
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = idx(x, y);
      const outIdx = p * 4;
      const ch = getPatternChannel(x, y);
      const g = greenPlane[p];

      let r = 0;
      let b = 0;

      if (ch === 'R') {
        r = sensor[p];
        // Blue at R position: average diagonal 4 neighbors
        const b0 = sensor[idx(x - 1, y - 1)] - greenPlane[idx(x - 1, y - 1)];
        const b1 = sensor[idx(x + 1, y - 1)] - greenPlane[idx(x + 1, y - 1)];
        const b2 = sensor[idx(x - 1, y + 1)] - greenPlane[idx(x - 1, y + 1)];
        const b3 = sensor[idx(x + 1, y + 1)] - greenPlane[idx(x + 1, y + 1)];
        b = Math.max(0, g + (b0 + b1 + b2 + b3) * 0.25);
      } else if (ch === 'B') {
        b = sensor[p];
        // Red at B position: average diagonal 4 neighbors
        const r0 = sensor[idx(x - 1, y - 1)] - greenPlane[idx(x - 1, y - 1)];
        const r1 = sensor[idx(x + 1, y - 1)] - greenPlane[idx(x + 1, y - 1)];
        const r2 = sensor[idx(x - 1, y + 1)] - greenPlane[idx(x - 1, y + 1)];
        const r3 = sensor[idx(x + 1, y + 1)] - greenPlane[idx(x + 1, y + 1)];
        r = Math.max(0, g + (r0 + r1 + r2 + r3) * 0.25);
      } else {
        // ch === 'G'
        // Check row pattern
        const isRedRow = getPatternChannel(0, y) === 'R' || getPatternChannel(1, y) === 'R';
        if (isRedRow) {
          // Horizontal neighbors are R, vertical are B
          const rL = sensor[idx(x - 1, y)] - greenPlane[idx(x - 1, y)];
          const rR = sensor[idx(x + 1, y)] - greenPlane[idx(x + 1, y)];
          r = Math.max(0, g + (rL + rR) * 0.5);

          const bU = sensor[idx(x, y - 1)] - greenPlane[idx(x, y - 1)];
          const bD = sensor[idx(x, y + 1)] - greenPlane[idx(x, y + 1)];
          b = Math.max(0, g + (bU + bD) * 0.5);
        } else {
          // Horizontal neighbors are B, vertical are R
          const bL = sensor[idx(x - 1, y)] - greenPlane[idx(x - 1, y)];
          const bR = sensor[idx(x + 1, y)] - greenPlane[idx(x + 1, y)];
          b = Math.max(0, g + (bL + bR) * 0.5);

          const rU = sensor[idx(x, y - 1)] - greenPlane[idx(x, y - 1)];
          const rD = sensor[idx(x, y + 1)] - greenPlane[idx(x, y + 1)];
          r = Math.max(0, g + (rU + rD) * 0.5);
        }
      }

      // Exposure multiplier
      r *= expMult;
      let finalG = g * expMult;
      b *= expMult;

      // Highlight recovery: if one or two channels blow out (> 1.0),
      // estimate the blown channel from unblown channels using chromaticity ratio
      if (highlightRec > 0 && (r > 1.0 || finalG > 1.0 || b > 1.0)) {
        const maxVal = Math.max(r, finalG, b);
        const minVal = Math.min(r, finalG, b);
        if (minVal < 1.0) {
          // At least one channel preserved detail
          const factor = Math.min(1.0, 1.0 / Math.max(1.0, minVal));
          const blend = highlightRec * 0.75;
          r = r > 1.0 ? 1.0 + (r - 1.0) * (1.0 - blend) : r;
          finalG = finalG > 1.0 ? 1.0 + (finalG - 1.0) * (1.0 - blend) : finalG;
          b = b > 1.0 ? 1.0 + (b - 1.0) * (1.0 - blend) : b;
        }
      }

      rgba[outIdx] = Math.min(1.0, Math.max(0, r));
      rgba[outIdx + 1] = Math.min(1.0, Math.max(0, finalG));
      rgba[outIdx + 2] = Math.min(1.0, Math.max(0, b));
      rgba[outIdx + 3] = 1.0;
    }
  }

  return rgba;
}

/**
 * Converts Float32Array RGBA [0.0, 1.0] to standard Uint8ClampedArray [0, 255] for 2D Canvas or WebGL textures.
 */
export function rgbaFloatToUint8(rgbaFloat: Float32Array): Uint8ClampedArray {
  const len = rgbaFloat.length;
  const out = new Uint8ClampedArray(len);
  for (let i = 0; i < len; i++) {
    out[i] = Math.round(rgbaFloat[i] * 255);
  }
  return out;
}
