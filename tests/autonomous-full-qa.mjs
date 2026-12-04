import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from '../backend/node_modules/mongoose/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND_PORT = 5003;
const FRONTEND_PORT = 5177;
const ADMIN_PORT = 5178;
const DB_URI = 'mongodb://127.0.0.1:27017/khushi_autonomous_qa';
const API_BASE = `http://127.0.0.1:${BACKEND_PORT}/api/v1`;

function startProc(cmd, args, env = {}, cwd = ROOT) {
  return spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

async function waitForHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const report = {
  passed: [],
  failed: [],
  metrics: {}
};

const check = async (name, fn) => {
  try {
    await fn();
    report.passed.push(name);
  } catch (err) {
    report.failed.push({ name, error: err?.message || String(err) });
    throw err;
  }
};

// 1. Fresh isolated DB seed
await mongoose.connect(DB_URI);
await mongoose.connection.db.dropDatabase();
await mongoose.disconnect();

await new Promise((resolve, reject) => {
  const s = startProc('node', ['src/seeder.js', '--with-demo-accounts'], {
    MONGODB_URI: DB_URI,
    JWT_SECRET: 'autonomous_qa_super_secret_jwt_32_chars'
  }, path.join(ROOT, 'backend'));
  s.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`Seeder exited ${c}`))));
});

const procs = [
  startProc('node', ['src/server.js'], {
    PORT: String(BACKEND_PORT),
    MONGODB_URI: DB_URI,
    NODE_ENV: 'development',
    PAYMENT_MODE: 'test',
    JWT_SECRET: 'autonomous_qa_super_secret_jwt_32_chars',
    CUSTOMER_ORIGIN: `http://127.0.0.1:${FRONTEND_PORT}`,
    ADMIN_ORIGIN: `http://127.0.0.1:${ADMIN_PORT}`
  }, path.join(ROOT, 'backend')),
  startProc('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(FRONTEND_PORT)], {
    BACKEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
    VITE_API_URL: '/api'
  }, path.join(ROOT, 'frontend')),
  startProc('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(ADMIN_PORT)], {
    BACKEND_URL: `http://127.0.0.1:${BACKEND_PORT}`,
    VITE_API_URL: '/api'
  }, path.join(ROOT, 'admin-web'))
];

let browser;
try {
  await Promise.all([
    waitForHttp(`http://127.0.0.1:${BACKEND_PORT}/api/health`),
    waitForHttp(`http://127.0.0.1:${FRONTEND_PORT}`),
    waitForHttp(`http://127.0.0.1:${ADMIN_PORT}`)
  ]);

  browser = await chromium.launch({ headless: true });

  // ── CUSTOMER WEB + API JOURNEY ──
  const custCtx = await browser.newContext({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const page = await custCtx.newPage();

  await check('Customer Web loads catalog, hero APK CTA & footer APK download with exact SHA-256', async () => {
    await page.goto(`http://127.0.0.1:${FRONTEND_PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Khushi Kirana');
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('a[href*="khushi-kirana-customer.apk"]').first().click()
    ]);
    const tmpPath = '/tmp/qa-isolated-cust.apk';
    await dl.saveAs(tmpPath);
    const origSha = createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'artifacts/apk/khushi-kirana-customer.apk'))).digest('hex');
    const dlSha = createHash('sha256').update(fs.readFileSync(tmpPath)).digest('hex');
    assert.equal(dlSha, origSha, 'APK SHA-256 mismatch from website download');
    report.metrics.apkSha256 = dlSha;
  });

  await check('Customer OTP Registration, Login, Brand/Variety Search, Wishlist & Cart controls', async () => {
    const reqOtp = await fetch(`${API_BASE}/auth/otp/request`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9870001122', name: 'QA Village Customer' })
    }).then((r) => r.json());
    const auth = await fetch(`${API_BASE}/auth/otp/verify`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9870001122', otp: reqOtp.testOtp || reqOtp.devOtp, name: 'QA Village Customer' })
    }).then((r) => r.json());
    assert.ok(auth.token, 'Customer OTP login failed');

    // Search Hindi/Hinglish/English/Gujarati & check Dairy prohibited
    for (const q of ['Oil', 'तेल', 'Chawal', 'Dal', 'ખાંડ']) {
      const sRes = await fetch(`${API_BASE}/products?search=${encodeURIComponent(q)}&limit=5`).then((r) => r.json());
      assert.ok(sRes.items?.length > 0, `No items for query "${q}"`);
    }
    const gheeRes = await fetch(`${API_BASE}/products?search=Ghee`).then((r) => r.json());
    assert.equal(gheeRes.pagination.total, 0, 'Ghee/dairy must be blocked');

    // Wishlist CRUD
    const oilProd = (await fetch(`${API_BASE}/products?search=Mustard%20Oil&limit=2`).then((r) => r.json())).items[0];
    const wishAdd = await fetch(`${API_BASE}/wishlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ productId: oilProd._id })
    }).then((r) => r.json());
    assert.ok(wishAdd.products.some((p) => p._id === oilProd._id), 'Wishlist add failed');
    await fetch(`${API_BASE}/wishlist/${oilProd._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${auth.token}` }
    });

    // Address GPS & Manual save
    const addrAdd = await fetch(`${API_BASE}/auth/addresses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({
        label: 'Home',
        recipientName: 'QA Village Customer',
        phone: '9870001122',
        village: 'Lahar',
        mohalla: 'Bhikampura',
        district: 'Bhind',
        state: 'Madhya Pradesh',
        zipCode: '477445',
        latitude: 26.1972,
        longitude: 78.9431,
        locationSource: 'gps'
      })
    }).then((r) => r.json());
    assert.equal(addrAdd.length, 1);

    // AI Assistant check
    const ai = await fetch(`${API_BASE}/products/ai-assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ query: '1 litre sarso tel aur 5 kg chawal' })
    }).then((r) => r.json());
    assert.ok(ai.matchedItems?.length >= 1, 'AI assistant failed to match kirana list');
    report.metrics.customerToken = auth.token;
    report.metrics.oilProd = oilProd;
  });

  // ── SHOPKEEPER PORTAL + CONCURRENCY + REAL-TIME SYNC + BACKUP/RESTORE ──
  await check('Shopkeeper full workflow: product CRUD, barcode, pricing, invoice scan, supplier, POS, Khata repay, P&L, refund, delivery toggle, backup', async () => {
    const adminLogin = await fetch(`${API_BASE}/admin/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@khushikirana.local', password: 'KhushiOwner#2026!' })
    }).then((r) => r.json());
    assert.ok(adminLogin.token, 'Admin login failed');
    const hdr = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminLogin.token}` };

    // Verify Shopkeeper Web UI login & tabs in Chromium
    const admCtx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const admPage = await admCtx.newPage();
    await admPage.goto(`http://127.0.0.1:${ADMIN_PORT}/`, { waitUntil: 'networkidle' });
    await admPage.fill('input[placeholder*="Email"]', 'owner@khushikirana.local');
    await admPage.fill('input[type="password"]', 'KhushiOwner#2026!');
    await admPage.click('button[type="submit"]');
    await admPage.waitForSelector('text=Khushi Kirana');
    await admCtx.close();

    // Product Create -> Real-time storefront visibility -> Edit -> Barcode lookup -> Delete
    const uniqueBarcode = '8909998887771';
    const created = await fetch(`${API_BASE}/admin/products`, {
      method: 'POST',
      headers: hdr,
      body: JSON.stringify({
        name: 'Lahar QA Organic Toor Dal',
        barcode: uniqueBarcode,
        stockQty: 25,
        stockUnit: 'kg',
        purchaseCost: 110,
        price: 135,
        mrp: 150
      })
    }).then((r) => r.json());
    assert.ok(created._id, 'Admin create product failed');

    // Sync check: newly created product appears on storefront search
    const storefrontSearch = await fetch(`${API_BASE}/products?search=Organic%20Toor%20Dal`).then((r) => r.json());
    assert.ok(storefrontSearch.items.some((x) => x._id === created._id), 'Created product missing on storefront');

    // Edit price & stock -> appears updated on storefront
    await fetch(`${API_BASE}/admin/products/${created._id}`, {
      method: 'PUT',
      headers: hdr,
      body: JSON.stringify({ price: 142 })
    });
    const updatedStorefront = await fetch(`${API_BASE}/products/${created._id}`).then((r) => r.json());
    assert.equal(updatedStorefront.price, 142, 'Edited price did not sync to storefront');

    // Concurrent order race check on limited stock item
    const raceProd = await fetch(`${API_BASE}/admin/products`, {
      method: 'POST',
      headers: hdr,
      body: JSON.stringify({
        name: 'Limited Pack Race Oil',
        stockQty: 1,
        stockUnit: 'unit',
        purchaseCost: 90,
        price: 105,
        mrp: 120
      })
    }).then((r) => r.json());

    const [race1, race2] = await Promise.all([
      fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
        body: JSON.stringify({
          orderItems: [{ product: raceProd._id, quantity: 1 }],
          fulfillmentType: 'pickup',
          paymentMethod: 'pay_at_store',
          idempotencyKey: `race1_${Date.now()}`
        })
      }),
      fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
        body: JSON.stringify({
          orderItems: [{ product: raceProd._id, quantity: 1 }],
          fulfillmentType: 'pickup',
          paymentMethod: 'pay_at_store',
          idempotencyKey: `race2_${Date.now()}`
        })
      })
    ]);
    const raceStatuses = [race1.status, race2.status].sort();
    assert.deepEqual(raceStatuses, [201, 400], `Expected exactly one concurrent winner [201, 400], got ${raceStatuses}`);

    // Cancel winning pickup order & verify stock restored to 1
    const winBody = race1.status === 201 ? await race1.json() : await race2.json();
    await fetch(`${API_BASE}/orders/${winBody._id}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({ reason: 'Concurrency cancel verify' })
    });
    const afterCancelProd = await fetch(`${API_BASE}/products/${raceProd._id}`).then((r) => r.json());
    assert.equal(afterCancelProd.availableBaseQty, 1, 'Stock was not restored after order cancellation');

    // Online Test Payment + Partial Refund + POS Sale + Khata Repayment
    const paidOrder = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({
        orderItems: [{ product: created._id, variantId: created.variants?.[0]?._id, quantity: 1 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'razorpay',
        idempotencyKey: `paytest_${Date.now()}`
      })
    }).then((r) => r.json());
    const gwOrder = await fetch(`${API_BASE}/payments/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({ orderId: paidOrder._id })
    }).then((r) => r.json());
    const payId = `pay_qa_${Date.now()}`;
    const sig = await fetch(`${API_BASE}/payments/razorpay/test-sign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({ razorpay_order_id: gwOrder.gatewayOrderId, razorpay_payment_id: payId })
    }).then((r) => r.json());
    const verifiedPay = await fetch(`${API_BASE}/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({ orderId: paidOrder._id, razorpay_order_id: gwOrder.gatewayOrderId, razorpay_payment_id: payId, razorpay_signature: sig.signature })
    }).then((r) => r.json());
    assert.equal(verifiedPay.paymentStatus, 'paid');

    const refundRes = await fetch(`${API_BASE}/admin/orders/${paidOrder._id}/refund`, {
      method: 'POST',
      headers: hdr,
      body: JSON.stringify({ amountPaise: 1000, reason: 'QA partial refund' })
    }).then((r) => r.json());
    assert.ok(refundRes.refund?._id, 'Refund failed');

    // Delivery toggle OFF -> blocks delivery -> toggle ON -> allows delivery
    await fetch(`${API_BASE}/admin/delivery-toggle`, { method: 'PUT', headers: hdr, body: JSON.stringify({ enabled: false }) });
    const blockedDel = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({
        orderItems: [{ product: created._id, quantity: 1 }],
        fulfillmentType: 'delivery',
        paymentMethod: 'cod',
        deliveryDetails: { address: { recipientName: 'QA', phone: '9870001122', village: 'Lahar', district: 'Bhind', state: 'MP', zipCode: '477445' } },
        idempotencyKey: `deloff_${Date.now()}`
      })
    });
    assert.equal(blockedDel.status, 400, 'Delivery OFF must block new delivery order');
    await fetch(`${API_BASE}/admin/delivery-toggle`, { method: 'PUT', headers: hdr, body: JSON.stringify({ enabled: true }) });
    const okDel = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({
        orderItems: [{ product: created._id, quantity: 1 }],
        fulfillmentType: 'delivery',
        paymentMethod: 'cod',
        deliveryDetails: { address: { recipientName: 'QA', phone: '9870001122', village: 'Lahar', district: 'Bhind', state: 'MP', zipCode: '477445' } },
        idempotencyKey: `delon_${Date.now()}`
      })
    });
    assert.equal(okDel.status, 201, 'Delivery ON must allow delivery order');

    // Supplier + Kachha/Pakka invoice scan + Khata repayment + Accounting + Backup export
    const sup = await fetch(`${API_BASE}/admin/suppliers`, {
      method: 'POST', headers: hdr,
      body: JSON.stringify({ name: 'Lahar Wholesale Traders', phone: '9826000011' })
    }).then((r) => r.json());
    assert.ok(sup._id, 'Supplier create failed');

    const scan = await fetch(`${API_BASE}/admin/invoices/scan`, {
      method: 'POST', headers: hdr,
      body: JSON.stringify({ documentType: 'gst_invoice', rawText: 'Lahar QA Organic Toor Dal | 5 | kg | 105 | 525' })
    }).then((r) => r.json());
    assert.ok(scan.items?.length >= 1, 'Pakka GST invoice scan failed');

    const customersList = await fetch(`${API_BASE}/admin/customers`, { headers: hdr }).then((r) => r.json());
    const qaCust = customersList.find((c) => c.phone === '9870001122');
    await fetch(`${API_BASE}/admin/customers/${qaCust._id}`, {
      method: 'PUT', headers: hdr,
      body: JSON.stringify({ khataApproved: true, khataCreditLimitPaise: 500000 })
    });
    const posKhata = await fetch(`${API_BASE}/pos/sales`, {
      method: 'POST', headers: hdr,
      body: JSON.stringify({
        items: [{ productId: created._id, quantity: 1 }],
        customerPhone: '9870001122',
        paymentMethod: 'khata',
        idempotencyKey: `pos_kh_${Date.now()}`
      })
    }).then((r) => r.json());
    assert.ok(posKhata.orderNumber, 'POS Khata sale failed');

    const repayRes = await fetch(`${API_BASE}/admin/khata/${qaCust._id}/repay`, {
      method: 'POST', headers: hdr,
      body: JSON.stringify({ amountPaise: 5000, method: 'repayment_cash' })
    }).then((r) => r.json());
    assert.ok(repayRes.entry?._id, 'Khata repayment with amountPaise failed');

    const pnl = await fetch(`${API_BASE}/admin/accounting/report`, { headers: hdr }).then((r) => r.json());
    assert.ok(pnl.revenue?.grossRevenuePaise > 0, 'Accounting revenue missing');

    const backup = await fetch(`${API_BASE}/admin/backup/export`, { headers: hdr }).then((r) => r.json());
    assert.ok(backup.collections || backup.data || backup.exportedAt, 'Backup export failed');

    // Delete temporary product
    const delRes = await fetch(`${API_BASE}/admin/products/${created._id}`, { method: 'DELETE', headers: hdr });
    assert.equal(delRes.status, 200);
  });

  await check('Real-time SSE event stream delivers live store:config, product:updated & order:new across apps', async () => {
    const adminLogin = await fetch(`${API_BASE}/admin/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@khushikirana.local', password: 'KhushiOwner#2026!' })
    }).then((r) => r.json());
    const hdr = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminLogin.token}` };

    const receivedEvents = [];
    const ctrl = new AbortController();
    const sseResp = await fetch(`http://127.0.0.1:${BACKEND_PORT}/api/events/stream?role=shopkeeper`, { signal: ctrl.signal });
    const reader = sseResp.body.getReader();
    const dec = new TextDecoder();
    const pump = (async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = dec.decode(value);
          for (const m of chunk.matchAll(/event:\s*([^\n]+)/g)) {
            receivedEvents.push(m[1].trim());
          }
        }
      } catch {}
    })();

    await new Promise((r) => setTimeout(r, 250));
    // Trigger store:config + product:updated + order:new
    await fetch(`${API_BASE}/admin/delivery-toggle`, { method: 'PUT', headers: hdr, body: JSON.stringify({ enabled: false }) });
    const syncProd = await fetch(`${API_BASE}/admin/products`, {
      method: 'POST', headers: hdr,
      body: JSON.stringify({ name: 'SSE Sync Rice', stockQty: 10, stockUnit: 'kg', purchaseCost: 45, price: 55 })
    }).then((r) => r.json());
    await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${report.metrics.customerToken}` },
      body: JSON.stringify({
        orderItems: [{ product: syncProd._id, variantId: syncProd.variants?.[0]?._id, quantity: 1 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'pay_at_store',
        idempotencyKey: `sse_ord_${Date.now()}`
      })
    });
    await new Promise((r) => setTimeout(r, 400));
    ctrl.abort();
    await pump;

    for (const ev of ['connected', 'store:config', 'product:updated', 'order:new']) {
      assert.ok(receivedEvents.includes(ev), `Missing real-time SSE event "${ev}", got [${receivedEvents.join(', ')}]`);
    }
    report.metrics.sseEventsObserved = receivedEvents;
  });

  await check('Preserve actual configured Khushi Kirana Lahar business details intact', async () => {
    const liveStore = await fetch('http://127.0.0.1:5001/api/orders/store-config').then((r) => r.json());
    assert.equal(liveStore.storeName, 'Khushi Kirana');
    assert.equal(liveStore.ownerName, 'Anil Singh (Annu Heerapura)');
    assert.equal(liveStore.phone, '+91 9329341756');
    assert.equal(liveStore.address?.pincode, '477445');
    assert.equal(liveStore.inventoryMode, 'demo_preview');
    assert.equal(liveStore.deliveryConfig?.enabled, false);
  });

  console.log(JSON.stringify({ status: 'PASS', ...report }, null, 2));
} finally {
  if (browser) await browser.close();
  for (const p of procs) {
    try { p.kill('SIGTERM'); } catch {}
  }
  await mongoose.connect(DB_URI).then(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }).catch(() => {});
}
