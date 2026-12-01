// Kombat Football (clon de Kombat Basket): el desarrollo del partido en el tiempo (sin dibujo ni React). Es el mismo de
// Kombat Basket; lo único distinto es que la pelota va al arco (buildShotPath de kombatFutbol.ts) en vez de al aro. Arma cada turno (elegir tipo y lugar,
// la barra, la máquina que aprieta), el lanzamiento (animación del luchador, trayectoria de la pelota), el resultado
// (gol y festejo, o el árbitro que dispara y la muerte), la repetición de los triples perfectos y la ejecución
// final del último con el ovni. Devuelve eventos para el sonido y los carteles.
import { SIZE, type CharId, type StageId } from './kombat';
import {
  AI, QUICK_DEATH_SPEED, deathTail, aiChooseShot, aiPressTime, ballAt, bankAllowed, barPosition, currentShooter, deathDone, gradeOf, newBar, newGame,
  nearestFree, pickDeath, planShot, reanchorBar, recordShot, spotBlocked, spotOf, standings, startDeath, stepDeath, BAR_SPEED,
  type Bar, type Difficulty, type Game, type Grade, type Points, type ShotPath, type ShotPlan, type Side, type Spot, type V3,
} from './kombatBasket';
import { buildFutbolShot, footRelease, futbolOutcome, type KeeperPlan, type Outcome } from './kombatFutbol';
import { FINAL_END_AT, FINAL_SHOT_AT, newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';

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
  | { type: 'replay' } | { type: 'finale'; loser: number; winner: number } | { type: 'end' };
export interface Flow {
  game: Game; stage: StageId; opts: FlowOpts; rand: () => number;
  time: number; phase: FlowPhase; phaseT: number;
  sel: { points: Points; side: Side }; // lo que eligió el que tira
  pos: { x: number; z: number }; from: { x: number; z: number }; moveT: number; // dónde está (y si está yendo a otro lugar)
  camFrom: Spot; camTo: Spot; camT: number;
  bar: Bar | null; stopped: number | null; // la barra y dónde quedó la pelotita
  ai: { decideAt: number; pressAt: number | null } | null;
  shot: FlowShot | null; replayT: number;
  dm: PenMatch; deathSpeed: number; // el contenedor de la muerte (la sangre y los huesos de Kombat Penales)
  aim: { t: number; type: PenDeathType } | null; // el árbitro apunta y dispara
  finale: { t: number; loser: number; winner: number; fired: boolean } | null;
  lastSide: (Side | null)[];
  events: FlowEvent[];
}
const MOVE = (o: FlowOpts) => (o.fast ? 0.32 : 0.55);
export const INTRO = (o: FlowOpts) => (o.fast ? 0.8 : 1.6);
const CELEBRATE = (o: FlowOpts) => (o.fast ? 0.45 : 1.0);
export const AIM_T = 0.32, SHOT_T = 0.3; // el árbitro apunta y después el disparo viaja

export function newFlow(stage: StageId, players: { char: CharId; human: boolean }[], opts: FlowOpts, rand: () => number = Math.random): Flow {
  const game = newGame(players), first = spotOf(2, 1);
  const chars: [CharId, CharId] = [players[0].char, players[1]?.char ?? players[0].char];
  const dm = newPenalties(stage, chars, rand); dm.humans = [true, true];
  return {
    game, stage, opts, rand, time: 0, phase: 'intro', phaseT: 0, sel: { points: 2, side: 1 },
    pos: { x: first.x, z: first.z }, from: { x: first.x, z: first.z }, moveT: 1, camFrom: first, camTo: first, camT: 1,
    bar: null, stopped: null, ai: null, shot: null, replayT: 0, dm, deathSpeed: 1, aim: null, finale: null,
    lastSide: players.map(() => null), events: [],
  };
}
export const takeFlowEvents = (f: Flow) => { const e = f.events; f.events = []; return e; };
export const shooterOfFlow = (f: Flow) => currentShooter(f.game);
export const isHumanTurn = (f: Flow) => { const s = currentShooter(f.game); return s !== null && f.game.players[s].human; };
export const moving = (f: Flow) => f.moveT < 1;
// Se puede lanzar: le toca a una persona, ya llegó a su lugar y la barra está corriendo.
export const canShoot = (f: Flow) => f.phase === 'choose' && isHumanTurn(f) && !moving(f) && !!f.bar;
export const spotNow = (f: Flow) => spotOf(f.sel.points, f.sel.side);

// Elige tipo o lugar (la persona, con los botones o el teclado; la máquina, cuando decide).
export function select(f: Flow, points: Points | null, side: Side | null) {
  if (f.phase !== 'choose') return;
  const np = points ?? f.sel.points; let ns = side ?? f.sel.side;
  const who = currentShooter(f.game);
  if (who !== null && spotBlocked(f.game, who, spotOf(np, ns).id)) {
    if (points !== null && side === null) { const alt = nearestFree(f.game, who, np, ns); if (alt.points !== np) return; ns = alt.side; } // cambió el tipo: al lado libre más cercano
    else return; // ese lugar ya tiene sus dos tiros: bloqueado
  }
  if (np === f.sel.points && ns === f.sel.side) return;
  if (np !== f.sel.points && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[np]); // la barra cambia de velocidad sin saltar
  f.sel = { points: np, side: ns };
  goTo(f, spotOf(np, ns));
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
  // si lo que había elegido ya tiene sus dos tiros, pasa al lugar libre más cercano
  if (spotBlocked(f.game, who, spotOf(f.sel.points, f.sel.side).id)) { const alt = nearestFree(f.game, who, f.sel.points, f.sel.side); f.sel = alt; goTo(f, spotOf(alt.points, alt.side)); }
  f.bar = newBar(f.time, f.sel.points, -1);
  f.ai = p.human ? null : { decideAt: f.time + (f.opts.fast ? 0.35 : 0.55) + f.rand() * 0.4, pressAt: null };
  f.events.push({ type: 'turn', shooter: who, sudden: f.game.phase === 'tiebreak', round: f.game.tie?.round ?? 0 });
}
// Para la pelotita en el instante t (el de la pulsación) y lanza. Devuelve false si todavía no se puede.
export function shoot(f: Flow, t = f.time): boolean {
  if (f.phase !== 'choose' || !f.bar || moving(f)) return false;
  const who = currentShooter(f.game); if (who === null) return false;
  const at = Math.max(f.bar.t0, Math.min(t, f.time)), signed = barPosition(f.bar, at), error = Math.min(1, Math.abs(signed));
  const spot = spotNow(f), points = spot.points, grade = gradeOf(points, error);
  if (spotBlocked(f.game, who, spot.id)) return false; // (por las dudas: un lugar con sus dos tiros no se puede usar)
  const seed = f.game.players[who].shots.length * 7 + who * 3 + spot.id;
  const plan = planShot(points, signed, seed, bankAllowed(spot)), release = footRelease(spot); // (patea la pelota que tiene en los pies)
  f.stopped = signed;
  const outcome = futbolOutcome(grade, f.rand()), fs = buildFutbolShot(release, spot, grade, outcome, plan, seed);
  f.shot = { shooter: who, spot, points, signed, error, grade, plan, path: fs.path, release, outcome, keeper: fs.keeper, t: 0, recorded: false, contacts: 0 };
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
    const made = s.outcome === 'goal'; // (gol solo si no la tapa el arquero ni se va afuera)
    recordShot(f.game, { points: s.points, spot: s.spot.id, error: s.error, grade: s.grade, made });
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
  const c = spotOf(2, 1); f.camFrom = { ...f.camTo }; f.camTo = c; f.camT = 0;
  f.events.push({ type: 'finale', loser, winner });
}
export function skipReplay(f: Flow) { if (f.phase === 'replay') nextAfterShot(f); }

// Avanza dt segundos. (dt sin recortar para la barra: es tiempo real.)
export function stepFlow(f: Flow, dt: number) {
  f.time += dt; f.phaseT += dt;
  if (f.moveT < 1) f.moveT = Math.min(1, f.moveT + dt / MOVE(f.opts));
  if (f.camT < 1) f.camT = Math.min(1, f.camT + dt / (f.phase === 'execution' ? 0.8 : MOVE(f.opts)));
  const e = f.moveT * f.moveT * (3 - 2 * f.moveT);
  f.pos = { x: f.from.x + (f.camTo.x - f.from.x) * e, z: f.from.z + (f.camTo.z - f.from.z) * e };
  switch (f.phase) {
    case 'intro': if (f.phaseT >= INTRO(f.opts)) startTurn(f); break;
    case 'choose': {
      const who = currentShooter(f.game);
      if (!f.ai && who !== null && !f.game.players[who].human) f.ai = { decideAt: f.time + 0.3, pressAt: null }; // (le toca a la máquina)
      if (f.ai && who !== null && f.game.players[who].human) f.ai = null;
      if (f.ai && who !== null) {
        if (f.ai.pressAt === null && f.time >= f.ai.decideAt) {
          const c = aiChooseShot(f.game, who, f.opts.difficulty, f.rand, f.lastSide[who]);
          select(f, c.points, c.side);
          const arrive = f.time + (moving(f) ? (1 - f.moveT) * MOVE(f.opts) : 0);
          f.ai.pressAt = aiPressTime(f.bar!, arrive, c.points, f.opts.difficulty, f.rand); // mira la barra y aprieta (con su error)
        }
        if (f.ai && f.ai.pressAt !== null && f.time >= f.ai.pressAt && !moving(f)) shoot(f, f.ai.pressAt);
      }
      break;
    }
    case 'shot': {
      const s = f.shot!; const prev = s.t; s.t += dt;
      stepShotEvents(f, s, prev, s.t, true);
      const end = RELEASE_AT + s.path.resolveAt + (s.outcome !== 'goal' ? 0.6 : 0.25); // (si la tapa, se ve al arquero con la pelota)
      if (s.recorded && s.t >= end) {
        if (s.outcome === 'goal') { f.phase = 'celebrate'; f.phaseT = 0; }
        else { f.phase = 'punish'; f.phaseT = 0; f.aim = { t: 0, type: pickDeath(f.dm.lastDeath, f.rand) }; f.deathSpeed = f.opts.quickDeaths || f.opts.fast ? QUICK_DEATH_SPEED : 1; f.events.push({ type: 'aim' }); }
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
    case 'punish': {
      const s = f.shot!; const prev = s.t; s.t += dt; stepShotEvents(f, s, prev, s.t, false);
      const a = f.aim!; const pa = a.t; a.t += dt;
      if (pa < AIM_T && a.t >= AIM_T) f.events.push({ type: 'fire' });
      if (pa < AIM_T + SHOT_T && a.t >= AIM_T + SHOT_T) {
        const who = s.shooter, char = f.game.players[who].char;
        startDeath(f.dm, 0, a.type, 2.3 * SIZE[char] * 160);
        f.events.push({ type: 'deathStart', death: a.type });
      }
      if (f.dm.death) for (const ev of stepDeath(f.dm, dt * f.deathSpeed)) f.events.push(ev === 'boom' ? { type: 'boom', death: f.dm.death.type } : { type: ev });
      if (f.dm.death && deathDone(f.dm, f.deathSpeed > 1 ? 0.55 : deathTail(f.dm.death.type))) nextAfterShot(f);
      break;
    }
    case 'execution': {
      const fl = f.finale!; fl.t += dt;
      if (!fl.fired && fl.t >= FINAL_SHOT_AT) {
        fl.fired = true; const char = f.game.players[fl.loser].char;
        startDeath(f.dm, 0, 'explosion', 2.3 * SIZE[char] * 160); f.events.push({ type: 'deathStart', death: 'explosion' });
      }
      if (f.dm.death) for (const ev of stepDeath(f.dm, dt)) f.events.push(ev === 'boom' ? { type: 'boom', death: f.dm.death.type } : { type: ev });
      if (fl.t >= FINAL_END_AT + 0.6) { f.phase = 'end'; f.phaseT = 0; f.events.push({ type: 'end' }); }
      break;
    }
    case 'end': break;
  }
}
export { AI };
