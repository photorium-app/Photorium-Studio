# Security Summary

Photorium Studio (“Photorium”) implements comprehensive defense-in-depth security hardening across all client, server, and cross-platform native boundaries:

1. **Server-Side Secrets & Admin Resolution**: All sensitive credentials (`GEMINI_API_KEY`, Paddle webhook secrets, Stripe keys) are stored securely in `process.env`. Owner admin privileges have been decoupled from client source literals, utilizing verified Firestore `/admins/{uid}` queries and server-side allowlists (`OWNER_ADMIN_EMAILS`).
2. **Path Confinement & Archive Hygiene**: Downloadable studio ZIP archives (`/api/desktop/export.zip`) automatically exclude sensitive files (`.env*`, `.sg-integrity.json`, `server_config.json`, `.pem`, `.key`, `.db*`) and heavy build directories (`target`, `build`, `Pods`, `node_modules`, `dist`, `library`).
3. **Cross-Platform Native Least-Privilege**: Tauri v2 (`src-tauri/`) and Capacitor (`capacitor/`) configurations enforce strict CSP rules, platform privacy manifests, and scoped native capabilities.
4. **Memory Safety & Resource Protection**: Scratch canvas reuse, `sgResourceGuard` blob URL tracking/revocation, WebGL context loss recovery, and bounded LRU decal caching prevent memory leaks across long editing sessions.
5. **Worker Compute & RAW Demosaic Isolation**: Heavy sensor-level demosaicing, blur variance, and 256-bin histograms run in dedicated Web Workers passing zero-copy Transferable ArrayBuffers, avoiding main-thread starvation.

## PoC Verification

- **Automated Headless Stress & E2E Suite**: Successfully ran `npx tsx scripts/stress-e2e-test.ts` (`npm test`) with 61/61 assertions passing across RAW demosaicing, reactive state selectors, Tauri/Capacitor configs, client admin literal hygiene, PTP camera tethering packet serialization, live view frame extraction, focus bracket planning, CRDT 3-way delta state merging, WebGPU WGSL compute shaders (adjustments, 3D LUT, and NLM denoising), and Display P3 color management.
- **Real-Time CRDT Live Rooms**: Verified Server-Sent Events (SSE) live multi-device room synchronization with SQLite document persistence (`crdt_documents`) and sub-60ms debounced delta broadcasting.
- **Tethered Live View & Focus Stacking**: Verified real-time 30 FPS viewfinder frame extraction (JPEG SOI/EOI parsing), PTP motor focus stepping (0x9205), and automated focus bracket series (3–20 shots).
- **WebGPU WGSL 3D LUT & Spatial NLM Denoising**: Verified 16x16 workgroup compute shaders executing hardware trilinear 3D LUT film emulation and spatial Non-Local Means (NLM) sensor noise reduction.
- **Display P3 Wide-Gamut Pipeline**: Verified hardware wide-gamut detection, Bradford D65 sRGB-to-Display P3 matrix transformations, Display P3 canvas buffer allocation, and live sRGB proofing toggle.
- **Pricing & Course Integrity**: Retained $12/mo Course + Standard in "Coming Soon" state with no pricing contradictions and preserved existing subscription policies.
- **Dynamic Admin Verification**: Verified that `/api/analytics/summary` and admin routes evaluate caller identity securely via Firebase token claims and Firestore `/admins/{uid}` without client email literals.
- **Archive Security Filtering**: Verified that `/api/desktop/export.zip` packs core release files while stripping local `.env` and SQLite databases.
- **Tauri & Capacitor Integration**: Verified native capability configs, schema definitions, and update endpoints (`/api/app/updates.json`).
- **Memory & GPU Stability**: Verified WebGL context recovery and blob URL cleanup across multi-frame operations and video exports.
