'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { slotArt } from '@/lib/slots/art';
import { playMustCurtain, playMustLand } from '@/lib/slots/mustSound';
import { isReelHeld, type ReelSpeed } from '@/lib/slots/speed';
import { useSlotLocale } from '@/lib/slots/locale';
import { getSlotGame } from '@/lib/slots/games';
import { symbolLabel } from '@/lib/slots/i18n';
import s from './GoldenReel.module.css';

const game = getSlotGame('golden-must')!;
const symbols = new Map(game.symbols.map(symbol => [symbol.id, symbol]));

// The player and the visual strip share the same landing clock, even with locked reels.
export function goldenLanding(speed: ReelSpeed, order: number, bonus: boolean, anticipation: number) {
  if (speed === 'fast') return 240 + order * 28;
  const normal = speed === 'slow';
  return (normal ? 630 : 390) + order * (normal ? 154 : 89)
    + (bonus ? 0 : Math.min(anticipation, normal ? 740 : 380));
}

type Props = {
  reelIndex: number; landed: string[]; locked?: boolean[]; rolling: boolean;
  speed: ReelSpeed; bonus: boolean; extraMs?: number; priorExtra?: number;
  playIndex?: number; highlight: boolean[]; curtain?: number | null;
};

const SymbolFace = memo(function SymbolFace({id,lit,lang}: {id: string; lit: boolean; lang: 'en' | 'ru'}) {
  const [attempt,setAttempt] = useState(0);
  const symbol = symbols.get(id);
  const label = symbol ? symbolLabel(game,symbol,lang) : id;
  return <div className={s.cell} data-face={id} data-lit={lit || undefined}>
    {attempt < 2 ? <img src={slotArt(game.id,id) + (attempt ? '?retry=1' : '')} draggable={false}
      alt={label} decoding="sync" onError={()=>setAttempt(attempt+1)}/> : <span>{label}</span>}
    {id === 'wild' && <b>WILD</b>}
  </div>;
});

function Velvet({mult, speed}: {mult: number; speed: ReelSpeed}) {
  useEffect(() => { playMustCurtain(); }, []);
  return <div className={s.velvet} data-curtain={mult} data-speed={speed}>
    <div className={s.fabric}><i/></div>
    <div className={s.prize}>
      <img src={slotArt(game.id,'wild')} alt="" draggable={false}/>
      <b>WILD</b>
      <strong>×{mult}</strong>
    </div>
  </div>;
}

export default function GoldenReel({reelIndex, landed, locked, rolling, speed, bonus, extraMs=0,
  priorExtra=0, playIndex=reelIndex, highlight, curtain}: Props) {
  const {lang} = useSlotLocale();
  const previous = useRef(landed);
  const moving = rolling && !isReelHeld(locked);
  const duration = goldenLanding(speed,playIndex,bonus,priorExtra+extraMs);
  useEffect(() => {
    if (!moving) previous.current = landed;
  }, [moving,landed]);
  useEffect(() => {
    if (!moving || (speed === 'fast' && playIndex > 0)) return;
    const timer = window.setTimeout(()=>playMustLand(reelIndex),duration*.94);
    return () => window.clearTimeout(timer);
  },[moving, duration, reelIndex, speed, playIndex]);

  // Both ends are complete columns. No blank spacer or invisible symbols during a spin.
  const strip = moving ? [...landed, ...previous.current, ...previous.current] : landed;
  return <div className={s.window} data-golden-reel={reelIndex} data-moving={moving || undefined}>
    <div className={moving ? s.rolling : undefined} style={{animationDuration:duration+'ms'}}>
      {strip.map((id,i)=><SymbolFace key={i+'-'+id} id={id} lang={lang} lit={!rolling && highlight[i]}/>)}
    </div>
    {curtain != null && !moving && <Velvet key={curtain} mult={curtain} speed={speed}/>}
  </div>;
}
