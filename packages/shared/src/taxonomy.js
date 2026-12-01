export const ALLOWED_CATEGORIES = [
  'Grocery & Staples',
  'Cooking Essentials',
  'Packaged Grocery',
  'Household Essentials'
];

export const ALLOWED_SUBCATEGORIES = {
  'Grocery & Staples': [
    'Rice & Grains',
    'Atta & Flour',
    'Millets & Poha',
    'Dal & Pulses'
  ],
  'Cooking Essentials': [
    'Edible Oils',
    'Sugar, Salt & Jaggery',
    'Whole Spices',
    'Powdered Spices & Masalas',
    'Sabudana & Fasting Staples'
  ],
  'Packaged Grocery': [
    'Namkeen & Chips',
    'Packaged Snacks',
    'Noodles, Pasta & Vermicelli',
    'Tea & Coffee',
    'Pickles & Sauces',
    'Dry Fruits, Nuts & Seeds',
    'Non-Dairy Confectionery'
  ],
  'Household Essentials': [
    'Bath & Personal Hygiene',
    'Hair & Oral Care',
    'Laundry & Detergents',
    'Dishwashing & Cleaners',
    'Tissue & Garbage Bags',
    'Pooja Essentials',
    'Kitchen & Store Essentials'
  ]
};

export const ALL_SUBCATEGORIES = Object.values(ALLOWED_SUBCATEGORIES).flat();

export const CATEGORY_SUBCATEGORY_MAP = Object.entries(ALLOWED_SUBCATEGORIES).reduce(
  (acc, [cat, subs]) => {
    for (const sub of subs) acc[sub] = cat;
    return acc;
  },
  {}
);

export const BASE_UNITS = ['g', 'ml', 'unit'];

export const UNIT_LABELS = {
  g: { en: 'Grams', hi: 'ग्राम', gu: 'ગ્રામ', short: 'g' },
  kg: { en: 'Kilograms', hi: 'किलो', gu: 'કિલો', short: 'kg' },
  ml: { en: 'Millilitres', hi: 'मिली', gu: 'મિલી', short: 'ml' },
  l: { en: 'Litres', hi: 'लीटर', gu: 'લિટર', short: 'L' },
  unit: { en: 'Piece', hi: 'पीस', gu: 'નંગ', short: 'pc' },
  pack: { en: 'Pack', hi: 'पैकेट', gu: 'પેક', short: 'pack' }
};
