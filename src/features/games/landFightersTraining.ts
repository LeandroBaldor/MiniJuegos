// Land of Fighters: el Entrenamiento. Un solo luchador; de arriba caen cajas que se apilan en el piso y explotan al golpearlas.
// Un punto por caja, tres rounds de un minuto (con el mismo conteo y la misma campana que la pelea). Acá está la lógica:
// las cajas, los golpes y los ataques especiales, que siempre van hacia adelante. Medidas en metros y segundos.
import { ARENA, HITS, MOVES, characterOf, growOf, isKick, isLow, isPower, isSpecial, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput, type Move, type Power } from './landFighters';
import { COUNT, COUNT_AT, INTRO_T, ROUNDS, ROUND_TIME, TALK_AT, TALK_EVERY } from './landFightersMatch';
import { BUFF_AT, BUFF_T, FALL, FLAME, FLIGHT, FUSE, LEAP, STOMP_AT, VOLLEYS, frontOf, type PowerEvent, type Shot, type ShotKind } from './landFightersPowers';

// Cajas de un metro, en COLS columnas de hasta STACK cajas. SPAWN: cada cuánto cae una en cada round (las primeras BURST, de corrido).
export const CRATE = 1, COLS = 9, STACK = 4, ZONE = COLS * CRATE / 2, SPAWN = [0.62, 0.52, 0.42] as const, BURST = 8, BREAK_T = 3.2, OVER_T = 2.6;
const TOP = 9.6, DROP = 7.5, HEAD = 1.75, PACE = 0.72, SLAM_DOWN = 0.32, HIT_WINDOW = 0.08, AIR_WINDOW = 0.2;
export const colX = (col: number) => (col - (COLS - 1) / 2) * CRATE;
export interface Crate { n: number; col: number; x: number; y: number; vy: number; rest: boolean; look: number; shook: number } // y: la base. shook: hace cuánto se apoyó
type Aimed = Shot & { aim: number };
export type TrainingEvent = PowerEvent
  | { type: 'round'; round: number } | { type: 'count'; n: number } | { type: 'fight' } | { type: 'start' } | { type: 'talk' } | { type: 'warning' } | { type: 'bell' } | { type: 'over' }
  | { type: 'swing'; move: Move } | { type: 'step'; soft: boolean } | { type: 'jump' } | { type: 'thud'; x: number } | { type: 'crate'; x: number; y: number };
export interface Training {
  f: Fighter; ghost: Fighter; // (ghost: nadie; solo le dice al dibujo del lanzallamas hasta dónde llega el fuego)
  crates: Crate[]; shots: Aimed[]; round: number; clock: number; phase: 'intro' | 'fight' | 'break' | 'over'; phaseT: number;
  score: number; rounds: number[]; // las cajas rotas: en total y en cada round
  stop: number; next: number; fallen: number; events: TrainingEvent[]; random: () => number;
}
export function newTraining(id: CharacterId, random: () => number = Math.random): Training {
  return { f: newFighter(id), ghost: { ...newFighter(id), x: 6 }, crates: [], shots: [], round: 1, clock: ROUND_TIME, phase: 'intro', phaseT: 0, score: 0, rounds: [0, 0, 0], stop: 0, next: 0, fallen: 0, events: [{ type: 'round', round: 1 }], random };
}
export const takeTraining = (t: Training) => t.events.splice(0);
export const trainingDone = (t: Training) => t.phase === 'over' && t.phaseT >= OVER_T;

let serial = 0;
export function addCrate(t: Training, col: number, y = TOP): Crate { const c: Crate = { n: ++serial, col, x: colX(col), y, vy: -5, rest: false, look: Math.floor(t.random() * 4), shook: 9 }; t.crates.push(c); t.fallen++; return c; }
function smash(t: Training, c: Crate) {
  const i = t.crates.indexOf(c); if (i < 0) return; t.crates.splice(i, 1); t.score++; t.rounds[t.round - 1]++;
  t.events.push({ type: 'crate', x: c.x, y: c.y + CRATE / 2 });
}
const topOf = (t: Training, col: number, below = Infinity) => t.crates.reduce((h, c) => (c.col === col && c.y < below ? Math.max(h, c.y + CRATE) : h), 0);
const halfOf = (f: Fighter) => Math.min(0.44, characterOf(f.id).body * 0.72);

// ¿Puede correrse un poco para que la caja caiga al lado? (si solo está rozando su columna y del otro lado hay lugar)
function yields(t: Training, col: number): boolean {
  const { f } = t, d = f.x - colX(col), half = halfOf(f), room = CRATE / 2 + half; if (Math.abs(d) < 0.45) return false;
  const x = colX(col) + Math.sign(d) * room; return Math.abs(x) <= ZONE && !t.crates.some(c => c.col !== col && Math.abs(c.x - x) < room - 0.02 && c.y < f.y + HEAD && c.y + CRATE > f.y + 0.1);
}
function drop(t: Training, dt: number) { // cae una caja nueva: nunca justo arriba del luchador ni en una columna llena
  if ((t.next -= dt) > 0) return; t.next = t.fallen < BURST ? 0.16 : SPAWN[t.round - 1];
  const free = Array.from({ length: COLS }, (_, i) => i).filter(i => t.crates.filter(c => c.col === i).length < STACK && (Math.abs(colX(i) - t.f.x) > CRATE / 2 + halfOf(t.f) || yields(t, i)));
  if (free.length) addCrate(t, free[Math.min(free.length - 1, Math.floor(t.random() * free.length))]);
}
function settle(t: Training, dt: number) {
  const { f } = t;
  for (const c of [...t.crates].sort((a, b) => a.y - b.y)) {
    c.shook += dt; const to = colX(c.col), floor = t.crates.reduce((h, o) => (o !== c && o.col === c.col && o.y < c.y ? Math.max(h, o.y + CRATE) : h), 0);
    if (c.x !== to) c.x += Math.max(-6 * dt, Math.min(6 * dt, to - c.x));
    if (c.y <= floor + 1e-6) { if (!c.rest) { c.rest = true; c.shook = 0; t.events.push({ type: 'thud', x: c.x }); } c.y = floor; c.vy = 0; continue; }
    c.rest = false; c.vy = Math.max(-DROP, c.vy - 14 * dt); c.y = Math.max(floor, c.y + c.vy * dt);
    // Si le cae encima al luchador, rebota y sigue por la columna de al lado (si las dos están más altas que él, revienta).
    if (c.y < f.y + HEAD && c.y > f.y + 0.3 && Math.abs(to - f.x) < CRATE / 2 + halfOf(f) && !yields(t, c.col)) {
      const side = c.x >= f.x ? 1 : -1, go = [c.col + side, c.col - side, c.col + 2 * side, c.col - 2 * side].find(i => i >= 0 && i < COLS && topOf(t, i) <= c.y + 0.02 && Math.abs(colX(i) - f.x) >= CRATE / 2 + halfOf(f) - 0.02);
      if (go === undefined) smash(t, c); else { c.col = go; c.vy = 1.5; }
    }
  }
}
// Las que están adelante, a un alcance y una altura (medida desde los pies), de la más cercana al golpe a la más lejana.
function ahead(t: Training, far: number, low: number, high: number, aim: number, back = 0.1): Crate[] {
  const { f } = t, away = (c: Crate) => (c.x - f.x) * f.face;
  return t.crates.filter(c => away(c) > -back && away(c) < far + CRATE / 2 && c.y < f.y + high && c.y + CRATE > f.y + low)
    .sort((a, b) => away(a) + Math.abs(a.y + CRATE / 2 - f.y - aim) * 0.6 - away(b) - Math.abs(b.y + CRATE / 2 - f.y - aim) * 0.6);
}
function strike(t: Training) {
  const { f } = t, mv = f.move; if (!mv || isPower(mv) || f.landed) return;
  const { hit } = MOVES[mv], air = mv === 'airPunch' || mv === 'airKick' || mv === 'jumpKick' || mv === 'upper' || isSpecial(mv);
  if (f.moveT < hit || f.moveT > hit + (air ? AIR_WINDOW : HIT_WINDOW)) return;
  const reach = characterOf(f.id).reach[isKick(mv) ? 1 : 0] + 0.12, big = isSpecial(mv);
  const list = isLow(mv) ? ahead(t, reach, -0.5, 1, 0.4) : mv === 'upper' ? ahead(t, reach, 0.2, 2.9, 1.8) : ahead(t, reach, -0.6, big ? 2.4 : 2, HITS[mv].y);
  if (!list.length) return; f.landed = true; t.stop = big ? 0.06 : 0.035;
  for (const c of list.slice(0, (big ? 3 : 1) * (f.buff > 0 ? 2 : 1))) smash(t, c); // (con la electricidad o el aura, el doble)
}
// ------------------------------------------------------------------- Los ataques especiales, siempre hacia adelante
const LEVELS = [1.35, 0.5, 2.3, 1.2, 0.45]; // a qué altura va cada uno de la tanda, para que barran la pila
function launch(t: Training, move: Power, i: number) {
  const { f } = t, v = VOLLEYS[move]!, fl = FLIGHT[v.kind], g = growOf(f.id), x = f.x + f.face * v.x * g, y = f.y + v.y * g, aim = f.y + LEVELS[i % 5];
  const s: Aimed = { n: 1e6 + ++serial, kind: v.kind, move, side: 0, volley: f.volley, i, x, y, vx: f.face * fl.speed, vy: 0, t: 0, dir: f.face, stuck: null, floor: false, aim };
  if (v.kind === 'missile') { s.vx = f.face * (1.5 + i * 0.3); s.vy = 3; }
  else if (v.kind === 'bat') { s.vx = f.face * 3; s.vy = 1.6 - i * 0.5; }
  else if (v.kind === 'grenade' || v.kind === 'acid') { const far = v.kind === 'grenade' ? 1.3 + i * 0.75 : 1.1 + i * 0.5, T = Math.max(0.3, far / fl.speed); s.vx = f.face * far / T; s.vy = (f.y + 0.5 - y) / T + FALL * T / 2; }
  else s.vy = Math.max(-3, Math.min(3, (aim - y) / (1.4 / fl.speed))); // baja o sube hasta su altura y sigue derecho
  t.shots.push(s); t.events.push({ type: 'shot', side: 0, kind: v.kind, x, y });
}
function perform(t: Training, was: number) {
  const { f } = t, mv = f.move as Power, now = f.moveT, at = (s: number) => was < s && now >= s;
  VOLLEYS[mv]?.at.forEach((s, i) => { if (at(s)) launch(t, mv, i); });
  if (mv === 'flame') {
    if (at(FLAME.from)) t.events.push({ type: 'flame', side: 0 });
    for (let s = FLAME.from + 0.12; s < FLAME.to; s += FLAME.every) if (at(s)) { const c = ahead(t, frontOf(now - FLAME.from), 0.1, 1.95, 1.2)[0]; if (c) smash(t, c); }
  }
  if (mv === 'stomp' && at(STOMP_AT)) { t.events.push({ type: 'quake', side: 0, x: f.x + f.face * 0.35 }); for (const c of ahead(t, 5, -0.1, 1, 0.4)) smash(t, c); } // (revienta toda la fila de adelante)
  if ((mv === 'electric' || mv === 'aura') && at(BUFF_AT)) { f.buff = BUFF_T; t.events.push({ type: 'buff', side: 0 }); }
  if (mv === 'torpedo') { if (at(LEAP.from)) t.events.push({ type: 'leap', side: 0 }); if (now >= LEAP.from && now < LEAP.to) for (const c of ahead(t, 0.75, -0.1, 1.3, 0.6)) smash(t, c); }
}
const touching = (c: Crate, x: number, y: number, r: number) => Math.abs(x - c.x) < CRATE / 2 + r && y > c.y - r && y < c.y + CRATE + r;
const near = (t: Training, x: number, y: number, r: number) => t.crates.filter(c => Math.hypot(c.x - x, c.y + CRATE / 2 - y) < r);
const BLASTS: Partial<Record<ShotKind, number>> = { missile: 0.7, fire: 0.7, bigFire: 1.3, acid: 0.4 };
function fly(t: Training, s: Aimed, dt: number): boolean {
  const fl = FLIGHT[s.kind]; s.t += dt; const boom = (size: number) => t.events.push({ type: 'boom', kind: s.kind, x: s.x, y: s.y, size });
  if (s.stuck) { // la granada, pegada a una caja o en el piso, hasta que explota
    s.stuck.t += dt; if (s.stuck.t < FUSE + s.i * 0.07) return true;
    boom(0.8); for (const c of near(t, s.x, s.y, 1.15)) smash(t, c); return false;
  }
  if ((s.kind === 'missile' && s.t > 0.2 + s.i * 0.02) || s.kind === 'bat') { // enderezan hacia adelante, a la altura que les toca
    const sp = s.kind === 'missile' ? Math.min(fl.speed, 4.5 + s.t * 6) : fl.speed, a = Math.atan2(s.vy, s.vx * s.dir), to = Math.atan2(s.aim - s.y, 1.1), turn = (s.kind === 'missile' ? 8.5 : 5.5) * dt, b = a + Math.max(-turn, Math.min(turn, to - a));
    s.vx = Math.cos(b) * sp * s.dir; s.vy = Math.sin(b) * sp;
  } else if (s.kind === 'acid' || s.kind === 'grenade') s.vy -= FALL * dt;
  else if (s.vy !== 0 && s.kind !== 'missile' && (s.aim - s.y) * s.vy <= 0) s.vy = 0;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const c = t.crates.find(o => touching(o, s.x, s.y, fl.r));
  if (c) {
    if (s.kind === 'grenade') { s.stuck = { x: 0, y: 0, t: 0, weak: false }; s.floor = true; t.events.push({ type: 'stick', side: 0, x: s.x, y: s.y }); return true; }
    if (s.kind === 'bigFire') { boom(1.3); for (const o of near(t, c.x, s.y, 1.6)) smash(t, o); return false; }
    if (s.kind === 'bullet' && s.i % 3 !== 0) { boom(0.3); return false; } // (cada caja aguanta unos tiros)
    if (s.kind === 'acid') boom(0.4); smash(t, c); return false;
  }
  if (s.y <= 0.06) {
    if (s.kind === 'grenade') { s.y = 0.08; s.floor = true; s.stuck = { x: 0, y: 0, t: 0, weak: false }; return true; }
    if (s.kind === 'bat') { s.y = 0.06; s.vy = Math.abs(s.vy); return true; }
    boom(BLASTS[s.kind] ?? 0.3); return false;
  }
  return s.t <= fl.life && Math.abs(s.x) < ARENA + 2.2;
}
// ------------------------------------------------------------------- El luchador entre las cajas
function walk(t: Training, input: FighterInput, dt: number) {
  const { f } = t, base = t.crates.reduce((h, c) => (Math.abs(c.x - f.x) < CRATE / 2 + 0.12 && c.y + CRATE <= f.y + 0.08 ? Math.max(h, c.y + CRATE) : h), 0); // sobre qué está parado
  if (f.phase !== 'air' && f.y > base + 0.02) { f.phase = 'air'; f.phaseT = 0; f.vy = 0; } // (le rompieron la caja de abajo, o se bajó)
  f.y = Math.max(0, f.y - base); stepFighter(f, input, dt, undefined, true); f.y += base;
  for (const c of t.crates) { // las cajas son sólidas: hay que romperlas o saltarlas
    if (c.y > f.y + HEAD - 0.2 || c.y + CRATE <= f.y + 0.1) continue; const over = CRATE / 2 + halfOf(f) - Math.abs(f.x - c.x); if (over <= 0) continue;
    const side = f.x >= c.x ? 1 : -1; f.x += side * Math.min(over, 6 * dt); if (f.vx * side < 0) f.vx = 0;
  }
  f.x = Math.max(-ZONE, Math.min(ZONE, f.x));
}
export function stepTraining(t: Training, input: FighterInput, dt: number) {
  if (t.stop > 0) { t.stop -= dt; return; }
  const was = t.phaseT; t.phaseT += dt;
  if (t.phase === 'intro') {
    COUNT.forEach((at, i) => { if (was < COUNT_AT + at && t.phaseT >= COUNT_AT + at) t.events.push(i < 3 ? { type: 'count', n: 3 - i } : { type: 'fight' }); });
    if (t.phaseT >= INTRO_T) { t.phase = 'fight'; t.phaseT = 0; t.events.push({ type: 'start' }); }
  } else if (t.phase === 'fight') {
    if (Math.floor((was - TALK_AT[0]) / TALK_EVERY) < Math.floor((t.phaseT - TALK_AT[0]) / TALK_EVERY)) t.events.push({ type: 'talk' });
    const old = t.clock; t.clock = Math.max(0, t.clock - dt); if (old > 10 && t.clock <= 10) t.events.push({ type: 'warning' });
    if (t.clock <= 0) { t.events.push({ type: 'bell' }); t.phaseT = 0; t.shots = []; t.phase = t.round < ROUNDS ? 'break' : 'over'; if (t.phase === 'over') { t.f.move = null; t.f.hurt = 'win'; t.f.hurtT = 0; t.f.vx = 0; t.events.push({ type: 'over' }); } }
  } else if (t.phase === 'break' && t.phaseT >= BREAK_T) { // el round siguiente arranca con el piso limpio
    const { id, count, charge, volley } = t.f; t.f = { ...newFighter(id), count, charge, volley }; t.crates = []; t.round++; t.clock = ROUND_TIME; t.phase = 'intro'; t.phaseT = 0; t.next = 0; t.fallen = 0; t.events.push({ type: 'round', round: t.round });
  }
  const on = t.phase === 'fight', { f } = t, before = { hits: f.count.punch + f.count.kick, jumps: f.count.jump, walked: f.walked, phase: f.phase, slam: f.move === 'slam' ? f.moveT : -1, power: isPower(f.move) ? f.moveT : -1 };
  walk(t, on ? input : noFighterInput(), dt);
  if (f.phase === 'ground' && Math.floor(f.walked / PACE) !== Math.floor(before.walked / PACE)) t.events.push({ type: 'step', soft: false });
  if (before.phase === 'air' && f.phase === 'land') t.events.push({ type: 'step', soft: true });
  if (f.count.jump > before.jumps) t.events.push({ type: 'jump' });
  if (on) {
    if (f.move && f.move !== 'slam' && f.count.punch + f.count.kick > before.hits) t.events.push({ type: 'swing', move: f.move });
    if (f.move === 'slam' && before.slam < SLAM_DOWN && f.moveT >= SLAM_DOWN) t.events.push({ type: 'swing', move: 'slam' });
    drop(t, dt); strike(t); if (isPower(f.move) && f.moveT > before.power) perform(t, before.power);
    t.shots = t.shots.filter(s => fly(t, s, dt));
  }
  settle(t, dt);
  const c = ahead(t, 12, 0.1, 1.95, 1.2)[0]; t.ghost.x = f.x + f.face * (c ? Math.max(0.9, (c.x - f.x) * f.face) : 6);
}
