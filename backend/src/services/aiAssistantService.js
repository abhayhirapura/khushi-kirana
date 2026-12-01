import { expandSearchTerms, toBaseUnitQuantity, formatINR } from '@khushi/shared';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { Supplier, SupplierInvoice } from '../models/Supplier.js';
import { Expense } from '../models/Operations.js';
import { getInventoryAnalytics } from './inventoryService.js';
import { isolateUntrustedDocumentText } from '../utils/sanitize.js';

/**
 * Customer AI Shopping Assistant:
 * Parses multilingual natural-language shopping lists like:
 * "5 kilo chawal, 2 kilo arhar dal aur 1 litre sarso ka tel chahiye"
 * Matches ONLY real published catalog products, never fabricates prices or stock,
 * and returns a preview requiring explicit customer confirmation before adding to cart.
 */
export async function runCustomerShoppingAssistant({ query = '', budgetRupees = null, userId = null }) {
  const safeQuery = String(query || '').trim();
  if (!safeQuery) {
    return {
      reply: 'कृपया बताएं आपको क्या सामान चाहिए, जैसे: "5 kilo chawal, 2 kilo arhar dal aur 1 litre sarso ka tel chahiye".',
      matchedItems: [],
      unmatchedClauses: [],
      requiresConfirmation: false
    };
  }

  // Split multi-item request on commas, "aur", "and", "+", newlines
  const clauses = safeQuery
    .split(/[,+\n]|\s+(?:aur|and|तथा|और|અને)\s+/i)
    .map((c) => c.replace(/(chahiye|dena|bhejo|please|mangao|de do|લો|જોઈએ)$/i, '').trim())
    .filter(Boolean);

  const products = await Product.find({ isPublished: true, isArchived: { $ne: true } }).lean();
  const matchedItems = [];
  const unmatchedClauses = [];

  for (const clause of clauses) {
    const qtyMatch = clause.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|gram|l|ltr|litre|liter|ml|pcs?|pack|packet|किलो|ग्राम|लीटर)?/i);
    const requestedQty = qtyMatch ? Number(qtyMatch[1]) : 1;
    const requestedUnit = qtyMatch?.[2] || '';
    const itemQuery = clause
      .replace(/(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|gram|l|ltr|litre|liter|ml|pcs?|pack|packet|किलो|ग्राम|लीटर)?/i, '')
      .trim() || clause;

    const expandedTerms = expandSearchTerms(itemQuery);

    let bestProduct = null;
    let bestScore = 0;

    for (const p of products) {
      const hay = `${p.name} ${(p.localNames || []).join(' ')} ${p.brand || ''} ${p.subcategory || ''} ${(p.searchKeywords || []).join(' ')}`.toLowerCase();
      let score = 0;
      for (const term of expandedTerms) {
        if (hay.includes(term.toLowerCase())) {
          score += term.length > 3 ? 2 : 1;
        }
      }
      if (score > bestScore && (p.baseInventoryQty - p.reservedBaseQty) > 0) {
        bestScore = score;
        bestProduct = p;
      }
    }

    if (!bestProduct || bestScore === 0) {
      unmatchedClauses.push(clause);
      continue;
    }

    // Determine best variant or quantity
    let selectedVariant = null;
    let count = 1;

    if (requestedUnit && bestProduct.variants?.length > 0) {
      try {
        const targetConv = toBaseUnitQuantity(requestedQty, requestedUnit);
        if (targetConv.baseUnit === bestProduct.baseUnit) {
          // Exact variant match
          selectedVariant = bestProduct.variants.find((v) => v.baseUnitQty === targetConv.baseQty);
          if (!selectedVariant) {
            // Try scaling 1kg / 1L variant
            const unitVar = bestProduct.variants.find((v) => v.baseUnitQty === 1000) || bestProduct.variants[0];
            selectedVariant = unitVar;
            count = Math.max(1, Math.round(targetConv.baseQty / Math.max(1, unitVar.baseUnitQty)));
          }
        }
      } catch {
        selectedVariant = bestProduct.variants[0];
      }
    } else if (bestProduct.variants?.length > 0) {
      selectedVariant = bestProduct.variants[0];
      count = Math.max(1, Math.round(requestedQty));
    }

    const unitPricePaise = selectedVariant ? selectedVariant.sellingPricePaise : bestProduct.sellingPricePaise;
    const lineTotalPaise = unitPricePaise * count;

    matchedItems.push({
      productId: bestProduct._id,
      name: bestProduct.name,
      variantId: selectedVariant?._id || null,
      variantLabel: selectedVariant?.label || 'Standard',
      quantity: count,
      unitPricePaise,
      lineTotalPaise,
      inStock: (bestProduct.baseInventoryQty - bestProduct.reservedBaseQty) >= (selectedVariant?.baseUnitQty || 1) * count,
      image: bestProduct.image
    });
  }

  let totalPaise = matchedItems.reduce((s, it) => s + it.lineTotalPaise, 0);

  // If budget specified, trim/warn without fabricating prices
  let budgetNote = '';
  if (budgetRupees && totalPaise > budgetRupees * 100) {
    budgetNote = `Total (${formatINR(totalPaise)}) exceeds your ₹${budgetRupees} budget. You can adjust quantities before adding to basket.`;
  }

  // Also include out-of-stock alternatives or previous favorites if requested
  let pastSuggestions = [];
  if (userId && /repeat|previous|pichla|monthly|ration/i.test(safeQuery)) {
    const lastOrder = await Order.findOne({ customer: userId, fulfillmentStatus: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .lean();
    if (lastOrder) {
      pastSuggestions = lastOrder.orderItems.map((it) => ({
        productId: it.product,
        name: it.name,
        variantLabel: it.variantLabel,
        quantity: it.quantity
      }));
    }
  }

  return {
    reply: matchedItems.length
      ? `Found ${matchedItems.length} matching item(s) in Khushi Kirana catalog (Total: ${formatINR(totalPaise)}). Confirm to add them to your basket.${budgetNote ? ' ' + budgetNote : ''}`
      : 'Sorry, no matching products are currently available in our catalog.',
    matchedItems,
    unmatchedClauses,
    estimatedTotalPaise: totalPaise,
    requiresConfirmation: matchedItems.length > 0,
    pastSuggestions
  };
}

/**
 * Private Shopkeeper AI Business Assistant:
 * Uses ONLY verified MongoDB queries & deterministic math.
 * Protected against prompt injection and never modifies financial/inventory data without explicit UI confirmation.
 */
export async function runShopkeeperBusinessAssistant({ question = '' }) {
  const cleanQ = isolateUntrustedDocumentText(question).toLowerCase();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  // 1. Today's sales & profit ("aaj kitni sale hui", "aaj kitna profit hua")
  if (/sale|bikri|revenue|profit|munafa|kamai|aaj|today/i.test(cleanQ)) {
    const orders = await Order.find({
      createdAt: { $gte: todayStart },
      fulfillmentStatus: { $ne: 'cancelled' }
    }).lean();

    const totalSalesPaise = orders.reduce((s, o) => s + (o.pricing?.totalPayablePaise || 0), 0);
    const totalCogsPaise = orders.reduce(
      (s, o) => s + o.orderItems.reduce((cs, it) => cs + (it.costSnapshotPaise || 0), 0),
      0
    );
    const grossProfitPaise = totalSalesPaise - totalCogsPaise;

    const todayExpenses = await Expense.find({ incurredAt: { $gte: todayStart } }).lean();
    const expensesPaise = todayExpenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
    const netProfitEstimatePaise = grossProfitPaise - expensesPaise;

    return {
      intent: 'sales_and_profit',
      verified: true,
      answer: `Today's Orders: ${orders.length} | Sales: ${formatINR(totalSalesPaise)} | Gross Profit: ${formatINR(grossProfitPaise)} | Expenses: ${formatINR(expensesPaise)} | Net Profit Estimate: ${formatINR(netProfitEstimatePaise)}`,
      data: {
        ordersCount: orders.length,
        totalSalesPaise,
        totalCogsPaise,
        grossProfitPaise,
        expensesPaise,
        netProfitEstimatePaise
      }
    };
  }

  // 2. Low stock / restock ("khatam hone wala", "low stock", "stock available")
  if (/khatam|low stock|out of stock|stock|inventory|available/i.test(cleanQ)) {
    const analytics = await getInventoryAnalytics();
    return {
      intent: 'inventory_status',
      verified: true,
      answer: `Total Products: ${analytics.totalProducts} | Out of Stock: ${analytics.outOfStockCount} | Low Stock: ${analytics.lowStockCount} | Inventory Valuation: ${formatINR(analytics.totalValuationPaise)}`,
      data: {
        outOfStock: analytics.outOfStock.slice(0, 10).map((p) => ({ id: p._id, name: p.name })),
        lowStock: analytics.lowStock.slice(0, 10).map((p) => ({ id: p._id, name: p.name, baseInventoryQty: p.baseInventoryQty, baseUnit: p.baseUnit })),
        reorderSuggestions: analytics.reorderSuggestions.slice(0, 10)
      }
    };
  }

  // 3. Pending Khata / Udhaar ("udhaar pending", "khata")
  if (/udhaar|udhar|khata|credit|dues|pending payment/i.test(cleanQ)) {
    const debtors = await User.find({ khataBalancePaise: { $gt: 0 } })
      .select('name phone customerCode khataBalancePaise khataDueDate')
      .sort({ khataBalancePaise: -1 })
      .limit(20)
      .lean();
    const totalUdhaarPaise = debtors.reduce((s, d) => s + d.khataBalancePaise, 0);
    return {
      intent: 'khata_pending',
      verified: true,
      answer: `${debtors.length} customer(s) have pending Khata totalling ${formatINR(totalUdhaarPaise)}.`,
      data: { totalUdhaarPaise, debtors }
    };
  }

  // 4. Packing / Active Orders ("packing mein", "pending orders")
  if (/packing|order|pickup|ready/i.test(cleanQ)) {
    const [placed, packing, ready] = await Promise.all([
      Order.countDocuments({ fulfillmentStatus: { $in: ['placed', 'confirmed'] } }),
      Order.countDocuments({ fulfillmentStatus: 'packing' }),
      Order.countDocuments({ fulfillmentStatus: 'ready_for_pickup' })
    ]);
    return {
      intent: 'order_queue',
      verified: true,
      answer: `Orders — New/Confirmed: ${placed} | Packing: ${packing} | Ready for Pickup: ${ready}`,
      data: { placed, packing, ready }
    };
  }

  // 5. Pending Invoices ("invoice process nahi hua")
  if (/invoice|parchi|bill|kachha/i.test(cleanQ)) {
    const pendingCount = await SupplierInvoice.countDocuments({ status: 'pending_review' });
    return {
      intent: 'pending_invoices',
      verified: true,
      answer: `${pendingCount} supplier invoice(s) are waiting in the review queue.`,
      data: { pendingCount }
    };
  }

  // 6. Cheapest supplier ("kaunsa supplier sasta hai")
  if (/supplier|sasta|vendor/i.test(cleanQ)) {
    const suppliers = await Supplier.find({ isActive: true })
      .sort({ avgTransportCostPaise: 1, reliabilityScore: -1 })
      .limit(10)
      .lean();
    return {
      intent: 'supplier_comparison',
      verified: true,
      answer: `Found ${suppliers.length} active supplier(s) sorted by lowest transport cost & reliability.`,
      data: { suppliers }
    };
  }

  // 7. Top selling this month ("sabse zyada kya bika")
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const topSold = await Order.aggregate([
    { $match: { createdAt: { $gte: monthStart }, fulfillmentStatus: { $ne: 'cancelled' } } },
    { $unwind: '$orderItems' },
    {
      $group: {
        _id: '$orderItems.product',
        name: { $first: '$orderItems.name' },
        qtySold: { $sum: '$orderItems.quantity' },
        revenuePaise: { $sum: '$orderItems.lineTotalPaise' }
      }
    },
    { $sort: { revenuePaise: -1 } },
    { $limit: 5 }
  ]);

  return {
    intent: 'general_summary',
    verified: true,
    answer: topSold.length
      ? `Top selling item this month: ${topSold[0].name} (${topSold[0].qtySold} units, ${formatINR(topSold[0].revenuePaise)}). Ask me about today's sales, profit, low stock, udhaar, packing orders, suppliers, or pending invoices.`
      : 'No orders recorded this month yet. Ask me about stock, suppliers, khata, or pending invoices.',
    data: { topSold }
  };
}
