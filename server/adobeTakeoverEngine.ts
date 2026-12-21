import type { Express, Request, Response } from 'express';
import fs from 'fs';
import sharp from './sharpCompat.js';
import { db, getPhotoRow, libPath, sourceId, type PhotoRow } from './db.js';
import { addPhotoToLibrary, decodeSrgbRgbBuffer } from './imageOps.js';
import { decodeUncompressedDngToSrgbRgb, inspectDngBuffer } from './rawDngEngine.js';

export interface FaceCandidateBox {
  x: number;
  y: number;
  w: number;
  h: number;
  confidence: number;
}

export interface GpxPoint {
  lat: number;
  lon: number;
  timeMs: number;
  ele?: number;
}

/**
 * Local CV Face Region Detector using YCbCr + HSV skin chromaticity clustering & geometric ellipse scoring.
 */
export function detectFaceCandidates(rgb: Buffer, width: number, height: number): FaceCandidateBox[] {
  if (width < 24 || height < 24 || rgb.length < width * height * 3) return [];

  // Downsample internally to max 160px on long edge for deterministic speed
  const scale = Math.min(1, 160 / Math.max(width, height));
  const sw = Math.max(24, Math.round(width * scale));
  const sh = Math.max(24, Math.round(height * scale));
  const skinMask = new Uint8Array(sw * sh);

  for (let y = 0; y < sh; y++) {
    const sy = Math.min(height - 1, Math.floor((y / sh) * height));
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(width - 1, Math.floor((x / sw) * width));
      const p = (sy * width + sx) * 3;
      const r = rgb[p];
      const g = rgb[p + 1];
      const b = rgb[p + 2];

      const yLum = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      const isSkin =
        yLum > 35 &&
        yLum < 242 &&
        cb >= 77 &&
        cb <= 129 &&
        cr >= 132 &&
        cr <= 176 &&
        r > g &&
        r - Math.min(g, b) > 12;

      if (isSkin) skinMask[y * sw + x] = 1;
    }
  }

  const visited = new Uint8Array(sw * sh);
  const candidates: FaceCandidateBox[] = [];
  const totalPx = sw * sh;

  for (let i = 0; i < totalPx; i++) {
    if (!skinMask[i] || visited[i]) continue;
    const queue = [i];
    visited[i] = 1;
    let head = 0;
    let minX = sw, maxX = 0, minY = sh, maxY = 0;
    let count = 0;

    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % sw;
      const cy = Math.floor(cur / sw);
      count++;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      const nbs = [
        cx + 1 < sw ? cur + 1 : -1,
        cx - 1 >= 0 ? cur - 1 : -1,
        cy + 1 < sh ? cur + sw : -1,
        cy - 1 >= 0 ? cur - sw : -1,
      ];
      for (const n of nbs) {
        if (n >= 0 && skinMask[n] && !visited[n]) {
          visited[n] = 1;
          queue.push(n);
        }
      }
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const boxArea = bw * bh;
    const fillRatio = count / Math.max(1, boxArea);
    const aspect = bw / Math.max(1, bh);
    const areaFrac = boxArea / totalPx;

    // Filter plausible head/face bounding shapes (exclude tiny speckles or huge background walls)
    if (
      areaFrac >= 0.004 &&
      areaFrac <= 0.45 &&
      bw >= 5 &&
      bh >= 6 &&
      aspect >= 0.48 &&
      aspect <= 1.38 &&
      fillRatio >= 0.34
    ) {
      // Faces typically sit in upper 80% of portrait frames
      const yCenter = (minY + bh * 0.5) / sh;
      const posScore = yCenter < 0.78 ? 0.16 : 0.04;
      const aspectIdeal = Math.max(0, 1 - Math.abs(aspect - 0.78) * 1.4);
      const confidence = Math.min(0.98, Math.max(0.45, +(0.48 + fillRatio * 0.25 + aspectIdeal * 0.15 + posScore).toFixed(2)));
      candidates.push({
        x: +(minX / sw).toFixed(4),
        y: +(minY / sh).toFixed(4),
        w: +(bw / sw).toFixed(4),
        h: +(bh / sh).toFixed(4),
        confidence,
      });
    }
  }

  return candidates.sort((a, b) => b.confidence - a.confidence).slice(0, 8);
}

/**
 * Parse standard .GPX XML tracklog points with UTC ISO timestamps.
 */
export function parseGpxTracklog(gpxXml: string): GpxPoint[] {
  const xml = String(gpxXml || '');
  const points: GpxPoint[] = [];
  const ptRe = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
  let m: RegExpExecArray | null;
  while ((m = ptRe.exec(xml)) !== null) {
    const attrs = m[1] || '';
    const body = m[2] || '';
    const latM = /lat=["']([-+]?\d+(?:\.\d+)?)["']/i.exec(attrs);
    const lonM = /lon=["']([-+]?\d+(?:\.\d+)?)["']/i.exec(attrs);
    const timeM = /<time>([^<]+)<\/time>/i.exec(body);
    if (!latM || !lonM || !timeM) continue;
    const lat = Number(latM[1]);
    const lon = Number(lonM[1]);
    const timeMs = Date.parse(timeM[1].trim());
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(timeMs)) continue;
    const eleM = /<ele>([-+]?\d+(?:\.\d+)?)<\/ele>/i.exec(body);
    points.push({
      lat,
      lon,
      timeMs,
      ele: eleM ? Number(eleM[1]) : undefined,
    });
  }
  return points.sort((a, b) => a.timeMs - b.timeMs);
}

/**
 * Interpolate a photo timestamp onto sorted GPX track points, compensating for camera clock offset (in minutes).
 */
export function matchGpxTimestamp(
  track: GpxPoint[],
  takenIso: string | null | undefined,
  offsetMinutes = 0,
  maxWindowMs = 4 * 3600 * 1000
): { lat: number; lon: number; deltaMs: number } | null {
  if (!track.length || !takenIso) return null;
  const rawMs = Date.parse(String(takenIso).trim());
  if (!Number.isFinite(rawMs)) return null;
  const targetMs = rawMs + offsetMinutes * 60_000;

  if (targetMs <= track[0].timeMs) {
    const d = track[0].timeMs - targetMs;
    return d <= maxWindowMs ? { lat: track[0].lat, lon: track[0].lon, deltaMs: d } : null;
  }
  const last = track[track.length - 1];
  if (targetMs >= last.timeMs) {
    const d = targetMs - last.timeMs;
    return d <= maxWindowMs ? { lat: last.lat, lon: last.lon, deltaMs: d } : null;
  }

  let lo = 0;
  let hi = track.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (track[mid].timeMs <= targetMs) lo = mid;
    else hi = mid;
  }
  const p0 = track[lo];
  const p1 = track[hi];
  const span = Math.max(1, p1.timeMs - p0.timeMs);
  const t = Math.max(0, Math.min(1, (targetMs - p0.timeMs) / span));
  return {
    lat: +(p0.lat + (p1.lat - p0.lat) * t).toFixed(6),
    lon: +(p0.lon + (p1.lon - p0.lon) * t).toFixed(6),
    deltaMs: Math.min(targetMs - p0.timeMs, p1.timeMs - targetMs),
  };
}

/**
 * Panorama Boundary Warp: stretches valid column vertical spans smoothly to fill 100% of height (eliminating curved black triangles).
 */
export function warpPanoramaBoundaries(
  rgb: Buffer,
  validMask: Uint8Array,
  width: number,
  height: number,
  boundaryWarpPct: number
): Buffer {
  const warp = Math.max(0, Math.min(1, boundaryWarpPct / 100));
  if (warp <= 0.01 || width < 4 || height < 4) return rgb;

  const topY = new Int32Array(width);
  const botY = new Int32Array(width);
  for (let x = 0; x < width; x++) {
    let mn = height;
    let mx = -1;
    for (let y = 0; y < height; y++) {
      if (validMask[y * width + x]) {
        if (y < mn) mn = y;
        if (y > mx) mx = y;
      }
    }
    topY[x] = mn >= height ? 0 : mn;
    botY[x] = mx < 0 ? height - 1 : mx;
  }

  const out = Buffer.allocUnsafe(rgb.length);
  for (let x = 0; x < width; x++) {
    const y0 = topY[x];
    const y1 = Math.max(y0 + 1, botY[x]);
    const effTop = y0 * warp;
    const effBot = height - 1 - (height - 1 - y1) * warp;
    const effSpan = Math.max(1, effBot - effTop);

    for (let y = 0; y < height; y++) {
      // Map output y linearly from [0..height-1] to [effTop..effBot]
      const v = y / Math.max(1, height - 1);
      const syF = effTop + v * effSpan;
      const sy0 = Math.max(0, Math.min(height - 1, Math.floor(syF)));
      const sy1 = Math.max(0, Math.min(height - 1, sy0 + 1));
      const f = syF - sy0;

      const i0 = (sy0 * width + x) * 3;
      const i1 = (sy1 * width + x) * 3;
      const di = (y * width + x) * 3;
      out[di] = Math.round(rgb[i0] * (1 - f) + rgb[i1] * f);
      out[di + 1] = Math.round(rgb[i0 + 1] * (1 - f) + rgb[i1 + 1] * f);
      out[di + 2] = Math.round(rgb[i0 + 2] * (1 - f) + rgb[i1 + 2] * f);
    }
  }
  return out;
}

/**
 * Edge-Preserving Bilateral AI Detail Denoise: smooths high-ISO grain in flat areas while preserving crisp edges.
 */
export function denoiseEdgePreserving(
  rgb: Buffer,
  width: number,
  height: number,
  opts: { lumaStrength?: number; chromaStrength?: number; detailPreserve?: number } = {}
): Buffer {
  const lumaStr = Math.max(0, Math.min(1, (opts.lumaStrength ?? 65) / 100));
  const chromaStr = Math.max(0, Math.min(1, (opts.chromaStrength ?? 80) / 100));
  const detailKeep = Math.max(0.05, Math.min(1, (opts.detailPreserve ?? 60) / 100));
  const out = Buffer.allocUnsafe(rgb.length);

  // Sigma range controls edge sensitivity (lower detailKeep = stronger smoothing across small contrast steps)
  const lumaRangeSigma = 8 + (1 - detailKeep) * 34 + lumaStr * 18;
  const inv2LumaSigSq = 1 / (2 * lumaRangeSigma * lumaRangeSigma);
  const chromaRangeSigma = 18 + chromaStr * 45;
  const inv2ChromaSigSq = 1 / (2 * chromaRangeSigma * chromaRangeSigma);

  const luma = new Float32Array(width * height);
  const cb = new Float32Array(width * height);
  const cr = new Float32Array(width * height);

  for (let i = 0; i < width * height; i++) {
    const r = rgb[i * 3];
    const g = rgb[i * 3 + 1];
    const b = rgb[i * 3 + 2];
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
    cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const cy = luma[idx];
      const ccb = cb[idx];
      const ccr = cr[idx];

      let sumY = 0;
      let wY = 0;
      let sumCb = 0;
      let sumCr = 0;
      let wC = 0;

      for (let dy = -2; dy <= 2; dy++) {
        const ny = Math.max(0, Math.min(height - 1, y + dy));
        for (let dx = -2; dx <= 2; dx++) {
          const nx = Math.max(0, Math.min(width - 1, x + dx));
          const nIdx = ny * width + nx;
          const dist2 = dx * dx + dy * dy;
          const spatial = Math.exp(-dist2 / 6.0);

          const dLum = luma[nIdx] - cy;
          const wy = spatial * Math.exp(-(dLum * dLum) * inv2LumaSigSq);
          sumY += luma[nIdx] * wy;
          wY += wy;

          const wc = spatial * Math.exp(-(dLum * dLum) * inv2ChromaSigSq);
          sumCb += cb[nIdx] * wc;
          sumCr += cr[nIdx] * wc;
          wC += wc;
        }
      }

      const cleanY = cy * (1 - lumaStr) + (sumY / Math.max(1e-5, wY)) * lumaStr;
      const cleanCb = ccb * (1 - chromaStr) + (sumCb / Math.max(1e-5, wC)) * chromaStr - 128;
      const cleanCr = ccr * (1 - chromaStr) + (sumCr / Math.max(1e-5, wC)) * chromaStr - 128;

      const rr = Math.round(cleanY + 1.402 * cleanCr);
      const gg = Math.round(cleanY - 0.344136 * cleanCb - 0.714136 * cleanCr);
      const bb = Math.round(cleanY + 1.772 * cleanCb);

      out[idx * 3] = rr < 0 ? 0 : rr > 255 ? 255 : rr;
      out[idx * 3 + 1] = gg < 0 ? 0 : gg > 255 ? 255 : gg;
      out[idx * 3 + 2] = bb < 0 ? 0 : bb > 255 ? 255 : bb;
    }
  }

  return out;
}

export function registerAdobeTakeoverRoutes(app: Express): void {
  // 1. 14/16-Bit RAW Sensor Inspector & Highlight Recovery Preview
  app.post('/api/lrc/raw-sensor/inspect', async (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const pid = Number(o.photoId || 0);
      const r = pid ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Select a library photo first' });
        return;
      }
      const fp = libPath('originals', sourceId(r), r.ext);
      if (!fs.existsSync(fp)) {
        res.status(404).json({ error: 'Original file missing on disk' });
        return;
      }
      const rawBuf = fs.readFileSync(fp);
      const dngInfo = inspectDngBuffer(rawBuf);
      if (o.applyDecode && dngInfo?.decodableRaw) {
        const hlRec = Number(o.highlightRecovery ?? 0.85);
        const expStops = Number(o.exposureCompStops ?? 0);
        const decoded = await decodeUncompressedDngToSrgbRgb(rawBuf, 2000, {
          highlightRecovery: hlRec,
          exposureCompStops: expStops,
        });
        if (decoded) {
          const jpegBuf = await sharp(decoded.rgb, {
            raw: { width: decoded.width, height: decoded.height, channels: 3 },
          })
            .jpeg({ quality: 96 })
            .toBuffer();
          const base = String(r.filename || `raw-${pid}`).replace(/\.[^.]+$/, '');
          const outName = `${base}-14bit-HDR.jpg`;
          const nid = await addPhotoToLibrary(jpegBuf, outName, 'jpg', `${r.keywords || ''}, raw-sensor`.replace(/^,\s*/, ''));
          res.json({ ok: true, id: nid, filename: outName, sensor: dngInfo });
          return;
        }
      }
      const meta = await sharp(rawBuf, { failOn: 'none' }).metadata().catch(() => null);
      res.json({
        ok: true,
        filename: r.filename,
        ext: r.ext,
        bytes: rawBuf.length,
        dngInfo,
        fallbackMeta: meta
          ? { width: meta.width, height: meta.height, format: meta.format, depth: meta.depth, space: meta.space }
          : null,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'RAW sensor inspection failed' });
    }
  });

  // 2. AI Detail-Preserving Bilateral Denoise Export Copy
  app.post('/api/lrc/ai-denoise/:pid', async (req: Request, res: Response) => {
    try {
      const pid = Number(req.params.pid);
      const r = getPhotoRow(pid);
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const lumaStrength = Math.max(0, Math.min(100, Number(o.lumaStrength ?? 68)));
      const chromaStrength = Math.max(0, Math.min(100, Number(o.chromaStrength ?? 85)));
      const detailPreserve = Math.max(5, Math.min(100, Number(o.detailPreserve ?? 64)));

      const rawBuf = fs.readFileSync(libPath('originals', sourceId(r), r.ext));
      const dec = await decodeSrgbRgbBuffer(rawBuf, r.ext, 2000);
      const denoised = denoiseEdgePreserving(dec.rgb, dec.width, dec.height, {
        lumaStrength,
        chromaStrength,
        detailPreserve,
      });
      const outBuf = await sharp(denoised, { raw: { width: dec.width, height: dec.height, channels: 3 } })
        .jpeg({ quality: 96 })
        .toBuffer();

      const base = String(r.filename || `photo-${pid}`).replace(/\.[^.]+$/, '');
      const outName = `${base}-DenoiseAI.jpg`;
      const kw = `${r.keywords || ''}, ai-denoise`.replace(/^,\s*/, '').trim();
      const nid = await addPhotoToLibrary(outBuf, outName, 'jpg', kw);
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
        filename: outName,
        width: dec.width,
        height: dec.height,
        message: `Created AI Edge-Preserved Denoise copy "${outName}".`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'AI Denoise failed' });
    }
  });

  // 3. GPX Tracklog Auto-Geotagger
  app.post('/api/lrc/map/import-gpx', (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const gpxXml = String(o.gpxXml || '');
      const offsetMinutes = Number(o.offsetMinutes || 0);
      const placeHint = String(o.placeName || 'GPX Tracklog').trim();
      const targetIds = Array.isArray(o.photoIds) && o.photoIds.length ? o.photoIds.map(Number).filter((x) => x > 0) : null;

      const points = parseGpxTracklog(gpxXml);
      if (!points.length) {
        res.status(400).json({ error: 'No <trkpt> GPS coordinates with timestamps found in GPX file' });
        return;
      }

      const rows = (
        targetIds
          ? db.prepare(`SELECT id, filename, taken FROM photos WHERE master IS NULL AND id IN (${targetIds.map(() => '?').join(',')})`).all(...targetIds)
          : db.prepare('SELECT id, filename, taken FROM photos WHERE master IS NULL AND taken IS NOT NULL').all()
      ) as PhotoRow[];

      const upsert = db.prepare(`
        INSERT INTO photo_meta_lrc(photo_id, gps_lat, gps_lon, gps_place)
        VALUES(?, ?, ?, ?)
        ON CONFLICT(photo_id) DO UPDATE SET gps_lat = excluded.gps_lat, gps_lon = excluded.gps_lon,
          gps_place = CASE WHEN COALESCE(photo_meta_lrc.gps_place, '') = '' THEN excluded.gps_place ELSE photo_meta_lrc.gps_place END
      `);

      const matched: { photoId: number; filename: string; lat: number; lon: number }[] = [];
      const tx = db.transaction(() => {
        for (const r of rows) {
          const hit = matchGpxTimestamp(points, r.taken, offsetMinutes);
          if (!hit) continue;
          upsert.run(r.id, hit.lat, hit.lon, placeHint);
          matched.push({ photoId: r.id, filename: r.filename, lat: hit.lat, lon: hit.lon });
        }
      });
      tx();

      res.json({
        ok: true,
        trackPoints: points.length,
        matchedCount: matched.length,
        matched: matched.slice(0, 50),
        message: `Auto-geotagged ${matched.length} photo(s) from ${points.length} GPX trackpoints.`,
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'GPX import failed' });
    }
  });

  // 4. People & Face Indexing Engine
  app.post('/api/people/scan', async (req: Request, res: Response) => {
    try {
      const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const limit = Math.max(1, Math.min(120, Number(o.limit || 40)));
      const rows = db
        .prepare('SELECT id, filename, ext, master FROM photos WHERE master IS NULL ORDER BY id DESC LIMIT ?')
        .all(limit) as PhotoRow[];

      const clearUnlabeled = db.prepare("DELETE FROM people_faces WHERE photo_id = ? AND COALESCE(person_name, '') = ''");
      const hasAnyStmt = db.prepare('SELECT COUNT(*) AS n FROM people_faces WHERE photo_id = ?');
      const insStmt = db.prepare(
        'INSERT INTO people_faces(photo_id, person_name, box_x, box_y, box_w, box_h, confidence) VALUES(?, ?, ?, ?, ?, ?, ?)'
      );

      let totalFaces = 0;
      let scanned = 0;
      for (const r of rows) {
        try {
          const fp = libPath('originals', sourceId(r), r.ext);
          if (!fs.existsSync(fp)) continue;
          const rawBuf = fs.readFileSync(fp);
          const dec = await decodeSrgbRgbBuffer(rawBuf, r.ext, 320);
          const boxes = detectFaceCandidates(dec.rgb, dec.width, dec.height);
          scanned++;
          if (boxes.length) {
            const existing = (hasAnyStmt.get(r.id) as { n: number }).n;
            if (existing === 0) {
              for (const b of boxes) {
                insStmt.run(r.id, '', b.x, b.y, b.w, b.h, b.confidence);
                totalFaces++;
              }
            } else {
              clearUnlabeled.run(r.id);
              const namedLeft = (hasAnyStmt.get(r.id) as { n: number }).n;
              if (namedLeft === 0) {
                for (const b of boxes) {
                  insStmt.run(r.id, '', b.x, b.y, b.w, b.h, b.confidence);
                  totalFaces++;
                }
              }
            }
          }
        } catch {
          // ignore unreadable photo
        }
      }

      res.json({
        ok: true,
        scanned,
        detectedFaces: totalFaces,
        message: `Scanned ${scanned} photos and indexed ${totalFaces} face candidate(s).`,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'People scan failed' });
    }
  });

  app.get('/api/people/list', (_req: Request, res: Response) => {
    const faces = db
      .prepare(
        `SELECT pf.id, pf.photo_id AS photoId, pf.person_name AS personName, pf.box_x AS boxX, pf.box_y AS boxY,
                pf.box_w AS boxW, pf.box_h AS boxH, pf.confidence, p.filename
         FROM people_faces pf
         JOIN photos p ON p.id = pf.photo_id
         ORDER BY CASE WHEN pf.person_name = '' THEN 1 ELSE 0 END, pf.person_name ASC, pf.confidence DESC`
      )
      .all() as any[];

    const groupsMap = new Map<string, { name: string; count: number; photoIds: number[]; sampleFace: any }>();
    for (const f of faces) {
      const key = f.personName ? String(f.personName) : '__unnamed__';
      const cur = groupsMap.get(key);
      if (!cur) {
        groupsMap.set(key, {
          name: f.personName || 'Unnamed Faces',
          count: 1,
          photoIds: [f.photoId],
          sampleFace: f,
        });
      } else {
        cur.count++;
        if (!cur.photoIds.includes(f.photoId)) cur.photoIds.push(f.photoId);
      }
    }

    res.json({
      faces,
      people: [...groupsMap.values()],
    });
  });

  app.post('/api/people/tag', (req: Request, res: Response) => {
    const o = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const faceId = Number(o.faceId || 0);
    const photoId = Number(o.photoId || 0);
    const personName = String(o.personName || '').trim().slice(0, 80);
    if (!personName) {
      res.status(400).json({ error: 'Person name is required' });
      return;
    }

    if (faceId > 0) {
      db.prepare('UPDATE people_faces SET person_name = ? WHERE id = ?').run(personName, faceId);
    } else if (photoId > 0) {
      const existing = db.prepare('SELECT id FROM people_faces WHERE photo_id = ? LIMIT 1').get(photoId) as { id: number } | undefined;
      if (existing) {
        db.prepare('UPDATE people_faces SET person_name = ? WHERE id = ?').run(personName, existing.id);
      } else {
        db.prepare('INSERT INTO people_faces(photo_id, person_name, box_x, box_y, box_w, box_h, confidence) VALUES(?, ?, 0.25, 0.15, 0.5, 0.5, 0.9)').run(
          photoId,
          personName
        );
      }
    } else {
      res.status(400).json({ error: 'faceId or photoId required' });
      return;
    }

    if (o.createCollection) {
      const targetPid = photoId || (db.prepare('SELECT photo_id FROM people_faces WHERE id = ?').get(faceId) as { photo_id: number } | undefined)?.photo_id;
      if (targetPid) {
        db.prepare('INSERT OR IGNORE INTO collections(name) VALUES(?)').run(`Person: ${personName}`);
        const col = db.prepare('SELECT id FROM collections WHERE name = ?').get(`Person: ${personName}`) as { id: number } | undefined;
        if (col) {
          db.prepare('INSERT OR IGNORE INTO cp(collection_id, photo_id) VALUES(?, ?)').run(col.id, targetPid);
        }
      }
    }

    res.json({ ok: true, personName });
  });
}
