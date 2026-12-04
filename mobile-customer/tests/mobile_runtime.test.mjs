import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  getTranslations,
  expandSearchTerms,
  validateAllowedProduct,
  toBaseUnitQuantity,
  formatINR
} from '../../packages/shared/src/index.js';

test('mobile-customer: supports all 4 UI languages with complete rural-friendly labels', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 4);
  for (const lang of ['hi', 'en', 'hi-Latn', 'gu']) {
    const t = getTranslations(lang);
    assert.ok(t.brandName, `Missing brandName in ${lang}`);
    assert.ok(t.pickupBadge, `Missing pickupBadge in ${lang}`);
    assert.ok(t.addToCart, `Missing addToCart in ${lang}`);
    assert.ok(t.orderNow, `Missing orderNow in ${lang}`);
  }
});

test('mobile-customer: multilingual kirana search & pickup cart math remain accurate', () => {
  const riceTerms = expandSearchTerms('chawal');
  assert.ok(riceTerms.some((t) => t.toLowerCase().includes('rice')));

  const weightConv = toBaseUnitQuantity(5, 'kg');
  assert.equal(weightConv.baseUnit, 'g');
  assert.equal(weightConv.baseQty, 5000);

  // Simulate cart subtotal calculation in integer paise
  const cart = [
    { unitPricePaise: 9500, quantity: 2 },
    { unitPricePaise: 14500, quantity: 1 }
  ];
  const totalPaise = cart.reduce((s, it) => s + it.unitPricePaise * it.quantity, 0);
  assert.equal(totalPaise, 33500);
  assert.equal(formatINR(totalPaise), '₹335');
});

test('mobile-customer: prohibited fresh/dairy/meat/bakery products are blocked cleanly', () => {
  for (const bad of ['Fresh Tomatoes', 'Amul Milk 1L', 'Brown Bread', 'Desi Cow Ghee', 'Chicken Curry']) {
    const res = validateAllowedProduct({ name: bad });
    assert.equal(res.valid, false, `Expected "${bad}" to be prohibited`);
  }
  assert.equal(validateAllowedProduct({ name: 'Kali Much Basmati Rice' }).valid, true);
});
