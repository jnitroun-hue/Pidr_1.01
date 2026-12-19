import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Velvet Hour. Sixteen bars, lightly swung eighths at 96 BPM.
const rate = 32000, beat = 60 / 96, length = rate * beat * 64;
const mix = [new Float64Array(length), new Float64Array(length)];
let seed = 41;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const chords = [
  [38,53,57,60,64], [43,53,59,62,64], [36,52,55,59,62], [33,52,55,58,61],
  [38,53,57,60,64], [43,53,57,59,64], [40,55,59,62,67], [33,55,58,61,64],
  [41,52,57,60,67], [46,53,57,62,65], [40,55,58,62,65], [33,52,55,58,61],
  [38,53,57,60,64], [43,53,57,59,62], [36,52,57,59,64], [33,52,55,58,61],
];
function note(at, duration, midi, level, pan, voice) {
  const start = Math.round(at * beat * rate), n = Math.round(duration * beat * rate);
  const omega = Math.PI * 2 * 440 * 2 ** ((midi - 69) / 12);
  const l = Math.sqrt((1-pan)/2), r = Math.sqrt((1+pan)/2);
  let prev = 0;
  for (let j = 0; j < n; j++) {
    const t = j / rate, p = t * omega;
    const env = Math.min(1, t * 170, (n-j-1) / 1400);
    let v;
    if (voice === 'brush') {
      const noise = random() - .5;
      v = (noise - prev) * Math.exp(-t*26);
      prev = noise;
    } else if (voice === 'bass') {
      v = (Math.sin(p) + .42*Math.sin(2*p) + .19*Math.sin(3*p)*Math.exp(-t*9)) * Math.exp(-t*3.6);
    } else {
      const bell = voice === 'vibes';
      v = (Math.sin(p + (bell ? .24 : .54)*Math.sin(p*2)*Math.exp(-t*6))
        + .18*Math.sin(p*1.003) + .14*Math.sin(p*4.01)*Math.exp(-t*12))
        * Math.exp(-t*(bell ? 2.8 : 4.5)) * (1 + .05*Math.sin(32*t));
    }
    const i = (start+j)%length;
    mix[0][i] += v*env*level*l;
    mix[1][i] += v*env*level*r;
  }
}
const melody = [[.6,69],[1,72],[2.6,76],[3,74],[5,71],[5.6,69],[6,67],[9,64],[10.6,67],[11,71],[14,70],[15.6,73]];
chords.forEach(([root,...keys], bar) => {
  const a = bar*4;
  note(a,1.7,root,.31,0,'bass');
  note(a+2,1.25,root+7,.22,0,'bass');
  note(a+3.6,.38,chords[(bar+1)%16][0]-1,.13,0,'bass');
  for (const b of [0,1.6,3]) keys.forEach((key,k) =>
    note(a+b+.013*k,b===0?1.5:.82,key,(b===0?.092:.062)*(.9+.2*random()),-.45+.19*k,'keys'));
  for (let b=0;b<4;b++) {
    note(a+b,.35,0,b%2?.088:.032,-.28,'brush');
    note(a+b+.6,.18,0,.033,.42,'brush');
  }
});
for (const [t,n] of melody) {
  note(t,1.45,n,.112,.27,'vibes');
  if (t<6) note(16+t,1.15,n-12,.088,.16,'vibes');
  if (t<12) note(48+t,1.6,n,.104,.28,'vibes');
}
for (const [t,n] of [[33,72],[34,76],[35.6,79],[37,77],[38,74],[41.6,70],[42,67],[45,64],[46.6,61],[62,64],[63,61]])
  note(t,1.5,n,.105,.25,'vibes');
// Wrap the room reflections around the loop boundary.
const pcm = Buffer.alloc(44+length*4);
pcm.write('RIFF'); pcm.writeUInt32LE(pcm.length-8,4); pcm.write('WAVEfmt ',8);
pcm.writeUInt32LE(16,16); pcm.writeUInt16LE(1,20); pcm.writeUInt16LE(2,22);
pcm.writeUInt32LE(rate,24); pcm.writeUInt32LE(rate*4,28); pcm.writeUInt16LE(4,32);
pcm.writeUInt16LE(16,34); pcm.write('data',36); pcm.writeUInt32LE(length*4,40);
let peak=0, energy=0;
for (let i=0;i<length;i++) for (let c=0;c<2;c++) {
  let x=mix[c][i];
  for (const [delay,gain] of [[967,.1],[1777,.07],[4361,.05],[10000,.05],[15000,.035]])
    x+=mix[1-c][(i+length-delay-97*c)%length]*gain;
  const y=.86*Math.tanh(x*1.8);
  peak=Math.max(peak,Math.abs(y)); energy+=y*y;
  pcm.writeInt16LE(Math.round(y*32767),44+4*i+2*c);
}
assert(peak<.95 && energy/length>.001);
for(let c=0;c<2;c++) assert(Math.abs(pcm.readInt16LE(44+2*c)-pcm.readInt16LE(pcm.length-4+2*c))<1500);
await writeFile(new URL('../../public/sfx/must/velvet-hour.wav',import.meta.url),pcm);
console.log({seconds:length/rate,peak,rms:Math.sqrt(energy/(2*length))});
