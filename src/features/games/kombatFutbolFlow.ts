// Kombat Football (clon de Kombat Basket): el desarrollo del partido en el tiempo (sin dibujo ni React). Es el mismo de
// Kombat Basket, con lo de fútbol: 29 círculos en 5 filas (la jugada arranca en la mitad de cancha y se avanza de a un
// círculo), 4 contra 4 (el que ataca y 3 compañeros a los que les puede pasar la pelota; 3 defensores y el arquero), un
// reloj de 15 segundos por jugada, la patada al arco con el arquero (buildFutbolShot de kombatFutbol.ts) y sin árbitro
// ni muertes. Los defensores marcan (se paran en el círculo de adelante del que tiene la pelota), tapan líneas, roban
// pases que les pasan cerca y a veces saltan para bloquear. Cuando ataca la máquina y defiende una persona, la persona
// maneja a un defensor (ESPACIO cambia de defensor, las flechas lo mueven y doble ESPACIO salta y bloquea).
// Devuelve eventos para el sonido y los carteles.
import { type CharId, type StageId } from './kombat';
import {
  AI, BALL_R, aiPressTime, ballAt, bankAllowed, barPosition, currentShooter, gradeOf, newBar, newGame, planShot, reanchorBar, recordShot, standings, BAR_SPEED,
  type Bar, type Difficulty, type Game, type Grade, type Points, type ShotPath, type ShotPlan, type SpotId, type V3,
} from './kombatBasket';
import { SIZE } from './kombat';
export { JUMP_LEN };
import {
  BLOCK_R, CENTER_SIDE, DEFAULT_TACTIC, F_SPOTS, FIG, FORMATIONS, JUMP_H, JUMP_LEN, KICKOFF_MATES, START_ROW, START_SPOT, STYLES, ballAtPathT, blockAlong, blockAt, buildFutbolShot, closestSide, fSpotOf, footRelease, futbolOutcome, isOpen, jumpLift, laneCover,
  mateBest, mateRoles, mover, moveTo, passTarget, pickDefense, stepMover, stepSpot, type FSpot, type KeeperPlan, type Mover, type Outcome, type PassDir, type Tactic,
} from './kombatFutbol';
import { newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';
type Side = number;
type Spot = FSpot;
const spotOf = fSpotOf;

export const SHOOT_DUR = 0.82; // lo que dura el movimiento del remate (toma carrera, echa la pierna atrás y patea)
export const RELEASE_AT = 0.66 * SHOOT_DUR; // cuándo el pie le pega a la pelota
export const JUMP_AT = 0.36 * SHOOT_DUR; // cuándo planta el pie de apoyo (el ruido de la zapatilla)
export interface FlowOpts { difficulty: Difficulty; fast: boolean; quickDeaths: boolean; replay: boolean }
export type FlowPhase = 'intro' | 'kickoff' | 'choose' | 'shot' | 'celebrate' | 'lost' | 'punish' | 'replay' | 'execution' | 'end';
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
  | { type: 'pass' } | { type: 'receive' } | { type: 'block' } | { type: 'lost'; reason: 'time' | 'steal' } | { type: 'defJump' } | { type: 'switch' } | { type: 'bump' } | { type: 'whistle' } | { type: 'call' };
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
  mates: Mover[]; defs: Mover[]; // los 4 compañeros del que tiene la pelota y los 5 defensores del rival (cada uno en un círculo)
  roles: ('fwd' | 'back')[]; think: number[]; // el rol de cada compañero y cuándo vuelve a pensar adónde ir
  tacs: Tactic[]; // la formación y el modo de cada participante
  noise: number; // (fijo en cada jugada: para que los defensores no titubeen)
  pass: { from: { x: number; z: number }; to: number; t: number; dur: number } | null; // un pase en camino (to: qué compañero)
  passes: number; // cuántos pases hizo en este turno (la máquina)
  clock: number; // los segundos que le quedan a la jugada
  ctl: number; prevCtl: number; lastSpace: number; // el defensor que maneja la persona (−1: ninguno) y el último ESPACIO (doble: salta)
  lost: { reason: 'time' | 'steal'; at: { x: number; z: number } | null } | null; // perdió la pelota (se le acabó el tiempo o se la robaron)
  stealTry: number[]; // los defensores que ya probaron robar el pase en camino
  events: FlowEvent[];
}
export const PASS_KICK = 0.22; // lo que tarda en patear el pase antes de que salga la pelota
const passDur = (d: number) => Math.max(0.35, Math.min(1.1, d / 12));
const MOVE = (o: FlowOpts) => (o.fast ? 0.32 : 0.5);
export const CLOCK = () => 30; // los segundos de cada jugada para patear al arco
export const KICKOFF = (o: FlowOpts) => (o.fast ? 0.9 : 1.7); // el saque del medio: todos en su lugar hasta el pitido
const LOST_T = (o: FlowOpts) => (o.fast ? 0.8 : 1.4);
const DOUBLE = 0.32; // dos ESPACIOS en este tiempo: salta
export const INTRO = (o: FlowOpts) => (o.fast ? 0.8 : 1.6);
const CELEBRATE = (o: FlowOpts) => (o.fast ? 0.45 : 1.0);
export const AIM_T = 0.32, SHOT_T = 0.3; // el árbitro apunta y después el disparo viaja

export function newFlow(stage: StageId, players: { char: CharId; human: boolean; tac?: Tactic }[], opts: FlowOpts, rand: () => number = Math.random): Flow {
  const game = newGame(players), first = spotOf(START_ROW, CENTER_SIDE[START_ROW]);
  const chars: [CharId, CharId] = [players[0].char, players[1]?.char ?? players[0].char];
  const dm = newPenalties(stage, chars, rand); dm.humans = [true, true];
  return {
    game, stage, opts, rand, time: 0, phase: 'intro', phaseT: 0, sel: { row: START_ROW, side: CENTER_SIDE[START_ROW] },
    pos: { x: first.x, z: first.z }, from: { x: first.x, z: first.z }, moveT: 1, camFrom: first, camTo: first, camT: 1,
    bar: null, stopped: null, ai: null, shot: null, replayT: 0, dm, deathSpeed: 1, aim: null, finale: null,
    lastSide: players.map(() => null), mates: [], defs: [], roles: [], think: [], noise: 0, pass: null,
    // (la máquina elige su formación y su modo al azar)
    tacs: players.map(p => p.tac ?? (p.human ? DEFAULT_TACTIC : { formation: FORMATIONS[Math.floor(rand() * FORMATIONS.length)].id, style: STYLES[Math.floor(rand() * STYLES.length)].id })), passes: 0, clock: CLOCK(), ctl: -1, prevCtl: -1, lastSpace: -9, lost: null, stealTry: [], events: [],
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
const rivalIdx = (f: Flow, who: number) => (who + 1) % f.game.players.length;
const rivalOf = (f: Flow, who: number) => f.game.players[rivalIdx(f, who)] ?? f.game.players[who];
const tacOf = (f: Flow, who: number) => f.tacs[who] ?? DEFAULT_TACTIC;
const defTac = (f: Flow) => { const who = currentShooter(f.game) ?? 0; return f.game.players.length > 1 ? tacOf(f, rivalIdx(f, who)) : DEFAULT_TACTIC; };
const atkTac = (f: Flow) => tacOf(f, currentShooter(f.game) ?? 0);
const skillOf = (f: Flow) => [0.35, 0.65, 0.9][f.opts.difficulty] ?? 0.65;
// Defiende una persona: ataca la máquina y el rival (el que defiende) es una persona.
export const humanDefends = (f: Flow) => { const s = currentShooter(f.game); return s !== null && !f.game.players[s].human && !!rivalOf(f, s)?.human && f.game.players.length > 1; };
const defH = (f: Flow) => { const who = currentShooter(f.game) ?? 0; return 2.3 * SIZE[rivalOf(f, who).char] * FIG * 0.95; };
// ¿Hay alguien en ese círculo (o llegando: ya hizo más de la mitad del camino, o está pasando por ahí)? self: no cuenta.
export function blockedSpot(f: Flow, id: number, self: Mover | null = null, carrier = false): boolean {
  const s = F_SPOTS[id];
  if (carrier && (spotNow(f).id === id || Math.hypot(f.pos.x - s.x, f.pos.z - s.z) < 0.75)) return true;
  return [...f.mates, ...f.defs].some(m => m !== self && ((m.spot === id && m.k >= 0.5) || Math.hypot(m.x - s.x, m.z - s.z) < 0.75));
}
// Los defensores (los de la máquina) se reacomodan: marcan al que tiene la pelota y tapan a los compañeros. Reaccionan
// con un poquito de demora (menos en difícil). El que maneja la persona no se mueve solo.
function redefend(f: Flow, snap = false) {
  const autos = f.defs.filter((_, i) => i !== f.ctl), fixed = f.ctl >= 0 && f.defs[f.ctl] ? [f.defs[f.ctl].spot] : [];
  const want = pickDefense(spotNow(f).id, f.mates.map(m => m.spot), f.noise, skillOf(f), fixed, autos.length, defTac(f));
  // (cada defensor va al lugar nuevo más cercano: así no se cruzan)
  const free = [...want];
  for (const d of autos) { const i = free.indexOf(d.spot); if (i >= 0) free.splice(i, 1); }
  const wait = 0.1 + (1 - skillOf(f)) * 0.5;
  for (const d of autos) if (!want.includes(d.spot)) { const s0 = free.sort((a, b) => Math.hypot(F_SPOTS[a].x - d.x, F_SPOTS[a].z - d.z) - Math.hypot(F_SPOTS[b].x - d.x, F_SPOTS[b].z - d.z)).shift(); if (s0 !== undefined) moveTo(d, s0, snap ? 0 : wait + f.rand() * 0.15); }
  if (snap) for (const d of f.defs) { d.x = F_SPOTS[d.spot].x; d.z = F_SPOTS[d.spot].z; d.k = 1; d.wait = 0; }
}
// Pasa la pelota al compañero de esa dirección (la persona: X + flecha; o tocando al compañero).
export function passDir(f: Flow, dir: PassDir): boolean { return passTo(f, passTarget(f.pos, f.mates, dir)); }
export function passTo(f: Flow, mate: number): boolean {
  if (f.phase !== 'choose' || f.pass || moving(f) || mate < 0 || mate >= f.mates.length) return false; // (también al que va corriendo: la pelota va adonde está)
  const m = f.mates[mate];
  f.pass = { from: { ...f.pos }, to: mate, t: 0, dur: passDur(Math.hypot(m.x - f.pos.x, m.z - f.pos.z)) }; f.passes++; f.stealTry = [];
  f.events.push({ type: 'pass' });
  return true;
}
// La pelota del pase en este momento (null: no hay pase o todavía no salió del pie).
export function passBallOf(f: Flow): V3 | null {
  const p = f.pass; if (!p || p.t < PASS_KICK) return null;
  const k = Math.min(1, (p.t - PASS_KICK) / p.dur), m = f.mates[p.to], a = footRelease(p.from), b = footRelease(m);
  return [a[0] + (b[0] - a[0]) * k, BALL_R, a[2] + (b[2] - a[2]) * k]; // (rueda por el piso)
}
// Un defensor que está cerca de la pelota del pase prueba robarla (una vez por pase; el de la persona casi siempre la roba).
function trySteal(f: Flow) {
  const b = passBallOf(f); if (!b || b[1] > 0.55) return;
  const p = f.pass!; if ((p.t - PASS_KICK) / p.dur > 0.92) return; // (ya llega al compañero)
  for (let i = 0; i < f.defs.length; i++) {
    const d = f.defs[i];
    if (f.stealTry.includes(i) || Math.hypot(b[0] - d.x, b[2] - d.z) > 0.5) continue;
    f.stealTry.push(i);
    if (f.rand() < (i === f.ctl ? 0.9 : 0.3 + skillOf(f) * 0.45)) { lose(f, 'steal', { x: d.x, z: d.z }); return; }
  }
}
function finishPass(f: Flow) {
  const p = f.pass!, m = f.mates[p.to], old = spotNow(f).id, ns = F_SPOTS[m.spot], at = { x: m.x, z: m.z }, still = m.k >= 1;
  f.pass = null;
  // el que recibe pasa a ser el que patea (si todavía estaba corriendo, termina de llegar con la pelota); el que pasó se
  // queda en su círculo (como compañero)
  m.spot = old; m.x = m.fx = F_SPOTS[old].x; m.z = m.fz = F_SPOTS[old].z; m.k = 1; m.dur = 0; f.think[p.to] = f.time + 0.8;
  if (ns.points !== spotNow(f).points && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[ns.points]);
  f.sel = { row: ns.row, side: ns.side };
  f.pos = still ? { x: ns.x, z: ns.z } : at; f.from = { ...f.pos }; f.moveT = still ? 1 : 0; f.camFrom = { ...f.camTo, x: f.camTo.x, z: f.camTo.z } as Spot; f.camTo = ns; f.camT = 0;
  f.events.push({ type: 'receive' });
  redefend(f);
}
export const spotNow = (f: Flow) => spotOf(f.sel.row, f.sel.side);
// Va a ese círculo (sin mirar si es de al lado: para la máquina y las pruebas).
function goSpot(f: Flow, id: number) {
  const s = F_SPOTS[id];
  if (s.points !== spotNow(f).points && f.bar) f.bar = reanchorBar(f.bar, f.time, BAR_SPEED[s.points]); // la barra cambia de velocidad sin saltar
  f.sel = { row: s.row, side: s.side };
  goTo(f, s);
  redefend(f);
}
// Elige fila o lugar directo (para las pruebas). La persona se mueve con moveDir (de a un círculo).
export function select(f: Flow, row: number | null, side: Side | null) {
  if (f.phase !== 'choose' || f.pass) return;
  const np = row ?? f.sel.row, ns = side ?? (np !== f.sel.row ? closestSide(np, spotNow(f).x) : f.sel.side), id = spotOf(np, ns).id;
  if (id === spotNow(f).id || occupied(f).includes(id)) return;
  goSpot(f, id);
}
// El que tiene la pelota se mueve un círculo en esa dirección (si está libre: si hay un defensor, no pasa).
export function moveDir(f: Flow, dir: PassDir): boolean {
  if (f.phase !== 'choose' || f.pass || moving(f)) return false;
  const id = stepSpot(spotNow(f).id, dir);
  if (id < 0) return false;
  if (blockedSpot(f, id)) { f.events.push({ type: 'bump' }); return false; }
  goSpot(f, id); return true;
}
// ---- La defensa de la persona (cuando ataca la máquina)
export function defSwitch(f: Flow) { if (f.ctl < 0) return; f.prevCtl = f.ctl; f.ctl = (f.ctl + 1) % f.defs.length; f.events.push({ type: 'switch' }); }
export function defJump(f: Flow): boolean {
  const d = f.defs[f.ctl]; if (!d || f.phase === 'intro') return false;
  if (d.jumpAt !== null && f.time - d.jumpAt < JUMP_LEN + 0.2) return false; // (todavía está en el aire)
  d.jumpAt = f.time; f.events.push({ type: 'defJump' }); return true;
}
// ESPACIO al defender: una vez cambia de defensor; dos veces seguidas, el que estaba elegido salta.
export function defSpace(f: Flow) {
  if (f.ctl < 0) return;
  if (f.time - f.lastSpace < DOUBLE) { f.ctl = f.prevCtl >= 0 ? f.prevCtl : f.ctl; f.lastSpace = -9; defJump(f); return; }
  f.lastSpace = f.time; defSwitch(f);
}
// Mueve al defensor elegido un círculo (si está libre y no está saltando).
export function defMove(f: Flow, dir: PassDir): boolean {
  const d = f.defs[f.ctl]; if (!d || (f.phase !== 'choose' && f.phase !== 'shot') || d.k < 1 || jumpLift(d, f.time) > 0) return false;
  const id = stepSpot(d.spot, dir); if (id < 0 || blockedSpot(f, id, d, true)) return false;
  moveTo(d, id); f.events.push({ type: 'move' });
  if (f.phase === 'choose') redefend(f);
  return true;
}
// Pierde la pelota: se acabó el tiempo o le robaron el pase. Cuenta como un remate errado.
function lose(f: Flow, reason: 'time' | 'steal', at: { x: number; z: number } | null = null) {
  const who = currentShooter(f.game); if (who === null) return;
  const spot = spotNow(f);
  f.pass = null; f.ai = null; f.lost = { reason, at }; f.phase = 'lost'; f.phaseT = 0;
  f.lastSide[who] = f.sel.side;
  recordShot(f.game, { points: spot.points, spot: spot.id as SpotId, error: 1, grade: 'miss', made: false });
  f.events.push({ type: 'lost', reason });
}
function goTo(f: Flow, s: Spot) {
  if (s.x === f.camTo.x && s.z === f.camTo.z) return;
  f.from = { ...f.pos }; f.moveT = 0; f.camFrom = { ...f.camTo, x: f.pos.x, z: f.pos.z } as Spot; f.camT = 0; f.camTo = s;
  f.events.push({ type: 'move' });
}
// Arranca el turno del que sigue: saque del medio. El que ataca en el punto del medio y sus compañeros sobre la línea;
// los defensores ya en su lugar. Con el pitido (KICKOFF después) arranca el reloj y los compañeros corren al campo rival.
function startTurn(f: Flow) {
  const who = currentShooter(f.game); if (who === null) return;
  f.phase = 'kickoff'; f.phaseT = 0; f.shot = null; f.stopped = null; f.aim = null; f.replayT = 0;
  f.dm.death = null; f.dm.gore = { gibs: [], drops: [], stains: [] }; f.dm.sparks = []; f.dm.fragments = []; f.dm.screenBlood = []; f.dm.shake = 0; f.dm.flash = 0;
  const p = f.game.players[who];
  f.dm.chars = [p.char, p.char]; f.dm.humans = [p.human, p.human];
  f.pass = null; f.passes = 0; f.lost = null; f.clock = CLOCK(); f.stealTry = []; f.noise = f.rand();
  f.sel = { row: START_ROW, side: CENTER_SIDE[START_ROW] }; f.camTo = spotNow(f); f.camT = 1;
  const me = START_SPOT;
  f.pos = { x: F_SPOTS[me].x, z: F_SPOTS[me].z }; f.from = { ...f.pos }; f.moveT = 1;
  f.mates = KICKOFF_MATES.map(mover); f.roles = mateRoles(atkTac(f)); f.think = f.mates.map(() => 0);
  f.defs = pickDefense(me, f.mates.map(m => m.spot), f.noise, skillOf(f), [], 5, defTac(f)).map(mover);
  f.ctl = humanDefends(f) ? 0 : -1; f.prevCtl = f.ctl; f.lastSpace = -9; // (la persona que defiende arranca con el que marca)
  f.bar = null; f.ai = null;
  f.events.push({ type: 'turn', shooter: who, sudden: f.game.phase === 'tiebreak', round: f.game.tie?.round ?? 0 });
}
// El pitido: arranca la jugada. Los compañeros corren a buscar espacio en el campo rival (según la formación y el modo).
function kickoffGo(f: Flow) {
  const who = currentShooter(f.game); if (who === null) return;
  f.phase = 'choose'; f.phaseT = 0; f.clock = CLOCK();
  f.bar = newBar(f.time, spotNow(f).points, -1);
  const st = atkTac(f).style, taken = new Set([spotNow(f).id, ...f.defs.map(d => d.spot)]);
  f.mates.forEach((m, i) => {
    const to = mateBest(m.spot, f.pos, taken, f.defs, f.roles[i], st, f.rand, true); taken.add(to);
    const d = Math.hypot(F_SPOTS[to].x - m.x, F_SPOTS[to].z - m.z);
    moveTo(m, to, 0.05 + f.rand() * 0.25, Math.max(MOVE(f.opts), d / (f.opts.fast ? 11 : 7.5))); // (corren: más lejos, más tarda)
    f.think[i] = f.time + 2 + f.rand();
  });
  redefend(f);
  f.ai = f.game.players[who].human ? null : { decideAt: f.time + (f.opts.fast ? 0.6 : 1.1) + f.rand() * 0.4, pressAt: null };
  f.events.push({ type: 'whistle' });
}
// Los compañeros que no maneja nadie se mueven buscando la pelota: cada tanto miran los círculos de alrededor y se van
// al que quede más solo (con la línea del pase libre). Los defensores se reacomodan detrás.
function stepMates(f: Flow) {
  const st = atkTac(f).style; let moved = false;
  f.mates.forEach((m, i) => {
    if (m.k < 1 || f.time < f.think[i] || (f.pass && f.pass.to === i)) return;
    f.think[i] = f.time + (f.opts.fast ? 0.6 : 0.9) + f.rand() * (f.opts.fast ? 0.5 : 0.8);
    const taken = new Set([spotNow(f).id, ...f.mates.filter(o => o !== m).map(o => o.spot), ...f.defs.map(d => d.spot)]);
    const to = mateBest(m.spot, f.pos, taken, f.defs, f.roles[i], st, f.rand);
    if (to !== m.spot && !blockedSpot(f, to, m, true)) { moveTo(m, to, 0, MOVE(f.opts) * 1.15); moved = true; }
  });
  if (moved) redefend(f);
}
// Los compañeros que están solos y piden la pelota (levantan la mano).
export const mateCalls = (f: Flow): boolean[] => f.mates.map(m => f.phase === 'choose' && !f.pass && m.k >= 1 && isOpen(m, f.pos, f.defs));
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
  const outcome = futbolOutcome(grade, f.rand(), spot.row >= 3); // (desde muy lejos, la amarilla la ataja)
  let fs = buildFutbolShot(release, spot, grade, outcome, plan, seed);
  // los defensores bloquean: si la pelota les pega en el camino, la tapan. Los de la máquina que están cerca de la
  // línea a veces saltan (y tapan más alto); el de la persona solo salta cuando ella aprieta.
  const h = defH(f), jumps = f.defs.map((d, i) => i !== f.ctl && laneCover(spot, d) > 0.2 && f.rand() < 0.1 + skillOf(f) * 0.25);
  const hit = blockAlong(fs.path, f.defs.map((d, i) => ({ x: d.x, z: d.z, h: jumps[i] ? h + JUMP_H * 0.9 : h + jumpLift(d, f.time + RELEASE_AT), r: jumps[i] ? 0.72 : BLOCK_R })));
  if (hit) {
    if (jumps[hit.idx]) f.defs[hit.idx].jumpAt = f.time + RELEASE_AT + hit.t - JUMP_LEN / 2; // (salta justo para taparla)
    fs = blockAt(fs, hit.t, seed);
  }
  f.shot = { shooter: who, spot, points, signed, error, grade, plan, path: fs.path, release, outcome: fs.outcome, keeper: fs.keeper, t: 0, recorded: false, contacts: 0 };
  f.lastSide[who] = f.sel.side;
  f.phase = 'shot'; f.phaseT = 0; f.ai = null;
  return true;
}
// El defensor de la persona salta y la pelota le pasa cerca: la bloquea (sale rebotada afuera).
function liveBlock(f: Flow, s: FlowShot) {
  const d = f.defs[f.ctl]; if (!d || s.outcome === 'block' || s.recorded) return;
  const pt = s.t - RELEASE_AT, lift = jumpLift(d, f.time); if (pt <= 0.04 || pt >= s.path.resolveAt || lift < 0.05) return;
  const p = ballAtPathT(s.path, pt);
  if (Math.hypot(p[0] - d.x, p[2] - d.z) < 0.85 && p[1] < defH(f) + lift + 0.3) {
    const seed = s.shooter * 5 + s.spot.id, fs = blockAt({ outcome: s.outcome, keeper: s.keeper, path: s.path }, pt, seed);
    s.path = fs.path; s.outcome = 'block'; s.keeper = fs.keeper;
  }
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
  for (const m of f.mates) stepMover(m, dt, MOVE(f.opts) * 1.1);
  f.defs.forEach((d, i) => { stepMover(d, dt, MOVE(f.opts) * (i === f.ctl ? 0.75 : 1.3)); if (d.jumpAt !== null && f.time - d.jumpAt > JUMP_LEN + 0.3) d.jumpAt = null; });
  if (f.pass && f.phase === 'choose') { f.pass.t += dt; trySteal(f); if (f.pass && f.pass.t >= PASS_KICK + f.pass.dur) finishPass(f); }
  const e = f.moveT * f.moveT * (3 - 2 * f.moveT);
  f.pos = { x: f.from.x + (f.camTo.x - f.from.x) * e, z: f.from.z + (f.camTo.z - f.from.z) * e };
  switch (f.phase) {
    case 'intro': if (f.phaseT >= INTRO(f.opts)) startTurn(f); break;
    case 'kickoff': if (f.phaseT >= KICKOFF(f.opts)) kickoffGo(f); break;
    case 'choose': {
      const who = currentShooter(f.game);
      if (who !== null && f.phaseT > 0.05) { f.clock = Math.max(0, f.clock - dt); if (f.clock <= 0 && !f.pass && !moving(f) && !(f.ai && f.ai.pressAt !== null)) { lose(f, 'time'); break; } }
      stepMates(f);
      if (!f.ai && who !== null && !f.game.players[who].human) f.ai = { decideAt: f.time + 0.3, pressAt: null }; // (le toca a la máquina)
      if (f.ai && who !== null && f.game.players[who].human) f.ai = null;
      if (f.ai && who !== null) aiAttack(f);
      if (f.ai && f.ai.pressAt !== null && f.time >= f.ai.pressAt && !moving(f) && !f.pass) shoot(f, f.ai.pressAt);
      break;
    }
    case 'shot': {
      const s = f.shot!; const prev = s.t; s.t += dt;
      if (f.ctl >= 0) liveBlock(f, s);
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
    case 'lost': if (f.phaseT >= LOST_T(f.opts)) nextAfterShot(f); break;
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
// La máquina ataca: avanza de a un círculo hacia el arco; si la marcan, va de costado o la pasa a un compañero que esté
// más adelante (con la línea libre); patea cuando tiene la línea libre cerca del arco, o antes de que se acabe el tiempo.
function aiAttack(f: Flow) {
  const ai = f.ai!; if (ai.pressAt !== null || f.time < ai.decideAt || f.pass || moving(f) || !f.bar) return;
  const here = spotNow(f), sk = skillOf(f), diff = f.opts.difficulty, st = atkTac(f).style, think = (f.opts.fast ? 0.12 : 0.22) + (1 - sk) * 0.25 + f.rand() * 0.2;
  const cover = (p: { x: number; z: number }) => Math.max(0, ...f.defs.map(d => laneCover(p, d))), mine = cover(f.pos);
  const press = () => { ai.pressAt = aiPressTime(f.bar!, f.time, here.points, diff, f.rand); };
  const hurry = f.clock < 3 + (1 - sk) * 2 || (CLOCK() - f.clock > 9 && here.row <= 4); // (no hace esperar: se apura)
  if (hurry || here.row === 0 || (here.row === 1 && mine < 0.45) || (here.row === 2 && mine < 0.25 && f.rand() < 0.45 + AI[diff].p3 * 0.3)) { press(); return; }
  // pase a un compañero que pide la pelota y está más adelante (en tenencia, también de costado)
  const calls = mateCalls(f), maxPasses = st === 'pos' ? 6 : st === 'off' ? 3 : 4;
  const best = f.mates.map((m, i) => ({ i, row: F_SPOTS[m.spot].row, c: cover(m), open: calls[i] })).filter(c => c.open && (c.row < here.row || (st === 'pos' && c.row <= here.row && c.c < mine))).sort((a, b) => a.row - b.row || a.c - b.c)[0];
  const up = stepSpot(here.id, 'up'), upFree = up >= 0 && !blockedSpot(f, up);
  if (best && f.passes < maxPasses && f.rand() < (upFree ? 0.35 : 0.75) + (st === 'pos' ? 0.2 : 0)) { passTo(f, best.i); ai.decideAt = f.time + PASS_KICK + 1.1 + think; return; }
  if (upFree) { goSpot(f, up); ai.decideAt = f.time + MOVE(f.opts) + think; return; }
  // de costado: hacia el lado que tenga el de adelante libre
  const sides = (['left', 'right'] as PassDir[]).map(d => stepSpot(here.id, d)).filter(id => id >= 0 && !blockedSpot(f, id));
  if (sides.length) {
    const open = sides.filter(id => { const u = stepSpot(id, 'up'); return u >= 0 && !blockedSpot(f, u); });
    const pick = (open.length ? open : sides)[Math.floor(f.rand() * (open.length || sides.length))];
    goSpot(f, pick); ai.decideAt = f.time + MOVE(f.opts) + think; return;
  }
  if (here.row <= 2) press(); else ai.decideAt = f.time + 0.4;
}
export { AI };
