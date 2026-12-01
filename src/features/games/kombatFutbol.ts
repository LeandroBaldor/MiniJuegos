// Kombat Football: la lógica del partido (sin dibujo ni React). Es un calco de Kombat Basket llevado al fútbol: media
// cancha con un solo arco, los lugares marcados con círculos en el piso (3 en el área chica, 5 en el área grande y 5
// afuera) y los luchadores que caminan de un círculo a otro con las flechas. Se juega por turnos de ataque: el equipo
// que ataca tiene 30 segundos para patear al arco; después (gol, atajada, afuera, la cortan o la revientan) ataca el
// otro. Cada equipo son cuatro luchadores iguales: atacando, cuatro delanteros; defendiendo, tres defensores y el
// arquero.
//
// Un solo botón (ESPACIO): atacando, un toque = pase (con las flechas se elige a quién) y dos toques = remate (con las
// flechas se apunta); defendiendo, un toque = cambiar de jugador y dos toques = sacar la pelota afuera del estadio
// (si está al lado del que la tiene). Como en Kombat Basket, el resultado de cada pase y de cada remate se decide al
// patear y la animación lo muestra (la pelota nunca hace algo distinto de lo que pasó).
import { SIZE, STATS, type CharId, type StageId } from './kombat';

// ---------------------------------------------------------------- Medidas (metros; el arco en z = 0, la cancha hacia +z)
export const FIELD = { hw: 20, len: 26 }; // media cancha: x de −20 a 20, z de 0 (línea del arco) a 26 (mitad de cancha)
export const GOAL = { w: 8, h: 3.2, depth: 1.9, post: 0.12 };
export const SMALL = { hw: 6, d: 3.6 }; // el área chica
export const BIG = { hw: 13.5, d: 10.5 }; // el área grande
export const PEN_SPOT = 7.6;
export const BALL_R = 0.26;
export const G = 10.5;
export const HALF = 180; // cada tiempo: 3 minutos
export const POSSESSION = 30; // segundos para patear al arco
export const DOUBLE = 0.3; // dos toques de ESPACIO más juntos que esto = remate (o sacarla afuera)
export type Ring = 0 | 1 | 2; // 0 área chica, 1 área grande, 2 afuera
export interface Spot { id: number; ring: Ring; x: number; z: number; name: string }
// Los 13 lugares, prolijos: en arcos alrededor del arco, cada anillo ordenado de izquierda a derecha (x creciente).
export const SPOTS: Spot[] = [
  { id: 0, ring: 0, x: -3.4, z: 2.2, name: 'Área chica, palo izquierdo' },
  { id: 1, ring: 0, x: 0, z: 2.6, name: 'Área chica, al medio' },
  { id: 2, ring: 0, x: 3.4, z: 2.2, name: 'Área chica, palo derecho' },
  { id: 3, ring: 1, x: -10.5, z: 5.2, name: 'Área grande, punta izquierda' },
  { id: 4, ring: 1, x: -6, z: 8.3, name: 'Área grande, izquierda' },
  { id: 5, ring: 1, x: 0, z: 9.2, name: 'Área grande, al medio' },
  { id: 6, ring: 1, x: 6, z: 8.3, name: 'Área grande, derecha' },
  { id: 7, ring: 1, x: 10.5, z: 5.2, name: 'Área grande, punta derecha' },
  { id: 8, ring: 2, x: -16.5, z: 9.5, name: 'Afuera, por la izquierda' },
  { id: 9, ring: 2, x: -9.5, z: 14.6, name: 'Afuera, izquierda' },
  { id: 10, ring: 2, x: 0, z: 16.2, name: 'Afuera, al medio' },
  { id: 11, ring: 2, x: 9.5, z: 14.6, name: 'Afuera, derecha' },
  { id: 12, ring: 2, x: 16.5, z: 9.5, name: 'Afuera, por la derecha' },
];
export const RING_NAMES = ['Área chica', 'Área grande', 'Afuera del área'] as const;
const ringOf = (r: Ring) => SPOTS.filter(s => s.ring === r);
// El vecino de un lugar con las flechas: ← → por el mismo anillo; ↑ más cerca del arco, ↓ más lejos (el más cercano a lo ancho).
// (La cámara mira al arco desde la cancha: la derecha de la pantalla es +x.)
export function neighbor(id: number, dir: 'left' | 'right' | 'up' | 'down'): number | null {
  const s = SPOTS[id];
  if (dir === 'left' || dir === 'right') { const r = ringOf(s.ring), i = r.findIndex(q => q.id === id), j = i + (dir === 'right' ? 1 : -1); return r[j]?.id ?? null; }
  const ring = s.ring + (dir === 'up' ? -1 : 1); if (ring < 0 || ring > 2) return null;
  return ringOf(ring as Ring).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0].id;
}
// Los lugares de al lado (para saber si un defensor está pegado al que tiene la pelota).
const DIRS = ['left', 'right', 'up', 'down'] as const;
export const adjacent = (a: number, b: number) => a === b || DIRS.some(d => neighbor(a, d) === b) || DIRS.some(d => neighbor(b, d) === a);

// ---------------------------------------------------------------- Tipos
export type Role = 'fwd' | 'def' | 'gk';
export type PAction = 'idle' | 'run' | 'kick' | 'stun' | 'keeper' | 'dive' | 'save' | 'celebrate' | 'sad' | 'slide';
export interface FPlayer {
  id: number; team: 0 | 1; role: Role; char: CharId;
  x: number; z: number; vx: number; vz: number; hx: number; hz: number;
  spot: number | null; tx: number; tz: number; // el lugar al que va (el arquero no tiene)
  action: PAction; actionT: number; kickT: number; stun: number; thinkT: number;
  dive: { t: number; dur: number; x0: number; tx: number; ty: number } | null; lift: number;
  hop: { fx: number; fz: number; t: number; dur: number } | null; // el salto de un círculo al de al lado (como en Kombat Basket)
  path: number[]; // los próximos círculos (de a uno; −1 = el arco, para el arquero)
}
export type Outcome = 'goal' | 'save' | 'block' | 'post' | 'wide' | 'over';
export type BallState = 'held' | 'pass' | 'shot' | 'clear' | 'loose' | 'dead';
export interface FBall {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; owner: number | null; state: BallState;
  t: number; dur: number; // la jugada en curso: cuánto lleva y cuánto dura el viaje
  from: [number, number, number]; to: [number, number, number]; arc: number; // de dónde a dónde (y qué tan alta va)
  receiver: number | null; outcome: Outcome | 'pass' | 'cut' | 'clear' | 'timeout' | null; by: number | null; // quién patea / quién recibe o la corta
}
export interface FStats { shots: number; onTarget: number; passes: number; cuts: number; clears: number; saves: number }
export interface FTeam { char: CharId; goals: number; human: boolean; level: number; ctrl: number; stats: FStats }
export type FPhase = 'rps' | 'setup' | 'play' | 'shot' | 'after' | 'half' | 'end';
export interface FInput { up: boolean; down: boolean; left: boolean; right: boolean; act: boolean }
export const noFInput = (): FInput => ({ up: false, down: false, left: false, right: false, act: false });
export type FEvent =
  | { type: 'move'; side: 0 | 1 } | { type: 'pass'; side: 0 | 1 } | { type: 'receive'; side: 0 | 1 } | { type: 'cut'; side: 0 | 1 }
  | { type: 'shoot'; side: 0 | 1; ring: Ring } | { type: 'save'; side: 0 | 1 } | { type: 'block'; side: 0 | 1 } | { type: 'post' } | { type: 'miss'; over: boolean }
  | { type: 'goal'; side: 0 | 1; scorer: CharId; ring: Ring } | { type: 'clear'; side: 0 | 1; ok: boolean } | { type: 'timeout'; side: 0 | 1 }
  | { type: 'switch'; side: 0 | 1 } | { type: 'possession'; side: 0 | 1 } | { type: 'whistle'; kind: 'kickoff' | 'half' | 'end' }
  | { type: 'halftime' } | { type: 'penalties' } | { type: 'bounce'; power: number };
export interface FMatch {
  stage: StageId; chars: [CharId, CharId]; teams: [FTeam, FTeam]; players: FPlayer[]; ball: FBall;
  time: number; clock: number; poss: number; half: 1 | 2; phase: FPhase; phaseT: number;
  attack: 0 | 1; first: 0 | 1; // quién ataca ahora y quién atacó primero en el primer tiempo
  winner: 0 | 1 | null; penalties: boolean; net: { t: number; x: number; y: number } | null;
  taps: [{ t0: number; aim: FInput } | null, { t0: number; aim: FInput } | null]; // el primer toque de ESPACIO (y las flechas que se tocaron)
  pend: [{ dir: 'left' | 'right' | 'up' | 'down'; t0: number } | null, { dir: 'left' | 'right' | 'up' | 'down'; t0: number } | null]; // una flecha recién tocada (espera un instante: si enseguida toca ESPACIO, es para apuntar)
  rand: () => number; events: FEvent[]; prev: [FInput, FInput]; cmd: [number | null, number | null]; // cmd: un círculo tocado con el mouse / el dedo
}

// ---------------------------------------------------------------- Ayudas
const hyp = Math.hypot;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const speedOf = (c: CharId) => 5 * (0.72 + STATS[c].speed / 100 * 0.5) / Math.pow(SIZE[c], 0.3); // (los petizos corren más)
export const kickPowerOf = (c: CharId) => (0.8 + STATS[c].strength / 100 * 0.35) * Math.pow(SIZE[c], 0.35);
const emit = (m: FMatch, e: FEvent) => { m.events.push(e); };
export const takeEvents = (m: FMatch) => { const e = m.events; m.events = []; return e; };
export const defense = (m: FMatch) => (1 - m.attack) as 0 | 1;
export const carrier = (m: FMatch) => (m.ball.owner === null ? null : m.players[m.ball.owner]);
export const ctrlOf = (m: FMatch, t: 0 | 1) => m.players[m.teams[t].ctrl];
export const isHuman = (m: FMatch, t: 0 | 1) => m.teams[t].human;
export const keeperOf = (m: FMatch) => m.players.find(p => p.team === defense(m) && p.role === 'gk')!;
export const clockText = (s: number) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
export const occupant = (m: FMatch, spot: number, except?: FPlayer) => m.players.find(p => p !== except && p.spot === spot) ?? null;
// Un lugar ocupado por un rival queda bloqueado (como los lugares bloqueados de Kombat Basket).
export const blockedFor = (m: FMatch, team: 0 | 1, spot: number) => m.players.some(p => p.spot === spot && p.team !== team);
// Qué tan tapada está la línea de a hacia b por los rivales (0 libre … 1 alguien justo en el medio).
export function laneRisk(m: FMatch, team: 0 | 1, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, d = Math.max(0.5, hyp(dx, dz)); let r = 0;
  for (const o of m.players) {
    if (o.team === team || o.role === 'gk' || o.stun > 0) continue;
    const u = clamp(((o.x - ax) * dx + (o.z - az) * dz) / (d * d), 0, 1), off = hyp(o.x - (ax + dx * u), o.z - (az + dz * u));
    if (u > 0.08 && u < 0.97) r = Math.max(r, clamp(1 - off / 1.6, 0, 1));
  }
  return r;
}
const nearestOnLane = (m: FMatch, team: 0 | 1, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, d = Math.max(0.5, hyp(dx, dz));
  const off = (o: FPlayer) => { const u = clamp(((o.x - ax) * dx + (o.z - az) * dz) / (d * d), 0, 1); return hyp(o.x - (ax + dx * u), o.z - (az + dz * u)); };
  return m.players.filter(o => o.team !== team && o.role === 'def').sort((a, c) => off(a) - off(c))[0] ?? null;
};

// ---------------------------------------------------------------- El partido nuevo
// levels: por equipo, null = lo maneja una persona; si no, la dificultad de la máquina (0 fácil … 1 difícil).
export function newMatch(stage: StageId, chars: [CharId, CharId], levels: [number | null, number | null], rand: () => number = Math.random): FMatch {
  const teams = [0, 1].map(t => ({ char: chars[t], goals: 0, human: levels[t] === null, level: levels[t] ?? 0.55, ctrl: t * 4, stats: { shots: 0, onTarget: 0, passes: 0, cuts: 0, clears: 0, saves: 0 } })) as [FTeam, FTeam];
  const players: FPlayer[] = [];
  for (const t of [0, 1] as const) for (let i = 0; i < 4; i++) players.push({
    id: players.length, team: t, role: 'fwd', char: chars[t], x: 0, z: FIELD.len - 2, vx: 0, vz: 0, hx: 0, hz: -1,
    spot: null, tx: 0, tz: FIELD.len - 2, action: 'idle', actionT: 0, kickT: 0, stun: 0, thinkT: rand(), dive: null, lift: 0, hop: null, path: [],
  });
  const m: FMatch = {
    stage, chars, teams, players,
    ball: { x: 0, y: BALL_R, z: FIELD.len - 6, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, state: 'dead', t: 0, dur: 0, from: [0, 0, 0], to: [0, 0, 0], arc: 0, receiver: null, outcome: null, by: null },
    time: 0, clock: HALF, poss: POSSESSION, half: 1, phase: 'rps', phaseT: 0, attack: 0, first: 0, winner: null, penalties: false, net: null,
    taps: [null, null], pend: [null, null], rand, events: [], prev: [noFInput(), noFInput()], cmd: [null, null],
  };
  setupPossession(m, 0, true);
  m.phase = 'rps'; m.events = [];
  return m;
}
// Después del piedra, papel o tijera: quién ataca primero.
export function startMatch(m: FMatch, attackFirst: 0 | 1) { m.first = attackFirst; setupPossession(m, attackFirst, true); emit(m, { type: 'whistle', kind: 'kickoff' }); }
// Un ataque nuevo: los cuatro delanteros afuera del área (el del medio con la pelota), tres defensores en el área grande y
// el arquero en el arco. Caminan a sus lugares y arranca la cuenta de 30.
const START_ATT = [10, 9, 11, 3], START_DEF = [4, 5, 6];
function setupPossession(m: FMatch, team: 0 | 1, snap = false) {
  m.attack = team; m.poss = POSSESSION; m.phase = 'setup'; m.phaseT = 0; m.taps = [null, null]; m.pend = [null, null]; m.net = null; m.cmd = [null, null];
  const att = m.players.filter(p => p.team === team), def = m.players.filter(p => p.team !== team);
  att.forEach((p, i) => { p.role = 'fwd'; routeTo(m, p, START_ATT[i], snap); });
  def.forEach((p, i) => { if (i < 3) { p.role = 'def'; routeTo(m, p, START_DEF[i], snap); } else { p.role = 'gk'; routeTo(m, p, -1, snap); } });
  for (const p of m.players) { p.stun = 0; p.dive = null; p.lift = 0; p.kickT = 0; p.thinkT = 0.4 + m.rand() * 0.6; if (snap) { p.x = p.tx; p.z = p.tz; p.vx = p.vz = 0; p.hop = null; p.path = []; } }
  const b = m.ball; b.owner = att[0].id; b.state = 'held'; b.outcome = null; b.receiver = null; b.by = null; b.vx = b.vy = b.vz = 0;
  if (snap) { b.x = att[0].x; b.z = att[0].z - 0.6; b.y = BALL_R; }
  m.teams[team].ctrl = att[0].id; m.teams[(1 - team) as 0 | 1].ctrl = def[1].id; // (la persona maneja al que tiene la pelota / al defensor del medio)
  emit(m, { type: 'possession', side: team });
}
// Todos se paran justo encima de su círculo y pasan de uno al de al lado de un salto (nunca corren por la cancha).
export const GK_POS: [number, number] = [0, 0.9];
export const HOP = 0.55; // lo que dura un salto (el MOVE de Kombat Basket); los rápidos un poco menos, los pesados un poco más
export const hopDur = (c: CharId) => clamp(HOP * 4.6 / speedOf(c), 0.42, 0.72);
function goTo(p: FPlayer, spot: number) {
  p.spot = spot < 0 ? null : spot;
  const [x, z] = spot < 0 ? GK_POS : [SPOTS[spot].x, SPOTS[spot].z];
  p.tx = x; p.tz = z;
  if (hyp(x - p.x, z - p.z) > 0.05) p.hop = { fx: p.x, fz: p.z, t: 0, dur: hopDur(p.char) }; else p.hop = null;
}
export const hopping = (p: FPlayer) => !!p.hop || p.path.length > 0;
// Los vecinos de cada círculo (los de las flechas) y el camino más corto de círculo en círculo.
const ADJ: number[][] = SPOTS.map(a => SPOTS.filter(b => b.id !== a.id && adjacent(a.id, b.id)).map(b => b.id));
export function spotPath(from: number, to: number, avoid: (s: number) => boolean = () => false): number[] | null {
  if (from === to) return [];
  const prev = new Map<number, number>([[from, from]]), q = [from];
  while (q.length) {
    const a = q.shift()!;
    for (const b of ADJ[a]) { if (prev.has(b) || (b !== to && avoid(b))) continue; prev.set(b, a); if (b === to) { const out = [b]; let c = a; while (c !== from) { out.unshift(c); c = prev.get(c)!; } return out; } q.push(b); }
  }
  return null;
}
const nearestSpot = (x: number, z: number) => SPOTS.reduce((a, s) => (hyp(s.x - x, s.z - z) < hyp(a.x - x, a.z - z) ? s : a)).id;
// A un lugar (o al arco, −1) de salto en salto (en el armado de cada ataque; nadie lo puede bloquear).
function routeTo(m: FMatch, p: FPlayer, goal: number, snap: boolean) {
  p.hop = null; p.path = [];
  if (snap) { goTo(p, goal); p.hop = null; return; }
  const start = p.spot ?? nearestSpot(p.x, p.z), end = goal < 0 ? 1 : goal; // (al arco se llega pasando por el círculo del medio del área chica)
  const path = spotPath(start, end) ?? [end];
  if (p.spot === null && hyp(p.x - SPOTS[start].x, p.z - SPOTS[start].z) > 0.3) path.unshift(start);
  if (goal < 0) path.push(-1);
  p.path = path;
}

// ---------------------------------------------------------------- Pasos
export function stepMatch(m: FMatch, inputs: [FInput, FInput], dt: number) {
  if (!(dt > 0)) return; // (un cuadro sin tiempo, o con el reloj para atrás: no hace nada)
  m.time += dt; m.phaseT += dt;
  if (m.net) { m.net.t += dt; if (m.net.t > 1.8) m.net = null; }
  const done = () => { m.prev = [{ ...inputs[0] }, { ...inputs[1] }]; };
  if (m.phase === 'rps' || m.phase === 'end') { moveAll(m, dt); ballStep(m, dt); return done(); }
  if (m.phase === 'half') {
    moveAll(m, dt); ballStep(m, dt);
    if (m.phaseT > 2.6) { m.half = 2; m.clock = HALF; setupPossession(m, (1 - m.first) as 0 | 1); emit(m, { type: 'whistle', kind: 'kickoff' }); } // (en el segundo tiempo empieza el otro)
    return done();
  }
  m.clock = Math.max(0, m.clock - dt); // (el reloj del tiempo corre siempre)
  if (m.phase === 'after') { // la jugada terminó: un momento para ver qué pasó y cambia el ataque
    keeper(m, dt); moveAll(m, dt); ballStep(m, dt);
    if (m.phaseT > (m.ball.outcome === 'goal' ? 2.6 : 1.8)) { if (m.clock <= 0) endHalf(m); else setupPossession(m, defense(m)); }
    return done();
  }
  if (m.phase === 'setup') { keeper(m, dt); moveAll(m, dt); ballStep(m, dt); if (m.clock <= 0) { endHalf(m); return done(); } if (m.phaseT > 1.0 && settled(m)) { m.phase = 'play'; m.phaseT = 0; } return done(); }
  // jugando (también mientras viaja un pase o un remate)
  if (m.phase === 'play' && m.ball.state === 'held') {
    m.poss -= dt;
    if (m.poss <= 0 || m.clock <= 0) { if (m.poss <= 0) emit(m, { type: 'timeout', side: m.attack }); m.poss = Math.max(0, m.poss); finish(m, 'timeout'); }
    else {
      for (const t of [0, 1] as const) if (isHuman(m, t)) human(m, t, inputs[t], m.prev[t]);
      for (const p of m.players) if (!(isHuman(m, p.team) && m.teams[p.team].ctrl === p.id)) brain(m, p, dt);
    }
  }
  keeper(m, dt);
  moveAll(m, dt);
  ballStep(m, dt);
  done();
}
const settled = (m: FMatch) => m.players.every(p => !hopping(p));
function endHalf(m: FMatch) {
  if (m.half === 1) { m.phase = 'half'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'half' }); emit(m, { type: 'halftime' }); return; }
  m.phase = 'end'; m.phaseT = 0; emit(m, { type: 'whistle', kind: 'end' });
  const [a, b] = [m.teams[0].goals, m.teams[1].goals];
  if (a === b) { m.penalties = true; m.winner = null; emit(m, { type: 'penalties' }); } else m.winner = a > b ? 0 : 1;
  for (const p of m.players) { p.action = m.winner === null ? 'idle' : p.team === m.winner ? 'celebrate' : 'sad'; p.path = []; }
}
// Termina el ataque (el resultado ya se vio): después de un momento, ataca el otro.
function finish(m: FMatch, outcome: FBall['outcome']) { m.phase = 'after'; m.phaseT = 0; if (outcome) m.ball.outcome = outcome; if (m.ball.state === 'held') m.ball.state = 'dead'; m.ball.owner = null; m.taps = [null, null]; }

// ---------------------------------------------------------------- La persona
export const AIM_WAIT = 0.12; // una flecha espera esto antes de mover (si en ese rato toca ESPACIO, la flecha apunta)
function human(m: FMatch, t: 0 | 1, i: FInput, prev: FInput) {
  const p = ctrlOf(m, t), att = t === m.attack;
  if (p.stun > 0) { m.taps[t] = null; m.pend[t] = null; return; }
  const tap = m.taps[t], pressed = i.act && !prev.act;
  // las flechas: al círculo vecino (como en Kombat Basket); con un toque de ESPACIO en marcha, apuntan
  for (const d of DIRS) if (i[d] && !prev[d]) { if (tap) tap.aim[d] = true; else m.pend[t] = { dir: d, t0: m.time }; }
  const pm = m.pend[t];
  if (pm && pressed && i[pm.dir]) m.pend[t] = null; // (tocó ESPACIO con la flecha apretada: era para apuntar)
  else if (pm && m.time - pm.t0 >= AIM_WAIT && !p.hop) { m.pend[t] = null; p.path = []; if (p.spot !== null) tryMove(m, p, pm.dir); } // (si está saltando, la flecha espera a que llegue)
  const c = m.cmd[t]; m.cmd[t] = null;
  if (c !== null && p.spot !== null && c !== p.spot) { const path = spotPath(p.spot, c, s => blockedFor(m, t, s)); if (path) { p.path = path; m.pend[t] = null; } } // (tocó un círculo lejos: va de salto en salto)
  // ESPACIO: un toque o dos
  if (pressed) {
    if (tap && m.time - tap.t0 < DOUBLE) { m.taps[t] = null; const aim = merge(tap.aim, i); if (att) { if (m.ball.owner === p.id) shoot(m, p, aimOf(aim)); } else clearBall(m, p); return; }
    m.taps[t] = { t0: m.time, aim: { ...i, act: false } };
  } else if (tap && m.time - tap.t0 >= DOUBLE) { // un solo toque
    m.taps[t] = null;
    if (att) { if (m.ball.owner === p.id) pass(m, p, dirOf(merge(tap.aim, i))); } else switchDefender(m, t);
  }
}
const merge = (a: FInput, b: FInput): FInput => ({ up: a.up || b.up, down: a.down || b.down, left: a.left || b.left, right: a.right || b.right, act: false });
export const dirOf = (i: FInput): [number, number] | null => { const sx = (i.right ? 1 : 0) - (i.left ? 1 : 0), sy = (i.up ? 1 : 0) - (i.down ? 1 : 0); return sx || sy ? [sx, -sy] : null; }; // (arriba = hacia el arco, −z)
const aimOf = (i: FInput) => ({ col: ((i.right ? 1 : 0) - (i.left ? 1 : 0)) as -1 | 0 | 1, row: (i.up ? 1 : 0) as 0 | 1 });
function tryMove(m: FMatch, p: FPlayer, d: 'left' | 'right' | 'up' | 'down') {
  const to = neighbor(p.spot!, d); if (to === null) return false;
  return tryMoveTo(m, p, to);
}
function tryMoveTo(m: FMatch, p: FPlayer, to: number) {
  if (p.spot === null || !adjacent(p.spot, to) || p.hop) return false; // (de a un círculo, y solo cuando llegó)
  const o = occupant(m, to, p);
  if (o && o.team !== p.team) return false; // (bloqueado por un rival)
  if (o) { o.path = []; goTo(o, p.spot); } // (con un compañero, cambian de lugar)
  goTo(p, to);
  emit(m, { type: 'move', side: p.team });
  return true;
}
// La máquina: un solo salto hacia el lugar que quiere (el próximo círculo del camino).
function stepToward(m: FMatch, p: FPlayer, goal: number) {
  if (p.spot === null || goal === p.spot) return false;
  const path = spotPath(p.spot, goal, s => blockedFor(m, p.team, s));
  return !!path && path.length > 0 && tryMoveTo(m, p, path[0]);
}
function switchDefender(m: FMatch, t: 0 | 1) {
  const b = m.ball, cur = ctrlOf(m, t);
  const defs = m.players.filter(q => q.team === t && q.role === 'def' && q !== cur).sort((a, c) => hyp(a.x - b.x, a.z - b.z) - hyp(c.x - b.x, c.z - b.z));
  if (defs[0]) { m.teams[t].ctrl = defs[0].id; emit(m, { type: 'switch', side: t }); }
}

// ---------------------------------------------------------------- Pases (el resultado se decide al patear)
// A quién: con las flechas, el compañero que más está en esa dirección; si no, el mejor ubicado (cerca del arco y libre).
export function passTarget(m: FMatch, p: FPlayer, dir: [number, number] | null): FPlayer | null {
  let best: FPlayer | null = null, bs = -1e9;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.role === 'gk') continue;
    const dx = q.tx - p.x, dz = q.tz - p.z, d = Math.max(0.5, hyp(dx, dz)), risk = laneRisk(m, p.team, p.x, p.z, q.tx, q.tz);
    const s = dir ? ((dx * dir[0] + dz * dir[1]) / (d * hyp(dir[0], dir[1]))) * 3 - d / 30 - risk * 0.3 : -hyp(q.tx, q.tz) / 8 - risk * 2;
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}
function pass(m: FMatch, p: FPlayer, dir: [number, number] | null) {
  const q = passTarget(m, p, dir); if (!q) return;
  const b = m.ball, risk = laneRisk(m, p.team, p.x, p.z, q.tx, q.tz), lv = isHuman(m, p.team) ? 0.6 : m.teams[p.team].level;
  // ¿lo corta un defensor? (el que está más en el camino)
  const cutter = risk > 0.15 && m.rand() < risk * (0.8 - lv * 0.25) ? nearestOnLane(m, p.team, p.x, p.z, q.tx, q.tz) : null;
  const to: [number, number, number] = cutter ? [cutter.x, BALL_R, cutter.z] : [q.tx, BALL_R, q.tz];
  launch(m, p, to, cutter ? 'cut' : 'pass', 0.05);
  b.receiver = cutter ? cutter.id : q.id; b.by = p.id; b.state = 'pass';
  b.dur = Math.max(0.55, hyp(to[0] - b.x, to[2] - b.z) / 9.5); // (los pases van tranquilos)
  m.teams[p.team].stats.passes++;
  emit(m, { type: 'pass', side: p.team });
}
function launch(m: FMatch, p: FPlayer, to: [number, number, number], outcome: FBall['outcome'], arc: number) {
  const b = m.ball;
  b.owner = null; b.from = [b.x, b.y, b.z]; b.to = to; b.t = 0; b.outcome = outcome; b.arc = arc;
  p.kickT = 0.3; p.action = 'kick'; p.actionT = 0;
  const dx = to[0] - p.x, dz = to[2] - p.z, n = hyp(dx, dz) || 1; p.hx = dx / n; p.hz = dz / n;
  m.taps = [null, null];
}

// ---------------------------------------------------------------- Remates (como en Kombat Penales: seis zonas del arco)
export const ZONE_X = (col: -1 | 0 | 1) => col * (GOAL.w / 2 - 0.85);
export const ZONE_Y = (row: 0 | 1) => (row ? GOAL.h - 0.65 : 0.5);
// Las chances de un remate desde donde está: errarlo, que lo tape un defensor y que lo ataje el arquero.
export function shotOdds(m: FMatch, p: FPlayer, col: -1 | 0 | 1, row: 0 | 1) {
  const ring = (p.spot !== null ? SPOTS[p.spot].ring : 2) as Ring, gk = keeperOf(m), human = isHuman(m, p.team), lv = m.teams[p.team].level, glv = isHuman(m, gk.team) ? 0.55 : m.teams[gk.team].level;
  const miss = [0.07, 0.17, 0.3][ring] + (human ? 0 : (1 - lv) * 0.12) + (col !== 0 && row ? 0.06 : 0) - (kickPowerOf(p.char) - 1) * 0.05;
  const block = clamp(laneRisk(m, p.team, p.x, p.z, ZONE_X(col), 0) * 0.65, 0, 0.6);
  const far = Math.abs(ZONE_X(col) - gk.x);
  const save = clamp(0.95 - far * 0.1 - [0.15, 0.05, -0.1][ring] + (glv - 0.55) * 0.3 - (row ? 0.05 : 0) - (kickPowerOf(p.char) - 1) * 0.15, 0.08, 0.88);
  return { miss: clamp(miss, 0.02, 0.6), block, save, ring };
}
function shoot(m: FMatch, p: FPlayer, aim: { col: -1 | 0 | 1; row: 0 | 1 }) {
  const b = m.ball, o = shotOdds(m, p, aim.col, aim.row), gk = keeperOf(m), glv = isHuman(m, gk.team) ? 0.55 : m.teams[gk.team].level;
  let outcome: Outcome;
  if (m.rand() < o.block) outcome = 'block';
  else if (m.rand() < o.miss) outcome = m.rand() < 0.22 ? 'post' : m.rand() < 0.45 ? 'over' : 'wide';
  else outcome = m.rand() < o.save ? 'save' : 'goal';
  const side = aim.col || (m.rand() < 0.5 ? -1 : 1);
  let to: [number, number, number] = [ZONE_X(aim.col) + (m.rand() - 0.5) * 0.6, ZONE_Y(aim.row) + (m.rand() - 0.5) * 0.3, -0.2];
  if (outcome === 'wide') to = [side * (GOAL.w / 2 + 0.8 + m.rand() * 1.6), 0.4 + m.rand() * 2, -0.5];
  if (outcome === 'over') to = [to[0], GOAL.h + 0.6 + m.rand(), -0.5];
  if (outcome === 'post') to = m.rand() < 0.35 ? [to[0], GOAL.h, 0] : [side * GOAL.w / 2, 0.6 + m.rand() * 1.8, 0];
  let blocker: FPlayer | null = null;
  if (outcome === 'block') { blocker = nearestOnLane(m, p.team, p.x, p.z, to[0], 0); if (blocker) to = [blocker.x, 1.0, blocker.z]; else outcome = 'save'; }
  if (outcome === 'save') { const tx = clamp(to[0], -GOAL.w / 2 + 0.3, GOAL.w / 2 - 0.3); gk.dive = { t: 0, dur: 0, x0: gk.x, tx, ty: to[1] }; to = [tx, Math.min(to[1], 2.3 * SIZE[gk.char] * 0.85), 0.9]; }
  else if (outcome !== 'block') { // se tira, pero no llega (o para el otro lado)
    const wrong = m.rand() < 0.4, reach = to[0] > gk.x ? Math.min(gk.x + 1.3, to[0] - 1.5) : Math.max(gk.x - 1.3, to[0] + 1.5);
    gk.dive = { t: 0, dur: 0, x0: gk.x, tx: clamp(wrong ? gk.x - Math.sign(to[0] - gk.x || 1) * 1.6 : reach, -GOAL.w / 2 + 0.3, GOAL.w / 2 - 0.3), ty: to[1] };
  }
  launch(m, p, to, outcome, 0);
  const d = hyp(to[0] - b.x, to[2] - b.z), speed = clamp(32 + kickPowerOf(p.char) * 12, 32, 50); // (los remates salen como balas)
  b.dur = Math.max(0.2, d / speed); b.state = 'shot'; b.by = p.id; b.receiver = blocker?.id ?? null;
  if (gk.dive) { gk.dive.dur = Math.max(0.14, b.dur - 0.02); gk.dive.t = -0.02 - (1 - glv) * 0.03; } // (reacciona cuando sale la pelota, no antes)
  m.phase = 'shot'; m.phaseT = 0;
  m.teams[p.team].stats.shots++; if (outcome === 'goal' || outcome === 'save') m.teams[p.team].stats.onTarget++;
  emit(m, { type: 'shoot', side: p.team, ring: o.ring });
}

// ---------------------------------------------------------------- Sacarla afuera del estadio (dos toques defendiendo)
export function canClear(m: FMatch, p: FPlayer) { const c = carrier(m); return !!c && p.spot !== null && c.spot !== null && p.stun <= 0 && (adjacent(p.spot, c.spot) || hyp(p.x - c.x, p.z - c.z) < 6.5); }
function clearBall(m: FMatch, p: FPlayer) {
  const c = carrier(m); if (!c || p.stun > 0) return;
  if (!canClear(m, p)) { emit(m, { type: 'clear', side: p.team, ok: false }); p.stun = 0.45; return; } // (muy lejos: no llega)
  const lv = isHuman(m, p.team) ? 0.6 : m.teams[p.team].level;
  const ok = m.rand() < clamp(0.42 + lv * 0.2 + (STATS[p.char].strength - STATS[c.char].strength) / 400 - (c.spot !== null && SPOTS[c.spot].ring === 2 ? 0.08 : 0), 0.2, 0.75);
  if (!ok) { p.stun = 1.0; p.action = 'slide'; p.actionT = 0; emit(m, { type: 'clear', side: p.team, ok: false }); return; }
  // ¡afuera del estadio! (bien alto, hacia la tribuna)
  const b = m.ball, side = c.x === 0 ? (m.rand() < 0.5 ? -1 : 1) : Math.sign(c.x);
  launch(m, p, [side * (FIELD.hw + 14), 0, c.z + 8 + m.rand() * 8], 'clear', 22);
  b.dur = 1.5; b.state = 'clear'; b.by = p.id; c.stun = 0.6;
  m.teams[p.team].stats.clears++;
  m.phase = 'shot'; m.phaseT = 0;
  emit(m, { type: 'clear', side: p.team, ok: true });
}

// ---------------------------------------------------------------- La pelota (sigue el viaje decidido)
function ballStep(m: FMatch, dt: number) {
  const b = m.ball;
  if (b.owner !== null) { // con el que la tiene: adelante del pie, con toquecitos al caminar
    const p = m.players[b.owner], sp = hyp(p.vx, p.vz), reach = 0.45 + 0.15 * SIZE[p.char];
    const tx = p.x + p.hx * reach, tz = p.z + p.hz * reach, k = 1 - Math.exp(-dt * (sp > 0.5 ? 9 : 14));
    b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.vx = sp * p.hx; b.vz = sp * p.hz;
    b.y = BALL_R + (sp > 0.5 ? Math.abs(Math.sin(m.time * 9 + p.id)) * 0.18 : 0); b.spin += sp * dt / BALL_R;
    return;
  }
  if (b.state === 'pass' || b.state === 'shot' || b.state === 'clear') {
    b.t += dt;
    const k = clamp(b.t / b.dur, 0, 1), [x0, y0, z0] = b.from, [x1, y1, z1] = b.to;
    const nx = lerp(x0, x1, k), nz = lerp(z0, z1, k), ny = lerp(y0, y1, k) + Math.sin(Math.PI * k) * (b.arc || (b.state === 'shot' ? Math.max(0.3, y1 - y0) * 0.25 : 0));
    b.vx = (nx - b.x) / dt; b.vz = (nz - b.z) / dt; b.vy = (ny - b.y) / dt; b.x = nx; b.y = Math.max(BALL_R, ny); b.z = nz; b.spin += hyp(b.vx, b.vz) * dt / BALL_R;
    if (k >= 1) arrive(m);
    return;
  }
  if (b.state === 'dead' && m.phase !== 'after') return;
  // suelta (después de un rebote, un gol o una atajada): física simple
  b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y <= BALL_R) { b.y = BALL_R; if (b.vy < -1.6) { emit(m, { type: 'bounce', power: Math.min(1, -b.vy / 9) }); b.vy = -b.vy * 0.45; b.vx *= 0.8; b.vz *= 0.8; } else b.vy = 0; }
  const v = hyp(b.vx, b.vz); if (b.y <= BALL_R + 0.01 && v > 0) { const nv = Math.max(0, v - (1.4 + 0.42 * v) * dt); b.vx *= nv / v; b.vz *= nv / v; }
  b.spin += v * dt / BALL_R;
  if (m.net && b.z < 0) { // adentro del arco: la red la frena
    if (b.z < -GOAL.depth + 0.3) { b.z = -GOAL.depth + 0.3; b.vz *= -0.15; b.vx *= 0.5; }
    if (Math.abs(b.x) > GOAL.w / 2 - 0.2) { b.x = Math.sign(b.x) * (GOAL.w / 2 - 0.2); b.vx *= -0.3; }
    if (b.y > GOAL.h - 0.2) { b.y = GOAL.h - 0.2; b.vy = -Math.abs(b.vy) * 0.3; }
  }
}
// La pelota llegó adonde iba: lo que se decidió al patear.
function arrive(m: FMatch) {
  const b = m.ball, o = b.outcome, kicker = b.by !== null ? m.players[b.by] : null, att = m.attack;
  if (b.state === 'pass') {
    const q = b.receiver !== null ? m.players[b.receiver] : null;
    if (o === 'pass' && q) { b.owner = q.id; b.state = 'held'; if (isHuman(m, q.team)) m.teams[q.team].ctrl = q.id; m.phase = 'play'; emit(m, { type: 'receive', side: q.team }); return; }
    // la cortó un defensor: la despeja y termina el ataque
    b.state = 'loose'; b.vx = (m.rand() - 0.5) * 8; b.vz = 6 + m.rand() * 4; b.vy = 3;
    if (q) { q.kickT = 0.3; q.action = 'kick'; m.teams[q.team].stats.cuts++; }
    emit(m, { type: 'cut', side: defense(m) }); finish(m, 'cut'); return;
  }
  if (b.state === 'clear') { b.state = 'dead'; finish(m, 'clear'); return; } // (se fue a la tribuna)
  // remate
  b.state = 'loose';
  const sp = Math.max(8, hyp(b.to[0] - b.from[0], b.to[2] - b.from[2]) / Math.max(0.2, b.dur));
  if (o === 'goal') { b.vx = 0; b.vz = -sp * 0.4; b.vy = 0; m.net = { t: 0, x: b.x, y: b.y }; m.teams[att].goals++; emit(m, { type: 'goal', side: att, scorer: m.chars[att], ring: kicker?.spot != null ? SPOTS[kicker.spot].ring : 2 }); for (const p of m.players) p.action = p.team === att ? 'celebrate' : 'sad'; }
  else if (o === 'save') { const gk = keeperOf(m); b.vx = 0; b.vz = 0; b.vy = 0; b.x = gk.x; b.z = 1.15; b.y = Math.max(BALL_R, Math.min(b.y, 1.6)); b.state = 'dead'; m.teams[gk.team].stats.saves++; emit(m, { type: 'save', side: gk.team }); }
  else if (o === 'block') { b.vx = (m.rand() - 0.5) * 10; b.vz = 5 + m.rand() * 4; b.vy = 4; emit(m, { type: 'block', side: defense(m) }); }
  else if (o === 'post') { b.vx = (m.rand() - 0.5) * 6 - Math.sign(b.x) * 3; b.vz = 6 + m.rand() * 3; b.vy = 2 + m.rand() * 2; emit(m, { type: 'post' }); }
  else { b.vx = (b.to[0] - b.from[0]) / b.dur * 0.6; b.vz = -sp * 0.6; b.vy = 0.5; emit(m, { type: 'miss', over: o === 'over' }); }
  finish(m, o);
}

// ---------------------------------------------------------------- El arquero (sigue a la pelota; se tira cuando sale el remate)
function keeper(m: FMatch, dt: number) {
  const gk = keeperOf(m), b = m.ball;
  if (gk.dive) {
    const dv = gk.dive; dv.t += dt; const k = clamp(dv.t / dv.dur, 0, 1), e = 1 - (1 - k) * (1 - k);
    if (dv.t > 0) { gk.x = lerp(dv.x0, dv.tx, e); gk.tx = gk.x; gk.lift = Math.sin(Math.PI * Math.min(1, k)) * Math.max(0, dv.ty - 1.1) * 0.55; gk.action = Math.abs(dv.tx - dv.x0) > 0.7 ? 'dive' : 'save'; gk.actionT = k; }
    if (dv.t > dv.dur + 0.9) { gk.dive = null; gk.lift = 0; }
    return;
  }
  if ((m.phase === 'play' || m.phase === 'setup') && !hopping(gk)) { gk.tx = clamp(b.x * 0.22, -GOAL.w / 2 + 0.7, GOAL.w / 2 - 0.7); gk.tz = 0.9; }
}

// ---------------------------------------------------------------- La máquina
function brain(m: FMatch, p: FPlayer, dt: number) {
  if (p.role === 'gk' || p.stun > 0 || m.ball.state !== 'held' || hopping(p)) return;
  const lv = m.teams[p.team].level;
  p.thinkT -= dt;
  if (p.thinkT > 0) return;
  if (p.team === m.attack) {
    if (m.ball.owner === p.id) { p.thinkT = 0.8 - lv * 0.35 + m.rand() * 0.5; carrierAI(m, p, lv); }
    else { p.thinkT = 1.1 + m.rand() * 1.2; offBall(m, p); } // los compañeros buscan lugares libres para el pase
  } else { p.thinkT = 1.0 - lv * 0.5 + m.rand() * 0.5; defendAI(m, p, lv); }
}
function carrierAI(m: FMatch, p: FPlayer, lv: number) {
  if (p.spot === null) return;
  const ring = SPOTS[p.spot].ring, gk = keeperOf(m);
  // rematar: si conviene desde donde está, o si se acaba el tiempo
  const away = (Math.abs(gk.x) < 0.5 ? (m.rand() < 0.5 ? -1 : 1) : gk.x > 0 ? -1 : 1) as -1 | 1;
  const aim = { col: (m.rand() < 0.35 + lv * 0.5 ? away : ((Math.floor(m.rand() * 3) - 1) as -1 | 0 | 1)), row: (m.rand() < 0.4 ? 1 : 0) as 0 | 1 };
  const o = shotOdds(m, p, aim.col, aim.row), value = (1 - o.block) * (1 - o.miss) * (1 - o.save);
  if (value > 0.45 - lv * 0.1 || m.poss < 4 + m.rand() * 3 || (ring === 0 && m.rand() < 0.7)) { shoot(m, p, aim); return; }
  // pasar a uno mejor ubicado (más cerca del arco y libre)
  const mates = m.players.filter(q => q.team === p.team && q !== p && q.spot !== null);
  const better = mates.map(q => ({ q, s: (ring - SPOTS[q.spot!].ring) * 1.2 - laneRisk(m, p.team, p.x, p.z, q.tx, q.tz) * (1.6 + lv) + (m.rand() - 0.5) * (1 - lv) })).sort((a, c) => c.s - a.s)[0];
  const passTo = (q: FPlayer) => pass(m, p, [q.tx - p.x, q.tz - p.z]);
  if (better && better.s > 0.4 && m.rand() < 0.75) { passTo(better.q); return; }
  // avanzar a un lugar libre más cerca del arco (o de costado)
  const opts = (['up', 'left', 'right'] as const).map(d => neighbor(p.spot!, d)).filter((s): s is number => s !== null && !blockedFor(m, p.team, s) && !occupant(m, s, p));
  if (opts.length) { const to = opts.sort((a, c) => SPOTS[a].ring - SPOTS[c].ring + (m.rand() - 0.5) * 1.4)[0]; tryMoveTo(m, p, to); }
  else if (better && m.rand() < 0.6) passTo(better.q);
}
function offBall(m: FMatch, p: FPlayer) {
  const c = carrier(m); if (!c) return;
  let best = p.spot, bs = -1e9;
  for (const s of SPOTS) {
    if (s.id !== p.spot && (occupant(m, s.id, p) || blockedFor(m, p.team, s.id))) continue;
    const lane = laneRisk(m, p.team, c.x, c.z, s.x, s.z), d = hyp(s.x - c.x, s.z - c.z);
    const sc = -s.ring * 0.7 - lane * 2.2 - Math.abs(d - 9) / 8 - hyp(s.x - p.x, s.z - p.z) / 9 + (m.rand() - 0.5) * 0.8 + (s.id === p.spot ? 0.3 : 0);
    if (sc > bs) { bs = sc; best = s.id; }
  }
  if (best !== null && best !== p.spot) stepToward(m, p, best);
}
// Defender: uno se pega al que tiene la pelota (en el lugar de al lado, hacia el arco); los otros tapan los lugares
// libres más peligrosos. Si está al lado del que la tiene, a veces intenta sacarla afuera.
function defendAI(m: FMatch, p: FPlayer, lv: number) {
  const c = carrier(m); if (!c || c.spot === null) return;
  if (canClear(m, p) && p.spot !== null && adjacent(p.spot, c.spot) && m.rand() < 0.1 + lv * 0.3) { clearBall(m, p); return; }
  const defs = m.players.filter(q => q.team === p.team && q.role === 'def');
  const cpu = defs.filter(q => !(isHuman(m, p.team) && m.teams[p.team].ctrl === q.id));
  const marker = cpu.slice().sort((a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z))[0];
  const want: number[] = [];
  const toward = neighbor(c.spot, 'up'); if (toward !== null && !blockedFor(m, p.team, toward)) want.push(toward);
  const danger = SPOTS.filter(s => occupant(m, s.id)?.team !== m.attack).map(s => ({ id: s.id, d: s.ring * 1.5 + laneRisk(m, m.attack, c.x, c.z, s.x, s.z) * 2 + (m.rand() - 0.5) * (1.2 - lv) })).sort((a, b) => a.d - b.d).map(o => o.id);
  for (const id of danger) if (!want.includes(id)) want.push(id);
  const others = cpu.filter(q => q !== marker), taken = defs.filter(q => !cpu.includes(q)).map(q => q.spot);
  const free = want.filter(id => !taken.includes(id));
  const mine = p === marker ? free[0] : free.filter(id => id !== free[0])[others.indexOf(p)];
  if (mine !== undefined && mine !== p.spot) stepToward(m, p, mine);
}

// ---------------------------------------------------------------- Moverse (caminar / correr de un lugar a otro)
function moveAll(m: FMatch, dt: number) {
  for (const p of m.players) {
    p.actionT += dt; if (p.kickT > 0) p.kickT = Math.max(0, p.kickT - dt);
    if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
    if (p.role === 'gk' && p.dive && p.dive.t > 0) { p.vx = p.vz = 0; continue; }
    if (!p.hop && p.path.length && p.stun <= 0) { // el próximo salto del camino
      const nx = p.path.shift()!;
      if (m.phase === 'setup' || m.phase === 'half' || nx < 0) goTo(p, nx); // (armando el ataque nadie bloquea)
      else if (!tryMoveTo(m, p, nx)) p.path = []; // (se lo bloquearon: se queda donde está)
    }
    if (p.hop) {
      const hp = p.hop; hp.t += dt; const k = clamp(hp.t / hp.dur, 0, 1), e = k * k * (3 - 2 * k), ox = p.x, oz = p.z;
      p.x = lerp(hp.fx, p.tx, e); p.z = lerp(hp.fz, p.tz, e); p.vx = (p.x - ox) / dt; p.vz = (p.z - oz) / dt;
      if (k >= 1) { p.hop = null; p.x = p.tx; p.z = p.tz; }
    } else if (p.role !== 'gk') { p.vx = p.vz = 0; p.x = p.tx; p.z = p.tz; }
    else {
    const dx = p.tx - p.x, dz = p.tz - p.z, d = hyp(dx, dz), max = speedOf(p.char) * (m.ball.owner === p.id ? 0.88 : 1) * (p.role === 'gk' ? 0.8 : 1) * (p.action === 'slide' ? 1.8 : 1);
    let wx = 0, wz = 0; if (d > 0.08) { const sp = Math.min(max, d * 3.4); wx = (dx / d) * sp; wz = (dz / d) * sp; }
    const ax = wx - p.vx, az = wz - p.vz, an = hyp(ax, az), step = 18 * dt;
    if (an <= step) { p.vx = wx; p.vz = wz; } else { p.vx += (ax / an) * step; p.vz += (az / an) * step; }
    p.x += p.vx * dt; p.z += p.vz * dt;
    }
    const sp = hyp(p.vx, p.vz);
    if (sp > 0.4) { p.hx = p.vx / sp; p.hz = p.vz / sp; }
    else if (p.role === 'gk') { p.hx = 0; p.hz = 1; }
    else if (m.ball.owner !== p.id) { const bx = m.ball.x - p.x, bz = m.ball.z - p.z, n = hyp(bx, bz) || 1; p.hx = bx / n; p.hz = bz / n; }
    else { const n = hyp(p.x, p.z) || 1; p.hx = -p.x / n; p.hz = -p.z / n; } // (con la pelota, quieto: mira al arco)
    if (m.phase === 'end' || (m.phase === 'after' && m.ball.outcome === 'goal')) continue; // (festejan o se lamentan)
    if (p.kickT > 0) p.action = 'kick';
    else if (p.stun > 0) p.action = p.action === 'slide' && p.actionT < 0.45 ? 'slide' : 'stun';
    else if (p.role === 'gk') { if (!p.dive) p.action = 'keeper'; }
    else p.action = sp > 0.5 ? 'run' : 'idle';
  }
}

// ---------------------------------------------------------------- Comandos y pantalla
export function tapSpot(m: FMatch, side: 0 | 1, spot: number) { m.cmd[side] = spot; }
// Para el dibujo: a quién iría un pase ahora (con las flechas que se están tocando).
export function preview(m: FMatch, side: 0 | 1, i: FInput): { target: FPlayer | null; risk: number } | null {
  const p = ctrlOf(m, side); if (side !== m.attack || m.ball.owner !== p.id || m.phase !== 'play') return null;
  const q = passTarget(m, p, dirOf(i));
  return { target: q, risk: q ? laneRisk(m, p.team, p.x, p.z, q.tx, q.tz) : 0 };
}
// Una simulación rápida del resultado (para el Mundial: los partidos entre máquinas).
export function futbolScore(rand: () => number): [number, number] {
  let a = Math.floor(rand() * 4), b = Math.floor(rand() * 4); if (a === b) { if (rand() < 0.5) a++; else b++; }
  return [a, b];
}
