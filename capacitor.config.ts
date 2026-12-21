const config: any = {
  appId: 'app.photorium.studio',
  appName: 'Photorium',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#060b18',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    cleartext: false,
    allowNavigation: [
      '*.firebaseapp.com',
      'identitytoolkit.googleapis.com',
      'securetoken.googleapis.com',
      'firestore.googleapis.com',
      'whop.com',
      '*.whop.com',
      'photorium-verify.kiroemad374.workers.dev'
    ]
  },
  ios: {
    contentInset: 'automatic',
    scrollEnabled: true,
    preferredContentMode: 'mobile',
    limitsNavigationsToAppBoundDomains: false
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    // Modern Android compatibility: Android 10 (API 29) to max (API 35+)
    minSdkVersion: 29,
    targetSdkVersion: 34,
    maxSdkVersion: 35,
    flavor: 'release',
    buildOptions: {
      signingType: 'apksigner',
      releaseType: 'APK'
    }
  }
};

export default config;
