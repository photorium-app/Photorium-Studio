import type Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const reqBase =
  typeof __filename === 'string' && path.isAbsolute(__filename)
    ? __filename
    : path.join(process.env.PHOTORIUM_APP_ROOT || process.cwd(), 'package.json');
const req = createRequire(reqBase);

export interface SqliteOpenOptions {
  readonly?: boolean;
  fileMustExist?: boolean;
}

function logSqliteStep(msg: string, isCrash = false): void {
  const line = `[${new Date().toISOString()}] ${isCrash ? 'CRASH' : 'STEP'}: [sqlite] ${msg}\n`;
  try {
    const logPath = process.env.PHOTORIUM_STARTUP_LOG_PATH;
    if (logPath) fs.appendFileSync(logPath, line, 'utf8');
    const crashPath = process.env.PHOTORIUM_CRASH_LOG_PATH;
    if (crashPath) fs.appendFileSync(crashPath, line, 'utf8');
    if (process.env.PHOTORIUM_EMBEDDED_SERVER === '1' || isCrash) {
      process.stderr.write(line);
    }
  } catch {}
}

function normalizeSqlArgs(args: any[]): any {
  if (args.length === 0) return [];
  if (args.length === 1) {
    const first = args[0];
    if (Array.isArray(first)) {
      return first.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
    }
    if (first && typeof first === 'object' && !(first instanceof Uint8Array) && !(first instanceof Buffer)) {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(first)) {
        out[k] = v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v;
      }
      return out;
    }
  }
  return args.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
}

export function isSqliteBusyOrLockError(err: any): boolean {
  const code = String(err?.code || '').toUpperCase();
  if (code === 'SQLITE_BUSY' || code === 'SQLITE_LOCKED') return true;
  const msg = String(err?.message || '').toLowerCase();
  return /sqlite_busy|sqlite_locked|database is locked|cannot start a transaction within a transaction|sql statements in progress|cannot vacuum from within a transaction/.test(msg);
}

export function withSqliteBusyRetry<T>(fn: () => T, maxAttempts = 4): T {
  let lastErr: any;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return fn();
    } catch (err: any) {
      lastErr = err;
      if (!isSqliteBusyOrLockError(err) || attempt === maxAttempts - 1) throw err;
      // Short synchronous backoff using Atomics.wait when available so read routes recover cleanly
      const delayMs = 20 * (attempt + 1);
      try {
        const sab = new SharedArrayBuffer(4);
        Atomics.wait(new Int32Array(sab), 0, 0, delayMs);
      } catch {
        const end = Date.now() + delayMs;
        while (Date.now() < end) {}
      }
    }
  }
  throw lastErr;
}

export function wrapWasmDatabase(wasmDb: any, dbFilePath?: string): Database.Database {
  let txDepth = 0;
  const MAX_CACHED_STMTS = 48;
  const stmtCache = new Map<string, any>();
  const activeStmts = new Set<any>();

  const getRealInTransaction = (): boolean => {
    try {
      return Boolean(wasmDb.inTransaction);
    } catch {
      return txDepth > 0;
    }
  };

  const syncTxState = () => {
    const realTx = getRealInTransaction();
    if (!realTx) txDepth = 0;
    wrapper.inTransaction = realTx || txDepth > 0;
  };

  const safeFinalizeRaw = (rawStmt: any) => {
    if (!rawStmt) return;
    activeStmts.delete(rawStmt);
    try {
      if (typeof rawStmt.finalize === 'function' && !rawStmt.isFinalized) {
        rawStmt.finalize();
      }
    } catch {}
  };

  const finalizeAllStatements = () => {
    for (const [, rawStmt] of stmtCache) {
      safeFinalizeRaw(rawStmt);
    }
    stmtCache.clear();
    for (const rawStmt of Array.from(activeStmts)) {
      safeFinalizeRaw(rawStmt);
    }
    activeStmts.clear();
  };

  const evictOldestIfNeeded = () => {
    while (stmtCache.size >= MAX_CACHED_STMTS) {
      const oldestKey = stmtCache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldStmt = stmtCache.get(oldestKey);
      stmtCache.delete(oldestKey);
      safeFinalizeRaw(oldStmt);
    }
  };

  const getOrCreateStmt = (sql: string, forceFresh = false): { raw: any; cached: boolean } => {
    if (forceFresh) {
      const raw = wasmDb.prepare(sql);
      activeStmts.add(raw);
      return { raw, cached: false };
    }
    const existing = stmtCache.get(sql);
    if (existing && !existing.isFinalized) {
      // Refresh LRU order
      stmtCache.delete(sql);
      stmtCache.set(sql, existing);
      return { raw: existing, cached: true };
    }
    if (existing) stmtCache.delete(sql);
    evictOldestIfNeeded();
    const raw = wasmDb.prepare(sql);
    stmtCache.set(sql, raw);
    return { raw, cached: true };
  };

  const invokeCachedStmt = (sql: string, method: 'get' | 'all' | 'run', args: any[]) => {
    const norm = normalizeSqlArgs(args);
    let entry = getOrCreateStmt(sql, false);
    try {
      return entry.raw[method](norm);
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      // If cached statement was finalized/reset unexpectedly (e.g., after backup/VACUUM), re-prepare once
      if (/finalized|misuse|statements in progress/.test(msg)) {
        stmtCache.delete(sql);
        safeFinalizeRaw(entry.raw);
        entry = getOrCreateStmt(sql, true);
        try {
          return entry.raw[method](norm);
        } finally {
          safeFinalizeRaw(entry.raw);
        }
      }
      throw err;
    }
  };

  const wrapper: any = {
    open: true,
    inTransaction: false,
    exec(sql: string) {
      const res = wasmDb.exec(sql);
      syncTxState();
      return wrapper;
    },
    pragma(source: string, opts?: { simple?: boolean }) {
      const clean = String(source || '').trim().replace(/^PRAGMA\s+/i, '');
      try {
        const rows = wasmDb.all(`PRAGMA ${clean}`);
        if (opts?.simple) {
          if (!rows.length) return undefined;
          const firstRow = rows[0];
          const firstKey = Object.keys(firstRow)[0];
          return firstKey ? firstRow[firstKey] : undefined;
        }
        return rows;
      } catch (err: any) {
        if (/journal_mode|synchronous|busy_timeout/i.test(clean)) return opts?.simple ? 'memory' : [];
        throw err;
      }
    },
    prepare(sql: string) {
      const sqlStr = String(sql);
      // Validate syntax immediately just like better-sqlite3, reusing LRU slot
      getOrCreateStmt(sqlStr, false);
      return {
        get(...args: any[]) {
          return invokeCachedStmt(sqlStr, 'get', args);
        },
        all(...args: any[]) {
          return invokeCachedStmt(sqlStr, 'all', args);
        },
        run(...args: any[]) {
          return invokeCachedStmt(sqlStr, 'run', args);
        },
        iterate(...args: any[]) {
          const norm = normalizeSqlArgs(args);
          const fresh = getOrCreateStmt(sqlStr, true);
          const iter = fresh.raw.iterate(norm);
          return (function* () {
            try {
              yield* iter;
            } finally {
              safeFinalizeRaw(fresh.raw);
            }
          })();
        },
        finalize() {
          const cached = stmtCache.get(sqlStr);
          if (cached) {
            stmtCache.delete(sqlStr);
            safeFinalizeRaw(cached);
          }
        },
      };
    },
    transaction(fn: (...args: any[]) => any) {
      const runTx = (...args: any[]) => {
        // Reconcile txDepth with SQLite's actual transaction state before entering
        if (!getRealInTransaction()) {
          txDepth = 0;
          wrapper.inTransaction = false;
        }
        const isRoot = txDepth === 0 && !getRealInTransaction();
        const spName = `sp_${txDepth}`;
        let started = false;
        try {
          if (isRoot) {
            wasmDb.exec('BEGIN IMMEDIATE');
          } else {
            wasmDb.exec(`SAVEPOINT ${spName}`);
          }
          started = true;
          txDepth += 1;
          wrapper.inTransaction = true;
        } catch (beginErr: any) {
          syncTxState();
          throw beginErr;
        }

        try {
          const result = fn(...args);
          if (isRoot) {
            wasmDb.exec('COMMIT');
          } else {
            wasmDb.exec(`RELEASE SAVEPOINT ${spName}`);
          }
          return result;
        } catch (err) {
          try {
            if (isRoot) {
              if (getRealInTransaction()) wasmDb.exec('ROLLBACK');
            } else {
              wasmDb.exec(`ROLLBACK TO SAVEPOINT ${spName}`);
              // SQLite keeps the savepoint open after ROLLBACK TO; release it so transaction state never leaks
              wasmDb.exec(`RELEASE SAVEPOINT ${spName}`);
            }
          } catch {}
          throw err;
        } finally {
          if (started) txDepth = Math.max(0, txDepth - 1);
          syncTxState();
        }
      };
      (runTx as any).immediate = runTx;
      (runTx as any).deferred = runTx;
      (runTx as any).exclusive = runTx;
      return runTx;
    },
    finalizeStatements() {
      finalizeAllStatements();
    },
    async backup(destinationFile: string) {
      // Never VACUUM while a transaction is active
      if (getRealInTransaction() || txDepth > 0) {
        if (dbFilePath && dbFilePath !== ':memory:' && fs.existsSync(dbFilePath)) {
          const tmpDst = `${destinationFile}.tmp`;
          fs.copyFileSync(dbFilePath, tmpDst);
          fs.renameSync(tmpDst, destinationFile);
          return { totalPages: 1, remainingPages: 0 };
        }
        throw new Error('Cannot backup database while a transaction is in progress.');
      }
      // Finalize all open/cached WASM statements so VACUUM INTO never throws "SQL statements in progress"
      finalizeAllStatements();
      const normalizedDst = String(destinationFile).replace(/\\/g, '/');
      const escaped = normalizedDst.replace(/'/g, "''");
      const tmpDst = `${destinationFile}.tmp`;
      const tmpEscaped = String(tmpDst).replace(/\\/g, '/').replace(/'/g, "''");
      try {
        if (fs.existsSync(tmpDst)) fs.unlinkSync(tmpDst);
      } catch {}
      try {
        wasmDb.exec(`VACUUM INTO '${tmpEscaped}'`);
        if (fs.existsSync(tmpDst)) {
          if (fs.existsSync(destinationFile)) fs.unlinkSync(destinationFile);
          fs.renameSync(tmpDst, destinationFile);
        }
      } catch (vacuumErr: any) {
        try { if (fs.existsSync(tmpDst)) fs.unlinkSync(tmpDst); } catch {}
        logSqliteStep(`VACUUM INTO fallback to copyFileSync (${vacuumErr?.message || vacuumErr})`);
        if (dbFilePath && dbFilePath !== ':memory:' && fs.existsSync(dbFilePath)) {
          fs.copyFileSync(dbFilePath, tmpDst);
          if (fs.existsSync(destinationFile)) fs.unlinkSync(destinationFile);
          fs.renameSync(tmpDst, destinationFile);
        } else {
          // Last-resort attempt direct VACUUM INTO if normalized path differs
          try {
            if (fs.existsSync(destinationFile)) fs.unlinkSync(destinationFile);
            wasmDb.exec(`VACUUM INTO '${escaped}'`);
          } catch {
            throw vacuumErr;
          }
        }
      }
      return { totalPages: 1, remainingPages: 0 };
    },
    close() {
      wrapper.open = false;
      finalizeAllStatements();
      wasmDb.close();
      return wrapper;
    },
  };

  return wrapper as unknown as Database.Database;
}

let cachedEngineMode: 'better-sqlite3' | 'node-sqlite3-wasm' = 'better-sqlite3';

export function getSqliteEngineMode(): 'better-sqlite3' | 'node-sqlite3-wasm' {
  return cachedEngineMode;
}

function openWithWasm(dbFile: string, options: SqliteOpenOptions): Database.Database {
  logSqliteStep(`Opening database via node-sqlite3-wasm (${dbFile})...`);
  let wasmMod: any;
  let resolvedPath = '';
  try {
    resolvedPath = req.resolve('node-sqlite3-wasm');
    logSqliteStep(`Resolved node-sqlite3-wasm -> ${resolvedPath}`);
    wasmMod = req(resolvedPath);
  } catch (err: any) {
    if (resolvedPath && resolvedPath.includes('app.asar') && !resolvedPath.includes('app.asar.unpacked')) {
      const unpackedPath = resolvedPath.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
      logSqliteStep(`Retrying node-sqlite3-wasm from unpacked path -> ${unpackedPath}`);
      wasmMod = req(unpackedPath);
    } else {
      throw err;
    }
  }
  const WasmDatabase = wasmMod.Database || wasmMod.default?.Database || wasmMod;
  const wasmOpts: Record<string, any> = {};
  if (options.readonly) wasmOpts.readOnly = true;
  if (options.fileMustExist) wasmOpts.fileMustExist = true;
  logSqliteStep(`Instantiating WasmDatabase(${dbFile})...`);
  const wasmDb = new WasmDatabase(dbFile, wasmOpts);
  cachedEngineMode = 'node-sqlite3-wasm';
  logSqliteStep('Opened database via node-sqlite3-wasm.');
  return wrapWasmDatabase(wasmDb, dbFile);
}

function openWithBetterSqlite(dbFile: string, options: SqliteOpenOptions): Database.Database {
  logSqliteStep(`Opening database via better-sqlite3 (${dbFile})...`);
  const BetterSqlite3 = req('better-sqlite3') as typeof Database;
  const conn = new BetterSqlite3(dbFile, options);
  cachedEngineMode = 'better-sqlite3';
  logSqliteStep('Opened database via better-sqlite3.');
  return conn;
}

export function openSqliteDatabase(dbFile: string, options: SqliteOpenOptions = {}): Database.Database {
  const isElectron = Boolean(process.versions && process.versions.electron);
  const preferWasmFirst =
    (isElectron && process.env.PHOTORIUM_PREFER_NATIVE_SQLITE !== '1') ||
    process.env.PHOTORIUM_FORCE_WASM_SQLITE === '1';

  if (preferWasmFirst) {
    try {
      return openWithWasm(dbFile, options);
    } catch (wasmErr: any) {
      logSqliteStep(
        `node-sqlite3-wasm failed in Electron/WASM mode: ${wasmErr?.stack || wasmErr?.message || wasmErr}`,
        true
      );
      if (isElectron && process.env.PHOTORIUM_ALLOW_NATIVE_SQLITE_IN_ELECTRON !== '1') {
        throw new Error(`Electron WASM SQLite initialization failed: ${wasmErr?.message || wasmErr}`);
      }
      try {
        return openWithBetterSqlite(dbFile, options);
      } catch (nativeErr: any) {
        throw new Error(
          `SQLite initialization failed (wasm: ${wasmErr?.message || wasmErr}; native fallback: ${nativeErr?.message || nativeErr})`
        );
      }
    }
  }

  try {
    return openWithBetterSqlite(dbFile, options);
  } catch (nativeErr: any) {
    logSqliteStep(`better-sqlite3 failed (${nativeErr?.message || nativeErr}); trying node-sqlite3-wasm fallback...`);
    try {
      return openWithWasm(dbFile, options);
    } catch (wasmErr: any) {
      throw new Error(
        `SQLite initialization failed (native: ${nativeErr?.message || nativeErr}; wasm fallback: ${wasmErr?.message || wasmErr})`
      );
    }
  }
}
