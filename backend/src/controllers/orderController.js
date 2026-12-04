import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';
import {
  calculateLineTax,
  isValidFulfillmentTransition,
  isStoreAddressConfigured,
  buildStoreMapsUrl,
  formatStoreAddress
} from '@khushi/shared';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import User from '../models/User.js';
import StoreSettings from '../models/StoreSettings.js';
import { config } from '../config/env.js';
import { Coupon } from '../models/Operations.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { PaymentTransaction } from '../models/Payment.js';
import { PosShift } from '../models/Operations.js';
import { atomicDeductInventory, restoreInventory } from '../services/inventoryService.js';
import { processOrderRefund } from '../services/paymentService.js';
import { emitRealtimeEvent, sendNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { getSmsProviderStatus } from '../services/smsProviderAdapter.js';
import { getEmailProviderStatus } from '../services/emailProviderAdapter.js';
import { getGoogleAuthStatus } from '../services/googleAuthService.js';
import { getCaptchaStatus, verifyAbuseProtection } from '../services/captchaService.js';

const CUSTOMER_APK_URL = 'https://github.com/abhayhirapura/khushi-kirana/releases/download/v2.0.0/khushi-kirana-customer.apk';

export const getPublicStoreConfig = async (_req, res) => {
  const settings = await StoreSettings.getSingleton();
  const __dir = path.dirname(fileURLToPath(import.meta.url));
  const customerApkExists = fs.existsSync(path.resolve(__dir, '../../../artifacts/apk/khushi-kirana-customer.apk'));
  const address = settings.address?.toObject?.() ?? settings.address ?? {};
  res.json({
    storeName: settings.storeName,
    storeNameHi: settings.storeNameHi || 'खुशी किराना',
    ownerName: settings.ownerName || '',
    ownerNameHi: settings.ownerNameHi || '',
    taglineHi: settings.taglineHi,
    taglineEn: settings.taglineEn,
    phone: settings.phone || '+91 9329341756',
    whatsappNumber: settings.whatsappNumber || '+91 9329341756',
    customerSupportPhone: settings.customerSupportPhone || settings.phone || '+91 9329341756',
    address,
    addressConfigured: isStoreAddressConfigured(address),
    mapsUrl: buildStoreMapsUrl({ ...address, storeName: settings.storeName }),
    openingHours: settings.openingHours,
    isTemporarilyPaused: settings.isTemporarilyPaused,
    pauseReason: settings.pauseReason,
    inventoryMode: settings.inventoryMode || 'demo_preview',
    gstin: settings.gstin || '',
    authCapabilities: {
      otpSmsEnabled: Boolean(getSmsProviderStatus().externalSmsActive),
      smsProvider: getSmsProviderStatus().provider,
      emailVerificationRequired: true,
      emailProviderActive: Boolean(getEmailProviderStatus().externalEmailActive),
      googleAuthEnabled: Boolean(getGoogleAuthStatus().enabled),
      googleWebClientId: getGoogleAuthStatus().webClientId,
      googleAndroidClientId: getGoogleAuthStatus().androidClientId,
      passwordAuthEnabled: true
    },
    securityCapabilities: {
      turnstileEnabled: Boolean(getCaptchaStatus().turnstileEnabled),
      turnstileSiteKey: getCaptchaStatus().siteKey,
      orderPlacementSafe: config.nodeEnv !== 'production' || Boolean(getCaptchaStatus().secretConfigured),
      guestCheckoutAllowed: false
    },
    paymentPreferences: {
      acceptCashAtStore: settings.setupWizard?.acceptCashAtStore !== false,
      acceptUpiAtStore: settings.setupWizard?.acceptUpiAtStore !== false,
      acceptOnlineRazorpay: settings.setupWizard?.acceptOnlineRazorpay !== false,
      acceptKhata: settings.setupWizard?.acceptKhata !== false
    },
    paymentSettings: {
      directUpiEnabled: Boolean(settings.paymentSettings?.directUpiEnabled && settings.paymentSettings?.merchantUpiId),
      merchantUpiId: settings.paymentSettings?.directUpiEnabled ? (settings.paymentSettings?.merchantUpiId || '') : '',
      merchantPayeeName: settings.paymentSettings?.merchantPayeeName || settings.storeName || 'Khushi Kirana',
      merchantQrImageUrl: settings.paymentSettings?.directUpiEnabled ? (settings.paymentSettings?.merchantQrImageUrl || '') : '',
      razorpayEnabled: Boolean(settings.paymentSettings?.razorpayEnabled)
    },
    receiptFooterNote: settings.setupWizard?.receiptFooterNote || 'Thank you for shopping at Khushi Kirana!',
    pickupConfig: settings.pickupConfig,
    deliveryConfig: {
      enabled: Boolean(settings.deliveryConfig?.enabled && !settings.deliveryConfig?.paused),
      paused: Boolean(settings.deliveryConfig?.paused),
      feePaise: settings.deliveryConfig?.feePaise || 0,
      freeAbovePaise: settings.deliveryConfig?.freeAbovePaise || 0,
      minOrderPaise: settings.deliveryConfig?.minOrderPaise || 0,
      serviceablePincodes: settings.deliveryConfig?.serviceablePincodes || [],
      slots: settings.deliveryConfig?.slots || []
    },
    apkDownloadUrl: config.apkDownloadUrl || settings.apkDownloadUrl || (customerApkExists ? '/downloads/khushi-kirana-customer.apk' : CUSTOMER_APK_URL)
  });
};

/**
 * Revalidates cached/offline basket items against authoritative live DB prices,
 * shared base-unit inventory, store pause state, and delivery availability.
 */
export const validateCartBeforeCheckout = async (req, res) => {
  try {
    const { items = [], fulfillmentType = 'pickup' } = req.body;
    const settings = await StoreSettings.getSingleton();

    const issues = [];
    const validatedItems = [];
    let subtotalPaise = 0;

    for (const reqItem of items) {
      const qty = Math.max(1, Math.round(Number(reqItem.quantity) || 1));
      const product = await Product.findOne({
        _id: reqItem.product || reqItem.productId,
        isPublished: true,
        isArchived: { $ne: true }
      });

      if (!product) {
        issues.push({ productId: reqItem.product || reqItem.productId, reason: 'Product is no longer available' });
        continue;
      }
      if (config.nodeEnv !== 'test' && product.catalogSource === 'seed' && !product.isVerifiedRealInventory) {
        issues.push({
          productId: product._id,
          name: product.name,
          reason: `${product.name} shows Demo Catalogue sample price & stock. Real orders require shopkeeper-verified live inventory.`
        });
      }

      const variant = (reqItem.variantId && product.variants?.find((v) => v._id?.toString() === String(reqItem.variantId))) || product.variants?.[0];
      const liveUnitPricePaise = variant ? variant.sellingPricePaise : product.sellingPricePaise;
      const baseUnitQtyPerItem = variant ? variant.baseUnitQty : (product.baseUnit === 'unit' ? 1 : 1000);
      const neededBaseQty = baseUnitQtyPerItem * qty;
      const availableBaseQty = Math.max(0, (product.baseInventoryQty || 0) - (product.reservedBaseQty || 0));

      const priceChanged = reqItem.expectedUnitPricePaise != null && Number(reqItem.expectedUnitPricePaise) !== liveUnitPricePaise;
      const inStock = availableBaseQty >= neededBaseQty;
      if (!inStock) {
        issues.push({ productId: product._id, name: product.name, reason: `Insufficient stock (available: ${availableBaseQty} ${product.baseUnit})` });
      }
      if (priceChanged) {
        issues.push({
          productId: product._id,
          name: product.name,
          reason: `Price updated from ₹${(Number(reqItem.expectedUnitPricePaise) / 100).toFixed(2)} to ₹${(liveUnitPricePaise / 100).toFixed(2)}`
        });
      }

      subtotalPaise += liveUnitPricePaise * qty;
      validatedItems.push({
        productId: product._id,
        variantId: variant?._id?.toString() || 'default',
        variantLabel: variant?.label || 'Standard',
        name: product.name,
        quantity: qty,
        liveUnitPricePaise,
        inStock,
        priceChanged
      });
    }

    const deliveryAvailable = Boolean(settings.deliveryConfig?.enabled && !settings.deliveryConfig?.paused);
    if (fulfillmentType === 'delivery' && !deliveryAvailable) {
      issues.push({ reason: 'Home delivery is currently turned off. Please switch to Store Pickup.' });
    }
    if (settings.isTemporarilyPaused) {
      issues.push({ reason: settings.pauseReason || 'Store is temporarily paused.' });
    }

    res.json({
      valid: issues.length === 0 && !settings.isTemporarilyPaused,
      storePaused: Boolean(settings.isTemporarilyPaused),
      deliveryAvailable,
      subtotalPaise,
      items: validatedItems,
      issues
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

/**
 * Deterministic backend checkout pricing preview & order creation.
 * Never trusts frontend prices, totals, or discounts.
 */
export const createOrder = async (req, res) => {
  try {
    const {
      orderItems,
      fulfillmentType = 'pickup',
      pickupDetails = {},
      deliveryDetails = {},
      paymentMethod = 'pay_at_store',
      couponCode = '',
      redeemLoyaltyPoints = 0,
      source = 'web',
      captchaToken = '',
      mobileChallenge = null,
      idempotencyKey = null
    } = req.body;

    // Security: Prevent unauthenticated guest order creation and unverified accounts from ordering
    if (!req.user) {
      return res.status(401).json({
        code: 'AUTH_REQUIRED',
        message: 'Please sign in and verify your email or mobile number before placing an order.'
      });
    }

    const orderingUser = await User.findById(req.user._id);
    if (!orderingUser || !orderingUser.isActive || orderingUser.isBlocked) {
      return res.status(403).json({
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been restricted by store management.'
      });
    }

    if (!orderingUser.isEmailVerified && !orderingUser.isPhoneVerified) {
      return res.status(403).json({
        code: 'CONTACT_VERIFICATION_REQUIRED',
        message: 'Please verify your email address or mobile number before placing an order.'
      });
    }

    await verifyAbuseProtection({ req, source, captchaToken, mobileChallenge, action: 'checkout' });

    if (idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey, customer: req.user._id });
      if (existing) {
        return res.status(200).json(Order.toCustomerDTO(existing));
      }
    }

    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ message: 'Order must include at least one item' });
    }

    // Release expired reservations before stock & quota checks
    await releaseExpiredOrders().catch(() => {});

    // Prevent excessive unpaid active orders
    const activeUnpaidCount = await Order.countDocuments({
      customer: orderingUser._id,
      paymentStatus: { $in: ['unpaid', 'pending'] },
      fulfillmentStatus: { $nin: ['completed', 'collected', 'delivered', 'cancelled'] }
    });
    const maxUnpaidOrders = Number(process.env.MAX_ACTIVE_UNPAID_ORDERS || 2);
    if (paymentMethod !== 'razorpay' && activeUnpaidCount >= maxUnpaidOrders) {
      return res.status(429).json({
        code: 'TOO_MANY_UNPAID_ORDERS',
        message: `You already have ${activeUnpaidCount} active pending/unpaid orders. Please complete or cancel an existing order first.`
      });
    }

    // Duplicate order detection within 3 minutes for identical basket items
    const normalizedItemSpec = orderItems
      .map((it) => `${it.product || it.productId}:${it.variantId || 'default'}:${Math.max(1, Math.round(Number(it.quantity) || 1))}`)
      .sort()
      .join('|');
    const itemsFingerprint = crypto
      .createHash('sha256')
      .update(`${orderingUser._id}:${fulfillmentType}:${normalizedItemSpec}`)
      .digest('hex');

    const recentDup = await Order.findOne({
      customer: orderingUser._id,
      itemsFingerprint,
      fulfillmentStatus: { $ne: 'cancelled' },
      createdAt: { $gte: new Date(Date.now() - 3 * 60 * 1000) }
    });
    if (recentDup && !idempotencyKey) {
      return res.status(409).json({
        code: 'DUPLICATE_ORDER',
        message: `Duplicate order detected (${recentDup.orderNumber}). Wait 3 minutes or change quantities before reordering.`,
        existingOrderId: recentDup._id,
        existingOrderNumber: recentDup.orderNumber
      });
    }

    const settings = await StoreSettings.getSingleton();
    if (settings.isTemporarilyPaused) {
      return res.status(503).json({
        message: settings.pauseReason || 'Store is temporarily paused. Please try again shortly.'
      });
    }

    // Enforce pickup-first and shopkeeper-controlled delivery gate
    if (fulfillmentType === 'delivery') {
      if (!settings.deliveryConfig?.enabled || settings.deliveryConfig?.paused) {
        return res.status(400).json({
          message: 'Home delivery is currently disabled by the shopkeeper. Store pickup is available!'
        });
      }
      const addr = deliveryDetails?.address || {};
      const pincode = String(addr.zipCode || '').trim();
      const hasLocationText = Boolean(addr.village || addr.mohalla || addr.street);
      if (!hasLocationText || !/^\d{6}$/.test(pincode)) {
        return res.status(400).json({
          message: 'Please provide a valid delivery address (Village/Mohalla/Street and 6-digit PIN code) for Home Delivery.'
        });
      }
      const allowedPins = settings.deliveryConfig.serviceablePincodes || [];
      if (allowedPins.length > 0 && !allowedPins.includes(pincode)) {
        return res.status(400).json({
          message: `Delivery is not available for pincode ${pincode}. You can place a Store Pickup order.`
        });
      }
      // Enforce delivery slot capacity
      const slot = deliveryDetails?.slot || settings.deliveryConfig.slots?.[0];
      const activeInSlot = await Order.countDocuments({
        fulfillmentType: 'delivery',
        'deliveryDetails.slot': slot,
        fulfillmentStatus: { $nin: ['completed', 'delivered', 'cancelled'] }
      });
      if (activeInSlot >= (settings.deliveryConfig.maxOrdersPerSlot || 15)) {
        return res.status(400).json({ message: `Delivery slot "${slot}" is full. Please choose another slot or Store Pickup.` });
      }
    } else if (fulfillmentType === 'pickup') {
      const slot = pickupDetails?.slot || settings.pickupConfig?.slots?.[0];
      const activePickupInSlot = await Order.countDocuments({
        fulfillmentType: 'pickup',
        'pickupDetails.slot': slot,
        fulfillmentStatus: { $nin: ['completed', 'collected', 'cancelled'] }
      });
      if (activePickupInSlot >= (settings.pickupConfig?.maxOrdersPerSlot || 25)) {
        return res.status(400).json({ message: `Pickup slot "${slot}" is currently full. Please select another slot.` });
      }
    }

    // Build authoritative order items & pricing from MongoDB Products
    const builtItems = [];
    let itemsSubtotalPaise = 0;
    let mrpSavingsPaise = 0;
    let taxPaise = 0;

    for (const reqItem of orderItems) {
      const qty = Math.max(1, Math.round(Number(reqItem.quantity) || 1));
      const product = await Product.findOne({
        _id: reqItem.product || reqItem.productId,
        isPublished: true,
        isArchived: { $ne: true }
      });
      if (!product) {
        return res.status(404).json({ message: 'One or more products are unavailable' });
      }
      if (config.nodeEnv !== 'test' && product.catalogSource === 'seed' && !product.isVerifiedRealInventory) {
        return res.status(400).json({
          code: 'UNVERIFIED_DEMO_INVENTORY',
          message: `"${product.name}" is unverified Demo Catalogue data (sample price & stock). Real orders cannot be placed against unverified inventory.`
        });
      }

      let variant = null;
      if (reqItem.variantId && product.variants?.length) {
        variant = product.variants.id(reqItem.variantId) || product.variants.find((v) => v._id?.toString() === String(reqItem.variantId));
      }
      if (!variant && product.variants?.length) {
        variant = product.variants[0];
      }

      let unitPricePaise = variant ? variant.sellingPricePaise : product.sellingPricePaise;
      if (
        product.wholesalePricePaise > 0 &&
        product.wholesaleMinQty > 0 &&
        qty >= product.wholesaleMinQty &&
        (!variant || variant.baseUnitQty === (product.costReferenceBaseQty || 1000))
      ) {
        unitPricePaise = Math.min(unitPricePaise, product.wholesalePricePaise);
      }
      const mrpPaise = variant ? variant.mrpPaise : product.mrpPaise;
      const baseUnitQtyPerItem = variant ? variant.baseUnitQty : (product.baseUnit === 'unit' ? 1 : 1000);
      const totalBaseQty = baseUnitQtyPerItem * qty;
      const lineGrossPaise = unitPricePaise * qty;

      const taxCalc = calculateLineTax({
        lineTotalPaise: lineGrossPaise,
        taxRateBps: product.taxRateBps || 0,
        taxInclusive: product.taxInclusive !== false
      });

      const costPerBaseUnit = (product.weightedAvgCostPaise || product.purchaseCostPaise || 0) / Math.max(1, product.costReferenceBaseQty || 1);
      const costSnapshotPaise = Math.round(costPerBaseUnit * totalBaseQty);

      itemsSubtotalPaise += taxCalc.grossPaise;
      if (!product.taxInclusive) taxPaise += taxCalc.taxPaise;
      if (mrpPaise > unitPricePaise) {
        mrpSavingsPaise += (mrpPaise - unitPricePaise) * qty;
      }

      builtItems.push({
        product: product._id,
        variantId: variant?._id?.toString(),
        variantLabel: variant?.label || 'Standard',
        name: product.name,
        image: product.image,
        category: product.category,
        subcategory: product.subcategory,
        quantity: qty,
        baseUnit: product.baseUnit,
        baseUnitQtyPerItem,
        totalBaseQty,
        mrpPaise,
        unitPricePaise,
        lineSubtotalPaise: taxCalc.taxableValuePaise,
        taxRateBps: product.taxRateBps || 0,
        taxPaise: taxCalc.taxPaise,
        lineTotalPaise: taxCalc.grossPaise,
        costSnapshotPaise
      });
    }

    if (fulfillmentType === 'delivery' && itemsSubtotalPaise < (settings.deliveryConfig?.minOrderPaise || 0)) {
      return res.status(400).json({
        message: `Minimum order value for home delivery is ₹${((settings.deliveryConfig.minOrderPaise || 0) / 100).toFixed(0)}`
      });
    }

    // Validate coupon deterministically
    let couponDiscountPaise = 0;
    let appliedCouponCode = '';
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: String(couponCode).trim().toUpperCase(), isActive: true });
      if (!coupon) {
        return res.status(400).json({ message: 'Invalid or expired coupon code' });
      }
      if (coupon.validUntil && coupon.validUntil < new Date()) {
        return res.status(400).json({ message: 'Coupon has expired' });
      }
      if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
        return res.status(400).json({ message: 'Coupon usage limit reached' });
      }
      if (itemsSubtotalPaise < (coupon.minOrderPaise || 0)) {
        return res.status(400).json({
          message: `Minimum order of ₹${(coupon.minOrderPaise / 100).toFixed(0)} required for coupon ${coupon.code}`
        });
      }
      couponDiscountPaise =
        coupon.discountType === 'percent'
          ? Math.round((itemsSubtotalPaise * coupon.value) / 100)
          : coupon.value;
      if (coupon.maxDiscountPaise > 0) {
        couponDiscountPaise = Math.min(couponDiscountPaise, coupon.maxDiscountPaise);
      }
      couponDiscountPaise = Math.min(couponDiscountPaise, itemsSubtotalPaise);
      appliedCouponCode = coupon.code;
      await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } });
    }

    // Loyalty points redemption
    let loyaltyDiscountPaise = 0;
    let pointsToDeduct = 0;
    if (req.user && redeemLoyaltyPoints > 0 && settings.loyaltyConfig?.enabled) {
      const freshUser = await User.findById(req.user._id);
      const usablePoints = Math.min(Math.floor(Number(redeemLoyaltyPoints)), freshUser?.loyaltyPoints || 0);
      if (usablePoints > 0) {
        const valuePaise = usablePoints * (settings.loyaltyConfig.rupeesPerPoint || 1) * 100;
        loyaltyDiscountPaise = Math.min(valuePaise, itemsSubtotalPaise - couponDiscountPaise);
        pointsToDeduct = Math.floor(loyaltyDiscountPaise / ((settings.loyaltyConfig.rupeesPerPoint || 1) * 100));
      }
    }

    const deliveryFeePaise =
      fulfillmentType === 'delivery'
        ? itemsSubtotalPaise >= (settings.deliveryConfig?.freeAbovePaise || 50000)
          ? 0
          : (settings.deliveryConfig?.feePaise || 3000)
        : 0;

    const totalPayablePaise = Math.max(
      0,
      itemsSubtotalPaise + taxPaise - couponDiscountPaise - loyaltyDiscountPaise + deliveryFeePaise
    );

    // Payment method rules
    if (paymentMethod === 'cod' || paymentMethod === 'upi_on_delivery') {
      if (fulfillmentType !== 'delivery') {
        return res.status(400).json({ message: 'Cash/UPI on delivery is only for delivery orders. Use Pay at Shop for pickup.' });
      }
    }

    if (paymentMethod === 'razorpay' && !settings.paymentSettings?.razorpayEnabled) {
      return res.status(400).json({
        message: 'Razorpay online payments are currently disabled. Please pay via Direct Merchant UPI or Cash.'
      });
    }

    if (paymentMethod === 'upi_direct') {
      if (!settings.paymentSettings?.directUpiEnabled || !String(settings.paymentSettings?.merchantUpiId || '').trim()) {
        return res.status(400).json({ message: 'Direct Merchant UPI is not configured or enabled by shopkeeper yet.' });
      }
    }

    if (paymentMethod === 'khata') {
      if (!req.user) {
        return res.status(403).json({ message: 'Login required for Digital Khata' });
      }
      const khataUser = await User.findById(req.user._id);
      if (!khataUser?.khataApproved) {
        return res.status(403).json({ message: 'Digital Khata is available only for shopkeeper-approved credit customers' });
      }
      if ((khataUser.khataBalancePaise || 0) + totalPayablePaise > (khataUser.khataCreditLimitPaise || 0)) {
        return res.status(400).json({ message: 'Khata credit limit exceeded. Please clear previous dues or pay online.' });
      }
    }

    // Atomically deduct shared inventory (throws 400 and rolls back if any item lacks stock)
    await atomicDeductInventory(builtItems, {
      movementType: 'sale_online',
      referenceType: 'Order',
      performedBy: req.user?._id || null
    });

    const pickupOtp = String(crypto.randomInt(100000, 999999));
    const pickupQrToken = `KKQR-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const deliveryOtp = String(crypto.randomInt(1000, 9999));
    const dNow = new Date();
    const ymd = `${dNow.getFullYear()}${String(dNow.getMonth() + 1).padStart(2, '0')}${String(dNow.getDate()).padStart(2, '0')}`;
    const generatedOrderNumber = `KK-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Determine whether order requires manual shopkeeper approval
    const [priorCompletedOrders, recentCancellations] = await Promise.all([
      Order.countDocuments({
        customer: orderingUser._id,
        fulfillmentStatus: { $in: ['collected', 'delivered', 'completed'] }
      }),
      Order.countDocuments({
        customer: orderingUser._id,
        fulfillmentStatus: 'cancelled',
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      })
    ]);

    const approvalReasons = [];
    if (!orderingUser.isPhoneVerified && priorCompletedOrders === 0) {
      approvalReasons.push('First-time customer without verified mobile number');
    }
    if (!orderingUser.isPhoneVerified && totalPayablePaise >= 250000) {
      approvalReasons.push('High-value order (₹2,500+) without verified mobile number');
    }
    if (recentCancellations >= 2) {
      approvalReasons.push('Multiple recent cancelled orders');
    }
    const requiresShopkeeperApproval = approvalReasons.length > 0;
    const isUnpaidOnlineOrder = paymentMethod !== 'razorpay' && paymentMethod !== 'khata';
    const reservationTtlMs = (Number(process.env.ORDER_RESERVATION_TTL_MINUTES) || 120) * 60 * 1000;
    const expiresAt = (requiresShopkeeperApproval || isUnpaidOnlineOrder)
      ? new Date(Date.now() + reservationTtlMs)
      : undefined;

    let directUpiDetails;
    if (paymentMethod === 'upi_direct') {
      const pa = String(settings.paymentSettings.merchantUpiId).trim();
      const pn = String(settings.paymentSettings.merchantPayeeName || settings.storeName || 'Khushi Kirana').trim();
      const am = (totalPayablePaise / 100).toFixed(2);
      const tn = `Khushi Kirana ${generatedOrderNumber}`;
      const upiUri = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&cu=INR&tr=${encodeURIComponent(generatedOrderNumber)}&tn=${encodeURIComponent(tn)}`;
      const qrCodeDataUrl = await QRCode.toDataURL(upiUri, { width: 280, margin: 2 }).catch(() => '');
      directUpiDetails = {
        merchantUpiId: pa,
        merchantPayeeName: pn,
        upiUri,
        qrCodeDataUrl,
        verificationStatus: 'awaiting_payment'
      };
    }

    const orderDoc = new Order({
      orderNumber: generatedOrderNumber,
      customer: orderingUser._id,
      source,
      fulfillmentType,
      fulfillmentStatus: 'placed',
      paymentStatus: paymentMethod === 'khata' ? 'khata_billed' : (paymentMethod === 'upi_direct' ? 'pending' : 'unpaid'),
      paymentMethod,
      directUpiDetails,
      orderItems: builtItems,
      itemsFingerprint,
      requiresShopkeeperApproval,
      approvalStatus: requiresShopkeeperApproval ? 'pending_approval' : 'not_required',
      approvalReason: approvalReasons.join('; '),
      expiresAt,
      pricing: {
        itemsSubtotalPaise,
        mrpSavingsPaise,
        couponCode: appliedCouponCode,
        couponDiscountPaise,
        loyaltyPointsUsed: pointsToDeduct,
        loyaltyDiscountPaise,
        taxPaise,
        deliveryFeePaise,
        totalPayablePaise,
        paidAmountPaise: 0,
        refundedAmountPaise: 0
      },
      pickupDetails: fulfillmentType === 'pickup' ? {
        slot: pickupDetails.slot || settings.pickupConfig?.slots?.[0] || 'Express (15-25 mins)',
        scheduledDate: pickupDetails.scheduledDate || new Date().toISOString().slice(0, 10),
        pickupOtpHash: crypto.createHash('sha256').update(pickupOtp).digest('hex'),
        pickupOtpPlainForCustomer: pickupOtp,
        pickupQrToken,
        familyPickupName: pickupDetails.familyPickupName || '',
        familyPickupPhone: pickupDetails.familyPickupPhone || ''
      } : undefined,
      deliveryDetails: fulfillmentType === 'delivery' ? {
        address: deliveryDetails.address,
        slot: deliveryDetails.slot || settings.deliveryConfig?.slots?.[0],
        scheduledDate: deliveryDetails.scheduledDate || new Date().toISOString().slice(0, 10),
        instructions: deliveryDetails.instructions || '',
        deliveryOtpPlain: deliveryOtp
      } : undefined,
      stockDeducted: true,
      idempotencyKey: idempotencyKey || undefined,
      statusHistory: [{
        status: 'placed',
        note: fulfillmentType === 'pickup' ? 'Pickup order placed' : 'Delivery order placed',
        changedBy: req.user?._id
      }]
    });

    try {
      await orderDoc.save();
    } catch (saveErr) {
      await restoreInventory(builtItems, { movementType: 'rollback', note: 'Order save failed' });
      throw saveErr;
    }

    if (pointsToDeduct > 0 && req.user) {
      await User.findByIdAndUpdate(req.user._id, { $inc: { loyaltyPoints: -pointsToDeduct } });
    }

    // Record Khata ledger entry atomically if paymentMethod === 'khata'
    if (paymentMethod === 'khata' && req.user) {
      const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { khataBalancePaise: totalPayablePaise } },
        { new: true }
      );
      await KhataLedgerEntry.create({
        accountType: 'customer',
        customer: req.user._id,
        entryType: 'credit_purchase',
        amountPaise: totalPayablePaise,
        direction: 'debit',
        balanceAfterPaise: updatedUser.khataBalancePaise,
        order: orderDoc._id,
        note: `Online order ${orderDoc.orderNumber}`,
        recordedBy: req.user._id
      });
    }

    if (req.user) {
      await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponCode: '' });
      await sendNotification({
        recipientId: req.user._id,
        recipientRole: 'customer',
        eventType: 'order_placed',
        title: `Order Placed (${orderDoc.orderNumber})`,
        body: fulfillmentType === 'pickup'
          ? `Your store pickup order is placed. Pickup OTP: ${pickupOtp}`
          : `Your delivery order is placed for ${deliveryDetails.slot || 'upcoming slot'}.`,
        dedupeKey: `order_placed:${orderDoc._id}`
      });
    }

    await sendNotification({
      recipientRole: 'shopkeeper',
      eventType: 'new_order',
      title: `New ${fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'} Order: ${orderDoc.orderNumber}`,
      body: `₹${(totalPayablePaise / 100).toFixed(2)} • ${builtItems.length} item(s)`,
      dedupeKey: `shop_new_order:${orderDoc._id}`,
      metadata: { orderId: orderDoc._id, fulfillmentType }
    });
    emitRealtimeEvent('shopkeeper', 'order:new', {
      orderId: orderDoc._id,
      orderNumber: orderDoc.orderNumber,
      fulfillmentType,
      totalPayablePaise
    });

    res.status(201).json(Order.toCustomerDTO(orderDoc));
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const getMyOrders = async (req, res) => {
  const orders = await Order.find({ customer: req.user._id }).sort({ createdAt: -1 });
  res.json(orders.map((o) => Order.toCustomerDTO(o)));
};

export const getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  // Strict IDOR protection
  if (!order.customer || order.customer.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Access denied: cannot view another customer order' });
  }
  res.json(Order.toCustomerDTO(order));
};

export const cancelMyOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!order.customer || order.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (!['placed', 'confirmed', 'packing', 'ready_for_pickup'].includes(order.fulfillmentStatus)) {
      return res.status(400).json({ message: `Cannot cancel order in status "${order.fulfillmentStatus}"` });
    }

    if (order.stockDeducted) {
      await restoreInventory(order.orderItems, {
        movementType: 'cancellation_restore',
        referenceType: 'Order',
        referenceId: order._id,
        performedBy: req.user._id,
        note: req.body.reason || 'Customer cancelled order'
      });
      order.stockDeducted = false;
    }

    order.fulfillmentStatus = 'cancelled';
    order.cancellation = {
      reason: req.body.reason || 'Cancelled by customer',
      cancelledAt: new Date(),
      cancelledBy: req.user._id
    };
    order.statusHistory.push({
      status: 'cancelled',
      note: order.cancellation.reason,
      changedBy: req.user._id
    });
    await order.save();

    if (order.paymentStatus === 'paid' && order.pricing.paidAmountPaise > 0) {
      await processOrderRefund({
        orderId: order._id,
        amountPaise: order.pricing.paidAmountPaise,
        reason: order.cancellation.reason,
        actorId: req.user._id
      });
    } else if (order.paymentMethod === 'khata' && order.paymentStatus === 'khata_billed') {
      const updatedUser = await User.findByIdAndUpdate(
        order.customer,
        { $inc: { khataBalancePaise: -order.pricing.totalPayablePaise } },
        { new: true }
      );
      await KhataLedgerEntry.create({
        accountType: 'customer',
        customer: order.customer,
        entryType: 'adjustment_credit',
        amountPaise: order.pricing.totalPayablePaise,
        direction: 'credit',
        balanceAfterPaise: updatedUser.khataBalancePaise,
        order: order._id,
        note: `Order ${order.orderNumber} cancelled reversal`,
        recordedBy: req.user._id
      });
    }

    const fresh = await Order.findById(order._id);
    res.json(Order.toCustomerDTO(fresh));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const rescheduleMyPickup = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!order.customer || order.customer.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Access denied' });
  }
  if (order.fulfillmentType !== 'pickup') {
    return res.status(400).json({ message: 'Only pickup orders can be rescheduled here' });
  }
  order.pickupDetails.slot = req.body.slot || order.pickupDetails.slot;
  order.pickupDetails.scheduledDate = req.body.scheduledDate || order.pickupDetails.scheduledDate;
  order.statusHistory.push({ status: order.fulfillmentStatus, note: `Pickup rescheduled to ${order.pickupDetails.slot}` });
  await order.save();
  res.json(Order.toCustomerDTO(order));
};

export const getOrderInvoice = async (req, res) => {
  const order = await Order.findById(req.params.id).populate('customer', 'name phone customerCode');
  if (!order) return res.status(404).json({ message: 'Order not found' });
  const isAdmin = req.authClaims?.adm;
  if (!isAdmin && (!order.customer || order.customer._id.toString() !== req.user._id.toString())) {
    return res.status(403).json({ message: 'Access denied' });
  }
  const settings = await StoreSettings.getSingleton();
  const formattedAddr = formatStoreAddress(settings.address);
  const payload = {
    invoiceNumber: `INV-${order.orderNumber}`,
    store: {
      name: settings.storeName,
      nameHi: settings.storeNameHi || 'खुशी किराना',
      ownerName: settings.ownerName || '',
      address: settings.address,
      formattedAddress: formattedAddr,
      phone: settings.phone,
      whatsappNumber: settings.whatsappNumber,
      gstin: settings.gstin || 'UNREGISTERED'
    },
    customer: order.customer || order.guestContact,
    order: Order.toCustomerDTO(order),
    receiptFooterNote: settings.setupWizard?.receiptFooterNote || 'Thank you for shopping at Khushi Kirana!',
    generatedAt: new Date().toISOString()
  };

  if (req.query.format === 'html') {
    const rowsHtml = (order.orderItems || [])
      .map((it) => `<tr><td>${it.name} (${it.variantLabel})</td><td style="text-align:center">${it.quantity}</td><td style="text-align:right">₹${(it.unitPricePaise / 100).toFixed(2)}</td><td style="text-align:right">₹${(it.lineTotalPaise / 100).toFixed(2)}</td></tr>`)
      .join('');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!doctype html><html><head><meta charset="utf-8"><title>${payload.invoiceNumber}</title><style>body{font-family:sans-serif;max-width:720px;margin:2rem auto;padding:1rem;color:#111}table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{border-bottom:1px solid #ddd;padding:8px;font-size:14px}th{background:#f3f4f6;text-align:left}</style></head><body><h2>${settings.storeName} (${settings.storeNameHi || 'खुशी किराना'}) — Retail Invoice</h2><p><strong>Invoice:</strong> ${payload.invoiceNumber} | <strong>Order:</strong> ${order.orderNumber}<br><strong>Date:</strong> ${new Date(order.createdAt).toLocaleString()}<br><strong>Proprietor:</strong> ${settings.ownerName || ''}<br><strong>Store:</strong> ${formattedAddr || settings.address?.street || ''} (${settings.phone})${settings.gstin ? `<br><strong>GSTIN:</strong> ${settings.gstin}` : ''}</p><table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table><h3 style="text-align:right">Total Payable: ₹${((order.pricing?.totalPayablePaise || 0) / 100).toFixed(2)}</h3><p style="font-size:12px;color:#555">Fulfillment: ${order.fulfillmentType.toUpperCase()} | Payment: ${order.paymentStatus.toUpperCase()} (${order.paymentMethod})</p><p style="font-size:12px;color:#15803d;font-weight:bold">${payload.receiptFooterNote}</p></body></html>`);
  }

  res.json(payload);
};

export const adminRemindPickup = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.fulfillmentType !== 'pickup') {
    return res.status(400).json({ message: 'Pickup reminder is only for pickup orders' });
  }
  order.pickupDetails.reminderSentAt = new Date();
  order.statusHistory.push({
    status: order.fulfillmentStatus,
    note: 'Pickup reminder sent to customer',
    changedBy: req.user._id
  });
  await order.save();

  if (order.customer) {
    await sendNotification({
      recipientId: order.customer,
      recipientRole: 'customer',
      eventType: 'pickup_reminder',
      title: `Pickup Reminder: ${order.orderNumber}`,
      body: `आपका सामान Khushi Kirana पर तैयार है। Bag #${order.pickupDetails?.bagNumber || '-'} | OTP: ${order.pickupDetails?.pickupOtpPlainForCustomer || ''}`,
      dedupeKey: `pickup_remind:${order._id}:${Date.now()}`
    });
  }
  emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, fulfillmentStatus: order.fulfillmentStatus });
  res.json(order);
};

export const adminProposePartialFulfilment = async (req, res) => {
  const { items = [], note = 'Some quantities unavailable' } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });

  let adjustedItemsSubtotal = 0;
  for (const item of order.orderItems) {
    const mod = items.find((m) => String(m.orderItemId) === String(item._id));
    const availQty = mod ? Math.max(0, Math.min(item.quantity, Number(mod.availableQty))) : item.quantity;
    adjustedItemsSubtotal += item.unitPricePaise * availQty;
  }
  const adjustedTotalPaise = Math.max(
    0,
    adjustedItemsSubtotal +
      (order.pricing.deliveryFeePaise || 0) -
      (order.pricing.couponDiscountPaise || 0) -
      (order.pricing.loyaltyDiscountPaise || 0)
  );

  order.partialFulfilmentProposal = {
    status: 'pending_customer_approval',
    proposedAt: new Date(),
    note,
    adjustedTotalPaise,
    items: items.map((m) => ({ orderItemId: m.orderItemId, availableQty: Number(m.availableQty) }))
  };
  await order.save();

  if (order.customer) {
    await sendNotification({
      recipientId: order.customer,
      recipientRole: 'customer',
      eventType: 'partial_fulfilment_proposed',
      title: `Approval Needed for ${order.orderNumber}`,
      body: `${note}. New payable total: ₹${(adjustedTotalPaise / 100).toFixed(2)}.`,
      dedupeKey: `partial:${order._id}:${Date.now()}`
    });
  }
  res.json(order);
};

export const customerRespondPartialFulfilment = async (req, res) => {
  const { approve } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!order.customer || order.customer.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Access denied' });
  }
  if (order.partialFulfilmentProposal?.status !== 'pending_customer_approval') {
    return res.status(400).json({ message: 'No pending partial fulfilment proposal' });
  }

  if (!approve) {
    order.partialFulfilmentProposal.status = 'rejected';
    await order.save();
    // Reuse cancelMyOrder flow safely
    req.body.reason = 'Customer declined partial fulfilment';
    return cancelMyOrder(req, res);
  }

  // Restore unfulfilled item stock & adjust order total
  const itemsToRestore = [];
  for (const item of order.orderItems) {
    const prop = order.partialFulfilmentProposal.items.find((m) => String(m.orderItemId) === String(item._id));
    if (prop && prop.availableQty < item.quantity) {
      const diffQty = item.quantity - prop.availableQty;
      item.cancelledQty = diffQty;
      itemsToRestore.push({
        product: item.product,
        totalBaseQty: item.baseUnitQtyPerItem * diffQty
      });
      item.quantity = prop.availableQty;
      item.lineTotalPaise = item.unitPricePaise * prop.availableQty;
      item.lineSubtotalPaise = item.lineTotalPaise;
    }
  }

  if (itemsToRestore.length > 0) {
    await restoreInventory(itemsToRestore, {
      movementType: 'cancellation_restore',
      referenceType: 'Order',
      referenceId: order._id,
      performedBy: req.user._id,
      note: 'Partial fulfilment adjustment'
    });
  }

  const prevTotal = order.pricing.totalPayablePaise;
  const newTotal = order.partialFulfilmentProposal.adjustedTotalPaise;
  order.pricing.totalPayablePaise = newTotal;
  order.partialFulfilmentProposal.status = 'approved';
  order.statusHistory.push({ status: order.fulfillmentStatus, note: 'Customer approved partial fulfilment', changedBy: req.user._id });
  await order.save();

  if (order.paymentStatus === 'paid' && order.pricing.paidAmountPaise > newTotal) {
    await processOrderRefund({
      orderId: order._id,
      amountPaise: order.pricing.paidAmountPaise - newTotal,
      reason: 'Partial fulfilment difference refund',
      actorId: req.user._id
    });
  } else if (prevTotal > newTotal && order.paymentMethod === 'khata') {
    const diff = prevTotal - newTotal;
    const u = await User.findByIdAndUpdate(order.customer, { $inc: { khataBalancePaise: -diff } }, { new: true });
    await KhataLedgerEntry.create({
      accountType: 'customer',
      customer: order.customer,
      entryType: 'adjustment_credit',
      amountPaise: diff,
      direction: 'credit',
      balanceAfterPaise: u.khataBalancePaise,
      order: order._id,
      note: `Partial fulfilment adjustment on ${order.orderNumber}`,
      recordedBy: req.user._id
    });
  }

  res.json(Order.toCustomerDTO(await Order.findById(order._id)));
};

// ─── SHOPKEEPER ADMIN ORDER MANAGEMENT ───────────────────────────────────────

export const adminGetOrders = async (req, res) => {
  const { fulfillmentType, fulfillmentStatus, paymentStatus } = req.query;
  const query = {};
  if (fulfillmentType) query.fulfillmentType = fulfillmentType;
  if (fulfillmentStatus) query.fulfillmentStatus = fulfillmentStatus;
  if (paymentStatus) query.paymentStatus = paymentStatus;

  const orders = await Order.find(query)
    .populate('customer', 'name phone email customerCode')
    .populate('deliveryDetails.assignedPartner', 'name phone')
    .sort({ createdAt: -1 })
    .limit(200);
  res.json(orders);
};

export const adminUpdateOrderStatus = async (req, res) => {
  try {
    const { fulfillmentStatus, bagNumber, note, assignedPartner } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (fulfillmentStatus) {
      if (order.requiresShopkeeperApproval && order.approvalStatus === 'pending_approval' && fulfillmentStatus !== 'cancelled') {
        return res.status(400).json({
          message: 'This order requires shopkeeper approval before confirmation or packing. Please approve or reject it first.'
        });
      }
      if (!isValidFulfillmentTransition(order.fulfillmentType, order.fulfillmentStatus, fulfillmentStatus)) {
        return res.status(400).json({
          message: `Invalid state transition from "${order.fulfillmentStatus}" to "${fulfillmentStatus}"`
        });
      }
      order.fulfillmentStatus = fulfillmentStatus;
      order.statusHistory.push({
        status: fulfillmentStatus,
        note: note || `Updated to ${fulfillmentStatus}`,
        changedBy: req.user._id
      });

      if (fulfillmentStatus === 'ready_for_pickup' && order.pickupDetails) {
        order.pickupDetails.readyAt = new Date();
        if (bagNumber) order.pickupDetails.bagNumber = bagNumber;
        if (order.customer) {
          await sendNotification({
            recipientId: order.customer,
            recipientRole: 'customer',
            eventType: 'ready_for_pickup',
            title: `आपका सामान तैयार है! (${order.orderNumber})`,
            body: `Your order is packed and ready at Khushi Kirana${order.pickupDetails.bagNumber ? ` (Bag #${order.pickupDetails.bagNumber})` : ''}. Pickup OTP: ${order.pickupDetails.pickupOtpPlainForCustomer}`,
            dedupeKey: `ready_pickup:${order._id}`
          });
        }
      }
    }

    if (bagNumber && order.pickupDetails) {
      order.pickupDetails.bagNumber = bagNumber;
    }
    if (assignedPartner && order.deliveryDetails) {
      order.deliveryDetails.assignedPartner = assignedPartner;
    }

    await order.save();
    emitRealtimeEvent(`order:${order._id}`, 'order:status', {
      orderId: order._id,
      fulfillmentStatus: order.fulfillmentStatus,
      paymentStatus: order.paymentStatus
    });

    await recordAudit({
      actor: req.user,
      action: 'order_status_updated',
      entityType: 'Order',
      entityId: order._id,
      after: { fulfillmentStatus: order.fulfillmentStatus },
      req
    });

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adminTogglePackingItem = async (req, res) => {
  const { itemId, packed } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (order.requiresShopkeeperApproval && order.approvalStatus === 'pending_approval') {
    return res.status(400).json({ message: 'Approve pending order before packing items.' });
  }

  const item = order.orderItems.id(itemId);
  if (!item) return res.status(404).json({ message: 'Order item not found' });
  item.packed = Boolean(packed);

  if (order.fulfillmentStatus === 'placed' || order.fulfillmentStatus === 'confirmed') {
    order.fulfillmentStatus = 'packing';
    order.statusHistory.push({ status: 'packing', note: 'Packing started', changedBy: req.user._id });
  }
  await order.save();
  emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, fulfillmentStatus: order.fulfillmentStatus });
  res.json(order);
};

export const adminVerifyPickupHandover = async (req, res) => {
  try {
    const { otp, qrToken, markStorePaymentCollected = false, storePaymentMethod = 'cash' } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.fulfillmentType !== 'pickup') {
      return res.status(400).json({ message: 'Order is not a pickup order' });
    }
    if (order.requiresShopkeeperApproval && order.approvalStatus === 'pending_approval') {
      return res.status(400).json({ message: 'Order must be approved by shopkeeper before handover.' });
    }

    let verified = false;
    if (qrToken && order.pickupDetails?.pickupQrToken === qrToken.trim()) {
      verified = true;
    } else if (otp && order.pickupDetails?.pickupOtpHash) {
      const hash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
      if (hash === order.pickupDetails.pickupOtpHash) verified = true;
    }

    if (!verified) {
      return res.status(400).json({ message: 'Invalid Pickup OTP or QR code' });
    }

    if (order.paymentStatus === 'unpaid' || order.paymentStatus === 'pending') {
      if (!markStorePaymentCollected) {
        return res.status(400).json({ message: 'Payment is still pending. Collect cash/UPI at counter before handover.' });
      }
      order.paymentStatus = 'paid';
      order.paymentMethod = storePaymentMethod === 'upi' ? 'upi' : 'pay_at_store';
      order.paidAt = new Date();
      order.pricing.paidAmountPaise = order.pricing.totalPayablePaise;

      const resolvedMethod = storePaymentMethod === 'upi' ? 'upi' : 'cash';
      await PaymentTransaction.create({
        order: order._id,
        customer: order.customer || undefined,
        gateway: resolvedMethod === 'upi' ? 'upi_direct' : 'cash',
        mode: config.paymentMode === 'live' ? 'live' : 'test',
        gatewayOrderId: `COUNTER-${order.orderNumber}`,
        gatewayPaymentId: `COUNTER-${order.orderNumber}-${Date.now()}`,
        amountPaise: order.pricing.totalPayablePaise,
        currency: 'INR',
        status: 'captured',
        method: resolvedMethod,
        signatureVerified: true,
        settlementStatus: 'settled',
        metadata: { collectedBy: req.user._id }
      });

      const activeShift = await PosShift.findOne({ status: 'open' });
      if (activeShift) {
        if (resolvedMethod === 'upi') {
          activeShift.upiSalesPaise += order.pricing.totalPayablePaise;
        } else {
          activeShift.cashSalesPaise += order.pricing.totalPayablePaise;
        }
        await activeShift.save();
      }
    }

    order.fulfillmentStatus = 'completed';
    order.pickupDetails.collectedAt = new Date();
    order.statusHistory.push({ status: 'completed', note: 'Verified pickup OTP/QR and handed over to customer', changedBy: req.user._id });
    await order.save();

    // Credit loyalty points upon completion
    if (order.customer && !order.loyaltyCredited) {
      const settings = await StoreSettings.getSingleton();
      if (settings.loyaltyConfig?.enabled) {
        const pts = Math.floor((order.pricing.totalPayablePaise / 10000) * (settings.loyaltyConfig.pointsPer100Rupees || 2));
        if (pts > 0) {
          await User.findByIdAndUpdate(order.customer, { $inc: { loyaltyPoints: pts } });
          order.loyaltyCredited = true;
          await order.save();
        }
      }
    }

    await recordAudit({
      actor: req.user,
      action: 'pickup_verified_completed',
      entityType: 'Order',
      entityId: order._id,
      req
    });
    emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, fulfillmentStatus: 'completed', paymentStatus: order.paymentStatus });
    emitRealtimeEvent('shopkeeper', 'order:updated', { orderId: order._id, fulfillmentStatus: 'completed' });

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ─── DELIVERY PARTNER MODULE (WORKS FOR EXISTING ORDERS EVEN IF DELIVERY DISABLED) ─

export const getAvailableDeliveryOrders = async (_req, res) => {
  const orders = await Order.find({
    fulfillmentType: 'delivery',
    fulfillmentStatus: { $in: ['placed', 'confirmed', 'packing'] },
    'deliveryDetails.assignedPartner': { $exists: false }
  })
    .populate('customer', 'name phone')
    .sort({ createdAt: -1 });
  res.json(orders);
};

export const getAssignedDeliveryOrders = async (req, res) => {
  const orders = await Order.find({
    fulfillmentType: 'delivery',
    'deliveryDetails.assignedPartner': req.user._id
  })
    .populate('customer', 'name phone')
    .sort({ createdAt: -1 });
  res.json(orders);
};

export const selfAssignDeliveryOrder = async (req, res) => {
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      fulfillmentType: 'delivery',
      'deliveryDetails.assignedPartner': { $exists: false }
    },
    {
      $set: {
        'deliveryDetails.assignedPartner': req.user._id,
        'deliveryDetails.partnerEarningPaise': 4500,
        'deliveryDetails.dispatchedAt': new Date(),
        fulfillmentStatus: 'out_for_delivery'
      },
      $push: {
        statusHistory: { status: 'out_for_delivery', note: 'Assigned to delivery partner', changedBy: req.user._id }
      }
    },
    { new: true }
  );
  if (!order) return res.status(400).json({ message: 'Order unavailable or already assigned' });
  res.json(order);
};

export const updateDeliveryOrderStatus = async (req, res) => {
  const { status, deliveryOtp, failedReason } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (
    order.deliveryDetails?.assignedPartner?.toString() !== req.user._id.toString() &&
    !['owner', 'admin', 'staff'].includes(req.user.role)
  ) {
    return res.status(403).json({ message: 'Not assigned to this delivery order' });
  }

  if (status === 'delivered') {
    if (order.deliveryDetails?.deliveryOtpPlain && deliveryOtp !== order.deliveryDetails.deliveryOtpPlain) {
      return res.status(400).json({ message: 'Invalid delivery confirmation OTP' });
    }
    order.fulfillmentStatus = 'delivered';
    order.deliveryDetails.deliveredAt = new Date();
    if (order.paymentMethod === 'cod' || order.paymentMethod === 'upi_on_delivery') {
      order.paymentStatus = 'paid';
      order.paidAt = new Date();
      order.pricing.paidAmountPaise = order.pricing.totalPayablePaise;
    }
  } else if (status === 'failed') {
    order.deliveryDetails.failedReason = failedReason || 'Customer unavailable';
  }
  order.statusHistory.push({ status: order.fulfillmentStatus, note: failedReason || `Delivery ${status}`, changedBy: req.user._id });
  await order.save();
  emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, partialStatus: 'pending_customer_approval' });
  res.json(order);
};

export const submitCustomerUpiReference = async (req, res) => {
  try {
    const { utrRef, referenceNumber } = req.body;
    const ref = String(utrRef || referenceNumber || '').trim().toUpperCase();
    if (!ref || ref.length < 6 || !/^[A-Z0-9-]{6,40}$/.test(ref)) {
      return res.status(400).json({ message: 'Please enter a valid 6–40 character UPI UTR / reference number' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const isOwnerCustomer = order.customer && order.customer.toString() === req.user._id.toString();
    const isAdmin = ['owner', 'admin', 'staff'].includes(req.user.role);
    if (!isOwnerCustomer && !isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (order.paymentMethod !== 'upi_direct') {
      return res.status(400).json({ message: 'Order does not use Direct Merchant UPI payment' });
    }
    if (order.fulfillmentStatus === 'cancelled') {
      return res.status(400).json({ message: 'Cannot submit UPI reference for a cancelled order' });
    }
    if (order.paymentStatus === 'paid') {
      return res.status(400).json({ message: 'Payment is already verified as paid' });
    }

    // Prevent duplicate UTR submission across other orders and verified payment ledger
    const [dupOrderRef, dupTxRef] = await Promise.all([
      Order.findOne({
        _id: { $ne: order._id },
        $or: [
          { 'directUpiDetails.verifiedUtr': ref },
          { 'directUpiDetails.submittedRef': ref }
        ]
      }).lean(),
      PaymentTransaction.findOne({ gateway: 'upi_direct', gatewayPaymentId: ref, order: { $ne: order._id } }).lean()
    ]);
    if (dupOrderRef || dupTxRef) {
      return res.status(409).json({
        message: `Duplicate UTR ${ref}: this transaction reference is already used by another order.`
      });
    }

    // Customer reference submission MUST NEVER mark payment as paid automatically
    order.paymentStatus = 'pending';
    order.directUpiDetails = {
      ...(order.directUpiDetails?.toObject?.() ?? order.directUpiDetails ?? {}),
      submittedRef: ref,
      verificationStatus: 'submitted',
      rejectionReason: ''
    };
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: `Customer submitted UPI ref ${ref} (awaiting shopkeeper bank verification)`,
      changedBy: req.user._id
    });
    await order.save();

    await sendNotification({
      recipientRole: 'shopkeeper',
      eventType: 'upi_reference_submitted',
      title: `Verify UPI Ref: ${order.orderNumber}`,
      body: `Customer submitted UTR ${ref} for ₹${(order.pricing.totalPayablePaise / 100).toFixed(2)}. Check bank/UPI app before marking paid.`,
      dedupeKey: `upi_ref:${order._id}:${ref}`,
      metadata: { orderId: order._id, ref }
    });
    emitRealtimeEvent('shopkeeper', 'order:updated', { orderId: order._id, verificationStatus: 'submitted' });

    res.json({
      message: 'UPI reference submitted. Pending shopkeeper bank verification.',
      order: Order.toCustomerDTO(order)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adminConfirmDirectUpiPayment = async (req, res) => {
  try {
    const { action = 'confirm', verifiedUtr, rejectionReason } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.paymentMethod !== 'upi_direct') {
      return res.status(400).json({ message: 'Order is not a Direct Merchant UPI order' });
    }

    if (action === 'reject') {
      order.paymentStatus = 'pending';
      order.directUpiDetails = {
        ...(order.directUpiDetails?.toObject?.() ?? order.directUpiDetails ?? {}),
        verificationStatus: 'rejected',
        rejectionReason: String(rejectionReason || 'Payment not found in shopkeeper UPI/bank app').trim()
      };
      order.statusHistory.push({
        status: order.fulfillmentStatus,
        note: `Direct UPI verification rejected: ${order.directUpiDetails.rejectionReason}`,
        changedBy: req.user._id
      });
      await order.save();

      await recordAudit({
        actor: req.user,
        action: 'direct_upi_rejected',
        entityType: 'Order',
        entityId: order._id,
        after: { rejectionReason: order.directUpiDetails.rejectionReason },
        req
      });
      if (order.customer) {
        await sendNotification({
          recipientId: order.customer,
          recipientRole: 'customer',
          eventType: 'upi_rejected',
          title: `UPI Verification Pending (${order.orderNumber})`,
          body: order.directUpiDetails.rejectionReason,
          dedupeKey: `upi_rej:${order._id}:${Date.now()}`
        });
      }
      emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, paymentStatus: order.paymentStatus });
      return res.json(order);
    }

    if (order.paymentStatus === 'paid') {
      return res.status(200).json(order);
    }

    const normalizedUtr = String(verifiedUtr || order.directUpiDetails?.submittedRef || '').trim().toUpperCase();
    if (!normalizedUtr || normalizedUtr.length < 6 || !/^[A-Z0-9-]{6,40}$/.test(normalizedUtr)) {
      return res.status(400).json({ message: 'Valid bank-verified UTR / transaction ID (min 6 alphanumeric chars) is required to mark Direct UPI as paid' });
    }

    // Duplicate UTR prevention across orders and payment ledger
    const [dupTx, dupOrder] = await Promise.all([
      PaymentTransaction.findOne({ gateway: 'upi_direct', gatewayPaymentId: normalizedUtr, order: { $ne: order._id } }).lean(),
      Order.findOne({ 'directUpiDetails.verifiedUtr': normalizedUtr, _id: { $ne: order._id } }).lean()
    ]);
    if (dupTx || dupOrder) {
      return res.status(409).json({ message: `Duplicate UTR ${normalizedUtr}: already verified against another order` });
    }

    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    order.pricing.paidAmountPaise = order.pricing.totalPayablePaise;
    order.directUpiDetails = {
      ...(order.directUpiDetails?.toObject?.() ?? order.directUpiDetails ?? {}),
      verifiedUtr: normalizedUtr,
      verificationStatus: 'verified',
      confirmedBy: req.user._id,
      confirmedAt: new Date(),
      rejectionReason: ''
    };
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: `Direct UPI confirmed by shopkeeper (UTR: ${normalizedUtr})`,
      changedBy: req.user._id
    });
    await order.save();

    await PaymentTransaction.create({
      order: order._id,
      customer: order.customer || undefined,
      gateway: 'upi_direct',
      mode: config.paymentMode === 'live' ? 'live' : 'test',
      gatewayOrderId: `UPIDIR-${order.orderNumber}`,
      gatewayPaymentId: normalizedUtr,
      amountPaise: order.pricing.totalPayablePaise,
      currency: 'INR',
      status: 'captured',
      method: 'upi',
      signatureVerified: true,
      settlementStatus: 'settled',
      metadata: { confirmedBy: req.user._id, submittedRef: order.directUpiDetails?.submittedRef || '' }
    });

    const activeShift = await PosShift.findOne({ status: 'open' });
    if (activeShift) {
      activeShift.upiSalesPaise += order.pricing.totalPayablePaise;
      await activeShift.save();
    }

    await recordAudit({
      actor: req.user,
      action: 'direct_upi_confirmed',
      entityType: 'Order',
      entityId: order._id,
      after: { verifiedUtr: normalizedUtr, amountPaise: order.pricing.totalPayablePaise },
      req
    });

    if (order.customer) {
      await sendNotification({
        recipientId: order.customer,
        recipientRole: 'customer',
        eventType: 'payment_confirmed',
        title: `UPI Payment Confirmed (${order.orderNumber})`,
        body: `₹${(order.pricing.totalPayablePaise / 100).toFixed(2)} confirmed by shopkeeper (UTR: ${normalizedUtr}).`,
        dedupeKey: `upi_ok:${order._id}`
      });
    }
    emitRealtimeEvent(`order:${order._id}`, 'order:status', { orderId: order._id, paymentStatus: 'paid' });
    emitRealtimeEvent('shopkeeper', 'order:updated', { orderId: order._id, paymentStatus: 'paid' });

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * Automatically expires stale unapproved/unpaid placed orders past expiresAt and restores reserved inventory.
 */
export async function releaseExpiredOrders() {
  const now = new Date();
  const expiredOrders = await Order.find({
    fulfillmentStatus: 'placed',
    paymentStatus: { $in: ['unpaid', 'pending', 'khata_billed'] },
    expiresAt: { $lte: now },
    stockDeducted: true
  }).limit(50);

  let releasedCount = 0;
  for (const order of expiredOrders) {
    await restoreInventory(order.orderItems, {
      movementType: 'cancellation_restore',
      referenceType: 'Order',
      referenceId: order._id,
      note: 'Order reservation expired automatically'
    });
    order.stockDeducted = false;
    order.fulfillmentStatus = 'cancelled';
    if (order.approvalStatus === 'pending_approval') {
      order.approvalStatus = 'rejected';
      order.rejectedAt = now;
    }
    order.cancellation = {
      reason: 'Order reservation expired automatically',
      cancelledAt: now
    };
    order.statusHistory.push({
      status: 'cancelled',
      note: 'Order reservation expired automatically; reserved stock restored'
    });
    await order.save();

    if (order.paymentMethod === 'khata' && order.paymentStatus === 'khata_billed' && order.customer) {
      const updatedUser = await User.findByIdAndUpdate(
        order.customer,
        { $inc: { khataBalancePaise: -order.pricing.totalPayablePaise } },
        { new: true }
      );
      if (updatedUser) {
        await KhataLedgerEntry.create({
          accountType: 'customer',
          customer: order.customer,
          entryType: 'adjustment_credit',
          amountPaise: order.pricing.totalPayablePaise,
          direction: 'credit',
          balanceAfterPaise: updatedUser.khataBalancePaise,
          order: order._id,
          note: `Expired order ${order.orderNumber} Khata reversal`
        });
      }
    }
    releasedCount += 1;
  }

  return { releasedCount };
}

export const adminApproveOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.fulfillmentStatus === 'cancelled') {
      return res.status(400).json({ message: 'Cancelled orders cannot be approved' });
    }

    order.approvalStatus = 'approved';
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    if (order.fulfillmentStatus === 'placed') {
      order.fulfillmentStatus = 'confirmed';
    }
    order.statusHistory.push({
      status: order.fulfillmentStatus,
      note: req.body?.note || 'Approved by shopkeeper',
      changedBy: req.user._id
    });
    await order.save();

    await recordAudit({
      actor: req.user,
      action: 'order_approved',
      entityType: 'Order',
      entityId: order._id,
      after: { approvalStatus: 'approved', fulfillmentStatus: order.fulfillmentStatus },
      req
    });

    if (order.customer) {
      await sendNotification({
        recipientId: order.customer,
        recipientRole: 'customer',
        eventType: 'order_approved',
        title: `Order Approved (${order.orderNumber})`,
        body: 'Your order has been approved by Khushi Kirana and is being prepared.',
        dedupeKey: `order_approved:${order._id}`
      });
    }
    emitRealtimeEvent(`order:${order._id}`, 'order:status', {
      orderId: order._id,
      approvalStatus: 'approved',
      fulfillmentStatus: order.fulfillmentStatus
    });
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adminRejectOrder = async (req, res) => {
  try {
    const reason = String(req.body?.reason || 'Rejected by shopkeeper verification review').trim();
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['collected', 'delivered', 'completed', 'cancelled'].includes(order.fulfillmentStatus)) {
      return res.status(400).json({ message: `Cannot reject order in status "${order.fulfillmentStatus}"` });
    }

    if (order.stockDeducted) {
      await restoreInventory(order.orderItems, {
        movementType: 'cancellation_restore',
        referenceType: 'Order',
        referenceId: order._id,
        performedBy: req.user._id,
        note: reason
      });
      order.stockDeducted = false;
    }

    order.approvalStatus = 'rejected';
    order.rejectedAt = new Date();
    order.fulfillmentStatus = 'cancelled';
    order.cancellation = {
      reason,
      cancelledAt: new Date(),
      cancelledBy: req.user._id
    };
    order.statusHistory.push({
      status: 'cancelled',
      note: reason,
      changedBy: req.user._id
    });
    await order.save();

    if (order.paymentStatus === 'paid' && order.pricing.paidAmountPaise > 0) {
      await processOrderRefund({
        orderId: order._id,
        amountPaise: order.pricing.paidAmountPaise,
        reason,
        actorId: req.user._id
      });
    } else if (order.paymentMethod === 'khata' && order.paymentStatus === 'khata_billed' && order.customer) {
      const updatedUser = await User.findByIdAndUpdate(
        order.customer,
        { $inc: { khataBalancePaise: -order.pricing.totalPayablePaise } },
        { new: true }
      );
      if (updatedUser) {
        await KhataLedgerEntry.create({
          accountType: 'customer',
          customer: order.customer,
          entryType: 'adjustment_credit',
          amountPaise: order.pricing.totalPayablePaise,
          direction: 'credit',
          balanceAfterPaise: updatedUser.khataBalancePaise,
          order: order._id,
          note: `Rejected order ${order.orderNumber} reversal`,
          recordedBy: req.user._id
        });
      }
    }

    await recordAudit({
      actor: req.user,
      action: 'order_rejected',
      entityType: 'Order',
      entityId: order._id,
      after: { approvalStatus: 'rejected', fulfillmentStatus: 'cancelled', reason },
      req
    });

    emitRealtimeEvent(`order:${order._id}`, 'order:status', {
      orderId: order._id,
      approvalStatus: 'rejected',
      fulfillmentStatus: 'cancelled'
    });
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
