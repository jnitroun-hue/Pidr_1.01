import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { createZstdCompress } from 'node:zlib';
import path from 'node:path';
import { once } from 'node:events';
import { roundFromBook } from '../src/lib/slots/book';
import { getSlotGame } from '../src/lib/slots/games';
import { BET_MODES, bookOf, modeCost, playSeeded, type BetMode } from '../src/lib/slots/release';

const gameId = process.argv[2] || 'golden-must';
const spins = Number(process.argv[3] || 100000);
const found = getSlotGame(gameId);
if (!found) {
  console.error(`Нет игры ${gameId}`);
  process.exit(1);
}
const game = found;

const outDir = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'math');
const target = 0.965;
const band = { min: 0.96, max: 0.967 };

function meanOf(payouts: Float64Array, weights: Float64Array): number {
  let wagered = 0;
  let paid = 0;
  for (let index = 0; index < payouts.length; index += 1) {
    wagered += weights[index];
    paid += weights[index] * payouts[index];
  }
  return paid / wagered;
}

function statsOf(payouts: Float64Array, weights: Float64Array, cost: number) {
  const mean = meanOf(payouts, weights);
  let wagered = 0;
  let square = 0;
  let hits = 0;
  let max = 0;
  for (let index = 0; index < payouts.length; index += 1) {
    const weight = weights[index];
    const payout = payouts[index];
    wagered += weight;
    square += weight * payout * payout;
    if (payout > 0) hits += weight;
    if (payout > max) max = payout;
  }
  const variance = Math.max(0, square / wagered - mean * mean);
  return { rtp: mean / cost, hitRate: hits / wagered, stdevX: Math.sqrt(variance), maxWinX: max };
}

/** Веса целые. Наклон alpha * выплата двигает RTP, ни один раунд не выкидывается. */
function optimize(payouts: Float64Array, cost: number): Float64Array {
  let peak = 1;
  for (let index = 0; index < payouts.length; index += 1) if (payouts[index] > peak) peak = payouts[index];
  const tilt = (beta: number) => {
    let wagered = 0;
    let paid = 0;
    for (let index = 0; index < payouts.length; index += 1) {
      const weight = Math.exp(Math.max(-40, Math.min(40, beta * payouts[index] / peak)));
      wagered += weight;
      paid += weight * payouts[index];
    }
    return paid / wagered / cost;
  };
  let low = -1;
  let high = 1;
  for (let step = 0; step < 24 && tilt(low) > target; step += 1) low *= 2;
  for (let step = 0; step < 24 && tilt(high) < target; step += 1) high *= 2;
  for (let step = 0; step < 56; step += 1) {
    const mid = (low + high) / 2;
    if (tilt(mid) < target) low = mid;
    else high = mid;
  }
  const beta = (low + high) / 2;
  const raw = new Float64Array(payouts.length);
  for (let index = 0; index < payouts.length; index += 1) {
    raw[index] = Math.exp(Math.max(-40, Math.min(40, beta * payouts[index] / peak)));
  }
  const order = Array.from(raw).sort((left, right) => left - right);
  const median = order[Math.floor(order.length / 2)] || 1;
  const weights = new Float64Array(payouts.length);
  for (let index = 0; index < payouts.length; index += 1) {
    const ratio = Math.min(1e6, Math.max(1e-6, raw[index] / median));
    weights[index] = Math.max(1, Math.round(ratio * 1000));
  }
  return weights;
}

async function writeLines(file: string, lines: Iterable<string> | AsyncIterable<string>) {
  const stream = createWriteStream(file);
  for await (const line of lines as AsyncIterable<string>) {
    if (!stream.write(`${line}\n`)) await once(stream, 'drain');
  }
  stream.end();
  await once(stream, 'finish');
}

async function main() {
const published: {
  name: string;
  cost: number;
  rtp: number;
  maxWinX: number;
  hitRate: number;
  stdevX: number;
  spins: number;
}[] = [];

await mkdir(outDir, { recursive: true });

const check = playSeeded(game, 100, 'base', 7);
const checkBook = bookOf(game, check, 100, 0);
const restored = roundFromBook(game, checkBook.events, 100);
if (Math.abs(restored.totalWin - check.totalWin) > 0.01) {
  console.error(`Книга не сходится: ${restored.totalWin} против ${check.totalWin}`);
  process.exit(1);
}

for (const mode of BET_MODES) {
  const cost = modeCost(mode);
  const count = spins;
  console.log(`\n${mode}: ${count} раундов`);
  const payouts = new Float64Array(count);
  const jsonl = path.join(outDir, `books_${mode}.jsonl`);
  const stream = createWriteStream(jsonl);
  for (let index = 0; index < count; index += 1) {
    const round = playSeeded(game, 100, mode, 1000 + index * 9973 + mode.length * 104729);
    const book = bookOf(game, round, 100, index);
    payouts[index] = book.payoutMultiplier / 100;
    if (!stream.write(`${JSON.stringify(book)}\n`)) await once(stream, 'drain');
    if ((index + 1) % 5000 === 0) console.log(`  ${index + 1}`);
  }
  stream.end();
  await once(stream, 'finish');

  const weights = optimize(payouts, cost);
  const stat = statsOf(payouts, weights, cost);
  if (stat.rtp < band.min || stat.rtp > band.max) {
    const flat = new Float64Array(payouts.length);
    flat.fill(1);
    const plain = statsOf(payouts, flat, cost);
    console.error(`${mode} остался вне полосы: ${(stat.rtp * 100).toFixed(3)}% (без весов ${(plain.rtp * 100).toFixed(2)}%)`);
    process.exit(1);
  }
  if (cost === 1 && stat.stdevX < 0.6) {
    console.error(`${mode}: стандартное отклонение ${stat.stdevX.toFixed(3)} ниже 0.6`);
    process.exit(1);
  }
  const csv = path.join(outDir, `lookUpTable_${mode}.csv`);
  await writeLines(csv, (function* rows() {
    for (let index = 0; index < count; index += 1) {
      yield `${index},${weights[index]},${Math.round(payouts[index] * 100)}`;
    }
  })());
  published.push({
    name: mode,
    cost,
    rtp: Number(stat.rtp.toFixed(6)),
    maxWinX: Number(stat.maxWinX.toFixed(2)),
    hitRate: Number(stat.hitRate.toFixed(6)),
    stdevX: Number(stat.stdevX.toFixed(4)),
    spins: count,
  });
  console.log(`  RTP ${(stat.rtp * 100).toFixed(3)}%  hit ${(stat.hitRate * 100).toFixed(1)}%  max x${stat.maxWinX.toFixed(0)}  sd ${stat.stdevX.toFixed(2)}`);
}

for (const mode of BET_MODES) {
  const jsonl = path.join(outDir, `books_${mode}.jsonl`);
  const zst = path.join(outDir, `books_${mode}.jsonl.zst`);
  await pipeline(
    createReadStream(jsonl),
    createZstdCompress(),
    createWriteStream(zst),
  );
}

const index = {
  game: game.id,
  modes: published.map((mode) => ({
    name: mode.name,
    cost: mode.cost,
    rtp: mode.rtp,
    maxWin: mode.maxWinX,
    events: `books_${mode.name}.jsonl.zst`,
    weights: `lookUpTable_${mode.name}.csv`,
  })),
};
await writeFile(path.join(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);

const rulesPath = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'rules.en.md');
try {
  let rules = await readFile(rulesPath, 'utf8');
  for (const mode of published) {
    const rtp = `${(mode.rtp * 100).toFixed(2)}%`;
    const cap = `x${mode.maxWinX}`;
    const row = new RegExp(
      `\\| ${mode.name === 'feature' ? 'Feature' : mode.name === 'super' ? 'Super feature' : mode.name === 'ante' ? 'Ante' : 'Base'} \\| [^|]+\\| [^|]+\\| [^|]+\\| [^|]+\\|`,
      'i',
    );
    rules = rules.replace(row, (line) => line.replace(/\| not published \|$/, `| ${rtp} |`).replace(/to be taken from the book|same cap as the book/g, cap));
  }
  rules = rules.replace(/Do not print x15000.*\n/, `Published max win per mode is taken from the finished books (round cap x${game.maxWinMultiplier}).\n`);
  await writeFile(rulesPath, rules);
} catch {
  /* rules draft optional */
}

const publishedFile = path.join(process.cwd(), 'src', 'lib', 'slots', 'published.ts');
const existing = await readFile(publishedFile, 'utf8').catch(() => '');
const priorMatch = existing.match(/export const PUBLISHED: Record<string, PublishedMode\[\] \| undefined> = (\{[\s\S]*\});\s*$/);
let prior: Record<string, unknown> = {};
if (priorMatch) {
  try { prior = JSON.parse(priorMatch[1]); } catch { prior = {}; }
}
prior[game.id] = published;
const body = `export type PublishedMode = {
  name: string;
  cost: number;
  rtp: number;
  maxWinX: number;
  hitRate: number;
  stdevX: number;
  spins: number;
};

/** Записано scripts/stake-publish.ts. RTP — от весов lookup, не от равных весов симуляции. */
export const PUBLISHED: Record<string, PublishedMode[] | undefined> = ${JSON.stringify(prior, null, 2)};
`;
const temp = `${publishedFile}.tmp`;
await writeFile(temp, body);
await rename(temp, publishedFile);
console.log('\nГотово', path.relative(process.cwd(), outDir));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
