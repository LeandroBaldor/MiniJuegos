import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fitViewport, pixelRatio, useFitScreen } from './fitScreen';
import { CHARS, CHAR_IDS, STAGES, type CharId, type StageId } from './kombat';
import {
  DIFFICULTY_NAMES, KB_CUP_PLAYERS, PRECISION, REGULATION, ballAt, barPosition, basketScore, currentShooter, pointsOf, standings, statsOf,
  type Difficulty, type Points, type Stats,
} from './kombatBasket';
import {
  AIM_T, PASS_KICK, RELEASE_AT, SHOOT_DUR, SHOT_T, ballOf, canShoot, defJump, defMove, atkDir, defSpace, defSwitch, inRange, isHumanTurn, mateCalls, moveDir, moving, newFlow, passBallOf, passDir, passTo, shoot, skipReplay, spotNow, stepFlow, takeFlowEvents, type Flow,
} from './kombatFutbolFlow';
import { CENTER_R, DEFAULT_TACTIC, FIELD_HW, FIELD_LEN, FORMATIONS, FULL, F_SPOTS, STYLES, footRelease, jumpLift, keeperStart, pointsFor, rowName, spotAt, type Dir, type PassDir, type Tactic } from './kombatFutbol';
const MARK = '#facc15'; // (la flechita y el círculo del defensor que maneja la persona)
import { camPoseFor, defendPoints, defendPose, drawBasket, drawBasketBackdrop, fitCamera, framePoints, kickoffPose, lerpPose, mateAt, onBasketArtLoad, preloadBasketArt, project, type BasketScene, type Cam, type CamPose, type ShooterView } from './kombatFutbolArt';
import { CUP_ROUNDS, advanceCup, cupSlot, isHuman, newCup, nextHumanMatch, playerNo, setMatchScore, type Cup } from './kombatVoleyCup';
import { FighterCard, Portrait, StatBars } from './KombatPenaltiesGame';
import { setLowFx } from './kombatFighters';
import { setNoGrain } from './gravityMonsters';
import { onBackdropLoad, preloadBackdrops } from './kombatScenery';
import spaceBg from './assets/fondos/kf-espacio.webp';
import menuBg from './assets/fondos/kf-menu.webp';
import {
  playGameOver, playKfButton, playKfLaser, playKfName, playKfSelectVoice, playKfVsSentence, playPenDeathStart, playPenExplosion, playPenScream, playPenStomp, playRefWhistle, playStart,
  playVampBurn, playWinFanfare, preloadKombatSounds, preloadKombatUi, preloadPenaltySounds, setCrowd, setSoundsVolume, syncPenDeathAudio, syncPenaltySceneAudio,
  playKbBounce, playKbCrowd, playKbMiss, playKbPerfect, playPenKick, playPenSave, playKbRim, playKbSneaker, playKbSwish, preloadKbSounds, setKbMusic, stopKbCrowd,
} from './sounds';
import { EndBanner } from './EndBanner';
import { Fireworks } from './Fireworks';
import './kombatBasket.css';
import './kombatFutbol.css';

// Kombat Football: un clon de Kombat Basket (esta pantalla es una copia de KombatBasketGame.tsx). Lo único distinto
// es el arco de fútbol en vez del aro (ver kombatFutbol.ts y kombatFutbolArt.ts).
//
// (Lo de Kombat Basket:) competencia de lanzamientos con los luchadores y los escenarios de Kombat Penales. 10 lanzamientos
// por participante (de 2 o de 3, desde la izquierda, el centro o la derecha); cada uno se tira parando la pelotita de
// la barra de arriba (en Kombat Football: sin árbitro ni muertes; hay arquero). Amistoso contra la máquina, Mundial de 16 y Multijugador local (2 a 4).

// ---------------------------------------------------------------- Lo que se guarda en el navegador
const RECORD_KEY = 'escritorio-personal-juegos:kombat-football-arco';
const CUP_KEY = 'escritorio-personal-juegos:kombat-football-arco-mundial';
const OPTIONS_KEY = 'escritorio-personal-juegos:kombat-football-arco-opciones';
const TACTICS_KEY = 'escritorio-personal-juegos:kombat-football-arco-tacticas'; // (la formación y el modo de cada persona: se recuerdan)
// La miniatura de la formación: la cancha vista desde arriba (el equipo ataca hacia la derecha), con el arquero, los
// defensores y los delanteros, y el modo: flechas para atrás (defensivo), líneas de pase (tenencia) o flechas para adelante (ofensivo).
function FormationMini({ tac, color, testId }: { tac: Tactic; color: string; testId?: string }) {
  const W = 300, H = 140, pad = 6, F = FORMATIONS.find(q => q.id === tac.formation)!;
  const col = (n: number, i: number) => (n === 1 ? H / 2 : pad + 16 + (i / (n - 1)) * (H - pad * 2 - 32));
  const pts: { role: 'gk' | 'def' | 'fwd'; x: number; y: number }[] = [{ role: 'gk', x: pad + 14, y: H / 2 }];
  for (let i = 0; i < F.defs; i++) pts.push({ role: 'def', x: W * (tac.style === 'def' ? 0.26 : tac.style === 'off' ? 0.4 : 0.32), y: col(F.defs, i) });
  for (let i = 0; i < F.fwds; i++) pts.push({ role: 'fwd', x: W * (tac.style === 'def' ? 0.55 : tac.style === 'off' ? 0.78 : 0.64), y: col(F.fwds, i) });
  const field = pts.filter(q => q.role !== 'gk');
  return <svg className="kf-formation-mini" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Formación ${tac.formation}, ${STYLES.find(x => x.id === tac.style)!.name}`} data-testid={testId}>
    {Array.from({ length: 10 }, (_, i) => <rect key={i} x={pad + (i * (W - pad * 2)) / 10} y={pad} width={(W - pad * 2) / 10} height={H - pad * 2} fill={i % 2 ? '#1e3a5f' : '#22446d'} />)}
    <g fill="none" stroke="#e0f2fe" strokeWidth="1.4" opacity="0.85">
      <rect x={pad} y={pad} width={W - pad * 2} height={H - pad * 2} />
      <line x1={W / 2} y1={pad} x2={W / 2} y2={H - pad} /><circle cx={W / 2} cy={H / 2} r={H * 0.16} />
      <rect x={pad} y={H / 2 - 32} width={34} height={64} /><rect x={W - pad - 34} y={H / 2 - 32} width={34} height={64} />
    </g>
    {tac.style === 'pos' && field.map((a, i) => field.slice(i + 1).filter(b => Math.hypot(a.x - b.x, a.y - b.y) < 95).map((b, j) => <line key={`${i}-${j}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fde047" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.8" />))}
    {pts.map((q, i) => { const a = q.role === 'gk' || tac.style === 'pos' ? 0 : tac.style === 'off' ? 1 : -1;
      return <g key={i}>
        {a !== 0 && <path d={`M${q.x + a * 10} ${q.y} l${a * 11} 0 m${-a * 4} -4 l${a * 4} 4 l${-a * 4} 4`} stroke="#fde047" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        <circle cx={q.x} cy={q.y} r="8" fill={q.role === 'gk' ? '#fde047' : color} stroke="#000" strokeWidth="1.6" />
        <text x={q.x} y={q.y + 3} textAnchor="middle" fontSize={q.role === 'fwd' ? 6.5 : 8} fontWeight="900" fill="#000">{q.role === 'gk' ? 'A' : q.role === 'def' ? 'D' : 'DL'}</text>
      </g>; })}
  </svg>;
}
interface BasketRecord { wins: number; losses: number; cups: number; best: number; bestStreak: number; perfects: number; threes: number }
const EMPTY_RECORD: BasketRecord = { wins: 0, losses: 0, cups: 0, best: 0, bestStreak: 0, perfects: 0, threes: 0 };
const readJson = <T,>(key: string, fallback: T): T => { try { const v = JSON.parse(localStorage.getItem(key) ?? 'null'); return v && typeof v === 'object' ? { ...fallback, ...v } : fallback; } catch { return fallback; } };
const writeJson = (key: string, v: unknown) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const readBasketRecord = (): BasketRecord => readJson(RECORD_KEY, EMPTY_RECORD);
// (para la portada de Juegos)
export type KombatRecord = BasketRecord;
export const readKombatRecord = readBasketRecord;
interface Options { quickDeaths: boolean; fast: boolean; replay: boolean; fx: number; music: number }
const DEFAULT_OPTIONS: Options = { quickDeaths: false, fast: false, replay: true, fx: 1, music: 1 };
interface SavedCup { cup: Cup; round: number; players: CharId[]; difficulty: Difficulty }
const readSavedCup = (): SavedCup | null => { try { const v = JSON.parse(localStorage.getItem(CUP_KEY) ?? 'null'); return v && v.cup && Array.isArray(v.players) ? v : null; } catch { return null; } };

type Mode = 'cpu' | 'world' | 'multi';
type Screen = 'menu' | 'options' | 'select' | 'vs' | 'stage' | 'ladder' | 'howto' | 'tactics' | 'playing' | 'paused' | 'result' | 'champion';
const QUALITY = [1, 0.82, 0.68, 0.55];
const PIX_TOUCH = 3.2e6, PIX_DESK = 2.4e6;
interface Shout { id: number; text: string; sub?: string; kind: 'goal' | 'fatal' | 'info' | 'block' | 'extra' }
interface HudPlayer { char: CharId; label: string; points: number; shots: number; dots: (0 | 2 | 3 | -1)[]; now: boolean }
interface Hud { players: HudPlayer[]; sudden: number; human: boolean; defending: boolean; points: Points; where: string; half: string; can: boolean; moving: boolean; phase: string; shooterLabel: string; stopped: number | null; grade: string | null; clock: number; armed: boolean }
interface Result { order: number[]; stats: Stats[]; chars: CharId[]; labels: string[]; winner: number; humans: boolean[]; points: number[] }

// La copa del mundial (una pelota de básquet arriba).
const Trophy = ({ size }: { size: number }) => <svg className="kv-trophy" width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true">
  <defs>
    <linearGradient id="kb-gold" x1="0" x2="1"><stop offset="0" stopColor="#7c4a03" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".55" stopColor="#f59e0b" /><stop offset="1" stopColor="#78350f" /></linearGradient>
    <radialGradient id="kb-ballg" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffb066" /><stop offset=".6" stopColor="#e8641c" /><stop offset="1" stopColor="#8a2f08" /></radialGradient>
  </defs>
  <circle cx="50" cy="20" r="17" fill="url(#kb-ballg)" stroke="#111" strokeWidth="1.5" />
  <path d="M33 20 H67 M50 3 V37 M38 7 C45 15 45 25 38 33 M62 7 C55 15 55 25 62 33" fill="none" stroke="#190a04" strokeWidth="1.6" />
  <path d="M22 38 H78 C78 62 66 74 56 78 V90 H44 V78 C34 74 22 62 22 38 Z" fill="url(#kb-gold)" stroke="#451a03" strokeWidth="1.5" />
  <path d="M22 44 C8 44 8 62 26 64 M78 44 C92 44 92 62 74 64" fill="none" stroke="url(#kb-gold)" strokeWidth="5" />
  <path d="M30 98 H70 L74 112 H26 Z" fill="url(#kb-gold)" stroke="#451a03" strokeWidth="1.5" />
  <rect x="38" y="88" width="24" height="11" rx="2" fill="#92400e" />
  <rect x="20" y="111" width="60" height="10" rx="2" fill="#1c1917" stroke="#a16207" strokeWidth="1.5" />
  <text x="50" y="119" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fcd34d" fontFamily="system-ui">KOMBAT FOOTBALL</text>
</svg>;
// El cuadro del mundial (el mismo de Kombat Penales y Kombat Voley).
function WorldBracket({ cup, round, reveal, width, height }: { cup: Cup; round: number; reveal: number; width: number; height: number }) {
  const W = width, H = height, col = W / 10, S = Math.round(Math.max(26, Math.min(col * 0.74, (H / 8) * 0.78))), top = 22, ph = H - top;
  const pos = (c: number, k: number) => { const half = (16 >> c) / 2, left = k < half, j = left ? k : k - half; return { x: left ? (c + 0.5) * col : W - (c + 0.5) * col, y: top + (j + 0.5) * ph / half, left }; };
  const mine = nextHumanMatch(cup, round), champ = cup.champion;
  const lines: React.ReactNode[] = [], slots: React.ReactNode[] = [];
  for (let c = 0; c < 4; c++) for (let k = 0; k < (16 >> c); k++) {
    const p = pos(c, k), sl = cupSlot(cup, c, k), sgn = p.left ? 1 : -1, xin = p.x + sgn * S / 2;
    const n = c < 3 ? pos(c + 1, Math.floor(k / 2)) : { x: W / 2, y: top + ph / 2 }, nS = c < 3 ? S : S * 1.3, xout = n.x - sgn * nS / 2, xm = (xin + xout) / 2;
    const you = !!sl && isHuman(cup, sl.char), fresh = c === reveal - 1 && sl?.won;
    const color = sl?.won ? (you ? '#fbbf24' : '#e2e8f0') : sl?.lost ? '#33415588' : '#64748b88';
    lines.push(<path key={`l${c}-${k}`} className={fresh ? 'kv-line-new' : undefined} d={`M${xin} ${p.y} H${xm} V${n.y} H${xout}`} fill="none" stroke={color} strokeWidth={sl?.won ? (you ? 4 : 3) : 2} strokeLinejoin="round" pathLength={1} />);
    const current = !!mine && c === round && !champ && Math.floor(k / 2) === mine.index;
    slots.push(<div key={`s${c}-${k}-${sl?.char ?? ''}`} data-testid={`kb-slot-${c}-${k}`} title={sl ? CHARS[sl.char].name : undefined}
      className={`kv-slot${sl ? '' : ' kv-slot--empty'}${you ? ' kv-slot--you' : ''}${sl?.lost ? ' kv-slot--out' : ''}${current ? ' kv-slot--now' : ''}${c === reveal && c > 0 ? ' kv-slot--new' : ''}`}
      style={{ left: p.x - S / 2, top: p.y - S / 2, width: S, height: S, ['--d' as string]: `${0.15 + (k % (8 >> c)) * 0.05}s` }}>
      {sl ? <Portrait char={sl.char} size={S - 6} mirror={!p.left} square /> : <span>?</span>}
      {c === 0 && sl && you && cup.humans.length > 1 && <i className="kv-seed kv-seed--you" style={{ [p.left ? 'right' : 'left']: S + 4 }}>J{playerNo(cup, sl.char)}</i>}
      {sl && sl.score !== null && <b className={`kv-score${sl.won ? ' kv-score--won' : ''}`} style={{ [p.left ? 'left' : 'right']: S + 3 }}>{sl.score}</b>}
    </div>);
  }
  const cS = Math.round(S * 1.3);
  return <div className="kv-bracket" data-testid="kb-bracket" style={{ width: W, height: H }}>
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={t} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={`r${t}`} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: W - (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    <svg className="kv-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{lines}</svg>
    {slots}
    <div className="kv-cup" style={{ left: W / 2, top: top + ph / 2 - cS / 2 - Math.min(ph * 0.42, col * 2.3) - 4 }}><Trophy size={Math.min(ph * 0.34, col * 1.85)} /></div>
    <div data-testid="kb-champion" className={`kv-slot kv-slot--champ${champ ? (isHuman(cup, champ) ? ' kv-slot--you' : '') : ' kv-slot--empty'}${reveal === 4 ? ' kv-slot--new' : ''}`} title={champ ? CHARS[champ].name : 'Campeón'}
      style={{ left: W / 2 - cS / 2, top: top + ph / 2 - cS / 2, width: cS, height: cS, ['--d' as string]: '0.4s' }}>
      {champ ? <Portrait char={champ} size={cS - 6} square /> : <span>🏆</span>}
    </div>
    <small className="kv-note" style={{ top: top + ph / 2 + cS / 2 + 8 }}>{champ ? `CAMPEÓN: ${CHARS[champ].name}` : 'Cruces sorteados al azar'}</small>
  </div>;
}
// Miniatura del estadio: la cancha de ese escenario con el arco.
function StageThumb({ stage, w, h }: { stage: StageId; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => onBackdropLoad(() => setLoaded(n => n + 1)), []);
  useEffect(() => onBasketArtLoad(() => setLoaded(n => n + 1)), []);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const k = pixelRatio(2); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const ctx = c.getContext('2d'); if (!ctx) return;
    const spot = F_SPOTS[spotAt(0, 0)], pose = camPoseFor(spot);
    const cam = fitCamera(pose, c.width, c.height, { top: 4, bottom: 4, left: 4, right: 4 }, framePoints(spot, 'frost'));
    drawBasketBackdrop(ctx, stage, cam, null, false);
    drawBasket(ctx, { stage, time: 0, cam, shooter: null, others: [], ball: null, net: null, rimShake: 9, boardHit: 9, ref: { x: 40, z: 40, aim: null }, death: null, deathFull: true, finale: null, shake: 0, flash: 0, human: true });
  }, [stage, w, h, loaded]);
  return <canvas ref={ref} style={{ width: '100%', aspectRatio: `${w}/${h}` }} aria-hidden="true" />;
}
const Keys = ({ keys }: { keys: string[] }) => <span className="kf-combo">{keys.map((k, i) => <span key={i}>{i > 0 && <i>+</i>}<kbd>{k}</kbd></span>)}</span>;
// Las personas elegidas para el mundial.
function CupPlayers({ players, w, h }: { players: CharId[]; w: number; h: number }) {
  return <div className="kf-pick kf-pick--2 kv-players" style={{ width: w, minHeight: h }} data-testid="kb-cup-players">
    <b>JUGADORES</b>
    {players.length ? <ol>{players.map((c, i) => <li key={c} style={{ ['--kf-c' as string]: CHARS[c].color }}><Portrait char={c} size={Math.min(56, Math.floor(h / Math.max(5, players.length + 2)))} square /><span><small>JUGADOR {i + 1}</small>{CHARS[c].name}</span></li>)}</ol>
      : <p>Elegí uno o más luchadores (hasta {KB_CUP_PLAYERS}). Los demás los maneja la máquina.</p>}
    <small>{players.length > 1 ? 'No se cruzan en octavos' : 'Cruces sorteados al azar'}</small>
  </div>;
}

export function KombatFootball() {
  const fit = useFitScreen({ grips: false });
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const refereeRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const barBallRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<Flow | null>(null);
  const camPose = useRef<CamPose | null>(null);
  const lastZoom = useRef<{ f: number; cx: number; cy: number; w: number; h: number } | null>(null);
  const refPos = useRef<{ x: number; z: number }>({ x: -2.6, z: 0.75 });
  const lastCamRef = useRef<Cam | null>(null); // (la cámara del último cuadro: para saber a quién se tocó)
  const bgKey = useRef('');
  const passArm = useRef(0), xHeld = useRef(false), passArmed = useRef(false); // (X recién apretada / apretada / el botón PASE: la flecha que sigue es un pase)
  const perfAt = useRef(0); // performance.now() del último paso (para saber el instante exacto de cada pulsación)
  const [screen, setScreen] = useState<Screen>('menu');
  const [mode, setMode] = useState<Mode>('cpu');
  const [p1, setP1] = useState<CharId>('cometa');
  const [p2, setP2] = useState<CharId>('inferno');
  const [pick, setPick] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [multiCount, setMultiCount] = useState(2);
  const [multi, setMulti] = useState<CharId[]>([]);
  const [stage, setStage] = useState<StageId>('industrial');
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [round, setRound] = useState(0);
  const [reveal, setReveal] = useState(0);
  const [cup, setCup] = useState<Cup>(() => newCup('cometa'));
  const [players, setPlayers] = useState<CharId[]>([]);
  const [cupOut, setCupOut] = useState(false);
  const [saved, setSaved] = useState<SavedCup | null>(readSavedCup);
  const cupMatch = useRef<{ index: number; flipped: boolean } | null>(null);
  const cupRef = useRef(cup); useEffect(() => { cupRef.current = cup; }, [cup]);
  const [options, setOptionsState] = useState<Options>(() => readJson(OPTIONS_KEY, DEFAULT_OPTIONS));
  const optionsRef = useRef(options); useEffect(() => { optionsRef.current = options; }, [options]);
  const setOptions = (o: Partial<Options>) => setOptionsState(prev => { const n = { ...prev, ...o }; writeJson(OPTIONS_KEY, n); return n; });
  const [optionsBack, setOptionsBack] = useState<Screen>('menu');
  const [tactics, setTacticsState] = useState<Tactic[]>(() => { const t = readJson<Tactic[]>(TACTICS_KEY, []); return [0, 1, 2, 3].map(i => (t[i] && FORMATIONS.some(f => f.id === t[i].formation) && STYLES.some(x => x.id === t[i].style) ? t[i] : DEFAULT_TACTIC)); });
  const setTactic = (i: number, t: Partial<Tactic>) => setTacticsState(prev => { const n = prev.map((x, j) => (j === i ? { ...x, ...t } : x)); writeJson(TACTICS_KEY, n); return n; });
  const [record, setRecord] = useState(readBasketRecord);
  const [hud, setHud] = useState<Hud | null>(null);
  const [shouts, setShouts] = useState<Shout[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [fighting, setFighting] = useState<{ chars: CharId[]; humans: boolean[] }>({ chars: ['cometa', 'inferno'], humans: [true, false] });
  const [stageName, setStageName] = useState('');
  const [intro, setIntro] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && fitViewport().w < 700);
  const [vp, setVp] = useState(() => typeof window !== 'undefined' ? fitViewport() : { w: 1280, h: 720 });
  const screenRef = useRef(screen); useEffect(() => { screenRef.current = screen; }, [screen]);
  const modeRef = useRef(mode); useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { const on = () => { setNarrow(fitViewport().w < 700); setVp(fitViewport()); }; window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const shoutId = useRef(0);
  const shout = useCallback((text: string, kind: Shout['kind'], sub?: string, ms = 1500) => {
    const id = ++shoutId.current;
    setShouts(list => [...list.filter(s => kind === 'info' ? s.kind !== 'info' : s.kind === 'info'), { id, text, sub, kind }].slice(-3));
    setTimeout(() => setShouts(list => list.filter(s => s.id !== id)), ms);
  }, []);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __kbFlow?: () => Flow | null }).__kbFlow = () => flowRef.current; }, []); // (para probar en desarrollo)

  // los nombres: en multijugador y con varias personas en el mundial, "JUGADOR n"
  const many = mode === 'world' && cup.humans.length > 1;
  const labelOf = useCallback((chars: CharId[], humans: boolean[], i: number) => {
    if (mode === 'multi') return `JUGADOR ${i + 1}`;
    if (mode === 'world' && many && isHuman(cup, chars[i])) return `JUGADOR ${playerNo(cup, chars[i])}`;
    if (mode === 'world' && humans.filter(Boolean).length > 1) return `JUGADOR ${i + 1}`;
    return humans[i] ? 'VOS' : 'CPU';
  }, [mode, many, cup]);

  // ---------------------------------------------------------------- El dibujo
  const quality = useRef(0);
  const tick = useRef(0);
  useEffect(() => onBackdropLoad(() => { tick.current++; }), []);
  useEffect(() => onBasketArtLoad(() => { tick.current++; }), []);
  const lastPaint = useRef(0);
  const paint = useCallback(() => {
    const el = stageRef.current, canvas = canvasRef.current, f = flowRef.current, bg = bgRef.current;
    if (!el || !canvas || !f) return;
    const now = performance.now(), dt = lastPaint.current ? Math.min(0.1, (now - lastPaint.current) / 1000) : 0.1; lastPaint.current = now;
    const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
    const k = Math.min(pixelRatio(2), Math.sqrt((touch ? PIX_TOUCH : PIX_DESK) / Math.max(1, el.clientWidth * el.clientHeight))) * QUALITY[quality.current];
    const w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const low = touch || quality.current > 0; setLowFx(low); setNoGrain(low);
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    // la cámara: atacando, con la pelota (y el que recibe el pase); defendiendo, con el defensor que maneja la persona
    // (y, en el remate de la máquina, desde atrás de su arco); en el saque, alta para ver la línea del medio
    const focus = ballFocus(f), kick = f.phase === 'kickoff' || f.phase === 'intro' || f.phase === 'halftime', calls = mateCalls(f), atk = atkDir(f), view = viewOf(f);
    const defend = f.ctl >= 0 && !!f.defs[f.ctl] && (f.phase === 'choose' || f.phase === 'shot' || f.phase === 'restart' || f.phase === 'lost'), loose = !!f.pass || (!!f.shot && f.phase !== 'choose');
    const shotBall = f.shot && f.phase !== 'choose' ? ballOf(f, f.phase === 'replay' ? f.replayT : f.shot.t) : null;
    // (defendiendo: el defensor elegido; en el remate, la pelota. En un pase o si juega la máquina sola: la pelota, desde arriba)
    const defFocus = defend ? (f.phase === 'shot' && shotBall ? { x: shotBall[0], z: shotBall[2] } : f.defs[f.ctl]) : null, chase = !defend && !kick && (!!f.pass || !isHumanTurn(f) || f.phase === 'restart' || f.phase === 'lost');
    const target = kick ? kickoffPose(view)
      : defFocus ? defendPose(defFocus, view)
      : chase ? defendPose(focus, view)
      : camPoseFor(focus, loose, atk);
    const finite = (p: CamPose | null): p is CamPose => !!p && [...p.pos, ...p.target].every(Number.isFinite);
    if (finite(target)) camPose.current = finite(camPose.current) ? lerpPose(camPose.current, target, 1 - Math.exp(-dt * 7)) : target;
    if (!finite(camPose.current)) camPose.current = kickoffPose(); // (nunca una cámara inválida)
    const barEl = hudRef.current?.querySelector('.kb-bar'), top = ((barEl ? barEl.getBoundingClientRect().bottom - el.getBoundingClientRect().top : hudRef.current?.offsetHeight ?? 0) + 10) * k, bottom = (controlsRef.current?.offsetHeight ?? 0) * k + 6 * k;
    const who = f.shot?.shooter ?? currentShooter(f.game) ?? 0, char = f.game.players[who]?.char ?? 'frost';
    const fin = f.finale;
    const pts = fin ? [[-1.5, 0, 5.4], [1.5, 0, 5.4], [-1.5, 3.4, 5.4], [1.5, 6.2, 5.4], [0, 0, 1.0], [0, 4.2, 1.2]] as [number, number, number][]
      : kick ? [[-CENTER_R - 6.5, 0, FIELD_LEN], [CENTER_R + 6.5, 0, FIELD_LEN], [0, 0, FIELD_LEN + (view ? -1 : 1) * (CENTER_R + 0.5)], [0, 2, FIELD_LEN], [0, 0, FIELD_LEN + (view ? 9 : -9)]] as [number, number, number][] // (el saque: la línea del medio y el círculo)
      : defFocus ? defendPoints(defFocus, view, [f.pos, focus])
      : chase ? defendPoints(focus, view, f.pass ? [f.pass.from, f.mates[f.pass.to]] : [f.pos])
      : [...framePoints(focus, char, atk),
        // (atacando: que se vean los compañeros que piden la pelota; en el pase, el que la recibe)
        ...(f.phase === 'choose' && isHumanTurn(f) ? f.mates.filter((m, i) => calls[i] || f.pass?.to === i).flatMap(m => [[m.x - 0.5, 0, m.z - 0.5], [m.x + 0.5, 1.9, m.z + 0.5]] as [number, number, number][]) : [])];
    const fit = fitCamera(camPose.current, w, h, { top, bottom, left: 10 * k, right: 10 * k }, pts), lz = lastZoom.current, kz = 1 - Math.exp(-dt * 5);
    // (el zoom también se acomoda suave: no salta cuando aparece o se va alguien del cuadro)
    const ok = (c: { f: number; cx: number; cy: number }) => Number.isFinite(c.f + c.cx + c.cy);
    const cam: Cam = lz && lz.w === w && lz.h === h && ok(lz) && ok(fit) ? { ...fit, f: lz.f + (fit.f - lz.f) * kz, cx: lz.cx + (fit.cx - lz.cx) * kz, cy: lz.cy + (fit.cy - lz.cy) * kz } : fit;
    lastZoom.current = { f: cam.f, cx: cam.cx, cy: cam.cy, w, h };
    // el fondo y la cancha (su capa se repinta solo si cambió algo)
    if (bg) {
      if (bg.width !== w || bg.height !== h) { bg.width = w; bg.height = h; bgKey.current = ''; }
      const sel = f.ctl >= 0 && f.defs[f.ctl] && (f.phase === 'choose' || f.phase === 'shot') ? f.defs[f.ctl].spot : f.phase === 'choose' ? spotNow(f).id : null; // (al defender: el círculo del defensor elegido)
      const key = `${f.stage}|${tick.current}|${w}x${h}|${cam.pos.map(v => v.toFixed(2))}|${cam.fwd.map(v => v.toFixed(3))}|${cam.f.toFixed(1)}|${cam.cx.toFixed(1)}|${cam.cy.toFixed(1)}|${sel}|${!fin}`;
      const bctx = bg.getContext('2d');
      if (bctx && key !== bgKey.current) { bgKey.current = key; drawBasketBackdrop(bctx, f.stage, cam, sel, !fin, null); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    lastCamRef.current = cam;
    drawBasket(ctx, sceneOf(f, cam, refPos.current.x)); // (sin árbitro)
    setNoGrain(false);
  }, []);

  // ---------------------------------------------------------------- Arranca un partido
  const begin = useCallback((n = round) => {
    playStart(); preloadKombatSounds(); preloadPenaltySounds(); preloadKbSounds(); preloadBasketArt();
    let chars: CharId[], humans: boolean[], st: StageId;
    if (mode === 'world') {
      const cm = nextHumanMatch(cup, n); if (!cm) return;
      chars = [...cm.chars]; humans = [...cm.humans]; st = cup.stages[n]; cupMatch.current = { index: cm.index, flipped: cm.flipped };
    } else if (mode === 'multi') { chars = multi.slice(0, multiCount); humans = chars.map(() => true); st = stage; cupMatch.current = null; }
    else { chars = [p1, p2]; humans = [true, false]; st = stage; cupMatch.current = null; }
    const o = optionsRef.current;
    let hi = 0; // (cada persona juega con la formación y el modo que eligió)
    const f = newFlow(st, chars.map((c, i) => ({ char: c, human: humans[i], tac: humans[i] ? tactics[hi++] ?? DEFAULT_TACTIC : undefined })), { difficulty, fast: o.fast, quickDeaths: o.quickDeaths, replay: o.replay });
    flowRef.current = f; camPose.current = null; lastZoom.current = null; bgKey.current = '';
    setFighting({ chars, humans }); setResult(null); setShouts([]); setIntro(true); setReplaying(false);
    setStageName(`${mode === 'world' ? `Mundial · ${CUP_ROUNDS[n]} · ` : ''}${STAGES.find(s => s.id === st)!.name}`);
    setScreen('playing');
  }, [mode, cup, multi, multiCount, p1, p2, stage, difficulty, round, tactics]);

  // Termina el partido: guarda récords y estadísticas y muestra el resultado.
  const finish = useCallback((f: Flow) => {
    const g = f.game, order = standings(g), winner = g.winner ?? order[0], chars = g.players.map(p => p.char);
    // (en el mundial, las personas son las del cuadro)
    const humans = modeRef.current === 'world' ? chars.map(c => isHuman(cupRef.current, c)) : g.players.map(p => p.human);
    const stats = g.players.map(p => statsOf(p.shots)), pts = g.players.map(pointsOf);
    const rec = readBasketRecord();
    const vsCpu = humans.some(Boolean) && humans.some(x => !x);
    if (vsCpu) { if (humans[winner]) rec.wins++; else rec.losses++; }
    g.players.forEach((p, i) => { if (!p.human) return; rec.best = Math.max(rec.best, pts[i]); rec.bestStreak = Math.max(rec.bestStreak, stats[i].bestStreak); rec.perfects += stats[i].perfect; rec.threes += stats[i].made3; });
    writeJson(RECORD_KEY, rec); setRecord(rec);
    const cm = cupMatch.current;
    if (modeRef.current === 'world' && cm) {
      const sc: [number, number] = [pts[0], pts[1]];
      setCup(c => { const nc = setMatchScore(c, round, cm.index, cm.flipped ? [sc[1], sc[0]] : sc); return nc; });
    }
    setResult({ order, stats, chars, humans, winner, points: pts, labels: chars.map((_, i) => labelOf(chars, humans, i)) });
    if (humans[winner] || humans.every(Boolean)) playWinFanfare(); else playGameOver();
    setScreen('result');
  }, [round, labelOf]);

  // ---------------------------------------------------------------- El partido, cuadro a cuadro
  useEffect(() => {
    if (screen !== 'playing') { setCrowd(0); if (screen !== 'paused' && screen !== 'result') stopKbCrowd(); return; }
    setCrowd(0.5);
    let slow = 1 / 60, checkT = 0, frame = 0, last = performance.now();
    const loop = (now: number) => {
      const f = flowRef.current; if (!f) return;
      const dt = Math.min(0.25, (now - last) / 1000); last = now; perfAt.current = now;
      slow = slow * 0.95 + Math.min(0.1, dt) * 0.05; checkT += dt;
      if (checkT > 1.5) {
        if (slow > 1 / 45 && quality.current < QUALITY.length - 1) { quality.current++; checkT = 0; }
        else if (slow < 1 / 57 && quality.current > 0 && checkT > 6) { quality.current--; checkT = 0; }
      }
      stepFlow(f, dt);
      if (f.phase !== 'intro') setIntro(false);
      setReplaying(f.phase === 'replay');
      for (const e of takeFlowEvents(f)) {
        switch (e.type) {
          case 'whistle': playRefWhistle('kickoff'); shout('¡A JUGAR!', 'info', '30 segundos para patear al arco', 1000); break;
          case 'half': playRefWhistle('half'); shout('ENTRETIEMPO', 'extra', `${CHARS[f.game.players[0].char].name} ${pointsOf(f.game.players[0])} - ${pointsOf(f.game.players[1] ?? f.game.players[0])} ${CHARS[(f.game.players[1] ?? f.game.players[0]).char].name}`, 2200); break;
          case 'golden': playRefWhistle('penalty'); shout('¡GOL DE ORO!', 'extra', 'Empate: el próximo gol gana', 2000); break;
          case 'passBlock': playKbBounce(0.8); shout('¡CORTADO!', 'fatal', 'Saltó y cortó el pase', 1000); break;
          case 'turn': {
            { const mine = f.game.players[e.shooter].human, txt = e.kind === 'kickoff' ? 'SAQUE DEL MEDIO' : e.kind === 'goalkick' ? 'SAQUE DE ARCO' : mine ? '¡RECUPERASTE LA PELOTA!' : 'ATACA EL RIVAL'; shout(txt, 'info', e.kind === 'turnover' ? undefined : mine ? 'Atacás vos' : 'Defendé tu arco', 1100); }
            const p = f.game.players[e.shooter];
            if (p.human && f.game.players.filter(x => x.human).length > 1) shout(`Turno de ${labelOf(f.game.players.map(x => x.char), f.game.players.map(x => x.human), e.shooter)}`, 'info', CHARS[p.char].name, 1300);
            break;
          }
          case 'move': playKbSneaker(); break;
          case 'jump': playKbSneaker(true); break;
          case 'release': playPenKick(); break;
          case 'pass': setTimeout(() => playPenKick(), PASS_KICK * 1000); break; // (el pase)
          case 'block': playKbBounce(1); break;
          case 'lost': playKbCrowd(false); if (e.reason === 'time') { playRefWhistle('penalty'); shout('¡SE ACABÓ EL TIEMPO!', 'fatal', 'Tenías 30 segundos para patear', 1300); } else { playPenSave(); shout('¡ROBADA!', 'fatal', 'Un defensor cortó el pase', 1300); } break;
          case 'defJump': playKbSneaker(true); break;
          case 'switch': playKfButton(0.35); break;
          case 'bump': shout('¡MARCADO!', 'info', 'Andá de costado o pasala', 900); break; // (el pie le pega a la pelota: el ruido del remate de Kombat Penales)
          case 'contact': if (e.contact === 'rim') playKbRim(e.power); else if (e.contact === 'board') playPenSave(); /* (las manos del arquero) */ else if (e.contact === 'net') { playKbSwish(f.shot?.points ?? 2); playKbCrowd(true); } /* la red, la voz (doble o triple) y el festejo */ else playKbBounce(e.power); break;
          case 'score':
            if (e.made) {
              if (e.grade === 'clean') { playKbPerfect(); shout('PERFECT SHOT', 'goal', `+${e.points}`); }
              else shout(e.points === 3 ? '¡GOLAZO DE TRES!' : '¡GOL!', 'goal', `+${e.points}`);
            } else if (e.outcome === 'block') { playKbCrowd(false); shout('¡BLOQUEADO!', 'fatal', 'Le pegó a un defensor', 1100); }
            else if (e.outcome === 'save') { playKbCrowd(false); shout('¡ATAJÓ!', 'fatal', 'El arquero la tapó', 1100); }
            else { playKbMiss(); playKbCrowd(false); shout('¡AFUERA!', 'fatal', undefined, 1100); }
            break;
          case 'fire': playKfLaser(); break;
          case 'deathStart': playPenDeathStart(e.death); break;
          case 'burn': playVampBurn(); break;
          case 'scream': playPenScream(); break;
          case 'boom': if (e.death === 'stomp') playPenStomp(); else if (e.death !== 'acid' && e.death !== 'ash') playPenExplosion(); break;
          case 'finale': playRefWhistle('end'); break;
          case 'end': finish(f); return;
          default: break;
        }
      }
      syncPenDeathAudio(f.dm.death?.type ?? null, f.dm.death?.t ?? 0);
      syncPenaltySceneAudio(f.phase === 'execution' && f.finale ? f.finale.t : null);
      paint();
      // la barra (directo al DOM, sin volver a dibujar React)
      const ball = barBallRef.current;
      if (ball && ball.parentElement) {
        const p = f.stopped ?? (f.bar ? barPosition(f.bar, f.time) : -1), wd = ball.parentElement.clientWidth;
        ball.style.transform = `translateX(${((p + 1) / 2) * wd}px)`;
      }
      const g = f.game, who = f.shot?.shooter ?? currentShooter(g), chars = g.players.map(x => x.char), hums = g.players.map(x => x.human);
      const next: Hud = {
        players: g.players.map((p, i) => {
          const shown = p.shots.slice(-REGULATION); // (las últimas jugadas)
          const dots = Array.from({ length: Math.max(REGULATION, shown.length) }, (_, j) => (j < shown.length ? (shown[j].made ? shown[j].points : -1) : 0) as 0 | 2 | 3 | -1);
          return { char: p.char, label: labelOf(chars, hums, i), points: pointsOf(p), shots: p.shots.length, dots: dots.slice(-REGULATION), now: i === who && f.phase !== 'execution' && f.phase !== 'end' };
        }),
        sudden: g.phase === 'tiebreak' ? g.tie?.round ?? 1 : 0, human: isHumanTurn(f) && f.phase === 'choose', defending: f.ctl >= 0 && (f.phase === 'choose' || f.phase === 'shot'), points: pointsFor(spotNow(f), atkDir(f)), where: f.phase === 'choose' && !inRange(f) ? 'TU CAMPO · PASÁ LA MITAD' : rowName(spotNow(f), atkDir(f)),
        half: f.golden ? 'GOL DE ORO' : `${f.half}T ${Math.floor(Math.ceil(f.halfT) / 60)}:${String(Math.ceil(f.halfT) % 60).padStart(2, '0')}`,
        clock: f.phase === 'choose' ? Math.ceil(f.clock) : -1, armed: passArmed.current,
        can: canShoot(f), moving: moving(f), phase: f.phase, shooterLabel: who !== null ? `${labelOf(chars, hums, who)} · ${CHARS[g.players[who].char].name}` : '',
        stopped: f.stopped, grade: f.shot && f.shot.recorded ? (f.shot.grade === 'clean' ? 'PERFECTO' : f.shot.grade === 'miss' ? 'FALLA' : f.shot.grade === 'soft' ? 'BUENO' : 'JUSTO') : null,
      };
      setHud(prev => prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const hide = () => { if (document.hidden) setScreen('paused'); };
    document.addEventListener('visibilitychange', hide);
    const observer = new ResizeObserver(() => { bgKey.current = ''; paint(); }); if (stageRef.current) observer.observe(stageRef.current);
    return () => { cancelAnimationFrame(frame); syncPenDeathAudio(null); syncPenaltySceneAudio(null); document.removeEventListener('visibilitychange', hide); observer.disconnect(); };
  }, [screen, paint, shout, finish, labelOf]);
  useEffect(() => () => { setCrowd(0); stopKbCrowd(); setKbMusic(false); setSoundsVolume(1); syncPenDeathAudio(null); syncPenaltySceneAudio(null); }, []);

  // Detrás de los menús: la cancha esperando (con el escenario elegido).
  const menuish = screen === 'stage' || screen === 'howto' || screen === 'tactics' || screen === 'vs' || screen === 'options' || screen === 'ladder';
  const demoStage: StageId = mode === 'world' ? cup.stages[round] ?? 'industrial' : stage;
  useLayoutEffect(() => {
    if (!menuish && screen !== 'menu' && screen !== 'select') return;
    const chars: CharId[] = mode === 'multi' ? (multi.length >= 2 ? multi : [p1, p2]) : [p1, p2];
    const f = newFlow(demoStage, chars.map(c => ({ char: c, human: true })), { difficulty: 1, fast: false, quickDeaths: false, replay: false });
    flowRef.current = f; camPose.current = null; lastZoom.current = null; bgKey.current = '';
    let frame = 0, last = performance.now();
    const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; f.time += dt; if (menuish) paint(); frame = requestAnimationFrame(loop); };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [menuish, screen, demoStage, mode, multi, p1, p2, paint]);

  // ---------------------------------------------------------------- Los controles del partido
  // Atacando: flechas (de a un círculo), X + flecha o PASE y la flecha (pase), ESPACIO patea. Defendiendo: flechas mueven
  // al defensor elegido, ESPACIO cambia de defensor y doble ESPACIO salta (o los botones CAMBIAR y SALTAR).
  const doShoot = useCallback((stamp?: number) => {
    const f = flowRef.current; if (!f || screenRef.current !== 'playing' || !canShoot(f)) return;
    // el instante exacto de la pulsación (no el del próximo cuadro)
    const t = stamp !== undefined && perfAt.current ? f.time + Math.max(-0.1, Math.min(0.1, (stamp - perfAt.current) / 1000)) : f.time;
    shoot(f, t);
  }, []);
  // Una flecha (teclado o botones): pase si está armado, si no se mueve; al defender, mueve al defensor elegido.
  const arrow = useCallback((dir: PassDir, pass = false) => {
    const f = flowRef.current; if (!f || screenRef.current !== 'playing') return;
    if (viewOf(f) === 1) dir = ({ left: 'right', right: 'left', up: 'down', down: 'up' } as const)[dir]; // (mirando hacia el otro arco: las flechas al revés)
    if (f.ctl >= 0) { defMove(f, dir); return; }
    if (!isHumanTurn(f) || f.phase !== 'choose') return;
    if (pass || passArmed.current) { passArmed.current = false; passDir(f, dir); return; }
    moveDir(f, dir);
  }, []);
  const space = useCallback((stamp?: number) => {
    const f = flowRef.current; if (!f || screenRef.current !== 'playing') return;
    if (f.ctl >= 0) { defSpace(f); return; }
    doShoot(stamp);
  }, [doShoot]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = screenRef.current, f = flowRef.current;
      if ((e.code === 'Escape' || e.code === 'KeyP') && (s === 'playing' || s === 'paused')) { setScreen(s === 'playing' ? 'paused' : 'playing'); return; }
      if (s !== 'playing' || !f) return;
      if (f.phase === 'replay' && !e.repeat) { e.preventDefault(); skipReplay(f); return; }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); if (!e.repeat) space(e.timeStamp); return; }
      if (e.code === 'KeyX') { e.preventDefault(); passArm.current = performance.now(); return; }
      if (e.repeat) return;
      const dirOf: Record<string, PassDir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
      if (!dirOf[e.code]) return;
      e.preventDefault();
      // X + flecha (o X y enseguida la flecha): pase al compañero de esa dirección
      const pass = xHeld.current || performance.now() - passArm.current < 900; if (pass) passArm.current = 0;
      arrow(dirOf[e.code], pass);
    };
    const keyX = (e: KeyboardEvent) => { if (e.code === 'KeyX') xHeld.current = e.type === 'keydown'; };
    window.addEventListener('keydown', down);
    window.addEventListener('keydown', keyX); window.addEventListener('keyup', keyX);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keydown', keyX); window.removeEventListener('keyup', keyX); };
  }, [space, arrow]);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);

  // ---------------------------------------------------------------- La selección
  const world = mode === 'world';
  const chooseChar = useCallback((idx: number) => {
    const id = CHAR_IDS[idx];
    playKfName(id, 0.12);
    if (mode === 'world') { setP1(id); setPlayers(list => list.includes(id) ? list.filter(c => c !== id) : list.length < KB_CUP_PLAYERS ? [...list, id] : list); return; }
    if (mode === 'multi') {
      if (multi.slice(0, pick).includes(id)) return; // cada uno, un luchador distinto
      const next = [...multi.slice(0, pick), id];
      setMulti(next);
      if (pick + 1 >= multiCount) { setScreen('stage'); return; }
      setPick(pick + 1); const free = CHAR_IDS.findIndex(c => !next.includes(c)); setCursor(free);
      return;
    }
    if (pick === 0) { setP1(id); setPick(1); const other = CHAR_IDS.indexOf(p2 === id ? CHAR_IDS[(idx + 1) % 16] : p2); setCursor(other); if (p2 === id) setP2(CHAR_IDS[other]); }
    else { setP2(id); setScreen('vs'); playKfVsSentence(p1, id); }
  }, [mode, multi, pick, multiCount, p1, p2]);
  const saveCup = useCallback((c: Cup, r: number, list: CharId[], d: Difficulty) => { const s: SavedCup = { cup: c, round: r, players: list, difficulty: d }; writeJson(CUP_KEY, s); setSaved(s); }, []);
  const clearCup = useCallback(() => { writeJson(CUP_KEY, null); setSaved(null); }, []);
  const startCup = useCallback(() => {
    const list = players.length ? players : [CHAR_IDS[cursor]], c = newCup(list, Math.random, true);
    setPlayers(list); setCup(c); setRound(0); setReveal(0); setCupOut(false); saveCup(c, 0, list, difficulty); setScreen('ladder');
  }, [players, cursor, difficulty, saveCup]);
  const continueSaved = useCallback(() => {
    const s = readSavedCup(); if (!s) return;
    setMode('world'); setCup(s.cup); setRound(s.round); setPlayers(s.players); setDifficulty(s.difficulty); setReveal(0); setCupOut(false); setScreen('ladder');
  }, []);
  // Después de un partido del mundial: sigue con el próximo de la fase, o cierra la fase (o termina el mundial).
  const continueCup = () => {
    const a = advanceCup(cup, round, Math.random, basketScore);
    setCup(a.cup); setRound(a.round); setReveal(a.reveal); setCupOut(a.done === 'out');
    if (a.done) clearCup(); else saveCup(a.cup, a.round, players, difficulty);
    if (a.done === 'champion') { const rec = readBasketRecord(); rec.cups++; writeJson(RECORD_KEY, rec); setRecord(rec); playWinFanfare(); }
    setScreen(a.done === 'champion' ? 'champion' : 'ladder');
  };
  const cols = 4;
  useEffect(() => {
    if (screen !== 'select' && screen !== 'vs' && screen !== 'stage' && screen !== 'howto' && screen !== 'tactics' && screen !== 'ladder') return;
    const down = (e: KeyboardEvent) => {
      const k = e.code, enter = k === 'Enter' || k === 'Space' || k === 'NumpadEnter';
      if (screen === 'vs') { if (enter) { e.preventDefault(); setScreen('stage'); } else if (k === 'Escape' || k === 'Backspace') { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); } return; }
      if (screen === 'ladder') { if (enter) { e.preventDefault(); setScreen(cupOut ? 'menu' : 'howto'); } else if (k === 'Escape' && round === 0 && !cupOut) setScreen('select'); return; }
      if (screen === 'howto') { if (enter) { e.preventDefault(); setScreen('tactics'); } else if (k === 'Escape') setScreen(mode === 'world' ? 'ladder' : 'stage'); return; }
      if (screen === 'tactics') { if (k === 'Escape' || k === 'Backspace') setScreen('howto'); return; } // (ENTER: el botón enfocado; arranca con «¡A jugar!»)
      const n = screen === 'select' ? 16 : STAGES.length, c = screen === 'select' ? cols : narrow ? 2 : 4;
      const cur = screen === 'select' ? cursor : STAGES.findIndex(s => s.id === stage);
      let next: number;
      if (k === 'ArrowLeft' || k === 'KeyA') next = (cur + n - 1) % n;
      else if (k === 'ArrowRight' || k === 'KeyD') next = (cur + 1) % n;
      else if (k === 'ArrowUp' || k === 'KeyW') next = (cur - c + n) % n;
      else if (k === 'ArrowDown' || k === 'KeyS') next = (cur + c) % n;
      else if (enter) { e.preventDefault(); playKfButton(); if (screen === 'select') chooseChar(cursor); else setScreen('howto'); return; }
      else if (k === 'Escape' || k === 'Backspace') { if (screen === 'stage') setScreen(mode === 'cpu' ? 'vs' : 'select'); else if (pick > 0) { setPick(pick - 1); setCursor(CHAR_IDS.indexOf(mode === 'multi' ? multi[pick - 1] : p1)); } else setScreen('menu'); return; }
      else return;
      e.preventDefault(); playKfButton(0.45);
      if (screen === 'select') { setCursor(next); playKfName(CHAR_IDS[next], 0.05); if (mode !== 'multi') { if (pick === 0) setP1(CHAR_IDS[next]); else setP2(CHAR_IDS[next]); } } else setStage(STAGES[next].id);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [screen, cursor, narrow, stage, pick, p1, p2, mode, round, begin, chooseChar, cupOut, multi]);

  // La música del menú y los volúmenes.
  useEffect(() => { preloadKombatUi(); preloadKbSounds(); preloadBasketArt(); preloadBackdrops(STAGES.map(st => st.id)); const img = new Image(); img.src = spaceBg; }, []);
  const musicOn = screen !== 'playing' && screen !== 'paused' && screen !== 'result';
  useEffect(() => {
    setSoundsVolume(options.fx);
    setKbMusic(musicOn, options.fx > 0.01 ? options.music / options.fx : 0); // (la música también pasa por el volumen general)
    if (!musicOn) return;
    const first = () => setKbMusic(true, optionsRef.current.fx > 0.01 ? optionsRef.current.music / optionsRef.current.fx : 0);
    window.addEventListener('pointerdown', first, { once: true }); window.addEventListener('keydown', first, { once: true });
    return () => { window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
  }, [musicOn, options.fx, options.music]);
  useEffect(() => {
    if (screen !== 'champion') return;
    const t = () => syncPenaltySceneAudio(null, true); t(); const timer = window.setInterval(t, 100);
    return () => { clearInterval(timer); syncPenaltySceneAudio(null); };
  }, [screen]);

  // ---------------------------------------------------------------- Lo que se ve
  const inMatch = screen === 'playing' || screen === 'paused' || screen === 'result';
  const chars: CharId[] = inMatch ? fighting.chars : mode === 'world' ? (nextHumanMatch(cup, round)?.chars ?? [p1, p2]) : mode === 'multi' ? multi.slice(0, multiCount) : [p1, p2];
  const humansNext: boolean[] = mode === 'world' ? (nextHumanMatch(cup, round)?.humans ?? [true, false]) : mode === 'multi' ? chars.map(() => true) : [true, false]; // (quiénes eligen formación)
  const curStage: StageId = mode === 'world' ? cup.stages[round] : stage;
  const playing = screen === 'playing' || screen === 'paused';
  const selecting = screen === 'select';
  const shown = selecting ? CHAR_IDS[cursor] : p1;
  const cell = narrow ? Math.max(56, Math.min(99, Math.floor((vp.w - 40) / 4))) : Math.max(70, Math.min(156, Math.floor((vp.h - 260) / 4)));
  const cardH = narrow ? 225 : Math.round(Math.min(375, cell * 4 * 0.98, Math.max(150, vp.h - 380))), cardW = Math.round(cardH * 0.76);
  const cupName = (c: CharId) => isHuman(cup, c) ? (many ? `JUGADOR ${playerNo(cup, c)} · ${CHARS[c].name}` : CHARS[c].name) : `${CHARS[c].name} (CPU)`;
  const cupFresh = round === 0 && cup.rounds[0].every(m => m.sa === null);
  const th = PRECISION[hud?.points ?? 2];
  const zone = (k: number) => `${k * 100}%`;
  const two = chars.length === 2;
  const howto = () => <div className="kf-howto-card" style={{ ['--kf-c' as string]: CHARS[chars[0]].color }}>
    <div className="kf-howto-head"><Portrait char={chars[0]} size={56} square /><div><b>{CHARS[chars[0]].name}</b><small>{mode === 'multi' ? `${chars.length} jugadores, por turnos` : 'Vos'}</small></div></div>
    <ul>
      <li><b>5 contra 5</b> (más los arqueros). Antes del partido elegís la <b>formación</b> (4-1, 3-2, 2-3 o 1-4) y el <b>modo</b> (defensivo, tenencia u ofensivo).</li>
      <li><b>Partido de dos tiempos de 3 minutos</b> en la cancha entera: atacás el arco de arriba y defendés el tuyo (el de abajo). Si hacés gol, el rival saca del medio; si te la atajan o se va afuera, saca del arco; si te la roban, ataca enseguida desde ahí. Si terminan empatados: <b>gol de oro</b>.</li>
      <li><b>Atacando:</b> tenés <b>30 segundos</b> para patear al arco desde el campo rival. Con las flechas <Keys keys={['←']} /> <Keys keys={['↑']} /> <Keys keys={['→']} /> <Keys keys={['↓']} /> avanzás <b>de a un círculo</b>. Un defensor te marca parado en el círculo de adelante: andá de costado o pasala. Los compañeros que están solos <b>levantan la mano</b> para pedirla.</li>
      <li><b>Pase:</b> <Keys keys={['X']} /> + la flecha del compañero (o el botón <b>PASE</b> y la flecha, o tocalo en la pantalla). A los que están solos se ven los <b>puntos verdes</b>: el pase va por arriba y cae en sus pies (un defensor que salta a tiempo lo corta). A los marcados va por abajo y lo pueden robar.</li>
      <li><b>Patear:</b> pará la pelotita de la barra con <Keys keys={['ESPACIO']} /> (o <b>PATEAR</b>). <b>Verde: gol seguro.</b> Amarilla: mitad y mitad (desde muy lejos, la ataja). Naranja: la ataja el arquero. Negra: afuera. Cerca vale <b>2</b>; de lejos, <b>3</b> (con la barra más rápida).</li>
      <li><b>Defendiendo</b> (cuando ataca la máquina): <Keys keys={['ESPACIO']} /> cambia de defensor (el de la flechita amarilla), las flechas lo mueven para tapar líneas y pases, y <Keys keys={['ESPACIO']} /> <Keys keys={['ESPACIO']} /> (dos veces rápido) salta: si la pelota le pasa cerca, la bloquea y sale afuera.</li>
      <li>Los goles valen <b>2</b> (cerca) o <b>3</b> (de lejos). Gana el que tiene más puntos al final.</li>
    </ul>
  </div>;
  const optionsPanel = () => <div className="kb-options">
    <fieldset><legend>Ritmo</legend>
      <label><input type="checkbox" checked={options.fast} onChange={e => setOptions({ fast: e.target.checked })} /> Modo rápido (transiciones, festejos y presentaciones más cortas; la barra no cambia)</label>
      <label><input type="checkbox" checked={options.replay} onChange={e => setOptions({ replay: e.target.checked })} /> Repetición en cámara lenta de los triples perfectos (se puede saltar)</label>
    </fieldset>
    <fieldset><legend>Sonido</legend>
      <label>Efectos <input type="range" min={0} max={1} step={0.05} value={options.fx} aria-label="Volumen de los efectos" onChange={e => setOptions({ fx: Number(e.target.value) })} /></label>
      <label>Música <input type="range" min={0} max={1} step={0.05} value={options.music} aria-label="Volumen de la música" onChange={e => setOptions({ music: Number(e.target.value) })} /></label>
    </fieldset>
  </div>;
  // Lo que pasó en el partido del mundial (con varias personas, cada una con su número).
  const worldLine = (r: Result) => {
    const ph = CUP_ROUNDS[round].toLowerCase(), next = round + 1 < CUP_ROUNDS.length ? CUP_ROUNDS[round + 1].toLowerCase() : null, out: string[] = [];
    if (r.humans[r.winner]) out.push(r.labels[r.winner] === 'VOS' ? `¡Ganaste ${ph}!${next ? ` Pasás a ${next}.` : ''}` : `${r.labels[r.winner]} ganó ${ph}${next ? ` y pasa a ${next}` : ''}.`);
    r.chars.forEach((_, i) => { if (i !== r.winner && r.humans[i]) out.push(r.labels[i] === 'VOS' ? `Quedaste afuera en ${ph}.` : `${r.labels[i]} quedó afuera.`); });
    return out.join(' ');
  };
  const tapShoot = (e: React.PointerEvent) => {
    if (screenRef.current !== 'playing') return;
    const f = flowRef.current; if (f?.phase === 'replay') { skipReplay(f); return; }
    // tocar a un compañero: pase (si no, patea)
    const c = canvasRef.current, cam = lastCamRef.current;
    if (f && f.ctl >= 0) return; // (al defender, se juega con los botones)
    if (f && c && cam && isHumanTurn(f) && f.phase === 'choose') {
      const r = c.getBoundingClientRect(), k = cam.w / Math.max(1, r.width), who = currentShooter(f.game) ?? 0;
      const i = mateAt(cam, f.mates.map(m => ({ char: f.game.players[who].char, x: m.x, z: m.z })), (e.clientX - r.left) * k, (e.clientY - r.top) * k);
      if (i >= 0) { passTo(f, i); return; }
    }
    doShoot(e.timeStamp);
  };

  return <section className="runner kf kv kp kb kf-futbol" style={fit} aria-label="Kombat Football" onClickCapture={e => { if ((e.target as Element).closest('button, a')) playKfButton(); }}>
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Kombat Football</h1>
      <div className="runner-scores">
        {mode === 'world' && playing && <span>Mundial <strong data-testid="kb-round">{CUP_ROUNDS[round]}</strong></span>}
        {record.wins + record.losses > 0 && <span>Récord <strong>{record.wins}G {record.losses}P{record.cups ? ` · 🏆 ${record.cups}` : ''}</strong></span>}
      </div>
      {playing && <button type="button" onClick={() => setScreen(s => s === 'playing' ? 'paused' : 'playing')}>{screen === 'playing' ? 'Pausa' : 'Seguir'}</button>}
    </div>
    <div className="runner-stage kf-stage" ref={stageRef}>
      <canvas ref={bgRef} className="kf-bg" aria-hidden="true" />
      <canvas ref={refereeRef} className="kp-referee-layer" aria-hidden="true" style={{ pointerEvents: 'none', boxShadow: 'none' }} />
      <canvas ref={canvasRef} role="img" aria-label="Cancha de Kombat Football" data-testid="kb-canvas" onPointerDown={tapShoot} />
      {playing && hud && <div className="kb-hud" ref={hudRef} aria-live="polite">
        <div className="kb-players" data-testid="kb-players">
          {hud.players.map((p, i) => <div key={i} className={`kb-player${p.now ? ' kb-player--now' : ''}`} style={{ ['--kf-c' as string]: CHARS[p.char].color }} data-testid={`kb-player-${i}`}>
            <span className="kp-board-face" style={{ ['--kf-c' as string]: CHARS[p.char].color }}><Portrait char={p.char} size={38} mirror={i % 2 === 1} square /></span>
            <span className="kb-player-name"><small>{p.label}</small>{CHARS[p.char].name}</span>
            <b className="kb-player-pts" data-testid={`kb-points-${i}`} aria-label={`Puntos: ${p.points}`}>{p.points}</b>
            <span className="kb-player-shots"><span data-testid={`kb-shots-${i}`} aria-label={`Jugadas: ${p.shots}`}>{p.shots} JUG.</span>
              <span className="kb-dots">{p.dots.map((d, j) => <i key={j} className={d === 2 ? 'kb-dot--in' : d === 3 ? 'kb-dot--3' : d === -1 ? 'kb-dot--out' : ''} />)}</span></span>
          </div>)}
        </div>
        {hud.sudden > 0 && <span className="kb-sudden" data-testid="kb-sudden">MUERTE SÚBITA · RONDA {hud.sudden}</span>}
        <div className="kb-bar" data-testid="kb-bar" data-active={hud.phase === 'choose' && !hud.moving} role="meter" aria-label="Barra de precisión" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={hud.stopped ?? 0}>
          <span className="kb-bar-type">{hud.points === 3 ? 'TRIPLE · RÁPIDA' : 'DOBLE'}</span>
          <i className="kb-bar-zone kb-bar-zone--hard" style={{ width: `calc((100% - 1.8rem) * ${2 * th.hard})` }} />
          <i className="kb-bar-zone kb-bar-zone--soft" style={{ width: `calc((100% - 1.8rem) * ${2 * th.soft})` }} />
          <i className="kb-bar-zone kb-bar-zone--clean" style={{ width: `calc((100% - 1.8rem) * ${2 * th.clean})` }} />
          <i className="kb-bar-mark" />
          <div className="kb-bar-track"><div className="kb-bar-ball" ref={barBallRef} data-testid="kb-bar-ball" /></div>
          {hud.grade && <span className="kb-bar-grade" data-testid="kb-grade" style={{ color: hud.grade === 'FALLA' ? '#f87171' : hud.grade === 'PERFECTO' ? '#4ade80' : '#fde047' }}>{hud.grade}</span>}
        </div>
        <div className="kb-info">
          {hud.clock >= 0 && <span className={`kb-clock${hud.clock <= 5 ? ' kb-clock--low' : ''}`} data-testid="kb-clock" aria-label={`Quedan ${hud.clock} segundos`}>⏱ {hud.clock}</span>}
          {hud.defending ? <span className="kb-where kb-where--def" data-testid="kb-where">DEFENDÉS</span> : <span className="kb-where" data-testid="kb-where">{hud.where} · {hud.points} PTS</span>}
          <span className="kb-half" data-testid="kb-half">{hud.half}</span>
        </div>
        <span className="sr-only" data-testid="kb-zones">{zone(th.clean)} {zone(th.soft)} {zone(th.hard)}</span>
      </div>}
      {playing && hud && <div className="kb-controls" ref={controlsRef} data-testid="kb-controls">
        {/* (siempre los mismos botones, aunque juegue otro: así la cámara no se mueve cuando aparecen o desaparecen) */}
        <div className="kb-group kb-dpad" role="group" aria-label={hud.defending ? 'Mover al defensor' : 'Moverse'}>
          {([['left', '◀', 'Izquierda'], ['up', '▲', 'Hacia el arco'], ['down', '▼', 'Hacia atrás'], ['right', '▶', 'Derecha']] as [PassDir, string, string][]).map(([d, t, label]) =>
            <button key={d} type="button" data-testid={`kb-move-${d}`} aria-label={label} title={label} disabled={!hud.human && !hud.defending} onClick={() => arrow(d)}>{t}</button>)}
        </div>
        {hud.defending
          ? <div className="kb-group" role="group" aria-label="Defensa">
            <button type="button" data-testid="kb-switch" onClick={() => { const f = flowRef.current; if (f) defSwitch(f); }}>CAMBIAR<kbd>ESPACIO</kbd></button>
            <button type="button" data-testid="kb-jump" className="kb-jump" onPointerDown={e => { e.preventDefault(); const f = flowRef.current; if (f) defJump(f); }}>SALTAR<kbd>2×ESPACIO</kbd></button>
          </div>
          : <div className="kb-group" role="group" aria-label="Pase">
            <button type="button" data-testid="kb-pass" aria-pressed={hud.armed} disabled={!hud.human || hud.moving} onClick={() => { passArmed.current = !passArmed.current; }}>PASE<kbd>X</kbd></button>
          </div>}
        {hud.human
          ? <button type="button" className="kb-shoot" data-testid="kb-shoot" disabled={!hud.can} onPointerDown={e => { e.preventDefault(); doShoot(e.timeStamp); }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}>PATEAR<kbd>ESPACIO</kbd></button>
          : <span className="kb-turn kb-shoot" data-testid="kb-turn">{hud.phase === 'execution' ? 'Fin del partido' : hud.defending ? `DEFENDÉS · ${hud.shooterLabel}` : hud.shooterLabel}</span>}
      </div>}
      {playing && replaying && <div className="kb-replay" data-testid="kb-replay">REPETICIÓN · CÁMARA LENTA <button type="button" className="kf-secondary" onClick={() => { const f = flowRef.current; if (f) skipReplay(f); }}>Saltar ▶</button></div>}
      {playing && intro && <div className="kf-vs" aria-hidden="true">
        {two ? <>
          <div className="kf-vs-side" style={{ ['--kf-c' as string]: CHARS[chars[0]].color }}><FighterCard char={chars[0]} w={150} h={190} /><b>{CHARS[chars[0]].name}</b></div>
          <div className="kf-vs-mid"><strong>VS</strong><small>{stageName}</small></div>
          <div className="kf-vs-side" style={{ ['--kf-c' as string]: CHARS[chars[1]].color }}><FighterCard char={chars[1]} w={150} h={190} mirror /><b>{CHARS[chars[1]].name}</b></div>
        </> : <div className="kf-vs-mid" style={{ gridColumn: '1/4' }}><strong>{chars.length === 1 ? 'A TIRAR' : `${chars.length} JUGADORES`}</strong><small>{stageName}</small></div>}
      </div>}
      {playing && <p className="kf-rotate">📱 Girá el celular para ver la cancha más grande</p>}
      <div className="kf-shouts" aria-live="assertive">
        {shouts.map(s => <div key={s.id} className={`kf-shout kf-shout--${s.kind}`} role="status">{s.text}{s.sub && <small>{s.sub}</small>}</div>)}
      </div>
      {(screen === 'ladder' || screen === 'champion') && <div className="kf-select kv-world" role="dialog" aria-labelledby="kf-title">
        {screen === 'champion' && <Fireworks />}
        <h2 id="kf-title" className={screen === 'champion' ? 'end-banner end-banner--win' : undefined}>{screen === 'champion' ? '🏆 ¡CAMPEÓN DEL MUNDO!' : 'MUNDIAL DE KOMBAT FOOTBALL'}</h2>
        <WorldBracket cup={cup} round={round} reveal={reveal} width={Math.max(300, Math.min(1180, vp.w - 24))} height={Math.max(230, Math.min(600, vp.h - (narrow ? 230 : 250)))} />
        {screen === 'champion' && cup.champion
          ? <p className="kf-zone">{many ? <>¡<b>JUGADOR {playerNo(cup, cup.champion)} · {CHARS[cup.champion].name}</b> ganó el mundial!</> : <>Ganaste octavos, cuartos, semifinal y la final con <b>{CHARS[cup.champion].name}</b>.</>}</p>
          : cupOut ? <p className="kf-zone" data-testid="kb-ladder-next">{many ? 'Quedaron todos afuera' : 'Quedaste afuera'}. Campeón: <b>{cup.champion ? CHARS[cup.champion].name : ''}</b></p>
          : <p className="kf-zone" data-testid="kb-ladder-next"><b>{CUP_ROUNDS[round]}</b> · <b>{cupName(chars[0])}</b> vs <b>{cupName(chars[1])}</b> · {STAGES.find(s => s.id === cup.stages[round])!.name} · {DIFFICULTY_NAMES[difficulty]}</p>}
        {screen === 'ladder' && cupFresh && !cupOut && <div className="kf-diff" role="group" aria-label="Dificultad">{DIFFICULTY_NAMES.map((d, i) => <button key={d} type="button" className={difficulty === i ? 'kf-chosen' : ''} aria-pressed={difficulty === i} onClick={() => { setDifficulty(i as Difficulty); saveCup(cup, round, players, i as Difficulty); }}>{d}</button>)}</div>}
        <div className="kf-actions">
          {screen === 'ladder' && !cupOut
            ? <><button type="button" className="kf-secondary" onClick={() => setScreen(cupFresh ? 'select' : 'menu')}>{cupFresh ? '‹ Volver' : 'Salir (se guarda)'}</button>
              <button type="button" data-testid="kb-cup-play" onClick={() => setScreen('howto')} autoFocus>¡A tirar! ▶</button></>
            : <button type="button" onClick={() => { setRound(0); setReveal(0); setCupOut(false); setScreen('menu'); }} autoFocus>VOLVER A JUGAR</button>}
        </div>
      </div>}
      {screen === 'vs' && <div className="kf-select kf-versus" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `linear-gradient(90deg, ${CHARS[p1].color}38, #0000 38%, #0000 62%, ${CHARS[p2].color}38), radial-gradient(ellipse at 50% 50%, #0000 30%, #000000c0 100%), url(${spaceBg})`, backgroundSize: 'auto, auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title" className="sr-only">{CHARS[p1].name} contra {CHARS[p2].name}</h2>
        <div className="kf-versus-row">
          {([0, 1] as const).map(side => { const id = side === 0 ? p1 : p2, h = narrow ? Math.min(250, vp.h * 0.36, (vp.w - 50) / 2 / 0.76) : Math.min(560, vp.h * 0.62); return <div key={side} className={`kf-versus-side kf-versus-side--${side + 1}`} style={{ ['--kf-c' as string]: CHARS[id].color }}>
            <small>{side === 0 ? 'VOS' : 'CPU'}</small>
            <FighterCard char={id} w={Math.round(h * 0.76)} h={Math.round(h)} mirror={side === 1} />
            <b data-testid={`kb-vs-${side + 1}`}>{CHARS[id].name}</b>
            <StatBars char={id} right={side === 1} />
          </div>; })}
          <div className="kf-versus-mid" aria-hidden="true"><strong>VS</strong></div>
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); }}>‹ Volver</button>
          <button type="button" onClick={() => setScreen('stage')} autoFocus>Elegir la cancha ▶</button>
        </div>
      </div>}
      {selecting && <div className="kf-select" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 55%, #00000080 100%), url(${spaceBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title">{world ? `MUNDIAL: ELEGÍ LOS JUGADORES (HASTA ${KB_CUP_PLAYERS})` : mode === 'multi' ? `JUGADOR ${pick + 1} DE ${multiCount}: ELEGÍ TU LUCHADOR` : pick === 0 ? 'ELEGÍ TU JUGADOR' : 'ELEGÍ AL RIVAL'}</h2>
        {mode === 'multi' && pick === 0 && <div className="kb-count kf-diff" role="group" aria-label="Cantidad de jugadores">{[2].map(n => <button key={n} type="button" data-testid={`kb-count-${n}`} className={multiCount === n ? 'kf-chosen' : ''} aria-pressed={multiCount === n} onClick={() => setMultiCount(n)}>{n} jugadores</button>)}</div>}
        <div className="kf-select-row">
          <div className="kf-pick kf-pick--1 kf-pick--active" style={{ ['--kf-c' as string]: CHARS[shown].color }}>
            <FighterCard char={shown} w={cardW} h={cardH} />
            <b data-testid="kb-pick-1">{CHARS[shown].name}</b>
            <small>{world ? (players.includes(shown) ? `JUGADOR ${players.indexOf(shown) + 1}` : players.length < KB_CUP_PLAYERS ? `JUGADOR ${players.length + 1}` : `YA SON ${KB_CUP_PLAYERS}`) : mode === 'multi' ? `JUGADOR ${pick + 1}` : pick === 0 ? 'VOS' : 'CPU'}</small>
            <StatBars char={shown} />
          </div>
          <div className="kf-grid" role="group" aria-label={world ? 'Jugadores del mundial' : 'Luchadores'} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {CHAR_IDS.map((id, i) => {
              const jn = world ? players.indexOf(id) + 1 : mode === 'multi' ? multi.slice(0, pick).indexOf(id) + 1 : 0, taken = mode === 'multi' && jn > 0;
              return <button key={id} type="button" className={`kf-cell${cursor === i ? ' kf-cell--1' : ''}${mode === 'cpu' && pick === 1 && id === p1 ? ' kf-cell--2' : ''}`} aria-label={CHARS[id].name} aria-pressed={cursor === i} disabled={taken}
                onClick={() => { if (cursor === i) chooseChar(i); else { setCursor(i); playKfName(id); if (mode === 'cpu') { if (pick === 0) setP1(id); else setP2(id); } } }}
                onDoubleClick={() => chooseChar(i)}>
                <Portrait char={id} size={cell} square />
                {jn > 0 && <i className="kf-tag kf-tag--1" data-testid={`kb-player-tag-${jn}`}>J{jn}</i>}
                {mode === 'cpu' && pick === 1 && id === p1 && <i className="kf-tag kf-tag--2">VOS</i>}
              </button>;
            })}
          </div>
          {world ? <CupPlayers players={players} w={cardW} h={cardH} /> : null}
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { if (pick > 0) { setPick(pick - 1); setCursor(CHAR_IDS.indexOf(mode === 'multi' ? multi[pick - 1] : p1)); } else setScreen('menu'); }}>‹ Volver</button>
          {mode === 'cpu' && pick === 1 && <button type="button" className="kf-secondary" onClick={() => chooseChar(CHAR_IDS.indexOf(CHAR_IDS.filter(c => c !== p1)[Math.floor(Math.random() * 15)]))}>🎲 Al azar</button>}
          {world
            ? <><button type="button" className="kf-secondary" data-testid="kb-toggle-player" disabled={!players.includes(CHAR_IDS[cursor]) && players.length >= KB_CUP_PLAYERS} onClick={() => chooseChar(cursor)}>{players.includes(CHAR_IDS[cursor]) ? `Sacar a ${CHARS[CHAR_IDS[cursor]].name}` : `Agregar a ${CHARS[CHAR_IDS[cursor]].name}`}</button>
              <button type="button" data-testid="kb-start-cup" onClick={startCup}>{players.length > 1 ? `Empezar el mundial (${players.length} jugadores) ▶` : 'Empezar el mundial ▶'}</button></>
            : <button type="button" data-testid="kb-choose" onClick={() => chooseChar(cursor)}>Elegir {CHARS[CHAR_IDS[cursor]].name} ▶</button>}
        </div>
        <p className="kf-hint">{world ? 'Flechas para moverte · ENTER agrega o saca al luchador · cada uno juega sus partidos contra la máquina (y entre ustedes si se cruzan desde cuartos)' : 'Flechas para moverte · ENTER para elegir · o tocá la cara (dos veces para elegir)'}</p>
      </div>}
      {screen !== 'playing' && !selecting && screen !== 'vs' && screen !== 'ladder' && screen !== 'champion' && <div className={`runner-overlay kf-overlay${screen === 'menu' ? ' kf-menu-wall' : ''}`} role="dialog" aria-labelledby="kf-title" style={screen === 'menu' ? { backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 40%, #000000b3 100%), url(${menuBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#1a0503' } : undefined}>
        <div>
          {screen === 'menu' && <>
            <h2 id="kf-title" className="kf-logo">KOMBAT<br /><span>FOOTBALL</span></h2>
            <svg className="kb-menu-ball" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="kb-mb" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#ffb066" /><stop offset=".55" stopColor="#e8641c" /><stop offset="1" stopColor="#8a2f08" /></radialGradient></defs><circle cx="50" cy="50" r="46" fill="url(#kb-mb)" stroke="#000" strokeWidth="3" /><path d="M4 50h92M50 4v92M18 14c16 18 16 54 0 72M82 14c-16 18-16 54 0 72" fill="none" stroke="#190a04" strokeWidth="4" /></svg>
            <p>5 contra 5 en la cancha entera, dos tiempos de 3 minutos: atacás el arco de arriba y defendés el tuyo. Avanzá de círculo en círculo, tirá pases por arriba al compañero que pide y patea con curva; cuando ataca el rival, manejás a tus defensores y saltás para cortar pases y bloquear.</p>
            <div className="kf-modes">
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('cpu'); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }} autoFocus>Amistoso</button>
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('world'); setRound(0); setReveal(0); setPick(0); setPlayers([]); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>Mundial</button>
              {saved && <button type="button" data-testid="kb-continue-cup" onClick={continueSaved}>Continuar mundial</button>}
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('multi'); setPick(0); setMulti([]); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>Multiplayer</button>
              <button type="button" onClick={() => { setOptionsBack('menu'); setScreen('options'); }}>Opciones</button>
            </div>
            {saved && <p className="kb-records">Mundial guardado: {CUP_ROUNDS[saved.round]} · {saved.players.map(c => CHARS[c].name).join(', ')}</p>}
            {(record.best > 0 || record.cups > 0) && <p className="kb-records" data-testid="kb-records">Récords: mejor partido {record.best} pts · mejor racha {record.bestStreak} · perfectos {record.perfects} · triples {record.threes}{record.cups ? ` · 🏆 ${record.cups}` : ''}</p>}
          </>}
          {screen === 'options' && <>
            <h2 id="kf-title" className="kf-title-mk">OPCIONES</h2>
            {optionsPanel()}
            <div className="kf-actions"><button type="button" onClick={() => setScreen(optionsBack)} autoFocus>Listo</button></div>
          </>}
          {screen === 'stage' && <>
            <h2 id="kf-title" className="kf-title-mk">ELEGÍ LA CANCHA</h2>
            <div className="kf-stagegrid" role="group" aria-label="Estadio">
              {STAGES.map(s => <button key={s.id} type="button" className={stage === s.id ? 'kf-chosen' : ''} aria-pressed={stage === s.id} onClick={() => { if (stage === s.id) setScreen('howto'); else setStage(s.id); }}>
                <StageThumb stage={s.id} w={180} h={84} /><b>{s.name}</b>
              </button>)}
            </div>
            {mode === 'cpu' && <div className="kf-diff" role="group" aria-label="Dificultad">{DIFFICULTY_NAMES.map((d, i) => <button key={d} type="button" className={difficulty === i ? 'kf-chosen' : ''} aria-pressed={difficulty === i} onClick={() => setDifficulty(i as Difficulty)}>{d}</button>)}</div>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen(mode === 'cpu' ? 'vs' : 'select')}>‹ Volver</button>
              <button type="button" data-testid="kb-stage-next" onClick={() => setScreen('howto')}>Siguiente ▶</button>
            </div>
          </>}
          {screen === 'howto' && <>
            <h2 id="kf-title" className="kf-title-mk">CONTROLES</h2>
            <p className="kf-note">{chars.map(c => CHARS[c].name).join(' vs ')} · {STAGES.find(s => s.id === curStage)!.name}{mode !== 'multi' ? ` · ${DIFFICULTY_NAMES[difficulty]}` : ''}</p>
            <div className="kf-howto">{howto()}</div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen(mode === 'world' ? 'ladder' : 'stage')}>‹ Volver</button>
              <button type="button" data-testid="kb-start" onClick={() => setScreen('tactics')} autoFocus>Siguiente ▶</button>
            </div>
          </>}
          {screen === 'tactics' && <>
            <h2 id="kf-title" className="kf-title-mk">{humansNext.filter(Boolean).length > 1 ? 'LOS EQUIPOS' : 'TU EQUIPO'}</h2>
            <p className="kf-note">Cinco jugadores y el arquero. Elegí la formación y el modo de juego.</p>
            <div className="kf-tactics">{chars.map((c, i) => ({ c, i })).filter(q => humansNext[q.i]).map(({ c, i }, hi) => <div key={i} className="kf-tactics-team" data-testid={`kf-tactics-${hi}`}>
              <b className="kf-tactics-name" style={{ color: CHARS[c].color }}>{CHARS[c].name}{humansNext.filter(Boolean).length > 1 ? ` · JUGADOR ${hi + 1}` : ''}</b>
              <FormationMini tac={tactics[hi]} color={CHARS[c].color} testId={`kf-mini-${hi}`} />
              <div className="kf-tactics-row" role="group" aria-label="Formación">
                {FORMATIONS.map(fm => <button key={fm.id} type="button" data-testid={`kf-form-${hi}-${fm.id}`} className={tactics[hi].formation === fm.id ? 'kf-chosen' : ''} aria-pressed={tactics[hi].formation === fm.id} title={`Arquero + ${fm.name}`} onClick={() => { playKfButton(0.45); setTactic(hi, { formation: fm.id }); }}>
                  <b>{fm.id}</b><small>{fm.defs} def. · {fm.fwds} del.</small>
                </button>)}
              </div>
              <div className="kf-tactics-row" role="group" aria-label="Modo">
                {STYLES.map(st => <button key={st.id} type="button" data-testid={`kf-style-${hi}-${st.id}`} className={tactics[hi].style === st.id ? 'kf-chosen' : ''} aria-pressed={tactics[hi].style === st.id} onClick={() => { playKfButton(0.45); setTactic(hi, { style: st.id }); }}>
                  <b>{st.name}</b><small>{st.desc}</small>
                </button>)}
              </div>
            </div>)}</div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('howto')}>‹ Volver</button>
              <button type="button" data-testid="kf-play" onClick={() => begin(mode === 'world' ? round : 0)} autoFocus>¡A jugar!</button>
            </div>
          </>}
          {screen === 'paused' && <>
            <h2 id="kf-title">Pausa</h2>
            <div className="kf-howto">{howto()}</div>
            {optionsPanel()}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Abandonar</button>
              <button type="button" onClick={() => { const f = flowRef.current; if (f) { f.opts = { ...f.opts, fast: options.fast, quickDeaths: options.quickDeaths, replay: options.replay }; } setScreen('playing'); }} autoFocus>Seguir</button>
            </div>
          </>}
          {screen === 'result' && result && <>
            {result.humans.every(Boolean) || result.humans.filter(Boolean).length > 1
              ? <h2 id="kf-title" className="end-banner end-banner--win">¡GANÓ {result.labels[result.winner]} · {CHARS[result.chars[result.winner]].name}!</h2>
              : <EndBanner win={result.humans[result.winner]} id="kf-title" />}
            <p className="kf-final" data-testid="kb-final">{result.order.map(i => `${CHARS[result.chars[i]].name} ${result.points[i]}`).join(' · ')}</p>
            <table className="kb-stats" data-testid="kb-stats">
              <thead><tr><th>Jugador</th><th title="Puntos">Pts</th><th title="Dobles convertidos / intentados">Dobles</th><th title="Triples convertidos / intentados">Triples</th><th title="Porcentaje de acierto">%</th><th title="Lanzamientos perfectos">Perf.</th><th title="Mejor racha de aciertos">Racha</th></tr></thead>
              <tbody>{result.order.map(i => { const s = result.stats[i]; return <tr key={i} className={i === result.winner ? 'kb-win' : ''}>
                <td><span className="kb-face" style={{ ['--kf-c' as string]: CHARS[result.chars[i]].color }}><Portrait char={result.chars[i]} size={26} square /></span>{CHARS[result.chars[i]].name}<small style={{ display: 'block', opacity: 0.7 }}>{result.labels[i]}</small></td>
                <td><b>{s.points}</b></td><td>{s.made2}/{s.att2}</td><td>{s.made3}/{s.att3}</td><td>{s.pct}%</td><td>{s.perfect}</td><td>{s.bestStreak}</td>
              </tr>; })}</tbody>
            </table>
            {mode === 'world' && <p data-testid="kb-world-line">{worldLine(result)}</p>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Menú</button>
              {mode === 'world'
                ? <button type="button" data-testid="kb-see-cup" onClick={continueCup} autoFocus>Ver el cuadro ▶</button>
                : <button type="button" data-testid="kb-rematch" onClick={() => begin(0)} autoFocus>Revancha</button>}
            </div>
          </>}
        </div>
      </div>}
    </div>
  </section>;
}

// La escena de este cuadro, armada a partir del partido.
function sceneOf(f: Flow, cam: Cam, refX: number): BasketScene {
  const g = f.game, who = f.shot?.shooter ?? currentShooter(g) ?? 0, p = g.players[who];
  const replay = f.phase === 'replay', s = f.shot, t = s ? (replay ? f.replayT : s.t) : 0;
  let shooter: ShooterView | null = null, ball: BasketScene['ball'] = null;
  if (p && f.phase !== 'execution' && f.phase !== 'end' && f.phase !== 'intro') {
    let action: ShooterView['action'] = 'idle', actionT = 0, facing: 1 | -1 | undefined;
    if (f.phase === 'choose' && moving(f)) {
      action = 'run';
      const a = project(cam, [f.from.x, 0, f.from.z]), b = project(cam, [f.camTo.x, 0, f.camTo.z]); if (a && b) facing = b.x < a.x ? -1 : 1;
    } else if (s && f.phase !== 'choose') {
      if (t < SHOOT_DUR) { action = 'shoot'; actionT = t / SHOOT_DUR; }
      else if (s.recorded || replay) action = s.outcome !== 'goal' ? 'sad' : 'celebrate';
    } else if (f.phase === 'lost') action = 'sad';
    if (f.phase === 'choose' && f.pass) { // el pase: patea (sin cargar tanto) y la pelota va rodando al compañero
      action = 'shoot'; actionT = 0.42 + Math.min(0.58, (f.pass.t / Math.max(0.05, PASS_KICK)) * 0.24);
      const a = project(cam, [f.pos.x, 0, f.pos.z]), m = f.mates[f.pass.to], b2 = project(cam, [m.x, 0, m.z]); if (a && b2) facing = b2.x < a.x ? -1 : 1;
    }
    shooter = { char: p.char, x: s ? s.spot.x : f.pos.x, z: s ? s.spot.z : f.pos.z, action, actionT, facing, dir: s ? s.dir : atkDir(f) };
    const b = s && f.phase !== 'choose' ? ballOf(f, t) : null, pb = f.phase === 'choose' ? passBallOf(f) : null, pd = f.pass ? Math.hypot(f.mates[f.pass.to].x - f.pass.from.x, f.mates[f.pass.to].z - f.pass.from.z) : 0;
    const stolen = f.phase === 'lost' && f.lost?.at ? f.lost.at : null; // (la pelota quedó en los pies del que robó)
    ball = b ? { mode: 'free', p: b, spin: (t - RELEASE_AT) * -14, blend: Math.min(1, (t - RELEASE_AT) / 0.1), size: Math.min(1, (t - RELEASE_AT) / 0.35) }
      : pb && f.pass ? { mode: 'free', p: pb, spin: (-Math.min(1, (f.pass.t - PASS_KICK) / f.pass.dur) * pd) / 0.11, blend: 1, size: 1 } // (rueda: gira según lo que recorre)
      : stolen ? { mode: 'free', p: [stolen.x, 0.2, stolen.z - 0.3], spin: 0, blend: 1, size: 1 } : { mode: 'held' };
  }
  const pt = s ? t - RELEASE_AT : -1;
  const lastOf = (type: string) => { if (!s) return 99; let best = 99; for (const e of s.path.events) if (e.type === type && e.t <= pt) best = pt - e.t; return best; };
  const net = s && s.path.enterNet !== null && pt >= s.path.enterNet ? { t: pt - s.path.enterNet, power: s.grade === 'clean' ? 1 : 0.75 } : null;
  let aim: BasketScene['ref']['aim'] = null;
  if (f.phase === 'punish' && f.aim) { const a = f.aim.t, k = Math.min(1, a / AIM_T) * (1 - Math.min(1, Math.max(0, (a - AIM_T - SHOT_T - 0.7) / 0.4))); aim = { k, shot: (a - AIM_T) / SHOT_T }; }
  let finale: BasketScene['finale'] = null;
  if (f.finale && (f.phase === 'execution' || f.phase === 'end')) {
    const fl = f.finale;
    finale = { t: fl.t, loser: { char: g.players[fl.loser].char, x: 1.4, z: 5.4, action: 'sad', actionT: 0, facing: -1 }, winner: { char: g.players[fl.winner].char, x: -1.4, z: 5.4, action: 'celebrate', actionT: 0, facing: 1 } };
  }
  // el arquero: el mismo luchador que el rival (el que patea después)
  let keeper: BasketScene['keeper'] = null, keeper2: BasketScene['keeper'] = null;
  if (p && f.phase !== 'execution' && f.phase !== 'end' && f.phase !== 'intro') {
    const rival = g.players[(who + 1) % g.players.length] ?? p, spotX = s ? s.spot.x : f.pos.x;
    const done = s && s.recorded && pt > s.path.resolveAt + 0.45;
    const end: Dir = s ? s.dir : atkDir(f);
    keeper = { char: rival.char, x0: keeperStart({ x: spotX }), plan: s && f.phase !== 'choose' ? s.keeper : null, t: pt, mood: done ? (s.outcome === 'save' ? 'celebrate' : s.outcome === 'goal' ? 'sad' : 'ready') : 'ready', end };
    keeper2 = { char: p.char, x0: 0, plan: null, t: -1, mood: 'ready', end: (1 - end) as Dir }; // (el arquero del que ataca, en su arco)
  }
  // los compañeros (del mismo luchador que el que patea) y los defensores (del mismo que el rival), mirando al que tiene la pelota
  let mates: ShooterView[] = [], defenders: ShooterView[] = [], passLines: BasketScene['passLines'] = [];
  if (p && (f.phase === 'kickoff' || f.phase === 'choose' || f.phase === 'shot' || f.phase === 'celebrate' || f.phase === 'replay' || f.phase === 'lost')) {
    const ball0 = project(cam, [f.pos.x, 0, f.pos.z]), faceTo = (x: number, z: number): 1 | -1 => { const q = project(cam, [x, 0, z]); return q && ball0 && ball0.x < q.x ? -1 : 1; };
    const rival = g.players[(who + 1) % g.players.length] ?? p, mood = s && s.recorded ? (s.outcome === 'goal' ? 'goal' : 'miss') : null;
    const calls = mateCalls(f); // (los que están solos levantan la mano y piden la pelota)
    const ad = atkDir(f);
    mates = f.mates.map((m, i) => ({ char: p.char, x: m.x, z: m.z, action: m.k < 1 && m.wait <= 0 ? 'run' : mood === 'goal' ? 'celebrate' : 'idle', actionT: 0, facing: faceTo(m.x, m.z), call: calls[i], dir: ad }));
    // los pases posibles a los que están solos (atacando la persona): la línea de puntos verdes que sube y cae
    if (f.phase === 'choose' && !f.pass && isHumanTurn(f) && !moving(f)) passLines = f.mates.filter((_, i) => calls[i]).map(m => ({ a: footRelease(f.pos, ad), b: footRelease(m, ad) }));
    const bt = s && s.outcome === 'block' ? s.path.events.find(e => e.type === 'board')?.t ?? null : null, bp = s && bt !== null && pt >= 0 ? ballAt(s.path, bt) : null;
    const blocker = bp ? f.defs.reduce((bi, d, i) => (Math.hypot(d.x - bp[0], d.z - bp[2]) < Math.hypot(f.defs[bi].x - bp[0], f.defs[bi].z - bp[2]) ? i : bi), 0) : -1;
    const lostMood = f.phase === 'lost' ? 'miss' : mood;
    defenders = f.defs.map((d, i) => ({ char: rival.char, dir: (1 - ad) as Dir, x: d.x, z: d.z, action: d.k < 1 && d.wait <= 0 ? 'run' : i === blocker ? 'save' : lostMood === 'miss' ? 'celebrate' : 'keeper', actionT: 0, facing: faceTo(d.x, d.z),
      lift: jumpLift(d, f.time), mark: i === f.ctl && (f.phase === 'choose' || f.phase === 'shot') ? MARK : undefined }));
  }
  const death = f.dm.death ? f.dm : null;
  return {
    mates, defenders, keeper2, passLines, goalEnd: s ? s.dir : atkDir(f),
    stage: f.stage, time: f.time, cam, shooter, others: [], ball, net, rimShake: lastOf('rim'), boardHit: lastOf('board'),
    ref: { x: refX, z: 0.75, aim }, death, deathFull: !f.opts.quickDeaths, finale, shake: f.dm.shake, flash: f.dm.flash, human: !!p?.human, keeper,
  };
}
// Adónde mira la cámara: la pelota (en el remate y el rebote, en el pase, en los pies del que la robó o del que la tiene).
function ballFocus(f: Flow): { x: number; z: number } {
  const clamp = (x: number, z: number) => ({ x: Math.max(-FIELD_HW + 1, Math.min(FIELD_HW - 1, x)), z: Math.max(4.5, Math.min(FULL - 4.5, z)) }); // (no se mete adentro de los arcos)
  const s = f.shot, b = s && f.phase !== 'choose' ? ballOf(f, f.phase === 'replay' ? f.replayT : s.t) : null;
  if (b) return clamp(b[0], b[2]);
  const pb = f.phase === 'choose' ? passBallOf(f) : null; if (pb) return clamp(pb[0], pb[2]);
  if (f.phase === 'lost' && f.lost?.at) return clamp(f.lost.at.x, f.lost.at.z);
  return clamp(f.pos.x, f.pos.z);
}
// Hacia qué arco mira la cámara: el de arriba (el de la persona), salvo cuando ataca una persona hacia el de abajo
// (el segundo jugador en multijugador).
function viewOf(f: Flow): Dir { return isHumanTurn(f) && atkDir(f) === 1 ? 1 : 0; }
