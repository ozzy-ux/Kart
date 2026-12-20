import * as THREE from 'three';
import type { RacerState } from './types';

export function createRaceCamera(camera: THREE.PerspectiveCamera) {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  return {
    snap(racer: RacerState, lookBack = false) {
      place(racer, desired, desiredLook, lookBack);
      pos.copy(desired);
      look.copy(desiredLook);
      camera.position.copy(pos);
      camera.lookAt(look);
    },
    update(racer: RacerState, dt: number, lookBack: boolean, shake: number, aspect = 1.6) {
      place(racer, desired, desiredLook, lookBack, aspect);
      const follow = 1 - Math.exp(-6.2 * dt);
      const aim = 1 - Math.exp(-8.0 * dt);
      pos.lerp(desired, follow);
      pos.y += (desired.y - pos.y) * (1 - Math.exp(-12 * dt));
      look.lerp(desiredLook, aim);
      const dx = pos.x - racer.x;
      const dz = pos.z - racer.z;
      const dist = Math.hypot(dx, dz);
      const minDist = aspect < 0.9 ? 48 : 38;
      if (dist < minDist) {
        const push = minDist / Math.max(dist, 0.001);
        pos.x = racer.x + dx * push;
        pos.z = racer.z + dz * push;
      }
      camera.position.copy(pos);
      camera.position.y = Math.max(camera.position.y, racer.y + 18);
      if (shake > 0) {
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake * 0.6;
      }
      camera.lookAt(look);
      const speedT = Math.min(Math.abs(racer.speed) / 140, 1);
      camera.fov = 56 + speedT * 9 + (racer.boost > 0 ? 4 : 0);
      camera.updateProjectionMatrix();
    },
    grid(focus: RacerState, pack: RacerState[], dt: number) {
      const cx = pack.reduce((s, r) => s + r.x, 0) / pack.length;
      const cz = pack.reduce((s, r) => s + r.z, 0) / pack.length;
      const cy = pack.reduce((s, r) => s + r.y, 0) / pack.length;
      desired.set(
        cx - Math.sin(focus.heading) * 118 - Math.cos(focus.heading) * 18,
        cy + 88,
        cz - Math.cos(focus.heading) * 118 + Math.sin(focus.heading) * 18,
      );
      desiredLook.set(
        cx + Math.sin(focus.heading) * 8,
        cy + 4,
        cz + Math.cos(focus.heading) * 8,
      );
      const follow = 1 - Math.exp(-4.5 * dt);
      pos.lerp(desired, follow);
      look.lerp(desiredLook, follow);
      camera.position.copy(pos);
      camera.lookAt(look);
      camera.fov = 52;
      camera.updateProjectionMatrix();
    },
    orbit(target: THREE.Vector3, time: number, radius: number, height: number, shift = 0, lift = 0) {
      const yaw = time * 0.18;
      camera.position.set(target.x + Math.sin(yaw) * radius, target.y + height, target.z + Math.cos(yaw) * radius);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      camera.lookAt(target.x - rx * shift, target.y + 8 - lift, target.z - rz * shift);
      camera.fov = 50;
      camera.updateProjectionMatrix();
    },
  };
}

function place(racer: RacerState, pos: THREE.Vector3, look: THREE.Vector3, lookBack: boolean, aspect = 1.6) {
  const dir = lookBack ? -1 : 1;
  const portrait = aspect < 0.9;
  const back = (portrait ? 68 : 54) + Math.min(Math.abs(racer.speed) * 0.07, 12);
  const height = (portrait ? 42 : 32) + Math.min(Math.abs(racer.speed) * 0.03, 6);
  pos.set(
    racer.x - Math.sin(racer.heading) * back * dir,
    racer.y + height,
    racer.z - Math.cos(racer.heading) * back * dir,
  );
  look.set(
    racer.x + Math.sin(racer.heading) * 38 * dir,
    racer.y + 7,
    racer.z + Math.cos(racer.heading) * 38 * dir,
  );
}
