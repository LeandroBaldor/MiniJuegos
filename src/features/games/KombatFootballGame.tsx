import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TouchGrips } from './TouchGrips';
import { GamePad } from './GamePad';
import { fitViewport, pixelRatio, useFitScreen } from './fitScreen';
import { Link } from 'react-router-dom';
import { CHARS, CHAR_IDS, STAGES, STATS, type CharId, type StageId } from './kombat';
import { HALF, SPOTS, clockText, futbolScore, newMatch, noFInput, startMatch, stepMatch, takeEvents, tapSpot, type FInput, type FMatch } from './kombatFutbol';
import { cpuHand, rpsWinner, type Hand } from './kombatPenalties';
import { drawFutbol, hitTest, lastCam } from './kombatFutbolArt';
import { project } from './kombatBasketArt';
import { CUP_ROUNDS, MAX_CUP_PLAYERS, advanceCup, cupSlot, isHuman, newCup, nextHumanMatch, playerNo, setMatchScore, type Cup } from './kombatVoleyCup';
import { KombatShootout } from './KombatShootout';
import { HAND_KEYS, RPS_STEP, RpsBox, type Rps } from './KombatPenaltiesGame';
import { drawSoccerThumb } from './kombatSoccerArt';
import { drawFighterCard, drawPortrait, setLowFx } from './kombatFighters';
import { setNoGrain } from './gravityMonsters';
import spaceBg from './assets/fondos/kf-espacio.webp'; // (el espacio de la selección, ya pintado: antes se dibujaba al abrir y trababa el menú)
import menuBg from './assets/fondos/kf-menu.webp';
import { onBackdropLoad, preloadBackdrops } from './kombatScenery';
import {
  playGameOver, playKfBlock, playKfBall, playKfButton, playKfEnergy, playKfSelectVoice, playKfThunder, playKfGoal, playKfVsSentence, playKfHit, playKfKickoffVoice, playKfName, playKfPost,
  playPenArm, playRefWhistle, playStart, playWinFanfare, preloadKombatSounds, preloadKombatUi, setCrowd, setKfMusic,
} from './sounds';
import { EndBanner } from './EndBanner';
import { Fireworks } from './Fireworks';

// ---------------------------------------------------------------- Récords (en el navegador)
const RECORD_KEY = 'escritorio-personal-juegos:kombat';
export interface KombatRecord { wins: number; losses: number; best: number; cups: number }
export const readKombatRecord = (): KombatRecord => {
  try { const v = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null'); return v && typeof v.wins === 'number' ? v : { wins: 0, losses: 0, best: 0, cups: 0 }; } catch { return { wins: 0, losses: 0, best: 0, cups: 0 }; }
};
const saveRecord = (r: KombatRecord) => { try { localStorage.setItem(RECORD_KEY, JSON.stringify(r)); } catch { /* sin almacenamiento */ } };

type Mode = 'cpu' | 'versus' | 'world';
type Screen = 'menu' | 'select' | 'vs' | 'ladder' | 'stage' | 'tactics' | 'howto' | 'playing' | 'paused' | 'result' | 'champion';
// Fácil: reacciona lento, se equivoca seguido y deja espacios. Normal: errores naturales. Difícil: se ubica mejor, marca
// de cerca y patea con más precisión. Nunca juega perfecto.
const DIFFICULTY = [
  { name: 'Fácil', level: 0.2, desc: 'Reacciona lento, se equivoca seguido y deja espacios' },
  { name: 'Normal', level: 0.55, desc: 'Se mueve, marca y se equivoca como cualquiera' },
  { name: 'Difícil', level: 0.9, desc: 'Mejor ubicada, marca de cerca y patea preciso' },
];
// El Mundial (igual que el de Kombat Penales y Kombat Voley): los 16 luchadores en un cuadro de octavos, cuartos,
// semifinal y final, con hasta MAX_CUP_PLAYERS personas. La máquina es más difícil en cada fase.
const ROUNDS = CUP_ROUNDS;
const cupLevel = (n: number) => 0.3 + n * 0.17;
// En los penales (si empatan): cuánto llega el arquero de la máquina (lo mismo que en Kombat Penales).
const PEN_REACH = [0.12, 0.3, 0.5];
const cupPenReach = (n: number) => 0.18 + n * 0.1;
const cupChars = (cup: Cup, n: number): [CharId, CharId] => nextHumanMatch(cup, n)?.chars ?? [cup.humans[0], CHAR_IDS.find(c => !isHuman(cup, c))!];

// Teclas (por la tecla física). Un jugador: flechas o WASD para ir de un círculo a otro (y apuntar), ESPACIO: patear
// (atacando) o sacarla (defendiendo). Dos jugadores: J1 con WASD + ESPACIO y J2 con las flechas + ENTER.
type Key = keyof FInput;
const KEYS_SOLO: Record<string, Key> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'act' };
const KEYS_P1: Record<string, Key> = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'act' };
const KEYS_P2: Record<string, Key> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'act', NumpadEnter: 'act', Numpad0: 'act' };
interface KeyHelp { move: string[]; act: string }
const helpFor = (two: boolean, side: 0 | 1): KeyHelp => two ? side === 0 ? { move: ['W', 'A', 'S', 'D'], act: 'ESPACIO' } : { move: ['↑', '←', '↓', '→'], act: 'ENTER' } : { move: ['↑', '←', '↓', '→'], act: 'ESPACIO' };

// El marcador: los goles, el reloj del tiempo, la cuenta de 30 del ataque y quién ataca.
interface Hud { score: [number, number]; clock: string; half: string; poss: number; attack: 0 | 1; live: boolean }
const hudOf = (m: FMatch): Hud => ({
  score: [m.teams[0].goals, m.teams[1].goals], clock: clockText(m.clock), half: m.half === 1 ? '1T' : '2T',
  poss: Math.max(0, Math.ceil(m.poss)), attack: m.attack, live: m.phase === 'play' || m.phase === 'shot' || m.phase === 'setup',
});
const humansOf = (m: FMatch) => ([0, 1] as const).filter(t => m.teams[t].human);
const QUALITY = [1, 0.82, 0.68, 0.55]; // escalones de resolución del partido
const sameHud = (a: Hud, b: Hud) => JSON.stringify(a) === JSON.stringify(b);

interface Shout { id: number; text: string; sub?: string; kind: 'goal' | 'fatal' | 'info' | 'block' | 'extra' }

// La cara (cuadrada para la grilla, redonda para la barra de arriba).
function Portrait({ char, size, mirror = false, square = false }: { char: CharId; size: number; mirror?: boolean; square?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const k = pixelRatio(); c.width = size * k; c.height = size * k;
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.setTransform(k, 0, 0, k, 0, 0); drawPortrait(ctx, char, size, 0, mirror, square);
  }, [char, size, mirror, square]);
  return <canvas ref={ref} className="kf-portrait" style={{ width: size, height: size }} aria-hidden="true" />;
}
// El luchador entero, respirando, como en la pantalla de selección de los juegos de pelea.
// Las barras de velocidad, fuerza y salto (0 a 100). A la izquierda: nombre, barra y número; a la derecha (el
// rival) al revés: número, barra y nombre, y la barra se llena desde la derecha.
const STAT_ROWS = [['Velocidad', 'speed'], ['Fuerza', 'strength'], ['Salto', 'jump']] as const;
// El equipo: el jugador y su arquero (los dos del mismo luchador). Atacando, el jugador solo contra el rival y el arquero
// rival. La cancha desde arriba (la de Kombat Basket con el arco y las áreas) con los 13 círculos: 3 en el área chica, 5 en
// el área grande y 5 afuera.
function TeamMini({ color, testId }: { color: string; testId?: string }) {
  const W = 300, H = 170, sx = (x: number) => W / 2 + x * 18, sz = (z: number) => 10 + z * 14.6;
  return <svg className="kf-formation-mini" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cancha con 13 círculos: tu jugador contra el rival y el arquero rival" data-testid={testId}>
    <rect x={sx(-7.5)} y="6" width={15 * 18} height={H - 12} fill="#7c4a1e" />
    <g fill="none" stroke="#fde7c7" strokeWidth="1.4" opacity="0.9">
      <rect x={sx(-7.5)} y="6" width={15 * 18} height={H - 12} />
      <rect x={sx(-6.8)} y={sz(0)} width={13.6 * 18} height={6.2 * 14.6} />
      <rect x={sx(-3.7)} y={sz(0)} width={7.4 * 18} height={2.4 * 14.6} />
      <line x1={sx(-3)} y1={sz(0) - 2} x2={sx(3)} y2={sz(0) - 2} strokeWidth="4" stroke="#fff" />
    </g>
    {SPOTS.map(sp => <circle key={sp.id} cx={sx(sp.x)} cy={sz(sp.z)} r="6" fill="none" stroke="#ffffffaa" strokeWidth="1.4" />)}
    <circle cx={sx(SPOTS[10].x)} cy={sz(SPOTS[10].z)} r="7" fill={color} stroke="#000" strokeWidth="1.3" /><text x={sx(SPOTS[10].x)} y={sz(SPOTS[10].z) + 3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#000">VOS</text>
    <circle cx={sx(SPOTS[5].x)} cy={sz(SPOTS[5].z)} r="6" fill="#ef4444" stroke="#000" strokeWidth="1.2" /><text x={sx(SPOTS[5].x)} y={sz(SPOTS[5].z) + 3} textAnchor="middle" fontSize="7" fontWeight="900" fill="#000">R</text>
    <circle cx={sx(0)} cy={sz(0.55)} r="6" fill="#fde047" stroke="#000" strokeWidth="1.2" /><text x={sx(0)} y={sz(0.55) + 3} textAnchor="middle" fontSize="7" fontWeight="900">A</text>
  </svg>;
}

function StatBars({ char, right = false, testId }: { char: CharId; right?: boolean; testId?: string }) {
  return <><div className={`kf-stats${right ? ' kf-stats--r' : ''}`} data-testid={testId}>
    {STAT_ROWS.map(([label, k]) => { const v = STATS[char][k]; return <div key={k} className="kf-stat" aria-label={`${label} ${v}`}>
      <span>{label}</span>
      <i style={{ ['--v' as string]: `${v}%`, ['--c' as string]: `hsl(${Math.round(v * 1.2)} 85% 48%)` }}><b /></i>
      <em>{v}</em>
    </div>; })}
  </div>
  </>;
}
function FighterCard({ char, w, h, mirror = false }: { char: CharId; w: number; h: number; mirror?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const k = pixelRatio(2); c.width = w * k; c.height = h * k;
    const ctx = c.getContext('2d'); if (!ctx) return;
    let frame = 0; const t0 = performance.now();
    const draw = (now: number) => { ctx.setTransform(k, 0, 0, k, 0, 0); drawFighterCard(ctx, char, w, h, (now - t0) / 1000, mirror); frame = requestAnimationFrame(draw); };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [char, w, h, mirror]);
  return <canvas ref={ref} style={{ width: w, height: h }} aria-hidden="true" />;
}
// La copa y el cuadro del mundial (igual que en Kombat Penales; si empataron, los penales entre paréntesis).
const Trophy = ({ size }: { size: number }) => <svg className="kv-trophy" width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true">
  <defs>
    <linearGradient id="kf-gold" x1="0" x2="1"><stop offset="0" stopColor="#7c4a03" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".55" stopColor="#f59e0b" /><stop offset="1" stopColor="#78350f" /></linearGradient>
    <radialGradient id="kf-ballg" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".7" stopColor="#e5e7eb" /><stop offset="1" stopColor="#6b7280" /></radialGradient>
  </defs>
  <circle cx="50" cy="20" r="17" fill="url(#kf-ballg)" stroke="#111" strokeWidth="1.5" />
  <polygon points="50,13 57,18 54,26 46,26 43,18" fill="#111" />
  <path d="M50 13 V4 M57 18 L66 15 M54 26 L59 33 M46 26 L41 33 M43 18 L34 15" stroke="#111" strokeWidth="1.5" />
  <path d="M22 38 H78 C78 62 66 74 56 78 V90 H44 V78 C34 74 22 62 22 38 Z" fill="url(#kf-gold)" stroke="#451a03" strokeWidth="1.5" />
  <path d="M22 44 C8 44 8 62 26 64 M78 44 C92 44 92 62 74 64" fill="none" stroke="url(#kf-gold)" strokeWidth="5" />
  <path d="M30 98 H70 L74 112 H26 Z" fill="url(#kf-gold)" stroke="#451a03" strokeWidth="1.5" />
  <rect x="38" y="88" width="24" height="11" rx="2" fill="#92400e" />
  <rect x="20" y="111" width="60" height="10" rx="2" fill="#1c1917" stroke="#a16207" strokeWidth="1.5" />
  <text x="50" y="119" textAnchor="middle" fontSize="6.4" fontWeight="900" fill="#fcd34d" fontFamily="system-ui">KOMBAT FOOTBALL</text>
  <path d="M34 44 C34 58 40 66 46 70" fill="none" stroke="#fff8" strokeWidth="3" strokeLinecap="round" />
</svg>;
function WorldBracket({ cup, round, reveal, width, height }: { cup: Cup; round: number; reveal: number; width: number; height: number }) {
  const W = width, H = height, col = W / 10, S = Math.round(Math.max(26, Math.min(col * 0.74, (H / 8) * 0.78))), top = 22, ph = H - top;
  const pos = (c: number, k: number) => {
    const half = (16 >> c) / 2, left = k < half, j = left ? k : k - half;
    return { x: left ? (c + 0.5) * col : W - (c + 0.5) * col, y: top + (j + 0.5) * ph / half, left };
  };
  const mine = nextHumanMatch(cup, round), champ = cup.champion;
  const lines: React.ReactNode[] = [], slots: React.ReactNode[] = [];
  for (let c = 0; c < 4; c++) for (let k = 0; k < (16 >> c); k++) {
    const p = pos(c, k), sl = cupSlot(cup, c, k), sgn = p.left ? 1 : -1, xin = p.x + sgn * S / 2;
    const n = c < 3 ? pos(c + 1, Math.floor(k / 2)) : { x: W / 2, y: top + ph / 2 }, nS = c < 3 ? S : S * 1.3, xout = n.x - sgn * nS / 2, xm = (xin + xout) / 2;
    const you = !!sl && isHuman(cup, sl.char), fresh = c === reveal - 1 && sl?.won;
    const color = sl?.won ? (you ? '#fbbf24' : '#e2e8f0') : sl?.lost ? '#33415588' : '#64748b88';
    lines.push(<path key={`l${c}-${k}`} className={fresh ? 'kv-line-new' : undefined} d={`M${xin} ${p.y} H${xm} V${n.y} H${xout}`} fill="none" stroke={color} strokeWidth={sl?.won ? (you ? 4 : 3) : 2} strokeLinejoin="round" pathLength={1} />);
    const current = !!mine && c === round && !champ && Math.floor(k / 2) === mine.index;
    slots.push(<div key={`s${c}-${k}-${sl?.char ?? ''}`} data-testid={`kf-slot-${c}-${k}`} title={sl ? CHARS[sl.char].name : undefined}
      className={`kv-slot${sl ? '' : ' kv-slot--empty'}${you ? ' kv-slot--you' : ''}${sl?.lost ? ' kv-slot--out' : ''}${current ? ' kv-slot--now' : ''}${c === reveal && c > 0 ? ' kv-slot--new' : ''}`}
      style={{ left: p.x - S / 2, top: p.y - S / 2, width: S, height: S, ['--d' as string]: `${0.15 + (k % (8 >> c)) * 0.05}s` }}>
      {sl ? <Portrait char={sl.char} size={S - 6} mirror={!p.left} square /> : <span>?</span>}
      {c === 0 && sl && you && cup.humans.length > 1 && <i className="kv-seed kv-seed--you" style={{ [p.left ? 'right' : 'left']: S + 4 }}>J{playerNo(cup, sl.char)}</i>}
      {sl && sl.score !== null && <b className={`kv-score${sl.won ? ' kv-score--won' : ''}`} style={{ [p.left ? 'left' : 'right']: S + 3 }}>{sl.score}{sl.pen !== null ? <small> ({sl.pen})</small> : null}</b>}
    </div>);
  }
  const cS = Math.round(S * 1.3);
  return <div className="kv-bracket" data-testid="kf-bracket" style={{ width: W, height: H }}>
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={t} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={`r${t}`} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: W - (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    <svg className="kv-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{lines}</svg>
    {slots}
    <div className="kv-cup" style={{ left: W / 2, top: top + ph / 2 - cS / 2 - Math.min(ph * 0.42, col * 2.3) - 4 }}><Trophy size={Math.min(ph * 0.34, col * 1.85)} /></div>
    <div data-testid="kf-champion" className={`kv-slot kv-slot--champ${champ ? (isHuman(cup, champ) ? ' kv-slot--you' : '') : ' kv-slot--empty'}${reveal === 4 ? ' kv-slot--new' : ''}`} title={champ ? CHARS[champ].name : 'Campeón'}
      style={{ left: W / 2 - cS / 2, top: top + ph / 2 - cS / 2, width: cS, height: cS, ['--d' as string]: '0.4s' }}>
      {champ ? <Portrait char={champ} size={cS - 6} square /> : <span>🏆</span>}
    </div>
    <small className="kv-note" style={{ top: top + ph / 2 + cS / 2 + 8 }}>{champ ? `CAMPEÓN: ${CHARS[champ].name}` : 'Cruces sorteados al azar'}</small>
  </div>;
}
// Las personas elegidas para el mundial (a la derecha de la selección).
function CupPlayers({ players, w, h }: { players: CharId[]; w: number; h: number }) {
  return <div className="kf-pick kf-pick--2 kv-players" style={{ width: w, minHeight: h }} data-testid="kf-cup-players">
    <b>JUGADORES</b>
    {players.length ? <ol>{players.map((c, i) => <li key={c} style={{ ['--kf-c' as string]: CHARS[c].color }}><Portrait char={c} size={Math.min(56, Math.floor(h / Math.max(5, players.length + 2)))} square /><span><small>JUGADOR {i + 1}</small>{CHARS[c].name}</span></li>)}</ol>
      : <p>Elegí uno o más luchadores (hasta {MAX_CUP_PLAYERS}). Los demás los maneja la máquina.</p>}
    <small>{players.length > 1 ? 'No se cruzan en octavos' : 'Cruces sorteados al azar'}</small>
  </div>;
}
function StageThumb({ stage, w, h }: { stage: StageId; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => onBackdropLoad(() => setLoaded(n => n + 1)), []); // cuando llega el fondo pintado, se redibuja
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const k = pixelRatio(2); c.width = w * k; c.height = h * k;
    const ctx = c.getContext('2d'); if (!ctx) return;
    ctx.setTransform(k, 0, 0, k, 0, 0); drawSoccerThumb(ctx, stage, w, h);
  }, [stage, w, h, loaded]);
  return <canvas ref={ref} style={{ width: '100%', aspectRatio: `${w}/${h}` }} aria-hidden="true" />;
}
const Keys = ({ keys }: { keys: string[] }) => <span className="kf-combo">{keys.map((k, i) => <span key={i}>{i > 0 && <i>+</i>}<kbd>{k}</kbd></span>)}</span>;

export function KombatFootball() {
  const fit = useFitScreen(); // celulares y tablets en horizontal: igual que en la computadora, más chico
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null); // el fondo, en su propio lienzo: siempre con toda la calidad
  const matchRef = useRef<FMatch | null>(null);
  const inputs = useRef<[FInput, FInput]>([noFInput(), noFInput()]);
  const latch = useRef<[Partial<FInput>, Partial<FInput>]>([{}, {}]); // teclas tocadas muy rápido (entre dos cuadros): cuentan igual
  const [screen, setScreen] = useState<Screen>('menu');
  useEffect(() => { // (para probar en desarrollo: mirar el partido)
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __kfMatch?: () => FMatch | null; __kfNodeAt?: (i: number) => { x: number; y: number } | null };
    w.__kfMatch = () => matchRef.current;
    w.__kfNodeAt = i => { // dónde se ve un círculo en la pantalla (para las pruebas con el mouse)
      const m = matchRef.current, c = canvasRef.current, cam = m && lastCam(m), n = SPOTS[i]; if (!m || !c || !cam || !n) return null;
      const p = project(cam, [n.x, 0, n.z]), r = c.getBoundingClientRect(); if (!p) return null;
      return { x: r.left + p.x * (r.width / c.width), y: r.top + p.y * (r.height / c.height) };
    };
  }, []);
  const [mode, setMode] = useState<Mode>('cpu');
  const [p1, setP1] = useState<CharId>('cometa');
  const [p2, setP2] = useState<CharId>('inferno');
  const [pick, setPick] = useState<0 | 1>(0); // a quién se está eligiendo
  const [cursor, setCursor] = useState(0);
  const [stage, setStage] = useState<StageId>('industrial');
  const [difficulty, setDifficulty] = useState(1);
  const [round, setRound] = useState(0);
  const [reveal, setReveal] = useState(0);
  const [cup, setCup] = useState<Cup>(() => newCup('cometa'));
  const [players, setPlayers] = useState<CharId[]>([]); // las personas del mundial (jugador 1, 2…)
  const [cupOut, setCupOut] = useState(false); // ya no queda ninguna persona en el mundial
  const cupMatch = useRef<{ index: number; flipped: boolean } | null>(null);
  const [pvp, setPvp] = useState(false); // el partido es entre dos personas (2 jugadores, o dos personas en el mundial)
  const pvpRef = useRef(false);
  // la tanda de penales si el partido terminó empatado (la de Kombat Penales)
  const [pens, setPens] = useState<{ key: number; stage: StageId; reach: number } | null>(null);
  const goalsRef = useRef<[number, number]>([0, 0]);
  const [hud, setHud] = useState<Hud | null>(null);
  const [shouts, setShouts] = useState<Shout[]>([]);
  const [record, setRecord] = useState(readKombatRecord);
  const [result, setResult] = useState<{ winner: 0 | 1; score: [number, number]; pens?: [number, number] } | null>(null);
  const [fighting, setFighting] = useState<[CharId, CharId]>(['cometa', 'inferno']);
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && fitViewport().w < 700);
  const [vp, setVp] = useState(() => typeof window !== 'undefined' ? fitViewport() : { w: 1280, h: 720 });
  const screenRef = useRef(screen); useEffect(() => { screenRef.current = screen; }, [screen]);
  const modeRef = useRef(mode); useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { const on = () => { setNarrow(fitViewport().w < 700); setVp(fitViewport()); }; window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const labelsRef = useRef<string[]>(['VOS', 'CPU']); // la marca arriba del que maneja cada persona
  // El piedra, papel o tijera del principio (como en Kombat Penales): el que gana elige atacar o defender primero.
  const [rps, setRpsState] = useState<Rps | null>(null);
  const rpsRef = useRef<Rps | null>(null);
  const setRps = useCallback((r: Rps | null) => { rpsRef.current = r; setRpsState(r); }, []);
  const rpsTimers = useRef<number[]>([]);
  const startRpsRef = useRef<() => void>(() => {});
  const later = (ms: number, f: () => void) => { rpsTimers.current.push(window.setTimeout(f, ms)); };
  useEffect(() => () => { rpsTimers.current.forEach(t => clearTimeout(t)); }, []);
  const shoutId = useRef(0);
  const shout = useCallback((text: string, kind: Shout['kind'], sub?: string, ms = 1800) => {
    const id = ++shoutId.current;
    setShouts(list => [...list.filter(s => kind === 'info' ? s.kind !== 'info' : s.kind === 'info'), { id, text, sub, kind }].slice(-3));
    setTimeout(() => setShouts(list => list.filter(s => s.id !== id)), ms);
  }, []);

  // Calidad del dibujo: si los cuadros tardan mucho (celular lento) baja un escalón; si sobra, vuelve a subir.
  const quality = useRef(0);
  const backdropTick = useRef(0); // (cuando termina de cargar un fondo, se vuelve a pintar)
  useEffect(() => onBackdropLoad(() => { backdropTick.current++; }), []);
  const paint = useCallback(() => {
    const el = stageRef.current, canvas = canvasRef.current, m = matchRef.current;
    if (!el || !canvas || !m) return;
    // como mucho ~1920 × 1100 píxeles reales: en pantallas grandes o retina el dibujo no se pone lento. En celulares
    // y tablets un poco menos, y si igual va lento (quality baja sola) se dibuja con menos píxeles.
    const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
    const k = Math.min(pixelRatio(touch ? 1.5 : 2), (touch ? 1280 : 1920) / Math.max(1, el.clientWidth), (touch ? 760 : 1100) / Math.max(1, el.clientHeight)) * QUALITY[quality.current], w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const low = touch || quality.current > 0; setLowFx(low); setNoGrain(low);
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    const humans = humansOf(m), inPlay = screenRef.current === 'playing' || screenRef.current === 'paused';
    // (como Kombat Basket: la cámara deja libres los carteles de arriba y, en el celular parado, los botones de abajo)
    let topPx = Math.min(110, el.clientHeight * 0.16), botPx = 14;
    if (el.clientHeight > el.clientWidth) {
      const er = el.getBoundingClientRect(), poss = document.querySelector('.kf-poss');
      if (poss) topPx = Math.max(topPx, Math.min(el.clientHeight * 0.3, poss.getBoundingClientRect().bottom - er.top + 8));
      for (const pad of document.querySelectorAll('.kf-pad .gpad-panel')) { const pr = pad.getBoundingClientRect(); if (pr.height > 0 && pr.top < er.bottom) botPx = Math.max(botPx, Math.min(el.clientHeight * 0.4, er.bottom - pr.top + 6)); }
    }
    drawFutbol(ctx, m, w, h, { humans: inPlay ? humans : [], labels: labelsRef.current, safe: { top: Math.round(topPx * k), bottom: Math.round(botPx * k), left: Math.round(10 * k), right: Math.round(10 * k) }, inputs: inputs.current });
    setNoGrain(false); // (los otros juegos sí la usan)
  }, []);

  // El partido que se ve de fondo en los menús (dos máquinas jugando).
  const menuish = screen === 'menu' || screen === 'select' || screen === 'vs' || screen === 'ladder' || screen === 'stage' || screen === 'howto';
  const demoStage = screen === 'stage' || screen === 'howto' ? (mode === 'world' ? cup.stages[round] : stage) : 'industrial';
  useLayoutEffect(() => {
    if (!menuish) return;
    const m = newMatch(demoStage, [p1, p2], [0.6, 0.6]);
    startMatch(m, 0);
    matchRef.current = m;
    let frame = 0, last = performance.now();
    const tick = (now: number) => { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; stepMatch(m, [noFInput(), noFInput()], dt); takeEvents(m); if (m.clock < 5) m.clock = HALF; if (screenRef.current !== 'select' && screenRef.current !== 'ladder' && screenRef.current !== 'menu') paint(); /* (detrás del menú no se ve) */ frame = requestAnimationFrame(tick); }; // tapado por la selección: no se dibuja
    frame = requestAnimationFrame(tick);
    const observer = new ResizeObserver(paint); if (stageRef.current) observer.observe(stageRef.current);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [menuish, demoStage, p1, p2, paint]);

  const begin = useCallback((n = round) => {
    playStart(); preloadKombatSounds();
    const world = mode === 'world', cm = world ? nextHumanMatch(cup, n) : null;
    const st = world ? cup.stages[n] : stage, pair: [CharId, CharId] = cm ? cm.chars : [p1, p2];
    const both = cm ? cm.humans[1] : mode === 'versus';
    cupMatch.current = cm ? { index: cm.index, flipped: cm.flipped } : null;
    pvpRef.current = both; setPvp(both);
    const level = world ? cupLevel(n) : DIFFICULTY[difficulty].level;
    const m = newMatch(st, pair, [null, both ? null : level], Math.random);
    matchRef.current = m; setFighting(pair);
    inputs.current = [noFInput(), noFInput()];
    labelsRef.current = both ? ['J1', 'J2'] : ['VOS', 'CPU'];
    setHud(hudOf(m)); setResult(null); setShouts([]); setPens(null); setRps(null);
    setScreen('playing');
  }, [mode, stage, p1, p2, difficulty, round, cup, setRps]);
  // Termina el partido (en el tiempo, o en los penales): el récord, el resultado y, en el mundial, se anota en el cuadro.
  const finishMatch = useCallback((winner: 0 | 1, score: [number, number], penScore?: [number, number]) => {
    const both = pvpRef.current, win = winner === 0, rec = readKombatRecord();
    if (!both) { if (win) rec.wins++; else rec.losses++; saveRecord(rec); setRecord(rec); }
    const cm = cupMatch.current;
    if (modeRef.current === 'world' && cm) {
      const sw = (v: [number, number]): [number, number] => cm.flipped ? [v[1], v[0]] : v;
      setCup(c => setMatchScore(c, round, cm.index, sw(score), penScore ? sw(penScore) : undefined));
    }
    setResult({ winner, score, pens: penScore }); setPens(null);
    if (win || both) playWinFanfare(); else playGameOver();
    setScreen('result');
  }, [round]);
  // Después de un partido del mundial: el que sigue de la misma fase, o se cierra la fase (o termina el mundial).
  const continueCup = () => {
    const a = advanceCup(cup, round, Math.random, futbolScore);
    setCup(a.cup); setRound(a.round); setReveal(a.reveal); setCupOut(a.done === 'out');
    if (a.done === 'champion') { const rec = readKombatRecord(); rec.cups++; saveRecord(rec); setRecord(rec); playWinFanfare(); }
    setScreen(a.done === 'champion' ? 'champion' : 'ladder');
  };
  // Arranca el mundial con las personas elegidas (si no eligió a nadie, con el luchador marcado).
  const startCup = useCallback(() => {
    const list = players.length ? players : [CHAR_IDS[cursor]];
    setPlayers(list); setCup(newCup(list, Math.random, true)); setRound(0); setReveal(0); setCupOut(false); setScreen('ladder');
  }, [players, cursor]);

  // ---------------------------------------------------------------- La selección (estilo juego de pelea)
  const chooseChar = useCallback((idx: number) => {
    const id = CHAR_IDS[idx];
    if (pick === 0) playKfName(id, 0.12); // (el rival lo dice la frase de la pantalla VS)
    if (pick === 0) {
      setP1(id);
      if (mode === 'world') { setPlayers(list => list.includes(id) ? list.filter(c => c !== id) : list.length < MAX_CUP_PLAYERS ? [...list, id] : list); return; } // (se agrega o se saca)
      setPick(1); const other = CHAR_IDS.indexOf(p2 === id ? CHAR_IDS[(idx + 1) % 16] : p2); setCursor(other); if (p2 === id) setP2(CHAR_IDS[other]);
    } else { setP2(id); setScreen('vs'); playKfVsSentence(p1, id); } // los dos frente a frente antes de elegir el escenario
  }, [pick, mode, p1, p2]);
  const cols = 4; // la grilla es un cuadrado de 4 × 4
  // teclado de las pantallas de elegir
  useEffect(() => {
    if (screen !== 'select' && screen !== 'vs' && screen !== 'stage' && screen !== 'tactics' && screen !== 'howto' && screen !== 'ladder') return;
    const down = (e: KeyboardEvent) => {
      const k = e.code;
      if (screen === 'vs') { if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); setScreen('stage'); } else if (k === 'Escape' || k === 'Backspace') { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); } return; }
      if (screen === 'ladder') { if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); setScreen(cupOut ? 'menu' : 'tactics'); } else if ((k === 'Escape' || k === 'Backspace') && round === 0 && !cupOut) setScreen('select'); return; }
      if (screen === 'howto') { if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); begin(mode === 'world' ? round : 0); } else if (k === 'Escape') setScreen('tactics'); return; }
      if (screen === 'tactics') { if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); setScreen('howto'); } else if (k === 'Escape' || k === 'Backspace') setScreen(mode === 'world' ? 'ladder' : 'stage'); return; }
      const n = screen === 'select' ? 16 : STAGES.length, c = screen === 'select' ? cols : narrow ? 2 : 4;
      const cur = screen === 'select' ? cursor : STAGES.findIndex(s => s.id === stage);
      let next: number;
      if (k === 'ArrowLeft' || k === 'KeyA') next = (cur + n - 1) % n;
      else if (k === 'ArrowRight' || k === 'KeyD') next = (cur + 1) % n;
      else if (k === 'ArrowUp' || k === 'KeyW') next = (cur - c + n) % n;
      else if (k === 'ArrowDown' || k === 'KeyS') next = (cur + c) % n;
      else if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); if (screen === 'select') chooseChar(cursor); else setScreen('tactics'); return; }
      else if (k === 'Escape' || k === 'Backspace') { if (screen === 'stage') setScreen('vs'); else if (pick === 1) { setPick(0); setCursor(CHAR_IDS.indexOf(p1)); } else setScreen('menu'); return; }
      else return;
      e.preventDefault(); playKfButton(0.45);
      if (screen === 'select') { setCursor(next); playKfName(CHAR_IDS[next], 0.05); if (pick === 0) setP1(CHAR_IDS[next]); else setP2(CHAR_IDS[next]); } else setStage(STAGES[next].id);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [screen, cursor, cols, narrow, stage, pick, p1, p2, mode, round, begin, chooseChar, cupOut]);

  // La música del menú: suena mientras se elige y se corta cuando aparece el escenario del partido.
  useEffect(() => { preloadKombatUi(); preloadBackdrops(STAGES.map(st => st.id)); const img = new Image(); img.src = spaceBg; }, []); // (el espacio de la selección se baja antes de que haga falta)
  useEffect(() => {
    setKfMusic(menuish);
    if (!menuish) return;
    const first = () => setKfMusic(true); // sin un clic previo el navegador no deja sonar: arranca con el primero
    window.addEventListener('pointerdown', first, { once: true }); window.addEventListener('keydown', first, { once: true });
    return () => { window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
  }, [menuish]);
  useEffect(() => () => setKfMusic(false), []);

  // ---------------------------------------------------------------- El partido
  useEffect(() => {
    if (screen !== 'playing' || pens) { if (!pens) setCrowd(0); return; } // (en los penales manda la tanda)
    setCrowd(0.6);
    let slow = 1 / 60, checkT = 0;
    let frame = 0, last = performance.now(), acc = 0, bounceT = 0, lastBolt = -1;
    const human = (side: 0 | 1) => pvpRef.current || side === 0;
    const tick = (now: number) => {
      const m = matchRef.current; if (!m) return;
      // pasos fijos de 1/60 s: si la compu va lenta el partido no se pone en cámara lenta (hasta 6 pasos por cuadro)
      const dt = Math.min(0.2, (now - last) / 1000); last = now; acc += dt;
      slow = slow * 0.95 + dt * 0.05; checkT += dt;
      if (checkT > 1.5) { // como mucho un cambio cada 1,5 s (cambiar el tamaño rearma el fondo)
        if (slow > 1 / 45 && quality.current < QUALITY.length - 1) { quality.current++; checkT = 0; }
        else if (slow < 1 / 57 && quality.current > 0 && checkT > 6) { quality.current--; checkT = 0; }
      }
      for (let n = 0; acc >= 1 / 60 && n < 6; n++) {
        acc -= 1 / 60;
        const [a, b] = inputs.current, [la, lb] = latch.current;
        stepMatch(m, n === 0 ? [{ ...a, ...la }, { ...b, ...lb }] : inputs.current, 1 / 60);
        if (n === 0) latch.current = [{}, {}];
      }
      if (acc > 1 / 60) acc = 0;
      bounceT -= dt;
      if (m.stage === 'storm') { const k = Math.floor(m.time / 4.2); if (k !== lastBolt) { if (lastBolt >= 0) playKfThunder(0.6, 0.15); lastBolt = k; } } // los relámpagos del fondo con su trueno
      if (m.phase === 'rps' && !rpsRef.current) startRpsRef.current();
      for (const e of takeEvents(m)) {
        switch (e.type) {
          case 'move': if (human(e.side)) playKfBall(0.08, 1.6); break;
          case 'pass': playKfBall(0.5, 1.15); break;
          case 'receive': playKfBall(0.3, 1.3); break;
          case 'cut': playKfBlock(); shout('¡CORTADA!', 'info', undefined, 900); break;
          case 'shoot': playKfBall(1.1); if (e.ring === 2) playKfEnergy(0.4, 1.2); break;
          case 'bounce': if (bounceT <= 0 && e.power >= 0.1) { playKfBall(Math.min(0.7, 0.12 + e.power * 0.5), 1.12); bounceT = 0.08; } break;
          case 'post': playKfPost(); shout('¡PALO!', 'info', undefined, 1000); break;
          case 'miss': shout(e.over ? '¡POR ARRIBA!' : '¡AFUERA!', 'info', undefined, 1000); break;
          case 'block': playKfBlock(); playKfHit(0.5); shout('¡TAPADA!', 'info', undefined, 1000); break;
          case 'goal': playKfGoal(); shout('¡GOL!', 'goal', `${CHARS[e.scorer].name} · ${m.teams[0].goals} - ${m.teams[1].goals}`, 2400); break;
          case 'save': playKfBlock(); shout('¡ATAJADA!', 'info', undefined, 1000); break;
          case 'clear': if (e.ok) { playKfBall(1.3, 0.8); playKfThunder(0.4); shout('¡AFUERA DEL ESTADIO!', 'block', undefined, 1400); } else playKfBall(0.2, 0.8); break;
          case 'timeout': playRefWhistle('penalty'); shout('¡SE ACABARON LOS 30 SEGUNDOS!', 'info', undefined, 1400); break;
          case 'switch': if (human(e.side)) playKfButton(0.3); break;
          case 'possession': if (m.phase !== 'rps') shout(`ATACA ${CHARS[m.chars[e.side]].name}`, 'extra', pvpRef.current ? `Jugador ${e.side + 1}: 30 segundos` : human(e.side) ? 'Te toca atacar: 30 segundos' : 'Te toca defender', 1300); break;
          case 'whistle': playRefWhistle(e.kind); if (e.kind === 'kickoff') playKfKickoffVoice(m.half, 0.7); break;
          case 'halftime': shout('ENTRETIEMPO', 'extra', 'En el segundo tiempo ataca primero el otro', 2400); break;
          case 'penalties': shout('¡PENALES!', 'extra', `Terminó empatado ${m.teams[0].goals} - ${m.teams[1].goals}: se define por penales`, 2600); break;
        }
      }
      paint();
      const next = hudOf(m);
      setHud(prev => prev && sameHud(prev, next) ? prev : next);
      if (m.phase === 'end' && m.penalties && m.phaseT > 2.8) { // empate: a los penales (la tanda de Kombat Penales)
        goalsRef.current = [m.teams[0].goals, m.teams[1].goals];
        const md = modeRef.current, n = round;
        setPens({ key: m.time, stage: m.stage, reach: md === 'world' ? cupPenReach(n) : PEN_REACH[difficulty] });
        return;
      }
      if (m.phase === 'end' && m.phaseT > 3.2 && m.winner !== null) { // (antes, festejan los que ganaron)
        finishMatch(m.winner, [m.teams[0].goals, m.teams[1].goals]);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) setScreen('paused'); };
    document.addEventListener('visibilitychange', hide);
    const observer = new ResizeObserver(paint); if (stageRef.current) observer.observe(stageRef.current);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); observer.disconnect(); };
  }, [screen, paint, shout, round, pens, difficulty, finishMatch]);
  useEffect(() => () => setCrowd(0), []);

  // El piedra, papel o tijera (igual que en Kombat Penales; el que gana elige atacar o defender primero).
  const startRps = useCallback(() => { const two2 = pvpRef.current; setRps({ stage: 'pick', picker: 0, hands: [null, two2 ? null : cpuHand(Math.random)], frame: 0, winner: null, cpuOrder: null }); }, [setRps]);
  useEffect(() => { startRpsRef.current = startRps; }, [startRps]);
  const finishOrder = useCallback((winner: 0 | 1, order: 'first' | 'second') => {
    const m = matchRef.current; if (!m) return;
    rpsRef.current = null; setRpsState(null);
    startMatch(m, order === 'first' ? winner : winner === 0 ? 1 : 0);
  }, []);
  const pickHand = useCallback((h: Hand) => {
    const r = rpsRef.current; if (!r || r.stage !== 'pick' || screenRef.current !== 'playing') return;
    playKfButton(0.7);
    const hands: [Hand | null, Hand | null] = [...r.hands]; hands[r.picker] = h;
    if (pvpRef.current && r.picker === 0) { setRps({ ...r, hands, picker: 1 }); return; }
    setRps({ ...r, hands, stage: 'anim', frame: 0 });
    for (let f = 1; f <= 5; f++) later(f * RPS_STEP, () => { const cur = rpsRef.current; if (!cur) return; setRps({ ...cur, frame: f }); playPenArm(f === 5); });
    later(5 * RPS_STEP + 1400, () => {
      const cur = rpsRef.current; if (!cur) return;
      const w = rpsWinner(hands[0]!, hands[1]!);
      if (w === null) { startRps(); return; }
      const cpuWins = !pvpRef.current && w === 1, cpuOrder = cpuWins ? (Math.random() < 0.6 ? 'first' : 'second') : null;
      setRps({ ...cur, stage: 'order', winner: w, cpuOrder });
      if (cpuWins && cpuOrder) later(1600, () => finishOrder(1, cpuOrder));
    });
  }, [setRps, startRps, finishOrder]);
  const chooseOrder = useCallback((o: 'first' | 'second') => {
    const r = rpsRef.current; if (!r || r.stage !== 'order' || r.winner === null || r.cpuOrder) return;
    playKfButton(0.7); finishOrder(r.winner, o);
  }, [finishOrder]);
  // Teclado del partido.
  useEffect(() => {
    const map = (code: string): [0 | 1, Key] | null => {
      if (pvpRef.current) { if (KEYS_P1[code]) return [0, KEYS_P1[code]]; if (KEYS_P2[code]) return [1, KEYS_P2[code]]; return null; }
      return KEYS_SOLO[code] ? [0, KEYS_SOLO[code]] : null;
    };
    const down = (e: KeyboardEvent) => {
      const s = screenRef.current;
      if ((e.code === 'Escape' || e.code === 'KeyP') && (s === 'playing' || s === 'paused')) { setScreen(s === 'playing' ? 'paused' : 'playing'); return; }
      const r = rpsRef.current;
      if (r && s === 'playing') { // piedra (←), papel (↓) o tijera (→); después, atacar (←) o defender (→) primero
        if (e.repeat) return;
        if (r.stage === 'pick' && HAND_KEYS[e.code]) { e.preventDefault(); pickHand(HAND_KEYS[e.code]); }
        else if (r.stage === 'order' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); chooseOrder(e.code === 'ArrowLeft' ? 'first' : 'second'); }
        return;
      }
      const hit = map(e.code);
      if (!hit || s !== 'playing') return;
      e.preventDefault();
      if (e.repeat) return;
      inputs.current[hit[0]][hit[1]] = true; latch.current[hit[0]][hit[1]] = true;
    };
    const up = (e: KeyboardEvent) => { const hit = map(e.code); if (hit) inputs.current[hit[0]][hit[1]] = false; };
    const blur = () => { inputs.current = [noFInput(), noFInput()]; }; // (si se va de la ventana con una tecla apretada)
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [pickHand, chooseOrder]);
  // El mouse o el dedo sobre la cancha: tocar un círculo = ir ahí (como con las flechas).
  const onCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const m = matchRef.current, c = canvasRef.current; if (!m || !c || screenRef.current !== 'playing') return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * (c.width / r.width), y = (e.clientY - r.top) * (c.height / r.height);
    const hit = hitTest(m, x, y); if (hit !== null) tapSpot(m, 0, hit);
  };
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);

  const hold = (key: Key) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); inputs.current[0][key] = true; latch.current[0][key] = true; },
    onPointerUp: () => { inputs.current[0][key] = false; },
    onPointerLeave: () => { inputs.current[0][key] = false; },
    onPointerCancel: () => { inputs.current[0][key] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const inMatch = screen === 'playing' || screen === 'paused' || screen === 'result';
  const world = mode === 'world';
  const two = inMatch ? pvp : mode === 'versus' || (world && !!nextHumanMatch(cup, round)?.humans[1]);
  const chars: [CharId, CharId] = inMatch ? fighting : world ? cupChars(cup, round) : [p1, p2];
  // en el mundial con varias personas, cada una es "JUGADOR n" (su número en el mundial)
  const many = world && cup.humans.length > 1;
  const who = (c: CharId) => many && isHuman(cup, c) ? `JUGADOR ${playerNo(cup, c)}` : '';
  const label = (i: 0 | 1) => who(chars[i]) || (two ? `JUGADOR ${i + 1}` : i === 0 ? 'VOS' : 'CPU');
  const cupName = (c: CharId) => isHuman(cup, c) ? (many ? `${who(c)} · ${CHARS[c].name}` : CHARS[c].name) : `${CHARS[c].name} (CPU)`;
  const cupFresh = round === 0 && cup.rounds[0].every(m => m.sa === null); // todavía no se jugó ningún partido
  const worldLine = result && world ? (() => {
    const w = chars[result.winner], l = chars[1 - result.winner], next = round + 1 < ROUNDS.length ? ROUNDS[round + 1].toLowerCase() : null;
    if (two) return `${label(result.winner)} ${next ? `pasa a ${next}` : 'gana la final'}; ${label(result.winner === 0 ? 1 : 0)} queda afuera.`;
    if (result.winner === 0) return `${many ? `${who(w)} ganó` : '¡Ganaste'} ${ROUNDS[round].toLowerCase()}${many ? '' : '!'}${next ? ` ${many ? 'Pasa' : 'Pasás'} a ${next}.` : ''}`;
    return `${many ? `${who(l)} quedó afuera` : 'Quedaste afuera'} en ${ROUNDS[round].toLowerCase()}.`;
  })() : '';
  // La barra de arriba de cada lado: retrato y nombre (sin barras de poder: los jugadores no se atacan).
  const sideBar = (i: 0 | 1) => {
    const c = CHARS[chars[i]];
    return <div className={`kf-side kf-side--${i}`} data-testid={`kf-side-${i}`}>
      <Portrait char={chars[i]} size={64} mirror={i === 1} square />
      <div className="kf-bars">
        <div className="kf-energy">
          <i style={{ width: '100%', background: `linear-gradient(180deg, ${c.color}, ${c.color}aa 60%, ${c.color}77)` }} />
          <b>{c.name}{who(chars[i]) ? ` · J${playerNo(cup, chars[i])}` : two ? ` · J${i + 1}` : i === 0 ? '' : ' · CPU'}</b>
        </div>
      </div>
    </div>;
  };

  const howto = (side: 0 | 1) => { const c = CHARS[chars[side]], k = helpFor(two, side); return <div className="kf-howto-card" style={{ ['--kf-c' as string]: c.color }}>
    <div className="kf-howto-head"><Portrait char={chars[side]} size={56} square mirror={side === 1} /><div><b>{c.name}</b><small>{two ? `${label(side)[0]}${label(side).slice(1).toLowerCase()}` : 'Vos'} · {c.name} y su arquero</small></div></div>
    <ul>
      <li><b>Por turnos:</b> el que ataca tiene <b>30 segundos</b> para patear al arco. Después (gol, atajada, afuera o te la sacan) ataca el otro.</li>
      <li><Keys keys={k.move} /> <b>de un círculo a otro</b> (como en Kombat Basket): 3 en el área chica, 5 en el área grande y 5 afuera.{side === 0 && <> También podés tocar un círculo.</>} No podés pasar por un círculo ocupado por un rival.</li>
      <li><b>Atacando</b> (vos solo contra el rival y su arquero): <Keys keys={[k.act]} /> <b>remate al arco</b> (con las flechas apuntás: ← → de costado, ↑ arriba). Buscá un círculo libre, lejos del rival, para patear.</li>
      <li><b>Defendiendo</b> (vos y tu arquero): ponete en el círculo de al lado del que tiene la pelota para tapar el remate · <Keys keys={[k.act]} /> <b>sacar la pelota afuera del estadio</b> (tenés que estar al lado del que la tiene; si fallás, quedás en el piso un momento).</li>
      <li><b>Dos tiempos de 3:00.</b> Antes del primero, piedra, papel o tijera: el que gana elige atacar o defender; en el segundo empieza el otro. Si empatan, <b>penales</b> como en Kombat Penales.</li>
    </ul>
  </div>; };

  const playing = screen === 'playing' || screen === 'paused';
  const selecting = screen === 'select';
  const shown = selecting ? CHAR_IDS[cursor] : p1;
  // La selección ocupa toda la pantalla, centrada: los cuadrados 50% más grandes (156 px) si entran, y el
  // luchador elegido del alto de la grilla.
  const cell = narrow ? Math.max(56, Math.min(99, Math.floor((vp.w - 40) / 4))) : Math.max(70, Math.min(156, Math.floor((vp.h - 230) / 4)));
  const cardH = narrow ? 225 : Math.round(Math.min(375, cell * 4 * 0.98, Math.max(150, vp.h - 360))) /* (pantallas bajas: más chico, así entra con sus barras) */, cardW = Math.round(cardH * 0.76);
  return <section className="runner kf" style={fit} aria-label="Kombat Football" onClickCapture={e => { if ((e.target as Element).closest('button, a')) playKfButton(); }}>
    <TouchGrips actionLabel={screen === 'playing' ? <b className="kf-patear">PATEAR</b> : 'Elegir'} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Kombat Football</h1>
      <div className="runner-scores">
        {world && playing && <span>Mundial <strong data-testid="kf-round">{ROUNDS[round]}</strong></span>}
        {record.wins + record.losses > 0 && <span>Récord <strong>{record.wins}G {record.losses}P{record.cups ? ` · 🏆 ${record.cups}` : ''}</strong></span>}
      </div>
      {playing && <button type="button" onClick={() => setScreen(s => s === 'playing' ? 'paused' : 'playing')}>{screen === 'playing' ? 'Pausa' : 'Seguir'}</button>}
    </div>
    <div className="runner-stage kf-stage" ref={stageRef}>
      <canvas ref={bgRef} className="kf-bg" aria-hidden="true" />
      <canvas ref={canvasRef} role="img" aria-label="Cancha de Kombat Football" data-testid="kf-canvas" onPointerDown={onCanvasPointer} />
      {playing && pens && <KombatShootout key={pens.key} stage={pens.stage} chars={fighting} two={pvp} reach={pens.reach} labels={[label(0), label(1)]} paused={screen === 'paused'} onEnd={(w, sc) => finishMatch(w, goalsRef.current, sc)} />}
      {playing && hud && !pens && <div className="kf-hud">
        {sideBar(0)}
        <div className="kf-center">
        <div className="kf-score" aria-live="polite">
          <div className="kf-score-main" data-testid="kf-score">
            <span className="kf-goals" style={{ ['--kf-c' as string]: CHARS[chars[0]].color }}>{hud.score[0]}</span><i> - </i><span className="kf-goals" style={{ ['--kf-c' as string]: CHARS[chars[1]].color }}>{hud.score[1]}</span>
          </div>
          <small data-testid="kf-clock"><b>{hud.half}</b>{hud.clock}</small>
        </div>

        </div>
        {sideBar(1)}
      </div>}
      {playing && hud && !pens && !rps && hud.live && <div className={`kf-poss${hud.poss <= 5 ? ' kf-poss--hurry' : ''}`} data-testid="kf-poss" style={{ ['--kf-c' as string]: CHARS[chars[hud.attack]].color }}>
        <small>ATACA {CHARS[chars[hud.attack]].name}{two ? ` · J${hud.attack + 1}` : hud.attack === 0 ? ' · VOS' : ''}</small><b>{hud.poss}</b>
      </div>}
      {playing && rps && !pens && <RpsBox rps={rps} two={two} chars={fighting} labels={[label(0), label(1)]} onHand={pickHand} onOrder={chooseOrder} order={{ first: 'Atacar primero', second: 'Defender primero', ask: '¿Atacar primero o defender?', firstIcon: '⚽', secondIcon: '🛡️' }} />}
      {playing && <p className="kf-rotate">📱 Girá el celular para ver la cancha más grande</p>}
      <div className="kf-shouts" aria-live="assertive">
        {shouts.map(s => <div key={s.id} className={`kf-shout kf-shout--${s.kind}`} role="status">{s.text}{s.sub && <small>{s.sub}</small>}</div>)}
      </div>
      {(screen === 'ladder' || screen === 'champion') && <div className="kf-select kv-world" role="dialog" aria-labelledby="kf-title">
        {screen === 'champion' && <Fireworks />}
        <h2 id="kf-title" className={screen === 'champion' ? 'end-banner end-banner--win' : undefined}>{screen === 'champion' ? '🏆 ¡CAMPEÓN DEL MUNDO!' : 'MUNDIAL DE KOMBAT FOOTBALL'}</h2>
        <WorldBracket cup={cup} round={round} reveal={reveal} width={Math.max(300, Math.min(1180, vp.w - 24))} height={Math.max(250, Math.min(620, vp.h - (narrow ? 200 : 215)))} />
        {screen === 'champion' && cup.champion
          ? <p className="kf-zone">{many ? <>¡<b>{who(cup.champion)} · {CHARS[cup.champion].name}</b> ganó el mundial!</> : <>Ganaste octavos, cuartos, semifinal y la final con <b>{CHARS[cup.champion].name}</b>.</>}</p>
          : cupOut ? <p className="kf-zone" data-testid="kf-ladder-next">{many ? 'Quedaron todos afuera' : 'Quedaste afuera'}. Campeón: <b>{cup.champion ? CHARS[cup.champion].name : ''}</b></p>
          : <p className="kf-zone" data-testid="kf-ladder-next"><b>{ROUNDS[round]}</b> · <b>{cupName(chars[0])}</b> vs <b>{cupName(chars[1])}</b> · {STAGES.find(s => s.id === cup.stages[round])!.name}</p>}
        <div className="kf-actions">
          {screen === 'ladder' && !cupOut
            ? <><button type="button" className="kf-secondary" onClick={() => setScreen(cupFresh ? 'select' : 'menu')}>{cupFresh ? '‹ Volver' : 'Abandonar'}</button>
              <button type="button" onClick={() => setScreen('tactics')} autoFocus>¡A jugar! ▶</button></>
            : <button type="button" onClick={() => { setRound(0); setReveal(0); setCupOut(false); setScreen('menu'); }} autoFocus>VOLVER A JUGAR</button>}
        </div>
      </div>}
      {screen === 'vs' && <div className="kf-select kf-versus" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `linear-gradient(90deg, ${CHARS[p1].color}38, #0000 38%, #0000 62%, ${CHARS[p2].color}38), radial-gradient(ellipse at 50% 50%, #0000 30%, #000000c0 100%), url(${spaceBg})`, backgroundSize: 'auto, auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title" className="sr-only">{CHARS[p1].name} contra {CHARS[p2].name}</h2>
        <div className="kf-versus-row">
          {([0, 1] as const).map(side => { const id = side === 0 ? p1 : p2, h = narrow ? Math.min(250, vp.h * 0.36, (vp.w - 50) / 2 / 0.76) : Math.min(560, vp.h * 0.62); return <div key={side} className={`kf-versus-side kf-versus-side--${side + 1}`} style={{ ['--kf-c' as string]: CHARS[id].color }}>
            <small>{two ? `JUGADOR ${side + 1}` : side === 0 ? 'VOS' : 'CPU'}</small>
            <FighterCard char={id} w={Math.round(h * 0.76)} h={Math.round(h)} mirror={side === 1} />
            <b data-testid={`kf-vs-${side + 1}`}>{CHARS[id].name}</b>
            <StatBars char={id} right={side === 1} />
          </div>; })}
          <div className="kf-versus-mid" aria-hidden="true"><strong>VS</strong></div>
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); }}>‹ Volver</button>
          <button type="button" onClick={() => setScreen('stage')} autoFocus>Seleccionar escenario ▶</button>
        </div>
      </div>}
      {selecting && <div className="kf-select" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 55%, #00000080 100%), url(${spaceBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title">{world ? `MUNDIAL: ELEGÍ LOS JUGADORES (HASTA ${MAX_CUP_PLAYERS})` : mode === 'versus' ? `JUGADOR ${pick + 1}: ELEGÍ TU LUCHADOR` : pick === 0 ? 'ELEGÍ TU LUCHADOR' : 'ELEGÍ AL RIVAL'}</h2>
        <div className="kf-select-row">
          <div className={`kf-pick kf-pick--1${pick === 0 ? ' kf-pick--active' : ''}`} style={{ ['--kf-c' as string]: CHARS[pick === 0 ? shown : p1].color }}>
            <FighterCard char={pick === 0 ? shown : p1} w={cardW} h={cardH} />
            <b data-testid="kf-pick-1">{CHARS[pick === 0 ? shown : p1].name}</b>
            <small>{world ? (players.includes(shown) ? `JUGADOR ${players.indexOf(shown) + 1}` : players.length < MAX_CUP_PLAYERS ? `JUGADOR ${players.length + 1}` : `YA SON ${MAX_CUP_PLAYERS}`) : mode === 'versus' ? 'J1' : 'VOS'}</small>
            <StatBars char={pick === 0 ? shown : p1} testId="kf-stats-1" />
          </div>
          <div className="kf-grid" role="group" aria-label={world ? 'Jugadores del mundial' : pick === 0 ? 'Tu luchador' : 'Rival'} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {CHAR_IDS.map((id, i) => {
              const sel1 = pick === 0 ? cursor === i : id === p1, sel2 = pick === 1 && cursor === i, jn = world ? players.indexOf(id) + 1 : 0;
              return <button key={id} type="button" className={`kf-cell${sel1 ? ' kf-cell--1' : ''}${sel2 ? ' kf-cell--2' : ''}`} aria-label={CHARS[id].name} aria-pressed={cursor === i}
                onClick={() => { if (cursor === i) chooseChar(i); else { setCursor(i); playKfName(id); if (pick === 0) setP1(id); else setP2(id); } }}
                onDoubleClick={() => chooseChar(i)}>
                <Portrait char={id} size={cell} square />
                {world ? jn > 0 && <i className="kf-tag kf-tag--1" data-testid={`kf-player-${jn}`}>J{jn}</i> : <>{sel1 && <i className="kf-tag kf-tag--1">1</i>}{sel2 && <i className="kf-tag kf-tag--2">{mode === 'versus' ? '2' : 'CPU'}</i>}</>}
              </button>;
            })}
          </div>
          {world ? <CupPlayers players={players} w={cardW} h={cardH} /> : <div className={`kf-pick kf-pick--2${pick === 1 ? ' kf-pick--active' : ''}`} style={{ ['--kf-c' as string]: CHARS[pick === 1 ? CHAR_IDS[cursor] : p2].color }}>
            {pick === 1 ? <FighterCard char={CHAR_IDS[cursor]} w={cardW} h={cardH} mirror /> : <div className="kf-pick-empty" style={{ width: cardW, height: cardH }}>?</div>}
            <b data-testid="kf-pick-2">{pick === 1 ? CHARS[CHAR_IDS[cursor]].name : '—'}</b>
            <small>{mode === 'versus' ? 'J2' : 'CPU'}</small>
            {pick === 1 && <StatBars char={CHAR_IDS[cursor]} right testId="kf-stats-2" />}
          </div>}
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { if (pick === 1) { setPick(0); setCursor(CHAR_IDS.indexOf(p1)); } else setScreen('menu'); }}>‹ Volver</button>
          {pick === 1 && mode === 'cpu' && <button type="button" className="kf-secondary" onClick={() => chooseChar(CHAR_IDS.indexOf(CHAR_IDS.filter(c => c !== p1)[Math.floor(Math.random() * 15)]))}>🎲 Al azar</button>}
          {world
            ? <><button type="button" className="kf-secondary" data-testid="kf-toggle-player" disabled={!players.includes(CHAR_IDS[cursor]) && players.length >= MAX_CUP_PLAYERS} onClick={() => chooseChar(cursor)}>{players.includes(CHAR_IDS[cursor]) ? `Sacar a ${CHARS[CHAR_IDS[cursor]].name}` : `Agregar a ${CHARS[CHAR_IDS[cursor]].name}`}</button>
              <button type="button" data-testid="kf-start-cup" onClick={startCup}>{players.length > 1 ? `Empezar el mundial (${players.length} jugadores) ▶` : 'Empezar el mundial ▶'}</button></>
            : <button type="button" onClick={() => chooseChar(cursor)}>Elegir {CHARS[CHAR_IDS[cursor]].name} ▶</button>}
        </div>
        <p className="kf-hint">{world ? 'Flechas para moverte · ENTER agrega o saca al luchador · cada uno juega sus partidos contra la máquina (y entre ustedes desde cuartos)' : 'Flechas para moverte · ENTER para elegir · o tocá la cara (dos veces para elegir)'}</p>
      </div>}
      {screen !== 'playing' && !selecting && screen !== 'vs' && screen !== 'ladder' && screen !== 'champion' && <div className={`runner-overlay kf-overlay${screen === 'menu' ? ' kf-menu-wall' : ''}`} role="dialog" aria-labelledby="kf-title" style={screen === 'menu' ? { backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 40%, #000000b3 100%), url(${menuBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#1a0503' } : undefined}>
        <div>
          {screen === 'menu' && <>
            <h2 id="kf-title" className="kf-logo">KOMBAT<br /><span>FOOTBALL</span></h2>
            <p>Fútbol por turnos, como Kombat Basket: la cancha con el arco y 13 círculos, uno contra uno más el arquero. 30 segundos para atacar y patear al arco, y después defendés. ESPACIO patea (o saca la pelota afuera). Dos tiempos de 3:00 y, si empatan, penales como en Kombat Penales.</p>
            <div className="kf-modes">
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('cpu'); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }} autoFocus>Contra la máquina</button>
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('versus'); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>2 jugadores</button>
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('world'); setRound(0); setReveal(0); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>Mundial</button>
            </div>
          </>}
          {screen === 'stage' && <>
            <h2 id="kf-title" className="kf-title-mk">ELEGÍ EL ESCENARIO</h2>
            <div className="kf-stagegrid" role="group" aria-label="Escenario">
              {STAGES.map(s => <button key={s.id} type="button" className={stage === s.id ? 'kf-chosen' : ''} aria-pressed={stage === s.id} onClick={() => { if (stage === s.id) setScreen('tactics'); else setStage(s.id); }}>
                <StageThumb stage={s.id} w={180} h={84} /><b>{s.name}</b>
              </button>)}
            </div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('vs')}>‹ Volver</button>
              <button type="button" onClick={() => setScreen('tactics')}>Siguiente ▶</button>
            </div>
          </>}
          {screen === 'tactics' && <>
            <h2 id="kf-title" className="kf-title-mk">{two ? 'LOS EQUIPOS' : 'TU EQUIPO'}</h2>
            <p className="kf-note">Uno contra uno más el arquero: atacando, tu luchador solo contra el rival y el arquero rival; defendiendo, vos y tu arquero (del mismo luchador).</p>
            <div className="kf-tactics">{(two ? [0, 1] as const : [0] as const).map(t => <div key={t} className="kf-tactics-team" data-testid={`kf-tactics-${t}`}>
              <b className="kf-tactics-name" style={{ color: CHARS[chars[t]].color }}>{CHARS[chars[t]].name}{two ? ` · ${label(t)}` : ''}</b>
              <TeamMini color={CHARS[chars[t]].color} testId={`kf-mini-${t}`} />
            </div>)}</div>
            {mode === 'cpu' && <div className="kf-tactics-team kf-tactics-diff">
              <b className="kf-tactics-name">Dificultad</b>
              <div className="kf-tactics-row" role="group" aria-label="Dificultad">{DIFFICULTY.map((d, i) => <button key={d.name} type="button" className={difficulty === i ? 'kf-chosen' : ''} aria-pressed={difficulty === i} onClick={() => { playKfButton(0.45); setDifficulty(i); }}><b>{d.name}</b><small>{d.desc}</small></button>)}</div>
            </div>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen(world ? 'ladder' : 'stage')}>‹ Volver</button>
              <button type="button" onClick={() => setScreen('howto')} autoFocus>Siguiente ▶</button>
            </div>
          </>}
          {screen === 'howto' && <>
            <h2 id="kf-title" className="kf-title-mk">CONTROLES</h2>
            <p className="kf-note">{CHARS[chars[0]].name} vs {CHARS[chars[1]].name} · {STAGES.find(s => s.id === (world ? cup.stages[round] : stage))!.name}</p>
            <div className="kf-howto">{howto(0)}{two && howto(1)}</div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('tactics')}>‹ Volver</button>
              <button type="button" onClick={() => begin(world ? round : 0)} autoFocus>¡A jugar!</button>
            </div>
          </>}
          {screen === 'paused' && <>
            <h2 id="kf-title">Pausa</h2>
            <div className="kf-howto">{howto(0)}{two && howto(1)}</div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Abandonar</button>
              <button type="button" onClick={() => setScreen('playing')} autoFocus>Seguir</button>
            </div>
          </>}
          {screen === 'result' && result && <>
            {two ? <h2 id="kf-title" className="end-banner end-banner--win">¡GANÓ {CHARS[chars[result.winner]].name}!</h2> : <EndBanner win={result.winner === 0} id="kf-title" />}
            <p className="kf-final" data-testid="kf-final">{CHARS[chars[0]].name} <b>{result.score[0]} - {result.score[1]}</b> {CHARS[chars[1]].name}</p>
            {result.pens && <p data-testid="kf-final-pens">Empataron: ganó <b>{CHARS[chars[result.winner]].name}</b> por penales <b>{result.pens[0]} - {result.pens[1]}</b>.</p>}
            {world && <p>{worldLine}</p>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Menú</button>
              {world
                ? <button type="button" onClick={continueCup} autoFocus>Ver el cuadro ▶</button>
                : <button type="button" onClick={() => begin(0)} autoFocus>Revancha</button>}
            </div>
          </>}
        </div>
      </div>}
    </div>
    {playing && !two && !pens && <GamePad className="kf-pad" action={{ hold: hold('act'), label: 'PATEAR', aria: 'Patear al arco / sacarla afuera' }} actionLabel={<b className="kf-patear">PATEAR</b>} dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('up'), aria: 'Arriba' }, down: { hold: hold('down'), aria: 'Abajo' } }} />}
  </section>;
}
