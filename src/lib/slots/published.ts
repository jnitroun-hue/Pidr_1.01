export type PublishedMode = {
  name: string;
  cost: number;
  rtp: number;
  maxWinX: number;
  hitRate: number;
  stdevX: number;
  spins: number;
};

/** Записано scripts/stake-publish.ts. RTP — от весов lookup, не от равных весов симуляции. */
export const PUBLISHED: Record<string, PublishedMode[] | undefined> = {
  "golden-must": [
    {
      "name": "base",
      "cost": 1,
      "rtp": 0.96512,
      "maxWinX": 5000,
      "hitRate": 0.465094,
      "stdevX": 14.1686,
      "spins": 100000
    },
    {
      "name": "ante",
      "cost": 1.5,
      "rtp": 0.964981,
      "maxWinX": 5000,
      "hitRate": 0.464252,
      "stdevX": 25.7395,
      "spins": 100000
    },
    {
      "name": "buy-regular",
      "cost": 100,
      "rtp": 0.964929,
      "maxWinX": 2872.8,
      "hitRate": 1,
      "stdevX": 308.0699,
      "spins": 100000
    },
    {
      "name": "buy-top",
      "cost": 500,
      "rtp": 0.964983,
      "maxWinX": 3281.48,
      "hitRate": 1,
      "stdevX": 659.3659,
      "spins": 100000
    }
  ]
};
