import * as THREE from 'three';
import { hash } from '../voxel/hash';
import { ROAD_HALF, TRACK, sampleAt } from './circuit';

const RAINBOW = [0xff3b4a, 0xff9a1f, 0xffe14a, 0x3ee06a, 0x3aa7ff, 0x5b62ff, 0xc45cff];
const BANDS = RAINBOW.length;

function addRainbowRoad(scene: THREE.Scene) {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const count = TRACK.length;
  const bandWidth = (ROAD_HALF * 2) / BANDS;

  for (let i = 0; i <= count; i++) {
    const sample = TRACK[i % count];
    for (let b = 0; b < BANDS; b++) {
      const left = -ROAD_HALF + b * bandWidth;
      const right = left + bandWidth;
      const color = new THREE.Color(RAINBOW[b]);
      positions.push(sample.x + sample.nx * left, 0.08, sample.z + sample.nz * left);
      positions.push(sample.x + sample.nx * right, 0.08, sample.z + sample.nz * right);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    if (i < count) {
      for (let b = 0; b < BANDS; b++) {
        const a = i * BANDS * 2 + b * 2;
        const next = a + BANDS * 2;
        indices.push(a, next, a + 1, a + 1, next, next + 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const road = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x221133, emissiveIntensity: 0.18 }),
  );
  scene.add(road);

  const underPos: number[] = [];
  const underIdx: number[] = [];
  const underHalf = ROAD_HALF + 2.4;
  for (let i = 0; i <= count; i++) {
    const sample = TRACK[i % count];
    underPos.push(sample.x - sample.nx * underHalf, -1.6, sample.z - sample.nz * underHalf);
    underPos.push(sample.x + sample.nx * underHalf, -1.6, sample.z + sample.nz * underHalf);
    if (i < count) {
      const a = i * 2;
      underIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(underPos, 3));
  underGeo.setIndex(underIdx);
  underGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(underGeo, new THREE.MeshLambertMaterial({ color: 0x1a1030 })));
}

function addGlowEdge(scene: THREE.Scene, side: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const count = TRACK.length;
  const inner = ROAD_HALF;
  const outer = ROAD_HALF + 2.2;
  for (let i = 0; i <= count; i++) {
    const sample = TRACK[i % count];
    const a = side < 0 ? -outer : inner;
    const b = side < 0 ? -inner : outer;
    positions.push(sample.x + sample.nx * a, 0.16, sample.z + sample.nz * a);
    positions.push(sample.x + sample.nx * b, 0.16, sample.z + sample.nz * b);
    if (i < count) {
      const v = i * 2;
      indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  scene.add(
    new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xb8f4ff, emissiveIntensity: 0.85 }),
    ),
  );
}

function addStars(scene: THREE.Scene) {
  const starGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const stars = new THREE.InstancedMesh(starGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 420);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 420; i++) {
    const yaw = hash(i, 1, 2) * Math.PI * 2;
    const pitch = hash(i, 3, 4) * Math.PI - Math.PI / 2;
    const radius = 520 + hash(i, 5, 6) * 380;
    const x = Math.cos(pitch) * Math.cos(yaw) * radius;
    const y = 80 + Math.abs(Math.sin(pitch)) * radius * 0.7;
    const z = Math.cos(pitch) * Math.sin(yaw) * radius;
    const s = 0.6 + hash(i, 7, 8) * 1.8;
    m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    stars.setMatrixAt(i, m);
  }
  scene.add(stars);

  const sparkGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
  const sparks = new THREE.InstancedMesh(
    sparkGeo,
    new THREE.MeshBasicMaterial({ color: 0xfff1a8 }),
    80,
  );
  for (let i = 0; i < 80; i++) {
    const sample = TRACK[Math.floor(hash(i, 9, 1) * TRACK.length)];
    const side = hash(i, 2, 5) > 0.5 ? 1 : -1;
    const lateral = ROAD_HALF + 18 + hash(i, 4, 6) * 70;
    const y = 10 + hash(i, 8, 3) * 36;
    m.makeTranslation(sample.x + sample.nx * side * lateral, y, sample.z + sample.nz * side * lateral);
    sparks.setMatrixAt(i, m);
  }
  scene.add(sparks);
}

export function buildZooPark(scene: THREE.Scene, shadows: boolean) {
  const voidFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshLambertMaterial({ color: 0x070414 }),
  );
  voidFloor.rotation.x = -Math.PI / 2;
  voidFloor.position.y = -28;
  scene.add(voidFloor);

  addRainbowRoad(scene);
  addGlowEdge(scene, -1);
  addGlowEdge(scene, 1);
  addStars(scene);

  const start = sampleAt(0);
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_HALF * 2 - 1, 0.12, 2.8),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35 }),
  );
  line.position.set(start.x, 0.18, start.z);
  line.rotation.y = start.heading;
  scene.add(line);

  const railMat = new THREE.MeshLambertMaterial({
    color: 0xf4fbff,
    emissive: 0x7ad7ff,
    emissiveIntensity: 0.55,
  });
  for (let i = 0; i < TRACK.length; i += 4) {
    const sample = TRACK[i];
    const next = TRACK[(i + 4) % TRACK.length];
    for (const side of [-1, 1]) {
      const lateral = ROAD_HALF + 3.4;
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.4, 1.1), railMat);
      post.position.set(sample.x + sample.nx * side * lateral, 2.7, sample.z + sample.nz * side * lateral);
      post.castShadow = shadows;
      scene.add(post);
      const x1 = sample.x + sample.nx * side * lateral;
      const z1 = sample.z + sample.nz * side * lateral;
      const x2 = next.x + next.nx * side * lateral;
      const z2 = next.z + next.nz * side * lateral;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, Math.hypot(dx, dz)), railMat);
      rail.position.set((x1 + x2) / 2, 4.1, (z1 + z2) / 2);
      rail.rotation.y = Math.atan2(dx, dz);
      scene.add(rail);
    }
  }
}
