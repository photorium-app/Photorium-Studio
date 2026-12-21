import type Database from 'better-sqlite3';
import { RAW_EXTS } from './imageOps.js';

export interface CatalogQueryParams {
  rating?: number;
  flag?: string;
  coll?: string;
  q?: string;
  sort?: string;
  f?: string;
  cam?: string;
  lens?: string;
  isoBand?: string;
  rawOnly?: boolean;
  limit?: number;
  offset?: number;
}

export interface CatalogFacetBucket {
  value: string;
  count: number;
}

export interface CatalogFacetsResult {
  totalCount: number;
  masterCount: number;
  virtualCopyCount: number;
  rawCount: number;
  pickedCount: number;
  rejectedCount: number;
  ratings: Record<number, number>;
  cameras: CatalogFacetBucket[];
  lenses: CatalogFacetBucket[];
  isoBands: CatalogFacetBucket[];
  queryMs: number;
}

export interface CatalogPageResult {
  items: any[];
  total: number;
  limit: number;
  offset: number;
  queryMs: number;
  indexed: true;
}

const RAW_LIST_SQL = Array.from(RAW_EXTS)
  .map((e) => `'${e.replace(/[^a-z0-9]/g, '')}'`)
  .join(', ');

function buildCatalogWhere(params: CatalogQueryParams): { whereSql: string; args: any[] } {
  const clauses: string[] = [];
  const args: any[] = [];

  const rt = Number(params.rating || 0);
  if (rt > 0) {
    clauses.push('p.rating >= ?');
    args.push(rt);
  }

  const fl = String(params.flag || '').trim();
  if (fl) {
    clauses.push('p.flag = ?');
    args.push(fl);
  }

  const co = String(params.coll || '').trim();
  if (/^\d+$/.test(co)) {
    clauses.push('EXISTS (SELECT 1 FROM cp WHERE cp.collection_id = ? AND cp.photo_id = p.id)');
    args.push(Number(co));
  }

  const cam = String(params.cam || '').trim();
  if (cam) {
    clauses.push('COALESCE(pm.camera, p.camera) = ?');
    args.push(cam);
  }

  const lens = String(params.lens || '').trim();
  if (lens) {
    clauses.push('COALESCE(pm.lens, p.lens) = ?');
    args.push(lens);
  }

  const isoBand = String(params.isoBand || '').trim();
  if (isoBand === 'low') {
    clauses.push('COALESCE(pm.iso, p.iso, 0) > 0 AND COALESCE(pm.iso, p.iso, 0) <= 400');
  } else if (isoBand === 'mid') {
    clauses.push('COALESCE(pm.iso, p.iso, 0) > 400 AND COALESCE(pm.iso, p.iso, 0) <= 1600');
  } else if (isoBand === 'high') {
    clauses.push('COALESCE(pm.iso, p.iso, 0) > 1600');
  }

  if (params.rawOnly) {
    clauses.push(`LOWER(COALESCE(p.ext, '')) IN (${RAW_LIST_SQL})`);
  }

  const terms = String(params.q || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  for (const t of terms) {
    clauses.push(
      "(LOWER(COALESCE(p.filename, '')) LIKE ? OR LOWER(COALESCE(p.keywords, '')) LIKE ? OR LOWER(COALESCE(pm.camera, p.camera, '')) LIKE ? OR LOWER(COALESCE(pm.lens, p.lens, '')) LIKE ?)"
    );
    const pat = `%${t}%`;
    args.push(pat, pat, pat, pat);
  }

  return {
    whereSql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    args,
  };
}

function buildOrderSql(sort?: string): string {
  const so = String(sort || 'id');
  const baseTie = 'COALESCE(p.master, p.id) ASC, (CASE WHEN p.master IS NULL THEN 0 ELSE 1 END) ASC, p.id ASC';
  if (so === 'taken') {
    return `ORDER BY (CASE WHEN COALESCE(pm.taken, p.taken) IS NULL THEN 1 ELSE 0 END) ASC, COALESCE(pm.taken, p.taken) ASC, ${baseTie}`;
  }
  if (so === 'name') {
    return `ORDER BY LOWER(COALESCE(p.filename, '')) ASC, ${baseTie}`;
  }
  if (so === 'rating') {
    return `ORDER BY p.rating DESC, ${baseTie}`;
  }
  if (so === 'sharp') {
    return `ORDER BY COALESCE(pm.sharp, p.sharp, 0) DESC, ${baseTie}`;
  }
  if (so === 'iso') {
    return `ORDER BY (CASE WHEN COALESCE(pm.iso, p.iso) IS NULL THEN 1 ELSE 0 END) ASC, COALESCE(pm.iso, p.iso, 0) ASC, ${baseTie}`;
  }
  return `ORDER BY ${baseTie}`;
}

export function queryIndexedCatalog(
  sqliteDb: Database.Database,
  params: CatalogQueryParams,
  metaBySourceId?: Record<number, { soft: boolean; grpn: number; best: boolean }>
): CatalogPageResult {
  const t0 = performance.now();
  const { whereSql, args } = buildCatalogWhere(params);
  const orderSql = buildOrderSql(params.sort);
  const specialFilter = String(params.f || '').trim();

  const limitRaw = params.limit !== undefined ? Number(params.limit) : 0;
  const offsetRaw = params.offset !== undefined ? Number(params.offset) : 0;
  const hasPaging = Number.isFinite(limitRaw) && limitRaw > 0 && !specialFilter;
  const limit = hasPaging ? Math.min(2000, Math.max(1, Math.floor(limitRaw))) : 0;
  const offset = hasPaging ? Math.max(0, Math.floor(offsetRaw || 0)) : 0;

  let total = 0;
  if (hasPaging) {
    const cntRow = sqliteDb
      .prepare(`SELECT COUNT(*) AS n FROM photos p LEFT JOIN photos pm ON pm.id = p.master ${whereSql}`)
      .get(...args) as { n: number };
    total = Number(cntRow?.n || 0);
  }

  const sql = `
    SELECT
      p.id,
      p.sha,
      p.filename,
      p.ext,
      p.rating,
      p.flag,
      p.edit,
      p.keywords,
      p.master,
      COALESCE(pm.taken, p.taken) AS taken,
      COALESCE(pm.camera, p.camera) AS camera,
      COALESCE(pm.lens, p.lens) AS lens,
      COALESCE(pm.focal, p.focal) AS focal,
      COALESCE(pm.fnum, p.fnum) AS fnum,
      COALESCE(pm.shutter, p.shutter) AS shutter,
      COALESCE(pm.iso, p.iso) AS iso,
      COALESCE(pm.sharp, p.sharp) AS sharp
    FROM photos p
    LEFT JOIN photos pm ON pm.id = p.master
    ${whereSql}
    ${orderSql}
    ${hasPaging ? 'LIMIT ? OFFSET ?' : ''}
  `;
  const rows = (hasPaging
    ? sqliteDb.prepare(sql).all(...args, limit, offset)
    : sqliteDb.prepare(sql).all(...args)) as Record<string, any>[];

  const items: any[] = [];
  for (const r of rows) {
    const sid = r.master || r.id;
    const mt = metaBySourceId ? metaBySourceId[sid] : undefined;
    const soft = Boolean(mt?.soft);
    const grpn = mt?.grpn || 1;
    const best = Boolean(mt?.best);

    if (specialFilter === 'soft' && !soft) continue;
    if (specialFilter === 'bursts' && grpn < 2) continue;
    if (specialFilter === 'top' && grpn > 1 && !best) continue;

    items.push({
      id: r.id,
      sha: r.sha || '',
      filename: r.filename,
      ext: r.ext || '',
      rating: r.rating || 0,
      flag: r.flag || 'none',
      edit: r.edit,
      keywords: r.keywords || '',
      master: r.master ?? null,
      taken: r.taken ?? null,
      camera: r.camera ?? null,
      lens: r.lens ?? null,
      focal: r.focal ?? null,
      fnum: r.fnum ?? null,
      shutter: r.shutter ?? null,
      iso: r.iso ?? null,
      sharp: r.sharp ?? null,
      soft,
      grpn,
      best,
    });
  }

  if (!hasPaging) total = items.length;
  const queryMs = Math.round((performance.now() - t0) * 100) / 100;
  return {
    items,
    total,
    limit: hasPaging ? limit : items.length,
    offset: hasPaging ? offset : 0,
    queryMs,
    indexed: true,
  };
}

export function getIndexedCatalogFacets(sqliteDb: Database.Database): CatalogFacetsResult {
  const t0 = performance.now();
  const summary = sqliteDb
    .prepare(
      `SELECT
         COUNT(*) AS totalCount,
         SUM(CASE WHEN master IS NULL THEN 1 ELSE 0 END) AS masterCount,
         SUM(CASE WHEN master IS NOT NULL THEN 1 ELSE 0 END) AS virtualCopyCount,
         SUM(CASE WHEN LOWER(COALESCE(ext, '')) IN (${RAW_LIST_SQL}) THEN 1 ELSE 0 END) AS rawCount,
         SUM(CASE WHEN flag = 'picked' THEN 1 ELSE 0 END) AS pickedCount,
         SUM(CASE WHEN flag = 'rejected' THEN 1 ELSE 0 END) AS rejectedCount,
         SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS r5,
         SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS r4,
         SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS r3,
         SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS r2,
         SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS r1,
         SUM(CASE WHEN rating = 0 THEN 1 ELSE 0 END) AS r0
       FROM photos`
    )
    .get() as Record<string, number>;

  const cameras = sqliteDb
    .prepare(
      `SELECT camera AS value, COUNT(*) AS count
       FROM photos
       WHERE camera IS NOT NULL AND camera != '' AND master IS NULL
       GROUP BY camera
       ORDER BY count DESC, camera ASC
       LIMIT 100`
    )
    .all() as CatalogFacetBucket[];

  const lenses = sqliteDb
    .prepare(
      `SELECT lens AS value, COUNT(*) AS count
       FROM photos
       WHERE lens IS NOT NULL AND lens != '' AND master IS NULL
       GROUP BY lens
       ORDER BY count DESC, lens ASC
       LIMIT 100`
    )
    .all() as CatalogFacetBucket[];

  const isoRows = sqliteDb
    .prepare(
      `SELECT
         CASE
           WHEN iso IS NULL OR iso <= 0 THEN 'unknown'
           WHEN iso <= 400 THEN 'low'
           WHEN iso <= 1600 THEN 'mid'
           ELSE 'high'
         END AS value,
         COUNT(*) AS count
       FROM photos
       WHERE master IS NULL
       GROUP BY value`
    )
    .all() as CatalogFacetBucket[];

  const queryMs = Math.round((performance.now() - t0) * 100) / 100;
  return {
    totalCount: Number(summary?.totalCount || 0),
    masterCount: Number(summary?.masterCount || 0),
    virtualCopyCount: Number(summary?.virtualCopyCount || 0),
    rawCount: Number(summary?.rawCount || 0),
    pickedCount: Number(summary?.pickedCount || 0),
    rejectedCount: Number(summary?.rejectedCount || 0),
    ratings: {
      5: Number(summary?.r5 || 0),
      4: Number(summary?.r4 || 0),
      3: Number(summary?.r3 || 0),
      2: Number(summary?.r2 || 0),
      1: Number(summary?.r1 || 0),
      0: Number(summary?.r0 || 0),
    },
    cameras,
    lenses,
    isoBands: isoRows,
    queryMs,
  };
}
