import type { DriveCommand } from './types';

export function createInput() {
  const keys = new Set<string>();
  const touch = { throttle: 0, brake: 0, steer: 0, drift: false, hop: false, item: false };
  let hopLatch = false;
  let itemLatch = false;
  let resetLatch = false;

  const down = (e: KeyboardEvent) => {
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Space') hopLatch = true;
    if (e.code === 'KeyE' || e.code === 'ControlLeft' || e.code === 'ControlRight') itemLatch = true;
    if (e.code === 'KeyR') resetLatch = true;
  };
  const up = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  const pad = () => {
    const pads = navigator.getGamepads?.() ?? [];
    const gp = pads[0];
    if (!gp) return null;
    const steer = Math.abs(gp.axes[0] ?? 0) > 0.12 ? gp.axes[0] : 0;
    const throttle = gp.buttons[7]?.value || (gp.buttons[0]?.pressed ? 1 : 0);
    const brake = gp.buttons[6]?.value || (gp.buttons[1]?.pressed ? 1 : 0);
    const drift = !!(gp.buttons[2]?.pressed || gp.buttons[5]?.pressed);
    const hop = !!gp.buttons[0]?.pressed;
    const item = !!gp.buttons[3]?.pressed;
    return { steer, throttle, brake, drift, hop, item };
  };

  return {
    sample(): DriveCommand & { pause: boolean; confirm: boolean; reset: boolean } {
      const gp = pad();
      let steer = 0;
      let throttle = 0;
      let brake = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) throttle = 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) brake = 1;
      const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift || !!gp?.drift;
      const hop = hopLatch || touch.hop || !!gp?.hop;
      const item = itemLatch || touch.item || !!gp?.item;
      hopLatch = false;
      itemLatch = false;
      const reset = resetLatch;
      resetLatch = false;
      touch.hop = false;
      touch.item = false;
      const pause = keys.has('Escape') || keys.has('KeyP');
      const confirm = keys.has('Enter');
      keys.delete('Escape');
      keys.delete('KeyP');
      keys.delete('Enter');
      return {
        throttle: Math.max(throttle, touch.throttle, gp?.throttle ?? 0),
        brake: Math.max(brake, touch.brake, gp?.brake ?? 0),
        steer: clamp(steer + touch.steer + (gp?.steer ?? 0)),
        drift,
        hop,
        item,
        lookBack: keys.has('KeyQ'),
        pause,
        confirm,
        reset,
      };
    },
    setTouch(partial: Partial<typeof touch>) {
      Object.assign(touch, partial);
    },
    dispose() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    },
  };
}

function clamp(v: number) {
  return Math.max(-1, Math.min(1, v));
}
