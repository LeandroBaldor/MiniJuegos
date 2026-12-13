// Land of Machines: la partida por turnos. Dos equipos (de 1 a 5 máquinas cada uno) en los extremos de un escenario
// grande. En cada turno juega una máquina del equipo de turno: se mueve, elige una de sus 4 armas, apunta y dispara
// una vez (después tiene unos segundos para alejarse). Cuando todo se calma, juega el otro equipo. La vida está en
// porcentaje (arranca en 100%); gana el equipo que deja sin máquinas al otro. También la máquina que juega sola
// (3 dificultades). Pura lógica: el dibujo está en landMachinesArt.ts y los sonidos salen de los eventos.
import { BALLISTIC, MACHINES, STRAIGHT, bodyBox, rel, weaponTotal, type MachineDef, type MachineId, type MissileFx, type MissileStyle, type P, type Weapon } from './landMachinesData';
import {
  B, G, M, MATS, WORLD_H, WORLD_W, addFirePatch, blastCells, buildStage, cloneWorld, damageCell, matAt, destroyCell, idx, ignite, inside, laserBeam, laserState,
  solidAt, solidPoint, spawnPoints, stepFalling, fallCellCenter, forceSettle, stepFire, stepFragments, updateSupport, type World, COLS, ROWS,
} from './landMachinesWorld';

export type Difficulty = 0 | 1 | 2;
export const DIFFICULTY_NAMES = ['Fácil', 'Normal', 'Difícil'] as const;
export type Team = 0 | 1;
// aimPower: la fuerza del disparo (de POWER_MIN a 1) que da el mouse o el dedo; faceTo: hacia dónde mira (el mouse
// del otro lado la da vuelta, sin gastar movimiento)
export interface Input { left: boolean; right: boolean; up: boolean; aimUp: boolean; aimDown: boolean; fire: boolean; weapon: number | null; aimTo: number | null; aimPower?: number | null; faceTo?: 1 | -1 | null }
export const noInput = (): Input => ({ left: false, right: false, up: false, aimUp: false, aimDown: false, fire: false, weapon: null, aimTo: null, aimPower: null, faceTo: null });

export interface Machine {
  i: number; team: Team; id: MachineId; def: MachineDef; box: { w: number; h: number; cx: number };
  x: number; y: number; vx: number; vy: number; face: 1 | -1; aim: number; weapon: number;
  hp: number; hitT: number; fuel: number; ground: boolean; power: number;
  fireT: number; kick: number; jumpCd: number; spikeCd: number;
  thrusting: boolean; moving: boolean; burning: number; walkT: number;
  salvo: { at: number; k: number; w: number }[]; dead: boolean;
  dmgDone: number; shots: number;
}
export type ProjKind = 'missile' | 'shard' | 'bullet' | 'bolt' | 'homing' | 'mini' | 'grenade' | 'fireball' | 'bouncer' | 'drill' | 'bomb';
export interface Proj {
  id: number; owner: number; kind: ProjKind; x: number; y: number; vx: number; vy: number; t: number; life: number;
  dmg: number; radius: number; blocks: number; style: MissileStyle | 'none'; fx: MissileFx; color: string; glow: string;
  fuse: number; hops: number; ignite: boolean; split: boolean; size: number; trail: number[]; gs: number; pierce: number;
}
export interface Beam { owner: number; t: number; dur: number; dps: number; blocks: number; pierce: boolean; color: string; glow: string; volt: boolean; from: 'muzzle' | 'sec' | 'body'; x0: number; y0: number; x1: number; y1: number }
export interface Boom { x: number; y: number; r: number; t: number; life: number; color: string; kind: 'fire' | 'volt-yellow' | 'volt-green' | 'shock' | 'energy' | 'small' | 'big' | 'quake' | 'marker' | 'wave' }
export interface Part { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; color: string; kind: 'smoke' | 'spark' | 'flame' | 'ember' | 'bolt' | 'glow' | 'dust'; drag: number; x2?: number; y2?: number }
export interface Piece { x: number; y: number; vx: number; vy: number; rot: number; vr: number; poly: P[]; machine: number; t: number }
export type GameEvent =
  | { type: 'launch'; style: string; owner: number } | { type: 'second'; kind: string; owner: number }
  | { type: 'boom'; size: number; fx: string; x: number } | { type: 'hit'; i: number; dmg: number }
  | { type: 'break'; mat: number } | { type: 'land'; n: number; speed: number } | { type: 'barrel' }
  | { type: 'laser' } | { type: 'ko'; i: number } | { type: 'fight' } | { type: 'bounce' } | { type: 'jump'; i: number } | { type: 'mland'; i: number; speed: number }
  | { type: 'ignite' } | { type: 'turn'; team: Team; i: number } | { type: 'select'; i: number } | { type: 'dead'; i: number } | { type: 'quake' } | { type: 'sudden' };
export type Phase = 'intro' | 'turn' | 'shot' | 'settle' | 'ko' | 'done';
export interface AiPlan { t: number; stage: 'think' | 'move' | 'aim' | 'retreat'; weapon: number; goal: number; moveDir: -1 | 1; moveT: number; upT: number; tries: number; stuck: number; lastX: number; moveN?: number; power?: number; tx?: number; ty?: number }
export interface Game {
  world: World; ms: Machine[]; projs: Proj[]; beams: Beam[]; booms: Boom[]; parts: Part[]; pieces: Piece[];
  t: number; phase: Phase; phaseT: number; winner: Team | null; events: GameEvent[]; rand: () => number;
  shake: number; shakeT?: number; flash: number; difficulty: Difficulty; nextId: number; slow: number;
  humans: [boolean, boolean]; turnTeam: Team; active: number; next: [number, number]; turnLeft: number;
  turnT: number; // segundos por turno (0 = sin límite; corrección 23)
  retreat: number; turns: number;
  // ACTIONS acciones por turno, cada una es un movimiento o un disparo (corrección 7): actions = cuántas usó, acts = cuáles.
  // move: 'ready' (puede moverse), 'moving' (se está moviendo), 'used' (ya usó todas)
  move: 'ready' | 'moving' | 'used'; actions: number; acts: ('move' | 'shot')[]; moveLeft: number; moveIdle: number; moveDist: number;
  ai: AiPlan | null; lastBoom: { x: number; y: number; t: number } | null;
  // quién atacó último en este turno (corrección 12): solo bajan la vida los ataques del rival
  attacker: Team | null;
  // la estrategia que eligió la computadora para este turno (corrección 12)
  strat: Strat | null;
  planTries: number; // cuántas veces buscó lugar en este turno (para no quedarse pensando)
  aiPicked?: string; // (corrección 25) en qué acción del turno ya eligió la computadora con qué máquina jugar
  aiActed?: { turn: number; ids: number[] }; // (corrección 25) con qué máquinas ya jugó la computadora en este turno
}

// ------------------------------------------------------------- Constantes
export const THRUST = 1500, MAX_UP = 330, FUEL_USE = 0.32, JUMP_V = 315;
// los tanques (con ruedas) saltan muy alto y en el aire se pueden mover para adelante y para atrás (corrección 15)
export const TANK_JUMP_V = 600, TANK_AIR_ACCEL = 900;
export const AIM_MIN = -15, AIM_MAX = 88, AIM_SPEED = 60;
export const INTRO_T = 2.2, KO_T = 3.2, TURN_T = 30, RETREAT_T = 3;
// (corrección 23) tiempos de turno que se pueden elegir; 0 = sin límite de tiempo
export const TURN_TIMES = [60, 30, 15, 0] as const;
export const POWER_MIN = 0.35; // la fuerza más chica del disparo (el mouse lejos del cañón)
// En cada turno, ACTIONS acciones (corrección 7): cada una puede ser un movimiento (de hasta MOVE_MAX de distancia) o un
// disparo, en el orden que quiera (por ejemplo, tres disparos). Un movimiento termina al soltar las teclas MOVE_END
// segundos, al disparar o al gastar la distancia. Mientras vuela un disparo el tiempo del turno no corre.
export const ACTIONS = 3, MOVE_MAX = 520, MOVE_END = 0.35;
export const FIRE_POSE = 0.6; // lo que dura la imagen con el cañón levantado al disparar
export const DAMAGE_SCALE = 1.2; // todo el daño a las máquinas (corrección 20: antes 1,8; las máquinas aguantan 50% más y las partidas duran más)
export const MAX_TEAM = 5;
export const SUDDEN_TURN = 40, SUDDEN_DMG = 6; // muerte súbita: desde el turno 40 (corrección 20: antes 30), cada turno todas pierden 6%

export function mulberry(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function newMachine(i: number, team: Team, id: MachineId, at: [number, number]): Machine {
  const def = MACHINES[id];
  return {
    i, team, id, def, box: bodyBox(def), x: at[0], y: at[1], vx: 0, vy: 0, face: team === 0 ? 1 : -1, aim: 25, weapon: 0,
    hp: 100, hitT: 0, fuel: 1, ground: false, power: 1, fireT: 0, kick: 0, jumpCd: 0, spikeCd: 0, thrusting: false, moving: false, burning: 0, walkT: 0,
    salvo: [], dead: false, dmgDone: 0, shots: 0,
  };
}
// teams: las máquinas de cada equipo; first: el equipo que empieza (el que ganó el piedra, papel o tijera).
export function newGame(teams: [MachineId[], MachineId[]], humans: [boolean, boolean], difficulty: Difficulty, first: Team = 0, seed = Date.now(), stage = 0): Game {
  const rand = mulberry(seed), world = buildStage(rand, stage), ms: Machine[] = [];
  for (const team of [0, 1] as Team[]) { const pts = spawnPoints(world, team, teams[team].length); teams[team].forEach((id, k) => ms.push(newMachine(ms.length, team, id, pts[k]))); }
  return {
    world, ms, projs: [], beams: [], booms: [], parts: [], pieces: [], t: 0, phase: 'intro', phaseT: 0, winner: null, events: [], rand,
    shake: 0, flash: 0, difficulty, nextId: 1, slow: 1, humans, turnTeam: first, active: -1, next: [0, 0], turnLeft: TURN_T, turnT: TURN_T, retreat: 0, turns: 0, ai: null, lastBoom: null, attacker: null, strat: null, planTries: 0,
    move: 'ready', actions: 0, acts: [], moveLeft: MOVE_MAX, moveIdle: 0, moveDist: 0,
  };
}

// ------------------------------------------------------------- Equipos
export const teamOf = (g: Game, t: Team) => g.ms.filter(m => m.team === t);
export const alive = (g: Game, t: Team) => g.ms.filter(m => m.team === t && !m.dead);
// La vida del equipo: el promedio de la vida de todas sus máquinas (las destruidas cuentan 0).
export const teamHp = (g: Game, t: Team) => { const list = teamOf(g, t); return list.reduce((s, m) => s + m.hp, 0) / Math.max(1, list.length); };
export const activeMachine = (g: Game): Machine | null => (g.active >= 0 ? g.ms[g.active] : null);
const enemies = (g: Game, m: Machine) => g.ms.filter(o => o.team !== m.team && !o.dead);
function nearestEnemy(g: Game, m: Machine, x: number, y: number) {
  let best: Machine | null = null, bd = Infinity;
  for (const o of enemies(g, m)) { const [cx, cy] = centerOf(o), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = o; } }
  return best;
}

// ------------------------------------------------------------- Geometría de la máquina
export function boxOf(m: Machine) { const cx = m.x + m.face * m.box.cx; return { x0: cx - m.box.w / 2, x1: cx + m.box.w / 2, y0: m.y - m.box.h, y1: m.y }; }
export const centerOf = (m: Machine): P => { const b = boxOf(m); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };
// La imagen que se ve: la 2 (cañón levantado) al disparar o con la mira alta.
export const poseOf = (m: Machine): 0 | 1 => (m.fireT > 0 || m.aim >= 14 ? 1 : 0);
// Un punto de la imagen v pasado al mundo (con la máquina mirando para su lado).
export function worldPoint(m: Machine, v: 0 | 1, p: P): P { const [rx, ry] = rel(m.def, v, p); return [m.x + m.face * rx, m.y + ry]; }
// De dónde sale el misil: la boca del cañón levantado.
export const muzzleOf = (m: Machine): P => worldPoint(m, 1, m.def.muzzle[1]);
export const secPoint = (m: Machine): P => worldPoint(m, poseOf(m), m.def.sec[poseOf(m)]);
export const weaponOf = (m: Machine): Weapon => m.def.weapons[m.weapon];
export function originOf(m: Machine, w: Weapon): P {
  if (w.from === 'muzzle') return muzzleOf(m);
  if (w.from === 'sec') return secPoint(m);
  const b = boxOf(m); return [(b.x0 + b.x1) / 2, b.y1 - 4];
}
export const aimDir = (m: Machine, deg = m.aim): P => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * m.face, -Math.sin(a)]; };

function boxHit(m: Machine, x: number, y: number, pad = 0) { const b = boxOf(m); return x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad; }
export function boxDist(m: Machine, x: number, y: number) { const b = boxOf(m); const dx = Math.max(b.x0 - x, 0, x - b.x1), dy = Math.max(b.y0 - y, 0, y - b.y1); return Math.hypot(dx, dy); }
function boxSolid(w: World, x0: number, y0: number, x1: number, y1: number) {
  const c0 = Math.floor(x0 / B), c1 = Math.floor((x1 - 0.01) / B), r0 = Math.floor(y0 / B), r1 = Math.floor((y1 - 0.01) / B);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { if (cy >= ROWS) return true; if (cy < 0 || cx < 0 || cx >= COLS) continue; if (MATS[w.mat[idx(cx, cy)]].solid) return true; }
  return false;
}

// ------------------------------------------------------------- Efectos
function part(g: Game, p: Omit<Part, 't'>) { if (g.parts.length > 1100) g.parts.splice(0, 150); g.parts.push({ ...p, t: 0 }); }
function smoke(g: Game, x: number, y: number, n: number, size = 14, color = '#3b3734') {
  for (let k = 0; k < n; k++) part(g, { x: x + (g.rand() - 0.5) * size, y: y + (g.rand() - 0.5) * size, vx: (g.rand() - 0.5) * 50, vy: -30 - g.rand() * 50, life: 1.2 + g.rand() * 1.4, size: size * (0.6 + g.rand()), color, kind: 'smoke', drag: 0.6 });
}
function sparks(g: Game, x: number, y: number, n: number, color: string, speed = 320) {
  for (let k = 0; k < n; k++) { const a = g.rand() * Math.PI * 2, v = speed * (0.3 + g.rand()); part(g, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.35 + g.rand() * 0.5, size: 2 + g.rand() * 2, color, kind: 'spark', drag: 1.2 }); }
}
function bolts(g: Game, x: number, y: number, r: number, color: string, n: number) {
  for (let k = 0; k < n; k++) { const a = g.rand() * Math.PI * 2, l = r * (0.6 + g.rand() * 0.8); part(g, { x, y, x2: x + Math.cos(a) * l, y2: y + Math.sin(a) * l, vx: 0, vy: 0, life: 0.18 + g.rand() * 0.25, size: 2.5, color, kind: 'bolt', drag: 0 }); }
}
const STYLE_COLOR: Record<string, [string, string]> = {
  small: ['#ffd27a', '#ff8a00'], red: ['#ff6b6b', '#ff1a1a'], metal: ['#e5e7eb', '#ff9a3c'], fire: ['#ffcf4d', '#ff3d00'],
  'cyan-aura': ['#c9fbff', '#22d3ee'], 'red-aura': ['#ffb4b4', '#ff1f1f'], 'cyan-violet': ['#a5f3fc', '#a855f7'], gold: ['#ffe28a', '#facc15'],
  'green-volt': ['#d9ffb0', '#4ade80'], 'green-aura': ['#cbd5e1', '#22c55e'], violet: ['#f0abfc', '#a855f7'], heavy: ['#fde68a', '#f97316'], none: ['#fff', '#fff'],
};
export const styleColors = (s: string) => STYLE_COLOR[s] ?? STYLE_COLOR.none;

// ------------------------------------------------------------- Daño
function hurt(g: Game, m: Machine, amount: number, from: number) {
  if (m.dead || g.phase === 'intro' || g.phase === 'done' || amount <= 0) return;
  // Solo le bajan la vida los ataques del rival (corrección 12): ni sus propios disparos, ni los de su equipo, ni lo que
  // le pase por moverse en su turno (caídas, fuego); lo que provoca un disparo rival (derrumbes, fuego, caídas) sí.
  const src = from >= 0 ? g.ms[from].team : g.attacker;
  if (src === null || src === m.team) return;
  const real = amount * m.def.armor * DAMAGE_SCALE;
  m.hp = Math.max(0, m.hp - real); m.hitT = 1;
  if (from >= 0 && g.ms[from].team !== m.team) g.ms[from].dmgDone += real;
  g.events.push({ type: 'hit', i: m.i, dmg: real });
  if (m.hp <= 0) kill(g, m);
}
function kill(g: Game, m: Machine) {
  m.dead = true; m.salvo = [];
  const [cx, cy] = centerOf(m);
  g.events.push({ type: 'dead', i: m.i });
  explode(g, cx, cy, 70, 8, 2.2, -1, 'fire', true);
  // la máquina se parte en pedazos que vuelan (polígonos sobre su imagen)
  const [w, h] = m.def.size[poseOf(m)];
  const cols = 4, rows = 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const jit = (v: number, s: number) => v + (g.rand() - 0.5) * s;
    const x0 = (c / cols) * w, x1 = ((c + 1) / cols) * w, y0 = (r / rows) * h, y1 = ((r + 1) / rows) * h;
    const poly: P[] = [[jit(x0, 20), jit(y0, 16)], [jit((x0 + x1) / 2, 30), jit(y0, 10)], [jit(x1, 20), jit(y0, 16)], [jit(x1, 14), jit((y0 + y1) / 2, 24)], [jit(x1, 20), jit(y1, 16)], [jit(x0, 20), jit(y1, 16)]];
    const a = -Math.PI / 2 + (g.rand() - 0.5) * 2.4, v = 200 + g.rand() * 340;
    g.pieces.push({ x: m.x, y: m.y, vx: Math.cos(a) * v + m.vx, vy: Math.sin(a) * v, rot: 0, vr: (g.rand() - 0.5) * 9, poly, machine: m.i, t: 0 });
  }
}
// Una explosión: rompe bloques y daña a las máquinas del radio (a la que disparó, a la mitad).
export function explode(g: Game, x: number, y: number, radius: number, dmg: number, blocks: number, owner: number, fx: MissileFx | 'energy' | 'small', big = false, color?: string) {
  const fire = fx === 'fire' || fx === 'napalm';
  blastCells(g.world, x, y, radius * 1.05, blocks * 1.3, fire);
  for (const m of g.ms) {
    if (m.dead) continue;
    const d = boxDist(m, x, y);
    if (d > radius) continue;
    const k = 1 - (d / radius) * 0.7;
    if (dmg > 0) hurt(g, m, dmg * k * (m.i === owner ? 0.5 : 1), owner);
    const [cx] = centerOf(m), dir = Math.sign(cx - x) || 1;
    const push = Math.min(radius / 50, 1.6); // (las explosiones grandes no tiran más lejos que antes)
    m.vx += dir * 380 * k * push; m.vy -= 300 * k * push; m.ground = false; // (corrección 5: salen volando más)
  }
  const c = color ?? (fx === 'volt-yellow' ? '#fde047' : fx === 'volt-green' || fx === 'shock-green' ? '#4ade80' : fx === 'shock-violet' ? '#a855f7' : fx === 'cluster' ? '#c084fc' : fx === 'energy' ? '#f87171' : '#ff9a2e');
  g.booms.push({ x, y, r: radius * 1.35, t: 0, life: big ? 1.2 : 0.85, color: c, kind: big ? 'big' : fx === 'volt-yellow' ? 'volt-yellow' : fx === 'volt-green' ? 'volt-green' : fx === 'shock-green' || fx === 'shock-violet' ? 'shock' : fx === 'energy' ? 'energy' : fx === 'small' ? 'small' : 'fire' });
  g.lastBoom = { x, y, t: g.t };
  smoke(g, x, y, Math.round(6 + radius / 7), radius * 0.55);
  // la onda expansiva (corrección 6): un anillo que se abre, empuja máquinas, escombros y humo, y levanta polvo del piso
  if (radius >= 18) {
    const wr = radius * 2.8;
    g.booms.push({ x, y, r: wr, t: 0, life: 0.6, color: 'rgba(255,236,210,.9)', kind: 'wave' });
    for (const m of g.ms) {
      if (m.dead) continue;
      const d = boxDist(m, x, y);
      if (d <= radius || d >= wr) continue;
      const k = 1 - (d - radius) / (wr - radius), [cx] = centerOf(m), dir = Math.sign(cx - x) || 1;
      m.vx += dir * 260 * k * Math.min(radius / 50, 1.6); m.vy -= 150 * k; m.ground = false;
    }
    for (const fr of g.world.fragments) { const dx = fr.x - x, dy = fr.y - y, d = Math.hypot(dx, dy); if (d < wr && d > 1) { const k = (1 - d / wr) * (300 + radius * 4); fr.vx += (dx / d) * k; fr.vy += (dy / d) * k - 80; } }
    for (const p of g.parts) { if (p.kind !== 'smoke' && p.kind !== 'dust') continue; const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < wr && d > 1) { const k = (1 - d / wr) * 260; p.vx += (dx / d) * k; p.vy += (dy / d) * k; } }
    // polvo que levanta en el piso
    let fy = y; for (let s = 0; s < 6 && !solidPoint(g.world, x, fy + 4); s++) fy += B / 2;
    if (solidPoint(g.world, x, fy + 4)) for (let k = 0; k < 10 + radius / 6; k++) { const s = k % 2 ? 1 : -1; part(g, { x: x + s * g.rand() * radius * 0.5, y: fy, vx: s * (160 + g.rand() * 260 + radius * 3), vy: -20 - g.rand() * 60, life: 0.9 + g.rand() * 0.8, size: 10 + g.rand() * 12, color: '#8b7d6b', kind: 'dust', drag: 1.6 }); }
  }
  // queda incendiado: brasas y fuego en el piso
  if (radius >= 30) {
    for (let k = 0; k < (fire ? 6 : 2); k++) addFirePatch(g.world, x + (g.rand() - 0.5) * radius * 2, y - 10, (fire ? 12 : 7) + g.rand() * 6);
    for (let k = 0; k < 10 + radius / 5; k++) { const a = -Math.PI / 2 + (g.rand() - 0.5) * 2.8, v = 150 + g.rand() * (200 + radius * 4); part(g, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + g.rand() * 1.4, size: 2 + g.rand() * 2.5, color: g.rand() < 0.5 ? '#ffb347' : '#ff6a1a', kind: 'ember', drag: 0.7 }); }
  }
  sparks(g, x, y, Math.round(6 + radius / 6), '#ffd27a', 250 + radius * 4);
  if (fx === 'volt-yellow' || fx === 'volt-green') {
    bolts(g, x, y, radius * 1.4, fx === 'volt-yellow' ? '#fff48a' : '#a3ff8f', 9);
    for (const m of g.ms) if (!m.dead && boxDist(m, x, y) < radius * 1.35) hurt(g, m, dmg * 0.25 * (m.i === owner ? 0.5 : 1), owner);
  }
  if (fx === 'shock-green' || fx === 'shock-violet') {
    blastCells(g.world, x, y, radius * 1.9, blocks * 0.35);
    for (const m of g.ms) if (!m.dead) { const d = boxDist(m, x, y); if (d < radius * 2.2) { const k = 1 - d / (radius * 2.2), [cx] = centerOf(m); m.vx += Math.sign(cx - x || 1) * 380 * k; m.vy -= 200 * k; hurt(g, m, dmg * 0.2 * k * (m.i === owner ? 0.5 : 1), owner); } }
  }
  if (fire) for (let k = 0; k < (fx === 'napalm' ? 12 : 6); k++) addFirePatch(g.world, x + (g.rand() - 0.5) * radius * (fx === 'napalm' ? 2.8 : 1.8), y - 10, (fx === 'napalm' ? 14 : 9) + g.rand() * 5);
  g.shake = Math.min(26, g.shake + radius / 5 + (big ? 12 : 0));
  if (big) g.flash = 0.6;
  g.events.push({ type: 'boom', size: radius, fx, x });
}

// ------------------------------------------------------------- Disparos
function proj(g: Game, p: Partial<Proj> & Pick<Proj, 'owner' | 'kind' | 'x' | 'y' | 'vx' | 'vy'>): Proj {
  const q: Proj = { id: g.nextId++, t: 0, life: 8, dmg: 0, radius: 30, blocks: 1, style: 'none', fx: 'none', color: '#fff', glow: '#fff', fuse: 0, hops: 0, ignite: false, split: false, size: 5, trail: [], gs: 1, pierce: 0, ...p };
  g.projs.push(q); return q;
}
// Dónde cae algo lanzado con esta velocidad en el ángulo de la mira (para el bombardeo).
export function landingPoint(g: Game, x: number, y: number, vx: number, vy: number, gs = 1): P {
  const dt = 1 / 30;
  for (let s = 0; s < 240; s++) {
    vy += G * gs * dt; x += vx * dt; y += vy * dt;
    if (x < 0 || x > WORLD_W || y > WORLD_H) break;
    if (solidPoint(g.world, x, y)) break;
  }
  return [Math.max(20, Math.min(WORLD_W - 20, x)), Math.min(WORLD_H, y)];
}
// Lanza el k-ésimo disparo del arma (las ráfagas salen de a uno).
function launch(g: Game, m: Machine, wi: number, k: number) {
  const w = m.def.weapons[wi], [ox, oy] = originOf(m, w), [dx, dy] = aimDir(m);
  const base = { owner: m.i, dmg: w.dmg, radius: w.radius, blocks: w.blocks, color: w.color, glow: w.glow, fx: w.fx ?? 'none' as MissileFx };
  if (w.kind === 'missile') {
    const v = w.speed * m.power * (1 + k * (w.step ?? 0)), st = w.style ?? 'metal';
    proj(g, { ...base, kind: 'missile', x: ox, y: oy, vx: dx * v, vy: dy * v, style: st, size: st === 'small' || st === 'violet' ? 3 : st === 'heavy' || st === 'fire' || st === 'gold' ? 5 : 4, split: w.fx === 'cluster' });
    g.events.push({ type: 'launch', style: st, owner: m.i });
  } else if (w.kind === 'spread') {
    const half = (w.spread ?? 10) / 2, ang = m.aim + (w.n > 1 ? -half + (k / (w.n - 1)) * half * 2 : 0) + (g.rand() - 0.5) * 2;
    const [ax, ay] = aimDir(m, ang), v = w.speed * (0.95 + g.rand() * 0.1);
    proj(g, { ...base, kind: 'bolt', x: ox, y: oy, vx: ax * v, vy: ay * v, size: 2.5, gs: w.fx === 'fire' ? 0.35 : 0.06, ignite: !!w.ignite, life: 2.5 });
    if (k === 0) g.events.push({ type: 'second', kind: 'spread' + (w.fx === 'fire' ? '-fire' : ''), owner: m.i });
  } else if (w.kind === 'drop') {
    proj(g, { ...base, kind: 'bomb', x: ox + (g.rand() - 0.5) * 10, y: oy + 6, vx: m.vx * 0.6, vy: 60, size: w.size ?? 6, life: 8 });
    if (k === 0) g.events.push({ type: 'second', kind: 'drop', owner: m.i });
  }
  m.fireT = FIRE_POSE; m.kick = 1;
  m.vx -= m.face * (w.recoil ?? 0) * (k === 0 ? 1 : 0.35);
  if (w.kind === 'missile' || w.kind === 'spread') { smoke(g, ox, oy, 2, 8, '#7c7570'); sparks(g, ox, oy, 4, w.glow, 140); g.booms.push({ x: ox, y: oy, r: 12, t: 0, life: 0.16, color: w.glow, kind: 'small' }); }
}
export function fireWeapon(g: Game, m: Machine): boolean {
  if (m.dead || g.phase !== 'turn' || g.active !== m.i) return false;
  g.attacker = m.team;
  const w = weaponOf(m), wi = m.weapon, [ox, oy] = originOf(m, w), [dx, dy] = aimDir(m);
  const foe = nearestEnemy(g, m, ox, oy), [tx, ty] = foe ? centerOf(foe) : [ox + m.face * 400, oy];
  m.shots++;
  m.fireT = FIRE_POSE;
  const base = { owner: m.i, dmg: w.dmg, radius: w.radius, blocks: w.blocks, color: w.color, glow: w.glow, fx: w.fx ?? 'none' as MissileFx };
  switch (w.kind) {
    case 'missile': case 'spread': case 'drop':
      for (let k = 0; k < w.n; k++) m.salvo.push({ at: g.t + k * (w.interval ?? 0.1), k, w: wi });
      break;
    case 'back':
      for (let k = 0; k < w.n; k++) {
        const [ax, ay] = aimDir(m, m.aim + (g.rand() - 0.5) * 12), v = w.speed * m.power * (0.88 + g.rand() * 0.24);
        proj(g, { ...base, kind: 'bullet', x: ox + (g.rand() - 0.5) * 8, y: oy, vx: ax * v, vy: ay * v, size: 3, t: -k * 0.07, life: 7 });
      }
      break;
    case 'grenade':
      for (let k = 0; k < w.n; k++) {
        const [ax, ay] = aimDir(m, m.aim + (w.n > 1 ? (g.rand() - 0.5) * 14 : 0)), v = w.speed * m.power * (w.n > 1 ? 0.85 + g.rand() * 0.3 : 1);
        proj(g, { ...base, kind: 'grenade', x: ox, y: oy, vx: ax * v, vy: ay * v, size: w.size ?? 5, fuse: (w.fuse ?? 5) + k * 0.12, life: 30, t: -k * 0.09 });
      }
      break;
    case 'homing':
      for (let k = 0; k < w.n; k++) proj(g, { ...base, kind: 'homing', x: ox, y: oy, vx: dx * 200 - m.face * k * 25, vy: dy * 200 - 220 - k * 15, size: w.size ?? 6, life: 6, t: -k * 0.12 });
      break;
    case 'mini':
      for (let k = 0; k < w.n; k++) { const [ax, ay] = aimDir(m, m.aim + (k - (w.n - 1) / 2) * 6); proj(g, { ...base, kind: 'mini', x: ox, y: oy, vx: ax * w.speed, vy: ay * w.speed, size: w.size ?? 3.5, life: 6, t: -k * 0.11 }); }
      break;
    case 'fireball': {
      let fx = dx, fy = dy;
      if (w.aimed) { const d = Math.hypot(tx - ox, ty - oy) || 1; fx = (tx - ox) / d; fy = (ty - oy) / d; }
      proj(g, { ...base, kind: 'fireball', x: ox, y: oy, vx: fx * w.speed, vy: fy * w.speed, size: w.size ?? 14, ignite: !!w.ignite || w.glow === '#ff4d00', life: 4, fx: w.glow === '#a855f7' ? 'none' : 'fire' });
      m.vx -= m.face * 90;
      break;
    }
    case 'bouncer':
      for (let k = 0; k < w.n; k++) proj(g, { ...base, kind: 'bouncer', x: ox, y: oy, vx: dx * w.speed * m.power * (1 - k * 0.12), vy: dy * w.speed * m.power - 200, size: w.size ?? 10, life: 7, t: -k * 0.18 });
      break;
    case 'beam':
      g.beams.push({ owner: m.i, t: 0, dur: w.dur ?? 0.95, dps: w.dmg, blocks: w.blocks, pierce: (w.pierce ?? 0) > 0, color: w.color, glow: w.glow, volt: !!w.volt, from: w.from, x0: ox, y0: oy, x1: ox, y1: oy });
      break;
    case 'drill':
      proj(g, { ...base, kind: 'drill', x: ox, y: oy, vx: dx * w.speed, vy: dy * w.speed, size: w.size ?? 5, pierce: w.pierce ?? 3, life: 3, gs: 0 });
      g.events.push({ type: 'launch', style: 'metal', owner: m.i });
      m.vx -= m.face * (w.recoil ?? 80);
      break;
    case 'airstrike': {
      const [lx] = landingPoint(g, ox, oy, dx * w.speed * m.power, dy * w.speed * m.power);
      g.booms.push({ x: lx, y: 30, r: 26, t: 0, life: 1.4, color: w.glow, kind: 'marker' });
      for (let k = 0; k < w.n; k++) proj(g, { ...base, kind: 'bomb', x: lx + (k - (w.n - 1) / 2) * 42, y: -80 - k * 30, vx: 0, vy: 240, size: 6, life: 8, t: -0.6 - k * 0.1 });
      break;
    }
    case 'quake': {
      const [cx] = centerOf(m), fy = m.y;
      blastCells(g.world, cx, fy + 14, w.radius * 0.8, w.blocks * 1.2);
      for (const o of g.ms) {
        if (o.dead || o.i === m.i) continue;
        const d = boxDist(o, cx, fy - 10);
        if (d > w.radius) continue;
        const k = 1 - d / w.radius, [ocx] = centerOf(o);
        hurt(g, o, w.dmg * (0.4 + 0.6 * k), m.i);
        o.vx += Math.sign(ocx - cx || 1) * 320 * k; o.vy -= 380 * k; o.ground = false;
      }
      g.booms.push({ x: cx, y: fy, r: w.radius, t: 0, life: 0.9, color: w.glow, kind: 'quake' });
      for (let k = 0; k < 24; k++) part(g, { x: cx + (g.rand() - 0.5) * w.radius * 2, y: fy, vx: (g.rand() - 0.5) * 120, vy: -60 - g.rand() * 160, life: 0.9 + g.rand(), size: 10 + g.rand() * 10, color: '#8b7d6b', kind: 'dust', drag: 1 });
      g.shake = Math.min(20, g.shake + 14); g.lastBoom = { x: cx, y: fy, t: g.t };
      g.events.push({ type: 'quake' });
      break;
    }
  }
  if (w.kind !== 'missile' && w.kind !== 'spread' && w.kind !== 'drop' && w.kind !== 'drill' && w.kind !== 'quake') g.events.push({ type: 'second', kind: w.kind + (w.volt ? '-volt' : '') + (w.ignite ? '-fire' : ''), owner: m.i });
  g.phase = 'shot'; g.phaseT = 0; g.retreat = 0; g.actions++; g.acts.push('shot');
  return true;
}

// ------------------------------------------------------------- Proyectiles
function hitMachine(g: Game, p: Proj, x: number, y: number) {
  for (const m of g.ms) if (!m.dead && (m.i !== p.owner || p.t > 0.4) && boxHit(m, x, y, p.size * 0.6)) return m;
  return null;
}
function detonate(g: Game, p: Proj, direct: Machine | null) {
  const fx: MissileFx | 'energy' | 'small' = p.kind === 'bouncer' ? 'energy' : p.kind === 'fireball' ? p.fx : p.kind === 'missile' || p.kind === 'grenade' || p.kind === 'bomb' || p.kind === 'drill' ? p.fx : p.ignite ? 'fire' : 'small';
  if (direct) hurt(g, direct, p.dmg * 0.25, p.owner);
  explode(g, p.x, p.y, p.radius, p.dmg, p.blocks, p.owner, fx === 'cluster' ? 'none' : fx, false, p.kind === 'missile' ? undefined : p.glow);
  if (p.ignite) { for (let k = 0; k < 4; k++) addFirePatch(g.world, p.x + (g.rand() - 0.5) * 90, p.y - 10, 6 + g.rand() * 4); blastCells(g.world, p.x, p.y, p.radius, 0.01, true); }
}
function stepProj(g: Game, p: Proj, dt: number) {
  p.t += dt;
  if (p.t < 0) { // todavía no salió (los de una ráfaga salen de a uno): sigue a la máquina
    if (p.kind === 'bomb') return true;
    const m = g.ms[p.owner];
    if (m.dead) return false;
    const [sx, sy] = secPoint(m); p.x = sx; p.y = sy; return true;
  }
  if (p.t > p.life) { if (p.kind === 'grenade' || p.kind === 'bouncer' || p.kind === 'homing' || p.kind === 'mini' || p.kind === 'drill') detonate(g, p, null); return false; }
  const w = g.world, owner = g.ms[p.owner];
  if (p.kind === 'homing' || p.kind === 'mini') {
    const foe = nearestEnemy(g, owner, p.x, p.y);
    if (foe) {
      const [tx, ty] = centerOf(foe);
      const sp = Math.hypot(p.vx, p.vy), want = Math.atan2(ty - p.y, tx - p.x), cur = Math.atan2(p.vy, p.vx);
      let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      const turn = (p.kind === 'homing' ? 3.2 : 2.5) * (p.t > 0.35 ? 1 : 0.15) * dt;
      const na = cur + Math.max(-turn, Math.min(turn, d)), nsp = Math.min(p.kind === 'homing' ? 460 : 560, sp + 380 * dt);
      p.vx = Math.cos(na) * nsp; p.vy = Math.sin(na) * nsp;
    } else p.vy += G * dt;
  } else if (p.kind === 'fireball' || p.kind === 'drill') { /* derecho, sin gravedad */ }
  else if (p.kind === 'bouncer') p.vy += G * 2 * dt;
  else p.vy += G * p.gs * dt;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  // estela
  if (p.kind !== 'grenade') { p.trail.push(p.x, p.y); if (p.trail.length > (p.kind === 'missile' || p.kind === 'drill' ? 28 : 16)) p.trail.splice(0, 2); }
  if (p.kind === 'missile' || p.kind === 'mini' || p.kind === 'drill') { if (g.rand() < 0.7) part(g, { x: p.x, y: p.y, vx: (g.rand() - 0.5) * 20, vy: (g.rand() - 0.5) * 20, life: 0.7 + g.rand() * 0.6, size: p.size * 1.6, color: '#8a837d', kind: 'smoke', drag: 1 }); }
  if (p.kind === 'fireball' || p.style === 'fire' || p.style === 'red-aura' || (p.kind === 'bolt' && p.ignite)) part(g, { x: p.x, y: p.y, vx: (g.rand() - 0.5) * 60, vy: (g.rand() - 0.5) * 60 - 20, life: 0.35 + g.rand() * 0.3, size: p.size * (p.kind === 'fireball' ? 1.1 : 1.5), color: p.kind === 'fireball' ? p.glow : '#ff7a1a', kind: 'flame', drag: 1.5 });
  if ((p.style === 'green-volt' || p.style === 'cyan-violet' || p.style === 'gold') && g.rand() < 0.5) bolts(g, p.x, p.y, 14, p.style === 'gold' ? '#fff48a' : p.style === 'green-volt' ? '#a3ff8f' : '#d8b4fe', 1);
  // racimo: explota en el aire al bajar y llueven disparos del color del misil
  if (p.split && p.vy > 40 && p.t > 0.3) {
    const foe = nearestEnemy(g, owner, p.x, p.y);
    if ((foe && Math.abs(centerOf(foe)[0] - p.x) < 150 && centerOf(foe)[1] - p.y > 80) || p.vy > 620) {
      g.booms.push({ x: p.x, y: p.y, r: 26, t: 0, life: 0.4, color: p.glow, kind: 'small' });
      for (let k = 0; k < 7; k++) proj(g, { owner: p.owner, kind: 'shard', x: p.x, y: p.y, vx: p.vx * 0.5 + (g.rand() - 0.5) * 170, vy: p.vy * 0.7 + g.rand() * 60, dmg: 1.6, radius: 20, blocks: 0.6, color: p.color, glow: p.glow, size: 2.5, life: 5 });
      g.events.push({ type: 'boom', size: 18, fx: 'cluster', x: p.x });
      return false;
    }
  }
  const hm = hitMachine(g, p, nx, ny);
  if (p.kind === 'grenade') {
    p.fuse -= dt;
    if (hm && Math.hypot(p.vx, p.vy) > 200) { p.vx *= -0.3; }
    if (solidPoint(w, nx, ny + p.size)) {
      if (!solidPoint(w, p.x, ny + p.size)) { p.vx *= 0.97; p.vy = -p.vy * 0.42; if (Math.abs(p.vy) > 60) g.events.push({ type: 'bounce' }); if (Math.abs(p.vy) < 40) { p.vy = 0; p.vx *= 0.9; } }
      else p.vx = -p.vx * 0.45;
    } else { p.x = nx; p.y = ny; }
    if (solidPoint(w, p.x, p.y + p.size + 1) && p.vy === 0) p.vx *= Math.pow(0.25, dt);
    if (p.fuse <= 0) { detonate(g, p, null); return false; }
    return p.x > -40 && p.x < WORLD_W + 40 && p.y < WORLD_H + 40;
  }
  if (p.kind === 'bouncer') {
    if (hm) { p.x = nx; p.y = ny; detonate(g, p, hm); return false; }
    if (solidPoint(w, nx, ny + p.size)) {
      if (!solidPoint(w, p.x, ny + p.size)) {
        p.hops++;
        if (p.hops > 7) { detonate(g, p, null); return false; }
        const foe = nearestEnemy(g, owner, p.x, p.y), tx = foe ? centerOf(foe)[0] : p.x;
        p.vx = Math.max(-430, Math.min(430, (tx - p.x) / 0.62)); p.vy = -620; g.events.push({ type: 'bounce' });
        sparks(g, p.x, p.y + p.size, 6, p.glow, 160); damageCell(w, Math.floor(p.x / B), Math.floor((p.y + p.size + 2) / B), 0.3);
      } else { p.vx = -p.vx * 0.6; p.vy = Math.min(p.vy, -680); }
      return true;
    }
    p.x = nx; p.y = ny; return p.x > -60 && p.x < WORLD_W + 60 && p.y < WORLD_H + 60;
  }
  if (p.kind === 'drill') {
    if (hm) { p.x = nx; p.y = ny; detonate(g, p, hm); return false; }
    const cx = Math.floor(nx / B), cy = Math.floor(ny / B);
    if (inside(cx, cy) && MATS[w.mat[idx(cx, cy)]].solid) {
      if (w.mat[idx(cx, cy)] === M.Bedrock || p.pierce <= 0) { p.x = nx; p.y = ny; detonate(g, p, null); return false; }
      p.pierce--; destroyCell(w, cx, cy, 380, 0.6); sparks(g, nx, ny, 8, p.glow, 220); g.shake = Math.min(12, g.shake + 2);
    }
    p.x = nx; p.y = ny;
    return p.x > -100 && p.x < WORLD_W + 100 && p.y < WORLD_H + 40;
  }
  if (hm) { p.x = nx; p.y = ny; detonate(g, p, hm); return false; }
  if (solidPoint(w, nx, ny)) {
    // retrocede hasta la superficie para que explote en el borde
    let lo = 0, hi = 1;
    for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (solidPoint(w, p.x + (nx - p.x) * mid, p.y + (ny - p.y) * mid)) hi = mid; else lo = mid; }
    p.x += (nx - p.x) * lo; p.y += (ny - p.y) * lo;
    detonate(g, p, null); return false;
  }
  p.x = nx; p.y = ny;
  return p.x > -300 && p.x < WORLD_W + 300 && p.y < WORLD_H + 50;
}
function stepBeam(g: Game, b: Beam, dt: number) {
  b.t += dt;
  const m = g.ms[b.owner];
  if (m.dead) return false;
  const w = m.def.weapons.find(x => x.kind === 'beam' && x.from === b.from) ?? weaponOf(m);
  const [sx, sy] = originOf(m, w), [dx, dy] = aimDir(m);
  b.x0 = sx; b.y0 = sy;
  let x = sx, y = sy, hitM: Machine | null = null;
  for (let s = 0; s < 190; s++) {
    x += dx * 6; y += dy * 6;
    if (x < 0 || x > WORLD_W || y < -150 || y > WORLD_H) break;
    const hm = g.ms.find(o => o.i !== m.i && !o.dead && boxHit(o, x, y));
    if (hm) { hitM = hm; break; }
    if (solidPoint(g.world, x, y)) {
      const cx = Math.floor(x / B), cy = Math.floor(y / B);
      damageCell(g.world, cx, cy, b.blocks * dt * (b.pierce ? 0.6 : 1), 160, 0.6); ignite(g.world, cx, cy);
      if (!b.pierce) break;
    }
  }
  b.x1 = x; b.y1 = y;
  if (hitM) hurt(g, hitM, b.dps * dt, m.i);
  if (g.rand() < 0.6) sparks(g, x, y, 2, b.glow, 200);
  return b.t < b.dur;
}

// ------------------------------------------------------------- Movimiento de las máquinas
// Termina el movimiento que estaba haciendo: si le quedan, puede hacer otro (con la distancia completa).
function endMove(g: Game, m: Machine) {
  g.actions++; g.acts.push('move'); g.moveIdle = 0; g.moveDist = 0; m.thrusting = false;
  if (g.actions >= ACTIONS) { g.move = 'used'; if (g.phase === 'turn') { g.phase = 'shot'; g.phaseT = 0; } } // era la última: termina el turno
  else { g.move = 'ready'; g.moveLeft = MOVE_MAX; }
}
function stepMachine(g: Game, m: Machine, inp: Input, dt: number, control: boolean) {
  const d = m.def, w = g.world;
  m.hitT = Math.max(0, m.hitT - dt); m.fireT = Math.max(0, m.fireT - dt); m.kick = Math.max(0, m.kick - dt * 5);
  m.jumpCd = Math.max(0, m.jumpCd - dt); m.spikeCd = Math.max(0, m.spikeCd - dt); m.burning = Math.max(0, m.burning - dt);
  if (m.dead) return;
  const canAim = control && g.phase === 'turn';
  if (canAim) {
    if (inp.weapon !== null && inp.weapon >= 0 && inp.weapon < 4) m.weapon = inp.weapon;
    if (inp.faceTo) m.face = inp.faceTo;
    if (inp.aimPower != null) m.power = Math.max(POWER_MIN, Math.min(1, inp.aimPower));
    if (inp.aimTo !== null) { const diff = inp.aimTo - m.aim; m.aim += Math.max(-AIM_SPEED * 2 * dt, Math.min(AIM_SPEED * 2 * dt, diff)); }
    if (inp.aimUp) m.aim += AIM_SPEED * dt;
    if (inp.aimDown) m.aim -= AIM_SPEED * dt;
    m.aim = Math.max(AIM_MIN, Math.min(AIM_MAX, m.aim));
  }
  // ráfagas pendientes
  for (let k = m.salvo.length - 1; k >= 0; k--) if (g.t >= m.salvo[k].at) { const s = m.salvo[k]; m.salvo.splice(k, 1); launch(g, m, s.w, s.k); }
  if (canAim && inp.fire && g.actions < ACTIONS) {
    // disparar mientras se mueve: el movimiento cuenta como una acción y el disparo como otra
    if (g.move === 'moving') { if (g.actions + 1 < ACTIONS) { endMove(g, m); fireWeapon(g, m); } }
    else fireWeapon(g, m);
  }
  // moverse (en su turno, o en los segundos después de disparar si todavía no se movió): un solo movimiento por turno
  const turnCtl = control && g.phase === 'turn';
  const want = turnCtl ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
  const move = turnCtl && g.move !== 'used';
  const dir = move ? want : 0;
  m.moving = dir !== 0;
  if (dir) m.face = dir as 1 | -1;
  const x0Move = m.x;
  const flying = d.mobility !== 'wheels';
  const accel = m.ground ? 1100 : flying ? 650 : TANK_AIR_ACCEL;
  const target = dir * d.speed;
  if (dir || m.ground) m.vx += Math.max(-accel * dt, Math.min(accel * dt, target - m.vx));
  else m.vx *= Math.pow(0.6, dt);
  if (m.ground && !dir) m.vx *= Math.pow(0.002, dt);
  m.thrusting = false;
  let gs = 1;
  if (d.mobility === 'hover') {
    gs = 0.45;
    const b = boxOf(m); let under = 0;
    for (; under < 40 && !boxSolid(w, b.x0 + 3, m.y + under, b.x1 - 3, m.y + under + 2); under += 2);
    if (under < 14 && !(move && inp.up)) m.vy -= (14 - under) * 40 * dt + m.vy * 4 * dt;
    if (move && inp.up && m.fuel > 0) { m.vy -= THRUST * 0.75 * dt; m.fuel = Math.max(0, m.fuel - FUEL_USE * 0.7 * dt); m.thrusting = true; }
  } else if (flying) {
    if (move && inp.up && m.fuel > 0) { m.vy -= THRUST * dt; m.fuel = Math.max(0, m.fuel - FUEL_USE * dt); m.thrusting = true; }
  } else if (move && inp.up && m.ground && m.jumpCd <= 0) { m.vy = -TANK_JUMP_V; m.jumpCd = 0.45; m.ground = false; g.events.push({ type: 'jump', i: m.i }); smoke(g, m.x, m.y, 4, 12, '#8b7d6b'); if (g.move === 'ready') g.move = 'moving'; }
  m.vy = Math.max(flying ? -MAX_UP : -TANK_JUMP_V, Math.min(900, m.vy + G * gs * dt));
  // choques con la grilla (primero en x, después en y)
  const bw = m.box.w, bh = m.box.h, cxo = m.face * m.box.cx;
  let nx = m.x + m.vx * dt;
  nx = Math.max(bw / 2 - cxo + 2, Math.min(WORLD_W - bw / 2 - cxo - 2, nx));
  if (boxSolid(w, nx + cxo - bw / 2, m.y - bh, nx + cxo + bw / 2, m.y - 1)) {
    if (m.ground && !boxSolid(w, nx + cxo - bw / 2, m.y - bh - 11, nx + cxo + bw / 2, m.y - 12)) { m.y -= 11; m.x = nx; }
    else m.vx = 0;
  } else m.x = nx;
  const ny = m.y + m.vy * dt;
  const x0 = m.x + cxo - bw / 2, x1 = m.x + cxo + bw / 2;
  if (m.vy >= 0) {
    if (boxSolid(w, x0 + 2, ny - 2, x1 - 2, ny)) {
      const land = Math.floor(ny / B) * B;
      if (!m.ground && m.vy > 420) hurt(g, m, (m.vy - 420) / 60, -1);
      if (!m.ground && m.vy > 160) g.events.push({ type: 'mland', i: m.i, speed: m.vy }); // (el ruido de la máquina al caer: más fuerte cuanto más alto cayó)
      if (!m.ground && m.vy > 260) { g.events.push({ type: 'land', n: 1, speed: m.vy * 0.4 }); smoke(g, m.x, land, 5, 14, '#8b7d6b'); }
      m.y = Math.min(ny, land); m.vy = 0; m.ground = true;
    } else { m.y = ny; m.ground = false; }
  } else {
    if (boxSolid(w, x0 + 2, ny - bh, x1 - 2, ny - bh + 2) || ny - bh < -160) { m.vy = 0; } else m.y = ny;
    m.ground = false;
  }
  if (m.ground) m.walkT += Math.abs(m.vx) * dt;
  if (move) {
    // cuenta el movimiento: empieza cuando de verdad se corre (un toque para darse vuelta no cuenta)
    const pressing = dir !== 0 || inp.up;
    if (dir) { const dx = Math.abs(m.x - x0Move); g.moveDist += dx; if (g.move === 'moving') g.moveLeft = Math.max(0, g.moveLeft - dx); }
    if (g.move === 'ready' && (g.moveDist > 8 || m.thrusting)) g.move = 'moving';
    if (g.move === 'moving') {
      g.moveIdle = pressing ? 0 : g.moveIdle + dt;
      if (g.moveIdle >= MOVE_END || g.moveLeft <= 0) endMove(g, m);
    }
  }
  if (m.thrusting && g.rand() < 0.9) for (const t of d.thrusters) { const [tx, ty] = worldPoint(m, 0, t); part(g, { x: tx, y: ty, vx: (g.rand() - 0.5) * 30, vy: 130 + g.rand() * 100, life: 0.25, size: 4, color: auraColor(d.aura), kind: 'flame', drag: 2 }); }
  // trampas y fuego
  const b = boxOf(m);
  if (m.spikeCd <= 0) {
    const c0 = Math.floor((b.x0 - 2) / B), c1 = Math.floor((b.x1 + 2) / B), r0 = Math.floor((b.y0 - 3) / B), r1 = Math.floor((b.y1 + 3) / B);
    outer: for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) if (inside(cx, cy) && (w.mat[idx(cx, cy)] === M.Spikes || w.mat[idx(cx, cy)] === M.SpikesDown)) {
      // los pinches lastiman y tiran la máquina hacia afuera (así no queda atrapada en el pozo fuera de su turno)
      const up = w.mat[idx(cx, cy)] === M.Spikes, away = Math.sign((b.x0 + b.x1) / 2 - (cx * B + B / 2)) || m.face;
      hurt(g, m, 3, -1); m.vy = up ? -400 : 220; m.vx = away * 260; m.ground = false; m.spikeCd = 0.8; sparks(g, m.x, b.y1, 8, '#e5e7eb', 200); break outer;
    }
  }
  let inFire = false;
  for (const p of w.patches) if (Math.abs(p.x - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) / 2 + 12 && Math.abs(p.y - b.y1) < 14) inFire = true;
  if (!inFire) { const c0 = Math.floor(b.x0 / B), c1 = Math.floor(b.x1 / B), r0 = Math.floor(b.y0 / B), r1 = Math.floor((b.y1 + 3) / B); for (let cy = r0; cy <= r1 && !inFire; cy++) for (let cx = c0; cx <= c1; cx++) if (inside(cx, cy) && w.burn[idx(cx, cy)] > 0) { inFire = true; break; } }
  if (inFire) { hurt(g, m, 2.2 * dt, -1); m.burning = 0.6; }
  for (const l of w.lasers) {
    if (laserState(l, g.t) !== 2) continue;
    const r = laserBeam(w, l), lx0 = Math.min(r.x0, r.x1) - 3, lx1 = Math.max(r.x0, r.x1) + 3, ly0 = Math.min(r.y0, r.y1) - 3, ly1 = Math.max(r.y0, r.y1) + 3;
    if (b.x1 > lx0 && b.x0 < lx1 && b.y1 > ly0 && b.y0 < ly1) { hurt(g, m, 5 * dt, -1); m.burning = 0.4; if (g.rand() < 0.4) sparks(g, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 2, '#ff4d6d', 160); }
  }
  if (m.hp < 35 && g.rand() < dt * (m.hp < 15 ? 12 : 5)) smoke(g, (b.x0 + b.x1) / 2 + (g.rand() - 0.5) * m.box.w * 0.5, b.y0 + 6, 1, 10, m.hp < 15 ? '#1f1b18' : '#4b4540');
  if (m.hp < 15 && g.rand() < dt * 4) sparks(g, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 2, '#ffd27a', 160);
}
export function auraColor(a: string) {
  return a === 'yellow' ? '#fde047' : a === 'cyan' ? '#67e8f9' : a === 'skyblue' ? '#7dd3fc' : a === 'green' ? '#4ade80' : a === 'violet' ? '#c084fc' : '#ff8a1f';
}

// ------------------------------------------------------------- La máquina que juega sola (por turnos)
const AI_ERR = [6, 2.8, 1.1], AI_PICK = [0.45, 0.75, 0.95], AI_PERR = [0.08, 0.035, 0.012];
let impact: P | null = null; // dónde termina el último disparo calculado por shotScore
// Qué tan cerca de un rival termina un disparo con este arma y este ángulo (0 = le pega).
export function shotScore(g: Game, m: Machine, wi: number, deg: number, power = 1): number {
  impact = null;
  const w = m.def.weapons[wi], foes = enemies(g, m);
  if (!foes.length) return Infinity;
  const near = (x: number, y: number) => Math.min(...foes.map(o => boxDist(o, x, y)));
  const [ox, oy] = originOf(m, w), [dx, dy] = aimDir(m, deg);
  const selfRisk = (x: number, y: number) => (g.ms.some(o => !o.dead && o.team === m.team && boxDist(o, x, y) < w.radius * 0.9) ? 400 : 0);
  if (BALLISTIC.includes(w.kind)) {
    let x = ox, y = oy, vy = dy * w.speed * power, best = Infinity;
    const vx = dx * w.speed * power, gs = w.kind === 'bouncer' ? 2 : 1, dt = 1 / 30;
    for (let s = 0; s < 200; s++) {
      vy += G * gs * dt; x += vx * dt; y += vy * dt;
      const d = near(x, y);
      if (d < best) best = d;
      if (d <= 0) { impact = [x, y]; return s < 4 ? 50 : 0; }
      if (x < -50 || x > WORLD_W + 50 || y > WORLD_H) break;
      if (solidPoint(g.world, x, y)) { impact = [x, y]; best = Math.min(best, Math.max(0, d - w.radius * 0.8) + 1) + selfRisk(x, y); break; }
    }
    if (w.kind === 'grenade' || w.kind === 'bouncer') best *= 0.8;
    return best;
  }
  if (STRAIGHT.includes(w.kind)) {
    if (w.kind === 'fireball' && w.aimed) { const f = nearestEnemy(g, m, ox, oy)!; const [tx, ty] = centerOf(f); return lineClear(g, ox, oy, tx, ty) ? 0 : 200; }
    let x = ox, y = oy, solids = 0;
    const pierce = w.kind === 'drill' ? (w.pierce ?? 3) : w.kind === 'beam' && (w.pierce ?? 0) > 0 ? 99 : 0, range = w.kind === 'spread' ? 1000 : 1300;
    for (let s = 0; s < range / 8; s++) {
      x += dx * 8; y += dy * 8;
      if (x < 0 || x > WORLD_W || y < -100 || y > WORLD_H) break;
      if (near(x, y) <= 0) { impact = [x, y]; return w.kind === 'spread' ? 10 : 0; }
      if (solidPoint(g.world, x, y)) { solids++; if (solids > pierce * 5) { impact = [x, y]; return near(x, y) + selfRisk(x, y); } }
    }
    return near(x, y);
  }
  if (w.kind === 'homing' || w.kind === 'mini') { const f = nearestEnemy(g, m, ox, oy)!; const [tx, ty] = centerOf(f); return Math.hypot(tx - ox, ty - oy) < 1400 ? 30 : 300; }
  if (w.kind === 'airstrike') { const [lx] = landingPoint(g, ox, oy, dx * w.speed, dy * w.speed); return Math.min(...foes.map(o => Math.abs(centerOf(o)[0] - lx))) * 0.7; }
  if (w.kind === 'drop') { const [cx, cy] = centerOf(m); return Math.min(...foes.map(o => { const [fx, fy] = centerOf(o); return fy > cy + 20 ? Math.abs(fx - cx) : 999; })); }
  if (w.kind === 'quake') { const [cx] = centerOf(m); return Math.min(...foes.map(o => boxDist(o, cx, m.y - 10))) < w.radius * 0.75 ? 0 : 999; }
  return 999;
}
function hitFactor(score: number, radius: number) { const r = Math.max(24, radius); return score <= r * 0.5 ? 1 : Math.max(0, 1 - (score - r * 0.5) / (r * 1.6)); }
export interface Shot { weapon: number; deg: number; value: number; score: number; power: number }
// La computadora (corrección 5, más estratégica): además del ángulo prueba distintas fuerzas (tiros por arriba de las
// paredes), prefiere al rival más dañado (y rematar al que puede destruir), y busca derrumbes: probar la explosión en una
// copia del escenario y ver si le cae algo encima a un rival, si le saca el piso (mejor si abajo hay pinches) o si se
// lastima a sí misma. En fácil juega como antes.
export function bestShot(g: Game, m: Machine, opts: { quick?: boolean; target?: number; collapseW?: number } = {}): Shot {
  const diff = g.difficulty, smart = diff >= 1, foes = enemies(g, m);
  const cands: (Shot & { ix: number; iy: number })[] = [];
  m.def.weapons.forEach((w, wi) => {
    const aimed = BALLISTIC.includes(w.kind) || STRAIGHT.includes(w.kind) || w.kind === 'airstrike' || w.kind === 'mini';
    const step = opts.quick ? 5 : 2.5;
    const angles = aimed ? Array.from({ length: Math.round((AIM_MAX - AIM_MIN) / step) + 1 }, (_, k) => AIM_MIN + k * step) : [m.aim];
    const powers = smart && BALLISTIC.includes(w.kind) ? (opts.quick ? [1, 0.7, 0.45] : diff === 2 ? [1, 0.88, 0.76, 0.64, 0.52, 0.4] : [1, 0.8, 0.6, 0.42]) : [1];
    const total = weaponTotal(w);
    for (const a of angles) for (const pw of powers) {
      const s = shotScore(g, m, wi, a, pw), hit = hitFactor(s, w.radius);
      let value = total * (0.6 + w.radius / 110) * hit * (w.n > 1 && w.kind !== 'beam' ? 0.75 : 1);
      const at = impact;
      if (smart && at && hit > 0 && foes.length) {
        let foe = foes[0], fd = Infinity; for (const o of foes) { const d = boxDist(o, at[0], at[1]); if (d < fd) { fd = d; foe = o; } }
        value *= 1 + (100 - foe.hp) / 160; // al más dañado
        if (opts.target !== undefined && foe.i === opts.target) value *= 1.8; // el objetivo de la estrategia
        if (foe.hp <= total * DAMAGE_SCALE * foe.def.armor * hit) value *= 1.5; // lo puede destruir
      }
      cands.push({ weapon: wi, deg: a, power: pw, value, score: s, ix: at ? at[0] : NaN, iy: at ? at[1] : NaN });
    }
  });
  if (smart && !opts.quick && foes.length) {
    // derrumbes: se prueban los lugares donde pegan los disparos (cerca de algún rival), una vez por lugar y arma
    const cache = new Map<string, number>();
    const near = cands.filter(c => !isNaN(c.ix) && c.score < 400 && foes.some(o => Math.abs(centerOf(o)[0] - c.ix) < 420));
    near.sort((a, b) => Math.min(...foes.map(o => Math.abs(centerOf(o)[0] - a.ix))) - Math.min(...foes.map(o => Math.abs(centerOf(o)[0] - b.ix))));
    for (const c of near) {
      const key = `${Math.floor(c.ix / B)},${Math.floor(c.iy / B)},${c.weapon}`;
      if (!cache.has(key)) { if (cache.size >= ((opts.collapseW ?? 1) > 1 ? 30 : 20)) continue; cache.set(key, collapseValue(g, m, c.ix, c.iy, m.def.weapons[c.weapon])); }
      c.value += cache.get(key)! * (opts.collapseW ?? 1);
    }
  }
  let best: Shot = { weapon: 0, deg: m.aim, value: -1, score: Infinity, power: 1 };
  for (const c of cands) if (c.value > best.value) best = { weapon: c.weapon, deg: c.deg, value: c.value, score: c.score, power: c.power };
  return best;
}
// Qué tan bueno es el derrumbe que provoca una explosión en (x, y): lo que les cae encima a los rivales, si les saca el
// piso (y qué hay abajo); lo mismo con los del propio equipo resta.
export function collapseValue(g: Game, m: Machine, x: number, y: number, w: Weapon): number {
  const cw = cloneWorld(g.world, mulberry(7));
  blastCells(cw, x, y, w.radius * 1.05, w.blocks * 1.3);
  updateSupport(cw);
  const live = g.ms.filter(o => !o.dead), boxes = live.map(o => boxOf(o)), vals = live.map(() => 0);
  // el piso: ¿le saca el piso? (y qué hay abajo)
  live.forEach((o, n) => {
    const b = boxes[n], row = Math.floor((b.y1 + 2) / B), c0 = Math.floor(b.x0 / B), c1 = Math.floor(b.x1 / B);
    let before = 0, after = 0;
    for (let cx = c0; cx <= c1; cx++) { if (solidAt(g.world, cx, row)) before++; if (solidAt(cw, cx, row)) after++; }
    if (before > 0 && after === 0) {
      vals[n] += 8;
      const mid = Math.floor((b.x0 + b.x1) / 2 / B);
      for (let yy = row + 1; yy < row + 10; yy++) { const mm = matAt(g.world, mid, yy); if (mm === M.Spikes) { vals[n] += 12; break; } if (MATS[mm].solid) { vals[n] += (yy - row) * 1.2; break; } }
    }
  });
  // lo que se cae o sale volando: se sigue un poco y se cuenta lo que pasa por encima de cada máquina
  const hits = new Set<string>();
  for (let st = 0; st < 45 && cw.falling.length; st++) {
    stepFalling(cw, 1 / 25);
    for (const f of cw.falling) {
      const sp = f.piv ? f.piv.w * B * 3 : Math.hypot(f.vx, f.vy);
      if (sp < 150) continue;
      boxes.forEach((b, n) => {
        const key = f.id + ':' + n; if (hits.has(key)) return;
        let v = 0;
        for (const c of f.cells) { const [ccx, ccy] = fallCellCenter(f, c), cx0 = ccx - B / 2, cy0 = ccy - B / 2; if (cx0 + B > b.x0 && cx0 < b.x1 && cy0 + B > b.y0 && cy0 < b.y1) v += c.mat === M.SpikesDown ? 6 : 2.2; }
        if (v > 0) { hits.add(key); vals[n] += v + Math.min(4, sp / 300); }
      });
    }
  }
  let total = 0;
  live.forEach((o, n) => { total += (o.team === m.team ? -1.5 : 1) * Math.min(30, vals[n]); });
  return total;
}
function bestShotFor(g: Game, m: Machine, wi: number) {
  let best = { deg: m.aim, score: Infinity };
  for (let a = AIM_MIN; a <= AIM_MAX; a += 2.5) { const s = shotScore(g, m, wi, a); if (s < best.score) best = { deg: a, score: s }; }
  return best;
}
function lineClear(g: Game, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10);
  for (let k = 1; k < n; k++) if (solidPoint(g.world, x0 + (x1 - x0) * (k / n), y0 + (y1 - y0) * (k / n))) return false;
  return true;
}
// ¿Es peligroso estar con el centro en x? (láseres, pinches abajo, fuego)
export function dangerAt(g: Game, m: Machine, x: number): boolean {
  const w = g.world, half = m.box.w / 2, y1 = m.y, y0 = m.y - m.box.h;
  for (const l of w.lasers) {
    const r = laserBeam(w, l);
    if (x + half > Math.min(r.x0, r.x1) - 6 && x - half < Math.max(r.x0, r.x1) + 6 && y1 > Math.min(r.y0, r.y1) - 6 && y0 < Math.max(r.y0, r.y1) + 6) return true;
  }
  for (let cy = Math.floor(y1 / B); cy <= Math.floor(y1 / B) + 2; cy++) for (let cx = Math.floor((x - half) / B); cx <= Math.floor((x + half) / B); cx++) {
    if (!inside(cx, cy)) continue;
    const mm = w.mat[idx(cx, cy)];
    if (mm === M.Spikes) return true;
    if (MATS[mm].solid) break;
  }
  for (const p of w.patches) if (Math.abs(p.x - x) < half + 14 && Math.abs(p.y - y1) < 24) return true;
  return false;
}
// ------------------------------------------------------------- El plan según el tipo de máquina (corrección 15)
// Cada máquina juega según lo que es: la artillería tira de lejos desde lo alto y se cubre; las de asalto (armas de
// corto alcance) se meten cerca; los francotiradores (rayos y disparos rectos) buscan dónde tener tiro directo; las
// voladoras se ponen arriba del rival; las de misiles guiados disparan desde atrás de algo, sin dejarse ver.
export type Role = 'artilleria' | 'asalto' | 'francotirador' | 'volador' | 'guiado';
export const ROLE_OF: Record<MachineId, Role> = {
  tank: 'artilleria', redtank: 'artilleria', redbot: 'artilleria', mechatiger: 'artilleria', bluetank: 'artilleria',
  mechagorilla: 'asalto', mecharino: 'asalto', mechaspider: 'asalto',
  laserbot: 'francotirador', explorer: 'francotirador', mechascorpion: 'francotirador',
  killership: 'volador', mechawing: 'volador',
  yellowbot: 'guiado', tbot: 'guiado', armored: 'guiado',
};
export const ROLE_LABEL: Record<Role, string> = { artilleria: 'Artillería', asalto: 'Asalto', francotirador: 'Francotirador', volador: 'Ataque aéreo', guiado: 'Misiles guiados' };
// near/far: la distancia al rival que le gusta; high: cuánto le importa estar más alto; cover: cuánto evita quedar a la vista
interface RoleProfile { near: number; far: number; high: number; cover: number; strat: Partial<Record<StratName, number>> }
const ROLE: Record<Role, RoleProfile> = {
  artilleria: { near: 700, far: 1700, high: 0.5, cover: 3, strat: { derrumbe: 2, cubrirse: 1.6, asalto: 1.2, avance: 0.7, altura: 1.2 } },
  asalto: { near: 100, far: 450, high: 0.1, cover: 0.4, strat: { avance: 2.5, remate: 1.5, asalto: 1.3, cubrirse: 0.3, derrumbe: 0.6, altura: 0.6 } },
  francotirador: { near: 350, far: 1100, high: 0.6, cover: 1, strat: { altura: 1.8, asalto: 1.4, remate: 1.2, avance: 1 } },
  volador: { near: 0, far: 550, high: 1.3, cover: 0.5, strat: { altura: 3, avance: 1.5, remate: 1.2, cubrirse: 0.6 } },
  guiado: { near: 450, far: 1300, high: 0.3, cover: 3, strat: { cubrirse: 2.2, asalto: 1.5, avance: 0.7, derrumbe: 1 } },
};
export const roleOf = (m: Machine): Role => ROLE_OF[m.def.id];
// ¿A dónde moverse? Prueba los lugares donde puede pararse en este movimiento (a los costados, más arriba si vuela) y
// a cada uno le pone un puntaje según su tipo: el mejor tiro desde ahí, la distancia que le gusta, la altura, si queda a
// la vista de los rivales y si hay peligro. mode 'retreat': cubrirse y alejarse en lugar de buscar tiro.
export function planMove(g: Game, m: Machine, target: Machine, mode: 'attack' | 'retreat'): { x: number; y: number; value: number } | null {
  const prof = ROLE[roleOf(m)], w = g.world, h = Math.ceil(m.box.h / B) + 1;
  const curRow = Math.round(m.y / B), mc = Math.floor(centerOf(m)[0] / B);
  const flies = m.def.mobility !== 'wheels', climb = m.def.mobility === 'wheels' ? 5 : Math.round(3 + m.fuel * 9);
  const foes = enemies(g, m);
  const cands: { cx: number; row: number; pre: number }[] = [];
  for (let cx = Math.max(1, mc - 13); cx <= Math.min(COLS - 2, mc + 13); cx++) {
    for (let row = Math.max(h + 1, curRow - climb); row <= ROWS - 1; row++) {
      if (!solidAt(w, cx, row) || solidAt(w, cx, row - 1)) continue;
      let room = true; for (let k = 1; k <= h && room; k++) if (solidAt(w, cx, row - k) || solidAt(w, cx - 1, row - k) || solidAt(w, cx + 1, row - k)) room = false;
      if (!room) continue;
      if (!flies && row < curRow - 5) continue; // (los tanques saltan alto)
      const [fx, fy] = centerOf(target), x = cx * B + B / 2, y = row * B - m.box.h / 2, d = Math.abs(fx - x);
      let pre = -(d < prof.near ? prof.near - d : d > prof.far ? d - prof.far : 0) / 120 + prof.high * ((fy - y) / B) * 0.6;
      if (mode === 'retreat') pre += d / 200;
      pre -= Math.abs(cx - mc) * 0.08;
      cands.push({ cx, row, pre });
    }
  }
  if (!cands.length) return null;
  cands.sort((a, b) => b.pre - a.pre);
  const keep = { x: m.x, y: m.y, face: m.face };
  let best: { x: number; y: number; value: number } | null = null;
  for (const c of cands.slice(0, 14)) {
    m.x = c.cx * B + B / 2 - m.face * m.box.cx; m.y = c.row * B;
    m.face = centerOf(target)[0] > centerOf(m)[0] ? 1 : -1; m.x = c.cx * B + B / 2 - m.face * m.box.cx;
    const [mx, my] = centerOf(m);
    let v = c.pre;
    if (mode === 'attack') v += bestShot(g, m, { quick: true, target: target.i }).value;
    const seen = foes.filter(o => { const [ox, oy] = centerOf(o); return lineClear(g, ox, oy, mx, my - 8); }).length;
    v -= seen * prof.cover * (mode === 'retreat' ? 2.5 : 1);
    if (dangerAt(g, m, mx)) v -= 15;
    if (!best || v > best.value) best = { x: m.x, y: m.y, value: v };
  }
  m.x = keep.x; m.y = keep.y; m.face = keep.face;
  return best;
}

// Estrategias de la computadora (corrección 12). Al empezar su turno elige una según cómo viene la partida (con algo de
// azar para no ser predecible) y la sigue con sus 3 acciones:
//  · remate: va por el rival más dañado hasta destruirlo.
//  · derrumbe: busca tirarle encima al rival lo que tiene arriba o sacarle el piso (pesa más el derrumbe que el golpe).
//  · asalto: tres disparos seguidos al mejor blanco.
//  · golpe y cubrirse: dispara dos veces y con la última acción se aleja del rival (si está dañada o va perdiendo).
//  · avance: primero se acerca (o rodea lo que tapa el tiro) y después dispara.
//  · altura: si vuela, primero sube para tirar desde arriba y después dispara.
// En fácil juega como antes (siempre al mejor tiro que encuentre, con errores).
export type StratName = 'remate' | 'derrumbe' | 'asalto' | 'cubrirse' | 'avance' | 'altura';
export type StratStep = 'shot' | 'advance' | 'retreat' | 'climb';
export interface Strat { name: StratName; target: number; plan: StratStep[] }
export const STRAT_LABEL: Record<StratName, string> = { remate: 'Remate', derrumbe: 'Derrumbe', asalto: 'Asalto', cubrirse: 'Golpe y cubrirse', avance: 'Avance', altura: 'Desde arriba' };
const STRAT_PLAN: Record<StratName, StratStep[]> = {
  remate: ['shot', 'shot', 'shot'], derrumbe: ['shot', 'shot', 'shot'], asalto: ['shot', 'shot', 'shot'],
  cubrirse: ['shot', 'shot', 'retreat'], avance: ['advance', 'shot', 'shot'], altura: ['climb', 'shot', 'shot'],
};
// ¿Cuántos bloques tiene arriba el rival (lo que se le puede caer encima)?
function weightAbove(g: Game, o: Machine) {
  const b = boxOf(o), c0 = Math.floor(b.x0 / B) - 1, c1 = Math.floor(b.x1 / B) + 1, top = Math.floor(b.y0 / B);
  let n = 0;
  for (let cx = c0; cx <= c1; cx++) for (let cy = top - 1; cy >= Math.max(0, top - 10); cy--) if (inside(cx, cy) && MATS[g.world.mat[idx(cx, cy)]].solid) n++;
  return n;
}
export function chooseStrat(g: Game, m: Machine): Strat {
  const foes = enemies(g, m);
  // (las de asalto, cuando avanzan, usan dos movimientos para meterse bien cerca)
  const pick = (name: StratName, target: number): Strat => ({ name, target, plan: name === 'avance' && roleOf(m) === 'asalto' ? ['advance', 'advance', 'shot'] : STRAT_PLAN[name] });
  if (!foes.length) return pick('asalto', -1);
  const weakest = foes.reduce((a, b) => (b.hp < a.hp ? b : a));
  const nearest = nearestEnemy(g, m, ...centerOf(m))!;
  if (g.difficulty === 0) return pick('asalto', nearest.i);
  const heavy = foes.reduce((a, b) => (weightAbove(g, b) > weightAbove(g, a) ? b : a));
  const quick = bestShot(g, m, { quick: true });
  const mine = teamHp(g, m.team), theirs = teamHp(g, (1 - m.team) as Team);
  const flies = m.def.mobility !== 'wheels', [, my] = centerOf(m), [, ny] = centerOf(nearest);
  const opts: [StratName, number, number][] = [
    ['remate', weakest.hp <= 40 ? (g.difficulty === 2 ? 6 : 4) : weakest.hp <= 65 ? 1 : 0, weakest.i],
    ['derrumbe', weightAbove(g, heavy) >= 6 ? 3 : weightAbove(g, heavy) >= 2 ? 1.2 : 0.2, heavy.i],
    ['asalto', quick.value > 9 ? 2 : 0.6, nearest.i],
    ['cubrirse', m.hp < 55 || mine < theirs - 10 ? 2.5 : 0.5, nearest.i],
    ['avance', quick.value <= 9 ? 4 : 0.4, nearest.i],
    ['altura', flies && m.fuel > 0.5 ? (ny < my - 60 || quick.value <= 9 ? 2.5 : 0.7) : 0, nearest.i],
  ];
  const prof = ROLE[roleOf(m)];
  for (const o of opts) o[1] *= prof.strat[o[0]] ?? 1; // según el tipo de máquina
  if (quick.value <= 9) for (const o of opts) if (o[0] === 'derrumbe' || o[0] === 'asalto' || o[0] === 'remate') o[1] *= 0.25; // sin tiro desde acá: primero moverse
  const sum = opts.reduce((a, o) => a + o[1], 0);
  let r = g.rand() * sum;
  for (const [name, wgt, target] of opts) { r -= wgt; if (r <= 0 && wgt > 0) return pick(name, target); }
  return pick('asalto', nearest.i);
}
function goTo(g: Game, m: Machine, ai: AiPlan, spot: { x: number; y: number }) {
  ai.stage = 'move'; ai.moveN = g.actions; ai.tries++; ai.tx = spot.x; ai.ty = spot.y; ai.stuck = 0; ai.upT = 0;
  ai.moveT = Math.abs(spot.x - m.x) / Math.max(60, m.def.speed) + 2.5;
}
export function aiInput(g: Game, m: Machine, dt: number): Input {
  const inp = noInput();
  if (!g.ai) g.ai = { t: 0.9, stage: 'think', weapon: 0, goal: m.aim, moveDir: m.face, moveT: 0, upT: 0, tries: 0, stuck: 0, lastX: m.x };
  const ai = g.ai, diff = g.difficulty;
  ai.t -= dt; ai.moveT -= dt; ai.upT -= dt;
  if (g.phase !== 'turn') return inp;
  if (!g.strat || (g.strat.target >= 0 && g.ms[g.strat.target]?.dead)) g.strat = chooseStrat(g, m);
  const strat = g.strat, tgt = strat.target >= 0 && !g.ms[strat.target].dead ? g.ms[strat.target] : null;
  const foe = tgt ?? nearestEnemy(g, m, m.x, m.y);
  if (!foe) return inp;
  const [fx] = centerOf(foe), [cx] = centerOf(m), want: 1 | -1 = fx > cx ? 1 : -1;
  if (ai.stage === 'think' && ai.t <= 0) {
    // antes de cada acción: ¿con qué máquina? (corrección 25)
    const pickKey = `${g.turns}-${g.actions}`;
    if (g.aiPicked !== pickKey && g.move === 'ready') {
      g.aiPicked = pickKey;
      const pick = aiPickMachine(g, m);
      if (g.aiActed?.turn !== g.turns) g.aiActed = { turn: g.turns, ids: [] };
      if (!g.aiActed.ids.includes(pick)) g.aiActed.ids.push(pick);
      if (pick !== m.i) {
        switchMachine(g, pick); g.planTries = 0;
        // si se cambió porque esa tiene mejor tiro, esta acción es un disparo (si no, la que le toque a su estrategia)
        const st2 = chooseStrat(g, g.ms[pick]);
        if (g.difficulty >= 1 && bestShot(g, g.ms[pick], { quick: true }).value > 9) st2.plan = st2.plan.map((s2, k) => (k === g.actions ? 'shot' : s2));
        g.strat = st2;
        return inp; // (sigue pensando con la otra)
      }
    }
    const step = strat.plan[g.actions] ?? 'shot';
    const canMove = g.move === 'ready' && g.turnLeft > 6;
    // pasos de movimiento de la estrategia (la retirada puede ser la última acción; los demás dejan una para disparar)
    if (step !== 'shot' && canMove && (step === 'retreat' || ACTIONS - g.actions > 1)) {
      // normal y difícil: va a un lugar elegido según su tipo de máquina (corrección 15)
      if (diff >= 1) {
        const spot = g.planTries < 4 ? planMove(g, m, foe, step === 'retreat' ? 'retreat' : 'attack') : null;
        g.planTries++;
        if (spot && Math.abs(spot.x - m.x) > 24) { goTo(g, m, ai, spot); return inp; }
        // ya está en el mejor lugar (o no puede ir a otro): en lugar de moverse, dispara
        strat.plan = strat.plan.map((s2, i) => (i === g.actions ? 'shot' : s2));
      }
    }
    if (diff === 0 && step !== 'shot' && canMove && (step === 'retreat' || ACTIONS - g.actions > 1)) {
      ai.stage = 'move'; ai.moveN = g.actions; ai.tries++;
      if (step === 'retreat') { ai.moveDir = (-want) as 1 | -1; ai.moveT = 1.2 + g.rand() * 0.8; if (m.def.mobility !== 'wheels') ai.upT = 0.3; }
      else if (step === 'climb') { ai.moveDir = want; ai.moveT = 0.5 + g.rand() * 0.5; ai.upT = 1.1 + g.rand() * 0.5; }
      else { const far = Math.abs(fx - cx) > 900; ai.moveDir = want; ai.moveT = far ? 4 : 1.4 + g.rand() * 1.2; if (m.def.mobility !== 'wheels' && g.rand() < 0.5) ai.upT = 0.4 + g.rand() * 0.5; }
      return inp;
    }
    if (m.face !== want) { inp.left = want < 0; inp.right = want > 0; return inp; } // mirar al rival antes de calcular
    const shot = bestShot(g, m, { target: tgt?.i, collapseW: strat.name === 'derrumbe' ? 2.2 : 1 });
    const good = shot.value > 9 && (hitFactor(shot.score, m.def.weapons[shot.weapon].radius) > 0.55 || (diff >= 1 && shot.value > 16));
    // con las acciones que le quedan: si no tiene buen tiro se mueve (siempre deja una para disparar); si tiene, dispara
    if (!good && diff >= 1 && ACTIONS - g.actions > 1 && g.move === 'ready' && g.turnLeft > 6 && g.planTries < 4) {
      g.planTries++;
      const spot = planMove(g, m, foe, 'attack');
      if (spot && Math.abs(spot.x - m.x) > 24) { goTo(g, m, ai, spot); return inp; }
    }
    if (!good && ACTIONS - g.actions > 1 && g.move === 'ready' && g.turnLeft > 6) {
      // no hay buen tiro: se acerca (o sube, si puede volar) y vuelve a pensar
      // (normal y difícil: usa todo el movimiento si el rival está lejos)
      const far = Math.abs(fx - cx) > 900;
      ai.stage = 'move'; ai.tries++; ai.moveN = g.actions; ai.moveDir = want; ai.moveT = diff >= 1 ? (far ? 6 : 1.6 + g.rand() * 1.4) : 1.2 + g.rand() * 1.3;
      if (m.def.mobility !== 'wheels' && g.rand() < 0.6) ai.upT = 0.4 + g.rand() * 0.6;
    } else {
      // a veces (sobre todo en fácil) no elige el mejor tiro sino otra arma con su mejor ángulo
      let weapon = shot.weapon, deg = shot.deg, power = shot.power;
      if (g.rand() > AI_PICK[diff]) { weapon = Math.floor(g.rand() * 4); deg = bestShotFor(g, m, weapon).deg; power = 1; }
      ai.weapon = weapon; ai.goal = Math.max(AIM_MIN, Math.min(AIM_MAX, deg + (g.rand() - 0.5) * 2 * AI_ERR[diff])); ai.stage = 'aim'; ai.t = 0.3;
      ai.power = Math.max(POWER_MIN, Math.min(1, power + (g.rand() - 0.5) * 2 * AI_PERR[diff]));
    }
  }
  if (ai.stage === 'move' && ai.tx !== undefined) {
    // va hasta el lugar elegido: de costado hasta la columna y, si vuela, sube hasta la altura
    const dx = ai.tx - m.x, high = ai.ty !== undefined && m.y > ai.ty + 6;
    const there = Math.abs(dx) <= 14 && !high;
    if (!there && ai.moveT > 0 && g.move !== 'used' && g.actions === ai.moveN) {
      if (Math.abs(dx) > 14) { inp.left = dx < 0; inp.right = dx > 0; }
      if (m.def.mobility !== 'wheels' && m.fuel > 0.04 && (high || ai.upT > 0)) inp.up = true;
      if (m.def.mobility === 'wheels' && (ai.upT > 0 || (high && m.ground && Math.abs(dx) < 160))) inp.up = true; // el tanque salta para subir
      if (Math.abs(m.x - ai.lastX) < 0.3 && Math.abs(dx) > 14) ai.stuck += dt; else ai.stuck = 0;
      if (ai.stuck > 0.25) { ai.upT = 0.6; ai.stuck = 0; }
    } else if (g.move !== 'moving' && (m.ground || m.def.mobility === 'hover')) { ai.stage = 'think'; ai.t = 0.3; ai.tx = undefined; ai.ty = undefined; }
    ai.lastX = m.x;
    if (g.turnLeft < 2) { const s2 = bestShot(g, m, { quick: true, target: tgt?.i }); ai.weapon = s2.weapon; ai.goal = s2.deg; ai.power = s2.power; ai.stage = 'aim'; ai.t = 0; ai.tx = undefined; }
    else return inp;
  }
  if (ai.stage === 'move') {
    if (ai.moveT > 0 && g.move !== 'used' && g.actions === ai.moveN) {
      if (dangerAt(g, m, cx + ai.moveDir * 40)) { if (m.def.mobility !== 'wheels' && m.fuel > 0.3) ai.upT = 0.4; else ai.moveT = 0; }
      inp.left = ai.moveDir < 0; inp.right = ai.moveDir > 0;
      if (Math.abs(m.x - ai.lastX) < 0.3) ai.stuck += dt; else ai.stuck = 0;
      if (ai.stuck > 0.25) { ai.upT = 0.5; ai.stuck = 0; }
    } else if (g.move !== 'moving' && (m.ground || m.def.mobility === 'hover')) { ai.stage = 'think'; ai.t = 0.3; }
    if (ai.upT > 0) inp.up = true;
  }
  ai.lastX = m.x;
  if (g.turnLeft < 2 && ai.stage !== 'aim') { const s = bestShot(g, m, { quick: true, target: tgt?.i }); ai.weapon = s.weapon; ai.goal = s.deg; ai.power = s.power; ai.stage = 'aim'; ai.t = 0; }
  if (ai.stage === 'aim') {
    inp.weapon = ai.weapon; inp.aimPower = ai.power ?? 1;
    if (m.face !== want && m.def.weapons[ai.weapon].kind !== 'drop') { inp.left = want < 0; inp.right = want > 0; }
    else if (Math.abs(ai.goal - m.aim) > 1) { inp.aimUp = ai.goal > m.aim; inp.aimDown = ai.goal < m.aim; }
    else if (ai.t <= 0 && m.weapon === ai.weapon) inp.fire = true;
  }
  return inp;
}

// ------------------------------------------------------------- Turnos
function startTurn(g: Game, team: Team) {
  const list = teamOf(g, team);
  const k = g.next[team];
  let pick = -1;
  for (let s = 0; s < list.length; s++) { const c = list[(k + s) % list.length]; if (!c.dead) { pick = c.i; g.next[team] = (k + s + 1) % list.length; break; } }
  if (pick < 0) return;
  g.turnTeam = team; g.active = pick; g.phase = 'turn'; g.phaseT = 0; g.turnLeft = g.turnT > 0 ? g.turnT : Infinity; g.retreat = 0; g.turns++; g.ai = null; g.attacker = null; g.strat = null; g.planTries = 0;
  g.move = 'ready'; g.actions = 0; g.acts = []; g.moveLeft = MOVE_MAX; g.moveIdle = 0; g.moveDist = 0;
  const m = g.ms[pick]; m.fuel = 1; m.power = 1;
  if (g.turns > SUDDEN_TURN) { for (const o of g.ms) if (!o.dead) { o.hp = Math.max(o.hp - SUDDEN_DMG, 0); o.hitT = 0.6; if (o.hp <= 0) kill(g, o); } g.events.push({ type: 'sudden' }); if (m.dead) { g.phase = 'settle'; g.phaseT = 0; return; } }
  const foe = nearestEnemy(g, m, m.x, m.y); if (foe) m.face = centerOf(foe)[0] > centerOf(m)[0] ? 1 : -1; // mira al rival más cercano
  // la computadora (normal y difícil) elige la máquina con el mejor disparo
  if (!g.humans[team] && g.difficulty >= 1 && alive(g, team).length > 1) {
    let bestV = -Infinity, bi = pick;
    for (const c of alive(g, team)) {
      const keep = c.face, f = nearestEnemy(g, c, c.x, c.y); if (f) c.face = centerOf(f)[0] > centerOf(c)[0] ? 1 : -1;
      const v = bestShot(g, c, { quick: true }).value - (dangerAt(g, c, centerOf(c)[0]) ? 4 : 0) + (c.i === pick ? 0.5 : 0);
      if (v > bestV) { bestV = v; bi = c.i; } else c.face = keep;
      if (c.i !== bi) c.face = keep;
    }
    if (bi !== pick) { const list = teamOf(g, team), k2 = list.findIndex(o => o.i === bi); g.active = pick = bi; g.next[team] = (k2 + 1) % list.length; const mm = g.ms[bi]; mm.fuel = 1; mm.power = 1; }
  }
  g.events.push({ type: 'turn', team, i: pick });
}
// La persona elige con qué máquina juega. Corrección 24: no solo al principio del turno: antes de cualquiera de las 3
// acciones se puede cambiar (por ejemplo, mover una y disparar con otra), mientras no se esté moviendo.
export function canSelect(g: Game, i: number) {
  const m = g.ms[i];
  return g.phase === 'turn' && !!m && !m.dead && m.team === g.turnTeam && g.humans[m.team] && g.actions < ACTIONS && g.move === 'ready';
}
export function selectMachine(g: Game, i: number): boolean {
  if (!canSelect(g, i) || g.active === i) return canSelect(g, i);
  switchMachine(g, i);
  return true;
}
function switchMachine(g: Game, i: number) {
  const list = teamOf(g, g.turnTeam), k = list.findIndex(o => o.i === i);
  g.active = i; g.next[g.turnTeam] = (k + 1) % list.length; g.moveDist = 0; g.ai = null;
  const m = g.ms[i]; m.fuel = 1; m.power = 1;
  const foe = nearestEnemy(g, m, m.x, m.y); if (foe) m.face = centerOf(foe)[0] > centerOf(m)[0] ? 1 : -1;
  g.events.push({ type: 'select', i });
}
// (corrección 25) La computadora, igual que la persona, elige antes de cada acción con cuál de sus máquinas jugar:
// - si otra tiene un buen tiro y la actual no (o la otra lo tiene bastante mejor), dispara con esa; en la última
//   acción, con la que tenga el mejor tiro;
// - si ninguna tiene buen tiro, a veces mueve otra que todavía no jugó en el turno (para acomodar a todo el equipo);
// - en fácil a veces cambia al azar.
export function aiPickMachine(g: Game, m: Machine): number {
  const mine = teamOf(g, m.team).filter(o => !o.dead);
  if (mine.length < 2) return m.i;
  if (g.difficulty === 0) return g.rand() < 0.35 ? mine[Math.floor(g.rand() * mine.length)].i : m.i;
  const last = ACTIONS - g.actions <= 1;
  const val = new Map(mine.map(o => [o.i, bestShot(g, o, { quick: true }).value]));
  const cur = val.get(m.i)!;
  let best = m.i, bestV = cur;
  for (const [i, v] of val) if (v > bestV) { best = i; bestV = v; }
  if (best !== m.i && (last ? bestV > cur + 1 : bestV > 9 && (cur <= 9 || bestV > cur + 3))) return best;
  if (!last && bestV <= 9 && g.rand() < 0.5) {
    const acted = g.aiActed?.turn === g.turns ? g.aiActed.ids : [];
    const fresh = mine.filter(o => o.i !== m.i && !acted.includes(o.i));
    if (fresh.length) return fresh[Math.floor(g.rand() * fresh.length)].i;
  }
  return m.i;
}
// ¿Queda algo moviéndose (disparos, rayos, ráfagas, bloques cayendo)?
export function busy(g: Game) {
  return g.projs.length > 0 || g.beams.length > 0 || g.ms.some(m => m.salvo.length > 0) || g.world.falling.length > 0;
}
// El punto que conviene mirar: lo que vuela, la última explosión o la máquina de turno.
export function focusOf(g: Game): P {
  const live = g.projs.filter(p => p.t >= 0);
  if (live.length) { let x = 0, y = 0; for (const p of live) { x += p.x; y += p.y; } return [x / live.length, y / live.length]; }
  if (g.beams.length) { const b = g.beams[0]; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; }
  if (g.lastBoom && g.t - g.lastBoom.t < 1) return [g.lastBoom.x, g.lastBoom.y];
  const fall = g.world.falling.find(f => f.vy > 150); if (fall) return [fall.x + B, fall.y + B];
  const m = activeMachine(g); if (m && !m.dead) return centerOf(m);
  const any = g.ms.find(o => !o.dead); return any ? centerOf(any) : [WORLD_W / 2, WORLD_H / 2];
}

// ------------------------------------------------------------- Un paso de la partida
// inputs[equipo]: las teclas de la persona de cada equipo (solo mueven a la máquina de turno de su equipo).
export function stepGame(g: Game, dt: number, inputs: [Input, Input]) {
  g.events = []; g.world.events = [];
  const real = dt;
  dt *= g.slow;
  g.t += dt; g.phaseT += real;
  const w = g.world;
  if (g.phase === 'intro' && g.phaseT >= INTRO_T) { g.events.push({ type: 'fight' }); startTurn(g, g.turnTeam); }
  else if (g.phase === 'turn') {
    g.turnLeft -= dt;
    const m = activeMachine(g);
    if (!m || m.dead || g.turnLeft <= 0) { g.phase = 'settle'; g.phaseT = 0; }
  } else if ((g.phase === 'shot' || g.phase === 'settle') && g.phaseT > 10 && w.falling.length) {
    forceSettle(w); // (corrección 21) algo quedó cayendo sin terminar: se deshace y sigue la partida
  }
  if (g.phase === 'shot') {
    // cuando termina lo del disparo: si le quedan acciones (y tiempo), sigue la misma máquina
    if (!busy(g) && g.phaseT > 0.8) {
      const m = activeMachine(g), calm = !m || m.dead || (Math.abs(m.vy) < 40 && Math.abs(m.vx) < 60 && (m.ground || m.def.mobility === 'hover'));
      if (m && !m.dead && g.actions < ACTIONS && g.turnLeft > 0 && alive(g, (1 - m.team) as Team).length) { if (calm || g.phaseT > 3) { g.phase = 'turn'; g.phaseT = 0; g.ai = null; g.move = 'ready'; g.moveLeft = MOVE_MAX; g.moveDist = 0; g.moveIdle = 0; } }
      else { g.phase = 'settle'; g.phaseT = 0; }
    }
  } else if (g.phase === 'settle') {
    const calm = g.ms.every(m => m.dead || (Math.abs(m.vy) < 40 && Math.abs(m.vx) < 60));
    if (!busy(g) && g.phaseT > 1 && (calm || g.phaseT > 4)) {
      const a0 = alive(g, 0).length, a1 = alive(g, 1).length;
      if (!a0 || !a1) { g.phase = 'ko'; g.phaseT = 0; g.winner = a0 ? 0 : a1 ? 1 : (1 - g.turnTeam) as Team; g.events.push({ type: 'ko', i: g.active }); }
      else startTurn(g, (1 - g.turnTeam) as Team);
    }
  } else if (g.phase === 'ko' && g.phaseT >= KO_T) { g.phase = 'done'; g.phaseT = 0; }
  // lo que cae y se rompe
  updateSupport(w);
  stepFalling(w, dt);
  stepFire(w, dt);
  stepFragments(w, dt);
  // los grupos que caen aplastan a las máquinas (más fuerte si traen pinches)
  for (const f of w.falling) {
    // (lo que se vuelca sobre un borde pega con la velocidad de su punta)
    const fsp = f.piv ? f.piv.w * Math.max(B, ...f.cells.map(c => { const [x, y] = fallCellCenter(f, c); return Math.hypot(x - f.piv!.px, y - f.piv!.py); })) : Math.hypot(f.vx, f.vy);
    if (fsp < 150) continue;
    const spikes = f.cells.some(c => c.mat === M.SpikesDown);
    for (const m of g.ms) {
      if (m.dead || f.hit.has(m.i)) continue;
      const b = boxOf(m);
      if (f.cells.some(c => { const [ccx, ccy] = fallCellCenter(f, c), x0 = ccx - B / 2, y0 = ccy - B / 2; return b.x1 > x0 && b.x0 < x0 + B && b.y1 > y0 && b.y0 < y0 + B; })) {
        // aplasta (o le pega lo que vuela): más daño cuanto más rápido y más pesado
        f.hit.add(m.i); hurt(g, m, (spikes ? 10 : 5) + fsp / 90 + Math.min(6, f.cells.length * 0.6), -1);
        m.vy = Math.max(m.vy, f.vy > 0 ? 160 : -180); m.vx += (Math.abs(f.vx) > 120 ? Math.sign(f.vx) : m.x < f.x + B ? -1 : 1) * (160 + Math.abs(f.vx) * 0.5); m.ground = false;
        if (f.flying) { f.vx *= -0.3; f.vy *= 0.4; }
        if (f.piv) f.piv.w *= 0.6;
      }
    }
  }
  for (const e of w.events) {
    if (e.type === 'barrel') { explode(g, e.x, e.y, 70, 11, 1.7, -1, 'fire'); g.events.push({ type: 'barrel' }); }
    else if (e.type === 'break') g.events.push({ type: 'break', mat: e.mat });
    else if (e.type === 'land') {
      // caídas exageradas: sacudón, nube de polvo y polvo que sale a los costados
      g.events.push({ type: 'land', n: e.n, speed: e.speed }); g.shake = Math.min(22, g.shake + Math.min(16, e.n * 0.9 * Math.min(1, e.speed / 150) + e.speed / 90)); // (corrección 21: lo que apenas se acomoda casi no sacude)
      smoke(g, e.x, e.y, Math.min(22, 4 + e.n * 1.5), 26 + Math.min(30, e.n * 2), '#7a6f62');
      if (e.n >= 3 || e.speed > 400) for (let k = 0; k < 6 + Math.min(14, e.n); k++) { const s = k % 2 ? 1 : -1; part(g, { x: e.x + s * g.rand() * 30, y: e.y - 4, vx: s * (120 + g.rand() * 200 + e.n * 8), vy: -30 - g.rand() * 70, life: 0.8 + g.rand() * 0.7, size: 12 + g.rand() * 12, color: '#8b7d6b', kind: 'dust', drag: 1.5 }); }
    }
    else if (e.type === 'ignite') g.events.push({ type: 'ignite' });
  }
  for (const l of w.lasers) { const a = laserState(l, g.t - dt), b = laserState(l, g.t); if (a !== 2 && b === 2) g.events.push({ type: 'laser' }); }
  // lo que se quema tira brasas y chispas
  for (let i = 0; i < w.burn.length; i++) if (w.burn[i] > 0 && g.rand() < dt * 4) part(g, { x: (i % COLS) * B + g.rand() * B, y: Math.floor(i / COLS) * B + g.rand() * 10, vx: (g.rand() - 0.5) * 60, vy: -60 - g.rand() * 90, life: 0.8 + g.rand() * 0.8, size: 1.5 + g.rand() * 2, color: g.rand() < 0.5 ? '#ffb347' : '#ff6a1a', kind: 'ember', drag: 0.6 });
  // las máquinas: solo la de turno recibe las teclas (o la máquina que juega sola)
  const act = activeMachine(g);
  for (const m of g.ms) {
    const control = !!act && m.i === act.i && (g.phase === 'turn' || g.phase === 'shot');
    const inp = control ? (g.humans[m.team] ? inputs[m.team] : aiInput(g, m, dt)) : noInput();
    stepMachine(g, m, inp, dt, control);
  }
  // las máquinas no se atraviesan
  for (let a = 0; a < g.ms.length; a++) for (let c = a + 1; c < g.ms.length; c++) {
    const A = g.ms[a], C = g.ms[c];
    if (A.dead || C.dead) continue;
    const ba = boxOf(A), bb = boxOf(C);
    if (ba.x1 > bb.x0 && ba.x0 < bb.x1 && ba.y1 > bb.y0 && ba.y0 < bb.y1) {
      const push = (Math.min(ba.x1, bb.x1) - Math.max(ba.x0, bb.x0)) / 2 + 0.5, s = (ba.x0 + ba.x1) < (bb.x0 + bb.x1) ? -1 : 1;
      if (!boxSolid(w, ba.x0 + s * push, ba.y0, ba.x1 + s * push, ba.y1 - 1)) A.x += s * push;
      if (!boxSolid(w, bb.x0 - s * push, bb.y0, bb.x1 - s * push, bb.y1 - 1)) C.x -= s * push;
    }
  }
  // (los que nacen durante el paso, como los disparos del racimo, van a la lista nueva y se suman al final)
  const current = g.projs; g.projs = [];
  const live = current.filter(p => stepProj(g, p, dt));
  g.projs = live.concat(g.projs);
  g.beams = g.beams.filter(bm => stepBeam(g, bm, dt));
  for (const bm of g.booms) bm.t += dt;
  g.booms = g.booms.filter(bm => bm.t < bm.life);
  for (const p of g.parts) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const k = Math.pow(1 / (1 + p.drag), dt * 3); p.vx *= k; p.vy *= k;
    if (p.kind === 'spark' || p.kind === 'ember') p.vy += G * 0.6 * dt;
    if (p.kind === 'flame') p.vy -= 60 * dt;
  }
  g.parts = g.parts.filter(p => p.t < p.life);
  for (const pc of g.pieces) {
    pc.t += dt; pc.vy += G * dt; pc.x += pc.vx * dt; pc.y += pc.vy * dt; pc.rot += pc.vr * dt;
    if (solidPoint(w, pc.x, pc.y)) { pc.y -= pc.vy * dt; pc.vy *= -0.35; pc.vx *= 0.6; pc.vr *= 0.6; }
    if (pc.t < 5 && g.rand() < dt * 6) smoke(g, pc.x, pc.y, 1, 10, '#2b2622');
    if (pc.t < 3 && g.rand() < dt * 5) part(g, { x: pc.x, y: pc.y, vx: 0, vy: -40, life: 0.4, size: 6, color: '#ff7a1a', kind: 'flame', drag: 1 });
  }
  g.shake = Math.max(0, g.shake - real * 22); g.flash = Math.max(0, g.flash - real * 2.2);
  // (corrección 21) seguro: si el escenario lleva más de 3 segundos sacudiéndose sin parar, el sacudón se apaga
  if (!Number.isFinite(g.shake)) g.shake = 0;
  g.shakeT = g.shake > 2 ? (g.shakeT ?? 0) + real : 0;
  if (g.shakeT > 3) g.shake = Math.min(g.shake, 1.5);
}
export function solidCount(w: World) { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] !== M.Empty) n++; return n; }
export { solidAt };
