// Short listening reel assembled from the actual game files. Never packaged in front/.
import {readFile, writeFile} from 'node:fs/promises';
const sr = 24000;
const frames = 24 * sr;
const mix = new Float32Array(frames * 2);
const wav = Buffer.alloc(44+4*frames);
async function add(name,at,level,length=24,offset=0,fade=.045) {
  const track = await readFile(new URL('../../public/sfx/must/encore/'+name+'.wav',import.meta.url));
  if(track.readUInt32LE(24)!==sr || track.readUInt16LE(22)!==2)throw Error(name);
  if(!at)track.copy(wav,0,0,44);
  const start = Math.round(at*sr), pos = Math.round(offset*sr);
  const n = Math.min(Math.round(length*sr),frames-start,(track.length-44)/4-pos);
  for(let i=0;i<n;i++) {
    const gain=level*Math.min(1,(n-i)/(sr*fade),i/48);
    for(let c=0;c<2;c++)mix[(start+i)*2+c]+=gain*track.readInt16LE(44+(i+pos)*4+c*2);
  }
}
await add('bed',0,.6,9,0,.8);
await add('press',4,.5);
await add('spin',4,.4,1.15);
for(let i=0;i<5;i++)await add('land',4.6+.12*i,.35);
await add('hit',5.3,.5);
await add('win',5.48,.65);
await add('trigger',8,.72);
await add('bonus',9.4,.53,11,0,1.25);
await add('wheel',11,.45);
await add('curtain',15.8,.76);
await add('maximum',19.7,.76);
wav.writeUInt32LE(wav.length-8,4);
wav.writeUInt32LE(wav.length-44,40);
const peak=mix.reduce((m,v)=>Math.max(m,Math.abs(v)),1);
mix.forEach((v,i)=>wav.writeInt16LE(Math.round(v*30000/peak),44+i*2));
await writeFile(new URL('./for-review/encore-preview.wav',import.meta.url),wav);
