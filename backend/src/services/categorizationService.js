import {
  ALLOWED_CATEGORIES,
  ALLOWED_SUBCATEGORIES,
  validateAllowedProduct
} from '@khushi/shared';

const CATEGORY_RULES = [
  {
    category: 'Grocery & Staples',
    subcategory: 'Rice & Grains',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['rice', 'chawal', 'basmati', 'kali much', 'kalimuch', 'sona masoori', 'kolam', 'parboiled', 'sela', 'brown rice', 'चावल', 'ચોખા']
  },
  {
    category: 'Grocery & Staples',
    subcategory: 'Atta & Flour',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['atta', 'aata', 'flour', 'wheat', 'gehu', 'besan', 'maida', 'suji', 'sooji', 'rava', 'semolina', 'sattu', 'multigrain', 'chakki', 'cornflour', 'आटा', 'बेसन', 'मैदा', 'सूजी', 'લોટ']
  },
  {
    category: 'Grocery & Staples',
    subcategory: 'Millets & Poha',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['poha', 'jowar', 'bajra', 'ragi', 'millet', 'oats', 'quinoa', 'daliya', 'पोहा', 'पौआ']
  },
  {
    category: 'Grocery & Staples',
    subcategory: 'Dal & Pulses',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['dal', 'daal', 'pulses', 'toor', 'arhar', 'moong', 'masoor', 'urad', 'chana', 'rajma', 'lobia', 'kabuli', 'moth', 'soybean', 'soya', 'दाल', 'चना', 'राजमा', 'દાળ']
  },
  {
    category: 'Cooking Essentials',
    subcategory: 'Edible Oils',
    baseUnit: 'ml',
    isLoose: false,
    keywords: ['oil', 'tel', 'mustard oil', 'sarson', 'sunflower', 'soybean oil', 'groundnut', 'moongfali', 'sesame', 'til oil', 'rice bran', 'olive oil', 'coconut oil', 'fortune', 'तेल', 'સરસવ', 'તેલ']
  },
  {
    category: 'Cooking Essentials',
    subcategory: 'Sugar, Salt & Jaggery',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['sugar', 'cheeni', 'chini', 'salt', 'namak', 'tata salt', 'sendha', 'jaggery', 'gud', 'gur', 'misri', 'चीनी', 'नमक', 'गुड़', 'ખાંડ', 'મીઠું', 'ગોળ']
  },
  {
    category: 'Cooking Essentials',
    subcategory: 'Sabudana & Fasting Staples',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['sabudana', 'sago', 'singhada', 'kuttu', 'makhana', 'साबूदाना', 'સાબુદાણા']
  },
  {
    category: 'Cooking Essentials',
    subcategory: 'Whole Spices',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['jeera', 'cumin', 'kali mirch', 'black pepper', 'elaichi', 'cardamom', 'laung', 'cloves', 'dalchini', 'cinnamon', 'tej patta', 'methi', 'saunf', 'ajwain', 'rai', 'hing', 'जीरा', 'इलायची', 'લવિંગ']
  },
  {
    category: 'Cooking Essentials',
    subcategory: 'Powdered Spices & Masalas',
    baseUnit: 'g',
    isLoose: false,
    keywords: ['masala', 'mdh', 'everest', 'haldi', 'turmeric', 'mirch powder', 'chilli powder', 'dhania powder', 'coriander powder', 'garam masala', 'chaat masala', 'sambhar', 'chole masala', 'amchur', 'kasuri methi', 'मसाला', 'हल्दी', 'મસાલા']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Namkeen & Chips',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['namkeen', 'bhujia', 'haldiram', 'bikaji', 'balaji', 'chips', 'lays', 'kurkure', 'sev', 'chivda', 'papad', 'नमकीन', 'નમકીન']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Packaged Snacks',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['biscuit', 'parle', 'parle-g', 'britannia', 'good day', 'marie', 'cracker', 'snack', 'rusk pack', 'खारी', 'बिस्किट']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Noodles, Pasta & Vermicelli',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['noodles', 'maggi', 'yippee', 'pasta', 'macaroni', 'penne', 'vermicelli', 'seviyan', 'hakka', 'नूडल्स', 'पास्ता']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Tea & Coffee',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['tea', 'chai', 'tata tea', 'red label', 'taj mahal', 'coffee', 'nescafe', 'bru', 'green tea', 'चाय', 'कॉफी', 'ચા']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Pickles & Sauces',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['pickle', 'achaar', 'achar', 'sauce', 'ketchup', 'vinegar', 'sirka', 'chutney', 'अचार', 'અથાણું']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Dry Fruits, Nuts & Seeds',
    baseUnit: 'g',
    isLoose: true,
    keywords: ['almond', 'badam', 'cashew', 'kaju', 'raisin', 'kishmish', 'pista', 'pistachio', 'walnut', 'akhrot', 'dates', 'khajoor', 'anjeer', 'chia', 'flax', 'pumpkin seed', 'बादाम', 'काजू', 'બદામ']
  },
  {
    category: 'Packaged Grocery',
    subcategory: 'Non-Dairy Confectionery',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['candy', 'toffee', 'lollipop', 'mint', 'saunf candy', 'eclairs', 'gems', 'sugar candy']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Bath & Personal Hygiene',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['soap', 'lux', 'lifebuoy', 'dettol', 'santoor', 'dove', 'pears', 'cinthol', 'handwash', 'sanitizer', 'face wash', 'powder', 'talc', 'razor', 'sanitary', 'साबुन', 'સાબુ']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Hair & Oral Care',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['shampoo', 'clinic plus', 'sunsilk', 'head & shoulders', 'hair oil', 'toothpaste', 'colgate', 'pepsodent', 'close up', 'dabur red', 'toothbrush', 'brush', 'शैम्पू', 'टूथपेस्ट']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Laundry & Detergents',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['surf', 'surf excel', 'tide', 'ariel', 'rin', 'wheel', 'ghadi', 'detergent', 'washing powder', 'fabric conditioner', 'comfort', 'सर्फ', 'डिटर्जेंट']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Dishwashing & Cleaners',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['vim', 'pril', 'dishwash', 'harpic', 'lizol', 'domex', 'phenyl', 'floor cleaner', 'toilet cleaner', 'glass cleaner', 'colin', 'scrubber', 'broom', 'jhadu', 'mop', 'फिनाइल']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Tissue & Garbage Bags',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['tissue', 'napkin', 'garbage bag', 'trash bag', 'foil', 'aluminium foil', 'cling wrap', 'paper plate']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Pooja Essentials',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['agarbatti', 'dhoop', 'kapoor', 'camphor', 'cotton wick', 'rui batti', 'diya', 'pooja', 'puja', 'kumkum', 'roli', 'matchbox', 'maachis', 'अगरबत्ती', 'कपूर', 'અગરબત્તી']
  },
  {
    category: 'Household Essentials',
    subcategory: 'Kitchen & Store Essentials',
    baseUnit: 'unit',
    isLoose: false,
    keywords: ['lighter', 'battery', 'cell', 'candle', 'mombatti', 'steel wool', 'storage jar']
  }
];

/**
 * Categorizes a product deterministically from name, local names, description, and brand.
 * Enforces prohibited category rejection first.
 */
export function categorizeProduct({ name = '', localNames = [], description = '', brand = '' }) {
  const combined = [name, ...(Array.isArray(localNames) ? localNames : [localNames]), description, brand]
    .filter(Boolean)
    .join(' ');

  const policyCheck = validateAllowedProduct({
    name,
    localName: Array.isArray(localNames) ? localNames.join(' ') : String(localNames || ''),
    description
  });

  if (!policyCheck.valid) {
    return {
      prohibited: true,
      reason: policyCheck.reason,
      code: policyCheck.code,
      category: null,
      subcategory: null,
      confidence: 1.0,
      needsConfirmation: false
    };
  }

  const lower = combined.toLowerCase();
  let bestMatch = null;
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        // Multi-word matches get higher confidence weight
        score += kw.includes(' ') ? 3 : 1.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = rule;
    }
  }

  if (!bestMatch || bestScore === 0) {
    return {
      prohibited: false,
      category: 'Grocery & Staples',
      subcategory: 'Rice & Grains',
      baseUnit: 'unit',
      isLoose: false,
      confidence: 0.35,
      needsConfirmation: true,
      searchKeywords: generateSearchKeywords(name, localNames, brand)
    };
  }

  const confidence = Math.min(0.98, Number((0.6 + bestScore * 0.12).toFixed(2)));
  return {
    prohibited: false,
    category: bestMatch.category,
    subcategory: bestMatch.subcategory,
    baseUnit: bestMatch.baseUnit,
    isLoose: bestMatch.isLoose,
    confidence,
    needsConfirmation: confidence < 0.72,
    searchKeywords: generateSearchKeywords(name, localNames, brand, bestMatch.subcategory)
  };
}

export function generateSearchKeywords(name = '', localNames = [], brand = '', subcategory = '') {
  const raw = [name, ...(Array.isArray(localNames) ? localNames : []), brand, subcategory]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const tokens = raw.split(/[\s,/-]+/).filter((t) => t.length >= 2);
  return Array.from(new Set(tokens)).slice(0, 20);
}

export function getAllowedTaxonomy() {
  return {
    categories: ALLOWED_CATEGORIES,
    subcategories: ALLOWED_SUBCATEGORIES
  };
}
