// Land of Fighters: la física de las cajas del entrenamiento. Cuerpos rígidos en 2D: gravedad, peso, inercia al girar, choques
// entre caras y esquinas, fricción y un poco de rebote. Resuelve los contactos por impulsos sucesivos, recordando los del paso
// anterior (por eso las pilas quedan quietas y no tiemblan). Medidas en metros, kilos relativos y segundos.
export const G = 12;
export interface Solid {
  n: number; x: number; y: number; a: number; vx: number; vy: number; w: number; // el centro, el ángulo y sus velocidades
  ix: number; iy: number; ii: number; // 1 / masa (a lo ancho y a lo alto) y 1 / inercia; 0 = no se mueve
  pts: [number, number][]; // el contorno, alrededor del centro y en sentido antihorario
  r: number; mu: number; bounce: number; world: [number, number][];
}
interface Hit { a: Solid; b: Solid; id: number; nx: number; ny: number; depth: number; ax: number; ay: number; bx: number; by: number; kn: number; kt: number; pn: number; pt: number; bias: number; push: number; mu: number }
export interface World { solids: Solid[]; old: Map<number, { pn: number; pt: number }> }
export const newWorld = (): World => ({ solids: [], old: new Map() });

export function solid(n: number, pts: [number, number][], x: number, y: number, mass = 0, more: Partial<Solid> = {}): Solid {
  const r = Math.max(...pts.map(([px, py]) => Math.hypot(px, py))); let area = 0, spin = 0;
  pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length], c = x1 * y2 - x2 * y1; area += c / 2; spin += c * (x1 * x1 + x1 * x2 + x2 * x2 + y1 * y1 + y1 * y2 + y2 * y2) / 12; });
  const im = mass ? 1 / mass : 0; return { n, x, y, a: 0, vx: 0, vy: 0, w: 0, ix: im, iy: im, ii: mass ? 1 / (mass * spin / area) : 0, pts, r, mu: 0.55, bounce: 0.22, world: [], ...more };
}
export const square = (n: number, side: number, x: number, y: number, mass = side * side) => { const h = side / 2; return solid(n, [[-h, -h], [h, -h], [h, h], [-h, h]], x, y, mass); };
export function place(s: Solid) { const c = Math.cos(s.a), q = Math.sin(s.a); s.world = s.pts.map(([x, y]) => [s.x + c * x - q * y, s.y + q * x + c * y]); }

// La cara de `a` que más separada está de `b` (si da positivo, no se tocan).
function widest(a: Solid, b: Solid): [number, number] {
  let best = -Infinity, at = 0; const n = a.world.length;
  for (let i = 0; i < n; i++) {
    const p = a.world[i], q = a.world[(i + 1) % n], ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey), nx = ey / l, ny = -ex / l; let low = Infinity;
    for (const v of b.world) low = Math.min(low, (v[0] - p[0]) * nx + (v[1] - p[1]) * ny); if (low > best) { best = low; at = i; if (best > 0) break; }
  }
  return [best, at];
}
function touch(a: Solid, b: Solid, out: Hit[]) {
  if (!(a.ix + a.iy + b.ix + b.iy) || Math.abs(a.x - b.x) > a.r + b.r || Math.abs(a.y - b.y) > a.r + b.r) return;
  const [sa, ia] = widest(a, b); if (sa > 0) return; const [sb, ib] = widest(b, a); if (sb > 0) return;
  const flip = sb > sa + 0.002, ref = flip ? b : a, inc = flip ? a : b, i = flip ? ib : ia, k = ref.world.length;
  const p = ref.world[i], q = ref.world[(i + 1) % k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, nx = ty, ny = -tx;
  let face = 0, low = Infinity; const m = inc.world.length; // la cara del otro que mira de frente a esta
  for (let j = 0; j < m; j++) { const u = inc.world[j], v = inc.world[(j + 1) % m], d = ((v[1] - u[1]) * nx - (v[0] - u[0]) * ny) / Math.hypot(v[0] - u[0], v[1] - u[1]); if (d < low) { low = d; face = j; } }
  let c1 = inc.world[face], c2 = inc.world[(face + 1) % m]; // se recorta a lo largo de la cara de referencia
  const side = (v: [number, number]) => (v[0] - p[0]) * tx + (v[1] - p[1]) * ty, s1 = side(c1), s2 = side(c2); if (s1 === s2) return;
  const cut = (u: [number, number], v: [number, number], su: number, sv: number): [number, number] => { const to = Math.max(0, Math.min(l, su)), f = (to - su) / (sv - su); return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f]; };
  if (Math.max(s1, s2) < 0 || Math.min(s1, s2) > l) return; [c1, c2] = [cut(c1, c2, s1, s2), cut(c2, c1, s2, s1)];
  const sx = flip ? -nx : nx, sy = flip ? -ny : ny, pair = (a.n * 4096 + b.n) * 64 + (flip ? 32 : 0) + i * 4;
  [c1, c2].forEach((c, j) => { const depth = -((c[0] - p[0]) * nx + (c[1] - p[1]) * ny); if (depth < 0) return; out.push({ a, b, id: pair + j, nx: sx, ny: sy, depth, ax: c[0] - a.x, ay: c[1] - a.y, bx: c[0] - b.x, by: c[1] - b.y, kn: 0, kt: 0, pn: 0, pt: 0, bias: 0, push: 0, mu: Math.sqrt(a.mu * b.mu) }); });
}
function kick(h: Hit, px: number, py: number) {
  const { a, b } = h; a.vx -= px * a.ix; a.vy -= py * a.iy; a.w -= (h.ax * py - h.ay * px) * a.ii; b.vx += px * b.ix; b.vy += py * b.iy; b.w += (h.bx * py - h.by * px) * b.ii;
}
// Un paso de física. Devuelve los golpes nuevos entre cuerpos, con su fuerza (para el sonido).
export function stepWorld(w: World, dt: number, still: readonly Solid[] = []): { x: number; y: number; speed: number; a: Solid; b: Solid }[] {
  const all = [...still, ...w.solids], hits: Hit[] = [], knocks: { x: number; y: number; speed: number; a: Solid; b: Solid }[] = [];
  for (const s of w.solids) { s.vy -= G * dt; s.w *= 1 - 0.35 * dt; s.vx *= 1 - 0.06 * dt; }
  for (const s of all) place(s);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) touch(all[i], all[j], hits);
  const speed = (h: Hit): [number, number] => [h.b.vx - h.b.w * h.by - h.a.vx + h.a.w * h.ay, h.b.vy + h.b.w * h.bx - h.a.vy - h.a.w * h.ax];
  for (const h of hits) {
    const { a, b, nx, ny } = h, mass = (x: number, y: number) => { const ra = h.ax * y - h.ay * x, rb = h.bx * y - h.by * x; return 1 / (x * x * (a.ix + b.ix) + y * y * (a.iy + b.iy) + ra * ra * a.ii + rb * rb * b.ii + 1e-9); };
    h.kn = mass(nx, ny); h.kt = mass(-ny, nx); h.push = Math.min(2.2, 0.16 / dt * Math.max(0, h.depth - 0.004));
    const [vx, vy] = speed(h), v = vx * nx + vy * ny, was = w.old.get(h.id); h.bias = v < -1 ? -v * Math.max(a.bounce, b.bounce) : 0; if (v < -1.3 && !was) knocks.push({ x: a.x + h.ax, y: a.y + h.ay, speed: -v, a, b });
    if (was) { h.pn = was.pn; h.pt = was.pt; }
  }
  for (const h of hits) if (h.pn || h.pt) kick(h, h.nx * h.pn - h.ny * h.pt, h.ny * h.pn + h.nx * h.pt);
  for (let n = 0; n < 12; n++) for (const h of hits) {
    let [vx, vy] = speed(h); const pn = Math.max(0, h.pn - h.kn * (vx * h.nx + vy * h.ny - Math.max(h.push, h.bias))), dn = pn - h.pn; h.pn = pn; kick(h, h.nx * dn, h.ny * dn);
    [vx, vy] = speed(h); const lim = h.mu * h.pn, pt = Math.max(-lim, Math.min(lim, h.pt - h.kt * (-vx * h.ny + vy * h.nx))), d = pt - h.pt; h.pt = pt; kick(h, -h.ny * d, h.nx * d);
  }
  w.old = new Map(hits.map(h => [h.id, { pn: h.pn, pt: h.pt }]));
  for (const s of w.solids) {
    const v = Math.hypot(s.vx, s.vy); if (v > 14) { s.vx *= 14 / v; s.vy *= 14 / v; } s.w = Math.max(-13, Math.min(13, s.w));
    s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt;
  }
  return knocks;
}
// Un empujón (cambio de velocidad × masa) en un punto: si no pasa por el centro, además lo hace girar.
export function shove(s: Solid, px: number, py: number, x: number, y: number) { s.vx += px * s.ix; s.vy += py * s.iy; s.w += ((x - s.x) * py - (y - s.y) * px) * s.ii; }
// La onda expansiva: empuja para afuera, más fuerte cuanto más cerca, sobre la cara que mira a la explosión.
export function blast(solids: readonly Solid[], x: number, y: number, power: number, reach: number) {
  for (const s of solids) {
    const d = Math.hypot(s.x - x, s.y - y); if (d > reach + s.r) continue; const k = Math.max(0, 1 - Math.max(0, d - s.r * 0.7) / reach), dx = d > 0.01 ? (s.x - x) / d : 0, dy = d > 0.01 ? (s.y - y) / d : 1;
    place(s); let nx = s.x, ny = s.y, best = Infinity; for (const [px, py] of s.world) { const q = Math.hypot(px - x, py - y); if (q < best) { best = q; nx = px; ny = py; } } // la esquina más cercana
    const j = power * Math.pow(k, 1.4) / (s.ix || 1); shove(s, dx * j, (dy + 0.35) * j, s.x + (nx - s.x) * 0.45, s.y + (ny - s.y) * 0.45);
  }
}
// ¿Un punto (con radio) toca a un cuerpo cuadrado? ¿Y a qué altura está su cara de arriba en ese lugar?
export function reaches(s: Solid, half: number, x: number, y: number, r: number) { const c = Math.cos(s.a), q = Math.sin(s.a), dx = x - s.x, dy = y - s.y; return Math.abs(c * dx + q * dy) < half + r && Math.abs(-q * dx + c * dy) < half + r; }
export function topAt(s: Solid, x: number): number {
  place(s); let top = -Infinity; const n = s.world.length;
  for (let i = 0; i < n; i++) { const [x1, y1] = s.world[i], [x2, y2] = s.world[(i + 1) % n]; if (Math.min(x1, x2) <= x && Math.max(x1, x2) >= x) top = Math.max(top, Math.abs(x2 - x1) < 1e-6 ? Math.max(y1, y2) : y1 + (y2 - y1) * (x - x1) / (x2 - x1)); }
  return top;
}
