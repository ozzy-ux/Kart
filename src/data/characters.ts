export type CharacterId =
  | 'fox'
  | 'penguin'
  | 'duck'
  | 'elephant'
  | 'frog'
  | 'pig'
  | 'turtle'
  | 'lion'
  | 'rabbit'
  | 'bear';

export type CharacterStats = {
  speed: number;
  accel: number;
  handling: number;
  weight: number;
  drift: number;
};

export type CharacterDef = {
  id: CharacterId;
  name: string;
  title: string;
  blurb: string;
  stats: CharacterStats;
  kart: { c1: number; c2: number; c3: number; openBack?: boolean };
  pal: Record<string, number>;
  face?: { ey?: number; my?: number; ez?: number; mz?: number };
};

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'fox',
    name: 'Fox',
    title: 'All-Round Ace',
    blurb: 'Balanced pace, clean drifts, and a kart that never feels nervous.',
    stats: { speed: 3, accel: 3, handling: 4, weight: 3, drift: 4 },
    kart: { c1: 0xd94f04, c2: 0xfff4e6, c3: 0x2d2024 },
    pal: { orange: 0xff6b1a, white: 0xfff4e6, boot: 0x3a2a2e },
    face: { mz: 5 },
  },
  {
    id: 'penguin',
    name: 'Penguin',
    title: 'Ice Line Specialist',
    blurb: 'Turns on a coin. Give Penguin a technical circuit and watch the gap open.',
    stats: { speed: 2, accel: 3, handling: 5, weight: 2, drift: 5 },
    kart: { c1: 0x2756ad, c2: 0xf5f7ff, c3: 0xff9f1c },
    pal: { navy: 0x1f2f6b, belly: 0xf5f7ff, beak: 0xff9f1c },
  },
  {
    id: 'duck',
    name: 'Duck',
    title: 'Launch Artist',
    blurb: 'Rocket starts and greedy boosts. Duck wins the first corner, then dares you to catch up.',
    stats: { speed: 3, accel: 5, handling: 3, weight: 2, drift: 3 },
    kart: { c1: 0xeab308, c2: 0xff6b1a, c3: 0x3a3120 },
    pal: { yellow: 0xffd23f, wing: 0xf2b705, beak: 0xff7a1a },
    face: { mz: 6 },
  },
  {
    id: 'elephant',
    name: 'Elephant',
    title: 'Heavy Hauler',
    blurb: 'Top speed and shoulder checks. Corners ask for patience, straights pay it back.',
    stats: { speed: 5, accel: 2, handling: 2, weight: 5, drift: 2 },
    kart: { c1: 0x6d5bd0, c2: 0xff8fc7, c3: 0xeae6ff },
    pal: { violet: 0x8c7cf0, ear: 0xff8fc7, tusk: 0xfff8e8 },
  },
  {
    id: 'frog',
    name: 'Frog',
    title: 'Drift Hopper',
    blurb: 'Hops into every slide and cashes mini-turbos like pocket change.',
    stats: { speed: 3, accel: 4, handling: 4, weight: 2, drift: 5 },
    kart: { c1: 0x2b9d3a, c2: 0xc8f27a, c3: 0x184d24 },
    pal: { green: 0x4cc94c, belly: 0xc8f27a, dark: 0x1e6b2e },
    face: { ey: 16, ez: 1, my: 11 },
  },
  {
    id: 'pig',
    name: 'Pig',
    title: 'Boost Glutton',
    blurb: 'Quick off the line and hungry for item boxes. Keep Pig in the mix and the race stays loud.',
    stats: { speed: 3, accel: 5, handling: 3, weight: 3, drift: 3 },
    kart: { c1: 0xdb4e82, c2: 0xffd6e5, c3: 0x6e2944 },
    pal: { pink: 0xff8db4, dark: 0xe5578a, hoof: 0x8e3b5a },
  },
  {
    id: 'turtle',
    name: 'Turtle',
    title: 'Corner Surgeon',
    blurb: 'Slow to wind up, impossible to shake once the racing line gets tight.',
    stats: { speed: 2, accel: 2, handling: 5, weight: 4, drift: 4 },
    kart: { c1: 0x0d9488, c2: 0xf3e39a, c3: 0x0a524c, openBack: true },
    pal: { shell: 0x14b8a6, dark: 0x0b7a70, skin: 0xa3d94a },
  },
  {
    id: 'lion',
    name: 'Lion',
    title: 'Straight-Line King',
    blurb: 'Hunts the long roads. Miss a apex and Lion is already gone.',
    stats: { speed: 5, accel: 3, handling: 3, weight: 4, drift: 3 },
    kart: { c1: 0xc2410c, c2: 0xffe7b8, c3: 0x3f2312 },
    pal: { gold: 0xf2a93b, mane: 0xc2410c, cream: 0xffe7b8 },
    face: { mz: 4 },
  },
  {
    id: 'rabbit',
    name: 'Rabbit',
    title: 'Quickstep',
    blurb: 'Snappy steering and a feathery kart. Rabbit lives in the gaps between rivals.',
    stats: { speed: 3, accel: 4, handling: 5, weight: 1, drift: 4 },
    kart: { c1: 0x4a90d9, c2: 0xff9ec0, c3: 0x27364f },
    pal: { fur: 0xf8f4ec, pink: 0xff9ec0, paw: 0xe8dfd0 },
  },
  {
    id: 'bear',
    name: 'Bear',
    title: 'Power Driver',
    blurb: 'A heavy kart with honest speed. Bear shoves through traffic and holds the racing line.',
    stats: { speed: 4, accel: 3, handling: 3, weight: 5, drift: 2 },
    kart: { c1: 0x6b3e26, c2: 0xd9a066, c3: 0x261a15 },
    pal: { brown: 0x7a4a2e, tan: 0xd9a066, nose: 0x22191f },
    face: { mz: 4 },
  },
];

export const CHARACTER_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<
  CharacterId,
  CharacterDef
>;

export function statToMul(stat: number, min: number, max: number) {
  return min + ((stat - 1) / 4) * (max - min);
}
