#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${PROD_API_URL:-}" ]]; then
  echo "ERROR: Set PROD_API_URL=https://api.yourdomain.in/api/v1 before building production Android binaries."
  exit 1
fi
if [[ ! "$PROD_API_URL" =~ ^https:// ]]; then
  echo "ERROR: PROD_API_URL must start with https:// for production builds (got: $PROD_API_URL)"
  exit 1
fi

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export PATH="$JAVA_HOME/bin:$PATH"
export EXPO_PUBLIC_API_URL="$PROD_API_URL"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT_DIR/artifacts/prod-apk"
mkdir -p "$OUT_DIR"

build_prod_app() {
  local app_dir="$1"
  local apk_out="$2"
  local aab_out="$3"
  local ks_props="$ROOT_DIR/$app_dir/android/keystore.properties"

  if [[ ! -f "$ks_props" ]]; then
    echo "ERROR: Missing $ks_props — generate a release keystore and copy from keystore.properties.example first."
    exit 1
  fi

  echo "Building signed HTTPS production APK & AAB for $app_dir ($EXPO_PUBLIC_API_URL)..."
  (
    cd "$ROOT_DIR/$app_dir/android"
    ./gradlew :app:assembleRelease :app:bundleRelease -PprodRelease=true --console=plain --no-daemon
    local built_apk="$ROOT_DIR/$app_dir/android/app/build/outputs/apk/release/app-release.apk"
    local built_aab="$ROOT_DIR/$app_dir/android/app/build/outputs/bundle/release/app-release.aab"
    node -e "
      const { execFileSync } = require('child_process');
      const buf = execFileSync('unzip', ['-p', process.argv[1], 'assets/index.android.bundle'], { maxBuffer: 30 * 1024 * 1024 });
      if (!buf.includes(process.argv[2])) { console.error('ERROR: missing ' + process.argv[2]); process.exit(1); }
      if (/127\.0\.0\.1|192\.168\./.test(buf.toString('utf8'))) { console.error('ERROR: LAN/localhost IP leaked into prod bundle!'); process.exit(1); }
    " "$built_apk" "$EXPO_PUBLIC_API_URL"
    cp -f "$built_apk" "$apk_out"
    cp -f "$built_aab" "$aab_out"
  )
}

build_prod_app "mobile-customer" "$OUT_DIR/khushi-kirana-customer-prod.apk" "$OUT_DIR/khushi-kirana-customer-prod.aab"
build_prod_app "mobile-shopkeeper" "$OUT_DIR/khushi-kirana-shopkeeper-prod.apk" "$OUT_DIR/khushi-kirana-shopkeeper-prod.aab"
ls -lh "$OUT_DIR"
