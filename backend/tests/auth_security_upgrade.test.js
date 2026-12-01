import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import crypto from 'crypto';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'auth_upgrade_super_secret_jwt_key_at_least_32_chars';
process.env.PAYMENT_MODE = 'test';
process.env.ADMIN_BOOTSTRAP_SECRET = 'auth_upgrade_bootstrap_secret';

const { createApp } = await import('../src/server.js');
const { config } = await import('../src/config/env.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Category } = await import('../src/models/Category.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: StoreSettings } = await import('../src/models/StoreSettings.js');
const { default: RateLimitBucket } = await import('../src/models/RateLimitBucket.js');
const { releaseExpiredOrders } = await import('../src/controllers/orderController.js');
const { setEmailDispatchOverrideForTests } = await import('../src/services/emailProviderAdapter.js');
const { setGoogleVerifierForTests } = await import('../src/services/googleAuthService.js');
const { setTurnstileVerifierForTests } = await import('../src/services/captchaService.js');
const { generateTotpCode } = await import('../src/utils/totp.js');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/khushi_auth_upgrade_qa';
const app = createApp();

let ownerToken = '';
let productId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
  await StoreSettings.getSingleton();

  const cat = await Category.create({
    name: 'Grocery & Staples',
    nameHi: 'राशन',
    nameHinglish: 'Ration',
    nameGu: 'કરિયાણું',
    slug: 'grocery-staples',
    image: '/images/rice.svg'
  });

  const prod = await Product.create({
    name: 'Lahar Sharbati Wheat 10kg',
    nameHi: 'शर्बती गेहूं 10kg',
    description: 'Clean village Sharbati wheat 10kg bag',
    category: 'Grocery & Staples',
    categoryRef: cat._id,
    subcategory: 'Rice & Grains',
    baseUnit: 'g',
    baseInventoryQty: 100000,
    mrpPaise: 42000,
    sellingPricePaise: 38000,
    costReferenceBaseQty: 10000,
    purchaseCostPaise: 32000,
    variants: [{ label: '10 kg Bag', baseUnitQty: 10000, mrpPaise: 42000, sellingPricePaise: 38000 }],
    image: '/images/rice.svg',
    isPublished: true
  });
  productId = prod._id.toString();

  // Bootstrap Owner once and verify bootstrap is disabled afterward
  const boot = await request(app)
    .post('/api/v1/admin/auth/bootstrap-owner')
    .set('x-admin-bootstrap-secret', 'auth_upgrade_bootstrap_secret')
    .send({ name: 'Anil Owner', email: 'owner@khushi.test', phone: '9329341756', password: 'OwnerPass#2026' });
  expect(boot.status).toBe(201);
  ownerToken = boot.body.token;
});

afterAll(async () => {
  setEmailDispatchOverrideForTests(null);
  setGoogleVerifierForTests(null);
  setTurnstileVerifierForTests(null);
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

describe('Commercial Authentication & Order Security Upgrade', () => {
  it('1. Enforces Shopkeeper bootstrap lock, RBAC, 2FA, and fails closed without public admin registration', async () => {
    const secondBoot = await request(app)
      .post('/api/v1/admin/auth/bootstrap-owner')
      .set('x-admin-bootstrap-secret', 'auth_upgrade_bootstrap_secret')
      .send({ name: 'Rogue Owner', email: 'rogue@khushi.test', password: 'RoguePass#123' });
    expect(secondBoot.status).toBe(403);

    // Enable 2FA on owner and verify login requires valid TOTP code
    const setup2fa = await request(app)
      .post('/api/v1/admin/auth/2fa/setup')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(setup2fa.status).toBe(200);
    const code = generateTotpCode(setup2fa.body.secret);

    const en2fa = await request(app)
      .post('/api/v1/admin/auth/2fa/enable')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ code });
    expect(en2fa.status).toBe(200);

    const noTotp = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'owner@khushi.test', password: 'OwnerPass#2026' });
    expect(noTotp.status).toBe(200);
    expect(noTotp.body.requires2FA).toBe(true);
    expect(noTotp.body.token).toBeUndefined();

    const withTotp = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'owner@khushi.test', password: 'OwnerPass#2026', totpCode: generateTotpCode(setup2fa.body.secret) });
    expect(withTotp.status).toBe(200);
    expect(withTotp.body.token).toBeTruthy();
    ownerToken = withTotp.body.token;
  });

  it('2. Verifies Email registration, invalid/expired/reused code rejection, cooldown, and password reset session revocation', async () => {
    let sentCode = '';
    setEmailDispatchOverrideForTests(({ code }) => {
      sentCode = code;
      return { deliveredVia: 'brevo' };
    });

    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Sita Email', email: 'sita@village.test', password: 'SitaPass#2026' });
    expect(reg.status).toBe(201);
    expect(reg.body.isEmailVerified).toBe(false);
    expect(reg.body.isPhoneVerified).toBe(false);
    const initialToken = reg.body.token;

    // Resend cooldown enforced (<60s)
    const fastResend = await request(app)
      .post('/api/v1/auth/email/send-verification')
      .send({ email: 'sita@village.test' });
    expect(fastResend.status).toBe(429);

    // Wrong verification code rejected (401)
    const badCode = await request(app)
      .post('/api/v1/auth/email/verify')
      .send({ email: 'sita@village.test', code: '000000' });
    expect(badCode.status).toBe(401);

    // Valid code verifies email ONLY (never marks phone verified)
    const okVerify = await request(app)
      .post('/api/v1/auth/email/verify')
      .send({ email: 'sita@village.test', code: sentCode });
    expect(okVerify.status).toBe(200);
    expect(okVerify.body.isEmailVerified).toBe(true);
    expect(okVerify.body.isPhoneVerified).toBe(false);

    // Reusing the same code fails (400)
    const reuse = await request(app)
      .post('/api/v1/auth/email/verify')
      .send({ email: 'sita@village.test', code: sentCode });
    expect(reuse.status).toBe(400);

    // Expired code fails cleanly
    await User.findOneAndUpdate(
      { email: 'sita@village.test' },
      {
        emailVerificationCodeHash: crypto.createHash('sha256').update('654321').digest('hex'),
        emailVerificationExpiresAt: new Date(Date.now() - 60000)
      }
    );
    const expiredVerify = await request(app)
      .post('/api/v1/auth/email/verify')
      .send({ email: 'sita@village.test', code: '654321' });
    expect(expiredVerify.status).toBe(400);

    // Customer cannot access admin endpoints
    const custAdminAttempt = await request(app)
      .get('/api/v1/admin/orders')
      .set('Authorization', `Bearer ${okVerify.body.token}`);
    expect(custAdminAttempt.status).toBe(403);

    // Forgot & Reset Password revokes prior tokens
    let resetCode = '';
    setEmailDispatchOverrideForTests(({ code }) => {
      resetCode = code;
      return { deliveredVia: 'brevo' };
    });
    const forgot = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'sita@village.test' });
    expect(forgot.status).toBe(200);
    expect(resetCode).toMatch(/^\d{6}$/);

    const reset = await request(app)
      .post('/api/v1/auth/password/reset')
      .send({ email: 'sita@village.test', code: resetCode, newPassword: 'SitaNewPass#2026' });
    expect(reset.status).toBe(200);

    // Old JWT is now revoked (401)
    const oldSessionCheck = await request(app)
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${initialToken}`);
    expect(oldSessionCheck.status).toBe(401);

    // Reusing reset code fails
    const reuseReset = await request(app)
      .post('/api/v1/auth/password/reset')
      .send({ email: 'sita@village.test', code: resetCode, newPassword: 'AnotherPass#2026' });
    expect(reuseReset.status).toBe(400);

    // Explicit logout revokes current session
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sita@village.test', password: 'SitaNewPass#2026' });
    expect(newLogin.status).toBe(200);
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${newLogin.body.token}`);
    expect(logoutRes.status).toBe(200);
    const afterLogout = await request(app)
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${newLogin.body.token}`);
    expect(afterLogout.status).toBe(401);
  });

  it('3. Validates Google ID token claims, defeats pre-hijacking account takeover, and keeps phone unverified', async () => {
    // Unverified Google email rejected (403)
    setGoogleVerifierForTests(() => ({
      sub: 'g_unverified_1',
      email: 'unverified@gmail.com',
      email_verified: false,
      iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600
    }));
    const unv = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_mock_unverified_1234567890' });
    expect(unv.status).toBe(403);

    // Expired Google token rejected (401)
    setGoogleVerifierForTests(() => ({
      sub: 'g_exp_1',
      email: 'expired@gmail.com',
      email_verified: true,
      iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) - 60
    }));
    const exp = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_mock_expired_1234567890' });
    expect(exp.status).toBe(401);

    // Pre-hijacking scenario: Attacker pre-registers victim's email WITHOUT verifying it
    setEmailDispatchOverrideForTests(() => ({ deliveredVia: 'brevo' }));
    const attackerReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'PreHijack', email: 'mohan.real@gmail.com', password: 'AttackerPassword#1' });
    expect(attackerReg.status).toBe(201);
    const attackerJwt = attackerReg.body.token;

    // Victim signs in via Google with cryptographically verified email
    setGoogleVerifierForTests(() => ({
      sub: 'google_sub_mohan_123',
      email: 'mohan.real@gmail.com',
      name: 'Mohan Real',
      email_verified: true,
      iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600
    }));
    const googleOk = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_valid_mohan_1234567890' });
    expect(googleOk.status).toBe(200);
    expect(googleOk.body.isEmailVerified).toBe(true);
    expect(googleOk.body.isPhoneVerified).toBe(false);

    // Attacker's prior JWT AND attacker's unverified password are both invalidated!
    const attackerJwtAttempt = await request(app)
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${attackerJwt}`);
    expect(attackerJwtAttempt.status).toBe(401);

    const attackerLoginAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'mohan.real@gmail.com', password: 'AttackerPassword#1' });
    expect(attackerLoginAttempt.status).toBe(401);

    // Shopkeeper/admin email blocked from customer Google OAuth
    setGoogleVerifierForTests(() => ({
      sub: 'google_owner_impersonate',
      email: 'owner@khushi.test',
      email_verified: true,
      iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600
    }));
    const ownerGoogle = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_owner_attempt_1234567890' });
    expect(ownerGoogle.status).toBe(403);
  });

  it('4. Blocks fake/unverified/bot orders, prevents duplicates & unpaid spam, enforces approval & expiry stock restore, and supports customer block', async () => {
    setEmailDispatchOverrideForTests(() => ({ deliveredVia: 'brevo' }));
    setTurnstileVerifierForTests(null);

    // Guest browsing works cleanly, guest checkout strictly blocked (401)
    const browse = await request(app).get('/api/v1/products');
    expect(browse.status).toBe(200);
    const guestOrder = await request(app)
      .post('/api/v1/orders')
      .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup' });
    expect(guestOrder.status).toBe(401);

    // Unverified email user blocked from ordering (403 CONTACT_VERIFICATION_REQUIRED)
    const unverifiedReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Unverified Buyer', email: 'unverified.buyer@village.test', password: 'BuyerPass#2026' });
    expect(unverifiedReg.status).toBe(201);
    const unverifiedOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${unverifiedReg.body.token}`)
      .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup' });
    expect(unverifiedOrder.status).toBe(403);
    expect(unverifiedOrder.body.code).toBe('CONTACT_VERIFICATION_REQUIRED');

    // Verified Google/email customer (still isPhoneVerified=false)
    setGoogleVerifierForTests(() => ({
      sub: 'google_sub_verified_buyer',
      email: 'verified.buyer@gmail.com',
      name: 'Verified Buyer',
      email_verified: true,
      iss: 'https://accounts.google.com',
      exp: Math.floor(Date.now() / 1000) + 3600
    }));
    const gBuyer = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_verified_buyer_1234567890' });
    const buyerToken = gBuyer.body.token;
    const buyerId = gBuyer.body._id;

    // Production safety: Web order without Turnstile secret key fails closed (503) in production
    const prevEnv = config.nodeEnv;
    try {
      config.nodeEnv = 'production';
      const noCaptchaProd = await request(app)
        .post('/api/v1/orders')
        .set('Origin', config.customerOrigins[0])
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup', source: 'web' });
      expect(noCaptchaProd.status).toBe(503);
    } finally {
      config.nodeEnv = prevEnv;
    }

    // Turnstile active rejects bad captchaToken (400)
    setTurnstileVerifierForTests(({ token }) => token === 'turnstile_ok');
    const badCaptcha = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup', captchaToken: 'bad' });
    expect(badCaptcha.status).toBe(400);

    // Persistent rate limit enforced cleanly when threshold exceeded
    await RateLimitBucket.deleteMany({ key: /^cust_login/ });
    const rl1 = await request(app)
      .post('/api/v1/auth/login')
      .set('x-test-rate-limit-max', '2')
      .send({ email: 'nonexistent@test.com', password: 'wrong' });
    expect(rl1.status).toBe(401);
    await request(app).post('/api/v1/auth/login').set('x-test-rate-limit-max', '2').send({ email: 'nonexistent@test.com', password: 'wrong' });
    const rlBlocked = await request(app)
      .post('/api/v1/auth/login')
      .set('x-test-rate-limit-max', '2')
      .send({ email: 'nonexistent@test.com', password: 'wrong' });
    expect(rlBlocked.status).toBe(429);

    // Valid order for first-time unverified-mobile buyer -> requires shopkeeper approval!
    const stockBefore = (await Product.findById(productId)).baseInventoryQty;
    const firstOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(firstOrder.status).toBe(201);
    expect(firstOrder.body.requiresShopkeeperApproval).toBe(true);
    expect(firstOrder.body.approvalStatus).toBe('pending_approval');
    expect((await Product.findById(productId)).baseInventoryQty).toBe(stockBefore - 10000);

    // Duplicate order within 3 minutes rejected (409)
    const dupOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(dupOrder.status).toBe(409);

    // Packing blocked until shopkeeper approves
    const packBlocked = await request(app)
      .put(`/api/v1/admin/orders/${firstOrder.body._id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fulfillmentStatus: 'packing' });
    expect(packBlocked.status).toBe(400);

    // Rejecting order restores reserved inventory
    const rejectRes = await request(app)
      .post(`/api/v1/admin/orders/${firstOrder.body._id}/reject`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Unverified customer test rejection' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.approvalStatus).toBe('rejected');
    expect((await Product.findById(productId)).baseInventoryQty).toBe(stockBefore);

    // Place another order -> verify automatic expiry sweep restores inventory
    const secondOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 2 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(secondOrder.status).toBe(201);
    expect((await Product.findById(productId)).baseInventoryQty).toBe(stockBefore - 20000);

    await Order.findByIdAndUpdate(secondOrder.body._id, { expiresAt: new Date(Date.now() - 60000) });
    const sweep = await releaseExpiredOrders();
    expect(sweep.releasedCount).toBe(1);
    expect((await Product.findById(productId)).baseInventoryQty).toBe(stockBefore);

    // Excessive unpaid orders cap (max 2 unpaid) + legitimate approve -> pickup handover!
    const thirdOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 3 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(thirdOrder.status).toBe(201);

    const fourthOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 4 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(fourthOrder.status).toBe(201);

    const fifthUnpaidBlocked = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderItems: [{ product: productId, quantity: 5 }], fulfillmentType: 'pickup', captchaToken: 'turnstile_ok' });
    expect(fifthUnpaidBlocked.status).toBe(429);

    // Owner approves thirdOrder -> ready_for_pickup -> verify pickup OTP -> completed!
    const approveRes = await request(app)
      .post(`/api/v1/admin/orders/${thirdOrder.body._id}/approve`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ note: 'Called customer and verified' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.approvalStatus).toBe('approved');

    const readyRes = await request(app)
      .put(`/api/v1/admin/orders/${thirdOrder.body._id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fulfillmentStatus: 'ready_for_pickup', bagNumber: 'B-1' });
    expect(readyRes.status).toBe(200);

    const handoverRes = await request(app)
      .post(`/api/v1/admin/orders/${thirdOrder.body._id}/verify-pickup`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ otp: thirdOrder.body.pickupDetails.pickupOtp, markStorePaymentCollected: true });
    expect(handoverRes.status).toBe(200);
    expect(handoverRes.body.paymentStatus).toBe('paid');

    // Blocking abusive customer revokes JWT immediately
    const blockRes = await request(app)
      .post(`/api/v1/admin/customers/${buyerId}/block`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ blocked: true, reason: 'Fake orders abuse' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.isBlocked).toBe(true);

    const blockedSession = await request(app)
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(blockedSession.status).toBe(403);

    // Unblock restores customer status cleanly (old token stays revoked via tokenVersion)
    const unblockRes = await request(app)
      .post(`/api/v1/admin/customers/${buyerId}/block`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ blocked: false });
    expect(unblockRes.status).toBe(200);
    expect(unblockRes.body.isBlocked).toBe(false);

    const oldTokenStillRevoked = await request(app)
      .get('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(oldTokenStillRevoked.status).toBe(401);
  }, 15000);

  it('5. Rejects spoofed X-Khushi-App-Client mobile headers and enforces single-use cryptographic challenges', async () => {
    setTurnstileVerifierForTests(null);
    const prevEnv = config.nodeEnv;
    config.nodeEnv = 'production';
    try {
      // Spoofed static header without cryptographic challenge MUST fail closed with 403
      const spoofedReg = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Khushi-App-Client', 'com.khushikirana.customer')
        .send({
          name: 'Spoof Bot',
          email: 'spoof.bot@example.com',
          password: 'Password#1234',
          source: 'mobile'
        });
      expect(spoofedReg.status).toBe(403);

      // Browser Origin cannot request a mobile challenge (403)
      const webOriginChallenge = await request(app)
        .post('/api/v1/auth/client-challenge')
        .set('Origin', config.customerOrigins[0])
        .send({ action: 'checkout' });
      expect(webOriginChallenge.status).toBe(403);

      // Genuine mobile challenge issued for 'checkout'
      const chalRes = await request(app)
        .post('/api/v1/auth/client-challenge')
        .send({ action: 'checkout' });
      expect(chalRes.status).toBe(200);
      const { challengeToken, nonce, prefix } = chalRes.body;

      let solution = '0';
      for (let i = 0; i < 200000; i++) {
        const candidate = String(i);
        const h = crypto.createHash('sha256').update(`${nonce}:checkout:${candidate}`).digest('hex');
        if (h.startsWith(prefix || '000')) {
          solution = candidate;
          break;
        }
      }

      // Fresh Google customer creates verified session to test authenticated checkout challenge
      setGoogleVerifierForTests(() => ({
        sub: 'google_sub_mobile_chal',
        email: 'mobile.chal@gmail.com',
        name: 'Mobile Buyer',
        email_verified: true,
        iss: 'https://accounts.google.com',
        exp: Math.floor(Date.now() / 1000) + 3600
      }));
      const gLogin = await request(app).post('/api/v1/auth/google').send({ idToken: 'tok_mobile_chal_1234567890' });
      const mobToken = gLogin.body.token;

      // Action mismatch fails (register endpoint using checkout challenge -> 403)
      const actionMismatch = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Mismatch Test',
          email: 'mismatch@example.com',
          password: 'Password#1234',
          source: 'mobile',
          mobileChallenge: { challengeToken, solution }
        });
      expect(actionMismatch.status).toBe(403);

      // Spoofed header on mobile checkout without challenge fails (403)
      const spoofedOrder = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${mobToken}`)
        .set('X-Khushi-App-Client', 'com.khushikirana.customer')
        .send({ orderItems: [{ product: productId, quantity: 1 }], fulfillmentType: 'pickup', source: 'mobile' });
      expect(spoofedOrder.status).toBe(403);

      // Genuine action-bound solved challenge succeeds (201)
      const validOrder = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${mobToken}`)
        .set('X-Khushi-App-Client', 'com.khushikirana.customer')
        .send({
          orderItems: [{ product: productId, quantity: 1 }],
          fulfillmentType: 'pickup',
          source: 'mobile',
          mobileChallenge: { challengeToken, solution }
        });
      expect(validOrder.status).toBe(201);

      // Replaying same solved challenge fails atomically (403)
      const replayOrder = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${mobToken}`)
        .send({
          orderItems: [{ product: productId, quantity: 2 }],
          fulfillmentType: 'pickup',
          source: 'mobile',
          mobileChallenge: { challengeToken, solution }
        });
      expect(replayOrder.status).toBe(403);
    } finally {
      config.nodeEnv = prevEnv;
    }
  }, 15000);
});
