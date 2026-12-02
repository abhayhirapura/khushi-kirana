import {
  getPaymentCapabilities,
  createGatewayOrderForOrder,
  verifyGatewayPayment,
  signTestPaymentPayload,
  processRazorpayWebhook,
  processOrderRefund
} from '../services/paymentService.js';
import { PaymentTransaction, Refund } from '../models/Payment.js';
import StoreSettings from '../models/StoreSettings.js';
import { restoreInventory } from '../services/inventoryService.js';
import { recordAudit } from '../services/auditService.js';

export const getPaymentConfig = async (_req, res) => {
  res.json(getPaymentCapabilities());
};

export const createRazorpayOrder = async (req, res) => {
  try {
    const settings = await StoreSettings.getSingleton();
    if (!settings.paymentSettings?.razorpayEnabled) {
      return res.status(403).json({
        message: 'Razorpay online payments are currently disabled. Please pay via Direct Merchant UPI or Cash.'
      });
    }
    const { orderId, idempotencyKey } = req.body;
    if (!orderId) {
      return res.status(400).json({ message: 'orderId is required' });
    }
    const result = await createGatewayOrderForOrder({
      orderId,
      userId: req.user._id,
      idempotencyKey: idempotencyKey || req.headers['idempotency-key']
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const verifyRazorpayPayment = async (req, res) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const result = await verifyGatewayPayment({
      orderId,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      userId: req.user._id
    });
    res.json({
      success: true,
      alreadyProcessed: result.alreadyProcessed,
      orderId: result.order._id,
      paymentStatus: result.order.paymentStatus,
      fulfillmentStatus: result.order.fulfillmentStatus
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({ success: false, message: error.message });
  }
};

export const createTestPaymentSignature = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id } = req.body;
    const signature = signTestPaymentPayload(razorpay_order_id, razorpay_payment_id);
    res.json({ signature });
  } catch (error) {
    res.status(403).json({ message: error.message });
  }
};

export const razorpayWebhook = async (req, res) => {
  try {
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body));
    const signature = req.headers['x-razorpay-signature'];
    const eventIdHeader = req.headers['x-razorpay-event-id'];
    const result = await processRazorpayWebhook({ rawBody, signature, eventIdHeader });
    res.json({ received: true, ...result });
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};

export const adminRefundOrder = async (req, res) => {
  try {
    const { amountPaise, reason, restockItems = false } = req.body;
    const result = await processOrderRefund({
      orderId: req.params.id,
      amountPaise,
      reason: reason || 'Refund processed by shopkeeper',
      actorId: req.user._id
    });

    let restocked = false;
    if (restockItems && result.order?.stockDeducted && result.order.orderItems?.length) {
      await restoreInventory(result.order.orderItems, {
        movementType: 'return_customer',
        referenceType: 'Order',
        referenceId: result.order._id,
        performedBy: req.user._id,
        note: reason || 'Refunded order restock'
      });
      result.order.stockDeducted = false;
      result.order.statusHistory.push({
        status: result.order.fulfillmentStatus,
        note: 'Returned items restocked to inventory',
        changedBy: req.user._id
      });
      await result.order.save();
      restocked = true;
    }

    await recordAudit({
      actor: req.user,
      action: 'order_refund_processed',
      entityType: 'Order',
      entityId: req.params.id,
      after: { refundId: result.refund._id, amountPaise: result.refund.amountPaise, restocked },
      req
    });
    res.json({ ...result, restocked });
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};

export const adminPaymentReconciliation = async (_req, res) => {
  const [transactions, refunds] = await Promise.all([
    PaymentTransaction.find({}).populate('order', 'orderNumber pricing fulfillmentStatus').sort({ createdAt: -1 }).limit(100),
    Refund.find({}).populate('order', 'orderNumber').sort({ createdAt: -1 }).limit(50)
  ]);

  const totalCapturedPaise = transactions
    .filter((t) => ['captured', 'partially_refunded', 'refunded'].includes(t.status))
    .reduce((s, t) => s + t.amountPaise, 0);
  const totalRefundedPaise = refunds
    .filter((r) => r.status === 'processed')
    .reduce((s, r) => s + r.amountPaise, 0);

  res.json({
    summary: {
      totalCapturedPaise,
      totalRefundedPaise,
      netSettledOrPendingPaise: totalCapturedPaise - totalRefundedPaise,
      failedCount: transactions.filter((t) => t.status === 'failed').length
    },
    transactions,
    refunds
  });
};
