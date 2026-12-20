import { CHARACTER_BY_ID, statToMul } from '../data/characters';
import { queryTrack, sampleAt, wrapDelta, type BuiltSpline } from '../track/spline';
import type { DriveCommand, RacerState } from './types';

const KART_RADIUS = 10.4;

export function createRacer(
  id: number,
  character: RacerState['character'],
  isPlayer: boolean,
  pose: { x: number; y: number; z: number; heading: number; s: number },
): RacerState {
  return {
    id,
    character,
    isPlayer,
    x: pose.x,
    y: pose.y,
    z: pose.z,
    heading: pose.heading,
    vx: 0,
    vz: 0,
    speed: 0,
    steer: 0,
    wheelSpin: 0,
    surface: 'road',
    hint: 0,
    s: pose.s,
    offset: 0,
    lap: 1,
    checkpoint: 0,
    progress: pose.s,
    finished: false,
    finishTime: 0,
    place: id + 1,
    drift: 0,
    driftCharge: 0,
    boost: 0,
    hopTimer: 0,
    air: false,
    vy: 0,
    spin: 0,
    star: 0,
    shrink: 0,
    item: null,
    itemCount: 0,
    itemRoll: 0,
    coins: 0,
    wrongWay: false,
    rescue: 0,
    lastS: pose.s,
    lapStart: 0,
    bestLap: 0,
    currentLap: 0,
    stuck: 0,
  };
}

export function resetRacer(racer: RacerState, pose: { x: number; y: number; z: number; heading: number; s: number }) {
  Object.assign(racer, createRacer(racer.id, racer.character, racer.isPlayer, pose));
}

function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepRacer(racer: RacerState, cmd: DriveCommand, track: BuiltSpline, dt: number, raceTime: number) {
  const def = CHARACTER_BY_ID[racer.character];
  const maxSpeed = statToMul(def.stats.speed, 108, 136) * (racer.shrink > 0 ? 0.72 : 1);
  const accel = statToMul(def.stats.accel, 48, 78);
  const handling = statToMul(def.stats.handling, 0.78, 1.22);
  const driftSkill = statToMul(def.stats.drift, 0.82, 1.2);
  const q = queryTrack(track, racer.x, racer.z, racer.hint, racer.y);
  racer.hint = q.index;
  racer.s = q.s;
  racer.offset = q.offset;
  racer.surface = q.surface;

  if (racer.spin > 0) {
    racer.spin -= dt;
    racer.heading += 10 * dt;
    racer.speed *= 1 - 2.4 * dt;
    cmd = { throttle: 0, brake: 0, steer: 0, drift: false, hop: false, item: false, lookBack: false };
  }
  if (racer.star > 0) racer.star -= dt;
  if (racer.shrink > 0) racer.shrink -= dt;
  if (racer.boost > 0) racer.boost -= dt;
  if (racer.itemRoll > 0) racer.itemRoll -= dt;
  if (racer.rescue > 0) racer.rescue -= dt;

  const boosting = racer.boost > 0 || racer.star > 0;
  const cap = boosting ? maxSpeed * 1.28 : maxSpeed;
  const onRoad = racer.surface === 'road';
  const onKerb = racer.surface === 'kerb';
  const grip = racer.surface === 'void' ? 2.4 : racer.surface === 'offroad' ? 4.6 : onKerb ? 8.2 : 12.5;
  const surfaceCap = racer.surface === 'void' ? cap * 0.42 : racer.surface === 'offroad' ? cap * 0.62 : onKerb ? cap * 0.9 : cap;

  const steerTarget = cmd.steer * (0.52 - Math.min(Math.abs(racer.speed) / surfaceCap, 1) * 0.24) * handling;
  racer.steer += (steerTarget - racer.steer) * (1 - Math.exp(-8 * dt));

  if (cmd.hop && racer.hopTimer <= 0 && !racer.air && racer.speed > 28) {
    racer.hopTimer = 0.28;
    racer.air = true;
    racer.vy = 18;
    if (Math.abs(cmd.steer) > 0.2) racer.drift = Math.sign(cmd.steer);
  }
  if (racer.hopTimer > 0) racer.hopTimer -= dt;

  const canDrift = cmd.drift && Math.abs(racer.speed) > 36 && (Math.abs(cmd.steer) > 0.15 || racer.drift !== 0);
  if (canDrift && racer.drift === 0) racer.drift = Math.sign(cmd.steer || racer.steer || 1);
  if (!cmd.drift || Math.abs(racer.speed) < 22) {
    if (racer.drift !== 0 && racer.driftCharge > 0.55) {
      const tier = racer.driftCharge > 1.7 ? 1.15 : racer.driftCharge > 1.05 ? 0.75 : 0.42;
      racer.boost = Math.max(racer.boost, tier * driftSkill);
    }
    racer.drift = 0;
    racer.driftCharge = 0;
  } else if (racer.drift !== 0) {
    racer.driftCharge = Math.min(2.2, racer.driftCharge + dt * driftSkill);
  }

  if (cmd.throttle > 0 && cmd.brake === 0 && racer.spin <= 0) {
    racer.speed += accel * cmd.throttle * dt * (boosting ? 1.35 : 1);
  } else if (cmd.brake > 0) {
    if (racer.speed > 1.4) racer.speed -= 96 * dt;
    else racer.speed -= accel * 0.5 * dt;
  } else {
    if (racer.speed > 0) racer.speed = Math.max(0, racer.speed - 16 * dt);
    else if (racer.speed < 0) racer.speed = Math.min(0, racer.speed + 18 * dt);
  }

  if (!onRoad) racer.speed *= 1 - (racer.surface === 'void' ? 1.8 : racer.surface === 'offroad' ? 0.7 : 0.18) * dt;
  if (boosting) racer.speed += 42 * dt;
  racer.speed = Math.max(-26, Math.min(surfaceCap, racer.speed));

  const driftSteer = racer.drift !== 0 ? racer.drift * 0.55 + cmd.steer * 0.7 : racer.steer;
  const turnRate = driftSteer * racer.speed * 0.016 * handling * (racer.drift !== 0 ? 1.35 : 1);
  racer.heading += turnRate * dt * 5.4;

  const fx = Math.sin(racer.heading);
  const fz = Math.cos(racer.heading);
  const desiredVx = fx * racer.speed;
  const desiredVz = fz * racer.speed;
  const align = 1 - Math.exp(-(racer.drift !== 0 ? grip * 0.38 : grip) * dt);
  racer.vx += (desiredVx - racer.vx) * align;
  racer.vz += (desiredVz - racer.vz) * align;
  racer.x += racer.vx * dt;
  racer.z += racer.vz * dt;
  racer.wheelSpin += (racer.speed * dt) / 2.5;

  constrainRacer(racer, track, raceTime);

  const ground = queryTrack(track, racer.x, racer.z, racer.hint, racer.y);
  if (!racer.air && ground.y < racer.y - 2.6 && racer.speed > 38) {
    racer.air = true;
    racer.vy = Math.max(racer.vy, 6 + racer.speed * 0.06);
  }
  if (racer.air) {
    racer.vy -= 52 * dt;
    racer.y += racer.vy * dt;
    if (racer.y <= ground.y) {
      racer.y = ground.y;
      racer.vy = 0;
      racer.air = false;
    }
  } else {
    racer.y += (ground.y - racer.y) * (1 - Math.exp(-14 * dt));
  }

  const ds = wrapDelta(ground.s - racer.lastS, track.length);
  racer.wrongWay = ds < -2.4 && racer.speed > 18;
  if (racer.wrongWay && racer.isPlayer) {
    const align = headingDelta(racer.heading, ground.heading);
    racer.heading += align * Math.min(1, 1.8 * dt);
  }
  if (ds > 0 && Math.abs(ground.offset) < ground.width + 10) {
    racer.progress += ds;
    const gates = 8;
    const nextGate = racer.checkpoint + 1;
    if (racer.checkpoint < gates - 1 && racer.progress >= nextGate * (track.length / gates) + (racer.lap - 1) * track.length) {
      racer.checkpoint += 1;
    }
    if (racer.checkpoint >= gates - 1 && racer.progress >= racer.lap * track.length) {
      const lapTime = raceTime - racer.lapStart;
      racer.currentLap = lapTime;
      if (lapTime > 1000 && (racer.bestLap === 0 || lapTime < racer.bestLap)) racer.bestLap = lapTime;
      racer.lapStart = raceTime;
      racer.lap += 1;
      racer.checkpoint = 0;
    }
  }
  racer.lastS = ground.s;
  racer.s = ground.s;
  racer.offset = ground.offset;
  racer.surface = ground.surface;
}

export function constrainRacer(racer: RacerState, track: BuiltSpline, raceTime: number) {
  const after = queryTrack(track, racer.x, racer.z, racer.hint, racer.y);
  racer.hint = after.index;
  const limit = after.width + track.kerb + (track.walls ? 3.2 : track.shoulder + 8);
  if (after.distance > limit || after.surface === 'void') {
    if (track.walls || after.surface === 'void') {
      const sample = sampleAt(track, after.s);
      const side = Math.sign(after.offset || 1);
      const rail = after.width + (track.walls ? 1.6 : 0.6);
      racer.x = sample.x + sample.nx * side * rail;
      racer.z = sample.z + sample.nz * side * rail;
      const flat = Math.hypot(sample.tx, sample.tz) || 1;
      const tx = sample.tx / flat;
      const tz = sample.tz / flat;
      const along = racer.vx * tx + racer.vz * tz;
      const impact = Math.max(0, racer.vx * sample.nx * side + racer.vz * sample.nz * side);
      racer.vx = tx * along;
      racer.vz = tz * along;
      racer.speed = along;
      const off = headingDelta(racer.heading, sample.heading);
      racer.heading += off * (impact > 18 ? 0.55 : 0.28);
      if (impact > 10) racer.speed *= impact > 28 ? 0.82 : 0.92;
      if (!track.walls && after.surface === 'void') {
        rescueRacer(racer, track, raceTime);
      }
    } else if (after.distance > limit) {
      const dx = racer.x - after.x;
      const dz = racer.z - after.z;
      const dist = Math.hypot(dx, dz) || 1;
      racer.x = after.x + (dx / dist) * limit;
      racer.z = after.z + (dz / dist) * limit;
      racer.speed *= 0.985;
    }
  }
}

export function rescueRacer(racer: RacerState, track: BuiltSpline, raceTime: number) {
  const sample = sampleAt(track, racer.s);
  racer.x = sample.x;
  racer.y = sample.y + 8;
  racer.z = sample.z;
  racer.heading = sample.heading;
  racer.vx = 0;
  racer.vz = 0;
  racer.speed = 0;
  racer.air = true;
  racer.vy = 0;
  racer.rescue = 1.1;
  racer.spin = 0;
  void raceTime;
}

export function collideRacers(racers: RacerState[]) {
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < racers.length; i++) {
      for (let j = i + 1; j < racers.length; j++) {
        const a = racers[i];
        const b = racers[j];
        if (Math.abs(a.y - b.y) > 16) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const min = KART_RADIUS * 2 * ((a.shrink > 0 ? 0.7 : 1) + (b.shrink > 0 ? 0.7 : 1)) * 0.5;
        if (dist > 0.001 && dist < min) {
          const nx = dx / dist;
          const nz = dz / dist;
          const push = (min - dist) * 0.85;
          const aw = CHARACTER_BY_ID[a.character].stats.weight;
          const bw = CHARACTER_BY_ID[b.character].stats.weight;
          const at = bw / (aw + bw);
          const bt = aw / (aw + bw);
          if (a.star <= 0) {
            a.x -= nx * push * at * 2;
            a.z -= nz * push * at * 2;
          }
          if (b.star <= 0) {
            b.x += nx * push * bt * 2;
            b.z += nz * push * bt * 2;
          }
          if (pass > 0) continue;
          const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rel < -4) {
            a.vx += nx * rel * 0.35;
            a.vz += nz * rel * 0.35;
            b.vx -= nx * rel * 0.35;
            b.vz -= nz * rel * 0.35;
            a.speed *= 0.985;
            b.speed *= 0.985;
          }
          if (a.star > 0 && b.star <= 0) b.spin = Math.max(b.spin, 1.1);
          if (b.star > 0 && a.star <= 0) a.spin = Math.max(a.spin, 1.1);
        }
      }
    }
  }
}

export function headingDelta(from: number, to: number) {
  return wrapAngle(to - from);
}
