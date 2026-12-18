import assert from 'node:assert/strict';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { PUBLISHED } from '../../src/lib/slots/published.ts';

async function digest(stream) {
  const hash = createHash('sha256');
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest('hex');
}

const review = path.join(import.meta.dirname, 'for-review');
const source = path.join(review, 'math');
const target = path.join(review, 'upload-math');
const index = JSON.parse(await readFile(path.join(source, 'index.json'), 'utf8'));
const files = ['index.json'];
assert.equal(index.game, 'golden-must');
assert.deepEqual(index.modes.map(m => m.name), ['base', 'ante', 'feature', 'super']);
for (const mode of index.modes) {
  const published = PUBLISHED[index.game].find(m => m.name === mode.name);
  assert.deepEqual([mode.cost, mode.rtp, mode.maxWin], [published.cost, published.rtp, published.maxWinX]);
  assert.equal(mode.events, 'books_' + mode.name + '.jsonl.zst');
  assert.equal(mode.weights, 'lookUpTable_' + mode.name + '.csv');
  const raw = path.join(source, mode.events.slice(0, -4));
  if ((await readdir(source)).includes(path.basename(raw))) {
    assert.equal(await digest(createReadStream(raw)), await digest(createReadStream(raw + '.zst').pipe(createZstdDecompress())));
    console.log(mode.name, 'raw = zst');
  }
  const rows = (await readFile(path.join(source, mode.weights), 'utf8')).trim().split(/\r?\n/);
  let count = 0, totalWeight = 0n, weightedPayout = 0n, maxWin = 0;
  const books = createReadStream(path.join(source, mode.events)).pipe(createZstdDecompress());
  for await (const line of createInterface({ input: books, crlfDelay: Infinity })) {
    assert(Buffer.byteLength(line) <= 1048576);
    assert(/^\d+,\d+,\d+$/.test(rows[count]));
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
  assert.equal(count, published.spins);
  assert(totalWeight < 2n ** 64n);
  assert.equal(maxWin, mode.maxWin);
  const rtp = Number(weightedPayout) / Number(totalWeight) / (100 * mode.cost);
  assert(Math.abs(rtp - mode.rtp) <= 0.0000005);
  assert(rtp >= 0.96 && rtp <= 0.967);
  console.log(mode.name, count, 'rounds, RTP', (100 * rtp).toFixed(4) + '%', 'max', maxWin);
  files.push(mode.weights, mode.events);
}
await mkdir(target, { recursive: true });
assert((await readdir(target)).every(file => files.includes(file)), 'Unexpected files in upload-math');
for (const file of files) {
  const dest = path.join(target, file);
  if (!(await readdir(target)).includes(file)) {
    if (process.argv.includes('--verify')) throw Error('Missing ' + file);
    await copyFile(path.join(source, file), dest, constants.COPYFILE_EXCL);
  }
  assert.equal(await digest(createReadStream(dest)), await digest(createReadStream(path.join(source, file))), file);
}
console.log(files.length, 'upload files ready in', target);
