# Changelog — Photorium

## Part 50 — v1.86.12 Zero-Quota Update Checks, Rate-Limit Cooldown, Accurate Banner Heading & Dialog Layout Fix
- **Zero-Quota Update Mirrors & Rate-Limit Cooldown (`server/publish.ts`, `electron/main.cjs`, `public/static/js/18-indexeddb-offline.js`)**:
  - Reordered all three update checkers to probe zero-quota endpoints **before** calling `api.github.com`: `releases/latest/download/delta-manifest.json`, GitHub HTML redirect probe, `raw.githubusercontent.com` (`main`/`master`), `cdn.jsdelivr.net` (`main`/`master`), and `releases/latest/download/latest.yml`.
  - Added `X-RateLimit-Reset` cooldown caching (`ghApiRateLimitUntil`, `__sgGhRateLimitUntilMs`, and `localStorage` `sg_gh_rl_until`) plus a 5-minute throttle on background focus/visibility checks so normal usage never exhausts GitHub's 60 req/hr unauthenticated limit.
- **Accurate Update Banner Heading & `#desktop-dlg` Wrapping (`public/static/js/18-indexeddb-offline.js`, `public/static/css/09-mobile-tablet.css`, `index.html`)**:
  - Fixed `#sg-upd-title-text` so errors show **Update Check Delayed** (rate limit) or **Update Check Failed** with an amber warning state (`sg-upd-is-error`) and explicit `ERR_UPDATE_RATE_LIMIT` diagnostics, instead of falsely showing **New Update Available**.
  - Added `box-sizing: border-box`, `overflow-x: hidden`, `min-width: 0`, and text wrapping guards on `#desktop-dlg` and `.dsk-detected-bar` to prevent right-edge clipping at narrow viewports or Windows DPI scaling.
- **Smart Scene AI Full Auto-Edit Batch Mode (`server/ai.ts`, `index.html`, `public/static/js/05-ai-batch.js`, `public/static/js/06-ai-batch-2.js`, `public/static/js/07-layers-2.js`)**:
  - Added **Smart Scene AI (`value="smart"`)** in AI Batch Edit to detect each photo's scene individually (`Portrait`, `Wedding / Group`, `Landscape`, `Sunset / Golden Hour`, `Night / Low-Light`, `Street & Urban`, `Architecture`, `Wildlife / Nature`, `Food / Product`, `B&W / Vintage Scan`, `Indoor / Event`, `General`).
  - Automatically applies tailored non-destructive edits across tone/color/grading, per-photo AI bitmap masks (Subject, Background, Sky), optical bokeh (`fm: 2`, `ap: f/2.2–f/5.6` on Portraits/Wildlife/Product), adaptive denoise (`estNoise()` + EXIF ISO), adaptive sharpening/clarity/texture, optional smart crop, automatic B&W/vintage fade restoration (plus real DeOldify `/colorize/:id` copy creation when local weights are installed), and **Smart AI Upscaling** (`POST /upscale/:id` with `smartAuto` low-res `< 2200 px`/vintage/crop detection, automatic `2x–4x` scale clamping, and scene-tuned detail sharpening).
  - Added `POST /api/ai/scene-batch-edit` using `@google/genai` Interactions API (`ai.interactions.create`, `gemini-4-hydrogen`, `response_format` JSON schema, `store: false`) returning `needsUpscale`/`suggestedScale`, OpenAI Vision, Local Vision, and honest Built-in Offline fallback, plus a **View Scene Edit Report** dialog (`#baiSmartRep`) and full one-click Undo.

## Part 49 — AI Duplicate & Best-Shot Blink Detection, Multi-Hash Clustering & Manual Override
- **Side-by-Side AI Vision Blink Detection (`server/ai.ts`, `index.html`, `public/static/css/themes.css`)**:
  - Added `POST /api/ai/duplicate-best-shot` inspecting duplicate clusters side-by-side via Gemini, OpenAI, or Local Vision AI, strictly demoting blinking / closed-eye frames and promoting open-eyed shots as **Best Shot** (with honest offline fallback when no vision model is configured).
  - Upgraded the offline scorer with YCbCr face-region detection, portrait eye-band sharpness & contrast heuristics, decimal tie-breaking, and amber **Verify Eyes** hints on close ties.
  - Added one-click **Check Eyes (AI Vision)**, clickable manual **Best Shot** selection on any card, live sensitivity re-clustering (`#dupDlgSens`) without reloading thumbnails, and color-coded **Eyes Closed / Blinking / Eyes Open** pills.
- **Improved Similar-Photo & Burst Clustering (`index.html`, `server/sorter.ts`)**:
  - Upgraded duplicate matching from single `dHash` (`0.86`) to multi-signal `dHash` + `vHash` + 70% center-crop `dHash` (ignores background arm/person movement) + RGB color layout + 32-bin histogram + calibrated burst/sequence proximity, with **Balanced (80%)** default and **Broad (72%)** / **Very Broad (64%)** options.
  - Upgraded File Sorter clustering (`server/sorter.ts`) to combine `dHash`, `pHash`, dominant color similarity, and capture burst/sequence proximity.

## Part 48 — Canon CR3 Deep Preview Recovery, Decode Diagnostics & Live Chunked Import Progress
- **Canon `.CR3` Deep Preview Recovery & Diagnostics (`server/imageOps.ts`)**:
  - Removed early `return`s inside `PRVW`/`THMB` header parsing so bogus integer fields never mask embedded JPEGs; added LE/BE size probing, tolerant EOI trimming, truncated-box handling, and `uuid` fallback scanning.
  - Removed the 8 MB `mdat` preview scan cap and broadened marker matching (`0xC0..0xFE`) so late-`mdat` preview streams decode cleanly.
  - Appended compact `[diag: size=... hdr/ftyp=... boxes=... hevc=... cands=... sharp=...]` details to unreadable-file errors for immediate root-cause reporting.
- **Live Chunked Desktop Import Progress & Progressive Grid Streaming (`server/photos.ts`, `public/static/js/02-masks.js`)**:
  - Added `includeFiles` (`dryRun`) and `skipBackup` support to `POST /import/paths`.
  - Chunked desktop folder and drag-and-drop imports (`runDesktopFolderPaths`) into small parallel batches with live progress counter/ETA/rate, enabled **Pause / Resume / Cancel**, one-click **Retry** preserving unprocessed paths, and progressive thumbnail grid streaming (`1.2s` desktop / `1.5s` web).

## Part 47 — v1.86.10 Canon CR3 Parser Fix, Zero-Copy Imports, ENOSPC Protection & IndexedDB Resilience
- **Canon `.CR3` ISO-BMFF Decoder & Import Throughput (`server/imageOps.ts`)**:
  - Added Canon `CTBO` 64-bit offset-table parsing, explicit `85c0b687-...` / `eaf42b5e-...` UUID handling, `PRVW`/`THMB` header parsing, and `mdat`-skipping during container/fallback scans (fixes `ERR_IMPORT_DECODE_FAILED` caused by `mdat` false-marker hits exhausting the scan cap).
  - Skipped TIFF/DNG demosaic checks for ISO-BMFF containers (`.CR3`/`.HEIC`/`.HEIF`), added tail-first fallback scanning, and moved uploaded multer temp files via `rename` instead of writing duplicate copies.
- **Zero-Copy Desktop Linking & `ENOSPC` Early-Stop (`server/db.ts`, `server/photos.ts`, `electron/preload.cjs`, `public/static/js/53-drag-drop.js`, `public/static/js/02-masks.js`)**:
  - Added `source_path` column migration & `resolveOriginalPath()` across all server routes so native desktop folder imports and drag-and-drop link originals in place (`0` bytes of RAW duplicated onto `C:`), while preserving external source files on catalog deletion.
  - Added stale import temp cleanup, `statfsSync` disk-space pre-checks, immediate `ENOSPC` early-stop with remaining files queued for **Retry**, `batch=1` auto-backup throttling, and 4s mid-import refresh throttling.
- **IndexedDB `"Connection is closing."` Fix (`public/static/js/18-indexeddb-offline.js`)**:
  - Added `db.onclose`/`onversionchange`/`onerror` reset handlers, deduplicated `openPromise`, a shared `runIdbOp` retry-once transaction helper with `onabort`/`onerror` handling, and paused `/photos` caching during active imports (`window.__SG_IMPORT_ACTIVE__`).

## Part 46 — v1.86.9 Repository Migration (`photorium-app/Photorium-Studio`) & Update Diagnostics
- **Repository & Release Feed Migration (`electron-builder.yml`, `electron/main.cjs`, `server/publish.ts`, `public/static/js/18-indexeddb-offline.js`, `index.html`, `landing.html`)**:
  - Migrated all GitHub Releases, delta manifest, auto-update, and native installer download URLs from `Kirollos000/ShutterGlass-Studio` to `photorium-app/Photorium-Studio`.
  - Added `master`/`main` raw & jsDelivr mirror fallbacks, `GH_TOKEN`/`GITHUB_TOKEN` auth header pass-through, `no_releases` public-repo diagnostic differentiation, and truthful `#dsk-runtime-pill` release status indicator.

## Part 45 — v1.86.8 Canon CR3 ISO-BMFF Decoder, Drag & Drop, Universal Retry, Android APK & NSIS Fix
- **Canon `.CR3` ISO-BMFF Decoder, Recursive Folder Import & SQLite Lock Safety (`server/imageOps.ts`, `server/sqliteAdapter.ts`, `server/db.ts`, `server/photos.ts`)**:
  - Added full ISO-BMFF box traversal (`ftyp`/`moov`/`trak`/`uuid`/`CTBO`/`PRVW`/`THMB`) with strict JPEG EOI framing so large batches of Canon `.CR3` files import cleanly without false SOI truncation or buffer decode failures.
  - Finalized `node-sqlite3-wasm` prepared statements safely, added busy-lock retries and transaction-safe auto-backup scheduling, and protected `/photos` against HTTP 500 contention errors during heavy batch imports.
- **Drag & Drop & Universal Retry Buttons (`public/static/js/53-drag-drop.js`, `52-error-notifier.js`, `04-library.js`, `02-masks.js`, `18-indexeddb-offline.js`, `12-gemini-studio.js`)**:
  - Added full-window drag-and-drop for images, nested folders (`webkitGetAsEntry`), and `.lcp`/`.xml`/`.json`/`.xmp`/`.cube` preset/lens profiles alongside one-click **Retry** buttons on every failed operation and update check.
- **Update Feed Fallthrough, Android APK Parsing & Windows Installer Launch (`server/publish.ts`, `electron/main.cjs`, `electron/installer.nsh`, `android/app/src/main/AndroidManifest.xml`, `scripts/generate-clean-apk.py`)**:
  - Fixed update diagnostics (`targetLabel`, custom-feed fallthrough to GitHub Releases/Tags/Mirrors), removed `android:maxSdkVersion` & bumped Android `minSdkVersion` 24 / `targetSdkVersion` 34 (`1.86.8`), and configured NSIS Finish page to launch `Photorium.exe` directly.

## Part 44 — v1.86.2 Beginner Mode Stability, Runtime Simulator & Tool Guard Release
- **ResizeObserver Loop Elimination (`public/static/js/01-layers.js`, `17-responsive-shell.js`, `16-onboarding-academy.js`)**:
  - Scheduled `#top` and responsive dock `ResizeObserver` CSS updates in `requestAnimationFrame` with height-change guards and deferred `setUiMode` layout refreshes so switching to `Mode: Beginner` produces zero `ResizeObserver loop completed with undelivered notifications.` errors.
- **Interactive Runtime Mode Simulator & Prerequisite Guards (`public/static/js/37-native-runtime-bridge.js`, `06-ai-batch-2.js`, `03-autoedit-pure.js`, `08-lrc-pro.js`, `07-layers-2.js`)**:
  - Kept `#sg-rt-mode-select` enabled in native Electron/Tauri/Capacitor shells to preview Lightweight Web gating with live status feedback while preserving native local capabilities; wired `baiux` Upscale AI engine `onchange`, auto-enabled Lens Blur with Mask 1 prerequisite guidance on `apm`, guarded `sgSetSoftProof` & `One-Tap AI Auto Enhance` against empty-library calls, and unlocked `gen_scene` Built-in Offline fallback via `builtInSceneEdit()`.

## Part 43 — v1.86.1 Before/After AI Split Preview, PC-Aware Local AI Packages & Rollback Delta Updater
- **Interactive Before/After Split & AI Detail Preservation (`public/static/js/02-masks.js`, `03-autoedit-pure.js`, `server/ai.ts`)**:
  - Upgraded the Develop Before/After split (`#dv` / `#dvb` / `#sv`) to compare original/pre-AI vs AI-edited images smoothly with keyboard scrubbing (`ArrowLeft`/`ArrowRight`), live percentage labels, and preserved micro-detail/crisp edges across `autoAI`, `enhanceAI`, and offline `builtInSceneEdit`.
- **No-Op Control Wiring, CSS Safety & Balanced Viewport (`electron/main.cjs`, `src/main.tsx`, `index.html`, `01-layers.js`, `04-library.js`, `07-layers-2.js`, `08-lrc-pro.js`, `13-lens-overlay.js`, `35-smart-select-ai.js`, `46-adobe-killer-suite.js`, `11-lrc-2026-ultra.css`, `09-cloud-sync.css`)**:
  - Enforced cross-context `globalThis.CSS` / `sgEscapeCssSelector` globals so zero `ReferenceError: CSS is not defined` failures occur across menus and selectors, wired `#pt` Panels, `Select`, `Lens B/A`, `Soft Proof (S)`, multi-select Library quick-cull (`★/✓/✕`), and softened dark viewport dimming / Book highlight clipping (`#ebe7de`).
- **Expanded 15-Model Local AI Catalog, PC-Aware Packages & Transactional Rollback Updater (`server/ai.ts`, `server/publish.ts`, `electron/main.cjs`, `07-layers-2.js`, `18-indexeddb-offline.js`, `index.html`)**:
  - Added hardware telemetry (`cpuCount`, `ramGb`, `freeRamGb`, `diskFreeGb`, GPU/VRAM), 15 Local AI models + 3 **Local AI Packages** (`Speed`, `Balanced`, `Quality`) with **"Recommended for Your PC"** compatibility verdicts, **Check for Latest Version** / **Update Now** inside `#desktop-dlg` alongside Desktop & Android APK routing, and automatic file-level rollback on failed/partial delta writes.

## Part 42 — v1.86.0 Studio Reliability, Built-in Offline Scene AI & Differential Updater
- **Root-Cause No-Op & Precondition Fixes (`public/static/js/07-layers-2.js`, `server/ai.ts`, `public/static/js/34-lens-filters-eraser.js`, `public/static/js/03-autoedit-pure.js`, `public/static/js/16-onboarding-academy.js`, `public/static/js/02-masks.js`, `public/static/js/08-lrc-pro.js`)**:
  - Auto-loads active photo for generative edits, Object Eraser (`✦ Eraser`), One-Tap AI Auto Enhance, and Undo/Redo; added `builtInSceneEdit()` offline engine in `server/ai.ts` for `replace_background`, `change_sky`, `relight`, and `extend_canvas`; updated quick-cull `★/✓/✕` buttons in-place without breaking `:focus-within`.
- **Select Controls, CSS Polyfill & Tour/Dialog Isolation (`public/static/js/05-ai-batch.js`, `06-ai-batch-2.js`, `12-gemini-studio.js`, `24-quantum-studio-2.js`, `25-lrc-parity-quantum3.js`, `28-release-onboarding.js`, `src/App.tsx`, `index.html`)**:
  - Unlocked `'ai'` `<option>` in `baium`/`upm` with automatic standard fallback, added `role="status"` and `data-selected-*` telemetry across selectors, suppressed unintended webdriver/guest tour popups, and added clean `window.closeActiveStudioModals()` cleanup on tab switches.
- **Differential Update Surfacing & Parity (`public/static/js/18-indexeddb-offline.js`, `public/static/js/10-publish-ready.js`, `electron/main.cjs`, `server/publish.ts`, `scripts/generate-delta-manifest.mjs`)**:
  - Exposed **"Check for update"** / **"Update now"** across the Topbar, Settings Diagnostics, Help shortcuts dialog, and Profile Releases; fixed Service Worker `CLEAR_DELTA_CACHE` URL list handling and Capacitor Android delta vs APK routing.

## Part 41 — v1.85.0 Differential Delta Auto-Updater & Studio CDP Reliability Release
- **True Differential / Delta Auto-Updater (`scripts/generate-delta-manifest.mjs`, `electron/main.cjs`, `electron/preload.cjs`, `server/publish.ts`, `public/static/js/18-indexeddb-offline.js`)**:
  - Generates per-file SHA-256 delta manifests (`public/static/data/delta-manifest.json` & `dist-native/delta-manifest.json`) and `.blockmap` / `latest*.yml` descriptors so installed NSIS/DMG/AppImage, portable ZIP, unpacked, and server deployments only download changed files.
  - Added `/api/updates/delta-manifest`, `/api/updates/file`, `/api/updates/check`, and `/api/updates/apply-delta` routes alongside Electron IPC handlers with progress events, atomic staging, SHA-256 verification, verified delta overlay mounting in `userData/updates/overlays/`, and strict `library/` + SQLite DB preservation.
  - Upgraded the in-app **Update Available** banner and Profile updates panel to show exact delta file count and byte savings plus one-click **Update Now** and **Restart & Apply**.
- **CDP Evaluation Fixes Across Library, Develop, Map & Book (`index.html`, `electron/preload.cjs`, `04-library.js`, `08-lrc-pro.js`, `02-masks.js`, `07-layers-2.js`, `10-publish-ready.js`, `22-lrc-2026-ultra.js`, `28-release-onboarding.js`, `46-adobe-killer-suite.js`, `06-gemini-studio.css`)**:
  - Added cross-context `CSS.escape` / `CSS.supports` polyfills, fixed async dialog race in `sg-pub-dlg` (`Lights Out` / `Profile VIP`), eliminated `sg-first-run-tour-fallback` auto-popup interference, balanced Book `✦ Gemini Studio` dialog brightness/backdrop, and connected quick-cull, Library `All`, AI Engine `<select>`, and Undo/Redo controls with live status feedback.

## Part 40 — Live Cloudflare Worker Whop Membership Verification & Firebase Functions Cleanup
- **Live Cloudflare Worker Verification (`src/services/whopService.ts`, `src/firebase-bridge.ts`, `firestore.rules`)**:
  - Switched Whop membership verification strictly to the live Cloudflare Worker endpoint `https://photorium-verify.kiroemad374.workers.dev` (`POST` with `Content-Type: application/json` and `{ membershipId }` JSON body, zero trailing slash).
  - Removed unused Firebase Cloud Functions boilerplate (`functions/`) and `/api/verify-whop` hosting rewrites from `firebase.json` while keeping Firebase Authentication and Firestore database sync completely intact.
  - Persists verified `membershipId` (`mem_...`), `status`, `planId`, and `renewsAt` to localStorage and the user's Firestore billing profile (`users/{uid}/billing/state`), with silent startup/sign-in re-verification and clean error feedback when inactive.
  - Updated Capacitor (`capacitor.config.ts`) and Tauri v2 CSP (`src-tauri/tauri.conf.json`) allowlists to permit `https://photorium-verify.kiroemad374.workers.dev` while purging legacy Paddle origins and ensuring zero client `WHOP_API_KEY` references.
- **Pricing, Grandfather Protection & Support (`public/pricing.html`, `public/static/js/10-publish-ready.js`)**:
  - Confirmed two recurring plans via `https://whop.com/photorium-2/photorium-subscription/` (opened in a new browser tab/external window): **Monthly Plan ($10/month)** and **Annual Plan ($100/year, Save $20/yr)**, with offline local storage preserved for basic library functions.
  - Enforced the Grandfather Rate Protection notice (*"Existing active subscribers receive a permanent 50% discount on any future price increases."*) and `photorium.app.help@gmail.com` for all support and billing inquiries.

## Part 39 — Whop Subscription Checkout & Complete Paddle/Stripe Removal
- **Frontend & Server Whop Integration (`src/services/whopService.ts`, `server/publish.ts`, `public/static/js/10-publish-ready.js`, `src/components/Onboarding.tsx`)**:
  - Removed all Paddle and Stripe checkout scripts, webhook routes, and SDK dependencies, as well as all course bundle references.
  - Standardized recurring plans strictly to two tiers via `https://whop.com/photorium-2/photorium-subscription/`:
    - **Monthly Plan**: `$10/month`
    - **Annual Plan**: `$100/year (Save $20/yr)`
  - Added Grandfather Rate Protection notice: *"Existing active subscribers receive a permanent 50% discount on any future price increases."*
  - Opens Whop checkout cleanly in a new browser tab/external window across Web, Tauri, and Capacitor apps.
  - Added an **Activate Whop Membership** input (`mem_...`) and **Activate** button in Account / Subscription and Sign-In dialogs with silent startup re-verification and persisted local/profile entitlement, plus **Continue with Offline Basic Library** localStorage access.
  - Standardized all billing and support inquiries to `photorium.app.help@gmail.com`.

## Part 38 — Paddle-Compliant Pricing Page, 14-Day Refund Policy & Removal of Learning Academy
- **Public Dedicated Pricing Page for Paddle Domain Verification (`public/pricing.html`, `server.ts`)**:
  - Created a public, standalone pricing page at `/pricing` displaying Pro Monthly ($10/mo) and Pro Annual ($100/yr) with 7-day free trial details.
  - Included the required Paddle Merchant of Record legal disclosure: *"Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders."*
  - Detailed feature matrices, Grandfathered 50% price protection rules, and interactive billing FAQs.
- **Public Dedicated 14-Day Refund Policy (`public/legal/refund-policy.html`, `server.ts`)**:
  - Published a formal Refund and Cancellation Policy at `/refund` and `/refund-policy` guaranteeing a 100% money-back refund within 14 calendar days.
  - Included step-by-step refund submission instructions via `photorium.app.help@gmail.com` and Paddle buyer assistance (`https://paddle.net`).
- **Complete Removal of Learning Academy from Studio & Plans**:
  - Removed the Learning Academy tab from the navigation bar, removed course references from welcome prompts, and pruned `beginner_learning` from `BILLING_PLANS`.
  - Subscriptions and billing interfaces are now strictly focused on the professional photo editor & darkroom studio (Pro Monthly $10/mo, Pro Annual $100/yr).
- **Public Compliance Routes (`server.ts`, `server/publish.ts`)**:
  - Registered unauthenticated public routes for `/pricing`, `/refund`, `/refund-policy`, `/terms`, and `/privacy` ensuring instant 200 OK access for Paddle compliance crawlers.

## Part 37 — Real-Time CRDT Multi-Device Room Sync, Tethered Live View & Focus Stacking, WebGPU 3D LUT/NLM Denoising & Display P3 Wide-Gamut
- **Real-Time CRDT Multi-Device Room Sync (`server/crdtServer.ts`, `server.ts`, `public/static/js/43-crdt-sync.js`)**:
  - Implemented Server-Sent Events (SSE) live rooms (`/api/sync/stream`) and delta endpoints (`/api/sync/delta`) with SQLite persistence in `crdt_documents`.
  - Automatically merges concurrent slider adjustments with sub-60ms debounced broadcast and displays live peer indicators (`● 2 Devices Synced`).
- **Tethered Live View Viewfinder & Automated Macro Focus Stacking (`src/platform/cameraTether.ts`, `public/static/js/42-webusb-tether.js`)**:
  - Added live viewfinder frame decoding (extracting JPEG SOI 0xFFD8 to EOI 0xFFD9) rendering real-time 30 FPS video frames onto the tether modal canvas.
  - Implemented PTP motor focus stepping (0x9205) and automated focus bracket shooting (3, 5, 10, 20 frames) with mechanical settling delays and automatic library ingestion.
- **WebGPU WGSL 3D LUT Film Emulation & Spatial NLM RAW Denoising (`src/platform/webgpuCompute.ts`, `public/static/js/44-webgpu-compute.js`)**:
  - Added `WGSL_3D_LUT_COMPUTE` shader with 16x16 workgroups executing trilinear 3D texture interpolation for cinema film print emulations.
  - Added `WGSL_NLM_DENOISE_COMPUTE` shader with spatial 7x7 search windows and 3x3 patch similarity kernels to wipe high-ISO sensor noise while preserving sharp edge detail.
- **Display P3 Wide-Gamut Color Management Pipeline (`src/platform/colorSpace.ts`, `public/static/js/45-display-p3-pipeline.js`, `index.html`)**:
  - Added hardware gamut detection (`(color-gamut: p3)`) and Display P3 canvas buffer allocation delivering ~25% wider color volume on OLED and Apple Liquid Retina XDR screens.
  - Added Bradford D65 sRGB-to-Display P3 matrix transformations and interactive top-bar proofing toggle.
- **Strict Compliance**:
  - Strictly excluded P3 (Interactive Academy Course Launch), preserving the $12/mo Course + Standard plan in "Coming Soon" state with no pricing contradictions.

## Part 36 — Direct WebUSB / PTP Camera Tethering, CRDT Slider-Level Delta Sync & WebGPU Compute Pipeline
- **Phase 1 (P1) — Direct WebUSB / PTP Camera Tethering (`src/platform/cameraTether.ts`, `public/static/js/42-webusb-tether.js`)**:
  - Implemented Picture Transfer Protocol (PTP v1.1 / ISO 15740) container serialization (`buildPtpCommand`, `parsePtpPacket`, `decodePtpString`) over WebUSB with 12-to-32 byte little-endian headers.
  - Added multi-vendor support for Sony, Canon, Nikon, Fujifilm, Panasonic, Olympus, Pentax, Hasselblad, and Leica.
  - Built an in-app Camera Tether modal (`#sg-tether-dlg`) with live status polling, remote shutter release (`InitiateCapture` 0x100E), and hardware-accurate simulated fallback.
- **Phase 2 (P2) — CRDT Slider-Level Delta Synchronization (`src/platform/crdtSync.ts`, `public/static/js/43-crdt-sync.js`)**:
  - Created granular slider-level Last-Write-Wins (LWW) registers with Lamport logical clocks and deterministic lexical client ID tie-breaking.
  - Guaranteed commutative and associative 3-way delta state merging across simultaneous mobile and desktop edits with zero wholesale overwrite data loss.
- **Phase 4 (P4) — WebGPU WGSL Compute Pipeline (`src/platform/webgpuCompute.ts`, `public/static/js/44-webgpu-compute.js`)**:
  - Implemented modern WebGPU compute passes using 16x16 workgroups in WebGPU Shading Language (WGSL) for 8K parallel image processing.
  - Integrated parallel tone and color grading math (exposure, contrast, highlights, shadows, white balance, vibrance, saturation) with automated fallback to WebGL2 in non-WebGPU environments.
- **Constraint Compliance**:
  - Strictly excluded P3 (Interactive Academy Course Launch), retaining the $12/mo Course + Standard plan in "Coming Soon" state with zero pricing contradictions and preserving all existing feature parity.

## Part 35 — Sensor-Level RAW Demosaic Engine, Web Worker Compute Pool, Unified Reactive State & Headless E2E Suite
- **Phase A — Sensor-Level RAW Demosaicing & 14-Bit Highlight Recovery (`src/platform/rawPipeline.ts`, `public/static/js/39-raw-wasm-engine.js`)**:
  - Implemented high-precision edge-directed Bayer demosaicing (RGGB/BGGR/GRBG/GBRG) with 14-bit black/white level normalization, camera matrix XYZ-to-sRGB calibration, and chromaticity-guided highlight reconstruction for blown channels.
- **Phase B — Dedicated Web Worker Compute Pool with Zero-Copy Buffers (`public/static/js/worker-compute.js`, `public/static/js/40-worker-offload.js`)**:
  - Offloaded heavy CPU operations (demosaicing, 256-bin RGB/Luminance histograms, Laplacian blur detection, and inpainting) to concurrency-scaled Web Workers via zero-copy `Transferable ArrayBuffers`, guaranteeing non-blocking 60–120 FPS UI performance.
- **Phase C — Unified TypeScript Reactive State Hub (`src/platform/unifiedState.ts`, `public/static/js/41-unified-state-bridge.js`)**:
  - Created a strongly typed, single-source-of-truth reactive state hub (`window.sgState` / `photoriumStore`) synchronizing runtime modes, compute status, auth entitlements, and photo histories across modern and legacy modules with zero breaking changes.
- **Phase D — Automated Headless Stress & E2E Validation Harness (`scripts/stress-e2e-test.ts`, `package.json`)**:
  - Built an automated end-to-end verification harness executing sensor demosaicing tests, reactive selector assertions, Tauri/Capacitor configuration audits, and client zero-admin-literal security checks.

## Part 34 — Simplified & Reordered UI Workspace, Collapsible Tool Groups & Non-Intrusive Assistants
- **Simplified & Reordered First-Look Workspace (`public/static/css/21-ui-simplification.css`, `public/static/js/38-ui-simplification.js`, `index.html`)**:
  - Reorganized and grouped technical panels and heavy tools into clean, calm, collapsible accordion sections (`.sg-section-group`) with friendly headers and plain-language helper hints.
  - Added an **Essential Focus vs. Full Pro Studio** workspace mode toggle at the top of the Develop sidebar so users can start editing immediately without visual overwhelm while keeping every single tool and feature 100% accessible and functional (zero deletion).
- **Intuitive Discovery & Non-Intrusive Assistants**:
  - Streamlined helper elements (such as the roaming AI companion robot, tip cards, and contextual action menus) with polite, subtle placement and easy minimize/snooze/dismiss controls.
  - Balanced typography and contrast across darkroom themes and workspace color customizers for optimal visual comfort around the photo canvas.

## Part 33 — Tauri v2 & Capacitor Cross-Platform Native Stack, Web vs. Local App Architecture & Security Hardening
- **Tauri v2 Desktop & Capacitor Mobile/Tablet Stack (`src-tauri/`, `capacitor.config.ts`, `STORE-RELEASE-GUIDE.md`)**:
  - Standardized the cross-platform native wrapper on **Tauri v2** for Windows (MSIX/NSIS), macOS (DMG/App Store), and Linux (AppImage/DEB), and **Capacitor** for iOS App Store and Android Google Play.
  - Configured strict least-privilege Tauri capabilities (`default.json`), platform-specific privacy manifests (`PrivacyInfo.xcprivacy`), scoped permissions, and updater endpoints (`/api/app/updates.json`).
- **Web App vs. Full Downloadable App Architecture (`src/platform/runtimeBridge.ts`, `public/static/js/37-native-runtime-bridge.js`)**:
  - Implemented a clean dual-runtime mode where **AI Studio Preview & native builds default to `full_downloadable`** (immediate feature access), while offering a Settings toggle to switch to `web_lightweight` mode (which opens a dedicated **"Download the App to Use"** modal `#sg-download-gate-dlg` on heavy local workflows).
- **Memory Safety & GPU Leak Prevention (`30-timelapse-subject-lock.js`, `32-gpu-acceleration.js`, `33-ai-style-studio.js`, `35-smart-select-ai.js`, `36-ai-file-sorter-window.js`)**:
  - Reused scratch canvases, tracked and revoked all blob URLs via `window.sgResourceGuard`, stopped media recorder streams, deduplicated WebGL context listeners using `WeakSet`, and added bounded LRU decal cache eviction (`MAX_DECAL_CACHE = 24`).
- **Security Hardening (`server/publish.ts`, `server/defender.ts`, `src/firebase-bridge.ts`, `firestore.rules`)**:
  - Removed all hardcoded admin email literals from client bundles and public assets, enforcing secure server-side owner admin resolution via Firestore `/admins/{uid}` and environment allowlists (`OWNER_ADMIN_EMAILS`).
  - Strengthened downloadable ZIP archives (`/api/desktop/export.zip`) to exclude sensitive files (`.env*`, `*.pem`, `*.key`, `*.db*`, `server_config.json`, `.sg-integrity.json`) and heavy build directories while tracking critical app files in Photorium Defender v2.

## Part 32 — Circle / Area Smart Selection + Contextual Actions & In-App AI File Sorter Window
- **Circle / Area Smart Selection (`public/static/js/35-smart-select-ai.js`, `public/static/css/19-smart-select-sorter.css`, `server/ai.ts`)**:
  - Added multi-platform triggers: **`Shift + S`** keyboard shortcut (added to `?` Keyboard Shortcuts modal & tooltips) + top toolbar `Select` button on **Desktop**, plus dedicated `Smart Select` dock/toolbar button and **480ms canvas long-press touch hold** on **Mobile**.
  - Supports **Circle / Freehand Lasso** and **Box Area** selection with an animated gradient halo stroke and smart heuristic + AI region classification (`/api/ai/analyze-region`).
  - Displays a floating contextual **Smart Action Menu** right near the selected region with:
    - **Edit / Replace Text**: Seamlessly cleans original pixels via `/api/ai/object-erase` and applies a non-destructive typographic overlay decal (`V.smartOverlays`) rendered in live 60fps view and baked identically into full-resolution exports.
    - **Copy Signature** & **Copy Stamp / Seal**: Isolates foreground cursive ink or chromatic seals onto a true alpha-transparent PNG, copies directly to OS clipboard, saves into Photorium's persistent **Extracted Marks Bank**, and enables 1-click **Paste on Photo** or **Set as Export Watermark**.
    - **Ask / Send to In-App AI**: Crops the region for instant AI inspection via Gemini Vision / CV telemetry, applies 1-click suggested tweaks, erases distractions, or forwards the cropped region directly into Docked AI Chat (`/chat`).
    - **Crop to Selection**, **Duplicate Cutout Layer**, **Copy Selection**, and **Save Cutout to Library** (`/api/compose/save`).
- **In-App AI File Sorter Window & Two-Folders Visual Identity (`public/static/js/36-ai-file-sorter-window.js`, `server/sorter.ts`)**:
  - Upgraded **AI File Sorter** triggers across Library sidebar, `Library ▼` dropdown, Smart Tool Search, and Mobile Tools with a clean **two-folders inline SVG icon**.
  - Built a full in-app **AI File Sorter** window supporting both **Photorium Library photos** (`filetype`, `date`, `scene`, `duplicates`, `blur`, `camera`, `orientation`, `bw`, `under`/`over` + custom rules via `/api/sort/preview` & `/api/sort/apply` with full Undo) and **Local Computer Folders & Files** (via `showDirectoryPicker()`, `<input webkitdirectory>`, file picker, and drag-and-drop).
  - Previews the entire proposed destination folder hierarchy and tabular file counts before confirming, and executes cleanly to **Library Collections**, **Organized Disk Folders**, **Library Import**, or **Organized Offline ZIP Download**.

## Part 31 — Physical Optical Lens Filters & Samsung-Style Object Eraser
- **Physical Optical Lens Filters (`public/static/js/08-lrc-pro.js`, `public/static/js/34-lens-filters-eraser.js`, `public/static/css/18-lens-filters-eraser.css`)**:
  - Added optically modeled GPU WebGL2 shaders executing both in live 60fps preview and full-resolution exports:
    - **Circular Polarizer (CPL)**: Rotatable filter ring angle obeying Malus's law ($\cos^2$), cutting non-metallic Fresnel specular glare/veil while deepening Rayleigh-scattered blue sky/water and punching glossy foliage cuticles while preserving skin tones.
    - **Graduated ND (GND)**: Up to 4.0 stops with rotatable horizon angle, vertical horizon position (with transient visual alignment guide during drag), and Soft, Medium, Hard, and Reverse sunset transition curves.
    - **Solid Neutral Density (ND)** & **Long-Exposure Silk**: 0–10 stops with optional Auto Shutter Exposure Compensation and directional water/cloud long-exposure motion smoothing.
    - **Starburst Cross-Screen Diffraction**: Configurable 4-, 6-, or 8-point diffraction spikes radiating from specular highlights at rotatable grating angles.
    - **Screw-In Optical Glass Filters**: UV/Haze Cut, 81A/81B Warming, 80A/85B Cooling, Didymium Redhancer, FL-D Fluorescent Neutralizer, Infrared R72 (720nm Wood Effect B&W), Kodak Aerochrome 1443 (IR False Color), plus Black Pro-Mist.
- **Samsung-Style Object Eraser (`server/ai.ts`, `public/static/js/34-lens-filters-eraser.js`, `public/static/js/04-library.js`)**:
  - Added interactive canvas selection supporting **Tap to Auto-Select**, **Circle / Lasso around object** (edge-snapped polygon refinement), and **Brush Add/Subtract**, plus one-click **Erase Shadows** (texture-preserving harmonic illumination lifting) and **Erase Reflections** (additive glare veil suppression).
  - Powered by a multi-scale Criminisi structure-priority exemplar + Poisson border-relaxation solver (`/api/ai/object-erase`, `/api/gen/sam-mask`) that removes objects non-destructively in place via `V.erases`, supports `Ctrl+Z` Undo / `Ctrl+Y` Redo / `\` Before / `Y` Split, excludes erased patches from Copy/Paste edits, and renders identically into full-resolution 16-bit exports.

## Part 30 — AI Style Studio, "Add Your..." Custom Creator Learner & Scene-Aware "My Style"
- **"Add Your..." — Custom Creator / Editor Style Learner (`server/ai.ts`, `public/static/js/33-ai-style-studio.js`, `public/static/css/17-ai-style-studio.css`)**:
  - Added a prominent **AI Style Studio** and **+ Add Your...** entry right beside `Auto AI edit`, in `AI & Academy ▼`, in `AI Batch`, in Smart Tool Search, and in the Lightroom Mobile `Auto` / `Tools` panels.
  - **Option A — Search by Name**: Looks up any creator, cinematographer, or editor name safely via `/api/ai/creator-style` (using Gemini structured inference when configured plus deterministic calibrated synthesis fallback) to extract color palette swatches, tonal curve, shadow/highlight roll-off, warmth, and grain.
  - **Option B — Paste Page / Channel / Video Link + Browser Video/Frame Sampling**: Validates external URLs against SSRF (HTTP/HTTPS only, blocking private/loopback/metadata IPs), safely extracts OpenGraph/oEmbed metadata & thumbnail pixel stats on the server, and includes a seamless browser-side multi-frame `.mp4`/`.mov`/`.webm`/image pixel sampler fallback when remote platforms block scraping.
  - Custom creator profiles can be previewed, refined with live sliders, applied at 0–100% intensity, saved locally, or deleted anytime.
- **Famous Editors Roster & Intensity Control (`public/static/js/33-ai-style-studio.js`)**:
  - Expanded the curated roster to **16 renowned styles** across genres (*Roger Deakins*, *Peter Lindbergh*, *Sean Tucker*, *Wes Anderson*, *Brandon Woelfel*, *Fan Ho*, *Ernst Haas*, *Kodak Portra 400*, *Ansel Adams Zone System*, *Sebastião Salgado*, *Henri Cartier-Bresson*, *Steve McCurry*, *Saul Leiter*, *Denis Villeneuve & Greig Fraser*, *Peter McKinnon*, *Annie Leibovitz*) calibrated directly to the WebGL2 shader pipeline (8-channel monochrome darkroom mixes, HSL split curves, 4-way color wheels, camera calibration, halation, and grain) with clean B&W-to-color isolation, non-compounding 0–100% intensity blending, optional Auto AI tone calibration, and live Before/After preview comparison.
- **AI Batch Editing Integration (`index.html`, `public/static/js/05-ai-batch.js`, `public/static/js/06-ai-batch-2.js`)**:
  - Integrated **AI Style Studio (Famous & Custom Creators)** and **Scene-Aware "My Style"** directly into Library AI Batch Editing (`#baid`) with per-photo exposure/WB calibration, shoot WB consistency, skin/highlight safety guardrails, live progress/cancel, and full non-destructive undo.
- **Scene-Aware Continuous "My Style" Learning & Community Style DNA (`public/static/js/33-ai-style-studio.js`)**:
  - Categorizes open photos into **Portrait**, **Landscape**, **Night / Low-Light**, **Architecture & Street**, and **General** using `analyze()` telemetry and learns personal slider adjustments separately per scene, upgrading `My style (Scene)` in AI Chat and AI Batch.
  - Added Community Style DNA packs plus strictly schema-validated, clamped, parameter-only JSON import/export (including full HSL, 4-way grading, and B&W mixes with zero private photos or user data).

## Part 29 — Updated Subscription Pricing ($10/mo, $100/yr), Course Plan ($12/mo Coming Soon) & Grandfathered Half-Increase Policy
- **Updated Subscription Pricing (`server/publish.ts`, `src/firebase-bridge.ts`, `src/components/Onboarding.tsx`, `public/static/js/10-publish-ready.js`, `public/static/js/28-release-onboarding.js`)**:
  - Updated all pricing to **$10 / month** for Pro Monthly and **$100 / year** for Pro Annual (saving $20/year vs monthly), with zero mentions of old $35 pricing.
  - Introduced the **Course + Standard Plan at $12 / month** (recurring monthly subscription while user has not yet completed the course).
- **Course + Standard Plan "Coming Soon" Behavior (`public/static/js/10-publish-ready.js`, `server/publish.ts`)**:
  - Selecting the Course + Standard Plan ($12/mo) triggers a dedicated "Coming Soon" state/modal explaining that the 14-Level Academy course and AI Tutor certification are currently in final production, smoothly guiding users to active Pro Monthly ($10/mo) or Pro Annual ($100/yr) options.
- **Grandfathered Half-Increase Policy for Existing Subscribers (`server/publish.ts`, `src/components/Onboarding.tsx`, `public/static/js/10-publish-ready.js`, `public/legal/terms-of-service.html`)**:
  - Established and documented Photorium's Grandfathered Half-Increase Policy: existing subscribers pay only **50% (half) of any future price increase** above their grandfathered rate (e.g., if the $10/mo plan increases to $15/mo, grandfathered members pay only $2.50 of the $5 increase, renewing at $12.50/mo).

## Part 28 — 3-Way Compute Engine Selector (GPU 100%, CPU 100%, and Both / Hybrid)
- **Compute / Processing Engine Selector (`public/static/js/32-gpu-acceleration.js`)**:
  - Added a dedicated settings selector allowing users to switch between three explicit modes: **GPU 100%** (exclusive hardware shaders), **CPU 100%** (pure software pipeline), and **Both (Hybrid GPU + CPU for Maximum Performance & Speed)**, persisted via `localStorage` (`sg.compute.engine`) with live status indicators and browser sandbox safety notes.

## Part 27 — Full GPU-Accelerated Rendering Pipeline & Graphics Card / GPU Mode Selector
- **Full GPU-Accelerated Rendering Pipeline (`public/static/js/32-gpu-acceleration.js`, `public/static/css/16-gpu-acceleration.css`)**:
  - Routed live image adjustments through hardware-accelerated WebGL2 shaders with floating-point/half-float texture support (`RGBA16F`), ensuring 60fps+ smooth interaction and precise highlight/shadow roll-off.
- **Settings Graphics Card / GPU Mode Selector (`public/static/js/32-gpu-acceleration.js`)**:
  - Added a dedicated GPU settings section allowing users to choose between **Auto**, **High-Performance GPU**, **Low-Power / Balanced GPU**, and **Compatibility Mode**, with live renderer status and `localStorage` persistence.
- **Smart GPU Memory Management & Automatic Safeguards (`public/static/js/32-gpu-acceleration.js`)**:
  - Implemented automatic context loss/restoration listeners (`webglcontextlost` / `webglcontextrestored`) and safe fallback pipelines.

## Part 26 — Smart Tool Search, Background Customization, AI-First Contact Us & Multi-Language Support
- **Smart Tool Search & Autocomplete (`public/static/js/31-photorium-upgrades.js`, `public/static/css/15-photorium-upgrades.css`)**:
  - Added a fast smart search bar (`#sg-tool-search`) in the top header indexing 80+ tools, panels, presets, and pro features across develop, mask, upscale, culling, export, and settings with instant autocomplete suggestions (`#sg-tool-sugg`) and smooth navigation.
- **Workspace Background & Color Customization (`public/static/js/31-photorium-upgrades.js`, `public/static/css/15-photorium-upgrades.css`)**:
  - Added backdrop personalization supporting curated preset colors, a full color picker, custom background image uploads, and 1-click default reset.
- **AI-First "Contact Us" Flow with Email Escalation (`public/static/js/31-photorium-upgrades.js`, `public/static/css/15-photorium-upgrades.css`)**:
  - Added an interactive AI support assistant chat answering product, RAW, billing, and VIP queries, with direct email escalation targeting `photorium.app.help@gmail.com`.
- **Multi-Language Support in Settings (`public/static/js/31-photorium-upgrades.js`)**:
  - Added a language selector supporting English, Arabic (with RTL layout), French, Spanish, and German with preference persistence in `localStorage`.

## Part 25 — Paddle Global Billing, Facebook & Apple OAuth, Time-Lapse Subject Lock & Multi-Format EXIF/GPS/XMP Export Suite
- **Paddle Global Billing & Local Currency Checkout (`server/billing.ts`, `server/server.ts`, `public/static/js/10-publish-ready.js`)**:
  - Integrated Paddle as the primary global checkout and subscription billing provider alongside Stripe, supporting localized currencies, automated sales tax/VAT collection, and USD settlement while keeping subscription entitlements, 7-day trials, and standalone 'Ask for Lifetime Access' VIP requests fully operational.
- **Facebook & Apple OAuth Authentication Providers (`src/firebase-bridge.ts`, `public/static/js/14-firebase-bridge.js`, `public/static/js/10-publish-ready.js`)**:
  - Added Facebook (`email`, `public_profile`) and Apple (`email`, `name`) OAuth sign-in providers alongside Google and Email/Password with robust fallback mapping and secure Firebase auth credential syncing.
- **Time-Lapse Subject Lock Video Studio (`public/static/js/30-timelapse-subject-lock.js`, `public/static/css/13-studio-suite-pro.css`)**:
  - Built a dedicated video assembly tool combining multiple shots of the same subject taken at different times (morning to night) into a stabilized video sequence: computes gradient/saliency subject centroids, locks framing via smoothed alignment, blends perimeter edges via cosine alpha feathering over an atmospheric blurred backdrop, and exports real `.webm`/`.mp4` video via `MediaRecorder` + companion `.xmp` metadata sidecar.
- **Multi-Format Export & Metadata Preservation Suite (`server/metadata.ts`, `server/lrc.ts`, `server/photos.ts`, `public/static/js/29-metadata-export-suite.js`)**:
  - Upgraded JPEG, PNG (8-bit & 16-bit), WebP, TIFF (8-bit & 16-bit), and 16-bit Archival RAW Master TIFF exports to preserve original camera Make, Model, Lens, ISO, Shutter, FNumber, DateTimeOriginal, and GPS coordinates (with a clean "Strip GPS" toggle), while embedding non-visual XMP creator/copyright attribution without altering image pixels.

## Part 24 — Automatic Versioning, Release-Aware "What's New" Modal & First-Time Onboarding Comparison Tour
- **Automatic Version Tracking & Release Manifest (`releases.json`, `public/static/data/releases.json`, `scripts/sync-version.mjs`, `VERSION`, `package.json`)**:
  - Added SHA-256 source-fingerprint tracking (`.version-stamp.json`) inside `npm run build` (`scripts/sync-version.mjs`) and `npm run bump`, automatically incrementing releases (`1.0.0` → `1.1.0` → `1.2.0`...) and keeping `VERSION`, `package.json`, `releases.json`, and `index.html` metadata in sync.
  - Added public `/api/version/releases` and session-aware `/api/version/seen` endpoints (`server/publish.ts`, `server/db.ts` `user_seen_versions`) while preserving all existing Firebase Auth, Defender, and subscription locks.
- **Release-Aware "What's New" Modal & Version Badges (`public/static/js/28-release-onboarding.js`, `public/static/css/14-release-onboarding.css`)**:
  - Compares `currentVersion` against `localStorage` (`sg.lastSeenVersion`) and server-synced `user_seen_versions`, automatically popping up **What's New in v1.1.0** with Highlights, Improvements, Bug Fixes, and historical release tabs when users visit a newer build.
  - Added clickable `What's New` version pills in the status footer (`#sg-foot-wn-btn`), Account/Release dialog (`#sg-pub-wn-btn`), Sign-In gate (`.sg-pw-foot`), VIP/Founder member card (`#stpro-vip-ver-badge`), desktop `AI & Academy ▼` dropdown, and mobile Tools drawer (`#sg-more-sheet`).
- **3-Step First-Time Onboarding Tour & Adobe Lightroom Classic Comparison (`src/components/Onboarding.tsx`, `src/App.tsx`, `public/static/js/28-release-onboarding.js`, `public/static/js/10-publish-ready.js`)**:
  - Brand-new visitors now experience a responsive 3-step **Next / Back / Skip** Welcome Tour before hitting the Sign-In gate (`window.__SG_ONBOARDING_ACTIVE__` coordination):
    1. **Welcome & Workspace Mode**: Overview of Desktop Lightroom Classic & Mobile Lightroom Mobile workflows, WebGL2 RAW + Creative Labs, Photo Doctor AI, LumiBot, and paused Academy status, with Pro Studio vs. Guided layout selection.
    2. **Photorium vs. Adobe Lightroom Classic Comparison**: Scannable side-by-side table on desktop and clean stacked cards on `360px` mobile comparing multi-device access, AI Doctor guidance, Creative Darkroom optics, Client Delivery, and transparent Pricing + Lifetime VIP requests.
    3. **Plans & Entry Options**: Direct transition into **Create Account (7-Day Free Trial)**, **Sign In**, or **Ask for Lifetime Access (VIP)** without altering existing Firebase Auth or Stripe/VIP workflows.

## Part 23 — Lightroom Mobile Experience, Single-Line Top Bar & Unobstructed Edit Workflow (`<= 1024px`)
- **Clean Single-Line Mobile Header (`public/static/css/09-mobile-tablet.css`, `public/static/css/13-studio-suite-pro.css`, `public/static/js/17-responsive-shell.js`)**:
  - Enforced strict single-line `46px` fixed `#top` header (`flex-wrap: nowrap`, solid matte surface with zero sliced gradient artifacts) across narrow phone viewports (down to `360px` such as Samsung Galaxy A12).
  - Suppressed secondary desktop buttons/menus (`#stpro-menubar`, `#sg-ask-vip-btn`, `#sg-cloud-btn`, `#sg-sync-status`, `#sg-voice-btn`) from colliding inside `#top` on `<= 1024px` screens and routed all Account, VIP, Cloud, AI Settings, Theme, and Pro Suite Labs cleanly into the mobile **Tools** drawer (`#sg-more-sheet`).
- **Adobe Lightroom Mobile Docked Edit Strip & Non-Blocking Split Drawers (`public/static/css/09-mobile-tablet.css`, `public/static/js/17-responsive-shell.js`)**:
  - Kept the photo canvas (`#v`) continuously visible, centered, bright, and live-editable above `#sg-lr-dock` (`top: 46px` to `bottom: var(--sg-mb-h) + var(--sg-lr-dock-h)`).
  - Upgraded the docked adjustment rail with **Presets**, **Auto**, **Light**, **Color**, **Grade** (Shadow/Highlight hue & saturation), **Effects**, **Optics** (Halation, Anamorphic Flare, Pro-Mist, Edge Falloff, Silver Grain), **Detail**, **Crop**, **AI Chat**, and **Masks** controls plus one-tap **Hide** / active-tab toggle collapse.
  - Turned `#sg-drawer-backdrop` transparent & pointer-pass-through in Develop (`body[data-m="dev"]`) and capped open split-screen drawers (`All Sliders`, `Layers / AI`, `Filmstrip`, `Tools`) to low-profile bottom strips while ResizeObserver dynamically recalculates `#v` clearance and redraws the live canvas immediately.
- **Mobile Pro Modal, HUD & Companion Fit (`public/static/css/09-mobile-tablet.css`, `public/static/css/13-studio-suite-pro.css`)**:
  - Repositioned `#stpro-vp-bar` below zoom/compare HUD controls, tightened `.stpro-row` grids & `.stpro-blind-stage` stacking on narrow screens (`<= 520px`), and compacted the roaming LumiBot companion on mobile (`<= 680px`) without changing any desktop (`> 1024px`) Lightroom Classic behavior.

## Part 22 — Next-Gen Creative Photography Suite, Darkroom Lab, Precision Diagnostics & VIP Branding
- **Clutter-Free 5-Menu Top Dropdown Architecture (`public/static/js/26-studio-suite-pro.js`, `public/static/css/13-studio-suite-pro.css`, `index.html`)**:
  - Added Lightroom-style top navigation dropdown menus (`Develop ▼`, `Color & Tone ▼`, `Lens & Lab ▼`, `AI & Academy ▼`, `Export & Showcase ▼`) directly in `#top` without adding any clutter to the core Develop sidebar (`#p .devonly`), plus a persistent Web Audio micro-interactions Mute/Unmute toggle (`🔊 Sound` / `🔇 Muted`).
- **Quality, Smoothness & Render Safeguards**:
  - Strict export buffer isolation: diagnostics (`#stpro-diag-ov`), composition guides (`#stpro-guide-ov`), cursor loupe (`#stpro-loupe-hud`), and Gallery Print Proofing frames (`#stpro-print-mat`) overlay the viewport without altering raw exports.
  - Non-blocking dialogs and toasts (zero `window.alert`/`window.open`), requestAnimationFrame-throttled Loupe/Scrubber updates, and preserved Learning Academy "Coming Soon" gate + roaming robot CSS animation.
- **Section 1 — Smart Photography & Workflow Suite**:
  - *Golden Hour & Blue Hour Lighting Simulator* (`Develop ▼` → Golden & Blue Hour Simulator): Warm sunset & cool twilight mood controls, 0–360° solar azimuth angle, atmospheric haze, and shot-specific lighting guidance.
  - *Color Palette Extractor & Swatch Studio* (`Color & Tone ▼` → Color Palette & Swatch Studio): Extracts 6 dominant swatches with 1-click HEX copy, reusable local palette presets, and 1-click split-tone mood application.
  - *Before / After Lookbook & Contact Sheet Export* (`Export & Showcase ▼` → Before / After Lookbook Card / Multi-Photo Contact Sheet): High-res branded comparison cards and multi-column contact sheets.
  - *Interactive Split Curtain & 200%/400% Loupe Magnifier* (`Develop ▼` → Split Curtain & 200%/400% Loupe / 200% / 400% Detail Loupe HUD): Pixel-accurate cursor magnifier with HEX/pixel coordinates alongside the split wipe divider.
- **Section 2 — Next-Gen Creative & Darkroom Tools**:
  - *Mood & Lighting DNA Transfer* (`Color & Tone ▼` → Mood & Lighting DNA Transfer): Extracts Reference Tone Curve, Color Split-Toning, and Texture/Grain character with 3 independent blend sliders.
  - *Time-Travel Edit Slider & BTS Export* (`Develop ▼` & `Export & Showcase ▼`): Records chronological edit milestones for live scrubbing plus Before → Steps → After progression strip & WebM evolution clip export.
  - *Composition & 3D Light Direction Compass + Smart Crop Assistant* (`Develop ▼` → 3D Light Compass & Crop Assistant): Estimates scene 3D light azimuth/elevation with rotatable compass reinforcement, Rule of Thirds / Golden Ratio / Leading Lines overlays, and saliency focal-point crop framing.
  - *Lens & Darkroom Imperfection Lab + Gallery Print Proofing Mode* (`Lens & Lab ▼`): Highlight Halation, Anamorphic Flare, Pro-Mist, Edge Falloff, Film Grain, and non-destructive Matte Fine Art / Glossy Paper / Canvas Gallery Print Proofing.
  - *Batch Series Harmony Analyzer* (`AI & Academy ▼` → Batch Series Harmony Analyzer): Detects exposure, warmth, and contrast outliers across shoots with 1-click single or full-series harmonization.
  - *A/B Blind Edit Test* (`Color & Tone ▼` → A/B Blind Edit Test): Hidden-label side-by-side & instant swap comparison to pick the stronger grade objectively.
- **Section 3 — Precision Diagnostics for Pro Editors (`public/static/js/27-studio-diagnostics-branding.js`)**:
  - *Skin Tone & Color Harmony Vectorscope* (`Color & Tone ▼`): Live Rec.709 YCbCr vectorscope with glowing 123° Skin Tone I-Line verification.
  - *Zone System Clipping Heatmap & Focus Peaking Map* (`Develop ▼`): Toggleable crushed-black/blown-highlight Zone System heatmap and cyan Sobel edge Focus Peaking overlay.
- **Section 4 — AI Critique, Branding & VIP Polish (`public/static/js/27-studio-diagnostics-branding.js`)**:
  - *Interactive "Photo Doctor" AI Critique Mode* (`AI & Academy ▼`): Diagnoses exposure/shadows, horizon tilt angle, WB cast, and contrast with 1-click prescribed fixes and optional Cloud Gemini vision critique.
  - *Custom Signature & Watermark Studio* (`Lens & Lab ▼` & `Export & Showcase ▼`): Stylized calligraphy & studio wordmarks with opacity, placement, scale, and angle integrated into `drawWM` exports.
  - *VIP / Founder Profile Card* (`AI & Academy ▼` & Account Modal): Live member badge card in Account settings displaying Lifetime VIP / tier status, Academy progress (`X / 14 Levels`), and Verified Certificate status.

## Part 21 — Cloud Share Links (Public/Private Tokens) & Read-Only Client Preview
- **Public & Private Read-Only Share Links (`server/cloud.ts`, `firestore.rules`, `firebase-blueprint.json`, `src/firebase-bridge.ts`)**:
  - Added `/cloudShares/{shareId}` in Firestore and upgraded `POST /api/cloud/shares` with `targetType` (`folder` or `files`), `folderName`, `accessMode` (`public` or `private` with scrypt-hashed passcode & signed 12h unlock token), download permissions, and `PATCH`/`DELETE` management endpoints.
- **Cloud File Browser Share & Links Manager (`public/static/js/20-cloud-sync.js`, `public/static/css/09-cloud-sync.css`)**:
  - Added multi-select checkboxes on cloud cards/list rows, per-folder share triggers, top-bar **"↗ Generate Share Link"** button, Public/Private access toggle in the Share modal, and a **"Shared Links"** manager tab tracking client likes, download permissions, and link revocation in real time.
- **Standalone Read-Only Client Preview (`public/client-share.html`, `public/static/css/10-client-share.css`, `public/static/js/21-client-share.js`, `server/publish.ts`)**:
  - Created a dedicated `/client/share/:shareId` experience where clients can unlock private galleries, view high-resolution previews in grid or full-screen lightbox (with EXIF info), toggle favorite likes & notes, and download individual originals or ZIP archives (`GET /api/cloud/shares/:shareId/download-selected`) with zero studio editing tools exposed.

## Part 20 — 15 GB Photorium Cloud Storage, Google-Drive-Style Folders & Fullscreen Window View, Client Delivery Sharing & AI File Sorter
- **15 GB Cloud Storage Quota (`server/cloud.ts`)**:
  - Upgraded Photorium Cloud storage quota to **15 GB** (`15 * 1024 * 1024 * 1024`) per account, providing ample space for high-resolution RAWs and client deliverables across devices.
- **Google-Drive-Style Folder Categorization & Fullscreen Drive Window Mode (`server/cloud.ts`, `public/static/js/20-cloud-sync.js`, `public/static/css/09-cloud-sync.css`)**:
  - Added robust folder categorization (*All Files*, *RAWs & Originals*, *Client Deliverables*, *Camera Captures*, *Photos & Edits*, *AI Sorted*, *Trash*) and a **"⛶ Drive Window"** popout button to expand the cloud into a full-screen Google-Drive-style file manager window.
- **Client Delivery Links & File Share Buttons (`server/cloud.ts`, `public/static/js/20-cloud-sync.js`)**:
  - Added a prominent **[ Share ↗ ]** button on every cloud file card and a share modal dialog (`POST /api/cloud/shares`) enabling photographers to generate password-protected online client delivery galleries with instant copy-to-clipboard functionality.
- **AI File Sorter Cloud Integration (`server/cloud.ts`)**:
  - Combined Photorium Cloud with the AI File Sorter (`POST /api/cloud/ai-sort`) to automatically group cloud photos by sharpness, rating, dimensions, EXIF camera data, and keywords into smart folders.
- **Relaxed Firestore VIP Request Rules (`firestore.rules`)**:
  - Updated Firestore security rules for `vip_requests` to allow signed-in users to submit and read their lifetime access requests smoothly without permission errors or strict token email-matching constraints.

## Part 19 — Per-Account Cross-Device Online Cloud ("Photorium Cloud" with Firebase Storage & Firestore)
- **Firebase Storage for Project Files & Firestore for Library Metadata (`src/firebase-bridge.ts`, `public/static/js/14-firebase-bridge.js`)**:
  - Integrated `firebase/storage` (`uploadProjectFileToStorage`, `getProjectFileUrlFromStorage`, `deleteProjectFileFromStorage`) to securely store original photo project binaries under `users/{userId}/cloudFiles/{cloudId}` in Firebase Storage.
  - Stored non-destructive edit states, ratings, flags, keywords, and library metadata in Firestore under `users/{userId}/cloudPhotos/{cloudId}`, `cloudPresets`, and `cloudCollections` with real-time `onSnapshot` updates ensuring instant cross-device synchronization.
- **Server Per-Account Cloud Vault (`server/cloud.ts`, `server/db.ts`, `server/publish.ts`, `server.ts`, `server/photos.ts`)**:
  - Added the `cloud_assets` SQLite table and strictly confined per-user storage directories (`library/cloud_vault/<owner_uid>/`) supporting authenticated `/api/cloud/quota`, `/api/cloud/list`, `/api/cloud/upload`, `/api/cloud/sync-local`, `/api/cloud/item/:cloudId`, `/api/cloud/pull/:cloudId`, `/api/cloud/thumb/:cloudId`, and `/api/cloud/file/:cloudId` with HMAC-signed asset URLs.
- **Adobe-Cloud-Style UI & Auto-Sync Engine (`public/static/js/20-cloud-sync.js`, `public/static/css/09-cloud-sync.css`, `index.html`)**:
  - Added top-bar **Cloud** button (`#sg-cloud-btn`) with live sync indicator dot and `#sg-cloud-dlg` dialog featuring storage meter, Auto-Sync toggle, direct cloud photo upload, full workspace sync/pull actions, searchable Cloud Only / On This Device / Presets filters, and one-click **Open in Develop** across any browser/device.

## Part 18 — 100% Firebase Firestore VIP Requests & Owner Approvals
- **Removed Local CLI Approvals (`manage_vip.py` deleted, `server/db.ts`)**:
  - Deleted the local Python CLI helper and removed the local `vip_requests` SQLite table so all Lifetime VIP requests and owner approvals are managed exclusively in Firebase Cloud Firestore.
- **Hardened Firestore Rules & Schema (`firestore.rules`, `firebase-blueprint.json`)**:
  - Deployed security rules for `/vip_requests/{requestId}` and `/admins/{adminId}` enforcing passwordless submissions locked to `status: "pending"`, strictly preventing users from self-approving or elevating status, and restricting status approval/rejection writes to the Firebase-verified owner (`kiroemad374@gmail.com`).
- **Real-Time Client & Verified Server Entitlement Sync (`src/firebase-bridge.ts`, `public/static/js/14-firebase-bridge.js`, `server/vip.ts`, `server/publish.ts`, `public/static/js/10-publish-ready.js`, `public/static/css/04-publish-ready.css`)**:
  - Updated `#sg-vip-req-modal` to write passwordless requests directly to Firestore (`vip_requests/{uid}`), support one-click Google sign-in + submit when signed out, and listen via real-time `onSnapshot` so approving or revoking VIP in Firebase unlocks or locks access live across devices.
  - Updated `server/vip.ts` and `server/publish.ts` to verify the caller's Firebase ID token (`X-Firebase-Token`) against Cloud Firestore REST API for `/api/entitlement`, `/auth/status`, `/api/billing/*`, and `/api/academy/*`.
  - Added an owner-only **VIP Approvals** tab (`#sg-pane-vip-admin`) inside the Account dialog (visible only when signed into Firebase as verified `kiroemad374@gmail.com`) alongside direct Firebase Console links to review, approve (`Full Academy` or `Pro`), decline, or manually grant Lifetime VIP access.

## Part 17 — Standalone "Ask for Lifetime Access" Workflow
- **Standalone UI Next to Sign In Controls (`public/static/js/10-publish-ready.js`, `public/static/css/04-publish-ready.css`)**:
  - Added an independent **"Ask for Lifetime Access"** button right next to Sign In controls in the top toolbar (`#sg-ask-vip-btn`), the Firebase Sign-In/Paywall screen (`#sg-pw-ask-vip-out`, `#sg-pw-ask-vip-in`), and the Account modal (`#sg-acct-ask-vip-out`, `#sg-acct-ask-vip-in`) without gating it behind trial expiry or any specific plan.
  - Added a dedicated, passwordless request modal (`#sg-vip-req-modal`) supporting Firebase account email, requested tier (`full_academy` or `pro`), optional note, and clear live status badges (**"Request pending approval"** and **"Lifetime VIP active"**).
- **Safe Server-Validated Request Status & Bypass (`server/vip.ts`, `server/publish.ts`)**:
  - Added `vip_request_status` in `/api/entitlement` and `/auth/status`, explicitly rejected passwords, and blocked self-approval.
  - Extended `resolveVipAccessWithFirestore()` so Firebase-approved requests (`status: "approved"`) grant automatic Lifetime VIP access and bypass trial/paywall blocks immediately.

## Part 16 — Server-Verified VIP / Lifetime Free Allowlist
- **Non-Destructive SQLite Schema & Env Fallback (`server/db.ts`, `server/vip.ts`, `.env.example`)**:
  - Added the `vip_allowlist` table (`id`, `identifier`, `identifier_type` `'email'|'uid'`, `tier_grant` `'pro'|'full_academy'`, `note`, `created_at`) and `idx_vip_allowlist_lookup` index via non-destructive migration.
  - Added server-only VIP resolution in `server/vip.ts` supporting both SQLite `vip_allowlist` (normalized lowercase emails & exact Firebase UIDs) and server environment overrides (`VIP_EMAILS`, `VIP_UIDS`, `VIP_ALLOWLIST_JSON`), defaulting to `full_academy` when unspecified.
- **Zero-Exposure Server Verification & Defender Integration (`server/publish.ts`, `server/defender.ts`)**:
  - Added `GET /api/entitlement` and `GET /auth/status` alongside `/api/billing/entitlement`, `/api/billing/status`, `/api/auth/me`, `/api/auth/firebase`, `/api/license/verify`, and `paywallMiddleware` so authenticated users' verified `uid` and lowercase `email` resolve dynamically (`{ is_vip, plan: "lifetime_vip", access_level }`) without ever exposing other VIP allowlist entries to the client.
  - Extended signed Defender `LicenseLeaseClaims` (`isVip`, `accessLevel`) and kept `users.plan` unmutated so revoking a VIP entry immediately restores real trial/subscription state without false integrity errors.
  - Scoped `/api/academy/certificate-eligibility` and `/api/academy/certificate-issue` to grant Verified Certificate downloads automatically for `full_academy` VIPs while preserving `pro`-only tier separation and all subscription plans (Pro Monthly, Pro Annual, Course + Standard, 7-day trial).
- **Anti-Tampering UX & Seamless Paywall Bypass (`public/static/js/10-publish-ready.js`, `public/static/js/16-onboarding-academy.js`, `public/static/css/04-publish-ready.css`)**:
  - Updated frontend entitlement sync to verify dynamically via `/api/entitlement` on boot and Firebase auth state changes without relying on `localStorage` for VIP or paid access decisions.
  - Added automatic 7-day trial & paywall bypass for authenticated VIPs, a subtle header pill (`VIP Lifetime`), and a **"Lifetime VIP Access"** badge/card in the Account and Pro & Billing views instead of upgrade/payment buttons.
- **Owner CLI Helper (`manage_vip.py`, `README.txt`)**:
  - Added `manage_vip.py` (`add`, `remove`, `list` with `--type email|uid`, `--tier full_academy|pro`, `--note`) for local SQLite allowlist administration without any unauthenticated web admin endpoint.

## Part 15 — AI Studio Port, Lightroom Classic Pro Menus, Real-Photo Hover Tooltips & 14-Level Duolingo AI Learning Academy
- **AI Studio Node.js / Express / Sharp Runtime Verification & Fixes (`/server/imageOps.ts`, `/server/lrc2026.ts`)**:
  - Updated `buildPng16Bytes` in `/server/imageOps.ts` to chain `.toColourspace('rgb16')` before `.png({ compressionLevel: 6 })` so 16-bit PNG archival exports emit true 16-bit RGB depth (`ushort` / 48-bit).
  - Fixed ESM archiver usage in `/server/lrc2026.ts` (`import { ZipArchive } from 'archiver'; new ZipArchive(...)`) so Lightroom Classic 2026 `.lrplugin` bundle exports emit valid PKZIP archives cleanly on Node ESM.
- **Part 1 — Lightroom Classic-Style Pro Workspace & Top Dropdown Menus (`public/static/js/08-lrc-pro.js`, `public/static/css/02-lrc-pro.css`)**:
  - Added `▾` dropdown carets on top-bar `Library ▾` (`#tL`) and `Develop ▾` (`#tD`) tabs opening floating glass menus (`#lrc-menu-lib`, `#lrc-menu-dev`) with organized studio categories (`Views & Comparison`, `AI Culling & Sorting`, `Compositing, Merge & Catalog Sync`, `Core Lightroom Classic Rack`, `Specialized AI & Optical Labs`, `Compositing & Studio Bridges`).
  - Decluttered the Pro Develop right rack (`body.lrc-clean-pro`) by neatly stowing secondary/specialized panels (`#rzd`, `#upd`, `#pro-sec-optics`, `#pro-sec-director`, `#pro-sec-privacy`, `#lrc-dev-panels > details`) until summoned from `Develop ▾` (`.lrc-pinned-open`), paired with a `#lrc-spec-dock-bar` quick toggle (`Show All Inline` / `Clean LrC Rack`) persisted in `localStorage['sg.lrcCleanPro']`.
  - Preserved all existing DOM IDs, controls, and strict Beginner Mode separation.
- **Part 2 — Photoshop-Style Real-Photo Hover Tooltips (`public/static/js/09-info-guides.js`, `public/static/css/03-info-guides.css`)**:
  - Kept the clean 2-second stationary hover trigger (`DWELL_MS = 2000`, `MOVE_TOLERANCE_PX = 4`) and zero video control bars while upgrading tooltip previews with 5 locally bundled high-resolution photographs (`/assets/samples/portrait_studio.jpg`, `golden_landscape.jpg`, `night_street.jpg`, `architecture_wide.jpg`, `coastal_panorama.jpg`) rendered proportionally into interactive **Before / After** wipes, a `2.2x` optical magnification loupe for Sharpening/Upscale, 3-frame panorama alignment, multiple-exposure screen blending, 4-way color grading wheels, rubylith mask sweeps, and Lens B/A distortion grids.
  - Extended `findCuratedFeature()` with `data-guide-key` support so Pro dropdown items and specialized labs show rich 2-second visual guides on hover.
- **Part 3 — Duolingo-Style AI Learning Academy (14 Levels / 4 Units), Roaming LumiBot & Web Speech Narration (`public/static/js/16-onboarding-academy.js`, `public/static/css/08-learning-academy.css`)**:
  - Expanded the curriculum to **4 progressive Units and 14 Levels**:
    - *Unit 1 · Foundations of Light*: Exposure Rescue, Highlight Cloud Recovery, Shadow Detail Lift, Tone Contrast & Punch.
    - *Unit 2 · Color Harmony & White Balance*: Cool-to-Golden Temperature, Tint & Skin Neutrality, Skin-Safe Vibrance, Night Street Atmosphere.
    - *Unit 3 · Detail, Clarity & Optics*: Architectural Clarity, Atmospheric Horizon Dehaze, Portrait Edge Balance.
    - *Unit 4 · Creative Darkroom & Finishing*: Moody Subject Vignette, Editorial Cinema Sunset Mix, Master Capstone: Full Develop.
  - Styled as a Duolingo-style Unit banner + winding circular node path with completion checkmarks, active cyan ring, locked nodes, XP counter (`passed * 100 XP`), daily streak tracker, real `/assets/samples/*.jpg` pixel processing on `#sg-ac-canvas` (adding calibrated `Dehaze` and `Vignette` math), a one-click `Practice This Sample in Darkroom` bridge (`/import` + `openPhoto` + `setMod('dev')`), and an updated `1400×990` **14 / 14 PASSED** Verified Certificate.
  - Upgraded **LumiBot (`#sg-robo-companion`)** to GPU-accelerated `translate3d` roaming beside interactive targets with a pulsing cyan `.lumi-target-ring`, `Replay` / `Pause/Resume` / `Next Step` / `Dismiss` controls, an unobtrusive bottom-left **Summon LumiBot** dock chip (`#sg-robo-dock-chip`), and **Web Speech API (`window.speechSynthesis`)** voice narration with Mute toggle, Voice `<select>`, Speed selector (`0.9x/1.0x/1.15x/1.25x`), animated speaking equalizer bars, and clean cancellation on Pause/Dismiss/navigation.

---

## Previous Release History (Parts 1 – 14 & A – D)
- Kept full non-destructive WebGL2 RAW & JPEG pipeline (`01-layers.js` .. `15-lrc2026-bridge.js`), Node/Express (`server.ts`, `/server/*`) and SQLite WAL catalog intact.
- Preserved Firebase Auth bridge (`14-firebase-bridge.js`), Pro Monthly / Pro Annual / Course + Standard Plan + strict 7-day free trial & HTTP `402` paywall (`server/publish.ts`, `10-publish-ready.js`), AI File Sorter (`server/sorter.ts`), Panorama Stitching & Multiple Exposure Studio (`server/ai.ts`), Gemini Studio (`server/gemini.ts`, `12-gemini-studio.js`), Lens Profile Overlay (`13-lens-overlay.js`), EXIF & Custom `.lcp` Manager (`11-exif-viewer.js`), LrC 2026 Bridge (`server/lrc2026.ts`, `15-lrc2026-bridge.js`), `NEON STUDIO` design system, and strict neutral `#v` (`#141414`) & `#c` canvas isolation.
