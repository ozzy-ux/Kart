import type { CharacterId } from '../data/characters';
import type { Difficulty, GameMode } from '../data/save';
import type { TrackId } from '../track/defs';
import type { SurfaceKind } from '../track/spline';

export type ItemId = 'boost' | 'triple' | 'banana' | 'green' | 'red' | 'star' | 'shock';

export type DriveCommand = {
  throttle: number;
  brake: number;
  steer: number;
  drift: boolean;
  hop: boolean;
  item: boolean;
  lookBack: boolean;
};

export type RacerState = {
  id: number;
  character: CharacterId;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  speed: number;
  steer: number;
  wheelSpin: number;
  surface: SurfaceKind;
  hint: number;
  s: number;
  offset: number;
  lap: number;
  checkpoint: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  place: number;
  drift: number;
  driftCharge: number;
  boost: number;
  hopTimer: number;
  air: boolean;
  vy: number;
  spin: number;
  star: number;
  shrink: number;
  item: ItemId | null;
  itemCount: number;
  itemRoll: number;
  coins: number;
  wrongWay: boolean;
  rescue: number;
  lastS: number;
  lapStart: number;
  bestLap: number;
  currentLap: number;
  stuck: number;
};

export type RaceConfig = {
  mode: GameMode;
  trackId: TrackId;
  character: CharacterId;
  difficulty: Difficulty;
  laps: number;
  gpRace: number;
  gpPoints: number[];
};

export type HudSnapshot = {
  speed: number;
  lap: number;
  laps: number;
  place: number;
  racers: number;
  time: number;
  lapTime: number;
  bestLap: number;
  item: ItemId | null;
  itemCount: number;
  itemRoll: number;
  driftCharge: number;
  boost: number;
  wrongWay: boolean;
  countdown: number;
  finished: boolean;
  surface: string;
  offRoad: boolean;
  positions: { id: number; name: string; place: number; finished: boolean }[];
  minimap: { x: number; z: number; player: boolean; color: number }[];
  trackPath: { x: number; z: number }[];
  message: string;
};

export type RaceResultRow = {
  id: number;
  character: CharacterId;
  name: string;
  place: number;
  time: number;
  bestLap: number;
  points: number;
  isPlayer: boolean;
};

export const ITEM_LABEL: Record<ItemId, string> = {
  boost: 'Boost',
  triple: 'Triple Boost',
  banana: 'Banana',
  green: 'Green Shell',
  red: 'Red Shell',
  star: 'Star',
  shock: 'Shock',
};

export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
