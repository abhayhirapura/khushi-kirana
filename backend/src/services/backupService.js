import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import StoreSettings from '../models/StoreSettings.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { Supplier, SupplierInvoice, PurchaseOrder } from '../models/Supplier.js';
import { PricingRule } from '../models/Pricing.js';
import { Coupon, Expense, PosShift } from '../models/Operations.js';
import { InventoryBatch, StockMovement } from '../models/Inventory.js';
import Order from '../models/Order.js';
import { KhataLedgerEntry } from '../models/Khata.js';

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
    posShifts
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
    PosShift.find({}).lean()
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: '2.2',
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
      posShifts: posShifts.length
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
      posShifts
    }
  };
}

/**
 * Restores a backup snapshot idempotently.
 * Use wipeExisting=true ONLY inside an isolated recovery database or explicit maintenance restore.
 */
export async function restoreBackupSnapshot(snapshot, { wipeExisting = false } = {}) {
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
    [PosShift, payload.posShifts || []]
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

export async function writeBackupSnapshotToDisk({ label = 'manual' } = {}) {
  const dir = getBackupDirectory();
  fs.mkdirSync(dir, { recursive: true });
  const snapshot = await buildBackupSnapshot();
  const safeLabel = String(label).replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `khushi-backup-${safeLabel}-${stamp}.json`;
  const filePath = path.join(dir, filename);
  const content = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(filePath, content, 'utf8');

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
    sizeBytes: Buffer.byteLength(content, 'utf8'),
    createdAt: new Date().toISOString(),
    collections: Object.keys(snapshot.collections || {})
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
