import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const publicDir = join(root, 'src', 'public');

const sizes = [16, 32, 48, 128];

async function generate() {
  for (const size of sizes) {
    const svgPath = join(publicDir, `icon-${size}.svg`);
    const pngPath = join(publicDir, `icon-${size}.png`);
    const svg = readFileSync(svgPath);
    await sharp(svg).resize(size, size).png().toFile(pngPath);
    console.log(`Generated icon-${size}.png`);
  }
  console.log('Done');
}

generate().catch(console.error);
