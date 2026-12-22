import express, { type Express, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from './sharpCompat.js';
import {
  APP_ROOT,
  PUBLISH_DIR,
  TETHER_DIR,
  db,
  getPhotoRow,
  libPath,
  resolveOriginalPath,
  sourceId,
} from './db.js';
import {
  RAW_EXTS,
  addPhotoToLibrary,
  buildPng16Bytes,
  decodeSrgbRgbBuffer,
  generateThumbAndScore,
} from './imageOps.js';
import {
  buildExifTiffBytes,
  buildTiffWithMetadata,
  buildXmpPacket,
  extractSourceMetadata,
  injectJpegMetadata,
  injectPngMetadataChunks,
  injectWebpMetadata,
  type ExportMetadataOptions,
  type SourceMetadataInfo,
} from './metadata.js';
import { parseLrcXmpSidecar, parseLrLuaDevelopTable, registerLrc2026Routes } from './lrc2026.js';
import {
  CAMERA_COLOR_PROFILES,
  EXPANDED_LENS_PROFILES,
  matchOpticalLensProfile,
  parseAdobeLcpXml,
} from './opticsDatabase.js';
import { registerAdobeTakeoverRoutes, warpPanoramaBoundaries } from './adobeTakeoverEngine.js';

const CURATED_LENS_PROFILES = EXPANDED_LENS_PROFILES;

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', ...Array.from(RAW_EXTS).map((e) => `.${e}`)]);
const rawBinary = express.raw({ type: '*/*', limit: '80mb' });

function matchLensProfile(camera = '', lens = '', focal = 0) {
  return matchOpticalLensProfile(camera, lens, focal);
}

function parseCubeLut(text: string) {
  let title = 'Custom LUT';
  let size = 0;
  let dmin = [0, 0, 0];
  let dmax = [1, 1, 1];
  const table: number[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.slice(5).trim().replace(/^["']|["']$/g, '') || title;
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1] || '0', 10);
      continue;
    }
    if (line.startsWith('DOMAIN_MIN')) {
      dmin = line.split(/\s+/).slice(1, 4).map(Number);
      continue;
    }
    if (line.startsWith('DOMAIN_MAX')) {
      dmax = line.split(/\s+/).slice(1, 4).map(Number);
      continue;
    }
    if (/^[A-Z_]+/.test(line)) continue;
    const parts = line.split(/\s+/);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        table.push(r, g, b);
      }
    }
  }
  if (!size) {
    const inferred = Math.round(Math.pow(table.length / 3, 1 / 3));
    if (inferred >= 2 && inferred ** 3 * 3 === table.length) size = inferred;
  }
  if (!size || table.length < size ** 3 * 3) {
    throw new Error('Invalid .cube LUT: missing LUT_3D_SIZE or insufficient entries');
  }
  return { title, size, domainMin: dmin, domainMax: dmax, table: table.slice(0, size ** 3 * 3) };
}

function evalSmartRules(photos: Record<string, any>[], rules: any[]): Record<string, any>[] {
  if (!rules || !rules.length) return photos;
  return photos.filter((p) => {
    for (const r of rules) {
      const fld = r.field;
      const val = r.value;
      let ok = true;
      if (fld === 'rating_gte') ok = Number(p.rating || 0) >= Number(val || 0);
      else if (fld === 'flag_eq') ok = String(p.flag || 'none') === String(val || 'none');
      else if (fld === 'color_label') ok = String(p.color_label || '').toLowerCase() === String(val || '').toLowerCase();
      else if (fld === 'has_gps') ok = (p.gps_lat != null && p.gps_lon != null) === Boolean(val);
      else if (fld === 'camera_contains') ok = `${p.camera || ''} ${p.lens || ''}`.toLowerCase().includes(String(val || '').toLowerCase());
      else if (fld === 'keyword_contains') ok = String(p.keywords || '').toLowerCase().includes(String(val || '').toLowerCase());
      else if (fld === 'iso_gte') ok = Number(p.iso || 0) >= Number(val || 0);
      else if (fld === 'focal_gte') ok = Number(p.focal || 0) >= Number(val || 0);
      else if (fld === 'is_raw') ok = RAW_EXTS.has(String(p.ext || '').toLowerCase()) === Boolean(val);
      if (!ok) return false;
    }
    return true;
  });
}

function htmlEscape(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWebGalleryHtml(
  title: string,
  theme: string,
  items: { caption: string; exif: string; dataUri: string }[]
): string {
  const bg = theme === 'light' ? '#f5f5f4' : theme === 'film' ? '#09090b' : '#080c16';
  const fg = theme === 'light' ? '#18181b' : '#f1f5f9';
  const cardBg = theme === 'light' ? '#ffffff' : '#111827';
  const border = theme === 'light' ? '#e4e4e7' : 'rgba(148,163,184,.2)';
  const cols = theme === 'film' ? 'repeat(auto-fill, minmax(320px, 1fr))' : 'repeat(auto-fill, minmax(260px, 1fr))';
  const cards = items
    .map(
      (it, i) =>
        `<figure class="card" data-idx="${i}"><img src="${it.dataUri}" alt="${htmlEscape(it.caption)}" loading="lazy"><figcaption><strong>${htmlEscape(it.caption)}</strong><span>${htmlEscape(it.exif)}</span></figcaption></figure>`
    )
    .join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${htmlEscape(title)}</title><style>*{box-sizing:border-box}body{margin:0;padding:32px 24px 64px;font:14px/1.5 -apple-system,BlinkMacSystemFont,'Inter',sans-serif;background:${bg};color:${fg}}
header{max-width:1320px;margin:0 auto 28px;display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid ${border};padding-bottom:14px}
h1{margin:0;font-size:24px}.grid{max-width:1320px;margin:0 auto;display:grid;grid-template-columns:${cols};gap:18px}
.card{margin:0;background:${cardBg};border:1px solid ${border};border-radius:10px;overflow:hidden;cursor:pointer}.card img{width:100%;height:240px;object-fit:cover;display:block}
.card figcaption{padding:10px 12px;display:flex;flex-direction:column;gap:3px}.card figcaption span{font-size:11.5px;opacity:.68}
#lb{position:fixed;inset:0;background:rgba(0,0,0,.92);display:none;flex-direction:column;align-items:center;justify-content:center;padding:24px;z-index:99}
#lb.open{display:flex}#lb img{max-width:92vw;max-height:80vh;border-radius:6px}#lb p{color:#e2e8f0;margin:12px 0 0}
#lb button{position:fixed;top:18px;right:22px;background:#1e293b;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:6px;padding:6px 12px;cursor:pointer}
</style></head><body><header><h1>${htmlEscape(title)}</h1><span>${items.length} photographs</span></header><main class="grid">${cards}</main>
<div id="lb"><button type="button" id="lbc">Close (Esc)</button><img id="lbi" alt=""><p id="lbp"></p></div>
<script>const cards=[...document.querySelectorAll('.card')];let idx=-1;const lb=document.getElementById('lb'),lbi=document.getElementById('lbi'),lbp=document.getElementById('lbp');
function show(i){if(!cards.length)return;idx=(i+cards.length)%cards.length;const c=cards[idx];lbi.src=c.querySelector('img').src;lbp.textContent=c.querySelector('strong').textContent+' · '+c.querySelector('span').textContent;lb.classList.add('open')}
cards.forEach((c,i)=>c.onclick=()=>show(i));document.getElementById('lbc').onclick=()=>lb.classList.remove('open');
lb.onclick=e=>{if(e.target===lb)lb.classList.remove('open')};addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')lb.classList.remove('open');if(e.key==='ArrowRight')show(idx+1);if(e.key==='ArrowLeft')show(idx-1)});
</script></body></html>`;
}

function scanDirImages(dir: string): string[] {
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
  return fs
    .readdirSync(dir)
    .sort()
    .map((name) => path.join(dir, name))
    .filter((full) => {
      try {
        return fs.statSync(full).isFile() && IMAGE_EXTS.has(path.extname(full).toLowerCase());
      } catch {
        return false;
      }
    });
}

function mergeHdrFrames(
  frames: { rgb: Float32Array; width: number; height: number }[],
  align = true,
  deghost = true
): { u8: Buffer; shifts: { dx: number; dy: number }[] } {
  const n = frames.length;
  const w = frames[0].width;
  const h = frames[0].height;
  const refMeans = frames.map((f) => {
    let sum = 0;
    const pix = w * h;
    for (let i = 0; i < pix; i++) {
      sum += f.rgb[i * 3] * 0.2126 + f.rgb[i * 3 + 1] * 0.7152 + f.rgb[i * 3 + 2] * 0.0722;
    }
    return sum / Math.max(1, pix);
  });
  let refIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(refMeans[i] - 0.5);
    if (d < bestDist) {
      bestDist = d;
      refIdx = i;
    }
  }
  const ref = frames[refIdx].rgb;
  const refLum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    refLum[i] = ref[i * 3] * 0.299 + ref[i * 3 + 1] * 0.587 + ref[i * 3 + 2] * 0.114;
  }

  const accRgb = new Float32Array(w * h * 3);
  const accW = new Float32Array(w * h);
  const shifts: { dx: number; dy: number }[] = [];
  const sig2 = 2 * 0.22 * 0.22;

  for (let idx = 0; idx < n; idx++) {
    const cur = frames[idx].rgb;
    let dx = 0;
    let dy = 0;
    const gain = refMeans[refIdx] / Math.max(0.03, refMeans[idx]);

    if (align && idx !== refIdx && w > 32 && h > 32) {
      const stride = Math.max(4, Math.floor(Math.min(w, h) / 48));
      let bestErr = 1e9;
      for (let sy = -8; sy <= 8; sy += 2) {
        for (let sx = -8; sx <= 8; sx += 2) {
          let err = 0;
          let cnt = 0;
          for (let y = 12; y < h - 12; y += stride) {
            for (let x = 12; x < w - 12; x += stride) {
              const rIdx = y * w + x;
              const cIdx = (y + sy) * w + (x + sx);
              const cLum = Math.min(
                1,
                Math.max(0, (cur[cIdx * 3] * 0.299 + cur[cIdx * 3 + 1] * 0.587 + cur[cIdx * 3 + 2] * 0.114) * gain)
              );
              err += Math.abs(refLum[rIdx] - cLum);
              cnt++;
            }
          }
          const avgErr = err / Math.max(1, cnt);
          if (avgErr < bestErr) {
            bestErr = avgErr;
            dx = sx;
            dy = sy;
          }
        }
      }
    }
    shifts.push({ dx, dy });

    for (let y = 0; y < h; y++) {
      const sy = Math.min(h - 1, Math.max(0, y + dy));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(w - 1, Math.max(0, x + dx));
        const di = y * w + x;
        const si = sy * w + sx;
        const r = cur[si * 3];
        const g = cur[si * 3 + 1];
        const b = cur[si * 3 + 2];

        const well =
          Math.exp(-((r - 0.5) ** 2) / sig2) *
          Math.exp(-((g - 0.5) ** 2) / sig2) *
          Math.exp(-((b - 0.5) ** 2) / sig2);
        const siLeft = sy * w + Math.max(0, sx - 1);
        const gx = Math.abs(g - cur[siLeft * 3 + 1]);
        let weight = Math.max(1e-4, well) * (0.6 + gx * 4.0);

        if (deghost && idx !== refIdx) {
          const cLum = Math.min(1, Math.max(0, (r * 0.299 + g * 0.587 + b * 0.114) * gain));
          const diff = Math.abs(refLum[di] - cLum);
          if (diff > 0.28) {
            weight *= Math.exp(-((diff - 0.28) ** 2) * 28.0);
          }
        }
        accRgb[di * 3] += r * weight;
        accRgb[di * 3 + 1] += g * weight;
        accRgb[di * 3 + 2] += b * weight;
        accW[di] += weight;
      }
    }
  }

  const out = Buffer.allocUnsafe(w * h * 3);
  for (let i = 0; i < w * h * 3; i++) {
    const wv = Math.max(1e-6, accW[Math.floor(i / 3)]);
    const v = Math.min(1, Math.max(0, accRgb[i] / wv));
    const s = v * v * (3 - 2 * v);
    const mixed = Math.min(1, Math.max(0, 0.72 * v + 0.28 * s));
    out[i] = Math.min(255, Math.max(0, Math.round(mixed * 255)));
  }
  return { u8: out, shifts };
}

function mapsKeyFromRequest(req: Request): string {
  for (const k of ['GOOGLE_MAPS_API_KEY', 'VITE_GOOGLE_MAPS_API_KEY', 'MAPS_API_KEY', 'GMP_API_KEY']) {
    const v = String(process.env[k] || '').trim();
    if (v) return v;
  }
  return String(req.header('X-Maps-Api-Key') || '').trim();
}

export function registerLrcRoutes(app: Express): void {
  function mergedPhotos(): Record<string, any>[] {
    return db
      .prepare(
        `SELECT p.*, m.color_label, m.stack_id, m.stack_order, m.gps_lat, m.gps_lon, m.gps_place,
                m.iptc_title, m.iptc_caption, m.iptc_creator, m.iptc_copyright, m.lens_profile
         FROM photos p LEFT JOIN photo_meta_lrc m ON m.photo_id = p.id`
      )
      .all() as Record<string, any>[];
  }

  app.get('/api/lrc/meta', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM photo_meta_lrc').all() as Record<string, any>[];
    const items: Record<string, any> = {};
    for (const r of rows) items[String(r.photo_id)] = r;
    res.json({ items });
  });

  app.patch('/api/lrc/meta/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!getPhotoRow(id)) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const cur = db.prepare('SELECT * FROM photo_meta_lrc WHERE photo_id = ?').get(id) as Record<string, any> | undefined;
    const curD: Record<string, any> = cur
      ? { ...cur }
      : {
          photo_id: id,
          color_label: '',
          stack_id: '',
          stack_order: 0,
          gps_lat: null,
          gps_lon: null,
          gps_place: '',
          iptc_title: '',
          iptc_caption: '',
          iptc_creator: '',
          iptc_copyright: '',
          lens_profile: '',
        };
    for (const k of ['color_label', 'stack_id', 'gps_place', 'iptc_title', 'iptc_caption', 'iptc_creator', 'iptc_copyright', 'lens_profile']) {
      if (k in o) curD[k] = String(o[k] || '').slice(0, 500);
    }
    if ('stack_order' in o) curD.stack_order = Number(o.stack_order || 0) | 0;
    for (const gk of ['gps_lat', 'gps_lon']) {
      if (gk in o) curD[gk] = o[gk] === null || o[gk] === '' ? null : Number(o[gk]);
    }
    db.prepare(
      `INSERT INTO photo_meta_lrc(photo_id,color_label,stack_id,stack_order,gps_lat,gps_lon,gps_place,iptc_title,iptc_caption,iptc_creator,iptc_copyright,lens_profile)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(photo_id) DO UPDATE SET
         color_label=excluded.color_label,stack_id=excluded.stack_id,stack_order=excluded.stack_order,
         gps_lat=excluded.gps_lat,gps_lon=excluded.gps_lon,gps_place=excluded.gps_place,
         iptc_title=excluded.iptc_title,iptc_caption=excluded.iptc_caption,iptc_creator=excluded.iptc_creator,
         iptc_copyright=excluded.iptc_copyright,lens_profile=excluded.lens_profile`
    ).run(
      id,
      curD.color_label,
      curD.stack_id,
      curD.stack_order,
      curD.gps_lat,
      curD.gps_lon,
      curD.gps_place,
      curD.iptc_title,
      curD.iptc_caption,
      curD.iptc_creator,
      curD.iptc_copyright,
      curD.lens_profile
    );
    res.json({ ok: true, meta: curD });
  });

  app.post('/api/lrc/stack', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const ids = Array.isArray(o.ids) ? o.ids.map(Number).filter((x) => x > 0) : [];
    const action = o.action || 'group';
    if (!ids.length) {
      res.status(400).json({ error: 'Select photos first' });
      return;
    }
    if (action === 'unstack') {
      for (const pid of ids) {
        db.prepare("UPDATE photo_meta_lrc SET stack_id = '', stack_order = 0 WHERE photo_id = ?").run(pid);
      }
      res.json({ ok: true, action: 'unstack', count: ids.length });
      return;
    }
    if (ids.length < 2) {
      res.status(400).json({ error: 'Select at least 2 photos to create a stack' });
      return;
    }
    const sid = `stk_${Date.now().toString(16)}`;
    ids.forEach((pid, idx) => {
      db.prepare(
        `INSERT INTO photo_meta_lrc(photo_id, stack_id, stack_order) VALUES(?, ?, ?)
         ON CONFLICT(photo_id) DO UPDATE SET stack_id = excluded.stack_id, stack_order = excluded.stack_order`
      ).run(pid, sid, idx);
    });
    res.json({ ok: true, action: 'group', stack_id: sid, ids });
  });

  app.get('/api/lrc/smart-collections', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM smart_collections ORDER BY LOWER(name)').all() as { id: number; name: string; rules_json: string }[];
    const merged = mergedPhotos();
    const out = rows.map((r) => {
      const rules = JSON.parse(r.rules_json || '[]');
      const matched = evalSmartRules(merged, rules);
      return { id: r.id, name: r.name, rules, count: matched.length, photoIds: matched.map((m) => m.id) };
    });
    res.json(out);
  });

  app.post('/api/lrc/smart-collections', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const name = String(o.name || '').trim().slice(0, 80);
    const rules = Array.isArray(o.rules) ? o.rules : [];
    if (!name) {
      res.status(400).json({ error: 'Smart collection name required' });
      return;
    }
    db.prepare('INSERT INTO smart_collections(name, rules_json) VALUES(?, ?) ON CONFLICT(name) DO UPDATE SET rules_json = excluded.rules_json').run(
      name,
      JSON.stringify(rules)
    );
    const r = db.prepare('SELECT * FROM smart_collections WHERE name = ?').get(name) as { id: number; name: string };
    const matched = evalSmartRules(mergedPhotos(), rules);
    res.json({ id: r.id, name: r.name, rules, count: matched.length, photoIds: matched.map((m) => m.id) });
  });

  app.delete('/api/lrc/smart-collections/:id', (req: Request, res: Response) => {
    db.prepare('DELETE FROM smart_collections WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/lrc/smart-collections/:id/eval', (req: Request, res: Response) => {
    const r = db.prepare('SELECT * FROM smart_collections WHERE id = ?').get(Number(req.params.id)) as
      | { id: number; name: string; rules_json: string }
      | undefined;
    if (!r) {
      res.status(404).json({ error: 'Smart collection not found' });
      return;
    }
    const rules = JSON.parse(r.rules_json || '[]');
    const matched = evalSmartRules(mergedPhotos(), rules);
    res.json({ id: r.id, name: r.name, rules, photoIds: matched.map((m) => m.id) });
  });

  const normLensKey = (val: string) => String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');

  app.get('/api/lrc/lens-profiles/custom', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM custom_lens_profiles ORDER BY updated_at DESC').all() as Record<string, any>[];
    const profiles: Record<string, any> = {};
    for (const r of rows) {
      try {
        const p = JSON.parse(r.profile_json || '{}');
        Object.assign(p, {
          lensKey: r.lens_key,
          lensModel: r.lens_model,
          filename: r.filename,
          updatedAt: r.updated_at,
        });
        profiles[r.lens_key] = p;
      } catch {
        // ignore
      }
    }
    res.json({ profiles });
  });

  app.post('/api/lrc/lens-profiles/custom', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const lensModel = String(o.lensModel || '').trim().slice(0, 240);
    const lensKey = normLensKey(o.lensKey || lensModel);
    const profile = o.profile && typeof o.profile === 'object' ? o.profile : null;
    if (!lensKey || !profile) {
      res.status(400).json({ error: 'lensModel (or lensKey) and profile object are required.' });
      return;
    }
    const filename = String(profile.filename || o.filename || 'custom.lcp').trim().slice(0, 200);
    const stored = { ...profile, lensModel: lensModel || lensKey, lensKey, filename, custom: true };
    db.prepare(
      `INSERT INTO custom_lens_profiles(lens_key, lens_model, filename, profile_json, updated_at)
       VALUES(?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(lens_key) DO UPDATE SET
         lens_model=excluded.lens_model, filename=excluded.filename, profile_json=excluded.profile_json, updated_at=CURRENT_TIMESTAMP`
    ).run(lensKey, lensModel || lensKey, filename, JSON.stringify(stored));
    res.json({ ok: true, lensKey, lensModel: lensModel || lensKey, profile: stored });
  });

  app.delete('/api/lrc/lens-profiles/custom', (req: Request, res: Response) => {
    const lensKey = normLensKey(String(req.query.lensKey || req.query.lensModel || ''));
    if (!lensKey) {
      res.status(400).json({ error: 'lensKey or lensModel query param required.' });
      return;
    }
    db.prepare('DELETE FROM custom_lens_profiles WHERE lens_key = ?').run(lensKey);
    res.json({ ok: true, lensKey });
  });

  app.get('/api/lrc/lens-profiles', (req: Request, res: Response) => {
    const cam = String(req.query.camera || '');
    const lens = String(req.query.lens || '');
    const focal = Number(req.query.focal || 0);
    if (lens) {
      const lkey = normLensKey(lens);
      const crow = db.prepare('SELECT * FROM custom_lens_profiles WHERE lens_key = ?').get(lkey) as Record<string, any> | undefined;
      if (crow) {
        try {
          const p = JSON.parse(crow.profile_json || '{}');
          res.json({
            suggestion: {
              matched: true,
              profile: {
                id: 'custom_' + lkey.replace(/[^a-z0-9]+/g, '_'),
                maker: p.lensMake || 'Custom',
                match: [lens],
                label: p.profileName || crow.filename || lens,
                dsx: Number(p.dsx || 0),
                ca: Number(p.ca || 0),
                vg: Number(p.vg || 0),
                custom: true,
              },
            },
            profiles: CURATED_LENS_PROFILES,
          });
          return;
        } catch {
          // fallback
        }
      }
    }
    if (cam || lens || focal > 0) {
      res.json({ suggestion: matchLensProfile(cam, lens, focal), profiles: CURATED_LENS_PROFILES });
      return;
    }
    res.json({ profiles: CURATED_LENS_PROFILES });
  });

  app.post('/api/lrc/lens-profiles/import-lcp', (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const content = String(o.content || '');
      const filename = String(o.filename || 'custom.lcp').trim().slice(0, 200);
      if (!content.trim()) {
        res.status(400).json({ error: 'Lens profile file content is empty.' });
        return;
      }
      const parsed = parseAdobeLcpXml(content, filename);
      const lensModel = String(o.lensModel || parsed.lensModel || filename).trim().slice(0, 240);
      const lensKey = normLensKey(o.lensKey || lensModel);
      const stored = { ...parsed, lensModel, lensKey, custom: true };
      db.prepare(
        `INSERT INTO custom_lens_profiles(lens_key, lens_model, filename, profile_json, updated_at)
         VALUES(?, ?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(lens_key) DO UPDATE SET
           lens_model=excluded.lens_model, filename=excluded.filename, profile_json=excluded.profile_json, updated_at=CURRENT_TIMESTAMP`
      ).run(lensKey, lensModel, filename, JSON.stringify(stored));
      res.json({ ok: true, lensKey, lensModel, profile: stored });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Failed to parse Adobe .LCP / Lensfun XML profile.' });
    }
  });

  app.get('/api/lrc/camera-profiles', (_req: Request, res: Response) => {
    res.json({ profiles: CAMERA_COLOR_PROFILES, totalLensProfiles: CURATED_LENS_PROFILES.length });
  });

  app.post('/api/lrc/lut/parse', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const fn = String(o.filename || '').toLowerCase();
    const content = String(o.content || '');
    if (!content.trim()) {
      res.status(400).json({ error: 'Empty file' });
      return;
    }
    try {
      if (fn.endsWith('.xmp') || content.includes('<x:xmpmeta') || content.includes('crs:')) {
        const full = parseLrcXmpSidecar(content);
        const out: Record<string, any> = { kind: 'xmp', name: full.name, V: full.V };
        if (full.lrc) out.lrc = full.lrc;
        if (full.pts) out.pts = full.pts;
        res.json(out);
      } else if (fn.endsWith('.lrtemplate') || (content.includes('s = {') && content.includes('value = {'))) {
        const titleM = /\btitle\s*=\s*"([^"]+)"/.exec(content);
        const name = (titleM ? titleM[1] : path.basename(String(o.filename || 'Lightroom Preset'), '.lrtemplate')).slice(0, 90);
        const parsed = parseLrLuaDevelopTable(content);
        res.json({ kind: 'xmp', format: 'lrtemplate', name, ...parsed });
      } else {
        res.json({ kind: 'cube', ...parseCubeLut(content) });
      }
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Parse failed' });
    }
  });

  app.post('/api/lrc/hdr-merge', async (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const ids = Array.isArray(o.ids) ? o.ids.map(Number).filter((x) => x > 0) : [];
      if (ids.length < 2 || ids.length > 6) {
        res.status(400).json({ error: 'Select 2 to 6 exposure-bracketed photos for HDR merge' });
        return;
      }
      const maxEdge = Math.min(2400, Math.max(400, Number(o.maxEdge || 1800) | 0));
      const rows = ids.map((i) => getPhotoRow(i)).filter(Boolean) as NonNullable<ReturnType<typeof getPhotoRow>>[];
      if (rows.length < 2) {
        res.status(404).json({ error: 'Photos not found' });
        return;
      }

      const frames: { rgb: Float32Array; width: number; height: number }[] = [];
      let w0 = 0;
      let h0 = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const sid = sourceId(r);
        const data = fs.readFileSync(resolveOriginalPath(r));
        const dec = await decodeSrgbRgbBuffer(data, r.ext, maxEdge);
        let rawRgb = dec.rgb;
        let w = dec.width;
        let h = dec.height;
        if (i === 0) {
          w0 = w;
          h0 = h;
        } else if (w !== w0 || h !== h0) {
          rawRgb = await sharp(rawRgb, { raw: { width: w, height: h, channels: 3 } })
            .resize(w0, h0, { fit: 'fill' })
            .raw()
            .toBuffer();
          w = w0;
          h = h0;
        }
        const f32 = new Float32Array(rawRgb.length);
        for (let k = 0; k < rawRgb.length; k++) f32[k] = rawRgb[k] / 255;
        frames.push({ rgb: f32, width: w, height: h });
      }

      const { u8, shifts } = mergeHdrFrames(frames, o.align !== false, o.deghost !== false);
      const jpegBuf = await sharp(u8, { raw: { width: w0, height: h0, channels: 3 } })
        .jpeg({ quality: 96 })
        .toBuffer();
      const base = String(rows[0].filename || 'hdr').replace(/\.[^.]+$/, '');
      const hdrName = `${base}-hdr.jpg`;
      const kw = `${rows[0].keywords || ''}, hdr`.replace(/^,\s*/, '').trim();
      const nid = await addPhotoToLibrary(jpegBuf, hdrName, 'jpg', kw);
      db.prepare('UPDATE photos SET camera=?,lens=?,focal=?,fnum=?,iso=?,taken=? WHERE id=?').run(
        rows[0].camera,
        rows[0].lens,
        rows[0].focal,
        rows[0].fnum,
        rows[0].iso,
        rows[0].taken,
        nid
      );
      res.json({
        ok: true,
        id: nid,
        filename: hdrName,
        width: w0,
        height: h0,
        shifts,
        message: `Merged ${rows.length} exposures into "${hdrName}" (${w0} x ${h0}).`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'HDR merge failed' });
    }
  });

  app.post('/api/lrc/panorama-merge', async (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const rawIds = Array.isArray(o.ids) ? o.ids : Array.isArray(o.photoIds) ? o.photoIds : [];
      const ids = rawIds.map(Number).filter((x: number) => x > 0);
      if (ids.length < 2 || ids.length > 6) {
        res.status(400).json({ error: 'Select 2 to 6 overlapping photos for Panorama merge' });
        return;
      }
      const rows = ids.map((i: number) => getPhotoRow(i)).filter(Boolean) as NonNullable<ReturnType<typeof getPhotoRow>>[];
      if (rows.length < 2) {
        res.status(404).json({ error: 'Photos not found' });
        return;
      }
      const maxEdge = Math.min(2000, Math.max(400, Number(o.maxEdge || 1400) | 0));
      const frames: { rgb: Buffer; width: number; height: number }[] = [];
      let baseH = 0;

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const data = fs.readFileSync(resolveOriginalPath(r));
        const dec = await decodeSrgbRgbBuffer(data, r.ext, maxEdge);
        if (i === 0) {
          baseH = dec.height;
          frames.push(dec);
        } else if (dec.height !== baseH) {
          const tw = Math.max(8, Math.round((dec.width * baseH) / Math.max(1, dec.height)));
          const resized = await sharp(dec.rgb, { raw: { width: dec.width, height: dec.height, channels: 3 } })
            .resize(tw, baseH, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
            .raw()
            .toBuffer();
          frames.push({ rgb: resized, width: tw, height: baseH });
        } else {
          frames.push(dec);
        }
      }

      const offsets: [number, number, number][] = [[0, 0, 1.0]];
      for (let i = 1; i < frames.length; i++) {
        const A = frames[i - 1];
        const B = frames[i];
        const sh = Math.min(A.height, B.height);
        const sw = Math.min(A.width, B.width);
        const minOv = Math.max(12, Math.round(sw * 0.14));
        const maxOv = Math.max(16, Math.round(sw * 0.65));
        let bestOx = Math.round(A.width * 0.65);
        let bestOy = 0;
        let bestSad = 1e18;
        const ovStep = Math.max(2, Math.floor((maxOv - minOv) / 16));
        const dyMax = Math.max(2, Math.round(sh * 0.08));
        const dyStep = Math.max(1, Math.round(sh * 0.02));
        const ya0 = Math.round(sh * 0.14);
        const ya1 = Math.round(sh * 0.86);

        for (let ov = minOv; ov <= maxOv; ov += ovStep) {
          const colStep = Math.max(2, Math.floor(ov / 24));
          for (let dy = -dyMax; dy <= dyMax; dy += dyStep) {
            const yb0 = Math.max(0, ya0 - dy);
            const yb1 = Math.min(B.height, ya1 - dy);
            const span = Math.min(ya1 - ya0, yb1 - yb0);
            if (span < 8) continue;
            let sadSum = 0;
            let cnt = 0;
            for (let yOff = 0; yOff < span; yOff += 2) {
              const ya = ya0 + yOff;
              const yb = yb0 + yOff;
              for (let x = 0; x < ov; x += colStep) {
                const ax = A.width - ov + x;
                const aIdx = (ya * A.width + ax) * 3;
                const bIdx = (yb * B.width + x) * 3;
                const lumA = (A.rgb[aIdx] + A.rgb[aIdx + 1] + A.rgb[aIdx + 2]) / 3;
                const lumB = (B.rgb[bIdx] + B.rgb[bIdx + 1] + B.rgb[bIdx + 2]) / 3;
                sadSum += Math.abs(lumA - lumB);
                cnt++;
              }
            }
            const sad = sadSum / Math.max(1, cnt);
            if (sad < bestSad) {
              bestSad = sad;
              bestOx = A.width - ov;
              bestOy = dy;
            }
          }
        }
        const prev = offsets[offsets.length - 1];
        offsets.push([prev[0] + bestOx, prev[1] + bestOy, 1.0]);
      }

      const minY = Math.min(...offsets.map((o) => o[1]));
      const maxY = Math.max(...frames.map((fr, i) => offsets[i][1] + fr.height));
      const totW = Math.max(...frames.map((fr, i) => offsets[i][0] + fr.width));
      const outW = Math.min(4800, totW);
      const outH = Math.max(16, maxY - minY);

      const accRgb = new Float32Array(outW * outH * 3);
      const accW = new Float32Array(outW * outH);

      for (let i = 0; i < frames.length; i++) {
        const fr = frames[i];
        const [dx, dy, gain] = offsets[i];
        const ox = Math.min(outW - 1, dx);
        const oy = dy - minY;
        const ew = Math.max(8, Math.round(fr.width * 0.2));
        const xw = new Float32Array(fr.width).fill(1);
        if (i > 0) {
          for (let x = 0; x < ew && x < fr.width; x++) {
            xw[x] = Math.min(xw[x], 0.5 - 0.5 * Math.cos((Math.PI * x) / ew));
          }
        }
        if (i < frames.length - 1) {
          for (let x = 0; x < ew && x < fr.width; x++) {
            const idx = fr.width - ew + x;
            if (idx >= 0) xw[idx] = Math.min(xw[idx], 0.5 - 0.5 * Math.cos((Math.PI * (ew - 1 - x)) / ew));
          }
        }

        const wSlice = Math.min(fr.width, outW - ox);
        if (wSlice <= 0) continue;
        for (let y = 0; y < fr.height; y++) {
          const ty = oy + y;
          if (ty < 0 || ty >= outH) continue;
          for (let x = 0; x < wSlice; x++) {
            const tx = ox + x;
            const wgt = Math.max(0.01, xw[x]);
            const si = (y * fr.width + x) * 3;
            const di = ty * outW + tx;
            accRgb[di * 3] += fr.rgb[si] * gain * wgt;
            accRgb[di * 3 + 1] += fr.rgb[si + 1] * gain * wgt;
            accRgb[di * 3 + 2] += fr.rgb[si + 2] * gain * wgt;
            accW[di] += wgt;
          }
        }
      }

      let outU8: Buffer = Buffer.allocUnsafe(outW * outH * 3);
      const validMask = new Uint8Array(outW * outH);
      for (let i = 0; i < outW * outH; i++) {
        const wgt = accW[i];
        if (wgt > 0) {
          validMask[i] = 1;
          const den = Math.max(1e-5, wgt);
          outU8[i * 3] = Math.min(255, Math.max(0, Math.round(accRgb[i * 3] / den)));
          outU8[i * 3 + 1] = Math.min(255, Math.max(0, Math.round(accRgb[i * 3 + 1] / den)));
          outU8[i * 3 + 2] = Math.min(255, Math.max(0, Math.round(accRgb[i * 3 + 2] / den)));
        } else {
          outU8[i * 3] = 0;
          outU8[i * 3 + 1] = 0;
          outU8[i * 3 + 2] = 0;
        }
      }

      const boundaryWarp = Math.max(0, Math.min(100, Number(o.boundaryWarp ?? 85)));
      if (boundaryWarp > 0) {
        outU8 = warpPanoramaBoundaries(outU8, validMask, outW, outH, boundaryWarp);
      }

      const jpegBuf = await sharp(outU8, { raw: { width: outW, height: outH, channels: 3 } })
        .jpeg({ quality: 95 })
        .toBuffer();
      const base = String(rows[0].filename || 'panorama').replace(/\.[^.]+$/, '');
      const panoName = `${base}-pano.jpg`;
      const kw = `${rows[0].keywords || ''}, panorama`.replace(/^,\s*/, '').trim();
      const nid = await addPhotoToLibrary(jpegBuf, panoName, 'jpg', kw);
      res.json({
        ok: true,
        id: nid,
        filename: panoName,
        width: outW,
        height: outH,
        boundaryWarp,
        message: `Stitched ${rows.length} frames into "${panoName}" (${outW} x ${outH}, Boundary Warp ${boundaryWarp}%).`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Panorama merge failed' });
    }
  });

  app.post('/api/lrc/super-res/:pid', async (req: Request, res: Response) => {
    try {
      const pid = Number(req.params.pid);
      const r = getPhotoRow(pid);
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const data = fs.readFileSync(resolveOriginalPath(r));
      const dec = await decodeSrgbRgbBuffer(data, r.ext, 2000);
      const rw = Math.max(2, Math.min(4096, Math.round(dec.width * 2)));
      const rh = Math.max(2, Math.min(4096, Math.round(dec.height * 2)));
      const jpegBuf = await sharp(dec.rgb, { raw: { width: dec.width, height: dec.height, channels: 3 } })
        .resize(rw, rh, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
        .sharpen({ sigma: 0.9 })
        .jpeg({ quality: 96 })
        .toBuffer();

      const base = String(r.filename || `photo-${pid}`).replace(/\.[^.]+$/, '');
      const srName = `${base}-2xSR.jpg`;
      const kw = `${r.keywords || ''}, super-res, 2x`.replace(/^,\s*/, '').trim();
      const nid = await addPhotoToLibrary(jpegBuf, srName, 'jpg', kw);
      db.prepare('UPDATE photos SET camera=?,lens=?,focal=?,fnum=?,iso=?,taken=?,edit=?,rating=?,flag=? WHERE id=?').run(
        r.camera,
        r.lens,
        r.focal,
        r.fnum,
        r.iso,
        r.taken,
        r.edit,
        r.rating,
        r.flag,
        nid
      );
      res.json({
        ok: true,
        id: nid,
        filename: srName,
        sourceWidth: dec.width,
        sourceHeight: dec.height,
        width: rw,
        height: rh,
        message: `Enhanced "${r.filename}" to 2x Super Resolution "${srName}" (${rw}x${rh}).`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Super resolution failed' });
    }
  });

  app.get('/api/lrc/tether/status', (_req: Request, res: Response) => {
    const folders = db.prepare('SELECT * FROM watch_folders ORDER BY id DESC').all();
    const pending = scanDirImages(TETHER_DIR).map((p) => path.basename(p));
    res.json({
      gphoto2Installed: false,
      gphoto2Path: null,
      cameras: [],
      watchDir: TETHER_DIR,
      pendingCount: pending.length,
      pendingFiles: pending,
      watchFolders: folders,
      note: 'Watched Tether Folder is active and imports shots immediately.',
    });
  });

  const isForbiddenSystemOrAppDir = (resolvedDir: string): boolean => {
    const clean = path.resolve(resolvedDir);
    const forbiddenExact = new Set(['/', '/etc', '/proc', '/sys', '/dev', '/root', '/var', '/boot', '/bin', '/sbin', '/usr', '/lib', '/lib64', path.resolve(APP_ROOT)]);
    if (forbiddenExact.has(clean)) return true;
    const forbiddenPrefixes = ['/etc/', '/proc/', '/sys/', '/dev/', '/root/', '/var/run/', '/var/log/', path.resolve(APP_ROOT, 'server'), path.resolve(APP_ROOT, '.git'), path.resolve(APP_ROOT, 'node_modules')];
    if (forbiddenPrefixes.some((p) => clean === p || clean.startsWith(p + path.sep))) return true;
    if (/[/\\]\.(git|env|ssh|gnupg|aws|config)([/\\]|$)/i.test(clean)) return true;
    return false;
  };

  app.post('/api/lrc/tether/poll', async (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const rawDir = String(o.dir || '').trim();
    const resolvedDir = rawDir ? path.resolve(rawDir) : path.resolve(TETHER_DIR);
    if (rawDir && isForbiddenSystemOrAppDir(resolvedDir)) {
      res.status(403).json({ error: 'Access to system or application internal directories is not permitted.' });
      return;
    }
    const dir = resolvedDir;
    const files = scanDirImages(dir);
    const imported: { id: number; filename: string }[] = [];
    let skipped = 0;
    for (const f of files) {
      try {
        const bn = path.basename(f);
        const ext = path.extname(bn).replace(/^\./, '').toLowerCase() || 'jpg';
        const before = (db.prepare('SELECT COUNT(*) AS n FROM photos').get() as { n: number }).n;
        const pid = await addPhotoToLibrary(fs.readFileSync(f), bn, ext, 'tethered');
        const after = (db.prepare('SELECT COUNT(*) AS n FROM photos').get() as { n: number }).n;
        if (after > before) imported.push({ id: pid, filename: bn });
        else skipped++;
      } catch {
        skipped++;
      }
    }
    res.json({ imported, skipped, scanned: files.length, folder: dir });
  });

  app.post('/api/lrc/tether/upload', rawBinary, async (req: Request, res: Response) => {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!raw.length) {
      res.status(400).json({ error: 'Empty payload' });
      return;
    }
    const fn = path.basename(String(req.query.filename || `tether-${Date.now()}.jpg`)).replace(/[^a-zA-Z0-9._-]/g, '_');
    const dest = path.join(TETHER_DIR, fn);
    fs.writeFileSync(dest, raw);
    const ext = path.extname(fn).replace(/^\./, '').toLowerCase() || 'jpg';
    try {
      const pid = await addPhotoToLibrary(raw, fn, ext, 'tethered');
      res.json({ ok: true, id: pid, filename: fn, watchPath: dest });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'Tether upload failed' });
    }
  });

  app.get('/api/lrc/watch-folders', (_req: Request, res: Response) => {
    res.json(db.prepare('SELECT * FROM watch_folders ORDER BY id DESC').all());
  });

  app.post('/api/lrc/watch-folders', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const rawFolder = String(o.folder || '').trim();
    const folder = rawFolder ? path.resolve(rawFolder) : '';
    if (!folder || isForbiddenSystemOrAppDir(folder) || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) {
      res.status(400).json({ error: 'Please specify an existing accessible photography directory' });
      return;
    }
    db.prepare('INSERT INTO watch_folders(folder, auto_import) VALUES(?, 1) ON CONFLICT(folder) DO UPDATE SET auto_import = 1').run(folder);
    res.json(db.prepare('SELECT * FROM watch_folders WHERE folder = ?').get(folder));
  });

  app.delete('/api/lrc/watch-folders/:id', (req: Request, res: Response) => {
    db.prepare('DELETE FROM watch_folders WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/lrc/folders/sync', async (_req: Request, res: Response) => {
    const folderRows = db.prepare('SELECT folder FROM watch_folders').all() as { folder: string }[];
    const dirs = [TETHER_DIR, ...folderRows.map((r) => r.folder)];
    const imported: { id: number; filename: string; folder: string }[] = [];
    for (const d of dirs) {
      for (const f of scanDirImages(d)) {
        try {
          const bn = path.basename(f);
          const ext = path.extname(bn).replace(/^\./, '').toLowerCase() || 'jpg';
          const before = (db.prepare('SELECT COUNT(*) AS n FROM photos').get() as { n: number }).n;
          const pid = await addPhotoToLibrary(fs.readFileSync(f), bn, ext, 'folder-sync');
          const after = (db.prepare('SELECT COUNT(*) AS n FROM photos').get() as { n: number }).n;
          if (after > before) imported.push({ id: pid, filename: bn, folder: d });
        } catch {
          // ignore invalid file
        }
      }
      db.prepare('UPDATE watch_folders SET last_scan = CURRENT_TIMESTAMP WHERE folder = ?').run(d);
    }
    res.json({ ok: true, imported, foldersScanned: dirs.length });
  });

  app.get('/api/lrc/integrity/missing', (_req: Request, res: Response) => {
    const masters = db.prepare('SELECT id, filename, ext, source_path FROM photos WHERE master IS NULL').all() as { id: number; filename: string; ext: string; source_path?: string | null }[];
    const missing = masters.filter((m) => !fs.existsSync(resolveOriginalPath(m)));
    res.json({ total: masters.length, missing });
  });

  app.post('/api/lrc/integrity/relink/:id', rawBinary, async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const r = getPhotoRow(id);
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!raw.length) {
      res.status(400).json({ error: 'Missing payload' });
      return;
    }
    const ext = String(req.query.ext || r.ext || 'jpg').toLowerCase();
    fs.writeFileSync(libPath('originals', id, ext), raw);
    const { thumbJpeg } = await generateThumbAndScore(raw, ext);
    fs.writeFileSync(libPath('thumbs', id), thumbJpeg);
    db.prepare('UPDATE photos SET ext = ? WHERE id = ?').run(ext, id);
    res.json({ ok: true, id, ext, message: `Relinked "${r.filename}".` });
  });

  const applyColorspaceCompensation8 = (rgb: Buffer, colorspace: string) => {
    const cs = String(colorspace || 'srgb').toLowerCase();
    if (cs === 'srgb' || !['p3', 'adobergb', 'prophoto'].includes(cs)) return rgb;
    // Approximate sRGB linear -> wide-gamut primary adaptation matrices (keeps wide-gamut deliverables saturated cleanly)
    const mat: Record<string, number[]> = {
      p3: [0.8225, 0.1774, 0.0001, 0.0332, 0.9669, 0.0, 0.0171, 0.0724, 0.9105],
      adobergb: [0.7152, 0.2848, 0.0, 0.0, 1.0, 0.0, 0.0412, 0.0956, 0.8632],
      prophoto: [0.5293, 0.3301, 0.1406, 0.0984, 0.8735, 0.0281, 0.0169, 0.1177, 0.8654],
    };
    const m = mat[cs];
    const out = Buffer.allocUnsafe(rgb.length);
    for (let i = 0; i < rgb.length; i += 3) {
      const r = Math.pow(rgb[i] / 255, 2.2);
      const g = Math.pow(rgb[i + 1] / 255, 2.2);
      const b = Math.pow(rgb[i + 2] / 255, 2.2);
      const nr = Math.max(0, Math.min(1, m[0] * r + m[1] * g + m[2] * b));
      const ng = Math.max(0, Math.min(1, m[3] * r + m[4] * g + m[5] * b));
      const nb = Math.max(0, Math.min(1, m[6] * r + m[7] * g + m[8] * b));
      out[i] = Math.round(Math.pow(nr, 1 / 2.2) * 255);
      out[i + 1] = Math.round(Math.pow(ng, 1 / 2.2) * 255);
      out[i + 2] = Math.round(Math.pow(nb, 1 / 2.2) * 255);
    }
    return out;
  };

  const resolveExportMetaFromReq = async (req: Request): Promise<ExportMetadataOptions> => {
    const metaMode = String(req.query.meta || 'all').toLowerCase();
    if (metaMode === 'none') {
      return { includeMetadata: false, stripGps: true };
    }
    const photoId = Number(req.query.photoId || req.headers['x-photo-id'] || 0);
    const stripGps = req.query.stripGps === '1' || req.query.stripGps === 'true' || metaMode === 'noloc' || metaMode === 'copyright';
    const onlyCopyright = metaMode === 'copyright';
    const creator = String(req.query.creator || req.headers['x-meta-creator'] || '').slice(0, 160);
    const copyright = String(req.query.copyright || req.headers['x-meta-copyright'] || '').slice(0, 240);
    const keywords = String(req.query.keywords || req.headers['x-meta-keywords'] || '').slice(0, 300);
    const rawMasterNote = req.query.rawMaster === '1'
      ? 'Photorium RAW High-Precision Preservation (16-bit Archival Master TIFF)'
      : '';

    let srcMeta: SourceMetadataInfo | null = null;
    if (photoId > 0) {
      const r = getPhotoRow(photoId);
      if (r) {
        const origPath = resolveOriginalPath(r);
        if (fs.existsSync(origPath)) {
          srcMeta = await extractSourceMetadata(fs.readFileSync(origPath), r.ext);
        } else {
          srcMeta = {
            camera: r.camera || null,
            make: null,
            model: r.camera || null,
            lens: r.lens || null,
            software: null,
            taken: r.taken || null,
            focal: r.focal || null,
            fnum: r.fnum || null,
            shutter: r.shutter || null,
            iso: r.iso || null,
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
        }
      }
    }
    if (onlyCopyright && srcMeta) {
      srcMeta = {
        ...srcMeta,
        make: null,
        model: null,
        camera: null,
        lens: null,
        focal: null,
        fnum: null,
        shutter: null,
        iso: null,
        gps: { lat: null, lon: null, alt: null },
      };
    }
    return {
      includeMetadata: true,
      stripGps,
      creator,
      copyright,
      keywords,
      software: 'Photorium Studio',
      rawMasterNote,
      source: srcMeta,
    };
  };

  app.post('/api/lrc/export/icc', rawBinary, async (req: Request, res: Response) => {
    try {
      const w = Number(req.query.w || 0) | 0;
      const h = Number(req.query.h || 0) | 0;
      const quality = Math.max(60, Math.min(100, Number(req.query.q || 95) | 0));
      const cs = String(req.query.colorspace || 'srgb').toLowerCase();
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (w < 1 || h < 1 || raw.length < w * h * 3) {
        res.status(400).json({ error: 'Invalid dimensions or pixel payload' });
        return;
      }
      let rgb: Buffer;
      if (raw.length >= w * h * 4) {
        rgb = Buffer.allocUnsafe(w * h * 3);
        for (let i = 0; i < w * h; i++) {
          rgb[i * 3] = raw[i * 4];
          rgb[i * 3 + 1] = raw[i * 4 + 1];
          rgb[i * 3 + 2] = raw[i * 4 + 2];
        }
      } else {
        rgb = raw.subarray(0, w * h * 3);
      }
      rgb = applyColorspaceCompensation8(rgb, cs);
      const targetSpace = cs === 'p3' ? 'p3' : 'srgb';
      let jpeg: Buffer = Buffer.from(await sharp(rgb, { raw: { width: w, height: h, channels: 3 } })
        .toColorspace(targetSpace as any)
        .jpeg({ quality, mozjpeg: true })
        .toBuffer());
      const expMeta = await resolveExportMetaFromReq(req);
      if (expMeta.includeMetadata !== false) {
        jpeg = Buffer.from(injectJpegMetadata(jpeg, buildExifTiffBytes(expMeta), buildXmpPacket(expMeta)));
      }
      const fn = path.basename(String(req.query.name || `export-${cs}.jpg`)).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.set('Content-Type', 'image/jpeg');
      res.set('Content-Disposition', `attachment; filename="${fn}"`);
      res.send(jpeg);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Color space export failed' });
    }
  });

  app.post('/api/lrc/export/tiff', rawBinary, async (req: Request, res: Response) => {
    try {
      const w = Number(req.query.w || 0) | 0;
      const h = Number(req.query.h || 0) | 0;
      const bits: 8 | 16 = Number(req.query.bits || 8) === 16 ? 16 : 8;
      const ch = Number(req.query.channels || 4) | 0;
      const cs = String(req.query.colorspace || 'srgb').toLowerCase();
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (w < 1 || h < 1 || !raw.length) {
        res.status(400).json({ error: 'Invalid dimensions or pixel payload' });
        return;
      }

      let rgb: Buffer;
      if (bits === 16) {
        if (ch === 3 && raw.length >= w * h * 6) {
          rgb = raw.subarray(0, w * h * 6);
        } else if (raw.length >= w * h * 8) {
          rgb = Buffer.allocUnsafe(w * h * 6);
          for (let i = 0; i < w * h; i++) {
            raw.copy(rgb, i * 6, i * 8, i * 8 + 6);
          }
        } else {
          const u8 = Buffer.allocUnsafe(w * h * 3);
          const s = ch === 3 ? 3 : 4;
          for (let i = 0; i < w * h; i++) {
            u8[i * 3] = raw[i * s];
            u8[i * 3 + 1] = raw[i * s + 1];
            u8[i * 3 + 2] = raw[i * s + 2];
          }
          const comp = applyColorspaceCompensation8(u8, cs);
          rgb = Buffer.allocUnsafe(w * h * 6);
          for (let i = 0; i < w * h; i++) {
            rgb.writeUInt16LE(comp[i * 3] * 257, i * 6);
            rgb.writeUInt16LE(comp[i * 3 + 1] * 257, i * 6 + 2);
            rgb.writeUInt16LE(comp[i * 3 + 2] * 257, i * 6 + 4);
          }
        }
      } else {
        if (ch === 3 && raw.length >= w * h * 3) {
          rgb = raw.subarray(0, w * h * 3);
        } else {
          rgb = Buffer.allocUnsafe(w * h * 3);
          for (let i = 0; i < w * h; i++) {
            rgb[i * 3] = raw[i * 4];
            rgb[i * 3 + 1] = raw[i * 4 + 1];
            rgb[i * 3 + 2] = raw[i * 4 + 2];
          }
        }
        rgb = applyColorspaceCompensation8(rgb, cs);
      }

      const expMeta = await resolveExportMetaFromReq(req);
      const tiff = buildTiffWithMetadata(rgb, w, h, bits, expMeta);
      const fn = path.basename(String(req.query.name || 'export.tif')).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.set('Content-Type', 'image/tiff');
      res.set('Content-Disposition', `attachment; filename="${fn}"`);
      res.send(tiff);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'TIFF export failed' });
    }
  });

  app.post('/api/lrc/export/png8', rawBinary, async (req: Request, res: Response) => {
    try {
      const w = Number(req.query.w || 0) | 0;
      const h = Number(req.query.h || 0) | 0;
      const ch = Number(req.query.channels || 4) | 0;
      const cs = String(req.query.colorspace || 'srgb').toLowerCase();
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (w < 1 || h < 1 || !raw.length) {
        res.status(400).json({ error: 'Invalid dimensions or pixel payload' });
        return;
      }
      const u8 = Buffer.allocUnsafe(w * h * 3);
      const s = ch === 3 ? 3 : 4;
      for (let i = 0; i < w * h; i++) {
        u8[i * 3] = raw[i * s];
        u8[i * 3 + 1] = raw[i * s + 1];
        u8[i * 3 + 2] = raw[i * s + 2];
      }
      const comp = applyColorspaceCompensation8(u8, cs);
      let pngBytes: Buffer = Buffer.from(await sharp(comp, { raw: { width: w, height: h, channels: 3 } })
        .png({ compressionLevel: 6 })
        .toBuffer());
      const expMeta = await resolveExportMetaFromReq(req);
      if (expMeta.includeMetadata !== false) {
        pngBytes = Buffer.from(injectPngMetadataChunks(pngBytes, buildExifTiffBytes(expMeta), buildXmpPacket(expMeta)));
      }
      const fn = path.basename(String(req.query.name || 'export.png')).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.set('Content-Type', 'image/png');
      res.set('Content-Disposition', `attachment; filename="${fn}"`);
      res.send(pngBytes);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'PNG export failed' });
    }
  });

  app.post('/api/lrc/export/png16', rawBinary, async (req: Request, res: Response) => {
    try {
      const w = Number(req.query.w || 0) | 0;
      const h = Number(req.query.h || 0) | 0;
      const ch = Number(req.query.channels || 4) | 0;
      const cs = String(req.query.colorspace || 'srgb').toLowerCase();
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (w < 1 || h < 1 || !raw.length) {
        res.status(400).json({ error: 'Invalid payload' });
        return;
      }

      let rgb16: Buffer;
      if (raw.length >= w * h * 8) {
        rgb16 = Buffer.allocUnsafe(w * h * 6);
        for (let i = 0; i < w * h; i++) {
          raw.copy(rgb16, i * 6, i * 8, i * 8 + 6);
        }
      } else if (ch === 3 && raw.length >= w * h * 6) {
        rgb16 = raw.subarray(0, w * h * 6);
      } else {
        const u8 = Buffer.allocUnsafe(w * h * 3);
        const s = ch === 3 ? 3 : 4;
        for (let i = 0; i < w * h; i++) {
          u8[i * 3] = raw[i * s];
          u8[i * 3 + 1] = raw[i * s + 1];
          u8[i * 3 + 2] = raw[i * s + 2];
        }
        const comp = applyColorspaceCompensation8(u8, cs);
        rgb16 = Buffer.allocUnsafe(w * h * 6);
        for (let i = 0; i < w * h; i++) {
          rgb16.writeUInt16LE(comp[i * 3] * 257, i * 6);
          rgb16.writeUInt16LE(comp[i * 3 + 1] * 257, i * 6 + 2);
          rgb16.writeUInt16LE(comp[i * 3 + 2] * 257, i * 6 + 4);
        }
      }
      let pngBytes: Buffer = Buffer.from(await buildPng16Bytes(rgb16, w, h));
      const expMeta = await resolveExportMetaFromReq(req);
      if (expMeta.includeMetadata !== false) {
        pngBytes = Buffer.from(injectPngMetadataChunks(pngBytes, buildExifTiffBytes(expMeta), buildXmpPacket(expMeta)));
      }
      const fn = path.basename(String(req.query.name || 'export-16bit.png')).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.set('Content-Type', 'image/png');
      res.set('Content-Disposition', `attachment; filename="${fn}"`);
      res.send(pngBytes);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || '16-bit PNG export failed' });
    }
  });

  app.post('/api/lrc/export/webp', rawBinary, async (req: Request, res: Response) => {
    try {
      const w = Number(req.query.w || 0) | 0;
      const h = Number(req.query.h || 0) | 0;
      const ch = Number(req.query.channels || 4) | 0;
      const quality = Math.max(60, Math.min(100, Number(req.query.q || 95) | 0));
      const lossless = req.query.lossless === '1' || quality >= 100;
      const cs = String(req.query.colorspace || 'srgb').toLowerCase();
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (w < 1 || h < 1 || !raw.length) {
        res.status(400).json({ error: 'Invalid dimensions or pixel payload' });
        return;
      }
      const u8 = Buffer.allocUnsafe(w * h * 3);
      const s = ch === 3 ? 3 : 4;
      for (let i = 0; i < w * h; i++) {
        u8[i * 3] = raw[i * s];
        u8[i * 3 + 1] = raw[i * s + 1];
        u8[i * 3 + 2] = raw[i * s + 2];
      }
      const comp = applyColorspaceCompensation8(u8, cs);
      let webpBytes: Buffer = Buffer.from(await sharp(comp, { raw: { width: w, height: h, channels: 3 } })
        .webp({ quality, lossless })
        .toBuffer());
      const expMeta = await resolveExportMetaFromReq(req);
      if (expMeta.includeMetadata !== false) {
        webpBytes = Buffer.from(injectWebpMetadata(webpBytes, buildExifTiffBytes(expMeta), buildXmpPacket(expMeta), w, h));
      }
      const fn = path.basename(String(req.query.name || 'export.webp')).replace(/[^a-zA-Z0-9._-]/g, '_');
      res.set('Content-Type', 'image/webp');
      res.set('Content-Disposition', `attachment; filename="${fn}"`);
      res.send(webpBytes);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'WebP export failed' });
    }
  });

  app.post('/api/lrc/web-gallery', async (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const title = String(o.title || 'Photorium Web Gallery').slice(0, 120);
    const theme = ['dark', 'light', 'film'].includes(o.theme) ? o.theme : 'dark';
    const ids = Array.isArray(o.ids) ? o.ids.map(Number) : [];
    let rows = db
      .prepare('SELECT p.*, m.iptc_title, m.iptc_caption FROM photos p LEFT JOIN photo_meta_lrc m ON m.photo_id = p.id ORDER BY p.id')
      .all() as Record<string, any>[];
    if (ids.length) {
      const idSet = new Set(ids);
      rows = rows.filter((r) => idSet.has(r.id));
    }

    const items: { caption: string; exif: string; dataUri: string }[] = [];
    for (const r of rows.slice(0, 60)) {
      const p = resolveOriginalPath({ id: Number(r.id), master: r.master, ext: r.ext, source_path: r.source_path });
      if (!fs.existsSync(p)) continue;
      try {
        const dec = await decodeSrgbRgbBuffer(fs.readFileSync(p), r.ext, 1200);
        const jpeg = await sharp(dec.rgb, { raw: { width: dec.width, height: dec.height, channels: 3 } })
          .jpeg({ quality: 86 })
          .toBuffer();
        const du = `data:image/jpeg;base64,${jpeg.toString('base64')}`;
        const parts = [
          r.camera,
          r.focal ? `${Math.round(r.focal)}mm` : null,
          r.fnum ? `f/${r.fnum}` : null,
          r.iso ? `ISO ${r.iso}` : null,
        ].filter(Boolean);
        items.push({
          caption: r.iptc_title || r.iptc_caption || r.filename,
          exif: parts.join(' · ') || 'Studio Export',
          dataUri: du,
        });
      } catch {
        // skip
      }
    }

    const htmlOut = buildWebGalleryHtml(title, theme, items);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="photorium-gallery.html"');
    res.send(htmlOut);
  });

  app.get('/api/lrc/external-editors', (_req: Request, res: Response) => {
    res.json({ installed: [] });
  });

  app.post('/api/lrc/publish', async (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const service = String(o.service || 'portfolio').replace(/[^a-zA-Z0-9_-]/g, '_') || 'portfolio';
    const ids = Array.isArray(o.ids) ? o.ids.map(Number).filter((x) => x > 0) : [];
    const pubBase = path.resolve(PUBLISH_DIR);
    const rawTarget = o.targetFolder ? String(o.targetFolder).trim() : '';
    let dest = path.join(pubBase, service);
    if (rawTarget) {
      const candidate = path.isAbsolute(rawTarget) ? path.resolve(rawTarget) : path.resolve(pubBase, rawTarget);
      if (candidate !== pubBase && !candidate.startsWith(pubBase + path.sep)) {
        res.status(403).json({ error: 'Publish target folder must remain inside the Photorium Publish directory.' });
        return;
      }
      dest = candidate;
    }
    fs.mkdirSync(dest, { recursive: true });

    let cnt = 0;
    for (const pid of ids) {
      const r = getPhotoRow(pid);
      if (!r) continue;
      const p = resolveOriginalPath(r);
      if (!fs.existsSync(p)) continue;
      const dec = await decodeSrgbRgbBuffer(fs.readFileSync(p), r.ext, 2400);
      const outName = `${String(r.filename || `photo-${pid}`).replace(/\.[^.]+$/, '')}-published.jpg`;
      await sharp(dec.rgb, { raw: { width: dec.width, height: dec.height, channels: 3 } })
        .jpeg({ quality: 94 })
        .toFile(path.join(dest, outName));
      db.prepare('INSERT INTO publish_logs(service, photo_id, target) VALUES(?, ?, ?)').run(service, pid, dest);
      cnt++;
    }
    const logs = db.prepare('SELECT * FROM publish_logs ORDER BY id DESC LIMIT 20').all();
    res.json({ ok: true, count: cnt, target: dest, logs });
  });

  app.get('/api/lrc/maps/config', (req: Request, res: Response) => {
    const key = mapsKeyFromRequest(req);
    res.json({
      hasKey: Boolean(key),
      apiKey: key,
      mapId: 'DEMO_MAP_ID',
      attributionId: 'gmp_mcp_codeassist_v1_aistudio',
      demoQuotaMode: true,
    });
  });

  app.get('/api/lrc/maps/geocode', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Valid lat and lon required' });
      return;
    }
    const key = mapsKeyFromRequest(req);
    if (!key) {
      res.json({ ok: false, fallback: true, error: 'Google Maps API key not configured; set coordinates manually or use Vector Map.' });
      return;
    }
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${lat},${lon}`)}&key=${encodeURIComponent(key)}`;
      const upstream = await fetch(url);
      if (upstream.status === 429) {
        res.status(429).json({ ok: false, quotaExceeded: true, error: 'Google Maps API quota exceeded' });
        return;
      }
      if (!upstream.ok) {
        res.status(502).json({ ok: false, error: `Geocoding HTTP ${upstream.status}` });
        return;
      }
      const data = (await upstream.json()) as any;
      const stTxt = String(data?.status || '');
      if (stTxt.includes('OVER_QUERY_LIMIT') || stTxt.includes('OVER_DAILY_LIMIT') || stTxt.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ ok: false, quotaExceeded: true, error: data?.error_message || 'Google Maps API quota exceeded' });
        return;
      }
      const first = (data?.results || [])[0];
      if (!first) {
        res.json({ ok: true, city: '', country: '', formattedAddress: '' });
        return;
      }
      const comps = (first.address_components || []) as { types: string[]; long_name: string }[];
      const pick = (t: string) => comps.find((c) => (c.types || []).includes(t))?.long_name || '';
      const city = pick('locality') || pick('postal_town') || pick('administrative_area_level_2') || pick('administrative_area_level_1');
      const country = pick('country');
      res.json({ ok: true, city, country, formattedAddress: first.formatted_address || '' });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: err?.message || 'Geocode error' });
    }
  });

  app.get('/api/lrc/maps/search', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Search query required' });
      return;
    }
    const key = mapsKeyFromRequest(req);
    if (!key) {
      res.status(400).json({ error: 'Google Maps API key not configured', fallback: true });
      return;
    }
    try {
      const upstream = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location',
        },
        body: JSON.stringify({ textQuery: q, maxResultCount: 5 }),
      });
      const txt = await upstream.text();
      if (upstream.status === 429 || txt.includes('RESOURCE_EXHAUSTED') || txt.toUpperCase().includes('QUOTA')) {
        res.status(429).json({ ok: false, quotaExceeded: true, error: 'Google Maps API quota exceeded' });
        return;
      }
      if (!upstream.ok) {
        res.status(502).json({ ok: false, error: `Places search HTTP ${upstream.status}: ${txt.slice(0, 200)}` });
        return;
      }
      const data = JSON.parse(txt);
      const places = (data.places || [])
        .filter((pl: any) => pl.location?.latitude != null && pl.location?.longitude != null)
        .map((pl: any) => ({
          name: pl.displayName?.text || q,
          address: pl.formattedAddress || '',
          lat: Number(pl.location.latitude),
          lon: Number(pl.location.longitude),
        }));
      res.json({ ok: true, places });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: err?.message || 'Places search failed' });
    }
  });

  registerLrc2026Routes(app);
  registerAdobeTakeoverRoutes(app);
}
