import Razorpay from 'razorpay';
import crypto from 'crypto';
import { config } from '../config/env.js';
import Order from '../models/Order.js';
import { PaymentTransaction, Refund, WebhookEvent } from '../models/Payment.js';
import { sendNotification } from './notificationService.js';

let razorpayClient = null;
if (config.razorpayKeyId && config.razorpayKeySecret && !config.razorpayKeyId.includes('your_razorpay')) {
  try {
    razorpayClient = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret
    });
  } catch (err) {
    console.error('[RAZORPAY_INIT_ERROR]', err.message);
  }
}

export function getPaymentCapabilities() {
  const hasRealKeys = Boolean(razorpayClient);
  return {
    mode: config.paymentMode,
    gatewayConfigured: hasRealKeys,
    canAcceptLiveOnlinePayments: config.paymentMode === 'live' ? hasRealKeys : true,
    razorpayKeyId: hasRealKeys ? config.razorpayKeyId : null
  };
}

/**
 * Creates a backend-calculated Razorpay payment order tied directly to an Order document.
 * NEVER trusts frontend-supplied amounts.
 */
export async function createGatewayOrderForOrder({ orderId, userId, idempotencyKey = null }) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  }
  if (userId && order.customer && order.customer.toString() !== userId.toString()) {
    throw Object.assign(new Error('Not authorized to pay for this order'), { statusCode: 403 });
  }
  if (order.paymentStatus === 'paid') {
    throw Object.assign(new Error('Order is already paid'), { statusCode: 400 });
  }

  const amountPaise = order.pricing.totalPayablePaise - (order.pricing.paidAmountPaise || 0);
  if (amountPaise <= 0) {
    throw Object.assign(new Error('No remaining payable amount on this order'), { statusCode: 400 });
  }

  // Idempotent return if active transaction already created for this key
  if (idempotencyKey) {
    const existingTx = await PaymentTransaction.findOne({ idempotencyKey });
    if (existingTx) {
      return {
        gatewayOrderId: existingTx.gatewayOrderId,
        amountPaise: existingTx.amountPaise,
        currency: existingTx.currency,
        mode: existingTx.mode,
        keyId: config.razorpayKeyId || null,
        transactionId: existingTx._id
      };
    }
  }

  // Strictly block simulated payments if live mode is configured without valid Razorpay credentials
  if (config.paymentMode === 'live' && !razorpayClient) {
    throw Object.assign(
      new Error('Online payment gateway is currently unavailable in live mode (missing merchant credentials). Please pay at shop or configure Razorpay keys.'),
      { statusCode: 503 }
    );
  }

  let gatewayOrder;
  let mode = config.paymentMode;

  if (razorpayClient) {
    gatewayOrder = await razorpayClient.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: {
        internalOrderId: order._id.toString(),
        orderNumber: order.orderNumber
      }
    });
  } else {
    // Explicit test mode ONLY when PAYMENT_MODE=test
    mode = 'test';
    gatewayOrder = {
      id: `order_test_${crypto.randomBytes(6).toString('hex')}`,
      amount: amountPaise,
      currency: 'INR',
      receipt: order.orderNumber
    };
  }

  order.razorpayOrderId = gatewayOrder.id;
  order.paymentStatus = 'pending';
  await order.save();

  const tx = await PaymentTransaction.create({
    order: order._id,
    customer: order.customer || undefined,
    gateway: 'razorpay',
    mode,
    amountPaise,
    currency: 'INR',
    status: 'created',
    gatewayOrderId: gatewayOrder.id,
    idempotencyKey: idempotencyKey || undefined
  });

  return {
    gatewayOrderId: gatewayOrder.id,
    amountPaise,
    currency: 'INR',
    mode,
    keyId: razorpayClient ? config.razorpayKeyId : 'rzp_test_mode',
    transactionId: tx._id
  };
}

/**
 * Verifies payment deterministically using HMAC-SHA256 signature.
 * Test-mode signature verification works ONLY when mode === 'test' and uses an explicit HMAC test secret.
 */
export async function verifyGatewayPayment({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  userId = null
}) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw Object.assign(new Error('Order not found'), { statusCode: 404 });
  }
  if (userId && order.customer && order.customer.toString() !== userId.toString()) {
    throw Object.assign(new Error('Not authorized'), { statusCode: 403 });
  }

  // Idempotency: if this exact paymentId is already captured, return success without duplicating records
  const alreadyCaptured = await PaymentTransaction.findOne({
    gatewayPaymentId: razorpayPaymentId,
    status: 'captured'
  });
  if (alreadyCaptured && order.paymentStatus === 'paid') {
    return { alreadyProcessed: true, order, transaction: alreadyCaptured };
  }

  if (order.razorpayOrderId && razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
    throw Object.assign(new Error('Payment order mismatch'), { statusCode: 400 });
  }

  const tx = await PaymentTransaction.findOne({
    order: order._id,
    gatewayOrderId: razorpayOrderId || order.razorpayOrderId
  }).sort({ createdAt: -1 });

  if (!tx) {
    throw Object.assign(new Error('Payment transaction record not found'), { statusCode: 404 });
  }

  // Strictly forbid test bypass in live mode
  if (config.paymentMode === 'live' && (!razorpayClient || tx.mode === 'test')) {
    throw Object.assign(new Error('Test payment verification rejected in live mode'), { statusCode: 403 });
  }

  const secret = tx.mode === 'live' || razorpayClient
    ? config.razorpayKeySecret
    : `test_secret_${config.jwtSecret.slice(0, 16)}`;

  const payload = `${tx.gatewayOrderId}|${razorpayPaymentId}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

  const sigBuf = Buffer.from(String(razorpaySignature || ''));
  const expBuf = Buffer.from(expectedSig);
  const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  if (!valid) {
    tx.status = 'failed';
    tx.failureReason = 'Invalid cryptographic payment signature';
    await tx.save();

    order.paymentStatus = 'failed';
    await order.save();
    throw Object.assign(new Error('Payment signature verification failed'), { statusCode: 400 });
  }

  tx.gatewayPaymentId = razorpayPaymentId;
  tx.signatureVerified = true;
  tx.status = 'captured';
  tx.settlementStatus = tx.mode === 'live' ? 'pending' : 'not_applicable';
  await tx.save();

  order.paymentStatus = 'paid';
  order.razorpayPaymentId = razorpayPaymentId;
  order.paidAt = new Date();
  order.pricing.paidAmountPaise = tx.amountPaise;
  if (order.fulfillmentStatus === 'placed') {
    order.fulfillmentStatus = 'confirmed';
    order.statusHistory.push({ status: 'confirmed', note: 'Payment verified online' });
  }
  await order.save();

  if (order.customer) {
    await sendNotification({
      recipientId: order.customer,
      recipientRole: 'customer',
      eventType: 'payment_confirmed',
      title: `Payment Received for ${order.orderNumber}`,
      body: `₹${(tx.amountPaise / 100).toFixed(2)} received securely.`,
      dedupeKey: `pay_ok:${order._id}:${razorpayPaymentId}`
    });
  }

  return { alreadyProcessed: false, order, transaction: tx };
}

/**
 * Generates a deterministic HMAC signature for test mode harness/UI ONLY when PAYMENT_MODE=test and no live keys.
 */
export function signTestPaymentPayload(razorpayOrderId, razorpayPaymentId) {
  if (config.paymentMode === 'live' || razorpayClient) {
    throw new Error('Test payment signing disabled when live gateway is active');
  }
  const secret = `test_secret_${config.jwtSecret.slice(0, 16)}`;
  return crypto.createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
}

/**
 * Handles Razorpay webhooks with HMAC-SHA256 verification and idempotent event deduplication.
 */
export async function processRazorpayWebhook({ rawBody, signature, eventIdHeader }) {
  const webhookSecret = config.razorpayWebhookSecret || (config.paymentMode === 'test' ? `whsec_test_${config.jwtSecret.slice(0, 16)}` : '');
  if (!webhookSecret) {
    throw Object.assign(new Error('Webhook secret not configured'), { statusCode: 500 });
  }

  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const sigBuf = Buffer.from(String(signature || ''));
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw Object.assign(new Error('Invalid webhook signature'), { statusCode: 400 });
  }

  const event = JSON.parse(rawBody.toString('utf8'));
  const eventId = eventIdHeader || event.id || `${event.event}_${event.payload?.payment?.entity?.id || Date.now()}`;
  const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

  // Idempotency guard against duplicate webhook deliveries
  try {
    await WebhookEvent.create({
      eventId,
      eventType: event.event,
      payloadHash,
      processed: false
    });
  } catch (err) {
    if (err.code === 11000) {
      return { duplicate: true, eventId };
    }
    throw err;
  }

  const paymentEntity = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && paymentEntity) {
    const tx = await PaymentTransaction.findOne({ gatewayOrderId: paymentEntity.order_id });
    if (tx && tx.status !== 'captured') {
      // Validate amount and currency match
      if (paymentEntity.amount === tx.amountPaise && paymentEntity.currency === tx.currency) {
        tx.status = 'captured';
        tx.gatewayPaymentId = paymentEntity.id;
        tx.signatureVerified = true;
        await tx.save();

        const order = await Order.findById(tx.order);
        if (order && order.paymentStatus !== 'paid') {
          order.paymentStatus = 'paid';
          order.razorpayPaymentId = paymentEntity.id;
          order.paidAt = new Date();
          order.pricing.paidAmountPaise = tx.amountPaise;
          if (order.fulfillmentStatus === 'placed') {
            order.fulfillmentStatus = 'confirmed';
            order.statusHistory.push({ status: 'confirmed', note: 'Payment confirmed via webhook' });
          }
          await order.save();
        }
      }
    }
  } else if (event.event === 'payment.failed' && paymentEntity) {
    const tx = await PaymentTransaction.findOne({ gatewayOrderId: paymentEntity.order_id });
    if (tx && tx.status !== 'captured') {
      tx.status = 'failed';
      tx.failureReason = paymentEntity.error_description || 'Payment failed';
      await tx.save();

      await Order.findByIdAndUpdate(tx.order, { paymentStatus: 'failed' });
    }
  }

  await WebhookEvent.updateOne({ eventId }, { processed: true, processedAt: new Date() });
  return { duplicate: false, eventId, eventType: event.event };
}

/**
 * Processes full or partial refunds safely in integer paise.
 */
export async function processOrderRefund({ orderId, amountPaise, reason, actorId }) {
  const order = await Order.findById(orderId);
  if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 });

  const paid = order.pricing.paidAmountPaise || 0;
  const alreadyRefunded = order.pricing.refundedAmountPaise || 0;
  const maxRefundable = paid - alreadyRefunded;

  if (maxRefundable <= 0) {
    throw Object.assign(new Error('No refundable paid balance remaining on this order'), { statusCode: 400 });
  }

  const refundAmount = amountPaise ? Math.min(Math.round(amountPaise), maxRefundable) : maxRefundable;
  if (refundAmount <= 0) {
    throw Object.assign(new Error('Refund amount must be positive'), { statusCode: 400 });
  }

  const tx = await PaymentTransaction.findOne({ order: order._id, status: 'captured' }).sort({ createdAt: -1 });
  let gatewayRefundId = null;
  let refundMethod = order.paymentMethod === 'razorpay' ? 'razorpay' : 'cash';

  if (tx && tx.gateway === 'razorpay' && tx.mode === 'live' && razorpayClient && tx.gatewayPaymentId) {
    const rpRefund = await razorpayClient.payments.refund(tx.gatewayPaymentId, {
      amount: refundAmount,
      notes: { reason }
    });
    gatewayRefundId = rpRefund.id;
  } else {
    gatewayRefundId = `rfnd_local_${crypto.randomBytes(5).toString('hex')}`;
  }

  const refund = await Refund.create({
    order: order._id,
    paymentTransaction: tx?._id,
    amountPaise: refundAmount,
    reason,
    status: 'processed',
    gatewayRefundId,
    refundMethod,
    processedBy: actorId,
    processedAt: new Date()
  });

  order.pricing.refundedAmountPaise = alreadyRefunded + refundAmount;
  order.paymentStatus = order.pricing.refundedAmountPaise >= paid ? 'refunded' : 'partially_refunded';
  await order.save();

  if (tx) {
    tx.status = order.paymentStatus === 'refunded' ? 'refunded' : 'partially_refunded';
    await tx.save();
  }

  return { refund, order };
}
