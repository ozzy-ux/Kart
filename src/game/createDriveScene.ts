import * as THREE from 'three';
import { SKY } from '../voxel/colors';
import { applyDrivePose, buildFoxRider } from '../voxel/rig';
import { buildFoxKart } from '../voxel/kart';
import { CHECKPOINT_COUNT, SPAWN_S } from '../track/circuit';
import { buildZooPark } from '../track/zooPark';
import { createChaseCamera } from './chaseCamera';
import { createInput } from './input';
import { createLapState, resetLap, updateLap } from './lap';
import { createKartState, resetKart, stepKart } from './physics';

export type HudState = {
  speed: number;
  surface: string;
  offRoad: boolean;
  checkpoint: number;
  checkpoints: number;
  lapComplete: boolean;
};

declare global {
  interface Window {
    __kartDebug?: {
      x: number;
      z: number;
      heading: number;
      speed: number;
      surface: string;
      checkpoint: number;
      lapComplete: boolean;
    };
  }
}

function isSoftwareGl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createDriveScene(host: HTMLElement, onHud: (hud: HudState) => void) {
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
  renderer.domElement.tabIndex = 0;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 380, 980);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 1400);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb7a991, 0.78));
  const sun = new THREE.DirectionalLight(0xfff9f0, 0.72);
  sun.position.set(-70, 130, 40);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 320 });
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  buildZooPark(scene, shadows);

  const kart = buildFoxKart(shadows);
  const rider = buildFoxRider(shadows);
  const vehicle = new THREE.Group();
  vehicle.add(kart.group);
  vehicle.add(rider.root);
  scene.add(vehicle);

  const state = createKartState();
  const lap = createLapState(SPAWN_S);
  const input = createInput();
  const chase = createChaseCamera(camera);
  chase.snap(state);

  const resize = () => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  let hudAt = 0;
  let raf = 0;
  let alive = true;

  const tick = (now: number) => {
    if (!alive) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const drive = input.sample();
    if (drive.reset) {
      resetKart(state);
      resetLap(lap, SPAWN_S);
      chase.snap(state);
    }
    stepKart(state, drive, dt);
    updateLap(lap, state.x, state.z);

    vehicle.position.set(state.x, 0, state.z);
    vehicle.rotation.y = state.heading;
    vehicle.rotation.z = -state.steer * Math.min(Math.abs(state.speed) / 90, 1) * 0.08;
    vehicle.rotation.x = state.speed > 0 ? -Math.min(state.speed / 400, 0.04) : 0.02;

    kart.spin.forEach((wheel) => {
      wheel.rotation.x = state.wheelSpin;
    });
    kart.steer.forEach((wheel) => {
      wheel.rotation.y = state.steer;
    });
    kart.swi.rotation.z = -state.steer * 2.2;
    applyDrivePose(rider, state.steer, Math.sin(now / 90) * Math.min(Math.abs(state.speed) / 80, 1) * 0.08);

    sun.position.set(state.x - 70, 130, state.z + 40);
    sun.target.position.set(state.x, 0, state.z + 20);
    chase.update(state, dt);
    renderer.render(scene, camera);

    if (now - hudAt > 80) {
      hudAt = now;
      onHud({
        speed: Math.abs(state.speed),
        surface: state.surface,
        offRoad: state.surface !== 'asphalt',
        checkpoint: lap.checkpoint,
        checkpoints: CHECKPOINT_COUNT,
        lapComplete: lap.complete,
      });
      window.__kartDebug = {
        x: state.x,
        z: state.z,
        heading: state.heading,
        speed: state.speed,
        surface: state.surface,
        checkpoint: lap.checkpoint,
        lapComplete: lap.complete,
      };
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  renderer.domElement.focus();

  return {
    setTouch: input.setTouch,
    reset() {
      resetKart(state);
      resetLap(lap, SPAWN_S);
      chase.snap(state);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      input.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
