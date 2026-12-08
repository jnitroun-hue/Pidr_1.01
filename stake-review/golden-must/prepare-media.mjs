import sharp from 'sharp';
import path from 'node:path';

const source = path.join(import.meta.dirname, 'media-source');
const target = path.join(import.meta.dirname, 'for-review');
// Export generated masters to exact upload ratios; no creative retouching.
for (const [input, output, width, height] of [
  ['tile.png', 'tile-3x4.jpg', 900, 1200],
  ['cover-clean.png', 'cover-16x9.jpg', 1600, 900],
  ['cover.png', 'promo-cover-16x9.jpg', 1600, 900],
  ['icon.png', 'icon-512.png', 512, 512],
]) {
  await sharp(path.join(source, input)).resize(width, height, { fit: 'cover' })
    .toFile(path.join(target, output));
  console.log(output, width, height);
}
