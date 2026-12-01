import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

export function validateProductionConfig(env = process.env) {
  const mode = env.NODE_ENV || 'development';
  const errors = [];
  if (mode === 'production') {
    if (!env.JWT_SECRET || String(env.JWT_SECRET).length < 32 || String(env.JWT_SECRET).includes('CHANGE_ME')) {
      errors.push('JWT_SECRET (strong 32+ char random secret) is required in production.');
    }
    if (!env.MONGODB_URI || /127\.0\.0\.1|localhost/i.test(String(env.MONGODB_URI))) {
      errors.push('Production MONGODB_URI must point to a managed database (not 127.0.0.1 or localhost).');
    }
    if (!env.CUSTOMER_APP_ORIGINS || !env.ADMIN_APP_ORIGINS) {
      errors.push('CUSTOMER_APP_ORIGINS and ADMIN_APP_ORIGINS must be explicitly set in production.');
    } else if (/localhost|127\.0\.0\.1/i.test(`${env.CUSTOMER_APP_ORIGINS},${env.ADMIN_APP_ORIGINS}`)) {
      errors.push('Production CUSTOMER_APP_ORIGINS and ADMIN_APP_ORIGINS must not use localhost/127.0.0.1.');
    }
    if ((env.PAYMENT_MODE || 'live').toLowerCase() === 'live') {
      if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) {
        errors.push('Live PAYMENT_MODE requires RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET.');
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (nodeEnv === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
  }
  // Ephemeral secret per process in non-production when JWT_SECRET is omitted
  jwtSecret = crypto.randomBytes(48).toString('hex');
  if (nodeEnv !== 'test') {
    console.warn('[SECURITY] JWT_SECRET not set in .env; using ephemeral secret for this development session.');
  }
}

const parseOrigins = (raw, defaults) => {
  if (!raw) return defaults;
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
};

export const config = {
  nodeEnv,
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/khushi',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminJwtExpiresIn: process.env.ADMIN_JWT_EXPIRES_IN || '12h',

  customerOrigins: parseOrigins(process.env.CUSTOMER_APP_ORIGINS, [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000'
  ]),
  adminOrigins: parseOrigins(process.env.ADMIN_APP_ORIGINS, [
    'http://localhost:5174',
    'http://127.0.0.1:5174'
  ]),

  // Payment mode: 'test' or 'live'
  paymentMode: (process.env.PAYMENT_MODE || (nodeEnv === 'production' ? 'live' : 'test')).toLowerCase(),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  // AI provider configuration (provider-independent, defaults to deterministic local engine)
  aiProvider: (process.env.AI_PROVIDER || 'deterministic').toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',

  // Admin bootstrap secret for creating the first owner account securely
  adminBootstrapSecret: process.env.ADMIN_BOOTSTRAP_SECRET || '',

  // Upload limits & storage
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB) || 10,
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  apkDownloadUrl: process.env.APK_DOWNLOAD_URL || ''
};
