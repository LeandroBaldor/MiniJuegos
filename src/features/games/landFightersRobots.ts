// Land of Fighters: Red Destroyer y F11-800 en 3D. Están modelados acá, placa por placa, siguiendo las imágenes del usuario.
// Cada pieza va pegada a un hueso y se mide desde su articulación (metros): +Y arriba, +Z adelante, +X hacia afuera del
// cuerpo. Los brazos y las piernas se modelan colgando derecho, del lado izquierdo; el derecho es el espejo.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, TubeGeometry, Vector3 } from 'three';
import { SIDES, frameOf, type BoneName, type Frame, type LimbBone, type Side } from './landFightersRig';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
type V3 = [number, number, number];
// Un color y su terminación: `glow` brilla solo, `stripes` son las franjas de peligro, `metal` cuánto refleja.
export interface Paint { color: string; metal: number; rough: number; glow?: number; stripes?: number }
const METAL: Paint = { color: '#5d5853', metal: 0.7, rough: 0.46 }, DARK: Paint = { color: '#1b191c', metal: 0.65, rough: 0.5 }, STEEL: Paint = { color: '#a3a2a6', metal: 0.95, rough: 0.22 };
const BLACK: Paint = { color: '#0b0a0c', metal: 0.3, rough: 0.8 }, HAZARD: Paint = { color: '#e2a312', metal: 0.2, rough: 0.55, stripes: 1 }, WARHEAD: Paint = { color: '#a80d08', metal: 0.25, rough: 0.35 };
const RED: Paint = { color: '#8a070b', metal: 0.35, rough: 0.4 }, HOT: Paint = { color: '#ff2a08', metal: 0, rough: 1, glow: 1.3 };
const GREEN: Paint = { color: '#4b8602', metal: 0.35, rough: 0.38 }, LIME: Paint = { color: '#2dff06', metal: 0, rough: 1, glow: 0.95 };

// ------------------------------------------------------------------ Las formas
type Ring = [y: number, w: number, d: number, x?: number, z?: number, cut?: number]; // medio ancho y medio fondo de cada corte
export interface Piece { geo: BufferGeometry; paint: Paint }
// Un bloque facetado: une cortes de ocho lados (las esquinas recortadas dan los biseles).
function block(paint: Paint, rings: Ring[], at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): Piece {
  const pts = rings.map(([y, w, d, x = 0, z = 0, cut = 0.32]) => { const a = w * (1 - cut), b = d * (1 - cut); return ([[a, d], [w, b], [w, -b], [a, -d], [-a, -d], [-w, -b], [-w, b], [-a, d]] as const).map(([px, pz]) => V(px + x, y, pz + z)); });
  if (rings[0][0] < rings[rings.length - 1][0]) pts.reverse(); // (siempre de arriba para abajo)
  const out: number[] = [], tri = (a: Vector3, b: Vector3, c: Vector3) => out.push(...a.toArray(), ...b.toArray(), ...c.toArray());
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 8; j++) { const n = (j + 1) % 8, a = pts[i][j], b = pts[i][n], c = pts[i + 1][n], d = pts[i + 1][j]; tri(a, d, c); tri(a, c, b); }
  const top = pts[0], end = pts[pts.length - 1]; for (let j = 1; j < 7; j++) { tri(top[0], top[j], top[j + 1]); tri(end[0], end[j + 1], end[j]); }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); return place({ geo, paint }, at, turn);
}
const place = (p: Piece, at: V3, turn: V3 = [0, 0, 0]): Piece => { p.geo.applyMatrix4(new Matrix4().compose(V(...at), new Quaternion().setFromEuler(new Euler(...turn)), V(1, 1, 1))); return p; };
const flat = (geo: BufferGeometry) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g; };
const box = (paint: Paint, w: number, h: number, d: number, at: V3, turn?: V3, cut = 0.25) => block(paint, [[h / 2, w / 2 * 0.94, d / 2 * 0.94, 0, 0, cut], [h * 0.36, w / 2, d / 2, 0, 0, cut], [-h * 0.36, w / 2, d / 2, 0, 0, cut], [-h / 2, w / 2 * 0.94, d / 2 * 0.94, 0, 0, cut]], at, turn);
// De un punto a otro: un cilindro o un cono (los pinches, los pistones, las turbinas).
function rod(paint: Paint, a: V3, b: V3, r1: number, r2 = r1, sides = 18): Piece {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), g = flat(new CylinderGeometry(r2, r1, d.length(), sides, 1)); // (r2 en la punta)
  g.applyMatrix4(new Matrix4().compose(A.add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return { geo: g, paint };
}
const spike = (at: V3, tip: V3, r: number): Piece[] => { const d = V(...tip).sub(V(...at)).normalize().multiplyScalar(r * 0.45); return [rod(DARK, [at[0] - d.x, at[1] - d.y, at[2] - d.z], [at[0] + d.x, at[1] + d.y, at[2] + d.z], r * 1.25, r * 1.12), rod(STEEL, at, tip, r, 0.002, 20)]; };
// El disco de una articulación, con su tornillo; `w` hacia el costado.
const joint = (at: V3, r: number, w: number): Piece[] => [rod(DARK, [at[0] - w / 2, at[1], at[2]], [at[0] + w / 2, at[1], at[2]], r, r, 24), rod(METAL, [at[0] - w * 0.56, at[1], at[2]], [at[0] + w * 0.56, at[1], at[2]], r * 0.72, r * 0.68, 24), rod(BLACK, [at[0] - w * 0.6, at[1], at[2]], [at[0] + w * 0.6, at[1], at[2]], r * 0.42, r * 0.42, 20), rod(METAL, [at[0] - w * 0.64, at[1], at[2]], [at[0] + w * 0.64, at[1], at[2]], r * 0.22, r * 0.2, 12)];
// Una manguera con anillos.
function hose(points: V3[], r: number): Piece[] {
  const c = new CatmullRomCurve3(points.map(p => V(...p))), n = Math.max(5, Math.round(c.getLength() / (r * 1.1))), out: Piece[] = [{ geo: flat(new TubeGeometry(c, n * 2, r * 0.8, 9)), paint: BLACK }];
  for (let i = 0; i < n; i++) { const a = c.getPointAt((i + 0.2) / n), b = c.getPointAt((i + 0.8) / n); out.push(rod(DARK, a.toArray() as V3, b.toArray() as V3, r, r, 10)); }
  return out;
}
// Una placa recortada (las alas): el contorno en el plano X-Y, con espesor y bisel.
function plate(paint: Paint, outline: [number, number][], z: number, thick: number, bevel = 0.012): Piece {
  const g = flat(new ExtrudeGeometry(new Shape(outline.map(([x, y]) => V(x, y, 0) as never)), { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, bevelOffset: -bevel })); g.translate(0, 0, z - thick / 2); return { geo: g, paint };
}
const move = (list: Piece[], at: V3, turn?: V3) => list.map(p => place(p, at, turn));
const flip = (p: Piece): Piece => { // el espejo (se da vuelta también el orden de los puntos)
  const a = p.geo.getAttribute('position').array, o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const s = i + (k === 1 ? 2 : k === 2 ? 1 : 0) * 3; o[i + k * 3] = -a[s]; o[i + k * 3 + 1] = a[s + 1]; o[i + k * 3 + 2] = a[s + 2]; }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(o, 3)); return { geo, paint: p.paint };
};
const both = (list: Piece[]) => [...list, ...list.map(flip)];

// Junta las piezas de un hueso en una sola malla. Cada punto lleva su color, si brilla y qué tan lejos está del borde de la
// placa: con eso el material dibuja los filos gastados.
function join(list: Piece[]): BufferGeometry {
  const n = list.reduce((a, p) => a + p.geo.getAttribute('position').count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), fin = new Float32Array(n * 4), edge = new Float32Array(n * 3);
  let o = 0; const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), color = new Color();
  for (const { geo, paint } of list) {
    const P = geo.getAttribute('position').array, tris = P.length / 9, key = (i: number) => `${Math.round(P[i] * 5e3)},${Math.round(P[i + 1] * 5e3)},${Math.round(P[i + 2] * 5e3)}`, N: Vector3[] = [], sides = new Map<string, number[]>(), at = new Map<string, number[]>();
    for (let t = 0; t < tris; t++) {
      const i = t * 9; a.set(P[i], P[i + 1], P[i + 2]); b.set(P[i + 3], P[i + 4], P[i + 5]); c.set(P[i + 6], P[i + 7], P[i + 8]); N.push(b.clone().sub(a).cross(c.clone().sub(a)));
      const k = [key(i), key(i + 3), key(i + 6)]; for (let e = 0; e < 3; e++) { const s = [k[e], k[(e + 1) % 3]].sort().join('|'); sides.set(s, [...(sides.get(s) ?? []), t]); at.set(k[e], [...(at.get(k[e]) ?? []), t]); }
    }
    const area = N.map(v => v.length()), U = N.map(v => v.clone().normalize()); color.set(paint.color);
    for (let t = 0; t < tris; t++) {
      const i = t * 9, k = [key(i), key(i + 3), key(i + 6)];
      for (let v = 0; v < 3; v++) {
        const q = o + t * 3 + v, sum = V(0, 0, 0); for (const u of at.get(k[v])!) if (U[u].dot(U[t]) > 0.86) sum.add(N[u]); // (lo casi plano se ve redondo; lo demás, facetado)
        sum.normalize(); pos.set([P[i + v * 3], P[i + v * 3 + 1], P[i + v * 3 + 2]], q * 3); nor.set(sum.lengthSq() ? sum.toArray() : U[t].toArray(), q * 3); col.set([color.r, color.g, color.b], q * 3); fin.set([paint.metal, paint.rough, paint.glow ?? 0, paint.stripes ?? 0], q * 4);
        // el lado de enfrente de este punto: ¿es un filo?
        const s = [k[(v + 1) % 3], k[(v + 2) % 3]].sort().join('|'), near = sides.get(s)!.filter(u => u !== t), sharp = !near.length || near.some(u => U[u].dot(U[t]) < 0.86), i1 = i + ((v + 1) % 3) * 3, i2 = i + ((v + 2) % 3) * 3;
        const base = Math.hypot(P[i1] - P[i2], P[i1 + 1] - P[i2 + 1], P[i1 + 2] - P[i2 + 2]), tall = area[t] / Math.max(1e-6, base);
        for (let w = 0; w < 3; w++) edge[(o + t * 3 + w) * 3 + v] = sharp ? (w === v ? tall : 0) : 1;
      }
    }
    o += tris * 3;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('finish', new BufferAttribute(fin, 4)); g.setAttribute('edge', new BufferAttribute(edge, 3));
  return g;
}

export type RobotModel = Map<BoneName, BufferGeometry>;
type Limbs = Partial<Record<LimbBone, Piece[]>>;
function assemble(centre: Partial<Record<'pelvis' | 'spine' | 'chest' | 'neck' | 'head', Piece[]>>, limbs: Limbs): RobotModel {
  const parts = new Map<BoneName, BufferGeometry>(); for (const [b, list] of Object.entries(centre)) parts.set(b as BoneName, join(list!));
  for (const side of SIDES as readonly Side[]) for (const [b, list] of Object.entries(limbs)) parts.set(`${b as LimbBone}${side}`, join(side === 'L' ? list! : list!.map(flip)));
  return parts;
}
// Los cuatro misiles en su caja; el frente en +Z y el origen en el medio.
function launcher(w: number, h: number, d: number, back: Paint): Piece[] {
  const t = 0.022, r = Math.min(w, h) * 0.17;
  return [
    block(DARK, [[d / 2 - 0.03, w / 2, h / 2], [-d * 0.2, w / 2, h / 2], [-d / 2, w * 0.36, h * 0.38]], [0, 0, 0], [Math.PI / 2, 0, 0]),
    box(METAL, w + 0.02, t, 0.07, [0, h / 2, d / 2 - 0.01]), box(METAL, w + 0.02, t, 0.07, [0, -h / 2, d / 2 - 0.01]), box(METAL, t, h, 0.07, [w / 2, 0, d / 2 - 0.01]), box(METAL, t, h, 0.07, [-w / 2, 0, d / 2 - 0.01]),
    box(BLACK, w - 0.02, h - 0.02, 0.02, [0, 0, d / 2 - 0.028]), box(HAZARD, w + 0.012, h * 0.3, d * 0.42, [0, -h * 0.26, 0.02], undefined, 0.05),
    block(back, [[-d * 0.22, w * 0.53, h * 0.53], [-d * 0.4, w * 0.54, h * 0.54], [-d * 0.62, w * 0.36, h * 0.36]], [0, 0, 0], [Math.PI / 2, 0, 0]), box(back, w * 0.5, 0.03, d * 0.5, [0, h / 2 + 0.008, -d * 0.12]),
    ...[-1, 1].flatMap(x => [-1, 1].flatMap(y => [rod(METAL, [x * w * 0.24, y * h * 0.24, d / 2 - 0.05], [x * w * 0.24, y * h * 0.24, d / 2 + 0.02], r * 1.15, r * 1.05), rod(WARHEAD, [x * w * 0.24, y * h * 0.24, d / 2 + 0.015], [x * w * 0.24, y * h * 0.24, d / 2 + 0.06], r, r * 0.86), rod(WARHEAD, [x * w * 0.24, y * h * 0.24, d / 2 + 0.058], [x * w * 0.24, y * h * 0.24, d / 2 + 0.16], r * 0.86, 0.003)])),
  ];
}
// El puño cerrado: cuatro dedos de bloques, el pulgar cruzado y la palma. `k` = tamaño.
function fist(k: number): Piece[] {
  const out = [block(DARK, [[0.02, 0.045, 0.055], [-0.05, 0.055, 0.075], [-0.13, 0.05, 0.08]])];
  for (let i = 0; i < 4; i++) { const z = 0.066 - i * 0.044, s = i === 3 ? 0.9 : 1; out.push(box(METAL, 0.062, 0.07 * s, 0.04, [0.022, -0.155 * s, z]), box(METAL, 0.05, 0.058 * s, 0.038, [-0.04, -0.165 * s, z], [0, 0, 0.25]), box(METAL, 0.036, 0.06, 0.037, [-0.068, -0.115, z], [0, 0, 0.1])); }
  out.push(box(METAL, 0.04, 0.07, 0.045, [-0.03, -0.05, 0.095], [0.5, 0, 0]), box(METAL, 0.036, 0.045, 0.075, [-0.085, -0.09, 0.055], [0.2, 0, 0]));
  for (const p of out) p.geo.scale(k, k, k); return out;
}

// Dónde está cada articulación de cada robot.
export const RED_FRAME: Frame = frameOf({
    pelvis: V(0, 1.2, 0), spine: V(0, 1.29, 0), chest: V(0, 1.43, 0), neck: V(0, 1.82, 0.03), head: V(0, 1.92, 0.06), shoulder: V(0.47, 1.68, 0), elbow: V(0.47, 1.32, 0), wrist: V(0.47, 0.98, 0), knuckle: V(0.47, 0.8, 0),
    hip: V(0.2, 1.12, 0), knee: V(0.2, 0.69, 0), ankle: V(0.2, 0.235, -0.02), ball: V(0.2, 0.04, 0.17), toe: V(0.2, 0.03, 0.34),
}, 0.15, [0.14, -0.24, 0.2]);
export const F11_FRAME: Frame = frameOf({
    pelvis: V(0, 1.15, 0), spine: V(0, 1.24, 0), chest: V(0, 1.37, 0), neck: V(0, 1.69, 0), head: V(0, 1.82, 0.04), shoulder: V(0.34, 1.6, 0), elbow: V(0.34, 1.27, 0), wrist: V(0.34, 0.96, 0), knuckle: V(0.34, 0.8, 0),
    hip: V(0.13, 1.09, 0), knee: V(0.13, 0.63, 0), ankle: V(0.13, 0.17, -0.01), ball: V(0.13, 0.035, 0.13), toe: V(0.13, 0.02, 0.27),
}, 0.11, [0.1, -0.2, 0.14]);

// ------------------------------------------------------------------ Red Destroyer: ancho, pesado, con dos lanzamisiles
function red(): RobotModel {
  const slot = (x: number, y: number, z: number, turn: V3) => [box(BLACK, 0.15, 0.1, 0.02, [x, y, z], turn), ...[0.022, -0.022].map(d => box(HOT, 0.11, 0.018, 0.022, [x, y + d, z + 0.006], turn))];
  const chest = [
    block(DARK, [[0.37, 0.2, 0.13], [0.27, 0.35, 0.17], [0.1, 0.32, 0.18], [-0.08, 0.2, 0.14]]),
    block(METAL, [[0.33, 0.05, 0.03, 0, 0.21], [0.26, 0.065, 0.05, 0, 0.24], [0.21, 0.06, 0.04, 0, 0.24]]), block(RED, [[0.2, 0.062, 0.06, 0, 0.23], [0.07, 0.055, 0.07, 0, 0.23], [0.02, 0.045, 0.05, 0, 0.22]]), block(METAL, [[0.0, 0.07, 0.05, 0, 0.17], [-0.1, 0.055, 0.04, 0, 0.15]]),
    block(DARK, [[0.36, 0.24, 0.08, 0, -0.22], [0.1, 0.27, 0.1, 0, -0.22], [-0.04, 0.16, 0.07, 0, -0.2]]), block(RED, [[0.33, 0.09, 0.04, 0, -0.31], [0.05, 0.1, 0.05, 0, -0.32], [-0.03, 0.05, 0.03, 0, -0.28]]),
    ...both([
      block(RED, [[0.33, 0.1, 0.04, 0.17, 0.15], [0.26, 0.145, 0.075, 0.195, 0.18], [0.1, 0.14, 0.085, 0.19, 0.18], [-0.03, 0.08, 0.05, 0.14, 0.17]]), block(METAL, [[0.32, 0.045, 0.09, 0.34, 0.1], [0.24, 0.06, 0.12, 0.35, 0.1], [0.07, 0.045, 0.1, 0.33, 0.1]]),
      ...slot(0.19, 0.1, 0.262, [0.06, 0, -0.18]), block(METAL, [[0.42, 0.045, 0.1, 0.16, 0.03], [0.36, 0.07, 0.15, 0.22, 0.02], [0.3, 0.05, 0.13, 0.3, 0.02]]), block(DARK, [[0.39, 0.03, 0.05, 0.1, 0.14], [0.31, 0.04, 0.05, 0.1, 0.17]]),
      block(RED, [[0.08, 0.05, 0.1, 0.27, 0.02], [-0.06, 0.06, 0.12, 0.22, 0.02], [-0.12, 0.03, 0.08, 0.17, 0.02]]), block(METAL, [[0.0, 0.04, 0.05, 0.12, 0.14], [-0.08, 0.04, 0.04, 0.1, 0.13]]),
      ...move(launcher(0.36, 0.28, 0.48, RED), [0.54, 0.69, -0.33], [-0.06, 0.05, 0]), box(METAL, 0.1, 0.14, 0.1, [0.49, 0.49, -0.24]), ...move(joint([0, 0, 0], 0.07, 0.17), [0.45, 0.43, -0.2]), block(DARK, [[0.42, 0.07, 0.08, 0.4, -0.2], [0.28, 0.09, 0.1, 0.3, -0.17]]),
      ...hose([[0.54, 0.58, -0.52], [0.58, 0.36, -0.56], [0.44, 0.22, -0.46], [0.26, 0.24, -0.28]], 0.032), ...hose([[0.24, 0.0, -0.2], [0.3, -0.16, -0.2], [0.18, -0.2, -0.12]], 0.024),
    ]),
  ];
  const head = [
    block(RED, [[0.285, 0.05, 0.075, 0, -0.01], [0.25, 0.09, 0.12, 0, -0.005], [0.17, 0.115, 0.145], [0.1, 0.112, 0.14, 0, -0.01], [0.0, 0.09, 0.1, 0, -0.03]]), block(METAL, [[0.305, 0.026, 0.05, 0, 0.03], [0.27, 0.032, 0.06, 0, 0.075], [0.19, 0.026, 0.03, 0, 0.135]]),
    block(BLACK, [[0.15, 0.095, 0.03, 0, 0.115], [0.08, 0.09, 0.03, 0, 0.115]]), block(METAL, [[0.092, 0.075, 0.035, 0, 0.115], [0.03, 0.068, 0.045, 0, 0.12], [-0.05, 0.035, 0.03, 0, 0.115]]), block(METAL, [[0.1, 0.02, 0.02, 0, 0.158], [0.0, 0.018, 0.018, 0, 0.163], [-0.05, 0.014, 0.014, 0, 0.145]]),
    ...both([box(HOT, 0.105, 0.028, 0.02, [0.048, 0.118, 0.142], [0, 0.42, 0.24], 0.1), block(RED, [[0.2, 0.05, 0.02, 0.045, 0.145], [0.146, 0.055, 0.022, 0.05, 0.15]], [0, 0, 0], [0, 0.2, 0.06]), block(RED, [[0.21, 0.02, 0.05, 0.128, -0.01], [0.13, 0.03, 0.06, 0.132, -0.01], [0.04, 0.02, 0.045, 0.122, 0]]), rod(DARK, [0.1, 0.13, -0.01], [0.168, 0.13, -0.01], 0.03), block(RED, [[0.46, 0.009, 0.016, 0.158, -0.02], [0.2, 0.014, 0.024, 0.152, -0.015]]), block(RED, [[0.09, 0.022, 0.045, 0.095, 0.085], [-0.01, 0.022, 0.035, 0.075, 0.095]])]),
  ];
  for (const p of head) p.geo.scale(1.14, 1.14, 1.14);
  return assemble({
    pelvis: [
      block(DARK, [[0.1, 0.17, 0.13], [-0.06, 0.19, 0.15], [-0.18, 0.1, 0.11], [-0.24, 0.06, 0.08]]), block(METAL, [[0.08, 0.075, 0.05, 0, 0.14], [0.0, 0.085, 0.055, 0, 0.155], [-0.04, 0.075, 0.05, 0, 0.155]]),
      block(RED, [[-0.03, 0.085, 0.04, 0, 0.165], [-0.2, 0.075, 0.04, 0, 0.18], [-0.34, 0.035, 0.025, 0, 0.16]]), block(RED, [[0.02, 0.1, 0.04, 0, -0.16], [-0.2, 0.08, 0.04, 0, -0.18], [-0.3, 0.04, 0.03, 0, -0.16]]),
      ...both([block(METAL, [[0.05, 0.06, 0.035, 0.14, 0.14], [-0.08, 0.05, 0.04, 0.145, 0.155]], [0, 0, 0], [0, 0.25, 0]), block(RED, [[0.12, 0.05, 0.11, 0.25, 0.02], [0.03, 0.07, 0.15, 0.29, 0.02], [-0.1, 0.05, 0.13, 0.31, 0.02]]), block(METAL, [[0.08, 0.05, 0.05, 0.2, -0.13], [-0.08, 0.06, 0.05, 0.22, -0.14]])]),
    ],
    spine: [
      block(DARK, [[0.16, 0.18, 0.13], [0.0, 0.14, 0.11], [-0.1, 0.17, 0.12]]), box(METAL, 0.13, 0.065, 0.06, [0, 0.1, 0.12]), box(METAL, 0.115, 0.06, 0.06, [0, 0.03, 0.11]), box(DARK, 0.11, 0.05, 0.06, [0, -0.035, 0.11]),
      ...both([box(METAL, 0.09, 0.05, 0.05, [0.12, 0.085, 0.1], [0, 0.4, 0.3]), box(DARK, 0.09, 0.05, 0.05, [0.115, 0.015, 0.09], [0, 0.4, 0.2]), ...hose([[0.13, 0.12, 0.08], [0.2, 0.02, 0.07], [0.15, -0.08, 0.09]], 0.022)]),
    ],
    chest, neck: [rod(DARK, [0, -0.06, -0.01], [0, 0.12, 0], 0.085, 0.07), ...both(hose([[0.06, -0.05, 0.05], [0.075, 0.03, 0.06], [0.05, 0.1, 0.04]], 0.018))], head,
  }, {
    armU: [
      block(RED, [[0.13, 0.09, 0.1, 0.0, 0], [0.08, 0.155, 0.155, 0.04, 0], [-0.03, 0.165, 0.175, 0.06, 0], [-0.11, 0.11, 0.14, 0.09, 0]]), block(RED, [[-0.06, 0.04, 0.125, 0.17, 0], [-0.17, 0.028, 0.09, 0.18, 0]]), block(METAL, [[0.145, 0.05, 0.06, 0.02, 0], [0.09, 0.08, 0.085, 0.04, 0]]), ...joint([-0.05, -0.06, 0], 0.135, 0.12),
    ],
    arm: [rod(DARK, [0, 0.02, 0], [0, -0.36, 0], 0.085, 0.07), block(METAL, [[-0.11, 0.09, 0.1], [-0.19, 0.115, 0.125], [-0.29, 0.1, 0.11]]), block(DARK, [[-0.13, 0.04, 0.08, 0.1, 0], [-0.27, 0.035, 0.07, 0.11, 0]])],
    foreU: joint([0, 0, 0], 0.09, 0.2),
    fore: [
      rod(DARK, [0, -0.02, 0], [0, -0.32, 0], 0.075, 0.08), block(METAL, [[-0.05, 0.085, 0.09], [-0.11, 0.105, 0.11]]), block(RED, [[-0.1, 0.11, 0.12], [-0.16, 0.14, 0.15], [-0.23, 0.135, 0.145], [-0.26, 0.115, 0.125]]), block(METAL, [[-0.25, 0.12, 0.125], [-0.31, 0.118, 0.12], [-0.35, 0.095, 0.1]]),
      block(RED, [[-0.02, 0.025, 0.06, 0.145, 0], [-0.1, 0.035, 0.09, 0.165, 0], [-0.34, 0.03, 0.1, 0.155, 0], [-0.42, 0.018, 0.07, 0.135, 0]]), block(DARK, [[-0.06, 0.02, 0.05, 0.195, 0], [-0.2, 0.025, 0.06, 0.205, 0], [-0.25, 0.015, 0.045, 0.195, 0]]),
    ],
    hand: [...fist(1.28), block(RED, [[-0.03, 0.02, 0.09, 0.085, 0], [-0.14, 0.024, 0.105, 0.09, 0], [-0.24, 0.018, 0.085, 0.082, 0]]), box(RED, 0.05, 0.035, 0.2, [0.055, -0.25, 0])],
    leg: [
      rod(DARK, [0, 0, 0], [0, -0.43, 0], 0.115, 0.09), ...joint([0.0, 0, 0], 0.12, 0.24), block(RED, [[0.02, 0.08, 0.04, 0.02, 0.1], [-0.07, 0.135, 0.085, 0.03, 0.09], [-0.25, 0.13, 0.09, 0.03, 0.09], [-0.37, 0.07, 0.05, 0.01, 0.1]]),
      block(RED, [[-0.04, 0.03, 0.09, 0.14, 0.0], [-0.17, 0.045, 0.12, 0.155, 0.0], [-0.31, 0.03, 0.08, 0.14, 0.0]]), block(METAL, [[-0.14, 0.1, 0.05, 0, -0.08], [-0.26, 0.13, 0.08, 0, -0.08], [-0.38, 0.1, 0.06, 0, -0.07]]), block(METAL, [[-0.2, 0.03, 0.1, -0.12, 0], [-0.36, 0.035, 0.1, -0.11, 0]]),
    ],
    shin: [
      ...joint([0, 0, 0], 0.115, 0.27), block(METAL, [[0.17, 0.045, 0.035, 0, 0.155], [0.09, 0.095, 0.065, 0, 0.175], [-0.05, 0.095, 0.065, 0, 0.185], [-0.2, 0.05, 0.035, 0, 0.18]]), ...[-0.085, -0.125].map(y => box(HOT, 0.075, 0.017, 0.02, [0, y, 0.243], [0.1, 0, 0.12])),
      block(METAL, [[-0.06, 0.1, 0.1], [-0.2, 0.125, 0.135, 0, 0.02], [-0.34, 0.12, 0.14, 0, 0.03], [-0.43, 0.09, 0.1, 0, 0.01]]), block(DARK, [[-0.05, 0.11, 0.06, 0, -0.1], [-0.22, 0.12, 0.08, 0, -0.12], [-0.4, 0.08, 0.05, 0, -0.08]]),
      ...both([block(RED, [[0.03, 0.02, 0.05, 0.155, 0.0], [-0.06, 0.045, 0.12, 0.165, -0.01], [-0.2, 0.05, 0.145, 0.17, -0.01], [-0.3, 0.025, 0.08, 0.15, 0.0]]), block(RED, [[-0.28, 0.02, 0.05, 0.14, 0.03], [-0.42, 0.018, 0.035, 0.125, 0.04]])]), ...joint([0, -0.45, 0], 0.07, 0.24),
    ],
    foot: [
      block(DARK, [[-0.03, 0.09, 0.1], [-0.11, 0.13, 0.17, 0, 0.0], [-0.22, 0.15, 0.2, 0, -0.01]]), block(RED, [[0.08, 0.09, 0.045, 0, 0.1], [0.02, 0.15, 0.08, 0, 0.13], [-0.06, 0.155, 0.075, 0, 0.17], [-0.1, 0.12, 0.05, 0, 0.18]]), block(METAL, [[-0.05, 0.09, 0.06, 0, 0.22], [-0.13, 0.11, 0.08, 0, 0.23]]),
      ...both([block(METAL, [[0.04, 0.03, 0.06, 0.125, -0.03], [-0.08, 0.035, 0.08, 0.145, -0.02], [-0.13, 0.02, 0.05, 0.14, -0.02]]), block(DARK, [[-0.11, 0.06, 0.08, 0.1, -0.14], [-0.23, 0.075, 0.11, 0.11, -0.15]])]), block(RED, [[-0.06, 0.06, 0.03, 0, -0.17], [-0.15, 0.07, 0.04, 0, -0.2]]),
    ],
    toes: [
      block(DARK, [[0.05, 0.13, 0.1, 0, 0.06], [0.0, 0.16, 0.15, 0, 0.06], [-0.038, 0.165, 0.16, 0, 0.06]]), block(RED, [[0.09, 0.085, 0.06, 0, 0.04], [0.03, 0.115, 0.12, 0, 0.07], [0.0, 0.12, 0.135, 0, 0.075]]), ...both([block(METAL, [[0.07, 0.025, 0.08, 0.135, 0.03], [-0.03, 0.03, 0.12, 0.15, 0.04]])]),
    ],
  });
}

// ------------------------------------------------------------------ F11-800: flaco, con alas, turbinas y pinches
function f11(): RobotModel {
  // Un ala con su turbina y su lanzamisiles, armada de frente: X para afuera.
  const wing = [
    plate(DARK, [[0.05, 0.12], [0.3, 0.21], [0.62, 0.36], [0.86, 0.52], [0.79, 0.27], [0.7, 0.24], [0.45, -0.06], [0.36, 0.0], [0.33, -0.12], [0.5, -0.62], [0.3, -0.36], [0.08, -0.12]], 0, 0.03),
    plate(GREEN, [[0.06, 0.05], [0.36, 0.17], [0.6, 0.27], [0.66, 0.38], [0.87, 0.53], [0.72, 0.38], [0.66, 0.22], [0.36, 0.07], [0.1, -0.05]], 0, 0.056), plate(GREEN, [[0.27, -0.04], [0.37, -0.1], [0.57, -0.7], [0.42, -0.42], [0.22, -0.13]], 0, 0.056), plate(METAL, [[0.32, 0.215], [0.6, 0.335], [0.66, 0.4], [0.44, 0.31]], 0, 0.05, 0.008), plate(GREEN, [[0.42, -0.03], [0.46, -0.055], [0.72, 0.23], [0.69, 0.24]], 0, 0.045, 0.006),
    ...[0.034, -0.034].flatMap(z => [box(LIME, 0.24, 0.022, 0.014, [0.36, 0.118, z], [0, 0, 0.39], 0.1), box(LIME, 0.2, 0.022, 0.014, [0.36, -0.24, z], [0, 0, -1.2], 0.1)]),
  ];
  const engine = [
    rod(METAL, [0, 0, 0.1], [0, 0, 0.17], 0.15, 0.125, 28), rod(METAL, [0, 0, -0.06], [0, 0, 0.1], 0.155, 0.15, 28), rod(METAL, [0, 0, -0.06], [0, 0, -0.18], 0.155, 0.1, 28), rod(BLACK, [0, 0, 0.12], [0, 0, 0.174], 0.112, 0.112, 28), rod(LIME, [0, 0, 0.12], [0, 0, 0.18], 0.062, 0.056, 24), rod(BLACK, [0, 0, 0.12], [0, 0, 0.186], 0.04, 0.038, 20),
    ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return box(METAL, 0.008, 0.04, 0.02, [Math.sin(a) * 0.088, Math.cos(a) * 0.088, 0.172], [0, 0, -a]); }), rod(LIME, [0, 0, -0.17], [0, 0, -0.186], 0.08, 0.08, 24), box(DARK, 0.09, 0.1, 0.09, [0, 0.17, 0]), ...move(launcher(0.23, 0.2, 0.32, DARK), [0, 0.31, -0.08]),
    ...[-0.05, 0.05].map(x => block(DARK, [[-0.1, 0.035, 0.03, x, 0], [-0.32, 0.004, 0.004, x * 1.4, 0]])),
  ];
  const chest = [
    block(DARK, [[0.31, 0.13, 0.1], [0.24, 0.25, 0.13], [0.1, 0.24, 0.14], [-0.03, 0.13, 0.1]]), block(METAL, [[0.27, 0.045, 0.03, 0, 0.14], [0.2, 0.065, 0.06, 0, 0.17], [0.08, 0.06, 0.07, 0, 0.18], [0.02, 0.035, 0.03, 0, 0.15]]), block(METAL, [[0.01, 0.065, 0.04, 0, 0.12], [-0.09, 0.045, 0.035, 0, 0.11]]),
    block(DARK, [[0.3, 0.17, 0.06, 0, -0.16], [0.06, 0.19, 0.08, 0, -0.17], [-0.05, 0.1, 0.05, 0, -0.14]]), block(GREEN, [[0.36, 0.05, 0.05, 0, -0.18], [0.24, 0.075, 0.06, 0, -0.2], [0.04, 0.05, 0.04, 0, -0.22]]),
    ...both([
      block(GREEN, [[0.26, 0.08, 0.035, 0.12, 0.12], [0.2, 0.105, 0.06, 0.135, 0.145], [0.08, 0.1, 0.06, 0.135, 0.14], [0.02, 0.05, 0.035, 0.11, 0.13]]), block(METAL, [[0.25, 0.03, 0.07, 0.235, 0.08], [0.17, 0.045, 0.095, 0.25, 0.08], [0.05, 0.03, 0.07, 0.23, 0.08]]),
      box(BLACK, 0.125, 0.085, 0.02, [0.135, 0.135, 0.2], [0, 0.1, -0.12]), ...[0.02, -0.02].map(d => box(LIME, 0.095, 0.017, 0.022, [0.135, 0.135 + d, 0.207], [0, 0.1, -0.12])),
      block(METAL, [[0.32, 0.03, 0.06, 0.1, 0.05], [0.28, 0.045, 0.09, 0.16, 0.04], [0.22, 0.035, 0.07, 0.24, 0.04]]), ...hose([[0.11, 0.0, 0.1], [0.14, -0.07, 0.09], [0.09, -0.13, 0.08]], 0.018), block(METAL, [[0.04, 0.035, 0.08, 0.19, 0.03], [-0.04, 0.03, 0.06, 0.14, 0.04]]),
      rod(DARK, [0.12, 0.18, -0.18], [0.38, 0.23, -0.27], 0.05), ...move(engine, [0.46, 0.25, -0.31], [0, 0.12, 0]), ...move(wing.map(p => { p.geo.scale(0.88, 0.88, 1); return p; }), [0.55, 0.25, -0.3], [0, 0.3, 0]),
    ]),
  ];
  const horn = (a: V3, b: V3, c: V3, r: number) => [rod(METAL, a, b, r, r * 0.72, 7), rod(STEEL, b, c, r * 0.72, 0.002, 7)];
  const head = [
    block(GREEN, [[0.185, 0.03, 0.09, 0, -0.03], [0.15, 0.06, 0.13, 0, -0.01], [0.09, 0.075, 0.14, 0, 0.0], [0.05, 0.07, 0.12, 0, -0.01]]), block(METAL, [[0.2, 0.014, 0.1, 0, 0.0], [0.13, 0.02, 0.12, 0, 0.04], [0.07, 0.016, 0.05, 0, 0.125]]), block(DARK, [[0.06, 0.066, 0.1, 0, -0.02], [-0.04, 0.05, 0.07, 0, -0.03]]),
    block(METAL, [[0.075, 0.05, 0.03, 0, 0.13], [0.02, 0.045, 0.045, 0, 0.14], [-0.05, 0.022, 0.03, 0, 0.145], [-0.09, 0.006, 0.01, 0, 0.15]]), ...horn([0, 0.15, 0.04], [0, 0.25, -0.05], [0, 0.4, -0.22], 0.034),
    ...both([box(LIME, 0.055, 0.02, 0.018, [0.042, 0.082, 0.132], [0, 0.55, 0.42], 0.1), block(GREEN, [[0.125, 0.035, 0.03, 0.04, 0.115], [0.098, 0.03, 0.03, 0.045, 0.125]], [0, 0, 0], [0, 0.25, 0.1]), ...horn([0.05, 0.11, 0.0], [0.075, 0.19, -0.11], [0.12, 0.3, -0.3], 0.034), block(METAL, [[0.07, 0.02, 0.045, 0.062, 0.09], [-0.02, 0.018, 0.045, 0.05, 0.1], [-0.05, 0.01, 0.02, 0.035, 0.11]]),
      block(GREEN, [[0.12, 0.022, 0.03, 0.08, 0], [0.02, 0.026, 0.035, 0.082, 0], [-0.17, 0.004, 0.004, 0.115, 0]], [0, 0.02, 0.05], [1.45, 0, 0]), ...horn([0.07, 0.06, -0.06], [0.09, 0.09, -0.13], [0.11, 0.11, -0.23], 0.022)]),
  ];
  return assemble({
    pelvis: [
      block(DARK, [[0.08, 0.1, 0.08], [-0.03, 0.13, 0.1], [-0.13, 0.07, 0.08], [-0.17, 0.04, 0.05]]), block(METAL, [[0.06, 0.04, 0.03, 0, 0.09], [0.0, 0.055, 0.035, 0, 0.1], [-0.03, 0.05, 0.03, 0, 0.105]]), block(GREEN, [[-0.01, 0.06, 0.03, 0, 0.11], [-0.12, 0.05, 0.032, 0, 0.125], [-0.27, 0.008, 0.012, 0, 0.105]]), block(GREEN, [[0.01, 0.055, 0.03, 0, -0.1], [-0.12, 0.045, 0.03, 0, -0.12], [-0.25, 0.008, 0.012, 0, -0.11]]),
      ...both([block(GREEN, [[0.09, 0.04, 0.09, 0.15, 0.01], [0.04, 0.055, 0.12, 0.18, 0.01], [-0.03, 0.03, 0.1, 0.205, 0.01]]), block(METAL, [[0.05, 0.035, 0.025, 0.085, 0.085], [-0.03, 0.03, 0.025, 0.09, 0.095]])]),
    ],
    spine: [block(DARK, [[0.14, 0.11, 0.085], [0.03, 0.075, 0.07], [-0.08, 0.1, 0.08]]), ...[0.08, 0.025, -0.03].map((y, i) => box(METAL, 0.085 - i * 0.008, 0.046, 0.045, [0, y, 0.082 - i * 0.004])), ...both([...hose([[0.09, 0.12, 0.06], [0.1, 0.03, 0.05], [0.08, -0.07, 0.06]], 0.017), box(METAL, 0.06, 0.035, 0.04, [0.075, 0.075, 0.07], [0, 0.4, 0.3])])],
    chest, neck: [rod(DARK, [0, -0.06, 0], [0, 0.16, 0.03], 0.05, 0.045), ...both([...hose([[0.06, -0.05, 0.03], [0.05, 0.06, 0.05], [0.04, 0.15, 0.05]], 0.017), ...hose([[0.055, -0.05, -0.03], [0.05, 0.06, -0.01], [0.045, 0.15, 0.0]], 0.017)])], head,
  }, {
    armU: [
      block(GREEN, [[0.12, 0.06, 0.08], [0.07, 0.115, 0.125, 0.03, 0], [-0.02, 0.12, 0.14, 0.05, 0], [-0.08, 0.07, 0.11, 0.08, 0]]), block(GREEN, [[-0.04, 0.02, 0.09, 0.14, 0], [-0.12, 0.018, 0.06, 0.15, 0], [-0.21, 0.004, 0.01, 0.165, 0]]), ...spike([0.05, 0.1, 0.055], [0.1, 0.28, 0.08], 0.034), ...spike([0.12, 0.05, -0.02], [0.27, 0.17, -0.02], 0.034), ...joint([-0.04, -0.04, 0], 0.085, 0.09),
    ],
    arm: [rod(DARK, [0, 0, 0], [0, -0.33, 0], 0.05, 0.042), block(METAL, [[-0.09, 0.055, 0.06], [-0.15, 0.075, 0.08], [-0.24, 0.06, 0.065]]), ...both([rod(METAL, [0.035, -0.22, 0.02], [0.03, -0.31, 0.015], 0.014)])],
    foreU: joint([0, 0, 0], 0.055, 0.13),
    fore: [
      rod(DARK, [0, 0, 0], [0, -0.3, 0], 0.045, 0.05), block(METAL, [[-0.04, 0.05, 0.055], [-0.12, 0.065, 0.07], [-0.2, 0.06, 0.065]]), block(METAL, [[-0.22, 0.07, 0.075], [-0.27, 0.085, 0.09], [-0.31, 0.07, 0.075]]),
      block(GREEN, [[-0.02, 0.01, 0.03, 0.06, 0], [-0.08, 0.024, 0.06, 0.08, 0], [-0.22, 0.026, 0.07, 0.085, 0], [-0.28, 0.015, 0.05, 0.09, 0]]), block(GREEN, [[0.06, 0.004, 0.006, 0.02, -0.12], [-0.06, 0.03, 0.02, 0.01, -0.075], [-0.2, 0.035, 0.02, 0.01, -0.075]]), ...spike([0.1, -0.14, 0], [0.24, -0.08, 0], 0.03),
    ],
    hand: [...fist(1.08), block(GREEN, [[-0.01, 0.02, 0.07, 0.07, 0], [-0.1, 0.026, 0.09, 0.075, 0], [-0.19, 0.02, 0.075, 0.068, 0]]), ...spike([0.09, -0.04, 0.03], [0.23, -0.05, 0.05], 0.028), ...spike([0.09, -0.12, -0.02], [0.24, -0.17, -0.03], 0.028), ...spike([0.06, -0.19, 0.02], [0.14, -0.33, 0.03], 0.028)],
    leg: [
      rod(DARK, [0, 0, 0], [0, -0.45, 0], 0.06, 0.05), ...joint([0, 0, 0], 0.075, 0.15), ...both(hose([[0.055, -0.02, 0.02], [0.065, -0.2, 0.03], [0.045, -0.42, 0.02]], 0.02)), block(GREEN, [[0.05, 0.012, 0.012, 0.01, 0.085], [-0.06, 0.06, 0.035, 0.02, 0.085], [-0.2, 0.078, 0.045, 0.02, 0.085], [-0.31, 0.03, 0.02, 0.01, 0.09]]),
      block(METAL, [[0.0, 0.012, 0.03, 0.085, 0.0], [-0.12, 0.03, 0.08, 0.1, 0.0], [-0.28, 0.03, 0.08, 0.095, 0.0], [-0.38, 0.01, 0.03, 0.07, 0.0]]), block(METAL, [[-0.1, 0.05, 0.02, 0, -0.065], [-0.24, 0.075, 0.045, 0, -0.07], [-0.37, 0.045, 0.03, 0, -0.06]]), block(METAL, [[-0.12, 0.012, 0.05, -0.08, 0], [-0.32, 0.016, 0.06, -0.075, 0]]),
    ],
    shin: [
      ...joint([0, 0, 0], 0.068, 0.16), block(METAL, [[0.07, 0.03, 0.02, 0, 0.09], [0.02, 0.06, 0.045, 0, 0.1], [-0.09, 0.05, 0.035, 0, 0.1], [-0.14, 0.015, 0.012, 0, 0.09]]), rod(STEEL, [0, 0.05, 0.11], [0, 0.27, 0.17], 0.042, 0.002, 8), rod(DARK, [0, 0, 0], [0, -0.45, 0], 0.05, 0.045), ...both(hose([[0.05, -0.1, -0.02], [0.055, -0.25, -0.02], [0.04, -0.42, -0.01]], 0.017)),
      block(GREEN, [[-0.1, 0.05, 0.02, 0, 0.085], [-0.16, 0.062, 0.03, 0, 0.082], [-0.27, 0.02, 0.015, 0, 0.075]]), block(METAL, [[-0.2, 0.03, 0.02, 0, 0.06], [-0.33, 0.04, 0.025, 0, 0.055], [-0.43, 0.055, 0.03, 0, 0.06]]),
      ...both([block(GREEN, [[0.0, 0.01, 0.03, 0.09, -0.01], [-0.07, 0.024, 0.065, 0.1, -0.02], [-0.18, 0.022, 0.05, 0.09, -0.025], [-0.32, 0.003, 0.006, 0.08, -0.03]]), ...spike([0.095, -0.03, 0.03], [0.17, 0.08, 0.05], 0.022)]), block(METAL, [[-0.04, 0.05, 0.02, 0, -0.07], [-0.16, 0.06, 0.035, 0, -0.08], [-0.33, 0.01, 0.008, 0, -0.07]]),
    ],
    foot: [
      ...joint([0, 0, 0], 0.06, 0.17), block(DARK, [[0.0, 0.055, 0.06], [-0.07, 0.075, 0.1, 0, 0.02], [-0.13, 0.08, 0.11, 0, 0.02]]), block(GREEN, [[0.09, 0.05, 0.02, 0, 0.07], [0.04, 0.085, 0.045, 0, 0.09], [-0.03, 0.08, 0.04, 0, 0.12]]), ...both([block(METAL, [[0.09, 0.014, 0.05, 0.085, -0.03], [0.0, 0.022, 0.07, 0.095, -0.02], [-0.06, 0.012, 0.035, 0.09, 0.0]]), block(METAL, [[-0.05, 0.03, 0.04, 0.05, -0.1], [-0.16, 0.042, 0.075, 0.06, -0.13]])]),
    ],
    toes: [block(DARK, [[0.05, 0.075, 0.05, 0, 0.0], [-0.03, 0.09, 0.07, 0, 0.0]]), ...[-1, 0, 1].flatMap(i => [block(METAL, [[0.065, 0.026, 0.05, i * 0.062, 0.0], [0.0, 0.034, 0.075, i * 0.068, 0.03], [-0.033, 0.036, 0.085, i * 0.07, 0.035]]), block(METAL, [[0.03, 0.02, 0.03, i * 0.078, 0.12], [-0.033, 0.032, 0.07, i * 0.082, 0.13]])])],
  });
}
export const robotModel = (id: 'red' | 'f11'): RobotModel => (id === 'red' ? red() : f11());
