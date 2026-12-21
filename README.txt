PHOTORIUM (AI Studio & Desktop Edition)
======================================

QUICK START IN AI STUDIO / NODE.JS
----------------------------------
  Install dependencies : npm install
  Development server   : npm run dev        (Express + Vite middlewares on port 3000)
  TypeScript check     : npx tsc --noEmit
  Production build     : npm run build
  Production server    : npm start          (runs server.ts via tsx on 0.0.0.0:3000)

ENVIRONMENT VARIABLES (.env / AI Studio Secrets)
------------------------------------------------
  GEMINI_API_KEY       Optional server-side Gemini API key (used by /api/gemini/* & /chat)
  PORT                 Server port (defaults to 3000 on 0.0.0.0)
  WHOP_API_KEY / WHOP_WEBHOOK_SECRET   Server/Cloudflare Worker secret & optional webhook secret (NEVER in client code)
  VITE_WHOP_VERIFY_URL https://photorium-verify.kiroemad374.workers.dev (Cloudflare Worker verification endpoint)
  VIP_EMAILS           Optional comma-separated server-side VIP email addresses (default tier: full_academy; append :pro for Pro only)
  VIP_UIDS             Optional comma-separated server-side Firebase UIDs (default tier: full_academy; append :pro for Pro only)
  VIP_ALLOWLIST_JSON   Optional server-side JSON array of VIP entries: [{"identifier":"...","type":"email","tier":"full_academy"}]

MAJOR WORKSPACES & FEATURES
---------------------------
1. Lightroom Classic-Style Pro Workspace (Library ▾ & Develop ▾ Dropdowns)
   - Top bar Library ▾ and Develop ▾ menus provide instant access to Grid, 2-Up Compare (C),
     Survey (N), AI File Sorter, AI Duplicate Finder, AI Batch Edit, Smart Collections,
     Smart Panorama Stitching, Multiple Exposure Studio, HDR Merge, Tether/Watch Folders,
     LrC 2026 Bridge (.xmp), Core Develop Rack, Cinema Scopes, 4-Way Color Grading Wheels,
     Point Color & Soft Proofing, 3D .cube LUTs & Calibration, Optical Lens & Vintage Film Lab,
     AI Art Director & Diagnostics, Restore/Colorize, 2x-4x AI Upscale, Privacy Blur & Brand Kits,
     Lens Profile B/A Overlay (Shift+L), and Gemini Studio.
   - Clean LrC Rack mode keeps the Pro Develop right panel focused on core editing panels while
     allowing one-click "Show All Inline" / "Clean LrC Rack" toggling anytime.
   - Strict Color Isolation: Viewport #v (#141414) and WebGL2 canvas #c remain 100% neutral
     with zero CSS filters, tints, or shadows over image pixels.

2. Photoshop-Style 2-Second Hover Real-Photo Tooltips
   - Hover stationary (<= 4 px movement) for 2.0 seconds over any curated tool, slider, or menu
     item to see an auto-looping live Before/After demonstration powered by real photographs
     (portrait, golden landscape, night street, architecture, coastal panorama), complete with
     2.2x optical loupes, rubylith mask reveals, 4-way color wheels, and keyboard shortcuts.

3. First-Run Onboarding, Beginner/Pro Mode, Roaming LumiBot & Voice Narration
   - Switch anytime between Beginner Guided Mode (simplified Quick Easy Edit controls) and
     Full Pro Studio from the top toolbar Mode button.
   - Roaming LumiBot coach floats smoothly to interactive controls using GPU translate3d,
     highlights targets with a pulsing cyan ring, includes Replay / Pause / Next Step / Dismiss
     controls (plus a bottom-left "Summon LumiBot" chip), and narrates via Web Speech API
     with Mute/Unmute, Voice picker, and Speech Speed (0.9x–1.25x).

4. Duolingo-Style AI Learning Academy (4 Units / 14 Levels) & Verified Certificate
   - 14 progressive lessons organized across 4 Units (Foundations of Light, Color Harmony & WB,
     Detail/Clarity & Optics, Creative Darkroom & Finishing) with XP & daily streak tracking,
     real-photo canvas demos, real-time 64-bin luminance histograms, emerald target-zone slider
     quizzes, "Practice This Sample in Darkroom" import button, and a downloadable/printable
     1400x990 Verified Certificate of Completion (SG-CERT-2026-...).

5. Whop Subscriptions, Offline Basic Library & Authentication
   - Firebase Authentication + Backend Session sync + Whop Membership Verification supporting Monthly Plan
     ($10/month) and Annual Plan ($100/year, Save $20/yr) at `https://whop.com/photorium-2/photorium-subscription/`.
   - Grandfather Rate Protection: Existing active subscribers receive a permanent 50% discount on any future price increases.
   - Offline Basic Library: Basic local library storage (`localStorage`) remains accessible offline while full Pro Studio editing requires an active Whop subscription or approved Lifetime VIP.

6. Firebase-Managed Lifetime VIP Access & Owner Approvals
   - All Lifetime VIP requests and approvals live in Firebase Cloud Firestore (`vip_requests`
     collection), protected by deployed `firestore.rules` (preventing self-approval).
   - Verified dynamically on Firebase sign-in and server endpoints (`/api/entitlement`, `/auth/status`)
     using the user's verified Firebase ID token without trusting `localStorage` or leaking other
     users' records. Optional server `.env` overrides (`VIP_EMAILS`, `VIP_UIDS`, `VIP_ALLOWLIST_JSON`)
     remain supported for emergency server-only grants.
   - How the Owner Approves or Grants Lifetime VIP:
     a) In-App Owner Tab: Sign into Photorium with verified owner email `kiroemad374@gmail.com`,
        open the Account dialog -> "VIP Approvals" tab to review live requests (Approve Full,
        Approve Pro, Decline) or grant VIP directly by email/UID.
     b) Firebase Console: Open Firestore Database -> `vip_requests` collection and set a
        request document's `status` field to `"approved"` (and `requested_tier` to
        `"full_academy"` or `"pro"`).

7. Standalone "Ask for Lifetime Access" Workflow
   - An independent "Ask for Lifetime Access" button sits right next to Sign In controls
     (top bar, Sign-In gate, and Account modal), accessible regardless of trial or plan status.
   - Users submit their Firebase-authenticated request (or click "Continue with Google & Submit
     Request"), desired tier (`pro` or `full_academy`), and an optional note with zero passwords
     requested or stored; requests stay `"pending"` until approved by the owner in Firebase, at
     which point Lifetime VIP unlocks live across devices.

8. Photorium Cloud (Per-Account Cross-Device Online Cloud)
   - Click the top-bar Cloud button to open your account's private online cloud (`#sg-cloud-dlg`),
     storing original photos, thumbnails, non-destructive Develop edits, presets, and collections
     accessible from any browser or device signed into the same account.
   - **15 GB Storage Quota & Google-Drive-Style Folders**: Generous 15 GB cloud storage per account with Google-Drive-style folder categorization (*All Files*, *RAWs & Originals*, *Client Deliverables*, *Camera Captures*, *Photos & Edits*, *AI Sorted*).
   - **Client Delivery Sharing & AI File Sorter**: Generate secure client share links (`/client/share/:shareId`) with password protection and download permissions, and instantly run the AI File Sorter to automatically group photos by quality, camera data, and rating.
   - Combines an authenticated per-user server vault (`/api/cloud/*`, SHA-256 deduplication, path confinement, HMAC-signed asset URLs) with real-time Firestore subcollections (`/users/{uid}/cloudPhotos`, `cloudPresets`, `cloudCollections`) for instant cross-device updates.


9. Next-Gen Creative Suite, Diagnostics & Branding (`Develop ▼`, `Color & Tone ▼`, `Lens & Lab ▼`, `AI & Academy ▼`, `Export & Showcase ▼`)
   - **Develop ▼**: Golden & Blue Hour Simulator, Time-Travel Edit Slider & BTS Export, Split Curtain & 200%/400% Detail Loupe HUD, 3D Light Direction Compass & Smart Crop Assistant (Rule of Thirds / Golden Ratio / Leading Lines), Zone System Clipping Heatmap, and Focus Peaking Sharpness Map.
   - **Color & Tone ▼**: Mood & Lighting DNA Transfer (3-component Tone / Color Split / Texture blend), Color Palette Extractor & Swatch Studio (HEX copy + reusable mood presets), Skin Tone & Harmony Vectorscope (123° I-Line), and A/B Blind Edit Test.
   - **Lens & Lab ▼**: Lens & Darkroom Imperfection Lab (Halation, Anamorphic Flare, Edge Falloff, Grain), Gallery Print Proofing Mode (Matte Fine Art / Glossy Paper / Canvas), and Custom Signature & Watermark Studio.
   - **AI & Academy ▼**: Interactive "Photo Doctor" AI Critique Mode (exposure, horizon tilt, WB & 1-click Rx), Batch Series Harmony Analyzer, VIP / Founder Profile Card, and Learning Academy status ("Coming Soon").
   - **Export & Showcase ▼**: Before / After Lookbook Comparison Card, Multi-Photo Contact Sheet / Lookbook, Time-Travel BTS Strip / WebM Clip Export, Watermark Studio, and toggleable Web Audio UI sounds (`🔊 Sound` / `🔇 Muted`).
   - **Safeguards**: All viewport overlays (Heatmap, Focus Peaking, Composition Guides, Loupe HUD, Print Proofing Mat) stay strictly isolated from exported master image buffers.
10. Adobe Lightroom Mobile Layout (`<= 1024px` / Smartphones & Tablets)
    - **Single-Line Mobile Header**: Clean 46px fixed top bar showing context-aware Library (`Select`, `+ Import`, `Tools`) and Develop (`Photos`, `Undo`, `Auto`, `Export`, `Tools`) controls with zero clipped text or colliding patterns.
    - **Unobstructed Docked Edit Strip**: Selecting any Develop tool category (`Presets`, `Auto`, `Light`, `Color`, `Grade`, `Effects`, `Optics`, `Detail`, `Crop`, `AI Chat`, `Masks`) opens a compact slider/chip strip anchored directly above the bottom navigation bar—tapping `Hide` or re-tapping the active tool collapses it cleanly while keeping the photo live and unobstructed above.
    - **Split-Screen Drawers & Pro Lab Access**: Expanding `All Sliders`, `Layers / AI`, `Filmstrip`, or `Tools` opens a non-dimming bottom split drawer and dynamically fits the live canvas above it, giving full access to Photorium Cloud, VIP/Account, Golden/Blue Hour Sim, Palette Studio, Mood DNA, Light Compass, Darkroom Print Proofing, Photo Doctor, Vectorscope, and Watermark Studio without crowding the photo.

11. Automatic Versioning, "What's New" Release Notes & First-Time Onboarding Comparison Tour
    - **Auto-Versioning Build Sync (`scripts/sync-version.mjs`, `releases.json`, `VERSION`, `package.json`)**: `npm run build` hashes source changes against `.version-stamp.json` and automatically increments minor release versions (`1.1.0` -> `1.2.0` -> ...) synced across the UI, `releases.json`, and `/api/version/releases`.
    - **Release-Aware "What's New" Modal**: Tracks `lastSeenVersion` in `localStorage` and per-account SQLite (`/api/version/seen`), automatically presenting release Highlights, Improvements, and Fixes whenever a newer version is published, with clickable `What's New` version pills across the footer, Account modal, Sign-In gate, VIP member card, `AI & Academy ▼` menu, and mobile Tools sheet.
    - **3-Step First-Time Onboarding + Lightroom Classic Comparison (`src/components/Onboarding.tsx`)**: Guides new users via `Next / Back / Skip` through workspace modes, a category-filterable **Photorium vs. Adobe Lightroom Classic** comparison table, and plans ($10/mo, $100/yr, $12/mo Course + Standard Coming Soon, 7-day trial) directly into Sign Up / Sign In or Ask for Lifetime Access.

12. Paddle Global Billing, Facebook & Apple OAuth, Time-Lapse Subject Lock & Multi-Format EXIF/GPS/XMP Export Suite
    - **Paddle Global Billing**: Integrated Paddle for global currency subscriptions, localized checkout, and automated VAT/tax collection with USD settlement alongside Stripe and Lifetime VIP requests.
    - **Facebook & Apple OAuth**: Integrated Facebook and Apple sign-in providers alongside Google and Email/Password with secure Firebase auth bridging.
    - **Time-Lapse Subject Lock Video Studio**: Combines morning-to-night sequence shots into a stabilized video with gradient/saliency subject centroid locking, cosine edge feathering, and MediaRecorder + .xmp sidecar export.
    - **Multi-Format Export & Metadata Preservation**: Preserves original camera Make, Model, Lens, ISO, Shutter, FNumber, and GPS coordinates across JPEG, PNG8/PNG16, WebP, TIFF8/16, and 16-bit Archival RAW Master TIFF exports while embedding non-visual XMP copyright attribution.

13. Full GPU-Accelerated Rendering Pipeline, 3-Way Compute Engine, Smart Tool Search & Multi-Language Support
    - **Full GPU-Accelerated Rendering Pipeline**: WebGL2 shader pipeline with high-precision float/half-float texture support (`RGBA16F`) and context loss/restoration resilience for 60fps+ smooth interaction.
    - **Graphics Card & 3-Way Compute Engine Selector**: Dedicated Settings controls allowing users to switch between **GPU 100%**, **CPU 100%**, and **Both (GPU + CPU Hybrid)** with live status and persistence.
    - **Smart Tool Search & Autocomplete**: Instant search bar indexing 80+ tools, filters, presets, and pro features across the app.
    - **Workspace Background & Color Customization**: Personalize workspace backdrops with preset colors, full color picker, and custom background image uploads.
    - **AI-First "Contact Us" Flow**: Interactive AI support assistant chat and direct email escalation targeting `photorium.app.help@gmail.com`.
    - **Multi-Language Support**: Instant language selection (English, Arabic with RTL, French, Spanish, German) with persistent user preference.

14. Updated Pricing & Grandfathered Half-Increase Policy
    - **Pro Monthly ($10/mo)** & **Pro Annual ($100/yr)**: Full-studio subscriptions with unrestricted 7-day trial and Paddle localized currency checkout.
    - **Course + Standard Plan ($12/mo)**: Recurring monthly subscription while enrolled in the course; displays a clear Coming Soon modal while the 14-Level Academy course is being finalized.
    - **Grandfathered Half-Increase Policy**: Existing subscribers pay only 50% (half) of any future price increase above their original rate (e.g. if $10/mo increases to $15/mo, grandfathered members pay $12.50/mo renewal).

15. AI Auto Edit Style Studio, "Add Your..." Custom Creator Learner, Scene-Aware "My Style" & AI Batch Integration
    - **16 Famous Editors Roster**: Apply shader-calibrated grades inspired by renowned cinematographers and photographers (Deakins, Lindbergh, Tucker, Anderson, Woelfel, Fan Ho, Ernst Haas, Portra 400, Ansel Adams, Salgado, Cartier-Bresson, McCurry, Saul Leiter, Villeneuve & Fraser, McKinnon, Leibovitz) with 8-channel B&W darkroom mixes, HSL split curves, 4-way color wheels, 0–100% intensity scaling, Auto AI calibration base, and Before/After toggle.
    - **"Add Your..." Custom Creator / Editor Learning**: Search any creator by name, sample safe public HTTP/HTTPS links, or drop a video clip (.mp4/.mov/.webm) / frame image to analyze multi-frame color palettes, tone curves, contrast, warmth, and grain right in the browser.
    - **Scene-Aware Personal Style, Style DNA & AI Batch Editing**: Learns personal editing preferences per scene (Portrait, Landscape, Night, Architecture, General), supports parameter-only Community Style DNA JSON import/export, and applies Famous, Custom, or Scene-Aware My Style looks across entire batches in Library -> AI Batch Edit with per-photo calibration and full Undo.

16. Physical Optical Lens Filters & Samsung-Style Object Eraser
    - **Optical Lens Filters (`Develop -> Optical Lens Filters`, `Lens & Lab ▾`, Mobile `Filters`)**: WebGL2 optical physics simulation with 1-click presets and fine sliders for rotatable Circular Polarizer (CPL), Graduated ND (Soft/Med/Hard/Reverse + horizon tilt guide), Solid ND + Long-Exposure Water Silk, Starburst (4/6/8-point) diffraction spikes, and Screw-In Optical Glass filters (UV, 81A/81B, 80A/85B, Didymium, FL-D, Infrared R72, Aerochrome IR, Black Pro-Mist) across live preview and exports.
    - **Samsung-Style Object Eraser (`✦ Eraser` toolbar button, Healing panel, `Develop ▾`, Mobile `Eraser`)**: Tap any object to auto-select, draw a circle/lasso around an object, paint with a brush, or run 1-click **Erase Shadows** and **Erase Reflections**; powered by multi-scale structure-guided inpainting with non-destructive in-place compositing (`V.erases`), full Undo/Redo, Before/After compare, and full-resolution export parity.

17. Circle / Area Smart Selection & In-App AI File Sorter Window
    - **Circle / Area Smart Selection (`Shift+S` on Desktop, `Select` toolbar button, Mobile `Smart Select` or canvas long-press)**: Circle/lasso or box-select any area to open a contextual Smart Action Menu: **Edit / Replace Text** (inpaint + clean non-destructive typography baked into exports), **Copy Signature** & **Copy Stamp / Seal** (transparent PNG extraction to OS clipboard, Marks Bank & Export Watermark), **Ask / Send to In-App AI**, **Crop to Selection**, **Duplicate Cutout Layer**, and **Copy / Save Selection**.
    - **In-App AI File Sorter Window (Two-Folders Icon across Library, `Library ▾`, Mobile Tools & Search)**: Supports sorting both **Photorium Library collections** (type, date, scene, blur, duplicates, camera/lens, custom rules + natural language prompts with Undo) and **Local Computer Folders & Files** (directory/file picker + drag-and-drop), previewing an interactive organized destination folder tree before writing to disk, importing cleanly into Library, or downloading as an organized `.zip` archive.

18. Tauri v2 & Capacitor Cross-Platform Stack, Web vs. Local App Split, Memory Safety & Security Hardening
    - **Cross-Platform Native Stack (`src-tauri/`, `capacitor.config.ts`, `STORE-RELEASE-GUIDE.md`)**: Full Tauri v2 desktop packaging (Windows MSIX/NSIS, macOS DMG/App Store, Linux AppImage/DEB) and Capacitor mobile/tablet packaging (iOS, Android Google Play) with auto-updates (`/api/app/updates.json`) and secure permissions.
    - **Web App vs. Full Downloadable App Architecture (`src/platform/runtimeBridge.ts`)**: Defaults AI Studio preview and native builds to `full_downloadable` mode, with a Settings toggle for `web_lightweight` mode triggering the `#sg-download-gate-dlg` ("Download the App to Use") modal on heavy local workflows.
    - **Memory Safety & GPU Leak Prevention**: Scratch canvas reuse, `sgResourceGuard` blob URL tracking/revocation, media track cleanup, WebGL context listener deduplication, and bounded LRU decal cache eviction.
    - **Security Hardening**: Removed hardcoded admin email literals from client bundles and assets, enforcing server-side owner admin resolution via Firestore `/admins/{uid}` and environment allowlists (`OWNER_ADMIN_EMAILS`), while filtering sensitive files and heavy build dirs from downloadable studio ZIP archives.

19. Simplified & Reordered UI Workspace, Collapsible Tool Groups & Non-Intrusive Assistants
    - **Clean Workspace Organization (`public/static/css/21-ui-simplification.css`, `public/static/js/38-ui-simplification.js`)**: Reorganized and grouped technical panels into clean collapsible accordion sections with plain-language helper hints, preventing visual clutter while ensuring 100% feature preservation and zero deletion.
    - **Essential Focus vs. Full Pro Studio Toggle**: Instant workspace mode switch in the Develop sidebar allowing users to start editing immediately with essential controls (Exposure, White Balance, Crop, Basic Tone) or reveal advanced studio pro tools with a single click.
    - **Polite Assistants & Visual Balance**: Streamlined LumiBot companion robot and tips with easy minimize/snooze/dismiss controls and balanced darkroom theme contrast.

20. Sensor-Level RAW Demosaic Engine, Worker Compute Pool, Unified Reactive State & Headless E2E Suite
    - **Phase A — Sensor-Level RAW Demosaicing (`src/platform/rawPipeline.ts`, `39-raw-wasm-engine.js`)**: 14-bit Bayer/X-Trans demosaicing, black/white level normalization, camera matrix calibration, and chromaticity highlight recovery for extreme blown-channel reconstruction.
    - **Phase B — Web Worker Compute Pool (`worker-compute.js`, `40-worker-offload.js`)**: Multi-threaded CPU task execution using zero-copy Transferable ArrayBuffers for raw demosaic, 256-bin histograms, and blur variance, locking UI responsiveness to 60–120 FPS.
    - **Phase C — Unified Reactive State Hub (`src/platform/unifiedState.ts`, `41-unified-state-bridge.js`)**: Strongly typed reactive state hub (`window.sgState` / `photoriumStore`) coordinating runtime, compute, auth, workspace, and photo history with typed selectors and change notifications.
    - **Phase D — Automated Headless Stress & E2E Validation Harness (`scripts/stress-e2e-test.ts`, `npm test`)**: Automated headless test suite asserting RAW mathematical reconstruction, reactive store updates, native configuration security, and zero client admin literal leaks.

21. WebUSB Camera Tethering, CRDT Slider-Level Delta Sync & WebGPU Compute Pipeline
    - **P1: Direct WebUSB / PTP Camera Tethering (`src/platform/cameraTether.ts`, `42-webusb-tether.js`)**: Real-time Picture Transfer Protocol (PTP v1.1 / ISO 15740) connectivity for Sony, Canon, Nikon, Fujifilm, Panasonic, Leica, and Hasselblad cameras over WebUSB, remote shutter trigger, and in-app tether window (`#sg-tether-dlg`).
    - **P2: CRDT Slider-Level Delta Synchronization (`src/platform/crdtSync.ts`, `43-crdt-sync.js`)**: Granular Last-Write-Wins (LWW) registers with Lamport logical clocks and deterministic client ID tie-breaking, preventing concurrent multi-device edit overwrites across mobile and desktop.
    - **P4: WebGPU WGSL Compute Pipeline (`src/platform/webgpuCompute.ts`, `44-webgpu-compute.js`)**: Next-generation GPU hardware acceleration utilizing 16x16 workgroups in WebGPU Shading Language (WGSL) for 8K parallel image tone and color grading with automatic WebGL2 fallback.
    - **Pricing Integrity**: Kept course and pricing state strictly intact ($10/mo, $100/yr, $12/mo Course Coming Soon with no $35 mention and grandfathered 50% policy preserved).

22. Real-Time CRDT Live Rooms, Tethered Live View & Focus Stacking, WebGPU 3D LUT/NLM Denoising & Display P3 Wide-Gamut
    - **Live CRDT Rooms (`server/crdtServer.ts`, `43-crdt-sync.js`)**: Real-time Server-Sent Events (SSE) collaborative photo editing rooms (`/api/sync/stream`) with SQLite persistence in `crdt_documents` and peer badges (`● 2 Devices Synced`).
    - **Tethered Live View & Focus Stacking (`cameraTether.ts`, `42-webusb-tether.js`)**: Live viewfinder frame decoding rendering real-time 30 FPS video frames, PTP motor focus stepping (0x9205), and automated focus bracket series (3–20 shots).
    - **WebGPU WGSL 3D LUT & Spatial NLM Denoising (`webgpuCompute.ts`, `44-webgpu-compute.js`)**: 16x16 workgroup compute shaders executing hardware trilinear 3D LUT film emulation and spatial Non-Local Means (NLM) sensor noise reduction.
    - **Display P3 Wide-Gamut Pipeline (`colorSpace.ts`, `45-display-p3-pipeline.js`)**: Hardware wide-gamut detection, Bradford D65 sRGB-to-Display P3 matrix transformations, Display P3 canvas buffer allocation, and live sRGB proofing toggle.

23. Paddle Pricing & Refund Compliance Domain Setup & Removal of Learning Academy
    - **Public Dedicated Pricing Page (`public/pricing.html`, route `/pricing`)**: Paddle-ready pricing page displaying Pro Monthly ($10/mo) and Pro Annual ($100/yr), 7-day free trial terms, Grandfathered 50% price protection, and the official Paddle Merchant of Record legal disclosure.
    - **Public Dedicated 14-Day Refund Policy (`public/legal/refund-policy.html`, routes `/refund`, `/refund-policy`)**: Formal money-back guarantee, eligibility criteria, cancellation rules, and refund submission instructions via `photorium.app.help@gmail.com` and `https://paddle.net`.
24. Whop Subscription Checkout, Cloudflare Worker Verification & Removal of Legacy Gateways
    - **Cloudflare Worker Membership Verification (`https://photorium-verify.kiroemad374.workers.dev`, `src/services/whopService.ts`, `src/firebase-bridge.ts`)**: Client sends `POST` JSON `{ membershipId }` with `Content-Type: application/json` directly to our Cloudflare Worker endpoint without trailing slash and without any client-side API secrets. Unlocks Pro/VIP studio access on `{ valid: true }`, stores `membershipId` (`mem_...`), `status`, `planId`, and `renewsAt` in user profile (`users/{uid}/billing/state`) and `localStorage`, and silently re-verifies on app startup while keeping Firebase Auth and Firestore intact and removing unused Firebase Functions boilerplate.
    - **Frontend & Pricing Standardization (`public/static/js/10-publish-ready.js`, `public/pricing.html`, `public/legal/*.html`)**: Removed all Paddle/Stripe integrations and course bundle references, configured Monthly Plan ($10/month) and Annual Plan ($100/year, Save $20/yr) pointing to `https://whop.com/photorium-2/photorium-subscription/` (opened in a new browser tab/external window across Web, Tauri, and Capacitor), preserved offline `localStorage` basic library mode, documented "Existing active subscribers receive a permanent 50% discount on any future price increases.", and routed all support & billing inquiries to `photorium.app.help@gmail.com`.



