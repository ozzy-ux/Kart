import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS, CHARACTER_BY_ID, type CharacterId } from '../data/characters';
import { formatTime, loadSave, writeSave, type Difficulty, type GameMode, type SaveData } from '../data/save';
import { CUPS, TRACKS, TRACK_BY_ID, type TrackId } from '../track/defs';
import { createEngine, type GameEngine } from '../game/engine';
import { ITEM_LABEL, type HudSnapshot, type RaceConfig, type RaceResultRow } from '../game/types';
import Minimap from './Minimap';
import TrackPreview from './TrackPreview';

type Screen = 'title' | 'mode' | 'character' | 'cup' | 'track' | 'race' | 'results' | 'standings' | 'settings' | 'pause' | 'help';

const idleHud: HudSnapshot = {
  speed: 0,
  lap: 1,
  laps: 3,
  place: 1,
  racers: 8,
  time: 0,
  lapTime: 0,
  bestLap: 0,
  item: null,
  itemCount: 0,
  itemRoll: 0,
  driftCharge: 0,
  boost: 0,
  wrongWay: false,
  countdown: 0,
  finished: false,
  surface: 'road',
  offRoad: false,
  positions: [],
  minimap: [],
  trackPath: [],
  message: '',
};

export default function GameApp() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>('title');
  const [mode, setMode] = useState<GameMode>('gp');
  const [character, setCharacter] = useState<CharacterId>((loadSave().lastCharacter as CharacterId) || 'fox');
  const [trackId, setTrackId] = useState<TrackId>('zoo-park');
  const [hud, setHud] = useState<HudSnapshot>(idleHud);
  const [results, setResults] = useState<RaceResultRow[]>([]);
  const [gpRace, setGpRace] = useState(0);
  const [gpPoints, setGpPoints] = useState<Record<string, number>>({});
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const persist = (next: SaveData) => {
    setSave(next);
    writeSave(next);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const engine = createEngine(host, {
      onHud: setHud,
      onFinish: (rows) => {
        setResults(rows);
        setScreen('results');
      },
    });
    engine.setSettings(save.settings);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSettings(save.settings);
  }, [save.settings]);

  useEffect(() => {
    if (screen === 'character') engineRef.current?.showPreview(character);
    if (screen === 'title' || screen === 'mode' || screen === 'track' || screen === 'cup') {
      engineRef.current?.showAttract(trackId);
    }
  }, [screen, character, trackId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screenRef.current === 'race') {
          engineRef.current?.pause();
          setScreen('pause');
        } else if (screenRef.current === 'pause') {
          engineRef.current?.resume();
          setScreen('race');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const unlock = () => engineRef.current?.unlock();

  const beginRace = (nextTrack: TrackId, raceIndex = 0, points = gpPoints) => {
    unlock();
    const def = TRACK_BY_ID[nextTrack];
    const config: RaceConfig = {
      mode,
      trackId: nextTrack,
      character,
      difficulty: save.settings.difficulty,
      laps: mode === 'tt' ? 3 : def.laps,
      gpRace: raceIndex,
      gpPoints: [],
    };
    setTrackId(nextTrack);
    setGpRace(raceIndex);
    setGpPoints(points);
    setResults([]);
    setScreen('race');
    engineRef.current?.startRace(config);
    persist({ ...save, lastCharacter: character });
  };

  const hold = (partial: { throttle?: number; brake?: number; steer?: number; drift?: boolean }) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      engineRef.current?.setTouch(partial);
    },
    onPointerUp: () => {
      engineRef.current?.setTouch({
        throttle: partial.throttle ? 0 : undefined,
        brake: partial.brake ? 0 : undefined,
        steer: partial.steer !== undefined ? 0 : undefined,
        drift: partial.drift ? false : undefined,
      });
    },
    onPointerCancel: () => {
      engineRef.current?.setTouch({
        throttle: partial.throttle ? 0 : undefined,
        brake: partial.brake ? 0 : undefined,
        steer: partial.steer !== undefined ? 0 : undefined,
        drift: partial.drift ? false : undefined,
      });
    },
  });

  const selected = CHARACTER_BY_ID[character];
  const track = TRACK_BY_ID[trackId];
  const cup = CUPS[0];
  const standings = useMemo(() => {
    return Object.entries(gpPoints)
      .map(([id, pts]) => ({ id, name: CHARACTER_BY_ID[id as CharacterId]?.name ?? id, pts }))
      .sort((a, b) => b.pts - a.pts);
  }, [gpPoints]);

  const applyResults = () => {
    const nextPoints = { ...gpPoints };
    results.forEach((row) => {
      nextPoints[row.character] = (nextPoints[row.character] ?? 0) + row.points;
    });
    const player = results.find((r) => r.isPlayer);
    if (player && player.bestLap > 0) {
      const key = `${trackId}:${character}`;
      const prev = save.bestLaps[key];
      if (!prev || player.bestLap < prev) persist({ ...save, bestLaps: { ...save.bestLaps, [key]: player.bestLap } });
    }
    if (mode === 'gp') {
      setGpPoints(nextPoints);
      if (gpRace + 1 < cup.tracks.length) setScreen('standings');
      else {
        const winner = Object.entries(nextPoints).sort((a, b) => b[1] - a[1])[0];
        if (winner?.[0] === character) persist({ ...save, gpWins: save.gpWins + 1, lastCharacter: character });
        setScreen('standings');
      }
    } else {
      engineRef.current?.showAttract(trackId);
      setScreen('track');
    }
  };

  return (
    <main className="game-root" onPointerDown={unlock}>
      <div ref={hostRef} className="game-stage" />

      {screen === 'title' && (
        <section className="overlay title-screen">
          <div className="hero-panel">
            <p className="eyebrow">Voxel Zoo Racing</p>
            <h1>Kart</h1>
            <p className="lede">Ten animals. Four circuits. Drift, items, and a full cup.</p>
            <div className="stack">
              <button className="primary" onClick={() => { unlock(); engineRef.current?.audio.ui(); setScreen('mode'); }}>
                Start
              </button>
              <button onClick={() => setScreen('help')}>How to play</button>
              <button onClick={() => setScreen('settings')}>Settings</button>
            </div>
            <p className="fine">GP wins {save.gpWins}</p>
          </div>
        </section>
      )}

      {screen === 'mode' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>Choose a mode</h2>
          <div className="card-grid">
            <button className="card" onClick={() => { setMode('gp'); setGpPoints({}); setGpRace(0); setScreen('character'); }}>
              <b>Grand Prix</b>
              <span>Four tracks, points, and a cup podium.</span>
            </button>
            <button className="card" onClick={() => { setMode('vs'); setScreen('character'); }}>
              <b>VS Race</b>
              <span>One track, seven rivals, full item combat.</span>
            </button>
            <button className="card" onClick={() => { setMode('tt'); setScreen('character'); }}>
              <b>Time Trial</b>
              <span>Solo laps, boost pads, and a clean racing line.</span>
            </button>
          </div>
          <button className="ghost" onClick={() => setScreen('title')}>Back</button>
          </div>
        </section>
      )}

      {screen === 'character' && (
        <section className="overlay panel-screen wide">
          <div className="menu-panel wide-panel char-panel">
            <h2>Pick your racer</h2>
            <div className="char-layout">
              <div className="char-grid">
                {CHARACTERS.map((c) => (
                  <button key={c.id} className={`char ${c.id === character ? 'on' : ''}`} onClick={() => setCharacter(c.id)}>
                    <i style={{ background: `#${c.kart.c1.toString(16).padStart(6, '0')}` }} />
                    <b>{c.name}</b>
                    <span>{c.title}</span>
                  </button>
                ))}
              </div>
              <div className="preview-slot" aria-hidden="true" />
              <aside className="stat-card">
                <h3>{selected.name}</h3>
                <p>{selected.blurb}</p>
                {(['speed', 'accel', 'handling', 'weight', 'drift'] as const).map((k) => (
                  <label key={k}>
                    {k}
                    <span className="bar"><i style={{ width: `${selected.stats[k] * 20}%` }} /></span>
                  </label>
                ))}
                <button className="primary desktop-only" onClick={() => setScreen(mode === 'gp' ? 'cup' : 'track')}>Continue</button>
              </aside>
            </div>
            <div className="menu-dock">
              <button className="primary dock-continue" onClick={() => setScreen(mode === 'gp' ? 'cup' : 'track')}>Continue</button>
              <button className="ghost" onClick={() => setScreen('mode')}>Back</button>
            </div>
          </div>
        </section>
      )}

      {screen === 'cup' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>{cup.name}</h2>
          <p className="lede">Four circuits. Points decide the cup.</p>
          <ol className="track-list">
            {cup.tracks.map((id, i) => (
              <li key={id}>
                <b>{i + 1}. {TRACK_BY_ID[id].name}</b>
                <span>{TRACK_BY_ID[id].blurb}</span>
              </li>
            ))}
          </ol>
          <button className="primary" onClick={() => beginRace(cup.tracks[0], 0, {})}>Start cup</button>
          <button className="ghost" onClick={() => setScreen('character')}>Back</button>
          </div>
        </section>
      )}

      {screen === 'track' && (
        <section className="overlay panel-screen">
          <div className="menu-panel wide-panel">
          <h2>Choose a circuit</h2>
          <div className="card-grid">
            {TRACKS.map((t) => (
              <button key={t.id} className={`card ${t.id === trackId ? 'on' : ''}`} onClick={() => setTrackId(t.id)}>
                <TrackPreview id={t.id} />
                <b>{t.name}</b>
                <span>{t.blurb}</span>
                <em>{save.bestLaps[`${t.id}:${character}`] ? `Best lap ${formatTime(save.bestLaps[`${t.id}:${character}`])}` : t.cup}</em>
              </button>
            ))}
          </div>
          <div className="menu-dock">
            <button className="primary" onClick={() => beginRace(trackId)}>Race</button>
            <button className="ghost" onClick={() => setScreen('character')}>Back</button>
          </div>
          </div>
        </section>
      )}

      {screen === 'race' && (
        <>
          <div className="race-hud">
            <div className="hud-place">
              <b>{hud.place}</b>
              <span>/ {hud.racers}</span>
            </div>
            <div className="hud-mid">
              <div>Lap {hud.lap}/{hud.laps}</div>
              <div>Race {formatTime(hud.time)}</div>
              <div>Lap {formatTime(hud.lapTime)}</div>
              {hud.bestLap > 0 && <div>Best {formatTime(hud.bestLap)}</div>}
            </div>
            <div className="hud-item">
              <b>{hud.itemRoll > 0 ? 'Roulette' : hud.item ? ITEM_LABEL[hud.item] : 'No item'}</b>
              {hud.itemCount > 1 && <span> ×{hud.itemCount}</span>}
              <button className="pause-btn hud-pause" type="button" onClick={() => { engineRef.current?.pause(); setScreen('pause'); }}>
                Pause
              </button>
            </div>
            <div className="hud-speed">
              <b>{Math.round(hud.speed)}</b>
              <span>speed</span>
            </div>
          </div>
          {hud.countdown > 0 && (
            <div className="countdown">{hud.countdown > 3 ? 'Ready' : hud.countdown > 0.15 ? Math.ceil(hud.countdown) : 'GO'}</div>
          )}
          {hud.wrongWay && <div className="wrong-way">Wrong way</div>}
          {hud.message && <div className="race-toast">{hud.message}</div>}
          <button className="pause-btn" type="button" onClick={() => { engineRef.current?.pause(); setScreen('pause'); }}>
            Pause
          </button>
          {hud.driftCharge > 0.2 && (
            <div className={`drift-meter ${hud.driftCharge > 1.7 ? 'hot' : hud.driftCharge > 1.05 ? 'mid' : ''}`}>
              <i style={{ width: `${Math.min(hud.driftCharge / 2.2, 1) * 100}%` }} />
            </div>
          )}
          <Minimap path={hud.trackPath} dots={hud.minimap} />
          <ol className="standings-mini">
            {hud.positions.map((p) => (
              <li key={p.id} className={p.name === selected.name ? 'you' : ''}>
                {p.place}. {p.name}
              </li>
            ))}
          </ol>
          <p className="help-line">W accelerate · S brake · A D steer · Shift drift · Space hop · E item · R rescue · Esc pause</p>
          <div className="touch-pad">
            <div className="touch-left">
              <button type="button" {...hold({ steer: -1 })}>Left</button>
              <button type="button" {...hold({ steer: 1 })}>Right</button>
            </div>
            <div className="touch-right">
              <button type="button" {...hold({ throttle: 1 })}>Go</button>
              <button type="button" {...hold({ brake: 1 })}>Brake</button>
              <button type="button" {...hold({ drift: true })}>Drift</button>
              <button type="button" onClick={() => engineRef.current?.setTouch({ hop: true })}>Hop</button>
              <button type="button" onClick={() => engineRef.current?.setTouch({ item: true })}>Item</button>
            </div>
          </div>
        </>
      )}

      {screen === 'pause' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>Paused</h2>
          <div className="stack">
            <button className="primary" onClick={() => { engineRef.current?.resume(); setScreen('race'); }}>Resume</button>
            <button onClick={() => beginRace(trackId, gpRace, gpPoints)}>Restart</button>
            <button onClick={() => { engineRef.current?.showAttract(trackId); setScreen('title'); }}>Quit race</button>
          </div>
          </div>
        </section>
      )}

      {screen === 'results' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>{track.name}</h2>
          <p className="lede">{results.find((r) => r.isPlayer)?.place === 1 ? 'You won the race.' : 'Race complete.'}</p>
          <ol className="results">
            {results.map((r) => (
              <li key={r.id} className={r.isPlayer ? 'you' : ''}>
                <b>{r.place}. {r.name}</b>
                <span>{formatTime(r.time)}</span>
                <em>{mode === 'gp' ? `+${r.points}` : `Best ${formatTime(r.bestLap)}`}</em>
              </li>
            ))}
          </ol>
          <button className="primary" onClick={applyResults}>Continue</button>
          </div>
        </section>
      )}

      {screen === 'standings' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>{gpRace + 1 < cup.tracks.length ? 'Cup standings' : 'Cup podium'}</h2>
          <ol className="results">
            {standings.map((row, i) => (
              <li key={row.id} className={row.id === character ? 'you' : ''}>
                <b>{i + 1}. {row.name}</b>
                <span>{row.pts} pts</span>
              </li>
            ))}
          </ol>
          {gpRace + 1 < cup.tracks.length ? (
            <button className="primary" onClick={() => beginRace(cup.tracks[gpRace + 1], gpRace + 1, gpPoints)}>
              Next: {TRACK_BY_ID[cup.tracks[gpRace + 1]].name}
            </button>
          ) : (
            <button className="primary" onClick={() => { engineRef.current?.showAttract(); setScreen('title'); }}>
              Back to title
            </button>
          )}
          </div>
        </section>
      )}

      {screen === 'help' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
            <h2>How to play</h2>
            <ul className="help-list">
              <li>Accelerate with W or Up. Steer with A D or Left Right.</li>
              <li>Hold Shift to drift, then release for a mini-turbo. Space hops into a slide.</li>
              <li>Drive through item boxes. Press E to use an item.</li>
              <li>Press R to rescue a stuck kart. Esc or P pauses.</li>
              <li>Hold throttle as GO appears for a rocket start.</li>
            </ul>
            <button className="primary" onClick={() => setScreen('title')}>Back</button>
          </div>
        </section>
      )}

      {screen === 'settings' && (
        <section className="overlay panel-screen">
          <div className="menu-panel">
          <h2>Settings</h2>
          <label className="setting">
            Difficulty
            <select
              value={save.settings.difficulty}
              onChange={(e) => persist({ ...save, settings: { ...save.settings, difficulty: e.target.value as Difficulty } })}
            >
              <option value="easy">Easy</option>
              <option value="normal">Normal</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <label className="setting">
            Music
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.settings.music}
              onChange={(e) => persist({ ...save, settings: { ...save.settings, music: Number(e.target.value) } })}
            />
          </label>
          <label className="setting">
            Effects
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.settings.sfx}
              onChange={(e) => persist({ ...save, settings: { ...save.settings, sfx: Number(e.target.value) } })}
            />
          </label>
          <label className="setting check">
            <input
              type="checkbox"
              checked={save.settings.cameraShake}
              onChange={(e) => persist({ ...save, settings: { ...save.settings, cameraShake: e.target.checked } })}
            />
            Camera shake
          </label>
          <button className="primary" onClick={() => setScreen('title')}>Done</button>
          </div>
        </section>
      )}
    </main>
  );
}
