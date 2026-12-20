import * as THREE from 'three';
import {
  ASPHALT,
  ASPHALT_DARK,
  DIRT,
  GRASS,
  GRASS_DARK,
  KERB_CREAM,
  KERB_RED,
  LANE,
} from '../voxel/colors';
import { hash } from '../voxel/hash';

export const ROAD_START = -30;
export const ROAD_END = 980;
export const ROAD_HALF = 34;
export const KERB_WIDTH = 3.2;
export const SHOULDER = 10;
export const SPAWN_Z = 28;

export function roadCenterX(z: number): number {
  return 26 * Math.sin(z / 210) + 10 * Math.sin(z / 92);
}

export function roadSlope(z: number): number {
  return (26 / 210) * Math.cos(z / 210) + (10 / 92) * Math.cos(z / 92);
}

export function roadHeading(z: number): number {
  return Math.atan2(roadSlope(z), 1);
}

export function offsetFromRoad(x: number, z: number): number {
  return x - roadCenterX(z);
}

export type Surface = 'asphalt' | 'kerb' | 'grass';

export function surfaceAt(x: number, z: number): Surface {
  const d = Math.abs(offsetFromRoad(x, z));
  if (d <= ROAD_HALF) return 'asphalt';
  if (d <= ROAD_HALF + KERB_WIDTH) return 'kerb';
  return 'grass';
}

function addStrip(
  scene: THREE.Scene,
  halfWidth: number,
  y: number,
  colorA: number,
  colorB: number,
  z0: number,
  z1: number,
  receiveShadow: boolean,
) {
  const step = 4;
  const rows = Math.ceil((z1 - z0) / step);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);

  for (let i = 0; i <= rows; i++) {
    const z = z0 + ((z1 - z0) * i) / rows;
    const cx = roadCenterX(z);
    const slope = roadSlope(z);
    const len = Math.hypot(slope, 1);
    const nx = 1 / len;
    const nz = -slope / len;
    const left = new THREE.Color().copy(i % 2 === 0 ? cA : cB);
    const right = new THREE.Color().copy(i % 2 === 0 ? cB : cA);
    positions.push(cx - nx * halfWidth, y, z - nz * halfWidth);
    positions.push(cx + nx * halfWidth, y, z + nz * halfWidth);
    colors.push(left.r, left.g, left.b, right.r, right.g, right.b);
    if (i < rows) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.receiveShadow = receiveShadow;
  scene.add(mesh);
  return mesh;
}

function voxelTree(shadows: boolean) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 8, 2.2),
    new THREE.MeshLambertMaterial({ color: 0x7a4a2e }),
  );
  trunk.position.y = 4;
  trunk.castShadow = shadows;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(9, 8, 9),
    new THREE.MeshLambertMaterial({ color: 0x3f9a45 }),
  );
  crown.position.y = 11;
  crown.castShadow = shadows;
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(6, 4, 6),
    new THREE.MeshLambertMaterial({ color: 0x57b85a }),
  );
  top.position.y = 16.5;
  top.castShadow = shadows;
  g.add(trunk, crown, top);
  return g;
}

function fencePost(shadows: boolean) {
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 5.2, 1.1),
    new THREE.MeshLambertMaterial({ color: 0xc9a36a }),
  );
  post.position.y = 2.6;
  post.castShadow = shadows;
  return post;
}

export function buildRoadStrip(scene: THREE.Scene, shadows: boolean) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1600),
    new THREE.MeshLambertMaterial({ color: GRASS }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.04, (ROAD_START + ROAD_END) / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  addStrip(scene, ROAD_HALF + KERB_WIDTH + SHOULDER, 0.01, DIRT, 0xb89464, ROAD_START, ROAD_END, true);
  addStrip(scene, ROAD_HALF + KERB_WIDTH, 0.03, KERB_RED, KERB_CREAM, ROAD_START, ROAD_END, true);
  addStrip(scene, ROAD_HALF, 0.06, ASPHALT, ASPHALT_DARK, ROAD_START, ROAD_END, true);

  const dashGeo = new THREE.BoxGeometry(1.15, 0.08, 5.4);
  const dashMat = new THREE.MeshLambertMaterial({ color: LANE });
  const dashCount = Math.floor((ROAD_END - ROAD_START) / 14);
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < dashCount; i++) {
    const z = ROAD_START + 8 + i * 14;
    const heading = roadHeading(z);
    q.setFromAxisAngle(up, heading);
    m.compose(new THREE.Vector3(roadCenterX(z), 0.12, z), q, new THREE.Vector3(1, 1, 1));
    dashes.setMatrixAt(i, m);
  }
  dashes.receiveShadow = true;
  scene.add(dashes);

  const startZ = SPAWN_Z - 10;
  const start = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2 - 2, 0.1, 2.4),
    new THREE.MeshLambertMaterial({ color: 0xf7f1de }),
  );
  start.position.set(roadCenterX(startZ), 0.13, startZ);
  start.rotation.y = roadHeading(startZ);
  scene.add(start);

  const finishZ = ROAD_END - 24;
  const finish = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2 - 2, 0.1, 2.4),
    new THREE.MeshLambertMaterial({ color: 0x1b2233 }),
  );
  finish.position.set(roadCenterX(finishZ), 0.13, finishZ);
  finish.rotation.y = roadHeading(finishZ);
  scene.add(finish);

  const treeProto = voxelTree(shadows);
  for (let z = ROAD_START + 20; z < ROAD_END - 10; z += 28) {
    for (const side of [-1, 1]) {
      if (hash(Math.round(z), side, 3) < 0.28) continue;
      const tree = treeProto.clone();
      const lateral = ROAD_HALF + KERB_WIDTH + SHOULDER + 22 + hash(Math.round(z), side, 8) * 16;
      const x = roadCenterX(z) + side * lateral;
      tree.position.set(x, 0, z + (hash(Math.round(z), side, 2) - 0.5) * 8);
      const s = 0.85 + hash(Math.round(z), side, 5) * 0.4;
      tree.scale.setScalar(s);
      scene.add(tree);
    }
  }

  const railMat = new THREE.MeshLambertMaterial({ color: 0xd7b07a });
  for (let z = ROAD_START + 12; z < ROAD_END; z += 16) {
    for (const side of [-1, 1]) {
      const post = fencePost(shadows);
      const lateral = ROAD_HALF + KERB_WIDTH + SHOULDER + 3.4;
      post.position.set(roadCenterX(z) + side * lateral, 0, z);
      scene.add(post);
      if (z + 16 < ROAD_END) {
        const z2 = z + 16;
        const x1 = roadCenterX(z) + side * lateral;
        const x2 = roadCenterX(z2) + side * lateral;
        const dx = x2 - x1;
        const dz = z2 - z;
        const len = Math.hypot(dx, dz);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, len), railMat);
        rail.position.set((x1 + x2) / 2, 3.5, (z + z2) / 2);
        rail.rotation.y = Math.atan2(dx, dz);
        rail.castShadow = shadows;
        scene.add(rail);
      }
    }
  }

  const grassPatch = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.4, 0.18, 3.4),
    new THREE.MeshLambertMaterial({ color: GRASS_DARK }),
    80,
  );
  for (let i = 0; i < 80; i++) {
    const z = ROAD_START + hash(i, 1, 9) * (ROAD_END - ROAD_START);
    const side = hash(i, 2, 4) > 0.5 ? 1 : -1;
    const lateral = ROAD_HALF + KERB_WIDTH + 14 + hash(i, 3, 7) * 40;
    m.makeTranslation(roadCenterX(z) + side * lateral, 0.06, z);
    grassPatch.setMatrixAt(i, m);
  }
  scene.add(grassPatch);
}
