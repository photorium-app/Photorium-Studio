import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { execFileSync, spawnSync } from 'child_process';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const verifyOnly = args.includes('--verify-esbuild');
const targetArg = (args.find((a) => a.startsWith('--target=')) || '').split('=')[1] || 'all';
const skipClient = args.includes('--skip-client');
const skipServer = args.includes('--skip-server');
const validTargets = new Set(['server-only', 'win64', 'win32', 'mac', 'linux', 'all']);

if (!verifyOnly && !validTargets.has(targetArg)) {
  console.error(`[build-desktop] Invalid --target="${targetArg}". Expected one of: ${Array.from(validTargets).join(', ')}`);
  process.exit(1);
}

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const DEFAULT_ELECTRON_VERSION = '34.5.8';
const DEFAULT_ELECTRON_BUILDER_VERSION = '26.18.0';

function runStep(cmd, cmdArgs, label) {
  console.log(`\n[build-desktop] ${label}...`);
  const res = spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell: isWin });
  if (res.status !== 0) {
    throw new Error(`${label} failed with exit code ${res.status ?? 1}`);
  }
}

function findEsbuildBin() {
  const binName = isWin ? 'esbuild.cmd' : 'esbuild';
  const candidates = [
    path.join(ROOT, 'node_modules', '.bin', binName),
    path.join(ROOT, 'node_modules', 'vite', 'node_modules', '.bin', binName),
    path.join(ROOT, 'node_modules', 'tsx', 'node_modules', '.bin', binName),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function resolveEsbuildModule() {
  const reqFromRoot = createRequire(path.join(ROOT, 'package.json'));
  const probeBases = [
    reqFromRoot,
    ...['vite', 'tsx']
      .map((pkg) => {
        try {
          return createRequire(reqFromRoot.resolve(`${pkg}/package.json`));
        } catch {
          return null;
        }
      })
      .filter(Boolean),
  ];

  for (const req of probeBases) {
    try {
      const mod = req('esbuild');
      if (mod && typeof mod.build === 'function' && typeof mod.transformSync === 'function') {
        return { mod, resolvedPath: req.resolve('esbuild') };
      }
    } catch {
      // continue probing
    }
  }
  return null;
}

function verifyEsbuildExecutable() {
  const binPath = findEsbuildBin();
  if (binPath && !isWin) {
    try {
      fs.chmodSync(binPath, 0o755);
    } catch {
      // ignore chmod errors on read-only mounts
    }
  }

  const modInfo = resolveEsbuildModule();
  if (modInfo) {
    try {
      const probe = modInfo.mod.transformSync('const ok: number = 1;', { loader: 'ts' });
      if (probe && typeof probe.code === 'string') {
        if (binPath) {
          const verOut = execFileSync(binPath, ['--version'], { cwd: ROOT, encoding: 'utf8', shell: isWin }).trim();
          console.log(`[build-desktop] Verified esbuild v${verOut} binary (${binPath}) & native transform.`);
        } else {
          console.log(`[build-desktop] Verified esbuild v${modInfo.mod.version || '0.28.x'} module (${modInfo.resolvedPath}) & native transform.`);
        }
        return { mode: 'module', mod: modInfo.mod, binPath };
      }
    } catch (err) {
      console.warn('[build-desktop] Warning: esbuild module probe failed, testing CLI fallback:', err?.message || err);
    }
  }

  if (binPath) {
    try {
      const verOut = execFileSync(binPath, ['--version'], { cwd: ROOT, encoding: 'utf8', shell: isWin }).trim();
      console.log(`[build-desktop] Verified esbuild v${verOut} CLI binary at ${binPath}.`);
      return { mode: 'bin', binPath };
    } catch (err) {
      console.warn('[build-desktop] Warning: esbuild CLI probe failed:', err?.message || err);
    }
  }

  const whichCmd = spawnSync('esbuild', ['--version'], { cwd: ROOT, encoding: 'utf8', shell: isWin });
  if (whichCmd.status === 0 && String(whichCmd.stdout || '').trim()) {
    console.log(`[build-desktop] Verified global esbuild v${String(whichCmd.stdout).trim()}.`);
    return { mode: 'bin', binPath: 'esbuild' };
  }

  throw new Error(
    `esbuild binary not found or not executable in ${path.join(ROOT, 'node_modules', '.bin')}. Run "npm install --legacy-peer-deps --include=optional" (or "npm rebuild esbuild") first.`
  );
}

function resolveInstalledElectronVersion() {
  try {
    const pkgPath = path.join(ROOT, 'node_modules', 'electron', 'package.json');
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (parsed && typeof parsed.version === 'string' && parsed.version.trim()) {
        return parsed.version.trim();
      }
    }
  } catch {
    // ignore and use pinned fallback version
  }
  return DEFAULT_ELECTRON_VERSION;
}

async function buildServerBundle() {
  const esbuildTool = verifyEsbuildExecutable();
  const outDir = path.join(ROOT, 'dist-server');
  fs.mkdirSync(outDir, { recursive: true });
  const outfile = path.join(outDir, 'server.cjs');

  console.log('\n[build-desktop] Bundling embedded backend server -> dist-server/server.cjs...');
  const externalPackages = [
    'better-sqlite3',
    'node-sqlite3-wasm',
    'sharp',
    'vite',
    '@tailwindcss/vite',
    '@vitejs/plugin-react',
    'esbuild',
    'tsx',
    'electron',
  ];

  if (esbuildTool.mode === 'module' && esbuildTool.mod) {
    await esbuildTool.mod.build({
      entryPoints: [path.join(ROOT, 'server.ts')],
      bundle: true,
      platform: 'node',
      target: 'node20',
      format: 'cjs',
      define: { 'import.meta.url': '""' },
      outfile,
      external: externalPackages,
      logLevel: 'warning',
    });
  } else {
    execFileSync(
      esbuildTool.binPath,
      [
        path.join(ROOT, 'server.ts'),
        '--bundle',
        '--platform=node',
        '--target=node20',
        '--format=cjs',
        '--define:import.meta.url=""',
        `--outfile=${outfile}`,
        ...externalPackages.map((p) => `--external:${p}`),
      ],
      { cwd: ROOT, stdio: 'inherit', shell: isWin }
    );
  }

  const stat = fs.statSync(outfile);
  console.log(`[build-desktop] Bundled dist-server/server.cjs (${(stat.size / 1024).toFixed(1)} KB)`);
}

function invokeElectronBuilder(builderArgs) {
  const localEb = path.join(ROOT, 'node_modules', '.bin', isWin ? 'electron-builder.cmd' : 'electron-builder');
  const hasLocalElectron = fs.existsSync(path.join(ROOT, 'node_modules', 'electron', 'package.json'));
  const electronVer = resolveInstalledElectronVersion();
  const commonFlags = [
    '--config',
    'electron-builder.yml',
    '--publish',
    'never',
    `-c.electronVersion=${electronVer}`,
    ...builderArgs,
  ];

  if (fs.existsSync(localEb) && hasLocalElectron) {
    runStep(localEb, commonFlags, `Packaging ${builderArgs.join(' ')} (Electron ${electronVer})`);
    return;
  }
  runStep(
    npxCmd,
    ['--yes', '-p', `electron@${DEFAULT_ELECTRON_VERSION}`, '-p', `electron-builder@${DEFAULT_ELECTRON_BUILDER_VERSION}`, 'electron-builder', ...commonFlags],
    `Packaging ${builderArgs.join(' ')} (Electron ${DEFAULT_ELECTRON_VERSION})`
  );
}

function normalizeArtifactNames() {
  const outDir = path.join(ROOT, 'dist-native');
  if (!fs.existsSync(outDir)) return;

  const aliases = [
    ['Photorium-Setup-win-ia32.exe', 'Photorium-Setup-win-x86.exe'],
    ['Photorium-linux-amd64.deb', 'Photorium-linux-x64.deb'],
    ['Photorium-linux-x86_64.deb', 'Photorium-linux-x64.deb'],
    ['Photorium-linux-x86_64.AppImage', 'Photorium-linux-x64.AppImage'],
    ['Photorium-linux-amd64.AppImage', 'Photorium-linux-x64.AppImage'],
  ];

  for (const [srcName, dstName] of aliases) {
    const srcPath = path.join(outDir, srcName);
    const dstPath = path.join(outDir, dstName);
    if (fs.existsSync(srcPath) && !fs.existsSync(dstPath)) {
      fs.copyFileSync(srcPath, dstPath);
      console.log(`[build-desktop] Normalized ${srcName} -> ${dstName}`);
    }
  }
}

async function main() {
  if (verifyOnly) {
    verifyEsbuildExecutable();
    process.exit(0);
  }

  if (targetArg === 'server-only') {
    await buildServerBundle();
    process.exit(0);
  }

  const hasPrebuiltServer = fs.existsSync(path.join(ROOT, 'dist-server', 'server.cjs'));
  if (!skipClient) {
    runStep(npmCmd, ['run', 'build'], 'Building production frontend (dist/)');
  }
  if (!skipServer || !hasPrebuiltServer) {
    await buildServerBundle();
    runStep('node', ['scripts/generate-delta-manifest.mjs', '--with-native'], 'Generating SHA-256 differential delta manifest');
  } else {
    console.log('[build-desktop] Reusing prebuilt dist-server/server.cjs & delta-manifest.json (--skip-server).');
  }

  const targets =
    targetArg === 'all'
      ? process.platform === 'win32'
        ? ['win64', 'win32']
        : process.platform === 'darwin'
          ? ['mac']
          : ['linux']
      : [targetArg];

  for (const t of targets) {
    if (t === 'win64') invokeElectronBuilder(['--win', '--x64']);
    else if (t === 'win32') invokeElectronBuilder(['--win', '--ia32']);
    else if (t === 'mac') invokeElectronBuilder(['--mac', '--universal']);
    else if (t === 'linux') invokeElectronBuilder(['--linux', 'AppImage', 'deb', '--x64']);
    normalizeArtifactNames();
  }

  console.log('\n[build-desktop] Completed native desktop packaging cleanly. Check dist-native/ for installers.');
}

main().catch((err) => {
  console.error('\n[build-desktop] ERROR:', err?.message || err);
  process.exit(1);
});
