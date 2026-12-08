import type { BookEvent } from './book';

/** Суммы Stake: 1_000_000 = 1.00 валюты. */
export const STAKE_AMOUNT = 1_000_000;

export type StakeLaunch =
  | { kind: 'local' }
  | { kind: 'error'; message: string }
  | {
    kind: 'play';
    rgsUrl: string;
    sessionID: string;
    lang: string;
    device: string;
    replay: false;
  }
  | {
    kind: 'replay';
    rgsUrl: string;
    lang: string;
    device: string;
    game: string;
    version: string;
    mode: string;
    event: string;
    amount: number;
    currency: string;
    replay: true;
  };

export type StakeConfig = {
  currency: string;
  betLevels: number[];
  defaultBet: number;
  displayNetPosition: boolean;
  displaySessionTimer: boolean;
  displayRtp: boolean;
  disableSpacebar: boolean;
  disableTurbo: boolean;
  disableSuperTurbo: boolean;
  minimumRoundDuration: number;
  gameModes?: { mode: string; costMultiplier: number }[];
  allowAuto: boolean;
  allowBuy: boolean;
  balance: number;
  resume: StakeRound | null;
};

export type StakeRound = {
  events: BookEvent[];
  payout: number;
  costMultiplier: number;
  baseBet: number;
  mode: string;
  active: boolean;
};

function originOf(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProtocol);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol === 'http:' && !local) return null;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.') && !local) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function readStakeLaunch(params: URLSearchParams, requireRgs = false): StakeLaunch {
  const replay = params.get('replay') === 'true' || params.get('replay') === '1';
  const rgsRaw = params.get('rgs_url');
  if (rgsRaw === null && !replay && !requireRgs) return { kind: 'local' };
  const rgsUrl = rgsRaw ? originOf(rgsRaw) : null;
  if (!rgsUrl) return { kind: 'error', message: 'The game server address is invalid.' };
  const lang = params.get('lang') || params.get('language') || 'en';
  const device = params.get('device') === 'mobile' ? 'mobile' : 'desktop';
  if (replay) {
    const event = params.get('event') || '';
    const mode = params.get('mode') || '';
    const game = params.get('game') || '';
    const version = params.get('version') || params.get('gameVersion') || '';
    if (!event || !mode || !game || !version) return { kind: 'error', message: 'This replay is missing its round.' };
    return {
      kind: 'replay',
      rgsUrl,
      lang,
      device,
      game,
      version,
      mode,
      event,
      amount: Number.isSafeInteger(Number(params.get('amount'))) && Number(params.get('amount')) > 0
        ? Number(params.get('amount')) / STAKE_AMOUNT : 1,
      currency: (params.get('currency') || 'USD').toUpperCase(),
      replay: true,
    };
  }
  const sessionID = params.get('sessionID') || params.get('sessionId') || '';
  if (!sessionID) return { kind: 'error', message: 'This session is missing.' };
  return { kind: 'play', rgsUrl, sessionID, lang, device, replay: false };
}

async function post(rgsUrl: string, path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(`${rgsUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('The game server did not answer.');
  }
  const data = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok || !data || data.error) {
    const message = typeof data?.message === 'string'
      ? data.message
      : typeof data?.error === 'string'
        ? data.error
        : 'The game server rejected the request.';
    throw new Error(message);
  }
  return data;
}

function flag(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 0 || value === '0') return false;
  if (value === 1 || value === '1') return true;
  return fallback;
}

function eventsOf(state: unknown): BookEvent[] {
  if (Array.isArray(state)) return state as BookEvent[];
  if (state && typeof state === 'object' && Array.isArray((state as { events?: unknown }).events)) {
    return (state as { events: BookEvent[] }).events;
  }
  return [];
}

function roundOf(raw: Record<string, unknown> | null | undefined, fallbackBet: number): StakeRound | null {
  if (!raw) return null;
  const mode = String(raw.mode ?? 'base');
  const amount = Number(raw.amount ?? 0);
  const baseBet = amount > 0 ? amount / STAKE_AMOUNT : fallbackBet;
  const payout = raw.payout == null
    ? Number(raw.payoutMultiplier) * baseBet
    : Number(raw.payout) / STAKE_AMOUNT;
  if (!Number.isFinite(payout) || payout < 0) throw new Error('Invalid round payout.');
  const events = eventsOf(raw.state);
  const finalWin = events.at(-1);
  if (!Number.isFinite(baseBet) || baseBet <= 0 || !finalWin || finalWin.type !== 'finalWin') {
    throw new Error('The game server sent an incomplete round. Reload to recover it.');
  }
  const expectedPayout = Number(finalWin.amount) / 100 * baseBet;
  if (!Number.isFinite(expectedPayout) || Math.abs(expectedPayout - payout) > 1 / STAKE_AMOUNT) {
    throw new Error('The round result could not be verified. Reload to recover it.');
  }
  return {
    events,
    payout,
    costMultiplier: Number(raw.costMultiplier ?? 1),
    baseBet,
    mode,
    active: raw.active !== false,
  };
}

export async function stakeAuthenticate(launch: Extract<StakeLaunch, { kind: 'play' }>): Promise<StakeConfig> {
  const data = await post(launch.rgsUrl, '/wallet/authenticate', {
    sessionID: launch.sessionID,
  });
  const balance = (data.balance ?? {}) as { amount?: number; currency?: string };
  const config = (data.config ?? {}) as {
    betLevels?: number[];
    minBet?: number;
    maxBet?: number;
    stepBet?: number;
    defaultBetLevel?: number;
    gameModes?: StakeConfig['gameModes'];
    jurisdiction?: Record<string, unknown>;
  };
  const jurisdiction = config.jurisdiction ?? {};
  const min = config.minBet ?? 0;
  const max = config.maxBet ?? Number.MAX_SAFE_INTEGER;
  const step = config.stepBet ?? 0;
  const levels = (config.betLevels ?? [])
    .filter(level => Number.isSafeInteger(level) && level > 0 && level >= min && level <= max && (!step || (level - min) % step === 0))
    .map(level => level / STAKE_AMOUNT);
  if (!levels.length) throw new Error('The game server sent no bet levels.');
  const defaultMicro = Number(config.defaultBetLevel ?? levels[0] * STAKE_AMOUNT);
  const defaultBet = levels.reduce((best, level) => (
    Math.abs(level * STAKE_AMOUNT - defaultMicro) < Math.abs(best * STAKE_AMOUNT - defaultMicro) ? level : best
  ), levels[0]);
  const allowAuto = flag(jurisdiction.autoplay ?? jurisdiction.enableAutoplay, true)
    && !flag(jurisdiction.disabledAutoplay ?? jurisdiction.autoplayDisabled, false);
  const allowBuy = flag(jurisdiction.bonusBuy ?? jurisdiction.enableBuyFeature, true)
    && !flag(jurisdiction.disabledBuyFeature ?? jurisdiction.bonusBuyDisabled, false);
  const round = (data.round ?? null) as Record<string, unknown> | null;
  return {
    currency: String(balance.currency ?? 'USD'),
    betLevels: levels,
    defaultBet,
    displayNetPosition: flag(jurisdiction.displayNetPosition, false),
    displaySessionTimer: flag(jurisdiction.displaySessionTimer, false),
    displayRtp: flag(jurisdiction.displayRTP, false),
    disableSpacebar: flag(jurisdiction.disabledSpacebar, false),
    disableTurbo: flag(jurisdiction.disabledTurbo, false),
    disableSuperTurbo: flag(jurisdiction.disabledSuperTurbo, false),
    minimumRoundDuration: Math.max(0, Number(jurisdiction.minimumRoundDuration) || 0),
    gameModes: config.gameModes,
    allowAuto,
    allowBuy,
    balance: Number(balance.amount ?? 0) / STAKE_AMOUNT,
    resume: round?.active ? roundOf(round, defaultBet) : null,
  };
}

export async function stakePlay(input: {
  rgsUrl: string;
  sessionID: string;
  amount: number;
  mode: string;
  currency: string;
}): Promise<{ balance: number; round: StakeRound }> {
  const data = await post(input.rgsUrl, '/wallet/play', {
    sessionID: input.sessionID,
    amount: Math.round(input.amount * STAKE_AMOUNT),
    mode: input.mode,
  });
  const balance = (data.balance ?? {}) as { amount?: number };
  const round = roundOf((data.round ?? null) as Record<string, unknown> | null, input.amount);
  if (!round) throw new Error('The game server sent no round.');
  return { balance: Number(balance.amount ?? 0) / STAKE_AMOUNT, round };
}

export async function stakeEndRound(rgsUrl: string, sessionID: string): Promise<number> {
  const data = await post(rgsUrl, '/wallet/end-round', { sessionID });
  const balance = (data.balance ?? {}) as { amount?: number };
  return Number(balance.amount ?? 0) / STAKE_AMOUNT;
}

export async function stakeReplay(launch: Extract<StakeLaunch, { kind: 'replay' }>): Promise<StakeRound> {
  const path = `/bet/replay/${encodeURIComponent(launch.game)}/${encodeURIComponent(launch.version)}/${encodeURIComponent(launch.mode)}/${encodeURIComponent(launch.event)}`;
  let response: Response;
  try {
    response = await fetch(`${launch.rgsUrl}${path}`);
  } catch {
    throw new Error('The game server did not answer.');
  }
  const data = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok || !data || data.error) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'This replay could not be loaded.');
  }
  const round = roundOf({
    ...data,
    mode: launch.mode,
    amount: launch.amount * STAKE_AMOUNT,
    active: false,
  }, launch.amount);
  if (!round || !round.events.length) throw new Error('This replay has no round.');
  return round;
}

export function formatStake(amount: number, currency: string): string {
  const code = currency.toUpperCase();
  const digits = code === 'JPY' ? 0 : code === 'BTC' ? 6 : 2;
  const shown = amount.toLocaleString('en-US', { useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: 6 });
  if (code === 'XSC' || code === 'XEC') return `${shown} SC`;
  if (code === 'XGC') return `${shown} GC`;
  if (code === 'USD') return `$${shown}`;
  if (code === 'EUR') return `€${shown}`;
  if (code === 'CAD') return `CA$${shown}`;
  if (code === 'MXN') return `MX$${shown}`;
  if (code === 'JPY') return `¥${shown}`;
  return `${shown} ${code}`;
}
