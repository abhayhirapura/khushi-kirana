import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';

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
