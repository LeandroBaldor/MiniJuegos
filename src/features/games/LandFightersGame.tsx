// Land of Fighters (en construcción), en 2D: menú con la estética de Land of Warriors y Land of Machines (Pelea,
// Multijugador y Mundial), elección de los luchadores como en Kombat Penales (a la izquierda el tuyo y a la derecha el otro),
// el escenario, la pelea (LandFightersFight.tsx) y el Mundial de 16 (LandFightersCupBoard.tsx).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Fireworks } from './Fireworks';
import { Controls, Fight, type FightResult, type FightSetup } from './LandFightersFight';
import { LandFightersTraining } from './LandFightersTrainingScreen';
import { CupBoard, CupPlayers } from './LandFightersCupBoard';
import { fitViewport, pixelRatio, useFitScreen } from './fitScreen';
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { POWER_TEXT } from './landFightersPowers';
import { POWERS, CHARACTERS, STAGES, characterOf, growOf, newFighter, noFighterInput, stepFighter, type CharacterId, type StageId } from './landFighters';
import { CUP_ROUNDS, MAX_CUP_PLAYERS, advanceCup, cupLevel, isHuman, newCup, nextHumanMatch, playerNo, setMatch, type FightersCup } from './landFightersCup';
import { ROUNDS } from './landFightersMatch';
import { BODIES, FACES } from './landFightersPics';
import { playLandButton, preloadLandSounds, setLandMenuMusic } from './landAudio';
import { playLofGameOver, playWinFanfare, preloadLofSounds, unlockSounds } from './sounds';
import octagonBg from './assets/fighters/octagono.webp';
import hangarBg from './assets/land-machines/fondos/fondo-13.webp';
import './landFighters.css';

type Mode = 'cpu' | 'two' | 'cup' | 'train';
type Screen = 'title' | 'controls' | 'select' | 'stage' | 'cup' | 'fight' | 'result' | 'champion' | 'training';
const LEVELS = [0.4, 1.15, 2]; // (fácil, normal y difícil para landFightersAi.ts)
const DIFFICULTY = ['Fácil', 'Normal', 'Difícil'], BACKDROP: Record<StageId, string> = { octagono: octagonBg, hangar: hangarBg };
const MENU_VOL = 1.1, COLS = 7, RANDOM = CHARACTERS.length; // (el último casillero elige uno al azar)
const nameOf = (id: CharacterId) => characterOf(id).name, indexOf = (id: CharacterId) => CHARACTERS.findIndex(c => c.id === id);

const REC_KEY = 'escritorio-personal-juegos:land-fighters';
export interface LofRecord { wins: number; losses: number; cups: number; train: number }
export function readLofRecord(): LofRecord {
  try { return { wins: 0, losses: 0, cups: 0, train: 0, ...(JSON.parse(localStorage.getItem(REC_KEY) ?? '{}') as Partial<LofRecord>) }; } catch { return { wins: 0, losses: 0, cups: 0, train: 0 }; }
}
function saveRecord(f: (r: LofRecord) => LofRecord) { try { localStorage.setItem(REC_KEY, JSON.stringify(f(readLofRecord()))); } catch { /* sin almacenamiento */ } }

// El luchador en grande, en guardia; cada tanto tira una piña o una patada. Mientras se carga se ve el dibujo quieto.
function Big({ id, flip = false }: { id: CharacterId; flip?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState<CharacterId | null>(null);
  useEffect(() => {
    let frame = 0, gone = false; const wait = window.setTimeout(() => { // (si se pasa rápido por los luchadores, no los carga a todos)
      void import('./landFightersView').then(async ({ loadPuppet, drawShadow }) => {
        const puppet = await loadPuppet(id), c = ref.current, ctx = c?.getContext('2d'); if (gone || !c || !ctx) return;
        const f = newFighter(id), k = pixelRatio(2), foe = { id, x: flip ? -9 : 9, y: 9 }; f.face = flip ? -1 : 1; let last = performance.now(), time = 0, left = 0, next = 0.9, n = 0;
        const loop = (now: number) => {
          frame = requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now; time += dt; left += dt;
          const i = noFighterInput(); if ((next -= dt) <= 0) { next = n % 3 === 0 ? 0.3 : 1.7; i[n++ % 3 === 2 ? 'kick' : 'punch'] = true; }
          while (left >= 1 / 120) { left -= 1 / 120; stepFighter(f, i, 1 / 120, foe); f.x = 0; i.punch = i.kick = false; }
          const w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
          const m = Math.min(h / 2.55, w / 2.1) / growOf(id) * (id === 'destroyer' ? 0.87 : 1); ctx.setTransform(m, 0, 0, -m, w * (flip ? 0.55 : 0.45), h * 0.93); ctx.imageSmoothingQuality = 'high'; ctx.clearRect(-9, -9, 18, 18);
          drawShadow(ctx, id, 0); puppet.draw(ctx, f, time, dt);
        };
        frame = requestAnimationFrame(loop); setReady(id);
      }).catch(() => {});
    }, 160);
    return () => { gone = true; clearTimeout(wait); cancelAnimationFrame(frame); };
  }, [id, flip]);
  return <div className="lof-big">{ready !== id && <img className={flip ? 'lof-flip' : ''} src={BODIES[id]} alt="" draggable={false} />}<canvas ref={ref} aria-hidden="true" data-ready={ready === id || undefined} style={{ opacity: ready === id ? 1 : 0 }} /></div>;
}
const pct = (v: number, lo: number, hi: number) => Math.round(35 + 62 * Math.max(0, Math.min(1, (v - lo) / (hi - lo))));
function Stats({ id }: { id: CharacterId }) {
  const c = characterOf(id);
  return <div className="lof-stats">{([['FUERZA', pct(c.power, 0.65, 1.66)], ['VELOCIDAD', pct(c.speed, 0.9, 1.12)], ['ALCANCE', pct(c.reach[0] + c.reach[1], 2.1, 2.84)]] as const).map(([n, v]) => <div key={n} aria-label={`${n} ${v}`}><span>{n}</span><i><b style={{ width: `${v}%` }} /></i><em>{v}</em></div>)}</div>;
}
// El fondo de la portada: los 20 luchadores, la mitad de cada lado, enfrentados.
const CROWD: CharacterId[][][] = [
  [['inferno', 'frank', 'mantis'], ['ranger', 'tony', 'spider'], ['dragon', 'red', 'karate', 'champ']],
  [['ninja', 'cyborg', 'verde'], ['mutante', 'duro', 'f11'], ['thor', 'destroyer', 'dracula', 'shark']],
];
function Crowd() {
  return <div className="lof-crowd" aria-hidden="true">{CROWD.map((rows, s) => <div key={s} className={`lof-crowd-side lof-crowd-side--${s}`}>
    {rows.map((row, r) => <div key={r} className={`lof-crowd-row lof-crowd-row--${r}${row.length === 4 ? ' lof-crowd-row--four' : ''}`}>{row.map((id, n) => <img key={id} src={BODIES[id]} alt="" draggable={false} className={s ? 'lof-flip' : ''} style={{ animationDelay: `${-((n + r * 3 + s * 5) * 0.41) % 2.6}s` }} />)}</div>)}
  </div>)}</div>;
}

export function LandOfFighters() {
  const [screen, setScreen] = useState<Screen>('title'), [mode, setMode] = useState<Mode>('cpu');
  const [pick, setPick] = useState<0 | 1>(0), [cursor, setCursor] = useState(0), [p1, setP1] = useState<CharacterId>('red'), [p2, setP2] = useState<CharacterId>('f11');
  const [difficulty, setDifficulty] = useState(1), [stage, setStage] = useState<StageId>('octagono');
  const [players, setPlayers] = useState<CharacterId[]>([]), [cup, setCup] = useState<FightersCup>(() => newCup(['red'])), [round, setRound] = useState(0), [reveal, setReveal] = useState(0), [cupOut, setCupOut] = useState(false);
  const [setup, setSetup] = useState<FightSetup | null>(null), [result, setResult] = useState<FightResult | null>(null), [record, setRecord] = useState(readLofRecord);
  const cupMatch = useRef<{ index: number; flipped: boolean } | null>(null), menuRef = useRef<HTMLDivElement>(null);
  const fighting = screen === 'fight' || screen === 'training', fit = useFitScreen({ grips: fighting && !setup?.two });
  const [vp, setVp] = useState(fitViewport);
  useEffect(() => { const on = () => setVp(fitViewport()); on(); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, [fighting]);
  const world = mode === 'cup', two = mode === 'two', train = mode === 'train', [bout, setBout] = useState(0), next = world ? nextHumanMatch(cup, round) : null;
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);

  // La música del menú de Land of Warriors, solo en los menús: la pelea tiene la suya, en LandFightersFight.tsx (los navegadores la dejan sonar después del primer toque).
  const inFight = fighting || screen === 'result';
  useEffect(() => { preloadLandSounds(); preloadLofSounds(); return () => { setLandMenuMusic(false); }; }, []);
  useEffect(() => {
    const update = () => { setLandMenuMusic(!inFight && !document.hidden, MENU_VOL); };
    update(); const id = window.setInterval(update, 1500);
    window.addEventListener('pointerdown', update); window.addEventListener('keydown', update); document.addEventListener('visibilitychange', update);
    return () => { clearInterval(id); window.removeEventListener('pointerdown', update); window.removeEventListener('keydown', update); document.removeEventListener('visibilitychange', update); };
  }, [inFight]);

  // ---------------------------------------------------------------- La selección
  const open = (m: Mode) => { unlockSounds(); setMode(m); setPick(0); setCursor(indexOf(p1)); if (m === 'cup') setPlayers([]); setScreen('select'); };
  const mark = useCallback((i: number) => { setCursor(i); if (i === RANDOM) return; if (pick === 0) setP1(CHARACTERS[i].id); else setP2(CHARACTERS[i].id); }, [pick]);
  const random = useCallback(() => { const list = CHARACTERS.map((_, i) => i).filter(i => i !== cursor && (pick === 0 || CHARACTERS[i].id !== p1) && !(world && players.includes(CHARACTERS[i].id))); mark(list[Math.floor(Math.random() * list.length)]); }, [cursor, pick, p1, world, players, mark]);
  const startTraining = useCallback(() => { unlockSounds(); setBout(n => n + 1); setScreen('training'); }, []);
  const choose = useCallback((i: number) => {
    if (i === RANDOM) { random(); return; }
    const id = CHARACTERS[i].id;
    if (train) { setP1(id); startTraining(); return; }
    if (world) { setPlayers(l => (l.includes(id) ? l.filter(c => c !== id) : l.length < MAX_CUP_PLAYERS ? [...l, id] : l)); return; }
    if (pick === 0) { setP1(id); const other = p2 === id ? CHARACTERS[(i + 1) % CHARACTERS.length].id : p2; setP2(other); setCursor(indexOf(other)); setPick(1); return; }
    if (id === p1) return; // (los dos no pueden usar el mismo: no se sabría quién es quién)
    setP2(id); setScreen('stage');
  }, [random, world, train, startTraining, pick, p1, p2]);
  const backFromSelect = useCallback(() => { if (pick === 1) { setPick(0); setCursor(indexOf(p1)); } else setScreen('title'); }, [pick, p1]);
  const startCup = useCallback(() => {
    const list = players.length ? players : [cursor === RANDOM ? p1 : CHARACTERS[cursor].id];
    setPlayers(list); setCup(newCup(list)); setRound(0); setReveal(0); setCupOut(false); setScreen('cup');
  }, [players, cursor, p1]);

  // ---------------------------------------------------------------- La pelea
  const many = world && cup.humans.length > 1;
  const begin = useCallback(() => {
    setResult(null);
    if (mode === 'cup') {
      const m = nextHumanMatch(cup, round); if (!m) return; cupMatch.current = { index: m.index, flipped: m.flipped };
      const label = (c: CharacterId) => (!isHuman(cup, c) ? 'MÁQUINA' : cup.humans.length > 1 ? `JUGADOR ${playerNo(cup, c)}` : 'VOS');
      setSetup({ n: Date.now(), ids: m.chars, two: m.humans[1], level: cupLevel(round), stage: cup.stages[round], title: `MUNDIAL · ${CUP_ROUNDS[round].toUpperCase()}`, labels: [label(m.chars[0]), label(m.chars[1])] });
    } else { cupMatch.current = null; setSetup({ n: Date.now(), ids: [p1, p2], two: mode === 'two', level: LEVELS[difficulty], stage, title: mode === 'two' ? 'MULTIJUGADOR' : `PELEA · ${DIFFICULTY[difficulty].toUpperCase()}`, labels: mode === 'two' ? ['JUGADOR 1', 'JUGADOR 2'] : ['VOS', 'MÁQUINA'] }); }
    setScreen('fight');
  }, [mode, cup, round, p1, p2, difficulty, stage]);
  const end = (r: FightResult) => {
    const both = setup?.two, cm = cupMatch.current;
    if (!both) { saveRecord(o => ({ ...o, wins: o.wins + (r.winner ? 0 : 1), losses: o.losses + (r.winner ? 1 : 0) })); setRecord(readLofRecord()); }
    if (cm) setCup(c => setMatch(c, round, cm.index, cm.flipped ? { score: [r.hp[1], r.hp[0]], winner: r.winner ? 0 : 1 } : { score: r.hp, winner: r.winner }));
    setResult(r); if (both || !r.winner) playWinFanfare(); else playLofGameOver(); setScreen('result');
  };
  const continueCup = () => {
    const a = advanceCup(cup, round); setCup(a.cup); setRound(a.round); setReveal(a.reveal); setCupOut(a.done === 'out');
    if (a.done === 'champion') { saveRecord(o => ({ ...o, cups: o.cups + 1 })); setRecord(readLofRecord()); playWinFanfare(); }
    setScreen(a.done === 'champion' ? 'champion' : 'cup');
  };
  const home = () => { setSetup(null); setResult(null); setRound(0); setReveal(0); setCupOut(false); setScreen('title'); };

  // ---------------------------------------------------------------- Teclado de los menús
  const cupFresh = round === 0 && cup.rounds[0].every(m => m.w === null);
  useEffect(() => {
    if (screen === 'fight' || screen === 'training' || screen === 'result' || screen === 'champion') return;
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.code, go = k === 'Enter' || k === 'NumpadEnter' || k === 'Space', back = k === 'Escape' || k === 'Backspace';
      const dx = k === 'ArrowRight' || k === 'KeyD' ? 1 : k === 'ArrowLeft' || k === 'KeyA' ? -1 : 0, dy = k === 'ArrowDown' || k === 'KeyS' ? 1 : k === 'ArrowUp' || k === 'KeyW' ? -1 : 0;
      const free = () => (document.activeElement as HTMLElement | null)?.blur(), onButton = !!(document.activeElement as HTMLElement | null)?.matches('a, button:not(.lof-cell)');
      if (screen === 'title') { if (!dy) return; e.preventDefault(); const list = [...(menuRef.current?.querySelectorAll('button') ?? [])], i = list.indexOf(document.activeElement as HTMLButtonElement); list[(i + dy + list.length) % list.length]?.focus(); return; }
      if (screen === 'controls') { if (back) setScreen('title'); return; }
      if (screen === 'select') {
        if (dx || dy) { e.preventDefault(); free(); const n = RANDOM + 1; const rows = Math.ceil(n / COLS), row = (Math.floor(cursor / COLS) + dy + rows) % rows; mark(dx ? (cursor + dx + n) % n : Math.min(RANDOM, row * COLS + (cursor % COLS))); playLandButton(); }
        else if (go && !onButton) { e.preventDefault(); if (!e.repeat) { playLandButton(); choose(cursor); } }
        else if (back) { e.preventDefault(); backFromSelect(); }
        return;
      }
      if (screen === 'stage') {
        if (dx) { e.preventDefault(); free(); const n = STAGES.length; setStage(s => STAGES[(STAGES.findIndex(v => v.id === s) + dx + n) % n].id); playLandButton(); }
        else if (dy && !two) { e.preventDefault(); free(); setDifficulty(d => Math.max(0, Math.min(2, d - dy))); playLandButton(); }
        else if (go && !onButton) { e.preventDefault(); begin(); } else if (back) { e.preventDefault(); setPick(1); setCursor(indexOf(p2)); setScreen('select'); }
        return;
      }
      if (screen === 'cup') { if (go && !onButton) { e.preventDefault(); if (cupOut) home(); else begin(); } else if (back && cupFresh) { e.preventDefault(); setScreen('select'); } }
    };
    window.addEventListener('keydown', down); return () => window.removeEventListener('keydown', down);
  });

  const bar = (title: string, onBack?: () => void) => <div className="lof-bar">
    {onBack ? <button type="button" className="runner-back lof-back" onClick={onBack}>‹ Volver</button> : <Link className="runner-back lof-back" to="/juegos">‹ Juegos</Link>}
    <h1 className="lof-logo">{title}</h1><span className="lof-wip">En construcción</span>
    <span className="lof-record">{record.wins + record.losses > 0 && <>Récord <b>{record.wins}G {record.losses}P</b></>}{record.cups > 0 && <> · 🏆 {record.cups}</>}</span>
  </div>;
  const shown = cursor === RANDOM ? null : CHARACTERS[cursor].id, left = pick === 0 ? shown : p1, right = pick === 1 ? shown : null;
  const who = (s: 0 | 1) => (two ? `JUGADOR ${s + 1}` : s === 0 ? 'VOS' : 'MÁQUINA');
  const box = (s: 0 | 1, id: CharacterId | null, tag: string) => <div className={`lof-pick lof-pick--${s + 1}${pick === s ? ' lof-pick--on' : ''}`} style={{ ['--lof-c' as string]: id ? characterOf(id).color : '#64748b' }}>
    <small>{tag}</small>{id ? <Big key={s} id={id} flip={s === 1} /> : <div className="lof-big lof-big--empty">{pick === s ? '🎲' : '?'}</div>}
    <b data-testid={`lof-pick-${s + 1}`}>{id ? nameOf(id) : pick === s ? 'Al azar' : '—'}</b><span className="lof-pick-text">{id ? characterOf(id).text : ''}</span>{id && <Stats id={id} />}
  </div>;
  const cupName = (c: CharacterId) => (isHuman(cup, c) ? (many ? `J${playerNo(cup, c)} · ${nameOf(c)}` : nameOf(c)) : `${nameOf(c)} (máquina)`);
  const resultLine = () => {
    if (!result || !setup) return ''; const w = setup.ids[result.winner], l = setup.ids[result.winner ? 0 : 1];
    return result.how === 'ko' ? `${nameOf(w)} noqueó a ${nameOf(l)} en el round ${result.round}` : result.how === 'golden' ? `${nameOf(w)} ganó en el round de oro` : `${nameOf(w)} ganó por energía después de ${ROUNDS} rounds`;
  };
  const cupLine = () => {
    if (!result || !setup || !world) return null; const w = setup.ids[result.winner], l = setup.ids[result.winner ? 0 : 1], to = round + 1 < CUP_ROUNDS.length ? CUP_ROUNDS[round + 1].toLowerCase() : null;
    if (setup.two || (many && !result.winner)) return `${cupName(w)} ${to ? `pasa a ${to}` : 'gana la final'}${setup.two ? `; ${cupName(l)} queda afuera` : ''}.`;
    return result.winner ? `${many ? `${cupName(l)} quedó afuera` : 'Quedaste afuera'} en ${CUP_ROUNDS[round].toLowerCase()}.` : to ? `Pasás a ${to}.` : '¡Ganaste la final!';
  };

  return <section className={`runner lof${fighting || screen === 'result' ? ' lof--fight' : ''}`} style={fit} aria-label="Land of Fighters" onClickCapture={e => { if ((e.target as Element).closest('button, a') && !fighting) playLandButton(); }}>
    {!fighting && <MenuPad screen={screen} />}
    {(screen === 'title' || screen === 'controls') && <>
      {bar('Land of Fighters')}
      <div className="lof-title" style={{ backgroundImage: `url(${octagonBg})` }}>
        <Crowd />
        {screen === 'title' ? <div className="lof-title-text">
          <h2 className="lof-metal">Land of Fighters</h2>
          <div className="lof-menu" ref={menuRef}>
            <button type="button" className="lof-go" data-testid="lof-mode-cpu" onClick={() => open('cpu')} autoFocus>🥊 Pelea<small>vos contra la máquina</small></button>
            <button type="button" className="lof-go" data-testid="lof-mode-two" onClick={() => open('two')}>👥 Multijugador<small>jugador contra jugador</small></button>
            <button type="button" className="lof-go" data-testid="lof-mode-cup" onClick={() => open('cup')}>🏆 Mundial<small>uno o varios contra la máquina</small></button>
            <button type="button" className="lof-ghost" onClick={() => setScreen('controls')}>Controles</button>
            <button type="button" className="lof-ghost" data-testid="lof-mode-test" onClick={() => { setMode('train'); startTraining(); }}>🥊 Entrenamiento</button>
          </div>
        </div> : <div className="lof-card" role="dialog" aria-label="Controles"><h2>Controles</h2><h3>Un jugador</h3><Controls two={false} /><h3>Dos jugadores</h3><Controls two />
          <p>Son {ROUNDS} rounds de 1 minuto. Agachado esquivás los golpes altos y podés pegar abajo; saltando esquivás los bajos. Dos veces piña: una directa y un gancho saltando, con el brazo de adelante. Dos veces patada: una normal y otra saltando con la otra pierna. Algunos tienen un golpe especial, que saca más energía: Tony, Karate Man, El Duro y los ninjas patean dando una vuelta entera hacia atrás; Mantis y Spider saltan y pegan con las dos piernas; y Red Destroyer, F11-800, Champ, Cyborg Heart, Evil Shark y Mutante X, después del gancho, bajan el brazo y mandan lejos al rival. Con la C sale el ataque especial de cada uno (tarda 15 segundos en recargarse: mirá la barra celeste); si el rival bloquea, saca mucho menos. Dos veces la flecha de atrás: un paso rápido para atrás. La guardia alta aguanta los golpes altos, pero no los bajos. Con 10% de energía quedás a un golpe del K.O.; si no hay K.O., gana el que tiene más energía. También se juega con joystick (uno para cada uno).</p>
          <h3>Los ataques especiales</h3><ul className="lof-powers">{CHARACTERS.map(c => <li key={c.id}><b>{c.name}</b> {POWER_TEXT[POWERS[c.id]]}</li>)}</ul>
          <button type="button" className="lof-go" onClick={() => setScreen('title')} autoFocus>Volver</button></div>}
      </div>
    </>}

    {screen === 'select' && <>
      {bar(train ? 'Entrenamiento: elegí tu luchador' : world ? `Mundial: elegí los jugadores (hasta ${MAX_CUP_PLAYERS})` : two ? `Jugador ${pick + 1}: elegí tu luchador` : pick === 0 ? 'Elegí tu luchador' : 'Elegí al rival', backFromSelect)}
      <div className={`lof-select lof-select--pick${pick + 1}${world ? ' lof-select--cup' : ''}${train ? ' lof-select--train' : ''}`} data-testid="lof-select">
        {box(0, left, world ? (left && players.includes(left) ? `JUGADOR ${players.indexOf(left) + 1}` : players.length < MAX_CUP_PLAYERS ? `¿JUGADOR ${players.length + 1}?` : 'COMPLETO') : who(0))}
        <div className="lof-middle">
          <div className="lof-grid" role="group" aria-label="Luchadores">
            {CHARACTERS.map((c, i) => {
              const one = world ? players.includes(c.id) : pick === 0 ? cursor === i : c.id === p1, other = !world && pick === 1 && cursor === i, taken = !world && pick === 1 && c.id === p1;
              return <button key={c.id} type="button" data-testid={`lof-card-${c.id}`} aria-label={`Elegir ${c.name}`} aria-pressed={cursor === i} disabled={taken} style={{ ['--lof-c' as string]: c.color }}
                className={`lof-cell${cursor === i ? ' lof-cell--cursor' : ''}${one ? ' lof-cell--1' : ''}${other ? ' lof-cell--2' : ''}`} onClick={() => { if (cursor === i && !train) choose(i); else mark(i); }}>
                <img src={FACES[c.id]} alt="" draggable={false} /><span className={c.id === 'frank' ? 'lof-cell-long' : undefined}>{c.name}</span>
                {world ? players.includes(c.id) && <i className="lof-tag" data-testid={`lof-player-${players.indexOf(c.id) + 1}`}>J{players.indexOf(c.id) + 1}</i> : <>{one && <i className="lof-tag">1</i>}{other && <i className="lof-tag lof-tag--2">{two ? '2' : 'CPU'}</i>}</>}
              </button>;
            })}
            <button type="button" className={`lof-cell lof-cell--random${cursor === RANDOM ? ' lof-cell--cursor' : ''}`} data-testid="lof-card-random" aria-label="Uno al azar" onClick={random}><em>🎲</em><span>Al azar</span></button>
          </div>
          <div className="lof-row">
            {world ? <>
              <button type="button" className="lof-ghost kf-secondary" data-testid="lof-toggle-player" disabled={!shown || (!players.includes(shown) && players.length >= MAX_CUP_PLAYERS)} onClick={() => choose(cursor)}>{shown ? `${players.includes(shown) ? 'Sacar' : 'Agregar'} a ${nameOf(shown)}` : 'Agregar'}</button>
              <button type="button" className="lof-go" data-pad-start data-testid="lof-start-cup" onClick={startCup}>{players.length > 1 ? `Empezar el mundial (${players.length} jugadores) ▶` : 'Empezar el mundial ▶'}</button>
            </> : train ? <button type="button" className="lof-go" data-pad-start data-testid="lof-start-training" disabled={!shown} onClick={() => choose(cursor)}>Iniciar entrenamiento ▶</button> : <button type="button" className="lof-go" data-pad-start data-testid="lof-choose" disabled={!shown || (pick === 1 && shown === p1)} onClick={() => choose(cursor)}>{shown ? `Elegir a ${nameOf(shown)} ▶` : 'Elegí uno'}</button>}
          </div>
          <p className="lof-tip">{train ? <><span className="lof-tip-keys">Flechas para moverte · ENTER para iniciar · o </span>tocá la cara de tu luchador</> : world ? <><span className="lof-tip-keys">Flechas para moverte · ENTER agrega o saca al luchador · </span>Cada uno juega sus peleas contra la máquina (y entre ustedes desde cuartos)</> : <><span className="lof-tip-keys">Flechas para moverte · ENTER para elegir · o </span>tocá la cara (dos veces para elegir)</>}</p>
        </div>
        {world ? <CupPlayers players={players} /> : train ? <div className="lof-train-info"><h2>📦 Rompé las cajas</h2>
          <p>Caen de arriba y se van apilando. Pegales con piñas, patadas o el ataque especial, que va siempre hacia adelante.</p>
          <ul><li><b>1 punto</b> por cada caja</li><li><b>{ROUNDS} rounds</b> de 1 minuto</li><li>Podés <b>saltar arriba</b> de las cajas</li></ul>
          <p className="lof-train-best">{record.train ? <>Tu récord: <b>{record.train}</b></> : 'Todavía no tenés récord'}</p></div> : box(1, right, who(1))}
      </div>
    </>}

    {screen === 'stage' && <>
      {bar('Elegí el escenario', () => { setPick(1); setCursor(indexOf(p2)); setScreen('select'); })}
      <div className="lof-versus" style={{ ['--a' as string]: characterOf(p1).color, ['--b' as string]: characterOf(p2).color }}>
        {([0, 1] as const).map(s => { const id = s ? p2 : p1; return <div key={s} className={`lof-versus-side lof-versus-side--${s + 1}`}><small>{who(s)}</small><img src={BODIES[id]} alt="" className={s ? 'lof-flip' : ''} draggable={false} /><h2 className="lof-logo" data-testid={`lof-vs-${s + 1}`}>{nameOf(id)}</h2></div>; })}
        <div className="lof-versus-mid">
          <strong aria-hidden="true">VS</strong>
          <div className="lof-stages" role="group" aria-label="Escenario">{STAGES.map(s => <button key={s.id} type="button" aria-pressed={s.id === stage} onClick={e => { e.currentTarget.blur(); setStage(s.id); }}><img src={BACKDROP[s.id]} alt="" draggable={false} /><b>{s.name}</b></button>)}</div>
          {!two && <div className="lof-chips" role="group" aria-label="Dificultad"><span>Dificultad</span>{DIFFICULTY.map((d, i) => <button key={d} type="button" aria-pressed={difficulty === i} onClick={e => { e.currentTarget.blur(); setDifficulty(i); }}>{d}</button>)}</div>}
          <Controls two={two} />
          <button type="button" className="lof-go" data-pad-start data-testid="lof-fight" onClick={begin}>¡A pelear! ▶</button>
        </div>
      </div>
    </>}

    {(screen === 'cup' || screen === 'champion') && <>
      {bar('Mundial', () => (cupFresh && screen === 'cup' ? setScreen('select') : home()))}
      <div className="lof-cup">
        {screen === 'champion' && <Fireworks />}
        {screen === 'champion' && <h2 className="lof-metal lof-metal--mid">¡Campeón del mundo!</h2>}
        <CupBoard cup={cup} round={round} reveal={reveal} width={Math.max(300, Math.min(1180, vp.w - 24))} height={Math.max(230, Math.min(620, vp.h - (screen === 'champion' ? 250 : 185)))} />
        <p className="lof-cup-line" data-testid="lof-cup-line">{screen === 'champion' && cup.champion ? <>🏆 <b>{many ? `Jugador ${playerNo(cup, cup.champion)} · ` : ''}{nameOf(cup.champion)}</b> ganó octavos, cuartos, semifinal y la final</>
          : cupOut ? <>{many ? 'Quedaron todos afuera' : 'Quedaste afuera'}. Campeón: <b>{cup.champion ? nameOf(cup.champion) : ''}</b></>
          : next && <><b>{CUP_ROUNDS[round]}</b> · <b>{cupName(next.chars[0])}</b> vs <b>{cupName(next.chars[1])}</b> · {STAGES.find(s => s.id === cup.stages[round])!.name}</>}</p>
        <div className="lof-row">{screen === 'cup' && !cupOut
          ? <><button type="button" className="lof-ghost kf-secondary" onClick={() => (cupFresh ? setScreen('select') : home())}>{cupFresh ? '‹ Volver' : 'Abandonar'}</button><button type="button" className="lof-go" data-pad-start data-testid="lof-cup-go" onClick={begin} autoFocus>¡A pelear! ▶</button></>
          : <><button type="button" className="lof-ghost kf-secondary" onClick={home}>Menú</button><button type="button" className="lof-go" data-pad-start data-testid="lof-cup-again" onClick={() => open('cup')} autoFocus>Otro mundial ▶</button></>}</div>
      </div>
    </>}

    {screen === 'training' && <LandFightersTraining key={bout} id={p1} best={record.train} onExit={home} onPick={() => open('train')} onAgain={startTraining} onPlayer={setP1}
      onScore={n => { saveRecord(o => ({ ...o, train: Math.max(o.train, n) })); setRecord(readLofRecord()); }} />}
    {screen === 'fight' && setup && <Fight key={setup.n} setup={setup} onEnd={end} onExit={home} />}

    {screen === 'result' && result && setup && <div className="lof-result" role="dialog" aria-label="Resultado" style={{ backgroundImage: `url(${BACKDROP[setup.stage]})`, ['--lof-c' as string]: characterOf(setup.ids[result.winner]).color }}>
      <div className="lof-card">
        <h2 className="lof-metal lof-metal--mid" data-testid="lof-result-title">{setup.two ? `¡Ganó ${nameOf(setup.ids[result.winner])}!` : many ? (result.winner ? `Perdió ${nameOf(setup.ids[0])}` : `¡Ganó ${nameOf(setup.ids[0])}!`) : result.winner ? 'Perdiste' : '¡Ganaste!'}</h2>
        <div className="lof-result-art">{([0, 1] as const).map(s => <figure key={s} className={result.winner === s ? 'won' : 'lost'}><img src={BODIES[setup.ids[s]]} alt="" className={s ? 'lof-flip' : ''} draggable={false} /><figcaption>{nameOf(setup.ids[s])}</figcaption></figure>)}</div>
        <p data-testid="lof-result-line">{resultLine()}</p>
        <table className="lof-table"><tbody>
          <tr><td><b>{result.hp[0]}%</b></td><th>ENERGÍA</th><td><b>{result.hp[1]}%</b></td></tr>
          <tr><td>{result.hits[0]}</td><th>GOLPES</th><td>{result.hits[1]}</td></tr>
        </tbody></table>
        {cupLine() && <p className="lof-cup-line">{cupLine()}</p>}
        <div className="lof-row">{world
          ? <button type="button" className="lof-go" data-pad-start data-testid="lof-see-cup" onClick={continueCup} autoFocus>Ver el cuadro ▶</button>
          : <><button type="button" className="lof-ghost kf-secondary" onClick={home}>Menú</button><button type="button" className="lof-ghost" onClick={() => open(mode)}>Elegir luchadores</button><button type="button" className="lof-go" data-pad-start data-testid="lof-rematch" onClick={begin} autoFocus>Revancha ▶</button></>}</div>
      </div>
    </div>}
  </section>;
}
// El joystick en los menús (en la pelea lo maneja LandFightersFight.tsx).
function MenuPad({ screen }: { screen: Screen }) { useJoystick(`menu-${screen}`, JOY.fighters); return null; }
