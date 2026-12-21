# Photorium Cross-Platform Store Release Guide (Tauri + Capacitor)

## Architecture Summary
- **Desktop Native (`src-tauri/`)**: Tauri v2 wrapping the Vite + WebGL2/WebGPU Photorium studio with strict CSP, least-privilege scoped FS capabilities (`$PICTURE`, `$DOWNLOAD`, `$DOCUMENT`, `$APPDATA`), signed auto-updater endpoint (`/api/app/updates.json`), and Defender license binding.
- **Mobile & Tablet Native (`capacitor.config.ts`, `capacitor/`)**: Capacitor bundling `dist/` with HTTPS-only transport (`cleartext: false`, `webContentsDebuggingEnabled: false`), Apple App Store `PrivacyInfo.xcprivacy`, and Android 13+ scoped media permissions.

## 1. Windows & Microsoft Store (Silent ZIP App + Tauri v2 `.exe`/`.msi`/MSIX)
1. **1-Click Silent Windows Local App**: Unzip `Photorium-Local-Studio.zip` and double-click `Photorium.vbs` (or `Launch Photorium.bat`) to launch Photorium silently in a standalone desktop app window with zero terminal clutter.
2. **Native Standalone `.exe` / `.msi` Installer**: Double-click `Build-Windows-EXE.bat` (or install Rust + Node + WebView2 and run):
   ```bash
   npm run build
   npx tauri build --target x86_64-pc-windows-msvc
   ```
   Uses `src-tauri/icons/icon.ico` and `src-tauri/icons/icon.png` for the Windows executable, taskbar, and MSIX/NSIS installers.
3. Package `.msi` / `.exe` output for **Microsoft Store** submission using MSIX Packaging Tool (`identity: app.photorium.studio`) and sign with your publisher certificate (`bundle.windows.certificateThumbprint`).

## 2. macOS / Mac App Store (Tauri v2)
1. Build universal macOS `.app` and `.dmg` on Apple Silicon / Intel:
   ```bash
   npm run build
   npx tauri build --target universal-apple-darwin
   ```
2. Uses `src-tauri/entitlements.plist` (App Sandbox + user-selected & Pictures read/write + outbound HTTPS). Sign with Developer ID or Mac App Distribution certificate and notarize via `xcrun notarytool`.

## 3. iPhone & iPad — Apple App Store (Capacitor `.ipa`)
1. Initialize iOS project on macOS (`Xcode 15+`):
   ```bash
   npm run build
   npx cap add ios
   ```
2. Copy `capacitor/PrivacyInfo.xcprivacy` into `ios/App/App/PrivacyInfo.xcprivacy` and merge permission strings from `capacitor/ios-Info.plist.template` into `ios/App/App/Info.plist`.
3. Sync and archive `.ipa` in Xcode for TestFlight / App Store Connect upload:
   ```bash
   npx cap sync ios
   npx cap open ios
   ```
   Choose **Product -> Archive -> Distribute App** in Xcode to export `Photorium.ipa`.

## 4. Android — Direct `.apk` & Google Play `.aab` (Capacitor)
1. Direct signed `.apk` is generated automatically by `npm run build` (`scripts/generate-clean-apk.py`) at `/download/photorium.apk` with `minSdkVersion` 29 (Android 10) -> `targetSdkVersion` 35.
2. For Google Play Store `.aab` bundles (`Android Studio` + JDK 17):
   ```bash
   npm run build
   npx cap add android
   ```
3. Merge scoped `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` and `android:usesCleartextTraffic="false"` from `capacitor/android-AndroidManifest.xml.template`.
4. Generate signed `.aab` bundle (`Build -> Generate Signed Bundle / APK` or `./gradlew bundleRelease`) after `npx cap sync android`.

## 5. Keeping Future Updates in Sync
- Every feature edit updates `VERSION`, `releases.json`, and `public/static/js/14-firebase-bridge.js` via `node scripts/sync-version.mjs` / `npm run build`.
- Both `/api/desktop/export.zip`, `/download/photorium.apk`, and `/api/app/updates.json` serve the live versioned build automatically with zero manual file sync drift.

