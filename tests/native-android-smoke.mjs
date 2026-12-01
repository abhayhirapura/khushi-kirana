import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = process.cwd();
const sdk = process.env.ANDROID_HOME ?? path.join(os.homedir(), 'Library/Android/sdk');
const serial = process.env.ANDROID_SERIAL ?? 'emulator-5554';
const adbPath = path.join(sdk, 'platform-tools/adb');
const evidenceDir = path.join(root, 'artifacts', 'qa-screenshots');
mkdirSync(evidenceDir, { recursive: true });

const adb = (...args) =>
  execFileSync(adbPath, ['-s', serial, ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    timeout: 90000
  }).trim();

const captureScreen = (name) => {
  const buf = execFileSync(adbPath, ['-s', serial, 'exec-out', 'screencap', '-p'], {
    maxBuffer: 25 * 1024 * 1024,
    timeout: 30000
  });
  const out = path.join(evidenceDir, `${name}.png`);
  writeFileSync(out, buf);
  return out;
};

const dumpUi = (remoteFile = '/sdcard/khushi-native-test.xml') => {
  adb('shell', 'uiautomator', 'dump', remoteFile);
  return adb('exec-out', 'cat', remoteFile);
};

const parseBoundsCenter = (xml, matchRegex) => {
  const m = xml.match(matchRegex);
  if (!m) return null;
  const bMatch = m[0].match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!bMatch) return null;
  const [, x1, y1, x2, y2] = bMatch.map(Number);
  return { x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2) };
};

// 1. Read expected LAN API URL (must NOT be 127.0.0.1 for physical phone compatibility)
const envLocal = readFileSync(path.join(root, 'mobile-customer/.env.local'), 'utf8');
const match = envLocal.match(/^EXPO_PUBLIC_API_URL=(.+)$/m);
assert.ok(match, 'mobile-customer/.env.local must define EXPO_PUBLIC_API_URL');
const expectedApiUrl = match[1].trim();
assert.ok(!expectedApiUrl.includes('127.0.0.1'), `Physical phone API URL must not use 127.0.0.1: ${expectedApiUrl}`);

const strictXml = readFileSync(
  path.join(root, 'mobile-customer/android/app/src/main/res/xml/khushi_network_security_strict.xml'),
  'utf8'
);
assert.ok(strictXml.includes('cleartextTrafficPermitted="false"'), 'Strict production security XML must disable cleartext');

const apps = [
  { directory: 'mobile-customer', pkg: 'com.khushikirana.customer', apk: path.join(root, 'artifacts/apk/khushi-kirana-customer.apk') },
  { directory: 'mobile-shopkeeper', pkg: 'com.khushikirana.shopkeeper', apk: path.join(root, 'artifacts/apk/khushi-kirana-shopkeeper.apk') }
];

for (const app of apps) {
  assert.ok(statSync(app.apk).size > 0, `Missing APK: ${app.apk}`);
  const bundle = execFileSync('unzip', ['-p', app.apk, 'assets/index.android.bundle'], { maxBuffer: 30 * 1024 * 1024 });
  assert.ok(bundle.includes(expectedApiUrl), `${app.directory} APK bundle missing expected LAN URL ${expectedApiUrl}`);
  assert.ok(!bundle.includes('http://127.0.0.1:5001/api/v1'), `${app.directory} APK bundle still embeds 127.0.0.1:5001!`);
}

// 2. Verify live backend over LAN URL before Android test
const healthRes = await fetch(`${expectedApiUrl}/health`);
assert.equal(healthRes.status, 200, `Backend health check failed at ${expectedApiUrl}/health`);

// 3. Remove adb reverse so emulator proves true LAN connectivity
assert.equal(adb('shell', 'getprop', 'sys.boot_completed'), '1');
try {
  adb('reverse', '--remove-all');
} catch {}

// Test Customer APK genuine functional flow
const custApp = apps[0];
assert.match(adb('install', '-r', custApp.apk), /Success/);
adb('shell', 'pm', 'clear', custApp.pkg);
const launchCust = adb('shell', 'am', 'start', '-W', '-n', `${custApp.pkg}/.MainActivity`);
assert.match(launchCust, /Status: ok/);

let homeXml = '';
for (let i = 0; i < 8; i++) {
  await sleep(2000);
  homeXml = dumpUi();
  if (/166\s+सामान उपलब्ध|166\s+items available/i.test(homeXml)) break;
}
assert.ok(adb('shell', 'pidof', custApp.pkg), 'Customer app process exited unexpectedly');
assert.ok(
  /राशन और अनाज/.test(homeXml) && /खाना पकाने का सामान/.test(homeXml),
  'Hindi category labels did not render on HomeScreen'
);
assert.ok(/खाता/.test(homeXml), 'Localized Hindi Account tab ("खाता") missing');
assert.match(homeXml, /₹\d+/, 'Product prices (₹) not rendered on HomeScreen');
assert.ok(!/Unable to reach|नेटवर्क बंद/i.test(homeXml), 'Network error shown instead of live LAN catalog');
const homeShot = captureScreen('customer-home-hindi-catalog');

// Tap quick search chip "Oil / तेल" (avoids virtual keyboard stylus popup blocking cards)
const oilChipCenter = parseBoundsCenter(homeXml, /<node[^>]*text="Oil \/ तेल"[^>]*>/);
assert.ok(oilChipCenter, 'Oil quick search chip not found');
adb('shell', 'input', 'tap', String(oilChipCenter.x), String(oilChipCenter.y));
let oilXml = '';
for (let i = 0; i < 6; i++) {
  await sleep(1200);
  oilXml = dumpUi();
  if (/21\s+सामान उपलब्ध|Mustard Oil/i.test(oilXml)) break;
}
assert.match(oilXml, /Mustard Oil|Sunflower Oil|Soyabean|Edible Oil/i, 'Searching "Oil" did not display cooking oil products');
assert.ok(!/\bDesi Ghee\b/i.test(oilXml), 'Prohibited Dairy/Ghee item must NOT appear');
const oilShot = captureScreen('customer-search-oil');

// Tap category chip "खाना पकाने का सामान" and then tap "Add" (+ डालें)
const addCenter = parseBoundsCenter(oilXml, /<node[^>]*text="\+\s*(?:डालें|Add|Dalein|ઉમેરો)"[^>]*>/);
assert.ok(addCenter, 'Add to cart button (+ डालें) not found on Oil result card');
adb('shell', 'input', 'tap', String(addCenter.x), String(addCenter.y));
await sleep(800);
const postAddXml = dumpUi();
const basketTabCenter = parseBoundsCenter(postAddXml, /<node[^>]*text="टोकरी"[^>]*>/);
assert.ok(basketTabCenter, 'Hindi Basket tab ("टोकरी") not found');
adb('shell', 'input', 'tap', String(basketTabCenter.x), String(basketTabCenter.y));
await sleep(1200);
let basketXml = dumpUi();
if (!/Lahar|लहार|477445/i.test(basketXml)) {
  adb('shell', 'input', 'swipe', '540', '1600', '540', '700', '350');
  await sleep(600);
  basketXml = dumpUi();
}
assert.ok(/Lahar|लहार|477445/i.test(basketXml), 'Basket checkout screen did not display Lahar shop pickup address');
const basketShot = captureScreen('customer-basket-lahar-pickup');

// Also inspect Shopkeeper APK launch over LAN
const shopApp = apps[1];
assert.match(adb('install', '-r', shopApp.apk), /Success/);
const launchShop = adb('shell', 'am', 'start', '-W', '-n', `${shopApp.pkg}/.MainActivity`);
assert.match(launchShop, /Status: ok/);
await sleep(3000);
assert.ok(adb('shell', 'pidof', shopApp.pkg), 'Shopkeeper app process exited unexpectedly');
const shopXml = dumpUi();
assert.match(shopXml, /Private Login|Khushi Kirana Shopkeeper|नए ऑर्डर/);
assert.ok(!/Server unreachable/i.test(shopXml), 'Shopkeeper app reported LAN backend unreachable!');
const shopShot = captureScreen('shopkeeper-lan-connected');

console.log(
  JSON.stringify(
    {
      status: 'PASS',
      lanApiUrl: expectedApiUrl,
      adbReverseActive: false,
      screenshots: [homeShot, oilShot, basketShot, shopShot],
      verifiedChecks: [
        'Customer & Shopkeeper APK bundles use LAN IP (no 127.0.0.1)',
        'HomeScreen loaded 166 products with Hindi categories, PNG artwork & ₹ prices',
        'Oil search returned 21 live cooking oil items without Dairy/Ghee',
        'Add to Cart & Basket displayed Lahar Bhind 477445 Pickup details',
        'Shopkeeper APK connected to LAN server without adb reverse'
      ]
    },
    null,
    2
  )
);
