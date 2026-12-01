import { config } from '../config/env.js';
import { isolateUntrustedDocumentText } from '../utils/sanitize.js';

const telemetry = {
  dateKey: new Date().toISOString().slice(0, 10),
  externalCallsToday: 0,
  externalSuccessToday: 0,
  externalFailuresToday: 0,
  estimatedTokensToday: 0,
  lastLatencyMs: null,
  lastError: null
};

function rolloverDayIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (telemetry.dateKey !== today) {
    telemetry.dateKey = today;
    telemetry.externalCallsToday = 0;
    telemetry.externalSuccessToday = 0;
    telemetry.externalFailuresToday = 0;
    telemetry.estimatedTokensToday = 0;
    telemetry.lastError = null;
  }
}

export function getAiProviderStatus() {
  rolloverDayIfNeeded();
  const provider = config.aiProvider;
  const geminiReady = provider === 'gemini' && Boolean(config.geminiApiKey);
  const openaiReady = provider === 'openai' && Boolean(config.openaiApiKey);
  const dailyLimit = Math.max(1, Number(process.env.AI_DAILY_LIMIT || 250));
  const limitReached = telemetry.externalCallsToday >= dailyLimit;

  return {
    configuredProvider: provider,
    externalAiActive: (geminiReady || openaiReady) && !limitReached,
    activeEngine: (geminiReady && !limitReached)
      ? 'gemini_multimodal'
      : (openaiReady && !limitReached)
      ? 'openai_multimodal'
      : 'local_ocr_deterministic',
    requiresExternalKey: provider !== 'deterministic' && !geminiReady && !openaiReady,
    usage: {
      date: telemetry.dateKey,
      callsToday: telemetry.externalCallsToday,
      dailyLimit,
      limitReached,
      successToday: telemetry.externalSuccessToday,
      failuresToday: telemetry.externalFailuresToday,
      estimatedTokensToday: telemetry.estimatedTokensToday,
      lastLatencyMs: telemetry.lastLatencyMs,
      lastError: telemetry.lastError
    },
    timeoutMs: Number(process.env.AI_TIMEOUT_MS || 12000),
    maxRetries: Number(process.env.AI_MAX_RETRIES || 1)
  };
}

function validateStructuredAiOutput(parsed, task) {
  if (!parsed || typeof parsed !== 'object') return false;
  if (!Array.isArray(parsed.items)) return false;
  if (task === 'invoice_extraction') {
    return parsed.items.every(
      (it) => it && typeof it === 'object' && ('name' in it || 'unreadable' in it)
    );
  }
  return true;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Provider-independent AI extraction call for invoices/handwritten bills/shopping lists.
 * Enforces daily usage limits, timeouts, retries, prompt-injection isolation,
 * and schema validation. Falls back cleanly to deterministic OCR when unavailable.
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

  const maxAttempts = 1 + status.maxRetries;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const startMs = Date.now();
    telemetry.externalCallsToday += 1;
    telemetry.estimatedTokensToday += Math.ceil((systemPrompt.length + safeText.length) / 4) + (imageBuffer ? 600 : 0);

    try {
      if (status.activeEngine === 'gemini_multimodal') {
        const model = process.env.AI_MODEL || 'gemini-2.0-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.geminiApiKey}`;
        const parts = [{ text: `${systemPrompt}\n\n${safeText}` }];
        if (imageBuffer) {
          parts.push({
            inlineData: { mimeType, data: imageBuffer.toString('base64') }
          });
        }
        const resp = await fetchWithTimeout(
          url,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
            })
          },
          status.timeoutMs
        );
        if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
        const json = await resp.json();
        const textOut = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = textOut ? JSON.parse(textOut) : null;
        if (!validateStructuredAiOutput(parsed, task)) throw new Error('Invalid AI JSON schema');
        telemetry.externalSuccessToday += 1;
        telemetry.lastLatencyMs = Date.now() - startMs;
        telemetry.lastError = null;
        return { providerUsed: `gemini:${model}`, parsed };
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
        const resp = await fetchWithTimeout(
          'https://api.openai.com/v1/chat/completions',
          {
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
          },
          status.timeoutMs
        );
        if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}`);
        const json = await resp.json();
        const textOut = json?.choices?.[0]?.message?.content;
        const parsed = textOut ? JSON.parse(textOut) : null;
        if (!validateStructuredAiOutput(parsed, task)) throw new Error('Invalid AI JSON schema');
        telemetry.externalSuccessToday += 1;
        telemetry.lastLatencyMs = Date.now() - startMs;
        telemetry.lastError = null;
        return { providerUsed: `openai:${model}`, parsed };
      }
    } catch (err) {
      telemetry.externalFailuresToday += 1;
      telemetry.lastLatencyMs = Date.now() - startMs;
      telemetry.lastError = err.message;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 300 * attempt));
        continue;
      }
      console.warn('[AI_PROVIDER_FALLBACK]', err.message);
      return null;
    }
  }
  return null;
}
