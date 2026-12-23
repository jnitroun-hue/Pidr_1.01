'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getApiHeaders } from '@/lib/api-headers';
import {
  COIN_BETS,
  DEMO_START_CHIPS,
  GRAM_UNIT_BETS,
  HOLD_WIN_GRAND,
  getSlotGame,
  triggerSymbol,
  type SlotGame,
} from '@/lib/slots/games';
import {
  buyBonus,
  formatGramUnits,
  scoreArcherPick,
  spinSlot,
  type Board,
  type BonusPlay,
  type Cell,
  type MarkKind,
  type RoundResult,
  type SpinWin,
} from '@/lib/slots/engine';
import type { SlotEvent } from '@/lib/slots/characters';
import { bonusTitle, playerNote, socialSlotText, translateRibbon } from '@/lib/slots/i18n';
import { cabinetCopy, useSlotLocale, type SlotLang } from '@/lib/slots/locale';
import {
  isMustSoundOn,
  playMustBig,
  setGoldenFeature,
  playGoldenCue,
  playMustCurtain,
  stopMustEpic,
  playMustHit,
  playMustSpin,
  playMustWin,
  setMustSoundOn,
  setSlotSoundKit,
  stopMustAudio,
  stopMustSpin,
  unlockMustSound,
} from '@/lib/slots/mustSound';
import { anteCharge, GRAVITY_STEP_MS, isReelHeld, openOrder, openPriorExtra, reelSpinMs, SLOW_DUMP_MS, slowCellTiming, type ReelSpeed } from '@/lib/slots/speed';
import { PUBLISHED } from '@/lib/slots/published';
import { roundFromBook } from '@/lib/slots/book';

import {
  formatStake,
  readStakeLaunch,
  stakeAuthenticate,
  stakeEndRound,
  stakePlay,
  stakeReplay,
  type StakeRound,
  type StakeConfig,
} from '@/lib/slots/stakeClient';
import BombThrow, { bombCascadeDelay, bombThrowTiming } from '@/components/slots/BombThrow';
import WayThrow from '@/components/slots/WayThrow';
import GameConsole from '@/components/slots/GameConsole';
import SlotReel from '@/components/slots/SlotReel';
import BigWin from '@/components/slots/BigWin';
import HeroStage, { resolveHeroCue, sideHeroClass } from '@/components/slots/HeroStage';
import SlotInfo from '@/components/slots/SlotInfo';
import WheelBonus from '@/components/slots/WheelBonus';
import PickBonus from '@/components/slots/PickBonus';
import CurtainWheel from '@/components/slots/CurtainWheel';
import GoldenReel, { goldenLanding } from './GoldenReel';
import WinTrace from '@/components/slots/WinTrace';
import { slotArt, slotBackdrop, slotChrome, slotHero, slotLogo, slotPreloadUrls } from '@/lib/slots/art';
import { GoldenBuy, GoldenIntro, GoldenResult } from './GoldenShow';
import SlotBoot, { loadAsset } from '@/components/slots/SlotBoot';
import styles from '@/app/slots/Slots.module.css';

type Mode = 'demo' | 'coins' | 'gram';
type Shown = { board: Board; fresh?: boolean[][]; arrive?: boolean[][]; shift?: number[][]; popping?: boolean[][] };
type Phase = 'intro' | 'wheel' | 'curtain' | 'pick' | 'spins' | 'done';

const EMPTY_WINS: SpinWin[] = [];

function cellGrid(game: SlotGame, cells: Cell[] | undefined): boolean[][] | undefined {
  if (!cells?.length) return undefined;
  const grid = Array.from({ length: game.reels }, () => Array.from({ length: game.rows }, () => false));
  cells.forEach((cell) => { if (grid[cell.reel]) grid[cell.reel][cell.row] = true; });
  return grid;
}

/** Уцелевшие символы падают вниз, только если колонка реально осыпалась, а не заменилась на месте. */
function tumbleShift(prev: string[][], next: string[][], removed: Cell[] | undefined): { shifts: number[][]; tumbled: boolean[] } | undefined {
  if (!removed?.length) return undefined;
  const gone = prev.map(() => new Set<number>());
  removed.forEach((cell) => gone[cell.reel]?.add(cell.row));
  const shifts = prev.map(() => [] as number[]);
  const tumbled = prev.map((column, reel) => {
    const missing = gone[reel];
    const fromRows: number[] = [];
    column.forEach((_, row) => { if (!missing.has(row)) fromRows.push(row); });
    const freshCount = column.length - fromRows.length;
    const same = (before: string, after: string) => before === after
      || ((before === 'way-left' || before === 'way-right' || before === 'nudge') && after === 'wild');
    const packed = fromRows.every((from, index) => same(column[from], next[reel]?.[freshCount + index] ?? ''));
    shifts[reel] = column.map(() => 0);
    if (!packed) return false;
    fromRows.forEach((from, index) => {
      const to = freshCount + index;
      shifts[reel][to] = Math.max(0, to - from);
    });
    return freshCount > 0;
  });
  return { shifts, tumbled };
}

/** После каскада новые символы занимают верхние ряды: столько, сколько исчезло в барабане. */
function freshGrid(game: SlotGame, removed: Cell[] | undefined): boolean[][] | undefined {
  if (!removed?.length) return undefined;
  const perReel = Array.from({ length: game.reels }, () => 0);
  removed.forEach((cell) => { perReel[cell.reel] += 1; });
  return perReel.map((count) => Array.from({ length: game.rows }, (_, row) => row < count));
}

function markGrid(game: SlotGame, board: Board): (MarkKind | null)[][] | undefined {
  if (!board.marks?.length) return undefined;
  const grid = Array.from({ length: game.reels }, () => Array.from({ length: game.rows }, () => null as MarkKind | null));
  board.marks.forEach((mark) => { if (grid[mark.reel]) grid[mark.reel][mark.row] = mark.kind; });
  return grid;
}

function WinFigure({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    const delta = value - start;
    if (!delta) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / 700);
      const eased = 1 - (1 - progress) ** 3;
      setShown(progress === 1 ? value : start + delta * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <strong>{format(shown)}</strong>;
}

const BUY_BLURB: Record<string, { ru: [string, string]; en: [string, string] }> = {
  'golden-must': {
    ru: ['Колесо определяет число фриспинов и минимум шторы.', 'Четыре звезды. Старт с одной шторой.'],
    en: ['The wheel reveals free spins and the curtain minimum.', 'Four stars. One curtain at the start.'],
  },
  'hex-vault': {
    ru: ['Монеты остаются. Каждая новая возвращает три респина.', 'Старт с девяти монет и более крупные номиналы.'],
    en: ['Coins stick. Each new coin restores three respins.', 'Starts with nine coins and bigger values.'],
  },
  'oak-fortune': {
    ru: ['Шар заменяет символы и умножает выигрыш, в котором сыграл.', 'Шары удвоены, и каждый спин приходит с шаром.'],
    en: ['The orb stands in and multiplies the win it joins.', 'Orb values are doubled, and every spin has one.'],
  },
  'neon-river': {
    ru: ['Мистика раскрывается только в старшие символы.', 'В каждом спине четыре мистики.'],
    en: ['Mystery symbols open only into the top symbols.', 'Four mystery symbols land on every spin.'],
  },
  'limitless-city': {
    ru: ['Колесо: кэш, бесплатные спины или второй уровень.', 'Сразу второе колесо, сектора сильнее.'],
    en: ['The wheel pays cash, free spins, or the next level.', 'Starts on the second wheel, with stronger sectors.'],
  },
  'green-arrow': {
    ru: ['15 спинов. Лучник бросает от 1 до 6 диких.', 'Тир 6×6. Третий промах заканчивает бонус.'],
    en: ['15 spins. The archer throws 1 to 6 wilds.', 'A 6×6 range. The third miss ends it.'],
  },
  'fairy-glade': {
    ru: ['Каждый выигрышный каскад поднимает множитель.', 'Множитель начинается с x8 и растёт быстрее.'],
    en: ['Every winning cascade raises the multiplier.', 'The multiplier starts at x8 and climbs faster.'],
  },
  'ash-dragon': {
    ru: ['Первый выигрыш сжигает самый дешёвый символ.', 'Символ уже сожжён, множитель начинается с x3.'],
    en: ['The first win burns the cheapest symbol.', 'That symbol is already gone. The multiplier starts at x3.'],
  },
  'frost-queen': {
    ru: ['В каждом спине на поле встаёт символ 3×3.', 'Колосс всегда дикий, спинов больше.'],
    en: ['Every spin plants a 3×3 symbol.', 'The giant is always wild, with extra spins.'],
  },
  'mad-dj': {
    ru: ['Восемь спинов, дроп на пять клеток. Множитель с x3, шаг 1, потолок x12.', 'Два дропа за спин. Множитель с x14, шаг 3, потолок x40.'],
    en: ['Eight spins and a five-cell drop. Multiplier from x3, step 1, cap x12.', 'Two drops a spin. Multiplier from x14, step 3, cap x40.'],
  },
};

const EN_FEATURE: Record<string, string> = {
  'golden-must': 'Golden Rain',
  'hex-vault': 'Open Vault',
  'oak-fortune': 'Moon Glade',
  'neon-river': 'High Tide',
  'limitless-city': 'Night Siren',
  'green-arrow': 'Volley',
  'fairy-glade': 'Ring Dance',
  'ash-dragon': 'Breath',
  'frost-queen': 'Ice Throne',
  'mad-dj': 'Night set',
};

function featureSpinLine(bonus: BonusPlay, en: boolean): string {
  const counted = bonus.kind !== 'hold-win' && bonus.kind !== 'pick' ? bonus.spins.length : 0;
  if (counted < 1) return en ? 'IN THE BONUS GAME' : 'В БОНУСНОЙ ИГРЕ';
  if (en) return counted === 1 ? 'IN 1 FREE SPIN' : `IN ${counted} FREE SPINS`;
  const mod10 = counted % 10;
  const mod100 = counted % 100;
  const single = mod10 === 1 && mod100 !== 11;
  return single ? `В ${counted} БЕСПЛАТНОМ СПИНЕ` : `В ${counted} БЕСПЛАТНЫХ СПИНАХ`;
}

function introText(game: SlotGame, bonus: BonusPlay, lang: SlotLang): { title: string; text: string; button: string } {
  const spins = bonus.spins.length;
  const en = lang === 'en';
  const title = en ? (EN_FEATURE[game.id] ?? bonus.title) : bonus.title;
  const wheelBtn = en ? 'To the wheel' : 'К колесу';
  const dealBtn = en ? 'To the wheel' : 'К колесу';
  const spinBtn = en ? 'Spin' : 'Крутить';
  switch (bonus.kind) {
    case 'hold-win':
      return { title, text: en ? `${bonus.scatterCount} coins. Three respins. Each new coin resets them. A full board pays grand x${HOLD_WIN_GRAND}.` : `Монет на поле: ${bonus.scatterCount}. Три респина, каждая новая монета возвращает их. Полное поле — гранд x${HOLD_WIN_GRAND}.`, button: en ? 'Spin respins' : 'Крутить респины' };
    case 'wheel':
      return { title, text: en ? '12 sectors: cash, free spins with a multiplier, or the next wheel.' : 'Колесо с 12 секторами: кэш, бесплатные спины с множителем или новый уровень.', button: wheelBtn };
    case 'pick':
      if (bonus.spins.length && !bonus.pick) {
        return { title, text: en ? '15 spins. The archer throws 1 to 6 wilds. A multiplier arrow stays until the feature ends.' : '15 спинов. Лучник сверху бросает от 1 до 6 диких. Стрела с множителем остаётся на клетке до конца бонуса.', button: spinBtn };
      }
      return { title, text: en ? '6×6. Six misses. The third miss ends it. Multipliers run from x10 to x2500.' : 'Поле 6×6. Шесть клеток — мимо. Третий промах заканчивает тир. Множители от x10 до x2500.', button: en ? 'Open' : 'В тир' };
    case 'tumble-mult':
      return { title, text: en ? `${spins} free spins. The orb stands in for any symbol and multiplies the ones it hits.` : `${spins} бесплатных спинов. Шар заменяет любой символ и умножает те, с которыми сыграл.`, button: spinBtn };
    case 'mystery':
      return { title, text: en ? `${spins} free spins. Mystery symbols open only into the top symbols. The spin multiplier equals how many opened.` : `${spins} бесплатных спинов. Мистика раскрывается только в старшие символы, множитель спина равен числу мистик.`, button: spinBtn };
    case 'cluster-fs':
      return { title, text: en ? `${spins} free spins. Every winning cascade raises the multiplier, and it does not reset.` : `${spins} бесплатных спинов. Множитель растёт с каждым выигрышным каскадом и не сбрасывается.`, button: spinBtn };
    case 'burn':
      return { title, text: en ? `${spins} free spins. The first win burns the cheapest symbol. Every win raises the multiplier.` : `${spins} бесплатных спинов. Первый выигрыш сжигает самый дешёвый символ, каждый выигрыш поднимает множитель.`, button: spinBtn };
    case 'colossal':
      return { title, text: en ? `${spins} free spins. Each one plants a 3×3 symbol.` : `${spins} бесплатных спинов. В каждом на поле встаёт колоссальный символ 3×3.`, button: spinBtn };
    case 'drop':
      return { title, text: en ? `${spins} free spins. Every drop paints five wilds. Wins burst, new symbols fall, and the multiplier climbs.` : `${spins} бесплатных спинов. Каждый дроп красит пять диких. Выигрыш лопается, сверху падают новые, множитель растёт.`, button: spinBtn };
    default:
      return {
        title,
        text: bonus.curtainWheel
          ? (en
            ? 'The wheel reveals free spins and the minimum curtain multiplier.'
            : 'Колесо покажет число фриспинов и минимальный множитель шторы.')
          : (en ? `${spins} free spins. A curtain covers a reel and stays until the feature ends.` : `${spins} бесплатных спинов. Штора закрывает барабан и остаётся до конца бонуса.`),
        button: bonus.curtainWheel ? dealBtn : spinBtn,
      };
  }
}

function FlagRu() {
  return (
    <svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="60" height="40" fill="#fff" />
      <rect y="13.34" width="60" height="13.33" fill="#1d4ed8" />
      <rect y="26.67" width="60" height="13.33" fill="#d32011" />
    </svg>
  );
}

function FlagUk() {
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <clipPath id="slot-uk">
          <rect width="60" height="30" />
        </clipPath>
      </defs>
      <g clipPath="url(#slot-uk)">
        <rect width="60" height="30" fill="#012169" />
        <path d="M0 0 L60 30 M60 0 L0 30" stroke="#fff" strokeWidth="7" />
        <path d="M0 0 L60 30 M60 0 L0 30" stroke="#C8102E" strokeWidth="3.2" />
        <path d="M30 0 V30 M0 15 H60" stroke="#fff" strokeWidth="12" />
        <path d="M30 0 V30 M0 15 H60" stroke="#C8102E" strokeWidth="7" />
      </g>
    </svg>
  );
}

function replayCostLabel(launch: Extract<ReturnType<typeof readStakeLaunch>, { kind: 'replay' }>, cost: number): string {
  const base = formatStake(launch.amount, launch.currency);
  if (cost === 1) return base;
  return `${launch.mode} · ${base} ×${cost} · ${formatStake(launch.amount * cost, launch.currency)}`;
}

export default function SlotPlayer({ query, engineGame, onExit }: {
  query: string;
  engineGame?: 'golden-must' | 'mad-dj';
  onExit?: () => void;
}) {
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const { lang, social, toggle } = useSlotLocale();
  const copy = cabinetCopy(lang, social);
  const message = (text: string) => social ? socialSlotText(text) : text;
  const [soundOn, setSoundOn] = useState(true);
  const game = getSlotGame(engineGame ?? params.get('game') ?? '') ?? getSlotGame('golden-must')!;
  const chrome = slotChrome(game.id);
  const [bootPct, setBootPct] = useState(chrome ? 0 : 100);
  const [bootDone, setBootDone] = useState(!chrome);
  const voiced = game.id === 'golden-must' || game.id === 'green-arrow' || game.id === 'mad-dj';
  const modeParam = engineGame ? null : params.get('mode');
  const mode: Mode = modeParam === 'coins' || modeParam === 'gram' ? modeParam : 'demo';
  const launch = useMemo(() => readStakeLaunch(params, Boolean(engineGame)), [params, engineGame]);
  const stakeOn = launch.kind !== 'local';
  const allowAuto = params.get('autoplay') !== '0';
  const allowBuy = params.get('buy') !== '0';
  const [betIndex, setBetIndex] = useState(Math.max(0, COIN_BETS.indexOf(50)));
  const [stakeLevels, setStakeLevels] = useState<number[] | null>(null);
  const [stakeCurrency, setStakeCurrency] = useState('USD');
  const [presentingStake, setPresentingStake] = useState<{ baseBet: number; costMultiplier: number } | null>(null);
  const [stakeBalance, setStakeBalance] = useState<number | null>(null);
  const [replayStarted, setReplayStarted] = useState(false);
  const [stakeReady, setStakeReady] = useState(launch.kind === 'local');
  const [stakeError, setStakeError] = useState(launch.kind === 'error' ? launch.message : '');
  const [stakeAuto, setStakeAuto] = useState(true);
  const [limits, setLimits] = useState<StakeConfig | null>(null);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const initialBalance = useRef(0);
  useEffect(() => {
    if (!limits?.displaySessionTimer) return;
    const start = Date.now();
    const timer = window.setInterval(() => setSessionSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [limits]);
  const [stakeBuy, setStakeBuy] = useState(true);
  const stakeRef = useRef<{ rgsUrl: string; sessionID: string; currency: string } | null>(null);
  const replayRef = useRef<StakeRound | null>(null);
  const resumed = useRef(false);
  const [betOpen, setBetOpen] = useState(false);
  const [pickTotal, setPickTotal] = useState(0);
  const [demoChips, setDemoChips] = useState(DEMO_START_CHIPS);
  const [coins, setCoins] = useState<number | null>(null);
  const [gramUnits, setGramUnits] = useState<number | null>(null);
  const [gramReady, setGramReady] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const [rolling, setRolling] = useState(false);
  const [extra, setExtra] = useState<number[]>([]);
  const [ribbon, setRibbon] = useState('');
  const [winSoFar, setWinSoFar] = useState(0);
  const [round, setRound] = useState<RoundResult | null>(null);
  const [feature, setFeature] = useState<BonusPlay | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [counter, setCounter] = useState<{ step: number; total: number } | null>(null);
  const [cast, setCast] = useState<SlotEvent | null>(null);
  const [bigMultiple, setBigMultiple] = useState<number | null>(null);
  const [speed, setSpeed] = useState<ReelSpeed>('slow');
  const [ante, setAnte] = useState(false);
  const [showLines, setShowLines] = useState(true);
  const [buyMenu, setBuyMenu] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoOpen, setAutoOpen] = useState(false);
  const stopAuto = useRef(false);
  const waiter = useRef<(() => void) | null>(null);
  const pickWaiter = useRef<((opened: number[]) => void) | null>(null);
  const spinIdRef = useRef('');
  const settledBalance = useRef<number | null>(null);
  const presentationWinLimit = useRef(Number.POSITIVE_INFINITY);
  const autoLeftRef = useRef(0);
  const spinningRef = useRef(false);
  const spinRef = useRef<() => Promise<boolean>>(async () => false);

  const bets = stakeLevels ?? (mode === 'gram' ? GRAM_UNIT_BETS : COIN_BETS);
  const bet = presentingStake?.baseBet ?? bets[Math.min(betIndex, bets.length - 1)];
  const charge = presentingStake
    ? bet * presentingStake.costMultiplier
    : ante ? (stakeOn ? bet * 1.5 : anteCharge(bet)) : bet;
  const balance = mode === 'demo' ? demoChips : mode === 'coins' ? coins : gramUnits;
  const live = useRef({ bet, charge, ante, mode, speed, game, demoChips });
  live.current = { bet, charge, ante, mode, speed, game, demoChips };

  const wildIds = useMemo(() => game.symbols.filter((symbol) => symbol.wild).map((symbol) => symbol.id), [game]);
  const trigger = triggerSymbol(game);
  const emptyBoard = useMemo<Board>(() => ({
    grid: Array.from({ length: game.reels }, (_, reel) =>
      Array.from({ length: game.rows }, (_, row) => game.symbols.filter((symbol) => !symbol.bonusOnly)[(reel * 3 + row * 2) % game.symbols.filter((symbol) => !symbol.bonusOnly).length].id)
    ),
    wins: [],
    multiplier: 1,
    win: 0,
  }), [game]);

  useEffect(() => {
    if (mode !== 'demo') void loadBalance();
  }, [mode]);

  useEffect(() => {
    if (!slotChrome(game.id)) {
      setBootDone(true);
      setBootPct(100);
      return undefined;
    }
    let stop = false;
    setBootDone(false);
    setBootPct(0);
    const golden = game.id === 'golden-must';
    const urls = slotPreloadUrls(game.id).filter(url => {
      if (golden) return !url.includes('/encore-');
      return !engineGame || url === slotBackdrop(game.id) || game.symbols.some(symbol => url === slotArt(game.id, symbol.id));
    });
    let finished = 0;
    const started = Date.now();
    void Promise.all(urls.map((url) => loadAsset(url).finally(() => {
      finished += 1;
      if (!stop) setBootPct(Math.round((finished / urls.length) * 100));
    }))).then(async () => {
      const left = (golden ? 360 : 900) - (Date.now() - started);
      if (left > 0) await new Promise((resolve) => window.setTimeout(resolve, left));
      if (!stop) {
        setBootDone(true);
        if (golden) {
          for (const url of slotPreloadUrls(game.id)) {
            if (url.includes('/encore-') && url !== chrome?.load) void loadAsset(url);
          }
        }
      }
    });
    return () => { stop = true; };
  }, [game.id, engineGame, chrome]);

  async function loadBalance() {
    const response = await fetch('/api/slots/balance', { headers: getApiHeaders(), cache: 'no-store' });
    const data = await response.json();
    if (!data.success) return;
    setCoins(Number(data.coins));
    setGramUnits(data.gramUnits == null ? null : Number(data.gramUnits));
    setGramReady(Boolean(data.gramReady));
    setLoaded(true);
  }

  async function ensureBalance() {
    if (!loaded) await loadBalance();
  }

  async function exchange(direction: 'to-gram' | 'to-coins', amount: number) {
    setError('');
    const response = await fetch('/api/slots/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getApiHeaders() },
      body: JSON.stringify({ direction, coins: amount }),
    });
    const data = await response.json();
    if (!data.success) {
      setError(data.error || 'Обмен не прошёл');
      return;
    }
    setCoins(Number(data.coins));
    setGramUnits(Number(data.gramUnits));
  }

  /* ------------------------------------------------------------------ */
  /* Тайминги                                                            */
  /* ------------------------------------------------------------------ */

  function pace() {
    const current = live.current.speed;
    return current === 'fast'
      ? { pop: 220, show: 420, showWin: 780, respin: 760, idle: 180 }
      : current === 'mid'
        ? { pop: 340, show: 640, showWin: 1200, respin: 1100, idle: 320 }
        : { pop: 480, show: 860, showWin: 1500, respin: 1400, idle: 480 };
  }

  function spinWait(locked: boolean[][] | undefined, bonus: boolean, extraMs: number[]) {
    const held = Array.from({ length: game.reels }, (_, index) => isReelHeld(locked?.[index]));
    if (held.every(Boolean)) return pace().respin;
    if (game.id === 'golden-must') {
      const last = held.lastIndexOf(false);
      return goldenLanding(live.current.speed, openOrder(locked,last), bonus,
        openPriorExtra(locked, extraMs, last) + (extraMs[last] ?? 0)) + 40;
    }
    return reelSpinMs(live.current.speed, game.reels, game.rows, bonus, extraMs, held);
  }

  function anticipation(grid: string[][]): number[] {
    if (!trigger || game.trigger < 3) return grid.map(() => 0);
    let seen = 0;
    let hotFrom = -1;
    return grid.map((reel, index) => {
      const value = hotFrom >= 0 && index > hotFrom ? 650 + (index - hotFrom - 1) * 260 : 0;
      seen += reel.filter((id) => id === trigger.id).length;
      if (hotFrom < 0 && seen >= game.trigger - 1 && index < grid.length - 1) hotFrom = index;
      return value;
    });
  }

  function awaitUser(autoMs: number): Promise<void> {
    return new Promise<void>((resolve) => {
      waiter.current = resolve;
      if (autoLeftRef.current > 0 && autoMs > 0) window.setTimeout(resolve, autoMs);
    });
  }

  function release() {
    const resolve = waiter.current;
    waiter.current = null;
    resolve?.();
  }

  /* ------------------------------------------------------------------ */
  /* Показ досок                                                         */
  /* ------------------------------------------------------------------ */

  function hideFreshCurtains(board: Board): Board {
    const fresh = new Set((board.marks ?? []).filter((mark) => mark.kind === 'sticky').map((mark) => mark.reel));
    return {
      ...board,
      wins: EMPTY_WINS,
      marks: undefined,
      locked: board.locked?.map((reel, index) => (fresh.has(index) ? reel.map(() => false) : reel)),
      curtains: board.curtains?.map((value, index) => (fresh.has(index) ? null : value)),
    };
  }

  useEffect(() => {
    setSlotSoundKit(game.id === 'green-arrow' ? 'arrow' : game.id === 'golden-must' ? 'must' : game.id === 'mad-dj' ? 'dj' : null);
    setSoundOn(isMustSoundOn());
    return () => stopMustAudio();
  }, [game.id, engineGame]);

  useEffect(() => {
    if (game.id === 'mad-dj' && phase === 'intro') playMustCurtain();
    if (game.id === 'golden-must') {
      setGoldenFeature(phase !== null && phase !== 'done');
      if (phase === 'curtain' || phase === 'intro') playGoldenCue('trigger');
      if (phase === 'spins') playGoldenCue('reveal');
    }
  }, [game.id, phase]);

  useEffect(() => {
    if (launch.kind === 'local') return;
    if (launch.kind === 'error') return;
    let cancel = false;
    const run = async () => {
      try {
        if (launch.kind === 'replay') {
          const round = await stakeReplay(launch);
          if (cancel) return;
          replayRef.current = round;
          setStakeCurrency(launch.currency);
          setStakeLevels([launch.amount]);
          setBetIndex(0);
          setStakeReady(true);
          return;
        }
        const config = await stakeAuthenticate(launch);
        if (cancel) return;
        stakeRef.current = { rgsUrl: launch.rgsUrl, sessionID: launch.sessionID, currency: config.currency };
        setStakeLevels(config.betLevels);
        setStakeCurrency(config.currency);
        setStakeBalance(config.balance);
        initialBalance.current = config.balance;
        setLimits(config);
        setStakeAuto(config.allowAuto);
        setStakeBuy(config.allowBuy);
        const index = config.betLevels.findIndex((level) => level === config.defaultBet);
        if (index >= 0) setBetIndex(index);
        if (config.resume && config.resume.events.length) {
          replayRef.current = config.resume;
          const resumeIndex = config.betLevels.findIndex((level) => Math.abs(level - config.resume!.baseBet) < 1e-6);
          if (resumeIndex >= 0) setBetIndex(resumeIndex);
        }
        setStakeReady(true);
      } catch (err) {
        if (!cancel) setStakeError(err instanceof Error ? err.message : 'The game server rejected the session.');
      }
    };
    void run();
    return () => { cancel = true; };
  }, [launch]);

  function beginRoll() {
    if (voiced) playMustSpin();
  }

  function endRoll(board: Board) {
    if (!voiced) return;
    stopMustSpin();
    if (board.win <= 0) return;
    const lines = board.wins.filter((win) => win.amount > 0).length || 1;
    const ratio = live.current.bet > 0 ? board.win / live.current.bet : 0;
    const delay = playMustHit(lines);
    if (ratio < 15) playMustWin(delay);
  }

  async function rollTo(board: Board, bonus: boolean, keepLocked = false) {
    const extraMs = anticipation(board.grid);
    const view = keepLocked
      ? hideFreshCurtains(board)
      : { ...board, wins: EMPTY_WINS, locked: undefined, marks: undefined };
    setExtra(extraMs);
    setShown({ board: view });
    setRibbon('');
    setRolling(true);
    beginRoll();
    const dump = game.id === 'mad-dj' && live.current.speed === 'slow' ? SLOW_DUMP_MS : 0;
    await wait(spinWait(view.locked, bonus, extraMs) + dump);
    setRolling(false);
    setExtra([]);
    setShown({ board });
    setRibbon(board.label ?? '');
    endRoll(board);
    if (board.win > 0) setWinSoFar((value) => Math.min(presentationWinLimit.current, value + board.win));
  }

  async function respinTo(board: Board) {
    setShown({ board: { ...board, wins: EMPTY_WINS } });
    setRolling(true);
    beginRoll();
    const dump = game.id === 'mad-dj' && live.current.speed === 'slow' ? SLOW_DUMP_MS : 0;
    await wait(spinWait(board.locked, false, []) + dump);
    setRolling(false);
    setShown({ board });
    setRibbon(board.label ?? '');
    endRoll(board);
    if (board.win > 0) setWinSoFar((value) => Math.min(presentationWinLimit.current, value + board.win));
  }

  async function cascadeTo(prev: Board, next: Board, events: SlotEvent[] = []) {
    const dj = game.id === 'mad-dj';
    if (next.removed?.length) {
      setShown({ board: prev, popping: cellGrid(game, next.removed) });
      setRibbon(copy.popping);
      const bombPop = dj && next.removed.some((cell) => prev.grid[cell.reel]?.[cell.row] === 'bomb');
      await wait(dj ? (bombPop ? 1280 : 1040) : Math.max(pace().pop, 900));
    }
    const mysteryCells = next.marks?.filter((mark) => mark.kind === 'mystery').map((mark) => ({ reel: mark.reel, row: mark.row }));
    const fresh = freshGrid(game, next.removed) ?? (next.removed ? undefined : cellGrid(game, mysteryCells));
    const slowDj = dj && live.current.speed === 'slow';
    const motion = slowDj ? tumbleShift(prev.grid, next.grid, next.removed) : undefined;
    const arrive = motion && fresh
      ? fresh.map((column, reel) => column.map((cell) => cell && motion.tumbled[reel]))
      : undefined;
    setShown({
      board: next,
      fresh: motion ? undefined : fresh,
      arrive,
      shift: motion?.shifts,
    });
    setRibbon(next.label ?? '');
    if (next.win > 0) setWinSoFar((value) => Math.min(presentationWinLimit.current, value + next.win));
    if (next.label?.startsWith('Фея')) await showCast(events.find((event) => event.actor === 'fairy'));
    if (dj && next.label === 'Бомба') {
      const timing = bombThrowTiming(live.current.speed);
      const count = next.grid.reduce((sum, reel) => sum + reel.filter((id) => id === 'bomb').length, 0);
      await wait(timing.holdMs + Math.max(0, count - 1) * timing.gapMs + bombCascadeDelay(motion?.shifts));
    }
    if (dj && next.label === 'Ways') await wait(1900);
    if (dj && next.label === 'Пластинка') await wait(3600);
    if (motion?.tumbled.some(Boolean)) {
      const removedPerReel = Array.from({ length: game.reels }, () => 0);
      next.removed?.forEach((cell) => { removedPerReel[cell.reel] += 1; });
      const maxShift = motion.shifts.reduce((max, column) => Math.max(max, ...column), 0);
      let settle = 0;
      motion.tumbled.forEach((flag, reel) => {
        if (!flag) return;
        const freshCount = Math.max(1, Math.min(game.rows, removedPerReel[reel]));
        const last = slowCellTiming(game.rows - freshCount, game.rows, false);
        settle = Math.max(settle, maxShift * GRAVITY_STEP_MS + 40 + last.start + last.drop + 90);
      });
      await wait(settle);
    }
  }

  async function showCast(event: SlotEvent | undefined) {
    if (!event) return;
    setCast(event);
    await wait(1500);
    setCast(null);
  }

  /** Серия досок одного спина: первая крутится, остальные — каскад или респин. */
  async function playBoards(boards: Board[], bonus: boolean, first: 'roll' | 'respin' | 'show', events: SlotEvent[] = []) {
    const timing = pace();
    const head = boards[0];
    if (first === 'roll') await rollTo(head, bonus, Boolean(head.locked?.some((reel) => reel.some(Boolean))));
    else if (first === 'respin') await respinTo(head);
    else {
      setShown({ board: head });
      setRibbon(head.label ?? '');
      if (head.win > 0) setWinSoFar((value) => Math.min(presentationWinLimit.current, value + head.win));
    }
    const lead = events.find((event) => event.actor !== 'fairy');
    if (lead) await showCast(lead);
    const bombTiming = bombThrowTiming(live.current.speed);
    const bombCount = head.grid.reduce((sum, reel) => sum + reel.filter((id) => id === 'bomb').length, 0);
    const wayCount = head.grid.reduce((sum, reel) => sum + reel.filter((id) => id === 'way-left' || id === 'way-right').length, 0);
    const featureHold = head.label === 'Пластинка' ? 3600 : head.label === 'Ways' ? 1700 + Math.max(0, wayCount - 1) * 980 : head.label === 'Бомба' ? bombTiming.holdMs + Math.max(0, bombCount - 1) * bombTiming.gapMs : 0;
    const newCurtain = game.id === 'golden-must' && head.curtains?.some((mult,i) =>
      mult != null && (!bonus || head.marks?.some(mark => mark.kind === 'sticky' && mark.reel === i)));
    const curtainHold = newCurtain ? {slow: 970, mid: 740, fast: 460}[live.current.speed] : 0;
    await wait(Math.max(head.win > 0 || boards.length > 1 ? timing.showWin : timing.idle, featureHold, curtainHold));
    for (let index = 1; index < boards.length; index += 1) {
      const board = boards[index];
      if (board.locked) await respinTo(board);
      else await cascadeTo(boards[index - 1], board, events);
      await wait(board.win > 0 ? timing.showWin : timing.show);
    }
  }

  async function present(next: RoundResult): Promise<number | undefined> {
    presentationWinLimit.current = stakeOn ? next.totalWin : Number.POSITIVE_INFINITY;
    settledBalance.current = null;
    setRound(next);
    setWinSoFar(0);
    setCounter(null);
    await playBoards(next.boards, false, 'roll', next.events);
    if (next.bonus) await playBonus(next, next.bonus);
    setWinSoFar(next.totalWin);
    const ratio = live.current.bet > 0 ? next.totalWin / live.current.bet : 0;
    if (game.id === 'golden-must' && (next.bonus || ratio >= 15)) {
      setGoldenFeature(false);
      playGoldenCue(next.capped ? 'maximum' : ratio >= 500 ? 'super' : ratio >= 100 ? 'epic' : ratio >= 50 ? 'mega' : next.bonus ? 'finale' : 'nice');
    } else if (ratio >= 15 && voiced) playMustBig(next.capped || ratio >= 100 ? 'epic' : ratio >= 50 ? 'mega' : 'nice');
    if (!next.bonus && ratio >= 15) {
      setBigMultiple(ratio);
      await awaitUser(2600);
      setBigMultiple(null);
    }
    if (next.bonus) {
      setPhase('done');
      await awaitUser(2200);
      setPhase(null);
      setFeature(null);
      setCounter(null);
    }
    return settledBalance.current ?? undefined;
  }

  const presentRef = useRef(present);
  presentRef.current = present;

  useEffect(() => {
    const round = replayRef.current;
    if (launch.kind === 'replay') return;
    if (!stakeReady || !bootDone || !round?.events.length || resumed.current) return;
    resumed.current = true;
    const baseBet = round.baseBet > 0 ? round.baseBet : live.current.bet;
    setPresentingStake({ baseBet, costMultiplier: modePrice(round.mode) });
    spinningRef.current = true;
    setSpinning(true);
    const restored = roundFromBook(game, round.events, baseBet);
    restored.totalWin = round.payout;
    void presentRef.current(restored).then(async () => {
      const link = stakeRef.current;
      if (round.active && link) {
        setStakeBalance(await stakeEndRound(link.rgsUrl, link.sessionID));
      }
    }).catch((err) => {
      setStakeError(err instanceof Error ? err.message : 'The round did not finish.');
    }).finally(() => {
      spinningRef.current = false;
      setSpinning(false);
      setPresentingStake(null);
    });
  }, [stakeReady, bootDone, game, launch.kind]);

  async function playBonus(next: RoundResult, bonus: BonusPlay) {
    setFeature(bonus);
    if (game.id !== 'golden-must' || !bonus.curtainWheel) {
      setPhase('intro');
      await awaitUser(1700);
    }
    if (bonus.curtainWheel) {
      setPhase('curtain');
      await awaitUser(0);
    }
    if (bonus.kind === 'wheel' && bonus.wheel) {
      setPhase('wheel');
      await awaitUser(0);
      setWinSoFar((value) => value + bonus.wheel!.cash);
    }
    if (bonus.kind === 'pick' && bonus.pick?.cells?.length) {
      setPickTotal(0);
      setPhase('pick');
      const opened = await new Promise<number[]>((resolve) => { pickWaiter.current = resolve; });
      const scored = scoreArcherPick(
        bonus.pick.cells,
        opened,
        bonus.pick.missLimit ?? 3,
        next.totalWin,
        live.current.bet,
        bonus.tier,
        live.current.game.maxWinMultiplier,
      );
      bonus.totalWin = scored.extra;
      bonus.floorAdded = scored.floorAdded;
      next.totalWin = scored.total;
      next.capped = next.capped || scored.capped;
      setRound({ ...next });
      setFeature({ ...bonus });
      setWinSoFar(scored.total);
      if (live.current.mode !== 'demo' && spinIdRef.current) {
        try {
          const response = await fetch('/api/slots/pick', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getApiHeaders() },
            body: JSON.stringify({ spinId: spinIdRef.current, gameId: live.current.game.id, opened }),
          });
          const data = await response.json();
          if (!data.success) throw new Error(data.error || 'Тир не записался');
          if (typeof data.balance === 'number') {
            settledBalance.current = data.balance;
            const setter = live.current.mode === 'coins' ? setCoins : setGramUnits;
            setter(data.balance);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Тир не записался');
        }
      }
    } else if (bonus.kind === 'pick' && bonus.pick) {
      setPhase('pick');
      await awaitUser(0);
      setWinSoFar((value) => value + bonus.totalWin);
    }
    if (bonus.spins.length) {
      setPhase('spins');
      for (let index = 0; index < bonus.spins.length; index += 1) {
        const step = bonus.spins[index];
        setCounter({ step: index + 1, total: bonus.spins.length });
        const first = bonus.kind === 'hold-win'
          ? (bonus.tier === 'natural' && index === 0 ? 'show' : 'roll')
          : 'roll';
        await playBoards(step.boards, true, first);
      }
    }
    if (bonus.floorAdded > 0) {
      setRibbon(`${copy.floor} +${money(bonus.floorAdded)}`);
      if (!bonus.spins.length && bonus.kind !== 'pick' && !bonus.wheel) setWinSoFar((value) => value + bonus.floorAdded);
      await wait(pace().show);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Спин и покупка                                                      */
  /* ------------------------------------------------------------------ */

  async function closeRound(spinId: string): Promise<number> {
    const response = await fetch('/api/slots/end-round', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getApiHeaders() },
      body: JSON.stringify({ spinId }),
    });
    const data = await response.json();
    if (!data.success) throw new Error(data.error || 'Раунд не закрылся');
    return Number(data.balance);
  }

  async function finishStakeRound(link: { rgsUrl: string; sessionID: string }) {
    try {
      setStakeBalance(await stakeEndRound(link.rgsUrl, link.sessionID));
    } catch (error) {
      setStakeError(error instanceof Error ? error.message : 'Unable to finish the round.');
      throw error;
    }
  }

  function allowsMode(name: string) {
    if (!limits?.gameModes) return true;
    return limits.gameModes.some(mode => mode.mode.toLowerCase() === name);
  }

  function serverMode(name: string) {
    if (!limits?.gameModes) return name;
    const mode = limits.gameModes.find(item => item.mode.toLowerCase() === name);
    if (!mode) throw new Error('This mode is unavailable.');
    return mode.mode;
  }

  function modePrice(name: string) {
    const mode = name.toLowerCase();
    return mode === 'super' ? 500 : mode === 'feature' ? 100 : mode === 'ante' ? 1.5 : 1;
  }

  async function requestStakeRound(input: Parameters<typeof stakePlay>[0]) {
    try {
      const played = await stakePlay(input);
      setPresentingStake({ baseBet: played.round.baseBet, costMultiplier: modePrice(played.round.mode) });
      return played;
    } catch (error) {
      // The server may have accepted the round before the connection failed.
      // Authenticate again before allowing another wager.
      setStakeError(error instanceof Error ? error.message : 'Reload to recover your round.');
      throw error;
    }
  }

  async function spin(): Promise<boolean> {
    if (spinningRef.current || (stakeOn && (!stakeReady || stakeError))) return false;
    const snap = live.current;
    spinningRef.current = true;
    setError('');
    setFeature(null);
    setPhase(null);
    setSpinning(true);
    try {
      if (voiced) await unlockMustSound();
      const saved = replayRef.current;
      if (launch.kind === 'replay' && saved) {
        setReplayStarted(true);
        const replayRound = roundFromBook(snap.game, saved.events, saved.baseBet);
        replayRound.totalWin = saved.payout;
        await present(replayRound);
        return true;
      }
      const link = stakeRef.current;
      if (link) {
        if (stakeBalance != null && stakeBalance < snap.charge) throw new Error(lang === 'en' ? 'Not enough balance' : 'Не хватает баланса');
        const started = performance.now();
        const played = await requestStakeRound({
          rgsUrl: link.rgsUrl,
          sessionID: link.sessionID,
          amount: snap.bet,
          mode: serverMode(snap.ante ? 'ante' : 'base'),
          currency: link.currency,
        });
        setStakeBalance(played.balance);
        const next = roundFromBook(snap.game, played.round.events, snap.bet);
        next.totalWin = played.round.payout;
        await present(next);
        const remaining = (limits?.minimumRoundDuration ?? 0) - (performance.now() - started);
        if (remaining > 0) await wait(remaining);
        if (played.round.active) await finishStakeRound(link);
        return true;
      }
      if (snap.mode === 'demo') {
        if (snap.demoChips < snap.charge) throw new Error('Не хватает демо-фишек');
        const next = spinSlot(snap.game, snap.bet, snap.ante);
        setDemoChips((value) => value - snap.charge);
        await present(next);
        setDemoChips((value) => value + next.totalWin);
        return true;
      }
      await ensureBalance();
      const spinId = crypto.randomUUID();
      spinIdRef.current = spinId;
      const response = await fetch('/api/slots/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getApiHeaders() },
        body: JSON.stringify({ gameId: snap.game.id, mode: snap.mode, bet: snap.bet, ante: snap.ante, spinId }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Спин не прошёл');
      const next = fromPayload(data);
      const setter = snap.mode === 'coins' ? setCoins : setGramUnits;
      setter(Number(data.balance));
      await present(next);
      if (next.totalWin > 0) setter(await closeRound(spinId));
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка спина');
      return false;
    } finally {
      spinningRef.current = false;
      setSpinning(false);
      setPresentingStake(null);
      if (voiced) stopMustSpin();
    }
  }

  async function buy(tier: 'regular' | 'top') {
    if (spinningRef.current || (stakeOn && (!stakeReady || stakeError || !stakeBuy))) return;
    const snap = live.current;
    spinningRef.current = true;
    const cost = snap.bet * (tier === 'top' ? 500 : 100);
    setError('');
    setFeature(null);
    setPhase(null);
    setSpinning(true);
    try {
      if (voiced) await unlockMustSound();
      const link = stakeRef.current;
      if (link) {
        if (stakeBalance != null && stakeBalance < cost) throw new Error(lang === 'en' ? 'Not enough balance' : 'Не хватает баланса');
        const started = performance.now();
        const played = await requestStakeRound({
          rgsUrl: link.rgsUrl,
          sessionID: link.sessionID,
          amount: snap.bet,
          mode: serverMode(tier === 'top' ? 'super' : 'feature'),
          currency: link.currency,
        });
        setStakeBalance(played.balance);
        const next = roundFromBook(snap.game, played.round.events, snap.bet);
        next.totalWin = played.round.payout;
        await present(next);
        const remaining = (limits?.minimumRoundDuration ?? 0) - (performance.now() - started);
        if (remaining > 0) await wait(remaining);
        if (played.round.active) await finishStakeRound(link);
        return;
      }
      if (snap.mode === 'demo') {
        if (snap.demoChips < cost) throw new Error('Не хватает демо-фишек на покупку бонуса');
        const next = buyBonus(snap.game, snap.bet, tier);
        setDemoChips((value) => value - cost);
        await present(next);
        setDemoChips((value) => value + next.totalWin);
        return;
      }
      await ensureBalance();
      const spinId = crypto.randomUUID();
      spinIdRef.current = spinId;
      const response = await fetch('/api/slots/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getApiHeaders() },
        body: JSON.stringify({ gameId: snap.game.id, mode: snap.mode, bet: snap.bet, buy: tier, spinId }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Покупка не прошла');
      const next = fromPayload(data);
      const setter = snap.mode === 'coins' ? setCoins : setGramUnits;
      setter(Number(data.balance));
      await present(next);
      if (next.totalWin > 0) setter(await closeRound(spinId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка покупки');
    } finally {
      spinningRef.current = false;
      setSpinning(false);
      setPresentingStake(null);
      if (voiced) stopMustSpin();
    }
  }

  function fromPayload(data: Record<string, unknown>): RoundResult {
    const boards = (data.boards as Board[] | undefined) ?? [{ grid: data.grid as string[][], wins: (data.wins as SpinWin[]) ?? [], multiplier: Number(data.multiplier ?? 1), win: Number(data.totalWin ?? 0) }];
    return {
      grid: (data.grid as string[][]) ?? boards[0].grid,
      boards,
      wins: (data.wins as SpinWin[]) ?? [],
      multiplier: Number(data.multiplier ?? 1),
      totalWin: Number(data.totalWin ?? 0),
      capped: Boolean(data.capped),
      scatterCount: Number(data.scatterCount ?? 0),
      events: (data.events as SlotEvent[]) ?? [],
      bonus: (data.bonus as BonusPlay | null) ?? null,
    };
  }

  async function runAuto(count: number) {
    setAutoOpen(false);
    stopAuto.current = false;
    for (let left = count; left > 0; left -= 1) {
      if (stopAuto.current) break;
      setAutoLeft(left);
      autoLeftRef.current = left;
      const ok = await spinRef.current();
      if (!ok || stopAuto.current) break;
    }
    setAutoLeft(0);
    autoLeftRef.current = 0;
  }

  /* ------------------------------------------------------------------ */
  /* Вывод                                                               */
  /* ------------------------------------------------------------------ */

  const money = (value: number) => stakeOn ? formatStake(value, stakeCurrency) : mode === 'gram' ? `${formatGramUnits(value)} GRAM` : String(value);
  const stakeLabel = stakeOn ? formatStake(charge, stakeCurrency) : mode === 'gram' ? formatGramUnits(charge) : String(charge);
  const balanceLabel = stakeOn
    ? (stakeBalance == null ? '…' : formatStake(stakeBalance, stakeCurrency))
    : mode === 'gram' ? `${formatGramUnits(balance || 0)} GRAM` : `${balance ?? '…'}`;
  function cycleSpeed() {
    if (limits?.disableTurbo) return;
    setSpeed((value) => value === 'slow' ? 'mid' : value === 'mid' && !limits?.disableSuperTurbo ? 'fast' : 'slow');
  }

  spinRef.current = spin;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (limits?.disableSpacebar) return;
      if (event.code !== 'Space' && event.key !== ' ') return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (game.id === 'golden-must' && tag === 'BUTTON' && (event.target as HTMLElement).matches(':focus-visible')) return;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      event.preventDefault();
      if (showInfo || betOpen || autoOpen || buyMenu || spinningRef.current) return;
      void spinRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showInfo, betOpen, autoOpen, buyMenu, limits, game.id]);
  autoLeftRef.current = autoLeft;
  const locked = spinning || autoLeft > 0;
  const board = shown?.board ?? emptyBoard;
  const Reel = game.id === 'golden-must' ? GoldenReel : SlotReel;
  const marks = markGrid(game, board);
  const inBonus = phase === 'spins';
  const bonusIntro = phase === 'intro';

  function reelHighlight(reelIndex: number): boolean[] {
    const hot = Array.from({ length: game.rows }, () => false);
    if (rolling || !showLines) return hot;
    for (const win of board.wins) {
      for (const cell of win.cells) if (cell.reel === reelIndex) hot[cell.row] = true;
    }
    return hot;
  }

  const pots = game.bonus.kind === 'hold-win'
    ? [...(feature?.pots ?? [{ name: 'Mini', value: 20, amount: bet * 20 }, { name: 'Minor', value: 50, amount: bet * 50 }, { name: 'Major', value: 200, amount: bet * 200 }]), { name: 'Grand', value: HOLD_WIN_GRAND, amount: bet * HOLD_WIN_GRAND }]
    : null;

  const intro = feature ? introText(game, feature, lang) : null;
  const heroSrc = slotHero(game.id);
  const cue = resolveHeroCue({
    gameId: game.id,
    phase,
    bonusKind: feature?.kind ?? null,
    label: board.label,
    marks: board.marks,
    cast,
  });
  const actToken = cue && cue.pose !== 'present'
    ? `${cue.pose}:${board.label ?? ''}:${cast?.title ?? ''}:${counter?.step ?? 0}:${board.marks?.length ?? 0}`
    : 'idle';
  const bombCells = game.id === 'mad-dj' && !rolling
    ? (board.marks ?? []).filter((mark) => mark.kind === 'bomb' && board.grid[mark.reel]?.[mark.row] === 'bomb')
    : [];
  const hurl = bombThrowTiming(speed);
  const bombDelay = bombCascadeDelay(shown?.shift);
  const bombToken = bombCells.map((cell) => `${cell.reel}-${cell.row}`).join('.');
  const wayArrows = game.id === 'mad-dj' && !rolling
    ? board.grid.flatMap((reel, reelIndex) => reel.flatMap((id, row) => (
      (id === 'way-left' || id === 'way-right') && board.marks?.some((mark) => mark.kind === 'way' && mark.reel === reelIndex && mark.row === row)
        ? [{ reel: reelIndex, row, dir: (id === 'way-left' ? -1 : 1) as 1 | -1 }]
        : []
    )))
    : [];
  const wayToken = wayArrows.map((arrow) => `${arrow.reel}-${arrow.row}-${arrow.dir}`).join('.');
  const replay = launch.kind === 'replay';

  if (chrome && (!bootDone || (stakeOn && !stakeReady && !stakeError))) {
    const note = !bootDone
      ? (lang === 'en' ? `Loading ${bootPct}%` : `Загрузка ${bootPct}%`)
      : (lang === 'en' ? 'Connecting' : 'Подключение');
    return <SlotBoot gameId={game.id} progress={bootDone ? 100 : bootPct} note={note} />;
  }

  if (stakeError || (stakeOn && !stakeReady)) {
    return (
      <main className={styles.stage} style={{ display: 'grid', placeItems: 'center', padding: 24 }}>
        <p style={{ maxWidth: 420, textAlign: 'center', fontWeight: 800 }}>
          {message(stakeError || (lang === 'en' ? 'Connecting to the game server…' : 'Подключение к серверу игры…'))}
        </p>
        <button type="button" onClick={() => window.location.reload()}>{lang === 'en' ? 'Reload' : 'Перезагрузить'}</button>
      </main>
    );
  }

  return (
    <main
      data-engine-game={engineGame}
      data-performing={rolling || inBonus}
      className={`${styles.stage} ${game.id === 'golden-must' ? styles.stageMust : ''} ${game.id === 'mad-dj' ? styles.stageDj : ''} ${inBonus ? styles.stageBonus : ''} ${pots ? styles.stagePots : ''}`}
      style={{ backgroundImage: `url(${slotBackdrop(game.id)})`, ['--accent' as string]: game.accent }}
    >
      <div className={styles.vignette} />
      <header className={styles.hud}>
        {stakeOn ? <span aria-hidden="true" /> : (
          <button
            type="button"
            className={styles.hudBack}
            data-chrome={chrome ? game.id : undefined}
            style={chrome ? { backgroundImage: `url(${chrome.exit})` } : undefined}
            aria-label={lang === 'en' ? 'Leave the game' : 'Выйти из игры'}
            onClick={onExit}
          >
            {chrome ? '' : '←'}
          </button>
        )}
        <div>
          <img className={styles.wordmark} src={slotLogo(game.id)} alt={lang === 'en' ? (EN_FEATURE[game.id] ?? game.title) : game.title} draggable={false} />
          {replay && launch.kind === 'replay' ? (
            <span className={styles.ribbon}>
              {replayCostLabel(launch, replayRef.current?.costMultiplier ?? 1)}
            </span>
          ) : null}
        </div>
        <div className={styles.hudTools}>
          {limits?.displayNetPosition && <small>{lang === 'en' ? 'Net' : 'Итог'} {money((stakeBalance ?? initialBalance.current) - initialBalance.current)}</small>}
          {limits?.displaySessionTimer && <small>{Math.floor(sessionSeconds / 60)}:{String(sessionSeconds % 60).padStart(2, '0')}</small>}
          {limits?.displayRtp && <small>RTP {((PUBLISHED[game.id]?.find(m => m.name === (ante ? 'ante' : 'base'))?.rtp ?? 0) * 100).toFixed(2)}%</small>}
          <button
              type="button"
              className={`${styles.hudLang} ${soundOn ? styles.hudSoundOn : ''}`}
              aria-pressed={soundOn}
              aria-label={soundOn ? (lang === 'en' ? 'Sound on' : 'Звук включён') : (lang === 'en' ? 'Sound off' : 'Звук выключен')}
              onClick={() => {
                const next = !soundOn;
                setMustSoundOn(next);
                setSoundOn(next);
                if (next && voiced) {
                  unlockMustSound();
                  if (rolling) playMustSpin();
                }
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9h4l5-4v14l-5-4H4z" />
                {soundOn ? <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="2" /> : <path d="M16 10l6 6M22 10l-6 6" fill="none" stroke="currentColor" strokeWidth="2" />}
              </svg>
            </button>
          {!stakeOn && <button
            type="button"
            className={styles.hudFlag}
            onClick={toggle}
            aria-label={lang === 'en' ? 'English' : 'Русский'}
          >
            {lang === 'en' ? <FlagUk /> : <FlagRu />}
          </button>}
        </div>
      </header>

      {mode === 'gram' && (
        <div className={styles.exchange}>
          <button type="button" onClick={() => void exchange('to-gram', 1000)}>{lang === 'en' ? '1000 coins → 1 GRAM' : '1000 монет → 1 GRAM'}</button>
          <button type="button" onClick={() => void exchange('to-coins', 1000)}>{lang === 'en' ? '1 GRAM → 1000 coins' : '1 GRAM → 1000 монет'}</button>
        </div>
      )}

      <section className={styles.board} data-bomb-stage="" style={{ ['--reels' as string]: String(game.reels), ['--rows' as string]: String(game.rows) }}>
        {game.id === 'mad-dj' && <div className={styles.djEqualizer} aria-hidden="true">{Array.from({ length: 16 }, (_, index) => <i key={index} style={{ ['--bar' as string]: index }} />)}</div>}
        {game.id === 'mad-dj' ? (
          <div
            className={styles.deckHero}
            data-act={cue?.pose === 'throw' ? 'throw' : cue?.pose === 'slash' ? 'slash' : cue?.pose === 'scratch' ? 'scratch' : phase === 'intro' ? 'bonus' : undefined}
            style={{
              ['--hurl-ms' as string]: `${hurl.hurlMs}ms`,
              ['--hurl-delay' as string]: `${bombDelay + hurl.beatMs}ms`,
              ['--throws' as string]: String(Math.max(1, bombCells.length)),
            }}
            aria-hidden
          >
            <div className={styles.deckIdle}>
              <img src="/img/slots/hero-dj-fader-a.png?v=4" alt="" draggable={false} />
              <i className={styles.platter} data-platter="" />
              <i className={styles.deckEye} style={{ left: '42.7%', top: '21.1%' }} />
              <i className={styles.deckEye} style={{ left: '51.4%', top: '18.6%' }} />
            </div>
            <div className={styles.deckSlide}>
              <img src="/img/slots/hero-dj-fader-b.png?v=4" alt="" draggable={false} />
              <i className={styles.deckEye} style={{ left: '38.8%', top: '22.5%' }} />
              <i className={styles.deckEye} style={{ left: '47.7%', top: '19.5%' }} />
            </div>
            <div className={styles.deckThrow}>
              <img src="/img/slots/hero-dj-throw.png?v=4" alt="" draggable={false} />
              <i className={styles.deckEye} style={{ left: '36.1%', top: '22.7%' }} />
              <i className={styles.deckEye} style={{ left: '45.1%', top: '19.5%' }} />
              <i className={styles.throwHand} data-throw-hand="" />
            </div>
            <div className={styles.deckWind}>
              <img src="/img/slots/hero-dj-raise.png?v=1" alt="" draggable={false} />
            </div>
          </div>
        ) : heroSrc ? (
          <img key={actToken} className={`${styles.hero} ${sideHeroClass(game.id, cue)}`} src={heroSrc} alt="" draggable={false} />
        ) : null}
        <div className={styles.frameWrap}>
          {pots ? (
            <div className={styles.pots}>
              {pots.map((pot) => (
                <span key={pot.name} className={pot.name === 'Grand' ? styles.potGrand : ''}>
                  <small>{pot.name}</small>
                  <b>{money(pot.amount)}</b>
                </span>
              ))}
            </div>
          ) : null}
          <div className={styles.ribbonRow}>
            {cue && heroSrc && phase !== 'pick' && game.id !== 'mad-dj' ? (
              <img key={actToken} className={`${styles.bonusHero} ${sideHeroClass(game.id, cue)}`} src={heroSrc} alt="" draggable={false} />
            ) : null}
            {(game.id !== 'golden-must' || phase === 'pick') && <div className={styles.winPlaque} data-skin={game.id} data-hot={!rolling && (phase === 'pick' ? pickTotal : winSoFar) > 0 ? '1' : undefined}>
              <span>{copy.win}</span>
              <WinFigure value={phase === 'pick' ? pickTotal : winSoFar} format={money} />
            </div>}
            {counter ? <em className={styles.counter}>{feature ? bonusTitle(game, lang) : ''} · {counter.step}/{counter.total}</em> : null}
            {ribbon ? <em className={styles.ribbon}>{translateRibbon(ribbon, game, lang)}</em> : null}
          </div>
          <div className={styles.frame} data-skin={game.id} data-win={!rolling && board.wins.some((win) => win.amount > 0) ? '1' : undefined}>
            <div className={styles.reelStage}>
            <div className={styles.reels}>
              {board.grid.map((reel, reelIndex) => (
                <Reel
                  key={`${game.id}-${reelIndex}`}
                  gameId={game.id}
                  reelIndex={reelIndex}
                  rows={game.rows}
                  symbolIds={game.symbols.filter((symbol) => !symbol.bonusOnly).map((symbol) => symbol.id)}
                  wildIds={wildIds}
                  landed={reel}
                  values={board.values?.[reelIndex]}
                  marks={marks?.[reelIndex]}
                  locked={board.locked?.[reelIndex]}
                  fresh={shown?.fresh?.[reelIndex]}
                  arrive={shown?.arrive?.[reelIndex]}
                  shift={shown?.shift?.[reelIndex]}
                  popping={shown?.popping?.[reelIndex]}
                  rolling={rolling}
                  speed={speed}
                  bonus={inBonus}
                  extraMs={extra[reelIndex] ?? 0}
                  priorExtra={openPriorExtra(board.locked, extra, reelIndex)}
                  playIndex={openOrder(board.locked, reelIndex)}
                  highlight={reelHighlight(reelIndex)}
                  curtain={board.curtains?.[reelIndex] ?? null}
                />
              ))}
            </div>
            <HeroStage gameId={game.id} cue={cue} replayKey={actToken} />
            {!rolling && showLines && game.mechanic !== 'cluster' ? (
              <WinTrace gameId={game.id} reels={game.reels} rows={game.rows} wins={board.wins} color={game.accent} />
            ) : null}
            </div>
            {feature?.pick?.cells?.length && phase === 'pick' ? (
              <PickBonus
                heroSrc={heroSrc}
                gameId={game.id}
                cells={feature.pick.cells}
                columns={feature.pick.columns ?? 6}
                rows={feature.pick.rows ?? 6}
                missLimit={feature.pick.missLimit ?? 3}
                bet={bet}
                moneyLabel={money}
                auto={autoLeft > 0}
                onProgress={setPickTotal}
                onDone={(opened) => {
                  const resolve = pickWaiter.current;
                  pickWaiter.current = null;
                  resolve?.(opened);
                }}
              />
            ) : null}
          </div>
        </div>
        {wayArrows.length ? <WayThrow arrows={wayArrows} token={wayToken} fast={speed === 'fast'} /> : null}
        {bombCells.length ? (
          <BombThrow
            cells={bombCells}
            token={bombToken}
            art="/img/slots/clear/sym-bomb-dj.jpg?v=2"
            launchMs={hurl.launchMs + bombDelay}
            gapMs={hurl.gapMs}
            fast={speed === 'fast'}
          />
        ) : null}
      </section>

      <GameConsole
        gameId={game.id}
        allowAnte={ante || allowsMode('ante')}
        allowSpin={launch.kind === 'replay' || allowsMode(ante ? 'ante' : 'base')}
        locked={locked}
        spinning={spinning}
        showLines={showLines}
        ante={ante}
        autoLeft={autoLeft}
        speed={speed}
        stakeLabel={stakeLabel}
        balanceLabel={balanceLabel}
        winLabel={winSoFar > 0 ? money(winSoFar) : '—'}
        winHot={winSoFar > 0}
        allowBuy={replay ? false : (stakeOn ? stakeBuy : allowBuy)}
        allowAuto={replay ? false : (stakeOn ? stakeAuto : allowAuto)}
        replay={replay}
        replayStarted={replayStarted}
        onBuy={() => { if (allowBuy) setBuyMenu(true); }}
        onToggleLines={() => setShowLines((value) => !value)}
        onSpin={() => void spin()}
        onAuto={() => {
          if (!allowAuto) return;
          if (autoLeft) {
            stopAuto.current = true;
            setAutoLeft(0);
            return;
          }
          if (!spinning) setAutoOpen(true);
        }}
        onInfo={() => setShowInfo(true)}
        allowSpeed={!limits?.disableTurbo}
        onSpeed={cycleSpeed}
        onAnte={() => setAnte((value) => !value)}
        onBet={(dir) => setBetIndex((value) => Math.min(bets.length - 1, Math.max(0, value + dir)))}
        onMaxBet={() => { if (!locked) setBetIndex(bets.length - 1); }}
        atMaxBet={betIndex >= bets.length - 1}
        onOpenBets={() => { if (!locked) setBetOpen(true); }}
        winKey={game.mechanic === 'ways' ? 'Пути' : game.mechanic === 'lines' || game.mechanic === 'both-ways' ? 'Линии' : 'Поле'}
      />

      {error && <p className={styles.toast}>{message(playerNote(error, lang))}</p>}
      {mode === 'gram' && !gramReady && (
        <p className={styles.toast}>{playerNote('Для GRAM нужно один раз применить scripts/sql/slots-wallet.sql', lang)}</p>
      )}

      {feature && intro && bonusIntro && game.id === 'mad-dj' && (
        <div className={styles.djShow}>
          <img className={styles.djShowArt} src="/img/slots/dj-bonus-open.jpg?v=1" alt="" />
          <div className={styles.djShowLights} aria-hidden />
          <div className={styles.djShowCard}>
            <p>{feature.tier === 'top' ? (lang === 'en' ? 'Super bonus' : 'Супер-бонус') : (lang === 'en' ? 'Bonus game' : 'Бонусная игра')}</p>
            <strong>{intro.title}</strong>
            <span>{intro.text}</span>
            <button type="button" className={styles.djShowGo} onClick={release}>{intro.button}</button>
          </div>
        </div>
      )}
      {feature && bonusIntro && game.id === 'golden-must' && <GoldenIntro stars={feature.scatterCount} onStart={release} />}
      {feature && intro && bonusIntro && game.id !== 'mad-dj' && game.id !== 'golden-must' && (
        <div className={styles.overlay}>
          <div className={`${styles.sheet} ${styles.congrats}`}>
            {heroSrc ? <img className={`${styles.sheetHero} ${sideHeroClass(game.id, { pose: 'present', cells: [] })}`} src={heroSrc} alt="" /> : null}
            <p>{feature.tier === 'natural' ? (lang === 'en' ? 'Congratulations!' : 'Поздравляем!') : feature.tier === 'top' ? (lang === 'en' ? 'Super feature bought' : 'Супер-бонус куплен') : (lang === 'en' ? (social ? 'Feature activated' : 'Feature bought') : (social ? 'Бонус активирован' : 'Бонус куплен'))}</p>
            <strong>{intro.title}</strong>
            <span>{intro.text}</span>
            <button type="button" className={styles.sheetGo} onClick={release}>{intro.button}</button>
          </div>
        </div>
      )}
      {feature?.wheel && phase === 'wheel' && (
        <WheelBonus
          heroSrc={heroSrc}
          stops={feature.wheel.stops}
          boost={feature.tier === 'top' ? 2.25 : 1}
          cash={feature.wheel.cash}
          moneyLabel={money}
          auto={autoLeft > 0}
          onDone={release}
        />
      )}
      {feature && phase === 'done' && bigMultiple == null && game.id === 'mad-dj' && (
        <button type="button" className={styles.djShow} onClick={release}>
          <img className={`${styles.djShowArt} ${styles.djShowWin}`} src="/img/slots/dj-bonus-win.jpg?v=2" alt="" />
          <span className={styles.djShowLights} aria-hidden />
          <span className={styles.djShowCard}>
            <p>{lang === 'en' ? 'BONUS WIN' : 'ВЫИГРЫШ БОНУСА'}</p>
            <strong>{money(feature.totalWin)}</strong>
            <em>{featureSpinLine(feature, lang === 'en')}</em>
            {round?.capped ? <i>{copy.cap}</i> : null}
            <small>{lang === 'en' ? 'Click anywhere to continue' : 'Нажмите, чтобы продолжить'}</small>
          </span>
        </button>
      )}
      {feature && phase === 'done' && game.id === 'golden-must' && round && (
        <GoldenResult amount={money(feature.totalWin)} multiple={round.totalWin / bet} capped={Boolean(round.capped)}
          spins={featureSpinLine(feature, lang === 'en')} onClose={release} />
      )}
      {feature && phase === 'done' && bigMultiple == null && game.id !== 'mad-dj' && game.id !== 'golden-must' && (
        <button type="button" className={styles.featureEnd} onClick={release}>
          <span className={styles.featurePlaque}>
            <p>{lang === 'en' ? 'CONGRATULATIONS!' : 'ПОЗДРАВЛЯЕМ!'}</p>
            <span>{lang === 'en' ? 'YOU WON' : 'ВЫ ВЫИГРАЛИ'}</span>
            <strong>{money(feature.totalWin)}</strong>
            <em>{featureSpinLine(feature, lang === 'en')}</em>
            {round?.capped ? <i>{copy.cap}</i> : null}
            <small>{lang === 'en' ? 'Click anywhere to continue' : 'Нажмите в любом месте, чтобы продолжить'}</small>
          </span>
        </button>
      )}
      {buyMenu && allowBuy && game.id === 'golden-must' && (
        <GoldenBuy bet={bet} money={money} balance={stakeOn ? stakeBalance : balance}
          regular={allowsMode('feature')} top={allowsMode('super')} onClose={() => setBuyMenu(false)}
          onActivate={tier => { setBuyMenu(false); void buy(tier); }} />
      )}
      {buyMenu && allowBuy && game.id !== 'golden-must' && (
        <div className={styles.overlay}>
          <div className={`${styles.sheet} ${styles.buyModal} ${game.id === 'mad-dj' ? styles.buyDj : ''}`}>
            <p className={styles.buyKicker}>{lang === 'en' ? 'Features' : 'Бонусы'}</p>
            <div className={styles.buyChoices}>
              <button type="button" disabled={!allowsMode('feature')} onClick={() => { setBuyMenu(false); void buy('regular'); }}>
                <span className={styles.buyCopy}>
                  <b>{lang === 'en' ? (EN_FEATURE[game.id] ?? game.bonus.title) : game.bonus.title}</b>
                  <small>{(BUY_BLURB[game.id] ?? BUY_BLURB['golden-must'])[lang][0]}</small>
                  <strong>{money(bet * 100)}</strong>
                  <i>{lang === 'en' ? `floor ${money(bet * 10)}` : `пол ${money(bet * 10)}`}</i>
                  <em>{lang === 'en' ? 'Activate' : 'Активировать'}</em>
                </span>
              </button>
              <button type="button" disabled={!allowsMode('super')} className={styles.buyChoiceTop} onClick={() => { setBuyMenu(false); void buy('top'); }}>
                <span className={styles.buyCopy}>
                  <b>{lang === 'en' ? `Top · ${EN_FEATURE[game.id] ?? game.bonus.title}` : `Топ · ${game.bonus.title}`}</b>
                  <small>{(BUY_BLURB[game.id] ?? BUY_BLURB['golden-must'])[lang][1]}</small>
                  <strong>{money(bet * 500)}</strong>
                  <i>{lang === 'en' ? `floor ${money(bet * 50)}` : `пол ${money(bet * 50)}`}</i>
                  <em>{lang === 'en' ? 'Activate' : 'Активировать'}</em>
                </span>
              </button>
            </div>
            <button type="button" className={styles.buyCancel} onClick={() => setBuyMenu(false)}>{lang === 'en' ? 'Close' : 'Закрыть'}</button>
          </div>
        </div>
      )}
      {betOpen && (
        <div className={styles.overlay}>
          <div className={styles.sheet}>
            <p>{copy.stake}</p>
            <span>{money(bets[0])} – {money(bets[bets.length - 1])}</span>
            <button type="button" className={styles.betMax} onClick={() => { setBetIndex(bets.length - 1); setBetOpen(false); }}>{copy.maxBet}</button>
            <div className={styles.betGrid}>
              {bets.map((value, index) => (
                <button
                  key={value}
                  type="button"
                  className={index === betIndex ? styles.betOn : ''}
                  onClick={() => { setBetIndex(index); setBetOpen(false); }}
                >
                  {stakeOn ? formatStake(value, stakeCurrency) : mode === 'gram' ? formatGramUnits(value) : value.toLocaleString('ru-RU')}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setBetOpen(false)}>{lang === 'en' ? 'Close' : 'Закрыть'}</button>
          </div>
        </div>
      )}
      {autoOpen && (
        <div className={styles.overlay}>
          <div className={styles.sheet}>
            <p>{lang === 'en' ? 'Auto spins' : 'Автоспины'}</p>
            <span>{lang === 'en' ? 'How many spins to run in a row' : 'Сколько вращений запустить подряд'}</span>
            <div className={styles.autoList}>
              {[10, 20, 50, 100].map((count) => (
                <button key={count} type="button" onClick={() => void runAuto(count)}>{count}</button>
              ))}
            </div>
            <button type="button" onClick={() => setAutoOpen(false)}>{lang === 'en' ? 'Cancel' : 'Отмена'}</button>
          </div>
        </div>
      )}

      {feature?.curtainWheel && phase === 'curtain' ? (
        <CurtainWheel index={feature.curtainWheel.index} stars={feature.scatterCount} auto={autoLeft > 0} onDone={release} />
      ) : null}
      {showInfo && <SlotInfo game={game} bet={bet} gram={mode === 'gram'} engineCurrency={stakeOn ? stakeCurrency : undefined} onClose={() => setShowInfo(false)} />}
      {bigMultiple != null && round && game.id === 'golden-must' && (
        <GoldenResult amount={money(round.totalWin)} multiple={bigMultiple} capped={Boolean(round.capped)} onClose={release} />
      )}
      {bigMultiple != null && round && game.id !== 'golden-must' && (
        <BigWin
          gameId={game.id}
          multiple={bigMultiple}
          amountLabel={money(round.totalWin)}
          capped={Boolean(round.capped)}
          onClose={() => {
            if (voiced) stopMustEpic();
            release();
          }}
        />
      )}
    </main>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
