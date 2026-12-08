import type { Board, BonusPlay, Mark, RoundResult, SpinStep, SpinWin, Tier } from './engine';
import type { SlotGame } from './games';

/**
 * Книга раунда в духе Stake Engine: упорядоченный список событий и итоговый payoutMultiplier.
 * Суммы — в сотых долях ставки (как центы при ставке 1.00), payoutMultiplier — целое, x11.5 = 1150.
 */
export type BookEvent = { index: number; type: string } & Record<string, unknown>;

export type Book = {
  id: number;
  events: BookEvent[];
  payoutMultiplier: number;
};

function cents(amount: number, bet: number): number {
  return Math.round((amount / bet) * 100);
}

function boardSymbols(game: SlotGame, item: Board) {
  return item.grid.map((reel, reelIndex) => reel.map((id, row) => {
    const symbol = game.symbols.find((entry) => entry.id === id);
    const cell: Record<string, unknown> = { name: id };
    if (symbol?.multiplier) cell.multiplier = symbol.multiplier;
    const value = item.values?.[reelIndex]?.[row];
    if (value != null) cell.value = value;
    if (item.locked?.[reelIndex]?.[row]) cell.locked = true;
    return cell;
  }));
}

function anticipation(game: SlotGame, item: Board): boolean[] {
  const trigger = game.symbols.find((symbol) => symbol.scatter || symbol.bonusCoin)?.id;
  if (!trigger) return item.grid.map(() => false);
  let seen = 0;
  return item.grid.map((reel) => {
    const waiting = seen >= Math.max(1, game.trigger - 1);
    if (reel.some((id) => id === trigger)) seen += 1;
    return waiting;
  });
}

function pushBoard(events: BookEvent[], game: SlotGame, item: Board, bet: number, gameType: 'basegame' | 'freegame', running: { total: number }) {
  events.push({
    index: events.length,
    type: 'reveal',
    board: boardSymbols(game, item),
    paddingPositions: item.grid.map(() => null),
    anticipation: anticipation(game, item),
    gameType,
    label: item.label ?? null,
    marks: item.marks ?? [],
    curtains: item.curtains ?? null,
  });
  if (item.wins.length) {
    events.push({
      index: events.length,
      type: 'winInfo',
      totalWin: cents(item.win, bet),
      wins: item.wins.map((win) => ({
        symbol: win.symbolId,
        kind: win.count,
        win: cents(win.amount, bet),
        positions: win.cells,
        meta: {
          type: win.kind,
          lineIndex: win.lineIndex ?? null,
          direction: win.direction ?? null,
          ways: win.ways ?? null,
          multiplier: item.multiplier,
        },
      })),
    });
  }
  if (item.win > 0) {
    running.total += item.win;
    events.push({ index: events.length, type: 'setWin', amount: cents(item.win, bet) });
    events.push({ index: events.length, type: 'setTotalWin', amount: cents(running.total, bet) });
  }
}

export function toBook(game: SlotGame, round: RoundResult, bet: number, id: number): Book {
  const events: BookEvent[] = [];
  const running = { total: 0 };

  for (const item of round.boards) pushBoard(events, game, item, bet, 'basegame', running);

  const bonus = round.bonus;
  if (bonus) {
    const triggerCells = round.boards[round.boards.length - 1].wins.find((win) => win.kind === 'scatter')?.cells ?? [];
    events.push({
      index: events.length,
      type: bonus.kind === 'hold-win' ? 'holdWinTrigger' : bonus.kind === 'wheel' ? 'wheelTrigger' : bonus.kind === 'pick' ? 'pickTrigger' : 'freeSpinTrigger',
      totalFs: bonus.spins.length,
      tier: bonus.tier,
      positions: triggerCells,
    });
    if (bonus.curtainWheel) {
      events.push({
        index: events.length,
        type: 'curtainWheel',
        segment: bonus.curtainWheel.index,
        spins: bonus.curtainWheel.spins,
        min: bonus.curtainWheel.min,
        label: bonus.curtainWheel.label,
      });
    }
    if (bonus.wheel) {
      for (const stop of bonus.wheel.stops) {
        events.push({ index: events.length, type: 'wheelStop', level: stop.level, segment: stop.index });
      }
      if (bonus.wheel.cash > 0) {
        running.total += bonus.wheel.cash;
        events.push({ index: events.length, type: 'setWin', amount: cents(bonus.wheel.cash, bet) });
        events.push({ index: events.length, type: 'setTotalWin', amount: cents(running.total, bet) });
      }
    }
    if (bonus.pick?.cells?.length) {
      events.push({
        index: events.length,
        type: 'pickField',
        columns: bonus.pick.columns ?? null,
        rows: bonus.pick.rows ?? null,
        missLimit: bonus.pick.missLimit ?? null,
        cells: bonus.pick.cells.map((cell) => ({ kind: cell.kind, value: cell.value })),
      });
    }
    if (bonus.pick) {
      bonus.pick.reveals.forEach((reveal, position) => {
        events.push({ index: events.length, type: 'pickReveal', position, kind: reveal.kind, value: reveal.value, win: cents(reveal.amount, bet) });
        if (reveal.amount > 0) {
          running.total += reveal.amount;
          events.push({ index: events.length, type: 'setTotalWin', amount: cents(running.total, bet) });
        }
      });
    }
    bonus.spins.forEach((step, spinIndex) => {
      events.push({ index: events.length, type: 'updateFreeSpin', amount: spinIndex + 1, total: bonus.spins.length, label: step.label ?? null });
      for (const item of step.boards) pushBoard(events, game, item, bet, 'freegame', running);
    });
    if (bonus.floorAdded > 0) {
      events.push({ index: events.length, type: 'buyFloor', amount: cents(bonus.floorAdded, bet) });
    }
  }

  const payout = cents(round.totalWin, bet);
  if (running.total <= 0) events.push({ index: events.length, type: 'setTotalWin', amount: 0 });
  if (round.capped) {
    events.push({ index: events.length, type: 'wincap', amount: payout });
    events.push({ index: events.length, type: 'setTotalWin', amount: payout });
  }
  events.push({ index: events.length, type: 'finalWin', amount: payout, capped: round.capped });

  return { id, events, payoutMultiplier: payout };
}

function coinsOf(cents: number, baseBet: number): number {
  return (cents / 100) * baseBet;
}

/** Собрать раунд, который уже умеет проигрывать клиент, только из событий книги. */
export function roundFromBook(game: SlotGame, events: BookEvent[], baseBet: number): RoundResult {
  const base: Board[] = [];
  const steps: SpinStep[] = [];
  let phase: 'base' | 'free' = 'base';
  let pending: Board | null = null;
  let curtainWheel: BonusPlay['curtainWheel'];
  let tier: Tier = 'natural';
  let scatterCount = 0;
  let floorAdded = 0;
  let capped = false;
  let totalCents = 0;
  let triggered = false;

  const flush = () => {
    if (!pending) return;
    if (phase === 'base') base.push(pending);
    else steps[steps.length - 1]?.boards.push(pending);
    pending = null;
  };

  for (const event of events) {
    if (event.type === 'reveal') {
      flush();
      if (event.gameType === 'freegame') phase = 'free';
      const raw = (event.board as { name: string; value?: number; locked?: boolean }[][]) ?? [];
      const grid = raw.map((reel) => reel.map((cell) => String(cell.name)));
      const values = raw.map((reel) => reel.map((cell) => (typeof cell.value === 'number' ? cell.value : null)));
      const hasValue = values.some((column) => column.some((value) => value != null));
      const hasLock = raw.some((reel) => reel.some((cell) => cell.locked));
      pending = {
        grid,
        wins: [],
        multiplier: 1,
        win: 0,
        values: hasValue ? values : undefined,
        locked: hasLock ? raw.map((reel) => reel.map((cell) => Boolean(cell.locked))) : undefined,
        marks: Array.isArray(event.marks) && event.marks.length ? event.marks as Mark[] : undefined,
        label: typeof event.label === 'string' ? event.label : undefined,
        curtains: Array.isArray(event.curtains) ? event.curtains as (number | null)[] : undefined,
      };
    } else if (event.type === 'winInfo' && pending) {
      const rows = (event.wins as {
        symbol: string;
        kind: number;
        win: number;
        positions: SpinWin['cells'];
        meta?: { type?: SpinWin['kind']; lineIndex?: number | null; direction?: 'ltr' | 'rtl' | null; ways?: number | null; multiplier?: number };
      }[]) ?? [];
      pending.wins = rows.map((row) => {
        const symbol = game.symbols.find((entry) => entry.id === row.symbol);
        return {
          kind: row.meta?.type ?? 'line',
          symbolId: row.symbol,
          symbolName: symbol?.name ?? row.symbol,
          count: row.kind,
          lineIndex: row.meta?.lineIndex ?? undefined,
          direction: row.meta?.direction ?? undefined,
          ways: row.meta?.ways ?? undefined,
          cells: row.positions ?? [],
          amount: coinsOf(row.win, baseBet),
        };
      });
      const multiplier = rows.find((row) => (row.meta?.multiplier ?? 1) > 1)?.meta?.multiplier;
      if (multiplier) pending.multiplier = multiplier;
    } else if (event.type === 'setWin' && pending) {
      pending.win = coinsOf(Number(event.amount ?? 0), baseBet);
    } else if (event.type === 'freeSpinTrigger' || event.type === 'holdWinTrigger' || event.type === 'wheelTrigger' || event.type === 'pickTrigger') {
      flush();
      triggered = true;
      phase = 'free';
      if (event.tier === 'regular' || event.tier === 'top' || event.tier === 'natural') tier = event.tier;
      scatterCount = Array.isArray(event.positions) ? event.positions.length : Number(event.totalFs ?? 0);
    } else if (event.type === 'updateFreeSpin') {
      flush();
      phase = 'free';
      steps.push({ boards: [], totalWin: 0, label: typeof event.label === 'string' ? event.label : undefined });
    } else if (event.type === 'curtainWheel') {
      curtainWheel = {
        index: Number(event.segment ?? 0),
        spins: Number(event.spins ?? 0),
        min: Number(event.min ?? 0),
        label: String(event.label ?? ''),
      };
    } else if (event.type === 'buyFloor') {
      floorAdded = coinsOf(Number(event.amount ?? 0), baseBet);
    } else if (event.type === 'wincap') {
      capped = true;
    } else if (event.type === 'finalWin') {
      totalCents = Number(event.amount ?? 0);
      if (event.capped) capped = true;
    }
  }
  flush();
  for (const step of steps) step.totalWin = step.boards.reduce((sum, board) => sum + board.win, 0);

  const bonus: BonusPlay | null = triggered || steps.length || curtainWheel
    ? {
      kind: game.bonus.kind,
      title: game.bonus.title,
      rule: game.bonus.rule,
      scatterCount,
      tier,
      spins: steps,
      curtainWheel,
      floorAdded,
      totalWin: Math.max(0, coinsOf(totalCents, baseBet) - base.reduce((sum, board) => sum + board.win, 0)),
    }
    : null;

  const boards = base.length ? base : [{ grid: Array.from({ length: game.reels }, () => Array.from({ length: game.rows }, () => game.symbols[0].id)), wins: [], multiplier: 1, win: 0 }];
  return {
    grid: boards[0].grid,
    boards,
    wins: boards.flatMap((board) => board.wins),
    multiplier: boards[boards.length - 1]?.multiplier ?? 1,
    totalWin: coinsOf(totalCents, baseBet),
    capped,
    scatterCount,
    events: [],
    bonus,
  };
}
