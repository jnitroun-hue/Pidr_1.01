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
    replay: true;
  };

export type StakeConfig = {
  currency: string;
  betLevels: number[];
  defaultBet: number;
  social: boolean;
  allowAuto: boolean;
  allowBuy: boolean;
  balance: number;
  resume: StakeRound | null;
};

export type StakeRound = {
  events: BookEvent[];
  payoutMultiplier: number;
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

export function readStakeLaunch(params: URLSearchParams): StakeLaunch {
  const replay = params.get('replay') === 'true' || params.get('replay') === '1';
  const rgsRaw = params.get('rgs_url');
  if (rgsRaw === null && !replay) return { kind: 'local' };
  const rgsUrl = rgsRaw ? originOf(rgsRaw) : null;
  if (!rgsUrl) return { kind: 'error', message: 'The game server address is invalid.' };
  const lang = params.get('lang') || params.get('language') || 'en';
  const device = params.get('device') === 'mobile' ? 'mobile' : 'desktop';
  if (replay) {
    const event = params.get('event') || '';
    const mode = params.get('mode') || '';
    const game = params.get('game') || '';
    const version = params.get('version') || params.get('gameVersion') || '';
    if (!event || !mode || !game) return { kind: 'error', message: 'This replay is missing its round.' };
    return {
      kind: 'replay',
      rgsUrl,
      lang,
      device,
      game,
      version,
      mode,
      event,
      amount: Number(params.get('amount') || 0) / STAKE_AMOUNT || 1,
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
  const cost = mode === 'buy-top' ? 500 : mode === 'buy-regular' ? 100 : mode === 'ante' ? 1.5 : 1;
  const amount = Number(raw.amount ?? 0);
  const baseBet = amount > 0 ? (amount / STAKE_AMOUNT) / cost : fallbackBet;
  return {
    events: eventsOf(raw.state),
    payoutMultiplier: Number(raw.payoutMultiplier ?? 0),
    baseBet,
    mode,
    active: raw.active !== false,
  };
}

export async function stakeAuthenticate(launch: Extract<StakeLaunch, { kind: 'play' }>): Promise<StakeConfig> {
  const data = await post(launch.rgsUrl, '/wallet/authenticate', {
    sessionID: launch.sessionID,
    language: launch.lang,
  });
  const balance = (data.balance ?? {}) as { amount?: number; currency?: string };
  const config = (data.config ?? {}) as {
    betLevels?: number[];
    defaultBetLevel?: number;
    jurisdiction?: Record<string, unknown>;
  };
  const jurisdiction = config.jurisdiction ?? {};
  const levels = (config.betLevels ?? []).map((level) => level / STAKE_AMOUNT).filter((level) => level > 0);
  if (!levels.length) throw new Error('The game server sent no bet levels.');
  const defaultMicro = Number(config.defaultBetLevel ?? levels[0] * STAKE_AMOUNT);
  const defaultBet = levels.reduce((best, level) => (
    Math.abs(level * STAKE_AMOUNT - defaultMicro) < Math.abs(best * STAKE_AMOUNT - defaultMicro) ? level : best
  ), levels[0]);
  const social = flag(jurisdiction.socialCasino, false) || flag(jurisdiction.social, false);
  const allowAuto = flag(jurisdiction.autoplay ?? jurisdiction.enableAutoplay, true)
    && !flag(jurisdiction.disabledAutoplay ?? jurisdiction.autoplayDisabled, false);
  const allowBuy = flag(jurisdiction.bonusBuy ?? jurisdiction.enableBuyFeature, true)
    && !flag(jurisdiction.disabledBuyFeature ?? jurisdiction.bonusBuyDisabled, false);
  const round = (data.round ?? null) as Record<string, unknown> | null;
  return {
    currency: String(balance.currency ?? 'USD'),
    betLevels: levels,
    defaultBet,
    social,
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
    currency: input.currency,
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
  const data = await post(launch.rgsUrl, '/bet/replay', {
    game: launch.game,
    version: launch.version,
    mode: launch.mode,
    event: launch.event,
  });
  const round = roundOf({ ...data, mode: launch.mode, amount: launch.amount * STAKE_AMOUNT, active: true }, launch.amount);
  if (!round || !round.events.length) throw new Error('This replay has no round.');
  return round;
}

export function formatStake(amount: number, currency: string): string {
  const whole = currency === 'JPY' || currency === 'XGC';
  const digits = whole ? 0 : Math.abs(amount - Number(amount.toFixed(2))) > 1e-8 ? 4 : 2;
  if (currency === 'XSC' || currency === 'XGC') return `${amount.toFixed(digits)} ${currency}`;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${amount.toFixed(digits)} ${currency}`;
  }
}
