// Land of Fighters: el esqueleto y la animación del luchador.
//
// Cada cuadro se arma una POSE (dónde están la cadera, las manos y los pies, cuánto giran la cadera y el pecho…) y de
// ahí salen los huesos. Los codos y las rodillas los resuelve `limb` (cinemática inversa): solo se doblan para su lado y
// el pie apoyado no se corre. Las poses están escritas mirando al rival con la pierna izquierda adelante, con el
// luchador mirando a +Z, su izquierda en +X y la altura en +Y. Al mirar para el otro lado se usa la pose espejada.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLAME, LASER, VOLLEYS } from './landFightersPowers';
import { CROUCH_T, JUMP_V, LAND_T, MOVES, isKick, isLow, isBuff, isPower, isPunch, isTriple, slides, type Fighter, type Hurt, type Move } from './landFighters';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
type V3 = [number, number, number];

// ------------------------------------------------------------------ El esqueleto en reposo (lado izquierdo; el derecho es el espejo)
export const REST = {
  pelvis: V(0, 0.98, 0), spine: V(0, 1.06, -0.005), chest: V(0, 1.21, -0.012), neck: V(0, 1.485, -0.028), head: V(0, 1.585, -0.008),
  shoulder: V(0.182, 1.432, -0.018), elbow: V(0.368, 1.21, -0.026), wrist: V(0.52, 1.004, 0.022), knuckle: V(0.572, 0.931, 0.038),
  hip: V(0.092, 0.935, 0), knee: V(0.112, 0.505, 0.012), ankle: V(0.12, 0.088, -0.02), ball: V(0.132, 0.022, 0.105), toe: V(0.136, 0.018, 0.185),
};
export const SIDES = ['L', 'R'] as const;
export type Side = (typeof SIDES)[number];
const TORSO = ['pelvis', 'spine', 'chest', 'neck', 'head'] as const;
// `U` (upper): la mitad de arriba de cada hueso largo, que acompaña el movimiento sin girar sobre sí misma. Así la piel no se retuerce.
export const LIMB = ['armU', 'arm', 'foreU', 'fore', 'hand', 'legU', 'leg', 'shin', 'foot', 'toes'] as const;
export type LimbBone = (typeof LIMB)[number];
export type BoneName = (typeof TORSO)[number] | `${LimbBone}${Side}`;
export const BONES: BoneName[] = [...TORSO, ...SIDES.flatMap(s => LIMB.map(b => `${b}${s}` as BoneName))];
const LIMB_AT: Record<LimbBone, keyof typeof REST> = { armU: 'shoulder', arm: 'shoulder', foreU: 'elbow', fore: 'elbow', hand: 'wrist', legU: 'hip', leg: 'hip', shin: 'knee', foot: 'ankle', toes: 'ball' };
export const restOf = (b: BoneName): Vector3 => {
  if (b in REST) return REST[b as 'pelvis'].clone();
  const v = REST[LIMB_AT[b.slice(0, -1) as LimbBone]].clone(); if (b.endsWith('R')) v.x *= -1; return v;
};
const len = (a: Vector3, b: Vector3) => a.distanceTo(b);
export const LEN = { arm: len(REST.shoulder, REST.elbow), fore: len(REST.elbow, REST.wrist), thigh: len(REST.hip, REST.knee), shin: len(REST.knee, REST.ankle) };

// ------------------------------------------------------------------ Las poses
// Ángulos en radianes: [giro a su izquierda, inclinación hacia adelante, inclinación hacia su derecha].
// Manos: desde la base del cuello. Pies: la punta apoyada; `lock` 1 = pie en el mundo (apoyado), 0 = sigue a la pierna.
export interface Pose {
  hips: V3; hipsR: V3; chestR: V3; look: V3;
  handL: V3; handR: V3; elbL: V3; elbR: V3; thL: V3; thR: V3;
  footL: V3; footR: V3; turnL: V3; turnR: V3; // [giro, talón levantado, no se usa]
  poleL: V3; poleR: V3; freeL: V3; freeR: V3; // rodilla; [lock, punta del pie estirada, no se usa]
}
export const POSE_KEYS = ['hips', 'hipsR', 'chestR', 'look', 'handL', 'handR', 'elbL', 'elbR', 'thL', 'thR', 'footL', 'footR', 'turnL', 'turnR', 'poleL', 'poleR', 'freeL', 'freeR'] as const satisfies readonly (keyof Pose)[];

export const STANCE: Pose = {
  hips: [0, 0.905, -0.01], hipsR: [-0.72, 0.1, 0], chestR: [0.16, 0.16, 0], look: [-0.06, 0.1, 0],
  handL: [0.03, 0.005, 0.35], handR: [-0.08, -0.015, 0.215], elbL: [0.35, -1, -0.05], elbR: [-0.62, -1, 0.05], thL: [-0.45, 0.85, -0.35], thR: [0.45, 0.85, -0.35],
  footL: [0.1, 0.022, 0.31], footR: [-0.15, 0.022, -0.2], turnL: [-0.3, 0, 0], turnR: [-1, 0.28, 0],
  poleL: [-0.12, 0.1, 1], poleR: [-0.62, 0.1, 0.8], freeL: [1, 0, 0], freeR: [1, 0, 0],
};
// Agachado: la cadera abajo, el talón de atrás levantado y la guardia arriba.
export const DUCK: Pose = {
  ...STANCE, hips: [0, 0.56, -0.05], hipsR: [-0.72, 0.26, 0], chestR: [0.16, 0.3, 0], look: [-0.06, 0.08, 0],
  handL: [0.03, -0.08, 0.35], handR: [-0.08, -0.11, 0.21], footL: [0.12, 0.022, 0.33], footR: [-0.16, 0.022, -0.24], turnR: [-0.9, 0.75, 0], poleL: [0.05, 0.3, 1], poleR: [-0.5, 0.2, 0.9],
};
type Key = Partial<Pose>;
type Clip = [t: number, key: Key][];
const back: Key = { ...STANCE }, low: Key = { ...DUCK };

// Una tanda de piñas alternadas, las que largan bolas de fuego y estrellas: carga, pega estirado y vuelve con la otra.
const LEFT_HIT: Key = { hips: [0, 0.875, 0.09], hipsR: [-0.98, 0.13, 0.02], chestR: [-0.34, 0.2, 0.05], handL: [0.03, 0.01, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], handR: [-0.1, 0, 0.12], elbR: [-0.62, -1, 0.05], look: [0, 0.16, 0], footL: [0.1, 0.022, 0.42], turnR: [-1, 0.5, 0], poleR: [-0.62, 0.1, 0.8] };
const RIGHT_HIT: Key = { hips: [0.03, 0.885, 0.13], hipsR: [0.05, 0.12, 0], chestR: [0.48, 0.2, -0.05], handR: [0, 0.01, 1.03], elbR: [-0.8, -0.65, 0], thR: [1, 0.12, 0], handL: [0.08, -0.02, 0.16], elbL: [0.55, -1, 0], look: [0.04, 0.12, 0], footL: [0.1, 0.022, 0.42], turnR: [-0.25, 0.9, 0], poleR: [0, 0.1, 1] };
const LEFT_LOAD: Key = { hips: [0, 0.85, 0], hipsR: [-0.35, 0.16, 0], chestR: [0.32, 0.18, 0], handL: [0.08, -0.06, 0.12] };
const RIGHT_LOAD: Key = { hips: [0, 0.85, 0.02], hipsR: [-0.9, 0.16, 0], chestR: [-0.2, 0.18, 0], handR: [-0.18, -0.06, 0.02] };
function flurry(hits: number[], end: number): Clip {
  const out: Clip = [[0, back]]; hits.forEach((t, i) => { const left = i % 2 === 0, gap = i ? hits[i] - hits[i - 1] : t; out.push([t - Math.min(0.13, gap * 0.5), left ? LEFT_LOAD : RIGHT_LOAD], [t, left ? LEFT_HIT : RIGHT_HIT], [t + 0.05, left ? LEFT_HIT : RIGHT_HIT]); });
  out.push([end, back]); return out;
}
// Las que usan muchos: agazaparse para juntar impulso y volver a la guardia.
const GATHER: Key = { hips: [0, 0.74, -0.1], hipsR: [-0.7, 0.24, 0], chestR: [0.1, 0.34, 0], look: [0, 0.05, 0], footL: [0.12, 0.022, 0.36], footR: [-0.16, 0.022, -0.3], turnR: [-0.95, 0.35, 0] };
const PLANTED: Key = { footL: [0.12, 0.022, 0.36], footR: [-0.16, 0.022, -0.3] };

// Cada golpe arranca en la cadera, sigue el pecho y recién después sale la mano o el pie. Entre claves se interpola suave.
type Fresh = 'goldFire' | 'energyPunches' | 'rocket' | 'shadowCombo' | 'mimic' | 'piranhas' | 'tigerRush' | 'redMoon' | 'blackSmoke' | 'tripleSmash' | 'lavaRain' | 'missileKick' | 'quakeLift' | 'dragonKicks' | 'airstrike' | 'goldCross' | 'spits';
const CLIPS: Record<Exclude<Move, Fresh>, Clip> = {
  jab: [
    [0, back],
    [0.05, { hips: [0, 0.885, -0.02], hipsR: [-0.66, 0.1, 0], handL: [0.05, -0.025, 0.31], handR: [-0.08, 0.04, 0.19], footL: [0.1, 0.04, 0.35], chestR: [0.2, 0.16, 0] }],
    [0.11, { hipsR: [-0.98, 0.13, 0.02], hips: [0, 0.875, 0.09], footL: [0.1, 0.022, 0.43] }],
    [0.13, { handL: [0.03, 0.01, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], chestR: [-0.34, 0.2, 0.05], handR: [-0.09, 0.075, 0.2], look: [0, 0.16, 0], turnR: [-1, 0.5, 0] }],
    [0.19, { handR: [-0.08, 0.06, 0.2], handL: [0.03, 0.005, 1.02], thL: [-1, 0.12, 0], elbL: [0.75, -0.7, 0], chestR: [-0.32, 0.2, 0.05], hipsR: [-0.98, 0.13, 0.02], hips: [0, 0.878, 0.085], footL: [0.1, 0.022, 0.43] }],
    [0.31, { handL: [0.03, 0.035, 0.4], thL: [-0.5, 0.8, -0.3], elbL: [0.4, -1, 0], footL: [0.1, 0.04, 0.36] }],
    [0.42, back],
  ],
  // El gancho: se hunde sobre la pierna de adelante y el puño de adelante baja a la cintura; la cadera gira y lo sube derecho por delante de la cara del rival.
  upper: [
    [0, back],
    [0.09, { hips: [0.02, 0.79, 0.04], hipsR: [-0.4, 0.24, 0], chestR: [0.3, 0.34, -0.1], handL: [0.1, -0.46, 0.26], elbL: [0.5, -0.8, -0.4], thL: [-0.5, 0.3, 0.8], handR: [-0.08, 0.02, 0.2], look: [0, 0.1, 0] }],
    [0.16, { handL: [0.06, -0.12, 0.5], elbL: [0.35, -1, 0.1], hips: [0.02, 0.87, 0.1], hipsR: [-0.8, 0.05, 0], chestR: [-0.1, 0.05, 0.05], turnR: [-0.8, 0.7, 0], poleR: [-0.4, 0, 1] }],
    [0.2, { handL: [0.02, 0.38, 0.52], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.935, 0.12], hipsR: [-1, -0.06, 0], chestR: [-0.32, -0.12, 0.08], turnR: [-0.9, 0.95, 0], handR: [-0.1, 0.03, 0.18], look: [0.02, -0.14, 0] }],
    [0.32, { handL: [0.02, 0.54, 0.4], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.945, 0.12], hipsR: [-1.02, -0.08, 0], chestR: [-0.34, -0.16, 0.08], turnR: [-0.9, 0.98, 0], handR: [-0.1, -0.08, 0.16], look: [0.02, -0.18, 0] }],
    [0.48, { handL: [0.04, 0.02, 0.4], elbL: [0.4, -1, 0], hips: [0.01, 0.9, 0.03], hipsR: [-0.82, 0.06, 0], chestR: [0, 0.1, 0] }],
    [0.66, back],
  ],
  // Patada alta de costado con la pierna de adelante: carga el peso atrás, sube la rodilla, gira la cadera y estira.
  kick: [
    [0, back],
    [0.1, { hips: [-0.05, 0.885, -0.06], hipsR: [-0.55, 0.1, 0], chestR: [0.3, 0.14, 0], footL: [0.1, 0.05, 0.27], turnL: [-0.3, 0.5, 0], freeL: [1, 0.3, 0], turnR: [-1.15, 0.1, 0], poleL: [-0.05, 0.3, 1] }],
    [0.22, { hips: [-0.06, 0.93, 0], hipsR: [-1.2, -0.05, -0.28], chestR: [0.3, 0.05, -0.1], footL: [0.17, 0.8, 0.16], poleL: [0, 0.62, 0.8], freeL: [0, 0.75, 0], turnL: [-0.6, 0.6, 0], turnR: [-1.75, 0.12, 0], poleR: [-0.95, 0.1, 0.25], handL: [0.06, -0.14, 0.24], handR: [-0.1, -0.09, 0.2] }],
    [0.33, { hips: [-0.04, 0.95, 0.07], hipsR: [-1.62, -0.1, -0.62], chestR: [0.22, 0.02, -0.16], footL: [-0.05, 1.42, 0.84], poleL: [-0.9, 0.35, 0.1], freeL: [0, 0.95, 0], turnR: [-2.25, 0.18, 0], poleR: [-1, 0.1, -0.35], handL: [0.11, -0.28, 0.31], elbL: [0.4, -0.7, -0.6], handR: [-0.15, 0.055, 0.23], look: [0, 0.02, -0.12] }],
    [0.39, { hips: [-0.04, 0.95, 0.07], hipsR: [-1.66, -0.1, -0.62], footL: [-0.1, 1.41, 0.83], poleL: [-0.9, 0.35, 0.1], freeL: [0, 0.95, 0], handL: [0.11, -0.21, 0.33] }],
    [0.52, { hips: [-0.05, 0.93, 0.03], hipsR: [-1.35, 0, -0.3], chestR: [0.2, 0.1, -0.06], footL: [0.08, 0.86, 0.19], poleL: [-0.25, 0.6, 0.75], freeL: [0, 0.6, 0], turnL: [-0.7, 0.6, 0], turnR: [-1.9, 0.1, 0], poleR: [-0.98, 0.1, 0], handL: [0.07, -0.16, 0.26] }],
    [0.7, { hips: [-0.02, 0.88, -0.01], hipsR: [-0.85, 0.12, 0], footL: [0.1, 0.03, 0.31], turnL: [-0.35, 0.12, 0], freeL: [1, 0, 0], turnR: [-1.15, 0.2, 0], poleR: [-0.7, 0.1, 0.7] }],
    [0.86, back],
  ],
  // La segunda patada: salta empujando con la pierna de adelante y sube la de atrás, estirada, a la altura de la cabeza.
  jumpKick: [
    [0, {}],
    [0.09, { hips: [0, 0.96, 0.02], hipsR: [-0.2, -0.05, 0.1], chestR: [0.1, 0.12, 0], footR: [-0.12, 0.62, 0.32], poleR: [0, 0.6, 0.9], freeR: [0, 0.6, 0], footL: [0.1, 0.05, 0.02], freeL: [0, 0.9, 0], handL: [0.12, -0.1, 0.3], handR: [-0.2, -0.2, 0.1] }],
    [0.2, { hips: [0.02, 0.97, 0.08], hipsR: [0.5, -0.32, 0.18], chestR: [-0.25, 0.1, 0.05], footR: [0, 1.36, 1.02], poleR: [0.3, 0.8, 0.3], freeR: [0, 0.6, 0], footL: [0.1, 0.32, -0.12], poleL: [0, 0.5, 1], freeL: [0, 0.8, 0], handL: [0.18, -0.02, 0.26], handR: [-0.26, -0.18, 0.12], look: [0, -0.05, 0] }],
    [0.36, { hips: [0.02, 0.97, 0.08], hipsR: [0.5, -0.32, 0.18], chestR: [-0.25, 0.1, 0.05], footR: [0, 1.34, 1.02], poleR: [0.3, 0.8, 0.3], freeR: [0, 0.6, 0], footL: [0.1, 0.36, -0.1], poleL: [0, 0.5, 1], freeL: [0, 0.8, 0], handL: [0.18, -0.02, 0.26], handR: [-0.3, -0.32, -0.08] }],
    [0.52, { hips: [0, 0.95, 0.03], hipsR: [-0.3, 0, 0], chestR: [0.1, 0.14, 0], footR: [-0.13, 0.45, 0.2], poleR: [-0.2, 0.5, 0.9], freeR: [0.1, 0.5, 0], footL: [0.11, 0.16, 0.14], freeL: [0.3, 0.5, 0] }],
    [0.7, { hipsR: [-0.68, 0.14, 0], footR: [-0.15, 0.06, -0.16], poleR: [-0.5, 0.1, 0.9], freeR: [0.8, 0.4, 0], footL: [0.11, 0.05, 0.26], freeL: [0.8, 0.3, 0], handL: [0.05, -0.08, 0.34], handR: [-0.12, -0.12, 0.2] }],
  ],
  airPunch: [
    [0, { hipsR: [-0.72, 0.1, 0], chestR: [0.1, 0.16, 0], handR: [-0.1, -0.1, 0.18], handL: [0.04, -0.05, 0.32], thR: [0.45, 0.85, -0.35], elbR: [-0.62, -1, 0.05] }],
    [0.1, { hipsR: [-0.95, 0.05, 0], chestR: [-0.12, 0.02, 0.05], handR: [-0.24, 0.05, -0.02], elbR: [-0.9, 0, -0.4], handL: [0.05, -0.06, 0.36] }],
    [0.19, { hipsR: [-0.1, 0.3, 0], chestR: [0.45, 0.34, -0.05], handR: [0, -0.16, 1.02], elbR: [-0.8, -0.1, 0], thR: [1, 0.1, 0], handL: [0.1, 0.04, 0.21], elbL: [0.6, -1, -0.2] }],
    [0.3, { hipsR: [-0.1, 0.3, 0], chestR: [0.45, 0.34, -0.05], handR: [0, -0.18, 1.01], elbR: [-0.8, -0.1, 0], thR: [1, 0.1, 0] }],
    [0.5, { hipsR: [-0.72, 0.1, 0], chestR: [0.16, 0.16, 0], handR: [-0.08, -0.095, 0.2], elbR: [-0.62, -1, 0.05], thR: [0.45, 0.85, -0.35], handL: [0.03, -0.055, 0.36], elbL: [0.35, -1, -0.05] }],
  ],
  // La patada con vuelta: la pierna cercana sube estirada desde abajo mientras el cuerpo gira entero hacia atrás (el giro: `spinOf`).
  flipKick: [
    [0, {}],
    [0.07, { hips: [0, 0.78, -0.02], hipsR: [-0.6, 0.2, 0], chestR: [0.1, 0.25, 0], footR: [-0.12, 0.1, -0.32], poleR: [-0.2, 0.3, 1], freeR: [0.3, 0.6, 0], footL: [0.1, 0.022, 0.12], handL: [0.16, -0.12, 0.28], handR: [-0.2, -0.2, 0.08] }],
    [0.2, { hips: [0, 0.96, 0.05], hipsR: [0.1, -0.2, 0], chestR: [0, -0.1, 0], look: [0, -0.1, 0], footR: [-0.04, 0.62, 0.95], poleR: [0, 0.8, 0.5], freeR: [0, 0.8, 0], footL: [0.1, 0.12, -0.1], poleL: [0, 0.3, 1], freeL: [0, 0.8, 0], handL: [0.3, -0.25, 0.05], handR: [-0.3, -0.3, -0.05] }],
    [0.3, { hipsR: [0.2, -0.3, 0], chestR: [0, -0.3, 0], look: [0, -0.4, 0], footR: [-0.02, 1.5, 0.85], poleR: [0.2, 0.9, 0.2], freeR: [0, 0.8, 0], footL: [0.1, 0.22, 0.05], poleL: [0, 0.4, 1], freeL: [0, 0.8, 0], handL: [0.3, -0.05, 0.12], handR: [-0.32, -0.1, 0.05] }],
    [0.46, { hips: [0, 0.95, 0.02], hipsR: [0, -0.15, 0], chestR: [0, -0.1, 0], look: [0, -0.3, 0], footR: [-0.04, 1.25, 0.9], freeR: [0, 0.8, 0], footL: [0.1, 0.5, 0.3], poleL: [0, 0.5, 1], freeL: [0, 0.7, 0] }],
    [0.64, { hips: [0, 0.94, 0], hipsR: [-0.4, 0.2, 0], chestR: [0.1, 0.25, 0], look: [0, 0.1, 0], footR: [-0.13, 0.5, 0.12], poleR: [-0.2, 0.5, 0.9], freeR: [0, 0.6, 0], footL: [0.11, 0.42, 0.28], freeL: [0, 0.6, 0], handL: [0.14, -0.12, 0.34], handR: [-0.18, -0.16, 0.22] }],
    [0.86, { hips: [0, 0.9, 0], hipsR: [-0.66, 0.14, 0], footR: [-0.15, 0.06, -0.18], poleR: [-0.5, 0.1, 0.9], freeR: [0.8, 0.4, 0], footL: [0.11, 0.05, 0.26], freeL: [0.8, 0.3, 0], handL: [0.05, -0.06, 0.34], handR: [-0.12, -0.1, 0.2] }],
  ],
  // El martillazo: con el mismo brazo del gancho, arriba de todo se arquea y lleva el puño por detrás de la cabeza, queda un instante
  // suspendido y lo baja en un arco grande, doblando todo el cuerpo, hasta terminar agazapado. El brazo va en landFightersArms.ts.
  slam: [
    [0, {}],
    [0.18, { hips: [0, 0.95, -0.02], hipsR: [-0.6, -0.2, 0], chestR: [0.2, -0.4, 0], look: [0, 0.15, 0], handL: [0.08, 0.55, 0.1], thL: [-0.7, 0.2, -0.8], handR: [-0.1, -0.02, 0.3] }],
    [0.28, { hips: [0, 0.95, -0.03], hipsR: [-0.55, -0.26, 0], chestR: [0.25, -0.46, 0], look: [0, 0.2, 0], handL: [0.08, 0.55, 0.08], thL: [-0.7, 0.2, -0.8] }],
    [0.48, { hips: [0, 0.9, 0.08], hipsR: [-0.95, 0.34, 0], chestR: [-0.3, 0.44, 0.05], look: [0, 0.3, 0], handL: [0.03, -0.1, 1], elbL: [0.7, 0.4, 0], thL: [-1, 0.1, 0], handR: [-0.2, -0.2, 0.05] }],
    [0.62, { hips: [0, 0.78, 0.1], hipsR: [-1, 0.52, 0], chestR: [-0.35, 0.66, 0.05], look: [0, 0.3, 0], handL: [0.03, -0.62, 0.74], elbL: [0.7, 0.3, 0.3], thL: [-1, 0.1, 0], footL: [0.12, 0.022, 0.42], footR: [-0.16, 0.022, -0.3], turnR: [-1, 0.6, 0], handR: [-0.22, -0.25, -0.05] }],
    [0.78, { hips: [0, 0.76, 0.09], hipsR: [-1, 0.5, 0], chestR: [-0.33, 0.62, 0], look: [0, 0.2, 0], handL: [0.03, -0.62, 0.7], thL: [-1, 0.1, 0], footL: [0.12, 0.022, 0.42], footR: [-0.16, 0.022, -0.3], turnR: [-1, 0.6, 0], handR: [-0.2, -0.2, 0.05] }],
    [1.02, back],
  ],
  // Las dos piernas juntas: las recoge contra el pecho y las estira de golpe, con el cuerpo acostado en el aire (`spinOf`).
  dropKick: [
    [0, {}],
    [0.06, { hips: [0, 0.76, -0.02], hipsR: [-0.5, 0.3, 0], chestR: [0.1, 0.3, 0], handL: [0.1, -0.2, 0.25], handR: [-0.12, -0.24, 0.15] }],
    [0.16, { hips: [0, 0.96, 0], hipsR: [-0.2, 0.15, 0], chestR: [0, 0.2, 0], look: [0, 0.3, 0], footL: [0.1, 0.72, 0.36], footR: [-0.1, 0.66, 0.34], poleL: [0, 0.8, 0.8], poleR: [0, 0.8, 0.8], freeL: [0, 0.2, 0], freeR: [0, 0.2, 0] }],
    [0.24, { hips: [0, 0.96, 0.04], hipsR: [-0.1, -0.05, 0], chestR: [0, 0.05, 0], look: [0, 0.35, 0], footL: [0.08, 0.2, 0.42], footR: [-0.08, 0.15, 0.3], poleL: [0, 0.8, 0.5], poleR: [0, 0.8, 0.5], freeL: [0, 0.1, 0], freeR: [0, 0.1, 0], handL: [0.3, -0.1, 0.12], handR: [-0.3, -0.2, -0.05], elbL: [0.9, -0.5, -0.4], elbR: [-0.9, -0.5, -0.4] }],
    [0.4, { hips: [0, 0.96, 0.04], hipsR: [-0.1, -0.05, 0], chestR: [0, 0.05, 0], look: [0, 0.35, 0], footL: [0.08, 0.2, 0.42], footR: [-0.08, 0.15, 0.3], poleL: [0, 0.8, 0.5], poleR: [0, 0.8, 0.5], freeL: [0, 0.1, 0], freeR: [0, 0.1, 0], handL: [0.3, -0.05, 0.1], handR: [-0.3, -0.15, -0.08] }],
    [0.58, { hips: [0, 0.94, 0], hipsR: [-0.5, 0.2, 0], chestR: [0.1, 0.25, 0], look: [0, 0.15, 0], footL: [0.11, 0.4, 0.3], footR: [-0.13, 0.36, 0], poleL: [0, 0.5, 1], poleR: [-0.3, 0.4, 0.9], freeL: [0.1, 0.5, 0], freeR: [0.1, 0.5, 0], handL: [0.12, -0.12, 0.33], handR: [-0.16, -0.14, 0.2], elbL: [0.5, -0.9, 0], elbR: [-0.7, -0.9, 0] }],
    [0.78, { hips: [0, 0.9, 0], hipsR: [-0.68, 0.14, 0], footL: [0.11, 0.05, 0.27], footR: [-0.15, 0.06, -0.18], freeL: [0.8, 0.3, 0], freeR: [0.8, 0.4, 0] }],
  ],
  // ---- Los de apretar tres veces la misma tecla.
  // La vuelta hacia adelante: salta hecho un bollito y la pierna de adelante, estirada, pasa por arriba y le cae encima (el giro: `spinOf`).
  frontKick: [
    [0, {}],
    [0.09, { hips: [0, 0.74, -0.02], hipsR: [-0.6, 0.35, 0], chestR: [0.1, 0.4, 0], look: [0, 0.2, 0], handL: [0.12, -0.2, 0.26], handR: [-0.16, -0.22, 0.12] }],
    [0.2, { hips: [0, 0.95, 0], hipsR: [-0.4, 0.3, 0], chestR: [0.05, 0.42, 0], look: [0, 0.4, 0], footL: [0.09, 0.34, 0.1], poleL: [0, 0.4, 1], freeL: [0, 0.5, 0], footR: [-0.1, 0.5, 0.16], poleR: [0, 0.6, 0.9], freeR: [0, 0.6, 0], handL: [0.12, -0.26, 0.3], handR: [-0.14, -0.28, 0.22] }],
    [0.34, { hips: [0, 0.96, 0], hipsR: [-0.5, 0.16, 0], chestR: [0.05, 0.3, 0], look: [0, 0.3, 0], footL: [0.06, 0.1, 0.1], poleL: [0, 0.3, 1], freeL: [0, 0.1, 0], footR: [-0.1, 0.58, 0.2], poleR: [0, 0.6, 0.9], freeR: [0, 0.6, 0], handL: [0.22, -0.24, 0.24], handR: [-0.26, -0.22, 0.08] }],
    [0.52, { hips: [0, 0.96, 0.02], hipsR: [-0.6, 0.12, 0], chestR: [0.08, 0.24, 0], look: [0, 0.2, 0], footL: [0.06, 0.1, 0.14], poleL: [0, 0.3, 1], freeL: [0, -0.1, 0], footR: [-0.12, 0.5, 0.06], poleR: [-0.1, 0.5, 1], freeR: [0, 0.6, 0], handL: [0.2, -0.14, 0.28], handR: [-0.24, -0.16, 0.12] }],
    [0.64, { hips: [0, 0.92, 0], hipsR: [-0.68, 0.16, 0], chestR: [0.12, 0.24, 0], look: [0, 0.1, 0], footL: [0.11, 0.1, 0.3], poleL: [-0.05, 0.2, 1], freeL: [0.5, 0.2, 0], footR: [-0.15, 0.16, -0.16], poleR: [-0.4, 0.3, 0.9], freeR: [0.4, 0.5, 0], handL: [0.08, -0.08, 0.34], handR: [-0.14, -0.12, 0.2] }],
    [0.86, { hips: [0, 0.9, 0], hipsR: [-0.7, 0.13, 0], footL: [0.11, 0.05, 0.28], freeL: [0.8, 0.2, 0], footR: [-0.15, 0.06, -0.18], freeR: [0.8, 0.4, 0], handL: [0.04, -0.03, 0.34], handR: [-0.1, -0.06, 0.2] }],
  ],
  // Corre agazapado hasta el rival y suelta las cinco piñas: izquierda, derecha, izquierda, derecha y el gancho.
  rush: [
    [0, back],
    [0.1, { hips: [0, 0.78, 0.06], hipsR: [-0.5, 0.42, 0], chestR: [0.2, 0.3, 0], look: [0, -0.05, 0], footL: [0.1, 0.1, 0.48], freeL: [0.7, 0.2, 0], footR: [-0.13, 0.05, -0.42], turnR: [-0.6, 0.95, 0], handL: [0.08, -0.12, 0.2], handR: [-0.14, -0.14, 0.05] }],
    [0.2, { hips: [0, 0.8, 0.06], hipsR: [-0.35, 0.36, 0], chestR: [0.32, 0.26, 0], look: [0, 0, 0], footL: [0.1, 0.03, 0.4], freeL: [1, 0, 0], footR: [-0.13, 0.03, -0.36], handL: [0.08, -0.08, 0.1] }],
    [0.3, { ...LEFT_HIT, footR: [-0.15, 0.022, -0.26] }], [0.35, LEFT_HIT],
    [0.43, { ...RIGHT_HIT, footR: [-0.15, 0.022, -0.22] }], [0.48, RIGHT_HIT],
    [0.56, LEFT_HIT], [0.61, LEFT_HIT], [0.69, RIGHT_HIT], [0.74, RIGHT_HIT],
    [0.83, { hips: [0.02, 0.76, 0.04], hipsR: [-0.4, 0.28, 0], chestR: [0.3, 0.36, -0.1], handL: [0.1, -0.46, 0.26], elbL: [0.5, -0.8, -0.4], thL: [-0.5, 0.3, 0.8], handR: [-0.08, 0.02, 0.2], elbR: [-0.62, -1, 0.05], look: [0, 0.1, 0], turnR: [-1, 0.3, 0], poleR: [-0.62, 0.1, 0.8] }],
    [0.88, { handL: [0.06, -0.12, 0.5], elbL: [0.35, -1, 0.1], hips: [0.02, 0.87, 0.1], hipsR: [-0.8, 0.05, 0], chestR: [-0.1, 0.05, 0.05], turnR: [-0.8, 0.7, 0], poleR: [-0.4, 0, 1] }],
    [0.92, { handL: [0.02, 0.4, 0.52], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.945, 0.12], hipsR: [-1, -0.08, 0], chestR: [-0.34, -0.14, 0.08], turnR: [-0.9, 0.95, 0], handR: [-0.1, 0.03, 0.18], look: [0.02, -0.14, 0], footL: [0.14, 0.3, 0.27], freeL: [0.2, 0.55, 0], footR: [-0.14, 0.08, -0.2], freeR: [0.3, 0.8, 0] }],
    [1.06, { handL: [0.02, 0.56, 0.4], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.945, 0.12], hipsR: [-1.02, -0.08, 0], chestR: [-0.34, -0.16, 0.08], look: [0.02, -0.18, 0], footL: [0.14, 0.4, 0.27], freeL: [0.1, 0.55, 0], footR: [-0.14, 0.08, -0.22], freeR: [0.3, 0.8, 0] }],
    [1.24, { handL: [0.04, 0.02, 0.4], elbL: [0.4, -1, 0], hips: [0.01, 0.86, 0.03], hipsR: [-0.82, 0.12, 0], chestR: [0, 0.16, 0], footL: [0.1, 0.03, 0.34], freeL: [1, 0, 0], footR: [-0.15, 0.022, -0.22], freeR: [1, 0, 0] }], [1.42, back],
  ],
  // Tres patadas seguidas sin bajar la pierna de adelante: a la panza, al pecho y a la cabeza.
  tripleKick: (() => {
    const load: Key = { hips: [-0.05, 0.93, -0.02], hipsR: [-1.2, -0.02, -0.25], chestR: [0.3, 0.06, -0.08], footL: [0.12, 0.78, 0.2], poleL: [0, 0.62, 0.8], freeL: [0, 0.7, 0], turnL: [-0.6, 0.6, 0], turnR: [-1.75, 0.12, 0], poleR: [-0.95, 0.1, 0.25], handL: [0.06, -0.14, 0.26], handR: [-0.1, -0.09, 0.2] };
    const hit = (y: number, z: number, lean: number): Key => ({ hips: [-0.04, 0.95, 0.07], hipsR: [-1.6, -0.06 - lean * 0.2, -0.3 - lean * 0.34], chestR: [0.24, 0.03, -0.1 - 0.06 * lean], footL: [-0.02, y, z], poleL: [-0.7, 0.5, 0.2], freeL: [0, 0.85, 0], turnR: [-2.2, 0.16, 0], poleR: [-1, 0.1, -0.3], handL: [0.1, -0.24, 0.3], handR: [-0.14, 0, 0.22], look: [0, 0.03, -0.1 * lean] });
    return [[0, back], [0.12, load], [0.23, hit(0.86, 1.0, 0)], [0.29, hit(0.86, 1.0, 0)], [0.39, load], [0.49, hit(1.14, 0.98, 0.5)], [0.55, hit(1.14, 0.98, 0.5)], [0.67, { ...load, hips: [-0.06, 0.92, -0.06] }], [0.79, hit(1.46, 0.86, 1)], [0.87, hit(1.46, 0.86, 1)], [0.99, load], [1.18, back]] as Clip;
  })(),
  // Los brazos atrás y el cuerpo adelante, tiembla juntando fuerza y los sube de golpe (los brazos, en landFightersArms.ts).
  launcher: [
    [0, back], [0.2, { ...PLANTED, hips: [0, 0.74, 0], hipsR: [-0.55, 0.45, 0], chestR: [0.1, 0.55, 0], look: [0, -0.1, 0] }], [0.36, { ...PLANTED, hips: [0, 0.68, -0.04], hipsR: [-0.55, 0.5, 0], chestR: [0.1, 0.62, 0], look: [0, -0.1, 0] }],
    [0.5, { ...PLANTED, hips: [0, 0.94, 0.14], hipsR: [-0.5, 0, 0], chestR: [0.1, -0.12, 0], look: [0, -0.25, 0], turnR: [-0.9, 0.9, 0] }], [0.76, { ...PLANTED, hips: [0, 0.95, 0.13], hipsR: [-0.5, -0.05, 0], chestR: [0.1, -0.2, 0], look: [0, -0.35, 0], turnR: [-0.9, 0.9, 0] }], [1.2, back],
  ],
  // Salta y patea en diagonal para arriba con la pierna de adelante; la otra va recogida y el cuerpo, tirado para atrás (`spinOf`).
  diagKick: [
    [0, {}],
    [0.1, { hips: [0, 0.76, -0.02], hipsR: [-0.6, 0.25, 0], chestR: [0.1, 0.28, 0], handL: [0.12, -0.15, 0.25], handR: [-0.16, -0.18, 0.1] }],
    [0.18, { hips: [0, 0.96, 0.02], hipsR: [-0.9, 0, -0.1], chestR: [0.2, 0.1, 0], footL: [0.1, 0.82, 0.32], poleL: [0, 0.7, 0.8], freeL: [0, 0.6, 0], footR: [-0.12, 0.3, -0.12], poleR: [-0.2, 0.4, 1], freeR: [0, 0.8, 0] }],
    [0.26, { hips: [0, 0.97, 0.06], hipsR: [-1.2, -0.12, -0.2], chestR: [0.25, 0.04, 0], look: [0, 0.2, 0], footL: [0.02, 1.36, 0.92], poleL: [-0.3, 0.8, 0.2], freeL: [0, 0.75, 0], footR: [-0.12, 0.5, 0.06], poleR: [-0.1, 0.5, 1], freeR: [0, 0.7, 0], handL: [0.12, -0.2, 0.34], handR: [-0.3, -0.15, -0.12], elbL: [0.6, -0.8, -0.2], elbR: [-0.9, -0.4, -0.3] }],
    [0.46, { hips: [0, 0.97, 0.06], hipsR: [-1.2, -0.12, -0.2], chestR: [0.25, 0.04, 0], look: [0, 0.2, 0], footL: [0.02, 1.36, 0.92], poleL: [-0.3, 0.8, 0.2], freeL: [0, 0.75, 0], footR: [-0.12, 0.5, 0.06], poleR: [-0.1, 0.5, 1], freeR: [0, 0.7, 0], handR: [-0.32, -0.1, -0.16] }],
    [0.66, { hips: [0, 0.93, 0], hipsR: [-0.75, 0.15, 0], chestR: [0.15, 0.2, 0], look: [0, 0.1, 0], footL: [0.11, 0.3, 0.32], poleL: [0, 0.4, 1], freeL: [0.2, 0.4, 0], footR: [-0.14, 0.14, -0.14], poleR: [-0.4, 0.3, 0.9], freeR: [0.3, 0.6, 0], handL: [0.06, -0.08, 0.34], handR: [-0.14, -0.12, 0.18], elbL: [0.35, -1, -0.05], elbR: [-0.62, -1, 0.05] }],
    [0.86, { hipsR: [-0.7, 0.14, 0], footL: [0.11, 0.05, 0.27], footR: [-0.15, 0.06, -0.18], freeL: [0.8, 0.3, 0], freeR: [0.8, 0.4, 0] }],
  ],
  // Salta con los dos brazos bien arriba, se arquea y los baja juntos doblando todo el cuerpo.
  smash: [
    [0, back], [0.12, { hips: [0, 0.7, -0.05], hipsR: [-0.55, 0.36, 0], chestR: [0.1, 0.4, 0], look: [0, -0.1, 0] }],
    [0.28, { hips: [0, 0.96, 0], hipsR: [-0.45, -0.18, 0], chestR: [0.1, -0.34, 0], look: [0, 0.1, 0], footL: [0.11, 0.3, 0.12], poleL: [0, 0.4, 1], freeL: [0, 0.7, 0], footR: [-0.13, 0.26, -0.24], poleR: [-0.3, 0.3, 0.9], freeR: [0, 0.8, 0] }],
    [0.44, { hips: [0, 0.96, -0.02], hipsR: [-0.45, -0.26, 0], chestR: [0.1, -0.46, 0], look: [0, 0.2, 0], footL: [0.11, 0.42, 0.1], poleL: [0, 0.4, 1], freeL: [0, 0.7, 0], footR: [-0.13, 0.36, -0.26], poleR: [-0.3, 0.3, 0.9], freeR: [0, 0.8, 0] }],
    [0.57, { hips: [0, 0.9, 0.06], hipsR: [-0.5, 0.4, 0], chestR: [0.1, 0.5, 0], look: [0, 0.25, 0], footL: [0.12, 0.2, 0.34], freeL: [0.2, 0.3, 0], footR: [-0.15, 0.16, -0.24], freeR: [0.2, 0.6, 0] }],
    [0.7, { ...PLANTED, hips: [0, 0.7, 0.06], hipsR: [-0.55, 0.58, 0], chestR: [0.1, 0.7, 0], look: [0, 0.2, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] }],
    [0.88, { ...PLANTED, hips: [0, 0.7, 0.06], hipsR: [-0.55, 0.56, 0], chestR: [0.1, 0.66, 0], look: [0, 0.15, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] }], [1.2, back],
  ],
  // ---- Los ataques de la tecla C. Los brazos que no son de pegar están en landFightersArms.ts.
  missiles: [ // se agacha, se inclina hacia adelante y aguanta el retroceso de cada misil
    [0, back], [0.24, { ...GATHER, hips: [0, 0.8, -0.14], chestR: [0.1, -0.05, 0] }],
    [0.5, { ...PLANTED, hips: [0, 0.75, 0], hipsR: [-0.6, 0.42, 0], chestR: [0.1, 0.62, 0], look: [0, -0.1, 0] }], [1.12, { ...PLANTED, hips: [0, 0.74, 0], hipsR: [-0.6, 0.42, 0], chestR: [0.1, 0.62, 0], look: [0, -0.1, 0] }], [1.6, back],
  ],
  barrage: [ // recoge los dos brazos, afirma los pies y dispara
    [0, back], [0.24, { ...GATHER, hips: [0, 0.82, -0.12], handL: [0.12, -0.16, 0.16], handR: [-0.14, -0.16, 0.08], chestR: [0.15, 0.1, 0] }],
    [0.44, { ...PLANTED, hips: [0, 0.82, 0.04], hipsR: [-0.25, 0.16, 0], chestR: [0.12, 0.2, 0], handL: [0.12, 0.07, 1.02], handR: [-0.1, -0.17, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }],
    [3.45, { ...PLANTED, hips: [0, 0.82, -0.02], hipsR: [-0.25, 0.12, 0], chestR: [0.12, 0.14, 0], handL: [0.12, 0.08, 1.02], handR: [-0.1, -0.16, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }], [3.85, back],
  ],
  firePunches: flurry([0.3, 0.57, 0.84, 1.11, 1.38], 1.8),
  starPunches: flurry([0.24, 0.46, 0.68, 0.9], 1.35),
  stomp: [ // carga el peso atrás, levanta la rodilla hasta el pecho y la descarga con todo el cuerpo
    [0, back], [0.18, { hips: [-0.02, 0.83, -0.07], hipsR: [-0.7, 0.18, 0], chestR: [0.1, 0.24, 0], handL: [0.1, -0.2, 0.3], handR: [-0.14, -0.22, 0.18] }],
    [0.44, { hips: [-0.04, 0.96, -0.04], hipsR: [-0.55, -0.2, 0], chestR: [0.05, -0.22, 0], look: [0, 0.1, 0], footL: [0.1, 0.92, 0.36], poleL: [0, 0.7, 0.8], freeL: [0, 0.1, 0], turnR: [-1.1, 0.35, 0], handL: [0.2, 0.34, 0.3], handR: [-0.24, 0.3, 0.12], elbL: [0.9, -0.5, 0], elbR: [-0.9, -0.5, 0] }],
    [0.53, { hips: [-0.03, 0.97, 0], footL: [0.1, 0.86, 0.42], poleL: [0, 0.7, 0.8], freeL: [0, 0.1, 0] }],
    [0.62, { hips: [0.01, 0.72, 0.1], hipsR: [-0.75, 0.42, 0], chestR: [0.15, 0.5, 0], look: [0, 0.12, 0], footL: [0.1, 0.022, 0.4], poleL: [-0.1, 0.1, 1], freeL: [1, 0, 0], turnL: [-0.3, 0, 0], handL: [0.24, -0.5, 0.26], handR: [-0.28, -0.52, 0.06], elbL: [0.9, -0.4, -0.3], elbR: [-0.9, -0.4, -0.3] }],
    [0.84, { hips: [0.01, 0.74, 0.09], hipsR: [-0.75, 0.38, 0], chestR: [0.15, 0.44, 0], footL: [0.1, 0.022, 0.4], freeL: [1, 0, 0], handL: [0.22, -0.46, 0.28], handR: [-0.26, -0.48, 0.08] }], [1.25, back],
  ],
  mouthSpikes: [ // se recoge, se estira para arriba y tira la cabeza hacia adelante
    [0, back], [0.26, { ...GATHER, chestR: [0.1, 0.5, 0] }], [0.46, { ...PLANTED, hips: [0, 0.95, -0.08], hipsR: [-0.6, -0.12, 0], chestR: [0.1, -0.35, 0], look: [0, -0.3, 0] }],
    [0.58, { ...PLANTED, hips: [0, 0.92, 0.06], hipsR: [-0.6, 0.12, 0], chestR: [0.1, 0.16, 0], look: [0, 0.2, 0] }], [1.14, { ...PLANTED, hips: [0, 0.91, 0.04], hipsR: [-0.6, 0.1, 0], chestR: [0.1, 0.12, 0], look: [0, 0.2, 0] }], [1.5, back],
  ],
  chestSpikes: [ // igual, pero saca el pecho
    [0, back], [0.26, { ...GATHER, chestR: [0.1, 0.55, 0] }], [0.46, { ...PLANTED, hips: [0, 0.94, -0.06], hipsR: [-0.6, 0, 0], chestR: [0.1, 0.1, 0] }],
    [0.58, { ...PLANTED, hips: [0, 0.93, 0.1], hipsR: [-0.5, -0.16, 0], chestR: [0.15, -0.34, 0], look: [0, 0.2, 0] }], [1.14, { ...PLANTED, hips: [0, 0.92, 0.08], hipsR: [-0.5, -0.14, 0], chestR: [0.15, -0.3, 0], look: [0, 0.2, 0] }], [1.5, back],
  ],
  electric: [
    [0, back], [0.26, { ...GATHER, hips: [0, 0.72, -0.04] }], [0.54, { ...GATHER, hips: [0, 0.69, -0.04], chestR: [0.1, 0.42, 0] }],
    [0.64, { ...PLANTED, hips: [0, 0.94, 0.02], hipsR: [-0.55, -0.1, 0], chestR: [0.1, -0.28, 0], look: [0, -0.2, 0] }], [0.88, { ...PLANTED, hips: [0, 0.91, 0.02], hipsR: [-0.55, -0.04, 0], chestR: [0.1, -0.16, 0], look: [0, 0, 0] }], [1.1, back],
  ],
  aura: [
    [0, back], [0.26, { ...GATHER, hips: [0, 0.76, -0.06], chestR: [0.1, 0.45, 0], look: [0, 0.3, 0] }], [0.54, { ...GATHER, hips: [0, 0.72, -0.06], chestR: [0.1, 0.52, 0], look: [0, 0.35, 0] }],
    [0.64, { ...PLANTED, hips: [0, 0.92, 0.04], hipsR: [-0.5, -0.12, 0], chestR: [0.1, -0.3, 0], look: [0, -0.25, 0] }], [0.9, { ...PLANTED, hips: [0, 0.9, 0.04], hipsR: [-0.5, -0.06, 0], chestR: [0.1, -0.2, 0], look: [0, -0.1, 0] }], [1.1, back],
  ],
  // Los brazos de Frankenstein: se echa para atrás con los brazos estirados atrás, los tira hacia adelante y aguanta plantado hasta que vuelven.
  rocketArms: [
    [0, back], [0.42, { ...PLANTED, hips: [0, 0.84, -0.13], hipsR: [-0.5, 0.2, 0], chestR: [0.12, 0.42, 0], look: [0, 0.05, 0], turnR: [-1, 0.1, 0], handL: [0.14, -0.3, 0], handR: [-0.16, -0.3, -0.05] }],
    [0.54, { ...PLANTED, hips: [0, 0.86, -0.1], hipsR: [-0.4, 0.05, 0], chestR: [0.12, 0.1, 0], look: [0, 0.1, 0] }],
    [0.65, { ...PLANTED, hips: [0, 0.83, 0.1], hipsR: [-0.25, 0.2, 0], chestR: [0.12, 0.26, 0], handL: [0.12, 0.04, 1.02], handR: [-0.1, -0.1, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }],
    [1.5, { ...PLANTED, hips: [0, 0.83, 0.03], hipsR: [-0.25, 0.14, 0], chestR: [0.12, 0.18, 0], handL: [0.12, 0.05, 1.02], handR: [-0.1, -0.09, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }], [1.95, back],
  ],
  laser: [ // se echa para atrás y se inclina de golpe, con la cabeza apuntando al rival, y aguanta mientras sale el rayo
    [0, back], [0.38, { ...PLANTED, hips: [0, 0.88, -0.14], hipsR: [-0.6, -0.12, 0], chestR: [0.1, -0.36, 0], look: [0, -0.3, 0], turnR: [-1, 0, 0] }],
    [0.6, { ...PLANTED, hips: [0, 0.8, 0.08], hipsR: [-0.6, 0.38, 0], chestR: [0.1, 0.58, 0], look: [0, -0.2, 0], turnR: [-0.9, 0.6, 0] }], [1.52, { ...PLANTED, hips: [0, 0.8, 0.02], hipsR: [-0.6, 0.34, 0], chestR: [0.1, 0.52, 0], look: [0, -0.2, 0], turnR: [-0.9, 0.55, 0] }], [2, back],
  ],
  fireDragon: [ // junta las manos en la cintura y las estira juntas hacia adelante
    [0, back], [0.42, { ...GATHER, hips: [0, 0.78, -0.13], chestR: [0.25, 0.2, 0], handL: [0.1, -0.36, 0.06], handR: [-0.12, -0.36, 0] }],
    [0.62, { ...PLANTED, hips: [0, 0.82, 0.1], hipsR: [-0.25, 0.2, 0], chestR: [0.12, 0.24, 0], handL: [0.08, 0.02, 1.02], handR: [-0.08, -0.08, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }],
    [1.16, { ...PLANTED, hips: [0, 0.83, 0.05], hipsR: [-0.25, 0.16, 0], chestR: [0.12, 0.2, 0], handL: [0.08, 0.03, 1.02], handR: [-0.08, -0.07, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }], [1.6, back],
  ],
  blackout: [ // se agazapa, se envuelve en la capa y mira para abajo; cuando se va la luz, ya está
    [0, back], [0.3, { ...GATHER, hips: [0, 0.7, -0.04], chestR: [0.1, 0.4, 0], look: [0, 0.3, 0], handL: [0.02, -0.1, 0.2], handR: [-0.04, -0.12, 0.16] }], [1.2, { ...GATHER, hips: [0, 0.68, -0.04], chestR: [0.1, 0.42, 0], look: [0, 0.3, 0], handL: [0.02, -0.1, 0.2], handR: [-0.04, -0.12, 0.16] }],
    [7, { ...GATHER, hips: [0, 0.7, -0.04], chestR: [0.1, 0.4, 0], look: [0, 0.2, 0] }], [7.5, { ...GATHER, hips: [0, 0.72, -0.04], chestR: [0.1, 0.36, 0], look: [0, 0, 0] }], [7.8, back],
  ],
  thunder: [ // junta fuerza agachado y se estira entero mirando al cielo
    [0, back], [0.26, { ...GATHER, chestR: [0.1, 0.5, 0] }], [0.46, { ...PLANTED, hips: [0, 0.94, -0.03], hipsR: [-0.55, -0.06, 0], chestR: [0.1, -0.2, 0], look: [0, -0.35, 0] }],
    [0.58, { ...PLANTED, hips: [0, 0.95, 0], hipsR: [-0.55, -0.08, 0], chestR: [0.1, -0.24, 0], look: [0, -0.4, 0] }], [1.24, { ...PLANTED, hips: [0, 0.94, 0], hipsR: [-0.55, -0.06, 0], chestR: [0.1, -0.2, 0], look: [0, -0.35, 0] }], [1.7, back],
  ],
  bigFire: [ // toma aire echándose para atrás y se inclina de golpe, con la cabeza hacia el rival
    [0, back], [0.4, { ...PLANTED, hips: [0, 0.9, -0.14], hipsR: [-0.6, -0.14, 0], chestR: [0.1, -0.4, 0], look: [0, -0.35, 0], turnR: [-1, 0, 0] }],
    [0.7, { ...PLANTED, hips: [0, 0.8, 0.08], hipsR: [-0.6, 0.4, 0], chestR: [0.1, 0.62, 0], look: [0, -0.15, 0], turnR: [-0.9, 0.6, 0] }], [1.02, { ...PLANTED, hips: [0, 0.8, 0.04], hipsR: [-0.6, 0.36, 0], chestR: [0.1, 0.56, 0], look: [0, -0.15, 0], turnR: [-0.9, 0.55, 0] }], [1.4, back],
  ],
  acid: [
    [0, back], [0.38, { ...PLANTED, hips: [0, 0.86, -0.14], hipsR: [-0.6, -0.1, 0], chestR: [0.1, -0.36, 0], look: [0, -0.35, 0], turnR: [-1, 0, 0] }],
    [0.66, { ...PLANTED, hips: [0, 0.78, 0.08], hipsR: [-0.6, 0.38, 0], chestR: [0.1, 0.58, 0], look: [0, -0.15, 0], turnR: [-0.9, 0.6, 0] }], [1.1, { ...PLANTED, hips: [0, 0.78, 0.05], hipsR: [-0.6, 0.34, 0], chestR: [0.1, 0.52, 0], look: [0, -0.15, 0], turnR: [-0.9, 0.55, 0] }], [1.5, back],
  ],
  bats: [
    [0, back], [0.36, { ...GATHER, hips: [0, 0.8, -0.08], chestR: [0.1, 0.5, 0], look: [0, 0.35, 0] }],
    [0.6, { ...PLANTED, hips: [0, 0.93, 0.08], hipsR: [-0.5, -0.1, 0], chestR: [0.1, -0.24, 0], look: [0, 0, 0] }], [1.14, { ...PLANTED, hips: [0, 0.92, 0.07], hipsR: [-0.5, -0.08, 0], chestR: [0.1, -0.2, 0], look: [0, 0.05, 0] }], [1.55, back],
  ],
  flame: [ // lleva el brazo de adelante a la cintura y lo estira; afirma el cuerpo contra el empuje del fuego
    [0, back], [0.24, { ...GATHER, hips: [0, 0.84, -0.1], chestR: [0.3, 0.16, 0], handL: [0.12, -0.3, 0.1] }],
    [0.42, { ...PLANTED, hips: [0, 0.83, 0.06], hipsR: [-0.95, 0.12, 0], chestR: [-0.3, 0.2, 0], handL: [0.05, -0.02, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], handR: [-0.12, -0.12, 0.16], look: [0, 0.14, 0] }],
    [2.05, { ...PLANTED, hips: [0, 0.83, 0], hipsR: [-0.95, 0.08, 0], chestR: [-0.3, 0.14, 0], handL: [0.05, 0.01, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], handR: [-0.12, -0.12, 0.16], look: [0, 0.14, 0] }], [2.45, back],
  ],
  torpedo: [ // se agazapa y se lanza estirado; el cuerpo se acuesta en el aire (`spinOf`)
    [0, back], [0.3, { ...GATHER, hips: [0, 0.6, -0.14], hipsR: [-0.6, 0.45, 0], chestR: [0.1, 0.4, 0], look: [0, -0.15, 0] }], [0.4, { hips: [0, 0.6, -0.12], footL: [0.1, 0.022, 0.2], footR: [-0.14, 0.022, -0.3], freeL: [1, 0, 0], freeR: [1, 0, 0] }],
    [0.52, { hips: [0, 1.12, 0], hipsR: [-0.2, 0.02, 0], chestR: [0, -0.02, 0], look: [0, -0.5, 0], footL: [0.09, 0.17, 0.04], footR: [-0.09, 0.17, -0.06], freeL: [0, 0.95, 0], freeR: [0, 0.95, 0], poleL: [0, 0.1, 1], poleR: [0, 0.1, 1] }],
    [1, { hips: [0, 1.12, 0], hipsR: [-0.2, 0.02, 0], chestR: [0, -0.02, 0], look: [0, -0.5, 0], footL: [0.09, 0.17, 0.02], footR: [-0.09, 0.17, -0.04], freeL: [0, 0.95, 0], freeR: [0, 0.95, 0], poleL: [0, 0.1, 1], poleR: [0, 0.1, 1] }],
    [1.28, { hips: [0, 0.8, 0], hipsR: [-0.65, 0.2, 0], chestR: [0.12, 0.25, 0], look: [0, 0.1, 0], footL: [0.11, 0.05, 0.28], footR: [-0.15, 0.06, -0.2], freeL: [0.9, 0.2, 0], freeR: [0.9, 0.3, 0] }], [1.5, back],
  ],
  grenades: [ // se lleva las manos al cinturón, las estira y las granadas salen de a una
    [0, back], [0.3, { ...GATHER, hips: [0, 0.83, -0.1], chestR: [0.15, 0.3, 0], look: [0, 0.2, 0], handL: [0.14, -0.45, 0.15], handR: [-0.16, -0.45, 0.05] }],
    [0.48, { ...PLANTED, hips: [0, 0.85, 0.08], hipsR: [-0.25, 0.14, 0], chestR: [0.12, 0.2, 0], handL: [0.12, 0.08, 1.02], handR: [-0.1, -0.16, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }],
    [1.02, { ...PLANTED, hips: [0, 0.85, 0.04], hipsR: [-0.25, 0.12, 0], chestR: [0.12, 0.16, 0], handL: [0.12, 0.08, 1.02], handR: [-0.1, -0.16, 1.02], elbL: [0.7, -0.7, 0], elbR: [-0.7, -0.7, 0], thL: [-1, 0.12, 0], thR: [1, 0.12, 0], look: [0, 0.14, 0] }], [1.4, back],
  ],
  // Agachado: las piñas van a la panza y la patada barre las piernas.
  lowJab: [
    [0, low],
    [0.05, { hips: [0, 0.55, -0.06], hipsR: [-0.66, 0.26, 0], handL: [0.05, -0.11, 0.3], chestR: [0.2, 0.3, 0] }],
    [0.13, { hips: [0, 0.555, 0.05], hipsR: [-0.95, 0.28, 0.02], handL: [0.03, -0.14, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], chestR: [-0.32, 0.3, 0.05], handR: [-0.09, -0.07, 0.18], look: [0, 0.12, 0] }],
    [0.21, { hips: [0, 0.555, 0.05], hipsR: [-0.95, 0.28, 0.02], handL: [0.03, -0.145, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], chestR: [-0.32, 0.3, 0.05] }],
    [0.42, low],
  ],
  lowCross: [
    [0, low],
    [0.06, { hipsR: [-0.84, 0.26, 0], chestR: [0.02, 0.3, 0.02], hips: [-0.01, 0.55, -0.07], handR: [-0.13, -0.13, 0.14] }],
    [0.17, { hipsR: [0.05, 0.3, 0], hips: [0.03, 0.56, 0.06], turnR: [-0.2, 0.95, 0], poleR: [0, 0.15, 1], handR: [0, -0.15, 1.06], elbR: [-0.8, -0.65, 0], thR: [1, 0.12, 0], chestR: [0.48, 0.32, -0.05], handL: [0.07, -0.06, 0.18], elbL: [0.55, -1, 0], look: [0.04, 0.12, 0] }],
    [0.26, { hipsR: [0.07, 0.3, 0], hips: [0.03, 0.56, 0.06], turnR: [-0.2, 0.95, 0], poleR: [0, 0.15, 1], handR: [0, -0.155, 1.06], elbR: [-0.8, -0.65, 0], thR: [1, 0.12, 0], chestR: [0.48, 0.32, -0.05], handL: [0.07, -0.06, 0.18] }],
    [0.52, low],
  ],
  lowKick: [
    [0, low],
    [0.09, { hips: [-0.03, 0.56, -0.1], hipsR: [-0.9, 0.16, -0.05], chestR: [0.25, 0.22, 0], footL: [0.12, 0.17, 0.3], freeL: [0, 0.2, 0], poleL: [0, 0.8, 0.6] }],
    [0.22, { hips: [-0.04, 0.55, -0.1], hipsR: [-1.35, -0.06, -0.2], chestR: [0.25, 0.1, -0.05], footL: [0.04, 0.1, 1.05], freeL: [0, -0.15, 0], poleL: [0, 0.9, 0.3], turnR: [-1.5, 0.6, 0], poleR: [-0.8, 0.2, 0.6], handL: [0.1, -0.16, 0.3], handR: [-0.13, -0.12, 0.22], look: [0, 0.14, 0] }],
    [0.33, { hips: [-0.04, 0.55, -0.1], hipsR: [-1.35, -0.06, -0.2], chestR: [0.25, 0.1, -0.05], footL: [0.04, 0.1, 1.05], freeL: [0, -0.15, 0], poleL: [0, 0.9, 0.3], turnR: [-1.5, 0.6, 0], poleR: [-0.8, 0.2, 0.6], handL: [0.1, -0.16, 0.3] }],
    [0.47, { hips: [-0.03, 0.56, -0.08], hipsR: [-0.95, 0.16, -0.05], footL: [0.12, 0.13, 0.36], freeL: [0.2, 0.1, 0], poleL: [0, 0.6, 0.8] }],
    [0.66, low],
  ],
  // Patada voladora: una pierna estirada adelante y la otra recogida.
  airKick: [
    [0, {}],
    [0.1, { hipsR: [-1.2, 0, -0.2], chestR: [0.25, 0.1, -0.05], footL: [0.12, 0.68, 0.24], poleL: [-0.1, 0.65, 0.75], freeL: [0, 0.2, 0] }],
    [0.2, { hipsR: [-1.55, -0.08, -0.5], chestR: [0.2, 0.05, -0.1], footL: [-0.02, 0.83, 0.92], poleL: [-0.6, 0.7, 0], freeL: [0, -0.05, 0], footR: [-0.16, 0.5, -0.12], poleR: [-0.6, 0.1, 0.8], freeR: [0, 0.7, 0], handL: [0.1, -0.3, 0.2], handR: [-0.16, 0.06, 0.24], look: [0, 0.12, -0.08] }],
    [0.44, { hipsR: [-1.55, -0.08, -0.5], chestR: [0.2, 0.05, -0.1], footL: [-0.02, 0.8, 0.92], poleL: [-0.6, 0.7, 0], freeL: [0, -0.05, 0], footR: [-0.16, 0.58, -0.18], poleR: [-0.6, 0.1, 0.8], freeR: [0, 0.7, 0], handL: [0.1, -0.3, 0.2] }],
    [0.6, { hipsR: [-0.8, 0.12, 0], chestR: [0.16, 0.16, 0], footL: [0.1, 0.2, 0.28], poleL: [-0.12, 0.2, 1], freeL: [0.3, 0.4, 0], footR: [-0.15, 0.16, -0.12], poleR: [-0.55, 0.1, 0.8], freeR: [0.3, 0.5, 0], handL: [0.05, -0.1, 0.33], handR: [-0.1, -0.12, 0.2] }],
  ],
};
// ---- Los ataques de los 19 personajes del 1/1/2027 (en qué momento pasa cada cosa: landFightersStrikes.ts y `VOLLEYS`).
const LEGS: Key = { footL: [0.1, 0.022, 0.36], footR: [-0.15, 0.022, -0.24], turnL: [-0.3, 0, 0], turnR: [-1, 0.4, 0], poleL: [-0.12, 0.1, 1], poleR: [-0.62, 0.1, 0.8], freeL: [1, 0, 0], freeR: [1, 0, 0] };
// Una patada con la pierna de adelante: la rodilla arriba y la pierna estirada a la altura `y`.
const KNEE: Key = { hips: [-0.05, 0.93, -0.02], hipsR: [-1.2, -0.02, -0.25], chestR: [0.3, 0.06, -0.08], footL: [0.12, 0.78, 0.2], poleL: [0, 0.62, 0.8], freeL: [0, 0.7, 0], turnL: [-0.6, 0.6, 0], footR: [-0.15, 0.022, -0.2], freeR: [1, 0, 0], turnR: [-1.75, 0.12, 0], poleR: [-0.95, 0.1, 0.25], handL: [0.06, -0.14, 0.26], handR: [-0.1, -0.09, 0.2], elbL: [0.35, -1, -0.05], elbR: [-0.62, -1, 0.05] };
const legUp = (y: number, lean: number): Key => ({ ...KNEE, hips: [-0.04, 0.95, 0.07], hipsR: [-1.6, -0.06 - lean * 0.2, -0.3 - lean * 0.34], chestR: [0.24, 0.03, -0.1 - 0.06 * lean], footL: [-0.02, y, 1 - 0.1 * lean], poleL: [-0.7, 0.5, 0.2], freeL: [0, 0.85, 0], turnR: [-2.2, 0.16, 0], poleR: [-1, 0.1, -0.3], handL: [0.1, -0.24, 0.3], handR: [-0.14, 0, 0.22], look: [0, 0.03, -0.1 * lean] });
const UP: Key = { ...PLANTED, hips: [0, 0.95, 0], hipsR: [-0.55, -0.08, 0], chestR: [0.1, -0.24, 0], look: [0, -0.35, 0] };
const SPIT: Key = { ...PLANTED, hips: [0, 0.78, 0.08], hipsR: [-0.6, 0.38, 0], chestR: [0.1, 0.58, 0], look: [0, -0.15, 0], turnR: [-0.9, 0.6, 0] };
const spitting: Clip = [[0, back], [0.36, { ...PLANTED, hips: [0, 0.86, -0.14], hipsR: [-0.6, -0.1, 0], chestR: [0.1, -0.36, 0], look: [0, -0.35, 0], turnR: [-1, 0, 0] }], [0.58, SPIT], [1.48, { ...SPIT, hips: [0, 0.78, 0.04], chestR: [0.1, 0.52, 0] }], [1.9, back]];
const FIST_L: Key = { ...LEGS, ...LEFT_HIT }, FIST_R: Key = { ...LEGS, ...RIGHT_HIT };
const DOWN: Key = { ...PLANTED, hips: [0, 0.7, 0.06], hipsR: [-0.55, 0.58, 0], chestR: [0.1, 0.7, 0], look: [0, 0.2, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] }, RAISED: Key = { ...PLANTED, hips: [0, 0.94, -0.03], hipsR: [-0.5, -0.2, 0], chestR: [0.1, -0.4, 0], look: [0, 0.1, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] };
const FLYING: Key = { hips: [0, 0.96, 0.05], hipsR: [-1.3, -0.1, -0.3], chestR: [0.25, 0.05, -0.05], look: [0, 0.25, 0], footL: [0, 0.98, 1.0], poleL: [-0.4, 0.8, 0.2], freeL: [0, 0.3, 0], footR: [-0.14, 0.6, -0.06], poleR: [-0.5, 0.3, 0.9], freeR: [0, 0.75, 0], handL: [0.14, -0.28, 0.2], handR: [-0.28, -0.02, -0.1], elbL: [0.6, -0.8, -0.2], elbR: [-0.9, -0.3, -0.4] };
const FRESH: Record<Fresh, Clip> = {
  goldFire: [ // lleva la mano de adelante a la cintura y la estira hacia el rival
    [0, back], [0.26, { ...GATHER, hips: [0, 0.84, -0.1], chestR: [0.3, 0.16, 0], handL: [0.12, -0.3, 0.1] }],
    [0.5, { ...PLANTED, hips: [0, 0.84, 0.07], hipsR: [-0.95, 0.12, 0], chestR: [-0.3, 0.16, 0], handL: [0.05, 0.02, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], handR: [-0.12, -0.2, 0.14], look: [0, 0.1, 0] }],
    [1.12, { ...PLANTED, hips: [0, 0.85, 0.05], hipsR: [-0.95, 0.1, 0], chestR: [-0.3, 0.13, 0], handL: [0.05, 0.05, 1.02], elbL: [0.75, -0.7, 0], thL: [-1, 0.12, 0], handR: [-0.12, -0.2, 0.14], look: [0, 0.1, 0] }], [1.5, back],
  ],
  energyPunches: flurry([0.3, 0.57, 0.84, 1.11, 1.38], 1.8),
  rocket: CLIPS.missiles, redMoon: CLIPS.fireDragon, goldCross: CLIPS.fireDragon, piranhas: spitting, spits: spitting,
  blackSmoke: [[0, back], [0.28, { ...GATHER, chestR: [0.1, 0.5, 0] }], [0.58, UP], [1.2, UP], [1.6, back]], lavaRain: [[0, back], [0.28, { ...GATHER, chestR: [0.1, 0.5, 0] }], [0.58, UP], [1.2, UP], [1.6, back]],
  airstrike: [[0, back], [0.24, { ...GATHER, hips: [0, 0.84, -0.06], chestR: [0.15, 0.24, 0] }], [0.48, { ...PLANTED, hips: [0, 0.93, 0.02], hipsR: [-0.8, -0.02, 0], chestR: [-0.1, -0.1, 0], look: [0, -0.3, 0] }], [1.2, { ...PLANTED, hips: [0, 0.92, 0.02], hipsR: [-0.8, 0, 0], chestR: [-0.1, -0.08, 0], look: [0, -0.1, 0] }], [1.6, back]],
  shadowCombo: [ // se agazapa y desaparece; aparece atrás del rival y va intercalando piñas y patadas
    [0, back], [0.3, { ...GATHER, hips: [0, 0.68, -0.04], chestR: [0.1, 0.5, 0], look: [0, 0.3, 0] }], [0.7, { ...GATHER, hips: [0, 0.72, 0] }], [0.8, { ...LEGS, ...LEFT_LOAD }],
    [0.89, FIST_L], [0.95, FIST_L], [1.03, KNEE], [1.12, legUp(1, 0.2)], [1.18, legUp(1, 0.2)], [1.27, { ...LEGS, ...RIGHT_LOAD }], [1.35, FIST_R], [1.41, FIST_R], [1.49, KNEE], [1.58, legUp(1.22, 0.6)], [1.64, legUp(1.22, 0.6)], [1.73, { ...LEGS, ...LEFT_LOAD }], [1.81, FIST_L], [1.87, FIST_L], [1.97, KNEE], [2.07, legUp(1.46, 1)], [2.18, legUp(1.46, 1)], [2.32, KNEE], [2.55, back],
  ],
  mimic: [[0, back], [0.3, { ...GATHER, hips: [0, 0.74, -0.04], chestR: [0.1, 0.5, 0], look: [0, 0.35, 0] }], [0.52, { ...GATHER, hips: [0, 0.68, -0.04], chestR: [0.1, 0.58, 0], look: [0, 0.4, 0] }], [1, back]],
  tigerRush: (() => { // se agazapa, salta con las garras adelante y descarga las ocho piñas
    const out: Clip = [[0, back], [0.28, { ...GATHER, hips: [0, 0.6, -0.12], hipsR: [-0.6, 0.4, 0], chestR: [0.1, 0.4, 0], look: [0, -0.15, 0] }], [0.5, { hips: [0, 0.98, 0.04], hipsR: [-0.5, 0.25, 0], chestR: [0.1, 0.1, 0], look: [0, 0.1, 0], footL: [0.1, 0.36, 0.1], poleL: [0, 0.4, 1], freeL: [0, 0.6, 0], footR: [-0.14, 0.22, -0.3], poleR: [-0.3, 0.3, 0.9], freeR: [0, 0.8, 0] }], [0.79, { ...LEGS, ...LEFT_LOAD, hips: [0, 0.8, 0.04] }]];
    for (let i = 0; i < 8; i++) { const t = 0.88 + i * 0.13, hit = i % 2 ? FIST_R : FIST_L; out.push([t - 0.012, hit], [t + 0.035, hit]); } out.push([2.3, back]); return out;
  })(),
  tripleSmash: [
    [0, back], [0.2, { hips: [0, 0.7, -0.05], hipsR: [-0.55, 0.36, 0], chestR: [0.1, 0.4, 0], look: [0, -0.1, 0] }],
    [0.38, { hips: [0, 0.96, 0], hipsR: [-0.45, -0.18, 0], chestR: [0.1, -0.34, 0], look: [0, 0.1, 0], footL: [0.11, 0.3, 0.12], poleL: [0, 0.4, 1], freeL: [0, 0.7, 0], footR: [-0.13, 0.26, -0.24], poleR: [-0.3, 0.3, 0.9], freeR: [0, 0.8, 0] }],
    [0.54, { hips: [0, 0.96, -0.02], hipsR: [-0.45, -0.26, 0], chestR: [0.1, -0.46, 0], look: [0, 0.2, 0], footL: [0.11, 0.42, 0.1], poleL: [0, 0.4, 1], freeL: [0, 0.7, 0], footR: [-0.13, 0.36, -0.26], poleR: [-0.3, 0.3, 0.9], freeR: [0, 0.8, 0] }],
    [0.67, { hips: [0, 0.9, 0.06], hipsR: [-0.5, 0.4, 0], chestR: [0.1, 0.5, 0], look: [0, 0.25, 0], footL: [0.12, 0.2, 0.34], freeL: [0.2, 0.3, 0], footR: [-0.15, 0.16, -0.24], freeR: [0.2, 0.6, 0] }],
    [0.8, DOWN], [1.06, RAISED], [1.21, DOWN], [1.34, DOWN], [1.6, RAISED], [1.75, DOWN], [1.95, DOWN], [2.35, back],
  ],
  missileKick: [
    [0, back], [0.3, { ...GATHER, hips: [0, 0.6, -0.14], hipsR: [-0.6, 0.45, 0], chestR: [0.1, 0.4, 0], look: [0, -0.15, 0] }], [0.4, { hips: [0, 0.64, -0.1], footL: [0.1, 0.022, 0.2], footR: [-0.14, 0.022, -0.3], freeL: [1, 0, 0], freeR: [1, 0, 0] }],
    [0.52, FLYING], [1.02, FLYING], [1.3, { hips: [0, 0.82, 0], hipsR: [-0.68, 0.18, 0], chestR: [0.12, 0.22, 0], look: [0, 0.1, 0], footL: [0.11, 0.05, 0.28], footR: [-0.15, 0.06, -0.2], freeL: [0.9, 0.2, 0], freeR: [0.9, 0.3, 0] }], [1.5, back],
  ],
  quakeLift: [ // salta en el lugar, cae con todo el peso, aguanta agazapado mientras el rival viene volando y lo espera con el gancho
    [0, back], [0.28, { ...GATHER, hips: [0, 0.62, -0.06], chestR: [0.1, 0.46, 0] }],
    [0.55, { hips: [0, 0.97, 0], hipsR: [-0.5, 0.1, 0], chestR: [0.1, 0, 0], look: [0, 0.1, 0], footL: [0.13, 0.46, 0.2], poleL: [0, 0.5, 1], freeL: [0, 0.5, 0], footR: [-0.15, 0.42, -0.1], poleR: [-0.3, 0.4, 0.9], freeR: [0, 0.6, 0] }],
    [1, { ...PLANTED, hips: [0, 0.8, 0], hipsR: [-0.6, 0.3, 0], chestR: [0.1, 0.4, 0], look: [0, 0.1, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] }], [1.08, { ...PLANTED, hips: [0, 0.6, 0.02], hipsR: [-0.6, 0.48, 0], chestR: [0.1, 0.5, 0], look: [0, -0.1, 0], freeL: [1, 0, 0], freeR: [1, 0, 0] }],
    [1.45, { ...PLANTED, hips: [0, 0.72, 0.02], hipsR: [-0.5, 0.3, 0], chestR: [0.2, 0.34, 0], look: [0, -0.3, 0] }],
    [1.8, { ...LEGS, hips: [0.02, 0.72, 0.04], hipsR: [-0.4, 0.28, 0], chestR: [0.3, 0.36, -0.1], handL: [0.1, -0.46, 0.26], elbL: [0.5, -0.8, -0.4], thL: [-0.5, 0.3, 0.8], handR: [-0.08, 0.02, 0.2], look: [0, -0.1, 0] }],
    [1.95, { ...LEGS, handL: [0.02, 0.4, 0.52], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.945, 0.12], hipsR: [-1, -0.08, 0], chestR: [-0.34, -0.14, 0.08], turnR: [-0.9, 0.95, 0], handR: [-0.1, 0.03, 0.18], look: [0.02, -0.14, 0] }],
    [2.14, { ...LEGS, handL: [0.02, 0.56, 0.4], elbL: [0.3, -1, 0.3], thL: [-0.7, 0.2, -0.8], hips: [0.02, 0.945, 0.12], hipsR: [-1.02, -0.08, 0], chestR: [-0.34, -0.16, 0.08], turnR: [-0.9, 0.98, 0], look: [0.02, -0.18, 0] }], [2.55, back],
  ],
  dragonKicks: (() => { const out: Clip = [[0, back]]; [0.3, 0.6, 0.9, 1.2, 1.5].forEach((t, i) => { const hit = legUp([1, 1.2, 1.05, 1.3, 1.15][i], [0.2, 0.5, 0.2, 0.7, 0.4][i]); out.push([t - 0.13, KNEE], [t, hit], [t + 0.07, hit]); }); out.push([1.72, KNEE], [2.05, back]); return out; })(),
};
// Cuando le pegan. Arriba: la cabeza y el pecho se van para atrás; abajo: se dobla sobre la panza. De 0 a 1 es lo que dura quedar sentido.
// Noqueado (en segundos): se afloja entero; landFightersView.ts lo acuesta. Festejando: los brazos en alto.
const HURTS: Record<Hurt, Clip> = {
  high: [
    [0, {}],
    [0.16, { hips: [0, 0.89, -0.1], hipsR: [-0.8, -0.12, 0.05], chestR: [0.1, -0.42, 0.1], look: [-0.2, -0.6, 0.15], handL: [0.2, -0.02, 0.34], handR: [-0.26, -0.16, 0.12], elbL: [0.8, -0.6, 0], elbR: [-0.9, -0.6, -0.2], footL: [0.1, 0.06, 0.24], turnL: [-0.3, -0.25, 0], footR: [-0.15, 0.022, -0.28], turnR: [-1, 0.1, 0] }],
    [0.5, { hips: [0, 0.875, -0.1], hipsR: [-0.76, -0.04, 0.03], chestR: [0.12, -0.2, 0.05], look: [-0.12, -0.25, 0.08], handL: [0.14, -0.1, 0.3], handR: [-0.2, -0.16, 0.16], footL: [0.1, 0.022, 0.24] }],
    [1, { hips: [0, 0.9, -0.03], hipsR: [-0.72, 0.1, 0], chestR: [0.16, 0.14, 0], look: [-0.06, 0.08, 0], handL: [0.04, -0.06, 0.35], handR: [-0.09, -0.1, 0.2], footL: [0.1, 0.022, 0.3], footR: [-0.15, 0.022, -0.21], turnL: [-0.3, 0, 0], turnR: [-1, 0.28, 0] }],
  ],
  low: [
    [0, {}],
    [0.18, { hips: [0, 0.8, -0.2], hipsR: [-0.7, 0.45, 0], chestR: [0.1, 0.62, 0], look: [0, 0.42, 0], handL: [0.1, -0.3, 0.2], handR: [-0.1, -0.34, 0.16], elbL: [0.7, -0.6, -0.4], elbR: [-0.7, -0.6, -0.4], turnR: [-0.9, 0.5, 0] }],
    [0.55, { hips: [0, 0.82, -0.16], hipsR: [-0.7, 0.36, 0], chestR: [0.12, 0.45, 0], look: [0, 0.3, 0], handL: [0.09, -0.24, 0.22], handR: [-0.1, -0.28, 0.18] }],
    [1, { hips: [0, 0.89, -0.04], hipsR: [-0.72, 0.13, 0], chestR: [0.16, 0.2, 0], look: [-0.06, 0.12, 0], handL: [0.04, -0.08, 0.34], handR: [-0.09, -0.11, 0.2], elbL: [0.35, -1, -0.05], elbR: [-0.62, -1, 0.05], turnR: [-1, 0.28, 0] }],
  ],
  ko: [
    [0, {}],
    [0.14, { hips: [0, 0.92, -0.04], hipsR: [-0.7, -0.2, 0], chestR: [0, -0.5, 0.1], look: [-0.2, -0.7, 0.2], handL: [0.3, 0.12, 0.3], handR: [-0.34, 0.05, 0.12], elbL: [1, -0.3, 0], elbR: [-1, -0.3, 0], footL: [0.12, 0.2, 0.26], freeL: [0.2, 0.3, 0], poleL: [0, 0.4, 1], footR: [-0.14, 0.12, 0.02], freeR: [0.2, 0.4, 0] }],
    [0.6, { hips: [0, 0.93, 0], hipsR: [-0.7, -0.05, 0], chestR: [0, -0.18, 0], look: [-0.1, -0.3, 0.1], handL: [0.3, 0.3, 0.12], handR: [-0.34, -0.42, 0.1], elbL: [1, 0.2, 0], elbR: [-1, -0.4, 0], footL: [0.12, 0.17, 0.2], freeL: [0.1, 0.5, 0], poleL: [0, 0.4, 1], footR: [-0.14, 0.03, 0.02], freeR: [0.1, 0.8, 0] }],
  ],
  // Bloqueó: la guardia alta aguanta el golpe y cede un poco.
  block: [
    [0, {}],
    [0.3, { hips: [0, 0.87, -0.09], chestR: [0.12, 0.14, 0], handL: [0.05, 0.1, 0.16], handR: [-0.07, 0.09, 0.14], look: [0, 0.1, 0] }],
    [1, { hips: [0, 0.875, -0.03], chestR: [0.12, 0.3, 0], handL: [0.05, 0.13, 0.23], handR: [-0.07, 0.12, 0.21], look: [0, 0.3, 0] }],
  ],
};
// El salto según la velocidad vertical (1 = recién despega, −1 = por caer): se estira, junta las rodillas y busca el piso.
const LEAP: Clip = [
  [-1.05, { hips: [0, 0.93, 0], hipsR: [-0.6, 0.14, 0], chestR: [0.12, 0.16, 0], footL: [0.12, 0.05, 0.24], turnL: [-0.3, 0.45, 0], poleL: [-0.05, 0.1, 1], freeL: [0.8, 0.4, 0], footR: [-0.14, 0.07, -0.1], turnR: [-0.75, 0.6, 0], poleR: [-0.4, 0.1, 0.9], freeR: [0.8, 0.4, 0], handL: [0.2, -0.13, 0.33], handR: [-0.24, -0.13, 0.2], elbL: [0.8, -0.7, -0.1], elbR: [-0.9, -0.7, -0.1] }],
  [-0.35, { hips: [0, 0.93, 0], hipsR: [-0.62, 0.2, 0], chestR: [0.12, 0.2, 0], footL: [0.12, 0.3, 0.2], poleL: [-0.02, 0.35, 1], freeL: [0.2, 0.5, 0], footR: [-0.14, 0.34, -0.23], poleR: [-0.4, 0.25, 0.9], freeR: [0.2, 0.6, 0], handL: [0.14, -0.08, 0.35], handR: [-0.2, -0.1, 0.22], elbL: [0.6, -0.9, 0], elbR: [-0.8, -0.8, 0] }],
  [0.15, { hips: [0, 0.95, 0], hipsR: [-0.62, 0.22, 0], chestR: [0.14, 0.22, 0], footL: [0.14, 0.6, 0.235], poleL: [0, 0.5, 1], freeL: [0, 0.6, 0], footR: [-0.15, 0.31, -0.27], poleR: [-0.4, 0.4, 0.9], freeR: [0, 0.75, 0], handL: [0.08, 0.09, 0.38], handR: [-0.14, 0.065, 0.22], elbL: [0.45, -1, 0], elbR: [-0.7, -0.9, 0] }],
  [0.7, { hips: [0, 0.97, 0.02], hipsR: [-0.55, 0.06, 0], chestR: [0.16, 0.04, 0], footL: [0.11, 0.17, 0.06], poleL: [0, 0.2, 1], freeL: [0, 0.9, 0], footR: [-0.13, 0.08, -0.2], poleR: [-0.35, 0.1, 0.9], freeR: [0, 1, 0], handL: [0.08, 0.06, 0.36], handR: [-0.13, 0.03, 0.3] }],
  [1.05, { hips: [0, 0.965, 0.03], hipsR: [-0.55, 0.04, 0], chestR: [0.16, 0, 0], footL: [0.1, 0.07, 0.14], turnL: [-0.3, 0.9, 0], poleL: [0, 0.1, 1], freeL: [0.3, 0.9, 0], footR: [-0.14, 0.05, -0.2], turnR: [-0.7, 0.95, 0], poleR: [-0.4, 0, 0.9], freeR: [0.3, 1, 0], handL: [0.08, 0.05, 0.34], handR: [-0.13, 0.02, 0.28], elbL: [0.5, -0.9, 0], elbR: [-0.7, -0.9, 0] }],
];

// ------------------------------------------------------------------ Interpolar las claves
// Cada medida tiene su propia pista; la curva es suave y no se pasa de las claves (Hermite monótona).
export type Flat = Float64Array;
const N = POSE_KEYS.length * 3;
type Track = { t: number[]; v: number[]; m: number[] };
function tracksOf(clip: Clip): Track[] {
  return Array.from({ length: N }, (_, i) => {
    const key = POSE_KEYS[Math.floor(i / 3)], c = i % 3, t: number[] = [], v: number[] = [];
    for (const [at, k] of clip) { const p = k[key]; if (p) { t.push(at); v.push(p[c]); } }
    const n = t.length, m = new Array<number>(n).fill(0);
    for (let j = 1; j < n - 1; j++) {
      const a = (v[j] - v[j - 1]) / (t[j] - t[j - 1]), b = (v[j + 1] - v[j]) / (t[j + 1] - t[j]);
      if (a * b > 0) m[j] = 2 * a * b / (a + b);
    }
    return { t, v, m };
  });
}
function sample({ t, v, m }: Track, at: number): number {
  const n = t.length; if (at <= t[0]) return v[0]; if (at >= t[n - 1]) return v[n - 1];
  let j = 0; while (at > t[j + 1]) j++;
  const h = t[j + 1] - t[j], u = (at - t[j]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v[j] + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * v[j + 1] + (u3 - u2) * h * m[j + 1];
}
const TRACKS = Object.fromEntries(Object.entries({ ...CLIPS, ...FRESH }).map(([k, c]) => [k, tracksOf(c)])) as Record<Move, Track[]>;
const LEAP_T = tracksOf(LEAP);
const HURT_T = Object.fromEntries(Object.entries(HURTS).map(([k, c]) => [k, tracksOf(c)])) as Record<Hurt, Track[]>;
const flat = (p: Pose): Flat => Float64Array.from(POSE_KEYS.flatMap(k => p[k]));
export const unflat = (f: Flat): Pose => Object.fromEntries(POSE_KEYS.map((k, i) => [k, [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]]])) as unknown as Pose;
const at = (k: keyof Pose, c = 0) => POSE_KEYS.indexOf(k as (typeof POSE_KEYS)[number]) * 3 + c;
function overlay(out: Flat, tracks: Track[], t: number) { for (let i = 0; i < N; i++) if (tracks[i].t.length) out[i] = sample(tracks[i], t); }

// Espejar: la izquierda pasa a ser la derecha.
const TWIN = POSE_KEYS.map(k => POSE_KEYS.indexOf((k.endsWith('L') ? `${k.slice(0, -1)}R` : k.endsWith('R') && k !== 'hipsR' && k !== 'chestR' ? `${k.slice(0, -1)}L` : k) as (typeof POSE_KEYS)[number]));
const FLIP = POSE_KEYS.map((k): V3 => (k === 'hipsR' || k === 'chestR' || k === 'look' ? [-1, 1, -1] : k.startsWith('turn') ? [-1, 1, 1] : k.startsWith('free') ? [1, 1, 1] : [-1, 1, 1]));
export function mirror(p: Flat): Flat {
  const o = new Float64Array(N);
  for (let i = 0; i < POSE_KEYS.length; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = p[TWIN[i] * 3 + c] * FLIP[i][c];
  return o;
}

// ------------------------------------------------------------------ Quieto y caminando
const TAU = Math.PI * 2, BASE = flat(STANCE), LOW = flat(DUCK);
function idle(p: Flat, time: number) { // el rebote del boxeador y la respiración, cada parte con su demora
  const b = time * TAU * 0.95, s = Math.sin;
  p[at('hips', 1)] += -0.012 + 0.012 * s(b); p[at('hips', 2)] += 0.014 * s(b / 2); p[at('hips', 0)] += 0.008 * s(b / 2 + 1);
  p[at('hipsR', 0)] += 0.03 * s(b / 2 + 0.6);
  p[at('chestR', 1)] += 0.018 * s(b - 0.9); p[at('chestR', 0)] += 0.03 * s(b / 2 + 0.2);
  p[at('handL', 1)] += 0.011 * s(b - 1.3); p[at('handL', 2)] += 0.014 * s(b / 2 - 0.6);
  p[at('handR', 1)] += 0.01 * s(b - 1.7); p[at('handR', 2)] += 0.008 * s(b / 2 - 1);
  p[at('turnR', 1)] += 0.05 + 0.05 * s(b + 0.4);
}
export const STRIDE = 1.0; // metros por ciclo (dos pasos)
const PLANT = 0.6; // parte del ciclo con el pie apoyado
const sm = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
// Un pie en el ciclo: apoya el talón, el cuerpo pasa por encima, empuja con la punta y la pierna vuelve doblada.
export function step(u: number): { z: number; y: number; pitch: number } {
  const reach = STRIDE * PLANT / 2;
  if (u < PLANT) { const k = u / PLANT; return { z: reach - STRIDE * u, y: 0, pitch: -0.22 * (1 - sm(k / 0.2)) + 0.48 * sm((k - 0.61) / 0.39) }; }
  const k = (u - PLANT) / (1 - PLANT), v = STRIDE * (1 - PLANT); // (sale y llega con la velocidad del piso)
  const h = 2 * k ** 3 - 3 * k ** 2 + 1, g = k ** 3 - 2 * k ** 2 + k, g2 = k ** 3 - k ** 2;
  return { z: -reach * h + reach * (1 - h) - v * g - v * g2, y: 0.093 * Math.sin(Math.PI * k) ** 2 * (1.18 - 0.36 * k), pitch: 0.48 * (1 - sm(k / 0.62)) - 0.22 * sm((k - 0.56) / 0.44) };
}
function walk(p: Flat, walked: number) {
  const u = ((walked / STRIDE) % 1 + 1) % 1, a = u * TAU, s = Math.sin, c = Math.cos;
  const set = (k: keyof Pose, v: V3) => { const i = at(k); p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; };
  for (const [side, off, x] of [['L', 0, 0.075], ['R', 0.5, -0.075]] as const) {
    const f = step((u + off) % 1), sg = x > 0 ? 1 : -1;
    set(`foot${side}`, [x, 0.022 + f.y, f.z + 0.095 + sg * 0.295]); set(`turn${side}`, [sg * 0.12 - 0.1, f.pitch, 0]);
    set(`pole${side}`, [sg * 0.1 - 0.08, 0.1, 1]); set(`free${side}`, [1, 0, 0]);
  }
  // La cadera baja cuando los dos pies están apoyados, gira con la pierna que avanza y el pecho la compensa.
  set('hips', [0.034 * s(a - 0.26), 0.835 - 0.017 * c(2 * a - 0.86), 0.018 + 0.012 * s(2 * a - 0.4)]);
  set('hipsR', [-0.47 - 0.09 * c(a - 0.22), 0.12, 0.075 * s(a - 0.36)]);
  set('chestR', [0.17 + 0.12 * c(a - 0.48), 0.12 + 0.018 * c(2 * a - 1.1), -0.055 * s(a - 0.58)]);
  set('look', [-0.03, 0.08 - 0.025 * c(2 * a - 1.3), 0]);
  // La guardia más baja y los brazos acompañando en contra de las piernas.
  const sw = c(a - 0.48), bounce = 0.012 * c(2 * a - 1.52);
  set('handL', [0.12, 0.014 - 0.027 * sw + bounce, 0.34 - 0.048 * sw]); set('handR', [-0.14, 0.02 + 0.028 * sw + bounce, 0.26 + 0.043 * sw]);
  set('elbL', [0.45, -1, -0.45]); set('elbR', [-0.5, -1, -0.45]);
}
// La guardia alta del boxeo: los dos puños delante de la cara, los codos cerrados y el mentón metido.
function guardUp(p: Flat, low = false) {
  const set = (k: keyof Pose, v: V3) => { const i = at(k); p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; };
  set('handL', [0.05, 0.13, 0.24]); set('handR', [-0.07, 0.12, 0.22]); set('elbL', [0.3, -1, 0.35]); set('elbR', [-0.35, -1, 0.35]); set('thL', [-0.6, 0.5, -0.6]); set('thR', [0.6, 0.5, -0.6]);
  set('look', [0, 0.3, 0]); p[at('chestR', 1)] = low ? 0.4 : 0.3; if (!low) p[at('hips', 1)] -= 0.025;
}
// Cuánto gira el cuerpo entero hacia atrás, en radianes: la vuelta de 360° y la patada acostada en el aire.
export function spinOf(move: Move | null, t: number): number {
  if (move === 'flipKick') { const u = Math.max(0, Math.min(1, (t - 0.1) / 0.72)); return TAU * (u < 0.14 ? u * u * 3.2 : 0.06272 + (1 - 0.06272) * (1 - (1 - (u - 0.14) / 0.86) ** 1.55)); }
  if (move === 'torpedo') return -1.5 * sm((t - 0.36) / 0.14) * sm((1.3 - t) / 0.26); // (de cabeza hacia el rival)
  if (move === 'missileKick') return 0.34 * sm((t - 0.4) / 0.14) * sm((1.24 - t) / 0.24); // (la pierna va adelante y el cuerpo, tirado para atrás)
  if (move === 'frontKick') return -TAU * sm((t - 0.08) / 0.54); // (para adelante; a los 0,45 s la pierna que cae apunta al rival)
  if (move === 'diagKick') return 0.42 * sm((t - 0.1) / 0.14) * sm((0.7 - t) / 0.22);
  if (move === 'dropKick') return 1.12 * sm((t - 0.07) / 0.15) * sm((0.66 - t) / 0.26);
  return 0;
}
// La pose que le toca al luchador según lo que está haciendo.
export function poseFor(f: Fighter, time: number, stride = Math.min(1, Math.abs(f.vx) / 0.7)): Flat {
  const p = (f.move ? isLow(f.move) : f.duck) ? LOW.slice() : BASE.slice();
  if (f.hurt) {
    const u = f.hurt === 'high' || f.hurt === 'low' || f.hurt === 'block' ? (f.shock > 0 ? 0.3 + 0.12 * Math.sin(time * 47) : Math.min(1, f.hurtT / Math.max(0.01, f.stun))) : f.hurtT;
    if (f.phase === 'air' && f.hurt !== 'ko') { overlay(p, LEAP_T, f.vy / JUMP_V); const legs = p.slice(); overlay(p, HURT_T[f.hurt], u); for (const k of ['footL', 'footR', 'turnL', 'turnR', 'poleL', 'poleR', 'freeL', 'freeR'] as const) for (let c = 0; c < 3; c++) p[at(k, c)] = legs[at(k, c)]; return p; }
    const hips = p[at('hips', 1)]; if (f.hurt === 'block') guardUp(p); overlay(p, HURT_T[f.hurt], u);
    if (f.duck) { p[at('hips', 1)] = hips - 0.03; p[at('hipsR', 1)] += 0.12; } // (agachado queda agachado)
    if (f.shock > 0) { const q = Math.sin(time * 83), w = Math.sin(time * 61); p[at('hips', 0)] += 0.012 * q; p[at('hips', 1)] -= 0.03; p[at('chestR', 1)] += 0.07 * w; p[at('look', 1)] += 0.12 * q; p[at('handL', 1)] += 0.05 * w; p[at('handR', 1)] -= 0.05 * q; } // (tiembla, electrocutado)
    return p;
  }
  if (f.phase === 'air') {
    overlay(p, LEAP_T, f.vy / JUMP_V);
    if (f.move) overlay(p, TRACKS[f.move], f.moveT);
    p[at('look', 1)] += 0.1;
  } else if (f.move) overlay(p, TRACKS[f.move], f.moveT);
  else if (f.guard) { idle(p, time); guardUp(p, f.duck); }
  else if (f.duck) idle(p, time);
  else if (f.phase === 'crouch' || f.phase === 'land') { // junta impulso / amortigua la caída
    const k = f.phase === 'crouch' ? sm(f.phaseT / CROUCH_T) : f.phaseT < 0.07 ? sm(f.phaseT / 0.07) : 1 - sm((f.phaseT - 0.07) / (LAND_T - 0.07) * 0.85), low = f.phase === 'crouch' ? 1 : 1.15;
    p[at('hips', 1)] -= 0.2 * k * low; p[at('hips', 2)] -= 0.05 * k; p[at('hipsR', 1)] += 0.24 * k; p[at('chestR', 1)] += 0.2 * k; p[at('look', 1)] -= 0.05 * k;
    p[at('handL', 1)] -= 0.09 * k; p[at('handR', 1)] -= 0.09 * k; p[at('handL', 0)] += 0.08 * k; p[at('handR', 0)] -= 0.08 * k;
    p[at('turnR', 1)] += 0.15 * k;
  } else if (stride > 0.02) { idle(p, time); const w = p.slice(); walk(w, f.walked); for (let i = 0; i < N; i++) p[i] += (w[i] - p[i]) * stride; }
  else idle(p, time);
  if (isPower(f.move)) { // el retroceso de cada disparo y el temblor de juntar fuerza
    const t = f.moveT, shots = VOLLEYS[f.move]?.at ?? []; let kick = 0; for (const s of shots) if (t >= s && t < s + 0.16) kick = Math.max(kick, Math.exp(-(t - s) * 26));
    const hard = f.move === 'missiles' ? 1 : f.move === 'bigFire' || f.move === 'fireDragon' || f.move === 'redMoon' || f.move === 'goldCross' || f.move === 'rocket' ? 1.6 : f.move === 'spits' || f.move === 'piranhas' ? 0.5 : f.move === 'barrage' ? 0.45 : f.move === 'grenades' ? 0.8 : f.move === 'mouthSpikes' || f.move === 'chestSpikes' || f.move === 'acid' ? 0.6 : 0;
    p[at('hips', 2)] -= 0.06 * kick * hard; p[at('hips', 1)] -= (f.move === 'missiles' ? 0.06 : 0.015) * kick * hard; p[at('chestR', 1)] -= 0.12 * kick * hard;
    if (f.move === 'barrage' || f.move === 'grenades') { const n = shots.findIndex(s => t < s), left = n % 2 === 0; p[at(left ? 'handL' : 'handR', 2)] -= 0.12 * kick; p[at(left ? 'handL' : 'handR', 1)] += 0.05 * kick; }
    if (f.move === 'flame' && t > FLAME.from && t < FLAME.to) { p[at('handL', 1)] += 0.012 * Math.sin(time * 71); p[at('hips', 2)] += 0.008 * Math.sin(time * 53); }
    if (f.move === 'laser' && t > LASER.from && t < LASER.to) { p[at('hips', 2)] += 0.007 * Math.sin(time * 67); p[at('look', 1)] += 0.012 * Math.sin(time * 79); }
    if (f.move === 'mimic') { const q = sm((t - 0.2) / 0.2); p[at('hips', 0)] += 0.012 * q * Math.sin(time * 97); p[at('chestR', 1)] += 0.03 * q * Math.sin(time * 83); }
    if (isBuff(f.move)) { const q = sm((t - 0.2) / 0.2) * sm((0.95 - t) / 0.2); p[at('hips', 0)] += 0.01 * q * Math.sin(time * 97); p[at('chestR', 1)] += 0.03 * q * Math.sin(time * 83); p[at('look', 1)] += 0.03 * q * Math.sin(time * 91); }
  } else if (f.move === 'launcher' && f.moveT < 0.42) { const q = sm((f.moveT - 0.15) / 0.15); p[at('hips', 0)] += 0.012 * q * Math.sin(time * 97); p[at('chestR', 1)] += 0.03 * q * Math.sin(time * 83); }
  else if (f.move && !isTriple(f.move)) {
    const { hit, time: duration } = MOVES[f.move], t = f.moveT;
    // Carga atrás y transfiere el peso al impacto, sin estirar los huesos.
    const load = sm(t / (hit * 0.52)) * sm((hit - t) / (hit * 0.48));
    const drive = sm((t / hit - 0.55) / 0.45) * sm((duration - t) / ((duration - hit) * 0.85));
    const kick = isKick(f.move);
    p[at('hips', 2)] += 0.065 * drive - 0.075 * load;
    p[at('hips', 1)] -= (f.move === 'upper' ? 0.1 : 0.055) * load;
    p[at('chestR', 1)] += 0.13 * load + (kick ? -0.14 : 0.07) * drive;
    // El que se desliza pega bien plantado: más bajo, la pierna de adelante larga y la de atrás estirada.
    if (isPunch(f.move) && slides(f.id) && f.phase !== 'air') { const long = sm(t / (hit * 0.8)) * sm((duration - t) / ((duration - hit) * 0.9)); p[at('hips', 1)] -= 0.06 * long; p[at('hips', 2)] += 0.05 * long; p[at('footL', 2)] += 0.15 * long; p[at('footR', 2)] -= 0.13 * long; p[at('chestR', 1)] += 0.08 * long; }
    if (kick) p[at('hipsR', 0)] += p[at('hipsR', 0)] * 0.16 * drive;
    else {
      const rear = f.move === 'lowCross';
      p[at('chestR', 0)] += (rear ? 1 : -1) * (0.19 * drive - 0.21 * load);
      p[at(rear ? 'handR' : 'handL', 2)] += 0.09 * drive - 0.13 * load;
    }
    if (f.move === 'upper' && f.phase === 'air') {
      const lift = sm((t - 0.12) / 0.13) * sm((0.65 - t) / 0.22);
      for (const [key, goal] of [
        ['footL', [0.14, 0.63, 0.27]], ['footR', [-0.14, 0.11, -0.27]],
        ['poleL', [0.12, 0.15, 1]], ['freeL', [0, 0.55, 0]], ['freeR', [0, 0.85, 0]],
      ] as const) for (let i = 0; i < 3; i++) {
        const j = at(key, i);
        p[j] += (goal[i] - p[j]) * lift;
      }
      p[at('handL', 1)] += 0.15 * lift;
    }
  }
  if (f.low > 0 && f.move && !isLow(f.move) && !isPower(f.move)) { // el rival es chiquito: pega para abajo
    const w = f.low * sm(f.moveT / 0.07) * sm((MOVES[f.move].time - f.moveT) / 0.16), c = (v: number) => Math.max(0, Math.min(1, v));
    if (isKick(f.move)) { for (const k of ['footL', 'footR'] as const) p[at(k, 1)] += (0.34 - p[at(k, 1)]) * w * c((p[at(k, 2)] - 0.3) / 0.3) * c((p[at(k, 1)] - 0.35) / 0.2); }
    else if (f.move !== 'smash' && f.move !== 'launcher' && f.move !== 'slam' && f.phase !== 'air') {
      p[at('hips', 1)] -= 0.24 * w; p[at('hipsR', 1)] += 0.24 * w; p[at('chestR', 1)] += 0.32 * w; p[at('look', 1)] += 0.3 * w;
      for (const k of ['handL', 'handR'] as const) { const q = w * c((p[at(k, 2)] - 0.45) / 0.4); p[at(k, 1)] -= 0.72 * q; p[at(k, 2)] -= 0.24 * q; }
    }
  }
  return p;
}

// ------------------------------------------------------------------ De una pose a la siguiente sin saltos
// Al cambiar de movimiento se guarda la diferencia (y su velocidad) y se va apagando: nada se corta ni pega un tirón.
export interface Blender { state: string; out: Flat; vel: Flat; off: Flat; offV: Flat; prevGoal: Flat | null; lift: [number, number]; yaw: number; face: 1 | -1 }
export const newBlender = (): Blender => ({ state: '', out: BASE.slice(), vel: new Float64Array(N), off: new Float64Array(N), offV: new Float64Array(N), prevGoal: null, lift: [0, 0], yaw: Math.PI / 2, face: 1 });
const RATE: Record<string, number> = { goldFire: 24, energyPunches: 32, rocket: 20, shadowCombo: 32, mimic: 24, piranhas: 20, tigerRush: 34, redMoon: 24, blackSmoke: 22, tripleSmash: 24, lavaRain: 22, missileKick: 28, quakeLift: 26, dragonKicks: 28, airstrike: 24, goldCross: 24, spits: 20, jab: 34, upper: 32, kick: 26, jumpKick: 28, flipKick: 30, slam: 22, dropKick: 30, guard: 24, missiles: 20, barrage: 22, firePunches: 32, stomp: 26, mouthSpikes: 22, electric: 24, bigFire: 20, aura: 24, rocketArms: 24, frontKick: 26, rush: 34, tripleKick: 28, launcher: 22, diagKick: 28, smash: 24, laser: 20, fireDragon: 24, thunder: 22, blackout: 24, starPunches: 34, flame: 24, bats: 20, torpedo: 26, acid: 20, grenades: 24, chestSpikes: 22, block: 40, airPunch: 28, airKick: 24, lowJab: 34, lowCross: 32, lowKick: 26, high: 38, low: 34, ko: 24, duck: 17, crouch: 26, land: 30, air: 20, walk: 19, idle: 17 };
export function blend(b: Blender, f: Fighter, time: number, dt: number): Flat {
  const walking = f.phase === 'ground' && !f.hurt && !f.move && !f.duck && Math.abs(f.vx) > 0.25;
  const kind = f.hurt ?? f.move ?? (f.guard ? 'guard' : f.duck ? 'duck' : f.phase !== 'ground' ? f.phase : walking ? 'walk' : 'idle'), state = `${kind}${f.face}${f.guard && f.duck ? 'low' : ''}${f.move ? f.count.punch + f.count.kick : ''}${f.hurt ? f.taken : ''}`;
  let goal = poseFor(f, time, walking ? 1 : 0); if (f.face < 0) goal = mirror(goal);
  // Para mirar al otro lado, la imagen se da vuelta de una: lo que venía haciendo sigue igual, espejado.
  if (f.face !== b.face) { b.face = f.face; b.out = mirror(b.out); b.vel = mirror(b.vel); b.off = mirror(b.off); b.offV = mirror(b.offV); b.lift = [b.lift[1], b.lift[0]]; b.state = b.state.replace(/-?1/, String(f.face)); }
  b.yaw = f.face * Math.PI / 2;
  if (state !== b.state) {
    if (b.state) for (let i = 0; i < N; i++) { b.off[i] = b.out[i] - goal[i]; b.offV[i] = b.vel[i]; }
    b.state = state; b.prevGoal = null;
  }
  const w = RATE[kind], e = Math.exp(-w * dt);
  for (let i = 0; i < N; i++) { const x = b.off[i], j = b.offV[i] + w * x; b.off[i] = (x + j * dt) * e; b.offV[i] = (b.offV[i] - w * j * dt) * e; }
  const out = new Float64Array(N);
  for (let i = 0; i < N; i++) { out[i] = goal[i] + b.off[i]; b.vel[i] = dt > 0 ? (out[i] - b.out[i]) / dt : 0; }
  // Un pie que se tiene que correr da un pasito en lugar de patinar.
  if (kind === 'walk' || kind === 'idle' || kind === 'duck' || f.move) for (const [n, k] of [['footL', 0], ['footR', 1]] as const) {
    const i = at(n), want = Math.min(0.07, Math.hypot(b.offV[i], b.offV[i + 2]) * 0.04);
    b.lift[k] += (want - b.lift[k]) * Math.min(1, dt * 30); out[i + 1] += b.lift[k];
  }
  b.out = out.slice(); for (const [n, k] of [['footL', 0], ['footR', 1]] as const) if (kind === 'walk' || kind === 'idle' || kind === 'duck' || f.move) b.out[at(n, 1)] -= b.lift[k];
  return out;
}

// ------------------------------------------------------------------ De la pose a los huesos
export interface BoneState { pos: Vector3; rot: Quaternion }
export type Skeleton = Record<BoneName, BoneState>;
export const newSkeleton = () => Object.fromEntries(BONES.map(b => [b, { pos: restOf(b), rot: new Quaternion() }])) as Skeleton;

const QX = new Quaternion(), QY = new Quaternion(), QZ = new Quaternion(), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
const euler = (yaw: number, pitch: number, roll: number) => new Quaternion().multiplyQuaternions(QY.setFromAxisAngle(AY, yaw), QX.setFromAxisAngle(AX, pitch)).multiply(QZ.setFromAxisAngle(AZ, -roll));
// Una base con el hueso para `d` y el costado `h` lo más cerca posible.
const M = new Matrix4();
function basis(d: Vector3, h: Vector3): Quaternion {
  const x = d.clone().normalize(), y = h.clone().addScaledVector(x, -h.dot(x));
  if (y.lengthSq() < 1e-8) y.set(x.y, x.z, x.x).addScaledVector(x, -(x.x * x.y + x.y * x.z + x.z * x.x));
  y.normalize(); return new Quaternion().setFromRotationMatrix(M.makeBasis(x, y, new Vector3().crossVectors(x, y)));
}
// Resuelve una pierna o un brazo: dónde queda la rodilla o el codo para llegar a `goal`, doblando hacia `pole`.
export function limb(from: Vector3, goal: Vector3, pole: Vector3, a: number, b: number): { mid: Vector3; end: Vector3 } {
  const d = goal.clone().sub(from), max = (a + b) * 0.996, min = Math.abs(a - b) + 0.1, l = Math.max(min, Math.min(max, d.length()));
  if (d.lengthSq() < 1e-9) d.set(0, -1, 0); d.normalize();
  const along = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - along * along));
  const p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-8) p.set(0, 0, 1); p.normalize();
  return { mid: from.clone().addScaledVector(d, along).addScaledVector(p, h), end: from.clone().addScaledVector(d, l) };
}
const inv = (q: Quaternion) => q.clone().invert();
const restDir = (a: keyof typeof REST, b: keyof typeof REST, s: number) => { const v = REST[b].clone().sub(REST[a]); v.x *= s; return v.normalize(); };
// En reposo: el codo apunta atrás, la rodilla adelante y el pulgar adelante.
const REST_Q = Object.fromEntries(SIDES.map(side => {
  const s = side === 'L' ? 1 : -1, el = V(0, 0, -1), kn = V(0, 0, 1);
  return [side, {
    arm: inv(basis(restDir('shoulder', 'elbow', s), el)), fore: inv(basis(restDir('elbow', 'wrist', s), el)), hand: inv(basis(restDir('elbow', 'wrist', s), kn)),
    leg: inv(basis(restDir('hip', 'knee', s), kn)), shin: inv(basis(restDir('knee', 'ankle', s), kn)),
    armD: restDir('shoulder', 'elbow', s), legD: restDir('hip', 'knee', s),
  }];
})) as Record<Side, { arm: Quaternion; fore: Quaternion; hand: Quaternion; leg: Quaternion; shin: Quaternion; armD: Vector3; legD: Vector3 }>;
const swing = (parent: Quaternion, rest: Vector3, to: Vector3) => { const now = rest.clone().applyQuaternion(parent); return new Quaternion().setFromUnitVectors(now, to).multiply(parent); };

export function solve(flatPose: Flat, out: Skeleton): Skeleton {
  const p = unflat(flatPose), v = (a: V3) => V(...a);
  const put = (b: BoneName, pos: Vector3, rot: Quaternion) => { out[b].pos.copy(pos); out[b].rot.copy(rot); };
  const hang = (parent: BoneName, b: BoneName) => restOf(b).sub(restOf(parent)).applyQuaternion(out[parent].rot).add(out[parent].pos);
  // El tronco: el giro del pecho se reparte en la columna y la cabeza sigue mirando al rival.
  put('pelvis', v(p.hips).add(V(0, 0.045, 0)), euler(...p.hipsR));
  const c = p.chestR;
  put('spine', hang('pelvis', 'spine'), out.pelvis.rot.clone().multiply(euler(c[0] * 0.45, c[1] * 0.5, c[2] * 0.5)));
  put('chest', hang('spine', 'chest'), out.spine.rot.clone().multiply(euler(c[0] * 0.55, c[1] * 0.5, c[2] * 0.5)));
  const look = euler(...p.look);
  put('neck', hang('chest', 'neck'), out.chest.rot.clone().slerp(look, 0.5));
  put('head', hang('neck', 'head'), look);
  const guard = out.neck.pos;

  for (const side of SIDES) {
    const s = side === 'L' ? 1 : -1, r = REST_Q[side], n = (b: LimbBone) => `${b}${side}` as BoneName;
    // El brazo: el hombro acompaña cuando la mano se estira.
    const sh = REST.shoulder.clone(); sh.x *= s; sh.sub(REST.chest).applyQuaternion(out.chest.rot).add(out.chest.pos);
    const hand = v(p[`hand${side}`]).add(guard), to = hand.clone().sub(sh), far = to.length() / (LEN.arm + LEN.fore);
    sh.addScaledVector(to.normalize(), 0.075 * sm((far - 0.6) / 0.45));
    const arm = limb(sh, hand, v(p[`elb${side}`]), LEN.arm, LEN.fore), aD = arm.mid.clone().sub(sh).normalize(), fD = arm.end.clone().sub(arm.mid).normalize();
    const bend = arm.mid.clone().sub(sh.clone().add(arm.end).multiplyScalar(0.5)); if (bend.length() < 0.012) bend.copy(v(p[`elb${side}`]));
    const armQ = basis(aD, bend).multiply(r.arm), foreQ = basis(fD, bend).multiply(r.fore), handQ = basis(fD, v(p[`th${side}`])).multiply(r.hand);
    put(n('armU'), sh, swing(out.chest.rot, r.armD, aD).slerp(armQ, 0.35)); put(n('arm'), sh, armQ);
    put(n('foreU'), arm.mid, foreQ); put(n('fore'), arm.mid, foreQ.clone().slerp(handQ, 0.5)); put(n('hand'), arm.end, handQ);
    // La pierna.
    const hip = REST.hip.clone(); hip.x *= s; hip.sub(REST.pelvis).applyQuaternion(out.pelvis.rot).add(out.pelvis.pos);
    const [yaw, pitch] = p[`turn${side}`], lock = Math.max(0, Math.min(1, p[`free${side}`][0])), flex = p[`free${side}`][1];
    const flatQ = euler(yaw, pitch, 0), off = REST.ankle.clone().sub(pitch >= 0 ? REST.ball : V(REST.ankle.x, REST.ball.y, REST.ankle.z)); off.x *= s;
    const ball = v(p[`foot${side}`]); if (pitch < 0) ball.add(REST.ankle.clone().sub(REST.ball).setY(0).multiply(V(s, 1, 1)).applyQuaternion(euler(yaw, 0, 0))); // (apoya el talón)
    const ankle = ball.addScaledVector(off.applyQuaternion(flatQ), lock);
    const pole = v(p[`pole${side}`]), leg = limb(hip, ankle, pole, LEN.thigh, LEN.shin), tD = leg.mid.clone().sub(hip).normalize(), sD = leg.end.clone().sub(leg.mid).normalize();
    const knee = leg.mid.clone().sub(hip.clone().add(leg.end).multiplyScalar(0.5)); if (knee.length() < 0.012) knee.copy(pole);
    const legQ = basis(tD, knee).multiply(r.leg), shinQ = basis(sD, knee).multiply(r.shin);
    put(n('legU'), hip, swing(out.pelvis.rot, r.legD, tD).slerp(legQ, 0.4)); put(n('leg'), hip, legQ); put(n('shin'), leg.mid, shinQ);
    const footQ = shinQ.clone().multiply(euler(0, flex, 0)).slerp(flatQ, lock); put(n('foot'), leg.end, footQ);
    const ballAt = REST.ball.clone().sub(REST.ankle); ballAt.x *= s;
    put(n('toes'), ballAt.applyQuaternion(footQ).add(leg.end), footQ.clone().slerp(euler(yaw, Math.min(0, pitch), 0), lock * (pitch > 0 ? 1 : 0)));
  }
  return out;
}
export const moveLength = (m: Move) => MOVES[m].time;
