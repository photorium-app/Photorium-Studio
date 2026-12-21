import sharp from './sharpCompat.js';
import { prepareSourceBuffer } from './imageOps.js';

export interface ExtractedGps {
  lat: number | null;
  lon: number | null;
  alt: number | null;
}

export interface SourceMetadataInfo {
  camera: string | null;
  make: string | null;
  model: string | null;
  lens: string | null;
  software: string | null;
  taken: string | null;
  focal: number | null;
  fnum: number | null;
  shutter: number | null;
  iso: number | null;
  artist: string | null;
  copyright: string | null;
  description: string | null;
  gps: ExtractedGps;
  rawExif: Buffer | null;
  rawIcc: Buffer | null;
  rawXmp: string | null;
  width: number | null;
  height: number | null;
}

export interface ExportMetadataOptions {
  stripGps?: boolean;
  includeMetadata?: boolean;
  creator?: string;
  copyright?: string;
  keywords?: string;
  software?: string;
  rawMasterNote?: string;
  source?: SourceMetadataInfo | null;
}

function cleanAscii(v: unknown, maxLen = 240): string {
  return String(v ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatExifDate(val: string | null | undefined): string {
  const s = cleanAscii(val, 40);
  if (/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
  const iso = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(s);
  if (iso) return `${iso[1]}:${iso[2]}:${iso[3]} ${iso[4]}`;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}:${pad(now.getUTCMonth() + 1)}:${pad(now.getUTCDate())} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}`;
}

export function parseTiffExifBuffer(buf: Buffer): Partial<SourceMetadataInfo> {
  const out: Partial<SourceMetadataInfo> = {
    gps: { lat: null, lon: null, alt: null },
  };
  let offset = 0;
  if (buf.length >= 6 && buf.subarray(0, 6).toString('ascii') === 'Exif\0\0') offset = 6;
  const header = buf.subarray(offset);
  if (header.length < 8) return out;
  const endian = header.subarray(0, 2).toString('ascii');
  if (endian !== 'II' && endian !== 'MM') return out;
  const le = endian === 'II';
  const u16 = (pos: number) => (pos >= 0 && pos + 2 <= header.length ? (le ? header.readUInt16LE(pos) : header.readUInt16BE(pos)) : 0);
  const u32 = (pos: number) => (pos >= 0 && pos + 4 <= header.length ? (le ? header.readUInt32LE(pos) : header.readUInt32BE(pos)) : 0);
  const i32 = (pos: number) => (pos >= 0 && pos + 4 <= header.length ? (le ? header.readInt32LE(pos) : header.readInt32BE(pos)) : 0);

  const typeSize = (typ: number) =>
    typ === 1 || typ === 2 || typ === 6 || typ === 7 ? 1
      : typ === 3 || typ === 8 ? 2
      : typ === 4 || typ === 9 || typ === 11 ? 4
      : typ === 5 || typ === 10 || typ === 12 ? 8
      : 0;

  const readVal = (typ: number, cnt: number, valOffPos: number): any => {
    const unit = typeSize(typ);
    if (!unit || cnt <= 0 || cnt > 4096) return null;
    const byteSize = unit * cnt;
    const dataPos = byteSize <= 4 ? valOffPos : u32(valOffPos);
    if (dataPos < 0 || dataPos + byteSize > header.length) return null;
    if (typ === 2) {
      return header.subarray(dataPos, dataPos + cnt).toString('utf8').replace(/\0+$/, '').trim();
    }
    if (typ === 1 || typ === 7) {
      if (cnt === 1) return header[dataPos];
      return header.subarray(dataPos, dataPos + cnt);
    }
    if (typ === 3) return u16(dataPos);
    if (typ === 4) return u32(dataPos);
    if (typ === 5 || typ === 10) {
      if (cnt === 1) {
        const num = typ === 10 ? i32(dataPos) : u32(dataPos);
        const den = typ === 10 ? i32(dataPos + 4) : u32(dataPos + 4);
        return den ? num / den : null;
      }
      const arr: number[] = [];
      for (let k = 0; k < cnt; k++) {
        const num = typ === 10 ? i32(dataPos + k * 8) : u32(dataPos + k * 8);
        const den = typ === 10 ? i32(dataPos + k * 8 + 4) : u32(dataPos + k * 8 + 4);
        arr.push(den ? num / den : 0);
      }
      return arr;
    }
    return null;
  };

  let exifIfdOff = 0;
  let gpsIfdOff = 0;
  let latRef = 'N';
  let lonRef = 'E';
  let altRef = 0;
  let latArr: number[] | null = null;
  let lonArr: number[] | null = null;
  let altVal: number | null = null;

  const readIfd = (ifdPos: number, kind: 'ifd0' | 'exif' | 'gps') => {
    if (ifdPos <= 0 || ifdPos + 2 > header.length) return;
    const n = u16(ifdPos);
    if (n > 250) return;
    for (let i = 0; i < n; i++) {
      const e = ifdPos + 2 + i * 12;
      if (e + 12 > header.length) break;
      const tag = u16(e);
      const typ = u16(e + 2);
      const cnt = u32(e + 4);
      if (kind === 'ifd0') {
        if (tag === 0x010e) out.description = cleanAscii(readVal(typ, cnt, e + 8), 400) || null;
        else if (tag === 0x010f) out.make = cleanAscii(readVal(typ, cnt, e + 8), 80) || null;
        else if (tag === 0x0110) out.model = cleanAscii(readVal(typ, cnt, e + 8), 100) || null;
        else if (tag === 0x0131) out.software = cleanAscii(readVal(typ, cnt, e + 8), 100) || null;
        else if (tag === 0x0132 && !out.taken) {
          const t = cleanAscii(readVal(typ, cnt, e + 8), 32);
          const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/.exec(t);
          if (m) out.taken = `${m[1]}-${m[2]}-${m[3]}T${m[4]}`;
        } else if (tag === 0x013b) out.artist = cleanAscii(readVal(typ, cnt, e + 8), 160) || null;
        else if (tag === 0x8298) out.copyright = cleanAscii(readVal(typ, cnt, e + 8), 240) || null;
        else if (tag === 0x8769) exifIfdOff = Number(readVal(typ, cnt, e + 8) || 0);
        else if (tag === 0x8825) gpsIfdOff = Number(readVal(typ, cnt, e + 8) || 0);
      } else if (kind === 'exif') {
        if (tag === 0xa434) out.lens = cleanAscii(readVal(typ, cnt, e + 8), 120) || null;
        else if (tag === 0x920a) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (Number.isFinite(v) && v > 0) out.focal = v;
        } else if (tag === 0x829d) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (Number.isFinite(v) && v > 0) out.fnum = v;
        } else if (tag === 0x829a) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (Number.isFinite(v) && v > 0) out.shutter = v;
        } else if (tag === 0x8827) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (Number.isFinite(v) && v > 0) out.iso = Math.round(v);
        } else if (tag === 0x9003) {
          const t = cleanAscii(readVal(typ, cnt, e + 8), 32);
          const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})/.exec(t);
          if (m) out.taken = `${m[1]}-${m[2]}-${m[3]}T${m[4]}`;
        }
      } else if (kind === 'gps') {
        if (tag === 0x0001) latRef = String(readVal(typ, cnt, e + 8) || 'N').toUpperCase().startsWith('S') ? 'S' : 'N';
        else if (tag === 0x0002) {
          const v = readVal(typ, cnt, e + 8);
          if (Array.isArray(v) && v.length >= 3) latArr = v;
        } else if (tag === 0x0003) lonRef = String(readVal(typ, cnt, e + 8) || 'E').toUpperCase().startsWith('W') ? 'W' : 'E';
        else if (tag === 0x0004) {
          const v = readVal(typ, cnt, e + 8);
          if (Array.isArray(v) && v.length >= 3) lonArr = v;
        } else if (tag === 0x0005) altRef = Number(readVal(typ, cnt, e + 8) || 0) === 1 ? 1 : 0;
        else if (tag === 0x0006) {
          const v = Number(readVal(typ, cnt, e + 8));
          if (Number.isFinite(v)) altVal = v;
        }
      }
    }
  };

  readIfd(u32(4), 'ifd0');
  if (exifIfdOff > 0) readIfd(exifIfdOff, 'exif');
  if (gpsIfdOff > 0) readIfd(gpsIfdOff, 'gps');

  if (out.make || out.model) {
    const mk = out.make || '';
    const md = out.model || '';
    out.camera = md.toLowerCase().startsWith(mk.toLowerCase()) ? md.trim() : `${mk} ${md}`.trim();
    if (!out.camera) out.camera = null;
  }

  if (latArr && lonArr) {
    const dms = (a: number[]) => Math.abs(a[0] || 0) + Math.abs(a[1] || 0) / 60 + Math.abs(a[2] || 0) / 3600;
    const lat = dms(latArr) * (latRef === 'S' ? -1 : 1);
    const lon = dms(lonArr) * (lonRef === 'W' ? -1 : 1);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      out.gps = {
        lat: Number(lat.toFixed(7)),
        lon: Number(lon.toFixed(7)),
        alt: altVal != null ? Number((altRef === 1 ? -Math.abs(altVal) : Math.abs(altVal)).toFixed(2)) : null,
      };
    }
  } else if (altVal != null) {
    out.gps = {
      lat: null,
      lon: null,
      alt: Number((altRef === 1 ? -Math.abs(altVal) : Math.abs(altVal)).toFixed(2)),
    };
  }
  return out;
}

export async function extractSourceMetadata(rawBuf: Buffer, ext = 'jpg'): Promise<SourceMetadataInfo> {
  const empty: SourceMetadataInfo = {
    camera: null,
    make: null,
    model: null,
    lens: null,
    software: null,
    taken: null,
    focal: null,
    fnum: null,
    shutter: null,
    iso: null,
    artist: null,
    copyright: null,
    description: null,
    gps: { lat: null, lon: null, alt: null },
    rawExif: null,
    rawIcc: null,
    rawXmp: null,
    width: null,
    height: null,
  };
  try {
    const src = await prepareSourceBuffer(rawBuf, ext);
    const meta = await sharp(src, { failOn: 'none' }).metadata();
    empty.width = meta.width || null;
    empty.height = meta.height || null;
    empty.rawIcc = meta.icc ? Buffer.from(meta.icc) : null;
    if (meta.xmp) empty.rawXmp = Buffer.from(meta.xmp).toString('utf8');
    if (meta.exif) {
      empty.rawExif = Buffer.from(meta.exif);
      const parsed = parseTiffExifBuffer(empty.rawExif);
      Object.assign(empty, parsed);
    }
  } catch {
    // non-fatal metadata read fallback
  }
  return empty;
}

function xmlEscape(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatGpsXmp(val: number, posRef: string, negRef: string): string {
  const ref = val < 0 ? negRef : posRef;
  const abs = Math.abs(val);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  return `${deg},${minFloat.toFixed(6)}${ref}`;
}

export function buildXmpPacket(opts: ExportMetadataOptions): string {
  const src = opts.source;
  const stripGps = Boolean(opts.stripGps);
  const software = cleanAscii(opts.software || 'Photorium Studio', 120);
  const creator = cleanAscii(opts.creator || src?.artist || '', 160);
  const copyright = cleanAscii(opts.copyright || src?.copyright || '', 240);
  const keywords = cleanAscii(opts.keywords || src?.description || '', 400);
  const kwList = keywords
    .split(/[,;]+/)
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 32);

  const gps = !stripGps && src?.gps?.lat != null && src?.gps?.lon != null ? src.gps : null;
  const lines: string[] = [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '    <rdf:Description rdf:about=""',
    '      xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    '      xmlns:dc="http://purl.org/dc/elements/1.1/"',
    '      xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"',
    '      xmlns:tiff="http://ns.adobe.com/tiff/1.0/"',
    '      xmlns:exif="http://ns.adobe.com/exif/1.0/"',
    '      xmlns:aux="http://ns.adobe.com/exif/1.0/aux/">',
    `      <xmp:CreatorTool>${xmlEscape(software)}</xmp:CreatorTool>`,
    `      <tiff:Software>${xmlEscape(software)}</tiff:Software>`,
    `      <photoshop:Credit>${xmlEscape(creator || software)}</photoshop:Credit>`,
  ];
  if (opts.rawMasterNote) {
    lines.push(`      <photoshop:Instructions>${xmlEscape(cleanAscii(opts.rawMasterNote, 240))}</photoshop:Instructions>`);
  }
  if (src?.make) lines.push(`      <tiff:Make>${xmlEscape(src.make)}</tiff:Make>`);
  if (src?.model) lines.push(`      <tiff:Model>${xmlEscape(src.model)}</tiff:Model>`);
  if (src?.lens) lines.push(`      <aux:Lens>${xmlEscape(src.lens)}</aux:Lens>`);
  if (src?.taken) lines.push(`      <exif:DateTimeOriginal>${xmlEscape(src.taken)}</exif:DateTimeOriginal>`);
  if (src?.iso) {
    lines.push(`      <exif:ISOSpeedRatings><rdf:Seq><rdf:li>${Math.round(src.iso)}</rdf:li></rdf:Seq></exif:ISOSpeedRatings>`);
  }
  if (src?.fnum) lines.push(`      <exif:FNumber>${Math.round(src.fnum * 100)}/100</exif:FNumber>`);
  if (src?.focal) lines.push(`      <exif:FocalLength>${Math.round(src.focal * 100)}/100</exif:FocalLength>`);
  if (src?.shutter) {
    lines.push(`      <exif:ExposureTime>${Math.round(src.shutter * 1000000)}/1000000</exif:ExposureTime>`);
  }
  if (gps && gps.lat != null && gps.lon != null) {
    lines.push(`      <exif:GPSLatitude>${formatGpsXmp(gps.lat, 'N', 'S')}</exif:GPSLatitude>`);
    lines.push(`      <exif:GPSLongitude>${formatGpsXmp(gps.lon, 'E', 'W')}</exif:GPSLongitude>`);
    if (gps.alt != null) {
      lines.push(`      <exif:GPSAltitude>${Math.round(Math.abs(gps.alt) * 100)}/100</exif:GPSAltitude>`);
      lines.push(`      <exif:GPSAltitudeRef>${gps.alt < 0 ? 1 : 0}</exif:GPSAltitudeRef>`);
    }
  }
  if (creator) {
    lines.push(`      <dc:creator><rdf:Seq><rdf:li>${xmlEscape(creator)}</rdf:li></rdf:Seq></dc:creator>`);
  }
  if (copyright) {
    lines.push(`      <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(copyright)}</rdf:li></rdf:Alt></dc:rights>`);
    lines.push('      <xmpRights:Marked xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/">True</xmpRights:Marked>');
  }
  if (kwList.length) {
    lines.push(`      <dc:subject><rdf:Bag>${kwList.map((k) => `<rdf:li>${xmlEscape(k)}</rdf:li>`).join('')}</rdf:Bag></dc:subject>`);
  }
  if (keywords) {
    lines.push(`      <dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xmlEscape(keywords)}</rdf:li></rdf:Alt></dc:description>`);
  }
  lines.push('    </rdf:Description>', '  </rdf:RDF>', '</x:xmpmeta>', '<?xpacket end="w"?>');
  return lines.join('\n');
}

interface RawIfdEntry {
  tag: number;
  type: 1 | 2 | 3 | 4 | 5;
  count: number;
  inlineOrData: Buffer; // exact raw value bytes
}

function rationalEntry(tag: number, pairs: [number, number][]): RawIfdEntry {
  const b = Buffer.alloc(pairs.length * 8);
  for (let i = 0; i < pairs.length; i++) {
    const num = Math.max(0, Math.round(pairs[i][0])) >>> 0;
    const den = Math.max(1, Math.round(pairs[i][1])) >>> 0;
    b.writeUInt32LE(num, i * 8);
    b.writeUInt32LE(den, i * 8 + 4);
  }
  return { tag, type: 5, count: pairs.length, inlineOrData: b };
}

function asciiEntry(tag: number, str: string): RawIfdEntry {
  const raw = Buffer.from(str + '\0', 'utf8');
  return { tag, type: 2, count: raw.length, inlineOrData: raw };
}

function shortEntry(tag: number, values: number[]): RawIfdEntry {
  const b = Buffer.alloc(values.length * 2);
  for (let i = 0; i < values.length; i++) b.writeUInt16LE(values[i] & 0xffff, i * 2);
  return { tag, type: 3, count: values.length, inlineOrData: b };
}

function longEntry(tag: number, value: number): RawIfdEntry {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(value >>> 0, 0);
  return { tag, type: 4, count: 1, inlineOrData: b };
}

function byteEntry(tag: number, bytes: number[]): RawIfdEntry {
  return { tag, type: 1, count: bytes.length, inlineOrData: Buffer.from(bytes) };
}

function toDmsRationals(degDecimal: number): [number, number][] {
  const abs = Math.abs(degDecimal);
  const d = Math.floor(abs);
  const mFull = (abs - d) * 60;
  const m = Math.floor(mFull);
  const s = Math.round((mFull - m) * 60 * 10000);
  return [
    [d, 1],
    [m, 1],
    [s, 10000],
  ];
}

function serializeIfdBlock(entries: RawIfdEntry[], baseOffset: number): { ifdBuf: Buffer; dataBuf: Buffer } {
  const sorted = [...entries].sort((a, b) => a.tag - b.tag);
  const ifdSize = 2 + sorted.length * 12 + 4;
  const ifdBuf = Buffer.alloc(ifdSize);
  ifdBuf.writeUInt16LE(sorted.length, 0);
  const dataChunks: Buffer[] = [];
  let dataCursor = baseOffset + ifdSize;

  for (let i = 0; i < sorted.length; i++) {
    const e = sorted[i];
    const rowPos = 2 + i * 12;
    ifdBuf.writeUInt16LE(e.tag, rowPos);
    ifdBuf.writeUInt16LE(e.type, rowPos + 2);
    ifdBuf.writeUInt32LE(e.count, rowPos + 4);
    if (e.inlineOrData.length <= 4) {
      e.inlineOrData.copy(ifdBuf, rowPos + 8);
    } else {
      ifdBuf.writeUInt32LE(dataCursor >>> 0, rowPos + 8);
      dataChunks.push(e.inlineOrData);
      dataCursor += e.inlineOrData.length;
      if (e.inlineOrData.length & 1) {
        dataChunks.push(Buffer.from([0]));
        dataCursor += 1;
      }
    }
  }
  ifdBuf.writeUInt32LE(0, 2 + sorted.length * 12);
  return { ifdBuf, dataBuf: Buffer.concat(dataChunks) };
}

export function buildSubIfds(opts: ExportMetadataOptions): {
  ifd0MetaEntries: RawIfdEntry[];
  exifEntries: RawIfdEntry[];
  gpsEntries: RawIfdEntry[];
} {
  const src = opts.source;
  const stripGps = Boolean(opts.stripGps);
  const software = cleanAscii(opts.software || 'Photorium Studio', 120) || 'Photorium Studio';
  const creator = cleanAscii(opts.creator || src?.artist || '', 160);
  const copyright = cleanAscii(opts.copyright || src?.copyright || '', 240);
  const desc = cleanAscii(opts.keywords || opts.rawMasterNote || src?.description || '', 300);

  const ifd0MetaEntries: RawIfdEntry[] = [
    asciiEntry(0x0131, software),
    asciiEntry(0x0132, formatExifDate(src?.taken)),
  ];
  if (desc) ifd0MetaEntries.push(asciiEntry(0x010e, desc));
  if (src?.make) ifd0MetaEntries.push(asciiEntry(0x010f, src.make));
  if (src?.model) ifd0MetaEntries.push(asciiEntry(0x0110, src.model));
  if (creator) ifd0MetaEntries.push(asciiEntry(0x013b, creator));
  if (copyright) ifd0MetaEntries.push(asciiEntry(0x8298, copyright));

  const exifEntries: RawIfdEntry[] = [];
  if (src?.shutter && src.shutter > 0) {
    if (src.shutter < 1) {
      const den = Math.max(1, Math.round(1 / src.shutter));
      exifEntries.push(rationalEntry(0x829a, [[1, den]]));
    } else {
      exifEntries.push(rationalEntry(0x829a, [[Math.round(src.shutter * 100), 100]]));
    }
  }
  if (src?.fnum && src.fnum > 0) {
    exifEntries.push(rationalEntry(0x829d, [[Math.round(src.fnum * 100), 100]]));
  }
  if (src?.iso && src.iso > 0) {
    exifEntries.push(shortEntry(0x8827, [Math.min(65535, Math.round(src.iso))]));
  }
  if (src?.taken) {
    exifEntries.push(asciiEntry(0x9003, formatExifDate(src.taken)));
  }
  if (src?.focal && src.focal > 0) {
    exifEntries.push(rationalEntry(0x920a, [[Math.round(src.focal * 100), 100]]));
  }
  if (src?.lens) {
    exifEntries.push(asciiEntry(0xa434, src.lens));
  }

  const gpsEntries: RawIfdEntry[] = [];
  if (!stripGps && src?.gps && src.gps.lat != null && src.gps.lon != null) {
    gpsEntries.push(byteEntry(0x0000, [2, 3, 0, 0]));
    gpsEntries.push(asciiEntry(0x0001, src.gps.lat < 0 ? 'S' : 'N'));
    gpsEntries.push(rationalEntry(0x0002, toDmsRationals(src.gps.lat)));
    gpsEntries.push(asciiEntry(0x0003, src.gps.lon < 0 ? 'W' : 'E'));
    gpsEntries.push(rationalEntry(0x0004, toDmsRationals(src.gps.lon)));
    if (src.gps.alt != null) {
      gpsEntries.push(byteEntry(0x0005, [src.gps.alt < 0 ? 1 : 0]));
      gpsEntries.push(rationalEntry(0x0006, [[Math.round(Math.abs(src.gps.alt) * 100), 100]]));
    }
  }

  return { ifd0MetaEntries, exifEntries, gpsEntries };
}

/**
 * Builds a complete standalone TIFF-formatted EXIF payload starting with "II*\0"
 * suitable for JPEG APP1 ("Exif\0\0" + out), PNG "eXIf" chunk (direct out), and WebP "EXIF" chunk.
 */
export function buildExifTiffBytes(opts: ExportMetadataOptions): Buffer {
  const { ifd0MetaEntries, exifEntries, gpsEntries } = buildSubIfds(opts);

  const ifd0Entries: RawIfdEntry[] = [...ifd0MetaEntries];
  const hasExif = exifEntries.length > 0;
  const hasGps = gpsEntries.length > 0;

  // Placeholder entries for sub-IFD pointers so serialized sizes match
  if (hasExif) ifd0Entries.push(longEntry(0x8769, 0));
  if (hasGps) ifd0Entries.push(longEntry(0x8825, 0));

  const ifd0Offset = 8;
  const dryIfd0 = serializeIfdBlock(ifd0Entries, ifd0Offset);
  const exifOffset = ifd0Offset + dryIfd0.ifdBuf.length + dryIfd0.dataBuf.length;
  const dryExif = hasExif ? serializeIfdBlock(exifEntries, exifOffset) : { ifdBuf: Buffer.alloc(0), dataBuf: Buffer.alloc(0) };
  const gpsOffset = exifOffset + dryExif.ifdBuf.length + dryExif.dataBuf.length;
  const dryGps = hasGps ? serializeIfdBlock(gpsEntries, gpsOffset) : { ifdBuf: Buffer.alloc(0), dataBuf: Buffer.alloc(0) };

  const patchedIfd0Entries = ifd0Entries.map((e) => {
    if (e.tag === 0x8769) return longEntry(0x8769, exifOffset);
    if (e.tag === 0x8825) return longEntry(0x8825, gpsOffset);
    return e;
  });
  const finalIfd0 = serializeIfdBlock(patchedIfd0Entries, ifd0Offset);

  const hdr = Buffer.alloc(8);
  hdr.write('II', 0, 'ascii');
  hdr.writeUInt16LE(42, 2);
  hdr.writeUInt32LE(ifd0Offset, 4);

  return Buffer.concat([
    hdr,
    finalIfd0.ifdBuf,
    finalIfd0.dataBuf,
    dryExif.ifdBuf,
    dryExif.dataBuf,
    dryGps.ifdBuf,
    dryGps.dataBuf,
  ]);
}

/**
 * Builds an uncompressed 8-bit or 16-bit baseline TIFF image with full sorted IFD0,
 * XMP (Tag 700), ExifIFD (Tag 34665), and optional GPSInfoIFD (Tag 34853).
 */
export function buildTiffWithMetadata(
  rgbBytes: Buffer,
  width: number,
  height: number,
  bitsPerSample: 8 | 16 = 8,
  opts?: ExportMetadataOptions
): Buffer {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const bpp = bitsPerSample === 16 ? 2 : 1;
  const expected = w * h * 3 * bpp;
  if (rgbBytes.length < expected) {
    throw new Error(`TIFF buffer too small: ${rgbBytes.length} < ${expected}`);
  }
  const pixelPayload = rgbBytes.subarray(0, expected);
  const stripOffset = 8;
  const padByte = expected & 1 ? Buffer.from([0]) : Buffer.alloc(0);
  const ifdStart = 8 + expected + padByte.length;

  const xresBuf = Buffer.alloc(8);
  xresBuf.writeUInt32LE(300, 0);
  xresBuf.writeUInt32LE(1, 4);

  const yresBuf = Buffer.alloc(8);
  yresBuf.writeUInt32LE(300, 0);
  yresBuf.writeUInt32LE(1, 4);

  const bpsBuf = Buffer.alloc(6);
  bpsBuf.writeUInt16LE(bitsPerSample, 0);
  bpsBuf.writeUInt16LE(bitsPerSample, 2);
  bpsBuf.writeUInt16LE(bitsPerSample, 4);

  const includeMeta = opts?.includeMetadata !== false;
  const { ifd0MetaEntries, exifEntries, gpsEntries } = includeMeta
    ? buildSubIfds(opts || {})
    : { ifd0MetaEntries: [], exifEntries: [], gpsEntries: [] };
  const xmpXml = includeMeta ? buildXmpPacket(opts || {}) : '';
  const xmpBytes = xmpXml ? Buffer.from(xmpXml, 'utf8') : null;

  const baseEntries: RawIfdEntry[] = [
    longEntry(256, w),
    longEntry(257, h),
    { tag: 258, type: 3, count: 3, inlineOrData: bpsBuf },
    shortEntry(259, [1]),
    shortEntry(262, [2]),
    longEntry(273, stripOffset),
    shortEntry(277, [3]),
    longEntry(278, h),
    longEntry(279, expected),
    { tag: 282, type: 5, count: 1, inlineOrData: xresBuf },
    { tag: 283, type: 5, count: 1, inlineOrData: yresBuf },
    shortEntry(284, [1]),
    shortEntry(296, [2]),
    ...ifd0MetaEntries,
  ];
  if (xmpBytes) {
    baseEntries.push({ tag: 700, type: 1, count: xmpBytes.length, inlineOrData: xmpBytes });
  }
  const hasExif = exifEntries.length > 0;
  const hasGps = gpsEntries.length > 0;
  if (hasExif) baseEntries.push(longEntry(0x8769, 0));
  if (hasGps) baseEntries.push(longEntry(0x8825, 0));

  const dryIfd0 = serializeIfdBlock(baseEntries, ifdStart);
  const exifOffset = ifdStart + dryIfd0.ifdBuf.length + dryIfd0.dataBuf.length;
  const dryExif = hasExif ? serializeIfdBlock(exifEntries, exifOffset) : { ifdBuf: Buffer.alloc(0), dataBuf: Buffer.alloc(0) };
  const gpsOffset = exifOffset + dryExif.ifdBuf.length + dryExif.dataBuf.length;
  const dryGps = hasGps ? serializeIfdBlock(gpsEntries, gpsOffset) : { ifdBuf: Buffer.alloc(0), dataBuf: Buffer.alloc(0) };

  const patched = baseEntries.map((e) => {
    if (e.tag === 0x8769) return longEntry(0x8769, exifOffset);
    if (e.tag === 0x8825) return longEntry(0x8825, gpsOffset);
    return e;
  });
  const finalIfd0 = serializeIfdBlock(patched, ifdStart);

  const hdr = Buffer.alloc(8);
  hdr.write('II', 0, 'ascii');
  hdr.writeUInt16LE(42, 2);
  hdr.writeUInt32LE(ifdStart >>> 0, 4);

  return Buffer.concat([
    hdr,
    pixelPayload,
    padByte,
    finalIfd0.ifdBuf,
    finalIfd0.dataBuf,
    dryExif.ifdBuf,
    dryExif.dataBuf,
    dryGps.ifdBuf,
    dryGps.dataBuf,
  ]);
}

// Injects clean APP1 EXIF & APP1 XMP segments right after JPEG SOI/APP0, replacing stale APP1 metadata
export function injectJpegMetadata(jpegBuf: Buffer, exifTiffBuf: Buffer | null, xmpXml: string | null): Buffer {
  if (jpegBuf.length < 4 || jpegBuf[0] !== 0xff || jpegBuf[1] !== 0xd8) return jpegBuf;

  const segments: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let pos = 2;
  let inserted = false;

  const buildApp1Segments = (): Buffer[] => {
    const list: Buffer[] = [];
    if (exifTiffBuf && exifTiffBuf.length > 8) {
      const prefix = Buffer.from('Exif\0\0', 'ascii');
      const payload = Buffer.concat([prefix, exifTiffBuf]);
      if (payload.length + 2 <= 65535) {
        const hdr = Buffer.alloc(4);
        hdr[0] = 0xff;
        hdr[1] = 0xe1;
        hdr.writeUInt16BE(payload.length + 2, 2);
        list.push(hdr, payload);
      }
    }
    if (xmpXml) {
      const prefix = Buffer.from('http://ns.adobe.com/xap/1.0/\0', 'ascii');
      const xmlBuf = Buffer.from(xmpXml, 'utf8');
      const payload = Buffer.concat([prefix, xmlBuf]);
      if (payload.length + 2 <= 65535) {
        const hdr = Buffer.alloc(4);
        hdr[0] = 0xff;
        hdr[1] = 0xe1;
        hdr.writeUInt16BE(payload.length + 2, 2);
        list.push(hdr, payload);
      }
    }
    return list;
  };

  while (pos < jpegBuf.length) {
    if (jpegBuf[pos] !== 0xff) break;
    const marker = jpegBuf[pos + 1];
    if (marker === 0xda) {
      if (!inserted) {
        segments.push(...buildApp1Segments());
        inserted = true;
      }
      segments.push(jpegBuf.subarray(pos));
      return Buffer.concat(segments);
    }
    if (marker === 0xd9) {
      if (!inserted) {
        segments.push(...buildApp1Segments());
        inserted = true;
      }
      segments.push(jpegBuf.subarray(pos, pos + 2));
      return Buffer.concat(segments);
    }
    if (pos + 4 > jpegBuf.length) break;
    const segLen = jpegBuf.readUInt16BE(pos + 2);
    const nextPos = pos + 2 + segLen;
    if (nextPos > jpegBuf.length || segLen < 2) break;

    // Skip pre-existing APP1 EXIF or XMP segments so ours cleanly replace them
    let skip = false;
    if (marker === 0xe1) {
      const head = jpegBuf.subarray(pos + 4, Math.min(nextPos, pos + 36)).toString('ascii');
      if (head.startsWith('Exif\0\0') || head.startsWith('http://ns.adobe.com/xap/1.0/')) {
        skip = true;
      }
    }
    if (!skip) segments.push(jpegBuf.subarray(pos, nextPos));
    if (marker === 0xe0 && !inserted) {
      segments.push(...buildApp1Segments());
      inserted = true;
    }
    pos = nextPos;
  }

  if (!inserted) segments.push(...buildApp1Segments());
  if (pos < jpegBuf.length) segments.push(jpegBuf.subarray(pos));
  return Buffer.concat(segments);
}

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const tBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([tBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, tBuf, data, crcBuf]);
}

export function injectPngMetadataChunks(pngBuf: Buffer, exifTiffBuf: Buffer | null, xmpXml: string | null): Buffer {
  if (pngBuf.length < 32 || !pngBuf.subarray(0, 8).equals(PNG_SIG)) return pngBuf;
  const outChunks: Buffer[] = [PNG_SIG];
  let pos = 8;
  let injected = false;

  const extraChunks: Buffer[] = [];
  if (exifTiffBuf && exifTiffBuf.length > 8) {
    extraChunks.push(makePngChunk('eXIf', exifTiffBuf));
  }
  if (xmpXml) {
    // iTXt: keyword + \0 + compFlag(0) + compMethod(0) + langTag(\0) + translatedKey(\0) + UTF8 text
    const hdr = Buffer.from('XML:com.adobe.xmp\0\0\0\0\0', 'ascii');
    extraChunks.push(makePngChunk('iTXt', Buffer.concat([hdr, Buffer.from(xmpXml, 'utf8')])));
  }

  while (pos + 12 <= pngBuf.length) {
    const len = pngBuf.readUInt32BE(pos);
    const end = pos + 12 + len;
    if (end > pngBuf.length) break;
    const type = pngBuf.subarray(pos + 4, pos + 8).toString('ascii');
    if (type === 'eXIf') {
      pos = end;
      continue;
    }
    if (type === 'iTXt') {
      const keyPreview = pngBuf.subarray(pos + 8, Math.min(end - 4, pos + 28)).toString('ascii');
      if (keyPreview.startsWith('XML:com.adobe.xmp')) {
        pos = end;
        continue;
      }
    }
    if (type === 'IEND' && !injected) {
      outChunks.push(...extraChunks);
      injected = true;
    }
    outChunks.push(pngBuf.subarray(pos, end));
    pos = end;
  }
  if (!injected) outChunks.push(...extraChunks);
  return Buffer.concat(outChunks);
}

function makeRiffChunk(fourcc: string, payload: Buffer): Buffer {
  const hdr = Buffer.alloc(8);
  hdr.write(fourcc, 0, 'ascii');
  hdr.writeUInt32LE(payload.length, 4);
  return payload.length & 1 ? Buffer.concat([hdr, payload, Buffer.from([0])]) : Buffer.concat([hdr, payload]);
}

export function injectWebpMetadata(
  webpBuf: Buffer,
  exifTiffBuf: Buffer | null,
  xmpXml: string | null,
  width: number,
  height: number
): Buffer {
  if (
    webpBuf.length < 20 ||
    webpBuf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    webpBuf.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return webpBuf;
  }

  const keptChunks: Buffer[] = [];
  let hasVp8x = false;
  let vp8xFlags = 0;
  let hasAlphaChunk = false;
  let hasIccChunk = false;

  let pos = 12;
  while (pos + 8 <= webpBuf.length) {
    const fourcc = webpBuf.subarray(pos, pos + 4).toString('ascii');
    const size = webpBuf.readUInt32LE(pos + 4);
    const paddedSize = size + (size & 1);
    const end = pos + 8 + paddedSize;
    if (end > webpBuf.length) break;
    const payload = webpBuf.subarray(pos + 8, pos + 8 + size);

    if (fourcc === 'EXIF' || fourcc === 'XMP ') {
      pos = end;
      continue;
    }
    if (fourcc === 'VP8X' && payload.length >= 10) {
      hasVp8x = true;
      vp8xFlags = payload.readUInt32LE(0);
    } else {
      if (fourcc === 'ALPH') hasAlphaChunk = true;
      if (fourcc === 'ICCP') hasIccChunk = true;
      keptChunks.push(makeRiffChunk(fourcc, payload));
    }
    pos = end;
  }

  const newChunks: Buffer[] = [];
  if (exifTiffBuf && exifTiffBuf.length > 8) {
    vp8xFlags |= 0x08;
    newChunks.push(makeRiffChunk('EXIF', exifTiffBuf));
  } else {
    vp8xFlags &= ~0x08;
  }
  if (xmpXml) {
    vp8xFlags |= 0x04;
    newChunks.push(makeRiffChunk('XMP ', Buffer.from(xmpXml, 'utf8')));
  } else {
    vp8xFlags &= ~0x04;
  }

  if (hasAlphaChunk) vp8xFlags |= 0x10;
  if (hasIccChunk) vp8xFlags |= 0x20;

  if (hasVp8x || newChunks.length > 0) {
    const vp8xPayload = Buffer.alloc(10);
    vp8xPayload.writeUInt32LE(vp8xFlags >>> 0, 0);
    const wm1 = Math.max(0, Math.min(0xffffff, Math.floor(width) - 1));
    const hm1 = Math.max(0, Math.min(0xffffff, Math.floor(height) - 1));
    vp8xPayload[4] = wm1 & 0xff;
    vp8xPayload[5] = (wm1 >> 8) & 0xff;
    vp8xPayload[6] = (wm1 >> 16) & 0xff;
    vp8xPayload[7] = hm1 & 0xff;
    vp8xPayload[8] = (hm1 >> 8) & 0xff;
    vp8xPayload[9] = (hm1 >> 16) & 0xff;
    keptChunks.unshift(makeRiffChunk('VP8X', vp8xPayload));
  }

  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...keptChunks, ...newChunks]);
  const riffHdr = Buffer.alloc(8);
  riffHdr.write('RIFF', 0, 'ascii');
  riffHdr.writeUInt32LE(body.length, 4);
  return Buffer.concat([riffHdr, body]);
}
