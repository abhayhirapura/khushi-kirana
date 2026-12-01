import { config } from '../config/env.js';
import { isolateUntrustedDocumentText } from '../utils/sanitize.js';

export function getAiProviderStatus() {
  const provider = config.aiProvider;
  const geminiReady = provider === 'gemini' && Boolean(config.geminiApiKey);
  const openaiReady = provider === 'openai' && Boolean(config.openaiApiKey);
  return {
    configuredProvider: provider,
    externalAiActive: geminiReady || openaiReady,
    activeEngine: geminiReady ? 'gemini_multimodal' : openaiReady ? 'openai_multimodal' : 'local_ocr_deterministic',
    requiresExternalKey: provider !== 'deterministic' && !geminiReady && !openaiReady
  };
}

/**
 * Provider-independent AI extraction call for invoices/handwritten bills/shopping lists.
 * Only calls external APIs when AI_PROVIDER is 'gemini' or 'openai' AND a valid key is configured.
 * Returns null gracefully when running in deterministic/local mode or if external call fails.
 */
export async function extractStructuredDocumentWithAI({
  rawText = '',
  imageBuffer = null,
  mimeType = 'image/jpeg',
  task = 'invoice_extraction'
}) {
  const status = getAiProviderStatus();
  if (!status.externalAiActive) return null;

  const safeText = rawText ? isolateUntrustedDocumentText(rawText) : '';
  const systemPrompt =
    task === 'shopping_list'
      ? 'Extract grocery items from the customer list as JSON { "items": [{ "name": string, "quantity": number, "unit": string }] }. Do not invent items. Skip unreadable items with needsReview:true.'
      : 'Extract Indian kirana supplier invoice/kachha bill fields as strict JSON { "supplierName": string, "invoiceNumber": string, "isGstInvoice": boolean, "declaredTotal": number, "items": [{ "name": string, "quantity": number, "unit": string, "rate": number, "lineTotal": number, "unreadable": boolean }] }. NEVER invent unreadable numbers or names; set unreadable:true and null/0 when unclear.';

  try {
    if (status.activeEngine === 'gemini_multimodal') {
      const model = process.env.AI_MODEL || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.geminiApiKey}`;
      const parts = [{ text: `${systemPrompt}\n\n${safeText}` }];
      if (imageBuffer) {
        parts.push({
          inlineData: {
            mimeType,
            data: imageBuffer.toString('base64')
          }
        });
      }
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
        })
      });
      if (!resp.ok) return null;
      const json = await resp.json();
      const textOut = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textOut) return null;
      return { providerUsed: `gemini:${model}`, parsed: JSON.parse(textOut) };
    }

    if (status.activeEngine === 'openai_multimodal') {
      const model = process.env.AI_MODEL || 'gpt-4o-mini';
      const content = [{ type: 'text', text: `${systemPrompt}\n\n${safeText}` }];
      if (imageBuffer) {
        content.push({
          type: 'image_url',
          image_url: { url: `data:${mimeType};base64,${imageBuffer.toString('base64')}` }
        });
      }
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiApiKey}`
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          temperature: 0.1,
          messages: [{ role: 'user', content }]
        })
      });
      if (!resp.ok) return null;
      const json = await resp.json();
      const textOut = json?.choices?.[0]?.message?.content;
      if (!textOut) return null;
      return { providerUsed: `openai:${model}`, parsed: JSON.parse(textOut) };
    }
  } catch (err) {
    console.warn('[AI_PROVIDER_FALLBACK]', err.message);
    return null;
  }
  return null;
}
