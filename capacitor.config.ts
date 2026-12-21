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
    // Compatible with Android 7.0 (API 24) through Android 15/16+ (no maxSdkVersion cap)
    minSdkVersion: 24,
    targetSdkVersion: 34,
    flavor: 'release',
    buildOptions: {
      signingType: 'apksigner',
      releaseType: 'APK'
    }
  }
};

export default config;
