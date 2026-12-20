import { queryTrack, sampleAt, type BuiltSpline } from '../track/spline';
import type { Difficulty } from '../data/save';
import { headingDelta } from './physics';
import type { DriveCommand, RacerState } from './types';

const DIFF: Record<Difficulty, { pace: number; skill: number; aggro: number }> = {
  easy: { pace: 0.8, skill: 0.68, aggro: 0.3 },
  normal: { pace: 0.9, skill: 0.84, aggro: 0.55 },
  hard: { pace: 1.0, skill: 0.95, aggro: 0.82 },
};

export function aiCommand(
  racer: RacerState,
  racers: RacerState[],
  track: BuiltSpline,
  difficulty: Difficulty,
  time: number,
): DriveCommand {
  const d = { ...DIFF[difficulty] };
  const player = racers.find((other) => other.isPlayer);
  if (player && !racer.isPlayer) {
    const gap = player.progress - racer.progress;
    const band = difficulty === 'hard' ? 0.05 : difficulty === 'easy' ? 0.12 : 0.08;
    d.pace *= 1 + Math.max(-band * 0.6, Math.min(band, gap / 900));
  }
  const look = 42 + Math.abs(racer.speed) * 0.32;
  const target = sampleAt(track, racer.s + look);
  const laneBase = ((racer.id % 4) - 1.5) * target.width * 0.28;
  const lane = laneBase + Math.sin(time * 0.35 + racer.id * 1.7) * target.width * 0.08;
  let avoid = 0;
  let blocked = false;
  racers.forEach((other) => {
    if (other.id === racer.id) return;
    const dx = other.x - racer.x;
    const dz = other.z - racer.z;
    const distNow = Math.hypot(dx, dz);
    if (distNow > 34) return;
    const aheadDot = dx * Math.sin(racer.heading) + dz * Math.cos(racer.heading);
    if (aheadDot < 2) return;
    blocked = blocked || distNow < 22;
    const side = dx * Math.cos(racer.heading) - dz * Math.sin(racer.heading);
    avoid += (side >= 0 ? -1 : 1) * (1 - distNow / 34);
  });
  const tx = target.x + target.nx * lane;
  const tz = target.z + target.nz * lane;
  const desired = Math.atan2(tx - racer.x, tz - racer.z);
  const delta = headingDelta(racer.heading, desired);
  let steer = Math.max(-1, Math.min(1, delta * 1.8 + avoid * 0.85));

  const q = queryTrack(track, racer.x, racer.z, racer.hint, racer.y);
  if (Math.abs(q.offset) > q.width * 0.72) {
    const center = Math.atan2(q.x - racer.x, q.z - racer.z);
    steer = Math.max(-1, Math.min(1, headingDelta(racer.heading, center) * 2.1));
  }

  const ahead = sampleAt(track, racer.s + look * 1.6);
  const sharp = Math.abs(ahead.curvature) > 0.18 || Math.abs(target.curvature) > 0.16;
  const throttle = racer.rescue > 0 ? 0.2 : blocked ? 0.7 : sharp && racer.speed > 96 * d.pace ? 0.45 : 1;
  const brake = blocked && racer.speed > 88 ? 0.2 : sharp && racer.speed > 114 * d.pace ? 0.4 : 0;
  const drift = sharp && racer.speed > 50 && Math.abs(steer) > 0.25 && d.skill > 0.75;
  const hop = drift && racer.drift === 0;

  let item = false;
  if (racer.item && racer.itemRoll <= 0) {
    if (racer.item === 'boost' || racer.item === 'triple' || racer.item === 'star' || racer.item === 'shock') {
      item = racer.place > 1 || racer.item === 'star' || Math.random() < 0.02;
    } else if (racer.item === 'banana') {
      item = racers.some((o) => o.id !== racer.id && wrapBehind(racer, o, track) < 40);
    } else if (racer.item === 'green' || racer.item === 'red') {
      item = racers.some((o) => o.id !== racer.id && aheadOf(racer, o, track) && dist(racer, o) < 90);
    }
    if (Math.random() > d.aggro) item = false;
  }

  if (racer.wrongWay) steer = Math.max(-1, Math.min(1, headingDelta(racer.heading, q.heading) * 2.4));
  if (racer.speed < 10 && racer.rescue <= 0) {
    steer = Math.max(-1, Math.min(1, headingDelta(racer.heading, q.heading) * 2.2));
  }

  return {
    throttle: throttle * d.pace,
    brake,
    steer: steer * d.skill,
    drift,
    hop,
    item,
    lookBack: false,
  };
}

function dist(a: RacerState, b: RacerState) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function aheadOf(self: RacerState, other: RacerState, track: BuiltSpline) {
  let ds = other.s - self.s;
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  return ds > 4 && ds < 80;
}

function wrapBehind(self: RacerState, other: RacerState, track: BuiltSpline) {
  let ds = self.s - other.s;
  if (ds < -track.length / 2) ds += track.length;
  if (ds > track.length / 2) ds -= track.length;
  return ds;
}
