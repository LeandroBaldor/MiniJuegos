// Kombat Tenis: tenis uno contra uno con los luchadores de Kombat Penales, con la cancha horizontal (uno a la
// izquierda, el otro a la derecha y la red en el medio). Raquetas grandes y
// una pelota de tenis grande.
// Se pega con la barra espaciadora: mientras se mantiene apretada se llena la barra de fuerza (verde = lenta, roja =
// fuerte); si se sigue apretando después de llenarse, vuelve a empezar desde cero. Al soltar, la raqueta pega con
// esa fuerza. Entre la pelota lenta (alta y despacio) y la rápida (un cohete que pica y sigue) hay muchísima diferencia.
// Medidas en metros: x a lo largo de la cancha (0 = fondo del de la izquierda, L = fondo del de la derecha), z a lo
// ancho (0 a W) e y para arriba.
import { CHARS, SIZE, STATS, type CharId, type Fighter, type StageId } from './kombat';
import { FINAL_END_AT, FINAL_SHOT_AT, newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';
import { startDeath, stepDeath } from './kombatBasket';

export const L = 14; // largo de la cancha (de fondo a fondo; más corta que una de verdad, para que los luchadores se vean grandes)
export const W = 7; // ancho
export const NET_X = L / 2;
export const NET_H = 1.05; // alto de la red
export const BR = 0.46; // la pelota de tenis, grande
export const G = 9.8;
export const P_SCALE = 1.12; // los luchadores (grandes, para que se vean bien las raquetas)
export const CHARGE_T = 1.05; // lo que tarda la barra en llenarse (después vuelve a empezar)
export const SWING_T = 0.34; // el golpe de la raqueta
const HIT_WIN = 0.24; // en qué parte del golpe la raqueta puede tocar la pelota
export const REACH = 1.85; // hasta dónde llega la raqueta (a lo ancho y a lo largo)
const REACH_H = 3.1; // y hasta qué altura
export const GAMES_TO_WIN = 3; // gana el primero que gana 3 games
export const V_SLOW = 4.2, V_FAST = 21; // la velocidad de la pelota con la barra vacía y llena
const BOUNCE_MAX = 6.2, BOUNCE_H = 0.8, APEX = 5.2; // (APEX: lo más alto que sube un golpe) // el pique: hasta qué velocidad para arriba (así no pasa por encima del otro) y cuánto frena

export interface TInput { left: boolean; right: boolean; up: boolean; down: boolean; hit: boolean }
export const noTInput = (): TInput => ({ left: false, right: false, up: false, down: false, hit: false });
export interface TPlayer extends Fighter {
  team: 0 | 1; level: number | null; z: number; vz: number;
  charging: boolean; holdT: number; // apretando la barra y hace cuánto (la fuerza es la barra, que se recarga)
  swingT: number; swingPow: number; swingHit: boolean; swingDir: number; // el golpe: cuánto le queda, con qué fuerza y para qué lado
  prevIn: TInput; stepT: number;
  aiT: number; tx: number; tz: number; aiPow: number; aiDir: number; aiLate: number;
}
// last: el último que le pegó; bounces: piques desde el último golpe; serve: es un saque; held: el que saca la tiene
// en la mano; tossed: ya la tiró para arriba; pw: la fuerza del último golpe (para el fuego de la estela).
export interface TBall { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; spin: number; last: 0 | 1 | null; bounces: number; serve: boolean; held: boolean; tossed: boolean; pw: number; netted: boolean; trail: { x: number; y: number; z: number }[] }
export interface TParticle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: string }
export type TPhase = 'intro' | 'serve' | 'rally' | 'point' | 'end';
export type PointReason = 'out' | 'net' | 'winner' | 'double' | 'wrong';
export type TEvent =
  | { type: 'whistle'; kind: 'kickoff' | 'half' | 'end' } | { type: 'toss'; side: 0 | 1 } | { type: 'swing'; side: 0 | 1 }
  | { type: 'hit'; side: 0 | 1; power: number } | { type: 'bounce'; power: number; out: boolean } | { type: 'net'; power: number }
  | { type: 'fault'; side: 0 | 1; second: boolean } | { type: 'point'; winner: 0 | 1; reason: PointReason } | { type: 'game'; winner: 0 | 1 }
  | { type: 'steps'; side: 0 | 1 } | { type: 'end'; winner: 0 | 1 }
  | { type: 'finale'; loser: 0 | 1 } | { type: 'deathStart'; death: PenDeathType } | { type: 'burn' } | { type: 'scream' } | { type: 'boom'; death: PenDeathType } | { type: 'done' };
export interface TMatch {
  stage: StageId; players: [TPlayer, TPlayer]; ball: TBall;
  phase: TPhase; phaseT: number; time: number;
  points: [number, number]; games: [number, number]; server: 0 | 1; faults: number; served: number; // served: puntos jugados (para el lado del saque)
  lastPoint: { winner: 0 | 1; reason: PointReason } | null; winner: 0 | 1 | null;
  events: TEvent[]; rand: () => number; particles: TParticle[]; shake: number; netHit: number; netZ: number;
  dm: PenMatch; finale: { t: number; loser: 0 | 1; fired: boolean } | null; done: boolean;
}
export const FINALE_DELAY = 1.2;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const emit = (m: TMatch, e: TEvent) => { m.events.push(e); };
export function takeTenisEvents(m: TMatch) { const e = m.events; m.events = []; return e; }
export const isHuman = (p: TPlayer) => p.level === null;
export const sideOfX = (x: number): 0 | 1 => (x < NET_X ? 0 : 1);
export const speedOf = (c: CharId) => 5.2 + STATS[c].speed / 100 * 2.6;
export const reachOf = (c: CharId) => REACH * (0.92 + Math.min(1.35, SIZE[c]) * 0.08);
// La barra de fuerza: sube de 0 a 1 en CHARGE_T y, si se sigue apretando, vuelve a empezar desde 0.
export const chargeOf = (holdT: number) => (holdT % CHARGE_T) / CHARGE_T;
// La velocidad de la pelota según la fuerza: muchísima diferencia entre la lenta y la rápida.
export const speedOfPower = (pw: number) => V_SLOW + (V_FAST - V_SLOW) * Math.pow(clamp(pw, 0, 1), 1.35);

function newPlayer(team: 0 | 1, char: CharId, level: number | null): TPlayer {
  return {
    side: team, char, x: team === 0 ? 0.5 : L - 0.5, y: 0, vx: 0, vy: 0, facing: team === 0 ? 1 : -1, ground: true, action: 'idle', actionT: 0,
    kickT: 0, kickKind: 'normal', kickHit: false, slideT: 0, charge: 0, kickPow: 1, jumps: 0, headT: 0, stun: 0, stunKind: 'none', poison: 0, inv: 0, stamina: 100, power: 0, cd: 0,
    abilityT: 0, abilityHit: false, burst: 0, burstT: 0, powers: {}, prev: { left: false, right: false, up: false, down: false, kick: false, ability: false }, taps: [], goals: 0, restT: 0,
    team, level, z: W / 2, vz: 0, charging: false, holdT: 0, swingT: 0, swingPow: 0, swingHit: false, swingDir: 0, prevIn: noTInput(), stepT: 0,
    aiT: 0, tx: 0, tz: W / 2, aiPow: 0.5, aiDir: 0, aiLate: 0,
  };
}
const newBall = (): TBall => ({ x: 1, y: 1.4, z: W / 2, vx: 0, vy: 0, vz: 0, g: G, spin: 0, last: null, bounces: 0, serve: true, held: true, tossed: false, pw: 0, netted: false, trail: [] });
export function newTenis(stage: StageId, chars: [CharId, CharId], levels: [number | null, number | null], rand: () => number = Math.random): TMatch {
  const m: TMatch = {
    stage, players: [newPlayer(0, chars[0], levels[0]), newPlayer(1, chars[1], levels[1])], ball: newBall(),
    phase: 'intro', phaseT: 0, time: 0, points: [0, 0], games: [0, 0], server: 0, faults: 0, served: 0, lastPoint: null, winner: null,
    events: [], rand, particles: [], shake: 0, netHit: -9, netZ: W / 2,
    dm: newPenalties(stage, chars, rand), finale: null, done: false,
  };
  setupServe(m);
  return m;
}
// El que saca, detrás de su fondo (de un lado o del otro según el punto); el otro, en su fondo del lado contrario.
export const serveZ = (m: TMatch) => W / 2 + (m.served % 2 ? -1 : 1) * 1.5;
function setupServe(m: TMatch) {
  const s = m.server, z = serveZ(m);
  for (const p of m.players) {
    const srv = p.team === s;
    p.x = p.team === 0 ? (srv ? -0.5 : 0.2) : (srv ? L + 0.5 : L - 0.2);
    p.z = srv ? z : W - z; p.vx = 0; p.vz = 0; p.swingT = 0; p.charging = false; p.holdT = 0; p.charge = 0; p.action = 'idle'; p.actionT = 0;
    p.tx = p.x; p.tz = p.z; p.aiT = 0; p.aiLate = 0;
  }
  const sp = m.players[s], b = m.ball;
  Object.assign(b, newBall());
  b.x = sp.x + (s === 0 ? 0.55 : -0.55); b.z = sp.z - 0.35; b.y = 1.35; b.last = null; b.serve = true; b.held = true;
}

// ---------------------------------------------------------------- El paso
export function stepTenis(m: TMatch, inputs: [TInput, TInput], dt: number) {
  m.time += dt; m.phaseT += dt; m.shake = Math.max(0, m.shake - dt * 3);
  for (const pt of m.particles) { pt.life += dt; pt.vy -= 4 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; }
  m.particles = m.particles.filter(pt => pt.life < pt.max);
  switch (m.phase) {
    case 'intro':
      for (const p of m.players) idle(p, dt);
      if (m.phaseT > 2.4) { m.phase = 'serve'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'kickoff' }); }
      break;
    case 'serve': case 'rally': {
      for (const p of m.players) { if (isHuman(p)) control(m, p, inputs[p.team], dt); else aiControl(m, p, dt); }
      const b = m.ball, sp = m.players[m.server];
      if (b.held) { // la pelota en la mano del que saca; la tira para arriba solo
        b.x = sp.x + (m.server === 0 ? 0.55 : -0.55); b.z = sp.z - 0.35; b.y = 1.35;
        if (m.phaseT > 0.7) { b.held = false; b.tossed = true; b.vy = 7.4; b.vx = 0; b.vz = 0; b.g = G; emit(m, { type: 'toss', side: m.server }); }
      } else for (let k = 0; k < 3; k++) moveBall(m, dt / 3);
      break;
    }
    case 'point':
      for (const p of m.players) { idle(p, dt); if (m.lastPoint) p.action = m.lastPoint.winner === p.team ? 'celebrate' : 'sad'; }
      for (let k = 0; k < 2; k++) moveBall(m, dt / 2, true);
      if (m.phaseT > 2.1) {
        if (m.winner !== null) finish(m);
        else { setupServe(m); m.phase = 'serve'; m.phaseT = 0; }
      }
      break;
    case 'end': {
      for (const p of m.players) { idle(p, dt); p.action = p.team === m.winner ? 'celebrate' : 'sad'; }
      for (let k = 0; k < 2; k++) moveBall(m, dt / 2, true);
      // el ovni de Kombat Penales le dispara al que perdió (misma animación y mismos sonidos que en Kombat Futbol)
      if (!m.finale && m.phaseT >= FINALE_DELAY && m.winner !== null) {
        const loser = (1 - m.winner) as 0 | 1, lc = m.players[loser].char, human = isHuman(m.players[loser]);
        m.finale = { t: 0, loser, fired: false };
        m.dm.chars = [lc, lc]; m.dm.humans = [human, human];
        emit(m, { type: 'finale', loser });
      }
      const fl = m.finale;
      if (fl && !m.done) {
        fl.t += dt;
        if (!fl.fired && fl.t >= FINAL_SHOT_AT) {
          fl.fired = true; startDeath(m.dm, 0, 'explosion', 2.3 * SIZE[m.players[fl.loser].char] * 160);
          emit(m, { type: 'deathStart', death: 'explosion' });
        }
        if (m.dm.death) for (const ev of stepDeath(m.dm, dt)) emit(m, ev === 'boom' ? { type: 'boom', death: m.dm.death.type } : { type: ev });
        if (fl.t >= FINAL_END_AT + 0.6) { m.done = true; emit(m, { type: 'done' }); }
      }
      break;
    }
  }
}
function finish(m: TMatch) { m.phase = 'end'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'end' }); emit(m, { type: 'end', winner: m.winner! }); }

function setAction(p: TPlayer, a: TPlayer['action'], dt: number) { if (p.action !== a) { p.action = a; p.actionT = 0; } else p.actionT += dt; }
function idle(p: TPlayer, dt: number) {
  p.vx *= Math.max(0, 1 - dt * 10); p.vz *= Math.max(0, 1 - dt * 10);
  p.swingT = Math.max(0, p.swingT - dt); p.charging = false; p.holdT = 0; p.charge = 0;
  if (p.action !== 'celebrate' && p.action !== 'sad') setAction(p, 'idle', dt); else p.actionT += dt;
}
// Hasta dónde puede ir cada uno: su mitad de la cancha y un poco de afuera.
function bounds(p: TPlayer) {
  if (p.team === 0) p.x = clamp(p.x, -1.9, NET_X - 0.7); else p.x = clamp(p.x, NET_X + 0.7, L + 1.9);
  p.z = clamp(p.z, -1.3, W + 1.3);
}

// ---------------------------------------------------------------- La persona
// Las flechas mueven según la pantalla (la cancha es horizontal): → hacia la derecha (x+), ← hacia la izquierda,
// ↑ hacia el fondo de la cancha (z−) y ↓ hacia adelante (z+). La barra espaciadora: apretada carga la fuerza y al soltarla pega.
function control(m: TMatch, p: TPlayer, i: TInput, dt: number) {
  const serving = m.phase === 'serve' && m.server === p.team;
  const dx = serving ? 0 : (i.right ? 1 : 0) - (i.left ? 1 : 0), dz = serving ? 0 : (i.down ? 1 : 0) - (i.up ? 1 : 0);
  movePlayer(m, p, dx, dz, dt);
  if (i.hit && !p.prevIn.hit && p.swingT <= 0) { p.charging = true; p.holdT = 0; }
  if (p.charging) {
    if (i.hit) { p.holdT += dt; p.charge = chargeOf(p.holdT); }
    else { p.charging = false; startSwing(m, p, chargeOf(p.holdT), (i.down ? 1 : 0) - (i.up ? 1 : 0)); } // (↑ / ↓ al soltar: para qué lado de la cancha va)
  }
  p.prevIn = { ...i };
  tryHit(m, p);
}
function movePlayer(m: TMatch, p: TPlayer, dx: number, dz: number, dt: number) {
  const n = Math.hypot(dx, dz) || 1, v = speedOf(p.char) * (p.level === null ? 1 : 0.7 + p.level * 0.36) * (p.charging ? 0.82 : 1);
  p.vx += (dx / n * v - p.vx) * Math.min(1, dt * 12); p.vz += (dz / n * v - p.vz) * Math.min(1, dt * 12);
  p.x += p.vx * dt; p.z += p.vz * dt; bounds(p);
  if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
  const running = Math.hypot(p.vx, p.vz) > 0.8;
  if (running) { p.stepT -= dt; if (p.stepT <= 0) { emit(m, { type: 'steps', side: p.team }); p.stepT = 0.9; } } else p.stepT = 0;
  // la pose: el golpe (actionT = cuánto va, de 0 a 1), cargando (la raqueta atrás) o corriendo
  if (p.swingT > 0) { p.action = 'swing'; p.actionT = 1 - p.swingT / SWING_T; }
  else if (p.charging) { p.action = 'windup'; p.actionT = p.charge; }
  else setAction(p, running ? 'run' : 'idle', dt);
}
function startSwing(m: TMatch, p: TPlayer, pw: number, dir: number) {
  p.swingT = SWING_T; p.swingPow = Math.max(0.03, pw); p.swingHit = false; p.swingDir = dir; p.charge = 0; p.holdT = 0;
  emit(m, { type: 'swing', side: p.team });
}

// ---------------------------------------------------------------- El golpe
// Mientras dura el golpe, si la pelota está al alcance de la raqueta, sale para la cancha del rival con la fuerza
// de la barra. Cuanto más fuerte, más rápida y más baja; cuanto más lejos del centro de la raqueta, menos precisa.
function canHit(m: TMatch, p: TPlayer) {
  const b = m.ball;
  if (b.held || m.phase === 'point' || m.phase === 'end') return false;
  if (m.phase === 'serve') return m.server === p.team && b.tossed && b.last === null;
  if (b.last === p.team) return false;
  if (b.serve && b.bounces === 0) return false; // el saque se devuelve después del pique
  return sideOfX(b.x) === p.team;
}
function ballDistance(p: TPlayer, b: TBall) { return Math.hypot((b.x - p.x) * 0.85, b.z - p.z); }
function tryHit(m: TMatch, p: TPlayer) {
  if (p.swingT <= 0 || p.swingHit || SWING_T - p.swingT > HIT_WIN) return;
  const b = m.ball;
  if (!canHit(m, p)) return;
  const d = ballDistance(p, b), reach = reachOf(p.char);
  if (d > reach || b.y > REACH_H || b.y < 0.05) return;
  const miss = clamp(d / reach, 0, 1) * 0.65 + clamp(Math.abs(b.y - 1.3) / 2.2, 0, 1) * 0.35;
  hitBall(m, p, p.swingPow, p.swingDir, miss);
  p.swingHit = true;
}
function hitBall(m: TMatch, p: TPlayer, pw: number, dir: number, miss: number) {
  const b = m.ball, opp = p.team === 0 ? 1 : 0, ai = p.level !== null, serve = m.phase === 'serve';
  // a dónde: el lado que se elige con ↑ / ↓ al soltar (la máquina elige lejos del rival), si no, cerca del medio
  let tz = dir !== 0 ? W / 2 + dir * W * 0.32 : W / 2 + (m.rand() - 0.5) * W * 0.4;
  const depth = (serve ? 3.2 + m.rand() * 2.2 : 3.6 + m.rand() * 2.4) - pw * 0.8; // metros desde la red (la rápida pica un poco antes)
  let tx = opp === 1 ? NET_X + depth : NET_X - depth;
  // el error: más fuerte y más mal agarrada, menos precisa (la máquina, según el nivel)
  const sk = ai ? 1.25 - (p.level ?? 0.5) * 0.75 : 1;
  const sigma = (0.25 + 0.95 * pw * pw + 1.6 * miss * miss) * sk;
  tz += gauss(m.rand) * sigma; tx += gauss(m.rand) * sigma * (opp === 1 ? 1 : -1) * 0.9 + (opp === 1 ? 1 : -1) * Math.abs(gauss(m.rand)) * sigma * 0.35;
  const hx = b.x, hz = b.z, hy = Math.max(BR, b.y), v = speedOfPower(pw);
  const D = Math.hypot(tx - hx, tz - hz), kn = clamp(Math.abs(NET_X - hx) / Math.max(0.01, Math.abs(tx - hx)), 0.05, 0.95);
  const hn = NET_H + BR + 0.32 + Math.pow(1 - pw, 1.5) * 2.2; // a qué altura pasa la red (la lenta, bien alta)
  // pasa la red a la altura hn y pica en el lugar elegido; la lenta flota un poco (gravedad desde 4,5) y, si igual se
  // fuera muy alto (más de APEX, se saldría de la pantalla), va un poco más rápido
  let T = Math.max(0.12, D / v), g = G, vy = 0;
  for (let k = 0; k < 12; k++) {
    const tn = kn * T;
    g = clamp(2 * (T * (hn - hy) / tn - (BR - hy)) / (T * (T - tn)), 4.5, 130);
    vy = (BR - hy + g * T * T / 2) / T;
    if (vy <= 0 || hy + vy * vy / (2 * g) <= APEX) break;
    T *= 0.92;
  }
  b.vx = (tx - hx) / T; b.vz = (tz - hz) / T; b.vy = vy; b.g = g;
  b.last = p.team; b.bounces = 0; b.serve = serve; b.pw = pw; b.netted = false; b.tossed = false; b.held = false;
  if (serve) m.phase = 'rally';
  m.phaseT = serve ? 0 : m.phaseT;
  emit(m, { type: 'hit', side: p.team, power: pw });
  const n = 6 + Math.round(pw * 18);
  for (let k = 0; k < n; k++) spark(m, b.x, b.y, b.z, pw > 0.66 ? (k % 2 ? '#fb923c' : '#fde047') : '#ffffff', 2 + pw * 5);
  if (pw > 0.8) m.shake = Math.max(m.shake, 0.18);
}
function gauss(r: () => number) { return (r() + r() + r() - 1.5) * 1.15; }

// ---------------------------------------------------------------- La pelota
function moveBall(m: TMatch, dt: number, dead = false) {
  const b = m.ball, px = b.x;
  b.vy -= b.g * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.spin += Math.hypot(b.vx, b.vz) * dt / BR;
  if (Math.hypot(b.vx, b.vz) > 11) { b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 14) b.trail.shift(); } else if (b.trail.length) b.trail.shift();
  // la red
  if (!b.netted && (px - NET_X) * (b.x - NET_X) <= 0 && px !== b.x && b.z > -0.6 && b.z < W + 0.6 && b.y - BR * 0.55 < NET_H) {
    b.netted = true; b.x = NET_X + (px < NET_X ? -1 : 1) * (BR + 0.05);
    const pw = Math.min(1, Math.abs(b.vx) / 25);
    b.vx = -b.vx * 0.12; b.vz *= 0.3; b.vy = Math.min(b.vy, 0) * 0.3; b.g = G;
    m.netHit = m.time; m.netZ = b.z;
    if (!dead) emit(m, { type: 'net', power: pw });
  }
  // el piso
  if (b.y < BR) {
    b.y = BR;
    if (b.vy < 0) {
      const pw = -b.vy;
      if (!dead && (m.phase === 'rally' || m.phase === 'serve')) landed(m);
      b.vy = Math.min(BOUNCE_MAX, pw * 0.55); if (b.vy < 0.8) b.vy = 0;
      b.vx *= BOUNCE_H; b.vz *= BOUNCE_H; b.g = G;
      if (pw > 1.2) emit(m, { type: 'bounce', power: Math.min(1, pw / 12), out: false });
      if (b.vy === 0) { b.vx *= 1 - dt * 3; b.vz *= 1 - dt * 3; }
    }
  }
  if (dead) return;
  // muy lejos (se fue de la pantalla): el punto se define igual
  if ((m.phase === 'rally') && (b.x < -9 || b.x > L + 9 || b.z < -7 || b.z > W + 7)) {
    const last = b.last ?? m.server;
    if (b.bounces >= 1) point(m, last, 'winner'); else point(m, last === 0 ? 1 : 0, 'out');
  }
}
const inCourt = (x: number, z: number) => x >= -0.08 && x <= L + 0.08 && z >= -0.08 && z <= W + 0.08;
// La pelota picó: adentro, afuera, en la cancha equivocada o el segundo pique.
function landed(m: TMatch) {
  const b = m.ball;
  if (m.phase === 'serve') { // se le cayó la pelota que tiró para arriba sin pegarle: la vuelve a tirar
    if (b.last === null) { m.phaseT = 0; b.held = true; b.tossed = false; b.vy = 0; }
    return;
  }
  const last = b.last ?? m.server, other: 0 | 1 = last === 0 ? 1 : 0, side = sideOfX(b.x);
  if (b.bounces === 0) {
    if (side === last || !inCourt(b.x, b.z)) {
      const out = side !== last; // afuera (o en la red y del lado del que pegó)
      if (b.serve) { fault(m, out ? 'out' : 'net'); return; }
      point(m, other, b.netted ? 'net' : out ? 'out' : 'wrong'); return;
    }
    b.bounces = 1; return;
  }
  point(m, last, 'winner'); // el segundo pique: punto del que pegó
}
function fault(m: TMatch, reason: 'out' | 'net') {
  const second = m.faults >= 1;
  emit(m, { type: 'fault', side: m.server, second });
  if (second) { m.faults = 0; point(m, m.server === 0 ? 1 : 0, 'double'); return; }
  m.faults = 1; m.lastPoint = null;
  m.phase = 'point'; m.phaseT = 0.9; // (un ratito y vuelve a sacar)
  void reason;
}
function point(m: TMatch, winner: 0 | 1, reason: PointReason) {
  if (m.phase !== 'rally' && m.phase !== 'serve') return;
  m.faults = 0;
  m.lastPoint = { winner, reason }; m.phase = 'point'; m.phaseT = 0; m.served++;
  m.points[winner]++;
  emit(m, { type: 'point', winner, reason });
  const p = m.points, l = winner === 0 ? 1 : 0;
  if (p[winner] >= 4 && p[winner] - p[l] >= 2) {
    m.games[winner]++; m.points = [0, 0]; m.server = m.server === 0 ? 1 : 0; m.served = 0;
    emit(m, { type: 'game', winner });
    if (m.games[winner] >= GAMES_TO_WIN) m.winner = winner;
  }
}
// Cómo se dice el resultado del game: 0, 15, 30, 40, iguales y ventaja.
export function pointsText(p: [number, number]): [string, string] {
  const N = ['0', '15', '30', '40'];
  if (p[0] >= 3 && p[1] >= 3) { if (p[0] === p[1]) return ['40', '40']; return p[0] > p[1] ? ['AD', '40'] : ['40', 'AD']; }
  return [N[Math.min(3, p[0])], N[Math.min(3, p[1])]];
}
export const isDeuce = (p: [number, number]) => p[0] >= 3 && p[0] === p[1];
// (un saque con falta: el mismo que saca vuelve a sacar sin sumar el punto)
export function isFaultPause(m: TMatch) { return m.phase === 'point' && m.lastPoint === null; }

function spark(m: TMatch, x: number, y: number, z: number, color: string, speed: number) {
  const a = m.rand() * Math.PI * 2, c = m.rand() * Math.PI * 2, s = speed * (0.5 + m.rand());
  m.particles.push({ x, y, z, vx: Math.cos(a) * s * 0.6, vy: Math.sin(a) * s + 1, vz: Math.cos(c) * s * 0.6, life: 0, max: 0.35 + m.rand() * 0.35, size: 0.06 + m.rand() * 0.07, color });
  if (m.particles.length > 220) m.particles.splice(0, m.particles.length - 220);
}

// ---------------------------------------------------------------- La máquina
// Calcula por dónde va a pasar la pelota (con el pique), va a un lugar donde le quede a la altura de la raqueta,
// carga la fuerza que eligió y suelta cuando la pelota llega. Cuanto más difícil, más rápido decide y corre, mejor
// calcula, más seguido pega fuerte y apunta lejos del rival.
export function predictBall(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; bounces: number }, steps: number, dt = 1 / 60) {
  let { x, y, z, vx, vy, vz, g, bounces } = b; const out: { x: number; y: number; z: number; t: number; bounces: number; vy: number }[] = [];
  for (let i = 1; i <= steps; i++) {
    vy -= g * dt; x += vx * dt; y += vy * dt; z += vz * dt;
    if (y < BR && vy < 0) { y = BR; vy = Math.min(BOUNCE_MAX, -vy * 0.55); vx *= BOUNCE_H; vz *= BOUNCE_H; g = G; bounces++; }
    out.push({ x, y, z, t: i * dt, bounces, vy });
  }
  return out;
}
function aiControl(m: TMatch, p: TPlayer, dt: number) {
  const lv = p.level ?? 0.6, b = m.ball, me = p.team, base = me === 0 ? 0 : L;
  const serving = m.phase === 'serve' && m.server === me;
  p.aiT -= dt;
  const coming = !b.held && m.phase === 'rally' && b.last !== me && b.last !== null;
  if (p.aiT <= 0) {
    p.aiT = 0.3 - lv * 0.2 + m.rand() * 0.08;
    if (coming && b.bounces < 2) {
      // el lugar: el primer punto de su lado donde la pelota pase a buena altura (mejor después del pique)
      const path = predictBall(b, 200), reach = reachOf(p.char) * 0.55, v = speedOf(p.char) * (0.7 + lv * 0.36);
      let best: { x: number; z: number } | null = null;
      for (const q of path) {
        if (sideOfX(q.x) !== me) continue;
        const okH = q.y > 0.45 && q.y < 2.6, after = q.bounces >= 1 || (!b.serve && Math.abs(q.x - NET_X) < 3);
        if (q.bounces >= 2) break;
        if (!okH || !after) continue;
        const need = Math.max(0, Math.hypot(q.x - p.x, q.z - p.z) - reach) / v;
        if (need <= q.t + 0.05) { best = { x: q.x, z: q.z }; break; }
      }
      if (!best) { const q = path.find(q => sideOfX(q.x) === me && q.bounces >= 1) ?? path[path.length - 1]; best = { x: q.x, z: q.z }; }
      const err = (1 - lv) * 1.4;
      p.tx = best.x - (me === 0 ? 0.35 : -0.35) + (m.rand() - 0.5) * err; p.tz = best.z + (m.rand() - 0.5) * err;
    } else if (!serving) { p.tx = base + (me === 0 ? -0.6 : 0.6) + (me === 0 ? 1 : -1) * (1 - lv) * 0.8; p.tz = W / 2 + (b.z - W / 2) * 0.3; }
  }
  // moverse
  if (serving) movePlayer(m, p, 0, 0, dt);
  else {
    const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    movePlayer(m, p, d > 0.25 ? dx / d : 0, d > 0.25 ? dz / d : 0, dt);
  }
  // la fuerza que eligió: más difícil, más seguido fuerte; apunta lejos del rival
  const opp = m.players[me === 0 ? 1 : 0];
  const ready = serving ? b.tossed : coming;
  if (ready && !p.charging && p.swingT <= 0) {
    const r = m.rand();
    p.aiPow = clamp(0.12 + Math.pow(r, 1.6 - lv) * (0.55 + lv * 0.45), 0.05, 0.98);
    p.aiDir = m.rand() < 0.35 + lv * 0.55 ? (opp.z < W / 2 ? 1 : -1) : m.rand() < 0.5 ? -1 : 1;
    if (m.rand() < 0.2) p.aiDir = 0;
    p.aiLate = (m.rand() - 0.5) * (1 - lv) * 0.22; // (se apura o se atrasa un poco al soltar)
    p.charging = true; p.holdT = 0;
  }
  if (p.charging) {
    p.holdT = Math.min(p.holdT + dt, p.aiPow * CHARGE_T); p.charge = chargeOf(p.holdT); // (la máquina no deja que la barra vuelva a empezar)
    if (!ready) { p.charging = false; p.holdT = 0; p.charge = 0; }
    else if (canHit(m, p)) {
      // suelta cuando la pelota va a llegar a la raqueta
      const look = 0.09 + p.aiLate, f = predictBall(b, Math.max(1, Math.round(look * 60))).pop()!;
      const reach = reachOf(p.char), d = Math.hypot((f.x - p.x) * 0.85, f.z - p.z);
      const goodH = serving ? b.vy < 0 && b.y < 3.0 : f.y < REACH_H - 0.3 && f.y > 0.25;
      if (d < reach * 0.8 && goodH) { p.charging = false; startSwing(m, p, p.aiPow, p.aiDir); }
    }
  }
  tryHit(m, p);
}

// ---------------------------------------------------------------- Mundial
// Un resultado simulado (en games) para los partidos que no se juegan.
export function tenisScore(rand: () => number): [number, number] { return [GAMES_TO_WIN, Math.floor(rand() * GAMES_TO_WIN)]; }
export const tenisCharName = (c: CharId) => CHARS[c].name;
