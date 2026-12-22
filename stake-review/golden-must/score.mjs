// Encore. Original stereo masters and one-shots, deterministic, no sample downloads.
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder = new URL('../../public/sfx/must/encore/', import.meta.url);
await mkdir(folder,{recursive:true});
const sr = 24000, tau = 2*Math.PI;
let L,R,N,loop,seed;
function begin(seconds, repeat = false) {
  N = Math.round(seconds*sr);
  L = new Float32Array(N); R = new Float32Array(N);
  seed = 198706; loop = repeat;
}
function rnd() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
function sound(at, len, level, pan, wave) {
  const offset = Math.round(at*sr), count = Math.ceil(len*sr);
  const a = level*Math.sqrt(1-pan), b = level*Math.sqrt(1+pan);
  for(let i=0;i<count;i++) {
    const j = offset+i;
    if(j>=N && !loop) break;
    const x = wave(i/sr,i/count)*Math.min(1,i/30,(count-i)/180);
    L[j%N]+=x*a; R[j%N]+=x*b;
  }
}
const {sin,exp} = Math;
function note(voice, key, at, duration, level, pan=0) {
  const f = tau*440*2**((key-69)/12);
  const tail = voice==='bell' ? .85 : voice==='bass' ? .07 : .22;
  sound(at,duration+tail,level,pan,t=>{
    const p=f*t, rel=exp(-6*Math.max(0,t-duration)/tail);
    if(voice==='bass') return rel*exp(-2.6*t)*(sin(p+.9*sin(p)*exp(-25*t))+.39*sin(2*p)+.24*sin(3*p)*exp(-9*t));
    if(voice==='bell') return rel*exp(-3*t)*(sin(p)+.34*sin(p*3.012)*exp(-6*t)+.18*sin(p*6.86)*exp(-10*t));
    if(voice==='keys') return rel*exp(-3.4*t)*(.54*sin(p)+.5*sin(p*1.003)+.48*sin(2.001*p)*exp(-2*t)+.26*sin(3.008*p)*exp(-5*t)+.18*sin(5.02*p)*exp(-9*t));
    if(voice==='string') return rel*Math.min(1,t*5)*(.5*sin(p*1.005)+.5*sin(p*.996)+.28*sin(p*2)+.13*sin(3.005*p));
    const q = p-.012*f*exp(-35*t)+.11*sin(t*33)*Math.min(1,t*4);
    const breath = Math.min(1,34*t)*exp(-1.35*t)*rel;
    return breath*(sin(q+.88*breath*sin(q))+.33*sin(3*q)+.09*sin(5*q));
  });
}
function noise(at,len,vol,pan,cut,fall=6) {
  let lo=0, hi=0;
  sound(at,len,vol,pan,(t,x)=>{
    lo += cut*(rnd()*2-1-lo); hi+=cut*.27*(lo-hi);
    return (lo-hi)*exp(-fall*x);
  });
}
function sweep(at,len,vol,pan) {
  let a=0,b=0;
  sound(at,len,vol,pan,(t,x)=>{
    a+=(.025+x*.3)*(rnd()*2-1-a);
    b+=(a-b)*.025;
    return (a-b)*sin(Math.PI*x)**2;
  });
}
function kick(t,v=1) {
  sound(t,.34,.54*v,0,x=>sin(tau*53*x-6.1*exp(-40*x))*exp(-13*x));
  noise(t,.033,.17*v,0,.62);
}
function rim(t,v) {
  noise(t,.19,.4*v,.17,.81); noise(t+.012,.11,.21*v,-.24,.49);
  sound(t,.093,.19*v,.06,x=>sin(x*hzRad(214))*exp(-34*x));
}
function hzRad(hz){return tau*hz;}
function coin(t,k,v=.15,pan=.15) {
  note('bell',k,t,.19,v,pan); noise(t,.033,.15,pan,.9);
  note('bell',k+7,t+.031,.12,v*.33,-pan);
}
async function render(name,room=.16,target=.82) {
  // Early stereo reflections and a diffuse, decaying hall. Fold tails across the loop point.
  const l=L.slice(),r=R.slice();
  for(const [ms,amp] of [[31,.72],[47,.54],[79,.51],[103,.41],[139,.36],[191,.32],[233,.27],[297,.19],[383,.14],[469,.1],[599,.07]]) {
    const d = Math.round(ms*sr/1000);
    for(let i=0;i<N;i++) {
      if(!loop && i+d>=N) break;
      L[(i+d)%N]+=r[i]*amp*room;
      if(loop||i+d+191<N) R[(i+d+191)%N]+=l[i]*amp*room;
    }
  }
  let peak=0,power=0;
  for(let i=0;i<N;i++) {
    const fade=loop?1:Math.min(1,(N-i)/Math.min(N*.18,1600));
    L[i]=Math.tanh(L[i]*1.6)*fade; R[i]=Math.tanh(R[i]*1.6)*fade;
    peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
    power+=L[i]**2+R[i]**2;
  }
  assert(peak>0 && Number.isFinite(power));
  const wav=Buffer.alloc(44+4*N);
  wav.write('RIFF'); wav.writeUInt32LE(36+N*4,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(4*N,40);
  for(let i=0;i<N;i++) {
    wav.writeInt16LE(Math.round(L[i]*32767*target/peak),44+i*4);
    wav.writeInt16LE(Math.round(R[i]*32767*target/peak),46+i*4);
  }
  await writeFile(new URL(name+'.wav',folder),wav);
  console.log(name,(N/sr).toFixed(2)+'s', (20*Math.log10(Math.sqrt(power/(2*N))*target/peak)).toFixed(1)+' dB RMS');
}

// D minor swing. A and B have independent rhythm parts, walking bass and answers.
const changes=[
  [38,53,57,60,64],[43,53,58,62,64],[36,52,55,58,62],[41,52,55,57,60],
  [34,50,53,57,60],[40,50,55,58,62],[33,49,55,58,64],[38,53,57,60,64],
  [43,53,58,62,65],[36,52,55,58,62],[41,52,57,60,67],[34,53,57,60,62],
  [40,50,55,58,62],[33,49,55,58,64],[38,50,53,57,64],[33,49,55,58,64]
];
const phrases=[
  [[.62,69,.28],[1,74,.47],[1.62,77,.27],[2,76,.8],[3.62,72,.25]],
  [[0,70,.85],[1.62,67,.26],[2,65,1.3]],
  [[.62,67,.28],[1,70,.53],[1.62,74,.24],[2,72,1.15]],
  [[0,69,1.65],[2.62,67,.25],[3,65,.4]],
  [[0,65,.6],[.62,69,.3],[1,72,1.35],[2.62,77,.25],[3,74,.68]],
  [[0,70,1.4],[2,67,.5],[2.62,65,.28],[3,64,.66]],
  [[.62,61,.23],[1,64,.41],[1.62,67,.27],[2,70,.43],[2.62,73,.25],[3,76,.68]],
  [[0,74,2.4]],
  [[0,79,.78],[1,77,.43],[1.62,74,.25],[2,70,1.4]],
  [[.62,72,.3],[1,76,.5],[1.62,79,.26],[2,82,.6],[3,79,.3]],
  [[0,81,1.25],[1.62,77,.25],[2,76,.8],[3,72,.59]],
  [[0,74,1.7],[2.62,69,.24],[3,65,.52]],
  [[0,67,.47],[.62,70,.25],[1,74,.45],[1.62,77,.28],[2,76,1.28]],
  [[0,73,.52],[1,69,.49],[1.62,67,.26],[2,64,.5],[2.62,61,.27],[3,64,.48]],
  [[0,62,1.4],[1.62,65,.26],[2,69,.4],[2.62,72,.3],[3,74,.68]],
  [[.62,73,.23],[1,76,1.1],[2.62,70,.25],[3,69,.36]]
];
for(const bonus of [false,true]) {
  const beat=60/(bonus?144:120),bars=bonus?16:32;
  begin(bars*4*beat,true);
  for(let bar=0;bar<bars;bar++) {
    const ix=bar%16, [root,...voicing]=changes[ix], t=(b)=>beat*(bar*4+b);
    const lift=bonus||bar>=16;
    const next=changes[(ix+1)%16][0];
    const walk=[root,root+(ix%2?4:3),root+7,next+(next>root?-1:1)];
    for(let b=0;b<4;b++) {
      kick(t(b), b%2 ? (bonus ? .66:.24):.83);
      if(b%2) rim(t(b)+.01, lift ? .77:.52);
      const n=lift?walk[b]:[root,0,root+7,bar%2?walk[3]:0][b];
      if(n)note('bass',n,t(b),beat*.84,.32);
      noise(t(b),.09,.075,-.45,.95);
      noise(t(b+.61),.155,.13,.48,.92,4.7);
      if(bonus) noise(t(b+.32),.054,.11,-.5,.9);
    }
    const accents=lift?[.61,1.61,2.61,3.61]:bar%2?[0,1.61,3]:[0,.61,2.61];
    for(const pos of accents)voicing.forEach((key,i)=>note('keys',key,t(pos)+.009*i,beat*(pos===0 ? .91:.28),.103,-.32));
    if(ix>=8 || bonus) voicing.slice(1).forEach((key,i)=>note('string',key+12,t(0),3.7*beat,.043,i%2 ? .63:-.62));
    const phrase=phrases[ix];
    for(const [b,key,len] of phrase) {
      note(lift?'horn':'keys',key,t(b),beat*len,.17,.18);
      if((ix%4===0 || bonus) && len>.4)note('bell',key+12,t(b)+.014,.21,.062,-.46);
    }
    if(ix%2 || bonus) voicing.slice(0,3).forEach((key,i)=>note('bell',key+12,t(3+i*.31),.10,.06,-.48));
    if(ix%4===3) {
      sweep(t(2.5),beat*1.5,.28,-.48);
      for(let j=0;j<4;j++)rim(t(3+j*.25),.15+.09*j);
    }
    if(ix%8===0)noise(t(0),1.6,.19,-.25,.78,5);
  }
  await render(bonus?'bonus':'bed',.21);
}
begin(1.2,true);
for(let i=0;i<30;i++){
  const t=i*.04;noise(t,.044,i%3 ? .14:.24,i%2 ? .31:-.31,.45);
  sound(t,.038,.11,0,x=>sin(hzRad(205+15*(i%3))*x)*exp(-91*x));
}
sound(0,1.2,.11,0,x=>sin(hzRad(80)*x)+.3*sin(hzRad(140)*x));
await render('spin',.08,.56);
begin(.23);kick(0,.63);noise(0,.1,.38,.2,.4);note('keys',50,.005,.038,.18);await render('land',.09,.59);
begin(.38);coin(.002,88,.23);await render('hit',.13,.53);
begin(1.02);[69,74,77,81].forEach((k,i)=>note('bell',k,.09*i,.20,.21,i*.24-.36));await render('win',.25,.63);
begin(1.85);sweep(0,.81,.9,-.35);sweep(.24,.62,.65,.42);kick(.68);
for(let i=0;i<7;i++)coin(.56+.063*i, [86,81,77,74,69,65,62][i],.11,i*.15-.5);
await render('curtain',.25,.61);
begin(4.3);sweep(0,3.7,.4,.35);
for(let i=0;i<42;i++) {
  const t=.037*i+.00135*i*i;
  noise(t,.071,.21,0,.61);note('keys',65+i%5,t,.02,.14);
}
await render('wheel',.12,.54);
for(const [id,key] of [['press',50],['step',76],['switch',69],['buy',81]]) {
  begin(id==='buy' ? .52:.19);noise(0,.053,.27,0,.48);note('keys',key,0,.041,.3);
  if(id==='buy') coin(.082,86,.18);await render(id,.08,.42);
}
const themes={
  trigger:[62,65,69,72,74,77,81], reveal:[81,77,74,69,74],
  nice:[62,69,74,77,81], mega:[62,65,69,74,77,81,86],
  epic:[50,57,62,65,69,74,77,81,86], super:[50,57,62,69,74,77,76,81,86,89],
  maximum:[50,57,62,65,69,74,77,81,86,89,93,98], finale:[74,72,69,65,67,69,74]
};
for(const [name,keys] of Object.entries(themes)) {
  const step = name==='reveal' ? .095:.15, end=keys.length*step;
  begin(end+(keys.length>=9?2.45:1.55));
  sweep(0,end,.49,-.25);kick(0);
  keys.forEach((key,i)=>{
    const t=i*step;
    note('horn',key>84?key-12:key,t,step*.86,.18,.23);
    note('bell',key,t+.013,.23,.17,-.41);
    if(i%2===0)rim(t,.52);
  });
  kick(end);noise(end,1.18,.34,.5,.75);
  [38,50,57,62,66,69,74].forEach((key,i)=>{
    note('keys',key,end+.009*i,.92,.19,i%2 ? .38:-.38);
    note('string',key,end,keys.length>=9?1.8:.94,.09,i%2?-.58:.58);
  });
  for(let i=0;i<keys.length;i++)coin(end+i*.069, [81,86,90,93][i%4],.066,rnd()-.5);
  await render(name,.27,.76);
}
