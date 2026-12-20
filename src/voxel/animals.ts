import { DARK } from './colors';
import type { CharacterId } from '../data/characters';

export type FillApi = {
  F: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => void;
  S: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => void;
  E: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => void;
  base: (o: { fur: number; legs: number; feet: number; hands: number }) => void;
};

export type AnimalBuild = {
  id: CharacterId;
  face?: { ey?: number; my?: number; ez?: number; mz?: number };
  make: (api: FillApi, pal: Record<string, number>) => void;
};

export const ANIMAL_BUILDS: Record<CharacterId, AnimalBuild> = {
  fox: {
    id: 'fox',
    face: { mz: 5 },
    make: ({ F, S, base }, p) => {
      base({ fur: p.orange, legs: p.orange, feet: p.boot, hands: p.boot });
      S('leg', -3, -2, 0, 1, -1, 2, p.boot);
      F('body', -2, 1, 4, 8, 2, 2, p.white);
      F('body', -2, 1, 4, 7, -6, -3, p.orange);
      F('body', -2, 1, 4, 7, -8, -7, p.white);
      S('head', -4, -3, 10, 11, 3, 3, p.white);
      F('head', -2, 1, 10, 12, 4, 5, p.white);
      F('head', -1, 0, 12, 12, 6, 6, DARK);
      S('head', -4, -2, 18, 20, -1, 0, p.orange);
      S('head', -4, -2, 20, 20, -1, 0, p.boot);
      S('head', -3, -3, 18, 19, 0, 0, p.white);
    },
  },
  penguin: {
    id: 'penguin',
    make: ({ F, base }, p) => {
      base({ fur: p.navy, legs: p.navy, feet: p.beak, hands: p.navy });
      F('body', -2, 1, 4, 9, 2, 2, p.belly);
      F('head', -3, 2, 10, 16, 3, 3, p.belly);
      F('head', -1, 0, 17, 17, 3, 3, p.navy);
      F('head', -1, 0, 12, 12, 4, 5, p.beak);
      F('body', -1, 0, 4, 5, -3, -3, p.navy);
    },
  },
  duck: {
    id: 'duck',
    face: { mz: 6 },
    make: ({ F, S, base }, p) => {
      base({ fur: p.yellow, legs: p.beak, feet: p.beak, hands: p.wing });
      S('arm', -5, -4, 6, 9, -1, 0, p.wing);
      F('head', -2, 1, 10, 12, 4, 6, p.beak);
      F('head', -1, 0, 18, 19, -1, 0, p.yellow);
      F('body', -2, 1, 4, 6, -4, -3, p.yellow);
      F('body', -1, 0, 6, 7, -4, -4, p.yellow);
    },
  },
  elephant: {
    id: 'elephant',
    make: ({ F, S, base }, p) => {
      base({ fur: p.violet, legs: p.violet, feet: 0x6e5fd6, hands: p.violet });
      S('head', -7, -5, 10, 16, -1, 0, p.violet);
      S('head', -6, -5, 11, 15, 0, 0, p.ear);
      F('head', -1, 0, 12, 13, 4, 6, p.violet);
      F('head', -1, 0, 12, 13, 7, 7, 0x6e5fd6);
      S('head', -3, -3, 11, 11, 4, 5, p.tusk);
      F('body', -1, 0, 5, 7, -3, -3, p.violet);
    },
  },
  frog: {
    id: 'frog',
    face: { ey: 16, ez: 1, my: 11 },
    make: ({ F, S, E, base }, p) => {
      base({ fur: p.green, legs: p.green, feet: p.belly, hands: p.belly });
      S('leg', -4, -1, 0, 0, -1, 3, p.belly);
      F('body', -2, 1, 4, 8, 2, 2, p.belly);
      E('head', -4, 3, 16, 17, 2, 3);
      S('head', -4, -2, 16, 19, -1, 1, p.green);
      S('head', -4, -2, 16, 19, 1, 1, 0xffffff);
      S('head', -4, -4, 11, 11, 3, 3, 0xff8fa3);
    },
  },
  pig: {
    id: 'pig',
    make: ({ F, S, base }, p) => {
      base({ fur: p.pink, legs: p.pink, feet: p.hoof, hands: p.dark });
      F('head', -3, 2, 12, 13, 4, 4, p.dark);
      S('head', -2, -2, 12, 13, 4, 4, p.hoof);
      S('head', -4, -3, 18, 19, -1, 0, p.dark);
      S('head', -4, -3, 18, 18, 1, 1, p.dark);
      F('body', -1, 0, 6, 7, -3, -3, p.dark);
    },
  },
  turtle: {
    id: 'turtle',
    make: ({ F, S, base }, p) => {
      base({ fur: p.skin, legs: p.skin, feet: 0x7db834, hands: 0x7db834 });
      F('body', -2, 1, 4, 8, 2, 2, 0xf3e39a);
      F('body', -4, 3, 4, 10, -4, -3, p.shell);
      F('body', -4, 3, 10, 10, -4, -3, 0x9fe8d8);
      F('body', -4, 3, 4, 4, -4, -3, 0x9fe8d8);
      S('body', -3, -2, 8, 9, -4, -4, p.dark);
      S('body', -3, -2, 5, 6, -4, -4, p.dark);
      F('body', -1, 0, 6, 8, -5, -5, p.dark);
    },
  },
  lion: {
    id: 'lion',
    face: { mz: 4 },
    make: ({ F, base }, p) => {
      base({ fur: p.gold, legs: p.gold, feet: p.cream, hands: p.cream });
      F('head', -6, 5, 10, 19, -2, 1, p.mane);
      F('head', -2, 1, 10, 12, 4, 4, p.cream);
      F('head', -1, 0, 12, 12, 5, 5, DARK);
      F('body', -1, 0, 5, 5, -6, -3, p.gold);
      F('body', -1, 0, 4, 6, -8, -7, p.mane);
    },
  },
  rabbit: {
    id: 'rabbit',
    make: ({ F, S, base }, p) => {
      base({ fur: p.fur, legs: p.fur, feet: p.paw, hands: p.paw });
      S('head', -3, -2, 18, 25, -1, 0, p.fur);
      S('head', -2, -2, 19, 24, 0, 0, p.pink);
      F('head', -1, 0, 12, 12, 4, 4, p.pink);
      S('head', -4, -4, 11, 12, 3, 3, p.pink);
      F('body', -2, 1, 4, 6, -4, -3, 0xffffff);
    },
  },
  bear: {
    id: 'bear',
    face: { mz: 4 },
    make: ({ F, S, base }, p) => {
      base({ fur: p.brown, legs: p.brown, feet: p.tan, hands: p.tan });
      F('body', -2, 1, 4, 8, 2, 2, p.tan);
      F('head', -2, 1, 10, 12, 4, 4, p.tan);
      F('head', -1, 0, 12, 12, 5, 5, p.nose);
      S('head', -4, -3, 18, 19, -2, -1, p.brown);
      S('head', -3, -3, 18, 18, -1, -1, p.tan);
    },
  },
};
