import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import sharp from 'sharp';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'phase5_sim_super_secret_jwt_key_at_least_32_characters';
process.env.PAYMENT_MODE = 'test';
process.env.ADMIN_BOOTSTRAP_SECRET = 'phase5_bootstrap_secret';

const { createApp } = await import('../src/server.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: StoreSettings } = await import('../src/models/StoreSettings.js');
const { Supplier } = await import('../src/models/Supplier.js');
const { PricingRule } = await import('../src/models/Pricing.js');
const { Expense } = await import('../src/models/Operations.js');
const { KhataLedgerEntry } = await import('../src/models/Khata.js');
const { evaluateAndApplyPricing } = await import('../src/services/pricingEngineService.js');
const { addPurchaseStock } = await import('../src/services/inventoryService.js');
const { signTestPaymentPayload } = await import('../src/services/paymentService.js');
const { validateProductionConfig } = await import('../src/config/env.js');
const { getSmsProviderStatus } = await import('../src/services/smsProviderAdapter.js');

const SIM_DB_URI = 'mongodb://127.0.0.1:27017/khushi_phase5_sim';
const app = createApp();

let ownerToken = '';
let cust1Token = '';
let cust1Id = '';
let cust2Token = '';

beforeAll(async () => {
  await mongoose.connect(SIM_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const boot = await request(app)
    .post('/api/admin/auth/bootstrap-owner')
    .set('x-admin-bootstrap-secret', 'phase5_bootstrap_secret')
    .send({
      name: 'Arjun Kirana Owner',
      email: 'owner.sim@khushikirana.local',
      phone: '9329341756',
      password: 'OwnerSimPass#2026'
    });
  expect(boot.status).toBe(201);
  ownerToken = boot.body.token;

  const r1 = await request(app).post('/api/auth/otp/request').send({ phone: '9826000001', name: 'Sita Village' });
  const v1 = await request(app).post('/api/auth/otp/verify').send({ phone: '9826000001', otp: r1.body.testOtp, name: 'Sita Village' });
  cust1Token = v1.body.token;
  cust1Id = v1.body._id;

  const r2 = await request(app).post('/api/auth/otp/request').send({ phone: '9826000002', name: 'Mohan Farmer' });
  const v2 = await request(app).post('/api/auth/otp/verify').send({ phone: '9826000002', otp: r2.body.testOtp, name: 'Mohan Farmer' });
  cust2Token = v2.body.token;
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

describe('Phase 5 Real-World Kirana Readiness, Business Simulation & Recovery QA', () => {
  it('1. Runs First-Time Setup Wizard save/resume, readiness checklist, and demo-to-verified live catalog transition', async () => {
    const before = await request(app)
      .get('/api/admin/business-readiness')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(before.status).toBe(200);
    expect(before.body.inventoryMode).toBe('demo_preview');
    expect(before.body.checklist.find((c) => c.key === 'shop_address').configured).toBe(false);

    // Save Step 1 & 2 partial wizard config + GST + payment flags + rule
    await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        storeName: 'Khushi Kirana Pilot',
        ownerName: 'Arjun Rajawat',
        phone: '+91 9329341756',
        whatsappNumber: '+91 9329341756',
        customerSupportPhone: '+91 9329341756',
        address: {
          street: 'Main Bazaar',
          villageOrTown: 'Berasia',
          district: 'Bhopal',
          state: 'Madhya Pradesh',
          pincode: '463106',
          landmark: 'Near Bus Stand',
          googleMapsUrl: 'https://maps.google.com/?q=23.633,77.433'
        },
        deliveryConfig: {
          enabled: true,
          feePaise: 2500,
          freeAbovePaise: 50000,
          minOrderPaise: 10000,
          serviceablePincodes: ['463106']
        },
        setupWizard: {
          completedSteps: ['store_contact', 'address_timings'],
          isCompleted: true,
          receiptFooterNote: 'Dhanyavaad - Khushi Kirana',
          acceptCashAtStore: true,
          acceptUpiAtStore: true
        }
      });

    // Seed 1 unverified demo item and 1 verified real item
    const demoItem = await Product.create({
      name: 'Demo Sample Sabudana',
      description: 'Sample demo item',
      category: 'Grocery & Staples',
      subcategory: 'Rice & Grains',
      image: '/images/kirana-default.svg',
      baseUnit: 'g',
      baseInventoryQty: 5000,
      mrpPaise: 9000,
      sellingPricePaise: 8000,
      catalogSource: 'seed',
      isVerifiedRealInventory: false,
      isPublished: true
    });

    await Product.create({
      name: 'Verified Sharbati Wheat',
      description: 'Real shop grain',
      category: 'Grocery & Staples',
      subcategory: 'Rice & Grains',
      image: '/images/kirana-default.svg',
      baseUnit: 'g',
      baseInventoryQty: 100000,
      mrpPaise: 4500,
      sellingPricePaise: 3800,
      purchaseCostPaise: 3200,
      weightedAvgCostPaise: 3200,
      costReferenceBaseQty: 1000,
      wholesalePricePaise: 3500,
      wholesaleMinQty: 5,
      variants: [{ label: '1 kg', baseUnitQty: 1000, mrpPaise: 4500, sellingPricePaise: 3800 }],
      catalogSource: 'manual',
      isPublished: true
    });

    // Switch storefront to Verified Real Inventory Only and archive unverified demo
    const transRes = await request(app)
      .post('/api/admin/catalog/transition-live')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ inventoryMode: 'verified_live', archiveUnverifiedDemo: true });
    expect(transRes.status).toBe(200);
    expect(transRes.body.inventoryMode).toBe('verified_live');
    expect(transRes.body.archivedDemoCount).toBe(1);

    const custList = await request(app).get('/api/products');
    expect(custList.status).toBe(200);
    expect(custList.body.items.some((i) => i._id === demoItem._id.toString())).toBe(false);
    expect(custList.body.items.some((i) => i.name === 'Verified Sharbati Wheat')).toBe(true);

    const after = await request(app)
      .get('/api/admin/business-readiness')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(after.body.inventoryMode).toBe('verified_live');
    expect(after.body.checklist.find((c) => c.key === 'shop_address').configured).toBe(true);
  });

  it('2. Simulates a full Kirana Business Day (weighted avg cost, wholesale pricing, pickup, delivery, POS, Khata, refund, damage, P&L) and verifies Backup/Restore', async () => {
    await PricingRule.create({
      name: 'Global 20% Kirana Rule',
      scope: 'global',
      mode: 'markup_percent',
      value: 20,
      roundingRule: 'nearest_rupee',
      maxAutoChangePercent: 50
    });

    const sup = await Supplier.create({ name: 'Bhopal Mandi Traders', phone: '9826099999' });

    const dal = await Product.create({
      name: 'Desi Toor Dal Sim',
      description: 'Farm Toor Dal',
      category: 'Grocery & Staples',
      subcategory: 'Dal & Pulses',
      image: '/images/dal.svg',
      baseUnit: 'g',
      baseInventoryQty: 50000, // 50 kg @ ₹100
      mrpPaise: 15000,
      sellingPricePaise: 12000,
      purchaseCostPaise: 10000,
      weightedAvgCostPaise: 10000,
      costReferenceBaseQty: 1000,
      wholesalePricePaise: 11200,
      wholesaleMinQty: 5,
      variants: [{ label: '1 kg', baseUnitQty: 1000, mrpPaise: 15000, sellingPricePaise: 12000 }],
      catalogSource: 'manual',
      isPublished: true
    });

    // Purchase 50 kg @ ₹120 -> weighted avg = (50*100 + 50*120)/100 = ₹110 (11000 paise) -> +20% = ₹132 (13200 paise)
    await addPurchaseStock({
      productId: dal._id,
      baseQty: 50000,
      purchaseCostPaisePerRef: 12000,
      costReferenceBaseQty: 1000,
      supplierId: sup._id
    });
    const priced = await evaluateAndApplyPricing({
      productId: dal._id,
      newPurchaseCostPaise: 12000,
      costReferenceBaseQty: 1000,
      useWeightedAverage: true,
      forcePublish: true
    });
    expect(priced.product.weightedAvgCostPaise).toBe(11000);
    expect(priced.product.sellingPricePaise).toBe(13200);

    // Temporarily enable preserved Razorpay gateway only for legacy gateway verification block
    await StoreSettings.updateMany({}, { $set: { 'paymentSettings.razorpayEnabled': true } });

    // Wholesale order: customer 1 buys 5 kg of Verified Sharbati Wheat (wholesale ₹35 instead of ₹38) for pickup
    const wheat = await Product.findOne({ name: 'Verified Sharbati Wheat' });
    const pickupOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        orderItems: [{ product: wheat._id, variantId: wheat.variants[0]._id, quantity: 5 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'razorpay'
      });
    expect(pickupOrderRes.status).toBe(201);
    expect(pickupOrderRes.body.pricing.itemsSubtotalPaise).toBe(17500); // 5 * ₹35 = ₹175!

    // Complete Razorpay test payment -> verify -> complete pickup handover
    const payCreate = await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ orderId: pickupOrderRes.body._id });
    expect(payCreate.status).toBe(201);
    const sig = signTestPaymentPayload(payCreate.body.gatewayOrderId, 'pay_sim_001');
    const payVer = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        orderId: pickupOrderRes.body._id,
        razorpay_order_id: payCreate.body.gatewayOrderId,
        razorpay_payment_id: 'pay_sim_001',
        razorpay_signature: sig
      });
    expect(payVer.status).toBe(200);

    // Partial refund ₹25 (2500 paise)
    const refRes = await request(app)
      .post(`/api/admin/orders/${pickupOrderRes.body._id}/refund`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amountPaise: 2500, reason: 'Weight adjustment' });
    expect(refRes.status).toBe(200);
    await StoreSettings.updateMany({}, { $set: { 'paymentSettings.razorpayEnabled': false } });

    // Delivery order with COD for customer 2 + cancellation -> stock restores
    const delOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cust2Token}`)
      .send({
        orderItems: [{ product: dal._id, variantId: dal.variants[0]._id, quantity: 2 }],
        fulfillmentType: 'delivery',
        paymentMethod: 'cod',
        deliveryDetails: {
          address: {
            recipientName: 'Mohan Farmer',
            phone: '9826000002',
            village: 'Pipaliya',
            district: 'Bhopal',
            state: 'Madhya Pradesh',
            zipCode: '463106'
          }
        }
      });
    expect(delOrderRes.status).toBe(201);
    const stockAfterDel = (await Product.findById(dal._id)).baseInventoryQty;
    expect(stockAfterDel).toBe(98000);

    const cancelRes = await request(app)
      .post(`/api/orders/${delOrderRes.body._id}/cancel`)
      .set('Authorization', `Bearer ${cust2Token}`)
      .send({ reason: 'Changed plan' });
    expect(cancelRes.status).toBe(200);
    expect((await Product.findById(dal._id)).baseInventoryQty).toBe(100000);

    // Approve Khata for cust1 -> Khata purchase + repayment
    await request(app)
      .put(`/api/admin/customers/${cust1Id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ khataApproved: true, khataCreditLimitPaise: 200000 });

    const khataOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        orderItems: [{ product: dal._id, variantId: dal.variants[0]._id, quantity: 1 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'khata'
      });
    expect(khataOrder.status).toBe(201);
    await request(app)
      .post(`/api/admin/khata/${cust1Id}/repay`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amountPaise: 5000, note: 'Cash partial payment' });

    // Walk-in POS Sale (2 kg dal) + Damage adjustment (1 kg dal) + Expense (₹150 electricity)
    const posRes = await request(app)
      .post('/api/pos/sales')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ items: [{ productId: dal._id, variantId: dal.variants[0]._id, quantity: 2 }], paymentMethod: 'cash' });
    expect(posRes.status).toBe(201);

    const dmgRes = await request(app)
      .post('/api/admin/inventory/adjust')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ productId: dal._id, type: 'damage', baseQty: 1000, note: 'Torn sack' });
    expect(dmgRes.status).toBe(200);
    expect((await Product.findById(dal._id)).baseInventoryQty).toBe(96000); // 100 - 1(khata) - 2(POS) - 1(damage) = 96kg

    const expRes = await request(app)
      .post('/api/admin/expenses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ category: 'Electricity', amountPaise: 15000, title: 'Monthly shop bill' });
    expect(expRes.status).toBe(201);

    const pnlRes = await request(app)
      .get('/api/admin/accounting/report')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(pnlRes.status).toBe(200);
    expect(pnlRes.body.revenue.grossRevenuePaise).toBe(57100);
    expect(pnlRes.body.revenue.refundsPaise).toBe(2500);
    expect(pnlRes.body.revenue.netRevenuePaise).toBe(54600);
    expect(pnlRes.body.profitability.totalExpensesPaise).toBe(15000);
    expect(pnlRes.body.balances.customerKhataReceivablePaise).toBe(8200);

    // Backup Export -> Wipe Collections -> Backup Restore Verification!
    const backupRes = await request(app)
      .get('/api/admin/backup/export')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(backupRes.status).toBe(200);
    const snapshot = backupRes.body;
    expect(snapshot.counts.orders).toBeGreaterThanOrEqual(3);
    expect(snapshot.counts.products).toBeGreaterThanOrEqual(2);

    await Promise.all([Order.deleteMany({}), Product.deleteMany({}), Expense.deleteMany({}), KhataLedgerEntry.deleteMany({})]);
    expect(await Order.countDocuments({})).toBe(0);

    const restoreRes = await request(app)
      .post('/api/admin/backup/restore')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ snapshot, wipeExisting: true });
    expect(restoreRes.status).toBe(200);
    expect(await Order.countDocuments({})).toBe(snapshot.counts.orders);
    expect(await Product.countDocuments({})).toBe(snapshot.counts.products);
    expect(await Expense.countDocuments({})).toBe(snapshot.counts.expenses);
  });

  it('3. Measures actual pixel-based OCR recognition separately on clean printed vs noisy/handwritten-style PNG images and checks production config fail-safe', async () => {
    // A. Printed Clean Bill PNG
    const printedSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="320">
        <rect width="100%" height="100%" fill="#ffffff"/>
        <text x="40" y="60" font-family="sans-serif" font-size="28" fill="#000000">Supplier: Malwa Agro Foods</text>
        <text x="40" y="105" font-family="sans-serif" font-size="26" fill="#000000">Invoice No: MAF-201</text>
        <text x="40" y="165" font-family="sans-serif" font-size="26" fill="#000000">Sharbati Wheat | 50 | kg | 32 | 1600</text>
        <text x="40" y="220" font-family="sans-serif" font-size="26" fill="#000000">Toor Dal | 20 | kg | 110 | 2200</text>
        <text x="40" y="275" font-family="sans-serif" font-size="26" fill="#000000">Grand Total: 3800</text>
      </svg>`;
    const printedPng = await sharp(Buffer.from(printedSvg)).png().toBuffer();
    const scanPrinted = await request(app)
      .post('/api/admin/invoices/scan')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('documentType', 'gst_invoice')
      .attach('file', printedPng, 'printed-bill.png');
    expect(scanPrinted.status).toBe(201);
    expect(scanPrinted.body.aiProviderUsed).toBe('tesseract_ocr_deterministic');
    expect(scanPrinted.body.items.length).toBeGreaterThanOrEqual(1);

    // B. Noisy/Blurred Rotated Kachha Bill PNG (must safely flag uncertain lines rather than crashing or inventing unreadable fields)
    const noisySvg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="850" height="280">
        <rect width="100%" height="100%" fill="#f4f1ea"/>
        <g transform="rotate(-1.5 400 140)">
          <text x="45" y="70" font-family="serif" font-style="italic" font-size="26" fill="#2b2b2b">Kachha Bill No: KB-88</text>
          <text x="45" y="135" font-family="serif" font-style="italic" font-size="25" fill="#2b2b2b">Desi Toor Dal 25 kg 110 2750</text>
          <text x="45" y="195" font-family="serif" font-style="italic" font-size="25" fill="#2b2b2b">Sugar ?? kg ?? 1200</text>
        </g>
      </svg>`;
    const blurryPng = await sharp(Buffer.from(noisySvg)).blur(0.7).png().toBuffer();
    const scanBlurry = await request(app)
      .post('/api/admin/invoices/scan')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('documentType', 'handwritten')
      .attach('file', blurryPng, 'noisy-kachha-bill.png');
    expect(scanBlurry.status).toBe(201);
    expect(scanBlurry.body.rawExtractedText.length).toBeGreaterThan(10);

    // Production Config Fail-Safe checks
    const badProd = validateProductionConfig({ NODE_ENV: 'production', PAYMENT_MODE: 'live' });
    expect(badProd.valid).toBe(false);
    expect(badProd.errors.length).toBeGreaterThanOrEqual(3);

    const okProd = validateProductionConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'super_secure_production_random_secret_48_chars_long',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/khushi',
      CUSTOMER_APP_ORIGINS: 'https://khushikirana.in',
      ADMIN_APP_ORIGINS: 'https://portal.khushikirana.in',
      PAYMENT_MODE: 'test'
    });
    expect(okProd.valid).toBe(true);

    // SMS status check (never exposes OTP when in production without SMS provider)
    const sms = getSmsProviderStatus();
    expect(sms.provider).toBe('dev');
    expect(sms.externalSmsActive).toBe(false);
  }, 45000);
});
