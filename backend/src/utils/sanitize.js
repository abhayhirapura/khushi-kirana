/**
 * Recursively strips MongoDB operators ($gt, $ne, $where, etc.) and prototype pollution keys
 * from request payloads to prevent NoSQL injection.
 */
export function sanitizeMongoPayload(input) {
  if (Array.isArray(input)) {
    return input.map(sanitizeMongoPayload);
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizeMongoPayload(value);
    }
    return clean;
  }
  return input;
}

/**
 * Strips potentially dangerous HTML/script tags from user-supplied plain text.
 */
export function sanitizePlainText(str = '') {
  return String(str)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/**
 * Wraps untrusted OCR/invoice text so AI prompts cannot execute injected instructions.
 */
export function isolateUntrustedDocumentText(text = '') {
  const cleaned = String(text)
    .replace(/(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:)/gi, '[FILTERED_TEXT]')
    .slice(0, 20000);
  return `<<<UNTRUSTED_DOCUMENT_DATA>>>\n${cleaned}\n<<<END_UNTRUSTED_DOCUMENT_DATA>>>`;
}
