import { useEffect, useRef, useState } from 'react';
import { createDriveScene, type HudState } from './createDriveScene';

const idleHud: HudState = {
  speed: 0,
  surface: 'rainbow',
  offRoad: false,
  checkpoint: 0,
  checkpoints: 8,
  lapComplete: false,
};

export default function DriveGame() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<ReturnType<typeof createDriveScene> | null>(null);
  const [hud, setHud] = useState<HudState>(idleHud);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const game = createDriveScene(host, setHud);
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const hold = (partial: { throttle?: number; brake?: number; steer?: number }) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      gameRef.current?.setTouch(partial);
    },
    onPointerUp: () => {
      gameRef.current?.setTouch({
        throttle: partial.throttle ? 0 : undefined,
        brake: partial.brake ? 0 : undefined,
        steer: partial.steer !== undefined ? 0 : undefined,
      });
    },
    onPointerCancel: () => {
      gameRef.current?.setTouch({
        throttle: partial.throttle ? 0 : undefined,
        brake: partial.brake ? 0 : undefined,
        steer: partial.steer !== undefined ? 0 : undefined,
      });
    },
  });

  return (
    <main className="drive-root">
      <div ref={hostRef} className="drive-stage" />
      <header className="drive-top">
        <div>
          <h1>Kart</h1>
          <p>Fox · Rainbow Road</p>
        </div>
        <div className="drive-speed" aria-live="polite">
          <b>{Math.round(hud.speed)}</b>
          <span>speed</span>
        </div>
      </header>
      <div className={`drive-surface ${hud.offRoad ? 'warn' : ''}`}>{hud.surface}</div>
      <div className={`drive-lap ${hud.lapComplete ? 'done' : ''}`}>
        {hud.lapComplete ? 'Lap complete' : `Checkpoint ${hud.checkpoint}/${hud.checkpoints}`}
      </div>
      <p className="drive-help">W / Up accelerate · S / Down brake · A D / Left Right steer · R reset</p>
      <div className="drive-touch">
        <button type="button" {...hold({ steer: -1 })}>
          Left
        </button>
        <button type="button" {...hold({ throttle: 1 })}>
          Go
        </button>
        <button type="button" {...hold({ brake: 1 })}>
          Brake
        </button>
        <button type="button" {...hold({ steer: 1 })}>
          Right
        </button>
        <button
          type="button"
          onClick={() => {
            gameRef.current?.reset();
          }}
        >
          Reset
        </button>
      </div>
    </main>
  );
}
