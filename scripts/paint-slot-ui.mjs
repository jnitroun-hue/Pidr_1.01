import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const root = path.join(process.cwd(), 'public', 'img', 'slots');
const out = path.join(root, 'ui');

function cover(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function contain(ctx, img, x, y, w, h) {
  const scale = Math.min(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function disc(size, colors) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const r = size / 2;
  const glow = ctx.createRadialGradient(r * 0.72, r * 0.42, size * 0.04, r, r, r);
  glow.addColorStop(0, colors[0]);
  glow.addColorStop(0.42, colors[1]);
  glow.addColorStop(0.78, colors[2]);
  glow.addColorStop(1, colors[3]);
  ctx.beginPath();
  ctx.arc(r, r, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.lineWidth = Math.max(6, size * 0.045);
  ctx.strokeStyle = colors[4];
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r, r, r * 0.78, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, size * 0.018);
  ctx.strokeStyle = colors[5];
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(r, r * 0.42, r * 0.46, r * 0.16, 0, Math.PI, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(2, size * 0.02);
  ctx.stroke();
  return { canvas, ctx, r };
}

function arrow(ctx, r, color) {
  ctx.save();
  ctx.translate(r, r);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.28, 0);
  ctx.lineTo(-r * 0.34, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, -r * 0.28);
  ctx.lineTo(-r * 0.4, 0);
  ctx.lineTo(-r * 0.08, r * 0.28);
  ctx.stroke();
  ctx.restore();
}

function bar(colors) {
  const w = 1280;
  const h = 160;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const y = 28;
  const bh = 104;
  const grad = ctx.createLinearGradient(0, y, 0, y + bh);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.5, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  round(ctx, 8, y, w - 16, bh, 52);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  round(ctx, 28, y + 18, w - 56, bh - 36, 36);
  ctx.fill();
  return canvas;
}

function fillStrip(colors) {
  const canvas = createCanvas(64, 80);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 80);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.45, colors[1]);
  grad.addColorStop(1, colors[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 80);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, 8, 64, 10);
  return canvas;
}

function round(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadScreen(file, bgName, heroName, logoName, tint, logoBox, roundLogo = false) {
  const canvas = createCanvas(1280, 720);
  const ctx = canvas.getContext('2d');
  const [bg, hero, logo] = await Promise.all([
    loadImage(path.join(root, bgName)),
    loadImage(path.join(root, heroName)),
    loadImage(path.join(root, logoName)),
  ]);
  cover(ctx, bg, 1280, 720);
  const shade = ctx.createLinearGradient(0, 0, 0, 720);
  shade.addColorStop(0, 'rgba(0,0,0,0.25)');
  shade.addColorStop(0.45, 'rgba(0,0,0,0.05)');
  shade.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 1280, 720);
  contain(ctx, hero, 700, 40, 540, 560);
  const [lx, ly, lw, lh] = logoBox;
  if (roundLogo) {
    const cx = lx + lw / 2;
    const cy = ly + lh / 2;
    const rad = Math.min(lw, lh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();
    contain(ctx, logo, lx, ly, lw, lh);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 4, 0, Math.PI * 2);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f0abfc';
    ctx.stroke();
  } else {
    contain(ctx, logo, lx, ly, lw, lh);
  }
  await writeFile(path.join(out, file), canvas.toBuffer('image/jpeg', 90));
}

const GOLD = ['#fff6d0', '#f5c518', '#b45309', '#3a2208', '#fde68a', 'rgba(255,244,196,0.8)'];
const NEON = ['#fae8ff', '#e879f9', '#6d28d9', '#120818', '#67e8f9', 'rgba(250,232,255,0.75)'];

async function main() {
  await mkdir(out, { recursive: true });
  await loadScreen('must-load.jpg', 'bg-golden.jpg', 'hero-golden.png', 'logo-golden.jpg', 'rgba(58, 28, 8, 0.18)', [70, 28, 620, 170]);
  await loadScreen('dj-load.jpg', 'bg-dj.jpg', 'hero-dj.png', 'logo-dj.jpg', 'rgba(40, 8, 48, 0.22)', [64, 36, 220, 220], true);

  const mustExit = disc(256, GOLD);
  arrow(mustExit.ctx, mustExit.r, '#3a2208');
  const djExit = disc(256, NEON);
  arrow(djExit.ctx, djExit.r, '#f5d0fe');
  const mustSpin = disc(512, GOLD);
  const djSpin = disc(512, NEON);
  const mustBuy = disc(512, GOLD);
  const djBuy = disc(512, NEON);
  const mustChip = disc(160, GOLD);
  const djChip = disc(160, NEON);

  await writeFile(path.join(out, 'must-exit.png'), mustExit.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-exit.png'), djExit.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'must-spin.png'), mustSpin.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-spin.png'), djSpin.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'must-buy.png'), mustBuy.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-buy.png'), djBuy.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'must-chip.png'), mustChip.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-chip.png'), djChip.canvas.toBuffer('image/png'));
  await writeFile(path.join(out, 'must-bar.png'), bar(['#fff1c2', '#d4a017', '#6b3a0a']).toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-bar.png'), bar(['#f5d0fe', '#c026d3', '#312e81']).toBuffer('image/png'));
  await writeFile(path.join(out, 'must-fill.png'), fillStrip(['#fff7d6', '#f5c518', '#b45309']).toBuffer('image/png'));
  await writeFile(path.join(out, 'dj-fill.png'), fillStrip(['#fdf4ff', '#e879f9', '#22d3ee']).toBuffer('image/png'));
  console.log('ui painted');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
