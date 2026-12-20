export type DriveInput = {
  throttle: number;
  brake: number;
  steer: number;
  reset: boolean;
};

export function createInput() {
  const keys = new Set<string>();
  const touch = { throttle: 0, brake: 0, steer: 0, reset: false };

  const down = (e: KeyboardEvent) => {
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  };
  const up = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  const axis = () => {
    let steer = 0;
    let throttle = 0;
    let brake = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) throttle = 1;
    if (keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space')) brake = 1;
    return { steer, throttle, brake };
  };

  return {
    sample(): DriveInput {
      const k = axis();
      const reset = keys.has('KeyR') || touch.reset;
      touch.reset = false;
      return {
        throttle: Math.max(k.throttle, touch.throttle),
        brake: Math.max(k.brake, touch.brake),
        steer: THREE_CLAMP(k.steer + touch.steer),
        reset,
      };
    },
    setTouch(partial: Partial<typeof touch>) {
      if (partial.throttle !== undefined) touch.throttle = partial.throttle;
      if (partial.brake !== undefined) touch.brake = partial.brake;
      if (partial.steer !== undefined) touch.steer = partial.steer;
      if (partial.reset !== undefined) touch.reset = partial.reset;
    },
    dispose() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    },
  };
}

function THREE_CLAMP(v: number) {
  return Math.max(-1, Math.min(1, v));
}
