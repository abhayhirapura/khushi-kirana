import mongoose from 'mongoose';
import {
  ALLOWED_CATEGORIES,
  ALL_SUBCATEGORIES,
  BASE_UNITS,
  validateAllowedProduct
} from '@khushi/shared';

export const VALID_CATEGORIES = ALLOWED_CATEGORIES;

const variantSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true }, // e.g. '1 kg', '500 g', '250 ml', '1 pc'
  labelHi: { type: String, trim: true },
  sku: { type: String, trim: true },
  barcode: { type: String, trim: true },
  baseUnitQty: { type: Number, required: true, min: 1 }, // e.g., 1000 for 1kg when baseUnit='g'
  mrpPaise: { type: Number, required: true, min: 0 },
  sellingPricePaise: { type: Number, required: true, min: 0 },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  packagingCostPaise: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true }
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  localNames: [{ type: String, trim: true }],
  brand: { type: String, trim: true, default: 'Local Kirana' },
  isUnbranded: { type: Boolean, default: false },
  description: { type: String, required: true, trim: true },
  category: {
    type: String,
    required: true,
    enum: ALLOWED_CATEGORIES
  },
  subcategory: {
    type: String,
    required: true,
    enum: ALL_SUBCATEGORIES
  },
  qualityGrade: {
    type: String,
    enum: ['Standard', 'Premium', 'Economy', 'Organic', 'Export'],
    default: 'Standard'
  },
  image: { type: String, required: true },
  images: [{ type: String }],
  sku: { type: String, unique: true, sparse: true, trim: true },
  barcode: { type: String, index: true, sparse: true, trim: true },

  // Shared Base-Unit Inventory (grams, ml, or unit)
  baseUnit: { type: String, enum: BASE_UNITS, required: true, default: 'unit' },
  baseInventoryQty: { type: Number, required: true, default: 0, min: 0 },
  reservedBaseQty: { type: Number, required: true, default: 0, min: 0 },
  lowStockThresholdBaseQty: { type: Number, default: 5000, min: 0 },
  isLoose: { type: Boolean, default: false },
  variants: [variantSchema],

  // Retail pricing (in integer paise for default/primary variant)
  mrpPaise: { type: Number, required: true, min: 0 },
  sellingPricePaise: { type: Number, required: true, min: 0 },
  wholesalePricePaise: { type: Number, default: 0, min: 0 },
  wholesaleMinQty: { type: Number, default: 0, min: 0 },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  taxRateBps: { type: Number, default: 0, min: 0, max: 2800 }, // 500 = 5% GST
  taxInclusive: { type: Boolean, default: true },

  // PRIVATE FIELDS (NEVER EXPOSE IN CUSTOMER API RESPONSES)
  purchaseCostPaise: { type: Number, default: 0, min: 0 }, // per costReferenceBaseQty
  costReferenceBaseQty: { type: Number, default: 1000, min: 1 }, // e.g., cost per 1000g (1kg) or 1 unit
  weightedAvgCostPaise: { type: Number, default: 0, min: 0 },
  priceLocked: { type: Boolean, default: false },
  pricingRuleId: { type: mongoose.Schema.Types.ObjectId, ref: 'PricingRule' },
  primarySupplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  classificationConfidence: { type: Number, default: 1.0, min: 0, max: 1 },

  // Compliance, cataloging & search
  storageInstructions: { type: String, default: 'Store in a cool, dry airtight container.' },
  searchKeywords: [{ type: String }],
  catalogSource: {
    type: String,
    enum: ['seed', 'manual', 'invoice', 'import', 'voice'],
    default: 'manual'
  },
  isVerifiedRealInventory: { type: Boolean, default: false },
  isPublished: { type: Boolean, default: true },
  isArchived: { type: Boolean, default: false },
  ratings: { type: Number, default: 4.5, min: 0, max: 5 },
  numReviews: { type: Number, default: 0 },
  isTrending: { type: Boolean, default: false },
  isPopular: { type: Boolean, default: false }
}, {
  timestamps: true
});

productSchema.index({ category: 1, subcategory: 1, isPublished: 1 });
productSchema.index({ isTrending: 1, isPublished: 1 });
productSchema.index({ isPopular: 1, isPublished: 1 });
productSchema.index({ name: 'text', localNames: 'text', description: 'text', searchKeywords: 'text', brand: 'text' });

// Hard database-level enforcement against prohibited product categories & items
productSchema.pre('validate', function (next) {
  const check = validateAllowedProduct({
    name: this.name,
    localName: (this.localNames || []).join(' '),
    description: this.description,
    category: this.category,
    subcategory: this.subcategory,
    tags: this.searchKeywords
  });

  if (!check.valid) {
    return next(new Error(check.reason || 'Prohibited product cannot be saved'));
  }

  if (this.isNew && this.catalogSource !== 'seed' && this.isVerifiedRealInventory !== true) {
    this.isVerifiedRealInventory = true;
  }

  // Keep selling price <= MRP if MRP is positive
  if (this.mrpPaise > 0 && this.sellingPricePaise > this.mrpPaise) {
    this.sellingPricePaise = this.mrpPaise;
  }

  // Compute genuine discount percentage deterministically
  if (this.mrpPaise > 0 && this.sellingPricePaise < this.mrpPaise) {
    this.discountPercent = Math.round(((this.mrpPaise - this.sellingPricePaise) / this.mrpPaise) * 100);
  } else {
    this.discountPercent = 0;
  }

  next();
});

/**
 * Customer-safe DTO projection: strictly strips private purchase costs, margins,
 * supplier data, pricing rules, and internal flags.
 */
productSchema.statics.toCustomerDTO = function (doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const availableBaseQty = Math.max(0, (obj.baseInventoryQty || 0) - (obj.reservedBaseQty || 0));
  const sellingPriceRupees = Number(((obj.sellingPricePaise || 0) / 100).toFixed(2));
  const mrpRupees = Number(((obj.mrpPaise || 0) / 100).toFixed(2));

  const variants = (obj.variants || [])
    .filter((v) => v.isActive !== false)
    .map((v) => {
      const availableVariantCount = Math.floor(availableBaseQty / Math.max(1, v.baseUnitQty));
      return {
        _id: v._id,
        label: v.label,
        labelHi: v.labelHi || v.label,
        baseUnitQty: v.baseUnitQty,
        mrpPaise: v.mrpPaise,
        sellingPricePaise: v.sellingPricePaise,
        price: Number((v.sellingPricePaise / 100).toFixed(2)),
        mrp: Number((v.mrpPaise / 100).toFixed(2)),
        discountPercent: v.mrpPaise > 0 && v.sellingPricePaise < v.mrpPaise
          ? Math.round(((v.mrpPaise - v.sellingPricePaise) / v.mrpPaise) * 100)
          : 0,
        inStock: availableVariantCount > 0,
        availableUnits: availableVariantCount
      };
    });

  return {
    _id: obj._id,
    name: obj.name,
    localNames: obj.localNames || [],
    brand: obj.brand,
    isUnbranded: Boolean(obj.isUnbranded),
    description: obj.description,
    category: obj.category,
    subcategory: obj.subcategory,
    qualityGrade: obj.qualityGrade,
    image: obj.image,
    images: obj.images?.length ? obj.images : [obj.image],
    baseUnit: obj.baseUnit,
    availableBaseQty,
    inStock: availableBaseQty > 0,
    isLoose: Boolean(obj.isLoose),
    variants,
    mrpPaise: obj.mrpPaise,
    sellingPricePaise: obj.sellingPricePaise,
    price: sellingPriceRupees,
    mrp: mrpRupees,
    discount: obj.discountPercent || 0,
    discountPercent: obj.discountPercent || 0,
    taxRateBps: obj.taxRateBps || 0,
    taxInclusive: obj.taxInclusive !== false,
    storageInstructions: obj.storageInstructions,
    ratings: obj.ratings ?? 4.5,
    numReviews: obj.numReviews ?? 0,
    isTrending: Boolean(obj.isTrending),
    isPopular: Boolean(obj.isPopular),
    isSampleInventory: obj.catalogSource === 'seed' && !obj.isVerifiedRealInventory,
    ...(obj.wholesalePricePaise > 0 && obj.wholesaleMinQty > 0
      ? {
          wholesalePricePaise: obj.wholesalePricePaise,
          wholesaleMinQty: obj.wholesaleMinQty,
          wholesalePrice: Number((obj.wholesalePricePaise / 100).toFixed(2))
        }
      : {})
  };
};

const Product = mongoose.model('Product', productSchema);
export default Product;
export { productSchema };
