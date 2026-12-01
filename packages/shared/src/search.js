/**
 * Multilingual search expansion & fuzzy matching across English, Devanagari Hindi, Hinglish, and Gujarati.
 */

const SYNONYM_GROUPS = [
  ['rice', 'chawal', 'chaawal', 'chaval', 'चावल', 'ચોખા', 'basmati'],
  ['kali much', 'kalimuch', 'काली मूंछ'],
  ['sona masoori', 'सोना मसूरी'],
  ['kolam', 'कोलम'],
  ['wheat', 'gehu', 'gehun', 'गेहूं', 'ઘઉં', 'sharbati'],
  ['flour', 'atta', 'aata', 'आटा', 'લોટ', 'chakki'],
  ['besan', 'chickpea flour', 'gram flour', 'बेसन', 'ચણાનો લોટ'],
  ['maida', 'refined flour', 'मैदा', 'મેંદો'],
  ['suji', 'sooji', 'rava', 'semolina', 'सूजी', 'रवा', 'સોજી'],
  ['poha', 'flattened rice', 'chivda', 'पोहा', 'પૌંઆ'],
  ['dal', 'daal', 'pulses', 'lentil', 'दाल', 'દાળ'],
  ['toor', 'arhar', 'tuvar', 'तूर', 'अरहर', 'તુવેર'],
  ['moong', 'mung', 'मूंग', 'મગ'],
  ['masoor', 'मसूर', 'મસૂર'],
  ['urad', 'udad', 'उड़द', 'અડદ'],
  ['chana', 'chickpea', 'चना', 'ચણા', 'kabuli'],
  ['rajma', 'kidney beans', 'राजमा', 'રાજમા'],
  ['oil', 'tel', 'तेल', 'તેલ'],
  ['mustard', 'sarson', 'sarso', 'सरसों', 'સરસવ'],
  ['sunflower', 'surajmukhi', 'सूरजमुखी', 'સૂર્યમુખી'],
  ['groundnut', 'moongfali', 'peanut', 'मूंगफली', 'સીંગતેલ', 'મગફળી'],
  ['soybean', 'soya', 'सोयाबीन', 'સોયાબીન'],
  ['sugar', 'cheeni', 'chini', 'sakkar', 'चीनी', 'शक्कर', 'ખાંડ'],
  ['jaggery', 'gud', 'gur', 'गुड़', 'ગોળ'],
  ['salt', 'namak', 'नमक', 'મીઠું'],
  ['sabudana', 'sago', 'साबूदाना', 'સાબુદાણા'],
  ['turmeric', 'haldi', 'हल्दी', 'હળદર'],
  ['chilli', 'mirch', 'mirchi', 'मिर्च', 'મરચું'],
  ['coriander', 'dhania', 'dhaniya', 'धनिया', 'ધાણા'],
  ['cumin', 'jeera', 'jira', 'जीरा', 'જીરું'],
  ['garam masala', 'masala', 'spices', 'मसाला', 'મસાલા'],
  ['tea', 'chai', 'chay', 'चाय', 'ચા'],
  ['coffee', 'कॉफी', 'કોફી'],
  ['pickle', 'achaar', 'achar', 'अचार', 'અથાણું'],
  ['noodles', 'maggi', 'मैगी', 'नूडल्स', 'નૂડલ્સ'],
  ['pasta', 'macaroni', 'पास्ता', 'પાસ્તા'],
  ['namkeen', 'bhujia', 'sev', 'chips', 'नमकीन', 'નમકીન'],
  ['dry fruits', 'almond', 'badam', 'cashew', 'kaju', 'raisin', 'kishmish', 'बादाम', 'काजू', 'બદામ', 'કાજુ'],
  ['soap', 'sabun', 'saboon', 'साबुन', 'સાબુ'],
  ['shampoo', 'शैम्पू', 'શેમ્પૂ'],
  ['toothpaste', 'paste', 'colgate', 'टूथपेस्ट', 'ટૂથપેસ્ટ'],
  ['detergent', 'surf', 'washing powder', 'सर्फ', 'डिटर्जेंट', 'ડિટર્જન્ટ'],
  ['dishwash', 'vim', 'bartan', 'बर्तन', 'વાસણ'],
  ['cleaner', 'harpic', 'lizol', 'phenyl', 'फिनाइल', 'ક્લીનર'],
  ['agarbatti', 'incense', 'dhoop', 'अगरबत्ती', 'અગરબત્તી'],
  ['kapoor', 'camphor', 'कपूर', 'કપૂર'],
  ['pooja', 'puja', 'wick', 'batti', 'पूजा', 'પૂજા']
];

const TOKEN_TO_SYNONYMS = new Map();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    TOKEN_TO_SYNONYMS.set(term.toLowerCase(), group);
  }
}

export function expandSearchTerms(rawQuery = '') {
  const cleaned = String(rawQuery || '').toLowerCase().trim();
  if (!cleaned) return [];

  const words = cleaned.split(/\s+/).filter(Boolean);
  const expanded = new Set([cleaned, ...words]);

  for (const word of words) {
    const direct = TOKEN_TO_SYNONYMS.get(word);
    if (direct) {
      for (const s of direct) expanded.add(s);
    } else {
      // Lightweight fuzzy prefix / 1-edit match against dictionary terms (for typos like "chwal", "masla", "sabn")
      for (const [dictTerm, group] of TOKEN_TO_SYNONYMS.entries()) {
        if (word.length >= 4 && (dictTerm.includes(word) || levenshtein(word, dictTerm) <= 1)) {
          for (const s of group) expanded.add(s);
        }
      }
    }
  }

  return Array.from(expanded);
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}
