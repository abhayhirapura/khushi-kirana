import Product from '../models/Product.js';
import { InventoryBatch, StockMovement, StockReservation } from '../models/Inventory.js';
import { BackInStockAlert } from '../models/Operations.js';
import { sendNotification } from './notificationService.js';

/**
 * Atomically deducts shared base-unit inventory for multiple items without overselling.
 * If any item fails due to insufficient stock, all previously deducted items in this call are rolled back.
 */
export async function atomicDeductInventory(items, {
  movementType = 'sale_online',
  referenceType = 'Order',
  referenceId = null,
  performedBy = null
} = {}) {
  const completedDeductions = [];

  try {
    for (const item of items) {
      const needed = Math.round(Number(item.totalBaseQty));
      if (!Number.isFinite(needed) || needed <= 0) {
        throw new Error(`Invalid inventory deduction quantity for product ${item.product}`);
      }

      // Atomic conditional update: only succeeds if available (baseInventoryQty - reservedBaseQty) >= needed
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.product,
          isArchived: { $ne: true },
          $expr: {
            $gte: [
              { $subtract: ['$baseInventoryQty', '$reservedBaseQty'] },
              needed
            ]
          }
        },
        {
          $inc: { baseInventoryQty: -needed }
        },
        { new: true }
      );

      if (!updated) {
        const prod = await Product.findById(item.product).select('name baseInventoryQty reservedBaseQty baseUnit');
        const available = prod ? Math.max(0, prod.baseInventoryQty - prod.reservedBaseQty) : 0;
        const err = new Error(
          prod
            ? `Insufficient stock for ${prod.name}. Available: ${available} ${prod.baseUnit}`
            : `Product not found`
        );
        err.statusCode = 400;
        throw err;
      }

      const prevQty = updated.baseInventoryQty + needed;
      completedDeductions.push({
        productId: updated._id,
        needed,
        prevQty,
        newQty: updated.baseInventoryQty,
        weightedAvgCostPaise: updated.weightedAvgCostPaise || updated.purchaseCostPaise || 0
      });

      // Deduct from active batches using FEFO (earliest expiryDate first, then oldest)
      await deductFromBatchesFEFO(updated._id, needed);

      await StockMovement.create({
        product: updated._id,
        type: movementType,
        deltaBaseQty: -needed,
        previousBaseQty: prevQty,
        newBaseQty: updated.baseInventoryQty,
        unitCostPaise: updated.weightedAvgCostPaise || updated.purchaseCostPaise || 0,
        referenceType,
        referenceId,
        performedBy
      });

      // Low-stock alert check
      if (updated.baseInventoryQty <= (updated.lowStockThresholdBaseQty || 0)) {
        await sendNotification({
          recipientRole: 'shopkeeper',
          eventType: 'low_stock',
          title: `Low Stock Alert: ${updated.name}`,
          body: `Remaining stock: ${updated.baseInventoryQty} ${updated.baseUnit}. Please restock soon.`,
          dedupeKey: `low_stock:${updated._id}:${new Date().toISOString().slice(0, 10)}`,
          metadata: { productId: updated._id }
        });
      }
    }

    return completedDeductions;
  } catch (error) {
    // Compensating rollback for any items already deducted in this batch
    for (const done of completedDeductions) {
      await Product.findByIdAndUpdate(done.productId, {
        $inc: { baseInventoryQty: done.needed }
      });
      await StockMovement.create({
        product: done.productId,
        type: 'rollback',
        deltaBaseQty: done.needed,
        previousBaseQty: done.newQty,
        newBaseQty: done.prevQty,
        referenceType,
        referenceId,
        note: 'Automatic rollback after multi-item deduction failure',
        performedBy
      });
    }
    throw error;
  }
}

async function deductFromBatchesFEFO(productId, neededQty) {
  let remainingToDeduct = neededQty;
  const batches = await InventoryBatch.find({
    product: productId,
    status: 'active',
    remainingBaseQty: { $gt: 0 }
  }).sort({ expiryDate: 1, createdAt: 1 });

  for (const batch of batches) {
    if (remainingToDeduct <= 0) break;
    const take = Math.min(batch.remainingBaseQty, remainingToDeduct);
    batch.remainingBaseQty -= take;
    if (batch.remainingBaseQty <= 0) {
      batch.status = 'depleted';
    }
    await batch.save();
    remainingToDeduct -= take;
  }
}

/**
 * Restores base-unit inventory (e.g., on order cancellation or customer return).
 */
export async function restoreInventory(items, {
  movementType = 'cancellation_restore',
  referenceType = 'Order',
  referenceId = null,
  performedBy = null,
  note = ''
} = {}) {
  for (const item of items) {
    const qty = Math.round(Number(item.totalBaseQty));
    if (!qty || qty <= 0) continue;

    const updated = await Product.findByIdAndUpdate(
      item.product,
      { $inc: { baseInventoryQty: qty } },
      { new: true }
    );
    if (updated) {
      await StockMovement.create({
        product: updated._id,
        type: movementType,
        deltaBaseQty: qty,
        previousBaseQty: updated.baseInventoryQty - qty,
        newBaseQty: updated.baseInventoryQty,
        referenceType,
        referenceId,
        note,
        performedBy
      });
    }
  }
}

/**
 * Creates a temporary stock reservation (e.g., during online checkout before Razorpay completion)
 * and cleans up expired reservations first.
 */
export async function createStockReservation(items, { userId = null, orderId = null, ttlMinutes = 15 } = {}) {
  await releaseExpiredReservations();
  const reserved = [];

  try {
    for (const item of items) {
      const qty = Math.round(Number(item.totalBaseQty));
      const updated = await Product.findOneAndUpdate(
        {
          _id: item.product,
          $expr: {
            $gte: [
              { $subtract: ['$baseInventoryQty', '$reservedBaseQty'] },
              qty
            ]
          }
        },
        { $inc: { reservedBaseQty: qty } },
        { new: true }
      );
      if (!updated) {
        throw Object.assign(new Error(`Insufficient stock to reserve product`), { statusCode: 400 });
      }
      reserved.push({ product: item.product, baseQty: qty });
    }

    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
    return await StockReservation.create({
      user: userId || undefined,
      order: orderId || undefined,
      items: reserved,
      status: 'active',
      expiresAt
    });
  } catch (err) {
    for (const r of reserved) {
      await Product.findByIdAndUpdate(r.product, { $inc: { reservedBaseQty: -r.baseQty } });
    }
    throw err;
  }
}

export async function releaseReservation(reservationId) {
  if (!reservationId) return;
  const reservation = await StockReservation.findOneAndUpdate(
    { _id: reservationId, status: 'active' },
    { status: 'released' },
    { new: true }
  );
  if (!reservation) return;
  for (const item of reservation.items) {
    await Product.findByIdAndUpdate(item.product, {
      $inc: { reservedBaseQty: -item.baseQty }
    });
  }
}

export async function commitReservation(reservationId, { orderId, performedBy = null } = {}) {
  if (!reservationId) return null;
  const reservation = await StockReservation.findOneAndUpdate(
    { _id: reservationId, status: 'active' },
    { status: 'committed' },
    { new: true }
  );
  if (!reservation) return null;

  for (const item of reservation.items) {
    const updated = await Product.findByIdAndUpdate(
      item.product,
      {
        $inc: {
          reservedBaseQty: -item.baseQty,
          baseInventoryQty: -item.baseQty
        }
      },
      { new: true }
    );
    if (updated) {
      await deductFromBatchesFEFO(updated._id, item.baseQty);
      await StockMovement.create({
        product: updated._id,
        type: 'sale_online',
        deltaBaseQty: -item.baseQty,
        previousBaseQty: updated.baseInventoryQty + item.baseQty,
        newBaseQty: updated.baseInventoryQty,
        referenceType: 'Order',
        referenceId: orderId,
        performedBy
      });
    }
  }
  return reservation;
}

export async function releaseExpiredReservations() {
  const expiredList = await StockReservation.find({
    status: 'active',
    expiresAt: { $lte: new Date() }
  });
  for (const res of expiredList) {
    await releaseReservation(res._id);
    res.status = 'expired';
    await res.save();
  }
}

/**
 * Adds stock from a supplier purchase/invoice and updates weighted average cost.
 */
export async function addPurchaseStock({
  productId,
  baseQty,
  purchaseCostPaisePerRef,
  costReferenceBaseQty = 1000,
  batchNumber = '',
  mfgDate = null,
  expiryDate = null,
  supplierId = null,
  invoiceId = null,
  performedBy = null,
  note = ''
}) {
  const product = await Product.findById(productId);
  if (!product) throw new Error('Product not found');

  const qty = Math.round(Number(baseQty));
  const prevQty = product.baseInventoryQty || 0;
  const refQty = costReferenceBaseQty || product.costReferenceBaseQty || 1000;

  // Weighted average cost calculation (in paise per refQty)
  const existingCost = product.weightedAvgCostPaise || product.purchaseCostPaise || purchaseCostPaisePerRef || 0;
  const newWeightedCost =
    prevQty + qty > 0 && purchaseCostPaisePerRef > 0
      ? Math.round((prevQty * existingCost + qty * purchaseCostPaisePerRef) / (prevQty + qty))
      : purchaseCostPaisePerRef || existingCost;

  product.baseInventoryQty = prevQty + qty;
  if (purchaseCostPaisePerRef > 0) {
    product.purchaseCostPaise = purchaseCostPaisePerRef;
    product.costReferenceBaseQty = refQty;
    product.weightedAvgCostPaise = newWeightedCost;
  }
  if (supplierId && !product.primarySupplier) {
    product.primarySupplier = supplierId;
  }
  await product.save();

  const batch = await InventoryBatch.create({
    product: product._id,
    batchNumber: batchNumber || `BATCH-${Date.now().toString(36).toUpperCase()}`,
    mfgDate: mfgDate || undefined,
    expiryDate: expiryDate || undefined,
    initialBaseQty: qty,
    remainingBaseQty: qty,
    purchaseCostPaisePerRef: purchaseCostPaisePerRef || 0,
    costReferenceBaseQty: refQty,
    supplier: supplierId || undefined,
    invoiceId: invoiceId || undefined,
    status: 'active'
  });

  const movement = await StockMovement.create({
    product: product._id,
    batch: batch._id,
    type: 'purchase',
    deltaBaseQty: qty,
    previousBaseQty: prevQty,
    newBaseQty: product.baseInventoryQty,
    unitCostPaise: purchaseCostPaisePerRef || 0,
    referenceType: invoiceId ? 'SupplierInvoice' : 'Manual',
    referenceId: invoiceId || undefined,
    note,
    performedBy
  });

  if (prevQty <= 0 && product.baseInventoryQty > 0) {
    const alerts = await BackInStockAlert.find({ product: product._id, notified: false });
    for (const al of alerts) {
      await sendNotification({
        recipientId: al.user,
        recipientRole: 'customer',
        eventType: 'back_in_stock',
        title: `Back in Stock: ${product.name}`,
        body: `${product.name} is now available at Khushi Kirana!`,
        dedupeKey: `bis:${product._id}:${al.user}:${new Date().toISOString().slice(0, 10)}`
      });
      al.notified = true;
      await al.save();
    }
  }

  return { product, batch, movement };
}

export async function getInventoryAnalytics() {
  const products = await Product.find({ isArchived: { $ne: true } }).lean();
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const lowStock = [];
  const outOfStock = [];
  let totalValuationPaise = 0;

  for (const p of products) {
    const avail = Math.max(0, (p.baseInventoryQty || 0) - (p.reservedBaseQty || 0));
    const unitCost = (p.weightedAvgCostPaise || p.purchaseCostPaise || 0) / Math.max(1, p.costReferenceBaseQty || 1);
    totalValuationPaise += Math.round(avail * unitCost);

    if (avail === 0) outOfStock.push(p);
    else if (avail <= (p.lowStockThresholdBaseQty || 0)) lowStock.push(p);
  }

  const expiringBatches = await InventoryBatch.find({
    status: 'active',
    remainingBaseQty: { $gt: 0 },
    expiryDate: { $lte: in30Days }
  })
    .populate('product', 'name baseUnit category')
    .sort({ expiryDate: 1 })
    .limit(50);

  // Slow-moving / dead stock: products with stock > 0 and no sale movements in last 30 days
  const recentSaleProductIds = await StockMovement.distinct('product', {
    type: { $in: ['sale_online', 'sale_pos'] },
    createdAt: { $gte: thirtyDaysAgo }
  });
  const recentSet = new Set(recentSaleProductIds.map((id) => id.toString()));
  const slowMoving = products
    .filter((p) => (p.baseInventoryQty || 0) > 0 && !recentSet.has(p._id.toString()))
    .slice(0, 30);

  // Reorder suggestions based on low stock + 30-day demand
  const salesAgg = await StockMovement.aggregate([
    { $match: { type: { $in: ['sale_online', 'sale_pos'] }, createdAt: { $gte: thirtyDaysAgo } } },
    { $group: { _id: '$product', totalSoldBaseQty: { $sum: { $abs: '$deltaBaseQty' } } } }
  ]);
  const salesMap = new Map(salesAgg.map((s) => [s._id.toString(), s.totalSoldBaseQty]));

  const reorderSuggestions = [...outOfStock, ...lowStock].map((p) => {
    const monthlyDemand = salesMap.get(p._id.toString()) || (p.lowStockThresholdBaseQty || 5000) * 2;
    const suggestedQty = Math.max(monthlyDemand - (p.baseInventoryQty || 0), p.lowStockThresholdBaseQty || 5000);
    return {
      productId: p._id,
      name: p.name,
      category: p.category,
      baseUnit: p.baseUnit,
      currentBaseQty: p.baseInventoryQty,
      monthlyDemandBaseQty: monthlyDemand,
      suggestedOrderBaseQty: suggestedQty
    };
  });

  return {
    totalValuationPaise,
    totalProducts: products.length,
    lowStockCount: lowStock.length,
    outOfStockCount: outOfStock.length,
    lowStock: lowStock.slice(0, 30),
    outOfStock: outOfStock.slice(0, 30),
    expiringBatches,
    slowMoving,
    reorderSuggestions
  };
}
