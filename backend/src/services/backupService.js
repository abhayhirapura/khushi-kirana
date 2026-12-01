import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import StoreSettings from '../models/StoreSettings.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { Supplier, SupplierInvoice, PurchaseOrder } from '../models/Supplier.js';
import { PricingRule } from '../models/Pricing.js';
import { Coupon, Expense, PosShift, AuditLog } from '../models/Operations.js';
import { InventoryBatch, StockMovement } from '../models/Inventory.js';
import { PaymentTransaction, Refund, WebhookEvent } from '../models/Payment.js';
import Order from '../models/Order.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { parseCloudinaryUrl } from './mediaService.js';

/**
 * Exports full business state snapshot for offline archival and disaster recovery.
 */
export async function buildBackupSnapshot() {
  const [
    settings,
    products,
    users,
    suppliers,
    supplierInvoices,
    purchaseOrders,
    pricingRules,
    coupons,
    orders,
    expenses,
    khataLedger,
    inventoryBatches,
    stockMovements,
    posShifts,
    paymentTransactions,
    refunds,
    webhookEvents,
    auditLogs
  ] = await Promise.all([
    StoreSettings.find({}).lean(),
    Product.find({}).lean(),
    User.find({}).select('-otpHash -otpExpiresAt -twoFactorSecret').lean(),
    Supplier.find({}).lean(),
    SupplierInvoice.find({}).lean(),
    PurchaseOrder.find({}).lean(),
    PricingRule.find({}).lean(),
    Coupon.find({}).lean(),
    Order.find({}).lean(),
    Expense.find({}).lean(),
    KhataLedgerEntry.find({}).lean(),
    InventoryBatch.find({}).lean(),
    StockMovement.find({}).lean(),
    PosShift.find({}).lean(),
    PaymentTransaction.find({}).lean(),
    Refund.find({}).lean(),
    WebhookEvent.find({}).sort({ createdAt: -1 }).limit(1000).lean(),
    AuditLog.find({}).sort({ createdAt: -1 }).limit(5000).lean()
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: '2.3',
    counts: {
      products: products.length,
      users: users.length,
      suppliers: suppliers.length,
      supplierInvoices: supplierInvoices.length,
      purchaseOrders: purchaseOrders.length,
      orders: orders.length,
      expenses: expenses.length,
      khataLedger: khataLedger.length,
      inventoryBatches: inventoryBatches.length,
      stockMovements: stockMovements.length,
      posShifts: posShifts.length,
      paymentTransactions: paymentTransactions.length,
      refunds: refunds.length,
      webhookEvents: webhookEvents.length,
      auditLogs: auditLogs.length
    },
    data: {
      settings,
      products,
      users,
      suppliers,
      supplierInvoices,
      purchaseOrders,
      pricingRules,
      coupons,
      orders,
      expenses,
      khataLedger,
      inventoryBatches,
      stockMovements,
      posShifts,
      paymentTransactions,
      refunds,
      webhookEvents,
      auditLogs
    }
  };
}

function getBackupCipherKey() {
  const raw = process.env.BACKUP_ENCRYPTION_KEY || (process.env.NODE_ENV === 'production' ? process.env.JWT_SECRET : '');
  if (!raw) return null;
  return crypto.createHash('sha256').update(String(raw)).digest();
}

export function encryptBackupPayload(snapshotObj) {
  const plaintext = JSON.stringify(snapshotObj);
  const key = getBackupCipherKey();
  if (!key) return { encrypted: false, content: JSON.stringify(snapshotObj, null, 2) };

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    encrypted: true,
    content: JSON.stringify({
      encrypted: true,
      alg: 'aes-256-gcm',
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
      exportedAt: snapshotObj.exportedAt
    })
  };
}

export function unwrapBackupPayload(rawOrObj) {
  const parsed = typeof rawOrObj === 'string' ? JSON.parse(rawOrObj) : rawOrObj;
  if (!parsed?.encrypted) return parsed;

  const key = getBackupCipherKey();
  if (!key) {
    throw Object.assign(new Error('BACKUP_ENCRYPTION_KEY (or production JWT_SECRET) required to decrypt backup'), { statusCode: 400 });
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(parsed.ciphertext, 'base64')),
    decipher.final()
  ]).toString('utf8');
  return JSON.parse(plain);
}

/**
 * Restores a backup snapshot idempotently.
 * Use wipeExisting=true ONLY inside an isolated recovery database or explicit maintenance restore.
 */
export async function restoreBackupSnapshot(inputSnapshot, { wipeExisting = false } = {}) {
  const snapshot = unwrapBackupPayload(inputSnapshot);
  const payload = snapshot?.data;
  if (!payload || typeof payload !== 'object') {
    throw Object.assign(new Error('Invalid backup snapshot format: missing data object'), { statusCode: 400 });
  }

  const collections = [
    [StoreSettings, payload.settings || []],
    [Product, payload.products || []],
    [User, payload.users || []],
    [Supplier, payload.suppliers || []],
    [SupplierInvoice, payload.supplierInvoices || []],
    [PurchaseOrder, payload.purchaseOrders || []],
    [PricingRule, payload.pricingRules || []],
    [Coupon, payload.coupons || []],
    [Order, payload.orders || []],
    [Expense, payload.expenses || []],
    [KhataLedgerEntry, payload.khataLedger || []],
    [InventoryBatch, payload.inventoryBatches || []],
    [StockMovement, payload.stockMovements || []],
    [PosShift, payload.posShifts || []],
    [PaymentTransaction, payload.paymentTransactions || []],
    [Refund, payload.refunds || []],
    [WebhookEvent, payload.webhookEvents || []],
    [AuditLog, payload.auditLogs || []]
  ];

  if (wipeExisting) {
    await Promise.all(collections.map(([Model]) => Model.deleteMany({})));
  }

  const restoredCounts = {};
  for (const [Model, docs] of collections) {
    let inserted = 0;
    for (const doc of docs) {
      if (!doc || !doc._id) continue;
      await Model.updateOne({ _id: doc._id }, { $set: doc }, { upsert: true });
      inserted += 1;
    }
    restoredCounts[Model.modelName] = inserted;
  }

  return {
    restoredAt: new Date().toISOString(),
    wipeExisting: Boolean(wipeExisting),
    restoredCounts
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getBackupDirectory() {
  return process.env.BACKUP_DIR
    ? path.resolve(process.env.BACKUP_DIR)
    : path.resolve(__dirname, '../../backups');
}

export async function uploadOffsiteBackup(filename, content) {
  const destinations = [];

  // 1. Free authenticated Cloudinary Raw backup (zero credit card required)
  const cloudCreds = parseCloudinaryUrl();
  if (cloudCreds) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'khushi-kirana/backups';
      const publicId = filename.replace(/\.json$/, '');
      const signString = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}&type=authenticated${cloudCreds.apiSecret}`;
      const signature = crypto.createHash('sha1').update(signString).digest('hex');

      const form = new FormData();
      form.append('file', new Blob([content], { type: 'application/json' }), filename);
      form.append('api_key', cloudCreds.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('folder', folder);
      form.append('public_id', publicId);
      form.append('type', 'authenticated');
      form.append('signature', signature);

      const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudCreds.cloudName}/raw/upload`, {
        method: 'POST',
        body: form
      });
      if (resp.ok) destinations.push('cloudinary_authenticated_raw');
    } catch (err) {
      console.warn('[OffsiteBackup:Cloudinary]', err.message);
    }
  }

  // 2. Optional Private GitHub Repository Backup (zero credit card required)
  const ghRepo = process.env.BACKUP_GITHUB_REPO;
  const ghToken = process.env.BACKUP_GITHUB_TOKEN;
  if (ghRepo && ghToken) {
    try {
      const url = `https://api.github.com/repos/${ghRepo}/contents/backups/${filename}`;
      const resp = await fetch(url, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: `Automated DB backup ${filename}`,
          content: Buffer.from(content, 'utf8').toString('base64')
        })
      });
      if (resp.ok) destinations.push('github_private_repo');
    } catch (err) {
      console.warn('[OffsiteBackup:GitHub]', err.message);
    }
  }

  return destinations;
}

export async function writeBackupSnapshotToDisk({ label = 'manual' } = {}) {
  const dir = getBackupDirectory();
  fs.mkdirSync(dir, { recursive: true });
  const snapshot = await buildBackupSnapshot();
  const safeLabel = String(label).replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `khushi-backup-${safeLabel}-${stamp}.json`;
  const filePath = path.join(dir, filename);
  const rawContent = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(filePath, rawContent, 'utf8');

  const offsite = process.env.NODE_ENV === 'test'
    ? []
    : await uploadOffsiteBackup(filename, encryptBackupPayload(snapshot).content);

  // Prune old snapshots beyond 30 files
  const entries = fs.readdirSync(dir)
    .filter((f) => f.startsWith('khushi-backup-') && f.endsWith('.json'))
    .sort()
    .reverse();
  for (const stale of entries.slice(30)) {
    try { fs.unlinkSync(path.join(dir, stale)); } catch {}
  }

  return {
    filename,
    filePath,
    sizeBytes: Buffer.byteLength(rawContent, 'utf8'),
    createdAt: new Date().toISOString(),
    collections: Object.keys(snapshot.data || {}),
    offsiteDestinations: offsite
  };
}

export function listBackupSnapshots() {
  const dir = getBackupDirectory();
  if (!fs.existsSync(dir)) return { directory: dir, snapshots: [] };
  const snapshots = fs.readdirSync(dir)
    .filter((f) => f.startsWith('khushi-backup-') && f.endsWith('.json'))
    .map((filename) => {
      const st = fs.statSync(path.join(dir, filename));
      return {
        filename,
        sizeBytes: st.size,
        createdAt: st.mtime.toISOString()
      };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { directory: dir, snapshots };
}

let backupIntervalHandle = null;
export function scheduleAutomatedBackups() {
  if (process.env.NODE_ENV === 'test' || backupIntervalHandle) return null;
  const intervalMs = Math.max(60 * 60 * 1000, Number(process.env.BACKUP_INTERVAL_MS) || 24 * 60 * 60 * 1000);
  // Write startup backup shortly after boot if none exists today, then on interval
  setTimeout(async () => {
    try {
      const { snapshots } = listBackupSnapshots();
      const today = new Date().toISOString().slice(0, 10);
      if (!snapshots.some((s) => s.createdAt.startsWith(today))) {
        await writeBackupSnapshotToDisk({ label: 'auto' });
      }
    } catch (err) {
      console.error('[BackupScheduler] Startup check failed:', err.message);
    }
  }, 15000).unref();

  backupIntervalHandle = setInterval(async () => {
    try {
      await writeBackupSnapshotToDisk({ label: 'auto' });
    } catch (err) {
      console.error('[BackupScheduler] Interval backup failed:', err.message);
    }
  }, intervalMs);
  backupIntervalHandle.unref();
  return backupIntervalHandle;
}
