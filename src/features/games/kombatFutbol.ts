// Kombat Football: un clon de Kombat Basket. Todo es igual (los diez lanzamientos de cada uno, los seis lugares, la
// barra de precisión, la máquina, el árbitro, las muertes, el ovni y el Mundial: se usa la misma lógica de
// kombatBasket.ts); lo único distinto es que en vez del aro y el tablero hay un arco de fútbol con su red.
// Acá están las medidas del arco y las trayectorias de la pelota hacia el arco para cada resultado (las mismas
// animaciones de Kombat Basket, traducidas: el aro pasa a ser los palos y el travesaño; el tablero, el otro palo).
// Lógica pura (sin dibujo): se puede probar sin navegador.
import { BALL_R, GRAV, animMade, type Seg, type ShotPath, type ShotPlan, type Spot, type V3 } from './kombatBasket';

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
function inside(release: V3, sg: 1 | -1, y: number, back = 0.55): V3 {
  const z = GOAL.z - back;
  let x = Math.max(-POST_X + 0.6, Math.min(POST_X - 0.6, sg * 0.9 - release[0] * 0.12));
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
// Un remate de Kombat Basket traducido al arco. Mismo plan (la animación ya decidida por la barra) → otro recorrido.
export function buildShotPath(release: V3, plan: ShotPlan): ShotPath {
  const sg = plan.sign, m = plan.miss, dist = Math.hypot(release[0], release[2] - GOAL.z);
  const Tf = 0.64 + 0.045 * dist; // (un poco más tendido que al aro)
  const near: 1 | -1 = release[0] === 0 ? sg : (Math.sign(release[0]) as 1 | -1); // el palo de su lado
  const out: 1 | -1 = sg; // para qué lado se va un remate que falla
  const segs: Seg[] = []; let enterNet: number | null = null, resolveAt = 0;
  const total = () => segs.reduce((s, x) => s + x.T, 0);
  const push = (s: Seg) => { segs.push(s); return segEnd(s); };
  const post = (side: 1 | -1, y: number): V3 => [side * (POST_X - BALL_R - 0.02), y, GOAL.z + BALL_R * 0.6]; // pega en el palo (del lado de adentro)
  const bar = (x: number, under = true): V3 => [x, under ? GOAL.h - BALL_R - 0.02 : GOAL.h + BALL_R * 0.9, GOAL.z + 0.02]; // pega en el travesaño
  // entra: va a la red (se frena y se infla), cae adentro del arco y pica un poco
  const intoNet = (from: V3, to: V3, T: number) => {
    T = underBar(from, to, T);
    const t0 = total(); const n = push(arc(from, to, T, 'net'));
    enterNet = t0 + T * 0.82; resolveAt = enterNet;
    const f = push(arc(n, [n[0] * 0.95, BALL_R, Math.max(GOAL.z - GOAL.depth + 0.35, n[2] - 0.15)], 0.32, 'floor'));
    segs.push(...bounces(f, [0, 1], 0.28, 0.12, 2));
  };
  // se va: cae al piso hacia `to` y pica
  const away = (from: V3, to: V3, T: number, h0: number, step: number) => {
    const f = push(arc(from, to, T, 'floor'));
    segs.push(...bounces(f, [to[0] - from[0], to[2] - from[2]], h0, step, 3));
  };
  const xIn = inside(release, sg, 1).at(0)!;
  switch (plan.anim) {
    case 'swish': intoNet(release, inside(release, sg, 1.3), Tf); break; // al ángulo, limpio
    case 'frontRimIn': { const a = push(arc(release, post(near, 1.1), Tf, 'rim')); intoNet(a, inside(a, (-near) as 1 | -1, 0.7, 0.6), 0.34); break; } // palo de su lado y adentro
    case 'backRimIn': { const a = push(arc(release, bar(xIn), Tf, 'rim')); intoNet(a, [a[0] * 0.85, 0.6, GOAL.z - 0.55], 0.3); break; } // travesaño de abajo y adentro
    case 'bankIn': { const a = push(arc(release, post((-near) as 1 | -1, 1.25), Tf, 'rim')); intoNet(a, [a[0] * 0.5, 0.65, GOAL.z - 0.5], 0.3); break; } // palo de lejos y adentro
    case 'rimTwiceIn': { const a = push(arc(release, post(near, 1.5), Tf, 'rim')); const b = push(arc(a, post((-near) as 1 | -1, 1.0), 0.42, 'rim')); intoNet(b, [b[0] * 0.4, 0.55, GOAL.z - 0.5], 0.3); break; } // palo, palo y adentro
    case 'bankRimIn': { const a = push(arc(release, bar(xIn * 0.6), Tf, 'rim')); const b = push(arc(a, post(near, 0.9), 0.24, 'rim')); intoNet(b, [b[0] * 0.5, 0.55, GOAL.z - 0.5], 0.32); break; } // travesaño, palo y adentro
    case 'rollIn': { // el suspenso: pega arriba del travesaño, pica en la línea y entra despacito
      const a = push(arc(release, bar(xIn * 0.5, false), Tf, 'rim'));
      const b = push(arc(a, [a[0], BALL_R, GOAL.z + 0.32], 0.62, 'floor'));
      const c = push(arc(b, [b[0], BALL_R, GOAL.z + 0.05], 0.36, 'floor'));
      intoNet(c, [c[0] * 0.9, BALL_R + 0.05, GOAL.z - 0.6], 0.55);
      break;
    }
    case 'rimOut': { const a = push(arc(release, post(near, 1.2), Tf, 'rim')); resolveAt = total() + 0.2; away(a, [near * (POST_X + 1.3), BALL_R, GOAL.z + 1.4], 0.75, 0.5, 0.7); break; } // palo y afuera
    case 'backRimOut': { const a = push(arc(release, bar(xIn, false), Tf, 'rim')); resolveAt = total() + 0.25; away(a, [a[0] * 1.1, BALL_R, GOAL.z + 1.9], 0.85, 0.55, 0.8); break; } // travesaño y afuera (para la cancha)
    case 'bankOut': { const a = push(arc(release, post((-near) as 1 | -1, 1.4), Tf, 'rim')); resolveAt = total() + 0.15; away(a, [-near * (POST_X + 1.4), BALL_R, GOAL.z + 0.8], 0.7, 0.5, 0.6); break; } // palo de lejos y afuera
    case 'frontRimShort': { // pica antes del arco, se va contra el palo y afuera
      const f = push(arc(release, [near * (POST_X - 0.4), BALL_R, GOAL.z + 0.9 + m * 0.5], Tf * 0.95, 'floor'));
      const a = push(arc(f, [near * (POST_X - BALL_R), 0.5, GOAL.z + BALL_R], 0.3, 'rim'));
      resolveAt = total() + 0.15; away(a, [near * (POST_X + 1.0), BALL_R, GOAL.z + 1.2], 0.5, 0.4, 0.5); break;
    }
    case 'over': { // por arriba del travesaño: cae detrás del arco
      const top: V3 = [xIn * 0.7, GOAL.h + 0.55 + m * 0.9, GOAL.z];
      const a = push(arc(release, add(top, [0, 0, -0.01]), Tf * 1.02)); resolveAt = total();
      away(a, [a[0] * 1.1, BALL_R, GOAL.z - GOAL.depth - 1.0 - m], 0.55, 0.45, 0.6); break;
    }
    case 'wide': { // al costado del palo: sigue de largo detrás de la línea
      const w: V3 = [out * (POST_X + 0.55 + m * 0.9), 0.9 + m * 0.5, GOAL.z];
      const a = push(arc(release, w, Tf)); resolveAt = total();
      away(a, [w[0] + out * 0.4, BALL_R, GOAL.z - 1.3], 0.45, 0.4, 0.5); break;
    }
    case 'airShort': { // corta: pica antes y se queda
      const k = 0.78 - m * 0.22, f: V3 = [release[0] * (1 - k), BALL_R, release[2] + (GOAL.z + 0.4 - release[2]) * k];
      const a = push(arc(release, f, Tf * 0.92, 'floor')); resolveAt = total();
      segs.push(...bounces(a, [-release[0], GOAL.z - release[2]], 0.5, 0.45, 3)); break;
    }
  }
  const events: ShotPath['events'] = []; let acc = 0;
  for (const s of segs) { acc += s.T; if (s.end) events.push({ t: acc, type: s.end }); }
  return { segs, duration: acc, resolveAt, made: animMade(plan.anim), events, enterNet };
}
