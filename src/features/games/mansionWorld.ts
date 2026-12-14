// Mansión: Otro Mundo — arma los pisos a partir de mansionData (siempre igual): casilleros, cuartos, puertas,
// escaleras, muebles, escondites y cosas para usar. También tiene la navegación (caminos) y el cálculo de lo
// que alumbra una luz (los rayos se cortan en las paredes, las puertas cerradas y los muebles altos).
import { CANDELABRAS, DOORS, FLOORS, NPC_PLACES, PLACES, STAIRS, START, THINGS, type FloorId, type Lock, type RoomKind } from './mansionData';

export const CELL = 6;
export const FLOOR = 0, WALL = 1, FURN = 2, DOOR = 3, VOID = 4;

export interface Room { idx: number; id: string; floor: FloorId; ch: string; name: string; kind: RoomKind; n?: number; cells: [number, number][]; x0: number; y0: number; x1: number; y1: number }
export interface Door { idx: number; floor: FloorId; tiles: [number, number][]; horiz: boolean; a: number; b: number; lock?: Lock; open: boolean; exit?: boolean }
export interface Stair { id: string; floor: FloorId; x: number; y: number; to: { floor: FloorId; x: number; y: number }; kind: string; lock?: Lock; label: string; up: boolean }
export type HideKind = 'armario' | 'cama' | 'cortina' | 'confesionario' | 'baul' | 'biombo';
export interface Furn { kind: string; x: number; y: number; w: number; h: number; solid: boolean; wall?: boolean; v: number; hide?: HideKind; tall?: boolean; room: number }
export interface Thing { id: string; kind: string; floor: FloorId; x: number; y: number; dialog: string; room: number }
export interface Floor {
  id: FloorId; name: string; short: string; w: number; h: number; cols: number; rows: number; grid: string[];
  tiles: Uint8Array; room: Int16Array; rooms: Room[]; doors: Door[]; stairs: Stair[]; furn: Furn[]; things: Thing[]; opaque: Uint8Array; candles: [number, number][];
}
export interface World { floors: Record<FloorId, Floor>; rooms: Room[]; roomById: Record<string, Room>; doors: Door[]; start: { floor: FloorId; x: number; y: number } }

const NEIGH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const OPEN_KINDS = new Set<RoomKind>(['corridor', 'hall', 'landing', 'stair', 'catacomb', 'garden']);
const TALL = new Set(['shelf', 'wardrobe', 'cupboard', 'clock', 'armor', 'statue', 'boiler', 'winerack', 'cabinet', 'confessional', 'biombo', 'curtain', 'hedge', 'pillar']);

export function buildWorld(): World {
  const rooms: Room[] = [], roomById: Record<string, Room> = {}, doors: Door[] = [];
  const floors = {} as Record<FloorId, Floor>;
  for (const def of FLOORS) {
    const rows = def.grid.length, cols = def.grid[0].length, w = cols * CELL + 1, h = rows * CELL + 1;
    const tiles = new Uint8Array(w * h).fill(WALL), room = new Int16Array(w * h).fill(-1);
    const at = (cx: number, cy: number) => (cx < 0 || cy < 0 || cx >= cols || cy >= rows ? '#' : def.grid[cy][cx]);
    const local: Record<string, Room> = {};
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const ch = at(cx, cy); if (ch === '#') continue;
      if (!local[ch]) {
        const rd = def.rooms[ch]; if (!rd) throw new Error(`Cuarto sin nombre ${def.id}:${ch}`);
        const r: Room = { idx: rooms.length, id: `${def.id}:${ch}`, floor: def.id, ch, name: rd.name, kind: rd.kind, n: rd.n, cells: [], x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
        rooms.push(r); local[ch] = r; roomById[r.id] = r;
      }
      const r = local[ch]; r.cells.push([cx, cy]);
      r.x0 = Math.min(r.x0, cx * CELL + 1); r.y0 = Math.min(r.y0, cy * CELL + 1); r.x1 = Math.max(r.x1, cx * CELL + CELL - 1); r.y1 = Math.max(r.y1, cy * CELL + CELL - 1);
    }
    const set = (x: number, y: number, ri: number) => { tiles[y * w + x] = FLOOR; room[y * w + x] = ri; };
    for (const r of Object.values(local)) {
      const corridor = r.kind === 'corridor' || r.kind === 'catacomb';
      for (const [cx, cy] of r.cells) {
        const x0 = cx * CELL, y0 = cy * CELL;
        if (corridor) {
          for (let y = 2; y <= 4; y++) for (let x = 2; x <= 4; x++) set(x0 + x, y0 + y, r.idx);
          if (at(cx + 1, cy) === r.ch) for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) set(x0 + x, y0 + y, r.idx);
          if (at(cx, cy + 1) === r.ch) for (let y = 4; y <= 8; y++) for (let x = 2; x <= 4; x++) set(x0 + x, y0 + y, r.idx);
        } else {
          for (let y = 1; y < CELL; y++) for (let x = 1; x < CELL; x++) set(x0 + x, y0 + y, r.idx);
          if (at(cx + 1, cy) === r.ch) for (let y = 1; y < CELL; y++) set(x0 + CELL, y0 + y, r.idx);
          if (at(cx, cy + 1) === r.ch) for (let x = 1; x < CELL; x++) set(x0 + x, y0 + CELL, r.idx);
          if (at(cx + 1, cy) === r.ch && at(cx, cy + 1) === r.ch && at(cx + 1, cy + 1) === r.ch) set(x0 + CELL, y0 + CELL, r.idx);
        }
      }
    }
    floors[def.id] = { id: def.id, name: def.name, short: def.short, w, h, cols, rows, grid: def.grid, tiles, room, rooms: Object.values(local), doors: [], stairs: [], furn: [], things: [], opaque: new Uint8Array(w * h), candles: [] };
  }
  // Puertas: en el medio del borde compartido entre los dos cuartos.
  const addDoor = (f: Floor, a: Room, b: Room, tilesD: [number, number][], horiz: boolean, lock?: Lock, exit = false) => {
    const d: Door = { idx: doors.length, floor: f.id, tiles: tilesD, horiz, a: a.idx, b: b.idx, lock, open: false, exit };
    d.open = !lock && OPEN_KINDS.has(a.kind) && OPEN_KINDS.has(b.kind);
    doors.push(d); f.doors.push(d);
    for (const [x, y] of tilesD) { f.tiles[y * f.w + x] = d.open ? FLOOR : DOOR; f.room[y * f.w + x] = a.idx; }
  };
  const stub = (f: Floor, r: Room, cx: number, cy: number, dx: number, dy: number) => { // pasillo angosto: une el centro de la celda con la puerta
    if (r.kind !== 'corridor' && r.kind !== 'catacomb') return;
    const x0 = cx * CELL, y0 = cy * CELL;
    for (let k = 2; k <= 5; k++) for (let o = 2; o <= 4; o++) {
      const x = dx ? (dx > 0 ? x0 + k + 1 : x0 + CELL - k - 1) : x0 + o, y = dy ? (dy > 0 ? y0 + k + 1 : y0 + CELL - k - 1) : y0 + o;
      if (x > x0 && x < x0 + CELL && y > y0 && y < y0 + CELL) { f.tiles[y * f.w + x] = FLOOR; f.room[y * f.w + x] = r.idx; }
    }
  };
  for (const dd of DOORS) {
    const a = roomById[dd.a], b = roomById[dd.b];
    if (!a || !b || a.floor !== b.floor) throw new Error(`Puerta mal: ${dd.a} ${dd.b}`);
    const f = floors[a.floor];
    const pairs: { ca: [number, number]; cb: [number, number] }[] = [];
    for (const ca of a.cells) for (const [dx, dy] of NEIGH) { const n: [number, number] = [ca[0] + dx, ca[1] + dy]; if (b.cells.some(c => c[0] === n[0] && c[1] === n[1])) pairs.push({ ca, cb: n }); }
    if (!pairs.length) throw new Error(`Cuartos no vecinos: ${dd.a} ${dd.b}`);
    pairs.sort((p, q) => p.ca[1] - q.ca[1] || p.ca[0] - q.ca[0]);
    const { ca, cb } = pairs[dd.pick ?? Math.floor((pairs.length - 1) / 2)];
    let tl: [number, number][], horiz: boolean;
    if (ca[1] === cb[1]) { const x = Math.max(ca[0], cb[0]) * CELL, y0 = ca[1] * CELL; tl = [[x, y0 + 3], [x, y0 + 4]]; horiz = false; }
    else { const y = Math.max(ca[1], cb[1]) * CELL, x0 = ca[0] * CELL; tl = [[x0 + 3, y], [x0 + 4, y]]; horiz = true; }
    stub(f, a, ca[0], ca[1], cb[0] - ca[0], cb[1] - ca[1]); stub(f, b, cb[0], cb[1], ca[0] - cb[0], ca[1] - cb[1]);
    addDoor(f, a, b, tl, horiz, dd.lock);
  }
  // La puerta principal: abajo del vestíbulo.
  { const f = floors.pb, v = roomById['pb:V'], cx = Math.round((v.x0 + v.x1) / 2); addDoor(f, v, v, [[cx - 1, v.y1 + 1], [cx, v.y1 + 1]], true, { flag: 'salida_abierta', text: 'La puerta principal no se mueve. Una fuerza la empuja desde afuera.' }, true); }
  // Lo de afuera: macizo negro.
  for (const f of Object.values(floors)) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    if (f.tiles[y * f.w + x] !== WALL) continue;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < f.w && yy < f.h && f.tiles[yy * f.w + xx] !== WALL && f.tiles[yy * f.w + xx] !== VOID) { near = true; break; } }
    if (!near) f.tiles[y * f.w + x] = VOID;
  }
  const spotIn = (id: string, fx: number, fy: number) => { const r = roomById[id]; if (!r) throw new Error(`Cuarto ${id}`); return { f: floors[r.floor], r, x: Math.round(r.x0 + (r.x1 - r.x0) * fx), y: Math.round(r.y0 + (r.y1 - r.y0) * fy) }; };
  // Escaleras.
  for (const s of STAIRS) {
    const A = spotIn(s.a.room, ...s.a.at), B = spotIn(s.b.room, ...s.b.at);
    const pa = nearestFree(A.f, A.x, A.y, A.r.idx), pb = nearestFree(B.f, B.x, B.y, B.r.idx);
    const ELEV: Record<FloorId, number> = { pb: 0, p1: 1, p2: 2, sot: -1, cat: -2, rit: -3 }, up = (from: FloorId, to: FloorId) => ELEV[to] > ELEV[from];
    A.f.stairs.push({ id: `${s.id}:a`, floor: A.f.id, x: pa[0], y: pa[1], to: { floor: B.f.id, x: pb[0], y: pb[1] }, kind: s.kind, lock: s.lockA, label: s.label[0], up: up(A.f.id, B.f.id) });
    B.f.stairs.push({ id: `${s.id}:b`, floor: B.f.id, x: pb[0], y: pb[1], to: { floor: A.f.id, x: pa[0], y: pa[1] }, kind: s.kind, lock: s.lockB, label: s.label[1], up: up(B.f.id, A.f.id) });
  }
  // Cosas para usar.
  for (const th of THINGS) {
    const S = spotIn(th.room, ...th.at);
    const p = th.kind === 'exitdoor' ? [S.x, S.y] as [number, number] : nearestFree(S.f, S.x, S.y, S.r.idx);
    S.f.things.push({ id: th.id, kind: th.kind, floor: S.f.id, x: p[0], y: p[1], dialog: th.dialog, room: S.r.idx });
  }
  for (const c of CANDELABRAS) { const S = spotIn(c.room, ...c.at); S.f.candles.push(nearestFree(S.f, S.x, S.y, S.r.idx)); }
  // Lugares que los muebles no pueden tapar: alrededor de puertas, escaleras, cosas, objetos y personajes.
  const keep = new Map<FloorId, Set<number>>();
  for (const f of Object.values(floors)) keep.set(f.id, new Set());
  const guard = (f: Floor, x: number, y: number, r = 2) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) keep.get(f.id)!.add((y + dy) * f.w + x + dx); };
  for (const d of doors) for (const [x, y] of d.tiles) guard(floors[d.floor], x, y, 2);
  for (const f of Object.values(floors)) { for (const s of f.stairs) guard(f, s.x, s.y, 2); for (const th of f.things) guard(f, th.x, th.y, th.kind === 'piano' || th.kind === 'statues' || th.kind === 'portal' ? 3 : 1); for (const c of f.candles) guard(f, c[0], c[1], 1); }
  for (const p of [...PLACES, ...Object.values(NPC_PLACES), START]) { const S = spotIn(p.room, ...p.at); guard(S.f, S.x, S.y, 1); }
  for (const f of Object.values(floors)) furnish(f, keep.get(f.id)!);
  // Lo que corta la luz.
  for (const f of Object.values(floors)) refreshOpaque(f);
  const S = spotIn(START.room, ...START.at);
  return { floors, rooms, roomById, doors, start: { floor: S.f.id, x: S.x + 0.5, y: S.y + 0.5 } };
}

export function refreshOpaque(f: Floor) {
  for (let i = 0; i < f.tiles.length; i++) { const t = f.tiles[i]; f.opaque[i] = t === WALL || t === VOID || t === DOOR ? 1 : 0; }
  for (const fu of f.furn) if (fu.tall && fu.solid) for (let y = fu.y; y < fu.y + fu.h; y++) for (let x = fu.x; x < fu.x + fu.w; x++) f.opaque[y * f.w + x] = 1;
}

export function nearestFree(f: Floor, x: number, y: number, ri: number): [number, number] {
  let best: [number, number] = [x, y], bd = Infinity;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= f.w || yy >= f.h) continue;
    const i = yy * f.w + xx; if (f.tiles[i] !== FLOOR || f.room[i] !== ri) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [xx, yy]; }
  }
  return best;
}

// ── Muebles: cada tipo de cuarto tiene los suyos (el piano solo en el salón de música, el billar y el
// ajedrez solo en el salón de juegos, las galerías solo con pinturas y esculturas...).
type Piece = [kind: string, w: number, h: number, hide?: HideKind];
const TOP: Partial<Record<RoomKind, Piece[]>> = {
  guest: [['bed', 2, 2, 'cama'], ['wardrobe', 2, 1, 'armario'], ['dresser', 2, 1], ['fireplace', 3, 1]],
  bath: [['bathtub', 3, 1], ['sink', 1, 1]],
  music: [['harp', 1, 1], ['shelf', 2, 1], ['fireplace', 3, 1]],
  ballroom: [['fireplace', 3, 1], ['clock', 1, 1]],
  dining: [['cupboard', 2, 1, 'armario'], ['fireplace', 3, 1], ['cupboard', 3, 1]],
  kitchen: [['stove', 2, 1], ['cupboard', 2, 1, 'armario'], ['sinkk', 2, 1], ['stove', 2, 1]],
  library: [['shelf', 3, 1], ['shelf', 3, 1], ['shelf', 2, 1], ['shelf', 3, 1], ['fireplace', 3, 1]],
  archive: [['cabinet', 2, 1], ['shelf', 2, 1], ['cabinet', 2, 1]],
  games: [['shelf', 2, 1], ['clock', 1, 1], ['fireplace', 3, 1]],
  chapel: [['statue', 1, 1]],
  greenhouse: [['planter', 3, 1], ['planter', 2, 1]],
  service: [['cot', 1, 2], ['wardrobe', 2, 1, 'armario']],
  storage: [['shelfst', 3, 1], ['crate', 1, 1], ['cupboard', 2, 1, 'armario']],
  office: [['shelf', 3, 1], ['fireplace', 3, 1], ['shelf', 2, 1]],
  master: [['bigbed', 3, 2, 'cama'], ['wardrobe', 2, 1, 'armario'], ['vanity', 2, 1], ['fireplace', 3, 1]],
  lab: [['cabinet', 2, 1], ['jars', 2, 1], ['cabinet', 2, 1]],
  attic: [['trunk', 2, 1, 'baul'], ['covered', 2, 1], ['crate', 1, 1]],
  cellar: [['winerack', 3, 1], ['winerack', 3, 1], ['winerack', 2, 1]],
  boiler: [['boiler', 3, 1], ['pipes', 2, 1]],
  crypt: [['statue', 1, 1]],
  ossuary: [['bonepile', 2, 1], ['bonepile', 1, 1]],
  hall: [['clock', 1, 1], ['armor', 1, 1], ['statue', 1, 1]],
  landing: [['clock', 1, 1], ['armor', 1, 1]],
  corridor: [['console', 2, 1], ['armor', 1, 1], ['clock', 1, 1]],
};
const SIDE: Partial<Record<RoomKind, Piece[]>> = {
  guest: [['nightstand', 1, 1], ['chair', 1, 1], ['plant', 1, 1], ['desk', 1, 1], ['biombo', 1, 1, 'biombo']],
  bath: [['toilet', 1, 1], ['sink', 1, 1], ['towel', 1, 1]],
  music: [['chair', 1, 1], ['stand', 1, 1], ['curtain', 1, 1, 'cortina'], ['candelabra', 1, 1]],
  ballroom: [['chair', 1, 1], ['curtain', 1, 1, 'cortina'], ['candelabra', 1, 1], ['chair', 1, 1]],
  dining: [['chair', 1, 1], ['plant', 1, 1], ['candelabra', 1, 1]],
  kitchen: [['barrel', 1, 1], ['crate', 1, 1], ['sack', 1, 1]],
  library: [['armchair', 1, 1], ['globe', 1, 1], ['books', 1, 1], ['candelabra', 1, 1]],
  archive: [['books', 1, 1], ['crate', 1, 1]],
  games: [['chair', 1, 1], ['armchair', 1, 1], ['cuerack', 1, 1]],
  chapel: [['confessional', 1, 2, 'confesionario'], ['candelabra', 1, 1], ['statue', 1, 1]],
  greenhouse: [['plant', 1, 1], ['deadplant', 1, 1], ['pot', 1, 1]],
  service: [['chair', 1, 1], ['washstand', 1, 1], ['trunk', 1, 1]],
  storage: [['crate', 1, 1], ['barrel', 1, 1], ['covered', 1, 1], ['sack', 1, 1]],
  gallery: [['sculpture', 1, 1], ['candelabra', 1, 1], ['sculpture', 1, 1], ['bench', 1, 1]],
  office: [['armchair', 1, 1], ['globe', 1, 1], ['plant', 1, 1]],
  master: [['nightstand', 1, 1], ['armchair', 1, 1], ['curtain', 1, 1, 'cortina'], ['plant', 1, 1]],
  lab: [['gurney', 1, 2], ['jars', 1, 1], ['crate', 1, 1]],
  attic: [['crate', 1, 1], ['doll', 1, 1], ['rockinghorse', 1, 1], ['covered', 1, 1], ['trunk', 1, 1, 'baul']],
  cellar: [['barrel', 1, 1], ['barrel', 1, 1], ['crate', 1, 1]],
  boiler: [['pipes', 1, 1], ['coal', 1, 1]],
  crypt: [['coffin', 1, 2], ['candelabra', 1, 1]],
  catacomb: [['bones', 1, 1]],
  ossuary: [['bones', 1, 1], ['bonepile', 1, 1]],
  hall: [['plant', 1, 1], ['armor', 1, 1], ['bench', 1, 1], ['statue', 1, 1]],
  landing: [['plant', 1, 1], ['bench', 1, 1]],
  garden: [['deadplant', 1, 1], ['hedge', 1, 1], ['bench', 1, 1]],
};
const WALLDECO: Partial<Record<RoomKind, string[]>> = {
  guest: ['painting', 'window', 'mirror'], bath: ['mirror', 'window'], music: ['painting', 'window'], ballroom: ['mirror', 'window', 'painting'],
  dining: ['painting', 'window'], kitchen: ['pans', 'window'], library: ['painting'], archive: ['painting'], games: ['painting', 'antlers'],
  chapel: ['stainedglass'], greenhouse: ['window'], service: ['window', 'cross'], storage: [], gallery: ['painting', 'painting', 'portrait'],
  office: ['painting', 'portrait', 'window'], master: ['portrait', 'window', 'mirror'], lab: ['chart', 'window'], attic: ['window'],
  cellar: [], boiler: ['torch'], crypt: ['torch'], catacomb: ['niche'], ossuary: ['skulls'], riddle: ['plaque'], ritual: ['torch', 'sigil'], portal: ['sigil'],
  hall: ['portrait', 'painting', 'window'], landing: ['portrait', 'painting'], corridor: ['painting', 'portrait', 'window', 'sconce'],
};
function furnish(f: Floor, keep: Set<number>) {
  const free = (x: number, y: number, w: number, h: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { const i = yy * f.w + xx; if (xx < 0 || yy < 0 || xx >= f.w || yy >= f.h || f.tiles[i] !== FLOOR || keep.has(i)) return false; }
    return true;
  };
  const put = (r: Room, kind: string, x: number, y: number, w: number, h: number, v: number, hide?: HideKind, solid = true) => {
    f.furn.push({ kind, x, y, w, h, solid, v, hide, tall: TALL.has(kind), room: r.idx });
    if (solid) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { f.tiles[yy * f.w + xx] = FURN; keep.add(yy * f.w + xx); }
  };
  const wallAt = (x: number, y: number) => { const t = f.tiles[y * f.w + x]; return t === WALL || t === VOID; };
  for (const r of f.rooms) {
    const rnd = rng(hashStr(r.id)), pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
    const v = r.n ?? Math.floor(rnd() * 8);
    // Adornos colgados en la pared de arriba.
    const deco = WALLDECO[r.kind] ?? [];
    if (deco.length) for (let x = r.x0; x <= r.x1; x += r.kind === 'gallery' ? 2 : 3) {
      if (wallAt(x, r.y0 - 1) && f.tiles[r.y0 * f.w + x] !== WALL && rnd() < (r.kind === 'gallery' ? 0.9 : r.kind === 'corridor' ? 0.35 : 0.55)) f.furn.push({ kind: pick(deco), x, y: r.y0 - 1, w: 1, h: 1, solid: false, wall: true, v: Math.floor(rnd() * 8), room: r.idx });
    }
    if (rnd() < 0.6) f.furn.push({ kind: 'cobweb', x: r.x0, y: r.y0, w: 1, h: 1, solid: false, v: 0, room: r.idx });
    if (rnd() < 0.5) f.furn.push({ kind: 'cobweb', x: r.x1, y: r.y0, w: 1, h: 1, solid: false, v: 1, room: r.idx });
    // Lo especial del medio de cada cuarto.
    const cx = Math.floor((r.x0 + r.x1) / 2), cy = Math.floor((r.y0 + r.y1) / 2), W = r.x1 - r.x0 + 1, H = r.y1 - r.y0 + 1;
    const center = (kind: string, w: number, h: number, solid = true, dx = 0, dy = 0) => { const x = cx - Math.floor(w / 2) + dx, y = cy - Math.floor(h / 2) + dy; if (solid ? free(x, y, w, h) : true) put(r, kind, x, y, w, h, v, undefined, solid); };
    switch (r.kind) {
      case 'dining': center('rug', Math.min(W - 4, 13), 5, false); center('longtable', Math.min(W - 6, 9), 2); break;
      case 'kitchen': center('ktable', 4, 2); break;
      case 'library': center('rug', 7, 5, false); center('table', 3, 2, true, 0, 1); break;
      case 'archive': center('table', 2, 2, true, 1, 1); break;
      case 'games': center('billiard', 5, 3, true, -4, 0); center('cardtable', 2, 2, true, 5, -2); break;
      case 'garden': center('path', W - 2, 3, false); break;
      case 'chapel': for (const dy of [-1, 1, 3]) for (const dx of [-6, 3]) { const x = cx + dx, y = cy + dy; if (free(x, y, 4, 1)) put(r, 'pew', x, y, 4, 1, v); } put(r, 'altar', cx - 2, r.y0, 5, 1, v); break;
      case 'ballroom': center('parquet', W - 2, H - 2, false); break;
      case 'guest': center('rug', Math.min(W - 6, 7), 3, false); break;
      case 'master': center('rug', 7, 4, false); break;
      case 'office': center('rug', 7, 4, false); center('desk2', 3, 2, true, 1, 0); break;
      case 'lab': center('optable', 3, 2); break;
      case 'hall': center('rug', 7, Math.min(H - 6, 9), false, 0, 1); break;
      case 'landing': center('rug', 7, 5, false); break;
      case 'gallery': center('runner', W - 4, 3, false); break;
      case 'crypt': for (const dx of [-5, -2, 1, 4]) { const x = cx + dx, y = cy + 1; if (free(x, y, 2, 3)) put(r, 'tombstone', x, y, 2, 3, v); } break;
      case 'ritual': center('pentagram', 9, 9, false); break;
      case 'portal': center('pentagram', 9, 7, false); break;
      case 'riddle': center('pentagram', 5, 5, false); break;
      case 'ossuary': center('bonepile', 2, 2); break;
      case 'greenhouse': center('flowerbed', 4, 2, true, -3, 0); center('flowerbed', 4, 2, true, 4, 0); break;
      case 'cellar': center('barrels', 3, 2); break;
      case 'attic': center('covered', 3, 2, true, -2, 0); break;
      case 'service': center('rug', 3, 2, false); break;
      default: break;
    }
    // Contra la pared de arriba.
    const top = TOP[r.kind] ?? [];
    for (let n = 0; n < Math.min(6, Math.ceil(W / 5)) && top.length; n++) {
      const [kind, w, h, hide] = pick(top), x = r.x0 + Math.floor(rnd() * Math.max(1, W - w + 1));
      let ok = free(x, r.y0, w, h);
      for (let xx = x; xx < x + w && ok; xx++) if (!wallAt(xx, r.y0 - 1)) ok = false;
      if (ok) put(r, kind, x, r.y0, w, h, v, hide);
    }
    // Contra los costados y la pared de abajo.
    const side = SIDE[r.kind] ?? [];
    for (let n = 0; n < Math.min(14, Math.ceil((W + H) / 3)) && side.length; n++) {
      const [kind, w, h, hide] = pick(side), s = Math.floor(rnd() * 3);
      const x = s === 0 ? r.x0 : s === 1 ? r.x1 - w + 1 : r.x0 + 1 + Math.floor(rnd() * Math.max(1, W - 2 - w));
      const y = s === 2 ? r.y1 - h + 1 : r.y0 + 1 + Math.floor(rnd() * Math.max(1, H - 2 - h));
      const wx = s === 0 ? x - 1 : s === 1 ? x + w : x, wy = s === 2 ? y + h : y;
      if (free(x, y, w, h) && wallAt(wx, wy)) put(r, kind, x, y, w, h, v, hide);
    }
    // Cosas tiradas en el piso (no tapan): papeles, vidrios, polvo, cabos de vela.
    const CLUTTER = r.kind === 'catacomb' || r.kind === 'ossuary' || r.kind === 'crypt' ? ['bones', 'dust', 'dust'] : r.kind === 'garden' ? ['leaves', 'leaves', 'dust'] : r.kind === 'gallery' ? ['dust'] : ['papers', 'glass', 'dust', 'stub', 'papers'];
    for (let n = 0; n < Math.ceil((W * H) / 60); n++) { const x = r.x0 + Math.floor(rnd() * W), y = r.y0 + Math.floor(rnd() * H); if (f.tiles[y * f.w + x] === FLOOR && !keep.has(y * f.w + x)) f.furn.push({ kind: pick(CLUTTER), x, y, w: 1, h: 1, solid: false, v: Math.floor(rnd() * 4), room: r.idx }); }
    if (rnd() < (r.kind === 'catacomb' || r.kind === 'cellar' || r.floor === 'rit' ? 0.8 : 0.25)) { const x = r.x0 + 1 + Math.floor(rnd() * Math.max(1, W - 2)), y = r.y0 + 1 + Math.floor(rnd() * Math.max(1, H - 2)); if (f.tiles[y * f.w + x] === FLOOR) f.furn.push({ kind: 'blood', x, y, w: 1, h: 1, solid: false, v: Math.floor(rnd() * 4), room: r.idx }); }
  }
  // Los que no tapan van abajo; los altos se dibujan por fila.
  f.furn.sort((a, b) => (a.solid ? 1 : 0) - (b.solid ? 1 : 0) || a.y + a.h - (b.y + b.h));
}

// ── Navegación: camino más corto (en casilleros) dentro de un piso. Las puertas cerradas sin llave se pueden
// abrir (los monstruos también las abren), las trabadas no.
export function walkable(f: Floor, x: number, y: number, doorsOk: (x: number, y: number) => boolean) {
  if (x < 0 || y < 0 || x >= f.w || y >= f.h) return false;
  const t = f.tiles[y * f.w + x];
  return t === FLOOR || (t === DOOR && doorsOk(x, y));
}
export function findPath(f: Floor, sx: number, sy: number, tx: number, ty: number, doorsOk: (x: number, y: number) => boolean, limit = 4000): [number, number][] | null {
  if (sx === tx && sy === ty) return [];
  const prev = new Map<number, number>(), q = [sy * f.w + sx]; prev.set(q[0], -1);
  const goal = ty * f.w + tx;
  for (let h = 0; h < q.length && q.length < limit; h++) {
    const c = q[h]; if (c === goal) break;
    const x = c % f.w, y = (c - x) / f.w;
    for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy, n = ny * f.w + nx; if (prev.has(n) || !walkable(f, nx, ny, doorsOk)) continue; prev.set(n, c); q.push(n); }
  }
  if (!prev.has(goal)) return null;
  const path: [number, number][] = [];
  for (let c = goal; c !== -1 && c !== sy * f.w + sx; c = prev.get(c)!) path.push([c % f.w, Math.floor(c / f.w)]);
  return path.reverse();
}
// ¿Se ve de un punto al otro? (sin paredes, puertas cerradas ni muebles altos en el medio)
export function lineOfSight(f: Floor, x0: number, y0: number, x1: number, y1: number) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 3);
  for (let i = 1; i < n; i++) { const x = Math.floor(x0 + (x1 - x0) * i / n), y = Math.floor(y0 + (y1 - y0) * i / n); if (f.opaque[y * f.w + x]) return false; }
  return true;
}
// Lo que alumbra una luz: un polígono de rayos que se cortan en lo opaco (en casilleros).
export function lightPolygon(f: Floor, x: number, y: number, r: number, rays = 160, dir?: number, half?: number): [number, number][] {
  const pts: [number, number][] = [];
  const a0 = dir === undefined ? 0 : dir - half!, span = dir === undefined ? Math.PI * 2 : half! * 2, n = dir === undefined ? rays : Math.ceil(rays * span / (Math.PI * 2)) + 4;
  if (dir !== undefined) pts.push([x, y]);
  for (let i = 0; i <= n; i++) {
    const a = a0 + span * i / n, dx = Math.cos(a), dy = Math.sin(a);
    let t = 0;
    while (t < r) {
      t += 0.12;
      const px = x + dx * t, py = y + dy * t, tx = Math.floor(px), ty = Math.floor(py);
      if (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h || f.opaque[ty * f.w + tx]) { t += 0.35; break; } // la luz moja un poco la pared
    }
    pts.push([x + dx * Math.min(t, r), y + dy * Math.min(t, r)]);
  }
  return pts;
}
