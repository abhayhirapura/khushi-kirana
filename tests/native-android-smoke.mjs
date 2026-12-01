import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = process.cwd();
const sdk = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk');
const serial = process.env.ANDROID_SERIAL ?? 'emulator-5554';
const adbPath = path.join(sdk, 'platform-tools/adb');
const adb = (...args) => execFileSync(adbPath, ['-s', serial, ...args], {
  stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 90000,
}).trim();

const apps = [
  { directory: 'mobile-customer', pkg: 'com.khushikirana.customer' },
  { directory: 'mobile-shopkeeper', pkg: 'com.khushikirana.shopkeeper' },
];

for (const app of apps) {
  const apk = path.join(root, app.directory, 'android/app/build/outputs/apk/release/app-release.apk');
  assert.ok(statSync(apk).size > 0, apk);
  const bundle = execFileSync('unzip', ['-p', apk, 'assets/index.android.bundle'], { maxBuffer: 16 * 1024 * 1024 });
  assert.ok(bundle.includes('http://127.0.0.1:5001/api/v1'), app.directory + ' demo API URL is missing from the APK');
}

assert.equal(adb('shell', 'getprop', 'sys.boot_completed'), '1');
adb('reverse', 'tcp:5001', 'tcp:5001');
for (const app of apps) {
  const apk = path.join(root, app.directory, 'android/app/build/outputs/apk/release/app-release.apk');
  assert.match(adb('install', '-r', apk), /Success/);
  const launch = adb('shell', 'am', 'start', '-W', '-n', app.pkg + '/.MainActivity');
  assert.match(launch, /Status: ok/);
  await sleep(3500);
  assert.ok(adb('shell', 'pidof', app.pkg), app.pkg + ' died after launch');
  const uiFile = '/sdcard/khushi-native-test.xml';
  adb('shell', 'uiautomator', 'dump', uiFile);
  const screen = adb('exec-out', 'cat', uiFile);
  assert.ok(screen.includes('package="' + app.pkg + '"'), app.pkg + ' did not display a native screen');
  if (app.pkg.endsWith('.shopkeeper')) assert.match(screen, /Private Login|Khushi Kirana Shopkeeper|Dashboard/);
  console.log(app.pkg + ': installed, started, stayed running, and rendered its native UI');
  adb('shell', 'rm', uiFile);
}
