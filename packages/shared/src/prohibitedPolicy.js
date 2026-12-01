import { ALLOWED_CATEGORIES, ALLOWED_SUBCATEGORIES, ALL_SUBCATEGORIES } from './taxonomy.js';

export const PROHIBITED_CATEGORIES = [
  'fruits & vegetables',
  'fruits and vegetables',
  'fresh vegetables',
  'fresh fruits',
  'vegetables',
  'fruits',
  'dairy',
  'dairy products',
  'milk & dairy',
  'oil & ghee',
  'ghee & butter',
  'bakery',
  'biscuits & bakery',
  'bread & bakery',
  'fresh food',
  'cooked food',
  'restaurant food',
  'ready to eat meals',
  'meat & fish',
  'meat, fish & eggs',
  'eggs & meat',
  'seafood',
  'frozen food',
  'pet food'
];

// Multi-language prohibited terms (English, Hindi/Hinglish, Gujarati)
const PROHIBITED_RULES = [
  {
    reason: 'Fresh vegetables are not permitted on Khushi Kirana',
    code: 'PROHIBITED_FRESH_VEGETABLE',
    terms: [
      'fresh vegetable', 'fresh vegetables', 'sabzi', 'sabji', 'tomato', 'tamatar',
      'potato', 'aloo', 'alu', 'onion', 'pyaaz', 'pyaj', 'kanda', 'spinach', 'palak',
      'cauliflower', 'gobhi', 'gobi', 'cabbage', 'patta gobhi', 'carrot', 'gajar',
      'green peas', 'matar', 'cucumber', 'kheera', 'kakdi', 'bitter gourd', 'karela',
      'bottle gourd', 'lauki', 'dudhi', 'brinjal', 'baingan', 'eggplant', 'bhindi', 'okra',
      'lady finger', 'capsicum', 'shimla mirch', 'radish', 'mooli', 'beetroot', 'chukandar',
      'coriander leaves', 'dhania patta', 'mint leaves', 'pudina', 'lemon', 'nimbu',
      'fresh garlic', 'lehsun', 'fresh ginger', 'adrak', 'hari mirch', 'green chilli',
      'broccoli', 'mushroom', 'pumpkin', 'kaddu', 'beans', 'tinda', 'parwal', 'tori',
      'टमाटर', 'आलू', 'प्याज', 'पालक', 'गोभी', 'भिंडी', 'लौकी', 'करेला', 'बैंगन', 'सब्जी',
      'ટામેટા', 'બટાકા', 'ડુંગળી', 'ભીંડા', 'શાકભાજી'
    ]
  },
  {
    reason: 'Fresh fruits are not permitted on Khushi Kirana',
    code: 'PROHIBITED_FRESH_FRUIT',
    terms: [
      'fresh fruit', 'fresh fruits', 'apple', 'seb', 'banana', 'kela', 'mango', 'aam',
      'watermelon', 'tarbooz', 'papaya', 'papita', 'grapes', 'angoor', 'orange', 'santra',
      'pomegranate', 'anaar', 'anar', 'guava', 'amrood', 'pineapple', 'ananas', 'kiwi',
      'strawberry', 'lychee', 'pear', 'nashpati', 'plum', 'peach', 'melon', 'kharbooja',
      'chikoo', 'sapota', 'sweet lime', 'mosambi', 'seetaphal', 'custard apple',
      'फल', 'सेब', 'केला', 'आम', 'तरबूज', 'पपीता', 'अंगूर', 'संतरा', 'अनार',
      'ફળ', 'સફરજન', 'કેળા', 'કેરી', 'તરબૂચ', 'પપૈયા', 'દ્રાક્ષ'
    ]
  },
  {
    reason: 'Dairy products (milk, curd, paneer, butter, ghee) are not permitted on Khushi Kirana',
    code: 'PROHIBITED_DAIRY',
    terms: [
      'milk', 'doodh', 'dudh', 'curd', 'dahi', 'yogurt', 'yoghurt', 'paneer', 'cottage cheese',
      'butter', 'makkhan', 'makhan', 'ghee', 'desi ghee', 'cow ghee', 'buffalo ghee',
      'cheese', 'cheddar', 'mozzarella', 'buttermilk', 'chaas', 'chhach', 'lassi',
      'khoya', 'mawa', 'malai', 'cream', 'fresh cream', 'ice cream', 'kulfi', 'dairy',
      'milk powder', 'condensed milk', 'condensed', 'milkshake', 'shrikhand', 'rabri',
      'दूध', 'दही', 'पनीर', 'मक्खन', 'घी', 'छाछ', 'लस्सी', 'खोया', 'मावा', 'मलाई',
      'દૂધ', 'દહીં', 'પનીર', 'માખણ', 'ઘી', 'છાશ', 'લસ્સી'
    ]
  },
  {
    reason: 'Bakery products, bread, and cakes are not permitted on Khushi Kirana',
    code: 'PROHIBITED_BAKERY',
    terms: [
      'bakery', 'bread', 'white bread', 'brown bread', 'multigrain bread', 'pav', 'bun',
      'buns', 'cake', 'cakes', 'pastry', 'pastries', 'cupcake', 'muffin', 'croissant',
      'donut', 'doughnut', 'tart', 'pie', 'brownie', 'plum cake', 'sponge cake', 'fruit cake',
      'pizza base', 'kulcha', 'burger bun', 'toast bread', 'khari', 'puff', 'patties',
      'ब्रेड', 'पाव', 'केक', 'पेस्ट्री', 'बेकरी', 'बन',
      'બ્રેડ', 'કેક', 'બેકરી', 'પાવ'
    ]
  },
  {
    reason: 'Freshly cooked, restaurant, and ready-to-eat prepared meals are not permitted',
    code: 'PROHIBITED_COOKED_FOOD',
    terms: [
      'freshly cooked', 'cooked food', 'restaurant food', 'restaurant', 'tiffin', 'thali',
      'biryani', 'pulao meal', 'hot meal', 'ready to eat meal', 'ready-to-eat meal',
      'samosa', 'kachori', 'jalebi', 'gulab jamun', 'rasgulla', 'chole bhature',
      'dosa batter fresh', 'idli ready', 'pizza', 'burger', 'sandwich', 'momos', 'chowmein',
      'fried rice', 'paratha fresh', 'roti fresh', 'chapati', 'dal fry ready', 'paneer tikka',
      'cooked curry', 'takeaway', 'fast food', 'street food',
      'तैयार खाना', 'पका हुआ खाना', 'रेस्टोरेंट', 'थाली', 'समोसा', 'बिरयानी',
      'તૈયાર ખોરાક', 'રેસ્ટોરન્ટ', 'થાળી'
    ]
  },
  {
    reason: 'Meat, fish, poultry, and eggs are not permitted on Khushi Kirana',
    code: 'PROHIBITED_NON_VEG',
    terms: [
      'meat', 'fish', 'egg', 'eggs', 'anda', 'ande', 'chicken', 'murga', 'mutton',
      'lamb', 'goat meat', 'pork', 'beef', 'prawn', 'prawns', 'shrimp', 'crab',
      'seafood', 'seafish', 'salmon', 'tuna', 'rohu', 'hilsa', 'sausage', 'salami',
      'bacon', 'ham', 'keema', 'kheema', 'nuggets', 'turkey', 'duck',
      'मांस', 'मछली', 'अंडा', 'अंडे', 'चिकन', 'मटन', 'मुर्गा',
      'માંસ', 'માછલી', 'ઈંડા', 'ચિકન', 'મટન'
    ]
  }
];

// Explicit allowlist phrases that contain overlapping substrings (e.g., "peanut butter" is dairy-free? No, avoid ambiguity; "cocoa butter" -> skip; "coconut milk" -> skip; "dry ginger / sonth", "garlic powder", "mango powder / amchur", "mustard seeds", "soya chunks", "sabudana", "groundnut / moongfali", "butterscotch"?)
// Keep exceptions super tight and strictly verified kirana items only!
const KIRANA_EXCEPTIONS = [
  'amchur',
  'dry mango powder',
  'mango powder',
  'garlic powder',
  'ginger powder',
  'sonth',
  'coconut oil',
  'peanut oil',
  'groundnut oil',
  'mustard oil',
  'sesame oil',
  'sunflower oil',
  'soybean oil',
  'rice bran oil',
  'olive oil',
  'castor oil',
  'jaiphal',
  'nutmeg',
  'custard powder',
  'baking powder',
  'baking soda',
  'apple cider vinegar',
  'pineapple essence',
  'rose water',
  'kewra water',
  'lauki juice', // nope, do not allow juice of fresh veg if ambiguous
  'elaichi',
  'cardamom',
  'chai',
  'tea',
  'coffee',
  'green tea',
  'black pepper',
  'kali mirch',
  'red chilli',
  'lal mirch',
  'coriander powder',
  'dhania powder',
  'dhania seeds',
  'sabut dhania',
  'jeera',
  'cumin',
  'hing',
  'asafoetida',
  'fenugreek',
  'methi dana',
  'mustard seeds',
  'rai',
  'sarson',
  'fennel',
  'saunf',
  'ajwain',
  'cloves',
  'laung',
  'cinnamon',
  'dalchini',
  'bay leaf',
  'tej patta',
  'turmeric',
  'haldi',
  'gram flour',
  'besan',
  'sooji',
  'rava',
  'semolina',
  'poha',
  'flattened rice',
  'sabudana',
  'sago',
  'makhana',
  'fox nuts',
  'almond',
  'badam',
  'cashew',
  'kaju',
  'raisin',
  'kishmish',
  'pistachio',
  'pista',
  'walnut',
  'akhrot',
  'dates',
  'khajoor',
  'fig',
  'anjeer',
  'pickle',
  'achaar',
  'achar',
  'mango pickle',
  'aam ka achaar',
  'lemon pickle',
  'nimbu ka achaar',
  'chilli pickle',
  'mirch achaar',
  'tomato ketchup',
  'tomato sauce',
  'chilli sauce',
  'soy sauce',
  'vinegar',
  'sirka',
  'papad',
  'pasta',
  'noodles',
  'vermicelli',
  'seviyan',
  'namkeen',
  'bhujia',
  'sev',
  'chips',
  'aloo bhujia',
  'आलू भुजिया',
  'potato chips',
  'banana chips',
  'moong dal namkeen',
  'chana jor garam',
  'आम का अचार',
  'नींबू का अचार',
  'टमाटर सॉस',
  'ટમેટા સોસ',
  'કેરીનું અથાણું',
  'soap',
  'shampoo',
  'toothpaste',
  'toothbrush',
  'detergent',
  'dishwash',
  'floor cleaner',
  'toilet cleaner',
  'agarbatti',
  'incense',
  'kapoor',
  'camphor',
  'cotton wick',
  'batti'
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[_/,-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAllowedKiranaPhrases(normalized) {
  let cleaned = normalized;
  // Sort longest first so multi-word kirana exceptions like "mango pickle" or "potato chips" are stripped before token matching
  const sorted = [...KIRANA_EXCEPTIONS].sort((a, b) => b.length - a.length);
  for (const phrase of sorted) {
    const regex = new RegExp(`(^|\\s)${escapeRegExp(phrase)}(?=\\s|$)`, 'gi');
    cleaned = cleaned.replace(regex, ' ');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function containsTerm(text, term) {
  if (!text || !term) return false;
  const isAscii = /^[\x00-\x7F]+$/.test(term);
  const suffix = isAscii && !term.endsWith('s') ? '(?:e?s)?' : '';
  const regex = new RegExp(`(?:^|\\s)${escapeRegExp(term)}${suffix}(?=\\s|$)`, 'i');
  return regex.test(text);
}

export function isProhibitedCategory(category = '', subcategory = '') {
  const catNorm = normalizeText(category);
  const subNorm = normalizeText(subcategory);
  if (!catNorm) return { prohibited: true, reason: 'Category is required', code: 'INVALID_CATEGORY' };

  for (const blocked of PROHIBITED_CATEGORIES) {
    if (catNorm === blocked || subNorm === blocked) {
      return {
        prohibited: true,
        reason: `Category "${category}" is prohibited on Khushi Kirana`,
        code: 'PROHIBITED_CATEGORY'
      };
    }
  }

  if (!ALLOWED_CATEGORIES.includes(category)) {
    return {
      prohibited: true,
      reason: `Category "${category}" is not in allowed kirana categories (${ALLOWED_CATEGORIES.join(', ')})`,
      code: 'DISALLOWED_CATEGORY'
    };
  }

  if (subcategory && !ALL_SUBCATEGORIES.includes(subcategory)) {
    return {
      prohibited: true,
      reason: `Subcategory "${subcategory}" is not valid`,
      code: 'DISALLOWED_SUBCATEGORY'
    };
  }

  if (subcategory && !ALLOWED_SUBCATEGORIES[category]?.includes(subcategory)) {
    return {
      prohibited: true,
      reason: `Subcategory "${subcategory}" does not belong to "${category}"`,
      code: 'CATEGORY_SUBCATEGORY_MISMATCH'
    };
  }

  return { prohibited: false };
}

export function isProhibitedText(inputText = '') {
  const normalized = normalizeText(inputText);
  if (!normalized) return { prohibited: false };

  const scrubbed = stripAllowedKiranaPhrases(normalized);
  if (!scrubbed) return { prohibited: false };

  for (const rule of PROHIBITED_RULES) {
    for (const term of rule.terms) {
      if (containsTerm(scrubbed, term)) {
        return {
          prohibited: true,
          reason: rule.reason,
          code: rule.code,
          matchedTerm: term
        };
      }
    }
  }

  return { prohibited: false };
}

/**
 * Validates product data against non-negotiable kirana product restrictions.
 * Enforced across UI, API, DB model validation, AI categorization, bulk import, and invoice extraction.
 */
export function validateAllowedProduct({
  name = '',
  localName = '',
  description = '',
  category = '',
  subcategory = '',
  tags = []
} = {}) {
  if (category) {
    const catCheck = isProhibitedCategory(category, subcategory);
    if (catCheck.prohibited) {
      return { valid: false, ...catCheck };
    }
  }

  const combinedText = [name, localName, description, ...(Array.isArray(tags) ? tags : [])]
    .filter(Boolean)
    .join(' ');

  const textCheck = isProhibitedText(combinedText);
  if (textCheck.prohibited) {
    return { valid: false, ...textCheck };
  }

  return { valid: true };
}
