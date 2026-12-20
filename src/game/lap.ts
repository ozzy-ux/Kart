import { CHECKPOINT_COUNT, TRACK_LENGTH, queryTrack } from '../track/circuit';

export type LapState = {
  checkpoint: number;
  laps: number;
  complete: boolean;
  lastS: number;
  forward: number;
};

export function createLapState(startS: number): LapState {
  return { checkpoint: 0, laps: 0, complete: false, lastS: startS, forward: 0 };
}

export function resetLap(lap: LapState, startS: number) {
  lap.checkpoint = 0;
  lap.laps = 0;
  lap.complete = false;
  lap.lastS = startS;
  lap.forward = 0;
}

export function updateLap(lap: LapState, x: number, z: number) {
  const q = queryTrack(x, z);
  let ds = q.s - lap.lastS;
  if (ds < -TRACK_LENGTH / 2) ds += TRACK_LENGTH;
  if (ds > TRACK_LENGTH / 2) ds -= TRACK_LENGTH;
  lap.lastS = q.s;
  if (ds <= 0 || q.distance > 52) return;

  lap.forward += ds;
  const nextGate = ((lap.checkpoint + 1) / CHECKPOINT_COUNT) * TRACK_LENGTH;
  if (lap.checkpoint < CHECKPOINT_COUNT - 1 && lap.forward >= nextGate) {
    lap.checkpoint += 1;
  }
  if (lap.checkpoint >= CHECKPOINT_COUNT - 1 && lap.forward >= TRACK_LENGTH) {
    lap.laps += 1;
    lap.complete = true;
    lap.checkpoint = 0;
    lap.forward -= TRACK_LENGTH;
  }
}
