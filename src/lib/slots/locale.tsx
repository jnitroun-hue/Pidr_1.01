'use client';

import { useSyncExternalStore } from 'react';

export type SlotLang = 'ru' | 'en';

let lang: SlotLang = 'ru';
let social = false;
let booted = false;
const listeners = new Set<() => void>();

function boot() {
  if (booted || typeof window === 'undefined') return;
  booted = true;
  const params = new URLSearchParams(window.location.search);
  const query = params.get('lang') ?? (params.has('rgs_url') ? 'en' : null);
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem('slot-lang');
  } catch {
    // Embedded browser storage can be disabled.
  }
  const normalized = (query ?? '').toLowerCase();
  lang = normalized.startsWith('ru') ? 'ru' : normalized ? 'en' : stored === 'en' ? 'en' : 'ru';
  const socialFlag = (params.get('social') || '').toLowerCase();
  social = socialFlag === '1' || socialFlag === 'true';
  if (social) lang = 'en';
}

export function setSlotSocial(next: boolean) {
  boot();
  if (social === next) return;
  social = next;
  listeners.forEach((cb) => cb());
}

function snapshot() {
  boot();
  return `${lang}:${social ? 1 : 0}`;
}

export function useSlotLocale() {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snapshot,
    () => 'ru:0',
  );
  const [current, flag] = value.split(':');
  return {
    lang: (current === 'en' ? 'en' : 'ru') as SlotLang,
    social: flag === '1',
    toggle() {
      boot();
      lang = lang === 'en' ? 'ru' : 'en';
      try {
        window.localStorage.setItem('slot-lang', lang);
      } catch {
        // The current selection still applies to this session.
      }
      listeners.forEach((cb) => cb());
    },
  };
}

const SPIN_EN: Record<string, string> = {
  'golden-must': 'SPIN',
  'hex-vault': 'OPEN',
  'oak-fortune': 'SPIN',
  'neon-river': 'GO',
  'limitless-city': 'PLAY',
  'green-arrow': 'DRAW',
  'fairy-glade': 'SPIN',
  'ash-dragon': 'FIRE',
  'frost-queen': 'SPIN',
  'mad-dj': 'DROP',
};

export function spinWord(lang: SlotLang, gameId: string, russian: string): string {
  return lang === 'en' ? (SPIN_EN[gameId] ?? 'SPIN') : russian;
}

export function cabinetCopy(lang: SlotLang, social: boolean) {
  if (lang === 'en') {
    return {
      balance: 'Balance',
      win: 'Win',
      stake: social ? 'Play' : 'Bet',
      stakeHint: social ? 'size' : 'bet',
      maxBet: 'MAX',
      buy: social ? 'Feature' : 'Buy',
      buyHint: social ? 'round' : 'bonus',
      ante: social ? 'Boost' : 'Ante',
      anteOn: 'on ×1.5',
      anteOff: '+50%',
      turbo: 'Turbo',
      turboOff: 'off',
      speedSlow: 'Slow',
      speedMid: 'Medium',
      speedFast: 'Fast',
      auto: 'Auto',
      autoHint: 'spins',
      info: 'Info',
      infoHint: 'rules',
      on: 'on',
      off: 'off',
      lines: 'Lines',
      ways: 'Ways',
      grid: 'Grid',
      collect: 'Collect',
      bonusDone: 'Feature complete',
      cap: 'Win cap reached',
      floor: 'Feature floor added',
      popping: 'Symbols break',
      toWheel: 'To the wheel',
      spin: 'Spin',
      miss: 'miss',
      collected: 'Won',
      autoPick: 'Auto',
      wheelTitle: 'Golden Rain',
      launch: 'Reveal',
      big: 'BIG WIN',
      mega: 'MEGA WIN',
      epic: 'EPIC WIN',
      sensational: 'SENSATIONAL',
      maxWin: 'MAX WIN',
    };
  }
  return {
    balance: 'Баланс',
    win: 'Выигрыш',
    stake: social ? 'Игра' : 'Ставка',
    stakeHint: social ? 'размер' : 'ставка',
    maxBet: 'MAX',
    buy: social ? 'Режим' : 'Купить',
    buyHint: social ? 'раунд' : 'бонус',
    ante: 'Анте',
    anteOn: 'вкл ×1.5',
    anteOff: '+50%',
    turbo: 'Турбо',
    turboOff: 'выкл',
    speedSlow: 'Медленно',
    speedMid: 'Средне',
    speedFast: 'Быстро',
    auto: 'Авто',
    autoHint: 'спины',
    info: 'Инфо',
    infoHint: 'правила',
    on: 'вкл',
    off: 'выкл',
    lines: 'Линии',
    ways: 'Пути',
    grid: 'Поле',
    collect: 'Забрать',
    bonusDone: 'Бонус завершён',
    cap: 'Сработал потолок выигрыша',
    floor: 'Гарантия покупки добавила',
    popping: 'Символы лопаются',
    toWheel: 'К колесу',
    spin: 'Крутить',
    miss: 'мимо',
    collected: 'Собрано',
    autoPick: 'Автовыбор',
    wheelTitle: 'Золотой дождь',
    launch: 'Крутить колесо',
    big: 'БОЛЬШОЙ ВЫИГРЫШ',
    mega: 'МЕГА ВЫИГРЫШ',
    epic: 'ЭПИЧЕСКИЙ',
    sensational: 'СЕНСАЦИЯ',
    maxWin: 'МАКСИМАЛЬНЫЙ ВЫИГРЫШ',
  };
}
