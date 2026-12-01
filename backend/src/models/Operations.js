import mongoose from 'mongoose';

const posShiftSchema = new mongoose.Schema({
  cashier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  openedAt: { type: Date, default: Date.now },
  closedAt: { type: Date },
  openingCashPaise: { type: Number, required: true, min: 0 },
  expectedClosingCashPaise: { type: Number, default: 0 },
  actualClosingCashPaise: { type: Number },
  cashSalesPaise: { type: Number, default: 0 },
  upiSalesPaise: { type: Number, default: 0 },
  khataSalesPaise: { type: Number, default: 0 },
  returnsPaise: { type: Number, default: 0 },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  notes: { type: String, default: '' }
}, { timestamps: true });

export const PosShift = mongoose.model('PosShift', posShiftSchema);

const expenseSchema = new mongoose.Schema({
  category: {
    type: String,
    enum: ['Rent', 'Electricity', 'Salary', 'Transport', 'Packaging', 'Maintenance', 'Other'],
    required: true
  },
  title: { type: String, required: true, trim: true },
  amountPaise: { type: Number, required: true, min: 1 },
  paymentMode: { type: String, enum: ['cash', 'upi', 'bank'], default: 'cash' },
  incurredAt: { type: Date, default: Date.now },
  notes: { type: String, default: '' },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const Expense = mongoose.model('Expense', expenseSchema);

const couponSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  description: { type: String, default: '' },
  discountType: { type: String, enum: ['percent', 'flat_paise'], default: 'percent' },
  value: { type: Number, required: true, min: 1 },
  maxDiscountPaise: { type: Number, default: 0 },
  minOrderPaise: { type: Number, default: 0 },
  validFrom: { type: Date, default: Date.now },
  validUntil: { type: Date },
  usageLimit: { type: Number, default: 0 }, // 0 = unlimited
  usedCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export const Coupon = mongoose.model('Coupon', couponSchema);

const reviewSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 1000 },
  verifiedPurchase: { type: Boolean, default: true }
}, { timestamps: true });

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
export const Review = mongoose.model('Review', reviewSchema);

const notificationLogSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  recipientRole: { type: String, enum: ['customer', 'shopkeeper', 'delivery'], default: 'customer' },
  channel: { type: String, enum: ['in_app', 'push', 'sms', 'whatsapp', 'email'], default: 'in_app' },
  eventType: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  dedupeKey: { type: String, unique: true, sparse: true },
  status: { type: String, enum: ['queued', 'sent', 'failed', 'read'], default: 'sent' },
  metadata: { type: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

export const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorRole: { type: String },
  action: { type: String, required: true, index: true },
  entityType: { type: String, required: true },
  entityId: { type: String },
  before: { type: mongoose.Schema.Types.Mixed },
  after: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  userAgent: { type: String }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model('AuditLog', auditLogSchema);

const aiProcessingJobSchema = new mongoose.Schema({
  jobType: { type: String, enum: ['invoice_scan', 'voice_purchase', 'categorize', 'shopping_list', 'assistant'], required: true },
  status: { type: String, enum: ['pending', 'completed', 'needs_review', 'failed'], default: 'completed' },
  provider: { type: String, default: 'deterministic' },
  inputSummary: { type: String },
  outputSummary: { type: mongoose.Schema.Types.Mixed },
  confidence: { type: Number, default: 1.0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const AiProcessingJob = mongoose.model('AiProcessingJob', aiProcessingJobSchema);

const shoppingListSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, default: 'Family Monthly List' },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: String },
    nameText: { type: String },
    quantity: { type: Number, default: 1 }
  }]
}, { timestamps: true });

export const ShoppingList = mongoose.model('ShoppingList', shoppingListSchema);

const rationSubscriptionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, default: 'Monthly Kirana Ration' },
  frequency: { type: String, enum: ['weekly', 'biweekly', 'monthly'], default: 'monthly' },
  fulfillmentType: { type: String, enum: ['pickup', 'delivery'], default: 'pickup' },
  pickupSlot: { type: String, default: 'Morning (08:00 AM - 11:00 AM)' },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: String },
    quantity: { type: Number, required: true, min: 1 }
  }],
  nextRunAt: { type: Date, required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export const RationSubscription = mongoose.model('RationSubscription', rationSubscriptionSchema);

const productRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  customerPhone: { type: String },
  requestedItemName: { type: String, required: true, trim: true },
  preferredQty: { type: String, default: '' },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'reviewed', 'stocked', 'rejected_prohibited'], default: 'pending' }
}, { timestamps: true });

export const ProductRequest = mongoose.model('ProductRequest', productRequestSchema);

const backInStockAlertSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  notified: { type: Boolean, default: false }
}, { timestamps: true });

backInStockAlertSchema.index({ product: 1, user: 1 }, { unique: true });
export const BackInStockAlert = mongoose.model('BackInStockAlert', backInStockAlertSchema);
