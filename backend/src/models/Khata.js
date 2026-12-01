import mongoose from 'mongoose';

/**
 * Append-only Digital Khata financial ledger.
 * Historical entries are never overwritten; corrections create reversal/adjustment entries.
 */
const khataLedgerEntrySchema = new mongoose.Schema({
  accountType: { type: String, enum: ['customer', 'supplier'], required: true, default: 'customer' },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', index: true },
  entryType: {
    type: String,
    enum: ['credit_purchase', 'repayment_cash', 'repayment_online', 'adjustment_credit', 'adjustment_debit', 'supplier_bill', 'supplier_payment'],
    required: true
  },
  amountPaise: { type: Number, required: true, min: 1 },
  direction: { type: String, enum: ['debit', 'credit'], required: true }, // debit increases customer udhaar owed; credit reduces it
  balanceAfterPaise: { type: Number, required: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  invoiceRef: { type: mongoose.Schema.Types.ObjectId, ref: 'SupplierInvoice' },
  paymentTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentTransaction' },
  dueDate: { type: Date },
  note: { type: String, default: '' },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  idempotencyKey: { type: String, unique: true, sparse: true }
}, {
  timestamps: true
});

khataLedgerEntrySchema.index({ customer: 1, createdAt: -1 });
khataLedgerEntrySchema.index({ supplier: 1, createdAt: -1 });

// Prevent silent mutation of historical ledger entries
khataLedgerEntrySchema.pre('findOneAndUpdate', function () {
  throw new Error('Khata ledger entries are append-only and cannot be modified');
});

export const KhataLedgerEntry = mongoose.model('KhataLedgerEntry', khataLedgerEntrySchema);
