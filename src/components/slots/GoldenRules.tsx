'use client';

import { useState } from 'react';
import { slotArt } from '@/lib/slots/art';
import { CURTAIN_WHEEL, type SlotGame, type SlotSymbol } from '@/lib/slots/games';
import { symbolLabel, volatilityLabel } from '@/lib/slots/i18n';
import { useSlotLocale } from '@/lib/slots/locale';
import { PUBLISHED } from '@/lib/slots/published';
import { GoldenDialog } from './GoldenShow';
import s from './GoldenShow.module.css';

type Props = {
  game: SlotGame; base: string; pay: (symbol: SlotSymbol, coefficient: number) => string;
  onClose: () => void; disclaimer: string;
};

export default function GoldenRules({game, base, pay, onClose, disclaimer}: Props) {
  const { lang, social } = useSlotLocale();
  const en = lang === 'en';
  const [page, setPage] = useState(0);
  const tabs = en ? ['Symbols','Features','Lines','Game'] : ['Символы','Бонусы','Линии','Игра'];
  const names: Record<string,string> = en
    ? { base:'Base', ante:social ? 'Boost' : 'Ante', feature:'Feature', super:'Super' }
    : { base:'База', ante:'Анте', feature:'Бонус', super:'Супер' };
  const max = game.maxWinMultiplier;
  const crown = game.symbols.find(item => item.id === 'crown')!;
  return <GoldenDialog kind="rules" title={en ? 'Rules' : 'Правила'} onClose={onClose}
    nav={<div className={s.nav}>
      <button type="button" aria-label={en ? 'Back' : 'Назад'} onClick={() => setPage((page+3)%4)}>‹</button>
      <span>{page+1} / 4</span>
      <button type="button" aria-label={en ? 'Next' : 'Дальше'} onClick={() => setPage((page+1)%4)}>›</button>
    </div>}>
    <div className={s.tabs}>{tabs.map((tab,i) =>
      <button type="button" key={tab} aria-pressed={i===page} onClick={() => setPage(i)}>{tab}</button>)}</div>
    <div key={page} className={s.scroll + ' ' + s.rules} tabIndex={0}>
      {page === 0 && <>
        <h3>{en ? 'Wins for a base play of ' : 'Выплаты при ставке '}{base}</h3>
        <p>{en ? 'Match 3, 4 or 5 symbols from the left on one line. Stars count anywhere.' : 'Соберите 3, 4 или 5 символов слева направо на одной линии. Звёзды учитываются в любом месте.'}</p>
        <table><thead><tr><th>{en ? 'Symbol' : 'Символ'}</th><th>3</th><th>4</th><th>5</th></tr></thead>
          <tbody>{[...game.symbols].reverse().map(symbol => <tr key={symbol.id}>
            <th><div><img src={slotArt(game.id, symbol.id)} alt=""/>{symbolLabel(game, symbol, lang)}</div></th>
            {(symbol.wild ? crown.pays : symbol.pays).map((coefficient,i) => <td key={i}>{pay(symbol,coefficient)}</td>)}
          </tr>)}</tbody>
        </table>
      </>}
      {page === 1 && <>
        <h3>{en ? 'Golden Rain' : 'Золотой дождь'}</h3>
        <p>{en ? 'Stars anywhere start the bonus. The wheel shows your free spins and minimum curtain multiplier. The segments have different probabilities.' : 'Звёзды в любых позициях открывают бонус. Колесо показывает число фриспинов и минимальный множитель шторы. Вероятности секторов различаются.'}</p>
        <ul>{(en ? ['3 stars — standard feature','4 stars — one starting curtain','5 stars — Hot Mod with two starting curtains']
          : ['3 звезды — обычный бонус','4 звезды — одна штора на старте','5 звёзд — Hot Mod с двумя шторами на старте']).map(v=><li key={v}>{v}</li>)}</ul>
        <h3>{en ? 'Free spins / curtain minimum' : 'Фриспины / минимум шторы'}</h3>
        <div className={s.draw}>{CURTAIN_WHEEL.map(v => <span key={v.label}>{v.spins} / ×{v.min}</span>)}</div>
        <p>{en ? 'A curtain turns its entire reel Wild for the remaining spins. Up to two curtains can stay in play, or three in Hot Mod. The line factor is capped at ×10 even for larger values.' : 'Штора превращает весь барабан в вайлд и остаётся до конца бонуса. Доступно до двух штор, в Hot Mod — до трёх. Множитель линии ограничен ×10 даже при большем значении шторы.'}</p>
        <p>{en ? 'Direct entry uses 100× or 500× the base play. The minimum feature win is 10× or 50× respectively, below the entry amount.' : 'При покупке за 100 или 500 базовых ставок минимальный выигрыш бонуса составляет 10 или 50 ставок соответственно. Это меньше цены входа.'}</p>
      </>}
      {page === 2 && <>
        <h3>{game.lines.length} {en ? 'fixed lines' : 'фиксированных линий'} · {game.reels}×{game.rows}</h3>
        <p>{en ? 'Each line uses 1/25 of the base play. Stars use the full base play and break the line. Wild replaces any symbol except Star. All Wilds count as Crowns.' : 'На каждую линию приходится 1/25 базовой ставки. Звёзды прерывают линию и оплачиваются от всей ставки. Ус заменяет любой символ, кроме звезды. Линия из одних усов считается по коронам.'}</p>
        <p>{en ? 'Add curtain values once per winning reel, up to ×10. For example, ×4 and ×8 give ×10.' : 'Множители штор на выигрышной линии складываются по одному разу за барабан. Например, ×4 и ×8 дают максимум ×10.'}</p>
        <div className={s.lines}>{game.lines.map((line,i) => <div key={i}>
          <svg viewBox="0 0 50 50" aria-hidden="true">
            {line.map((row,col) => <rect key={col} x={10*col+1} y={10*row+1} width={8} height={8} rx={2} fill="#ffdb7c"/>)}
            <polyline points={line.map((row,col)=>[10*col+5,10*row+5].join(',')).join(' ')} stroke="#ffdb7c" fill="none" strokeWidth="2"/>
          </svg>{i+1}
        </div>)}</div>
      </>}
      {page === 3 && <>
        <h3>{en ? 'Game modes' : 'Режимы игры'}</h3>
        <p>{en ? 'Maximum per round' : 'Максимум за раунд'} ×{max} · {en ? 'Volatility' : 'Волатильность'} {volatilityLabel(game,lang)}</p>
        <table><thead><tr><th>{en ? 'Mode' : 'Режим'}</th><th>{en ? 'Play' : 'Цена'}</th><th>RTP</th><th>{en ? 'Max' : 'Макс.'}</th></tr></thead>
          <tbody>{PUBLISHED[game.id]?.map(m=><tr key={m.name}><th>{names[m.name]}</th><td>×{m.cost}</td><td>{(m.rtp*100).toFixed(2)}%</td><td>×{m.maxWinX}</td></tr>)}</tbody>
        </table>
        <p>{en ? 'All factors use the base play size. RTP is a theoretical long-term average, not a prediction for one session.' : 'Все множители указаны от базовой ставки. RTP — теоретический средний возврат на большой дистанции. Результат одной сессии может отличаться.'}</p>
        <h3>{en ? 'Controls' : 'Управление'}</h3>
        <p>{en ? 'Use + and − or tap the amount to choose a level. MAX selects the highest level. The circular arrows start a round. In replay they repeat the saved result.' : 'Выберите ставку кнопками + и − или нажмите на сумму. MAX выбирает наибольшую ставку. Круговые стрелки запускают раунд, а в режиме повтора показывают сохранённый результат.'}</p>
        <p>{en ? 'Where enabled, Space starts a round, Auto selects a spin count, lightning changes speed and the zigzag toggles the lines. ' + names.ante + ' adds 50% for a higher chance of another Star. Confirm the amount to start a feature.' : 'Если режим доступен, пробел запускает раунд, автоигра позволяет выбрать число вращений, молния меняет скорость, зигзаг показывает линии. Анте повышает стоимость на 50% и увеличивает шанс дополнительной звезды. Для покупки бонуса подтвердите стоимость.'}</p>
        {disclaimer && <p className={s.note}>{disclaimer}</p>}
      </>}
    </div>
  </GoldenDialog>;
}
