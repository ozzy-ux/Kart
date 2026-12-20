import * as THREE from 'three';

type Particle = {
  mesh: THREE.Mesh;
  life: number;
  vx: number;
  vy: number;
  vz: number;
};

export function createParticles(scene: THREE.Scene) {
  const pool: Particle[] = [];
  const geo = new THREE.BoxGeometry(1.1, 1.1, 1.1);

  const spawn = (x: number, y: number, z: number, color: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(x, y, z);
      scene.add(mesh);
      pool.push({
        mesh,
        life: 0.35 + Math.random() * 0.3,
        vx: (Math.random() - 0.5) * spread,
        vy: 6 + Math.random() * 10,
        vz: (Math.random() - 0.5) * spread,
      });
    }
  };

  return {
    burst: spawn,
    tick(dt: number) {
      for (let i = pool.length - 1; i >= 0; i--) {
        const p = pool[i];
        p.life -= dt;
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(p.life * 2, 0.05));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          pool.splice(i, 1);
        }
      }
    },
    dispose() {
      pool.forEach((p) => {
        scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      });
      pool.length = 0;
    },
  };
}
