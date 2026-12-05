// Land of Machines: la partida. Dos máquinas en los extremos del escenario, la vida en porcentaje (arranca en 100%),
// misiles con gravedad (el principal se apunta), un ataque secundario distinto para cada una, retroceso al disparar,
// trampas, fuego y todo lo que se derrumba. También la máquina que juega sola (3 dificultades).
// Pura lógica: el dibujo está en landMachinesArt.ts y los sonidos se disparan con los eventos (`g.events`).
import { MACHINES, bodyBox, rel, type MachineDef, type MachineId, type MissileFx, type MissileStyle, type P } from './landMachinesData';
import {
  B, G, M, MATS, WORLD_H, WORLD_W, SPAWNS, addFirePatch, blastCells, buildStage, damageCell, idx, ignite, inside, laserBeam, laserState,
  solidAt, solidPoint, stepFalling, stepFire, stepFragments, updateSupport, type World, COLS, ROWS,
} from './landMachinesWorld';

export type Difficulty = 0 | 1 | 2;
export const DIFFICULTY_NAMES = ['Fácil', 'Normal', 'Difícil'] as const;
export interface Input { left: boolean; right: boolean; up: boolean; aimUp: boolean; aimDown: boolean; fire: boolean; fire2: boolean; aimTo: number | null }
export const noInput = (): Input => ({ left: false, right: false, up: false, aimUp: false, aimDown: false, fire: false, fire2: false, aimTo: null });

export interface AiState { think: number; goal: number | null; fireWhenAimed: boolean; moveDir: -1 | 0 | 1; moveT: number; upT: number; secT: number; stuck: number; lastX: number }
export interface Machine {
  i: number; id: MachineId; def: MachineDef; box: { w: number; h: number; cx: number };
  x: number; y: number; vx: number; vy: number; face: 1 | -1; aim: number;
  hp: number; hitT: number; fuel: number; ground: boolean;
  cdMain: number; cdSec: number; fireT: number; kick: number; jumpCd: number; spikeCd: number;
  thrusting: boolean; moving: boolean; burning: number; walkT: number;
  salvo: { at: number; k: number }[]; human: boolean; ai: AiState | null; dead: boolean;
  dmgDone: number; shots: number; hits: number; envDmg: number;
}
export type ProjKind = 'missile' | 'shard' | 'bullet' | 'homing' | 'mini' | 'grenade' | 'fireball' | 'bouncer';
export interface Proj {
  id: number; owner: number; kind: ProjKind; x: number; y: number; vx: number; vy: number; t: number; life: number;
  dmg: number; radius: number; blocks: number; style: MissileStyle | 'none'; fx: MissileFx; color: string; glow: string;
  fuse: number; hops: number; ignite: boolean; split: boolean; size: number; trail: number[];
}
export interface Beam { owner: number; t: number; dur: number; dps: number; color: string; glow: string; volt: boolean; x0: number; y0: number; x1: number; y1: number }
export interface Boom { x: number; y: number; r: number; t: number; life: number; color: string; kind: 'fire' | 'volt-yellow' | 'volt-green' | 'shock' | 'energy' | 'small' | 'big' }
export interface Part { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; color: string; kind: 'smoke' | 'spark' | 'flame' | 'ember' | 'bolt' | 'glow' | 'dust'; drag: number; x2?: number; y2?: number }
export interface Piece { x: number; y: number; vx: number; vy: number; rot: number; vr: number; poly: P[]; machine: number; t: number }
export type GameEvent =
  | { type: 'launch'; style: string; owner: number } | { type: 'second'; kind: string; owner: number }
  | { type: 'boom'; size: number; fx: string; x: number } | { type: 'hit'; i: number; dmg: number }
  | { type: 'break'; mat: number } | { type: 'land'; n: number; speed: number } | { type: 'barrel' }
  | { type: 'laser' } | { type: 'ko'; i: number } | { type: 'fight' } | { type: 'bounce' } | { type: 'jump'; i: number }
  | { type: 'ignite' };
export type Phase = 'intro' | 'fight' | 'ko' | 'done';
export interface Game {
  world: World; ms: Machine[]; projs: Proj[]; beams: Beam[]; booms: Boom[]; parts: Part[]; pieces: Piece[];
  t: number; phase: Phase; phaseT: number; winner: number | null; events: GameEvent[]; rand: () => number;
  shake: number; flash: number; difficulty: Difficulty; nextId: number; slow: number;
}

// ------------------------------------------------------------- Constantes
export const THRUST = 1500, MAX_UP = 330, FUEL_USE = 0.4, FUEL_REGEN = 0.55, JUMP_V = 315;
export const AIM_MIN = -10, AIM_MAX = 85, AIM_SPEED = 75;
export const INTRO_T = 2.6, KO_T = 3.6;
export const FIRE_POSE = 0.6;
export const DAMAGE_SCALE = 0.75; // todo el daño a las máquinas (para que las peleas duren) // lo que dura la imagen con el cañón levantado al disparar

export function mulberry(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function newMachine(i: number, id: MachineId, human: boolean): Machine {
  const def = MACHINES[id], [x, y] = SPAWNS[i];
  return {
    i, id, def, box: bodyBox(def), x, y, vx: 0, vy: 0, face: i === 0 ? 1 : -1, aim: 22, hp: 100, hitT: 0, fuel: 1, ground: false,
    cdMain: 0.8, cdSec: 2.5, fireT: 0, kick: 0, jumpCd: 0, spikeCd: 0, thrusting: false, moving: false, burning: 0, walkT: 0,
    salvo: [], human, ai: human ? null : { think: 0.8, goal: null, fireWhenAimed: false, moveDir: 0, moveT: 0, upT: 0, secT: 0, stuck: 0, lastX: x }, dead: false,
    dmgDone: 0, shots: 0, hits: 0, envDmg: 0,
  };
}
export function newGame(p: [MachineId, MachineId], humans: [boolean, boolean], difficulty: Difficulty, seed = Date.now()): Game {
  const rand = mulberry(seed);
  return {
    world: buildStage(rand), ms: [newMachine(0, p[0], humans[0]), newMachine(1, p[1], humans[1])], projs: [], beams: [], booms: [], parts: [], pieces: [],
    t: 0, phase: 'intro', phaseT: 0, winner: null, events: [], rand, shake: 0, flash: 0, difficulty, nextId: 1, slow: 1,
  };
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
export const aimDir = (m: Machine, deg = m.aim): P => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * m.face, -Math.sin(a)]; };

function boxHit(m: Machine, x: number, y: number, pad = 0) { const b = boxOf(m); return x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad; }
function boxDist(m: Machine, x: number, y: number) { const b = boxOf(m); const dx = Math.max(b.x0 - x, 0, x - b.x1), dy = Math.max(b.y0 - y, 0, y - b.y1); return Math.hypot(dx, dy); }
function boxSolid(w: World, x0: number, y0: number, x1: number, y1: number) {
  const c0 = Math.floor(x0 / B), c1 = Math.floor((x1 - 0.01) / B), r0 = Math.floor(y0 / B), r1 = Math.floor((y1 - 0.01) / B);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { if (cy >= ROWS) return true; if (cy < 0 || cx < 0 || cx >= COLS) continue; if (MATS[w.mat[idx(cx, cy)]].solid) return true; }
  return false;
}

// ------------------------------------------------------------- Efectos
function part(g: Game, p: Omit<Part, 't'>) { if (g.parts.length > 900) g.parts.splice(0, 120); g.parts.push({ ...p, t: 0 }); }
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
  if (m.dead || g.phase !== 'fight' || amount <= 0) return;
  const real = amount * m.def.armor * DAMAGE_SCALE;
  m.hp = Math.max(0, m.hp - real); m.hitT = 1;
  if (from !== m.i && from >= 0) { g.ms[from].dmgDone += real; } else if (from < 0) m.envDmg += real;
  g.events.push({ type: 'hit', i: m.i, dmg: real });
  if (m.hp <= 0) kill(g, m);
}
function kill(g: Game, m: Machine) {
  m.dead = true; g.phase = 'ko'; g.phaseT = 0; g.winner = 1 - m.i; g.slow = 0.35;
  const [cx, cy] = centerOf(m);
  g.events.push({ type: 'ko', i: m.i });
  explode(g, cx, cy, 120, 0, 3, -1, 'fire', true);
  // la máquina se parte en pedazos que vuelan (polígonos sobre su imagen)
  const [w, h] = m.def.size[poseOf(m)];
  const cols = 4, rows = 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const jit = (v: number, s: number) => v + (g.rand() - 0.5) * s;
    const x0 = (c / cols) * w, x1 = ((c + 1) / cols) * w, y0 = (r / rows) * h, y1 = ((r + 1) / rows) * h;
    const poly: P[] = [[jit(x0, 20), jit(y0, 16)], [jit((x0 + x1) / 2, 30), jit(y0, 10)], [jit(x1, 20), jit(y0, 16)], [jit(x1, 14), jit((y0 + y1) / 2, 24)], [jit(x1, 20), jit(y1, 16)], [jit(x0, 20), jit(y1, 16)]];
    const a = -Math.PI / 2 + (g.rand() - 0.5) * 2.4, v = 260 + g.rand() * 420;
    g.pieces.push({ x: m.x, y: m.y, vx: Math.cos(a) * v + m.vx, vy: Math.sin(a) * v, rot: 0, vr: (g.rand() - 0.5) * 9, poly, machine: m.i, t: 0 });
  }
}
// Una explosión: rompe bloques y daña a las máquinas del radio (a la que disparó, a la mitad).
export function explode(g: Game, x: number, y: number, radius: number, dmg: number, blocks: number, owner: number, fx: MissileFx | 'energy' | 'small', big = false) {
  const fire = fx === 'fire';
  blastCells(g.world, x, y, radius * 1.05, blocks * 1.3, fire);
  for (const m of g.ms) {
    if (m.dead) continue;
    const d = boxDist(m, x, y);
    if (d > radius) continue;
    const k = 1 - (d / radius) * 0.7;
    if (dmg > 0) { hurt(g, m, dmg * k * (m.i === owner ? 0.5 : 1), owner); if (owner >= 0 && m.i !== owner) g.ms[owner].hits++; }
    const [cx] = centerOf(m), dir = Math.sign(cx - x) || 1;
    m.vx += dir * 380 * k * (radius / 50); m.vy -= 260 * k * (radius / 50); m.ground = false;
  }
  const color = fx === 'volt-yellow' ? '#fde047' : fx === 'volt-green' || fx === 'shock-green' ? '#4ade80' : fx === 'cluster' ? '#c084fc' : fx === 'energy' ? '#f87171' : '#ff9a2e';
  g.booms.push({ x, y, r: radius * 1.15, t: 0, life: big ? 1.1 : 0.7, color, kind: big ? 'big' : fx === 'volt-yellow' ? 'volt-yellow' : fx === 'volt-green' ? 'volt-green' : fx === 'shock-green' ? 'shock' : fx === 'energy' ? 'energy' : fx === 'small' ? 'small' : 'fire' });
  smoke(g, x, y, Math.round(4 + radius / 10), radius * 0.45);
  sparks(g, x, y, Math.round(6 + radius / 6), '#ffd27a', 250 + radius * 4);
  if (fx === 'volt-yellow' || fx === 'volt-green') {
    bolts(g, x, y, radius * 1.4, fx === 'volt-yellow' ? '#fff48a' : '#a3ff8f', 9);
    for (const m of g.ms) if (!m.dead && boxDist(m, x, y) < radius * 1.35) hurt(g, m, dmg * 0.25 * (m.i === owner ? 0.5 : 1), owner);
  }
  if (fx === 'shock-green') {
    blastCells(g.world, x, y, radius * 1.9, blocks * 0.35);
    for (const m of g.ms) if (!m.dead) { const d = boxDist(m, x, y); if (d < radius * 2.2) { const k = 1 - d / (radius * 2.2), [cx] = centerOf(m); m.vx += Math.sign(cx - x || 1) * 420 * k; m.vy -= 200 * k; hurt(g, m, dmg * 0.2 * k * (m.i === owner ? 0.5 : 1), owner); } }
  }
  if (fire) for (let k = 0; k < 4; k++) addFirePatch(g.world, x + (g.rand() - 0.5) * radius * 1.6, y - 10, 5 + g.rand() * 4);
  g.shake = Math.min(18, g.shake + radius / 7 + (big ? 10 : 0));
  if (big) g.flash = 0.8;
  g.events.push({ type: 'boom', size: radius, fx, x });
}

// ------------------------------------------------------------- Disparos
function proj(g: Game, p: Partial<Proj> & Pick<Proj, 'owner' | 'kind' | 'x' | 'y' | 'vx' | 'vy'>): Proj {
  const q: Proj = { id: g.nextId++, t: 0, life: 8, dmg: 0, radius: 30, blocks: 1, style: 'none', fx: 'none', color: '#fff', glow: '#fff', fuse: 0, hops: 0, ignite: false, split: false, size: 5, trail: [], ...p };
  g.projs.push(q); return q;
}
// Velocidad para llegar al punto (tx, ty) en un tiempo T con la gravedad (escala gs).
function ballistic(x: number, y: number, tx: number, ty: number, T: number, gs = 1): P { return [(tx - x) / T, (ty - y - 0.5 * G * gs * T * T) / T]; }

function launchMain(g: Game, m: Machine, k: number) {
  const w = m.def.main, [mx, my] = muzzleOf(m), [dx, dy] = aimDir(m), v = w.speed * (1 + k * w.step);
  const [c, glow] = styleColors(w.style);
  proj(g, { owner: m.i, kind: 'missile', x: mx, y: my, vx: dx * v, vy: dy * v, dmg: w.dmg, radius: w.radius, blocks: w.blocks, style: w.style, fx: w.fx, color: c, glow, size: w.style === 'small' || w.style === 'violet' ? 4 : w.style === 'heavy' || w.style === 'fire' || w.style === 'gold' ? 7 : 6, split: w.fx === 'cluster' });
  m.vx -= m.face * w.recoil * (k === 0 ? 1 : 0.4); m.kick = 1; m.fireT = FIRE_POSE; m.shots++;
  smoke(g, mx, my, 3, 10, '#7c7570'); sparks(g, mx, my, 5, glow, 160);
  g.booms.push({ x: mx, y: my, r: 16, t: 0, life: 0.18, color: glow, kind: 'small' });
  g.events.push({ type: 'launch', style: w.style, owner: m.i });
}
export function fireMain(g: Game, m: Machine) {
  if (m.cdMain > 0 || m.dead || g.phase !== 'fight') return false;
  const w = m.def.main;
  m.cdMain = w.cooldown;
  for (let k = 0; k < w.n; k++) m.salvo.push({ at: g.t + k * w.interval, k });
  return true;
}
const opponent = (g: Game, m: Machine) => g.ms[1 - m.i];
export function fireSecond(g: Game, m: Machine) {
  if (m.cdSec > 0 || m.dead || g.phase !== 'fight') return false;
  const s = m.def.second, foe = opponent(g, m), [tx, ty] = centerOf(foe), [sx, sy] = secPoint(m);
  m.cdSec = s.cooldown;
  g.events.push({ type: 'second', kind: s.kind + (s.volt ? '-volt' : '') + (s.ignite ? '-fire' : ''), owner: m.i });
  if (s.kind === 'back') {
    for (let k = 0; k < s.n; k++) {
      const T = 1.05 + k * 0.06 + g.rand() * 0.15, ox = (g.rand() - 0.5) * 120;
      const [vx, vy] = ballistic(sx, sy, tx + ox, ty, T);
      proj(g, { owner: m.i, kind: 'bullet', x: sx - m.face * 4 + (g.rand() - 0.5) * 10, y: sy, vx, vy, dmg: s.dmg, radius: s.radius, blocks: 0.55, color: s.color, glow: s.glow, size: 3.5, t: -k * 0.07, life: 6 });
    }
  } else if (s.kind === 'grenade') {
    for (let k = 0; k < s.n; k++) {
      const T = (s.far ? 1.5 : 1.05) + g.rand() * 0.45, ox = (g.rand() - 0.5) * (s.far ? 190 : 150);
      const [vx, vy] = ballistic(sx, sy, tx + ox, ty + 10, T);
      proj(g, { owner: m.i, kind: 'grenade', x: sx, y: sy, vx: vx * (0.92 + g.rand() * 0.16), vy, dmg: s.dmg, radius: s.radius, blocks: 1.3, color: s.color, glow: s.glow, size: 6, fuse: (s.fuse ?? 5) + k * 0.12, life: 30, t: -k * 0.09 });
    }
  } else if (s.kind === 'homing') {
    for (let k = 0; k < s.n; k++) proj(g, { owner: m.i, kind: 'homing', x: sx, y: sy, vx: -m.face * (60 + k * 30), vy: -320 - k * 20, dmg: s.dmg, radius: s.radius, blocks: 0.8, color: s.color, glow: s.glow, size: 6, life: 5.5, t: -k * 0.12 });
  } else if (s.kind === 'mini') {
    for (let k = 0; k < s.n; k++) { const a = (-70 + k * 6) * Math.PI / 180; proj(g, { owner: m.i, kind: 'mini', x: sx, y: sy, vx: Math.cos(a) * 420 * m.face, vy: Math.sin(a) * 420, dmg: s.dmg, radius: s.radius, blocks: 0.9, color: s.color, glow: s.glow, size: 3.5, life: 5, t: -k * 0.11 }); }
  } else if (s.kind === 'fireball') {
    let [dx, dy] = aimDir(m);
    if (s.aimed) { const d = Math.hypot(tx - sx, ty - sy) || 1; dx = (tx - sx) / d; dy = (ty - sy) / d; }
    proj(g, { owner: m.i, kind: 'fireball', x: sx, y: sy, vx: dx * 640, vy: dy * 640, dmg: s.dmg, radius: s.radius, blocks: 2.6, color: s.color, glow: s.glow, size: 16, ignite: !!s.ignite, life: 4, fx: 'fire' });
    m.vx -= m.face * 90;
  } else if (s.kind === 'bouncer') {
    proj(g, { owner: m.i, kind: 'bouncer', x: sx, y: sy, vx: m.face * 260, vy: -620, dmg: s.dmg, radius: s.radius, blocks: 1.4, color: s.color, glow: s.glow, size: 11, life: 7 });
  } else if (s.kind === 'beam') {
    g.beams.push({ owner: m.i, t: 0, dur: 0.95, dps: s.dmg, color: s.color, glow: s.glow, volt: !!s.volt, x0: sx, y0: sy, x1: sx, y1: sy });
  }
  m.fireT = Math.max(m.fireT, 0.25);
  return true;
}

// ------------------------------------------------------------- Proyectiles
function hitMachine(g: Game, p: Proj) {
  for (const m of g.ms) if (!m.dead && (m.i !== p.owner || p.t > 0.35) && boxHit(m, p.x, p.y, p.size * 0.6)) return m;
  return null;
}
function detonate(g: Game, p: Proj, direct: Machine | null) {
  const fx: MissileFx | 'energy' | 'small' = p.kind === 'bouncer' ? 'energy' : p.kind === 'fireball' ? 'fire' : p.kind === 'missile' ? p.fx : 'small';
  if (direct) hurt(g, direct, p.dmg * 0.25, p.owner);
  explode(g, p.x, p.y, p.radius, p.dmg, p.blocks, p.owner, fx === 'cluster' ? 'none' : fx);
  if (p.ignite || p.kind === 'fireball') { for (let k = 0; k < 5; k++) addFirePatch(g.world, p.x + (g.rand() - 0.5) * 110, p.y - 10, 6 + g.rand() * 4); blastCells(g.world, p.x, p.y, p.radius, 0.01, true); }
}
function stepProj(g: Game, p: Proj, dt: number) {
  p.t += dt;
  if (p.t < 0) { // todavía no salió (los de una ráfaga salen de a uno): sigue a la máquina
    const m = g.ms[p.owner], [sx, sy] = secPoint(m); p.x = sx; p.y = sy; return true;
  }
  if (p.t > p.life) { if (p.kind === 'grenade' || p.kind === 'bouncer' || p.kind === 'homing' || p.kind === 'mini') detonate(g, p, null); return false; }
  const w = g.world;
  if (p.kind === 'homing' || p.kind === 'mini') {
    const foe = g.ms[1 - p.owner], [tx, ty] = centerOf(foe);
    const sp = Math.hypot(p.vx, p.vy), want = Math.atan2(ty - p.y, tx - p.x), cur = Math.atan2(p.vy, p.vx);
    let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    const turn = (p.kind === 'homing' ? 3.4 : 2.6) * (p.t > 0.3 ? 1 : 0.2) * dt;
    const na = cur + Math.max(-turn, Math.min(turn, d)), nsp = Math.min(p.kind === 'homing' ? 470 : 560, sp + 380 * dt);
    p.vx = Math.cos(na) * nsp; p.vy = Math.sin(na) * nsp;
  } else if (p.kind === 'fireball') { /* derecho, sin gravedad */ }
  else if (p.kind === 'bouncer') p.vy += G * 2 * dt;
  else p.vy += G * dt;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  // estela
  if (p.kind !== 'grenade') { p.trail.push(p.x, p.y); if (p.trail.length > (p.kind === 'missile' ? 28 : 16)) p.trail.splice(0, 2); }
  if (p.kind === 'missile' || p.kind === 'mini') { if (g.rand() < 0.7) part(g, { x: p.x, y: p.y, vx: (g.rand() - 0.5) * 20, vy: (g.rand() - 0.5) * 20, life: 0.7 + g.rand() * 0.6, size: p.size * 1.6, color: '#8a837d', kind: 'smoke', drag: 1 }); }
  if (p.kind === 'fireball' || p.style === 'fire' || p.style === 'red-aura') part(g, { x: p.x, y: p.y, vx: (g.rand() - 0.5) * 60, vy: (g.rand() - 0.5) * 60 - 20, life: 0.35 + g.rand() * 0.3, size: p.size * (p.kind === 'fireball' ? 1.1 : 1.5), color: p.kind === 'fireball' ? '#ff7a1a' : p.glow, kind: 'flame', drag: 1.5 });
  if ((p.style === 'green-volt' || p.style === 'cyan-violet' || p.style === 'gold') && g.rand() < 0.5) bolts(g, p.x, p.y, 16, p.style === 'gold' ? '#fff48a' : p.style === 'green-volt' ? '#a3ff8f' : '#d8b4fe', 1);
  // racimo: explota en el aire al bajar y llueven disparos violetas
  if (p.split && p.vy > 40 && p.t > 0.3 && ((Math.abs(centerOf(g.ms[1 - p.owner])[0] - p.x) < 170 && centerOf(g.ms[1 - p.owner])[1] - p.y > 90) || p.vy > 620)) {
    g.booms.push({ x: p.x, y: p.y, r: 30, t: 0, life: 0.4, color: '#c084fc', kind: 'small' });
    for (let k = 0; k < 6; k++) proj(g, { owner: p.owner, kind: 'shard', x: p.x, y: p.y, vx: p.vx * 0.55 + (g.rand() - 0.5) * 180, vy: p.vy * 0.7 + g.rand() * 60, dmg: 1.5, radius: 22, blocks: 0.6, color: '#f0abfc', glow: '#a855f7', size: 3, life: 5 });
    g.events.push({ type: 'boom', size: 18, fx: 'cluster', x: p.x });
    return false;
  }
  const hm = hitMachine(g, { ...p, x: nx, y: ny });
  if (p.kind === 'grenade') {
    p.fuse -= dt;
    if (hm && Math.hypot(p.vx, p.vy) > 200) { p.vx *= -0.3; }
    if (solidPoint(w, nx, ny + p.size)) {
      if (!solidPoint(w, p.x, ny + p.size)) { p.vx *= 0.97; p.vy = -p.vy * 0.42; if (Math.abs(p.vy) > 60) g.events.push({ type: 'bounce' }); if (Math.abs(p.vy) < 40) { p.vy = 0; p.vx *= 0.9; } }
      else p.vx = -p.vx * 0.45;
    } else { p.x = nx; p.y = ny; }
    if (solidPoint(w, p.x, p.y + p.size + 1) && p.vy === 0) p.vx *= Math.pow(0.25, dt);
    if (p.fuse <= 0) { detonate(g, p, null); return false; }
    return p.x > -40 && p.x < WORLD_W + 40;
  }
  if (p.kind === 'bouncer') {
    if (hm) { p.x = nx; p.y = ny; detonate(g, p, hm); return false; }
    if (solidPoint(w, nx, ny + p.size)) {
      if (!solidPoint(w, p.x, ny + p.size)) {
        p.hops++;
        if (p.hops > 7) { detonate(g, p, null); return false; }
        const foe = g.ms[1 - p.owner], [tx] = centerOf(foe);
        p.vx = Math.max(-430, Math.min(430, (tx - p.x) / 0.62)); p.vy = -620; g.events.push({ type: 'bounce' });
        sparks(g, p.x, p.y + p.size, 6, p.glow, 160); damageCell(w, Math.floor(p.x / B), Math.floor((p.y + p.size + 2) / B), 0.3);
      } else { p.vx = -p.vx * 0.6; p.vy = Math.min(p.vy, -680); }
      return true;
    }
    p.x = nx; p.y = ny; return p.x > -60 && p.x < WORLD_W + 60;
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
  return p.x > -200 && p.x < WORLD_W + 200 && p.y < WORLD_H + 50;
}
function stepBeam(g: Game, b: Beam, dt: number) {
  b.t += dt;
  const m = g.ms[b.owner];
  if (m.dead) return false;
  const [sx, sy] = secPoint(m), [dx, dy] = aimDir(m);
  b.x0 = sx; b.y0 = sy;
  let x = sx, y = sy, hitM: Machine | null = null;
  for (let s = 0; s < 160; s++) {
    x += dx * 6; y += dy * 6;
    if (x < 0 || x > WORLD_W || y < -100) break;
    const hm = g.ms.find(o => o.i !== m.i && !o.dead && boxHit(o, x, y));
    if (hm) { hitM = hm; break; }
    if (solidPoint(g.world, x, y)) { damageCell(g.world, Math.floor(x / B), Math.floor(y / B), 2.4 * dt, 160, 0.6); ignite(g.world, Math.floor(x / B), Math.floor(y / B)); break; }
  }
  b.x1 = x; b.y1 = y;
  if (hitM) hurt(g, hitM, b.dps * dt, m.i);
  if (g.rand() < 0.6) sparks(g, x, y, 2, b.glow, 200);
  return b.t < b.dur;
}

// ------------------------------------------------------------- Movimiento de las máquinas
function stepMachine(g: Game, m: Machine, inp: Input, dt: number) {
  const d = m.def, w = g.world;
  m.hitT = Math.max(0, m.hitT - dt); m.fireT = Math.max(0, m.fireT - dt); m.kick = Math.max(0, m.kick - dt * 5);
  m.cdMain = Math.max(0, m.cdMain - dt); m.cdSec = Math.max(0, m.cdSec - dt); m.jumpCd = Math.max(0, m.jumpCd - dt); m.spikeCd = Math.max(0, m.spikeCd - dt);
  m.burning = Math.max(0, m.burning - dt);
  if (m.dead) return;
  const fight = g.phase === 'fight';
  // mira
  if (fight) {
    if (inp.aimTo !== null) { const diff = inp.aimTo - m.aim; m.aim += Math.max(-AIM_SPEED * 2 * dt, Math.min(AIM_SPEED * 2 * dt, diff)); }
    if (inp.aimUp) m.aim += AIM_SPEED * dt;
    if (inp.aimDown) m.aim -= AIM_SPEED * dt;
    m.aim = Math.max(AIM_MIN, Math.min(AIM_MAX, m.aim));
  }
  // ráfagas pendientes
  for (let k = m.salvo.length - 1; k >= 0; k--) if (g.t >= m.salvo[k].at) { launchMain(g, m, m.salvo[k].k); m.salvo.splice(k, 1); }
  // disparos
  if (fight && inp.fire) fireMain(g, m);
  if (fight && inp.fire2) fireSecond(g, m);
  // moverse
  const dir = fight ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
  m.moving = dir !== 0;
  if (dir) m.face = dir as 1 | -1;
  const flying = d.mobility !== 'wheels';
  const accel = m.ground ? 1100 : flying ? 650 : 260;
  const target = dir * d.speed * (m.ground || flying ? 1 : 0.75);
  if (dir || m.ground) m.vx += Math.max(-accel * dt, Math.min(accel * dt, target - m.vx));
  else m.vx *= Math.pow(0.6, dt);
  if (m.ground && !dir) m.vx *= Math.pow(0.002, dt);
  m.thrusting = false;
  let gs = 1;
  if (d.mobility === 'hover') {
    gs = 0.45;
    // flota un poco sobre lo que tenga abajo
    const b = boxOf(m); let under = 0;
    for (; under < 60 && !boxSolid(w, b.x0 + 4, m.y + under, b.x1 - 4, m.y + under + 2); under += 2);
    if (under < 22 && !inp.up) m.vy -= (22 - under) * 40 * dt + m.vy * 4 * dt;
    if (fight && inp.up && m.fuel > 0) { m.vy -= THRUST * 0.75 * dt; m.fuel = Math.max(0, m.fuel - FUEL_USE * 0.6 * dt); m.thrusting = true; }
    else m.fuel = Math.min(1, m.fuel + FUEL_REGEN * 0.8 * dt);
  } else if (flying) {
    if (fight && inp.up && m.fuel > 0) { m.vy -= THRUST * dt; m.fuel = Math.max(0, m.fuel - FUEL_USE * dt); m.thrusting = true; }
    else m.fuel = Math.min(1, m.fuel + (m.ground ? FUEL_REGEN : 0.08) * dt);
  } else if (fight && inp.up && m.ground && m.jumpCd <= 0) { m.vy = -JUMP_V; m.jumpCd = 0.45; m.ground = false; g.events.push({ type: 'jump', i: m.i }); smoke(g, m.x, m.y, 4, 16, '#8b7d6b'); }
  m.vy = Math.max(-MAX_UP, Math.min(900, m.vy + G * gs * dt));
  // choques con la grilla (primero en x, después en y)
  const bw = m.box.w, bh = m.box.h, cxo = m.face * m.box.cx;
  let nx = m.x + m.vx * dt;
  nx = Math.max(bw / 2 - cxo + 2, Math.min(WORLD_W - bw / 2 - cxo - 2, nx));
  if (boxSolid(w, nx + cxo - bw / 2, m.y - bh, nx + cxo + bw / 2, m.y - 1)) {
    // un escalón chico (un cuarto de bloque) se sube solo
    if (m.ground && !boxSolid(w, nx + cxo - bw / 2, m.y - bh - 11, nx + cxo + bw / 2, m.y - 12)) { m.y -= 11; m.x = nx; }
    else m.vx = 0;
  } else m.x = nx;
  const ny = m.y + m.vy * dt;
  const x0 = m.x + cxo - bw / 2, x1 = m.x + cxo + bw / 2;
  if (m.vy >= 0) {
    if (boxSolid(w, x0 + 2, ny - 2, x1 - 2, ny)) {
      const land = Math.floor(ny / B) * B;
      if (!m.ground && m.vy > 260) { g.events.push({ type: 'land', n: 1, speed: m.vy * 0.4 }); smoke(g, m.x, land, 5, 18, '#8b7d6b'); }
      m.y = Math.min(ny, land); m.vy = 0; m.ground = true;
    } else { m.y = ny; m.ground = false; }
  } else {
    if (boxSolid(w, x0 + 2, ny - bh, x1 - 2, ny - bh + 2) || ny - bh < 0) { m.vy = 0; } else m.y = ny;
    m.ground = false;
  }
  if (m.ground) m.walkT += Math.abs(m.vx) * dt;
  // propulsor: chispas y llamas (las dibuja el arte, acá solo partículas)
  if (m.thrusting && g.rand() < 0.9) for (const t of d.thrusters) { const [tx, ty] = worldPoint(m, 0, t); part(g, { x: tx, y: ty, vx: (g.rand() - 0.5) * 40, vy: 160 + g.rand() * 120, life: 0.3, size: 7, color: auraColor(d.aura), kind: 'flame', drag: 2 }); }
  // trampas y fuego
  const b = boxOf(m);
  // pinches: tocar el bloque (parado arriba o de costado)
  if (m.spikeCd <= 0) {
    const c0 = Math.floor((b.x0 - 2) / B), c1 = Math.floor((b.x1 + 2) / B), r0 = Math.floor(b.y0 / B), r1 = Math.floor((b.y1 + 3) / B);
    outer: for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) if (inside(cx, cy) && w.mat[idx(cx, cy)] === M.Spikes) {
      hurt(g, m, 6, -1); m.vy = -360; m.ground = false; m.spikeCd = 0.8; sparks(g, m.x, b.y1, 8, '#e5e7eb', 200); break outer;
    }
  }
  // fuego: bloques prendidos o fuego en el piso
  let inFire = false;
  for (const p of w.patches) if (Math.abs(p.x - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) / 2 + 14 && Math.abs(p.y - b.y1) < 16) inFire = true;
  if (!inFire) { const c0 = Math.floor(b.x0 / B), c1 = Math.floor(b.x1 / B), r0 = Math.floor(b.y0 / B), r1 = Math.floor((b.y1 + 3) / B); for (let cy = r0; cy <= r1 && !inFire; cy++) for (let cx = c0; cx <= c1; cx++) if (inside(cx, cy) && w.burn[idx(cx, cy)] > 0) { inFire = true; break; } }
  if (inFire) { hurt(g, m, 4 * dt, -1); m.burning = 0.6; }
  // láseres
  for (const l of w.lasers) {
    if (laserState(l, g.t) !== 2) continue;
    const r = laserBeam(w, l), lx0 = Math.min(r.x0, r.x1) - 3, lx1 = Math.max(r.x0, r.x1) + 3, ly0 = Math.min(r.y0, r.y1) - 3, ly1 = Math.max(r.y0, r.y1) + 3;
    if (b.x1 > lx0 && b.x0 < lx1 && b.y1 > ly0 && b.y0 < ly1) { hurt(g, m, 15 * dt, -1); m.burning = 0.4; if (g.rand() < 0.4) sparks(g, l.dir === 2 ? r.x0 : l.dir === 0 ? b.x1 : b.x0, l.dir === 2 ? b.y0 : r.y0, 2, '#ff4d6d', 160); }
  }
  // humo y chispas cuando está muy dañada
  if (m.hp < 35 && g.rand() < dt * (m.hp < 15 ? 14 : 6)) smoke(g, (b.x0 + b.x1) / 2 + (g.rand() - 0.5) * m.box.w * 0.5, b.y0 + 10, 1, 16, m.hp < 15 ? '#1f1b18' : '#4b4540');
  if (m.hp < 15 && g.rand() < dt * 5) sparks(g, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 3, '#ffd27a', 200);
}
export function auraColor(a: string) {
  return a === 'yellow' ? '#fde047' : a === 'cyan' ? '#67e8f9' : a === 'skyblue' ? '#7dd3fc' : a === 'green' ? '#4ade80' : a === 'violet' ? '#c084fc' : '#ff8a1f';
}

// ------------------------------------------------------------- La máquina que juega sola
const AI_ERR = [7.5, 3.6, 1.6], AI_THINK = [0.6, 0.4, 0.25], AI_SEC = [0.35, 0.6, 0.85];
// Simula el misil principal con un ángulo: devuelve qué tan cerca pasa del rival (0 = le pega).
export function shotScore(g: Game, m: Machine, deg: number, foe: Machine): number {
  const w = m.def.main, [mx, my] = muzzleOf(m), [dx, dy] = aimDir(m, deg);
  let x = mx, y = my, vy = dy * w.speed, best = Infinity;
  const vx = dx * w.speed;
  const dt = 1 / 30;
  for (let s = 0; s < 150; s++) {
    vy += G * dt; x += vx * dt; y += vy * dt;
    const d = boxDist(foe, x, y);
    if (d < best) best = d;
    if (d <= 0) return 0;
    if (x < -50 || x > WORLD_W + 50 || y > WORLD_H) break;
    if (solidPoint(g.world, x, y)) { best = Math.min(best, Math.max(0, d - w.radius * 0.8) + 1); break; }
  }
  return best;
}
export function bestAngle(g: Game, m: Machine, foe: Machine): { deg: number; score: number } {
  let best = { deg: m.aim, score: Infinity };
  for (let a = AIM_MIN; a <= AIM_MAX; a += 2.5) { const s = shotScore(g, m, a, foe); if (s < best.score) best = { deg: a, score: s }; }
  return best;
}
function lineClear(g: Game, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10);
  for (let k = 1; k < n; k++) if (solidPoint(g.world, x0 + (x1 - x0) * (k / n), y0 + (y1 - y0) * (k / n))) return false;
  return true;
}
// ¿Es peligroso estar con el centro en x? (láseres que avisan o disparan, pinches abajo, fuego)
export function dangerAt(g: Game, m: Machine, x: number): boolean {
  const w = g.world, half = m.box.w / 2, y1 = m.y, y0 = m.y - m.box.h;
  for (const l of w.lasers) {
    const st = laserState(l, g.t + 0.6);
    if (st === 0 && laserState(l, g.t) === 0) continue;
    const r = laserBeam(w, l);
    if (x + half > Math.min(r.x0, r.x1) - 6 && x - half < Math.max(r.x0, r.x1) + 6 && y1 > Math.min(r.y0, r.y1) - 6 && y0 < Math.max(r.y0, r.y1) + 6) return true;
  }
  if (m.ground || m.def.mobility === 'wheels') {
    for (let cy = Math.floor(y1 / B); cy <= Math.floor(y1 / B) + 2; cy++) for (let cx = Math.floor((x - half) / B); cx <= Math.floor((x + half) / B); cx++) {
      if (!inside(cx, cy)) continue;
      const mm = w.mat[idx(cx, cy)];
      if (mm === M.Spikes) return true;
      if (MATS[mm].solid) break;
    }
  }
  for (const p of w.patches) if (Math.abs(p.x - x) < half + 16 && Math.abs(p.y - y1) < 30) return true;
  return false;
}
export function aiInput(g: Game, m: Machine, dt: number): Input {
  const inp = noInput(), ai = m.ai!, foe = opponent(g, m), diff = g.difficulty;
  if (g.phase !== 'fight' || m.dead || foe.dead) return inp;
  ai.think -= dt; ai.moveT -= dt; ai.upT -= dt; ai.secT -= dt;
  const [fx, fy] = centerOf(foe), [cx] = centerOf(m);
  if (ai.think <= 0) {
    ai.think = AI_THINK[diff] * (0.7 + g.rand() * 0.6);
    // mirar al rival
    const want = fx > cx ? 1 : -1;
    if (m.face !== want && ai.moveT <= 0) { ai.moveDir = want; ai.moveT = 0.12; }
    const shot = bestAngle(g, m, foe);
    if (shot.score < 26 && m.face === want) { ai.goal = Math.max(AIM_MIN, Math.min(AIM_MAX, shot.deg + (g.rand() - 0.5) * 2 * AI_ERR[diff])); ai.fireWhenAimed = m.cdMain <= 0.3; }
    else {
      ai.goal = null;
      // no hay tiro: se mueve (hacia el rival si está lejos, y sube si puede volar)
      if (ai.moveT <= 0) {
        const dist = Math.abs(fx - cx), range = (m.def.main.speed ** 2) / G * 0.85;
        ai.moveDir = dist > range ? want : (g.rand() < 0.5 ? -want : want) as -1 | 1;
        ai.moveT = 0.6 + g.rand() * 0.9;
        if (m.def.mobility !== 'wheels' && g.rand() < 0.55) ai.upT = 0.4 + g.rand() * 0.6;
      }
    }
    // ataque secundario
    if (m.cdSec <= 0 && ai.secT <= 0 && g.rand() < AI_SEC[diff]) {
      const s = m.def.second, [sx, sy] = secPoint(m), dist = Math.hypot(fx - sx, fy - sy);
      let ok = dist < 1500;
      if (s.kind === 'beam' || (s.kind === 'fireball' && !s.aimed)) {
        ok = dist < 900 && lineClear(g, sx, sy, fx, fy) && m.face === want;
        if (ok) { const a = Math.atan2(-(fy - sy), Math.abs(fx - sx)) * 180 / Math.PI; ai.goal = Math.max(AIM_MIN, Math.min(AIM_MAX, a)); }
      }
      if (s.kind === 'fireball' && s.aimed) ok = dist < 1000 && lineClear(g, sx, sy, fx, fy);
      if (ok) { inp.fire2 = s.kind !== 'beam' && !(s.kind === 'fireball' && !s.aimed) ? true : Math.abs(m.aim - (ai.goal ?? m.aim)) < 4; ai.secT = 1.2; }
    }
  }
  // peligros: si está (o va a estar) en el fuego, un láser o arriba de los pinches, se va a un lugar seguro
  const here = centerOf(m)[0];
  if (m.burning > 0 || dangerAt(g, m, here)) {
    const safe = ([-1, 1] as const).map(s => { for (let k = 1; k <= 8; k++) if (!dangerAt(g, m, here + s * k * 24)) return { s, k }; return { s, k: 99 }; }).sort((p, q) => p.k - q.k)[0];
    if (ai.moveT <= 0.15 || ai.moveDir !== safe.s) { ai.moveDir = safe.s; ai.moveT = 0.35; }
    if (m.def.mobility !== 'wheels' && (safe.k > 4 || m.burning > 0)) ai.upT = 0.35;
  } else if (ai.moveT > 0 && ai.moveDir !== 0 && dangerAt(g, m, here + ai.moveDir * 40)) {
    // no camina hacia el peligro: si vuela, pasa por arriba; si no, se queda
    if (m.def.mobility !== 'wheels' && m.fuel > 0.5) ai.upT = 0.45; else ai.moveT = 0;
  }
  // trabado contra una pared
  if (Math.abs(m.x - ai.lastX) < 0.5 && ai.moveDir !== 0 && ai.moveT > 0) ai.stuck += dt; else ai.stuck = 0;
  ai.lastX = m.x;
  if (ai.stuck > 0.25) { ai.upT = 0.5; ai.stuck = 0; }
  if (ai.moveT > 0) { inp.left = ai.moveDir < 0; inp.right = ai.moveDir > 0; }
  if (ai.upT > 0 || (m.def.mobility !== 'wheels' && !m.ground && m.vy > 120 && m.fuel > 0.3 && g.rand() < 0.5)) inp.up = true;
  if (ai.goal !== null) {
    if (Math.abs(ai.goal - m.aim) > 1) { inp.aimUp = ai.goal > m.aim; inp.aimDown = ai.goal < m.aim; }
    else if (ai.fireWhenAimed && m.cdMain <= 0 && !ai.moveT) { inp.fire = true; ai.fireWhenAimed = false; }
    if (Math.abs(ai.goal - m.aim) <= 1.5 && ai.fireWhenAimed && m.cdMain <= 0 && ai.moveT <= 0) { inp.fire = true; ai.fireWhenAimed = false; }
    if (m.def.second.kind === 'beam' && m.cdSec <= 0 && ai.secT > 0.9 && Math.abs(ai.goal - m.aim) < 4) inp.fire2 = true;
  }
  return inp;
}

// ------------------------------------------------------------- Un paso de la partida
export function stepGame(g: Game, dt: number, inputs: [Input, Input]) {
  g.events = []; g.world.events = [];
  const real = dt;
  dt *= g.slow;
  g.t += dt; g.phaseT += real;
  if (g.phase === 'intro' && g.phaseT >= INTRO_T) { g.phase = 'fight'; g.phaseT = 0; g.events.push({ type: 'fight' }); }
  if (g.phase === 'ko') { g.slow = Math.min(1, g.slow + real * 0.35); if (g.phaseT >= KO_T) { g.phase = 'done'; g.phaseT = 0; } }
  const w = g.world;
  // lo que cae y se rompe
  updateSupport(w);
  stepFalling(w, dt);
  stepFire(w, dt);
  stepFragments(w, dt);
  // los grupos que caen aplastan a las máquinas
  for (const f of w.falling) {
    if (f.vy < 140) continue;
    for (const m of g.ms) {
      if (m.dead || f.hit.has(m.i)) continue;
      const b = boxOf(m);
      if (f.cells.some(c => { const x0 = f.x + c.dx * B, y0 = f.y + c.dy * B; return b.x1 > x0 && b.x0 < x0 + B && b.y1 > y0 && b.y0 < y0 + B; })) {
        f.hit.add(m.i); hurt(g, m, 8 + f.vy / 70, -1); m.vy = Math.max(m.vy, 120); m.vx += (m.x < f.x + B ? -1 : 1) * 160;
      }
    }
  }
  // barriles que explotan y lo demás que pasó en el escenario
  for (const e of w.events) {
    if (e.type === 'barrel') { explode(g, e.x, e.y, 72, 14, 1.7, -1, 'fire'); g.events.push({ type: 'barrel' }); }
    else if (e.type === 'break') g.events.push({ type: 'break', mat: e.mat });
    else if (e.type === 'land') { g.events.push({ type: 'land', n: e.n, speed: e.speed }); g.shake = Math.min(14, g.shake + Math.min(10, e.n * 0.6 + e.speed / 120)); smoke(g, e.x, e.y, Math.min(14, 3 + e.n), 26, '#7a6f62'); }
    else if (e.type === 'ignite') g.events.push({ type: 'ignite' });
  }
  // láseres que se prenden
  for (const l of w.lasers) { const a = laserState(l, g.t - dt), b = laserState(l, g.t); if (a !== 2 && b === 2) g.events.push({ type: 'laser' }); }
  for (let i = 0; i < 2; i++) stepMachine(g, g.ms[i], g.ms[i].human || g.phase !== 'fight' ? inputs[i] : aiInput(g, g.ms[i], dt), dt);
  // las máquinas no se atraviesan
  const [a, b] = g.ms;
  if (!a.dead && !b.dead) {
    const ba = boxOf(a), bb = boxOf(b);
    if (ba.x1 > bb.x0 && ba.x0 < bb.x1 && ba.y1 > bb.y0 && ba.y0 < bb.y1) {
      const push = (Math.min(ba.x1, bb.x1) - Math.max(ba.x0, bb.x0)) / 2 + 0.5, s = (ba.x0 + ba.x1) < (bb.x0 + bb.x1) ? -1 : 1;
      if (!boxSolid(w, ba.x0 + s * push, ba.y0, ba.x1 + s * push, ba.y1 - 1)) a.x += s * push;
      if (!boxSolid(w, bb.x0 - s * push, bb.y0, bb.x1 - s * push, bb.y1 - 1)) b.x -= s * push;
    }
  }
  // (los que nacen durante el paso, como los disparos del racimo, van a la lista nueva y se suman al final)
  const current = g.projs; g.projs = [];
  const alive = current.filter(p => stepProj(g, p, dt));
  g.projs = alive.concat(g.projs);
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
    if (g.rand() < dt * 8) smoke(g, pc.x, pc.y, 1, 14, '#2b2622');
    if (g.rand() < dt * 6) part(g, { x: pc.x, y: pc.y, vx: 0, vy: -40, life: 0.4, size: 9, color: '#ff7a1a', kind: 'flame', drag: 1 });
  }
  g.shake = Math.max(0, g.shake - real * 22); g.flash = Math.max(0, g.flash - real * 2.2);
}
// (para las pruebas) cuántos bloques sólidos tiene el escenario
export function solidCount(w: World) { let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] !== M.Empty) n++; return n; }
export { solidAt };
