import mongoose from 'mongoose';

const paymentTransactionSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  gateway: { type: String, enum: ['razorpay', 'cash', 'upi_direct', 'khata'], required: true },
  mode: { type: String, enum: ['test', 'live'], required: true },
  method: { type: String, default: 'upi' },
  amountPaise: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR' },
  status: {
    type: String,
    enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'],
    default: 'created',
    index: true
  },
  gatewayOrderId: { type: String, index: true },
  gatewayPaymentId: { type: String, unique: true, sparse: true },
  signatureVerified: { type: Boolean, default: false },
  settlementStatus: { type: String, enum: ['pending', 'settled', 'not_applicable'], default: 'pending' },
  idempotencyKey: { type: String, unique: true, sparse: true },
  failureReason: { type: String },
  metadata: { type: mongoose.Schema.Types.Mixed }
}, {
  timestamps: true
});

export const PaymentTransaction = mongoose.model('PaymentTransaction', paymentTransactionSchema);

const refundSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  paymentTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentTransaction' },
  amountPaise: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'processed', 'failed'], default: 'pending' },
  gatewayRefundId: { type: String },
  refundMethod: { type: String, enum: ['razorpay', 'cash', 'khata_credit', 'store_credit'], default: 'razorpay' },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date }
}, {
  timestamps: true
});

export const Refund = mongoose.model('Refund', refundSchema);

const webhookEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  gateway: { type: String, default: 'razorpay' },
  eventType: { type: String, required: true },
  payloadHash: { type: String, required: true },
  processed: { type: Boolean, default: false },
  processedAt: { type: Date }
}, {
  timestamps: true
});

export const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema);
