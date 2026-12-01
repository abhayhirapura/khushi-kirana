import mongoose from 'mongoose';

const pricingRuleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  scope: { type: String, enum: ['global', 'category', 'subcategory', 'product'], required: true },
  category: { type: String },
  subcategory: { type: String },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  mode: {
    type: String,
    enum: ['markup_percent', 'gross_margin_percent', 'fixed_profit'],
    default: 'markup_percent'
  },
  value: { type: Number, required: true, min: 0 },
  minProfitPaise: { type: Number, default: 0, min: 0 },
  maxSellingPricePaise: { type: Number, default: 0, min: 0 },
  roundingRule: {
    type: String,
    enum: ['nearest_rupee', 'ceil_rupee', 'nearest_5_rupees', 'psych_9', 'none'],
    default: 'nearest_rupee'
  },
  maxAutoChangePercent: { type: Number, default: 15, min: 0 },
  priority: { type: Number, default: 10 },
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

export const PricingRule = mongoose.model('PricingRule', pricingRuleSchema);

// PRIVATE PRICE AUDIT & ROLLBACK LOG (never exposed to customer API)
const priceHistorySchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  previousPurchaseCostPaise: { type: Number, default: 0 },
  newPurchaseCostPaise: { type: Number, default: 0 },
  previousSellingPricePaise: { type: Number, required: true },
  newSellingPricePaise: { type: Number, required: true },
  changePercent: { type: Number, default: 0 },
  reason: {
    type: String,
    enum: ['invoice_auto', 'manual_override', 'pricing_rule', 'promotion', 'rollback', 'initial'],
    required: true
  },
  status: {
    type: String,
    enum: ['published', 'pending_approval', 'rejected', 'rolled_back'],
    default: 'published',
    index: true
  },
  ruleApplied: { type: mongoose.Schema.Types.ObjectId, ref: 'PricingRule' },
  invoiceRef: { type: mongoose.Schema.Types.ObjectId, ref: 'SupplierInvoice' },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String, default: '' }
}, {
  timestamps: true
});

export const PriceHistory = mongoose.model('PriceHistory', priceHistorySchema);
