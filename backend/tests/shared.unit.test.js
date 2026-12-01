import { describe, it, expect } from 'vitest';
import {
  validateAllowedProduct,
  expandSearchTerms,
  calculateAutomatedSellingPrice,
  calculateLineTax,
  isValidFulfillmentTransition,
  toBaseUnitQuantity,
  getTranslations
} from '@khushi/shared';
import { generateBase32Secret, generateTotpCode, verifyTotpCode } from '../src/utils/totp.js';
import { parseVoicePurchaseCommand, parseInvoiceText } from '../src/services/invoiceScannerService.js';

describe('Shared Domain Policy, Math, Multilingual i18n & Security Unit Tests', () => {
  it('blocks all prohibited categories and items in English, Hindi, and Gujarati', () => {
    const prohibitedSamples = [
      { name: 'Fresh Organic Apples', category: 'Fruits & Vegetables' },
      { name: 'Amul Taaza Milk 1L', category: 'Grocery & Staples' },
      { name: 'Pure Desi Cow Ghee', category: 'Cooking Essentials' },
      { name: 'Amul Butter 500g', category: 'Cooking Essentials' },
      { name: 'Fresh Paneer 200g', category: 'Grocery & Staples' },
      { name: 'White Bread Loaf', category: 'Packaged Grocery' },
      { name: 'Chocolate Birthday Cake', category: 'Packaged Grocery' },
      { name: 'Chicken Breast 500g', category: 'Grocery & Staples' },
      { name: 'Farm Fresh Eggs', category: 'Grocery & Staples' },
      { name: 'ताजा टमाटर 1kg', category: 'Grocery & Staples' },
      { name: 'गाय का दूध', category: 'Cooking Essentials' },
      { name: 'દૂધ અને ઘી', category: 'Cooking Essentials' }
    ];

    for (const sample of prohibitedSamples) {
      const res = validateAllowedProduct(sample);
      expect(res.valid).toBe(false);
    }
  });

  it('allows valid kirana products including local/unbranded and safe phrase exceptions', () => {
    const validSamples = [
      { name: 'Kali Much Basmati Rice', localName: 'काली मूंछ चावल', category: 'Grocery & Staples', subcategory: 'Rice & Grains' },
      { name: 'Haldiram Aloo Bhujia', localName: 'आलू भुजिया', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips' },
      { name: 'Mother Recipe Mango Pickle', localName: 'आम का अचार', category: 'Packaged Grocery', subcategory: 'Pickles & Sauces' },
      { name: 'Postman Groundnut Oil', localName: 'मूंगफली तेल', category: 'Cooking Essentials', subcategory: 'Edible Oils' },
      { name: 'Mangaldeep Agarbatti', localName: 'अगरबत्ती', category: 'Household Essentials', subcategory: 'Pooja Essentials' }
    ];

    for (const sample of validSamples) {
      const res = validateAllowedProduct(sample);
      expect(res.valid).toBe(true);
    }
  });

  it('expands multilingual search across Hindi, Gujarati, Hinglish, English, and typos', () => {
    expect(expandSearchTerms('chawal')).toEqual(expect.arrayContaining(['rice', 'चावल', 'ચોખા']));
    expect(expandSearchTerms('chwal')).toEqual(expect.arrayContaining(['rice', 'chawal']));
    expect(expandSearchTerms('સરસવ')).toEqual(expect.arrayContaining(['mustard', 'sarson']));
  });

  it('supports complete 4-language UI dictionaries (hi, en, hi-Latn, gu)', () => {
    for (const code of ['hi', 'en', 'hi-Latn', 'gu']) {
      const dict = getTranslations(code);
      expect(dict.tagline).toBeTruthy();
      expect(dict.addToCart).toBeTruthy();
      expect(dict.pickupFromShop).toBeTruthy();
    }
  });

  it('computes markup vs gross margin accurately and enforces MRP ceiling', () => {
    const markupRes = calculateAutomatedSellingPrice({
      purchaseCostPaise: 10000,
      mrpPaise: 15000,
      mode: 'markup_percent',
      value: 20,
      roundingRule: 'none'
    });
    expect(markupRes.sellingPricePaise).toBe(12000);
    expect(markupRes.actualMarkupPct).toBe(20);

    const marginRes = calculateAutomatedSellingPrice({
      purchaseCostPaise: 8000,
      mrpPaise: 15000,
      mode: 'gross_margin_percent',
      value: 20,
      roundingRule: 'none'
    });
    // 8000 / (1 - 0.2) = 10000
    expect(marginRes.sellingPricePaise).toBe(10000);
    expect(marginRes.actualMarginPct).toBe(20);

    const mrpCapped = calculateAutomatedSellingPrice({
      purchaseCostPaise: 10000,
      mrpPaise: 11000,
      mode: 'markup_percent',
      value: 30
    });
    expect(mrpCapped.sellingPricePaise).toBe(11000);
    expect(mrpCapped.mrpCapped).toBe(true);
  });

  it('never double-taxes tax-inclusive retail prices', () => {
    const inclusive = calculateLineTax({ lineTotalPaise: 10500, taxRateBps: 500, taxInclusive: true });
    expect(inclusive.grossPaise).toBe(10500);
    expect(inclusive.taxableValuePaise + inclusive.taxPaise).toBe(10500);

    const exclusive = calculateLineTax({ lineTotalPaise: 10000, taxRateBps: 500, taxInclusive: false });
    expect(exclusive.grossPaise).toBe(10500);
    expect(exclusive.taxPaise).toBe(500);
  });

  it('converts loose weights and volumes to canonical base units', () => {
    expect(toBaseUnitQuantity(5, 'kg')).toEqual({ baseUnit: 'g', baseQty: 5000 });
    expect(toBaseUnitQuantity(250, 'g')).toEqual({ baseUnit: 'g', baseQty: 250 });
    expect(toBaseUnitQuantity(1.5, 'L')).toEqual({ baseUnit: 'ml', baseQty: 1500 });
  });

  it('validates pickup and delivery order state transitions', () => {
    expect(isValidFulfillmentTransition('pickup', 'placed', 'packing')).toBe(true);
    expect(isValidFulfillmentTransition('pickup', 'packing', 'ready_for_pickup')).toBe(true);
    expect(isValidFulfillmentTransition('pickup', 'ready_for_pickup', 'completed')).toBe(true);
    expect(isValidFulfillmentTransition('pickup', 'completed', 'cancelled')).toBe(false);
    expect(isValidFulfillmentTransition('pickup', 'placed', 'out_for_delivery')).toBe(false);
  });

  it('generates and verifies RFC 6238 2FA TOTP codes', () => {
    const secret = generateBase32Secret();
    const code = generateTotpCode(secret);
    expect(verifyTotpCode(secret, code)).toBe(true);
    expect(verifyTotpCode(secret, '000000')).toBe(false);
  });

  it('parses voice purchase entry and kachha bills with unreadable line flagging', () => {
    const voice = parseVoicePurchaseCommand('50 kilo Kali Much chawal aaya hai, 75 rupaye kilo ke hisaab se.');
    expect(voice.quantity).toBe(50);
    expect(voice.unit).toBe('kg');
    expect(voice.purchaseRatePaise).toBe(7500);
    expect(voice.needsReview).toBe(false);

    const parsed = parseInvoiceText(
      'Supplier: Balaji Traders\nInvoice No: KB-99\nKali Much Rice | 50 | kg | 75 | 3750\n??? unclear item | 10 | kg | ???',
      { documentType: 'kachha_bill' }
    );
    expect(parsed.isTaxInvoiceValidForITC).toBe(false);
    expect(parsed.lines[0].needsReview).toBe(false);
    expect(parsed.lines[1].needsReview).toBe(true);
  });
});
