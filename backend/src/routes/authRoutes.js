import express from 'express';
import {
  registerCustomer,
  loginCustomer,
  googleCustomerAuth,
  requestClientChallenge,
  sendEmailVerificationCode,
  verifyCustomerEmail,
  requestCustomerPasswordReset,
  confirmCustomerPasswordReset,
  logoutCustomer,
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
import { authRateLimiter, createPersistentRateLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

const registerPersistLimit = createPersistentRateLimiter({
  keyPrefix: 'cust_register',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many signup attempts from this network. Please try again later.'
});
const loginPersistLimit = createPersistentRateLimiter({
  keyPrefix: 'cust_login',
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many login attempts. Please wait 15 minutes.'
});
const otpPersistLimit = createPersistentRateLimiter({
  keyPrefix: 'cust_otp',
  windowMs: 15 * 60 * 1000,
  max: 8,
  keyGenerator: (req) => `${req.ip || 'ip'}:${req.body?.email || req.body?.phone || 'anon'}`,
  message: 'Too many verification code requests. Please wait 15 minutes.'
});

const challengePersistLimit = createPersistentRateLimiter({
  keyPrefix: 'mob_challenge',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many verification challenges from this network. Please wait 15 minutes.'
});

router.post('/client-challenge', authRateLimiter, challengePersistLimit, requestClientChallenge);
router.post('/register', authRateLimiter, registerPersistLimit, registerCustomer);
router.post('/login', authRateLimiter, loginPersistLimit, loginCustomer);
router.post('/google', authRateLimiter, loginPersistLimit, googleCustomerAuth);
router.post('/email/send-verification', authRateLimiter, otpPersistLimit, sendEmailVerificationCode);
router.post('/email/verify', authRateLimiter, verifyCustomerEmail);
router.post('/password/forgot', authRateLimiter, otpPersistLimit, requestCustomerPasswordReset);
router.post('/password/reset', authRateLimiter, confirmCustomerPasswordReset);
router.post('/logout', protect, logoutCustomer);
router.post('/otp/request', authRateLimiter, otpPersistLimit, requestMobileOtp);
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
