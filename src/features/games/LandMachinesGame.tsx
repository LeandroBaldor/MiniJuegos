// Land of Machines: menú como Land of Warriors (Batalla, Multijugador, Torneo), elección de máquina en una
// grilla de 4 × 4 con las máquinas grandes a los costados (como Kombat Penales), el cuadro del torneo (se arranca
// abajo y se sube venciendo a cada rival, como en Mortal Kombat) y la partida.
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useFitScreen } from './fitScreen';
import { MACHINES, MACHINE_IDS, MOBILITY_TEXT, machineStats, type MachineId } from './landMachinesData';
import { AIM_MAX, AIM_MIN, DIFFICULTY_NAMES, muzzleOf, newGame, noInput, stepGame, type Difficulty, type Game, type Input } from './landMachinesSim';
import { drawGame, preloadMachineImages, viewFor } from './landMachinesArt';
import { lomThrust, playLomButton, playLomEvents, preloadLomSounds, setLomMusic, unlockLom } from './landMachinesSound';
import posterImg from './assets/land-machines/poster.webp';
import './landMachines.css';

type Mode = 'battle' | 'multi' | 'tower';
type Screen = 'title' | 'controls' | 'select' | 'ladder' | 'vs' | 'playing' | 'paused' | 'result' | 'champion';
const REC_KEY = 'escritorio-personal-juegos:land-machines';
export const TOWER_SIZE = 8;
export interface LomRecord { wins: number; losses: number; cups: number }
export function readLomRecord(): LomRecord {
  try { const v = JSON.parse(localStorage.getItem(REC_KEY) ?? 'null'); return v && typeof v === 'object' ? { wins: 0, losses: 0, cups: 0, ...v } : { wins: 0, losses: 0, cups: 0 }; } catch { return { wins: 0, losses: 0, cups: 0 }; }
}
function saveRecord(f: (r: LomRecord) => LomRecord) { try { localStorage.setItem(REC_KEY, JSON.stringify(f(readLomRecord()))); } catch { /* sin almacenamiento */ } }

// Teclas de cada uno. Con un solo jugador: flechas, W/S, espacio y F (y el mouse).
const KEYS = {
  single: { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp'], aimUp: ['KeyW'], aimDown: ['KeyS'], fire: ['Space'], fire2: ['KeyF', 'ShiftLeft', 'ShiftRight'] },
  p1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], aimUp: ['KeyQ'], aimDown: ['KeyE'], fire: ['KeyF', 'Space'], fire2: ['KeyG'] },
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], aimUp: ['KeyI', 'Numpad8'], aimDown: ['KeyK', 'Numpad2'], fire: ['KeyL', 'Enter', 'Numpad0'], fire2: ['Semicolon', 'Quote', 'NumpadDecimal'] },
};
type KeyMap = typeof KEYS.single;
function readKeys(k: Set<string>, map: KeyMap, taps?: Set<string>): Input {
  const on = (list: string[]) => list.some(c => k.has(c) || !!taps?.has(c));
  return { left: on(map.left), right: on(map.right), up: on(map.up), aimUp: on(map.aimUp), aimDown: on(map.aimDown), fire: on(map.fire), fire2: on(map.fire2), aimTo: null };
}
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pad = (n: number) => String(n).padStart(2, '0');

function MachineArt({ id, v = 0, flip = false, className = '' }: { id: MachineId; v?: 0 | 1; flip?: boolean; className?: string }) {
  return <img className={`lom-art ${className}${flip ? ' lom-flip' : ''}`} src={MACHINES[id].img[v]} alt="" draggable={false} />;
}
function StatBars({ id }: { id: MachineId }) {
  const s = machineStats(MACHINES[id]);
  return <div className="lom-stats">{([['POTENCIA', s.potencia], ['ALCANCE', s.alcance], ['VELOCIDAD', s.velocidad], ['BLINDAJE', s.blindaje], ['VUELO', s.vuelo]] as [string, number][]).map(([n, v]) =>
    <div key={n}><span>{n}</span><i><b style={{ width: `${v}%` }} /></i><em>{v}</em></div>)}</div>;
}
function SidePanel({ id, label, flip }: { id: MachineId | null; label: string; flip?: boolean }) {
  if (!id) return <div className="lom-side lom-side--empty"><div className="lom-big lom-unknown">?</div><small>{label}</small></div>;
  const d = MACHINES[id];
  return <div className="lom-side" style={{ ['--lom-c' as string]: d.color }}>
    <div className="lom-big"><MachineArt id={id} flip={flip} /></div>
    <h2 className="lom-metal">{d.name}</h2><small>{label}</small>
    <StatBars id={id} />
    <ul className="lom-weapons"><li><b>Misil</b>{d.main.text}</li><li><b>Especial</b>{d.second.text}</li><li><b>Movilidad</b>{MOBILITY_TEXT[d.mobility]}</li></ul>
  </div>;
}

interface Hud { hp: [number, number]; fuel: [number, number]; cd: [[number, number], [number, number]]; phase: string; hit: [boolean, boolean] }

export function LandOfMachines() {
  const fit = useFitScreen({ grips: false });
  const [screen, setScreen] = useState<Screen>('title');
  const [mode, setMode] = useState<Mode>('battle');
  const [picks, setPicks] = useState<[MachineId | null, MachineId | null]>([null, null]);
  const [picking, setPicking] = useState<0 | 1>(0);
  const [cursor, setCursor] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [tower, setTower] = useState<MachineId[]>([]);
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState<{ winner: number; stats: { dmg: number; shots: number; hp: number }[] } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [touch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  const [hint, setHint] = useState(true);
  const gameRef = useRef<Game | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keys = useRef(new Set<string>());
  const taps = useRef(new Set<string>()); // teclas tocadas (aunque se suelten antes del cuadro siguiente)
  const pointer = useRef<{ x: number; y: number; on: boolean; fire: boolean; fire2: boolean }>({ x: 0, y: 0, on: false, fire: false, fire2: false });
  const screenRef = useRef(screen);
  const modeRef = useRef(mode);
  useEffect(() => { screenRef.current = screen; modeRef.current = mode; }, [screen, mode]);
  const [match, setMatch] = useState<{ ids: [MachineId, MachineId]; diff: Difficulty } | null>(null);
  const record = readLomRecord();

  useEffect(() => { preloadMachineImages(); preloadLomSounds(); }, []);
  useEffect(() => { const on = screen !== 'title' && screen !== 'controls'; setLomMusic(on); }, [screen]);
  useEffect(() => () => { setLomMusic(false); lomThrust(false); }, []);

  const rival = useCallback((): MachineId => picks[1] ?? MACHINE_IDS.filter(m => m !== picks[0])[Math.floor(Math.random() * 15)], [picks]);

  // ------------------------------------------------------------- Empezar una partida
  const startFight = useCallback((p1: MachineId, p2: MachineId, diff: Difficulty) => {
    gameRef.current = newGame([p1, p2], [true, modeRef.current === 'multi'], diff);
    setMatch({ ids: [p1, p2], diff });
    keys.current.clear(); setResult(null); setHint(true); screenRef.current = 'vs'; setScreen('vs');
  }, []);
  const go = useCallback((p1: MachineId, m: Mode) => {
    if (m === 'tower') { const list = shuffle(MACHINE_IDS.filter(x => x !== p1)).slice(0, TOWER_SIZE); setTower(list); setLevel(0); setScreen('ladder'); return; }
    const p2 = m === 'multi' ? picks[1]! : rival();
    setPicks([p1, p2]);
    startFight(p1, p2, difficulty);
  }, [picks, rival, startFight, difficulty]);
  const towerDiff = (lv: number): Difficulty => Math.min(2, difficulty + (lv >= TOWER_SIZE - 2 ? 1 : 0)) as Difficulty;
  const fightTower = useCallback(() => { startFight(picks[0]!, tower[level], towerDiff(level)); }, [picks, tower, level, startFight]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __lomStart?: (a: MachineId, b: MachineId) => void }).__lomStart = (a, b) => { setMode('battle'); modeRef.current = 'battle'; startFight(a, b, 1); }; }, [startFight]);
  // ------------------------------------------------------------- VS: dos segundos y arranca
  useEffect(() => {
    if (screen !== 'vs') return;
    const id = setTimeout(() => setScreen('playing'), 2300);
    return () => clearTimeout(id);
  }, [screen]);

  // ------------------------------------------------------------- Teclado
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      unlockLom();
      const s = screenRef.current;
      if (s === 'playing' || s === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') { setScreen(s === 'playing' ? 'paused' : 'playing'); keys.current.clear(); return; }
        if (s === 'playing') { keys.current.add(e.code); if (!e.repeat) taps.current.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter') e.preventDefault(); }
        return;
      }
      if (s === 'vs' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); setScreen('playing'); }
    };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); };
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);

  const finish = (g: Game) => {
    const winner = g.winner ?? 0;
    setResult({ winner, stats: g.ms.map(m => ({ dmg: Math.round(m.dmgDone), shots: m.shots, hp: Math.round(m.hp) })) });
    if (modeRef.current !== 'multi') saveRecord(r => ({ ...r, wins: r.wins + (winner === 0 ? 1 : 0), losses: r.losses + (winner === 0 ? 0 : 1) }));
    screenRef.current = 'result'; setScreen('result');
  };
  // ------------------------------------------------------------- El bucle de la partida
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused' && screen !== 'result') return;
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0, last = performance.now(), hudT = 0, acc = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const g = gameRef.current; if (!g) return;
      if (import.meta.env.DEV) (window as unknown as { __lom?: Game }).__lom = g;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      if (screenRef.current === 'playing' || screenRef.current === 'result') {
        const multi = modeRef.current === 'multi';
        const i1 = readKeys(keys.current, multi ? KEYS.p1 : KEYS.single, taps.current), i2 = multi ? readKeys(keys.current, KEYS.p2, taps.current) : noInput();
        taps.current.clear();
        if (!multi && pointer.current.on) {
          const m = g.ms[0], view = viewFor(w, h), wx = (pointer.current.x - view.ox) / view.k, wy = (pointer.current.y - view.oy) / view.k, [mx, my] = muzzleOf(m);
          if (!i1.aimUp && !i1.aimDown) i1.aimTo = Math.max(AIM_MIN, Math.min(AIM_MAX, Math.atan2(my - wy, Math.abs(wx - mx)) * 180 / Math.PI));
          if (pointer.current.fire) i1.fire = true;
          if (pointer.current.fire2) i1.fire2 = true;
        }
        acc += dt;
        while (acc >= 1 / 120) {
          stepGame(g, 1 / 120, [i1, i2]); acc -= 1 / 120;
          playLomEvents(g.events);
          if (g.events.some(e => e.type === 'ko')) setTimeout(() => setHud(null), 0);
        }
        lomThrust(g.ms.some(m => m.thrusting && !m.dead));
        if (g.phase === 'done' && screenRef.current === 'playing') finish(g);
      } else lomThrust(false);
      drawGame(ctx, g, w, h, dpr, g.ms.map(m => m.human));
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.08;
        setHud({ hp: [g.ms[0].hp, g.ms[1].hp], fuel: [g.ms[0].fuel, g.ms[1].fuel], cd: g.ms.map(m => [m.cdMain / m.def.main.cooldown, m.cdSec / m.def.second.cooldown]) as Hud['cd'], phase: g.phase + (g.phase === 'fight' && g.phaseT < 1 ? '-go' : ''), hit: [g.ms[0].hitT > 0, g.ms[1].hitT > 0] });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => { if (screen !== 'playing') return; const id = setTimeout(() => setHint(false), 9000); return () => clearTimeout(id); }, [screen]);

  const nextTower = () => {
    if (level + 1 >= TOWER_SIZE) { saveRecord(r => ({ ...r, cups: r.cups + 1 })); setScreen('champion'); return; }
    setLevel(level + 1); setScreen('ladder');
  };

  // ------------------------------------------------------------- Elegir máquina
  const choose = (idx: number) => {
    const id = MACHINE_IDS[idx];
    if (picking === 0) {
      setPicks(p => [id, p[1] === id ? null : p[1]]);
      if (mode === 'multi') { setPicking(1); setCursor(c => (c === idx ? (idx + 1) % 16 : c)); }
    } else if (id !== picks[0]) setPicks(p => [p[0], id]);
  };
  const confirm = () => {
    if (!picks[0]) return;
    if (mode === 'multi' && !picks[1]) { setPicking(1); return; }
    go(picks[0], mode);
  };
  useEffect(() => {
    if (screen !== 'select' && screen !== 'ladder' && screen !== 'result' && screen !== 'champion' && screen !== 'title' && screen !== 'controls') return;
    const down = (e: KeyboardEvent) => {
      if (screen === 'select') {
        const mv: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
        if (mv[e.code] !== undefined) { e.preventDefault(); setCursor(c => { const n = c + mv[e.code]; return n < 0 || n > 15 ? c : n; }); return; }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          const id = MACHINE_IDS[cursor];
          if ((picking === 0 && picks[0] === id) || (picking === 1 && picks[1] === id)) confirm(); else choose(cursor);
        }
        if (e.code === 'Escape') { if (picking === 1) { setPicking(0); setPicks(p => [p[0], null]); } else setScreen('title'); }
      } else if (screen === 'ladder' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); fightTower(); }
      else if ((screen === 'ladder' || screen === 'controls') && e.code === 'Escape') setScreen(screen === 'ladder' ? 'select' : 'title');
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  });

  const openSelect = (m: Mode) => { unlockLom(); setMode(m); setPicks([null, null]); setPicking(0); setCursor(0); setScreen('select'); };
  const p1 = picks[0], p2 = picks[1];

  // ------------------------------------------------------------- Táctil
  const press = useCallback((code: string, on: boolean) => { if (on) { unlockLom(); keys.current.add(code); taps.current.add(code); } else keys.current.delete(code); }, []);
  const hold = (code: string) => ({
    onPointerDown: (e: RPointerEvent) => { e.preventDefault(); press(code, true); },
    onPointerUp: () => press(code, false), onPointerLeave: () => press(code, false), onPointerCancel: () => press(code, false),
  });
  const onCanvasPointer = (e: RPointerEvent<HTMLCanvasElement>, kind: 'move' | 'down' | 'up') => {
    if (touch || mode === 'multi') return;
    const r = e.currentTarget.getBoundingClientRect(), k = r.width / e.currentTarget.clientWidth || 1;
    pointer.current.x = (e.clientX - r.left) / k; pointer.current.y = (e.clientY - r.top) / k; pointer.current.on = true;
    if (kind === 'down') { unlockLom(); if (e.button === 2) pointer.current.fire2 = true; else pointer.current.fire = true; }
    if (kind === 'up') { pointer.current.fire = false; pointer.current.fire2 = false; }
  };

  const stageTitle = mode === 'battle' ? 'BATALLA' : mode === 'multi' ? 'MULTIJUGADOR' : `TORNEO · RIVAL ${level + 1}/${TOWER_SIZE}`;
  const ids = match?.ids ?? (['laserbot', 'tank'] as [MachineId, MachineId]), defs = ids.map(id => MACHINES[id]), names = defs.map(d => d.name);
  const sideLabel = (i: 0 | 1) => mode === 'multi' ? `JUGADOR ${i + 1}` : i === 0 ? 'VOS' : `CPU · ${DIFFICULTY_NAMES[match?.diff ?? difficulty].toUpperCase()}`;

  return <section className="runner lom" style={fit} aria-label="Land of Machines" onClickCapture={e => { if ((e.target as Element).closest('button')) playLomButton(); }} onContextMenu={e => e.preventDefault()}>
    {(screen === 'title' || screen === 'controls') && <div className="lom-title" style={{ backgroundImage: `url(${posterImg})` }}>
      <div className="lom-topbar"><Link className="runner-back" to="/juegos">‹ Juegos</Link>{record.wins + record.losses > 0 && <span className="lom-record">Récord <b>{record.wins}G {record.losses}P</b>{record.cups > 0 && <> · 🏆 {record.cups}</>}</span>}</div>
      {screen === 'title' ? <div className="lom-title-text">
        <h1 className="lom-metal lom-logo">Land of Machines</h1>
        <p>Dieciséis máquinas. Un escenario que se viene abajo.</p>
        <div className="lom-menu">
          <button type="button" className="lom-go" data-testid="lom-battle" onClick={() => openSelect('battle')} autoFocus>⚔️ Batalla</button>
          <button type="button" className="lom-go" data-testid="lom-multi" onClick={() => openSelect('multi')}>👥 Multijugador</button>
          <button type="button" className="lom-go" data-testid="lom-tower" onClick={() => openSelect('tower')}>🏆 Torneo</button>
        </div>
        <button type="button" className="lom-ghost" onClick={() => setScreen('controls')}>Controles</button>
      </div> : <div className="lom-card lom-controls" role="dialog" aria-label="Controles">
        <h2 className="lom-metal">Controles</h2>
        <div className="lom-cols">
          <section><h3>Un jugador</h3><ul>
            <li><kbd>←</kbd><kbd>→</kbd> moverse</li><li><kbd>↑</kbd> propulsor (o salto, si tiene ruedas)</li>
            <li><kbd>W</kbd><kbd>S</kbd> o el mouse: subir y bajar la mira</li><li><kbd>ESPACIO</kbd> o clic: misil</li><li><kbd>F</kbd> o clic derecho: ataque especial</li></ul></section>
          <section><h3>Multijugador</h3><ul>
            <li><b>Jugador 1:</b> <kbd>A</kbd><kbd>D</kbd> moverse · <kbd>W</kbd> propulsor · <kbd>Q</kbd><kbd>E</kbd> mira · <kbd>F</kbd> misil · <kbd>G</kbd> especial</li>
            <li><b>Jugador 2:</b> <kbd>←</kbd><kbd>→</kbd> moverse · <kbd>↑</kbd> propulsor · <kbd>I</kbd><kbd>K</kbd> mira · <kbd>L</kbd> o <kbd>ENTER</kbd> misil · <kbd>Ñ</kbd> especial</li></ul></section>
        </div>
        <p>La vida arranca en 100%. Los bloques se rompen en pedazos y lo que queda sin apoyo se derrumba. Cuidado con los láseres, los pinches, el fuego y los barriles. <kbd>ESC</kbd> pausa.</p>
        <button type="button" className="lom-go" onClick={() => setScreen('title')}>Volver</button>
      </div>}
    </div>}

    {screen === 'select' && <div className="lom-select">
      <h1 className="lom-metal lom-heading">{mode === 'multi' ? `JUGADOR ${picking + 1}: ELEGÍ TU MÁQUINA` : 'ELEGÍ TU MÁQUINA'}</h1>
      <div className="lom-select-row">
        <SidePanel id={p1 ?? (picking === 0 ? MACHINE_IDS[cursor] : null)} label={mode === 'multi' ? 'JUGADOR 1' : 'VOS'} />
        <div className="lom-grid" role="listbox" aria-label="Las 16 máquinas">
          {MACHINE_IDS.map((id, i) => {
            const d = MACHINES[id], mine = p1 === id, theirs = p2 === id;
            return <button type="button" key={id} role="option" aria-selected={cursor === i} aria-label={d.name} data-testid={`lom-cell-${id}`}
              className={`lom-cell${cursor === i ? ' lom-cell--cursor' : ''}${mine ? ' lom-cell--p1' : ''}${theirs ? ' lom-cell--p2' : ''}`} style={{ ['--lom-c' as string]: d.color }}
              onClick={() => { setCursor(i); if ((picking === 0 && p1 === id) || (picking === 1 && p2 === id)) confirm(); else choose(i); }}>
              <span className="lom-num">{pad(d.num)}</span><MachineArt id={id} /><span className="lom-cell-name">{d.name}</span>
              {mine && <i className="lom-tag">1</i>}{theirs && <i className="lom-tag lom-tag--2">{mode === 'multi' ? 2 : 'CPU'}</i>}
            </button>;
          })}
        </div>
        <SidePanel id={mode === 'multi' ? (p2 ?? (picking === 1 ? MACHINE_IDS[cursor] : null)) : mode === 'battle' ? p2 : null} flip label={mode === 'multi' ? 'JUGADOR 2' : mode === 'tower' ? 'TORNEO: 8 RIVALES' : p2 ? 'CPU' : 'CPU · AL AZAR'} />
      </div>
      <div className="lom-select-bar">
        <button type="button" className="lom-ghost" onClick={() => { if (picking === 1) { setPicking(0); setPicks(p => [p[0], null]); } else setScreen('title'); }}>‹ Volver</button>
        {mode !== 'multi' && <div className="lom-chips" role="group" aria-label="Dificultad">{DIFFICULTY_NAMES.map((n, i) => <button type="button" key={n} aria-pressed={difficulty === i} className={difficulty === i ? 'on' : ''} onClick={() => setDifficulty(i as Difficulty)}>{n}</button>)}</div>}
        {mode === 'battle' && p1 && <button type="button" className="lom-ghost" data-testid="lom-pick-rival" onClick={() => { setPicking(picking === 1 ? 0 : 1); if (picking === 1) setPicks(p => [p[0], null]); }}>{picking === 1 ? 'Rival al azar' : 'Elegir rival'}</button>}
        <button type="button" className="lom-go" data-testid="lom-confirm" disabled={!p1 || (mode === 'multi' && picking === 1 && !p2)} onClick={confirm}>
          {!p1 ? 'Elegí una máquina' : mode === 'multi' && !p2 ? 'Ahora el jugador 2 ▶' : mode === 'tower' ? 'Al torneo ▶' : '¡A pelear! ▶'}</button>
      </div>
      <p className="lom-help">Flechas para moverte · ENTER para elegir (dos veces para confirmar) · o tocá una máquina</p>
    </div>}

    {screen === 'ladder' && p1 && <div className="lom-ladder">
      <h1 className="lom-metal lom-heading">TORNEO</h1>
      <div className="lom-tower" aria-label="Rivales del torneo">
        {tower.map((id, i) => ({ id, i })).reverse().map(({ id, i }) => <div key={id} className={`lom-rung${i === level ? ' lom-rung--now' : ''}${i < level ? ' lom-rung--done' : ''}`} style={{ ['--lom-c' as string]: MACHINES[id].color }} data-testid={`lom-rung-${i}`}>
          <span className="lom-rung-n">{i + 1}</span><MachineArt id={id} flip /><b>{MACHINES[id].name}</b><small>{DIFFICULTY_NAMES[towerDiff(i)]}</small>
          {i < level && <em>✔</em>}{i === level && <span className="lom-you"><MachineArt id={p1} /></span>}
        </div>)}
      </div>
      <div className="lom-select-bar">
        <button type="button" className="lom-ghost" onClick={() => setScreen('title')}>Abandonar</button>
        <button type="button" className="lom-go" data-testid="lom-ladder-go" onClick={fightTower} autoFocus>Pelear contra {MACHINES[tower[level]].name} ▶</button>
      </div>
    </div>}

    {screen === 'vs' && match && <div className="lom-vs" onClick={() => setScreen('playing')}>
      <div className="lom-vs-side" style={{ ['--lom-c' as string]: defs[0].color }}><MachineArt id={ids[0]} v={1} /><h2 className="lom-metal">{names[0]}</h2><small>{sideLabel(0)}</small></div>
      <div className="lom-vs-mark">VS</div>
      <div className="lom-vs-side" style={{ ['--lom-c' as string]: defs[1].color }}><MachineArt id={ids[1]} v={1} flip /><h2 className="lom-metal">{names[1]}</h2><small>{sideLabel(1)}</small></div>
    </div>}

    {(screen === 'playing' || screen === 'paused' || screen === 'result') && match && <div className="lom-play">
      <canvas ref={canvasRef} className="lom-canvas" aria-label="Partida de Land of Machines" role="img" data-testid="lom-canvas"
        onPointerMove={e => onCanvasPointer(e, 'move')} onPointerDown={e => onCanvasPointer(e, 'down')} onPointerUp={e => onCanvasPointer(e, 'up')} onPointerLeave={() => { pointer.current.fire = false; pointer.current.fire2 = false; }} />
      {hud && <div className="lom-hud">
        {[0, 1].map(i => { const m = { id: ids[i], def: defs[i] }, hp = hud.hp[i]; return <div key={i} className={`lom-hud-side lom-hud-side--${i + 1}${hud.hit[i] ? ' lom-hud-side--hit' : ''}`} style={{ ['--lom-c' as string]: m.def.color }} data-testid={`lom-hud-${i}`}>
          <div className="lom-face"><MachineArt id={m.id} flip={i === 1} /></div>
          <div className="lom-hud-info">
            <div className="lom-hud-name"><b>{m.def.name}</b><small>{sideLabel(i as 0 | 1)}</small></div>
            <div className="lom-life" role="meter" aria-label={`Vida de ${m.def.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.ceil(hp)}><i style={{ width: `${hp}%` }} className={hp < 25 ? 'low' : hp < 50 ? 'mid' : ''} /><span data-testid={`lom-life-${i}`}>{Math.ceil(hp)}%</span></div>
            <div className="lom-meters">
              {m.def.mobility !== 'wheels' && <span className="lom-fuel" title="Propulsor"><i style={{ width: `${hud.fuel[i] * 100}%` }} /></span>}
              <span className={`lom-cd${hud.cd[i][0] <= 0 ? ' ready' : ''}`}><i style={{ width: `${(1 - hud.cd[i][0]) * 100}%` }} />MISIL</span>
              <span className={`lom-cd${hud.cd[i][1] <= 0 ? ' ready' : ''}`}><i style={{ width: `${(1 - hud.cd[i][1]) * 100}%` }} />ESPECIAL</span>
            </div>
          </div>
        </div>; })}
        <div className="lom-hud-mid"><span>{stageTitle}</span><button type="button" className="lom-pause" aria-label="Pausa" onClick={() => setScreen(screen === 'paused' ? 'playing' : 'paused')}>II</button></div>
      </div>}
      {hud?.phase === 'intro' && <div className="lom-banner" role="status">¡LISTOS!</div>}
      {hud?.phase === 'fight-go' && <div className="lom-banner lom-banner--go" role="status">¡A PELEAR!</div>}
      {hud?.phase === 'ko' && <div className="lom-banner lom-banner--ko" role="status">K.O.</div>}
      {hint && screen === 'playing' && !touch && <div className="lom-hint">{mode === 'multi'
        ? <>J1: A D · W propulsor · Q E mira · F misil · G especial &nbsp;|&nbsp; J2: ← → · ↑ propulsor · I K mira · L misil · Ñ especial</>
        : <>← → moverse · ↑ propulsor · W S o mouse: mira · ESPACIO o clic: misil · F o clic derecho: especial · ESC pausa</>}</div>}
      {touch && screen === 'playing' && <div className="lom-touch">
        <div className="lom-touch-l"><button type="button" aria-label="Izquierda" {...hold('ArrowLeft')}>◀</button><button type="button" aria-label="Propulsor" {...hold('ArrowUp')}>▲</button><button type="button" aria-label="Derecha" {...hold('ArrowRight')}>▶</button></div>
        <div className="lom-touch-r"><div><button type="button" aria-label="Subir mira" {...hold('KeyW')}>⤴</button><button type="button" aria-label="Bajar mira" {...hold('KeyS')}>⤵</button></div><button type="button" className="lom-touch-fire" aria-label="Misil" {...hold('Space')}>MISIL</button><button type="button" className="lom-touch-fire lom-touch-fire--2" aria-label="Especial" {...hold('KeyF')}>ESP.</button></div>
      </div>}
      {screen === 'paused' && <div className="lom-overlay" role="dialog" aria-label="Pausa"><div className="lom-card"><h2 className="lom-metal">Pausa</h2>
        <button type="button" className="lom-go" onClick={() => setScreen('playing')} autoFocus>Seguir ▶</button>
        <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; setScreen('title'); }}>Salir al menú</button></div></div>}
      {screen === 'result' && result && <div className="lom-overlay" role="dialog" aria-label="Resultado"><div className="lom-card lom-result" style={{ ['--lom-c' as string]: defs[result.winner].color }}>
        <div className="lom-result-art"><MachineArt id={ids[result.winner]} v={1} /></div>
        <h2 className="lom-metal">{mode === 'multi' ? `¡GANA EL JUGADOR ${result.winner + 1}!` : result.winner === 0 ? '¡GANASTE!' : '¡PERDISTE!'}</h2>
        <p>{names[result.winner]} queda en pie con {Math.ceil(result.stats[result.winner].hp)}% de vida.</p>
        <table className="lom-table"><thead><tr><th /><th>{names[0]}</th><th>{names[1]}</th></tr></thead><tbody>
          <tr><td>Daño hecho</td><td>{result.stats[0].dmg}%</td><td>{result.stats[1].dmg}%</td></tr>
          <tr><td>Misiles</td><td>{result.stats[0].shots}</td><td>{result.stats[1].shots}</td></tr>
          <tr><td>Vida</td><td>{result.stats[0].hp}%</td><td>{result.stats[1].hp}%</td></tr></tbody></table>
        <div className="lom-row">
          {mode === 'tower' && result.winner === 0 && <button type="button" className="lom-go" data-testid="lom-next" onClick={nextTower} autoFocus>{level + 1 >= TOWER_SIZE ? '¡Ver el trofeo! ▶' : 'Siguiente rival ▶'}</button>}
          {mode === 'tower' && result.winner !== 0 && <button type="button" className="lom-go" onClick={fightTower} autoFocus>Reintentar ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-go" data-testid="lom-rematch" onClick={() => startFight(ids[0], ids[1], match.diff)} autoFocus>Revancha ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-ghost" onClick={() => openSelect(mode)}>Elegir otras máquinas</button>}
          <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; setScreen('title'); }}>Menú</button>
        </div>
      </div></div>}
    </div>}

    {screen === 'champion' && p1 && <div className="lom-title" style={{ backgroundImage: `url(${posterImg})` }}><div className="lom-card lom-result" style={{ ['--lom-c' as string]: MACHINES[p1].color }}>
      <div className="lom-trophy">🏆</div><div className="lom-result-art"><MachineArt id={p1} v={1} /></div>
      <h2 className="lom-metal">¡CAMPEÓN DEL TORNEO!</h2><p>{MACHINES[p1].name} venció a las {TOWER_SIZE} máquinas.</p>
      <div className="lom-row"><button type="button" className="lom-go" onClick={() => openSelect('tower')} autoFocus>Otro torneo ▶</button><button type="button" className="lom-ghost" onClick={() => setScreen('title')}>Menú</button></div>
    </div></div>}
  </section>;
}
