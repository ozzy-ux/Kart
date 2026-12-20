import * as THREE from 'three';
import { CHARACTERS, CHARACTER_BY_ID, type CharacterId } from '../data/characters';
import type { Settings } from '../data/save';
import { TRACK_BY_ID, type TrackId } from '../track/defs';
import { buildTrackWorld, type TrackWorld } from '../track/build';
import { gridPose, sampleAt } from '../track/spline';
import { buildKart, type KartRig } from '../voxel/kart';
import { applyDrivePose, buildRider, setRiderExpr, tickRiderFace, type Rider } from '../voxel/rig';
import { aiCommand } from './ai';
import { createAudio, type GameAudio } from './audio';
import { createRaceCamera } from './camera';
import { createInput } from './input';
import { giveItem, stepHazards, useItem, type Hazard } from './items';
import { createParticles } from './particles';
import { collideRacers, constrainRacer, createRacer, rescueRacer, stepRacer } from './physics';
import { POINTS, type HudSnapshot, type RaceConfig, type RaceResultRow, type RacerState } from './types';

type Vehicle = {
  root: THREE.Group;
  kart: KartRig;
  rider: Rider;
};

type EngineEvents = {
  onHud: (hud: HudSnapshot) => void;
  onFinish: (rows: RaceResultRow[]) => void;
};

function isSoftwareGl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function emptyHud(): HudSnapshot {
  return {
    speed: 0,
    lap: 1,
    laps: 3,
    place: 1,
    racers: 1,
    time: 0,
    lapTime: 0,
    bestLap: 0,
    item: null,
    itemCount: 0,
    itemRoll: 0,
    driftCharge: 0,
    boost: 0,
    wrongWay: false,
    countdown: 0,
    finished: false,
    surface: 'road',
    offRoad: false,
    positions: [],
    minimap: [],
    trackPath: [],
    message: '',
  };
}

export function createEngine(host: HTMLElement, events: EngineEvents) {
  const software = isSoftwareGl();
  const shadows = !software;
  const renderer = new THREE.WebGLRenderer({ antialias: !software, powerPreference: 'high-performance' });
  renderer.setPixelRatio(software ? 1 : Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1, 0.5, 2200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x7ea36a, 0.9);
  const sun = new THREE.DirectionalLight(0xfff4dc, 0.85);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 380 });
  sun.shadow.bias = -0.0006;
  scene.add(hemi, sun, sun.target);

  const input = createInput();
  const audio = createAudio();
  const chase = createRaceCamera(camera);
  const particles = createParticles(scene);

  let world: TrackWorld | null = null;
  let vehicles: Vehicle[] = [];
  let racers: RacerState[] = [];
  let hazards: Hazard[] = [];
  let hazardMeshes = new Map<number, THREE.Mesh>();
  let itemLive: boolean[] = [];
  let itemRespawn: number[] = [];
  let mode: 'attract' | 'race' | 'results' = 'attract';
  let config: RaceConfig | null = null;
  let settings: Settings = { difficulty: 'normal', music: 0.55, sfx: 0.8, cameraShake: true };
  let paused = false;
  let countdown = 0;
  let raceTime = 0;
  let attractTime = 0;
  let finishedSent = false;
  let lastCount = 4;
  let live = false;
  let jumpedStart = false;
  let hudAt = 0;
  let last = performance.now();
  let raf = 0;
  let alive = true;
  let preview: Vehicle | null = null;

  const resize = () => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  window.addEventListener('resize', resize);

  const clearWorld = () => {
    if (world) {
      scene.remove(world.group);
      world.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
      world = null;
    }
    vehicles.forEach((v) => scene.remove(v.root));
    vehicles = [];
    racers = [];
    hazards = [];
    hazardMeshes.forEach((m) => scene.remove(m));
    hazardMeshes.clear();
    if (preview) {
      scene.remove(preview.root);
      preview = null;
    }
  };

  const applyTheme = (trackId: TrackId) => {
    const def = TRACK_BY_ID[trackId];
    scene.background = new THREE.Color(def.sky);
    scene.fog = new THREE.Fog(def.sky, def.fogNear, def.fogFar);
    hemi.color.setHex(def.hemiSky);
    hemi.groundColor.setHex(def.hemiGround);
    sun.color.setHex(def.sun);
  };

  const makeVehicle = (id: CharacterId, shadowsOn: boolean, seed: number): Vehicle => {
    const kart = buildKart(id, shadowsOn, seed);
    const rider = buildRider(id, shadowsOn, seed);
    const root = new THREE.Group();
    root.add(kart.group);
    root.add(rider.root);
    scene.add(root);
    return { root, kart, rider };
  };

  const loadAttract = (trackId: TrackId = 'zoo-park') => {
    clearWorld();
    applyTheme(trackId);
    world = buildTrackWorld(trackId, shadows);
    scene.add(world.group);
    mode = 'attract';
    audio.setMusic('menu');
    const start = sampleAt(world.spline, 20);
    chase.orbit(new THREE.Vector3(start.x, start.y, start.z), 0, 160, 70);
  };

  const showPreview = (id: CharacterId) => {
    if (preview) scene.remove(preview.root);
    preview = makeVehicle(id, shadows, 40);
    if (world) {
      const start = sampleAt(world.spline, 28);
      preview.root.position.set(start.x, start.y, start.z);
      preview.root.rotation.y = start.heading;
    }
  };

  const startRace = (next: RaceConfig) => {
    clearWorld();
    config = next;
    applyTheme(next.trackId);
    world = buildTrackWorld(next.trackId, shadows);
    scene.add(world.group);
    const field: CharacterId[] = [next.character];
    CHARACTERS.forEach((c) => {
      if (c.id !== next.character && field.length < (next.mode === 'tt' ? 1 : 8)) field.push(c.id);
    });
    field.forEach((id, i) => {
      const slot = next.mode === 'tt' ? 0 : i === 0 ? field.length - 1 : i - 1;
      const pose = gridPose(world!.spline, slot);
      racers.push(createRacer(i, id, i === 0, pose));
      vehicles.push(makeVehicle(id, shadows, 20 + i * 13));
    });
    rank();
    itemLive = world.itemMeshes.map(() => true);
    itemRespawn = world.itemMeshes.map(() => 0);
    hazards = [];
    countdown = 3.6;
    raceTime = 0;
    finishedSent = false;
    lastCount = 4;
    live = false;
    jumpedStart = false;
    paused = false;
    mode = 'race';
    audio.setMusic('race');
    chase.grid(racers[0], racers, 1);
  };

  const rank = () => {
    const sorted = [...racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach((r, i) => {
      r.place = i + 1;
    });
  };

  const hud = (): HudSnapshot => {
    if (!world || racers.length === 0) return emptyHud();
    const player = racers[0];
    return {
      speed: Math.abs(player.speed),
      lap: Math.min(player.lap, config?.laps ?? 3),
      laps: config?.laps ?? 3,
      place: player.place,
      racers: racers.length,
      time: raceTime,
      lapTime: raceTime - player.lapStart,
      bestLap: player.bestLap,
      item: player.item,
      itemCount: player.itemCount,
      itemRoll: player.itemRoll,
      driftCharge: player.driftCharge,
      boost: player.boost,
      wrongWay: player.wrongWay,
      countdown,
      finished: player.finished,
      surface: player.surface,
      offRoad: player.surface !== 'road',
      positions: racers
        .slice()
        .sort((a, b) => a.place - b.place)
        .map((r) => ({
          id: r.id,
          name: CHARACTER_BY_ID[r.character].name,
          place: r.place,
          finished: r.finished,
        })),
      minimap: racers.map((r) => ({
        x: r.x,
        z: r.z,
        player: r.isPlayer,
        color: CHARACTER_BY_ID[r.character].kart.c1,
      })),
      trackPath: world.spline.samples.filter((_, i) => i % 3 === 0).map((s) => ({ x: s.x, z: s.z })),
      message: player.finished ? 'Finish' : player.lap > 1 && raceTime - player.lapStart < 1600 ? `Lap ${player.lap}` : '',
    };
  };

  const syncHazards = () => {
    const live = new Set(hazards.map((h) => h.id));
    hazardMeshes.forEach((mesh, id) => {
      if (!live.has(id)) {
        scene.remove(mesh);
        hazardMeshes.delete(id);
      }
    });
    hazards.forEach((h) => {
      let mesh = hazardMeshes.get(h.id);
      if (!mesh) {
        const color = h.kind === 'banana' ? 0xffe14a : h.kind === 'red' ? 0xff3b4a : 0x3ee06a;
        const geo = h.kind === 'banana' ? new THREE.BoxGeometry(4.4, 1.6, 6.2) : new THREE.SphereGeometry(2.3, 10, 8);
        mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.28 }));
        scene.add(mesh);
        hazardMeshes.set(h.id, mesh);
      }
      mesh.position.set(h.x, h.y + 1.4, h.z);
      mesh.rotation.y = h.heading;
    });
  };

  const tickRace = (dt: number, now: number) => {
    if (!world || !config) return;
    const drive = input.sample();
    if (paused) return;

    if (countdown > 0) {
      countdown -= dt;
      if (drive.throttle > 0 && countdown > 0.12) jumpedStart = true;
      const n = Math.ceil(countdown);
      if (n !== lastCount && n >= 0 && n <= 3) {
        lastCount = n;
        audio.countdown(n);
      }
      world.startLights.forEach((light, i) => {
        const mat = light.material as THREE.MeshLambertMaterial;
        const lit = countdown <= 3 - i;
        mat.emissiveIntensity = lit ? 0.9 : 0.08;
        mat.color.setHex(lit ? 0xff3b4a : 0x4a1c1c);
      });
      rank();
      racers.forEach((r, i) => {
        const v = vehicles[i];
        v.root.position.set(r.x, r.y, r.z);
        v.root.rotation.y = r.heading;
        applyDrivePose(v.rider, 0, 0);
      });
      chase.grid(racers[0], racers, dt);
      return;
    }

    if (!live) {
      live = true;
      world.startLights.forEach((light) => {
        const mat = light.material as THREE.MeshLambertMaterial;
        mat.color.setHex(0x3ee06a);
        mat.emissive.setHex(0x3ee06a);
        mat.emissiveIntensity = 0.95;
      });
      if (!jumpedStart && drive.throttle > 0) {
        racers[0].boost = Math.max(racers[0].boost, 0.72);
        audio.boost();
      }
      chase.snap(racers[0], drive.lookBack);
    }

    if (drive.reset) {
      rescueRacer(racers[0], world.spline, raceTime);
      chase.snap(racers[0], drive.lookBack);
    }

    raceTime += dt * 1000;
    rank();
    racers.forEach((racer, i) => {
      if (racer.finished) {
        racer.speed *= 1 - 1.4 * dt;
        racer.x += Math.sin(racer.heading) * racer.speed * dt;
        racer.z += Math.cos(racer.heading) * racer.speed * dt;
        return;
      }
      const cmd = racer.isPlayer
        ? drive
        : aiCommand(racer, racers, world!.spline, config!.difficulty, now / 1000);
      if (racer.isPlayer && drive.item) {
        const used = useItem(racer, racers, hazards);
        if (used) {
          audio.boost();
          particles.burst(racer.x, racer.y + 4, racer.z, 0xffe14a, 10, 18);
        }
      } else if (!racer.isPlayer && cmd.item) {
        useItem(racer, racers, hazards);
      }
      stepRacer(racer, cmd, world!.spline, dt, raceTime);
      if (!racer.isPlayer && (racer.speed < 8 || racer.wrongWay)) racer.stuck += dt;
      else if (racer.isPlayer && racer.speed < 4 && racer.surface !== 'road') racer.stuck += dt;
      else racer.stuck = 0;
      if ((!racer.isPlayer && racer.stuck > 2.1) || (racer.isPlayer && racer.stuck > 3.6) || (!racer.isPlayer && racer.wrongWay && racer.stuck > 1.4)) {
        rescueRacer(racer, world!.spline, raceTime);
        racer.stuck = 0;
        if (racer.isPlayer) chase.snap(racer, drive.lookBack);
      }
      if (racer.lap > config!.laps && !racer.finished) {
        racer.finished = true;
        racer.finishTime = raceTime;
        racer.lap = config!.laps;
        if (racer.isPlayer) audio.finish();
      }
    });
    collideRacers(racers);
    racers.forEach((racer) => {
      if (!racer.finished) constrainRacer(racer, world!.spline, raceTime);
    });
    stepHazards(hazards, racers, dt);

    world.itemMeshes.forEach((mesh, i) => {
      if (!itemLive[i]) {
        itemRespawn[i] -= dt;
        mesh.visible = false;
        if (itemRespawn[i] <= 0) itemLive[i] = true;
        return;
      }
      mesh.visible = true;
      mesh.rotation.y += dt * 1.8;
      if (mesh.userData.baseY === undefined) mesh.userData.baseY = mesh.position.y;
      mesh.position.y = mesh.userData.baseY + Math.sin(now / 240 + i) * 0.6;
      racers.forEach((r) => {
        if (r.item || r.itemRoll > 0) return;
        if (Math.hypot(r.x - mesh.position.x, r.z - mesh.position.z) < 8) {
          itemLive[i] = false;
          itemRespawn[i] = 3.2;
          if (config!.mode !== 'tt') giveItem(r, racers.length);
          if (r.isPlayer) audio.pickup();
        }
      });
    });

    world.boostMeshes.forEach((pad) => {
      racers.forEach((r) => {
        if (Math.hypot(r.x - pad.position.x, r.z - pad.position.z) < 12) {
          r.boost = Math.max(r.boost, 0.7);
          if (r.isPlayer) particles.burst(r.x, r.y + 2, r.z, 0xff9a1f, 4, 10);
        }
      });
    });

    racers.forEach((r, i) => {
      const v = vehicles[i];
      v.root.position.set(r.x, r.y, r.z);
      v.root.rotation.y = r.heading;
      v.root.rotation.z = -r.steer * Math.min(Math.abs(r.speed) / 90, 1) * 0.1;
      v.root.rotation.x = r.air ? -0.08 : r.speed > 0 ? -Math.min(r.speed / 500, 0.05) : 0.02;
      v.root.scale.setScalar(r.shrink > 0 ? 0.7 : 1);
      v.kart.spin.forEach((wheel) => {
        wheel.rotation.x = r.wheelSpin;
      });
      v.kart.steer.forEach((wheel) => {
        wheel.rotation.y = r.steer;
      });
      v.kart.swi.rotation.z = -r.steer * 2.2;
      applyDrivePose(v.rider, r.steer, Math.sin(now / 90) * Math.min(Math.abs(r.speed) / 80, 1) * 0.08);
      if (r.spin > 0) setRiderExpr(v.rider, 'surprised');
      else if (r.boost > 0 || r.star > 0) setRiderExpr(v.rider, 'happy');
      else if (r.place === 1) setRiderExpr(v.rider, 'wink');
      else setRiderExpr(v.rider, 'neutral');
      tickRiderFace(v.rider, dt);
      if (r.drift !== 0 && r.surface === 'road') {
        particles.burst(r.x - Math.sin(r.heading) * 8, r.y + 1.2, r.z - Math.cos(r.heading) * 8, r.driftCharge > 1.05 ? 0xff9a1f : 0x7fd1ff, 1, 6);
      }
    });

    const player = racers[0];
    sun.position.set(player.x - 70, player.y + 130, player.z + 40);
    sun.target.position.set(player.x, player.y, player.z + 20);
    const shake = settings.cameraShake && (player.spin > 0 || player.boost > 0) ? 0.35 : 0;
    if (player.spin > 0) chase.snap(player, drive.lookBack);
    chase.update(player, dt, drive.lookBack, shake, camera.aspect);
    syncHazards();
    audio.tick(dt, player.speed, player.drift !== 0, true);

    if (player.finished && !finishedSent) {
      const still = racers.filter((r) => !r.finished);
      if (still.length === 0 || raceTime - player.finishTime > 12000) {
        still.forEach((r) => {
          r.finished = true;
          r.finishTime = raceTime + (8 - r.place) * 400;
        });
        rank();
        finishedSent = true;
        mode = 'results';
        const rows: RaceResultRow[] = racers
          .slice()
          .sort((a, b) => a.place - b.place)
          .map((r) => ({
            id: r.id,
            character: r.character,
            name: CHARACTER_BY_ID[r.character].name,
            place: r.place,
            time: r.finishTime,
            bestLap: r.bestLap,
            points: POINTS[r.place - 1] ?? 0,
            isPlayer: r.isPlayer,
          }));
        events.onFinish(rows);
      }
    }
  };

  const tickAttract = (dt: number, now: number) => {
    attractTime += dt;
    if (!world) return;
    if (preview) {
      preview.root.rotation.y += dt * 0.55;
      applyDrivePose(preview.rider, Math.sin(attractTime) * 0.3, Math.sin(attractTime * 3) * 0.05);
      const portrait = camera.aspect < 0.9;
      chase.orbit(
        preview.root.position.clone().add(new THREE.Vector3(0, 8, 0)),
        attractTime,
        portrait ? 72 : 70,
        portrait ? 24 : 26,
        portrait ? 0 : 8,
        portrait ? 26 : 0,
      );
    } else {
      const start = sampleAt(world.spline, 20 + attractTime * 18);
      chase.orbit(new THREE.Vector3(start.x, start.y + 6, start.z), attractTime, 150, 62);
    }
    world.itemMeshes.forEach((mesh, i) => {
      mesh.rotation.y += dt * 1.4;
      mesh.position.y += Math.sin(now / 240 + i) * 0.01;
    });
    audio.tick(dt, 0, false, false);
    void rescueRacer;
  };

  let acc = 0;
  const tick = (now: number) => {
    if (!alive) return;
    const frame = Math.min((now - last) / 1000, 0.25);
    last = now;
    acc += frame;
    const step = 1 / 60;
    let steps = 0;
    while (acc >= step && steps < 8) {
      particles.tick(step);
      if (mode === 'race') tickRace(step, now);
      else tickAttract(step, now);
      acc -= step;
      steps += 1;
    }
    if (steps === 0) {
      if (mode === 'race') tickRace(0.0001, now);
      else tickAttract(0.0001, now);
    }
    renderer.render(scene, camera);
    if (now - hudAt > 70) {
      hudAt = now;
      events.onHud(mode === 'race' || mode === 'results' ? hud() : emptyHud());
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  loadAttract();

  return {
    audio,
    unlock: () => audio.unlock(),
    setSettings(next: Settings) {
      settings = next;
      audio.setSettings(next);
    },
    setTouch: input.setTouch,
    showAttract: loadAttract,
    showPreview,
    startRace,
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    isPaused: () => paused,
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      input.dispose();
      audio.dispose();
      particles.dispose();
      clearWorld();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export type GameEngine = ReturnType<typeof createEngine>;
