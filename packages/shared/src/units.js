/**
 * Currency (paise), weight/volume (g/ml/unit), and pricing engine math utilities.
 * All financial values are stored and calculated in integer minor units (paise = INR * 100).
 */

export function toPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function toRupees(paise) {
  const num = Number(paise);
  if (!Number.isFinite(num)) return 0;
  return Number((num / 100).toFixed(2));
}

export function formatINR(paise, { showDecimals = false } = {}) {
  const rupees = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals || paise % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(rupees);
}

/**
 * Converts a quantity and display unit into canonical base units (g, ml, or unit).
 */
export function toBaseUnitQuantity(qty, unit = 'unit') {
  const numericQty = Number(qty);
  if (!Number.isFinite(numericQty) || numericQty < 0) {
    throw new Error(`Invalid quantity: ${qty}`);
  }
  const u = String(unit || 'unit').toLowerCase().trim();

  if (u === 'kg' || u === 'kilogram' || u === 'kilograms' || u === 'kilo') {
    return { baseUnit: 'g', baseQty: Math.round(numericQty * 1000) };
  }
  if (u === 'g' || u === 'gm' || u === 'gms' || u === 'gram' || u === 'grams') {
    return { baseUnit: 'g', baseQty: Math.round(numericQty) };
  }
  if (u === 'quintal' || u === 'qtl') {
    return { baseUnit: 'g', baseQty: Math.round(numericQty * 100000) };
  }
  if (u === 'l' || u === 'ltr' || u === 'litre' || u === 'litres' || u === 'liter' || u === 'liters') {
    return { baseUnit: 'ml', baseQty: Math.round(numericQty * 1000) };
  }
  if (u === 'ml' || u === 'millilitre' || u === 'millilitres') {
    return { baseUnit: 'ml', baseQty: Math.round(numericQty) };
  }
  if (u === 'dozen' || u === 'dz') {
    return { baseUnit: 'unit', baseQty: Math.round(numericQty * 12) };
  }
  return { baseUnit: 'unit', baseQty: Math.round(numericQty) };
}

export function formatBaseUnitQuantity(baseQty, baseUnit = 'unit') {
  const q = Number(baseQty) || 0;
  if (baseUnit === 'g') {
    if (q >= 1000) {
      const kg = q / 1000;
      return `${Number.isInteger(kg) ? kg : kg.toFixed(2)} kg`;
    }
    return `${q} g`;
  }
  if (baseUnit === 'ml') {
    if (q >= 1000) {
      const l = q / 1000;
      return `${Number.isInteger(l) ? l : l.toFixed(2)} L`;
    }
    return `${q} ml`;
  }
  return `${q} ${q === 1 ? 'pc' : 'pcs'}`;
}

/**
 * Pricing math: clearly distinguishes markup vs gross margin.
 * - Markup %: selling = cost * (1 + markupPct / 100)
 * - Target Gross Margin %: selling = cost / (1 - marginPct / 100)
 * - Fixed profit: selling = cost + fixedProfitPaise
 */
export function applyRoundingRule(paise, roundingRule = 'nearest_rupee') {
  const p = Math.max(0, Math.round(paise));
  switch (roundingRule) {
    case 'nearest_rupee':
      return Math.round(p / 100) * 100;
    case 'ceil_rupee':
      return Math.ceil(p / 100) * 100;
    case 'nearest_5_rupees':
      return Math.round(p / 500) * 500;
    case 'psych_9': {
      // e.g. 99, 149, 199 -> nearest 10 rupees minus 1 rupee
      const rupees = Math.round(p / 100);
      if (rupees < 15) return rupees * 100;
      const tenBase = Math.round(rupees / 10) * 10;
      return Math.max(100, (tenBase - 1) * 100);
    }
    case 'none':
    default:
      return p;
  }
}

export function calculateAutomatedSellingPrice({
  purchaseCostPaise,
  mrpPaise = 0,
  mode = 'markup_percent', // 'markup_percent' | 'gross_margin_percent' | 'fixed_profit'
  value = 10, // percent (e.g. 12) or fixed paise
  minProfitPaise = 0,
  maxSellingPricePaise = 0,
  roundingRule = 'nearest_rupee',
  packagingCostPaise = 0
}) {
  const baseCost = Math.max(0, Math.round(purchaseCostPaise)) + Math.max(0, Math.round(packagingCostPaise));
  if (baseCost <= 0) {
    throw new Error('Purchase cost must be greater than zero');
  }

  let rawSelling = baseCost;
  if (mode === 'markup_percent') {
    rawSelling = Math.round(baseCost * (1 + Number(value) / 100));
  } else if (mode === 'gross_margin_percent') {
    const margin = Math.min(95, Math.max(0, Number(value)));
    rawSelling = Math.round(baseCost / (1 - margin / 100));
  } else if (mode === 'fixed_profit') {
    rawSelling = baseCost + Math.round(Number(value));
  }

  // Enforce minimum profit floor
  if (minProfitPaise > 0) {
    rawSelling = Math.max(rawSelling, baseCost + Math.round(minProfitPaise));
  }

  let finalPrice = applyRoundingRule(rawSelling, roundingRule);

  // Enforce MRP ceiling if MRP is set
  let mrpCapped = false;
  if (mrpPaise > 0 && finalPrice > mrpPaise) {
    finalPrice = mrpPaise;
    mrpCapped = true;
  }

  // Enforce max selling price ceiling if configured
  if (maxSellingPricePaise > 0 && finalPrice > maxSellingPricePaise) {
    finalPrice = maxSellingPricePaise;
  }

  const profitPaise = finalPrice - baseCost;
  const actualMarkupPct = Number(((profitPaise / baseCost) * 100).toFixed(2));
  const actualMarginPct = finalPrice > 0 ? Number(((profitPaise / finalPrice) * 100).toFixed(2)) : 0;

  return {
    baseCostPaise: baseCost,
    sellingPricePaise: finalPrice,
    profitPaise,
    actualMarkupPct,
    actualMarginPct,
    mrpCapped
  };
}

/**
 * Calculates tax without double-taxing tax-inclusive prices.
 * taxRateBps: basis points (500 = 5%, 1200 = 12%, 1800 = 18%)
 */
export function calculateLineTax({ lineTotalPaise, taxRateBps = 0, taxInclusive = true }) {
  const total = Math.max(0, Math.round(lineTotalPaise));
  const bps = Math.max(0, Math.round(taxRateBps));
  if (bps === 0) {
    return { taxableValuePaise: total, taxPaise: 0, grossPaise: total };
  }

  if (taxInclusive) {
    // Extract embedded GST: taxable = total * 10000 / (10000 + bps)
    const taxableValuePaise = Math.round((total * 10000) / (10000 + bps));
    const taxPaise = total - taxableValuePaise;
    return { taxableValuePaise, taxPaise, grossPaise: total };
  }

  const taxPaise = Math.round((total * bps) / 10000);
  return { taxableValuePaise: total, taxPaise, grossPaise: total + taxPaise };
}
