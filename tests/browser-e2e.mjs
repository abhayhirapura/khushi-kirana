import { chromium } from 'playwright';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from '../backend/node_modules/mongoose/index.js';
import StoreSettings from '../backend/src/models/StoreSettings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCREENSHOT_DIR = path.join(ROOT, 'artifacts/screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const BACKEND_PORT = 5002;
const FRONTEND_PORT = 5175;
const ADMIN_PORT = 5176;
const DB_URI = 'mongodb://127.0.0.1:27017/khushi_browser_e2e';

function startProc(cmd, args, env = {}, cwd = ROOT) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  return child;
}

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function run() {
  // 1. Reset and seed dedicated browser E2E database
  await mongoose.connect(DB_URI);
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();

  await new Promise((resolve, reject) => {
    const seeder = startProc('node', ['backend/src/seeder.js', '--with-demo-accounts'], {
      MONGODB_URI: DB_URI,
      JWT_SECRET: 'browser_e2e_jwt_secret_key_32_characters_plus'
    });
    let out = '';
    seeder.stdout.on('data', (d) => { out += d.toString(); });
    seeder.stderr.on('data', (d) => { out += d.toString(); });
    seeder.on('exit', (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`Seeder failed (${code}): ${out}`));
    });
  });

  await mongoose.connect(DB_URI);
  await StoreSettings.updateMany({}, { $set: { 'paymentSettings.razorpayEnabled': true } });
  await mongoose.disconnect();

  // 2. Start Backend, Customer Web, and Admin Web
  const backendProc = startProc('node', ['backend/src/server.js'], {
    NODE_ENV: 'test',
    PORT: String(BACKEND_PORT),
    MONGODB_URI: DB_URI,
    JWT_SECRET: 'browser_e2e_jwt_secret_key_32_characters_plus',
    PAYMENT_MODE: 'test',
    CUSTOMER_APP_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT}`,
    ADMIN_APP_ORIGINS: `http://127.0.0.1:${ADMIN_PORT}`
  });

  const frontendProc = startProc('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(FRONTEND_PORT)], {
    BACKEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
    PORT: String(FRONTEND_PORT),
    VITE_API_URL: '/api'
  }, path.join(ROOT, 'frontend'));

  const adminProc = startProc('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(ADMIN_PORT)], {
    BACKEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
    PORT: String(ADMIN_PORT),
    VITE_API_URL: '/api'
  }, path.join(ROOT, 'admin-web'));

  backendProc.stderr.on('data', (d) => console.error('[BACKEND]', d.toString()));
  frontendProc.stderr.on('data', (d) => console.error('[FRONTEND]', d.toString()));
  adminProc.stderr.on('data', (d) => console.error('[ADMIN]', d.toString()));

  const browser = await chromium.launch({ headless: true });
  const results = {
    viewportsChecked: [],
    performance: {},
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    brokenImages: [],
    assertions: []
  };

  try {
    await Promise.all([
      waitForHttp(`http://127.0.0.1:${BACKEND_PORT}/api/health`),
      waitForHttp(`http://127.0.0.1:${FRONTEND_PORT}`),
      waitForHttp(`http://127.0.0.1:${ADMIN_PORT}`)
    ]);

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      results.pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        results.failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    // ─── A. CUSTOMER STOREFRONT & RESPONSIVE VIEWPORTS ───────────────
    const tNavStart = Date.now();
    await page.goto(`http://127.0.0.1:${FRONTEND_PORT}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('a[href^="/products/"]', { timeout: 10000 });
    results.performance.customerInitialLoadMs = Date.now() - tNavStart;

    // Assert rendered customer content, not just product containers or API success.
    const firstCard = page.locator('[data-testid="product-card"]').first();
    await firstCard.waitFor({ timeout: 10000 });
    const firstProductName = await firstCard.locator('h3').innerText();
    const firstProductPrice = await firstCard.getByText(/₹\d+/).first().innerText();
    const firstProductImage = firstCard.locator('img').first();
    const firstProductAdd = firstCard.getByRole('button', { name: /डालें|Add/i }).first();
    if (!firstProductName.trim()) throw new Error('Product card name is not visible');
    if (!/₹\d+/.test(firstProductPrice)) throw new Error('Product card price is not visible');
    if (!(await firstProductImage.isVisible())) throw new Error('Product card image is not visible');
    if (!(await firstProductAdd.isVisible())) throw new Error('Product purchase control is not visible');
    const productImageState = await firstProductImage.evaluate((img) => ({ complete: img.complete, naturalWidth: img.naturalWidth }));
    if (!productImageState.complete || productImageState.naturalWidth === 0) throw new Error('Product image did not load');
    results.assertions.push('Rendered product name, price, image, and purchase control verified');

    const tApiStart = Date.now();
    await page.evaluate(() => fetch('/api/products?page=1&limit=24').then((r) => r.json()));
    results.performance.productsApiMs = Date.now() - tApiStart;

    // Verify ZERO admin links in customer UI & valid Customer APK download button when APK exists
    const adminHrefCount = await page.locator('a[href*="/admin"]').count();
    const adminTextCount = await page.getByText(/Admin Dashboard/i).count();
    if (adminHrefCount !== 0 || adminTextCount !== 0) throw new Error('Admin link leaked into customer storefront!');
    if (fs.existsSync(path.join(ROOT, 'artifacts/apk/khushi-kirana-customer.apk'))) {
      await page.waitForSelector('a[href="/downloads/khushi-kirana-customer.apk"]', { timeout: 5000 });
    }
    const shopkeeperApkLinks = await page.locator('a[href*="shopkeeper"]').count();
    if (shopkeeperApkLinks !== 0) throw new Error('Shopkeeper APK leaked publicly!');
    results.assertions.push('No admin links in customer web & safe customer APK download verified');

    // Verify zero broken images on storefront
    const brokenOnHome = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((i) => i.src);
    });
    results.brokenImages.push(...brokenOnHome);
    if (brokenOnHome.length > 0) throw new Error(`Broken images found: ${brokenOnHome.join(', ')}`);
    results.assertions.push('All storefront images loaded with naturalWidth > 0');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'customer-home-desktop.png'), fullPage: false });

    // Check viewports 320, 360, 375, 390, 414, 768 for zero horizontal overflow
    for (const width of [320, 360, 375, 390, 414, 768]) {
      await page.setViewportSize({ width, height: 740 });
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      results.viewportsChecked.push({ width, horizontalOverflow: overflow });
      if (overflow) throw new Error(`Horizontal overflow detected at viewport ${width}px`);
      if (width === 360) {
        const hasBottomNav = await page.locator('nav[aria-label="Mobile Navigation"]').isVisible();
        if (!hasBottomNav) throw new Error('Mobile bottom navigation missing at 360px');
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'customer-home-360px.png'), fullPage: false });
      }
    }
    results.assertions.push('Zero horizontal overflow & mobile bottom bar verified at 320-768px');

    await page.setViewportSize({ width: 1280, height: 800 });

    // Test all 4 languages (en -> hi-Latn -> gu -> hi)
    const langSelect = page.locator('select[aria-label="भाषा"], select[aria-label="Language"], select').first();
    await langSelect.selectOption('en');
    await page.waitForSelector('text=Order Online. Pick Up. No Waiting.');
    await langSelect.selectOption('hi-Latn');
    await page.waitForSelector('text=Ghar se order karein');
    await langSelect.selectOption('gu');
    await page.waitForSelector('text=ઘરેથી ઓર્ડર કરો');
    await langSelect.selectOption('hi');
    await page.waitForSelector('text=घर से ऑर्डर करें');
    results.assertions.push('All 4 languages verified in browser (hi, en, hi-Latn, gu)');

    // Test Large Text & Data Saver toggles
    await page.getByRole('button', { name: /बड़ा अक्षर|Large Text/i }).click();
    const fontSize = await page.evaluate(() => document.documentElement.style.fontSize);
    if (fontSize !== '18px') throw new Error(`Large text mode failed: ${fontSize}`);
    results.assertions.push('Large Text accessibility mode verified');

    // ─── B. COMPLETE CUSTOMER JOURNEY (OTP LOGIN -> SEARCH -> CART -> PICKUP -> ONLINE PAY TEST -> OTP) ──
    await page.goto(`http://127.0.0.1:${FRONTEND_PORT}/login`, { waitUntil: 'networkidle' });
    await page.locator('main form input').nth(0).fill('9999988888');
    await page.locator('main form input[type="password"]').fill('KhushiUser#2026!');
    await page.locator('main form button[type="submit"]').click();
    await page.waitForURL(`http://127.0.0.1:${FRONTEND_PORT}/`, { timeout: 10000 });
    results.assertions.push('Customer login completed in browser');

    // Search for Kali Much rice, open Product Detail, select variant, and add to basket
    const searchInput = page.locator('input[placeholder*="चावल"], input[placeholder*="Search"]').first();
    await searchInput.fill('kali much');
    await searchInput.press('Enter');
    const productLink = page.locator('main a:has-text("Kali Much Basmati Rice")').first();
    await productLink.waitFor({ timeout: 10000 });
    await productLink.click();
    await page.waitForURL('**/products/**', { timeout: 10000 });
    await page.waitForSelector('h1:has-text("Kali Much Basmati Rice")', { timeout: 10000 });
    await page.locator('main button:has-text("डालें"), main button:has-text("Add")').first().click();
    await page.waitForSelector('a[href="/cart"] >> text=1', { timeout: 10000 });

    await page.locator('a[href="/cart"]').first().click();
    await page.waitForSelector('text=Kali Much Basmati Rice', { timeout: 10000 });
    await page.locator('button:has-text("ऑर्डर पक्का करें"), button:has-text("Checkout")').click();
    await page.waitForURL(`**/checkout`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'customer-checkout.png'), fullPage: true });

    // Select Online Payment (Razorpay Test Mode) & Confirm Order
    await page.locator('label').filter({ hasText: /Pay Online|ऑनलाइन भुगतान|Online Payment|ઓનલાઇન/ }).first().locator('input[type="radio"]').check();
    await page.locator('button[type="submit"]').click();
    await page.waitForSelector('text=Razorpay Test Mode Verification', { timeout: 10000 });
    await page.getByRole('button', { name: 'Complete Test Payment' }).click();
    await page.waitForURL('**/orders/**/tracking', { timeout: 10000 });
    await page.waitForSelector('text=PICKUP OTP');

    const pickupOtp = await page.locator('.tracking-widest').first().innerText();
    const orderNumber = await page.locator('h1').first().innerText();
    if (!/^\d{6}$/.test(pickupOtp.trim())) throw new Error(`Invalid Pickup OTP rendered: ${pickupOtp}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'customer-order-otp.png'), fullPage: true });
    results.assertions.push(`Customer pickup order ${orderNumber} placed & test payment verified (OTP: ${pickupOtp})`);

    // Test Reschedule Pickup on OrderTracking before shopkeeper handover
    await page.getByRole('button', { name: 'Reschedule Pickup' }).click();
    await page.waitForSelector('text=Pickup rescheduled to', { timeout: 10000 });
    results.assertions.push('Customer pickup slot rescheduling verified in browser');

    // ─── C. PRIVATE SHOPKEEPER PORTAL (LOGIN -> PACK -> READY -> VERIFY OTP -> POS -> SCANNER -> PHOTO) ──
    const adminPage = await context.newPage();
    adminPage.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(`[ADMIN] ${msg.text()}`);
    });
    adminPage.on('pageerror', (err) => results.pageErrors.push(`[ADMIN] ${err.message}`));

    await adminPage.goto(`http://127.0.0.1:${ADMIN_PORT}`, { waitUntil: 'networkidle' });
    await adminPage.locator('input[placeholder="Staff Email or Mobile"]').fill('owner@khushikirana.local');
    await adminPage.locator('input[placeholder="Password"]').fill('KhushiOwner#2026!');
    await adminPage.getByRole('button', { name: /Sign In to Shopkeeper Dashboard/i }).click();
    await adminPage.waitForSelector(`text=${orderNumber}`, { timeout: 10000 });
    await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-orders-simple.png'), fullPage: false });

    // Check packing checklist, enter bag number, mark Ready for Pickup, then verify Pickup OTP!
    await adminPage.locator('button:has-text("Kali Much Basmati Rice"), button:has-text("Sona Masoori Rice")').first().click();
    await adminPage.locator('input[placeholder*="Bag #"]').first().fill('B-14');
    await adminPage.getByRole('button', { name: 'Mark Ready for Pickup' }).first().click();
    await adminPage.waitForSelector('input[placeholder="Enter Pickup OTP or QR Token"]', { timeout: 10000 });
    await adminPage.getByRole('button', { name: 'Remind' }).first().click();
    await adminPage.waitForSelector('text=Pickup reminder sent to customer.', { timeout: 10000 });
    await adminPage.locator('input[placeholder="Enter Pickup OTP or QR Token"]').first().fill(pickupOtp.trim());
    await adminPage.getByRole('button', { name: 'Verify & Handover' }).first().click();
    await adminPage.waitForSelector('text=Pickup verified & completed!', { timeout: 10000 });
    results.assertions.push('Shopkeeper packing, ready status, pickup reminder, and OTP handover verified in browser');

    // Test admin 4-language switcher + real WebP product image upload compression in Admin Portal
    const adminLangSel = adminPage.locator('select[aria-label="Language"]').first();
    await adminLangSel.selectOption('gu');
    await adminPage.waitForSelector('text=નવા ઓર્ડર');
    await adminLangSel.selectOption('hi');
    await adminPage.waitForSelector('text=नए ऑर्डर (Orders)');
    results.assertions.push('Shopkeeper portal multilingual switcher verified (hi, gu)');

    await adminPage.getByRole('button', { name: /नया सामान \/ स्टॉक/i }).click();
    await adminPage.waitForSelector('text=Capture / Upload Photo', { timeout: 10000 });
    const tinyPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC';
    await adminPage.locator('input[type="file"][accept="image/*"]').first().setInputFiles({
      name: 'sample-kirana.png',
      mimeType: 'image/png',
      buffer: Buffer.from(tinyPngBase64, 'base64')
    });
    await adminPage.waitForSelector('text=Compressed WebP Ready', { timeout: 10000 });
    await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-products-photo.png'), fullPage: false });
    results.assertions.push('Shopkeeper product photo WebP compression upload verified in browser');

    // Test POS tab
    await adminPage.getByRole('button', { name: /बिल बनाएं \(POS\)/i }).click();
    await adminPage.waitForSelector('text=Counter POS Bill');
    await adminPage.locator('input[placeholder*="Scan Barcode"]').fill('Kali Much');
    await adminPage.locator('button:has-text("+ 250 g"), button:has-text("+ ")').first().click();
    await adminPage.getByRole('button', { name: 'Complete & Print Bill' }).click();
    await adminPage.waitForSelector('text=KHUSHI KIRANA RECEIPT', { timeout: 10000 });
    await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-pos.png'), fullPage: false });
    results.assertions.push('POS counter sale and thermal receipt preview verified in browser');

    // Test Invoice Scanner tab
    await adminPage.getByRole('button', { name: /पर्ची स्कैन करें/i }).click();
    await adminPage.locator('textarea').fill('Kali Much Basmati Rice | 10 | kg | 78 | 780');
    await adminPage.getByRole('button', { name: 'Scan & Validate Bill' }).click();
    await adminPage.waitForSelector('text=Extracted 1 line(s)', { timeout: 10000 });
    await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'admin-scanner.png'), fullPage: false });
    results.assertions.push('Universal Invoice Scanner verified in browser');

    // Customer reloads Order Tracking -> sees completed!
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('text=completed', { timeout: 10000 });
    results.assertions.push('Customer tracking reflects completed pickup status');

    // ─── D. VERIFY +91 9329341756 CONTACT, STORE SETTINGS SYNC & CUSTOMER ADDRESS MANAGEMENT ─────────
    const waHref = await page.locator('footer a[href*="wa.me/919329341756"]').first().getAttribute('href');
    if (!waHref || !waHref.includes('919329341756')) {
      throw new Error(`Expected WhatsApp 919329341756 link in footer, got: ${waHref}`);
    }
    const telHref = await page.locator('footer a[href="tel:+919329341756"]').first().getAttribute('href');
    if (!telHref) throw new Error('Expected tel:+919329341756 link in footer');
    results.assertions.push('Customer footer renders +91 9329341756 Call & WhatsApp links');

    // Admin updates Store Settings -> Customer page syncs without reload/rebuild
    await adminPage.getByRole('button', { name: /दुकान सेटिंग्स|Store Settings/i }).first().click();
    await adminPage.waitForSelector('text=Store Settings & Contact Details', { timeout: 10000 });
    await adminPage.locator('input[placeholder="Enter real shop address"]').fill('Kisan Bazaar Chowk');
    await adminPage.locator('input[placeholder="Village / Town"]').fill('Berasia');
    await adminPage.locator('input[placeholder="District"]').fill('Bhopal');
    await adminPage.locator('input[placeholder="State"]').fill('Madhya Pradesh');
    await adminPage.locator('input[placeholder="6-digit PIN"]').fill('463106');
    await adminPage.getByRole('button', { name: 'Save Store Settings' }).click();
    await adminPage.waitForSelector('text=Store settings saved and synced live', { timeout: 10000 });

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('footer >> text=Kisan Bazaar Chowk', { timeout: 10000 });
    results.assertions.push('Admin Store Settings saved & synced live to customer website');

    // Verify First-Time Business Setup Wizard & Readiness Checklist in Admin Portal
    await adminPage.getByRole('button', { name: /Setup Wizard/i }).first().click();
    await adminPage.waitForSelector('text=Business Setup & Readiness Checklist', { timeout: 10000 });
    await adminPage.getByRole('button', { name: 'Save & Resume Later' }).click();
    await adminPage.waitForSelector('text=Setup progress saved', { timeout: 10000 });
    results.assertions.push('Admin Setup Wizard & Business Readiness Checklist verified in browser');

    // Customer adds a new village address in Profile -> Saved Addresses
    await page.goto(`http://127.0.0.1:${FRONTEND_PORT}/profile?tab=addresses`, { waitUntil: 'networkidle' });
    await page.locator('input[placeholder="पूरा नाम / Full Name"]').fill('Ramesh Patel');
    await page.locator('input[placeholder="10-digit mobile number"]').fill('9826011223');
    await page.locator('input[placeholder="गांव / कस्बा (Village or Town)"]').fill('Pipaliya');
    await page.locator('input[placeholder="District"]').fill('Bhopal');
    await page.locator('input[placeholder="State"]').fill('Madhya Pradesh');
    await page.locator('input[placeholder="e.g. 462001"]').fill('463106');
    await page.getByRole('button', { name: 'Save Address' }).click();
    await page.waitForSelector('text=New address saved.', { timeout: 10000 });
    await page.waitForSelector('text=Pipaliya', { timeout: 10000 });
    results.assertions.push('Customer village address added and rendered in Profile');

    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
    backendProc.kill('SIGTERM');
    frontendProc.kill('SIGTERM');
    adminProc.kill('SIGTERM');
    await mongoose.connect(DB_URI).then(async () => {
      await mongoose.connection.db.dropDatabase();
      await mongoose.disconnect();
    }).catch(() => {});
  }
}

run().catch((err) => {
  console.error('BROWSER_E2E_FAILED:', err);
  process.exit(1);
});
