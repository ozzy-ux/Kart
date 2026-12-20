import {
  ROAD_END,
  ROAD_HALF,
  ROAD_START,
  SPAWN_Z,
  roadCenterX,
  roadHeading,
  surfaceAt,
  type Surface,
} from '../track/roadStrip';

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
  return {
    x: roadCenterX(SPAWN_Z),
    z: SPAWN_Z,
    heading: roadHeading(SPAWN_Z),
    speed: 0,
    steer: 0,
    wheelSpin: 0,
    surface: 'asphalt',
  };
}

export function resetKart(state: KartState) {
  state.x = roadCenterX(SPAWN_Z);
  state.z = SPAWN_Z;
  state.heading = roadHeading(SPAWN_Z);
  state.speed = 0;
  state.steer = 0;
  state.surface = 'asphalt';
}

export function stepKart(
  state: KartState,
  input: { throttle: number; brake: number; steer: number },
  dt: number,
) {
  state.surface = surfaceAt(state.x, state.z);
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
  const vx = desiredX * state.speed;
  const vz = desiredZ * state.speed;
  state.x += vx * dt;
  state.z += vz * dt;

  const align = 1 - Math.exp(-grip * dt);
  const currentDirX = Math.sin(state.heading);
  const currentDirZ = Math.cos(state.heading);
  state.x += (desiredX - currentDirX) * state.speed * dt * align * 0.02;
  state.z += (desiredZ - currentDirZ) * state.speed * dt * align * 0.02;

  state.wheelSpin += (state.speed * dt) / 2.5;

  if (state.z < ROAD_START + 6 || state.z > ROAD_END - 8) {
    state.z = Math.max(ROAD_START + 6, Math.min(ROAD_END - 8, state.z));
    state.speed *= 0.2;
  }

  const limit = ROAD_HALF + 28;
  const cx = roadCenterX(state.z);
  if (state.x < cx - limit) {
    state.x = cx - limit;
    state.speed *= 0.55;
  }
  if (state.x > cx + limit) {
    state.x = cx + limit;
    state.speed *= 0.55;
  }
}
