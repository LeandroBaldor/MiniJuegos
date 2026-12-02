// Kombat Football: un clon de Kombat Basket. Todo es igual (los diez lanzamientos de cada uno, los seis lugares, la
// barra de precisión, la máquina, el árbitro, las muertes, el ovni y el Mundial: se usa la misma lógica de
// kombatBasket.ts); lo único distinto es que en vez del aro y el tablero hay un arco de fútbol con su red.
// Acá están las medidas del arco, la pelota en los pies, el arquero y el remate para cada resultado (que sale de la
// franja de la barra donde quedó la pelotita: ver futbolOutcome).
// Lógica pura (sin dibujo): se puede probar sin navegador.
import { BALL_R, GRAV, type Grade, type Points, type Seg, type ShotPath, type ShotPlan, type V3 } from './kombatBasket';

// ---------------------------------------------------------------- La pelota en los pies
// El luchador lleva la pelota en los pies (adelante, hacia el arco) y la patea desde ahí (en vez de tirarla con las manos).
export const FOOT_AHEAD = 0.3, FOOT_SIDE = 0.2; // qué tan adelante del luchador va la pelota, y corrida al pie que patea
const toGoal = (x: number, z: number): [number, number] => { const dx = -x, dz = GOAL.z - z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
// Dónde está la pelota en los pies de alguien parado (o caminando) en x, z: adelante, hacia el arco, y un poco hacia el
// lado de la cancha donde está la cámara (como en camPoseFor de Kombat Basket), así no la tapan las piernas.
export function ballAtFeet(x: number, z: number, lift = 0): V3 {
  const d = toGoal(x, z); let nx = -d[1], nz = d[0];
  if (nz < 0 || (Math.abs(nz) < 1e-6 && nx > 0)) { nx = -nx; nz = -nz; }
  if (Math.abs(x) < 1) { nx = -1; nz = 0; }
  return [x + d[0] * FOOT_AHEAD + nx * FOOT_SIDE, BALL_R + lift, z + d[1] * FOOT_AHEAD + nz * FOOT_SIDE];
}
// De dónde sale el remate: la pelota en el piso, adelante del pie.
export const footRelease = (spot: { x: number; z: number }): V3 => ballAtFeet(spot.x, spot.z, 0.02);

// ---------------------------------------------------------------- El arco (en metros, en la cancha de Kombat Basket)
// x: a lo ancho (0 = el medio), y: altura, z: desde la línea de fondo. La boca del arco queda en z = GOAL.z (donde
// estaba el tablero) y la red va hacia atrás. (Más grande que uno real, a la escala de los luchadores, como el aro.)
export const GOAL = { z: 0.6, w: 5.2, h: 2.45, depth: 1.25, post: 0.09 };
export const POST_X = GOAL.w / 2; // los palos
// Las líneas de fútbol en el piso (desde la línea del arco, z = GOAL.z), además de las de la cancha de Kombat Basket:
// el área chica, el área grande (adentro de los triples de las esquinas), el punto del penal y la medialuna.
export const SMALL = { hw: POST_X + 1.0, d: 1.9 };
export const BIG = { hw: 6.0, d: 5.2 };
export const PEN_SPOT = 3.9; // (desde la línea del arco)
export const ARC_R = 2.2; // la medialuna (la parte de afuera del área grande)
// Un punto está adentro de la boca del arco (entre los palos y debajo del travesaño, con la pelota entera).
export const insideMouth = (x: number, y: number) => Math.abs(x) < POST_X - BALL_R * 0.9 && y < GOAL.h - BALL_R * 0.9 && y > 0;

// ---------------------------------------------------------------- Las trayectorias
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const arc = (p0: V3, p1: V3, T: number, end?: Seg['end']): Seg => ({ p0, v0: [(p1[0] - p0[0]) / T, (p1[1] - p0[1]) / T + 0.5 * GRAV * T, (p1[2] - p0[2]) / T], T, end });
const segEnd = (s: Seg): V3 => [s.p0[0] + s.v0[0] * s.T, s.p0[1] + s.v0[1] * s.T - 0.5 * GRAV * s.T * s.T, s.p0[2] + s.v0[2] * s.T];
// Un remate con curva (de banana), como en el fútbol de verdad: la parábola de siempre, pero a lo ancho la pelota se
// abre con una curvatura pareja (u·(1−u): sale hacia un lado y se va cerrando) y vuelve a la línea al final. c: cuánto se
// abre en el medio del recorrido (metros, + hacia la derecha de la cancha). En tramos cortos (la pelota sigue el dibujo).
function curvedArc(p0: V3, p1: V3, T: number, end: Seg['end'] | undefined, c: number, n = 14): Seg[] {
  const base = arc(p0, p1, T); // (se abre solo a lo ancho: nunca se acerca ni se aleja del arco, así no entra ni sale por otro lado)
  const at = (u: number): V3 => { const t = u * T, off = c * 4 * u * (1 - u); return [base.p0[0] + base.v0[0] * t + off, base.p0[1] + base.v0[1] * t - 0.5 * GRAV * t * t, base.p0[2] + base.v0[2] * t]; };
  const out: Seg[] = [];
  for (let i = 0; i < n; i++) out.push(arc(at(i / n), at((i + 1) / n), T / n, i === n - 1 ? end : undefined));
  return out;
}
// Cuánta curva lleva un remate (crece con la distancia, sin exagerar), y para qué lado (según el remate).
const curveOf = (from: V3, to: V3, seed: number) => { const d = Math.hypot(to[0] - from[0], to[2] - from[2]), side = ((seed >> 3) & 1) ? 1 : -1; return side * Math.min(1.5, Math.max(0.4, d * 0.07)); };
// La pelota pica en el piso unas veces hacia dir y queda quieta.
function bounces(from: V3, dir: [number, number], h0: number, step0: number, n = 3): Seg[] {
  const out: Seg[] = []; let p: V3 = [from[0], BALL_R, from[2]], h = h0, step = step0;
  const l = Math.hypot(dir[0], dir[1]) || 1;
  for (let i = 0; i < n; i++) {
    const T = 2 * Math.sqrt((2 * h) / GRAV), q: V3 = [p[0] + (dir[0] / l) * step, BALL_R, p[2] + (dir[1] / l) * step];
    out.push(arc(p, q, T, 'floor')); p = q; h *= 0.42; step *= 0.55;
  }
  out.push(...rollSegs(p, dir, step * 5)); // (y después rueda por el piso hasta frenar)
  return out;
}
// La pelota rueda por el piso desde from hacia dir, frenando de a poco (en tramos cortitos: casi no pica).
export function rollSegs(from: V3, dir: [number, number], speed: number, n = 14): Seg[] {
  const out: Seg[] = [], l = Math.hypot(dir[0], dir[1]) || 1; let p: V3 = [from[0], BALL_R, from[2]], v = speed;
  for (let i = 0; i < n && v > 0.25; i++) { const T = 0.06, q: V3 = [p[0] + (dir[0] / l) * v * T, BALL_R, p[2] + (dir[1] / l) * v * T]; out.push(arc(p, q, T)); p = q; v *= 0.86; }
  return out;
}
// Dónde cruza la boca del arco (z = GOAL.z) la recta de a hacia b, a lo ancho.
const crossX = (a: V3, b: V3) => a[0] + (b[0] - a[0]) * ((a[2] - GOAL.z) / Math.max(1e-6, a[2] - b[2]));
// El blanco de un remate que entra: adentro del arco, del lado sg, corrido para que la recta entre por la boca (desde
// las esquinas, hacia el palo de lejos).
function inside(release: V3, sg: 1 | -1, y: number, back = 0.55, want = 0.9): V3 {
  const z = GOAL.z - back;
  let x = Math.max(-POST_X + 0.6, Math.min(POST_X - 0.6, sg * want - release[0] * 0.12));
  for (let i = 0; i < 12 && Math.abs(crossX(release, [x, y, z])) > POST_X - 0.55; i++) x -= Math.sign(release[0]) * 0.3;
  return [x, y, z];
}
// El tiempo de vuelo (como mucho T) para que la pelota, al cruzar la boca, pase por debajo del travesaño (desde cerca y
// de costado la boca queda al principio del recorrido: tiene que bajar antes, va más tendida).
function underBar(from: V3, to: V3, T: number, ymax = GOAL.h - 0.45): number {
  const f = (from[2] - GOAL.z) / Math.max(1e-6, from[2] - to[2]); if (f <= 0 || f >= 1) return T;
  const room = ymax - (from[1] + (to[1] - from[1]) * f); if (room <= 0.02) return Math.max(0.28, T * 0.4);
  return Math.max(0.28, Math.min(T, Math.sqrt(room / (0.5 * GRAV * f * (1 - f)))));
}
// ---------------------------------------------------------------- Los lugares (46, en 6 filas)
// La cancha es larga y ancha (FIELD_LEN metros desde la línea del arco hasta la mitad de cancha; FIELD_HW de cada lado
// del medio). Los círculos más cercanos al arco quedan bien afuera del área grande. Filas 0 y 1: 9 círculos cada una
// (2 puntos); filas 2 a 5: 7 cada una (3 puntos). La fila 5 está sobre la línea de la mitad de cancha: el del medio es el
// punto del saque. side: de izquierda a derecha (0 …).
export const FIELD_LEN = 24.2, FIELD_HW = 10.5;
export const CENTER_R = 2.6; // el círculo central
export interface FSpot { id: number; row: number; points: Points; side: number; x: number; z: number; name: string }
export const SIDES = [9, 9, 7, 7, 7, 7]; // cuántos lugares tiene cada fila
export const CENTER_SIDE = [4, 4, 3, 3, 3, 3]; // el del medio de cada fila
export const ROW_POINTS: Points[] = [2, 2, 3, 3, 3, 3];
export const ROW_NAMES = ['CERCA', 'AFUERA', 'LEJOS', 'MUY LEJOS', 'LEJÍSIMOS', 'MITAD'];
export const START_ROW = 5; // (el saque es en la mitad de la cancha)
const ROW_START = [0, 9, 18, 25, 32, 39];
const ROW_Z = [8.2, 11.4, 14.6, 17.8, 21.0, FIELD_LEN];
const X9 = [-8, -6, -4, -2, 0, 2, 4, 6, 8], X7 = [-9, -6, -3, 0, 3, 6, 9];
const sideName = (x: number) => (x === 0 ? 'al medio' : `${x < 0 ? 'izquierda' : 'derecha'} ${Math.abs(x)} m`);
const ROW_LABEL = ['Cerca', 'Afuera', 'Lejos', 'Muy lejos', 'Lejísimos', 'Mitad de cancha'];
export const F_SPOTS: FSpot[] = [];
[X9, X9, X7, X7, X7, X7].forEach((xs, row) => xs.forEach((x, side) => F_SPOTS.push({
  id: ROW_START[row] + side, row, points: ROW_POINTS[row], side, x, z: +(ROW_Z[row] + (row === 0 ? 0.1 * Math.abs(x) : 0)).toFixed(2),
  name: `${ROW_LABEL[row]}, ${sideName(x)}`,
})));
export const START_SPOT = ROW_START[START_ROW] + CENTER_SIDE[START_ROW];
export const fSpotOf = (row: number, side: number): FSpot => F_SPOTS[ROW_START[row] + Math.max(0, Math.min(SIDES[row] - 1, side))];
// El lado de otra fila más cercano (a lo ancho) a un lugar.
export const closestSide = (row: number, x: number) => F_SPOTS.filter(s => s.row === row).reduce((a, s) => (Math.abs(s.x - x) < Math.abs(a.x - x) ? s : a)).side;
// El círculo de al lado en esa dirección (← → en la misma fila; ↑ la fila de adelante, hacia el arco; ↓ la de atrás),
// siempre de a uno. −1: no hay.
export type PassDir = 'left' | 'right' | 'up' | 'down';
export function stepSpot(id: number, dir: PassDir): number {
  const s = F_SPOTS[id];
  if (dir === 'left' || dir === 'right') { const sd = s.side + (dir === 'left' ? -1 : 1); return sd < 0 || sd >= SIDES[s.row] ? -1 : fSpotOf(s.row, sd).id; }
  const r = s.row + (dir === 'up' ? -1 : 1); if (r < 0 || r >= SIDES.length) return -1;
  return fSpotOf(r, closestSide(r, s.x)).id;
}
// Los círculos de alrededor (los de las 4 direcciones).
export const neighbors = (id: number): number[] => (['left', 'right', 'up', 'down'] as PassDir[]).map(d => stepSpot(id, d)).filter(n => n >= 0);

// ---------------------------------------------------------------- Las formaciones
// Cada equipo tiene 5 jugadores de campo y el arquero, en una formación (defensores-delanteros) y con un modo:
// defensivo (se quedan atrás y tapan cerca del arco), tenencia (se acercan al que tiene la pelota para tocar) u ofensivo
// (van todos para adelante y presionan).
export type FormationId = '4-1' | '3-2' | '2-3' | '1-4';
export type StyleId = 'def' | 'pos' | 'off';
export interface Tactic { formation: FormationId; style: StyleId }
export const FORMATIONS: { id: FormationId; defs: number; fwds: number; name: string }[] = [
  { id: '4-1', defs: 4, fwds: 1, name: '4 defensores + 1 delantero' },
  { id: '3-2', defs: 3, fwds: 2, name: '3 defensores + 2 delanteros' },
  { id: '2-3', defs: 2, fwds: 3, name: '2 defensores + 3 delanteros' },
  { id: '1-4', defs: 1, fwds: 4, name: '1 defensor + 4 delanteros' },
];
export const STYLES: { id: StyleId; name: string; desc: string }[] = [
  { id: 'def', name: 'Defensivo', desc: 'Se quedan atrás y tapan cerca del arco' },
  { id: 'pos', name: 'Tenencia', desc: 'Se acercan para tocar y no perder la pelota' },
  { id: 'off', name: 'Ofensivo', desc: 'Van todos para adelante y presionan' },
];
export const DEFAULT_TACTIC: Tactic = { formation: '3-2', style: 'pos' };
export const fwdsOf = (t: Tactic) => FORMATIONS.find(f => f.id === t.formation)!.fwds;
// Los roles de los 4 compañeros del que tiene la pelota (él es uno de los delanteros): 'fwd' o 'back'.
export const mateRoles = (t: Tactic): ('fwd' | 'back')[] => [0, 1, 2, 3].map(i => (i < Math.max(0, fwdsOf(t) - 1) ? 'fwd' : 'back'));
// La fila adonde quiere ir cada compañero según su rol y el modo (0 cerca del arco … 5 la mitad).
export function wantRow(role: 'fwd' | 'back', style: StyleId): number {
  if (role === 'fwd') return style === 'off' ? 0.6 : style === 'pos' ? 1.6 : 2.2;
  return style === 'off' ? 2.6 : style === 'pos' ? 3.4 : 4.4;
}
// Dónde se paran los compañeros en el saque: sobre la línea del medio, a los costados del que saca.
export const KICKOFF_MATES = [ROW_START[5] + 1, ROW_START[5] + 5, ROW_START[5], ROW_START[5] + 6];

// ---------------------------------------------------------------- Los equipos: 5 contra 5 (y los arqueros)
// El que tiene la pelota y sus 4 compañeros, parados en círculos (se mueven buscando espacio para recibir); el rival
// defiende con 5 defensores (también en círculos) y el arquero. Los defensores marcan, tapan líneas, roban pases y
// bloquean remates.
export const FIG = 0.62; // los luchadores se dibujan más chicos (el arco, la cancha y la cámara siguen igual)
// k: cuánto del camino al círculo hizo (0…1); wait: cuánto tarda en reaccionar antes de arrancar; jumpAt: cuándo saltó
// (en el reloj del partido; null: no está saltando).
// dur: lo que tarda en llegar (0: el de siempre; las corridas largas, más).
export interface Mover { spot: number; x: number; z: number; fx: number; fz: number; k: number; wait: number; jumpAt: number | null; dur: number }
export const mover = (spot: number): Mover => ({ spot, x: F_SPOTS[spot].x, z: F_SPOTS[spot].z, fx: F_SPOTS[spot].x, fz: F_SPOTS[spot].z, k: 1, wait: 0, jumpAt: null, dur: 0 });
export function moveTo(m: Mover, spot: number, wait = 0, dur = 0) { if (spot === m.spot) return; m.fx = m.x; m.fz = m.z; m.spot = spot; m.k = 0; m.wait = wait; m.dur = dur; }
// El salto de un defensor para bloquear: dura JUMP_LEN y sube hasta JUMP_H (metros).
export const JUMP_LEN = 0.7, JUMP_H = 0.75;
export const jumpLift = (m: { jumpAt: number | null }, time: number) => { if (m.jumpAt === null) return 0; const u = (time - m.jumpAt) / JUMP_LEN; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) * JUMP_H; };
export function stepMover(m: Mover, dt: number, dur: number) {
  if (m.k >= 1) return; if (m.wait > 0) { m.wait -= dt; return; } m.k = Math.min(1, m.k + dt / (m.dur || dur));
  const e = m.k * m.k * (3 - 2 * m.k), s = F_SPOTS[m.spot]; m.x = m.fx + (s.x - m.fx) * e; m.z = m.fz + (s.z - m.fz) * e;
}
// Qué tanto tapa alguien parado en d la línea de un remate desde p hacia el arco (0 nada … 1 justo en el medio).
export function laneCover(p: { x: number; z: number }, d: { x: number; z: number }): number {
  const gx = -p.x, gz = GOAL.z - p.z, L2 = gx * gx + gz * gz || 1, u = ((d.x - p.x) * gx + (d.z - p.z) * gz) / L2;
  if (u < 0.1 || u > 0.95) return 0;
  return Math.max(0, 1 - Math.hypot(d.x - (p.x + gx * u), d.z - (p.z + gz * u)) / 1.1);
}
// Qué tan lejos pasa d de la línea de un pase de a hacia b (en el medio del pase; lejos de las puntas: Infinity).
export function passLaneDist(a: { x: number; z: number }, b: { x: number; z: number }, d: { x: number; z: number }): number {
  const gx = b.x - a.x, gz = b.z - a.z, L2 = gx * gx + gz * gz || 1, u = ((d.x - a.x) * gx + (d.z - a.z) * gz) / L2;
  if (u < 0.08 || u > 0.92) return Infinity;
  return Math.hypot(d.x - (a.x + gx * u), d.z - (a.z + gz * u));
}
// Dónde conviene que se pare un compañero (buscando la pelota): de los círculos libres de alrededor (o el suyo), el que
// está más solo, con la línea de pase libre desde el que tiene la pelota, en la fila que le toca según su rol y el modo
// (en tenencia, cerca del que tiene la pelota). taken: los círculos ocupados (sin el suyo).
export function mateBest(cur: number, carrier: { x: number; z: number }, taken: Set<number>, defs: { x: number; z: number }[], role: 'fwd' | 'back', style: StyleId, rand: () => number, anywhere = false): number {
  const score = (id: number) => {
    const s = F_SPOTS[id], free = Math.min(4, ...defs.map(d => Math.hypot(d.x - s.x, d.z - s.z))), dc = Math.hypot(s.x - carrier.x, s.z - carrier.z);
    const lane = Math.min(Infinity, ...defs.map(d => passLaneDist(carrier, s, d)));
    let v = free * 0.55 + (lane > 0.9 ? 1.2 : 0) - Math.abs(s.row - wantRow(role, style)) * 0.9 - Math.abs(s.x - carrier.x) * 0.05;
    if (dc < 2.6) v -= 2.5; // (no se le pega al que tiene la pelota)
    if (style === 'pos') v -= Math.max(0, dc - 8) * 0.35; // (tenencia: cerquita para tocar)
    return v + rand() * 0.8 + (id === cur ? 0.15 : 0); // (se mueven seguido; si está bien donde está, se queda)
  };
  let best = cur, bv = score(cur);
  for (const n of anywhere ? F_SPOTS.map(q => q.id) : neighbors(cur)) { if (taken.has(n) || n === cur) continue; const v = score(n); if (v > bv) { bv = v; best = n; } }
  return best;
}
// Está solo y pide la pelota (levanta la mano): ningún defensor cerca y la línea del pase libre.
export function isOpen(m: { x: number; z: number }, carrier: { x: number; z: number }, defs: { x: number; z: number }[]): boolean {
  if (Math.hypot(m.x - carrier.x, m.z - carrier.z) < 2.6) return false;
  return defs.every(d => Math.hypot(d.x - m.x, d.z - m.z) > 1.8 && passLaneDist(carrier, m, d) > 0.8);
}
// Los defensores: el primero marca al que tiene la pelota (se para en el círculo de adelante, así no puede avanzar
// derecho: tiene que ir de costado o pasarla). Después, según la formación del que defiende: sus delanteros marcan a
// los compañeros más peligrosos (el círculo de adelante de cada uno) y sus defensores tapan la zona cerca del arco (las
// líneas de remate). Ofensivo: dos presionan al de la pelota; defensivo: nadie marca a los compañeros, todos atrás.
// skill (0…1): qué tan bien eligen. exclude: círculos que no pueden usar. count: cuántos (5, o 4 si la persona maneja uno).
// noise: un número fijo por jugada (las dudas se resuelven siempre igual: así no titubean).
export function pickDefense(carrier: number, mates: number[], noise = 0, skill = 0.7, exclude: number[] = [], count = 5, tac: Tactic = DEFAULT_TACTIC): number[] {
  const nz = (id: number) => (((id + 1) * 2654435761 + Math.floor(noise * 1e6)) >>> 0) % 1000 / 1000;
  const taken = new Set([carrier, ...mates, ...exclude]), out: number[] = [];
  const threat = (sp: number) => 1 - Math.min(1, Math.hypot(F_SPOTS[sp].x, F_SPOTS[sp].z - GOAL.z) / 26);
  const byThreat = [...mates].sort((a, b) => threat(b) - threat(a));
  const jobs: ({ kind: 'press'; who: number } | { kind: 'zone' })[] = [{ kind: 'press', who: carrier }];
  if (tac.style === 'off') jobs.push({ kind: 'press', who: carrier });
  const marks = tac.style === 'def' ? 0 : Math.max(0, fwdsOf(tac) - 1);
  for (let i = 0; i < marks && i < byThreat.length; i++) jobs.push({ kind: 'press', who: byThreat[i] });
  while (jobs.length < 5) jobs.push({ kind: 'zone' });
  const free = (id: number) => id >= 0 && !taken.has(id) && !out.includes(id);
  const cp = F_SPOTS[carrier];
  for (const job of jobs.slice(0, count)) {
    if (job.kind === 'press') {
      const front = stepSpot(job.who, 'up');
      if (free(front)) { out.push(front); continue; }
      // (el de adelante ya está tomado: se pone al lado, en la fila de adelante, o en su línea al arco)
      const near = neighbors(front >= 0 ? front : job.who).filter(free).sort((a, b) => Math.hypot(F_SPOTS[a].x - F_SPOTS[job.who].x, F_SPOTS[a].z - F_SPOTS[job.who].z) - Math.hypot(F_SPOTS[b].x - F_SPOTS[job.who].x, F_SPOTS[b].z - F_SPOTS[job.who].z));
      if (near.length && F_SPOTS[near[0]].z <= F_SPOTS[job.who].z + 0.5) { out.push(near[0]); continue; }
    }
    // la zona: cerca del arco (o adelante del que tiene la pelota), tapando su línea de remate o la del más peligroso, sin amontonarse
    const maxRow = Math.max(1, Math.min(tac.style === 'off' ? 3 : 2, cp.row - 1));
    let best = -1, bv = -Infinity;
    for (const s of F_SPOTS) {
      if (!free(s.id) || s.row > maxRow) continue;
      const crowd = out.reduce((a, o) => a + Math.max(0, 3 - Math.hypot(F_SPOTS[o].x - s.x, F_SPOTS[o].z - s.z)), 0);
      const v = laneCover(cp, s) * 2 + (byThreat[0] !== undefined ? laneCover(F_SPOTS[byThreat[0]], s) : 0) - crowd * 0.6 - Math.abs(s.x) * 0.04 + (nz(s.id) - 0.5) * (1.2 - skill);
      if (v > bv) { bv = v; best = s.id; }
    }
    if (best < 0) best = F_SPOTS.find(s => free(s.id))!.id;
    out.push(best);
  }
  return out;
}
// A quién se le pasa con una flecha (en la cancha: ← −x, → +x, ↑ hacia el arco, ↓ hacia la mitad de cancha): el compañero
// que mejor queda en esa dirección (y si hay dos, el más cerca). −1: nadie.
const DIRV: Record<PassDir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
export function passTarget(from: { x: number; z: number }, mates: { x: number; z: number }[], dir: PassDir): number {
  let best = -1, bv = -Infinity;
  mates.forEach((m, i) => {
    const dx = m.x - from.x, dz = m.z - from.z, l = Math.hypot(dx, dz) || 1, c = (dx * DIRV[dir][0] + dz * DIRV[dir][1]) / l;
    if (c < 0.35) return; const v = c * 2 - l * 0.08; if (v > bv) { bv = v; best = i; }
  });
  return best;
}
// ---------------------------------------------------------------- El arquero y el resultado de cada remate
// El arquero es el mismo luchador que el rival (el que patea después). El resultado sale de dónde quedó la pelotita de
// la barra (las franjas de Kombat Basket):
//   negra (fuera de las franjas) → la pelota va afuera del arco;
//   naranja → el arquero la tapa;
//   amarilla → 50 % gol, 50 % el arquero la tapa tirándose fuerte;
//   verde → remate fuerte: gol seguro.
// Desde muy lejos (far: filas 3 y 4) la amarilla también la ataja: hay que clavarla en la verde.
export type Outcome = 'goal' | 'save' | 'out' | 'block'; // block: le pegó a un defensor
export function futbolOutcome(grade: Grade, roll: number, far = false): Outcome {
  if (grade === 'clean') return 'goal';
  if (grade === 'soft') return !far && roll < 0.5 ? 'goal' : 'save';
  if (grade === 'hard') return 'save';
  return 'out';
}
export const KEEPER_Z = GOAL.z + 0.32; // el arquero se para un poco adelante de la línea
export const KEEPER_REACH = 1.25 * 0.62; // tirado de costado, las manos quedan así de lejos de donde está (a lo ancho; los luchadores van más chicos)
export const keeperStart = (spot: { x: number }) => Math.max(-0.7, Math.min(0.7, spot.x * 0.12)); // (se cierra un poco hacia el lado del que patea)
// Lo que hace el arquero (en segundos desde que el pie le pega a la pelota): a los `at` arranca y en `dur` llega a (x, y)
// (y: la altura de las manos). dive: 'strong' se tira fuerte (vuela de costado), 'step' da un paso y la agarra, 'late' se
// tira tarde (no llega). save: la tapa; hold: se queda con la pelota en las manos.
export interface KeeperPlan { x0: number; x: number; y: number; at: number; dur: number; dive: 'strong' | 'step' | 'late'; save: boolean; hold: boolean; side: 1 | -1 }
export interface FutbolShot { outcome: Outcome; path: ShotPath; keeper: KeeperPlan }
// El remate completo para un resultado ya decidido (la animación nunca lo cambia).
export function buildFutbolShot(release: V3, spot: { x: number; z: number }, grade: Grade, outcome: Outcome, plan: ShotPlan, seed: number): FutbolShot {
  const sg = plan.sign, x0 = keeperStart(spot), high = ((seed >> 1) & 1) === 1;
  const segs: Seg[] = []; let enterNet: number | null = null, resolveAt = 0;
  const total = () => segs.reduce((a, x) => a + x.T, 0);
  const push = (sgm: Seg) => { segs.push(sgm); return segEnd(sgm); };
  const dist = (p: V3) => Math.hypot(p[0] - release[0], p[2] - release[2]);
  // dónde cruza la boca del arco una recta del pie a un punto de adentro
  const atMouth = (to: V3): V3 => { const k = (release[2] - GOAL.z) / Math.max(1e-6, release[2] - to[2]); return [release[0] + (to[0] - release[0]) * k, 0, GOAL.z]; };
  let keeper: KeeperPlan;
  const intoNet = (from: V3, to: V3, T: number) => {
    T = underBar(from, to, T);
    const t0 = total(); let n: V3 = from;
    for (const sgm of curvedArc(from, to, T, 'net', curveOf(from, to, seed))) n = push(sgm);
    enterNet = t0 + T * 0.82; resolveAt = enterNet;
    const f = push(arc(n, [n[0] * 0.95, BALL_R, Math.max(GOAL.z - GOAL.depth + 0.35, n[2] - 0.15)], 0.32, 'floor'));
    segs.push(...bounces(f, [0, 1], 0.28, 0.12, 2));
  };
  if (outcome === 'goal') {
    const strong = grade === 'clean', y = high ? 1.75 : 0.55;
    const to = inside(release, sg, y, 0.55, 1.7); // (a un rincón)
    const T = strong ? Math.max(0.34, dist(to) / 21) : Math.max(0.5, dist(to) / 13); // (el verde es un cañonazo)
    intoNet(release, to, T);
    const m = atMouth(to), side = (Math.sign(m[0] - x0) || sg) as 1 | -1, arrive = T * 0.82;
    keeper = strong
      ? { x0, x: x0 + side * 0.25, y: Math.min(y, 1.2), at: arrive * 0.75, dur: 0.42, dive: 'late', save: false, hold: false, side } // (se tira tarde: no llega)
      : { x0, x: m[0] - side * (KEEPER_REACH + 0.55), y, at: 0.04, dur: arrive * 0.95, dive: 'strong', save: false, hold: false, side }; // (vuela, pero le pasa por la punta de los dedos)
  } else if (outcome === 'save') {
    // la ataja y la saca: la pelota sale rebotada para afuera de la cancha (por la línea de fondo, al costado del arco),
    // hacia el lado donde se tiró el arquero
    // (primero se abre al costado, por afuera del palo, y después cruza la línea de fondo: nunca se mete en el arco)
    const out = (h: V3, side: 1 | -1, k: number) => {
      const m = push(arc(h, [side * (POST_X + 0.9 + k * 0.6), Math.max(BALL_R + 0.1, h[1] * 0.7 + 0.3), GOAL.z + 0.15], 0.2));
      const f = push(arc(m, [side * (POST_X + 2.4 + k * 2.4), BALL_R, -1.0 - k * 0.8], 0.45 + k * 0.15, 'floor'));
      segs.push(...bounces(f, [side * 0.9, -0.7], 0.4, 0.7, 3));
    };
    if (grade === 'soft') { // se tira fuerte y la saca
      const y = high ? 1.6 : 0.6, aim: V3 = [sg * (POST_X - 0.7), y, KEEPER_Z];
      const T = Math.max(0.48, dist(aim) / 13.5), side = (Math.sign(aim[0] - x0) || sg) as 1 | -1;
      let h: V3 = release; for (const sgm of curvedArc(release, aim, T, 'board', curveOf(release, aim, seed))) h = push(sgm); resolveAt = total() + 0.12;
      out(h, side, ((seed >> 4) & 3) / 3);
      keeper = { x0, x: aim[0] - side * KEEPER_REACH, y, at: 0.03, dur: T - 0.02, dive: 'strong', save: true, hold: false, side }; // (las manos llegan justo a la pelota)
    } else { // naranja: va cerca del arquero, se tira un poco y la manda afuera (para el lado donde se tiró)
      const y = high ? 1.3 : 0.8, side = sg, hands: V3 = [x0 + side * (KEEPER_REACH * 0.8 + 0.3), y, KEEPER_Z + 0.2];
      const T = Math.max(0.55, dist(hands) / 11);
      let h: V3 = release; for (const sgm of curvedArc(release, hands, T, 'board', curveOf(release, hands, seed) * 0.6)) h = push(sgm); resolveAt = total() + 0.1;
      out(h, side, ((seed >> 4) & 3) / 3);
      keeper = { x0, x: hands[0] - side * KEEPER_REACH, y, at: 0.05, dur: T * 0.85, dive: 'strong', save: true, hold: false, side };
    }
  } else { // negra: afuera del arco (por arriba o al costado)
    const m = plan.miss, xIn = inside(release, sg, 1).at(0)!;
    if (((seed >> 2) & 1) === 1 && m < 0.6) {
      const top: V3 = [xIn * 0.7, GOAL.h + 0.55 + m * 0.9, GOAL.z];
      const tt = add(top, [0, 0, -0.01]); let a: V3 = release; for (const sgm of curvedArc(release, tt, Math.max(0.55, dist(top) / 12), undefined, curveOf(release, tt, seed))) a = push(sgm); resolveAt = total();
      const f = push(arc(a, [a[0] * 1.1, BALL_R, GOAL.z - GOAL.depth - 1.0 - m], 0.55, 'floor')); segs.push(...bounces(f, [a[0] * 0.1, -1], 0.45, 0.6, 3));
    } else {
      const w: V3 = [sg * (POST_X + 0.55 + m * 0.9), 0.5 + m * 0.6, GOAL.z];
      let a: V3 = release; for (const sgm of curvedArc(release, w, Math.max(0.5, dist(w) / 12.5), undefined, curveOf(release, w, seed))) a = push(sgm); resolveAt = total();
      const f = push(arc(a, [w[0] + sg * 0.4, BALL_R, GOAL.z - 1.3], 0.45, 'floor')); segs.push(...bounces(f, [sg * 0.3, -1], 0.4, 0.5, 3));
    }
    keeper = { x0, x: x0 + sg * 0.35, y: 1.1, at: 0.08, dur: 0.3, dive: 'step', save: false, hold: false, side: sg }; // (la mira pasar)
  }
  const events: ShotPath['events'] = []; let acc = 0;
  for (const x of segs) { acc += x.T; if (x.end) events.push({ t: acc, type: x.end }); }
  return { outcome, keeper, path: { segs, duration: acc, resolveAt, made: outcome === 'goal', events, enterNet } };
}
// Dónde está el arquero (x, y de las manos ya no: el cuerpo) y cómo, t segundos después de la patada (t < 0: antes).
export function keeperAt(k: KeeperPlan, t: number): { x: number; lift: number; tilt: number; phase: 'ready' | 'dive' | 'down' | 'step' } {
  if (t < k.at) return { x: k.x0, lift: 0, tilt: 0, phase: 'ready' };
  const u = Math.min(1, (t - k.at) / Math.max(0.05, k.dur)), e = u * (2 - u);
  if (k.dive === 'step') return { x: k.x0 + (k.x - k.x0) * e, lift: 0, tilt: 0, phase: 'step' };
  // tirándose: el cuerpo va de costado hacia la pelota (las manos quedan donde va la pelota) y después cae al piso
  const reachY = Math.max(0, k.y - 0.9), fall = Math.max(0, t - k.at - k.dur), down = Math.min(1, fall / 0.3);
  const lift = (reachY * e + Math.sin(Math.PI * u) * 0.25) * (1 - down), tilt = k.side * Math.min(1.35, 0.3 + 1.1 * e) * (k.dive === 'late' ? 0.8 : 1);
  return { x: k.x0 + (k.x - k.x0) * e, lift, tilt: down > 0 ? k.side * 1.45 : tilt, phase: down >= 1 ? 'down' : 'dive' };
}

// ---------------------------------------------------------------- El bloqueo de un defensor
// Recorre el remate y se fija si la pelota le pega a algún defensor (el cuerpo y los brazos abiertos; r: el radio, más
// grande si salta). Devuelve el primero.
export const BLOCK_R = 0.48;
export function blockAlong(path: ShotPath, defenders: { x: number; z: number; h: number; r?: number }[], from = 0.06): { t: number; idx: number; p: V3 } | null {
  const end = Math.min(path.duration, path.resolveAt + 0.05);
  for (let t = from; t <= end; t += 0.01) {
    const p = ballAtPath(path, t);
    for (let i = 0; i < defenders.length; i++) {
      const d = defenders[i];
      if (Math.hypot(p[0] - d.x, p[2] - d.z) < (d.r ?? BLOCK_R) && p[1] < d.h) return { t, idx: i, p };
    }
  }
  return null;
}
// El remate bloqueado en el instante t: la pelota sigue su camino de siempre hasta ahí (no salta) y sale rebotada para
// afuera de la cancha (por el costado más cercano), picando. El arquero sigue con lo suyo (ya no llega).
export function blockAt(shot: FutbolShot, t: number, seed: number): FutbolShot {
  const segs: Seg[] = []; let acc = 0;
  for (const sg of shot.path.segs) {
    if (acc + sg.T >= t) { segs.push({ p0: sg.p0, v0: sg.v0, T: Math.max(0.01, t - acc), end: 'board' }); break; }
    segs.push(sg); acc += sg.T;
  }
  const hp = segEnd(segs[segs.length - 1]), side = (Math.abs(hp[0]) > 0.6 ? Math.sign(hp[0]) : ((seed >> 1) & 1) ? 1 : -1) as 1 | -1;
  const to: V3 = [side * (FIELD_HW + 0.5 + ((seed >> 2) & 3) * 0.4), BALL_R, hp[2] + 1.6 + ((seed >> 3) & 1) * 1.2]; // (afuera de la línea del costado)
  const T = Math.max(0.55, Math.hypot(to[0] - hp[0], to[2] - hp[2]) / 11);
  segs.push(arc(hp, to, T, 'floor'));
  segs.push(...bounces(to, [side, 0.4], 0.35, 0.8, 3));
  const events: ShotPath['events'] = []; acc = 0;
  for (const x of segs) { acc += x.T; if (x.end) events.push({ t: acc, type: x.end }); }
  return { outcome: 'block', keeper: { ...shot.keeper, save: false, hold: false }, path: { segs, duration: acc, resolveAt: t + 0.12, made: false, events, enterNet: null } };
}
export function ballAtPathT(path: ShotPath, t: number): V3 { return ballAtPath(path, t); }
function ballAtPath(path: ShotPath, t: number): V3 {
  let acc = 0;
  for (const s of path.segs) { if (t <= acc + s.T) { const u = t - acc; return [s.p0[0] + s.v0[0] * u, s.p0[1] + s.v0[1] * u - 0.5 * GRAV * u * u, s.p0[2] + s.v0[2] * u]; } acc += s.T; }
  return segEnd(path.segs[path.segs.length - 1]);
}
