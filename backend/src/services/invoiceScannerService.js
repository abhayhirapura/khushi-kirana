import crypto from 'crypto';
import ExcelJS from 'exceljs';
import sharp from 'sharp';
import { toBaseUnitQuantity, toPaise, validateAllowedProduct } from '@khushi/shared';
import Product from '../models/Product.js';
import { Supplier, SupplierInvoice } from '../models/Supplier.js';
import { StockMovement } from '../models/Inventory.js';
import StoreSettings from '../models/StoreSettings.js';
import { AiProcessingJob } from '../models/Operations.js';
import { categorizeProduct } from './categorizationService.js';
import { addPurchaseStock } from './inventoryService.js';
import { evaluateAndApplyPricing, rollbackPriceChange } from './pricingEngineService.js';
import { extractStructuredDocumentWithAI, getAiProviderStatus } from './aiProviderAdapter.js';
import { isolateUntrustedDocumentText } from '../utils/sanitize.js';

const UNIT_REGEX = '(kg|kilo|kilograms?|gms?|grams?|ltr|litres?|liters?|l|ml|pcs?|pieces?|packets?|packs?|box(?:es)?|bags?|bori|किलो|किग्रा|ग्राम|लीटर|पीस|पैकेट|કિલો|ગ્રામ|લિટર|નંગ)';

/**
 * Converts Devanagari (०-९) and Gujarati (૦-૯) numerals into standard ASCII digits.
 */
export function normalizeIndicNumerals(str = '') {
  const devanagari = '०१२३४५६७८९';
  const gujarati = '૦૧૨૩૪૫૬૭૮૯';
  return String(str)
    .replace(/[०-९]/g, (d) => String(devanagari.indexOf(d)))
    .replace(/[૦-૯]/g, (d) => String(gujarati.indexOf(d)));
}

function normalizeUnitToken(raw = '') {
  const u = raw.toLowerCase().trim();
  if (['kg', 'kilo', 'kilogram', 'kilograms', 'किलो', 'किग्रा', 'કિલો'].includes(u)) return 'kg';
  if (['g', 'gm', 'gms', 'gram', 'grams', 'ग्राम', 'ગ્રામ'].includes(u)) return 'g';
  if (['l', 'ltr', 'litre', 'litres', 'liter', 'liters', 'लीटर', 'લિટર'].includes(u)) return 'l';
  if (['ml'].includes(u)) return 'ml';
  if (['box', 'boxes', 'bag', 'bags', 'bori'].includes(u)) return 'unit';
  return 'unit';
}

export function parseVoicePurchaseCommand(transcript = '') {
  const text = normalizeIndicNumerals(transcript).trim();
  if (!text) return null;

  const qtyUnitRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${UNIT_REGEX}\\s+(.+?)(?:,|\\s+aaya|\\s+aya|\\s+bought|\\s+at|\\s+@|\\s+rate|$)`, 'i');
  const rateRe = /(?:₹|rs\.?|rupaye|rupees?|rate|@|लेखे|भाव)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupaye|rupees?|लेखे)/i;

  const qtyMatch = text.match(qtyUnitRe);
  const rateMatch = text.match(rateRe);

  const quantity = qtyMatch ? Number(qtyMatch[1]) : null;
  const unit = qtyMatch ? normalizeUnitToken(qtyMatch[2]) : 'unit';
  let productName = qtyMatch ? qtyMatch[3] : text;
  productName = productName
    .replace(/(aaya hai|aya hai|khareeda|bought|received|liya).*$/i, '')
    .replace(/\b(at|rate|ke hisaab se|per)\b.*$/i, '')
    .trim();

  const rateRupees = rateMatch ? Number(rateMatch[1] || rateMatch[2]) : null;
  const ratePaise = rateRupees ? toPaise(rateRupees) : 0;
  const lineTotalPaise = quantity && ratePaise ? Math.round(quantity * ratePaise) : 0;

  return {
    productName: productName || 'Unrecognized Item',
    quantity: quantity || 0,
    unit,
    purchaseRatePaise: ratePaise,
    lineTotalPaise,
    confidence: quantity && rateRupees && productName ? 0.9 : 0.45,
    needsReview: !(quantity && rateRupees && productName),
    reviewReason: !(quantity && rateRupees) ? 'Missing quantity or purchase rate in voice input' : ''
  };
}

/**
 * Extracts structured lines across English, Hindi (Devanagari/Hinglish), Gujarati,
 * multi-page invoices, numbered handwritten notes, and pipe/CSV tables.
 */
export function parseInvoiceText(rawText = '', { documentType = 'kachha_bill' } = {}) {
  const safeText = isolateUntrustedDocumentText(rawText);
  const normalizedAll = normalizeIndicNumerals(rawText);
  const lines = normalizedAll
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let supplierNameRaw = 'Local Supplier';
  let invoiceNumber = '';
  let declaredTotalPaise = 0;
  let hasGstin = false;
  const parsedLines = [];

  for (const rawLine of lines) {
    // Strip page separators and leading item numbering "1. ", "2) "
    if (/^---\s*page/i.test(rawLine)) continue;
    const line = rawLine.replace(/^\d+[.)]\s+/, '').trim();
    if (!line) continue;

    if (/gstin|gst\s*no/i.test(line)) {
      hasGstin = true;
      if (/^(?:gstin|gst\s*no)/i.test(line)) continue;
    }
    if (/^(?:cgst|sgst|igst|sub\s*total|round\s*off|taxable|terms|thank|authorized|signature)/i.test(line)) continue;

    const supMatch = line.match(/^(?:supplier|vendor|from|trader|दुकान|विक्रेता|મહાજન)\s*[:\-]\s*(.+)$/i);
    if (supMatch) {
      supplierNameRaw = supMatch[1].trim();
      continue;
    }

    const invMatch = line.match(/^(?:invoice\s*no|bill\s*no|inv\s*#|बिल\s*नं|પાવતી\s*નં)\s*[:\-#]?\s*([A-Za-z0-9\/-]+)$/i);
    if (invMatch) {
      invoiceNumber = invMatch[1].trim();
      continue;
    }

    const totalMatch = line.match(/^(?:grand\s*total|net\s*total|total|कुल|કુલ)\s*[:\-₹Rs.\s]*(\d+(?:\.\d+)?)/i);
    if (totalMatch) {
      declaredTotalPaise = toPaise(Number(totalMatch[1]));
      continue;
    }

    if (/^(?:item|product|sr\.?\s*no|qty|rate|amount|particulars)/i.test(line)) continue;

    const hasUnreadable = /\?{2,}|unclear|illegible|blurred|damaged|अस्पष्ट/i.test(line);

    // Pattern 1: Delimited rows ("Kali Much Rice | 50 | kg | 75 | 3750")
    const delimParts = line.split(/[|\t,;]+/).map((p) => p.trim()).filter(Boolean);
    if (delimParts.length >= 3) {
      const name = delimParts[0];
      const qtyUnitStr = delimParts[1];
      const qtyMatch = qtyUnitStr.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${UNIT_REGEX}?`, 'i'));
      const qty = qtyMatch ? Number(qtyMatch[1]) : NaN;
      const unit = qtyMatch && qtyMatch[2] ? normalizeUnitToken(qtyMatch[2]) : normalizeUnitToken(delimParts[2]);
      const numericCols = delimParts
        .slice(2)
        .map((c) => Number(c.replace(/[₹,Rs.\s]/gi, '')))
        .filter((n) => Number.isFinite(n));

      const rateRupees = numericCols[0];
      const totalRupees = numericCols[1] ?? (Number.isFinite(qty) && Number.isFinite(rateRupees) ? qty * rateRupees : NaN);

      const needsReview =
        hasUnreadable || !name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rateRupees) || rateRupees <= 0;

      const ratePaise = Number.isFinite(rateRupees) ? toPaise(rateRupees) : 0;
      const lineTotalPaise = Number.isFinite(totalRupees) ? toPaise(totalRupees) : 0;
      const expectedTotalPaise = Number.isFinite(qty) && ratePaise > 0 ? Math.round(qty * ratePaise) : 0;
      const arithmeticMismatch = expectedTotalPaise > 0 && lineTotalPaise > 0 && Math.abs(expectedTotalPaise - lineTotalPaise) > 200;

      parsedLines.push({
        rawText: rawLine,
        extractedName: name,
        quantity: Number.isFinite(qty) ? qty : 0,
        unit,
        purchaseRatePaise: ratePaise,
        lineTotalPaise,
        confidence: needsReview || arithmeticMismatch ? 0.45 : 0.92,
        needsReview: needsReview || arithmeticMismatch,
        reviewReason: hasUnreadable
          ? 'Unreadable characters detected on bill line'
          : arithmeticMismatch
          ? `Line total mismatch: ${qty} × ₹${rateRupees} ≠ ₹${totalRupees}`
          : needsReview
          ? 'Missing or invalid quantity/rate'
          : ''
      });
      continue;
    }

    // Pattern 2: Dash/Freeform Hindi/Gujarati/English handwritten bill lines
    // e.g. "काली मूंछ चावल - 50 किलो - ₹75 = 3750" or "તુવેર દાળ 25 કિલો 130 લેખે 3250"
    const cleanFree = line
      .replace(/\s*-\s*/g, ' ')
      .replace(/(?:^|\s)(लेखे|લેખે|भाव|ke hisaab se|per)(?=\s|$)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const withUnitRe = new RegExp(`^(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s*${UNIT_REGEX}\\s*(?:@|rate|rs\\.?|₹|x)?\\s*(\\d+(?:\\.\\d+)?)?(?:\\s*(?:=|total)?\\s*(\\d+(?:\\.\\d+)?))?$`, 'i');
    const noUnitRe = new RegExp(`^(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s+(?:@|rate|rs\\.?|₹|x)?\\s*(\\d+(?:\\.\\d+)?)(?:\\s*(?:=|total)?\\s*(\\d+(?:\\.\\d+)?))?$`, 'i');
    const unitMatch = cleanFree.match(withUnitRe);
    const freeMatch = unitMatch || (() => {
      const m = cleanFree.match(noUnitRe);
      return m ? [m[0], m[1], m[2], '', m[3], m[4]] : null;
    })();

    if (freeMatch) {
      const name = freeMatch[1].trim();
      const qty = Number(freeMatch[2]);
      const unit = freeMatch[3] ? normalizeUnitToken(freeMatch[3]) : 'unit';
      const rateRupees = freeMatch[4] ? Number(freeMatch[4]) : NaN;
      const totalRupees = freeMatch[5] ? Number(freeMatch[5]) : (Number.isFinite(rateRupees) ? qty * rateRupees : NaN);

      const needsReview = hasUnreadable || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rateRupees) || rateRupees <= 0;
      const ratePaise = Number.isFinite(rateRupees) ? toPaise(rateRupees) : 0;
      const lineTotalPaise = Number.isFinite(totalRupees) ? toPaise(totalRupees) : 0;
      const expectedTotal = Math.round(qty * ratePaise);
      const mismatch = expectedTotal > 0 && lineTotalPaise > 0 && Math.abs(expectedTotal - lineTotalPaise) > 200;

      parsedLines.push({
        rawText: rawLine,
        extractedName: name,
        quantity: Number.isFinite(qty) ? qty : 0,
        unit,
        purchaseRatePaise: ratePaise,
        lineTotalPaise,
        confidence: needsReview || mismatch ? 0.45 : 0.85,
        needsReview: needsReview || mismatch,
        reviewReason: hasUnreadable
          ? 'Unreadable characters on line'
          : mismatch
          ? 'Line total does not match qty × rate'
          : needsReview
          ? 'Rate or quantity unclear; please confirm'
          : ''
      });
    } else if (line.length > 3 && !/date|phone|mobile|address|thank/i.test(line)) {
      parsedLines.push({
        rawText: rawLine,
        extractedName: line.replace(/\?/g, '').trim() || 'Unreadable Entry',
        quantity: 0,
        unit: 'unit',
        purchaseRatePaise: 0,
        lineTotalPaise: 0,
        confidence: 0.2,
        needsReview: true,
        reviewReason: 'Could not parse quantity and rate; manual confirmation required'
      });
    }
  }

  const isTaxInvoiceValidForITC = documentType === 'gst_invoice' && hasGstin;

  return {
    supplierNameRaw,
    invoiceNumber,
    declaredTotalPaise,
    isTaxInvoiceValidForITC,
    safeTextContext: safeText,
    lines: parsedLines
  };
}

function parseCsvLinesToObjects(text = '') {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ''; });
    return obj;
  });
}

function unwrapExcelCellValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    if ('result' in val) return val.result ?? '';
    if ('text' in val) return val.text ?? '';
    if (Array.isArray(val.richText)) return val.richText.map((r) => r.text).join('');
  }
  return val;
}

export async function parseSpreadsheetBuffer(buffer, fileName = '') {
  let rows = [];
  const isCsv = /\.csv$/i.test(fileName) || (!buffer.slice(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])) && /^[^,\n]+,[^,\n]+/.test(buffer.toString('utf8', 0, 200)));

  if (isCsv) {
    rows = parseCsvLinesToObjects(buffer.toString('utf8'));
  } else {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];
    if (worksheet) {
      const headers = [];
      worksheet.eachRow((row, rowNumber) => {
        const vals = [];
        for (let i = 1; i <= row.cellCount; i++) {
          vals.push(unwrapExcelCellValue(row.getCell(i).value));
        }
        if (rowNumber === 1) {
          vals.forEach((v, idx) => { headers[idx] = String(v || `col_${idx}`).trim(); });
        } else {
          const obj = {};
          headers.forEach((h, idx) => { obj[h] = vals[idx] ?? ''; });
          if (Object.values(obj).some((v) => String(v).trim() !== '')) {
            rows.push(obj);
          }
        }
      });
    }
  }

  return rows.map((r) => {
    const name = String(r.name || r.Name || r.Product || r.item || r.Item || '').trim();
    const qty = Number(r.quantity ?? r.Quantity ?? r.qty ?? r.Qty ?? 0);
    const unit = normalizeUnitToken(String(r.unit || r.Unit || 'unit'));
    const rateRupees = Number(r.rate ?? r.Rate ?? r.purchasePrice ?? r.PurchasePrice ?? 0);
    const lineTotalRupees = Number(r.total ?? r.Total ?? (qty * rateRupees));
    const mrpRupees = Number(r.mrp ?? r.MRP ?? 0);
    return {
      rawText: JSON.stringify(r),
      extractedName: name || 'Unnamed Row',
      quantity: Number.isFinite(qty) ? qty : 0,
      unit,
      purchaseRatePaise: Number.isFinite(rateRupees) ? toPaise(rateRupees) : 0,
      lineTotalPaise: Number.isFinite(lineTotalRupees) ? toPaise(lineTotalRupees) : 0,
      mrpPaise: Number.isFinite(mrpRupees) ? toPaise(mrpRupees) : 0,
      batchNumber: r.batch || r.Batch ? String(r.batch || r.Batch) : undefined,
      expiryDate: r.expiry || r.Expiry ? new Date(r.expiry || r.Expiry) : undefined,
      confidence: name && qty > 0 && rateRupees > 0 ? 0.95 : 0.4,
      needsReview: !(name && qty > 0 && rateRupees > 0),
      reviewReason: !(name && qty > 0 && rateRupees > 0) ? 'Incomplete spreadsheet row' : ''
    };
  });
}

function extractTextFromSimplePdfBuffer(buffer) {
  // Extracts readable text literals from PDF content streams when PDF contains embedded text
  const raw = buffer.toString('latin1');
  const matches = raw.match(/\(([^()]{2,200})\)/g) || [];
  return matches
    .map((m) => m.slice(1, -1).replace(/\\([()\\])/g, '$1'))
    .filter((s) => /[A-Za-z0-9]/.test(s))
    .join('\n');
}

export async function preprocessImageForOcr(buffer) {
  try {
    return await sharp(buffer)
      .rotate()
      .resize({ width: 1600, withoutEnlargement: false })
      .grayscale()
      .normalize()
      .sharpen()
      .png()
      .toBuffer();
  } catch {
    return buffer;
  }
}

export async function runImageOcr(buffer) {
  try {
    const preprocessed = await preprocessImageForOcr(buffer);
    const Tesseract = await import('tesseract.js');
    const result = await Tesseract.recognize(preprocessed, 'eng+hin');
    return result?.data?.text || '';
  } catch (err) {
    console.warn('[OCR_FALLBACK]', err.message);
    return '';
  }
}

export async function processSupplierDocument({
  documentType = 'kachha_bill',
  rawText = '',
  fileBuffer = null,
  fileName = '',
  mimeType = 'image/jpeg',
  supplierId = null,
  supplierNameRaw = '',
  invoiceNumber = '',
  invoiceDate = null,
  transportCostPaise = 0,
  structuredItems = null,
  actorId = null
}) {
  let extractedText = rawText;
  let providerUsed = getAiProviderStatus().activeEngine;

  // 1. If external multimodal AI (Gemini / OpenAI) is configured, try structured extraction first
  const aiStatus = getAiProviderStatus();
  let aiResult = null;
  if (aiStatus.externalAiActive && (!structuredItems || structuredItems.length === 0)) {
    aiResult = await extractStructuredDocumentWithAI({
      rawText: extractedText,
      imageBuffer: fileBuffer && /\.(png|jpe?g|webp)$/i.test(fileName) ? fileBuffer : null,
      mimeType,
      task: 'invoice_extraction'
    });
    if (aiResult?.parsed?.items?.length) {
      providerUsed = aiResult.providerUsed;
    }
  }

  if (!aiResult && !extractedText && fileBuffer) {
    if (/\.(xlsx|xls|csv)$/i.test(fileName)) {
      structuredItems = await parseSpreadsheetBuffer(fileBuffer, fileName);
      providerUsed = 'exceljs_deterministic_parser';
    } else if (/\.pdf$/i.test(fileName)) {
      extractedText = extractTextFromSimplePdfBuffer(fileBuffer);
      providerUsed = 'pdf_text_deterministic';
    } else if (/\.(png|jpe?g|webp)$/i.test(fileName)) {
      extractedText = await runImageOcr(fileBuffer);
      providerUsed = 'tesseract_ocr_deterministic';
    } else if (/\.txt$/i.test(fileName)) {
      extractedText = fileBuffer.toString('utf8');
      providerUsed = 'text_deterministic';
    }
  }

  let parsed = {
    supplierNameRaw: supplierNameRaw || 'Local Supplier',
    invoiceNumber: invoiceNumber || '',
    declaredTotalPaise: 0,
    isTaxInvoiceValidForITC: documentType === 'gst_invoice',
    lines: structuredItems || []
  };

  if (aiResult?.parsed?.items?.length) {
    parsed.supplierNameRaw = supplierNameRaw || aiResult.parsed.supplierName || 'Local Supplier';
    parsed.invoiceNumber = invoiceNumber || aiResult.parsed.invoiceNumber || '';
    parsed.isTaxInvoiceValidForITC = documentType === 'gst_invoice' && Boolean(aiResult.parsed.isGstInvoice);
    parsed.declaredTotalPaise = aiResult.parsed.declaredTotal ? toPaise(aiResult.parsed.declaredTotal) : 0;
    parsed.lines = aiResult.parsed.items.map((it) => ({
      rawText: JSON.stringify(it),
      extractedName: it.name || 'Unreadable Item',
      quantity: Number(it.quantity) || 0,
      unit: normalizeUnitToken(it.unit || 'unit'),
      purchaseRatePaise: it.rate ? toPaise(it.rate) : 0,
      lineTotalPaise: it.lineTotal ? toPaise(it.lineTotal) : 0,
      confidence: it.unreadable ? 0.35 : 0.9,
      needsReview: Boolean(it.unreadable || !it.quantity || !it.rate),
      reviewReason: it.unreadable ? 'Marked unreadable by vision model' : ''
    }));
  } else if (extractedText && (!structuredItems || structuredItems.length === 0)) {
    if (documentType === 'voice_voucher') {
      const voiceLine = parseVoicePurchaseCommand(extractedText);
      parsed.lines = voiceLine ? [voiceLine] : [];
    } else {
      const textParsed = parseInvoiceText(extractedText, { documentType });
      parsed = {
        ...textParsed,
        supplierNameRaw: supplierNameRaw || textParsed.supplierNameRaw,
        invoiceNumber: invoiceNumber || textParsed.invoiceNumber
      };
    }
  }

  const hashPayload = extractedText || JSON.stringify(parsed.lines);
  const documentHash = crypto.createHash('sha256').update(hashPayload).digest('hex');

  let duplicateOf = null;
  const dupByHash = await SupplierInvoice.findOne({ documentHash, status: { $ne: 'rolled_back' } });
  if (dupByHash) {
    duplicateOf = dupByHash._id;
  } else if (parsed.invoiceNumber) {
    const dupByNum = await SupplierInvoice.findOne({
      invoiceNumber: parsed.invoiceNumber,
      supplierNameRaw: parsed.supplierNameRaw,
      status: { $ne: 'rolled_back' }
    });
    if (dupByNum) duplicateOf = dupByNum._id;
  }

  let supplierDoc = supplierId ? await Supplier.findById(supplierId) : null;
  if (!supplierDoc && parsed.supplierNameRaw && parsed.supplierNameRaw !== 'Local Supplier') {
    supplierDoc = await Supplier.findOne({ name: new RegExp(`^${parsed.supplierNameRaw}$`, 'i') });
  }

  const allProducts = await Product.find({ isArchived: { $ne: true } }).lean();

  const enrichedItems = parsed.lines.map((line) => {
    const nameLower = String(line.extractedName || '').toLowerCase();
    const policy = validateAllowedProduct({ name: line.extractedName });
    if (!policy.valid) {
      return {
        ...line,
        isProhibited: true,
        prohibitedReason: policy.reason,
        needsReview: true,
        reviewReason: policy.reason,
        approved: false
      };
    }

    const matched = allProducts.find((p) => {
      const pName = p.name.toLowerCase();
      if (pName === nameLower || pName.includes(nameLower) || nameLower.includes(pName.split('-')[0].trim())) {
        return true;
      }
      return (p.localNames || []).some((ln) => nameLower.includes(ln.toLowerCase()) || ln.toLowerCase().includes(nameLower));
    });

    const catInfo = categorizeProduct({ name: line.extractedName });
    let baseUnitQty = 0;
    try {
      const conv = toBaseUnitQuantity(line.quantity || 0, line.unit || 'unit');
      baseUnitQty = conv.baseQty;
    } catch {
      baseUnitQty = 0;
    }

    const needsReview =
      Boolean(line.needsReview) || Boolean(duplicateOf) || catInfo.needsConfirmation || baseUnitQty <= 0;

    return {
      rawText: line.rawText,
      extractedName: line.extractedName,
      matchedProduct: matched?._id || undefined,
      suggestedCategory: matched?.category || catInfo.category,
      suggestedSubcategory: matched?.subcategory || catInfo.subcategory,
      isNewProduct: !matched,
      isProhibited: false,
      quantity: line.quantity || 0,
      unit: line.unit || 'unit',
      baseUnitQty,
      purchaseRatePaise: line.purchaseRatePaise || 0,
      discountPaise: line.discountPaise || 0,
      taxPaise: line.taxPaise || 0,
      lineTotalPaise: line.lineTotalPaise || 0,
      mrpPaise: line.mrpPaise || 0,
      batchNumber: line.batchNumber,
      expiryDate: line.expiryDate,
      confidence: matched ? Math.min(line.confidence || 0.9, 0.95) : Math.min(line.confidence || 0.75, catInfo.confidence),
      needsReview,
      reviewReason: duplicateOf
        ? 'Potential duplicate invoice detected'
        : line.reviewReason || (catInfo.needsConfirmation ? 'Please confirm suggested category' : ''),
      approved: !needsReview
    };
  });

  const computedSubtotalPaise = enrichedItems.reduce((s, it) => s + (it.lineTotalPaise || 0), 0);
  const taxTotalPaise = enrichedItems.reduce((s, it) => s + (it.taxPaise || 0), 0);
  const computedTotalPaise = computedSubtotalPaise + taxTotalPaise + (transportCostPaise || 0);
  const declaredTotalPaise = parsed.declaredTotalPaise || computedTotalPaise;
  const totalMismatchPaise = Math.abs(declaredTotalPaise - computedTotalPaise);

  const invoice = await SupplierInvoice.create({
    supplier: supplierDoc?._id || undefined,
    supplierNameRaw: parsed.supplierNameRaw,
    documentType,
    isTaxInvoiceValidForITC: parsed.isTaxInvoiceValidForITC,
    invoiceNumber: parsed.invoiceNumber || `BILL-${Date.now().toString(36).toUpperCase()}`,
    invoiceDate: invoiceDate || new Date(),
    documentHash,
    originalFileName: fileName,
    aiProviderUsed: providerUsed,
    rawExtractedText: extractedText,
    items: enrichedItems,
    declaredSubtotalPaise: computedSubtotalPaise,
    computedSubtotalPaise,
    taxTotalPaise,
    transportCostPaise,
    declaredTotalPaise,
    computedTotalPaise,
    totalMismatchPaise,
    status: 'pending_review',
    duplicateOf: duplicateOf || undefined,
    processedBy: actorId || undefined
  });

  await AiProcessingJob.create({
    jobType: documentType === 'voice_voucher' ? 'voice_purchase' : 'invoice_scan',
    status: enrichedItems.some((i) => i.needsReview) ? 'needs_review' : 'completed',
    provider: providerUsed,
    inputSummary: `${documentType} (${enrichedItems.length} lines)`,
    outputSummary: { invoiceId: invoice._id, duplicateDetected: Boolean(duplicateOf), providerUsed },
    confidence: enrichedItems.length
      ? Number((enrichedItems.reduce((s, i) => s + (i.confidence || 0), 0) / enrichedItems.length).toFixed(2))
      : 0,
    createdBy: actorId || undefined
  });

  const settings = await StoreSettings.getSingleton();
  const canAutoApply =
    settings.autoPilotConfig?.autoUpdateStock === true &&
    !duplicateOf &&
    totalMismatchPaise <= 200 &&
    enrichedItems.length > 0 &&
    enrichedItems.every((i) => !i.needsReview && !i.isProhibited && i.matchedProduct);

  if (canAutoApply) {
    return await applyInvoiceToInventory(invoice._id, {
      actorId,
      applyPricing: settings.autoPilotConfig?.autoCalculateSellingPrice !== false
    });
  }

  return invoice;
}

export async function applyInvoiceToInventory(invoiceId, {
  lineOverrides = {},
  createMissingProducts = true,
  applyPricing = true,
  allowDuplicateOverride = false,
  actorId = null
} = {}) {
  const invoice = await SupplierInvoice.findById(invoiceId);
  if (!invoice) throw Object.assign(new Error('Invoice not found'), { statusCode: 404 });
  if (invoice.status === 'approved_applied') {
    throw Object.assign(new Error('Invoice has already been applied to inventory (duplicate stock increase prevented)'), { statusCode: 400 });
  }
  if (invoice.duplicateOf && !allowDuplicateOverride) {
    throw Object.assign(new Error('Duplicate invoice blocked from increasing stock twice'), { statusCode: 409 });
  }

  const appliedMovements = [];
  const appliedPriceHistories = [];

  for (const line of invoice.items) {
    const override = lineOverrides[line._id?.toString()] || {};
    const qty = override.quantity !== undefined ? Number(override.quantity) : line.quantity;
    const unit = override.unit || line.unit || 'unit';
    const ratePaise = override.purchaseRatePaise !== undefined ? Number(override.purchaseRatePaise) : line.purchaseRatePaise;
    const itemName = override.extractedName || line.extractedName;
    const category = override.category || line.suggestedCategory || 'Grocery & Staples';
    const subcategory = override.subcategory || line.suggestedSubcategory || 'Rice & Grains';

    if (override.skip || qty <= 0 || ratePaise <= 0) continue;

    const policy = validateAllowedProduct({ name: itemName, category, subcategory });
    if (!policy.valid) {
      line.isProhibited = true;
      line.prohibitedReason = policy.reason;
      line.approved = false;
      continue;
    }

    const conv = toBaseUnitQuantity(qty, unit);
    line.quantity = qty;
    line.unit = unit;
    line.baseUnitQty = conv.baseQty;
    line.purchaseRatePaise = ratePaise;

    let productId = override.matchedProduct || line.matchedProduct;

    if (!productId && createMissingProducts) {
      const refQty = conv.baseUnit === 'unit' ? 1 : 1000;
      const costPerRef = conv.baseUnit === 'unit'
        ? ratePaise
        : unit === 'g' || unit === 'ml'
        ? Math.round(ratePaise * 1000)
        : ratePaise;
      const initialSelling = Math.round((costPerRef * 1.12) / 100) * 100;

      const created = await Product.create({
        name: itemName,
        description: `${itemName} sourced from ${invoice.supplierNameRaw}`,
        category,
        subcategory,
        image: '/images/kirana-default.svg',
        baseUnit: conv.baseUnit,
        baseInventoryQty: 0,
        isLoose: conv.baseUnit !== 'unit',
        mrpPaise: line.mrpPaise || Math.round(initialSelling * 1.1),
        sellingPricePaise: initialSelling,
        purchaseCostPaise: costPerRef,
        costReferenceBaseQty: refQty,
        catalogSource: 'invoice',
        isPublished: true
      });
      productId = created._id;
      line.matchedProduct = productId;
      line.isNewProduct = true;
    }

    if (!productId) continue;

    const costRefQty = conv.baseUnit === 'unit' ? 1 : 1000;
    const costPerRef = conv.baseUnit === 'unit'
      ? ratePaise
      : unit === 'g' || unit === 'ml'
      ? Math.round(ratePaise * 1000)
      : ratePaise;

    const { movement } = await addPurchaseStock({
      productId,
      baseQty: conv.baseQty,
      purchaseCostPaisePerRef: costPerRef,
      costReferenceBaseQty: costRefQty,
      batchNumber: line.batchNumber,
      expiryDate: line.expiryDate,
      supplierId: invoice.supplier,
      invoiceId: invoice._id,
      performedBy: actorId,
      note: `Invoice ${invoice.invoiceNumber}`
    });

    appliedMovements.push(movement._id);
    line.approved = true;
    line.needsReview = false;

    if (applyPricing) {
      const priceRes = await evaluateAndApplyPricing({
        productId,
        newPurchaseCostPaise: costPerRef,
        costReferenceBaseQty: costRefQty,
        reason: 'invoice_auto',
        invoiceId: invoice._id,
        actorId
      });
      if (priceRes.history) appliedPriceHistories.push(priceRes.history._id);
    }
  }

  invoice.appliedMovementIds = appliedMovements;
  invoice.appliedPriceHistoryIds = appliedPriceHistories;
  invoice.status = 'approved_applied';
  invoice.appliedAt = new Date();
  await invoice.save();
  return invoice;
}

export async function rollbackInvoiceApplication(invoiceId, actorId = null) {
  const invoice = await SupplierInvoice.findById(invoiceId);
  if (!invoice) throw Object.assign(new Error('Invoice not found'), { statusCode: 404 });
  if (invoice.status !== 'approved_applied') {
    throw Object.assign(new Error('Only applied invoices can be rolled back'), { statusCode: 400 });
  }

  const movements = await StockMovement.find({ _id: { $in: invoice.appliedMovementIds || [] } });
  for (const mv of movements) {
    const updated = await Product.findByIdAndUpdate(
      mv.product,
      { $inc: { baseInventoryQty: -mv.deltaBaseQty } },
      { new: true }
    );
    if (updated) {
      await StockMovement.create({
        product: updated._id,
        type: 'rollback',
        deltaBaseQty: -mv.deltaBaseQty,
        previousBaseQty: updated.baseInventoryQty + mv.deltaBaseQty,
        newBaseQty: updated.baseInventoryQty,
        referenceType: 'SupplierInvoice',
        referenceId: invoice._id,
        note: `Rollback of invoice ${invoice.invoiceNumber}`,
        performedBy: actorId
      });
    }
  }

  for (const phId of invoice.appliedPriceHistoryIds || []) {
    try { await rollbackPriceChange(phId, actorId); } catch {}
  }

  invoice.status = 'rolled_back';
  invoice.rolledBackAt = new Date();
  await invoice.save();
  return invoice;
}
