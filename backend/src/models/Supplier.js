import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  contactPerson: { type: String, trim: true, default: '' },
  phone: { type: String, required: true, trim: true },
  whatsapp: { type: String, trim: true },
  email: { type: String, trim: true, lowercase: true },
  gstin: { type: String, trim: true },
  address: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: 'Jaipur' },
  categoriesSupplied: [{ type: String }],
  outstandingBalancePaise: { type: Number, default: 0 },
  reliabilityScore: { type: Number, default: 4.5, min: 1, max: 5 },
  avgTransportCostPaise: { type: Number, default: 0 },
  paymentTermsDays: { type: Number, default: 15 },
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true
});

export const Supplier = mongoose.model('Supplier', supplierSchema);

const invoiceLineSchema = new mongoose.Schema({
  rawText: { type: String },
  extractedName: { type: String, required: true },
  matchedProduct: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  suggestedCategory: { type: String },
  suggestedSubcategory: { type: String },
  isNewProduct: { type: Boolean, default: false },
  isProhibited: { type: Boolean, default: false },
  prohibitedReason: { type: String },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, default: 'unit' },
  baseUnitQty: { type: Number, default: 0 },
  purchaseRatePaise: { type: Number, required: true, min: 0 },
  discountPaise: { type: Number, default: 0 },
  taxPaise: { type: Number, default: 0 },
  lineTotalPaise: { type: Number, required: true, min: 0 },
  mrpPaise: { type: Number, default: 0 },
  batchNumber: { type: String },
  expiryDate: { type: Date },
  confidence: { type: Number, default: 0.85, min: 0, max: 1 },
  needsReview: { type: Boolean, default: false },
  reviewReason: { type: String, default: '' },
  approved: { type: Boolean, default: false }
});

const supplierInvoiceSchema = new mongoose.Schema({
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  supplierNameRaw: { type: String, default: 'Local Supplier' },
  documentType: {
    type: String,
    enum: ['gst_invoice', 'non_gst_invoice', 'kachha_bill', 'handwritten', 'whatsapp_image', 'pdf', 'csv_excel', 'voice_voucher'],
    required: true
  },
  isTaxInvoiceValidForITC: { type: Boolean, default: false },
  invoiceNumber: { type: String, trim: true, index: true },
  invoiceDate: { type: Date, default: Date.now },
  documentHash: { type: String, index: true },
  originalFileName: { type: String },
  originalFilePath: { type: String },
  aiProviderUsed: { type: String, default: 'local_ocr_deterministic' },
  rawExtractedText: { type: String },
  items: [invoiceLineSchema],
  declaredSubtotalPaise: { type: Number, default: 0 },
  computedSubtotalPaise: { type: Number, default: 0 },
  taxTotalPaise: { type: Number, default: 0 },
  transportCostPaise: { type: Number, default: 0 },
  declaredTotalPaise: { type: Number, default: 0 },
  computedTotalPaise: { type: Number, default: 0 },
  totalMismatchPaise: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid' },
  paidAmountPaise: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['pending_review', 'approved_applied', 'partially_approved', 'rejected', 'rolled_back'],
    default: 'pending_review',
    index: true
  },
  duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'SupplierInvoice' },
  appliedMovementIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'StockMovement' }],
  appliedPriceHistoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'PriceHistory' }],
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  appliedAt: { type: Date },
  rolledBackAt: { type: Date }
}, {
  timestamps: true
});

supplierInvoiceSchema.index({ supplierNameRaw: 1, invoiceNumber: 1 });
export const SupplierInvoice = mongoose.model('SupplierInvoice', supplierInvoiceSchema);

const purchaseOrderSchema = new mongoose.Schema({
  poNumber: { type: String, unique: true },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, default: 'kg' },
    expectedRatePaise: { type: Number, required: true, min: 0 }
  }],
  expectedTotalPaise: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'approved', 'sent', 'received', 'cancelled'], default: 'draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

purchaseOrderSchema.pre('save', function (next) {
  if (!this.poNumber) {
    this.poNumber = `PO-${Date.now().toString(36).toUpperCase()}`;
  }
  next();
});

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
