import crypto from 'crypto';
import User, { ADMIN_ROLES } from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { config } from '../config/env.js';
import { generateBase32Secret, verifyTotpCode } from '../utils/totp.js';
import { recordAudit } from '../services/auditService.js';
import { dispatchOtpSms, getSmsProviderStatus, isOtpLoginAllowed } from '../services/smsProviderAdapter.js';
import { dispatchAuthEmail, getEmailProviderStatus } from '../services/emailProviderAdapter.js';
import { verifyGoogleIdentityToken } from '../services/googleAuthService.js';
import { issueMobileClientChallenge, verifyAbuseProtection } from '../services/captchaService.js';

export const requestClientChallenge = async (req, res) => {
  try {
    const challenge = await issueMobileClientChallenge({
      action: req.body?.action || 'checkout',
      req
    });
    res.json(challenge);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

function sanitizeCustomerUser(user, token = null) {
  const isEmailVerified = Boolean(user.isEmailVerified);
  const isPhoneVerified = Boolean(user.isPhoneVerified);
  const obj = {
    _id: user._id,
    customerCode: user.customerCode,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    isEmailVerified,
    isPhoneVerified,
    contactVerified: Boolean(isEmailVerified || isPhoneVerified),
    isBlocked: Boolean(user.isBlocked),
    authProviders: Array.isArray(user.authProviders) && user.authProviders.length ? user.authProviders : ['password'],
    preferredLanguage: user.preferredLanguage,
    loyaltyPoints: user.loyaltyPoints || 0,
    referralCode: user.referralCode,
    khataApproved: Boolean(user.khataApproved),
    khataCreditLimitPaise: user.khataApproved ? user.khataCreditLimitPaise || 0 : 0,
    khataBalancePaise: user.khataApproved ? user.khataBalancePaise || 0 : 0,
    addresses: user.addresses || [],
    notificationConsent: user.notificationConsent
  };
  if (token) obj.token = token;
  return obj;
}

function hashShortCode(code) {
  return crypto.createHash('sha256').update(String(code || '').trim()).digest('hex');
}

function safeEqualHash(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

// ─── CUSTOMER AUTHENTICATION ─────────────────────────────────────────────────

export const registerCustomer = async (req, res) => {
  try {
    const { name, email, phone, password, preferredLanguage, referralCode, captchaToken, mobileChallenge, source = 'web' } = req.body;
    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';

    if (!name || (!cleanEmail && !cleanPhone)) {
      return res.status(400).json({ message: 'Name and either email or 10-digit mobile number are required' });
    }
    if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number' });
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (!isOtpLoginAllowed() && (!password || String(password).length < 6)) {
      return res.status(400).json({ message: 'Password (minimum 6 characters) is required' });
    }

    await verifyAbuseProtection({ req, source, captchaToken, mobileChallenge, action: 'register' });

    const orFilters = [];
    if (cleanEmail) orFilters.push({ email: cleanEmail });
    if (cleanPhone) orFilters.push({ phone: cleanPhone });
    const existing = await User.findOne({ $or: orFilters });
    if (existing) {
      return res.status(409).json({ message: 'Account with this email or mobile number already exists' });
    }

    // In production without SMS OTP, registering with Email + Password requires a working Email provider
    // unless authenticating via Continue with Google.
    const emailStatus = getEmailProviderStatus();
    if (config.nodeEnv === 'production' && cleanEmail && !emailStatus.externalEmailActive) {
      return res.status(503).json({
        message: 'Email verification service is not configured yet. Please use Continue with Google or configure Brevo email.'
      });
    }
    if (config.nodeEnv === 'production' && !cleanEmail && !isOtpLoginAllowed()) {
      return res.status(400).json({
        message: 'Please provide an email address (verified via email code) or sign in with Google while SMS OTP is disabled.'
      });
    }

    let referrer = null;
    if (referralCode) {
      referrer = await User.findOne({ referralCode: referralCode.toUpperCase() });
    }

    // Security: public registration ALWAYS assigns 'customer' role and UNVERIFIED contact status
    const user = new User({
      name: String(name).trim(),
      email: cleanEmail || undefined,
      phone: cleanPhone || undefined,
      password: password || undefined,
      role: 'customer',
      isEmailVerified: false,
      isPhoneVerified: false,
      authProviders: ['password'],
      preferredLanguage: preferredLanguage || 'hi',
      referredBy: referrer?._id || undefined,
      loyaltyPoints: referrer ? 25 : 0
    });

    let verificationPayload = {};
    if (cleanEmail) {
      const code = String(crypto.randomInt(100000, 999999));
      user.emailVerificationCodeHash = hashShortCode(code);
      user.emailVerificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      user.emailVerificationAttempts = 0;
      user.emailLastSentAt = new Date();
      await user.save();

      try {
        const mailRes = await dispatchAuthEmail({
          to: cleanEmail,
          subject: 'Khushi Kirana — Verify Your Email Address',
          text: `Namaste ${user.name}, your Khushi Kirana email verification code is ${code}. Valid for 10 minutes. Never share this code.`,
          code,
          purpose: 'email_verification'
        });
        verificationPayload = {
          requiresEmailVerification: true,
          verificationChannel: mailRes.deliveredVia,
          ...(config.nodeEnv === 'test' ? { testEmailCode: code } : {}),
          ...(config.nodeEnv === 'development' ? { devEmailCode: code } : {})
        };
      } catch (mailErr) {
        await User.deleteOne({ _id: user._id });
        throw mailErr;
      }
    } else {
      await user.save();
    }

    if (referrer) {
      referrer.loyaltyPoints = (referrer.loyaltyPoints || 0) + 50;
      await referrer.save();
    }

    const token = generateToken(user);
    res.status(201).json({ ...sanitizeCustomerUser(user, token), ...verificationPayload });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const sendEmailVerificationCode = async (req, res) => {
  try {
    const emailInput = String(req.body?.email || req.user?.email || '').trim().toLowerCase();
    if (!emailInput || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)) {
      return res.status(400).json({ message: 'Valid email address is required' });
    }

    await verifyAbuseProtection({
      req,
      source: req.body?.source || 'web',
      captchaToken: req.body?.captchaToken,
      mobileChallenge: req.body?.mobileChallenge,
      action: 'send_email_verification'
    });

    const user = await User.findOne({ email: emailInput });
    if (!user || !user.isActive || user.isBlocked) {
      return res.json({ message: 'If an eligible account exists for this email, a verification code has been sent.' });
    }
    if (ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({ message: 'Use private portal authentication for shopkeeper accounts' });
    }
    if (user.isEmailVerified) {
      return res.json({ message: 'Email is already verified.', isEmailVerified: true });
    }

    const cooldownSec = 60;
    if (user.emailLastSentAt && Date.now() - user.emailLastSentAt.getTime() < cooldownSec * 1000) {
      const waitSec = Math.ceil((cooldownSec * 1000 - (Date.now() - user.emailLastSentAt.getTime())) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another verification email.`,
        retryAfterSeconds: waitSec
      });
    }

    const code = String(crypto.randomInt(100000, 999999));
    user.emailVerificationCodeHash = hashShortCode(code);
    user.emailVerificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.emailVerificationAttempts = 0;
    user.emailLastSentAt = new Date();
    await user.save();

    const mailRes = await dispatchAuthEmail({
      to: user.email,
      subject: 'Khushi Kirana — Email Verification Code',
      text: `Namaste ${user.name}, your Khushi Kirana email verification code is ${code}. Valid for 10 minutes.`,
      code,
      purpose: 'email_verification'
    });

    const response = {
      message: 'Verification code sent to your email.',
      expiresInSeconds: 600,
      deliveryChannel: mailRes.deliveredVia
    };
    if (config.nodeEnv === 'test') response.testEmailCode = code;
    else if (config.nodeEnv === 'development') response.devEmailCode = code;
    res.json(response);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const verifyCustomerEmail = async (req, res) => {
  try {
    const email = String(req.body?.email || req.user?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    if (!email || !code) {
      return res.status(400).json({ message: 'Email and verification code are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(404).json({ message: 'Account not found' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been restricted by store management.' });
    }
    if (!user.emailVerificationCodeHash || !user.emailVerificationExpiresAt) {
      return res.status(400).json({ message: 'No active verification code. Request a new code.' });
    }
    if (user.emailVerificationExpiresAt < new Date()) {
      user.emailVerificationCodeHash = undefined;
      user.emailVerificationExpiresAt = undefined;
      await user.save();
      return res.status(400).json({ message: 'Verification code expired. Please request a fresh code.' });
    }
    if ((user.emailVerificationAttempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many invalid attempts. Please request a fresh code.' });
    }

    if (!safeEqualHash(hashShortCode(code), user.emailVerificationCodeHash)) {
      user.emailVerificationAttempts = (user.emailVerificationAttempts || 0) + 1;
      await user.save();
      return res.status(401).json({ message: 'Invalid verification code' });
    }

    user.isEmailVerified = true;
    user.emailVerificationCodeHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.emailVerificationAttempts = 0;
    await user.save();

    const token = generateToken(user);
    res.json({
      message: 'Email verified successfully!',
      ...sanitizeCustomerUser(user, token)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const requestCustomerPasswordReset = async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid registered email address' });
    }

    await verifyAbuseProtection({
      req,
      source: req.body?.source || 'web',
      captchaToken: req.body?.captchaToken,
      mobileChallenge: req.body?.mobileChallenge,
      action: 'forgot_password'
    });

    const user = await User.findOne({ email });
    if (!user || !user.isActive || user.isBlocked || ADMIN_ROLES.includes(user.role)) {
      return res.json({ message: 'If an eligible customer account exists for this email, a reset code has been sent.' });
    }

    const cooldownSec = 60;
    if (user.passwordResetLastSentAt && Date.now() - user.passwordResetLastSentAt.getTime() < cooldownSec * 1000) {
      const waitSec = Math.ceil((cooldownSec * 1000 - (Date.now() - user.passwordResetLastSentAt.getTime())) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another reset code.`,
        retryAfterSeconds: waitSec
      });
    }

    const code = String(crypto.randomInt(100000, 999999));
    user.passwordResetCodeHash = hashShortCode(code);
    user.passwordResetExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.passwordResetAttempts = 0;
    user.passwordResetLastSentAt = new Date();
    await user.save();

    const mailRes = await dispatchAuthEmail({
      to: user.email,
      subject: 'Khushi Kirana — Password Reset Code',
      text: `Namaste ${user.name}, your password reset code is ${code}. Valid for 10 minutes. Ignore if you did not request this.`,
      code,
      purpose: 'password_reset'
    });

    const response = {
      message: 'If an eligible customer account exists for this email, a reset code has been sent.',
      expiresInSeconds: 600,
      deliveryChannel: mailRes.deliveredVia
    };
    if (config.nodeEnv === 'test') response.testResetCode = code;
    else if (config.nodeEnv === 'development') response.devResetCode = code;
    res.json(response);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const confirmCustomerPasswordReset = async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !code || newPassword.length < 8) {
      return res.status(400).json({ message: 'Email, reset code, and new password (min 8 chars) are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !user.isActive || user.isBlocked || ADMIN_ROLES.includes(user.role)) {
      return res.status(400).json({ message: 'Invalid or expired password reset request' });
    }
    if (!user.passwordResetCodeHash || !user.passwordResetExpiresAt) {
      return res.status(400).json({ message: 'No active reset code. Please request a fresh code.' });
    }
    if (user.passwordResetExpiresAt < new Date()) {
      user.passwordResetCodeHash = undefined;
      user.passwordResetExpiresAt = undefined;
      await user.save();
      return res.status(400).json({ message: 'Reset code expired. Please request a new code.' });
    }
    if ((user.passwordResetAttempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many invalid attempts. Request a new password reset code.' });
    }
    if (!safeEqualHash(hashShortCode(code), user.passwordResetCodeHash)) {
      user.passwordResetAttempts = (user.passwordResetAttempts || 0) + 1;
      await user.save();
      return res.status(401).json({ message: 'Invalid password reset code' });
    }

    user.password = newPassword;
    user.isEmailVerified = true;
    user.passwordResetCodeHash = undefined;
    user.passwordResetExpiresAt = undefined;
    user.passwordResetAttempts = 0;
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    if (!user.authProviders?.includes('password')) {
      user.authProviders = [...(user.authProviders || []), 'password'];
    }
    await user.save();

    res.json({ message: 'Password reset successful. Please log in with your new password.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginCustomer = async (req, res) => {
  try {
    const { email, phone, password } = req.body;
    if ((email && typeof email !== 'string') || (phone && typeof phone !== 'string') || typeof password !== 'string') {
      return res.status(400).json({ message: 'Valid string credentials are required' });
    }
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    const cleanPhone = phone ? phone.replace(/\D/g, '').slice(-10) : '';
    const identifier = cleanEmail ? { email: cleanEmail } : cleanPhone ? { phone: cleanPhone } : null;
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Email/mobile and password are required' });
    }

    const user = await User.findOne(identifier);
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been restricted by store management.' });
    }
    if (ADMIN_ROLES.includes(user.role)) {
      return res.status(403).json({ message: 'Shopkeeper accounts must sign in via the private shopkeeper portal' });
    }
    if (user.isLocked()) {
      return res.status(423).json({ message: 'Account temporarily locked due to repeated failed attempts' });
    }
    if (!user.password) {
      return res.status(401).json({ message: 'This account uses Google Sign-In. Please click Continue with Google.' });
    }

    const matched = await user.matchPassword(password);
    if (!matched) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      if (user.loginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await user.save();
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    const token = generateToken(user);
    res.json(sanitizeCustomerUser(user, token));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const googleCustomerAuth = async (req, res) => {
  try {
    const { idToken, preferredLanguage = 'hi' } = req.body;
    const verified = await verifyGoogleIdentityToken(idToken);

    let user = await User.findOne({ $or: [{ googleId: verified.googleId }, { email: verified.email }] });
    if (user) {
      if (ADMIN_ROLES.includes(user.role)) {
        return res.status(403).json({ message: 'Shopkeeper accounts cannot authenticate via customer Google login' });
      }
      if (!user.isActive || user.isBlocked) {
        return res.status(403).json({ message: 'Your account has been restricted by store management.' });
      }
      if (user.googleId && user.googleId !== verified.googleId) {
        return res.status(409).json({ message: 'This email is already linked to a different Google account' });
      }

      // Pre-hijacking protection: if existing unverified account had password set by someone before email verification,
      // invalidate old credentials & sessions when verified Google owner claims the email.
      if (!user.isEmailVerified && !user.googleId) {
        user.password = undefined;
        user.emailVerificationCodeHash = undefined;
        user.emailVerificationExpiresAt = undefined;
        user.passwordResetCodeHash = undefined;
        user.passwordResetExpiresAt = undefined;
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        user.authProviders = ['google'];
      } else if (!user.authProviders?.includes('google')) {
        user.authProviders = [...(user.authProviders || []), 'google'];
      }

      user.googleId = verified.googleId;
      user.isEmailVerified = true;
      if (!user.name && verified.name) user.name = verified.name;
      await user.save();

      const token = generateToken(user);
      return res.json(sanitizeCustomerUser(user, token));
    }

    // Create new verified-email Google customer (isPhoneVerified strictly remains false)
    user = await User.create({
      name: verified.name,
      email: verified.email,
      googleId: verified.googleId,
      role: 'customer',
      isEmailVerified: true,
      isPhoneVerified: false,
      authProviders: ['google'],
      preferredLanguage
    });

    const token = generateToken(user);
    return res.status(201).json(sanitizeCustomerUser(user, token));
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const logoutCustomer = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
      await user.save();
    }
    res.json({ message: 'Logged out securely' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const requestMobileOtp = async (req, res) => {
  try {
    if (!isOtpLoginAllowed()) {
      return res.status(503).json({
        message: 'SMS OTP login is disabled. Please sign in or create an account with your mobile number and password.'
      });
    }

    const { phone, name } = req.body;
    const cleanedPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    if (cleanedPhone.length !== 10) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });
    }

    let user = await User.findOne({ phone: cleanedPhone });
    if (user?.isBlocked) {
      return res.status(403).json({ message: 'Your account has been restricted by store management.' });
    }
    if (user?.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < 60 * 1000 && config.nodeEnv !== 'test') {
      const waitSec = Math.ceil((60 * 1000 - (Date.now() - user.otpLastSentAt.getTime())) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another OTP.`,
        retryAfterSeconds: waitSec
      });
    }
    if (!user) {
      user = await User.create({
        name: name?.trim() || `Customer ${cleanedPhone.slice(-4)}`,
        phone: cleanedPhone,
        role: 'customer',
        authProviders: ['mobile_otp']
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    user.otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    user.otpAttempts = 0;
    user.otpLastSentAt = new Date();
    await user.save();

    const smsResult = await dispatchOtpSms({ phone: cleanedPhone, otp, expiresMinutes: 5 });

    // Never expose OTP in production responses or logs
    const response = {
      message: 'OTP sent to your mobile number',
      expiresInSeconds: 300,
      deliveryChannel: smsResult.deliveredVia
    };
    if (config.nodeEnv === 'test') {
      response.testOtp = otp;
    } else if (config.nodeEnv === 'development') {
      response.devHint = 'OTP generated in dev mode (configure SMS provider for live delivery)';
      response.devOtp = otp;
    }

    res.json(response);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const verifyMobileOtp = async (req, res) => {
  try {
    if (!isOtpLoginAllowed()) {
      return res.status(503).json({
        message: 'SMS OTP verification is disabled. Please use mobile number and password login.'
      });
    }

    const { phone, otp, name } = req.body;
    const cleanedPhone = String(phone || '').replace(/\D/g, '').slice(-10);
    const user = await User.findOne({ phone: cleanedPhone });

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      return res.status(400).json({ message: 'Please request a fresh OTP first' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Your account has been restricted by store management.' });
    }
    if (user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: 'OTP expired. Please request a new one.' });
    }
    if ((user.otpAttempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many wrong OTP attempts. Request a new OTP.' });
    }

    const hash = crypto.createHash('sha256').update(String(otp || '').trim()).digest('hex');
    if (hash !== user.otpHash) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(401).json({ message: 'Incorrect OTP' });
    }

    if (name && name.trim()) user.name = name.trim();
    user.isPhoneVerified = true;
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();

    const token = generateToken(user);
    res.json(sanitizeCustomerUser(user, token));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUserProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(sanitizeCustomerUser(user));
};

export const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (req.body.name) user.name = req.body.name;
    if (req.body.email !== undefined) {
      const nextEmail = String(req.body.email || '').trim().toLowerCase();
      if (nextEmail && nextEmail !== (user.email || '')) {
        user.email = nextEmail;
        user.isEmailVerified = false;
      }
    }
    if (req.body.preferredLanguage) user.preferredLanguage = req.body.preferredLanguage;
    if (req.body.notificationConsent) {
      user.notificationConsent = { ...user.notificationConsent, ...req.body.notificationConsent };
    }
    if (req.body.expoPushToken && !user.expoPushTokens.includes(req.body.expoPushToken)) {
      user.expoPushTokens.push(req.body.expoPushToken);
    }
    if (req.body.password) {
      user.password = req.body.password;
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }

    await user.save();
    const token = generateToken(user);
    res.json(sanitizeCustomerUser(user, token));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUserAddresses = async (req, res) => {
  const user = await User.findById(req.user._id).select('addresses');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user.addresses);
};

export const addAddress = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const recipientName = String(req.body.recipientName || user.name || '').trim();
    const phone = String(req.body.phone || user.phone || '').trim();
    const alternatePhone = String(req.body.alternatePhone || '').trim();
    const houseNumber = String(req.body.houseNumber || '').trim();
    const village = String(req.body.village || '').trim();
    const mohalla = String(req.body.mohalla || '').trim();
    const street = String(req.body.street || '').trim();
    const district = String(req.body.district || '').trim();
    const state = String(req.body.state || '').trim();
    const zipCode = String(req.body.zipCode || '').replace(/\D/g, '');

    if (!recipientName) return res.status(400).json({ message: 'Full name is required for address' });
    if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '').slice(-10))) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number' });
    }
    if (alternatePhone && !/^[6-9]\d{9}$/.test(alternatePhone.replace(/\D/g, '').slice(-10))) {
      return res.status(400).json({ message: 'Alternate mobile number must be a valid 10-digit number' });
    }
    if (!village && !mohalla && !street) {
      return res.status(400).json({ message: 'Please enter Village/Town, Mohalla, or Street' });
    }
    if (!district || !state || !/^\d{6}$/.test(zipCode)) {
      return res.status(400).json({ message: 'District, State, and valid 6-digit PIN code are required' });
    }

    if (req.body.isDefault) {
      user.addresses.forEach((a) => { a.isDefault = false; });
    }
    const isDefault = user.addresses.length === 0 ? true : Boolean(req.body.isDefault);

    user.addresses.push({
      label: req.body.label || 'Home',
      recipientName,
      phone,
      alternatePhone,
      houseNumber,
      village,
      mohalla,
      street,
      landmark: String(req.body.landmark || '').trim(),
      postOffice: String(req.body.postOffice || '').trim(),
      tehsil: String(req.body.tehsil || '').trim(),
      city: String(req.body.city || village || district).trim(),
      district,
      state,
      zipCode,
      latitude: req.body.latitude !== undefined ? Number(req.body.latitude) : undefined,
      longitude: req.body.longitude !== undefined ? Number(req.body.longitude) : undefined,
      locationSource: req.body.locationSource === 'gps' ? 'gps' : 'manual',
      deliveryInstructions: String(req.body.deliveryInstructions || '').trim(),
      isDefault
    });

    await user.save();
    res.status(201).json(user.addresses);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const updateAddress = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const addr = user.addresses.id(req.params.id);
    if (!addr) return res.status(404).json({ message: 'Address not found' });

    if (req.body.phone !== undefined && !/^[6-9]\d{9}$/.test(String(req.body.phone).replace(/\D/g, '').slice(-10))) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number' });
    }
    if (req.body.alternatePhone !== undefined && String(req.body.alternatePhone).trim() !== '' && !/^[6-9]\d{9}$/.test(String(req.body.alternatePhone).replace(/\D/g, '').slice(-10))) {
      return res.status(400).json({ message: 'Alternate mobile number must be valid' });
    }
    if (req.body.zipCode !== undefined && !/^\d{6}$/.test(String(req.body.zipCode).replace(/\D/g, ''))) {
      return res.status(400).json({ message: 'Valid 6-digit PIN code is required' });
    }

    const fields = [
      'label', 'recipientName', 'phone', 'alternatePhone', 'houseNumber',
      'village', 'mohalla', 'street', 'landmark', 'postOffice', 'tehsil',
      'city', 'district', 'state', 'zipCode', 'latitude', 'longitude',
      'locationSource', 'deliveryInstructions'
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) addr[f] = req.body[f];
    }
    if (req.body.isDefault) {
      user.addresses.forEach((a) => { a.isDefault = a._id.toString() === req.params.id; });
    }

    await user.save();
    res.json(user.addresses);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const setDefaultAddress = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const target = user.addresses.id(req.params.id);
  if (!target) return res.status(404).json({ message: 'Address not found' });

  user.addresses.forEach((a) => { a.isDefault = a._id.toString() === req.params.id; });
  await user.save();
  res.json(user.addresses);
};

export const deleteAddress = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (!user.addresses.id(req.params.id)) {
    return res.status(404).json({ message: 'Address not found' });
  }

  user.addresses = user.addresses.filter((a) => a._id.toString() !== req.params.id);
  if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
    user.addresses[0].isDefault = true;
  }
  await user.save();
  res.json(user.addresses);
};

export const exportMyData = async (req, res) => {
  const user = await User.findById(req.user._id).select('-password -otpHash -twoFactorSecret -internalNotes').lean();
  const { default: Order } = await import('../models/Order.js');
  const orders = await Order.find({ customer: req.user._id }).lean();
  res.json({
    exportedAt: new Date().toISOString(),
    profile: user,
    orders: orders.map((o) => Order.toCustomerDTO(o))
  });
};

export const deleteMyAccount = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if ((user.khataBalancePaise || 0) > 0) {
    return res.status(400).json({ message: 'Please settle pending Khata balance before closing your account' });
  }
  user.name = 'Deleted Customer';
  user.email = undefined;
  user.phone = undefined;
  user.addresses = [];
  user.expoPushTokens = [];
  user.isActive = false;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ message: 'Account deactivated and personal contact details removed' });
};

// ─── PRIVATE SHOPKEEPER / ADMIN AUTHENTICATION ───────────────────────────────

export const bootstrapOwnerAccount = async (req, res) => {
  try {
    const ownerCount = await User.countDocuments({ role: { $in: ['owner', 'admin'] } });
    if (ownerCount > 0) {
      return res.status(403).json({ message: 'Owner account already exists. Use private admin portal to add staff.' });
    }

    const secretHeader = req.headers['x-admin-bootstrap-secret'];
    if (config.adminBootstrapSecret && secretHeader !== config.adminBootstrapSecret) {
      return res.status(403).json({ message: 'Invalid bootstrap authorization secret' });
    }
    if (!config.adminBootstrapSecret && config.nodeEnv === 'production') {
      return res.status(403).json({ message: 'ADMIN_BOOTSTRAP_SECRET must be set to initialize owner in production' });
    }

    const { name, email, phone, password } = req.body;
    if (!name || !password || (!email && !phone)) {
      return res.status(400).json({ message: 'Name, password, and email/phone are required' });
    }

    const owner = await User.create({
      name,
      email: email?.toLowerCase(),
      phone,
      password,
      role: 'owner',
      isPhoneVerified: true
    });

    await recordAudit({
      actor: owner,
      action: 'owner_bootstrap',
      entityType: 'User',
      entityId: owner._id,
      req
    });

    const token = generateToken(owner, { twoFactorVerified: true, isAdminSession: true });
    res.status(201).json({
      _id: owner._id,
      name: owner.name,
      email: owner.email,
      phone: owner.phone,
      role: owner.role,
      twoFactorEnabled: owner.twoFactorEnabled,
      token
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginAdminPortal = async (req, res) => {
  try {
    const { email, phone, password, totpCode } = req.body;
    if ((email && typeof email !== 'string') || (phone && typeof phone !== 'string') || typeof password !== 'string') {
      return res.status(400).json({ message: 'Valid string credentials are required' });
    }
    const identifier = email ? { email: email.toLowerCase() } : phone ? { phone } : null;
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Credentials required' });
    }

    const user = await User.findOne(identifier);
    if (!user || !ADMIN_ROLES.includes(user.role)) {
      return res.status(401).json({ message: 'Invalid shopkeeper credentials' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Account disabled by owner' });
    }
    if (user.isLocked()) {
      return res.status(423).json({ message: 'Account locked due to too many failed login attempts' });
    }

    const matched = await user.matchPassword(password);
    if (!matched) {
      user.loginAttempts = (user.loginAttempts || 0) + 1;
      if (user.loginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      }
      await user.save();
      await recordAudit({
        actor: user,
        action: 'admin_login_failed',
        entityType: 'User',
        entityId: user._id,
        req
      });
      return res.status(401).json({ message: 'Invalid shopkeeper credentials' });
    }

    if (user.twoFactorEnabled) {
      if (!totpCode) {
        return res.status(200).json({
          requires2FA: true,
          message: 'Enter your 6-digit 2FA authenticator code'
        });
      }
      const valid2FA = verifyTotpCode(user.twoFactorSecret, totpCode);
      if (!valid2FA) {
        return res.status(401).json({ message: 'Invalid 2FA code' });
      }
    }

    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    await recordAudit({
      actor: user,
      action: 'admin_login_success',
      entityType: 'User',
      entityId: user._id,
      req
    });

    const token = generateToken(user, {
      twoFactorVerified: true,
      isAdminSession: true
    });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      twoFactorEnabled: user.twoFactorEnabled,
      token
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const setupAdmin2FA = async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const secret = generateBase32Secret();
  user.twoFactorSecret = secret;
  await user.save();

  const otpAuthUri = `otpauth://totp/KhushiKirana:${encodeURIComponent(user.email || user.phone || user.name)}?secret=${secret}&issuer=KhushiKirana`;
  res.json({ secret, otpAuthUri });
};

export const enableAdmin2FA = async (req, res) => {
  const { code } = req.body;
  const user = await User.findById(req.user._id);
  if (!user || !user.twoFactorSecret) {
    return res.status(400).json({ message: '2FA setup has not been initiated' });
  }
  if (!verifyTotpCode(user.twoFactorSecret, code)) {
    return res.status(400).json({ message: 'Invalid verification code' });
  }
  user.twoFactorEnabled = true;
  await user.save();
  await recordAudit({ actor: user, action: 'admin_2fa_enabled', entityType: 'User', entityId: user._id, req });
  res.json({ message: 'Two-factor authentication enabled successfully', twoFactorEnabled: true });
};

export const revokeAllSessions = async (req, res) => {
  const user = await User.findById(req.user._id);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await recordAudit({ actor: user, action: 'sessions_revoked', entityType: 'User', entityId: user._id, req });
  res.json({ message: 'All previous sessions invalidated' });
};

export const requestAdminPasswordRecovery = async (req, res) => {
  try {
    const { email, phone } = req.body;
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
    const identifier = email
      ? { email: String(email).trim().toLowerCase() }
      : cleanPhone
        ? { phone: cleanPhone }
        : null;
    if (!identifier) {
      return res.status(400).json({ message: 'Enter registered owner email or 10-digit mobile number' });
    }

    const user = await User.findOne({ ...identifier, role: { $in: ADMIN_ROLES } });
    // Avoid leaking account existence unless test/dev helper
    if (!user || !user.isActive) {
      return res.json({
        message: 'If a matching active shopkeeper account exists, follow the available recovery method.',
        deliveryChannel: 'none'
      });
    }

    const smsStatus = getSmsProviderStatus();
    if (config.nodeEnv === 'production' && !smsStatus.externalSmsActive) {
      const availableMethods = [
        user.twoFactorEnabled && user.twoFactorSecret ? 'totp_2fa' : null,
        config.adminBootstrapSecret ? 'bootstrap_secret' : null
      ].filter(Boolean);

      return res.json({
        message: availableMethods.includes('totp_2fa')
          ? 'SMS gateway is disabled on free tier. Reset password below using your 6-digit Authenticator 2FA code.'
          : 'SMS gateway is disabled on free tier. Use your Authenticator 2FA code (if enabled) or host ADMIN_BOOTSTRAP_SECRET.',
        deliveryChannel: 'free_cryptographic_recovery',
        availableMethods,
        requires2FA: Boolean(user.twoFactorEnabled)
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    user.otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0;
    await user.save();

    const smsResult = user.phone && smsStatus.externalSmsActive
      ? await dispatchOtpSms({ phone: user.phone, otp })
      : { deliveredVia: 'console_recovery' };

    await recordAudit({
      actor: user,
      action: 'admin_password_recovery_requested',
      entityType: 'User',
      entityId: user._id,
      req
    });

    const response = {
      message: 'Recovery OTP dispatched to owner registered contact.',
      expiresInSeconds: 600,
      deliveryChannel: smsResult.deliveredVia
    };
    if (config.nodeEnv === 'test') response.testOtp = otp;
    else if (config.nodeEnv === 'development') response.devOtp = otp;

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const confirmAdminPasswordRecovery = async (req, res) => {
  try {
    const { email, phone, otp, totpCode, recoverySecret, newPassword } = req.body;
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
    const identifier = email
      ? { email: String(email).trim().toLowerCase() }
      : cleanPhone
        ? { phone: cleanPhone }
        : null;
    if (!identifier || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ message: 'Valid contact and new password (min 8 chars) are required' });
    }

    const user = await User.findOne({ ...identifier, role: { $in: ADMIN_ROLES } });
    if (!user || !user.isActive) {
      return res.status(400).json({ message: 'Account not found or inactive' });
    }
    if ((user.otpAttempts || 0) >= 5) {
      return res.status(429).json({ message: 'Too many invalid recovery attempts. Wait before trying again.' });
    }

    let verifiedMethod = '';
    const secretCandidate = String(recoverySecret || req.headers['x-admin-bootstrap-secret'] || '');
    if (config.adminBootstrapSecret && secretCandidate && secretCandidate === config.adminBootstrapSecret) {
      verifiedMethod = 'bootstrap_secret';
    } else if (user.twoFactorEnabled && user.twoFactorSecret && totpCode && verifyTotpCode(user.twoFactorSecret, totpCode)) {
      verifiedMethod = 'totp_2fa';
    } else if (isOtpLoginAllowed() && otp && user.otpHash && user.otpExpiresAt && user.otpExpiresAt >= new Date()) {
      const hash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
      if (hash === user.otpHash) {
        verifiedMethod = 'otp';
      }
    }

    if (!verifiedMethod) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(401).json({ message: 'Invalid or expired recovery OTP, 2FA code, or recovery secret' });
    }

    user.password = String(newPassword);
    user.otpHash = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await recordAudit({
      actor: user,
      action: 'admin_password_recovered',
      entityType: 'User',
      entityId: user._id,
      after: { verifiedMethod },
      req
    });

    res.json({ message: 'Shopkeeper password reset successfully. All previous sessions have been logged out.' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
