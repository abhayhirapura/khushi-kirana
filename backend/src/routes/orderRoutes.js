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

const router = express.Router();

router.get('/store-config', getPublicStoreConfig);
router.post('/validate-cart', optionalAuth, validateCartBeforeCheckout);

// Orders (supports logged-in customer or verified guest checkout)
router.post('/', optionalAuth, createOrder);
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
