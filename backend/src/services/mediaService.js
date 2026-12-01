import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_ROOT = path.resolve(__dirname, '../../public/uploads/products');

const ALLOWED_IMAGE_FORMATS = new Set(['jpeg', 'jpg', 'png', 'webp', 'tiff', 'avif', 'gif']);

/**
 * Validates raw file magic bytes using Sharp metadata, strips EXIF telemetry,
 * resizes to responsive mobile/desktop WebP variants, and persists locally.
 * Rejects spoofed executables or invalid buffers.
 */
export async function processAndStoreProductImage(buffer, { maxDim = 800, thumbDim = 320, cropSquare = false } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const err = new Error('Empty image buffer provided');
    err.statusCode = 400;
    throw err;
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { failOn: 'error' }).metadata();
  } catch {
    const err = new Error('Invalid or corrupted image file');
    err.statusCode = 400;
    throw err;
  }

  if (!metadata?.format || !ALLOWED_IMAGE_FORMATS.has(metadata.format.toLowerCase())) {
    const err = new Error(`Unsupported image format "${metadata?.format || 'unknown'}". Use JPG, PNG, or WebP.`);
    err.statusCode = 400;
    throw err;
  }

  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const id = crypto.randomUUID();
  const mainName = `${id}.webp`;
  const thumbName = `${id}-thumb.webp`;

  const resizeMainOpts = cropSquare
    ? { width: maxDim, height: maxDim, fit: 'cover', position: 'centre' }
    : { width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true };

  const mainBuffer = await sharp(buffer)
    .rotate()
    .resize(resizeMainOpts)
    .webp({ quality: 80, effort: 4 })
    .toBuffer();

  const thumbBuffer = await sharp(buffer)
    .rotate()
    .resize({ width: thumbDim, height: thumbDim, fit: 'cover', position: 'centre' })
    .webp({ quality: 72, effort: 4 })
    .toBuffer();

  await Promise.all([
    fs.writeFile(path.join(UPLOAD_ROOT, mainName), mainBuffer),
    fs.writeFile(path.join(UPLOAD_ROOT, thumbName), thumbBuffer)
  ]);

  const outMeta = await sharp(mainBuffer).metadata();
  const savingsPercent = buffer.length > 0
    ? Math.max(0, Math.round(((buffer.length - mainBuffer.length) / buffer.length) * 100))
    : 0;

  return {
    url: `/uploads/products/${mainName}`,
    thumbUrl: `/uploads/products/${thumbName}`,
    format: 'webp',
    width: outMeta.width || maxDim,
    height: outMeta.height || maxDim,
    originalSizeBytes: buffer.length,
    sizeBytes: mainBuffer.length,
    savingsPercent,
    storageProvider: process.env.STORAGE_PROVIDER || 'local'
  };
}

export function getDefaultCategoryIllustration(category = '', subcategory = '') {
  const s = `${category} ${subcategory}`.toLowerCase();
  if (/rice|chawal|basmati|sona|kali|kolam/.test(s)) return '/images/rice.svg';
  if (/atta|wheat|flour|besan|maida|suji|poha|millet/.test(s)) return '/images/atta.svg';
  if (/dal|pulse|chana|rajma|moong|masoor|urad|toor|arhar/.test(s)) return '/images/dal.svg';
  if (/oil|tel|mustard|sunflower|soybean|groundnut/.test(s)) return '/images/oil.svg';
  if (/spice|masala|turmeric|haldi|mirch|jeera|salt|sugar|jaggery|sabudana/.test(s)) return '/images/spices.svg';
  if (/tea|coffee|chai/.test(s)) return '/images/tea.svg';
  if (/namkeen|chip|snack|biscuit/.test(s)) return '/images/namkeen.svg';
  if (/noodle|pasta|vermicelli|pickle|sauce/.test(s)) return '/images/noodles.svg';
  if (/dry fruit|nut|seed|almond|cashew|raisin/.test(s)) return '/images/dryfruits.svg';
  if (/pooja|agarbatti|kapoor|wick|diya/.test(s)) return '/images/pooja.svg';
  if (/soap|shampoo|toothpaste|detergent|clean|tissue|garbage|hygiene/.test(s)) return '/images/household.svg';
  return '/images/kirana-default.svg';
}
