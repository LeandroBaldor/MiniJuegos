// Kombat Football: un clon de Kombat Basket. Todo es igual (los diez lanzamientos de cada uno, los seis lugares, la
// barra de precisión, la máquina, el árbitro, las muertes, el ovni y el Mundial: se usa la misma lógica de
// kombatBasket.ts); lo único distinto es que en vez del aro y el tablero hay un arco de fútbol con su red.
// Acá están las medidas del arco, la pelota en los pies, el arquero y el remate para cada resultado (que sale de la
// franja de la barra donde quedó la pelotita: ver futbolOutcome).
// Lógica pura (sin dibujo): se puede probar sin navegador.
import { BALL_R, GRAV, type Grade, type Seg, type ShotPath, type ShotPlan, type Spot, type V3 } from './kombatBasket';

// ---------------------------------------------------------------- La pelota en los pies
// El luchador lleva la pelota en los pies (adelante, hacia el arco) y la patea desde ahí (en vez de tirarla con las manos).
export const FOOT_AHEAD = 0.42, FOOT_SIDE = 0.3; // qué tan adelante del luchador va la pelota, y corrida al pie que patea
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
export const footRelease = (spot: Spot): V3 => ballAtFeet(spot.x, spot.z, 0.02);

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
// La pelota pica en el piso unas veces hacia dir y queda quieta.
function bounces(from: V3, dir: [number, number], h0: number, step0: number, n = 3): Seg[] {
  const out: Seg[] = []; let p: V3 = [from[0], BALL_R, from[2]], h = h0, step = step0;
  const l = Math.hypot(dir[0], dir[1]) || 1;
  for (let i = 0; i < n; i++) {
    const T = 2 * Math.sqrt((2 * h) / GRAV), q: V3 = [p[0] + (dir[0] / l) * step, BALL_R, p[2] + (dir[1] / l) * step];
    out.push(arc(p, q, T, 'floor')); p = q; h *= 0.42; step *= 0.55;
  }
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
// ---------------------------------------------------------------- El arquero y el resultado de cada remate
// El arquero es el mismo luchador que el rival (el que patea después). El resultado sale de dónde quedó la pelotita de
// la barra (las franjas de Kombat Basket):
//   negra (fuera de las franjas) → la pelota va afuera del arco;
//   naranja → el arquero la tapa;
//   amarilla → 50 % gol, 50 % el arquero la tapa tirándose fuerte;
//   verde → remate fuerte: gol seguro.
export type Outcome = 'goal' | 'save' | 'out';
export function futbolOutcome(grade: Grade, roll: number): Outcome {
  if (grade === 'clean') return 'goal';
  if (grade === 'soft') return roll < 0.5 ? 'goal' : 'save';
  if (grade === 'hard') return 'save';
  return 'out';
}
export const KEEPER_Z = GOAL.z + 0.32; // el arquero se para un poco adelante de la línea
export const KEEPER_REACH = 1.1; // tirado de costado, las manos quedan así de lejos de donde está (a lo ancho)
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
    const t0 = total(); const n = push(arc(from, to, T, 'net'));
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
    if (grade === 'soft') { // se tira fuerte y la saca: la pelota sale despedida al costado (al córner)
      const y = high ? 1.6 : 0.6, aim: V3 = [sg * (POST_X - 0.7), y, KEEPER_Z];
      const T = Math.max(0.48, dist(aim) / 13.5), side = (Math.sign(aim[0] - x0) || sg) as 1 | -1;
      const h = push(arc(release, aim, T, 'board')); resolveAt = total() + 0.12;
      const f = push(arc(h, [side * (POST_X + 1.6), BALL_R, GOAL.z + 1.4], 0.55, 'floor'));
      segs.push(...bounces(f, [side, 0.6], 0.4, 0.6, 3));
      keeper = { x0, x: aim[0] - side * KEEPER_REACH, y, at: 0.03, dur: T - 0.02, dive: 'strong', save: true, hold: false, side }; // (las manos llegan justo a la pelota)
    } else { // naranja: va hacia el arquero, da un paso y la agarra (se queda con ella)
      const y = high ? 1.3 : 0.9, hands: V3 = [x0 + sg * 0.55, y, KEEPER_Z + 0.25];
      const T = Math.max(0.55, dist(hands) / 11);
      push(arc(release, hands, T, 'board')); resolveAt = total(); // (queda en sus manos)
      keeper = { x0, x: hands[0], y, at: 0.05, dur: T * 0.8, dive: 'step', save: true, hold: true, side: sg };
    }
  } else { // negra: afuera del arco (por arriba o al costado)
    const m = plan.miss, xIn = inside(release, sg, 1).at(0)!;
    if (((seed >> 2) & 1) === 1 && m < 0.6) {
      const top: V3 = [xIn * 0.7, GOAL.h + 0.55 + m * 0.9, GOAL.z];
      const a = push(arc(release, add(top, [0, 0, -0.01]), Math.max(0.55, dist(top) / 12))); resolveAt = total();
      const f = push(arc(a, [a[0] * 1.1, BALL_R, GOAL.z - GOAL.depth - 1.0 - m], 0.55, 'floor')); segs.push(...bounces(f, [a[0] * 0.1, -1], 0.45, 0.6, 3));
    } else {
      const w: V3 = [sg * (POST_X + 0.55 + m * 0.9), 0.5 + m * 0.6, GOAL.z];
      const a = push(arc(release, w, Math.max(0.5, dist(w) / 12.5))); resolveAt = total();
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
