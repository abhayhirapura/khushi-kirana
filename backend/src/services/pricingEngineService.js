import { calculateAutomatedSellingPrice } from '@khushi/shared';
import Product from '../models/Product.js';
import { PricingRule, PriceHistory } from '../models/Pricing.js';
import StoreSettings from '../models/StoreSettings.js';
import { emitRealtimeEvent, sendNotification } from './notificationService.js';

/**
 * Resolves the highest-priority active pricing rule for a product.
 * Priority order: product > subcategory > category > global.
 */
export async function resolvePricingRule(product) {
  const rules = await PricingRule.find({ isActive: true }).sort({ priority: -1, createdAt: -1 });
  return (
    rules.find((r) => r.scope === 'product' && r.product?.toString() === product._id.toString()) ||
    rules.find((r) => r.scope === 'subcategory' && r.subcategory === product.subcategory) ||
    rules.find((r) => r.scope === 'category' && r.category === product.category) ||
    rules.find((r) => r.scope === 'global') ||
    null
  );
}

/**
 * Computes and optionally publishes a new selling price when trusted purchase cost arrives.
 * Respects priceLock, MRP limits, min profit, and maxAutoChangePercent exception thresholds.
 */
export async function evaluateAndApplyPricing({
  productId,
  newPurchaseCostPaise,
  costReferenceBaseQty = null,
  reason = 'invoice_auto',
  invoiceId = null,
  actorId = null,
  forcePublish = false,
  useWeightedAverage = false
}) {
  const product = await Product.findById(productId);
  if (!product) throw new Error('Product not found');

  const settings = await StoreSettings.getSingleton();
  const prevCost = product.weightedAvgCostPaise || product.purchaseCostPaise || 0;
  const prevSelling = product.sellingPricePaise || 0;
  const refQty = costReferenceBaseQty || product.costReferenceBaseQty || 1000;

  // Update purchase cost record privately while preserving weighted average if already set
  if (newPurchaseCostPaise > 0) {
    product.purchaseCostPaise = Math.round(newPurchaseCostPaise);
    product.costReferenceBaseQty = refQty;
    if (!product.weightedAvgCostPaise || !useWeightedAverage) {
      product.weightedAvgCostPaise = product.purchaseCostPaise;
    }
  }

  if (product.priceLocked && !forcePublish) {
    await product.save();
    return { status: 'skipped_locked', product, history: null };
  }

  const rule = await resolvePricingRule(product);
  const mode = rule?.mode || 'markup_percent';
  const value = rule?.value ?? 12; // sensible default 12% kirana markup if no rule configured
  const minProfitPaise = rule?.minProfitPaise ?? 0;
  const maxSellingPricePaise = rule?.maxSellingPricePaise ?? 0;
  const roundingRule = rule?.roundingRule || 'nearest_rupee';
  const maxAutoPct = rule?.maxAutoChangePercent ?? settings.autoPilotConfig?.maxAutoPriceChangePct ?? 15;

  const effectiveCost = (useWeightedAverage && product.weightedAvgCostPaise > 0)
    ? product.weightedAvgCostPaise
    : product.purchaseCostPaise;
  if (!effectiveCost || effectiveCost <= 0) {
    await product.save();
    return { status: 'skipped_no_cost', product, history: null };
  }

  const calc = calculateAutomatedSellingPrice({
    purchaseCostPaise: effectiveCost,
    mrpPaise: product.mrpPaise || 0,
    mode,
    value,
    minProfitPaise,
    maxSellingPricePaise,
    roundingRule
  });

  const changePercent = prevSelling > 0
    ? Number((((calc.sellingPricePaise - prevSelling) / prevSelling) * 100).toFixed(2))
    : 0;

  const isSuspicious =
    !forcePublish &&
    prevSelling > 0 &&
    (Math.abs(changePercent) > maxAutoPct || calc.actualMarginPct < (settings.autoPilotConfig?.minGrossMarginPct ?? 3));

  const status = isSuspicious ? 'pending_approval' : 'published';

  const history = await PriceHistory.create({
    product: product._id,
    previousPurchaseCostPaise: prevCost,
    newPurchaseCostPaise: effectiveCost,
    previousSellingPricePaise: prevSelling,
    newSellingPricePaise: calc.sellingPricePaise,
    changePercent,
    reason,
    status,
    ruleApplied: rule?._id,
    invoiceRef: invoiceId || undefined,
    changedBy: actorId || undefined,
    notes: isSuspicious
      ? `Flagged for review: ${changePercent}% change (threshold ±${maxAutoPct}%), margin ${calc.actualMarginPct}%`
      : `Applied rule (${mode}: ${value})`
  });

  if (status === 'published') {
    await applySellingPriceToProductAndVariants(product, calc.sellingPricePaise, refQty);
    emitRealtimeEvent('storefront', 'price:updated', {
      productId: product._id,
      sellingPricePaise: product.sellingPricePaise
    });
  } else {
    await product.save();
    await sendNotification({
      recipientRole: 'shopkeeper',
      eventType: 'suspicious_price_change',
      title: `Price Review Required: ${product.name}`,
      body: `Suggested ₹${(calc.sellingPricePaise / 100).toFixed(2)} (${changePercent > 0 ? '+' : ''}${changePercent}%) awaits your approval.`,
      metadata: { productId: product._id, priceHistoryId: history._id }
    });
  }

  return { status, product, history, calculation: calc };
}

export async function applySellingPriceToProductAndVariants(product, newPrimarySellingPaise, refQty = null) {
  const referenceQty = refQty || product.costReferenceBaseQty || 1000;
  product.sellingPricePaise = Math.round(newPrimarySellingPaise);

  // Sync variant prices proportionally by baseUnitQty + variant packagingCostPaise
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const perBasePaise = product.sellingPricePaise / Math.max(1, referenceQty);
    for (const variant of product.variants) {
      const scaled = Math.round(perBasePaise * variant.baseUnitQty) + (variant.packagingCostPaise || 0);
      const rounded = Math.round(scaled / 100) * 100; // clean rupee rounding
      variant.sellingPricePaise = variant.mrpPaise > 0 ? Math.min(rounded, variant.mrpPaise) : rounded;
      variant.discountPercent = variant.mrpPaise > 0 && variant.sellingPricePaise < variant.mrpPaise
        ? Math.round(((variant.mrpPaise - variant.sellingPricePaise) / variant.mrpPaise) * 100)
        : 0;
    }
  }

  await product.save();
  return product;
}

export async function approvePendingPriceChange(priceHistoryId, actorId) {
  const history = await PriceHistory.findById(priceHistoryId);
  if (!history) throw new Error('Price history entry not found');
  if (history.status !== 'pending_approval') {
    throw new Error('Price change is not pending approval');
  }

  const product = await Product.findById(history.product);
  if (!product) throw new Error('Product not found');

  await applySellingPriceToProductAndVariants(product, history.newSellingPricePaise, product.costReferenceBaseQty);
  history.status = 'published';
  history.changedBy = actorId;
  history.notes = `${history.notes} | Approved by admin`;
  await history.save();

  emitRealtimeEvent('storefront', 'price:updated', {
    productId: product._id,
    sellingPricePaise: product.sellingPricePaise
  });

  return { product, history };
}

export async function rollbackPriceChange(priceHistoryId, actorId) {
  const history = await PriceHistory.findById(priceHistoryId);
  if (!history) throw new Error('Price history entry not found');

  const product = await Product.findById(history.product);
  if (!product) throw new Error('Product not found');

  const currentSelling = product.sellingPricePaise;
  await applySellingPriceToProductAndVariants(product, history.previousSellingPricePaise, product.costReferenceBaseQty);
  if (history.previousPurchaseCostPaise > 0) {
    product.purchaseCostPaise = history.previousPurchaseCostPaise;
    await product.save();
  }

  history.status = 'rolled_back';
  await history.save();

  const rollbackEntry = await PriceHistory.create({
    product: product._id,
    previousPurchaseCostPaise: history.newPurchaseCostPaise,
    newPurchaseCostPaise: history.previousPurchaseCostPaise,
    previousSellingPricePaise: currentSelling,
    newSellingPricePaise: history.previousSellingPricePaise,
    reason: 'rollback',
    status: 'published',
    changedBy: actorId,
    notes: `Rolled back price change ${history._id}`
  });

  emitRealtimeEvent('storefront', 'price:updated', {
    productId: product._id,
    sellingPricePaise: product.sellingPricePaise
  });

  return { product, rollbackEntry };
}
