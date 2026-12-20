export const ROAD_HALF = 34;
export const KERB_WIDTH = 3.2;
export const SHOULDER = 10;
export const CHECKPOINT_COUNT = 8;

export type Surface = 'asphalt' | 'kerb' | 'grass';

export type TrackSample = {
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  heading: number;
  s: number;
};

export type TrackQuery = {
  x: number;
  z: number;
  heading: number;
  s: number;
  offset: number;
  distance: number;
  surface: Surface;
  index: number;
};

const CONTROL: [number, number][] = [
  [-40, -340],
  [180, -340],
  [270, -270],
  [300, -120],
  [300, 80],
  [250, 230],
  [110, 330],
  [-70, 340],
  [-230, 270],
  [-300, 120],
  [-300, -80],
  [-250, -230],
  [-160, -320],
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function wrapIndex(i: number, n: number) {
  return (i + n) % n;
}

function buildSamples(): TrackSample[] {
  const n = CONTROL.length;
  const raw: { x: number; z: number }[] = [];
  const steps = 18;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[wrapIndex(i - 1, n)];
    const p1 = CONTROL[i];
    const p2 = CONTROL[wrapIndex(i + 1, n)];
    const p3 = CONTROL[wrapIndex(i + 2, n)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      raw.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        z: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }

  const samples: TrackSample[] = [];
  let dist = 0;
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[wrapIndex(i - 1, raw.length)];
    const next = raw[wrapIndex(i + 1, raw.length)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const ntx = tx / len;
    const ntz = tz / len;
    if (i > 0) {
      dist += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z);
    }
    samples.push({
      x: raw[i].x,
      z: raw[i].z,
      tx: ntx,
      tz: ntz,
      nx: ntz,
      nz: -ntx,
      heading: Math.atan2(ntx, ntz),
      s: dist,
    });
  }
  return samples;
}

export const TRACK = buildSamples();
export const TRACK_LENGTH =
  TRACK[TRACK.length - 1].s + Math.hypot(TRACK[0].x - TRACK[TRACK.length - 1].x, TRACK[0].z - TRACK[TRACK.length - 1].z);

export const SPAWN_S = 16;

export function sampleAt(s: number): TrackSample {
  const length = TRACK_LENGTH;
  let d = ((s % length) + length) % length;
  let i = 0;
  while (i < TRACK.length - 1 && TRACK[i + 1].s < d) i++;
  const a = TRACK[i];
  const b = TRACK[(i + 1) % TRACK.length];
  const span = (i === TRACK.length - 1 ? length : b.s) - a.s || 1;
  const t = (d - a.s) / span;
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const len = Math.hypot(tx, tz) || 1;
  const ntx = tx / len;
  const ntz = tz / len;
  return {
    x,
    z,
    tx: ntx,
    tz: ntz,
    nx: ntz,
    nz: -ntx,
    heading: Math.atan2(ntx, ntz),
    s: d,
  };
}

export function queryTrack(x: number, z: number): TrackQuery {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < TRACK.length; i++) {
    const dx = x - TRACK[i].x;
    const dz = z - TRACK[i].z;
    const d = dx * dx + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }

  const prev = TRACK[wrapIndex(best - 1, TRACK.length)];
  const curr = TRACK[best];
  const next = TRACK[wrapIndex(best + 1, TRACK.length)];
  const candidates = [
    project(x, z, prev, curr, wrapIndex(best - 1, TRACK.length)),
    project(x, z, curr, next, best),
  ];
  const hit = candidates[0].distance <= candidates[1].distance ? candidates[0] : candidates[1];
  const abs = Math.abs(hit.offset);
  const surface: Surface = abs <= ROAD_HALF ? 'asphalt' : abs <= ROAD_HALF + KERB_WIDTH ? 'kerb' : 'grass';
  return { ...hit, surface };
}

function project(
  x: number,
  z: number,
  a: TrackSample,
  b: TrackSample,
  index: number,
): Omit<TrackQuery, 'surface'> {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const ab2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / ab2));
  const px = a.x + abx * t;
  const pz = a.z + abz * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const len = Math.hypot(tx, tz) || 1;
  const ntx = tx / len;
  const ntz = tz / len;
  const nx = ntz;
  const nz = -ntx;
  const offset = (x - px) * nx + (z - pz) * nz;
  const s = a.s + Math.hypot(abx, abz) * t;
  return {
    x: px,
    z: pz,
    heading: Math.atan2(ntx, ntz),
    s: s >= TRACK_LENGTH ? s - TRACK_LENGTH : s,
    offset,
    distance: Math.hypot(x - px, z - pz),
    index,
  };
}

export function spawnPose() {
  const sample = sampleAt(SPAWN_S);
  return { x: sample.x, z: sample.z, heading: sample.heading };
}

export function surfaceAt(x: number, z: number): Surface {
  return queryTrack(x, z).surface;
}
