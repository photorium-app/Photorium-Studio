import sharp from './sharpCompat.js';

export interface DngSensorInfo {
  isTiffOrDng: boolean;
  isDng: boolean;
  endian: 'LE' | 'BE';
  width: number;
  height: number;
  bitsPerSample: number;
  samplesPerPixel: number;
  compression: number;
  photometric: number; // 32803 = CFA Bayer, 34892 = LinearRaw, 2 = RGB
  cfaPattern: string;
  blackLevel: number;
  whiteLevel: number;
  wbGains: [number, number, number];
  cameraModel: string;
  decodableRaw: boolean;
  stripOffsets: number[];
  stripByteCounts: number[];
}

function readU16(buf: Buffer, pos: number, le: boolean): number {
  if (pos < 0 || pos + 2 > buf.length) return 0;
  return le ? buf.readUInt16LE(pos) : buf.readUInt16BE(pos);
}

function readU32(buf: Buffer, pos: number, le: boolean): number {
  if (pos < 0 || pos + 4 > buf.length) return 0;
  return le ? buf.readUInt32LE(pos) : buf.readUInt32BE(pos);
}

function readTagNumbers(buf: Buffer, typ: number, cnt: number, valOffPos: number, le: boolean): number[] {
  const unitSize =
    typ === 1 || typ === 2 || typ === 6 || typ === 7 ? 1 :
    typ === 3 || typ === 8 ? 2 :
    typ === 4 || typ === 9 || typ === 11 ? 4 :
    typ === 5 || typ === 10 || typ === 12 ? 8 : 0;
  if (!unitSize || cnt <= 0 || cnt > 65536) return [];
  const totalBytes = unitSize * cnt;
  const dataPos = totalBytes <= 4 ? valOffPos : readU32(buf, valOffPos, le);
  if (dataPos < 0 || dataPos + totalBytes > buf.length) return [];

  const out: number[] = [];
  for (let i = 0; i < cnt; i++) {
    const p = dataPos + i * unitSize;
    if (typ === 1 || typ === 7) out.push(buf[p]);
    else if (typ === 3) out.push(readU16(buf, p, le));
    else if (typ === 4 || typ === 13) out.push(readU32(buf, p, le));
    else if (typ === 5) {
      const n = readU32(buf, p, le);
      const d = readU32(buf, p + 4, le);
      out.push(d ? n / d : 0);
    } else if (typ === 10) {
      const n = le ? buf.readInt32LE(p) : buf.readInt32BE(p);
      const d = le ? buf.readInt32LE(p + 4) : buf.readInt32BE(p + 4);
      out.push(d ? n / d : 0);
    } else if (typ === 11) {
      out.push(le ? buf.readFloatLE(p) : buf.readFloatBE(p));
    }
  }
  return out;
}

function readTagAscii(buf: Buffer, typ: number, cnt: number, valOffPos: number, le: boolean): string {
  if (typ !== 2 || cnt <= 0 || cnt > 1024) return '';
  const dataPos = cnt <= 4 ? valOffPos : readU32(buf, valOffPos, le);
  if (dataPos < 0 || dataPos + cnt > buf.length) return '';
  return buf.subarray(dataPos, dataPos + cnt).toString('utf8').replace(/\0+$/, '').trim();
}

function cfaBytesToPattern(bytes: number[]): string {
  if (bytes.length < 4) return 'RGGB';
  const map = ['R', 'G', 'B'];
  return bytes.slice(0, 4).map((b) => map[b] || 'G').join('');
}

export function inspectDngBuffer(buf: Buffer): DngSensorInfo | null {
  if (!buf || buf.length < 16) return null;
  const sig = buf.subarray(0, 2).toString('ascii');
  if (sig !== 'II' && sig !== 'MM') return null;
  const le = sig === 'II';
  const magic = readU16(buf, 2, le);
  if (magic !== 42) return null;

  let isDng = false;
  let cameraModel = '';
  let rootBlack = 0;
  let rootWhite = 0;
  let rootWb: [number, number, number] = [1, 1, 1];

  interface ParsedIfd {
    width: number;
    height: number;
    bitsPerSample: number;
    samplesPerPixel: number;
    compression: number;
    photometric: number;
    cfaPattern: string;
    blackLevel: number;
    whiteLevel: number;
    stripOffsets: number[];
    stripByteCounts: number[];
    subIfds: number[];
  }

  const visited = new Set<number>();
  const allIfds: ParsedIfd[] = [];

  const parseIfd = (pos: number): ParsedIfd | null => {
    if (pos <= 0 || pos + 2 > buf.length || visited.has(pos)) return null;
    visited.add(pos);
    const count = readU16(buf, pos, le);
    if (count <= 0 || count > 512) return null;

    const info: ParsedIfd = {
      width: 0,
      height: 0,
      bitsPerSample: 8,
      samplesPerPixel: 1,
      compression: 1,
      photometric: 0,
      cfaPattern: 'RGGB',
      blackLevel: 0,
      whiteLevel: 0,
      stripOffsets: [],
      stripByteCounts: [],
      subIfds: [],
    };

    for (let i = 0; i < count; i++) {
      const e = pos + 2 + i * 12;
      if (e + 12 > buf.length) break;
      const tag = readU16(buf, e, le);
      const typ = readU16(buf, e + 2, le);
      const cnt = readU32(buf, e + 4, le);
      const valOff = e + 8;

      if (tag === 0x0100) info.width = readTagNumbers(buf, typ, cnt, valOff, le)[0] || 0;
      else if (tag === 0x0101) info.height = readTagNumbers(buf, typ, cnt, valOff, le)[0] || 0;
      else if (tag === 0x0102) {
        const bps = readTagNumbers(buf, typ, cnt, valOff, le);
        if (bps.length) info.bitsPerSample = bps[0];
      } else if (tag === 0x0103) info.compression = readTagNumbers(buf, typ, cnt, valOff, le)[0] || 1;
      else if (tag === 0x0106) info.photometric = readTagNumbers(buf, typ, cnt, valOff, le)[0] || 0;
      else if (tag === 0x0111) info.stripOffsets = readTagNumbers(buf, typ, cnt, valOff, le);
      else if (tag === 0x0115) info.samplesPerPixel = readTagNumbers(buf, typ, cnt, valOff, le)[0] || 1;
      else if (tag === 0x0117) info.stripByteCounts = readTagNumbers(buf, typ, cnt, valOff, le);
      else if (tag === 0x014a) info.subIfds = readTagNumbers(buf, typ, cnt, valOff, le);
      else if (tag === 0x828e) info.cfaPattern = cfaBytesToPattern(readTagNumbers(buf, typ, cnt, valOff, le));
      else if (tag === 0xc612) isDng = true;
      else if (tag === 0xc614) cameraModel = readTagAscii(buf, typ, cnt, valOff, le) || cameraModel;
      else if (tag === 0x0110 && !cameraModel) cameraModel = readTagAscii(buf, typ, cnt, valOff, le);
      else if (tag === 0xc61a) {
        const bl = readTagNumbers(buf, typ, cnt, valOff, le);
        if (bl.length) {
          info.blackLevel = bl[0];
          rootBlack = bl[0];
        }
      } else if (tag === 0xc61d) {
        const wl = readTagNumbers(buf, typ, cnt, valOff, le);
        if (wl.length) {
          info.whiteLevel = wl[0];
          rootWhite = wl[0];
        }
      } else if (tag === 0xc628) {
        const neutral = readTagNumbers(buf, typ, cnt, valOff, le);
        if (neutral.length >= 3 && neutral[0] > 0 && neutral[1] > 0 && neutral[2] > 0) {
          const g = neutral[1];
          rootWb = [g / neutral[0], 1, g / neutral[2]];
        }
      }
    }

    allIfds.push(info);
    for (const sub of info.subIfds) parseIfd(sub);
    const nextOff = readU32(buf, pos + 2 + count * 12, le);
    if (nextOff > 0) parseIfd(nextOff);
    return info;
  };

  parseIfd(readU32(buf, 4, le));
  if (!allIfds.length) return null;

  // Prefer largest CFA (32803) or LinearRaw (34892) IFD first, otherwise largest RGB IFD
  const ranked = [...allIfds]
    .filter((f) => f.width > 0 && f.height > 0 && f.stripOffsets.length > 0)
    .sort((a, b) => {
      const aRaw = a.photometric === 32803 || a.photometric === 34892 ? 1 : 0;
      const bRaw = b.photometric === 32803 || b.photometric === 34892 ? 1 : 0;
      if (aRaw !== bRaw) return bRaw - aRaw;
      return b.width * b.height - a.width * a.height;
    });

  const best = ranked[0] || allIfds[0];
  const blackLevel = best.blackLevel || rootBlack || 0;
  const maxDefault = (1 << Math.min(16, Math.max(8, best.bitsPerSample))) - 1;
  const whiteLevel = best.whiteLevel || rootWhite || maxDefault;

  const supportedBps = best.bitsPerSample === 8 || best.bitsPerSample === 12 || best.bitsPerSample === 14 || best.bitsPerSample === 16;
  const isCfa = best.photometric === 32803 && best.samplesPerPixel === 1;
  const isLinearRgb = (best.photometric === 34892 || best.photometric === 2) && best.samplesPerPixel === 3;
  const decodableRaw =
    best.compression === 1 &&
    supportedBps &&
    (isCfa || isLinearRgb) &&
    best.width >= 4 &&
    best.height >= 4 &&
    best.width * best.height <= 48_000_000 &&
    best.stripOffsets.length > 0;

  return {
    isTiffOrDng: true,
    isDng: isDng || best.photometric === 32803 || best.photometric === 34892,
    endian: le ? 'LE' : 'BE',
    width: best.width,
    height: best.height,
    bitsPerSample: best.bitsPerSample,
    samplesPerPixel: best.samplesPerPixel,
    compression: best.compression,
    photometric: best.photometric,
    cfaPattern: best.cfaPattern,
    blackLevel,
    whiteLevel,
    wbGains: rootWb,
    cameraModel,
    decodableRaw,
    stripOffsets: best.stripOffsets,
    stripByteCounts: best.stripByteCounts,
  };
}

function linToSrgbByte(lin: number): number {
  const a = Math.max(0, Math.min(1, lin));
  const s = a <= 0.0031308 ? a * 12.92 : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
}

function unpackSamples(raw: Buffer, totalSamples: number, bps: number, le: boolean): Float32Array {
  const out = new Float32Array(totalSamples);
  if (bps === 16) {
    for (let i = 0; i < totalSamples && i * 2 + 1 < raw.length; i++) {
      out[i] = le ? raw.readUInt16LE(i * 2) : raw.readUInt16BE(i * 2);
    }
  } else if (bps === 14) {
    // 14-bit packed TIFF/DNG (7 bytes = 4 samples MSB-first big-endian packing) or 16-bit aligned
    if (raw.length >= totalSamples * 2) {
      for (let i = 0; i < totalSamples; i++) {
        out[i] = (le ? raw.readUInt16LE(i * 2) : raw.readUInt16BE(i * 2)) & 0x3fff;
      }
    } else {
      let bitPos = 0;
      for (let i = 0; i < totalSamples; i++) {
        const byteIdx = bitPos >> 3;
        const bitOff = bitPos & 7;
        const b0 = raw[byteIdx] || 0;
        const b1 = raw[byteIdx + 1] || 0;
        const b2 = raw[byteIdx + 2] || 0;
        const v24 = (b0 << 16) | (b1 << 8) | b2;
        out[i] = (v24 >> (24 - bitOff - 14)) & 0x3fff;
        bitPos += 14;
      }
    }
  } else if (bps === 12) {
    let bitPos = 0;
    for (let i = 0; i < totalSamples; i++) {
      const byteIdx = bitPos >> 3;
      const bitOff = bitPos & 7;
      const b0 = raw[byteIdx] || 0;
      const b1 = raw[byteIdx + 1] || 0;
      const b2 = raw[byteIdx + 2] || 0;
      const v24 = (b0 << 16) | (b1 << 8) | b2;
      out[i] = (v24 >> (24 - bitOff - 12)) & 0x0fff;
      bitPos += 12;
    }
  } else {
    for (let i = 0; i < totalSamples && i < raw.length; i++) out[i] = raw[i];
  }
  return out;
}

/**
 * Decode an uncompressed Bayer CFA or Linear RGB DNG buffer to full-color sRGB RGB bytes.
 * Returns null cleanly for compressed MakerNotes / Lossless-JPEG DNGs so embedded JPEG fallback runs.
 */
export async function decodeUncompressedDngToSrgbRgb(
  buf: Buffer,
  maxEdge = 0,
  opts: { highlightRecovery?: number; exposureCompStops?: number } = {}
): Promise<{ rgb: Buffer; width: number; height: number; info: DngSensorInfo } | null> {
  const info = inspectDngBuffer(buf);
  if (!info || !info.decodableRaw) return null;

  const chunks: Buffer[] = [];
  for (let i = 0; i < info.stripOffsets.length; i++) {
    const off = info.stripOffsets[i];
    const len = info.stripByteCounts[i] || Math.ceil((info.width * info.height * info.samplesPerPixel * info.bitsPerSample) / 8);
    if (off < 0 || off >= buf.length) return null;
    chunks.push(buf.subarray(off, Math.min(buf.length, off + len)));
  }
  const combined = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
  const w = info.width;
  const h = info.height;
  const totalPx = w * h;
  const expectedSamples = totalPx * info.samplesPerPixel;
  const samples = unpackSamples(combined, expectedSamples, info.bitsPerSample, info.endian === 'LE');

  const black = info.blackLevel;
  const range = Math.max(1, info.whiteLevel - black);
  const [wbR, wbG, wbB] = info.wbGains;
  const expMult = Math.pow(2, opts.exposureCompStops ?? 0);
  const hlRec = Math.max(0, Math.min(1, opts.highlightRecovery ?? 0.8));

  const outRgb = Buffer.allocUnsafe(totalPx * 3);

  if (info.samplesPerPixel === 3) {
    for (let i = 0; i < totalPx; i++) {
      let r = Math.max(0, (samples[i * 3] - black) / range) * wbR * expMult;
      let g = Math.max(0, (samples[i * 3 + 1] - black) / range) * wbG * expMult;
      let b = Math.max(0, (samples[i * 3 + 2] - black) / range) * wbB * expMult;
      if (hlRec > 0 && (r > 1 || g > 1 || b > 1)) {
        const mx = Math.max(r, g, b);
        const soft = 1 - Math.exp(-mx * (1.2 + hlRec));
        const sc = soft / Math.max(1e-5, mx);
        r *= sc; g *= sc; b *= sc;
      }
      outRgb[i * 3] = linToSrgbByte(r);
      outRgb[i * 3 + 1] = linToSrgbByte(g);
      outRgb[i * 3 + 2] = linToSrgbByte(b);
    }
  } else {
    // Normalize Bayer CFA plane
    const norm = new Float32Array(totalPx);
    for (let i = 0; i < totalPx; i++) {
      norm[i] = Math.max(0, (samples[i] - black) / range);
    }
    const pat = info.cfaPattern.length === 4 ? info.cfaPattern : 'RGGB';
    const chAt = (x: number, y: number): string => pat[((y & 1) << 1) | (x & 1)];
    const px = (x: number, y: number) => {
      const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
      const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
      return norm[cy * w + cx];
    };
    const green = new Float32Array(totalPx);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (chAt(x, y) === 'G') {
          green[p] = norm[p];
        } else {
          const l = px(x - 1, y);
          const r = px(x + 1, y);
          const u = px(x, y - 1);
          const d = px(x, y + 1);
          const dh = Math.abs(l - r);
          const dv = Math.abs(u - d);
          green[p] = dh < dv ? (l + r) * 0.5 : dv < dh ? (u + d) * 0.5 : (l + r + u + d) * 0.25;
        }
      }
    }
    const grAt = (x: number, y: number) => {
      const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
      const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
      return green[cy * w + cx];
    };

    for (let y = 0; y < h; y++) {
      const rowHasR = chAt(0, y) === 'R' || chAt(1, y) === 'R';
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const ch = chAt(x, y);
        const g = green[p];
        let r = 0;
        let b = 0;
        if (ch === 'R') {
          r = norm[p];
          b = Math.max(0, g + ((px(x - 1, y - 1) - grAt(x - 1, y - 1)) + (px(x + 1, y - 1) - grAt(x + 1, y - 1)) + (px(x - 1, y + 1) - grAt(x - 1, y + 1)) + (px(x + 1, y + 1) - grAt(x + 1, y + 1))) * 0.25);
        } else if (ch === 'B') {
          b = norm[p];
          r = Math.max(0, g + ((px(x - 1, y - 1) - grAt(x - 1, y - 1)) + (px(x + 1, y - 1) - grAt(x + 1, y - 1)) + (px(x - 1, y + 1) - grAt(x - 1, y + 1)) + (px(x + 1, y + 1) - grAt(x + 1, y + 1))) * 0.25);
        } else if (rowHasR) {
          r = Math.max(0, g + ((px(x - 1, y) - grAt(x - 1, y)) + (px(x + 1, y) - grAt(x + 1, y))) * 0.5);
          b = Math.max(0, g + ((px(x, y - 1) - grAt(x, y - 1)) + (px(x, y + 1) - grAt(x, y + 1))) * 0.5);
        } else {
          b = Math.max(0, g + ((px(x - 1, y) - grAt(x - 1, y)) + (px(x + 1, y) - grAt(x + 1, y))) * 0.5);
          r = Math.max(0, g + ((px(x, y - 1) - grAt(x, y - 1)) + (px(x, y + 1) - grAt(x, y + 1))) * 0.5);
        }

        let lr = r * wbR * expMult;
        let lg = g * wbG * expMult;
        let lb = b * wbB * expMult;
        if (hlRec > 0 && (lr > 1 || lg > 1 || lb > 1)) {
          const mx = Math.max(lr, lg, lb);
          const comp = 1 + (mx - 1) * (1 - hlRec * 0.72);
          const sc = comp / Math.max(1e-5, mx);
          lr *= sc; lg *= sc; lb *= sc;
        }
        outRgb[p * 3] = linToSrgbByte(lr);
        outRgb[p * 3 + 1] = linToSrgbByte(lg);
        outRgb[p * 3 + 2] = linToSrgbByte(lb);
      }
    }
  }

  if (maxEdge > 0 && Math.max(w, h) > maxEdge) {
    const resized = await sharp(outRgb, { raw: { width: w, height: h, channels: 3 } })
      .resize(maxEdge, maxEdge, { fit: 'inside', withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { rgb: resized.data, width: resized.info.width, height: resized.info.height, info };
  }

  return { rgb: outRgb, width: w, height: h, info };
}
