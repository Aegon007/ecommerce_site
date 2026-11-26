const { createHash } = require('node:crypto');
const sharp = require('sharp');
const { queryOne, run } = require('./db');
const { HttpError, assert } = require('./commerce');

const WIDTH = 1000;
const HEIGHT = 800;
// Leave room for base64 and the product fields under a 1 MB proxy body limit.
const MAX_IMAGE_BYTES = 700 * 1024;
const MAX_ENCODED_LENGTH = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const PRODUCT_BODY_LIMIT = MAX_ENCODED_LENGTH + 64 * 1024;
const IMAGE_PATH = /^\/product-images\/([a-f0-9]{64})\.webp$/;
const PLACEHOLDER = '/images/product-placeholder.svg';

async function prepareProductImage(encoded, { width = WIDTH, height = HEIGHT, format = 'jpeg' } = {}) {
  assert(typeof encoded === 'string', 'Choose a valid product image');
  assert(encoded.length <= MAX_ENCODED_LENGTH, 'Cropped image must be at most 700 KB', 413);
  const input = Buffer.from(encoded, 'base64');
  assert(input.length <= MAX_IMAGE_BYTES, 'Cropped image must be at most 700 KB', 413);
  const expectedSignature = format === 'png' ? Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]) : Buffer.from([255, 216, 255]);
  assert(input.subarray(0, expectedSignature.length).equals(expectedSignature) && input.toString('base64') === encoded,
    `Cropped image must be a valid ${format.toUpperCase()}`);

  let content;
  try {
    const image = sharp(input, { limitInputPixels: width * height, failOn: 'warning' });
    const metadata = await image.metadata();
    assert(metadata.format === format && metadata.width === width && metadata.height === height &&
      (!metadata.orientation || metadata.orientation === 1) && (metadata.pages || 1) === 1,
      `Crop the image to ${width} × ${height} pixels in the image editor`);
    // Decode the file and write a new image without embedded metadata.
    content = await image.webp({ quality: 84, lossless: format === 'png' }).toBuffer();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, `Cropped image must be a valid ${width} × ${height} ${format.toUpperCase()}`);
  }
  const hash = createHash('sha256').update(content).digest('hex');
  return { hash, content, url: `/product-images/${hash}.webp` };
}

function saveProductImage(url, image) {
  if (image) {
    run('INSERT INTO product_images (hash, content) VALUES (?, ?) ON CONFLICT(hash) DO NOTHING', [image.hash, image.content]);
  } else if (url?.startsWith('/product-images/')) {
    const hash = url.match(IMAGE_PATH)?.[1];
    assert(hash && queryOne('SELECT 1 FROM product_images WHERE hash = ?', [hash]), 'Product image does not exist');
  }
}

function releaseProductImage(url) {
  const hash = url.match(IMAGE_PATH)?.[1];
  if (!hash) return;
  // Order receipts and galleries can still display an image after a cover is replaced.
  run(`DELETE FROM product_images WHERE hash = ?
    AND NOT EXISTS (SELECT 1 FROM products WHERE image_url = ? OR instr(gallery_json, ?) > 0)
    AND NOT EXISTS (SELECT 1 FROM orders WHERE instr(items_json, ?) > 0)
    AND NOT EXISTS (SELECT 1 FROM site_settings WHERE instr(settings_json, ?) > 0)`, [hash, url, url, url, url]);
}

module.exports = { PRODUCT_BODY_LIMIT, IMAGE_PATH, PLACEHOLDER, prepareProductImage, saveProductImage, releaseProductImage };
