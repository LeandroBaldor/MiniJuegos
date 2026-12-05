// Land of Machines: el escenario. Una grilla de bloques (vista de costado con un poco de inclinación: se ve la
// cara de adelante, la de arriba y la derecha, como en los diseños de las máquinas) que se rompe en pedazos.
// - Cada bloque tiene su material y su vida. Al quedarse sin vida se rompe en pedazos (escombros que vuelan).
// - Sostén: un bloque se sostiene si está unido al piso firme (o a un generador antigravedad, en los bloques
//   flotantes) sin un tramo colgado más largo de lo que aguanta su material. Lo que queda sin sostén se cae entero
//   (un grupo), y al golpear se rompe: parte queda como escombro (ruinas) y parte vuela en pedazos.
// - Fuego: las cajas de madera y los barriles se prenden y lo contagian; los barriles explotan.
// - Trampas: láseres que se prenden cada tanto y bloques con pinches.
// Todo en unidades del mundo (y hacia abajo). Sin dibujo: eso está en landMachinesArt.ts.

export const B = 40; // lado de un bloque
export const COLS = 44, ROWS = 20;
export const WORLD_W = COLS * B, WORLD_H = ROWS * B;
export const G = 600; // gravedad

export const enum M { Empty = 0, Bedrock, Dirt, Brick, Concrete, Metal, Crate, Barrel, Rubble, Spikes, Laser, Anchor }
export interface Material { name: string; hp: number; span: number; flammable: boolean; solid: boolean; color: string }
export const MATS: Record<number, Material> = {
  [M.Empty]: { name: 'aire', hp: 0, span: 0, flammable: false, solid: false, color: '#000' },
  [M.Bedrock]: { name: 'roca firme', hp: Infinity, span: 99, flammable: false, solid: true, color: '#2a2622' },
  [M.Dirt]: { name: 'tierra', hp: 0.8, span: 2, flammable: false, solid: true, color: '#6b4a2f' },
  [M.Brick]: { name: 'ladrillo', hp: 1.0, span: 2, flammable: false, solid: true, color: '#9a4b32' },
  [M.Concrete]: { name: 'hormigón', hp: 1.5, span: 3, flammable: false, solid: true, color: '#8d8a84' },
  [M.Metal]: { name: 'metal', hp: 2.4, span: 4, flammable: false, solid: true, color: '#5f6b75' },
  [M.Crate]: { name: 'caja', hp: 0.8, span: 1, flammable: true, solid: true, color: '#a06a33' },
  [M.Barrel]: { name: 'barril', hp: 0.6, span: 0, flammable: true, solid: true, color: '#b91c1c' },
  [M.Rubble]: { name: 'escombro', hp: 0.5, span: 1, flammable: false, solid: true, color: '#6e655b' },
  [M.Spikes]: { name: 'pinches', hp: 3, span: 1, flammable: false, solid: true, color: '#4b5563' },
  [M.Laser]: { name: 'láser', hp: 1.4, span: 1, flammable: false, solid: true, color: '#334155' },
  [M.Anchor]: { name: 'antigravedad', hp: 1.3, span: 3, flammable: false, solid: true, color: '#1e293b' },
};

export interface Fragment { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; mat: number; life: number; pts: number[]; hot: number }
export interface FallCell { dx: number; dy: number; mat: number; hp: number; burn: number; dir: number }
export interface Falling { id: number; x: number; y: number; vy: number; cells: FallCell[]; hit: Set<number> }
export interface LaserTrap { cell: number; dir: 0 | 1 | 2; phase: number } // dir: 0 izquierda, 1 derecha, 2 abajo
export interface FirePatch { x: number; y: number; t: number; life: number }

export interface World {
  mat: Uint8Array; hp: Float32Array; burn: Float32Array; dir: Uint8Array; seed: Uint8Array;
  version: number; // cambia cada vez que cambia la grilla (para volver a dibujar el escenario)
  supportDirty: boolean;
  falling: Falling[]; fragments: Fragment[]; patches: FirePatch[];
  lasers: LaserTrap[];
  nextId: number;
  events: WorldEvent[];
  rand: () => number;
}
export type WorldEvent = { type: 'break'; x: number; y: number; mat: number } | { type: 'land'; x: number; y: number; n: number; speed: number }
  | { type: 'barrel'; x: number; y: number } | { type: 'ignite'; x: number; y: number };

export const idx = (cx: number, cy: number) => cy * COLS + cx;
export const inside = (cx: number, cy: number) => cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS;
export function matAt(w: World, cx: number, cy: number) { return inside(cx, cy) ? w.mat[idx(cx, cy)] : cy >= ROWS ? M.Bedrock : M.Empty; }
export function solidAt(w: World, cx: number, cy: number) { return MATS[matAt(w, cx, cy)].solid; }
// ¿Hay bloque en este punto del mundo? (fuera de los costados no hay; abajo de todo es piso firme)
export function solidPoint(w: World, x: number, y: number) {
  if (x < 0 || x >= WORLD_W) return false;
  if (y >= WORLD_H) return true;
  if (y < 0) return false;
  return solidAt(w, Math.floor(x / B), Math.floor(y / B));
}

// ------------------------------------------------------------- El escenario: la refinería en ruinas
export function buildStage(rand: () => number): World {
  const n = COLS * ROWS;
  const w: World = {
    mat: new Uint8Array(n), hp: new Float32Array(n), burn: new Float32Array(n), dir: new Uint8Array(n), seed: new Uint8Array(n),
    version: 0, supportDirty: false, falling: [], fragments: [], patches: [], lasers: [], nextId: 1, events: [], rand,
  };
  for (let i = 0; i < n; i++) w.seed[i] = Math.floor(rand() * 256);
  const put = (cx: number, cy: number, m: M, d = 0) => { if (!inside(cx, cy)) return; const i = idx(cx, cy); w.mat[i] = m; w.hp[i] = MATS[m].hp; w.dir[i] = d; };
  const rect = (x0: number, y0: number, x1: number, y1: number, m: M) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, m); };
  const both = (f: (mirror: (x: number) => number) => void) => { f(x => x); f(x => COLS - 1 - x); };

  rect(0, 19, COLS - 1, 19, M.Bedrock);
  rect(0, 16, COLS - 1, 18, M.Dirt);
  rect(0, 16, COLS - 1, 16, M.Concrete); // losa de la superficie
  both(mx => {
    // pozos con pinches
    for (let x = 14; x <= 16; x++) { put(mx(x), 16, M.Empty); put(mx(x), 17, M.Spikes); }
    // parapeto de la base y cajas
    rect(Math.min(mx(7), mx(7)), 14, Math.max(mx(7), mx(7)), 15, M.Brick);
    put(mx(8), 15, M.Crate);
    for (const [x, y] of [[10, 15], [11, 15], [10, 14]]) put(mx(x), y, M.Crate);
    put(mx(12), 15, M.Brick);
    // barriles al pie de la torre
    put(mx(17), 15, M.Barrel); put(mx(18), 15, M.Barrel);
    // plataforma flotante baja (con su generador antigravedad en el medio)
    for (let x = 9; x <= 13; x++) put(mx(x), 10, M.Concrete);
    put(mx(11), 10, M.Anchor);
    put(mx(10), 9, M.Crate);
    // plataforma flotante alta, con un láser que dispara hacia abajo
    for (let x = 14; x <= 16; x++) put(mx(x), 6, M.Metal);
    put(mx(15), 6, M.Anchor);
    put(mx(16), 6, M.Laser, 2);
  });
  // la torre del medio: tapa a los dos, que no se pueden disparar de frente
  rect(19, 6, 24, 15, M.Brick);
  rect(19, 6, 19, 15, M.Concrete); rect(24, 6, 24, 15, M.Concrete);
  rect(19, 11, 24, 11, M.Metal);
  rect(18, 5, 25, 5, M.Metal);
  rect(21, 8, 22, 9, M.Empty); rect(21, 13, 22, 14, M.Empty); // ventanas
  put(19, 14, M.Laser, 0); put(24, 14, M.Laser, 1); // láseres a los costados de la torre
  rect(19, 4, 22, 4, M.Crate); put(23, 4, M.Barrel);
  w.burn[idx(20, 4)] = 30; w.burn[idx(21, 4)] = 30; // una parte ya está prendida fuego
  // remates de ladrillo arriba de las plataformas bajas
  for (const x of [13, 30]) put(x, 9, M.Brick);

  for (let i = 0; i < n; i++) if (w.mat[i] === M.Laser) w.lasers.push({ cell: i, dir: w.dir[i] as 0 | 1 | 2, phase: rand() * 2 });
  return w;
}
// Dónde arranca cada jugador (centro de la base, sobre el piso).
export const SPAWNS: [number, number][] = [[3 * B + B / 2, 16 * B], [(COLS - 4) * B + B / 2, 16 * B]];

// ------------------------------------------------------------- Daño y roturas
function shatter(w: World, x: number, y: number, mat: number, n: number, power: number, hot = 0) {
  if (w.fragments.length > 650) w.fragments.splice(0, w.fragments.length - 650);
  for (let k = 0; k < n; k++) {
    const s = 4 + w.rand() * 9, pts: number[] = [], sides = 3 + Math.floor(w.rand() * 3);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2 + w.rand() * 0.8, rr = s * (0.55 + w.rand() * 0.6); pts.push(Math.cos(a) * rr, Math.sin(a) * rr); }
    const a = -Math.PI / 2 + (w.rand() - 0.5) * 2.6, v = power * (0.35 + w.rand() * 0.9);
    w.fragments.push({ x: x + (w.rand() - 0.5) * B * 0.8, y: y + (w.rand() - 0.5) * B * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: w.rand() * 6, vr: (w.rand() - 0.5) * 14, s, mat, life: 3 + w.rand() * 3, pts, hot });
  }
}
// Saca el bloque de la grilla (se rompió).
export function destroyCell(w: World, cx: number, cy: number, power = 300, hot = 0) {
  if (!inside(cx, cy)) return;
  const i = idx(cx, cy), m = w.mat[i];
  if (m === M.Empty || m === M.Bedrock) return;
  w.mat[i] = M.Empty; w.hp[i] = 0; w.burn[i] = 0; w.dir[i] = 0;
  const x = cx * B + B / 2, y = cy * B + B / 2;
  shatter(w, x, y, m, m === M.Crate ? 9 : 7, power, hot);
  w.events.push({ type: m === M.Barrel ? 'barrel' : 'break', x, y, mat: m });
  if (m === M.Laser) w.lasers = w.lasers.filter(l => l.cell !== i);
  w.version++; w.supportDirty = true;
}
export function damageCell(w: World, cx: number, cy: number, amount: number, power = 300, hot = 0) {
  if (!inside(cx, cy)) return;
  const i = idx(cx, cy), m = w.mat[i];
  if (m === M.Empty || m === M.Bedrock) return;
  const before = w.hp[i];
  w.hp[i] -= amount;
  if (w.hp[i] <= 0) destroyCell(w, cx, cy, power, hot);
  else if (Math.floor(before / MATS[m].hp * 3) !== Math.floor(w.hp[i] / MATS[m].hp * 3)) w.version++; // cambia el dibujo de las grietas
}
export function ignite(w: World, cx: number, cy: number) {
  if (!inside(cx, cy)) return;
  const i = idx(cx, cy);
  if (MATS[w.mat[i]].flammable && w.burn[i] <= 0) { w.burn[i] = w.mat[i] === M.Barrel ? 2.2 : 9 + w.rand() * 5; w.events.push({ type: 'ignite', x: cx * B + B / 2, y: cy * B + B / 2 }); w.version++; }
}
// Una explosión: daña los bloques del radio (menos cuanto más lejos).
export function blastCells(w: World, x: number, y: number, radius: number, power: number, fire = false) {
  const r = radius + B * 0.5, c0 = Math.floor((x - r) / B), c1 = Math.floor((x + r) / B), r0 = Math.floor((y - r) / B), r1 = Math.floor((y + r) / B);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
    if (!inside(cx, cy)) continue;
    const d = Math.hypot(cx * B + B / 2 - x, cy * B + B / 2 - y);
    if (d > r) continue;
    const k = 1 - (d / r) * 0.65;
    if (fire || w.rand() < 0.3) ignite(w, cx, cy);
    damageCell(w, cx, cy, power * k, 260 + radius * 4, fire ? 1 : 0.4);
  }
}
// Fuego en el suelo (lo dejan los misiles de fuego y los barriles): busca la superficie más cercana abajo.
export function addFirePatch(w: World, x: number, y: number, life: number) {
  let yy = y;
  for (let k = 0; k < 8 && !solidPoint(w, x, yy + 2); k++) yy += B / 2;
  if (!solidPoint(w, x, yy + 2)) return;
  const surface = Math.floor((yy + 2) / B) * B;
  if (w.patches.length > 40) w.patches.shift();
  w.patches.push({ x, y: surface, t: 0, life });
}

// ------------------------------------------------------------- Sostén y derrumbes
// Costo del camino hasta el piso firme: subir desde un bloque sostenido no cuesta, ir de costado o colgar cuesta 1.
// Un bloque se cae si su costo supera lo que aguanta su material (`span`).
export function supportCost(w: World): Float32Array {
  const n = COLS * ROWS, cost = new Float32Array(n).fill(Infinity);
  const queue: number[] = [];
  for (let i = 0; i < n; i++) if (w.mat[i] === M.Bedrock || w.mat[i] === M.Anchor) { cost[i] = 0; queue.push(i); }
  // Dijkstra con costos 0/1: cola doble
  const dq: number[] = [...queue]; let head = 0;
  const front: number[] = [];
  const pop = () => (front.length ? front.pop()! : head < dq.length ? dq[head++] : -1);
  for (let i = pop(); i >= 0; i = pop()) {
    const cx = i % COLS, cy = (i / COLS) | 0, c = cost[i];
    const tryN = (nx: number, ny: number, add: number) => {
      if (!inside(nx, ny)) return;
      const j = idx(nx, ny), m = w.mat[j];
      if (!MATS[m].solid || m === M.Bedrock) return;
      const nc = c + add;
      if (nc < cost[j] && nc <= MATS[m].span) { cost[j] = nc; if (add === 0) front.push(j); else dq.push(j); }
    };
    tryN(cx, cy - 1, 0); // lo de arriba se apoya en este
    tryN(cx - 1, cy, 1); tryN(cx + 1, cy, 1); tryN(cx, cy + 1, 1);
  }
  return cost;
}
export function updateSupport(w: World) {
  if (!w.supportDirty) return;
  w.supportDirty = false;
  const cost = supportCost(w), n = COLS * ROWS, loose = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) if (MATS[w.mat[i]].solid && w.mat[i] !== M.Bedrock && cost[i] === Infinity) { loose[i] = 1; any = true; }
  if (!any) return;
  // agrupa lo suelto en bloques unidos que caen juntos
  for (let i = 0; i < n; i++) {
    if (!loose[i]) continue;
    const stack = [i], cells: number[] = []; loose[i] = 0;
    while (stack.length) {
      const j = stack.pop()!; cells.push(j);
      const cx = j % COLS, cy = (j / COLS) | 0;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) if (inside(nx, ny) && loose[idx(nx, ny)]) { loose[idx(nx, ny)] = 0; stack.push(idx(nx, ny)); }
    }
    let minX = COLS, minY = ROWS;
    for (const j of cells) { minX = Math.min(minX, j % COLS); minY = Math.min(minY, (j / COLS) | 0); }
    const fall: Falling = { id: w.nextId++, x: minX * B, y: minY * B, vy: 0, cells: [], hit: new Set() };
    for (const j of cells) {
      fall.cells.push({ dx: j % COLS - minX, dy: ((j / COLS) | 0) - minY, mat: w.mat[j], hp: w.hp[j], burn: w.burn[j], dir: w.dir[j] });
      if (w.mat[j] === M.Laser) w.lasers = w.lasers.filter(l => l.cell !== j);
      w.mat[j] = M.Empty; w.hp[j] = 0; w.burn[j] = 0;
    }
    w.falling.push(fall);
  }
  w.version++;
}
// ¿El grupo que cae choca con algo si baja a esta altura?
function fallBlocked(w: World, f: Falling, y: number) {
  const baseX = Math.round(f.x / B);
  for (const c of f.cells) {
    const bottom = y + (c.dy + 1) * B;
    const cy = Math.floor((bottom - 0.01) / B), cx = baseX + c.dx;
    if (bottom > WORLD_H) return true;
    if (inside(cx, cy) && MATS[w.mat[idx(cx, cy)]].solid) return true;
  }
  return false;
}
export function stepFalling(w: World, dt: number) {
  for (let k = w.falling.length - 1; k >= 0; k--) {
    const f = w.falling[k];
    f.vy = Math.min(1100, f.vy + G * 1.4 * dt);
    let ny = f.y + f.vy * dt;
    if (!fallBlocked(w, f, ny)) { f.y = ny; continue; }
    // aterriza: baja de a poco hasta tocar y se acomoda en la fila
    ny = Math.floor(f.y / B) * B;
    while (!fallBlocked(w, f, ny + B) && ny < WORLD_H) ny += B;
    const speed = f.vy, baseX = Math.round(f.x / B), baseY = Math.round(ny / B);
    w.falling.splice(k, 1);
    let broke = 0;
    for (const c of f.cells) {
      const cx = baseX + c.dx, cy = baseY + c.dy;
      if (!inside(cx, cy) || MATS[w.mat[idx(cx, cy)]].solid) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 5, 200); broke++; continue; }
      const hit = (speed / 420) * (0.6 + w.rand() * 0.8);
      const hp = c.hp - hit;
      // lo que golpea fuerte se rompe; lo demás queda como escombro (ruinas)
      if (hp <= 0 || (speed > 320 && w.rand() < 0.35)) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 6, 120 + speed * 0.35); broke++; if (c.mat === M.Barrel) w.events.push({ type: 'barrel', x: cx * B + B / 2, y: cy * B + B / 2 }); continue; }
      const i = idx(cx, cy);
      const keep = c.mat === M.Barrel || c.mat === M.Crate || c.mat === M.Metal || c.mat === M.Spikes ? c.mat : speed > 200 ? M.Rubble : c.mat;
      w.mat[i] = keep; w.hp[i] = keep === M.Rubble ? Math.min(MATS[M.Rubble].hp, hp) : hp; w.burn[i] = c.burn; w.dir[i] = c.dir;
      if (keep === M.Laser) w.lasers.push({ cell: i, dir: c.dir as 0 | 1 | 2, phase: 0 });
      // golpea lo que está abajo
      if (speed > 250 && inside(cx, cy + 1)) damageCell(w, cx, cy + 1, speed / 900, 160);
    }
    w.events.push({ type: 'land', x: (baseX + 0.5) * B, y: (baseY + 1) * B, n: f.cells.length, speed: speed + broke * 10 });
    w.version++; w.supportDirty = true;
  }
}

// ------------------------------------------------------------- Fuego
export function stepFire(w: World, dt: number) {
  const n = COLS * ROWS;
  for (let i = 0; i < n; i++) {
    if (w.burn[i] <= 0) continue;
    const m = w.mat[i];
    if (!MATS[m].flammable) { w.burn[i] = 0; continue; }
    w.burn[i] -= dt;
    const cx = i % COLS, cy = (i / COLS) | 0;
    if (m === M.Barrel) { if (w.burn[i] <= 0) destroyCell(w, cx, cy, 500, 1); continue; }
    w.hp[i] -= dt * 0.09;
    // contagia a los vecinos que se queman
    if (w.rand() < dt * 0.45) {
      const [nx, ny] = [[cx + 1, cy], [cx - 1, cy], [cx, cy - 1], [cx, cy + 1]][Math.floor(w.rand() * 4)];
      ignite(w, nx, ny);
    }
    if (w.hp[i] <= 0 || w.burn[i] <= 0) destroyCell(w, cx, cy, 120, 1);
  }
  for (let k = w.patches.length - 1; k >= 0; k--) {
    const p = w.patches[k]; p.t += dt;
    if (p.t > p.life || !solidPoint(w, p.x, p.y + 2)) { w.patches.splice(k, 1); continue; }
    if (w.rand() < dt * 0.3) ignite(w, Math.floor(p.x / B), Math.floor((p.y + 2) / B));
  }
}

// ------------------------------------------------------------- Escombros que vuelan
export function stepFragments(w: World, dt: number) {
  for (let k = w.fragments.length - 1; k >= 0; k--) {
    const f = w.fragments[k];
    f.life -= dt; f.hot = Math.max(0, f.hot - dt * 0.6);
    if (f.life <= 0) { w.fragments.splice(k, 1); continue; }
    f.vy += G * dt;
    const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt;
    if (solidPoint(w, nx, ny + f.s * 0.4)) {
      if (!solidPoint(w, nx, f.y)) { f.vy = -f.vy * 0.32; f.vx *= 0.6; f.vr *= 0.5; }
      else { f.vx = -f.vx * 0.4; }
      if (Math.abs(f.vy) < 30) f.vy = 0;
    } else { f.x = nx; f.y = ny; }
    f.r += f.vr * dt;
    if (f.x < -50 || f.x > WORLD_W + 50) w.fragments.splice(k, 1);
  }
}

// ------------------------------------------------------------- Láseres
export const LASER_PERIOD = 5, LASER_WARN = 0.9, LASER_ON = 1.7, LASER_RANGE = 8;
// Estado de un láser: 0 apagado, 1 avisando, 2 disparando.
export function laserState(l: LaserTrap, t: number): 0 | 1 | 2 {
  const p = (t + l.phase) % LASER_PERIOD;
  return p < LASER_WARN ? 1 : p < LASER_WARN + LASER_ON ? 2 : 0;
}
// El rayo del láser: desde la cara del emisor hasta el primer bloque (o el alcance).
export function laserBeam(w: World, l: LaserTrap): { x0: number; y0: number; x1: number; y1: number } {
  const cx = l.cell % COLS, cy = (l.cell / COLS) | 0;
  const dx = l.dir === 0 ? -1 : l.dir === 1 ? 1 : 0, dy = l.dir === 2 ? 1 : 0;
  let k = 1;
  for (; k <= LASER_RANGE; k++) if (solidAt(w, cx + dx * k, cy + dy * k)) break;
  const x0 = cx * B + B / 2 + dx * B / 2, y0 = cy * B + B / 2 + dy * B / 2;
  return { x0, y0, x1: x0 + dx * (k - 1) * B + (dx ? dx * 0 : 0), y1: y0 + dy * (k - 1) * B };
}
