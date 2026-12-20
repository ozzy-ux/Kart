import { buildSpline, type BuiltSpline, type ControlPoint } from './spline';

export type TrackTheme = 'park' | 'harbor' | 'canyon' | 'sky';
export type TrackId = 'zoo-park' | 'harbor-docks' | 'canyon-run' | 'rainbow-skyway';

export type TrackDef = {
  id: TrackId;
  name: string;
  cup: string;
  blurb: string;
  theme: TrackTheme;
  laps: number;
  sky: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  sun: number;
  ground: number;
  road: number;
  roadAlt: number;
  kerbA: number;
  kerbB: number;
  offroad: number;
  walls: boolean;
  roadHalf: number;
  itemS: number[];
  boostS: number[];
  control: ControlPoint[];
};

export const TRACKS: TrackDef[] = [
  {
    id: 'zoo-park',
    name: 'Zoo Park Circuit',
    cup: 'Meadow Cup',
    blurb: 'A daylight park lap with a stadium straight, a lake hairpin, and a tree-lined esses section.',
    theme: 'park',
    laps: 3,
    sky: 0x8ec8f0,
    fogNear: 520,
    fogFar: 1400,
    hemiSky: 0xffffff,
    hemiGround: 0x7ea36a,
    sun: 0xfff4dc,
    ground: 0x6fbf63,
    road: 0x3a4254,
    roadAlt: 0x32394a,
    kerbA: 0xd64545,
    kerbB: 0xf4efe4,
    offroad: 0x5aa352,
    walls: false,
    roadHalf: 32,
    itemS: [0.12, 0.28, 0.46, 0.63, 0.81],
    boostS: [0.2, 0.55, 0.9],
    control: [
      { x: -20, y: 0, z: -430 },
      { x: 160, y: 0, z: -430 },
      { x: 280, y: 2, z: -360 },
      { x: 330, y: 4, z: -220 },
      { x: 320, y: 6, z: -60 },
      { x: 250, y: 5, z: 40 },
      { x: 150, y: 3, z: 10 },
      { x: 90, y: 2, z: -70 },
      { x: 40, y: 3, z: 20 },
      { x: 70, y: 6, z: 140 },
      { x: 150, y: 10, z: 250 },
      { x: 80, y: 12, z: 340 },
      { x: -40, y: 10, z: 360 },
      { x: -150, y: 7, z: 300 },
      { x: -210, y: 4, z: 190 },
      { x: -150, y: 3, z: 90 },
      { x: -230, y: 2, z: 10 },
      { x: -320, y: 1, z: -80 },
      { x: -300, y: 0, z: -220 },
      { x: -210, y: 0, z: -340 },
      { x: -90, y: 0, z: -410 },
    ],
  },
  {
    id: 'harbor-docks',
    name: 'Harbor Docks',
    cup: 'Tide Cup',
    blurb: 'Tight dock roads, warehouse hairpins, and a jump across the cut. Miss the landing and the tide takes you.',
    theme: 'harbor',
    laps: 3,
    sky: 0xf3c08a,
    fogNear: 520,
    fogFar: 1400,
    hemiSky: 0xffe8cc,
    hemiGround: 0x4a6d82,
    sun: 0xffd2a0,
    ground: 0x3f7f9a,
    road: 0x3c4454,
    roadAlt: 0x343c4a,
    kerbA: 0xf0c14a,
    kerbB: 0x2b3342,
    offroad: 0x6a7384,
    walls: true,
    roadHalf: 26,
    itemS: [0.1, 0.26, 0.41, 0.58, 0.74, 0.88],
    boostS: [0.18, 0.5, 0.79],
    control: [
      { x: -80, y: 1, z: -280, width: 28 },
      { x: 140, y: 1, z: -280, width: 28 },
      { x: 230, y: 1, z: -230, width: 24 },
      { x: 230, y: 1, z: -80, width: 22 },
      { x: 150, y: 1, z: -40, width: 22 },
      { x: 150, y: 1, z: 50, width: 22 },
      { x: 230, y: 2, z: 90, width: 22 },
      { x: 230, y: 8, z: 180, width: 22 },
      { x: 140, y: 3, z: 230, width: 24 },
      { x: 20, y: 1, z: 230, width: 24 },
      { x: -40, y: 1, z: 150, width: 22 },
      { x: -140, y: 1, z: 150, width: 22 },
      { x: -200, y: 1, z: 70, width: 22 },
      { x: -200, y: 1, z: -40, width: 22 },
      { x: -260, y: 1, z: -90, width: 22 },
      { x: -260, y: 1, z: -200, width: 24 },
      { x: -180, y: 1, z: -270, width: 26 },
    ],
  },
  {
    id: 'canyon-run',
    name: 'Canyon Run',
    cup: 'Mesa Cup',
    blurb: 'A long desert road that climbs the mesa, drops through a rock cut, and launches off the overlook.',
    theme: 'canyon',
    laps: 3,
    sky: 0xefb56a,
    fogNear: 560,
    fogFar: 1600,
    hemiSky: 0xffe0b0,
    hemiGround: 0xc47a4a,
    sun: 0xffd09a,
    ground: 0xd2a066,
    road: 0x6a4a38,
    roadAlt: 0x5a3e30,
    kerbA: 0xe8d3a2,
    kerbB: 0x8a4b2a,
    offroad: 0xb08958,
    walls: false,
    roadHalf: 30,
    itemS: [0.14, 0.33, 0.52, 0.7, 0.86],
    boostS: [0.08, 0.44, 0.76],
    control: [
      { x: -40, y: 2, z: -500 },
      { x: 160, y: 2, z: -500 },
      { x: 280, y: 8, z: -420 },
      { x: 320, y: 16, z: -280 },
      { x: 220, y: 22, z: -180 },
      { x: 80, y: 26, z: -200 },
      { x: 20, y: 30, z: -80 },
      { x: 140, y: 34, z: -20 },
      { x: 240, y: 38, z: 60 },
      { x: 160, y: 40, z: 180 },
      { x: 20, y: 36, z: 220 },
      { x: -40, y: 28, z: 340 },
      { x: 80, y: 22, z: 430 },
      { x: -60, y: 16, z: 470 },
      { x: -220, y: 12, z: 380 },
      { x: -300, y: 10, z: 220 },
      { x: -220, y: 8, z: 80 },
      { x: -320, y: 6, z: -40 },
      { x: -280, y: 4, z: -220 },
      { x: -180, y: 3, z: -400 },
    ],
  },
  {
    id: 'rainbow-skyway',
    name: 'Rainbow Skyway',
    cup: 'Star Cup',
    blurb: 'A high ribbon of color over the void. Banked esses, a rising helix, and no room for a lazy line.',
    theme: 'sky',
    laps: 3,
    sky: 0x09061a,
    fogNear: 380,
    fogFar: 1200,
    hemiSky: 0xdde7ff,
    hemiGround: 0x2a1848,
    sun: 0xfff4ff,
    ground: 0x070414,
    road: 0xffffff,
    roadAlt: 0xffffff,
    kerbA: 0xb8f4ff,
    kerbB: 0xffffff,
    offroad: 0x1a1030,
    walls: true,
    roadHalf: 28,
    itemS: [0.11, 0.27, 0.43, 0.59, 0.75, 0.9],
    boostS: [0.22, 0.48, 0.83],
    control: [
      { x: -40, y: 16, z: -380 },
      { x: 150, y: 16, z: -380 },
      { x: 270, y: 22, z: -280 },
      { x: 300, y: 32, z: -120 },
      { x: 180, y: 40, z: -20 },
      { x: 40, y: 36, z: 40 },
      { x: -20, y: 28, z: -40 },
      { x: 40, y: 86, z: -140 },
      { x: 160, y: 96, z: -80 },
      { x: 220, y: 88, z: 60 },
      { x: 80, y: 58, z: 160 },
      { x: -40, y: 36, z: 220 },
      { x: -180, y: 44, z: 280 },
      { x: -280, y: 36, z: 160 },
      { x: -220, y: 28, z: 20 },
      { x: -300, y: 22, z: -80 },
      { x: -260, y: 18, z: -240 },
      { x: -140, y: 16, z: -360 },
    ],
  },
];

export const TRACK_BY_ID = Object.fromEntries(TRACKS.map((t) => [t.id, t])) as Record<TrackId, TrackDef>;

export const CUPS = [
  { id: 'zoo-cup', name: 'Zoo Cup', tracks: ['zoo-park', 'harbor-docks', 'canyon-run', 'rainbow-skyway'] as TrackId[] },
];

const cache = new Map<TrackId, BuiltSpline>();

export function getSpline(id: TrackId): BuiltSpline {
  const hit = cache.get(id);
  if (hit) return hit;
  const def = TRACK_BY_ID[id];
  const spline = buildSpline(def.control, {
    roadHalf: def.roadHalf,
    walls: def.walls,
    shoulder: def.theme === 'sky' ? 6 : 18,
  });
  cache.set(id, spline);
  return spline;
}
