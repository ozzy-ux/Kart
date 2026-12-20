import * as THREE from 'three';
import { CHARACTER_BY_ID, type CharacterId } from '../data/characters';
import { hash } from './hash';

const cube = new THREE.BoxGeometry(1, 1, 1);
const voxelMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const M4 = new THREE.Matrix4();
const COL = new THREE.Color();

const carShared = {
  tireGeo: new THREE.CylinderGeometry(2.5, 2.5, 2.0, 10),
  treadGeo: new THREE.BoxGeometry(1.9, 0.26, 0.55),
  rimGeo: new THREE.CylinderGeometry(1.38, 1.38, 2.04, 8),
  spokeGeo: new THREE.BoxGeometry(2.08, 0.42, 2.25),
  hubGeo: new THREE.CylinderGeometry(0.55, 0.55, 2.1, 6),
  axleGeo: new THREE.CylinderGeometry(0.32, 0.32, 16.4, 6),
  colGeo: new THREE.CylinderGeometry(0.36, 0.42, 2.65, 6),
  swSegGeo: new THREE.BoxGeometry(0.52, 0.58, 0.5),
  swSpokeGeo: new THREE.BoxGeometry(0.38, 1.38, 0.34),
  swHubGeo: new THREE.BoxGeometry(0.84, 0.84, 0.54),
  glassGeo: new THREE.BoxGeometry(11.4, 2.1, 0.24),
  framePostGeo: new THREE.BoxGeometry(0.55, 2.25, 0.46),
  frameBarGeo: new THREE.BoxGeometry(12.2, 0.32, 0.42),
  headGeo: new THREE.BoxGeometry(2.1, 1.05, 0.26),
  blinkGeo: new THREE.BoxGeometry(0.85, 0.75, 0.26),
  tailGeo: new THREE.BoxGeometry(2.2, 0.9, 0.26),
  bezelGeo: new THREE.BoxGeometry(3.35, 1.35, 0.28),
  exhaustGeo: new THREE.CylinderGeometry(0.46, 0.52, 1.65, 8),
  exhaustHoleGeo: new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8),
  gaugeGeo: new THREE.BoxGeometry(1.1, 0.65, 0.18),
  tireMat: new THREE.MeshLambertMaterial({ color: 0x1c212c }),
  treadMat: new THREE.MeshLambertMaterial({ color: 0x131720 }),
  rimMat: new THREE.MeshLambertMaterial({ color: 0xdce3ee }),
  metalMat: new THREE.MeshLambertMaterial({ color: 0x8c96a8 }),
  darkMat: new THREE.MeshLambertMaterial({ color: 0x232938 }),
  glassMat: new THREE.MeshLambertMaterial({ color: 0x7fd1ff, transparent: true, opacity: 0.42, depthWrite: false }),
  headMat: new THREE.MeshBasicMaterial({ color: 0xfff5a8 }),
  blinkMat: new THREE.MeshBasicMaterial({ color: 0xffa62b }),
  tailMat: new THREE.MeshBasicMaterial({ color: 0xff3344 }),
  gaugeGMat: new THREE.MeshBasicMaterial({ color: 0x5ce67a }),
  gaugeAMat: new THREE.MeshBasicMaterial({ color: 0xffd166 }),
};

export type KartRig = {
  group: THREE.Group;
  spin: THREE.Group[];
  steer: THREE.Group[];
  swi: THREE.Group;
};

function partMesh(cells: Map<string, number>, seed: number, shadows: boolean) {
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
  const mesh = new THREE.InstancedMesh(cube, voxelMat, Math.max(list.length, 1));
  list.forEach(([x, y, z, c], j) => {
    M4.makeTranslation(x + 0.5, y + 0.5, z + 0.5);
    mesh.setMatrixAt(j, M4);
    COL.setHex(c).multiplyScalar(0.93 + hash(x + seed, y, z) * 0.1);
    mesh.setColorAt(j, COL);
  });
  mesh.count = list.length;
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function buildKart(id: CharacterId, shadows: boolean, seed = 19): KartRig {
  const cfg = CHARACTER_BY_ID[id].kart;
  const { c1, c2, c3, openBack } = cfg;
  const STEEL = 0xcfd6e2;
  const CHASSIS = 0x282f3e;
  const DASH = 0x222836;
  const GRILLE = 0x1b202c;
  const SHADOW_PAD = 0x1d222d;
  const car = new THREE.Group();

  const cells = new Map<string, number>();
  const put = (x: number, y: number, z: number, c: number) => cells.set(`${x},${y},${z}`, c);
  const F = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, c);
  };
  const E = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) cells.delete(`${x},${y},${z}`);
  };

  F(-7, 6, 1, 1, -10, 11, CHASSIS);
  F(-7, 6, 1, 1, 12, 12, STEEL);
  F(-7, 6, 1, 1, -11, -11, STEEL);
  F(-7, -7, 2, 3, -2, 4, c1);
  F(6, 6, 2, 3, -2, 4, c1);
  F(-7, -7, 3, 3, -2, 4, c2);
  F(6, 6, 3, 3, -2, 4, c2);
  F(-7, -7, 2, 3, 10, 11, c1);
  F(6, 6, 2, 3, 10, 11, c1);
  F(-7, -7, 2, 3, -10, -9, c1);
  F(6, 6, 2, 3, -10, -9, c1);
  F(-7, -7, 4, 4, -10, -9, c2);
  F(6, 6, 4, 4, -10, -9, c2);
  F(-6, 5, 2, 3, 6, 11, c1);
  F(-5, 4, 4, 4, 6, 9, c1);
  F(-1, 0, 4, 4, 6, 9, c2);
  F(-1, 0, 3, 3, 10, 11, c2);
  F(-2, 1, 2, 2, 11, 11, GRILLE);
  F(-6, 5, 2, 4, 5, 5, DASH);
  F(-6, -6, 4, 4, 4, 4, c1);
  F(5, 5, 4, 4, 4, 4, c1);
  F(-4, 3, 2, 2, -2, 2, c3);
  put(-2, 2, 4, STEEL);
  put(1, 2, 4, STEEL);
  if (openBack) {
    F(-5, -5, 3, 3, -3, -2, c3);
    F(4, 4, 3, 3, -3, -2, c3);
  } else {
    F(-5, -4, 3, 4, -3, -2, c3);
    F(3, 4, 3, 4, -3, -2, c3);
    F(-5, -5, 5, 5, -3, -3, c2);
    F(4, 4, 5, 5, -3, -3, c2);
  }
  F(-6, 5, 2, 2, -10, -3, c1);
  F(-5, -4, 2, 2, -8, -6, SHADOW_PAD);
  F(3, 4, 2, 2, -8, -6, SHADOW_PAD);
  F(-6, -4, 3, 3, -10, -9, c1);
  F(3, 5, 3, 3, -10, -9, c1);
  F(-1, 0, 2, 2, -10, -9, c2);
  E(-1, 0, 1, 1, 12, 12);
  F(-1, 0, 1, 1, 12, 12, CHASSIS);

  car.add(partMesh(cells, seed, shadows));

  const mk = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    p: THREE.Object3D = car,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    const glow = mat === carShared.glassMat || mat === carShared.headMat || mat === carShared.tailMat;
    mesh.castShadow = shadows && !glow;
    mesh.receiveShadow = mat !== carShared.glassMat;
    p.add(mesh);
    return mesh;
  };

  mk(carShared.gaugeGeo, carShared.gaugeGMat, -2.4, 4.25, 4.93);
  mk(carShared.gaugeGeo, carShared.gaugeAMat, 2.4, 4.25, 4.93);

  [-4.2, 4.2].forEach((x) => {
    mk(carShared.bezelGeo, carShared.darkMat, x, 3.1, 11.98);
    mk(carShared.headGeo, carShared.headMat, x + (x < 0 ? -0.45 : 0.45), 3.1, 12.06);
    mk(carShared.blinkGeo, carShared.blinkMat, x + (x < 0 ? 1.05 : -1.05), 3.1, 12.06);
    mk(carShared.tailGeo, carShared.tailMat, x + (x < 0 ? -0.3 : 0.3), 3.5, -10.06);
  });

  [-4.8, 4.8].forEach((x) => {
    mk(carShared.exhaustGeo, carShared.metalMat, x, 2.05, -11.2, car, Math.PI / 2 - 0.14);
    mk(carShared.exhaustHoleGeo, carShared.darkMat, x, 2.16, -11.98, car, Math.PI / 2 - 0.14);
  });

  const ws = new THREE.Group();
  ws.position.set(0, 5.0, 6.2);
  ws.rotation.x = -0.52;
  car.add(ws);
  mk(carShared.glassGeo, carShared.glassMat, 0, 1.0, 0, ws);
  mk(carShared.framePostGeo, carShared.darkMat, -5.85, 1.0, 0, ws);
  mk(carShared.framePostGeo, carShared.darkMat, 5.85, 1.0, 0, ws);
  mk(carShared.frameBarGeo, carShared.darkMat, 0, 2.05, 0, ws);

  mk(carShared.colGeo, carShared.darkMat, 0, 5.55, 4.65, car, 0.88);
  const swo = new THREE.Group();
  swo.position.set(0, 6.55, 3.85);
  swo.rotation.x = -0.58;
  car.add(swo);
  const swi = new THREE.Group();
  swo.add(swi);
  const rimAccentMat = new THREE.MeshLambertMaterial({ color: c2 });
  const R = 1.78;
  const SEG = 12;
  for (let k = 0; k < SEG; k++) {
    const ang = (k / SEG) * Math.PI * 2;
    mk(carShared.swSegGeo, k === 3 ? rimAccentMat : carShared.darkMat, Math.cos(ang) * R, Math.sin(ang) * R, 0, swi, 0, 0, ang);
  }
  mk(carShared.swHubGeo, carShared.metalMat, 0, 0, 0, swi);
  mk(carShared.swSpokeGeo, carShared.darkMat, 0, -0.82, 0, swi);
  mk(carShared.swSpokeGeo, carShared.darkMat, -0.82, 0.08, 0, swi, 0, 0, -1.47);
  mk(carShared.swSpokeGeo, carShared.darkMat, 0.82, 0.08, 0, swi, 0, 0, 1.47);

  mk(carShared.axleGeo, carShared.darkMat, 0, 2.5, -5.5, car, 0, 0, Math.PI / 2);
  mk(carShared.axleGeo, carShared.darkMat, 0, 2.5, 7.5, car, 0, 0, Math.PI / 2);

  const spin: THREE.Group[] = [];
  const steer: THREE.Group[] = [];
  (
    [
      [-8.1, -5.5],
      [8.1, -5.5],
      [-8.1, 7.5],
      [8.1, 7.5],
    ] as [number, number][]
  ).forEach(([x, z]) => {
    const st = new THREE.Group();
    st.position.set(x, 2.5, z);
    const sp = new THREE.Group();
    st.add(sp);
    mk(carShared.tireGeo, carShared.tireMat, 0, 0, 0, sp, 0, 0, Math.PI / 2);
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      mk(carShared.treadGeo, carShared.treadMat, 0, Math.sin(ang) * 2.42, Math.cos(ang) * 2.42, sp, -ang);
    }
    mk(carShared.rimGeo, carShared.rimMat, 0, 0, 0, sp, 0, 0, Math.PI / 2);
    mk(carShared.spokeGeo, carShared.darkMat, 0, 0, 0, sp);
    mk(carShared.spokeGeo, carShared.darkMat, 0, 0, 0, sp, Math.PI / 2);
    mk(carShared.hubGeo, rimAccentMat, 0, 0, 0, sp, 0, 0, Math.PI / 2);
    car.add(st);
    spin.push(sp);
    if (z > 0) steer.push(st);
  });

  return { group: car, spin, steer, swi };
}

export function buildFoxKart(shadows: boolean): KartRig {
  return buildKart('fox', shadows);
}
