import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { ZipArchive } from 'archiver';
import type Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { db, getPhotoRow, type PhotoRow } from './db.js';
import { openSqliteDatabase } from './sqliteAdapter.js';
import { addPhotoToLibrary } from './imageOps.js';

const HSL_BANDS = ['Red', 'Orange', 'Yellow', 'Green', 'Aqua', 'Blue', 'Purple', 'Magenta'] as const;

const PROFILE_TO_LRC: Record<string, string> = {
  standard: 'Adobe Color',
  portrait: 'Adobe Portrait',
  vivid: 'Adobe Vivid',
  landscape: 'Adobe Landscape',
  flat: 'Adobe Neutral',
  mono: 'Adobe Monochrome',
};

const LRC_TO_PROFILE: Record<string, string> = {
  'adobe color': 'standard',
  'adobe standard': 'standard',
  'camera standard': 'standard',
  'adobe portrait': 'portrait',
  'camera portrait': 'portrait',
  'adobe vivid': 'vivid',
  'camera vivid': 'vivid',
  'adobe landscape': 'landscape',
  'camera landscape': 'landscape',
  'adobe neutral': 'flat',
  'camera neutral': 'flat',
  'adobe monochrome': 'mono',
  'camera monochrome': 'mono',
  'b&w': 'mono',
};

const LABEL_TO_XMP: Record<string, string> = {
  red: 'Red',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024, files: 50 },
});

function maybeMultipartOrRaw(req: Request, res: Response, next: NextFunction): void {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    upload.any()(req, res, next);
  } else if (ct.includes('application/json')) {
    next();
  } else {
    express.raw({ type: '*/*', limit: '100mb' })(req, res, next);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function xmlEsc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function xmlAttr(v: unknown): string {
  return xmlEsc(v).replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function xmlUnesc(v: string): string {
  return v
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function formatGpsXmp(deg: number, isLat: boolean): string {
  const a = Math.abs(Number(deg));
  const d = Math.floor(a);
  const m = (a - d) * 60;
  const hemi = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'W';
  return `${d},${m.toFixed(6)}${hemi}`;
}

function parseGpsXmp(val?: string | null): number | null {
  if (!val) return null;
  const s = val.trim();
  const direct = Number(s);
  if (Number.isFinite(direct) && /^-?\d+(\.\d+)?$/.test(s)) return direct;
  const m = /^(-?\d+(?:\.\d+)?)\s*[,°\s]\s*(\d+(?:\.\d+)?)(?:\s*[,°'\s]\s*(\d+(?:\.\d+)?))?\s*([NSEW])?$/i.exec(s);
  if (!m) return null;
  const d = Math.abs(parseFloat(m[1]));
  const mn = parseFloat(m[2] || '0');
  const sc = parseFloat(m[3] || '0');
  const hemi = (m[4] || '').toUpperCase();
  let dec = d + mn / 60 + sc / 3600;
  if (hemi === 'S' || hemi === 'W' || parseFloat(m[1]) < 0) dec = -Math.abs(dec);
  return Math.round(dec * 1e6) / 1e6;
}

function safeEdit(editVal: any): { V: Record<string, any>; pts: number[][]; masks: any[]; layers: any[] } {
  let obj: any = {};
  if (typeof editVal === 'string' && editVal.trim()) {
    try {
      obj = JSON.parse(editVal);
    } catch {
      obj = {};
    }
  } else if (editVal && typeof editVal === 'object') {
    obj = editVal;
  }
  const V = { ...(obj.V && typeof obj.V === 'object' ? obj.V : obj) };
  const pts = Array.isArray(obj.pts) && obj.pts.length >= 2 ? obj.pts : [[0, 0], [1, 1]];
  return {
    V,
    pts,
    masks: Array.isArray(obj.masks) ? obj.masks : [],
    layers: Array.isArray(obj.layers) ? obj.layers : [],
  };
}

function curveSeq(pts: number[][], tagName: string): string {
  const valid = Array.isArray(pts) && pts.length >= 2 ? pts : [[0, 0], [1, 1]];
  const lines = valid.map((p) => {
    const ix = Math.round(clamp(Number(p[0]) || 0, 0, 1) * 255);
    const iy = Math.round(clamp(Number(p[1]) || 0, 0, 1) * 255);
    return `     <rdf:li>${ix}, ${iy}</rdf:li>`;
  });
  return `   <${tagName}>\n    <rdf:Seq>\n${lines.join('\n')}\n    </rdf:Seq>\n   </${tagName}>`;
}

export function generateLrcXmpSidecar(photo: Record<string, any>, mode: 'sidecar' | 'preset' = 'sidecar', presetName = ''): string {
  const parsed = safeEdit(photo.edit);
  const V = parsed.V;
  const lrc = V.lrc && typeof V.lrc === 'object' ? V.lrc : {};

  const nv = (k: string, d = 0): number => {
    const n = Number(V[k]);
    return Number.isFinite(n) ? n : d;
  };
  const nl = (k: string, d = 0): number => {
    const n = Number(lrc[k]);
    return Number.isFinite(n) ? n : d;
  };

  const camProfile = PROFILE_TO_LRC[String(lrc.profile || 'standard')] || 'Adobe Color';
  const stemName = String(photo.filename || '').replace(/\.[^.]+$/, '');
  const pname = (presetName || (photo.filename ? `Photorium - ${stemName}` : 'Photorium LrC 2026 Look')).slice(0, 90);
  const uuid = crypto.createHash('md5').update(`${pname}:${Date.now()}:${photo.id || 0}`).digest('hex').toUpperCase();

  const hasCrop = nv('cl') > 0.001 || nv('cr') > 0.001 || nv('ct') > 0.001 || nv('cb') > 0.001 || Math.abs(nv('an')) > 0.01;

  const crsAttrs: string[] = [
    'crs:Version="17.0"',
    'crs:ProcessVersion="11.0"',
    mode === 'preset' ? 'crs:PresetType="Normal"' : '',
    mode === 'preset' ? `crs:UUID="${uuid}"` : '',
    mode === 'preset' ? 'crs:SupportsAmount="True"' : '',
    mode === 'preset' ? 'crs:SupportsColor="True"' : '',
    mode === 'preset' ? 'crs:SupportsMonochrome="True"' : '',
    `crs:CameraProfile="${xmlAttr(camProfile)}"`,
    'crs:WhiteBalance="Custom"',
    `crs:IncrementalTemperature="${Math.round(clamp(nv('te') * 100, -100, 100))}"`,
    `crs:IncrementalTint="${Math.round(clamp(nv('ti') * 150, -150, 150))}"`,
    `crs:Tint="${Math.round(clamp(nv('ti') * 150, -150, 150))}"`,
    `crs:Exposure2012="${nv('ex').toFixed(2)}"`,
    `crs:Contrast2012="${Math.round(nv('co') * 100)}"`,
    `crs:Highlights2012="${Math.round(nv('hi') * 100)}"`,
    `crs:Shadows2012="${Math.round(nv('sh') * 100)}"`,
    `crs:Whites2012="${Math.round(nv('wh') * 100)}"`,
    `crs:Blacks2012="${Math.round(nv('bl') * 100)}"`,
    `crs:Texture="${Math.round(nv('tx') * 100)}"`,
    `crs:Clarity2012="${Math.round(nv('cy') * 100)}"`,
    `crs:Dehaze="${Math.round(nv('dh') * 100)}"`,
    `crs:Vibrance="${Math.round(nv('vi') * 100)}"`,
    `crs:Saturation="${Math.round(nv('sa') * 100)}"`,
    `crs:Sharpness="${Math.round(clamp(nv('sp') * 150, 0, 150))}"`,
    `crs:LuminanceSmoothing="${Math.round(clamp(nv('dl') * 100, 0, 100))}"`,
    `crs:ColorNoiseReduction="${Math.round(clamp(nv('dc') * 100, 0, 100))}"`,
    `crs:PostCropVignetteAmount="${Math.round(nv('vg') * 100)}"`,
    `crs:GrainAmount="${Math.round(clamp(nv('gr') * 100, 0, 100))}"`,
    `crs:PerspectiveVertical="${Math.round(nv('vt') * 100)}"`,
    `crs:PerspectiveHorizontal="${Math.round(nv('hz') * 100)}"`,
    `crs:LensManualDistortionAmount="${Math.round(nv('dsx') * 100)}"`,
    `crs:AutoLateralCA="${Math.abs(nv('ca')) > 0.01 ? 1 : 0}"`,
    `crs:DefringePurpleAmount="${Math.round(Math.abs(nv('ca')) * 20)}"`,
    `crs:ShadowTint="${Math.round(nl('cal_st') * 100)}"`,
    `crs:RedHue="${Math.round(nl('cal_rh') * 100)}"`,
    `crs:RedSaturation="${Math.round(nl('cal_rs') * 100)}"`,
    `crs:GreenHue="${Math.round(nl('cal_gh') * 100)}"`,
    `crs:GreenSaturation="${Math.round(nl('cal_gs') * 100)}"`,
    `crs:BlueHue="${Math.round(nl('cal_bh') * 100)}"`,
    `crs:BlueSaturation="${Math.round(nl('cal_bs') * 100)}"`,
    `crs:ColorGradeShadowHue="${Math.round(nl('cg_sh_h'))}"`,
    `crs:ColorGradeShadowSat="${Math.round(nl('cg_sh_s'))}"`,
    `crs:ColorGradeShadowLum="${Math.round(nl('cg_sh_l'))}"`,
    `crs:ColorGradeMidtoneHue="${Math.round(nl('cg_md_h'))}"`,
    `crs:ColorGradeMidtoneSat="${Math.round(nl('cg_md_s'))}"`,
    `crs:ColorGradeMidtoneLum="${Math.round(nl('cg_md_l'))}"`,
    `crs:ColorGradeHighlightHue="${Math.round(nl('cg_hi_h'))}"`,
    `crs:ColorGradeHighlightSat="${Math.round(nl('cg_hi_s'))}"`,
    `crs:ColorGradeHighlightLum="${Math.round(nl('cg_hi_l'))}"`,
    `crs:ColorGradeGlobalHue="${Math.round(nl('cg_gl_h'))}"`,
    `crs:ColorGradeGlobalSat="${Math.round(nl('cg_gl_s'))}"`,
    `crs:ColorGradeGlobalLum="${Math.round(nl('cg_gl_l'))}"`,
    `crs:ColorGradeBlending="${Math.round(nl('cg_blnd', 50))}"`,
    `crs:ColorGradeBalance="${Math.round(nl('cg_bal'))}"`,
    `crs:ParametricShadows="${Math.round(nl('p_sh'))}"`,
    `crs:ParametricDarks="${Math.round(nl('p_dk'))}"`,
    `crs:ParametricLights="${Math.round(nl('p_lt'))}"`,
    `crs:ParametricHighlights="${Math.round(nl('p_hi'))}"`,
    `crs:PostCropVignetteMidpoint="${Math.round(nl('vg_mid', 50))}"`,
    `crs:PostCropVignetteRoundness="${Math.round(nl('vg_rnd'))}"`,
    `crs:PostCropVignetteFeather="${Math.round(nl('vg_fth', 50))}"`,
    `crs:GrainSize="${Math.round(nl('grain_sz', 25))}"`,
    `crs:GrainRoughness="${Math.round(nl('grain_rg', 50))}"`,
    `crs:PerspectiveAspect="${Math.round(nl('tr_asp'))}"`,
    `crs:PerspectiveScale="${Math.round(100 + nl('tr_scl'))}"`,
    `crs:PerspectiveX="${nl('tr_x').toFixed(1)}"`,
    `crs:PerspectiveY="${nl('tr_y').toFixed(1)}"`,
    `crs:HDREditMode="${nl('hdr_on') ? 1 : 0}"`,
    `sg:FilmHalation="${Math.round(nl('halation'))}"`,
    'crs:HasSettings="True"',
  ].filter(Boolean);

  if (mode === 'sidecar') {
    crsAttrs.push(
      `crs:HasCrop="${hasCrop ? 'True' : 'False'}"`,
      `crs:CropLeft="${clamp(nv('cl'), 0, 0.49).toFixed(6)}"`,
      `crs:CropRight="${clamp(1 - nv('cr'), 0.51, 1).toFixed(6)}"`,
      `crs:CropTop="${clamp(nv('ct'), 0, 0.49).toFixed(6)}"`,
      `crs:CropBottom="${clamp(1 - nv('cb'), 0.51, 1).toFixed(6)}"`,
      `crs:CropAngle="${nv('an').toFixed(3)}"`
    );
  }
  HSL_BANDS.forEach((band, i) => {
    crsAttrs.push(
      `crs:HueAdjustment${band}="${Math.round(nv(`h${i}`) * 100)}"`,
      `crs:SaturationAdjustment${band}="${Math.round(nv(`s${i}`) * 100)}"`,
      `crs:LuminanceAdjustment${band}="${Math.round(nv(`l${i}`) * 100)}"`
    );
  });

  const sidecarAttrs: string[] = [];
  if (mode === 'sidecar') {
    sidecarAttrs.push(`xmp:Rating="${clamp(Math.round(Number(photo.rating || 0)), 0, 5)}"`);
    const lbl = LABEL_TO_XMP[String(photo.color_label || '').toLowerCase()];
    if (lbl) sidecarAttrs.push(`xmp:Label="${lbl}"`);
    sidecarAttrs.push('xmp:CreatorTool="Photorium Studio (Lightroom Classic 2026 Bridge)"');
    if (photo.gps_lat != null && photo.gps_lon != null) {
      sidecarAttrs.push('exif:GPSVersionID="2.2.0.0"');
      sidecarAttrs.push(`exif:GPSLatitude="${formatGpsXmp(Number(photo.gps_lat), true)}"`);
      sidecarAttrs.push(`exif:GPSLongitude="${formatGpsXmp(Number(photo.gps_lon), false)}"`);
    }
    if (photo.flag && photo.flag !== 'none') sidecarAttrs.push(`sg:PickFlag="${xmlAttr(photo.flag)}"`);
    if (photo.gps_place) sidecarAttrs.push(`photoshop:City="${xmlAttr(photo.gps_place)}"`);
  }

  sidecarAttrs.push(
    `sg:EditJson="${xmlAttr(JSON.stringify({ V, pts: parsed.pts, masks: parsed.masks, layers: parsed.layers }))}"`
  );

  const elements: string[] = [];
  if (mode === 'preset') {
    elements.push(
      `   <crs:Name>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${xmlEsc(pname)}</rdf:li>\n    </rdf:Alt>\n   </crs:Name>`,
      '   <crs:Group>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">Photorium Presets</rdf:li>\n    </rdf:Alt>\n   </crs:Group>'
    );
  } else {
    const kws = String(photo.keywords || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (kws.length) {
      const li = kws.map((k) => `     <rdf:li>${xmlEsc(k)}</rdf:li>`).join('\n');
      elements.push(`   <dc:subject>\n    <rdf:Bag>\n${li}\n    </rdf:Bag>\n   </dc:subject>`);
    }
    if (photo.iptc_title) {
      elements.push(`   <dc:title>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${xmlEsc(photo.iptc_title)}</rdf:li>\n    </rdf:Alt>\n   </dc:title>`);
    }
    if (photo.iptc_caption) {
      elements.push(`   <dc:description>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${xmlEsc(photo.iptc_caption)}</rdf:li>\n    </rdf:Alt>\n   </dc:description>`);
    }
    if (photo.iptc_creator) {
      elements.push(`   <dc:creator>\n    <rdf:Seq>\n     <rdf:li>${xmlEsc(photo.iptc_creator)}</rdf:li>\n    </rdf:Seq>\n   </dc:creator>`);
    }
    if (photo.iptc_copyright) {
      elements.push(`   <dc:rights>\n    <rdf:Alt>\n     <rdf:li xml:lang="x-default">${xmlEsc(photo.iptc_copyright)}</rdf:li>\n    </rdf:Alt>\n   </dc:rights>`);
    }
  }

  elements.push(curveSeq(parsed.pts, 'crs:ToneCurvePV2012'));
  for (const [k, tag] of [
    ['pr', 'crs:ToneCurvePV2012Red'],
    ['pg', 'crs:ToneCurvePV2012Green'],
    ['pb', 'crs:ToneCurvePV2012Blue'],
  ] as const) {
    if (Array.isArray(V[k]) && V[k].length >= 2) elements.push(curveSeq(V[k], tag));
  }

  const allAttrs = [...sidecarAttrs, ...crsAttrs].map((a) => `   ${a}`).join('\n');
  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 7.0-c000 / Photorium LrC 2026 Bridge">',
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '  <rdf:Description rdf:about=""',
    '   xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    '   xmlns:dc="http://purl.org/dc/elements/1.1/"',
    '   xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"',
    '   xmlns:exif="http://ns.adobe.com/exif/1.0/"',
    '   xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"',
    '   xmlns:sg="https://photorium.app/ns/1.0/"',
    `${allAttrs}>`,
    ...elements,
    '  </rdf:Description>',
    ' </rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
    '',
  ].join('\n');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractAttr(xml: string, ns: string, key: string): string | null {
  const re = new RegExp(`${ns}:${key}="([^"]*)"|<${ns}:${key}(?:\\s[^>]*)?>([^<]+)<\\/${ns}:${key}>`, 'i');
  const m = re.exec(xml);
  if (!m) return null;
  const raw = m[1] !== undefined ? m[1] : m[2];
  return raw !== undefined ? xmlUnesc(raw) : null;
}

function extractNum(xml: string, ns: string, key: string): number | null {
  const s = extractAttr(xml, ns, key);
  if (s == null || s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function extractCurve(xml: string, tagName: string): number[][] | null {
  const bm = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i').exec(xml);
  if (!bm) return null;
  const pts: number[][] = [];
  const re = /<rdf:li[^>]*>\s*([0-9.+-]+)\s*,\s*([0-9.+-]+)\s*<\/rdf:li>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bm[1]))) {
    const x = Math.round(clamp(parseFloat(m[1]) / 255, 0, 1) * 10000) / 10000;
    const y = Math.round(clamp(parseFloat(m[2]) / 255, 0, 1) * 10000) / 10000;
    pts.push([x, y]);
  }
  return pts.length >= 2 ? pts : null;
}

function extractAlt(xml: string, tagName: string): string | null {
  const bm = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i').exec(xml);
  if (!bm) return null;
  const li = /<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/i.exec(bm[1]);
  return li ? xmlUnesc(li[1].trim()) : null;
}

function extractBag(xml: string, tagName: string): string[] {
  const bm = new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i').exec(xml);
  if (!bm) return [];
  const out: string[] = [];
  const re = /<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bm[1]))) {
    const val = xmlUnesc(m[1].trim());
    if (val) out.push(val);
  }
  return out;
}

export function parseLrcXmpSidecar(text: string): Record<string, any> {
  const V: Record<string, any> = {};
  const scalars: [string, string, number, number, number][] = [
    ['Exposure2012', 'ex', 1, -5, 5],
    ['Contrast2012', 'co', 100, -1, 1],
    ['Highlights2012', 'hi', 100, -1, 1],
    ['Shadows2012', 'sh', 100, -1, 1],
    ['Whites2012', 'wh', 100, -1, 1],
    ['Blacks2012', 'bl', 100, -1, 1],
    ['Vibrance', 'vi', 100, -1, 1],
    ['Saturation', 'sa', 100, -1, 1],
    ['Texture', 'tx', 100, -1, 1],
    ['Clarity2012', 'cy', 100, -1, 1],
    ['Dehaze', 'dh', 100, -1, 1],
    ['Sharpness', 'sp', 150, 0, 1],
    ['LuminanceSmoothing', 'dl', 100, 0, 1],
    ['ColorNoiseReduction', 'dc', 100, 0, 1],
    ['PostCropVignetteAmount', 'vg', 100, -1, 1],
    ['GrainAmount', 'gr', 100, 0, 1],
    ['PerspectiveVertical', 'vt', 100, -1, 1],
    ['PerspectiveHorizontal', 'hz', 100, -1, 1],
    ['LensManualDistortionAmount', 'dsx', 100, -1, 1],
  ];
  for (const [crs, dest, sc, lo, hi] of scalars) {
    const v = extractNum(text, 'crs', crs);
    if (v !== null) V[dest] = Math.round(clamp(v / sc, lo, hi) * 1000) / 1000;
  }

  let tint = extractNum(text, 'crs', 'IncrementalTint');
  if (tint === null) tint = extractNum(text, 'crs', 'Tint');
  if (tint !== null) V.ti = Math.round(clamp(tint / 150, -1, 1) * 1000) / 1000;

  let temp = extractNum(text, 'crs', 'IncrementalTemperature');
  if (temp === null) temp = extractNum(text, 'crs', 'Temperature');
  if (temp !== null) {
    const norm = Math.abs(temp) > 300 ? (temp - 5500) / 3500 : temp / 100;
    V.te = Math.round(clamp(norm, -1, 1) * 1000) / 1000;
  }

  HSL_BANDS.forEach((band, i) => {
    for (const [prefix, pkey] of [
      ['HueAdjustment', `h${i}`],
      ['SaturationAdjustment', `s${i}`],
      ['LuminanceAdjustment', `l${i}`],
    ] as const) {
      const v = extractNum(text, 'crs', `${prefix}${band}`);
      if (v !== null) V[pkey] = Math.round(clamp(v / 100, -1, 1) * 1000) / 1000;
    }
  });

  const hasCrop = extractAttr(text, 'crs', 'HasCrop');
  if (!hasCrop || hasCrop.toLowerCase() !== 'false') {
    const cL = extractNum(text, 'crs', 'CropLeft');
    const cR = extractNum(text, 'crs', 'CropRight');
    const cT = extractNum(text, 'crs', 'CropTop');
    const cB = extractNum(text, 'crs', 'CropBottom');
    const cA = extractNum(text, 'crs', 'CropAngle');
    if (cL !== null) V.cl = Math.round(clamp(cL, 0, 0.49) * 10000) / 10000;
    if (cR !== null) V.cr = Math.round(clamp(1 - cR, 0, 0.49) * 10000) / 10000;
    if (cT !== null) V.ct = Math.round(clamp(cT, 0, 0.49) * 10000) / 10000;
    if (cB !== null) V.cb = Math.round(clamp(1 - cB, 0, 0.49) * 10000) / 10000;
    if (cA !== null) V.an = Math.round(clamp(cA, -45, 45) * 100) / 100;
  }

  const lrc: Record<string, any> = {};
  const prof = extractAttr(text, 'crs', 'CameraProfile');
  if (prof && LRC_TO_PROFILE[prof.trim().toLowerCase()]) {
    lrc.profile = LRC_TO_PROFILE[prof.trim().toLowerCase()];
  }

  const cgMap: [string[], string][] = [
    [['ColorGradeShadowHue', 'SplitToningShadowHue'], 'cg_sh_h'],
    [['ColorGradeShadowSat', 'SplitToningShadowSaturation'], 'cg_sh_s'],
    [['ColorGradeShadowLum'], 'cg_sh_l'],
    [['ColorGradeMidtoneHue'], 'cg_md_h'],
    [['ColorGradeMidtoneSat'], 'cg_md_s'],
    [['ColorGradeMidtoneLum'], 'cg_md_l'],
    [['ColorGradeHighlightHue', 'SplitToningHighlightHue'], 'cg_hi_h'],
    [['ColorGradeHighlightSat', 'SplitToningHighlightSaturation'], 'cg_hi_s'],
    [['ColorGradeHighlightLum'], 'cg_hi_l'],
    [['ColorGradeGlobalHue'], 'cg_gl_h'],
    [['ColorGradeGlobalSat'], 'cg_gl_s'],
    [['ColorGradeGlobalLum'], 'cg_gl_l'],
    [['ColorGradeBlending'], 'cg_blnd'],
    [['ColorGradeBalance', 'SplitToningBalance'], 'cg_bal'],
  ];
  for (const [keys, dest] of cgMap) {
    for (const k of keys) {
      const v = extractNum(text, 'crs', k);
      if (v !== null) {
        lrc[dest] = Math.round(v);
        break;
      }
    }
  }

  for (const [crs, dest] of [
    ['ShadowTint', 'cal_st'],
    ['RedHue', 'cal_rh'],
    ['RedSaturation', 'cal_rs'],
    ['GreenHue', 'cal_gh'],
    ['GreenSaturation', 'cal_gs'],
    ['BlueHue', 'cal_bh'],
    ['BlueSaturation', 'cal_bs'],
  ] as const) {
    const v = extractNum(text, 'crs', crs);
    if (v !== null) lrc[dest] = Math.round((v / 100) * 100) / 100;
  }

  for (const [crsKey, dest] of [
    ['ParametricShadows', 'p_sh'],
    ['ParametricDarks', 'p_dk'],
    ['ParametricLights', 'p_lt'],
    ['ParametricHighlights', 'p_hi'],
    ['PostCropVignetteMidpoint', 'vg_mid'],
    ['PostCropVignetteRoundness', 'vg_rnd'],
    ['PostCropVignetteFeather', 'vg_fth'],
    ['GrainSize', 'grain_sz'],
    ['GrainRoughness', 'grain_rg'],
    ['PerspectiveAspect', 'tr_asp'],
    ['PerspectiveX', 'tr_x'],
    ['PerspectiveY', 'tr_y'],
  ] as const) {
    const v = extractNum(text, 'crs', crsKey);
    if (v !== null) lrc[dest] = Math.round(v * 10) / 10;
  }
  const pScale = extractNum(text, 'crs', 'PerspectiveScale');
  if (pScale !== null) lrc.tr_scl = Math.round(clamp(pScale - 100, -50, 100));
  const hdrMode = extractNum(text, 'crs', 'HDREditMode');
  if (hdrMode !== null) lrc.hdr_on = hdrMode > 0 ? 1 : 0;
  const halVal = extractNum(text, 'sg', 'FilmHalation');
  if (halVal !== null) lrc.halation = Math.round(clamp(halVal, 0, 100));

  const pts = extractCurve(text, 'crs:ToneCurvePV2012') || extractCurve(text, 'crs:ToneCurve');
  for (const [k, tag] of [
    ['pr', 'crs:ToneCurvePV2012Red'],
    ['pg', 'crs:ToneCurvePV2012Green'],
    ['pb', 'crs:ToneCurvePV2012Blue'],
  ] as const) {
    const cv = extractCurve(text, tag);
    if (cv) V[k] = cv;
  }

  let lossless: any = null;
  const sgEdit = extractAttr(text, 'sg', 'EditJson');
  if (sgEdit) {
    try {
      lossless = JSON.parse(sgEdit);
    } catch {
      lossless = null;
    }
  }

  const name = extractAlt(text, 'crs:Name') || extractAlt(text, 'dc:title') || 'Imported XMP Preset';
  const ratingNum = extractNum(text, 'xmp', 'Rating');
  const rating = ratingNum !== null ? clamp(Math.round(ratingNum), 0, 5) : undefined;
  const lblRaw = extractAttr(text, 'xmp', 'Label');
  const colorLabel = lblRaw && LABEL_TO_XMP[lblRaw.trim().toLowerCase()] ? lblRaw.trim().toLowerCase() : undefined;
  const flagRaw = extractAttr(text, 'sg', 'PickFlag');
  const flag = flagRaw && ['picked', 'rejected', 'none'].includes(flagRaw) ? flagRaw : undefined;
  const keywords = extractBag(text, 'dc:subject');
  const iptc: Record<string, string> = {};
  for (const [k, t] of [
    ['title', 'dc:title'],
    ['caption', 'dc:description'],
    ['creator', 'dc:creator'],
    ['copyright', 'dc:rights'],
  ] as const) {
    const val = extractAlt(text, t);
    if (val) iptc[k] = val;
  }
  const lat = parseGpsXmp(extractAttr(text, 'exif', 'GPSLatitude'));
  const lon = parseGpsXmp(extractAttr(text, 'exif', 'GPSLongitude'));
  const place = extractAttr(text, 'photoshop', 'City');

  const out: Record<string, any> = { name, V };
  if (Object.keys(lrc).length) out.lrc = lrc;
  if (pts) out.pts = pts;
  if (rating !== undefined) out.rating = rating;
  if (flag) out.flag = flag;
  if (colorLabel) out.colorLabel = colorLabel;
  if (keywords.length) out.keywords = keywords;
  if (Object.keys(iptc).length) out.iptc = iptc;
  if (lat !== null && lon !== null) out.gps = { lat, lon, place: place || '' };
  if (lossless) out.losslessEdit = lossless;
  return out;
}

export function parseLrLuaDevelopTable(luaText: string): Record<string, any> {
  const V: Record<string, any> = {};
  const lrc: Record<string, any> = {};
  const text = String(luaText || '');
  if (!text.trim()) return { V };

  const numF = (key: string): number | null => {
    const m = new RegExp(`\\b${escapeRegExp(key)}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)`).exec(text);
    return m ? parseFloat(m[1]) : null;
  };
  const strF = (key: string): string | null => {
    const m = new RegExp(`\\b${escapeRegExp(key)}\\s*=\\s*"([^"]*)"`).exec(text);
    return m ? m[1] : null;
  };

  for (const [lrk, dest, sc, lo, hi] of [
    ['Exposure2012', 'ex', 1, -5, 5],
    ['Contrast2012', 'co', 100, -1, 1],
    ['Highlights2012', 'hi', 100, -1, 1],
    ['Shadows2012', 'sh', 100, -1, 1],
    ['Whites2012', 'wh', 100, -1, 1],
    ['Blacks2012', 'bl', 100, -1, 1],
    ['Vibrance', 'vi', 100, -1, 1],
    ['Saturation', 'sa', 100, -1, 1],
    ['Texture', 'tx', 100, -1, 1],
    ['Clarity2012', 'cy', 100, -1, 1],
    ['Dehaze', 'dh', 100, -1, 1],
    ['Sharpness', 'sp', 150, 0, 1],
    ['LuminanceSmoothing', 'dl', 100, 0, 1],
    ['ColorNoiseReduction', 'dc', 100, 0, 1],
    ['PostCropVignetteAmount', 'vg', 100, -1, 1],
    ['GrainAmount', 'gr', 100, 0, 1],
  ] as const) {
    const val = numF(lrk);
    if (val !== null) V[dest] = Math.round(clamp(val / sc, lo, hi) * 1000) / 1000;
  }

  let temp = numF('IncrementalTemperature');
  if (temp === null) temp = numF('Temperature');
  if (temp !== null) {
    const norm = Math.abs(temp) > 300 ? (temp - 5500) / 3500 : temp / 100;
    V.te = Math.round(clamp(norm, -1, 1) * 1000) / 1000;
  }
  let tint = numF('IncrementalTint');
  if (tint === null) tint = numF('Tint');
  if (tint !== null) V.ti = Math.round(clamp(tint / 150, -1, 1) * 1000) / 1000;

  HSL_BANDS.forEach((band, i) => {
    for (const [lrk, dest] of [
      [`HueAdjustment${band}`, `h${i}`],
      [`SaturationAdjustment${band}`, `s${i}`],
      [`LuminanceAdjustment${band}`, `l${i}`],
    ] as const) {
      const v = numF(lrk);
      if (v !== null) V[dest] = Math.round(clamp(v / 100, -1, 1) * 1000) / 1000;
    }
  });

  const prof = strF('CameraProfile') || strF('Look');
  if (prof && LRC_TO_PROFILE[prof.trim().toLowerCase()]) {
    lrc.profile = LRC_TO_PROFILE[prof.trim().toLowerCase()];
  }

  const m = /\bToneCurvePV2012\s*=\s*\{([^}]*)\}/.exec(text);
  let pts: number[][] | null = null;
  if (m) {
    const nums = (m[1].match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    if (nums.length >= 4) {
      pts = [];
      for (let i = 0; i < nums.length - 1; i += 2) {
        pts.push([
          Math.round(clamp(nums[i] / 255, 0, 1) * 10000) / 10000,
          Math.round(clamp(nums[i + 1] / 255, 0, 1) * 10000) / 10000,
        ]);
      }
    }
  }

  const out: Record<string, any> = { V };
  if (Object.keys(lrc).length) out.lrc = lrc;
  if (pts && pts.length >= 2) out.pts = pts;
  return out;
}

export async function createZipBuffer(entries: { name: string; content: Buffer | string; mode?: number }[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 6 } });
    const chunks: Buffer[] = [];
    archive.on('data', (chunk: Buffer) => chunks.push(chunk));
    archive.on('end', () => resolve(Buffer.concat(chunks)));
    archive.on('error', reject);
    for (const e of entries) {
      const opts: { name: string; mode?: number } = { name: e.name };
      if (typeof e.mode === 'number') opts.mode = e.mode;
      archive.append(typeof e.content === 'string' ? Buffer.from(e.content, 'utf8') : e.content, opts);
    }
    archive.finalize();
  });
}

async function buildLrPluginBundleBytes(serverOrigin: string, bridgeToken: string): Promise<Buffer> {
  const origin = serverOrigin.replace(/\/+$/, '');
  const tokJson = JSON.stringify(bridgeToken || '');
  const origJson = JSON.stringify(origin);

  const infoLua = `return {
  LrSdkVersion = 14.0,
  LrSdkMinimumVersion = 13.0,
  LrToolkitIdentifier = 'app.photorium.lrc2026',
  LrPluginName = 'Photorium Studio Bridge (2026)',
  LrPluginInfoUrl = ${origJson},
  LrPluginInfoProvider = 'PhotoriumInfoProvider.lua',
  LrExportServiceProvider = {
    title = 'Photorium Darkroom (2026)',
    file = 'PhotoriumExportServiceProvider.lua',
  },
  LrLibraryMenuItems = {
    { title = 'Pull Edits && XMP Sidecars from Photorium...', file = 'PhotoriumPullEdits.lua' },
  },
  VERSION = { major = 1, minor = 0, revision = 0, build = 2026 },
}
`;
  const configLua = `local LrPrefs = import 'LrPrefs'
local M = { DEFAULT_SERVER_URL = ${origJson}, DEFAULT_BRIDGE_TOKEN = ${tokJson} }
function M.getSettings()
  local prefs = LrPrefs.prefsForPlugin()
  local u = (prefs.serverUrl and prefs.serverUrl ~= '') and prefs.serverUrl or M.DEFAULT_SERVER_URL
  local t = (prefs.bridgeToken and prefs.bridgeToken ~= '') and prefs.bridgeToken or M.DEFAULT_BRIDGE_TOKEN
  return { serverUrl = string.gsub(u, '/+$', ''), bridgeToken = t }
end
return M
`;
  const infoProviderLua = `local LrView = import 'LrView'
local LrPrefs = import 'LrPrefs'
local LrHttp = import 'LrHttp'
local LrDialogs = import 'LrDialogs'
local LrTasks = import 'LrTasks'
local Config = require 'PhotoriumConfig'
local bind = LrView.bind
return {
  sectionsForTopOfDialog = function(f)
    local prefs = LrPrefs.prefsForPlugin()
    if not prefs.serverUrl or prefs.serverUrl == '' then prefs.serverUrl = Config.DEFAULT_SERVER_URL end
    if not prefs.bridgeToken or prefs.bridgeToken == '' then prefs.bridgeToken = Config.DEFAULT_BRIDGE_TOKEN end
    return {
      title = 'Photorium Server Connection (Lightroom Classic 2026)',
      f:row { f:static_text { title = 'Photorium URL:' }, f:edit_field { value = bind { key = 'serverUrl', object = prefs }, fill_horizontal = 1 } },
      f:row { f:static_text { title = 'Bridge Token:' }, f:password_field { value = bind { key = 'bridgeToken', object = prefs }, fill_horizontal = 1 } },
      f:row {
        f:push_button {
          title = 'Test Connection',
          action = function()
            LrTasks.startAsyncTask(function()
              local cfg = Config.getSettings()
              local body = LrHttp.get(cfg.serverUrl .. '/api/lrc/2026/status', { { field = 'X-Lrc-Bridge-Token', value = cfg.bridgeToken } })
              if body and string.find(body, '"ok":true', 1, true) then
                LrDialogs.message('Photorium Connected', 'Connected to ' .. cfg.serverUrl, 'info')
              else
                LrDialogs.message('Connection Failed', 'Could not reach ' .. cfg.serverUrl, 'warning')
              end
            end)
          end
        },
      },
    }
  end,
}
`;
  const exportLua = `local LrHttp = import 'LrHttp'
local LrDialogs = import 'LrDialogs'
local LrFileUtils = import 'LrFileUtils'
local LrPathUtils = import 'LrPathUtils'
local LrProgressScope = import 'LrProgressScope'
local LrView = import 'LrView'
local Config = require 'PhotoriumConfig'
local bind = LrView.bind
local exportServiceProvider = {
  hideSections = { 'exportLocation', 'fileNaming', 'video' },
  allowFileFormats = { 'TIFF', 'JPEG', 'DNG' },
  allowColorSpaces = { 'sRGB', 'AdobeRGB', 'DisplayP3' },
  canExportVideo = false,
  exportPresetFields = {
    { key = 'targetCollection', default = '' },
  },
}
function exportServiceProvider.sectionsForTopOfDialog(f, propertyTable)
  return {
    {
      title = 'Photorium Darkroom Sync (Lightroom Classic 2026)',
      f:row {
        f:static_text { title = 'Target Collection (optional):' },
        f:edit_field { value = bind 'targetCollection', fill_horizontal = 1 },
      },
    },
  }
end
function exportServiceProvider.processRenderedPhotos(functionContext, exportContext)
  local cfg = Config.getSettings()
  local settings = exportContext.propertyTable
  local session = exportContext.exportSession
  local progress = LrProgressScope { title = 'Sending photos to Photorium...', functionContext = functionContext }
  local okCount, failCount = 0, 0
  for i, rendition in exportContext:renditions { stopIfCanceled = true } do
    progress:setPortionComplete(i - 1, session:countRenditions())
    local ok, filePath = rendition:waitForRender()
    if ok then
      local fileName = LrPathUtils.leafName(filePath)
      local content = { { name = 'photo', fileName = fileName, filePath = filePath, contentType = 'application/octet-stream' } }
      if settings and settings.targetCollection and settings.targetCollection ~= '' then
        table.insert(content, { name = 'collection', value = tostring(settings.targetCollection) })
      end
      local srcPath = rendition.photo:getRawMetadata('path')
      if srcPath then
        local xmpPath = LrPathUtils.replaceExtension(srcPath, 'xmp')
        if LrFileUtils.exists(xmpPath) then
          table.insert(content, { name = 'xmp', fileName = LrPathUtils.leafName(xmpPath), filePath = xmpPath, contentType = 'application/rdf+xml' })
        end
      end
      local body = LrHttp.postMultipart(cfg.serverUrl .. '/api/lrc/2026/ingest', content, { { field = 'X-Lrc-Bridge-Token', value = cfg.bridgeToken } })
      if body and string.find(body, '"ok":true', 1, true) then okCount = okCount + 1 else failCount = failCount + 1 end
      LrFileUtils.delete(filePath)
    else
      failCount = failCount + 1
    end
  end
  progress:done()
  if failCount > 0 then
    LrDialogs.message('Photorium Sync', string.format('Synced %d photo(s), %d failed.', okCount, failCount), 'warning')
  end
end
return exportServiceProvider
`;
  const pullLua = `local LrApplication = import 'LrApplication'
local LrTasks = import 'LrTasks'
local LrHttp = import 'LrHttp'
local LrDialogs = import 'LrDialogs'
local LrPathUtils = import 'LrPathUtils'
local Config = require 'PhotoriumConfig'
local function stripExt(n) return string.lower((string.gsub(n or '', '%.[^.]+$', ''))) end
LrTasks.startAsyncTask(function()
  local cfg = Config.getSettings()
  local hdrs = { { field = 'X-Lrc-Bridge-Token', value = cfg.bridgeToken } }
  local body = LrHttp.get(cfg.serverUrl .. '/api/lrc/2026/catalog', hdrs)
  if not body then LrDialogs.message('Photorium Bridge', 'Could not reach Photorium.', 'warning'); return end
  local byExact, byStem = {}, {}
  for idStr, fname in string.gmatch(body, '"id"%s*:%s*(%d+)[^}]-"filename"%s*:%s*"([^"]+)"') do
    byExact[string.lower(fname)] = idStr
    byStem[stripExt(fname)] = idStr
  end
  local cat = LrApplication.activeCatalog()
  local photos = cat:getTargetPhotos()
  if #photos == 0 then photos = cat:getAllPhotos() end
  local written = 0
  for _, photo in ipairs(photos) do
    local p = photo:getRawMetadata('path')
    if p then
      local leaf = string.lower(LrPathUtils.leafName(p))
      local id = byExact[leaf] or byStem[stripExt(leaf)]
      if id then
        local xmp = LrHttp.get(cfg.serverUrl .. '/api/lrc/2026/xmp/' .. id, hdrs)
        if xmp and string.find(xmp, 'x:xmpmeta', 1, true) then
          local f = io.open(LrPathUtils.replaceExtension(p, 'xmp'), 'wb')
          if f then f:write(xmp); f:close(); written = written + 1 end
        end
      end
    end
  end
  LrDialogs.message('Photorium Bridge', string.format('Updated %d .xmp sidecar(s). Now select photos -> Metadata -> Read Metadata from Files.', written), 'info')
end)
`;
  const readmeTxt = `Photorium Studio Bridge for Adobe Lightroom Classic 2026\nServer: ${origin}\nInstall via File -> Plug-in Manager -> Add -> select Photorium.lrplugin\n`;

  return createZipBuffer([
    { name: 'Photorium.lrplugin/Info.lua', content: infoLua },
    { name: 'Photorium.lrplugin/PhotoriumConfig.lua', content: configLua },
    { name: 'Photorium.lrplugin/PhotoriumInfoProvider.lua', content: infoProviderLua },
    { name: 'Photorium.lrplugin/PhotoriumExportServiceProvider.lua', content: exportLua },
    { name: 'Photorium.lrplugin/PhotoriumPullEdits.lua', content: pullLua },
    { name: 'Photorium.lrplugin/README.txt', content: readmeTxt },
  ]);
}

function getOrigin(req: Request): string {
  const q = String(req.query.origin || '').trim();
  if (/^https?:\/\/[^/\s]+$/i.test(q)) return q;
  const proto = req.headers['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']).split(',')[0] : req.protocol || 'http';
  const host = req.get('host') || '127.0.0.1:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function mergedPhotos(): Record<string, any>[] {
  return db
    .prepare(
      `SELECT p.*, m.color_label, m.gps_lat, m.gps_lon, m.gps_place,
              m.iptc_title, m.iptc_caption, m.iptc_creator, m.iptc_copyright, m.lens_profile
       FROM photos p LEFT JOIN photo_meta_lrc m ON m.photo_id = p.id`
    )
    .all() as Record<string, any>[];
}

function mintOrGetToken(label = 'Adobe Lightroom Classic 2026'): string {
  const row = db.prepare('SELECT token FROM lrc_bridge_tokens ORDER BY created_at DESC LIMIT 1').get() as { token: string } | undefined;
  if (row) return row.token;
  const tok = 'sglrc_' + crypto.randomBytes(18).toString('hex');
  db.prepare('INSERT INTO lrc_bridge_tokens(token, label) VALUES(?, ?)').run(tok, label.slice(0, 80));
  return tok;
}

function recordEvent(req: Request, direction: string, pid: number | null, filename: string, summary: string): void {
  db.prepare('INSERT INTO lrc_sync_events(direction, photo_id, filename, summary) VALUES(?, ?, ?, ?)').run(
    direction,
    pid,
    filename.slice(0, 160),
    summary.slice(0, 240)
  );
  const bt = String(req.header('X-Lrc-Bridge-Token') || '').trim();
  if (bt) {
    db.prepare('UPDATE lrc_bridge_tokens SET last_used_at = CURRENT_TIMESTAMP, sync_count = sync_count + 1 WHERE token = ?').run(bt);
  }
}

function assignCollection(pid: number, cname: string): void {
  const clean = String(cname || '').trim().slice(0, 80);
  if (!clean) return;
  db.prepare('INSERT OR IGNORE INTO collections(name) VALUES(?)').run(clean);
  const cr = db.prepare('SELECT id FROM collections WHERE name = ?').get(clean) as { id: number } | undefined;
  if (cr) {
    db.prepare('INSERT OR IGNORE INTO cp(collection_id, photo_id) VALUES(?, ?)').run(cr.id, pid);
  }
}

function applyXmpToPhoto(photoId: number, xmpText: string): Record<string, any> {
  const row = getPhotoRow(photoId);
  if (!row) throw new Error('Photo not found');
  const parsed = parseLrcXmpSidecar(xmpText);
  const baseEdit: any = { V: {}, pts: [[0, 0], [1, 1]], masks: [], layers: [] };
  if (row.edit) {
    try {
      const cur = JSON.parse(row.edit);
      if (cur && typeof cur === 'object') {
        Object.assign(baseEdit, cur);
        baseEdit.V = { ...(cur.V || {}) };
      }
    } catch {
      // ignore
    }
  }
  if (parsed.losslessEdit && parsed.losslessEdit.V && typeof parsed.losslessEdit.V === 'object') {
    const le = parsed.losslessEdit;
    const vMerged = { ...baseEdit.V, ...le.V };
    Object.assign(baseEdit, le);
    baseEdit.V = vMerged;
  } else {
    Object.assign(baseEdit.V, parsed.V || {});
    if (parsed.lrc) baseEdit.V.lrc = { ...(baseEdit.V.lrc || {}), ...parsed.lrc };
    if (parsed.pts) baseEdit.pts = parsed.pts;
  }

  const nextRating = parsed.rating !== undefined ? parsed.rating : row.rating || 0;
  const nextFlag = parsed.flag || row.flag || 'none';
  const existingKw = String(row.keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
  const mergedKw = [...existingKw, ...((parsed.keywords as string[]) || []).filter((k) => !existingKw.includes(k))];
  const nextKw = mergedKw.join(', ');

  const curMeta = (db.prepare('SELECT * FROM photo_meta_lrc WHERE photo_id = ?').get(photoId) as Record<string, any>) || {};
  const gps = parsed.gps || {};
  const iptc = parsed.iptc || {};
  const nextMeta = {
    color_label: parsed.colorLabel !== undefined ? parsed.colorLabel : curMeta.color_label || '',
    stack_id: curMeta.stack_id || '',
    stack_order: curMeta.stack_order || 0,
    gps_lat: gps.lat !== undefined ? gps.lat : curMeta.gps_lat ?? null,
    gps_lon: gps.lon !== undefined ? gps.lon : curMeta.gps_lon ?? null,
    gps_place: gps.place || curMeta.gps_place || '',
    iptc_title: iptc.title || curMeta.iptc_title || '',
    iptc_caption: iptc.caption || curMeta.iptc_caption || '',
    iptc_creator: iptc.creator || curMeta.iptc_creator || '',
    iptc_copyright: iptc.copyright || curMeta.iptc_copyright || '',
    lens_profile: curMeta.lens_profile || '',
  };

  db.prepare('UPDATE photos SET edit = ?, rating = ?, flag = ?, keywords = ? WHERE id = ?').run(
    JSON.stringify(baseEdit),
    nextRating,
    nextFlag,
    nextKw,
    photoId
  );
  db.prepare(
    `INSERT INTO photo_meta_lrc(photo_id,color_label,stack_id,stack_order,gps_lat,gps_lon,gps_place,iptc_title,iptc_caption,iptc_creator,iptc_copyright,lens_profile)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(photo_id) DO UPDATE SET
       color_label=excluded.color_label,gps_lat=excluded.gps_lat,gps_lon=excluded.gps_lon,
       gps_place=excluded.gps_place,iptc_title=excluded.iptc_title,iptc_caption=excluded.iptc_caption,
       iptc_creator=excluded.iptc_creator,iptc_copyright=excluded.iptc_copyright`
  ).run(
    photoId,
    nextMeta.color_label,
    nextMeta.stack_id,
    nextMeta.stack_order,
    nextMeta.gps_lat,
    nextMeta.gps_lon,
    nextMeta.gps_place,
    nextMeta.iptc_title,
    nextMeta.iptc_caption,
    nextMeta.iptc_creator,
    nextMeta.iptc_copyright,
    nextMeta.lens_profile
  );
  return { parsed, edit: baseEdit, rating: nextRating, flag: nextFlag, keywords: nextKw, meta: nextMeta };
}

export function registerLrc2026Routes(app: Express): void {
  app.get('/api/lrc/2026/status', (req: Request, res: Response) => {
    const tokenRows = db.prepare('SELECT * FROM lrc_bridge_tokens ORDER BY created_at DESC LIMIT 10').all() as Record<string, any>[];
    const tokens = tokenRows.map((r) => ({
      tokenPreview: `${String(r.token).slice(0, 12)}...${String(r.token).slice(-4)}`,
      token: r.token,
      label: r.label,
      lastUsedAt: r.last_used_at,
      syncCount: r.sync_count,
      createdAt: r.created_at,
    }));
    const recentEvents = db.prepare('SELECT * FROM lrc_sync_events ORDER BY id DESC LIMIT 20').all();
    const cnt = (db.prepare('SELECT COUNT(*) AS n FROM photos').get() as { n: number }).n;
    res.json({
      ok: true,
      targetProduct: 'Adobe Lightroom Classic 2026',
      lrcSdkVersion: '14.0',
      acrSchemaVersion: '17.0 (ProcessVersion 11.0)',
      serverOrigin: getOrigin(req),
      photoCount: cnt,
      tokens,
      recentEvents,
    });
  });

  app.post('/api/lrc/2026/token', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const lbl = String(o.label || 'Adobe Lightroom Classic 2026').slice(0, 80);
    let tok: string;
    if (o.rotate) {
      tok = 'sglrc_' + crypto.randomBytes(18).toString('hex');
      db.prepare('INSERT INTO lrc_bridge_tokens(token, label) VALUES(?, ?)').run(tok, lbl);
    } else {
      tok = mintOrGetToken(lbl);
    }
    res.json({ ok: true, token: tok, label: lbl, serverOrigin: getOrigin(req) });
  });

  app.delete('/api/lrc/2026/token/:tok', (req: Request, res: Response) => {
    db.prepare('DELETE FROM lrc_bridge_tokens WHERE token = ?').run(String(req.params.tok));
    res.json({ ok: true });
  });

  app.get('/api/lrc/2026/plugin.zip', async (req: Request, res: Response) => {
    try {
      const tok = String(req.query.token || '').trim() || mintOrGetToken();
      const zbytes = await buildLrPluginBundleBytes(getOrigin(req), tok);
      res.set('Content-Type', 'application/zip');
      res.set('Content-Disposition', 'attachment; filename="Photorium.lrplugin.zip"');
      res.send(zbytes);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to build plugin zip' });
    }
  });

  app.get('/api/lrc/2026/catalog', (req: Request, res: Response) => {
    const rows = mergedPhotos();
    const org = getOrigin(req);
    const items = rows.map((r) => ({
      id: r.id,
      filename: r.filename,
      rating: r.rating || 0,
      flag: r.flag || 'none',
      colorLabel: r.color_label || '',
      keywords: r.keywords || '',
      iptcTitle: r.iptc_title || '',
      xmpUrl: `${org}/api/lrc/2026/xmp/${r.id}`,
    }));
    res.json({ ok: true, count: items.length, items });
  });

  app.get('/api/lrc/2026/xmp/:pid', (req: Request, res: Response) => {
    const pid = Number(req.params.pid);
    const row = db
      .prepare(
        `SELECT p.*, m.color_label, m.gps_lat, m.gps_lon, m.gps_place,
                m.iptc_title, m.iptc_caption, m.iptc_creator, m.iptc_copyright, m.lens_profile
         FROM photos p LEFT JOIN photo_meta_lrc m ON m.photo_id = p.id WHERE p.id = ?`
      )
      .get(pid) as Record<string, any> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const mode = req.query.mode === 'preset' ? 'preset' : 'sidecar';
    const pname = String(req.query.name || '').trim();
    const xmp = generateLrcXmpSidecar(row, mode, pname);
    const stem = String(row.filename || `photo-${pid}`).replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_');
    const outName =
      mode === 'preset'
        ? `${(pname || stem).replace(/[^a-zA-Z0-9._-]/g, '_')}-LrC2026-Preset.xmp`
        : `${stem}.xmp`;
    recordEvent(req, mode === 'preset' ? 'preset' : 'outbound', pid, outName, `Exported ${mode} XMP for Lightroom Classic 2026`);
    res.set('Content-Type', 'application/rdf+xml; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="${outName}"`);
    res.send(xmp);
  });

  app.post('/api/lrc/2026/xmp/batch.zip', async (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const ids = Array.isArray(o.ids) ? o.ids.map(Number).filter((x) => x > 0) : [];
      let rows = mergedPhotos();
      if (ids.length) {
        const byId = new Map(rows.map((r) => [r.id, r]));
        rows = ids.map((i) => byId.get(i)).filter(Boolean) as Record<string, any>[];
      }
      if (!rows.length) {
        res.status(400).json({ error: 'No photos available to export XMP sidecars' });
        return;
      }
      const used = new Set<string>();
      const entries: { name: string; content: string }[] = [];
      for (const r of rows) {
        const stem = String(r.filename || `photo-${r.id}`).replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_');
        let name = `${stem}.xmp`;
        let k = 2;
        while (used.has(name.toLowerCase())) {
          name = `${stem}_${k}.xmp`;
          k++;
        }
        used.add(name.toLowerCase());
        entries.push({ name, content: generateLrcXmpSidecar(r, 'sidecar') });
      }
      const zipBuf = await createZipBuffer(entries);
      recordEvent(req, 'outbound', null, 'photorium-lrc2026-sidecars.zip', `Batch exported ${rows.length} .xmp sidecar(s)`);
      res.set('Content-Type', 'application/zip');
      res.set('Content-Disposition', 'attachment; filename="photorium-lrc2026-sidecars.zip"');
      res.send(zipBuf);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Batch export failed' });
    }
  });

  app.post('/api/lrc/2026/xmp/apply/:pid', (req: Request, res: Response) => {
    const pid = Number(req.params.pid);
    try {
      let txt = '';
      if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        txt = String(req.body.xmp || req.body.content || '');
      } else if (Buffer.isBuffer(req.body)) {
        txt = req.body.toString('utf8');
      } else if (typeof req.body === 'string') {
        txt = req.body;
      }
      if (!txt.trim()) {
        res.status(400).json({ error: 'Empty XMP payload' });
        return;
      }
      const result = applyXmpToPhoto(pid, txt);
      res.json({ ok: true, id: pid, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to apply XMP' });
    }
  });

  app.post('/api/lrc/2026/ingest', maybeMultipartOrRaw, async (req: Request, res: Response) => {
    try {
      const photos: { fn: string; ext: string; data: Buffer }[] = [];
      const xmps: Record<string, string> = {};
      const allXmps: string[] = [];
      let targetCollection = String((req.body && (req.body as any).collection) || req.query.collection || '').trim();

      const files = (req as any).files as Express.Multer.File[] | undefined;
      if (files && files.length) {
        for (const f of files) {
          const fn = path.basename(f.originalname || 'upload.jpg');
          const data = f.buffer;
          if (f.fieldname === 'xmp' || fn.toLowerCase().endsWith('.xmp')) {
            const t = data.toString('utf8');
            xmps[fn.replace(/\.[^.]+$/, '').toLowerCase()] = t;
            allXmps.push(t);
          } else if (data && data.length) {
            const ext = fn.includes('.') ? fn.split('.').pop()!.toLowerCase() : 'jpg';
            photos.push({ fn, ext, data });
          }
        }
      } else if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        const j = req.body as Record<string, any>;
        if (!targetCollection && j.collection) targetCollection = String(j.collection).trim();
        if (j.imageBase64) {
          const fn = path.basename(String(j.filename || 'lightroom-sync.jpg'));
          const ext = fn.includes('.') ? fn.split('.').pop()!.toLowerCase() : 'jpg';
          const b64 = String(j.imageBase64).replace(/^data:[^;]+;base64,/, '');
          photos.push({ fn, ext, data: Buffer.from(b64, 'base64') });
          if (j.xmpContent) allXmps.push(String(j.xmpContent));
        }
      }

      if (!photos.length) {
        res.status(400).json({ error: 'Upload at least one image file' });
        return;
      }

      const imported: { id: number; filename: string; appliedFromXmp: boolean }[] = [];
      for (const item of photos) {
        const pid = await addPhotoToLibrary(item.data, item.fn, item.ext, 'lightroom-2026');
        const stem = item.fn.replace(/\.[^.]+$/, '').toLowerCase();
        const xtxt = xmps[stem] || (photos.length === 1 && allXmps.length ? allXmps[0] : undefined);
        let applied = false;
        if (xtxt && xtxt.trim()) {
          applyXmpToPhoto(pid, xtxt);
          applied = true;
        }
        if (targetCollection) assignCollection(pid, targetCollection);
        recordEvent(
          req,
          'inbound',
          pid,
          item.fn,
          (applied ? 'Ingested from Lightroom Classic 2026 + XMP' : 'Ingested from Lightroom Classic 2026') +
            (targetCollection ? ` -> [${targetCollection}]` : '')
        );
        imported.push({ id: pid, filename: item.fn, appliedFromXmp: applied });
      }
      res.json({
        ok: true,
        id: imported[0].id,
        filename: imported[0].filename,
        appliedFromXmp: imported[0].appliedFromXmp,
        collection: targetCollection || null,
        imported,
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Ingest failed' });
    }
  });

  app.post('/api/lrc/2026/import-lrcat', maybeMultipartOrRaw, (req: Request, res: Response) => {
    let tmpPath: string | null = null;
    try {
      let raw: Buffer | null = null;
      let catName = 'lightroom-catalog.lrcat';
      const files = (req as any).files as Express.Multer.File[] | undefined;
      if (files && files.length) {
        const picked =
          files.find((f) => ['lrcat', 'catalog', 'file'].includes(f.fieldname) && f.buffer.length > 0) ||
          files.find((f) => f.buffer.length > 0);
        if (picked) {
          raw = picked.buffer;
          catName = path.basename(picked.originalname || catName);
        }
      } else if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        raw = req.body;
      }

      if (!raw || raw.length < 100 || !raw.subarray(0, 15).toString('ascii').startsWith('SQLite format 3')) {
        res.status(400).json({ error: 'Upload a valid Adobe Lightroom Classic .lrcat SQLite catalog file' });
        return;
      }

      tmpPath = path.join(os.tmpdir(), `sg-lrcat-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.lrcat`);
      fs.writeFileSync(tmpPath, raw);
      const con = openSqliteDatabase(tmpPath, { readonly: true });

      try {
        const tableRows = con.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
        const tables = new Set(tableRows.map((r) => r.name));
        if (!tables.has('Adobe_images') || !tables.has('AgLibraryFile')) {
          res.status(400).json({ error: 'SQLite file is missing Adobe_images / AgLibraryFile catalog tables' });
          return;
        }

        const fileCols = new Set(
          (con.prepare('PRAGMA table_info(AgLibraryFile)').all() as { name: string }[]).map((r) => r.name)
        );
        const imgCols = new Set(
          (con.prepare('PRAGMA table_info(Adobe_images)').all() as { name: string }[]).map((r) => r.name)
        );

        const fnExpr = fileCols.has('originalFilename')
          ? "COALESCE(NULLIF(f.originalFilename,''), f.baseName || CASE WHEN f.extension != '' THEN '.' || f.extension ELSE '' END)"
          : "f.baseName || CASE WHEN f.extension != '' THEN '.' || f.extension ELSE '' END";
        const rExpr = imgCols.has('rating') ? 'i.rating' : 'NULL';
        const pExpr = imgCols.has('pick') ? 'i.pick' : '0';
        const lExpr = imgCols.has('colorLabels') ? 'i.colorLabels' : "''";

        const rows = con
          .prepare(
            `SELECT i.id_local lrId, ${fnExpr} filename, ${rExpr} rating, ${pExpr} pick, ${lExpr} colorLabels
             FROM Adobe_images i JOIN AgLibraryFile f ON f.id_local = i.rootFile`
          )
          .all() as { lrId: number; filename: string; rating: number | null; pick: number | null; colorLabels: string | null }[];

        const devMap = new Map<number, Record<string, any>>();
        if (tables.has('Adobe_imageDevelopSettings')) {
          const dRows = con
            .prepare('SELECT image, text FROM Adobe_imageDevelopSettings WHERE text IS NOT NULL ORDER BY id_local ASC')
            .all() as { image: number; text: string }[];
          for (const dr of dRows) {
            if (dr.image && dr.text) devMap.set(Number(dr.image), parseLrLuaDevelopTable(dr.text));
          }
        }

        const kwMap = new Map<number, string[]>();
        if (tables.has('AgLibraryKeyword') && tables.has('AgLibraryKeywordImage')) {
          const kRows = con
            .prepare(
              `SELECT ki.image lrId, k.name kw FROM AgLibraryKeywordImage ki
               JOIN AgLibraryKeyword k ON k.id_local = ki.tag WHERE k.name IS NOT NULL AND k.name != ''`
            )
            .all() as { lrId: number; kw: string }[];
          for (const kr of kRows) {
            const arr = kwMap.get(Number(kr.lrId)) || [];
            arr.push(String(kr.kw).trim());
            kwMap.set(Number(kr.lrId), arr);
          }
        }

        const colMap = new Map<number, string[]>();
        const colsFound = new Set<string>();
        if (tables.has('AgLibraryCollection') && tables.has('AgLibraryCollectionImage')) {
          const cRows = con
            .prepare(
              `SELECT ci.image lrId, c.name cname FROM AgLibraryCollectionImage ci
               JOIN AgLibraryCollection c ON c.id_local = ci.collection WHERE c.name IS NOT NULL AND c.name != ''`
            )
            .all() as { lrId: number; cname: string }[];
          for (const cr of cRows) {
            const cn = String(cr.cname).trim();
            colsFound.add(cn);
            const arr = colMap.get(Number(cr.lrId)) || [];
            arr.push(cn);
            colMap.set(Number(cr.lrId), arr);
          }
        }

        const local = db.prepare('SELECT * FROM photos').all() as PhotoRow[];
        const byExact = new Map<string, PhotoRow[]>();
        const byStem = new Map<string, PhotoRow[]>();
        for (const lp of local) {
          const fn = String(lp.filename || '').trim().toLowerCase();
          const st = fn.replace(/\.[^.]+$/, '');
          byExact.set(fn, [...(byExact.get(fn) || []), lp]);
          byStem.set(st, [...(byStem.get(st) || []), lp]);
        }

        let matched = 0;
        let updated = 0;
        let colsSynced = 0;
        const unmatched: string[] = [];

        for (const r of rows) {
          const fname = path.basename(String(r.filename || '').trim());
          if (!fname) continue;
          const stem = fname.toLowerCase().replace(/\.[^.]+$/, '');
          const hits = byExact.get(fname.toLowerCase()) || byStem.get(stem) || [];
          if (!hits.length) {
            if (unmatched.length < 15) unmatched.push(fname);
            continue;
          }
          matched += hits.length;
          const lrId = Number(r.lrId);
          const dev = devMap.get(lrId) || {};
          for (const ph of hits) {
            const baseEdit: any = { V: {}, pts: [[0, 0], [1, 1]], masks: [], layers: [] };
            if (ph.edit) {
              try {
                const cur = JSON.parse(ph.edit);
                if (cur && typeof cur === 'object') {
                  Object.assign(baseEdit, cur);
                  baseEdit.V = { ...(cur.V || {}) };
                }
              } catch {
                // ignore
              }
            }
            if (dev.V) Object.assign(baseEdit.V, dev.V);
            if (dev.lrc) baseEdit.V.lrc = { ...(baseEdit.V.lrc || {}), ...dev.lrc };
            if (dev.pts) baseEdit.pts = dev.pts;

            const nextRating = r.rating !== null ? clamp(Math.round(Number(r.rating)), 0, 5) : ph.rating || 0;
            const pk = Number(r.pick || 0);
            const nextFlag = pk > 0 ? 'picked' : pk < 0 ? 'rejected' : ph.flag || 'none';
            const exKw = String(ph.keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
            const newKws = kwMap.get(lrId) || [];
            const nextKw = newKws.length
              ? [...exKw, ...newKws.filter((k) => !exKw.includes(k))].join(', ')
              : ph.keywords || '';
            const lbl = String(r.colorLabels || '').trim().toLowerCase();

            db.prepare('UPDATE photos SET edit = ?, rating = ?, flag = ?, keywords = ? WHERE id = ?').run(
              JSON.stringify(baseEdit),
              nextRating,
              nextFlag,
              nextKw,
              ph.id
            );
            if (['red', 'yellow', 'green', 'blue', 'purple'].includes(lbl)) {
              db.prepare(
                'INSERT INTO photo_meta_lrc(photo_id, color_label) VALUES(?, ?) ON CONFLICT(photo_id) DO UPDATE SET color_label = excluded.color_label'
              ).run(ph.id, lbl);
            }
            for (const cn of colMap.get(lrId) || []) {
              assignCollection(ph.id, cn);
              colsSynced++;
            }
            updated++;
          }
        }

        recordEvent(req, 'inbound', null, catName, `.lrcat synced: ${updated} local photo(s) from ${rows.length} catalog entries`);
        res.json({
          ok: true,
          catalogName: catName,
          totalCatalogImages: rows.length,
          withDevelopCount: devMap.size,
          collectionsFound: [...colsFound].sort(),
          matchedPhotos: matched,
          updatedCount: updated,
          collectionsSynced: colsSynced,
          unmatchedSample: unmatched,
        });
      } finally {
        con.close();
      }
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to import catalog' });
    } finally {
      if (tmpPath && fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore
        }
      }
    }
  });
}
