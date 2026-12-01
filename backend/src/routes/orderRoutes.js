import express from 'express';
import {
  getPublicStoreConfig,
  validateCartBeforeCheckout,
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  rescheduleMyPickup,
  getOrderInvoice,
  customerRespondPartialFulfilment,
  submitCustomerUpiReference,
  getAvailableDeliveryOrders,
  getAssignedDeliveryOrders,
  selfAssignDeliveryOrder,
  updateDeliveryOrderStatus
} from '../controllers/orderController.js';
import { protect, optionalAuth, delivery } from '../middleware/authMiddleware.js';
import { createPersistentRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

const orderCreateLimiter = createPersistentRateLimiter({
  keyPrefix: 'order_create',
  windowMs: 30 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => `${req.user?._id || req.ip || 'anon'}`,
  message: 'Too many order attempts in a short time. Please wait before placing another order.'
});

router.get('/store-config', getPublicStoreConfig);
router.post('/validate-cart', optionalAuth, validateCartBeforeCheckout);

// Orders strictly require verified authenticated customer session (no unverified guest checkout)
router.post('/', protect, orderCreateLimiter, createOrder);
router.get('/myorders', protect, getMyOrders);
router.get('/:id', protect, getOrderById);
router.get('/:id/invoice', protect, getOrderInvoice);
router.post('/:id/cancel', protect, cancelMyOrder);
router.put('/:id/reschedule-pickup', protect, rescheduleMyPickup);
router.post('/:id/partial-response', protect, customerRespondPartialFulfilment);
router.post('/:id/upi-reference', protect, submitCustomerUpiReference);

// Delivery partner routes
router.get('/delivery/available', protect, delivery, getAvailableDeliveryOrders);
router.get('/delivery/assigned', protect, delivery, getAssignedDeliveryOrders);
router.put('/:id/assign', protect, delivery, selfAssignDeliveryOrder);
router.put('/:id/delivery-status', protect, delivery, updateDeliveryOrderStatus);

export default router;
