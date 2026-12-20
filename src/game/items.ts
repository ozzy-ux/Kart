import type { ItemId, RacerState } from './types';

export type Hazard = {
  id: number;
  kind: 'banana' | 'green' | 'red';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  owner: number;
  life: number;
  target: number;
};

const PLACE_TABLE: ItemId[][] = [
  ['banana', 'green', 'boost'],
  ['banana', 'green', 'red', 'boost'],
  ['green', 'red', 'boost', 'triple'],
  ['red', 'boost', 'triple', 'banana'],
  ['red', 'triple', 'star', 'boost'],
  ['triple', 'star', 'shock', 'red'],
  ['star', 'shock', 'triple', 'red'],
  ['star', 'shock', 'triple'],
];

export function rollItem(place: number, racers: number): ItemId {
  const idx = Math.max(0, Math.min(PLACE_TABLE.length - 1, Math.round(((place - 1) / Math.max(racers - 1, 1)) * (PLACE_TABLE.length - 1))));
  const table = PLACE_TABLE[idx];
  return table[Math.floor(Math.random() * table.length)];
}

export function giveItem(racer: RacerState, racers: number) {
  if (racer.item || racer.itemRoll > 0) return;
  racer.itemRoll = 0.85;
  racer.item = rollItem(racer.place, racers);
  racer.itemCount = racer.item === 'triple' ? 3 : 1;
}

let hazardSeq = 1;

export function useItem(racer: RacerState, racers: RacerState[], hazards: Hazard[]) {
  if (!racer.item || racer.itemRoll > 0) return null;
  const item = racer.item;
  if (item === 'boost' || item === 'triple') {
    racer.boost = Math.max(racer.boost, item === 'triple' ? 0.85 : 1.15);
    racer.itemCount -= 1;
    if (racer.itemCount <= 0) racer.item = null;
    return item;
  }
  if (item === 'star') {
    racer.star = 6.5;
    racer.boost = Math.max(racer.boost, 1.4);
    racer.item = null;
    racer.itemCount = 0;
    return item;
  }
  if (item === 'shock') {
    racers.forEach((o) => {
      if (o.id === racer.id || o.star > 0) return;
      o.shrink = 6;
      o.spin = Math.max(o.spin, 0.7);
      o.speed *= 0.55;
    });
    racer.item = null;
    racer.itemCount = 0;
    return item;
  }
  if (item === 'banana') {
    hazards.push({
      id: hazardSeq++,
      kind: 'banana',
      x: racer.x - Math.sin(racer.heading) * 16,
      y: racer.y,
      z: racer.z - Math.cos(racer.heading) * 16,
      vx: 0,
      vz: 0,
      heading: racer.heading,
      owner: racer.id,
      life: 18,
      target: -1,
    });
    racer.item = null;
    racer.itemCount = 0;
    return item;
  }
  if (item === 'green' || item === 'red') {
    const dir = racer.heading;
    let target = -1;
    if (item === 'red') {
      const ahead = racers
        .filter((o) => o.id !== racer.id && !o.finished)
        .sort((a, b) => a.place - b.place)
        .find((o) => o.place === racer.place - 1);
      target = ahead?.id ?? -1;
    }
    hazards.push({
      id: hazardSeq++,
      kind: item,
      x: racer.x + Math.sin(dir) * 16,
      y: racer.y + 2,
      z: racer.z + Math.cos(dir) * 16,
      vx: Math.sin(dir) * 150,
      vz: Math.cos(dir) * 150,
      heading: dir,
      owner: racer.id,
      life: 6,
      target,
    });
    racer.item = null;
    racer.itemCount = 0;
    return item;
  }
  return null;
}

export function stepHazards(hazards: Hazard[], racers: RacerState[], dt: number) {
  for (const h of hazards) {
    h.life -= dt;
    if (h.kind !== 'banana') {
      if (h.kind === 'red' && h.target >= 0) {
        const t = racers.find((r) => r.id === h.target);
        if (t) {
          const desired = Math.atan2(t.x - h.x, t.z - h.z);
          h.heading += Math.max(-3.4 * dt, Math.min(3.4 * dt, wrap(desired - h.heading)));
          h.vx = Math.sin(h.heading) * 156;
          h.vz = Math.cos(h.heading) * 156;
        }
      }
      h.x += h.vx * dt;
      h.z += h.vz * dt;
    }
    for (const r of racers) {
      if (r.star > 0) continue;
      if (h.kind !== 'banana' && r.id === h.owner && h.life > 5.7) continue;
      if (Math.hypot(r.x - h.x, r.z - h.z) < 9) {
        r.spin = Math.max(r.spin, 1.15);
        r.speed *= 0.4;
        h.life = 0;
      }
    }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    if (hazards[i].life <= 0) hazards.splice(i, 1);
  }
}

function wrap(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
