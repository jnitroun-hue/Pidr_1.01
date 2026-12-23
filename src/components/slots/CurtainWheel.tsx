'use client';

import { useEffect, useRef, useState } from 'react';
import { slotArt } from '@/lib/slots/art';
import { CURTAIN_WHEEL } from '@/lib/slots/games';
import { useSlotLocale } from '@/lib/slots/locale';
import { playMustWheel, unlockMustSound } from '@/lib/slots/mustSound';
import s from './CurtainWheel.module.css';

type Props = { index: number; stars?: number; auto: boolean; onDone: () => void };
type Phase = 'ready' | 'turning' | 'landed';
const angle = 360 / CURTAIN_WHEEL.length;
const arc = Math.PI / CURTAIN_WHEEL.length;
const x = 181 * Math.sin(arc), y = -181 * Math.cos(arc);
const wedge = `M0 0 L${-x} ${y} A181 181 0 0 1 ${x} ${y} Z`;
const duration = 2550;

export default function CurtainWheel({ index, stars = 3, auto, onDone }: Props) {
  const {lang} = useSlotLocale();
  const en = lang === 'en';
  const ref = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const [phase,setPhase] = useState<Phase>('ready');
  const landed = phase === 'landed';
  const won = CURTAIN_WHEEL[index];
  // The outcome is part of the round. The dial only reveals that exact segment.
  const rotation = 3 * 360 - index * angle;
  const name = en ? 'Golden Rain' : 'Золотой дождь';

  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  },[]);

  function launch() {
    if (started.current) return;
    started.current = true;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setPhase(reduce ? 'landed' : 'turning');
    void unlockMustSound().then(() => playMustWheel(reduce ? 400 : duration));
  }

  useEffect(() => {
    if (phase === 'turning') {
      const fallback = window.setTimeout(() => setPhase('landed'),duration + 120);
      return () => window.clearTimeout(fallback);
    }
    if (!auto) return;
    const timer = window.setTimeout(landed ? onDone : launch, landed ? 1400 : 500);
    return () => window.clearTimeout(timer);
  },[auto,phase,landed,onDone]);

  return <dialog ref={ref} aria-label={name} className={s.show} data-golden="wheel" data-state={phase}
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>e.preventDefault()}>
    <div className={s.stage}>
      <div className={s.head}>
        <small>{stars >= 5 ? 'Hot Mod' : stars === 4 ? (en ? 'Super' : 'Супербонус') : 'Golden Must'}</small>
        <h2>{name}</h2>
      </div>
      <div className={s.dial}>
        <svg viewBox="-200 -200 400 400" className={s.disc} aria-hidden="true"
          onTransitionEnd={e=>{ if(e.target===e.currentTarget && phase==='turning') setPhase('landed'); }}
          style={{transform: 'rotate(' + (phase==='ready' ? -angle/2 : rotation) + 'deg)', transitionDuration: duration+'ms'}}>
          <defs>
            {['#d41f47','#452163','#ffb538'].map((color,i)=>
              <radialGradient id={'gm-wedge-'+i} key={color} gradientUnits="userSpaceOnUse" cx="0" cy="-134" r="115">
                <stop stopColor={color}/><stop offset="1" stopColor={['#53051b','#160a2c','#bb4208'][i]}/>
              </radialGradient>)}
          </defs>
          {CURTAIN_WHEEL.map((item,i) => {
            const lit = landed && index === i;
            return <g key={item.label} transform={'rotate('+i*angle+')'} data-option={i} data-selected={lit || undefined}>
              <path d={wedge} fill={'url(#gm-wedge-'+(lit?2:i%2)+')'} stroke="#ffd681" strokeWidth="1.6"/>
              <path d="M-19 -116h38" stroke="#ffe0a2" strokeWidth="1.3" opacity=".8"/>
              <text y="-127" fontSize="42" fill="#fff5ce">{item.spins}</text>
              <text y="-88" fontSize="22" fill="#ffdf81">×{item.min}</text>
            </g>;
          })}
          <circle r="178" fill="none" stroke="#ffe8b1" strokeWidth="1"/>
        </svg>
        <svg className={s.rim} viewBox="-200 -200 400 400" aria-hidden="true">
          {Array.from({length:40},(_,i)=><circle key={i} transform={'rotate('+i*9+')'} cy="-190" r="3.3" />)}
        </svg>
        <div className={s.hub}><img src={slotArt('golden-must','wild')} alt=""/></div>
        <div className={s.arrow}/>
      </div>
      <div className={s.footer}>
        <div className={s.award} aria-live="polite">
          <div><b>{landed ? won.spins : '6–15'}</b>{en ? 'Free spins' : 'Фриспины'}</div>
          <div><b>{landed ? '×'+won.min : '×2–×50'}</b>{en ? 'Curtain minimum' : 'Минимум шторы'}</div>
        </div>
        <button type="button" disabled={phase==='turning'} onClick={landed ? onDone : launch}>
          {landed ? (en ? 'To the spins' : 'К вращениям') : phase==='turning'
            ? (en ? 'Spinning…' : 'Вращение…') : (en ? 'Reveal' : 'Крутить колесо')}
        </button>
      </div>
    </div>
  </dialog>;
}
