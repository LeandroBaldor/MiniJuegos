// Land of Fighters: los robots en 2D. Cada uno es el dibujo del usuario separado en piezas (ver
// scripts/land-fighters/cortar_robot.py). Usan las mismas poses y golpes que el Modelo, pero con sus propias medidas: acá se
// resuelve dónde van sus rodillas y codos. Siempre se arman mirando a la derecha; para el otro lado se da vuelta el dibujo.
import { Vector3 } from 'three';
import redUrl from './assets/fighters/red-destroyer.webp';
import red from './assets/fighters/red-destroyer.json';
import f11Url from './assets/fighters/f11-800.webp';
import f11 from './assets/fighters/f11-800.json';
import type { Sheets } from './landFightersModelo';
import type { Side, Skeleton } from './landFightersRig';

type P = [x: number, y: number];
type Atlas = Record<string, number[]>; // [x, y, ancho, alto] en la hoja y [x, y] en el dibujo original
export const ROBOT_PX = 560; // píxeles del dibujo por metro
// Todo en píxeles del dibujo original (los puntos, con la Y para abajo). `N` es el lado cercano a la cámara y `F` el lejano.
export interface Robot {
  url: string; atlas: Atlas;
  thigh: number; shin: number; ankle: number; upper: number; foreN: number; foreF: number; // largos (ankle: del piso al tobillo)
  toe: number; heel: number; // del tobillo a la punta y al talón
  k: { thigh: number; shin: number; foot: number; upper: number; foreN: number; foreF: number };
  core: [thigh: number, shin: number, upper: number, fore: number]; // el metal que se ve entre pieza y pieza
  packs: { far: string; near: string; over: boolean }; // lo que lleva en la espalda (`over`: el cercano va delante del torso)
  twist: [near: number, far: number]; // cuánto adelanta cada hombro al girar
  guard: P; // cuánto se baja y se abre la mano cercana en guardia (metros de la pose)
  at: { hipC: P; hipN: P; hipF: P; waist: P; neck: P; shN: P; shF: P; packN: P; packF: P; foot: P; thigh: [P, P]; shin: [P, P]; upper: [P, P]; foreN: [P, P]; foreF: [P, P] };
}
export const RED: Robot = {
  url: redUrl, atlas: red, thigh: 208, shin: 252, ankle: 220, upper: 185, foreN: 215, foreF: 245, toe: 300, heel: 102,
  k: { thigh: 1.1, shin: 1.3, foot: 1.05, upper: 1.08, foreN: 1.12, foreF: 1 }, core: [84, 70, 74, 60], packs: { far: 'podF', near: 'podN', over: true }, twist: [165, 100], guard: [-0.1, -0.17],
  at: {
    hipC: [680, 690], hipN: [600, 690], hipF: [765, 690], waist: [680, 585], neck: [672, 312], shN: [462, 368], shF: [846, 372], packN: [405, 262], packF: [836, 292], foot: [857, 1042],
    thigh: [[772, 672], [850, 850]], shin: [[850, 850], [855, 1033]], upper: [[436, 348], [312, 456]], foreN: [[312, 456], [238, 612]], foreF: [[856, 552], [1095, 598]],
  },
};
export const F11: Robot = {
  url: f11Url, atlas: f11, thigh: 216, shin: 244, ankle: 172, upper: 182, foreN: 190, foreF: 218, toe: 225, heel: 108,
  k: { thigh: 1.04, shin: 1.04, foot: 1, upper: 1.12, foreN: 1, foreF: 1 }, core: [58, 46, 48, 42], packs: { far: 'packF', near: 'packN', over: false }, twist: [120, 80], guard: [-0.2, -0.27],
  at: {
    hipC: [715, 595], hipN: [650, 600], hipF: [765, 605], waist: [700, 520], neck: [700, 238], shN: [560, 360], shF: [826, 368], packN: [470, 250], packF: [815, 290], foot: [815, 1060],
    thigh: [[752, 610], [778, 822]], shin: [[778, 822], [815, 1058]], upper: [[530, 352], [404, 442]], foreN: [[404, 442], [394, 604]], foreF: [[846, 526], [1040, 622]],
  },
};
const rot = ([x, y]: P, a: number): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]], sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), up = (p: P, o: P): P => [p[0] - o[0], o[1] - p[1]]; // del dibujo a "para arriba"
// Dos huesos en el plano: `side` 1 = la articulación queda a la izquierda de la línea que va de A a B.
export function bend2(a: P, b: P, l1: number, l2: number, side: 1 | -1): { mid: P; end: P } {
  const d = sub(b, a), full = Math.hypot(...d) || 1e-6, l = clamp(full, Math.abs(l1 - l2) + 40, (l1 + l2) * 0.998), u: P = [d[0] / full, d[1] / full];
  const k = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * side;
  return { mid: [a[0] + u[0] * k - u[1] * h, a[1] + u[1] * k + u[0] * h], end: [a[0] + u[0] * l, a[1] + u[1] * l] };
}
export interface RobotPose { hip: Record<Side, P>; knee: Record<Side, P>; ankle: Record<Side, P>; shoulder: Record<Side, P>; elbow: Record<Side, P>; fist: Record<Side, P>; foot: Record<Side, number>; waist: P; torso: number; hips: number; head: number; twist: number }
// De la pose del Modelo a las medidas del robot. `free`: cuánto está suelto cada pie (0 = apoyado); `wide`: abre la guardia.
export function robotPose(R: Robot, sk: Skeleton, face: 1 | -1, free: Record<Side, number>, wide: number): RobotPose {
  const ART = R.at, LEG = (R.thigh + R.shin) / 0.855; // píxeles por metro de la pose
  const at = (v: Vector3): P => [v.z, v.y], far: Side = face > 0 ? 'L' : 'R', F = new Vector3(0, 0, 1);
  const spine = sub(at(sk.neck.pos), at(sk.pelvis.pos)), torso = clamp(-(Math.atan2(spine[0], spine[1]) - 0.2) * 0.8, -0.75, 0.9), hips = torso * 0.45;
  const chest = F.clone().applyQuaternion(sk.chest.rot), twist = clamp(Math.sin(Math.atan2(chest.x * face, chest.z) + 0.56), -0.9, 0.9);
  const legsMid: P = [(sk.legL.pos.z + sk.legR.pos.z) / 2, (sk.legL.pos.y + sk.legR.pos.y) / 2], centre: P = [legsMid[0] * LEG + 55 * Math.max(0, twist), R.ankle + (legsMid[1] - 0.088) * LEG - 90 * Math.max(0, wide - 0.95)];
  const waist = add(centre, rot(up(ART.waist, ART.hipC), hips)), o = {} as Record<Side, P>;
  const out: RobotPose = { hip: { ...o }, knee: { ...o }, ankle: { ...o }, shoulder: { ...o }, elbow: { ...o }, fist: { ...o }, foot: { L: 0, R: 0 }, waist, torso, hips, head: 0, twist };
  for (const s of ['L', 'R'] as const) {
    const isFar = s === far, hip = add(centre, rot(up(isFar ? ART.hipF : ART.hipN, ART.hipC), hips)), foot = sk[`foot${s}`], ball = at(sk[`toes${s}`].pos), ankleH = at(foot.pos);
    // El pie apoyado: gira sobre la punta (o sobre el talón al pisar).
    const f = F.clone().applyQuaternion(foot.rot), pitch = clamp(Math.atan2(f.y, Math.max(0.35, Math.hypot(f.x, f.z))), -0.85, 0.35) * (f.y < 0 ? 0.5 : 0.8), x = (ball[0] - 0.125) * LEG * wide + (isFar ? 40 : -40) * (wide - 0.8), k = R.k.foot;
    const lift = Math.max(0, (pitch < 0 ? ball[1] - 0.022 : ankleH[1] - 0.088)) * LEG, pivot = pitch < 0 ? (R.toe - 15) * k : -R.heel * k;
    const planted = add([x + pivot, lift], rot([-pivot, R.ankle], pitch)), q = clamp(free[s], 0, 1);
    const loose = add(hip, [(ankleH[0] - legsMid[0]) * LEG, (ankleH[1] - legsMid[1]) * LEG]), goal: P = [planted[0] + (loose[0] - planted[0]) * q, planted[1] + (loose[1] - planted[1]) * q];
    const leg = bend2(hip, goal, R.thigh, R.shin, 1), shin = sub(leg.end, leg.mid);
    out.hip[s] = hip; out.knee[s] = leg.mid; out.ankle[s] = leg.end; out.foot[s] = pitch * (1 - q) + (Math.atan2(shin[0], -shin[1]) - 0.12) * q;
    const base = up(isFar ? ART.shF : ART.shN, ART.waist), sh = add(waist, rot([base[0] + twist * (isFar ? (twist > 0 ? -R.twist[1] : -25) : twist > 0 ? R.twist[0] : 40), base[1]], torso));
    const hand = sk[`hand${s}`].pos.clone().add(sk[`hand${s}`].pos.clone().sub(sk[`fore${s}`].pos).normalize().multiplyScalar(0.075)), h = sub(at(hand), at(sk[`arm${s}`].pos));
    const fore = isFar ? R.foreF : R.foreN, ARM = (R.upper + fore) / 0.62;
    // La guardia más baja y abierta que la del Modelo, para que se vea el pecho; al pegar va derecho.
    const g = 1 - clamp((Math.hypot(...h) - 0.42) / 0.14, 0, 1); h[0] += isFar ? 0 : R.guard[0] * g; h[1] += (isFar ? -0.17 : R.guard[1]) * g;
    const arm = bend2(sh, add(sh, [h[0] * ARM, h[1] * ARM]), R.upper, fore, h[0] >= 0 ? -1 : 1);
    out.shoulder[s] = sh; out.elbow[s] = arm.mid; out.fist[s] = arm.end;
  }
  const look = F.clone().applyQuaternion(sk.head.rot); out.head = torso * 0.35 + clamp(Math.asin(clamp(look.y, -1, 1)) + 0.1, -0.3, 0.3) * 0.6;
  return out;
}

export interface RobotPuppet { draw: (ctx: CanvasRenderingContext2D, pose: RobotPose, face: 1 | -1, dt: number) => void }
// `ctx` llega como para el Modelo: el origen en el piso, en metros y con la Y para arriba.
export function createRobot(R: Robot, sheets: Sheets): RobotPuppet {
  const ART = R.at;
  let sway = 0, swayV = 0, lastWaist: P | null = null, lastV: P = [0, 0];
  return { draw(ctx, m, face, dt) {
    // Lo que lleva en la espalda (lanzamisiles, alas) tiene peso: se mece cuando el cuerpo acelera o frena.
    if (dt > 0) {
      const v: P = lastWaist ? [(m.waist[0] - lastWaist[0]) / dt, (m.waist[1] - lastWaist[1]) / dt] : [0, 0], push = clamp((v[0] - lastV[0]) * 0.9 + (v[1] - lastV[1]) * 0.7, -500, 500);
      lastWaist = m.waist; lastV = v; swayV += (-170 * sway - 13 * swayV) * dt + push * 0.0022; sway = clamp(sway + swayV * dt, -0.16, 0.16);
    }
    const far: Side = face > 0 ? 'L' : 'R', near: Side = face > 0 ? 'R' : 'L';
    ctx.save(); ctx.scale(1 / ROBOT_PX, 1 / ROBOT_PX);
    const piece = (name: string, pin: P, p: P, angle: number, k = 1, dark = false) => {
      const [sx, sy, w, h, x, y] = R.atlas[name]; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); ctx.scale(k, -k);
      ctx.drawImage(dark ? sheets.far : sheets.lit, sx, sy, w, h, x - pin[0], y - pin[1], w, h); ctx.restore();
    };
// Una pieza de un punto a otro. `flip`: dada vuelta sobre su propio eje (el dorso de la mano queda arriba).
    const between = (name: string, [a, b]: [P, P], A: P, B: P, k: number, dark: boolean, flip = false) => {
      const u = up(b, a), v = sub(B, A), [sx, sy, w, h, x, y] = R.atlas[name]; ctx.save(); ctx.translate(A[0], A[1]); ctx.rotate(Math.atan2(v[1], v[0])); ctx.scale(k, flip ? -k : k); ctx.rotate(-Math.atan2(u[1], u[0])); ctx.scale(1, -1);
      ctx.drawImage(dark ? sheets.far : sheets.lit, sx, sy, w, h, x - a[0], y - a[1], w, h); ctx.restore();
    };
    // El hueso de metal que se ve entre pieza y pieza cuando se abren.
    const core = (a: P, b: P, w: number, dark: boolean) => { ctx.lineCap = 'round'; for (const [c, k] of dark ? [['#070607', 1], ['#1c191b', 0.78], ['#2b2627', 0.3]] as const : [['#0a0809', 1], ['#2b2628', 0.78], ['#4b4343', 0.3]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); } };
    const leg = (s: Side, dark: boolean) => {
      core(m.hip[s], m.knee[s], R.core[0], dark); core(m.knee[s], m.ankle[s], R.core[1], dark);
      between('thigh', ART.thigh, m.hip[s], m.knee[s], R.k.thigh, dark); between('shin', ART.shin, m.knee[s], m.ankle[s], R.k.shin, dark); piece('foot', ART.foot, m.ankle[s], m.foot[s], R.k.foot, dark);
    };
    const arm = (s: Side, dark: boolean) => { core(m.shoulder[s], m.elbow[s], R.core[2], dark); between('upN', ART.upper, m.shoulder[s], m.elbow[s], R.k.upper, dark); };
    const fore = (s: Side, dark: boolean) => { core(m.elbow[s], m.fist[s], R.core[3], dark); if (dark) between('foreF', ART.foreF, m.elbow[s], m.fist[s], R.k.foreF, true); else between('foreN', ART.foreN, m.elbow[s], m.fist[s], R.k.foreN, false, true); };
    const onTorso = (p: P): P => add(m.waist, rot(up(p, ART.waist), m.torso)), padTurn = (s: Side) => { const v = sub(m.elbow[s], m.shoulder[s]); return m.torso * 0.6 + clamp((Math.atan2(v[1], v[0]) + 1.9) * 0.3, -0.4, 0.55); };
    const packN = () => piece(R.packs.near, ART.packN, onTorso(R.packs.over ? ART.packN : [ART.packN[0] + 0.75 * R.twist[0] * Math.max(0, m.twist), ART.packN[1]]), m.torso + sway);
    piece(R.packs.far, ART.packF, onTorso(ART.packF), m.torso + sway * 0.8, 1, true); if (!R.packs.over) packN();
    arm(far, true); fore(far, true); piece('padF', ART.shF, m.shoulder[far], padTurn(far), 1.05, true);
    leg(far, true); leg(near, false);
    piece('torso', ART.waist, m.waist, m.torso); piece('pelvis', ART.hipC, add(m.waist, rot(up(ART.hipC, ART.waist), m.hips)), m.hips);
    piece('head', ART.neck, onTorso(ART.neck), m.head); if (R.packs.over) packN();
    arm(near, false); piece('padN', ART.shN, m.shoulder[near], padTurn(near), 1); fore(near, false);
    ctx.restore();
  } };
}
