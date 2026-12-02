// Kombat Football (clon de Kombat Basket): el desarrollo del partido en el tiempo (sin dibujo ni React).
// La cancha entera, con un arco arriba (adonde ataca la persona) y otro abajo (el suyo, detrás de la cámara). Es un
// partido continuo de dos tiempos de 3 minutos, por jugadas: el que tiene la pelota ataca (5 contra 5 y los arqueros)
// con 30 segundos para patear; si hace gol, saca del medio el otro; si se la atajan o se va afuera, el otro saca del
// arco; si le roban la pelota, la bloquean o se le acaba el tiempo, el otro equipo ataca enseguida hacia el otro arco
// desde ahí. Los goles valen 2 (cerca) o 3 (lejos). Si terminan empatados: gol de oro.
// Los compañeros se mueven buscando la pelota y la piden cuando están solos; los pases a los que están solos van por
// arriba y el rival puede saltar para cortarlos. Cuando ataca la máquina, la persona maneja a un defensor (ESPACIO
// cambia, las flechas lo mueven, doble ESPACIO salta). Devuelve eventos para el sonido y los carteles.
import { type CharId, type StageId } from './kombat';
import {
  AI, BALL_R, aiPressTime, ballAt, bankAllowed, barPosition, currentShooter, gradeOf, newBar, newGame, planShot, reanchorBar, standings, BAR_SPEED, pointsOf,
  type Bar, type Difficulty, type Game, type Grade, type Points, type ShotPath, type ShotPlan, type SpotId, type V3,
} from './kombatBasket';
import { SIZE } from './kombat';
import {
  BLOCK_R, DEFAULT_TACTIC, FIELD_HW, FULL, F_SPOTS, FIG, KEEPER_Z, FORMATIONS, JUMP_H, JUMP_LEN, KICKOFF_MATES, START_SPOT, STYLES, ballAtPathT, blockAlong, blockAt, buildFutbolShot, footRelease, futbolOutcome, isOpen, jumpLift, laneCover,
  loc, loftHeight, mateBest, mateRoles, mirrorShot, mover, moveTo, passLaneDist, passTarget, pickDefense, pointsFor, rowFor, spotAt, stepMover, stepSpot, fwd,
  type Dir, type FSpot, type KeeperPlan, type Mover, type Outcome, type PassDir, type Tactic,
} from './kombatFutbol';
import { newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';
export { JUMP_LEN };
type Spot = FSpot;

export const SHOOT_DUR = 0.82; // lo que dura el movimiento del remate (toma carrera, echa la pierna atrás y patea)
export const RELEASE_AT = 0.66 * SHOOT_DUR; // cuándo el pie le pega a la pelota
export const JUMP_AT = 0.36 * SHOOT_DUR; // cuándo planta el pie de apoyo (el ruido de la zapatilla)
export interface FlowOpts { difficulty: Difficulty; fast: boolean; quickDeaths: boolean; replay: boolean }
export type FlowPhase = 'intro' | 'kickoff' | 'restart' | 'choose' | 'shot' | 'celebrate' | 'lost' | 'halftime' | 'punish' | 'replay' | 'execution' | 'end';
export interface FlowShot {
  shooter: number; spot: Spot; dir: Dir; points: Points; signed: number; error: number; grade: Grade; plan: ShotPlan; path: ShotPath; release: V3;
  outcome: Outcome; keeper: KeeperPlan; // (el resultado según la franja de la barra y lo que hace el arquero)
  t: number; recorded: boolean; contacts: number;
}
export type RestartKind = 'kickoff' | 'goalkick' | 'throwin' | 'turnover';
export type FlowEvent =
  | { type: 'turn'; shooter: number; sudden: boolean; round: number; kind: RestartKind } | { type: 'move' } | { type: 'jump' } | { type: 'release' }
  | { type: 'contact'; contact: 'rim' | 'board' | 'net' | 'floor'; power: number }
  | { type: 'score'; made: boolean; grade: Grade; outcome: Outcome; points: Points; shooter: number }
  | { type: 'aim' } | { type: 'fire' } | { type: 'deathStart'; death: PenDeathType } | { type: 'burn' } | { type: 'scream' } | { type: 'boom'; death: PenDeathType }
  | { type: 'replay' } | { type: 'finale'; loser: number; winner: number } | { type: 'end' }
  | { type: 'pass'; loft: boolean } | { type: 'receive' } | { type: 'block' } | { type: 'lost'; reason: 'time' | 'steal' } | { type: 'defJump' } | { type: 'switch' } | { type: 'bump' }
  | { type: 'whistle' } | { type: 'half' } | { type: 'golden' } | { type: 'passBlock' };
type Next = { kind: RestartKind; who: number; at: { x: number; z: number } | null };
// El saque (de arco o lateral): la pelota sale por arriba desde el arquero o la línea del costado y cae en el que la recibe.
export interface RestartPass { from: { x: number; z: number }; t: number; dur: number }
export interface Flow {
  game: Game; stage: StageId; opts: FlowOpts; rand: () => number;
  time: number; phase: FlowPhase; phaseT: number;
  att: number; home: number; // quién ataca y quién ataca el arco de arriba (la persona; el otro ataca el de abajo)
  carrier: number; // el círculo del que tiene la pelota (adonde va)
  pos: { x: number; z: number }; from: { x: number; z: number }; moveT: number;
  camFrom: Spot; camTo: Spot; camT: number;
  bar: Bar | null; stopped: number | null;
  ai: { decideAt: number; pressAt: number | null } | null;
  shot: FlowShot | null; replayT: number;
  dm: PenMatch; deathSpeed: number; aim: { t: number; type: PenDeathType } | null;
  finale: { t: number; loser: number; winner: number; fired: boolean } | null;
  mates: Mover[]; defs: Mover[]; // los 4 compañeros del que tiene la pelota y los 5 defensores del rival
  roles: ('fwd' | 'back')[]; think: number[];
  tacs: Tactic[]; noise: number;
  pass: { from: { x: number; z: number }; to: number; t: number; dur: number; loft: boolean } | null;
  passes: number; clock: number;
  ctl: number; prevCtl: number; lastSpace: number;
  lost: { reason: 'time' | 'steal'; at: { x: number; z: number } | null } | null;
  stealTry: number[]; jumpTry: number[];
  half: 1 | 2; halfT: number; golden: boolean; firstKick: number; // el tiempo, lo que le queda, el gol de oro y quién sacó primero
  next: Next | null; restartKind: RestartKind; restartPass: RestartPass | null;
  events: FlowEvent[];
}
// Todo va un 50 % más lento que antes (los jugadores y la pelota): SLOW.
export const SLOW = 1.5, BALL_SPEED = 1 / SLOW;
export const PASS_KICK = 0.22; // (en el tiempo del pase, que corre a BALL_SPEED)
export const PASS_KICK_REAL = PASS_KICK * SLOW; // lo que tarda de verdad en salir la pelota del pie
const loftDur = (d: number) => Math.max(0.6, Math.min(1.5, 0.3 + d / 11));
const MOVE = (o: FlowOpts) => (o.fast ? 0.32 : 0.5) * SLOW;
const RUN = (o: FlowOpts) => (o.fast ? 11 : 7.5) / SLOW; // (metros por segundo cuando corren lejos)
export const CLOCK = () => 30; // los segundos de cada jugada para patear al arco
export const HALF_T = 180; // cada tiempo: 3 minutos
export const KICKOFF = (o: FlowOpts) => (o.fast ? 0.9 : 1.7);
const RESTART = (o: FlowOpts) => (o.fast ? 0.5 : 0.9);
const HALFTIME = (o: FlowOpts) => (o.fast ? 1.2 : 2.6);
const LOST_T = (o: FlowOpts) => (o.fast ? 0.7 : 1.2);
const DOUBLE = 0.32;
export const INTRO = (o: FlowOpts) => (o.fast ? 0.8 : 1.6);
const CELEBRATE = (o: FlowOpts) => (o.fast ? 0.6 : 1.3);
export const AIM_T = 0.32, SHOT_T = 0.3;

export function newFlow(stage: StageId, players: { char: CharId; human: boolean; tac?: Tactic }[], opts: FlowOpts, rand: () => number = Math.random): Flow {
  const game = newGame(players, 100000), first = F_SPOTS[START_SPOT]; // (no termina por cantidad de jugadas: por tiempo)
  const chars: [CharId, CharId] = [players[0].char, players[1]?.char ?? players[0].char];
  const dm = newPenalties(stage, chars, rand); dm.humans = [true, true];
  const home = Math.max(0, players.findIndex(p => p.human));
  return {
    game, stage, opts, rand, time: 0, phase: 'intro', phaseT: 0, att: home, home, carrier: START_SPOT,
    pos: { x: first.x, z: first.z }, from: { x: first.x, z: first.z }, moveT: 1, camFrom: first, camTo: first, camT: 1,
    bar: null, stopped: null, ai: null, shot: null, replayT: 0, dm, deathSpeed: 1, aim: null, finale: null,
    mates: [], defs: [], roles: [], think: [], noise: 0,
    tacs: players.map(p => p.tac ?? (p.human ? DEFAULT_TACTIC : { formation: FORMATIONS[Math.floor(rand() * FORMATIONS.length)].id, style: STYLES[Math.floor(rand() * STYLES.length)].id })),
    pass: null, passes: 0, clock: CLOCK(), ctl: -1, prevCtl: -1, lastSpace: -9, lost: null, stealTry: [], jumpTry: [],
    half: 1, halfT: HALF_T, golden: false, firstKick: home, next: null, restartKind: 'kickoff', restartPass: null, events: [],
  };
}
export const takeFlowEvents = (f: Flow) => { const e = f.events; f.events = []; return e; };
export const shooterOfFlow = (f: Flow) => currentShooter(f.game);
const other = (f: Flow, who: number) => (f.game.players.length > 1 ? 1 - who : who);
export const dirOf = (f: Flow, who: number): Dir => (f.game.players.length > 1 && who !== f.home ? 1 : 0);
export const atkDir = (f: Flow): Dir => dirOf(f, f.att);
export const isHumanTurn = (f: Flow) => !!f.game.players[f.att]?.human && f.game.phase !== 'done';
export const moving = (f: Flow) => f.moveT < 1;
export const spotNow = (f: Flow) => F_SPOTS[f.carrier];
// Se puede patear: le toca a una persona, ya llegó, la barra corre y está en el campo rival (o en la mitad).
export const inRange = (f: Flow) => rowFor(spotNow(f), atkDir(f)) <= 5;
export const canShoot = (f: Flow) => f.phase === 'choose' && isHumanTurn(f) && !moving(f) && !!f.bar && !f.pass && inRange(f);
export const occupied = (f: Flow): number[] => [...f.mates, ...f.defs].map(m => m.spot);
const skillOf = (f: Flow) => [0.35, 0.65, 0.9][f.opts.difficulty] ?? 0.65;
export const humanDefends = (f: Flow) => f.game.players.length > 1 && !f.game.players[f.att].human && !!f.game.players[other(f, f.att)]?.human;
const defChar = (f: Flow) => f.game.players[other(f, f.att)]?.char ?? f.game.players[f.att].char;
const defH = (f: Flow) => 2.3 * SIZE[defChar(f)] * FIG * 0.95;
const tacOf = (f: Flow, who: number) => f.tacs[who] ?? DEFAULT_TACTIC;
const defTac = (f: Flow) => (f.game.players.length > 1 ? tacOf(f, other(f, f.att)) : DEFAULT_TACTIC);
const atkTac = (f: Flow) => tacOf(f, f.att);
const ptsHere = (f: Flow) => pointsFor(spotNow(f), atkDir(f));
// ¿Hay alguien en ese círculo (o llegando)? self: no cuenta. carrier: también cuenta el que tiene la pelota.
export function blockedSpot(f: Flow, id: number, self: Mover | null = null, carrier = false): boolean {
  const s = F_SPOTS[id];
  if (carrier && (f.carrier === id || Math.hypot(f.pos.x - s.x, f.pos.z - s.z) < 0.75)) return true;
  return [...f.mates, ...f.defs].some(m => m !== self && ((m.spot === id && m.k >= 0.5) || Math.hypot(m.x - s.x, m.z - s.z) < 0.75));
}
// Los defensores (los de la máquina) se reacomodan con un poquito de demora. El que maneja la persona no se mueve solo.
function redefend(f: Flow) {
  const autos = f.defs.filter((_, i) => i !== f.ctl), fixed = f.ctl >= 0 && f.defs[f.ctl] ? [f.defs[f.ctl].spot] : [];
  const want = pickDefense(f.carrier, f.mates.map(m => m.spot), f.noise, skillOf(f), fixed, autos.length, defTac(f), atkDir(f));
  const free = [...want];
  for (const d of autos) { const i = free.indexOf(d.spot); if (i >= 0) free.splice(i, 1); }
  const wait = 0.1 + (1 - skillOf(f)) * 0.5;
  for (const d of autos) if (!want.includes(d.spot)) {
    const s0 = free.sort((a, b) => Math.hypot(F_SPOTS[a].x - d.x, F_SPOTS[a].z - d.z) - Math.hypot(F_SPOTS[b].x - d.x, F_SPOTS[b].z - d.z)).shift();
    if (s0 !== undefined) { const dist = Math.hypot(F_SPOTS[s0].x - d.x, F_SPOTS[s0].z - d.z); moveTo(d, s0, wait + f.rand() * 0.15, Math.max(MOVE(f.opts) * 1.3, dist / (RUN(f.opts) * 0.95))); }
  }
}
// ---- Los pases
export function passDir(f: Flow, d: PassDir): boolean { return passTo(f, passTarget(f.pos, f.mates, d)); }
export function passTo(f: Flow, mate: number): boolean {
  if (f.phase !== 'choose' || f.pass || moving(f) || mate < 0 || mate >= f.mates.length) return false;
  const m = f.mates[mate], d = Math.hypot(m.x - f.pos.x, m.z - f.pos.z), loft = true; // (todos los pases van por arriba y caen donde está el compañero)
  f.pass = { from: { ...f.pos }, to: mate, t: 0, dur: loftDur(d), loft }; f.passes++; f.stealTry = []; f.jumpTry = [];
  f.events.push({ type: 'pass', loft });
  return true;
}
// La pelota del pase en este momento (null: no hay pase o todavía no salió del pie). Por arriba sube y cae en sus pies.
export function passBallOf(f: Flow): V3 | null {
  const p = f.pass; if (!p || p.t < PASS_KICK) return null;
  const k = Math.min(1, (p.t - PASS_KICK) / p.dur), m = f.mates[p.to], dir = atkDir(f), a = footRelease(p.from, dir), b = footRelease(m, dir);
  const H = p.loft ? loftHeight(Math.hypot(b[0] - a[0], b[2] - a[2])) : 0;
  return [a[0] + (b[0] - a[0]) * k, BALL_R + Math.sin(Math.PI * k) * H, a[2] + (b[2] - a[2]) * k];
}
// La pelota del saque de arco o lateral (null: no hay).
export function restartBallOf(f: Flow): V3 | null {
  const r = f.restartPass; if (!r || f.phase !== 'restart') return null;
  const k = Math.min(1, r.t / r.dur), dir = atkDir(f), b = footRelease(F_SPOTS[f.carrier], dir), H = loftHeight(Math.hypot(b[0] - r.from.x, b[2] - r.from.z)) * 1.25;
  return [r.from.x + (b[0] - r.from.x) * k, BALL_R + 0.6 * (1 - k) + Math.sin(Math.PI * k) * H, r.from.z + (b[2] - r.from.z) * k];
}
// Los defensores cortan los pases: los de abajo si pasan cerca (de a uno por pase, con suerte); los de arriba, solo
// saltando a tiempo (la máquina salta si ve que llega; el de la persona, con doble ESPACIO).
function trySteal(f: Flow) {
  const b = passBallOf(f), p = f.pass; if (!b || !p) return;
  const k = (p.t - PASS_KICK) / p.dur; if (k > 0.93) return; // (ya llega al compañero)
  const h = defH(f), m = f.mates[p.to], sk = skillOf(f);
  for (let i = 0; i < f.defs.length; i++) {
    const d = f.defs[i], dist = Math.hypot(b[0] - d.x, b[2] - d.z);
    if (!p.loft) {
      if (b[1] > 0.55 || dist > 0.5 || f.stealTry.includes(i)) continue;
      f.stealTry.push(i);
      if (f.rand() < (i === f.ctl ? 0.9 : 0.3 + sk * 0.45)) { lose(f, 'steal', { x: d.x, z: d.z }); return; }
      continue;
    }
    // por arriba: la máquina decide si salta (una vez por pase) cuando la pelota viene hacia él y le pasa al alcance
    if (i !== f.ctl && !f.jumpTry.includes(i) && d.jumpAt === null && dist < 3.2) {
      const lane = passLaneDist(p.from, m, d);
      if (lane < 0.75) {
        const gx = m.x - p.from.x, gz = m.z - p.from.z, u = Math.max(0, Math.min(1, ((d.x - p.from.x) * gx + (d.z - p.from.z) * gz) / (gx * gx + gz * gz || 1)));
        if (u > k) {
          f.jumpTry.push(i);
          const hAt = BALL_R + Math.sin(Math.PI * u) * loftHeight(Math.hypot(gx, gz));
          if (hAt < h + JUMP_H + 0.25 && f.rand() < 0.25 + sk * 0.45) d.jumpAt = f.time + Math.max(0, (u - k) * p.dur - JUMP_LEN / 2);
        }
      }
    }
    if (dist < 0.75 && b[1] < h + jumpLift(d, f.time) + 0.25 && b[1] > 0.3) { f.events.push({ type: 'passBlock' }); lose(f, 'steal', { x: d.x, z: d.z }); return; }
  }
}
function finishPass(f: Flow) {
  const p = f.pass!, m = f.mates[p.to], old = f.carrier, ns = F_SPOTS[m.spot], at = { x: m.x, z: m.z }, still = m.k >= 1;
  f.pass = null;
  m.spot = old; m.x = m.fx = F_SPOTS[old].x; m.z = m.fz = F_SPOTS[old].z; m.k = 1; m.dur = 0; f.think[p.to] = f.time + 0.8;
  const was = ptsHere(f);
  f.carrier = ns.id;
  if (ptsHere(f) !== was && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[ptsHere(f)]);
  f.pos = still ? { x: ns.x, z: ns.z } : at; f.from = { ...f.pos }; f.moveT = still ? 1 : 0; f.camFrom = { ...f.camTo }; f.camTo = ns; f.camT = 0;
  f.events.push({ type: 'receive' });
  redefend(f);
}
// Va a ese círculo (sin mirar si es de al lado: para la máquina).
function goSpot(f: Flow, id: number) {
  const was = ptsHere(f); f.carrier = id;
  if (ptsHere(f) !== was && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[ptsHere(f)]);
  goTo(f, F_SPOTS[id]); redefend(f);
}
function goTo(f: Flow, s: Spot) {
  if (s.x === f.camTo.x && s.z === f.camTo.z) return;
  f.from = { ...f.pos }; f.moveT = 0; f.camFrom = { ...f.camTo, x: f.pos.x, z: f.pos.z }; f.camT = 0; f.camTo = s;
  f.events.push({ type: 'move' });
}
// El que tiene la pelota se mueve un círculo en esa dirección de la cancha (si hay un defensor, no pasa).
export function moveDir(f: Flow, d: PassDir): boolean {
  if (f.phase !== 'choose' || f.pass || moving(f)) return false;
  const id = stepSpot(f.carrier, d);
  if (id < 0) return false;
  if (blockedSpot(f, id)) { f.events.push({ type: 'bump' }); return false; }
  goSpot(f, id); return true;
}
// ---- La defensa de la persona (cuando ataca la máquina)
export function defSwitch(f: Flow) { if (f.ctl < 0) return; f.prevCtl = f.ctl; f.ctl = (f.ctl + 1) % f.defs.length; f.events.push({ type: 'switch' }); }
export function defJump(f: Flow): boolean {
  const d = f.defs[f.ctl]; if (!d || f.phase === 'intro') return false;
  if (d.jumpAt !== null && f.time - d.jumpAt < JUMP_LEN + 0.2) return false;
  d.jumpAt = f.time; f.events.push({ type: 'defJump' }); return true;
}
export function defSpace(f: Flow) {
  if (f.ctl < 0) return;
  if (f.time - f.lastSpace < DOUBLE) { f.ctl = f.prevCtl >= 0 ? f.prevCtl : f.ctl; f.lastSpace = -9; defJump(f); return; }
  f.lastSpace = f.time; defSwitch(f);
}
export function defMove(f: Flow, d: PassDir): boolean {
  const m = f.defs[f.ctl]; if (!m || (f.phase !== 'choose' && f.phase !== 'shot') || m.k < 1 || jumpLift(m, f.time) > 0) return false;
  const id = stepSpot(m.spot, d); if (id < 0 || blockedSpot(f, id, m, true)) return false;
  moveTo(m, id); f.events.push({ type: 'move' });
  if (f.phase === 'choose') redefend(f);
  return true;
}
// ---- Las jugadas
function record(f: Flow, shot: { points: Points; spot: number; error: number; grade: Grade; made: boolean }) {
  const g = f.game; g.players[f.att].shots.push({ ...shot, spot: shot.spot as SpotId, tie: f.golden });
  if (f.golden && shot.made) { g.winner = f.att; g.phase = 'done'; } // (gol de oro)
}
// Pierde la pelota: se acabó el tiempo o se la robaron. Cuenta como una jugada errada; el otro ataca desde ahí.
function lose(f: Flow, reason: 'time' | 'steal', at: { x: number; z: number } | null = null) {
  const near = at ?? (() => { const d = [...f.defs].sort((a, b) => Math.hypot(a.x - f.pos.x, a.z - f.pos.z) - Math.hypot(b.x - f.pos.x, b.z - f.pos.z))[0]; return d ? { x: d.x, z: d.z } : { ...f.pos }; })();
  f.pass = null; f.ai = null; f.lost = { reason, at }; f.phase = 'lost'; f.phaseT = 0;
  record(f, { points: ptsHere(f), spot: f.carrier, error: 1, grade: 'miss', made: false });
  f.next = { kind: 'turnover', who: other(f, f.att), at: near };
  f.events.push({ type: 'lost', reason });
}
const nearestSpot = (p: { x: number; z: number }, taken: Set<number>) => F_SPOTS.filter(s => !taken.has(s.id)).reduce((a, s) => (Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? s : a)).id;
// Empieza la jugada de who: con el saque del medio, el saque de arco o desde donde recuperó la pelota.
function startPossession(f: Flow, n: Next) {
  const who = n.who;
  f.shot = null; f.stopped = null; f.aim = null; f.replayT = 0; f.pass = null; f.passes = 0; f.lost = null; f.next = null;
  f.clock = CLOCK(); f.stealTry = []; f.jumpTry = []; f.noise = f.rand(); f.bar = null; f.ai = null;
  f.dm.death = null; f.dm.gore = { gibs: [], drops: [], stains: [] }; f.dm.sparks = []; f.dm.fragments = []; f.dm.screenBlood = []; f.dm.shake = 0; f.dm.flash = 0;
  const swap = who !== f.att; let receiver: { x: number; z: number } | null = null;
  f.att = who; f.game.turn = who; f.restartKind = n.kind; // (currentShooter: el que ataca)
  const p = f.game.players[who]; f.dm.chars = [p.char, p.char]; f.dm.humans = [p.human, p.human];
  const dir = atkDir(f);
  if (n.kind === 'kickoff' || f.mates.length === 0 || f.defs.length === 0) { // (sin equipos armados: como en el saque)
    f.carrier = START_SPOT; f.mates = KICKOFF_MATES.map(mover);
    f.defs = pickDefense(START_SPOT, KICKOFF_MATES, f.noise, skillOf(f), [], 5, defTac(f), dir).map(mover);
  } else {
    // los equipos cambian de papel: los que defendían ahora atacan (y al revés), cada uno desde donde está
    const oldAtk = [{ ...mover(f.carrier), x: f.pos.x, z: f.pos.z }, ...f.mates.map(m => ({ ...m }))], oldDef = f.defs.map(m => ({ ...m }));
    const atkTeam = swap ? oldDef : oldAtk, defTeam = swap ? oldAtk : oldDef;
    // el saque de arco: el arquero se la pasa (por arriba) a uno adelante de su propia área; el lateral: desde la línea del
    // costado, al más cercano; si la recuperó (robo o tiempo), sigue el que la tiene desde ahí
    const target = n.kind === 'goalkick' ? F_SPOTS[spotAt(dir === 0 ? 1 : 0, 1, (f.rand() - 0.5) * 10)] : (n.at ?? f.pos);
    const ci = atkTeam.reduce((bi, m, i) => (Math.hypot(m.x - target.x, m.z - target.z) < Math.hypot(atkTeam[bi].x - target.x, atkTeam[bi].z - target.z) ? i : bi), 0);
    f.carrier = n.kind === 'goalkick' ? (target as FSpot).id : nearestSpot(n.kind === 'throwin' ? { x: Math.sign(target.x || 1) * 6, z: target.z } : atkTeam[ci], new Set());
    receiver = atkTeam[ci];
    const taken = new Set([f.carrier]);
    const keep = (m: Mover): Mover => { const s = taken.has(m.spot) ? nearestSpot(m, taken) : m.spot; taken.add(s); const done = Math.hypot(m.x - F_SPOTS[s].x, m.z - F_SPOTS[s].z) < 0.05; return { ...mover(s), x: m.x, z: m.z, fx: m.x, fz: m.z, k: done ? 1 : 0, dur: MOVE(f.opts) }; };
    f.mates = atkTeam.filter((_, i) => i !== ci).slice(0, 4).map(keep);
    f.defs = defTeam.slice(0, 5).map(keep);
  }
  const cs = F_SPOTS[f.carrier];
  f.pos = { x: cs.x, z: cs.z }; f.from = { ...f.pos }; f.moveT = 1; f.camFrom = cs; f.camTo = cs; f.camT = 1;
  f.restartPass = null;
  if ((n.kind === 'goalkick' || n.kind === 'throwin') && receiver) {
    // el que la recibe va corriendo hasta su lugar mientras la pelota vuela hacia él
    f.from = { x: receiver.x, z: receiver.z }; f.pos = { ...f.from }; f.moveT = Math.hypot(receiver.x - cs.x, receiver.z - cs.z) < 0.1 ? 1 : 0;
    const own: Dir = dir === 0 ? 1 : 0, from = n.kind === 'goalkick' ? { x: 0, z: own === 0 ? KEEPER_Z : FULL - KEEPER_Z } : { x: Math.sign(n.at?.x || 1) * FIELD_HW, z: Math.max(4, Math.min(FULL - 4, n.at?.z ?? cs.z)) };
    f.restartPass = { from, t: 0, dur: Math.max(1.2, Math.min(2.2, Math.hypot(cs.x - from.x, cs.z - from.z) / 9)) * SLOW };
  }
  f.roles = mateRoles(atkTac(f)); f.think = f.mates.map(() => 0);
  // la persona que defiende maneja al defensor más cercano a la pelota
  f.ctl = humanDefends(f) ? f.defs.reduce((bi, d, i) => (Math.hypot(d.x - f.pos.x, d.z - f.pos.z) < Math.hypot(f.defs[bi].x - f.pos.x, f.defs[bi].z - f.pos.z) ? i : bi), 0) : -1;
  f.prevCtl = f.ctl; f.lastSpace = -9;
  f.phase = n.kind === 'kickoff' ? 'kickoff' : 'restart'; f.phaseT = 0;
  f.events.push({ type: 'turn', shooter: who, sudden: f.golden, round: 0, kind: n.kind });
}
// Arranca la jugada (el pitido en el saque): corre el reloj, aparece la barra y los compañeros corren a buscar espacio.
function playOn(f: Flow) {
  f.phase = 'choose'; f.phaseT = 0; f.clock = CLOCK();
  f.bar = newBar(f.time, ptsHere(f), -1);
  const st = atkTac(f).style, dir = atkDir(f), taken = new Set([f.carrier, ...f.defs.map(d => d.spot)]);
  f.mates.forEach((m, i) => {
    const to = mateBest(m.spot, f.pos, taken, f.defs, f.roles[i], st, f.rand, true, dir); taken.add(to);
    const d = Math.hypot(F_SPOTS[to].x - m.x, F_SPOTS[to].z - m.z);
    moveTo(m, to, 0.05 + f.rand() * 0.25, Math.max(MOVE(f.opts), d / RUN(f.opts)));
    f.think[i] = f.time + 1.5 + f.rand();
  });
  redefend(f);
  f.ai = f.game.players[f.att].human ? null : { decideAt: f.time + (f.opts.fast ? 0.5 : 0.9) + f.rand() * 0.4, pressAt: null };
  if (f.restartKind === 'kickoff') f.events.push({ type: 'whistle' });
}
// Los compañeros se mueven buscando la pelota.
function stepMates(f: Flow) {
  const st = atkTac(f).style, dir = atkDir(f); let moved = false;
  f.mates.forEach((m, i) => {
    if (m.k < 1 || f.time < f.think[i] || (f.pass && f.pass.to === i)) return;
    f.think[i] = f.time + (f.opts.fast ? 0.6 : 0.9) + f.rand() * (f.opts.fast ? 0.5 : 0.8);
    const taken = new Set([f.carrier, ...f.mates.filter(o => o !== m).map(o => o.spot), ...f.defs.map(d => d.spot)]);
    const to = mateBest(m.spot, f.pos, taken, f.defs, f.roles[i], st, f.rand, false, dir);
    if (to !== m.spot && !blockedSpot(f, to, m, true)) { moveTo(m, to, 0, MOVE(f.opts) * 1.15); moved = true; }
  });
  if (moved) redefend(f);
}
export const mateCalls = (f: Flow): boolean[] => f.mates.map(m => f.phase === 'choose' && !f.pass && m.k >= 1 && isOpen(m, f.pos, f.defs));
// Patea (para la pelotita en el instante t). Devuelve false si todavía no se puede.
export function shoot(f: Flow, t = f.time): boolean {
  if (f.phase !== 'choose' || !f.bar || moving(f) || f.pass || !inRange(f)) return false;
  const who = f.att, dir = atkDir(f);
  const at = Math.max(f.bar.t0, Math.min(t, f.time)), signed = barPosition(f.bar, at), error = Math.min(1, Math.abs(signed));
  const spot = spotNow(f), points = ptsHere(f), grade = gradeOf(points, error), local = { ...spot, ...loc(spot, dir) };
  const seed = f.game.players[who].shots.length * 7 + who * 3 + spot.id;
  const plan = planShot(points, signed, seed, bankAllowed(spot as never));
  f.stopped = signed;
  const outcome = futbolOutcome(grade, f.rand(), rowFor(spot, dir) >= 3);
  let fs = mirrorShot(buildFutbolShot(footRelease(local), local, grade, outcome, plan, seed), dir); // (armado como hacia el arco de arriba y dado vuelta)
  const h = defH(f), jumps = f.defs.map((d, i) => i !== f.ctl && laneCover(local, loc(d, dir)) > 0.2 && f.rand() < 0.1 + skillOf(f) * 0.25);
  const hit = blockAlong(fs.path, f.defs.map((d, i) => ({ x: d.x, z: d.z, h: jumps[i] ? h + JUMP_H * 0.9 : h + jumpLift(d, f.time + RELEASE_AT), r: jumps[i] ? 0.72 : BLOCK_R })));
  if (hit) {
    if (jumps[hit.idx]) f.defs[hit.idx].jumpAt = f.time + RELEASE_AT + hit.t - JUMP_LEN / 2;
    fs = blockAt(fs, hit.t, seed);
  }
  f.shot = { shooter: who, spot, dir, points, signed, error, grade, plan, path: fs.path, release: footRelease(spot, dir), outcome: fs.outcome, keeper: fs.keeper, t: 0, recorded: false, contacts: 0 };
  f.phase = 'shot'; f.phaseT = 0; f.ai = null;
  return true;
}
function liveBlock(f: Flow, s: FlowShot) {
  const d = f.defs[f.ctl]; if (!d || s.outcome === 'block' || s.recorded) return;
  const pt = s.t - RELEASE_AT, lift = jumpLift(d, f.time); if (pt <= 0.04 || pt >= s.path.resolveAt || lift < 0.05) return;
  const p = ballAtPathT(s.path, pt);
  if (Math.hypot(p[0] - d.x, p[2] - d.z) < 0.85 && p[1] < defH(f) + lift + 0.3) {
    const fs = blockAt({ outcome: s.outcome, keeper: s.keeper, path: s.path }, pt, s.shooter * 5 + s.spot.id);
    s.path = fs.path; s.outcome = 'block'; s.keeper = fs.keeper;
  }
}
export function ballOf(f: Flow, t = f.shot?.t ?? 0): V3 | null {
  const s = f.shot; if (!s || t < RELEASE_AT) return null;
  return ballAt(s.path, t - RELEASE_AT);
}
function stepShotEvents(f: Flow, s: FlowShot, prevT: number, t: number, live: boolean) {
  if (live && prevT < JUMP_AT && t >= JUMP_AT) f.events.push({ type: 'jump' });
  if (prevT < RELEASE_AT && t >= RELEASE_AT) f.events.push({ type: 'release' });
  const pt = t - RELEASE_AT, pp = prevT - RELEASE_AT;
  s.path.events.forEach((e, i) => {
    if (e.t > pp && e.t <= pt && e.type !== 'release') {
      const floors = s.path.events.slice(0, i).filter(x => x.type === 'floor').length;
      f.events.push({ type: 'contact', contact: e.type as 'rim' | 'board' | 'net' | 'floor', power: e.type === 'floor' ? Math.pow(0.55, floors) * 0.8 : 1 });
    }
  });
  if (live && !s.recorded && pt >= s.path.resolveAt) {
    s.recorded = true;
    const made = s.outcome === 'goal';
    if (s.outcome === 'block') f.events.push({ type: 'block' });
    record(f, { points: s.points, spot: s.spot.id, error: s.error, grade: s.grade, made });
    f.events.push({ type: 'score', made, grade: s.grade, outcome: s.outcome, points: s.points, shooter: s.shooter });
    // lo que sigue: gol → saca del medio el otro; atajada o afuera → saque de arco del otro; bloqueo → el otro desde el defensor
    const bt = s.path.events.find(e => e.type === 'board')?.t, bp = bt !== undefined ? ballAt(s.path, bt) : null;
    f.next = made ? { kind: 'kickoff', who: other(f, f.att), at: null }
      : s.outcome === 'block' && bp ? { kind: 'throwin', who: other(f, f.att), at: { x: ballAt(s.path, s.path.duration)[0], z: bp[2] } } // (salió por el costado: lateral)
      : { kind: 'goalkick', who: other(f, f.att), at: null };
  }
}
// Sigue el partido: o termina el tiempo (entretiempo, final o gol de oro), o arranca la jugada que toca.
function goOn(f: Flow) {
  if (f.game.phase === 'done') { beginFinale(f); return; }
  if (!f.golden && f.halfT <= 0) { endHalf(f); return; }
  startPossession(f, f.next ?? { kind: 'kickoff', who: other(f, f.att), at: null });
}
function endHalf(f: Flow) {
  if (f.half === 1) { f.phase = 'halftime'; f.phaseT = 0; f.shot = null; f.pass = null; f.bar = null; f.ai = null; f.events.push({ type: 'half' }); return; }
  const g = f.game, pts = g.players.map(pointsOf);
  if (g.players.length < 2 || pts[0] !== pts[1]) { g.winner = standings(g)[0]; g.phase = 'done'; beginFinale(f); return; }
  f.golden = true; f.events.push({ type: 'golden' }); // (empate: gol de oro)
  startPossession(f, { kind: 'kickoff', who: other(f, f.firstKick), at: null });
}
function beginFinale(f: Flow) {
  const st = standings(f.game), winner = f.game.winner ?? st[0], loser = st[st.length - 1] === winner ? st[0] : st[st.length - 1];
  if (f.game.phase !== 'done') { f.game.phase = 'done'; f.game.winner = winner; }
  f.phase = 'execution'; f.phaseT = 0; f.shot = null; f.aim = null; f.pass = null; f.bar = null;
  f.finale = { t: 0, loser, winner, fired: false };
  const lc = f.game.players[loser].char;
  f.dm.death = null; f.dm.gore = { gibs: [], drops: [], stains: [] }; f.dm.sparks = []; f.dm.fragments = []; f.dm.screenBlood = [];
  f.dm.chars = [lc, lc]; f.dm.humans = [f.game.players[loser].human, f.game.players[loser].human];
  const c = F_SPOTS[spotAt(0, 0)]; f.camFrom = { ...f.camTo }; f.camTo = c; f.camT = 0;
  f.events.push({ type: 'finale', loser, winner });
}
export function skipReplay(f: Flow) { if (f.phase === 'replay') goOn(f); }

export function stepFlow(f: Flow, dt: number) {
  f.time += dt; f.phaseT += dt;
  if (f.moveT < 1) f.moveT = Math.min(1, f.moveT + dt / MOVE(f.opts));
  if (f.camT < 1) f.camT = Math.min(1, f.camT + dt / (f.phase === 'execution' ? 0.8 : MOVE(f.opts)));
  for (const m of f.mates) stepMover(m, dt, MOVE(f.opts) * 1.1);
  f.defs.forEach((d, i) => { stepMover(d, dt, MOVE(f.opts) * (i === f.ctl ? 0.75 : 1.3)); if (d.jumpAt !== null && f.time - d.jumpAt > JUMP_LEN + 0.3) d.jumpAt = null; });
  if (f.pass && f.phase === 'choose') { f.pass.t += dt * BALL_SPEED; trySteal(f); if (f.pass && f.pass.t >= PASS_KICK + f.pass.dur) finishPass(f); }
  const e = f.moveT * f.moveT * (3 - 2 * f.moveT);
  f.pos = { x: f.from.x + (f.camTo.x - f.from.x) * e, z: f.from.z + (f.camTo.z - f.from.z) * e };
  // el reloj del tiempo corre mientras se juega
  if (!f.golden && (f.phase === 'choose' || f.phase === 'shot' || f.phase === 'lost' || f.phase === 'restart')) f.halfT = Math.max(0, f.halfT - dt);
  switch (f.phase) {
    case 'intro': if (f.phaseT >= INTRO(f.opts)) startPossession(f, { kind: 'kickoff', who: f.firstKick, at: null }); break;
    case 'kickoff': if (f.phaseT >= KICKOFF(f.opts)) playOn(f); break;
    case 'restart': {
      if (f.restartPass) f.restartPass.t += dt;
      if (f.phaseT >= Math.max(RESTART(f.opts), f.restartPass?.dur ?? 0) && !moving(f)) { if (f.restartPass) f.events.push({ type: 'receive' }); f.restartPass = null; playOn(f); }
      break;
    }
    case 'choose': {
      if (!f.golden && f.halfT <= 0 && !f.pass && !moving(f)) { endHalf(f); break; } // (se terminó el tiempo)
      if (f.phaseT > 0.05) { f.clock = Math.max(0, f.clock - dt); if (f.clock <= 0 && !f.pass && !moving(f) && !(f.ai && f.ai.pressAt !== null)) { lose(f, 'time'); break; } }
      stepMates(f);
      const hum = f.game.players[f.att].human;
      if (!f.ai && !hum) f.ai = { decideAt: f.time + 0.3, pressAt: null };
      if (f.ai && hum) f.ai = null;
      if (f.ai) aiAttack(f);
      if (f.ai && f.ai.pressAt !== null && f.time >= f.ai.pressAt && !moving(f) && !f.pass) { if (!shoot(f, f.ai.pressAt)) f.ai.pressAt = null; }
      break;
    }
    case 'shot': {
      const s = f.shot!; const prev = s.t; s.t += dt * BALL_SPEED; // (el remate, más lento)
      if (f.ctl >= 0) liveBlock(f, s);
      stepShotEvents(f, s, prev, s.t, true);
      if (s.recorded && s.t >= RELEASE_AT + s.path.resolveAt + (s.outcome !== 'goal' ? 0.9 : 0.25)) { f.phase = 'celebrate'; f.phaseT = 0; }
      break;
    }
    case 'celebrate': {
      const s = f.shot!; const prev = s.t; s.t += dt * BALL_SPEED; stepShotEvents(f, s, prev, s.t, false);
      if (f.phaseT >= CELEBRATE(f.opts)) {
        if (f.opts.replay && s.points === 3 && s.grade === 'clean' && f.game.phase !== 'done') { f.phase = 'replay'; f.phaseT = 0; f.replayT = 0; f.events.push({ type: 'replay' }); }
        else goOn(f);
      }
      break;
    }
    case 'lost': if (f.phaseT >= LOST_T(f.opts)) goOn(f); break;
    case 'halftime': if (f.phaseT >= HALFTIME(f.opts)) { f.half = 2; f.halfT = HALF_T; startPossession(f, { kind: 'kickoff', who: other(f, f.firstKick), at: null }); } break;
    case 'replay': {
      const s = f.shot!; f.replayT += dt * 0.35 * BALL_SPEED;
      if (f.replayT >= RELEASE_AT + (s.path.enterNet ?? s.path.resolveAt) + 0.7) goOn(f);
      break;
    }
    case 'execution': {
      const fl = f.finale!; fl.t += dt;
      if (fl.t >= (f.opts.fast ? 1.4 : 2.6)) { f.phase = 'end'; f.phaseT = 0; f.events.push({ type: 'end' }); }
      break;
    }
    case 'end': case 'punish': break;
  }
}
// La máquina ataca: avanza hacia el arco; pasa (por arriba) a los compañeros que piden la pelota más adelante; patea
// en el campo rival cuando tiene la línea libre cerca del arco, o antes de que se acabe el tiempo.
function aiAttack(f: Flow) {
  const ai = f.ai!; if (ai.pressAt !== null || f.time < ai.decideAt || f.pass || moving(f) || !f.bar) return;
  const here = spotNow(f), dir = atkDir(f), row = rowFor(here, dir), sk = skillOf(f), diff = f.opts.difficulty, st = atkTac(f).style;
  const think = (f.opts.fast ? 0.12 : 0.22) + (1 - sk) * 0.25 + f.rand() * 0.2;
  const cover = (p: { x: number; z: number }) => Math.max(0, ...f.defs.map(d => laneCover(loc(p, dir), loc(d, dir)))), mine = cover(f.pos);
  const press = () => { ai.pressAt = aiPressTime(f.bar!, f.time, ptsHere(f), diff, f.rand); };
  const hurry = f.clock < 3 + (1 - sk) * 2 || (CLOCK() - f.clock > 12 && row <= 4);
  if (row <= 5 && (hurry || row === 0 || (row === 1 && mine < 0.45) || (row === 2 && mine < 0.25 && f.rand() < 0.45 + AI[diff].p3 * 0.3))) { press(); return; }
  const calls = mateCalls(f), maxPasses = st === 'pos' ? 7 : st === 'off' ? 4 : 5;
  const rowOf = (m: Mover) => rowFor(F_SPOTS[m.spot], dir);
  const best = f.mates.map((m, i) => ({ i, row: rowOf(m), c: cover(m), open: calls[i] })).filter(c => c.open && (c.row < row || (st === 'pos' && c.row <= row && c.c < mine))).sort((a, b) => a.row - b.row || a.c - b.c)[0];
  const up = stepSpot(here.id, fwd(dir)), upFree = up >= 0 && !blockedSpot(f, up);
  if (best && f.passes < maxPasses && f.rand() < (upFree ? 0.4 : 0.8) + (st === 'pos' ? 0.15 : 0) + (row > 5 ? 0.2 : 0)) { passTo(f, best.i); ai.decideAt = f.time + PASS_KICK_REAL + 1.8 + think; return; }
  if (upFree) { goSpot(f, up); ai.decideAt = f.time + MOVE(f.opts) + think; return; }
  const sides = (['left', 'right'] as PassDir[]).map(d => stepSpot(here.id, d)).filter(id => id >= 0 && !blockedSpot(f, id));
  if (sides.length) {
    const open = sides.filter(id => { const u = stepSpot(id, fwd(dir)); return u >= 0 && !blockedSpot(f, u); });
    const pick = (open.length ? open : sides)[Math.floor(f.rand() * (open.length || sides.length))];
    goSpot(f, pick); ai.decideAt = f.time + MOVE(f.opts) + think; return;
  }
  // encerrado: la pasa a cualquiera que esté más adelante, o patea si puede
  const any = f.mates.map((m, i) => ({ i, row: rowOf(m) })).sort((a, b) => a.row - b.row)[0];
  if (any && any.row < row && f.passes < maxPasses + 2) { passTo(f, any.i); ai.decideAt = f.time + PASS_KICK_REAL + 1.8 + think; return; }
  if (row <= 5) press(); else ai.decideAt = f.time + 0.4;
}
export { AI };
