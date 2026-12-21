import sharp, { type Metadata } from './sharpCompat.js';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import { db, libPath } from './db.js';
import { decodeUncompressedDngToSrgbRgb } from './rawDngEngine.js';

export const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw']);
export const DEFAULT_MAX = 2400;
const JPEG_SOI = Buffer.from([0xff, 0xd8, 0xff]);
const IS_LE = os.endianness() === 'LE';

// Precomputed 8-bit sRGB -> 16-bit linear RGB lookup table (0..65535)
const SRGB_TO_U16_LIN = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  const x = i / 255;
  const lin = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  SRGB_TO_U16_LIN[i] = Math.max(0, Math.min(65535, Math.round(lin * 65535)));
}

export function linToSrgbByte(lin: number): number {
  const a = Math.max(0, Math.min(1, lin));
  const s = a <= 0.0031308 ? a * 12.92 : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
}

/**
 * Walk a JPEG byte stream starting at SOI (FF D8 FF ...) to its true EOI (FF D9),
 * skipping entropy-coded scan data after FF DA and avoiding false SOI hits inside RAW payloads.
 */
function findJpegEnd(data: Buffer, start: number, maxEnd = data.length): number {
  if (start < 0 || start + 4 > maxEnd) return -1;
  if (data[start] !== 0xff || data[start + 1] !== 0xd8 || data[start + 2] !== 0xff) return -1;
  let pos = start + 2;
  let seenSos = false;
  let seenSof = false;

  while (pos + 1 < maxEnd) {
    if (data[pos] !== 0xff) {
      // Unaligned non-marker in header before SOS -> bogus SOI hit in RAW bitstream
      return -1;
    }
    while (pos < maxEnd && data[pos] === 0xff) pos++;
    if (pos >= maxEnd) return -1;
    const marker = data[pos++];

    if (marker === 0x00) continue; // stuffed byte
    if (marker === 0xd8) return -1; // unexpected nested SOI before EOI
    if (marker === 0xd9) {
      return seenSof || seenSos ? pos : -1;
    }
    // RST0..RST7 or TEM (standalone markers with no length field)
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;

    if (pos + 2 > maxEnd) return -1;
    const segLen = data.readUInt16BE(pos);
    if (segLen < 2 || pos + segLen > maxEnd) return -1;

    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      seenSof = true;
    }

    pos += segLen;

    if (marker === 0xda) {
      seenSos = true;
      // Scan entropy-coded segment until next real non-stuffed, non-RST marker
      while (pos + 1 < maxEnd) {
        if (data[pos] !== 0xff) {
          pos++;
          continue;
        }
        let next = pos + 1;
        while (next < maxEnd && data[next] === 0xff) next++;
        if (next >= maxEnd) break;
        const m2 = data[next];
        if (m2 === 0x00 || (m2 >= 0xd0 && m2 <= 0xd7)) {
          pos = next + 1;
          continue;
        }
        if (m2 === 0xd9) {
          return next + 1;
        }
        // Multi-scan progressive JPEG or trailing marker: resume marker loop at `pos`
        break;
      }
      // If entropy scan hit EOF without EOI, allow partial recovery if >16KB encoded scan
      if (pos + 1 >= maxEnd && seenSof && maxEnd - start > 16384) {
        return maxEnd;
      }
    }
  }
  return -1;
}

/**
 * Extract embedded JPEG preview streams from ISO-BMFF containers (Canon .CR3, HEIF/CRX).
 * Walks `moov`, `trak`, `uuid` (Canon PRVW/THMB boxes), and `stbl` sample tables (`stco`/`co64` + `stsz`).
 */
function extractCr3BoxJpegs(data: Buffer): Buffer[] {
  const candidates: Buffer[] = [];
  if (data.length < 16 || data.subarray(4, 8).toString('ascii') !== 'ftyp') return candidates;

  const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'meta', 'dinf', 'edts']);
  const trakSampleOffsets: number[][] = [];
  const trakSampleSizes: number[][] = [];

  const pushJpegFromRange = (start: number, end: number) => {
    const clampedEnd = Math.min(data.length, end);
    let cursor = Math.max(0, start);
    while (cursor < clampedEnd - 4) {
      const soi = data.indexOf(JPEG_SOI, cursor);
      if (soi < 0 || soi >= clampedEnd - 4) break;
      const eoi = findJpegEnd(data, soi, clampedEnd);
      if (eoi > soi + 128) {
        candidates.push(data.subarray(soi, eoi));
        cursor = eoi;
      } else {
        cursor = soi + 3;
      }
    }
  };

  const walkBoxes = (start: number, end: number, depth = 0, currentTrakIdx = -1) => {
    if (depth > 10) return;
    let offset = start;
    while (offset + 8 <= end) {
      let boxSize = data.readUInt32BE(offset);
      const boxType = data.subarray(offset + 4, offset + 8).toString('ascii');
      let headerSize = 8;
      if (boxSize === 1) {
        if (offset + 16 > end) break;
        const hi = data.readUInt32BE(offset + 8);
        const lo = data.readUInt32BE(offset + 12);
        boxSize = hi * 0x1_0000_0000 + lo;
        headerSize = 16;
      } else if (boxSize === 0) {
        boxSize = end - offset;
      }
      if (boxSize < headerSize || offset + boxSize > end) break;

      const bodyStart = offset + headerSize;
      const boxEnd = offset + boxSize;

      if (boxType === 'trak') {
        const nextTrak = trakSampleOffsets.length;
        trakSampleOffsets.push([]);
        trakSampleSizes.push([]);
        walkBoxes(bodyStart, boxEnd, depth + 1, nextTrak);
      } else if (CONTAINER_BOXES.has(boxType)) {
        const innerStart = boxType === 'meta' ? bodyStart + 4 : bodyStart;
        if (innerStart < boxEnd) walkBoxes(innerStart, boxEnd, depth + 1, currentTrakIdx);
      } else if (boxType === 'uuid' && boxEnd - bodyStart > 24) {
        // Canon UUID boxes contain nested PRVW / THMB / CMT1..4 boxes or direct JPEG previews
        const afterUuid = bodyStart + 16;
        // Walk sub-boxes inside Canon preview UUID (skip optional 4/8 byte wrapper if present)
        const probeStarts = [afterUuid, afterUuid + 8];
        let matchedSub = false;
        for (const ps of probeStarts) {
          if (ps + 8 <= boxEnd) {
            const subTag = data.subarray(ps + 4, ps + 8).toString('ascii');
            if (/^[A-Za-z0-9_ ]{4}$/.test(subTag)) {
              walkBoxes(ps, boxEnd, depth + 1, currentTrakIdx);
              matchedSub = true;
              break;
            }
          }
        }
        if (!matchedSub) {
          pushJpegFromRange(afterUuid, boxEnd);
        }
      } else if (boxType === 'PRVW' || boxType === 'THMB') {
        pushJpegFromRange(bodyStart, boxEnd);
      } else if (boxType === 'stco' && currentTrakIdx >= 0 && bodyStart + 8 <= boxEnd) {
        const count = Math.min(2000, data.readUInt32BE(bodyStart + 4));
        for (let i = 0; i < count && bodyStart + 8 + i * 4 + 4 <= boxEnd; i++) {
          trakSampleOffsets[currentTrakIdx].push(data.readUInt32BE(bodyStart + 8 + i * 4));
        }
      } else if (boxType === 'co64' && currentTrakIdx >= 0 && bodyStart + 8 <= boxEnd) {
        const count = Math.min(2000, data.readUInt32BE(bodyStart + 4));
        for (let i = 0; i < count && bodyStart + 8 + i * 8 + 8 <= boxEnd; i++) {
          const hi = data.readUInt32BE(bodyStart + 8 + i * 8);
          const lo = data.readUInt32BE(bodyStart + 12 + i * 8);
          trakSampleOffsets[currentTrakIdx].push(hi * 0x1_0000_0000 + lo);
        }
      } else if (boxType === 'stsz' && currentTrakIdx >= 0 && bodyStart + 12 <= boxEnd) {
        const uniformSize = data.readUInt32BE(bodyStart + 4);
        const count = Math.min(2000, data.readUInt32BE(bodyStart + 8));
        if (uniformSize > 0) {
          for (let i = 0; i < count; i++) trakSampleSizes[currentTrakIdx].push(uniformSize);
        } else {
          for (let i = 0; i < count && bodyStart + 12 + i * 4 + 4 <= boxEnd; i++) {
            trakSampleSizes[currentTrakIdx].push(data.readUInt32BE(bodyStart + 12 + i * 4));
          }
        }
      }

      offset = boxEnd;
    }
  };

  walkBoxes(0, data.length);

  // Extract full-res preview JPEG frames referenced by CR3 track tables (typically track 0 = full-res JPEG)
  for (let t = 0; t < trakSampleOffsets.length; t++) {
    const offs = trakSampleOffsets[t];
    const sizes = trakSampleSizes[t];
    for (let i = 0; i < offs.length; i++) {
      const off = offs[i];
      const sz = sizes[i] || sizes[0] || 0;
      if (off >= 0 && sz > 128 && off + sz <= data.length && data[off] === 0xff && data[off + 1] === 0xd8 && data[off + 2] === 0xff) {
        candidates.push(data.subarray(off, off + sz));
      }
    }
  }

  return candidates;
}

/**
 * Extract the largest embedded JPEG preview inside a camera RAW buffer when sensor stream is proprietary/compressed.
 */
export async function extractEmbeddedJpeg(data: Buffer): Promise<Buffer> {
  let bestBuf: Buffer | null = null;
  let bestArea = 0;

  // 1. Prioritize ISO-BMFF container boxes & tracks for Canon .CR3
  const cr3Candidates = extractCr3BoxJpegs(data);
  if (cr3Candidates.length > 0) {
    cr3Candidates.sort((a, b) => b.length - a.length);
    for (const slice of cr3Candidates.slice(0, 12)) {
      try {
        const meta = await sharp(slice, { failOn: 'none' }).metadata();
        const area = (meta.width || 0) * (meta.height || 0);
        if (area > bestArea) {
          bestArea = area;
          bestBuf = slice;
          if (bestArea >= 1_200_000) break;
        }
      } catch {
        // try next box preview
      }
    }
    if (bestBuf) return bestBuf;
  }

  // 2. Scan for strictly framed SOI..EOI JPEG streams (avoids false hits inside compressed RAW mdat)
  const framed: Array<{ slice: Buffer; len: number }> = [];
  let searchPos = 0;
  let rawHits = 0;
  while (searchPos < data.length - 4 && rawHits < 256 && framed.length < 24) {
    const idx = data.indexOf(JPEG_SOI, searchPos);
    if (idx < 0) break;
    rawHits++;
    const b3 = data[idx + 3];
    if (b3 >= 0xc0 && b3 <= 0xfe) {
      const end = findJpegEnd(data, idx, Math.min(data.length, idx + 35_000_000));
      if (end > idx + 256) {
        framed.push({ slice: data.subarray(idx, end), len: end - idx });
        searchPos = end;
        continue;
      }
    }
    searchPos = idx + 3;
  }

  framed.sort((a, b) => b.len - a.len);
  for (const cand of framed.slice(0, 12)) {
    try {
      const meta = await sharp(cand.slice, { failOn: 'none' }).metadata();
      const area = (meta.width || 0) * (meta.height || 0);
      if (area > bestArea) {
        bestArea = area;
        bestBuf = cand.slice;
        if (bestArea >= 1_200_000) break;
      }
    } catch {
      // skip invalid marker hit
    }
  }
  if (bestBuf) return bestBuf;

  // 3. Fallback loose scan for RAW formats whose trailing EOI is non-standard
  const looseMarkers: number[] = [];
  searchPos = 0;
  while (searchPos < data.length - 4 && looseMarkers.length < 24) {
    const idx = data.indexOf(JPEG_SOI, searchPos);
    if (idx < 0) break;
    const b3 = data[idx + 3];
    if (b3 >= 0xe0 && b3 <= 0xfe) looseMarkers.push(idx);
    searchPos = idx + 3;
  }
  for (const pos of looseMarkers) {
    const slice = data.subarray(pos, Math.min(data.length, pos + 20_000_000));
    try {
      const meta = await sharp(slice, { failOn: 'none' }).metadata();
      const area = (meta.width || 0) * (meta.height || 0);
      if (area > bestArea) {
        bestArea = area;
        bestBuf = slice;
        if (bestArea >= 1_200_000) break;
      }
    } catch {}
  }
  if (bestBuf) return bestBuf;

  try {
    const directMeta = await sharp(data, { failOn: 'none' }).metadata();
    if ((directMeta.width || 0) > 0 && (directMeta.height || 0) > 0) {
      return data;
    }
  } catch {
    // ignore
  }
  throw new Error('Could not decode image buffer (no valid raster/embedded JPEG stream found).');
}

export async function prepareSourceBuffer(data: Buffer, ext: string): Promise<Buffer> {
  const clean = ext.toLowerCase().replace(/^\./, '');
  if (RAW_EXTS.has(clean)) {
    const decoded = await decodeUncompressedDngToSrgbRgb(data).catch(() => null);
    if (decoded && decoded.rgb.length > 0) {
      return sharp(decoded.rgb, {
        raw: { width: decoded.width, height: decoded.height, channels: 3 },
      })
        .png({ compressionLevel: 2 })
        .toBuffer();
    }
    return extractEmbeddedJpeg(data);
  }
  return data;
}

export function computeFocusScore(rgb: Buffer, width: number, height: number): number {
  if (width < 4 || height < 4) return 0;
  const g = new Float32Array(width * height);
  for (let i = 0, p = 0; i < g.length; i++, p += 3) {
    g[i] = rgb[p] * 0.2126 + rgb[p + 1] * 0.7152 + rgb[p + 2] * 0.0722;
  }
  const bs = 16;
  const bxCount = Math.floor((width - 1) / bs);
  const byCount = Math.floor((height - 1) / bs);
  if (bxCount < 1 || byCount < 1) {
    let sum = 0;
    let cnt = 0;
    for (let y = 0; y < height - 1; y++) {
      for (let x = 0; x < width - 1; x++) {
        const idx = y * width + x;
        const gx = g[idx + 1] - g[idx];
        const gy = g[idx + width] - g[idx];
        sum += gx * gx + gy * gy;
        cnt++;
      }
    }
    return cnt ? Math.sqrt(sum / cnt) : 0;
  }
  const blocks: number[] = [];
  for (let by = 0; by < byCount; by++) {
    for (let bx = 0; bx < bxCount; bx++) {
      let sum = 0;
      for (let dy = 0; dy < bs; dy++) {
        const y = by * bs + dy;
        for (let dx = 0; dx < bs; dx++) {
          const x = bx * bs + dx;
          const idx = y * width + x;
          const gx = g[idx + 1] - g[idx];
          const gy = g[idx + width] - g[idx];
          sum += gx * gx + gy * gy;
        }
      }
      blocks.push(sum / (bs * bs));
    }
  }
  blocks.sort((a, b) => a - b);
  const k = Math.max(1, Math.floor(blocks.length / 20));
  let topSum = 0;
  for (let i = blocks.length - k; i < blocks.length; i++) topSum += blocks[i];
  return Math.sqrt(topSum / k);
}

export interface ExifFields {
  taken: string | null;
  camera: string | null;
  lens: string | null;
  focal: number | null;
  fnum: number | null;
  shutter: number | null;
  iso: number | null;
}

function parseAsciiExifTag(exifBuf: Buffer, tagName: string): string | null {
  // Best-effort lightweight ASCII search inside EXIF buffer if metadata strings are present
  const m = new RegExp(`${tagName}\\0([^\\0]{2,64})`).exec(exifBuf.toString('latin1'));
  return m ? m[1].trim() : null;
}

export function parseExifFromMetadata(meta: Metadata | null | undefined): ExifFields {
  const out: ExifFields = {
    taken: null,
    camera: null,
    lens: null,
    focal: null,
    fnum: null,
    shutter: null,
    iso: null,
  };
  try {
    if (meta?.exif) {
      const exif = parseMinimalTiffExif(meta.exif);
      Object.assign(out, exif);
      if (!out.camera) {
        const hint = parseAsciiExifTag(meta.exif, '(?:Canon|NIKON|SONY|FUJIFILM|LEICA|Apple|OLYMPUS|OM|Panasonic)');
        if (hint) out.camera = hint;
      }
    }
  } catch {
    // ignore invalid EXIF
  }
  return out;
}

export async function readExifFields(data: Buffer, ext = 'jpg'): Promise<ExifFields> {
  try {
    const src = await prepareSourceBuffer(data, ext);
    const meta = await sharp(src, { failOn: 'none' }).metadata();
    return parseExifFromMetadata(meta);
  } catch {
    return {
      taken: null,
      camera: null,
      lens: null,
      focal: null,
      fnum: null,
      shutter: null,
      iso: null,
    };
  }
}

function parseMinimalTiffExif(buf: Buffer): Partial<ExifFields> {
  const out: Partial<ExifFields> = {};
  let offset = 0;
  if (buf.subarray(0, 6).toString('ascii') === 'Exif\0\0') offset = 6;
  const header = buf.subarray(offset);
  if (header.length < 8) return out;
  const endian = header.subarray(0, 2).toString('ascii');
  if (endian !== 'II' && endian !== 'MM') return out;
  const le = endian === 'II';
  const u16 = (pos: number) => (pos + 2 <= header.length ? (le ? header.readUInt16LE(pos) : header.readUInt16BE(pos)) : 0);
  const u32 = (pos: number) => (pos + 4 <= header.length ? (le ? header.readUInt32LE(pos) : header.readUInt32BE(pos)) : 0);

  const readVal = (typ: number, cnt: number, valOffPos: number): any => {
    const byteSize = typ === 1 || typ === 2 || typ === 7 ? cnt : typ === 3 ? cnt * 2 : typ === 4 ? cnt * 4 : typ === 5 || typ === 10 ? cnt * 8 : 0;
    const dataPos = byteSize <= 4 ? valOffPos : u32(valOffPos);
    if (dataPos < 0 || dataPos + byteSize > header.length) return null;
    if (typ === 2) {
      return header.subarray(dataPos, dataPos + cnt).toString('utf8').replace(/\0+$/, '').trim();
    }
    if (typ === 3) return u16(dataPos);
    if (typ === 4) return u32(dataPos);
    if (typ === 5) {
      const num = u32(dataPos);
      const den = u32(dataPos + 4);
      return den ? num / den : null;
    }
    return null;
  };

  let make = '';
  let model = '';
  let subIfd = 0;

  const parseIfd = (ifdPos: number, isSub = false) => {
    if (ifdPos <= 0 || ifdPos + 2 > header.length) return;
    const n = u16(ifdPos);
    if (n > 200) return;
    for (let i = 0; i < n; i++) {
      const e = ifdPos + 2 + i * 12;
      if (e + 12 > header.length) break;
      const tag = u16(e);
      const typ = u16(e + 2);
      const cnt = u32(e + 4);
      if (!isSub) {
        if (tag === 0x010f) make = String(readVal(typ, cnt, e + 8) || '');
        if (tag === 0x0110) model = String(readVal(typ, cnt, e + 8) || '');
        if (tag === 0x0132 && !out.taken) {
          const t = String(readVal(typ, cnt, e + 8) || '');
          const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/.exec(t);
          if (m) out.taken = `${m[1]}-${m[2]}-${m[3]}T${m[4]}`;
        }
        if (tag === 0x8769) subIfd = Number(readVal(typ, cnt, e + 8) || 0);
      } else {
        if (tag === 0xa434) out.lens = String(readVal(typ, cnt, e + 8) || '') || null;
        if (tag === 0x920a) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (v > 0) out.focal = v;
        }
        if (tag === 0x829d) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (v > 0) out.fnum = v;
        }
        if (tag === 0x829a) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (v > 0) out.shutter = v;
        }
        if (tag === 0x8827) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (v > 0) out.iso = Math.round(v);
        }
        if (tag === 0x9003) {
          const t = String(readVal(typ, cnt, e + 8) || '');
          const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/.exec(t);
          if (m) out.taken = `${m[1]}-${m[2]}-${m[3]}T${m[4]}`;
        }
      }
    }
  };

  parseIfd(u32(4), false);
  if (subIfd > 0) parseIfd(subIfd, true);

  if (make || model) {
    out.camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model.trim() : `${make} ${model}`.trim();
    if (!out.camera) out.camera = null;
  }
  return out;
}

export async function generateThumbAndScore(data: Buffer, ext: string): Promise<{ thumbJpeg: Buffer; sharpScore: number }> {
  const src = await prepareSourceBuffer(data, ext);
  const { data: rgb384, info } = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const sharpScore = computeFocusScore(rgb384, info.width, info.height);
  const thumbJpeg = await sharp(rgb384, { raw: { width: info.width, height: info.height, channels: 3 } })
    .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 84 })
    .toBuffer();

  return { thumbJpeg, sharpScore };
}

export async function decodeLinear16Buffer(data: Buffer, ext: string, maxEdge?: number): Promise<Buffer> {
  const src = await prepareSourceBuffer(data, ext);
  let pipeline = sharp(src, { failOn: 'none' }).rotate();
  if (maxEdge && maxEdge > 0) {
    pipeline = pipeline.resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true });
  }
  const { data: rgb8, info } = await pipeline
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const out = Buffer.allocUnsafe(8 + rgb8.length * 2);
  out.writeUInt32LE(w, 0);
  out.writeUInt32LE(h, 4);
  if (IS_LE) {
    const u16 = new Uint16Array(out.buffer, out.byteOffset + 8, rgb8.length);
    for (let i = 0; i < rgb8.length; i++) {
      u16[i] = SRGB_TO_U16_LIN[rgb8[i]];
    }
  } else {
    let p = 8;
    for (let i = 0; i < rgb8.length; i++) {
      out.writeUInt16LE(SRGB_TO_U16_LIN[rgb8[i]], p);
      p += 2;
    }
  }
  return out;
}

export async function decodeSrgbRgbBuffer(
  data: Buffer,
  ext: string,
  maxEdge: number
): Promise<{ rgb: Buffer; width: number; height: number }> {
  const src = await prepareSourceBuffer(data, ext);
  const { data: rgb, info } = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { rgb, width: info.width, height: info.height };
}

export async function addPhotoToLibraryWithMeta(
  data: Buffer,
  filename: string,
  ext: string,
  keywords = '',
  precomputedSha?: string
): Promise<{ id: number; isNew: boolean }> {
  const sha = precomputedSha || crypto.createHash('sha256').update(data).digest('hex');
  const existing = db.prepare('SELECT id FROM photos WHERE sha = ?').get(sha) as { id: number } | undefined;
  if (existing) return { id: existing.id, isNew: false };

  const res = db
    .prepare('INSERT INTO photos(sha, filename, ext, keywords) VALUES(?, ?, ?, ?)')
    .run(sha, filename, ext, keywords);
  const id = Number(res.lastInsertRowid);

  try {
    const src = await prepareSourceBuffer(data, ext);
    const [meta, rawObj] = await Promise.all([
      sharp(src, { failOn: 'none' }).metadata().catch(() => null),
      sharp(src, { failOn: 'none' })
        .rotate()
        .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
        .removeAlpha()
        .toColorspace('srgb')
        .raw()
        .toBuffer({ resolveWithObject: true }),
    ]);

    const sharpScore = computeFocusScore(rawObj.data, rawObj.info.width, rawObj.info.height);
    const thumbJpeg = await sharp(rawObj.data, {
      raw: { width: rawObj.info.width, height: rawObj.info.height, channels: 3 },
    })
      .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 84 })
      .toBuffer();

    await Promise.all([
      fs.promises.writeFile(libPath('thumbs', id), thumbJpeg),
      fs.promises.writeFile(libPath('originals', id, ext), data),
    ]);

    const exif = parseExifFromMetadata(meta);
    db.prepare(
      'UPDATE photos SET taken=?, camera=?, lens=?, focal=?, fnum=?, shutter=?, iso=?, sharp=? WHERE id=?'
    ).run(
      exif.taken,
      exif.camera,
      exif.lens,
      exif.focal,
      exif.fnum,
      exif.shutter,
      exif.iso,
      sharpScore,
      id
    );
  } catch (err) {
    db.prepare('DELETE FROM photos WHERE id = ?').run(id);
    throw err;
  }
  return { id, isNew: true };
}

export async function addPhotoToLibrary(
  data: Buffer,
  filename: string,
  ext: string,
  keywords = ''
): Promise<number> {
  const { id } = await addPhotoToLibraryWithMeta(data, filename, ext, keywords);
  return id;
}

export interface BatchImportInput {
  readBuffer: () => Promise<Buffer>;
  filename: string;
  ext: string;
  keywords?: string;
}

export interface BatchImportErrorItem {
  filename: string;
  code: string;
  reason: string;
  retryable: boolean;
  index?: number;
}

export interface BatchImportResult {
  ids: number[];
  newIds: number[];
  duplicateIds: number[];
  duplicates: number;
  importedCount: number;
  skippedDuplicates: number;
  failedCount: number;
  totalReceived: number;
  errors: string[];
  errorItems: BatchImportErrorItem[];
}

function classifyImportError(err: any, ext = ''): { code: string; reason: string; retryable: boolean } {
  const raw = String(err?.message || err || 'Import failed').trim();
  const sysCode = String(err?.code || '').toUpperCase();
  const lower = raw.toLowerCase();
  const cleanExt = String(ext || '').toLowerCase();

  if (sysCode === 'ENOSPC' || /enospc|no space left|disk full|quota exceeded/.test(lower)) {
    return { code: 'ERR_DISK_FULL', reason: `Storage is full (${raw})`, retryable: true };
  }
  if (sysCode === 'SQLITE_BUSY' || sysCode === 'SQLITE_LOCKED' || /sqlite_busy|database is locked|sqlite_locked/.test(lower)) {
    return { code: 'ERR_DB_LOCKED', reason: `Catalog database was busy (${raw})`, retryable: true };
  }
  if (sysCode === 'EACCES' || sysCode === 'EPERM' || sysCode === 'EROFS' || /eacces|eperm|permission denied|read-only/.test(lower)) {
    return { code: 'ERR_FILE_PERMISSION', reason: `Permission denied (${raw})`, retryable: false };
  }
  if (sysCode === 'ENOENT' || /enoent|no such file|not found/.test(lower)) {
    return { code: 'ERR_FILE_NOT_FOUND', reason: `Source file missing or drive disconnected (${raw})`, retryable: true };
  }
  if (RAW_EXTS.has(cleanExt) && /unsupported|no embedded jpeg|unrecognized|cannot decode|corrupt|invalid/.test(lower)) {
    return { code: 'ERR_UNSUPPORTED_RAW', reason: `RAW format (${cleanExt.toUpperCase()}) could not be decoded (${raw})`, retryable: false };
  }
  if (/unsupported image format|input buffer contains unsupported|bad extract area|invalid/.test(lower)) {
    return {
      code: RAW_EXTS.has(cleanExt) ? 'ERR_UNSUPPORTED_RAW' : 'ERR_IMPORT_DECODE_FAILED',
      reason: raw,
      retryable: false,
    };
  }
  if (/empty buffer|corrupt|premature|truncated|decode|vips|sharp|jpeg|png|webp|tiff|heif/.test(lower)) {
    return { code: 'ERR_IMPORT_DECODE_FAILED', reason: raw, retryable: false };
  }
  return { code: 'ERR_APP_INTERNAL', reason: raw, retryable: true };
}

let importDbMutex: Promise<void> = Promise.resolve();
async function withImportDbLock<T>(fn: () => T): Promise<T> {
  let release!: () => void;
  const prev = importDbMutex;
  importDbMutex = new Promise<void>((resolve) => { release = resolve; });
  await prev;
  try {
    let lastErr: any;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return fn();
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || '').toLowerCase();
        const isBusy = err?.code === 'SQLITE_BUSY' || err?.code === 'SQLITE_LOCKED' || /sqlite_busy|database is locked/.test(msg);
        if (!isBusy || attempt === 4) throw err;
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
      }
    }
    throw lastErr;
  } finally {
    release();
  }
}

/**
 * High-throughput batch importer:
 * - Serialized SQLite IMMEDIATE write transactions with retry-on-busy (zero dropped rows across concurrent uploads)
 * - Per-row duplicate/constraint isolation (one duplicate or bad file never aborts a chunk)
 * - Bounded worker-pool parallelism tuned to CPU/RAM/arch
 * - Fast embedded JPEG preview extraction (skips full RAW demosaic)
 * - Exact count parity: newIds.length + duplicates + errorItems.length === items.length
 */
export async function addPhotosBatchToLibrary(
  items: BatchImportInput[],
  concurrency = 2
): Promise<BatchImportResult> {
  const ids: number[] = [];
  const newIds: number[] = [];
  const duplicateIds: number[] = [];
  const errors: string[] = [];
  const errorItems: BatchImportErrorItem[] = [];
  let duplicates = 0;
  if (!items.length) {
    return {
      ids, newIds, duplicateIds, duplicates: 0,
      importedCount: 0, skippedDuplicates: 0, failedCount: 0,
      totalReceived: 0, errors, errorItems,
    };
  }

  const workerCount = Math.max(1, Math.min(6, Math.floor(concurrency), items.length));

  interface PreparedWork {
    idx: number;
    globalIdx: number;
    sha: string;
    filename: string;
    ext: string;
    keywords: string;
    id: number;
    exif?: ReturnType<typeof parseExifFromMetadata>;
    sharpScore?: number;
    ok: boolean;
    err?: string;
    errCode?: string;
    retryable?: boolean;
  }

  // Process in safe memory chunks so 300+ RAW files never stay resident simultaneously
  const CHUNK = process.arch === 'ia32' ? 8 : 24;
  const stmtFindSha = db.prepare('SELECT id FROM photos WHERE sha = ?');
  const stmtInsert = db.prepare('INSERT INTO photos(sha, filename, ext, keywords) VALUES(?, ?, ?, ?)');
  const stmtUpdateMeta = db.prepare(
    'UPDATE photos SET taken=?, camera=?, lens=?, focal=?, fnum=?, shutter=?, iso=?, sharp=? WHERE id=?'
  );
  const stmtDelete = db.prepare('DELETE FROM photos WHERE id = ?');

  for (let offset = 0; offset < items.length; offset += CHUNK) {
    const slice = items.slice(offset, offset + CHUNK);
    const buffers: Array<{ buf?: Buffer; sha?: string; err?: string; errCode?: string; retryable?: boolean }> = new Array(slice.length);

    let readCursor = 0;
    const readWorkers = Array.from({ length: Math.min(workerCount, slice.length) }, async () => {
      while (readCursor < slice.length) {
        const i = readCursor++;
        const it = slice[i];
        try {
          const buf = await it.readBuffer();
          if (!buf || !buf.length) {
            buffers[i] = { err: `${it.filename}: Empty file (0 bytes)`, errCode: 'ERR_IMPORT_DECODE_FAILED', retryable: false };
            continue;
          }
          const sha = crypto.createHash('sha256').update(buf).digest('hex');
          buffers[i] = { buf, sha };
        } catch (err: any) {
          const cls = classifyImportError(err, it.ext);
          buffers[i] = { err: `${it.filename}: ${cls.reason}`, errCode: cls.code, retryable: cls.retryable };
        }
      }
    });
    await Promise.all(readWorkers);

    // Phase 1: Serialized SHA check & per-row safe ID reservation inside an IMMEDIATE transaction
    const workList: PreparedWork[] = [];
    const seenInBatch = new Set<string>();
    await withImportDbLock(() => {
      const txReserve = db.transaction(() => {
        for (let i = 0; i < slice.length; i++) {
          const it = slice[i];
          const b = buffers[i];
          const globalIdx = offset + i;
          if (!b || b.err || !b.buf || !b.sha) {
            const msg = b?.err || `${it.filename}: Empty buffer`;
            errors.push(msg);
            errorItems.push({
              filename: it.filename,
              code: b?.errCode || 'ERR_IMPORT_DECODE_FAILED',
              reason: msg.replace(/^.*?:\s*/, '') || 'Empty buffer',
              retryable: b?.retryable ?? false,
              index: globalIdx,
            });
            continue;
          }
          const existing = stmtFindSha.get(b.sha) as { id: number } | undefined;
          if (existing) {
            ids.push(existing.id);
            duplicateIds.push(existing.id);
            duplicates++;
            continue;
          }
          if (seenInBatch.has(b.sha)) {
            duplicates++;
            continue;
          }
          try {
            const info = stmtInsert.run(b.sha, it.filename, it.ext, it.keywords || '');
            seenInBatch.add(b.sha);
            workList.push({
              idx: i,
              globalIdx,
              sha: b.sha,
              filename: it.filename,
              ext: it.ext,
              keywords: it.keywords || '',
              id: Number(info.lastInsertRowid),
              ok: false,
            });
          } catch (insErr: any) {
            const msg = String(insErr?.message || '');
            if (/unique constraint|constraint failed/i.test(msg)) {
              const raceRow = stmtFindSha.get(b.sha) as { id: number } | undefined;
              if (raceRow) {
                ids.push(raceRow.id);
                duplicateIds.push(raceRow.id);
              }
              duplicates++;
            } else {
              const cls = classifyImportError(insErr, it.ext);
              errors.push(`${it.filename}: ${cls.reason}`);
              errorItems.push({
                filename: it.filename,
                code: cls.code,
                reason: cls.reason,
                retryable: cls.retryable,
                index: globalIdx,
              });
            }
          }
        }
      });
      txReserve.immediate();
    });

    // Phase 2: Bounded parallel preview extraction + thumb/original writes
    let procCursor = 0;
    const procWorkers = Array.from({ length: Math.min(workerCount, Math.max(1, workList.length)) }, async () => {
      while (procCursor < workList.length) {
        const w = workList[procCursor++];
        const data = buffers[w.idx]?.buf;
        if (!data) {
          w.err = `${w.filename}: Missing buffer`;
          w.errCode = 'ERR_IMPORT_DECODE_FAILED';
          w.retryable = true;
          continue;
        }
        try {
          const src = await prepareSourceBuffer(data, w.ext);
          const [meta, rawObj] = await Promise.all([
            sharp(src, { failOn: 'none' }).metadata().catch(() => null),
            sharp(src, { failOn: 'none' })
              .rotate()
              .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
              .removeAlpha()
              .toColorspace('srgb')
              .raw()
              .toBuffer({ resolveWithObject: true }),
          ]);
          w.sharpScore = computeFocusScore(rawObj.data, rawObj.info.width, rawObj.info.height);
          const thumbJpeg = await sharp(rawObj.data, {
            raw: { width: rawObj.info.width, height: rawObj.info.height, channels: 3 },
          })
            .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 84 })
            .toBuffer();

          await Promise.all([
            fs.promises.writeFile(libPath('thumbs', w.id), thumbJpeg),
            fs.promises.writeFile(libPath('originals', w.id, w.ext), data),
          ]);
          w.exif = parseExifFromMetadata(meta);
          w.ok = true;
        } catch (err: any) {
          const cls = classifyImportError(err, w.ext);
          w.err = `${w.filename}: ${cls.reason}`;
          w.errCode = cls.code;
          w.retryable = cls.retryable;
          for (const p of [libPath('thumbs', w.id), libPath('originals', w.id, w.ext)]) {
            try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
          }
        } finally {
          if (buffers[w.idx]) buffers[w.idx].buf = undefined;
        }
      }
    });
    await Promise.all(procWorkers);

    // Phase 3: Serialized atomic metadata commit + cleanup of failed rows
    await withImportDbLock(() => {
      const txCommit = db.transaction(() => {
        for (const w of workList) {
          if (w.ok) {
            const ex = w.exif || parseExifFromMetadata(null);
            try {
              stmtUpdateMeta.run(
                ex.taken, ex.camera, ex.lens, ex.focal, ex.fnum, ex.shutter, ex.iso,
                w.sharpScore ?? 0,
                w.id
              );
              ids.push(w.id);
              newIds.push(w.id);
            } catch (metaErr: any) {
              const cls = classifyImportError(metaErr, w.ext);
              try { stmtDelete.run(w.id); } catch {}
              for (const p of [libPath('thumbs', w.id), libPath('originals', w.id, w.ext)]) {
                try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
              }
              errors.push(`${w.filename}: ${cls.reason}`);
              errorItems.push({
                filename: w.filename,
                code: cls.code,
                reason: cls.reason,
                retryable: cls.retryable,
                index: w.globalIdx,
              });
            }
          } else {
            try { stmtDelete.run(w.id); } catch {}
            const reason = w.err ? w.err.replace(/^.*?:\s*/, '') : 'Import failed';
            errors.push(w.err || `${w.filename}: Import failed`);
            errorItems.push({
              filename: w.filename,
              code: w.errCode || 'ERR_IMPORT_DECODE_FAILED',
              reason,
              retryable: w.retryable ?? false,
              index: w.globalIdx,
            });
          }
        }
      });
      txCommit.immediate();
    });
  }

  return {
    ids,
    newIds,
    duplicateIds,
    duplicates,
    importedCount: newIds.length,
    skippedDuplicates: duplicates,
    failedCount: errorItems.length,
    totalReceived: items.length,
    errors,
    errorItems,
  };
}

export function buildTiffBytes(rgbBytes: Buffer, width: number, height: number, bitsPerSample: 8 | 16 = 8): Buffer {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const bpp = bitsPerSample === 16 ? 2 : 1;
  const expected = w * h * 3 * bpp;
  if (rgbBytes.length < expected) {
    throw new Error(`TIFF buffer too small: ${rgbBytes.length} < ${expected}`);
  }
  const payload = rgbBytes.subarray(0, expected);
  const pad = expected & 1;
  const stripOffset = 8;
  const bpsOffset = stripOffset + expected + pad;
  const xresOffset = bpsOffset + 6;
  const yresOffset = xresOffset + 8;
  const ifdOffset = yresOffset + 8;

  const entries: [number, number, number, number][] = [
    [256, 4, 1, w],
    [257, 4, 1, h],
    [258, 3, 3, bpsOffset],
    [259, 3, 1, 1],
    [262, 3, 1, 2],
    [273, 4, 1, stripOffset],
    [277, 3, 1, 3],
    [278, 4, 1, h],
    [279, 4, 1, expected],
    [282, 5, 1, xresOffset],
    [283, 5, 1, yresOffset],
    [284, 3, 1, 1],
    [296, 3, 1, 2],
  ];

  const tailSize = pad + 6 + 8 + 8 + 2 + entries.length * 12 + 4;
  const out = Buffer.alloc(8 + expected + tailSize);
  out.write('II', 0, 'ascii');
  out.writeUInt16LE(42, 2);
  out.writeUInt32LE(ifdOffset, 4);
  payload.copy(out, 8);
  let cur = bpsOffset;
  out.writeUInt16LE(bitsPerSample, cur);
  out.writeUInt16LE(bitsPerSample, cur + 2);
  out.writeUInt16LE(bitsPerSample, cur + 4);
  cur += 6;
  out.writeUInt32LE(300, cur);
  out.writeUInt32LE(1, cur + 4);
  cur += 8;
  out.writeUInt32LE(300, cur);
  out.writeUInt32LE(1, cur + 4);
  cur += 8;
  out.writeUInt16LE(entries.length, cur);
  cur += 2;
  for (const [tag, typ, cnt, val] of entries) {
    out.writeUInt16LE(tag, cur);
    out.writeUInt16LE(typ, cur + 2);
    out.writeUInt32LE(cnt, cur + 4);
    out.writeUInt32LE(val >>> 0, cur + 8);
    cur += 12;
  }
  out.writeUInt32LE(0, cur);
  return out;
}

export async function buildPng16Bytes(rgb16Le: Buffer, width: number, height: number): Promise<Buffer> {
  const rawOpts = { width, height, channels: 3 as const, depth: 'ushort' as const };
  return sharp(rgb16Le, { raw: rawOpts as unknown as Parameters<typeof sharp>[1] extends infer O ? O extends { raw?: infer R } ? R : never : never })
    .toColourspace('rgb16')
    .png({ compressionLevel: 6 })
    .toBuffer();
}

export function buildSkyOrSubjectMask(
  rgb: Buffer,
  width: number,
  height: number,
  kind: 'sky' | 'subject' | 'background'
): Buffer | null {
  if (kind === 'sky') {
    const cand = new Uint8Array(width * height);
    const seen = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const r = rgb[i * 3] / 255;
      const g = rgb[i * 3 + 1] / 255;
      const b = rgb[i * 3 + 2] / 255;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const sat = (mx - mn) / (mx + 1e-6);
      if ((b >= r + 0.04 && b >= g - 0.02 && mx > 0.35) || (sat < 0.18 && mx > 0.6)) {
        cand[i] = 1;
      }
    }
    const queue: number[] = [];
    const topRows = Math.max(1, Math.floor(height / 20));
    for (let y = 0; y < topRows; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (cand[idx] && !seen[idx]) {
          seen[idx] = 1;
          queue.push(idx);
        }
      }
    }
    let head = 0;
    let count = queue.length;
    while (head < queue.length) {
      const idx = queue[head++];
      const x = idx % width;
      const y = Math.floor(idx / width);
      const neighbors = [
        x + 1 < width ? idx + 1 : -1,
        x - 1 >= 0 ? idx - 1 : -1,
        y + 1 < height ? idx + width : -1,
        y - 1 >= 0 ? idx - width : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && cand[n] && !seen[n]) {
          seen[n] = 1;
          queue.push(n);
          count++;
        }
      }
    }
    if (count / (width * height) < 0.02) return null;
    const alpha = Buffer.alloc(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = seen[i] ? 255 : 0;
    return alpha;
  }

  // Salient foreground subject / background estimation via border contrast + center prior
  const bx = Math.max(2, Math.floor(width / 10));
  const by = Math.max(2, Math.floor(height / 10));
  let bL = 0, bA = 0, bB = 0, bCnt = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y < by || x < bx || x >= width - bx) {
        const p = (y * width + x) * 3;
        const r = rgb[p] / 255, g = rgb[p + 1] / 255, b = rgb[p + 2] / 255;
        bL += 0.299 * r + 0.587 * g + 0.114 * b;
        bA += r - g;
        bB += 0.5 * (r + g) - b;
        bCnt++;
      }
    }
  }
  bL /= Math.max(1, bCnt);
  bA /= Math.max(1, bCnt);
  bB /= Math.max(1, bCnt);

  const dists = new Float32Array(width * height);
  let maxDist = 0.05;
  for (let i = 0; i < dists.length; i++) {
    const p = i * 3;
    const r = rgb[p] / 255, g = rgb[p + 1] / 255, b = rgb[p + 2] / 255;
    const L = 0.299 * r + 0.587 * g + 0.114 * b;
    const A = r - g;
    const B = 0.5 * (r + g) - b;
    const dl = L - bL, da = A - bA, db = B - bB;
    const d = Math.sqrt(0.8 * dl * dl + 1.4 * da * da + 1.4 * db * db);
    dists[i] = d;
    if (d > maxDist) maxDist = d;
  }

  const scores = new Float32Array(width * height);
  let meanScore = 0;
  for (let y = 0; y < height; y++) {
    const yn = y / Math.max(1, height - 1) - 0.52;
    for (let x = 0; x < width; x++) {
      const xn = x / Math.max(1, width - 1) - 0.5;
      const prior = Math.exp(-((xn * xn) / (2 * 0.3 * 0.3) + (yn * yn) / (2 * 0.34 * 0.34)));
      const idx = y * width + x;
      const s = 0.65 * (dists[idx] / maxDist) + 0.35 * prior;
      scores[idx] = s;
      meanScore += s;
    }
  }
  meanScore /= Math.max(1, width * height);

  const alpha = Buffer.alloc(width * height);
  for (let i = 0; i < alpha.length; i++) {
    const sig = 1 / (1 + Math.exp(-11.5 * (scores[i] - (meanScore + 0.04))));
    const clamped = Math.max(0, Math.min(1, (sig - 0.16) / 0.68));
    const val = Math.round(clamped * 255);
    alpha[i] = kind === 'background' ? 255 - val : val;
  }
  return alpha;
}
