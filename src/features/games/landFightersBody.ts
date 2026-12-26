// Land of Fighters: el cuerpo del luchador. No es un archivo 3D: se modela acá, músculo por músculo, con formas que se
// funden entre sí (campos de distancia), se convierte en una sola malla y a cada punto se le dice qué huesos lo mueven.
// Todo en metros, en la postura de reposo de `REST` (brazos a 45°). Se modela la mitad izquierda; la otra es el espejo.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { BONES, REST, type BoneName } from './landFightersRig';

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
function mesh(h: number) {
  const nx = Math.ceil(BOX.x / h), W = nx * 2 + 1, H = Math.ceil((BOX.y1 - BOX.y0) / h) + 1, Z = Math.ceil((BOX.z1 - BOX.z0) / h) + 1;
  const val = new Float32Array(W * H * Z).fill(1), id = (i: number, j: number, k: number) => i + W * (j + H * k), S = 8, half = S * h * 0.9;
  for (let k0 = 0; k0 < Z; k0 += S) for (let j0 = 0; j0 < H; j0 += S) for (let i0 = 0; i0 <= nx; i0 += S) { // de a bloques: los que quedan lejos de la piel no se calculan
    const c = field((i0 + S / 2) * h, BOX.y0 + (j0 + S / 2) * h, BOX.z0 + (k0 + S / 2) * h), far = Math.abs(c) > half * 1.7;
    for (let k = k0; k < Math.min(Z, k0 + S); k++) for (let j = j0; j < Math.min(H, j0 + S); j++) for (let i = i0; i <= Math.min(nx, i0 + S - 1); i++) {
      const v = far ? c : field(i * h, BOX.y0 + j * h, BOX.z0 + k * h); val[id(nx + i, j, k)] = v; val[id(nx - i, j, k)] = v;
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
  const twin = new Int32Array(pos.length / 3); // el punto espejado de cada uno: se calcula una sola mitad
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < H - 1; j++) for (let i = 0; i < nx; i++) { const a = at[id(i, j, k)], b = at[id(W - 2 - i, j, k)]; if (a >= 0) { twin[a] = b; twin[b] = b; } }
  return { pos, index, twin };
}
const G = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
function gradient(x: number, y: number, z: number, e: number): P {
  let gx = 0, gy = 0, gz = 0; for (const [a, b, c] of G) { const d = field(x + a * e, y + b * e, z + c * e); gx += a * d; gy += b * d; gz += c * d; }
  const l = hyp(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
}

// ------------------------------------------------------------------ Qué huesos mueven cada punto
const ss = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const INDEX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
const proj = (p: Vector3, a: Vector3, b: Vector3) => p.clone().sub(a).dot(b.clone().sub(a)) / a.distanceToSquared(b);
const bend = (p: Vector3, a: Vector3, j: Vector3, b: Vector3) => p.clone().sub(j).dot(j.clone().sub(a).normalize().add(b.clone().sub(j).normalize()).normalize()); // de qué lado de la articulación está
export function weights(x: number, y: number, z: number): [number, number][] {
  field(x, y, z); const s = x < 0 ? 'R' : 'L', p = new Vector3(Math.abs(x), y, z), w = new Map<BoneName, number>(), add = (b: BoneName, v: number) => { if (v > 0.001) w.set(b, (w.get(b) ?? 0) + v); };
  const arm = ss(-0.03, 0.034, D[0] - D[1]) * ss(0.1, 0.16, p.x);
  const leg = (1 - arm) * ss(-0.075, 0.07, (p.x - R.hip.x) * 0.38 - (y - R.hip.y + 0.012) * 0.925) * ss(-0.002, 0.03, p.x);
  if (arm > 0) {
    const e = ss(-0.032, 0.032, bend(p, R.shoulder, R.elbow, R.wrist)), h = ss(-0.022, 0.018, bend(p, R.elbow, R.wrist, R.knuckle)), up = arm * (1 - e), lo = arm * e * (1 - h);
    const tw = ss(0.1, 0.75, proj(p, R.shoulder, R.elbow)), t2 = ss(0.05, 0.95, proj(p, R.elbow, R.wrist));
    add(`armU${s}`, up * (1 - tw)); add(`arm${s}`, up * tw); add(`hand${s}`, arm * e * h);
    add(`foreU${s}`, lo * Math.max(0, 1 - t2 * 2)); add(`fore${s}`, lo * (1 - Math.abs(t2 * 2 - 1))); add(`hand${s}`, lo * Math.max(0, t2 * 2 - 1));
  }
  if (leg > 0) {
    const k = ss(-0.045, 0.045, bend(p, R.hip, R.knee, R.ankle)), f = ss(-0.028, 0.03, (R.ankle.y + 0.012 - y) * 0.86 + (z - R.ankle.z - 0.02) * 0.5), t = ss(-0.014, 0.014, z - R.ball.z + (y - 0.02) * 0.4), tw = ss(0.05, 0.8, proj(p, R.hip, R.knee));
    add(`legU${s}`, leg * (1 - k) * (1 - tw)); add(`leg${s}`, leg * (1 - k) * tw); add(`shin${s}`, leg * k * (1 - f)); add(`foot${s}`, leg * k * f * (1 - t)); add(`toes${s}`, leg * k * f * t);
  }
  const rest = 1 - arm - leg;
  if (rest > 0) {
    const a = ss(1.0, 1.11, y), b = ss(1.13, 1.28, y), n = ss(1.45, 1.535, y - z * 0.35), hd = ss(1.572, 1.618, y + z * 0.6);
    add('pelvis', rest * (1 - a)); add('spine', rest * a * (1 - b)); add('chest', rest * a * b * (1 - n)); add('neck', rest * n * (1 - hd)); add('head', rest * n * hd);
  }
  const top = [...w].sort((q, r) => r[1] - q[1]).slice(0, 4), sum = top.reduce((q, r) => q + r[1], 0) || 1;
  return top.map(([b, v]) => [INDEX[b], v / sum]);
}

// `h`: el tamaño de cada cuadradito de la malla (más chico = más detalle).
export function bodyGeometry(h = 0.0072): BufferGeometry {
  const { pos, index, twin } = mesh(h), n = pos.length / 3, nor = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), xyz = new Float32Array(pos);
  for (let i = 0; i < n; i++) {
    if (twin[i] !== i) continue;
    let x = xyz[i * 3], y = xyz[i * 3 + 1], z = xyz[i * 3 + 2];
    { const g = gradient(x, y, z, h * 0.3), d = Math.max(-h, Math.min(h, field(x, y, z))); x -= g[0] * d * 0.9; y -= g[1] * d * 0.9; z -= g[2] * d * 0.9; } // se apoya justo sobre la piel
    xyz.set([x, y, z], i * 3); nor.set(gradient(x, y, z, h * 0.35), i * 3);
    weights(x, y, z).forEach(([b, v], c) => { si[i * 4 + c] = b; sw[i * 4 + c] = v; });
  }
  const other = BONES.map(b => INDEX[(/L$/.test(b) ? `${b.slice(0, -1)}R` : b) as BoneName]);
  for (let i = 0; i < n; i++) {
    const t = twin[i]; if (t === i) continue;
    for (let c = 0; c < 3; c++) { const g = c ? 1 : -1; xyz[i * 3 + c] = g * xyz[t * 3 + c]; nor[i * 3 + c] = g * nor[t * 3 + c]; }
    for (let c = 0; c < 4; c++) { si[i * 4 + c] = other[si[t * 4 + c]]; sw[i * 4 + c] = sw[t * 4 + c]; }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(xyz, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4)); g.setIndex(index);
  return g;
}
