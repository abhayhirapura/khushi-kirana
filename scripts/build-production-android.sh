#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${EXPO_PUBLIC_API_URL:-}" ]] || [[ ! "${EXPO_PUBLIC_API_URL}" =~ ^https:// ]]; then
  echo "ERROR: EXPO_PUBLIC_API_URL must be set to your production HTTPS API URL (e.g. https://api.khushikirana.in/api/v1)"
  exit 1
fi

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export PATH="$JAVA_HOME/bin:$PATH"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT_DIR/artifacts/apk/production"
mkdir -p "$OUT_DIR"

echo "Building HTTPS-only production APK + AAB for Customer App..."
(
  cd "$ROOT_DIR/mobile-customer/android"
  if [[ ! -f keystore.properties ]]; then
    echo "WARN: mobile-customer/android/keystore.properties missing — using fallback signing until release keystore is configured."
  fi
  ./gradlew :app:assembleRelease :app:bundleRelease --console=plain --no-daemon -PprodRelease=true
  cp app/build/outputs/apk/release/app-release.apk "$OUT_DIR/khushi-kirana-customer-prod.apk"
  cp app/build/outputs/bundle/release/app-release.aab "$OUT_DIR/khushi-kirana-customer-prod.aab"
)

echo "Building HTTPS-only private production APK for Shopkeeper App..."
(
  cd "$ROOT_DIR/mobile-shopkeeper/android"
  if [[ ! -f keystore.properties ]]; then
    echo "WARN: mobile-shopkeeper/android/keystore.properties missing — using fallback signing until release keystore is configured."
  fi
  ./gradlew :app:assembleRelease --console=plain --no-daemon -PprodRelease=true
  cp app/build/outputs/apk/release/app-release.apk "$OUT_DIR/khushi-kirana-shopkeeper-prod-PRIVATE.apk"
)

echo "Done. Production artifacts in $OUT_DIR"
