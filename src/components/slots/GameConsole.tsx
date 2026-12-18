'use client';

import { cabinetCopy, spinWord, useSlotLocale } from '@/lib/slots/locale';
import type { ReelSpeed } from '@/lib/slots/speed';
import standard from './GameConsole.module.css';
import golden from './GoldenConsole.module.css';
import { playGoldenControl } from '@/lib/slots/mustSound';

type Props = {
  gameId: string;
  locked: boolean;
  spinning: boolean;
  showLines: boolean;
  ante: boolean;
  autoLeft: number;
  speed: ReelSpeed;
  stakeLabel: string;
  balanceLabel: string;
  winLabel: string;
  winHot: boolean;
  allowSpeed?: boolean;
  allowAnte?: boolean;
  allowSpin?: boolean;
  allowBuy?: boolean;
  allowAuto?: boolean;
  replay?: boolean;
  replayStarted?: boolean;
  onBuy: () => void;
  onToggleLines: () => void;
  onSpin: () => void;
  onAuto: () => void;
  onInfo: () => void;
  onSpeed: () => void;
  onAnte: () => void;
  onBet: (dir: -1 | 1) => void;
  onMaxBet: () => void;
  atMaxBet: boolean;
  onOpenBets: () => void;
  winKey: string;
};

type Theme = {
  spin: string;
  bg: string;
  panel: string;
  accent: string;
  ink: string;
  text: string;
};

const THEME: Record<string, Theme> = {
  'golden-must': { spin: 'КРУТИТЬ', bg: '#140c08', panel: '#3a2412', accent: '#f5c518', ink: '#2a1608', text: '#fff6d8' },
  'hex-vault': { spin: 'ОТКРЫТЬ', bg: '#100c0a', panel: '#2c2118', accent: '#fb923c', ink: '#1c1008', text: '#ffedd5' },
  'oak-fortune': { spin: 'КРУТИТЬ', bg: '#0c140c', panel: '#1c3016', accent: '#a3e635', ink: '#14240c', text: '#ecfccb' },
  'neon-river': { spin: 'ПУСК', bg: '#041018', panel: '#0c3040', accent: '#22d3ee', ink: '#042028', text: '#cffafe' },
  'limitless-city': { spin: 'ИГРАТЬ', bg: '#12060c', panel: '#3a1020', accent: '#fb7185', ink: '#1a0610', text: '#ffe4e6' },
  'green-arrow': { spin: 'ЗАЛП', bg: '#0c140e', panel: '#16321c', accent: '#4ade80', ink: '#052e16', text: '#dcfce7' },
  'fairy-glade': { spin: 'КРУТИТЬ', bg: '#140816', panel: '#3a1844', accent: '#e879f9', ink: '#2a1030', text: '#fae8ff' },
  'ash-dragon': { spin: 'ОГОНЬ', bg: '#140806', panel: '#3a140c', accent: '#fdba74', ink: '#2a0c08', text: '#ffedd5' },
  'frost-queen': { spin: 'КРУТИТЬ', bg: '#071018', panel: '#123044', accent: '#7dd3fc', ink: '#082f49', text: '#e0f2fe' },
  'mad-dj': { spin: 'БИТ', bg: '#120818', panel: '#2a1040', accent: '#e879f9', ink: '#1a0a24', text: '#fae8ff' },
};

export default function GameConsole(props: Props) {
  const isGolden = props.gameId === 'golden-must';
  const styles = isGolden ? golden : standard;
  const theme = THEME[props.gameId] ?? THEME['golden-must'];
  const { lang, social } = useSlotLocale();
  const copy = cabinetCopy(lang, social);
  const speedLabel = props.speed === 'fast' ? copy.speedFast : props.speed === 'mid' ? copy.speedMid : copy.speedSlow;
  const keyLabel = lang === 'ru' ? props.winKey : props.winKey === 'Пути' ? copy.ways : props.winKey === 'Поле' ? copy.grid : copy.lines;
  return (
    <footer
      className={styles.shell}
      data-skin={props.gameId}
      data-replay={props.replay || undefined}
      onClickCapture={isGolden ? event => {
        const button = (event.target as Element).closest('button');
        if (!button || button.disabled) return;
        playGoldenControl(button.classList.contains(golden.spin) ? 'spin'
          : button.classList.contains(golden.buy) ? 'buy'
          : button.closest('.' + golden.stake) ? 'step' : 'switch');
      } : undefined}
      style={{
        ['--bg' as string]: theme.bg,
        ['--panel' as string]: theme.panel,
        ['--accent' as string]: theme.accent,
        ['--ink' as string]: theme.ink,
        ['--text' as string]: theme.text,
      }}
    >
      <div className={styles.fit}>
        <div className={styles.meter}>
          {!props.replay && <span>{copy.balance}<b data-slot-balance>{props.balanceLabel}</b></span>}
          <span className={props.winHot ? styles.hot : ''}>{copy.win}<b data-slot-win>{props.winLabel}</b></span>
          <span>{copy.stake}<b data-slot-price>{props.stakeLabel}</b></span>
        </div>
        <div className={styles.play}>
          {props.allowBuy !== false ? (
            <button type="button" className={styles.buy} data-skin={props.gameId} disabled={props.locked} onClick={props.onBuy}>
              {isGolden && <svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 5l7 6 6-9 6 9 7-6-4 13H7zM8 22h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>}
              <b>{copy.buy}</b>
              <small>{copy.buyHint}</small>
            </button>
          ) : null}
          <button type="button" className={styles.spin} aria-busy={props.spinning} disabled={props.spinning || props.allowSpin === false} onClick={props.onSpin}>
            {isGolden && <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 18A15 15 0 0 1 32 11l2 3m0-9v9h-9M35 22A15 15 0 0 1 8 29l-2-3m0 9v-9h9"/></svg>}
            <b>{props.spinning ? '…' : (props.replay ? (props.replayStarted ? (lang === 'en' ? 'Play Again' : 'Ещё раз') : (lang === 'en' ? 'Play' : 'Смотреть')) : spinWord(lang, props.gameId, theme.spin))}</b>
            <small>{props.stakeLabel}</small>
          </button>
          <div className={styles.stake} style={props.replay ? { visibility: 'hidden' } : undefined}>
            <button type="button" disabled={props.locked || props.replay} onClick={() => props.onBet(1)} aria-label={lang === 'en' ? (social ? 'Increase play' : 'Increase bet') : 'Больше'}>+</button>
            <button type="button" className={styles.stakeValue} disabled={props.locked} onClick={props.onOpenBets} aria-label={lang === 'en' ? (social ? 'Choose play size' : 'Choose bet') : 'Выбрать ставку'}>
              <b>{props.stakeLabel}</b>
              <small>{copy.stakeHint}</small>
            </button>
            <button type="button" disabled={props.locked} onClick={() => props.onBet(-1)} aria-label={lang === 'en' ? (social ? 'Decrease play' : 'Decrease bet') : 'Меньше'}>−</button>
            <button
              type="button"
              className={`${styles.maxBet} ${props.atMaxBet ? styles.on : ''}`}
              disabled={props.locked}
              aria-pressed={props.atMaxBet}
              aria-label={lang === 'ru' ? 'Максимальная ставка' : social ? 'Max play' : 'Max bet'}
              onClick={props.onMaxBet}
            >
              {copy.maxBet}
            </button>
          </div>
        </div>
        <div className={styles.tools}>
          <button type="button" className={props.ante ? styles.on : ''} disabled={props.locked || props.replay || props.allowAnte === false} aria-pressed={props.ante} onClick={props.onAnte} style={props.replay ? { visibility: 'hidden' } : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 6.4H21l-5.4 4 2.1 6.6L12 16.8 6.3 20l2.1-6.6L3 9.4h6.8z" /></svg>
            <b>{copy.ante}</b>
            <small>{props.ante ? copy.anteOn : copy.anteOff}</small>
          </button>
          <button type="button" className={props.speed === 'fast' ? styles.on : props.speed === 'mid' ? styles.warm : ''} disabled={props.allowSpeed === false} aria-pressed={props.speed !== 'slow'} onClick={props.onSpeed}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 10-14h-7l0-6z" /></svg>
            <b>{copy.turbo}</b>
            <small>{speedLabel}</small>
          </button>
          {props.allowAuto !== false ? (
            <button type="button" className={props.autoLeft ? styles.on : ''} onClick={props.onAuto} aria-label={copy.auto}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a7 7 0 0 1 6.3 4H16v2h6V5h-2v2.1A9 9 0 1 0 21 13h-2a7 7 0 1 1-7-8z" /></svg>
              <b>{copy.auto}</b>
              <small>{props.autoLeft || copy.autoHint}</small>
            </button>
          ) : null}
          <button type="button" className={props.showLines ? styles.on : ''} aria-pressed={props.showLines} onClick={props.onToggleLines}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z" /></svg>
            <b>{keyLabel}</b>
            <small>{props.showLines ? copy.on : copy.off}</small>
          </button>
          <button type="button" onClick={props.onInfo} aria-label={copy.info}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z" /></svg>
            <b>{copy.info}</b>
            <small>{copy.infoHint}</small>
          </button>
        </div>
      </div>
    </footer>
  );
}
