import { expandSearchTerms, toBaseUnitQuantity, toPaise } from '@khushi/shared';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import StoreSettings from '../models/StoreSettings.js';
import { Review, ProductRequest, ShoppingList, RationSubscription, BackInStockAlert } from '../models/Operations.js';
import { PriceHistory } from '../models/Pricing.js';
import { categorizeProduct } from '../services/categorizationService.js';
import { parseSpreadsheetBuffer } from '../services/invoiceScannerService.js';
import { evaluateAndApplyPricing } from '../services/pricingEngineService.js';
import { recordAudit } from '../services/auditService.js';
import { processAndStoreProductImage, getDefaultCategoryIllustration } from '../services/mediaService.js';
import { emitRealtimeEvent } from '../services/notificationService.js';

// ─── CUSTOMER PUBLIC CATALOG CONTROLLERS (STRICT PRICE PRIVACY) ──────────────

async function buildLiveStorefrontQuery(base = {}) {
  const settings = await StoreSettings.getSingleton();
  const query = { isPublished: true, isArchived: { $ne: true }, ...base };
  if (settings.inventoryMode === 'verified_live') {
    const liveClause = [{ catalogSource: { $ne: 'seed' } }, { isVerifiedRealInventory: true }];
    if (query.$or) {
      query.$and = [...(query.$and || []), { $or: liveClause }];
    } else {
      query.$or = liveClause;
    }
  }
  return query;
}

export const getProducts = async (req, res) => {
  try {
    const {
      category,
      subcategory,
      brand,
      qualityGrade,
      search,
      minPrice,
      maxPrice,
      inStockOnly,
      sort,
      page = 1,
      limit = 24
    } = req.query;

    const query = await buildLiveStorefrontQuery();

    if (category) query.category = category;
    if (subcategory) query.subcategory = subcategory;
    if (brand) query.brand = new RegExp(brand, 'i');
    if (qualityGrade) query.qualityGrade = qualityGrade;
    if (inStockOnly === 'true') {
      query.$expr = { $gt: [{ $subtract: ['$baseInventoryQty', '$reservedBaseQty'] }, 0] };
    }

    if (minPrice || maxPrice) {
      query.sellingPricePaise = {};
      if (minPrice) query.sellingPricePaise.$gte = toPaise(Number(minPrice));
      if (maxPrice) query.sellingPricePaise.$lte = toPaise(Number(maxPrice));
    }

    if (search) {
      const terms = expandSearchTerms(search);
      const regexes = terms.slice(0, 12).map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { name: { $in: regexes } },
            { localNames: { $in: regexes } },
            { brand: { $in: regexes } },
            { subcategory: { $in: regexes } },
            { searchKeywords: { $in: regexes } },
            { description: { $in: regexes } }
          ]
        }
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 24));
    const skip = (pageNum - 1) * limitNum;

    let sortObj = { isPopular: -1, createdAt: -1 };
    if (sort === 'price_low') sortObj = { sellingPricePaise: 1 };
    else if (sort === 'price_high') sortObj = { sellingPricePaise: -1 };
    else if (sort === 'rating') sortObj = { ratings: -1 };
    else if (sort === 'discount') sortObj = { discountPercent: -1 };

    const [docs, total] = await Promise.all([
      Product.find(query).sort(sortObj).skip(skip).limit(limitNum),
      Product.countDocuments(query)
    ]);

    const items = docs.map((d) => Product.toCustomerDTO(d));
    res.json({
      items,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSearchSuggestions = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    const terms = expandSearchTerms(q);
    const regexes = terms.slice(0, 8).map((t) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
    const products = await Product.find({
      isPublished: true,
      isArchived: { $ne: true },
      $or: [{ name: { $in: regexes } }, { localNames: { $in: regexes } }, { searchKeywords: { $in: regexes } }]
    })
      .select('name localNames category subcategory sellingPricePaise image')
      .limit(8);

    res.json(
      products.map((p) => ({
        _id: p._id,
        name: p.name,
        category: p.category,
        subcategory: p.subcategory,
        price: Number((p.sellingPricePaise / 100).toFixed(2)),
        image: p.image
      }))
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, isPublished: true, isArchived: { $ne: true } });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const reviews = await Review.find({ product: product._id }).populate('user', 'name').sort({ createdAt: -1 }).limit(15);
    const alternatives = await Product.find({
      _id: { $ne: product._id },
      subcategory: product.subcategory,
      isPublished: true,
      isArchived: { $ne: true },
      $expr: { $gt: [{ $subtract: ['$baseInventoryQty', '$reservedBaseQty'] }, 0] }
    }).limit(4);

    res.json({
      ...Product.toCustomerDTO(product),
      reviews,
      alternatives: alternatives.map((a) => Product.toCustomerDTO(a))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTrendingProducts = async (_req, res) => {
  const query = await buildLiveStorefrontQuery({ isTrending: true });
  const docs = await Product.find(query).limit(12);
  res.json(docs.map((d) => Product.toCustomerDTO(d)));
};

export const getPopularProducts = async (_req, res) => {
  const query = await buildLiveStorefrontQuery({ isPopular: true });
  const docs = await Product.find(query).limit(12);
  res.json(docs.map((d) => Product.toCustomerDTO(d)));
};

export const getCategories = async (_req, res) => {
  const categories = await Category.find({}).sort({ sortOrder: 1 });
  res.json(categories);
};

export const getRecommendations = async (req, res) => {
  try {
    const userId = req.user?._id || null;
    const [monthlyEssentialsDocs, recommendedDocs] = await Promise.all([
      Product.find({
        isPublished: true,
        isArchived: { $ne: true },
        subcategory: { $in: ['Rice & Grains', 'Atta & Flour', 'Dal & Pulses', 'Edible Oils', 'Sugar, Salt & Jaggery'] }
      }).limit(8),
      Product.find({ isPublished: true, isArchived: { $ne: true }, $or: [{ isPopular: true }, { isTrending: true }] }).limit(10)
    ]);

    let buyAgain = [];
    let frequentlyOrdered = [];
    let recentlyPurchased = [];

    if (userId) {
      const orders = await Order.find({ customer: userId, fulfillmentStatus: { $ne: 'cancelled' } })
        .sort({ createdAt: -1 })
        .limit(15);

      if (orders.length > 0) {
        const lastIds = orders[0].orderItems.map((it) => it.product);
        const recentDocs = await Product.find({ _id: { $in: lastIds }, isPublished: true });
        recentlyPurchased = recentDocs.map((d) => Product.toCustomerDTO(d));

        const freq = {};
        for (const o of orders) {
          for (const it of o.orderItems) {
            const id = it.product.toString();
            freq[id] = (freq[id] || 0) + it.quantity;
          }
        }
        const sortedIds = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 10);
        const freqDocs = await Product.find({ _id: { $in: sortedIds }, isPublished: true });
        buyAgain = freqDocs.map((d) => Product.toCustomerDTO(d));
        frequentlyOrdered = buyAgain.slice(0, 6);
      }
    }

    res.json({
      buyAgain,
      frequentlyOrdered,
      recentlyPurchased,
      monthlyEssentials: monthlyEssentialsDocs.map((d) => Product.toCustomerDTO(d)),
      recommendedGroceries: recommendedDocs.map((d) => Product.toCustomerDTO(d))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const submitProductReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const productId = req.params.id;
    // Verified purchase check
    const order = await Order.findOne({
      customer: req.user._id,
      'orderItems.product': productId,
      fulfillmentStatus: { $in: ['collected', 'delivered', 'completed'] }
    });
    if (!order) {
      return res.status(403).json({ message: 'Only verified purchasers can review this product' });
    }

    const review = await Review.findOneAndUpdate(
      { product: productId, user: req.user._id },
      { rating: Number(rating), comment: String(comment || ''), order: order._id, verifiedPurchase: true },
      { upsert: true, new: true }
    );

    const allReviews = await Review.find({ product: productId });
    const avg = allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length;
    await Product.findByIdAndUpdate(productId, {
      ratings: Number(avg.toFixed(2)),
      numReviews: allReviews.length
    });

    res.status(201).json(review);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const requestProduct = async (req, res) => {
  try {
    const { requestedItemName, preferredQty, notes } = req.body;
    const catCheck = categorizeProduct({ name: requestedItemName });
    const status = catCheck.prohibited ? 'rejected_prohibited' : 'pending';

    const doc = await ProductRequest.create({
      user: req.user?._id,
      customerPhone: req.user?.phone || req.body.phone,
      requestedItemName,
      preferredQty: preferredQty || '',
      notes: notes || '',
      status
    });

    if (catCheck.prohibited) {
      return res.status(400).json({ message: catCheck.reason, request: doc });
    }
    res.status(201).json(doc);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getMyShoppingLists = async (req, res) => {
  const lists = await ShoppingList.find({ user: req.user._id }).populate('items.product', 'name image sellingPricePaise variants baseUnit');
  res.json(lists);
};

export const saveShoppingList = async (req, res) => {
  const { title, items } = req.body;
  const list = await ShoppingList.create({
    user: req.user._id,
    title: title || 'Family Grocery List',
    items: items || []
  });
  res.status(201).json(list);
};

export const getMyRationSubscriptions = async (req, res) => {
  const subs = await RationSubscription.find({ user: req.user._id }).populate('items.product', 'name image sellingPricePaise');
  res.json(subs);
};

export const createRationSubscription = async (req, res) => {
  const { title, frequency, fulfillmentType, pickupSlot, items } = req.body;
  const daysMap = { weekly: 7, biweekly: 14, monthly: 30 };
  const nextRunAt = new Date(Date.now() + (daysMap[frequency] || 30) * 24 * 60 * 60 * 1000);
  const sub = await RationSubscription.create({
    user: req.user._id,
    title: title || 'Monthly Ration Basket',
    frequency: frequency || 'monthly',
    fulfillmentType: fulfillmentType || 'pickup',
    pickupSlot: pickupSlot || 'Morning (08:00 AM - 11:00 AM)',
    items,
    nextRunAt
  });
  res.status(201).json(sub);
};

export const subscribeBackInStock = async (req, res) => {
  await BackInStockAlert.findOneAndUpdate(
    { product: req.params.id, user: req.user._id },
    { product: req.params.id, user: req.user._id, notified: false },
    { upsert: true }
  );
  res.json({ message: 'You will be notified when this item is back in stock' });
};

// ─── PRIVATE SHOPKEEPER / ADMIN PRODUCT MANAGEMENT ───────────────────────────

export const adminGetProducts = async (req, res) => {
  const { search, category, includeArchived } = req.query;
  const query = {};
  if (includeArchived !== 'true') query.isArchived = { $ne: true };
  if (category) query.category = category;
  if (search) query.name = new RegExp(search, 'i');

  const products = await Product.find(query).populate('primarySupplier', 'name phone').sort({ createdAt: -1 });
  res.json(products);
};

export const adminCategorizePreview = async (req, res) => {
  const { name, localNames, description, brand } = req.body;
  const result = categorizeProduct({ name, localNames, description, brand });
  if (result.prohibited) {
    return res.status(400).json(result);
  }
  res.json(result);
};

export const adminCreateProduct = async (req, res) => {
  try {
    const body = req.body;
    // Auto-categorize if category/subcategory omitted
    const autoCat = categorizeProduct({
      name: body.name,
      localNames: body.localNames,
      description: body.description,
      brand: body.brand
    });

    if (autoCat.prohibited) {
      return res.status(400).json({ message: autoCat.reason, code: autoCat.code });
    }

    const category = body.category || autoCat.category;
    const subcategory = body.subcategory || autoCat.subcategory;
    const stockUnitConv =
      body.stockQty !== undefined && body.stockUnit
        ? toBaseUnitQuantity(body.stockQty, body.stockUnit)
        : null;
    const baseUnit = body.baseUnit || stockUnitConv?.baseUnit || autoCat.baseUnit || 'unit';

    let baseInventoryQty = Number(body.baseInventoryQty ?? 0);
    if (stockUnitConv) {
      baseInventoryQty = stockUnitConv.baseQty;
    } else if (body.stock !== undefined && !body.baseInventoryQty) {
      baseInventoryQty = Number(body.stock);
    }

    const sellingPricePaise = body.sellingPricePaise ?? toPaise(body.price ?? 0);
    const mrpPaise = body.mrpPaise ?? toPaise(body.mrp ?? body.price ?? 0);
    const purchaseCostPaise = body.purchaseCostPaise ?? toPaise(body.purchaseCost ?? 0);

    const product = await Product.create({
      name: body.name,
      localNames: body.localNames || [],
      brand: body.brand || (body.isUnbranded ? 'Local Unbranded' : 'Local Kirana'),
      isUnbranded: Boolean(body.isUnbranded),
      description: body.description || `${body.name} - quality kirana essential`,
      category,
      subcategory,
      qualityGrade: body.qualityGrade || 'Standard',
      image: body.image || getDefaultCategoryIllustration(category, subcategory),
      images: body.images || [],
      sku: body.sku || `KK-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      barcode: body.barcode || undefined,
      baseUnit,
      baseInventoryQty,
      lowStockThresholdBaseQty: body.lowStockThresholdBaseQty ?? (baseUnit === 'unit' ? 10 : 5000),
      isLoose: body.isLoose ?? autoCat.isLoose ?? false,
      variants: body.variants || [
        {
          label: baseUnit === 'g' ? '1 kg' : baseUnit === 'ml' ? '1 L' : '1 pc',
          baseUnitQty: baseUnit === 'unit' ? 1 : 1000,
          mrpPaise,
          sellingPricePaise
        }
      ],
      mrpPaise,
      sellingPricePaise,
      purchaseCostPaise,
      weightedAvgCostPaise: purchaseCostPaise,
      costReferenceBaseQty: baseUnit === 'unit' ? 1 : 1000,
      taxRateBps: body.taxRateBps ?? 0,
      taxInclusive: body.taxInclusive !== false,
      searchKeywords: body.searchKeywords || autoCat.searchKeywords || [],
      classificationConfidence: autoCat.confidence,
      catalogSource: body.catalogSource || 'manual',
      isPublished: body.isPublished !== false,
      isTrending: Boolean(body.isTrending),
      isPopular: Boolean(body.isPopular)
    });

    await PriceHistory.create({
      product: product._id,
      previousPurchaseCostPaise: 0,
      newPurchaseCostPaise: purchaseCostPaise,
      previousSellingPricePaise: 0,
      newSellingPricePaise: sellingPricePaise,
      reason: 'initial',
      status: 'published',
      changedBy: req.user._id
    });

    await recordAudit({
      actor: req.user,
      action: 'product_created',
      entityType: 'Product',
      entityId: product._id,
      after: { name: product.name, category, subcategory, sellingPricePaise },
      req
    });

    emitRealtimeEvent('storefront', 'product:updated', {
      productId: product._id,
      sellingPricePaise: product.sellingPricePaise,
      baseInventoryQty: product.baseInventoryQty,
      isPublished: product.isPublished
    });

    res.status(201).json(product);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const adminUpdateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const prevSnapshot = {
      sellingPricePaise: product.sellingPricePaise,
      purchaseCostPaise: product.purchaseCostPaise,
      baseInventoryQty: product.baseInventoryQty
    };

    const allowedFields = [
      'name', 'localNames', 'brand', 'isUnbranded', 'description', 'category', 'subcategory',
      'qualityGrade', 'image', 'images', 'barcode', 'baseUnit', 'isLoose', 'variants',
      'mrpPaise', 'wholesalePricePaise', 'wholesaleMinQty', 'isVerifiedRealInventory',
      'taxRateBps', 'taxInclusive', 'priceLocked', 'storageInstructions',
      'searchKeywords', 'isPublished', 'isArchived', 'isTrending', 'isPopular', 'lowStockThresholdBaseQty'
    ];
    for (const f of allowedFields) {
      if (req.body[f] !== undefined) product[f] = req.body[f];
    }

    if (req.body.mrpPaise === undefined && req.body.mrp !== undefined) {
      product.mrpPaise = toPaise(Number(req.body.mrp));
    }

    if (req.body.baseInventoryQty !== undefined) {
      product.baseInventoryQty = Math.max(0, Number(req.body.baseInventoryQty));
    } else if (req.body.stockQty !== undefined) {
      const { baseQty } = toBaseUnitQuantity(Number(req.body.stockQty), req.body.stockUnit || product.baseUnit);
      product.baseInventoryQty = Math.max(0, baseQty);
    }

    const incomingSellingPaise =
      req.body.sellingPricePaise !== undefined
        ? Number(req.body.sellingPricePaise)
        : req.body.price !== undefined
          ? toPaise(Number(req.body.price))
          : undefined;

    if (incomingSellingPaise !== undefined && incomingSellingPaise !== prevSnapshot.sellingPricePaise) {
      product.sellingPricePaise = incomingSellingPaise;
      if (!req.body.variants && Array.isArray(product.variants) && product.variants.length === 1) {
        product.variants[0].sellingPricePaise = incomingSellingPaise;
        product.variants[0].mrpPaise = Math.max(product.mrpPaise || incomingSellingPaise, incomingSellingPaise);
      }
      await PriceHistory.create({
        product: product._id,
        previousPurchaseCostPaise: prevSnapshot.purchaseCostPaise,
        newPurchaseCostPaise: product.purchaseCostPaise,
        previousSellingPricePaise: prevSnapshot.sellingPricePaise,
        newSellingPricePaise: product.sellingPricePaise,
        reason: 'manual_override',
        status: 'published',
        changedBy: req.user._id
      });
    }

    const incomingPurchaseCostPaise =
      req.body.purchaseCostPaise !== undefined
        ? Number(req.body.purchaseCostPaise)
        : req.body.purchaseCost !== undefined
          ? toPaise(Number(req.body.purchaseCost))
          : undefined;

    if (incomingPurchaseCostPaise !== undefined) {
      product.purchaseCostPaise = incomingPurchaseCostPaise;
      if (req.body.autoReprice) {
        await product.save();
        const priced = await evaluateAndApplyPricing({
          productId: product._id,
          newPurchaseCostPaise: incomingPurchaseCostPaise,
          reason: 'pricing_rule',
          actorId: req.user._id
        });
        return res.json(priced.product);
      }
    }

    await product.save();
    emitRealtimeEvent('storefront', 'product:updated', {
      productId: product._id,
      sellingPricePaise: product.sellingPricePaise,
      baseInventoryQty: product.baseInventoryQty,
      isPublished: product.isPublished
    });
    await recordAudit({
      actor: req.user,
      action: 'product_updated',
      entityType: 'Product',
      entityId: product._id,
      before: prevSnapshot,
      after: { sellingPricePaise: product.sellingPricePaise, baseInventoryQty: product.baseInventoryQty },
      req
    });

    res.json(product);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const adminBulkImportProducts = async (req, res) => {
  try {
    let rows = req.body.items;
    if (!rows && req.file?.buffer) {
      rows = await parseSpreadsheetBuffer(req.file.buffer, req.file.originalname || '');
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: 'No product rows supplied' });
    }

    const created = [];
    const rejected = [];

    for (const row of rows) {
      const name = row.name || row.extractedName;
      const cat = categorizeProduct({
        name,
        description: row.description || '',
        brand: row.brand || ''
      });
      if (cat.prohibited) {
        rejected.push({ name, reason: cat.reason });
        continue;
      }

      const conv = toBaseUnitQuantity(row.quantity || 10, row.unit || 'unit');
      const purchaseCostPaise = row.purchaseRatePaise || toPaise(row.purchasePrice || 50);
      const sellingPricePaise = row.sellingPricePaise || Math.round((purchaseCostPaise * 1.15) / 100) * 100;

      const doc = await Product.create({
        name,
        description: row.description || `${name} - kirana store essential`,
        category: row.category || cat.category,
        subcategory: row.subcategory || cat.subcategory,
        image: row.image || getDefaultCategoryIllustration(row.category || cat.category, row.subcategory || cat.subcategory),
        baseUnit: conv.baseUnit,
        baseInventoryQty: conv.baseQty,
        isLoose: conv.baseUnit !== 'unit',
        mrpPaise: row.mrpPaise || Math.round(sellingPricePaise * 1.1),
        sellingPricePaise,
        purchaseCostPaise,
        weightedAvgCostPaise: purchaseCostPaise,
        costReferenceBaseQty: conv.baseUnit === 'unit' ? 1 : 1000,
        catalogSource: 'import',
        isPublished: true
      });
      created.push(doc._id);
    }

    await recordAudit({
      actor: req.user,
      action: 'bulk_product_import',
      entityType: 'Product',
      after: { createdCount: created.length, rejectedCount: rejected.length },
      req
    });

    res.status(201).json({ createdCount: created.length, rejectedCount: rejected.length, rejected });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const adminDeleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  product.isArchived = true;
  product.isPublished = false;
  await product.save();
  emitRealtimeEvent('storefront', 'product:updated', { productId: product._id, isPublished: false });
  await recordAudit({ actor: req.user, action: 'product_archived', entityType: 'Product', entityId: product._id, req });
  res.json({ message: 'Product archived safely' });
};

export const adminUploadProductImage = async (req, res) => {
  try {
    if (!req.file?.buffer) {
      return res.status(400).json({ message: 'Please select or capture a product image file' });
    }
    const cropSquare = req.body?.cropSquare === 'true' || req.body?.cropSquare === true;
    const result = await processAndStoreProductImage(req.file.buffer, { cropSquare });

    if (req.body?.productId) {
      const product = await Product.findById(req.body.productId);
      if (product) {
        if (req.body.setPrimary === 'true' || !product.image || product.image.startsWith('/images/')) {
          product.image = result.url;
        }
        product.images = Array.from(new Set([...(product.images || []), result.url]));
        await product.save();
        emitRealtimeEvent('storefront', 'product:updated', { productId: product._id, image: product.image });
      }
    }

    await recordAudit({
      actor: req.user,
      action: 'product_image_uploaded',
      entityType: 'Product',
      entityId: req.body?.productId || undefined,
      after: { url: result.url, sizeBytes: result.sizeBytes, savingsPercent: result.savingsPercent },
      req
    });

    res.status(201).json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};
