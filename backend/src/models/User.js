import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ADMIN_ROLES = ['owner', 'admin', 'staff', 'cashier', 'inventory_manager'];
export const ALL_ROLES = ['customer', 'user', ...ADMIN_ROLES, 'delivery'];

export const ROLE_PERMISSIONS = {
  owner: ['*'],
  admin: ['*'],
  staff: [
    'orders:read', 'orders:manage', 'products:read', 'products:write',
    'inventory:read', 'inventory:write', 'customers:read', 'pos:operate',
    'invoices:scan', 'reports:read'
  ],
  cashier: ['pos:operate', 'orders:read', 'orders:pickup_verify', 'customers:read', 'khata:collect'],
  inventory_manager: [
    'products:read', 'products:write', 'inventory:read', 'inventory:write',
    'suppliers:read', 'suppliers:write', 'invoices:scan', 'pricing:read'
  ],
  delivery: ['delivery:read', 'delivery:update'],
  customer: [],
  user: []
};

const addressSchema = new mongoose.Schema({
  label: { type: String, enum: ['Home', 'Work', 'Shop', 'Other'], default: 'Home' },
  recipientName: { type: String, trim: true, required: true },
  phone: { type: String, trim: true, required: true },
  alternatePhone: { type: String, trim: true, default: '' },
  houseNumber: { type: String, trim: true, default: '' },
  village: { type: String, trim: true, default: '' },
  mohalla: { type: String, trim: true, default: '' },
  street: { type: String, trim: true, default: '' },
  landmark: { type: String, trim: true, default: '' },
  postOffice: { type: String, trim: true, default: '' },
  tehsil: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, required: true },
  state: { type: String, trim: true, required: true },
  zipCode: { type: String, required: true, trim: true },
  latitude: { type: Number },
  longitude: { type: Number },
  locationSource: { type: String, enum: ['gps', 'manual'], default: 'manual' },
  deliveryInstructions: { type: String, trim: true, default: '' },
  isDefault: { type: Boolean, default: false }
});

const userSchema = new mongoose.Schema({
  customerCode: { type: String, unique: true, sparse: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, unique: true, sparse: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  password: { type: String },
  role: { type: String, enum: ALL_ROLES, default: 'customer' },
  permissions: [{ type: String }],
  isActive: { type: Boolean, default: true },
  isBlocked: { type: Boolean, default: false },
  blockedReason: { type: String, default: '' },
  blockedAt: { type: Date },
  blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isPhoneVerified: { type: Boolean, default: false },
  isEmailVerified: { type: Boolean, default: false },
  googleId: { type: String, unique: true, sparse: true },
  authProviders: [{ type: String, enum: ['password', 'google', 'mobile_otp'] }],
  preferredLanguage: { type: String, enum: ['hi', 'en', 'hi-Latn', 'gu'], default: 'hi' },
  addresses: [addressSchema],

  // Loyalty & Referral
  loyaltyPoints: { type: Number, default: 0, min: 0 },
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Digital Khata (only authorized customers can use Khata)
  khataApproved: { type: Boolean, default: false },
  khataCreditLimitPaise: { type: Number, default: 0, min: 0 },
  khataBalancePaise: { type: Number, default: 0 },
  khataDueDate: { type: Date },

  // Private shopkeeper CRM notes (never exposed to customer)
  internalNotes: { type: String, default: '' },

  // OTP, Email Verification, Password Reset & 2FA Security
  otpHash: { type: String },
  otpExpiresAt: { type: Date },
  otpAttempts: { type: Number, default: 0 },
  otpLastSentAt: { type: Date },
  emailVerificationCodeHash: { type: String },
  emailVerificationExpiresAt: { type: Date },
  emailVerificationAttempts: { type: Number, default: 0 },
  emailLastSentAt: { type: Date },
  passwordResetCodeHash: { type: String },
  passwordResetExpiresAt: { type: Date },
  passwordResetAttempts: { type: Number, default: 0 },
  passwordResetLastSentAt: { type: Date },
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: { type: String },
  loginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date },
  tokenVersion: { type: Number, default: 0 },

  notificationConsent: {
    sms: { type: Boolean, default: true },
    whatsapp: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    email: { type: Boolean, default: false }
  },
  expoPushTokens: [{ type: String }]
}, {
  timestamps: true
});

userSchema.index({ role: 1 });
userSchema.index({ khataApproved: 1 });

userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil > Date.now());
};

userSchema.pre('save', async function (next) {
  if (!this.customerCode && (this.role === 'customer' || this.role === 'user')) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    this.customerCode = `KKC-${rand}`;
  }
  if (!this.referralCode && (this.role === 'customer' || this.role === 'user')) {
    this.referralCode = `KHUSHI${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  }
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

const User = mongoose.model('User', userSchema);
export default User;
