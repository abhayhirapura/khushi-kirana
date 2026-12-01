import express from 'express';
import {
  getProducts,
  getSearchSuggestions,
  getProductById,
  getTrendingProducts,
  getPopularProducts,
  getCategories,
  getRecommendations,
  submitProductReview,
  requestProduct,
  getMyShoppingLists,
  saveShoppingList,
  getMyRationSubscriptions,
  createRationSubscription,
  subscribeBackInStock
} from '../controllers/productController.js';
import { customerAiAssistant, scanCustomerShoppingList, getMyKhataStatement, getMyNotifications } from '../controllers/khataSupplierAccountingController.js';
import multer from 'multer';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', getProducts);
router.get('/suggestions', getSearchSuggestions);
router.get('/trending', getTrendingProducts);
router.get('/popular', getPopularProducts);
router.get('/categories', getCategories);
router.get('/recommendations', optionalAuth, getRecommendations);
router.post('/requests', optionalAuth, requestProduct);
router.post('/ai-assistant', optionalAuth, customerAiAssistant);
router.post('/ai-assistant/scan-list', optionalAuth, upload.single('file'), scanCustomerShoppingList);

router.get('/shopping-lists', protect, getMyShoppingLists);
router.post('/shopping-lists', protect, saveShoppingList);
router.get('/ration-subscriptions', protect, getMyRationSubscriptions);
router.post('/ration-subscriptions', protect, createRationSubscription);
router.get('/khata/me', protect, getMyKhataStatement);
router.get('/notifications/me', protect, getMyNotifications);

router.get('/:id', getProductById);
router.post('/:id/reviews', protect, submitProductReview);
router.post('/:id/stock-alert', protect, subscribeBackInStock);

export default router;
