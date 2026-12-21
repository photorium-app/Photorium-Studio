/**
 * Photorium Studio Service (ES Module Architecture)
 * Provides typed interfaces and runtime bridges for NextGen Studio capabilities:
 * - Targeted Adjustment Tool (TAT Eyedropper)
 * - Visual History Timeline
 * - Smart Cull 200% Eye Loupe
 * - Cloud-Synced Presets and Snapshots
 * - WebGPU Hardware Compute Acceleration
 */

export interface HistoryStep {
  id: string;
  time: string;
  label: string;
  state: any;
}

export interface TatSampleResult {
  r: number;
  g: number;
  b: number;
  h: number;
  s: number;
  l: number;
  band: 'red' | 'ora' | 'yel' | 'gre' | 'aqu' | 'blu' | 'pur' | 'mag';
  bandName: string;
}

export interface ExportProfile {
  id: string;
  name: string;
  fmt: 'jpg' | 'tiff8' | 'tiff16' | 'png16';
  cs: 'srgb' | 'p3' | 'adobergb' | 'prophoto';
  long: number;
  q: number;
  sharp: number;
}

export interface DeviceHardwareCapabilities {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isCapacitor: boolean;
  platform: string;
  cpuCores: number;
  deviceMemoryGB: number;
  webgl2: boolean;
  webgpu: boolean;
  tier: 'Low-End / Lightweight' | 'Mid-Range / Balanced' | 'High-End / Flagship' | 'Desktop Pro Workstation';
}

/**
 * Returns detected hardware capabilities from the global probe.
 */
export function getHardwareCapabilities(): DeviceHardwareCapabilities | null {
  if (typeof window !== 'undefined' && (window as any).__PHOTORIUM_CAPS__) {
    return (window as any).__PHOTORIUM_CAPS__;
  }
  return null;
}

/**
 * Applies an export preset profile by ID.
 */
export function applyExportProfile(profileId: string): void {
  if (typeof window !== 'undefined' && (window as any).sgCloudStudio?.applyExportProfile) {
    (window as any).sgCloudStudio.applyExportProfile(profileId);
  }
}

/**
 * Checks if WebGPU compute shader pipeline is active.
 */
export function isWebGpuComputeActive(): boolean {
  if (typeof window !== 'undefined' && (window as any).sgWebGpu?.isSupported) {
    return Boolean((window as any).sgWebGpu.isSupported());
  }
  return false;
}
