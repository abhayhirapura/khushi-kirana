import Order from '../models/Order.js';
import User, { ALL_ROLES, ADMIN_ROLES } from '../models/User.js';
import Product from '../models/Product.js';
import StoreSettings from '../models/StoreSettings.js';
import { PricingRule, PriceHistory } from '../models/Pricing.js';
import { AuditLog, Coupon, Expense, ProductRequest } from '../models/Operations.js';
import { StockMovement, InventoryBatch } from '../models/Inventory.js';
import { Supplier, SupplierInvoice } from '../models/Supplier.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { getInventoryAnalytics, restoreInventory, atomicDeductInventory } from '../services/inventoryService.js';
import { approvePendingPriceChange, rollbackPriceChange } from '../services/pricingEngineService.js';
import { recordAudit } from '../services/auditService.js';
import { emitRealtimeEvent } from '../services/notificationService.js';
import {
  buildBackupSnapshot,
  restoreBackupSnapshot,
  writeBackupSnapshotToDisk,
  listBackupSnapshots
} from '../services/backupService.js';
import { getAiProviderStatus } from '../services/aiProviderAdapter.js';
import { getSmsProviderStatus } from '../services/smsProviderAdapter.js';
import { getEmailProviderStatus } from '../services/emailProviderAdapter.js';
import { getGoogleAuthStatus } from '../services/googleAuthService.js';
import { getCaptchaStatus } from '../services/captchaService.js';
import { getPaymentCapabilities } from '../services/paymentService.js';
import { isStoreAddressConfigured } from '@khushi/shared';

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
  const updatable = [
    'storeName', 'storeNameHi', 'ownerName', 'ownerNameHi', 'phone', 'whatsappNumber', 'customerSupportPhone',
    'email', 'gstin', 'address', 'openingHours', 'holidays', 'isTemporarilyPaused',
    'pauseReason', 'pickupConfig', 'deliveryConfig', 'autoPilotConfig', 'aiUsageConfig',
    'inventoryMode', 'setupWizard', 'loyaltyConfig', 'apkDownloadUrl'
  ];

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
  // Clear stale Hindi address override when primary address changes unless addressHi was updated too
  if (req.body.address) {
    const coreChanged = ['street', 'villageOrTown', 'district', 'state', 'pincode'].some(
      (k) => req.body.address[k] !== undefined && String(req.body.address[k] || '') !== String(prev.address?.[k] || '')
    );
    const hindiChanged =
      req.body.address.addressHi !== undefined &&
      String(req.body.address.addressHi || '') !== String(prev.address?.addressHi || '');
    if (coreChanged && !hindiChanged) {
      settings.address.addressHi = '';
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

  const before = { khataApproved: customer.khataApproved, khataCreditLimitPaise: customer.khataCreditLimitPaise, isBlocked: customer.isBlocked };
  if (req.body.khataApproved !== undefined) customer.khataApproved = Boolean(req.body.khataApproved);
  if (req.body.khataCreditLimitPaise !== undefined) customer.khataCreditLimitPaise = Math.max(0, Number(req.body.khataCreditLimitPaise));
  if (req.body.internalNotes !== undefined) customer.internalNotes = req.body.internalNotes;
  if (req.body.loyaltyPoints !== undefined) customer.loyaltyPoints = Math.max(0, Number(req.body.loyaltyPoints));
  await customer.save();

  await recordAudit({ actor: req.user, action: 'customer_crm_updated', entityType: 'User', entityId: customer._id, before, after: req.body, req });
  res.json(customer);
};

export const adminBlockCustomer = async (req, res) => {
  const customer = await User.findById(req.params.id);
  if (!customer) return res.status(404).json({ message: 'Customer not found' });
  if (ADMIN_ROLES.includes(customer.role)) {
    return res.status(403).json({ message: 'Cannot block shopkeeper/staff account via customer block endpoint' });
  }

  const blocked = req.body?.blocked !== false;
  const reason = String(req.body?.reason || (blocked ? 'Blocked by shopkeeper due to suspicious activity' : '')).trim();
  const before = { isBlocked: customer.isBlocked, blockedReason: customer.blockedReason };

  customer.isBlocked = blocked;
  customer.blockedReason = blocked ? reason : '';
  customer.blockedAt = blocked ? new Date() : undefined;
  customer.blockedBy = blocked ? req.user._id : undefined;
  if (blocked) {
    customer.tokenVersion = (customer.tokenVersion || 0) + 1;
  }
  await customer.save();

  await recordAudit({
    actor: req.user,
    action: blocked ? 'customer_blocked' : 'customer_unblocked',
    entityType: 'User',
    entityId: customer._id,
    before,
    after: { isBlocked: customer.isBlocked, reason },
    req
  });
  res.json({
    _id: customer._id,
    name: customer.name,
    isBlocked: customer.isBlocked,
    blockedReason: customer.blockedReason
  });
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
  res.json(await buildBackupSnapshot());
};

export const adminRestoreBackup = async (req, res) => {
  try {
    const result = await restoreBackupSnapshot(req.body?.snapshot || req.body, {
      wipeExisting: Boolean(req.body?.wipeExisting)
    });
    await recordAudit({
      actor: req.user,
      action: 'backup_restored',
      entityType: 'System',
      after: result.restoredCounts,
      req
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};

export const getBusinessReadiness = async (_req, res) => {
  const [settings, totalProducts, verifiedProducts, sampleProducts, activeRules, staffCount] = await Promise.all([
    StoreSettings.getSingleton(),
    Product.countDocuments({ isArchived: { $ne: true } }),
    Product.countDocuments({
      isArchived: { $ne: true },
      $or: [{ catalogSource: { $ne: 'seed' } }, { isVerifiedRealInventory: true }]
    }),
    Product.countDocuments({ isArchived: { $ne: true }, catalogSource: 'seed', isVerifiedRealInventory: { $ne: true } }),
    PricingRule.countDocuments({ isActive: true }),
    User.countDocuments({ role: { $in: ['owner', 'admin', 'manager', 'staff', 'cashier'] }, isActive: true })
  ]);

  const addrConfigured = isStoreAddressConfigured(settings.address);
  const contactConfigured = Boolean(settings.phone && settings.whatsappNumber && String(settings.storeName || '').trim());
  const ownerConfigured = Boolean(String(settings.ownerName || '').trim());
  const timingsConfigured = Boolean(settings.openingHours?.openTime && settings.openingHours?.closeTime);
  const mapsConfigured = Boolean(String(settings.address?.googleMapsUrl || '').trim());
  const paymentCapabilities = getPaymentCapabilities();
  const aiStatus = getAiProviderStatus();
  const smsStatus = getSmsProviderStatus();

  const checklist = [
    {
      key: 'identity_contact',
      label: 'Shop Name, Owner Name & Contact / WhatsApp',
      configured: contactConfigured && ownerConfigured,
      missing: [
        !settings.storeName && 'Shop Name',
        !ownerConfigured && 'Owner Name',
        !settings.phone && 'Contact Phone',
        !settings.whatsappNumber && 'WhatsApp Number'
      ].filter(Boolean)
    },
    {
      key: 'shop_address',
      label: 'Shop Address, Landmark & Google Maps Location',
      configured: addrConfigured,
      missing: [
        !settings.address?.street && !settings.address?.villageOrTown && 'Shop Address / Village',
        !settings.address?.district && 'District',
        !settings.address?.state && 'State',
        !settings.address?.pincode && 'PIN Code',
        !mapsConfigured && 'Google Maps URL (recommended)'
      ].filter(Boolean)
    },
    {
      key: 'timings_pickup',
      label: 'Opening Hours, Weekly Holiday & Pickup Prep Time',
      configured: timingsConfigured && Boolean(settings.pickupConfig?.expressMinutes),
      missing: [!timingsConfigured && 'Opening / Closing Hours'].filter(Boolean)
    },
    {
      key: 'delivery_config',
      label: 'Home Delivery Mode, Serviceable PINs & Charges',
      configured: true,
      note: settings.deliveryConfig?.enabled
        ? `Enabled (${settings.deliveryConfig?.serviceablePincodes?.length || 0} PIN zones configured)`
        : 'OFF (Store Pickup Only)'
    },
    {
      key: 'payment_setup',
      label: 'Payment Methods (Pay at Shop, Khata, Razorpay)',
      configured: Boolean(
        settings.setupWizard?.acceptCashAtStore ||
        settings.setupWizard?.acceptUpiAtStore ||
        paymentCapabilities.canAcceptLiveOnlinePayments
      ),
      externalBlocked: process.env.PAYMENT_MODE === 'live' && !paymentCapabilities.gatewayConfigured,
      note: `Mode: ${paymentCapabilities.mode} • Gateway keys: ${paymentCapabilities.gatewayConfigured ? 'Configured' : 'Simulated Test Mode'}`
    },
    {
      key: 'pricing_rules',
      label: 'Default Automated Pricing Rule',
      configured: activeRules > 0,
      missing: activeRules === 0 ? ['Create at least one global or category margin rule'] : []
    },
    {
      key: 'verified_inventory',
      label: 'Verified Shop Product Catalog & Real Stock',
      configured: verifiedProducts > 0,
      note: `Verified real items: ${verifiedProducts} • Unverified demo items: ${sampleProducts} • Storefront mode: ${settings.inventoryMode || 'demo_preview'}`
    },
    {
      key: 'staff_accounts',
      label: 'Shopkeeper & Staff Access Accounts',
      configured: staffCount >= 1,
      note: `${staffCount} active staff/owner account(s)`
    }
  ];

  const completedCount = checklist.filter((c) => c.configured).length;

  res.json({
    readinessScore: Math.round((completedCount / checklist.length) * 100),
    completedCount,
    totalCount: checklist.length,
    inventoryMode: settings.inventoryMode || 'demo_preview',
    counts: { totalProducts, verifiedProducts, sampleProducts, activeRules, staffCount },
    externalIntegrations: {
      payment: paymentCapabilities,
      ai: aiStatus,
      sms: smsStatus,
      email: getEmailProviderStatus(),
      google: getGoogleAuthStatus(),
      captcha: getCaptchaStatus()
    },
    setupWizard: settings.setupWizard,
    checklist
  });
};

export const transitionCatalogToLive = async (req, res) => {
  const settings = await StoreSettings.getSingleton();
  const mode = req.body?.inventoryMode === 'demo_preview' ? 'demo_preview' : 'verified_live';
  const archiveDemo = Boolean(req.body?.archiveUnverifiedDemo);
  const verifyProductIds = Array.isArray(req.body?.verifyProductIds) ? req.body.verifyProductIds : [];

  if (verifyProductIds.length > 0) {
    await Product.updateMany(
      { _id: { $in: verifyProductIds } },
      { $set: { isVerifiedRealInventory: true, isArchived: false, isPublished: true } }
    );
  }

  let archivedCount = 0;
  if (mode === 'verified_live' && archiveDemo) {
    const r = await Product.updateMany(
      { catalogSource: 'seed', isVerifiedRealInventory: { $ne: true } },
      { $set: { isPublished: false, isArchived: true } }
    );
    archivedCount = r.modifiedCount || 0;
  }

  settings.inventoryMode = mode;
  await settings.save();
  emitRealtimeEvent('storefront', 'store:config', { inventoryMode: mode });
  emitRealtimeEvent('storefront', 'product:updated', { inventoryMode: mode });
  await recordAudit({
    actor: req.user,
    action: 'catalog_inventory_mode_changed',
    entityType: 'StoreSettings',
    entityId: settings._id,
    after: { inventoryMode: mode, archivedDemoCount: archivedCount, verifiedIdsCount: verifyProductIds.length },
    req
  });
  res.json({ inventoryMode: mode, archivedDemoCount: archivedCount });
};

export const adminVerifyRealProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  product.isVerifiedRealInventory = req.body?.verified !== false;
  if (product.isVerifiedRealInventory) {
    product.isArchived = false;
    product.isPublished = true;
  }
  await product.save();
  emitRealtimeEvent('storefront', 'product:updated', { productId: product._id });
  res.json(product);
};

export const getOwnerPaymentSettings = async (_req, res) => {
  const settings = await StoreSettings.getSingleton();
  res.json({
    paymentSettings: settings.paymentSettings || {
      directUpiEnabled: false,
      merchantUpiId: '',
      merchantPayeeName: settings.storeName || 'Khushi Kirana',
      merchantQrImageUrl: '',
      razorpayEnabled: false
    },
    setupPreferences: {
      acceptCashAtStore: settings.setupWizard?.acceptCashAtStore !== false,
      acceptUpiAtStore: settings.setupWizard?.acceptUpiAtStore !== false,
      acceptOnlineRazorpay: settings.setupWizard?.acceptOnlineRazorpay !== false,
      acceptKhata: settings.setupWizard?.acceptKhata !== false
    },
    gatewayCapabilities: getPaymentCapabilities()
  });
};

export const updateOwnerPaymentSettings = async (req, res) => {
  try {
    const settings = await StoreSettings.getSingleton();
    const prev = settings.paymentSettings?.toObject?.() ?? settings.paymentSettings ?? {};
    const {
      directUpiEnabled,
      merchantUpiId,
      merchantPayeeName,
      merchantQrImageUrl,
      razorpayEnabled,
      gatewayFeeNote,
      settlementNote
    } = req.body;

    const cleanUpiId = merchantUpiId !== undefined ? String(merchantUpiId).trim() : (prev.merchantUpiId || '');
    const cleanEnabled = directUpiEnabled !== undefined ? Boolean(directUpiEnabled) : Boolean(prev.directUpiEnabled);

    if (cleanUpiId && !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9._-]{2,}$/.test(cleanUpiId)) {
      return res.status(400).json({ message: 'Invalid UPI ID format. Example: 9329341756@ybl or shopname@okaxis' });
    }
    if (cleanEnabled && !cleanUpiId) {
      return res.status(400).json({ message: 'Enter Merchant UPI ID before enabling Direct Merchant UPI' });
    }
    if (merchantQrImageUrl !== undefined && String(merchantQrImageUrl).trim()) {
      const qr = String(merchantQrImageUrl).trim();
      if (!/^(\/uploads\/|https?:\/\/|data:image\/)/i.test(qr)) {
        return res.status(400).json({ message: 'Merchant QR image URL must be an uploaded asset or https URL' });
      }
    }

    settings.paymentSettings = {
      directUpiEnabled: cleanEnabled,
      merchantUpiId: cleanUpiId,
      merchantPayeeName: merchantPayeeName !== undefined
        ? (String(merchantPayeeName).trim() || settings.storeName || 'Khushi Kirana')
        : (prev.merchantPayeeName || settings.storeName || 'Khushi Kirana'),
      merchantQrImageUrl: merchantQrImageUrl !== undefined ? String(merchantQrImageUrl).trim() : (prev.merchantQrImageUrl || ''),
      razorpayEnabled: razorpayEnabled !== undefined ? Boolean(razorpayEnabled) : Boolean(prev.razorpayEnabled),
      gatewayFeeNote: gatewayFeeNote !== undefined ? String(gatewayFeeNote).trim() : prev.gatewayFeeNote,
      settlementNote: settlementNote !== undefined ? String(settlementNote).trim() : prev.settlementNote
    };
    if (razorpayEnabled !== undefined) {
      settings.setupWizard = {
        ...(settings.setupWizard?.toObject?.() ?? settings.setupWizard ?? {}),
        acceptOnlineRazorpay: Boolean(razorpayEnabled)
      };
    }

    await settings.save();
    await recordAudit({
      actor: req.user,
      action: 'owner_payment_settings_updated',
      entityType: 'StoreSettings',
      entityId: settings._id,
      before: prev,
      after: settings.paymentSettings,
      req
    });
    emitRealtimeEvent('storefront', 'store:config', {
      paymentSettings: {
        directUpiEnabled: settings.paymentSettings.directUpiEnabled,
        merchantUpiId: settings.paymentSettings.directUpiEnabled ? settings.paymentSettings.merchantUpiId : '',
        merchantPayeeName: settings.paymentSettings.merchantPayeeName,
        merchantQrImageUrl: settings.paymentSettings.directUpiEnabled ? settings.paymentSettings.merchantQrImageUrl : '',
        razorpayEnabled: settings.paymentSettings.razorpayEnabled
      }
    });

    res.json({ paymentSettings: settings.paymentSettings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getInventoryMovements = async (req, res) => {
  const { productId, movementType, expiringWithinDays = 45 } = req.query;
  const moveFilter = {};
  if (productId) moveFilter.product = productId;
  if (movementType) moveFilter.movementType = movementType;

  const expiryCutoff = new Date(Date.now() + Number(expiringWithinDays) * 24 * 60 * 60 * 1000);

  const [movements, batches, expiringBatches] = await Promise.all([
    StockMovement.find(moveFilter)
      .populate('product', 'name sku baseUnit')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(120)
      .lean(),
    InventoryBatch.find({ remainingBaseQty: { $gt: 0 } })
      .populate('product', 'name sku baseUnit')
      .sort({ expiryDate: 1, receivedAt: 1 })
      .limit(120)
      .lean(),
    InventoryBatch.find({
      remainingBaseQty: { $gt: 0 },
      expiryDate: { $lte: expiryCutoff }
    })
      .populate('product', 'name sku baseUnit')
      .sort({ expiryDate: 1 })
      .limit(50)
      .lean()
  ]);

  res.json({
    movements,
    batches,
    expiringBatches,
    expiredCount: batches.filter((b) => b.expiryDate && new Date(b.expiryDate) < new Date()).length
  });
};

export const adminListDiskBackups = async (_req, res) => {
  res.json(listBackupSnapshots());
};

export const adminRunDiskBackup = async (req, res) => {
  try {
    const info = await writeBackupSnapshotToDisk({ label: req.body?.label || 'manual' });
    await recordAudit({
      actor: req.user,
      action: 'disk_backup_created',
      entityType: 'System',
      after: { filename: info.filename, sizeBytes: info.sizeBytes },
      req
    });
    res.status(201).json(info);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
