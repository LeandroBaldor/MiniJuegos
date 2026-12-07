// Land of Machines: menú con la estética de Land of Warriors (Batalla, Multijugador, Torneo), elección de las
// máquinas de cada lado (cantidad y cuáles) en una grilla de 4 × 4 con la máquina grande al costado, piedra, papel o
// tijera de Kombat Penales (el que gana empieza), el cuadro del torneo (se arranca abajo y se sube venciendo a cada
// equipo rival, como en Mortal Kombat) y la partida por turnos, con el menú de la derecha (armas y equipos).
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useFitScreen } from './fitScreen';
import { MACHINES, MACHINE_IDS, MOBILITY_TEXT, machineStats, type MachineId } from './landMachinesData';
import { ROLE_LABEL, roleOf, STRAT_LABEL, AIM_MAX, AIM_MIN, DIFFICULTY_NAMES, MAX_TEAM, ACTIONS, MOVE_MAX, POWER_MIN, SUDDEN_TURN, TURN_T, activeMachine, alive, boxOf, canSelect, selectMachine, muzzleOf, newGame, stepGame, teamHp, focusOf, type Difficulty, type Game, type Input, type Team } from './landMachinesSim';
import { baseZoom, clampCam, clampK, drawGame, preloadMachineImages, screenToWorld, TEAM_COLORS, type Cam } from './landMachinesArt';
import { lomThrust, playLomAlarm, playLomButton, playLomEvents, preloadLomSounds, setLomLoop, stopLomLoops, unlockLom } from './landMachinesSound';
import { STAGES } from './landMachinesStages';
import { preloadStagePhoto } from './landMachinesArt';
// las miniaturas de los escenarios (la pantalla para elegir escenario, corrección 9)
const MINIS = import.meta.glob('./assets/land-machines/fondos/mini-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const miniOf = (i: number) => MINIS[`./assets/land-machines/fondos/mini-${String(i).padStart(2, '0')}.webp`];
// La vista grande del escenario elegido, abajo de las miniaturas (corrección 11): se ven bien las construcciones.
const PREVIEWS = import.meta.glob('./assets/land-machines/fondos/vista-*.webp', { query: '?url', import: 'default' }) as Record<string, () => Promise<string>>;
function StagePreview({ stage }: { stage: number | 'random' }) {
  const [url, setUrl] = useState<{ stage: number; src: string } | null>(null);
  useEffect(() => {
    if (stage === 'random') return;
    let alive = true;
    const load = PREVIEWS[`./assets/land-machines/fondos/vista-${String(stage).padStart(2, '0')}.webp`];
    if (load) void load().then(src => { if (alive) setUrl({ stage, src }); });
    return () => { alive = false; };
  }, [stage]);
  const st = stage === 'random' ? null : STAGES[stage];
  const src = stage !== 'random' && url?.stage === stage ? url.src : stage !== 'random' ? miniOf(stage) : null;
  return <figure className="lom-stage-preview" data-testid="lom-stage-preview">
    {src ? <img src={src} alt={`Escenario ${st!.name}`} /> : <span className="lom-stage-preview-random">🎲<small>Te toca uno cualquiera de los 15</small></span>}
    <figcaption><b>{st ? `${stage}. ${st.name}` : 'Al azar'}</b></figcaption>
  </figure>;
}
// Solo los 15 escenarios (corrección 12: sin la Refinería en llamas, que queda solo en el código) y al azar
const STAGE_CHOICES: (number | 'random')[] = [...Array.from({ length: STAGE_COUNT - 1 }, (_, i) => i + 1), 'random'];
import { STAGE_COUNT } from './landMachinesWorld';
import { preloadLandSounds, resetLandGameMusic, resetLandRain, setLandGameMusic, setLandMenuMusic, setLandRain } from './landAudio';
import rainSound from './assets/land-machines/rain-thunder.mp3';
import { HAND_KEYS, RPS_STEP, RpsBox, type Rps } from './KombatPenaltiesGame';
import { cpuHand, rpsWinner, type Hand } from './kombatPenalties';
import { playPenArm } from './sounds';
import posterImg from './assets/land-machines/poster.webp';
import homeBg from './assets/land-machines/fondos/fondo-05.webp';
import './landMachines.css';

type Mode = 'battle' | 'multi' | 'tower';
type Screen = 'title' | 'controls' | 'select' | 'stages' | 'ladder' | 'rps' | 'vs' | 'playing' | 'paused' | 'result' | 'champion';
const REC_KEY = 'escritorio-personal-juegos:land-machines';
const MENU_VOL = 0.6 * 1.2 * 1.2, GAME_VOL = 0.22 * 1.5; // la música de Land of Warriors (0,6 y 0,22) más fuerte (el menú, +20% dos veces)
const RAIN_VOL = 0.55; // lluvia y truenos de fondo (corrección 11)
// Lo que elige la persona en el menú de la derecha (se guarda): ayudas arriba de la máquina y música de la partida.
const PREF_KEY = 'escritorio-personal-juegos:land-machines-opciones';
function readPrefs(): { helps: boolean; music: boolean } { try { return { helps: true, music: true, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') }; } catch { return { helps: true, music: true }; } }
// La fuerza del disparo según la distancia del mouse (o el dedo) al cañón: cerca del cañón la curva llega más lejos y,
// a medida que se aleja, más corta (corrección 4). Para que no sea tan sensible (corrección 5) el recorrido es largo:
// de POWER_NEAR a POWER_FAR del tamaño del escenario en la pantalla, y la fuerza se acomoda suave.
export const POWER_NEAR = 0.1, POWER_FAR = 0.85;
export function powerFromDistance(d: number, size = 1000) { const k = Math.max(0, Math.min(1, (d - POWER_NEAR * size) / ((POWER_FAR - POWER_NEAR) * size))); return 1 - k * (1 - POWER_MIN); }
export const ZOOM_MIN = 1, ZOOM_MAX = 3.2; // (corrección 15: solo acercar desde la cámara de arranque)
export const TOWER_SIZE = 8;
export interface LomRecord { wins: number; losses: number; cups: number }
export function readLomRecord(): LomRecord {
  try { const v = JSON.parse(localStorage.getItem(REC_KEY) ?? 'null'); return v && typeof v === 'object' ? { wins: 0, losses: 0, cups: 0, ...v } : { wins: 0, losses: 0, cups: 0 }; } catch { return { wins: 0, losses: 0, cups: 0 }; }
}
function saveRecord(f: (r: LomRecord) => LomRecord) { try { localStorage.setItem(REC_KEY, JSON.stringify(f(readLomRecord()))); } catch { /* sin almacenamiento */ } }

// Las teclas (iguales para todos: por turnos juega uno a la vez).
const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp'], aimUp: ['KeyW'], aimDown: ['KeyS'], fire: ['Space', 'Enter'] };
const WEAPON_KEYS: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
function readKeys(k: Set<string>, taps: Set<string>): Input {
  const on = (list: string[]) => list.some(c => k.has(c) || taps.has(c));
  return { left: on(KEYS.left), right: on(KEYS.right), up: on(KEYS.up), aimUp: on(KEYS.aimUp), aimDown: on(KEYS.aimDown), fire: KEYS.fire.some(c => taps.has(c)), weapon: null, aimTo: null };
}
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const pad = (n: number) => String(n).padStart(2, '0');
const randomTeam = (n: number) => Array.from({ length: n }, () => pick(MACHINE_IDS));

function MachineArt({ id, v = 0, flip = false, className = '' }: { id: MachineId; v?: 0 | 1; flip?: boolean; className?: string }) {
  return <img className={`lom-art ${className}${flip ? ' lom-flip' : ''}`} src={MACHINES[id].img[v]} alt="" draggable={false} />;
}
// El fondo del menú de inicio (corrección 12): las 16 máquinas ocupando toda la pantalla, 8 a la izquierda apuntando a la
// derecha y 8 a la derecha apuntando a la izquierda (las de atrás más chicas). [x, abajo, ancho] en % de la pantalla.
// (corrección 15) cada máquina en su lugar de una grilla de 2 × 4 por lado: se ven todas completas, sin encimarse
function Army() {
  return <div className="lom-army" aria-hidden="true">
    {[0, 1].map(side => <div key={side} className={`lom-army-side lom-army-side--${side}`}>
      {MACHINE_IDS.slice(side * 8, side * 8 + 8).map((id, n) => <div key={id} className="lom-army-cell">
        <img src={MACHINES[id].img[0]} alt="" draggable={false} className={`lom-army-m lom-army-m--${side}`} style={{ animationDelay: `${-((n + side * 8) * 0.37) % 3}s` }} />
      </div>)}
    </div>)}
  </div>;
}
function StatBars({ id }: { id: MachineId }) {
  const s = machineStats(MACHINES[id]);
  return <div className="lom-stats">{([['POTENCIA', s.potencia], ['ALCANCE', s.alcance], ['VELOCIDAD', s.velocidad], ['BLINDAJE', s.blindaje], ['VUELO', s.vuelo]] as [string, number][]).map(([n, v]) =>
    <div key={n}><span>{n}</span><i><b style={{ width: `${v}%` }} /></i><em>{v}</em></div>)}</div>;
}
function Preview({ id }: { id: MachineId }) {
  const d = MACHINES[id];
  return <section className="lom-preview" style={{ ['--lom-c' as string]: d.color }} aria-label={`Máquina ${d.name}`}>
    <div className="lom-big"><MachineArt id={id} /></div>
    <div className="lom-preview-head"><small>{pad(d.num)}</small><h2>{d.name}</h2><p>{MOBILITY_TEXT[d.mobility]}</p></div>
    <StatBars id={id} />
    <ol className="lom-weapon-list">{d.weapons.map((w, i) => <li key={w.name} style={{ ['--lom-w' as string]: w.glow }}><kbd>{i + 1}</kbd><b>{w.name}</b><span>{w.text}</span></li>)}</ol>
  </section>;
}
// Los cuadrados de un equipo: cada máquina con su porcentaje abajo.
function TeamSquares({ ids, hp, active, team, onRemove, onPick, empty = 0, label }: { ids: MachineId[]; hp?: number[]; active?: number; team: Team; onRemove?: (k: number) => void; onPick?: (k: number) => void; empty?: number; label: string }) {
  return <div className="lom-squares" style={{ ['--lom-team' as string]: TEAM_COLORS[team] }} aria-label={label}>
    {ids.map((id, k) => {
      const v = hp ? Math.ceil(hp[k]) : null, dead = v !== null && v <= 0;
      const inner = <><span className="lom-sq-face"><MachineArt id={id} flip={team === 1} /></span><b>{v === null ? MACHINES[id].name : dead ? '✖' : `${v}%`}</b></>;
      return onRemove
        ? <button type="button" key={k} className="lom-sq" title={`Sacar ${MACHINES[id].name}`} aria-label={`Sacar ${MACHINES[id].name}`} onClick={() => onRemove(k)} data-testid={`lom-slot-${team}-${k}`}>{inner}</button>
        : onPick && !dead ? <button type="button" key={k} className={`lom-sq lom-sq--pick${active === k ? ' lom-sq--active' : ''}`} title={`Atacar con ${MACHINES[id].name}`} aria-label={`Atacar con ${MACHINES[id].name}`} aria-pressed={active === k} onClick={() => onPick(k)} data-testid={`lom-sq-${team}-${k}`}>{inner}</button>
        : <div key={k} className={`lom-sq${dead ? ' lom-sq--dead' : ''}${active === k ? ' lom-sq--active' : ''}`} data-testid={`lom-sq-${team}-${k}`}>{inner}</div>;
    })}
    {Array.from({ length: empty }, (_, k) => <div key={'e' + k} className="lom-sq lom-sq--empty"><span className="lom-sq-face">?</span><b>—</b></div>)}
  </div>;
}

function Bar({ title, record, onBack }: { title: string; record: LomRecord; onBack: () => void }) {
  return <div className="lom-bar">
    <button type="button" className="runner-back lom-back" onClick={onBack}>‹ Volver</button>
    <h1 className="lom-logo">{title}</h1>
    <span className="lom-record">{record.wins + record.losses > 0 && <>Récord <b>{record.wins}G {record.losses}P</b>{record.cups > 0 && <> · 🏆 {record.cups}</>}</>}</span>
  </div>;
}

interface Hud { phase: string; turnLeft: number; active: number; turnTeam: Team; weapon: number; hp: number[]; team: [number, number]; turns: number; move: Game['move']; actions: number; acts: Game['acts']; moveLeft: number; power: number; mine: number; strat: string | null }
interface Banner { id: number; text: string; kind: 'turn' | 'dead' | 'sudden' | 'ko' | 'go' }

export function LandOfMachines() {
  const fit = useFitScreen({ grips: false });
  const [screen, setScreen] = useState<Screen>('title');
  const [mode, setMode] = useState<Mode>('battle');
  const [counts, setCounts] = useState<[number, number]>([3, 3]);
  const [teams, setTeams] = useState<[MachineId[], MachineId[]]>([[], []]);
  const [picking, setPicking] = useState<Team>(0);
  const [cursor, setCursor] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [tower, setTower] = useState<MachineId[][]>([]);
  const [level, setLevel] = useState(0);
  const [match, setMatch] = useState<{ teams: [MachineId[], MachineId[]]; diff: Difficulty; first: Team; stage: number } | null>(null);
  // el escenario elegido en la selección (o al azar); en el torneo, cada pelea en uno al azar (corrección 8)
  const [stagePick, setStagePick] = useState<number | 'random'>('random');
  const stagePickRef = useRef(stagePick);
  useEffect(() => { stagePickRef.current = stagePick; }, [stagePick]);
  const [rps, setRpsState] = useState<Rps | null>(null);
  const [result, setResult] = useState<{ winner: Team; dmg: [number, number]; standing: [number, number]; shots: [number, number] } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [touch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  const [prefs, setPrefsState] = useState(readPrefs);
  const setPrefs = (p: Partial<typeof prefs>) => setPrefsState(o => { const n = { ...o, ...p }; try { localStorage.setItem(PREF_KEY, JSON.stringify(n)); } catch { /* sin almacenamiento */ } return n; });
  const signRef = useRef<HTMLDivElement | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const aiming = useRef(false); // con el dedo: está apuntando (no moviendo la cámara)
  const gameRef = useRef<Game | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keys = useRef(new Set<string>());
  const taps = useRef(new Set<string>());
  const weaponPick = useRef<number | null>(null);
  const cam = useRef<Cam>({ x: 600, y: 900, k: 0.8 });
  const zoom = useRef(1);
  const manual = useRef(0); // hasta cuándo la cámara queda donde la dejó la persona
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const pointer = useRef<{ x: number; y: number; on: boolean }>({ x: 0, y: 0, on: false });
  const screenRef = useRef(screen);
  const modeRef = useRef(mode);
  const rpsRef = useRef<Rps | null>(null);
  const rpsTimers = useRef<number[]>([]);
  useEffect(() => { screenRef.current = screen; modeRef.current = mode; }, [screen, mode]);
  const record = readLomRecord();

  useEffect(() => { preloadMachineImages(); preloadLomSounds(); preloadLandSounds(); }, []);
  // la música: la misma de Land of Warriors, la del menú en los menús y la de la partida en la partida
  // (los navegadores la dejan sonar después del primer toque, por eso se vuelve a intentar)
  useEffect(() => {
    const inGame = screen === 'vs' || screen === 'playing' || screen === 'paused' || screen === 'result';
    // (más fuerte que en Land of Warriors: el menú un 20% y la partida un 50%, corrección 3)
    // en los escenarios con lluvia, además, lluvia y truenos (corrección 11)
    const rainy = inGame && !!match && STAGES[match.stage]?.weather === 'rain';
    const update = () => {
      setLandMenuMusic(!inGame, MENU_VOL);
      if (inGame) setLandGameMusic(!document.hidden, !prefs.music, GAME_VOL); else resetLandGameMusic();
      if (rainy) setLandRain(rainSound, !document.hidden && prefs.music, RAIN_VOL); else resetLandRain();
    };
    update();
    const id = setInterval(update, 1500);
    window.addEventListener('pointerdown', update); window.addEventListener('keydown', update); document.addEventListener('visibilitychange', update);
    return () => { clearInterval(id); window.removeEventListener('pointerdown', update); window.removeEventListener('keydown', update); document.removeEventListener('visibilitychange', update); };
  }, [screen, prefs.music, match]);
  useEffect(() => () => { setLandMenuMusic(false); resetLandGameMusic(); resetLandRain(); lomThrust(false); stopLomLoops(); rpsTimers.current.forEach(t => clearTimeout(t)); }, []);

  const go = useCallback((s: Screen) => { screenRef.current = s; setScreen(s); }, []);
  const showBanner = useCallback((text: string, kind: Banner['kind']) => setBanner({ id: Math.random(), text, kind }), []);
  useEffect(() => { if (!banner) return; const id = setTimeout(() => setBanner(null), banner.kind === 'turn' ? 1400 : 1800); return () => clearTimeout(id); }, [banner]);

  // ------------------------------------------------------------- Empezar una partida (después del piedra, papel o tijera)
  const startFight = useCallback((t: [MachineId[], MachineId[]], diff: Difficulty, first: Team) => {
    const sp = stagePickRef.current, stage = sp === 'random' || modeRef.current === 'tower' ? 1 + Math.floor(Math.random() * (STAGE_COUNT - 1)) : sp;
    const g = newGame(t, [true, modeRef.current === 'multi'], diff, first, Date.now(), stage);
    gameRef.current = g;
    const m = g.ms.find(o => o.team === first)!;
    cam.current = { x: m.x, y: m.y - 120, k: 0.8 }; manual.current = 0; zoom.current = 1;
    setMatch({ teams: t, diff, first, stage });
    keys.current.clear(); taps.current.clear(); setResult(null); setBanner(null);
    if (import.meta.env.DEV) { (window as unknown as { __lom?: Game }).__lom = g; (window as unknown as { __lomCam?: typeof cam }).__lomCam = cam; }
    go('vs');
  }, [go]);

  // ------------------------------------------------------------- Piedra, papel o tijera (como en Kombat Penales; el que gana empieza)
  const setRps = useCallback((r: Rps | null) => { rpsRef.current = r; setRpsState(r); }, []);
  const later = (ms: number, f: () => void) => { rpsTimers.current.push(window.setTimeout(f, ms)); };
  const pending = useRef<{ teams: [MachineId[], MachineId[]]; diff: Difficulty } | null>(null);
  const [rpsTeams, setRpsTeams] = useState<[MachineId[], MachineId[]] | null>(null);
  const startRps = useCallback(() => { setRps({ stage: 'pick', picker: 0, hands: [null, modeRef.current === 'multi' ? null : cpuHand(Math.random)], frame: 0, winner: null, cpuOrder: null }); }, [setRps]);
  const beginRps = useCallback((t: [MachineId[], MachineId[]], diff: Difficulty) => {
    pending.current = { teams: t, diff }; setRpsTeams(t); rpsTimers.current.forEach(x => clearTimeout(x)); rpsTimers.current = [];
    startRps(); go('rps');
  }, [startRps, go]);
  const pickHand = useCallback((h: Hand) => {
    const r = rpsRef.current; if (!r || r.stage !== 'pick') return;
    playLomButton();
    const hands: [Hand | null, Hand | null] = [...r.hands]; hands[r.picker] = h;
    if (modeRef.current === 'multi' && r.picker === 0) { setRps({ ...r, hands, picker: 1 }); return; }
    setRps({ ...r, hands, stage: 'anim', frame: 0 });
    for (let f = 1; f <= 5; f++) later(f * RPS_STEP, () => { const cur = rpsRef.current; if (!cur) return; setRps({ ...cur, frame: f }); playPenArm(f === 5); });
    later(5 * RPS_STEP + 1400, () => {
      const cur = rpsRef.current; if (!cur) return;
      const w = rpsWinner(hands[0]!, hands[1]!);
      if (w === null) { startRps(); return; }
      setRps({ ...cur, stage: 'order', winner: w, cpuOrder: 'first' });
      later(1800, () => { const p = pending.current; setRps(null); if (p) startFight(p.teams, p.diff, w); });
    });
  }, [setRps, startRps, startFight]);

  const towerDiff = (lv: number): Difficulty => Math.min(2, difficulty + (lv >= TOWER_SIZE - 2 ? 1 : 0)) as Difficulty;
  const fightTower = useCallback(() => { beginRps([teams[0], tower[level]], towerDiff(level)); }, [teams, tower, level, beginRps]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------- VS: dos segundos y arranca
  useEffect(() => { if (screen !== 'vs') return; const id = setTimeout(() => go('playing'), 2300); return () => clearTimeout(id); }, [screen, go]);

  // ------------------------------------------------------------- Teclado
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      unlockLom();
      const s = screenRef.current;
      if (s === 'rps') { const h = HAND_KEYS[e.code]; if (h) { e.preventDefault(); pickHand(h); } return; }
      if (s === 'playing' || s === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') { go(s === 'playing' ? 'paused' : 'playing'); keys.current.clear(); return; }
        if (s !== 'playing') return;
        if (WEAPON_KEYS[e.code] !== undefined) { weaponPick.current = WEAPON_KEYS[e.code]; return; }
        if (e.code === 'Tab' || e.code === 'KeyQ' || e.code === 'KeyE') { e.preventDefault(); const g = gameRef.current, m = g && activeMachine(g); if (m) weaponPick.current = (m.weapon + (e.code === 'KeyQ' ? 3 : 1)) % 4; return; }
        keys.current.add(e.code); if (!e.repeat) taps.current.add(e.code);
        if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter') e.preventDefault();
        if (e.code.startsWith('Arrow') || e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'KeyW' || e.code === 'KeyS') manual.current = 0;
        return;
      }
      if (s === 'vs' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); go('playing'); }
    };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); };
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [go, pickHand]);

  // ------------------------------------------------------------- El bucle de la partida
  const finish = (g: Game) => {
    const winner = g.winner ?? 0, by = (t: Team) => g.ms.filter(m => m.team === t);
    setResult({ winner, dmg: [0, 1].map(t => Math.round(by(t as Team).reduce((s, m) => s + m.dmgDone, 0))) as [number, number], standing: [0, 1].map(t => by(t as Team).filter(m => !m.dead).length) as [number, number], shots: [0, 1].map(t => by(t as Team).reduce((s, m) => s + m.shots, 0)) as [number, number] });
    if (modeRef.current !== 'multi') saveRecord(r => ({ ...r, wins: r.wins + (winner === 0 ? 1 : 0), losses: r.losses + (winner === 0 ? 0 : 1) }));
    go('result');
  };
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused' && screen !== 'result') return;
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0, last = performance.now(), hudT = 0, acc = 0, alarmSec = 0, smoothPower = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const g = gameRef.current; if (!g) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const act = activeMachine(g);
      if (screenRef.current === 'playing' || screenRef.current === 'result') {
        const inp = readKeys(keys.current, taps.current);
        taps.current.clear();
        if (weaponPick.current !== null) { inp.weapon = weaponPick.current; weaponPick.current = null; }
        // con el mouse se apunta (solo la persona, en su turno)
        // con el mouse (o el dedo) se apunta: la dirección da el ángulo y la distancia al cañón, la fuerza
        if (act && g.humans[act.team] && pointer.current.on && (touch ? aiming.current : !drag.current?.moved)) {
          const [wx, wy] = screenToWorld(cam.current, w, h, pointer.current.x, pointer.current.y), [mx, my] = muzzleOf(act);
          const c = cam.current, sx = (mx - c.x) * c.k + w / 2, sy = (my - c.y) * c.k + h / 2;
          const dist = Math.hypot(pointer.current.x - sx, pointer.current.y - sy);
          if (!inp.aimUp && !inp.aimDown && dist > 28) { // (muy cerca del cañón el ángulo salta: no se mueve)
            inp.aimTo = Math.max(AIM_MIN, Math.min(AIM_MAX, Math.atan2(my - wy, Math.abs(wx - mx)) * 180 / Math.PI));
            const target = powerFromDistance(dist, Math.max(w, h));
            smoothPower = smoothPower < 0 ? act.power : smoothPower + (target - smoothPower) * Math.min(1, dt * 9);
            inp.aimPower = smoothPower;
            if (Math.abs(wx - mx) > 24) inp.faceTo = wx > mx ? 1 : -1;
          }
        }
        acc += dt;
        while (acc >= 1 / 120) {
          stepGame(g, 1 / 120, [inp, inp]); acc -= 1 / 120;
          inp.fire = false; inp.weapon = null;
          playLomEvents(g.events);
          for (const e of g.events) {
            if (e.type === 'select') manual.current = 0;
            else if (e.type === 'turn') { manual.current = 0; const m = g.ms[e.i], who = modeRef.current === 'multi' ? `JUGADOR ${e.team + 1}` : e.team === 0 ? 'TU TURNO' : 'TURNO DE LA COMPUTADORA'; showBanner(`${who} · ${m.def.name}`, 'turn'); }
            else if (e.type === 'dead') showBanner(`¡${g.ms[e.i].def.name} destruida!`, 'dead');
            else if (e.type === 'sudden') showBanner('¡MUERTE SÚBITA!', 'sudden');
            else if (e.type === 'ko') showBanner('K.O.', 'ko');
            else if (e.type === 'fight') showBanner('¡A PELEAR!', 'go');
            else if (e.type === 'launch' || e.type === 'second') manual.current = 0;
          }
        }
        // alarma en los últimos 5 segundos del turno (una vez por segundo)
        const sec = g.phase === 'turn' ? Math.ceil(g.turnLeft) : 0;
        if (sec >= 1 && sec <= 5 && sec !== alarmSec && screenRef.current === 'playing') playLomAlarm(sec);
        alarmSec = sec;
        lomThrust(g.ms.some(m => m.thrusting && !m.dead));
        // el motor del tanque o el ruido de la máquina mientras se mueve (corrección 15)
        const mover = g.ms.find(m => m.moving && !m.dead), tank = !!mover && mover.def.mobility === 'wheels', clip = mover ? mover.def.num % 3 : -1;
        setLomLoop('tank', tank, 0.6);
        for (let c = 0; c < 3; c++) setLomLoop(`m${c}`, !!mover && !tank && clip === c, 0.55);
        if (g.phase === 'done' && screenRef.current === 'playing') finish(g);
      } else { lomThrust(false); stopLomLoops(); }
      // cámara: sigue lo que vuela, las explosiones o la máquina de turno (salvo que la persona la haya movido)
      const base = clampK(baseZoom(w, h) * zoom.current, w, h);
      if (performance.now() > manual.current) {
        const [fx, fy] = focusOf(g), c = cam.current, k = Math.min(1, dt * 3.2);
        cam.current = clampCam({ x: c.x + (fx - c.x) * k, y: c.y + (fy - 60 - c.y) * k, k: c.k + (base - c.k) * Math.min(1, dt * 4) }, w, h);
      } else cam.current = clampCam({ ...cam.current, k: cam.current.k + (base - cam.current.k) * Math.min(1, dt * 4) }, w, h);
      drawGame(ctx, g, w, h, dpr, cam.current, !!act && g.humans[act.team]);
      // las ayudas, arriba de la cabeza de la máquina que juega
      const sign = signRef.current;
      if (sign && act && !act.dead) {
        const b = boxOf(act), c = cam.current, sx = ((b.x0 + b.x1) / 2 - c.x) * c.k + w / 2, sy = (b.y0 - c.y) * c.k + h / 2 - 46;
        const half = sign.offsetWidth / 2, top = sign.offsetHeight, left = Math.max(half + 6, Math.min(w - half - 6, sx)) - half;
        sign.style.transform = `translate(${left}px, ${Math.max(6, Math.min(h - top - 6, sy - top))}px)`;
        sign.style.setProperty('--lom-ax', `${Math.max(12, Math.min(half * 2 - 12, sx - left))}px`); // la puntita apunta a la máquina
      }
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.08;
        setHud({ phase: g.phase, turnLeft: g.turnLeft, active: g.active, turnTeam: g.turnTeam, weapon: act?.weapon ?? 0, hp: g.ms.map(m => m.hp), team: [teamHp(g, 0), teamHp(g, 1)], turns: g.turns, move: g.move, actions: g.actions, acts: g.acts.slice(), moveLeft: g.moveLeft, power: act?.power ?? 1, mine: alive(g, g.turnTeam).length, strat: g.strat && !g.humans[g.turnTeam] && g.difficulty > 0 && act ? `${ROLE_LABEL[roleOf(act)]} · ${STRAT_LABEL[g.strat.name]}` : null });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextTower = () => {
    if (level + 1 >= TOWER_SIZE) { saveRecord(r => ({ ...r, cups: r.cups + 1 })); go('champion'); return; }
    setLevel(level + 1); go('ladder');
  };

  // ------------------------------------------------------------- Elegir las máquinas
  const full = (t: Team) => teams[t].length >= counts[t];
  const add = (idx: number) => {
    const id = MACHINE_IDS[idx];
    let t = picking;
    if (full(t)) { if (t === 0 && mode !== 'tower' && !full(1)) { t = 1; setPicking(1); } else return; }
    const next: [MachineId[], MachineId[]] = [[...teams[0]], [...teams[1]]];
    next[t].push(id); setTeams(next);
    if (next[t].length >= counts[t] && t === 0 && (mode === 'multi' || (mode === 'battle' && next[1].length < counts[1]))) setPicking(1);
  };
  const remove = (t: Team, k: number) => { setTeams(ts => { const n: [MachineId[], MachineId[]] = [[...ts[0]], [...ts[1]]]; n[t].splice(k, 1); return n; }); setPicking(t); };
  const setCount = (t: Team, n: number) => { setCounts(c => (t === 0 ? [n, c[1]] : [c[0], n])); setTeams(ts => { const out: [MachineId[], MachineId[]] = [[...ts[0]], [...ts[1]]]; out[t] = out[t].slice(0, n); return out; }); };
  const ready = full(0) && (mode !== 'multi' || full(1));
  const fillRandom = () => setTeams(ts => [ts[0], [...ts[1], ...randomTeam(counts[1] - ts[1].length)]]);
  const confirm = () => {
    if (!full(0)) return;
    if (mode === 'multi' && !full(1)) { setPicking(1); return; }
    if (mode === 'tower') { setTower(Array.from({ length: TOWER_SIZE }, () => randomTeam(counts[1]))); setLevel(0); go('ladder'); return; }
    const rival = full(1) ? teams[1] : [...teams[1], ...randomTeam(counts[1] - teams[1].length)];
    setTeams([teams[0], rival]);
    go('stages'); // después de elegir las máquinas, el escenario (corrección 9)
  };
  const toBattle = () => { if (stagePick !== 'random') preloadStagePhoto(stagePick); beginRps([teams[0], teams[1]], difficulty); };
  useEffect(() => {
    if (screen !== 'select' && screen !== 'stages' && screen !== 'ladder' && screen !== 'controls') return;
    const down = (e: KeyboardEvent) => {
      if (screen === 'stages') {
        const mv: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 };
        const k = STAGE_CHOICES.indexOf(stagePick);
        if (mv[e.code] !== undefined) { e.preventDefault(); const n = k + mv[e.code]; if (n >= 0 && n < STAGE_CHOICES.length) setStagePick(STAGE_CHOICES[n]); return; }
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); toBattle(); }
        if (e.code === 'Escape') go('select');
        return;
      }
      if (screen === 'select') {
        const mv: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
        if (mv[e.code] !== undefined) { e.preventDefault(); setCursor(c => { const n = c + mv[e.code]; return n < 0 || n > 15 ? c : n; }); return; }
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (ready && (full(picking) || (mode === 'battle' && picking === 0))) confirm(); else add(cursor); }
        if (e.code === 'Backspace') { const t = teams[picking].length ? picking : 0; if (teams[t].length) remove(t, teams[t].length - 1); }
        if (e.code === 'Escape') go('title');
      } else if (screen === 'ladder' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); fightTower(); }
      else if (e.code === 'Escape') go(screen === 'ladder' ? 'select' : 'title');
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  });

  const openSelect = (m: Mode) => { unlockLom(); setMode(m); setTeams([[], []]); setPicking(0); setCursor(0); go('select'); };

  // ------------------------------------------------------------- Mouse y táctil en la partida
  const press = useCallback((code: string, on: boolean) => { if (on) { unlockLom(); keys.current.add(code); taps.current.add(code); manual.current = 0; } else keys.current.delete(code); }, []);
  const hold = (code: string) => ({
    onPointerDown: (e: RPointerEvent) => { e.preventDefault(); press(code, true); },
    onPointerUp: () => press(code, false), onPointerLeave: () => press(code, false), onPointerCancel: () => press(code, false),
  });
  // ¿Es el turno de una persona y puede apuntar? (con el dedo, un dedo apunta y dos mueven la cámara)
  const myTurn = () => { const g = gameRef.current, m = g && activeMachine(g); return !!g && !!m && g.humans[m.team] && g.phase === 'turn' && screenRef.current === 'playing'; };
  const onCanvasDown = (e: RPointerEvent<HTMLCanvasElement>) => {
    unlockLom();
    const r = e.currentTarget.getBoundingClientRect(), k = r.width / e.currentTarget.clientWidth || 1, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* (eventos sin puntero real) */ }
    if (e.pointerType === 'touch') {
      fingers.current.set(e.pointerId, { x, y });
      if (fingers.current.size === 1 && myTurn()) { aiming.current = true; drag.current = null; pointer.current = { x, y, on: true }; return; }
      aiming.current = false;
    }
    drag.current = { x, y, cx: cam.current.x, cy: cam.current.y, moved: false };
  };
  const onCanvasMove = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), k = r.width / e.currentTarget.clientWidth || 1, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    if (e.pointerType === 'touch') { if (!fingers.current.has(e.pointerId)) return; fingers.current.set(e.pointerId, { x, y }); if (aiming.current) { pointer.current = { x, y, on: true }; return; } }
    else pointer.current = { x, y, on: true };
    const d = drag.current;
    if (d) {
      if (Math.abs(x - d.x) + Math.abs(y - d.y) > 8) d.moved = true;
      if (d.moved) { cam.current = { ...cam.current, x: d.cx - (x - d.x) / cam.current.k, y: d.cy - (y - d.y) / cam.current.k }; manual.current = performance.now() + 5000; }
    }
  };
  const onCanvasUp = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') { fingers.current.delete(e.pointerId); if (aiming.current) { if (!fingers.current.size) aiming.current = false; return; } if (fingers.current.size) return; }
    const d = drag.current; drag.current = null;
    // un clic sin arrastrar dispara (en su turno)
    if (d && !d.moved && e.pointerType !== 'touch' && screenRef.current === 'playing') taps.current.add('Space');
  };
  // El zoom (corrección 5): la rueda acerca y aleja hacia donde está el mouse, suave (también el panel táctil), desde
  // ver todo el escenario hasta muy cerca; la cámara queda donde la dejó unos segundos.
  const zoomAt = useCallback((f: number, sx?: number, sy?: number) => {
    const cv = canvasRef.current; if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, base = baseZoom(w, h), c = cam.current;
    zoom.current = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom.current * f));
    const k = clampK(base * zoom.current, w, h);
    zoom.current = k / base;
    const px = sx ?? w / 2, py = sy ?? h / 2, [wx, wy] = screenToWorld(c, w, h, px, py);
    cam.current = clampCam({ x: wx - (px - w / 2) / k, y: wy - (py - h / 2) / k, k }, w, h);
    if (sx !== undefined) manual.current = performance.now() + 3500;
  }, []);
  useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect(), k = r.width / cv.clientWidth || 1;
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      zoomAt(Math.exp(-Math.max(-120, Math.min(120, dy)) * 0.0022), (e.clientX - r.left) / k, (e.clientY - r.top) / k);
    };
    cv.addEventListener('wheel', wheel, { passive: false });
    return () => cv.removeEventListener('wheel', wheel);
  }, [screen, zoomAt]);
  const zoomBy = (f: number) => zoomAt(f);

  const mt = match?.teams ?? [[], []];
  // el nombre de cada equipo es el de su primera máquina elegida (corrección 13)
  const teamName = (t: Team) => { const id = match?.teams[t][0]; return id ? MACHINES[id].name.toUpperCase() : mode === 'multi' ? `JUGADOR ${t + 1}` : t === 0 ? 'TU EQUIPO' : 'MÁQUINA'; };
  const hpOf = (t: Team) => { if (!hud || !match) return undefined; const off = t === 0 ? 0 : match.teams[0].length; return match.teams[t].map((_, k) => hud.hp[off + k]); };
  const activeId = hud && match && hud.active >= 0 ? (hud.active < match.teams[0].length ? match.teams[0][hud.active] : match.teams[1][hud.active - match.teams[0].length]) : null;
  const activeTeam: Team | null = hud && match && hud.active >= 0 ? (hud.active < match.teams[0].length ? 0 : 1) : null;
  const humanTurn = activeTeam !== null && (activeTeam === 0 || mode === 'multi');
  const stageTitle = mode === 'battle' ? 'BATALLA' : mode === 'multi' ? 'MULTIJUGADOR' : `TORNEO · RIVAL ${level + 1}/${TOWER_SIZE}`;


  return <section className="runner lom" style={fit} aria-label="Land of Machines" onClickCapture={e => { if ((e.target as Element).closest('button')) playLomButton(); }} onContextMenu={e => e.preventDefault()}>
    {(screen === 'title' || screen === 'controls') && <>
      <div className="lom-bar"><Link className="runner-back" to="/juegos">‹ Juegos</Link><h1 className="lom-logo" aria-label="Land of Machines">Land of Machines</h1><span className="lom-record">{record.wins + record.losses > 0 && <>Récord <b>{record.wins}G {record.losses}P</b>{record.cups > 0 && <> · 🏆 {record.cups}</>}</>}</span></div>
      <div className={`lom-title${screen === 'title' ? ' lom-title--home' : ''}`} style={{ backgroundImage: screen === 'title' ? `url(${homeBg})` : `url(${posterImg})` }}>
        {screen === 'title' && <Army />}
        {screen === 'title' ? <div className="lom-title-text">
          <h2 className="lom-metal" data-text="Land of Machines">Land of Machines</h2>
          <p>Dieciséis máquinas. Un escenario que se viene abajo.</p>
          <div className="lom-menu">
            <button type="button" className="lom-go" data-testid="lom-battle" onClick={() => openSelect('battle')} autoFocus>⚔️ Batalla</button>
            <button type="button" className="lom-go" data-testid="lom-multi" onClick={() => openSelect('multi')}>👥 Multijugador</button>
            <button type="button" className="lom-go" data-testid="lom-tower" onClick={() => openSelect('tower')}>🏆 Torneo</button>
          </div>
          <button type="button" className="lom-ghost" onClick={() => go('controls')}>Controles</button>
        </div> : <div className="lom-card lom-controls" role="dialog" aria-label="Controles">
          <h2>Controles</h2>
          <p>Se juega por turnos: en cada turno juega una máquina de un equipo. Tenés {TURN_T} segundos y <b>{ACTIONS} acciones</b>: cada acción es <b>un movimiento o un disparo</b>, como quieras (por ejemplo, tres disparos, o moverte dos veces y disparar). Cada movimiento termina cuando soltás las teclas. Mientras vuela el disparo el tiempo no corre. En los últimos 5 segundos suena una alarma.</p>
          <ul>
            <li><kbd>←</kbd><kbd>→</kbd> moverse · <kbd>↑</kbd> propulsor (o salto, si tiene ruedas) · sin movimientos, <kbd>←</kbd><kbd>→</kbd> solo la dan vuelta</li>
            <li>Para atacar con otra máquina, hacé clic en su cuadrado en el menú de la derecha (antes de usar la primera acción)</li>
            <li>El mouse (o el dedo) apunta: la línea muestra la curva. Con el mouse cerca del cañón la curva llega más lejos; lejos del cañón, más corta. También <kbd>W</kbd><kbd>S</kbd> suben y bajan la mira</li>
            <li><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> (o <kbd>Q</kbd><kbd>E</kbd>) elegir el arma, también en el menú de la derecha</li>
            <li><kbd>ESPACIO</kbd>, <kbd>ENTER</kbd> o clic: disparar</li>
            <li>Arrastrá la pantalla para mirar el escenario; la rueda del mouse acerca y aleja · <kbd>ESC</kbd> pausa</li>
          </ul>
          <p>En multijugador cada uno juega en su turno con las mismas teclas. Desde el turno {SUDDEN_TURN} hay muerte súbita: todas pierden vida en cada turno.</p>
          <button type="button" className="lom-go" onClick={() => go('title')}>Volver</button>
        </div>}
      </div>
    </>}

    {screen === 'select' && <>
      <Bar title={mode === 'multi' ? `Jugador ${picking + 1}: elegí tus máquinas` : mode === 'battle' && picking === 1 ? 'Elegí las máquinas de la computadora' : 'Elegí tus máquinas'} record={record} onBack={() => go('title')} />
      <div className="lom-select">
        <Preview id={MACHINE_IDS[cursor]} />
        <div className="lom-grid" role="listbox" aria-label="Las 16 máquinas">
          {MACHINE_IDS.map((id, i) => {
            const d = MACHINES[id], n0 = teams[0].filter(x => x === id).length, n1 = teams[1].filter(x => x === id).length;
            return <button type="button" key={id} role="option" aria-selected={cursor === i} aria-label={d.name} data-testid={`lom-cell-${id}`}
              className={`lom-cell${cursor === i ? ' lom-cell--cursor' : ''}`} style={{ ['--lom-c' as string]: d.color }}
              onMouseEnter={() => setCursor(i)} onClick={() => { setCursor(i); add(i); }}>
              <span className="lom-num">{pad(d.num)}</span><MachineArt id={id} /><span className="lom-cell-name">{d.name}</span>
              {n0 > 0 && <i className="lom-tag">{n0 > 1 ? `×${n0}` : '1'}</i>}{n1 > 0 && <i className="lom-tag lom-tag--2">{n1 > 1 ? `×${n1}` : mode === 'multi' ? '2' : 'R'}</i>}
            </button>;
          })}
        </div>
        <aside className="lom-teams" aria-label="Equipos">
          {([0, 1] as Team[]).map(t => <section key={t} className={`lom-team-box${picking === t ? ' lom-team-box--on' : ''}`} style={{ ['--lom-team' as string]: TEAM_COLORS[t] }}
            onClick={e => { if (mode !== 'tower' && !(e.target as Element).closest('button')) setPicking(t); }} data-testid={`lom-team-box-${t}`}>
            <header><b>{mode === 'multi' ? `JUGADOR ${t + 1}` : t === 0 ? 'TU EQUIPO' : mode === 'tower' ? 'COMPUTADORA (AL AZAR)' : 'COMPUTADORA'}</b>{picking === t && mode !== 'tower' && <em className="lom-picking">ELIGIENDO</em>}<small>{teams[t].length}/{counts[t]}</small></header>
            <div className="lom-count" role="group" aria-label={t === 0 ? 'Cantidad de máquinas de tu equipo' : 'Cantidad de máquinas de la computadora'}>
              <span>Máquinas</span>{Array.from({ length: MAX_TEAM }, (_, k) => <button type="button" key={k} aria-pressed={counts[t] === k + 1} className={counts[t] === k + 1 ? 'on' : ''} data-testid={`lom-count-${t}-${k + 1}`} onClick={() => setCount(t, k + 1)}>{k + 1}</button>)}
            </div>
            {mode === 'tower' && t === 1 ? <p className="lom-note">En cada escalón del torneo te toca un equipo distinto.</p>
              : <TeamSquares ids={teams[t]} team={t} onRemove={k => remove(t, k)} empty={counts[t] - teams[t].length} label={t === 0 ? 'Tus máquinas' : 'Máquinas de la computadora'} />}
            {mode === 'battle' && t === 1 && <div className="lom-row lom-row--tight">
              <button type="button" className="lom-ghost lom-small" data-testid="lom-pick-rival" onClick={() => setPicking(picking === 1 ? 0 : 1)}>{picking === 1 ? '‹ Volver a mi equipo' : 'Elegir las de la computadora'}</button>
              {!full(1) && <button type="button" className="lom-ghost lom-small" data-testid="lom-rival-random" onClick={fillRandom}>🎲 Completar al azar</button>}
            </div>}
          </section>)}
          {mode !== 'multi' && <div className="lom-chips" role="group" aria-label="Dificultad"><span>Dificultad</span>{DIFFICULTY_NAMES.map((n, i) => <button type="button" key={n} aria-pressed={difficulty === i} className={difficulty === i ? 'on' : ''} onClick={() => setDifficulty(i as Difficulty)}>{n}</button>)}</div>}
          <button type="button" className="lom-go" data-testid="lom-confirm" disabled={!full(0) || (mode === 'multi' && picking === 1 && !full(1))} onClick={confirm}>
            {!full(0) ? `Elegí ${counts[0] - teams[0].length} más` : mode === 'multi' && !full(1) ? 'Ahora el jugador 2 ▶' : mode === 'tower' ? 'Al torneo ▶' : !full(1) ? 'Elegir escenario (el resto al azar) ▶' : 'Elegir escenario ▶'}</button>
          <p className="lom-help">Tocá una máquina para sumarla al equipo que está eligiendo · tocá un cuadrado para sacarla · flechas y ENTER</p>
        </aside>
      </div>
    </>}

    {screen === 'stages' && <>
      <Bar title="Elegí el escenario" record={record} onBack={() => go('select')} />
      <div className="lom-stages">
        <div className="lom-stage-grid" role="listbox" aria-label="Escenarios">
          {STAGE_CHOICES.map(c => {
            const on = stagePick === c, st = c === 'random' ? null : STAGES[c];
            return <button type="button" key={String(c)} role="option" aria-selected={on} className={`lom-stage-card${on ? ' on' : ''}`} data-testid={`lom-stage-${c}`}
              onClick={() => { if (on) toBattle(); else setStagePick(c); }}>
              {c === 'random' ? <span className="lom-stage-thumb lom-stage-thumb--random">🎲</span> : <img className="lom-stage-thumb" src={miniOf(c)} alt="" loading="lazy" />}
              <b>{c === 'random' ? 'Al azar' : `${c}. ${st!.name}`}</b>
            </button>;
          })}
        </div>
        <StagePreview stage={stagePick} />
        <button type="button" className="lom-go lom-stages-go" data-testid="lom-battle-go" onClick={toBattle}>Ir a la batalla ▶</button>
        <p className="lom-help">Tocá un escenario para elegirlo (tocalo otra vez para ir directo) · flechas y ENTER</p>
      </div>
    </>}

    {screen === 'ladder' && <>
      <Bar title="Torneo" record={record} onBack={() => go('select')} />
      <div className="lom-ladder">
        <div className="lom-tower" aria-label="Equipos rivales del torneo">
          {tower.map((list, i) => ({ list, i })).reverse().map(({ list, i }) => <div key={i} className={`lom-rung${i === level ? ' lom-rung--now' : ''}${i < level ? ' lom-rung--done' : ''}`} style={{ ['--lom-c' as string]: MACHINES[list[0]].color }} data-testid={`lom-rung-${i}`}>
            <span className="lom-rung-n">{i + 1}</span>
            <span className="lom-rung-team">{list.map((id, k) => <MachineArt key={k} id={id} flip />)}</span>
            <b>{list.map(id => MACHINES[id].name).join(' · ')}</b><small>{DIFFICULTY_NAMES[towerDiff(i)]}</small>
            {i < level && <em>✔</em>}
          </div>)}
        </div>
        <aside className="lom-ladder-side">
          <h2>Tu equipo</h2>
          <TeamSquares ids={teams[0]} team={0} label="Tu equipo" />
          <p>Vencé a los {TOWER_SIZE} equipos uno tras otro, de abajo hacia arriba.</p>
          <button type="button" className="lom-go" data-testid="lom-ladder-go" onClick={fightTower} autoFocus>Pelear contra el equipo {level + 1} ▶</button>
          <button type="button" className="lom-ghost" onClick={() => go('title')}>Abandonar</button>
        </aside>
      </div>
    </>}

    {screen === 'rps' && rps && rpsTeams && <div className="lom-rps-screen" style={{ backgroundImage: `url(${posterImg})` }}>
      <div className="lom-rps-teams">
        <TeamSquares ids={rpsTeams[0]} team={0} label="Equipo rojo" />
        <span>VS</span>
        <TeamSquares ids={rpsTeams[1]} team={1} label="Equipo azul" />
      </div>
      <RpsBox rps={rps} two={mode === 'multi'} chars={['cometa', 'frost']} labels={mode === 'multi' ? ['JUGADOR 1', 'JUGADOR 2'] : ['VOS', 'RIVAL']}
        names={mode === 'multi' ? ['Jugador 1', 'Jugador 2'] : ['Tu equipo', 'Rival']} winLine="Empieza la batalla." onHand={pickHand} onOrder={() => {}} />
    </div>}

    {screen === 'vs' && match && <div className="lom-vs" onClick={() => go('playing')}>
      {([0, 1] as Team[]).map(t => <div key={t} className="lom-vs-side" style={{ ['--lom-team' as string]: TEAM_COLORS[t] }}>
        <div className="lom-vs-art">{match.teams[t].map((id, k) => <MachineArt key={k} id={id} v={1} flip={t === 1} />)}</div>
        <h2 className="lom-logo" data-testid={`lom-vs-name-${t}`}>{teamName(t)}</h2><small>{mode === 'multi' ? `JUGADOR ${t + 1}` : t === 0 ? 'TU EQUIPO' : 'MÁQUINA'} · {match.first === t ? 'EMPIEZA' : 'SEGUNDO'}</small>
      </div>).reduce<ReactNode[]>((a, el, i) => (i ? [...a, <div key="vs" className="lom-vs-mark">VS</div>, el] : [el]), [])}
      <p className="lom-vs-stage" data-testid="lom-vs-stage">Escenario: <b>{STAGES[match.stage]?.name}</b></p>
    </div>}

    {(screen === 'playing' || screen === 'paused' || screen === 'result') && match && <div className="lom-play">
      <div className="lom-hud">
        {([0, 1] as Team[]).map(t => <div key={t} className={`lom-hud-team lom-hud-team--${t + 1}${hud?.turnTeam === t && hud.phase !== 'intro' ? ' lom-hud-team--turn' : ''}`} style={{ ['--lom-team' as string]: TEAM_COLORS[t] }}>
          <b>{teamName(t)}</b>
          <div className="lom-life" role="meter" aria-label={`Vida de ${teamName(t)}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.ceil(hud?.team[t] ?? 100)}><i style={{ width: `${hud?.team[t] ?? 100}%` }} /><span data-testid={`lom-life-${t}`}>{Math.ceil(hud?.team[t] ?? 100)}%</span></div>
        </div>)}
        <div className="lom-hud-mid">
          <span>{stageTitle}</span>
          {match && <small className="lom-stage-name" data-testid="lom-stage-name">{STAGES[match.stage]?.name}</small>}
          {hud && (hud.phase === 'turn' || hud.phase === 'shot') && <strong className={hud.turnLeft < 6 ? 'lom-hurry' : ''} data-testid="lom-timer">{hud.phase === 'turn' ? Math.ceil(hud.turnLeft) : '·'}</strong>}
          {hud && hud.turns > SUDDEN_TURN && <em>MUERTE SÚBITA</em>}
          {hud?.strat && hud.phase !== 'intro' && <small className="lom-strat" data-testid="lom-strat">Plan de la máquina: <b>{hud.strat}</b></small>}
        </div>
      </div>
      <div className={`lom-stage${screen === 'playing' && hud?.phase === 'turn' && hud.turnLeft <= 5 ? ' lom-stage--alarm' : ''}`}>
        <canvas ref={canvasRef} className="lom-canvas" aria-label="Partida de Land of Machines" role="img" data-testid="lom-canvas"
          onPointerDown={onCanvasDown} onPointerMove={onCanvasMove} onPointerUp={onCanvasUp} onPointerCancel={onCanvasUp} onPointerLeave={e => { if (e.pointerType !== 'touch') pointer.current.on = false; }} />
        {prefs.helps && hud && activeTeam !== null && (hud.phase === 'turn' || hud.phase === 'shot') && <div ref={signRef} className={`lom-steps${humanTurn ? '' : ' lom-steps--cpu'}`} data-testid="lom-steps" aria-label={`En cada turno: ${ACTIONS} acciones (moverse o disparar)`}>
          <div className="lom-steps-top">
            <span className="lom-steps-who">{humanTurn ? (mode === 'multi' ? `JUGADOR ${activeTeam + 1}` : 'TU TURNO') : 'COMPUTADORA'}</span>
            {humanTurn && hud.phase === 'turn' && hud.actions === 0 && hud.move === 'ready' && hud.mine > 1 && <span className="lom-step lom-step--pick" data-testid="lom-choose"><b>{touch ? 'OTRA MÁQUINA: TOCÁ SU CUADRADO' : 'OTRA MÁQUINA: CLIC EN SU CUADRADO'}</b></span>}
            {hud.phase === 'turn' && <span className={`lom-steps-time${hud.turnLeft < 6 ? ' lom-hurry' : ''}`}>{Math.ceil(hud.turnLeft)} s</span>}
          </div>
          <div className="lom-steps-row">
          <span className={`lom-step lom-step--${hud.move}`} data-testid="lom-step-move" data-state={hud.move} data-actions={hud.actions}>
            <b>⚡ {ACTIONS - hud.actions} <span className="lom-long">{ACTIONS - hud.actions === 1 ? 'ACCIÓN' : 'ACCIONES'} · 🚶 o 💥</span></b>
            <span className="lom-pips">{Array.from({ length: ACTIONS }, (_, k) => { const used = hud.acts[k], now = !used && k === hud.actions && hud.move === 'moving';
              return <i key={k} className={used ? 'done' : now ? 'now' : ''} data-testid={`lom-act-${k}`} data-kind={used ?? ''} title={used === 'shot' ? 'Disparo' : used === 'move' ? 'Movimiento' : 'Libre'}>{used === 'shot' ? '💥' : used === 'move' ? '🚶' : now ? <u style={{ width: `${(hud.moveLeft / MOVE_MAX) * 100}%` }} /> : null}</i>; })}</span>
          </span>
          {humanTurn && hud.phase === 'turn' && <span className="lom-step lom-step--power" title="Fuerza: el mouse cerca del cañón tira más lejos"><b>⤴ {Math.round(hud.power * 100)}%</b></span>}
          </div>
        </div>}
        {banner && <div key={banner.id} className={`lom-banner lom-banner--${banner.kind}`} role="status">{banner.text}</div>}
        {touch && screen === 'playing' && humanTurn && <div className="lom-touch">
          <div className="lom-touch-l"><button type="button" aria-label="Izquierda" {...hold('ArrowLeft')}>◀</button><button type="button" aria-label="Propulsor" {...hold('ArrowUp')}>▲</button><button type="button" aria-label="Derecha" {...hold('ArrowRight')}>▶</button></div>
          <div className="lom-touch-r"><div><button type="button" aria-label="Subir mira" {...hold('KeyW')}>⤴</button><button type="button" aria-label="Bajar mira" {...hold('KeyS')}>⤵</button></div><button type="button" className="lom-touch-fire" aria-label="Disparar" {...hold('Space')}>FUEGO</button></div>
        </div>}
      </div>
      <aside className="lom-panel" aria-label="Menú de la partida">
        <section className="lom-panel-box">
          <h3>ARMAS{activeId ? ` · ${MACHINES[activeId].name}` : ''}</h3>
          {activeId ? <ol className="lom-arms">{MACHINES[activeId].weapons.map((w, i) => <li key={w.name}>
            <button type="button" className={hud?.weapon === i ? 'on' : ''} style={{ ['--lom-w' as string]: w.glow }} disabled={!humanTurn || hud?.phase !== 'turn'} data-testid={`lom-weapon-${i}`}
              onClick={() => { weaponPick.current = i; }}><kbd>{i + 1}</kbd><b>{w.name}</b><span>{w.text}</span></button>
          </li>)}</ol> : <p className="lom-note">Preparando…</p>}
          {!humanTurn && activeId && <p className="lom-note">Juega la máquina rival.</p>}
        </section>
        {([0, 1] as Team[]).map(t => <section key={t} className="lom-panel-box">
          <h3 style={{ color: TEAM_COLORS[t] }}>{teamName(t)}</h3>
          <TeamSquares ids={mt[t]} hp={hpOf(t)} team={t} active={activeTeam === t ? (t === 0 ? hud!.active : hud!.active - mt[0].length) : undefined} label={teamName(t)}
            onPick={screen === 'playing' && humanTurn && activeTeam === t && hud?.phase === 'turn' && hud.actions === 0 && hud.move === 'ready' ? k => { const g = gameRef.current, i = (t === 0 ? 0 : mt[0].length) + k; if (g && canSelect(g, i)) { selectMachine(g, i); manual.current = 0; } } : undefined} />
        </section>)}
        <div className="lom-panel-tools">
          <button type="button" className="lom-ghost lom-small" aria-label="Alejar" onClick={() => zoomBy(0.85)}>−</button>
          <button type="button" className="lom-ghost lom-small" aria-label="Acercar" onClick={() => zoomBy(1.18)}>+</button>
          <button type="button" className="lom-ghost lom-small" onClick={() => { manual.current = 0; zoom.current = 1; }}>Centrar</button>
          <button type="button" className="lom-ghost lom-small" aria-label="Pausa" onClick={() => go(screen === 'paused' ? 'playing' : 'paused')}>II</button>
        </div>
        <button type="button" className="lom-ghost lom-small lom-home" data-testid="lom-home" onClick={() => { gameRef.current = null; keys.current.clear(); go('title'); }}>⌂ Volver al menú principal</button>
        <div className="lom-panel-tools lom-panel-opts">
          <button type="button" className={`lom-ghost lom-small${prefs.helps ? ' on' : ''}`} aria-pressed={prefs.helps} data-testid="lom-helps" onClick={() => setPrefs({ helps: !prefs.helps })}>💡 Ayudas: {prefs.helps ? 'Sí' : 'No'}</button>
          <button type="button" className={`lom-ghost lom-small${prefs.music ? ' on' : ''}`} aria-pressed={prefs.music} data-testid="lom-music" onClick={() => setPrefs({ music: !prefs.music })}>{prefs.music ? '♫' : '🔇'} Música: {prefs.music ? 'Sí' : 'No'}</button>
        </div>
        {!touch && <p className="lom-keys">{ACTIONS} acciones por turno (moverse o disparar) · clic en un cuadrado: otra máquina · ← → moverse · ↑ propulsor · mouse: mira y fuerza (cerca del cañón, más lejos) · 1-4 arma · ESPACIO o clic: fuego</p>}
        {touch && <p className="lom-keys">Tocá un cuadrado para elegir la máquina · un dedo en la pantalla: mira y fuerza · dos dedos: mover la cámara</p>}
      </aside>
      {screen === 'paused' && <div className="lom-overlay" role="dialog" aria-label="Pausa"><div className="lom-card"><h2>Pausa</h2>
        <button type="button" className="lom-go" onClick={() => go('playing')} autoFocus>Seguir ▶</button>
        <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; go('title'); }}>Salir al menú</button></div></div>}
      {screen === 'result' && result && <div className="lom-overlay" role="dialog" aria-label="Resultado"><div className="lom-card lom-result" style={{ ['--lom-team' as string]: TEAM_COLORS[result.winner] }}>
        <div className="lom-result-art">{mt[result.winner].map((id, k) => <MachineArt key={k} id={id} v={1} />)}</div>
        <h2>{mode === 'multi' ? `¡GANA EL JUGADOR ${result.winner + 1}!` : result.winner === 0 ? '¡GANASTE!' : '¡PERDISTE!'}</h2>
        <table className="lom-table"><thead><tr><th /><th>{teamName(0)}</th><th>{teamName(1)}</th></tr></thead><tbody>
          <tr><td>Máquinas en pie</td><td>{result.standing[0]}</td><td>{result.standing[1]}</td></tr>
          <tr><td>Daño hecho</td><td>{result.dmg[0]}%</td><td>{result.dmg[1]}%</td></tr>
          <tr><td>Disparos</td><td>{result.shots[0]}</td><td>{result.shots[1]}</td></tr></tbody></table>
        <div className="lom-row">
          {mode === 'tower' && result.winner === 0 && <button type="button" className="lom-go" data-testid="lom-next" onClick={nextTower} autoFocus>{level + 1 >= TOWER_SIZE ? '¡Ver el trofeo! ▶' : 'Siguiente equipo ▶'}</button>}
          {mode === 'tower' && result.winner !== 0 && <button type="button" className="lom-go" onClick={fightTower} autoFocus>Reintentar ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-go" data-testid="lom-rematch" onClick={() => beginRps(match.teams, match.diff)} autoFocus>Revancha ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-ghost" onClick={() => openSelect(mode)}>Elegir otras máquinas</button>}
          <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; go('title'); }}>Menú</button>
        </div>
      </div></div>}
    </div>}

    {screen === 'champion' && <>
      <Bar title="Torneo" record={record} onBack={() => go('title')} />
      <div className="lom-title" style={{ backgroundImage: `url(${posterImg})` }}><div className="lom-card lom-result">
        <div className="lom-trophy">🏆</div><div className="lom-result-art">{teams[0].map((id, k) => <MachineArt key={k} id={id} v={1} />)}</div>
        <h2>¡CAMPEONES DEL TORNEO!</h2><p>Tu equipo venció a los {TOWER_SIZE} equipos rivales.</p>
        <div className="lom-row"><button type="button" className="lom-go" onClick={() => openSelect('tower')} autoFocus>Otro torneo ▶</button><button type="button" className="lom-ghost" onClick={() => go('title')}>Menú</button></div>
      </div></div>
    </>}
  </section>;
}
