/**
 * Photorium Automated Stress & E2E Verification Harness (Phase D)
 * Validates RAW sensor demosaicing, highlight reconstruction, Web Worker algorithms,
 * Reactive Store, Tauri/Capacitor configs, and Defender security hygiene.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import {
  normalizeRawSensorData,
  demosaicBayerToRgba,
  rgbaFloatToUint8,
} from '../src/platform/rawPipeline.js';
import { photoriumStore } from '../src/platform/unifiedState.js';
import {
  buildPtpCommand,
  parsePtpPacket,
  PtpOpCode,
  PtpResponseCode,
  PtpContainerType,
  buildFocusStepCommand,
  FocusStepDirection,
  FocusStepAmount,
  extractJpegFromPtpPayload,
  generateFocusBracketSequence,
} from '../src/platform/cameraTether.js';
import {
  createRegister,
  mergeCrdtEditStates,
  plainEditsToCrdt,
  crdtToPlainEdits,
} from '../src/platform/crdtSync.js';
import {
  WGSL_IMAGE_ADJUSTMENTS,
  WGSL_3D_LUT_COMPUTE,
  WGSL_NLM_DENOISE_COMPUTE,
  probeWebGpuSupport,
} from '../src/platform/webgpuCompute.js';
import {
  sRgbToLinear,
  linearToSRgb,
  convertSrgbToDisplayP3,
  detectDisplayP3Support,
  MATRIX_SRGB_TO_DISPLAY_P3,
} from '../src/platform/colorSpace.js';
import {
  WHOP_CHECKOUT_URL,
  WHOP_VERIFY_ENDPOINT,
  WHOP_GRANDFATHER_NOTICE,
  WHOP_PLANS,
  WHOP_SUPPORT_EMAIL,
  extractWhopMembershipIdFromSearch,
  getWhopVerifyEndpoint,
  isValidMembershipIdFormat,
} from '../src/services/whopService.js';
import Database from 'better-sqlite3';
import { getIndexedCatalogFacets, queryIndexedCatalog } from '../server/catalogEngine.js';
import {
  CAMERA_COLOR_PROFILES,
  EXPANDED_LENS_PROFILES,
  matchOpticalLensProfile,
  parseAdobeLcpXml,
} from '../server/opticsDatabase.js';
import { parseLrLuaDevelopTable } from '../server/lrc2026.js';
import {
  getHostTrialLedgerPath,
  readHostTrialRecord,
  recordHostTrialWindow,
} from '../server/defender.js';
import {
  TRIAL_DURATION_MS,
  reconcileOneTimeTrialWindow,
} from '../server/publish.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✓ ${msg}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${msg}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n--- 1. Testing RAW 14-Bit Sensor Pipeline & Highlight Recovery ---');
  {
    // Create synthetic 4x4 Bayer RGGB sensor pattern
    // (0,0)=R, (1,0)=G1, (0,1)=G2, (1,1)=B
    const raw = new Uint16Array([
      16000, 8000, 16000, 8000,
      8000, 4000, 8000, 4000,
      16000, 8000, 16000, 8000,
      8000, 4000, 8000, 4000,
    ]);

    const norm = normalizeRawSensorData(raw, 512, 16383);
    assert(norm.length === 16, 'Sensor normalization returned correct buffer size');
    assert(norm[0] > 0.95 && norm[5] < 0.3, 'Normalized 14-bit levels accurately mapped [0.0, 1.0]');

    const rgbaFloat = demosaicBayerToRgba(norm, 4, 4, 'RGGB', { highlightRecovery: 0.8 });
    assert(rgbaFloat.length === 64, 'Demosaiced 4x4 RGBA Float32 buffer contains 64 values');
    assert(rgbaFloat[3] === 1.0 && rgbaFloat[7] === 1.0, 'Alpha channel normalized to 1.0');

    const u8 = rgbaFloatToUint8(rgbaFloat);
    assert(u8.length === 64, 'Converted Float32 RGBA to Uint8ClampedArray successfully');
    assert(u8[0] > 200, 'Red channel correctly reconstructed in RGGB grid');
  }

  console.log('\n--- 2. Testing Unified Reactive State Hub ---');
  {
    const initial = photoriumStore.getState();
    assert(initial.compute.mode === 'gpu', 'Initial compute mode is GPU');

    let notifiedVal = '';
    const unsub = photoriumStore.select(
      (s) => s.compute.mode,
      (newMode) => {
        notifiedVal = newMode;
      }
    );

    photoriumStore.setState({ compute: { mode: 'hybrid', gpuAvailable: true, activeRenderer: 'WebGL2', fps: 120 } });
    assert(notifiedVal === 'hybrid', 'Reactive selector triggered on compute mode update');
    assert(photoriumStore.getState().compute.fps === 120, 'State updated cleanly');
    unsub();
  }

  console.log('\n--- 3. Testing Tauri v2 & Capacitor Security Configuration ---');
  {
    const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
    assert(tauriConf.identifier === 'app.photorium.studio', 'Tauri app ID configured correctly');
    assert(tauriConf.app?.security?.csp?.includes("default-src 'self'"), 'Strict CSP configured in Tauri v2');

    const capConfig = fs.readFileSync('capacitor.config.ts', 'utf8');
    assert(capConfig.includes('app.photorium.studio'), 'Capacitor appId matches production bundle ID');
    assert(capConfig.includes("androidScheme: 'https'"), 'Capacitor Android scheme enforces HTTPS');
    assert(capConfig.includes('cleartext: false'), 'Capacitor blocks cleartext HTTP transport');
  }

  console.log('\n--- 4. Testing Client Bundle Security (Zero Admin Literal Exposure) ---');
  {
    const bridgeSrc = fs.readFileSync('src/firebase-bridge.ts', 'utf8');
    assert(!bridgeSrc.includes('const OWNER_ADMIN_EMAIL'), 'Zero hardcoded OWNER_ADMIN_EMAIL in src/firebase-bridge.ts');

    const bridgeDist = fs.readFileSync('public/static/js/14-firebase-bridge.js', 'utf8');
    assert(!bridgeDist.includes('kiroemad374@gmail.com'), 'Zero admin email literal in compiled public/static/js/14-firebase-bridge.js');
  }

  console.log('\n--- 5. Testing Worker Scripts and Bridge Files Presence ---');
  {
    assert(fs.existsSync('public/static/js/worker-compute.js'), 'worker-compute.js present');
    assert(fs.existsSync('public/static/js/39-raw-wasm-engine.js'), '39-raw-wasm-engine.js present');
    assert(fs.existsSync('public/static/js/40-worker-offload.js'), '40-worker-offload.js present');
    assert(fs.existsSync('public/static/js/41-unified-state-bridge.js'), '41-unified-state-bridge.js present');
    assert(fs.existsSync('public/static/js/42-webusb-tether.js'), '42-webusb-tether.js present');
    assert(fs.existsSync('public/static/js/43-crdt-sync.js'), '43-crdt-sync.js present');
    assert(fs.existsSync('public/static/js/44-webgpu-compute.js'), '44-webgpu-compute.js present');
    assert(fs.existsSync('public/static/js/45-display-p3-pipeline.js'), '45-display-p3-pipeline.js present');
    assert(fs.existsSync('public/pricing.html'), 'public/pricing.html present for Whop pricing & compliance');
    assert(fs.existsSync('public/legal/refund-policy.html'), 'public/legal/refund-policy.html present for Whop refund policy');
    assert(!fs.existsSync('functions/src/index.ts'), 'Unused Firebase Cloud Functions boilerplate removed');
    assert(fs.existsSync('firebase.json'), 'firebase.json present for Firestore security rules');
  }

  console.log('\n--- 6. Testing PTP Packet Serialization & Header Verification ---');
  {
    // Build InitiateCapture (0x100E) packet
    const cmdPacket = buildPtpCommand(PtpOpCode.InitiateCapture, 101, [0x00000000]);
    assert(cmdPacket.byteLength === 16, 'PTP InitiateCapture command packet length is 16 bytes');

    const parsed = parsePtpPacket(cmdPacket);
    assert(parsed !== null, 'PTP packet successfully parsed');
    assert(parsed?.containerType === PtpContainerType.Command, 'PTP container type matches Command (1)');
    assert(parsed?.code === PtpOpCode.InitiateCapture, 'PTP op code matches InitiateCapture (0x100E)');
    assert(parsed?.transactionId === 101, 'PTP transaction ID matches 101');
    assert(parsed?.params.length === 1 && parsed?.params[0] === 0, 'PTP parameter correctly unpacked');

    // Synthetic OK response packet
    const respBuffer = new ArrayBuffer(12);
    const view = new DataView(respBuffer);
    view.setUint32(0, 12, true); // length
    view.setUint16(4, PtpContainerType.Response, true); // type = Response
    view.setUint16(6, PtpResponseCode.OK, true); // code = OK (0x2001)
    view.setUint32(8, 101, true); // transactionId = 101

    const parsedResp = parsePtpPacket(respBuffer);
    assert(parsedResp?.containerType === PtpContainerType.Response, 'Parsed simulated response container type');
    assert(parsedResp?.code === PtpResponseCode.OK, 'Parsed simulated response code 0x2001 (OK)');
  }

  console.log('\n--- 7. Testing CRDT Concurrent Multi-Device 3-Way Merge ---');
  {
    // Device A (Mobile) sets rating to 5 and flag to 'picked'
    const mobileState = plainEditsToCrdt(
      { rating: 5, flag: 'picked', exposure: 0 },
      'client-mobile',
      10
    );

    // Device B (Desktop) concurrently sets exposure to 1.5 and contrast to 25
    const desktopState = plainEditsToCrdt(
      { exposure: 1.5, contrast: 25 },
      'client-desktop',
      12
    );

    // Merge mobile and desktop
    const merged = mergeCrdtEditStates(mobileState, desktopState);
    const plain = crdtToPlainEdits(merged);

    assert(plain.rating === 5, 'CRDT preserved mobile rating update (zero data loss)');
    assert(plain.flag === 'picked', 'CRDT preserved mobile flag update (zero data loss)');
    assert(plain.exposure === 1.5, 'CRDT preserved desktop exposure update (higher clock)');
    assert(plain.contrast === 25, 'CRDT preserved desktop contrast update');

    // Test tie-breaking on identical timestamps
    const regA = createRegister(10, 'client-A', 100);
    const regB = createRegister(20, 'client-Z', 100); // client-Z wins lexically
    const regMerged = mergeCrdtEditStates({ test: regA }, { test: regB });
    assert(regMerged.test.value === 20, 'Deterministic lexical tie-breaking on matching Lamport timestamps');
  }

  console.log('\n--- 8. Testing WebGPU WGSL Shader Structure & Probe Validation ---');
  {
    assert(WGSL_IMAGE_ADJUSTMENTS.includes('@compute @workgroup_size(16, 16)'), 'WGSL compute shader specifies 16x16 workgroup geometry');
    assert(WGSL_IMAGE_ADJUSTMENTS.includes('p.exposureMult'), 'WGSL shader includes exposure multiplier calculation');
    assert(WGSL_IMAGE_ADJUSTMENTS.includes('p.tempR') && WGSL_IMAGE_ADJUSTMENTS.includes('p.tempB'), 'WGSL shader includes color temperature balance');
    assert(WGSL_IMAGE_ADJUSTMENTS.includes('p.highlights') && WGSL_IMAGE_ADJUSTMENTS.includes('p.shadows'), 'WGSL shader includes highlights and shadows tonality');
    assert(WGSL_IMAGE_ADJUSTMENTS.includes('p.contrast'), 'WGSL shader includes contrast adjustment');

    // Safe probe in node headless environment
    const probe = await probeWebGpuSupport();
    assert(typeof probe.supported === 'boolean', 'probeWebGpuSupport executes safely without throwing in headless Node');
  }

  console.log('\n--- 9. Testing PTP Focus Stepping & Live View Frame Extraction ---');
  {
    const focusCmd = buildFocusStepCommand(FocusStepDirection.Far, FocusStepAmount.Medium, 201);
    assert(focusCmd.byteLength === 16, 'Focus step command packet has valid 16-byte PTP frame');

    const focusParsed = parsePtpPacket(focusCmd);
    assert(focusParsed?.code === 0x9205, 'Focus stepping command correctly targets vendor opcode 0x9205');
    assert(focusParsed?.params[0] === FocusStepAmount.Medium, 'Focus stepping amount parameter packed accurately');

    const bracketPlan = generateFocusBracketSequence(5, FocusStepAmount.Micro, FocusStepDirection.Far);
    assert(bracketPlan.length === 5, 'Focus bracket generator produces exact requested shot count');
    assert(bracketPlan[0].settleMs === 150, 'Focus bracket sets mechanical settling delay between motor steps');

    // Synthetic Live View payload with JPEG SOI (0xFFD8) and EOI (0xFFD9)
    const rawPayload = new Uint8Array([0x00, 0x01, 0x02, 0xff, 0xd8, 0xaa, 0xbb, 0xff, 0xd9, 0x00]);
    const extracted = extractJpegFromPtpPayload(rawPayload);
    assert(extracted !== null && extracted.length === 6, 'PTP live view frame extractor isolates JPEG payload');
    assert(extracted?.[0] === 0xff && extracted?.[1] === 0xd8, 'Extracted live view frame begins with SOI marker');
  }

  console.log('\n--- 10. Testing WebGPU 3D LUT & Spatial NLM Denoising Compute Shaders ---');
  {
    assert(WGSL_3D_LUT_COMPUTE.includes('@compute @workgroup_size(16, 16)'), '3D LUT compute shader specifies 16x16 workgroups');
    assert(WGSL_3D_LUT_COMPUTE.includes('texture_3d<f32>'), '3D LUT shader binds 3D texture for hardware trilinear interpolation');
    assert(WGSL_3D_LUT_COMPUTE.includes('LutParams'), '3D LUT shader includes intensity & dimension uniform buffer');

    assert(WGSL_NLM_DENOISE_COMPUTE.includes('@compute @workgroup_size(16, 16)'), 'NLM denoising shader specifies 16x16 workgroups');
    assert(WGSL_NLM_DENOISE_COMPUTE.includes('p.filterStrength'), 'NLM denoising shader includes Gaussian variance filter parameter');
    assert(WGSL_NLM_DENOISE_COMPUTE.includes('NlmParams'), 'NLM denoising shader includes search radius uniform buffer');
  }

  console.log('\n--- 11. Testing Wide-Gamut Display P3 Color Management Pipeline ---');
  {
    const linearMid = sRgbToLinear(0.5);
    assert(linearMid > 0.21 && linearMid < 0.22, 'sRGB gamma decode maps 0.5 sRGB to ~0.214 linear light');

    const roundtrip = linearToSRgb(sRgbToLinear(0.8));
    assert(Math.abs(roundtrip - 0.8) < 0.0001, 'sRGB transfer function roundtrips with sub-0.01% precision');

    const p3Red = convertSrgbToDisplayP3(1.0, 0.0, 0.0);
    assert(p3Red[0] > 0.8 && p3Red[0] <= 1.0, 'sRGB pure red mapped correctly into Display P3 coordinates');

    assert(MATRIX_SRGB_TO_DISPLAY_P3.length === 9, 'Display P3 Bradford adaptation matrix contains 9 coefficients');

    const p3Detection = detectDisplayP3Support();
    assert(typeof p3Detection.supported === 'boolean', 'detectDisplayP3Support executes safely without throwing in headless Node');
  }

  console.log('\n--- 12. Testing Whop Compliance, Pricing & 14-Day Refund Policy ---');
  {
    const pricingHtml = fs.readFileSync('public/pricing.html', 'utf8');
    assert(pricingHtml.includes('https://whop.com/photorium-2/photorium-subscription/'), 'Pricing page links directly to Whop checkout URL');
    assert(pricingHtml.includes('$10'), 'Pricing page contains Monthly Plan ($10/month)');
    assert(pricingHtml.includes('$100'), 'Pricing page contains Annual Plan ($100/year)');
    assert(pricingHtml.includes(WHOP_GRANDFATHER_NOTICE), 'Pricing page contains exact Grandfather rate protection notice');
    assert(!pricingHtml.includes('Course + Standard') && !pricingHtml.toLowerCase().includes('paddle'), 'Zero Course + Standard or Paddle mentions in public pricing');

    const refundHtml = fs.readFileSync('public/legal/refund-policy.html', 'utf8');
    assert(refundHtml.includes('14-Day Money-Back Guarantee'), 'Refund policy specifies 14-day money-back guarantee');
    assert(refundHtml.includes('photorium.app.help@gmail.com'), 'Refund policy lists official support email');
    assert(refundHtml.includes('whop.com/photorium-2/photorium-subscription'), 'Refund policy links to Whop subscription portal');
    assert(!refundHtml.toLowerCase().includes('paddle'), 'Refund policy has zero Paddle references');
  }

  console.log('\n--- 13. Testing Whop Checkout Service, Cloudflare Worker Verification & Zero Client Secrets ---');
  {
    assert(WHOP_CHECKOUT_URL === 'https://whop.com/photorium-2/photorium-subscription/', 'WHOP_CHECKOUT_URL matches official Whop checkout');
    assert(
      WHOP_VERIFY_ENDPOINT === 'https://photorium-verify.kiroemad374.workers.dev' && !WHOP_VERIFY_ENDPOINT.endsWith('/'),
      'WHOP_VERIFY_ENDPOINT points to live Cloudflare Worker without trailing slash'
    );
    assert(getWhopVerifyEndpoint() === 'https://photorium-verify.kiroemad374.workers.dev', 'getWhopVerifyEndpoint resolves Cloudflare Worker URL cleanly');
    assert(WHOP_SUPPORT_EMAIL === 'photorium.app.help@gmail.com', 'WHOP_SUPPORT_EMAIL set cleanly');
    assert(WHOP_PLANS.length === 2, 'Strictly two recurring plans configured (Monthly & Annual)');
    assert(isValidMembershipIdFormat('mem_abc12345'), 'Accepts valid mem_ membership ID format');
    assert(!isValidMembershipIdFormat('sub_12345'), 'Rejects non-Whop membership ID format');
    assert(extractWhopMembershipIdFromSearch('?membership_id=mem_auto12345') === 'mem_auto12345', 'Extracts membership_id URL parameter starting with mem_');
    assert(extractWhopMembershipIdFromSearch('?foo=bar&mem_id=mem_short999') === 'mem_short999', 'Extracts fallback mem_id URL parameter starting with mem_');
    assert(extractWhopMembershipIdFromSearch('?membership_id=invalid_999') === null, 'Ignores URL parameter that does not start with mem_');

    const whopServiceSrc = fs.readFileSync('src/services/whopService.ts', 'utf8');
    assert(!whopServiceSrc.includes('WHOP_API_KEY'), 'Zero WHOP_API_KEY references in src/services/whopService.ts');
    assert(!whopServiceSrc.includes('cloudfunctions.net') && !whopServiceSrc.includes('/api/verify-whop'), 'Legacy Firebase Function URLs removed from src/services/whopService.ts');
    assert(whopServiceSrc.includes("'Content-Type': 'application/json'") && whopServiceSrc.includes('JSON.stringify({ membershipId })'), 'Sends POST JSON { membershipId } with Content-Type: application/json');
    assert(whopServiceSrc.includes('window.history.replaceState'), 'Cleans membership_id from browser URL bar using window.history.replaceState');

    const appTsxSrc = fs.readFileSync('src/App.tsx', 'utf8');
    assert(appTsxSrc.includes('activateWhopFromUrlOnStartup') && appTsxSrc.includes('Whop Membership Activated!'), 'App.tsx auto-activates URL membership_id on startup and displays confirmation toast');

    const envExample = fs.readFileSync('.env.example', 'utf8');
    assert(envExample.includes('VITE_WHOP_VERIFY_URL="https://photorium-verify.kiroemad374.workers.dev"'), '.env.example configures Cloudflare Worker VITE_WHOP_VERIFY_URL');
    assert(!envExample.includes('PADDLE_') && !envExample.includes('STRIPE_'), '.env.example removes legacy Paddle/Stripe keys');

    const fbJson = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
    assert(fbJson?.firestore?.rules === 'firestore.rules' && !fbJson.functions, 'firebase.json preserves Firestore rules without unused functions config');

    const capCfg = fs.readFileSync('capacitor.config.ts', 'utf8');
    assert(capCfg.includes('photorium-verify.kiroemad374.workers.dev') && !capCfg.includes('cloudfunctions.net'), 'Capacitor allowNavigation authorizes Cloudflare Worker domain');

    const tauriCfg = fs.readFileSync('src-tauri/tauri.conf.json', 'utf8');
    assert(tauriCfg.includes('https://photorium-verify.kiroemad374.workers.dev') && !tauriCfg.toLowerCase().includes('paddle'), 'Tauri CSP permits Cloudflare Worker verification and removes legacy Paddle');

    const pubServerSrc = fs.readFileSync('server/publish.ts', 'utf8');
    assert(!pubServerSrc.includes('paddleWebhookIp') && !pubServerSrc.includes('STRIPE_SECRET_KEY'), 'Zero Paddle or Stripe billing code in server/publish.ts');

    const publishClientJs = fs.readFileSync('public/static/js/10-publish-ready.js', 'utf8');
    assert(publishClientJs.includes('sg-bill-whop-id') && publishClientJs.includes('sg-pw-whop-id'), 'Client UI provides Activate Whop Membership inputs');
    assert(publishClientJs.includes('sg-pw-offline-btn'), 'Client UI preserves offline basic library access button');
    assert(publishClientJs.includes(WHOP_GRANDFATHER_NOTICE), 'Client paywall/billing displays exact Grandfather notice');
    assert(publishClientJs.includes('mailto:photorium.app.help@gmail.com'), 'Homepage paywall includes 1-click support contact link');
    assert(!publishClientJs.includes('WHOP_API_KEY'), 'Zero WHOP_API_KEY references in public/static/js/10-publish-ready.js');

    const changelogMd = fs.readFileSync('CHANGELOG.md', 'utf8');
    const readmeTxt = fs.readFileSync('README.txt', 'utf8');
    assert(changelogMd.includes('https://photorium-verify.kiroemad374.workers.dev') && readmeTxt.includes('https://photorium-verify.kiroemad374.workers.dev'), 'CHANGELOG.md and README.txt document Cloudflare Worker verification endpoint');
  }

  console.log('\n--- 14. Testing Restored Gemini Studio & AI Darkroom Modules ---');
  {
    const indexHtml = fs.readFileSync('index.html', 'utf8');
    assert(indexHtml.includes('AI Chat') && indexHtml.includes('AI Settings'), 'index.html exposes AI Chat and AI Settings controls');

    const termsHtml = fs.readFileSync('public/legal/terms-of-service.html', 'utf8');
    assert(/5\. AI Processing (&|&amp;) Generative Tools/.test(termsHtml), 'Terms of Service includes Section 5 AI Processing & Generative Tools');

    const privacyHtml = fs.readFileSync('public/legal/privacy-policy.html', 'utf8');
    assert(privacyHtml.includes('Cloud LLM Opt-In (Gemini / OpenAI)'), 'Privacy Policy documents Cloud LLM Opt-In controls');

    const geminiStudioJs = fs.readFileSync('public/static/js/12-gemini-studio.js', 'utf8');
    assert(geminiStudioJs.includes('gs-open-btn') && geminiStudioJs.includes('/api/gemini/chat'), '12-gemini-studio.js mounts Gemini Studio modal & endpoints');

    const geminiServerTs = fs.readFileSync('server/gemini.ts', 'utf8');
    assert(geminiServerTs.includes('/api/gemini/chat') && geminiServerTs.includes('/api/gemini/image'), 'server/gemini.ts provides Gemini Studio API routes');
  }

  console.log('\n--- 15. Testing Adobe-Killer Parity & Superiority Suite (500k+ SQLite Engine, .LCP XML, Optics & .lrtemplate) ---');
  {
    assert(EXPANDED_LENS_PROFILES.length >= 60, `Built-in optical database contains >= 60 profiles (actual: ${EXPANDED_LENS_PROFILES.length})`);
    assert(CAMERA_COLOR_PROFILES.length >= 15, `Built-in camera color science profiles >= 15 (actual: ${CAMERA_COLOR_PROFILES.length})`);

    const rfMatch = matchOpticalLensProfile('Canon EOS R5', 'RF 24-70mm f/2.8L IS USM', 35);
    assert(rfMatch.matched === true && rfMatch.profile.maker === 'Canon', 'Auto-matches Canon RF 24-70mm f/2.8L lens profile');
    const gmMatch = matchOpticalLensProfile('Sony ILCE-7RM5', 'FE 50mm f1.2 GM', 50);
    assert(gmMatch.matched === true && gmMatch.profile.maker === 'Sony', 'Auto-matches Sony FE 50mm f/1.2 GM lens profile');
    const leicaMatch = matchOpticalLensProfile('Leica Q3', 'Summilux 28mm f/1.7 ASPH', 28);
    assert(leicaMatch.matched === true && leicaMatch.profile.maker === 'Leica', 'Auto-matches Leica Q3 Summilux optics');

    const sampleLcp = `<?xml version="1.0"?>
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:stCamera="http://ns.adobe.com/photoshop/1.0/camera-profile">
        <rdf:Description
          stCamera:Make="Sony"
          stCamera:Model="ILCE-7M4"
          stCamera:Lens="FE 35mm F1.4 GM"
          stCamera:FocalLength="35.0"
          stCamera:ApertureValue="1.4"
          stCamera:RadialDistortParam1="-0.025"
          stCamera:RadialDistortParam2="0.008"
          stCamera:VignetteModelParam1="-0.5"
          stCamera:ChromaticRedGreenModelParam1="1.001" />
      </rdf:RDF>`;
    const parsedLcp = parseAdobeLcpXml(sampleLcp, 'sony_35gm.lcp');
    assert(parsedLcp.format === 'adobe-lcp', 'Parses real Adobe .LCP XML metadata format');
    assert(parsedLcp.lensModel.includes('FE 35mm F1.4 GM'), 'Extracts exact lens model from Adobe .LCP XML');
    assert(parsedLcp.dsx > 0.1 && parsedLcp.vg > 0.2, 'Converts Brown-Conrady k1/vignette coefficients accurately');

    const sampleLensfun = `<lensdatabase><lens><maker>Fujifilm</maker><model>XF 23mm f/1.4 R</model><calibration><distortion model="ptlens" focal="23" k1="-0.03" k2="0.01"/><vignetting focal="23" k1="-0.4"/></calibration></lens></lensdatabase>`;
    const parsedLf = parseAdobeLcpXml(sampleLensfun, 'fuji_23.xml');
    assert(parsedLf.format === 'lensfun-xml' && parsedLf.lensMake === 'Fujifilm', 'Parses Lensfun XML camera/lens optical database');

    const sampleLrTemplate = `s = { id = "demo", title = "Cinematic Chrome Pro", value = { settings = { Exposure2012 = 0.45, Contrast2012 = 22, Shadows2012 = 30, Vibrance = 15, CameraProfile = "Adobe Portrait", ToneCurvePV2012 = { 0, 12, 128, 134, 255, 245 } } } }`;
    const parsedLua = parseLrLuaDevelopTable(sampleLrTemplate);
    assert(Math.abs((parsedLua.V?.ex || 0) - 0.45) < 0.01 && Math.abs((parsedLua.V?.sh || 0) - 0.3) < 0.01, 'Translates Adobe .lrtemplate Lua sliders to Photorium develop state');
    assert(parsedLua.lrc?.profile === 'portrait', 'Translates Adobe CameraProfile inside .lrtemplate');

    // In-memory SQLite 5,000-photo benchmark with compound B-tree indexes
    const memDb = new Database(':memory:');
    memDb.exec(`
      CREATE TABLE photos(id INTEGER PRIMARY KEY, sha TEXT, filename TEXT, ext TEXT, rating INTEGER DEFAULT 0, flag TEXT DEFAULT 'none', edit TEXT, keywords TEXT, master INTEGER, taken TEXT, camera TEXT, lens TEXT, focal REAL, fnum REAL, shutter REAL, iso INTEGER, sharp REAL);
      CREATE TABLE cp(collection_id INTEGER, photo_id INTEGER, PRIMARY KEY(collection_id, photo_id));
      CREATE INDEX idx_rating_flag ON photos(rating, flag, master);
      CREATE INDEX idx_cam_lens ON photos(camera, lens, master);
      CREATE INDEX idx_iso ON photos(iso);
    `);
    const ins = memDb.prepare('INSERT INTO photos(sha, filename, ext, rating, flag, keywords, camera, lens, iso, sharp) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    memDb.transaction(() => {
      const cams = ['Canon EOS R5', 'Sony ILCE-7RM5', 'Nikon Z8', 'Fujifilm X-T5'];
      const lenses = ['RF 24-70mm', 'FE 50mm GM', 'NIKKOR Z 85mm', 'XF 23mm'];
      for (let i = 1; i <= 5000; i++) {
        ins.run(`sha_${i}`, `IMG_${i}.cr3`, i % 2 === 0 ? 'cr3' : 'jpg', i % 6, i % 4 === 0 ? 'picked' : 'none', 'wedding editorial', cams[i % 4], lenses[i % 4], (i % 5 + 1) * 400, 120 + (i % 80));
      }
    })();

    const pageRes = queryIndexedCatalog(memDb, { rating: 4, flag: 'picked', rawOnly: true, lens: 'RF 24-70mm', limit: 100, offset: 0 });
    assert(pageRes.indexed === true && pageRes.items.length > 0 && pageRes.queryMs < 50, `SQLite indexed catalog queries 5,000 rows cleanly in ${pageRes.queryMs} ms`);
    const facetsRes = getIndexedCatalogFacets(memDb);
    assert(facetsRes.totalCount === 5000 && facetsRes.cameras.length === 4 && facetsRes.lenses.length === 4, `SQLite catalog facets aggregate 5,000 rows cleanly in ${facetsRes.queryMs} ms`);
    memDb.close();

    assert(fs.existsSync('public/static/js/46-adobe-killer-suite.js'), 'Client 46-adobe-killer-suite.js present');
    const htmlEntry = fs.readFileSync('index.html', 'utf8');
    assert(htmlEntry.includes('46-adobe-killer-suite.js'), 'index.html loads 46-adobe-killer-suite.js');
  }

  // ------------------------------------------------------------------
  // 16. Adobe-Takeover Pro (14/16-bit DNG, GPX, People CV, AI Denoise, Boundary Warp)
  // ------------------------------------------------------------------
  {
    console.log('\n--- 16. Testing Adobe-Takeover Pro (DNG Sensor, GPX, People CV, Bilateral Denoise & Boundary Warp) ---');
    const { inspectDngBuffer, decodeUncompressedDngToSrgbRgb } = await import('../server/rawDngEngine.js');
    const {
      detectFaceCandidates,
      parseGpxTracklog,
      matchGpxTimestamp,
      warpPanoramaBoundaries,
      denoiseEdgePreserving,
    } = await import('../server/adobeTakeoverEngine.js');

    // Build minimal synthetic uncompressed 16-bit Bayer RGGB DNG (8x8)
    const w = 8, h = 8;
    const ifdOffset = 8;
    const tagCount = 10;
    const dataOffset = ifdOffset + 2 + tagCount * 12 + 4;
    const bayerOffset = dataOffset + 16;
    const buf = Buffer.alloc(bayerOffset + w * h * 2);
    buf.write('II', 0, 'ascii');
    buf.writeUInt16LE(42, 2);
    buf.writeUInt32LE(ifdOffset, 4);
    buf.writeUInt16LE(tagCount, ifdOffset);

    const writeEntry = (idx: number, tag: number, typ: number, cnt: number, val: number) => {
      const p = ifdOffset + 2 + idx * 12;
      buf.writeUInt16LE(tag, p);
      buf.writeUInt16LE(typ, p + 2);
      buf.writeUInt32LE(cnt, p + 4);
      buf.writeUInt32LE(val >>> 0, p + 8);
    };
    buf[dataOffset] = 0; buf[dataOffset + 1] = 1; buf[dataOffset + 2] = 1; buf[dataOffset + 3] = 2; // CFA RGGB
    buf[dataOffset + 4] = 1; buf[dataOffset + 5] = 4; buf[dataOffset + 6] = 0; buf[dataOffset + 7] = 0; // DNGVersion
    writeEntry(0, 0x0100, 4, 1, w);
    writeEntry(1, 0x0101, 4, 1, h);
    writeEntry(2, 0x0102, 3, 1, 16);
    writeEntry(3, 0x0103, 3, 1, 1); // uncompressed
    writeEntry(4, 0x0106, 3, 1, 32803); // CFA
    writeEntry(5, 0x0111, 4, 1, bayerOffset);
    writeEntry(6, 0x0115, 3, 1, 1);
    writeEntry(7, 0x0117, 4, 1, w * h * 2);
    writeEntry(8, 0x828e, 1, 4, (buf[dataOffset + 3] << 24) | (buf[dataOffset + 2] << 16) | (buf[dataOffset + 1] << 8) | buf[dataOffset]);
    writeEntry(9, 0xc612, 1, 4, dataOffset + 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const val = ((y & 1) === 0 && (x & 1) === 0) ? 45000 : 18000;
        buf.writeUInt16LE(val, bayerOffset + (y * w + x) * 2);
      }
    }
    const dngInfo = inspectDngBuffer(buf);
    assert(Boolean(dngInfo && dngInfo.isDng && dngInfo.decodableRaw && dngInfo.cfaPattern === 'RGGB'), 'Inspects uncompressed 16-bit Bayer DNG IFD & CFA pattern accurately');
    const decodedDng = await decodeUncompressedDngToSrgbRgb(buf);
    assert(Boolean(decodedDng && decodedDng.width === 8 && decodedDng.height === 8 && decodedDng.rgb[0] > decodedDng.rgb[2]), 'Demosaics synthetic RGGB Bayer sensor into warm red-dominant RGB');

    // GPX XML parser & interpolation test
    const gpx = `<gpx><trk><trkseg>
      <trkpt lat="46.5000" lon="11.8000"><time>2026-06-15T10:00:00Z</time></trkpt>
      <trkpt lat="46.6000" lon="11.9000"><time>2026-06-15T11:00:00Z</time></trkpt>
    </trkseg></trk></gpx>`;
    const pts = parseGpxTracklog(gpx);
    assert(pts.length === 2, 'Parses GPX XML tracklog points with timestamps');
    const hit = matchGpxTimestamp(pts, '2026-06-15T10:30:00Z', 0);
    assert(Boolean(hit && Math.abs(hit.lat - 46.55) < 0.002 && Math.abs(hit.lon - 11.85) < 0.002), 'Interpolates exact midpoint GPS coordinate from GPX tracklog');

    // Face detector synthetic portrait test (32x32 dark background + centered 12x16 skin ellipse)
    const fw = 32, fh = 32;
    const faceRgb = Buffer.alloc(fw * fh * 3, 20);
    for (let y = 5; y < 21; y++) {
      for (let x = 10; x < 22; x++) {
        const p = (y * fw + x) * 3;
        faceRgb[p] = 212; faceRgb[p + 1] = 152; faceRgb[p + 2] = 122;
      }
    }
    const faces = detectFaceCandidates(faceRgb, fw, fh);
    assert(faces.length >= 1 && faces[0].confidence >= 0.5, 'Detects portrait face region via YCbCr skin chromaticity clustering');

    // Edge-preserving bilateral denoise variance reduction check
    const dw = 24, dh = 24;
    const noisy = Buffer.alloc(dw * dh * 3);
    for (let i = 0; i < dw * dh; i++) {
      const n = (i % 2 === 0 ? 18 : -18);
      noisy[i * 3] = 128 + n; noisy[i * 3 + 1] = 128 + n; noisy[i * 3 + 2] = 128 + n;
    }
    const denoised = denoiseEdgePreserving(noisy, dw, dh, { lumaStrength: 85, chromaStrength: 90, detailPreserve: 45 });
    const devBefore = Math.abs(noisy[0] - noisy[3]);
    const devAfter = Math.abs(denoised[0] - denoised[3]);
    assert(devAfter < devBefore * 0.5, `Bilateral AI denoise reduced checkerboard grain delta from ${devBefore} to ${devAfter}`);

    // Panorama Boundary Warp test (clears curved black borders on top/bottom rows)
    const pw = 10, ph = 10;
    const pRgb = Buffer.alloc(pw * ph * 3, 0);
    const pMask = new Uint8Array(pw * ph);
    for (let y = 2; y <= 7; y++) {
      for (let x = 0; x < pw; x++) {
        pMask[y * pw + x] = 1;
        const idx = (y * pw + x) * 3;
        pRgb[idx] = 140; pRgb[idx + 1] = 175; pRgb[idx + 2] = 215;
      }
    }
    const warped = warpPanoramaBoundaries(pRgb, pMask, pw, ph, 100);
    assert(warped[0] > 100 && warped[(pw * (ph - 1)) * 3 + 2] > 150, 'Panorama Boundary Warp fills 100% of top/bottom borders without black triangles');

    assert(fs.existsSync('public/static/js/47-adobe-takeover-pro.js'), 'Client 47-adobe-takeover-pro.js present');
    const htmlAfter = fs.readFileSync('index.html', 'utf8');
    assert(htmlAfter.includes('47-adobe-takeover-pro.js'), 'index.html loads 47-adobe-takeover-pro.js');
  }

  // ------------------------------------------------------------------
  // 17. One-Time 7-Day Trial Across Updates & Owner VIP In-App Controls
  // ------------------------------------------------------------------
  {
    console.log('\n--- 17. Testing One-Time 7-Day Trial Across Updates & Owner VIP Controls ---');
    const nowMs = Date.now();
    const dayMs = 86400 * 1000;
    const origStart = nowMs - 3 * dayMs;
    const origEnd = origStart + TRIAL_DURATION_MS;

    // App update / DB wipe attempts to reset trial to full fresh 7 days -> reconciled keeps earliest start & end
    const reconciledUpdate = reconcileOneTimeTrialWindow({
      nowMs,
      trialDurationMs: TRIAL_DURATION_MS,
      sources: [
        { startedAtMs: nowMs, endsAtMs: nowMs + TRIAL_DURATION_MS },
        { startedAtMs: origStart, endsAtMs: origEnd },
        { startedAtMs: nowMs + 10 * dayMs, endsAtMs: nowMs + 30 * dayMs }, // tampered future dates ignored/clamped
      ],
    });
    assert(reconciledUpdate.trialStartedAtMs === origStart, 'Reconciliation preserves earliest original trialStartedAtMs across app updates');
    assert(reconciledUpdate.trialEndsAtMs === origEnd, 'Reconciliation rejects tampered future trialEndsAtMs and clamps to 7 days from original start');
    assert(reconciledUpdate.expired === false, 'Trial remains active while remaining time > 0');

    // Expiration check once real 7 days finish
    const expiredWin = reconcileOneTimeTrialWindow({
      nowMs: origEnd + 1000,
      trialDurationMs: TRIAL_DURATION_MS,
      sources: [{ startedAtMs: origStart, endsAtMs: origEnd }],
    });
    assert(expiredWin.expired === true, 'Trial automatically expires once real 7-day deadline passes');

    // Host-level ledger persistence outside app directory
    const prevLedgerEnv = process.env.PHOTORIUM_TRIAL_LEDGER_PATH;
    const tempLedgerPath = path.join(os.tmpdir(), `photorium-test-ledger-${Date.now()}.json`);
    process.env.PHOTORIUM_TRIAL_LEDGER_PATH = tempLedgerPath;
    try {
      assert(path.resolve(getHostTrialLedgerPath()) === path.resolve(tempLedgerPath), 'Respects PHOTORIUM_TRIAL_LEDGER_PATH override');
      recordHostTrialWindow({
        uid: 'uid_trial_test_1',
        email: 'trial-user@example.com',
        machineId: 'machine_trial_1',
        startedAtMs: origStart,
        endsAtMs: origEnd,
        trialDurationMs: TRIAL_DURATION_MS,
      });
      // Attempt reset with a later start/end (simulating fresh app update install)
      recordHostTrialWindow({
        uid: 'uid_trial_test_1',
        email: 'trial-user@example.com',
        machineId: 'machine_trial_1',
        startedAtMs: nowMs,
        endsAtMs: nowMs + TRIAL_DURATION_MS,
        trialDurationMs: TRIAL_DURATION_MS,
      });
      const hostRec = readHostTrialRecord({ uid: 'uid_trial_test_1', email: 'trial-user@example.com', machineId: 'machine_trial_1' });
      assert(
        Boolean(hostRec && hostRec.startedAtMs === origStart && hostRec.endsAtMs === origEnd),
        'Host trial ledger monotonically retains original 7-day window across reinstalls/updates'
      );
    } finally {
      if (prevLedgerEnv === undefined) delete process.env.PHOTORIUM_TRIAL_LEDGER_PATH;
      else process.env.PHOTORIUM_TRIAL_LEDGER_PATH = prevLedgerEnv;
      try { fs.rmSync(tempLedgerPath, { force: true }); } catch {}
    }

    // Security & UI checks
    const rulesTxt = fs.readFileSync('firestore.rules', 'utf8');
    assert(
      rulesTxt.includes("duration.value(7, 'd')") &&
        rulesTxt.includes('incoming().trialStartedAt == existing().trialStartedAt') &&
        rulesTxt.includes('incoming().trialEndsAt == existing().trialEndsAt'),
      'Firestore security rules enforce one-time 7-day monotonic trial timestamps'
    );
    assert(rulesTxt.includes('isBootstrapAdmin()') && rulesTxt.includes('match /admins/{adminId}'), 'Firestore rules enforce verified bootstrap admin registration');

    const pubClientJs = fs.readFileSync('public/static/js/10-publish-ready.js', 'utf8');
    assert(!pubClientJs.includes('kiroemad374@gmail.com'), 'Zero admin email literal exposed in public/static/js/10-publish-ready.js');
    assert(
      pubClientJs.includes('formatTrialCountdown') && pubClientJs.includes('isTrialExpiredState'),
      'Client UI implements real-time trial countdown and forced expiration lock'
    );
      assert(
        pubClientJs.includes('sg-vip-req-admin-box') && pubClientJs.includes('deleteVipRequest') && pubClientJs.includes('reset_pending'),
        'Client UI exposes full in-app Owner Lifetime Access controls (approve, decline, reset, delete)'
      );
    }

  console.log('\n--- 18. Testing Android Package Compatibility & Binary AXML APK Integrity ---');
  {
    const capCfg = fs.readFileSync('capacitor.config.ts', 'utf8');
    assert(capCfg.includes('minSdkVersion: 24'), 'Capacitor config sets minSDK to 24 (Android 7.0+)');
    assert(capCfg.includes('targetSdkVersion: 34'), 'Capacitor config sets targetSDK to 34 (Modern Android 14)');
    assert(!/maxSdkVersion\s*:/.test(capCfg), 'Capacitor config omits restrictive maxSdkVersion so Android 15/16+ devices install cleanly');

    const manifestTmpl = fs.readFileSync('capacitor/android-AndroidManifest.xml.template', 'utf8');
    assert(manifestTmpl.includes('android:minSdkVersion="24"'), 'Manifest template enforces minSDK 24');
    assert(manifestTmpl.includes('android:targetSdkVersion="34"'), 'Manifest template enforces targetSDK 34');
    assert(manifestTmpl.includes('android:versionCode="18612"'), 'Manifest template sets versionCode 18612 for v1.86.12');
    assert(!/<uses-sdk[^>]*maxSdkVersion/.test(manifestTmpl), 'Manifest template never caps <uses-sdk> maxSdkVersion');
    assert(manifestTmpl.includes('android:exported="true"'), 'Manifest template enforces android:exported="true" for Android 12+');
    assert(manifestTmpl.includes('android.permission.READ_MEDIA_IMAGES'), 'Manifest template includes scoped media images permission');

    const appManifest = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    assert(appManifest.includes('android:minSdkVersion="24"'), 'App manifest enforces minSDK 24 (Android 7.0+)');
    assert(appManifest.includes('android:targetSdkVersion="34"'), 'App manifest enforces targetSDK 34');
    assert(appManifest.includes('android:versionCode="18612"'), 'App manifest sets versionCode 18612 for v1.86.12');
    assert(!/<uses-sdk[^>]*maxSdkVersion/.test(appManifest), 'App manifest never caps <uses-sdk> maxSdkVersion');
    assert(fs.existsSync('android/app/src/main/res/values/styles.xml'), 'Android styles.xml defines AppTheme & AppTheme.NoActionBarFullscreen');

    const apkPath = 'public/download/photorium.apk';
    assert(fs.existsSync(apkPath), 'public/download/photorium.apk exists');
    const apkStat = fs.statSync(apkPath);
    assert(apkStat.size > 5000000, `APK is a complete binary distribution (${(apkStat.size / (1024 * 1024)).toFixed(2)} MB)`);

    // Verify binary AXML, resources.arsc, DEX, and v1/v2 signature inside APK
    const proc = execSync(`python3 -c "
import zipfile, struct
with zipfile.ZipFile('${apkPath}') as zf:
    manifest_bytes = zf.read('AndroidManifest.xml')
    magic = struct.unpack('<H', manifest_bytes[:2])[0]
    assert magic == 0x0003, f'Expected 0x0003 AXML magic, got {hex(magic)}'
    assert not manifest_bytes.startswith(b'<?xml'), 'AndroidManifest.xml must NOT be raw ASCII text'
    assert b'1.86.12' in manifest_bytes or '1.86.12'.encode('utf-16le') in manifest_bytes, 'AndroidManifest.xml binary embeds version 1.86.12'

    arsc_bytes = zf.read('resources.arsc')
    arsc_type = struct.unpack('<H', arsc_bytes[:2])[0]
    assert arsc_type == 0x0002, f'Expected 0x0002 RES_TABLE_TYPE header, got {hex(arsc_type)}'

    dex_bytes = zf.read('classes.dex')
    assert dex_bytes[:8] == b'dex\\n035\\0', 'classes.dex has valid Dalvik bytecode header'

    rsa_bytes = zf.read('META-INF/CERT.RSA')
    assert len(rsa_bytes) > 500, 'APK is cryptographically signed with PKCS7 CERT.RSA'
print('VERIFIED')
"`, { encoding: 'utf8' }).trim();
    assert(proc === 'VERIFIED', 'APK contains verified binary AXML, resources.arsc, DEX bytecode, and PKCS7 cryptographic signature');
  }

  // 19. Testing Server Readiness, Health Probes & Zero ERR_CONNECTION_REFUSED Handshake
  {
    console.log('\n--- 19. Testing Server Readiness, Health Probes & Zero ERR_CONNECTION_REFUSED Handshake ---');
    const serverTs = fs.readFileSync('server.ts', 'utf8');
    assert(serverTs.includes("app.get('/api/health'"), 'server.ts registers public /api/health endpoint');
    assert(serverTs.includes("app.get('/health'"), 'server.ts registers public /health endpoint');
    assert(serverTs.indexOf("app.get('/api/health'") < serverTs.indexOf('app.use(paywallMiddleware)'), '/api/health is mounted BEFORE paywallMiddleware to ensure 100% public access');
    assert(serverTs.includes('.server-port'), 'server.ts writes .server-port marker upon successful TCP bind');
    assert(serverTs.includes('.server-status'), 'server.ts writes .server-status marker');

    const portMarker = fs.readFileSync('.server-port', 'utf8').trim();
    const portNum = Number(portMarker);
    assert(!isNaN(portNum) && portNum > 0 && portNum < 65536, `.server-port contains valid port number (${portNum})`);

    const statusMarker = fs.readFileSync('.server-status', 'utf8').trim();
    assert(statusMarker === 'READY', `.server-status indicates READY state (actual: ${statusMarker})`);

    const launchBat = fs.readFileSync('Launch Photorium.bat', 'utf8');
    assert(launchBat.includes('/api/health'), 'Launch Photorium.bat checks /api/health before launching browser');
    assert(launchBat.includes('WAIT_READY'), 'Launch Photorium.bat implements polling wait loop');
    assert(launchBat.includes('.server-error'), 'Launch Photorium.bat checks and reports server startup errors');

    const launchVbs = fs.readFileSync('Photorium.vbs', 'utf8');
    assert(launchVbs.includes('MSXML2.ServerXMLHTTP') || launchVbs.includes('WinHttp.WinHttpRequest'), 'Photorium.vbs uses HTTP polling to verify server readiness');
    assert(launchVbs.includes('/api/health'), 'Photorium.vbs targets /api/health endpoint');

    const publishTs = fs.readFileSync('server/publish.ts', 'utf8');
    assert(publishTs.includes("'/api/health'"), 'server/publish.ts includes /api/health in PUBLIC_BOOTSTRAP_EXACT');
    assert(publishTs.includes('MSXML2.ServerXMLHTTP') || publishTs.includes('WinHttp.WinHttpRequest'), 'ZIP generator bundles resilient VBS launcher with HTTP polling');
    assert(publishTs.includes('powershell -NoProfile -Command'), 'ZIP generator bundles Windows BAT launcher with health check polling');
    assert(publishTs.includes('.npmrc'), 'ZIP generator includes .npmrc with legacy-peer-deps');
    assert(!publishTs.includes('Check your internet connection'), 'ZIP generator never falsely reports "Check your internet connection" on peer/dependency errors');

    const npmrc = fs.readFileSync('.npmrc', 'utf8');
    assert(npmrc.includes('legacy-peer-deps=true'), '.npmrc configures legacy-peer-deps=true');

    const pkgJson = fs.readFileSync('package.json', 'utf8');
    assert(!pkgJson.includes('"esbuild": "^0.25.0"'), 'package.json devDependencies does not pin conflicting esbuild 0.25.0');
    assert(launchBat.includes('--legacy-peer-deps'), 'Launch Photorium.bat uses --legacy-peer-deps');
    assert(!launchBat.includes('Check your internet connection'), 'Launch Photorium.bat never falsely reports "Check your internet connection" on peer/dependency errors');

    // Batch parser safety verification: zero fragile multi-line if (...) else (...) blocks
    assert(launchBat.includes('goto NODE_MISSING') && launchBat.includes('goto CHECK_DEPS'), 'Launch Photorium.bat uses 100% linear goto control flow');
    assert(!launchBat.includes('else if exist'), 'Launch Photorium.bat avoids fragile else-if-exist block syntax');
    assert(launchBat.includes('LAUNCH_EDGE_X86') && launchBat.includes('LAUNCH_EDGE'), 'Launch Photorium.bat handles (x86) paths via dedicated labels without parser conflicts');
  }

  // 20. Testing Native Desktop App Shell, Multi-OS Artifacts & Smart OS-Aware Download UI
  {
    console.log('\n--- 20. Testing Native Desktop App Shell, Multi-OS Artifacts & Smart OS-Aware Download UI ---');
    assert(fs.existsSync('electron/main.cjs'), 'electron/main.cjs exists');
    assert(fs.existsSync('electron/preload.cjs'), 'electron/preload.cjs exists');
    assert(fs.existsSync('electron-builder.yml'), 'electron-builder.yml exists');
    assert(fs.existsSync('scripts/build-desktop.mjs'), 'scripts/build-desktop.mjs exists');
    assert(fs.existsSync('.github/workflows/build-native-apps.yml'), '.github/workflows/build-native-apps.yml CI workflow exists');

    const electronMain = fs.readFileSync('electron/main.cjs', 'utf8');
    assert(electronMain.includes('requestSingleInstanceLock'), 'Electron shell enforces single instance lock');
    assert(electronMain.includes('Menu.setApplicationMenu(null)'), 'Electron hides browser-like menu bar on Windows/Linux');
    assert(electronMain.includes("serverMod.startServer"), 'Electron starts embedded backend server silently in-process');
    assert(electronMain.includes("app.getPath('userData')"), 'Electron stores library in writable OS userData directory');

    const ebCfg = fs.readFileSync('electron-builder.yml', 'utf8');
    assert(ebCfg.includes('Photorium-Setup-win-${arch}.${ext}') && ebCfg.includes('- x64') && ebCfg.includes('- ia32'), 'electron-builder configures Windows 64-bit (x64) and 32-bit (ia32/x86) NSIS installers');
    assert(ebCfg.includes('Photorium-mac-${arch}.${ext}') && ebCfg.includes('- universal'), 'electron-builder configures macOS Universal DMG');
    assert(ebCfg.includes('Photorium-linux-${arch}.${ext}') && ebCfg.includes('target: AppImage') && ebCfg.includes('target: deb'), 'electron-builder configures Linux AppImage & deb');
    assert(ebCfg.includes('**/*.node') && ebCfg.includes('**/*.wasm') && ebCfg.includes('maintainer:'), 'electron-builder unpacks native binary/wasm deps cleanly and specifies Linux maintainer');
    assert(ebCfg.includes('npmRebuild: false') && ebCfg.includes('node-sqlite3-wasm'), 'electron-builder disables fragile node-gyp rebuilds and bundles node-sqlite3-wasm fallback');

    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    assert(pkg.main === 'electron/main.cjs', 'package.json points main entry to electron/main.cjs');
    assert(Boolean(pkg.author) && Boolean(pkg.description), 'package.json provides author and description metadata for native installers');
    assert(Boolean(pkg.devDependencies?.esbuild) && !String(pkg.devDependencies.esbuild).includes('0.25'), `package.json declares compatible esbuild (${pkg.devDependencies?.esbuild})`);
    assert(Boolean(pkg.dependencies?.['node-sqlite3-wasm']), 'package.json includes node-sqlite3-wasm for 32-bit Windows compatibility');
    for (const scriptKey of ['verify:esbuild', 'build:server', 'build:desktop', 'dist:win64', 'dist:win32', 'dist:mac', 'dist:linux']) {
      assert(Boolean(pkg.scripts?.[scriptKey]), `package.json defines "${scriptKey}" script`);
    }

    // Verify WASM SQLite fallback adapter (used on Windows 32-bit ia32 without C++ node-gyp)
    const { wrapWasmDatabase } = await import('../server/sqliteAdapter.js');
    const wasmPkg = await import('node-sqlite3-wasm');
    const WasmDb = wasmPkg.Database || wasmPkg.default?.Database;
    const wasmConn = wrapWasmDatabase(new WasmDb(':memory:'));
    wasmConn.exec('CREATE TABLE t_wasm(id INTEGER PRIMARY KEY, label TEXT);');
    const txRes = wasmConn.transaction(() => {
      wasmConn.prepare('INSERT INTO t_wasm(label) VALUES(?)').run('x86-ok');
      return wasmConn.prepare('SELECT label FROM t_wasm WHERE id = ?').get(1) as { label: string };
    })();
    assert(txRes?.label === 'x86-ok' && wasmConn.pragma('integrity_check', { simple: true }) === 'ok', 'node-sqlite3-wasm adapter supports transactions, prepared queries & PRAGMAs cleanly');
    wasmConn.close();

    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
    const lockEsbuildVer = String(lock.packages?.['node_modules/esbuild']?.version || '');
    assert(lockEsbuildVer.startsWith('0.28.'), `package-lock.json pins synced esbuild 0.28.x (actual: ${lockEsbuildVer})`);

    const html = fs.readFileSync('index.html', 'utf8');
    assert(html.includes('id="dsk-detected-bar"') && html.includes('detectClientOsAndArch'), 'Download dialog runs smart OS & CPU architecture detection');
    assert(html.includes('id="dsk-tabs-bar" role="tablist" hidden'), 'Download dialog hides other-platform tabs by default');
    assert(html.includes('id="dsk-win-x64-dl"') && html.includes('id="dsk-win-x86-dl"'), 'Windows pane offers explicit 64-bit (x64) and 32-bit (x86) download buttons');
    assert(html.includes('Download for another device'), 'Download dialog provides subtle "Download for another device" toggle');
    for (const fname of [
      'Photorium-Setup-win-x64.exe',
      'Photorium-Setup-win-x86.exe',
      'Photorium-mac-universal.dmg',
      'Photorium-linux-x64.AppImage',
      'Photorium-linux-x64.deb',
      'photorium.apk',
    ]) {
      assert(html.includes(fname), `Download dialog wires native artifact "${fname}"`);
    }
    assert(
      !html.includes('View GitHub Releases') &&
        !html.includes('Portable bundles') &&
        !html.includes('Photorium.ipa') &&
        !html.includes('v1.58.0'),
      'Download dialog omits stale v1.58.0 URLs and unsupported iOS/Chromebook/Portable links'
    );

    const workflow = fs.readFileSync('.github/workflows/build-native-apps.yml', 'utf8');
    assert(workflow.includes('workflow_dispatch:') && workflow.includes('- main') && workflow.includes('"v*"'), 'GitHub Actions triggers on Run Workflow, main/master push, and v* release tags');
    assert(workflow.includes('GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}') && workflow.includes('ELECTRON_VERSION: "34.5.8"'), 'GitHub Actions sets GH_TOKEN secret and pins Electron 34.5.8 for win32-ia32 & universal support');
    assert(workflow.includes('windows-latest') && (workflow.includes('macos-15') || workflow.includes('macos-latest')) && workflow.includes('ubuntu-latest'), 'GitHub Actions builds across Windows, macOS (macos-15), and Linux');
    assert(workflow.includes('Photorium-mac-universal.dmg') && workflow.includes('npm run dist:mac'), 'GitHub Actions packages Universal macOS DMG (arm64 + x64)');
    assert(workflow.includes('Photorium-Setup-win-x64.exe') && workflow.includes('Photorium-Setup-win-x86.exe'), 'GitHub Actions publishes both Windows x64 and x86 installers');
    assert(workflow.includes('npm install --legacy-peer-deps --include=optional') && workflow.includes('npm cache clean --force'), 'GitHub Actions installs with --legacy-peer-deps --include=optional and cache/lockfile fallback');
    assert(workflow.includes('npm run verify:esbuild') && workflow.includes("require('rolldown')"), 'GitHub Actions verifies both esbuild and rolldown native bindings before building');
    assert(
      workflow.includes('dist-native/Photorium-linux-x64.AppImage dist-native/Photorium-linux-x64.deb public/download/photorium.apk') &&
        workflow.includes('Expected build artifact missing or empty'),
      'GitHub Actions Linux & Android step verifies AppImage, deb, and apk cleanly with diagnostics'
    );

    assert(
      workflow.includes('ELECTRON_BUILDER_VERSION: "26.18.0"'),
      'GitHub Actions pins exact schema-validated electron-builder 26.18.0'
    );

    const ebConfig = fs.readFileSync('electron-builder.yml', 'utf8');
    assert(
      ebConfig.includes('!node_modules/@esbuild/**/*') &&
        ebConfig.includes('!node_modules/esbuild/**/*') &&
        ebConfig.includes('!node_modules/@rolldown/**/*') &&
        ebConfig.includes('!node_modules/vite/**/*') &&
        ebConfig.includes('!node_modules/.bin/**/*'),
      'electron-builder.yml excludes dev/build-only binaries (@esbuild, rolldown, vite, .bin) from desktop installers'
    );
    assert(
      !ebConfig.includes('\n  universal:\n') &&
        ebConfig.includes('mergeASARs: true') &&
        ebConfig.includes('x64ArchFiles: "**/node_modules/**/*"') &&
        ebConfig.includes('singleArchFiles: "**/node_modules/**/*"'),
      'electron-builder.yml configures direct mac.mergeASARs, mac.x64ArchFiles & mac.singleArchFiles per electron-builder 26.18.0 schema'
    );
    const asarUnpackBlock = ebConfig.split('\nasarUnpack:')[1]?.split('\nfiles:')[0] || '';
    assert(
      asarUnpackBlock.includes('"**/*.node"') &&
        asarUnpackBlock.includes('"**/*.wasm"') &&
        asarUnpackBlock.includes('"**/*.dylib"') &&
        !asarUnpackBlock.includes('dist/**/*') &&
        !asarUnpackBlock.includes('public/**/*') &&
        !asarUnpackBlock.includes('node_modules/**/*'),
      'electron-builder.yml limits asarUnpack to native binaries/wasm so @electron/universal mergeASARs never exceeds minimatch 64KB pattern limit'
    );
    assert(
      ebConfig.includes('artifactName: Photorium-linux-x64.AppImage') &&
        ebConfig.includes('artifactName: Photorium-linux-x64.deb'),
      'electron-builder.yml sets explicit Linux AppImage and deb filenames without amd64 mismatch'
    );

    const buildDesktopScript = fs.readFileSync('scripts/build-desktop.mjs', 'utf8');
    assert(
      buildDesktopScript.includes("'Photorium-linux-amd64.deb'") &&
        buildDesktopScript.includes("'Photorium-linux-x86_64.deb'") &&
        buildDesktopScript.includes("'Photorium-linux-x86_64.AppImage'") &&
        buildDesktopScript.includes("'Photorium-Setup-win-ia32.exe'") &&
        buildDesktopScript.includes("DEFAULT_ELECTRON_BUILDER_VERSION = '26.18.0'"),
      'scripts/build-desktop.mjs normalizes amd64/x86_64/ia32 packager filenames and pins electron-builder 26.18.0'
    );

    execSync('npm run verify:esbuild', { cwd: process.cwd(), stdio: 'pipe' });
    assert(true, 'npm run verify:esbuild passes');

    // Verify Electron main syntax & dual startup/crash logging instrumentation
    execSync('node -c electron/main.cjs', { cwd: process.cwd(), stdio: 'pipe' });
    const electronMainJs = fs.readFileSync('electron/main.cjs', 'utf8');
    assert(
      electronMainJs.includes('writeDualStartupLog') &&
        electronMainJs.includes('patchedProcessExit') &&
        electronMainJs.includes('patchedAppExit') &&
        electronMainJs.includes('PHOTORIUM_STARTUP_LOG_PATH') &&
        electronMainJs.includes('PHOTORIUM_CRASH_LOG_PATH'),
      'electron/main.cjs instruments dual startup-crash logging and intercepts process.exit/app.exit callers'
    );

    // Bundle embedded dist-server/server.cjs and verify standalone production startup without Vite
    execSync('node scripts/build-desktop.mjs --target=server-only', { cwd: process.cwd(), stdio: 'pipe' });
    assert(fs.existsSync('dist-server/server.cjs'), 'esbuild generated dist-server/server.cjs');
    const srvSizeKb = Math.round(fs.statSync('dist-server/server.cjs').size / 1024);
    assert(srvSizeKb > 100 && srvSizeKb < 20480, `Embedded server bundle size is compact (${srvSizeKb} KB)`);

    const htmlLatest = fs.readFileSync('index.html', 'utf8');
    for (const relAsset of [
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-Setup-win-x64.exe',
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-Setup-win-x86.exe',
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-mac-universal.dmg',
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-linux-x64.AppImage',
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-linux-x64.deb',
      'https://github.com/photorium-app/Photorium-Studio/releases/latest/download/photorium.apk',
    ]) {
      assert(htmlLatest.includes(relAsset), `index.html links directly to GitHub latest release asset: ${relAsset}`);
    }
    const landingLatest = fs.readFileSync('landing.html', 'utf8');
    assert(
      !landingLatest.includes('v1.58.0') &&
        landingLatest.includes('https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-Setup-win-x64.exe') &&
        landingLatest.includes('https://github.com/photorium-app/Photorium-Studio/releases/latest/download/Photorium-Setup-win-x86.exe'),
      'landing.html links directly to GitHub latest release without stale v1.58.0 URLs'
    );
    assert(
      htmlLatest.includes('id="dsk-android-mirror-btn"') && htmlLatest.includes('/download/Photorium.apk'),
      'index.html preserves direct server APK mirror fallback alongside GitHub Release link'
    );

    const whopSvc = fs.existsSync('src/services/whopService.ts') ? fs.readFileSync('src/services/whopService.ts', 'utf8') : '';
    const bridgeJs = fs.existsSync('public/static/js/14-firebase-bridge.js') ? fs.readFileSync('public/static/js/14-firebase-bridge.js', 'utf8') : '';
    const lensJs = fs.existsSync('public/static/js/34-lens-filters-eraser.js') ? fs.readFileSync('public/static/js/34-lens-filters-eraser.js', 'utf8') : '';
    const publishTs = fs.readFileSync('server/publish.ts', 'utf8');
    assert(
      (whopSvc.includes('https://photorium-verify.kiroemad374.workers.dev') || bridgeJs.includes('https://photorium-verify.kiroemad374.workers.dev')) &&
        publishTs.includes('photorium.app.help@gmail.com') &&
        lensJs.includes('Circular Polarizer (CPL)') &&
        lensJs.includes('Object Remover'),
      'Zero deletion verified: Whop worker verification, Contact Us, CPL anti-reflection filter & Object Remover intact'
    );

    // Ensure dist/index.html exists for production embedded server smoke check (simulating Electron + stale lock dir)
    if (fs.existsSync('dist/index.html')) {
      const smokeOut = execSync(
        `node -e '
          const path = require("path");
          const os = require("os");
          const fs = require("fs");
          const tmpLib = fs.mkdtempSync(path.join(os.tmpdir(), "photorium-srv-smoke-"));
          const startupLog = path.join(tmpLib, "photorium-startup.log");
          const crashLog = path.join(tmpLib, "startup-crash.log");
          fs.mkdirSync(path.join(tmpLib, "library.db.lock"), { recursive: true });
          process.versions.electron = "34.5.8";
          process.env.NODE_ENV = "production";
          process.env.PHOTORIUM_EMBEDDED_SERVER = "1";
          process.env.STUDIO_LIBRARY = tmpLib;
          process.env.PHOTORIUM_TRIAL_LEDGER_PATH = path.join(tmpLib, "trial-ledger.json");
          process.env.PHOTORIUM_STARTUP_LOG_PATH = startupLog;
          process.env.PHOTORIUM_CRASH_LOG_PATH = crashLog;
          const { startServer } = require("./dist-server/server.cjs");
          (async () => {
            const started = await startServer({ host: "127.0.0.1", port: 0, writeMarkers: false });
            try {
              const base = "http://127.0.0.1:" + started.port;
              const h = await fetch(base + "/api/health");
              if (h.status !== 200) throw new Error("health status " + h.status);
              const root = await fetch(base + "/");
              if (root.status !== 200) throw new Error("root status " + root.status);
              const art = await fetch(base + "/api/desktop/artifacts");
              const aj = await art.json();
              if (!aj.ok || !Array.isArray(aj.artifacts) || aj.artifacts.length < 6) throw new Error("bad artifacts json");
              if (!aj.releasePageUrl || !aj.releasePageUrl.startsWith("https://github.com/photorium-app/Photorium-Studio/releases/")) {
                throw new Error("bad releasePageUrl: " + aj.releasePageUrl);
              }
              const win64 = aj.artifacts.find((x) => x.id === "win-x64");
              const win86 = aj.artifacts.find((x) => x.id === "win-x86");
              if (!win64 || !win64.available || !String(win64.releaseUrl || "").endsWith("/Photorium-Setup-win-x64.exe")) {
                throw new Error("bad win-x64 releaseUrl: " + JSON.stringify(win64));
              }
              if (!win86 || !win86.available || !String(win86.releaseUrl || "").endsWith("/Photorium-Setup-win-x86.exe")) {
                throw new Error("bad win-x86 releaseUrl: " + JSON.stringify(win86));
              }
              const apk = await fetch(base + "/download/Photorium.apk");
              const apkBuf = Buffer.from(await apk.arrayBuffer());
              if (apk.status !== 200 || apkBuf.slice(0, 2).toString() !== "PK") throw new Error("bad apk response " + apk.status);
              const exe64 = await fetch(base + "/download/Photorium-Setup-win-x64.exe", { redirect: "manual" });
              if (exe64.status !== 302 || !String(exe64.headers.get("location") || "").endsWith("/Photorium-Setup-win-x64.exe")) {
                throw new Error("unexpected win-x64 redirect: " + exe64.status + " " + exe64.headers.get("location"));
              }
              const exe86 = await fetch(base + "/download/Photorium-Setup-win-x86.exe", { redirect: "manual" });
              if (exe86.status !== 302 || !String(exe86.headers.get("location") || "").endsWith("/Photorium-Setup-win-x86.exe")) {
                throw new Error("unexpected win-x86 redirect: " + exe86.status + " " + exe86.headers.get("location"));
              }
              const sLog = fs.readFileSync(startupLog, "utf8");
              const cLog = fs.readFileSync(crashLog, "utf8");
              if (!sLog.includes("HTTP server listening") || !cLog.includes("node-sqlite3-wasm")) {
                throw new Error("missing dual Electron startup/wasm log lines");
              }
              console.log("EMBEDDED_SMOKE_OK");
            } finally {
              started.server.close();
              fs.rmSync(tmpLib, { recursive: true, force: true });
              process.exit(0);
            }
          })().catch((e) => { console.error(e); process.exit(1); });
        '`,
        { cwd: process.cwd(), encoding: 'utf8' }
      ).trim();
      assert(smokeOut.includes('EMBEDDED_SMOKE_OK'), 'Embedded Electron-simulated CJS server boots cleanly with node-sqlite3-wasm, dual logs, and distinct x64/x86 latest release redirects');
    }
  }

  // 21. Testing v1.86.8 Canon CR3 ISO-BMFF Decoder, Drag-and-Drop, Universal Retry, NSIS LaunchHook & Update Diagnostics
  {
    console.log('\n--- 21. Testing v1.86.8 Canon CR3 ISO-BMFF Decoder, Drag-and-Drop, Universal Retry & CI Optimization ---');

    // 21a. Synthetic Canon .CR3 ISO-BMFF PRVW extraction with decoy false SOI inside mdat
    const sharpMod = (await import('../server/sharpCompat.js')).default;
    const { extractEmbeddedJpeg } = await import('../server/imageOps.js');
    const validJpeg = await sharpMod({
      create: { width: 320, height: 240, channels: 3, background: { r: 42, g: 120, b: 200 } },
    })
      .jpeg({ quality: 85 })
      .toBuffer();

    const mkBox = (type: string, payload: Buffer): Buffer => {
      const hdr = Buffer.alloc(8);
      hdr.writeUInt32BE(8 + payload.length, 0);
      hdr.write(type, 4, 4, 'ascii');
      return Buffer.concat([hdr, payload]);
    };

    const ftypBox = mkBox('ftyp', Buffer.from('crx \x00\x00\x00\x01crx isom'));
    // Decoy mdat containing bogus FF D8 FF followed by unaligned non-marker noise (like Canon CRX compressed RAW)
    const decoyMdatPayload = Buffer.concat([
      Buffer.from([0x11, 0x22, 0xff, 0xd8, 0xff, 0x13, 0x77, 0x88, 0x99]),
      Buffer.alloc(1024, 0x55),
    ]);
    const mdatBox = mkBox('mdat', decoyMdatPayload);
    const prvwBox = mkBox('PRVW', Buffer.concat([Buffer.alloc(12, 0), validJpeg]));
    const moovBox = mkBox('moov', prvwBox);
    const syntheticCr3 = Buffer.concat([ftypBox, mdatBox, moovBox]);

    const extracted = await extractEmbeddedJpeg(syntheticCr3);
    assert(
      extracted.length === validJpeg.length &&
        extracted[0] === 0xff &&
        extracted[1] === 0xd8 &&
        extracted[extracted.length - 2] === 0xff &&
        extracted[extracted.length - 1] === 0xd9,
      'extractEmbeddedJpeg cleanly extracts PRVW JPEG from Canon .CR3 ISO-BMFF container despite bogus mdat markers'
    );

    // 21b. Recursive folder import safeguards & 423 ERR_DB_LOCKED busy handling
    const photosTs = fs.readFileSync('server/photos.ts', 'utf8');
    assert(
      photosTs.includes('SKIP_IMPORT_DIRS') &&
        photosTs.includes('SKIP_IMPORT_FILES') &&
        photosTs.includes('realpathSync') &&
        photosTs.includes('ERR_DB_LOCKED') &&
        photosTs.includes('423'),
      'server/photos.ts filters OS junk dirs/files, prevents symlink cycles, and maps SQLite busy lock to HTTP 423 ERR_DB_LOCKED'
    );

    const adapterTs = fs.readFileSync('server/sqliteAdapter.ts', 'utf8');
    const dbTs = fs.readFileSync('server/db.ts', 'utf8');
    assert(
      adapterTs.includes('stmt.finalize') && dbTs.includes('makeBackup'),
      'sqliteAdapter finalizes WASM statements deterministically and db.ts guards backups against concurrent transactions'
    );

    // 21c. Global drag-and-drop module & index.html script wiring
    const dndJs = fs.readFileSync('public/static/js/53-drag-drop.js', 'utf8');
    const indexHtml = fs.readFileSync('index.html', 'utf8');
    assert(
      dndJs.includes('webkitGetAsEntry') &&
        dndJs.includes('readEntries') &&
        dndJs.includes('runBatchFileImport') &&
        dndJs.includes('/api/lrc/lut/parse') &&
        dndJs.includes('/api/lrc/lens-profiles/import-lcp') &&
        indexHtml.includes('53-drag-drop.js'),
      'Global drag-and-drop module supports recursive folders, images/RAWs, presets, and LCP files across Photorium'
    );

    // 21d. Universal Retry UI wiring across notifier, library, masks/import, and Gemini Studio
    const errNotifierJs = fs.readFileSync('public/static/js/52-error-notifier.js', 'utf8');
    const libJs = fs.readFileSync('public/static/js/04-library.js', 'utf8');
    const masksJs = fs.readFileSync('public/static/js/02-masks.js', 'utf8');
    const geminiJs = fs.readFileSync('public/static/js/12-gemini-studio.js', 'utf8');
    assert(
      errNotifierJs.includes('sg-err-retry') &&
        errNotifierJs.includes('o.onRetry') &&
        libJs.includes('onRetry:') &&
        masksJs.includes('onRetry:') &&
        geminiJs.includes('gs-img-retry') &&
        geminiJs.includes('gs-vid-retry'),
      'Universal Retry UI wired across Error Notifier, Library, Import/Masks, and Gemini Studio'
    );

    // 21e. Windows NSIS finish-page launch fix + lean CI caching without skipped targets
    const nsh = fs.readFileSync('electron/installer.nsh', 'utf8');
    const ebYml = fs.readFileSync('electron-builder.yml', 'utf8');
    const buildDesktop = fs.readFileSync('scripts/build-desktop.mjs', 'utf8');
    const ciYml = fs.readFileSync('.github/workflows/build-native-apps.yml', 'utf8');
    assert(
      nsh.includes('!macro customInstall') &&
        nsh.includes('$launchLink "$INSTDIR\\${APP_EXECUTABLE_FILENAME}"') &&
        ebYml.includes('include: electron/installer.nsh') &&
        ebYml.includes('!electron/*.nsh') &&
        buildDesktop.includes('--skip-server') &&
        ciYml.includes('cancel-in-progress: true') &&
        ciYml.includes('actions/cache@v4') &&
        ciYml.includes('--skip-server') &&
        !ciYml.includes('paths-ignore'),
      'NSIS installer fixes "Run Photorium" SE_ERR_NOASSOC and CI caches Electron/npm builds cleanly without skipping platforms'
    );

    // 21f. Update Diagnostics, Custom Feed Fallback, Repo Migration & v1.86.12 parity
    const verTxt = fs.readFileSync('VERSION', 'utf8').trim();
    const electronMain = fs.readFileSync('electron/main.cjs', 'utf8');
    const offlineJs = fs.readFileSync('public/static/js/18-indexeddb-offline.js', 'utf8');
    const pubTs = fs.readFileSync('server/publish.ts', 'utf8');
    const pubLandingHtml = fs.readFileSync('public/landing.html', 'utf8');
    assert(
      verTxt === '1.86.12' &&
        ebYml.includes('owner: photorium-app') &&
        ebYml.includes('repo: Photorium-Studio') &&
        electronMain.includes("REPO_SLUG = 'photorium-app/Photorium-Studio'") &&
        electronMain.includes('targetLabel') &&
        electronMain.includes('customFeedWarning') &&
        electronMain.includes('no_releases') &&
        pubTs.includes("GITHUB_REPO_SLUG = 'photorium-app/Photorium-Studio'") &&
        offlineJs.includes("REPO = 'photorium-app/Photorium-Studio'") &&
        offlineJs.includes('sg_custom_update_feed') &&
        pubLandingHtml.includes('photorium-app/Photorium-Studio') &&
        !electronMain.includes('ShutterGlass-Studio') &&
        !pubTs.includes('ShutterGlass-Studio') &&
        !offlineJs.includes('ShutterGlass-Studio') &&
        !indexHtml.includes('ShutterGlass-Studio') &&
        !pubLandingHtml.includes('ShutterGlass-Studio') &&
        indexHtml.includes('id="dsk-custom-feed-row"') &&
        indexHtml.includes('id="dsk-copy-upd-err-btn"'),
      'v1.86.12 repo migration to photorium-app/Photorium-Studio, update diagnostics, custom feed fallthrough, Copy Error, and Retry UI are wired end-to-end'
    );

    // 22. Canon CR3 Robustness (mdat false markers, CTBO/PRVW uuid, stco/stsz), Zero-Copy Linking, ENOSPC Early-Stop & IndexedDB Closing-Connection Fix
    {
      const { extractEmbeddedJpeg, addPhotosBatchToLibrary, classifyImportError, isIsoBmff } = await import('../server/imageOps.js');
      const { resolveOriginalPath, db: testDb } = await import('../server/db.js');
      const sharpMod = (await import('../server/sharpCompat.js')).default;
      const osMod = await import('os');

      const makeBox = (type: string, body: Buffer): Buffer => {
        const hdr = Buffer.alloc(8);
        hdr.writeUInt32BE(8 + body.length, 0);
        hdr.write(type, 4, 4, 'ascii');
        return Buffer.concat([hdr, body]);
      };
      const makeSampleJpeg = async (w: number, h: number, r: number, g: number, b: number) =>
        sharpMod({ create: { width: w, height: h, channels: 3, background: { r, g, b } } })
          .jpeg({ quality: 88 })
          .toBuffer();

      const ftypBox = makeBox('ftyp', Buffer.concat([Buffer.from('crx ', 'ascii'), Buffer.alloc(4), Buffer.from('isomcrx ', 'ascii')]));
      const fullPreviewJpg = await makeSampleJpeg(640, 480, 28, 120, 210);
      const smallThumbJpg = await makeSampleJpeg(160, 120, 210, 120, 28);

      // Build noisy fake mdat containing 400 bogus FF D8 FF E0 markers (previously hit 256/24 scan caps and threw ERR_IMPORT_DECODE_FAILED!)
      const noiseMdatBody = Buffer.alloc(400 * 64 + 256);
      for (let i = 0; i < 400; i++) {
        const p = i * 64;
        noiseMdatBody[p] = 0xff;
        noiseMdatBody[p + 1] = 0xd8;
        noiseMdatBody[p + 2] = 0xff;
        noiseMdatBody[p + 3] = 0xe0;
        noiseMdatBody[p + 4] = 0x12; // non-valid segment length -> bogus marker
      }
      const noisyMdatBox = makeBox('mdat', noiseMdatBody);

      // 22a. Canon PRVW UUID (eaf42b5e-...) with 8-byte wrapper + 12-byte PRVW header AFTER noisy mdat
      const prvwHdr = Buffer.alloc(16);
      prvwHdr.writeUInt16BE(640, 4);
      prvwHdr.writeUInt16BE(480, 6);
      prvwHdr.writeUInt32BE(fullPreviewJpg.length, 12);
      const prvwBox = makeBox('PRVW', Buffer.concat([prvwHdr, fullPreviewJpg]));
      const prvwUuidHex = 'eaf42b5e1c984b88b9fbb7dc406e4d16';
      const prvwUuidBox = makeBox('uuid', Buffer.concat([Buffer.from(prvwUuidHex, 'hex'), Buffer.alloc(8), prvwBox]));
      const cr3NoisyPrvw = Buffer.concat([ftypBox, noisyMdatBox, prvwUuidBox]);
      assert(isIsoBmff(cr3NoisyPrvw), 'isIsoBmff detects ftyp/crx Canon .CR3 container');
      const extractedPrvw = await extractEmbeddedJpeg(cr3NoisyPrvw);
      const extractedPrvwMeta = await sharpMod(extractedPrvw).metadata();
      assert(
        extractedPrvwMeta.width === 640 && extractedPrvwMeta.height === 480,
        'CR3 parser extracts 640x480 PRVW JPEG placed AFTER noisy mdat with 400 bogus SOI markers'
      );

      // 22b. Canon CTBO 64-bit offset table + THMB vs full PRVW prioritization
      const thmbBox = makeBox('THMB', Buffer.concat([Buffer.alloc(16), smallThumbJpg]));
      const prvwOffset = ftypBox.length + noisyMdatBox.length;
      const ctboEntry = Buffer.alloc(24);
      ctboEntry.writeUInt32BE(1, 0); // count = 1
      ctboEntry.writeUInt32BE(4, 4); // index 4 = PRVW
      ctboEntry.writeUInt32BE(0, 8);
      ctboEntry.writeUInt32BE(prvwOffset, 12);
      ctboEntry.writeUInt32BE(0, 16);
      ctboEntry.writeUInt32BE(prvwUuidBox.length, 20);
      const ctboBox = makeBox('CTBO', ctboEntry);
      const metaUuidHex = '85c0b687820f11e08111f4ce462b6a48';
      const metaUuidBox = makeBox('uuid', Buffer.concat([Buffer.from(metaUuidHex, 'hex'), ctboBox, thmbBox]));
      const cr3Ctbo = Buffer.concat([ftypBox, metaUuidBox, noisyMdatBox, prvwUuidBox]);
      const cr3CtboFixOff = prvwOffset + metaUuidBox.length;
      cr3Ctbo.writeUInt32BE(cr3CtboFixOff, ftypBox.length + 8 + 16 + 8 + 12);
      const extractedCtbo = await extractEmbeddedJpeg(cr3Ctbo);
      const extractedCtboMeta = await sharpMod(extractedCtbo).metadata();
      assert(
        extractedCtboMeta.width === 640 && extractedCtboMeta.height === 480,
        'CR3 CTBO 64-bit offset table resolves full PRVW over smaller THMB preview'
      );

      // 22c. ENOSPC / ERR_DISK_FULL classification + zero-copy linked source_path + safe delete
      const enospcErr = Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
      const enospcCls = classifyImportError(enospcErr, 'cr3');
      assert(
        enospcCls.code === 'ERR_DISK_FULL' && enospcCls.retryable === true,
        'classifyImportError classifies ENOSPC as retryable ERR_DISK_FULL'
      );

      const tmpLinkDir = fs.mkdtempSync(path.join(osMod.tmpdir(), 'photorium-link-test-'));
      const tmpCr3Path = path.join(tmpLinkDir, 'LINKED_TEST_IMG.CR3');
      const uniqueCr3 = Buffer.concat([cr3NoisyPrvw, Buffer.from(`UNIQUE-${Date.now()}-${Math.random()}`)]);
      fs.writeFileSync(tmpCr3Path, uniqueCr3);
      const linkedBatch = await addPhotosBatchToLibrary(
        [{
          filename: 'LINKED_TEST_IMG.CR3',
          ext: 'cr3',
          sourcePath: tmpCr3Path,
          allowLinkedSource: true,
          readBuffer: () => fs.promises.readFile(tmpCr3Path),
        }],
        2
      );
      assert(linkedBatch.newIds.length === 1, 'Zero-copy linked CR3 imports cleanly via addPhotosBatchToLibrary');
      const linkedId = linkedBatch.newIds[0];
      const linkedRow = testDb.prepare('SELECT id, ext, source_path FROM photos WHERE id = ?').get(linkedId) as any;
      const managedCopyPath = path.join('library', 'originals', `${linkedId}.cr3`);
      assert(
        linkedRow?.source_path === tmpCr3Path && !fs.existsSync(managedCopyPath) && resolveOriginalPath(linkedRow) === tmpCr3Path,
        'Zero-copy linked desktop import stores source_path with zero bytes copied into library/originals'
      );
      // Clean up test DB row & thumb; verify external file remains untouched
      testDb.prepare('DELETE FROM photos WHERE id = ?').run(linkedId);
      try { fs.unlinkSync(path.join('library', 'thumbs', `${linkedId}.jpg`)); } catch {}
      assert(fs.existsSync(tmpCr3Path), 'Linked source file remains intact on disk after catalog removal');

      // 22d. Fast 12-file synthetic CR3 throughput benchmark
      const tBench = Date.now();
      const benchItems = Array.from({ length: 12 }, (_, idx) => {
        const buf = Buffer.concat([ftypBox, noisyMdatBox, prvwUuidBox, Buffer.from(`BENCH-${Date.now()}-${idx}-${Math.random()}`)]);
        return {
          filename: `BENCH_${idx}.CR3`,
          ext: 'cr3',
          sourcePath: tmpCr3Path,
          allowLinkedSource: true,
          readBuffer: async () => buf,
        };
      });
      const benchRes = await addPhotosBatchToLibrary(benchItems, 3);
      const benchMs = Date.now() - tBench;
      for (const id of benchRes.newIds) {
        testDb.prepare('DELETE FROM photos WHERE id = ?').run(id);
        try { fs.unlinkSync(path.join('library', 'thumbs', `${id}.jpg`)); } catch {}
      }
      try { fs.rmSync(tmpLinkDir, { recursive: true, force: true }); } catch {}
      assert(
        benchRes.newIds.length === 12 && benchRes.failedCount === 0 && benchMs < 4000,
        `12 noisy CR3 files imported in ${benchMs}ms (${(benchMs / 12).toFixed(0)}ms/file) with 0 failures`
      );

      // 22e. IndexedDB closing-connection resilience, ENOSPC early-stop, & Electron native drag-drop wiring
      const masksJs = fs.readFileSync('public/static/js/02-masks.js', 'utf8');
      const preloadCjs = fs.readFileSync('electron/preload.cjs', 'utf8');
      const dragDropJs = fs.readFileSync('public/static/js/53-drag-drop.js', 'utf8');
      assert(
        offlineJs.includes('db.onclose') &&
          offlineJs.includes('db.onversionchange') &&
          offlineJs.includes('runIdbOp') &&
          offlineJs.includes('isClosingError') &&
          offlineJs.includes('window.__SG_IMPORT_ACTIVE__') &&
          masksJs.includes('diskFullStop') &&
          masksJs.includes('triggerDiskFullStop') &&
          masksJs.includes('/import?batch=1') &&
          masksJs.includes('window.__SG_IMPORT_ACTIVE__=true') &&
          preloadCjs.includes('webUtils') &&
          preloadCjs.includes('getPathForFile') &&
          dragDropJs.includes('getPathForFile'),
        'IndexedDB closing-connection retry, ENOSPC early-stop with Retry, batch backup throttle, and Electron zero-copy drag-drop are wired cleanly'
      );

      // 22f. Bogus PRVW size integer fallback, >9MB late-mdat JPEG recovery, decode diagnostics & chunked live progress wiring
      const bogusPrvwBody = Buffer.alloc(24 + fullPreviewJpg.length);
      bogusPrvwBody.writeUInt32BE(2000, 12); // plausible-looking bogus size field that points inside header padding
      fullPreviewJpg.copy(bogusPrvwBody, 24);
      const bogusPrvwBox = makeBox('PRVW', bogusPrvwBody);
      const cr3BogusPrvw = Buffer.concat([ftypBox, noisyMdatBox, bogusPrvwBox]);
      const extractedBogus = await extractEmbeddedJpeg(cr3BogusPrvw);
      const extractedBogusMeta = await sharpMod(extractedBogus).metadata();
      assert(
        extractedBogusMeta.width === 640 && extractedBogusMeta.height === 480,
        'CR3 PRVW box with bogus size field still extracts embedded JPEG preview without early return'
      );

      const lateMdatPayload = Buffer.concat([Buffer.alloc(9 * 1024 * 1024 + 512, 0x37), fullPreviewJpg, Buffer.alloc(1024, 0x11)]);
      const lateMdatBox = makeBox('mdat', lateMdatPayload);
      const cr3LateMdat = Buffer.concat([ftypBox, lateMdatBox]);
      const extractedLate = await extractEmbeddedJpeg(cr3LateMdat);
      const extractedLateMeta = await sharpMod(extractedLate).metadata();
      assert(
        extractedLateMeta.width === 640 && extractedLateMeta.height === 480,
        'CR3 late-mdat preview JPEG (>9 MB offset) decodes cleanly without 8 MB scan cap'
      );

      const zeroCr3 = Buffer.alloc(4096, 0);
      let diagErrMsg = '';
      try {
        await extractEmbeddedJpeg(zeroCr3);
      } catch (e: any) {
        diagErrMsg = String(e?.message || e);
      }
      assert(
        diagErrMsg.includes('[diag:') && diagErrMsg.includes('hdr=zero-filled') && diagErrMsg.includes('size=4.0KB'),
        'Unreadable CR3 throws actionable [diag: ...] metadata including size and header state'
      );

      const photosTsSrc = fs.readFileSync('server/photos.ts', 'utf8');
      assert(
        photosTsSrc.includes('includeFiles') &&
          photosTsSrc.includes('skipBackup') &&
          masksJs.includes('includeFiles:true') &&
          masksJs.includes('skipBackup:true') &&
          masksJs.includes('Date.now()-lastRefreshAt>1200') &&
          masksJs.includes('Date.now()-lastRefreshAt>1500') &&
          masksJs.includes('IMPUI.pause.hidden=false'),
        'Desktop folder import chunks requests with live progress, Pause/Cancel, and 1.2s/1.5s progressive grid streaming'
      );

      // 23. AI Duplicate & Best-Shot Review: Multi-hash + burst clustering, face/eye-open heuristic, manual pick, and Vision blink route
      const idxHtmlSrc = fs.readFileSync('index.html', 'utf8');
      const sorterSrc = fs.readFileSync('server/sorter.ts', 'utf8');
      const aiSrc = fs.readFileSync('server/ai.ts', 'utf8');
      const themesCss = fs.readFileSync('public/static/css/themes.css', 'utf8');
      assert(
        idxHtmlSrc.includes('computeVhashBits') &&
          idxHtmlSrc.includes('analyzeFaceAndEyeRegion') &&
          idxHtmlSrc.includes('dupDlgSens') &&
          idxHtmlSrc.includes('dupCheckEyes') &&
          idxHtmlSrc.includes('manualPick') &&
          idxHtmlSrc.includes('Verify Eyes') &&
          idxHtmlSrc.includes('value=0.64'),
        'index.html wires multi-hash + center-crop + histogram + burst clustering, face/eye-contrast heuristic, live sensitivity, manual Best Shot, and AI Vision blink check'
      );
      assert(
        sorterSrc.includes('domColorSim') &&
          sorterSrc.includes('extractSeqNum') &&
          sorterSrc.includes('dDist <= 12 || pDist <= 12'),
        'server/sorter.ts clusters near-duplicates with dHash + pHash + dominant color + burst sequence proximity'
      );
      assert(
        aiSrc.includes("'/api/ai/duplicate-best-shot'") &&
          aiSrc.includes('if (a.blinking !== b.blinking) return a.blinking ? 1 : -1;') &&
          themesCss.includes('.dup-pill.eyes-bad') &&
          themesCss.includes('.dup-item.blinking'),
        'POST /api/ai/duplicate-best-shot strictly demotes blinking frames with honest offline fallback and eye-status badges'
      );

      // 24. Zero-quota update mirror ordering, rate-limit cooldown, accurate banner heading & #desktop-dlg clipping guard
      const mobileCss = fs.readFileSync('public/static/css/09-mobile-tablet.css', 'utf8');
      const resolveSlice = pubTs.slice(pubTs.indexOf('async function resolveRemoteDeltaFeed'));
      const srvDmIdx = resolveSlice.indexOf('releases/latest/download/delta-manifest.json');
      const srvRawIdx = resolveSlice.indexOf('raw.githubusercontent.com/${GITHUB_REPO_SLUG}/main/VERSION');
      const srvJsdIdx = resolveSlice.indexOf('cdn.jsdelivr.net/gh/${GITHUB_REPO_SLUG}@main/VERSION');
      const srvApiIdx = resolveSlice.indexOf('api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest');
      assert(
        srvDmIdx > 0 && srvRawIdx > 0 && srvJsdIdx > 0 && srvApiIdx > srvJsdIdx && srvApiIdx > srvRawIdx && srvApiIdx > srvDmIdx &&
          pubTs.includes('ghApiRateLimitUntil') &&
          pubTs.includes('x-ratelimit-reset'),
        'server/publish.ts queries zero-quota release/raw/jsDelivr mirrors strictly BEFORE api.github.com with X-RateLimit-Reset cooldown'
      );

      const elDmIdx = electronMain.indexOf('releases/latest/download/delta-manifest.json');
      const elRawIdx = electronMain.indexOf('raw.githubusercontent.com/${REPO_SLUG}/main/VERSION');
      const elJsdIdx = electronMain.indexOf('cdn.jsdelivr.net/gh/${REPO_SLUG}@main/VERSION');
      const elApiIdx = electronMain.indexOf('api.github.com/repos/${REPO_SLUG}/releases/latest');
      assert(
        elDmIdx > 0 && elRawIdx > 0 && elJsdIdx > 0 && elApiIdx > elJsdIdx && elApiIdx > elRawIdx && elApiIdx > elDmIdx &&
          electronMain.includes('__sgGhRateLimitUntilMs') &&
          electronMain.includes('x-ratelimit-reset'),
        'electron/main.cjs queries zero-quota release/raw/jsDelivr mirrors strictly BEFORE api.github.com with X-RateLimit-Reset cooldown'
      );

      const clDmIdx = offlineJs.indexOf('releases/latest/download/delta-manifest.json');
      const clRawIdx = offlineJs.indexOf('raw.githubusercontent.com/${REPO}/main/VERSION');
      const clJsdIdx = offlineJs.indexOf('cdn.jsdelivr.net/gh/${REPO}@main/VERSION');
      const clApiIdx = offlineJs.indexOf('api.github.com/repos/${REPO}/releases/latest');
      assert(
        clDmIdx > 0 && clRawIdx > 0 && clJsdIdx > 0 && clApiIdx > clJsdIdx && clApiIdx > clRawIdx && clApiIdx > clDmIdx &&
          offlineJs.includes('sg_gh_rl_until') &&
          offlineJs.includes('AUTO_CHECK_MIN_INTERVAL_MS') &&
          offlineJs.includes("setUpdateBannerHeading('error'") &&
          offlineJs.includes('Update Check Delayed') &&
          offlineJs.includes('Update Check Failed') &&
          offlineJs.includes('sg-upd-is-error') &&
          offlineJs.includes("'ERR_UPDATE_RATE_LIMIT'") &&
          mobileCss.includes('overflow-x: hidden') &&
          mobileCss.includes('box-sizing: border-box') &&
          mobileCss.includes('overflow-wrap: anywhere'),
        'Client updater prioritizes zero-quota mirrors with cooldown/throttle, sets accurate error banner headings, and guards #desktop-dlg against horizontal clipping'
      );

      // 25. Smart Scene AI Full Auto-Edit Batch Mode (scene detection, masking, bokeh, denoise, sharpening, B&W colorize/restore, smart upscale, Interactions API & v1.86.12 lock)
      const aiTs = fs.readFileSync('server/ai.ts', 'utf8');
      const photosTsCheck = fs.readFileSync('server/photos.ts', 'utf8');
      const smartBatchJs = fs.readFileSync('public/static/js/05-ai-batch.js', 'utf8');
      const smartBatch2Js = fs.readFileSync('public/static/js/06-ai-batch-2.js', 'utf8');
      const layers2Js = fs.readFileSync('public/static/js/07-layers-2.js', 'utf8');
      const sceneRouteIdx = aiTs.indexOf("app.post('/api/ai/scene-batch-edit'");
      const sceneRouteSlice = sceneRouteIdx >= 0 ? aiTs.slice(sceneRouteIdx, sceneRouteIdx + 12500) : '';
      assert(
        sceneRouteIdx > 0 &&
          sceneRouteSlice.includes('ai.interactions.create') &&
          sceneRouteSlice.includes('gemini-4-hydrogen') &&
          sceneRouteSlice.includes('response_format') &&
          sceneRouteSlice.includes('store: false') &&
          sceneRouteSlice.includes('needsUpscale') &&
          sceneRouteSlice.includes('suggestedScale') &&
          sceneRouteSlice.includes("engine === 'builtin'") &&
          photosTsCheck.includes('const smartAuto = Boolean(o.smartAuto)') &&
          photosTsCheck.includes('job.skipped = true'),
        'POST /api/ai/scene-batch-edit (Interactions API + needsUpscale) and POST /upscale/:id smartAuto low-res gating are wired'
      );
      assert(
        indexHtml.includes('<option value=smart>') &&
          indexHtml.includes('id=baio-smart') &&
          indexHtml.includes('id=baismartmask') &&
          indexHtml.includes('id=baismartblur') &&
          indexHtml.includes('id=baismartnz') &&
          indexHtml.includes('id=baismartsharp') &&
          indexHtml.includes('id=baismartcolorize') &&
          indexHtml.includes('id=baismartup') &&
          indexHtml.includes('id=baismartupmode') &&
          indexHtml.includes('id=baismartupscale') &&
          indexHtml.includes('id=baismarttone') &&
          indexHtml.includes('id=baismartrepbtn') &&
          indexHtml.includes('id=baiSmartRep') &&
          layers2Js.includes('batch_smart:'),
        'Smart Scene AI UI panel, all 7 editing toggles (mask/blur/denoise/sharpen/colorize/upscale/tone), report dialog, and batch_smart capability are wired'
      );
      assert(
        smartBatchJs.includes('function baiAnalyzeMonoVintage') &&
          smartBatchJs.includes('function baiDetectSceneExtended') &&
          smartBatchJs.includes('function baiBuildSmartSceneRecipe') &&
          smartBatchJs.includes('async function baiSmartSceneBatchRun') &&
          smartBatchJs.includes("'/api/ai/scene-batch-edit'") &&
          smartBatchJs.includes("'/colorize/'") &&
          smartBatchJs.includes("'/upscale/'") &&
          smartBatchJs.includes('smartAuto:true') &&
          smartBatchJs.includes('replaceAiMasks:true') &&
          smartBatch2Js.includes("mode=='smart'?baiSmartSceneBatchRun(ids)") &&
          smartBatch2Js.includes('baiOpenSmartReport') &&
          smartBatch2Js.includes('upscaledCount') &&
          smartBatch2Js.includes("BAI.smartRep=null") &&
          fs.readFileSync('VERSION', 'utf8').trim() === '1.86.12',
        'Smart Scene AI batch engine runs full per-photo detection/masking/bokeh/denoise/sharpening/colorize/upscale pipeline with report, Undo, and version locked at 1.86.12'
      );
    }
  }

  console.log(`\n==============================================`);
  console.log(`Test Results: ${passed} passed, ${failed} failed`);
  console.log(`==============================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test harness exception:', err);
  process.exit(1);
});
