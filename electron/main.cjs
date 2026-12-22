'use strict';

const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { app, BrowserWindow, Menu, shell, dialog, ipcMain, nativeImage } = require('electron');

let startupLogPath = '';
try {
  startupLogPath = path.join(os.tmpdir(), 'photorium-startup.log');
} catch {}

function resolveCrashLogPath() {
  try {
    const userDataLogDir = path.join(app.getPath('userData'), 'logs');
    if (!fs.existsSync(userDataLogDir)) fs.mkdirSync(userDataLogDir, { recursive: true });
    return path.join(userDataLogDir, 'startup-crash.log');
  } catch {
    return '';
  }
}

function writeDualStartupLog(line) {
  try {
    process.stderr.write(line);
  } catch {}
  try {
    if (startupLogPath) fs.appendFileSync(startupLogPath, line, 'utf8');
  } catch {}
  try {
    const crashLogPath = resolveCrashLogPath();
    if (crashLogPath) fs.appendFileSync(crashLogPath, line, 'utf8');
  } catch {}
}

function logStartupStep(msg) {
  const line = `[${new Date().toISOString()}] STEP: ${msg}\n`;
  writeDualStartupLog(line);
}

function logStartupCrash(err) {
  const stack = err && err.stack ? err.stack : String(err);
  const line = `[${new Date().toISOString()}] CRASH: ${stack}\n`;
  writeDualStartupLog(line);
}

const origProcessExit = process.exit.bind(process);
let processExitLogged = false;
process.exit = function patchedProcessExit(code) {
  if (!processExitLogged) {
    processExitLogged = true;
    const trace = new Error(`process.exit(${code ?? 0}) invoked`).stack;
    writeDualStartupLog(`[${new Date().toISOString()}] CRASH: ${trace}\n`);
  }
  return origProcessExit(code);
};

const origAppExit = typeof app.exit === 'function' ? app.exit.bind(app) : null;
let appExitLogged = false;
if (origAppExit) {
  app.exit = function patchedAppExit(exitCode) {
    if (!appExitLogged) {
      appExitLogged = true;
      const trace = new Error(`app.exit(${exitCode ?? 0}) invoked`).stack;
      writeDualStartupLog(`[${new Date().toISOString()}] CRASH: ${trace}\n`);
    }
    return origAppExit(exitCode);
  };
}

process.on('uncaughtException', (err) => {
  logStartupCrash(err);
  try {
    dialog.showErrorBox('Photorium Studio Uncaught Exception', err && err.message ? err.message : String(err));
  } catch {}
});

process.on('unhandledRejection', (reason) => {
  logStartupCrash(reason);
});

process.on('exit', (code) => {
  logStartupStep(`Main Node/Electron process exiting with code ${code}.`);
});

process.on('SIGINT', () => {
  logStartupStep('Main process received SIGINT.');
});

process.on('SIGTERM', () => {
  logStartupStep('Main process received SIGTERM.');
});

app.on('render-process-gone', (_event, _webContents, details) => {
  logStartupCrash(new Error(`Electron render-process-gone: ${JSON.stringify(details || {})}`));
});

app.on('child-process-gone', (_event, details) => {
  logStartupCrash(new Error(`Electron child-process-gone: ${JSON.stringify(details || {})}`));
});

app.on('will-quit', () => {
  logStartupStep('Electron app will-quit.');
});

app.on('quit', (_event, exitCode) => {
  logStartupStep(`Electron app quit (exitCode=${exitCode}).`);
});

logStartupStep(
  `Electron main entry point loaded (pid=${process.pid}, platform=${process.platform}, arch=${process.arch}, node=${process.versions.node}, electron=${process.versions.electron}, isPackaged=${app.isPackaged}).`
);

let mainWindow = null;
let embeddedServerHandle = null;
let currentAppRoot = '';

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split(/[-+]/)[0].split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const av = pa[i] || 0;
    const bv = pb[i] || 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

function isSafeDeltaRelPath(rawRel) {
  const norm = String(rawRel || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!norm || norm.includes('..') || norm.includes('\0') || path.isAbsolute(norm)) return false;
  const lower = norm.toLowerCase();
  if (
    lower.startsWith('library/') ||
    lower === 'library' ||
    lower.includes('.photorium-trial-ledger') ||
    lower.startsWith('.env') ||
    lower.endsWith('.db') ||
    lower.endsWith('.db-wal') ||
    lower.endsWith('.db-shm') ||
    lower.endsWith('.sqlite') ||
    lower.includes('/node_modules/')
  ) {
    return false;
  }
  return (
    norm.startsWith('dist/') ||
    norm === 'dist-server/server.cjs' ||
    norm.startsWith('public/static/') ||
    norm.startsWith('public/assets/') ||
    norm.startsWith('public/legal/') ||
    norm.startsWith('public/store/') ||
    norm.startsWith('electron/') ||
    norm === 'VERSION' ||
    norm === 'package.json' ||
    norm === 'releases.json' ||
    norm === 'firebase-applet-config.json' ||
    norm === 'firestore.rules' ||
    norm === 'public/index.html' ||
    norm === 'public/landing.html' ||
    norm === 'public/client-share.html' ||
    norm === 'public/pricing.html' ||
    norm === 'public/manifest.webmanifest' ||
    norm === 'public/sw.js' ||
    norm === 'public/logo.svg' ||
    norm === 'public/icon-192.png' ||
    norm === 'public/icon-512.png' ||
    norm === 'public/icon-maskable-512.png' ||
    norm === 'public/apple-touch-icon.png'
  );
}

function isDirectoryWritable(dirPath) {
  try {
    const probe = path.join(dirPath, `.photorium-write-probe-${process.pid}-${Date.now()}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function detectDistributionType(appRoot) {
  if (!app.isPackaged) return 'dev-workspace';
  const exeDir = path.dirname(process.execPath || appRoot);
  const lowerRoot = String(appRoot || '').toLowerCase();
  const hasUninstaller = fs.existsSync(path.join(exeDir, 'Uninstall Photorium.exe')) ||
    fs.existsSync(path.join(exeDir, 'Uninstall Photorium Studio.exe'));
  const isAsarReadonly = lowerRoot.endsWith('.asar') || !isDirectoryWritable(appRoot);
  if (process.platform === 'darwin' && lowerRoot.includes('.app/contents/')) {
    return 'nsis-installed';
  }
  if (hasUninstaller || isAsarReadonly || /program files|\/usr\/|\/opt\//i.test(exeDir)) {
    return 'nsis-installed';
  }
  if (fs.existsSync(path.join(exeDir, 'resources', 'app.asar.unpacked'))) {
    return 'portable-zip';
  }
  return 'unpacked-app';
}

function getUpdatesRootDir() {
  const dir = path.join(app.getPath('userData'), 'updates');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function applyPendingSwapIfAny(appRoot) {
  try {
    const swapPath = path.join(getUpdatesRootDir(), 'pending-swap.json');
    if (!fs.existsSync(swapPath)) return;
    const swap = JSON.parse(fs.readFileSync(swapPath, 'utf8'));
    if (swap && Array.isArray(swap.files) && isDirectoryWritable(appRoot)) {
      const remaining = [];
      for (const item of swap.files) {
        if (!item || !isSafeDeltaRelPath(item.rel) || !item.src || !fs.existsSync(item.src)) continue;
        const dest = path.join(appRoot, ...item.rel.split('/'));
        try {
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(item.src, dest);
        } catch {
          remaining.push(item);
        }
      }
      if (remaining.length) {
        fs.writeFileSync(swapPath, JSON.stringify({ ...swap, files: remaining }, null, 2));
      } else {
        fs.unlinkSync(swapPath);
      }
    }
  } catch (err) {
    logStartupStep(`Pending swap notice: ${err && err.message ? err.message : String(err)}`);
  }
}

function resolveActiveOverlayDir() {
  try {
    const activePath = path.join(getUpdatesRootDir(), 'active-overlay.json');
    if (!fs.existsSync(activePath)) return '';
    const data = JSON.parse(fs.readFileSync(activePath, 'utf8'));
    if (!data || !data.overlayDir || !data.version) return '';
    const baseVer = app.getVersion();
    if (compareSemver(baseVer, data.version) > 0) {
      // Base installer was upgraded past the overlay version; retire stale overlay cleanly
      try { fs.unlinkSync(activePath); } catch {}
      return '';
    }
    if (fs.existsSync(data.overlayDir)) {
      return String(data.overlayDir);
    }
  } catch {}
  return '';
}

function getEffectiveAppVersion(overlayDir) {
  let ver = app.getVersion();
  const candidates = [
    overlayDir ? path.join(overlayDir, 'VERSION') : '',
    currentAppRoot ? path.join(currentAppRoot, 'VERSION') : '',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        const v = fs.readFileSync(c, 'utf8').trim().replace(/^v/i, '');
        if (v && compareSemver(v, ver) >= 0) ver = v;
      }
    } catch {}
  }
  return ver;
}

function readLocalDeltaManifestElectron(appRoot, overlayDir) {
  const curVer = getEffectiveAppVersion(overlayDir);
  const candidates = [
    overlayDir ? path.join(overlayDir, 'public', 'static', 'data', 'delta-manifest.json') : '',
    path.join(appRoot, 'public', 'static', 'data', 'delta-manifest.json'),
    path.join(appRoot, 'dist', 'static', 'data', 'delta-manifest.json'),
    path.join(appRoot, 'dist-native', 'delta-manifest.json'),
  ].filter(Boolean);
  let manifest = { version: curVer, fileCount: 0, totalBytes: 0, files: {} };
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(c, 'utf8'));
        if (parsed && parsed.files && typeof parsed.files === 'object') {
          manifest = { ...parsed, version: String(parsed.version || curVer), files: { ...parsed.files } };
          break;
        }
      } catch {}
    }
  }
  if (overlayDir && fs.existsSync(overlayDir)) {
    for (const rel of Object.keys(manifest.files)) {
      if (!isSafeDeltaRelPath(rel)) continue;
      const ovFile = path.join(overlayDir, ...rel.split('/'));
      if (fs.existsSync(ovFile) && fs.statSync(ovFile).isFile()) {
        try {
          const buf = fs.readFileSync(ovFile);
          manifest.files[rel] = {
            ...manifest.files[rel],
            sha256: crypto.createHash('sha256').update(buf).digest('hex'),
            size: buf.length,
          };
        } catch {}
      }
    }
    manifest.version = curVer;
  }
  return manifest;
}

function resolveAppRoot() {
  if (app.isPackaged) {
    const unpacked = path.join(process.resourcesPath, 'app.asar.unpacked');
    if (fs.existsSync(path.join(unpacked, 'dist', 'index.html'))) {
      return unpacked;
    }
    const unpackedServer = path.join(process.resourcesPath, 'app.asar.unpacked', 'dist-server', 'server.cjs');
    if (fs.existsSync(unpackedServer)) {
      return unpacked;
    }
    return app.getAppPath();
  }
  return path.resolve(__dirname, '..');
}

function resolveWindowIcon(appRoot) {
  const candidates = [
    path.join(appRoot, 'public', 'icon-512.png'),
    path.join(appRoot, 'public', 'store', 'icons', 'icon-512.png'),
    path.join(appRoot, 'src-tauri', 'icons', 'icon.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const img = nativeImage.createFromPath(p);
        if (img && !img.isEmpty()) return img;
      } catch {}
      return p;
    }
  }
  return undefined;
}

function isTrustedAuthPopup(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    return (
      h === '127.0.0.1' ||
      h === 'localhost' ||
      h.endsWith('.firebaseapp.com') ||
      h === 'accounts.google.com' ||
      h.endsWith('.google.com') ||
      h === 'appleid.apple.com' ||
      h === 'www.facebook.com'
    );
  } catch {
    return false;
  }
}

function setupAppMenu() {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  const template = [
    {
      label: app.name || 'Photorium',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'close' }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function startEmbeddedBackend(appRoot) {
  currentAppRoot = appRoot;
  applyPendingSwapIfAny(appRoot);
  const overlayDir = resolveActiveOverlayDir();

  logStartupStep(`startEmbeddedBackend() entered (appRoot=${appRoot}, overlayDir=${overlayDir || 'none'}, appPath=${app.isPackaged ? app.getAppPath() : appRoot}, resourcesPath=${process.resourcesPath || 'n/a'}).`);
  const userDataDir = app.getPath('userData');
  const appDataDir = app.getPath('appData');
  const crashLogPath = resolveCrashLogPath();
  process.env.PHOTORIUM_APP_ROOT = appRoot;
  process.env.PHOTORIUM_USER_DATA = userDataDir;
  if (overlayDir) {
    process.env.PHOTORIUM_DELTA_DIR = overlayDir;
  } else {
    delete process.env.PHOTORIUM_DELTA_DIR;
  }
  process.env.STUDIO_LIBRARY = path.join(userDataDir, 'library');
  process.env.PHOTORIUM_TRIAL_LEDGER_PATH = path.join(appDataDir, '.photorium-trial-ledger.json');
  process.env.PHOTORIUM_EMBEDDED_SERVER = '1';
  process.env.PHOTORIUM_STARTUP_LOG_PATH = startupLogPath || '';
  process.env.PHOTORIUM_CRASH_LOG_PATH = crashLogPath || '';
  process.env.NODE_ENV = 'production';
  process.env.PORT = '0';
  process.env.HOST = '127.0.0.1';

  logStartupStep(
    `Configured backend env (STUDIO_LIBRARY=${process.env.STUDIO_LIBRARY}, DELTA_DIR=${process.env.PHOTORIUM_DELTA_DIR || 'none'}, HOST=${process.env.HOST}, PORT=${process.env.PORT}).`
  );

  const overlayBundle = overlayDir ? path.join(overlayDir, 'dist-server', 'server.cjs') : '';
  const baseBundle = path.join(appRoot, 'dist-server', 'server.cjs');
  const bundlePath = overlayBundle && fs.existsSync(overlayBundle) ? overlayBundle : baseBundle;
  const distIndexPath = (overlayDir && fs.existsSync(path.join(overlayDir, 'dist', 'index.html')))
    ? path.join(overlayDir, 'dist', 'index.html')
    : path.join(appRoot, 'dist', 'index.html');
  logStartupStep(
    `Checking embedded bundle paths (bundleExists=${fs.existsSync(bundlePath)}, distIndexExists=${fs.existsSync(distIndexPath)}): ${bundlePath}`
  );
  if (!fs.existsSync(bundlePath)) {
    throw new Error(`Embedded server bundle missing at ${bundlePath}. Run "npm run build:desktop" first.`);
  }

  // Ensure native modules (better-sqlite3, sharp) in appRoot/resources resolve even when loading an overlay bundle from userData
  const extraNodePaths = [
    path.join(appRoot, 'node_modules'),
    process.resourcesPath ? path.join(process.resourcesPath, 'app.asar', 'node_modules') : '',
    process.resourcesPath ? path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules') : '',
  ].filter((p) => p && fs.existsSync(p));
  if (extraNodePaths.length) {
    process.env.NODE_PATH = [process.env.NODE_PATH || '', ...extraNodePaths].filter(Boolean).join(path.delimiter);
    if (typeof Module._initPaths === 'function') Module._initPaths();
  }

  logStartupStep(`Requiring embedded server bundle: ${bundlePath}...`);
  let serverMod;
  try {
    serverMod = require(bundlePath);
  } catch (reqErr) {
    logStartupCrash(reqErr);
    throw reqErr;
  }
  logStartupStep(
    `Embedded server bundle required cleanly (exports: ${serverMod ? Object.keys(serverMod).join(',') : 'none'}).`
  );
  if (!serverMod || typeof serverMod.startServer !== 'function') {
    throw new Error('Embedded server bundle does not export startServer().');
  }

  logStartupStep('Invoking serverMod.startServer({ host: "127.0.0.1", port: 0 })...');
  const stallWatchdog = setInterval(() => {
    logStartupStep('Still waiting for serverMod.startServer() to bind listening port...');
  }, 5000);
  if (typeof stallWatchdog.unref === 'function') stallWatchdog.unref();

  try {
    embeddedServerHandle = await serverMod.startServer({
      host: '127.0.0.1',
      port: 0,
      writeMarkers: false,
    });
  } catch (startErr) {
    logStartupCrash(startErr);
    throw startErr;
  } finally {
    clearInterval(stallWatchdog);
  }

  if (!embeddedServerHandle || !embeddedServerHandle.port) {
    throw new Error('serverMod.startServer() resolved without a valid listening port.');
  }

  logStartupStep(
    `serverMod.startServer() resolved on ${embeddedServerHandle.host || '127.0.0.1'}:${embeddedServerHandle.port}.`
  );

  if (embeddedServerHandle.server && typeof embeddedServerHandle.server.on === 'function') {
    embeddedServerHandle.server.on('error', (srvErr) => {
      logStartupCrash(srvErr);
    });
    embeddedServerHandle.server.on('close', () => {
      logStartupStep('Embedded backend HTTP server emitted "close".');
    });
  }

  return embeddedServerHandle;
}

function createMainWindow(initialUrl, appRoot) {
  const icon = resolveWindowIcon(appRoot);
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'Photorium Studio',
    backgroundColor: '#060b18',
    autoHideMenuBar: true,
    show: false,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.setMenuBarVisibility(false);

  const revealWindow = () => {
    try {
      if (!win.isDestroyed() && !win.isVisible()) {
        win.show();
        win.focus();
      }
    } catch (err) {
      logStartupCrash(err);
    }
  };

  win.once('ready-to-show', () => {
    logStartupStep('Main window ready-to-show fired.');
    revealWindow();
  });

  // Safety fallback in case ready-to-show is delayed by GPU initialization
  setTimeout(revealWindow, 2500);

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (isMainFrame) {
      logStartupCrash(
        new Error(`webContents did-fail-load (${errorCode}): ${errorDescription} url=${validatedURL}`)
      );
    }
  });

  const ensureCssGlobalScript = `(() => {
    try {
      var g = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : self);
      var esc = function(v) {
        if (arguments.length === 0) throw new TypeError('1 argument required');
        return String(v).replace(/[^a-zA-Z0-9_-]/g, function(ch) { return '\\\\' + ch; });
      };
      var base = (g && typeof g.CSS === 'object' && g.CSS) ? g.CSS : {};
      if (typeof base.escape !== 'function') base.escape = esc;
      if (typeof base.supports !== 'function') base.supports = function() { return true; };
      if (g) g.CSS = base;
      if (typeof window !== 'undefined' && !window.CSS) window.CSS = base;
      if (g && typeof g.sgCssEscape !== 'function') g.sgCssEscape = base.escape;
    } catch (e) {}
  })();`;

  win.webContents.on('dom-ready', () => {
    try {
      win.webContents.executeJavaScript(ensureCssGlobalScript).catch(() => {});
    } catch {}
  });

  win.webContents.on('did-finish-load', () => {
    try {
      logStartupStep(`webContents did-finish-load: ${win.webContents.getURL().slice(0, 120)}`);
      win.webContents.executeJavaScript(ensureCssGlobalScript).catch(() => {});
    } catch {}
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    logStartupCrash(new Error(`Main window render-process-gone: ${JSON.stringify(details || {})}`));
  });

  win.on('unresponsive', () => {
    logStartupStep('Warning: Main window became unresponsive.');
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedAuthPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          backgroundColor: '#060b18',
        },
      };
    }
    if (/^https?:|^mailto:/i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:') || isTrustedAuthPopup(url) || url.startsWith('data:')) {
      return;
    }
    event.preventDefault();
    if (/^https?:|^mailto:/i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
  });

  win.loadURL(initialUrl).catch((err) => {
    logStartupCrash(err);
  });
  win.on('closed', () => {
    logStartupStep('Main window closed.');
    mainWindow = null;
  });

  mainWindow = win;
  return win;
}

try {
  logStartupStep('Requesting single instance lock...');
  const gotSingleInstanceLock = app.requestSingleInstanceLock();
  if (!gotSingleInstanceLock) {
    logStartupStep('Another instance is already running. Quitting.');
    app.quit();
  } else {
    app.on('second-instance', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
    });

    try {
      logStartupStep('Registering IPC handlers...');
      ipcMain.handle('photorium:open-external', async (_event, url) => {
        if (/^https?:|^mailto:/i.test(url)) {
          await shell.openExternal(url);
          return true;
        }
        return false;
      });

      ipcMain.handle('photorium:get-app-info', () => {
        const appRoot = currentAppRoot || resolveAppRoot();
        const overlayDir = resolveActiveOverlayDir();
        return {
          name: 'Photorium Studio',
          version: getEffectiveAppVersion(overlayDir),
          baseVersion: app.getVersion(),
          platform: process.platform,
          arch: process.arch,
          isPackaged: app.isPackaged,
          distributionType: detectDistributionType(appRoot),
          overlayActive: Boolean(overlayDir),
          overlayDir: overlayDir || null,
        };
      });

      ipcMain.handle('photorium:select-import-folder', async () => {
        const res = await dialog.showOpenDialog(mainWindow || undefined, {
          title: 'Import Folder into Photorium',
          properties: ['openDirectory', 'multiSelections'],
        });
        if (res.canceled || !res.filePaths.length) return { canceled: true, paths: [] };
        return { canceled: false, paths: res.filePaths };
      });

      ipcMain.handle('photorium:select-import-files', async () => {
        const res = await dialog.showOpenDialog(mainWindow || undefined, {
          title: 'Import Photos & RAW Files',
          properties: ['openFile', 'multiSelections'],
          filters: [
            { name: 'Images & RAW', extensions: ['jpg', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'heic', 'heif', 'avif', 'cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw'] },
          ],
        });
        if (res.canceled || !res.filePaths.length) return { canceled: true, paths: [] };
        return { canceled: false, paths: res.filePaths };
      });

      ipcMain.handle('photorium:get-models-dir', () => {
        const modelsDir = path.join(app.getPath('userData'), 'library', 'models');
        try { fs.mkdirSync(modelsDir, { recursive: true }); } catch {}
        return { modelsDir, arch: process.arch, platform: process.platform };
      });

      ipcMain.handle('photorium:get-disk-space', (_event, targetDir) => {
        try {
          const dir = targetDir && typeof targetDir === 'string' && fs.existsSync(targetDir) ? targetDir : app.getPath('userData');
          if (typeof fs.statfsSync === 'function') {
            const st = fs.statfsSync(dir);
            return {
              freeBytes: Number(st.bavail) * Number(st.bsize),
              freeGb: Math.round(((Number(st.bavail) * Number(st.bsize)) / 1024 ** 3) * 10) / 10,
            };
          }
        } catch {}
        return { freeBytes: null, freeGb: null };
      });

      ipcMain.handle('photorium:reveal-in-folder', (_event, absPath) => {
        try {
          const target = typeof absPath === 'string' ? path.resolve(absPath) : '';
          if (!target || !fs.existsSync(target)) {
            return { ok: false, error: 'File not found on disk.' };
          }
          shell.showItemInFolder(target);
          return { ok: true, path: target };
        } catch (err) {
          return { ok: false, error: err && err.message ? err.message : String(err) };
        }
      });

      ipcMain.handle('photorium:trash-files', async (_event, absPaths) => {
        const list = Array.isArray(absPaths) ? absPaths : [];
        const trashed = [];
        const failed = [];
        for (const raw of list) {
          try {
            const target = typeof raw === 'string' ? path.resolve(raw) : '';
            if (!target || !fs.existsSync(target)) continue;
            await shell.trashItem(target);
            trashed.push(target);
          } catch (err) {
            failed.push({ path: String(raw || ''), error: err && err.message ? err.message : String(err) });
          }
        }
        return { ok: failed.length === 0, trashed, failed };
      });

      ipcMain.handle('photorium:get-update-state', () => {
        const appRoot = currentAppRoot || resolveAppRoot();
        const overlayDir = resolveActiveOverlayDir();
        const localManifest = readLocalDeltaManifestElectron(appRoot, overlayDir);
        return {
          currentVersion: getEffectiveAppVersion(overlayDir),
          baseVersion: app.getVersion(),
          distributionType: detectDistributionType(appRoot),
          overlayActive: Boolean(overlayDir),
          overlayDir: overlayDir || null,
          deltaSupported: Object.keys(localManifest.files || {}).length > 0,
          trackedFiles: Object.keys(localManifest.files || {}).length,
        };
      });

      ipcMain.handle('photorium:check-updates', async (_event, opts = {}) => {
        const appRoot = currentAppRoot || resolveAppRoot();
        const overlayDir = resolveActiveOverlayDir();
        const distributionType = detectDistributionType(appRoot);
        const curVer = getEffectiveAppVersion(overlayDir);
        const explicitFeed = typeof (opts && opts.feedUrl) === 'string' ? opts.feedUrl : '';
        const forceFresh = Boolean(opts && opts.force);
        try {
          // Prefer local embedded backend /api/updates/check if running
          if (embeddedServerHandle && embeddedServerHandle.port) {
            const params = new URLSearchParams();
            if (explicitFeed) params.set('feed', explicitFeed);
            if (forceFresh) params.set('force', '1');
            params.set('_t', String(Date.now()));
            const localRes = await fetch(`http://127.0.0.1:${embeddedServerHandle.port}/api/updates/check?${params.toString()}`, {
              cache: 'no-store',
              headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' },
            });
            if (localRes.ok) {
              const data = await localRes.json();
              return {
                success: true,
                distributionType,
                overlayActive: Boolean(overlayDir),
                ...data,
              };
            }
          }

          // Fallback direct GitHub check if embedded server is not yet bound (cache-busted + mirrors + classified errors)
          const classifyErr = (err, status) => {
            if (status === 403 || status === 429) return { errorCode: 'rate_limited', errorDetail: `GitHub API rate limit reached (HTTP ${status}).` };
            if (status === 404) return { errorCode: 'not_found', errorDetail: 'No published release found yet (HTTP 404).' };
            if (status && status >= 400) return { errorCode: 'http_error', errorDetail: `Release endpoint returned HTTP ${status}.` };
            const msg = String((err && (err.cause && err.cause.message || err.message)) || err || '');
            const code = String((err && (err.cause && err.cause.code || err.code)) || '').toUpperCase();
            if ((err && err.name === 'AbortError') || /timeout|ETIMEDOUT/i.test(msg + ' ' + code)) return { errorCode: 'timeout', errorDetail: 'Connection timed out while checking for updates.' };
            if (/CERT|TLS|SSL|PROXY|ECONNRESET|EPROTO/i.test(msg + ' ' + code)) return { errorCode: 'tls_proxy', errorDetail: `TLS / proxy error (${code || 'network policy'}).` };
            if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|fetch failed/i.test(msg + ' ' + code)) return { errorCode: 'offline', errorDetail: `Cannot reach release host (${code || 'network offline'}).` };
            return { errorCode: 'unknown', errorDetail: msg ? msg.slice(0, 140) : 'Unable to reach GitHub Releases.' };
          };
          const fetchTimed = async (url, init = {}, ms = 8000) => {
            const ac = new AbortController();
            const t = setTimeout(() => ac.abort(), ms);
            try { return await fetch(url, { ...init, signal: ac.signal }); } finally { clearTimeout(t); }
          };
          const ghHeaders = {
            'User-Agent': 'Photorium-Studio-Desktop/1.86.9',
            Accept: 'application/vnd.github+json',
            'Cache-Control': 'no-cache, no-store',
            Pragma: 'no-cache',
          };
          const envGhToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
          if (envGhToken) ghHeaders.Authorization = `Bearer ${envGhToken}`;
          const REPO_SLUG = 'photorium-app/Photorium-Studio';
          let data = null;
          let source = 'github-releases';
          let targetLabel = REPO_SLUG;
          let customFeedWarning = '';
          let customFeedCls = null;
          let customFeedStatus = null;
          let customFeedBaseUrl = '';
          let rateLimited = false;
          let lastCls = { errorCode: 'unknown', errorDetail: '' };
          let lastStatus = null;

          if (explicitFeed) {
            const cleanFeed = explicitFeed.replace(/\/+$/, '');
            const isJson = cleanFeed.endsWith('.json') || cleanFeed.includes('/api/updates/delta-manifest');
            const mfUrl = isJson ? cleanFeed : `${cleanFeed}/api/updates/delta-manifest`;
            try {
              const cfRes = await fetchTimed(mfUrl + (mfUrl.includes('?') ? '' : `?_t=${Date.now()}`), {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' },
              }, 7000);
              if (cfRes.ok) {
                const parsed = await cfRes.json();
                if (parsed && parsed.files && typeof parsed.files === 'object') {
                  customFeedBaseUrl = isJson
                    ? cleanFeed.replace(/\/(?:api\/updates\/delta-manifest|delta-manifest\.json)$/i, '')
                    : cleanFeed;
                  data = { tag_name: `v${parsed.version || curVer}`, html_url: customFeedBaseUrl, body: `Photorium v${parsed.version || curVer}`, assets: [], _customManifest: parsed };
                  source = 'custom-feed';
                  targetLabel = cleanFeed;
                } else {
                  customFeedCls = { errorCode: 'invalid_response', errorDetail: `Custom feed (${cleanFeed}) returned invalid JSON.` };
                  customFeedWarning = customFeedCls.errorDetail;
                }
              } else {
                customFeedStatus = cfRes.status;
                const c = classifyErr(null, cfRes.status);
                customFeedCls = { errorCode: c.errorCode, errorDetail: `Custom feed (${cleanFeed}) returned HTTP ${cfRes.status}.` };
                customFeedWarning = customFeedCls.errorDetail;
              }
            } catch (e) {
              const c = classifyErr(e);
              customFeedCls = { errorCode: c.errorCode, errorDetail: `Custom feed (${cleanFeed}) failed: ${c.errorDetail}` };
              customFeedWarning = customFeedCls.errorDetail;
            }
          }

          if (!globalThis.__sgGhRateLimitUntilMs) globalThis.__sgGhRateLimitUntilMs = 0;
          const noteGhRateLimit = (headers, fallbackMs = 15 * 60 * 1000) => {
            let waitMs = fallbackMs;
            try {
              const resetSec = Number(headers && headers.get && headers.get('x-ratelimit-reset') || 0);
              if (Number.isFinite(resetSec) && resetSec > 0) {
                const diff = resetSec * 1000 - Date.now() + 5000;
                if (diff > 0) waitMs = Math.max(60000, Math.min(diff, 60 * 60 * 1000));
              }
            } catch {}
            globalThis.__sgGhRateLimitUntilMs = Math.max(globalThis.__sgGhRateLimitUntilMs, Date.now() + waitMs);
          };

          // 1. ZERO-QUOTA: GitHub Release asset delta-manifest.json direct download
          if (!data) {
            try {
              const dmRes = await fetchTimed(`https://github.com/${REPO_SLUG}/releases/latest/download/delta-manifest.json?_t=${Date.now()}`, {
                cache: 'no-store',
                headers: { 'User-Agent': `Photorium-Studio-Desktop/${curVer}`, 'Cache-Control': 'no-cache, no-store' },
              }, 6500);
              if (dmRes.ok) {
                const parsed = await dmRes.json();
                const mv = String(parsed && parsed.version || '').replace(/^v/i, '');
                if (mv && /^\d+\.\d+\.\d+/.test(mv)) {
                  data = { tag_name: `v${mv}`, html_url: `https://github.com/${REPO_SLUG}/releases/tag/v${mv}`, body: `Photorium v${mv}`, assets: [], _customManifest: (parsed.files && typeof parsed.files === 'object') ? parsed : undefined };
                  if (data._customManifest) customFeedBaseUrl = `https://raw.githubusercontent.com/${REPO_SLUG}/v${mv}`;
                  source = 'github-release-manifest';
                }
              }
            } catch (e) {
              if (!lastCls.errorDetail) lastCls = classifyErr(e);
            }
          }

          // 2. ZERO-QUOTA: GitHub HTML redirect probe (302 Location: .../releases/tag/vX.Y.Z)
          if (!data) {
            try {
              const redir = await fetchTimed(`https://github.com/${REPO_SLUG}/releases/latest?_t=${Date.now()}`, {
                redirect: 'manual',
                cache: 'no-store',
                headers: { 'User-Agent': `Photorium-Studio-Desktop/${curVer}`, 'Cache-Control': 'no-cache, no-store' },
              }, 6000);
              const loc = redir.headers.get('location') || '';
              const m = loc.match(/\/releases\/tag\/v?(\d+\.\d+\.\d+[0-9A-Za-z._-]*)/i);
              if (m && m[1]) {
                data = { tag_name: `v${m[1]}`, html_url: `https://github.com/${REPO_SLUG}/releases/tag/v${m[1]}`, body: '', assets: [] };
                source = 'github-redirect-probe';
              }
            } catch (e) {
              if (!lastCls.errorDetail) lastCls = classifyErr(e);
            }
          }

          // 3. ZERO-QUOTA: Raw GitHub & jsDelivr mirror fallbacks across main/master
          if (!data) {
            for (const [mSrc, verUrl] of [
              ['github-raw-main', `https://raw.githubusercontent.com/${REPO_SLUG}/main/VERSION?_t=${Date.now()}`],
              ['jsdelivr-mirror', `https://cdn.jsdelivr.net/gh/${REPO_SLUG}@main/VERSION?_t=${Date.now()}`],
              ['github-raw-master', `https://raw.githubusercontent.com/${REPO_SLUG}/master/VERSION?_t=${Date.now()}`],
              ['jsdelivr-master', `https://cdn.jsdelivr.net/gh/${REPO_SLUG}@master/VERSION?_t=${Date.now()}`],
            ]) {
              try {
                const vr = await fetchTimed(verUrl, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache, no-store' } }, 6000);
                if (vr.ok) {
                  const v = (await vr.text()).trim().replace(/^v/i, '');
                  if (/^\d+\.\d+\.\d+/.test(v)) {
                    data = { tag_name: `v${v}`, html_url: `https://github.com/${REPO_SLUG}/releases/latest`, body: `Photorium v${v}`, assets: [] };
                    source = mSrc;
                    break;
                  }
                }
              } catch (e) {
                if (!lastCls.errorDetail) lastCls = classifyErr(e);
              }
            }
          }

          // 4. ZERO-QUOTA: GitHub Release latest.yml metadata probe
          if (!data) {
            try {
              const ymlRes = await fetchTimed(`https://github.com/${REPO_SLUG}/releases/latest/download/latest.yml?_t=${Date.now()}`, {
                cache: 'no-store',
                headers: { 'User-Agent': `Photorium-Studio-Desktop/${curVer}`, 'Cache-Control': 'no-cache, no-store' },
              }, 6000);
              if (ymlRes.ok) {
                const yml = await ymlRes.text();
                const ym = yml.match(/^version:\s*['"]?v?(\d+\.\d+\.\d+[0-9A-Za-z._-]*)/m);
                if (ym && ym[1]) {
                  data = { tag_name: `v${ym[1]}`, html_url: `https://github.com/${REPO_SLUG}/releases/tag/v${ym[1]}`, body: '', assets: [] };
                  source = 'github-latest-yml';
                }
              }
            } catch (e) {
              if (!lastCls.errorDetail) lastCls = classifyErr(e);
            }
          }

          // 5. LAST RESORT: GitHub REST API (guarded by 403/429 cooldown)
          if (!data) {
            if (Date.now() < globalThis.__sgGhRateLimitUntilMs) {
              rateLimited = true;
              lastStatus = 403;
              const waitMin = Math.max(1, Math.ceil((globalThis.__sgGhRateLimitUntilMs - Date.now()) / 60000));
              lastCls = { errorCode: 'rate_limited', errorDetail: `GitHub API cooldown active (~${waitMin}m remaining) and fallback mirrors were unreachable.` };
            } else {
              try {
                const res = await fetchTimed(`https://api.github.com/repos/${REPO_SLUG}/releases/latest?_t=${Date.now()}`, {
                  cache: 'no-store',
                  headers: ghHeaders,
                });
                if (res.ok) {
                  data = await res.json();
                } else {
                  lastStatus = res.status;
                  lastCls = res.status === 404
                    ? { errorCode: 'not_found', errorDetail: `Release endpoint for ${REPO_SLUG} returned HTTP 404 (no published release found, or repo is private).` }
                    : classifyErr(null, res.status);
                  if (lastCls.errorCode === 'rate_limited') {
                    rateLimited = true;
                    noteGhRateLimit(res.headers);
                  }
                }
              } catch (e) {
                lastCls = classifyErr(e);
              }
              if (!data && !rateLimited) {
                try {
                  const listRes = await fetchTimed(`https://api.github.com/repos/${REPO_SLUG}/releases?per_page=10&_t=${Date.now()}`, {
                    cache: 'no-store',
                    headers: ghHeaders,
                  });
                  if (listRes.ok) {
                    const list = await listRes.json();
                    const pub = (Array.isArray(list) ? list : [])
                      .filter((r) => r && !r.draft && r.tag_name)
                      .sort((a, b) => compareSemver(String(b.tag_name).replace(/^v/i, ''), String(a.tag_name).replace(/^v/i, '')));
                    if (pub[0]) { data = pub[0]; source = 'github-releases-list'; }
                  } else {
                    lastStatus = listRes.status;
                    lastCls = classifyErr(null, listRes.status);
                    if (lastCls.errorCode === 'rate_limited') {
                      rateLimited = true;
                      noteGhRateLimit(listRes.headers);
                    }
                  }
                } catch (e) {
                  lastCls = classifyErr(e);
                }
              }
              if (!data && !rateLimited) {
                try {
                  const tagsRes = await fetchTimed(`https://api.github.com/repos/${REPO_SLUG}/tags?per_page=20&_t=${Date.now()}`, {
                    cache: 'no-store',
                    headers: ghHeaders,
                  });
                  if (tagsRes.ok) {
                    const tags = await tagsRes.json();
                    const validTags = (Array.isArray(tags) ? tags : [])
                      .map((t) => ({ name: String(t?.name || ''), ver: String(t?.name || '').replace(/^v/i, '') }))
                      .filter((t) => /^\d+\.\d+\.\d+/.test(t.ver))
                      .sort((a, b) => compareSemver(b.ver, a.ver));
                    if (validTags[0]) {
                      data = { tag_name: validTags[0].name, html_url: `https://github.com/${REPO_SLUG}/releases/tag/${validTags[0].name}`, body: '', assets: [] };
                      source = 'github-tags';
                    }
                  } else if (tagsRes.status === 403 || tagsRes.status === 429) {
                    rateLimited = true;
                    noteGhRateLimit(tagsRes.headers);
                  }
                } catch {}
              }
              if (!data && lastStatus === 404 && !rateLimited) {
                try {
                  const repoRes = await fetchTimed(`https://api.github.com/repos/${REPO_SLUG}?_t=${Date.now()}`, {
                    cache: 'no-store',
                    headers: ghHeaders,
                  }, 5000);
                  if (repoRes.ok) {
                    lastCls = {
                      errorCode: 'no_releases',
                      errorDetail: `Repository ${REPO_SLUG} is online, but no GitHub Release or tag has been published yet. Publish a release or configure Custom Feed.`,
                    };
                  } else if (repoRes.status === 403 || repoRes.status === 429) {
                    noteGhRateLimit(repoRes.headers);
                  }
                } catch {}
              }
            }
          }
          if (data) {
            const latestVer = String(data.tag_name || '').replace(/^v/i, '');
            const hasUpdate = Boolean(latestVer && compareSemver(latestVer, curVer) > 0);
            const deltaAsset = Array.isArray(data.assets)
              ? data.assets.find((a) => String(a.name || '').toLowerCase() === 'delta-manifest.json')
              : null;
            const rawBaseUrl = latestVer
              ? `https://raw.githubusercontent.com/${REPO_SLUG}/v${latestVer}`
              : `https://raw.githubusercontent.com/${REPO_SLUG}/main`;
            const mfCandidates = [
              deltaAsset && deltaAsset.browser_download_url,
              latestVer ? `https://github.com/${REPO_SLUG}/releases/download/v${latestVer}/delta-manifest.json` : '',
              `${rawBaseUrl}/public/static/data/delta-manifest.json?_t=${Date.now()}`,
              `https://cdn.jsdelivr.net/gh/${REPO_SLUG}@main/public/static/data/delta-manifest.json?_t=${Date.now()}`,
            ].filter(Boolean);
            let diffInfo = { deltaSupported: false, changedFiles: [], unchangedCount: 0, removedFiles: [], deltaBytes: 0, fullBytes: 0, savingsPct: 0, feedBaseUrl: customFeedBaseUrl || '' };
            const computeDiffFromRemote = (remoteMf, feedBase) => {
              const localMf = readLocalDeltaManifestElectron(appRoot, overlayDir);
              const changedFiles = [];
              let unchangedCount = 0;
              let deltaBytes = 0;
              let fullBytes = 0;
              for (const [rel, meta] of Object.entries(remoteMf.files || {})) {
                if (!isSafeDeltaRelPath(rel) || !meta || !meta.sha256) continue;
                const sz = Number(meta.size || 0);
                fullBytes += sz;
                const lm = localMf.files[rel];
                if (lm && String(lm.sha256 || '').toLowerCase() === String(meta.sha256).toLowerCase()) {
                  unchangedCount++;
                } else {
                  deltaBytes += sz;
                  changedFiles.push({ path: rel, sha256: String(meta.sha256).toLowerCase(), size: sz, nativeCritical: Boolean(meta.nativeCritical) });
                }
              }
              const savingsPct = fullBytes > 0 ? Math.max(0, Math.min(100, Math.round((1 - deltaBytes / fullBytes) * 1000) / 10)) : 0;
              return {
                deltaSupported: Object.keys(remoteMf.files || {}).length > 0,
                changedFiles,
                unchangedCount,
                removedFiles: [],
                deltaBytes,
                fullBytes,
                savingsPct,
                feedBaseUrl: feedBase,
              };
            };
            if (data._customManifest) {
              diffInfo = computeDiffFromRemote(data._customManifest, customFeedBaseUrl);
            } else {
              for (const mfUrl of mfCandidates) {
                try {
                  const mfRes = await fetchTimed(mfUrl, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache, no-store' } }, 6000);
                  if (mfRes.ok) {
                    const remoteMf = await mfRes.json();
                    diffInfo = computeDiffFromRemote(
                      remoteMf,
                      mfUrl.includes('cdn.jsdelivr.net') ? `https://cdn.jsdelivr.net/gh/${REPO_SLUG}@main` : rawBaseUrl,
                    );
                    break;
                  }
                } catch {}
              }
            }
            return {
              success: true,
              ok: true,
              checkedAt: new Date().toISOString(),
              source,
              targetLabel,
              customFeedWarning: customFeedWarning || undefined,
              rateLimited,
              offlineOrUnavailable: false,
              distributionType,
              overlayActive: Boolean(overlayDir),
              currentVersion: curVer,
              latestVersion: latestVer || curVer,
              hasUpdate,
              ...diffInfo,
              releaseUrl: data.html_url || `https://github.com/${REPO_SLUG}/releases/latest`,
              releaseNotes: data.body || '',
            };
          }
          if (customFeedCls) {
            return {
              success: false,
              ok: false,
              offlineOrUnavailable: true,
              rateLimited,
              httpStatus: customFeedStatus || lastStatus,
              errorCode: customFeedCls.errorCode,
              errorDetail: `${customFeedCls.errorDetail} Fallback checks for ${REPO_SLUG} also failed (${lastCls.errorDetail || 'unreachable'}).`,
              error: customFeedCls.errorDetail,
              checkedAt: new Date().toISOString(),
              source: 'custom-feed',
              targetLabel: explicitFeed.replace(/\/+$/, ''),
              customFeedWarning: customFeedCls.errorDetail,
              currentVersion: curVer,
              latestVersion: curVer,
              hasUpdate: false,
              distributionType,
            };
          }
          return {
            success: false,
            ok: false,
            offlineOrUnavailable: true,
            rateLimited,
            httpStatus: lastStatus,
            errorCode: lastCls.errorCode,
            errorDetail: lastCls.errorDetail || `Could not reach ${REPO_SLUG} GitHub Releases or fallback mirrors.`,
            error: lastCls.errorDetail || `Could not reach ${REPO_SLUG} GitHub Releases or fallback mirrors.`,
            checkedAt: new Date().toISOString(),
            source: 'unavailable',
            targetLabel: REPO_SLUG,
            currentVersion: curVer,
            latestVersion: curVer,
            hasUpdate: false,
            distributionType,
          };
        } catch (e) {
          return {
            success: false,
            ok: false,
            offlineOrUnavailable: true,
            errorCode: 'unknown',
            errorDetail: e && e.message ? e.message : String(e),
            error: e && e.message ? e.message : String(e),
            checkedAt: new Date().toISOString(),
            source: 'unavailable',
            targetLabel: explicitFeed || 'photorium-app/Photorium-Studio',
            currentVersion: curVer,
            latestVersion: curVer,
            hasUpdate: false,
            distributionType,
          };
        }
      });

      ipcMain.handle('photorium:apply-delta-update', async (_event, opts = {}) => {
        const appRoot = currentAppRoot || resolveAppRoot();
        const distributionType = detectDistributionType(appRoot);
        const sendProgress = (payload) => {
          try {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('photorium:update-progress', payload);
            }
          } catch {}
        };

        try {
          const changedFiles = Array.isArray(opts.changedFiles) ? opts.changedFiles : [];
          const feedBaseUrl = String(opts.feedBaseUrl || process.env.PHOTORIUM_UPDATE_FEED_URL || '').replace(/\/(?:api\/updates\/delta-manifest|delta-manifest\.json)$/i, '').replace(/\/+$/, '');
          const targetVersion = String(opts.targetVersion || '').replace(/^v/i, '').replace(/[^0-9A-Za-z._-]/g, '');

          if (!changedFiles.length) {
            return { ok: true, appliedVersion: targetVersion || getEffectiveAppVersion(resolveActiveOverlayDir()), changedCount: 0, deltaBytes: 0, requiresRestart: false, distributionType };
          }
          if (!feedBaseUrl) {
            return { ok: false, error: 'Missing update feed base URL.', distributionType };
          }

          const updatesRoot = getUpdatesRootDir();
          const stagingDir = path.join(updatesRoot, `staging-${targetVersion || 'delta'}-${Date.now()}`);
          fs.mkdirSync(stagingDir, { recursive: true });

          const totalBytes = changedFiles.reduce((acc, f) => acc + Number(f && f.size ? f.size : 0), 0);
          let downloadedBytes = 0;
          const totalCount = changedFiles.length;
          const cleanFiles = [];

          for (let idx = 0; idx < totalCount; idx++) {
            const item = changedFiles[idx];
            const rel = typeof item === 'string' ? item : String(item && item.path ? item.path : '');
            const expectedSha = String(item && item.sha256 ? item.sha256 : '').toLowerCase();
            if (!isSafeDeltaRelPath(rel)) continue;

            sendProgress({
              phase: 'downloading',
              index: idx + 1,
              total: totalCount,
              currentFile: rel,
              downloadedBytes,
              totalBytes,
              percent: totalBytes > 0 ? Math.round((downloadedBytes / totalBytes) * 90) : Math.round(((idx) / totalCount) * 90),
            });

            const urls = feedBaseUrl.startsWith('http://127.0.0.1') || feedBaseUrl.startsWith('http://localhost')
              ? [`${feedBaseUrl}/api/updates/file?path=${encodeURIComponent(rel)}`, `${feedBaseUrl}/${rel}`]
              : [`${feedBaseUrl}/${rel}`, `${feedBaseUrl}/api/updates/file?path=${encodeURIComponent(rel)}`];

            let buf = null;
            let lastErr = '';
            for (const u of urls) {
              try {
                const r = await fetch(u, { headers: { 'Cache-Control': 'no-cache' } });
                if (r.ok) {
                  buf = Buffer.from(await r.arrayBuffer());
                  break;
                }
                lastErr = `HTTP ${r.status}`;
              } catch (e) {
                lastErr = e && e.message ? e.message : 'fetch error';
              }
            }
            if (!buf) {
              throw new Error(`Unable to download "${rel}" (${lastErr})`);
            }
            const actualSha = crypto.createHash('sha256').update(buf).digest('hex').toLowerCase();
            if (expectedSha && actualSha !== expectedSha) {
              throw new Error(`SHA-256 verification failed for "${rel}"`);
            }
            const stagedFile = path.join(stagingDir, ...rel.split('/'));
            fs.mkdirSync(path.dirname(stagedFile), { recursive: true });
            fs.writeFileSync(stagedFile, buf);
            downloadedBytes += buf.length;
            cleanFiles.push({ rel, stagedFile });
          }

          sendProgress({
            phase: 'applying',
            index: totalCount,
            total: totalCount,
            currentFile: 'Verifying & committing delta files...',
            downloadedBytes,
            totalBytes: downloadedBytes || totalBytes,
            percent: 95,
          });

          const canDirectSwap = (distributionType === 'portable-zip' || distributionType === 'unpacked-app') && isDirectoryWritable(appRoot);
          const pendingSwapFiles = [];
          const verLabel = targetVersion || 'latest';
          const overlayDir = path.join(updatesRoot, 'overlays', verLabel);
          const overlayExistedBefore = fs.existsSync(overlayDir);
          const activeOverlayPath = path.join(updatesRoot, 'active-overlay.json');
          const pendingSwapPath = path.join(updatesRoot, 'pending-swap.json');

          const backups = new Map();
          const snapshotDest = (absPath) => {
            if (backups.has(absPath)) return;
            backups.set(absPath, fs.existsSync(absPath) ? fs.readFileSync(absPath) : null);
          };
          snapshotDest(activeOverlayPath);
          snapshotDest(pendingSwapPath);

          try {
            fs.mkdirSync(overlayDir, { recursive: true });

            if (canDirectSwap) {
              const backupDir = path.join(updatesRoot, `backup-${getEffectiveAppVersion(resolveActiveOverlayDir())}`);
              for (const { rel, stagedFile } of cleanFiles) {
                const dest = path.join(appRoot, ...rel.split('/'));
                const ovDest = path.join(overlayDir, ...rel.split('/'));
                snapshotDest(ovDest);
                fs.mkdirSync(path.dirname(ovDest), { recursive: true });
                fs.copyFileSync(stagedFile, ovDest);

                try {
                  snapshotDest(dest);
                  if (fs.existsSync(dest)) {
                    const bakDest = path.join(backupDir, ...rel.split('/'));
                    fs.mkdirSync(path.dirname(bakDest), { recursive: true });
                    fs.copyFileSync(dest, bakDest);
                  }
                  fs.mkdirSync(path.dirname(dest), { recursive: true });
                  fs.copyFileSync(stagedFile, dest);
                } catch (copyErr) {
                  // Locked binary on Windows (EACCES/EBUSY/EPERM): defer to next launch; propagate fatal disk errors
                  const code = copyErr && copyErr.code ? String(copyErr.code) : '';
                  if (code === 'ENOSPC' || code === 'EIO') throw copyErr;
                  pendingSwapFiles.push({ rel, src: ovDest });
                }
              }
              if (pendingSwapFiles.length) {
                fs.writeFileSync(
                  pendingSwapPath,
                  JSON.stringify({ version: verLabel, files: pendingSwapFiles, createdAt: new Date().toISOString() }, null, 2)
                );
              }
            } else {
              for (const { rel, stagedFile } of cleanFiles) {
                const ovDest = path.join(overlayDir, ...rel.split('/'));
                snapshotDest(ovDest);
                fs.mkdirSync(path.dirname(ovDest), { recursive: true });
                fs.copyFileSync(stagedFile, ovDest);
              }
            }

            if (targetVersion) {
              const verPath = path.join(overlayDir, 'VERSION');
              snapshotDest(verPath);
              fs.writeFileSync(verPath, `${targetVersion}\n`);
            }

            fs.writeFileSync(
              activeOverlayPath,
              JSON.stringify({ version: verLabel, overlayDir, appliedAt: new Date().toISOString() }, null, 2)
            );
          } catch (applyErr) {
            for (const [absPath, prevBuf] of Array.from(backups.entries()).reverse()) {
              try {
                if (prevBuf === null) {
                  if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
                } else {
                  fs.mkdirSync(path.dirname(absPath), { recursive: true });
                  fs.writeFileSync(absPath, prevBuf);
                }
              } catch {}
            }
            if (!overlayExistedBefore && fs.existsSync(overlayDir)) {
              try { fs.rmSync(overlayDir, { recursive: true, force: true }); } catch {}
            }
            try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch {}
            return {
              ok: false,
              rolledBack: true,
              error: applyErr && applyErr.message ? applyErr.message : String(applyErr),
              distributionType,
            };
          }

          try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch {}

          // Prune superseded overlay & backup folders so disk usage never bloats across updates
          try {
            const overlaysBase = path.join(updatesRoot, 'overlays');
            if (fs.existsSync(overlaysBase)) {
              for (const entry of fs.readdirSync(overlaysBase)) {
                if (entry === verLabel) continue;
                try { fs.rmSync(path.join(overlaysBase, entry), { recursive: true, force: true }); } catch {}
              }
            }
            const oldDirs = fs.readdirSync(updatesRoot)
              .filter((n) => n.startsWith('backup-') || n.startsWith('staging-'))
              .sort()
              .reverse();
            for (const old of oldDirs.slice(1)) {
              try { fs.rmSync(path.join(updatesRoot, old), { recursive: true, force: true }); } catch {}
            }
          } catch {}

          sendProgress({
            phase: 'ready',
            index: totalCount,
            total: totalCount,
            currentFile: 'Ready to restart & apply',
            downloadedBytes,
            totalBytes: downloadedBytes || totalBytes,
            percent: 100,
          });

          return {
            ok: true,
            appliedVersion: verLabel,
            changedCount: cleanFiles.length,
            deltaBytes: downloadedBytes,
            distributionType,
            pendingSwapCount: pendingSwapFiles.length,
            overlayDir,
            requiresRestart: true,
          };
        } catch (err) {
          return {
            ok: false,
            rolledBack: true,
            error: err && err.message ? err.message : String(err),
            distributionType,
          };
        }
      });

      ipcMain.handle('photorium:restart-and-apply', async () => {
        try {
          if (embeddedServerHandle && embeddedServerHandle.server) {
            try { embeddedServerHandle.server.close(); } catch {}
            embeddedServerHandle = null;
          }
          app.relaunch();
          app.exit(0);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err && err.message ? err.message : String(err) };
        }
      });
    } catch (err) {
      logStartupCrash(err);
    }

    app.whenReady().then(async () => {
      try {
        logStartupStep('App is ready. Setting up app menu...');
        setupAppMenu();
      } catch (err) {
        logStartupCrash(err);
      }

      let appRoot = '';
      try {
        appRoot = resolveAppRoot();
        logStartupStep(`Resolved appRoot: ${appRoot}`);
      } catch (err) {
        logStartupCrash(err);
        appRoot = path.resolve(__dirname, '..');
      }

      const loadingHtml = `data:text/html;charset=utf-8,${encodeURIComponent(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Photorium Studio — Starting Darkroom Engine...</title>
          <style>
            body { background: #060b18; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; overflow: hidden; }
            .spinner { width: 48px; height: 48px; border: 4px solid rgba(56,189,248,0.2); border-top-color: #38bdf8; border-radius: 50%; animation: spin 0.8s linear infinite; margin-bottom: 20px; }
            @keyframes spin { to { transform: rotate(360deg); } }
            h2 { font-size: 18px; font-weight: 600; letter-spacing: 0.5px; margin: 0 0 8px 0; color: #f8fafc; }
            p { font-size: 13px; color: #94a3b8; margin: 0; }
          </style>
        </head>
        <body>
          <div class="spinner"></div>
          <h2>Starting Photorium Darkroom Engine</h2>
          <p>Initializing local SQLite database and WebGL2 / WebGPU pipeline...</p>
        </body>
        </html>
      `)}`;

      let win = null;
      try {
        logStartupStep('Creating main window with loading screen...');
        win = createMainWindow(loadingHtml, appRoot);
      } catch (err) {
        logStartupCrash(err);
      }

      try {
        logStartupStep('Starting embedded backend server...');
        const started = await startEmbeddedBackend(appRoot);
        logStartupStep(`Embedded backend started on port ${started.port}`);
        const serverUrl = `http://127.0.0.1:${started.port}`;
        if (win && !win.isDestroyed()) {
          logStartupStep(`Loading main window URL: ${serverUrl}`);
          await win.loadURL(serverUrl);
          logStartupStep(`Main window loadURL resolved for ${serverUrl}`);
        } else {
          logStartupStep(`Main window missing or destroyed before loading ${serverUrl}; recreating window.`);
          win = createMainWindow(serverUrl, appRoot);
        }
      } catch (err) {
        logStartupCrash(err);
        try {
          dialog.showErrorBox(
            'Photorium Studio Startup Error',
            `Photorium failed to start its internal darkroom engine.\n\n${err && err.message ? err.message : String(err)}\n\nStartup log saved to: ${startupLogPath}`
          );
        } catch {}
        try {
          const staticIndex = path.join(appRoot, 'dist', 'index.html');
          if (fs.existsSync(staticIndex) && win && !win.isDestroyed()) {
            logStartupStep(`Falling back to static bundle: ${staticIndex}`);
            await win.loadFile(staticIndex).catch(async () => {
              await win.loadURL(`file://${staticIndex}`);
            });
          }
        } catch (fallbackErr) {
          logStartupCrash(fallbackErr);
        }
      }
    }).catch((err) => {
      logStartupCrash(err);
    });

    app.on('activate', () => {
      try {
        if (BrowserWindow.getAllWindows().length === 0) {
          const appRoot = resolveAppRoot();
          if (embeddedServerHandle && embeddedServerHandle.port) {
            createMainWindow(`http://127.0.0.1:${embeddedServerHandle.port}`, appRoot);
          } else {
            startEmbeddedBackend(appRoot).then((started) => {
              createMainWindow(`http://127.0.0.1:${started.port}`, appRoot);
            }).catch(() => {});
          }
        }
      } catch (err) {
        logStartupCrash(err);
      }
    });

    app.on('before-quit', () => {
      logStartupStep('Electron app before-quit fired.');
      if (embeddedServerHandle && embeddedServerHandle.server) {
        try {
          embeddedServerHandle.server.close();
        } catch (_) {}
        embeddedServerHandle = null;
      }
    });

    app.on('window-all-closed', () => {
      logStartupStep(`Electron window-all-closed fired (platform=${process.platform}).`);
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });
  }
} catch (err) {
  logStartupCrash(err);
  try {
    dialog.showErrorBox('Photorium Studio Fatal Startup Error', err && err.message ? err.message : String(err));
  } catch {}
  app.quit();
}
