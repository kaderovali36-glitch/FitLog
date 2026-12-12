# FitLog Mobile

Offline Android app for workout logging. App data stays on the device; no API server or Telegram bot is required.

## Build

1. Install Node.js LTS, Android Studio, Android SDK, and JDK 21.
2. In this folder run `npm install`.
3. Run `npm run build` and then `npx cap sync android`.
4. Open the `android` folder in Android Studio and build a debug APK.

The `android` directory is the native Android project. Do not commit `node_modules`, `dist`, `android/.gradle`, generated `build` directories, or `android/local.properties`.
