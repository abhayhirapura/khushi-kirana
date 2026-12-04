import http from 'http';
import fs from 'fs';
import mongoose from 'mongoose';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';
import connectDB from './config/db.js';
import { config, validateProductionConfig } from './config/env.js';
import { openApiSpec } from './config/openapi.js';
import { securityHeaders, noSqlSanitizer, apiRateLimiter } from './middleware/securityMiddleware.js';
import { setSocketIO, registerSseClient } from './services/notificationService.js';
import { scheduleAutomatedBackups } from './services/backupService.js';
import { releaseExpiredOrders } from './controllers/orderController.js';
import StoreSettings from './models/StoreSettings.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import { SEED_CATEGORIES, buildSeedProducts } from './seeds/kiranaCatalogData.js';

const CUSTOMER_APK_URL = 'https://github.com/abhayhirapura/khushi-kirana/releases/download/v2.0.0/khushi-kirana-customer.apk';

import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import posRoutes from './routes/posRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(compression({
    filter(req, res) {
      if (req.path.includes('/events/stream') || req.path.startsWith('/downloads')) return false;
      return compression.filter(req, res);
    }
  }));
  app.use(securityHeaders);

  const allowedOrigins = new Set([...config.customerOrigins, ...config.adminOrigins]);
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.nodeEnv !== 'production' || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin denied: ${origin}`));
    },
    credentials: true
  }));

  app.use(express.json({
    limit: '2mb',
    verify(req, _res, buf) {
      if (req.originalUrl.includes('/webhooks/razorpay')) {
        req.rawBody = buf;
      }
    }
  }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(noSqlSanitizer);
  app.use('/api', apiRateLimiter);

  // Health, App Version & OpenAPI Docs
  const healthHandler = (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    const healthy = config.nodeEnv !== 'production' || dbConnected;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'Khushi Kirana API',
      version: '2.0.0',
      db: dbConnected ? 'connected' : 'disconnected',
      paymentMode: config.paymentMode,
      storage: config.cloudinaryUrl ? 'cloudinary' : (process.env.UPLOAD_DIR ? 'persistent_disk' : 'local'),
      backupDirConfigured: Boolean(process.env.BACKUP_DIR),
      timestamp: new Date().toISOString()
    });
  };
  const versionHandler = (_req, res) => {
    res.json({
      customerVersion: '2.0.0',
      shopkeeperVersion: '2.0.0',
      minSupportedVersion: '2.0.0',
      apkDownloadUrl: config.apkDownloadUrl || CUSTOMER_APK_URL
    });
  };
  app.get('/api/health', healthHandler);
  app.get('/api/v1/health', healthHandler);
  app.get('/api/app/version', versionHandler);
  app.get('/api/v1/app/version', versionHandler);
  app.get('/api/events/stream', (req, res) => registerSseClient(req, res, { role: req.query.role || 'customer', userId: req.query.userId || null }));
  app.get('/api/v1/events/stream', (req, res) => registerSseClient(req, res, { role: req.query.role || 'customer', userId: req.query.userId || null }));
  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));
  app.get('/api/docs', (_req, res) => {
    res.send(`<!doctype html><html><head><title>Khushi Kirana API Docs</title></head><body style="font-family:sans-serif;max-width:900px;margin:2rem auto;padding:1rem"><h1>Khushi Kirana API v2.0</h1><p>OpenAPI JSON: <a href="/api/openapi.json">/api/openapi.json</a></p><pre>${JSON.stringify(openApiSpec.paths, null, 2)}</pre></body></html>`);
  });

  // Mount API routes on both /api/v1 and /api for clean versioning + backwards compatibility
  for (const prefix of ['/api/v1', '/api']) {
    app.use(`${prefix}/auth`, authRoutes);
    app.use(`${prefix}/products`, productRoutes);
    app.use(`${prefix}/cart`, cartRoutes);
    app.use(`${prefix}/wishlist`, wishlistRoutes);
    app.use(`${prefix}/orders`, orderRoutes);
    app.use(`${prefix}/payments`, paymentRoutes);
    app.use(`${prefix}/admin`, adminRoutes);
    app.use(`${prefix}/pos`, posRoutes);
  }

  // Serve self-hosted static assets & compressed WebP product uploads with long cache TTL
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const uploadsRoot = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../public/uploads'));
  app.use('/images', express.static(path.join(__dirname, '../public/images'), { maxAge: '7d' }));
  app.use('/uploads', express.static(uploadsRoot, { maxAge: '7d' }));
  app.get('/downloads', (_req, res) => {
    const customerApkPath = path.resolve(__dirname, '../../artifacts/apk/khushi-kirana-customer.apk');
    const exists = fs.existsSync(customerApkPath);
    if (!exists) return res.redirect(CUSTOMER_APK_URL);
    const mb = exists ? (fs.statSync(customerApkPath).size / (1024 * 1024)).toFixed(1) : '0';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Khushi Kirana Android App</title></head><body style="font-family:sans-serif;max-width:480px;margin:2rem auto;padding:1.25rem;background:#f0fdf4;color:#0f172a"><h1>Khushi Kirana Android App</h1><p>Version 2.0.0 (${mb} MB)</p>${exists ? '<a href="/downloads/khushi-kirana-customer.apk" download="khushi-kirana-customer.apk" style="display:inline-block;padding:14px 20px;background:#15803d;color:#fff;font-weight:800;border-radius:12px;text-decoration:none">Download Customer APK</a>' : '<p>APK build not available yet.</p>'}</body></html>`);
  });

  app.get('/downloads/khushi-kirana-customer.apk', (req, res, next) => {
    const customerApkPath = path.resolve(__dirname, '../../artifacts/apk/khushi-kirana-customer.apk');
    if (!fs.existsSync(customerApkPath)) return next();
    const stat = fs.statSync(customerApkPath);
    req.setTimeout?.(0);
    res.setTimeout?.(0);
    // Avoid noopen / HSTS / no-store issues in Android OEM DownloadManager & browsers
    res.removeHeader('X-Download-Options');
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="khushi-kirana-customer.apk"');
    res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Build-Timestamp', stat.mtime.toISOString());
    return res.sendFile(customerApkPath, {
      cacheControl: false,
      lastModified: true,
      acceptRanges: true
    });
  });

  // Serve customer frontend static assets in production if bundled locally
  if (config.nodeEnv === 'production') {
    const frontendDistPath = path.join(__dirname, '../../frontend/dist');
    if (fs.existsSync(frontendDistPath)) {
      app.use(express.static(frontendDistPath));
      app.get('*', (req, res, next) => {
        if (req.originalUrl.startsWith('/api')) return next();
        res.sendFile(path.join(frontendDistPath, 'index.html'));
      });
    }
  }

  // 404 & Error Handlers
  app.use((req, res, next) => {
    res.status(404);
    next(new Error(`Not Found - ${req.originalUrl}`));
  });

  app.use((err, _req, res, _next) => {
    const statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : (err.statusCode || 500);
    const safeMessage = config.nodeEnv === 'production' && statusCode >= 500
      ? 'Internal server error'
      : (err.message || 'Internal server error');
    res.status(statusCode).json({
      message: safeMessage,
      stack: config.nodeEnv === 'production' ? undefined : err.stack
    });
  });

  return app;
}

const isDirectExecution = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectExecution) {
  if (config.nodeEnv === 'production') {
    const check = validateProductionConfig(process.env);
    if (!check.valid) {
      console.error('[FATAL_PRODUCTION_CONFIG]', check.errors.join(' | '));
      process.exit(1);
    }
  }
  await connectDB();
  try {
    const store = await StoreSettings.getSingleton();
    if (!store.address?.pincode) {
      store.storeName = 'Khushi Kirana';
      store.storeNameHi = 'खुशी किराना';
      store.ownerName = store.ownerName || 'Anil Singh (Annu Heerapura)';
      store.ownerNameHi = store.ownerNameHi || 'अनिल सिंह (अन्नू हीरापुरा)';
      store.phone = store.phone || '+91 9329341756';
      store.whatsappNumber = store.whatsappNumber || '+91 9329341756';
      store.customerSupportPhone = store.customerSupportPhone || '+91 9329341756';
      store.address = {
        street: 'Bhikampura Road, Opposite SBI Bank, Lahar',
        villageOrTown: 'Lahar',
        city: 'Lahar',
        district: 'Bhind',
        state: 'Madhya Pradesh',
        pincode: '477445',
        country: 'India',
        landmark: 'Opposite State Bank of India',
        addressHi: 'भीकमपुरा रोड, भारतीय स्टेट बैंक के सामने, लहार, जिला भिंड, मध्य प्रदेश – 477445',
        googleMapsUrl: ''
      };
      store.openingHours = { openTime: '07:00', closeTime: '21:30', weeklyHoliday: '', weeklyOffDay: '' };
      store.pickupConfig = {
        ...(store.pickupConfig?.toObject?.() ?? store.pickupConfig ?? {}),
        enabled: true,
        expressMinutes: 20,
        instructions: 'भीकमपुरा रोड, भारतीय स्टेट बैंक के सामने, लहार — दुकान पर अपना Pickup OTP या QR कोड दिखाएं।'
      };
      store.deliveryConfig = {
        ...(store.deliveryConfig?.toObject?.() ?? store.deliveryConfig ?? {}),
        enabled: false,
        paused: false,
        serviceablePincodes: ['477445']
      };
      await store.save();
    }
    if ((await Category.countDocuments()) === 0) {
      await Category.insertMany(SEED_CATEGORIES);
    }
    const existingTotal = await Product.countDocuments();
    const existingSeedCount = await Product.countDocuments({ catalogSource: 'seed' });
    if (existingTotal === 0 || (store.inventoryMode === 'demo_preview' && existingSeedCount === 0)) {
      const seedProducts = buildSeedProducts();
      const existingSkus = new Set(
        (await Product.find({ sku: { $in: seedProducts.map((p) => p.sku) } }).select('sku').lean()).map((d) => d.sku)
      );
      const missing = seedProducts.filter((p) => !existingSkus.has(p.sku));
      if (missing.length > 0) {
        await Product.insertMany(missing, { ordered: false });
        console.log(`[CATALOG_SEED_INIT] Safely imported ${missing.length} missing demo catalog products.`);
      }
    }
  } catch (bootErr) {
    console.error('[STORE_INIT_WARN]', bootErr.message);
  }
  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: { origin: [...config.customerOrigins, ...config.adminOrigins], credentials: true }
  });
  setSocketIO(io);

  io.on('connection', (socket) => {
    socket.on('join:user', (userId) => { if (userId) socket.join(`user:${userId}`); });
    socket.on('join:order', (orderId) => { if (orderId) socket.join(`order:${orderId}`); });
    socket.on('join:shopkeeper', () => { socket.join('shopkeeper'); });
    socket.on('join:storefront', () => { socket.join('storefront'); });
  });

  server.listen(config.port, process.env.HOST || '0.0.0.0', () => {
    console.log(`Khushi Kirana API v2 running in ${config.nodeEnv} mode on port ${config.port}`);
    scheduleAutomatedBackups();
    if (config.nodeEnv !== 'test') {
      setInterval(() => {
        releaseExpiredOrders().catch((e) => console.warn('[OrderExpirySweep]', e.message));
      }, 10 * 60 * 1000).unref();
    }
  });
}
