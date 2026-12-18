const BASE = '/img/slots';

const ART: Record<string, Record<string, string>> = {
  'golden-must': {
    bg: `${BASE}/bg-golden.jpg`,
    poster: `${BASE}/poster-golden.jpg`,
    hero: `${BASE}/hero-golden.png`,
    ten: `${BASE}/sym-ten.jpg`,
    jack: `${BASE}/sym-jack.jpg`,
    queen: `${BASE}/sym-queen.jpg`,
    king: `${BASE}/sym-king.jpg`,
    ace: `${BASE}/sym-ace.jpg`,
    cherry: `${BASE}/sym-cherry.jpg`,
    lemon: `${BASE}/sym-lemon.jpg`,
    grape: `${BASE}/sym-grape.jpg`,
    bell: `${BASE}/sym-bell.jpg`,
    gem: `${BASE}/sym-gem.jpg`,
    crown: `${BASE}/sym-crown.jpg`,
    wild: `${BASE}/sym-wild-gold.jpg`,
    scatter: `${BASE}/scatter-golden.jpg`,
  },
  'hex-vault': {
    bg: `${BASE}/bg-hex.jpg`,
    poster: `${BASE}/poster-hex.jpg`,
    hero: `${BASE}/hero-hex.png`,
    coin: `${BASE}/sym-coin.jpg`,
    lock: `${BASE}/sym-lock-hex.jpg`,
    dagger: `${BASE}/sym-dagger.jpg`,
    skull: `${BASE}/sym-skull.jpg`,
    rune: `${BASE}/sym-rune.jpg`,
    chest: `${BASE}/sym-chest.jpg`,
    wild: `${BASE}/sym-wild-hex.jpg`,
    m2: `${BASE}/sym-m2-hex.jpg`,
    m3: `${BASE}/sym-m3-hex.jpg`,
    m5: `${BASE}/sym-m5-hex.jpg`,
    scatter: `${BASE}/scatter-hex.jpg`,
  },
  'oak-fortune': {
    bg: `${BASE}/bg-oak.jpg`,
    poster: `${BASE}/poster-oak.jpg`,
    hero: `${BASE}/hero-oak.png`,
    leaf: `${BASE}/sym-leaf.jpg`,
    fern: `${BASE}/sym-fern.jpg`,
    acorn: `${BASE}/sym-acorn.jpg`,
    beetle: `${BASE}/sym-beetle.jpg`,
    mushroom: `${BASE}/sym-mushroom.jpg`,
    owl: `${BASE}/sym-owl.jpg`,
    hoard: `${BASE}/sym-wild-oak.jpg`,
    wild: `${BASE}/sym-wild-oak-word.jpg`,
    oak: `${BASE}/sym-oak.jpg`,
    orb: `${BASE}/sym-orb-oak.jpg`,
    scatter: `${BASE}/scatter-oak.jpg`,
  },
  'neon-river': {
    bg: `${BASE}/bg-river.jpg`,
    poster: `${BASE}/poster-neon.jpg`,
    hero: `${BASE}/hero-river.png`,
    drop: `${BASE}/sym-drop.jpg`,
    fish: `${BASE}/sym-fish.jpg`,
    lantern: `${BASE}/sym-lantern.jpg`,
    pearl: `${BASE}/sym-pearl.jpg`,
    wave: `${BASE}/sym-wave.jpg`,
    wild: `${BASE}/sym-wild-river.jpg`,
    m4: `${BASE}/sym-m4-river.jpg`,
    m10: `${BASE}/sym-m10-river.jpg`,
    mystery: `${BASE}/sym-mystery-river.jpg`,
    scatter: `${BASE}/scatter-river.jpg`,
  },
  'limitless-city': {
    bg: `${BASE}/bg-city.jpg`,
    poster: `${BASE}/poster-city.jpg`,
    hero: `${BASE}/hero-city.png`,
    ticket: `${BASE}/sym-ticket.jpg`,
    neon: `${BASE}/sym-sign.jpg`,
    car: `${BASE}/sym-car.jpg`,
    vault: `${BASE}/sym-vault.jpg`,
    wild: `${BASE}/sym-wild-city.jpg`,
    m50: `${BASE}/sym-m50-city.jpg`,
    m100: `${BASE}/sym-m100-city.jpg`,
    scatter: `${BASE}/scatter-city.jpg`,
  },
  'green-arrow': {
    bg: `${BASE}/bg-arrow.jpg`,
    poster: `${BASE}/poster-arrow.jpg`,
    hero: `${BASE}/hero-arrow.png`,
    hood: `${BASE}/sym-hood.jpg`,
    target: `${BASE}/sym-target.jpg`,
    bag: `${BASE}/sym-bag.jpg`,
    bow: `${BASE}/sym-bow.jpg`,
    wild: `${BASE}/sym-wild-arrow.jpg`,
    scatter: `${BASE}/scatter-arrow.jpg`,
  },
  'fairy-glade': {
    bg: `${BASE}/bg-fairy.jpg`,
    poster: `${BASE}/poster-fairy.jpg`,
    hero: `${BASE}/hero-fairy.png`,
    bloom: `${BASE}/sym-bloom.jpg`,
    berry: `${BASE}/sym-berry.jpg`,
    dew: `${BASE}/sym-dew.jpg`,
    firefly: `${BASE}/sym-firefly.jpg`,
    moth: `${BASE}/sym-moth.jpg`,
    wand: `${BASE}/sym-wand.jpg`,
    wild: `${BASE}/sym-wild-fairy.jpg`,
    scatter: `${BASE}/scatter-fairy.jpg`,
  },
  'ash-dragon': {
    bg: `${BASE}/bg-dragon.jpg`,
    poster: `${BASE}/poster-dragon.jpg`,
    hero: `${BASE}/hero-dragon.png`,
    ember: `${BASE}/sym-ember.jpg`,
    scale: `${BASE}/sym-scale.jpg`,
    egg: `${BASE}/sym-egg.jpg`,
    horn: `${BASE}/sym-horn.jpg`,
    wild: `${BASE}/sym-wild-dragon.jpg`,
    m15: `${BASE}/sym-m15-dragon.jpg`,
    m20: `${BASE}/sym-m20-dragon.jpg`,
    scatter: `${BASE}/scatter-dragon.jpg`,
  },
  'frost-queen': {
    bg: `${BASE}/bg-frost.jpg`,
    poster: `${BASE}/poster-frost.jpg`,
    hero: `${BASE}/hero-frost.png`,
    snow: `${BASE}/sym-snow.jpg`,
    crystal: `${BASE}/sym-crystal.jpg`,
    wolf: `${BASE}/sym-wolf.jpg`,
    'ice-crown': `${BASE}/sym-diadem.jpg`,
    wild: `${BASE}/sym-wild-frost.jpg`,
    scatter: `${BASE}/scatter-frost.jpg`,
  },
  'mad-dj': {
    bg: `${BASE}/clear/bg-dj.jpg?v=2`,
    poster: `${BASE}/poster-dj.jpg?v=4`,
    hero: `${BASE}/hero-dj.png?v=3`,
    phones: `${BASE}/clear/sym-phones.jpg?v=2`,
    mic: `${BASE}/clear/sym-mic.jpg?v=2`,
    vinyl: `${BASE}/clear/sym-vinyl.jpg?v=2`,
    mixer: `${BASE}/clear/sym-mixer.jpg?v=2`,
    speaker: `${BASE}/clear/sym-speaker.jpg?v=2`,
    wild: `${BASE}/clear/sym-wild-dj.jpg?v=2`,
    bomb: `${BASE}/clear/sym-bomb-dj.jpg?v=2`,
    'way-left': `${BASE}/clear/sym-way-left-dj.jpg?v=2`,
    'way-right': `${BASE}/clear/sym-way-right-dj.jpg?v=2`,
    nudge: `${BASE}/clear/sym-nudge-dj.jpg?v=2`,
    scatter: `${BASE}/clear/scatter-dj.jpg?v=2`,
  },
};

export function slotHero(gameId: string): string {
  return ART[gameId]?.hero ?? '';
}

export function slotArt(gameId: string, symbolId: string): string {
  return ART[gameId]?.[symbolId] ?? `${BASE}/scatter-golden.jpg`;
}

export function slotBackdrop(gameId: string): string {
  return ART[gameId]?.bg ?? `${BASE}/bg-golden.jpg`;
}

export function slotPoster(gameId: string): string {
  return ART[gameId]?.poster ?? `${BASE}/bg-golden.jpg`;
}

const LOGO: Record<string, string> = {
  'golden-must': `${BASE}/logo-golden.jpg`,
  'hex-vault': `${BASE}/logo-hex.jpg`,
  'oak-fortune': `${BASE}/logo-oak.jpg`,
  'neon-river': `${BASE}/logo-neon.jpg`,
  'limitless-city': `${BASE}/logo-city.jpg`,
  'green-arrow': `${BASE}/logo-arrow.jpg`,
  'fairy-glade': `${BASE}/logo-fairy.jpg`,
  'ash-dragon': `${BASE}/logo-dragon.jpg`,
  'frost-queen': `${BASE}/logo-frost.jpg`,
  'mad-dj': `${BASE}/logo-dj-v2.svg`,
};

export function slotLogo(gameId: string): string {
  return LOGO[gameId] ?? `${BASE}/logo-golden.jpg`;
}

export type SlotChrome = {
  load: string;
  bar: string;
  fill: string;
  exit: string;
  spin: string;
  buy: string;
  chip: string;
};

const CHROME: Record<string, SlotChrome> = {
  'golden-must': {
    load: `${BASE}/ui/must-load.jpg`,
    bar: `${BASE}/ui/must-bar.png`,
    fill: `${BASE}/ui/must-fill.png`,
    exit: `${BASE}/ui/must-exit.png`,
    spin: `${BASE}/ui/must-spin.png`,
    buy: `${BASE}/ui/must-buy.png`,
    chip: `${BASE}/ui/must-chip.png`,
  },
  'mad-dj': {
    load: `${BASE}/ui/dj-load.jpg`,
    bar: `${BASE}/ui/dj-bar.png`,
    fill: `${BASE}/ui/dj-fill.png`,
    exit: `${BASE}/ui/dj-exit.png`,
    spin: `${BASE}/ui/dj-spin.png`,
    buy: `${BASE}/ui/dj-buy.png`,
    chip: `${BASE}/ui/dj-chip.png`,
  },
};

export function slotChrome(gameId: string): SlotChrome | null {
  return CHROME[gameId] ?? null;
}

const EXTRA: Record<string, string[]> = {
  'golden-must': [
    `${BASE}/hero-must-throw.png`,
    `${BASE}/hero-must-catch.png`,
    `${BASE}/hero-must-fall.png`,
    `${BASE}/hero-must-climb.png`,
    `${BASE}/hero-must-curtain.png`,
    `${BASE}/ui/rope-gold.png`,
    `${BASE}/ui/stage-cloth.jpg`,
    `${BASE}/win-big.jpg`,
    `${BASE}/win-mega-hall.jpg`,
    `${BASE}/win-epic-hall.jpg`,
    `${BASE}/win-sensational.jpg`,
    `${BASE}/win-max.jpg`,
    `${BASE}/mult/card-ace.png`,
  ],
  'mad-dj': [
    `${BASE}/hero-dj-fader-a.png`,
    `${BASE}/hero-dj-fader-b.png`,
    `${BASE}/hero-dj-throw.png`,
    `${BASE}/hero-dj-raise.png`,
    `${BASE}/dj-bonus-open.jpg`,
    `${BASE}/dj-bonus-win.jpg`,
    `${BASE}/win-dj-nice.jpg`,
    `${BASE}/win-dj-mega.jpg`,
    `${BASE}/win-dj-epic.jpg`,
    `${BASE}/win-dj-sensational.jpg`,
    `${BASE}/curtain-dj-x2.jpg`,
    `${BASE}/curtain-dj-x3.jpg`,
    `${BASE}/curtain-dj-x5.jpg`,
    `${BASE}/curtain-dj-x8.jpg`,
    `${BASE}/curtain-dj-x10.jpg`,
    `${BASE}/vinyl-nudge.jpg`,
  ],
};

const AUDIO: Record<string, string[]> = {
  'golden-must': [
    '/sfx/must/bed-zap.wav',
    '/sfx/must/spin-silk.wav',
    '/sfx/must/land-silk.wav',
    '/sfx/must/hit-silk.wav',
    '/sfx/must/win-silk.wav',
    '/sfx/must/big-cheer.wav',
    '/sfx/must/mega-cheer.wav',
    '/sfx/must/epic-hit.wav',
    '/sfx/must/curtain-gold.wav',
    '/sfx/must/wheel-spin.wav',
  ],
  'mad-dj': [
    '/sfx/dj/bed-house.wav',
    '/sfx/must/spin-silk.wav',
    '/sfx/must/land-silk.wav',
    '/sfx/must/hit-silk.wav',
    '/sfx/must/win-silk.wav',
    '/sfx/must/big-cheer.wav',
  ],
};

/** Всё, что игрок увидит или услышит в первые секунды. Загрузка ждёт этот список. */
export function slotPreloadUrls(gameId: string): string[] {
  const art = Object.values(ART[gameId] ?? {});
  const chrome = CHROME[gameId];
  const faces = chrome ? Object.values(chrome) : [];
  return [...new Set([...art, LOGO[gameId], BUY_ART[gameId], ...faces, ...(EXTRA[gameId] ?? []), ...(AUDIO[gameId] ?? [])].filter(Boolean))];
}

const BUY_ART: Record<string, string> = {
  'golden-must': `${BASE}/buy-golden.jpg`,
  'hex-vault': `${BASE}/buy-hex.jpg`,
  'oak-fortune': `${BASE}/buy-oak.jpg`,
  'neon-river': `${BASE}/buy-neon.jpg`,
  'limitless-city': `${BASE}/buy-city.jpg`,
  'green-arrow': `${BASE}/buy-arrow.jpg`,
  'fairy-glade': `${BASE}/buy-fairy.jpg`,
  'ash-dragon': `${BASE}/buy-dragon.jpg`,
  'frost-queen': `${BASE}/buy-frost.jpg`,
  'mad-dj': `${BASE}/dj-bonus-open.jpg?v=1`,
};

export function slotBuyArt(gameId: string): string {
  return BUY_ART[gameId] ?? `${BASE}/buy-golden.jpg`;
}
