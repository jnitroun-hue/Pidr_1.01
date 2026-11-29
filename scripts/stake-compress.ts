import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { BET_MODES } from '../src/lib/slots/release';

const gameId = process.argv[2] || 'golden-must';
const outDir = path.join(process.cwd(), 'stake-review', gameId, 'for-review', 'math');

async function main() {
  for (const mode of BET_MODES) {
    const jsonl = path.join(outDir, `books_${mode}.jsonl`);
    const zst = path.join(outDir, `books_${mode}.jsonl.zst`);
    const raw = await readFile(jsonl);
    const packed = zstdCompressSync(raw, { level: 10 });
    await writeFile(zst, packed);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});