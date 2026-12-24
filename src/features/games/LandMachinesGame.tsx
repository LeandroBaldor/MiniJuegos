// Land of Machines: menú con la estética de Land of Warriors (Batalla, Multijugador, Torneo), elección de las
// máquinas de cada lado (cantidad y cuáles) en una grilla de 4 × 4 con la máquina grande al costado, piedra, papel o
// tijera de Kombat Penales (el que gana empieza), el cuadro del torneo (se arranca abajo y se sube venciendo a cada
// equipo rival, como en Mortal Kombat) y la partida por turnos, con el menú de la derecha (armas y equipos).
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useFitScreen } from './fitScreen';
import { MACHINES, MACHINE_IDS, MOBILITY_TEXT, machineStats, type MachineId } from './landMachinesData';
import { CUP_ROUNDS, CUP_TEAM, MAX_CUP_PLAYERS, advanceCup, cupDifficulty, humanMatch, isHuman, newLomCup, playerNo, setWinner as setCupWinner, type LomCup } from './landMachinesCup';
import { ROLE_LABEL, roleOf, STRAT_LABEL, AIM_MAX, AIM_MIN, DIFFICULTY_NAMES, MAX_TEAM, ACTIONS, POWER_MIN, SUDDEN_TURN, TURN_TIMES, activeMachine, alive, boxOf, canSelect, selectMachine, muzzleOf, newGame, stepGame, teamHp, focusOf, type Difficulty, type Game, type Input, type Team } from './landMachinesSim';
import { baseZoom, clampCam, clampK, drawGame, preloadMachineImages, screenToWorld, TEAM_COLORS, type Cam } from './landMachinesArt';
import { lomThrust, playLomAlarm, playLomButton, playLomEvents, playLomVoice, playLomVoiceNow, preloadLomSounds, setLomFlight, setLomLoop, stopLomLoops, stopLomVoice, unlockLom } from './landMachinesSound';
import { newVoiceState, voiceCues } from './landMachinesVoice';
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
type Screen = 'title' | 'controls' | 'select' | 'stages' | 'cup' | 'rps' | 'vs' | 'playing' | 'paused' | 'result';
const REC_KEY = 'escritorio-personal-juegos:land-machines';
// la música de Land of Warriors (0,6 y 0,22) más fuerte: el menú +20% dos veces y la partida +50%; después, las dos +30% más
// (13/12/2026; el menú pasa de 1, así que suena la copia fuerte de la música, ver landAudio)
const MENU_VOL = 0.6 * 1.2 * 1.2 * 1.3, GAME_VOL = 0.22 * 1.5 * 1.3;
const RAIN_VOL = 0.55; // lluvia y truenos de fondo (corrección 11)
// Lo que elige la persona en el menú de la derecha (se guarda): ayudas arriba de la máquina y música de la partida.
const PREF_KEY = 'escritorio-personal-juegos:land-machines-opciones';
// (corrección 23) también el tiempo de turno elegido (60, 30, 15 o 0 = sin límite)
interface Prefs { helps: boolean; music: boolean; turnT: number }
const PREF_DEFAULT: Prefs = { helps: true, music: true, turnT: 30 };
function readPrefs(): Prefs {
  try { const p = { ...PREF_DEFAULT, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') }; return (TURN_TIMES as readonly number[]).includes(p.turnT) ? p : { ...p, turnT: 30 }; } catch { return PREF_DEFAULT; }
}
const turnTimeLabel = (t: number) => (t > 0 ? `${t} segundos` : 'sin límite de tiempo');
// La mira con el mouse o el dedo (corrección 26, como la pidió el usuario):
// - la fuerza depende solo de la distancia de costado entre el mouse y el cañón: pegado a la máquina (hasta
//   AIM_NEAR_PX) es la máxima, y subir o bajar el mouse no la cambia; a medida que se aleja de costado la curva se va
//   cerrando de a poco (a AIM_NEAR_PX + AIM_FAR_PX llega a la mínima);
// - el ángulo depende solo de la altura del mouse respecto del cañón, AIM_DEG_PER_PX grados por píxel (siempre igual,
//   no como antes, que cerca de la máquina un movimiento chiquito daba vuelta toda la flecha);
// - la flecha sigue al mouse suave (AIM_SMOOTH), sin saltos.
export const AIM_NEAR_PX = 110, AIM_FAR_PX = 650, AIM_DEG_PER_PX = 0.22, AIM_SMOOTH = 10;
export function aimFromPointer(dxPx: number, upPx: number): { deg: number; power: number } {
  const deg = Math.max(AIM_MIN, Math.min(AIM_MAX, upPx * AIM_DEG_PER_PX));
  const far = Math.max(0, Math.min(1, (Math.abs(dxPx) - AIM_NEAR_PX) / AIM_FAR_PX));
  return { deg, power: 1 - far * (1 - POWER_MIN) };
}
export const ZOOM_MIN = 1, ZOOM_MAX = 3.2; // (corrección 15: solo acercar desde la cámara de arranque)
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
// El cuadro del Mundial (corrección 16), con el estilo de Land of Machines: octavos, cuartos, semis y final de cada
// lado, la copa en el medio. Cada equipo es una máquina (×3); los de las personas en dorado, los que perdieron apagados.
function CupBracket({ cup, round }: { cup: LomCup; round: number }) {
  const COLS = ['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'];
  const slot = (id: MachineId | null, key: string, r: number, lost: boolean) => {
    const human = !!id && isHuman(cup, id);
    return <div key={key} className={`lom-cup-slot${id ? '' : ' lom-cup-slot--empty'}${human ? ' lom-cup-slot--you' : ''}${lost ? ' lom-cup-slot--lost' : ''}${r === round && id && !cup.champion ? ' lom-cup-slot--now' : ''}`}
      style={id ? { ['--lom-c' as string]: MACHINES[id].color } : undefined} data-testid={id ? `lom-cup-slot-${r}-${id}` : undefined}>
      {id ? <><img src={MACHINES[id].img[0]} alt="" draggable={false} /><span><b>{MACHINES[id].name}</b><small>{human ? (cup.humans.length > 1 ? `J${playerNo(cup, id)}` : 'VOS') : '×3'}</small></span></> : <span className="lom-cup-q">?</span>}
    </div>;
  };
  // los equipos de una fase para un lado del cuadro (izquierda: la primera mitad de los partidos)
  const side = (left: boolean) => COLS.map((name, r) => {
    const n = 8 >> r, list = cup.rounds[r], half = Math.max(1, n / 2), from = left ? 0 : half;
    const ids: (MachineId | null)[] = [];
    for (let k = 0; k < half; k++) { const m = list?.[from + k]; ids.push(m?.a ?? null, m?.b ?? null); }
    const shown = r === 3 ? [left ? (list?.[0]?.a ?? null) : (list?.[0]?.b ?? null)] : ids;
    return <div key={name} className={`lom-cup-col${r === round && !cup.champion ? ' lom-cup-col--now' : ''}`}>
      <span className="lom-cup-title">{name}</span>
      <div className="lom-cup-slots">{shown.map((id, k) => { const m = r === 3 ? list?.[0] : list?.[from + (k >> 1)]; return slot(id, `${r}-${k}`, r, !!id && !!m?.winner && m.winner !== id); })}</div>
    </div>;
  });
  return <div className="lom-cup-bracket" data-testid="lom-cup-bracket">
    <div className="lom-cup-side">{side(true)}</div>
    <div className="lom-cup-center"><div className="lom-cup-trophy">🏆</div>{cup.champion ? slot(cup.champion, 'champ', 4, false) : <div className="lom-cup-slot lom-cup-slot--empty"><span className="lom-cup-q">CAMPEÓN</span></div>}</div>
    <div className="lom-cup-side lom-cup-side--right">{side(false).reverse()}</div>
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
  // el Mundial (corrección 16): las máquinas de las personas (hasta 4), el cuadro, la fase y cómo terminó
  const [cupPlayers, setCupPlayers] = useState<MachineId[]>([]);
  const [cup, setCup] = useState<LomCup | null>(null);
  const [cupRound, setCupRound] = useState(0);
  const [cupDone, setCupDone] = useState<'champion' | 'out' | null>(null);
  const cupCur = useRef<{ index: number; t0: MachineId; t1: MachineId } | null>(null);
  // ¿la partida es entre dos personas? (multijugador, o dos personas que se cruzan en el Mundial)
  const [pvp, setPvp] = useState(false);
  const pvpRef = useRef(false);
  const roleRef = useRef<[string, string]>(['', '']);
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
  const voiceRef = useRef(newVoiceState());
  // corrección 17: la ayuda de arriba es solo un "1/3", "2/3", "3/3" que se ve unos 3 segundos y se va
  const [stepKey, setStepKey] = useState<string | null>(null);
  const stepNow = hud && hud.phase === 'turn' && hud.actions < ACTIONS ? `${hud.turns}-${hud.turnTeam}-${hud.actions}` : null;
  useEffect(() => {
    setStepKey(stepNow);
    if (!stepNow) return;
    const t = window.setTimeout(() => setStepKey(k => (k === stepNow ? null : k)), 3000);
    return () => window.clearTimeout(t);
  }, [stepNow]);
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
  const ptrScale = useRef(1); // píxeles reales de la pantalla por píxel del escenario (si la página lo achica o agranda)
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
  useEffect(() => () => { setLandMenuMusic(false); resetLandGameMusic(); resetLandRain(); lomThrust(false); stopLomLoops(); stopLomVoice(); rpsTimers.current.forEach(t => clearTimeout(t)); }, []);

  const go = useCallback((s: Screen) => { screenRef.current = s; setScreen(s); }, []);
  const showBanner = useCallback((text: string, kind: Banner['kind']) => setBanner({ id: Math.random(), text, kind }), []);
  useEffect(() => { if (!banner) return; const id = setTimeout(() => setBanner(null), banner.kind === 'turn' ? 1400 : 1800); return () => clearTimeout(id); }, [banner]);

  // ------------------------------------------------------------- Empezar una partida (después del piedra, papel o tijera)
  const startFight = useCallback((t: [MachineId[], MachineId[]], diff: Difficulty, first: Team, forced?: number) => {
    const sp = stagePickRef.current, stage = forced ?? (sp === 'random' ? 1 + Math.floor(Math.random() * (STAGE_COUNT - 1)) : sp);
    const g = newGame(t, [true, pvpRef.current], diff, first, Date.now(), stage);
    g.turnT = prefs.turnT; // el tiempo de turno elegido (corrección 23)
    gameRef.current = g;
    const m = g.ms.find(o => o.team === first)!;
    cam.current = { x: m.x, y: m.y - 120, k: 0.8 }; manual.current = 0; zoom.current = 1;
    setMatch({ teams: t, diff, first, stage });
    keys.current.clear(); taps.current.clear(); setResult(null); setBanner(null);
    if (import.meta.env.DEV) { (window as unknown as { __lom?: Game }).__lom = g; (window as unknown as { __lomCam?: typeof cam }).__lomCam = cam; }
    go('vs');
  }, [go, prefs.turnT]);

  // ------------------------------------------------------------- Piedra, papel o tijera (como en Kombat Penales; el que gana empieza)
  const setRps = useCallback((r: Rps | null) => { rpsRef.current = r; setRpsState(r); }, []);
  const later = (ms: number, f: () => void) => { rpsTimers.current.push(window.setTimeout(f, ms)); };
  const pending = useRef<{ teams: [MachineId[], MachineId[]]; diff: Difficulty; stage?: number } | null>(null);
  const [rpsTeams, setRpsTeams] = useState<[MachineId[], MachineId[]] | null>(null);
  const startRps = useCallback(() => { setRps({ stage: 'pick', picker: 0, hands: [null, pvpRef.current ? null : cpuHand(Math.random)], frame: 0, winner: null, cpuOrder: null }); }, [setRps]);
  const beginRps = useCallback((t: [MachineId[], MachineId[]], diff: Difficulty, opts: { two?: boolean; stage?: number } = {}) => {
    const two = opts.two ?? modeRef.current === 'multi';
    pvpRef.current = two; setPvp(two);
    pending.current = { teams: t, diff, stage: opts.stage }; setRpsTeams(t); rpsTimers.current.forEach(x => clearTimeout(x)); rpsTimers.current = [];
    startRps(); go('rps');
  }, [startRps, go]);
  const pickHand = useCallback((h: Hand) => {
    const r = rpsRef.current; if (!r || r.stage !== 'pick') return;
    playLomButton();
    const hands: [Hand | null, Hand | null] = [...r.hands]; hands[r.picker] = h;
    if (pvpRef.current && r.picker === 0) { setRps({ ...r, hands, picker: 1 }); return; }
    setRps({ ...r, hands, stage: 'anim', frame: 0 });
    for (let f = 1; f <= 5; f++) later(f * RPS_STEP, () => { const cur = rpsRef.current; if (!cur) return; setRps({ ...cur, frame: f }); playPenArm(f === 5); });
    later(5 * RPS_STEP + 1400, () => {
      const cur = rpsRef.current; if (!cur) return;
      const w = rpsWinner(hands[0]!, hands[1]!);
      if (w === null) { startRps(); return; }
      setRps({ ...cur, stage: 'order', winner: w, cpuOrder: 'first' });
      later(1800, () => { const p = pending.current; setRps(null); if (p) startFight(p.teams, p.diff, w, p.stage); });
    });
  }, [setRps, startRps, startFight]);

  // ------------------------------------------------------------- El Mundial: el próximo partido de una persona en esta fase
  const fightCup = () => {
    if (!cup || cupDone) return;
    const hm = humanMatch(cup, cupRound); if (!hm) return;
    const { a, b } = hm.match, t0 = isHuman(cup, a) ? a : b, t1 = t0 === a ? b : a;
    cupCur.current = { index: hm.index, t0, t1 };
    beginRps([Array(CUP_TEAM).fill(t0), Array(CUP_TEAM).fill(t1)], cupDifficulty(difficulty, cupRound), { two: hm.two, stage: cup.stages[cupRound] });
  };
  // Después de la pelea: anota quién ganó; si quedan partidos de personas en esta fase, sigue con esos; si no, termina la fase.
  const afterCupMatch = () => {
    const cur = cupCur.current; if (!cup || !cur || !result) return;
    const c2 = setCupWinner(cup, cupRound, cur.index, result.winner === 0 ? cur.t0 : cur.t1);
    cupCur.current = null; gameRef.current = null;
    if (humanMatch(c2, cupRound)) { setCup(c2); go('cup'); return; }
    const a = advanceCup(c2, cupRound);
    setCup(a.cup); setCupRound(a.round); setCupDone(a.done);
    if (a.done === 'champion') saveRecord(r => ({ ...r, cups: r.cups + 1 }));
    go('cup');
  };

  // ------------------------------------------------------------- Joystick (la palanca derecha: ángulo y fuerza)
  const joyAim = useRef({ x: 0, y: 0 });
  useJoystick(screen, JOY.maquinas, {
    turn: () => pvpRef.current ? gameRef.current?.turnTeam ?? null : null,
    frame: f => {
      joyAim.current = { x: f.rx, y: f.ry };
      if (f.lx || f.ly || f.rx || f.ry) pointer.current.on = false; // (deja de apuntar el mouse)
      const g = gameRef.current;
      if (g && f.hit('y')) for (let k = 1; k < g.ms.length; k++) { const i = (g.active + k) % g.ms.length; if (canSelect(g, i)) { selectMachine(g, i); manual.current = 0; break; } }
    },
  });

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
    if (!pvpRef.current) saveRecord(r => ({ ...r, wins: r.wins + (winner === 0 ? 1 : 0), losses: r.losses + (winner === 0 ? 0 : 1) }));
    go('result');
    playLomVoiceNow(winner === 0 || pvpRef.current ? 'ganamos' : 'perdimos-batalla'); // corrección 19 (entre dos personas siempre ganó alguien)
  };
  useEffect(() => { if (screen !== 'playing' && screen !== 'paused' && screen !== 'result') stopLomVoice(); }, [screen]); // al salir de la partida se callan las voces
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused' && screen !== 'result') return;
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0, last = performance.now(), hudT = 0, acc = 0, alarmSec = 0, aimT: number | null = null, powT = 1, aimOwner = '';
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
        // con el mouse (o el dedo) se apunta (corrección 26): ver aimFromPointer
        if (act && g.humans[act.team] && g.phase === 'turn') {
          const key = `${g.turns}-${act.i}`;
          if (aimOwner !== key || inp.aimUp || inp.aimDown || aimT === null) { aimOwner = key; aimT = act.aim; powT = act.power; } // (con W / S se apunta con el teclado)
          const ja = joyAim.current;
          if (ja.x || ja.y) {
            aimT = Math.max(AIM_MIN, Math.min(AIM_MAX, aimT - ja.y * 45 * dt)); powT = Math.max(POWER_MIN, Math.min(1, powT + ja.x * 0.5 * dt));
            inp.aimTo = aimT; inp.aimPower = powT;
          } else if (pointer.current.on && (touch ? aiming.current : !drag.current?.moved)) {
            const [wx, wy] = screenToWorld(cam.current, w, h, pointer.current.x, pointer.current.y), [mx, my] = muzzleOf(act);
            const [ux] = screenToWorld(cam.current, w, h, pointer.current.x + 100, pointer.current.y), px = 100 / Math.max(1e-6, ux - wx); // píxeles por unidad del mundo
            if (Math.abs(wx - mx) > 24) inp.faceTo = wx > mx ? 1 : -1;
            if (!inp.aimUp && !inp.aimDown) {
              const sc = px * ptrScale.current, want = aimFromPointer((wx - mx) * sc, (my - wy) * sc), k = Math.min(1, dt * AIM_SMOOTH);
              aimT += (want.deg - aimT) * k; powT += (want.power - powT) * k;
              inp.aimTo = aimT; inp.aimPower = powT;
            }
          }
        }
        acc += dt;
        while (acc >= 1 / 120) {
          stepGame(g, 1 / 120, [inp, inp]); acc -= 1 / 120;
          inp.fire = false; inp.weapon = null;
          playLomEvents(g.events);
          playLomVoice(voiceCues(g, voiceRef.current, g.events)); // las voces (corrección 18)
          for (const e of g.events) {
            if (e.type === 'select') manual.current = 0;
            else if (e.type === 'turn') { manual.current = 0; const m = g.ms[e.i], who = pvpRef.current ? `TURNO DE ${roleRef.current[e.team]}` : e.team === 0 ? 'TU TURNO' : 'TURNO DE LA COMPUTADORA'; showBanner(`${who} · ${m.def.name}`, 'turn'); }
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
        setLomFlight(g.projs.some(p => p.t >= 0 && Math.hypot(p.vx, p.vy) > 80)); // misiles y disparos en camino (corrección 22; no las granadas quietas)
        if (g.phase === 'done' && screenRef.current === 'playing') finish(g);
      } else { lomThrust(false); stopLomLoops(); g.shake = 0; } // (corrección 21) en pausa la partida no avanza: sin esto el sacudón quedaba congelado y el escenario temblaba sin parar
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


  // ------------------------------------------------------------- Elegir las máquinas
  const full = (t: Team) => teams[t].length >= counts[t];
  const add = (idx: number) => {
    const id = MACHINE_IDS[idx];
    if (mode === 'tower') { setCupPlayers(list => (list.includes(id) ? list.filter(x => x !== id) : list.length < MAX_CUP_PLAYERS ? [...list, id] : list)); return; }
    let t = picking;
    if (full(t)) { if (t === 0 && !full(1)) { t = 1; setPicking(1); } else return; }
    const next: [MachineId[], MachineId[]] = [[...teams[0]], [...teams[1]]];
    next[t].push(id); setTeams(next);
    if (next[t].length >= counts[t] && t === 0 && (mode === 'multi' || (mode === 'battle' && next[1].length < counts[1]))) setPicking(1);
  };
  const remove = (t: Team, k: number) => { setTeams(ts => { const n: [MachineId[], MachineId[]] = [[...ts[0]], [...ts[1]]]; n[t].splice(k, 1); return n; }); setPicking(t); };
  const setCount = (t: Team, n: number) => { setCounts(c => (t === 0 ? [n, c[1]] : [c[0], n])); setTeams(ts => { const out: [MachineId[], MachineId[]] = [[...ts[0]], [...ts[1]]]; out[t] = out[t].slice(0, n); return out; }); };
  const ready = mode === 'tower' ? cupPlayers.length > 0 : full(0) && (mode !== 'multi' || full(1));
  const fillRandom = () => setTeams(ts => [ts[0], [...ts[1], ...randomTeam(counts[1] - ts[1].length)]]);
  const confirm = () => {
    if (mode === 'tower') { if (!cupPlayers.length) return; setCup(newLomCup(cupPlayers)); setCupRound(0); setCupDone(null); cupCur.current = null; go('cup'); return; }
    if (!full(0)) return;
    if (mode === 'multi' && !full(1)) { setPicking(1); return; }
    const rival = full(1) ? teams[1] : [...teams[1], ...randomTeam(counts[1] - teams[1].length)];
    setTeams([teams[0], rival]);
    go('stages'); // después de elegir las máquinas, el escenario (corrección 9)
  };
  const toBattle = () => { if (stagePick !== 'random') preloadStagePhoto(stagePick); beginRps([teams[0], teams[1]], difficulty); };
  useEffect(() => {
    if (screen !== 'select' && screen !== 'stages' && screen !== 'cup' && screen !== 'controls') return;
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
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (mode === 'tower') { if (cupPlayers.includes(MACHINE_IDS[cursor]) || cupPlayers.length >= MAX_CUP_PLAYERS) confirm(); else add(cursor); } else if (ready && (full(picking) || (mode === 'battle' && picking === 0))) confirm(); else add(cursor); }
        if (e.code === 'Backspace') { const t = teams[picking].length ? picking : 0; if (teams[t].length) remove(t, teams[t].length - 1); }
        if (e.code === 'Escape') go('title');
      } else if (screen === 'cup' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); if (cupDone) go('title'); else fightCup(); }
      else if (e.code === 'Escape') go(screen === 'cup' && cupRound === 0 && !!cup && cup.rounds[0].every(m => m.winner === null) ? 'select' : 'title');
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  });

  const openSelect = (m: Mode) => { unlockLom(); setMode(m); setTeams([[], []]); setPicking(0); setCursor(0); if (m === 'tower') setCupPlayers([]); go('select'); };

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
    ptrScale.current = k;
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
    ptrScale.current = k;
    if (e.pointerType === 'touch') {
      if (!fingers.current.has(e.pointerId)) return; fingers.current.set(e.pointerId, { x, y });
      if (aiming.current) { pointer.current = { x, y, on: true }; return; }
    } else {
      pointer.current = { x, y, on: true };
    }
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
  // quién maneja cada equipo: "TU EQUIPO", "MÁQUINA" o "JUGADOR n" (en el Mundial con varias personas, su número)
  const roleOfTeam = (t: Team, teams = match?.teams): string => {
    if (mode === 'multi') return `JUGADOR ${t + 1}`;
    const id = teams?.[t][0];
    if (mode === 'tower' && cup && id) return isHuman(cup, id) ? (cup.humans.length > 1 ? `JUGADOR ${playerNo(cup, id)}` : 'TU EQUIPO') : 'MÁQUINA';
    return t === 0 ? 'TU EQUIPO' : 'MÁQUINA';
  };
  const roles: [string, string] = [roleOfTeam(0), roleOfTeam(1)];
  useEffect(() => { roleRef.current = roles; });
  const hpOf = (t: Team) => { if (!hud || !match) return undefined; const off = t === 0 ? 0 : match.teams[0].length; return match.teams[t].map((_, k) => hud.hp[off + k]); };
  const activeId = hud && match && hud.active >= 0 ? (hud.active < match.teams[0].length ? match.teams[0][hud.active] : match.teams[1][hud.active - match.teams[0].length]) : null;
  const activeTeam: Team | null = hud && match && hud.active >= 0 ? (hud.active < match.teams[0].length ? 0 : 1) : null;
  const humanTurn = activeTeam !== null && (activeTeam === 0 || pvp);
  const stageTitle = mode === 'battle' ? 'BATALLA' : mode === 'multi' ? 'MULTIJUGADOR' : `MUNDIAL · ${CUP_ROUNDS[cupRound].toUpperCase()}`;


  return <section className="runner lom" style={fit} aria-label="Land of Machines" onClickCapture={e => { if ((e.target as Element).closest('button')) playLomButton(); }} onContextMenu={e => e.preventDefault()}>
    {(screen === 'title' || screen === 'controls') && <>
      <div className="lom-bar"><Link className="runner-back" to="/juegos">‹ Juegos</Link><h1 className="lom-logo" aria-label="Land of Machines">Land of Machines</h1><span className="lom-record">{record.wins + record.losses > 0 && <>Récord <b>{record.wins}G {record.losses}P</b>{record.cups > 0 && <> · 🏆 {record.cups}</>}</>}</span></div>
      <div className={`lom-title${screen === 'title' ? ' lom-title--home' : ''}`} style={{ backgroundImage: screen === 'title' ? `url(${homeBg})` : `url(${posterImg})` }}>
        {screen === 'title' && <Army />}
        {screen === 'title' ? <div className="lom-title-text">
          <h2 className="lom-metal" data-text="Land of Machines">Land of Machines</h2>
          <div className="lom-menu">
            <button type="button" className="lom-go" data-testid="lom-battle" onClick={() => openSelect('battle')} autoFocus>⚔️ Batalla</button>
            <button type="button" className="lom-go" data-testid="lom-multi" onClick={() => openSelect('multi')}>👥 Multijugador</button>
            <button type="button" className="lom-go" data-testid="lom-tower" onClick={() => openSelect('tower')}>🏆 Torneo</button>
          </div>
          <button type="button" className="lom-ghost" onClick={() => go('controls')}>Controles</button>
        </div> : <div className="lom-card lom-controls" role="dialog" aria-label="Controles">
          <h2>Controles</h2>
          <p>Se juega por turnos: en cada turno juega una máquina de un equipo. Tenés {prefs.turnT > 0 ? `${prefs.turnT} segundos` : 'todo el tiempo que quieras'} (se elige en la pantalla de las máquinas) y <b>{ACTIONS} acciones</b>: cada acción es <b>un movimiento o un disparo</b>, como quieras (por ejemplo, tres disparos, o moverte dos veces y disparar). Cada movimiento termina cuando soltás las teclas. Mientras vuela el disparo el tiempo no corre. En los últimos 5 segundos suena una alarma.</p>
          <ul>
            <li><kbd>←</kbd><kbd>→</kbd> moverse · <kbd>↑</kbd> propulsor (o salto, si tiene ruedas) · sin movimientos, <kbd>←</kbd><kbd>→</kbd> solo la dan vuelta</li>
            <li>Para mover o atacar con otra máquina, hacé clic en su cuadrado en el menú de la derecha, antes de cualquiera de las 3 acciones (por ejemplo, mover una y disparar con otra)</li>
            <li>El mouse (o el dedo) apunta: la altura del mouse respecto del cañón sube o baja la mira. Con el mouse cerca de la máquina el tiro llega lo más lejos posible (aunque lo subas o lo bajes); a medida que lo alejás de costado, la curva se va cerrando. La línea muestra la curva. También <kbd>W</kbd><kbd>S</kbd> suben y bajan la mira</li>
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
      <Bar title={mode === 'tower' ? 'Mundial: elegí tu máquina' : mode === 'multi' ? `Jugador ${picking + 1}: elegí tus máquinas` : mode === 'battle' && picking === 1 ? 'Elegí las máquinas de la computadora' : 'Elegí tus máquinas'} record={record} onBack={() => go('title')} />
      <div className="lom-select">
        <Preview id={MACHINE_IDS[cursor]} />
        <div className="lom-grid" role="listbox" aria-label="Las 16 máquinas">
          {MACHINE_IDS.map((id, i) => {
            const d = MACHINES[id], n0 = teams[0].filter(x => x === id).length, n1 = teams[1].filter(x => x === id).length;
            return <button type="button" key={id} role="option" aria-selected={cursor === i} aria-label={d.name} data-testid={`lom-cell-${id}`}
              className={`lom-cell${cursor === i ? ' lom-cell--cursor' : ''}`} style={{ ['--lom-c' as string]: d.color }}
              onMouseEnter={() => setCursor(i)} onClick={() => { setCursor(i); add(i); }}>
              <span className="lom-num">{pad(d.num)}</span><MachineArt id={id} /><span className="lom-cell-name">{d.name}</span>
              {mode === 'tower' && cupPlayers.includes(id) && <i className="lom-tag">{cupPlayers.length > 1 ? `J${cupPlayers.indexOf(id) + 1}` : '×3'}</i>}
              {mode !== 'tower' && n0 > 0 && <i className="lom-tag">{n0 > 1 ? `×${n0}` : '1'}</i>}{n1 > 0 && <i className="lom-tag lom-tag--2">{n1 > 1 ? `×${n1}` : mode === 'multi' ? '2' : 'R'}</i>}
            </button>;
          })}
        </div>
        <aside className="lom-teams" aria-label="Equipos">
          {mode === 'tower' ? <section className="lom-team-box lom-team-box--on lom-cup-players" data-testid="lom-cup-players" style={{ ['--lom-team' as string]: TEAM_COLORS[0] }}>
            <header><b>MUNDIAL</b><small>{cupPlayers.length}/{MAX_CUP_PLAYERS}</small></header>
            <p className="lom-note">Elegí tu máquina: tu equipo son 3 iguales. Pueden jugar hasta {MAX_CUP_PLAYERS} personas (cada una elige la suya y no se cruzan en octavos). Los demás equipos los maneja la computadora.</p>
            {cupPlayers.length ? cupPlayers.map((id, k) => <div key={id} className="lom-cup-player" data-testid={`lom-cup-player-${k + 1}`}>
              <em>{cupPlayers.length > 1 ? `J${k + 1}` : 'VOS'}</em>
              <span className="lom-cup-trio">{Array.from({ length: CUP_TEAM }, (_, n) => <MachineArt key={n} id={id} />)}</span>
              <b>{MACHINES[id].name}</b>
              <button type="button" className="lom-ghost lom-small" aria-label={`Sacar ${MACHINES[id].name}`} onClick={() => setCupPlayers(l => l.filter(x => x !== id))}>✕</button>
            </div>) : <p className="lom-note lom-note--big">Tocá una máquina para elegirla</p>}
          </section> : ([0, 1] as Team[]).map(t => <section key={t} className={`lom-team-box${picking === t ? ' lom-team-box--on' : ''}`} style={{ ['--lom-team' as string]: TEAM_COLORS[t] }}
            onClick={e => { if (!(e.target as Element).closest('button')) setPicking(t); }} data-testid={`lom-team-box-${t}`}>
            <header><b>{mode === 'multi' ? `JUGADOR ${t + 1}` : t === 0 ? 'TU EQUIPO' : 'COMPUTADORA'}</b>{picking === t && <em className="lom-picking">ELIGIENDO</em>}<small>{teams[t].length}/{counts[t]}</small></header>
            <div className="lom-count" role="group" aria-label={t === 0 ? 'Cantidad de máquinas de tu equipo' : 'Cantidad de máquinas de la computadora'}>
              <span>Máquinas</span>{Array.from({ length: MAX_TEAM }, (_, k) => <button type="button" key={k} aria-pressed={counts[t] === k + 1} className={counts[t] === k + 1 ? 'on' : ''} data-testid={`lom-count-${t}-${k + 1}`} onClick={() => setCount(t, k + 1)}>{k + 1}</button>)}
            </div>
            {<TeamSquares ids={teams[t]} team={t} onRemove={k => remove(t, k)} empty={counts[t] - teams[t].length} label={t === 0 ? 'Tus máquinas' : 'Máquinas de la computadora'} />}
            {mode === 'battle' && t === 1 && <div className="lom-row lom-row--tight">
              <button type="button" className="lom-ghost lom-small" data-testid="lom-pick-rival" onClick={() => setPicking(picking === 1 ? 0 : 1)}>{picking === 1 ? '‹ Volver a mi equipo' : 'Elegir las de la computadora'}</button>
              {!full(1) && <button type="button" className="lom-ghost lom-small" data-testid="lom-rival-random" onClick={fillRandom}>🎲 Completar al azar</button>}
            </div>}
          </section>)}
          {mode !== 'multi' && <div className="lom-chips" role="group" aria-label="Dificultad"><span>Dificultad</span>{DIFFICULTY_NAMES.map((n, i) => <button type="button" key={n} aria-pressed={difficulty === i} className={difficulty === i ? 'on' : ''} onClick={() => setDifficulty(i as Difficulty)}>{n}</button>)}</div>}
          <div className="lom-chips lom-chips--time" role="group" aria-label="Tiempo de turno"><span>Tiempo de turno</span>{TURN_TIMES.map(t => <button type="button" key={t} aria-pressed={prefs.turnT === t} className={prefs.turnT === t ? 'on' : ''} data-testid={`lom-turn-time-${t}`} title={turnTimeLabel(t)} aria-label={turnTimeLabel(t)} onClick={() => setPrefs({ turnT: t })}>{t}</button>)}<em>{prefs.turnT > 0 ? `${prefs.turnT} segundos por turno` : '0 = sin límite de tiempo'}</em></div>
          <button type="button" className="lom-go" data-testid="lom-confirm" disabled={mode === 'tower' ? !cupPlayers.length : !full(0) || (mode === 'multi' && picking === 1 && !full(1))} onClick={confirm}>
            {mode === 'tower' ? (cupPlayers.length ? 'Al Mundial ▶' : 'Elegí tu máquina') : !full(0) ? `Elegí ${counts[0] - teams[0].length} más` : mode === 'multi' && !full(1) ? 'Ahora el jugador 2 ▶' : !full(1) ? 'Elegir escenario (el resto al azar) ▶' : 'Elegir escenario ▶'}</button>
          <p className="lom-help">{mode === 'tower' ? 'Tocá una máquina para elegirla (otra vez para sacarla) · flechas y ENTER' : 'Tocá una máquina para sumarla al equipo que está eligiendo · tocá un cuadrado para sacarla · flechas y ENTER'}</p>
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

    {screen === 'cup' && cup && <>
      <Bar title="Mundial de Land of Machines" record={record} onBack={() => go('title')} />
      <div className="lom-cup">
        <CupBracket cup={cup} round={cupRound} />
        <div className="lom-cup-info" data-testid="lom-cup-info">
          {cupDone === 'champion' && cup.champion ? <h2 className="lom-cup-win">🏆 ¡{cup.humans.length > 1 ? `JUGADOR ${playerNo(cup, cup.champion)} · ` : ''}{MACHINES[cup.champion].name.toUpperCase()} CAMPEÓN DEL MUNDO!</h2>
            : cupDone === 'out' ? <p>{cup.humans.length > 1 ? 'Quedaron todos afuera' : 'Quedaste afuera'}. Campeón: <b>{cup.champion ? MACHINES[cup.champion].name : ''}</b></p>
            : (() => { const hm = humanMatch(cup, cupRound); if (!hm) return null; const { a, b } = hm.match, t0 = isHuman(cup, a) ? a : b, t1 = t0 === a ? b : a;
              const who = (id: MachineId) => isHuman(cup, id) ? (cup.humans.length > 1 ? `J${playerNo(cup, id)} · ${MACHINES[id].name}` : MACHINES[id].name) : `${MACHINES[id].name} (máquina)`;
              return <p><b>{CUP_ROUNDS[cupRound]}</b> · <b>{who(t0)}</b> ×3 vs <b>{who(t1)}</b> ×3 · {STAGES[cup.stages[cupRound]].name}{hm.two ? '' : ` · ${DIFFICULTY_NAMES[cupDifficulty(difficulty, cupRound)]}`}</p>; })()}
          <div className="lom-row">
            {cupDone ? <>
              <button type="button" className="lom-go" data-testid="lom-cup-again" onClick={() => openSelect('tower')} autoFocus>Otro Mundial ▶</button>
              <button type="button" className="lom-ghost" onClick={() => go('title')}>Menú</button>
            </> : <>
              <button type="button" className="lom-go" data-testid="lom-cup-go" onClick={fightCup} autoFocus>Ir a la batalla ▶</button>
              <button type="button" className="lom-ghost" onClick={() => go('title')}>Abandonar</button>
            </>}
          </div>
        </div>
      </div>
    </>}

    {screen === 'rps' && rps && rpsTeams && <div className="lom-rps-screen" style={{ backgroundImage: `url(${posterImg})` }}>
      <div className="lom-rps-teams">
        <TeamSquares ids={rpsTeams[0]} team={0} label="Equipo rojo" />
        <span>VS</span>
        <TeamSquares ids={rpsTeams[1]} team={1} label="Equipo azul" />
      </div>
      <RpsBox rps={rps} two={pvp} chars={['cometa', 'frost']} labels={pvp ? [roleOfTeam(0, rpsTeams), roleOfTeam(1, rpsTeams)] : ['VOS', 'RIVAL']}
        names={pvp ? [roleOfTeam(0, rpsTeams), roleOfTeam(1, rpsTeams)] : ['Tu equipo', 'Rival']} winLine="Empieza la batalla." onHand={pickHand} onOrder={() => {}} />
    </div>}

    {screen === 'vs' && match && <div className="lom-vs" onClick={() => go('playing')}>
      {([0, 1] as Team[]).map(t => <div key={t} className="lom-vs-side" style={{ ['--lom-team' as string]: TEAM_COLORS[t] }}>
        <div className="lom-vs-art">{match.teams[t].map((id, k) => <MachineArt key={k} id={id} v={1} flip={t === 1} />)}</div>
        <h2 className="lom-logo" data-testid={`lom-vs-name-${t}`}>{teamName(t)}</h2><small>{roles[t]} · {match.first === t ? 'EMPIEZA' : 'SEGUNDO'}</small>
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
          {hud && (hud.phase === 'turn' || hud.phase === 'shot') && <strong className={hud.turnLeft < 6 ? 'lom-hurry' : ''} data-testid="lom-timer">{hud.phase === 'turn' ? (Number.isFinite(hud.turnLeft) ? Math.ceil(hud.turnLeft) : '∞') : '·'}</strong>}
          {hud && hud.turns > SUDDEN_TURN && <em>MUERTE SÚBITA</em>}
          {hud?.strat && hud.phase !== 'intro' && <small className="lom-strat" data-testid="lom-strat">Plan de la máquina: <b>{hud.strat}</b></small>}
        </div>
      </div>
      <div className={`lom-stage${screen === 'playing' && hud?.phase === 'turn' && hud.turnLeft <= 5 ? ' lom-stage--alarm' : ''}`}>
        <canvas ref={canvasRef} className="lom-canvas" aria-label="Partida de Land of Machines" role="img" data-testid="lom-canvas"
          onPointerDown={onCanvasDown} onPointerMove={onCanvasMove} onPointerUp={onCanvasUp} onPointerCancel={onCanvasUp} onPointerLeave={e => { if (e.pointerType !== 'touch') pointer.current.on = false; }} />
        {prefs.helps && hud && activeTeam !== null && stepKey && <div ref={signRef} key={stepKey} className={`lom-steps${humanTurn ? '' : ' lom-steps--cpu'}`} data-testid="lom-steps" aria-label={`Acción ${Number(stepKey.split('-')[2]) + 1} de ${ACTIONS}`}>{Number(stepKey.split('-')[2]) + 1}/{ACTIONS}</div>}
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
            onPick={screen === 'playing' && humanTurn && activeTeam === t && hud?.phase === 'turn' && hud.actions < ACTIONS && hud.move === 'ready' ? k => { const g = gameRef.current, i = (t === 0 ? 0 : mt[0].length) + k; if (g && canSelect(g, i)) { selectMachine(g, i); manual.current = 0; } } : undefined} />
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
        {!touch && <p className="lom-keys">{ACTIONS} acciones por turno (moverse o disparar) · clic en un cuadrado: otra máquina · ← → moverse · ↑ propulsor · mouse: altura = mira, cerca = más lejos · 1-4 arma · ESPACIO o clic: fuego</p>}
        {touch && <p className="lom-keys">Tocá un cuadrado para elegir la máquina · un dedo en la pantalla: mira y fuerza · dos dedos: mover la cámara</p>}
      </aside>
      {screen === 'paused' && <div className="lom-overlay" role="dialog" aria-label="Pausa"><div className="lom-card"><h2>Pausa</h2>
        <button type="button" className="lom-go" onClick={() => go('playing')} autoFocus>Seguir ▶</button>
        <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; go('title'); }}>Salir al menú</button></div></div>}
      {screen === 'result' && result && <div className="lom-overlay" role="dialog" aria-label="Resultado"><div className="lom-card lom-result" style={{ ['--lom-team' as string]: TEAM_COLORS[result.winner] }}>
        <div className="lom-result-art">{mt[result.winner].map((id, k) => <MachineArt key={k} id={id} v={1} />)}</div>
        <h2>{pvp ? `¡GANA ${roles[result.winner]}!` : result.winner === 0 ? '¡GANASTE!' : '¡PERDISTE!'}</h2>
        <table className="lom-table"><thead><tr><th /><th>{teamName(0)}</th><th>{teamName(1)}</th></tr></thead><tbody>
          <tr><td>Máquinas en pie</td><td>{result.standing[0]}</td><td>{result.standing[1]}</td></tr>
          <tr><td>Daño hecho</td><td>{result.dmg[0]}%</td><td>{result.dmg[1]}%</td></tr>
          <tr><td>Disparos</td><td>{result.shots[0]}</td><td>{result.shots[1]}</td></tr></tbody></table>
        <div className="lom-row">
          {mode === 'tower' && <button type="button" className="lom-go" data-testid="lom-next" onClick={afterCupMatch} autoFocus>Volver al cuadro ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-go" data-testid="lom-rematch" onClick={() => beginRps(match.teams, match.diff)} autoFocus>Revancha ▶</button>}
          {mode !== 'tower' && <button type="button" className="lom-ghost" onClick={() => openSelect(mode)}>Elegir otras máquinas</button>}
          {mode !== 'tower' && <button type="button" className="lom-ghost" onClick={() => { gameRef.current = null; go('title'); }}>Menú</button>}
        </div>
      </div></div>}
    </div>}

  </section>;
}
