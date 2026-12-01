import Order from '../models/Order.js';
import User, { ALL_ROLES } from '../models/User.js';
import Product from '../models/Product.js';
import StoreSettings from '../models/StoreSettings.js';
import { PricingRule, PriceHistory } from '../models/Pricing.js';
import { AuditLog, Coupon, Expense, ProductRequest } from '../models/Operations.js';
import { StockMovement } from '../models/Inventory.js';
import { Supplier, SupplierInvoice } from '../models/Supplier.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { getInventoryAnalytics, restoreInventory, atomicDeductInventory } from '../services/inventoryService.js';
import { approvePendingPriceChange, rollbackPriceChange } from '../services/pricingEngineService.js';
import { recordAudit } from '../services/auditService.js';
import { emitRealtimeEvent } from '../services/notificationService.js';

export const getAdminDashboardStats = async (_req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalCustomers,
      totalProducts,
      totalOrders,
      pendingPickupCount,
      packingCount,
      readyPickupCount,
      pendingInvoicesCount,
      pendingPriceApprovalsCount,
      todayOrders,
      allNonCancelledOrders,
      inventoryAnalytics,
      settings
    ] = await Promise.all([
      User.countDocuments({ role: { $in: ['customer', 'user'] } }),
      Product.countDocuments({ isArchived: { $ne: true } }),
      Order.countDocuments({}),
      Order.countDocuments({ fulfillmentType: 'pickup', fulfillmentStatus: { $in: ['placed', 'confirmed'] } }),
      Order.countDocuments({ fulfillmentStatus: 'packing' }),
      Order.countDocuments({ fulfillmentStatus: 'ready_for_pickup' }),
      SupplierInvoice.countDocuments({ status: 'pending_review' }),
      PriceHistory.countDocuments({ status: 'pending_approval' }),
      Order.find({ createdAt: { $gte: todayStart }, fulfillmentStatus: { $ne: 'cancelled' } }).lean(),
      Order.find({ fulfillmentStatus: { $ne: 'cancelled' } }).lean(),
      getInventoryAnalytics(),
      StoreSettings.getSingleton()
    ]);

    const todaySalesPaise = todayOrders.reduce((s, o) => s + (o.pricing?.totalPayablePaise || 0), 0);
    const totalRevenuePaise = allNonCancelledOrders.reduce((s, o) => s + (o.pricing?.totalPayablePaise || 0), 0);

    const khataDebtors = await User.find({ khataBalancePaise: { $gt: 0 } }).select('khataBalancePaise');
    const totalKhataOutstandingPaise = khataDebtors.reduce((s, u) => s + u.khataBalancePaise, 0);

    res.json({
      cards: {
        todaySalesPaise,
        todayOrdersCount: todayOrders.length,
        totalRevenuePaise,
        totalOrders,
        totalCustomers,
        totalProducts,
        pendingPickupCount,
        packingCount,
        readyPickupCount,
        lowStockCount: inventoryAnalytics.lowStockCount,
        outOfStockCount: inventoryAnalytics.outOfStockCount,
        pendingInvoicesCount,
        pendingPriceApprovalsCount,
        totalKhataOutstandingPaise,
        inventoryValuationPaise: inventoryAnalytics.totalValuationPaise
      },
      deliveryEnabled: Boolean(settings.deliveryConfig?.enabled && !settings.deliveryConfig?.paused),
      storeSettings: settings
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStoreSettings = async (_req, res) => {
  const settings = await StoreSettings.getSingleton();
  res.json(settings);
};

export const updateStoreSettings = async (req, res) => {
  const settings = await StoreSettings.getSingleton();
  const prev = settings.toObject();
  const updatable = ['storeName', 'ownerName', 'phone', 'whatsappNumber', 'customerSupportPhone', 'email', 'gstin', 'address', 'openingHours', 'holidays', 'isTemporarilyPaused', 'pauseReason', 'pickupConfig', 'deliveryConfig', 'autoPilotConfig', 'loyaltyConfig', 'apkDownloadUrl'];

  for (const field of ['phone', 'whatsappNumber', 'customerSupportPhone']) {
    if (req.body[field] !== undefined && String(req.body[field]).trim() !== '') {
      const digits = String(req.body[field]).replace(/\D/g, '');
      if (digits.length < 10) {
        return res.status(400).json({ message: `Invalid phone number for ${field}` });
      }
    }
  }
  if (req.body.address?.googleMapsUrl && !/^https?:\/\//i.test(String(req.body.address.googleMapsUrl))) {
    return res.status(400).json({ message: 'Google Maps URL must start with http:// or https://' });
  }

  for (const key of updatable) {
    if (req.body[key] !== undefined) {
      if (typeof req.body[key] === 'object' && !Array.isArray(req.body[key]) && settings[key]) {
        settings[key] = { ...settings[key].toObject?.() ?? settings[key], ...req.body[key] };
      } else {
        settings[key] = req.body[key];
      }
    }
  }
  await settings.save();
  emitRealtimeEvent('storefront', 'store:config', {
    phone: settings.phone,
    whatsappNumber: settings.whatsappNumber,
    customerSupportPhone: settings.customerSupportPhone,
    address: settings.address,
    openingHours: settings.openingHours,
    pickupConfig: settings.pickupConfig,
    deliveryEnabled: Boolean(settings.deliveryConfig?.enabled && !settings.deliveryConfig?.paused),
    isTemporarilyPaused: Boolean(settings.isTemporarilyPaused)
  });
  await recordAudit({ actor: req.user, action: 'store_settings_updated', entityType: 'StoreSettings', entityId: settings._id, before: prev.deliveryConfig, after: settings.deliveryConfig, req });
  res.json(settings);
};

export const toggleDeliveryInstant = async (req, res) => {
  const settings = await StoreSettings.getSingleton();
  const enabled = Boolean(req.body.enabled);
  settings.deliveryConfig.enabled = enabled;
  if (enabled) settings.deliveryConfig.paused = false;
  await settings.save();

  emitRealtimeEvent('storefront', 'store:config', {
    deliveryEnabled: Boolean(settings.deliveryConfig?.enabled && !settings.deliveryConfig?.paused)
  });
  await recordAudit({
    actor: req.user,
    action: enabled ? 'delivery_enabled' : 'delivery_disabled',
    entityType: 'StoreSettings',
    entityId: settings._id,
    req
  });
  res.json({ enabled: settings.deliveryConfig.enabled, deliveryConfig: settings.deliveryConfig });
};

// ─── CUSTOMER CRM & STAFF RBAC ───────────────────────────────────────────────

export const adminSearchCustomers = async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = { role: { $in: ['customer', 'user'] } };
  if (q) {
    // Check if q matches an orderNumber
    const orderMatch = await Order.findOne({ orderNumber: q.toUpperCase() }).select('customer');
    if (orderMatch?.customer) {
      filter._id = orderMatch.customer;
    } else {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { customerCode: rx }, { email: rx }];
    }
  }

  const customers = await User.find(filter).select('-password -otpHash -twoFactorSecret').sort({ createdAt: -1 }).limit(100).lean();
  const enriched = await Promise.all(
    customers.map(async (c) => {
      const orders = await Order.find({ customer: c._id }).select('pricing.totalPayablePaise fulfillmentStatus createdAt').lean();
      const validOrders = orders.filter((o) => o.fulfillmentStatus !== 'cancelled');
      const totalSpendPaise = validOrders.reduce((s, o) => s + (o.pricing?.totalPayablePaise || 0), 0);
      return {
        ...c,
        totalOrders: orders.length,
        cancelledOrders: orders.length - validOrders.length,
        totalSpendPaise,
        avgOrderValuePaise: validOrders.length ? Math.round(totalSpendPaise / validOrders.length) : 0,
        lastPurchaseDate: orders[0]?.createdAt || null
      };
    })
  );
  res.json(enriched);
};

export const adminGetCustomerDetail = async (req, res) => {
  const customer = await User.findById(req.params.id).select('-password -otpHash -twoFactorSecret').lean();
  if (!customer) return res.status(404).json({ message: 'Customer not found' });

  const [orders, khataLedger] = await Promise.all([
    Order.find({ customer: customer._id }).sort({ createdAt: -1 }),
    KhataLedgerEntry.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(50)
  ]);

  res.json({ customer, orders, khataLedger });
};

export const adminUpdateCustomerCrm = async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) return res.status(404).json({ message: 'Customer not found' });

  const before = { khataApproved: customer.khataApproved, khataCreditLimitPaise: customer.khataCreditLimitPaise };
  if (req.body.khataApproved !== undefined) customer.khataApproved = Boolean(req.body.khataApproved);
  if (req.body.khataCreditLimitPaise !== undefined) customer.khataCreditLimitPaise = Math.max(0, Number(req.body.khataCreditLimitPaise));
  if (req.body.internalNotes !== undefined) customer.internalNotes = req.body.internalNotes;
  if (req.body.loyaltyPoints !== undefined) customer.loyaltyPoints = Math.max(0, Number(req.body.loyaltyPoints));
  await customer.save();

  await recordAudit({ actor: req.user, action: 'customer_crm_updated', entityType: 'User', entityId: customer._id, before, after: req.body, req });
  res.json(customer);
};

export const adminListStaff = async (_req, res) => {
  const staff = await User.find({ role: { $ne: 'customer' } }).select('-password -otpHash -twoFactorSecret').sort({ createdAt: -1 });
  res.json(staff);
};

export const adminCreateStaff = async (req, res) => {
  const { name, email, phone, password, role } = req.body;
  if (!ALL_ROLES.includes(role) || role === 'customer' || role === 'user') {
    return res.status(400).json({ message: 'Valid staff/delivery role required' });
  }
  const user = await User.create({ name, email, phone, password, role, isPhoneVerified: true });
  await recordAudit({ actor: req.user, action: 'staff_created', entityType: 'User', entityId: user._id, after: { role }, req });
  res.status(201).json({ _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role });
};

export const adminUpdateStaffRole = async (req, res) => {
  const { role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (role && ALL_ROLES.includes(role)) user.role = role;
  if (isActive !== undefined) {
    user.isActive = Boolean(isActive);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  await user.save();
  await recordAudit({ actor: req.user, action: 'staff_updated', entityType: 'User', entityId: user._id, after: { role: user.role, isActive: user.isActive }, req });
  res.json(user);
};

// ─── PRICING RULES, PRICE HISTORY & INVENTORY ADJUSTMENTS ────────────────────

export const adminGetPricingRules = async (_req, res) => {
  res.json(await PricingRule.find({}).sort({ priority: -1 }));
};

export const adminCreatePricingRule = async (req, res) => {
  const rule = await PricingRule.create(req.body);
  await recordAudit({ actor: req.user, action: 'pricing_rule_created', entityType: 'PricingRule', entityId: rule._id, req });
  res.status(201).json(rule);
};

export const adminGetPriceHistory = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const list = await PriceHistory.find(filter).populate('product', 'name category sellingPricePaise').sort({ createdAt: -1 }).limit(100);
  res.json(list);
};

export const adminApprovePriceHistory = async (req, res) => {
  const result = await approvePendingPriceChange(req.params.id, req.user._id);
  res.json(result);
};

export const adminRollbackPriceHistory = async (req, res) => {
  const result = await rollbackPriceChange(req.params.id, req.user._id);
  res.json(result);
};

export const adminInventoryAnalytics = async (_req, res) => {
  res.json(await getInventoryAnalytics());
};

export const adminAdjustStock = async (req, res) => {
  const { productId, type, baseQty, note } = req.body;
  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  const qty = Math.round(Number(baseQty));
  const prev = product.baseInventoryQty;
  if (['damage', 'wastage', 'return_supplier'].includes(type)) {
    await atomicDeductInventory([{ product: product._id, totalBaseQty: Math.abs(qty) }], {
      movementType: type,
      referenceType: 'Manual',
      performedBy: req.user._id
    });
  } else if (type === 'reconciliation') {
    product.baseInventoryQty = Math.max(0, qty);
    await product.save();
    await StockMovement.create({
      product: product._id,
      type: 'reconciliation',
      deltaBaseQty: product.baseInventoryQty - prev,
      previousBaseQty: prev,
      newBaseQty: product.baseInventoryQty,
      note: note || 'Physical stock count reconciliation',
      performedBy: req.user._id
    });
  } else {
    await restoreInventory([{ product: product._id, totalBaseQty: Math.abs(qty) }], {
      movementType: type || 'adjustment',
      referenceType: 'Manual',
      performedBy: req.user._id,
      note
    });
  }

  await recordAudit({ actor: req.user, action: 'inventory_adjusted', entityType: 'Product', entityId: productId, after: { type, qty }, req });
  res.json(await Product.findById(productId));
};

export const adminGetAuditLogs = async (_req, res) => {
  const logs = await AuditLog.find({}).populate('actor', 'name role email').sort({ createdAt: -1 }).limit(150);
  res.json(logs);
};

export const adminManageCoupons = async (req, res) => {
  if (req.method === 'GET') return res.json(await Coupon.find({}).sort({ createdAt: -1 }));
  const coupon = await Coupon.create(req.body);
  res.status(201).json(coupon);
};

export const adminGetProductRequests = async (_req, res) => {
  res.json(await ProductRequest.find({}).sort({ createdAt: -1 }).limit(100));
};

export const adminExportBackup = async (_req, res) => {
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

  res.json({
    exportedAt: new Date().toISOString(),
    version: '2.0',
    counts: {
      products: products.length,
      suppliers: suppliers.length,
      orders: orders.length,
      expenses: expenses.length,
      khataLedger: khataLedger.length
    },
    data: { settings, products, suppliers, pricingRules, coupons, orders, expenses, khataLedger }
  });
};
