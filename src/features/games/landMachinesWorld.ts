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
  stage: number; // cuál de los escenarios es (STAGES en landMachinesStages.ts)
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
export const STAGE_COUNT = 16;
export function buildStage(rand: () => number, stage = 0): World {
  const n = COLS * ROWS;
  const w: World = {
    mat: new Uint8Array(n), hp: new Float32Array(n), burn: new Float32Array(n), dir: new Uint8Array(n), seed: new Uint8Array(n),
    version: 0, chunkVer: new Uint32Array(CHUNK_COLS * CHUNK_ROWS), supportDirty: false, falling: [], fragments: [], patches: [], lasers: [], nextId: 1, stage, lastHit: null, events: [], rand,
  };
  for (let i = 0; i < n; i++) w.seed[i] = Math.floor(rand() * 256);
  const put = (cx: number, cy: number, m: M, d = 0) => { if (!inside(cx, cy)) return; const i = idx(cx, cy); w.mat[i] = m; w.hp[i] = MATS[m].hp; w.dir[i] = d; };
  const rect = (x0: number, y0: number, x1: number, y1: number, m: M) => { for (let y = y0; y <= y1; y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) put(x, y, m); };
  const burn = (cx: number, cy: number) => { w.burn[idx(cx, cy)] = 30; };
  const both = (f: (mx: (x: number) => number, side: 0 | 1) => void) => { f(x => x, 0); f(x => COLS - 1 - x, 1); };
  if (stage > 0) {
    rect(0, ROWS - 1, COLS - 1, ROWS - 1, M.Bedrock);
    const ground = (x0: number, x1: number, top: number, cap: M = M.Concrete) => { rect(x0, top, x1, ROWS - 2, M.Dirt); rect(x0, top, x1, top, cap); };
    LAYOUTS[stage - 1]({ put, rect, burn, both, ground });
    cleanStage(w);
    fillStage(w, stage, put);
    return w;
  }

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

  cleanStage(w);
  fillStage(w, stage, put);
  return w;
}

// ------------------------------------------------------------- Relleno (corrección 10)
// Para que no quede mucho espacio vacío (sobre todo arriba): se agregan, espejados, grupos flotantes con su generador
// antigravedad (plataformas con cosas encima, islas de tierra, torres colgantes, vigas largas, racimos colgados).
// Cada escenario usa sus propios tipos y materiales, así ninguno se parece a otro. Cada grupo se prueba: tiene que
// sostenerse solo, dejar aire alrededor (1 bloque) y 2 filas libres abajo, no tapar dónde arrancan las máquinas
// y no dejarlas encerradas (tienen que poder salir volando hasta arriba).
type FillKind = 'plat' | 'island' | 'hang' | 'tower' | 'beam' | 'mini';
interface FillStyle { kinds: FillKind[]; mats: M[]; top: M[]; cap: M }
const FILL: FillStyle[] = [
  { kinds: ['plat', 'beam', 'plat'], mats: [M.Concrete, M.Metal], top: [M.Crate, M.Barrel, M.Crate], cap: M.Concrete },
  { kinds: ['plat', 'beam', 'hang'], mats: [M.Metal, M.Concrete], top: [M.Crate, M.Crate, M.Barrel], cap: M.Concrete },
  { kinds: ['tower', 'island', 'hang'], mats: [M.Brick, M.Concrete], top: [M.Crate, M.Barrel], cap: M.Brick },
  { kinds: ['island', 'tower', 'island'], mats: [M.Brick, M.Concrete], top: [M.Crate, M.Brick, M.Barrel], cap: M.Brick },
  { kinds: ['beam', 'hang', 'beam'], mats: [M.Metal], top: [M.Crate, M.Barrel, M.Crate], cap: M.Metal },
  { kinds: ['hang', 'beam', 'tower'], mats: [M.Metal, M.Brick], top: [M.Barrel, M.Crate], cap: M.Metal },
  { kinds: ['island', 'plat', 'hang'], mats: [M.Metal, M.Concrete], top: [M.Crate, M.Barrel], cap: M.Concrete },
  { kinds: ['island', 'tower', 'plat'], mats: [M.Concrete, M.Brick], top: [M.Crate, M.Concrete, M.Barrel], cap: M.Concrete },
  { kinds: ['beam', 'plat', 'hang'], mats: [M.Metal, M.Concrete], top: [M.Crate, M.Crate, M.Barrel], cap: M.Metal },
  { kinds: ['island', 'tower', 'island'], mats: [M.Brick, M.Concrete], top: [M.Crate, M.Barrel, M.Brick], cap: M.Concrete },
  { kinds: ['hang', 'plat', 'hang'], mats: [M.Concrete, M.Metal], top: [M.Barrel, M.Barrel, M.Crate], cap: M.Concrete },
  { kinds: ['beam', 'plat', 'tower'], mats: [M.Metal], top: [M.Crate, M.Barrel], cap: M.Metal },
  { kinds: ['tower', 'island', 'beam'], mats: [M.Brick, M.Concrete], top: [M.Crate, M.Brick, M.Barrel], cap: M.Concrete },
  { kinds: ['plat', 'beam', 'plat'], mats: [M.Metal, M.Concrete], top: [M.Crate, M.Crate, M.Barrel], cap: M.Metal },
  { kinds: ['hang', 'plat', 'hang'], mats: [M.Crate, M.Metal], top: [M.Barrel, M.Crate], cap: M.Crate },
  { kinds: ['tower', 'island', 'tower'], mats: [M.Brick, M.Concrete], top: [M.Crate, M.Barrel, M.Brick], cap: M.Brick },
];
type Cell3 = [number, number, M];
function fillPiece(kind: FillKind, s: FillStyle, r: () => number): Cell3[] {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const out: Cell3[] = [], mat = pick(s.mats);
  const reach = Math.min(3, MATS[mat].span); // hasta dónde llega de costado desde el generador
  if (kind === 'mini') {
    // un generador chico con un bloque a cada lado y algo encima (para tapar los huecos que quedan)
    out.push([0, 1, mat], [1, 1, M.Anchor], [2, 1, mat], [1, 0, pick(s.top)]);
    if (r() < 0.6) out.push([0, 0, pick(s.top)]);
    if (r() < 0.4) out.push([2, 0, M.Barrel]);
    return out;
  }
  if (kind === 'plat' || kind === 'beam') {
    const half = kind === 'beam' ? Math.min(4, MATS[mat].span) : 1 + Math.floor(r() * reach), m = kind === 'beam' ? M.Metal : mat;
    const wid = half * 2 + 1, h = kind === 'beam' ? 1 : 1 + Math.floor(r() * 3);
    for (let x = 0; x < wid; x++) out.push([x, h, x === half ? M.Anchor : m]);
    // lo de arriba: una pila, una fila de barriles, una columna o una pirámide
    const style = Math.floor(r() * 4);
    if (style === 0) { for (let y = 1; y <= h; y++) for (let x = y - 1; x < wid - y + 1; x++) out.push([x, h - y, pick(s.top)]); }
    else if (style === 1) { for (let x = 0; x < wid; x += 2) out.push([x, h - 1, x % 4 ? M.Barrel : pick(s.top)]); }
    else if (style === 2) { const cx = r() < 0.5 ? 0 : wid - 1; for (let y = 1; y <= h; y++) out.push([cx, h - y, s.cap]); out.push([cx === 0 ? 1 : wid - 2, h - 1, pick(s.top)]); }
    else { for (let x = 1; x < wid - 1; x++) out.push([x, h - 1, pick(s.top)]); if (h > 1) out.push([half, h - 2, M.Barrel]); }
    return out.filter(([, y]) => y >= 0);
  }
  if (kind === 'island') {
    // isla de tierra (o del material del escenario) con una capa arriba y la punta para abajo
    const fill = mat === M.Brick ? M.Brick : M.Dirt, half = 2, top = 1 + Math.floor(r() * 2);
    for (let x = 0; x <= half * 2; x++) { for (let y = 0; y < top; y++) out.push([x, 1 + y, y === 0 ? s.cap : fill]); }
    const by = 1 + top;
    for (let x = 0; x <= half * 2; x++) out.push([x, by, x === half ? M.Anchor : fill]);
    out.push([half - 1, by + 1, fill], [half, by + 1, fill], [half + 1, by + 1, fill]);
    for (let x = 0; x <= half * 2; x++) if (r() < 0.55) out.push([x, 0, pick(s.top)]);
    return out;
  }
  if (kind === 'tower') {
    // torre flotante: base de 3 con el generador al medio, columna y algo arriba
    const h = 2 + Math.floor(r() * 3), m = mat;
    out.push([0, h + 1, m], [1, h + 1, M.Anchor], [2, h + 1, m]);
    for (let y = 1; y <= h; y++) out.push([1, y, m]);
    out.push([0, 1, r() < 0.5 ? m : pick(s.top)], [2, 1, pick(s.top)], [1, 0, pick(s.top)]);
    if (r() < 0.5) out.push([0, h, pick(s.top)]);
    return out;
  }
  // hang: racimo colgado de un generador (cadena de metal y cajas o barriles abajo)
  const len = 1 + Math.floor(r() * 2);
  out.push([1, 1, M.Anchor], [1, 0, pick(s.top)]);
  for (let y = 1; y <= len; y++) out.push([1, 1 + y, M.Metal]);
  const by = 1 + len;
  out.push([0, by, pick(s.top)], [2, by, pick(s.top)], [1, by + 1, len === 1 ? pick(s.top) : M.Barrel]);
  return out;
}
function fillStage(w: World, stage: number, put: (cx: number, cy: number, m: M) => void) {
  const style = FILL[stage % FILL.length];
  let s = (stage * 2654435761 + 97) >>> 0;
  const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 4294967296; };
  const empty = (cx: number, cy: number) => !inside(cx, cy) || w.mat[idx(cx, cy)] === M.Empty;
  // lo que queda libre para que arranquen las máquinas (y su lugar para salir)
  const reserved = new Uint8Array(COLS * ROWS), spawns: [number, number][] = [];
  for (const team of [0, 1] as const) for (const [cx, cy] of spawnCells(w, team, 5)) {
    spawns.push([cx, cy]);
    for (let y = cy - SPAWN_CLEAR; y < cy; y++) for (let x = cx - 2; x <= cx + 2; x++) if (inside(x, y)) reserved[idx(x, y)] = 1;
  }
  const tryPlace = (cells: Cell3[], ox: number, oy: number) => {
    let x0 = 99, x1 = -1, y1 = -1;
    for (const [dx, dy] of cells) { x0 = Math.min(x0, ox + dx); x1 = Math.max(x1, ox + dx); y1 = Math.max(y1, oy + dy); }
    if (x0 < 1 || x1 > 43 || oy < 1 || y1 + 2 >= ROWS - 1) return false;
    const mirrors = [(x: number) => x, (x: number) => COLS - 1 - x], gap = r() < 0.5 ? 0 : 1; // a veces pegado al de al lado
    for (const mx of mirrors) {
      for (const [dx, dy] of cells) for (let ey = -1; ey <= 1; ey++) for (let ex = -gap; ex <= gap; ex++) {
        const cx = mx(ox + dx + ex), cy = oy + dy + ey;
        if (!empty(cx, cy) || (inside(cx, cy) && reserved[idx(cx, cy)])) return false;
      }
      for (const [dx, dy] of cells) for (let k = 2; k <= 3; k++) { const cx = mx(ox + dx), cy = oy + dy + k; if (!empty(cx, cy) && !cells.some(([ax, ay]) => ax === dx && ay === dy + k)) return false; }
    }
    for (const mx of mirrors) for (const [dx, dy, m] of cells) put(mx(ox + dx), oy + dy, m);
    const cost = supportCost(w);
    let ok = cells.every(([dx, dy]) => mirrors.every(mx => cost[idx(mx(ox + dx), oy + dy)] !== Infinity));
    if (ok) ok = spawns.every(([cx, cy]) => canEscape(w, cx, cy));
    if (!ok) for (const mx of mirrors) for (const [dx, dy] of cells) { const i = idx(mx(ox + dx), oy + dy); w.mat[i] = M.Empty; w.hp[i] = 0; w.dir[i] = 0; }
    return ok;
  };
  // primero la parte de arriba (filas 1 a 9), después el resto del aire
  for (const [n, yMax, mini] of [[1400, 8, 0], [1000, 20, 0], [900, 20, 1]] as const) for (let k = 0; k < n; k++) {
    const kind: FillKind = mini ? 'mini' : style.kinds[Math.floor(r() * style.kinds.length)];
    const cells = fillPiece(kind, style, r);
    tryPlace(cells, 1 + Math.floor(r() * 42), 1 + Math.floor(r() * yMax));
  }
}
// Sin láseres (corrección 6: donde iban queda un bloque de metal) ni pinches (corrección 8: donde iban, aire).
function cleanStage(w: World) {
  for (let i = 0; i < w.mat.length; i++) {
    if (w.mat[i] === M.Laser) { w.mat[i] = M.Metal; w.hp[i] = MATS[M.Metal].hp; w.dir[i] = 0; }
    else if (w.mat[i] === M.Spikes || w.mat[i] === M.SpikesDown) { w.mat[i] = M.Empty; w.hp[i] = 0; w.dir[i] = 0; }
  }
  w.lasers = [];
}

// ------------------------------------------------------------- Los 15 escenarios nuevos (corrección 8)
// Todos del mismo tamaño (COLS × ROWS). En cada uno la mitad izquierda se arma con `both` y se copia espejada; el
// medio a veces aparte. Las plataformas flotantes tienen su generador antigravedad en el medio (`plat`); hay que
// respetar lo que aguanta cada material de costado (span) para que nada se caiga solo al empezar (lo controla la prueba).
interface Kit {
  put: (cx: number, cy: number, m: M, d?: number) => void;
  rect: (x0: number, y0: number, x1: number, y1: number, m: M) => void;
  burn: (cx: number, cy: number) => void;
  both: (f: (mx: (x: number) => number, side: 0 | 1) => void) => void;
  ground: (x0: number, x1: number, top: number, cap?: M) => void;
}
type Layout = (k: Kit) => void;
// ayudas para armar: plataforma flotante, pila de cajas y pirámide (todo en coordenadas de la mitad izquierda)
const P = (k: Kit, mx: (x: number) => number) => {
  const R = (x0: number, y0: number, x1: number, y1: number, m: M) => k.rect(mx(x0), y0, mx(x1), y1, m);
  const at = (x: number, y: number, m: M) => k.put(mx(x), y, m);
  return {
    R, at,
    plat: (x0: number, x1: number, y: number, m: M = M.Concrete) => { R(x0, y, x1, y, m); at(Math.round((x0 + x1) / 2), y, M.Anchor); },
    pyr: (x0: number, x1: number, y: number, m: M = M.Crate) => { while (x0 <= x1) { R(x0, y, x1, y, m); x0++; x1--; y--; } },
    fire: (x: number, y: number) => k.burn(mx(x), y),
  };
};
const LAYOUTS: Layout[] = [
  // 1. Sector A-17: bunkers y torres de vigilancia, plataformas en escalera hacia el medio
  k => {
    k.both(mx => {
      const { R, at, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(3, 23, 12, 26, M.Concrete); R(5, 24, 10, 26, M.Empty); R(2, 22, 13, 22, M.Metal); R(4, 21, 6, 21, M.Crate); at(11, 21, M.Barrel);
      R(15, 17, 17, 26, M.Metal); R(16, 19, 16, 24, M.Empty); R(14, 16, 18, 16, M.Metal); at(16, 15, M.Barrel);
      R(19, 25, 19, 26, M.Concrete); at(20, 26, M.Concrete);
      pyr(24, 27, 26); at(29, 26, M.Barrel); at(30, 26, M.Barrel);
      plat(3, 8, 12); R(4, 11, 5, 11, M.Crate); at(7, 11, M.Barrel);
      plat(12, 18, 8); R(14, 6, 15, 7, M.Crate); at(17, 7, M.Barrel);
      plat(22, 28, 14, M.Metal); at(23, 13, M.Barrel); at(27, 13, M.Barrel); R(25, 12, 25, 13, M.Crate);
      plat(31, 37, 10); R(32, 8, 33, 9, M.Crate); at(36, 9, M.Barrel);
      R(37, 26, 39, 26, M.Crate); at(38, 25, M.Crate);
      R(41, 7, 44, 7, M.Metal); at(44, 7, M.Anchor); R(43, 5, 44, 6, M.Crate); at(41, 6, M.Barrel);
    });
  },
  // 2. Templo de los Condenados: torres altas en las puntas, pilares con antorchas y un altar elevado en el medio
  k => {
    k.both(mx => {
      const { R, at, plat, pyr, fire } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(2, 7, 6, 26, M.Brick); R(3, 10, 5, 12, M.Empty); R(1, 6, 7, 6, M.Concrete); at(4, 5, M.Crate); fire(4, 5); at(2, 5, M.Barrel);
      R(7, 15, 9, 15, M.Concrete); at(8, 14, M.Crate); R(7, 21, 9, 21, M.Concrete); at(9, 20, M.Barrel);
      pyr(11, 15, 26);
      R(18, 19, 20, 26, M.Brick); at(19, 18, M.Crate); fire(19, 18);
      plat(11, 16, 18); R(12, 16, 13, 17, M.Crate); at(15, 17, M.Barrel);
      plat(14, 20, 9, M.Metal); R(16, 7, 18, 8, M.Crate);
      plat(23, 29, 13, M.Metal); at(24, 12, M.Barrel); at(25, 12, M.Barrel); at(28, 12, M.Crate);
      plat(31, 37, 6); R(33, 4, 35, 5, M.Crate);
      R(25, 25, 26, 26, M.Concrete); at(27, 26, M.Concrete);
      k.ground(mx(28), mx(44), 24); R(28, 25, 28, 26, M.Concrete);
      at(34, 23, M.Barrel); at(35, 23, M.Barrel); R(40, 23, 41, 23, M.Crate);
      plat(36, 42, 17); at(38, 16, M.Barrel); R(40, 15, 41, 16, M.Crate);
    });
  },
  // 3. Pirámide del Faraón Robot: una gran pirámide escalonada en el medio con una cámara, columnas y un templo chico
  k => {
    k.both(mx => {
      const { R, at, plat, pyr, fire } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(8, 20, 12, 26, M.Brick); R(10, 23, 10, 26, M.Empty); pyr(8, 12, 19); at(10, 16, M.Barrel);
      R(22, 19, 24, 26, M.Brick); R(22, 17, 23, 18, M.Crate); at(24, 18, M.Barrel);
      R(26, 26, 27, 26, M.Barrel);
      for (let i = 0; i < 7; i++) R(29 + i * 2, 26 - i, 44, 26 - i, i % 3 === 2 ? M.Concrete : M.Brick);
      R(43, 22, 44, 25, M.Empty); R(43, 21, 44, 21, M.Concrete); at(44, 25, M.Barrel);
      R(42, 18, 44, 19, M.Crate); at(44, 17, M.Crate); fire(44, 17);
      plat(1, 5, 12); R(2, 10, 3, 11, M.Crate); at(5, 11, M.Barrel);
      plat(9, 15, 8); R(11, 6, 13, 7, M.Crate);
      plat(15, 20, 15); at(16, 14, M.Barrel); R(18, 13, 19, 14, M.Crate);
      plat(26, 32, 5, M.Metal); R(28, 3, 30, 4, M.Crate); at(32, 4, M.Barrel);
      plat(35, 40, 11); at(36, 10, M.Barrel); R(38, 9, 39, 10, M.Crate);
    });
  },
  // 4. Estación Orbital Kepler: torre central hueca de tres pisos, dos torres laterales y muchas plataformas
  k => {
    k.both(mx => {
      const { R, at, plat, pyr, fire } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      R(4, 25, 8, 26, M.Metal); R(5, 24, 7, 24, M.Crate); at(4, 24, M.Barrel);
      pyr(13, 19, 26);
      R(25, 17, 29, 26, M.Brick); R(26, 19, 28, 22, M.Empty); R(24, 16, 30, 16, M.Metal); at(25, 15, M.Barrel); at(29, 15, M.Barrel); R(27, 14, 27, 15, M.Crate);
      R(39, 10, 44, 26, M.Metal); R(41, 12, 44, 14, M.Empty); R(41, 17, 44, 19, M.Empty); R(41, 22, 44, 26, M.Empty);
      R(39, 9, 44, 9, M.Metal); at(40, 8, M.Crate); fire(40, 8); at(43, 26, M.Barrel); at(42, 14, M.Crate);
      plat(2, 7, 9, M.Metal); R(3, 7, 4, 8, M.Crate); at(6, 8, M.Barrel);
      plat(9, 15, 14); R(11, 12, 12, 13, M.Crate); at(14, 13, M.Barrel);
      plat(16, 22, 7); R(18, 5, 19, 6, M.Crate); at(21, 6, M.Crate);
      plat(30, 36, 11, M.Metal); at(31, 10, M.Barrel); at(35, 10, M.Barrel); R(33, 9, 33, 10, M.Crate);
      plat(31, 36, 4); R(33, 2, 34, 3, M.Crate);
      R(33, 26, 34, 26, M.Barrel); at(35, 26, M.Crate);
    });
  },
  // 5. Fundición de la Tormenta: edificio con escalera, un puente alto sobre pilares que cruza todo y una grúa
  k => {
    k.both(mx => {
      const { R, at, plat, fire } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(0, 15, 8, 26, M.Concrete); R(2, 18, 6, 22, M.Empty); R(0, 14, 9, 14, M.Metal); R(2, 12, 3, 13, M.Crate); at(7, 13, M.Barrel);
      for (let i = 0; i < 5; i++) R(9 + i, 22 + i, 9 + i, 26, M.Concrete);
      R(15, 26, 17, 26, M.Barrel);
      R(22, 19, 23, 26, M.Metal); R(32, 19, 33, 26, M.Metal); R(42, 12, 44, 26, M.Metal);
      R(20, 18, 44, 18, M.Metal); R(24, 16, 25, 17, M.Crate); at(30, 17, M.Barrel); at(35, 17, M.Barrel); R(40, 16, 41, 17, M.Crate);
      R(40, 11, 44, 11, M.Metal); R(42, 9, 43, 10, M.Crate); fire(42, 9);
      at(6, 4, M.Anchor); R(5, 5, 7, 6, M.Crate);
      plat(12, 18, 8); R(14, 6, 15, 7, M.Crate); at(17, 7, M.Barrel);
      plat(25, 31, 11); at(26, 10, M.Barrel); R(28, 9, 30, 10, M.Crate);
      plat(33, 38, 5, M.Metal); R(35, 3, 36, 4, M.Crate);
      R(27, 26, 29, 26, M.Crate); at(28, 25, M.Crate); at(37, 26, M.Barrel); at(38, 26, M.Barrel);
    });
  },
  // 6. Colonia del Planeta Rojo: torres con balcones, andamios, un puente en escalera y barriles en fosas
  k => {
    k.both(mx => {
      const { R, at, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(1, 5, 5, 26, M.Metal); R(2, 8, 4, 12, M.Empty); R(2, 18, 4, 23, M.Empty); R(0, 4, 6, 4, M.Metal); at(2, 3, M.Barrel);
      R(6, 9, 8, 9, M.Concrete); at(7, 8, M.Crate); R(6, 17, 9, 17, M.Metal); R(7, 15, 8, 16, M.Crate);
      R(6, 12, 13, 12, M.Metal); at(12, 12, M.Anchor); at(11, 11, M.Barrel);
      R(10, 20, 10, 26, M.Metal); R(14, 20, 14, 26, M.Metal); R(9, 19, 15, 19, M.Concrete); R(11, 17, 12, 18, M.Crate); at(14, 18, M.Barrel);
      R(16, 27, 18, 27, M.Empty); R(16, 28, 18, 28, M.Barrel);
      pyr(19, 24, 26);
      R(27, 19, 27, 26, M.Metal); R(32, 19, 32, 26, M.Metal); R(26, 18, 33, 18, M.Concrete); at(28, 17, M.Barrel); R(30, 16, 31, 17, M.Crate);
      plat(17, 23, 9, M.Metal); R(19, 7, 20, 8, M.Crate); at(22, 8, M.Barrel);
      plat(20, 26, 14); at(21, 13, M.Barrel); R(24, 12, 25, 13, M.Crate);
      plat(33, 38, 11); R(35, 9, 36, 10, M.Crate); at(38, 10, M.Barrel);
      plat(37, 43, 21, M.Metal); at(39, 20, M.Barrel); at(40, 20, M.Barrel); R(42, 19, 42, 20, M.Crate);
      R(40, 27, 42, 27, M.Empty); R(40, 28, 42, 28, M.Barrel);
    });
  },
  // 7. Base Ártica X: suelo con zanjas, arcos de piedra y un puente largo de metal sostenido por generadores
  k => {
    k.both(mx => {
      const { R, at, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(6), 27); k.ground(mx(7), mx(9), 29); k.ground(mx(10), mx(17), 27); k.ground(mx(18), mx(20), 29); k.ground(mx(21), mx(44), 27);
      R(7, 28, 9, 28, M.Barrel);
      pyr(10, 13, 26, M.Concrete);
      R(14, 13, 17, 26, M.Brick); R(15, 22, 16, 25, M.Empty); R(13, 12, 17, 12, M.Metal);
      R(18, 12, 44, 12, M.Metal); at(22, 12, M.Anchor); at(30, 12, M.Anchor); at(38, 12, M.Anchor); at(44, 12, M.Anchor);
      R(22, 10, 23, 11, M.Crate); at(28, 11, M.Barrel); at(35, 11, M.Barrel); R(41, 10, 43, 11, M.Crate);
      R(23, 26, 24, 26, M.Barrel); pyr(30, 35, 26); R(40, 26, 44, 26, M.Concrete); pyr(41, 44, 25);
      plat(1, 6, 16); at(3, 15, M.Crate); at(5, 15, M.Barrel);
      plat(2, 7, 7); R(4, 5, 5, 6, M.Crate);
      plat(9, 14, 3, M.Metal); at(11, 2, M.Crate);
      plat(22, 28, 19); R(24, 17, 25, 18, M.Crate);
      plat(33, 39, 4); R(35, 2, 36, 3, M.Crate); at(38, 3, M.Barrel);
    });
  },
  // 8. Neo-Tokio 2099: bases con una terraza alta en las puntas y el medio abierto
  k => {
    k.both(mx => {
      const { R, at, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      R(1, 19, 7, 26, M.Metal); R(2, 21, 6, 24, M.Empty); R(12, 19, 12, 26, M.Metal); R(16, 19, 16, 26, M.Metal);
      R(0, 18, 17, 18, M.Concrete); R(8, 16, 10, 17, M.Crate); at(4, 17, M.Barrel); at(5, 17, M.Barrel); R(14, 17, 15, 17, M.Crate);
      R(0, 12, 7, 12, M.Metal); R(1, 13, 1, 17, M.Metal); R(7, 13, 7, 17, M.Metal); R(2, 10, 3, 11, M.Crate); at(6, 11, M.Barrel);
      R(18, 26, 22, 26, M.Crate); R(19, 25, 21, 25, M.Crate); at(20, 24, M.Crate); at(23, 26, M.Barrel);
      plat(7, 13, 8); R(9, 6, 11, 7, M.Crate);
      plat(15, 21, 4, M.Metal); R(17, 2, 18, 3, M.Crate); at(20, 3, M.Barrel);
      plat(22, 28, 12); at(23, 11, M.Crate); at(27, 11, M.Barrel);
      plat(34, 40, 8, M.Metal); R(36, 6, 37, 7, M.Crate);
    });
  },
  // 9. Cañón de los Mutantes: torre alta en cada punta, terreno escalonado y un barranco en el medio
  k => {
    k.both(mx => {
      const { R, at, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(13), 26); k.ground(mx(14), mx(26), 27); k.ground(mx(27), mx(39), 26); k.ground(mx(40), mx(44), 30);
      R(2, 9, 6, 25, M.Brick); R(4, 12, 4, 14, M.Empty); R(4, 19, 4, 21, M.Empty); R(1, 8, 7, 8, M.Concrete); at(2, 7, M.Barrel); at(3, 7, M.Barrel); at(6, 7, M.Crate);
      R(7, 16, 9, 16, M.Metal); at(8, 15, M.Crate); R(7, 11, 8, 11, M.Metal); at(8, 10, M.Barrel);
      R(16, 24, 19, 26, M.Concrete); R(17, 25, 18, 26, M.Empty); R(15, 23, 20, 23, M.Metal); pyr(16, 19, 22);
      R(21, 28, 23, 28, M.Barrel);
      R(30, 23, 34, 25, M.Concrete); R(29, 22, 35, 22, M.Brick); R(30, 21, 31, 21, M.Crate); at(34, 21, M.Barrel);
      R(37, 25, 39, 25, M.Crate); at(38, 24, M.Crate);
      plat(10, 14, 11); at(11, 10, M.Crate); at(13, 10, M.Barrel);
      plat(16, 22, 7); R(18, 5, 19, 6, M.Crate); at(21, 6, M.Barrel);
      plat(23, 27, 15); at(24, 14, M.Barrel); at(26, 14, M.Barrel);
      plat(32, 38, 10, M.Metal); R(34, 8, 36, 9, M.Crate);
      plat(39, 44, 18, M.Metal); at(41, 17, M.Crate);
    });
  },
  // 10. Ciudadela Tóxica: dos torres unidas por un puente muy alto, andamios y barriles enterrados
  k => {
    k.both(mx => {
      const { R, at, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      R(2, 4, 6, 26, M.Concrete); R(3, 6, 5, 9, M.Empty); R(3, 13, 5, 16, M.Empty); R(3, 20, 5, 25, M.Empty); R(1, 3, 7, 3, M.Metal); at(2, 2, M.Barrel);
      R(7, 10, 9, 10, M.Metal); at(8, 9, M.Barrel); R(7, 18, 9, 18, M.Metal); R(8, 16, 9, 17, M.Crate);
      R(7, 6, 44, 6, M.Metal); at(11, 6, M.Anchor); at(19, 6, M.Anchor); at(27, 6, M.Anchor); at(35, 6, M.Anchor); at(43, 6, M.Anchor);
      R(13, 4, 14, 5, M.Crate); at(17, 5, M.Barrel); at(25, 5, M.Barrel); R(27, 4, 28, 5, M.Crate); at(41, 5, M.Barrel);
      R(14, 22, 14, 26, M.Metal); R(18, 22, 18, 26, M.Metal); R(13, 21, 19, 21, M.Concrete); R(15, 19, 16, 20, M.Crate); at(18, 20, M.Barrel);
      R(25, 23, 25, 26, M.Metal); R(30, 23, 30, 26, M.Metal); R(24, 22, 31, 22, M.Concrete); at(26, 21, M.Crate); at(29, 21, M.Barrel);
      R(32, 25, 32, 26, M.Concrete); at(33, 26, M.Concrete);
      R(10, 29, 13, 29, M.Barrel); R(36, 29, 39, 29, M.Barrel);
      plat(9, 15, 14); at(10, 13, M.Barrel); R(12, 12, 13, 13, M.Crate);
      plat(20, 26, 12, M.Metal); R(22, 10, 24, 11, M.Crate);
      plat(33, 39, 16); at(34, 15, M.Barrel); at(35, 15, M.Barrel); R(37, 14, 38, 15, M.Crate);
      R(38, 26, 40, 26, M.Crate); at(39, 25, M.Barrel);
    });
  },
  // 11. Fábrica A-3: edificio de varios pisos, pasarela alta con generadores y un puente sobre un foso en el medio
  k => {
    k.both(mx => {
      const { R, at, plat, fire } = P(k, mx);
      k.ground(mx(0), mx(39), 27); k.ground(mx(40), mx(44), 30);
      R(0, 8, 8, 26, M.Concrete); R(1, 9, 7, 12, M.Empty); R(1, 14, 7, 18, M.Empty); R(1, 20, 7, 25, M.Empty);
      R(0, 8, 8, 8, M.Metal); R(1, 13, 7, 13, M.Metal); R(1, 19, 7, 19, M.Metal); R(2, 11, 3, 12, M.Crate); at(6, 18, M.Barrel); R(4, 24, 5, 25, M.Crate); at(1, 7, M.Barrel);
      R(12, 24, 14, 26, M.Metal); R(12, 23, 13, 23, M.Crate);
      R(28, 22, 31, 26, M.Metal); R(29, 24, 30, 26, M.Empty); R(28, 20, 29, 21, M.Crate); at(31, 21, M.Barrel);
      R(9, 9, 44, 9, M.Metal); at(13, 9, M.Anchor); at(21, 9, M.Anchor); at(29, 9, M.Anchor); at(37, 9, M.Anchor); at(44, 9, M.Anchor);
      R(13, 7, 14, 8, M.Crate); at(22, 8, M.Barrel); R(36, 7, 37, 8, M.Crate); at(42, 8, M.Crate); fire(42, 8);
      R(39, 25, 39, 26, M.Metal); R(39, 24, 44, 24, M.Metal); at(44, 24, M.Anchor); R(42, 22, 43, 23, M.Crate);
      R(18, 26, 19, 26, M.Barrel); R(35, 26, 36, 26, M.Barrel);
      plat(15, 21, 15); R(17, 13, 18, 14, M.Crate); at(20, 14, M.Barrel);
      plat(22, 28, 19); at(23, 18, M.Barrel); R(26, 17, 27, 18, M.Crate);
      plat(33, 38, 14, M.Metal); at(34, 13, M.Barrel); at(37, 13, M.Crate);
    });
  },
  // 12. Fortaleza de Hielo: torres en las puntas, un puente con arcos de lado a lado y fosos con barriles
  k => {
    k.both(mx => {
      const { R, at, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(7), 27); k.ground(mx(8), mx(10), 30); k.ground(mx(11), mx(19), 26); k.ground(mx(20), mx(22), 30); k.ground(mx(23), mx(44), 27);
      R(8, 29, 10, 29, M.Barrel); R(20, 29, 22, 29, M.Barrel);
      R(3, 8, 6, 26, M.Brick); R(4, 11, 5, 13, M.Empty); R(2, 7, 7, 7, M.Concrete); at(3, 6, M.Barrel); R(5, 5, 6, 6, M.Crate);
      R(7, 12, 9, 12, M.Concrete); at(8, 11, M.Crate); R(7, 18, 9, 18, M.Concrete); at(9, 17, M.Barrel);
      pyr(12, 17, 25, M.Concrete);
      R(19, 16, 19, 25, M.Brick); R(28, 16, 29, 26, M.Brick); R(36, 16, 37, 26, M.Brick); R(44, 16, 44, 26, M.Brick);
      R(18, 15, 44, 15, M.Metal); R(30, 13, 31, 14, M.Crate); at(21, 14, M.Barrel); at(40, 14, M.Barrel); R(42, 13, 43, 14, M.Crate);
      R(34, 26, 35, 26, M.Crate); at(35, 25, M.Crate); at(43, 26, M.Barrel); at(44, 26, M.Barrel);
      plat(9, 14, 7); R(11, 5, 12, 6, M.Crate);
      plat(22, 28, 9, M.Metal); R(24, 7, 26, 8, M.Crate);
      plat(31, 36, 4); at(32, 3, M.Barrel); at(35, 3, M.Barrel);
      plat(38, 43, 10); R(40, 8, 41, 9, M.Crate);
    });
  },
  // 13. Hangar 9: terrazas en las puntas sobre pilares, escalones, y plataformas sueltas en el medio
  k => {
    k.both(mx => {
      const { R, at, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      R(3, 18, 3, 26, M.Metal); R(9, 18, 9, 26, M.Metal); R(0, 17, 12, 17, M.Metal);
      R(4, 15, 6, 16, M.Crate); at(1, 16, M.Barrel); at(2, 16, M.Barrel); at(11, 16, M.Crate);
      R(3, 11, 3, 16, M.Metal); R(1, 10, 6, 10, M.Metal); R(3, 8, 4, 9, M.Crate);
      R(13, 21, 13, 26, M.Concrete); R(14, 23, 14, 26, M.Concrete); R(15, 25, 15, 26, M.Concrete);
      R(5, 26, 6, 26, M.Barrel);
      R(18, 25, 21, 26, M.Crate); R(19, 23, 20, 24, M.Crate); at(22, 26, M.Barrel);
      plat(17, 23, 14); R(19, 12, 20, 13, M.Crate); at(22, 13, M.Barrel);
      plat(26, 32, 8); R(28, 6, 29, 7, M.Crate);
      plat(28, 34, 19, M.Metal); R(35, 19, 38, 19, M.Metal); at(38, 19, M.Anchor); at(29, 18, M.Barrel); R(32, 17, 33, 18, M.Crate);
      plat(36, 42, 12, M.Metal); at(38, 11, M.Barrel); R(40, 10, 41, 11, M.Crate);
      R(32, 26, 34, 26, M.Crate); at(33, 25, M.Crate);
    });
  },
  // 14. Puerto Fantasma: muelles separados por canales y un andamio de cuatro pisos en el medio
  k => {
    k.both(mx => {
      const { R, at, plat, fire } = P(k, mx);
      k.ground(mx(0), mx(8), 27); k.ground(mx(9), mx(10), 31); k.ground(mx(11), mx(44), 27);
      R(13, 22, 13, 26, M.Metal); R(17, 22, 17, 26, M.Metal); R(12, 21, 18, 21, M.Concrete); at(13, 20, M.Barrel); at(14, 20, M.Barrel); R(16, 19, 17, 20, M.Crate);
      R(20, 26, 22, 26, M.Crate); at(21, 25, M.Crate); at(23, 26, M.Barrel);
      R(30, 25, 31, 26, M.Brick); R(37, 25, 38, 26, M.Brick); R(44, 25, 44, 26, M.Brick); R(30, 24, 44, 24, M.Concrete);
      R(31, 20, 31, 23, M.Metal); R(37, 20, 37, 23, M.Metal); R(44, 20, 44, 23, M.Metal); R(31, 19, 44, 19, M.Metal);
      R(37, 15, 37, 18, M.Metal); R(44, 15, 44, 18, M.Metal); R(34, 14, 44, 14, M.Metal);
      R(44, 10, 44, 13, M.Metal); R(40, 9, 44, 9, M.Metal);
      at(33, 23, M.Barrel); at(34, 23, M.Barrel); at(34, 18, M.Barrel); at(35, 18, M.Barrel); R(38, 12, 39, 13, M.Crate); R(41, 7, 42, 8, M.Crate); at(43, 8, M.Crate); fire(43, 8);
      at(26, 26, M.Barrel); at(27, 26, M.Barrel);
      plat(2, 7, 14); R(3, 12, 4, 13, M.Crate); at(6, 13, M.Barrel);
      plat(9, 15, 10, M.Metal); at(10, 9, M.Barrel); at(11, 9, M.Barrel);
      plat(19, 25, 6); R(21, 4, 22, 5, M.Crate);
      plat(22, 27, 15); R(23, 13, 24, 14, M.Crate); at(26, 14, M.Barrel);
    });
  },
  // 15. Altar Maldito: un arco enorme en el medio, un acueducto, ruinas escalonadas y torres en las puntas
  k => {
    k.both(mx => {
      const { R, at, plat, pyr, fire } = P(k, mx);
      k.ground(mx(0), mx(7), 27); k.ground(mx(8), mx(9), 30); k.ground(mx(10), mx(44), 27);
      R(8, 29, 9, 29, M.Barrel);
      R(3, 12, 7, 26, M.Brick); R(4, 15, 6, 17, M.Empty); R(2, 11, 8, 11, M.Concrete); at(3, 10, M.Crate); fire(3, 10); R(6, 9, 7, 10, M.Crate);
      pyr(10, 16, 26, M.Brick); at(13, 22, M.Barrel);
      R(18, 21, 18, 26, M.Brick); R(21, 21, 21, 26, M.Brick); R(24, 21, 24, 26, M.Brick); R(27, 21, 27, 26, M.Brick); R(18, 20, 27, 20, M.Concrete);
      R(22, 18, 24, 19, M.Crate); at(19, 19, M.Barrel); at(26, 19, M.Barrel);
      R(31, 8, 33, 26, M.Brick); R(31, 7, 44, 7, M.Concrete); at(38, 7, M.Anchor); at(43, 7, M.Anchor);
      at(32, 6, M.Crate); fire(32, 6); R(41, 5, 44, 6, M.Brick);
      R(43, 26, 44, 26, M.Crate); at(44, 25, M.Crate); at(37, 26, M.Barrel);
      plat(7, 13, 9); R(9, 7, 10, 8, M.Crate);
      plat(15, 21, 14); at(16, 13, M.Barrel); R(18, 12, 19, 13, M.Crate);
      plat(24, 30, 10); R(26, 8, 28, 9, M.Crate);
      plat(36, 42, 16, M.Metal); at(37, 15, M.Barrel); at(38, 15, M.Barrel); R(40, 14, 41, 15, M.Crate);
    });
  },
];
// Dónde arrancan las máquinas de cada equipo: de su punta hacia el medio, en el primer piso firme (desde abajo) que
// tenga 3 bloques planos y mucho aire arriba, separadas para que entren. Nunca encerradas (corrección 10): desde ahí
// tiene que haber lugar abierto alrededor (camino de aire de 2 de alto hasta arriba, o un espacio grande), no una caja.
const SPAWN_COLS = [1, 5, 8, 24, 28]; // (por si en algún escenario no alcanza el lugar)
export const SPAWN_GAP = 4, SPAWN_CLEAR = 6;
// ¿Puede salir de (cx, cy) (la máquina parada arriba del bloque cy) sin atravesar bloques? Sí, si llega hasta las
// primeras filas o si el lugar abierto donde está es grande (ESCAPE_ROOM celdas de aire de 2 de alto): no es una caja.
const ESCAPE_ROOM = 260;
export function canEscape(w: World, cx: number, cy: number): boolean {
  const air = (x: number, y: number) => y < 0 || (inside(x, y) && !MATS[w.mat[idx(x, y)]].solid);
  const pass = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS && air(x, y) && air(x, y - 1);
  if (!pass(cx, cy - 1)) return false;
  const seen = new Uint8Array(COLS * ROWS), stack = [idx(cx, cy - 1)]; seen[stack[0]] = 1;
  let n = 0;
  while (stack.length) {
    const i = stack.pop()!, x = i % COLS, y = (i / COLS) | 0;
    if (y <= 1 || ++n >= ESCAPE_ROOM) return true;
    for (const [nx, ny] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]]) {
      if (!pass(nx, ny)) continue;
      const j = idx(nx, ny); if (!seen[j]) { seen[j] = 1; stack.push(j); }
    }
  }
  return false;
}
// Las celdas (columna, fila del piso) donde arranca cada máquina.
export function spawnCells(w: World, team: 0 | 1, n: number): [number, number][] {
  const at = (c: number) => team === 0 ? c : COLS - 1 - c;
  const solidAt2 = (cx: number, cy: number) => inside(cx, cy) && MATS[w.mat[idx(cx, cy)]].solid;
  const standOn = (cx: number, cy: number) => { const m = w.mat[idx(cx, cy)]; return MATS[m].solid && m !== M.Barrel && m !== M.Crate && m !== M.Rubble && m !== M.Anchor; };
  const spot = (c: number, top: number, clear: number): number => {
    for (let cy = 27; cy >= top; cy--) {
      let ok = true;
      for (let d = -1; d <= 1 && ok; d++) {
        const cx = at(c + d);
        if (!inside(cx, cy) || !standOn(cx, cy)) ok = false;
        for (let up = 1; up <= clear && ok; up++) if (solidAt2(cx, cy - up)) ok = false;
      }
      if (ok && canEscape(w, at(c), cy)) return cy;
    }
    return -1;
  };
  // primero en el piso (filas 22 a 27) con mucho aire arriba; si no alcanza, también arriba de estructuras y con menos
  const used: [number, number][] = [];
  const free = (c: number) => used.every(([u]) => Math.abs(u - c) >= SPAWN_GAP);
  for (const [top, clear] of [[22, SPAWN_CLEAR], [22, 4], [6, SPAWN_CLEAR], [5, 4]]) for (let c = 1; c <= 42 && used.length < n; c++) {
    if (!free(c)) continue;
    const cy = spot(c, top, clear); if (cy >= 0) used.push([c, cy]);
  }
  // si todavía falta, lo primero firme desde arriba (con aire arriba) en una columna libre
  for (const c of [...SPAWN_COLS, ...Array.from({ length: 42 }, (_, i) => i + 1)]) {
    if (used.length >= n) break;
    if (!free(c)) continue;
    const cx = at(c); let cy = 4; while (cy < ROWS - 1 && !MATS[w.mat[idx(cx, cy)]].solid) cy++;
    if ([1, 2, 3, 4].every(u => !solidAt2(cx, cy - u)) && canEscape(w, cx, cy)) used.push([c, cy]);
  }
  used.sort((a, b) => a[0] - b[0]);
  return used.map(([c, cy]) => [at(c), cy]);
}
export function spawnPoints(w: World, team: 0 | 1, n: number): [number, number][] {
  return spawnCells(w, team, n).map(([cx, cy]) => [cx * B + B / 2, cy * B]);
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
