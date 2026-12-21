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

export function wrapWasmDatabase(wasmDb: any, dbFilePath?: string): Database.Database {
  let txDepth = 0;

  const wrapper: any = {
    open: true,
    inTransaction: false,
    exec(sql: string) {
      wasmDb.exec(sql);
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
      const stmt = wasmDb.prepare(sql);
      return {
        get(...args: any[]) {
          return stmt.get(normalizeSqlArgs(args));
        },
        all(...args: any[]) {
          return stmt.all(normalizeSqlArgs(args));
        },
        run(...args: any[]) {
          return stmt.run(normalizeSqlArgs(args));
        },
        iterate(...args: any[]) {
          return stmt.iterate(normalizeSqlArgs(args));
        },
      };
    },
    transaction(fn: (...args: any[]) => any) {
      const runTx = (...args: any[]) => {
        const spName = `sp_${txDepth}`;
        const isRoot = txDepth === 0;
        txDepth += 1;
        wrapper.inTransaction = true;
        if (isRoot) wasmDb.exec('BEGIN IMMEDIATE');
        else wasmDb.exec(`SAVEPOINT ${spName}`);
        try {
          const result = fn(...args);
          if (isRoot) wasmDb.exec('COMMIT');
          else wasmDb.exec(`RELEASE SAVEPOINT ${spName}`);
          return result;
        } catch (err) {
          try {
            if (isRoot) wasmDb.exec('ROLLBACK');
            else wasmDb.exec(`ROLLBACK TO SAVEPOINT ${spName}`);
          } catch {}
          throw err;
        } finally {
          txDepth -= 1;
          wrapper.inTransaction = txDepth > 0;
        }
      };
      (runTx as any).immediate = runTx;
      (runTx as any).deferred = runTx;
      (runTx as any).exclusive = runTx;
      return runTx;
    },
    async backup(destinationFile: string) {
      const escaped = String(destinationFile).replace(/'/g, "''");
      try {
        if (fs.existsSync(destinationFile)) fs.unlinkSync(destinationFile);
      } catch {}
      try {
        wasmDb.exec(`VACUUM INTO '${escaped}'`);
      } catch (vacuumErr) {
        if (dbFilePath && dbFilePath !== ':memory:' && fs.existsSync(dbFilePath)) {
          fs.copyFileSync(dbFilePath, destinationFile);
        } else {
          throw vacuumErr;
        }
      }
      return { totalPages: 1, remainingPages: 0 };
    },
    close() {
      wrapper.open = false;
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
