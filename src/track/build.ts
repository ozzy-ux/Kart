import * as THREE from 'three';
import { hash } from '../voxel/hash';
import { TRACK_BY_ID, getSpline, type TrackDef, type TrackId } from './defs';
import { sampleAt, type BuiltSpline } from './spline';

const RAINBOW = [0xff3b4a, 0xff9a1f, 0xffe14a, 0x3ee06a, 0x3aa7ff, 0x5b62ff, 0xc45cff];

export type TrackWorld = {
  group: THREE.Group;
  def: TrackDef;
  spline: BuiltSpline;
  itemMeshes: THREE.Object3D[];
  boostMeshes: THREE.Object3D[];
  startLights: THREE.Mesh[];
};

function clearOfTrack(spline: BuiltSpline, x: number, z: number, radius: number) {
  for (let i = 0; i < spline.samples.length; i += 2) {
    const sample = spline.samples[i];
    if (Math.hypot(x - sample.x, z - sample.z) < sample.width + spline.kerb + spline.shoulder + radius) return false;
  }
  return true;
}

function hideInstance(m: THREE.Matrix4) {
  m.makeScale(0, 0, 0);
}

function besideTrack(spline: BuiltSpline, index: number, side: number, extra: number, radius: number) {
  const sample = spline.samples[index % spline.samples.length];
  for (let k = 0; k < 10; k++) {
    const lateral = sample.width + spline.kerb + spline.shoulder + extra + k * 8;
    const x = sample.x + sample.nx * side * lateral;
    const z = sample.z + sample.nz * side * lateral;
    if (clearOfTrack(spline, x, z, radius)) return { sample, x, z };
  }
  return null;
}

function openGround(spline: BuiltSpline, minClear: number) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  spline.samples.forEach((s) => {
    minX = Math.min(minX, s.x);
    maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z);
    maxZ = Math.max(maxZ, s.z);
  });
  let best = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, clear: 0 };
  for (let x = minX; x <= maxX; x += 18) {
    for (let z = minZ; z <= maxZ; z += 18) {
      let nearest = Infinity;
      for (let i = 0; i < spline.samples.length; i += 2) {
        nearest = Math.min(nearest, Math.hypot(x - spline.samples[i].x, z - spline.samples[i].z));
      }
      if (nearest > best.clear) best = { x, z, clear: nearest };
    }
  }
  if (best.clear < minClear) return null;
  return best;
}

function ribbon(
  spline: BuiltSpline,
  inner: (s: ReturnType<typeof sampleAt>) => number,
  outer: (s: ReturnType<typeof sampleAt>) => number,
  yOff: number,
  colorFn: (i: number, side: number) => THREE.Color,
) {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const count = spline.samples.length;
  for (let i = 0; i <= count; i++) {
    const sample = spline.samples[i % count];
    const a = inner(sample);
    const b = outer(sample);
    const c0 = colorFn(i, 0);
    const c1 = colorFn(i, 1);
    positions.push(sample.x + sample.nx * a, sample.y + yOff, sample.z + sample.nz * a);
    positions.push(sample.x + sample.nx * b, sample.y + yOff, sample.z + sample.nz * b);
    colors.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
    if (i < count) {
      const v = i * 2;
      indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addRoad(group: THREE.Group, def: TrackDef, spline: BuiltSpline) {
  if (def.theme === 'sky') {
    const bands = RAINBOW.length;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const count = spline.samples.length;
    for (let i = 0; i <= count; i++) {
      const sample = spline.samples[i % count];
      const bandWidth = (sample.width * 2) / bands;
      for (let b = 0; b < bands; b++) {
        const left = -sample.width + b * bandWidth;
        const right = left + bandWidth;
        const color = new THREE.Color(RAINBOW[b]);
        positions.push(sample.x + sample.nx * left, sample.y + 0.08, sample.z + sample.nz * left);
        positions.push(sample.x + sample.nx * right, sample.y + 0.08, sample.z + sample.nz * right);
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
      }
      if (i < count) {
        for (let b = 0; b < bands; b++) {
          const a = i * bands * 2 + b * 2;
          const next = a + bands * 2;
          indices.push(a, next, a + 1, a + 1, next, next + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x221133, emissiveIntensity: 0.2 })));

    const under = ribbon(
      spline,
      (s) => -(s.width + 2.6),
      (s) => s.width + 2.6,
      -1.8,
      () => new THREE.Color(0x1a1030),
    );
    group.add(new THREE.Mesh(under, new THREE.MeshLambertMaterial({ color: 0x1a1030 })));
    return;
  }

  const road = ribbon(
    spline,
    (s) => -s.width,
    (s) => s.width,
    0.06,
    (i) => new THREE.Color(i % 10 < 5 ? def.road : def.roadAlt),
  );
  const mesh = new THREE.Mesh(road, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  group.add(mesh);

  const stripe = ribbon(
    spline,
    () => -0.7,
    () => 0.7,
    0.1,
    (i) => new THREE.Color(i % 8 < 4 ? 0xf3ead2 : def.road),
  );
  group.add(new THREE.Mesh(stripe, new THREE.MeshLambertMaterial({ vertexColors: true })));

  for (const side of [-1, 1]) {
    const edge = ribbon(
      spline,
      (s) => side * (s.width - 1.5),
      (s) => side * (s.width - 0.35),
      0.11,
      () => new THREE.Color(0xf4efe4),
    );
    group.add(new THREE.Mesh(edge, new THREE.MeshLambertMaterial({ vertexColors: true })));
  }
}

function addKerbs(group: THREE.Group, def: TrackDef, spline: BuiltSpline) {
  for (const side of [-1, 1]) {
    const geo = ribbon(
      spline,
      (s) => side * s.width,
      (s) => side * (s.width + spline.kerb),
      0.12,
      (i) => new THREE.Color(Math.floor(i / 3) % 2 === 0 ? def.kerbA : def.kerbB),
    );
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        emissive: def.theme === 'sky' ? 0xb8f4ff : 0x000000,
        emissiveIntensity: def.theme === 'sky' ? 0.7 : 0,
      }),
    );
    group.add(mesh);
  }
}

function addShoulder(group: THREE.Group, def: TrackDef, spline: BuiltSpline) {
  if (def.theme === 'sky') return;
  for (const side of [-1, 1]) {
    const geo = ribbon(
      spline,
      (s) => side * (s.width + spline.kerb),
      (s) => side * (s.width + spline.kerb + spline.shoulder),
      0.02,
      () => new THREE.Color(def.offroad),
    );
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

function addWalls(group: THREE.Group, def: TrackDef, spline: BuiltSpline, shadows: boolean) {
  if (!def.walls) return;
  const mat = new THREE.MeshLambertMaterial({
    color: def.theme === 'sky' ? 0xf4fbff : 0xd9c7a4,
    emissive: def.theme === 'sky' ? 0x7ad7ff : 0x000000,
    emissiveIntensity: def.theme === 'sky' ? 0.45 : 0,
  });
  const count = spline.samples.length;
  const posts = Math.ceil(count / 3) * 2;
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 6.2, 1.2), mat, posts);
  const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, posts);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let n = 0;
  for (let i = 0; i < count; i += 3) {
    const sample = spline.samples[i];
    const next = spline.samples[(i + 3) % count];
    for (const side of [-1, 1]) {
      const lateral = sample.width + spline.kerb + 12;
      m.makeTranslation(sample.x + sample.nx * side * lateral, sample.y + 3.1, sample.z + sample.nz * side * lateral);
      postMesh.setMatrixAt(n, m);
      const x1 = sample.x + sample.nx * side * lateral;
      const z1 = sample.z + sample.nz * side * lateral;
      const x2 = next.x + next.nx * side * lateral;
      const z2 = next.z + next.nz * side * lateral;
      const dx = x2 - x1;
      const dz = z2 - z1;
      e.set(0, Math.atan2(dx, dz), 0);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3((x1 + x2) / 2, (sample.y + next.y) / 2 + 4.4, (z1 + z2) / 2),
        q,
        new THREE.Vector3(0.6, 0.7, Math.hypot(dx, dz) + 0.4),
      );
      railMesh.setMatrixAt(n, m);
      n += 1;
    }
  }
  postMesh.castShadow = shadows;
  railMesh.castShadow = shadows;
  group.add(postMesh, railMesh);
}

function addStart(group: THREE.Group, spline: BuiltSpline, shadows: boolean) {
  const start = sampleAt(spline, 0);
  const squares = 10;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < squares; i++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry((start.width * 2 - 2) / squares, 0.18, 1.7),
        new THREE.MeshLambertMaterial({ color: (i + row) % 2 === 0 ? 0xf7f4ee : 0x1b1f28 }),
      );
      const lateral = -start.width + 1 + ((i + 0.5) * (start.width * 2 - 2)) / squares;
      tile.position.set(
        start.x + start.nx * lateral + Math.sin(start.heading) * (row - 0.5) * 1.7,
        start.y + 0.18,
        start.z + start.nz * lateral + Math.cos(start.heading) * (row - 0.5) * 1.7,
      );
      tile.rotation.y = start.heading;
      group.add(tile);
    }
  }

  const poleMat = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
  const bannerMat = new THREE.MeshLambertMaterial({ color: 0xd64545 });
  for (const side of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(1.6, 42, 1.6), poleMat);
    pole.position.set(start.x + start.nx * side * (start.width + 6), start.y + 21, start.z + start.nz * side * (start.width + 6));
    pole.castShadow = shadows;
    group.add(pole);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(start.width * 2 + 14, 4.2, 1.2), bannerMat);
  banner.position.set(start.x, start.y + 40, start.z);
  banner.rotation.y = start.heading;
  group.add(banner);

  const lights: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.2, 1.4),
      new THREE.MeshLambertMaterial({ color: 0x4a1c1c, emissive: 0xff3b4a, emissiveIntensity: 0.08 }),
    );
    const lateral = (i - 1) * 6;
    light.position.set(start.x + start.nx * lateral, start.y + 34.4, start.z + start.nz * lateral);
    light.rotation.y = start.heading;
    group.add(light);
    lights.push(light);
  }
  return lights;
}

function addBoosts(group: THREE.Group, def: TrackDef, spline: BuiltSpline) {
  const meshes: THREE.Object3D[] = [];
  const mat = new THREE.MeshLambertMaterial({ color: 0xff9a1f, emissive: 0xff7a1a, emissiveIntensity: 0.55 });
  def.boostS.forEach((t, idx) => {
    const sample = sampleAt(spline, t * spline.length);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(sample.width * 1.15, 0.2, 10), mat);
    pad.position.set(sample.x, sample.y + 0.16, sample.z);
    pad.rotation.y = sample.heading;
    pad.userData.boost = idx;
    group.add(pad);
    meshes.push(pad);
  });
  return meshes;
}

function addItemBoxes(group: THREE.Group, def: TrackDef, spline: BuiltSpline) {
  const meshes: THREE.Object3D[] = [];
  const mat = new THREE.MeshLambertMaterial({
    color: 0xffe14a,
    emissive: 0xffc14a,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.92,
  });
  const mark = document.createElement('canvas');
  mark.width = 64;
  mark.height = 64;
  const ctx = mark.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffe14a';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#1b120c';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 32, 36);
  }
  const tex = new THREE.CanvasTexture(mark);
  tex.colorSpace = THREE.SRGBColorSpace;
  def.itemS.forEach((t, row) => {
    const sample = sampleAt(spline, t * spline.length);
    [-0.32, 0, 0.32].forEach((lat, k) => {
      const boxMat = mat.clone();
      boxMat.map = tex;
      const box = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.2, 5.2), boxMat);
      const lateral = lat * sample.width;
      box.position.set(sample.x + sample.nx * lateral, sample.y + 5.4, sample.z + sample.nz * lateral);
      box.userData.item = { row, k, s: sample.s, lateral };
      group.add(box);
      meshes.push(box);
    });
  });
  return meshes;
}

function instanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  count: number,
  place: (i: number, m: THREE.Matrix4, c: THREE.Color) => void,
  shadows: boolean,
) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    m.identity();
    place(i, m, c);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c);
  }
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  void q;
  return mesh;
}

function addParkScenery(group: THREE.Group, spline: BuiltSpline, shadows: boolean) {
  const trunkGeo = new THREE.BoxGeometry(2.2, 10, 2.2);
  const leafGeo = new THREE.BoxGeometry(9, 8, 9);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const trees = 90;
  const treeSpot = (i: number) => {
    const index = Math.floor(hash(i, 1, 2) * spline.samples.length);
    const side = hash(i, 3, 4) > 0.5 ? 1 : -1;
    return besideTrack(spline, index, side, 12 + hash(i, 5, 6) * 36, 8);
  };
  group.add(
    instanced(trunkGeo, trunkMat, trees, (i, m, c) => {
      const spot = treeSpot(i);
      if (!spot) {
        hideInstance(m);
        return;
      }
      m.makeTranslation(spot.x, spot.sample.y + 5, spot.z);
      c.setHex(0x6b4226);
    }, shadows),
  );
  group.add(
    instanced(leafGeo, leafMat, trees, (i, m, c) => {
      const spot = treeSpot(i);
      if (!spot) {
        hideInstance(m);
        return;
      }
      const s = 0.8 + hash(i, 7, 8) * 0.6;
      m.compose(new THREE.Vector3(spot.x, spot.sample.y + 12, spot.z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      c.setHex(hash(i, 9, 1) > 0.5 ? 0x3f9a45 : 0x2f7d38);
    }, shadows),
  );

  const start = sampleAt(spline, 8);
  const standSpot = besideTrack(spline, 2, -1, 28, 16);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(70, 16, 18), new THREE.MeshLambertMaterial({ color: 0xe8edf5 }));
  if (standSpot) stand.position.set(standSpot.x, standSpot.sample.y + 8, standSpot.z);
  else stand.position.set(start.x - start.nx * (start.width + 52), start.y + 8, start.z - start.nz * (start.width + 52));
  stand.rotation.y = start.heading;
  stand.castShadow = shadows;
  group.add(stand);

  const pond = openGround(spline, 86);
  if (pond) {
    const radius = Math.min(62, pond.clear - 18);
    const lake = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshLambertMaterial({ color: 0x4aa3d8, transparent: true, opacity: 0.9 }),
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(pond.x, 0.35, pond.z);
    group.add(lake);
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 6, 24),
      new THREE.MeshLambertMaterial({ color: 0xd8c48a }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(pond.x, 0.28, pond.z);
    group.add(rim);
  }

  const flowerGeo = new THREE.BoxGeometry(2.2, 1.4, 2.2);
  group.add(
    instanced(flowerGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 48, (i, m, c) => {
      const index = Math.floor(hash(i, 14, 2) * spline.samples.length);
      const side = hash(i, 15, 3) > 0.5 ? 1 : -1;
      const spot = besideTrack(spline, index, side, 8 + hash(i, 16, 4) * 10, 3);
      if (!spot) {
        hideInstance(m);
        return;
      }
      m.compose(new THREE.Vector3(spot.x, spot.sample.y + 0.5, spot.z), new THREE.Quaternion(), new THREE.Vector3(0.55, 0.45, 0.55));
      c.setHex(hash(i, 17, 5) > 0.5 ? 0xff6b9a : 0xf4f0e4);
    }, shadows),
  );
}

function addHarborScenery(group: THREE.Group, spline: BuiltSpline, shadows: boolean) {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, 2200),
    new THREE.MeshLambertMaterial({ color: 0x3d8fb0 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.4;
  group.add(water);

  const crateGeo = new THREE.BoxGeometry(8, 8, 8);
  const crateMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  group.add(
    instanced(crateGeo, crateMat, 70, (i, m, c) => {
      const index = Math.floor(hash(i, 2, 3) * spline.samples.length);
      const side = hash(i, 4, 5) > 0.5 ? 1 : -1;
      const spot = besideTrack(spline, index, side, 10 + hash(i, 6, 7) * 16, 7);
      if (!spot) {
        hideInstance(m);
        return;
      }
      m.makeTranslation(spot.x, spot.sample.y + 4, spot.z);
      c.setHex(hash(i, 8, 1) > 0.5 ? 0xc9843a : 0x8a5a32);
    }, shadows),
  );

  for (let i = 0; i < 8; i++) {
    const index = Math.floor((i / 8) * spline.samples.length);
    const side = i % 2 === 0 ? 1 : -1;
    const spot = besideTrack(spline, index, side, 28, 18);
    if (!spot) continue;
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(28, 18 + (i % 3) * 6, 22),
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0xd9c3a0 : 0xb7c3d1 }),
    );
    house.position.set(spot.x, spot.sample.y + 10, spot.z);
    house.castShadow = shadows;
    group.add(house);
  }

  const craneSpot = besideTrack(spline, 40, 1, 36, 10);
  if (craneSpot) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(3, 42, 3), new THREE.MeshLambertMaterial({ color: 0xd64545 }));
    mast.position.set(craneSpot.x, craneSpot.sample.y + 21, craneSpot.z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 2.2), new THREE.MeshLambertMaterial({ color: 0xf0c14a }));
    arm.position.set(craneSpot.x + 10, craneSpot.sample.y + 40, craneSpot.z);
    group.add(mast, arm);
  }
}

function addCanyonScenery(group: THREE.Group, spline: BuiltSpline, shadows: boolean) {
  const rockGeo = new THREE.BoxGeometry(10, 16, 10);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  group.add(
    instanced(rockGeo, rockMat, 80, (i, m, c) => {
      const index = Math.floor(hash(i, 3, 1) * spline.samples.length);
      const side = hash(i, 4, 2) > 0.5 ? 1 : -1;
      const spot = besideTrack(spline, index, side, 10 + hash(i, 5, 8) * 32, 10);
      if (!spot) {
        hideInstance(m);
        return;
      }
      const h = 0.7 + hash(i, 6, 2) * 1.4;
      m.compose(
        new THREE.Vector3(spot.x, spot.sample.y + 8 * h, spot.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash(i, 7, 3) * 2, 0)),
        new THREE.Vector3(0.8 + hash(i, 1, 9), h, 0.8 + hash(i, 2, 8)),
      );
      c.setHex(hash(i, 9, 4) > 0.5 ? 0xa56b45 : 0x8a5436);
    }, shadows),
  );

  const cactusGeo = new THREE.BoxGeometry(2.4, 12, 2.4);
  group.add(
    instanced(cactusGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), 36, (i, m, c) => {
      const index = Math.floor(hash(i, 11, 2) * spline.samples.length);
      const side = hash(i, 12, 3) > 0.5 ? 1 : -1;
      const spot = besideTrack(spline, index, side, 14 + hash(i, 13, 4) * 20, 5);
      if (!spot) {
        hideInstance(m);
        return;
      }
      m.makeTranslation(spot.x, spot.sample.y + 6, spot.z);
      c.setHex(0x3f8f4a);
    }, shadows),
  );

  const arch = sampleAt(spline, spline.length * 0.46);
  const left = besideTrack(spline, Math.floor(spline.samples.length * 0.46), -1, 8, 6);
  const right = besideTrack(spline, Math.floor(spline.samples.length * 0.46), 1, 8, 6);
  if (left && right) {
    const mat = new THREE.MeshLambertMaterial({ color: 0x8a5436 });
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(8, 28, 8), mat);
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(8, 28, 8), mat);
    pillarL.position.set(left.x, arch.y + 14, left.z);
    pillarR.position.set(right.x, arch.y + 14, right.z);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(right.x - left.x, right.z - left.z) + 8, 5, 8), mat);
    lintel.position.set((left.x + right.x) / 2, arch.y + 28, (left.z + right.z) / 2);
    lintel.rotation.y = Math.atan2(right.x - left.x, right.z - left.z);
    group.add(pillarL, pillarR, lintel);
  }
}

function addSkyScenery(group: THREE.Group, spline: BuiltSpline) {
  const starGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  const stars = new THREE.InstancedMesh(starGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), 480);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 480; i++) {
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
  group.add(stars);

  const planet = new THREE.Mesh(new THREE.SphereGeometry(48, 18, 18), new THREE.MeshLambertMaterial({ color: 0x6d5bd0 }));
  planet.position.set(-420, 180, -260);
  group.add(planet);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(22, 14, 14), new THREE.MeshLambertMaterial({ color: 0xf0e6c8 }));
  moon.position.set(380, 210, 300);
  group.add(moon);

  for (let i = 0; i < 7; i++) {
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(28 + (i % 3) * 8, 8, 22 + (i % 2) * 10),
      new THREE.MeshLambertMaterial({ color: i % 2 ? 0x3d2a68 : 0x2a4a78 }),
    );
    const yaw = (i / 7) * Math.PI * 2;
    island.position.set(Math.cos(yaw) * 460, 8 + (i % 3) * 16, Math.sin(yaw) * 460);
    group.add(island);
  }

  let crossA = spline.samples[0];
  let crossB = spline.samples[0];
  let best = Infinity;
  for (let i = 0; i < spline.samples.length; i++) {
    for (let j = i + 24; j < spline.samples.length; j++) {
      const wrap = Math.min(j - i, spline.samples.length - (j - i));
      if (wrap < 24) continue;
      const d = Math.hypot(spline.samples[i].x - spline.samples[j].x, spline.samples[i].z - spline.samples[j].z);
      const dy = Math.abs(spline.samples[i].y - spline.samples[j].y);
      if (d < 18 && dy > 18 && d < best) {
        best = d;
        crossA = spline.samples[i].y > spline.samples[j].y ? spline.samples[i] : spline.samples[j];
        crossB = spline.samples[i].y > spline.samples[j].y ? spline.samples[j] : spline.samples[i];
      }
    }
  }
  if (best < 18) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xd8f6ff, emissive: 0x7ad7ff, emissiveIntensity: 0.25 });
    for (const side of [-1, 1]) {
      const top = crossA.y - 3;
      const bottom = Math.max(crossB.y + 30, top - 16);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, Math.max(8, top - bottom), 2.2), mat);
      pillar.position.set(
        crossA.x + crossA.nx * side * (crossA.width + 22),
        (top + bottom) / 2,
        crossA.z + crossA.nz * side * (crossA.width + 22),
      );
      group.add(pillar);
    }
  }
}

export function buildTrackWorld(id: TrackId, shadows: boolean): TrackWorld {
  const def = TRACK_BY_ID[id];
  const spline = getSpline(id);
  const group = new THREE.Group();

  if (def.theme !== 'sky' && def.theme !== 'harbor') {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), new THREE.MeshLambertMaterial({ color: def.ground }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = def.theme === 'canyon' ? -1.2 : -0.4;
    ground.receiveShadow = true;
    group.add(ground);
  } else if (def.theme === 'sky') {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), new THREE.MeshLambertMaterial({ color: def.ground }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -40;
    group.add(floor);
  }

  addRoad(group, def, spline);
  addKerbs(group, def, spline);
  addShoulder(group, def, spline);
  addWalls(group, def, spline, shadows);
  const startLights = addStart(group, spline, shadows);
  const boostMeshes = addBoosts(group, def, spline);
  const itemMeshes = addItemBoxes(group, def, spline);

  if (def.theme === 'park') addParkScenery(group, spline, shadows);
  if (def.theme === 'harbor') addHarborScenery(group, spline, shadows);
  if (def.theme === 'canyon') addCanyonScenery(group, spline, shadows);
  if (def.theme === 'sky') addSkyScenery(group, spline);

  return { group, def, spline, itemMeshes, boostMeshes, startLights };
}
