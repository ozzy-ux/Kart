import { ROAD_HALF, queryTrack, spawnPose, type Surface } from '../track/circuit';

export type KartState = {
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  wheelSpin: number;
  surface: Surface;
};

const MAX_SPEED = 118;
const MAX_REVERSE = 28;
const ACCEL = 62;
const BRAKE = 90;
const COAST = 18;
const GRASS_MAX = 52;
const KERB_MAX = 96;

export function createKartState(): KartState {
  const spawn = spawnPose();
  return {
    x: spawn.x,
    z: spawn.z,
    heading: spawn.heading,
    speed: 0,
    steer: 0,
    wheelSpin: 0,
    surface: 'asphalt',
  };
}

export function resetKart(state: KartState) {
  const spawn = spawnPose();
  state.x = spawn.x;
  state.z = spawn.z;
  state.heading = spawn.heading;
  state.speed = 0;
  state.steer = 0;
  state.surface = 'asphalt';
}

export function stepKart(
  state: KartState,
  input: { throttle: number; brake: number; steer: number },
  dt: number,
) {
  const track = queryTrack(state.x, state.z);
  state.surface = track.surface;
  const maxSpeed = state.surface === 'grass' ? GRASS_MAX : state.surface === 'kerb' ? KERB_MAX : MAX_SPEED;
  const grip = state.surface === 'grass' ? 3.2 : state.surface === 'kerb' ? 7.5 : 10.5;

  const steerTarget = input.steer * (0.4 - Math.min(Math.abs(state.speed) / maxSpeed, 1) * 0.22);
  state.steer += (steerTarget - state.steer) * (1 - Math.exp(-6.5 * dt));

  if (input.throttle > 0 && input.brake === 0) {
    state.speed += ACCEL * input.throttle * dt;
  } else if (input.brake > 0) {
    if (state.speed > 1.2) state.speed -= BRAKE * dt;
    else state.speed -= ACCEL * 0.55 * dt;
  } else {
    if (state.speed > 0) state.speed = Math.max(0, state.speed - COAST * dt);
    else if (state.speed < 0) state.speed = Math.min(0, state.speed + COAST * dt);
  }

  if (state.surface === 'grass') state.speed *= 1 - 1.6 * dt;
  if (state.surface === 'kerb') state.speed *= 1 - 0.35 * dt;

  state.speed = Math.max(-MAX_REVERSE, Math.min(maxSpeed, state.speed));

  const turn = state.steer * state.speed * 0.014 * (state.surface === 'grass' ? 0.72 : 1);
  state.heading += turn * dt * 5.6;

  const desiredX = Math.sin(state.heading);
  const desiredZ = Math.cos(state.heading);
  state.x += desiredX * state.speed * dt;
  state.z += desiredZ * state.speed * dt;

  const align = 1 - Math.exp(-grip * dt);
  state.x += (desiredX - Math.sin(state.heading)) * state.speed * dt * align * 0.02;
  state.z += (desiredZ - Math.cos(state.heading)) * state.speed * dt * align * 0.02;

  state.wheelSpin += (state.speed * dt) / 2.5;

  const after = queryTrack(state.x, state.z);
  const limit = ROAD_HALF + 3.2 + 10 + 2.2;
  if (after.distance > limit) {
    const dx = state.x - after.x;
    const dz = state.z - after.z;
    const dist = Math.hypot(dx, dz) || 1;
    state.x = after.x + (dx / dist) * limit;
    state.z = after.z + (dz / dist) * limit;
    state.speed *= 0.55;
  }
}
