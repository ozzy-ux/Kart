export type SurfaceKind = 'road' | 'kerb' | 'offroad' | 'void';

export type ControlPoint = {
  x: number;
  y: number;
  z: number;
  width?: number;
};

export type TrackSample = {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  nz: number;
  heading: number;
  pitch: number;
  s: number;
  width: number;
  curvature: number;
};

export type TrackQuery = {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  s: number;
  offset: number;
  distance: number;
  surface: SurfaceKind;
  index: number;
  width: number;
};

export type BuiltSpline = {
  samples: TrackSample[];
  length: number;
  roadHalf: number;
  kerb: number;
  shoulder: number;
  walls: boolean;
};

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function wrapIndex(i: number, n: number) {
  return (i + n) % n;
}

export function buildSpline(
  control: ControlPoint[],
  opts: { roadHalf: number; kerb?: number; shoulder?: number; walls?: boolean; steps?: number },
): BuiltSpline {
  const n = control.length;
  const steps = opts.steps ?? 16;
  const raw: { x: number; y: number; z: number; width: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = control[wrapIndex(i - 1, n)];
    const p1 = control[i];
    const p2 = control[wrapIndex(i + 1, n)];
    const p3 = control[wrapIndex(i + 2, n)];
    const w1 = p1.width ?? opts.roadHalf;
    const w2 = p2.width ?? opts.roadHalf;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      raw.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
        width: w1 + (w2 - w1) * t,
      });
    }
  }

  const samples: TrackSample[] = [];
  let dist = 0;
  for (let i = 0; i < raw.length; i++) {
    const prev = raw[wrapIndex(i - 1, raw.length)];
    const next = raw[wrapIndex(i + 1, raw.length)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, ty, tz) || 1;
    const ntx = tx / len;
    const nty = ty / len;
    const ntz = tz / len;
    const flat = Math.hypot(ntx, ntz) || 1;
    if (i > 0) dist += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y, raw[i].z - raw[i - 1].z);
    samples.push({
      x: raw[i].x,
      y: raw[i].y,
      z: raw[i].z,
      tx: ntx,
      ty: nty,
      tz: ntz,
      nx: ntz / flat,
      nz: -ntx / flat,
      heading: Math.atan2(ntx, ntz),
      pitch: Math.atan2(nty, flat),
      s: dist,
      width: raw[i].width,
      curvature: 0,
    });
  }

  for (let i = 0; i < samples.length; i++) {
    const a = samples[wrapIndex(i - 2, samples.length)];
    const b = samples[i];
    const c = samples[wrapIndex(i + 2, samples.length)];
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const h2 = Math.atan2(c.x - b.x, c.z - b.z);
    let dh = h2 - h1;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    b.curvature = dh;
  }

  const length =
    samples[samples.length - 1].s +
    Math.hypot(
      samples[0].x - samples[samples.length - 1].x,
      samples[0].y - samples[samples.length - 1].y,
      samples[0].z - samples[samples.length - 1].z,
    );

  return {
    samples,
    length,
    roadHalf: opts.roadHalf,
    kerb: opts.kerb ?? 3.4,
    shoulder: opts.shoulder ?? 16,
    walls: opts.walls ?? false,
  };
}

export function sampleAt(track: BuiltSpline, s: number): TrackSample {
  const length = track.length;
  const d = ((s % length) + length) % length;
  const samples = track.samples;
  let i = 0;
  while (i < samples.length - 1 && samples[i + 1].s < d) i++;
  const a = samples[i];
  const b = samples[(i + 1) % samples.length];
  const span = (i === samples.length - 1 ? length : b.s) - a.s || 1;
  const t = (d - a.s) / span;
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const flat = Math.hypot(tx, tz) || 1;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    tx: tx / (Math.hypot(tx, ty, tz) || 1),
    ty: ty / (Math.hypot(tx, ty, tz) || 1),
    tz: tz / (Math.hypot(tx, ty, tz) || 1),
    nx: tz / flat,
    nz: -tx / flat,
    heading: Math.atan2(tx, tz),
    pitch: Math.atan2(ty, flat),
    s: d,
    width: a.width + (b.width - a.width) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  };
}

function project(x: number, z: number, a: TrackSample, b: TrackSample, index: number, length: number) {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const ab2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / ab2));
  const px = a.x + abx * t;
  const py = a.y + (b.y - a.y) * t;
  const pz = a.z + abz * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const flat = Math.hypot(tx, tz) || 1;
  const nx = tz / flat;
  const nz = -tx / flat;
  const offset = (x - px) * nx + (z - pz) * nz;
  const s = a.s + Math.hypot(abx, b.y - a.y, abz) * t;
  return {
    x: px,
    y: py,
    z: pz,
    heading: Math.atan2(tx, tz),
    pitch: a.pitch + (b.pitch - a.pitch) * t,
    s: s >= length ? s - length : s,
    offset,
    distance: Math.hypot(x - px, z - pz),
    index,
    width: a.width + (b.width - a.width) * t,
  };
}

export function queryTrack(track: BuiltSpline, x: number, z: number, hint = -1, y?: number): TrackQuery {
  const samples = track.samples;
  let best = 0;
  let bestDist = Infinity;
  const score = (i: number) => {
    const dx = x - samples[i].x;
    const dz = z - samples[i].z;
    const dy = y === undefined ? 0 : y - samples[i].y;
    return dx * dx + dz * dz + dy * dy * 2.4;
  };
  if (hint >= 0) {
    for (let k = -18; k <= 18; k++) {
      const i = wrapIndex(hint + k, samples.length);
      const d = score(i);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (bestDist > 220 * 220) hint = -1;
  }
  if (hint < 0) {
    bestDist = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const d = score(i);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }

  const prev = samples[wrapIndex(best - 1, samples.length)];
  const curr = samples[best];
  const next = samples[wrapIndex(best + 1, samples.length)];
  const candidates = [
    project(x, z, prev, curr, wrapIndex(best - 1, samples.length), track.length),
    project(x, z, curr, next, best, track.length),
  ];
  const hit = candidates[0].distance <= candidates[1].distance ? candidates[0] : candidates[1];
  const abs = Math.abs(hit.offset);
  const half = hit.width;
  let surface: SurfaceKind = 'void';
  if (abs <= half) surface = 'road';
  else if (abs <= half + track.kerb) surface = 'kerb';
  else if (abs <= half + track.kerb + track.shoulder) surface = 'offroad';
  if (track.walls && abs > half + track.kerb) surface = abs <= half + track.kerb + 4 ? 'kerb' : 'void';
  return { ...hit, surface };
}

export function wrapDelta(ds: number, length: number) {
  if (ds < -length / 2) return ds + length;
  if (ds > length / 2) return ds - length;
  return ds;
}

export function gridPose(track: BuiltSpline, slot: number, startS = 210) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const sample = sampleAt(track, startS - row * 30);
  const lateral = side * Math.min(16, sample.width * 0.4);
  return {
    x: sample.x + sample.nx * lateral,
    y: sample.y,
    z: sample.z + sample.nz * lateral,
    heading: sample.heading,
    s: sample.s,
  };
}
