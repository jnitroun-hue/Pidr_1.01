import { createReadStream, createWriteStream } from 'node:fs';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { pipeline } from 'node:stream/promises';
import { createZstdCompress } from 'node:zlib';
import path from 'node:path';
import { BET_MODES, modeCost } from '../src/lib/slots/release';

const gameId = process.argv[2] || 'golden-must';
const outDir = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'math');

async function stats(mode: string) {
  const cost = modeCost(mode);
  const rl = createInterface({
    input: createReadStream(path.join(outDir, `lookUpTable_${mode}.csv`), { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  let wagered = 0;
  let paid = 0;
  let square = 0;
  let hits = 0;
  let max = 0;
  let spins = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    const parts = line.split(',');
    const weight = Number(parts[1]);
    const payout = Number(parts[2]) / 100;
    wagered += weight;
    paid += weight * payout;
    square += weight * payout * payout;
    if (payout > 0) hits += weight;
    if (payout > max) max = payout;
    spins += 1;
  }
  const mean = paid / wagered;
  const variance = Math.max(0, square / wagered - mean * mean);
  return {
    name: mode,
    cost,
    rtp: Number((mean / cost).toFixed(6)),
    maxWinX: Number(max.toFixed(2)),
    hitRate: Number((hits / wagered).toFixed(6)),
    stdevX: Number(Math.sqrt(variance).toFixed(4)),
    spins,
  };
}

async function main() {
  const published = [];
  for (const mode of BET_MODES) {
    const jsonl = path.join(outDir, `books_${mode}.jsonl`);
    const zst = path.join(outDir, `books_${mode}.jsonl.zst`);
    console.log(`сжатие ${mode}`);
    await pipeline(createReadStream(jsonl), createZstdCompress(), createWriteStream(zst));
    published.push(await stats(mode));
    console.log(`  RTP ${(published[published.length - 1].rtp * 100).toFixed(3)}%`);
  }
  const index = {
    game: gameId,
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

  const publishedFile = path.join(process.cwd(), 'src', 'lib', 'slots', 'published.ts');
  const existing = await readFile(publishedFile, 'utf8').catch(() => '');
  const priorMatch = existing.match(/export const PUBLISHED: Record<string, PublishedMode\[\] \| undefined> = (\{[\s\S]*\});\s*$/);
  let prior: Record<string, unknown> = {};
  if (priorMatch) {
    try { prior = JSON.parse(priorMatch[1]); } catch { prior = {}; }
  }
  prior[gameId] = published;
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
  console.log('index.json готов');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
