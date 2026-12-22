'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cabinetCopy, useSlotLocale } from '@/lib/slots/locale';
import { playGoldenControl } from '@/lib/slots/mustSound';
import s from './GoldenShow.module.css';

export function GoldenLoading({poster, progress, note}: {poster: string; progress: number; note: string}) {
  return <main className={s.boot} data-golden="load">
    <img src={poster} fetchPriority="high" alt="Golden Must"/>
    <div className={s.loadFoot}>
      <div role="progressbar" aria-label={note} aria-valuenow={progress} className={s.track}>
        <i style={{width: progress + '%'}}/>
      </div>
      <b>{note}</b><small>NITROUN GAMES</small>
    </div>
  </main>;
}

export function GoldenDialog({title, onClose, children, nav, kind}: {
  title: string; onClose: () => void; children: ReactNode; nav?: ReactNode; kind: 'rules' | 'buy';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lang } = useSlotLocale();
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={ref} data-golden={kind} aria-label={title} className={s.dialog}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onKeyDown={e => e.stopPropagation()}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={s.paper} onClickCapture={e => {
      if ((e.target as Element).closest('button:enabled')) playGoldenControl('switch');
    }}>
      <div className={s.title}>
        <span>Golden Must</span>
        <h2>{title}</h2>
        <button type="button" aria-label={lang === 'en' ? 'Close' : 'Закрыть'} onClick={onClose}>×</button>
      </div>
      {children}
      {nav}
    </div>
  </dialog>;
}

type BuyProps = {
  money: (n: number) => string; bet: number; balance: number | null;
  regular: boolean; top: boolean; onClose: () => void; onActivate: (tier: 'regular' | 'top') => void;
};

export function GoldenBuy({money, bet, balance, regular, top, onClose, onActivate}: BuyProps) {
  const { lang, social } = useSlotLocale();
  const en = lang === 'en';
  const [selected, setSelected] = useState<number | null>(null);
  const options = [
    { name: en ? 'Golden Rain' : 'Золотой дождь', cost: 100, floor: 10, enabled: regular,
      desc: en ? '3 Stars · 6–15 free spins' : '3 звезды · 6–15 фриспинов' },
    { name: en ? 'Super Golden Rain' : 'Супердождь', cost: 500, floor: 50, enabled: top,
      desc: en ? '4 Stars · 1 curtain from the start' : '4 звезды · 1 штора со старта' },
  ];
  return <GoldenDialog kind="buy" title={selected !== null ? (en ? 'Confirm' : 'Подтверждение') : (en ? 'Features' : 'Бонусная игра')} onClose={onClose}>
    <div key={selected} className={s.scroll}>
      <div className={s.summary}>
        <span>{en ? (social ? 'Play size' : 'Base bet') : 'Базовая ставка'}<b>{money(bet)}</b></span>
        <span>{en ? 'Balance' : 'Баланс'}<b>{balance == null ? '—' : money(balance)}</b></span>
      </div>
      <div className={s.choices} data-confirm={selected !== null || undefined}>
        {options.map((opt, index) => {
          if (selected !== null && index !== selected) return null;
          const amount = bet * opt.cost;
          const low = balance != null && balance < amount;
          return <div key={index} className={s.choice} data-ruby={index || undefined}>
            <div className={s.banner} aria-hidden="true"/>
            <div className={s.details}>
              <h3>{opt.name}</h3>
              <p>{opt.desc}</p>
              <div>{en ? 'Minimum win' : 'Мин. выигрыш'} <b>{money(bet * opt.floor)}</b></div>
              <strong>{money(amount)} <small>×{opt.cost}</small></strong>
            </div>
            <button type="button" disabled={!opt.enabled || low}
              onClick={() => selected === null ? setSelected(index) : onActivate(index ? 'top' : 'regular')}>
              {!opt.enabled ? (en ? 'Unavailable' : 'Недоступно') : low ? (en ? 'Low balance' : 'Не хватает средств')
                : selected === null ? (en ? 'Activate' : 'Выбрать')
                : (en ? (social ? 'Play for ' : 'Confirm for ') : 'Подтвердить за ') + money(amount)}
            </button>
          </div>;
        })}
      </div>
      {selected === null ? <p className={s.note}>{en ? 'Select a feature to review the amount before confirming.' : 'Перед запуском нужно подтвердить стоимость.'}</p>
        : <button type="button" className={s.cancel} onClick={() => setSelected(null)}>{en ? 'Back' : 'Назад к выбору'}</button>}
    </div>
  </GoldenDialog>;
}

export function GoldenIntro({stars, onStart}: {stars: number; onStart: () => void}) {
  const { lang } = useSlotLocale();
  const en = lang === 'en';
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const title = stars >= 5 ? 'Hot Mod' : stars === 4 ? (en ? 'Super Golden Rain' : 'Супердождь') : (en ? 'Golden Rain' : 'Золотой дождь');
  return <dialog ref={ref} className={s.dialog + ' ' + s.intro} data-golden="intro" aria-label={title}
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>e.preventDefault()}>
    <div className={s.paper}>
      <div className={s.scroll}>
        <div className={s.choice} data-ruby={stars >= 4 || undefined}>
          <div className={s.banner} aria-hidden="true"/>
          <div className={s.details}>
            <h3>{title}</h3>
            <p>{en ? 'Throw the ace to reveal the number of free spins and the minimum curtain multiplier.' : 'Бросьте туза, чтобы узнать число бесплатных вращений и минимальный множитель шторы.'}</p>
          </div>
          <button type="button" onClick={onStart}>{en ? 'To the curtain' : 'К шторе'}</button>
        </div>
      </div>
    </div>
  </dialog>;
}

export function GoldenResult({amount, multiple, capped, spins, onClose}: {
  amount: string; multiple: number; capped: boolean; spins?: string; onClose: () => void;
}) {
  const { lang, social } = useSlotLocale();
  const c = cabinetCopy(lang, social);
  const en = lang === 'en';
  const title = capped ? c.maxWin : spins ? (en ? 'Congratulations!' : 'Поздравляем!')
    : multiple >= 500 ? c.sensational : multiple >= 100 ? c.epic : multiple >= 50 ? c.mega : c.big;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={ref} className={s.result} data-golden="result" aria-label={title}
    onCancel={e => { e.preventDefault(); onClose(); }} onKeyDown={e => e.stopPropagation()}>
    <button type="button" onClick={onClose}>
      <span className={s.burst} aria-hidden="true">{Array.from({ length: 22 }, (_, i) =>
        <i key={i} style={{left: (i * 37 % 100) + '%', animationDelay: -(i * .53 % 3) + 's', animationDuration: 2.4 + i % 4 * .42 + 's'}}/>)}</span>
      <span className={s.marquee}>
        <span className={s.words}>
          <b style={{fontSize: Math.min(7.1, 90 / title.length) + 'cqw'}}>{title}</b>
          <em>{en ? 'You won' : 'Вы выиграли'}</em>
          <strong style={{fontSize: Math.min(10, 94 / amount.length) + 'cqw'}}>{amount}</strong>
          <span>{spins || '×' + Number(multiple.toFixed(2))}</span>
        </span>
      </span>
      <small>{en ? 'Click anywhere to continue' : 'Нажмите в любом месте, чтобы продолжить'}</small>
    </button>
  </dialog>;
}
