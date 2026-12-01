import mongoose from 'mongoose';

const storeSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  storeName: { type: String, default: 'Khushi Kirana' },
  storeNameHi: { type: String, default: 'खुशी किराना' },
  ownerName: { type: String, default: '' },
  ownerNameHi: { type: String, default: '' },
  taglineHi: { type: String, default: 'घर से ऑर्डर करें, दुकान से तुरंत सामान लें।' },
  taglineEn: { type: String, default: 'Order Online. Pick Up. No Waiting.' },
  phone: { type: String, default: '+91 9329341756' },
  whatsappNumber: { type: String, default: '+91 9329341756' },
  customerSupportPhone: { type: String, default: '+91 9329341756' },
  email: { type: String, default: '' },
  gstin: { type: String, default: '' },
  address: {
    street: { type: String, default: '' },
    villageOrTown: { type: String, default: '' },
    city: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    country: { type: String, default: 'India' },
    landmark: { type: String, default: '' },
    addressHi: { type: String, default: '' },
    googleMapsUrl: { type: String, default: '' },
    latitude: { type: Number },
    longitude: { type: Number }
  },
  openingHours: {
    openTime: { type: String, default: '07:00' },
    closeTime: { type: String, default: '21:30' },
    weeklyHoliday: { type: String, default: '' },
    weeklyOffDay: { type: String, default: '' }
  },
  holidays: [{ date: String, reason: String }],
  isTemporarilyPaused: { type: Boolean, default: false },
  pauseReason: { type: String, default: '' },

  pickupConfig: {
    enabled: { type: Boolean, default: true },
    expressMinutes: { type: Number, default: 20 },
    instructions: {
      type: String,
      default: 'दुकान पर अपना Pickup OTP या QR कोड दिखाएं और पैक किया हुआ सामान तुरंत लें।'
    },
    slots: {
      type: [String],
      default: [
        'Express (15-25 mins)',
        'Morning (08:00 AM - 11:00 AM)',
        'Afternoon (11:00 AM - 03:00 PM)',
        'Evening (04:00 PM - 08:30 PM)'
      ]
    },
    maxOrdersPerSlot: { type: Number, default: 25 },
    allowFamilyPickup: { type: Boolean, default: true }
  },

  // Shopkeeper-controlled optional home delivery
  deliveryConfig: {
    enabled: { type: Boolean, default: false },
    paused: { type: Boolean, default: false },
    feePaise: { type: Number, default: 3000 },
    freeAbovePaise: { type: Number, default: 50000 },
    minOrderPaise: { type: Number, default: 10000 },
    radiusKm: { type: Number, default: 5 },
    serviceablePincodes: { type: [String], default: [] },
    slots: {
      type: [String],
      default: ['Morning (09:00 AM - 12:00 PM)', 'Evening (04:00 PM - 07:30 PM)']
    },
    maxOrdersPerSlot: { type: Number, default: 15 },
    deliveryStaffEnabled: { type: Boolean, default: false }
  },

  // AI Auto-Pilot settings
  autoPilotConfig: {
    autoProcessInvoices: { type: Boolean, default: true },
    autoMatchProducts: { type: Boolean, default: true },
    autoCategorize: { type: Boolean, default: true },
    autoDetectDuplicates: { type: Boolean, default: true },
    autoUpdateStock: { type: Boolean, default: false },
    autoCalculateSellingPrice: { type: Boolean, default: true },
    autoSyncPrices: { type: Boolean, default: false },
    autoLowStockAlerts: { type: Boolean, default: true },
    autoExpiryAlerts: { type: Boolean, default: true },
    autoReorderSuggestions: { type: Boolean, default: true },
    maxAutoPriceChangePct: { type: Number, default: 15 },
    minGrossMarginPct: { type: Number, default: 5 }
  },

  aiUsageConfig: {
    dailyCallLimit: { type: Number, default: 250 },
    monthlyBudgetInr: { type: Number, default: 500 }
  },

  inventoryMode: {
    type: String,
    enum: ['demo_preview', 'verified_live'],
    default: 'demo_preview'
  },

  setupWizard: {
    completedSteps: { type: [String], default: [] },
    isCompleted: { type: Boolean, default: false },
    lastSavedAt: { type: Date },
    invoiceHeaderNote: { type: String, default: '' },
    receiptFooterNote: { type: String, default: 'Thank you for shopping at Khushi Kirana!' },
    acceptCashAtStore: { type: Boolean, default: true },
    acceptUpiAtStore: { type: Boolean, default: true },
    acceptOnlineRazorpay: { type: Boolean, default: true },
    acceptKhata: { type: Boolean, default: true }
  },

  loyaltyConfig: {
    enabled: { type: Boolean, default: true },
    pointsPer100Rupees: { type: Number, default: 2 },
    rupeesPerPoint: { type: Number, default: 1 }
  },

  paymentSettings: {
    directUpiEnabled: { type: Boolean, default: false },
    merchantUpiId: { type: String, trim: true, default: '' },
    merchantPayeeName: { type: String, trim: true, default: 'Khushi Kirana' },
    merchantQrImageUrl: { type: String, trim: true, default: '' },
    razorpayEnabled: { type: Boolean, default: false },
    gatewayFeeNote: {
      type: String,
      default: 'Cash / Direct Merchant UPI: ₹0 gateway fee. Razorpay Online UPI/Cards: standard payment gateway charges apply per merchant plan.'
    },
    settlementNote: {
      type: String,
      default: 'Direct UPI and Cash go directly to the shopkeeper bank/cash drawer. Online gateway payments settle on T+1/T+2 bank cycle.'
    }
  },

  apkDownloadUrl: { type: String, default: '' }
}, {
  timestamps: true
});

storeSettingsSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  }
  return doc;
};

const StoreSettings = mongoose.model('StoreSettings', storeSettingsSchema);
export default StoreSettings;
