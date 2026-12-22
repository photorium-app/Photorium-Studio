import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import sharp from './sharpCompat.js';
import { db, getPhotoRow, libPath, resolveOriginalPath, type PhotoRow } from './db.js';
import { addPhotoToLibrary } from './imageOps.js';

interface SortJob {
  id: string;
  status: 'running' | 'completed' | 'stopped' | 'failed';
  total: number;
  todo: number;
  skipped: number;
  done: number;
  progress: number;
  faceDetectorAvailable: boolean;
  faceDetectorMessage: string;
  message: string;
  error?: string;
}

const SORT_JOBS = new Map<string, SortJob>();
const SORT_STOPS = new Set<string>();

function computeDhashFromGray(gray: Uint8Array, w: number, h: number): string {
  // Nearest/area sample to 9x8
  const grid = new Float32Array(9 * 8);
  for (let y = 0; y < 8; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / 8));
    for (let x = 0; x < 9; x++) {
      const sx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / 9));
      grid[y * 9 + x] = gray[sy * w + sx];
    }
  }
  let bits = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits = (bits << 1n) | (grid[y * 9 + x + 1] > grid[y * 9 + x] ? 1n : 0n);
    }
  }
  return bits.toString(16).padStart(16, '0');
}

function computePhashFromGray(gray: Uint8Array, w: number, h: number): string {
  const n = 16;
  const a = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / n));
    for (let x = 0; x < n; x++) {
      const sx = Math.min(w - 1, Math.floor(((x + 0.5) * w) / n));
      a[y * n + x] = gray[sy * w + sx];
    }
  }
  const cos = (u: number, x: number) => Math.cos((Math.PI * (2 * x + 1) * u) / (2 * n));
  const dct: number[] = [];
  for (let u = 0; u < 8; u++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let y = 0; y < n; y++) {
        const cu = cos(u, y);
        for (let x = 0; x < n; x++) {
          sum += a[y * n + x] * cu * cos(v, x);
        }
      }
      dct.push(sum);
    }
  }
  const sorted = [...dct.slice(1)].sort((x, y) => x - y);
  const med = sorted[Math.floor(sorted.length / 2)] || 0;
  let bits = 0n;
  for (let i = 0; i < 64; i++) {
    bits = (bits << 1n) | (dct[i] > med ? 1n : 0n);
  }
  return bits.toString(16).padStart(16, '0');
}

function hammingHex(a?: string | null, b?: string | null): number {
  if (!a || !b) return 64;
  try {
    let x = BigInt('0x' + a) ^ BigInt('0x' + b);
    let cnt = 0;
    while (x > 0n) {
      cnt += Number(x & 1n);
      x >>= 1n;
    }
    return cnt;
  } catch {
    return 64;
  }
}

async function analyzePhotoBuffer(imgBytes: Buffer, rowMeta: PhotoRow, thumbPath: string | null): Promise<Record<string, any>> {
  const src = thumbPath && fs.existsSync(thumbPath) ? fs.readFileSync(thumbPath) : imgBytes;
  const meta = await sharp(src, { failOn: 'none' }).rotate().metadata();
  const origW = meta.width || 800;
  const origH = meta.height || 600;

  const { data: rgb, info } = await sharp(src, { failOn: 'none' })
    .rotate()
    .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .toColorspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const pxCount = w * h;
  const luma = new Float32Array(pxCount);
  const grayU8 = new Uint8Array(pxCount);
  const colorBuckets = new Map<number, number>();
  let sumLuma = 0;
  let darkCnt = 0;
  let brightCnt = 0;
  let grayPx = 0;

  for (let i = 0; i < pxCount; i++) {
    const p = i * 3;
    const r = rgb[p] / 255;
    const g = rgb[p + 1] / 255;
    const b = rgb[p + 2] / 255;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    luma[i] = y;
    grayU8[i] = Math.max(0, Math.min(255, Math.round(y * 255)));
    sumLuma += y;
    if (y < 0.08) darkCnt++;
    if (y > 0.92) brightCnt++;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (spread < 0.045) grayPx++;
    const qr = Math.min(7, Math.floor(r * 7.99));
    const qg = Math.min(7, Math.floor(g * 7.99));
    const qb = Math.min(7, Math.floor(b * 7.99));
    const code = (qr << 6) | (qg << 3) | qb;
    colorBuckets.set(code, (colorBuckets.get(code) || 0) + 1);
  }

  const meanLuma = sumLuma / Math.max(1, pxCount);
  const sortedLuma = Float32Array.from(luma).sort();
  const p50 = sortedLuma[Math.floor(pxCount * 0.5)] || 0;
  const p95 = sortedLuma[Math.floor(pxCount * 0.95)] || 0;
  const underExposed = meanLuma < 0.22 && darkCnt / pxCount > 0.45 ? 1 : 0;
  const overExposed = meanLuma > 0.78 && brightCnt / pxCount > 0.35 ? 1 : 0;
  const brightnessClass = p50 < 0.22 && p95 > 0.45 ? 'low-key' : p50 > 0.72 ? 'high-key' : 'balanced';

  let noiseEst = 0;
  if (w > 4 && h > 4) {
    const lc = (w - 2) * (h - 2);
    const laps = new Float32Array(lc);
    let li = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        laps[li++] = 4 * luma[idx] - luma[idx - w] - luma[idx + w] - luma[idx - 1] - luma[idx + 1];
      }
    }
    laps.sort();
    const medL = laps[lc >> 1] || 0;
    for (let i = 0; i < lc; i++) laps[i] = Math.abs(laps[i] - medL);
    laps.sort();
    noiseEst = (laps[lc >> 1] || 0) / 0.6745 / 6.0;
  }

  const isBw = grayPx / pxCount >= 0.94 ? 1 : 0;
  const domColors = [...colorBuckets.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code]) => {
      const r = Math.min(255, Math.floor((((code >> 6) & 7) + 0.5) * 32));
      const g = Math.min(255, Math.floor((((code >> 3) & 7) + 0.5) * 32));
      const b = Math.min(255, Math.floor(((code & 7) + 0.5) * 32));
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    });

  const dhash = computeDhashFromGray(grayU8, w, h);
  const phash = computePhashFromGray(grayU8, w, h);

  const ratio = origW / Math.max(1, origH);
  const orientation = ratio >= 0.92 && ratio <= 1.08 ? 'square' : origW > origH ? 'landscape' : 'portrait';
  const aspectRatio =
    ratio >= 0.92 && ratio <= 1.08
      ? '1:1'
      : ratio >= 1.65
      ? '16:9'
      : ratio >= 1.4
      ? '3:2'
      : ratio >= 1.2
      ? '4:3'
      : ratio >= 0.72
      ? '4:5'
      : '9:16';

  const iso = rowMeta.iso || 0;
  const isoBand = iso > 800 ? 'high-iso' : iso > 200 ? 'mid-iso' : iso > 0 ? 'low-iso' : 'unknown';
  const focal = rowMeta.focal || 0;
  const focalRange = focal > 70 ? 'telephoto' : focal >= 24 ? 'standard' : focal > 0 ? 'wide' : 'unknown';

  return {
    mean_luma: Math.round(meanLuma * 10000) / 10000,
    under_exposed: underExposed,
    over_exposed: overExposed,
    noise_est: Math.round(noiseEst * 100000) / 100000,
    width: origW,
    height: origH,
    orientation,
    aspect_ratio: aspectRatio,
    dominant_colors: JSON.stringify(domColors),
    is_bw: isBw,
    brightness_class: brightnessClass,
    dhash,
    phash,
    faces_count: 0,
    faces_json: '[]',
    face_detector: 'unavailable',
    iso_band: isoBand,
    focal_range: focalRange,
  };
}

function selectScopePhotos(scope: string, selIds: number[], collId: any, folderQ: string): PhotoRow[] {
  if (scope === 'selected' && selIds.length) {
    const ph = selIds.map(() => '?').join(',');
    return db.prepare(`SELECT * FROM photos WHERE master IS NULL AND id IN (${ph})`).all(...selIds) as PhotoRow[];
  }
  if (scope === 'collection' && /^\d+$/.test(String(collId || ''))) {
    return db
      .prepare('SELECT p.* FROM photos p JOIN cp ON cp.photo_id = p.id WHERE p.master IS NULL AND cp.collection_id = ?')
      .all(Number(collId)) as PhotoRow[];
  }
  let photos = db.prepare('SELECT * FROM photos WHERE master IS NULL').all() as PhotoRow[];
  if (scope === 'folder' && folderQ) {
    photos = photos.filter(
      (p) =>
        (p.filename || '').toLowerCase().includes(folderQ) || (p.keywords || '').toLowerCase().includes(folderQ)
    );
  }
  return photos;
}

export function registerSorterRoutes(app: Express): void {
  const faceMsg = 'OpenCV face detector is unavailable in the web runtime; manual Draw Blur Box is active.';

  app.get('/api/sort/analysis', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM photo_analysis').all() as any[];
    const undoRow = db.prepare('SELECT 1 FROM sort_history WHERE undone = 0 LIMIT 1').get();
    const out: Record<string, any> = {};
    for (const r of rows) {
      let dom: string[] = [];
      let faces: any[] = [];
      try {
        dom = JSON.parse(r.dominant_colors || '[]');
      } catch {}
      try {
        faces = JSON.parse(r.faces_json || '[]');
      } catch {}
      out[String(r.photo_id)] = { ...r, dominant_colors: dom, faces };
    }
    res.json({
      items: out,
      count: Object.keys(out).length,
      undoAvailable: Boolean(undoRow),
      faceDetectorAvailable: false,
      faceDetectorMessage: faceMsg,
    });
  });

  app.post('/api/sort/analyze', (req: Request, res: Response) => {
    const o = req.body || {};
    const scope = String(o.scope || 'all');
    const selIds = (Array.isArray(o.ids) ? o.ids : []).map(Number).filter(Number.isInteger);
    const collId = o.collectionId;
    const folderQ = String(o.folder || '').trim().toLowerCase();
    const reanalyze = Boolean(o.reanalyze);

    const photos = selectScopePhotos(scope, selIds, collId, folderQ);
    const cached = new Map<number, string>();
    for (const r of db.prepare('SELECT photo_id, sha FROM photo_analysis').all() as { photo_id: number; sha: string }[]) {
      cached.set(r.photo_id, r.sha);
    }
    const todo = photos.filter((p) => reanalyze || cached.get(p.id) !== p.sha);
    const jid = `sort_${Date.now().toString(16)}_${crypto.randomBytes(2).toString('hex')}`;
    const job: SortJob = {
      id: jid,
      status: todo.length ? 'running' : 'completed',
      total: photos.length,
      todo: todo.length,
      skipped: photos.length - todo.length,
      done: 0,
      progress: todo.length ? 0 : 100,
      faceDetectorAvailable: false,
      faceDetectorMessage: faceMsg,
      message: todo.length
        ? `Analyzing ${todo.length} photo(s) (${photos.length - todo.length} cached unchanged)…`
        : 'All photos already up to date in cache.',
    };
    SORT_JOBS.set(jid, job);

    if (todo.length) {
      (async () => {
        try {
          const upsertStmt = db.prepare(
            `INSERT INTO photo_analysis(
              photo_id, sha, sharp, mean_luma, under_exposed, over_exposed, noise_est,
              width, height, orientation, aspect_ratio, dominant_colors, is_bw,
              brightness_class, dhash, phash, faces_count, faces_json, face_detector,
              iso_band, focal_range, analyzed_at
            ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(photo_id) DO UPDATE SET
              sha=excluded.sha, sharp=excluded.sharp, mean_luma=excluded.mean_luma,
              under_exposed=excluded.under_exposed, over_exposed=excluded.over_exposed,
              noise_est=excluded.noise_est, width=excluded.width, height=excluded.height,
              orientation=excluded.orientation, aspect_ratio=excluded.aspect_ratio,
              dominant_colors=excluded.dominant_colors, is_bw=excluded.is_bw,
              brightness_class=excluded.brightness_class, dhash=excluded.dhash,
              phash=excluded.phash, faces_count=excluded.faces_count,
              faces_json=excluded.faces_json, face_detector=excluded.face_detector,
              iso_band=excluded.iso_band, focal_range=excluded.focal_range,
              analyzed_at=CURRENT_TIMESTAMP`
          );
          const CONC = Math.min(4, todo.length);
          let nextIdx = 0;
          const analyzedBatch: Array<{ p: PhotoRow; r: Record<string, any> }> = [];
          const runWorker = async () => {
            while (true) {
              if (SORT_STOPS.has(jid)) return;
              const idx = nextIdx++;
              if (idx >= todo.length) return;
              const p = todo[idx];
              const tp = libPath('thumbs', p.id);
              const op = resolveOriginalPath(p);
              const hasThumb = fs.existsSync(tp);
              const raw = hasThumb ? fs.readFileSync(tp) : fs.existsSync(op) ? fs.readFileSync(op) : null;
              if (raw) {
                const r = await analyzePhotoBuffer(raw, p, hasThumb ? tp : null);
                analyzedBatch.push({ p, r });
              }
              job.done++;
              job.progress = Math.round((100 * job.done) / Math.max(1, todo.length));
              job.message = `Analyzed ${job.done} of ${todo.length} photo(s)…`;
            }
          };
          await Promise.all(Array.from({ length: CONC }, runWorker));
          if (SORT_STOPS.has(jid)) {
            job.status = 'stopped';
            job.message = 'Analysis stopped by user.';
            return;
          }
          if (analyzedBatch.length) {
            const writeTx = db.transaction(() => {
              for (const { p, r } of analyzedBatch) {
                upsertStmt.run(
                  p.id, p.sha, Number(p.sharp || 0), r.mean_luma, r.under_exposed,
                  r.over_exposed, r.noise_est, r.width, r.height,
                  r.orientation, r.aspect_ratio, r.dominant_colors, r.is_bw,
                  r.brightness_class, r.dhash, r.phash,
                  r.faces_count, r.faces_json, r.face_detector, r.iso_band, r.focal_range
                );
              }
            });
            writeTx();
          }

          // Compute near-duplicate groups (multi-signal: dHash + pHash + dominant color + burst sequence)
          const parseDomRgb = (raw: string | null): number[][] => {
            try {
              const arr = JSON.parse(raw || '[]');
              if (!Array.isArray(arr)) return [];
              return arr
                .map((hex: string) => {
                  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ''));
                  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
                })
                .filter(Boolean) as number[][];
            } catch {
              return [];
            }
          };
          const domColorSim = (ca: number[][], cb: number[][]): number => {
            if (!ca.length || !cb.length) return 0;
            let bestSum = 0;
            for (const x of ca) {
              let best = 0;
              for (const y of cb) {
                const dist = (Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2])) / 765;
                const s = 1 - dist;
                if (s > best) best = s;
              }
              bestSum += best;
            }
            return bestSum / ca.length;
          };
          const extractSeqNum = (name: string | null): number | null => {
            const m = /(\d+)(?!.*\d)/.exec(String(name || ''));
            return m ? parseInt(m[1], 10) : null;
          };
          const allA = db
            .prepare('SELECT a.*, p.rating, p.filename, p.taken FROM photo_analysis a JOIN photos p ON p.id = a.photo_id WHERE p.master IS NULL ORDER BY p.id')
            .all() as any[];
          const metaA = allA.map((row) => ({
            row,
            dom: parseDomRgb(row.dominant_colors),
            seq: extractSeqNum(row.filename),
            takenMs: row.taken ? Date.parse(String(row.taken).replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')) : NaN,
          }));
          const areNearDuplicate = (x: typeof metaA[number], y: typeof metaA[number]): boolean => {
            if (!x.row.dhash || !y.row.dhash) return false;
            const dDist = hammingHex(x.row.dhash, y.row.dhash);
            const pDist = x.row.phash && y.row.phash ? hammingHex(x.row.phash, y.row.phash) : 64;
            if (dDist <= 12 || pDist <= 12) return true;
            const cSim = domColorSim(x.dom, y.dom);
            if ((dDist <= 16 || pDist <= 16) && cSim >= 0.78) return true;
            const timeClose = Number.isFinite(x.takenMs) && Number.isFinite(y.takenMs) && Math.abs(x.takenMs - y.takenMs) <= 15000;
            const seqClose = x.seq !== null && y.seq !== null && Math.abs(x.seq - y.seq) <= 3;
            if ((timeClose || seqClose) && (dDist <= 20 || pDist <= 20) && cSim >= 0.8) return true;
            return false;
          };
          const used = new Set<number>();
          const dupMap = new Map<number, [string, number]>();
          for (let i = 0; i < metaA.length; i++) {
            const seed = metaA[i];
            if (used.has(seed.row.photo_id) || !seed.row.dhash) continue;
            const comp = [seed];
            used.add(seed.row.photo_id);
            for (let q = 0; q < comp.length; q++) {
              for (let j = 0; j < metaA.length; j++) {
                const cand = metaA[j];
                if (used.has(cand.row.photo_id) || !cand.row.dhash) continue;
                if (areNearDuplicate(comp[q], cand)) {
                  used.add(cand.row.photo_id);
                  comp.push(cand);
                }
              }
            }
            if (comp.length > 1) {
              const grp = comp.map((c) => c.row);
              const gid = `dup-${grp[0].photo_id}`;
              const best = grp.reduce((acc, cur) => {
                const expC = 100 - Math.abs(Number(cur.mean_luma ?? 0.48) - 0.48) * 140;
                const expA = 100 - Math.abs(Number(acc.mean_luma ?? 0.48) - 0.48) * 140;
                const sC = (cur.sharp || 0) * 1.4 + expC * 0.25 + (cur.rating || 0) * 4 - (cur.over_exposed || 0) * 18 - (cur.under_exposed || 0) * 12;
                const sA = (acc.sharp || 0) * 1.4 + expA * 0.25 + (acc.rating || 0) * 4 - (acc.over_exposed || 0) * 18 - (acc.under_exposed || 0) * 12;
                return sC > sA || (sC === sA && cur.photo_id < acc.photo_id) ? cur : acc;
              });
              for (const g of grp) {
                dupMap.set(g.photo_id, [gid, g.photo_id === best.photo_id ? 1 : 0]);
              }
            }
          }
          const tx = db.transaction(() => {
            db.prepare('UPDATE photo_analysis SET dup_group = NULL, is_dup_best = 0').run();
            const upd = db.prepare('UPDATE photo_analysis SET dup_group = ?, is_dup_best = ? WHERE photo_id = ?');
            for (const [pid, [gid, isBest]] of dupMap) upd.run(gid, isBest, pid);
          });
          tx();
          job.status = 'completed';
          job.progress = 100;
          job.message = `Analysis complete (${todo.length} analyzed, ${job.skipped} cached).`;
        } catch (err: any) {
          job.status = 'failed';
          job.error = err?.message || String(err);
          job.message = `Analysis failed: ${job.error}`;
        }
      })();
    }

    res.json(job);
  });

  app.get('/api/sort/jobs/:jid', (req: Request, res: Response) => {
    const job = SORT_JOBS.get(String(req.params.jid));
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.json(job);
  });

  app.post('/api/sort/jobs/:jid/stop', (req: Request, res: Response) => {
    const jid = String(req.params.jid);
    const job = SORT_JOBS.get(jid);
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    SORT_STOPS.add(jid);
    job.status = 'stopped';
    job.message = 'Stopping analysis…';
    res.json(job);
  });

  app.post('/api/sort/preview', (req: Request, res: Response) => {
    const o = req.body || {};
    const criteria = new Set<string>(o.criteria || ['blur', 'duplicates', 'best_of_day', 'under', 'over', 'bw', 'orientation']);
    const scope = String(o.scope || 'all');
    const selIds = (Array.isArray(o.ids) ? o.ids : []).map(Number).filter(Number.isInteger);
    const photos = selectScopePhotos(scope, selIds, o.collectionId, String(o.folder || '').trim().toLowerCase());

    const amap = new Map<number, any>();
    for (const r of db.prepare('SELECT * FROM photo_analysis').all() as any[]) amap.set(r.photo_id, r);
    const existingColls = new Set((db.prepare('SELECT name FROM collections').all() as { name: string }[]).map((r) => r.name));

    const sharps = photos.map((p) => p.sharp).filter((v): v is number => typeof v === 'number' && v > 0).sort((a, b) => a - b);
    const medSharp = sharps.length ? sharps[Math.floor(sharps.length / 2)] : 0;

    const collections: any[] = [];
    const keywordAdds: any[] = [];
    const flagMap = new Map<number, any>();

    const addColl = (name: string, pids: number[], kind: string) => {
      const uniq = [...new Set(pids)].sort((a, b) => a - b);
      if (uniq.length) {
        collections.push({
          name,
          photoIds: uniq,
          count: uniq.length,
          isNew: !existingColls.has(name),
          kind,
          accepted: true,
        });
      }
    };
    const addKw = (photoId: number, keyword: string) => keywordAdds.push({ photoId, keyword });

    if (criteria.has('blur') && medSharp > 0) {
      const blurIds = photos.filter((p) => p.sharp && p.sharp < 0.55 * medSharp).map((p) => p.id);
      if (blurIds.length) {
        addColl('Sort: Blurry Candidates', blurIds, 'blur');
        for (const pid of blurIds) {
          addKw(pid, 'soft-focus');
          flagMap.set(pid, { photoId: pid, flag: 'rejected', reason: 'Soft focus candidate' });
        }
      }
    }

    if (criteria.has('duplicates')) {
      const dupBest: number[] = [];
      const dupNonBest: number[] = [];
      for (const p of photos) {
        const a = amap.get(p.id);
        if (a?.dup_group) {
          if (a.is_dup_best) dupBest.push(p.id);
          else dupNonBest.push(p.id);
        }
      }
      if (dupNonBest.length) {
        addColl('Sort: Duplicates (Keep Best)', [...dupBest, ...dupNonBest], 'duplicates');
        for (const pid of dupBest) flagMap.set(pid, { photoId: pid, flag: 'picked', reason: 'Best shot of duplicate group' });
        for (const pid of dupNonBest) {
          addKw(pid, 'duplicate');
          flagMap.set(pid, { photoId: pid, flag: 'rejected', reason: 'Duplicate (sharper alternative exists)' });
        }
      }
    }

    if (criteria.has('best_of_day')) {
      const byDay = new Map<string, PhotoRow[]>();
      for (const p of photos) {
        const day = (p.taken || p.created || '').slice(0, 10) || 'Undated';
        const list = byDay.get(day) || [];
        list.push(p);
        byDay.set(day, list);
      }
      const bestIds: number[] = [];
      for (const [, grp] of [...byDay.entries()].sort()) {
        const best = grp.reduce((acc, cur) => {
          const sc = (cur.sharp || 0) - (amap.get(cur.id)?.over_exposed || 0) * 10;
          const sa = (acc.sharp || 0) - (amap.get(acc.id)?.over_exposed || 0) * 10;
          return sc > sa || (sc === sa && cur.rating > acc.rating) ? cur : acc;
        });
        bestIds.push(best.id);
      }
      addColl('Sort: Best of Day', bestIds, 'best_of_day');
      for (const pid of bestIds) addKw(pid, 'best-of-day');
    }

    if (criteria.has('under')) {
      const ids = photos.filter((p) => amap.get(p.id)?.under_exposed).map((p) => p.id);
      addColl('Sort: Under-exposed', ids, 'under');
      for (const pid of ids) addKw(pid, 'under-exposed');
    }

    if (criteria.has('over')) {
      const ids = photos.filter((p) => amap.get(p.id)?.over_exposed).map((p) => p.id);
      addColl('Sort: Over-exposed', ids, 'over');
      for (const pid of ids) addKw(pid, 'over-exposed');
    }

    if (criteria.has('bw')) {
      const ids = photos.filter((p) => amap.get(p.id)?.is_bw).map((p) => p.id);
      addColl('Sort: Black & White', ids, 'bw');
      for (const pid of ids) addKw(pid, 'black-and-white');
    }

    if (criteria.has('orientation')) {
      addColl('Sort: Landscape', photos.filter((p) => amap.get(p.id)?.orientation === 'landscape').map((p) => p.id), 'orientation');
      addColl('Sort: Portrait', photos.filter((p) => amap.get(p.id)?.orientation === 'portrait').map((p) => p.id), 'orientation');
    }

    if (criteria.has('camera')) {
      const byCam = new Map<string, number[]>();
      const byLens = new Map<string, number[]>();
      for (const p of photos) {
        if (p.camera) {
          const l = byCam.get(p.camera) || [];
          l.push(p.id);
          byCam.set(p.camera, l);
        }
        if (p.lens) {
          const l = byLens.get(p.lens) || [];
          l.push(p.id);
          byLens.set(p.lens, l);
        }
      }
      for (const [cam, pids] of [...byCam.entries()].sort()) addColl(`Camera: ${cam.slice(0, 45)}`, pids, 'camera');
      for (const [lens, pids] of [...byLens.entries()].sort()) addColl(`Lens: ${lens.slice(0, 45)}`, pids, 'lens');
    }

    if (criteria.has('date')) {
      const byDate = new Map<string, number[]>();
      for (const p of photos) {
        const d = (p.taken || '').slice(0, 10);
        if (d) {
          const l = byDate.get(d) || [];
          l.push(p.id);
          byDate.set(d, l);
        }
      }
      for (const [d, pids] of [...byDate.entries()].sort()) addColl(`Date: ${d}`, pids, 'date');
    }

    if (criteria.has('filetype')) {
      const byType = new Map<string, number[]>();
      const rawExts = new Set(['dng', 'cr2', 'cr3', 'nef', 'nrw', 'arw', 'raf', 'orf', 'rw2', 'pef', 'srw']);
      const vidExts = new Set(['mp4', 'mov', 'webm', 'm4v', 'avi', 'mkv']);
      const imgRasterExts = new Set(['png', 'tif', 'tiff', 'webp', 'bmp', 'heic', 'heif', 'avif']);
      for (const p of photos) {
        const extRaw = String(p.ext || p.filename?.split('.').pop() || '').toLowerCase().replace(/^\./, '');
        let label = 'Other Files';
        let kw = 'file';
        if (extRaw === 'jpg' || extRaw === 'jpeg') {
          label = 'JPEG Photos';
          kw = 'jpeg';
        } else if (rawExts.has(extRaw)) {
          label = 'RAW Negatives';
          kw = 'raw';
        } else if (imgRasterExts.has(extRaw)) {
          label = 'PNG & Archival';
          kw = extRaw === 'png' ? 'png' : 'archival';
        } else if (vidExts.has(extRaw)) {
          label = 'Video Clips';
          kw = 'video';
        }
        const list = byType.get(label) || [];
        list.push(p.id);
        byType.set(label, list);
        addKw(p.id, kw);
      }
      for (const [label, pids] of [...byType.entries()].sort()) {
        addColl(`Sort: Type · ${label}`, pids, 'filetype');
      }
    }

    if (criteria.has('scene')) {
      const byScene = new Map<string, number[]>();
      for (const p of photos) {
        const a = amap.get(p.id);
        const kws = String(p.keywords || '').toLowerCase();
        let scene = 'Balanced Color';
        if (a?.is_bw) scene = 'Monochrome & B&W';
        else if (/portrait|face|headshot|wedding|people/.test(kws) || (a?.orientation === 'portrait' && (a?.faces_count || 0) > 0)) {
          scene = 'Portrait & People';
        } else if (a?.brightness_class === 'low-key' || (a?.mean_luma !== undefined && a.mean_luma < 0.28)) {
          scene = 'Night & Low-Key';
        } else if (a?.aspect_ratio === '16:9' || /pano|landscape|mountain|sky|sunset/.test(kws)) {
          scene = 'Landscape & Wide';
        } else if (a?.brightness_class === 'high-key') {
          scene = 'Bright Daylight';
        } else if (a?.orientation === 'portrait') {
          scene = 'Vertical Framing';
        }
        const list = byScene.get(scene) || [];
        list.push(p.id);
        byScene.set(scene, list);
        addKw(p.id, scene.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      }
      for (const [scene, pids] of [...byScene.entries()].sort()) {
        addColl(`Sort: Scene · ${scene}`, pids, 'scene');
      }
    }

    if (Array.isArray(o.customRules) && o.customRules.length) {
      for (const rule of o.customRules.slice(0, 24)) {
        const folderName = String(rule?.folderName || '').trim().slice(0, 60);
        const match = String(rule?.match || '').trim().toLowerCase();
        if (!folderName || !match) continue;
        const tokens = match.split(/[,|]+/).map((s) => s.trim()).filter(Boolean);
        if (!tokens.length) continue;
        const matchedIds: number[] = [];
        for (const p of photos) {
          const hay = [
            p.filename || '',
            p.keywords || '',
            p.camera || '',
            p.lens || '',
            p.ext || '',
          ]
            .join(' ')
            .toLowerCase();
          if (tokens.some((tok) => hay.includes(tok))) {
            matchedIds.push(p.id);
          }
        }
        if (matchedIds.length) {
          addColl(`Rule: ${folderName}`, matchedIds, 'custom');
          const slug = folderName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
          if (slug) for (const pid of matchedIds) addKw(pid, slug);
        }
      }
    }

    const flagChanges = [...flagMap.values()];
    const rejectCount = flagChanges.filter((f) => f.flag === 'rejected').length;
    res.json({
      summary: `AI Sorter proposes ${collections.filter((c) => c.isNew).length} new folders (${collections.length} total groups), ${keywordAdds.length} keywords, and ${rejectCount} reject flags. Originals stay safe on disk until you confirm.`,
      collections,
      keywordAdds,
      flagChanges,
      faceDetectorAvailable: false,
      faceDetectorMessage: faceMsg,
    });
  });

  app.post('/api/sort/apply', (req: Request, res: Response) => {
    const plan = req.body || {};
    const collections = (Array.isArray(plan.collections) ? plan.collections : []).filter((c: any) => c.accepted !== false);
    const keywordAdds = Array.isArray(plan.keywordAdds) ? plan.keywordAdds : [];
    const flagChanges = Array.isArray(plan.flagChanges) ? plan.flagChanges : [];

    const affected = new Set<number>();
    for (const c of collections) for (const pid of c.photoIds || []) affected.add(Number(pid));
    for (const k of keywordAdds) if (k.photoId !== undefined) affected.add(Number(k.photoId));
    for (const f of flagChanges) if (f.photoId !== undefined) affected.add(Number(f.photoId));

    const prevPhotos: Record<string, any> = {};
    const createdColls: number[] = [];
    const addedCp: [number, number][] = [];

    const tx = db.transaction(() => {
      for (const pid of [...affected].sort((a, b) => a - b)) {
        const r = db.prepare('SELECT id, rating, flag, keywords FROM photos WHERE id = ?').get(pid) as any;
        if (r) prevPhotos[String(pid)] = { rating: r.rating, flag: r.flag, keywords: r.keywords || '' };
      }
      for (const col of collections) {
        const name = String(col.name || '').trim().slice(0, 80);
        if (!name) continue;
        let ex = db.prepare('SELECT id FROM collections WHERE name = ?').get(name) as { id: number } | undefined;
        let cid: number;
        if (!ex) {
          cid = Number(db.prepare('INSERT INTO collections(name) VALUES(?)').run(name).lastInsertRowid);
          createdColls.push(cid);
        } else {
          cid = ex.id;
        }
        for (const pidRaw of col.photoIds || []) {
          const pid = Number(pidRaw);
          const had = db.prepare('SELECT 1 FROM cp WHERE collection_id = ? AND photo_id = ?').get(cid, pid);
          if (!had) {
            db.prepare('INSERT OR IGNORE INTO cp VALUES(?, ?)').run(cid, pid);
            addedCp.push([cid, pid]);
          }
        }
      }
      for (const ka of keywordAdds) {
        const pid = Number(ka.photoId);
        const kw = String(ka.keyword || '').trim();
        if (!kw) continue;
        const r = db.prepare('SELECT keywords FROM photos WHERE id = ?').get(pid) as { keywords: string } | undefined;
        if (r) {
          const cur = (r.keywords || '').split(',').map((x) => x.trim()).filter(Boolean);
          if (!cur.includes(kw)) {
            cur.push(kw);
            db.prepare('UPDATE photos SET keywords = ? WHERE id = ?').run(cur.join(', '), pid);
          }
        }
      }
      for (const fc of flagChanges) {
        const pid = Number(fc.photoId);
        if (fc.flag === 'none' || fc.flag === 'picked' || fc.flag === 'rejected') {
          db.prepare('UPDATE photos SET flag = ? WHERE id = ?').run(fc.flag, pid);
        }
        if (Number.isInteger(fc.rating) && fc.rating >= 0 && fc.rating <= 5) {
          db.prepare('UPDATE photos SET rating = ? WHERE id = ?').run(fc.rating, pid);
        }
      }
      const summary = `Applied ${collections.length} collections, ${keywordAdds.length} keywords, ${flagChanges.length} flag updates.`;
      db.prepare('INSERT INTO sort_history(summary, snapshot_json) VALUES(?, ?)').run(
        summary,
        JSON.stringify({ prevPhotos, createdColls, addedCp })
      );
      return summary;
    });

    const summary = tx();
    res.json({ ok: true, summary });
  });

  app.post('/api/sort/undo', (_req: Request, res: Response) => {
    const rowH = db.prepare('SELECT * FROM sort_history WHERE undone = 0 ORDER BY id DESC LIMIT 1').get() as any;
    if (!rowH) {
      res.status(400).json({ error: 'Nothing to undo' });
      return;
    }
    const snap = JSON.parse(rowH.snapshot_json || '{}');
    const tx = db.transaction(() => {
      for (const [pidStr, vals] of Object.entries<any>(snap.prevPhotos || {})) {
        db.prepare('UPDATE photos SET rating = ?, flag = ?, keywords = ? WHERE id = ?').run(
          vals.rating ?? 0,
          vals.flag || 'none',
          vals.keywords || '',
          Number(pidStr)
        );
      }
      for (const [cid, pid] of snap.addedCp || []) {
        db.prepare('DELETE FROM cp WHERE collection_id = ? AND photo_id = ?').run(cid, pid);
      }
      for (const cid of snap.createdColls || []) {
        db.prepare('DELETE FROM cp WHERE collection_id = ?').run(cid);
        db.prepare('DELETE FROM collections WHERE id = ?').run(cid);
      }
      db.prepare('UPDATE sort_history SET undone = 1 WHERE id = ?').run(rowH.id);
    });
    tx();
    res.json({ ok: true, message: 'Restored previous library state from before last AI sort.' });
  });

  app.post('/api/compose/save', async (req: Request, res: Response) => {
    const o = req.body || {};
    const dataUrl = String(o.imageDataUrl || '');
    if (!dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'imageDataUrl required' });
      return;
    }
    const raw = Buffer.from(dataUrl.split(',')[1], 'base64');
    let fname = String(o.filename || 'Composite.jpg').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').slice(0, 120);
    const ext = dataUrl.slice(0, 32).includes('image/png') ? 'png' : 'jpg';
    if (!/\.(jpg|jpeg|png)$/i.test(fname)) fname += `.${ext}`;
    const kw = String(o.keywords || 'composite').slice(0, 200);
    const nid = await addPhotoToLibrary(raw, fname, ext, kw);
    if (o.editJson) {
      db.prepare('UPDATE photos SET edit = ? WHERE id = ?').run(JSON.stringify(o.editJson), nid);
    }
    res.json({ id: nid, filename: fname });
  });

  app.post('/api/privacy/detect-faces/:id', (req: Request, res: Response) => {
    const r = getPhotoRow(Number(req.params.id));
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    res.json({ installed: false, boxes: [], message: faceMsg });
  });

  app.get('/api/brand-kits', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM brand_kits ORDER BY LOWER(name)').all() as any[];
    res.json(rows.map((r) => ({ id: r.id, name: r.name, data: JSON.parse(r.data_json) })));
  });

  app.post('/api/brand-kits', (req: Request, res: Response) => {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const data = req.body?.data;
    if (!name || !data || typeof data !== 'object') {
      res.status(400).json({ error: 'Name and kit data required' });
      return;
    }
    db.prepare(
      'INSERT INTO brand_kits(name, data_json) VALUES(?, ?) ON CONFLICT(name) DO UPDATE SET data_json = excluded.data_json'
    ).run(name, JSON.stringify(data));
    const row = db.prepare('SELECT id FROM brand_kits WHERE name = ?').get(name) as { id: number };
    res.json({ id: row.id, name, data });
  });

  app.delete('/api/brand-kits/:id', (req: Request, res: Response) => {
    db.prepare('DELETE FROM brand_kits WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });
}
