import assert from 'node:assert/strict';
import { build } from 'esbuild';

const active = new Set(), requests = [];
let releaseSpin;
const parameter = () => ({ value: 1, setValueAtTime() {}, cancelScheduledValues() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
class Context {
  state = 'running'; currentTime = 0; destination = {};
  createGain() { return { gain: parameter(), connect() {} }; }
  createDynamicsCompressor() { return { threshold: {}, knee: {}, ratio: {}, attack: {}, release: {}, connect() {} }; }
  createBufferSource() { const node = { playbackRate: {}, connect() {}, start() { active.add(node); }, stop() { active.delete(node); } }; return node; }
  async decodeAudioData() { return {}; }
}
globalThis.window = { AudioContext: Context, setTimeout };
globalThis.document = { addEventListener() {} };
globalThis.localStorage = { getItem() { return '1'; }, setItem() {} };
globalThis.fetch = async url => {
  requests.push(url);
  if (url.endsWith('/spin.wav')) await new Promise(resolve => { releaseSpin = resolve; });
  return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
};
const built = await build({ entryPoints: ['src/lib/slots/mustSound.ts'], absWorkingDir: new URL('../..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), bundle: true, format: 'esm', write: false });
const sound = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
sound.setSlotSoundKit('dj');
sound.playMustSpin();
sound.stopMustSpin();
releaseSpin();
await settle();
assert.equal(active.size, 0, 'Late spin load must not restart stopped audio');
sound.playMustEpic();
await settle();
assert.equal(active.size, 2);
sound.setMustSoundOn(false);
assert.equal(active.size, 0, 'Mute must stop epic music as well as one-shots');
sound.setMustSoundOn(true);
sound.playMustEpic();
sound.stopMustEpic();
await settle();
assert.equal(active.size, 0, 'Skipping a celebration invalidates its pending opening hit');
sound.playMustEpic();
sound.stopMustAudio();
await settle();
assert.equal(active.size, 0, 'Unmount invalidates pending effects');
sound.setSlotSoundKit('must'); sound.playMustWin(); await settle(); sound.stopMustAudio();
sound.setSlotSoundKit('dj'); sound.playMustWin(); await settle(); sound.stopMustAudio();
assert(requests.includes('/sfx/must/encore/win.wav') && requests.includes('/sfx/dj/v2/win.wav'), 'Effect cache must be specific to sound kit');
assert.equal(active.size, 0);
console.log('Audio lifecycle: late loads, mute, unmount and kit switch OK');
