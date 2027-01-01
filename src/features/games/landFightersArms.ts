// Land of Fighters: los brazos en los ataques especiales que las poses comunes no permiten (bien arriba, estirados hacia atrás…).
// Se dan los ángulos de cada hueso, en radianes: 0 = colgando, PI/2 = hacia el rival, PI = para arriba, negativo = hacia atrás.
import type { Fighter, Move, Power } from './landFighters';
import type { Robot, RobotPose } from './landFightersRobot';
import type { Side } from './landFightersRig';

// [segundos, cuánto manda (0 = la pose común), brazo cercano, antebrazo cercano, brazo de atrás, antebrazo de atrás]
export type ArmMove = 'slam' | 'smash' | 'launcher';
export const swings = (m: Move | null): m is ArmMove => m === 'slam' || m === 'smash' || m === 'launcher';
export type Arms = [t: number, k: number, upN: number, foreN: number, upF: number, foreF: number];
const CLIPS: Partial<Record<Power | ArmMove, Arms[]>> = {
  // El golpe hacia abajo después del gancho: el puño de adelante pasa por detrás de la cabeza y baja en un arco grande, estirado.
  slam: [[0, 0, 0.5, 1.9, 2.4, 3], [0.17, 1, 0.5, 1.9, 2.85, 3.7], [0.28, 1, 0.55, 1.95, 2.95, 3.95], [0.48, 1, -0.1, 1.1, 1.65, 1.75], [0.62, 1, -0.5, 0.5, 0.85, 0.8], [0.78, 1, -0.45, 0.6, 0.8, 0.75], [1.02, 0, 0.3, 1.8, 0.6, 2]],
  // Se agacha, junta los puños atrás y se inclina: la espalda queda apuntando para arriba.
  missiles: [[0, 0, 0.3, 1.8, 0.6, 2], [0.24, 1, 0.5, 2.1, 0.8, 2.2], [0.5, 1, -0.75, 0.35, -0.35, 0.8], [1.1, 1, -0.7, 0.4, -0.3, 0.85], [1.6, 0, 0.3, 1.8, 0.6, 2]],
  // Los brazos cuelgan mientras se agacha y suben estirados hasta arriba.
  mouthSpikes: [[0, 0, 0.3, 1.8, 0.6, 2], [0.26, 1, -0.5, 0.3, -0.1, 0.5], [0.44, 1, 1.7, 2.6, 1.9, 2.6], [0.56, 1, 2.75, 3.0, 2.45, 2.75], [1.14, 1, 2.8, 3.05, 2.5, 2.8], [1.5, 0, 0.5, 1.9, 0.7, 2.1]],
  chestSpikes: [[0, 0, 0.3, 1.8, 0.6, 2], [0.26, 1, -0.3, 0.7, 0.1, 0.9], [0.44, 1, 1.7, 2.6, 1.9, 2.6], [0.56, 1, 2.85, 3.05, 2.4, 2.7], [1.14, 1, 2.9, 3.1, 2.45, 2.75], [1.5, 0, 0.5, 1.9, 0.7, 2.1]],
  // Los puños a la cintura, tiembla juntando fuerza y los abre de golpe.
  electric: [[0, 0, 0.3, 1.8, 0.6, 2], [0.26, 1, -0.75, 1.35, -0.45, 1.45], [0.54, 1, -0.85, 1.4, -0.5, 1.5], [0.64, 1, -0.85, 0.15, 1.1, 1.75], [0.88, 1, -0.75, 0.3, 1, 1.8], [1.1, 0, 0.3, 1.8, 0.6, 2]],
  aura: [[0, 0, 0.3, 1.8, 0.6, 2], [0.26, 1, 0.75, 2.5, 0.95, 2.5], [0.54, 1, 0.8, 2.6, 1, 2.6], [0.64, 1, -0.65, -0.25, 0.75, 0.45], [0.9, 1, -0.6, -0.1, 0.7, 0.55], [1.1, 0, 0.3, 1.8, 0.6, 2]],
  // Toma aire con los brazos recogidos y los tira hacia atrás al soplar.
  bigFire: [[0, 0, 0.3, 1.8, 0.6, 2], [0.4, 1, 0.55, 2, 0.75, 2.1], [0.68, 1, -1.25, -0.95, -0.95, -0.7], [1, 1, -1.35, -1.05, -1.05, -0.8], [1.4, 0, 0.2, 1.7, 0.5, 1.9]],
  // Los brazos bien atrás mientras sale el láser de la cabeza.
  laser: [[0, 0, 0.3, 1.8, 0.6, 2], [0.36, 1, 0.55, 2, 0.75, 2.1], [0.6, 1, -1.25, -0.95, -0.95, -0.7], [1.52, 1, -1.35, -1.05, -1.05, -0.8], [2, 0, 0.2, 1.7, 0.5, 1.9]],
  // Los dos brazos bien atrás, estirados; después la pose los tira hacia adelante y salen volando.
  rocketArms: [[0, 0, 0.3, 1.8, 0.6, 2], [0.24, 1, -0.6, 0.1, -0.3, 0.4], [0.44, 1, -1.5, -1.45, -1.25, -1.2], [0.52, 1, -1.45, -1.3, -1.2, -1.1], [0.62, 0, 1.2, 1.4, 1.3, 1.5], [0.63, 0, 1.5, 1.57, 1.5, 1.57]],
  // Los de tres veces la piña: el martillazo con los dos brazos y el empujón hacia arriba.
  smash: [[0, 0, 0.3, 1.8, 0.6, 2], [0.12, 1, -0.4, 0.6, -0.1, 0.8], [0.28, 1, 2.9, 3.2, 2.7, 3.0], [0.44, 1, 3.15, 3.6, 2.95, 3.4], [0.57, 1, 1.75, 1.85, 1.6, 1.7], [0.7, 1, 0.75, 0.7, 0.6, 0.55], [0.88, 1, 0.7, 0.7, 0.55, 0.55], [1.2, 0, 0.3, 1.8, 0.6, 2]],
  launcher: [[0, 0, 0.3, 1.8, 0.6, 2], [0.2, 1, -1.1, -0.8, -0.8, -0.5], [0.36, 1, -1.4, -1.15, -1.1, -0.85], [0.43, 1, 0.2, 0.7, 0.4, 0.9], [0.5, 1, 2.2, 2.35, 2.05, 2.2], [0.6, 1, 2.75, 2.9, 2.55, 2.7], [0.76, 1, 2.75, 2.9, 2.55, 2.7], [1.2, 0, 0.4, 1.9, 0.7, 2.1]],
  // Los dos brazos estirados hacia el cielo.
  thunder: [[0, 0, 0.3, 1.8, 0.6, 2], [0.26, 1, -0.3, 0.7, 0.1, 0.9], [0.44, 1, 1.9, 2.7, 1.9, 2.6], [0.56, 1, 3.32, 3.24, 2.86, 2.95], [1.24, 1, 3.34, 3.26, 2.88, 2.97], [1.7, 0, 0.5, 1.9, 0.7, 2.1]],
  acid: [[0, 0, 0.3, 1.8, 0.6, 2], [0.38, 1, 0.5, 1.7, 0.7, 1.9], [0.64, 1, -1.1, -0.8, -0.85, -0.55], [1.1, 1, -1.2, -0.9, -0.95, -0.65], [1.5, 0, 0.2, 1.7, 0.5, 1.9]],
  // Se cubre el pecho con los brazos y los abre hacia atrás.
  bats: [[0, 0, 0.3, 1.8, 0.6, 2], [0.36, 1, 0.75, 2.2, 0.9, 2.3], [0.6, 1, -1.15, -1.25, -0.9, -1.05], [1.14, 1, -1.25, -1.35, -1, -1.15], [1.55, 0, 0.2, 1.6, 0.5, 1.9]],
  // Agazapado con los brazos atrás; en el aire van por encima de la cabeza, que apunta al rival.
  torpedo: [[0, 0, 0.3, 1.8, 0.6, 2], [0.3, 1, -1, -0.75, -0.75, -0.5], [0.4, 1, -1, -0.75, -0.75, -0.5], [0.52, 1, 2.72, 2.8, 2.55, 2.66], [1, 1, 2.72, 2.8, 2.55, 2.66], [1.3, 0, 0.8, 2, 0.9, 2.1]],
  // La mano va al cinturón a buscar las granadas antes de estirarse.
  grenades: [[0, 0, 0, 0.5, 0.2, 0.7], [0.2, 1, -0.25, 0.55, 0.05, 0.75], [0.32, 1, -0.3, 0.6, 0, 0.8], [0.46, 0, 1.2, 1.5, 1.2, 1.5]],
  // ---- Los de los 19 nuevos. Los brazos bien atrás mientras escupe.
  piranhas: [[0, 0, 0.3, 1.8, 0.6, 2], [0.36, 1, 0.5, 1.7, 0.7, 1.9], [0.57, 1, -1.15, -0.85, -0.9, -0.6], [1.46, 1, -1.25, -0.95, -1, -0.7], [1.9, 0, 0.2, 1.7, 0.5, 1.9]],
  spits: [[0, 0, 0.3, 1.8, 0.6, 2], [0.36, 1, 0.5, 1.7, 0.7, 1.9], [0.57, 1, -1.15, -0.85, -0.9, -0.6], [1.46, 1, -1.25, -0.95, -1, -0.7], [1.9, 0, 0.2, 1.7, 0.5, 1.9]],
  rocket: [[0, 0, 0.3, 1.8, 0.6, 2], [0.24, 1, 0.5, 2.1, 0.8, 2.2], [0.5, 1, -0.75, 0.35, -0.35, 0.8], [1.1, 1, -0.7, 0.4, -0.3, 0.85], [1.6, 0, 0.3, 1.8, 0.6, 2]],
  blackSmoke: [[0, 0, 0.3, 1.8, 0.6, 2], [0.28, 1, -0.3, 0.7, 0.1, 0.9], [0.45, 1, 1.9, 2.7, 1.9, 2.6], [0.58, 1, 3.32, 3.24, 2.86, 2.95], [1.2, 1, 3.34, 3.26, 2.88, 2.97], [1.6, 0, 0.5, 1.9, 0.7, 2.1]],
  lavaRain: [[0, 0, 0.3, 1.8, 0.6, 2], [0.28, 1, -0.3, 0.7, 0.1, 0.9], [0.45, 1, 1.9, 2.7, 1.9, 2.6], [0.58, 1, 3.32, 3.24, 2.86, 2.95], [1.2, 1, 3.34, 3.26, 2.88, 2.97], [1.6, 0, 0.5, 1.9, 0.7, 2.1]],
  // Solo el brazo de adelante, derecho para arriba.
  airstrike: [[0, 0, 0.3, 1.8, 0.6, 2], [0.24, 1, 0.2, 1.9, 0, 0.9], [0.38, 1, 0.1, 1.9, 2, 2.6], [0.48, 1, 0.05, 1.9, 3.05, 3.12], [1.2, 1, 0.05, 1.9, 3.02, 3.1], [1.6, 0, 0.3, 1.8, 0.6, 2]],
  mimic: [[0, 0, 0.3, 1.8, 0.6, 2], [0.3, 1, 0.75, 2.5, 0.95, 2.5], [0.55, 1, 0.8, 2.7, 1, 2.7], [1, 0, 0.3, 1.8, 0.6, 2]],
  tigerRush: [[0, 0, 0.3, 1.8, 0.6, 2], [0.28, 1, -0.8, -0.2, -0.5, 0.1], [0.46, 1, 2.1, 2.3, 1.9, 2.1], [0.7, 1, 1.9, 2.1, 1.7, 1.9], [0.8, 0, 0.6, 2, 0.8, 2]],
  tripleSmash: [[0, 0, 0.3, 1.8, 0.6, 2], [0.2, 1, -0.4, 0.6, -0.1, 0.8], [0.36, 1, 2.9, 3.2, 2.7, 3.0], [0.54, 1, 3.15, 3.5, 2.95, 3.3], [0.67, 1, 1.75, 1.85, 1.6, 1.7], [0.8, 1, 0.75, 0.7, 0.6, 0.55], [1.04, 1, 3.05, 3.25, 2.85, 3.05], [1.1, 1, 3.1, 3.3, 2.9, 3.1], [1.21, 1, 1.5, 1.55, 1.35, 1.4], [1.32, 1, 0.75, 0.7, 0.6, 0.55], [1.58, 1, 3.05, 3.25, 2.85, 3.05], [1.64, 1, 3.1, 3.3, 2.9, 3.1], [1.75, 1, 1.5, 1.55, 1.35, 1.4], [1.9, 1, 0.7, 0.7, 0.55, 0.55], [2.35, 0, 0.3, 1.8, 0.6, 2]],
  quakeLift: [[0, 0, 0.3, 1.8, 0.6, 2], [0.28, 1, -0.9, -0.5, -0.6, -0.2], [0.5, 1, 2.5, 2.9, 2.3, 2.7], [0.9, 1, 2.3, 2.7, 2.1, 2.5], [1.06, 1, 0.4, 0.5, 0.5, 0.6], [1.35, 1, 0.3, 0.9, 0.5, 1.1], [1.6, 0, 0.2, 1.2, 0.4, 1.4]],
  flame: [[0, 0, 0.3, 1.8, 0.2, 1.2], [0.24, 0.9, 0.2, 1.9, -0.5, 1.3], [0.42, 0, 0.3, 1.9, 1.2, 1.5]],
};
const smooth = (u: number) => u * u * (3 - 2 * u);
export function armsAt(move: Power | ArmMove, t: number): Arms | null {
  const c = CLIPS[move]; if (!c || t >= c[c.length - 1][0]) return null;
  let j = 0; while (j < c.length - 2 && t > c[j + 1][0]) j++;
  const a = c[j], b = c[j + 1], u = smooth(Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])))); return a.map((v, i) => v + (b[i] - v) * u) as Arms;
}
// La mezcla: si el golpe se corta, los brazos vuelven solos a su lugar.
export interface ArmState { k: number; a: [number, number, number, number] }
export const newArms = (): ArmState => ({ k: 0, a: [0, 0, 0, 0] });
export function stepArms(s: ArmState, f: Fighter, power: Power | ArmMove | null, dt: number) {
  const now = power && armsAt(power, f.moveT);
  if (now) { s.k = now[1]; s.a = [now[2], now[3], now[4], now[5]]; } else { s.k *= Math.exp(-dt * 16); if (s.k < 0.004) s.k = 0; }
}
export function poseArms(p: RobotPose, R: Robot, face: 1 | -1, s: ArmState) {
  if (!s.k) return;
  for (const side of ['L', 'R'] as Side[]) {
    const far = side === (face > 0 ? 'L' : 'R'), [up, fore] = far ? [s.a[2], s.a[3]] : [s.a[0], s.a[1]], sh = p.shoulder[side], el = p.elbow[side], fi = p.fist[side];
    const turn = (from: number[], to: number[], goal: number): [number, number] => { // de cómo está al ángulo pedido, sin pasar por atrás
      const x = to[0] - from[0], y = to[1] - from[1], l = Math.hypot(x, y); let a = Math.atan2(x, -y); if (a < -2.1) a += Math.PI * 2; const b = a + (goal + p.torso * 0.55 - a) * s.k; return [Math.sin(b) * l, -Math.cos(b) * l];
    };
    const u = turn(sh, el, up), v = turn(el, fi, fore), lift = Math.max(0, up - 1.6) / 1.3 * s.k * R.px * 0.05; // (al levantar el brazo sube el hombro)
    sh[1] += lift; el[0] = sh[0] + u[0]; el[1] = sh[1] + u[1]; fi[0] = el[0] + v[0]; fi[1] = el[1] + v[1];
    p.reach[side] += (0.55 - p.reach[side]) * s.k;
  }
}
