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
// Lo que se cae. Un grupo grande puede estar girando sobre un borde (`piv`, corrección 14): se vuelca alrededor del punto
// (px, py) hacia `dir` (1 = horario), con ángulo `ang` y velocidad `w`; las celdas están en su posición sin girar.
export interface Pivot { px: number; py: number; dir: 1 | -1; ang: number; w: number; hinge: boolean }
export interface Falling { id: number; x: number; y: number; vx: number; vy: number; rot: number; vr: number; cells: FallCell[]; hit: Set<number>; flying: boolean; bounces: number; piv?: Pivot; tips?: number }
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
  stuck?: Set<number>; // (corrección 21) celdas de construcciones que quisieron volcarse y quedaron trabadas: no se vuelven a volcar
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
  return w;
}

// Sin láseres (corrección 6: donde iban queda un bloque de metal) ni pinches (corrección 8: donde iban, aire).
function cleanStage(w: World) {
  for (let i = 0; i < w.mat.length; i++) {
    if (w.mat[i] === M.Laser) { w.mat[i] = M.Metal; w.hp[i] = MATS[M.Metal].hp; w.dir[i] = 0; }
    else if (w.mat[i] === M.Spikes || w.mat[i] === M.SpikesDown) { w.mat[i] = M.Empty; w.hp[i] = 0; w.dir[i] = 0; }
  }
  w.lasers = [];
}

// ------------------------------------------------------------- Los 15 escenarios nuevos (corrección 11)
// Todos del mismo tamaño (COLS × ROWS). Construcciones bien armadas, como el escenario clásico: edificios macizos con
// marco, franjas de metal y ventanas, torres, pirámides de cajas, puentes y pocas plataformas flotantes. Nada de
// laberintos ni cuartos donde quede encerrada una máquina. En cada uno la mitad izquierda se arma con `both` y se copia
// espejada (lo que se dibuja en la columna 44 forma, con su espejo, el centro). Hay que respetar lo que aguanta cada
// material de costado (span) para que nada se caiga solo al empezar (lo controla la prueba).
interface Kit {
  put: (cx: number, cy: number, m: M, d?: number) => void;
  rect: (x0: number, y0: number, x1: number, y1: number, m: M) => void;
  burn: (cx: number, cy: number) => void;
  both: (f: (mx: (x: number) => number, side: 0 | 1) => void) => void;
  ground: (x0: number, x1: number, top: number, cap?: M) => void;
}
type Layout = (k: Kit) => void;
type Roof = 'none' | 'crates' | 'barrels' | 'torch' | 'antenna' | 'parapet' | 'tank';
interface Bld { y?: number; wall?: M; fill?: M; band?: number; win?: 'grid' | 'slit' | 'none'; roof?: Roof; cap?: M }
// ayudas para armar (todo en coordenadas de la mitad izquierda; y = la fila de abajo de la construcción)
const P = (k: Kit, mx: (x: number) => number) => {
  const R = (x0: number, y0: number, x1: number, y1: number, m: M) => k.rect(mx(x0), y0, mx(x1), y1, m);
  const at = (x: number, y: number, m: M) => k.put(mx(x), y, m);
  const fire = (x: number, y: number) => k.burn(mx(x), y);
  const torch = (x: number, y: number) => { at(x, y, M.Crate); fire(x, y); };
  // lo de arriba de un techo que va de x0 a x1 en la fila y
  const roof = (x0: number, x1: number, y: number, r: Roof) => {
    const w = x1 - x0 + 1;
    if (r === 'crates') { R(x0 + 1, y, x1 - 1, y, M.Crate); if (w >= 5) R(x0 + 2, y - 1, x1 - 2, y - 1, M.Crate); if (w >= 7) at(x0 + 3, y - 2, M.Barrel); }
    else if (r === 'barrels') { for (let x = x0; x <= x1; x += 2) at(x, y, M.Barrel); }
    else if (r === 'torch') { torch(x0, y); torch(x1, y); }
    else if (r === 'antenna') { const c = Math.floor((x0 + x1) / 2); R(c, y - 4, c, y, M.Metal); R(c - 1, y - 4, c + 1, y - 4, M.Metal); at(c, y - 5, M.Barrel); }
    else if (r === 'parapet') { for (let x = x0; x <= x1; x += 2) at(x, y, M.Concrete); }
    else if (r === 'tank') { R(x0 + 1, y - 1, x1 - 1, y, M.Metal); R(x0 + 2, y - 2, x1 - 2, y - 2, M.Barrel); }
  };
  // edificio macizo: relleno, marco a los costados, franjas de metal cada `band` filas, ventanas y techo
  const bld = (x0: number, wd: number, h: number, o: Bld = {}) => {
    const y = o.y ?? 26, top = y - h + 1, x1 = x0 + wd - 1, wall = o.wall ?? M.Concrete, fill = o.fill ?? M.Brick, band = o.band ?? 4;
    R(x0, top, x1, y, fill);
    if (o.win !== 'none' && wd >= 4) {
      const ww = o.win === 'slit' || wd < 7 ? 1 : 2;
      for (let r = top + 2; r + 1 <= y - 1; r += band) for (let x = x0 + 2; x + ww - 1 <= x1 - 2; x += ww + 2) R(x, r, x + ww - 1, r + 1, M.Empty);
    }
    for (let r = y - band; r > top; r -= band) R(x0, r, x1, r, M.Metal);
    R(x0, top, x0, y, wall); R(x1, top, x1, y, wall);
    R(x0, top, x1, top, o.cap ?? M.Metal);
    roof(x0, x1, top - 1, o.roof ?? 'none');
    return top;
  };
  return {
    R, at, fire, torch, roof, bld,
    // plataforma flotante con su generador antigravedad en el medio
    plat: (x0: number, x1: number, y: number, m: M = M.Concrete) => { R(x0, y, x1, y, m); at(Math.round((x0 + x1) / 2), y, M.Anchor); },
    // pirámide (de cajas u otro material) que se apoya en la fila y
    pyr: (x0: number, x1: number, y: number, m: M = M.Crate) => { while (x0 <= x1) { R(x0, y, x1, y, m); x0++; x1--; y--; } },
    // pirámide escalonada: escalones de `step` columnas y `rise` filas
    steps: (x0: number, x1: number, y: number, step: number, rise: number, m: M) => { while (x0 <= x1) { R(x0, y - rise + 1, x1, y, m); x0 += step; x1 -= step; y -= rise; } return y; },
    // puente de metal de x0 a x1 en la fila y; si es largo lleva generadores para no caerse
    bridge: (x0: number, x1: number, y: number, every = 0) => { R(x0, y, x1, y, M.Metal); if (every) for (let x = x0 + every; x < x1 - 1; x += every) at(x, y, M.Anchor); },
    // loma de tierra con capa arriba, en escalones de 2
    hill: (x0: number, x1: number, h: number, cap: M = M.Concrete) => { let y = 26; for (let s = 0; s < h; s++) { R(x0 + s * 2, y, x1 - s * 2, y, M.Dirt); y--; } R(x0 + (h - 1) * 2, y + 1, x1 - (h - 1) * 2, y + 1, cap); },
  };
};
const LAYOUTS: Layout[] = [
  // 1. Sector A-17: base militar. Búnker bajo en la punta, torre de vigilancia, cuartel de dos pisos y una antena
  // altísima de comunicaciones en el medio; dos plataformas flotantes con cajas arriba.
  k => {
    k.both(mx => {
      const { R, at, bld, pyr, plat, bridge } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      bld(1, 8, 4, { fill: M.Concrete, win: 'slit', roof: 'crates' });
      const t = bld(13, 3, 15, { wall: M.Metal, fill: M.Metal, win: 'none' }); R(12, t, 16, t, M.Metal); at(12, t - 1, M.Barrel); at(16, t - 1, M.Barrel); at(14, t - 1, M.Crate);
      bld(20, 9, 8, { fill: M.Brick, roof: 'barrels' });
      pyr(31, 36, 26); at(38, 26, M.Barrel); at(38, 25, M.Barrel);
      const a = bld(41, 4, 21, { wall: M.Metal, fill: M.Concrete, band: 5, win: 'slit', roof: 'antenna' }); R(39, a + 6, 44, a + 6, M.Metal); at(39, a + 5, M.Crate);
      plat(4, 9, 9); R(5, 7, 6, 8, M.Crate); at(8, 8, M.Barrel);
      plat(25, 31, 5, M.Metal); R(27, 3, 29, 4, M.Crate);
      bridge(16, 20, 18);
    });
  },
  // 2. Templo de los Condenados: zigurat enorme y ancho en el medio con un santuario y antorchas, columnas con
  // dintel, y torres de ladrillo altas en las puntas.
  k => {
    k.both(mx => {
      const { R, at, bld, steps, torch, plat, pyr } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      const t = bld(1, 5, 20, { wall: M.Brick, fill: M.Brick, win: 'slit', cap: M.Concrete }); at(1, t - 1, M.Crate); at(5, t - 1, M.Crate); at(3, t - 1, M.Barrel);
      R(10, 18, 11, 26, M.Concrete); R(15, 18, 16, 26, M.Concrete); R(9, 17, 17, 17, M.Brick); torch(9, 16); torch(17, 16); R(12, 16, 14, 16, M.Crate);
      pyr(19, 23, 26);
      const top = steps(26, 63, 26, 3, 2, M.Brick);
      R(41, top - 3, 44, top, M.Concrete); R(43, top - 2, 44, top - 2, M.Metal); at(44, top - 4, M.Barrel); torch(41, top - 4);
      R(29, 24, 30, 25, M.Empty); at(29, 25, M.Barrel); R(38, 19, 39, 20, M.Empty); at(39, 20, M.Crate);
      plat(17, 21, 7, M.Brick); R(18, 5, 19, 6, M.Crate); at(21, 6, M.Barrel);
    });
  },
  // 3. Pirámide del Faraón Robot: una pirámide lisa gigante en el medio (con cámara y tesoro), obeliscos finos y
  // altos, y un templo de columnas en las puntas.
  k => {
    k.both(mx => {
      const { R, at, bld, pyr, torch, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      bld(1, 11, 7, { wall: M.Concrete, fill: M.Brick, roof: 'barrels' }); R(3, 22, 9, 24, M.Empty); R(4, 22, 4, 24, M.Concrete); R(6, 22, 6, 24, M.Concrete); R(8, 22, 8, 24, M.Concrete); at(5, 24, M.Barrel); at(7, 24, M.Crate);
      R(15, 10, 16, 26, M.Brick); at(15, 9, M.Concrete); at(16, 9, M.Concrete); torch(15, 8);
      pyr(19, 23, 26); at(24, 26, M.Barrel); at(25, 26, M.Barrel); at(24, 25, M.Barrel); at(6, 19, M.Barrel); at(17, 26, M.Barrel);
      pyr(26, 63, 26, M.Brick);
      R(40, 21, 42, 23, M.Empty); R(40, 23, 42, 23, M.Crate); at(41, 22, M.Barrel);
      plat(6, 10, 6, M.Brick); R(7, 4, 8, 5, M.Crate);
    });
  },
  // 4. Estación Orbital Kepler: módulos sobre patas (se puede pasar por abajo), una aguja central altísima con anillos
  // y plataformas flotantes de carga.
  k => {
    k.both(mx => {
      const { R, at, bld, plat, roof } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      R(3, 19, 3, 26, M.Metal); R(10, 19, 10, 26, M.Metal); bld(2, 10, 5, { y: 18, wall: M.Metal, fill: M.Concrete, band: 9, roof: 'crates' });
      R(17, 13, 17, 26, M.Metal); R(23, 13, 23, 26, M.Metal); bld(16, 9, 4, { y: 12, wall: M.Metal, fill: M.Concrete, band: 9, roof: 'tank' });
      R(28, 23, 34, 26, M.Concrete); roof(28, 34, 22, 'barrels');
      const s = 4; R(42, s, 44, 26, M.Metal); R(43, s + 2, 44, 25, M.Concrete);
      for (const y of [9, 16, 22]) { R(39, y, 44, y, M.Metal); at(39, y - 1, M.Crate); }
      at(43, s - 1, M.Barrel);
      plat(29, 35, 8, M.Metal); R(31, 6, 33, 7, M.Crate);
      plat(6, 10, 7, M.Metal); at(7, 6, M.Barrel); at(9, 6, M.Crate);
    });
  },
  // 5. Fundición de la Tormenta: una nave industrial larga y baja, dos chimeneas altísimas, una grúa y una cinta
  // transportadora alta que va de la chimenea al horno del medio.
  k => {
    k.both(mx => {
      const { R, at, bld, bridge, torch, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      bld(1, 18, 6, { fill: M.Brick, band: 3, roof: 'none' }); R(3, 20, 6, 20, M.Crate); at(8, 20, M.Barrel); at(9, 20, M.Barrel); at(19, 26, M.Barrel); at(11, 20, M.Barrel); R(14, 20, 16, 20, M.Crate); R(15, 19, 15, 19, M.Crate);
      R(21, 5, 22, 26, M.Concrete); R(20, 5, 23, 5, M.Metal); torch(21, 4); torch(22, 4);
      R(27, 10, 27, 26, M.Metal); R(27, 10, 31, 10, M.Metal); at(31, 10, M.Anchor); R(31, 11, 31, 11, M.Metal); R(30, 12, 32, 12, M.Crate); at(31, 13, M.Barrel);
      const f = bld(36, 9, 11, { fill: M.Concrete, band: 5, roof: 'none' }); R(38, f - 3, 44, f - 1, M.Brick); R(40, f - 6, 41, f - 4, M.Concrete); torch(40, f - 7);
      bridge(23, 39, 12, 5);
      plat(6, 12, 9, M.Metal); R(8, 7, 10, 8, M.Crate);
    });
  },
  // 6. Colonia del Planeta Rojo: lomas de tierra roja con cúpulas (casas) encima, una torre de antena y un puente
  // alto entre las lomas del medio.
  k => {
    k.both(mx => {
      const { R, at, bld, hill, pyr, bridge, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Dirt);
      hill(0, 14, 4); bld(4, 7, 4, { y: 22, fill: M.Concrete, wall: M.Metal, win: 'slit', roof: 'crates' });
      R(18, 8, 18, 26, M.Metal); R(16, 8, 20, 8, M.Metal); at(16, 7, M.Barrel); at(20, 7, M.Barrel); R(17, 14, 19, 14, M.Metal);
      hill(26, 63, 6); bld(37, 8, 6, { y: 20, fill: M.Brick, roof: 'antenna' });
      pyr(22, 25, 26); bridge(19, 31, 11, 4); at(25, 10, M.Crate);
      plat(6, 11, 8, M.Metal); R(7, 6, 8, 7, M.Crate);
    });
  },
  // 7. Base Ártica X: estación baja y ancha con techos de hielo, muros de hielo, una torre de radar alta y un
  // laboratorio en el medio; plataformas de hielo flotando.
  k => {
    k.both(mx => {
      const { R, at, bld, plat, pyr, roof } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      bld(1, 15, 5, { fill: M.Concrete, wall: M.Metal, band: 9, roof: 'none' }); R(2, 21, 14, 21, M.Brick); roof(4, 12, 20, 'barrels');
      R(19, 23, 20, 26, M.Brick); R(19, 22, 21, 22, M.Brick);
      const r = bld(25, 4, 18, { fill: M.Metal, wall: M.Metal, win: 'slit', roof: 'none' }); R(23, r, 30, r, M.Metal); R(24, r - 2, 29, r - 1, M.Concrete); R(25, r - 1, 28, r - 1, M.Empty); at(26, r - 3, M.Barrel);
      bld(36, 9, 9, { fill: M.Concrete, roof: 'crates' }); pyr(33, 34, 26, M.Concrete);
      plat(6, 11, 10, M.Concrete); R(7, 9, 10, 9, M.Brick);
      plat(36, 42, 4, M.Concrete); at(37, 3, M.Barrel); R(39, 2, 40, 3, M.Crate);
    });
  },
  // 8. Neo-Tokio 2099: muchos rascacielos finos de alturas distintas, uno al lado del otro con calles en el medio,
  // carteles arriba y un puente aéreo entre los dos más altos.
  k => {
    k.both(mx => {
      const { at, bld, bridge, R } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      bld(1, 4, 9, { fill: M.Concrete, win: 'slit', roof: 'barrels' });
      bld(9, 5, 18, { fill: M.Metal, wall: M.Concrete, band: 3, roof: 'antenna' });
      bld(17, 4, 12, { fill: M.Concrete, win: 'slit', roof: 'crates' });
      bld(25, 6, 22, { fill: M.Concrete, wall: M.Metal, band: 3, roof: 'tank' });
      bld(34, 4, 7, { fill: M.Brick, roof: 'crates' });
      bld(40, 5, 14, { fill: M.Metal, wall: M.Concrete, band: 3, roof: 'none' }); R(40, 12, 44, 12, M.Crate); at(42, 11, M.Barrel);
      bridge(14, 24, 13, 5); R(6, 25, 7, 26, M.Crate); R(31, 26, 32, 26, M.Crate); at(32, 25, M.Crate); at(31, 25, M.Barrel);
    });
  },
  // 9. Cañón de los Mutantes: mesetas altas de tierra en las puntas que bajan en escalones hasta un barranco en el
  // medio; casitas y una torre arriba de las mesetas y un puente colgante muy alto que cruza el barranco.
  k => {
    k.both(mx => {
      const { R, at, bld, bridge, pyr, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Dirt);
      R(0, 16, 12, 26, M.Dirt); R(0, 16, 12, 16, M.Concrete); R(13, 20, 20, 26, M.Dirt); R(13, 20, 20, 20, M.Concrete); R(21, 23, 27, 26, M.Dirt); R(21, 23, 27, 23, M.Concrete);
      bld(2, 6, 5, { y: 15, fill: M.Brick, roof: 'barrels' });
      R(10, 6, 11, 15, M.Concrete); R(9, 6, 12, 6, M.Metal); at(9, 5, M.Crate); at(12, 5, M.Barrel);
      bld(15, 4, 4, { y: 19, fill: M.Concrete, roof: 'crates' }); pyr(23, 26, 22);
      R(34, 26, 44, 26, M.Empty); R(36, 26, 37, 26, M.Barrel); R(42, 26, 44, 26, M.Barrel);
      R(31, 6, 32, 26, M.Concrete); R(30, 6, 33, 6, M.Metal); at(30, 5, M.Crate);
      bridge(12, 29, 5, 6); bridge(34, 44, 6, 4);
      plat(18, 23, 9, M.Metal); R(19, 7, 20, 8, M.Crate);
    });
  },
  // 10. Ciudadela Tóxica: una muralla con almenas y portón en cada lado, una torre del homenaje altísima en el medio
  // y barriles tóxicos apilados entre la muralla y la torre.
  k => {
    k.both(mx => {
      const { R, at, bld, roof, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      bld(1, 5, 8, { fill: M.Concrete, roof: 'barrels' });
      R(9, 14, 15, 26, M.Concrete); R(11, 22, 13, 26, M.Empty); R(10, 21, 14, 21, M.Metal); roof(9, 15, 13, 'parapet');
      bld(16, 3, 10, { fill: M.Concrete, win: 'none', roof: 'torch' });
      R(18, 25, 20, 26, M.Crate); at(19, 24, M.Crate);
      R(22, 24, 26, 26, M.Barrel); R(23, 23, 25, 23, M.Barrel); at(24, 22, M.Barrel);
      bld(29, 6, 6, { fill: M.Brick, roof: 'crates' });
      const t = bld(39, 6, 23, { fill: M.Concrete, wall: M.Metal, band: 4, roof: 'none' }); R(37, t, 44, t, M.Concrete); roof(37, 44, t - 1, 'parapet'); at(43, t - 2, M.Barrel);
      plat(24, 30, 9, M.Concrete); R(26, 7, 28, 8, M.Barrel);
    });
  },
  // 11. Fábrica A-3: dos fábricas de varios pisos con ventanales, silos redondeados y una pasarela entre las fábricas;
  // el medio queda abierto con pilas de cajas.
  k => {
    k.both(mx => {
      const { R, at, bld, bridge, pyr, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27);
      bld(1, 10, 16, { fill: M.Brick, band: 4, roof: 'tank' });
      R(14, 14, 17, 26, M.Metal); R(15, 13, 16, 13, M.Metal); at(15, 12, M.Barrel); R(14, 18, 17, 18, M.Concrete);
      bld(21, 9, 15, { fill: M.Concrete, wall: M.Metal, band: 3, roof: 'crates' });
      bridge(11, 21, 11, 5);
      pyr(33, 40, 26); R(42, 24, 44, 26, M.Crate);
      plat(36, 42, 10, M.Metal); R(38, 8, 40, 9, M.Crate);
    });
  },
  // 12. Fortaleza de Hielo: un castillo: torre redonda en la punta, muralla con almenas y adarve, puerta con arco y un
  // torreón central muy alto con un puente de arcos que llega hasta él.
  k => {
    k.both(mx => {
      const { R, at, bld, roof, torch, pyr, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      const t = bld(1, 6, 21, { wall: M.Brick, fill: M.Brick, band: 6, win: 'slit', cap: M.Concrete }); R(0, t, 7, t, M.Concrete); roof(0, 7, t - 1, 'parapet'); at(3, t - 1, M.Barrel);
      R(8, 17, 17, 26, M.Brick); R(11, 22, 13, 26, M.Empty); R(12, 21, 12, 21, M.Empty); R(8, 17, 17, 17, M.Concrete); roof(8, 17, 16, 'parapet');
      pyr(20, 25, 26, M.Concrete); R(18, 25, 19, 26, M.Crate); at(9, 16, M.Crate); at(13, 16, M.Barrel); at(15, 16, M.Crate);
      plat(22, 28, 9); R(23, 7, 24, 8, M.Crate); at(27, 8, M.Barrel); at(31, 12, M.Barrel); at(35, 12, M.Barrel);
      const c = bld(38, 7, 24, { wall: M.Brick, fill: M.Brick, band: 6, win: 'slit', cap: M.Concrete }); roof(38, 44, c - 1, 'parapet'); at(44, c - 2, M.Barrel);
      R(28, 13, 37, 13, M.Brick); R(29, 14, 29, 26, M.Brick); R(33, 14, 33, 26, M.Brick); R(30, 17, 32, 26, M.Empty); torch(29, 12); at(33, 12, M.Crate);
    });
  },
  // 13. Hangar 9: un hangar enorme en el medio (techo largo sobre columnas, con naves de carga adentro), torre de
  // control en cada punta y escaleras de contenedores.
  k => {
    k.both(mx => {
      const { R, at, bld, pyr, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Metal);
      const t = bld(2, 4, 17, { fill: M.Metal, wall: M.Concrete, win: 'slit', roof: 'none' }); R(0, t - 3, 7, t - 1, M.Concrete); at(1, t - 2, M.Empty); at(6, t - 2, M.Empty); R(0, t - 4, 7, t - 4, M.Metal); at(3, t - 5, M.Barrel); at(0, t - 5, M.Barrel); at(7, t - 5, M.Barrel); at(17, 26, M.Barrel); at(18, 26, M.Barrel);
      R(11, 24, 16, 26, M.Crate); R(12, 22, 15, 23, M.Crate); R(13, 21, 14, 21, M.Crate);
      for (const x of [24, 30, 36, 42]) R(x, 12, x, 26, M.Metal);
      R(22, 11, 44, 11, M.Metal); R(23, 10, 44, 10, M.Concrete); R(26, 9, 44, 9, M.Concrete); R(30, 8, 44, 8, M.Metal);
      R(34, 23, 38, 26, M.Concrete); R(33, 24, 39, 24, M.Metal); at(36, 22, M.Barrel);
      pyr(42, 44, 26); pyr(26, 30, 26);
      plat(12, 18, 7, M.Metal); R(14, 5, 16, 6, M.Crate);
    });
  },
  // 14. Puerto Fantasma: muelles sobre pilotes con canales de agua en el medio, pilas de contenedores, grúas de
  // carga altas y un faro en la punta.
  k => {
    k.both(mx => {
      const { R, at, bld, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      const f = bld(1, 4, 22, { fill: M.Brick, wall: M.Concrete, band: 5, win: 'slit', roof: 'none' }); R(0, f - 1, 5, f - 1, M.Metal); at(2, f - 2, M.Crate); at(3, f - 2, M.Barrel);
      R(9, 22, 13, 26, M.Crate); R(10, 20, 12, 21, M.Crate); R(15, 24, 18, 26, M.Crate); at(16, 23, M.Barrel);
      R(22, 27, 24, 27, M.Empty); R(21, 23, 25, 23, M.Crate); R(21, 24, 21, 26, M.Crate); R(25, 24, 25, 26, M.Crate);
      R(29, 7, 29, 26, M.Metal); R(29, 7, 33, 7, M.Metal); at(33, 7, M.Anchor); at(33, 8, M.Metal); R(32, 9, 34, 9, M.Crate); at(33, 10, M.Barrel);
      R(37, 21, 44, 26, M.Crate); R(38, 19, 42, 20, M.Crate); R(37, 21, 44, 21, M.Metal); at(40, 18, M.Barrel);
      plat(9, 14, 11, M.Crate); at(10, 10, M.Barrel); at(13, 10, M.Barrel);
    });
  },
  // 15. Altar Maldito: un arco gigante en el medio con el altar arriba, columnas rotas de alturas distintas, una
  // escalinata y un mausoleo en cada punta.
  k => {
    k.both(mx => {
      const { R, at, bld, steps, torch, plat } = P(k, mx);
      k.ground(mx(0), mx(44), 27, M.Concrete);
      bld(1, 9, 9, { fill: M.Brick, wall: M.Concrete, roof: 'none' }); R(4, 23, 6, 26, M.Empty); R(3, 17, 7, 17, M.Crate); at(5, 16, M.Barrel); at(14, 18, M.Crate); at(18, 13, M.Crate); R(21, 21, 22, 21, M.Crate); at(22, 20, M.Barrel);
      R(13, 19, 14, 26, M.Concrete); R(17, 14, 18, 26, M.Concrete); R(21, 22, 22, 26, M.Concrete); at(13, 18, M.Crate); torch(17, 13);
      steps(25, 34, 26, 2, 2, M.Brick); at(29, 20, M.Barrel); at(30, 20, M.Crate);
      R(38, 8, 41, 26, M.Brick); R(38, 8, 44, 11, M.Concrete); R(42, 12, 44, 13, M.Concrete);
      R(37, 7, 44, 7, M.Concrete); torch(38, 6); at(43, 6, M.Barrel); R(40, 6, 41, 6, M.Crate);
      plat(7, 11, 7, M.Brick); R(8, 5, 9, 6, M.Crate);
    });
  },
];
// Dónde arrancan las máquinas de cada equipo: de su punta hacia el medio, en el primer piso firme (desde abajo) que
// tenga 3 bloques planos y mucho aire arriba, separadas para que entren. Nunca encerradas (corrección 10): desde ahí
// tiene que haber lugar abierto alrededor (camino de aire de 2 de alto hasta arriba, o un espacio grande), no una caja.
export const SPAWN_GAP = 4;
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
  // (también arriba de cajas o barriles: lo que importa es que quede en la punta)
  const standOn = (cx: number, cy: number) => { const m = w.mat[idx(cx, cy)]; return MATS[m].solid && m !== M.Rubble && m !== M.Anchor; };
  const spot = (c: number, top: number, clear: number): number => {
    for (let cy = 27; cy >= top; cy--) {
      // pie: el bloque del medio y al menos uno de al lado firmes; aire arriba en las 3 columnas
      let ok = inside(at(c), cy) && standOn(at(c), cy) && ((inside(at(c - 1), cy) && standOn(at(c - 1), cy)) || (inside(at(c + 1), cy) && standOn(at(c + 1), cy)));
      for (let d = -1; d <= 1 && ok; d++) for (let up = 1; up <= clear && ok; up++) if (solidAt2(at(c + d), cy - up)) ok = false;
      // lejos de las antorchas (que no arranque quemándose)
      for (let y = cy - 4; y <= cy && ok; y++) for (let x = at(c) - 2; x <= at(c) + 2 && ok; x++) if (inside(x, y) && w.burn[idx(x, y)] > 0) ok = false;
      if (ok && canEscape(w, at(c), cy)) return cy;
    }
    return -1;
  };
  // Siempre pegadas a su límite del escenario (corrección 13): columna por columna desde la punta (cada SPAWN_GAP), en lo
  // más bajo de esa columna que tenga aire arriba y salida (el piso o el techo de algo); si no hay, arriba de todo lo que
  // haya en esas columnas (una construcción, una plataforma flotante, una pila de cajas): ahí siempre hay cielo abierto.
  const used: [number, number][] = [];
  const free = (c: number) => used.every(([u]) => Math.abs(u - c) >= SPAWN_GAP);
  const topOf = (cx: number) => { let y = 0; while (y < ROWS - 1 && !solidAt2(cx, y)) y++; return y; };
  const hot = (cx: number, cy: number) => { for (let y = cy - 4; y <= cy; y++) for (let x = cx - 2; x <= cx + 2; x++) if (inside(x, y) && w.burn[idx(x, y)] > 0) return true; return false; };
  for (let c = 1; c <= 42 && used.length < n; c++) {
    if (!free(c)) continue;
    let cy = spot(c, 3, 4);
    if (cy < 0) { cy = Math.min(topOf(at(c - 1)), topOf(at(c)), topOf(at(c + 1))); if (cy < 4 || hot(at(c), cy)) cy = -1; }
    if (cy >= 0) used.push([c, cy]);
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
    const m = w.mat[idx(cx, cy)], k = 1 - d / rr;
    // (corrección 14: de las construcciones no salen pedazos volando; solo lo liviano: cajas, barriles y escombro)
    const light = m === M.Crate || m === M.Barrel || m === M.Rubble;
    if (!light || w.rand() > 0.95 * (0.35 + k)) continue;
    const ax = (ccx - x) / (d || 1), ay = (ccy - y) / (d || 1), v = (240 + radius * 4.2) * (0.45 + k * 0.75);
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
  return { ...w, mat: w.mat.slice(), hp: w.hp.slice(), burn: w.burn.slice(), dir: w.dir.slice(), chunkVer: w.chunkVer.slice(), falling: [], fragments: [], patches: [], lasers: w.lasers.slice(), events: [], lastHit: null, rand, stuck: w.stuck ? new Set(w.stuck) : undefined };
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
      // apoyado arriba de algo sostenido (y sano) queda sostenido aunque esté lejos del piso: lo aguanta lo de abajo (corrección 14)
      if (nc < cost[j] && (nc <= span || (add === 0 && weak === 0))) { cost[j] = nc; if (add + weak === 0) front.push(j); else dq.push(j); }
    };
    tryN(cx, cy - 1, 0); // lo de arriba se apoya en este
    tryN(cx - 1, cy, 1); tryN(cx + 1, cy, 1); tryN(cx, cy + 1, 1);
  }
  return cost;
}
// El equilibrio (corrección 14): cerca de donde se rompió algo, mira cada construcción que queda arriba de un corte. Si su
// centro de masa quedó afuera de lo que todavía la sostiene (por ejemplo, una torre sin la mitad de la base), se vuelca
// sobre el borde del apoyo hacia ese lado, entera.
function balanceCheck(w: World) {
  const hit = w.lastHit; if (!hit) return;
  w.lastHit = null;
  const hx = Math.floor(hit.x / B), hy = Math.floor(hit.y / B);
  const struct = (x: number, y: number) => { if (!inside(x, y)) return false; const m = w.mat[idx(x, y)]; return MATS[m].solid && m !== M.Bedrock && m !== M.Dirt; };
  for (let yc = Math.min(ROWS - 1, hy + 4); yc >= Math.max(2, hy - 2); yc--) {
    const seen = new Uint8Array(COLS * ROWS);
    for (let sx = hx - 7; sx <= hx + 7; sx++) {
      if (!struct(sx, yc - 1) || seen[idx(sx, yc - 1)]) continue;
      const body: number[] = [], st = [idx(sx, yc - 1)]; seen[st[0]] = 1;
      let big = false, anchored = false;
      while (st.length) {
        const j = st.pop()!; body.push(j);
        if (w.mat[j] === M.Anchor) anchored = true;
        if (body.length > 420) { big = true; break; }
        const x = j % COLS, y = (j / COLS) | 0;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y - 1], [x, y + 1]]) if (ny <= yc - 1 && struct(nx, ny) && !seen[idx(nx, ny)]) { seen[idx(nx, ny)] = 1; st.push(idx(nx, ny)); }
      }
      if (big || anchored || body.length < 4) continue;
      if (w.stuck && body.some(j => w.stuck!.has(j))) continue; // ya probó volcarse y quedó trabada (corrección 21)
      const inBody = new Set(body);
      let smin = Infinity, smax = -Infinity, sum = 0, pyMin = 0, pyMax = 0;
      for (const j of body) {
        const x = j % COLS, y = (j / COLS) | 0; sum += x + 0.5;
        if (y + 1 < ROWS && MATS[w.mat[idx(x, y + 1)]].solid && !inBody.has(idx(x, y + 1))) {
          if (x < smin) { smin = x; pyMin = y + 1; } else if (x === smin) pyMin = Math.max(pyMin, y + 1);
          if (x > smax) { smax = x; pyMax = y + 1; } else if (x === smax) pyMax = Math.max(pyMax, y + 1);
        }
      }
      if (smin === Infinity) continue; // suelto: eso lo resuelve el sostén
      const com = sum / body.length;
      let dir: 1 | -1 | 0 = 0;
      if (com > smax + 1 + 0.35) dir = 1; else if (com < smin - 0.35) dir = -1;
      if (!dir) continue;
      let minX = COLS, minY = ROWS; for (const j of body) { minX = Math.min(minX, j % COLS); minY = Math.min(minY, (j / COLS) | 0); }
      const f: Falling = { id: w.nextId++, x: minX * B, y: minY * B, vx: 0, vy: 0, rot: 0, vr: 0, cells: [], hit: new Set(), flying: false, bounces: 0, tips: 1,
        piv: dir > 0 ? { px: (smax + 1) * B, py: pyMax * B, dir: 1, ang: 0, w: 0.25, hinge: false } : { px: smin * B, py: pyMin * B, dir: -1, ang: 0, w: 0.25, hinge: false } };
      for (const j of body) {
        f.cells.push({ dx: j % COLS - minX, dy: ((j / COLS) | 0) - minY, mat: w.mat[j], hp: w.hp[j], burn: w.burn[j], dir: w.dir[j] });
        w.mat[j] = M.Empty; w.hp[j] = 0; w.burn[j] = 0; touch(w, j % COLS, (j / COLS) | 0);
      }
      w.falling.push(f); w.supportDirty = true;
      return;
    }
  }
}
export function updateSupport(w: World) {
  if (!w.supportDirty) return;
  w.supportDirty = false;
  balanceCheck(w);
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
    // Derrumbe realista (corrección 14): lo suelto cae por su peso, sin empujones al azar. Si sigue pegado de un solo
    // costado a algo firme (un voladizo que se cortó), gira hacia abajo sobre ese borde, como una bisagra.
    const inGroup = new Set(cells);
    let attL = -1, attR = -1;
    for (const j of cells) {
      const cx = j % COLS, cy = (j / COLS) | 0;
      if (inside(cx - 1, cy) && !inGroup.has(idx(cx - 1, cy)) && MATS[w.mat[idx(cx - 1, cy)]].solid && !loose[idx(cx - 1, cy)]) attL = Math.max(attL, cy);
      if (inside(cx + 1, cy) && !inGroup.has(idx(cx + 1, cy)) && MATS[w.mat[idx(cx + 1, cy)]].solid && !loose[idx(cx + 1, cy)]) attR = Math.max(attR, cy);
    }
    const fall: Falling = { id: w.nextId++, x: minX * B, y: minY * B, vx: 0, vy: 0, rot: 0, vr: 0, cells: [], hit: new Set(), flying: false, bounces: 0, tips: 0 };
    if (cells.length > 1 && (attL >= 0) !== (attR >= 0)) {
      // la bisagra: el borde de abajo del lado pegado
      let x0 = COLS, x1 = 0; for (const j of cells) { x0 = Math.min(x0, j % COLS); x1 = Math.max(x1, j % COLS); }
      fall.piv = attL >= 0 ? { px: x0 * B, py: (attL + 1) * B, dir: 1, ang: 0, w: 0.4, hinge: true } : { px: (x1 + 1) * B, py: (attR + 1) * B, dir: -1, ang: 0, w: 0.4, hinge: true };
    }
    for (const j of cells) {
      fall.cells.push({ dx: j % COLS - minX, dy: ((j / COLS) | 0) - minY, mat: w.mat[j], hp: w.hp[j], burn: w.burn[j], dir: w.dir[j] });
      if (w.mat[j] === M.Laser) w.lasers = w.lasers.filter(l => l.cell !== j);
      w.mat[j] = M.Empty; w.hp[j] = 0; w.burn[j] = 0; touch(w, j % COLS, (j / COLS) | 0);
    }
    // (corrección 25) si en realidad no puede caer ni girar (está trabado contra algo), se queda donde está: antes se
    // soltaba, chocaba enseguida, volvía a su lugar con un golpe y en la siguiente revisión se volvía a soltar, una y
    // otra vez (el escenario temblaba sin parar)
    if (groupBlocked(w, fall, fall.x, fall.y + 2) && (!fall.piv || pivotBlocked(w, fall, 0.05))) {
      for (const c of fall.cells) {
        const j = idx(minX + c.dx, minY + c.dy);
        w.mat[j] = c.mat; w.hp[j] = c.hp; w.burn[j] = c.burn; w.dir[j] = c.dir; touch(w, j % COLS, (j / COLS) | 0);
        if (c.mat === M.Laser) w.lasers.push({ cell: j, dir: c.dir as 0 | 1 | 2 | 3, phase: 0 });
        (w.stuck ??= new Set()).add(j);
      }
      continue;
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
// El centro (en el mundo) de una celda de un grupo que cae, teniendo en cuenta si está girando sobre un borde.
export function fallCellCenter(f: Falling, c: FallCell, ang = f.piv?.ang ?? 0): [number, number] {
  const x = f.x + (c.dx + 0.5) * B, y = f.y + (c.dy + 0.5) * B;
  if (!f.piv) return [x, y];
  const a = ang * f.piv.dir, cs = Math.cos(a), sn = Math.sin(a), rx = x - f.piv.px, ry = y - f.piv.py;
  return [f.piv.px + rx * cs - ry * sn, f.piv.py + rx * sn + ry * cs];
}
// ¿Choca el grupo girado `ang`? (se miran el centro y las cuatro esquinas, un poco adentro, de cada celda)
function pivotBlocked(w: World, f: Falling, ang: number) {
  const p = f.piv!, a = ang * p.dir, cs = Math.cos(a), sn = Math.sin(a), q = B * 0.36;
  for (const c of f.cells) {
    const x = f.x + (c.dx + 0.5) * B, y = f.y + (c.dy + 0.5) * B;
    for (const [ox, oy] of [[0, 0], [-q, -q], [q, -q], [-q, q], [q, q]]) {
      const rx = x + ox - p.px, ry = y + oy - p.py, X = p.px + rx * cs - ry * sn, Y = p.py + rx * sn + ry * cs;
      if (X < 0 || X >= WORLD_W || Y >= WORLD_H) return true;
      if (solidPoint(w, X, Y)) return true;
    }
  }
  return false;
}
// Termina el giro. Si llegó a 90°, queda acostado en la grilla y sigue cayendo desde ahí. Si algo lo frenó antes (otra
// construcción), queda apoyado así, inclinado, como una ruina (se ajusta a la grilla); después el sostén decide qué
// pedazo no aguanta y se cae. Devuelve true si el grupo ya quedó en la grilla.
function settlePivot(w: World, f: Falling): boolean {
  const p = f.piv!, full = Math.abs(p.ang) >= Math.PI / 2 - 0.03, a = full ? Math.PI / 2 : p.ang;
  if (!full && p.hinge && a < 0.3) {
    // una bisagra trabada al empezar: se desarma de a un bloque y cada uno cae derecho
    f.piv = undefined;
    for (const c of f.cells.slice(1)) w.falling.push({ id: w.nextId++, x: f.x + c.dx * B, y: f.y + c.dy * B, vx: 0, vy: 0, rot: 0, vr: 0, cells: [{ ...c, dx: 0, dy: 0 }], hit: new Set(), flying: false, bounces: 0, tips: 2 });
    f.x += f.cells[0].dx * B; f.y += f.cells[0].dy * B; f.cells = [{ ...f.cells[0], dx: 0, dy: 0 }]; f.tips = 2; f.vx = 0; f.vy = 0;
    return false;
  }
  const placed = new Map<number, FallCell>();
  for (const c of f.cells) {
    const [x, y] = fallCellCenter(f, c, a), cx = Math.floor(x / B), cy = Math.floor(y / B);
    if (!inside(cx, cy) || MATS[w.mat[idx(cx, cy)]].solid || placed.has(idx(cx, cy))) continue;
    placed.set(idx(cx, cy), c);
  }
  const speed = p.w * Math.max(B, Math.hypot(f.x + B - p.px, f.y + B - p.py));
  if (!full || placed.size === 0) {
    // (corrección 21) si casi no llegó a girar (quedó trabada enseguida), vuelve a su lugar sin golpe ni sacudón y queda
    // marcada para no volver a volcarse (lo mismo una ruina que quedó apoyada inclinada; si algo no aguanta, igual se
    // cae derecho por el sostén): antes se volcaba, se trababa y volvía a volcarse sin parar, y el escenario
    // temblaba todo el tiempo
    const barely = a < 0.15;
    for (const [i, c] of placed) { w.mat[i] = c.mat; w.hp[i] = barely ? c.hp : c.hp * 0.85; w.burn[i] = c.burn; w.dir[i] = c.dir; touch(w, i % COLS, (i / COLS) | 0); (w.stuck ??= new Set()).add(i); }
    if (!barely) w.events.push({ type: 'land', x: p.px, y: p.py, n: Math.min(6, placed.size), speed: Math.min(500, speed) });
    w.version++; w.supportDirty = true;
    return true;
  }
  let minX = COLS, minY = ROWS; for (const i of placed.keys()) { minX = Math.min(minX, i % COLS); minY = Math.min(minY, (i / COLS) | 0); }
  f.cells = [...placed].map(([i, c]) => ({ ...c, dx: i % COLS - minX, dy: ((i / COLS) | 0) - minY }));
  f.x = minX * B; f.y = minY * B; f.piv = undefined; f.rot = 0; f.vr = 0;
  // sale con la velocidad que traía el borde que cae (para abajo y un poco hacia el lado al que se volcó)
  f.vy = Math.min(700, speed * 0.7); f.vx = p.dir * Math.min(220, speed * 0.25);
  return false;
}
// ¿Se apoya parado o se vuelca? Mira dónde lo sostiene lo de abajo y dónde está su centro de masa: si el centro queda
// afuera de los apoyos, gira sobre el borde del apoyo hacia ese lado (corrección 14).
function tryTopple(w: World, f: Falling, y: number): boolean {
  if (f.cells.length < 2 || (f.tips ?? 0) >= 2) return false;
  const bx = Math.round(f.x / B), by = Math.round(y / B);
  const own = new Set(f.cells.map(c => (c.dx << 8) | c.dy));
  let cmin = Infinity, cmax = -Infinity, sx = 0, top = 0;
  for (const c of f.cells) {
    sx += c.dx + 0.5;
    if (own.has((c.dx << 8) | (c.dy + 1))) continue;
    const cx = bx + c.dx, cy = by + c.dy + 1;
    if (cy >= ROWS || (inside(cx, cy) && MATS[w.mat[idx(cx, cy)]].solid)) { if (c.dx < cmin) { cmin = c.dx; } if (c.dx > cmax) cmax = c.dx; top = Math.max(top, c.dy + 1); }
  }
  if (cmin === Infinity) return false;
  const com = sx / f.cells.length, margin = 0.15;
  let dir: 1 | -1 | 0 = 0, edge = 0;
  if (com > cmax + 1 + margin) { dir = 1; edge = cmax + 1; } else if (com < cmin - margin) { dir = -1; edge = cmin; }
  if (!dir) return false;
  f.x = bx * B; f.y = by * B;
  f.piv = { px: (bx + edge) * B, py: (by + top) * B, dir, ang: 0, w: 0.3 + Math.min(1.2, Math.abs(f.vy) / 600), hinge: false };
  f.vx = 0; f.vy = 0; f.tips = (f.tips ?? 0) + 1;
  return true;
}
export function stepFalling(w: World, dt: number) {
  for (let k = w.falling.length - 1; k >= 0; k--) {
    const f = w.falling[k];
    // girando sobre un borde: se acelera con la gravedad (más rápido cuanto más afuera está el peso)
    if (f.piv) {
      const p = f.piv;
      let cxm = 0, cym = 0; for (const c of f.cells) { const [x, y] = fallCellCenter(f, c); cxm += x; cym += y; }
      cxm /= f.cells.length; cym /= f.cells.length;
      const L = Math.max(B * 0.7, Math.hypot(cxm - p.px, cym - p.py)), lever = Math.max(0.15, Math.abs(cxm - p.px) / L);
      p.w += (G * 1.5 / L) * lever * dt;
      const next = p.ang + p.w * dt;
      if (next >= Math.PI / 2 || pivotBlocked(w, f, next)) { if (next >= Math.PI / 2) p.ang = Math.PI / 2; if (settlePivot(w, f)) w.falling.splice(k, 1); } else p.ang = next;
      continue;
    }
    f.vy = Math.min(1300, f.vy + G * 1.8 * dt); // (corrección 6: caídas más fuertes)
    f.vx *= Math.pow(f.flying ? 0.8 : 0.55, dt);
    f.rot += f.vr * dt;
    if (f.cells.length > 1) { f.rot = Math.max(-MAX_TILT, Math.min(MAX_TILT, f.rot)); }
    // de costado: si choca contra una pared, la golpea y rebota un poco
    if (Math.abs(f.vx) > 1) {
      const nx = f.x + f.vx * dt;
      if (groupBlocked(w, f, nx, f.y)) {
        const sp = Math.abs(f.vx);
        if (sp > 220) for (const c of f.cells) { const cx = Math.floor((f.x + (c.dx + (f.vx > 0 ? 1.5 : -0.5)) * B) / B), cy = Math.floor((f.y + (c.dy + 0.5) * B) / B); damageCell(w, cx, cy, sp / 900, 160); }
        if (f.flying && sp > 380 && f.cells.length === 1 && f.cells[0].mat !== M.Metal) { breakGroup(w, f, sp); w.falling.splice(k, 1); continue; }
        f.vx = -f.vx * 0.2; f.vr *= -0.5;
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
    // apoyado: ¿queda parado o se vuelca sobre el borde de lo que lo sostiene?
    let restY = Math.floor(f.y / B) * B;
    while (!groupBlocked(w, f, Math.round(f.x / B) * B, restY + B) && restY < WORLD_H) restY += B;
    if (!f.flying && tryTopple(w, f, restY)) { const g0 = f.cells.length; w.events.push({ type: 'land', x: f.x + B, y: restY + B, n: Math.min(3, g0), speed: 60 }); continue; }
    landGroup(w, f);
  }
}
// (corrección 21) Seguro: lo que siga cayendo después de mucho tiempo (algo que se trabó y no termina de apoyarse) se
// deshace en escombros sin sacudón, para que la partida siga.
export function forceSettle(w: World) {
  for (const f of w.falling) for (const c of f.cells) { const [x, y] = fallCellCenter(f, c); shatter(w, x, y, c.mat, 3, 60); }
  w.falling = []; w.supportDirty = true;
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
function landGroup(w: World, f: Falling) {
  const tryCols = [Math.round(f.x / B), Math.floor(f.x / B), Math.ceil(f.x / B)];
  let baseX = -999, ny = 0;
  for (const bx of tryCols) {
    let y = Math.floor(f.y / B) * B;
    if (groupBlocked(w, f, bx * B, y)) { if (groupBlocked(w, f, bx * B, y - B)) continue; y -= B; }
    while (!groupBlocked(w, f, bx * B, y + B) && y < WORLD_H) y += B;
    baseX = bx; ny = y; break;
  }
  const speed = Math.hypot(f.vy, f.vx * 0.6);
  if (baseX !== -999 && speed < 80 && Math.abs(ny - f.y) < B * 0.5) {
    // No llegó a caer: se apoya en algo que no lo aguanta (corrección 14). Si lo de abajo está dañado, el peso lo aplasta
    // y sigue cayendo; si no, el grupo se desmorona de a un bloque (cada uno cae derecho).
    const by = Math.round(ny / B), own = new Set(f.cells.map(c => (c.dx << 8) | c.dy));
    let crushed = 0;
    for (const c of f.cells) {
      if (own.has((c.dx << 8) | (c.dy + 1))) continue;
      const cx = baseX + c.dx, cy = by + c.dy + 1;
      if (!inside(cx, cy)) continue;
      const m = w.mat[idx(cx, cy)];
      if (MATS[m].solid && m !== M.Bedrock && w.hp[idx(cx, cy)] / MATS[m].hp < 0.6) { destroyCell(w, cx, cy, 120, 1); crushed++; }
    }
    if (crushed) { f.x = baseX * B; f.y = by * B; f.vy = 40; return; }
    if (f.cells.length > 1) {
      for (const c of f.cells.slice(1)) w.falling.push({ id: w.nextId++, x: baseX * B + c.dx * B, y: by * B + c.dy * B, vx: 0, vy: 40, rot: 0, vr: 0, cells: [{ ...c, dx: 0, dy: 0 }], hit: new Set(), flying: false, bounces: 0, tips: 2 });
      f.x = baseX * B + f.cells[0].dx * B; f.y = by * B + f.cells[0].dy * B; f.cells = [{ ...f.cells[0], dx: 0, dy: 0 }]; f.tips = 2; f.vy = 40;
      return;
    }
  }
  w.falling.splice(w.falling.indexOf(f), 1);
  if (baseX === -999) { breakGroup(w, f, speed); return; }
  const baseY = Math.round(ny / B);
  let broke = 0;
  for (const c of f.cells) {
    const cx = baseX + c.dx, cy = baseY + c.dy;
    if (!inside(cx, cy) || MATS[w.mat[idx(cx, cy)]].solid) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 5, 200); broke++; continue; }
    // (corrección 14) el golpe lo sienten sobre todo los bloques de abajo; el grupo queda armado y solo se rompe algo si
    // cae muy fuerte (las cajas y los barriles son más frágiles)
    const bottom = !f.cells.some(o => o.dx === c.dx && o.dy === c.dy + 1);
    const hit = speed < 300 ? 0 : (speed / (bottom ? 1200 : 3000)) * (0.7 + w.rand() * 0.6);
    const hp = c.hp - hit;
    const frail = c.mat === M.Crate || c.mat === M.Barrel || c.mat === M.Rubble;
    const smash = (bottom && speed > (frail ? 600 : 950) && w.rand() < 0.35) || (c.mat === M.Barrel && speed > 600);
    if (hp <= 0 || smash) { shatter(w, cx * B + B / 2, cy * B + B / 2, c.mat, 6, 140 + speed * 0.45); broke++; if (c.mat === M.Barrel) w.events.push({ type: 'barrel', x: cx * B + B / 2, y: cy * B + B / 2 }); continue; }
    const i = idx(cx, cy);
    const keep = c.mat === M.Barrel || c.mat === M.Crate || c.mat === M.Metal || c.mat === M.Spikes || c.mat === M.SpikesDown ? c.mat : bottom && speed > 560 ? M.Rubble : c.mat;
    w.mat[i] = keep; w.hp[i] = keep === M.Rubble ? Math.min(MATS[M.Rubble].hp, hp) : hp; w.burn[i] = c.burn; w.dir[i] = c.dir;
    if (keep === M.Laser) w.lasers.push({ cell: i, dir: c.dir as 0 | 1 | 2 | 3, phase: 0 });
    touch(w, cx, cy);
    // golpea lo que está abajo
    if (bottom && speed > 300 && inside(cx, cy + 1)) damageCell(w, cx, cy + 1, speed / 900, 180);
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
