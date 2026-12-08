// Kombat Futbol: fútbol uno contra uno en 2D, de costado (como Head Ball 2), con los luchadores de Kombat Penales.
// Un arco a cada lado: el de la izquierda (lado 0) defiende el arco izquierdo y ataca el derecho. Dos tiempos de
// 1 minuto y medio (3 minutos en total); si terminan empatados, gol de oro (el primero que mete gana). La pelota cae del medio en cada saque y
// flota como en el espacio: poca gravedad y pica mucho. Los saltos de los luchadores también son de astronauta.
// Medidas en metros: x a lo largo de la cancha (0 a FIELD), y para arriba.
import { CHARS, SIZE, STATS, heightOf, type CharId, type Fighter, type StageId } from './kombat';
import { FINAL_END_AT, FINAL_SHOT_AT, newPenalties, type PenDeathType, type PenMatch } from './kombatPenalties';
import { startDeath, stepDeath } from './kombatBasket';

export const FIELD = 18; // largo de la cancha (de fondo a fondo)
export const GOAL_D = 1.6; // profundidad del arco (desde el fondo hasta la boca)
export const GOAL_H = 3.4; // alto del travesaño
export const BAR_T = 0.13; // grosor del travesaño
export const CEIL = 10.4; // techo invisible
export const BR = 0.42; // radio de la pelota
export const P_SCALE = 0.9; // los luchadores, un poco más chicos que el arco
export const HALF_T = 90; // cada tiempo: 1 minuto y medio (pedido del usuario; el partido dura 3 minutos)
export const BALL_G = 5.2; // gravedad de la pelota (flota)
export const BOUNCE = 0.86; // cuánto pica en el piso (mucho)
export const PGRAV = 8.5; // gravedad de los luchadores (salto de astronauta)
export const DROP_Y = 7.5; // de qué altura cae la pelota en cada saque
const MAX_V = 17;

export interface FInput { left: boolean; right: boolean; up: boolean; kick: boolean }
export const noFInput = (): FInput => ({ left: false, right: false, up: false, kick: false });
export interface FPlayer extends Fighter {
  team: 0 | 1; level: number | null; prevIn: FInput; kickCd: number; kicked: boolean;
  aiT: number; tx: number; wantKick: boolean; wantJump: boolean; airT: number; stepT: number;
  spinT: number; spinHit: boolean; // (el giro de 360° en el aire: cuánto le queda y si ya le pegó)
}
// last: el último que la tocó (con lo que sea); shot: el último que la pateó, cabeceó o le pegó girando (para saber si
// un gol es en contra); spike: viene del giro y el próximo pique en el piso no pierde fuerza.
// drop: es la pelota que cae del medio y todavía no picó (baja muy rápido y en el primer pique sale para un lado al azar).
export interface FBall { x: number; y: number; vx: number; vy: number; spin: number; last: 0 | 1 | null; shot: 0 | 1 | null; spike: boolean; drop: boolean; barCd: number }
export interface FParticle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
export type FPhase = 'intro' | 'kickoff' | 'play' | 'goal' | 'half' | 'end';
export type FEvent =
  | { type: 'whistle'; kind: 'kickoff' | 'half' | 'end' } | { type: 'voice'; half: 1 | 2 | 3 }
  | { type: 'kick'; side: 0 | 1; power: number } | { type: 'header'; side: 0 | 1 } | { type: 'touch'; side: 0 | 1; power: number }
  | { type: 'bounce'; power: number } | { type: 'post'; power: number } | { type: 'goal'; side: 0 | 1 }
  | { type: 'jump'; side: 0 | 1 } | { type: 'land'; side: 0 | 1 } | { type: 'steps'; side: 0 | 1 } | { type: 'golden' } | { type: 'end'; winner: 0 | 1 }
  | { type: 'spin'; side: 0 | 1 } | { type: 'spike'; side: 0 | 1; power: number } | { type: 'ownGoal'; side: 0 | 1 }
  | { type: 'finale'; loser: 0 | 1 } | { type: 'deathStart'; death: PenDeathType } | { type: 'burn' } | { type: 'scream' } | { type: 'boom'; death: PenDeathType } | { type: 'done' };
export interface FMatch {
  stage: StageId; players: [FPlayer, FPlayer]; ball: FBall;
  phase: FPhase; phaseT: number; time: number; clock: number; half: 1 | 2 | 3; // 3 = gol de oro
  score: [number, number]; lastGoal: 0 | 1 | null; winner: 0 | 1 | null;
  events: FEvent[]; rand: () => number; particles: FParticle[]; shake: number; netHit: [number, number]; // (cuándo se movió cada red: 0 el arco de la izquierda)
  // El final (como en Kombat Penales): el ovni le dispara al que perdió y explota. dm es el contenedor de la muerte
  // de Kombat Penales (sangre, huesos, chispas), en un marco local de 160 px por unidad con los pies del que perdió en 0, 0.
  dm: PenMatch; finale: { t: number; loser: 0 | 1; fired: boolean } | null; done: boolean; tick: number;
}
export const FINALE_DELAY = 1.2; // (después del silbato final, cuánto festeja el ganador antes de que llegue el ovni)

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const emit = (m: FMatch, e: FEvent) => { m.events.push(e); };
export function takeFutbolEvents(m: FMatch) { const e = m.events; m.events = []; return e; }
// Hacia dónde ataca cada uno: en el primer tiempo el de la izquierda (0) va hacia la derecha; en el segundo tiempo
// (y en el gol de oro) cambian de lado.
export const dirOf = (m: { half: number }, team: 0 | 1) => ((team === 0) !== (m.half >= 2) ? 1 : -1);
export const hOf = (p: { char: CharId }) => heightOf(p) * P_SCALE;
export const rOf = (p: { char: CharId }) => 0.4 * Math.min(1.3, SIZE[p.char]) * P_SCALE;
export const speedOf = (c: CharId) => 4.2 + STATS[c].speed / 100 * 2.8;
export const jumpOf = (c: CharId) => 6.0 + STATS[c].jump / 100 * 1.8;
const kickOf = (c: CharId) => 10 + STATS[c].strength / 100 * 5;
export const isHuman = (p: FPlayer) => p.level === null;
const startX = (m: { half: number }, team: 0 | 1) => (dirOf(m, team) > 0 ? FIELD * 0.28 : FIELD * 0.72);

function newPlayer(team: 0 | 1, char: CharId, level: number | null): FPlayer {
  return {
    side: team, char, x: team === 0 ? FIELD * 0.28 : FIELD * 0.72, y: 0, vx: 0, vy: 0, facing: team === 0 ? 1 : -1, ground: true, action: 'idle', actionT: 0,
    kickT: 0, kickKind: 'normal', kickHit: false, slideT: 0, charge: 0, kickPow: 1, jumps: 0, headT: 0, stun: 0, stunKind: 'none', poison: 0, inv: 0, stamina: 100, power: 0, cd: 0,
    abilityT: 0, abilityHit: false, burst: 0, burstT: 0, powers: {}, prev: { left: false, right: false, up: false, down: false, kick: false, ability: false }, taps: [], goals: 0, restT: 0,
    team, level, prevIn: noFInput(), kickCd: 0, kicked: false, aiT: 0, tx: 0, wantKick: false, wantJump: false, airT: 0, stepT: 0, spinT: 0, spinHit: false,
  };
}
export function newFutbol(stage: StageId, chars: [CharId, CharId], levels: [number | null, number | null], rand: () => number = Math.random): FMatch {
  const m: FMatch = {
    stage, players: [newPlayer(0, chars[0], levels[0]), newPlayer(1, chars[1], levels[1])],
    ball: { x: FIELD / 2, y: DROP_Y, vx: 0, vy: 0, spin: 0, last: null, shot: null, spike: false, drop: true, barCd: 0 },
    phase: 'intro', phaseT: 0, time: 0, clock: HALF_T, half: 1, score: [0, 0], lastGoal: null, winner: null,
    events: [], rand, particles: [], shake: 0, netHit: [-9, -9],
    dm: newPenalties(stage, chars, rand), finale: null, done: false, tick: 0,
  };
  resetKickoff(m);
  return m;
}
// Cada uno a su mitad y la pelota arriba, en el medio, quieta (cae cuando arranca el saque).
function resetKickoff(m: FMatch) {
  for (const p of m.players) {
    p.x = startX(m, p.team); p.y = 0; p.vx = 0; p.vy = 0; p.ground = true; p.facing = dirOf(m, p.team); p.kickT = 0; p.kickCd = 0; p.kicked = false; p.airT = 0; p.spinT = 0;
    p.action = 'idle'; p.actionT = 0; p.tx = p.x; p.wantJump = false; p.wantKick = false;
  }
  dropBall(m);
}
// La pelota vuelve arriba en el medio y cae (en cada saque y después de un gol en contra): baja muy rápido, derecho,
// y en el primer pique sale para un lado al azar (pedido del usuario).
export const DROP_V = 15; // (velocidad con la que baja)
function dropBall(m: FMatch) {
  const b = m.ball; b.x = FIELD / 2; b.y = DROP_Y; b.vx = 0; b.vy = -DROP_V; b.last = null; b.shot = null; b.spike = false; b.drop = true; b.barCd = 0;
}

// ---------------------------------------------------------------- El paso
export function stepFutbol(m: FMatch, inputs: [FInput, FInput], dt: number) {
  m.time += dt; m.phaseT += dt; m.shake = Math.max(0, m.shake - dt * 3);
  for (const pt of m.particles) { pt.life += dt; pt.vy -= 3 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  m.particles = m.particles.filter(pt => pt.life < pt.max);
  switch (m.phase) {
    case 'intro':
      for (const p of m.players) idle(m, p, dt);
      if (m.phaseT > 2.4) { startKickoff(m); emit(m, { type: 'voice', half: 1 }); }
      break;
    case 'kickoff':
      for (const p of m.players) idle(m, p, dt);
      if (m.phaseT > 1) { m.phase = 'play'; m.phaseT = 0; }
      break;
    case 'play':
      m.tick++; // (se alterna quién se mueve primero en cada paso, para que ninguno de los dos tenga ventaja)
      for (const p of m.tick % 2 ? [m.players[1], m.players[0]] : m.players) { if (isHuman(p)) control(m, p, inputs[p.team], dt); else aiControl(m, p, dt); }
      separate(m);
      for (let k = 0; k < 3; k++) moveBall(m, dt / 3);
      if (m.half < 3 && m.phase === 'play') {
        m.clock = Math.max(0, m.clock - dt);
        if (m.clock <= 0) endHalf(m);
      }
      break;
    case 'goal':
      for (const p of m.players) { idle(m, p, dt); p.action = m.lastGoal === p.team ? 'celebrate' : 'sad'; }
      for (let k = 0; k < 2; k++) moveBall(m, dt / 2, true);
      if (m.phaseT > 2.6) {
        if (m.winner !== null) finish(m);
        else if (m.clock <= 0 && m.half < 3) endHalf(m);
        else { resetKickoff(m); startKickoff(m); }
      }
      break;
    case 'half':
      for (const p of m.players) idle(m, p, dt);
      if (m.phaseT > 3.2) { resetKickoff(m); startKickoff(m); emit(m, { type: 'voice', half: m.half }); }
      break;
    case 'end': {
      for (const p of m.players) { idle(m, p, dt); p.action = p.team === m.winner ? 'celebrate' : 'sad'; }
      for (let k = 0; k < 2; k++) moveBall(m, dt / 2, true);
      // el ovni de Kombat Penales le dispara al que perdió (misma animación y mismos sonidos)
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
function startKickoff(m: FMatch) { m.phase = 'kickoff'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'kickoff' }); }
// Se terminó un tiempo: entretiempo, final o (si empatan) gol de oro.
function endHalf(m: FMatch) {
  if (m.half === 1) { m.half = 2; m.clock = HALF_T; m.phase = 'half'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'half' }); return; }
  if (m.score[0] === m.score[1]) { m.half = 3; m.clock = 0; m.phase = 'half'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'half' }); emit(m, { type: 'golden' }); return; }
  m.winner = m.score[0] > m.score[1] ? 0 : 1; finish(m);
}
function finish(m: FMatch) { m.phase = 'end'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'end' }); emit(m, { type: 'end', winner: m.winner! }); }

function setAction(p: FPlayer, a: FPlayer['action'], dt: number) { if (p.action !== a) { p.action = a; p.actionT = 0; } else p.actionT += dt; }
function gravityP(m: FMatch, p: FPlayer, dt: number) {
  if (!p.ground || p.vy > 0) {
    p.vy -= PGRAV * dt; p.y += p.vy * dt; p.airT += dt;
    if (p.y <= 0) { p.y = 0; p.ground = true; if (p.vy < -3) { emit(m, { type: 'land', side: p.team }); dust(m, p.x, 6); } p.vy = 0; p.airT = 0; } else p.ground = false;
  }
}
function idle(m: FMatch, p: FPlayer, dt: number) {
  p.vx *= Math.max(0, 1 - dt * 10); p.x += p.vx * dt; bounds(p); gravityP(m, p, dt);
  p.kickT = Math.max(0, p.kickT - dt); if (m.phase !== 'end') p.facing = dirOf(m, p.team);
  if (p.action !== 'celebrate' && p.action !== 'sad') setAction(p, p.ground ? 'idle' : 'float', dt); else p.actionT += dt;
}
function bounds(p: FPlayer) { const r = rOf(p); p.x = clamp(p.x, GOAL_D * 0.35 + r, FIELD - GOAL_D * 0.35 - r); }

// ---------------------------------------------------------------- La persona
function control(m: FMatch, p: FPlayer, i: FInput, dt: number) {
  const dx = (i.right ? 1 : 0) - (i.left ? 1 : 0);
  movePlayer(m, p, dx, dt);
  if (i.up && !p.prevIn.up && p.ground) jump(m, p);
  if (i.kick && !p.prevIn.kick) { if (p.ground) startKick(p); else startSpin(m, p); } // (en el aire: el giro)
  p.prevIn = { ...i };
}
function movePlayer(m: FMatch, p: FPlayer, dx: number, dt: number) {
  const v = speedOf(p.char) * (p.level === null ? 1 : 0.66 + p.level * 0.42) * (p.ground ? 1 : 0.8);
  p.vx += (dx * v - p.vx) * Math.min(1, dt * (p.ground ? 14 : 4)); // (en el aire cuesta cambiar de dirección: flota)
  p.x += p.vx * dt; bounds(p); gravityP(m, p, dt);
  if (p.spinT > 0) { p.spinT = Math.max(0, p.spinT - dt); p.facing = dirOf(m, p.team); } // girando, va hacia el arco rival
  else if (dx !== 0) p.facing = dx > 0 ? 1 : -1; // mira para donde corre
  p.kickCd = Math.max(0, p.kickCd - dt);
  if (p.kickT > 0) { p.kickT = Math.max(0, p.kickT - dt); if (p.kickT === 0) p.kicked = false; }
  const running = p.ground && Math.abs(p.vx) > 0.6;
  if (running) { p.stepT -= dt; if (p.stepT <= 0) { emit(m, { type: 'steps', side: p.team }); p.stepT = 0.9; } } else p.stepT = 0;
  setAction(p, p.kickT > 0 ? 'kick' : !p.ground ? 'float' : running ? 'run' : 'idle', dt);
}
function jump(m: FMatch, p: FPlayer) { p.vy = jumpOf(p.char); p.ground = false; p.airT = 0; emit(m, { type: 'jump', side: p.team }); dust(m, p.x, 4); }
export const KICK_T = 0.32;
function startKick(p: FPlayer) { if (p.kickCd > 0) return; p.kickT = KICK_T; p.kickCd = 0.42; p.kicked = false; p.kickKind = 'normal'; }
// El giro (pedido del usuario): saltando, la barra espaciadora hace dar una vuelta de 360° hacia el arco rival; si
// la pelota está cerca, le pega para abajo y adelante, más fuerte, y pica más alto.
export const SPIN_T = 0.45;
function startSpin(m: FMatch, p: FPlayer) {
  if (p.spinT > 0 || p.kickCd > 0) return;
  p.spinT = SPIN_T; p.spinHit = false; p.kickCd = 0.55; p.kickT = 0; p.facing = dirOf(m, p.team);
  emit(m, { type: 'spin', side: p.team });
}

// ---------------------------------------------------------------- La pelota
function moveBall(m: FMatch, dt: number, dead = false) {
  const b = m.ball;
  b.barCd = Math.max(0, b.barCd - dt);
  b.vy -= BALL_G * dt;
  b.vx *= 1 - dt * 0.12; // (casi sin roce: flota)
  b.x += b.vx * dt; b.y += b.vy * dt; b.spin += b.vx * dt / BR;
  // el piso: pica mucho
  if (b.y < BR) {
    b.y = BR;
    if (b.vy < 0) {
      const pw = -b.vy, k = b.drop ? 0.62 : b.spike ? 1.05 : BOUNCE; // (la del giro pica sin perder fuerza)
      b.spike = false; b.vy = pw > 0.9 ? pw * k : 0; b.vx *= 0.96; if (pw > 1.5) emit(m, { type: 'bounce', power: Math.min(1, pw / 10) });
      if (b.drop) { b.drop = false; b.vx = (m.rand() < 0.5 ? -1 : 1) * (2.5 + m.rand() * 4.5); } // la del medio: rebota para un lado al azar
    }
  }
  if (b.y > CEIL - BR && b.vy > 0) { b.y = CEIL - BR; b.vy = -b.vy * 0.7; }
  // las paredes de atrás de los arcos
  if (b.x < BR && b.vx < 0) { b.x = BR; b.vx = -b.vx * 0.55; }
  if (b.x > FIELD - BR && b.vx > 0) { b.x = FIELD - BR; b.vx = -b.vx * 0.55; }
  crossbars(m);
  if (dead) return;
  // gol: la pelota entera adentro del arco, debajo del travesaño
  if (b.y < GOAL_H - BAR_T && (b.x < GOAL_D - BR * 0.9 || b.x > FIELD - GOAL_D + BR * 0.9)) {
    const left = b.x < FIELD / 2; // el gol es del que ataca ese arco
    goal(m, dirOf(m, 0) === (left ? -1 : 1) ? 0 : 1, left); return;
  }
  for (const p of m.tick % 2 ? [m.players[1], m.players[0]] : m.players) touchPlayer(m, p); // (también alternado)
}
// El travesaño de cada arco: la pelota rebota arriba, abajo o en la punta.
function crossbars(m: FMatch) {
  const b = m.ball;
  for (const left of [true, false]) {
    const x0 = left ? 0 : FIELD - GOAL_D, x1 = left ? GOAL_D : FIELD, y = GOAL_H;
    const cx = clamp(b.x, x0, x1), cy = y, dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy), min = BR + BAR_T / 2;
    if (d >= min || d === 0) continue;
    const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
    b.x = cx + nx * min; b.y = cy + ny * min;
    if (vn < 0) {
      b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny;
      if (b.barCd <= 0 && -vn > 1.2) { emit(m, { type: 'post', power: Math.min(1, -vn / 9) }); m.netHit[left ? 0 : 1] = m.time; b.barCd = 0.25; }
    }
  }
}
function goal(m: FMatch, side: 0 | 1, left: boolean) {
  if (m.phase !== 'play') return;
  const b0 = m.ball, owner = b0.shot ?? b0.last;
  if (owner !== null && owner !== side) { // gol en contra (pedido del usuario): no vale y cae otra pelota del medio
    m.netHit[left ? 0 : 1] = m.time;
    for (let k = 0; k < 16; k++) spark(m, b0.x, b0.y, '#f87171', 3);
    emit(m, { type: 'ownGoal', side: owner });
    dropBall(m); return;
  }
  m.score[side]++; m.players[side].goals = m.score[side]; m.lastGoal = side;
  m.phase = 'goal'; m.phaseT = 0; m.shake = 0.6; m.netHit[left ? 0 : 1] = m.time;
  const b = m.ball; b.vx *= 0.3; b.vy = Math.min(b.vy, 0);
  if (m.half === 3) m.winner = side;
  for (let k = 0; k < 30; k++) spark(m, b.x, b.y, k % 2 ? '#fde047' : '#ffffff', 4);
  emit(m, { type: 'goal', side });
}
// El luchador como una cápsula (del piso a la cabeza): la pelota rebota con lo que traiga el cuerpo; arriba es
// cabezazo (sale para el arco rival); con la patada armada, el pie le pega fuerte.
function touchPlayer(m: FMatch, p: FPlayer) {
  const b = m.ball, h = hOf(p), r = rOf(p), d = p.facing; // (patea y cabecea para donde mira)
  // el giro: le pega a la pelota que esté alrededor del cuerpo, para abajo y adelante
  if (p.spinT > 0 && !p.spinHit) {
    const cy = p.y + h * 0.5;
    if (Math.hypot(b.x - p.x, b.y - cy) < r + BR + 0.85 && b.y > p.y - 0.2) {
      const pow = kickOf(p.char) * 1.3 * (p.level === null ? 1 : 0.85 + p.level * 0.2);
      b.vx = d * pow * 0.9; b.vy = -pow * 0.5; b.x = p.x + d * (r + BR + 0.1); b.y = Math.max(BR, Math.min(b.y, cy));
      b.last = p.team; b.drop = false; b.shot = p.team; b.spike = true; p.spinHit = true;
      emit(m, { type: 'spike', side: p.team, power: pow / 18 });
      for (let k = 0; k < 18; k++) spark(m, b.x, b.y, k % 2 ? '#fde047' : '#ffffff', 3.5);
      m.shake = Math.max(m.shake, 0.25); limit(b); return;
    }
  }
  // la patada: el pie adelante, desde el piso hasta la rodilla
  if (p.kickT > 0 && !p.kicked && p.kickT < KICK_T - 0.04) {
    const fx = p.x + d * (r + 0.35), fy = p.y + h * 0.22;
    if (Math.hypot(b.x - fx, (b.y - fy) * 0.8) < BR + 0.55 && (b.x - p.x) * d > -0.15) {
      const pow = kickOf(p.char) * (p.level === null ? 1 : 0.85 + p.level * 0.2), high = b.y > p.y + h * 0.5;
      let ang = high ? 0.18 : 0.42 + (p.ground ? 0 : -0.15); // de volea sale más tendida
      if (p.level !== null && m.rand() < p.level * 0.85) ang = aimAngle(b.x, b.y, d, pow) ?? ang; // la máquina apunta al arco (más seguido cuanto más difícil)
      const err = p.level === null ? 0 : (m.rand() - 0.5) * (1 - p.level) * 0.7;
      b.vx = d * Math.cos(ang + err) * pow + p.vx * 0.3; b.vy = Math.sin(ang + err) * pow + Math.max(0, p.vy) * 0.3;
      b.x = fx + d * (BR + 0.1); b.last = p.team; b.drop = false; b.shot = p.team; b.spike = false; p.kicked = true;
      emit(m, { type: 'kick', side: p.team, power: pow / 15 });
      for (let k = 0; k < 8; k++) spark(m, b.x, b.y, '#ffffff', 2.2);
      limit(b); return;
    }
  }
  const segA = p.y + r, segB = p.y + h - r * 0.9, cy = clamp(b.y, segA, segB), dx = b.x - p.x, dy = b.y - cy, dist = Math.hypot(dx, dy), min = BR + r;
  if (dist >= min) return;
  const nx = dist > 1e-4 ? dx / dist : -d, ny = dist > 1e-4 ? dy / dist : 0;
  b.x = p.x + nx * min; b.y = cy + ny * min;
  const rvx = b.vx - p.vx, rvy = b.vy - p.vy, vn = rvx * nx + rvy * ny;
  const head = b.y > p.y + h * 0.72 && ny > 0.25;
  if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; }
  if (head) { // cabezazo: sube y va para el arco rival
    b.vy = Math.max(b.vy, 4.5 + Math.max(0, p.vy) * 0.7); b.vx += d * (2.6 + (p.ground ? 0 : 1.6)); p.headT = 0.2; b.shot = p.team; b.spike = false;
    if (-vn > 0.8) emit(m, { type: 'header', side: p.team });
  } else {
    b.vx += p.vx * 0.35; // empuja la pelota con el cuerpo
    if (-vn > 1.5) emit(m, { type: 'touch', side: p.team, power: Math.min(1, -vn / 10) });
  }
  b.last = p.team; b.drop = false; limit(b);
}
// El ángulo para que la pelota llegue a la boca del arco rival a media altura (o null si no llega).
function aimAngle(x: number, y: number, d: number, v: number): number | null {
  const D = Math.abs((d > 0 ? FIELD - GOAL_D : GOAL_D) - x); let best: number | null = null, err = 1e9;
  for (let a = 0.04; a < 1.2; a += 0.02) {
    const c = Math.cos(a), t = D / (v * c), yy = y + v * Math.sin(a) * t - 0.5 * BALL_G * t * t, e = Math.abs(yy - GOAL_H * 0.45);
    if (yy > BR && yy < GOAL_H - 0.5 && e < err) { err = e; best = a; }
  }
  return best;
}
function limit(b: FBall) { const v = Math.hypot(b.vx, b.vy); if (v > MAX_V) { b.vx *= MAX_V / v; b.vy *= MAX_V / v; } }
// Los dos luchadores no se atraviesan (salvo que uno pase por arriba del otro).
function separate(m: FMatch) {
  const [a, c] = m.players, ra = rOf(a), rc = rOf(c), dx = c.x - a.x, need = ra + rc;
  if (Math.abs(dx) >= need) return;
  const top = Math.min(a.y + hOf(a), c.y + hOf(c)), bot = Math.max(a.y, c.y);
  if (top - bot < 0.5) return; // uno está arriba del otro
  const push = (need - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
  a.x -= push; c.x += push; bounds(a); bounds(c);
}
function spark(m: FMatch, x: number, y: number, color: string, speed: number) {
  const a = m.rand() * Math.PI * 2, s = speed * (0.5 + m.rand());
  m.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, life: 0, max: 0.4 + m.rand() * 0.4, size: 0.06 + m.rand() * 0.07, color });
  if (m.particles.length > 200) m.particles.splice(0, m.particles.length - 200);
}
function dust(m: FMatch, x: number, n: number) {
  for (let k = 0; k < n; k++) m.particles.push({ x: x + (m.rand() - 0.5) * 0.6, y: 0.05, vx: (m.rand() - 0.5) * 1.6, vy: 0.3 + m.rand() * 0.6, life: 0, max: 0.6 + m.rand() * 0.5, size: 0.1 + m.rand() * 0.1, color: '#e7e5e4' });
}

// ---------------------------------------------------------------- La máquina
// Se pone detrás de la pelota (del lado de su arco) para empujarla y patearla hacia el arco rival; si la pelota
// se le escapa para atrás, vuelve a defender. Salta para cabecear cuando la pelota viene alta y cerca. Cuanto más
// difícil, menos tarda en decidir, mejor calcula y más rápido corre.
export function predictBall(m: FMatch, t: number) {
  const b = m.ball; let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
  for (let s = 0; s < t; s += 1 / 30) {
    vy -= BALL_G / 30; vx *= 1 - 0.12 / 30; x += vx / 30; y += vy / 30;
    if (y < BR) { y = BR; vy = Math.abs(vy) * BOUNCE; }
    if (x < BR) { x = BR; vx = -vx * 0.55; } if (x > FIELD - BR) { x = FIELD - BR; vx = -vx * 0.55; }
  }
  return { x, y };
}
function aiControl(m: FMatch, p: FPlayer, dt: number) {
  const lv = p.level ?? 0.6, b = m.ball, d = dirOf(m, p.team), own = d > 0 ? GOAL_D : FIELD - GOAL_D, h = hOf(p);
  p.aiT -= dt;
  if (p.aiT <= 0) {
    p.aiT = 0.26 - lv * 0.18 + m.rand() * 0.06;
    const look = 0.25 + lv * 0.25, f = predictBall(m, look), behind = (f.x - p.x) * d < 0.1; // la pelota quedó entre él y su arco
    const danger = Math.abs(f.x - own) < FIELD * 0.38;
    if (behind) p.tx = f.x - d * (0.9 + rOf(p)); // vuelve a ponerse detrás de la pelota
    else if (!danger && Math.abs(f.x - p.x) > FIELD * 0.45 && m.rand() > lv) p.tx = own + d * 4.5; // espera atrás
    else p.tx = f.x - d * (BR + rOf(p) * 0.6);
    // la pelota viene derecho a su arco: se para en la boca del arco (de arquero)
    const coming = b.vx * d < -3 && Math.abs(f.x - own) < FIELD * 0.45 && m.rand() < 0.35 + lv * 0.6;
    if (coming && !(behind && Math.abs(b.x - p.x) < 1)) p.tx = own + d * (0.9 + rOf(p));
    p.tx = clamp(p.tx, 0, FIELD);
    // si la pelota quedó atrás y baja, pegada a él, la salta por arriba (así no la empuja contra su propio arco)
    p.wantJump = behind && p.ground && Math.abs(b.x - p.x) < 1.7 && b.y < 1.3 && m.rand() < 0.3 + lv * 0.6;
    if (p.wantJump) p.wantKick = false;
    else {
      // patear: la pelota adelante, baja y cerca
      const front = (b.x - p.x) * d, near = p.facing === d && front > 0 && front < rOf(p) + 1.1 && b.y < p.y + h * 0.75;
      p.wantKick = near && m.rand() < 0.45 + lv * 0.5;
      // saltar: la pelota alta y cerca (para cabecear o tapar)
      const high = b.y > p.y + h * 0.9 && b.y < p.y + h + 3.2, close = Math.abs(f.x - p.x) < 1.2 + lv * 0.4;
      p.wantJump = p.ground && high && close && !behind && m.rand() < 0.25 + lv * 0.55;
    }
  }
  aiMove(m, p, dt);
}
function aiMove(m: FMatch, p: FPlayer, dt: number) {
  const dx = p.tx - p.x, move = Math.abs(dx) > 0.2 ? Math.sign(dx) : 0;
  movePlayer(m, p, move, dt);
  if (!move) p.facing = dirOf(m, p.team); // quieto, se da vuelta hacia el arco rival
  if (p.wantJump && p.ground) { jump(m, p); p.wantJump = false; }
  if (p.wantKick) { startKick(p); p.wantKick = false; }
  // en el aire, con la pelota cerca y del lado del arco rival: a veces hace el giro (más seguido cuanto más difícil)
  const lv = p.level ?? 0.6, b = m.ball, d = dirOf(m, p.team), h = hOf(p);
  if (!p.ground && p.spinT === 0 && p.kickCd === 0 && Math.hypot(b.x - p.x, b.y - (p.y + h * 0.5)) < rOf(p) + BR + 0.7 && (b.x - p.x) * d > -0.3 && m.rand() < 0.03 + lv * 0.08) startSpin(m, p);
}

// ---------------------------------------------------------------- Mundial
// Un resultado de fútbol simulado para los partidos que no se juegan (el ganador mete de 1 a 5).
export function futbolScore(rand: () => number): [number, number] {
  const w = 1 + Math.floor(rand() * 5); return [w, Math.floor(rand() * w)];
}
export const clockText = (s: number) => { const t = Math.ceil(Math.max(0, s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const futbolCharName = (c: CharId) => CHARS[c].name;
