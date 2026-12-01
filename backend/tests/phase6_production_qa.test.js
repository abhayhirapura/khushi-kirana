import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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
});
