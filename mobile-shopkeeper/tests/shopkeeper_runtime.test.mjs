import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_CATEGORIES,
  calculateAutomatedSellingPrice,
  calculateLineTax,
  isValidFulfillmentTransition,
  validateAllowedProduct
} from '../../packages/shared/src/index.js';

test('mobile-shopkeeper: allows only the 4 permitted kirana categories', () => {
  assert.equal(ALLOWED_CATEGORIES.length, 4);
  assert.equal(validateAllowedProduct({ name: 'Arhar Toor Dal 1kg' }).valid, true);
  assert.equal(validateAllowedProduct({ name: 'Fresh Paneer 200g' }).valid, false);
});

test('mobile-shopkeeper: deterministic POS tax & automated margin pricing match backend math', () => {
  const pricing = calculateAutomatedSellingPrice({
    purchaseCostPaise: 7500,
    mrpPaise: 11000,
    mode: 'markup_percent',
    value: 15,
    roundingRule: 'nearest_rupee'
  });
  assert.ok(pricing.sellingPricePaise >= 8600 && pricing.sellingPricePaise <= 11000);

  const tax = calculateLineTax({
    lineTotalPaise: 10500,
    taxRateBps: 500,
    taxInclusive: true
  });
  assert.equal(tax.grossPaise, 10500);
  assert.equal(tax.taxPaise + tax.taxableValuePaise, 10500);
});

test('mobile-shopkeeper: pickup & delivery state transitions enforce valid handover workflow', () => {
  assert.equal(isValidFulfillmentTransition('pickup', 'placed', 'packing'), true);
  assert.equal(isValidFulfillmentTransition('pickup', 'packing', 'ready_for_pickup'), true);
  assert.equal(isValidFulfillmentTransition('pickup', 'ready_for_pickup', 'completed'), true);
  assert.equal(isValidFulfillmentTransition('pickup', 'completed', 'cancelled'), false);
});
