export type Difficulty = 'easy' | 'normal' | 'hard';
export type GameMode = 'gp' | 'vs' | 'tt';

export type Settings = {
  difficulty: Difficulty;
  music: number;
  sfx: number;
  cameraShake: boolean;
};

export type SaveData = {
  settings: Settings;
  bestLaps: Record<string, number>;
  gpWins: number;
  lastCharacter: string;
};

const KEY = 'zoo-kart-save-v1';

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'normal',
  music: 0.55,
  sfx: 0.8,
  cameraShake: true,
};

const DEFAULT_SAVE: SaveData = {
  settings: { ...DEFAULT_SETTINGS },
  bestLaps: {},
  gpWins: 0,
  lastCharacter: 'fox',
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      bestLaps: parsed.bestLaps ?? {},
      gpWins: parsed.gpWins ?? 0,
      lastCharacter: parsed.lastCharacter ?? 'fox',
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(data: SaveData) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function formatTime(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return '--:--.---';
  if (ms === 0) return '0:00.000';
  const clamped = Math.max(0, ms);
  const m = Math.floor(clamped / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const milli = Math.floor(clamped % 1000);
  return `${m}:${s.toString().padStart(2, '0')}.${milli.toString().padStart(3, '0')}`;
}
