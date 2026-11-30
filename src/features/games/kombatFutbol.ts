// Kombat Football 2.5D: la lógica del partido (sin dibujo ni React). La cancha está en metros, en coordenadas de
// mundo (x a lo ancho, z a lo largo; el arco del equipo 0 en el primer tiempo está en z = 0) y se dibuja con la
// cámara de Kombat Basket (kombatFutbolArt.ts). Sobre la cancha hay una grilla de lugares (los círculos del piso,
// 5 × 5 por defecto): los jugadores van de un lugar a otro corriendo, en tiempo real, todos a la vez.
//
// Cada equipo son cuatro luchadores iguales (el que eligió la persona): un defensor, un mediocampista, un delantero y
// el arquero. La persona maneja uno por vez; los demás los mueve la máquina según su función.
//
// Un solo botón para pasar y patear: mientras se aprieta se llena la barra (por tiempo real: el 50 % en
// BAR.half segundos y el 100 % en BAR.full); al soltar, hasta el 50 % es un PASE (corto, medio o largo según la
// fuerza) y desde ahí un REMATE al arco (a una de las seis zonas de Kombat Penales). La máquina usa la misma barra:
// "aprieta" y suelta cuando llega a la fuerza que eligió, con sus errores.
import { SIZE, STATS, type CharId, type StageId } from './kombat';

// ---------------------------------------------------------------- Medidas (todo configurable)
export const FIELD = { hw: 15, len: 54 }; // media cancha a lo ancho (x de −15 a 15) y el largo (z de 0 a 54)
export const GOAL = { w: 8, h: 3.2, depth: 1.9, post: 0.12 }; // los arcos (a la escala de los luchadores)
export const BALL_R = 0.26;
export const G = 10.5; // la gravedad de la pelota
export const HALF = 90; // segundos de cada tiempo
export const BAR = { half: 0.45, full: 0.9, hold: 0.25 }; // la barra: 50 % y 100 % (segundos); con 100 % patea sola después de hold
export const PASS_ZONES = { short: 0.2, mid: 0.35 }; // pase corto hasta 20 %, medio hasta 35 %, largo hasta 50 %
export const SHOT_ZONES = { normal: 0.7, strong: 0.9 }; // remate normal hasta 70 %, potente hasta 90 %, máxima potencia
export const STEAL_R = 1.9, PURSUE_R = 6.5, SLIDE = { speed: 9.5, time: 0.38, reach: 1.35 };
export interface GridConf { cols: number; rows: number; x: number; z0: number; z1: number } // x: hasta dónde a lo ancho (fracción); z0/z1: primera y última fila (fracción del largo)
export const DEFAULT_GRID: GridConf = { cols: 5, rows: 5, x: 0.72, z0: 0.15, z1: 0.85 };
export interface Node { i: number; col: number; row: number; x: number; z: number }
export function makeGrid(c: GridConf = DEFAULT_GRID): Node[] {
  const out: Node[] = [];
  for (let row = 0; row < c.rows; row++) for (let col = 0; col < c.cols; col++) {
    const x = c.cols > 1 ? (-1 + (2 * col) / (c.cols - 1)) * FIELD.hw * c.x : 0;
    const z = FIELD.len * (c.rows > 1 ? c.z0 + ((c.z1 - c.z0) * row) / (c.rows - 1) : 0.5);
    out.push({ i: out.length, col, row, x, z });
  }
  return out;
}

// ---------------------------------------------------------------- Tipos
export type Role = 'gk' | 'def' | 'mid' | 'fwd';
export const ROLES: Role[] = ['def', 'mid', 'fwd', 'gk'];
export const ROLE_NAME: Record<Role, string> = { gk: 'Arquero', def: 'Defensor', mid: 'Mediocampista', fwd: 'Delantero' };
export type PAction = 'idle' | 'run' | 'charge' | 'kick' | 'slide' | 'stun' | 'keeper' | 'dive' | 'save' | 'celebrate' | 'sad';
export interface Dive { t: number; dur: number; x0: number; y0: number; tx: number; ty: number; save: boolean; shot: number }
export interface FPlayer {
  id: number; team: 0 | 1; role: Role; char: CharId;
  x: number; z: number; vx: number; vz: number; hx: number; hz: number; // posición, velocidad y hacia dónde mira (en el piso)
  tx: number; tz: number; node: number | null; // adónde va (un lugar de la grilla, o un punto)
  action: PAction; actionT: number; kickT: number; stun: number; cool: number; slideT: number; sdx: number; sdz: number;
  noBall: number; // un ratito sin poder tocar la pelota (después de patear o de perderla)
  charge: number | null; // cuándo empezó a cargar la barra (tiempo del partido), o null
  aim: { col: -1 | 0 | 1 | null; row: 0 | 1 | null }; aimDir: [number, number] | null; passTo: number | null; // a dónde apunta (remate / pase)
  pursue: number; thinkT: number; turbo: boolean; stamina: number; idleT: number; // idleT: segundos sin tocar las flechas (la persona)
  dive: Dive | null; holdT: number; seen: number; reactT: number; // el arquero: cuánto tiene la pelota, el último remate que vio y cuánto lleva reaccionando
  want: number; // la máquina: hasta qué fuerza carga la barra
  lift: number; // altura (saltos del arquero)
}
export type BallState = 'held' | 'free' | 'pass' | 'shot' | 'dead';
export interface FBall {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number;
  owner: number | null; state: BallState; receiver: number | null; last: number | null; lastTeam: 0 | 1 | null;
  shot: { team: 0 | 1; power: number; id: number; by: number } | null; touchT: number;
}
export interface FTeam { char: CharId; goals: number; human: boolean; level: number; ctrl: number; stats: TeamStats }
export interface TeamStats { passes: number; passesOk: number; shots: number; onTarget: number; saves: number; steals: number }
export type FPhase = 'intro' | 'play' | 'goal' | 'out' | 'half' | 'end';
export interface FInput { up: boolean; down: boolean; left: boolean; right: boolean; kick: boolean; steal: boolean; slide: boolean; swap: boolean; turbo: boolean }
export const noFInput = (): FInput => ({ up: false, down: false, left: false, right: false, kick: false, steal: false, slide: false, swap: false, turbo: false });
export type FEvent =
  | { type: 'kick'; kind: 'pass' | 'shot'; power: number; side: 0 | 1; zone: 'short' | 'mid' | 'long' | 'normal' | 'strong' | 'max' }
  | { type: 'touch' } | { type: 'control'; side: 0 | 1; intercept: boolean } | { type: 'steal'; ok: boolean; side: 0 | 1 } | { type: 'slide'; side: 0 | 1 }
  | { type: 'bounce'; power: number } | { type: 'post'; bar: boolean } | { type: 'save'; side: 0 | 1; parry: boolean }
  | { type: 'goal'; side: 0 | 1; scorer: CharId; own: boolean; role: Role } | { type: 'out' } | { type: 'switch'; side: 0 | 1 }
  | { type: 'whistle'; kind: 'kickoff' | 'half' | 'end' } | { type: 'halftime' } | { type: 'penalties' };
export interface FMatch {
  stage: StageId; chars: [CharId, CharId]; teams: [FTeam, FTeam]; players: FPlayer[]; ball: FBall; grid: Node[]; gridConf: GridConf;
  time: number; clock: number; half: 1 | 2; phase: FPhase; phaseT: number; introLen: number;
  kickoff: 0 | 1; winner: 0 | 1 | null; penalties: boolean; restart: { team: 0 | 1; x: number; z: number; gk: boolean } | null;
  net: { goal: 0 | 1; t: number; x: number; y: number } | null; // la red que se sacude (goal: 0 = el de z 0, 1 = el de z len)
  shotN: number; rand: () => number; events: FEvent[]; armed: [boolean, boolean]; prev: [FInput, FInput]; cmd: [{ node?: number; mate?: number; foe?: number } | null, { node?: number; mate?: number; foe?: number } | null];
}

// ---------------------------------------------------------------- Ayudas
const hyp = Math.hypot;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const speedOf = (c: CharId) => 5.2 * (0.72 + STATS[c].speed / 100 * 0.5) / Math.pow(SIZE[c], 0.3); // (los petizos corren más)
export const kickPowerOf = (c: CharId) => (0.8 + STATS[c].strength / 100 * 0.35) * Math.pow(SIZE[c], 0.35); // (los grandotes pegan más fuerte)
export const reachOf = (c: CharId) => 0.75 + 0.25 * SIZE[c]; // hasta dónde llega con el pie
// Hacia dónde ataca cada equipo (+1: hacia z = len). En el segundo tiempo cambian de lado.
export const attackDir = (m: FMatch, t: 0 | 1): 1 | -1 => ((t === 0) !== (m.half === 2) ? 1 : -1);
export const goalZ = (m: FMatch, t: 0 | 1) => (attackDir(m, t) > 0 ? FIELD.len : 0); // el arco al que ataca t
export const ownGoalZ = (m: FMatch, t: 0 | 1) => (attackDir(m, t) > 0 ? 0 : FIELD.len);
// La cámara mira siempre hacia donde ataca el equipo 0: "arriba" en la pantalla es hacia ese arco.
export const camDir = (m: FMatch) => attackDir(m, 0);
// De la pantalla (derecha, arriba) al piso (x, z). Con la cámara mirando a +z, la derecha de la pantalla es −x.
export const screenToWorld = (m: FMatch, sx: number, sy: number): [number, number] => { const c = camDir(m); return [-sx * c, sy * c]; };
export const carrier = (m: FMatch) => (m.ball.owner === null ? null : m.players[m.ball.owner]);
export const ctrlOf = (m: FMatch, t: 0 | 1) => m.players[m.teams[t].ctrl];
export const isHuman = (m: FMatch, t: 0 | 1) => m.teams[t].human;
const busy = (p: FPlayer) => p.stun > 0 || p.slideT > 0 || p.dive !== null;
export const nearestNode = (m: FMatch, x: number, z: number) => { let b = m.grid[0], bd = 1e9; for (const n of m.grid) { const d = hyp(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } return b; };
const emit = (m: FMatch, e: FEvent) => { m.events.push(e); };
export const takeEvents = (m: FMatch) => { const e = m.events; m.events = []; return e; };
export const barPower = (m: FMatch, p: FPlayer) => (p.charge === null ? 0 : clamp((m.time - p.charge) / BAR.full, 0, 1));
export const passZone = (k: number): 'short' | 'mid' | 'long' => (k <= PASS_ZONES.short ? 'short' : k <= PASS_ZONES.mid ? 'mid' : 'long');
export const shotZone = (k: number): 'normal' | 'strong' | 'max' => (k <= SHOT_ZONES.normal ? 'normal' : k <= SHOT_ZONES.strong ? 'strong' : 'max');
export const clockText = (s: number) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

// ---------------------------------------------------------------- El partido nuevo
// levels: por equipo, null = lo maneja una persona; si no, la dificultad de la máquina (0 fácil … 1 difícil).
export function newMatch(stage: StageId, chars: [CharId, CharId], levels: [number | null, number | null], rand: () => number = Math.random, gridConf: GridConf = DEFAULT_GRID): FMatch {
  const stats = (): TeamStats => ({ passes: 0, passesOk: 0, shots: 0, onTarget: 0, saves: 0, steals: 0 });
  const teams = [0, 1].map(t => ({ char: chars[t], goals: 0, human: levels[t] === null, level: levels[t] ?? 0.55, ctrl: t * 4 + 1, stats: stats() })) as [FTeam, FTeam];
  const players: FPlayer[] = [];
  for (const t of [0, 1] as const) for (const role of ROLES) players.push({
    id: players.length, team: t, role, char: chars[t], x: 0, z: 0, vx: 0, vz: 0, hx: 0, hz: 1, tx: 0, tz: 0, node: null,
    action: 'idle', actionT: 0, kickT: 0, stun: 0, cool: 0, slideT: 0, sdx: 0, sdz: 0, noBall: 0, charge: null, aim: { col: null, row: null }, aimDir: null, passTo: null,
    pursue: 0, thinkT: rand() * 0.5, turbo: false, stamina: 1, idleT: 9, dive: null, holdT: 0, seen: 0, reactT: 0, want: 0.3, lift: 0,
  });
  const m: FMatch = {
    stage, chars, teams, players, grid: makeGrid(gridConf), gridConf,
    ball: { x: 0, y: BALL_R, z: FIELD.len / 2, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, state: 'dead', receiver: null, last: null, lastTeam: null, shot: null, touchT: 0 },
    time: 0, clock: HALF, half: 1, phase: 'intro', phaseT: 0, introLen: 2.2, kickoff: rand() < 0.5 ? 0 : 1, winner: null, penalties: false, restart: null, net: null,
    shotN: 0, rand, events: [], armed: [false, false], prev: [noFInput(), noFInput()], cmd: [null, null],
  };
  setupKickoff(m);
  return m;
}
// Las posiciones del saque (cada uno en su mitad); el que saca tiene la pelota en el medio.
function setupKickoff(m: FMatch) {
  const mid = FIELD.len / 2;
  for (const p of m.players) {
    const kick = p.team === m.kickoff; // (los que no sacan, afuera del círculo del medio)
    const d = attackDir(m, p.team), [x, depth] = p.role === 'gk' ? [0, mid - 1.3] : p.role === 'def' ? [-4, 18] : p.role === 'mid' ? [5, kick ? 9 : 10] : [-1, kick ? 2.2 : 6.5];
    p.x = x * d; p.z = mid - d * depth; p.vx = p.vz = 0; p.hx = 0; p.hz = d; p.tx = p.x; p.tz = p.z; p.node = null;
    p.action = p.role === 'gk' ? 'keeper' : 'idle'; p.stun = p.slideT = p.kickT = p.noBall = 0; p.charge = null; p.dive = null; p.pursue = 0; p.passTo = null; p.lift = 0; p.holdT = 0;
    if (p.role === 'gk') p.z = ownGoalZ(m, p.team) + d * 1.3;
  }
  const kt = m.kickoff, taker = m.players.find(p => p.team === kt && p.role === 'fwd')!;
  taker.x = 0; taker.z = mid - attackDir(m, kt) * 0.7;
  const b = m.ball; Object.assign(b, { x: 0, y: BALL_R, z: mid, vx: 0, vy: 0, vz: 0, owner: null, state: 'dead' as BallState, receiver: null, shot: null, last: null, lastTeam: null });
  for (const t of [0, 1] as const) m.teams[t].ctrl = m.players.find(p => p.team === t && p.role === (t === kt ? 'fwd' : 'mid'))!.id;
}
function giveBall(m: FMatch, p: FPlayer) {
  const b = m.ball; b.owner = p.id; b.state = 'held'; b.receiver = null; b.shot = null; b.last = p.id; b.lastTeam = p.team;
  b.x = p.x + p.hx * 0.55; b.z = p.z + p.hz * 0.55; b.y = BALL_R; b.vx = b.vz = b.vy = 0;
  if (isHuman(m, p.team) && p.role !== 'gk') setCtrl(m, p);
}
function setCtrl(m: FMatch, p: FPlayer) {
  const T = m.teams[p.team]; if (T.ctrl === p.id) return;
  const old = m.players[T.ctrl]; old.charge = null; old.passTo = null; old.node = null;
  T.ctrl = p.id; p.idleT = 9; emit(m, { type: 'switch', side: p.team });
}

// ---------------------------------------------------------------- Pasos
export function stepMatch(m: FMatch, inputs: [FInput, FInput], dt: number) {
  m.time += dt; m.phaseT += dt;
  if (m.net) { m.net.t += dt; if (m.net.t > 1.6) m.net = null; }
  if (m.phase === 'intro') {
    idleAll(m, dt);
    if (m.phaseT >= m.introLen) startPlay(m);
    m.prev = [{ ...inputs[0] }, { ...inputs[1] }]; return;
  }
  if (m.phase === 'goal' || m.phase === 'out' || m.phase === 'half' || m.phase === 'end') {
    ballPhysics(m, dt); idleAll(m, dt);
    if (m.phase === 'goal' && m.phaseT > 2.4) { setupKickoff(m); startPlay(m); }
    else if (m.phase === 'out' && m.phaseT > 0.9) doRestart(m);
    else if (m.phase === 'half' && m.phaseT > 2.6) { m.half = 2; m.clock = HALF; m.kickoff = (1 - m.kickoff) as 0 | 1; setupKickoff(m); m.phase = 'intro'; m.phaseT = 0; m.introLen = 0.9; }
    m.prev = [{ ...inputs[0] }, { ...inputs[1] }]; return;
  }
  // jugando
  m.clock -= dt;
  if (m.clock <= 0) { endHalf(m); m.prev = [{ ...inputs[0] }, { ...inputs[1] }]; return; }
  for (const t of [0, 1] as const) if (isHuman(m, t)) humanControl(m, t, inputs[t], m.prev[t], dt);
  for (const p of m.players) {
    if (p.role === 'gk') keeper(m, p, dt);
    else if (!(isHuman(m, p.team) && m.teams[p.team].ctrl === p.id)) brain(m, p, dt);
  }
  for (const p of m.players) moveP(m, p, dt);
  ballPhysics(m, dt);
  touches(m);
  m.prev = [{ ...inputs[0] }, { ...inputs[1] }];
}
function startPlay(m: FMatch) {
  m.phase = 'play'; m.phaseT = 0;
  const taker = m.players.find(p => p.team === m.kickoff && p.role === 'fwd')!; giveBall(m, taker);
  emit(m, { type: 'whistle', kind: 'kickoff' });
}
function endHalf(m: FMatch) {
  m.clock = 0;
  for (const p of m.players) p.charge = null;
  if (m.half === 1) { m.phase = 'half'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'half' }); emit(m, { type: 'halftime' }); return; }
  m.phase = 'end'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'end' });
  const [a, b] = [m.teams[0].goals, m.teams[1].goals];
  if (a === b) { m.penalties = true; m.winner = null; emit(m, { type: 'penalties' }); }
  else m.winner = a > b ? 0 : 1;
  for (const p of m.players) { p.action = m.winner === null ? 'idle' : p.team === m.winner ? 'celebrate' : 'sad'; p.vx = p.vz = 0; }
}
function idleAll(m: FMatch, dt: number) {
  for (const p of m.players) {
    p.vx *= Math.exp(-6 * dt); p.vz *= Math.exp(-6 * dt); p.x += p.vx * dt; p.z += p.vz * dt; p.actionT += dt;
    if (p.kickT > 0) p.kickT = Math.max(0, p.kickT - dt);
    if (m.phase !== 'end' && m.phase !== 'goal') p.action = p.role === 'gk' ? 'keeper' : hyp(p.vx, p.vz) > 0.5 ? 'run' : 'idle';
  }
}

// ---------------------------------------------------------------- La persona
function humanControl(m: FMatch, t: 0 | 1, i: FInput, prev: FInput, dt: number) {
  const T = m.teams[t]; let p = m.players[T.ctrl];
  const has = m.ball.owner === p.id;
  const sx = (i.right ? 1 : 0) - (i.left ? 1 : 0), sy = (i.up ? 1 : 0) - (i.down ? 1 : 0), anyDir = sx !== 0 || sy !== 0;
  const pressed = (k: keyof FInput) => i[k] && !prev[k];
  p.turbo = i.turbo; p.idleT = anyDir ? 0 : p.idleT + dt;
  // ESPACIO: apretado (aunque sea justo antes de tener la pelota) queda listo hasta que lo suelta
  if (pressed('kick')) m.armed[t] = true; else if (!i.kick) m.armed[t] = false;
  const armed = m.armed[t] && i.kick;
  // Q: cambiar al compañero más cerca de la pelota
  if (pressed('swap') && !has) { const q = nearestMate(m, p, true); if (q) { setCtrl(m, q); p = q; } }
  // la barra (solo con la pelota)
  if (has) {
    if (armed && p.charge === null && p.kickT <= 0) { p.charge = m.time; p.aim = { col: null, row: null }; p.aimDir = null; m.armed[t] = false; }
    if (p.charge !== null) {
      const k = barPower(m, p);
      if (anyDir) { // mientras carga, las flechas apuntan (el pase o la zona del arco)
        const [wx, wz] = screenToWorld(m, sx, sy); p.aimDir = [wx, wz];
        if (k > 0.5) { p.aim.col = sx === 0 ? 0 : (sx > 0 ? 1 : -1) as -1 | 1; if (sy !== 0) p.aim.row = sy > 0 ? 1 : 0; }
      }
      const full = m.time - p.charge >= BAR.full + BAR.hold;
      if ((!i.kick && prev.kick) || full || (!i.kick && !prev.kick)) { release(m, p, full ? 1 : k); return; }
    }
  } else if (p.charge !== null) p.charge = null; // perdió la pelota: se cancela
  // comandos del mouse / el dedo
  const c = m.cmd[t]; m.cmd[t] = null;
  if (c) {
    if (c.node !== undefined && m.grid[c.node]) { p.node = c.node; p.tx = m.grid[c.node].x; p.tz = m.grid[c.node].z; p.pursue = 0; p.idleT = 0; }
    if (c.mate !== undefined) { const q = m.players[c.mate]; if (q && q.team === t && q !== p) { if (has) p.passTo = q.id; else if (q.role !== 'gk') setCtrl(m, q); } }
    if (c.foe !== undefined && !has) { const q = m.players[c.foe]; if (q && q.team !== t) { p.pursue = 0.9; p.idleT = 0; } }
  }
  if (busy(p)) return;
  // X: quitar la pelota (si el rival está un poco lejos, va a buscarlo) · C: barrida
  if (pressed('steal') && !has) tryStealOrPursue(m, p);
  if (pressed('slide') && !has) startSlide(m, p);
  if (p.pursue > 0) {
    const c2 = carrier(m), tgt = c2 && c2.team !== t ? c2 : null;
    p.pursue -= dt;
    if (tgt) { p.tx = tgt.x + tgt.vx * 0.2; p.tz = tgt.z + tgt.vz * 0.2; p.node = null; p.turbo = true; if (hyp(tgt.x - p.x, tgt.z - p.z) < STEAL_R) { p.pursue = 0; trySteal(m, p, tgt); } }
    else p.pursue = 0;
    return;
  }
  // flechas: al lugar vecino en esa dirección (si las mantiene, sigue de lugar en lugar)
  if (anyDir && p.charge === null) {
    const cur = p.node !== null ? m.grid[p.node] : nearestNode(m, p.x, p.z);
    const arrived = hyp(p.x - p.tx, p.z - p.tz) < 1.6 || p.node === null;
    const changed = sx !== ((prev.right ? 1 : 0) - (prev.left ? 1 : 0)) || sy !== ((prev.up ? 1 : 0) - (prev.down ? 1 : 0));
    if (arrived || changed) {
      const [wx, wz] = screenToWorld(m, sx, sy);
      const ref = changed && p.node !== null && hyp(p.x - cur.x, p.z - cur.z) > 3 ? nearestNode(m, p.x, p.z) : cur;
      const col = clamp(ref.col + Math.sign(wx), 0, m.gridConf.cols - 1), row = clamp(ref.row + Math.sign(wz), 0, m.gridConf.rows - 1);
      const n = m.grid[row * m.gridConf.cols + col];
      if (n.i !== ref.i || p.node === null) { p.node = n.i; p.tx = n.x; p.tz = n.z; }
    }
  }
  // la pelota suelta cerca y la persona no hace nada: va a buscarla sola (ayuda)
  const b = m.ball;
  if (b.owner === null && (b.receiver === p.id || (p.idleT > 0.6 && hyp(b.x - p.x, b.z - p.z) < 9))) { const [ix, iz] = intercept(m, p); p.tx = ix; p.tz = iz; p.node = null; }
}
// Suelta la barra: pase (hasta el 50 %) o remate.
function release(m: FMatch, p: FPlayer, k: number) {
  p.charge = null;
  if (m.ball.owner !== p.id) return;
  if (k <= 0.5) pass(m, p, k); else shoot(m, p, k);
}
function nearestMate(m: FMatch, p: FPlayer, skipSelf: boolean) {
  const b = m.ball;
  return m.players.filter(q => q.team === p.team && q.role !== 'gk' && (!skipSelf || q !== p) && q.stun <= 0).sort((a, c) => hyp(a.x - b.x, a.z - b.z) - hyp(c.x - b.x, c.z - b.z))[0] ?? null;
}

// ---------------------------------------------------------------- Pases
// Qué tan tapado está un pase de a hacia (x, z): 0 libre … 1 un rival justo en el medio.
export function laneRisk(m: FMatch, team: 0 | 1, ax: number, az: number, x: number, z: number) {
  const dx = x - ax, dz = z - az, d = Math.max(0.5, hyp(dx, dz)); let r = 0;
  for (const o of m.players) {
    if (o.team === team) continue;
    const u = clamp(((o.x - ax) * dx + (o.z - az) * dz) / (d * d), 0, 1), px = ax + dx * u, pz = az + dz * u, off = hyp(o.x - px, o.z - pz);
    if (u > 0.05) r = Math.max(r, clamp(1 - off / 2.6, 0, 1) * (o.role === 'gk' ? 0.7 : 1));
  }
  return r;
}
const passDist = (k: number) => 6 + (clamp(k, 0, 0.5) / 0.5) * 28; // la distancia que busca un pase de esa fuerza
// A quién le pasaría (para la persona: lo que se ve mientras carga; para la máquina: lo que elige).
export function passTarget(m: FMatch, p: FPlayer, k: number): FPlayer | null {
  if (p.passTo !== null) { const q = m.players[p.passTo]; if (q && q.team === p.team && q !== p && q.stun <= 0) return q; }
  const d0 = passDist(k), [dx, dz] = p.aimDir ?? (hyp(p.vx, p.vz) > 1 ? [p.vx, p.vz] : [0, attackDir(m, p.team)]), dn = hyp(dx, dz) || 1;
  let best: FPlayer | null = null, bs = -1e9;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.stun > 0) continue;
    const ox = q.x - p.x, oz = q.z - p.z, d = Math.max(0.5, hyp(ox, oz)), cos = (ox * dx + oz * dz) / (d * dn);
    const fwd = (q.z - p.z) * attackDir(m, p.team);
    const s = cos * 2.2 - Math.abs(d - d0) / 14 - laneRisk(m, p.team, p.x, p.z, q.x, q.z) * 1.6 + clamp(fwd / 20, -0.4, 0.5) - (q.role === 'gk' ? 1.6 : 0);
    if (s > bs) { bs = s; best = q; }
  }
  return bs > -2.4 ? best : null;
}
const groundSpeedFor = (k: number) => lerp(8, 24, clamp(k / 0.5, 0, 1));
function pass(m: FMatch, p: FPlayer, k: number) {
  const b = m.ball, q = passTarget(m, p, k), zone = passZone(k);
  let S = groundSpeedFor(k), tx: number, tz: number;
  if (q) {
    const d = hyp(q.x - p.x, q.z - p.z), T = d / (S * 0.75);
    tx = q.x + q.vx * T * 0.6; tz = q.z + q.vz * T * 0.6;
  } else { // nadie: a un lugar libre en esa dirección
    const [dx, dz] = p.aimDir ?? [p.hx, p.hz], n = hyp(dx, dz) || 1; tx = p.x + (dx / n) * passDist(k); tz = p.z + (dz / n) * passDist(k);
  }
  tx = clamp(tx, -FIELD.hw + 0.5, FIELD.hw - 0.5); tz = clamp(tz, 0.5, FIELD.len - 0.5);
  const press = pressure(m, p), err = (0.025 + press * 0.05 + (isHuman(m, p.team) ? 0 : (1 - m.teams[p.team].level) * 0.05)) * (m.rand() - 0.5) * 2;
  let dx = tx - b.x, dz = tz - b.z; const d = Math.max(0.5, hyp(dx, dz)), ca = Math.cos(err), sa = Math.sin(err);
  [dx, dz] = [(dx * ca - dz * sa) / d, (dx * sa + dz * ca) / d];
  kickOff(m, p);
  const lob = zone === 'long';
  if (lob) S *= 0.85;
  b.vx = dx * S; b.vz = dz * S; b.vy = lob ? 2.4 + (clamp(k, 0.35, 0.5) - 0.35) / 0.15 * 3.6 : 0;
  b.state = 'pass'; b.receiver = q?.id ?? null; b.shot = null;
  p.hx = dx; p.hz = dz; p.passTo = null; p.aimDir = null;
  m.teams[p.team].stats.passes++;
  emit(m, { type: 'kick', kind: 'pass', power: k, side: p.team, zone });
}
function kickOff(m: FMatch, p: FPlayer) {
  const b = m.ball; b.owner = null; b.last = p.id; b.lastTeam = p.team; b.y = BALL_R + 0.02;
  p.noBall = 0.3; p.kickT = 0.3; p.action = 'kick'; p.actionT = 0;
}
// Qué tan apurado está (rivales cerca): 0 … 1.
function pressure(m: FMatch, p: FPlayer) { let r = 0; for (const o of m.players) if (o.team !== p.team && o.role !== 'gk') r = Math.max(r, clamp(1 - hyp(o.x - p.x, o.z - p.z) / 3.5, 0, 1)); return r; }

// ---------------------------------------------------------------- Remates (a las seis zonas del arco, como en Kombat Penales)
export const ZONE_X = (col: -1 | 0 | 1) => col * (GOAL.w / 2 - 0.85);
export const ZONE_Y = (row: 0 | 1) => (row ? GOAL.h - 0.65 : 0.5);
function shoot(m: FMatch, p: FPlayer, k: number) {
  const b = m.ball, team = p.team, gz = goalZ(m, team), dir = attackDir(m, team), sk = (k - 0.5) / 0.5, zone = shotZone(k);
  const gk = m.players.find(q => q.team !== team && q.role === 'gk')!;
  // la zona: la que eligió con las flechas o, si no, la asistencia (lejos del arquero, sin garantizar nada)
  let col = p.aim.col, row = p.aim.row;
  if (col === null) col = (Math.abs(gk.x) < 0.6 ? (m.rand() < 0.5 ? -1 : 1) : gk.x > 0 ? -1 : 1) as -1 | 1;
  if (row === null) row = (m.rand() < 0.45 ? 1 : 0) as 0 | 1;
  // las flechas son de la pantalla: con la cámara mirando a +z, la derecha de la pantalla es −x
  const wcol = (p.aim.col !== null ? -col * camDir(m) : col) as -1 | 0 | 1;
  let gx = ZONE_X(wcol), gy = ZONE_Y(row);
  const dist = hyp(gx - b.x, gz - b.z), press = pressure(m, p), angle = Math.abs(b.x) / FIELD.hw;
  const human = isHuman(m, team), lv = m.teams[team].level;
  const e = 0.022 + (dist / 40) * 0.05 + press * 0.05 + angle * 0.03 + (sk > 0.8 ? (sk - 0.8) * 0.45 : 0) + (human ? 0 : (1 - lv) * 0.06);
  gx += (m.rand() - 0.5) * 2 * e * dist; gy += (m.rand() - 0.5) * 2 * e * dist * 0.6;
  gy = Math.max(0.15, gy);
  const S = clamp((17 + 17 * sk) * kickPowerOf(p.char), 12, 42), dx = gx - b.x, dz = gz + dir * 0.5 - b.z, d = Math.max(1, hyp(dx, dz)), T = d / S;
  kickOff(m, p);
  b.vx = (dx / d) * S; b.vz = (dz / d) * S; b.vy = (gy - b.y) / T + 0.5 * G * T;
  b.state = 'shot'; b.receiver = null; b.shot = { team, power: k, id: ++m.shotN, by: p.id };
  p.hx = dx / d; p.hz = dz / d; p.aim = { col: null, row: null };
  m.teams[team].stats.shots++;
  if (Math.abs(gx) < GOAL.w / 2 && gy < GOAL.h) m.teams[team].stats.onTarget++;
  emit(m, { type: 'kick', kind: 'shot', power: k, side: team, zone });
}

// ---------------------------------------------------------------- Quitar la pelota y barrida
function tryStealOrPursue(m: FMatch, p: FPlayer) {
  if (p.cool > 0) return;
  const c = carrier(m); if (!c || c.team === p.team) return;
  const d = hyp(c.x - p.x, c.z - p.z);
  if (d <= STEAL_R) trySteal(m, p, c); else if (d <= PURSUE_R) p.pursue = 0.9;
}
function trySteal(m: FMatch, p: FPlayer, c: FPlayer) {
  if (p.cool > 0) return;
  p.cool = 0.7; p.kickT = 0.25; p.action = 'kick'; p.actionT = 0;
  const human = isHuman(m, p.team), lv = m.teams[p.team].level;
  // de atrás es más difícil: el que lleva la pelota la protege con el cuerpo
  const behind = ((p.x - c.x) * c.hx + (p.z - c.z) * c.hz) < -0.3 ? 0.6 : 1;
  const chance = clamp((0.46 + (STATS[p.char].strength - STATS[c.char].strength) / 300 + (human ? 0.12 : (lv - 0.5) * 0.25) - (c.role === 'gk' ? 0.2 : 0)) * behind, 0.15, 0.85);
  const ok = m.rand() < chance;
  if (ok) {
    const b = m.ball; b.owner = null; b.state = 'free'; b.receiver = null;
    const a = Math.atan2(p.z - c.z, p.x - c.x) + (m.rand() - 0.5) * 0.8; b.vx = Math.cos(a) * 4; b.vz = Math.sin(a) * 4; b.vy = 1.2;
    c.noBall = 0.5; c.stun = 0.35; c.charge = null; m.teams[p.team].stats.steals++;
  } else p.stun = 0.4;
  emit(m, { type: 'steal', ok, side: p.team });
}
function startSlide(m: FMatch, p: FPlayer) {
  if (p.cool > 0 || p.slideT > 0) return;
  const b = m.ball, d = hyp(b.x - p.x, b.z - p.z);
  let dx = p.hx, dz = p.hz; if (d < 7) { dx = b.x + b.vx * 0.15 - p.x; dz = b.z + b.vz * 0.15 - p.z; }
  const n = hyp(dx, dz) || 1; p.sdx = dx / n; p.sdz = dz / n; p.slideT = SLIDE.time; p.cool = 1.1; p.action = 'slide'; p.actionT = 0; p.charge = null;
  emit(m, { type: 'slide', side: p.team });
}
function slideStep(m: FMatch, p: FPlayer, dt: number) {
  p.slideT -= dt; p.vx = p.sdx * SLIDE.speed; p.vz = p.sdz * SLIDE.speed;
  const b = m.ball, fx = p.x + p.sdx * 0.5, fz = p.z + p.sdz * 0.5;
  if (b.y < 0.8 && hyp(b.x - fx, b.z - fz) < SLIDE.reach && b.owner !== p.id) {
    const c = carrier(m), human = isHuman(m, p.team);
    if (!c || c.team !== p.team) {
      const ok = !c || m.rand() < clamp(0.72 + (human ? 0.08 : (m.teams[p.team].level - 0.5) * 0.2), 0.4, 0.9);
      if (ok) {
        if (c) { c.noBall = 0.6; c.stun = 0.6; c.charge = null; m.teams[p.team].stats.steals++; emit(m, { type: 'steal', ok: true, side: p.team }); }
        b.owner = null; b.state = 'free'; b.receiver = null; b.last = p.id; b.lastTeam = p.team;
        b.vx = p.sdx * 7 + (m.rand() - 0.5) * 3; b.vz = p.sdz * 7 + (m.rand() - 0.5) * 3; b.vy = 1.5;
        p.noBall = 0.25; p.slideT = Math.min(p.slideT, 0.05); p.cool = 0.6; // (le salió: se levanta rápido)
      }
    }
  }
  if (p.slideT <= 0) { p.slideT = 0; p.stun = Math.max(p.stun, p.cool > 0.7 ? 0.75 : 0.35); p.action = 'stun'; }
}

// ---------------------------------------------------------------- El arquero (como el de Kombat Penales: reacciona a la trayectoria real)
function keeper(m: FMatch, p: FPlayer, dt: number) {
  const b = m.ball, own = ownGoalZ(m, p.team), dir = attackDir(m, p.team), lv = isHuman(m, p.team) ? 0.55 : m.teams[p.team].level;
  if (b.owner === p.id) { // con la pelota: espera un momento y se la pasa a un compañero libre
    p.holdT += dt; p.tx = p.x; p.tz = p.z; p.action = 'idle';
    if (p.holdT > 0.9) { const q = keeperOutlet(m, p); if (q) { p.passTo = q.id; pass(m, p, clamp((hyp(q.x - p.x, q.z - p.z) - 6) / 28 * 0.5, 0.08, 0.48)); } p.holdT = 0; }
    return;
  }
  p.holdT = 0;
  if (p.dive) { // volando hacia donde va la pelota
    const dv = p.dive; dv.t += dt;
    const k = clamp(dv.t / dv.dur, 0, 1), e = 1 - (1 - k) * (1 - k);
    p.x = lerp(dv.x0, dv.tx, e); p.lift = Math.max(0, Math.sin(Math.PI * Math.min(1, k)) * Math.max(0, dv.ty - 1.0) * 0.6);
    p.action = Math.abs(dv.tx - dv.x0) > 0.7 ? 'dive' : 'save'; p.actionT = k;
    if (dv.t > dv.dur + 0.55) { p.dive = null; p.lift = 0; p.stun = 0.25; }
    p.vx = 0; p.vz = 0;
    return;
  }
  // parado: se mueve de costado siguiendo a la pelota (sin adivinar la zona)
  const tx = clamp(b.x * 0.42, -GOAL.w / 2 + 0.6, GOAL.w / 2 - 0.6), tz = own + dir * (1.2 + (hyp(b.x, b.z - own) < 14 ? 0.6 : 0));
  p.tx = lerp(p.tx, tx, Math.min(1, dt * (2 + lv * 3))); p.tz = tz; p.action = 'keeper'; p.node = null;
  // ve venir un remate hacia su arco: después de reaccionar, calcula por dónde cruza y se tira
  const s = b.shot;
  if (s && b.state === 'shot' && s.team !== p.team && s.id !== p.seen && (b.z - own) * dir > 0 && b.vz * dir < 0) {
    p.reactT += dt; // el tiempo de reacción (no sabe adónde apuntó: mira la pelota)
    if (p.reactT < 0.2 - lv * 0.1) return;
    p.seen = s.id; p.reactT = 0;
    const t = (p.z - b.z) / b.vz; if (t <= 0) return; // (cuándo pasa por donde está parado)
    const xc = b.x + b.vx * t, yc = b.y + b.vy * t - 0.5 * G * t * t;
    const R = 0.6 + 0.5 * SIZE[p.char], dive = Math.min(3.3, 9 * Math.max(0, t - 0.04)), dx = xc - p.x;
    const top = 2.3 * SIZE[p.char] * 0.9 + 0.8;
    const reach = Math.abs(dx) <= R + dive && yc <= top && Math.abs(xc) < GOAL.w / 2 + 0.6;
    const speed = hyp(b.vx, b.vz), edge = Math.abs(dx) / (R + dive);
    const chance = clamp(0.95 - speed / 60 * 0.55 - edge * 0.35 + lv * 0.18 - (s.power > 0.9 ? 0.12 : 0), 0.1, 0.94);
    const save = reach && m.rand() < chance;
    const tx2 = save ? xc : p.x + clamp(dx, -(R + dive), R + dive) * 0.85 + (m.rand() - 0.5) * 0.6;
    p.dive = { t: 0, dur: Math.max(0.12, t), x0: p.x, y0: 0, tx: clamp(tx2, -GOAL.w / 2 - 0.3, GOAL.w / 2 + 0.3), ty: yc, save, shot: s.id };
  } else p.reactT = 0;
}
function keeperOutlet(m: FMatch, p: FPlayer) {
  let best: FPlayer | null = null, bs = -1e9;
  for (const q of m.players) if (q.team === p.team && q !== p) { const d = hyp(q.x - p.x, q.z - p.z), s = -laneRisk(m, p.team, p.x, p.z, q.x, q.z) * 3 - Math.abs(d - 14) / 10 + (q.role === 'def' ? 0.5 : q.role === 'mid' ? 0.3 : 0); if (s > bs) { bs = s; best = q; } }
  return best;
}

// ---------------------------------------------------------------- La máquina (compañeros y rivales): cada uno según su función
function brain(m: FMatch, p: FPlayer, dt: number) {
  const b = m.ball, team = p.team, dir = attackDir(m, team), lv = m.teams[team].level, own = b.owner !== null && m.players[b.owner].team === team;
  if (busy(p)) return;
  if (b.owner === p.id) { carrierAI(m, p, dt); return; }
  p.turbo = false;
  // la pelota viene hacia él (pase): va a recibirla
  if (b.owner === null && b.receiver === p.id) { [p.tx, p.tz] = intercept(m, p); p.node = null; return; }
  // pelota suelta: el más cercano de cada equipo va a buscarla
  if (b.owner === null && b.state !== 'shot') {
    const mates = m.players.filter(q => q.team === team && q.role !== 'gk' && !(isHuman(m, team) && m.teams[team].ctrl === q.id));
    const me = mates.sort((a, c) => hyp(a.x - b.x, a.z - b.z) - hyp(c.x - b.x, c.z - b.z))[0];
    if (me === p) { [p.tx, p.tz] = intercept(m, p); p.node = null; p.turbo = true; return; }
  }
  // defendiendo: el más cercano al que tiene la pelota lo presiona (e intenta sacársela); los demás cubren
  const c = carrier(m);
  if (c && c.team !== team) {
    const mates = m.players.filter(q => q.team === team && q.role !== 'gk' && !(isHuman(m, team) && m.teams[team].ctrl === q.id));
    const presser = mates.sort((a, q) => hyp(a.x - c.x, a.z - c.z) - hyp(q.x - c.x, q.z - c.z))[0];
    if (presser === p) {
      const d = hyp(c.x - p.x, c.z - p.z);
      const lead = 0.25 + lv * 0.2; p.tx = c.x + c.vx * lead; p.tz = c.z + c.vz * lead - dir * 1.2; p.node = null; p.turbo = d > 6 && lv > 0.4; // (se pone entre la pelota y su arco)
      const rate = 0.2 + lv * 0.7; // intentos por segundo
      if (d < STEAL_R && p.cool <= 0 && m.rand() < rate * dt) trySteal(m, p, c);
      else if (d > 1.8 && d < 3.6 && p.cool <= 0 && m.rand() < (0.08 + lv * 0.35) * dt) startSlide(m, p);
      return;
    }
  }
  // a un lugar de la grilla según la función (lo repiensa cada tanto: se desmarca)
  p.thinkT -= dt;
  if (p.thinkT <= 0 || p.node === null) { p.thinkT = 0.7 + m.rand() * (1.4 - lv * 0.6); const n = pickNode(m, p, own); p.node = n.i; p.tx = n.x; p.tz = n.z; }
}
// El lugar ideal según la función, la pelota y los rivales.
function pickNode(m: FMatch, p: FPlayer, attacking: boolean): Node {
  const b = m.ball, team = p.team, dir = attackDir(m, team), rows = m.gridConf.rows, cols = m.gridConf.cols;
  const relRow = (n: Node) => (dir > 0 ? n.row : rows - 1 - n.row) / Math.max(1, rows - 1); // 0 = cerca del arco propio … 1 = del rival
  const want = attacking ? { def: 0.25, mid: 0.55, fwd: 0.9, gk: 0 }[p.role] : { def: 0.05, mid: 0.3, fwd: 0.55, gk: 0 }[p.role];
  const ballRel = (dir > 0 ? b.z : FIELD.len - b.z) / FIELD.len;
  const target = clamp(want + (ballRel - 0.5) * (attacking ? 0.35 : 0.45), 0, 1);
  const ballCol = (b.x / (FIELD.hw * m.gridConf.x) + 1) / 2 * (cols - 1);
  let best = m.grid[0], bs = -1e9;
  for (const n of m.grid) {
    let s = -Math.abs(relRow(n) - target) * 6;
    const colWant = p.role === 'mid' ? ballCol + (n.col < ballCol ? -1 : 1) * 1.2 : p.role === 'fwd' ? (attacking ? ballCol + (ballCol < (cols - 1) / 2 ? 1.5 : -1.5) : ballCol) : ballCol * 0.6 + (cols - 1) / 2 * 0.4;
    s -= Math.abs(n.col - colWant) * 0.9;
    for (const q of m.players) {
      if (q === p) continue;
      if (q.team === team && q.node === n.i) s -= 4; // (no se amontonan en el mismo lugar)
      if (q.team !== team && attacking) s -= clamp(1 - hyp(q.x - n.x, q.z - n.z) / 5, 0, 1) * 2.4; // atacando: lugares libres
      if (q.team !== team && !attacking && q.role !== 'gk') s += clamp(1 - hyp(q.x - n.x, q.z - n.z) / 6, 0, 1) * (p.role === 'def' ? 1.2 : 0.6); // defendiendo: cerca de los rivales
    }
    if (attacking && laneRisk(m, team, b.x, b.z, n.x, n.z) < 0.4) s += 0.8; // le pueden pasar
    s -= hyp(n.x - p.x, n.z - p.z) * 0.04 + m.rand() * 0.6;
    if (s > bs) { bs = s; best = n; }
  }
  return best;
}
// Con la pelota (la máquina): rematar, pasar o avanzar. Usa la misma barra que la persona.
function carrierAI(m: FMatch, p: FPlayer, dt: number) {
  const team = p.team, dir = attackDir(m, team), lv = m.teams[team].level, gz = goalZ(m, team);
  if (p.charge !== null) { // cargando: suelta cuando llega a la fuerza que eligió
    const want = p.want;
    if (barPower(m, p) >= want) release(m, p, barPower(m, p));
    return;
  }
  p.thinkT -= dt;
  if (p.thinkT > 0) return;
  p.thinkT = 0.32 - lv * 0.14 + m.rand() * 0.12;
  const dg = hyp(p.x, gz - p.z), press = pressure(m, p);
  const charge = (want: number) => { p.charge = m.time; p.want = clamp(want + (m.rand() - 0.5) * (0.12 - lv * 0.08), 0.02, 1); };
  // rematar: cerca del arco (más lejos los que pegan fuerte)
  const range = 17 + kickPowerOf(p.char) * 7 + lv * 3;
  if (dg < range && (laneRisk(m, team, p.x, p.z, 0, gz) < 0.75 || dg < 12) && m.rand() < 0.6 + lv * 0.3) {
    const gk = m.players.find(q => q.team !== team && q.role === 'gk')!;
    p.aim = { col: null, row: null };
    if (m.rand() < 0.4 + lv * 0.5) { const wc = (gk.x > 0 ? -1 : 1) as -1 | 1; p.aim.col = (-wc * camDir(m)) as -1 | 1; } // (lejos del arquero; aim.col está en pantalla)
    charge(0.6 + m.rand() * 0.25 + lv * 0.08);
    return;
  }
  // pasar: apurado, o si hay un compañero mejor ubicado
  const pass2 = press > 0.45 || m.rand() < 0.08 + lv * 0.08;
  if (pass2) {
    p.passTo = null; p.aimDir = [0, dir];
    let best: FPlayer | null = null, bs = -1e9;
    for (const q of m.players) {
      if (q.team !== team || q === p || q.role === 'gk' || q.stun > 0) continue;
      const d = hyp(q.x - p.x, q.z - p.z), fwd = (q.z - p.z) * dir;
      const s = fwd / 10 - laneRisk(m, team, p.x, p.z, q.x, q.z) * (1.5 + lv * 1.5) - Math.abs(d - 13) / 14 - pressure(m, q) * 0.8 + (m.rand() - 0.5) * (1.2 - lv);
      if (s > bs) { bs = s; best = q; }
    }
    if (best && (press > 0.45 || bs > 0.45)) { p.passTo = best.id; charge(clamp((hyp(best.x - p.x, best.z - p.z) - 6) / 28 * 0.5, 0.05, 0.5)); return; }
  }
  // avanzar: a un lugar más adelante, lejos de los rivales
  const here = nearestNode(m, p.x, p.z);
  let best = here, bs = -1e9;
  for (const n of m.grid) {
    if (Math.abs(n.col - here.col) > 1 || Math.abs(n.row - here.row) > 1) continue;
    let s = (n.z - p.z) * dir * 0.25 - Math.abs(n.x) * 0.04;
    for (const o of m.players) if (o.team !== team && o.role !== 'gk') s -= clamp(1 - hyp(o.x - n.x, o.z - n.z) / 5, 0, 1) * 2.2;
    s += (m.rand() - 0.5) * (1 - lv);
    if (n.i === here.i) s -= 0.6;
    if (s > bs) { bs = s; best = n; }
  }
  p.node = best.i; p.tx = best.x; p.tz = best.z;
  if (hyp(p.x - best.x, p.z - best.z) < 1.5) { p.tx = p.x + (m.rand() - 0.5) * 3; p.tz = p.z + dir * 3; p.node = null; } // (ya está ahí: sigue)
}
// Adónde ir para cruzarse con la pelota (dónde va a estar cuando llegue).
function intercept(m: FMatch, p: FPlayer): [number, number] {
  const b = m.ball, sp = speedOf(p.char);
  let t = 0;
  for (let k = 0; k < 4; k++) { const [x, z] = ballAt(b, t); t = hyp(x - p.x, z - p.z) / sp; }
  const [x, z] = ballAt(b, Math.min(t, 2.5));
  return [clamp(x, -FIELD.hw - 1, FIELD.hw + 1), clamp(z, -1, FIELD.len + 1)];
}
// Dónde va a estar la pelota (por el piso, con el rozamiento) dentro de t segundos.
function ballAt(b: FBall, t: number): [number, number] {
  const v = hyp(b.vx, b.vz); if (v < 0.05) return [b.x, b.z];
  const A = FRICTION.a / FRICTION.b, ts = Math.log((v + A) / A) / FRICTION.b, tt = Math.min(t, ts);
  const d = ((v + A) * (1 - Math.exp(-FRICTION.b * tt))) / FRICTION.b - A * tt;
  return [b.x + (b.vx / v) * d, b.z + (b.vz / v) * d];
}

// ---------------------------------------------------------------- Moverse
function moveP(m: FMatch, p: FPlayer, dt: number) {
  if (p.kickT > 0) p.kickT = Math.max(0, p.kickT - dt);
  if (p.noBall > 0) p.noBall = Math.max(0, p.noBall - dt);
  if (p.cool > 0) p.cool = Math.max(0, p.cool - dt);
  p.actionT += dt;
  if (p.slideT > 0) { slideStep(m, p, dt); p.x += p.vx * dt; p.z += p.vz * dt; bounds(p); return; }
  if (p.stun > 0) { p.stun -= dt; p.vx *= Math.exp(-8 * dt); p.vz *= Math.exp(-8 * dt); p.x += p.vx * dt; p.z += p.vz * dt; p.action = 'stun'; bounds(p); return; }
  if (p.role === 'gk' && p.dive) return;
  const has = m.ball.owner === p.id;
  let max = speedOf(p.char) * (p.role === 'gk' ? 0.85 : 1) * (has ? 0.86 : 1) * (p.charge !== null ? 0.6 : 1);
  if (p.turbo && p.stamina > 0.05 && p.role !== 'gk') { max *= 1.32; p.stamina = Math.max(0, p.stamina - dt * 0.35); } else p.stamina = Math.min(1, p.stamina + dt * 0.18);
  const dx = p.tx - p.x, dz = p.tz - p.z, d = hyp(dx, dz);
  let wx = 0, wz = 0;
  if (d > 0.15) { const sp = Math.min(max, d * 3.2); wx = (dx / d) * sp; wz = (dz / d) * sp; } // (frena al llegar)
  const acc = 16 + speedOf(p.char) * 1.5, ax = wx - p.vx, az = wz - p.vz, an = hyp(ax, az), step = acc * dt;
  if (an <= step) { p.vx = wx; p.vz = wz; } else { p.vx += (ax / an) * step; p.vz += (az / an) * step; }
  // los compañeros no se pisan: se separan un poco
  for (const q of m.players) { if (q === p || q.dive) continue; const lim = q.team === p.team ? 1.3 : 0.85, ox = p.x - q.x, oz = p.z - q.z, od = hyp(ox, oz); if (od < lim && od > 0.01) { p.vx += (ox / od) * (lim - od) * 3; p.vz += (oz / od) * (lim - od) * 3; } } // (no se pisan: ni compañeros ni rivales)
  p.x += p.vx * dt; p.z += p.vz * dt; bounds(p);
  const sp = hyp(p.vx, p.vz);
  if (sp > 0.4) { p.hx = p.vx / sp; p.hz = p.vz / sp; }
  if (p.kickT <= 0) p.action = p.charge !== null ? 'charge' : p.role === 'gk' && !has ? 'keeper' : sp > 0.5 ? 'run' : 'idle';
}
function bounds(p: FPlayer) { p.x = clamp(p.x, -FIELD.hw - 1.5, FIELD.hw + 1.5); p.z = clamp(p.z, -1.5, FIELD.len + 1.5); }

// ---------------------------------------------------------------- La pelota
export const FRICTION = { a: 1.4, b: 0.42 }; // por el piso: frena a (a + b·v) m/s²
function ballPhysics(m: FMatch, dt: number) {
  const b = m.ball;
  if (b.owner !== null) { dribble(m, m.players[b.owner], dt); return; }
  b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y <= BALL_R) {
    b.y = BALL_R;
    if (b.vy < -1.6) { const pw = -b.vy; b.vy = -b.vy * 0.48; b.vx *= 0.85; b.vz *= 0.85; emit(m, { type: 'bounce', power: Math.min(1, pw / 9) }); } else b.vy = 0;
  }
  const v = hyp(b.vx, b.vz);
  if (b.y <= BALL_R + 0.01 && v > 0) { const nv = Math.max(0, v - (FRICTION.a + FRICTION.b * v) * dt); b.vx *= nv / v; b.vz *= nv / v; }
  else if (v > 0) { b.vx *= Math.exp(-0.05 * dt); b.vz *= Math.exp(-0.05 * dt); }
  b.spin += v * dt / BALL_R;
  if (b.state === 'pass' && v < 2.5 && b.y < 0.6) { b.state = 'free'; }
  if (b.state === 'shot' && v < 6) { b.state = 'free'; b.shot = null; }
  if (m.phase === 'play') goalLine(m);
  else if (m.phase === 'goal' && m.net) { // adentro del arco: la red la frena
    const gz = m.net.goal === 1 ? FIELD.len : 0, sgn = m.net.goal === 1 ? 1 : -1;
    if ((b.z - gz) * sgn > GOAL.depth - 0.3) { b.z = gz + sgn * (GOAL.depth - 0.3); b.vz *= -0.15; b.vx *= 0.5; }
    if (Math.abs(b.x) > GOAL.w / 2 - 0.2) { b.x = Math.sign(b.x) * (GOAL.w / 2 - 0.2); b.vx *= -0.3; }
    if (b.y > GOAL.h - 0.2) { b.y = GOAL.h - 0.2; b.vy = -Math.abs(b.vy) * 0.3; }
  }
}
// Llevar la pelota: el que la tiene le da toquecitos para adelante (la pelota rueda sola, con su sombra y su giro, y
// él la alcanza). Si se aleja demasiado, queda suelta.
function dribble(m: FMatch, p: FPlayer, dt: number) {
  const b = m.ball, sp = hyp(p.vx, p.vz), reach = 0.45 + 0.15 * SIZE[p.char];
  const fx = p.x + p.hx * reach, fz = p.z + p.hz * reach; // adelante de los pies
  b.vy -= G * dt; b.y += b.vy * dt; if (b.y <= BALL_R) { b.y = BALL_R; b.vy = b.vy < -1.2 ? -b.vy * 0.35 : 0; }
  if (p.role === 'gk' && p.action !== 'kick') { b.x = p.x + p.hx * 0.35; b.z = p.z + p.hz * 0.35; b.y = 1.0 * SIZE[p.char]; b.vx = b.vz = b.vy = 0; return; } // (el arquero la tiene en las manos)
  b.touchT -= dt;
  const ahead = (b.x - p.x) * p.hx + (b.z - p.z) * p.hz, side = Math.abs((b.x - p.x) * p.hz - (b.z - p.z) * p.hx);
  if (sp > 0.6) {
    // un toque cuando la pelota quedó cerca del pie (o se fue para un costado al cambiar de dirección)
    if (b.touchT <= 0 && (ahead < reach + 0.15 || side > 0.45)) {
      const kick = sp * 1.32 + 0.9; b.vx = p.hx * kick; b.vz = p.hz * kick; b.vy = 0.9; b.touchT = 0.22;
      b.x = fx; b.z = fz; emit(m, { type: 'touch' });
    }
  } else { // parado: la frena delante del pie
    b.vx += (fx - b.x) * 10 * dt - b.vx * 6 * dt; b.vz += (fz - b.z) * 10 * dt - b.vz * 6 * dt;
  }
  const v = hyp(b.vx, b.vz); if (v > 0 && b.y <= BALL_R + 0.01) { const nv = Math.max(0, v - (2.2 + 0.8 * v) * dt); b.vx *= nv / v; b.vz *= nv / v; }
  b.x += b.vx * dt; b.z += b.vz * dt; b.spin += hyp(b.vx, b.vz) * dt / BALL_R;
  if (hyp(b.x - p.x, b.z - p.z) > 2.8) { b.owner = null; b.state = 'free'; p.charge = null; } // se le fue
}
// La línea del arco, los palos, el travesaño y las líneas de afuera.
function goalLine(m: FMatch) {
  const b = m.ball, hw = GOAL.w / 2;
  for (const gs of [0, 1] as const) {
    const gz = gs === 1 ? FIELD.len : 0, sgn = gs === 1 ? 1 : -1, past = (b.z - gz) * sgn;
    if (past < -BALL_R || past > 1.2) continue;
    const inX = Math.abs(b.x) < hw - BALL_R * 0.5;
    // los palos
    for (const px of [-hw, hw]) { const d = hyp(b.x - px, b.z - gz); if (d < BALL_R + GOAL.post && b.y < GOAL.h + BALL_R) { const nx = (b.x - px) / (d || 1), nz = (b.z - gz) / (d || 1), vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; b.x = px + nx * (BALL_R + GOAL.post); b.z = gz + nz * (BALL_R + GOAL.post); toFree(b); emit(m, { type: 'post', bar: false }); } return; } }
    // el travesaño
    if (inX && Math.abs(b.y - GOAL.h) < BALL_R + GOAL.post && Math.abs(past) < BALL_R + GOAL.post && b.vz * sgn > 0) { b.vz = -b.vz * 0.6; b.vy = b.y > GOAL.h ? Math.abs(b.vy) * 0.6 + 1 : -Math.abs(b.vy) * 0.5; b.z = gz - sgn * (BALL_R + GOAL.post); toFree(b); emit(m, { type: 'post', bar: true }); return; }
    if (past > 0) {
      if (inX && b.y < GOAL.h) { scoreGoal(m, gs); return; }
      outOfPlay(m, gs); return;
    }
  }
  if (Math.abs(b.x) > FIELD.hw + BALL_R) outOfPlay(m, null);
}
function toFree(b: FBall) { b.state = 'free'; b.shot = null; b.receiver = null; }
function scoreGoal(m: FMatch, gs: 0 | 1) {
  const b = m.ball, team = (attackDir(m, 0) > 0) === (gs === 1) ? 0 : 1, by = b.last !== null ? m.players[b.last] : null;
  m.teams[team].goals++;
  m.net = { goal: gs, t: 0, x: b.x, y: b.y };
  b.state = 'dead'; b.shot = null; b.receiver = null;
  m.phase = 'goal'; m.phaseT = 0; m.kickoff = (1 - team) as 0 | 1;
  for (const p of m.players) { p.charge = null; p.dive = p.role === 'gk' ? p.dive : null; p.action = p.team === team ? 'celebrate' : 'sad'; }
  emit(m, { type: 'goal', side: team, scorer: m.chars[team], own: !!by && by.team !== team, role: by?.role ?? 'fwd' });
}
function outOfPlay(m: FMatch, gs: 0 | 1 | null) {
  const b = m.ball, lastT = b.lastTeam ?? 0;
  if (gs !== null) {
    const defT = (attackDir(m, 0) > 0) === (gs === 1) ? 1 : 0; // el que defiende ese arco
    if (lastT !== defT) m.restart = { team: defT, x: 0, z: gs === 1 ? FIELD.len - 1.4 : 1.4, gk: true }; // saque del arquero
    else m.restart = { team: (1 - defT) as 0 | 1, x: Math.sign(b.x || 1) * (FIELD.hw - 1), z: gs === 1 ? FIELD.len - 1 : 1, gk: false }; // córner (simplificado)
  } else m.restart = { team: (1 - lastT) as 0 | 1, x: Math.sign(b.x) * (FIELD.hw - 0.8), z: clamp(b.z, 1, FIELD.len - 1), gk: false }; // lateral
  b.state = 'dead'; b.shot = null; b.receiver = null; b.vx *= 0.3; b.vz *= 0.3;
  for (const p of m.players) p.charge = null;
  m.phase = 'out'; m.phaseT = 0; emit(m, { type: 'out' });
}
function doRestart(m: FMatch) {
  const r = m.restart; m.restart = null; m.phase = 'play'; m.phaseT = 0;
  if (!r) return;
  let p: FPlayer;
  if (r.gk) { p = m.players.find(q => q.team === r.team && q.role === 'gk')!; p.x = r.x; p.z = r.z; p.dive = null; p.lift = 0; }
  else { p = m.players.filter(q => q.team === r.team && q.role !== 'gk').sort((a, c) => hyp(a.x - r.x, a.z - r.z) - hyp(c.x - r.x, c.z - r.z))[0]; p.x = r.x; p.z = r.z; }
  p.vx = p.vz = 0; p.tx = p.x; p.tz = p.z; p.node = null; p.hx = -Math.sign(r.x) || 0; p.hz = attackDir(m, r.team) * 0.5; const n = hyp(p.hx, p.hz) || 1; p.hx /= n; p.hz /= n;
  for (const q of m.players) if (q.team !== r.team && hyp(q.x - r.x, q.z - r.z) < 4) { const d = hyp(q.x - r.x, q.z - r.z) || 1; q.x = r.x + (q.x - r.x) / d * 4; q.z = r.z + (q.z - r.z) / d * 4; }
  giveBall(m, p);
}

// ---------------------------------------------------------------- Quién toca la pelota
function touches(m: FMatch) {
  const b = m.ball; if (b.owner !== null || m.phase !== 'play') return;
  const sp = hyp(b.vx, b.vz);
  let best: FPlayer | null = null, bd = 1e9;
  for (const p of m.players) {
    if (p.noBall > 0 || p.stun > 0 || p.slideT > 0) continue;
    if (p.role === 'gk') { if (keeperTouch(m, p)) return; continue; }
    const d = hyp(b.x - p.x, b.z - p.z), r = reachOf(p.char);
    if (d > r || b.y > 1.1 * SIZE[p.char] + 0.3) continue;
    // un remate o un pase fuerte que pasa cerca de un rival: no siempre lo para
    if (b.state === 'shot' && b.shot && b.shot.team !== p.team && m.rand() < 0.5) continue;
    if (b.state === 'pass' && b.receiver !== p.id && b.lastTeam !== p.team) {
      const lv = isHuman(m, p.team) ? 0.6 : m.teams[p.team].level;
      if (m.rand() > clamp(0.55 + lv * 0.3 - sp / 60, 0.25, 0.9)) { p.noBall = 0.25; continue; } // se le pasó
    }
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return;
  const intercept2 = b.lastTeam !== null && b.lastTeam !== best.team && (b.state === 'pass' || b.state === 'shot');
  if (b.state === 'pass' && b.lastTeam === best.team) m.teams[best.team].stats.passesOk++;
  if (intercept2) m.teams[best.team].stats.steals++;
  giveBall(m, best);
  best.node = null; best.tx = best.x; best.tz = best.z;
  emit(m, { type: 'control', side: best.team, intercept: intercept2 });
}
function keeperTouch(m: FMatch, p: FPlayer) {
  const b = m.ball, s = b.shot;
  if (s && s.team !== p.team && b.state === 'shot') {
    const dv = p.dive; if (!dv || dv.shot !== s.id) return false;
    if (!dv.save) return false; // se tiró pero no llega
    const hx = p.x, hy = p.lift + Math.min(dv.ty, 2.3 * SIZE[p.char] * 0.9);
    if (Math.abs(b.x - hx) > 1.5 || Math.abs(b.z - p.z) > 1.1 || Math.abs(b.y - hy) > 1.7) return false;
    const speed = hyp(b.vx, b.vz, b.vy);
    m.teams[p.team].stats.saves++;
    if (speed > 24 || m.rand() < 0.25) { // la rechaza
      const dir = attackDir(m, p.team);
      b.vz = Math.abs(b.vz) * 0.35 * dir + dir * 2; b.vx = (Math.sign(b.x - p.x || 1)) * (3 + m.rand() * 5); b.vy = 2 + m.rand() * 3;
      toFree(b); b.last = p.id; b.lastTeam = p.team; p.noBall = 0.5;
      emit(m, { type: 'save', side: p.team, parry: true });
    } else { giveBall(m, p); emit(m, { type: 'save', side: p.team, parry: false }); }
    return true;
  }
  // pelota suelta o pase cerca del arquero: la agarra (si está en su área)
  const own = ownGoalZ(m, p.team);
  if (Math.abs(b.z - own) > 9 || p.dive) return false;
  if (hyp(b.x - p.x, b.z - p.z) < 1.2 && b.y < 2.2 * SIZE[p.char]) { giveBall(m, p); emit(m, { type: 'control', side: p.team, intercept: b.lastTeam !== p.team }); return true; }
  return false;
}

// ---------------------------------------------------------------- Comandos del mouse / el dedo
export function tapNode(m: FMatch, side: 0 | 1, node: number) { m.cmd[side] = { ...(m.cmd[side] ?? {}), node }; }
export function tapPlayer(m: FMatch, side: 0 | 1, id: number) { const q = m.players[id]; if (!q) return; m.cmd[side] = { ...(m.cmd[side] ?? {}), ...(q.team === side ? { mate: id } : { foe: id }) }; }
// Lo que se ve mientras la persona carga (para el dibujo): a quién va el pase y qué tan tapado está.
export function preview(m: FMatch, side: 0 | 1): { kind: 'pass' | 'shot'; power: number; target: FPlayer | null; spot?: [number, number] | null; risk: number; col: -1 | 0 | 1 | null; row: 0 | 1 | null } | null {
  const p = ctrlOf(m, side); if (p.charge === null || m.ball.owner !== p.id) return null;
  const k = barPower(m, p);
  if (k > 0.5) return { kind: 'shot', power: k, target: null, risk: 0, col: p.aim.col, row: p.aim.row };
  const q = passTarget(m, p, k);
  let spot: [number, number] | null = null;
  if (!q) { const [dx, dz] = p.aimDir ?? [p.hx, p.hz], n = hyp(dx, dz) || 1; spot = [clamp(p.x + (dx / n) * passDist(k), -FIELD.hw + 0.5, FIELD.hw - 0.5), clamp(p.z + (dz / n) * passDist(k), 0.5, FIELD.len - 0.5)]; }
  return { kind: 'pass', power: k, target: q, spot, risk: q ? laneRisk(m, p.team, p.x, p.z, q.x, q.z) : spot ? laneRisk(m, p.team, p.x, p.z, spot[0], spot[1]) : 0, col: null, row: null };
}
// Una simulación rápida del resultado (para el Mundial: los partidos entre máquinas).
export function futbolScore(rand: () => number): [number, number] {
  let a = Math.floor(rand() * 4), b = Math.floor(rand() * 4); if (a === b) { if (rand() < 0.5) a++; else b++; }
  return [a, b];
}
