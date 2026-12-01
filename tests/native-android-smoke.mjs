import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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

// 1. Read expected LAN API URL & validate bundle integrity
const envLocal = readFileSync(path.join(root, 'mobile-customer/.env.local'), 'utf8');
const match = envLocal.match(/^EXPO_PUBLIC_API_URL=(.+)$/m);
assert.ok(match, 'mobile-customer/.env.local must define EXPO_PUBLIC_API_URL');
const expectedApiUrl = match[1].trim();
const lanOrigin = expectedApiUrl.replace(/\/api(\/v1)?\/?$/, '');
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

// 2. Verify full HTTP APK download SHA-256 against artifact
const healthRes = await fetch(`${expectedApiUrl}/health`);
assert.equal(healthRes.status, 200, `Backend health check failed at ${expectedApiUrl}/health`);

const origSha = createHash('sha256').update(readFileSync(apps[0].apk)).digest('hex');
const apkResp = await fetch(`${lanOrigin}/downloads/khushi-kirana-customer.apk`);
assert.equal(apkResp.status, 200, 'Customer APK download HTTP status must be 200');
assert.equal(apkResp.headers.get('content-type'), 'application/vnd.android.package-archive');
const dlBuf = Buffer.from(await apkResp.arrayBuffer());
const dlSha = createHash('sha256').update(dlBuf).digest('hex');
assert.equal(dlBuf.length, statSync(apps[0].apk).size, 'Downloaded APK byte size mismatch');
assert.equal(dlSha, origSha, 'Downloaded APK SHA-256 mismatch');

// 3. Remove adb reverse so emulator proves true LAN connectivity
assert.equal(adb('shell', 'getprop', 'sys.boot_completed'), '1');
try {
  adb('reverse', '--remove-all');
} catch {}

// 4. Install & exercise Customer APK screens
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
assert.ok(/राशन और अनाज/.test(homeXml) && /खाना पकाने का सामान/.test(homeXml), 'Hindi category labels did not render on HomeScreen');
assert.ok(/खाता/.test(homeXml), 'Localized Hindi Account tab ("खाता") missing');
assert.match(homeXml, /₹\d+/, 'Product prices (₹) not rendered on HomeScreen');
const homeShot = captureScreen('customer-home-hindi-catalog');

// Quick search Oil & inspect results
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

// Add item to basket -> inspect Basket tab -> inspect Account tab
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

const accTabCenter = parseBoundsCenter(basketXml, /<node[^>]*text="खाता"[^>]*>/);
assert.ok(accTabCenter, 'Account tab ("खाता") not found');
adb('shell', 'input', 'tap', String(accTabCenter.x), String(accTabCenter.y));
await sleep(1200);
const accXml = dumpUi();
assert.ok(/9329341756/.test(accXml) && /477445|लहार/.test(accXml), 'Account screen missing Lahar business contact or address');
const accShot = captureScreen('customer-account-lahar-details');

// 5. Install & test Shopkeeper APK login & Orders dashboard over LAN
const shopApp = apps[1];
assert.match(adb('install', '-r', shopApp.apk), /Success/);
adb('shell', 'pm', 'clear', shopApp.pkg);
const launchShop = adb('shell', 'am', 'start', '-W', '-n', `${shopApp.pkg}/.MainActivity`);
assert.match(launchShop, /Status: ok/);
await sleep(3000);
const loginXml = dumpUi();
assert.match(loginXml, /Private Login|Khushi Kirana Shopkeeper/);
assert.ok(!/Server unreachable/i.test(loginXml), 'Shopkeeper app reported LAN backend unreachable!');
const shopShot = captureScreen('shopkeeper-lan-connected');

const editBoxes = [...loginXml.matchAll(/<node[^>]*class="android\.widget\.EditText"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)];
assert.ok(editBoxes.length >= 2, 'Shopkeeper login EditText fields not found');
const center = (m) => [Math.round((+m[1] + +m[3]) / 2), Math.round((+m[2] + +m[4]) / 2)];
const [ex, ey] = center(editBoxes[0]);
const [px, py] = center(editBoxes[1]);
const loginBtn = parseBoundsCenter(loginXml, /<node[^>]*text="Private Login"[^>]*>/);
assert.ok(loginBtn, 'Private Login button not found');

adb('shell', 'input', 'tap', String(ex), String(ey));
await sleep(250);
adb('shell', 'input', 'text', 'owner@khushikirana.local');
adb('shell', 'input', 'keyevent', '4');
await sleep(250);
adb('shell', 'input', 'tap', String(px), String(py));
await sleep(250);
adb('shell', 'input', 'text', 'KhushiOwner#2026!');
adb('shell', 'input', 'keyevent', '4');
await sleep(250);
adb('shell', 'input', 'tap', String(loginBtn.x), String(loginBtn.y));
await sleep(3200);
const dashXml = dumpUi();
assert.match(dashXml, /नए ऑर्डर|Refresh Orders/, 'Shopkeeper Orders dashboard did not load after login');
const dashShot = captureScreen('shopkeeper-orders-dashboard');

// Clean up private shopkeeper app session after test
adb('shell', 'pm', 'clear', shopApp.pkg);

console.log(
  JSON.stringify(
    {
      status: 'PASS',
      lanApiUrl: expectedApiUrl,
      adbReverseActive: false,
      customerApkSha256: origSha,
      customerApkBytes: dlBuf.length,
      screenshots: [homeShot, oilShot, basketShot, accShot, shopShot, dashShot]
    },
    null,
    2
  )
);
