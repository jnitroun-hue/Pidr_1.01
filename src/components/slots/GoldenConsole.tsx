'use client';

import { cabinetCopy, spinWord, useSlotLocale } from '@/lib/slots/locale';
import { playGoldenControl } from '@/lib/slots/mustSound';
import type { GameConsoleProps } from './GameConsole';
import s from './GoldenConsole.module.css';

function SpinMark() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
      <g className={s.arrows}>
        <path d="M10 48C10 10 55 -4 81 20L89 12L89 39L62 39L72 29C53 10 21 21 10 48Z" />
        <path d="M90 52C90 90 45 104 19 80L11 88L11 61L38 61L28 71C47 90 79 79 90 52Z" />
      </g>
      <path fill="#ffcd62" d="M50 46C41 37 37 51 30 49Q25 48 30 44C18 47 29 69 50 55C71 69 82 47 70 44Q75 48 70 49C63 51 59 37 50 46Z"/>
    </svg>
  );
}

function BonusTicket() {
  return (
    <svg viewBox="0 0 144 72" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#ffda82" d="M13 1H131Q131 13 143 13V59Q131 59 131 71H13Q13 59 1 59V13Q13 13 13 1Z"/>
      <path fill="#6e0827" d="M15 3H129Q129 15 141 15V57Q129 57 129 69H15Q15 57 3 57V15Q15 15 15 3Z"/>
      <path fill="#bd1640" d="M16 5H128Q130 16 139 16V26L5 51V16Q14 16 16 5Z"/>
      <path fill="none" stroke="#ffd277" strokeOpacity=".7" d="M18 6H126Q128 17 138 18V54Q128 55 126 66H18Q16 55 6 54V18Q16 17 18 6Z"/>
      <path fill="#ffe89b" d="M12 36l4 -6 4 6 -4 6zm112 0 4 -6 4 6 -4 6z"/>
    </svg>
  );
}

export default function GoldenConsole(p: GameConsoleProps) {
  const { lang, social } = useSlotLocale();
  const c = cabinetCopy(lang, social);
  const ru = lang === 'ru';
  const action = p.replay
    ? p.replayStarted ? (ru ? 'Ещё раз' : 'Play Again') : (ru ? 'Смотреть' : 'Play')
    : spinWord(lang, p.gameId, 'КРУТИТЬ');
  const speed = p.speed === 'fast' ? c.speedFast : p.speed === 'mid' ? c.speedMid : c.speedSlow;
  const choose = ru ? 'Выбрать ставку' : social ? 'Choose play size' : 'Choose bet';
  const lines = ru ? p.winKey : p.winKey === 'Пути' ? c.ways : p.winKey === 'Поле' ? c.grid : c.lines;
  const price = <><span>{c.stake}</span><b data-slot-price>{p.stakeLabel}</b></>;

  return (
    <footer className={s.shell} data-skin={p.gameId} data-replay={p.replay || undefined}
      onClickCapture={event => {
        const button = (event.target as Element).closest('button');
        if (!button || button.disabled) return;
        const tone = button.dataset.tone;
        playGoldenControl(tone === 'spin' || tone === 'buy' || tone === 'step' ? tone : 'switch');
      }}>
      <div className={s.layout}>
        <div className={s.tools}>
          <button type="button" aria-label={c.info} title={c.info} onClick={p.onInfo}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2.1"/><path d="M9 10h4v10m-4 0h7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></svg>
          </button>
          <button type="button" aria-label={lines} title={lines} aria-pressed={p.showLines} onClick={p.onToggleLines}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
              <path d="M2 5l5 8 5-6 5 6 5-8M2 12l5 8 5-6 5 6 5-8"/>
            </svg>
          </button>
        </div>
        {!p.replay && <>
          <div className={s.features}>
            {p.allowBuy !== false &&
              <button type="button" className={s.ticket} data-tone="buy" disabled={p.locked} onClick={p.onBuy} aria-label={c.buy + ' ' + c.buyHint}>
                <BonusTicket/>
                <span>{c.buy}</span><strong>{c.buyHint}</strong>
              </button>}
            <button type="button" className={s.ante} disabled={p.locked || p.allowAnte === false}
              aria-pressed={p.ante} onClick={p.onAnte}>
              <span>{c.ante}</span> {p.ante ? c.anteOn : c.anteOff}
            </button>
          </div>
          <div className={s.balance}><span>{c.balance}</span><b data-slot-balance>{p.balanceLabel}</b></div>
        </>}
        <div className={s.win} data-hot={p.winHot || undefined} aria-live="polite">
          <span>{c.win}</span><b key={p.winLabel} data-slot-win>{p.winLabel}</b>
        </div>
        <div className={s.bet}>
          {p.replay ? price : <>
            <button type="button" className={s.choose} data-tone="step" disabled={p.locked} onClick={p.onOpenBets} aria-label={choose} title={choose}>
              {price}
            </button>
            <button type="button" className={s.max} data-tone="step" disabled={p.locked} aria-pressed={p.atMaxBet}
              aria-label={ru ? 'Максимальная ставка' : social ? 'Max play' : 'Max bet'} onClick={p.onMaxBet}>{c.maxBet}</button>
          </>}
        </div>
        {!p.replay && <div className={s.steps}>
          <button type="button" data-tone="step" disabled={p.locked} onClick={() => p.onBet(1)} aria-label={ru ? 'Больше' : social ? 'Increase play' : 'Increase bet'}>+</button>
          <button type="button" data-tone="step" disabled={p.locked} onClick={() => p.onBet(-1)} aria-label={ru ? 'Меньше' : social ? 'Decrease play' : 'Decrease bet'}>−</button>
        </div>}
        <button type="button" className={s.spin} data-tone="spin" aria-busy={p.spinning} disabled={p.spinning || p.allowSpin === false}
          aria-label={action + ' ' + p.stakeLabel} title={action} onClick={p.onSpin}>
          {p.replay ? <strong>{action}</strong> : <SpinMark/>}
        </button>
        <div className={s.modes}>
          {p.allowAuto !== false && !p.replay &&
            <button type="button" aria-label={c.auto} title={c.auto} aria-pressed={p.autoLeft > 0} onClick={p.onAuto}>
              {p.autoLeft > 0 ? <strong>{p.autoLeft}</strong> :
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 9A8.5 8.5 0 1 0 20 15M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M10 8l6 4-6 4z"/>
                </svg>}
            </button>}
          <button type="button" disabled={p.allowSpeed === false} aria-label={c.turbo + ' ' + speed} title={c.turbo + ' · ' + speed}
            data-speed={p.speed} aria-pressed={p.speed !== 'slow'} onClick={p.onSpeed}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2h8l-6 8h7L7 23l3-10H4z"/></svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
