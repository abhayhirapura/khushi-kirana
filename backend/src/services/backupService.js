import StoreSettings from '../models/StoreSettings.js';
import Product from '../models/Product.js';
import { Supplier } from '../models/Supplier.js';
import { PricingRule } from '../models/Pricing.js';
import { Coupon, Expense } from '../models/Operations.js';
import Order from '../models/Order.js';
import { KhataLedgerEntry } from '../models/Khata.js';

/**
 * Exports full business state snapshot for offline archival and disaster recovery.
 */
export async function buildBackupSnapshot() {
  const [settings, products, suppliers, pricingRules, coupons, orders, expenses, khataLedger] = await Promise.all([
    StoreSettings.find({}).lean(),
    Product.find({}).lean(),
    Supplier.find({}).lean(),
    PricingRule.find({}).lean(),
    Coupon.find({}).lean(),
    Order.find({}).lean(),
    Expense.find({}).lean(),
    KhataLedgerEntry.find({}).lean()
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: '2.1',
    counts: {
      products: products.length,
      suppliers: suppliers.length,
      orders: orders.length,
      expenses: expenses.length,
      khataLedger: khataLedger.length
    },
    data: { settings, products, suppliers, pricingRules, coupons, orders, expenses, khataLedger }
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
    [Supplier, payload.suppliers || []],
    [PricingRule, payload.pricingRules || []],
    [Coupon, payload.coupons || []],
    [Order, payload.orders || []],
    [Expense, payload.expenses || []],
    [KhataLedgerEntry, payload.khataLedger || []]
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
