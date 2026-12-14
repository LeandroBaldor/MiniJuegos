// Mansión Umbral: la lógica (sin dibujo ni sonido). El mapa es un laberinto gigante de 12 × 10 cuartos
// (145 × 101 casilleros), armado siempre igual a partir de una semilla. Cada ala de la casa es una zona; entre
// zonas hay una sola puerta, cerrada, que se abre con lo que se consigue en las misiones.
import {
  DIALOG, DOCS, ENDINGS, ITEMS, MISSIONS, check, currentMission, entryNode,
  type DocId, type DlgNode, type Effect, type ItemId, type NpcId, type Option, type View,
} from './mansionStory';

export const ROOM_W = 12, ROOM_H = 10, GW = 12, GH = 10;
export const MAP_W = GW * ROOM_W + 1, MAP_H = GH * ROOM_H + 1;
export const SEED = 1891;
export const FLOOR = 0, WALL = 1, FURN = 2, GATE = 3;

export type Zone = 'V' | 'B' | 'C' | 'G' | 'K' | 'I' | 'S';
export const LAYOUT = [
  'KKKGGGGGGIII',
  'KKKGGGGGGIII',
  'KKKGGGGGGIII',
  'BBBBSSSSCCCC',
  'BBBBSSSSCCCC',
  'BBBBSSSSCCCC',
  'BBBBVVVVCCCC',
  'BBBBVVVVCCCC',
  'BBBBVVVVCCCC',
  'BBBBVVVVCCCC',
];
export const ZONE_NAME: Record<Zone, string> = {
  V: 'Vestíbulo', B: 'Biblioteca', C: 'Comedor y cocina', G: 'Galería de los cuartos', K: 'Capilla', I: 'Invernadero', S: 'Sótano',
};
// Nombres de los cuartos, para el cartel de arriba (los especiales tienen el suyo).
const ROOM_NAMES: Record<Zone, string[]> = {
  V: ['Vestíbulo', 'Salón de baile', 'Sala de armaduras', 'Salón de música', 'Guardarropa', 'Sala de espera', 'Recibidor', 'Salón de fumar'],
  B: ['Biblioteca', 'Sala de lectura', 'Archivo', 'Pasillo de los mapas', 'Sala de los globos', 'Depósito de libros', 'Gabinete'],
  C: ['Comedor', 'Cocina', 'Despensa', 'Bodega de vinos', 'Lavadero', 'Office', 'Sala de té', 'Antecomedor'],
  G: ['Galería de retratos', 'Dormitorio', 'Cuarto de huéspedes', 'Vestidor', 'Baño', 'Pasillo de los espejos', 'Cuarto de costura'],
  K: ['Nave de la capilla', 'Cripta', 'Confesionario', 'Coro', 'Osario'],
  I: ['Invernadero', 'Jardín de invierno', 'Vivero', 'Cuarto de herramientas'],
  S: ['Sótano', 'Catacumbas', 'Celda', 'Pasillo de las cadenas', 'Altar de la Orden', 'Pozo'],
};

export const zoneAt = (cx: number, cy: number): Zone => LAYOUT[Math.max(0, Math.min(GH - 1, cy))][Math.max(0, Math.min(GW - 1, cx))] as Zone;
export const roomOf = (x: number, y: number) => ({ cx: Math.max(0, Math.min(GW - 1, Math.floor(x / ROOM_W))), cy: Math.max(0, Math.min(GH - 1, Math.floor(y / ROOM_H))) });

export type GateKind = 'hierro' | 'plata' | 'reloj' | 'invernadero' | 'dorada' | 'sotano' | 'salida';
export interface Gate { kind: GateKind; tiles: [number, number][]; open: boolean; need: ItemId | null; horiz: boolean; a: [number, number]; b: [number, number] }
// Las puertas entre zonas (cuarto de un lado, cuarto del otro) y lo que las abre.
const GATES: { kind: GateKind; a: [number, number]; b: [number, number]; need: ItemId | null }[] = [
  { kind: 'hierro', a: [4, 7], b: [3, 7], need: 'llave_hierro' },
  { kind: 'plata', a: [7, 8], b: [8, 8], need: 'llave_plata' },
  { kind: 'reloj', a: [8, 3], b: [8, 2], need: 'pendulo' },
  { kind: 'invernadero', a: [10, 3], b: [10, 2], need: 'llave_invernadero' },
  { kind: 'dorada', a: [3, 1], b: [2, 1], need: 'llave_dorada' },
  { kind: 'sotano', a: [5, 6], b: [5, 5], need: 'llave_sotano' },
];
export const GATE_TEXT: Record<GateKind, { closed: string; open: string }> = {
  hierro: { closed: 'Una puerta de hierro con cerradura. Hace falta la llave de hierro.', open: 'Abriste la puerta de la biblioteca con la llave de hierro.' },
  plata: { closed: 'Una puerta con cerradura de plata. Hace falta la llave de plata.', open: 'Abriste la puerta del comedor con la llave de plata.' },
  reloj: { closed: 'Un reloj de pie gigante tapa el pasillo. Está parado a las 3:33 y le falta el péndulo.', open: 'Le pusiste el péndulo al reloj: da tres campanadas y se corre a un lado. ¡Un pasillo secreto!' },
  invernadero: { closed: 'Una reja verde, oxidada. Hace falta la llave del invernadero.', open: 'La reja del invernadero se abrió con un chirrido.' },
  dorada: { closed: 'Las puertas de la capilla tienen una cerradura dorada.', open: 'Abriste la capilla con la llave dorada.' },
  sotano: { closed: 'Una puerta negra con un sello rojo que late como un corazón. Hace falta la llave del sótano.', open: 'La puerta del sótano se abrió. De abajo sube un aire caliente, con olor a azufre.' },
  salida: { closed: 'La puerta principal está sellada con la marca del Velo. Mientras el umbral siga abierto, no se abre.', open: '¡La puerta principal está abierta!' },
};

export type FurnKind =
  | 'shelf' | 'fireplace' | 'window' | 'painting' | 'wardrobe' | 'cupboard' | 'clock' | 'armor' | 'plant' | 'statue'
  | 'armchair' | 'candelabra' | 'table' | 'longtable' | 'rug' | 'piano' | 'bed' | 'pew' | 'altar' | 'barrel' | 'coffin'
  | 'pentagram' | 'blood' | 'stove' | 'flowerbed' | 'roses' | 'bones' | 'cobweb' | 'stainedglass' | 'torch' | 'globe'
  | 'crate' | 'books' | 'safe' | 'mirror' | 'chair' | 'fountain' | 'chains' | 'cage';
export interface Furn { kind: FurnKind; x: number; y: number; w: number; h: number; solid: boolean; wall?: boolean; v: number }

export type EnemyKind = 'ghost' | 'shade' | 'imp' | 'hound' | 'cornelio' | 'boss';
export interface Enemy {
  id: number; kind: EnemyKind; x: number; y: number; hx: number; hy: number; hp: number; max: number;
  vx: number; vy: number; kx: number; ky: number; t: number; cd: number; hurt: number; face: number;
  tx: number; ty: number; wt: number; retreat: number; shot: number; summon: number; dead: number; alive: boolean; chasing: boolean; minion: boolean;
}
export interface Npc { id: NpcId; x: number; y: number; gone: boolean }
export type Pickup = { item: ItemId; n: number } | { doc: DocId };
export interface ItemSpot { i: number; x: number; y: number; what: Pickup; taken: boolean }
export interface Proj { kind: 'water' | 'fire'; x: number; y: number; vx: number; vy: number; t: number; life: number }
export interface Puff { kind: 'splash' | 'dust' | 'spark' | 'blood' | 'soul' | 'fire'; x: number; y: number; vx: number; vy: number; t: number; life: number }

export type Ev =
  | { type: 'step' } | { type: 'pickup'; item: ItemId } | { type: 'doc'; doc: DocId } | { type: 'gate'; kind: GateKind } | { type: 'locked' }
  | { type: 'hurt'; by: EnemyKind } | { type: 'swing' } | { type: 'hit'; kind: EnemyKind } | { type: 'kill'; kind: EnemyKind }
  | { type: 'throw' } | { type: 'splash' } | { type: 'flicker' } | { type: 'blackout' } | { type: 'lights' } | { type: 'talk' }
  | { type: 'boss' } | { type: 'fire' } | { type: 'closed' } | { type: 'zone'; zone: Zone } | { type: 'dead' } | { type: 'won' } | { type: 'lost' }
  | { type: 'tea' } | { type: 'wax' } | { type: 'sense'; kind: EnemyKind } | { type: 'save' } | { type: 'chime' } | { type: 'mission' };

export type Mode = 'normal' | 'tranquilo';
export type Phase = 'play' | 'dialog' | 'doc' | 'dead' | 'won' | 'lost';
export type Lights = 'on' | 'flicker' | 'off';
export interface Input { up: boolean; down: boolean; left: boolean; right: boolean }

export interface Game {
  mode: Mode;
  tiles: Uint8Array; keep: Uint8Array; furn: Furn[]; gates: Gate[]; exitGate: Gate;
  doorEdges: Set<string>; roomName: string[]; special: Record<string, [number, number]>;
  items: ItemSpot[]; npcs: Npc[]; enemies: Enemy[]; projs: Proj[]; puffs: Puff[];
  safe: [number, number]; portal: [number, number];
  p: { x: number; y: number; face: 'down' | 'up' | 'left' | 'right'; moving: boolean; walk: number; hp: number; wax: number; inv: number; swing: number; cd: number; kx: number; ky: number; step: number };
  inv: Partial<Record<ItemId, number>>; docs: Set<DocId>; flags: Set<string>;
  time: number; clock: number; lights: Lights; lightT: number; flickT: number;
  phase: Phase; dialog: string | null; reading: DocId | null; ending: keyof typeof ENDINGS | null;
  checkpoint: [number, number]; explored: Uint8Array; zone: Zone; room: number;
  msg: { text: string; t: number } | null; events: Ev[]; nextId: number;
  field: { ox: number; oy: number; size: number; d: Int16Array; t: number }; wrongTries: number; deaths: number;
  shake: number; flash: number; bossOn: boolean; missionIdx: number; baseItems: number; baseEnemies: number;
}

export const SPEED = 4.2;
export const MAX_HP = 100, MAX_WAX = 100;
export const WAX_DRAIN = 1.1;
export const CANDLE_R = 4.6, DIM_R = 1.7;
export const CLOCK_RATE = 3 / 60; // minutos del juego por segundo: 3 minutos por cada minuto de verdad
export const ECLIPSE = 273; // de 23:00 a 3:33
export const DEATH_MINUTES = 15;

export const clockText = (m: number) => { const t = Math.floor(23 * 60 + Math.min(m, ECLIPSE)); const h = Math.floor(t / 60) % 24, mm = t % 60; return `${h}:${String(mm).padStart(2, '0')}`; };

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const idx = (x: number, y: number) => y * MAP_W + x;
const key = (a: [number, number], b: [number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${a}|${b}` : `${b}|${a}`;

// Los casilleros del hueco de una puerta entre dos cuartos vecinos (wide: casi toda la pared).
function doorway(a: [number, number], b: [number, number], wide = false): { tiles: [number, number][]; horiz: boolean } {
  const [ax, ay] = a, [bx, by] = b, tiles: [number, number][] = [];
  if (ay === by) { const x = Math.max(ax, bx) * ROOM_W, y0 = ay * ROOM_H; for (const o of wide ? [2, 3, 4, 5, 6, 7, 8] : [4, 5]) tiles.push([x, y0 + o]); return { tiles, horiz: false }; }
  const y = Math.max(ay, by) * ROOM_H, x0 = ax * ROOM_W; for (const o of wide ? [2, 3, 4, 5, 6, 7, 8, 9, 10] : [5, 6]) tiles.push([x0 + o, y]); return { tiles, horiz: true };
}
const NEIGH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ── El mundo: siempre el mismo, a partir de la semilla.
export function buildWorld(seed = SEED) {
  const rnd = mulberry(seed);
  const pick = <T,>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const tiles = new Uint8Array(MAP_W * MAP_H).fill(WALL);
  const keep = new Uint8Array(MAP_W * MAP_H);
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) for (let y = 1; y < ROOM_H; y++) for (let x = 1; x < ROOM_W; x++) tiles[idx(cx * ROOM_W + x, cy * ROOM_H + y)] = FLOOR;
  // Laberinto de cada zona: un árbol al azar entre sus cuartos y algunas vueltas extra.
  const edges = new Set<string>(), wideEdges = new Set<string>();
  const zones = [...new Set(LAYOUT.join(''))] as Zone[];
  for (const z of zones) {
    const cells: [number, number][] = [];
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) if (zoneAt(cx, cy) === z) cells.push([cx, cy]);
    const seen = new Set<string>([String(cells[0])]), stack = [cells[0]];
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const next = NEIGH.map(([dx, dy]) => [cx + dx, cy + dy] as [number, number])
        .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < GW && ny < GH && zoneAt(nx, ny) === z && !seen.has(String([nx, ny])));
      if (!next.length) { stack.pop(); continue; }
      const n = pick(next); seen.add(String(n)); edges.add(key([cx, cy], n)); stack.push(n);
    }
    for (const [cx, cy] of cells) for (const [dx, dy] of [[1, 0], [0, 1]] as [number, number][]) {
      const n: [number, number] = [cx + dx, cy + dy];
      if (n[0] < GW && n[1] < GH && zoneAt(n[0], n[1]) === z && !edges.has(key([cx, cy], n)) && rnd() < 0.16) edges.add(key([cx, cy], n));
    }
  }
  for (const e of edges) if (rnd() < 0.13) wideEdges.add(e);
  const doorEdges = new Set(edges);
  const carve = (t: [number, number][]) => { for (const [x, y] of t) { tiles[idx(x, y)] = FLOOR; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx > 0 && yy > 0 && xx < MAP_W - 1 && yy < MAP_H - 1) keep[idx(xx, yy)] = 1; } } };
  for (const e of edges) {
    const [a, b] = e.split('|').map(s => s.split(',').map(Number) as [number, number]);
    carve(doorway(a, b, wideEdges.has(e)).tiles);
  }
  const gates: Gate[] = GATES.map(g => { const d = doorway(g.a, g.b); carve(d.tiles); for (const [x, y] of d.tiles) tiles[idx(x, y)] = GATE; return { kind: g.kind, tiles: d.tiles, open: false, need: g.need, horiz: d.horiz, a: g.a, b: g.b }; });
  for (const g of GATES) doorEdges.add(key(g.a, g.b));
  // La puerta principal: abajo del cuarto de entrada.
  const ex = 5 * ROOM_W, exitTiles: [number, number][] = [[ex + 5, MAP_H - 1], [ex + 6, MAP_H - 1]];
  for (const [x, y] of exitTiles) { tiles[idx(x, y)] = GATE; keep[idx(x, y - 1)] = keep[idx(x, y - 2)] = 1; keep[idx(x - 1, y - 1)] = keep[idx(x + 1, y - 1)] = 1; }
  const exitGate: Gate = { kind: 'salida', tiles: exitTiles, open: false, need: null, horiz: true, a: [5, 9], b: [5, 10] };

  // Distancias entre cuartos de una misma zona (para poner lo importante en el fondo).
  const roomDist = (from: [number, number]) => {
    const d = new Map<string, number>([[String(from), 0]]), q = [from];
    while (q.length) {
      const c = q.shift()!;
      for (const [dx, dy] of NEIGH) {
        const n: [number, number] = [c[0] + dx, c[1] + dy];
        if (n[0] < 0 || n[1] < 0 || n[0] >= GW || n[1] >= GH || d.has(String(n)) || zoneAt(n[0], n[1]) !== zoneAt(from[0], from[1]) || !edges.has(key(c, n))) continue;
        d.set(String(n), d.get(String(c))! + 1); q.push(n);
      }
    }
    return [...d.entries()].map(([k, v]) => ({ room: k.split(',').map(Number) as [number, number], d: v })).sort((p, q2) => q2.d - p.d);
  };
  const ENTRANCE: Record<Zone, [number, number]> = { V: [5, 9], B: [3, 7], C: [8, 8], G: [8, 2], K: [2, 1], I: [10, 2], S: [5, 5] };
  const special: Record<string, [number, number]> = {};
  const used = new Set<string>();
  const take = (name: string, room: [number, number]) => { special[name] = room; used.add(String(room)); return room; };
  const far = (z: Zone, nth = 0) => { const list = roomDist(ENTRANCE[z]).filter(r => !used.has(String(r.room))); return list[Math.min(nth, list.length - 1)].room; };
  const mid = (z: Zone) => { const list = roomDist(ENTRANCE[z]).filter(r => !used.has(String(r.room))); return list[Math.floor(list.length / 2)].room; };
  take('inicio', [5, 9]);
  take('estudio', far('B')); take('bartolome', [2, 7]); take('lucas', mid('B'));
  take('comedor', [8, 3]); take('cornelio', [9, 8]); take('carta_malaquias', far('C')); take('cocina', far('C', 2));
  take('rosa', [10, 1]); take('rosales', far('I'));
  take('elena', far('G')); take('teodoro', [8, 2]); take('juegos', far('G', 1));
  take('altar', far('K')); take('sacristia', far('K')); take('ignacio', [1, 1]);
  take('portal', far('S')); take('sotano', [5, 5]);

  // Muebles de cada cuarto, según la zona.
  const furn: Furn[] = [];
  const free = (x: number, y: number, w: number, h: number, keepOk = false) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { const i = idx(xx, yy); if (tiles[i] !== FLOOR || (!keepOk && keep[i])) return false; }
    return true;
  };
  const put = (kind: FurnKind, x: number, y: number, w = 1, h = 1, solid = true) => {
    furn.push({ kind, x, y, w, h, solid, v: Math.floor(rnd() * 4) });
    if (solid) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) tiles[idx(xx, yy)] = FURN;
  };
  const TOP: Record<Zone, [FurnKind, number][]> = {
    V: [['fireplace', 3], ['wardrobe', 2], ['clock', 1], ['statue', 1], ['armor', 1]],
    B: [['shelf', 2], ['shelf', 3], ['shelf', 2], ['fireplace', 3], ['globe', 1]],
    C: [['cupboard', 2], ['stove', 2], ['fireplace', 3], ['barrel', 1]],
    G: [['wardrobe', 2], ['bed', 1], ['mirror', 1], ['fireplace', 3]],
    K: [['altar', 3], ['statue', 1], ['candelabra', 1]],
    I: [['roses', 1], ['plant', 1], ['flowerbed', 2]],
    S: [['barrel', 1], ['cage', 1], ['coffin', 1], ['crate', 1]],
  };
  const SIDE: Record<Zone, FurnKind[]> = {
    V: ['armor', 'plant', 'statue', 'armchair', 'candelabra', 'chair'],
    B: ['books', 'armchair', 'globe', 'candelabra', 'plant', 'books'],
    C: ['chair', 'barrel', 'plant', 'candelabra', 'crate'],
    G: ['armchair', 'plant', 'candelabra', 'chair', 'mirror'],
    K: ['candelabra', 'statue', 'candelabra', 'bones'],
    I: ['plant', 'roses', 'plant', 'roses', 'candelabra'],
    S: ['barrel', 'bones', 'crate', 'coffin', 'cage'],
  };
  const WALLDECO: Record<Zone, FurnKind[]> = {
    V: ['painting', 'window', 'painting'], B: ['painting', 'window'], C: ['painting', 'window'], G: ['painting', 'mirror', 'window'],
    K: ['stainedglass', 'stainedglass'], I: ['window', 'window'], S: ['torch', 'chains'],
  };
  const roomName: string[] = [];
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    const z = zoneAt(cx, cy), x0 = cx * ROOM_W, y0 = cy * ROOM_H, sp = Object.entries(special).find(([, r]) => r[0] === cx && r[1] === cy)?.[0];
    roomName.push(({ estudio: 'Estudio del señor', comedor: 'Comedor principal', cocina: 'Cocina', rosales: 'Rosales negros', elena: 'Cuarto de Elena', juegos: 'Cuarto de juegos', altar: 'Altar mayor', sacristia: 'Sacristía', portal: 'La puerta roja', inicio: 'Entrada principal', sotano: 'Escalera del sótano', carta_malaquias: 'Cuarto de Cornelio' } as Record<string, string>)[sp ?? ''] ?? pick(ROOM_NAMES[z]));
    // Adornos en la pared de arriba (cuadros, ventanas, antorchas) y telarañas.
    for (let x = x0 + 1; x < x0 + ROOM_W; x += 2) if (tiles[idx(x, y0)] === WALL && rnd() < 0.42) furn.push({ kind: pick(WALLDECO[z]), x, y: y0, w: 1, h: 1, solid: false, wall: true, v: Math.floor(rnd() * 4) });
    if (rnd() < 0.5) furn.push({ kind: 'cobweb', x: x0 + 1, y: y0 + 1, w: 1, h: 1, solid: false, v: 0 });
    if (rnd() < 0.5) furn.push({ kind: 'cobweb', x: x0 + ROOM_W - 1, y: y0 + 1, w: 1, h: 1, solid: false, v: 1 });
    // Contra la pared de arriba.
    for (let n = 0; n < 3; n++) {
      const [kind, w] = pick(TOP[z]), h = kind === 'bed' || kind === 'coffin' ? 2 : 1, x = x0 + 1 + Math.floor(rnd() * (ROOM_W - w));
      if (free(x, y0 + 1, w, h) && tiles[idx(x, y0)] === WALL && tiles[idx(x + w - 1, y0)] === WALL) put(kind, x, y0 + 1, w, h);
    }
    // Contra las paredes de los costados y de abajo.
    for (let n = 0; n < 6; n++) {
      const side = Math.floor(rnd() * 3), kind = pick(SIDE[z]), h = kind === 'coffin' ? 2 : 1;
      const x = side === 0 ? x0 + 1 : side === 1 ? x0 + ROOM_W - 1 : x0 + 2 + Math.floor(rnd() * (ROOM_W - 3));
      const y = side === 2 ? y0 + ROOM_H - 1 - (h - 1) : y0 + 2 + Math.floor(rnd() * (ROOM_H - 4));
      const wallX = side === 0 ? x - 1 : side === 1 ? x + 1 : x, wallY = side === 2 ? y + h : y;
      if (free(x, y, 1, h) && tiles[idx(wallX, wallY)] === WALL) put(kind, x, y, 1, h);
    }
    // En el medio (deja libre el anillo de alrededor para que siempre se pueda pasar).
    const cxm = x0 + 6, cym = y0 + 5;
    const center = (kind: FurnKind, w: number, h: number, solid = true) => { const x = cxm - Math.floor(w / 2), y = cym - Math.floor(h / 2); if (free(x, y, w, h, !solid)) put(kind, x, y, w, h, solid); };
    const r = rnd();
    if (sp === 'portal') { center('pentagram', 5, 5, false); continue; }
    if (sp === 'altar') { put('altar', x0 + 5, y0 + 1, 3, 1); center('rug', 3, 5, false); continue; }
    if (sp === 'estudio') { if (free(x0 + 6, y0 + 1, 1, 1, true)) put('safe', x0 + 6, y0 + 1); center('table', 3, 2); continue; }
    if (sp === 'comedor') { center('longtable', 5, 2); continue; }
    if (sp === 'elena') { if (free(x0 + 3, y0 + 1, 1, 2)) put('bed', x0 + 3, y0 + 1, 1, 2); center('rug', 3, 3, false); continue; }
    if (sp === 'rosales') { center('flowerbed', 3, 2); continue; }
    if (sp === 'inicio') { center('rug', 5, 3, false); continue; }
    if (z === 'K') { if (r < 0.6) for (const dy of [-1, 1]) { const x = cxm - 2, y = cym + dy; if (free(x, y, 2, 1)) put('pew', x, y, 2, 1); if (free(x + 3, y, 2, 1)) put('pew', x + 3, y, 2, 1); } else center('rug', 3, 3, false); }
    else if (z === 'S') { if (r < 0.35) center('pentagram', 5, 5, false); else if (r < 0.6) center('coffin', 1, 2); else if (r < 0.8) center('blood', 3, 2, false); }
    else if (z === 'I') { if (r < 0.55) center('flowerbed', 3, 2); else if (r < 0.8) center('fountain', 2, 2); }
    else if (z === 'C') { if (r < 0.4) center('longtable', 5, 2); else if (r < 0.7) center('table', 3, 2); else center('rug', 5, 3, false); }
    else if (z === 'B') { if (r < 0.45) center('table', 3, 2); else if (r < 0.75) center('rug', 5, 3, false); else center('books', 1, 1); }
    else if (z === 'G') { if (r < 0.4) center('rug', 5, 3, false); else if (r < 0.65) center('piano', 2, 2); else if (r < 0.8) center('table', 3, 2); }
    else if (r < 0.45) center('rug', 5, 3, false); else if (r < 0.65) center('piano', 2, 2); else if (r < 0.8) center('table', 3, 2);
    if (rnd() < (z === 'S' ? 0.8 : 0.3)) { const x = x0 + 2 + Math.floor(rnd() * 8), y = y0 + 2 + Math.floor(rnd() * 6); if (tiles[idx(x, y)] === FLOOR) furn.push({ kind: 'blood', x, y, w: 1, h: 1, solid: false, v: Math.floor(rnd() * 4) }); }
  }
  furn.sort((a, b) => (a.solid ? 1 : 0) - (b.solid ? 1 : 0) || a.y + a.h - (b.y + b.h));

  // Los casilleros a los que se llega desde la entrada (con todas las puertas abiertas).
  const reach = new Uint8Array(MAP_W * MAP_H);
  const start: [number, number] = [5 * ROOM_W + 6, 9 * ROOM_H + 8];
  const q: [number, number][] = [start]; reach[idx(...start)] = 1;
  while (q.length) { const [x, y] = q.pop()!; for (const [dx, dy] of NEIGH) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue; const i = idx(nx, ny); if (reach[i] || (tiles[i] !== FLOOR && tiles[i] !== GATE)) continue; reach[i] = 1; q.push([nx, ny]); } }
  // Un lugar libre al azar dentro de un cuarto (lejos de las puertas si se puede).
  const usedSpots = new Set<number>();
  const spot = (room: [number, number], prefer?: [number, number]): [number, number] => {
    const [cx, cy] = room, opts: [number, number][] = [];
    for (let y = cy * ROOM_H + 2; y < cy * ROOM_H + ROOM_H - 1; y++) for (let x = cx * ROOM_W + 2; x < cx * ROOM_W + ROOM_W - 1; x++) {
      const i = idx(x, y); if (tiles[i] === FLOOR && reach[i] && !usedSpots.has(i)) opts.push([x, y]);
    }
    let best = opts[0] ?? [cx * ROOM_W + 6, cy * ROOM_H + 5];
    if (prefer) best = opts.reduce((b, o) => Math.hypot(o[0] - prefer[0], o[1] - prefer[1]) < Math.hypot(b[0] - prefer[0], b[1] - prefer[1]) ? o : b, best);
    else if (opts.length) best = pick(opts);
    usedSpots.add(idx(best[0], best[1]));
    return best;
  };
  return { tiles, keep, furn, gates, exitGate, doorEdges, roomName, special, reach, spot, rnd, pick, start };
}

const ROOM_KEY = (r: [number, number]) => r[1] * GW + r[0];

export function newGame(mode: Mode = 'normal'): Game {
  const w = buildWorld();
  const { special, spot, rnd, pick } = w;
  const roomsOf = (z: Zone, exclude = true) => {
    const list: [number, number][] = [];
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) if (zoneAt(cx, cy) === z && (!exclude || !Object.values(special).some(r => r[0] === cx && r[1] === cy))) list.push([cx, cy]);
    return list;
  };
  const items: ItemSpot[] = [];
  const add = (room: [number, number], what: Pickup, prefer?: [number, number]) => { const [x, y] = spot(room, prefer); items.push({ i: items.length, x: x + 0.5, y: y + 0.5, what, taken: false }); };
  const npcs: Npc[] = [];
  const npc = (id: NpcId, room: [number, number], prefer?: [number, number]) => { const [x, y] = spot(room, prefer); npcs.push({ id, x: x + 0.5, y: y + 0.5, gone: false }); };
  const sp = (name: string) => special[name];
  const ctr = (r: [number, number], dx = 6, dy = 5): [number, number] => [r[0] * ROOM_W + dx, r[1] * ROOM_H + dy];
  // Vestíbulo: la vela y los fósforos en dos cuartos distintos del vestíbulo, lejos de la entrada.
  const vRooms = roomsOf('V').sort((a, b) => Math.hypot(b[0] - 5, b[1] - 9) - Math.hypot(a[0] - 5, a[1] - 9));
  npc('ambrosio', sp('inicio'), ctr(sp('inicio'), 4, 4));
  add(vRooms[0], { item: 'vela', n: 1 }); add(vRooms[2], { item: 'fosforos', n: 1 });
  // Biblioteca.
  npc('bartolome', sp('bartolome'), ctr(sp('bartolome'))); npc('lucas', sp('lucas'), ctr(sp('lucas')));
  const bRooms = roomsOf('B'); const diaryRooms = [bRooms[3], bRooms[Math.floor(bRooms.length / 2)], bRooms[bRooms.length - 2]];
  diaryRooms.forEach((r, i) => add(r, { doc: (['diario1', 'diario2', 'diario3'] as DocId[])[i] }));
  // Comedor y cocina.
  npc('cornelio', sp('cornelio'), ctr(sp('cornelio')));
  add(sp('cocina'), { item: 'pendulo', n: 1 }); add(sp('comedor'), { doc: 'menu' }, ctr(sp('comedor'), 6, 7)); add(sp('carta_malaquias'), { doc: 'carta_malaquias' });
  // Invernadero.
  npc('rosa', sp('rosa'), ctr(sp('rosa'))); add(sp('rosales'), { item: 'relicario', n: 1 }, ctr(sp('rosales'), 6, 7));
  // Galería.
  npc('teodoro', sp('teodoro'), ctr(sp('teodoro'), 6, 6)); npc('elena', sp('elena'), ctr(sp('elena'), 6, 4));
  add(sp('juegos'), { item: 'muneca', n: 1 }); const gRooms = roomsOf('G'); add(gRooms[1], { doc: 'dibujo' }); add(gRooms[gRooms.length - 2], { doc: 'lista' });
  // Capilla.
  npc('ignacio', sp('ignacio'), ctr(sp('ignacio'))); add(sp('altar'), { item: 'codice', n: 1 }, ctr(sp('altar'), 6, 3)); add(sp('sacristia'), { item: 'llave_sotano', n: 1 });
  const kRooms = roomsOf('K'); add(kRooms[0], { doc: 'codice_pagina' }); add(kRooms[kRooms.length - 1], { doc: 'confesion' });
  // Sótano.
  add(sp('sotano'), { doc: 'inscripcion' }, ctr(sp('sotano'), 6, 3));
  // Cosas sueltas por toda la casa: cabos de vela, té y agua bendita.
  const LOOSE: Record<Zone, [ItemId, number][]> = {
    V: [['cabo', 2], ['te', 1]], B: [['cabo', 3], ['te', 2], ['agua', 1]], C: [['cabo', 3], ['te', 2], ['agua', 2]], I: [['cabo', 2], ['te', 1], ['agua', 1]],
    G: [['cabo', 3], ['te', 2], ['agua', 2]], K: [['cabo', 2], ['te', 2], ['agua', 3]], S: [['cabo', 4], ['te', 3], ['agua', 4]],
  };
  for (const [z, list] of Object.entries(LOOSE) as [Zone, [ItemId, number][]][]) for (const [it, n] of list) for (let k = 0; k < n; k++) add(pick(roomsOf(z, false)), { item: it, n: it === 'agua' ? 2 : 1 });
  // Monstruos.
  const enemies: Enemy[] = [];
  let id = 1;
  const COUNT: Record<Zone, [EnemyKind, number][]> = {
    V: [['ghost', 3]], B: [['ghost', 5], ['imp', 3]], C: [['ghost', 4], ['imp', 5], ['hound', 1]], I: [['imp', 4], ['ghost', 2]],
    G: [['ghost', 6], ['hound', 2], ['imp', 2]], K: [['ghost', 4], ['imp', 4], ['hound', 2]], S: [['hound', 4], ['imp', 6], ['ghost', 3]],
  };
  for (const [z, list] of Object.entries(COUNT) as [Zone, [EnemyKind, number][]][]) {
    const rooms = roomsOf(z).filter(r => !(z === 'V' && Math.abs(r[0] - 5) + Math.abs(r[1] - 9) < 2));
    for (const [kind, n] of list) for (let k = 0; k < n; k++) { const [x, y] = spot(pick(rooms)); enemies.push(makeEnemy(id++, kind, x + 0.5, y + 0.5)); }
  }
  const safeF = w.furn.find(f => f.kind === 'safe')!;
  const portal = ctr(sp('portal'));
  const g: Game = {
    mode, tiles: w.tiles, keep: w.keep, furn: w.furn, gates: w.gates, exitGate: w.exitGate, doorEdges: w.doorEdges, roomName: w.roomName, special,
    items, npcs, enemies, projs: [], puffs: [], safe: [safeF.x, safeF.y], portal: [portal[0] + 0.5, portal[1] + 0.5],
    p: { x: w.start[0] + 0.5, y: w.start[1] + 0.5, face: 'up', moving: false, walk: 0, hp: MAX_HP, wax: MAX_WAX, inv: 0, swing: 0, cd: 0, kx: 0, ky: 0, step: 0 },
    inv: {}, docs: new Set(['carta']), flags: new Set(), time: 0, clock: 0, lights: 'on', lightT: Infinity, flickT: 0,
    phase: 'play', dialog: null, reading: null, ending: null, checkpoint: [w.start[0] + 0.5, w.start[1] + 0.5],
    explored: new Uint8Array(GW * GH), zone: 'V', room: ROOM_KEY([5, 9]), msg: null, events: [], nextId: id,
    field: { ox: 0, oy: 0, size: 0, d: new Int16Array(0), t: 0 }, wrongTries: 0, deaths: 0, shake: 0, flash: 0, bossOn: false, missionIdx: 0, baseItems: items.length, baseEnemies: id,
  };
  g.explored[g.room] = 1;
  void rnd;
  return g;
}

export function makeEnemy(id: number, kind: EnemyKind, x: number, y: number): Enemy {
  const hp = ({ ghost: 3, shade: 2, imp: 2, hound: 4, cornelio: 8, boss: 30 } as Record<EnemyKind, number>)[kind];
  return { id, kind, x, y, hx: x, hy: y, hp, max: hp, vx: 0, vy: 0, kx: 0, ky: 0, t: Math.random() * 10, cd: 0, hurt: 0, face: 1, tx: x, ty: y, wt: 0, retreat: 0, shot: 2, summon: 6, dead: 0, alive: true, chasing: false, minion: false };
}

export const view = (g: Game): View => ({ flags: g.flags, inv: g.inv, docs: g.docs });
export const solidAt = (g: Game, x: number, y: number) => {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  return g.tiles[idx(tx, ty)] !== FLOOR;
};
export const isDark = (g: Game) => !g.flags.has('portal_cerrado') && (g.lights === 'off' || g.zone === 'S');
export function lightRadius(g: Game) {
  if (!isDark(g)) return Infinity;
  if (!g.inv.vela || !g.inv.fosforos || g.p.wax <= 0) return DIM_R;
  return CANDLE_R * (0.55 + 0.45 * Math.min(1, g.p.wax / 40)) * (0.96 + Math.sin(g.time * 13) * 0.02 + Math.sin(g.time * 7.3) * 0.02);
}

function say(g: Game, text: string, t = 3.6) { g.msg = { text, t }; }
function give(g: Game, item: ItemId, n = 1) { g.inv[item] = (g.inv[item] ?? 0) + n; }

// Mueve algo redondo (radio r) contra las paredes, primero en x y después en y.
function moveBody(g: Game, o: { x: number; y: number }, dx: number, dy: number, r: number) {
  const hit = (x: number, y: number) => solidAt(g, x - r, y - r * 0.6) || solidAt(g, x + r, y - r * 0.6) || solidAt(g, x - r, y + r) || solidAt(g, x + r, y + r);
  let bx = false, by = false;
  if (dx) { if (!hit(o.x + dx, o.y)) o.x += dx; else bx = true; }
  if (dy) { if (!hit(o.x, o.y + dy)) o.y += dy; else by = true; }
  return bx || by;
}

// ── Diálogos.
export function startDialog(g: Game, who: NpcId | 'caja' | 'portal') {
  g.dialog = null;
  enterNode(g, entryNode(view(g), who));
  g.events.push({ type: 'talk' });
}
export function dialogNode(g: Game): DlgNode | null { return g.dialog ? DIALOG[g.dialog] : null; }
export function dialogText(g: Game) { const n = dialogNode(g); return n ? (typeof n.text === 'function' ? n.text(view(g)) : n.text) : ''; }
export function dialogOptions(g: Game): Option[] { const n = dialogNode(g); return n ? n.options.filter(o => check(view(g), o.if)) : []; }
function enterNode(g: Game, node: string) {
  g.dialog = node; g.phase = 'dialog';
  const n = DIALOG[node];
  if (n.do) apply(g, n.do);
}
export function choose(g: Game, i: number) {
  const o = dialogOptions(g)[i];
  if (!o || g.phase !== 'dialog') return;
  if (o.do) apply(g, o.do);
  if (g.phase !== 'dialog') return; // el efecto terminó el diálogo (pelea, final)
  if (o.next) { enterNode(g, o.next); g.events.push({ type: 'talk' }); }
  else closeDialog(g);
}
export function closeDialog(g: Game) {
  if (g.phase === 'dialog') g.phase = g.reading ? 'doc' : 'play';
  g.dialog = null;
}
function apply(g: Game, e: Effect) {
  for (const [it, n] of e.give ?? []) { give(g, it, n); g.events.push({ type: 'pickup', item: it }); }
  for (const it of e.take ?? []) delete g.inv[it];
  for (const f of e.flags ?? []) g.flags.add(f);
  if (e.heal) g.p.hp = Math.min(MAX_HP, g.p.hp + e.heal);
  if (e.hurt) { g.p.hp = Math.max(1, g.p.hp - e.hurt); g.flash = 0.5; g.events.push({ type: 'hurt', by: 'ghost' }); }
  if (e.doc && !g.docs.has(e.doc)) { g.docs.add(e.doc); g.reading = e.doc; g.events.push({ type: 'doc', doc: e.doc }); }
  if (e.checkpoint) { g.checkpoint = [g.p.x, g.p.y]; g.events.push({ type: 'save' }); }
  switch (e.special) {
    case 'cornelio_turn': {
      const n = g.npcs.find(c => c.id === 'cornelio')!; n.gone = true;
      g.flags.add('cornelio_malo');
      g.enemies.push(makeEnemy(g.nextId++, 'cornelio', n.x, n.y));
      g.dialog = null; g.phase = 'play'; g.shake = 0.5; g.events.push({ type: 'sense', kind: 'cornelio' });
      break;
    }
    case 'safe_wrong': {
      g.wrongTries++;
      if (g.wrongTries <= 3) { const a = Math.random() * Math.PI * 2; g.enemies.push(makeEnemy(g.nextId++, 'ghost', g.p.x + Math.cos(a) * 4, g.p.y + Math.sin(a) * 4)); }
      break;
    }
    case 'read_forward': g.dialog = null; g.phase = 'lost'; g.ending = 'forward'; g.events.push({ type: 'lost' }); break;
    case 'read_reverse': {
      g.flags.add('leyo_reves'); g.dialog = null; g.phase = 'play'; g.bossOn = true; g.shake = 1;
      const b = makeEnemy(g.nextId++, 'boss', g.portal[0], g.portal[1] - 1.5); b.shot = 2.5; b.summon = 5; g.enemies.push(b);
      g.events.push({ type: 'boss' });
      break;
    }
  }
  updateMission(g);
}
function updateMission(g: Game) {
  const m = currentMission(view(g)), i = m ? MISSIONS.indexOf(m) : MISSIONS.length;
  if (i > g.missionIdx) { g.missionIdx = i; g.events.push({ type: 'mission' }, { type: 'save' }); if (m) say(g, `Nueva misión: ${m.title}`, 4.5); }
}

// ── Acciones del jugador.
const FACE: Record<Game['p']['face'], [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
export function attack(g: Game) {
  const p = g.p;
  if (g.phase !== 'play' || p.cd > 0) return;
  if (!g.inv.crucifijo) { say(g, 'No tenés con qué defenderte. Ambrosio puede ayudarte.', 2.5); return; }
  p.cd = 0.42; p.swing = 0.26; g.events.push({ type: 'swing' });
  const [fx, fy] = FACE[p.face];
  for (const e of g.enemies) {
    if (!e.alive || e.dead) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    const reach = e.kind === 'boss' ? 3 : 1.75;
    if (d > reach || (d > 0.4 && (dx * fx + dy * fy) / d < -0.55)) continue;
    damage(g, e, 1, dx / (d || 1), dy / (d || 1));
  }
}
export function throwWater(g: Game) {
  const p = g.p;
  if (g.phase !== 'play' || p.cd > 0) return;
  if (!g.inv.agua) { say(g, 'No te queda agua bendita.', 2); return; }
  g.inv.agua--; if (!g.inv.agua) delete g.inv.agua;
  p.cd = 0.35;
  const [fx, fy] = FACE[p.face];
  g.projs.push({ kind: 'water', x: p.x + fx * 0.4, y: p.y - 0.3 + fy * 0.4, vx: fx * 9, vy: fy * 9, t: 0, life: 0.8 });
  g.events.push({ type: 'throw' });
}
export function drinkTea(g: Game) {
  if (g.phase !== 'play' || !g.inv.te) return;
  if (g.p.hp >= MAX_HP) { say(g, 'Ya estás tranquilo: guardá el té para después.', 2); return; }
  g.inv.te--; if (!g.inv.te) delete g.inv.te;
  g.p.hp = Math.min(MAX_HP, g.p.hp + 35); g.events.push({ type: 'tea' }); say(g, 'Tomaste un té de tilo: +35 de vida.', 2);
}
// Lo que hay para hacer al lado del jugador (hablar, abrir), para el botón y el cartelito de "E".
export type Near = { kind: 'npc'; npc: Npc } | { kind: 'gate'; gate: Gate } | { kind: 'caja' } | { kind: 'portal' } | null;
export function nearThing(g: Game): Near {
  const p = g.p;
  let best: Npc | null = null, bd = 1.6;
  for (const n of g.npcs) { if (n.gone) continue; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = n; } }
  if (best) return { kind: 'npc', npc: best };
  if (Math.hypot(g.safe[0] + 0.5 - p.x, g.safe[1] + 0.5 - p.y) < 1.6) return { kind: 'caja' };
  if (zoneOfPlayer(g) === 'S' && Math.hypot(g.portal[0] - p.x, g.portal[1] - p.y) < 2.6 && !g.flags.has('portal_cerrado') && !g.bossOn) return { kind: 'portal' };
  for (const gate of [...g.gates, g.exitGate]) if (!gate.open && gate.tiles.some(([x, y]) => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 1.5)) return { kind: 'gate', gate };
  return null;
}
export function use(g: Game) {
  if (g.phase !== 'play') return;
  const n = nearThing(g);
  if (!n) return;
  if (n.kind === 'npc') startDialog(g, n.npc.id);
  else if (n.kind === 'caja') startDialog(g, 'caja');
  else if (n.kind === 'portal') { g.flags.add('vio_portal'); startDialog(g, 'portal'); }
  else tryGate(g, n.gate);
}
function tryGate(g: Game, gate: Gate) {
  if (gate.open) return;
  const can = gate.kind === 'salida' ? g.flags.has('portal_cerrado') : !!gate.need && !!g.inv[gate.need];
  if (!can) { if (!g.msg || g.msg.text !== GATE_TEXT[gate.kind].closed) { say(g, GATE_TEXT[gate.kind].closed); g.events.push({ type: 'locked' }); } return; }
  openGate(g, gate);
  if (gate.need) delete g.inv[gate.need]; // la llave (o el péndulo) queda puesta en la puerta
  say(g, GATE_TEXT[gate.kind].open);
  if (gate.kind === 'reloj') { g.flags.add('reloj_ok'); g.events.push({ type: 'chime' }); }
  if (gate.kind === 'invernadero') g.flags.add('invernadero_abierto');
  if (gate.kind === 'sotano') g.flags.add('sotano_abierto');
  updateMission(g);
  g.events.push({ type: 'save' });
}
export function openGate(g: Game, gate: Gate) {
  gate.open = true;
  for (const [x, y] of gate.tiles) g.tiles[idx(x, y)] = FLOOR;
  g.events.push({ type: 'gate', kind: gate.kind });
}

function damage(g: Game, e: Enemy, n: number, dx: number, dy: number) {
  if (e.dead || e.hurt > 0.08) return;
  e.hp -= n; e.hurt = 0.22;
  const kb = e.kind === 'boss' ? 1.5 : 7;
  e.kx = dx * kb; e.ky = dy * kb;
  if (e.kind === 'ghost' || e.kind === 'shade' || e.kind === 'cornelio') e.retreat = 0.9;
  for (let k = 0; k < 6; k++) g.puffs.push({ kind: e.kind === 'imp' || e.kind === 'hound' || e.kind === 'boss' ? 'blood' : 'spark', x: e.x, y: e.y - 0.4, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.8) * 4, t: 0, life: 0.5 });
  g.events.push({ type: 'hit', kind: e.kind });
  if (e.hp <= 0) kill(g, e);
}
function kill(g: Game, e: Enemy) {
  e.dead = 0.001; e.hp = 0;
  for (let k = 0; k < 14; k++) g.puffs.push({ kind: e.kind === 'ghost' || e.kind === 'shade' || e.kind === 'cornelio' ? 'soul' : 'fire', x: e.x, y: e.y - 0.4, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 3, t: 0, life: 1 + Math.random() * 0.6 });
  g.events.push({ type: 'kill', kind: e.kind });
  if (e.kind === 'cornelio') {
    g.flags.add('cornelio_vencido');
    g.items.push({ i: g.items.length, x: e.x, y: e.y, what: { item: 'llave_invernadero', n: 1 }, taken: g.flags.has('invernadero_abierto') || !!g.inv.llave_invernadero });
    g.items.push({ i: g.items.length, x: e.x + 0.6, y: e.y, what: { item: 'agua', n: 2 }, taken: false });
    say(g, 'Cornelio se deshizo en ceniza. Dejó caer una llave verde.');
  }
  if (e.kind === 'boss') winBoss(g);
}
function winBoss(g: Game) {
  g.flags.add('portal_cerrado'); g.bossOn = false; g.shake = 1.2; g.flash = 1;
  for (const e of g.enemies) if (e.alive && !e.dead && e.kind !== 'boss') kill(g, e);
  openGate(g, g.exitGate);
  g.lights = 'on'; g.lightT = Infinity;
  g.events.push({ type: 'closed' }, { type: 'save' });
  say(g, 'La puerta roja se cerró. Elena es libre. ¡La puerta principal está abierta!', 6);
  updateMission(g);
}

export function zoneOfPlayer(g: Game): Zone { const r = roomOf(g.p.x, g.p.y); return zoneAt(r.cx, r.cy); }

// Distancias caminando hasta el jugador (los demonios las siguen para rodear las paredes).
const FIELD_R = 15;
function updateField(g: Game) {
  const size = FIELD_R * 2 + 1, ox = Math.floor(g.p.x) - FIELD_R, oy = Math.floor(g.p.y) - FIELD_R;
  const f = g.field;
  if (f.size !== size) { f.size = size; f.d = new Int16Array(size * size); }
  f.d.fill(-1); f.ox = ox; f.oy = oy;
  const q = new Int32Array(size * size); let h = 0, t = 0;
  const s = FIELD_R * size + FIELD_R; f.d[s] = 0; q[t++] = s;
  while (h < t) {
    const c = q[h++], cx = c % size, cy = (c - cx) / size, d = f.d[c];
    for (const [dx, dy] of NEIGH) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const n = ny * size + nx; if (f.d[n] >= 0) continue;
      const mx = ox + nx, my = oy + ny; if (mx < 0 || my < 0 || mx >= MAP_W || my >= MAP_H || g.tiles[idx(mx, my)] !== FLOOR) continue;
      f.d[n] = d + 1; q[t++] = n;
    }
  }
}
function fieldAt(g: Game, x: number, y: number) {
  const f = g.field, fx = x - f.ox, fy = y - f.oy;
  if (fx < 0 || fy < 0 || fx >= f.size || fy >= f.size) return -1;
  return f.d[fy * f.size + fx];
}

const ENEMY_STAT: Record<EnemyKind, { speed: number; sense: number; dmg: number; walls: boolean }> = {
  ghost: { speed: 1.5, sense: 5.5, dmg: 8, walls: false },
  shade: { speed: 2.3, sense: 10, dmg: 6, walls: false },
  imp: { speed: 2.9, sense: 7, dmg: 7, walls: true },
  hound: { speed: 3.7, sense: 8, dmg: 12, walls: true },
  cornelio: { speed: 2.2, sense: 20, dmg: 12, walls: false },
  boss: { speed: 1.15, sense: 30, dmg: 20, walls: true },
};

function updateEnemies(g: Game, dt: number) {
  const p = g.p, dark = isDark(g), lit = lightRadius(g);
  g.field.t -= dt;
  if (g.field.t <= 0) { updateField(g); g.field.t = 0.22; }
  for (const e of g.enemies) {
    if (!e.alive) continue;
    if (e.dead) { e.dead += dt; if (e.dead > 0.6) e.alive = false; continue; }
    e.t += dt; e.cd = Math.max(0, e.cd - dt); e.hurt = Math.max(0, e.hurt - dt); e.retreat = Math.max(0, e.retreat - dt);
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
    if (d > 26 && e.kind !== 'boss') continue; // lejos: quieto (no gasta)
    const st = ENEMY_STAT[e.kind];
    let sense = st.sense * (dark ? 1.45 : 1) + (g.flags.has('marcado') && e.kind === 'ghost' ? 3 : 0);
    if (dark && e.kind === 'ghost' && d > lit) sense *= 1.1;
    const speed = st.speed * (dark ? 1.25 : 1) * (e.kind === 'boss' && e.hp < e.max / 2 ? 1.4 : 1);
    // El empujón de un golpe.
    if (e.kx || e.ky) {
      if (st.walls) moveBody(g, e, e.kx * dt, e.ky * dt, 0.3); else { e.x += e.kx * dt; e.y += e.ky * dt; }
      e.kx *= Math.pow(0.002, dt); e.ky *= Math.pow(0.002, dt); if (Math.abs(e.kx) + Math.abs(e.ky) < 0.1) e.kx = e.ky = 0;
    }
    const wasChasing = e.chasing;
    e.chasing = g.phase === 'play' && d < sense && p.hp > 0;
    if (e.chasing && !wasChasing && (e.kind === 'imp' || e.kind === 'hound' || e.kind === 'ghost') && d < 9) g.events.push({ type: 'sense', kind: e.kind });
    let mx: number, my: number;
    if (e.retreat > 0) { mx = -dx / (d || 1); my = -dy / (d || 1); }
    else if (e.chasing) {
      if (!st.walls) { mx = dx / (d || 1) + Math.sin(e.t * 2.3) * 0.35; my = dy / (d || 1) + Math.cos(e.t * 1.7) * 0.35; }
      else {
        const tx = Math.floor(e.x), ty = Math.floor(e.y), here = fieldAt(g, tx, ty);
        if (here > 0) {
          let bx = tx, by = ty, bd = here;
          for (const [ddx, ddy] of NEIGH) { const v = fieldAt(g, tx + ddx, ty + ddy); if (v >= 0 && v < bd) { bd = v; bx = tx + ddx; by = ty + ddy; } }
          mx = bx + 0.5 - e.x; my = by + 0.5 - e.y;
          if (bd <= 1) { mx = dx; my = dy; }
        } else { mx = dx; my = dy; }
      }
    } else {
      // Paseo tranquilo cerca de donde viven.
      e.wt -= dt;
      if (e.wt <= 0) { e.wt = 1.5 + Math.random() * 2.5; const a = Math.random() * Math.PI * 2, r = Math.random() * 3; e.tx = e.hx + Math.cos(a) * r; e.ty = e.hy + Math.sin(a) * r; }
      mx = (e.tx - e.x) * 0.5; my = (e.ty - e.y) * 0.5;
      if (Math.hypot(mx, my) < 0.1) mx = my = 0;
    }
    const m = Math.hypot(mx, my);
    if (m > 0.001) {
      const sp = (e.chasing || e.retreat ? speed : speed * 0.35) * (e.retreat ? 1.3 : 1);
      e.vx = mx / m * sp; e.vy = my / m * sp;
      if (Math.abs(e.vx) > 0.2) e.face = e.vx > 0 ? 1 : -1;
      if (st.walls) { if (moveBody(g, e, e.vx * dt, e.vy * dt, 0.3) && !e.chasing) e.wt = 0; }
      else { e.x += e.vx * dt; e.y += e.vy * dt; }
    } else { e.vx = e.vy = 0; }
    // El jefe: tira bolas de fuego y llama a diablillos.
    if (e.kind === 'boss' && g.phase === 'play') {
      e.shot -= dt; e.summon -= dt;
      if (e.shot <= 0) {
        e.shot = e.hp < e.max / 2 ? 1.6 : 2.3;
        const base = Math.atan2(dy, dx);
        for (const off of e.hp < e.max / 2 ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.3, 0, 0.3]) g.projs.push({ kind: 'fire', x: e.x, y: e.y - 1.6, vx: Math.cos(base + off) * 5.5, vy: Math.sin(base + off) * 5.5, t: 0, life: 3 });
        g.events.push({ type: 'fire' });
      }
      if (e.summon <= 0) {
        e.summon = 9;
        if (g.enemies.filter(o => o.alive && !o.dead && o.kind === 'imp' && Math.hypot(o.x - e.x, o.y - e.y) < 12).length < 4)
          for (const s of [-1, 1]) { const n = makeEnemy(g.nextId++, 'imp', e.x + s * 1.5, e.y + 0.5); n.minion = true; if (!solidAt(g, n.x, n.y)) g.enemies.push(n); }
      }
    }
    // Contacto.
    const reach = e.kind === 'boss' ? 1.7 : 0.72;
    if (d < reach && e.cd <= 0 && p.inv <= 0 && g.phase === 'play' && e.retreat <= 0) {
      hurtPlayer(g, st.dmg, e.kind, dx / (d || 1), dy / (d || 1));
      e.cd = 1.4;
      if (!st.walls) e.retreat = 1.1;
    }
  }
}
function hurtPlayer(g: Game, n: number, by: EnemyKind, dx: number, dy: number) {
  const p = g.p;
  p.hp = Math.max(0, p.hp - n); p.inv = 1; p.kx = dx * 7; p.ky = dy * 7; g.flash = 0.45; g.shake = Math.max(g.shake, 0.3);
  g.events.push({ type: 'hurt', by });
  if (p.hp <= 0) { g.phase = 'dead'; g.deaths++; g.events.push({ type: 'dead' }); }
}

function updateProjs(g: Game, dt: number) {
  for (const pr of g.projs) {
    pr.t += dt;
    const nx = pr.x + pr.vx * dt, ny = pr.y + pr.vy * dt;
    let boom = pr.t >= pr.life || solidAt(g, nx, ny + 0.3);
    if (pr.kind === 'water') {
      for (const e of g.enemies) if (e.alive && !e.dead && Math.hypot(e.x - nx, e.y - (e.kind === 'boss' ? 1.6 : 0.4) - ny) < (e.kind === 'boss' ? 1.8 : 0.7)) boom = true;
      if (boom) {
        for (const e of g.enemies) { if (!e.alive || e.dead) continue; const d = Math.hypot(e.x - nx, e.y - (e.kind === 'boss' ? 1.6 : 0.4) - ny); if (d < (e.kind === 'boss' ? 2.4 : 1.5)) damage(g, e, 3, (e.x - nx) / (d || 1), (e.y - ny) / (d || 1)); }
        for (let k = 0; k < 12; k++) g.puffs.push({ kind: 'splash', x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, t: 0, life: 0.45 });
        g.events.push({ type: 'splash' });
      }
    } else if (Math.hypot(g.p.x - nx, g.p.y - 0.4 - ny) < 0.55 && g.p.inv <= 0 && g.phase === 'play') {
      boom = true; hurtPlayer(g, 12, 'boss', pr.vx / 5.5, pr.vy / 5.5);
    }
    if (boom) { pr.life = -1; if (pr.kind === 'fire') for (let k = 0; k < 6; k++) g.puffs.push({ kind: 'fire', x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3, t: 0, life: 0.4 }); }
    else { pr.x = nx; pr.y = ny; }
  }
  g.projs = g.projs.filter(p => p.life > 0);
  for (const f of g.puffs) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.kind === 'soul' || f.kind === 'fire' ? -1 : 6) * dt; }
  g.puffs = g.puffs.filter(f => f.t < f.life);
  if (g.puffs.length > 300) g.puffs.splice(0, g.puffs.length - 300);
}

// Los cortes de luz: aviso con parpadeo, oscuridad total (solo se ve con la vela) y vuelve la luz.
function updateLights(g: Game, dt: number) {
  if (g.flags.has('portal_cerrado')) { g.lights = 'on'; return; }
  g.lightT -= dt;
  if (g.lights === 'on' && g.lightT <= 0) { g.lights = 'flicker'; g.flickT = 1.8; g.lightT = 1.8; g.events.push({ type: 'flicker' }); }
  else if (g.lights === 'flicker' && g.lightT <= 0) {
    if (g.flickT > 1.5) { g.lights = 'off'; g.lightT = 22 + Math.random() * 10; g.events.push({ type: 'blackout' }); spawnShades(g); }
    else { g.lights = 'on'; g.lightT = 55 + Math.random() * 35; g.events.push({ type: 'lights' }); }
  } else if (g.lights === 'off' && g.lightT <= 0) { g.lights = 'flicker'; g.flickT = 0.9; g.lightT = 0.9; for (const e of g.enemies) if (e.kind === 'shade' && e.alive && !e.dead) { e.dead = 0.001; } }
}
function spawnShades(g: Game) {
  const z = zoneOfPlayer(g);
  if (z === 'V' && !g.flags.has('m1_ok')) return; // la primera vez, solo el susto
  for (let k = 0; k < 2; k++) {
    const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 3;
    g.enemies.push(makeEnemy(g.nextId++, 'shade', g.p.x + Math.cos(a) * r, g.p.y + Math.sin(a) * r));
  }
}

// ── Un paso del juego.
export function step(g: Game, input: Input, dt: number) {
  if (g.msg) { g.msg.t -= dt; if (g.msg.t <= 0) g.msg = null; }
  g.shake = Math.max(0, g.shake - dt); g.flash = Math.max(0, g.flash - dt);
  if (g.phase !== 'play') { updateProjs(g, 0); return; }
  g.time += dt;
  if (g.mode === 'normal' && !g.flags.has('portal_cerrado')) {
    g.clock += dt * CLOCK_RATE;
    if (g.clock >= ECLIPSE) { g.phase = 'lost'; g.ending = 'eclipse'; g.events.push({ type: 'lost' }); return; }
  }
  updateLights(g, dt);
  const p = g.p;
  p.inv = Math.max(0, p.inv - dt); p.cd = Math.max(0, p.cd - dt); p.swing = Math.max(0, p.swing - dt);
  // La vela gasta cera en la oscuridad; cuando queda poca se usa un cabo de vela.
  if (isDark(g) && g.inv.vela && g.inv.fosforos) {
    p.wax = Math.max(0, p.wax - WAX_DRAIN * dt);
    if (p.wax < 15 && g.inv.cabo) { g.inv.cabo--; if (!g.inv.cabo) delete g.inv.cabo; p.wax = Math.min(MAX_WAX, p.wax + 50); g.events.push({ type: 'wax' }); say(g, 'Prendiste un cabo de vela nuevo: +50 de cera.', 2.2); }
  }
  // Caminar.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0), my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const m = Math.hypot(mx, my);
  p.moving = m > 0;
  if (m) {
    mx /= m; my /= m;
    if (Math.abs(mx) > Math.abs(my) + 0.01) p.face = mx > 0 ? 'right' : 'left'; else p.face = my > 0 ? 'down' : 'up';
    const blocked = moveBody(g, p, mx * SPEED * dt, my * SPEED * dt, 0.3);
    p.walk += dt * 8;
    p.step -= dt; if (p.step <= 0) { p.step = 0.32; g.events.push({ type: 'step' }); }
    if (blocked) for (const gate of [...g.gates, g.exitGate]) if (!gate.open && gate.tiles.some(([x, y]) => Math.hypot(x + 0.5 - (p.x + mx * 0.6), y + 0.5 - (p.y + my * 0.6)) < 0.9)) tryGate(g, gate);
  } else p.walk = 0;
  if (p.kx || p.ky) { moveBody(g, p, p.kx * dt, p.ky * dt, 0.3); p.kx *= Math.pow(0.001, dt); p.ky *= Math.pow(0.001, dt); if (Math.abs(p.kx) + Math.abs(p.ky) < 0.1) p.kx = p.ky = 0; }
  // Salir por la puerta principal (abierta).
  if (g.exitGate.open && p.y > MAP_H - 1.3) { g.flags.add('escapo'); g.phase = 'won'; g.ending = 'good'; updateMission(g); g.events.push({ type: 'won' }); return; }
  // Juntar cosas.
  for (const it of g.items) {
    if (it.taken || Math.hypot(it.x - p.x, it.y - p.y) > 0.75) continue;
    it.taken = true;
    if ('doc' in it.what) { g.docs.add(it.what.doc); g.reading = it.what.doc; g.phase = 'doc'; g.events.push({ type: 'doc', doc: it.what.doc }, { type: 'save' }); }
    else {
      const { item, n } = it.what;
      if (item === 'cabo' && p.wax < MAX_WAX - 45 && g.inv.vela) { p.wax = Math.min(MAX_WAX, p.wax + 50); say(g, 'Cabo de vela: +50 de cera.', 2); g.events.push({ type: 'wax' }); }
      else { give(g, item, n); say(g, `Encontraste: ${ITEMS[item].name}${n > 1 ? ` ×${n}` : ''}`, 2.6); }
      g.events.push({ type: 'pickup', item }, { type: 'save' });
      if (item === 'vela' && !g.flags.has('primer_corte')) { g.flags.add('primer_corte'); g.lightT = 3.5; }
    }
    updateMission(g);
  }
  // En qué cuarto está.
  const r = roomOf(p.x, p.y), rk = ROOM_KEY([r.cx, r.cy]);
  if (rk !== g.room) {
    g.room = rk; g.explored[rk] = 1;
    const z = zoneAt(r.cx, r.cy);
    if (z !== g.zone) { g.zone = z; g.events.push({ type: 'zone', zone: z }); }
  }
  if (g.zone === 'S' && Math.hypot(g.portal[0] - p.x, g.portal[1] - p.y) < 6 && !g.flags.has('vio_portal')) { g.flags.add('vio_portal'); updateMission(g); say(g, 'Una puerta de fuego flota en el aire. Delante, encadenada, una nena de luz azul...', 5); }
  updateEnemies(g, dt);
  updateProjs(g, dt);
}

// Volver al último lugar seguro después de desmayarse.
export function respawn(g: Game) {
  const p = g.p;
  p.x = g.checkpoint[0]; p.y = g.checkpoint[1]; p.hp = MAX_HP; p.wax = Math.max(p.wax, 60); p.inv = 1.5; p.kx = p.ky = 0;
  if (g.mode === 'normal' && !g.flags.has('portal_cerrado')) g.clock = Math.min(ECLIPSE - 5, g.clock + DEATH_MINUTES);
  for (const e of g.enemies) { if (e.kind === 'shade') e.alive = false; else { e.x = e.hx; e.y = e.hy; e.kx = e.ky = 0; e.retreat = 0; e.chasing = false; } }
  if (g.bossOn) { // la pelea con Malaquías vuelve a empezar desde la puerta roja
    g.bossOn = false; g.flags.delete('leyo_reves'); g.inv.lagrima = 1;
    for (const e of g.enemies) if (e.kind === 'boss' || e.minion) e.alive = false;
  }
  g.enemies = g.enemies.filter(e => e.alive);
  g.projs = [];
  g.phase = 'play';
  const r = roomOf(p.x, p.y); g.room = ROOM_KEY([r.cx, r.cy]); g.zone = zoneAt(r.cx, r.cy);
  say(g, g.mode === 'normal' && !g.flags.has('portal_cerrado') ? `Te despertaste en un lugar seguro. Pasaron ${DEATH_MINUTES} minutos...` : 'Te despertaste en un lugar seguro.', 4);
}
export function closeDoc(g: Game) { if (g.phase === 'doc') g.phase = g.dialog ? 'dialog' : 'play'; g.reading = null; }
export const takeEvents = (g: Game) => g.events.splice(0, g.events.length);
export const storyProgress = (g: Game) => g.docs.size;
export const DOC_TOTAL = Object.keys(DOCS).length;

// ── Guardar y seguir otro día.
export const SAVE_KEY = 'escritorio-personal-juegos:mansion-partida';
export interface Save {
  v: 1; mode: Mode; flags: string[]; docs: DocId[]; inv: Partial<Record<ItemId, number>>; taken: number[]; extra: { x: number; y: number; what: Pickup; taken: boolean }[];
  gates: boolean[]; exit: boolean; x: number; y: number; cp: [number, number]; clock: number; time: number; hp: number; wax: number;
  explored: number[]; dead: number[]; npcGone: NpcId[]; deaths: number; missionIdx: number; wrong: number;
}
export function toSave(g: Game): Save {
  const base = g.items.filter(i => i.i < g.baseItems);
  return {
    v: 1, mode: g.mode, flags: [...g.flags], docs: [...g.docs], inv: { ...g.inv }, taken: base.filter(i => i.taken).map(i => i.i),
    extra: g.items.filter(i => i.i >= g.baseItems).map(i => ({ x: i.x, y: i.y, what: i.what, taken: i.taken })),
    gates: g.gates.map(x => x.open), exit: g.exitGate.open, x: g.p.x, y: g.p.y, cp: g.checkpoint, clock: g.clock, time: g.time, hp: g.p.hp, wax: g.p.wax,
    explored: [...g.explored].map((v, i) => v ? i : -1).filter(i => i >= 0), dead: g.enemies.filter(e => e.id < g.baseEnemies && (!e.alive || e.dead)).map(e => e.id),
    npcGone: g.npcs.filter(n => n.gone).map(n => n.id), deaths: g.deaths, missionIdx: g.missionIdx, wrong: g.wrongTries,
  };
}
export function fromSave(s: Save): Game {
  const g = newGame(s.mode);
  g.flags = new Set(s.flags); g.docs = new Set(s.docs); g.inv = { ...s.inv };
  for (const i of s.taken) if (g.items[i]) g.items[i].taken = true;
  for (const e of s.extra ?? []) g.items.push({ i: g.items.length, ...e });
  s.gates.forEach((o, i) => { if (o && g.gates[i]) openGate(g, g.gates[i]); });
  if (s.exit) openGate(g, g.exitGate);
  g.events = [];
  g.p.x = s.cp[0]; g.p.y = s.cp[1]; g.checkpoint = s.cp; g.clock = s.clock; g.time = s.time; g.p.hp = Math.max(40, s.hp); g.p.wax = s.wax;
  for (const r of s.explored) g.explored[r] = 1;
  const dead = new Set(s.dead); g.enemies = g.enemies.filter(e => !dead.has(e.id));
  for (const id of s.npcGone) { const n = g.npcs.find(c => c.id === id); if (n) n.gone = true; }
  if (g.flags.has('cornelio_malo') && !s.npcGone.includes('cornelio')) { const n = g.npcs.find(c => c.id === 'cornelio'); if (n) n.gone = true; }
  if (g.flags.has('cornelio_malo') && !g.flags.has('cornelio_vencido')) { const n = g.npcs.find(c => c.id === 'cornelio')!; g.enemies.push(makeEnemy(g.nextId++, 'cornelio', n.x, n.y)); }
  if (g.flags.has('leyo_reves') && !g.flags.has('portal_cerrado')) { g.flags.delete('leyo_reves'); g.inv.lagrima = 1; }
  if (g.flags.has('primer_corte') && !g.flags.has('portal_cerrado')) g.lightT = 40;
  if (g.flags.has('portal_cerrado')) { for (const e of g.enemies) e.alive = false; g.enemies = []; }
  g.deaths = s.deaths; g.missionIdx = s.missionIdx; g.wrongTries = s.wrong;
  const r = roomOf(g.p.x, g.p.y); g.room = ROOM_KEY([r.cx, r.cy]); g.zone = zoneAt(r.cx, r.cy); g.explored[g.room] = 1;
  return g;
}
