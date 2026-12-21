/**
 * Photorium WebGPU Compute Engine (P4)
 * Next-generation hardware acceleration using WGSL compute workgroups
 * for 8K image processing, parallel convolution, and real-time color grading.
 */

export interface WebGpuAdjustmentParams {
  exposure: number; // -5.0 to +5.0
  contrast: number; // -100 to +100
  highlights: number; // -100 to +100
  shadows: number; // -100 to +100
  temperature: number; // 2000K to 12000K
  tint: number; // -100 to +100
  vibrance: number; // -100 to +100
  saturation: number; // -100 to +100
}

/**
 * WGSL Compute Shader for 16x16 parallel pixel grading workgroups.
 */
export const WGSL_IMAGE_ADJUSTMENTS = `
struct Params {
  exposureMult: f32,
  contrast: f32,
  highlights: f32,
  shadows: f32,
  tempR: f32,
  tempB: f32,
  vibrance: f32,
  saturation: f32,
  width: u32,
  height: u32,
  pad0: u32,
  pad1: u32,
};

@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var<storage, read> inPixels: array<u32>;
@group(0) @binding(2) var<storage, read_write> outPixels: array<u32>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= p.width || id.y >= p.height) {
    return;
  }
  let index = id.y * p.width + id.x;
  let raw = inPixels[index];

  // Unpack RGBA8 (little-endian: R in byte 0, G in byte 1, B in byte 2, A in byte 3)
  var r = f32(raw & 255u) / 255.0;
  var g = f32((raw >> 8u) & 255u) / 255.0;
  var b = f32((raw >> 16u) & 255u) / 255.0;
  let a = (raw >> 24u) & 255u;

  // 1. Exposure & White Balance
  r = r * p.exposureMult * p.tempR;
  g = g * p.exposureMult;
  b = b * p.exposureMult * p.tempB;

  // 2. Contrast
  let cFactor = (1.0 + p.contrast * 0.01);
  r = (r - 0.5) * cFactor + 0.5;
  g = (g - 0.5) * cFactor + 0.5;
  b = (b - 0.5) * cFactor + 0.5;

  // 3. Highlights & Shadows
  let lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum > 0.5) {
    let hFactor = (p.highlights * 0.01) * (lum - 0.5) * 2.0;
    r += hFactor;
    g += hFactor;
    b += hFactor;
  } else {
    let sFactor = (p.shadows * 0.01) * (0.5 - lum) * 2.0;
    r += sFactor;
    g += sFactor;
    b += sFactor;
  }

  // 4. Saturation & Vibrance
  let maxC = max(r, max(g, b));
  let minC = min(r, min(g, b));
  let sat = maxC - minC;
  let vibFactor = p.vibrance * 0.01 * (1.0 - sat);
  let totalSat = 1.0 + p.saturation * 0.01 + vibFactor;

  r = lum + (r - lum) * totalSat;
  g = lum + (g - lum) * totalSat;
  b = lum + (b - lum) * totalSat;

  // Clamp & pack
  let outR = u32(clamp(r, 0.0, 1.0) * 255.0);
  let outG = u32(clamp(g, 0.0, 1.0) * 255.0);
  let outB = u32(clamp(b, 0.0, 1.0) * 255.0);

  outPixels[index] = outR | (outG << 8u) | (outB << 16u) | (a << 24u);
}
`;

export interface WebGpuContext {
  supported: boolean;
  adapterName: string;
  maxWorkgroupSizeX: number;
  maxWorkgroupSizeY: number;
}

/**
 * Probes browser WebGPU hardware acceleration support.
 */
export async function probeWebGpuSupport(): Promise<WebGpuContext> {
  if (typeof navigator === 'undefined' || !(navigator as any).gpu) {
    return {
      supported: false,
      adapterName: 'None (WebGPU unavailable)',
      maxWorkgroupSizeX: 0,
      maxWorkgroupSizeY: 0,
    };
  }

  try {
    const adapter = await (navigator as any).gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        adapterName: 'None (No compatible GPU adapter found)',
        maxWorkgroupSizeX: 0,
        maxWorkgroupSizeY: 0,
      };
    }

    const info = (adapter as any).info || {};
    const limits = adapter.limits || {};

    return {
      supported: true,
      adapterName: `${info.vendor || 'Hardware'} ${info.architecture || info.device || 'Direct GPU'}`,
      maxWorkgroupSizeX: limits.maxComputeWorkgroupSizeX || 256,
      maxWorkgroupSizeY: limits.maxComputeWorkgroupSizeY || 256,
    };
  } catch {
    return {
      supported: false,
      adapterName: 'WebGPU probe failed (Sandbox restricted)',
      maxWorkgroupSizeX: 0,
      maxWorkgroupSizeY: 0,
    };
  }
}

/**
 * WGSL 3D LUT Color Grading Compute Shader (33x33x33 Trilinear Hardware Interpolation).
 */
export const WGSL_3D_LUT_COMPUTE = `
struct LutParams {
  lutSize: u32,
  intensity: f32,
  width: u32,
  height: u32,
};

@group(0) @binding(0) var<uniform> p: LutParams;
@group(0) @binding(1) var<storage, read> inPixels: array<u32>;
@group(0) @binding(2) var lutTexture: texture_3d<f32>;
@group(0) @binding(3) var lutSampler: sampler;
@group(0) @binding(4) var<storage, read_write> outPixels: array<u32>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= p.width || id.y >= p.height) { return; }
  let index = id.y * p.width + id.x;
  let raw = inPixels[index];

  var r = f32(raw & 255u) / 255.0;
  var g = f32((raw >> 8u) & 255u) / 255.0;
  var b = f32((raw >> 16u) & 255u) / 255.0;
  let a = (raw >> 24u) & 255u;

  // Sample 3D LUT via hardware trilinear interpolation
  let uvw = vec3<f32>(r, g, b);
  let graded = textureSampleLevel(lutTexture, lutSampler, uvw, 0.0).rgb;
  let finalRgb = mix(vec3<f32>(r, g, b), graded, p.intensity);

  let outR = u32(clamp(finalRgb.r, 0.0, 1.0) * 255.0);
  let outG = u32(clamp(finalRgb.g, 0.0, 1.0) * 255.0);
  let outB = u32(clamp(finalRgb.b, 0.0, 1.0) * 255.0);
  outPixels[index] = outR | (outG << 8u) | (outB << 16u) | (a << 24u);
}
`;

/**
 * WGSL Spatial Non-Local Means (NLM) RAW Denoising Compute Shader.
 * Preserves ultra-fine edges while smoothing high-ISO Gaussian luminance/chroma sensor noise.
 */
export const WGSL_NLM_DENOISE_COMPUTE = `
struct NlmParams {
  width: u32,
  height: u32,
  searchRadius: i32,
  patchRadius: i32,
  filterStrength: f32,
  sigma: f32,
};

@group(0) @binding(0) var<uniform> p: NlmParams;
@group(0) @binding(1) var<storage, read> inPixels: array<u32>;
@group(0) @binding(2) var<storage, read_write> outPixels: array<u32>;

@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= p.width || id.y >= p.height) { return; }
  let cx = i32(id.x);
  let cy = i32(id.y);
  let centerIdx = cy * i32(p.width) + cx;
  let centerRaw = inPixels[centerIdx];
  let a = (centerRaw >> 24u) & 255u;

  var totalWeight: f32 = 0.0;
  var accumR: f32 = 0.0;
  var accumG: f32 = 0.0;
  var accumB: f32 = 0.0;

  let h2 = p.filterStrength * p.filterStrength + 0.0001;

  for (var sy: i32 = -p.searchRadius; sy <= p.searchRadius; sy++) {
    for (var sx: i32 = -p.searchRadius; sx <= p.searchRadius; sx++) {
      let nx = clamp(cx + sx, 0, i32(p.width) - 1);
      let ny = clamp(cy + sy, 0, i32(p.height) - 1);

      // Compute patch distance
      var dist2: f32 = 0.0;
      for (var py: i32 = -p.patchRadius; py <= p.patchRadius; py++) {
        for (var px: i32 = -p.patchRadius; px <= p.patchRadius; px++) {
          let p1x = clamp(cx + px, 0, i32(p.width) - 1);
          let p1y = clamp(cy + py, 0, i32(p.height) - 1);
          let p2x = clamp(nx + px, 0, i32(p.width) - 1);
          let p2y = clamp(ny + py, 0, i32(p.height) - 1);

          let pix1 = inPixels[p1y * i32(p.width) + p1x];
          let pix2 = inPixels[p2y * i32(p.width) + p2x];

          let dr = f32(pix1 & 255u) - f32(pix2 & 255u);
          let dg = f32((pix1 >> 8u) & 255u) - f32((pix2 >> 8u) & 255u);
          let db = f32((pix1 >> 16u) & 255u) - f32((pix2 >> 16u) & 255u);

          dist2 += (dr * dr + dg * dg + db * db) / (255.0 * 255.0 * 3.0);
        }
      }

      let patchSize = f32((2 * p.patchRadius + 1) * (2 * p.patchRadius + 1));
      let meanDist2 = dist2 / patchSize;
      let w = exp(-max(meanDist2 - 2.0 * p.sigma * p.sigma, 0.0) / h2);

      let targetPix = inPixels[ny * i32(p.width) + nx];
      accumR += (f32(targetPix & 255u) / 255.0) * w;
      accumG += (f32((targetPix >> 8u) & 255u) / 255.0) * w;
      accumB += (f32((targetPix >> 16u) & 255u) / 255.0) * w;
      totalWeight += w;
    }
  }

  if (totalWeight > 0.0) {
    accumR /= totalWeight;
    accumG /= totalWeight;
    accumB /= totalWeight;
  }

  let outR = u32(clamp(accumR, 0.0, 1.0) * 255.0);
  let outG = u32(clamp(accumG, 0.0, 1.0) * 255.0);
  let outB = u32(clamp(accumB, 0.0, 1.0) * 255.0);
  outPixels[centerIdx] = outR | (outG << 8u) | (outB << 16u) | (a << 24u);
}
`;
