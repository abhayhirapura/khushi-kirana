import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'phase6_sec_super_secret_jwt_key_at_least_32_characters';
process.env.PAYMENT_MODE = 'test';
process.env.ADMIN_BOOTSTRAP_SECRET = 'phase6_bootstrap_secret';

const { createApp } = await import('../src/server.js');
const { parseCloudinaryUrl, processAndStoreProductImage } = await import('../src/services/mediaService.js');
const { config } = await import('../src/config/env.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { buildSeedProducts } = await import('../src/seeds/kiranaCatalogData.js');
const { setEmailDispatchOverrideForTests } = await import('../src/services/emailProviderAdapter.js');
const { setTurnstileVerifierForTests } = await import('../src/services/captchaService.js');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/khushi_phase6_qa';
const app = createApp();

let tokenA = '';
let tokenB = '';
let addrAId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();

  const reqA = await request(app).post('/api/auth/otp/request').send({ phone: '9826111111', name: 'Customer A' });
  const verA = await request(app).post('/api/auth/otp/verify').send({ phone: '9826111111', otp: reqA.body.testOtp, name: 'Customer A' });
  tokenA = verA.body.token;

  const addRes = await request(app)
    .post('/api/auth/addresses')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      label: 'Home',
      recipientName: 'Customer A',
      phone: '9826111111',
      village: 'Pipaliya',
      district: 'Bhopal',
      state: 'Madhya Pradesh',
      zipCode: '463106'
    });
  addrAId = addRes.body[0]._id;

  const reqB = await request(app).post('/api/auth/otp/request').send({ phone: '9826222222', name: 'Customer B' });
  const verB = await request(app).post('/api/auth/otp/verify').send({ phone: '9826222222', otp: reqB.body.testOtp, name: 'Customer B' });
  tokenB = verB.body.token;
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

describe('Phase 6 Production Security, Privacy, Media Persistence & Guardrail Verification', () => {
  it('1. Enforces cross-customer address privacy and blocks unauthorized access', async () => {
    const profB = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(profB.status).toBe(200);
    expect(profB.body.addresses.length).toBe(0);

    // Customer B attempts to edit/delete/set-default Customer A address -> 404 (not owned)
    const editAttempt = await request(app)
      .put(`/api/auth/addresses/${addrAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ landmark: 'Hijacked' });
    expect(editAttempt.status).toBe(404);

    const delAttempt = await request(app)
      .delete(`/api/auth/addresses/${addrAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delAttempt.status).toBe(404);

    const defAttempt = await request(app)
      .patch(`/api/auth/addresses/${addrAId}/default`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(defAttempt.status).toBe(404);
  });

  it('2. Parses Cloudinary URL cleanly and compresses images to WebP with local/persistent fallback', async () => {
    const parsed = parseCloudinaryUrl('cloudinary://123456:secKeyAbc@khushicloud');
    expect(parsed).toEqual({ apiKey: '123456', apiSecret: 'secKeyAbc', cloudName: 'khushicloud' });
    expect(parseCloudinaryUrl('invalid-url')).toBeNull();

    const rawImg = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 16, g: 185, b: 129 } }
    }).png().toBuffer();

    const stored = await processAndStoreProductImage(rawImg);
    expect(stored.format).toBe('webp');
    expect(stored.url).toMatch(/^\/uploads\/products\/.+\.webp$/);
    expect(stored.thumbUrl).toMatch(/^\/uploads\/products\/.+-thumb\.webp$/);
    expect(['local', 'persistent_disk']).toContain(stored.storageProvider);
  });

  it('3. Blocks demo account seeding in NODE_ENV=production and masks 500 error stacks in production', async () => {
    // Verify seeder refuses --with-demo-accounts in production
    let seederRejected = false;
    try {
      await execFileAsync('node', ['src/seeder.js', '--with-demo-accounts'], {
        cwd: new URL('..', import.meta.url).pathname,
        env: { ...process.env, NODE_ENV: 'production', JWT_SECRET: 'prod_dummy_32_char_secret_key_check', MONGODB_URI: TEST_DB_URI }
      });
    } catch (err) {
      seederRejected = err.code !== 0;
    }
    expect(seederRejected).toBe(true);

    // Verify CORS & error stack masking in production mode
    const prevEnv = config.nodeEnv;
    try {
      config.nodeEnv = 'production';
      const corsBlocked = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil-phishing-site.example');
      expect(corsBlocked.status).toBe(500);
      expect(corsBlocked.body.stack).toBeUndefined();
      expect(corsBlocked.body.message).toBe('Internal server error');

      const allowed = await request(app)
        .get('/api/health')
        .set('Origin', config.customerOrigins[0]);
      expect(allowed.status).toBe(200);
      expect(allowed.headers['access-control-allow-origin']).toBe(config.customerOrigins[0]);
    } finally {
      config.nodeEnv = prevEnv;
    }
  });

  it('4. Blocks OTP_PROVIDER=dev and disabled SMS OTPs in production while keeping password auth working', async () => {
    const prevEnv = config.nodeEnv;
    const prevOtpProvider = process.env.OTP_PROVIDER;
    try {
      config.nodeEnv = 'production';

      // Create an owner account with password & manual otpHash to ensure OTP cannot be redeemed
      const ownerRes = await request(app)
        .post('/api/v1/admin/auth/bootstrap-owner')
        .set('Origin', config.adminOrigins[0])
        .set('x-admin-bootstrap-secret', 'phase6_bootstrap_secret')
        .send({ name: 'Prod Owner', email: 'prodowner@khushi.test', phone: '9826333333', password: 'OwnerProd#2026' });
      expect(ownerRes.status).toBe(201);

      const knownOtp = '123456';
      await User.findByIdAndUpdate(ownerRes.body._id, {
        otpHash: crypto.createHash('sha256').update(knownOtp).digest('hex'),
        otpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        otpAttempts: 0
      });

      for (const mode of ['dev', 'disabled']) {
        process.env.OTP_PROVIDER = mode;

        const reqRes = await request(app)
          .post('/api/v1/auth/otp/request')
          .set('Origin', config.customerOrigins[0])
          .send({ phone: '9826444444', name: 'Blocked OTP User' });
        expect(reqRes.status).toBe(503);
        expect(reqRes.body.testOtp).toBeUndefined();
        expect(reqRes.body.devOtp).toBeUndefined();
        expect(await User.findOne({ phone: '9826444444' })).toBeNull();

        const verRes = await request(app)
          .post('/api/v1/auth/otp/verify')
          .set('Origin', config.customerOrigins[0])
          .send({ phone: '9826333333', otp: knownOtp });
        expect(verRes.status).toBe(503);
        expect(verRes.body.token).toBeUndefined();

        const recReqRes = await request(app)
          .post('/api/v1/admin/auth/recovery/request')
          .set('Origin', config.adminOrigins[0])
          .send({ email: 'prodowner@khushi.test' });
        expect(recReqRes.status).toBe(200);
        expect(recReqRes.body.testOtp).toBeUndefined();
        expect(recReqRes.body.devOtp).toBeUndefined();

        const recConfirmRes = await request(app)
          .post('/api/v1/admin/auth/recovery/confirm')
          .set('Origin', config.adminOrigins[0])
          .send({ email: 'prodowner@khushi.test', otp: knownOtp, newPassword: 'HijackedPassword#1' });
        expect(recConfirmRes.status).toBe(401);
      }

      // Password registration without password fails when SMS OTP is disabled
      const noPassReg = await request(app)
        .post('/api/v1/auth/register')
        .set('Origin', config.customerOrigins[0])
        .send({ name: 'No Pass User', phone: '9826555555' });
      expect(noPassReg.status).toBe(400);

      // Secure email registration with Turnstile + Brevo email verification (never leaks code in production)
      let capturedCode = '';
      setTurnstileVerifierForTests(({ token }) => token === 'valid_turnstile_tok');
      setEmailDispatchOverrideForTests(({ code }) => {
        capturedCode = code;
        return { deliveredVia: 'brevo' };
      });
      process.env.BREVO_API_KEY = 'xkeysib_test_dummy';
      process.env.EMAIL_FROM = 'noreply@khushikirana.test';

      const passReg = await request(app)
        .post('/api/v1/auth/register')
        .set('Origin', config.customerOrigins[0])
        .send({ name: 'Prod Buyer', email: 'prodbuyer@khushi.test', password: 'BuyerPass#2026', captchaToken: 'valid_turnstile_tok' });
      expect(passReg.status).toBe(201);
      expect(passReg.body.token).toBeTruthy();
      expect(passReg.body.isEmailVerified).toBe(false);
      expect(passReg.body.testEmailCode).toBeUndefined();
      expect(passReg.body.devEmailCode).toBeUndefined();
      expect(capturedCode).toMatch(/^\d{6}$/);

      const verifyEmailRes = await request(app)
        .post('/api/v1/auth/email/verify')
        .set('Origin', config.customerOrigins[0])
        .send({ email: 'prodbuyer@khushi.test', code: capturedCode });
      expect(verifyEmailRes.status).toBe(200);
      expect(verifyEmailRes.body.isEmailVerified).toBe(true);
      expect(verifyEmailRes.body.isPhoneVerified).toBe(false);

      const passLogin = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', config.customerOrigins[0])
        .send({ email: 'prodbuyer@khushi.test', password: 'BuyerPass#2026' });
      expect(passLogin.status).toBe(200);
      expect(passLogin.body.token).toBeTruthy();

      // Demo catalog sample item must block real order creation in production
      const demoItem = await Product.create({ ...buildSeedProducts()[0], sku: 'KK-PROD-DEMO-GUARD' });
      const demoVal = await request(app)
        .post('/api/v1/orders/validate-cart')
        .set('Origin', config.customerOrigins[0])
        .send({ fulfillmentType: 'pickup', items: [{ product: demoItem._id, quantity: 1 }] });
      expect(demoVal.status).toBe(200);
      expect(demoVal.body.valid).toBe(false);

      const demoOrd = await request(app)
        .post('/api/v1/orders')
        .set('Origin', config.customerOrigins[0])
        .set('Authorization', `Bearer ${passLogin.body.token}`)
        .send({ fulfillmentType: 'pickup', paymentMethod: 'pay_at_store', captchaToken: 'valid_turnstile_tok', orderItems: [{ product: demoItem._id, quantity: 1 }] });
      expect(demoOrd.status).toBe(400);
      expect(demoOrd.body.code).toBe('UNVERIFIED_DEMO_INVENTORY');
    } finally {
      config.nodeEnv = prevEnv;
      setTurnstileVerifierForTests(null);
      setEmailDispatchOverrideForTests(null);
      delete process.env.BREVO_API_KEY;
      delete process.env.EMAIL_FROM;
      if (prevOtpProvider === undefined) delete process.env.OTP_PROVIDER;
      else process.env.OTP_PROVIDER = prevOtpProvider;
    }
  });
});
