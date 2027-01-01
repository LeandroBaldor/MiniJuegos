// Land of Fighters: el Entrenamiento. Un solo luchador; de arriba caen cajas que se apilan en el piso y explotan al golpearlas.
// Un punto por caja, tres rounds de un minuto (con el mismo conteo y la misma campana que la pelea). Acá está la lógica:
// las cajas, los golpes y los ataques especiales, que siempre van hacia adelante. Medidas en metros y segundos.
import { ARENA, BEATS, beatAt, HITS, MOVES, characterOf, growOf, isBuff, isKick, isLow, isPower, isSpecial, hurtFighter, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput, type Move, type Power } from './landFighters';
import { blast, newWorld, reaches, shove, solid, square, stepWorld, topAt, G, type Solid, type World } from './landFightersBoxes';
import { COUNT, COUNT_AT, FULL, INTRO_T, ROUNDS, ROUND_TIME, TALK_AT, TALK_EVERY, keepPress, land, newMatch, strikes, withLate, wound, type Late, type Match, type MatchEvent } from './landFightersMatch';
import { PULL, SHADOW, SMASHES, TIGER, KICK, performStrike, stepCurses, unmask } from './landFightersStrikes';
import { BLASTS, HOMING, BUFF_AT, BUFF_T, FALL, FLAME, FLIGHT, FUSE, GRENADE_AT, LASER, LEAP, SHOCK, STOMP_AT, THUNDER, VOLLEYS, aimOf, stepBlackout, BLACKOUT, flyBack, holdArms, frontOf, heightOf, touches, type PowerEvent, type Shot, type Wound } from './landFightersPowers';

// SPAWN: cada cuánto cae una caja en cada round (las primeras BURST, de corrido), hasta que haya MOST. ZONE: hasta dónde camina (todo el octágono);
// WALL: hasta dónde ruedan. La física de las cajas (gravedad, giros, choques) está en landFightersBoxes.ts.
export const CRATE = 0.8, ZONE = ARENA, WALL = ARENA + 0.65, SPAWN = [0.4, 0.34, 0.28] as const, BURST = 14, MOST = 54, BREAK_T = 3.2, OVER_T = 2.6;
const TOP = 9.4, PACE = 0.72, SLAM_DOWN = 0.32, HIT_WINDOW = 0.08, AIR_WINDOW = 0.2, WEIGHT = 1.4; // (WEIGHT: cuántas cajas pesa el luchador, para empujarlas)
export interface Crate extends Solid { side: number; look: number } // x, y: el centro
type Aimed = Shot & { aim: number; on?: { n: number; x: number; y: number }; onFoe?: boolean; broke?: number }; // on: a qué caja se pegó la granada, y dónde
export type TrainingEvent = PowerEvent | Extract<MatchEvent, { type: 'hit' | 'block' }>
  | { type: 'round'; round: number } | { type: 'count'; n: number } | { type: 'fight' } | { type: 'start' } | { type: 'talk' } | { type: 'warning' } | { type: 'bell' } | { type: 'over' }
  | { type: 'swing'; move: Move } | { type: 'step'; soft: boolean } | { type: 'jump' } | { type: 'thud'; speed: number } | { type: 'crate'; x: number; y: number };
export interface Training {
  f: Fighter; ghost: Fighter; // (ghost: nadie; solo le dice al dibujo del lanzallamas hasta dónde llega el fuego)
  crates: Crate[]; world: World; shots: Aimed[]; round: number; clock: number; phase: 'intro' | 'fight' | 'break' | 'over'; phaseT: number;
  score: number; rounds: number[]; // las cajas rotas: en total y en cada round
  stop: number; late: Late; next: number; fallen: number; thud: number; events: TrainingEvent[]; random: () => number;
  foe: Fighter | null; duel: Match; // el rival que se queda quieto (opcional) y la pelea de mentira con la que recibe los golpes, siempre con la energía llena
  timed: boolean; eased: boolean; // ¿corre el reloj? eased: en algún momento se jugó sin límite (no vale para el récord)
  beat: number; // cuál de los golpes del mismo movimiento ya rompió algo
  rain: boolean; // ¿caen cajas? (se apaga con el botón del menú de arriba; las que ya cayeron se quedan)
}
export function newTraining(id: CharacterId, random: () => number = Math.random): Training {
  return { f: newFighter(id), ghost: { ...newFighter(id), x: 6 }, crates: [], world: newWorld(), shots: [], round: 1, clock: ROUND_TIME, phase: 'intro', phaseT: 0, score: 0, rounds: [0, 0, 0], stop: 0, late: new Set(), next: 0, fallen: 0, thud: 0, events: [{ type: 'round', round: 1 }], random, beat: -1, rain: true, foe: null, duel: newMatch([id, id]), timed: true, eased: false };
}
export const takeTraining = (t: Training) => t.events.splice(0);
export const trainingDone = (t: Training) => t.phase === 'over' && t.phaseT >= OVER_T;

let serial = 0;
export function addCrate(t: Training, x: number, y = TOP, side = CRATE): Crate {
  const c: Crate = { ...square(4 + serial++ % 4000, side, x, y), side, look: Math.floor(t.random() * 4) }; t.crates.push(c); t.fallen++; return c;
}
// Rompe una caja: suma el punto y la explosión empuja a todas las que tiene cerca.
function smash(t: Training, c: Crate, power = 6.2) {
  const i = t.crates.indexOf(c); if (i < 0) return; t.crates.splice(i, 1); t.score++; t.rounds[t.round - 1]++;
  t.events.push({ type: 'crate', x: c.x, y: c.y }); blast(t.crates, c.x, c.y, power, 2.7);
}
// ------------------------------------------------------------------- El rival quieto: recibe los golpes de la pelea, pero nunca pierde energía
export function setFoe(t: Training, id: CharacterId | null) {
  if (!id) { t.foe = null; return; } const { f } = t, x = t.foe?.x ?? (Math.abs(f.x + f.face * 2) <= ZONE ? f.x + f.face * 2 : f.x - f.face * 2);
  t.foe = { ...newFighter(id), x, y: t.foe?.y ?? 0, face: f.x < x ? -1 : 1 };
}
export function setTimed(t: Training, on: boolean) { t.timed = on; if (!on) t.eased = true; }
// Los ataques de los 19 nuevos usan la misma lógica que la pelea. Si no hay rival, se los tira a nadie (`ghost`), un poco más adelante, y rompe las cajas.
const nobody: Wound = () => 'none';
function against(t: Training, act: (m: Match, hurts: Wound) => void) {
  if (t.foe) { duel(t, m => act(m, wound)); return; } const { f, ghost: g, duel: m } = t; if (!g.curse && f.grab === null) { g.hurt = null; g.y = f.move === 'missileKick' ? 9 : 0; /* (Leonidas pasa de largo: solo rompe cajas) */ g.hidden = false; g.face = f.face > 0 ? -1 : 1; if (f.moveT < 0.4) g.x = Math.max(-ZONE, Math.min(ZONE, f.x + f.face * 1.9)); }
  m.f = [f, g]; m.hp = [FULL, FULL]; m.phase = 'fight'; act(m, nobody); for (const e of m.events.splice(0)) if (e.type === 'poof' || e.type === 'curse' || e.type === 'quake' || e.type === 'swing') t.events.push(e);
}
function strikeCrates(t: Training, was: number) {
  const { f } = t, mv = f.move as Power, now = f.moveT, at = (s: number) => was < s && now >= s, hit = (n: number, far = 0.6, back = 0.1) => { for (const c of ahead(t, characterOf(f.id).reach[0] + far, -0.5, 2.3, 1, back).slice(0, n)) smash(t, c); };
  if (mv === 'shadowCombo') for (const s of SHADOW.hits) if (at(s)) hit(1, 1.2, 1);
  if (mv === 'tigerRush') for (const s of TIGER.hits) if (at(s)) hit(1, 1.2, 0.5);
  if (mv === 'tripleSmash') for (const s of SMASHES) if (at(s)) hit(3);
  if (mv === 'missileKick' && now >= KICK.from && now < KICK.to) for (const c of ahead(t, 0.85, -0.3, 1.5, 0.8)) smash(t, c);
  if (mv === 'quakeLift') { if (at(PULL.quake)) { for (const c of ahead(t, 3.2, -0.1, 1.2, 0.4)) smash(t, c); for (const c of t.crates) shove(c, 0, (3.2 + t.random() * 1.6) / c.ix * Math.max(0, 1 - Math.abs(c.x - f.x) / 8), c.x + (t.random() - 0.5) * 0.5, c.y); } if (at(PULL.hit)) hit(4, 1.2); }
}
function curseCrates(t: Training, dt: number) { // cada medio segundo, una caja cerca del fuego, del humo o de la lava
  const f = t.foe ?? t.ghost, c = f.curse; if (!c) return; const tick = c.next - dt <= 0; against(t, (m, hurts) => stepCurses(m, dt, hurts)); if (!tick) return;
  const list = [...t.crates].sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x)); if (list[0] && Math.abs(list[0].x - f.x) < 2.4) smash(t, list[0]);
}
function duel(t: Training, act: (m: Match, foe: Fighter) => void) {
  const { foe, duel: m } = t; if (!foe) return; m.f = [t.f, foe]; m.hp = [FULL, FULL]; m.phase = 'fight'; m.safe = [0, 0]; m.spent = [-1, -1]; m.stop = 0; act(m, foe);
  for (const e of m.events.splice(0)) if (e.type === 'hit' || e.type === 'block' || e.type === 'poof' || e.type === 'curse' || e.type === 'quake' || e.type === 'swing') t.events.push(e); t.stop = Math.max(t.stop, m.stop);
}
const halfOf = (f: Fighter) => Math.min(0.42, characterOf(f.id).body * 0.68);

function drop(t: Training, dt: number) { // tira una caja nueva desde arriba, girando y un poco de costado; nunca justo encima del luchador
  if (!t.rain || (t.next -= dt) > 0) return; t.next = t.fallen < BURST ? 0.14 : SPAWN[t.round - 1]; if (t.crates.length >= MOST) return;
  const rnd = (a: number, b: number) => a + t.random() * (b - a), far = (x: number) => Math.abs(x - t.f.x) > 0.8 && (!t.foe || Math.abs(x - t.foe.x) > 0.9); let x = rnd(-ZONE, ZONE); for (let i = 0; i < 6 && !far(x); i++) x = rnd(-ZONE, ZONE);
  if (t.random() < 0.45) { const near = t.f.x + (t.random() < 0.5 ? -1 : 1) * rnd(0.85, 1.6); if (Math.abs(near) < WALL - 0.6) x = near; } // (casi la mitad, cerca de él)
  const c = addCrate(t, x, TOP, CRATE * rnd(0.92, 1.06)); c.a = rnd(-Math.PI, Math.PI); c.w = rnd(-4.5, 4.5); c.vx = rnd(-1.3, 1.3); c.vy = -3;
}
// El piso, las dos paredes (la jaula) y el contorno del luchador. La cabeza termina en punta: lo que le cae encima resbala.
const wall = (n: number, x: number, y: number, w: number, h: number) => solid(n, [[-w, -h], [w, -h], [w, h], [-w, h]], x, y);
const GROUND = [wall(1, 0, -1, 9, 1), wall(2, -WALL - 1, 7, 1, 9), wall(3, WALL + 1, 7, 1, 9)];
function bodyOf(f: Fighter, n = 0): Solid {
  const h = halfOf(f), k = growOf(f.id), up = (f.duck ? 0.9 : 1.42) * k, top = (f.duck ? 1.2 : 1.86) * k, ko = f.hurt === 'ko' && f.hurtT > 0.45;
  const b = ko ? solid(n, [[-0.85, 0.02], [0.85, 0.02], [0.8, 0.3], [-0.8, 0.3]], f.x - f.face * 0.75, f.y) : solid(n, [[-h, 0.3], [h, 0.3], [h, up], [0, top], [-h, up]], f.x, f.y);
  if (!ko) { b.ix = 1 / WEIGHT; b.vx = f.vx; b.vy = f.phase === 'air' ? f.vy : 0; } b.mu = 0.04; b.bounce = 0.15; return b;
}
function settle(t: Training, dt: number) {
  const who = [t.f, t.foe].filter((f): f is Fighter => !!f && !f.hidden), us = who.map(f => bodyOf(f, f === t.foe ? 4090 : 0)), was = us.map(b => b.vx); t.world.solids = t.crates; t.thud -= dt;
  for (const k of stepWorld(t.world, dt, [...GROUND, ...us])) if (t.thud <= 0 && !us.includes(k.a) && !us.includes(k.b) && k.speed > 1.6) { t.thud = 0.05; t.events.push({ type: 'thud', speed: k.speed }); }
  for (const [i, f] of who.entries()) if (us[i].ix) { const d = us[i].vx - was[i]; f.vx += d; f.x = Math.max(-ZONE, Math.min(ZONE, f.x + d * dt)); } // (empuja las sueltas; una pila pesada lo frena)
  for (const c of t.crates) if (c.y < -0.5 || Math.abs(c.x) > WALL + 0.6) { c.x = Math.max(-WALL + 0.5, Math.min(WALL - 0.5, c.x)); c.y = Math.max(0.5, c.y); c.vx = c.vy = 0; } // (por las dudas)
}
// Las que están adelante, a un alcance y una altura (medida desde los pies), de la más cercana al golpe a la más lejana.
function ahead(t: Training, far: number, low: number, high: number, aim: number, back = 0.1): Crate[] {
  const { f } = t, away = (c: Crate) => (c.x - f.x) * f.face;
  return t.crates.filter(c => away(c) > -back && away(c) < far + c.side / 2 && c.y - c.side / 2 < f.y + high && c.y + c.side / 2 > f.y + low)
    .sort((a, b) => away(a) + Math.abs(a.y - f.y - aim) * 0.6 - away(b) - Math.abs(b.y - f.y - aim) * 0.6);
}
function strike(t: Training) {
  const { f } = t, mv = f.move; if (!mv || isPower(mv)) return; const beats = BEATS[mv], n = beats ? beatAt(mv, f.moveT) : 0; if (beats ? n < 0 || n <= t.beat : f.landed) return;
  const hit = beats ? beats[n].at : MOVES[mv].hit, air = mv === 'diagKick' || mv === 'frontKick' || mv === 'smash' || mv === 'launcher' || mv === 'airPunch' || mv === 'airKick' || mv === 'jumpKick' || mv === 'upper' || isSpecial(mv);
  if (f.moveT < hit || f.moveT > hit + (air ? AIR_WINDOW : HIT_WINDOW)) return;
  duel(t, m => { const go = strikes(m, 0); if (go) land(m, 0, go); });
  const reach = characterOf(f.id).reach[isKick(mv) ? 1 : 0] + 0.12, big = isSpecial(mv) || mv === 'launcher' || mv === 'diagKick' || mv === 'frontKick' || mv === 'smash';
  const list = isLow(mv) ? ahead(t, reach, -0.5, 1, 0.4) : mv === 'upper' || mv === 'launcher' || mv === 'diagKick' ? ahead(t, reach, 0.2, 2.9, 1.8) : ahead(t, reach, -0.6, big ? 2.4 : 2, HITS[mv].y);
  if (!list.length) return; f.landed = true; t.beat = n; t.stop = Math.max(t.stop, big ? 0.06 : 0.035);
  for (const c of list.slice(0, (big ? 3 : 1) * (f.buff > 0 ? 2 : 1))) smash(t, c); // (con la electricidad o el aura, el doble)
}
// ------------------------------------------------------------------- Los ataques especiales, siempre hacia adelante
const LEVELS = [1.35, 0.5, 2.3, 1.2, 0.45]; // a qué altura va cada uno de la tanda, para que barran la pila
function launch(t: Training, move: Power, i: number) {
  const { f } = t, v = VOLLEYS[move]!, fl = FLIGHT[v.kind], g = growOf(f.id), x = f.x + f.face * v.x * g, y = f.y + v.y * g, foe = t.foe && (t.foe.x - x) * f.face > 0 ? t.foe : null, aim = foe ? foe.y + Math.min(LEVELS[i % 5], heightOf(foe) * 0.8) : f.y + LEVELS[i % 5];
  const s: Aimed = { n: 1e6 + ++serial, kind: v.kind, move, side: 0, who: f.id, volley: f.volley, i, x, y, vx: f.face * fl.speed, vy: 0, t: 0, dir: f.face, stuck: null, floor: false, aim, broke: 0 };
  if (v.kind === 'bomb') { const front = ahead(t, 6, -0.5, 9, 1), c = front[Math.floor(t.random() * front.length)]; s.x = foe ? foe.x + (((i * 37) % 11) / 5 - 1) * 0.5 : c ? c.x : f.x + f.face * (1.5 + i * 0.35); s.y = v.y; s.vx = 0; s.vy = -fl.speed; }
  else if (v.kind === 'missile' || v.kind === 'rocket') { s.vx = f.face * (1.5 + i * 0.3); s.vy = 3; }
  else if (v.kind === 'bat' || v.kind === 'fish') { s.vx = f.face * 3; s.vy = 1.6 - i * 0.5; }
  else if (v.kind === 'grenade' || v.kind === 'acid') { const far = foe ? Math.abs(foe.x - x) : v.kind === 'grenade' ? 1.3 + i * 0.75 : 1.1 + i * 0.5, T = Math.max(0.3, far / fl.speed); s.vx = f.face * far / T; s.vy = ((foe ? (v.kind === 'grenade' ? foe.y + heightOf(foe) * GRENADE_AT[i] : aimOf(foe)) : f.y + 0.5) - y) / T + FALL * T / 2; }
  else s.vy = Math.max(-3, Math.min(3, (aim - y) / (1.4 / fl.speed))); // baja o sube hasta su altura y sigue derecho
  t.shots.push(s); t.events.push({ type: 'shot', side: 0, kind: v.kind, x: s.x, y: s.y });
}
function perform(t: Training, was: number) {
  const { f } = t, mv = f.move as Power, now = f.moveT, at = (s: number) => was < s && now >= s;
  duel(t, (m, foe) => { // lo mismo que en la pelea, para los que no tiran nada
    const gap = (foe.x - f.x) * f.face, dir = (Math.sign(foe.x - f.x) || f.face) as 1 | -1, front = gap > 0 && foe.y < 1.2;
    if (mv === 'flame') for (let s = FLAME.from + 0.12, i = 0; s < FLAME.to; s += FLAME.every, i++) if (at(s) && front && gap < frontOf(now - FLAME.from)) wound(m, 0, mv, foe.x - f.face * 0.2, aimOf(foe), f.face, { volley: f.volley, soft: i % 3 !== 0, last: s + FLAME.every >= FLAME.to });
    if (mv === 'laser') for (let s = LASER.from + 0.04, i = 0; s < LASER.to; s += LASER.every, i++) if (at(s) && front) wound(m, 0, mv, foe.x - f.face * 0.2, aimOf(foe), f.face, { volley: f.volley, soft: i % 2 !== 0, last: s + LASER.every >= LASER.to });
    if (mv === 'stomp' && at(STOMP_AT) && foe.y < 0.3) wound(m, 0, mv, foe.x, foe.y + 0.5, dir, { volley: f.volley, last: true });
    if (mv === 'torpedo' && !f.landed && now >= LEAP.from && now < LEAP.to && gap > -0.2 && gap < characterOf(f.id).body + characterOf(foe.id).body + 0.45 && foe.y < f.y + 1.05) { f.landed = true; f.vx = -f.face * 1.8; f.vy = 1.6; wound(m, 0, mv, foe.x - f.face * 0.2, foe.y + 1.1, f.face, { volley: f.volley, last: true }); }
    if (mv === 'thunder') for (const s of THUNDER) if (at(s)) { t.events.push({ type: 'bolt', side: 0, x: foe.x, y: foe.y + heightOf(foe) * 0.9 }); wound(m, 0, mv, foe.x, aimOf(foe), dir, { volley: f.volley, last: s === THUNDER[2] }); if (!foe.shock) t.events.push({ type: 'shock', side: 1 }); foe.shock = foe.stun = SHOCK; foe.hurtT = 0; }
  });
  strikeCrates(t, was); against(t, (m, hurts) => performStrike(m, 0, was, hurts)); if (f.move !== mv) return; // (los de los 19 nuevos)
  VOLLEYS[mv]?.at.forEach((s, i) => { if (at(s)) launch(t, mv, i); });
  if (mv === 'flame') {
    if (at(FLAME.from)) t.events.push({ type: 'flame', side: 0 });
    for (let s = FLAME.from + 0.12; s < FLAME.to; s += FLAME.every) if (at(s)) { const c = ahead(t, frontOf(now - FLAME.from), 0.1, 1.95, 1.2)[0]; if (c) smash(t, c); }
  }
  if (mv === 'laser') { // el rayo atraviesa la fila, de a una caja
    if (at(LASER.from)) t.events.push({ type: 'laser', side: 0 });
    for (let s = LASER.from + 0.04; s < LASER.to; s += LASER.every) if (at(s)) { const c = ahead(t, 12, 0.1, 1.95, 1.2)[0]; if (c) smash(t, c); }
  }
  if (mv === 'thunder') THUNDER.forEach((s, i) => { // cada vez caen tres rayos, sobre las cajas de adelante
    if (!at(s)) return; const list = ahead(t, 4.6, -0.5, 9, 1);
    for (let k = 0; k < 3; k++) { const c = list.splice(Math.floor(t.random() * list.length), 1)[0]; if (c) { t.events.push({ type: 'bolt', side: 0, x: c.x, y: c.y }); smash(t, c, 7); } else if (!k && !t.foe) t.events.push({ type: 'bolt', side: 0, x: f.x + f.face * (1.4 + i), y: 0.02 }); }
  });
  if (mv === 'blackout') stepBlackout(f, was, on => t.events.push({ type: 'lights', side: 0, on }), i => { // un golpe de la nada al rival quieto y a la caja que le toque
    duel(t, (m, foe) => { const dir = i % 2 ? 1 : -1; wound(m, 0, mv, foe.x, foe.y + heightOf(foe) * 0.6, dir, { volley: f.volley, last: i === BLACKOUT.hits.length - 1 }); });
    const front = t.crates.filter(o => (o.x - f.x) * f.face > 0), list = front.length ? front : t.crates, c = list[Math.floor(t.random() * list.length)]; if (c) smash(t, c);
  });
  if (mv === 'stomp' && at(STOMP_AT)) { t.events.push({ type: 'quake', side: 0, x: f.x + f.face * 0.35 }); for (const c of ahead(t, 4.5, -0.1, 0.7, 0.4)) smash(t, c); for (const c of t.crates) shove(c, 0, (3.2 + t.random() * 1.6) / c.ix * Math.max(0, 1 - Math.abs(c.x - f.x) / 8), c.x + (t.random() - 0.5) * 0.5, c.y); } // (revienta las del piso y hace saltar a todas)
  if (isBuff(mv) && at(BUFF_AT)) { f.buff = BUFF_T; t.events.push({ type: 'buff', side: 0 }); }
  if (mv === 'torpedo') { if (at(LEAP.from)) t.events.push({ type: 'leap', side: 0 }); if (now >= LEAP.from && now < LEAP.to) for (const c of ahead(t, 0.75, -0.1, 1.3, 0.6)) smash(t, c); }
}
const touching = (c: Crate, x: number, y: number, r: number) => reaches(c, c.side / 2, x, y, r);
const near = (t: Training, x: number, y: number, r: number) => t.crates.filter(c => Math.hypot(c.x - x, c.y - y) < r);
function fly(t: Training, s: Aimed, dt: number): boolean {
  const fl = FLIGHT[s.kind]; s.t += dt; const boom = (size: number) => t.events.push({ type: 'boom', kind: s.kind, x: s.x, y: s.y, size });
  const hit = (o: { soft?: boolean } = {}) => duel(t, m => { wound(m, 0, s.move, s.x, s.y, s.dir, { volley: s.volley, last: s.i === VOLLEYS[s.move]!.at.length - 1, ...o }); });
  if (s.kind === 'fist') { // los brazos de Frankenstein: rompen lo que encuentran y vuelven
    const { f, foe } = t; if (f.hurt === 'ko' || f.id !== 'frank') return false;
    if (s.back) { if (flyBack(s, f, dt)) return true; t.events.push({ type: 'dock', side: 0, x: s.x, y: s.y }); return false; }
    s.x += s.vx * dt; s.y += s.vy * dt; if ((s.aim - s.y) * s.vy <= 0) s.vy = 0;
    if (foe && touches(foe, s.x, s.y, fl.r)) { hit(); boom(0.7); s.back = true; return true; }
    for (const c of t.crates.filter(o => touching(o, s.x, s.y, fl.r))) { smash(t, c); if (++s.broke! >= 3) s.back = true; }
    if (s.t > fl.life || s.y < 0.12 || Math.abs(s.x) > WALL - 0.1) s.back = true; return true;
  }
  if (s.stuck && s.onFoe) { // la granada, pegada al rival quieto
    const { foe } = t; if (foe) { s.x = foe.x + s.stuck.x * foe.face; s.y = foe.y + s.stuck.y; } else { s.onFoe = false; s.floor = true; }
    s.stuck.t += dt; if (s.stuck.t < FUSE + s.i * 0.07) return true;
    boom(0.8); if (foe) hit(); for (const c of near(t, s.x, s.y, 1.1)) smash(t, c, 6.5); blast(t.crates, s.x, s.y, 6, 2.9); return false;
  }
  if (s.stuck) { // la granada, pegada a una caja o en el piso, hasta que explota
    if (s.on) { const on = s.on, c = t.crates.find(o => o.n === on.n); if (c) { const k = Math.cos(c.a), q = Math.sin(c.a); s.x = c.x + k * on.x - q * on.y; s.y = c.y + q * on.x + k * on.y; } else if ((s.y -= 4 * dt) < 0.08) s.y = 0.08; } // (va pegada a la caja, aunque ruede)
    s.stuck.t += dt; if (s.stuck.t < FUSE + s.i * 0.07) return true;
    boom(0.8); for (const c of near(t, s.x, s.y, 1.1)) smash(t, c, 6.5); blast(t.crates, s.x, s.y, 6, 2.9); return false;
  }
  const bend = HOMING[s.kind], lifts = s.kind === 'missile' || s.kind === 'rocket', burst = BLASTS[s.kind];
  if (bend && (!lifts || s.t > 0.2 + s.i * 0.02)) { // enderezan hacia adelante, a la altura que les toca
    const sp = lifts ? Math.min(fl.speed, 4.5 + s.t * 6) : fl.speed, a = Math.atan2(s.vy, s.vx * s.dir), to = Math.atan2(s.aim - s.y, 1.1), turn = bend * dt, b = a + Math.max(-turn, Math.min(turn, to - a));
    s.vx = Math.cos(b) * sp * s.dir; s.vy = Math.sin(b) * sp;
  } else if (s.kind === 'acid' || s.kind === 'grenade') s.vy -= FALL * dt;
  else if (s.vy !== 0 && !lifts && s.kind !== 'bomb' && (s.aim - s.y) * s.vy <= 0) s.vy = 0;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (t.foe && touches(t.foe, s.x, s.y, fl.r)) {
    const { foe } = t; if (s.kind === 'grenade') { s.stuck = { x: (s.x - foe.x) * foe.face, y: s.y - foe.y, t: 0, weak: false }; s.onFoe = true; t.events.push({ type: 'stick', side: 0, x: s.x, y: s.y }); return true; }
    hit({ soft: s.kind === 'bullet' ? s.i % 4 !== 0 : s.kind === 'acid' && s.i % 2 === 1 });
    if (burst) boom(burst);
    if (s.kind === 'bigFire' || s.kind === 'dragon' || s.kind === 'rocket' || s.kind === 'moon' || s.kind === 'cross') { for (const o of near(t, s.x, s.y, 1.5)) smash(t, o); blast(t.crates, s.x, s.y, 9, 4); }
    return false;
  }
  const c = t.crates.find(o => touching(o, s.x, s.y, fl.r));
  if (c) {
    if (s.kind === 'grenade') { s.stuck = { x: 0, y: 0, t: 0, weak: false }; s.floor = true; const k = Math.cos(c.a), q = Math.sin(c.a), dx = s.x - c.x, dy = s.y - c.y; s.on = { n: c.n, x: k * dx + q * dy, y: -q * dx + k * dy }; t.events.push({ type: 'stick', side: 0, x: s.x, y: s.y }); return true; }
    if (s.kind === 'bigFire' || s.kind === 'rocket') { boom(1.3); const { x, y } = s; for (const o of near(t, x, y, 1.5)) smash(t, o); smash(t, c); blast(t.crates, x, y, 9, 4); return false; }
    if (s.kind === 'dragon' || s.kind === 'moon' || s.kind === 'cross') { for (const o of near(t, s.x, s.y, 0.85)) smash(t, o); smash(t, c); return true; } // (el dragón sigue de largo y se lleva todo)
    if (s.kind === 'bullet' && s.i % 3 !== 0) { boom(0.3); shove(c, s.dir * 0.9, 0.25, s.x, s.y); return false; } // (cada caja aguanta unos tiros, y la corren)
    if (s.kind === 'acid' || s.kind === 'spit' || s.kind === 'orb') boom(burst!); smash(t, c); return false;
  }
  if (s.y <= 0.06) {
    if (s.kind === 'grenade') { s.y = 0.08; s.floor = true; s.stuck = { x: 0, y: 0, t: 0, weak: false }; return true; }
    if (s.kind === 'bat' || s.kind === 'fish') { s.y = 0.06; s.vy = Math.abs(s.vy); return true; }
    boom(BLASTS[s.kind] ?? 0.3); return false;
  }
  return s.t <= fl.life && Math.abs(s.x) < ARENA + 2.2;
}
// ------------------------------------------------------------------- El luchador entre las cajas
function walk(t: Training, f: Fighter, input: FighterInput, dt: number, other: Fighter | null) { // camina por el piso o por arriba de las cajas
  const loose = f === t.f, air = f.phase === 'air', step = air ? 0.1 : 0.28; let base = 0, on: Crate | null = null;
  for (const c of t.crates) for (const dx of [-0.16, 0, 0.16]) { if (Math.abs(c.x - f.x - dx) > c.r) continue; const top = topAt(c, f.x + dx); if (top > base && top <= f.y + step) { base = top; on = c; } }
  if (!air && f.y > base + 0.3) { f.phase = 'air'; f.phaseT = 0; f.vy = 0; } // (le rompieron la caja de abajo, o se bajó)
  else if (!air && f.y !== base) f.y += Math.max(-5 * dt, Math.min(5 * dt, base - f.y)); // (los desniveles chicos los sigue con los pies)
  const from = f.phase === 'air' ? base : f.y, him = other ? { ...other, y: other.y - from } : undefined; f.y = Math.max(0, f.y - from); stepFighter(f, input, dt, him, loose); f.y += from;
  if (on && f.phase !== 'air') shove(on, 0, -1.3 * G * dt, f.x, base); // (el peso del luchador la inclina)
  f.x = Math.max(-ZONE, Math.min(ZONE, f.x));
}
// Los botones de arriba: noquearse y levantarse.
export function knockOut(t: Training) { const { f } = t; if (f.hurt !== 'ko' && t.phase !== 'over') hurtFighter(f, 'ko', -f.face, 4, 1); }
export function getUp(t: Training) { const { f } = t; if (f.hurt === 'ko') t.f = { ...newFighter(f.mask ?? f.id), x: f.x, face: f.face, count: f.count, taken: f.taken, charge: f.charge, volley: f.volley }; }
export function stepTraining(t: Training, input: FighterInput, dt: number) {
  if (t.stop > 0) { t.stop -= dt; keepPress(t.f, input, t.late); return; }
  input = withLate(input, t.late);
  const was = t.phaseT; t.phaseT += dt;
  if (t.phase === 'intro') {
    COUNT.forEach((at, i) => { if (was < COUNT_AT + at && t.phaseT >= COUNT_AT + at) t.events.push(i < 3 ? { type: 'count', n: 3 - i } : { type: 'fight' }); });
    if (t.phaseT >= INTRO_T) { t.phase = 'fight'; t.phaseT = 0; t.events.push({ type: 'start' }); }
  } else if (t.phase === 'fight') {
    if (Math.floor((was - TALK_AT[0]) / TALK_EVERY) < Math.floor((t.phaseT - TALK_AT[0]) / TALK_EVERY)) t.events.push({ type: 'talk' });
    const old = t.clock; if (t.timed) t.clock = Math.max(0, t.clock - dt); if (old > 10 && t.clock <= 10) t.events.push({ type: 'warning' });
    if (t.clock <= 0) { t.events.push({ type: 'bell' }); t.phaseT = 0; t.shots = []; t.phase = t.round < ROUNDS ? 'break' : 'over'; if (t.phase === 'over') { getUp(t); t.f.move = null; t.f.vx = 0; t.events.push({ type: 'over' }); } }
  } else if (t.phase === 'break' && t.phaseT >= BREAK_T) { // el round siguiente arranca con el piso limpio
    const { id, mask, count, charge, volley } = t.f; t.ghost.curse = null; t.f = { ...newFighter(mask ?? id), count, charge, volley }; if (t.foe) t.foe = { ...newFighter(t.foe.id), x: 2, face: -1 }; t.crates = []; t.world = newWorld(); t.round++; t.clock = ROUND_TIME; t.phase = 'intro'; t.phaseT = 0; t.next = 0; t.fallen = 0; t.events.push({ type: 'round', round: t.round });
  }
  const on = t.phase === 'fight', { f } = t, before = { hits: f.count.punch + f.count.kick, jumps: f.count.jump, walked: f.walked, phase: f.phase, slam: f.move === 'slam' ? f.moveT : -1, power: isPower(f.move) ? f.moveT : -1, at: f.move ? f.moveT : 9 };
  walk(t, f, on ? input : noFighterInput(), dt, t.foe); if (t.foe) walk(t, t.foe, noFighterInput(), dt, f);
  f.charge = 0; // (acá el ataque especial está siempre libre, sin recarga: pedido del usuario)
  if (f.phase === 'ground' && Math.floor(f.walked / PACE) !== Math.floor(before.walked / PACE)) t.events.push({ type: 'step', soft: false });
  if (before.phase === 'air' && f.phase === 'land') t.events.push({ type: 'step', soft: true });
  if (f.count.jump > before.jumps) t.events.push({ type: 'jump' });
  if (on) {
    if (f.move && f.move !== 'slam' && f.count.punch + f.count.kick > before.hits) t.events.push({ type: 'swing', move: f.move });
    if (f.move === 'slam' && before.slam < SLAM_DOWN && f.moveT >= SLAM_DOWN) t.events.push({ type: 'swing', move: 'slam' });
    if (!f.move || f.count.punch + f.count.kick > before.hits) t.beat = -1; drop(t, dt); strike(t); if (isPower(f.move) && f.moveT > before.power) perform(t, before.power);
    if (f.move && BEATS[f.move]) BEATS[f.move]!.forEach((b, i) => { if (i && before.at < b.at - 0.07 && f.moveT >= b.at - 0.07) t.events.push({ type: 'swing', move: f.move! }); });
    t.shots = t.shots.filter(s => fly(t, s, dt));
  }
  if (on) curseCrates(t, dt); if (unmask(f)) t.events.push({ type: 'poof', side: 0, x: f.x, y: f.y + 1, look: 'red' }); // (Diabliator vuelve a ser él)
  holdArms(f, t.shots); settle(t, dt); if (t.ghost.curse || f.grab !== null || (f.move !== null && f.move in MOVES && isPower(f.move) && !VOLLEYS[f.move] && f.move !== 'flame')) return;
  const c = ahead(t, 12, 0.1, 1.95, 1.2)[0]; t.ghost.x = f.x + f.face * (c ? Math.max(0.9, (c.x - f.x) * f.face) : 6);
}
