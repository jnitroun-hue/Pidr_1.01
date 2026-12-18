import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

// Original deterministic electronic score and effects, no sampled recordings.
const rate = 44100, beat = 0.5;
const dir = path.resolve(import.meta.dirname, '../../public/sfx/dj/v2');
await mkdir(dir, { recursive: true });
let seed = 89137;
const noise = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 2147483648 - 1; };
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
const hz = n => 440 * 2 ** ((n - 69) / 12);
function render(seconds, events, loop = false) {
  const out = new Float32Array(Math.round(seconds * rate));
  for (const [at, duration, volume, synth] of events) {
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate, pos = Math.round(at * rate) + i;
      if (!loop && pos >= out.length) break;
      const envelope = Math.min(1, t / .006) * Math.min(1, (duration - t) / .025);
      out[pos % out.length] += volume * envelope * synth(t);
    }
  }
  return out;
}
const kick = t => Math.sin(2 * Math.PI * (48 * t + 6 * (1 - Math.exp(-t * 35)))) * Math.exp(-t * 10);
const hat = t => noise() * Math.exp(-t * 65);
const pluck = note => t => (sine(hz(note), t) + .25 * sine(hz(note) * 2.003, t)) * Math.exp(-t * 7);
const events = [];
for (let b = 0; b < 32; b++) {
  events.push([b * beat, .45, .68, kick]);
  events.push([b * beat + .25, .12, .12, hat]);
  if (b % 2) events.push([b * beat, .18, .16, t => noise() * Math.exp(-t * 28) + sine(180, t) * Math.exp(-t * 40)]);
  const root = [33, 33, 29, 31][Math.floor(b / 8)];
  events.push([b * beat + .08, .36, .22, t => (sine(hz(root), t) + .2 * sine(2 * hz(root), t)) * Math.exp(-t * 5)]);
  const note = root + 24 + [0, 7, 12, 3, 7, 15, 12, 7][b % 8];
  events.push([b * beat + .25, .7, .14, pluck(note)]);
}
const outputs = new Map([['bed', render(16, events, true)]]);
outputs.set('spin', render(1, Array.from({ length: 8 }, (_, i) => [i / 8, .13, .2, t => (noise() * .3 + sine(130 + i * 18, t)) * Math.exp(-t * 30)]), true));
outputs.set('land', render(.22, [[0, .2, .5, t => sine(220, t) * Math.exp(-t * 22) + noise() * .12 * Math.exp(-t * 50)]]));
outputs.set('hit', render(.45, [[0, .4, .45, pluck(76)], [.07, .3, .2, pluck(83)]]));
outputs.set('win', render(1.2, [69, 72, 76, 81].map((n, i) => [i * .13, .65, .3, pluck(n)])));
for (const [name, notes, spacing] of [['nice', [57, 64, 69, 72, 76], .15], ['mega', [57, 64, 69, 72, 76, 81, 88], .18], ['epicMusic', [45, 57, 64, 69, 72, 76, 81, 84, 88], .28]]) {
  const sequence = notes.map((n, i) => [i * spacing, 1.4, .28, pluck(n)]);
  sequence.push([0, .5, .5, kick]);
  outputs.set(name, render(notes.length * spacing + 1.5, sequence));
}
outputs.set('epic', render(1.1, [[0, .6, .65, kick], [0, 1, .2, t => noise() * Math.exp(-t * 6)]]));
outputs.set('wheel', render(1.2, [[0, 1.2, .28, t => sine(150, t + .0007 * Math.sin(t * 45)) * (.6 + .4 * Math.sin(t * 36))]]));
outputs.set('curtain', render(1.5, [[0, .9, .2, t => noise() * (t / .9)], [.9, .6, .5, kick], [.9, .6, .3, pluck(81)]]));
for (const [name, samples] of outputs) {
  let peak = 0, power = 0;
  for (const v of samples) { assert(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); power += v * v; }
  assert(peak > .01 && power > 0);
  const scale = Math.min(1, .72 / peak);
  const wav = Buffer.alloc(44 + samples.length * 4);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40);
  const loop = name === 'bed' || name === 'spin';
  for (let i = 0; i < samples.length; i++) {
    const tail = loop ? samples[(i - 5292 + samples.length) % samples.length] : (samples[i - 5292] || 0);
    for (let channel = 0; channel < 2; channel++) {
      const value = (samples[i] * .88 + tail * (channel ? .1 : .06)) * scale;
      assert(Math.abs(value) < 1);
      wav.writeInt16LE(Math.round(value * 32767), 44 + i * 4 + channel * 2);
    }
  }
  await writeFile(path.join(dir, name + '.wav'), wav);
  console.log(name, (samples.length / rate).toFixed(2) + 's', 'peak', (peak * scale).toFixed(3));
}
