// Land of Fighters: el Mecha Rojo en 2D. Es el dibujo del usuario separado en piezas (`mecha-rojo.webp`, ver
// scripts/land-fighters/cortar_mecha.py). Usa las mismas poses que el Modelo, pero con sus propias medidas: acá se resuelve
// dónde van sus rodillas y codos. Siempre se arma mirando a la derecha; para el otro lado se da vuelta.
import { Vector3 } from 'three';
import atlasUrl from './assets/fighters/mecha-rojo.webp';
import atlas from './assets/fighters/mecha-rojo.json';
import type { Sheets } from './landFightersModelo';
import type { Side, Skeleton } from './landFightersRig';

export { atlasUrl as mechaUrl };
type Piece = keyof typeof atlas;
type P = [x: number, y: number];
export const MECHA_PX = 560; // píxeles del dibujo por metro: mide unos 2,1 m hasta la cabeza y 2,4 m con los lanzamisiles
// Medidas en píxeles del dibujo original (los puntos, con la Y para abajo; lo demás, para arriba).
const THIGH = 208, SHIN = 252, ANKLE = 220, FOOT_K = 1.05, UPPER = 180, FORE = 245;
const LEG = (THIGH + SHIN) / 0.855, ARM = (UPPER + FORE) / 0.62; // píxeles por metro de la pose
const ART = {
  hipC: [680, 690] as P, hipN: [600, 690] as P, hipF: [765, 690] as P, waist: [680, 585] as P, neck: [672, 312] as P, shN: [462, 368] as P, shF: [846, 372] as P, podN: [405, 262] as P, podF: [836, 292] as P,
  thigh: [[772, 672], [850, 850]] as [P, P], shin: [[850, 850], [855, 1033]] as [P, P], foot: [857, 1042] as P, upper: [[436, 348], [312, 456]] as [P, P], fore: [[856, 552], [1095, 598]] as [P, P],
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
export interface MechaPose { hip: Record<Side, P>; knee: Record<Side, P>; ankle: Record<Side, P>; shoulder: Record<Side, P>; elbow: Record<Side, P>; fist: Record<Side, P>; foot: Record<Side, number>; waist: P; torso: number; hips: number; head: number; twist: number }
// De la pose del Modelo a las medidas del mecha. `free`: cuánto está suelto cada pie (0 = apoyado); `wide`: abre la guardia.
export function mechaPose(sk: Skeleton, face: 1 | -1, free: Record<Side, number>, wide: number): MechaPose {
  const at = (v: Vector3): P => [v.z, v.y], far: Side = face > 0 ? 'L' : 'R', F = new Vector3(0, 0, 1);
  const spine = sub(at(sk.neck.pos), at(sk.pelvis.pos)), torso = clamp(-(Math.atan2(spine[0], spine[1]) - 0.2) * 0.8, -0.75, 0.9), hips = torso * 0.45;
  const chest = F.clone().applyQuaternion(sk.chest.rot), twist = clamp(Math.sin(Math.atan2(chest.x * face, chest.z) + 0.56), -0.9, 0.9);
  const legsMid: P = [(sk.legL.pos.z + sk.legR.pos.z) / 2, (sk.legL.pos.y + sk.legR.pos.y) / 2], centre: P = [legsMid[0] * LEG + 55 * Math.max(0, twist), ANKLE + (legsMid[1] - 0.088) * LEG - 90 * Math.max(0, wide - 0.95)];
  const waist = add(centre, rot(up(ART.waist, ART.hipC), hips)), o = {} as Record<Side, P>;
  const out: MechaPose = { hip: { ...o }, knee: { ...o }, ankle: { ...o }, shoulder: { ...o }, elbow: { ...o }, fist: { ...o }, foot: { L: 0, R: 0 }, waist, torso, hips, head: 0, twist };
  for (const s of ['L', 'R'] as const) {
    const isFar = s === far, hip = add(centre, rot(up(isFar ? ART.hipF : ART.hipN, ART.hipC), hips)), foot = sk[`foot${s}`], ball = at(sk[`toes${s}`].pos), ankleH = at(foot.pos);
    // El pie apoyado: gira sobre la punta (o sobre el talón al pisar).
    const f = F.clone().applyQuaternion(foot.rot), pitch = clamp(Math.atan2(f.y, Math.max(0.35, Math.hypot(f.x, f.z))), -0.85, 0.35) * (f.y < 0 ? 0.5 : 0.8), x = (ball[0] - 0.125) * LEG * wide + (isFar ? 40 : -40) * (wide - 0.8), k = FOOT_K;
    const lift = Math.max(0, (pitch < 0 ? ball[1] - 0.022 : ankleH[1] - 0.088)) * LEG, pivot = pitch < 0 ? 285 * k : -97 * k;
    const planted = add([x + pivot, lift], rot([-pivot, ANKLE], pitch)), q = clamp(free[s], 0, 1);
    const loose = add(hip, [(ankleH[0] - legsMid[0]) * LEG, (ankleH[1] - legsMid[1]) * LEG]), goal: P = [planted[0] + (loose[0] - planted[0]) * q, planted[1] + (loose[1] - planted[1]) * q];
    const leg = bend2(hip, goal, THIGH, SHIN, 1), shin = sub(leg.end, leg.mid);
    out.hip[s] = hip; out.knee[s] = leg.mid; out.ankle[s] = leg.end; out.foot[s] = pitch * (1 - q) + (Math.atan2(shin[0], -shin[1]) - 0.12) * q;
    const base = up(isFar ? ART.shF : ART.shN, ART.waist), sh = add(waist, rot([base[0] + twist * (isFar ? (twist > 0 ? -100 : -25) : twist > 0 ? 165 : 40), base[1]], torso));
    const hand = sk[`hand${s}`].pos.clone().add(sk[`hand${s}`].pos.clone().sub(sk[`fore${s}`].pos).normalize().multiplyScalar(0.075)), h = sub(at(hand), at(sk[`arm${s}`].pos));
    // La guardia más baja y abierta que la del Modelo, para que se vea el pecho; al pegar va derecho.
    const g = 1 - clamp((Math.hypot(...h) - 0.42) / 0.14, 0, 1); h[1] -= 0.17 * g; if (!isFar) h[0] -= 0.1 * g;
    const arm = bend2(sh, add(sh, [h[0] * ARM, h[1] * ARM]), UPPER, FORE, h[0] >= 0 ? -1 : 1);
    out.shoulder[s] = sh; out.elbow[s] = arm.mid; out.fist[s] = arm.end;
  }
  const look = F.clone().applyQuaternion(sk.head.rot); out.head = torso * 0.35 + clamp(Math.asin(clamp(look.y, -1, 1)) + 0.1, -0.3, 0.3) * 0.6;
  return out;
}

export interface Mecha { draw: (ctx: CanvasRenderingContext2D, pose: MechaPose, face: 1 | -1, dt: number) => void }
// `ctx` llega como para el Modelo: el origen en el piso, en metros y con la Y para arriba.
export function createMecha(sheets: Sheets): Mecha {
  let sway = 0, swayV = 0, lastWaist: P | null = null, lastV: P = [0, 0];
  return { draw(ctx, m, face, dt) {
    // Los lanzamisiles tienen peso: se mecen cuando el cuerpo acelera o frena.
    if (dt > 0) {
      const v: P = lastWaist ? [(m.waist[0] - lastWaist[0]) / dt, (m.waist[1] - lastWaist[1]) / dt] : [0, 0], push = clamp((v[0] - lastV[0]) * 0.9 + (v[1] - lastV[1]) * 0.7, -500, 500);
      lastWaist = m.waist; lastV = v; swayV += (-170 * sway - 13 * swayV) * dt + push * 0.0022; sway = clamp(sway + swayV * dt, -0.16, 0.16);
    }
    const far: Side = face > 0 ? 'L' : 'R', near: Side = face > 0 ? 'R' : 'L';
    ctx.save(); ctx.scale(1 / MECHA_PX, 1 / MECHA_PX);
    const piece = (name: Piece, pin: P, p: P, angle: number, k = 1, dark = false) => {
      const [sx, sy, w, h, x, y] = atlas[name]; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); ctx.scale(k, -k);
      ctx.drawImage(dark ? sheets.far : sheets.lit, sx, sy, w, h, x - pin[0], y - pin[1], w, h); ctx.restore();
    };
    const between = (name: Piece, [a, b]: [P, P], A: P, B: P, k: number, dark: boolean) => { const u = up(b, a), v = sub(B, A); piece(name, a, A, Math.atan2(v[1], v[0]) - Math.atan2(u[1], u[0]), k, dark); };
    // El hueso de metal que se ve entre pieza y pieza cuando se abren.
    const core = (a: P, b: P, w: number, dark: boolean) => { ctx.lineCap = 'round'; for (const [c, k] of dark ? [['#070607', 1], ['#1c191b', 0.78], ['#2b2627', 0.3]] as const : [['#0a0809', 1], ['#2b2628', 0.78], ['#4b4343', 0.3]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); } };
    const leg = (s: Side, dark: boolean) => {
      core(m.hip[s], m.knee[s], 84, dark); core(m.knee[s], m.ankle[s], 70, dark);
      between('thigh', ART.thigh, m.hip[s], m.knee[s], 1.1, dark); between('shin', ART.shin, m.knee[s], m.ankle[s], 1.3, dark); piece('foot', ART.foot, m.ankle[s], m.foot[s], FOOT_K, dark);
    };
    const arm = (s: Side, dark: boolean) => { core(m.shoulder[s], m.elbow[s], 74, dark); between('upN', ART.upper, m.shoulder[s], m.elbow[s], 1.08, dark); };
    const fore = (s: Side, dark: boolean) => { core(m.elbow[s], m.fist[s], 60, dark); between('foreF', ART.fore, m.elbow[s], m.fist[s], dark ? 1 : 1.08, dark); };
    const onTorso = (p: P): P => add(m.waist, rot(up(p, ART.waist), m.torso)), padTurn = (s: Side) => { const v = sub(m.elbow[s], m.shoulder[s]); return m.torso * 0.6 + clamp((Math.atan2(v[1], v[0]) + 1.9) * 0.3, -0.4, 0.55); };
    piece('podF', ART.podF, onTorso(ART.podF), m.torso + sway * 0.8, 1, true);
    arm(far, true); fore(far, true); piece('padF', ART.shF, m.shoulder[far], padTurn(far), 1.05, true);
    leg(far, true); leg(near, false);
    piece('torso', ART.waist, m.waist, m.torso); piece('pelvis', ART.hipC, add(m.waist, rot(up(ART.hipC, ART.waist), m.hips)), m.hips);
    piece('head', ART.neck, onTorso(ART.neck), m.head); piece('podN', ART.podN, onTorso(ART.podN), m.torso + sway);
    arm(near, false); piece('padN', ART.shN, m.shoulder[near], padTurn(near), 1); fore(near, false);
    ctx.restore();
  } };
}
