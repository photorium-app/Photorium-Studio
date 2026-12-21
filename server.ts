import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import type http from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import { pathToFileURL } from 'url';
import { APP_ROOT, DELTA_DIR, PUBLIC_DIR, resolveRuntimeAsset } from './server/db.js';
import { registerAiRoutes } from './server/ai.js';
import { registerGeminiRoutes } from './server/gemini.js';
import { registerLrcRoutes } from './server/lrc.js';
import { registerPhotoRoutes } from './server/photos.js';
import { registerCloudRoutes } from './server/cloud.js';
import { paywallMiddleware, registerPublishRoutes } from './server/publish.js';
import { registerSorterRoutes } from './server/sorter.js';
import { registerCrdtRoutes } from './server/crdtServer.js';

export interface StartServerOptions {
  port?: number;
  host?: string;
  writeMarkers?: boolean;
}

export interface StartedServerInfo {
  app: express.Express;
  server: http.Server;
  port: number;
  host: string;
}

function logServerStep(msg: string): void {
  const line = `[${new Date().toISOString()}] STEP: [server] ${msg}\n`;
  try {
    const logPath = process.env.PHOTORIUM_STARTUP_LOG_PATH;
    if (logPath) fs.appendFileSync(logPath, line, 'utf8');
    const crashPath = process.env.PHOTORIUM_CRASH_LOG_PATH;
    if (crashPath) fs.appendFileSync(crashPath, line, 'utf8');
    if (process.env.PHOTORIUM_EMBEDDED_SERVER === '1') {
      process.stderr.write(line);
    }
  } catch {}
}

function logServerCrash(err: unknown): void {
  const stack = err && typeof err === 'object' && 'stack' in err ? String((err as Error).stack) : String(err);
  const line = `[${new Date().toISOString()}] CRASH: [server] ${stack}\n`;
  try {
    const logPath = process.env.PHOTORIUM_STARTUP_LOG_PATH;
    if (logPath) fs.appendFileSync(logPath, line, 'utf8');
    const crashPath = process.env.PHOTORIUM_CRASH_LOG_PATH;
    if (crashPath) fs.appendFileSync(crashPath, line, 'utf8');
    process.stderr.write(line);
  } catch {}
}

if (process.env.PHOTORIUM_EMBEDDED_SERVER === '1') {
  logServerStep(`Server module loaded cleanly (APP_ROOT=${APP_ROOT}, PUBLIC_DIR=${PUBLIC_DIR}).`);
}

export async function startServer(options: StartServerOptions = {}): Promise<StartedServerInfo> {
  try {
  const app = express();
  app.set('trust proxy', true);

  const envPortRaw = process.env.PORT;
  const hasExplicitPort = options.port !== undefined || (envPortRaw !== undefined && envPortRaw !== '');
  const port = options.port !== undefined
    ? Number(options.port)
    : envPortRaw !== undefined && envPortRaw !== ''
      ? Number(envPortRaw)
      : 3000;
  const host = options.host || process.env.HOST || (process.env.PHOTORIUM_EMBEDDED_SERVER === '1' ? '127.0.0.1' : '0.0.0.0');
  const writeMarkers = options.writeMarkers ?? process.env.PHOTORIUM_EMBEDDED_SERVER !== '1';
  const isProd = process.env.NODE_ENV === 'production';
  logServerStep(`startServer() initializing (host=${host}, port=${port}, isProd=${isProd})...`);

  // Parse JSON only for JSON content-types so binary upload/export routes receive raw buffers
  app.use(
    express.json({
      limit: '50mb',
      type: ['application/json', 'application/*+json'],
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  // Serve delta-patched assets first when an active verified delta overlay is mounted
  if (DELTA_DIR && fs.existsSync(DELTA_DIR)) {
    app.use('/static', express.static(path.join(DELTA_DIR, 'public', 'static')));
    app.use('/assets', express.static(path.join(DELTA_DIR, 'public', 'assets')));
    app.use('/legal', express.static(path.join(DELTA_DIR, 'public', 'legal')));
    app.use('/store', express.static(path.join(DELTA_DIR, 'public', 'store')));
  }

  // Serve public assets cleanly before paywall check
  app.use('/static', express.static(path.join(PUBLIC_DIR, 'static')));
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));
  app.use('/legal', express.static(path.join(PUBLIC_DIR, 'legal')));
  app.use('/store', express.static(path.join(PUBLIC_DIR, 'store')));
  app.use(
    '/download',
    express.static(path.join(PUBLIC_DIR, 'download'), {
      setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (filePath.toLowerCase().endsWith('.apk')) {
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Content-Disposition', 'attachment; filename="Photorium.apk"');
        }
      },
    })
  );

  const sendLandingPage = (_req: express.Request, res: express.Response) => {
    const rootLanding = resolveRuntimeAsset('landing.html');
    const pubLanding = resolveRuntimeAsset('public', 'landing.html');
    res.sendFile(fs.existsSync(rootLanding) ? rootLanding : pubLanding);
  };

  const wantsWebAppOnRoot = (req: express.Request): boolean => {
    if (process.env.PHOTORIUM_EMBEDDED_SERVER === '1') return true;
    const q = req.query || {};
    return Boolean(
      q.app === '1' ||
        q.guest === '1' ||
        q.auth ||
        q.tour === '1' ||
        q.membership_id ||
        q.mem_id ||
        q.checkout_status ||
        q.plan ||
        q.code ||
        q.state
    );
  };

  // Public marketing, landing & compliance pages (Whop pricing & buyer support)
  app.get(['/landing', '/landing.html'], sendLandingPage);
  app.get('/pricing', (_req, res) => {
    res.sendFile(resolveRuntimeAsset('public', 'pricing.html'));
  });
  app.get(['/refund', '/refund-policy'], (_req, res) => {
    res.sendFile(resolveRuntimeAsset('public', 'legal', 'refund-policy.html'));
  });
  app.get('/terms', (_req, res) => {
    res.sendFile(resolveRuntimeAsset('public', 'legal', 'terms-of-service.html'));
  });
  app.get('/privacy', (_req, res) => {
    res.sendFile(resolveRuntimeAsset('public', 'legal', 'privacy-policy.html'));
  });

  // Public health check endpoints for launchers, status probes, and browser readiness
  const handleHealth = (_req: express.Request, res: express.Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.status(200).json({
      status: 'ok',
      service: 'photorium-studio',
      uptime: Math.floor(process.uptime()),
      timestamp: Date.now(),
    });
  };
  app.get('/api/health', handleHealth);
  app.get('/health', handleHealth);

  // Enforce 7-day trial / auth / Defender security check on protected API routes
  app.use(paywallMiddleware);

  // Register domain route modules
  logServerStep('Registering Express API route modules...');
  registerPublishRoutes(app);
  registerCloudRoutes(app);
  registerPhotoRoutes(app);
  registerAiRoutes(app);
  registerSorterRoutes(app);
  registerLrcRoutes(app);
  registerGeminiRoutes(app);
  registerCrdtRoutes(app);
  logServerStep('All Express API route modules registered.');

  if (isProd) {
    const distDir = path.join(APP_ROOT, 'dist');
    const prodIdx = resolveRuntimeAsset('dist', 'index.html');
    logServerStep(`Configuring production static assets (distDir=${distDir}, deltaDir=${DELTA_DIR || 'none'}, indexExists=${fs.existsSync(prodIdx)}).`);
    const sendProdStudio = (_req: express.Request, res: express.Response) => {
      const idx = resolveRuntimeAsset('dist', 'index.html');
      if (fs.existsSync(idx)) res.sendFile(idx);
      else res.status(404).send('Production bundle not built');
    };
    if (DELTA_DIR && fs.existsSync(path.join(DELTA_DIR, 'dist'))) {
      app.use(express.static(path.join(DELTA_DIR, 'dist'), { index: false }));
    }
    app.use(express.static(distDir, { index: false }));
    app.get('/', (req, res) => {
      if (wantsWebAppOnRoot(req)) return sendProdStudio(req, res);
      return sendLandingPage(req, res);
    });
    app.get(['/app', '/app/*', '/studio'], sendProdStudio);
    app.get('*', sendProdStudio);
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    const sendDevStudio = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const htmlPath = path.join(APP_ROOT, 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (e) {
        next(e);
      }
    };

    app.get('/', async (req, res, next) => {
      if (!wantsWebAppOnRoot(req)) {
        sendLandingPage(req, res);
        return;
      }
      await sendDevStudio(req, res, next);
    });
    app.get(['/app', '/app/*', '/studio'], sendDevStudio);
  }

  // Global Express error handler: log exact stack traces and return structured JSON instead of opaque HTML 500
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logServerCrash(err);
    if (res.headersSent) return;
    const msg = String(err?.message || err || 'Internal server error');
    const code = /sqlite_busy|sqlite_locked|database is locked/i.test(msg) ? 'ERR_DB_LOCKED' : 'ERR_APP_INTERNAL';
    res.status(code === 'ERR_DB_LOCKED' ? 503 : 500).json({
      ok: false,
      code,
      error: msg,
      route: `${req.method} ${req.path}`,
    });
  });

  // Resilient port listener with ephemeral port (0) and automatic fallback support
  const isPortStrict = hasExplicitPort && port !== 0;

  return await new Promise<StartedServerInfo>((resolve, reject) => {
    function tryBind(p: number, attemptsLeft: number) {
      logServerStep(`Binding HTTP listener on ${host}:${p} (attemptsLeft=${attemptsLeft})...`);
      const srv = app.listen(p, host);
      let settled = false;

      srv.once('listening', () => {
        settled = true;
        const addr = srv.address() as AddressInfo | null;
        const activePort = addr && typeof addr.port === 'number' ? addr.port : p;
        const startupMsg = `[Photorium] Studio server ready on http://localhost:${activePort} (bound ${host}:${activePort})`;
        console.log(startupMsg);
        logServerStep(`HTTP server listening on http://${host}:${activePort}`);
        srv.on('error', (runtimeErr: any) => {
          logServerCrash(runtimeErr);
        });
        srv.on('close', () => {
          logServerStep(`HTTP server on ${host}:${activePort} closed.`);
        });
        if (writeMarkers) {
          try {
            fs.writeFileSync(path.join(APP_ROOT, '.server-port'), String(activePort), 'utf8');
            fs.writeFileSync(path.join(APP_ROOT, '.server-status'), 'READY', 'utf8');
            if (fs.existsSync(path.join(APP_ROOT, '.server-error'))) {
              fs.unlinkSync(path.join(APP_ROOT, '.server-error'));
            }
          } catch (e) {
            console.error('[Photorium] Failed to write server readiness markers:', e);
          }
        }
        resolve({ app, server: srv, port: activePort, host });
      });

      srv.once('error', (err: any) => {
        if (settled) {
          logServerCrash(err);
          return;
        }
        if (err.code === 'EADDRINUSE' && !isPortStrict && attemptsLeft > 0) {
          console.warn(`[Photorium] Port ${p} is in use. Trying port ${p + 1}...`);
          logServerStep(`Port ${p} in use; retrying on ${p + 1}...`);
          tryBind(p + 1, attemptsLeft - 1);
        } else {
          if (writeMarkers) {
            try {
              fs.writeFileSync(path.join(APP_ROOT, '.server-status'), `ERROR: ${err.message}`, 'utf8');
              fs.writeFileSync(path.join(APP_ROOT, '.server-error'), `${err.stack || err.message}`, 'utf8');
            } catch {}
          }
          logServerCrash(err);
          console.error(`[Photorium] Fatal server listen error on port ${p}:`, err.message);
          reject(err);
        }
      });
    }

    tryBind(port, isPortStrict ? 0 : 10);
  });
  } catch (err) {
    logServerCrash(err);
    throw err;
  }
}

const isDirectEntry =
  process.env.PHOTORIUM_EMBEDDED_SERVER !== '1' &&
  typeof process.argv[1] === 'string' &&
  (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
    process.argv[1].endsWith('server.ts') ||
    process.argv[1].endsWith('server.cjs') ||
    process.argv[1].endsWith('server.js'));

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('[Photorium] Failed to start studio server:', err);
    try {
      fs.writeFileSync(path.join(APP_ROOT, '.server-status'), `FAILED: ${err.message}`, 'utf8');
      fs.writeFileSync(path.join(APP_ROOT, '.server-error'), `${err.stack || err.message}`, 'utf8');
    } catch {}
    process.exit(1);
  });
}
