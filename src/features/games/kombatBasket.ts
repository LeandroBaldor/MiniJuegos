// Kombat Basket: competencia de lanzamientos de básquet con los luchadores de Kombat Football / Kombat Penales.
// Cada participante tira 10 lanzamientos (de 2 o de 3 puntos, desde la izquierda, el centro o la derecha). Cada tiro
// se ejecuta parando una pelotita que va y viene en una barra: el resultado sale SOLO de qué tan cerca del centro
// quedó (precisionError), nunca de un sorteo posterior. La máquina usa exactamente la misma barra y el mismo
// evaluador: simula el instante en que aprieta el botón.
// Todo lo de este archivo es lógica pura (sin dibujo): se puede probar sin navegador.
import { CHAR_IDS, PH, SIZE, type CharId } from './kombat';
import { ACID_GREEN_T, DEATH_AT, DEATH_LENGTH, DEATH_TYPES, STOMP_SCREAM_AT, ashFront, explode, updateGore, type PenDeathType, type PenMatch } from './kombatPenalties';

export const REGULATION = 10; // lanzamientos reglamentarios por participante
export const KB_CUP_PLAYERS = 4; // personas en el mundial (pedido del usuario: hasta 4; los otros 12 los maneja la máquina)

// ---------------------------------------------------------------- La cancha (en metros)
// x: a lo ancho (0 = el medio del aro), y: altura, z: desde la línea de fondo hacia la cancha.
export type V3 = [number, number, number];
// (aro y pelota más grandes que los reales, a la escala de los luchadores: la pelota ocupa el ancho de los brazos)
export const HOOP = { x: 0, y: 3.05, z: 1.69, r: 0.34 }; // el centro del aro
export const BALL_R = 0.2;
export const BOARD = { z: 1.2, half: 0.915, bottom: 2.9, top: 3.97 }; // el tablero (la cara de adelante)
export const GRAV = 9.8;
export const THREE_R = 6.75; // la línea de triples
export const CORNER_X = 6.6; // los triples de las esquinas

export type Points = 2 | 3;
export type Side = 0 | 1 | 2; // 0 izquierda, 1 centro, 2 derecha
export type SpotId = 0 | 1 | 2 | 3 | 4 | 5; // 0-2: triples (izquierda, centro, derecha); 3-5: dobles
// points: la zona (2 = adentro de la línea, 3 = afuera: define el margen de acierto); value: lo que vale la canasta desde
// ese lugar; speed: la velocidad de la pelotita de la barra en ese lugar (pedido del usuario, 5/12/2026).
export interface Spot { id: SpotId; points: Points; side: Side; x: number; z: number; name: string; value: number; speed: number }
export const SIDE_NAMES = ['Izquierda', 'Centro', 'Derecha'] as const;
// Los seis lugares. Los triples, detrás de la línea de 6,75 m (6,6 m en las esquinas); los dobles, bien adentro.
export const SPOTS: Spot[] = [
  // triples de los costados: un poco más rápidos y valen 6; triple de frente: la velocidad de siempre y vale 3
  { id: 0, points: 3, side: 0, x: -6.85, z: 1.65, name: 'Esquina izquierda', value: 4, speed: 1.95 },
  { id: 1, points: 3, side: 1, x: 0, z: HOOP.z + 7.3, name: 'Triple del centro', value: 3, speed: 1.65 },
  { id: 2, points: 3, side: 2, x: 6.85, z: 1.65, name: 'Esquina derecha', value: 4, speed: 1.95 },
  // dobles de los costados: la velocidad de siempre y valen 2; doble de frente: más lento y vale 1
  { id: 3, points: 2, side: 0, x: -3.3, z: 3.7, name: 'Doble izquierdo', value: 2, speed: 1 },
  { id: 4, points: 2, side: 1, x: 0, z: HOOP.z + 4.3, name: 'Media distancia', value: 1, speed: 0.7 },
  { id: 5, points: 2, side: 2, x: 3.3, z: 3.7, name: 'Doble derecho', value: 2, speed: 1 },
];
export const spotOf = (points: Points, side: Side): Spot => SPOTS[(points === 3 ? 0 : 3) + side];
export const spotValue = (id: SpotId) => SPOTS[id].value;
export const hoopDistance = (s: { x: number; z: number }) => Math.hypot(s.x - HOOP.x, s.z - HOOP.z);

// ---------------------------------------------------------------- La barra de precisión
// La pelotita va de -1 (izquierda) a 1 (derecha) y rebota en las puntas. Su posición es una función del tiempo real
// (no de los cuadros dibujados): con el instante exacto de la pulsación se sabe dónde estaba.
export const BAR_TRAVERSE = 0.575 / 0.9; // segundos de punta a punta en un tiro de 2 (velocidad 1,0x; el doble de rápido desde la corrección 1; un 10% más lenta desde el 24/12/2026)
// La máquina se calibró con la barra de 0,575 s: sus errores de tiempo se estiran igual para que acierte lo mismo que antes.
const AI_TIME_SCALE = BAR_TRAVERSE / 0.575;
export const BAR_SPEED: Record<Points, number> = { 2: 1, 3: 1.65 }; // velocidades relativas de referencia (cada lugar tiene la suya: Spot.speed)
export interface Bar { t0: number; p0: number; dir: 1 | -1; speed: number }
export const barVelocity = (speed: number) => (2 * speed) / BAR_TRAVERSE; // unidades por segundo (la barra mide 2)
const mod = (a: number, n: number) => ((a % n) + n) % n;
const unfolded = (b: Bar, t: number) => mod(b.p0 + 1 + b.dir * barVelocity(b.speed) * Math.max(0, t - b.t0), 4);
export function barPosition(b: Bar, t: number): number { const s = unfolded(b, t); return s <= 2 ? s - 1 : 3 - s; }
export function barDirection(b: Bar, t: number): 1 | -1 { const s = unfolded(b, t); return (s < 2 ? b.dir : -b.dir) as 1 | -1; }
export const newBar = (t: number, points: Points, p0 = -1, speed = BAR_SPEED[points]): Bar => ({ t0: t, p0, dir: 1, speed });
// Cambia de velocidad sin saltos: sigue desde donde está, para el mismo lado.
export const reanchorBar = (b: Bar, t: number, speed: number): Bar => ({ t0: t, p0: barPosition(b, t), dir: barDirection(b, t), speed });

// ---------------------------------------------------------------- El evaluador de precisión
// precisionError = 0: la pelotita justo en el centro; 1: en una de las puntas.
export const precisionError = (ballX: number, centerX: number, halfBarWidth: number) => Math.min(1, Math.abs(ballX - centerX) / halfBarWidth);
export interface Thresholds { clean: number; soft: number; hard: number }
// Hasta clean: canasta limpia; hasta soft: entra con un rebote suave; hasta hard: entra con suspenso; más: falla.
export const PRECISION: Record<Points, Thresholds> = {
  2: { clean: 0.05, soft: 0.14, hard: 0.25 },
  3: { clean: 0.035, soft: 0.09, hard: 0.17 },
};
export type Grade = 'clean' | 'soft' | 'hard' | 'miss';
export function gradeOf(points: Points, error: number, table: Record<Points, Thresholds> = PRECISION): Grade {
  const th = table[points];
  if (error <= th.clean) return 'clean';
  if (error <= th.soft) return 'soft';
  if (error <= th.hard) return 'hard';
  return 'miss';
}
export const isMade = (g: Grade) => g !== 'miss';

// ---------------------------------------------------------------- La animación de cada resultado
// La animación se elige DESPUÉS de saber el resultado y nunca lo cambia: dentro de cada franja se varía según dónde
// quedó la pelotita y el número de tiro (así no todos los tiros se ven iguales).
export type ShotAnim =
  | 'swish' // limpia
  | 'frontRimIn' | 'backRimIn' | 'bankIn' // rebote suave
  | 'rimTwiceIn' | 'bankRimIn' | 'rollIn' // suspenso
  | 'rimOut' | 'backRimOut' | 'bankOut' | 'frontRimShort' | 'over' | 'wide' | 'airShort'; // fallos
export interface ShotPlan { anim: ShotAnim; sign: 1 | -1; miss: number }
// signed: la posición de la pelotita al pararla (-1..1); seed: algo que cambia en cada tiro (el número de tiro).
export function planShot(points: Points, signed: number, seed: number, bankOk = true): ShotPlan {
  const err = Math.min(1, Math.abs(signed)), grade = gradeOf(points, err), sign: 1 | -1 = signed < 0 ? -1 : 1, th = PRECISION[points];
  const pick = <T,>(list: T[]) => list[mod(Math.floor(seed), list.length)];
  if (grade === 'clean') return { anim: 'swish', sign, miss: 0 };
  if (grade === 'soft') return { anim: pick<ShotAnim>(bankOk ? ['frontRimIn', 'bankIn', 'backRimIn'] : ['frontRimIn', 'backRimIn']), sign, miss: 0 };
  if (grade === 'hard') return { anim: pick<ShotAnim>(bankOk ? ['rimTwiceIn', 'bankRimIn', 'rollIn'] : ['rimTwiceIn', 'rollIn']), sign, miss: 0 };
  // cuánto peor, más evidente: primero tiros que tocan el aro o el tablero, después los que quedan cortos o se van
  const miss = Math.min(1, (err - th.hard) / (1 - th.hard));
  if (miss < 0.16) return { anim: pick<ShotAnim>(bankOk ? ['rimOut', 'bankOut', 'backRimOut'] : ['rimOut', 'backRimOut']), sign, miss };
  if (miss < 0.42) return { anim: sign < 0 ? 'frontRimShort' : pick<ShotAnim>(['over', 'backRimOut']), sign, miss };
  return { anim: sign < 0 ? 'airShort' : 'wide', sign, miss };
}
export const animMade = (a: ShotAnim) => a === 'swish' || a.endsWith('In');

// ---------------------------------------------------------------- La trayectoria de la pelota
// Una lista de tramos: parábolas (con la gravedad) entre puntos de contacto elegidos para que coincidan con el
// resultado, y un tramo que gira sobre el aro (el suspenso). Si el tiro falla, la pelota nunca pasa por adentro del aro.
export type Contact = 'rim' | 'board' | 'net' | 'floor' | 'release';
export interface Seg { p0: V3; v0: V3; T: number; end?: Contact; roll?: { a0: number; a1: number; r: number; y: number; u: V3; w: V3 } }
export interface ShotPath { segs: Seg[]; duration: number; resolveAt: number; made: boolean; events: { t: number; type: Contact }[]; enterNet: number | null }
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const arc = (p0: V3, p1: V3, T: number, end?: Contact): Seg => ({ p0, v0: [(p1[0] - p0[0]) / T, (p1[1] - p0[1]) / T + 0.5 * GRAV * T, (p1[2] - p0[2]) / T], T, end });
export function segAt(s: Seg, t: number): V3 {
  if (s.roll) {
    const r = s.roll, k = Math.min(1, Math.max(0, t / s.T)), e = k * (2 - k); // se va frenando
    const a = r.a0 + (r.a1 - r.a0) * e, rr = r.r * (1 - 0.25 * k * k);
    return [HOOP.x + (Math.cos(a) * r.u[0] + Math.sin(a) * r.w[0]) * rr, r.y - 0.02 * k, HOOP.z + (Math.cos(a) * r.u[2] + Math.sin(a) * r.w[2]) * rr];
  }
  return [s.p0[0] + s.v0[0] * t, s.p0[1] + s.v0[1] * t - 0.5 * GRAV * t * t, s.p0[2] + s.v0[2] * t];
}
const segEnd = (s: Seg) => segAt(s, s.T);
export function ballAt(path: ShotPath, t: number): V3 {
  let tt = Math.max(0, t);
  for (const s of path.segs) { if (tt <= s.T) return segAt(s, tt); tt -= s.T; }
  const last = path.segs[path.segs.length - 1];
  return last ? segEnd(last) : [HOOP.x, BALL_R, HOOP.z];
}
// La pelota pica en el piso unas veces hacia dir (horizontal) y queda quieta.
function bounces(from: V3, dir: [number, number], h0: number, step0: number, n = 3): Seg[] {
  const out: Seg[] = []; let p: V3 = [from[0], BALL_R, from[2]], h = h0, step = step0;
  const l = Math.hypot(dir[0], dir[1]) || 1;
  for (let i = 0; i < n; i++) {
    const T = 2 * Math.sqrt((2 * h) / GRAV), q: V3 = [p[0] + (dir[0] / l) * step, BALL_R, p[2] + (dir[1] / l) * step];
    out.push(arc(p, q, T, 'floor')); p = q; h *= 0.42; step *= 0.55;
  }
  return out;
}
// Dónde suelta la pelota cada luchador (los grandotes desde más alto).
export function releasePoint(spot: Spot, char: CharId): V3 {
  const d = hoopDir(spot), h = PH * SIZE[char] * 1.08 + 0.3;
  return [spot.x + d[0] * 0.28, h, spot.z + d[1] * 0.28];
}
export const hoopDir = (s: { x: number; z: number }): [number, number] => { const dx = HOOP.x - s.x, dz = HOOP.z - s.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
export const bankAllowed = (s: { x: number; z: number }) => Math.abs(hoopDir(s)[1]) > 0.45; // de las esquinas no se puede usar el tablero
export function buildShotPath(release: V3, plan: ShotPlan): ShotPath {
  const H: V3 = [HOOP.x, HOOP.y, HOOP.z], dist = Math.hypot(H[0] - release[0], H[2] - release[2]);
  const dl = Math.hypot(H[0] - release[0], H[2] - release[2]) || 1, d: V3 = [(H[0] - release[0]) / dl, 0, (H[2] - release[2]) / dl];
  const l: V3 = [-d[2], 0, d[0]], sg = plan.sign, m = plan.miss, Tf = 0.78 + 0.055 * dist;
  // para los costados (afuera del aro) siempre hacia la cancha, nunca contra el tablero
  const sl = l[2] * sg < -0.2 ? -sg : sg;
  const C = (y: number): V3 => [H[0], y, H[2]];
  const rim = (a: number, lift = BALL_R * 0.78): V3 => [H[0] + (Math.cos(a) * d[0] + Math.sin(a) * l[0]) * HOOP.r, H[1] + lift, H[2] + (Math.cos(a) * d[2] + Math.sin(a) * l[2]) * HOOP.r];
  const boardX = Math.max(-0.35, Math.min(0.35, (release[0] - H[0]) * 0.07));
  const board = (lat: number, y: number): V3 => [H[0] + boardX + lat, y, BOARD.z + BALL_R];
  const floorAt = (p: V3): V3 => [p[0], BALL_R, Math.max(p[2], 2 * (HOOP.z + 0.25) - p[2])]; // (si quedaba detrás del tablero, del lado de la cancha)
  const segs: Seg[] = []; let enterNet: number | null = null, resolveAt = 0;
  const total = () => segs.reduce((s, x) => s + x.T, 0);
  const push = (s: Seg) => { segs.push(s); return segEnd(s); };
  // la red: entra por el centro, pasa la red (frenada) y cae al piso, debajo del aro
  const throughNet = (from: V3) => {
    enterNet = total(); resolveAt = enterNet;
    // (después de la red pica hacia la cancha, nunca contra el pie del aro)
    const dn: V3 = [d[0], 0, Math.abs(d[2])];
    const n = push(arc(from, [H[0] + dn[0] * 0.03, 2.45, H[2] + dn[2] * 0.03], 0.22, 'net'));
    const f = push(arc(n, floorAt(add(n, dn, 0.25)), 0.54, 'floor'));
    segs.push(...bounces(f, [dn[0], dn[2] + 0.35], 0.75, 0.45, 3));
  };
  const awayFrom = (from: V3, to: V3, T: number, h0: number, step: number) => {
    const f = push(arc(from, to, T, 'floor'));
    segs.push(...bounces(f, [to[0] - from[0], to[2] - from[2]], h0, step, 3));
  };
  switch (plan.anim) {
    case 'swish': throughNet(push(arc(release, C(H[1]), Tf))); break;
    case 'frontRimIn': { const a = push(arc(release, rim(Math.PI - sg * 0.25), Tf, 'rim')); throughNet(push(arc(a, C(H[1] - 0.05), 0.36))); break; }
    case 'backRimIn': { const a = push(arc(release, rim(sg * 0.3), Tf, 'rim')); throughNet(push(arc(a, C(H[1] - 0.05), 0.34))); break; }
    case 'bankIn': { const a = push(arc(release, board(sg * 0.08, 3.42), Tf, 'board')); throughNet(push(arc(a, C(H[1] - 0.04), 0.3))); break; }
    case 'rimTwiceIn': { const a = push(arc(release, rim(Math.PI - sg * 0.2), Tf, 'rim')); const b = push(arc(a, rim(sg * 0.15), 0.42, 'rim')); throughNet(push(arc(b, C(H[1] - 0.06), 0.3))); break; }
    case 'bankRimIn': { const a = push(arc(release, board(sg * 0.1, 3.38), Tf, 'board')); const b = push(arc(a, rim(sg * 0.2), 0.22, 'rim')); throughNet(push(arc(b, C(H[1] - 0.05), 0.34))); break; }
    case 'rollIn': {
      const a0 = sg * Math.PI * 0.5, a = push(arc(release, rim(a0), Tf, 'rim'));
      const roll: Seg = { p0: a, v0: [0, 0, 0], T: 1.05, end: 'rim', roll: { a0, a1: a0 + sg * Math.PI * 1.55, r: HOOP.r, y: a[1], u: d, w: l } };
      throughNet(push(arc(push(roll), C(H[1] - 0.12), 0.24)));
      break;
    }
    case 'rimOut': { const a = push(arc(release, rim(Math.PI + sl * 0.8), Tf, 'rim')); resolveAt = total() + 0.2; awayFrom(a, floorAt(add(add(H, d, -1.3), l, sl * 1.15)), 0.8, 0.55, 0.7); break; }
    case 'backRimOut': { const a = push(arc(release, rim(sg * 0.35), Tf, 'rim')); resolveAt = total() + 0.3; awayFrom(a, floorAt(add(add(H, d, -2.1), l, sl * 0.55)), 0.95, 0.6, 0.8); break; }
    case 'bankOut': {
      const lx = Math.sign(l[0] * sl) || sl; // pega en el tablero del mismo lado por el que se va
      const a = push(arc(release, board(lx * 0.42, 3.32), Tf, 'board')); const b = push(arc(a, rim(sl * (Math.PI / 2 + 0.25)), 0.24, 'rim'));
      resolveAt = total() + 0.15; awayFrom(b, floorAt(add(add(H, l, sl * 1.6), d, -0.35)), 0.7, 0.5, 0.6); break;
    }
    case 'frontRimShort': {
      const a = push(arc(release, add(C(H[1] - 0.06), d, -(HOOP.r + BALL_R * 0.95)), Tf * 0.97, 'rim'));
      resolveAt = total() + 0.15; awayFrom(a, floorAt(add(H, d, -(0.95 + m * 0.7))), 0.55, 0.45, 0.5); break;
    }
    case 'over': {
      if (bankAllowed({ x: release[0], z: release[2] })) {
        const a = push(arc(release, board(sg * 0.3, 3.78 + m * 0.12), Tf * 1.02, 'board'));
        resolveAt = total() + 0.2; awayFrom(a, floorAt(add(add(H, d, -1.1), l, sl * 1.35)), 0.75, 0.5, 0.6);
      } else { // de la esquina: pasa por encima del aro y cae del otro lado (hacia la cancha, lejos del tablero)
        const far = floorAt([H[0] + d[0] * (1.6 + m * 1.2), 0, H[2] + 0.45]);
        const a = push(arc(release, far, Tf * 1.28, 'floor')); resolveAt = total() * 0.72;
        segs.push(...bounces(a, [d[0], d[2]], 0.6, 0.6, 3));
      }
      break;
    }
    case 'wide': {
      const off = 0.62 + m * 0.85, w = add(C(H[1] - 0.05), l, sl * off);
      const a = push(arc(release, w, Tf)); resolveAt = total();
      awayFrom(a, floorAt(add(add(w, d, 0.15), l, sl * 0.3)), 0.55, 0.45, 0.5); break;
    }
    case 'airShort': {
      const k = 0.78 - m * 0.22, f = floorAt([release[0] + (H[0] - release[0]) * k, 0, release[2] + (H[2] - release[2]) * k]);
      const a = push(arc(release, f, Tf * 0.92, 'floor')); resolveAt = total();
      segs.push(...bounces(a, [d[0], d[2]], 0.55, 0.5, 3)); break;
    }
  }
  const events: ShotPath['events'] = []; let acc = 0;
  for (const s of segs) { acc += s.T; if (s.end) events.push({ t: acc, type: s.end }); }
  return { segs, duration: acc, resolveAt, made: animMade(plan.anim), events, enterNet };
}

// ---------------------------------------------------------------- El partido: turnos, puntos y desempates
export interface ShotRecord { points: Points; spot: SpotId; error: number; grade: Grade; made: boolean; tie: boolean }
export interface BPlayer { char: CharId; human: boolean; shots: ShotRecord[] }
export interface Game {
  players: BPlayer[]; regulation: number;
  phase: 'regulation' | 'tiebreak' | 'done';
  turn: number; // turnos reglamentarios jugados
  tie: { round: number; contenders: number[]; idx: number } | null; // muerte súbita: los empatados en el primer puesto
  winner: number | null;
}
export const pointsOf = (p: BPlayer) => p.shots.reduce((s, x) => s + (x.made ? spotValue(x.spot) : 0), 0); // (cada lugar vale lo suyo)
export const regularShots = (p: BPlayer) => p.shots.filter(s => !s.tie).length;
export function newGame(players: { char: CharId; human: boolean }[], regulation = REGULATION): Game {
  return { players: players.map(p => ({ ...p, shots: [] })), regulation, phase: 'regulation', turn: 0, tie: null, winner: null };
}
// A quién le toca: en los reglamentarios, J1 → J2 → … → J1; en la muerte súbita, uno de cada empatado por ronda.
export function currentShooter(g: Game): number | null {
  if (g.phase === 'done') return null;
  if (g.phase === 'tiebreak' && g.tie) return g.tie.contenders[g.tie.idx];
  return g.turn % g.players.length;
}
// Los participantes ordenados por puntos (si empatan, queda primero el de número más chico).
export function standings(g: Game): number[] { return g.players.map((_, i) => i).sort((a, b) => pointsOf(g.players[b]) - pointsOf(g.players[a]) || a - b); }
const leadersAmong = (g: Game, list: number[]) => { const top = Math.max(...list.map(i => pointsOf(g.players[i]))); return list.filter(i => pointsOf(g.players[i]) === top); };
// Anota el tiro del que le toca y pasa al siguiente. Nunca termina antes de los 10 de cada uno.
export function recordShot(g: Game, shot: Omit<ShotRecord, 'tie'>): Game {
  const who = currentShooter(g); if (who === null) return g;
  const p = g.players[who];
  if (g.phase === 'regulation') {
    p.shots.push({ ...shot, tie: false }); g.turn++;
    if (g.turn >= g.players.length * g.regulation) {
      const lead = leadersAmong(g, g.players.map((_, i) => i));
      if (lead.length === 1) { g.winner = lead[0]; g.phase = 'done'; }
      else { g.phase = 'tiebreak'; g.tie = { round: 1, contenders: lead, idx: 0 }; }
    }
    return g;
  }
  if (g.phase === 'tiebreak' && g.tie) {
    p.shots.push({ ...shot, tie: true }); g.tie.idx++;
    if (g.tie.idx >= g.tie.contenders.length) { // terminó la ronda: se comparan los puntos acumulados
      const lead = leadersAmong(g, g.tie.contenders);
      if (lead.length === 1) { g.winner = lead[0]; g.phase = 'done'; g.tie = { ...g.tie, idx: 0 }; }
      else g.tie = { round: g.tie.round + 1, contenders: lead, idx: 0 };
    }
  }
  return g;
}
// Cada lugar se puede usar 2 veces en los 10 reglamentarios (6 lugares × 2 = 12, alcanza siempre). En la muerte
// súbita se puede tirar de cualquier lugar otra vez.
export const MAX_PER_SPOT = 2;
export const spotUses = (p: BPlayer, spot: SpotId) => p.shots.filter(s => !s.tie && s.spot === spot).length;
export const spotBlocked = (g: Game, i: number, spot: SpotId) => g.phase === 'regulation' && spotUses(g.players[i], spot) >= MAX_PER_SPOT;
export const blockedSpots = (g: Game, i: number): SpotId[] => SPOTS.filter(s => spotBlocked(g, i, s.id)).map(s => s.id);
// El lugar libre más parecido al elegido: primero el mismo tipo (el lado más cercano), después el otro tipo.
export function nearestFree(g: Game, i: number, points: Points, side: Side): { points: Points; side: Side } {
  const order: Side[] = side === 1 ? [1, 0, 2] : side === 0 ? [0, 1, 2] : [2, 1, 0];
  for (const p of [points, points === 2 ? 3 : 2] as Points[]) for (const sd of order) if (!spotBlocked(g, i, spotOf(p, sd).id)) return { points: p, side: sd };
  return { points, side };
}
// Recorrido con ← →: los 6 lugares de izquierda a derecha por la cancha, sin importar si son dobles o triples
// (esquina izq., doble izq., doble de frente, triple de frente, doble der., esquina der.); da la vuelta en las puntas y
// saltea los lugares bloqueados del que tira.
export const NAV_ORDER: readonly SpotId[] = [0, 3, 4, 1, 5, 2];
export function navSpot(g: Game, i: number | null, from: SpotId, dir: -1 | 1): SpotId {
  const k = NAV_ORDER.indexOf(from);
  for (let s = 1; s < NAV_ORDER.length; s++) { const id = NAV_ORDER[(k + dir * s + NAV_ORDER.length * 2) % NAV_ORDER.length]; if (i === null || !spotBlocked(g, i, id)) return id; }
  return from;
}
// El primer lugar libre desde una punta (Q: desde la izquierda, E: desde la derecha).
export function edgeSpot(g: Game, i: number | null, dir: -1 | 1): SpotId | null {
  const list = dir === 1 ? NAV_ORDER : [...NAV_ORDER].reverse();
  return list.find(id => i === null || !spotBlocked(g, i, id)) ?? null;
}
export const remainingShots = (g: Game, i: number) => g.phase === 'regulation' ? g.regulation - regularShots(g.players[i]) : 1;
export const shotNumber = (g: Game, i: number) => g.phase === 'regulation' ? regularShots(g.players[i]) + 1 : g.players[i].shots.length + 1;

// ---------------------------------------------------------------- La máquina
// No elige si entra: elige tipo y lugar mirando solo el marcador, y simula cuándo aprieta el botón. El error de su
// pulsación (en segundos) sale de una distribución distinta según la dificultad; el resultado lo decide la barra.
export type Difficulty = 0 | 1 | 2;
export const DIFFICULTY_NAMES = ['Fácil', 'Normal', 'Difícil'] as const;
export interface AiProfile { sigma2: number; sigma3: number; lapse: number; p3: number; react: [number, number] }
// (calibrado con simulaciones: ver kombatBasket.test.ts)
export const AI: Record<Difficulty, AiProfile> = { // (la barra va al doble desde la corrección 1: errores en tiempo a la mitad)
  0: { sigma2: 0.084, sigma3: 0.071, lapse: 0.08, p3: 0.3, react: [0.45, 0.9] },
  1: { sigma2: 0.068, sigma3: 0.0565, lapse: 0.05, p3: 0.4, react: [0.4, 0.8] },
  2: { sigma2: 0.054, sigma3: 0.0415, lapse: 0.03, p3: 0.48, react: [0.35, 0.7] },
};
const gauss = (rand: () => number) => { let u = 0, v = 0; while (u === 0) u = rand(); while (v === 0) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// El próximo momento (>= tmin) en que la pelotita pasa por el centro.
export function nextCenterCrossing(b: Bar, tmin: number): number {
  const v = barVelocity(b.speed), u0 = b.p0 + 1, u = u0 + b.dir * v * Math.max(0, tmin - b.t0);
  const j = b.dir > 0 ? Math.ceil((u - 1) / 2) : Math.floor((u - 1) / 2);
  return b.t0 + Math.abs(1 + 2 * j - u0) / v;
}
// Cuándo aprieta la máquina (tiempo absoluto). now: cuando empieza a mirar la barra.
export function aiPressTime(b: Bar, now: number, points: Points, diff: Difficulty, rand: () => number): number {
  const prof = AI[diff], v = barVelocity(b.speed);
  const wait = prof.react[0] + rand() * (prof.react[1] - prof.react[0]); // tiempo de reacción variable
  let t = nextCenterCrossing(b, now + wait);
  const extra = rand(); if (extra < 0.3) t += 2 / v; if (extra < 0.08) t += 2 / v; // a veces deja pasar una o dos vueltas
  const form = 0.75 + rand() * 0.55; // el pulso de ese tiro
  let dt = gauss(rand) * (points === 3 ? prof.sigma3 : prof.sigma2) * form * AI_TIME_SCALE;
  if (rand() < prof.lapse) dt = (rand() < 0.5 ? -1 : 1) * (0.08 + rand() * 0.11) * AI_TIME_SCALE; // se apura o se duerme
  return Math.max(now + 0.25, t + dt);
}
// El tipo y el lugar: arriesga triples si va perdiendo y quedan pocos; si va ganando, se cuida con dobles.
export function aiChooseShot(g: Game, me: number, diff: Difficulty, rand: () => number, lastSide: Side | null = null): { points: Points; side: Side } {
  let p3 = AI[diff].p3;
  const mine = pointsOf(g.players[me]), best = Math.max(...g.players.map((p, i) => i === me ? -Infinity : pointsOf(p))), left = remainingShots(g, me);
  const behind = best - mine;
  if (g.phase === 'regulation') {
    if (behind > 2 * left) p3 = 1; // con dobles no llega (los dobles valen 2 como mucho)
    else if (behind > 0 && left <= 3) p3 += 0.35;
    else if (behind > 4) p3 += 0.15;
    else if (behind < -4) p3 -= 0.25;
  } else p3 = Math.max(0.15, p3 - 0.15); // en la muerte súbita, más dobles
  let points: Points = rand() < Math.min(1, Math.max(0, p3)) ? 3 : 2;
  // solo los lugares que todavía puede usar (dos tiros por lugar)
  const free = (pt: Points) => ([0, 1, 2] as Side[]).filter(sd => !spotBlocked(g, me, spotOf(pt, sd).id));
  if (!free(points).length) points = points === 3 ? 2 : 3;
  const sides = free(points); if (!sides.length) return { points, side: 1 };
  let side = sides[Math.min(sides.length - 1, Math.floor(rand() * sides.length))];
  if (side === lastSide && sides.length > 1 && rand() < 0.5) side = sides.filter(x => x !== lastSide)[Math.floor(rand() * (sides.length - 1))] ?? side;
  return { points, side };
}

// ---------------------------------------------------------------- Estadísticas
export interface Stats { points: number; att2: number; made2: number; att3: number; made3: number; pct: number; perfect: number; bestStreak: number }
export function statsOf(shots: ShotRecord[]): Stats {
  let streak = 0, best = 0;
  const s: Stats = { points: 0, att2: 0, made2: 0, att3: 0, made3: 0, pct: 0, perfect: 0, bestStreak: 0 };
  for (const x of shots) {
    if (x.points === 2) { s.att2++; if (x.made) s.made2++; } else { s.att3++; if (x.made) s.made3++; }
    if (x.made) { s.points += spotValue(x.spot); streak++; best = Math.max(best, streak); } else streak = 0;
    if (x.grade === 'clean') s.perfect++;
  }
  s.bestStreak = best; s.pct = shots.length ? Math.round(((s.made2 + s.made3) / shots.length) * 100) : 0;
  return s;
}

// ---------------------------------------------------------------- Las muertes (las de Kombat Penales)
// Todas las de Kombat Penales (explosión, incineración, violeta, ácido, hielo, cabeza gigante, cenizas y la pierna gigante
// que aplasta): se toma su misma lista, así si se agrega una muerte allá también aparece acá.
export const BASKET_DEATHS: PenDeathType[] = [...DEATH_TYPES];
// La pierna gigante sube después de aplastar: se espera a que se vaya (en las muertes completas).
export const deathTail = (type: PenDeathType) => (type === 'stomp' ? Math.max(DEATH_TAIL, DEATH_LENGTH - DEATH_AT.stomp + 0.2) : DEATH_TAIL);
// Al azar, sin repetir la anterior.
export function pickDeath(last: PenDeathType | null, rand: () => number): PenDeathType {
  const list = BASKET_DEATHS.filter(d => d !== last);
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
}
export const DEATH_TAIL = 1.4; // lo que se deja ver después del estallido (completa)
export const QUICK_DEATH_SPEED = 2.2; // muertes rápidas: la misma animación, más rápida y con menos espera
// Empieza una muerte en el contenedor de sangre (un PenMatch de Kombat Penales: así se usan sus mismos sistemas).
// x, y: los pies (en px del dibujo de Penales, 160 por metro); h: el alto del cuerpo.
export function startDeath(dm: PenMatch, side: 0 | 1, type: PenDeathType, h: number) {
  dm.lastDeath = type;
  dm.gore = { gibs: [], drops: [], stains: [] }; dm.sparks = []; dm.fragments = []; dm.screenBlood = [];
  dm.death = { type, side, keeper: false, at: 0, clock: dm.time, t: 0, finished: false, x: 0, y: 0, h };
}
// Avanza la muerte (lo mismo que hace Kombat Penales). Devuelve los momentos que suenan.
export function stepDeath(dm: PenMatch, dt: number): ('burn' | 'boom' | 'scream')[] {
  const out: ('burn' | 'boom' | 'scream')[] = [];
  dm.time += dt; dm.shake = Math.max(0, dm.shake - dt * 2.2); dm.flash = Math.max(0, dm.flash - dt * 2);
  const d = dm.death;
  if (d) d.t += dt;
  if (d && !d.finished) {
    const prev = d.t - dt;
    if (d.type === 'fire' && prev < 0.25 && d.t >= 0.25) out.push('burn');
    if (d.type === 'stomp' && prev < STOMP_SCREAM_AT && d.t >= STOMP_SCREAM_AT) out.push('scream'); // grita antes de que lo pise
    if (d.type === 'ash') for (let i = Math.floor(prev * 220); i < Math.floor(Math.min(d.t, DEATH_AT.ash) * 220); i++) {
      const r = dm.rand;
      dm.fragments.push({ kind: 'ash', x: d.x + (r() - 0.5) * d.h * 0.65, y: d.y - d.h * ashFront(i / 220), vx: 170 + r() * 400, vy: -25 - r() * 110, a: r() * 6, va: (r() - 0.5) * 5, size: 1 + r() * 9, t: 0, life: 1 });
    }
    if (d.t >= DEATH_AT[d.type]) {
      d.finished = true;
      if (d.type === 'ice') {
        const r = dm.rand;
        for (let i = 0; i < 24; i++) dm.fragments.push({ kind: 'ice', x: d.x + (r() - 0.5) * d.h * 0.5, y: d.y - r() * d.h, vx: (r() - 0.5) * 1200, vy: -180 - r() * 850, a: r() * 6, va: (r() - 0.5) * 15, size: d.h * (i < 14 ? 0.16 + r() * 0.14 : 0.085 + r() * 0.075), t: 0, life: 2.1 });
        dm.gore.stains.push({ x: d.x, y: d.y, r: 70 + r() * 30, seed: r() * 100, t: 0 }); dm.shake = 0.85;
      } else if (d.type !== 'acid' && d.type !== 'ash') {
        explode(dm, d.x, d.y, d.h, dm.chars[d.side], undefined, dm.humans[d.side]);
        if (d.type === 'stomp') { // aplastado: mucha más sangre y una mancha grande (como en Kombat Penales)
          const r = dm.rand;
          for (let i = 0; i < 520; i++) { const a = r() * Math.PI * 2, sp = 140 + r() * 1250; dm.gore.drops.push({ x: d.x, y: d.y, z: d.h * (0.25 + r() * 0.65), vx: Math.cos(a) * sp * 1.3, vy: Math.sin(a) * sp * 0.55 * 1.3, vz: 300 + r() * 1400, r: (1.2 + Math.pow(r(), 2) * 8) * 1.25 }); }
          dm.gore.stains.push({ x: d.x, y: d.y, r: 190 + r() * 70, seed: r() * 100, t: 0 });
        }
        if (d.type === 'head') { const skull = dm.gore.gibs.find(g => g.kind === 'skull'); if (skull) { skull.scale = (0.74 * 1.12 * 4.2 * (2.3 / 1.85) * SIZE[dm.chars[d.side]]) / (1.6 * 0.4); skull.profile = true; } }
        if (d.type === 'violet') { for (const g of dm.gore.gibs) { g.scale = 0.24; g.vx *= 0.55; g.vy *= 0.55; g.vz *= 0.55; } for (const s of dm.sparks) s.color = '#c86eff'; }
      }
      out.push('boom');
    }
  }
  updateGore(dm, dt);
  return out;
}
export const deathDone = (dm: PenMatch, tail = DEATH_TAIL) => !!dm.death && dm.death.finished && dm.death.t >= DEATH_AT[dm.death.type] + tail;
void ACID_GREEN_T;

// ---------------------------------------------------------------- El mundial (resultados simulados de los demás partidos)
export function basketScore(rand: () => number): [number, number] {
  const w = 12 + Math.floor(rand() * 16), l = Math.max(2, w - 1 - Math.floor(rand() * 10)); // (con los lugares de 1, 2, 3 y 4)
  return [w, l];
}
export const CPU_CHARS = CHAR_IDS;
