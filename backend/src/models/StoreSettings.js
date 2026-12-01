import mongoose from 'mongoose';

const storeSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  storeName: { type: String, default: 'Khushi Kirana' },
  ownerName: { type: String, default: 'Annu Rajawat Heerapura' },
  taglineHi: { type: String, default: 'घर से ऑर्डर करें, दुकान से तुरंत सामान लें।' },
  taglineEn: { type: String, default: 'Order Online. Pick Up. No Waiting.' },
  phone: { type: String, default: '+91 98765 43210' },
  whatsappNumber: { type: String, default: '+919876543210' },
  email: { type: String, default: 'support@khushikirana.com' },
  gstin: { type: String, default: '' },
  address: {
    street: { type: String, default: 'Heerapura Main Market, Ajmer Road' },
    city: { type: String, default: 'Jaipur' },
    state: { type: String, default: 'Rajasthan' },
    pincode: { type: String, default: '302021' }
  },
  openingHours: {
    openTime: { type: String, default: '07:00' },
    closeTime: { type: String, default: '21:30' },
    weeklyOffDay: { type: String, default: '' }
  },
  holidays: [{ date: String, reason: String }],
  isTemporarilyPaused: { type: Boolean, default: false },
  pauseReason: { type: String, default: '' },

  pickupConfig: {
    enabled: { type: Boolean, default: true },
    expressMinutes: { type: Number, default: 20 },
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
    enabled: { type: Boolean, default: false }, // Pickup-first by default; shopkeeper can toggle ON anytime
    paused: { type: Boolean, default: false },
    feePaise: { type: Number, default: 3000 }, // ₹30
    freeAbovePaise: { type: Number, default: 50000 }, // ₹500
    minOrderPaise: { type: Number, default: 10000 }, // ₹100
    radiusKm: { type: Number, default: 5 },
    serviceablePincodes: { type: [String], default: ['302021', '302012', '302020'] },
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
    autoUpdateStock: { type: Boolean, default: false }, // Safe default: require review unless toggled ON
    autoCalculateSellingPrice: { type: Boolean, default: true },
    autoSyncPrices: { type: Boolean, default: false },
    autoLowStockAlerts: { type: Boolean, default: true },
    autoExpiryAlerts: { type: Boolean, default: true },
    autoReorderSuggestions: { type: Boolean, default: true },
    maxAutoPriceChangePct: { type: Number, default: 15 },
    minGrossMarginPct: { type: Number, default: 5 }
  },

  loyaltyConfig: {
    enabled: { type: Boolean, default: true },
    pointsPer100Rupees: { type: Number, default: 2 },
    rupeesPerPoint: { type: Number, default: 1 }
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
