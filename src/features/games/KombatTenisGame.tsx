import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TouchGrips } from './TouchGrips';
import { GamePad } from './GamePad';
import { fitViewport, pixelRatio, useFitScreen } from './fitScreen';
import { CHARS, CHAR_IDS, STAGES, type CharId, type StageId } from './kombat';
import { GAMES_TO_WIN, isDeuce, isFaultPause, newTenis, noTInput, pointsText, stepTenis, takeTenisEvents, tenisScore, type TInput, type TMatch } from './kombatTenis';
import { drawTenis, drawTenisBackdrop, drawTenisThumb, preloadTenisArt } from './kombatTenisArt';
import { onPenaltyArtLoad, preloadPenaltyArt } from './kombatPenaltiesArt';
import { preloadPenUfo } from './kombatPenUfo';
import { CUP_ROUNDS, MAX_CUP_PLAYERS, advanceCup, cupSlot, isHuman, newCup, nextHumanMatch, playerNo, setMatchScore, type Cup } from './kombatVoleyCup';
import { FighterCard, Portrait, StatBars } from './KombatPenaltiesGame';
import { setLowFx } from './kombatFighters';
import { setNoGrain } from './gravityMonsters';
import spaceBg from './assets/fondos/kf-espacio.webp';
import menuBg from './assets/fondos/kf-menu.webp';
import menuBall from './assets/tenis/pelota-tenis.webp';
import { onBackdropLoad, preloadBackdrops } from './kombatScenery';
import {
  playGameOver, playKfBall, playKfBounce, playKfButton, playKfFire, playKfName, playKfPickup, playKfPost, playKfSelectVoice, playKfVsSentence,
  playPenDeathStart, playPenExplosion, playPenKick, playRefWhistle, playStart, playVampSwing, playWinFanfare, preloadKfuSounds, preloadKombatSounds, preloadKombatUi, preloadPenaltySounds,
  playKfuFireworks, setCrowd, setKfuSteps, setPenMusic, stopKfuFireworks, syncPenDeathAudio, syncPenaltySceneAudio,
} from './sounds';
import { EndBanner } from './EndBanner';
import { Fireworks } from './Fireworks';
import './kombatTenis.css';

// Kombat Tenis: tenis uno contra uno con los luchadores de Kombat Penales, vista desde atrás del jugador (el rival a lo lejos). Raquetas grandes, una pelota de tenis grande y la barra de fuerza: se carga manteniendo la barra
// espaciadora (de verde a rojo, y si se sigue apretando vuelve a empezar) y al soltarla se pega. Amistoso contra la
// máquina, 2 jugadores en la misma compu o el mundial. El menú, la selección y el estadio son los de Kombat Penales.

// ---------------------------------------------------------------- Récords (en el navegador)
const RECORD_KEY = 'escritorio-personal-juegos:kombat-tenis';
export interface TenisRecord { wins: number; losses: number; cups: number }
export const readTenisRecord = (): TenisRecord => {
  try { const v = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null'); return v && typeof v.wins === 'number' ? v : { wins: 0, losses: 0, cups: 0 }; } catch { return { wins: 0, losses: 0, cups: 0 }; }
};
const saveRecord = (r: TenisRecord) => { try { localStorage.setItem(RECORD_KEY, JSON.stringify(r)); } catch { /* sin almacenamiento */ } };

type Mode = 'cpu' | 'world' | 'two';
type Screen = 'menu' | 'select' | 'vs' | 'ladder' | 'stage' | 'howto' | 'playing' | 'paused' | 'result' | 'champion';
// La dificultad: qué tan rápido decide y corre la máquina, cuánto acierta y qué tan seguido pega fuerte.
const DIFFICULTY = [{ name: 'Fácil', level: 0.3 }, { name: 'Normal', level: 0.6 }, { name: 'Difícil', level: 0.9 }];
const ROUNDS = CUP_ROUNDS;
const roundLevel = (n: number) => 0.45 + n * 0.14;
const cupChars = (cup: Cup, n: number): [CharId, CharId] => nextHumanMatch(cup, n)?.chars ?? [cup.humans[0], CHAR_IDS.find(c => !isHuman(cup, c))!];
const QUALITY = [1, 0.82, 0.68, 0.55];

// Teclas (pedido del usuario): las flechas para moverse en la cancha y la barra espaciadora para pegar.
type Key = keyof TInput;
const KEYS: Record<string, Key> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'hit' };
// Entre dos personas: el de la izquierda con A W S D y la barra espaciadora; el de la derecha con las flechas y ENTER.
const KEYS_PVP: [Record<string, Key>, Record<string, Key>] = [
  { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', Space: 'hit' },
  { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'hit', NumpadEnter: 'hit', Numpad0: 'hit', ShiftRight: 'hit' },
];
let pvpKeys = false; // (lo actualiza el partido)
const keySide = (code: string): [0 | 1, Key] | null => {
  if (!pvpKeys) return KEYS[code] ? [0, KEYS[code]] : null;
  if (KEYS_PVP[0][code]) return [0, KEYS_PVP[0][code]];
  return KEYS_PVP[1][code] ? [1, KEYS_PVP[1][code]] : null;
};

interface Hud { games: [number, number]; points: [string, string]; server: 0 | 1; intro: boolean; fault: boolean }
const hudOf = (m: TMatch): Hud => ({
  games: [m.games[0], m.games[1]], points: pointsText(m.points), server: m.server, intro: m.phase === 'intro' && m.time < 2.4, fault: isFaultPause(m) || m.faults > 0,
});
interface Shout { id: number; text: string; sub?: string; kind: 'goal' | 'fatal' | 'info' | 'block' | 'extra' }

// La copa del mundial y el cuadro (igual que el de Kombat Penales).
const Trophy = ({ size }: { size: number }) => <svg className="kv-trophy" width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true">
  <defs>
    <linearGradient id="kte-gold" x1="0" x2="1"><stop offset="0" stopColor="#7c4a03" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".55" stopColor="#f59e0b" /><stop offset="1" stopColor="#78350f" /></linearGradient>
    <radialGradient id="kte-ballg" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".7" stopColor="#e5e7eb" /><stop offset="1" stopColor="#6b7280" /></radialGradient>
  </defs>
  <circle cx="50" cy="20" r="17" fill="url(#kte-ballg)" stroke="#111" strokeWidth="1.5" />
  <polygon points="50,13 57,18 54,26 46,26 43,18" fill="#111" />
  <path d="M50 13 V4 M57 18 L66 15 M54 26 L59 33 M46 26 L41 33 M43 18 L34 15" stroke="#111" strokeWidth="1.5" />
  <path d="M22 38 H78 C78 62 66 74 56 78 V90 H44 V78 C34 74 22 62 22 38 Z" fill="url(#kte-gold)" stroke="#451a03" strokeWidth="1.5" />
  <path d="M22 44 C8 44 8 62 26 64 M78 44 C92 44 92 62 74 64" fill="none" stroke="url(#kte-gold)" strokeWidth="5" />
  <path d="M30 98 H70 L74 112 H26 Z" fill="url(#kte-gold)" stroke="#451a03" strokeWidth="1.5" />
  <rect x="38" y="88" width="24" height="11" rx="2" fill="#92400e" />
  <rect x="20" y="111" width="60" height="10" rx="2" fill="#1c1917" stroke="#a16207" strokeWidth="1.5" />
  <text x="50" y="119" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fcd34d" fontFamily="system-ui">KOMBAT TENIS</text>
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
    slots.push(<div key={`s${c}-${k}-${sl?.char ?? ''}`} data-testid={`kte-slot-${c}-${k}`} title={sl ? CHARS[sl.char].name : undefined}
      className={`kv-slot${sl ? '' : ' kv-slot--empty'}${you ? ' kv-slot--you' : ''}${sl?.lost ? ' kv-slot--out' : ''}${current ? ' kv-slot--now' : ''}${c === reveal && c > 0 ? ' kv-slot--new' : ''}`}
      style={{ left: p.x - S / 2, top: p.y - S / 2, width: S, height: S, ['--d' as string]: `${0.15 + (k % (8 >> c)) * 0.05}s` }}>
      {sl ? <Portrait char={sl.char} size={S - 6} mirror={!p.left} square /> : <span>?</span>}
      {c === 0 && sl && you && cup.humans.length > 1 && <i className="kv-seed kv-seed--you" style={{ [p.left ? 'right' : 'left']: S + 4 }}>J{playerNo(cup, sl.char)}</i>}
      {sl && sl.score !== null && <b className={`kv-score${sl.won ? ' kv-score--won' : ''}`} style={{ [p.left ? 'left' : 'right']: S + 3 }}>{sl.score}</b>}
    </div>);
  }
  const cS = Math.round(S * 1.3);
  return <div className="kv-bracket" data-testid="kte-bracket" style={{ width: W, height: H }}>
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={t} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    {(['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const).map((t, c) => <span key={`r${t}`} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: W - (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>)}
    <svg className="kv-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{lines}</svg>
    {slots}
    <div className="kv-cup" style={{ left: W / 2, top: top + ph / 2 - cS / 2 - Math.min(ph * 0.42, col * 2.3) - 4 }}><Trophy size={Math.min(ph * 0.34, col * 1.85)} /></div>
    <div data-testid="kte-champion" className={`kv-slot kv-slot--champ${champ ? (isHuman(cup, champ) ? ' kv-slot--you' : '') : ' kv-slot--empty'}${reveal === 4 ? ' kv-slot--new' : ''}`} title={champ ? CHARS[champ].name : 'Campeón'}
      style={{ left: W / 2 - cS / 2, top: top + ph / 2 - cS / 2, width: cS, height: cS, ['--d' as string]: '0.4s' }}>
      {champ ? <Portrait char={champ} size={cS - 6} square /> : <span>🏆</span>}
    </div>
    <small className="kv-note" style={{ top: top + ph / 2 + cS / 2 + 8 }}>{champ ? `CAMPEÓN: ${CHARS[champ].name}` : 'Cruces sorteados al azar'}</small>
  </div>;
}
function StageThumb({ stage, w, h }: { stage: StageId; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => onBackdropLoad(() => setLoaded(n => n + 1)), []);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const k = pixelRatio(2); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const ctx = c.getContext('2d'); if (!ctx) return;
    drawTenisThumb(ctx, stage, c.width, c.height);
  }, [stage, w, h, loaded]);
  return <canvas ref={ref} style={{ width: '100%', aspectRatio: `${w}/${h}` }} aria-hidden="true" />;
}
const Keys = ({ keys }: { keys: string[] }) => <span className="kf-combo">{keys.map((k, i) => <span key={i}>{i > 0 && <i>+</i>}<kbd>{k}</kbd></span>)}</span>;
function CupPlayers({ players, w, h }: { players: CharId[]; w: number; h: number }) {
  return <div className="kf-pick kf-pick--2 kv-players" style={{ width: w, minHeight: h }} data-testid="kte-cup-players">
    <b>JUGADORES</b>
    {players.length ? <ol>{players.map((c, i) => <li key={c} style={{ ['--kf-c' as string]: CHARS[c].color }}><Portrait char={c} size={Math.min(56, Math.floor(h / Math.max(5, players.length + 2)))} square /><span><small>JUGADOR {i + 1}</small>{CHARS[c].name}</span></li>)}</ol>
      : <p>Elegí uno o más luchadores (hasta {MAX_CUP_PLAYERS}). Los demás los maneja la máquina.</p>}
    <small>{players.length > 1 ? 'No se cruzan en octavos' : 'Cruces sorteados al azar'}</small>
  </div>;
}


export function KombatTenis() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const bgKey = useRef('');
  const matchRef = useRef<TMatch | null>(null);
  const inputs = useRef<[TInput, TInput]>([noTInput(), noTInput()]);
  const latch = useRef<[Partial<TInput>, Partial<TInput>]>([{}, {}]);
  const [screen, setScreen] = useState<Screen>('menu');
  const [mode, setMode] = useState<Mode>('cpu');
  const [p1, setP1] = useState<CharId>('cometa');
  const [p2, setP2] = useState<CharId>('inferno');
  const [pick, setPick] = useState<0 | 1>(0);
  const [cursor, setCursor] = useState(0);
  const [stage, setStage] = useState<StageId>('industrial');
  const [difficulty, setDifficulty] = useState(1);
  const [round, setRound] = useState(0);
  const [reveal, setReveal] = useState(0);
  const [cup, setCup] = useState<Cup>(() => newCup('cometa'));
  const [players, setPlayers] = useState<CharId[]>([]);
  const [cupOut, setCupOut] = useState(false);
  const cupMatch = useRef<{ index: number; flipped: boolean } | null>(null);
  const [pvp, setPvp] = useState(false);
  const pvpRef = useRef(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [shouts, setShouts] = useState<Shout[]>([]);
  const [record, setRecord] = useState(readTenisRecord);
  const [result, setResult] = useState<{ winner: 0 | 1; games: [number, number] } | null>(null);
  const [fighting, setFighting] = useState<[CharId, CharId]>(['cometa', 'inferno']);
  const [stageName, setStageName] = useState('');
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && fitViewport().w < 700);
  const [vp, setVp] = useState(() => typeof window !== 'undefined' ? fitViewport() : { w: 1280, h: 720 });
  const screenRef = useRef(screen); useEffect(() => { screenRef.current = screen; }, [screen]);
  const modeRef = useRef(mode); useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __kteMatch?: () => TMatch | null }).__kteMatch = () => matchRef.current; }, []); // (para probar en desarrollo)
  useEffect(() => { const on = () => { setNarrow(fitViewport().w < 700); setVp(fitViewport()); }; window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const shoutId = useRef(0);
  const shout = useCallback((text: string, kind: Shout['kind'], sub?: string, ms = 1800) => {
    const id = ++shoutId.current;
    setShouts(list => [...list.filter(s => kind === 'info' ? s.kind !== 'info' : s.kind === 'info'), { id, text, sub, kind }].slice(-3));
    setTimeout(() => setShouts(list => list.filter(s => s.id !== id)), ms);
  }, []);

  const quality = useRef(0);
  const backdropTick = useRef(0);
  useEffect(() => onBackdropLoad(() => { backdropTick.current++; }), []);
  useEffect(() => onPenaltyArtLoad(() => { backdropTick.current++; }), []);
  const paint = useCallback(() => {
    const el = stageRef.current, canvas = canvasRef.current, m = matchRef.current;
    if (!el || !canvas || !m) return;
    const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
    const k = Math.min(pixelRatio(touch ? 1.5 : 2), (touch ? 1280 : 1920) / Math.max(1, el.clientWidth), (touch ? 760 : 1100) / Math.max(1, el.clientHeight)) * QUALITY[quality.current], w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const low = touch || quality.current > 0; setLowFx(low); setNoGrain(low);
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    const bg = bgRef.current;
    if (bg) { // el fondo y la cancha en su propia capa, con toda la resolución
      const kb = Math.min(pixelRatio(2), 2560 / Math.max(1, el.clientWidth), 1500 / Math.max(1, el.clientHeight)), bw = Math.round(el.clientWidth * kb), bh = Math.round(el.clientHeight * kb);
      if (bg.width !== bw || bg.height !== bh) { bg.width = bw; bg.height = bh; bgKey.current = ''; }
      const key = `${m.stage}|${backdropTick.current}|${bw}x${bh}`, bctx = bg.getContext('2d');
      if (bctx && key !== bgKey.current) { bgKey.current = key; bctx.setTransform(1, 0, 0, 1, 0, 0); drawTenisBackdrop(bctx, m.stage, bw, bh); }
      ctx.save(); ctx.scale(w / bw, h / bh); drawTenis(ctx, m, bw, bh); ctx.restore();
    } else drawTenis(ctx, m, w, h, { backdrop: true });
    setNoGrain(false);
  }, []);

  // El partido de muestra detrás de los menús (dos máquinas jugando).
  const menuish = screen === 'menu' || screen === 'select' || screen === 'vs' || screen === 'ladder' || screen === 'stage' || screen === 'howto';
  const demoStage = screen === 'stage' || screen === 'howto' ? (mode === 'world' ? cup.stages[round] : stage) : 'industrial';
  useLayoutEffect(() => {
    if (!menuish) return;
    let m = newTenis(demoStage, mode === 'world' ? cupChars(cup, round) : [p1, p2], [0.6, 0.6]);
    matchRef.current = m;
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      stepTenis(m, [noTInput(), noTInput()], dt); takeTenisEvents(m);
      if (m.phase === 'end') { m = newTenis(m.stage, [m.players[0].char, m.players[1].char], [0.6, 0.6]); m.phase = 'serve'; matchRef.current = m; }
      if (screenRef.current === 'stage' || screenRef.current === 'howto' || screenRef.current === 'vs') paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const observer = new ResizeObserver(paint); if (stageRef.current) observer.observe(stageRef.current);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [menuish, demoStage, p1, p2, paint, mode, cup, round]);

  const begin = useCallback((n = round) => {
    playStart(); preloadKombatSounds(); preloadPenaltySounds(); preloadKfuSounds(); preloadPenaltyArt(); preloadPenUfo();
    const st = mode === 'world' ? cup.stages[n] : stage, cm = mode === 'world' ? nextHumanMatch(cup, n) : null;
    const pair: [CharId, CharId] = cm ? cm.chars : [p1, p2], both = cm ? cm.humans[1] : mode === 'two';
    cupMatch.current = cm ? { index: cm.index, flipped: cm.flipped } : null;
    pvpRef.current = both; pvpKeys = both; setPvp(both); latch.current = [{}, {}];
    const level = mode === 'world' ? roundLevel(n) : DIFFICULTY[difficulty].level;
    const m = newTenis(st, pair, [null, both ? null : level]);
    matchRef.current = m; setFighting(pair);
    inputs.current = [noTInput(), noTInput()];
    setHud(hudOf(m)); setResult(null); setShouts([]);
    const def = STAGES.find(s => s.id === st)!;
    setStageName(`${mode === 'world' ? `Mundial · ${ROUNDS[n]} · ` : ''}${def.name}`);
    setScreen('playing');
  }, [mode, stage, p1, p2, difficulty, round, cup]);

  // ---------------------------------------------------------------- La selección (igual que en Kombat Penales)
  const chooseChar = useCallback((idx: number) => {
    const id = CHAR_IDS[idx];
    playKfName(id, 0.12);
    if (pick === 0) {
      setP1(id);
      if (mode === 'world') { setPlayers(list => list.includes(id) ? list.filter(c => c !== id) : list.length < MAX_CUP_PLAYERS ? [...list, id] : list); return; }
      setPick(1); const other = CHAR_IDS.indexOf(p2 === id ? CHAR_IDS[(idx + 1) % 16] : p2); setCursor(other); if (p2 === id) setP2(CHAR_IDS[other]);
    } else { setP2(id); setScreen('vs'); playKfVsSentence(p1, id); }
  }, [pick, mode, p1, p2]);
  const startCup = useCallback(() => {
    const list = players.length ? players : [CHAR_IDS[cursor]];
    setPlayers(list); setCup(newCup(list, Math.random, true)); setRound(0); setReveal(0); setCupOut(false); setScreen('ladder');
  }, [players, cursor]);
  const cols = 4;
  useEffect(() => {
    if (screen !== 'select' && screen !== 'vs' && screen !== 'stage' && screen !== 'howto' && screen !== 'ladder') return;
    const down = (e: KeyboardEvent) => {
      const k = e.code;
      if (screen === 'vs') { if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); setScreen('stage'); } else if (k === 'Escape' || k === 'Backspace') { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); } return; }
      if (screen === 'ladder') { if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); setScreen(cupOut ? 'menu' : 'howto'); } else if ((k === 'Escape' || k === 'Backspace') && round === 0 && !cupOut) setScreen('select'); return; }
      if (screen === 'howto') { if (k === 'Enter' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); begin(mode === 'world' ? round : 0); } else if (k === 'Escape') setScreen(mode === 'world' ? 'ladder' : 'stage'); return; }
      const n = screen === 'select' ? 16 : STAGES.length, c = screen === 'select' ? cols : narrow ? 2 : 4;
      const cur = screen === 'select' ? cursor : STAGES.findIndex(s => s.id === stage);
      let next: number;
      if (k === 'ArrowLeft' || k === 'KeyA') next = (cur + n - 1) % n;
      else if (k === 'ArrowRight' || k === 'KeyD') next = (cur + 1) % n;
      else if (k === 'ArrowUp' || k === 'KeyW') next = (cur - c + n) % n;
      else if (k === 'ArrowDown' || k === 'KeyS') next = (cur + c) % n;
      else if (k === 'Enter' || k === 'Space' || k === 'NumpadEnter') { e.preventDefault(); playKfButton(); if (screen === 'select') chooseChar(cursor); else setScreen('howto'); return; }
      else if (k === 'Escape' || k === 'Backspace') { if (screen === 'stage') setScreen('vs'); else if (pick === 1) { setPick(0); setCursor(CHAR_IDS.indexOf(p1)); } else setScreen('menu'); return; }
      else return;
      e.preventDefault(); playKfButton(0.45);
      if (screen === 'select') { setCursor(next); playKfName(CHAR_IDS[next], 0.05); if (pick === 0) setP1(CHAR_IDS[next]); else setP2(CHAR_IDS[next]); } else setStage(STAGES[next].id);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [screen, cursor, cols, narrow, stage, pick, p1, p2, mode, round, begin, chooseChar, cupOut]);

  // La música del menú (la de Kombat Penales).
  useEffect(() => { preloadKombatUi(); preloadPenaltyArt(); preloadTenisArt(); preloadBackdrops(STAGES.map(st => st.id)); const img = new Image(); img.src = spaceBg; }, []);
  useEffect(() => {
    setPenMusic(menuish);
    if (!menuish) return;
    const first = () => setPenMusic(true);
    window.addEventListener('pointerdown', first, { once: true }); window.addEventListener('keydown', first, { once: true });
    return () => { window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
  }, [menuish]);
  useEffect(() => () => setPenMusic(false), []);

  // ---------------------------------------------------------------- El partido
  const nameOf = useCallback((side: 0 | 1) => { const m = matchRef.current; return m ? CHARS[m.players[side].char].name.toUpperCase() : ''; }, []);
  useEffect(() => {
    if (screen !== 'playing') { setCrowd(0); setKfuSteps(0); syncPenDeathAudio(null, 0); syncPenaltySceneAudio(null); return; }
    setCrowd(0.4); // el ruido del estadio
    let slow = 1 / 60, checkT = 0, frame = 0, last = performance.now(), acc = 0, bounceT = 0;
    const tick = (now: number) => {
      const m = matchRef.current; if (!m) return;
      const dt = Math.min(0.2, (now - last) / 1000); last = now; acc += dt;
      slow = slow * 0.95 + dt * 0.05; checkT += dt;
      if (checkT > 1.5) {
        if (slow > 1 / 45 && quality.current < QUALITY.length - 1) { quality.current++; checkT = 0; }
        else if (slow < 1 / 57 && quality.current > 0 && checkT > 6) { quality.current--; checkT = 0; }
      }
      for (let n = 0; acc >= 1 / 60 && n < 6; n++) {
        acc -= 1 / 60;
        const in1 = pvpRef.current ? (n === 0 ? { ...inputs.current[1], ...latch.current[1] } : inputs.current[1]) : noTInput();
        stepTenis(m, [n === 0 ? { ...inputs.current[0], ...latch.current[0] } : inputs.current[0], in1], 1 / 60);
        if (n === 0) latch.current = [{}, {}];
      }
      if (acc > 1 / 60) acc = 0;
      bounceT -= dt;
      for (const e of takeTenisEvents(m)) {
        switch (e.type) {
          case 'whistle': playRefWhistle(e.kind); if (e.kind === 'kickoff') shout('¡A JUGAR!', 'extra', `Gana el primero que gana ${GAMES_TO_WIN} games`, 1700); break;
          case 'swing': playVampSwing(); break;
          case 'hit':
            playKfBall(0.55 + e.power * 0.55, 1.3 - e.power * 0.45);
            if (e.power > 0.62) { playPenKick(); playKfFire(0.25 + e.power * 0.4); }
            break;
          case 'bounce': if (bounceT <= 0) { playKfBounce(e.power); bounceT = 0.08; } break;
          case 'net': playKfPost(); break;
          case 'fault': playRefWhistle('kickoff'); if (!e.second) shout('FALTA', 'info', 'Segundo saque', 1300); break;
          case 'point': {
            const w = e.winner, mine = w === 0 || pvpRef.current;
            setCrowd(mine ? 0.95 : 0.7); setTimeout(() => { if (screenRef.current === 'playing') setCrowd(0.4); }, 1600);
            const why = e.reason === 'out' ? '¡AFUERA!' : e.reason === 'net' ? '¡A LA RED!' : e.reason === 'double' ? 'DOBLE FALTA' : e.reason === 'wrong' ? '¡NO PASÓ!' : `¡PUNTO DE ${nameOf(w)}!`;
            const pt = pointsText(m.points), sub = m.points[0] + m.points[1] === 0 ? undefined : isDeuce(m.points) ? 'IGUALES' : pt.includes('AD') ? `VENTAJA ${nameOf(pt[0] === 'AD' ? 0 : 1)}` : `${pt[0]} - ${pt[1]}`;
            shout(why, mine ? 'goal' : 'block', e.reason === 'winner' ? sub : `Punto de ${nameOf(w)}${sub ? ` · ${sub}` : ''}`, 1800);
            break;
          }
          case 'game': playKfPickup(); shout(`GAME ${nameOf(e.winner)}`, 'extra', `${m.games[0]} - ${m.games[1]}`, 2000); break;
          case 'steps': break;
          case 'finale': setCrowd(0.3); break;
          case 'deathStart': playPenDeathStart(e.death); break;
          case 'boom': playPenExplosion(); break;
          case 'end': break;
        }
      }
      setKfuSteps(m.phase === 'rally' || m.phase === 'serve' ? m.players.filter(p => Math.hypot(p.vx, p.vz) > 0.8).length : 0);
      syncPenDeathAudio(m.dm.death?.type ?? null, m.dm.death?.t ?? 0);
      syncPenaltySceneAudio(m.finale && !m.done ? m.finale.t : null);
      paint();
      const next = hudOf(m);
      setHud(prev => prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      if (m.done && m.winner !== null) {
        setKfuSteps(0); syncPenDeathAudio(null, 0); syncPenaltySceneAudio(null);
        const win = m.winner === 0, both = pvpRef.current, rec = readTenisRecord(), sc: [number, number] = [m.games[0], m.games[1]];
        if (!both) { if (win) rec.wins++; else rec.losses++; saveRecord(rec); setRecord(rec); }
        const cm = cupMatch.current;
        if (modeRef.current === 'world' && cm) setCup(c => setMatchScore(c, round, cm.index, cm.flipped ? [sc[1], sc[0]] : sc));
        setResult({ winner: m.winner, games: sc });
        if (win || both) playWinFanfare(); else playGameOver();
        setScreen('result');
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) setScreen('paused'); };
    document.addEventListener('visibilitychange', hide);
    const observer = new ResizeObserver(paint); if (stageRef.current) observer.observe(stageRef.current);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); observer.disconnect(); setKfuSteps(0); syncPenDeathAudio(null, 0); syncPenaltySceneAudio(null); };
  }, [screen, paint, shout, round, nameOf]);
  useEffect(() => () => setCrowd(0), []);
  useEffect(() => { if (screen !== 'champion') stopKfuFireworks(); }, [screen]);
  useEffect(() => () => stopKfuFireworks(), []);

  // Teclado del partido.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = screenRef.current;
      if ((e.code === 'Escape' || e.code === 'KeyP') && (s === 'playing' || s === 'paused')) { setScreen(s === 'playing' ? 'paused' : 'playing'); return; }
      if (s !== 'playing') return;
      const side = keySide(e.code); if (!side) return;
      const [i, k] = side;
      e.preventDefault(); if (e.repeat) return;
      inputs.current[i][k] = true; latch.current[i][k] = true;
    };
    const up = (e: KeyboardEvent) => { const side = keySide(e.code); if (side) inputs.current[side[0]][side[1]] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);

  const hold = (key: Key) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); inputs.current[0][key] = true; latch.current[0][key] = true; },
    onPointerUp: () => { inputs.current[0][key] = false; },
    onPointerLeave: () => { inputs.current[0][key] = false; },
    onPointerCancel: () => { inputs.current[0][key] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const inMatch = screen === 'playing' || screen === 'paused' || screen === 'result' || screen === 'champion';
  const two = inMatch ? pvp : mode === 'two' || (mode === 'world' && !!nextHumanMatch(cup, round)?.humans[1]);
  const chars: [CharId, CharId] = inMatch ? fighting : mode === 'world' ? cupChars(cup, round) : [p1, p2];
  const world = mode === 'world';
  const many = world && cup.humans.length > 1;
  const who = (c: CharId) => many && isHuman(cup, c) ? `JUGADOR ${playerNo(cup, c)}` : '';
  const label = (i: 0 | 1) => who(chars[i]) || (two ? `JUGADOR ${i + 1}` : i === 0 ? 'VOS' : 'CPU');
  const curStage: StageId = world ? cup.stages[round] : stage;
  const cupName = (c: CharId) => isHuman(cup, c) ? (many ? `${who(c)} · ${CHARS[c].name}` : CHARS[c].name) : `${CHARS[c].name} (CPU)`;
  const cupFresh = round === 0 && cup.rounds[0].every(m => m.sa === null);
  const worldLine = result ? (() => {
    const w = chars[result.winner], l = chars[1 - result.winner], next = round + 1 < ROUNDS.length ? ROUNDS[round + 1].toLowerCase() : null;
    if (two) return `${label(result.winner)} ${next ? `pasa a ${next}` : 'gana la final'}; ${label(result.winner === 0 ? 1 : 0)} queda afuera.`;
    if (result.winner === 0) return `${many ? `${who(w)} ganó` : '¡Ganaste'} ${ROUNDS[round].toLowerCase()}${many ? '' : '!'}${next ? ` ${many ? 'Pasa' : 'Pasás'} a ${next}.` : ''}`;
    return `${many ? `${who(l)} quedó afuera` : 'Quedaste afuera'} en ${ROUNDS[round].toLowerCase()}.`;
  })() : '';
  const continueCup = () => {
    const a = advanceCup(cup, round, Math.random, tenisScore);
    setCup(a.cup); setRound(a.round); setReveal(a.reveal); setCupOut(a.done === 'out');
    if (a.done === 'champion') { const rec = readTenisRecord(); rec.cups++; saveRecord(rec); setRecord(rec); playKfuFireworks(); } // (los fuegos artificiales de Kombat Futbol)
    setScreen(a.done === 'champion' ? 'champion' : 'ladder');
  };
  // Un lado del marcador: el cuadrado con el personaje, el nombre y la pelotita del que saca.
  const boardName = (i: 0 | 1) => <div className={`kp-board-side kp-board-side--${i}`} data-testid={`kte-side-${i}`}>
    {i === 1 && <span className="kp-board-face" style={{ ['--kf-c' as string]: CHARS[chars[i]].color }}><Portrait char={chars[i]} size={40} mirror square /></span>}
    {i === 1 && hud?.server === 1 && <i className="kte-serve" title="Saca">🎾</i>}
    <b>{CHARS[chars[i]].name}</b>
    {i === 0 && hud?.server === 0 && <i className="kte-serve" title="Saca">🎾</i>}
    {i === 0 && <span className="kp-board-face" style={{ ['--kf-c' as string]: CHARS[chars[i]].color }}><Portrait char={chars[i]} size={40} square /></span>}
  </div>;
  const howtoCard = (i: 0 | 1) => {
    const c = CHARS[chars[i]], k = two ? (i === 0 ? { move: ['W', 'A', 'S', 'D'], hit: 'ESPACIO' } : { move: ['↑', '←', '↓', '→'], hit: 'ENTER' }) : { move: ['↑', '←', '↓', '→'], hit: 'ESPACIO' };
    return <div key={i} className="kf-howto-card" style={{ ['--kf-c' as string]: c.color }}>
      <div className="kf-howto-head"><Portrait char={chars[i]} size={56} square mirror={i === 1} /><div><b>{c.name}</b><small>{two ? `${label(i)} · ${i === 0 ? 'adelante (de espaldas)' : 'a lo lejos'}` : 'Vos · adelante, el rival a lo lejos'}</small></div></div>
      <ul>
        <li><Keys keys={k.move} /> moverte por la cancha</li>
        <li>Mantené <Keys keys={[k.hit]} /> para <b>cargar la fuerza</b>: la barra va de <b className="kte-green">verde (lenta)</b> a <b className="kte-red">roja (fuerte)</b>. Si la seguís apretando, vuelve a empezar.</li>
        <li><b>Soltá</b> cuando la pelota llega a tu raqueta para pegarle. Con {k.move[1]} o {k.move[3]} apretada al soltar, la mandás para ese lado.</li>
        <li>La <b>lenta</b> va alta y despacio; la <b>rápida</b> es un cohete de fuego que pica y sigue.</li>
        <li>Para sacar, tirás la pelota para arriba sola: cargá y soltá cuando baja.</li>
      </ul>
    </div>;
  };
  const howto = () => two ? <>{howtoCard(0)}{howtoCard(1)}</> : howtoCard(0);

  const playing = screen === 'playing' || screen === 'paused';
  const selecting = screen === 'select';
  const shown = selecting ? CHAR_IDS[cursor] : p1;
  const cell = narrow ? Math.max(56, Math.min(99, Math.floor((vp.w - 40) / 4))) : Math.max(70, Math.min(156, Math.floor((vp.h - 230) / 4)));
  const cardH = narrow ? 225 : Math.round(Math.min(375, cell * 4 * 0.98, Math.max(150, vp.h - 360))), cardW = Math.round(cardH * 0.76);
  const winnerName = result ? CHARS[chars[result.winner]].name : '';
  return <section className="runner kf kv kp kte" style={fit} aria-label="Kombat Tenis" onClickCapture={e => { if ((e.target as Element).closest('button, a')) playKfButton(); }}>
    <TouchGrips actionLabel={screen === 'playing' ? '🎾' : 'Elegir'} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Kombat Tenis</h1>
      <div className="runner-scores">
        {world && playing && <span>Mundial <strong data-testid="kte-round">{ROUNDS[round]}</strong></span>}
        {record.wins + record.losses > 0 && <span>Récord <strong>{record.wins}G {record.losses}P{record.cups ? ` · 🏆 ${record.cups}` : ''}</strong></span>}
      </div>
      {playing && <button type="button" onClick={() => setScreen(s => s === 'playing' ? 'paused' : 'playing')}>{screen === 'playing' ? 'Pausa' : 'Seguir'}</button>}
    </div>
    <div className="runner-stage kf-stage" ref={stageRef}>
      <canvas ref={bgRef} className="kf-bg" aria-hidden="true" />
      <canvas ref={canvasRef} role="img" aria-label="Cancha de Kombat Tenis" />
      {playing && hud && <div className="kp-board kte-board" aria-live="polite">
        <div className="kp-board-top">
          {boardName(0)}
          <div className="kp-board-score" data-testid="kte-games" title="Games">{hud.games[0]} : {hud.games[1]}</div>
          {boardName(1)}
        </div>
        <div className="kte-points-row"><span className="kte-points" data-testid="kte-points">{hud.points[0]} · {hud.points[1]}{hud.fault && <small className="kte-fault"> · 2º saque</small>}</span></div>
      </div>}
      {playing && hud?.intro && <div className="kf-vs" aria-hidden="true">
        <div className="kf-vs-side" style={{ ['--kf-c' as string]: CHARS[chars[0]].color }}><FighterCard char={chars[0]} w={150} h={190} /><b>{CHARS[chars[0]].name}</b></div>
        <div className="kf-vs-mid"><strong>VS</strong><small>{stageName}</small></div>
        <div className="kf-vs-side" style={{ ['--kf-c' as string]: CHARS[chars[1]].color }}><FighterCard char={chars[1]} w={150} h={190} mirror /><b>{CHARS[chars[1]].name}</b></div>
      </div>}
      {playing && <p className="kf-rotate">📱 Girá el celular para ver la cancha más grande</p>}
      <div className="kf-shouts" aria-live="assertive">
        {shouts.map(s => <div key={s.id} className={`kf-shout kf-shout--${s.kind}`} role="status">{s.text}{s.sub && <small>{s.sub}</small>}</div>)}
      </div>
      {(screen === 'ladder' || screen === 'champion') && <div className="kf-select kv-world" role="dialog" aria-labelledby="kf-title">
        {screen === 'champion' && <Fireworks />}
        <h2 id="kf-title" className={screen === 'champion' ? 'end-banner end-banner--win' : undefined}>{screen === 'champion' ? '🏆 ¡CAMPEÓN DEL MUNDO!' : 'MUNDIAL DE KOMBAT TENIS'}</h2>
        <WorldBracket cup={cup} round={round} reveal={reveal} width={Math.max(300, Math.min(1180, vp.w - 24))} height={Math.max(250, Math.min(620, vp.h - (narrow ? 200 : 215)))} />
        {screen === 'champion' && cup.champion
          ? <p className="kf-zone">{many ? <>¡<b>{who(cup.champion)} · {CHARS[cup.champion].name}</b> ganó el mundial!</> : <>Ganaste octavos, cuartos, semifinal y la final con <b>{CHARS[cup.champion].name}</b>.</>}</p>
          : cupOut ? <p className="kf-zone" data-testid="kte-ladder-next">{many ? 'Quedaron todos afuera' : 'Quedaste afuera'}. Campeón: <b>{cup.champion ? CHARS[cup.champion].name : ''}</b></p>
          : <p className="kf-zone" data-testid="kte-ladder-next"><b>{ROUNDS[round]}</b> · <b>{cupName(chars[0])}</b> vs <b>{cupName(chars[1])}</b> · {STAGES.find(s => s.id === cup.stages[round])!.name}</p>}
        <div className="kf-actions">
          {screen === 'ladder' && !cupOut
            ? <><button type="button" className="kf-secondary" onClick={() => setScreen(cupFresh ? 'select' : 'menu')}>{cupFresh ? '‹ Volver' : 'Abandonar'}</button>
              <button type="button" onClick={() => setScreen('howto')} autoFocus>¡A jugar! ▶</button></>
            : <button type="button" onClick={() => { setRound(0); setReveal(0); setCupOut(false); setScreen('menu'); }} autoFocus>VOLVER A JUGAR</button>}
        </div>
      </div>}
      {screen === 'vs' && <div className="kf-select kf-versus" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `linear-gradient(90deg, ${CHARS[p1].color}38, #0000 38%, #0000 62%, ${CHARS[p2].color}38), radial-gradient(ellipse at 50% 50%, #0000 30%, #000000c0 100%), url(${spaceBg})`, backgroundSize: 'auto, auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title" className="sr-only">{CHARS[p1].name} contra {CHARS[p2].name}</h2>
        <div className="kf-versus-row">
          {([0, 1] as const).map(side => { const id = side === 0 ? p1 : p2, h = narrow ? Math.min(250, vp.h * 0.36, (vp.w - 50) / 2 / 0.76) : Math.min(560, vp.h * 0.62); return <div key={side} className={`kf-versus-side kf-versus-side--${side + 1}`} style={{ ['--kf-c' as string]: CHARS[id].color }}>
            <small>{label(side)}</small>
            <FighterCard char={id} w={Math.round(h * 0.76)} h={Math.round(h)} mirror={side === 1} />
            <b data-testid={`kte-vs-${side + 1}`}>{CHARS[id].name}</b>
            <StatBars char={id} right={side === 1} />
          </div>; })}
          <div className="kf-versus-mid" aria-hidden="true"><strong>VS</strong></div>
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { setPick(1); setCursor(CHAR_IDS.indexOf(p2)); setScreen('select'); }}>‹ Volver</button>
          <button type="button" onClick={() => setScreen('stage')} autoFocus>Elegir el estadio ▶</button>
        </div>
      </div>}
      {selecting && <div className="kf-select" role="dialog" aria-labelledby="kf-title" style={{ backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 55%, #00000080 100%), url(${spaceBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#03020c' }}>
        <h2 id="kf-title">{world ? `MUNDIAL: ELEGÍ LOS JUGADORES (HASTA ${MAX_CUP_PLAYERS})` : two ? `JUGADOR ${pick + 1}: ELEGÍ TU LUCHADOR` : pick === 0 ? 'ELEGÍ TU JUGADOR' : 'ELEGÍ AL RIVAL'}</h2>
        <div className="kf-select-row">
          <div className={`kf-pick kf-pick--1${pick === 0 ? ' kf-pick--active' : ''}`} style={{ ['--kf-c' as string]: CHARS[pick === 0 ? shown : p1].color }}>
            <FighterCard char={pick === 0 ? shown : p1} w={cardW} h={cardH} />
            <b data-testid="kte-pick-1">{CHARS[pick === 0 ? shown : p1].name}</b>
            <small>{world ? (players.includes(shown) ? `JUGADOR ${players.indexOf(shown) + 1}` : players.length < MAX_CUP_PLAYERS ? `JUGADOR ${players.length + 1}` : `YA SON ${MAX_CUP_PLAYERS}`) : label(0)}</small>
            <StatBars char={pick === 0 ? shown : p1} />
          </div>
          <div className="kf-grid" role="group" aria-label={world ? 'Jugadores del mundial' : pick === 0 ? 'Tu jugador' : 'Rival'} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {CHAR_IDS.map((id, i) => {
              const sel1 = pick === 0 ? cursor === i : id === p1, sel2 = pick === 1 && cursor === i, jn = world ? players.indexOf(id) + 1 : 0;
              return <button key={id} type="button" className={`kf-cell${sel1 ? ' kf-cell--1' : ''}${sel2 ? ' kf-cell--2' : ''}`} aria-label={CHARS[id].name} aria-pressed={cursor === i}
                onClick={() => { if (cursor === i) chooseChar(i); else { setCursor(i); playKfName(id); if (pick === 0) setP1(id); else setP2(id); } }}
                onDoubleClick={() => chooseChar(i)}>
                <Portrait char={id} size={cell} square />
                {world ? jn > 0 && <i className="kf-tag kf-tag--1" data-testid={`kte-player-${jn}`}>J{jn}</i> : <>{sel1 && <i className="kf-tag kf-tag--1">1</i>}{sel2 && <i className="kf-tag kf-tag--2">{two ? '2' : 'CPU'}</i>}</>}
              </button>;
            })}
          </div>
          {world ? <CupPlayers players={players} w={cardW} h={cardH} /> : <div className={`kf-pick kf-pick--2${pick === 1 ? ' kf-pick--active' : ''}`} style={{ ['--kf-c' as string]: CHARS[pick === 1 ? CHAR_IDS[cursor] : p2].color }}>
            {pick === 1 ? <FighterCard char={CHAR_IDS[cursor]} w={cardW} h={cardH} mirror /> : <div className="kf-pick-empty" style={{ width: cardW, height: cardH }}>?</div>}
            <b data-testid="kte-pick-2">{pick === 1 ? CHARS[CHAR_IDS[cursor]].name : '—'}</b>
            <small>{label(1)}</small>
            {pick === 1 && <StatBars char={CHAR_IDS[cursor]} right />}
          </div>}
        </div>
        <div className="kf-actions">
          <button type="button" className="kf-secondary" onClick={() => { if (pick === 1) { setPick(0); setCursor(CHAR_IDS.indexOf(p1)); } else setScreen('menu'); }}>‹ Volver</button>
          {pick === 1 && <button type="button" className="kf-secondary" onClick={() => chooseChar(CHAR_IDS.indexOf(CHAR_IDS.filter(c => c !== p1)[Math.floor(Math.random() * 15)]))}>🎲 Al azar</button>}
          {world
            ? <><button type="button" className="kf-secondary" data-testid="kte-toggle-player" disabled={!players.includes(CHAR_IDS[cursor]) && players.length >= MAX_CUP_PLAYERS} onClick={() => chooseChar(cursor)}>{players.includes(CHAR_IDS[cursor]) ? `Sacar a ${CHARS[CHAR_IDS[cursor]].name}` : `Agregar a ${CHARS[CHAR_IDS[cursor]].name}`}</button>
              <button type="button" data-testid="kte-start-cup" onClick={startCup}>{players.length > 1 ? `Empezar el mundial (${players.length} jugadores) ▶` : 'Empezar el mundial ▶'}</button></>
            : <button type="button" onClick={() => chooseChar(cursor)}>Elegir {CHARS[CHAR_IDS[cursor]].name} ▶</button>}
        </div>
        <p className="kf-hint">{world ? 'Flechas para moverte · ENTER agrega o saca al luchador · cada uno juega sus partidos contra la máquina (y entre ustedes desde cuartos)' : 'Flechas para moverte · ENTER para elegir · o tocá la cara (dos veces para elegir)'}</p>
      </div>}
      {screen !== 'playing' && !selecting && screen !== 'vs' && screen !== 'ladder' && screen !== 'champion' && <div className={`runner-overlay kf-overlay${screen === 'menu' ? ' kf-menu-wall' : ''}`} role="dialog" aria-labelledby="kf-title" style={screen === 'menu' ? { backgroundImage: `radial-gradient(ellipse at 50% 45%, #0000 40%, #000000b3 100%), url(${menuBg})`, backgroundSize: 'auto, cover', backgroundPosition: 'center', backgroundColor: '#1a0503' } : undefined}>
        <div>
          {screen === 'menu' && <>
            <h2 id="kf-title" className="kf-logo">KOMBAT<br /><span>TENIS</span></h2>
            <img className="kp-menu-ball" src={menuBall} alt="" aria-hidden="true" width={86} height={86} />
            <p>Tenis uno contra uno con los luchadores de Kombat Penales, raquetas gigantes y una pelota enorme. Cargá la fuerza con la barra espaciadora: de una pelota lenta y alta a un cohete de fuego.</p>
            <div className="kf-modes">
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('cpu'); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }} autoFocus>Amistoso</button>
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('world'); setRound(0); setReveal(0); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>Mundial</button>
              <button type="button" onClick={() => { playKfSelectVoice(); setMode('two'); setPick(0); setCursor(CHAR_IDS.indexOf(p1)); setScreen('select'); }}>2 Jugadores</button>
            </div>
          </>}
          {screen === 'stage' && <>
            <h2 id="kf-title" className="kf-title-mk">ELEGÍ EL ESTADIO</h2>
            <div className="kf-stagegrid" role="group" aria-label="Estadio">
              {STAGES.map(s => <button key={s.id} type="button" className={stage === s.id ? 'kf-chosen' : ''} aria-pressed={stage === s.id} onClick={() => { if (stage === s.id) setScreen('howto'); else setStage(s.id); }}>
                <StageThumb stage={s.id} w={180} h={84} /><b>{s.name}</b>
              </button>)}
            </div>
            {!two && <div className="kf-diff" role="group" aria-label="Dificultad">{DIFFICULTY.map((d, i) => <button key={d.name} type="button" className={difficulty === i ? 'kf-chosen' : ''} aria-pressed={difficulty === i} onClick={() => setDifficulty(i)}>{d.name}</button>)}</div>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('vs')}>‹ Volver</button>
              <button type="button" onClick={() => setScreen('howto')}>Siguiente ▶</button>
            </div>
          </>}
          {screen === 'howto' && <>
            <h2 id="kf-title" className="kf-title-mk">CONTROLES</h2>
            <p className="kf-note">{CHARS[chars[0]].name} vs {CHARS[chars[1]].name} · {STAGES.find(s => s.id === curStage)!.name}</p>
            <div className="kf-howto">{howto()}</div>
            <p className="kf-note">Puntos de tenis (15, 30, 40, iguales y ventaja). Gana el primero que gana {GAMES_TO_WIN} games. Si la pelota pica afuera, en tu cancha o va a la red, el punto es del otro.</p>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen(world ? 'ladder' : 'stage')}>‹ Volver</button>
              <button type="button" onClick={() => begin(world ? round : 0)} autoFocus>¡A jugar!</button>
            </div>
          </>}
          {screen === 'paused' && <>
            <h2 id="kf-title">Pausa</h2>
            <div className="kf-howto">{howto()}</div>
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Abandonar</button>
              <button type="button" onClick={() => setScreen('playing')} autoFocus>Seguir</button>
            </div>
          </>}
          {screen === 'result' && result && <>
            {two ? <h2 id="kf-title" className="end-banner end-banner--win">¡GANÓ {winnerName}!</h2> : <EndBanner win={result.winner === 0} id="kf-title" />}
            <p className="kf-final" data-testid="kte-final">{CHARS[chars[0]].name} <b>{result.games[0]} - {result.games[1]}</b> {CHARS[chars[1]].name}</p>
            {two && <p>Ganó <b>{label(result.winner)}</b>.</p>}
            {world && <p>{worldLine}</p>}
            <div className="kf-actions">
              <button type="button" className="kf-secondary" onClick={() => setScreen('menu')}>Menú</button>
              {world
                ? <button type="button" onClick={continueCup} autoFocus>Ver el cuadro ▶</button>
                : <button type="button" onClick={() => begin(round)} autoFocus>Revancha</button>}
            </div>
          </>}
        </div>
      </div>}
    </div>
    {screen === 'playing' && <GamePad className="kf-pad" action={{ hold: hold('hit'), label: 'Pegar' }} actionLabel="🎾" dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('up'), aria: 'Arriba' }, down: { hold: hold('down'), aria: 'Abajo' } }} />}
  </section>;
}
