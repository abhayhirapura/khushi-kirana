import mongoose from 'mongoose';

const inventoryBatchSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  batchNumber: { type: String, required: true, trim: true },
  mfgDate: { type: Date },
  expiryDate: { type: Date, index: true },
  initialBaseQty: { type: Number, required: true, min: 0 },
  remainingBaseQty: { type: Number, required: true, min: 0 },
  purchaseCostPaisePerRef: { type: Number, required: true, min: 0 },
  costReferenceBaseQty: { type: Number, required: true, default: 1000, min: 1 },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'SupplierInvoice' },
  status: { type: String, enum: ['active', 'depleted', 'expired', 'returned'], default: 'active' }
}, {
  timestamps: true
});

inventoryBatchSchema.index({ product: 1, status: 1, expiryDate: 1, createdAt: 1 });

export const InventoryBatch = mongoose.model('InventoryBatch', inventoryBatchSchema);

const stockMovementSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  batch: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryBatch' },
  type: {
    type: String,
    required: true,
    enum: [
      'purchase',
      'sale_online',
      'sale_pos',
      'reservation_lock',
      'reservation_release',
      'cancellation_restore',
      'return_customer',
      'return_supplier',
      'damage',
      'wastage',
      'adjustment',
      'reconciliation',
      'rollback'
    ]
  },
  deltaBaseQty: { type: Number, required: true }, // positive or negative
  previousBaseQty: { type: Number, required: true },
  newBaseQty: { type: Number, required: true },
  unitCostPaise: { type: Number, default: 0 },
  referenceType: { type: String }, // 'Order', 'SupplierInvoice', 'PosTransaction', 'Manual'
  referenceId: { type: mongoose.Schema.Types.ObjectId },
  note: { type: String, default: '' },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true
});

stockMovementSchema.index({ product: 1, createdAt: -1 });
export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);

const stockReservationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    baseQty: { type: Number, required: true, min: 1 }
  }],
  status: { type: String, enum: ['active', 'committed', 'released', 'expired'], default: 'active', index: true },
  expiresAt: { type: Date, required: true, index: true }
}, {
  timestamps: true
});

export const StockReservation = mongoose.model('StockReservation', stockReservationSchema);
