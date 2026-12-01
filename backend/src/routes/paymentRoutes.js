import express from 'express';
import {
  getPaymentConfig,
  createRazorpayOrder,
  verifyRazorpayPayment,
  createTestPaymentSignature,
  razorpayWebhook
} from '../controllers/paymentController.js';
import { protect, optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/config', getPaymentConfig);
router.post('/webhooks/razorpay', razorpayWebhook);
router.post('/razorpay/order', optionalAuth, createRazorpayOrder);
router.post('/razorpay/verify', optionalAuth, verifyRazorpayPayment);
router.post('/razorpay/test-sign', protect, createTestPaymentSignature);

export default router;
