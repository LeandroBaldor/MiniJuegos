// Land of Fighters: los pedazos del noqueado cuando explota (cabeza, torso, brazos y piernas). Cada uno es un cuerpo rígido con la
// física de landFightersBoxes.ts: sale volando girando, cae en un lugar distinto del octágono, rebota y queda tirado. También saltan
// pedacitos sueltos (carne o chapa). El dibujo usa las mismas piezas del personaje (`gib` en landFightersView.ts).
import { newWorld, solid, stepWorld, type Solid, type World } from './landFightersBoxes';

export type GibPart = 'head' | 'torso' | 'armN' | 'armF' | 'legN' | 'legF';
export const GIB_PARTS: readonly GibPart[] = ['armF', 'legF', 'legN', 'torso', 'armN', 'head'];
export interface Limb { part: GibPart; a: [number, number]; b: [number, number]; thick: number } // de dónde a dónde va el pedazo en el momento de la explosión, en el mundo, y medio grosor
export interface Gib { part: GibPart; s: Solid; w: World; x0: number; y0: number; a0: number; depth: number; landed: boolean; cut: number } // depth: más cerca o más lejos de la cámara; cut: medio largo hasta el corte
export interface Chunk { x: number; y: number; vx: number; vy: number; a: number; w: number; r: number; depth: number; still: boolean; shape: number }
export interface Gibs { gibs: Gib[]; chunks: Chunk[]; wall: number }

const GROUND = solid(1, [[-40, -2], [40, -2], [40, 0], [-40, 0]], 0, 0, 0, { mu: 0.75, bounce: 0.28 });
const shuffle = <T,>(l: T[], rand: () => number) => l.map(v => [v, rand()] as const).sort((p, q) => p[1] - q[1]).map(p => p[0]);
// `dir`: para dónde venía el ataque (caen un poco más para ese lado).
export function newGibs(limbs: Limb[], x: number, dir: number, wall: number, rand: () => number = Math.random): Gibs {
  const far = shuffle([-4.6, -3, 3, 4.6], rand); // los brazos y las piernas, bien repartidos; el torso cae cerca y la cabeza, donde sea
  const gibs = limbs.map(({ part, a, b, thick }, i): Gib => {
    const cx = (a[0] + b[0]) / 2, cy = Math.max(thick, (a[1] + b[1]) / 2), half = Math.max(thick, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2), a0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = thick * 0.45, s = solid(10 + i, [[-half + c, -thick], [half - c, -thick], [half, -thick + c], [half, thick - c], [half - c, thick], [-half + c, thick], [-half, thick - c], [-half, -thick + c]], cx, cy, 1, { a: a0, mu: 0.7, bounce: part === 'head' ? 0.42 : 0.24 });
    const goal = part === 'torso' ? (rand() < 0.5 ? -1 : 1) * (0.9 + 0.6 * rand()) : part === 'head' ? (rand() < 0.5 ? -1 : 1) * (1.8 + 1.8 * rand()) : far.pop()! + (rand() - 0.5) * 0.7;
    s.vy = part === 'torso' ? 4.6 + rand() : part === 'head' ? 8.4 + rand() * 0.8 : 6 + rand() * 2.2;
    s.vx = (Math.max(-wall + 0.7, Math.min(wall - 0.7, x + goal + dir * 0.6)) - cx) / (2 * s.vy / 12); s.w = (rand() < 0.5 ? -1 : 1) * (part === 'torso' ? 2.5 + 2 * rand() : 5 + 6 * rand());
    return { part, s, w: { ...newWorld(), solids: [s] }, x0: cx, y0: (a[1] + b[1]) / 2, a0, depth: part === 'torso' ? 0 : -0.24 + 0.36 * rand(), landed: false, cut: half };
  });
  const chunks = Array.from({ length: 26 }, (): Chunk => ({ x: x + (rand() - 0.5) * 1.4, y: 0.2 + rand() * 0.4, vx: (rand() - 0.5) * 9 + dir, vy: 2.5 + rand() * 6.5, a: rand() * 6, w: (rand() - 0.5) * 24, r: 0.025 + 0.05 * rand() ** 2, depth: -0.24 + 0.4 * rand(), still: false, shape: Math.floor(rand() * 1000) }));
  return { gibs, chunks, wall };
}
// Un paso. `land`: cada pedazo que pega contra el piso (dónde y con qué fuerza); `trail`: por dónde va goteando.
export function stepGibs(g: Gibs, dt: number, land: (x: number, depth: number, speed: number, first: boolean, part: GibPart) => void, trail: (x: number, y: number, vx: number, vy: number, depth: number) => void) {
  for (let left = dt; left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    for (const o of g.gibs) {
      const { s } = o; for (const k of stepWorld(o.w, h, [GROUND])) if (k.speed > 1.6) { land(k.x, o.depth, k.speed, !o.landed, o.part); o.landed = true; }
      if (Math.abs(s.x) > g.wall) { s.x = Math.sign(s.x) * g.wall; s.vx *= -0.35; s.w *= 0.6; } // (la jaula)
      if (o.landed) { s.vx *= 1 - 1.4 * h; s.w *= 1 - 1.6 * h; }
    }
    for (const c of g.chunks) {
      if (c.still) continue; c.vy -= 12 * h; c.x += c.vx * h; c.y += c.vy * h; c.a += c.w * h; if (Math.abs(c.x) > g.wall) { c.x = Math.sign(c.x) * g.wall; c.vx *= -0.3; }
      if (c.y < c.r * 0.6) { c.y = c.r * 0.6; if (c.vy < -1.4) { c.vy *= -0.3; c.vx *= 0.55; c.w *= 0.5; } else c.still = true; }
    }
  }
  for (const o of g.gibs) if (Math.hypot(o.s.vx, o.s.vy) > 2) trail(o.s.x - Math.cos(o.s.a) * o.cut * 0.9, o.s.y - Math.sin(o.s.a) * o.cut * 0.9, o.s.vx, o.s.vy, o.depth);
}
export const settled = (g: Gibs) => g.gibs.every(o => o.landed && Math.hypot(o.s.vx, o.s.vy) < 0.4 && Math.abs(o.s.w) < 0.6);
