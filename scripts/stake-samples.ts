import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { BET_MODES } from '../src/lib/slots/release';

const gameId = process.argv[2] || 'golden-must';
const mathDir = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'math');
const outFile = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'reviewer-rounds.en.md');

type Pick = { id: number; payoutX: number; note: string };

async function payoutFromCsv(mode: string, id: number): Promise<number> {
  const text = await readFile(path.join(mathDir, `lookUpTable_${mode}.csv`), 'utf8');
  const line = text.split('\n').find((row) => row.startsWith(`${id},`));
  if (!line) return 0;
  return Number(line.split(',')[2]) / 100;
}

async function scanMode(mode: string): Promise<Record<string, Pick>> {
  const file = path.join(mathDir, `books_${mode}.jsonl`);
  const rl = createInterface({ input: createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  let maxPayout = 0;
  let maxId = 0;
  const picks: Record<string, Pick> = {};
  for await (const line of rl) {
    if (!line.trim()) continue;
    const book = JSON.parse(line) as { id: number; payoutMultiplier: number; events: { type: string; gameType?: string }[] };
    const payoutX = book.payoutMultiplier / 100;
    if (payoutX > maxPayout) {
      maxPayout = payoutX;
      maxId = book.id;
    }
    const hasBonus = book.events.some((event) => event.gameType === 'freegame' || event.type === 'freeSpinTrigger' || event.type === 'freeSpinEnd');
    if (!picks.loss && payoutX === 0) picks.loss = { id: book.id, payoutX, note: 'loss' };
    if (!picks.small && payoutX > 0 && payoutX < 5) picks.small = { id: book.id, payoutX, note: 'small win' };
    if (!picks.big && payoutX >= 50) picks.big = { id: book.id, payoutX, note: 'big win' };
    if (!picks.bonus && hasBonus) picks.bonus = { id: book.id, payoutX, note: 'bonus / free spins' };
  }
  picks.cap = { id: maxId, payoutX: maxPayout, note: 'max in book' };
  return picks;
}

async function main() {
  const lines: string[] = [
    `# Reviewer sample rounds — ${gameId}`,
    '',
    'Use these simulation ids with bet replay (`event` = id, `mode` as below). After math is published in Studio, copy the published **game version** into replay URLs.',
    '',
    '| Mode | Kind | Simulation id | Payout (× base) |',
    '| --- | --- | ---: | ---: |',
  ];
  for (const mode of BET_MODES) {
    const picks = await scanMode(mode);
    for (const key of ['loss', 'small', 'big', 'cap', 'bonus'] as const) {
      const pick = picks[key];
      if (!pick) continue;
      const fromCsv = await payoutFromCsv(mode, pick.id);
      const payout = fromCsv || pick.payoutX;
      lines.push(`| ${mode} | ${pick.note} | ${pick.id} | ${payout.toFixed(2)} |`);
    }
  }
  lines.push('', `Replay query params: \`replay=true\`, \`game=${gameId}\`, \`mode=<mode>\`, \`event=<id>\`, plus \`rgs_url\` and \`amount\` from a real session.`);
  await writeFile(outFile, `${lines.join('\n')}\n`);
  console.log(path.relative(process.cwd(), outFile));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});