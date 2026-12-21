#!/usr/bin/env bash
set -e
echo "Building web assets..."
npm run build

SDK_DIR="/tmp/android-sdk"
export ANDROID_HOME="$SDK_DIR"
export PATH="$SDK_DIR/cmdline-tools/latest/bin:$SDK_DIR/platform-tools:$PATH"

echo "Accepting licenses..."
mkdir -p "$SDK_DIR/licenses"
echo "24333f8563b92657410eb2f1b10d9f36f863b49f" > "$SDK_DIR/licenses/android-sdk-license"
echo "d56f5187479451eabf01fb78af6dfcb131964887" >> "$SDK_DIR/licenses/android-sdk-license"
echo "84831b9409646a918e30573bab4c9c91346d8abd" > "$SDK_DIR/licenses/android-sdk-preview-license" || true

echo "Installing platform & build tools..."
sdkmanager --install "platform-tools" "platforms;android-34" "build-tools;34.0.0" > /dev/null

echo "Syncing Capacitor..."
npx cap sync android

echo "Building APK with Gradle..."
cd android
chmod +x gradlew || true
if [ -f "./gradlew" ]; then
  ./gradlew assembleDebug
else
  gradle assembleDebug
fi

APK_PATH=$(find app/build/outputs/apk -name "*.apk" | head -n 1)
if [ -n "$APK_PATH" ]; then
  mkdir -p ../public/download
  cp "$APK_PATH" ../public/download/photorium.apk
  echo "SUCCESS: APK at public/download/photorium.apk"
else
  echo "ERROR: APK not found"
  exit 1
fi
