import * as THREE from 'three';
import { BLUSH, DARK, TEAR, TONGUE, WHITE } from './colors';
import { hash } from './hash';

export type Expr = 'neutral' | 'happy' | 'surprised' | 'angry' | 'sad' | 'sleepy' | 'wink' | 'blink';

type VoxelMap = Map<string, number>;
type Parts = Record<string, VoxelMap>;

export const PIVOT: Record<string, [number, number, number]> = {
  legL: [-2, 4, 0],
  legR: [2, 4, 0],
  body: [0, 4, 0.5],
  armL: [-4, 9.5, 0],
  armR: [4, 9.5, 0],
  head: [0, 10, 0.5],
};

const PARENT: Record<string, string | null> = {
  legL: null,
  legR: null,
  body: null,
  armL: 'body',
  armR: 'body',
  head: 'body',
};

const cube = new THREE.BoxGeometry(1, 1, 1);
const plate = new THREE.BoxGeometry(1, 1, 0.28);
const voxelMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const M4 = new THREE.Matrix4();
const COL = new THREE.Color();

type FillApi = {
  F: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => void;
  S: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => void;
  E: (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => void;
  base: (o: { fur: number; legs: number; feet: number; hands: number }) => void;
};

function build(make: (api: FillApi, pal: Record<string, number>) => void, pal: Record<string, number>): Parts {
  const parts: Parts = {};
  const put = (p: string, x: number, y: number, z: number, c: number) => {
    (parts[p] || (parts[p] = new Map())).set(`${x},${y},${z}`, c);
  };
  const F = (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(p, x, y, z, c);
  };
  const E = (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    if (!parts[p]) return;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) parts[p].delete(`${x},${y},${z}`);
  };
  const S = (p: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => {
    const lr = p === 'leg' || p === 'arm';
    F(lr ? `${p}L` : p, x0, x1, y0, y1, z0, z1, c);
    F(lr ? `${p}R` : p, -1 - x1, -1 - x0, y0, y1, z0, z1, c);
  };
  const base = (o: { fur: number; legs: number; feet: number; hands: number }) => {
    S('leg', -3, -2, 0, 3, -1, 1, o.legs);
    S('leg', -3, -2, 0, 0, -1, 2, o.feet);
    F('body', -3, 2, 4, 9, -2, 2, o.fur);
    S('arm', -5, -4, 5, 9, -1, 0, o.fur);
    S('arm', -5, -4, 5, 5, -1, 0, o.hands);
    F('head', -4, 3, 10, 17, -3, 3, o.fur);
  };
  make({ F, S, E, base }, pal);
  return parts;
}

function partMesh(cells: VoxelMap, pv: [number, number, number], seed: number, shadows: boolean) {
  const list: [number, number, number, number][] = [];
  cells.forEach((c, k) => {
    const [x, y, z] = k.split(',').map(Number);
    const hidden =
      cells.has(`${x + 1},${y},${z}`) &&
      cells.has(`${x - 1},${y},${z}`) &&
      cells.has(`${x},${y + 1},${z}`) &&
      cells.has(`${x},${y - 1},${z}`) &&
      cells.has(`${x},${y},${z + 1}`) &&
      cells.has(`${x},${y},${z - 1}`);
    if (!hidden) list.push([x, y, z, c]);
  });
  const mesh = new THREE.InstancedMesh(cube, voxelMat, list.length);
  list.forEach(([x, y, z, c], j) => {
    M4.makeTranslation(x + 0.5 - pv[0], y + 0.5 - pv[1], z + 0.5 - pv[2]);
    mesh.setMatrixAt(j, M4);
    COL.setHex(c).multiplyScalar(0.93 + hash(x + seed, y, z) * 0.1);
    mesh.setColorAt(j, COL);
  });
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function plateMesh(px: [number, number, number][], zLayer: number) {
  const pv = PIVOT.head;
  const mesh = new THREE.InstancedMesh(plate, voxelMat, Math.max(px.length, 1));
  px.forEach(([x, y, c], j) => {
    M4.makeTranslation(x + 0.5 - pv[0], y + 0.5 - pv[1], zLayer + 1 + 0.14 - pv[2]);
    mesh.setMatrixAt(j, M4);
    COL.setHex(c);
    mesh.setColorAt(j, COL);
  });
  mesh.count = px.length;
  mesh.visible = false;
  return mesh;
}

const m = (x: number) => -1 - x;
function eyeOpen(ey: number): [number, number, number][] {
  return [
    [-3, ey + 1, WHITE],
    [-2, ey + 1, DARK],
    [-3, ey, DARK],
    [-2, ey, DARK],
  ];
}
function mirror(px: [number, number, number][]) {
  return px.concat(px.map(([x, y, c]) => [m(x), y, c] as [number, number, number]));
}
function eyesFor(e: Expr, ey: number): [number, number, number][] {
  switch (e) {
    case 'happy':
      return mirror([
        [-4, ey, DARK],
        [-3, ey + 1, DARK],
        [-2, ey, DARK],
      ]);
    case 'surprised':
      return mirror(eyeOpen(ey).concat([[-3, ey + 3, DARK], [-2, ey + 3, DARK]]));
    case 'angry':
      return mirror([
        [-3, ey, DARK],
        [-2, ey, DARK],
        [-4, ey + 3, DARK],
        [-3, ey + 3, DARK],
        [-3, ey + 2, DARK],
        [-2, ey + 2, DARK],
      ]);
    case 'sad':
      return mirror(eyeOpen(ey).concat([[-4, ey + 2, DARK], [-3, ey + 3, DARK], [-2, ey + 3, DARK]]));
    case 'sleepy':
      return mirror([
        [-4, ey, DARK],
        [-3, ey, DARK],
        [-2, ey, DARK],
      ]);
    case 'wink':
      return eyeOpen(ey).concat([
        [1, ey, DARK],
        [2, ey + 1, DARK],
        [3, ey, DARK],
      ]);
    case 'blink':
      return mirror([
        [-3, ey, DARK],
        [-2, ey, DARK],
      ]);
    default:
      return mirror(eyeOpen(ey));
  }
}
function mouthFor(e: Expr, my: number): [number, number, number][] {
  switch (e) {
    case 'happy':
      return [
        [-2, my + 1, DARK],
        [-1, my + 1, DARK],
        [0, my + 1, DARK],
        [1, my + 1, DARK],
        [-1, my, TONGUE],
        [0, my, TONGUE],
      ];
    case 'surprised':
      return [
        [-1, my, DARK],
        [0, my, DARK],
        [-1, my + 1, DARK],
        [0, my + 1, DARK],
      ];
    case 'angry':
      return [
        [-2, my + 1, DARK],
        [-1, my + 1, WHITE],
        [0, my + 1, WHITE],
        [1, my + 1, DARK],
        [-2, my, DARK],
        [-1, my, DARK],
        [0, my, DARK],
        [1, my, DARK],
      ];
    case 'sad':
      return [
        [-2, my, DARK],
        [1, my, DARK],
        [-1, my + 1, DARK],
        [0, my + 1, DARK],
      ];
    case 'wink':
      return [
        [-2, my, DARK],
        [-1, my, DARK],
        [0, my, DARK],
        [1, my + 1, DARK],
      ];
    case 'sleepy':
      return [[0, my, DARK]];
    default:
      return [
        [-2, my, DARK],
        [-1, my, DARK],
        [0, my, DARK],
        [1, my, DARK],
      ];
  }
}
function fxFor(e: Expr, ey: number, my: number): [number, number, number][] {
  switch (e) {
    case 'happy':
    case 'wink':
      return mirror([
        [-4, my + 2, BLUSH],
        [-3, my + 2, BLUSH],
      ]);
    case 'sad':
      return mirror([
        [-4, ey - 1, TEAR],
        [-4, ey - 2, TEAR],
      ]);
    default:
      return [];
  }
}

export type Rider = {
  root: THREE.Group;
  g: Record<string, THREE.Group>;
  eyes: Record<string, THREE.InstancedMesh>;
  mouth: Record<string, THREE.InstancedMesh>;
  fx: Record<string, THREE.InstancedMesh>;
  expr: Expr;
};

const FOX_PAL = { orange: 0xff6b1a, white: 0xfff4e6, boot: 0x3a2a2e };

export function buildFoxRider(shadows: boolean): Rider {
  const pal = FOX_PAL;
  const parts = build(({ F, S, base }) => {
    base({ fur: pal.orange, legs: pal.orange, feet: pal.boot, hands: pal.boot });
    S('leg', -3, -2, 0, 1, -1, 2, pal.boot);
    F('body', -2, 1, 4, 8, 2, 2, pal.white);
    F('body', -2, 1, 4, 7, -6, -3, pal.orange);
    F('body', -2, 1, 4, 7, -8, -7, pal.white);
    S('head', -4, -3, 10, 11, 3, 3, pal.white);
    F('head', -2, 1, 10, 12, 4, 5, pal.white);
    F('head', -1, 0, 12, 12, 6, 6, DARK);
    S('head', -4, -2, 18, 20, -1, 0, pal.orange);
    S('head', -4, -2, 20, 20, -1, 0, pal.boot);
    S('head', -3, -3, 18, 19, 0, 0, pal.white);
  }, pal);

  const root = new THREE.Group();
  const g: Record<string, THREE.Group> = {};
  (['body', 'legL', 'legR', 'armL', 'armR', 'head'] as const).forEach((n) => {
    g[n] = new THREE.Group();
    if (parts[n]) g[n].add(partMesh(parts[n], PIVOT[n], 11, shadows));
  });
  Object.keys(g).forEach((n) => {
    const par = PARENT[n];
    const pv = PIVOT[n];
    if (par) {
      const pp = PIVOT[par];
      g[n].position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
      g[par].add(g[n]);
    } else {
      g[n].position.set(pv[0], pv[1], pv[2]);
      root.add(g[n]);
    }
    g[n].userData.base = g[n].position.clone();
  });

  const face = { ey: 14, my: 10, ez: 3, mz: 5 };
  const eyes: Record<string, THREE.InstancedMesh> = {};
  const mouth: Record<string, THREE.InstancedMesh> = {};
  const fx: Record<string, THREE.InstancedMesh> = {};
  (['neutral', 'happy', 'surprised', 'angry', 'sad', 'sleepy', 'wink', 'blink'] as Expr[]).forEach((e) => {
    eyes[e] = plateMesh(eyesFor(e, face.ey), face.ez);
    g.head.add(eyes[e]);
    if (e !== 'blink') {
      mouth[e] = plateMesh(mouthFor(e, face.my), face.mz);
      g.head.add(mouth[e]);
      const extra = fxFor(e, face.ey, face.my);
      if (extra.length) {
        fx[e] = plateMesh(extra, 3);
        g.head.add(fx[e]);
      }
    }
  });

  const rider: Rider = { root, g, eyes, mouth, fx, expr: 'happy' };
  setRiderExpr(rider, 'happy');
  applyDrivePose(rider, 0, 0);
  return rider;
}

export function setRiderExpr(rider: Rider, expr: Expr) {
  if (rider.eyes[rider.expr]) rider.eyes[rider.expr].visible = false;
  if (rider.mouth[rider.expr]) rider.mouth[rider.expr].visible = false;
  if (rider.fx[rider.expr]) rider.fx[rider.expr].visible = false;
  rider.eyes.blink.visible = false;
  rider.expr = expr;
  rider.eyes[expr].visible = true;
  if (rider.mouth[expr]) rider.mouth[expr].visible = true;
  if (rider.fx[expr]) rider.fx[expr].visible = true;
}

export function applyDrivePose(rider: Rider, steer: number, bounce: number) {
  const g = rider.g;
  const seatDrop = -0.9;
  g.legL.rotation.x = -1.52;
  g.legR.rotation.x = -1.52;
  g.legL.position.y = g.legL.userData.base.y + seatDrop;
  g.legR.position.y = g.legR.userData.base.y + seatDrop;
  g.armL.rotation.x = -1.08 + steer * 0.18;
  g.armR.rotation.x = -1.08 - steer * 0.18;
  g.armL.rotation.z = 0.52;
  g.armR.rotation.z = -0.52;
  g.body.position.y = g.body.userData.base.y + seatDrop + bounce;
  g.body.rotation.z = steer * 0.1;
  g.head.rotation.x = -0.04;
  g.head.rotation.z = -0.08;
}
