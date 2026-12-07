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
export const COLS = 90, ROWS = 34;
export const CHUNK = 16; // la capa del escenario se dibuja por pedazos de 16 × 16 bloques
export const CHUNK_COLS = Math.ceil(COLS / CHUNK), CHUNK_ROWS = Math.ceil(ROWS / CHUNK);
export const WORLD_W = COLS * B, WORLD_H = ROWS * B;
export const G = 600; // gravedad

export const enum M { Empty = 0, Bedrock, Dirt, Brick, Concrete, Metal, Crate, Barrel, Rubble, Spikes, Laser, Anchor, SpikesDown }
export interface Material { name: string; hp: number; span: number; flammable: boolean; solid: boolean; color: string }
export const MATS: Record<number, Material> = {
  [M.Empty]: { name: 'aire', hp: 0, span: 0, flammable: false, solid: false, color: '#000' },
  [M.Bedrock]: { name: 'roca firme', hp: Infinity, span: 99, flammable: false, solid: true, color: '#2a2622' },
  [M.Dirt]: { name: 'tierra', hp: 0.8, span: 2, flammable: false, solid: true, color: '#6b4a2f' },
  [M.Brick]: { name: 'ladrillo', hp: 1.0, span: 2, flammable: false, solid: true, color: '#9a4b32' },
  [M.Concrete]: { name: 'hormigón', hp: 1.5, span: 3, flammable: false, solid: true, color: '#8d8a84' },
  [M.Metal]: { name: 'metal', hp: 2.4, span: 4, flammable: false, solid: true, color: '#5f6b75' },
  [M.Crate]: { name: 'caja', hp: 0.8, span: 3, flammable: true, solid: true, color: '#a06a33' },
  [M.Barrel]: { name: 'barril', hp: 0.6, span: 3, flammable: true, solid: true, color: '#b91c1c' },
  [M.Rubble]: { name: 'escombro', hp: 0.5, span: 1, flammable: false, solid: true, color: '#6e655b' },
  [M.Spikes]: { name: 'pinches', hp: 3, span: 1, flammable: false, solid: true, color: '#4b5563' },
  [M.Laser]: { name: 'láser', hp: 1.4, span: 3, flammable: false, solid: true, color: '#334155' },
  [M.Anchor]: { name: 'antigravedad', hp: 1.3, span: 3, flammable: false, solid: true, color: '#1e293b' },
  [M.SpikesDown]: { name: 'pinches colgantes', hp: 2.2, span: 4, flammable: false, solid: true, color: '#4b5563' },
};

export interface Fragment { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; mat: number; life: number; pts: number[]; hot: number }
export interface FallCell { dx: number; dy: number; mat: number; hp: number; burn: number; dir: number }
// Un grupo de bloques que se cae (o que sale volando por una explosión): se mueve con gravedad, puede ir de costado,
// gira (solo en el dibujo) y al tocar algo se acomoda en la grilla, rebota o se rompe.
export interface Falling { id: number; x: number; y: number; vx: number; vy: number; rot: number; vr: number; cells: FallCell[]; hit: Set<number>; flying: boolean; bounces: number }
export interface LaserTrap { cell: number; dir: 0 | 1 | 2 | 3; phase: number } // dir: 0 izquierda, 1 derecha, 2 abajo, 3 arriba
export interface FirePatch { x: number; y: number; t: number; life: number }

export interface World {
  mat: Uint8Array; hp: Float32Array; burn: Float32Array; dir: Uint8Array; seed: Uint8Array;
  version: number; // cambia cada vez que cambia la grilla (para volver a dibujar el escenario)
  chunkVer: Uint32Array; // lo mismo, por pedazo (solo se vuelve a dibujar el pedazo que cambió)
  supportDirty: boolean;
  falling: Falling[]; fragments: Fragment[]; patches: FirePatch[];
  lasers: LaserTrap[];
  nextId: number;
  lastHit: { x: number; y: number } | null; // dónde fue lo último que rompió algo (para saber hacia dónde se vuelca lo que se cae)
  events: WorldEvent[];
  rand: () => number;
}
export type WorldEvent = { type: 'break'; x: number; y: number; mat: number } | { type: 'land'; x: number; y: number; n: number; speed: number; spikes?: boolean }
  | { type: 'barrel'; x: number; y: number } | { type: 'ignite'; x: number; y: number };

export const idx = (cx: number, cy: number) => cy * COLS + cx;
// Marca que cambió el bloque (cx, cy): se vuelven a dibujar su pedazo y los de al lado que muestran sus caras.
export function touch(w: World, cx: number, cy: number) {
  w.version++;
  for (const [x, y] of [[cx, cy], [cx, cy + 1], [cx - 1, cy]]) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    w.chunkVer[Math.floor(y / CHUNK) * CHUNK_COLS + Math.floor(x / CHUNK)]++;
  }
}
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

// ------------------------------------------------------------- El escenario: la refinería en ruinas (grande)
// La mitad izquierda se arma y se copia espejada a la derecha; en el medio, el fuerte con dos torres y un puente.
// Trampas por abajo: pozos con pinches, láseres que disparan para arriba desde el piso y barriles enterrados.
// Trampas por arriba: plataformas flotantes con pinches colgando y cajas encima: si se rompe su generador
// antigravedad, se caen sobre lo que haya abajo.
export function buildStage(rand: () => number): World {
  const n = COLS * ROWS;
  const w: World = {
    mat: new Uint8Array(n), hp: new Float32Array(n), burn: new Float32Array(n), dir: new Uint8Array(n), seed: new Uint8Array(n),
    version: 0, chunkVer: new Uint32Array(CHUNK_COLS * CHUNK_ROWS), supportDirty: false, falling: [], fragments: [], patches: [], lasers: [], nextId: 1, lastHit: null, events: [], rand,
  };
  for (let i = 0; i < n; i++) w.seed[i] = Math.floor(rand() * 256);
  const put = (cx: number, cy: number, m: M, d = 0) => { if (!inside(cx, cy)) return; const i = idx(cx, cy); w.mat[i] = m; w.hp[i] = MATS[m].hp; w.dir[i] = d; };
  const rect = (x0: number, y0: number, x1: number, y1: number, m: M) => { for (let y = y0; y <= y1; y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) put(x, y, m); };
  const burn = (cx: number, cy: number) => { w.burn[idx(cx, cy)] = 30; };
  const both = (f: (mx: (x: number) => number, side: 0 | 1) => void) => { f(x => x, 0); f(x => COLS - 1 - x, 1); };

  rect(0, ROWS - 1, COLS - 1, ROWS - 1, M.Bedrock);
  // el piso: tierra con una losa de hormigón arriba, a distintas alturas
  const ground = (x0: number, x1: number, top: number) => { rect(x0, top, x1, ROWS - 2, M.Dirt); rect(x0, top, x1, top, M.Concrete); };
  both(mx => {
    for (const [x0, x1, top] of [[0, 6, 27], [7, 12, 26], [13, 16, 27], [20, 28, 27], [29, 33, 26], [34, 44, 27]]) ground(mx(x0), mx(x1), top);
    // pozo con pinches (trampa de abajo)
    rect(mx(17), 29, mx(19), ROWS - 2, M.Dirt); rect(mx(17), 29, mx(19), 29, M.Spikes);
    // barriles enterrados: si una explosión llega abajo, revientan
    rect(mx(22), 29, mx(24), 29, M.Barrel);
    // láseres en el piso que disparan para arriba
    put(mx(11), 26, M.Laser, 3); put(mx(36), 27, M.Laser, 3);
    // parapeto de la base y cajas
    rect(mx(7), 24, mx(7), 25, M.Brick); put(mx(8), 25, M.Crate);
    // estructura de cajas (pirámide)
    rect(mx(20), 26, mx(26), 26, M.Crate); rect(mx(21), 25, mx(25), 25, M.Crate); rect(mx(22), 24, mx(24), 24, M.Crate); put(mx(23), 23, M.Crate); put(mx(27), 26, M.Barrel);
    // torre de vigilancia de ladrillo con su láser hacia el medio
    rect(mx(30), 18, mx(32), 25, M.Brick); rect(mx(31), 20, mx(31), 21, M.Empty); rect(mx(29), 17, mx(33), 17, M.Metal);
    put(mx(32), 24, M.Laser, mx(1) === 1 ? 1 : 0);
    put(mx(30), 16, M.Crate); put(mx(32), 16, M.Barrel);
    rect(mx(37), 26, mx(38), 26, M.Barrel); put(mx(35), 26, M.Crate); put(mx(35), 25, M.Crate);
    // plataformas flotantes (cada una con su generador antigravedad)
    // 1: arriba de la base, con pinches colgando (trampa de arriba)
    rect(mx(2), 14, mx(6), 14, M.Metal); put(mx(4), 14, M.Anchor); rect(mx(3), 15, mx(5), 15, M.SpikesDown); rect(mx(3), 12, mx(5), 13, M.Crate);
    // 2: con cajas encima y un láser que dispara para abajo
    rect(mx(8), 19, mx(13), 19, M.Concrete); put(mx(10), 19, M.Anchor); rect(mx(11), 17, mx(12), 18, M.Crate); put(mx(13), 19, M.Laser, 2);
    // 3: con una pirámide de cajas y un barril
    rect(mx(15), 13, mx(19), 13, M.Concrete); put(mx(17), 13, M.Anchor); put(mx(15), 12, M.Barrel); rect(mx(17), 12, mx(19), 12, M.Crate); put(mx(18), 11, M.Crate);
    // 4: alta, de metal, con pinches colgando arriba de la pirámide de cajas
    rect(mx(22), 9, mx(28), 9, M.Metal); put(mx(25), 9, M.Anchor); rect(mx(23), 10, mx(27), 10, M.SpikesDown); rect(mx(24), 7, mx(26), 8, M.Crate);
    // 5: con cajas y un barril
    rect(mx(30), 12, mx(35), 12, M.Concrete); put(mx(32), 12, M.Anchor); rect(mx(33), 10, mx(35), 11, M.Crate); put(mx(31), 11, M.Barrel);
    // 6: la más alta, con un láser hacia abajo
    rect(mx(10), 6, mx(14), 6, M.Metal); put(mx(12), 6, M.Anchor); put(mx(14), 6, M.Laser, 2); put(mx(10), 5, M.Crate);
  });
  // el fuerte del medio
  ground(39, 50, 27);
  rect(40, 18, 49, 26, M.Brick); rect(40, 18, 40, 26, M.Concrete); rect(49, 18, 49, 26, M.Concrete);
  rect(40, 22, 49, 22, M.Metal); rect(43, 23, 46, 24, M.Empty); rect(43, 19, 46, 20, M.Empty);
  put(40, 25, M.Laser, 0); put(49, 25, M.Laser, 1);
  rect(40, 12, 41, 17, M.Concrete); rect(48, 12, 49, 17, M.Concrete);
  rect(39, 11, 42, 11, M.Metal); rect(47, 11, 50, 11, M.Metal);
  rect(42, 12, 47, 12, M.Metal); // el puente entre las torres
  rect(43, 13, 46, 13, M.SpikesDown); // pinches colgando abajo del puente
  put(44, 11, M.Barrel); put(45, 11, M.Barrel);
  rect(40, 10, 41, 10, M.Crate); rect(48, 10, 49, 10, M.Crate); burn(40, 10); burn(49, 10); // arriba de las torres ya hay fuego
  rect(41, 9, 41, 9, M.Crate); rect(48, 9, 48, 9, M.Crate);

  // sin láseres (corrección 6): donde iban queda un bloque de metal
  for (let i = 0; i < n; i++) if (w.mat[i] === M.Laser) { w.mat[i] = M.Metal; w.hp[i] = MATS[M.Metal].hp; w.dir[i] = 0; }
  return w;
}
// Dónde arrancan las máquinas de cada equipo: columnas de su lado, sobre el primer piso firme desde la fila 20 para abajo.
const SPAWN_COLS = [1, 5, 8, 24, 28]; // separadas para las máquinas más grandes (corrección 2), lejos de los láseres del piso
export function spawnPoints(w: World, team: 0 | 1, n: number): [number, number][] {
  return SPAWN_COLS.slice(0, n).map(c => {
    const cx = team === 0 ? c : COLS - 1 - c;
    let cy = 20; while (cy < ROWS - 1 && !MATS[w.mat[idx(cx, cy)]].solid) cy++;
    return [cx * B + B / 2, cy * B];
  });
}

// ------------------------------------------------------------- Daño y roturas
function shatter(w: World, x: number, y: number, mat: number, n: number, power: number, hot = 0) {
  if (w.fragments.length > 900) w.fragments.splice(0, w.fragments.length - 900);
  n = Math.round(n * 1.4); power *= 1.3; // (corrección 5: más pedazos y que vuelen más)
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
  touch(w, cx, cy); w.supportDirty = true; w.lastHit = { x, y };
}
export function damageCell(w: World, cx: number, cy: number, amount: number, power = 300, hot = 0) {
  if (!inside(cx, cy)) return;
  const i = idx(cx, cy), m = w.mat[i];
  if (m === M.Empty || m === M.Bedrock) return;
  const before = w.hp[i];
  w.hp[i] -= amount;
  if (w.hp[i] <= 0) destroyCell(w, cx, cy, power, hot);
  else if (w.hp[i] < MATS[m].hp * 0.7) { w.supportDirty = true; w.lastHit = { x: cx * B + B / 2, y: cy * B + B / 2 }; } // la base rota sostiene menos
  else if (Math.floor(before / MATS[m].hp * 3) !== Math.floor(w.hp[i] / MATS[m].hp * 3)) touch(w, cx, cy); // cambia el dibujo de las grietas
}
export function ignite(w: World, cx: number, cy: number) {
  if (!inside(cx, cy)) return;
  const i = idx(cx, cy);
  if (MATS[w.mat[i]].flammable && w.burn[i] <= 0) { w.burn[i] = w.mat[i] === M.Barrel ? 2.2 : 14 + w.rand() * 8; w.events.push({ type: 'ignite', x: cx * B + B / 2, y: cy * B + B / 2 }); touch(w, cx, cy); }
}
// Una explosión: daña los bloques del radio (menos cuanto más lejos).
export function blastCells(w: World, x: number, y: number, radius: number, power: number, fire = false) {
  const r = radius + B * 0.5, c0 = Math.floor((x - r) / B), c1 = Math.floor((x + r) / B), r0 = Math.floor((y - r) / B), r1 = Math.floor((y + r) / B);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
    if (!inside(cx, cy)) continue;
    const d = Math.hypot(cx * B + B / 2 - x, cy * B + B / 2 - y);
    if (d > r) continue;
    const k = 1 - (d / r) * 0.65;
    if (fire || w.rand() < 0.6) ignite(w, cx, cy); // (corrección 6: queda más incendiado)
    damageCell(w, cx, cy, power * k, 260 + radius * 4, fire ? 1 : 0.4);
  }
  // lo que quedó y es liviano (o está muy roto) sale volando; lo que ya se estaba cayendo, se empuja
  // (la onda expansiva llega más lejos: lo liviano sale volando hasta 1,6 veces el radio)
  let launched = 0;
  const rr = r * 1.6, l0 = Math.floor((x - rr) / B), l1 = Math.floor((x + rr) / B), t0 = Math.floor((y - rr) / B), t1 = Math.floor((y + rr) / B);
  for (let cy = t0; cy <= t1 && launched < 16; cy++) for (let cx = l0; cx <= l1 && launched < 16; cx++) {
    if (!inside(cx, cy) || w.falling.length > 80) continue;
    const ccx = cx * B + B / 2, ccy = cy * B + B / 2, d = Math.hypot(ccx - x, ccy - y);
    if (d > rr) continue;
    const i = idx(cx, cy), m = w.mat[i], left = w.hp[i] / MATS[m].hp, k = 1 - d / rr;
    const light = m === M.Crate || m === M.Barrel || m === M.Rubble;
    if (!light && d > r * 0.95) continue;
    const broken = (m === M.Brick || m === M.Concrete) ? left < 0.5 : m === M.Metal ? left < 0.3 : false;
    if (!(light || broken) || w.rand() > (light ? 0.95 : 0.6) * (0.35 + k)) continue;
    const ax = (ccx - x) / (d || 1), ay = (ccy - y) / (d || 1), v = (240 + radius * 4.2) * (0.45 + k * 0.75) * (light ? 1 : 0.7);
    launchCell(w, cx, cy, ax * v + (w.rand() - 0.5) * 80, Math.min(ay * v, ay * v * 0.4) - 160 - k * 220);
    launched++;
  }
  for (const f of w.falling) {
    const fx = f.x + B, fy = f.y + B, d = Math.hypot(fx - x, fy - y);
    if (d > r * 1.6) continue;
    const k = 1 - d / (r * 1.6), push = (260 + radius * 4) * k / Math.sqrt(f.cells.length);
    f.vx += Math.sign(fx - x || 1) * push; f.vy -= push * 0.8; f.vr += Math.sign(fx - x || 1) * k * 3 / Math.sqrt(f.cells.length);
  }
}
// Una copia del escenario para probar qué pasaría (la computadora la usa para buscar derrumbes).
export function cloneWorld(w: World, rand: () => number): World {
  return { ...w, mat: w.mat.slice(), hp: w.hp.slice(), burn: w.burn.slice(), dir: w.dir.slice(), chunkVer: w.chunkVer.slice(), falling: [], fragments: [], patches: [], lasers: w.lasers.slice(), events: [], lastHit: null, rand };
}
// Saca un bloque de la grilla y lo tira volando (las explosiones).
export function launchCell(w: World, cx: number, cy: number, vx: number, vy: number) {
  const i = idx(cx, cy), m = w.mat[i];
  if (!MATS[m].solid || m === M.Bedrock) return;
  w.falling.push({ id: w.nextId++, x: cx * B, y: cy * B, vx, vy, rot: 0, vr: (w.rand() - 0.5) * 14 + vx / 60, cells: [{ dx: 0, dy: 0, mat: m, hp: w.hp[i], burn: w.burn[i], dir: w.dir[i] }], hit: new Set(), flying: true, bounces: 0 });
  if (m === M.Laser) w.lasers = w.lasers.filter(l => l.cell !== i);
  w.mat[i] = M.Empty; w.hp[i] = 0; w.burn[i] = 0; w.dir[i] = 0; touch(w, cx, cy); w.supportDirty = true;
}
// Fuego en el suelo (lo dejan los misiles de fuego y los barriles): busca la superficie más cercana abajo.
export function addFirePatch(w: World, x: number, y: number, life: number) {
  let yy = y;
  for (let k = 0; k < 8 && !solidPoint(w, x, yy + 2); k++) yy += B / 2;
  if (!solidPoint(w, x, yy + 2)) return;
  const surface = Math.floor((yy + 2) / B) * B;
  if (w.patches.length > 70) w.patches.shift();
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
    const cx = i % COLS, cy = (i / COLS) | 0, c = cost[i], mi = w.mat[i], cur = mi === M.Bedrock || mi === M.Anchor ? 1 : w.hp[i] / MATS[mi].hp;
    const tryN = (nx: number, ny: number, add: number) => {
      if (!inside(nx, ny)) return;
      const j = idx(nx, ny), m = w.mat[j];
      if (!MATS[m].solid || m === M.Bedrock) return;
      // una base media rota sostiene menos (corrección 5): apoyarse en un bloque muy dañado cuesta, y lo dañado aguanta menos de costado
      const weak = add === 0 ? (cur < 0.35 ? 2 : cur < 0.6 ? 1 : 0) : 0, left = w.hp[j] / MATS[m].hp, span = left < 0.4 ? Math.floor(MATS[m].span * 0.5) : left < 0.7 ? MATS[m].span - 1 : MATS[m].span;
      const nc = c + add + weak;
      if (nc < cost[j] && nc <= span) { cost[j] = nc; if (add + weak === 0) front.push(j); else dq.push(j); }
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
    // se vuelca hacia el lado donde se rompió lo que la sostenía (más cuanto más alta)
    let maxX = 0, maxY = 0, sumX = 0;
    for (const j of cells) { maxX = Math.max(maxX, j % COLS); maxY = Math.max(maxY, (j / COLS) | 0); sumX += j % COLS; }
    const hgt = maxY - minY + 1, wid = maxX - minX + 1, gx = (sumX / cells.length + 0.5) * B;
    const side = w.lastHit && Math.abs(w.lastHit.x - gx) > 4 ? Math.sign(w.lastHit.x - gx) : (w.rand() < 0.5 ? -1 : 1);
    const tip = Math.min(1, (hgt / Math.max(1, wid)) * 0.6 + 0.25);
    const fall: Falling = { id: w.nextId++, x: minX * B, y: minY * B, vx: side * (40 + hgt * 22) * tip, vy: 0, rot: 0, vr: side * (0.5 + hgt * 0.18) * tip / Math.sqrt(wid), cells: [], hit: new Set(), flying: false, bounces: 0 };
    for (const j of cells) {
      fall.cells.push({ dx: j % COLS - minX, dy: ((j / COLS) | 0) - minY, mat: w.mat[j], hp: w.hp[j], burn: w.burn[j], dir: w.dir[j] });
      if (w.mat[j] === M.Laser) w.lasers = w.lasers.filter(l => l.cell !== j);
      w.mat[j] = M.Empty; w.hp[j] = 0; w.burn[j] = 0; touch(w, j % COLS, (j / COLS) | 0);
    }
    w.falling.push(fall);
  }
}
// ¿El grupo choca con algo si está en (x, y)?
function groupBlocked(w: World, f: Falling, x: number, y: number) {
  for (const c of f.cells) {
    const x0 = x + c.dx * B + 3, x1 = x + (c.dx + 1) * B - 3, y0 = y + c.dy * B + 1, y1 = y + (c.dy + 1) * B - 0.01;
    if (y1 > WORLD_H || x0 < 0 || x1 > WORLD_W) return true;
    for (let cy = Math.floor(y0 / B); cy <= Math.floor(y1 / B); cy++) for (let cx = Math.floor(x0 / B); cx <= Math.floor(x1 / B); cx++)
      if (inside(cx, cy) && MATS[w.mat[idx(cx, cy)]].solid) return true;
  }
  return false;
}
export const MAX_TILT = 0.45; // lo que puede girar en el dibujo un grupo grande mientras cae
export function stepFalling(w: World, dt: number) {
  for (let k = w.falling.length - 1; k >= 0; k--) {
    const f = w.falling[k];
    f.vy = Math.min(1300, f.vy + G * 1.8 * dt); // (corrección 6: caídas más fuertes)
    f.vx *= Math.pow(f.flying ? 0.8 : 0.55, dt);
    f.rot += f.vr * dt;
    if (f.cells.length > 1) { f.rot = Math.max(-MAX_TILT, Math.min(MAX_TILT, f.rot)); }
    // de costado: si choca contra una pared, la golpea y rebota un poco
    if (Math.abs(f.vx) > 1) {
      const nx = f.x + f.vx * dt;
      if (groupBlocked(w, f, nx, f.y)) {
        const sp = Math.abs(f.vx);
        if (sp > 220) for (const c of f.cells) { const cx = Math.floor((f.x + (c.dx + (f.vx > 0 ? 1.5 : -0.5)) * B) / B), cy = Math.floor((f.y + (c.dy + 0.5) * B) / B); damageCell(w, cx, cy, sp / 700, 160); }
        if (f.flying && sp > 380 && f.cells[0].mat !== M.Metal) { breakGroup(w, f, sp); w.falling.splice(k, 1); continue; }
        f.vx = -f.vx * 0.25; f.vr *= -0.5;
      } else f.x = nx;
    }
    const ny = f.y + f.vy * dt;
    if (!groupBlocked(w, f, f.x, ny)) { f.y = ny; continue; }
    if (f.vy < 0) { f.vy = 0; continue; } // pegó contra un techo
    // lo que sale volando rebota (y a veces se rompe) antes de quedarse
    if (f.flying && f.cells.length <= 2 && f.vy > 240 && f.bounces < 2) {
      const speed = Math.hypot(f.vx, f.vy);
      if (speed > 520 && f.cells[0].mat !== M.Metal && w.rand() < 0.55) { breakGroup(w, f, speed); w.falling.splice(k, 1); continue; }
      const under = Math.floor((ny + B * f.cells.length + 2) / B), col = Math.floor((f.x + B / 2) / B);
      damageCell(w, col, under, f.vy / 1400, 140);
      f.vy = -f.vy * 0.38; f.vx *= 0.65; f.vr = -f.vr * 0.6 + f.vx / 50; f.bounces++;
      w.events.push({ type: 'land', x: f.x + B / 2, y: ny + B, n: 1, speed: 120 });
      continue;
    }
    landGroup(w, f, k);
  }
}
// Se rompe todo el grupo en pedazos (golpe muy fuerte).
function breakGroup(w: World, f: Falling, speed: number) {
  for (const c of f.cells) {
    const x = f.x + (c.dx + 0.5) * B, y = f.y + (c.dy + 0.5) * B;
    shatter(w, x, y, c.mat, 6, 140 + speed * 0.4);
    if (c.mat === M.Barrel) w.events.push({ type: 'barrel', x, y });
  }
  w.events.push({ type: 'land', x: f.x + B / 2, y: f.y + B, n: f.cells.length, speed });
}
// Aterriza: se acomoda en la columna más cercana donde entra; lo que golpea fuerte se rompe (y queda como escombro).
function landGroup(w: World, f: Falling, k: number) {
  const tryCols = [Math.round(f.x / B), Math.floor(f.x / B), Math.ceil(f.x / B)];
  let baseX = -999, ny = 0;
  for (const bx of tryCols) {
    let y = Math.floor(f.y / B) * B;
    if (groupBlocked(w, f, bx * B, y)) { if (groupBlocked(w, f, bx * B, y - B)) continue; y -= B; }
    while (!groupBlocked(w, f, bx * B, y + B) && y < WORLD_H) y += B;
    baseX = bx; ny = y; break;
  }
  w.falling.splice(k, 1);
  const speed = Math.hypot(f.vy, f.vx * 0.6), tilted = Math.abs(f.rot) > 0.18;
  if (baseX === -999) { breakGroup(w, f, speed); return; }
  const baseY = Math.round(ny / B);
  let broke = 0;
  for (const c of f.cells) {
    const cx = baseX + c.dx, cy = baseY + c.dy;
    if (!inside(cx, cy) || MATS[w.mat[idx(cx, cy)]].solid) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 5, 200); broke++; continue; }
    const hit = (speed / 320) * (0.6 + w.rand() * 0.8);
    const hp = c.hp - hit;
    // lo que golpea fuerte se rompe (más si venía volcado); lo demás queda como escombro (ruinas)
    const smash = (speed > 260 && w.rand() < 0.5) || (tilted && speed > 180 && w.rand() < 0.35) || (c.mat === M.Barrel && speed > 300);
    if (hp <= 0 || smash) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 6, 140 + speed * 0.45); broke++; if (c.mat === M.Barrel) w.events.push({ type: 'barrel', x: cx * B + B / 2, y: cy * B + B / 2 }); continue; }
    const i = idx(cx, cy);
    const keep = c.mat === M.Barrel || c.mat === M.Crate || c.mat === M.Metal || c.mat === M.Spikes || c.mat === M.SpikesDown ? c.mat : speed > 200 ? M.Rubble : c.mat;
    w.mat[i] = keep; w.hp[i] = keep === M.Rubble ? Math.min(MATS[M.Rubble].hp, hp) : hp; w.burn[i] = c.burn; w.dir[i] = c.dir;
    if (keep === M.Laser) w.lasers.push({ cell: i, dir: c.dir as 0 | 1 | 2 | 3, phase: 0 });
    touch(w, cx, cy);
    // golpea lo que está abajo
    if (speed > 220 && inside(cx, cy + 1)) damageCell(w, cx, cy + 1, speed / 650, 180);
  }
  w.events.push({ type: 'land', x: (baseX + 0.5) * B, y: (baseY + 1) * B, n: f.cells.length, speed: speed + broke * 10, spikes: f.cells.some(c => c.mat === M.SpikesDown) });
  w.version++; w.supportDirty = true;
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
    w.hp[i] -= dt * 0.07;
    // contagia a los vecinos que se queman
    if (w.rand() < dt * 0.8) {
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
export const LASER_PERIOD = 5, LASER_WARN = 0.9, LASER_ON = 1.7, LASER_RANGE = 9;
// Estado de un láser: 0 apagado, 1 avisando, 2 disparando.
export function laserState(l: LaserTrap, t: number): 0 | 1 | 2 {
  const p = (t + l.phase) % LASER_PERIOD;
  return p < LASER_WARN ? 1 : p < LASER_WARN + LASER_ON ? 2 : 0;
}
// El rayo del láser: desde la cara del emisor hasta el primer bloque (o el alcance).
export function laserBeam(w: World, l: LaserTrap): { x0: number; y0: number; x1: number; y1: number } {
  const cx = l.cell % COLS, cy = (l.cell / COLS) | 0;
  const dx = l.dir === 0 ? -1 : l.dir === 1 ? 1 : 0, dy = l.dir === 2 ? 1 : l.dir === 3 ? -1 : 0;
  let k = 1;
  for (; k <= LASER_RANGE; k++) if (solidAt(w, cx + dx * k, cy + dy * k)) break;
  const x0 = cx * B + B / 2 + dx * B / 2, y0 = cy * B + B / 2 + dy * B / 2;
  return { x0, y0, x1: x0 + dx * (k - 1) * B + (dx ? dx * 0 : 0), y1: y0 + dy * (k - 1) * B };
}
