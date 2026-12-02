import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'fs';
import os from 'os';
import path from 'path';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'commercial_test_secret_key_32_characters_long';
process.env.PAYMENT_MODE = 'test';
process.env.ADMIN_BOOTSTRAP_SECRET = 'bootstrap_comm_secret';
const tempBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'khushi-backups-'));
process.env.BACKUP_DIR = tempBackupDir;

const { createApp } = await import('../src/server.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: StoreSettings } = await import('../src/models/StoreSettings.js');
const { InventoryBatch, StockMovement } = await import('../src/models/Inventory.js');
const { AuditLog } = await import('../src/models/Operations.js');
const { PaymentTransaction } = await import('../src/models/Payment.js');
const { encryptBackupPayload } = await import('../src/services/backupService.js');
const { generateTotpCode } = await import('../src/utils/totp.js');
const { buildSeedProducts } = await import('../src/seeds/kiranaCatalogData.js');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/khushi_commercial_test';
const app = createApp();

let ownerToken = '';
let cashierToken = '';
let customerToken = '';
let customerId = '';
let productA = null;
let productB = null;
let upiOrder1Id = '';
let upiOrder2Id = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const settings = await StoreSettings.getSingleton();
  settings.storeName = 'Khushi Kirana';
  settings.ownerName = 'Anil Singh (Annu Heerapura)';
  settings.phone = '+91 9329341756';
  settings.whatsappNumber = '+91 9329341756';
  settings.address = {
    street: 'Bhikampura Road, Opposite SBI Bank',
    villageOrTown: 'Lahar',
    district: 'Bhind',
    state: 'Madhya Pradesh',
    pincode: '477445',
    country: 'India',
    landmark: 'Opposite State Bank of India'
  };
  settings.deliveryConfig.enabled = false;
  settings.deliveryConfig.minOrderPaise = 0;
  settings.deliveryConfig.serviceablePincodes = ['477445'];
  settings.inventoryMode = 'demo_preview';
  await settings.save();

  const seeded = buildSeedProducts().slice(0, 6);
  const created = await Product.insertMany(seeded);
  productA = created[0];
  productB = created[1];

  await InventoryBatch.create({
    product: productA._id,
    batchNumber: 'BATCH-EXP-SOON',
    initialBaseQty: 5000,
    remainingBaseQty: 5000,
    purchaseCostPaisePerRef: 5000,
    expiryDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
  });

  // Bootstrap Owner
  const ownerRes = await request(app)
    .post('/api/v1/admin/auth/bootstrap-owner')
    .set('x-admin-bootstrap-secret', 'bootstrap_comm_secret')
    .send({ name: 'Anil Singh', phone: '9329341756', email: 'owner@khushikirana.test', password: 'OwnerPass#2026' });
  expect(ownerRes.status).toBe(201);
  ownerToken = ownerRes.body.token;

  // Create Cashier Staff
  const staffRes = await request(app)
    .post('/api/v1/admin/staff')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ name: 'Counter Cashier', phone: '9990001122', email: 'cashier@khushikirana.test', password: 'CashierPass#2026', role: 'cashier' });
  expect(staffRes.status).toBe(201);

  const cashierLogin = await request(app)
    .post('/api/v1/admin/auth/login')
    .send({ email: 'cashier@khushikirana.test', password: 'CashierPass#2026' });
  expect(cashierLogin.status).toBe(200);
  cashierToken = cashierLogin.body.token;

  // Register Customer with Khata approval
  const custReg = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'Ramesh Verma', phone: '9876543210', password: 'CustPass#2026' });
  expect(custReg.status).toBe(201);
  customerToken = custReg.body.token;
  customerId = custReg.body._id;
  await User.findByIdAndUpdate(customerId, { isPhoneVerified: true, khataApproved: true, khataCreditLimitPaise: 200000 });
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
  fs.rmSync(tempBackupDir, { recursive: true, force: true });
});

describe('Khushi Kirana — 18 Commercial Acceptance Scenarios', () => {
  it('S1-S2: Exposes verified Lahar store config and enforces Owner-only Payment Settings RBAC', async () => {
    const pub = await request(app).get('/api/v1/orders/store-config');
    expect(pub.status).toBe(200);
    expect(pub.body.storeName).toBe('Khushi Kirana');
    expect(pub.body.address.pincode).toBe('477445');
    expect(pub.body.deliveryConfig.enabled).toBe(false);
    expect(pub.body.paymentSettings.directUpiEnabled).toBe(false);

    // Cashier blocked from reading/updating owner payment settings
    const blocked = await request(app)
      .put('/api/v1/admin/payment-settings')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ directUpiEnabled: true, merchantUpiId: 'fraud@ybl' });
    expect(blocked.status).toBe(403);

    // Owner configures real merchant UPI ID
    const ok = await request(app)
      .put('/api/v1/admin/payment-settings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        directUpiEnabled: true,
        merchantUpiId: '9329341756@ybl',
        merchantPayeeName: 'Khushi Kirana'
      });
    expect(ok.status).toBe(200);
    expect(ok.body.paymentSettings.directUpiEnabled).toBe(true);

    const pubAfter = await request(app).get('/api/v1/orders/store-config');
    expect(pubAfter.body.paymentSettings.directUpiEnabled).toBe(true);
    expect(pubAfter.body.paymentSettings.merchantUpiId).toBe('9329341756@ybl');
  });

  it('S3-S6: Direct Merchant UPI stays pending on UTR submit, verifies once, rejects duplicate UTR', async () => {
    const o1 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillmentType: 'pickup',
        paymentMethod: 'upi_direct',
        orderItems: [{ product: productA._id, quantity: 1 }]
      });
    expect(o1.status).toBe(201);
    expect(o1.body.paymentStatus).toBe('pending');
    expect(o1.body.directUpiDetails.upiUri).toContain('upi://pay?');
    expect(o1.body.directUpiDetails.upiUri).toContain('9329341756%40ybl');
    upiOrder1Id = o1.body._id;

    // Customer submits UTR ref -> MUST stay strictly pending
    const sub = await request(app)
      .post(`/api/v1/orders/${upiOrder1Id}/upi-reference`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ utrRef: 'UTR1234567890' });
    expect(sub.status).toBe(200);
    expect(sub.body.order.paymentStatus).toBe('pending');
    expect(sub.body.order.directUpiDetails.verificationStatus).toBe('submitted');

    // Shopkeeper confirms in bank app -> marked paid + PaymentTransaction + AuditLog
    const conf = await request(app)
      .post(`/api/v1/admin/orders/${upiOrder1Id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'confirm', verifiedUtr: 'UTR1234567890' });
    expect(conf.status).toBe(200);
    expect(conf.body.paymentStatus).toBe('paid');

    const tx = await PaymentTransaction.findOne({ order: upiOrder1Id, gateway: 'upi_direct' });
    expect(tx).toBeTruthy();
    expect(tx.gatewayPaymentId).toBe('UTR1234567890');

    // Second order cannot reuse same UTR -> 409 Conflict
    const o2 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillmentType: 'pickup',
        paymentMethod: 'upi_direct',
        orderItems: [{ product: productB._id, quantity: 1 }]
      });
    expect(o2.status).toBe(201);
    upiOrder2Id = o2.body._id;

    const dupConf = await request(app)
      .post(`/api/v1/admin/orders/${upiOrder2Id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'confirm', verifiedUtr: 'UTR1234567890' });
    expect(dupConf.status).toBe(409);

    // Reject flow leaves payment pending
    const rej = await request(app)
      .post(`/api/v1/admin/orders/${upiOrder2Id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'reject', rejectionReason: 'Not received in SBI YONO' });
    expect(rej.status).toBe(200);
    expect(rej.body.paymentStatus).toBe('pending');
    expect(rej.body.directUpiDetails.verificationStatus).toBe('rejected');
  });

  it('S7-S8: Pickup handover records counter PaymentTransaction & Delivery toggle gates new delivery orders', async () => {
    const openShiftRes = await request(app)
      .post('/api/v1/pos/shift/open')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ openingCashPaise: 50000 });
    expect(openShiftRes.status).toBe(201);

    const pickupOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillmentType: 'pickup',
        paymentMethod: 'pay_at_store',
        orderItems: [{ product: productA._id, quantity: 2 }]
      });
    expect(pickupOrder.status).toBe(201);
    const otp = pickupOrder.body.pickupDetails.pickupOtp;

    const verify = await request(app)
      .post(`/api/v1/admin/orders/${pickupOrder.body._id}/verify-pickup`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ otp, markStorePaymentCollected: true, storePaymentMethod: 'cash' });
    expect(verify.status).toBe(200);
    expect(verify.body.fulfillmentStatus).toBe('completed');
    expect(verify.body.paymentStatus).toBe('paid');

    const blockedDeliv = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillmentType: 'delivery',
        paymentMethod: 'cod',
        deliveryDetails: { address: { recipientName: 'Ramesh', phone: '9876543210', village: 'Lahar', district: 'Bhind', state: 'MP', zipCode: '477445' } },
        orderItems: [{ product: productA._id, quantity: 1 }]
      });
    expect(blockedDeliv.status).toBe(400);

    await request(app)
      .put('/api/v1/admin/delivery-toggle')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ enabled: true });

    const okDeliv = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        fulfillmentType: 'delivery',
        paymentMethod: 'cod',
        deliveryDetails: { address: { recipientName: 'Ramesh', phone: '9876543210', village: 'Lahar', district: 'Bhind', state: 'MP', zipCode: '477445' } },
        orderItems: [{ product: productA._id, quantity: 1 }]
      });
    expect(okDeliv.status).toBe(201);

    await request(app)
      .put('/api/v1/admin/delivery-toggle')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ enabled: false });
  });

  it('S9-S11: POS split payment, authorized owner-only price override, and refund WITH stock restock', async () => {
    const unitPrice = productB.variants?.[0]?.sellingPricePaise || productB.sellingPricePaise;
    // Cashier cannot override rate
    const cashierOverride = await request(app)
      .post('/api/v1/pos/sales')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({
        items: [{ productId: productB._id, quantity: 1, overrideUnitPricePaise: Math.max(100, unitPrice - 500) }],
        paymentMethod: 'cash'
      });
    expect(cashierOverride.status).toBe(403);

    // Owner overrides price & uses split payment (cash + upi + khata)
    const customUnit = Math.max(300, unitPrice - 200);
    const cPart = 100;
    const uPart = 100;
    const kPart = customUnit - cPart - uPart;
    const splitPos = await request(app)
      .post('/api/v1/pos/sales')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        items: [{ productId: productB._id, quantity: 1, overrideUnitPricePaise: customUnit, overrideReason: 'Loyal buyer rate' }],
        customerId,
        paymentMethod: 'split',
        splitPayments: [
          { method: 'cash', amountPaise: cPart },
          { method: 'upi', amountPaise: uPart },
          { method: 'khata', amountPaise: kPart }
        ]
      });
    expect(splitPos.status).toBe(201);
    expect(splitPos.body.pricing.totalPayablePaise).toBe(customUnit);

    const overrideAudit = await AuditLog.findOne({ action: 'pos_price_override' });
    expect(overrideAudit).toBeTruthy();

    // Return + Refund with restock on upiOrder1Id
    const beforeStock = (await Product.findById(productA._id)).baseInventoryQty;
    const refRes = await request(app)
      .post(`/api/v1/admin/orders/${upiOrder1Id}/refund`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Customer returned unopened pack', restockItems: true });
    expect(refRes.status).toBe(200);
    expect(refRes.body.restocked).toBe(true);
    const afterStock = (await Product.findById(productA._id)).baseInventoryQty;
    expect(afterStock).toBeGreaterThan(beforeStock);
  });

  it('S12-S14: Batch expiry & movement ledger, Daily Closing reconciliation, and 4 CSV exports', async () => {
    const movRes = await request(app)
      .get('/api/v1/admin/inventory/movements')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(movRes.status).toBe(200);
    expect(movRes.body.expiringBatches.length).toBeGreaterThanOrEqual(1);
    expect(movRes.body.movements.length).toBeGreaterThanOrEqual(1);

    const closeSummary = await request(app)
      .get('/api/v1/admin/accounting/daily-closing')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(closeSummary.status).toBe(200);
    expect(closeSummary.body.ordersCount).toBeGreaterThanOrEqual(3);

    const closePost = await request(app)
      .post('/api/v1/admin/accounting/daily-close')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        expectedDrawerCashPaise: closeSummary.body.breakdown.expectedDrawerCashPaise,
        actualDrawerCashPaise: closeSummary.body.breakdown.expectedDrawerCashPaise,
        notes: 'Matched exactly at 9:30 PM'
      });
    expect(closePost.status).toBe(201);
    expect(closePost.body.variancePaise).toBe(0);

    for (const csvPath of ['orders.csv', 'inventory.csv', 'khata.csv', 'purchases.csv']) {
      const csvRes = await request(app)
        .get(`/api/v1/admin/accounting/export/${csvPath}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
    }
  });

  it('S15-S18: Owner password recovery revokes old tokens, staff RBAC blocks backup/restore, disk backup snapshot, Lahar catalog', async () => {
    // RBAC blocks cashier from backup, staff, transition-live
    for (const blockedEp of ['/api/v1/admin/staff', '/api/v1/admin/backup/export']) {
      const r = await request(app).get(blockedEp).set('Authorization', `Bearer ${cashierToken}`);
      expect(r.status).toBe(403);
    }
    const rRestore = await request(app).post('/api/v1/admin/backup/restore').set('Authorization', `Bearer ${cashierToken}`).send({});
    expect(rRestore.status).toBe(403);

    // Owner saves server backup snapshot & lists it + verifies full wipe/restore round-trip
    const snap = await request(app).post('/api/v1/admin/backup/run').set('Authorization', `Bearer ${ownerToken}`).send({ label: 'qa' });
    expect(snap.status).toBe(201);
    expect(snap.body.filename).toContain('khushi-backup-qa-');

    const snapList = await request(app).get('/api/v1/admin/backup/snapshots').set('Authorization', `Bearer ${ownerToken}`);
    expect(snapList.status).toBe(200);
    expect(snapList.body.snapshots.length).toBeGreaterThanOrEqual(1);

    const exportedSnap = await request(app).get('/api/v1/admin/backup/export').set('Authorization', `Bearer ${ownerToken}`);
    expect(exportedSnap.status).toBe(200);
    expect(exportedSnap.body.data.users.length).toBeGreaterThanOrEqual(2);
    expect(exportedSnap.body.data.orders.length).toBeGreaterThanOrEqual(3);
    expect(exportedSnap.body.data.inventoryBatches.length).toBeGreaterThanOrEqual(1);
    expect(exportedSnap.body.data.posShifts.length).toBeGreaterThanOrEqual(1);
    expect(exportedSnap.body.data.paymentTransactions.length).toBeGreaterThanOrEqual(1);
    expect(exportedSnap.body.data.refunds.length).toBeGreaterThanOrEqual(1);
    expect(exportedSnap.body.data.auditLogs.length).toBeGreaterThanOrEqual(1);

    process.env.BACKUP_ENCRYPTION_KEY = 'unit_test_encryption_secret_32chars';
    const enc = encryptBackupPayload(exportedSnap.body);
    expect(enc.encrypted).toBe(true);
    const encryptedEnvelope = JSON.parse(enc.content);

    const restoreRes = await request(app)
      .post('/api/v1/admin/backup/restore')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ snapshot: encryptedEnvelope, wipeExisting: true });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.restoredCounts.Order).toBeGreaterThanOrEqual(3);
    expect(restoreRes.body.restoredCounts.User).toBeGreaterThanOrEqual(2);
    expect(restoreRes.body.restoredCounts.PaymentTransaction).toBeGreaterThanOrEqual(1);
    expect(restoreRes.body.restoredCounts.Refund).toBeGreaterThanOrEqual(1);
    expect(restoreRes.body.restoredCounts.AuditLog).toBeGreaterThanOrEqual(1);
    expect(restoreRes.body.restoredCounts.StoreSettings).toBe(1);
    delete process.env.BACKUP_ENCRYPTION_KEY;

    // Free TOTP / Secret owner recovery works even without SMS OTP
    const owner2faSetup = await request(app).post('/api/v1/admin/auth/2fa/setup').set('Authorization', `Bearer ${ownerToken}`);
    const totpNow = generateTotpCode(owner2faSetup.body.secret);
    await request(app).post('/api/v1/admin/auth/2fa/enable').set('Authorization', `Bearer ${ownerToken}`).send({ code: totpNow });
    const totpReset = await request(app)
      .post('/api/v1/admin/auth/recovery/confirm')
      .send({ email: 'owner@khushikirana.test', totpCode: generateTotpCode(owner2faSetup.body.secret), newPassword: 'TotpRecovered#2026' });
    expect(totpReset.status).toBe(200);
    const reLogin = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'owner@khushikirana.test', password: 'TotpRecovered#2026', totpCode: generateTotpCode(owner2faSetup.body.secret) });
    expect(reLogin.status).toBe(200);
    // Refresh ownerToken back to OTP-disabled clean state for subsequent OTP recovery check below
    ownerToken = reLogin.body.token;
    await User.findOneAndUpdate({ email: 'owner@khushikirana.test' }, { twoFactorEnabled: false, $unset: { twoFactorSecret: 1 } });

    // Owner password recovery -> invalidates old ownerToken
    const recReq = await request(app)
      .post('/api/v1/admin/auth/recovery/request')
      .send({ email: 'owner@khushikirana.test' });
    expect(recReq.status).toBe(200);
    expect(recReq.body.testOtp).toMatch(/^\d{6}$/);

    const recConf = await request(app)
      .post('/api/v1/admin/auth/recovery/confirm')
      .send({ email: 'owner@khushikirana.test', otp: recReq.body.testOtp, newPassword: 'NewOwnerPass#2026' });
    expect(recConf.status).toBe(200);

    // Old owner token rejected due to tokenVersion increment
    const staleTry = await request(app).get('/api/v1/admin/stats').set('Authorization', `Bearer ${ownerToken}`);
    expect(staleTry.status).toBe(401);

    // New password works
    const newLogin = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'owner@khushikirana.test', password: 'NewOwnerPass#2026' });
    expect(newLogin.status).toBe(200);
    const freshOwnerToken = newLogin.body.token;

    // Lahar practical catalog check & demo/live isolation check
    const allSeed = buildSeedProducts();
    const names = allSeed.map((p) => p.name);
    expect(names.some((n) => n.includes('Dove Moisture'))).toBe(true);
    expect(names.some((n) => n.includes('Closeup Everfresh'))).toBe(true);
    expect(names.some((n) => n.includes('Shampoo Sachet'))).toBe(true);
    expect(names.some((n) => n.includes('Multipack'))).toBe(true);

    const readyCheck = await request(app).get('/api/v1/admin/business-readiness').set('Authorization', `Bearer ${freshOwnerToken}`);
    expect(readyCheck.status).toBe(200);
    expect(readyCheck.body.inventoryMode).toBe('demo_preview');
    ownerToken = freshOwnerToken;
  });

  it('S19: Direct Merchant UPI dynamic QR, hidden Razorpay enforcement, duplicate UTR check, reject/confirm, reconciliation & owner-only UPI config', async () => {
    // Ensure clean order quota state for S19 customer tests
    await Order.updateMany({ customer: customerId, paymentStatus: { $in: ['unpaid', 'pending'] } }, { paymentStatus: 'paid', fulfillmentStatus: 'completed' });

    // 1. Default store-config keeps Razorpay disabled & hidden
    const pubCfg = await request(app).get('/api/v1/orders/store-config');
    expect(pubCfg.status).toBe(200);
    expect(pubCfg.body.paymentSettings.razorpayEnabled).toBe(false);

    // 2. Cashier cannot view/update Merchant UPI ID; only Owner can
    const cashierCfg = await request(app)
      .put('/api/v1/admin/payment-settings')
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ directUpiEnabled: true, merchantUpiId: 'fake@ybl' });
    expect(cashierCfg.status).toBe(403);

    const ownerUpiSave = await request(app)
      .put('/api/v1/admin/payment-settings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ directUpiEnabled: true, merchantUpiId: 'khushilands@okicici', merchantPayeeName: 'Khushi Kirana Store' });
    expect(ownerUpiSave.status).toBe(200);
    expect(ownerUpiSave.body.paymentSettings.merchantUpiId).toBe('khushilands@okicici');
    expect(ownerUpiSave.body.paymentSettings.razorpayEnabled).toBe(false);

    // 3. Direct Razorpay order & gateway calls must be blocked while razorpayEnabled is false
    const blockedRzOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ fulfillmentType: 'pickup', paymentMethod: 'razorpay', idempotencyKey: 's19-rz-block', orderItems: [{ product: productA._id, quantity: 4 }] });
    expect(blockedRzOrder.status).toBe(400);

    // 4. Create Cash on Pickup + Direct UPI order -> dynamic QR data URL & upi://pay URI returned; paymentStatus stays pending
    const cashPickup = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ fulfillmentType: 'pickup', paymentMethod: 'pay_at_store', idempotencyKey: 's19-cash-1', orderItems: [{ product: productA._id, quantity: 2 }] });
    expect(cashPickup.status).toBe(201);
    expect(cashPickup.body.paymentStatus).toBe('unpaid');

    const upiOrd1 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ fulfillmentType: 'pickup', paymentMethod: 'upi_direct', idempotencyKey: 's19-upi-1', orderItems: [{ product: productA._id, quantity: 3 }] });
    expect(upiOrd1.status).toBe(201);
    expect(upiOrd1.body.paymentStatus).toBe('pending');
    expect(upiOrd1.body.directUpiDetails.upiUri).toContain('upi://pay?');
    expect(upiOrd1.body.directUpiDetails.upiUri).toContain(`tr=${upiOrd1.body.orderNumber}`);
    expect(upiOrd1.body.directUpiDetails.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);

    const blockedRzGw = await request(app)
      .post('/api/v1/payments/razorpay/order')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: upiOrd1.body._id });
    expect(blockedRzGw.status).toBe(403);

    // 5. Customer submits UTR -> stays pending; duplicate UTR blocked on 2nd order (409)
    const utrSubmit = await request(app)
      .post(`/api/v1/orders/${upiOrd1.body._id}/upi-reference`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ utrRef: '412345678901' });
    expect(utrSubmit.status).toBe(200);
    expect(utrSubmit.body.order.paymentStatus).toBe('pending');
    expect(utrSubmit.body.order.directUpiDetails.verificationStatus).toBe('submitted');

    // Complete cashPickup before creating 3rd active unpaid order (MAX_ACTIVE_UNPAID_ORDERS=2)
    await Order.findByIdAndUpdate(cashPickup.body._id, { paymentStatus: 'paid', fulfillmentStatus: 'completed' });

    const upiOrd2 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ fulfillmentType: 'pickup', paymentMethod: 'upi_direct', idempotencyKey: 's19-upi-2', orderItems: [{ product: productB._id, quantity: 2 }] });
    expect(upiOrd2.status).toBe(201);

    const dupCustUtr = await request(app)
      .post(`/api/v1/orders/${upiOrd2.body._id}/upi-reference`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ utrRef: '412345678901' });
    expect(dupCustUtr.status).toBe(409);

    // 6. Shopkeeper rejects false payment on upiOrd2 -> stays pending & rejected, then confirms upiOrd1 with receipt
    const rejRes = await request(app)
      .post(`/api/v1/admin/orders/${upiOrd2.body._id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'reject', rejectionReason: 'Not received in bank app' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.paymentStatus).toBe('pending');
    expect(rejRes.body.directUpiDetails.verificationStatus).toBe('rejected');

    const confRes = await request(app)
      .post(`/api/v1/admin/orders/${upiOrd1.body._id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'confirm', verifiedUtr: '412345678901' });
    expect(confRes.status).toBe(200);
    expect(confRes.body.paymentStatus).toBe('paid');
    expect(confRes.body.directUpiDetails.verifiedUtr).toBe('412345678901');

    // Duplicate UTR blocked even on shopkeeper confirm (fraudulent confirmation guard)
    const dupAdminConfirm = await request(app)
      .post(`/api/v1/admin/orders/${upiOrd2.body._id}/confirm-upi`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ action: 'confirm', verifiedUtr: '412345678901' });
    expect(dupAdminConfirm.status).toBe(409);

    // Cancel upiOrd2 and ensure UTR submission on cancelled order is rejected (400)
    await request(app)
      .post(`/api/v1/orders/${upiOrd2.body._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Test cancel' });
    const cancelledUtr = await request(app)
      .post(`/api/v1/orders/${upiOrd2.body._id}/upi-reference`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ utrRef: '999999999999' });
    expect(cancelledUtr.status).toBe(400);

    // 7. Payment Reconciliation ledger reflects confirmed Direct UPI transaction
    const recRes = await request(app)
      .get('/api/v1/admin/payments/reconciliation')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(recRes.status).toBe(200);
    expect(recRes.body.transactions.some((t) => t.gateway === 'upi_direct' && t.gatewayPaymentId === '412345678901')).toBe(true);
  });
});
