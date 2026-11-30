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
      "name": "feature",
      "cost": 100,
      "rtp": 0.964929,
      "maxWinX": 2872.8,
      "hitRate": 1,
      "stdevX": 308.0699,
      "spins": 100000
    },
    {
      "name": "super",
      "cost": 500,
      "rtp": 0.964983,
      "maxWinX": 3281.48,
      "hitRate": 1,
      "stdevX": 659.3659,
      "spins": 100000
    }
  ],
  "mad-dj": [
    {
      "name": "base",
      "cost": 1,
      "rtp": 0.96493,
      "maxWinX": 856.96,
      "hitRate": 0.874742,
      "stdevX": 12.0144,
      "spins": 100000
    },
    {
      "name": "ante",
      "cost": 1.5,
      "rtp": 0.96489,
      "maxWinX": 654.26,
      "hitRate": 0.869135,
      "stdevX": 13.721,
      "spins": 100000
    },
    {
      "name": "feature",
      "cost": 100,
      "rtp": 0.965046,
      "maxWinX": 8000,
      "hitRate": 1,
      "stdevX": 32.5627,
      "spins": 100000
    },
    {
      "name": "super",
      "cost": 500,
      "rtp": 0.965039,
      "maxWinX": 8000,
      "hitRate": 1,
      "stdevX": 119.239,
      "spins": 100000
    }
  ]
};
