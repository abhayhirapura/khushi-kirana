import { calculateLineTax } from '@khushi/shared';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { PosShift } from '../models/Operations.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { atomicDeductInventory, restoreInventory } from '../services/inventoryService.js';
import { recordAudit } from '../services/auditService.js';

export const openPosShift = async (req, res) => {
  const existing = await PosShift.findOne({ cashier: req.user._id, status: 'open' });
  if (existing) return res.json(existing);

  const shift = await PosShift.create({
    cashier: req.user._id,
    openingCashPaise: Math.max(0, Math.round(Number(req.body.openingCashPaise) || 0)),
    status: 'open'
  });
  res.status(201).json(shift);
};

export const getCurrentPosShift = async (req, res) => {
  const shift = await PosShift.findOne({ cashier: req.user._id, status: 'open' });
  res.json(shift);
};

export const closePosShift = async (req, res) => {
  const shift = await PosShift.findOne({ cashier: req.user._id, status: 'open' });
  if (!shift) return res.status(404).json({ message: 'No open POS shift found' });

  shift.closedAt = new Date();
  shift.expectedClosingCashPaise = shift.openingCashPaise + shift.cashSalesPaise - shift.returnsPaise;
  shift.actualClosingCashPaise = Math.round(Number(req.body.actualClosingCashPaise ?? shift.expectedClosingCashPaise));
  shift.notes = req.body.notes || '';
  shift.status = 'closed';
  await shift.save();
  res.json(shift);
};

/**
 * Creates a physical store POS sale using the exact same shared inventory and Digital Khata.
 * Supports cash, UPI, Khata, and split payments.
 */
export const createPosSale = async (req, res) => {
  try {
    const {
      items,
      customerId = null,
      customerPhone = null,
      paymentMethod = 'cash',
      splitPayments = [],
      discountPaise = 0,
      idempotencyKey = null
    } = req.body;

    if (idempotencyKey) {
      const dup = await Order.findOne({ idempotencyKey });
      if (dup) return res.status(200).json(dup);
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'POS bill must include items' });
    }

    let customer = null;
    if (customerId) customer = await User.findById(customerId);
    else if (customerPhone) customer = await User.findOne({ phone: String(customerPhone).replace(/\D/g, '').slice(-10) });

    const builtItems = [];
    let itemsSubtotalPaise = 0;
    let taxPaise = 0;

    for (const row of items) {
      const product = await Product.findById(row.productId || row.product);
      if (!product) return res.status(404).json({ message: 'Product not found' });

      const variant = (row.variantId && product.variants?.id(row.variantId)) || product.variants?.[0];
      const qty = Math.max(1, Math.round(Number(row.quantity) || 1));
      const baseUnitQtyPerItem = row.customBaseQty || variant?.baseUnitQty || (product.baseUnit === 'unit' ? 1 : 1000);
      const totalBaseQty = baseUnitQtyPerItem * qty;

      const standardUnitPricePaise = row.customBaseQty
        ? Math.round((product.sellingPricePaise / Math.max(1, product.costReferenceBaseQty || 1000)) * row.customBaseQty)
        : (variant ? variant.sellingPricePaise : product.sellingPricePaise);

      let unitPricePaise = standardUnitPricePaise;
      if (row.overrideUnitPricePaise !== undefined && row.overrideUnitPricePaise !== null && row.overrideUnitPricePaise !== '') {
        if (!['owner', 'admin'].includes(req.user.role)) {
          return res.status(403).json({ message: 'Only owner/admin can override POS line price' });
        }
        const overridePaise = Math.round(Number(row.overrideUnitPricePaise));
        if (!Number.isFinite(overridePaise) || overridePaise < 0) {
          return res.status(400).json({ message: 'Invalid price override amount' });
        }
        if (overridePaise !== standardUnitPricePaise) {
          unitPricePaise = overridePaise;
          await recordAudit({
            actor: req.user,
            action: 'pos_price_override',
            entityType: 'Product',
            entityId: product._id,
            before: { standardUnitPricePaise },
            after: { overridePaise, reason: row.overrideReason || 'Counter negotiation/bulk rate' },
            req
          });
        }
      }
      const lineGrossPaise = unitPricePaise * qty;

      const taxCalc = calculateLineTax({
        lineTotalPaise: lineGrossPaise,
        taxRateBps: product.taxRateBps || 0,
        taxInclusive: product.taxInclusive !== false
      });

      const costPerBase = (product.weightedAvgCostPaise || product.purchaseCostPaise || 0) / Math.max(1, product.costReferenceBaseQty || 1);

      itemsSubtotalPaise += taxCalc.grossPaise;
      if (!product.taxInclusive) taxPaise += taxCalc.taxPaise;

      builtItems.push({
        product: product._id,
        variantId: variant?._id?.toString(),
        variantLabel: row.customBaseQty ? `${row.customBaseQty} ${product.baseUnit}` : (variant?.label || 'Standard'),
        name: product.name,
        image: product.image,
        category: product.category,
        subcategory: product.subcategory,
        quantity: qty,
        baseUnit: product.baseUnit,
        baseUnitQtyPerItem,
        totalBaseQty,
        mrpPaise: variant ? variant.mrpPaise : product.mrpPaise,
        unitPricePaise,
        lineSubtotalPaise: taxCalc.taxableValuePaise,
        taxRateBps: product.taxRateBps || 0,
        taxPaise: taxCalc.taxPaise,
        lineTotalPaise: taxCalc.grossPaise,
        costSnapshotPaise: Math.round(costPerBase * totalBaseQty),
        packed: true
      });
    }

    const appliedDiscountPaise = Math.min(Math.max(0, Math.round(Number(discountPaise) || 0)), itemsSubtotalPaise);
    const totalPayablePaise = itemsSubtotalPaise + taxPaise - appliedDiscountPaise;

    // Validate Khata if used in single or split payment
    const khataPortion =
      paymentMethod === 'khata'
        ? totalPayablePaise
        : (splitPayments || []).filter((s) => s.method === 'khata').reduce((sum, s) => sum + s.amountPaise, 0);

    if (khataPortion > 0) {
      if (!customer || !customer.khataApproved) {
        return res.status(403).json({ message: 'Customer is not approved for Digital Khata' });
      }
      if ((customer.khataBalancePaise || 0) + khataPortion > (customer.khataCreditLimitPaise || 0)) {
        return res.status(400).json({ message: 'Customer Khata credit limit exceeded' });
      }
    }

    await atomicDeductInventory(builtItems, {
      movementType: 'sale_pos',
      referenceType: 'Order',
      performedBy: req.user._id
    });

    const order = await Order.create({
      customer: customer?._id || undefined,
      guestContact: !customer && customerPhone ? { name: 'Walk-in Customer', phone: customerPhone, verified: true } : undefined,
      source: 'pos',
      fulfillmentType: 'pos',
      fulfillmentStatus: 'completed',
      paymentStatus: khataPortion === totalPayablePaise ? 'khata_billed' : 'paid',
      paymentMethod,
      splitPayments: splitPayments || [],
      orderItems: builtItems,
      pricing: {
        itemsSubtotalPaise,
        couponDiscountPaise: appliedDiscountPaise,
        taxPaise,
        deliveryFeePaise: 0,
        totalPayablePaise,
        paidAmountPaise: totalPayablePaise - khataPortion,
        refundedAmountPaise: 0
      },
      paidAt: new Date(),
      stockDeducted: true,
      idempotencyKey: idempotencyKey || undefined,
      statusHistory: [{ status: 'completed', note: 'Counter POS bill', changedBy: req.user._id }]
    });

    if (khataPortion > 0 && customer) {
      const updatedCustomer = await User.findByIdAndUpdate(
        customer._id,
        { $inc: { khataBalancePaise: khataPortion } },
        { new: true }
      );
      await KhataLedgerEntry.create({
        accountType: 'customer',
        customer: customer._id,
        entryType: 'credit_purchase',
        amountPaise: khataPortion,
        direction: 'debit',
        balanceAfterPaise: updatedCustomer.khataBalancePaise,
        order: order._id,
        note: `POS Bill ${order.orderNumber}`,
        recordedBy: req.user._id
      });
    }

    // Update open POS shift totals if cashier has an open shift
    const shift = await PosShift.findOne({ cashier: req.user._id, status: 'open' });
    if (shift) {
      if (paymentMethod === 'cash') shift.cashSalesPaise += totalPayablePaise;
      else if (paymentMethod === 'upi') shift.upiSalesPaise += totalPayablePaise;
      else if (paymentMethod === 'khata') shift.khataSalesPaise += totalPayablePaise;
      else if (paymentMethod === 'split') {
        for (const sp of splitPayments) {
          if (sp.method === 'cash') shift.cashSalesPaise += sp.amountPaise;
          if (sp.method === 'upi') shift.upiSalesPaise += sp.amountPaise;
          if (sp.method === 'khata') shift.khataSalesPaise += sp.amountPaise;
        }
      }
      await shift.save();
    }

    await recordAudit({
      actor: req.user,
      action: 'pos_sale_created',
      entityType: 'Order',
      entityId: order._id,
      after: { orderNumber: order.orderNumber, totalPayablePaise },
      req
    });

    res.status(201).json(order);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const syncOfflinePosSales = async (req, res) => {
  const { sales = [] } = req.body;
  const results = [];
  for (const sale of sales) {
    try {
      // Reuse createPosSale logic via internal simulation
      const fakeReq = { body: sale, user: req.user, ip: req.ip, headers: req.headers };
      let payload = null;
      let statusCode = 200;
      const fakeRes = {
        status(code) { statusCode = code; return this; },
        json(data) { payload = data; return this; }
      };
      await createPosSale(fakeReq, fakeRes);
      results.push({ idempotencyKey: sale.idempotencyKey, statusCode, ok: statusCode < 300, order: payload });
    } catch (err) {
      results.push({ idempotencyKey: sale.idempotencyKey, ok: false, error: err.message });
    }
  }
  res.json({ synced: results.filter((r) => r.ok).length, results });
};

export const processPosReturn = async (req, res) => {
  try {
    const { orderId, reason = 'Customer counter return' } = req.body;
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.stockDeducted) {
      await restoreInventory(order.orderItems, {
        movementType: 'return_customer',
        referenceType: 'Order',
        referenceId: order._id,
        performedBy: req.user._id,
        note: reason
      });
      order.stockDeducted = false;
    }

    order.fulfillmentStatus = 'cancelled';
    order.paymentStatus = 'refunded';
    order.pricing.refundedAmountPaise = order.pricing.paidAmountPaise;
    order.statusHistory.push({ status: 'cancelled', note: `POS Return: ${reason}`, changedBy: req.user._id });
    await order.save();

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
