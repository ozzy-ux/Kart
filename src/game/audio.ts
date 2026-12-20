import type { Settings } from '../data/save';

export function createAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let musicGain: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let engine: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let musicTimer = 0;
  let musicStep = 0;
  let settings: Settings = { difficulty: 'normal', music: 0.55, sfx: 0.8, cameraShake: true };
  let musicMode: 'menu' | 'race' | 'off' = 'off';

  const ensure = () => {
    if (ctx) return ctx;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();
    musicGain.connect(master);
    sfxGain.connect(master);
    apply();
    return ctx;
  };

  const apply = () => {
    if (!musicGain || !sfxGain) return;
    musicGain.gain.value = settings.music;
    sfxGain.gain.value = settings.sfx;
  };

  const beep = (freq: number, dur: number, type: OscillatorType, gain = 0.08, slide = 0) => {
    const ac = ensure();
    if (!sfxGain) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start();
    osc.stop(ac.currentTime + dur);
  };

  const musicNote = (freq: number, dur: number, when: number) => {
    if (!ctx || !musicGain) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = musicMode === 'race' ? 'square' : 'triangle';
    osc.frequency.value = freq;
    g.gain.value = 0.035;
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(when);
    osc.stop(when + dur);
  };

  const MENU = [262, 330, 392, 330, 294, 349, 440, 349];
  const RACE = [196, 247, 294, 330, 294, 247, 220, 247, 262, 330, 392, 330, 294, 262, 247, 196];

  return {
    unlock() {
      const ac = ensure();
      if (ac.state === 'suspended') void ac.resume();
    },
    setSettings(next: Settings) {
      settings = next;
      apply();
    },
    setMusic(mode: 'menu' | 'race' | 'off') {
      musicMode = mode;
      musicStep = 0;
    },
    tick(dt: number, speed: number, drifting: boolean, racing: boolean) {
      if (!ctx) return;
      musicTimer -= dt;
      if (musicMode !== 'off' && musicTimer <= 0) {
        const seq = musicMode === 'race' ? RACE : MENU;
        const note = seq[musicStep % seq.length];
        musicNote(note, musicMode === 'race' ? 0.16 : 0.22, ctx.currentTime);
        if (musicMode === 'race') musicNote(note / 2, 0.16, ctx.currentTime);
        musicStep += 1;
        musicTimer = musicMode === 'race' ? 0.18 : 0.28;
      }
      if (racing) {
        if (!engine) {
          engine = ctx.createOscillator();
          engineGain = ctx.createGain();
          engine.type = 'sawtooth';
          engineGain.gain.value = 0.0001;
          engine.connect(engineGain);
          engineGain.connect(sfxGain!);
          engine.start();
        }
        const rpm = 70 + Math.min(Math.abs(speed), 160) * 1.6;
        engine.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.05);
        engineGain!.gain.setTargetAtTime(0.018 + Math.min(Math.abs(speed) / 160, 1) * 0.03, ctx.currentTime, 0.08);
        if (drifting && Math.random() < 0.2) beep(180 + Math.random() * 40, 0.05, 'sawtooth', 0.02);
      } else if (engineGain) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      }
    },
    countdown(n: number) {
      beep(n === 0 ? 660 : 420, n === 0 ? 0.35 : 0.16, 'square', 0.07);
    },
    pickup() {
      beep(520, 0.12, 'triangle', 0.06, 240);
    },
    boost() {
      beep(240, 0.22, 'sawtooth', 0.05, 280);
    },
    hit() {
      beep(140, 0.2, 'square', 0.07, -60);
    },
    ui() {
      beep(480, 0.08, 'triangle', 0.04);
    },
    finish() {
      beep(523, 0.18, 'square', 0.06);
      setTimeout(() => beep(659, 0.18, 'square', 0.06), 140);
      setTimeout(() => beep(784, 0.28, 'square', 0.06), 280);
    },
    dispose() {
      engine?.stop();
      void ctx?.close();
      ctx = null;
    },
  };
}

export type GameAudio = ReturnType<typeof createAudio>;
