import * as THREE from 'three';
import type { KartState } from './physics';

export function createChaseCamera(camera: THREE.PerspectiveCamera) {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  return {
    snap(state: KartState) {
      place(state, desired, desiredLook);
      pos.copy(desired);
      look.copy(desiredLook);
      camera.position.copy(pos);
      camera.lookAt(look);
    },
    update(state: KartState, dt: number) {
      place(state, desired, desiredLook);
      const follow = 1 - Math.exp(-5.4 * dt);
      const aim = 1 - Math.exp(-7.2 * dt);
      pos.lerp(desired, follow);
      look.lerp(desiredLook, aim);
      camera.position.copy(pos);
      camera.lookAt(look);
      const speedT = Math.min(Math.abs(state.speed) / 118, 1);
      camera.fov = 52 + speedT * 8;
      camera.updateProjectionMatrix();
    },
  };
}

function place(state: KartState, pos: THREE.Vector3, look: THREE.Vector3) {
  const back = 62 + Math.min(Math.abs(state.speed) * 0.1, 12);
  const height = 38;
  pos.set(
    state.x - Math.sin(state.heading) * back,
    height,
    state.z - Math.cos(state.heading) * back,
  );
  look.set(
    state.x + Math.sin(state.heading) * 34,
    4.5,
    state.z + Math.cos(state.heading) * 34,
  );
}
