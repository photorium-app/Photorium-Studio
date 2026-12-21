import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import type sharp from 'sharp';
import type { Metadata, Sharp } from 'sharp';

export type { Metadata, Sharp };

const reqBase =
  typeof __filename === 'string' && path.isAbsolute(__filename)
    ? __filename
    : path.join(process.env.PHOTORIUM_APP_ROOT || process.cwd(), 'package.json');
const req = createRequire(reqBase);

type SharpModule = typeof sharp;

let cachedSharp: SharpModule | null = null;
let cachedLoadError: Error | null = null;

function logSharpStatus(msg: string): void {
  const line = `[${new Date().toISOString()}] STEP: [sharp] ${msg}\n`;
  try {
    const logPath = process.env.PHOTORIUM_STARTUP_LOG_PATH;
    if (logPath) fs.appendFileSync(logPath, line, 'utf8');
    const crashPath = process.env.PHOTORIUM_CRASH_LOG_PATH;
    if (crashPath) fs.appendFileSync(crashPath, line, 'utf8');
  } catch {}
}

export function getSharpModule(): SharpModule {
  if (cachedSharp) return cachedSharp;
  if (cachedLoadError) throw cachedLoadError;
  try {
    logSharpStatus(`Loading sharp module lazily (${process.platform}/${process.arch})...`);
    const loaded = req('sharp') as SharpModule;
    cachedSharp = loaded;
    logSharpStatus('sharp module loaded successfully.');
    return loaded;
  } catch (err: any) {
    const wrapped = err instanceof Error ? err : new Error(String(err));
    cachedLoadError = new Error(`Image native engine (sharp) unavailable on ${process.platform}-${process.arch}: ${wrapped.message}`);
    logSharpStatus(`sharp load failed: ${wrapped.message}`);
    throw cachedLoadError;
  }
}

const DEFAULT_KERNEL = {
  nearest: 'nearest',
  linear: 'linear',
  cubic: 'cubic',
  mitchell: 'mitchell',
  lanczos2: 'lanczos2',
  lanczos3: 'lanczos3',
  mks2013: 'mks2013',
  mks2021: 'mks2021',
} as const;

function sharpLazy(input?: any, options?: any): Sharp {
  const mod = getSharpModule();
  return mod(input, options);
}

const sharpProxy = new Proxy(sharpLazy as unknown as SharpModule, {
  apply(_target, _thisArg, argArray) {
    const mod = getSharpModule() as any;
    return mod(...argArray);
  },
  get(_target, prop, receiver) {
    if (prop === 'kernel' && !cachedSharp) {
      return DEFAULT_KERNEL;
    }
    if (cachedSharp) {
      const val = Reflect.get(cachedSharp as any, prop, receiver);
      return typeof val === 'function' ? val.bind(cachedSharp) : val;
    }
    if (prop === '__esModule' || prop === 'default' || typeof prop === 'symbol') {
      return Reflect.get(sharpLazy as any, prop, receiver);
    }
    const mod = getSharpModule() as any;
    const val = Reflect.get(mod, prop, receiver);
    return typeof val === 'function' ? val.bind(mod) : val;
  },
});

export default sharpProxy;
