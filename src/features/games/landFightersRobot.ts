// Land of Fighters: los personajes hechos con los dibujos del usuario, separados en piezas (ver scripts/land-fighters/:
// cortar_robot.py para los robots y cortar_luchador.py y cortar_piezas.py para los demás). Usan las mismas poses y golpes, pero con sus propias medidas: acá se
// resuelve dónde van sus rodillas y codos. Siempre se arman mirando a la derecha; para el otro lado se da vuelta el dibujo.
import { Vector3 } from 'three';
import redUrl from './assets/fighters/red-destroyer.webp';
import red from './assets/fighters/red-destroyer.json';
import f11Url from './assets/fighters/f11-800.webp';
import f11 from './assets/fighters/f11-800.json';
import tonyUrl from './assets/fighters/tony.webp';
import tony from './assets/fighters/tony.json';
import champUrl from './assets/fighters/champ.webp';
import champ from './assets/fighters/champ.json';
import mantisUrl from './assets/fighters/mantis.webp';
import mantis from './assets/fighters/mantis.json';
import karateUrl from './assets/fighters/karate.webp';
import karate from './assets/fighters/karate.json';
import infernoUrl from './assets/fighters/inferno.webp';
import inferno from './assets/fighters/inferno.json';
import duroUrl from './assets/fighters/duro.webp';
import duro from './assets/fighters/duro.json';
import ninjaUrl from './assets/fighters/ninja.webp';
import ninja from './assets/fighters/ninja.json';
import cyborgUrl from './assets/fighters/cyborg.webp';
import cyborg from './assets/fighters/cyborg.json';
import draculaUrl from './assets/fighters/dracula.webp';
import dracula from './assets/fighters/dracula.json';
import verdeUrl from './assets/fighters/verde.webp';
import verde from './assets/fighters/verde.json';
import sharkUrl from './assets/fighters/shark.webp';
import shark from './assets/fighters/shark.json';
import mutanteUrl from './assets/fighters/mutante.webp';
import mutante from './assets/fighters/mutante.json';
import rangerUrl from './assets/fighters/ranger.webp';
import ranger from './assets/fighters/ranger.json';
import spiderUrl from './assets/fighters/spider.webp';
import spider from './assets/fighters/spider.json';
import destroyerUrl from './assets/fighters/destroyer.webp';
import destroyer from './assets/fighters/destroyer.json';
import dragonUrl from './assets/fighters/dragon.webp';
import dragon from './assets/fighters/dragon.json';
import frankUrl from './assets/fighters/frank.webp';
import frank from './assets/fighters/frank.json';
import thorUrl from './assets/fighters/thor.webp';
import thor from './assets/fighters/thor.json';
import pupoUrl from './assets/fighters/pupo.webp';
import pupo from './assets/fighters/pupo.json';
import anubisUrl from './assets/fighters/anubis.webp';
import anubis from './assets/fighters/anubis.json';
import cazadorUrl from './assets/fighters/cazador.webp';
import cazador from './assets/fighters/cazador.json';
import armorUrl from './assets/fighters/armor.webp';
import armor from './assets/fighters/armor.json';
import redmanUrl from './assets/fighters/redman.webp';
import redman from './assets/fighters/redman.json';
import reptileUrl from './assets/fighters/reptile.webp';
import reptile from './assets/fighters/reptile.json';
import darkfightUrl from './assets/fighters/darkfight.webp';
import darkfight from './assets/fighters/darkfight.json';
import diabliatorUrl from './assets/fighters/diabliator.webp';
import diabliator from './assets/fighters/diabliator.json';
import piranhaUrl from './assets/fighters/piranha.webp';
import piranha from './assets/fighters/piranha.json';
import tigerUrl from './assets/fighters/tiger.webp';
import tiger from './assets/fighters/tiger.json';
import wolfUrl from './assets/fighters/wolf.webp';
import wolf from './assets/fighters/wolf.json';
import imhotepUrl from './assets/fighters/imhotep.webp';
import imhotep from './assets/fighters/imhotep.json';
import orcoUrl from './assets/fighters/orco.webp';
import orco from './assets/fighters/orco.json';
import lavaUrl from './assets/fighters/lava.webp';
import lava from './assets/fighters/lava.json';
import leonidasUrl from './assets/fighters/leonidas.webp';
import leonidas from './assets/fighters/leonidas.json';
import minotauroUrl from './assets/fighters/minotauro.webp';
import minotauro from './assets/fighters/minotauro.json';
import roninUrl from './assets/fighters/ronin.webp';
import ronin from './assets/fighters/ronin.json';
import scottUrl from './assets/fighters/scott.webp';
import scott from './assets/fighters/scott.json';
import helsingUrl from './assets/fighters/helsing.webp';
import helsing from './assets/fighters/helsing.json';
import xenoUrl from './assets/fighters/xeno.webp';
import xeno from './assets/fighters/xeno.json';
import type { GibPart } from './landFightersGibs';
import { GROW, characterOf, type Fighter, type CharacterId } from './landFighters';
export interface Sheets { lit: CanvasImageSource; far: CanvasImageSource } // la hoja de dibujos y la misma oscurecida (lo que queda atrás)
import { LEN, STRIDE, step, type Side, type Skeleton } from './landFightersRig';

type P = [x: number, y: number];
export type Atlas = Record<string, number[]>; // [x, y, ancho, alto] en la hoja y [x, y] en el dibujo original (y su ancho y alto ahí, si la hoja está achicada)
const ROBOT_PX = 560;
// Todo en píxeles del dibujo original (los puntos, con la Y para abajo). `N` es el lado cercano a la cámara y `F` el lejano.
export interface Robot {
  url: string; atlas: Atlas;
  px: number; // píxeles del dibujo por metro (menos = más grande)
  base?: number; // los agrandados: el `px` con el que se arma la pose, así solo cambia el tamaño
  wide: number; // cuánto abre las piernas en guardia
  drawn?: boolean; // dibujado en guardia: cada brazo y cada muslo son los suyos con sus medidas originales
  soft?: boolean; // de carne: el pie va debajo de la pierna
  texts?: { piece: string; at: P; half: P; turn: number }[]; // las letras del dibujo: al mirar a la izquierda se dan vuelta para que se lean
  shadow: number; // ancho de la sombra, en metros
  solid?: boolean; // cada articulación ya trae su propio relleno en el dibujo (cortar_piezas.py)
  spread?: [near: number, far: number]; // en guardia, cuánto más abre cada pie para quedar parado con las piernas estiradas, como en su dibujo (píxeles)
  rise?: number; // cuánto más parado (píxeles)
  drop?: number; // cuánto baja el hombro cercano al pegar, para no tapar la cara (píxeles del dibujo)
  open?: [near: number, far: number]; // cuánto se abre la garra al pegar
  thigh: number; shin: number; ankle: number; upper: number; foreN: number; foreF: number; // largos (ankle: del piso al tobillo)
  toe: number; heel: number; // del tobillo a la punta y al talón
  k: { thigh: number; shin: number; foot: number; upper: number; foreN: number; foreF: number };
  core?: [thigh: number, shin: number, upper: number, fore: number]; // el metal que se ve entre pieza y pieza
  packs?: { far: string; near: string; over: boolean }; // lo que lleva en la espalda (`over`: el cercano va delante del torso)
  tuck?: number; // noqueado, cuánto se arrima la mochila al cuerpo (px del dibujo), para que no quede suelta
  twist: [near: number, far: number]; // cuánto adelanta cada hombro al girar
  guard: P; guardF: number; // cuánto se baja y se abre la mano cercana en guardia (metros de la pose)
  at: { hipC: P; hipN: P; hipF: P; waist: P; neck: P; shN: P; shF: P; packN?: P; packF?: P; padN?: P; padF?: P; tail?: P; cape?: P; flap?: P; hang?: P; clawN?: P; clawF?: P; foot: P; footN?: P; shinN?: [P, P]; thigh: [P, P]; thighN?: [P, P]; shin: [P, P]; upper: [P, P]; upperF?: [P, P]; foreN: [P, P]; foreF: [P, P] };
}
export const RED: Robot = {
  url: redUrl, atlas: red, px: ROBOT_PX, wide: 1.7, shadow: 0.95, thigh: 208, shin: 252, ankle: 174, upper: 185, foreN: 215, foreF: 245, toe: 267, heel: 135,
  k: { thigh: 1, shin: 1, foot: 1, upper: 1, foreN: 1, foreF: 1 }, core: [84, 70, 74, 60], packs: { far: 'podF', near: 'podN', over: false }, twist: [165, 100], guard: [-0.08, -0.25], guardF: -0.17,
  at: {
    hipC: [582, 680], hipN: [492, 674], hipF: [654, 687], waist: [582, 582], neck: [643, 300], shN: [430, 362], shF: [730, 403], packN: [410, 233], packF: [715, 210],
    foot: [758, 1080], footN: [330, 1094],
    thigh: [[646, 668], [747, 848]], shin: [[747, 838], [758, 1090]],
    thighN: [[509, 666], [399, 842]], shinN: [[426, 811], [318, 1040]],
    upper: [[423, 360], [326, 516]], upperF: [[726, 415], [794, 581]],
    foreN: [[337, 527], [552, 506]], foreF: [[792, 579], [981, 422]],
  },
};
export const F11: Robot = {
  url: f11Url, atlas: f11, px: ROBOT_PX, wide: 1.7, shadow: 0.85, thigh: 216, shin: 244, ankle: 172, upper: 182, foreN: 190, foreF: 218, toe: 225, heel: 108,
  k: { thigh: 1.04, shin: 1.04, foot: 1, upper: 1.12, foreN: 1, foreF: 1 }, core: [58, 46, 48, 42], packs: { far: 'packF', near: 'packN', over: false }, twist: [120, 80], guard: [-0.2, -0.27], guardF: -0.17,
  at: {
    hipC: [715, 595], hipN: [650, 600], hipF: [765, 605], waist: [700, 520], neck: [700, 238], shN: [560, 360], shF: [826, 368], packN: [470, 250], packF: [815, 290], foot: [815, 1060], footN: [414, 1108],
    thighN: [[620, 611], [503, 783]], shinN: [[505, 802], [405, 1014]],
    thigh: [[752, 610], [778, 822]], shin: [[778, 822], [815, 1058]], upper: [[530, 352], [404, 442]], foreN: [[404, 442], [394, 604]], foreF: [[846, 526], [1040, 622]],
  },
};
// Los que vienen dibujados en guardia: las medidas salen de sus propias articulaciones (las guarda cortar_luchador.py).
interface Cut { at: Record<string, number[]>; floor: number; toe: number; heel: number; atlas: Atlas }
function drawn(url: string, cut: Cut, o: Pick<Robot, 'px' | 'wide' | 'soft' | 'twist' | 'shadow' | 'texts' | 'solid' | 'open' | 'drop' | 'spread' | 'rise' | 'tuck'> & { guard?: P }): Robot {
  const p = (k: string) => cut.at[k] as P, d = (a: string, b: string) => Math.hypot(p(a)[0] - p(b)[0], p(a)[1] - p(b)[1]), opt = (k: string) => (cut.at[k] ? p(k) : undefined);
  return {
    guard: [0.02, -0.02], ...o, url, atlas: cut.atlas, drawn: true, guardF: -0.02, k: { thigh: 1, shin: 1, foot: 1, upper: 1, foreN: 1, foreF: 1 },
    thigh: (d('hipN', 'kneeN') + d('hipF', 'kneeF')) / 2, shin: d('kneeF', 'ankle'), ankle: cut.floor - p('ankle')[1], upper: (d('shN', 'elN') + d('shF', 'elF')) / 2, foreN: d('elN', 'fiN'), foreF: d('elF', 'fiF'),
    packs: cut.at.packN ? { far: 'packF', near: 'packN', over: false } : undefined,
    toe: cut.toe - p('ankle')[0], heel: p('ankle')[0] - cut.heel,
    at: {
      hipC: p('hipC'), hipN: p('hipN'), hipF: p('hipF'), waist: p('waist'), neck: p('neck'), shN: p('shN'), shF: p('shF'), padN: opt('padN'), padF: opt('padF'), tail: opt('tail'), cape: opt('cape'), flap: cut.atlas.flap && p('hipC'), hang: opt('hang'), packN: opt('packN'), packF: opt('packF'), clawN: opt('clawN'), clawF: opt('clawF'), foot: p('ankle'),
      thigh: [p('hipF'), p('kneeF')], thighN: [p('hipN'), p('kneeN')], shin: [p('kneeF'), p('ankle')], upper: [p('shN'), p('elN')], upperF: [p('shF'), p('elF')], foreN: [p('elN'), p('fiN')], foreF: [p('elF'), p('fiF')],
    },
  };
}
const HUMAN = { wide: 1.2, soft: true, twist: [60, 40] as [number, number], shadow: 0.55 };
export const DRAWN: Record<CharacterId, Robot> = {
  red: RED, f11: F11,
  tony: drawn(tonyUrl, tony, { ...HUMAN, px: 800 }),
  champ: drawn(champUrl, champ, { ...HUMAN, px: 680, wide: 1.35, twist: [75, 40], shadow: 0.75, guard: [0.04, -0.06] }),
  mantis: drawn(mantisUrl, mantis, { px: 670, wide: 1.35, twist: [60, 40], shadow: 0.7 }),
  karate: drawn(karateUrl, karate, { ...HUMAN, px: 800 }),
  inferno: drawn(infernoUrl, inferno, { px: 660, wide: 1.35, twist: [60, 40], shadow: 0.62 }),
  duro: drawn(duroUrl, duro, { ...HUMAN, px: 780, texts: [{ piece: 'foreN', at: [555, 284], half: [48, 29], turn: 0.55 }, { piece: 'pelvis', at: [488, 670], half: [50, 23], turn: -0.03 }, { piece: 'thighN', at: [305, 881], half: [52, 27], turn: 0.1 }] }),
  ninja: drawn(ninjaUrl, ninja, { ...HUMAN, solid: true, spread: [80, -75], rise: 24, px: 720, wide: 1.2, guard: [0, -0.14], drop: 30, shadow: 0.66 }),
  cyborg: drawn(cyborgUrl, cyborg, { solid: true, px: 660, wide: 1.4, twist: [70, 45], guard: [-0.1, -0.3], drop: 70, shadow: 0.72 }),
  dracula: drawn(draculaUrl, dracula, { solid: true, spread: [70, -100], rise: 30, px: 690, wide: 1.2, twist: [70, 45], guard: [0, -0.18], drop: 60, shadow: 0.75 }),
  verde: drawn(verdeUrl, verde, { ...HUMAN, solid: true, spread: [85, -20], rise: 24, px: 675, wide: 1.2, guard: [0, -0.1], drop: 30, shadow: 0.66 }),
  shark: drawn(sharkUrl, shark, { ...HUMAN, solid: true, px: 600, wide: 1.45, twist: [80, 45], guard: [-0.08, -0.32], drop: 50, shadow: 0.8 }),
  mutante: drawn(mutanteUrl, mutante, { ...HUMAN, solid: true, px: 560, wide: 1.45, twist: [90, 50], guard: [-0.12, -0.3], drop: 80, shadow: 0.85 }),
  ranger: drawn(rangerUrl, ranger, { solid: true, px: 660, wide: 1.4, twist: [60, 40], guard: [-0.1, -0.28], drop: 40, shadow: 0.66 }),
  spider: drawn(spiderUrl, spider, { solid: true, px: 610, wide: 1.4, twist: [50, 30], guard: [-0.05, -0.3], drop: 50, shadow: 0.8, open: [0.85, 1.35] }),
  destroyer: drawn(destroyerUrl, destroyer, { solid: true, px: 492, wide: 1.5, twist: [70, 45], guard: [-0.1, -0.24], drop: 60, shadow: 0.95 }),
  dragon: drawn(dragonUrl, dragon, { ...HUMAN, solid: true, px: 602, wide: 1.3, guard: [0, -0.16], drop: 40, shadow: 0.68 }),
  frank: drawn(frankUrl, frank, { ...HUMAN, solid: true, px: 602, wide: 1.4, twist: [80, 45], guard: [-0.1, -0.26], drop: 70, shadow: 0.85 }),
  thor: drawn(thorUrl, thor, { ...HUMAN, solid: true, px: 578, wide: 1.4, twist: [70, 40], guard: [-0.02, -0.18], drop: 50, shadow: 0.75 }),
  pupo: drawn(pupoUrl, pupo, { solid: true, px: 670, wide: 1.3, twist: [60, 40], guard: [-0.02, -0.2], drop: 40, shadow: 0.8 }),
  // Los 19 del 1/1/2027: `px` está medido para que cada uno tenga la altura del que pidió el usuario (`likeOf`).
  anubis: drawn(anubisUrl, anubis, { ...HUMAN, solid: true, px: 637, wide: 1.35, guard: [-0.02, -0.14], drop: 50, shadow: 0.72 }),
  cazador: drawn(cazadorUrl, cazador, { ...HUMAN, solid: true, px: 743, wide: 1.3, guard: [0, -0.14], drop: 40, shadow: 0.62 }),
  armor: drawn(armorUrl, armor, { tuck: 150, solid: true, px: 654, wide: 1.45, twist: [60, 40], guard: [-0.08, -0.26], drop: 60, shadow: 0.85 }),
  redman: drawn(redmanUrl, redman, { tuck: 130, ...HUMAN, solid: true, px: 638, wide: 1.45, twist: [60, 40], guard: [-0.06, -0.24], drop: 60, shadow: 0.8 }),
  reptile: drawn(reptileUrl, reptile, { tuck: 150, solid: true, px: 635, wide: 1.4, twist: [60, 40], guard: [-0.08, -0.26], drop: 60, shadow: 0.85 }),
  darkfight: drawn(darkfightUrl, darkfight, { ...HUMAN, solid: true, px: 679, wide: 1.4, guard: [0, -0.14], drop: 40, shadow: 0.75 }),
  diabliator: drawn(diabliatorUrl, diabliator, { ...HUMAN, solid: true, px: 528, wide: 1.4, twist: [70, 45], guard: [-0.06, -0.22], drop: 50, shadow: 0.9 }),
  piranha: drawn(piranhaUrl, piranha, { ...HUMAN, solid: true, px: 627, wide: 1.4, twist: [70, 45], guard: [-0.06, -0.26], drop: 50, shadow: 0.8 }),
  tiger: drawn(tigerUrl, tiger, { ...HUMAN, solid: true, px: 640, wide: 1.35, twist: [70, 45], guard: [-0.06, -0.24], drop: 50, shadow: 0.75 }),
  wolf: drawn(wolfUrl, wolf, { ...HUMAN, solid: true, px: 631, wide: 1.45, twist: [70, 45], guard: [-0.06, -0.24], drop: 50, shadow: 0.8 }),
  imhotep: drawn(imhotepUrl, imhotep, { ...HUMAN, solid: true, px: 686, wide: 1.45, guard: [0, -0.12], drop: 40, shadow: 0.78 }),
  orco: drawn(orcoUrl, orco, { ...HUMAN, solid: true, px: 620, wide: 1.45, twist: [80, 50], guard: [-0.08, -0.26], drop: 70, shadow: 0.85 }),
  lava: drawn(lavaUrl, lava, { ...HUMAN, solid: true, px: 590, wide: 1.45, twist: [80, 50], guard: [-0.08, -0.26], drop: 60, shadow: 0.95 }),
  leonidas: drawn(leonidasUrl, leonidas, { ...HUMAN, solid: true, px: 685, wide: 1.3, guard: [0, -0.12], drop: 30, shadow: 0.66 }),
  minotauro: drawn(minotauroUrl, minotauro, { ...HUMAN, solid: true, px: 640, wide: 1.45, twist: [80, 50], guard: [-0.06, -0.24], drop: 50, shadow: 0.85 }),
  ronin: drawn(roninUrl, ronin, { ...HUMAN, solid: true, px: 695, wide: 1.3, guard: [0, -0.14], drop: 30, shadow: 0.64 }),
  scott: drawn(scottUrl, scott, { ...HUMAN, solid: true, px: 731, wide: 1.3, guard: [0, -0.14], drop: 30, shadow: 0.66 }),
  helsing: drawn(helsingUrl, helsing, { ...HUMAN, solid: true, px: 714, wide: 1.4, guard: [0, -0.14], drop: 40, shadow: 0.85 }),
  xeno: drawn(xenoUrl, xeno, { ...HUMAN, solid: true, px: 660, wide: 1.25, twist: [60, 40], guard: [-0.08, -0.28], drop: 50, shadow: 0.75 }),
};
for (const [id, k] of Object.entries(GROW) as [CharacterId, number][]) { const r = DRAWN[id]; r.base = r.px; r.px /= k; r.shadow *= k; }
const rot = ([x, y]: P, a: number): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]], sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), up = (p: P, o: P): P => [p[0] - o[0], o[1] - p[1]]; // del dibujo a "para arriba"
// Dos huesos en el plano: `side` 1 = la articulación queda a la izquierda de la línea que va de A a B.
export function bend2(a: P, b: P, l1: number, l2: number, side: 1 | -1, max = 0.998): { mid: P; end: P } {
  const d = sub(b, a), full = Math.hypot(...d), l = clamp(full, Math.abs(l1 - l2) + Math.min(40, Math.min(l1, l2) * 0.4), (l1 + l2) * max), u: P = full === 0 ? [0, -1] : [d[0] / full, d[1] / full];
  const k = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * side;
  return { mid: [a[0] + u[0] * k - u[1] * h, a[1] + u[1] * k + u[0] * h], end: [a[0] + u[0] * l, a[1] + u[1] * l] };
}
export interface RobotPose { hip: Record<Side, P>; knee: Record<Side, P>; ankle: Record<Side, P>; shoulder: Record<Side, P>; elbow: Record<Side, P>; fist: Record<Side, P>; reach: Record<Side, number>; foot: Record<Side, number>; waist: P; torso: number; hips: number; head: number; twist: number; down?: number } // (down: 1 si está tirado en el piso)
// De la pose del esqueleto a las medidas del robot. `free`: cuánto está suelto cada pie (0 = apoyado); `wide`: abre la guardia.
export function stance(r: Robot) {
  const leg = (r.thigh + r.shin) / r.px;
  return clamp(leg * (r.core ? 0.43 : 0.375), 0.17, 0.48);
}
export function advanceGait(weight: number, f: Fighter, dt: number) {
  const walking = f.phase === 'ground' && !f.move && !f.duck && !f.hurt && !f.guard && Math.abs(f.vx) > 0.25;
  const rate = walking ? 15 : f.move || f.hurt ? 36 : 18;
  weight += ((walking ? 1 : 0) - weight) * (1 - Math.exp(-rate * dt));
  const width = DRAWN[f.id].wide;
  return { weight, distance: f.walked, scale: characterOf(f.id).step, wide: width + (0.95 - width) * weight };
}

export function robotPose(R: Robot, sk: Skeleton, face: 1 | -1, free: Record<Side, number>, wide: number, block = 0, walk?: { weight: number; distance: number; scale: number }): RobotPose {
  const gait = walk?.weight ?? 0;
  const ART = R.at, U = (R.base ?? R.px) / ROBOT_PX, LEG = (R.thigh + R.shin) / 0.855; // píxeles por metro de la pose
  const at = (v: Vector3): P => [v.z, v.y], far: Side = face > 0 ? 'L' : 'R', F = new Vector3(0, 0, 1);
  const spine = sub(at(sk.neck.pos), at(sk.pelvis.pos)), torso = clamp(-(Math.atan2(spine[0], spine[1]) - 0.2) * 0.8, -0.75, 0.9), hips = torso * 0.45;
  const chest = F.clone().applyQuaternion(sk.chest.rot), twist = clamp(Math.sin(Math.atan2(chest.x * face, chest.z) + 0.56), -0.9, 0.9);
  const legsMid: P = [(sk.legL.pos.z + sk.legR.pos.z) / 2, (sk.legL.pos.y + sk.legR.pos.y) / 2], mid = (a: number, b: number) => (a + b) / 2, near = R.drawn && ART.thighN ? Math.hypot(...sub(...ART.thighN)) : R.thigh, farT = R.drawn ? Math.hypot(...sub(...ART.thigh)) : R.thigh;
  // Al caminar la cadera sube hasta que cada pierna, con su largo verdadero, queda casi derecha cuando sostiene el cuerpo (si no, los que tienen la cadera dibujada más abajo caminaban agachados).
  const going = clamp((R.wide - wide) / Math.max(0.05, R.wide - 0.95), 0, 1), tall = Math.max(0, mid(ART.hipN[1], ART.hipF[1]) - ART.hipC[1] + (legsMid[1] - 0.088) * (mid(near, farT) - R.thigh) / 0.855) * going * clamp((legsMid[1] - 0.62) / 0.2, 0, 1);
  const stand = (s: Side) => {
    const isFar = s === far, foot = sk[`foot${s}`], ball = at(sk[`toes${s}`].pos), ankleH = at(foot.pos);
    // El pie apoyado: gira sobre la punta (o sobre el talón al pisar).
    const f = F.clone().applyQuaternion(foot.rot), pitch = clamp(Math.atan2(f.y, Math.max(0.35, Math.hypot(f.x, f.z))), -0.85, 0.35) * (f.y < 0 ? 0.5 : 0.8), x = (ball[0] - 0.125) * LEG * wide + (isFar ? 40 : -40) * U * (wide - 0.8) + (R.spread ? (isFar ? R.spread[1] : -R.spread[0]) * clamp((wide - 0.95) / (R.wide - 0.95), 0, 1) : 0), k = R.k.foot;
    const lift = Math.max(0, (pitch < 0 ? ball[1] - 0.022 : ankleH[1] - 0.088)) * LEG, rearBoot = !isFar && ART.footN;
    const toe = rearBoot ? (R === RED ? 134 : 102) : R.toe - 15;
    const heel = rearBoot ? (R === RED ? 146 : 107) : R.heel;
    const pivot = (pitch < 0 ? toe : -heel) * k;
    const phase = walk ? ((walk.distance / STRIDE + (isFar ? 0 : 0.5)) % 1 + 1) % 1 : 0;
    const stride = step(phase);
    const contact = walk ? x + ((stride.z * walk.scale + (isFar ? 1 : -1) * stance(R)) * R.px - x) * gait : x;
    const planted = add([contact + pivot, lift + (stride.y * LEG - lift) * gait], rot([-pivot, rearBoot && R === RED ? 195 : R.ankle], pitch));
    return { pitch, planted };
  };
  const centre: P = [legsMid[0] * LEG + 55 * U * Math.max(0, twist), R.ankle + (legsMid[1] - 0.088) * LEG - 90 * U * Math.max(0, wide - 0.95) + (R.rise ?? 0) * (1 + 0.4 * clamp((R.wide - wide) / (R.wide - 0.95), 0, 1)) * clamp((legsMid[1] - 0.62) / 0.2, 0, 1)];
  // Cada muslo gira sobre su propio encastre, fijo respecto de la pelvis.
  const socketOf = (isFar: boolean): P => add(centre, rot(up(isFar ? ART.hipF : ART.hipN, ART.hipC), hips));
  if (tall > 0) { // (sin pasarse: los pies que pisan tienen que llegar al piso)
    let room = tall;
    for (const s of ['L', 'R'] as const) { const isFar = s === far, hip = socketOf(isFar), { planted } = stand(s), long = ((isFar ? farT : near) + R.shin) * 0.994, dx = planted[0] - hip[0]; room = Math.min(room, planted[1] + Math.sqrt(Math.max(0, long * long - dx * dx)) - hip[1]); }
    centre[1] += Math.max(0, room);
  }
  const waist = add(centre, rot(up(ART.waist, ART.hipC), hips)), o = {} as Record<Side, P>;
  const out: RobotPose = { hip: { ...o }, knee: { ...o }, ankle: { ...o }, shoulder: { ...o }, elbow: { ...o }, fist: { ...o }, reach: { L: 0, R: 0 }, foot: { L: 0, R: 0 }, waist, torso, hips, head: 0, twist };
  let lower = 0;
  const targets = (['L', 'R'] as const).map(s => {
    const isFar = s === far, hip = socketOf(isFar), ankleH = at(sk[`foot${s}`].pos);
    const { pitch, planted } = stand(s), q = clamp(free[s], 0, 1), k = R.k.foot;
    const loose = add(hip, [(ankleH[0] - legsMid[0]) * LEG, (ankleH[1] - legsMid[1]) * LEG]), goal: P = [planted[0] + (loose[0] - planted[0]) * q, planted[1] + (loose[1] - planted[1]) * q];
    if (q > 0) goal[1] = Math.max(goal[1], Math.min(planted[1], R.heel * k)); // (la patada baja no se mete en el piso)
    const thighPins = !isFar && ART.thighN ? ART.thighN : ART.thigh;
    const thigh = R.drawn ? Math.hypot(...sub(...thighPins)) : R.thigh;
    if (gait > 0) {
      const reach = (thigh + R.shin) * 0.963;
      const drop = hip[1] - goal[1] - Math.sqrt(Math.max(0, reach ** 2 - (goal[0] - hip[0]) ** 2));
      // Suaviza el traspaso del peso entre las dos piernas.
      const band = 0.035 * LEG;
      lower = Math.max(lower, drop) + Math.max(0, band - Math.abs(drop - lower)) ** 2 / (4 * band);
    }
    return { s, isFar, hip, goal, thigh, pitch, q };
  });
  waist[1] -= lower * gait;
  for (const { s, isFar, hip, goal, thigh, pitch, q } of targets) {
    hip[1] -= lower * gait;
    const leg = bend2(hip, goal, thigh, R.shin, 1), shin = sub(leg.end, leg.mid);
    out.hip[s] = hip; out.knee[s] = leg.mid; out.ankle[s] = leg.end; out.foot[s] = pitch * (1 - q) + (Math.atan2(shin[0], -shin[1]) - 0.12) * q;
    // Al pegar, el brazo se estira del todo, sean cuales sean sus medidas, y el hombro de atrás gira hasta quedar bajo el mentón.
    const open = clamp((sk[`hand${s}`].pos.distanceTo(sk[`arm${s}`].pos) / (LEN.arm + LEN.fore) - 0.8) / 0.16, 0, 1), full = open * open * (3 - 2 * open);
    const turn = twist * (isFar ? (twist > 0 ? -R.twist[1] : -R.twist[1] / 4) : twist > 0 ? R.twist[0] : R.twist[0] / 4), ahead = isFar ? 0 : Math.max(0, (ART.neck[0] - ART.shN[0]) * 0.9 - turn) * full;
    const base = up(isFar ? ART.shF : ART.shN, ART.waist), sh = add(waist, rot([base[0] + turn + ahead, base[1] - (isFar ? 0 : (R.drop ?? 0) * full)], torso));
    const hand = sk[`hand${s}`].pos.clone().add(sk[`hand${s}`].pos.clone().sub(sk[`fore${s}`].pos).normalize().multiplyScalar(0.075)), h = sub(at(hand), at(sk[`arm${s}`].pos));
    const upperPins = isFar && ART.upperF ? ART.upperF : ART.upper;
    const slide = R.drawn ? 1 : 1 + 0.2 * full; // (los robots, además, sacan el brazo: se les ve el metal de adentro)
    const upper = (R.drawn ? Math.hypot(...sub(...upperPins)) : R.upper) * slide;
    const fore = (isFar ? R.foreF : R.foreN) * slide, ARM = (upper + fore) / 0.62;
    // La guardia más baja y abierta que la del esqueleto, para que se vea el pecho; al pegar va derecho.
    const g = 1 - clamp((Math.hypot(...h) - 0.42) / 0.14, 0, 1) * (1 - block); h[0] += isFar ? 0 : R.guard[0] * g; h[1] += (isFar ? R.guardF : R.guard[1]) * g + (isFar ? 0.04 : R.guard[1] < -0.2 ? 0.08 : -0.05) * block; h[0] += isFar ? 0 : 0.11 * block;
    if (R.base) h[1] -= Math.max(-0.32, R.base / R.px - 1) * 1.1 * full * clamp(1 - Math.abs(h[1]) / 0.3, 0, 1); // (los agrandados pegan un poco para abajo: si no, el puño les pasa por arriba a los demás)
    // Al cerrar la guardia el codo sigue por debajo del puño. Evitar invertir
    // la solución de la articulación cuando la muñeca cruza el hombro.
    const minReach = isFar ? 0.13 : 0.065;
    const forward = 0.5 * (h[0] + minReach + Math.hypot(h[0] - minReach, 0.045));
    const to: P = [forward * ARM, h[1] * ARM];
    const stretch = 1 + (Math.max(1, (upper + fore) / Math.max(1, Math.hypot(...to))) - 1) * full;
    const arm = bend2(sh, add(sh, [to[0] * stretch, to[1] * stretch]), upper, fore, -1, 0.9996);
    out.shoulder[s] = sh; out.elbow[s] = arm.mid; out.fist[s] = arm.end; out.reach[s] = 1 - g;
  }
  const look = F.clone().applyQuaternion(sk.head.rot); out.head = torso * 0.35 + clamp(Math.asin(clamp(look.y, -1, 1)) + 0.1, -0.3, 0.3) * 0.6;
  return out;
}

// Extender cada hueso en el plano de la lona sin cambiar el largo de la pieza.
// El eje Y pasa a ser horizontal cuando la vista termina de rotar el cuerpo.
// Los dos brazos quedan estirados sobre la lona, horizontales, por arriba de la cabeza y uno a cada lado, sin taparla (0 = hacia los pies, PI = para arriba).
export const FLOOR_ARMS: [near: number, far: number] = [Math.PI + 0.1, Math.PI - 0.1], FLOOR_SHOULDER = 0.17; // (cuánto se separa cada hombro del medio, en metros)
export function settleLimbs(p: RobotPose, R: Robot, face: 1 | -1, time: number) {
  const progress = (delay: number) => {
    const t = clamp((time - delay) / 0.48, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const k = progress(0.12);
  if (!k) return;
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const straighten = (root: P, mid: P, end: P, x: number, angle: number, t: number) => {
    const a = sub(mid, root), b = sub(end, mid);
    const segment = (v: P) => {
      const start = Math.atan2(v[0], -v[1]);
      const delta = Math.atan2(Math.sin(angle - start), Math.cos(angle - start));
      return rot([0, -Math.hypot(...v)], start + delta * t);
    };
    root[0] = mix(root[0], x, t);
    const joint = add(root, segment(a)), tip = add(joint, segment(b));
    mid[0] = joint[0]; mid[1] = joint[1];
    end[0] = tip[0]; end[1] = tip[1];
  };
  p.head *= 1 - k; p.torso *= 1 - k; p.hips *= 1 - k;
  for (const side of ['L', 'R'] as const) {
    const far = side === (face > 0 ? 'L' : 'R');
    const sign = far ? 1 : -1;
    const leg = progress(0.16), arm = progress(0.23);
    straighten(p.hip[side], p.knee[side], p.ankle[side], p.waist[0] + sign * R.px * 0.055, sign * 0.055, leg);
    straighten(p.shoulder[side], p.elbow[side], p.fist[side], p.waist[0] + sign * R.px * FLOOR_SHOULDER,
      far ? FLOOR_ARMS[1] : FLOOR_ARMS[0], arm);
    p.foot[side] = mix(p.foot[side], far ? -0.5 : -0.85, leg);
    p.reach[side] = mix(p.reach[side], 1, arm); // (las garras también quedan abiertas)
  }
}

// `only`: dibuja nada más que ese pedazo (cuando explota). `flown`: los brazos que no están (1 = el de adelante, 2 = el de atrás).
export interface RobotPuppet { draw: (ctx: CanvasRenderingContext2D, pose: RobotPose, face: 1 | -1, dt: number, only?: GibPart, flown?: number) => void }
// `ctx` llega con el origen en el piso, en metros y con la Y para arriba.
export function createRobot(R: Robot, sheets: Sheets): RobotPuppet {
  const ART = R.at;
  let sway = 0, swayV = 0, lastWaist: P | null = null, lastV: P = [0, 0];
  return { draw(ctx, m, face, dt, only, flown = 0) {
    const on = (p: GibPart) => (!only || only === p) && !(p === 'armF' && flown & 1) && !(p === 'armN' && flown & 2), trunk = on('torso');
    // Lo que lleva en la espalda (lanzamisiles, alas) tiene peso: se mece cuando el cuerpo acelera o frena.
    if (dt > 0) {
      const v: P = lastWaist ? [(m.waist[0] - lastWaist[0]) / dt, (m.waist[1] - lastWaist[1]) / dt] : [0, 0], push = clamp((v[0] - lastV[0]) * 0.9 + (v[1] - lastV[1]) * 0.7, -500, 500);
      lastWaist = m.waist; lastV = v; swayV += (-170 * sway - 13 * swayV) * dt + push * 0.0022; sway = clamp(sway + swayV * dt, -0.16, 0.16);
    }
    const far: Side = face > 0 ? 'L' : 'R', near: Side = face > 0 ? 'R' : 'L';
    ctx.save(); ctx.scale(1 / R.px, 1 / R.px);
    const paint = (name: string, pin: P, dark: boolean) => {
      const [sx, sy, w, h, x, y, W = w, H = h] = R.atlas[name], go = () => ctx.drawImage(dark ? sheets.far : sheets.lit, sx, sy, w, h, x - pin[0], y - pin[1], W, H); go();
      if (face < 0) for (const t of R.texts ?? []) if (t.piece === name) {
        const cx = t.at[0] - pin[0], cy = t.at[1] - pin[1]; ctx.save(); ctx.translate(cx, cy); ctx.rotate(t.turn); ctx.beginPath(); ctx.rect(-t.half[0], -t.half[1], 2 * t.half[0], 2 * t.half[1]); ctx.clip(); ctx.scale(-1, 1); ctx.rotate(-t.turn); ctx.translate(-cx, -cy); go(); ctx.restore();
      }
    };
    const piece = (name: string, pin: P, p: P, angle: number, k = 1, dark = false) => {
      if (!R.atlas[name]) return; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); ctx.scale(k, -k); paint(name, pin, dark); ctx.restore();
    };
    // Una pieza de un punto a otro. `flip`: dada vuelta sobre su propio eje (el dorso de la mano queda arriba).
    const shorts = R === DRAWN.champ || R === DRAWN.tony || R === DRAWN.duro;
    const between = (name: string, [a, b]: [P, P], A: P, B: P, k: number, dark: boolean, flip = false) => {
      const u = up(b, a), v = sub(B, A); ctx.save(); ctx.translate(A[0], A[1]); ctx.rotate(Math.atan2(v[1], v[0])); ctx.scale(k, flip ? -k : k); ctx.rotate(-Math.atan2(u[1], u[0])); ctx.scale(1, -1);
      if (shorts && (name === 'thighN' || name === 'thighF')) {
        const [, , , , x, y, W, H] = R.atlas[name];
        ctx.beginPath();
        ctx.roundRect(x - a[0], y - a[1], W, H, [W * 0.32, W * 0.32, 0, 0]);
        ctx.clip();
      }
      paint(name, a, dark); ctx.restore();
    };
    // El hueso de metal que se ve entre pieza y pieza cuando se abren.
    const core = (a: P, b: P, i: number, dark: boolean) => { if (!R.core) return; const w = R.core[i]; ctx.lineCap = 'round'; for (const [c, k] of dark ? [['#070607', 1], ['#1c191b', 0.78], ['#2b2627', 0.3]] as const : [['#0a0809', 1], ['#2b2628', 0.78], ['#4b4343', 0.3]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); } };
    // Fondo de las articulaciones. Sólo asoma donde se separan los recortes.
    // Tomar material del interior de la misma pieza, sin repetir los bordes.
    const lining = (name: string, source: P, joint: P, rx: number, ry: number, turn: number, dark: boolean) => {
      const [sx, sy, w, h, x, y, W = w, H = h] = R.atlas[name];
      const width = Math.min(w, rx * w / W), height = Math.min(h, ry * h / H);
      const left = clamp((source[0] - x) * w / W - width / 2, 0, w - width);
      const top = clamp((source[1] - y) * h / H - height / 2, 0, h - height);
      ctx.save();
      ctx.translate(...joint); ctx.rotate(turn); ctx.scale(1, -1);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      // Los extremos del atlas pueden contener píxeles vacíos. La sombra
      // interior del material cierra el fondo incluso al girar la pieza.
      ctx.fillStyle = R.solid || R.core ? '#17151a' : R === DRAWN.mantis ? '#344114' : R === DRAWN.inferno ? '#4b3026'
        : R === DRAWN.karate ? '#776660' : dark ? '#552c23' : '#874533';
      ctx.fill();
      ctx.drawImage(dark ? sheets.far : sheets.lit, sx + left, sy + top, width, height, -rx, -ry, 2 * rx, 2 * ry);
      ctx.fillStyle = 'rgba(21,10,18,.22)'; ctx.fill();
      ctx.restore();
    };
    // La pretina queda fija en la cintura. Cada mitad inferior recoge
    // sus pliegues según la inclinación del muslo respecto de la pelvis.
    const waistband = () => {
      const [, , , , , y, W, H] = R.atlas.pelvis;
      const top = y - ART.hipC[1];
      const belt = top + H * (R === DRAWN.champ ? 0.45 : 0.42);
      ctx.save();
      ctx.translate(...onHips(ART.hipC));
      ctx.rotate(m.hips);
      ctx.scale(1, -1);
      // Preservar la hebilla, el logotipo y el elástico sin deformarlos.
      ctx.save();
      ctx.beginPath(); ctx.rect(-W * 0.285, top - 1, W * 0.57, belt - top + 2); ctx.clip();
      paint('pelvis', ART.hipC, false);
      ctx.restore();
      for (const s of [near, far]) {
        const sign = s === near ? -1 : 1;
        const v = rot(sub(m.knee[s], m.hip[s]), -m.hips);
        const spread = sign * v[0] / Math.hypot(...v);
        const edge = W * (0.35 + 0.06 * spread);
        const depth = H * (0.48 + 0.05 * spread);
        ctx.save();
        ctx.translate(0, belt);
        ctx.scale(sign, 1);
        ctx.beginPath();
        ctx.moveTo(-2, -1);
        ctx.lineTo(W * 0.285, -1);
        ctx.quadraticCurveTo(edge, depth * 0.28, edge, depth * 0.54);
        ctx.bezierCurveTo(edge * 0.77, depth * 0.34, edge * 0.58, depth, -2, depth);
        ctx.closePath(); ctx.clip();
        ctx.scale(sign, 1);
        ctx.transform(1, 0, sign * spread * 0.12, 1, 0, -belt);
        paint('pelvis', ART.hipC, false);
        ctx.restore();
      }
      ctx.restore();
    };
    // Tela de respaldo entre el elástico y la pernera. La cara interior
    // se mueve con la rodilla y conserva la trama de los pliegues.
    const gusset = (s: Side) => {
      const sign = s === near ? -1 : 1;
      const [sx, sy, w, h, , y, W, H] = R.atlas.pelvis;
      const v = rot(sub(m.knee[s], m.hip[s]), -m.hips);
      const spread = sign * v[0] / Math.hypot(...v);
      const edge = W * (0.37 + 0.055 * spread);
      const belt = y - ART.hipC[1] + H * 0.36;
      ctx.save();
      ctx.translate(...onHips(ART.hipC));
      ctx.rotate(m.hips);
      ctx.scale(sign, -1);
      ctx.translate(0, belt);
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(W * 0.283, 0);
      ctx.bezierCurveTo(W * 0.304, H * 0.24, edge, H * 0.3, edge, H * 0.72);
      ctx.bezierCurveTo(edge * 0.7, H * 0.94, edge * 0.32, H * 0.88, -3, H * 0.88);
      ctx.closePath(); ctx.clip();
      ctx.fillStyle = R === DRAWN.tony ? '#450509' : '#100d18'; ctx.fill();
      ctx.drawImage(sheets.lit, sx + w * (s === near ? 0.27 : 0.49), sy + h * 0.52, w * 0.22, h * 0.36, -3, 0, edge + 3, H * 0.95);
      ctx.restore();
    };
    // Interior del miembro, debajo de los recortes. El material sigue el eje
    // de cada hueso y termina dentro de las dos articulaciones.
    const backing = (name: string, pins: [P, P], a: P, b: P, dark: boolean) => {
      const [sx, sy, w, h, x, y, W = w, H = h] = R.atlas[name];
      const [dx, dy] = sub(b, a), length = Math.hypot(dx, dy);
      const width = clamp(length * (R === DRAWN.inferno || R === DRAWN.spider ? 0.1 : 0.16), 16, 48);
      const mx = (pins[0][0] + pins[1][0]) / 2, my = (pins[0][1] + pins[1][1]) / 2;
      const sw = Math.min(w, width * w / W), sh = Math.min(h, length * 0.55 * h / H);
      ctx.save();
      ctx.translate(...a); ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath(); ctx.roundRect(-width / 2, -width / 2, length + width, width, width / 2); ctx.clip();
      ctx.fillStyle = R === DRAWN.inferno ? '#65442e' : R === DRAWN.mantis ? '#414921' : '#211c20';
      ctx.fill();
      ctx.drawImage(dark ? sheets.far : sheets.lit,
        sx + clamp((mx - x) * w / W - sw / 2, 0, w - sw),
        sy + clamp((my - y) * h / H - sh / 2, 0, h - sh),
        sw, sh, -width / 2, -width / 2, length + width, width);
      ctx.restore();
    };
    const leg = (s: Side, dark: boolean) => {
      if (R.drawn) backing('shin', ART.shin, m.knee[s], m.ankle[s], dark);
      const radius = Math.min(R.thigh, R.shin);
      if (R.core || R.solid) {
        const r = radius * (R.core ? 0.24 : 0.16);
        lining('pelvis', dark ? ART.hipF : ART.hipN, m.hip[s], r * 1.3, r, m.hips, dark);
        lining('shin', ART.shin[0], m.knee[s], r, r, m.foot[s], dark);
        lining('shin', ART.shin[1], m.ankle[s], r * 0.8, r * 0.8, m.foot[s], dark);
      }
      if (R.drawn && !R.solid) {
        if (R === DRAWN.mantis) lining('pelvis', ART.hipC, m.hip[s], 32, 30, m.hips, dark);
        const knee = R.soft ? (R.url === karateUrl ? 76 : 48) : 24;
        lining('shin', ART.shin[0], m.knee[s], knee, knee, m.foot[s], dark);
        lining('shin', ART.shin[1], m.ankle[s], knee * 0.62, knee * 0.7, m.foot[s], dark);
      }
      core(m.hip[s], m.knee[s], 0, dark); core(m.knee[s], m.ankle[s], 1, dark);
      const foot = () => piece(!dark && ART.footN ? 'footN' : 'foot', !dark && ART.footN ? ART.footN : ART.foot, m.ankle[s], m.foot[s], R.k.foot, dark); if (R.soft) foot();
      if (R.drawn) between('shin', ART.shin, m.knee[s], m.ankle[s], 1, dark);
      if (!dark && ART.thighN) between('thighN', ART.thighN, m.hip[s], m.knee[s], 1, false); else between(R.drawn ? 'thighF' : 'thigh', ART.thigh, m.hip[s], m.knee[s], R.k.thigh, dark);
      if (!R.drawn) between(!dark && ART.shinN ? 'shinN' : 'shin', !dark && ART.shinN ? ART.shinN : ART.shin, m.knee[s], m.ankle[s], R.k.shin, dark); if (!R.soft) foot();
    };
    const arm = (s: Side, dark: boolean) => {
      if (R.drawn) {
        const farArm = dark && ART.upperF;
        backing(farArm ? 'upF' : 'upN', farArm || ART.upper, m.shoulder[s], m.elbow[s], dark);
        backing(dark ? 'foreF' : 'foreN', dark ? ART.foreF : ART.foreN, m.elbow[s], m.fist[s], dark);
      }
      if (R.drawn && !R.solid) {
        if (R === DRAWN.champ) {
          ctx.beginPath();
          ctx.moveTo(...m.shoulder[s]); ctx.lineTo(...m.elbow[s]);
          ctx.strokeStyle = dark ? '#542a21' : '#833f29';
          ctx.lineCap = 'round'; ctx.lineWidth = 64; ctx.stroke();
        }
        const r = R.soft ? 49 : 23;
        const upper = dark && ART.upperF ? ART.upperF : ART.upper;
        lining(dark ? 'upF' : 'upN', upper[1], m.elbow[s], r, r, m.torso, dark);
      }
      {
        const r = R.upper * (R.core || R.solid ? 0.18 : 0.12);
        lining('torso', dark ? ART.shF : ART.shN, m.shoulder[s], r * 1.3, r * 1.3, m.torso, dark);
        if (R.core || R.solid) lining('foreN', ART.foreN[0], m.elbow[s], r, r, m.torso, dark);
      }
      core(m.shoulder[s], m.elbow[s], 2, dark); if (dark && ART.upperF) between('upF', ART.upperF, m.shoulder[s], m.elbow[s], 1, true); else between('upN', ART.upper, m.shoulder[s], m.elbow[s], R.k.upper, dark); };
    // La guadaña de Mantis: cuelga en guardia y se abre hacia adelante al golpear.
    const claw = (s: Side, dark: boolean) => { const pin = dark ? ART.clawF : ART.clawN, [a, b] = dark ? ART.foreF : ART.foreN; if (!pin) return; const u = up(b, a), v = sub(m.fist[s], m.elbow[s]); piece(dark ? 'clawF' : 'clawN', pin, m.fist[s], Math.atan2(v[1], v[0]) - Math.atan2(u[1], u[0]) + (R.open ?? [2, 2.25])[dark ? 1 : 0] * m.reach[s], 1, dark); };
    const fore = (s: Side, dark: boolean) => { claw(s, dark); core(m.elbow[s], m.fist[s], 3, dark); if (dark) between('foreF', ART.foreF, m.elbow[s], m.fist[s], R.k.foreF, true); else between('foreN', ART.foreN, m.elbow[s], m.fist[s], R.k.foreN, false, !R.drawn && R !== RED); };
    const onTorso = (p: P): P => add(m.waist, rot(up(p, ART.waist), m.torso)), padTurn = (s: Side) => { const v = sub(m.elbow[s], m.shoulder[s]); return m.torso * 0.6 + clamp((Math.atan2(v[1], v[0]) + 1.9) * 0.3, -0.4, 0.55); };
    const packN = () => { if (R.packs && ART.packN) piece(R.packs.near, ART.packN, onTorso(R.packs.over ? ART.packN : [ART.packN[0] + (R.tuck ?? 0) * (m.down ?? 0) + 0.75 * R.twist[0] * Math.max(0, m.twist), ART.packN[1]]), m.torso + sway); };
    const pad = (s: Side, dark: boolean, k: number) => { const pin = dark ? ART.shF : ART.shN; piece(dark ? 'padF' : 'padN', pin, m.shoulder[s], padTurn(s), k, dark); }; // (gira con el hombro)
    const onHips = (p: P): P => add(m.waist, rot(up(p, ART.waist), m.hips));
    // Lo que cuelga (la capa, las puntas del cinturón) se mece y se junta contra el piso al agacharse.
    const cloth = (name: string, pin: P, p: P, angle: number) => {
      const [sx, sy, w, h, x, y, W, H] = R.atlas[name], long = y + H - pin[1];
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); ctx.scale(1, -clamp((p[1] - 8) / (long * Math.cos(angle) + W * 0.5 * Math.abs(Math.sin(angle))), 0.2, 1));
      ctx.drawImage(sheets.lit, sx, sy, w, h, x - pin[0], y - pin[1], W, H); ctx.restore();
    };
    const flap = () => { if (ART.flap) cloth('flap', ART.flap, onHips(ART.flap), m.hips * 0.6 + sway * 0.8); };
    if (trunk) { if (ART.cape) cloth('cape', ART.cape, onTorso(ART.cape), m.torso * 0.45 + sway * 1.3);
    if (R.packs && ART.packF) piece(R.packs.far, ART.packF, onTorso(ART.packF), m.torso + sway * 0.8, 1, true); if (!R.packs?.over) packN();
    if (ART.tail) piece('tail', ART.tail, onHips(ART.tail), m.hips + sway * 1.6); piece('skirt', ART.hipC, onHips(ART.hipC), m.hips + sway * 0.6); }
    // El hueco del hombro cuando el brazo de Frankenstein salió volando: la manga rota y la carne.
    const socket = (s: Side, k: number) => { const [x, y] = m.shoulder[s]; ctx.save(); ctx.translate(x, y); ctx.scale(R.px * 0.001 * k, R.px * 0.001 * k); for (const [r, c, n] of [[128, '#0b0908', 0.2], [112, '#4a2f22', 0.26], [88, '#1a0d0a', 0.16], [72, '#6d2418', 0.24], [44, '#2a0806', 0.3]] as const) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832, q = r * (1 + n * Math.sin(i * 2.6 + r) * Math.cos(i * 5.3)); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * 1.12); } ctx.closePath(); ctx.fill(); } ctx.restore(); };
    if (!only && flown & 1) socket(far, 0.9);
    if (trunk) {
      const r = Math.min(R.shin, R.thigh) * (R.core ? 0.32 : 0.16);
      lining('torso', ART.waist, m.waist, r * 1.35, r, m.torso, false);
      if (on('head')) lining('torso', ART.neck, onTorso(ART.neck), r, r, m.torso, false);
    }
    if (on('armF')) { arm(far, true); fore(far, true); pad(far, true, R.drawn ? 1 : 1.05); }
    if (!trunk) { /* (la cadera va con el torso) */ } else if (shorts) { gusset(far); gusset(near); }
    else if (R.soft && !R.solid) {
      const span = Math.abs(ART.hipN[0] - ART.hipF[0]);
      lining('pelvis', ART.hipC, onHips([ART.hipC[0], ART.hipC[1] + 54]), span * 0.78, 104, m.hips, false);
    }
    if (trunk && R.core) {
      // El aro de cada cadera queda detras del blindaje y acompana la pelvis.
      const hub = R === RED ? 69 : 45;
      for (const s of [far, near]) {
        const pin = s === far ? ART.hipF : ART.hipN;
        lining('pelvis', pin, m.hip[s], hub, hub, m.hips, s === far);
      }
    }
    if (on('legF')) leg(far, true); if (on('legN')) leg(near, false);
    if (trunk) piece('torso', ART.waist, m.waist, m.torso); if (trunk && R === RED) { // el encastre del hombro, que se ve cuando el brazo se adelanta
      const c = onTorso([ART.shN[0] - 28, ART.shN[1] - 6]);
      for (const [r, inside, rim] of [[74, '#1a1517', '#050405'], [56, '#4a4346', '#0b090a'], [36, '#241e20', '#0b090a'], [17, '#7a7074', '#0b090a']] as const) {
        const g = ctx.createLinearGradient(c[0] - r * 0.6, c[1] + r, c[0] + r * 0.4, c[1] - r); g.addColorStop(0, inside === '#1a1517' ? '#5b1518' : '#8d8387'); g.addColorStop(0.5, inside); g.addColorStop(1, '#0d0a0b');
        ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 5; ctx.stroke();
      }
    } if (!trunk) { /* nada */ } else if (shorts) waistband(); else { if (!R.soft) flap(); piece('pelvis', ART.hipC, onHips(ART.hipC), m.hips); if (R.soft) flap(); }
    if (on('head')) piece('head', ART.neck, onTorso(ART.neck), m.head); if (trunk && R.packs?.over) packN();
    if (on('head') && ART.hang) piece('hang', ART.hang, add(onTorso(ART.neck), rot(up(ART.hang, ART.neck), m.head)), m.torso * 0.25 + sway * 2.2); // las puntas de la vincha
    if (!only && flown & 2) socket(near, 1.1);
    if (on('armN')) { arm(near, false); if (R.drawn) { fore(near, false); pad(near, false, 1); } else { pad(near, false, 1); fore(near, false); } }
    ctx.restore();
  } };
}
