/** Per-game sample kits; DJ v2 uses an original, reproducible electronic score. */

const KEY = 'must_sound_enabled';

type Clip = 'bed' | 'spin' | 'stop' | 'hit' | 'win' | 'land' | 'nice' | 'mega' | 'epic' | 'epicMusic' | 'wheel' | 'curtain';
export type SoundKit = 'must' | 'arrow' | 'dj';

const BEDS: Record<SoundKit, string> = {
  must: '/sfx/must/velvet-hour.wav',
  arrow: '/sfx/arrow/bed-sun.wav',
  dj: '/sfx/dj/v2/bed.wav',
};

const URLS: Record<Exclude<Clip, 'bed'>, string> = {
  spin: '/sfx/must/spin-silk.wav',
  stop: '/sfx/must/land-silk.wav',
  hit: '/sfx/must/hit-silk.wav',
  win: '/sfx/must/win-silk.wav',
  land: '/sfx/must/land-silk.wav',
  nice: '/sfx/must/big-cheer.wav',
  mega: '/sfx/must/mega-cheer.wav',
  epic: '/sfx/must/epic-hit.wav',
  epicMusic: '/sfx/must/epic-cheer.wav',
  wheel: '/sfx/must/wheel-spin.wav',
  curtain: '/sfx/must/curtain-gold.wav',
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let bedSource: AudioBufferSourceNode | null = null;
let spinSource: AudioBufferSourceNode | null = null;
let spinGain: GainNode | null = null;
let epicSource: AudioBufferSourceNode | null = null;
let epicGain: GainNode | null = null;
let enabled = true;
let kit: SoundKit | null = null;
let generation = 0;
let spinGeneration = 0;
let epicGeneration = 0;
const cache = new Map<string, Promise<AudioBuffer | null>>();
const live = new Set<AudioBufferSourceNode>();

function readEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw == null) return true;
    return raw === '1';
  } catch {
    return true;
  }
}

enabled = readEnabled();

export function isMustSoundOn(): boolean {
  return enabled;
}

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend().catch(() => undefined);
      else if (enabled) void ctx.resume().catch(() => undefined);
    });
  }
  return ctx;
}

export function setSlotSoundKit(next: SoundKit | null): void {
  if (next === kit) return;
  stopMustAudio();
  kit = next;
  stopNode(bedSource);
  bedSource = null;
  musicGain = null;
}

function clipUrl(clip: Clip): string | null {
  if (clip === 'bed') return kit ? BEDS[kit] : null;
  if (kit === 'dj') return `/sfx/dj/v2/${clip === 'stop' ? 'land' : clip}.wav`;
  return URLS[clip];
}

function load(clip: Clip): Promise<AudioBuffer | null> {
  if (!enabled) return Promise.resolve(null);
  const audio = context();
  const url = clipUrl(clip);
  if (!audio || !url) return Promise.resolve(null);
  const requestedGeneration = generation;
  const valid = (buffer: AudioBuffer | null) => requestedGeneration === generation ? buffer : null;
  const key = url;
  const cached = cache.get(key);
  if (cached) return cached.then(valid);
  const pending = fetch(url)
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .then((bytes) => (bytes ? audio.decodeAudioData(bytes.slice(0)) : null))
    .catch(() => null)
    .then(buffer => {
      // A temporary network error must not silence this cue for the whole session.
      if (!buffer) cache.delete(key);
      return buffer;
    });
  cache.set(key, pending);
  return pending.then(valid);
}

function start(buffer: AudioBuffer, when: number, volume: number, loop = false, rate = 1): AudioBufferSourceNode | null {
  const audio = context();
  if (!audio || !master || !enabled) return null;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(master);
  source.start(when);
  if (!loop) {
    live.add(source);
    source.onended = () => live.delete(source);
  }
  return source;
}

export function unlockMustSound(): Promise<void> {
  const audio = context();
  if (!audio) return Promise.resolve();
  const ready = audio.state === 'suspended' ? audio.resume().then(() => undefined) : Promise.resolve();
  return ready.then(() => {
    playMustMusic();
  });
}

export function playMustMusic(): void {
  if (!enabled || !kit || bedSource) return;
  const wanted = kit;
  void load('bed').then((buffer) => {
    const audio = context();
    if (!buffer || !enabled || kit !== wanted || bedSource || !audio || !master) return;
    musicGain = audio.createGain();
    musicGain.gain.value = 0.34;
    musicGain.connect(master);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(musicGain);
    source.start();
    bedSource = source;
  });
}

function stopNode(source: AudioBufferSourceNode | null) {
  if (!source) return;
  try { source.stop(); } catch { /* already stopped */ }
  live.delete(source);
}

export function stopMustAudio(): void {
  generation++;
  spinGeneration++;
  epicGeneration++;
  stopNode(epicSource);
  epicSource = null;
  epicGain = null;
  stopNode(spinSource);
  spinSource = null;
  spinGain = null;
  stopNode(bedSource);
  bedSource = null;
  musicGain = null;
  for (const source of live) stopNode(source);
  live.clear();
}

export function setMustSoundOn(next: boolean): void {
  enabled = next;
  if (typeof window !== 'undefined') {
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* ignore */ }
  }
  if (master && ctx) master.gain.setValueAtTime(next ? 0.9 : 0, ctx.currentTime);
  if (!next) stopMustAudio();
}

/** Short mechanical attack and a quieter brass overtone for the Golden Must controls. */
export function playGoldenControl(kind: 'spin' | 'buy' | 'step' | 'switch'): void {
  if (!enabled || kit !== 'must') return;
  const audio = context();
  if (!audio || !master) return;
  if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
  const pitch = { spin: 220, buy: 440, step: 660, switch: 330 }[kind];
  const length = kind === 'buy' ? .16 : kind === 'spin' ? .10 : .055;
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / audio.sampleRate;
    const phase = 2 * Math.PI * pitch * t;
    const attack = Math.sin(phase * 5.2) * Math.exp(-t * 320);
    data[i] = Math.min(1, t * 850) * Math.exp(-6 * t / length)
      * (.65 * Math.sin(phase) + .25 * Math.sin(phase * 2.01) + .35 * attack);
  }
  start(buffer, audio.currentTime, .14);
}

export function playMustSpin(): void {
  if (!enabled) return;
  stopMustSpin();
  const requestedSpin = spinGeneration;
  void load('spin').then((buffer) => {
    const audio = context();
    if (!buffer || !enabled || !audio || !master || requestedSpin !== spinGeneration) return;
    spinGain = audio.createGain();
    spinGain.gain.value = 0.22;
    spinGain.connect(master);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(spinGain);
    source.start();
    spinSource = source;
  });
}

export function stopMustSpin(): void {
  spinGeneration++;
  const audio = ctx;
  const gain = spinGain;
  const source = spinSource;
  spinSource = null;
  spinGain = null;
  if (audio && gain) {
    const now = audio.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  }
  window.setTimeout(() => stopNode(source), 180);
}

export function playMustLand(tone = 2): void {
  const rate = [0.9, 1, 1.12, 1.26, 1.4][Math.max(0, Math.min(4, tone))] ?? 1;
  void load('land').then((buffer) => {
    if (buffer && ctx && enabled) start(buffer, ctx.currentTime, 0.22, false, rate);
  });
}

export function playMustHit(lines: number): number {
  const count = Math.max(1, Math.min(3, lines));
  void load('hit').then((buffer) => {
    if (!buffer || !ctx || !enabled) return;
    const now = ctx.currentTime + 0.02;
    for (let index = 0; index < count; index += 1) {
      start(buffer, now + index * 0.18, 0.32 - index * 0.06, false, 1);
    }
  });
  return 0.22;
}

export function playMustWin(delay = 0): void {
  void load('win').then((buffer) => {
    if (buffer && ctx && enabled) start(buffer, ctx.currentTime + delay, 0.38);
  });
}

export function playMustBig(tier: 'nice' | 'mega' | 'epic'): void {
  if (tier === 'epic') {
    playMustEpic();
    return;
  }
  const clip: Clip = tier === 'mega' ? 'mega' : 'nice';
  if (musicGain && ctx) {
    const now = ctx.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(musicGain.gain.value, now);
    musicGain.gain.linearRampToValueAtTime(0.08, now + 0.15);
    musicGain.gain.linearRampToValueAtTime(0.34, now + 3.2);
  }
  void load(clip).then((buffer) => {
    if (buffer && ctx && enabled) start(buffer, ctx.currentTime + 0.02, tier === 'nice' ? 0.75 : 0.85);
  });
}

export function playMustEpic(): void {
  if (!enabled) return;
  const audio = context();
  if (!audio || !master) return;
  const requestedEpic = ++epicGeneration;
  void load('epic').then((buffer) => {
    if (buffer && ctx && enabled && requestedEpic === epicGeneration) start(buffer, ctx.currentTime, 0.85);
  });
  if (musicGain) {
    const now = audio.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), now);
    musicGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
  }
  void load('epicMusic').then((buffer) => {
    if (!buffer || !ctx || !master || !enabled || epicSource || requestedEpic !== epicGeneration) return;
    epicGain = ctx.createGain();
    epicGain.gain.value = 0.0001;
    epicGain.connect(master);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(epicGain);
    const now = ctx.currentTime;
    epicGain.gain.linearRampToValueAtTime(0.8, now + 0.35);
    source.start(now);
    epicSource = source;
    source.onended = () => {
      if (epicSource === source) {
        epicSource = null;
        epicGain = null;
      }
    };
  });
}

export function stopMustEpic(): void {
  epicGeneration++;
  const audio = ctx;
  const gain = epicGain;
  const source = epicSource;
  epicSource = null;
  epicGain = null;
  if (audio && gain) {
    const now = audio.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
  }
  window.setTimeout(() => stopNode(source), 400);
  if (musicGain && audio && enabled) {
    const now = audio.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(Math.max(0.0001, musicGain.gain.value), now);
    musicGain.gain.linearRampToValueAtTime(0.34, now + 0.6);
  }
}

export function playMustWheel(): void {
  void load('wheel').then((buffer) => {
    if (buffer && ctx && enabled) start(buffer, ctx.currentTime, 0.55);
  });
}

export function playMustCurtain(): void {
  void load('curtain').then((buffer) => {
    if (buffer && ctx && enabled) start(buffer, ctx.currentTime, 0.74);
  });
}
