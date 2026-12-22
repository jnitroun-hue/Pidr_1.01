'use client';

import { useState } from 'react';
import {
  CURTAIN_MULTIPLIERS,
  HOLD_WIN_GRAND,
  HOLD_WIN_VALUES,
  lineCoinWin,
  triggerSymbol,
  WAYS_DIVISOR,
  wayCoinWin,
  WHEEL_LEVEL_1,
  WHEEL_LEVEL_2,
  type SlotGame,
  type SlotSymbol,
} from '@/lib/slots/games';
import { slotArt, slotHero } from '@/lib/slots/art';
import { bonusRule, bonusTitle, bonusTop, featureLines, gameMood, socialSlotText, symbolLabel, volatilityLabel } from '@/lib/slots/i18n';
import { useSlotLocale } from '@/lib/slots/locale';
import { formatStake } from '@/lib/slots/stakeClient';
import { PUBLISHED } from '@/lib/slots/published';

const STAKE_DISCLAIMER = 'Malfunction voids all wins and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser. TM and © 2026 Engine.';

function modeTitle(name: string, en: boolean): string {
  if (name === 'base') return en ? 'Base' : 'База';
  if (name === 'ante') return en ? 'Ante' : 'Анте';
  if (name === 'feature') return en ? 'Feature' : 'Бонус';
  if (name === 'super') return en ? 'Super feature' : 'Супер-бонус';
  return name;
}
import GoldenRules from './GoldenRules';
import styles from './SlotInfo.module.css';

type Props = { engineCurrency?: string; game: SlotGame; bet: number; gram: boolean; onClose: () => void };

function formatPay(value: number, gram: boolean): string {
  if (gram) return (value / 100).toFixed(2);
  return String(Math.round(value));
}

function payout(game: SlotGame, bet: number, pays: number, symbol: SlotSymbol): number {
  if (symbol.scatter || symbol.orb || symbol.bonusCoin || symbol.mystery) return Math.round(bet * pays);
  if (game.mechanic === 'ways') return wayCoinWin(bet, pays);
  if (game.mechanic === 'scatter-pays' || game.mechanic === 'cluster') return Math.round(bet * pays);
  return lineCoinWin(bet, Math.max(1, game.lines.length), pays);
}

function moneyPlain(value: number, gram: boolean): string {
  if (gram) return (value / 100).toFixed(2);
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function mathRule(game: SlotGame, bet: number, gram: boolean): string {
  if (game.id === 'mad-dj') {
    return 'Поле 5×5. Кластер из 5–7, 8–11 и 12+ одинаковых символов, соединённых сторонами, платит от всей ставки. Дикий входит в кластер. Бомба, стрелки Ways и Nudge сами не платят: бомба красит соседей и становится дикой, стрелка режет свою строку, Nudge умножает кластер на своём барабане. Множители нескольких затронутых барабанов перемножаются, каждый один раз: x2 и x3 дают x6.';
  }
  if (game.mechanic === 'lines' || game.mechanic === 'both-ways') {
    const lines = game.lines.length;
    const lineBet = moneyPlain(bet / lines, gram);
    const side = game.mechanic === 'both-ways'
      ? ' Та же линия считается справа налево отдельно. Если комбинация закрыла все барабаны, линия платит один раз, без второй выплаты.'
      : ' Считается только слева направо.';
    return `${lines} фиксированных линий на поле ${game.reels}×${game.rows}. Ставка на линию = общая ставка / ${lines} = ${lineBet}. Выигрыш линии = коэффициент символа × ставка на линию, округление до целой монеты. Нужно минимум 3 одинаковых.${side} Вайлд заменяет любой символ, кроме скаттера. Линия из одних вайлдов платит как самый дорогой обычный символ. Множители вайлдов на выигрышных клетках перемножаются. Скаттер линию рвёт и платит отдельно от всей ставки: числа в его карточке — это 3, 4 и 5 скаттеров.`;
  }
  if (game.mechanic === 'ways') {
    const ways = game.rows ** game.reels;
    return `Поле ${game.reels}×${game.rows}, до ${ways} путей слева направо: символ на соседних барабанах в любом ряду. Выигрыш = коэффициент × (ставка / ${WAYS_DIVISOR}) × число путей, до целой монеты. Числа в таблице — за один путь. Вайлд увеличивает число путей. Скаттер платит от всей ставки и пути не занимает.`;
  }
  if (game.mechanic === 'scatter-pays') {
    return `Поле ${game.reels}×${game.rows}. Платит 8–9, 10–11 и 12+ одинаковых символов где угодно, от всей ставки. Шар заменяет любой символ и прибавляет свои клетки к счётчику, а выигрыш умножается на сумму шаров, которые в нём участвовали.`;
  }
  return `Поле ${game.reels}×${game.rows}. Платит кластер из 5–7, 8–11 и 12+ одинаковых символов, соединённых сторонами, от всей ставки. Вайлд входит в кластер.`;
}

function mathRuleEn(game: SlotGame, bet: number, gram: boolean): string {
  if (game.id === 'mad-dj') {
    return 'A 5×5 board. A cluster of 5–7, 8–11 and 12+ matching symbols connected by sides pays from the whole stake. Wild joins the cluster. The bomb, Ways arrows and Nudge do not pay on their own: the bomb paints its neighbours and becomes wild, an arrow cuts its row, and Nudge multiplies a cluster on its reel. Multipliers on different reels touched by a cluster multiply together, once per reel: x2 and x3 give x6.';
  }
  if (game.mechanic === 'lines' || game.mechanic === 'both-ways') {
    const lines = game.lines.length;
    const lineBet = moneyPlain(bet / lines, gram);
    const side = game.mechanic === 'both-ways'
      ? ' The same line also pays right to left. A line that fills every reel pays once.'
      : ' Lines pay left to right only.';
    return `${lines} fixed lines on a ${game.reels}×${game.rows} board. Line bet = total play / ${lines} = ${lineBet}. A line win is the symbol coefficient times the line bet, rounded to a whole coin. Minimum 3 of a kind.${side} Wild stands in for every symbol except scatter. A wild-only line pays the richest regular symbol. Wild multipliers multiply. Scatter breaks the line and pays from the total play: the card shows 3, 4 and 5 scatters.`;
  }
  if (game.mechanic === 'ways') {
    const ways = game.rows ** game.reels;
    return `${game.reels}×${game.rows}, up to ${ways} ways left to right. Win = coefficient × (play / ${WAYS_DIVISOR}) × ways, rounded to a whole coin. The table is for one way. Scatter pays from the total play and does not take a way.`;
  }
  if (game.mechanic === 'scatter-pays') {
    return `${game.reels}×${game.rows}. Pays 8–9, 10–11 and 12+ matching symbols anywhere, from the total play. The orb stands in and adds its cells, and the win is multiplied by the orbs in it.`;
  }
  return `${game.reels}×${game.rows}. A cluster of 5–7, 8–11 and 12+ matching symbols connected by sides pays from the total play. Wild joins the cluster.`;
}

function payHint(game: SlotGame, symbol: SlotSymbol, en: boolean): string {
  if (en) {
    if (symbol.scatter) return game.id === 'green-arrow' ? '3 starts the volley, 4 starts the range. Pays for 3 / 4 / 5 from the total play' : `${game.trigger}+ starts the feature. Pays for 3 / 4 / 5 from the total play`;
    if (symbol.bonusCoin) return `${game.trigger}+ starts the feature. Does not pay on lines`;
    if (symbol.wild && symbol.multiplier) return `wild and multiplier x${symbol.multiplier}`;
    if (symbol.wild && game.bonus.kind === 'sticky-reels') return 'wild. A curtain covers the whole reel';
    if (symbol.bomb) return 'Blows up every cell one step away. Those cells become one symbol, and the bomb becomes wild';
    if (symbol.way === 'left') return 'Cuts ordinary symbols on its row, to the left, then becomes wild';
    if (symbol.way === 'right') return 'Cuts ordinary symbols on its row, to the right, then becomes wild';
    if (symbol.nudge) return 'Opens a record on its reel. The DJ stops it on x2, x3, x5, x8 or x10';
    if (symbol.wild) return 'wild: stands in for every symbol except scatter';
    if (symbol.orb) return 'wild and a multiplier for the symbols it hits';
    if (symbol.mystery) return 'opens into one shared symbol';
    if (game.mechanic === 'scatter-pays') return '8–9 / 10–11 / 12+, from the total play';
    if (game.mechanic === 'cluster') return '5–7 / 8–11 / 12+, from the total play';
    if (game.mechanic === 'ways') return '3 / 4 / 5 reels, per way';
    return '3 / 4 / 5 on a line';
  }
  if (symbol.scatter) return game.id === 'green-arrow' ? '3 — залп, 4 — тир. Выплата за 3 / 4 / 5 от всей ставки' : `${game.trigger}+ открывают бонус. Выплата за 3 / 4 / 5 от всей ставки`;
  if (symbol.bonusCoin) return `${game.trigger}+ открывают бонус. По линиям не платит`;
  if (symbol.wild && symbol.multiplier) return `вайлд и множитель x${symbol.multiplier}`;
  if (symbol.wild && game.bonus.kind === 'sticky-reels') return 'вайлд. Штора закрывает весь барабан';
  if (symbol.bomb) return 'Взрывает клетки в радиусе одной. Они становятся одним символом, бомба — дикой';
  if (symbol.way === 'left') return 'Режет обычные символы своей строки влево и сама становится дикой';
  if (symbol.way === 'right') return 'Режет обычные символы своей строки вправо и сама становится дикой';
  if (symbol.nudge) return 'Открывает пластинку на своём барабане. Диджей останавливает x2, x3, x5, x8 или x10';
  if (symbol.wild) return 'вайлд: заменяет символы, кроме скаттера';
  if (symbol.orb) return 'вайлд и множитель символов, с которыми сыграл';
  if (symbol.mystery) return 'раскрывается в один общий символ';
  if (game.mechanic === 'scatter-pays') return '8–9 / 10–11 / 12+, от всей ставки';
  if (game.mechanic === 'cluster') return '5–7 / 8–11 / 12+, от всей ставки';
  if (game.mechanic === 'ways') return '3 / 4 / 5 барабана, за 1 путь';
  return '3 / 4 / 5 в линии';
}

function symbolRank(symbol: SlotSymbol): number {
  if (symbol.scatter || symbol.bonusCoin) return 0;
  if (symbol.wild && symbol.multiplier) return 1;
  if (symbol.wild) return 2;
  if (symbol.orb || symbol.mystery) return 3;
  return 4;
}

const MECHANIC: Record<SlotGame['mechanic'], { title: string; text: string }> = {
  lines: { title: 'Линии', text: 'Одинаковые символы слева направо по фиксированным линиям. Скаттер платит от всей ставки, остальные — от ставки на линию.' },
  'both-ways': { title: 'Линии в обе стороны', text: 'Одинаковые символы считаются и слева направо, и справа налево. Одна линия может заплатить дважды.' },
  ways: { title: 'Пути · 1024 ways', text: 'Одинаковые символы на соседних барабанах слева направо, в любом ряду. Чем больше способов собрать символ, тем выше выплата.' },
  'scatter-pays': { title: 'Поле 6×5', text: 'Платит 8 и больше одинаковых символов где угодно. Выигрыш подсвечивается и лопается, сверху падают новые. Шар заменяет любой символ и умножает те, с которыми сыграл.' },
  cluster: { title: 'Кластеры 6×6', text: 'Платит 5 и больше одинаковых символов, соединённых по сторонам. Выигрышный кластер исчезает, сверху падают новые.' },
};

const MECHANIC_EN: Record<SlotGame['mechanic'], { title: string; text: string }> = {
  lines: { title: 'Lines', text: 'Matching symbols left to right on fixed lines. Scatter pays from the total play. Everything else pays from the line bet.' },
  'both-ways': { title: 'Lines both ways', text: 'Matching symbols count left to right and right to left. One line can pay twice.' },
  ways: { title: 'Ways · 1024 ways', text: 'Matching symbols on neighbouring reels, left to right, on any row. More ways mean a bigger win.' },
  'scatter-pays': { title: 'Board 6×5', text: 'Pays 8 or more matching symbols anywhere. The win lights up and breaks, and new symbols fall. The orb stands in and multiplies the symbols it hits.' },
  cluster: { title: 'Clusters 6×6', text: 'Pays 5 or more matching symbols connected by sides. The winning cluster disappears and new symbols fall.' },
};

export default function SlotInfo({ game, bet, gram, engineCurrency, onClose }: Props) {
  const { lang, social } = useSlotLocale();
  const en = lang === 'en';
  const say = (text: string) => (social ? socialSlotText(text) : text);
  const mathDescription = engineCurrency && game.id === 'golden-must'
    ? (en
      ? '25 lines pay from left to right with three or more matching symbols. A line pays its coefficient times the base play size divided by 25. Wild replaces every symbol except Star. A line of only Wilds pays as Crown. Curtain values on winning cells add once per reel, up to 10×. For example, 4× and 8× on one line give a 10× line factor. Stars pay from the whole play size. The round stops at its maximum win.'
      : '25 линий платят слева направо за три и более одинаковых символа. Выплата линии равна коэффициенту, умноженному на базовую ставку и делённому на 25. Вайлд заменяет любой символ, кроме звезды. Линия из одних вайлдов платит как корона. Значения штор на выигравших клетках складываются по одному разу за барабан до ×10. Например, ×4 и ×8 на одной линии дают ×10. Звёзды платят от всей базовой ставки. Раунд заканчивается при достижении максимального выигрыша.')
    : (en ? mathRuleEn : mathRule)(game, bet, gram);
  const [page, setPage] = useState(0);
  const pages = 4;
  const mechanic = game.id === 'mad-dj'
    ? (en
      ? { title: 'Clusters 5×5', text: 'Five or more matching symbols connected by sides pay from the whole stake, then burst. New symbols fall in. A bomb, a Ways arrow and Nudge play before the count.' }
      : { title: 'Кластеры 5×5', text: 'Пять и больше одинаковых символов, соединённых сторонами, платят от всей ставки и лопаются. Сверху падают новые. Бомба, стрелка Ways и Nudge срабатывают до подсчёта.' })
    : (en ? MECHANIC_EN : MECHANIC)[game.mechanic];
  const nameOf = (symbol: SlotSymbol) => symbolLabel(game, symbol, lang);
  const trigger = triggerSymbol(game);
  const wilds = game.symbols.filter((symbol) => symbol.wild && !symbol.multiplier);
  const multipliers = game.symbols.filter((symbol) => symbol.multiplier);
  const extras = game.symbols.filter((symbol) => symbol.orb || symbol.mystery);
  if (game.id === 'golden-must') {
    return <GoldenRules game={game} onClose={onClose} disclaimer={engineCurrency ? say(STAKE_DISCLAIMER) : ''}
      base={engineCurrency ? formatStake(bet, engineCurrency) : formatPay(bet, gram) + (gram ? ' GRAM' : '')}
      pay={(symbol, coefficient) => engineCurrency
        ? formatStake(payout(game, 100, coefficient, symbol) * bet / 100, engineCurrency)
        : formatPay(payout(game, bet, coefficient, symbol), gram)} />;
  }
  const ordered = [...game.symbols].sort((a, b) => symbolRank(a) - symbolRank(b) || a.pays[2] - b.pays[2]);
  return (
    <div className={styles.back} onClick={onClose}>
      <div className={`${styles.modal} ${game.id === 'mad-dj' ? styles.dj : ''}`} onClick={(event) => event.stopPropagation()} role="dialog" aria-label={en ? 'Rules' : 'Правила'}>
        <button type="button" className={styles.close} onClick={onClose} aria-label={en ? 'Close' : 'Закрыть'}>×</button>
        {page === 0 && (
          <>
            <h2>{en ? 'How the feature starts' : 'Как открыть бонус'}</h2>
            {trigger ? (
              <div className={styles.roster}>
                <div>
                  <img src={slotArt(game.id, trigger.id)} alt="" />
                  <b>{en ? 'SCATTER' : 'Скаттер'}</b>
                  <span>{game.id === 'green-arrow'
                    ? (en ? 'The apple lands only on reels 2, 3, 4 and 5, one per reel, never on the first. 3 apples start the volley for 15 spins. 4 apples start the 6×6 range.' : 'Яблочко падает только на барабаны 2, 3, 4 и 5, не больше одного на барабан и никогда на первый. 3 яблочка — залп на 15 спинов. 4 яблочка — тир 6×6.')
                    : (en ? `${game.trigger}× ${nameOf(trigger)} anywhere starts “${bonusTitle(game, lang)}”` : `${game.trigger}× ${trigger.name} в любом месте открывают «${game.bonus.title}»`)}</span>
                </div>
                {wilds.map((symbol) => (
                  <div key={symbol.id}>
                    <img src={slotArt(game.id, symbol.id)} alt="" />
                    <b>WILD</b>
                    <span>{game.bonus.kind === 'sticky-reels'
                      ? (en ? `${nameOf(symbol)} is wild. A curtain covers the whole reel and shows a multiplier` : `${symbol.name} — вайлд. Штора закрывает весь барабан и показывает множитель`)
                      : (en ? `${nameOf(symbol)} stands in for every symbol except scatter` : `${symbol.name} заменяет символы, кроме скаттера`)}</span>
                  </div>
                ))}
                {multipliers.map((symbol) => (
                  <div key={symbol.id}>
                    <img src={slotArt(game.id, symbol.id)} alt="" />
                    <b>x{symbol.multiplier}</b>
                    <span>{symbol.bonusOnly ? (en ? 'wild in the feature only' : 'вайлд только в бонусе') : (en ? 'wild with a line multiplier' : 'вайлд с множителем линии')}</span>
                  </div>
                ))}
                {extras.map((symbol) => (
                  <div key={symbol.id}>
                    <img src={slotArt(game.id, symbol.id)} alt="" />
                    <b>{symbol.orb ? (en ? 'ORB' : 'ШАР') : (en ? 'MYSTERY' : 'МИСТИКА')}</b>
                    <span>{symbol.orb
                      ? (en ? `${nameOf(symbol)} stands in for any symbol and multiplies the ones it hits` : `${symbol.name} заменяет любой символ и умножает те, с которыми сыграл`)
                      : (en ? `${nameOf(symbol)} opens into one shared symbol` : `${symbol.name} раскрывается в один общий символ`)}</span>
                  </div>
                ))}
              </div>
            ) : null}
            <p>{en ? `Round cap is x${game.maxWinMultiplier} of the play.` : `Потолок раунда — x${game.maxWinMultiplier} ставки.`}</p>
            <p>{en ? say(bonusRule(game, 'en')) : game.bonus.rule}</p>
            <h2>{en ? say('Pays') : 'Выплаты'}</h2>
            <p className={styles.note}>{say(mathDescription)} {en ? 'Amounts below use the current base play size.' : 'Суммы ниже рассчитаны для текущей базовой ставки.'}</p>
            <div className={styles.symbols}>
              {ordered.map((symbol) => (
                <div key={symbol.id} className={styles.symbol}>
                  <span className={styles.thumb}>
                    <img src={slotArt(game.id, symbol.id)} alt="" />
                    {symbol.way ? <em>WAYS</em> : null}
                  </span>
                  <strong>{nameOf(symbol)}</strong>
                  <span>{say(symbol.bonusOnly ? `${en ? 'feature only. ' : 'только в бонусе. '}${payHint(game, symbol, en)}` : payHint(game, symbol, en))}</span>
                  <b>
                    {symbol.pays.every((value) => value === 0)
                      ? (en ? say('does not pay by itself') : 'не платит сам')
                      : engineCurrency
                        ? (game.id === 'golden-must' && symbol.wild ? game.symbols.find(item => item.id === 'crown')!.pays : symbol.pays).map(pay => formatStake(payout(game, 100, pay, symbol) * bet / 100, engineCurrency)).join(' · ')
                        : `${formatPay(payout(game, bet, symbol.pays[0], symbol), gram)} · ${formatPay(payout(game, bet, symbol.pays[1], symbol), gram)} · ${formatPay(payout(game, bet, symbol.pays[2], symbol), gram)}`}
                  </b>
                </div>
              ))}
            </div>
          </>
        )}
        {page === 1 && (
          <>
            <h2>{bonusTitle(game, lang)}</h2>
            <img className={styles.hero} src={slotArt(game.id, game.symbols.find((symbol) => symbol.scatter)?.id ?? game.symbols.find((symbol) => symbol.bonusCoin)?.id ?? 'scatter')} alt="" />
            <p>{en
              ? `Land ${game.trigger}× ${trigger ? nameOf(trigger) : bonusTitle(game, lang)} and this feature starts.`
              : `Собери ${game.trigger}× ${trigger?.name ?? ''} — и начнётся этот бонус.`}</p>
            <p>{say(bonusRule(game, lang))}</p>
            {game.bonus.kind === 'sticky-reels' && (
              <div className={styles.curtainCard}>
                <img src={slotHero(game.id)} alt="" />
                <div>
                  <strong>{en ? 'Curtain' : 'Штора'}</strong>
                  <span>{en ? 'Covers a whole reel. The Mustache steps out of the gold and shows a multiplier. On one line the multipliers add.' : 'Закрывает барабан целиком. Ус выходит из золота и показывает множитель. На одной линии множители складываются.'}</span>
                  <b>{CURTAIN_MULTIPLIERS.map((value) => `x${value}`).join(' · ')}</b>
                </div>
              </div>
            )}
            <p><b>{en ? 'Super feature.' : 'Большой выигрыш.'}</b> {say(bonusTop(game, lang))}</p>
            <p>{gameMood(game, lang)}</p>
            <p>{en ? <>Round cap is <b>x{game.maxWinMultiplier}</b> of the base play size. Volatility: {volatilityLabel(game, lang)}.</> : <>Потолок одного раунда — <b>x{game.maxWinMultiplier}</b> ставки. Волатильность: {game.volatility}.</>}</p>
            <p>{en ? 'Ante uses 1.5× the base play size and increases the chance of an additional trigger symbol.' : 'Анте стоит 1,5 базовой ставки и повышает шанс дополнительного символа-триггера.'}</p>
            {game.bonus.kind === 'hold-win' && (
              <div className={styles.buys}>
                {HOLD_WIN_VALUES.filter((entry) => entry.pot).map((entry) => (
                  <div key={entry.pot}>
                    <strong>{entry.pot === 'mini' ? 'Mini' : entry.pot === 'minor' ? 'Minor' : 'Major'}</strong>
                    <span>{en ? 'fixed prize' : 'фиксированный приз'}</span>
                    <b>x{entry.value}</b>
                  </div>
                ))}
                <div>
                  <strong>Grand</strong>
                  <span>{en ? 'full board of 15 coins' : 'полное поле 15 монет'}</span>
                  <b>x{HOLD_WIN_GRAND}</b>
                </div>
              </div>
            )}
            {game.bonus.kind === 'wheel' && (
              <>
                <p>{en ? 'Wheel 1' : 'Колесо 1'}: {WHEEL_LEVEL_1.map((segment) => segment.label).join(' · ')}</p>
                <p>{en ? 'Wheel 2' : 'Колесо 2'}: {WHEEL_LEVEL_2.map((segment) => segment.label).join(' · ')}</p>
              </>
            )}
            {game.bonus.kind === 'pick' && (
              <p>{en ? 'Regular feature, 3 apples: 15 spins, the archer throws 1 to 6 wilds. A multiplier arrow from x2 to x10 can stay until the end. Top feature, 4 apples: a 6×6 field, exactly 6 misses, the third miss ends the range, multipliers from x10 to x2500.' : 'Обычный бонус, 3 яблочка: 15 спинов, лучник бросает от 1 до 6 диких. Иногда стрела с множителем x2–x10 остаётся на клетке до конца. Топовый бонус, 4 яблочка: поле 6×6, ровно 6 промахов, третий промах заканчивает тир, множители от x10 до x2500.'}</p>
            )}
          </>
        )}
        {page === 2 && (
          <>
            <h2>{en ? 'Features' : 'Функции'}</h2>
            <ul className={styles.list}>
              {featureLines(game, lang).map((item) => <li key={item}>{say(item)}</li>)}
            </ul>
            <div className={styles.buys}>
              <div>
                <strong>{en ? 'Feature' : 'Бонус'}</strong>
                <span>{en ? say('100× play amount') : 'стоит сто текущих ставок'}</span>
                <b>{en ? say('floor of ten play amounts') : 'гарантия десять ставок'}</b>
              </div>
              <div>
                <strong>{en ? 'Super feature' : 'Супер-бонус'}</strong>
                <span>{en ? say('500× play amount') : 'стоит пятьсот текущих ставок'}</span>
                <b>{en ? say('floor of fifty play amounts') : 'гарантия пятьдесят ставок'}</b>
              </div>
            </div>
            <p>{say(bonusTop(game, lang))}</p>
            {PUBLISHED[game.id]?.length ? (
              <div className={styles.buys}>
                {PUBLISHED[game.id]!.map((mode) => (
                  <div key={mode.name}>
                    <strong>{modeTitle(mode.name, en)}</strong>
                    <span>{en ? say(`${mode.cost}× play amount`) : `цена ${mode.cost}×`}</span>
                    <b>{(mode.rtp * 100).toFixed(2)}% · x{mode.maxWinX}</b>
                  </div>
                ))}
              </div>
            ) : null}
            <h2>{en ? 'Controls' : 'Кнопки'}</h2>
            <p className={styles.note}>
              {en
                ? 'Spin starts a round. Space does the same. Play size steps through the levels from the game server. Auto opens a count, then starts. Ante adds 50%. Feature and Super feature each open a confirm screen that shows the price before the round starts. Sound, speed and the rules button sit in the cabinet. In a replay, Spin plays the saved round again and the play-size controls stay hidden.'
                : 'Крутить запускает раунд. Пробел делает то же самое. Размер игры шагает по уровням с сервера. Авто сначала спрашивает число спинов. Анте добавляет 50%. Бонус и супер-бонус сначала показывают цену, и только потом начинается раунд. Звук, скорость и правила — на панели. В повторе кнопка крутит тот же раунд ещё раз, а выбор ставки скрыт.'}
            </p>
            <p className={styles.note}>{STAKE_DISCLAIMER}</p>
            {engineCurrency ? <p className={styles.note}>{en
              ? 'The game server selects each round and settles its final result. All feature amounts and limits are measured against the base play size. Ante is 1.5×, Feature is 100×, and Super feature is 500×.'
              : 'Игровой сервер выбирает раунд и определяет итоговую выплату. Все суммы и лимиты бонусов указаны относительно базовой ставки. Анте стоит ×1,5, бонус ×100, супер-бонус ×500.'}</p> : <p className={styles.note}>
              {game.id === 'mad-dj'
                ? (en
                  ? say(`Ante is 1.5× the play amount. The feature is 100×, the super feature 500×. One round stops at x${game.maxWinMultiplier}.`)
                  : `Анте — 1.5 ставки. Бонус стоит 100 ставок, супер-бонус — 500. Раунд останавливается на x${game.maxWinMultiplier}.`)
                : (en
                  ? say(`A round is drawn on the server. The play amount leaves the balance when the round starts, and the win is credited after the reels finish. Demo stays in the browser. Ante is 1.5×, the feature 100×, the super feature 500×. The cap is x${game.maxWinMultiplier}.`)
                  : `Платный раунд считается на сервере. Ставка списывается в момент пуска, выигрыш зачисляется после ролика. Демо остаётся в браузере. Анте стоит 1.5 ставки, покупка бонуса — 100, супер-покупка — 500. Потолок раунда — x${game.maxWinMultiplier}.`)}
            </p>}
          </>
        )}
        {page === 3 && (
          <>
            <h2>{say(mechanic.title)}{game.mechanic === 'lines' || game.mechanic === 'both-ways' ? ` · ${game.lines.length}` : ''}</h2>
            <p>{say(mathDescription)}</p>
            {(game.mechanic === 'lines' || game.mechanic === 'both-ways') ? (
              <p className={styles.note}>{en ? 'The top row of the diagram is the top of the board. A gold cell is on the line. The line number matches the win ribbon.' : 'Верхний ряд схемы — верх поля. Жёлтая клетка входит в линию. Номер линии совпадает с номером в ленте выигрыша.'}</p>
            ) : null}
            {(game.mechanic === 'lines' || game.mechanic === 'both-ways') && game.lines.length > 0 && (
              <div className={styles.lines}>
                {game.lines.map((line, index) => (
                  <div key={index} className={styles.line} title={en ? `Line ${index + 1}` : `Линия ${index + 1}`}>
                    <em>{index + 1}</em>
                    {Array.from({ length: game.reels }, (_, reel) => (
                      <span key={reel}>
                        {Array.from({ length: game.rows }, (_, row) => (
                          <i key={row} className={line[reel] === row ? styles.on : ''} />
                        ))}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        <div className={styles.nav}>
          <button type="button" onClick={() => setPage((value) => (value + pages - 1) % pages)} aria-label={en ? 'Back' : 'Назад'}>‹</button>
          <span>{page + 1} / {pages}</span>
          <button type="button" onClick={() => setPage((value) => (value + 1) % pages)} aria-label={en ? 'Next' : 'Дальше'}>›</button>
        </div>
      </div>
    </div>
  );
}
