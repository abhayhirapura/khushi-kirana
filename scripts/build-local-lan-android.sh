#!/usr/bin/env bash
set -euo pipefail

export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home}"
export PATH="$JAVA_HOME/bin:$PATH"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="$ROOT_DIR/artifacts/apk"
mkdir -p "$OUT_DIR"

SYNC_OUT="$(node "$ROOT_DIR/scripts/sync-mobile-lan.mjs")"
echo "$SYNC_OUT"
API_URL="$(grep -E '^EXPO_PUBLIC_API_URL=' "$ROOT_DIR/mobile-customer/.env.local" | cut -d= -f2-)"
LAN_ORIGIN="${API_URL%/api/v1}"

echo "Checking reachable backend at $LAN_ORIGIN/api/health ..."
curl -fsS --max-time 5 "$LAN_ORIGIN/api/health" >/dev/null
echo "Backend reachable at $LAN_ORIGIN"

export EXPO_PUBLIC_API_URL="$API_URL"

build_app() {
  local app_dir="$1"
  local dest_apk="$2"
  echo "Building local LAN release APK for $app_dir with EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL ..."
  (
    cd "$ROOT_DIR/$app_dir/android"
    ./gradlew :app:assembleRelease --console=plain --no-daemon
    local built_apk="$ROOT_DIR/$app_dir/android/app/build/outputs/apk/release/app-release.apk"
    node -e "
      const { execFileSync } = require('child_process');
      const buf = execFileSync('unzip', ['-p', process.argv[1], 'assets/index.android.bundle'], { maxBuffer: 30 * 1024 * 1024 });
      if (!buf.includes(process.argv[2])) { console.error('ERROR: missing ' + process.argv[2]); process.exit(1); }
      if (buf.includes('http://127.0.0.1:5001/api/v1')) { console.error('ERROR: still contains 127.0.0.1:5001'); process.exit(1); }
    " "$built_apk" "$EXPO_PUBLIC_API_URL"
    cp -f "$built_apk" "$dest_apk"
  )
}

build_app "mobile-customer" "$OUT_DIR/khushi-kirana-customer.apk"
build_app "mobile-shopkeeper" "$OUT_DIR/khushi-kirana-shopkeeper.apk"

echo "Verified APK builds:"
ls -lh "$OUT_DIR/khushi-kirana-customer.apk" "$OUT_DIR/khushi-kirana-shopkeeper.apk"
