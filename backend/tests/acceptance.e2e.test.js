import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_super_secret_jwt_key_at_least_32_characters_long';
process.env.PAYMENT_MODE = 'test';
process.env.ADMIN_BOOTSTRAP_SECRET = 'bootstrap_test_secret';

const { createApp } = await import('../src/server.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: StoreSettings } = await import('../src/models/StoreSettings.js');
const { PricingRule, PriceHistory } = await import('../src/models/Pricing.js');
const { AuditLog, Coupon } = await import('../src/models/Operations.js');
const { PaymentTransaction } = await import('../src/models/Payment.js');
const { generateTotpCode } = await import('../src/utils/totp.js');
const { signTestPaymentPayload } = await import('../src/services/paymentService.js');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/khushi_test';
const app = createApp();

let ownerToken = '';
let customerToken = '';
let customerId = '';
let customer2Token = '';
let deliveryToken = '';
let kaliMuchProductId = '';
let kaliMuch250gVariantId = '';
let pickupOrderId = '';
let pickupOtp = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
  await StoreSettings.getSingleton();
  await PricingRule.create({
    name: 'Test 20% Markup',
    scope: 'category',
    category: 'Grocery & Staples',
    mode: 'markup_percent',
    value: 20,
    roundingRule: 'nearest_rupee',
    maxAutoChangePercent: 25
  });
  await Coupon.create({
    code: 'KHUSHI10',
    discountType: 'percent',
    value: 10,
    minOrderPaise: 10000,
    isActive: true
  });
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

describe('Khushi Kirana Full E2E Acceptance Suite', () => {
  it('1-3. Bootstraps owner, registers/logs in customers via OTP, blocks customers from admin APIs', async () => {
    // Bootstrap owner
    const bootRes = await request(app)
      .post('/api/admin/auth/bootstrap-owner')
      .set('x-admin-bootstrap-secret', 'bootstrap_test_secret')
      .send({ name: 'Annu Owner', email: 'owner@test.com', password: 'OwnerPass#123' });
    expect(bootRes.status).toBe(201);
    ownerToken = bootRes.body.token;

    // Customer 1 Mobile OTP login
    const otpReq = await request(app)
      .post('/api/auth/otp/request')
      .send({ phone: '9876543211', name: 'Ramesh Village' });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.testOtp).toMatch(/^\d{6}$/);

    const otpVer = await request(app)
      .post('/api/auth/otp/verify')
      .send({ phone: '9876543211', otp: otpReq.body.testOtp, name: 'Ramesh Village' });
    expect(otpVer.status).toBe(200);
    expect(otpVer.body.role).toBe('customer');
    customerToken = otpVer.body.token;
    customerId = otpVer.body._id;

    // Customer 2 register
    const reg2 = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Suresh', phone: '9876543222', password: 'UserPass#123' });
    expect(reg2.status).toBe(201);
    expect(reg2.body.role).toBe('customer'); // never escalated
    customer2Token = reg2.body.token;

    // Customer CANNOT access admin APIs
    const adminStatsAttempt = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(adminStatsAttempt.status).toBe(403);

    const adminCreateProdAttempt = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Rice', price: 50 });
    expect(adminCreateProdAttempt.status).toBe(403);
  });

  it('4-7. Auto-categorizes Kali Much Rice & Lux Soap, blocks prohibited products at API & DB', async () => {
    const riceRes = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Kali Much Basmati Rice',
        localNames: ['काली मूंछ चावल'],
        stockQty: 50,
        stockUnit: 'kg',
        purchaseCost: 75,
        price: 90,
        mrp: 110,
        isLoose: true,
        variants: [
          { label: '250 g', baseUnitQty: 250, mrpPaise: 3000, sellingPricePaise: 2400 },
          { label: '1 kg', baseUnitQty: 1000, mrpPaise: 11000, sellingPricePaise: 9000 },
          { label: '5 kg', baseUnitQty: 5000, mrpPaise: 55000, sellingPricePaise: 44000 }
        ]
      });
    expect(riceRes.status).toBe(201);
    expect(riceRes.body.category).toBe('Grocery & Staples');
    expect(riceRes.body.subcategory).toBe('Rice & Grains');
    expect(riceRes.body.baseInventoryQty).toBe(50000);
    kaliMuchProductId = riceRes.body._id;
    kaliMuch250gVariantId = riceRes.body.variants[0]._id;

    const soapRes = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Lux Bath Soap',
        stockQty: 40,
        stockUnit: 'unit',
        purchaseCost: 30,
        price: 38,
        mrp: 42
      });
    expect(soapRes.status).toBe(201);
    expect(soapRes.body.category).toBe('Household Essentials');
    expect(soapRes.body.subcategory).toBe('Bath & Personal Hygiene');

    // Prohibited products rejected
    for (const bad of ['Fresh Organic Apples', 'Cow Milk 1L', 'Desi Cow Ghee', 'White Bread', 'Mutton Curry']) {
      const badRes = await request(app)
        .post('/api/admin/products')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: bad, price: 100, stockQty: 10, stockUnit: 'unit' });
      expect(badRes.status).toBe(400);
    }
  });

  it('8-15. Invoice scanning, duplicate blocking, unreadable flagging, pricing automation, price privacy, and rollback', async () => {
    const scanRes = await request(app)
      .post('/api/admin/invoices/scan')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        documentType: 'kachha_bill',
        supplierName: 'Heerapura Wholesale',
        invoiceNumber: 'KB-101',
        rawText: 'Kali Much Basmati Rice | 10 | kg | 80 | 800\n??? unclear line | 5 | kg | ???'
      });
    expect(scanRes.status).toBe(201);
    expect(scanRes.body.isTaxInvoiceValidForITC).toBe(false);
    expect(scanRes.body.items[1].needsReview).toBe(true);

    // Apply only valid line (line 0), skip line 1
    const skipLineId = scanRes.body.items[1]._id;
    const applyRes = await request(app)
      .post(`/api/admin/invoices/${scanRes.body._id}/apply`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ lineOverrides: { [skipLineId]: { skip: true } }, applyPricing: true });
    expect(applyRes.status).toBe(200);

    // Stock increased by 10kg (50000 -> 60000) and selling price updated (80 * 1.2 = 96 -> ₹96)
    const prodAfter = await Product.findById(kaliMuchProductId);
    expect(prodAfter.baseInventoryQty).toBe(60000);
    expect(prodAfter.sellingPricePaise).toBe(9600);

    // Duplicate invoice scan & apply blocked from double-stocking
    const dupScan = await request(app)
      .post('/api/admin/invoices/scan')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        documentType: 'kachha_bill',
        supplierName: 'Heerapura Wholesale',
        invoiceNumber: 'KB-101',
        rawText: 'Kali Much Basmati Rice | 10 | kg | 80 | 800'
      });
    expect(dupScan.body.duplicateOf).toBeTruthy();
    const dupApply = await request(app)
      .post(`/api/admin/invoices/${dupScan.body._id}/apply`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(dupApply.status).toBe(409);

    // Customer price privacy: customer product API must NOT expose purchaseCostPaise or PriceHistory
    const custProdRes = await request(app).get(`/api/products/${kaliMuchProductId}`);
    expect(custProdRes.status).toBe(200);
    expect(custProdRes.body.purchaseCostPaise).toBeUndefined();
    expect(custProdRes.body.weightedAvgCostPaise).toBeUndefined();
    expect(custProdRes.body.price).toBe(96);

    // Rollback invoice -> restores 50000g and ₹90
    const rbRes = await request(app)
      .post(`/api/admin/invoices/${scanRes.body._id}/rollback`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(rbRes.status).toBe(200);
    const prodRolledBack = await Product.findById(kaliMuchProductId);
    expect(prodRolledBack.baseInventoryQty).toBe(50000);
    expect(prodRolledBack.sellingPricePaise).toBe(9000);
  });

  it('16-24 & 11 & 15. Loose inventory deduction, pickup order, Razorpay verify, packing, OTP verification, IDOR protection, historical price immutability', async () => {
    // Temporarily enable preserved Razorpay gateway for legacy gateway verification tests
    await StoreSettings.updateMany({}, { $set: { 'paymentSettings.razorpayEnabled': true } });
    // Customer places pickup order for 2 × 250g (= 500g) Kali Much Rice
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [{ product: kaliMuchProductId, variantId: kaliMuch250gVariantId, quantity: 2 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'razorpay'
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.pricing.totalPayablePaise).toBe(4600); // 2 × ₹23 (250g scaled from ₹90/kg)
    pickupOrderId = orderRes.body._id;
    pickupOtp = orderRes.body.pickupDetails.pickupOtp;
    expect(pickupOtp).toMatch(/^\d{6}$/);

    // Verify shared base inventory deducted 500g (50000 -> 49500)
    const pAfterOrder = await Product.findById(kaliMuchProductId);
    expect(pAfterOrder.baseInventoryQty).toBe(49500);

    // Customer creates Razorpay order & signs with test secret
    const gwRes = await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: pickupOrderId });
    expect(gwRes.status).toBe(201);
    expect(gwRes.body.amountPaise).toBe(4600);

    // Bad signature rejected (failed payment does NOT mark paid)
    const badPay = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: pickupOrderId,
        razorpay_order_id: gwRes.body.gatewayOrderId,
        razorpay_payment_id: 'pay_bad_1',
        razorpay_signature: 'tampered_signature'
      });
    expect(badPay.status).toBe(400);

    // Valid signature succeeds
    const validSig = signTestPaymentPayload(gwRes.body.gatewayOrderId, 'pay_good_1');
    const goodPay = await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: pickupOrderId,
        razorpay_order_id: gwRes.body.gatewayOrderId,
        razorpay_payment_id: 'pay_good_1',
        razorpay_signature: validSig
      });
    expect(goodPay.status).toBe(200);
    expect(goodPay.body.paymentStatus).toBe('paid');

    // Customer 2 CANNOT view Customer 1's order (IDOR check)
    const idorRes = await request(app)
      .get(`/api/orders/${pickupOrderId}`)
      .set('Authorization', `Bearer ${customer2Token}`);
    expect(idorRes.status).toBe(403);

    // Shopkeeper toggles packing & marks ready_for_pickup
    const adminOrder = await Order.findById(pickupOrderId);
    const packRes = await request(app)
      .put(`/api/admin/orders/${pickupOrderId}/pack-item`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ itemId: adminOrder.orderItems[0]._id, packed: true });
    expect(packRes.status).toBe(200);

    const readyRes = await request(app)
      .put(`/api/admin/orders/${pickupOrderId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fulfillmentStatus: 'ready_for_pickup', bagNumber: 'B-07' });
    expect(readyRes.status).toBe(200);

    // Wrong OTP fails; valid OTP completes pickup
    const wrongOtp = await request(app)
      .post(`/api/admin/orders/${pickupOrderId}/verify-pickup`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ otp: '000000' });
    expect(wrongOtp.status).toBe(400);

    const verifyPickup = await request(app)
      .post(`/api/admin/orders/${pickupOrderId}/verify-pickup`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ otp: pickupOtp });
    expect(verifyPickup.status).toBe(200);
    expect(verifyPickup.body.fulfillmentStatus).toBe('completed');

    // Historical order prices stay unchanged when product price later changes
    await request(app)
      .put(`/api/admin/products/${kaliMuchProductId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sellingPricePaise: 10500 });
    const histOrder = await request(app)
      .get(`/api/orders/${pickupOrderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(histOrder.body.pricing.totalPayablePaise).toBe(4600);
  });

  it('25-27. Delivery toggle OFF blocks new delivery orders, ON enables them, existing orders stay manageable when turned OFF', async () => {
    // Delivery OFF initially -> rejected
    const blockedDel = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [{ product: kaliMuchProductId, variantId: kaliMuch250gVariantId, quantity: 5 }],
        fulfillmentType: 'delivery',
        deliveryDetails: { address: { street: 'Main Rd', city: 'Jaipur', state: 'RJ', zipCode: '302021' } },
        paymentMethod: 'cod'
      });
    expect(blockedDel.status).toBe(400);

    // Turn Delivery ON
    const onRes = await request(app)
      .put('/api/admin/delivery-toggle')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ enabled: true });
    expect(onRes.body.enabled).toBe(true);

    // Create delivery order now
    const okDel = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [{ product: kaliMuchProductId, variantId: kaliMuch250gVariantId, quantity: 5 }],
        fulfillmentType: 'delivery',
        deliveryDetails: { address: { street: 'Main Rd', city: 'Jaipur', state: 'RJ', zipCode: '302021' } },
        paymentMethod: 'cod'
      });
    expect(okDel.status).toBe(201);
    const delOrderId = okDel.body._id;

    // Create delivery staff and turn Delivery OFF again
    const staffRes = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Raju Rider', phone: '9876543999', password: 'RiderPass#123', role: 'delivery' });
    expect(staffRes.status).toBe(201);
    const delLogin = await request(app)
      .post('/api/auth/login')
      .send({ phone: '9876543999', password: 'RiderPass#123' });
    deliveryToken = delLogin.body.token;

    await request(app)
      .put('/api/admin/delivery-toggle')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ enabled: false });

    // Existing delivery order remains assignable and deliverable!
    const assignRes = await request(app)
      .put(`/api/orders/${delOrderId}/assign`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.fulfillmentStatus).toBe('out_for_delivery');
  });

  it('29-31. Webhook idempotency, order cancellation stock release, and partial refund', async () => {
    const cancelOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [{ product: kaliMuchProductId, variantId: kaliMuch250gVariantId, quantity: 4 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'razorpay'
      });
    const cid = cancelOrder.body._id;
    const stockBeforeCancel = (await Product.findById(kaliMuchProductId)).baseInventoryQty;

    const gw = await request(app)
      .post('/api/payments/razorpay/order')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: cid });
    const sig = signTestPaymentPayload(gw.body.gatewayOrderId, 'pay_ref_1');
    await request(app)
      .post('/api/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: cid, razorpay_order_id: gw.body.gatewayOrderId, razorpay_payment_id: 'pay_ref_1', razorpay_signature: sig });

    // Partial refund ₹20
    const partialRef = await request(app)
      .post(`/api/admin/orders/${cid}/refund`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amountPaise: 2000, reason: 'Item out of quality' });
    expect(partialRef.status).toBe(200);
    expect(partialRef.body.order.paymentStatus).toBe('partially_refunded');

    // Cancel restores 1000g back to stock
    const cancelled = await request(app)
      .post(`/api/orders/${cid}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed mind' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.fulfillmentStatus).toBe('cancelled');
    const stockAfterCancel = (await Product.findById(kaliMuchProductId)).baseInventoryQty;
    expect(stockAfterCancel).toBe(stockBeforeCancel + 1000);

    // Webhook idempotency check
    const crypto = await import('crypto');
    const whSecret = `whsec_test_${process.env.JWT_SECRET.slice(0, 16)}`;
    const payloadStr = JSON.stringify({
      id: 'evt_unique_123',
      event: 'payment.failed',
      payload: { payment: { entity: { order_id: gw.body.gatewayOrderId, id: 'pay_fail_1' } } }
    });
    const whSig = crypto.createHmac('sha256', whSecret).update(payloadStr).digest('hex');

    const wh1 = await request(app)
      .post('/api/payments/webhooks/razorpay')
      .set('x-razorpay-signature', whSig)
      .set('Content-Type', 'application/json')
      .send(payloadStr);
    expect(wh1.body.duplicate).toBe(false);

    const wh2 = await request(app)
      .post('/api/payments/webhooks/razorpay')
      .set('x-razorpay-signature', whSig)
      .set('Content-Type', 'application/json')
      .send(payloadStr);
    expect(wh2.body.duplicate).toBe(true);
    await StoreSettings.updateMany({}, { $set: { 'paymentSettings.razorpayEnabled': false } });
  });

  it('32-34. POS billing updates online inventory; Digital Khata enforces approval & append-only ledger', async () => {
    // Unauthorized customer2 cannot use Khata
    const unauthKhata = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customer2Token}`)
      .send({
        orderItems: [{ product: kaliMuchProductId, variantId: kaliMuch250gVariantId, quantity: 1 }],
        fulfillmentType: 'pickup',
        paymentMethod: 'khata'
      });
    expect(unauthKhata.status).toBe(403);

    // Approve Customer 1 for Khata up to ₹2000
    await request(app)
      .put(`/api/admin/customers/${customerId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ khataApproved: true, khataCreditLimitPaise: 200000 });

    const stockBeforePos = (await Product.findById(kaliMuchProductId)).baseInventoryQty;
    const posRes = await request(app)
      .post('/api/pos/sales')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        items: [{ productId: kaliMuchProductId, customBaseQty: 500, quantity: 1 }],
        customerId,
        paymentMethod: 'khata'
      });
    expect(posRes.status).toBe(201);
    const stockAfterPos = (await Product.findById(kaliMuchProductId)).baseInventoryQty;
    expect(stockAfterPos).toBe(stockBeforePos - 500);

    // Check Khata balance increased, then record partial repayment
    const ledger1 = await request(app)
      .get(`/api/admin/khata/${customerId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const bal = ledger1.body.customer.khataBalancePaise;
    expect(bal).toBeGreaterThan(0);

    const repay = await request(app)
      .post(`/api/admin/khata/${customerId}/repay`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amountPaise: 1000, method: 'repayment_cash' });
    expect(repay.status).toBe(201);
    expect(repay.body.balanceAfterPaise).toBe(bal - 1000);
  });

  it('35. Concurrent orders cannot oversell limited stock', async () => {
    const limited = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Scarce Saffron Pack',
        category: 'Cooking Essentials',
        subcategory: 'Whole Spices',
        stockQty: 3,
        stockUnit: 'unit',
        purchaseCost: 150,
        price: 200,
        mrp: 220
      });
    const scarceId = limited.body._id;

    // Fire 5 concurrent orders each requesting 1 unit when only 3 exist
    const attempts = await Promise.all(
      [1, 2, 3, 4, 5].map(() =>
        request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({
            orderItems: [{ product: scarceId, quantity: 1 }],
            fulfillmentType: 'pickup',
            paymentMethod: 'pay_at_store'
          })
      )
    );
    const successes = attempts.filter((r) => r.status === 201);
    const failures = attempts.filter((r) => r.status === 400);
    expect(successes.length).toBe(3);
    expect(failures.length).toBe(2);

    const finalScarce = await Product.findById(scarceId);
    expect(finalScarce.baseInventoryQty).toBe(0);
  });

  it('41-45. Audit logs, backup export, AI assistants grounded in DB, and 2FA login verification', async () => {
    const audits = await AuditLog.countDocuments({});
    expect(audits).toBeGreaterThan(3);

    const backupRes = await request(app)
      .get('/api/admin/backup/export')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(backupRes.status).toBe(200);
    expect(backupRes.body.counts.products).toBeGreaterThan(0);

    // AI Customer Assistant matches real catalog
    const aiCust = await request(app)
      .post('/api/products/ai-assistant')
      .send({ query: '2 kilo kali much chawal aur 1 lux sabun chahiye' });
    expect(aiCust.status).toBe(200);
    expect(aiCust.body.matchedItems.length).toBe(2);
    expect(aiCust.body.requiresConfirmation).toBe(true);

    // AI Business Assistant answers from DB deterministically
    const aiBiz = await request(app)
      .post('/api/admin/ai-assistant')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ question: 'Aaj kitni sale hui?' });
    expect(aiBiz.status).toBe(200);
    expect(aiBiz.body.verified).toBe(true);
    expect(aiBiz.body.data.ordersCount).toBeGreaterThan(0);

    // Enable 2FA on owner and verify 2FA login enforcement
    const setup2fa = await request(app)
      .post('/api/admin/auth/2fa/setup')
      .set('Authorization', `Bearer ${ownerToken}`);
    const validCode = generateTotpCode(setup2fa.body.secret);
    await request(app)
      .post('/api/admin/auth/2fa/enable')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ code: validCode });

    const loginNoCode = await request(app)
      .post('/api/admin/auth/login')
      .send({ email: 'owner@test.com', password: 'OwnerPass#123' });
    expect(loginNoCode.body.requires2FA).toBe(true);
    expect(loginNoCode.body.token).toBeUndefined();

    const loginWithCode = await request(app)
      .post('/api/admin/auth/login')
      .send({ email: 'owner@test.com', password: 'OwnerPass#123', totpCode: generateTotpCode(setup2fa.body.secret) });
    expect(loginWithCode.status).toBe(200);
    expect(loginWithCode.body.token).toBeTruthy();
  });
});
