import { getSlotGame } from '../src/lib/slots/games';
import { BET_MODES, bookOf, modeCost, playSeeded } from '../src/lib/slots/release';
import { roundFromBook } from '../src/lib/slots/book';

const spins = Number(process.argv[2] || 2000);
const game = getSlotGame('golden-must');
if (!game) throw new Error('нет игры');
const target = 0.965;

function meanOf(payouts: Float64Array, weights: Float64Array): number {
  let wagered = 0;
  let paid = 0;
  for (let index = 0; index < payouts.length; index += 1) {
    wagered += weights[index];
    paid += weights[index] * payouts[index];
  }
  return paid / wagered;
}

function report(name: string, payouts: Float64Array, weights: Float64Array, cost: number) {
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
  const rtp = mean / cost;
  console.log(`${name.padEnd(12)} RTP ${(rtp * 100).toFixed(3)}%  hit ${(hits / wagered * 100).toFixed(1)}%  max x${max.toFixed(0)}  sd ${Math.sqrt(variance).toFixed(2)}  ${rtp >= 0.96 && rtp <= 0.967 ? 'в полосе' : 'вне полосы'}`);
}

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
  console.log(`  beta ${beta.toExponential(3)}  float ${(tilt(beta) * 100).toFixed(3)}%`);
  const raw = new Float64Array(payouts.length);
  for (let index = 0; index < payouts.length; index += 1) raw[index] = Math.exp(Math.max(-40, Math.min(40, beta * payouts[index] / peak)));
  const order = Array.from(raw).sort((left, right) => left - right);
  const median = order[Math.floor(order.length / 2)] || 1;
  const weights = new Float64Array(payouts.length);
  for (let index = 0; index < payouts.length; index += 1) {
    const ratio = Math.min(1e6, Math.max(1e-6, raw[index] / median));
    weights[index] = Math.max(1, Math.round(ratio * 1000));
  }
  return weights;
}

const check = playSeeded(game, 100, 'base', 7);
const restored = roundFromBook(game, bookOf(game, check, 100, 0).events, 100);
if (Math.abs(restored.totalWin - check.totalWin) > 0.01) {
  console.error(`книга ${restored.totalWin} != ${check.totalWin}`);
  process.exit(1);
}
console.log('книга сходится');

for (const mode of BET_MODES) {
  const cost = modeCost(mode);
  const payouts = new Float64Array(spins);
  for (let index = 0; index < spins; index += 1) {
    const round = playSeeded(game, 100, mode, 1000 + index * 9973 + mode.length * 104729);
    payouts[index] = bookOf(game, round, 100, index).payoutMultiplier / 100;
  }
  const flat = new Float64Array(spins);
  flat.fill(1);
  report(`${mode} raw`, payouts, flat, cost);
  report(mode, payouts, optimize(payouts, cost), cost);
}
