import { toPaise } from '@khushi/shared';

export const SEED_CATEGORIES = [
  {
    name: 'Grocery & Staples',
    nameHi: 'राशन और अनाज',
    nameGu: 'કરિયાણું અને અનાજ',
    nameHinglish: 'Ration aur Anaaj',
    subcategories: ['Rice & Grains', 'Atta & Flour', 'Millets & Poha', 'Dal & Pulses'],
    image: '/images/rice.svg',
    sortOrder: 1
  },
  {
    name: 'Cooking Essentials',
    nameHi: 'खाना पकाने का सामान',
    nameGu: 'રસોઈની જરૂરિયાતો',
    nameHinglish: 'Cooking Essentials',
    subcategories: ['Edible Oils', 'Sugar, Salt & Jaggery', 'Whole Spices', 'Powdered Spices & Masalas', 'Sabudana & Fasting Staples'],
    image: '/images/oil.svg',
    sortOrder: 2
  },
  {
    name: 'Packaged Grocery',
    nameHi: 'पैकेट बंद किराना',
    nameGu: 'પેકેજ્ડ કરિયાણું',
    nameHinglish: 'Packaged Kirana',
    subcategories: ['Namkeen & Chips', 'Packaged Snacks', 'Noodles, Pasta & Vermicelli', 'Tea & Coffee', 'Pickles & Sauces', 'Dry Fruits, Nuts & Seeds', 'Non-Dairy Confectionery'],
    image: '/images/namkeen.svg',
    sortOrder: 3
  },
  {
    name: 'Household Essentials',
    nameHi: 'घर और सफाई का सामान',
    nameGu: 'ઘર અને સફાઈનો સામાન',
    nameHinglish: 'Ghar aur Safai',
    subcategories: ['Bath & Personal Hygiene', 'Hair & Oral Care', 'Laundry & Detergents', 'Dishwashing & Cleaners', 'Tissue & Garbage Bags', 'Pooja Essentials', 'Kitchen & Store Essentials'],
    image: '/images/household.svg',
    sortOrder: 4
  }
];

const IMG = {
  rice: '/images/rice.svg',
  atta: '/images/atta.svg',
  dal: '/images/dal.svg',
  oil: '/images/oil.svg',
  spice: '/images/spices.svg',
  namkeen: '/images/namkeen.svg',
  tea: '/images/tea.svg',
  dryfruit: '/images/dryfruits.svg',
  noodles: '/images/noodles.svg',
  household: '/images/household.svg',
  pooja: '/images/pooja.svg'
};

function makeLooseWeightVariants(pricePerKgRupees, mrpPerKgRupees, sizes = [250, 500, 1000, 2000, 5000, 10000]) {
  return sizes.map((grams) => {
    const ratio = grams / 1000;
    const label = grams >= 1000 ? `${grams / 1000} kg` : `${grams} g`;
    const labelHi = grams >= 1000 ? `${grams / 1000} किलो` : `${grams} ग्राम`;
    // Slight bulk saving on 5kg/10kg
    const bulkDiscountFactor = grams >= 10000 ? 0.96 : grams >= 5000 ? 0.98 : 1;
    const sell = Math.round(pricePerKgRupees * ratio * bulkDiscountFactor);
    const mrp = Math.round(mrpPerKgRupees * ratio);
    return {
      label,
      labelHi,
      baseUnitQty: grams,
      mrpPaise: toPaise(mrp),
      sellingPricePaise: toPaise(Math.min(sell, mrp)),
      packagingCostPaise: grams < 1000 ? 100 : 200
    };
  });
}

function makeVolumeVariants(pricePerLitreRupees, mrpPerLitreRupees, sizes = [500, 1000, 2000, 5000]) {
  return sizes.map((ml) => {
    const ratio = ml / 1000;
    const label = ml >= 1000 ? `${ml / 1000} L` : `${ml} ml`;
    const labelHi = ml >= 1000 ? `${ml / 1000} लीटर` : `${ml} मिली`;
    const sell = Math.round(pricePerLitreRupees * ratio);
    const mrp = Math.round(mrpPerLitreRupees * ratio);
    return {
      label,
      labelHi,
      baseUnitQty: ml,
      mrpPaise: toPaise(mrp),
      sellingPricePaise: toPaise(Math.min(sell, mrp))
    };
  });
}

function makePackVariants(unitPriceRupees, unitMrpRupees, counts = [1, 2, 4, 6]) {
  return counts.map((count) => ({
    label: count === 1 ? '1 Pack' : `Pack of ${count}`,
    labelHi: count === 1 ? '1 पैकेट' : `${count} पैकेट`,
    baseUnitQty: count,
    mrpPaise: toPaise(unitMrpRupees * count),
    sellingPricePaise: toPaise(Math.round(unitPriceRupees * count * (count >= 4 ? 0.96 : 1)))
  }));
}

function looseItem({
  name, localNames, brand = 'Local Kirana', isUnbranded = true,
  category, subcategory, qualityGrade = 'Standard', image,
  pricePerKg, mrpPerKg, costPerKg, stockKg = 100, sizes, isTrending = false, isPopular = false
}) {
  const variants = makeLooseWeightVariants(pricePerKg, mrpPerKg, sizes);
  return {
    name,
    localNames,
    brand,
    isUnbranded,
    description: `${name} (${brand}) — clean, graded kirana staple packed hygienically for store pickup.`,
    category,
    subcategory,
    qualityGrade,
    image,
    baseUnit: 'g',
    baseInventoryQty: stockKg * 1000,
    lowStockThresholdBaseQty: 5000,
    isLoose: true,
    variants,
    mrpPaise: toPaise(mrpPerKg),
    sellingPricePaise: toPaise(pricePerKg),
    purchaseCostPaise: toPaise(costPerKg),
    weightedAvgCostPaise: toPaise(costPerKg),
    costReferenceBaseQty: 1000,
    taxRateBps: isUnbranded ? 0 : 500,
    taxInclusive: true,
    searchKeywords: [name.toLowerCase(), ...localNames.map((s) => s.toLowerCase()), brand.toLowerCase(), subcategory.toLowerCase()],
    catalogSource: 'seed',
    isPublished: true,
    isTrending,
    isPopular
  };
}

function oilItem({
  name, localNames, brand, category = 'Cooking Essentials', subcategory = 'Edible Oils',
  pricePerL, mrpPerL, costPerL, stockL = 80, sizes = [500, 1000, 2000, 5000], isTrending = false, isPopular = false
}) {
  return {
    name,
    localNames,
    brand,
    isUnbranded: false,
    description: `${name} (${brand}) — sealed food-grade edible cooking oil.`,
    category,
    subcategory,
    qualityGrade: 'Standard',
    image: IMG.oil,
    baseUnit: 'ml',
    baseInventoryQty: stockL * 1000,
    lowStockThresholdBaseQty: 5000,
    isLoose: false,
    variants: makeVolumeVariants(pricePerL, mrpPerL, sizes),
    mrpPaise: toPaise(mrpPerL),
    sellingPricePaise: toPaise(pricePerL),
    purchaseCostPaise: toPaise(costPerL),
    weightedAvgCostPaise: toPaise(costPerL),
    costReferenceBaseQty: 1000,
    taxRateBps: 500,
    taxInclusive: true,
    searchKeywords: [name.toLowerCase(), ...localNames.map((s) => s.toLowerCase()), brand.toLowerCase()],
    catalogSource: 'seed',
    isPublished: true,
    isTrending,
    isPopular
  };
}

function packagedItem({
  name, localNames, brand, category, subcategory, image,
  unitPrice, unitMrp, unitCost, stockUnits = 120, counts = [1, 2, 4, 6], taxRateBps = 1200,
  isTrending = false, isPopular = false
}) {
  return {
    name,
    localNames,
    brand,
    isUnbranded: false,
    description: `${name} by ${brand} — fresh sealed kirana pack.`,
    category,
    subcategory,
    qualityGrade: 'Standard',
    image,
    baseUnit: 'unit',
    baseInventoryQty: stockUnits,
    lowStockThresholdBaseQty: 10,
    isLoose: false,
    variants: makePackVariants(unitPrice, unitMrp, counts),
    mrpPaise: toPaise(unitMrp),
    sellingPricePaise: toPaise(unitPrice),
    purchaseCostPaise: toPaise(unitCost),
    weightedAvgCostPaise: toPaise(unitCost),
    costReferenceBaseQty: 1,
    taxRateBps,
    taxInclusive: true,
    searchKeywords: [name.toLowerCase(), ...localNames.map((s) => s.toLowerCase()), brand.toLowerCase()],
    catalogSource: 'seed',
    isPublished: true,
    isTrending,
    isPopular
  };
}

export function buildSeedProducts() {
  const list = [
    // ── GROCERY & STAPLES: RICE & GRAINS ─────────────────────────────
    looseItem({ name: 'Kali Much Basmati Rice', localNames: ['काली मूंछ चावल', 'kali much chawal', 'કાળી મૂંછ ચોખા'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', qualityGrade: 'Premium', image: IMG.rice, pricePerKg: 88, mrpPerKg: 100, costPerKg: 74, stockKg: 150, sizes: [250, 500, 1000, 2000, 5000, 10000, 25000], isTrending: true, isPopular: true }),
    looseItem({ name: 'India Gate Classic Basmati Rice', localNames: ['बासमती चावल', 'basmati chawal'], brand: 'India Gate', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Rice & Grains', qualityGrade: 'Premium', image: IMG.rice, pricePerKg: 135, mrpPerKg: 155, costPerKg: 115, stockKg: 120, isTrending: true, isPopular: true }),
    looseItem({ name: 'Daawat Rozana Gold Basmati Rice', localNames: ['दावत चावल', 'rozana chawal'], brand: 'Daawat', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: 98, mrpPerKg: 115, costPerKg: 84, stockKg: 100, isPopular: true }),
    looseItem({ name: 'Sona Masoori Rice', localNames: ['सोना मसूरी चावल', 'sona masoori chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: 68, mrpPerKg: 78, costPerKg: 58, stockKg: 200, sizes: [500, 1000, 2000, 5000, 10000, 25000], isPopular: true }),
    looseItem({ name: 'Kolam Everyday Rice', localNames: ['कोलम चावल', 'kolam chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: 64, mrpPerKg: 74, costPerKg: 54, stockKg: 180 }),
    looseItem({ name: 'Parboiled Sela Rice', localNames: ['सेला चावल', 'sela chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: 72, mrpPerKg: 82, costPerKg: 60, stockKg: 140 }),
    looseItem({ name: 'Parmal Loose Rice', localNames: ['परमल चावल', 'parmal chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', qualityGrade: 'Economy', image: IMG.rice, pricePerKg: 48, mrpPerKg: 55, costPerKg: 40, stockKg: 250 }),
    looseItem({ name: 'Tukda Basmati Rice', localNames: ['टुकड़ा चावल', 'kinki chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', qualityGrade: 'Economy', image: IMG.rice, pricePerKg: 58, mrpPerKg: 68, costPerKg: 48, stockKg: 160 }),
    looseItem({ name: 'Brown Whole Grain Rice', localNames: ['ब्राउन चावल', 'brown chawal'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: 115, mrpPerKg: 130, costPerKg: 96, stockKg: 60 }),
    looseItem({ name: 'MP Sharbati Wheat (Gehu)', localNames: ['शरबती गेहूं', 'sharbati gehu', 'ઘઉં'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', qualityGrade: 'Premium', image: IMG.atta, pricePerKg: 38, mrpPerKg: 44, costPerKg: 32, stockKg: 400, sizes: [1000, 5000, 10000, 25000], isPopular: true }),
    looseItem({ name: 'Lokwan Desi Wheat', localNames: ['लोकवन गेहूं', 'lokwan gehu'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.atta, pricePerKg: 34, mrpPerKg: 40, costPerKg: 29, stockKg: 350, sizes: [1000, 5000, 10000, 25000] }),
    looseItem({ name: 'Broken Wheat Daliya', localNames: ['दलिया', 'daliya', 'ફાડા'], category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.atta, pricePerKg: 56, mrpPerKg: 65, costPerKg: 46, stockKg: 90 }),

    // ── GROCERY & STAPLES: ATTA & FLOUR ──────────────────────────────
    looseItem({ name: 'Aashirvaad Shudh Chakki Atta', localNames: ['आशीर्वाद आटा', 'aashirvaad aata'], brand: 'Aashirvaad', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 54, mrpPerKg: 60, costPerKg: 46, stockKg: 250, sizes: [1000, 5000, 10000], isTrending: true, isPopular: true }),
    looseItem({ name: 'Fortune Chakki Fresh Atta', localNames: ['फॉर्च्यून आटा', 'fortune aata'], brand: 'Fortune', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 48, mrpPerKg: 55, costPerKg: 41, stockKg: 200, sizes: [1000, 5000, 10000], isPopular: true }),
    looseItem({ name: 'Chakki Fresh Loose Wheat Atta', localNames: ['चक्की आटा', 'gehu ka aata', 'ઘઉંનો લોટ'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 42, mrpPerKg: 48, costPerKg: 35, stockKg: 300, sizes: [500, 1000, 2000, 5000, 10000], isPopular: true }),
    looseItem({ name: 'Aashirvaad Multigrain Atta', localNames: ['मल्टीग्रेन आटा', 'multigrain aata'], brand: 'Aashirvaad', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 68, mrpPerKg: 76, costPerKg: 58, stockKg: 100, sizes: [1000, 5000, 10000] }),
    looseItem({ name: 'Rajdhani Chana Besan', localNames: ['राजधानी बेसन', 'chana besan', 'ચણાનો લોટ'], brand: 'Rajdhani', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 98, mrpPerKg: 112, costPerKg: 82, stockKg: 120, isPopular: true }),
    looseItem({ name: 'Desi Pure Besan (Loose)', localNames: ['खुला बेसन', 'khula besan'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 88, mrpPerKg: 100, costPerKg: 74, stockKg: 140 }),
    looseItem({ name: 'Fine Maida Flour', localNames: ['मैदा', 'maida', 'મેંદો'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 46, mrpPerKg: 54, costPerKg: 38, stockKg: 110 }),
    looseItem({ name: 'Bombay Suji (Rava)', localNames: ['सूजी', 'रवा', 'sooji', 'સોજી'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 54, mrpPerKg: 62, costPerKg: 45, stockKg: 120 }),
    looseItem({ name: 'Desi Makka (Maize) Atta', localNames: ['मक्का आटा', 'makki atta'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 52, mrpPerKg: 60, costPerKg: 42, stockKg: 90 }),
    looseItem({ name: 'Chana Sattu Powder', localNames: ['सत्तू', 'sattu'], category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 140, mrpPerKg: 160, costPerKg: 115, stockKg: 60 }),

    // ── GROCERY & STAPLES: MILLETS & POHA ────────────────────────────
    looseItem({ name: 'Indori Thick Poha', localNames: ['पोहा', 'indori poha', 'પૌંઆ'], category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.rice, pricePerKg: 62, mrpPerKg: 72, costPerKg: 52, stockKg: 130, isPopular: true }),
    looseItem({ name: 'Thin Nylon Poha', localNames: ['पतला पोहा', 'nylon poha'], category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.rice, pricePerKg: 68, mrpPerKg: 78, costPerKg: 56, stockKg: 80 }),
    looseItem({ name: 'Rajasthani Bajra Millet', localNames: ['बाजरा', 'pearl millet'], category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.atta, pricePerKg: 48, mrpPerKg: 56, costPerKg: 40, stockKg: 140 }),
    looseItem({ name: 'Desi Jowar (Sorghum)', localNames: ['ज्वार', 'jowar'], category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.atta, pricePerKg: 64, mrpPerKg: 74, costPerKg: 52, stockKg: 90 }),
    looseItem({ name: 'Ragi (Finger Millet) Flour', localNames: ['रागी आटा', 'nachni'], category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.atta, pricePerKg: 82, mrpPerKg: 94, costPerKg: 68, stockKg: 70 }),
    looseItem({ name: 'Saffola Rolled Oats', localNames: ['ओट्स', 'oats'], brand: 'Saffola', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Millets & Poha', image: IMG.atta, pricePerKg: 175, mrpPerKg: 199, costPerKg: 145, stockKg: 60 }),

    // ── GROCERY & STAPLES: DAL & PULSES ──────────────────────────────
    looseItem({ name: 'Unpolished Toor Dal (Arhar)', localNames: ['अरहर दाल', 'तूर दाल', 'arhar dal', 'તુવેર દાળ'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', qualityGrade: 'Premium', image: IMG.dal, pricePerKg: 158, mrpPerKg: 178, costPerKg: 136, stockKg: 180, isTrending: true, isPopular: true }),
    looseItem({ name: 'Tata Sampann Toor Dal', localNames: ['टाटा तूर दाल', 'tata arhar dal'], brand: 'Tata Sampann', isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 178, mrpPerKg: 198, costPerKg: 154, stockKg: 100, isPopular: true }),
    looseItem({ name: 'Yellow Moong Mogar Dal', localNames: ['मूंग दाल', 'moong dhuli', 'મગ દાળ'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 136, mrpPerKg: 154, costPerKg: 116, stockKg: 150, isPopular: true }),
    looseItem({ name: 'Green Moong Chilka Dal', localNames: ['छिलका मूंग दाल', 'hari moong dal'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 128, mrpPerKg: 144, costPerKg: 108, stockKg: 110 }),
    looseItem({ name: 'Whole Green Moong Sabut', localNames: ['साबुत मूंग', 'sabut moong'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 132, mrpPerKg: 148, costPerKg: 112, stockKg: 95 }),
    looseItem({ name: 'Red Masoor Dal (Split)', localNames: ['मसूर दाल', 'lal masoor', 'મસૂર દાળ'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 116, mrpPerKg: 132, costPerKg: 98, stockKg: 140, isPopular: true }),
    looseItem({ name: 'Whole Black Masoor', localNames: ['काली मसूर', 'sabut masoor'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 110, mrpPerKg: 126, costPerKg: 92, stockKg: 90 }),
    looseItem({ name: 'Chana Dal (Bengal Gram)', localNames: ['चना दाल', 'chana dal', 'ચણા દાળ'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 96, mrpPerKg: 112, costPerKg: 82, stockKg: 170, isPopular: true }),
    looseItem({ name: 'Desi Kala Chana', localNames: ['काला चना', 'kala chana'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 92, mrpPerKg: 108, costPerKg: 78, stockKg: 160 }),
    looseItem({ name: 'Kabuli Chana (Bold)', localNames: ['काबुली चना', 'chole chana'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 152, mrpPerKg: 172, costPerKg: 130, stockKg: 110, isTrending: true }),
    looseItem({ name: 'Jammu Red Rajma', localNames: ['राजमा', 'lal rajma', 'રાજમા'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', qualityGrade: 'Premium', image: IMG.dal, pricePerKg: 164, mrpPerKg: 186, costPerKg: 140, stockKg: 100, isPopular: true }),
    looseItem({ name: 'Chitra Rajma', localNames: ['चित्रा राजमा', 'chitra rajma'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 148, mrpPerKg: 168, costPerKg: 126, stockKg: 90 }),
    looseItem({ name: 'Black Urad Sabut (Makhani)', localNames: ['साबुत उड़द', 'kali urad'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 156, mrpPerKg: 176, costPerKg: 134, stockKg: 100 }),
    looseItem({ name: 'White Urad Mogar Dal', localNames: ['धुली उड़द दाल', 'safed urad', 'અડદ દાળ'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 162, mrpPerKg: 182, costPerKg: 138, stockKg: 110 }),
    looseItem({ name: 'Rajasthani Moth Dal', localNames: ['मोठ दाल', 'moth'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 118, mrpPerKg: 134, costPerKg: 98, stockKg: 80 }),
    looseItem({ name: 'Lobia (White Chawla)', localNames: ['लोबिया', 'chawla'], category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: 124, mrpPerKg: 140, costPerKg: 104, stockKg: 70 }),

    // ── COOKING ESSENTIALS: EDIBLE OILS ──────────────────────────────
    oilItem({ name: 'Fortune Kachi Ghani Mustard Oil', localNames: ['सरसों का तेल', 'sarson tel', 'sarso ka tel', 'સરસવનું તેલ'], brand: 'Fortune', pricePerL: 165, mrpPerL: 185, costPerL: 146, stockL: 120, isTrending: true, isPopular: true }),
    oilItem({ name: 'Dhara Kachi Ghani Mustard Oil', localNames: ['धारा सरसों तेल', 'dhara sarson'], brand: 'Dhara', pricePerL: 168, mrpPerL: 190, costPerL: 148, stockL: 90, isPopular: true }),
    oilItem({ name: 'Engine Agmark Mustard Oil', localNames: ['इंजन सरसों का तेल', 'engine tel'], brand: 'Engine', pricePerL: 178, mrpPerL: 198, costPerL: 158, stockL: 85 }),
    oilItem({ name: 'Fortune Sunlite Sunflower Oil', localNames: ['सूरजमुखी तेल', 'sunflower oil'], brand: 'Fortune', pricePerL: 138, mrpPerL: 158, costPerL: 122, stockL: 140, isPopular: true }),
    oilItem({ name: 'Fortune Refined Soybean Oil', localNames: ['सोयाबीन तेल', 'soya tel'], brand: 'Fortune', pricePerL: 128, mrpPerL: 148, costPerL: 112, stockL: 160, isPopular: true }),
    oilItem({ name: 'Saffola Gold Blended Oil', localNames: ['सफोला तेल', 'saffola gold'], brand: 'Saffola', pricePerL: 185, mrpPerL: 210, costPerL: 164, stockL: 70 }),
    oilItem({ name: 'Postman Filtered Groundnut Oil', localNames: ['मूंगफली तेल', 'moongfali tel', 'સીંગતેલ'], brand: 'Postman', pricePerL: 198, mrpPerL: 222, costPerL: 176, stockL: 90, isTrending: true }),
    oilItem({ name: 'Tirupati Cottonseed Oil', localNames: ['कपासिया तेल', 'kapasia tel', 'કપાસિયા તેલ'], brand: 'Tirupati', pricePerL: 134, mrpPerL: 152, costPerL: 118, stockL: 100 }),
    oilItem({ name: 'Fortune Rice Bran Health Oil', localNames: ['राइस ब्रान तेल', 'rice bran oil'], brand: 'Fortune', pricePerL: 156, mrpPerL: 176, costPerL: 138, stockL: 75 }),
    oilItem({ name: 'Til (Sesame) Cooking Oil', localNames: ['तिल का तेल', 'til tel'], brand: 'Idhayam', pricePerL: 340, mrpPerL: 380, costPerL: 296, stockL: 40, sizes: [500, 1000] }),
    oilItem({ name: 'Parachute Pure Coconut Oil', localNames: ['नारियल तेल', 'nariyal tel'], brand: 'Parachute', pricePerL: 360, mrpPerL: 400, costPerL: 312, stockL: 60, sizes: [200, 500, 1000] }),

    // ── COOKING ESSENTIALS: SUGAR, SALT, JAGGERY & SABUDANA ──────────
    looseItem({ name: 'Refined Sulphurless White Sugar', localNames: ['चीनी', 'शक्कर', 'cheeni', 'ખાંડ'], category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, pricePerKg: 46, mrpPerKg: 54, costPerKg: 40, stockKg: 350, sizes: [500, 1000, 2000, 5000, 10000], isPopular: true }),
    looseItem({ name: 'Desi Kolhapur Jaggery (Gud)', localNames: ['गुड़', 'gud', 'ગોળ'], category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, pricePerKg: 64, mrpPerKg: 76, costPerKg: 52, stockKg: 140, isPopular: true }),
    looseItem({ name: 'Brown Boora / Khandsari Sugar', localNames: ['बूरा', 'खांड', 'boora'], category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, pricePerKg: 68, mrpPerKg: 78, costPerKg: 56, stockKg: 80 }),
    packagedItem({ name: 'Tata Salt Iodized (1 kg)', localNames: ['टाटा नमक', 'namak', 'મીઠું'], brand: 'Tata', category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, unitPrice: 28, unitMrp: 30, unitCost: 23, stockUnits: 250, counts: [1, 2, 5], taxRateBps: 0, isPopular: true }),
    looseItem({ name: 'Sendha Namak (Rock Salt)', localNames: ['सेंधा नमक', 'vrat namak'], category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, pricePerKg: 60, mrpPerKg: 75, costPerKg: 45, stockKg: 70 }),
    looseItem({ name: 'Kala Namak (Black Salt)', localNames: ['काला नमक', 'kala namak'], category: 'Cooking Essentials', subcategory: 'Sugar, Salt & Jaggery', image: IMG.spice, pricePerKg: 55, mrpPerKg: 68, costPerKg: 42, stockKg: 60 }),
    looseItem({ name: 'Moti Sabudana (Sago)', localNames: ['साबूदाना', 'sabudana', 'સાબુદાણા'], category: 'Cooking Essentials', subcategory: 'Sabudana & Fasting Staples', image: IMG.rice, pricePerKg: 92, mrpPerKg: 108, costPerKg: 76, stockKg: 90, isPopular: true }),
    looseItem({ name: 'Singhada Flour (Vrat)', localNames: ['सिंघाड़ा आटा', 'singhara atta'], category: 'Cooking Essentials', subcategory: 'Sabudana & Fasting Staples', image: IMG.atta, pricePerKg: 180, mrpPerKg: 210, costPerKg: 150, stockKg: 45 }),

    // ── COOKING ESSENTIALS: WHOLE & POWDERED SPICES ──────────────────
    looseItem({ name: 'Unjha Cumin Seeds (Jeera)', localNames: ['जीरा', 'jeera', 'જીરું'], category: 'Cooking Essentials', subcategory: 'Whole Spices', qualityGrade: 'Premium', image: IMG.spice, pricePerKg: 380, mrpPerKg: 440, costPerKg: 320, stockKg: 50, sizes: [100, 250, 500, 1000], isPopular: true }),
    looseItem({ name: 'Black Mustard Seeds (Rai)', localNames: ['राई', 'sarson dana'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 110, mrpPerKg: 130, costPerKg: 90, stockKg: 50, sizes: [100, 250, 500, 1000] }),
    looseItem({ name: 'Whole Coriander Seeds (Sabut Dhania)', localNames: ['साबुत धनिया', 'sabut dhania'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 160, mrpPerKg: 185, costPerKg: 132, stockKg: 45, sizes: [100, 250, 500, 1000] }),
    looseItem({ name: 'Malabar Black Pepper (Kali Mirch)', localNames: ['काली मिर्च', 'kali mirch'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 760, mrpPerKg: 860, costPerKg: 650, stockKg: 25, sizes: [50, 100, 250, 500] }),
    looseItem({ name: 'Green Cardamom (Hari Elaichi)', localNames: ['हरी इलायची', 'elaichi'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 1800, mrpPerKg: 2100, costPerKg: 1550, stockKg: 15, sizes: [25, 50, 100, 250] }),
    looseItem({ name: 'Whole Cloves (Laung)', localNames: ['लौंग', 'laung'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 980, mrpPerKg: 1120, costPerKg: 830, stockKg: 20, sizes: [25, 50, 100, 250] }),
    looseItem({ name: 'Ceylon Cinnamon (Dalchini)', localNames: ['दालचीनी', 'dalchini'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 480, mrpPerKg: 560, costPerKg: 400, stockKg: 25, sizes: [50, 100, 250, 500] }),
    looseItem({ name: 'Lucknowi Saunf (Fennel)', localNames: ['सौंफ', 'saunf'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 260, mrpPerKg: 300, costPerKg: 215, stockKg: 40, sizes: [100, 250, 500, 1000] }),
    looseItem({ name: 'Ajwain (Carom Seeds)', localNames: ['अजवाइन', 'ajwain'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 240, mrpPerKg: 280, costPerKg: 195, stockKg: 35, sizes: [100, 250, 500] }),
    looseItem({ name: 'Methi Dana (Fenugreek)', localNames: ['मेथी दाना', 'methi'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 120, mrpPerKg: 140, costPerKg: 98, stockKg: 45, sizes: [100, 250, 500, 1000] }),

    packagedItem({ name: 'Everest Haldi Powder (200g)', localNames: ['हल्दी पाउडर', 'turmeric'], brand: 'Everest', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 64, unitMrp: 72, unitCost: 52, counts: [1, 2, 5], taxRateBps: 500, isPopular: true }),
    packagedItem({ name: 'Everest Tikhalal Chilli Powder (200g)', localNames: ['लाल मिर्च पाउडर', 'lal mirch'], brand: 'Everest', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 88, unitMrp: 98, unitCost: 74, counts: [1, 2, 5], taxRateBps: 500, isPopular: true }),
    packagedItem({ name: 'MDH Dhania Powder (200g)', localNames: ['धनिया पाउडर', 'coriander powder'], brand: 'MDH', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 58, unitMrp: 66, unitCost: 48, counts: [1, 2, 5], taxRateBps: 500 }),
    packagedItem({ name: 'MDH Garam Masala (100g)', localNames: ['गरम मसाला', 'garam masala'], brand: 'MDH', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 82, unitMrp: 92, unitCost: 68, counts: [1, 2, 4], taxRateBps: 500, isTrending: true, isPopular: true }),
    packagedItem({ name: 'Everest Kitchen King Masala (100g)', localNames: ['किचन किंग मसाला'], brand: 'Everest', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 78, unitMrp: 88, unitCost: 65, counts: [1, 2, 4], taxRateBps: 500 }),
    packagedItem({ name: 'Everest Chole Masala (100g)', localNames: ['छोले मसाला'], brand: 'Everest', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 74, unitMrp: 84, unitCost: 62, counts: [1, 2, 4], taxRateBps: 500 }),
    packagedItem({ name: 'MDH Chaat Masala (100g)', localNames: ['चाट मसाला'], brand: 'MDH', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 72, unitMrp: 82, unitCost: 60, counts: [1, 2, 4], taxRateBps: 500 }),
    packagedItem({ name: 'Everest Sambhar Masala (100g)', localNames: ['सांभर मसाला'], brand: 'Everest', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 76, unitMrp: 86, unitCost: 63, counts: [1, 2, 4], taxRateBps: 500 }),
    packagedItem({ name: 'Catch Hing Powder (50g)', localNames: ['हींग', 'asafoetida'], brand: 'Catch', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 85, unitMrp: 95, unitCost: 70, counts: [1, 2, 3], taxRateBps: 500 }),
    packagedItem({ name: 'MDH Amchur Powder (100g)', localNames: ['अमचूर पाउडर', 'dry mango powder'], brand: 'MDH', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 68, unitMrp: 78, unitCost: 56, counts: [1, 2, 4], taxRateBps: 500 }),

    // ── PACKAGED GROCERY ─────────────────────────────────────────────
    packagedItem({ name: 'Haldiram Aloo Bhujia (400g)', localNames: ['आलू भुजिया', 'aloo bhujia', 'નમકીન'], brand: 'Haldiram', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 95, unitMrp: 105, unitCost: 80, isTrending: true, isPopular: true }),
    packagedItem({ name: 'Bikaji Bikaneri Bhujia (400g)', localNames: ['बीकानेरी भुजिया', 'sev'], brand: 'Bikaji', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 105, unitMrp: 115, unitCost: 88, isPopular: true }),
    packagedItem({ name: 'Haldiram Khatta Meetha (400g)', localNames: ['खट्टा मीठा नमकीन'], brand: 'Haldiram', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 88, unitMrp: 98, unitCost: 74 }),
    packagedItem({ name: 'Haldiram Moong Dal Namkeen (200g)', localNames: ['मूंग दाल नमकीन'], brand: 'Haldiram', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 52, unitMrp: 58, unitCost: 43 }),
    packagedItem({ name: 'Lays Classic Salted Chips (50g)', localNames: ['चिप्स', 'potato chips'], brand: 'Lays', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 20, unitMrp: 20, unitCost: 16 }),
    packagedItem({ name: 'Kurkure Masala Munch (75g)', localNames: ['कुरकुरे'], brand: 'Kurkure', category: 'Packaged Grocery', subcategory: 'Namkeen & Chips', image: IMG.namkeen, unitPrice: 20, unitMrp: 20, unitCost: 16 }),
    packagedItem({ name: 'Lijjat Moong Papad (200g)', localNames: ['लिज्जत पापड़', 'papad'], brand: 'Lijjat', category: 'Packaged Grocery', subcategory: 'Packaged Snacks', image: IMG.namkeen, unitPrice: 66, unitMrp: 72, unitCost: 56, isPopular: true }),
    packagedItem({ name: 'Parle-G Gold Biscuits Pack (250g)', localNames: ['पारले जी बिस्किट', 'parle g'], brand: 'Parle', category: 'Packaged Grocery', subcategory: 'Packaged Snacks', image: IMG.namkeen, unitPrice: 30, unitMrp: 30, unitCost: 25, isPopular: true }),
    packagedItem({ name: 'Britannia Marie Gold Pack (250g)', localNames: ['मैरी बिस्किट'], brand: 'Britannia', category: 'Packaged Grocery', subcategory: 'Packaged Snacks', image: IMG.namkeen, unitPrice: 38, unitMrp: 40, unitCost: 32 }),

    packagedItem({ name: 'Maggi 2-Minute Masala Noodles (4-Pack)', localNames: ['मैगी नूडल्स', 'maggi'], brand: 'Maggi', category: 'Packaged Grocery', subcategory: 'Noodles, Pasta & Vermicelli', image: IMG.noodles, unitPrice: 56, unitMrp: 60, unitCost: 48, isTrending: true, isPopular: true }),
    packagedItem({ name: 'Sunfeast Yippee Magic Masala (4-Pack)', localNames: ['यिप्पी नूडल्स'], brand: 'Sunfeast', category: 'Packaged Grocery', subcategory: 'Noodles, Pasta & Vermicelli', image: IMG.noodles, unitPrice: 54, unitMrp: 60, unitCost: 46 }),
    packagedItem({ name: 'Bambino Roasted Vermicelli (400g)', localNames: ['सेवइयां', 'seviyan'], brand: 'Bambino', category: 'Packaged Grocery', subcategory: 'Noodles, Pasta & Vermicelli', image: IMG.noodles, unitPrice: 54, unitMrp: 60, unitCost: 44 }),
    packagedItem({ name: 'Disano Durum Penne Pasta (500g)', localNames: ['पास्ता', 'penne pasta'], brand: 'Disano', category: 'Packaged Grocery', subcategory: 'Noodles, Pasta & Vermicelli', image: IMG.noodles, unitPrice: 88, unitMrp: 110, unitCost: 70 }),

    packagedItem({ name: 'Tata Tea Gold (500g)', localNames: ['टाटा चाय', 'chai patti', 'ચા'], brand: 'Tata Tea', category: 'Packaged Grocery', subcategory: 'Tea & Coffee', image: IMG.tea, unitPrice: 265, unitMrp: 295, unitCost: 232, isTrending: true, isPopular: true }),
    packagedItem({ name: 'Brooke Bond Red Label Tea (500g)', localNames: ['रेड लेबल चाय', 'chai'], brand: 'Red Label', category: 'Packaged Grocery', subcategory: 'Tea & Coffee', image: IMG.tea, unitPrice: 248, unitMrp: 275, unitCost: 218, isPopular: true }),
    packagedItem({ name: 'Wagh Bakri Premium Tea (500g)', localNames: ['वाघ बकरी चाय'], brand: 'Wagh Bakri', category: 'Packaged Grocery', subcategory: 'Tea & Coffee', image: IMG.tea, unitPrice: 260, unitMrp: 285, unitCost: 228 }),
    packagedItem({ name: 'Nescafe Classic Instant Coffee (100g)', localNames: ['नेस्कैफे कॉफी', 'coffee'], brand: 'Nescafe', category: 'Packaged Grocery', subcategory: 'Tea & Coffee', image: IMG.tea, unitPrice: 310, unitMrp: 345, unitCost: 270, taxRateBps: 1800 }),
    packagedItem({ name: 'Bru Instant Coffee (100g)', localNames: ['ब्रू कॉफी'], brand: 'Bru', category: 'Packaged Grocery', subcategory: 'Tea & Coffee', image: IMG.tea, unitPrice: 215, unitMrp: 240, unitCost: 185, taxRateBps: 1800 }),

    packagedItem({ name: 'Mother Recipe Mango Pickle (500g)', localNames: ['आम का अचार', 'aam ka achaar', 'અથાણું'], brand: 'Mothers Recipe', category: 'Packaged Grocery', subcategory: 'Pickles & Sauces', image: IMG.spice, unitPrice: 135, unitMrp: 155, unitCost: 112 }),
    packagedItem({ name: 'Kissan Fresh Tomato Ketchup (900g)', localNames: ['टमाटर सॉस', 'ketchup'], brand: 'Kissan', category: 'Packaged Grocery', subcategory: 'Pickles & Sauces', image: IMG.spice, unitPrice: 128, unitMrp: 150, unitCost: 106 }),
    packagedItem({ name: 'Chings Dark Soy Sauce (200g)', localNames: ['सोया सॉस', 'soy sauce'], brand: 'Chings', category: 'Packaged Grocery', subcategory: 'Pickles & Sauces', image: IMG.spice, unitPrice: 52, unitMrp: 60, unitCost: 42 }),

    looseItem({ name: 'California Almonds (Badam)', localNames: ['बादाम', 'badam', 'બદામ'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', qualityGrade: 'Premium', image: IMG.dryfruit, pricePerKg: 760, mrpPerKg: 880, costPerKg: 660, stockKg: 40, sizes: [100, 250, 500, 1000], isTrending: true, isPopular: true }),
    looseItem({ name: 'Whole W320 Cashews (Kaju)', localNames: ['काजू', 'kaju', 'કાજુ'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', qualityGrade: 'Premium', image: IMG.dryfruit, pricePerKg: 860, mrpPerKg: 980, costPerKg: 750, stockKg: 35, sizes: [100, 250, 500, 1000], isPopular: true }),
    looseItem({ name: 'Indian Green Raisins (Kishmish)', localNames: ['किशमिश', 'kishmish'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', image: IMG.dryfruit, pricePerKg: 340, mrpPerKg: 400, costPerKg: 280, stockKg: 45, sizes: [100, 250, 500, 1000] }),
    looseItem({ name: 'Phool Makhana (Fox Nuts)', localNames: ['मखाना', 'makhana'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', image: IMG.dryfruit, pricePerKg: 920, mrpPerKg: 1050, costPerKg: 780, stockKg: 25, sizes: [100, 250, 500] }),
    looseItem({ name: 'Roasted Chia & Flax Seeds Mix', localNames: ['चिया सीड्स', 'flax seeds'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', image: IMG.dryfruit, pricePerKg: 420, mrpPerKg: 490, costPerKg: 340, stockKg: 30, sizes: [100, 250, 500] }),
    packagedItem({ name: 'Parle Kaccha Tamarind Candy Pouch (190g)', localNames: ['इमली टॉफी', 'imli candy'], brand: 'Parle', category: 'Packaged Grocery', subcategory: 'Non-Dairy Confectionery', image: IMG.namkeen, unitPrice: 48, unitMrp: 50, unitCost: 39, taxRateBps: 1800 }),

    // ── HOUSEHOLD ESSENTIALS ─────────────────────────────────────────
    packagedItem({ name: 'Lux Velvet Touch Bath Soap (150g)', localNames: ['लक्स साबुन', 'sabun', 'સાબુ'], brand: 'Lux', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 44, unitMrp: 48, unitCost: 37, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Dettol Original Germ Protection Soap (125g)', localNames: ['डेटॉल साबुन', 'dettol sabun'], brand: 'Dettol', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 42, unitMrp: 46, unitCost: 35, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Lifebuoy Total 10 Soap (125g)', localNames: ['लाइफबॉय साबुन'], brand: 'Lifebuoy', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 34, unitMrp: 38, unitCost: 28, taxRateBps: 1800 }),
    packagedItem({ name: 'Santoor Sandal & Turmeric Soap (150g)', localNames: ['संतूर साबुन'], brand: 'Santoor', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 40, unitMrp: 44, unitCost: 34, taxRateBps: 1800 }),
    packagedItem({ name: 'Dettol Liquid Handwash Refill (750ml)', localNames: ['हैंडवाश'], brand: 'Dettol', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 108, unitMrp: 125, unitCost: 90, taxRateBps: 1800 }),

    packagedItem({ name: 'Colgate Strong Teeth Toothpaste (200g)', localNames: ['कोलगेट टूथपेस्ट', 'toothpaste'], brand: 'Colgate', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 112, unitMrp: 125, unitCost: 94, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Dabur Red Herbal Toothpaste (200g)', localNames: ['डाबर लाल दंत मंजन'], brand: 'Dabur', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 108, unitMrp: 120, unitCost: 90, taxRateBps: 1800 }),
    packagedItem({ name: 'Oral-B Cavity Defense Toothbrush', localNames: ['टूथब्रश', 'toothbrush'], brand: 'Oral-B', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 32, unitMrp: 35, unitCost: 24, taxRateBps: 1800 }),
    packagedItem({ name: 'Clinic Plus Strong & Long Shampoo (340ml)', localNames: ['क्लिनिक प्लस शैम्पू', 'shampoo'], brand: 'Clinic Plus', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 185, unitMrp: 215, unitCost: 156, taxRateBps: 1800 }),
    packagedItem({ name: 'Head & Shoulders Anti-Dandruff Shampoo (340ml)', localNames: ['शैम्पू'], brand: 'Head & Shoulders', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 280, unitMrp: 325, unitCost: 238, taxRateBps: 1800 }),

    packagedItem({ name: 'Surf Excel Easy Wash Detergent (1kg)', localNames: ['सर्फ एक्सेल', 'surf', 'washing powder', 'ડિટર્જન્ટ'], brand: 'Surf Excel', category: 'Household Essentials', subcategory: 'Laundry & Detergents', image: IMG.household, unitPrice: 132, unitMrp: 148, unitCost: 112, taxRateBps: 1800, isTrending: true, isPopular: true }),
    packagedItem({ name: 'Tide Plus Jasmine & Rose Detergent (1kg)', localNames: ['टाइड सर्फ'], brand: 'Tide', category: 'Household Essentials', subcategory: 'Laundry & Detergents', image: IMG.household, unitPrice: 122, unitMrp: 138, unitCost: 104, taxRateBps: 1800 }),
    packagedItem({ name: 'Ghadi Detergent Powder (1kg)', localNames: ['घड़ी डिटर्जेंट'], brand: 'Ghadi', category: 'Household Essentials', subcategory: 'Laundry & Detergents', image: IMG.household, unitPrice: 68, unitMrp: 76, unitCost: 58, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Rin Detergent Bar (250g)', localNames: ['रिन साबुन'], brand: 'Rin', category: 'Household Essentials', subcategory: 'Laundry & Detergents', image: IMG.household, unitPrice: 24, unitMrp: 26, unitCost: 20, taxRateBps: 1800 }),

    packagedItem({ name: 'Vim Dishwash Liquid Gel (500ml)', localNames: ['विम लिक्विड', 'bartan gel'], brand: 'Vim', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 105, unitMrp: 118, unitCost: 88, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Vim Dishwash Bar (300g)', localNames: ['विम बार'], brand: 'Vim', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 28, unitMrp: 32, unitCost: 23, taxRateBps: 1800 }),
    packagedItem({ name: 'Lizol Citrus Floor Cleaner (1L)', localNames: ['लाइजोल', 'floor cleaner', 'फिनाइल'], brand: 'Lizol', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 188, unitMrp: 215, unitCost: 160, taxRateBps: 1800 }),
    packagedItem({ name: 'Harpic Power Plus Toilet Cleaner (1L)', localNames: ['हार्पिक', 'toilet cleaner'], brand: 'Harpic', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 184, unitMrp: 210, unitCost: 156, taxRateBps: 1800 }),
    packagedItem({ name: 'Scotch-Brite Scrub Pad (Pack of 3)', localNames: ['बर्तन जूना', 'scrubber'], brand: 'Scotch-Brite', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 54, unitMrp: 60, unitCost: 44, taxRateBps: 1800 }),

    packagedItem({ name: 'Origami Soft Facial Tissue Box (100 Pulls)', localNames: ['टिशू पेपर', 'tissue'], brand: 'Origami', category: 'Household Essentials', subcategory: 'Tissue & Garbage Bags', image: IMG.household, unitPrice: 78, unitMrp: 90, unitCost: 62, taxRateBps: 1200 }),
    packagedItem({ name: 'Biodegradable Medium Garbage Bags (30 Roll)', localNames: ['कचरा बैग', 'garbage bag'], brand: 'Shalimar', category: 'Household Essentials', subcategory: 'Tissue & Garbage Bags', image: IMG.household, unitPrice: 92, unitMrp: 110, unitCost: 72, taxRateBps: 1800 }),

    packagedItem({ name: 'Mangaldeep Sandal Agarbatti (100 Sticks)', localNames: ['अगरबत्ती', 'mangaldeep agarbatti', 'અગરબત્તી'], brand: 'Mangaldeep', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 55, unitMrp: 62, unitCost: 44, taxRateBps: 500, isPopular: true }),
    packagedItem({ name: 'Cycle Three in One Agarbatti (100 Sticks)', localNames: ['साइकिल अगरबत्ती'], brand: 'Cycle', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 60, unitMrp: 68, unitCost: 48, taxRateBps: 500 }),
    packagedItem({ name: 'Pure Bhimseni Kapoor (Camphor 100g)', localNames: ['कपूर', 'kapoor'], brand: 'Desi Pooja', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 115, unitMrp: 135, unitCost: 90, taxRateBps: 500 }),
    packagedItem({ name: 'Long Cotton Pooja Wicks (Rui Batti 200 pcs)', localNames: ['रुई बत्ती', 'cotton wick'], brand: 'Desi Pooja', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 35, unitMrp: 45, unitCost: 24, taxRateBps: 500 }),
    packagedItem({ name: 'Home Lite Safety Matchbox (Pack of 10)', localNames: ['माचिस', 'maachis'], brand: 'Home Lite', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 20, unitMrp: 20, unitCost: 15, taxRateBps: 1200 }),
    packagedItem({ name: 'Duracell AA Alkaline Battery (Pack of 4)', localNames: ['बैटरी सेल', 'battery'], brand: 'Duracell', category: 'Household Essentials', subcategory: 'Kitchen & Store Essentials', image: IMG.household, unitPrice: 145, unitMrp: 165, unitCost: 120, taxRateBps: 1800 }),
    looseItem({ name: 'Tej Patta (Indian Bay Leaves)', localNames: ['तेज पत्ता', 'bay leaf'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 320, mrpPerKg: 380, costPerKg: 260, stockKg: 15, sizes: [50, 100, 250, 500] }),
    packagedItem({ name: 'MDH Kasuri Methi (50g)', localNames: ['कसूरी मेथी'], brand: 'MDH', category: 'Cooking Essentials', subcategory: 'Powdered Spices & Masalas', image: IMG.spice, unitPrice: 48, unitMrp: 55, unitCost: 39, taxRateBps: 500 }),
    looseItem({ name: 'Raw Peanuts (Moongfali Dana)', localNames: ['मूंगफली दाना', 'singdana'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', image: IMG.dryfruit, pricePerKg: 148, mrpPerKg: 170, costPerKg: 126, stockKg: 80, sizes: [250, 500, 1000, 2000] }),
    looseItem({ name: 'Kashmiri Walnut Kernels (Akhrot)', localNames: ['अखरोट', 'akhrot'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', qualityGrade: 'Premium', image: IMG.dryfruit, pricePerKg: 1120, mrpPerKg: 1280, costPerKg: 960, stockKg: 20, sizes: [100, 250, 500] }),
    looseItem({ name: 'Salted Roasted Pistachios (Pista)', localNames: ['पिस्ता', 'pista'], category: 'Packaged Grocery', subcategory: 'Dry Fruits, Nuts & Seeds', qualityGrade: 'Premium', image: IMG.dryfruit, pricePerKg: 1080, mrpPerKg: 1220, costPerKg: 930, stockKg: 20, sizes: [100, 250, 500] }),
    looseItem({ name: 'White Sesame Seeds (Safed Til)', localNames: ['सफेद तिल', 'til'], category: 'Cooking Essentials', subcategory: 'Whole Spices', image: IMG.spice, pricePerKg: 210, mrpPerKg: 245, costPerKg: 178, stockKg: 40, sizes: [100, 250, 500, 1000] }),
    packagedItem({ name: 'Colin Glass & Surface Cleaner (500ml)', localNames: ['कोलिन स्प्रे'], brand: 'Colin', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 98, unitMrp: 112, unitCost: 82, taxRateBps: 1800 }),
    packagedItem({ name: 'Mangaldeep Loban Dhoop Cones (40 pcs)', localNames: ['धूप बत्ती', 'dhoop'], brand: 'Mangaldeep', category: 'Household Essentials', subcategory: 'Pooja Essentials', image: IMG.pooja, unitPrice: 50, unitMrp: 58, unitCost: 40, taxRateBps: 500 }),
    packagedItem({ name: 'Gala Stainless Steel Scrubber (Pack of 3)', localNames: ['स्टील जूना'], brand: 'Gala', category: 'Household Essentials', subcategory: 'Dishwashing & Cleaners', image: IMG.household, unitPrice: 45, unitMrp: 52, unitCost: 36, taxRateBps: 1800 }),

    // Practical Lahar Kirana Daily Fast-Moving Soaps, Toothpastes, Multipacks & Sachets
    packagedItem({ name: 'Dove Moisture Beauty Bathing Bar (125g)', localNames: ['डव साबुन', 'dove sabun'], brand: 'Dove', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 68, unitMrp: 75, unitCost: 58, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Dove Moisture Beauty Soap Multipack (3 x 100g)', localNames: ['डव साबुन पैक', 'dove multipack'], brand: 'Dove', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 174, unitMrp: 195, unitCost: 148, taxRateBps: 1800 }),
    packagedItem({ name: 'Dettol Original Soap Value Multipack (4 x 125g)', localNames: ['डेटॉल साबुन पैक', 'dettol multipack'], brand: 'Dettol', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 158, unitMrp: 180, unitCost: 134, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Lux Velvet Touch Soap Multipack (4 x 150g)', localNames: ['लक्स साबुन पैक', 'lux multipack'], brand: 'Lux', category: 'Household Essentials', subcategory: 'Bath & Personal Hygiene', image: IMG.household, unitPrice: 162, unitMrp: 184, unitCost: 138, taxRateBps: 1800 }),
    packagedItem({ name: 'Closeup Everfresh Red Gel Toothpaste (150g)', localNames: ['क्लोजअप पेस्ट', 'closeup toothpaste'], brand: 'Closeup', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 98, unitMrp: 112, unitCost: 82, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Pepsodent Germicheck Toothpaste (150g)', localNames: ['पेप्सोडेंट टूथपेस्ट'], brand: 'Pepsodent', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 95, unitMrp: 110, unitCost: 80, taxRateBps: 1800 }),
    packagedItem({ name: 'Clinic Plus Strong & Long Shampoo Sachet Strip (16 x 6ml)', localNames: ['शैम्पू पाउच', 'clinic plus sachet', 'shampoo ladi'], brand: 'Clinic Plus', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 30, unitMrp: 32, unitCost: 24, taxRateBps: 1800, isPopular: true }),
    packagedItem({ name: 'Sunsilk Black Shine Shampoo Sachet Strip (16 x 6ml)', localNames: ['सनसिल्क शैम्पू पाउच', 'sunsilk sachet'], brand: 'Sunsilk', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 30, unitMrp: 32, unitCost: 24, taxRateBps: 1800 }),
    packagedItem({ name: 'Head & Shoulders Shampoo Sachet Strip (16 x 5ml)', localNames: ['हेड एंड शोल्डर्स पाउच', 'shampoo sachet'], brand: 'Head & Shoulders', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 44, unitMrp: 48, unitCost: 36, taxRateBps: 1800 }),
    packagedItem({ name: 'Parachute Pure Coconut Hair Oil (200ml)', localNames: ['पैराशूट नारियल तेल', 'coconut oil'], brand: 'Parachute', category: 'Household Essentials', subcategory: 'Hair & Oral Care', image: IMG.household, unitPrice: 92, unitMrp: 105, unitCost: 78, taxRateBps: 1800, isPopular: true })
  ];

  // Programmatically expand regional & brand pack lines so catalog easily crosses 500+ valid variants cleanly
  const regionalExpansion = [
    ['Chambal', 136], ['Shakti', 132], ['Maharani', 142], ['Kisan', 130], ['Patel', 138]
  ];
  for (const [brandName, price] of regionalExpansion) {
    list.push(
      looseItem({ name: `${brandName} Grade-A Toor Dal`, localNames: ['अरहर दाल', brandName.toLowerCase()], brand: brandName, isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Dal & Pulses', image: IMG.dal, pricePerKg: price, mrpPerKg: price + 18, costPerKg: price - 16, stockKg: 80 }),
      looseItem({ name: `${brandName} Gold Basmati Rice`, localNames: ['बासमती चावल', brandName.toLowerCase()], brand: brandName, isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Rice & Grains', image: IMG.rice, pricePerKg: price - 20, mrpPerKg: price, costPerKg: price - 34, stockKg: 90 }),
      oilItem({ name: `${brandName} Filtered Mustard Oil`, localNames: ['सरसों का तेल', brandName.toLowerCase()], brand: brandName, pricePerL: price + 28, mrpPerL: price + 48, costPerL: price + 12, stockL: 60 }),
      looseItem({ name: `${brandName} Chakki Wheat Atta`, localNames: ['गेहूं आटा', brandName.toLowerCase()], brand: brandName, isUnbranded: false, category: 'Grocery & Staples', subcategory: 'Atta & Flour', image: IMG.atta, pricePerKg: 46, mrpPerKg: 54, costPerKg: 38, stockKg: 150 })
    );
  }

  return list.map((item, idx) => ({
    ...item,
    sku: `KK-SEED-${String(idx + 1).padStart(4, '0')}`
  }));
}
