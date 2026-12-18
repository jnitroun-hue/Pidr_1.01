import assert from 'node:assert/strict';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';

const review = path.join(import.meta.dirname, 'for-review');
const source = path.join(review, 'math');
const target = path.join(review, 'upload-math');
const index = JSON.parse(await readFile(path.join(source, 'index.json'), 'utf8'));
const files = ['index.json'];
for (const mode of index.modes) {
  const rows = (await readFile(path.join(source, mode.weights), 'utf8')).trim().split(/\r?\n/);
  let count = 0, totalWeight = 0n, weightedPayout = 0n, maxWin = 0;
  const books = createReadStream(path.join(source, mode.events)).pipe(createZstdDecompress());
  for await (const line of createInterface({ input: books, crlfDelay: Infinity })) {
    const book = JSON.parse(line);
    const [id, weight, multiplier] = rows[count].split(',');
    assert.equal(book.id, count);
    assert.equal(Number(id), count);
    assert(BigInt(weight) > 0n);
    assert(Number.isSafeInteger(book.payoutMultiplier) && book.payoutMultiplier >= 0);
    assert.equal(book.payoutMultiplier, Number(multiplier));
    const final = book.events.at(-1);
    assert.equal(final.type, 'finalWin');
    assert.equal(final.amount, book.payoutMultiplier);
    assert(book.events.every((event, position) => event.index === position));
    totalWeight += BigInt(weight);
    weightedPayout += BigInt(weight) * BigInt(multiplier);
    maxWin = Math.max(maxWin, book.payoutMultiplier / 100);
    count++;
  }
  assert.equal(count, rows.length);
  assert.equal(maxWin, mode.maxWin);
  const rtp = Number(weightedPayout) / Number(totalWeight) / (100 * mode.cost);
  assert(Math.abs(rtp - mode.rtp) <= 0.0000005);
  assert(rtp >= 0.96 && rtp <= 0.967);
  console.log(mode.name, count, 'rounds, RTP', (100 * rtp).toFixed(4) + '%', 'max', maxWin);
  files.push(mode.weights, mode.events);
}
await mkdir(target, { recursive: true });
assert((await readdir(target)).every(file => files.includes(file)), 'Unexpected files in upload-math');
for (const file of files) await copyFile(path.join(source, file), path.join(target, file));
console.log(files.length, 'upload files ready in', target);

