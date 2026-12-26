// Land of Fighters: de acá salen los dibujos 2D del Modelo. El cuerpo se arma músculo por músculo con formas que se funden
// entre sí, y `dibujar.ts` lo retrata parte por parte, con tinta y pocas sombras. El juego usa solo los dibujos (el .webp):
// esto se corre una vez, cuando se quiere cambiar el cuerpo. Medidas en metros, en la postura de reposo de `REST`.
import { BufferAttribute, BufferGeometry, Quaternion, Vector3 } from 'three';
import { REST } from '../../src/features/games/landFightersRig';

type P = readonly [number, number, number];
type Part = 0 | 1 | 2; // tronco, brazo, pierna
type Form = { f: (x: number, y: number, z: number) => number; c: P; r: number }; // la distancia y la esfera que la contiene
type Shape = Form & { part: Part; k: number; cut?: boolean };
const hyp = Math.hypot;
const ball = (c: P, r: P): Form => ({ c, r: Math.max(...r), f: (x, y, z) => { // elipsoide
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = hyp(a, b, d), k1 = hyp(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
} });
const cone = (a: P, b: P, r1: number, r2: number): Form => { // cápsula con un radio en cada punta
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: Math.sqrt(l2) / 2 + Math.max(r1, r2), f: (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], w = px * bx + py * by + pz * bz, q = w - l2;
    const cx = px * l2 - bx * w, cy = py * l2 - by * w, cz = pz * l2 - bz * w, x2 = cx * cx + cy * cy + cz * cz, y2 = w * w * l2, z2 = q * q * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(q) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(w) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + w * rr) * il2 - r1;
  } };
};
// Puntos a lo largo de un hueso: `t` de 0 a 1, corrido hacia adelante y hacia afuera.
const along = (a: Vector3, b: Vector3, t: number, front = 0, side = 0): P => {
  const d = b.clone().sub(a).normalize(), f = new Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), s = new Vector3().crossVectors(d, f).multiplyScalar(-1);
  const p = a.clone().lerp(b, t).addScaledVector(f, front).addScaledVector(s, side); return [p.x, p.y, p.z];
};
const R = REST, arr = (v: Vector3): P => [v.x, v.y, v.z];

const SHAPES: Shape[] = [];
const T = (k: number, form: Form, cut = false) => SHAPES.push({ part: 0, k, cut, ...form });
const A = (k: number, form: Form, cut = false) => SHAPES.push({ part: 1, k, cut, ...form });
const L = (k: number, form: Form, cut = false) => SHAPES.push({ part: 2, k, cut, ...form });
// --- Tronco
T(0, ball([0, 0.965, 0], [0.142, 0.1, 0.098]));
T(0.05, ball([0, 1.09, 0.004], [0.126, 0.14, 0.088]));
T(0.05, ball([0, 1.285, -0.008], [0.156, 0.19, 0.114]));
T(0.03, ball([0.112, 1.262, -0.042], [0.066, 0.15, 0.064])); // dorsal
T(0.035, cone([0.03, 1.522, -0.042], [0.16, 1.452, -0.026], 0.042, 0.04)); // trapecio
T(0.03, ball([0.07, 1.4, -0.075], [0.075, 0.09, 0.04])); // omóplato
T(0.016, ball([0.072, 1.345, 0.07], [0.082, 0.062, 0.04])); // pectoral
T(0.02, cone([0.02, 1.455, 0.045], [0.16, 1.462, 0.012], 0.011, 0.012)); // clavícula
for (const [y, r] of [[1.222, 0.03], [1.16, 0.031], [1.098, 0.032]] as const) T(0.012, ball([0.033, y, 0.078], [0.032, r, 0.021])); // abdominales
T(0.02, ball([0.028, 1.02, 0.07], [0.04, 0.06, 0.026]));
T(0.025, ball([0.1, 1.075, 0.03], [0.036, 0.075, 0.05])); // oblicuo
T(0.03, ball([0.038, 1.1, -0.066], [0.03, 0.15, 0.026])); // lumbares
T(0.03, ball([0.07, 0.925, -0.062], [0.076, 0.085, 0.066])); // glúteo
T(0.012, cone([0, 1.42, -0.135], [0, 1.02, -0.112], 0.012, 0.012), true); // surco de la espalda
T(0.03, cone([0, 1.44, -0.034], [0, 1.6, -0.012], 0.06, 0.054)); // cuello
T(0.018, cone([0.062, 1.6, -0.02], [0.016, 1.468, 0.034], 0.013, 0.01)); // músculo del cuello
// --- Cabeza
T(0.022, ball([0, 1.708, -0.014], [0.0755, 0.092, 0.096]));
T(0.03, ball([0, 1.645, 0.026], [0.059, 0.078, 0.06]));
T(0.025, cone([0.05, 1.628, -0.002], [0.014, 1.588, 0.062], 0.017, 0.018)); // mandíbula
T(0.016, ball([0, 1.587, 0.07], [0.021, 0.016, 0.017]));
T(0.02, ball([0.043, 1.655, 0.058], [0.02, 0.016, 0.02])); // pómulo
T(0.014, cone([0, 1.704, 0.08], [0.044, 1.702, 0.062], 0.009, 0.008)); // ceja
T(0.014, ball([0.031, 1.682, 0.09], [0.017, 0.01, 0.014]), true); // cuenca del ojo
T(0.004, ball([0.031, 1.682, 0.0655], [0.0145, 0.0095, 0.0125])); // ojo
T(0.01, cone([0, 1.692, 0.082], [0, 1.655, 0.1], 0.0075, 0.0105)); // nariz
T(0.008, ball([0.0095, 1.651, 0.09], [0.008, 0.007, 0.01]));
T(0.007, cone([0, 1.627, 0.0805], [0.021, 1.625, 0.0715], 0.0055, 0.003)); // labios
T(0.006, cone([0, 1.617, 0.079], [0.017, 1.6185, 0.071], 0.006, 0.003));
T(0.008, ball([0.078, 1.672, -0.012], [0.008, 0.03, 0.018])); // oreja
T(0.005, ball([0.086, 1.674, -0.007], [0.005, 0.017, 0.009]), true);
// --- Brazo
A(0, cone(arr(R.shoulder), arr(R.elbow), 0.046, 0.036));
A(0.03, cone(along(R.shoulder, R.elbow, 0.06, 0, 0.01), along(R.shoulder, R.elbow, 0.45, 0, 0.01), 0.057, 0.034)); // deltoides
A(0.018, cone(along(R.shoulder, R.elbow, 0.4, 0.02), along(R.shoulder, R.elbow, 0.78, 0.014), 0.035, 0.028)); // bíceps
A(0.02, cone(along(R.shoulder, R.elbow, 0.28, -0.022), along(R.shoulder, R.elbow, 0.7, -0.018), 0.038, 0.028)); // tríceps
A(0.02, cone(arr(R.elbow), arr(R.wrist), 0.036, 0.0255));
A(0.015, ball(along(R.elbow, R.wrist, 0.0, -0.022), [0.018, 0.018, 0.018])); // codo
A(0.025, cone(along(R.elbow, R.wrist, 0.12, 0.012, 0.008), along(R.elbow, R.wrist, 0.6, 0.003), 0.037, 0.024));
// --- El puño: palma, cuatro dedos cerrados y el pulgar por encima
{
  const a = R.wrist.clone().sub(R.elbow).normalize(), w = new Vector3(0, 0, 1).addScaledVector(a, -a.z).normalize(), n = new Vector3().crossVectors(a, w); // n: hacia la palma
  if (n.x > 0) n.multiplyScalar(-1);
  const h = (x: number, y: number, z: number): P => { const q = R.wrist.clone().addScaledVector(a, x).addScaledVector(w, y).addScaledVector(n, z); return [q.x, q.y, q.z]; };
  A(0.015, cone(h(-0.02, 0, 0), h(0.03, 0.002, 0.004), 0.026, 0.027));
  A(0.012, cone(h(0.035, -0.022, 0.004), h(0.04, 0.026, 0.004), 0.023, 0.025));
  A(0.012, cone(h(0.07, -0.026, -0.004), h(0.076, 0.026, -0.006), 0.016, 0.018));
  for (const [y, r, l] of [[0.03, 0.0112, 0.084], [0.0095, 0.0116, 0.087], [-0.011, 0.0112, 0.084], [-0.03, 0.01, 0.077]] as const) {
    A(0.004, cone(h(l, y, -0.008), h(l + 0.007, y, 0.03), r, r * 0.96)); // del nudillo hacia abajo
    A(0.004, cone(h(l + 0.007, y, 0.03), h(l - 0.028, y, 0.036), r * 0.96, r * 0.9)); // vuelve hacia la palma
  }
  A(0.008, cone(h(0.02, 0.03, 0.012), h(0.052, 0.04, 0.032), 0.0145, 0.0125));
  A(0.004, cone(h(0.052, 0.04, 0.032), h(0.07, 0.006, 0.05), 0.0125, 0.0105));
}
// --- Pierna
L(0, cone([0.094, 0.9, 0], arr(R.knee), 0.083, 0.047));
L(0.03, ball([0.112, 0.735, 0.034], [0.062, 0.17, 0.052])); // cuádriceps
L(0.02, ball([0.082, 0.585, 0.03], [0.03, 0.06, 0.032]));
L(0.02, ball([0.142, 0.61, 0.024], [0.026, 0.075, 0.032]));
L(0.03, ball([0.1, 0.71, -0.036], [0.056, 0.17, 0.046])); // isquiotibiales
L(0.03, ball([0.062, 0.82, 0], [0.036, 0.1, 0.055])); // aductor
L(0.014, ball([0.113, 0.508, 0.044], [0.027, 0.032, 0.02])); // rótula
L(0.025, cone(arr(R.knee), arr(R.ankle), 0.046, 0.029));
L(0.035, cone([0.124, 0.37, -0.034], [0.122, 0.2, -0.03], 0.039, 0.022)); // gemelos
L(0.03, cone([0.104, 0.355, -0.034], [0.114, 0.2, -0.032], 0.037, 0.022));
L(0.02, cone([0.116, 0.2, -0.05], [0.12, 0.075, -0.056], 0.014, 0.013)); // tendón de Aquiles
L(0.012, ball([0.15, 0.09, -0.02], [0.011, 0.015, 0.014]));
L(0.012, ball([0.089, 0.1, -0.012], [0.011, 0.015, 0.014]));
L(0.025, cone([0.12, 0.036, -0.054], [0.128, 0.03, 0.02], 0.034, 0.027));
L(0.03, cone([0.12, 0.088, -0.008], [0.128, 0.034, 0.105], 0.034, 0.022));
L(0.02, cone([0.108, 0.024, 0.1], [0.16, 0.021, 0.085], 0.024, 0.02));
for (const [x, z, r, x0] of [[0.104, 0.172, 0.0145, 0.106], [0.126, 0.172, 0.0105, 0.124], [0.142, 0.163, 0.01, 0.138], [0.156, 0.151, 0.0095, 0.15], [0.169, 0.136, 0.009, 0.161]] as const) L(0.005, cone([x0, 0.021, 0.105], [x, 0.013, z], r * 1.15, r)); // dedos

const blend = (a: number, b: number, k: number) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k * 2 - Math.abs(a - b), 0) / (k * 2); return Math.min(a, b) - h * h * k / 2; };
const carve = (a: number, b: number, k: number) => -blend(-a, b, k);
const D = [0, 0, 0]; // la distancia a cada parte (tronco, brazo, pierna)
export function field(x: number, y: number, z: number): number {
  x = Math.abs(x); D[0] = D[1] = D[2] = 9;
  for (const s of SHAPES) {
    // (si está tan lejos que no puede cambiar nada, no se calcula)
    const now = D[s.part], lim = (s.cut ? -now : now) + 2 * s.k + s.r, qx = x - s.c[0], qy = y - s.c[1], qz = z - s.c[2]; if (now < 9 && (lim <= 0 || qx * qx + qy * qy + qz * qz > lim * lim)) continue;
    const d = s.f(x, y, z); D[s.part] = s.cut ? carve(D[s.part], d, s.k) : blend(D[s.part], d, s.k);
  }
  D[2] = Math.max(D[2], -y);
  return blend(blend(D[0], D[1], 0.022), D[2], 0.028);
}

// ------------------------------------------------------------------ De las formas a la malla (surface nets)
const BOX = { x: 0.64, y0: -0.024, y1: 1.824, z0: -0.17, z1: 0.23 };
function mesh(h: number, field: (x: number, y: number, z: number) => number, twin = true) {
  const nx = Math.ceil(BOX.x / h), W = nx * 2 + 1, H = Math.ceil((BOX.y1 - BOX.y0) / h) + 1, Z = Math.ceil((BOX.z1 - BOX.z0) / h) + 1;
  const val = new Float32Array(W * H * Z).fill(1), id = (i: number, j: number, k: number) => i + W * (j + H * k), S = 8, half = S * h * 0.9;
  for (let k0 = 0; k0 < Z; k0 += S) for (let j0 = 0; j0 < H; j0 += S) for (let i0 = 0; i0 <= nx; i0 += S) { // de a bloques: los que quedan lejos de la piel no se calculan
    const c = field((i0 + S / 2) * h, BOX.y0 + (j0 + S / 2) * h, BOX.z0 + (k0 + S / 2) * h), far = Math.abs(c) > half * 1.7;
    for (let k = k0; k < Math.min(Z, k0 + S); k++) for (let j = j0; j < Math.min(H, j0 + S); j++) for (let i = i0; i <= Math.min(nx, i0 + S - 1); i++) {
      const v = far ? c : field(i * h, BOX.y0 + j * h, BOX.z0 + k * h); val[id(nx + i, j, k)] = v; if (twin) val[id(nx - i, j, k)] = v;
    }
  }
  const at = new Int32Array(W * H * Z).fill(-1), pos: number[] = [], index: number[] = [], e = [1, W, W * H];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const o = id(i, j, k); let n = 0, x = 0, y = 0, z = 0, neg = 0;
    for (let c = 0; c < 8; c++) if (val[o + (c & 1) + (c & 2 ? W : 0) + (c & 4 ? W * H : 0)] < 0) neg++;
    if (!neg || neg === 8) continue;
    for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
      if (c & (1 << ax)) continue;
      const p = o + (c & 1) + (c & 2 ? W : 0) + (c & 4 ? W * H : 0), a = val[p], b = val[p + e[ax]]; if ((a < 0) === (b < 0)) continue;
      const t = a / (a - b); n++; x += (c & 1) + (ax === 0 ? t : 0); y += ((c >> 1) & 1) + (ax === 1 ? t : 0); z += ((c >> 2) & 1) + (ax === 2 ? t : 0);
    }
    at[o] = pos.length / 3; pos.push((i - nx + x / n) * h, BOX.y0 + (j + y / n) * h, BOX.z0 + (k + z / n) * h);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const o = id(i, j, k), a = val[o] < 0;
    for (let ax = 0; ax < 3; ax++) {
      if (a === val[o + e[ax]] < 0) continue;
      const u = e[(ax + 1) % 3], v = e[(ax + 2) % 3], q = [at[o - u - v], at[o - v], at[o], at[o - u]]; if (q.some(n => n < 0)) continue;
      if (!a) q.reverse(); index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  return { pos, index };
}
const G = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
function gradient(field: (x: number, y: number, z: number) => number, x: number, y: number, z: number, e: number): P {
  let gx = 0, gy = 0, gz = 0; for (const [a, b, c] of G) { const d = field(x + a * e, y + b * e, z + c * e); gx += a * d; gy += b * d; gz += c * d; }
  const l = hyp(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
}

// ------------------------------------------------------------------ Las partes sueltas
const ss = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const bend = (p: Vector3, a: Vector3, j: Vector3, b: Vector3) => p.clone().sub(j).dot(j.clone().sub(a).normalize().add(b.clone().sub(j).normalize()).normalize()); // de qué lado de la articulación está
// El giro que endereza el antebrazo o la canilla, y cómo queda un punto (o una dirección) de ahí para abajo.
export function straight(part: 1 | 2) {
  const [a, j, b] = part === 1 ? [R.shoulder, R.elbow, R.wrist] : [R.hip, R.knee, R.ankle], q = new Quaternion().setFromUnitVectors(b.clone().sub(j).normalize(), j.clone().sub(a).normalize());
  return { point: (p: Vector3) => p.clone().sub(j).applyQuaternion(q).add(j), dir: (v: Vector3) => v.clone().applyQuaternion(q) };
}
// Una parte suelta (0 tronco y cabeza, 1 brazo, 2 pierna), con el brazo y la pierna izquierdos estirados derechos.
export function partGeometry(part: Part, h = 0.004): BufferGeometry {
  const f = (x: number, y: number, z: number) => { field(x, y, z); return D[part]; };
  const { pos, index } = mesh(h, f, part === 0), n = pos.length / 3, xyz = new Float32Array(pos), nor = new Float32Array(n * 3), rest = new Float32Array(n * 3);
  const [a, j, b] = part === 1 ? [R.shoulder, R.elbow, R.wrist] : [R.hip, R.knee, R.ankle];
  const q = new Quaternion().setFromUnitVectors(b.clone().sub(j).normalize(), j.clone().sub(a).normalize()), p = new Vector3(), g = new Vector3();
  for (let i = 0; i < n; i++) {
    let [x, y, z] = [xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]];
    const d = Math.max(-h, Math.min(h, f(x, y, z))), u = gradient(f, x, y, z, h * 0.4); x -= u[0] * d; y -= u[1] * d; z -= u[2] * d;
    rest.set([x, y, z], i * 3); p.set(x, y, z); g.set(...gradient(f, x, y, z, h * 0.5));
    if (part) { const w = ss(-0.035, 0.035, bend(p, a, j, b)); if (w > 0) { p.lerp(p.clone().sub(j).applyQuaternion(q).add(j), w); g.lerp(g.clone().applyQuaternion(q), w).normalize(); } }
    xyz.set([p.x, p.y, p.z], i * 3); nor.set([g.x, g.y, g.z], i * 3);
  }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(xyz, 3)); geo.setAttribute('normal', new BufferAttribute(nor, 3)); geo.setAttribute('rest', new BufferAttribute(rest, 3)); geo.setIndex(index);
  return geo;
}
