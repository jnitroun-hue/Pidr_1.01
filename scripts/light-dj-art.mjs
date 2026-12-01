import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(process.cwd(), 'public', 'img', 'slots');
const out = path.join(root, 'clear');

function lift(data, gamma, add, gain) {
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c += 1) {
      let v = d[i + c] / 255;
      v = Math.pow(v, gamma) * gain + add;
      d[i + c] = Math.max(0, Math.min(255, Math.round(v * 255)));
    }
  }
}

function relightDark(data) {
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const max = Math.max(d[i], d[i + 1], d[i + 2]);
    if (max >= 96) continue;
    const t = 1 - max / 96;
    d[i] = Math.round(d[i] * (1 - t) + 118 * t);
    d[i + 1] = Math.round(d[i + 1] * (1 - t) + 58 * t);
    d[i + 2] = Math.round(d[i + 2] * (1 - t) + 188 * t);
  }
}

function punchNeon(data) {
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max < 36) continue;
    const sat = max === 0 ? 0 : (max - min) / max;
    if (sat < 0.28 || max < 70) continue;
    d[i] = Math.min(255, Math.round(r * 1.18));
    d[i + 1] = Math.min(255, Math.round(g * 1.12));
    d[i + 2] = Math.min(255, Math.round(b * 1.18));
  }
}

async function brightStage() {
  const img = await loadImage(path.join(root, 'bg-dj.jpg'));
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const base = ctx.getImageData(0, 0, canvas.width, canvas.height);
  lift(base, 0.62, 0.08, 1.18);
  ctx.putImageData(base, 0, 0);
  const wash = ctx.createRadialGradient(canvas.width * 0.5, canvas.height * 0.42, 80, canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.48);
  wash.addColorStop(0, 'rgba(120, 40, 180, 0.28)');
  wash.addColorStop(0.45, 'rgba(40, 10, 80, 0.12)');
  wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const floor = ctx.createLinearGradient(0, canvas.height * 0.55, 0, canvas.height);
  floor.addColorStop(0, 'rgba(255, 80, 180, 0)');
  floor.addColorStop(1, 'rgba(40, 180, 220, 0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await writeFile(path.join(out, 'bg-dj.jpg'), canvas.toBuffer('image/jpeg', 88));
}

function openBackdrop(data) {
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    if (max > 150 || sat > 0.42) {
      d[i] = Math.min(255, Math.round(r * 1.08 + 8));
      d[i + 1] = Math.min(255, Math.round(g * 1.06 + 6));
      d[i + 2] = Math.min(255, Math.round(b * 1.08 + 10));
      continue;
    }
    const t = 1 - Math.min(1, max / 150);
    d[i] = Math.round(r * (1 - t) + 126 * t);
    d[i + 1] = Math.round(g * (1 - t) + 78 * t);
    d[i + 2] = Math.round(b * (1 - t) + 188 * t);
  }
}

async function brightSymbol(name) {
  const img = await loadImage(path.join(root, name));
  const size = 640;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size);
  openBackdrop(pixels);
  ctx.putImageData(pixels, 0, 0);
  await writeFile(path.join(out, name), canvas.toBuffer('image/jpeg', 90));
}

const symbols = [
  'sym-phones.jpg',
  'sym-mic.jpg',
  'sym-vinyl.jpg',
  'sym-mixer.jpg',
  'sym-speaker.jpg',
  'sym-wild-dj.jpg',
  'sym-bomb-dj.jpg',
  'sym-way-left-dj.jpg',
  'sym-way-right-dj.jpg',
  'sym-nudge-dj.jpg',
  'scatter-dj.jpg',
];

await mkdir(out, { recursive: true });
await brightStage();
for (const name of symbols) await brightSymbol(name);
console.log('lit', symbols.length + 1);
