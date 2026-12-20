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
import {
  KERB_WIDTH,
  ROAD_HALF,
  SHOULDER,
  TRACK,
  TRACK_LENGTH,
  sampleAt,
} from './circuit';

function addClosedStrip(scene: THREE.Scene, halfWidth: number, y: number, colorA: number, colorB: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);
  const count = TRACK.length;

  for (let i = 0; i <= count; i++) {
    const sample = TRACK[i % count];
    const left = i % 2 === 0 ? cA : cB;
    const right = i % 2 === 0 ? cB : cA;
    positions.push(sample.x - sample.nx * halfWidth, y, sample.z - sample.nz * halfWidth);
    positions.push(sample.x + sample.nx * halfWidth, y, sample.z + sample.nz * halfWidth);
    colors.push(left.r, left.g, left.b, right.r, right.g, right.b);
    if (i < count) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function voxelTree(shadows: boolean) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 2.2), new THREE.MeshLambertMaterial({ color: 0x7a4a2e }));
  trunk.position.y = 4;
  trunk.castShadow = shadows;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(9, 8, 9), new THREE.MeshLambertMaterial({ color: 0x3f9a45 }));
  crown.position.y = 11;
  crown.castShadow = shadows;
  const top = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshLambertMaterial({ color: 0x57b85a }));
  top.position.y = 16.5;
  top.castShadow = shadows;
  g.add(trunk, crown, top);
  return g;
}

function fencePost(shadows: boolean) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), new THREE.MeshLambertMaterial({ color: 0xc9a36a }));
  post.position.y = 2.6;
  post.castShadow = shadows;
  return post;
}

function addBox(
  scene: THREE.Scene,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  shadows: boolean,
  ry = 0,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function buildZooPark(scene: THREE.Scene, shadows: boolean) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: GRASS }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  ground.receiveShadow = true;
  scene.add(ground);

  addClosedStrip(scene, ROAD_HALF + KERB_WIDTH + SHOULDER, 0.01, DIRT, 0xb89464);
  addClosedStrip(scene, ROAD_HALF + KERB_WIDTH, 0.03, KERB_RED, KERB_CREAM);
  addClosedStrip(scene, ROAD_HALF, 0.06, ASPHALT, ASPHALT_DARK);

  const dashGeo = new THREE.BoxGeometry(1.15, 0.08, 5.4);
  const dashes = new THREE.InstancedMesh(dashGeo, new THREE.MeshLambertMaterial({ color: LANE }), Math.floor(TRACK_LENGTH / 14));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let dashIndex = 0;
  for (let s = 10; s < TRACK_LENGTH - 4 && dashIndex < dashes.count; s += 14) {
    const sample = sampleAt(s);
    q.setFromAxisAngle(up, sample.heading);
    m.compose(new THREE.Vector3(sample.x, 0.12, sample.z), q, new THREE.Vector3(1, 1, 1));
    dashes.setMatrixAt(dashIndex++, m);
  }
  dashes.count = dashIndex;
  scene.add(dashes);

  const start = sampleAt(0);
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2 - 2, 0.1, 2.6),
    new THREE.MeshLambertMaterial({ color: 0xf7f1de }),
  );
  line.position.set(start.x, 0.13, start.z);
  line.rotation.y = start.heading;
  scene.add(line);

  const finish = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2 - 2, 0.1, 1.1),
    new THREE.MeshLambertMaterial({ color: 0x1b2233 }),
  );
  finish.position.set(start.x + start.tx * 1.8, 0.14, start.z + start.tz * 1.8);
  finish.rotation.y = start.heading;
  scene.add(finish);

  const pondEdge = new THREE.Mesh(new THREE.CylinderGeometry(78, 78, 0.22, 20), new THREE.MeshLambertMaterial({ color: 0xc2b48a }));
  pondEdge.position.set(-150, 0.02, 40);
  scene.add(pondEdge);
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 0.4, 20), new THREE.MeshLambertMaterial({ color: 0x4aa3c7 }));
  pond.position.set(-150, 0.1, 40);
  pond.receiveShadow = true;
  scene.add(pond);

  const booth = sampleAt(8);
  addBox(scene, 16, 12, 12, 0xf0d7a2, booth.x - booth.nx * 58, 6, booth.z - booth.nz * 58, shadows, booth.heading);
  addBox(scene, 18, 2.2, 14, 0xd64545, booth.x - booth.nx * 58, 13.2, booth.z - booth.nz * 58, shadows, booth.heading);

  const stand = sampleAt(TRACK_LENGTH * 0.28);
  addBox(scene, 18, 10, 12, 0xfff4e6, stand.x + stand.nx * 60, 5, stand.z + stand.nz * 60, shadows, stand.heading);
  addBox(scene, 20, 2, 14, 0xff9f1c, stand.x + stand.nx * 60, 11, stand.z + stand.nz * 60, shadows, stand.heading);

  const statueA = sampleAt(TRACK_LENGTH * 0.52);
  addBox(scene, 8, 10, 8, 0xf2a93b, statueA.x - statueA.nx * 62, 5, statueA.z - statueA.nz * 62, shadows);
  addBox(scene, 10, 3, 10, 0xc9d4e2, statueA.x - statueA.nx * 62, 1.5, statueA.z - statueA.nz * 62, shadows);

  const statueB = sampleAt(TRACK_LENGTH * 0.74);
  addBox(scene, 8, 10, 8, 0x8c7cf0, statueB.x + statueB.nx * 62, 5, statueB.z + statueB.nz * 62, shadows);
  addBox(scene, 10, 3, 10, 0xc9d4e2, statueB.x + statueB.nx * 62, 1.5, statueB.z + statueB.nz * 62, shadows);

  const treeProto = voxelTree(shadows);
  for (let i = 0; i < TRACK.length; i += 7) {
    const sample = TRACK[i];
    for (const side of [-1, 1]) {
      if (hash(i, side, 3) < 0.3) continue;
      const tree = treeProto.clone();
      const lateral = ROAD_HALF + KERB_WIDTH + SHOULDER + 24 + hash(i, side, 8) * 18;
      tree.position.set(sample.x + sample.nx * side * lateral, 0, sample.z + sample.nz * side * lateral);
      tree.scale.setScalar(0.85 + hash(i, side, 5) * 0.4);
      scene.add(tree);
    }
  }

  for (let i = 0; i < 18; i++) {
    const tree = treeProto.clone();
    const ang = (i / 18) * Math.PI * 2;
    tree.position.set(-150 + Math.cos(ang) * 112, 0, 40 + Math.sin(ang) * 96);
    tree.scale.setScalar(0.8 + hash(i, 4, 2) * 0.35);
    scene.add(tree);
  }

  const railMat = new THREE.MeshLambertMaterial({ color: 0xd7b07a });
  for (let i = 0; i < TRACK.length; i += 4) {
    const sample = TRACK[i];
    const next = TRACK[(i + 4) % TRACK.length];
    for (const side of [-1, 1]) {
      const lateral = ROAD_HALF + KERB_WIDTH + SHOULDER + 3.4;
      const post = fencePost(shadows);
      post.position.set(sample.x + sample.nx * side * lateral, 0, sample.z + sample.nz * side * lateral);
      scene.add(post);
      const x1 = sample.x + sample.nx * side * lateral;
      const z1 = sample.z + sample.nz * side * lateral;
      const x2 = next.x + next.nx * side * lateral;
      const z2 = next.z + next.nz * side * lateral;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, Math.hypot(dx, dz)), railMat);
      rail.position.set((x1 + x2) / 2, 3.5, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(dx, dz);
      rail.castShadow = shadows;
      scene.add(rail);
    }
  }

  const grassPatch = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.4, 0.18, 3.4),
    new THREE.MeshLambertMaterial({ color: GRASS_DARK }),
    90,
  );
  for (let i = 0; i < 90; i++) {
    const sample = TRACK[Math.floor(hash(i, 1, 9) * TRACK.length)];
    const side = hash(i, 2, 4) > 0.5 ? 1 : -1;
    const lateral = ROAD_HALF + KERB_WIDTH + 16 + hash(i, 3, 7) * 36;
    m.makeTranslation(sample.x + sample.nx * side * lateral, 0.06, sample.z + sample.nz * side * lateral);
    grassPatch.setMatrixAt(i, m);
  }
  scene.add(grassPatch);
}
