import express from 'express';
import {
  registerCustomer,
  loginCustomer,
  requestMobileOtp,
  verifyMobileOtp,
  getUserProfile,
  updateUserProfile,
  getUserAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
  exportMyData,
  deleteMyAccount
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

router.post('/register', authRateLimiter, registerCustomer);
router.post('/login', authRateLimiter, loginCustomer);
router.post('/otp/request', authRateLimiter, requestMobileOtp);
router.post('/otp/verify', authRateLimiter, verifyMobileOtp);

router.route('/profile')
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);

router.route('/addresses')
  .get(protect, getUserAddresses)
  .post(protect, addAddress);

router.route('/addresses/:id')
  .put(protect, updateAddress)
  .delete(protect, deleteAddress);
router.patch('/addresses/:id/default', protect, setDefaultAddress);

router.get('/export-data', protect, exportMyData);
router.delete('/account', protect, deleteMyAccount);

export default router;
