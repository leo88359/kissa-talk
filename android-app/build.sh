#!/usr/bin/env bash
# Builds the Kissa Talk APK (runs on GitHub Actions; needs Node 22, JDK 21, Android SDK).
set -euo pipefail
cd "$(dirname "$0")"
echo "== npm install"; npm install --no-audit --no-fund
echo "== versions"; npx cap --version; node -e "console.log(require('@capacitor/android/package.json').version)"
rm -rf android
echo "== cap add android"; npx cap add android
echo "== patch native project"; python3 native/patch.py
echo "== cap sync"; npx cap sync android
echo "== gradle"; cd android && chmod +x gradlew && ./gradlew assembleRelease --no-daemon --stacktrace --warning-mode=summary && cd ..
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
echo "== sign with $BT"
mkdir -p out
"$BT/zipalign" -f -p 4 android/app/build/outputs/apk/release/app-release-unsigned.apk out/aligned.apk
"$BT/apksigner" sign --ks signing/kissa-release.keystore --ks-pass pass:kissatalk --ks-key-alias kissa --key-pass pass:kissatalk --out out/KissaTalk.apk out/aligned.apk
"$BT/apksigner" verify --print-certs out/KissaTalk.apk
ls -la out
