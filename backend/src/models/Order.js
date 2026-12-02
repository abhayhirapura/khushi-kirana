import mongoose from 'mongoose';
import {
  FULFILLMENT_TYPES,
  FULFILLMENT_STATUSES,
  PAYMENT_STATUSES
} from '@khushi/shared';

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: String },
  variantLabel: { type: String, required: true },
  name: { type: String, required: true },
  image: { type: String, required: true },
  category: { type: String, required: true },
  subcategory: { type: String },
  quantity: { type: Number, required: true, min: 1 },
  baseUnit: { type: String, enum: ['g', 'ml', 'unit'], required: true },
  baseUnitQtyPerItem: { type: Number, required: true, min: 1 },
  totalBaseQty: { type: Number, required: true, min: 1 },
  mrpPaise: { type: Number, required: true, min: 0 },
  unitPricePaise: { type: Number, required: true, min: 0 },
  lineSubtotalPaise: { type: Number, required: true, min: 0 },
  taxRateBps: { type: Number, default: 0 },
  taxPaise: { type: Number, default: 0 },
  lineTotalPaise: { type: Number, required: true, min: 0 },
  // Private COGS snapshot at time of sale (never sent to customer)
  costSnapshotPaise: { type: Number, default: 0 },
  packed: { type: Boolean, default: false },
  cancelledQty: { type: Number, default: 0, min: 0 }
});

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, index: true },
  trackingId: { type: String, unique: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  guestContact: {
    name: { type: String, trim: true },
    phone: { type: String, trim: true },
    verified: { type: Boolean, default: false }
  },
  source: { type: String, enum: ['web', 'mobile', 'pos'], default: 'web' },
  fulfillmentType: { type: String, enum: FULFILLMENT_TYPES, required: true, default: 'pickup' },
  fulfillmentStatus: { type: String, enum: FULFILLMENT_STATUSES, required: true, default: 'placed', index: true },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true, default: 'unpaid', index: true },
  paymentMethod: {
    type: String,
    enum: ['razorpay', 'pay_at_store', 'cod', 'upi_on_delivery', 'upi_direct', 'khata', 'cash', 'upi', 'split'],
    required: true,
    default: 'pay_at_store'
  },

  directUpiDetails: {
    merchantUpiId: { type: String, default: '' },
    merchantPayeeName: { type: String, default: '' },
    upiUri: { type: String, default: '' },
    qrCodeDataUrl: { type: String, default: '' },
    submittedRef: { type: String, default: '' },
    verifiedUtr: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['none', 'awaiting_payment', 'submitted', 'pending_shopkeeper_verification', 'verified', 'rejected'],
      default: 'none'
    },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedAt: { type: Date },
    rejectionReason: { type: String, default: '' }
  },

  orderItems: { type: [orderItemSchema], validate: [(v) => v.length > 0, 'Order must contain items'] },

  pricing: {
    itemsSubtotalPaise: { type: Number, required: true, min: 0 },
    mrpSavingsPaise: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: '' },
    couponDiscountPaise: { type: Number, default: 0, min: 0 },
    loyaltyPointsUsed: { type: Number, default: 0, min: 0 },
    loyaltyDiscountPaise: { type: Number, default: 0, min: 0 },
    taxPaise: { type: Number, default: 0, min: 0 },
    deliveryFeePaise: { type: Number, default: 0, min: 0 },
    totalPayablePaise: { type: Number, required: true, min: 0 },
    paidAmountPaise: { type: Number, default: 0, min: 0 },
    refundedAmountPaise: { type: Number, default: 0, min: 0 }
  },

  pickupDetails: {
    slot: { type: String, default: 'Express (15-25 mins)' },
    scheduledDate: { type: String },
    bagNumber: { type: String, default: '' },
    pickupOtpHash: { type: String },
    pickupOtpLast4Hint: { type: String }, // stored only as safe masked or customer-shown code via secure endpoint
    pickupOtpPlainForCustomer: { type: String }, // short-lived OTP shown only to order owner & verifier
    pickupQrToken: { type: String, index: true },
    familyPickupName: { type: String, default: '' },
    familyPickupPhone: { type: String, default: '' },
    readyAt: { type: Date },
    collectedAt: { type: Date },
    reminderSentAt: { type: Date }
  },

  deliveryDetails: {
    address: {
      recipientName: String,
      phone: String,
      village: String,
      mohalla: String,
      street: String,
      landmark: String,
      city: String,
      district: String,
      state: String,
      zipCode: String
    },
    slot: { type: String },
    scheduledDate: { type: String },
    instructions: { type: String, default: '' },
    assignedPartner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    partnerEarningPaise: { type: Number, default: 0 },
    deliveryOtpPlain: { type: String },
    dispatchedAt: { type: Date },
    deliveredAt: { type: Date },
    failedReason: { type: String }
  },

  splitPayments: [{
    method: { type: String, enum: ['cash', 'upi', 'khata', 'razorpay'] },
    amountPaise: { type: Number, min: 0 }
  }],

  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String },
  paidAt: { type: Date },

  idempotencyKey: { type: String, unique: true, sparse: true },
  itemsFingerprint: { type: String, index: true },
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockReservation' },
  stockDeducted: { type: Boolean, default: false },
  loyaltyCredited: { type: Boolean, default: false },

  requiresShopkeeperApproval: { type: Boolean, default: false, index: true },
  approvalStatus: {
    type: String,
    enum: ['not_required', 'pending_approval', 'approved', 'rejected'],
    default: 'not_required',
    index: true
  },
  approvalReason: { type: String, default: '' },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  rejectedAt: { type: Date },
  expiresAt: { type: Date, index: true },

  statusHistory: [{
    status: String,
    note: String,
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now }
  }],

  cancellation: {
    reason: String,
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },

  partialFulfilmentProposal: {
    status: { type: String, enum: ['none', 'pending_customer_approval', 'approved', 'rejected'], default: 'none' },
    proposedAt: Date,
    note: String,
    adjustedTotalPaise: Number,
    items: [{
      orderItemId: mongoose.Schema.Types.ObjectId,
      availableQty: Number
    }]
  }
}, {
  timestamps: true
});

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ fulfillmentType: 1, fulfillmentStatus: 1 });

orderSchema.pre('save', function (next) {
  if (!this.orderNumber) {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.orderNumber = `KK-${ymd}-${rand}`;
  }
  if (!this.trackingId) {
    this.trackingId = `KKT-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
  }
  next();
});

orderSchema.statics.toCustomerDTO = function (doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const items = (obj.orderItems || []).map((it) => ({
    _id: it._id,
    product: it.product,
    variantId: it.variantId,
    variantLabel: it.variantLabel,
    name: it.name,
    image: it.image,
    category: it.category,
    quantity: it.quantity,
    baseUnit: it.baseUnit,
    baseUnitQtyPerItem: it.baseUnitQtyPerItem,
    mrpPaise: it.mrpPaise,
    unitPricePaise: it.unitPricePaise,
    lineSubtotalPaise: it.lineSubtotalPaise,
    taxRateBps: it.taxRateBps,
    taxPaise: it.taxPaise,
    lineTotalPaise: it.lineTotalPaise,
    packed: Boolean(it.packed),
    cancelledQty: it.cancelledQty || 0
  }));

  return {
    _id: obj._id,
    orderNumber: obj.orderNumber,
    trackingId: obj.trackingId,
    source: obj.source,
    fulfillmentType: obj.fulfillmentType,
    fulfillmentStatus: obj.fulfillmentStatus,
    paymentStatus: obj.paymentStatus,
    paymentMethod: obj.paymentMethod,
    orderItems: items,
    pricing: obj.pricing,
    pickupDetails: obj.fulfillmentType === 'pickup' ? {
      slot: obj.pickupDetails?.slot,
      scheduledDate: obj.pickupDetails?.scheduledDate,
      bagNumber: obj.pickupDetails?.bagNumber,
      pickupOtp: obj.pickupDetails?.pickupOtpPlainForCustomer,
      pickupQrToken: obj.pickupDetails?.pickupQrToken,
      familyPickupName: obj.pickupDetails?.familyPickupName,
      readyAt: obj.pickupDetails?.readyAt,
      collectedAt: obj.pickupDetails?.collectedAt
    } : undefined,
    deliveryDetails: obj.fulfillmentType === 'delivery' ? {
      address: obj.deliveryDetails?.address,
      slot: obj.deliveryDetails?.slot,
      scheduledDate: obj.deliveryDetails?.scheduledDate,
      instructions: obj.deliveryDetails?.instructions,
      deliveryOtp: obj.deliveryDetails?.deliveryOtpPlain,
      dispatchedAt: obj.deliveryDetails?.dispatchedAt,
      deliveredAt: obj.deliveryDetails?.deliveredAt
    } : undefined,
    statusHistory: obj.statusHistory || [],
    directUpiDetails: obj.paymentMethod === 'upi_direct' && obj.directUpiDetails ? {
      merchantUpiId: obj.directUpiDetails.merchantUpiId,
      merchantPayeeName: obj.directUpiDetails.merchantPayeeName,
      upiUri: obj.directUpiDetails.upiUri,
      qrCodeDataUrl: obj.directUpiDetails.qrCodeDataUrl,
      submittedRef: obj.directUpiDetails.submittedRef,
      verifiedUtr: obj.directUpiDetails.verifiedUtr,
      verificationStatus: obj.directUpiDetails.verificationStatus,
      confirmedAt: obj.directUpiDetails.confirmedAt,
      rejectionReason: obj.directUpiDetails.rejectionReason
    } : undefined,
    partialFulfilmentProposal: obj.partialFulfilmentProposal?.status && obj.partialFulfilmentProposal.status !== 'none'
      ? obj.partialFulfilmentProposal
      : undefined,
    requiresShopkeeperApproval: Boolean(obj.requiresShopkeeperApproval),
    approvalStatus: obj.approvalStatus || 'not_required',
    approvalReason: obj.approvalReason || '',
    expiresAt: obj.expiresAt || undefined,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  };
};

const Order = mongoose.model('Order', orderSchema);
export default Order;
