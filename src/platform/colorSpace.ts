/**
 * Photorium Wide-Gamut Color Management Engine (Display P3 / Rec.2020)
 * Handles color space transformation, gamut mapping, and Display P3 canvas buffer allocation.
 */

export type ColorSpaceMode = 'srgb' | 'display-p3' | 'rec2020';

export interface ColorSpaceProfile {
  name: string;
  isWideGamut: boolean;
  whitePoint: [number, number]; // D65 [0.3127, 0.3290]
  redPrimary: [number, number];
  greenPrimary: [number, number];
  bluePrimary: [number, number];
}

export const DISPLAY_P3_PROFILE: ColorSpaceProfile = {
  name: 'Display P3',
  isWideGamut: true,
  whitePoint: [0.3127, 0.329],
  redPrimary: [0.68, 0.32],
  greenPrimary: [0.265, 0.69],
  bluePrimary: [0.15, 0.06],
};

export const SRGB_PROFILE: ColorSpaceProfile = {
  name: 'sRGB (Rec. 709)',
  isWideGamut: false,
  whitePoint: [0.3127, 0.329],
  redPrimary: [0.64, 0.33],
  greenPrimary: [0.3, 0.6],
  bluePrimary: [0.15, 0.06],
};

/**
 * 3x3 Conversion Matrix: Linear sRGB -> Linear Display P3
 */
export const MATRIX_SRGB_TO_DISPLAY_P3: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  0.822462, 0.177538, 0.000000,
  0.033194, 0.966806, 0.000000,
  0.017083, 0.072397, 0.910520,
];

/**
 * 3x3 Conversion Matrix: Linear Display P3 -> Linear sRGB
 */
export const MATRIX_DISPLAY_P3_TO_SRGB: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
] = [
  1.224940, -0.224940, 0.000000,
  -0.042057, 1.042057, 0.000000,
  -0.019638, -0.078636, 1.098274,
];

/**
 * Gamma decode: sRGB transfer function -> Linear
 */
export function sRgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * Gamma encode: Linear -> sRGB transfer function
 */
export function linearToSRgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1.0 / 2.4) - 0.055;
}

/**
 * Transforms an RGB triplet from sRGB to Display P3 color space.
 */
export function convertSrgbToDisplayP3(r: number, g: number, b: number): [number, number, number] {
  const lr = sRgbToLinear(r);
  const lg = sRgbToLinear(g);
  const lb = sRgbToLinear(b);

  const m = MATRIX_SRGB_TO_DISPLAY_P3;
  const p3rLinear = m[0] * lr + m[1] * lg + m[2] * lb;
  const p3gLinear = m[3] * lr + m[4] * lg + m[5] * lb;
  const p3bLinear = m[6] * lr + m[7] * lg + m[8] * lb;

  return [
    Math.min(1.0, Math.max(0.0, linearToSRgb(p3rLinear))),
    Math.min(1.0, Math.max(0.0, linearToSRgb(p3gLinear))),
    Math.min(1.0, Math.max(0.0, linearToSRgb(p3bLinear))),
  ];
}

/**
 * Detects if the current display hardware and browser support Display P3 wide color gamut.
 */
export function detectDisplayP3Support(): { supported: boolean; gamut: ColorSpaceMode } {
  if (typeof window === 'undefined') {
    return { supported: false, gamut: 'srgb' };
  }

  const p3Match = window.matchMedia && window.matchMedia('(color-gamut: p3)').matches;
  let canvasSupport = false;

  try {
    const testCanvas = document.createElement('canvas');
    const ctx = testCanvas.getContext('2d', { colorSpace: 'display-p3' } as any) as any;
    if (ctx && ctx.getContextAttributes && ctx.getContextAttributes().colorSpace === 'display-p3') {
      canvasSupport = true;
    }
  } catch {}

  const supported = Boolean(p3Match || canvasSupport);
  return {
    supported,
    gamut: supported ? 'display-p3' : 'srgb',
  };
}
