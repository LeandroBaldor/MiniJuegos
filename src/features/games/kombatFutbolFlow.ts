// Kombat Football (clon de Kombat Basket): el desarrollo del partido en el tiempo (sin dibujo ni React). Es el mismo de
// Kombat Basket, con lo de fútbol: los 12 lugares (5 en el área grande y 7 afuera), 4 contra 4 (el que patea y 3
// compañeros a los que les puede pasar la pelota; 3 defensores que bloquean y el arquero), la patada al arco con el
// arquero (buildFutbolShot de kombatFutbol.ts) y sin árbitro ni muertes. Arma cada turno (elegir tipo y lugar, la barra, la
// máquina que aprieta), el remate, el resultado (gol y festejo, o el lamento si la ataja o se va afuera), la repetición
// de los perfectos de 3 y el final (el ganador festeja). Devuelve eventos para el sonido y los carteles.
import { type CharId, type StageId } from './kombat';
import {
  AI, aiPressTime, ballAt, bankAllowed, barPosition, currentShooter, gradeOf, newBar, newGame, planShot, reanchorBar, recordShot, standings, BAR_SPEED,
  type Bar, type Difficulty, type Game, type Grade, type Points, type ShotPath, type ShotPlan, type SpotId, type V3,
} from './kombatBasket';
import { SIZE } from './kombat';
import {
  CENTER_SIDE, F_SPOTS, FIG, START_ROW, blockAlong, buildBlockedShot, buildFutbolShot, closestSide, fAiChooseShot, fSpotOf, footRelease, futbolOutcome, laneCover,
  mover, moveTo, passTarget, pickDefense, pickMates, stepMover, type FSpot, type KeeperPlan, type Mover, type Outcome, type PassDir,
} from './kombatFutbol';
import { newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';
type Side = number;
type Spot = FSpot;
const spotOf = fSpotOf;

export const SHOOT_DUR = 0.82; // lo que dura el movimiento del remate (toma carrera, echa la pierna atrás y patea)
export const RELEASE_AT = 0.66 * SHOOT_DUR; // cuándo el pie le pega a la pelota
export const JUMP_AT = 0.36 * SHOOT_DUR; // cuándo planta el pie de apoyo (el ruido de la zapatilla)
export interface FlowOpts { difficulty: Difficulty; fast: boolean; quickDeaths: boolean; replay: boolean }
export type FlowPhase = 'intro' | 'choose' | 'shot' | 'celebrate' | 'punish' | 'replay' | 'execution' | 'end';
export interface FlowShot {
  shooter: number; spot: Spot; points: Points; signed: number; error: number; grade: Grade; plan: ShotPlan; path: ShotPath; release: V3;
  outcome: Outcome; keeper: KeeperPlan; // (el resultado según la franja de la barra y lo que hace el arquero)
  t: number; recorded: boolean; contacts: number; // contacts: cuántos contactos ya sonaron
}
export type FlowEvent =
  | { type: 'turn'; shooter: number; sudden: boolean; round: number } | { type: 'move' } | { type: 'jump' } | { type: 'release' }
  | { type: 'contact'; contact: 'rim' | 'board' | 'net' | 'floor'; power: number }
  | { type: 'score'; made: boolean; grade: Grade; outcome: Outcome; points: Points; shooter: number }
  | { type: 'aim' } | { type: 'fire' } | { type: 'deathStart'; death: PenDeathType } | { type: 'burn' } | { type: 'scream' } | { type: 'boom'; death: PenDeathType }
  | { type: 'replay' } | { type: 'finale'; loser: number; winner: number } | { type: 'end' }
  | { type: 'pass' } | { type: 'receive' } | { type: 'block' };
export interface Flow {
  game: Game; stage: StageId; opts: FlowOpts; rand: () => number;
  time: number; phase: FlowPhase; phaseT: number;
  sel: { row: number; side: Side }; // dónde está el que patea (la fila: 0 el área … 3 la mitad de cancha)
  pos: { x: number; z: number }; from: { x: number; z: number }; moveT: number; // dónde está (y si está yendo a otro lugar)
  camFrom: Spot; camTo: Spot; camT: number;
  bar: Bar | null; stopped: number | null; // la barra y dónde quedó la pelotita
  ai: { decideAt: number; pressAt: number | null } | null;
  shot: FlowShot | null; replayT: number;
  dm: PenMatch; deathSpeed: number; // el contenedor de la muerte (la sangre y los huesos de Kombat Penales)
  aim: { t: number; type: PenDeathType } | null; // el árbitro apunta y dispara
  finale: { t: number; loser: number; winner: number; fired: boolean } | null;
  lastSide: (Side | null)[];
  mates: Mover[]; defs: Mover[]; // los 3 compañeros del que patea y los 3 defensores del rival (cada uno en un círculo)
  pass: { from: { x: number; z: number }; to: number; t: number; dur: number } | null; // un pase en camino (to: qué compañero)
  passes: number; // cuántos pases hizo en este turno (la máquina)
  events: FlowEvent[];
}
export const PASS_KICK = 0.22; // lo que tarda en patear el pase antes de que salga la pelota
const passDur = (d: number) => Math.max(0.35, Math.min(0.9, d / 11));
const MOVE = (o: FlowOpts) => (o.fast ? 0.32 : 0.55);
export const INTRO = (o: FlowOpts) => (o.fast ? 0.8 : 1.6);
const CELEBRATE = (o: FlowOpts) => (o.fast ? 0.45 : 1.0);
export const AIM_T = 0.32, SHOT_T = 0.3; // el árbitro apunta y después el disparo viaja

export function newFlow(stage: StageId, players: { char: CharId; human: boolean }[], opts: FlowOpts, rand: () => number = Math.random): Flow {
  const game = newGame(players), first = spotOf(START_ROW, CENTER_SIDE[START_ROW]);
  const chars: [CharId, CharId] = [players[0].char, players[1]?.char ?? players[0].char];
  const dm = newPenalties(stage, chars, rand); dm.humans = [true, true];
  return {
    game, stage, opts, rand, time: 0, phase: 'intro', phaseT: 0, sel: { row: START_ROW, side: CENTER_SIDE[START_ROW] },
    pos: { x: first.x, z: first.z }, from: { x: first.x, z: first.z }, moveT: 1, camFrom: first, camTo: first, camT: 1,
    bar: null, stopped: null, ai: null, shot: null, replayT: 0, dm, deathSpeed: 1, aim: null, finale: null,
    lastSide: players.map(() => null), mates: [], defs: [], pass: null, passes: 0, events: [],
  };
}
export const takeFlowEvents = (f: Flow) => { const e = f.events; f.events = []; return e; };
export const shooterOfFlow = (f: Flow) => currentShooter(f.game);
export const isHumanTurn = (f: Flow) => { const s = currentShooter(f.game); return s !== null && f.game.players[s].human; };
export const moving = (f: Flow) => f.moveT < 1;
// Se puede lanzar: le toca a una persona, ya llegó a su lugar y la barra está corriendo.
export const canShoot = (f: Flow) => f.phase === 'choose' && isHumanTurn(f) && !moving(f) && !!f.bar && !f.pass;
// Los círculos ocupados por los compañeros y los defensores (adonde va cada uno).
export const occupied = (f: Flow): number[] => [...f.mates, ...f.defs].map(m => m.spot);
const rivalOf = (f: Flow, who: number) => f.game.players[(who + 1) % f.game.players.length] ?? f.game.players[who];
const skillOf = (f: Flow) => [0.35, 0.65, 0.9][f.opts.difficulty] ?? 0.65;
// Los defensores se reacomodan para tapar las líneas (cuando el que tiene la pelota cambia de lugar o hay un pase).
function redefend(f: Flow, snap = false) {
  const want = pickDefense(spotNow(f).id, f.mates.map(m => m.spot), f.rand, skillOf(f));
  // (cada defensor va al lugar nuevo más cercano: así no se cruzan)
  const free = [...want];
  for (const d of f.defs) { const i = free.indexOf(d.spot); if (i >= 0) free.splice(i, 1); }
  for (const d of f.defs) if (!want.includes(d.spot)) { const s0 = free.sort((a, b) => Math.hypot(F_SPOTS[a].x - d.x, F_SPOTS[a].z - d.z) - Math.hypot(F_SPOTS[b].x - d.x, F_SPOTS[b].z - d.z)).shift(); if (s0 !== undefined) moveTo(d, s0); }
  if (snap) for (const d of f.defs) { d.x = F_SPOTS[d.spot].x; d.z = F_SPOTS[d.spot].z; d.k = 1; }
}
// Pasa la pelota al compañero de esa dirección (la persona: X + flecha; o tocando al compañero).
export function passDir(f: Flow, dir: PassDir): boolean { return passTo(f, passTarget(f.pos, f.mates, dir)); }
export function passTo(f: Flow, mate: number): boolean {
  if (f.phase !== 'choose' || f.pass || moving(f) || mate < 0 || mate >= f.mates.length || f.mates[mate].k < 1) return false;
  const m = f.mates[mate];
  f.pass = { from: { ...f.pos }, to: mate, t: 0, dur: passDur(Math.hypot(m.x - f.pos.x, m.z - f.pos.z)) }; f.passes++;
  f.events.push({ type: 'pass' });
  return true;
}
// La pelota del pase en este momento (null: no hay pase o todavía no salió del pie).
export function passBallOf(f: Flow): V3 | null {
  const p = f.pass; if (!p || p.t < PASS_KICK) return null;
  const k = Math.min(1, (p.t - PASS_KICK) / p.dur), m = f.mates[p.to], a = footRelease(p.from), b = footRelease(m);
  return [a[0] + (b[0] - a[0]) * k, 0.2 + Math.sin(Math.PI * k) * 0.25, a[2] + (b[2] - a[2]) * k];
}
function finishPass(f: Flow) {
  const p = f.pass!, m = f.mates[p.to], old = spotNow(f).id, ns = F_SPOTS[m.spot];
  f.pass = null;
  // el que recibe pasa a ser el que patea; el que pasó se queda en su círculo (como compañero)
  m.spot = old; m.x = m.fx = F_SPOTS[old].x; m.z = m.fz = F_SPOTS[old].z; m.k = 1;
  if (ns.points !== spotNow(f).points && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[ns.points]);
  f.sel = { row: ns.row, side: ns.side };
  f.pos = { x: ns.x, z: ns.z }; f.from = { ...f.pos }; f.moveT = 1; f.camFrom = { ...f.camTo, x: f.camTo.x, z: f.camTo.z } as Spot; f.camTo = ns; f.camT = 0;
  f.events.push({ type: 'receive' });
  redefend(f);
}
export const spotNow = (f: Flow) => spotOf(f.sel.row, f.sel.side);

// Elige fila o lugar (la persona, con los botones o el teclado; la máquina, cuando decide).
export function select(f: Flow, row: number | null, side: Side | null) {
  if (f.phase !== 'choose') return;
  const np = row ?? f.sel.row; let ns = side ?? (np !== f.sel.row ? closestSide(np, spotNow(f).x) : f.sel.side); // (al cambiar de fila: el lugar de enfrente)
  if (f.pass) return;
  const taken = occupied(f);
  if (taken.includes(spotOf(np, ns).id)) { // ocupado por un compañero o un defensor
    if (row !== null && side === null) { // cambió de fila: al libre más cercano de esa fila
      const x = spotNow(f).x, alt = F_SPOTS.filter(s => s.row === np && !taken.includes(s.id)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (!alt) return; ns = alt.side;
    } else return;
  }
  if (np === f.sel.row && ns === f.sel.side) return;
  const pts = spotOf(np, ns).points;
  if (pts !== spotNow(f).points && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[pts]); // la barra cambia de velocidad sin saltar
  f.sel = { row: np, side: ns };
  goTo(f, spotOf(np, ns));
  redefend(f);
}
function goTo(f: Flow, s: Spot) {
  if (s.x === f.camTo.x && s.z === f.camTo.z) return;
  f.from = { ...f.pos }; f.moveT = 0; f.camFrom = { ...f.camTo, x: f.pos.x, z: f.pos.z } as Spot; f.camT = 0; f.camTo = s;
  f.events.push({ type: 'move' });
}
// Arranca el turno del que sigue (la persona mantiene lo que había elegido la vez anterior).
function startTurn(f: Flow) {
  const who = currentShooter(f.game); if (who === null) return;
  f.phase = 'choose'; f.phaseT = 0; f.shot = null; f.stopped = null; f.aim = null; f.replayT = 0;
  f.dm.death = null; f.dm.gore = { gibs: [], drops: [], stains: [] }; f.dm.sparks = []; f.dm.fragments = []; f.dm.screenBlood = []; f.dm.shake = 0; f.dm.flash = 0;
  const p = f.game.players[who];
  f.dm.chars = [p.char, p.char]; f.dm.humans = [p.human, p.human];
  // los equipos: 3 compañeros repartidos en otros círculos y 3 defensores tapando líneas (aparecen ya parados)
  f.pass = null; f.passes = 0;
  f.sel = { row: START_ROW, side: CENTER_SIDE[START_ROW] }; f.camTo = spotNow(f); f.camT = 1; // (la jugada arranca en la mitad de la cancha)
  const me = spotNow(f).id;
  f.pos = { x: F_SPOTS[me].x, z: F_SPOTS[me].z }; f.from = { ...f.pos }; f.moveT = 1;
  f.mates = pickMates(me, f.rand).map(mover);
  f.defs = pickDefense(me, f.mates.map(m => m.spot), f.rand, skillOf(f)).map(mover);
  f.bar = newBar(f.time, spotNow(f).points, -1);
  f.ai = p.human ? null : { decideAt: f.time + (f.opts.fast ? 0.35 : 0.55) + f.rand() * 0.4, pressAt: null };
  f.events.push({ type: 'turn', shooter: who, sudden: f.game.phase === 'tiebreak', round: f.game.tie?.round ?? 0 });
}
// Para la pelotita en el instante t (el de la pulsación) y lanza. Devuelve false si todavía no se puede.
export function shoot(f: Flow, t = f.time): boolean {
  if (f.phase !== 'choose' || !f.bar || moving(f)) return false;
  const who = currentShooter(f.game); if (who === null) return false;
  const at = Math.max(f.bar.t0, Math.min(t, f.time)), signed = barPosition(f.bar, at), error = Math.min(1, Math.abs(signed));
  const spot = spotNow(f), points = spot.points, grade = gradeOf(points, error);
  if (f.pass) return false;
  const seed = f.game.players[who].shots.length * 7 + who * 3 + spot.id;
  const plan = planShot(points, signed, seed, bankAllowed(spot)), release = footRelease(spot); // (patea la pelota que tiene en los pies)
  f.stopped = signed;
  const outcome = futbolOutcome(grade, f.rand());
  let fs = buildFutbolShot(release, spot, grade, outcome, plan, seed);
  // los defensores bloquean: si la pelota les pega en el camino, la tapan (salvo que ya iba afuera)
  if (outcome !== 'out') {
    const h = 2.3 * SIZE[rivalOf(f, who).char] * FIG * 0.95, hit = blockAlong(fs.path, f.defs.map(d => ({ x: d.x, z: d.z, h })));
    if (hit) fs = buildBlockedShot(release, spot, hit, seed);
  }
  f.shot = { shooter: who, spot, points, signed, error, grade, plan, path: fs.path, release, outcome: fs.outcome, keeper: fs.keeper, t: 0, recorded: false, contacts: 0 };
  f.lastSide[who] = f.sel.side;
  f.phase = 'shot'; f.phaseT = 0; f.ai = null;
  return true;
}
// La pelota en este momento (null: todavía en las manos).
export function ballOf(f: Flow, t = f.shot?.t ?? 0): V3 | null {
  const s = f.shot; if (!s || t < RELEASE_AT) return null;
  return ballAt(s.path, t - RELEASE_AT);
}
const contactPower = (c: string) => (c === 'floor' ? 0.8 : 1);
// Avanza el contacto de la pelota (sonidos y anotación) hasta el momento t del tiro.
function stepShotEvents(f: Flow, s: FlowShot, prevT: number, t: number, live: boolean) {
  if (live && prevT < JUMP_AT && t >= JUMP_AT) f.events.push({ type: 'jump' }); // despega (las zapatillas)
  if (prevT < RELEASE_AT && t >= RELEASE_AT) f.events.push({ type: 'release' });
  const pt = t - RELEASE_AT, pp = prevT - RELEASE_AT;
  s.path.events.forEach((e, i) => {
    if (e.t > pp && e.t <= pt && e.type !== 'release') {
      const floors = s.path.events.slice(0, i).filter(x => x.type === 'floor').length;
      f.events.push({ type: 'contact', contact: e.type as 'rim' | 'board' | 'net' | 'floor', power: e.type === 'floor' ? Math.pow(0.55, floors) * contactPower(e.type) : 1 });
    }
  });
  if (live && !s.recorded && pt >= s.path.resolveAt) {
    s.recorded = true;
    const made = s.outcome === 'goal'; // (gol solo si no la tapa el arquero ni un defensor, ni se va afuera)
    if (s.outcome === 'block') f.events.push({ type: 'block' });
    recordShot(f.game, { points: s.points, spot: s.spot.id as SpotId, error: s.error, grade: s.grade, made });
    f.events.push({ type: 'score', made, grade: s.grade, outcome: s.outcome, points: s.points, shooter: s.shooter });
  }
}
function nextAfterShot(f: Flow) {
  if (f.game.phase === 'done') { beginFinale(f); return; }
  startTurn(f);
}
function beginFinale(f: Flow) {
  const st = standings(f.game), winner = f.game.winner ?? st[0], loser = st[st.length - 1] === winner ? st[0] : st[st.length - 1];
  f.phase = 'execution'; f.phaseT = 0; f.shot = null; f.aim = null;
  f.finale = { t: 0, loser, winner, fired: false };
  const lc = f.game.players[loser].char;
  f.dm.death = null; f.dm.gore = { gibs: [], drops: [], stains: [] }; f.dm.sparks = []; f.dm.fragments = []; f.dm.screenBlood = [];
  f.dm.chars = [lc, lc]; f.dm.humans = [f.game.players[loser].human, f.game.players[loser].human];
  const c = spotOf(0, CENTER_SIDE[0]); f.camFrom = { ...f.camTo }; f.camTo = c; f.camT = 0;
  f.events.push({ type: 'finale', loser, winner });
}
export function skipReplay(f: Flow) { if (f.phase === 'replay') nextAfterShot(f); }

// Avanza dt segundos. (dt sin recortar para la barra: es tiempo real.)
export function stepFlow(f: Flow, dt: number) {
  f.time += dt; f.phaseT += dt;
  if (f.moveT < 1) f.moveT = Math.min(1, f.moveT + dt / MOVE(f.opts));
  if (f.camT < 1) f.camT = Math.min(1, f.camT + dt / (f.phase === 'execution' ? 0.8 : MOVE(f.opts)));
  for (const m of [...f.mates, ...f.defs]) stepMover(m, dt, MOVE(f.opts) * 1.1);
  if (f.pass) { f.pass.t += dt; if (f.pass.t >= PASS_KICK + f.pass.dur) finishPass(f); }
  const e = f.moveT * f.moveT * (3 - 2 * f.moveT);
  f.pos = { x: f.from.x + (f.camTo.x - f.from.x) * e, z: f.from.z + (f.camTo.z - f.from.z) * e };
  switch (f.phase) {
    case 'intro': if (f.phaseT >= INTRO(f.opts)) startTurn(f); break;
    case 'choose': {
      const who = currentShooter(f.game);
      if (!f.ai && who !== null && !f.game.players[who].human) f.ai = { decideAt: f.time + 0.3, pressAt: null }; // (le toca a la máquina)
      if (f.ai && who !== null && f.game.players[who].human) f.ai = null;
      if (f.ai && who !== null) {
        if (f.ai.pressAt === null && f.time >= f.ai.decideAt && !f.pass && f.defs.every(d => d.k >= 1)) {
          // ¿le tapan la línea? Pasa a un compañero con la línea más libre (hasta dos pases), o se mueve a un círculo libre
          const cover = (p: { x: number; z: number }) => Math.max(0, ...f.defs.map(d => laneCover(p, d)));
          const mine = cover(f.pos), bestMate = f.mates.map((m, i) => ({ i, c: cover(m) })).sort((a, b) => a.c - b.c)[0];
          const wantPass = (mine > 0.25 && bestMate && bestMate.c < mine - 0.1 && f.rand() < 0.4 + skillOf(f) * 0.5) || (f.passes === 0 && f.rand() < 0.15); // (a veces pasa igual: juega con los compañeros)
          if (wantPass && f.passes < 2 && bestMate) { passTo(f, bestMate.i); f.ai.decideAt = f.time + PASS_KICK + 1.1; break; }
          const c = f.sel.row >= 2 || mine > 0.25 || f.rand() < 0.3 ? fAiChooseShot(f.game, who, f.opts.difficulty, f.rand, occupied(f), f.defs) : f.sel;
          select(f, c.row, c.side);
          const arrive = f.time + (moving(f) ? (1 - f.moveT) * MOVE(f.opts) : 0);
          f.ai.pressAt = aiPressTime(f.bar!, arrive, spotNow(f).points, f.opts.difficulty, f.rand); // mira la barra y aprieta (con su error)
        }
        if (f.ai && f.ai.pressAt !== null && f.time >= f.ai.pressAt && !moving(f) && !f.pass) shoot(f, f.ai.pressAt);
      }
      break;
    }
    case 'shot': {
      const s = f.shot!; const prev = s.t; s.t += dt;
      stepShotEvents(f, s, prev, s.t, true);
      const end = RELEASE_AT + s.path.resolveAt + (s.outcome !== 'goal' ? 0.6 : 0.25); // (si la tapa, se ve al arquero con la pelota)
      if (s.recorded && s.t >= end) {
        f.phase = 'celebrate'; f.phaseT = 0; // (gol: festeja; si la atajó o se fue afuera, se lamenta: sin árbitro ni muertes)
      }
      break;
    }
    case 'celebrate': {
      const s = f.shot!; const prev = s.t; s.t += dt; stepShotEvents(f, s, prev, s.t, false);
      if (f.phaseT >= CELEBRATE(f.opts)) {
        if (f.opts.replay && s.points === 3 && s.grade === 'clean') { f.phase = 'replay'; f.phaseT = 0; f.replayT = 0; f.events.push({ type: 'replay' }); }
        else nextAfterShot(f);
      }
      break;
    }
    case 'replay': {
      const s = f.shot!; f.replayT += dt * 0.35;
      if (f.replayT >= RELEASE_AT + (s.path.enterNet ?? s.path.resolveAt) + 0.7) nextAfterShot(f);
      break;
    }
    case 'execution': { // el final: el ganador festeja y el último se lamenta (sin el ovni)
      const fl = f.finale!; fl.t += dt;
      if (fl.t >= (f.opts.fast ? 1.4 : 2.6)) { f.phase = 'end'; f.phaseT = 0; f.events.push({ type: 'end' }); }
      break;
    }
    case 'end': break;
  }
}
export { AI };
