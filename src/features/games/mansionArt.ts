// Mansión Umbral: el dibujo. Todo se dibuja en un lienzo chiquito (casilleros de 16 píxeles) que después se
// agranda sin suavizar: así queda pixel art de verdad. El mapa entero (pisos, paredes y muebles) se dibuja una
// sola vez en un lienzo grande; en cada cuadro se copia el pedazo que se ve y encima van los personajes, las
// puertas, la oscuridad y la luz de la vela.
import {
  FLOOR, GATE, GH, GW, MAP_H, MAP_W, ROOM_H, ROOM_W, WALL, isDark, lightRadius, nearThing, roomOf, zoneAt,
  type Enemy, type Furn, type Game, type Gate, type Zone,
} from './mansion';
import { NPCS } from './mansionStory';
import { BOSS, BUTLER, BUTLER_SEWN, GHOST_BAD, GHOST_GOOD, GIRL, HOUND, IMP, PLAYER, PRIEST, iconFor, sprite } from './mansionSprites';

export const T = 16;

interface ZP { f1: string; f2: string; f3: string; face: string; face2: string; rail: string; wain: string; wain2: string; cap: string; cap2: string }
const ZONE_PAL: Record<Zone, ZP> = {
  V: { f1: '#4e4658', f2: '#2e2836', f3: '#655c70', face: '#5a1c26', face2: '#6e2a32', rail: '#9a7434', wain: '#3a2418', wain2: '#4a301e', cap: '#1a1220', cap2: '#241a2c' },
  B: { f1: '#5a3a22', f2: '#4a2e1a', f3: '#2e1c10', face: '#1e3428', face2: '#2a4434', rail: '#8a6a2a', wain: '#3a2418', wain2: '#4a301e', cap: '#14121a', cap2: '#1e1a24' },
  C: { f1: '#6a3428', f2: '#58281e', f3: '#38160e', face: '#4a3a1c', face2: '#5c4a26', rail: '#8a6a2a', wain: '#3a2418', wain2: '#4a301e', cap: '#1a140e', cap2: '#241c14' },
  G: { f1: '#4a1c38', f2: '#3a142c', f3: '#5e2a48', face: '#1c2648', face2: '#28365e', rail: '#a08040', wain: '#2a1a2a', wain2: '#3a243a', cap: '#120e1e', cap2: '#1a1628' },
  K: { f1: '#4a4a54', f2: '#3c3c46', f3: '#2a2a32', face: '#3e3e4a', face2: '#4c4c5a', rail: '#2a2a34', wain: '#34343e', wain2: '#2a2a34', cap: '#18181e', cap2: '#222228' },
  I: { f1: '#2e4632', f2: '#263c2a', f3: '#4a3a24', face: '#1c3434', face2: '#2a4a4a', rail: '#2a2a2a', wain: '#2a2a2a', wain2: '#3a3a3a', cap: '#101a18', cap2: '#18241e' },
  S: { f1: '#2c2228', f2: '#231a20', f3: '#3a2a30', face: '#2e2026', face2: '#3a2830', rail: '#1a1014', wain: '#24181e', wain2: '#2e2026', cap: '#0e080c', cap2: '#160e12' },
};

const hash = (x: number, y: number, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
type C2 = CanvasRenderingContext2D;
const R = (c: C2, color: string, x: number, y: number, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const tileAt = (g: Game, x: number, y: number) => x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? WALL : g.tiles[y * MAP_W + x];
const floorish = (g: Game, x: number, y: number) => { const t = tileAt(g, x, y); return t !== WALL; };
const zoneOfTile = (x: number, y: number): Zone => { const r = roomOf(x + 0.5, y + 0.5); return zoneAt(r.cx, r.cy); };

function drawFloor(c: C2, z: Zone, tx: number, ty: number) {
  const P = ZONE_PAL[z], x = tx * T, y = ty * T, h = hash(tx, ty);
  switch (z) {
    case 'V': { // mármol en damero
      R(c, (tx + ty) & 1 ? P.f1 : P.f2, x, y, T, T);
      if (h < 0.5) { R(c, P.f3, x + 3 + Math.floor(h * 8), y + 4, 4, 1); R(c, P.f3, x + 6 + Math.floor(h * 6), y + 5, 3, 1); }
      R(c, 'rgba(0,0,0,0.25)', x, y + 15, 16, 1); R(c, 'rgba(0,0,0,0.25)', x + 15, y, 1, 16);
      break;
    }
    case 'B': { // tablas de madera
      R(c, P.f1, x, y, T, T);
      for (let k = 0; k < 4; k++) { R(c, P.f3, x, y + k * 4 + 3, T, 1); const sx = (Math.floor(hash(tx, ty, k) * 12) + 2); R(c, P.f3, x + sx, y + k * 4, 1, 3); R(c, P.f2, x + ((sx + 7) % 16), y + k * 4 + 1, 4, 1); }
      break;
    }
    case 'C': { // baldosas de barro
      for (let q = 0; q < 4; q++) { const qx = x + (q & 1) * 8, qy = y + (q >> 1) * 8; R(c, hash(tx, ty, q) < 0.5 ? P.f1 : P.f2, qx, qy, 8, 8); R(c, P.f3, qx, qy + 7, 8, 1); R(c, P.f3, qx + 7, qy, 1, 8); R(c, 'rgba(255,200,160,0.08)', qx, qy, 7, 1); }
      break;
    }
    case 'G': { // alfombra con rombos
      R(c, P.f2, x, y, T, T);
      R(c, P.f1, x + 1, y + 1, 14, 14);
      for (let k = 0; k < 4; k++) { R(c, P.f3, x + 7 - k, y + 3 + k, 2 + k * 2, 1); R(c, P.f3, x + 7 - k, y + 12 - k, 2 + k * 2, 1); }
      R(c, '#7a3a2a', x + 7, y + 7, 2, 2);
      break;
    }
    case 'K': { // lajas de piedra
      R(c, P.f1, x, y, T, T);
      const off = (ty & 1) * 8;
      R(c, P.f3, x, y + 7, 16, 1); R(c, P.f3, x, y + 15, 16, 1); R(c, P.f3, x + ((off + 3) % 16), y, 1, 7); R(c, P.f3, x + ((off + 11) % 16), y + 8, 1, 7);
      if (h < 0.3) R(c, P.f2, x + 2 + Math.floor(h * 30), y + 10, 3, 2);
      break;
    }
    case 'I': { // baldosas verdes con musgo y tierra
      R(c, (tx + ty) & 1 ? P.f1 : P.f2, x, y, T, T);
      R(c, '#1c2c1e', x, y + 15, 16, 1); R(c, '#1c2c1e', x + 15, y, 1, 16);
      if (h < 0.35) { R(c, P.f3, x + 3, y + 5, 6, 4); R(c, '#5a4a2e', x + 4, y + 6, 3, 1); }
      if (h > 0.8) { R(c, '#4a7a3a', x + 9, y + 2, 2, 1); R(c, '#4a7a3a', x + 10, y + 3, 1, 2); }
      break;
    }
    case 'S': { // piedra oscura con grietas
      R(c, P.f2, x, y, T, T);
      R(c, P.f1, x + 1, y + 1, 6, 5); R(c, P.f1, x + 9, y + 2, 6, 6); R(c, P.f1, x + 2, y + 9, 7, 6); R(c, P.f1, x + 11, y + 10, 4, 5);
      if (h < 0.4) { R(c, P.f3, x + 4, y + 7, 1, 3); R(c, P.f3, x + 5, y + 9, 3, 1); }
      if (h > 0.85) R(c, '#3a1014', x + 6, y + 4, 3, 2);
      break;
    }
  }
}
function drawWall(c: C2, g: Game, tx: number, ty: number) {
  const x = tx * T, y = ty * T, below = floorish(g, tx, ty + 1);
  const z = below ? zoneOfTile(tx, ty + 1) : zoneOfTile(tx, ty), P = ZONE_PAL[z];
  if (below) { // el frente de la pared (empapelado, guarda y zócalo)
    R(c, P.face, x, y, T, T);
    if (z === 'K' || z === 'S') { // bloques de piedra
      R(c, P.face2, x, y, T, T);
      for (const [yy, off] of [[2, 0], [7, 6], [12, 2]] as [number, number][]) { R(c, P.cap2, x, y + yy, 16, 1); R(c, P.cap2, x + off + 4, y + yy - 4, 1, 4); R(c, P.cap2, x + ((off + 12) % 16), y + yy - 4, 1, 4); }
      if (z === 'S' && hash(tx, ty) < 0.3) { R(c, '#5a1018', x + 5, y + 8, 1, 6); R(c, '#5a1018', x + 6, y + 10, 1, 3); }
    } else if (z === 'I') { // vidrios del invernadero
      R(c, '#1a2a2e', x, y, T, 11); R(c, '#2e4a52', x + 1, y + 1, 6, 9); R(c, '#2e4a52', x + 9, y + 1, 6, 9);
      R(c, '#4a7a82', x + 2, y + 2, 1, 3); R(c, '#4a7a82', x + 10, y + 2, 1, 3); R(c, P.wain2, x, y + 11, T, 5); R(c, P.wain, x, y + 15, T, 1);
    } else {
      for (let k = 0; k < 16; k += 4) R(c, P.face2, x + k + ((z === 'G') ? 1 : 0), y + 2, z === 'G' ? 2 : 1, 8);
      if (z === 'G') for (let k = 0; k < 16; k += 4) R(c, P.face, x + k + 1, y + 5, 2, 1);
      R(c, P.rail, x, y + 10, T, 1);
      R(c, P.wain2, x, y + 11, T, 4); R(c, P.wain, x + 2, y + 12, 5, 2); R(c, P.wain, x + 9, y + 12, 5, 2); R(c, '#120a0a', x, y + 15, T, 1);
    }
    R(c, P.cap, x, y, T, 2); R(c, 'rgba(0,0,0,0.35)', x, y + 2, T, 1);
  } else { // el techo de la pared
    R(c, P.cap, x, y, T, T);
    if (hash(tx, ty) < 0.5) R(c, P.cap2, x + 3, y + 5, 5, 1);
    if (floorish(g, tx - 1, ty)) R(c, '#000000', x, y, 1, T);
    if (floorish(g, tx + 1, ty)) R(c, '#000000', x + 15, y, 1, T);
    if (floorish(g, tx, ty - 1)) R(c, P.cap2, x, y, T, 1);
  }
}

// ── Muebles.
function drawFurn(c: C2, f: Furn, z: Zone) {
  const x = f.x * T, y = f.y * T, w = f.w * T, h = f.h * T, P = ZONE_PAL[z];
  const wood = '#5a3620', wood2 = '#3e2414', woodL = '#7a4a2c', K = '#120a10';
  switch (f.kind) {
    case 'shelf': {
      R(c, K, x, y - 6, w, h + 6); R(c, wood2, x + 1, y - 5, w - 2, h + 4);
      for (let row = 0; row < 3; row++) {
        const yy = y - 4 + row * 7;
        for (let bx = x + 2; bx < x + w - 2;) { const bw = 1 + Math.floor(hash(bx, yy) * 3), col = ['#7a1e1e', '#1e4a2e', '#2a3a6a', '#8a6a2a', '#5a2a5a', '#3a2a1a'][Math.floor(hash(bx, yy, 3) * 6)]; R(c, col, bx, yy, bw, 6); R(c, 'rgba(255,255,255,0.15)', bx, yy + 1, bw, 1); bx += bw + (hash(bx, yy, 5) < 0.1 ? 2 : 0); }
        R(c, woodL, x + 1, yy + 6, w - 2, 1);
      }
      break;
    }
    case 'fireplace': {
      R(c, K, x, y - 4, w, h + 4); R(c, '#6a6a76', x + 1, y - 3, w - 2, h + 2); R(c, '#8a8a96', x + 1, y - 3, w - 2, 3);
      R(c, '#140808', x + 8, y + 1, w - 16, h - 2);
      R(c, '#ff8a1e', x + 12, y + 9, w - 24, 4); R(c, '#ffd84a', x + 15, y + 8, w - 30, 3); R(c, '#e83018', x + 10, y + 12, w - 20, 2);
      R(c, '#3a2418', x + 10, y + 13, w - 20, 2);
      break;
    }
    case 'wardrobe': case 'cupboard': {
      R(c, K, x, y - 8, w, h + 8); R(c, f.kind === 'cupboard' ? '#4a3a2a' : wood, x + 1, y - 7, w - 2, h + 6);
      R(c, wood2, x + w / 2 - 1, y - 6, 1, h + 4); R(c, woodL, x + 2, y - 7, w - 4, 1);
      R(c, '#c9a040', x + w / 2 - 3, y + 2, 1, 2); R(c, '#c9a040', x + w / 2 + 2, y + 2, 1, 2);
      if (f.kind === 'cupboard') for (let k = 0; k < 3; k++) R(c, '#d8d0c0', x + 4 + k * 8, y - 5, 4, 3);
      break;
    }
    case 'clock': {
      R(c, K, x + 2, y - 12, 12, 28); R(c, wood, x + 3, y - 11, 10, 26); R(c, '#e8e0c8', x + 4, y - 9, 8, 8); R(c, K, x + 7, y - 7, 1, 3); R(c, K, x + 8, y - 5, 2, 1);
      R(c, '#c9a040', x + 7, y + 3, 2, 6); R(c, '#c9a040', x + 6, y + 8, 4, 3);
      break;
    }
    case 'armor': {
      R(c, '#1a1a22', x + 4, y + 13, 8, 2);
      R(c, K, x + 4, y - 9, 8, 22); R(c, '#9a9aa8', x + 5, y - 8, 6, 6); R(c, '#2a2a34', x + 6, y - 5, 4, 1);
      R(c, '#7a7a88', x + 3, y - 2, 10, 8); R(c, '#b8b8c4', x + 5, y - 1, 2, 5); R(c, '#7a7a88', x + 5, y + 6, 2, 7); R(c, '#7a7a88', x + 9, y + 6, 2, 7);
      R(c, '#c0c0cc', x + 13, y - 12, 1, 24); R(c, '#8a8a98', x + 12, y - 14, 3, 3);
      break;
    }
    case 'plant': case 'roses': {
      R(c, K, x + 4, y + 8, 8, 7); R(c, '#7a3a20', x + 5, y + 9, 6, 5);
      const leaf = f.kind === 'roses' ? '#1e2a1e' : z === 'I' ? '#3a6a2a' : '#2a4a24';
      R(c, leaf, x + 2, y - 2, 12, 10); R(c, f.kind === 'roses' ? '#2a3a2a' : '#4a7a3a', x + 4, y - 4, 8, 6);
      if (f.kind === 'roses') for (const [a, b] of [[4, 0], [9, -2], [7, 4], [11, 3]]) { R(c, '#1a0a10', x + a, y + b, 2, 2); R(c, '#4a0a1a', x + a, y + b, 1, 1); }
      else { R(c, '#5a9a4a', x + 6, y - 3, 1, 2); R(c, '#5a9a4a', x + 10, y, 1, 2); }
      break;
    }
    case 'statue': {
      R(c, K, x + 2, y + 9, 12, 7); R(c, '#7a7a84', x + 3, y + 10, 10, 5);
      R(c, '#9a9aa4', x + 5, y - 10, 6, 20); R(c, '#b0b0ba', x + 6, y - 13, 4, 4); R(c, '#6a6a74', x + 5, y - 2, 6, 1); R(c, '#9a9aa4', x + 3, y - 6, 2, 6); R(c, '#9a9aa4', x + 11, y - 6, 2, 6);
      R(c, '#3a3a44', x + 7, y - 12, 1, 1); R(c, '#3a3a44', x + 9, y - 12, 1, 1);
      break;
    }
    case 'armchair': case 'chair': {
      const cl = f.kind === 'chair' ? wood : ['#6a1a2a', '#2a4a3a', '#3a2a5a', '#6a4a1a'][f.v];
      R(c, K, x + 2, y - 2, 12, 16); R(c, cl, x + 3, y - 1, 10, 6); R(c, f.kind === 'chair' ? woodL : '#ffffff22', x + 4, y, 8, 1);
      R(c, cl, x + 3, y + 5, 10, 5); R(c, wood2, x + 3, y + 10, 2, 4); R(c, wood2, x + 11, y + 10, 2, 4);
      if (f.kind === 'armchair') { R(c, cl, x + 1, y + 3, 3, 6); R(c, cl, x + 12, y + 3, 3, 6); }
      break;
    }
    case 'candelabra': {
      R(c, K, x + 5, y + 12, 6, 3); R(c, '#c9a040', x + 6, y + 12, 4, 2); R(c, '#c9a040', x + 7, y - 2, 2, 14);
      R(c, '#c9a040', x + 3, y - 2, 10, 1); for (const a of [3, 7, 11]) { R(c, '#e8e0d0', x + a, y - 5, 2, 3); R(c, '#ffd84a', x + a, y - 7, 2, 2); }
      break;
    }
    case 'table': case 'longtable': {
      R(c, K, x, y - 2, w, h + 2); R(c, wood, x + 1, y - 1, w - 2, h - 3); R(c, woodL, x + 1, y - 1, w - 2, 1);
      R(c, '#d8d0c0', x + 3, y + 1, w - 6, h - 8); R(c, '#b8b0a0', x + 3, y + h - 8, w - 6, 1);
      R(c, wood2, x + 2, y + h - 4, 2, 4); R(c, wood2, x + w - 4, y + h - 4, 2, 4);
      for (let k = 0; k < f.w; k++) { const px = x + k * T + 5; if (hash(f.x + k, f.y) < 0.5) { R(c, '#e8e8f0', px, y + 4, 5, 4); R(c, '#b0b0c0', px + 1, y + 5, 3, 2); } else { R(c, '#c9a040', px + 2, y + 1, 1, 6); R(c, '#ffd84a', px + 2, y - 1, 1, 2); } }
      break;
    }
    case 'rug': {
      const col = ['#5a1a1a', '#1a3a4a', '#4a2a10', '#3a1a4a'][f.v];
      R(c, '#c9a040', x + 2, y + 2, w - 4, h - 4); R(c, col, x + 3, y + 3, w - 6, h - 6);
      R(c, '#c9a04088', x + 6, y + 6, w - 12, 1); R(c, '#c9a04088', x + 6, y + h - 7, w - 12, 1); R(c, '#c9a04088', x + 6, y + 6, 1, h - 12); R(c, '#c9a04088', x + w - 7, y + 6, 1, h - 12);
      R(c, '#c9a040', x + w / 2 - 2, y + h / 2 - 2, 4, 4);
      break;
    }
    case 'piano': {
      R(c, K, x, y - 4, w, h + 4); R(c, '#14101a', x + 1, y - 3, w - 2, h + 2); R(c, '#2a2432', x + 2, y - 2, w - 4, 6);
      R(c, '#e8e8e8', x + 2, y + 6, w - 4, 4); for (let k = 0; k < w - 4; k += 3) R(c, K, x + 3 + k, y + 6, 1, 3);
      break;
    }
    case 'bed': {
      R(c, K, x, y - 4, w, h + 4); R(c, wood, x + 1, y - 3, w - 2, 5); R(c, '#e8e0d0', x + 2, y + 2, w - 4, 6);
      R(c, ['#6a1a2a', '#2a3a6a', '#4a2a5a', '#2a4a3a'][f.v], x + 1, y + 8, w - 2, h - 10); R(c, '#ffffff22', x + 1, y + 8, w - 2, 1); R(c, wood2, x + 1, y + h - 2, w - 2, 2);
      break;
    }
    case 'pew': {
      R(c, K, x, y - 4, w, h + 2); R(c, wood, x + 1, y - 3, w - 2, 5); R(c, woodL, x + 1, y - 3, w - 2, 1); R(c, wood2, x + 1, y + 2, w - 2, 7); R(c, wood, x + 1, y + 9, w - 2, 3);
      break;
    }
    case 'altar': {
      R(c, K, x, y - 4, w, h + 4); R(c, '#d8d0c0', x + 1, y - 3, w - 2, h + 2); R(c, '#8a1a1a', x + 1, y - 3, w - 2, 4); R(c, '#c9a040', x + 1, y + 1, w - 2, 1);
      R(c, '#c9a040', x + w / 2 - 1, y - 14, 2, 11); R(c, '#c9a040', x + w / 2 - 4, y - 11, 8, 2);
      for (const a of [6, w - 8]) { R(c, '#e8e0d0', x + a, y - 9, 2, 6); R(c, '#ffd84a', x + a, y - 11, 2, 2); }
      break;
    }
    case 'barrel': case 'crate': {
      if (f.kind === 'barrel') { R(c, K, x + 2, y - 2, 12, 17); R(c, '#6a4024', x + 3, y - 1, 10, 15); R(c, '#2a2a2a', x + 3, y + 2, 10, 1); R(c, '#2a2a2a', x + 3, y + 10, 10, 1); R(c, '#8a5a34', x + 5, y - 1, 2, 15); R(c, '#4a2c18', x + 4, y - 1, 8, 2); }
      else { R(c, K, x + 1, y - 1, 14, 16); R(c, '#7a5a34', x + 2, y, 12, 14); R(c, '#4a3420', x + 2, y + 6, 12, 1); R(c, '#4a3420', x + 7, y, 1, 14); R(c, '#9a7a4a', x + 2, y, 12, 1); }
      break;
    }
    case 'coffin': {
      R(c, K, x + 1, y - 1, 14, h + 1); R(c, '#3a2418', x + 2, y, 12, h - 2); R(c, '#5a3620', x + 3, y + 1, 10, h - 4); R(c, '#c9a040', x + 7, y + 4, 2, 8); R(c, '#c9a040', x + 5, y + 6, 6, 2);
      break;
    }
    case 'pentagram': {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 3;
      c.fillStyle = '#7a0a14';
      for (let a = 0; a < Math.PI * 2; a += 0.05) c.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
      const pts = [0, 1, 2, 3, 4].map(k => [cx + Math.cos(-Math.PI / 2 + k * Math.PI * 4 / 5) * r, cy + Math.sin(-Math.PI / 2 + k * Math.PI * 4 / 5) * r]);
      for (let k = 0; k < 5; k++) { const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % 5]; for (let s = 0; s <= 1; s += 0.02) c.fillRect(Math.round(ax + (bx - ax) * s), Math.round(ay + (by - ay) * s), 1, 1); }
      break;
    }
    case 'blood': {
      const col = '#5a0a12';
      for (let k = 0; k < 6; k++) R(c, col, x + Math.floor(hash(f.x, f.y, k) * (w - 4)) + 1, y + Math.floor(hash(f.x, f.y, k + 9) * (h - 4)) + 1, 2 + Math.floor(hash(f.x, k) * 4), 2 + Math.floor(hash(f.y, k) * 3));
      R(c, '#7a1018', x + w / 2 - 2, y + h / 2 - 1, 4, 3);
      break;
    }
    case 'stove': {
      R(c, K, x, y - 6, w, h + 6); R(c, '#2a2a30', x + 1, y - 5, w - 2, h + 4); R(c, '#4a4a52', x + 1, y - 5, w - 2, 2);
      R(c, '#14141a', x + 4, y + 2, 10, 8); R(c, '#ff6a1a', x + 6, y + 7, 6, 2); R(c, '#4a4a52', x + 18, y - 2, 10, 3); R(c, '#6a6a72', x + 20, y - 5, 6, 3);
      break;
    }
    case 'flowerbed': {
      R(c, K, x, y, w, h); R(c, '#6a6a74', x + 1, y + 1, w - 2, h - 2); R(c, '#3a2a1a', x + 3, y + 3, w - 6, h - 6);
      for (let k = 0; k < 10; k++) { const px = x + 4 + Math.floor(hash(f.x, f.y, k) * (w - 9)), py = y + 3 + Math.floor(hash(f.x, f.y, k + 20) * (h - 8)); R(c, '#1e2a1e', px, py, 4, 4); R(c, z === 'I' && k % 3 === 0 ? '#4a0a1a' : '#2a3a2a', px + 1, py, 2, 2); }
      break;
    }
    case 'fountain': {
      R(c, K, x + 1, y + 1, w - 2, h - 2); R(c, '#7a7a84', x + 2, y + 2, w - 4, h - 4); R(c, '#1a3a4a', x + 4, y + 4, w - 8, h - 8); R(c, '#2a5a6a', x + 6, y + 6, 4, 2);
      R(c, '#9a9aa4', x + w / 2 - 2, y + 4, 4, 14); R(c, '#b0b0ba', x + w / 2 - 3, y + 2, 6, 3);
      break;
    }
    case 'bones': {
      R(c, '#d8d0b8', x + 3, y + 9, 8, 2); R(c, '#d8d0b8', x + 2, y + 8, 2, 4); R(c, '#d8d0b8', x + 10, y + 8, 2, 4);
      R(c, '#e8e0c8', x + 8, y + 2, 6, 5); R(c, K, x + 9, y + 4, 1, 1); R(c, K, x + 12, y + 4, 1, 1); R(c, '#e8e0c8', x + 9, y + 7, 4, 1);
      break;
    }
    case 'cage': {
      R(c, K, x + 1, y - 6, 14, 21); R(c, '#2a2a30', x + 2, y - 5, 12, 19);
      for (let k = 0; k < 12; k += 3) R(c, '#6a6a74', x + 2 + k, y - 5, 1, 19); R(c, '#6a6a74', x + 2, y - 5, 12, 1); R(c, '#6a6a74', x + 2, y + 13, 12, 1);
      R(c, '#d8d0b8', x + 6, y + 9, 4, 3);
      break;
    }
    case 'globe': {
      R(c, wood, x + 7, y + 6, 2, 8); R(c, wood2, x + 4, y + 13, 8, 2); R(c, K, x + 3, y - 4, 10, 10); R(c, '#2a5a8a', x + 4, y - 3, 8, 8); R(c, '#5a8a3a', x + 5, y - 2, 3, 3); R(c, '#5a8a3a', x + 9, y + 1, 2, 3); R(c, '#c9a040', x + 2, y + 1, 1, 1);
      break;
    }
    case 'books': {
      for (let k = 0; k < 5; k++) { const col = ['#7a1e1e', '#1e4a2e', '#2a3a6a', '#8a6a2a', '#5a2a5a'][(k + f.v) % 5]; R(c, K, x + 2 + (k & 1), y + 12 - k * 3, 12, 3); R(c, col, x + 3 + (k & 1), y + 12 - k * 3, 10, 2); R(c, '#e8e0d0', x + 12 + (k & 1), y + 12 - k * 3, 1, 2); }
      break;
    }
    case 'safe': {
      R(c, K, x + 1, y - 4, 14, 19); R(c, '#4a4a56', x + 2, y - 3, 12, 17); R(c, '#6a6a78', x + 2, y - 3, 12, 2);
      R(c, '#2a2a34', x + 4, y, 8, 8); R(c, '#c9a040', x + 6, y + 2, 4, 4); R(c, K, x + 7, y + 3, 2, 2); R(c, '#9a9aa8', x + 11, y + 9, 2, 3);
      break;
    }
    case 'mirror': {
      if (f.wall) { R(c, '#c9a040', x + 3, y + 1, 10, 9); R(c, '#4a5a6a', x + 4, y + 2, 8, 7); R(c, '#8aa0b4', x + 5, y + 3, 2, 3); R(c, '#2a2a34', x + 8, y + 5, 1, 4); break; }
      R(c, K, x + 3, y - 10, 10, 25); R(c, '#c9a040', x + 4, y - 9, 8, 23); R(c, '#4a5a6a', x + 5, y - 8, 6, 20); R(c, '#8aa0b4', x + 6, y - 7, 2, 6); R(c, '#2a2a34', x + 8, y - 2, 1, 6); R(c, '#2a2a34', x + 7, y + 4, 2, 1);
      break;
    }
    // Lo que va colgado en la pared.
    case 'painting': {
      const fr = '#9a7434';
      R(c, K, x + 2, y + 1, 12, 9); R(c, fr, x + 3, y + 2, 10, 7);
      const bg = ['#2a1a1a', '#1a2a1a', '#1a1a2a', '#2a2418'][f.v];
      R(c, bg, x + 4, y + 3, 8, 5);
      if (f.v === 0 || f.v === 2) { R(c, '#c89a7a', x + 7, y + 4, 2, 2); R(c, '#3a2a2a', x + 6, y + 6, 4, 2); R(c, '#ff2a1a', x + 7, y + 4, 1, 1); }
      else { R(c, '#4a6a3a', x + 4, y + 6, 8, 2); R(c, '#6a6a8a', x + 9, y + 4, 2, 2); }
      break;
    }
    case 'window': {
      R(c, K, x + 3, y + 1, 10, 10); R(c, '#0e1428', x + 4, y + 2, 8, 8); R(c, '#2a3048', x + 7, y + 2, 1, 8); R(c, '#2a3048', x + 4, y + 5, 8, 1);
      R(c, '#e8e8f0', x + 9, y + 3, 1, 1); R(c, '#6a1a1a', x + 3, y, 3, 11); R(c, '#6a1a1a', x + 10, y, 3, 11);
      break;
    }
    case 'stainedglass': {
      R(c, K, x + 4, y, 8, 11); const cols = ['#8a1a1a', '#1a3a8a', '#c9a040', '#2a6a2a'];
      for (let k = 0; k < 8; k++) R(c, cols[(k + f.v) % 4], x + 5 + (k % 2) * 3, y + 1 + Math.floor(k / 2) * 2, 3, 2);
      R(c, K, x + 7, y, 1, 11);
      break;
    }
    case 'torch': {
      R(c, '#3a2418', x + 7, y + 5, 2, 7); R(c, '#6a6a74', x + 6, y + 9, 4, 1); R(c, '#ff6a1a', x + 6, y + 2, 4, 4); R(c, '#ffd84a', x + 7, y + 3, 2, 2);
      break;
    }
    case 'chains': {
      for (const a of [4, 11]) for (let k = 0; k < 12; k += 2) R(c, (k / 2) % 2 ? '#6a6a74' : '#4a4a54', x + a, y + k, 1, 2);
      R(c, '#5a0a12', x + 11, y + 12, 1, 3);
      break;
    }
    case 'cobweb': {
      const L = f.v ? -1 : 1, ox = f.v ? x + 15 : x;
      c.fillStyle = 'rgba(210,210,220,0.45)';
      for (let k = 0; k < 9; k++) { c.fillRect(ox + L * k, y, 1, 1); c.fillRect(ox, y + k, 1, 1); c.fillRect(ox + L * k, y + k, 1, 1); }
      for (let k = 0; k < 6; k++) { c.fillRect(ox + L * k, y + 5, 1, 1); c.fillRect(ox + L * 5, y + k, 1, 1); }
      break;
    }
  }
  void P;
}

// El mapa entero, una sola vez (es siempre el mismo).
let mapCanvas: HTMLCanvasElement | null = null;
function mapLayer(g: Game) {
  if (mapCanvas) return mapCanvas;
  const c = document.createElement('canvas'); c.width = MAP_W * T; c.height = MAP_H * T;
  const ctx = c.getContext('2d')!;
  for (let ty = 0; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) {
    if (tileAt(g, tx, ty) === WALL) drawWall(ctx, g, tx, ty); else drawFloor(ctx, zoneOfTile(tx, ty), tx, ty);
  }
  // Sombra suave al pie de las paredes.
  for (let ty = 1; ty < MAP_H; ty++) for (let tx = 0; tx < MAP_W; tx++) if (tileAt(g, tx, ty) !== WALL && tileAt(g, tx, ty - 1) === WALL) { R(ctx, 'rgba(0,0,0,0.35)', tx * T, ty * T, T, 3); R(ctx, 'rgba(0,0,0,0.18)', tx * T, ty * T + 3, T, 2); }
  for (const f of g.furn) drawFurn(ctx, f, zoneOfTile(f.x, f.wall ? f.y + 1 : f.y));
  mapCanvas = c;
  return c;
}

// ── Puertas entre alas (se dibujan aparte porque se abren).
const GATE_COL: Record<string, string> = { hierro: '#8a8a98', plata: '#e4e8f0', invernadero: '#5aa84a', dorada: '#f0c040', sotano: '#c02020', salida: '#c02020', reloj: '#c9a040' };
function drawGate(c: C2, gate: Gate, t: number) {
  const xs = gate.tiles.map(p => p[0]), ys = gate.tiles.map(p => p[1]);
  const x = Math.min(...xs) * T, y = Math.min(...ys) * T, w = (Math.max(...xs) - Math.min(...xs) + 1) * T, h = (Math.max(...ys) - Math.min(...ys) + 1) * T;
  const K = '#120a10', col = GATE_COL[gate.kind];
  if (gate.kind === 'reloj') { // el reloj de pie gigante, parado a las 3:33
    R(c, K, x + 4, y - 20, w - 8, h + 20); R(c, '#4a2614', x + 5, y - 19, w - 10, h + 18); R(c, '#6a3a20', x + 6, y - 19, w - 12, 2);
    R(c, K, x + 9, y - 16, 14, 14); R(c, '#e8e0c8', x + 10, y - 15, 12, 12);
    R(c, K, x + 15, y - 13, 1, 5); R(c, K, x + 16, y - 9, 1, 1); R(c, K, x + 13, y - 10, 3, 1); // agujas
    R(c, '#120a10', x + 11, y, 10, 13); R(c, '#2a1a10', x + 12, y + 1, 8, 11);
    return;
  }
  if (gate.horiz) { // puerta doble, de frente
    const dark = gate.kind === 'sotano' || gate.kind === 'salida';
    R(c, K, x - 1, y - 6, w + 2, h + 6); R(c, dark ? '#1a0e10' : '#4a2a18', x, y - 5, w, h + 4);
    R(c, K, x + w / 2 - 1, y - 5, 2, h + 4);
    for (const px of [x + 3, x + w / 2 + 3]) { R(c, dark ? '#2a1418' : '#5a3620', px, y - 3, w / 2 - 6, 5); R(c, dark ? '#2a1418' : '#5a3620', px, y + 4, w / 2 - 6, 6); }
    R(c, col, x + w / 2 - 4, y + 2, 2, 3); R(c, col, x + w / 2 + 2, y + 2, 2, 3);
    if (dark) { const a = 0.45 + Math.sin(t * 4) * 0.35; c.fillStyle = `rgba(255,40,30,${a})`; c.fillRect(x + w / 2 - 5, y - 2, 10, 2); c.fillRect(x + w / 2 - 1, y - 6, 2, 10); c.fillRect(x + w / 2 - 4, y + 4, 8, 1); }
    R(c, col, x + w / 2 - 2, y + 6, 4, 4); R(c, K, x + w / 2 - 1, y + 7, 2, 2);
  } else { // de costado (pared vertical)
    R(c, K, x + 3, y - 4, 10, h + 4); R(c, '#4a2a18', x + 4, y - 3, 8, h + 2); R(c, '#5a3620', x + 5, y, 6, h - 4);
    R(c, col, x + 5, y + h / 2 - 3, 6, 6); R(c, K, x + 7, y + h / 2 - 1, 2, 2);
    for (let k = 4; k < h; k += 8) R(c, '#3a2010', x + 4, y + k, 8, 1);
  }
}

// ── Personajes.
const FRAMES = [1, 0, 2, 0];
function shadow(c: C2, x: number, y: number, w = 10) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(Math.round(x - w / 2), Math.round(y - 1), w, 2); c.fillRect(Math.round(x - w / 2 + 2), Math.round(y - 2), w - 4, 4); }
function blit(c: C2, img: HTMLCanvasElement, x: number, y: number, flip = false, alpha = 1) {
  c.save(); c.globalAlpha = alpha;
  if (flip) { c.translate(Math.round(x) + img.width, Math.round(y)); c.scale(-1, 1); c.drawImage(img, 0, 0); }
  else c.drawImage(img, Math.round(x), Math.round(y));
  c.restore();
}
function whiteFlash(c: C2, img: HTMLCanvasElement, x: number, y: number, flip: boolean) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.8; blit(c, img, x, y, flip); c.restore();
}
function drawPlayer(c: C2, g: Game, sx: number, sy: number) {
  const p = g.p, f = p.moving ? FRAMES[Math.floor(p.walk) % 4] : 0;
  if (p.inv > 0 && Math.floor(p.inv * 14) % 2 === 0 && g.phase === 'play') return;
  const rows = p.face === 'down' ? PLAYER.down[f] : p.face === 'up' ? PLAYER.up[f] : PLAYER.side[f];
  const img = sprite(rows, {}, `pl-${p.face === 'left' ? 'right' : p.face}-${f}`);
  const bob = p.moving && f !== 0 ? -1 : 0;
  shadow(c, sx, sy, 10);
  const hand = p.face === 'down' ? [5, -5] : p.face === 'up' ? [-6, -6] : p.face === 'right' ? [3, -6] : [-4, -6];
  const drawCandle = () => { if (!g.inv.vela) return; const hx = Math.round(sx + hand[0]), hy = Math.round(sy + hand[1] + bob); R(c, '#e8e0d0', hx, hy - 4, 2, 4); R(c, '#120a10', hx - 1, hy, 4, 1); if (g.inv.fosforos && g.p.wax > 0) { const fl = Math.floor(g.time * 12) % 2; R(c, '#ff9a2a', hx, hy - 6 - fl, 2, 2); R(c, '#ffe27a', hx, hy - 5, 1 + fl, 1); } };
  if (p.face === 'up') drawCandle();
  blit(c, img, sx - 8, sy - 15 + bob, p.face === 'left');
  if (p.face !== 'up') drawCandle();
  if (p.swing > 0) { // el crucifijo en el aire
    const k = 1 - p.swing / 0.26, [fx, fy] = p.face === 'down' ? [0, 1] : p.face === 'up' ? [0, -1] : p.face === 'right' ? [1, 0] : [-1, 0];
    const cx = sx + fx * 12, cy = sy - 7 + fy * 11;
    c.save(); c.globalAlpha = 1 - k * 0.6;
    R(c, '#120a10', Math.round(cx) - 1, Math.round(cy) - 5, 4, 11); R(c, '#ffe27a', Math.round(cx), Math.round(cy) - 4, 2, 9); R(c, '#120a10', Math.round(cx) - 3, Math.round(cy) - 3, 8, 4); R(c, '#ffe27a', Math.round(cx) - 2, Math.round(cy) - 2, 6, 2);
    c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,230,140,${0.5 * (1 - k)})`;
    for (let a = -1.2; a <= 1.2; a += 0.15) { const ang = Math.atan2(fy, fx) + a; c.fillRect(Math.round(sx + Math.cos(ang) * (14 + k * 6)), Math.round(sy - 7 + Math.sin(ang) * (14 + k * 6)), 2, 2); }
    c.restore();
  }
}
const NPC_SWAP: Record<string, Record<string, string>> = {
  ambrosio: { H: '#e8e8f0', h: '#c8c8d8', s: '#b8c8d8', S: '#8a9ab0' },
  bartolome: { H: '#b8c8d8', h: '#b8c8d8', s: '#b8c8d8', S: '#8a9ab0' },
  cornelio: { H: '#1a1a22', h: '#2a2a34', s: '#c8c8d0', S: '#9a9aa8' },
  teodoro: { H: '#6a6a74', h: '#8a8a94', s: '#b0c0d0', S: '#8090a8' },
};
function npcSprite(id: string) {
  const kind = NPCS[id as keyof typeof NPCS].kind;
  if (kind === 'butler') return sprite(id === 'teodoro' ? BUTLER_SEWN : BUTLER, NPC_SWAP[id], `npc-${id}`);
  if (kind === 'girl') return sprite(GIRL, {}, 'npc-girl');
  if (kind === 'priest') return sprite(PRIEST, {}, 'npc-priest');
  return sprite(GHOST_GOOD[0], id === 'rosa' ? { i: '#e8d8f0', I: '#b0a0c8' } : {}, `npc-${id}`);
}
function drawEnemy(c: C2, e: Enemy, sx: number, sy: number, t: number) {
  const fade = e.dead ? Math.max(0, 1 - e.dead / 0.6) : 1;
  const fr = Math.floor(e.t * (e.kind === 'hound' ? 10 : 5)) % 2;
  let img: HTMLCanvasElement, ox = 8, oy = 15, alpha = fade, flip = e.face < 0, bob = 0;
  switch (e.kind) {
    case 'ghost': img = sprite(GHOST_BAD[fr], {}, `gb-${fr}`); alpha *= 0.88; bob = Math.round(Math.sin(e.t * 3) * 2) - 4; break;
    case 'shade': img = sprite(GHOST_BAD[fr], { v: '#0a060e', V: '#1a1220', R: '#ffffff', f: '#ffffff', e: '#0a060e', d: '#0a060e' }, `sh-${fr}`); alpha *= 0.92; bob = Math.round(Math.sin(e.t * 4) * 2) - 3; break;
    case 'cornelio': img = sprite(BUTLER, { ...NPC_SWAP.cornelio, s: '#d07070', S: '#a04040', k: '#2a0000' }, 'cornelio-mal'); bob = Math.round(Math.sin(e.t * 3) * 2) - 3; break;
    case 'imp': img = sprite(IMP[e.chasing ? fr : 0], {}, `imp-${e.chasing ? fr : 0}`); break;
    case 'hound': img = sprite(HOUND[Math.hypot(e.vx, e.vy) > 0.3 ? fr : 0], {}, `hd-${Math.hypot(e.vx, e.vy) > 0.3 ? fr : 0}`); break;
    case 'boss': img = sprite(BOSS, {}, 'boss'); ox = 32; oy = 60; bob = Math.round(Math.sin(t * 2) * 2); flip = false; break;
  }
  if (e.kind === 'boss') { // el jefe se dibuja al doble (64 × 64)
    shadow(c, sx, sy, 40);
    c.save(); c.globalAlpha = fade; c.drawImage(img!, Math.round(sx - ox), Math.round(sy - oy + bob), 64, 64);
    if (e.hurt > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7; c.drawImage(img!, Math.round(sx - ox), Math.round(sy - oy + bob), 64, 64); }
    c.restore(); return;
  }
  if (e.kind !== 'ghost' && e.kind !== 'shade') shadow(c, sx, sy, 10);
  else { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(Math.round(sx - 4), Math.round(sy - 1), 8, 2); }
  const scale = e.dead ? 1 + e.dead : 1;
  if (scale !== 1) { c.save(); c.translate(Math.round(sx), Math.round(sy - oy / 2)); c.scale(1 / scale, scale); blit(c, img!, -ox, -oy / 2 + bob, flip, alpha); c.restore(); }
  else { blit(c, img!, sx - ox, sy - oy + bob, flip, alpha); if (e.hurt > 0) whiteFlash(c, img!, sx - ox, sy - oy + bob, flip); }
}

// ── La luz.
let darkCanvas: HTMLCanvasElement | null = null;
function hole(d: C2, x: number, y: number, r: number, strength = 1) {
  const gr = d.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(0,0,0,${strength})`); gr.addColorStop(0.55, `rgba(0,0,0,${strength})`); gr.addColorStop(0.72, `rgba(0,0,0,${strength * 0.7})`);
  gr.addColorStop(0.86, `rgba(0,0,0,${strength * 0.32})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  d.fillStyle = gr; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill();
}
function glow(c: C2, x: number, y: number, r: number, color: string) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
}

let lightning = 0;
export function flashLightning() { lightning = 0.35; }

// ── Un cuadro completo. W × H en píxeles del juego (casilleros de 16).
export function drawGame(c: C2, g: Game, W: number, H: number, dt: number) {
  lightning = Math.max(0, lightning - dt);
  c.imageSmoothingEnabled = false;
  const p = g.p;
  let camX = Math.round(p.x * T - W / 2), camY = Math.round(p.y * T - 8 - H / 2);
  camX = Math.max(-T, Math.min(MAP_W * T - W + T, camX)); camY = Math.max(-T, Math.min(MAP_H * T - H + T * 2, camY));
  if (g.shake > 0) { camX += Math.round((Math.random() - 0.5) * 6 * g.shake); camY += Math.round((Math.random() - 0.5) * 6 * g.shake); }
  R(c, '#000000', 0, 0, W, H);
  c.drawImage(mapLayer(g), camX, camY, W, H, 0, 0, W, H);
  c.save(); c.translate(-camX, -camY);
  const inView = (x: number, y: number, m = 3) => x * T > camX - m * T && x * T < camX + W + m * T && y * T > camY - m * T && y * T < camY + H + m * T;
  // Las ventanas se iluminan con los relámpagos.
  if (lightning > 0) for (const f of g.furn) if ((f.kind === 'window' || f.kind === 'stainedglass') && inView(f.x, f.y)) { c.fillStyle = `rgba(220,230,255,${lightning * 2})`; c.fillRect(f.x * T + 4, f.y * T + 2, 8, 8); }
  // La salida abierta: la luz del amanecer.
  if (g.exitGate.open && inView(g.exitGate.tiles[0][0], g.exitGate.tiles[0][1])) { const [ex, ey] = g.exitGate.tiles[0]; glow(c, ex * T + T, ey * T + 8, 40, 'rgba(255,200,140,0.5)'); }
  for (const gate of [...g.gates, g.exitGate]) if (!gate.open && inView(gate.tiles[0][0], gate.tiles[0][1])) drawGate(c, gate, g.time);
  // El portal del sótano.
  const portalOn = !g.flags.has('portal_cerrado');
  if (portalOn && inView(g.portal[0], g.portal[1], 6)) drawPortal(c, g);
  // Objetos en el piso.
  for (const it of g.items) {
    if (it.taken || !inView(it.x, it.y)) continue;
    const name = 'doc' in it.what ? 'doc' : it.what.item, bob = Math.round(Math.sin(g.time * 3 + it.i) * 1.5);
    const important = !('item' in it.what) || !['cabo', 'te', 'agua'].includes(it.what.item);
    if (important) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, it.x * T, it.y * T - 4, 12, 'rgba(255,220,120,0.25)'); c.restore(); }
    shadow(c, it.x * T, it.y * T + 4, 8);
    c.drawImage(iconFor(name), Math.round(it.x * T - 8), Math.round(it.y * T - 12 + bob));
    if (important && Math.floor(g.time * 2 + it.i) % 3 === 0) R(c, '#ffffff', Math.round(it.x * T + 4), Math.round(it.y * T - 12 + bob), 1, 1);
  }
  // Personajes, ordenados por altura en la pantalla.
  type D = { y: number; draw: () => void };
  const list: D[] = [];
  for (const n of g.npcs) if (!n.gone && inView(n.x, n.y)) {
    const kind = NPCS[n.id].kind, img = npcSprite(n.id), floaty = kind !== 'butler';
    list.push({ y: n.y, draw: () => {
      const bob = floaty ? Math.round(Math.sin(g.time * 2.5 + n.x) * 2) - 3 : 0;
      shadow(c, n.x * T, n.y * T, 9);
      if (floaty) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, n.x * T, n.y * T - 8, 16, 'rgba(120,180,255,0.18)'); c.restore(); }
      blit(c, img, n.x * T - 8, n.y * T - 15 + bob, false, kind === 'butler' ? 0.92 : 0.85);
    } });
  }
  for (const e of g.enemies) if (e.alive && inView(e.x, e.y)) list.push({ y: e.y, draw: () => drawEnemy(c, e, e.x * T, e.y * T, g.time) });
  list.push({ y: p.y, draw: () => drawPlayer(c, g, p.x * T, p.y * T) });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();
  // Proyectiles y chispas.
  for (const pr of g.projs) {
    const x = Math.round(pr.x * T), y = Math.round(pr.y * T);
    if (pr.kind === 'water') { R(c, '#120a10', x - 2, y - 3, 5, 6); R(c, '#7ad0ff', x - 1, y - 2, 3, 4); R(c, '#ffffff', x - 1, y - 2, 1, 1); }
    else { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, 10, 'rgba(255,120,30,0.6)'); c.restore(); R(c, '#ff6a1a', x - 3, y - 3, 6, 6); R(c, '#ffe27a', x - 1, y - 1, 3, 3); R(c, '#ff9a2a', Math.round(x - pr.vx * 1.2), Math.round(y - pr.vy * 1.2), 3, 3); }
  }
  for (const f of g.puffs) {
    const a = 1 - f.t / f.life, col = { splash: '#7ad0ff', dust: '#8a8090', spark: '#ffe27a', blood: '#a01818', soul: '#c8d8ff', fire: '#ff8a2a' }[f.kind];
    c.globalAlpha = Math.max(0, a); R(c, col, Math.round(f.x * T), Math.round(f.y * T), f.kind === 'soul' ? 2 : 1, f.kind === 'soul' ? 2 : 1); c.globalAlpha = 1;
  }
  c.restore();

  // ── Oscuridad y luz.
  const dark = isDark(g);
  const sx = p.x * T - camX, sy = p.y * T - 8 - camY;
  const flick = g.lights === 'flicker' && !g.flags.has('portal_cerrado') ? (Math.random() < 0.45) : false;
  if (dark || flick) {
    if (!darkCanvas) darkCanvas = document.createElement('canvas');
    if (darkCanvas.width !== W || darkCanvas.height !== H) { darkCanvas.width = W; darkCanvas.height = H; }
    const d = darkCanvas.getContext('2d')!;
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
    d.fillStyle = flick && !dark ? 'rgba(2,1,6,0.9)' : 'rgba(2,1,6,0.975)'; d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    const lr = lightRadius(g) * T, r = Number.isFinite(lr) ? lr : 4.6 * T;
    hole(d, sx, sy, r, 1);
    for (const n of g.npcs) if (!n.gone && NPCS[n.id].kind !== 'butler') hole(d, n.x * T - camX, n.y * T - 10 - camY, 22, 0.75);
    for (const n of g.npcs) if (!n.gone && NPCS[n.id].kind === 'butler') hole(d, n.x * T - camX, n.y * T - 10 - camY, 12, 0.35);
    if (portalOn) hole(d, g.portal[0] * T - camX, g.portal[1] * T - 10 - camY, 90, 0.9);
    for (const pr of g.projs) if (pr.kind === 'fire') hole(d, pr.x * T - camX, pr.y * T - camY, 20, 0.8);
    for (const it of g.items) if (!it.taken && !('item' in it.what && ['cabo', 'te', 'agua'].includes(it.what.item))) hole(d, it.x * T - camX, it.y * T - 6 - camY, 7, 0.55);
    c.drawImage(darkCanvas, 0, 0);
    // El calor de la vela.
    if (g.inv.vela && g.inv.fosforos && p.wax > 0) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, sx, sy, r * 0.9, 'rgba(255,140,40,0.16)'); c.restore(); }
    // Los ojos de lo que acecha en la oscuridad.
    for (const e of g.enemies) {
      if (!e.alive || e.dead) continue;
      const ex = e.x * T - camX, ey = e.y * T - camY, dd = Math.hypot(e.x - p.x, e.y - p.y);
      if (dd * T < r * 0.8 || dd > 11 || ex < -10 || ey < -10 || ex > W + 10 || ey > H + 10) continue;
      const col = e.kind === 'ghost' || e.kind === 'shade' ? '#ff3a3a' : e.kind === 'boss' ? '#ffe27a' : '#ffd84a';
      const blink = Math.floor(e.t * 1.3 + e.id) % 7 === 0;
      if (!blink) { const oy = e.kind === 'boss' ? -42 : e.kind === 'hound' ? -9 : -11; R(c, col, Math.round(ex - 3), Math.round(ey + oy), 2, 1); R(c, col, Math.round(ex + 2), Math.round(ey + oy), 2, 1); }
    }
  } else {
    // Con luz: noche igual, un poco azulada, y el calor de los candelabros.
    c.fillStyle = 'rgba(14,10,36,0.26)'; c.fillRect(0, 0, W, H);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const f of g.furn) if ((f.kind === 'candelabra' || f.kind === 'fireplace' || f.kind === 'torch' || f.kind === 'altar') && inView(f.x, f.y, 4)) glow(c, f.x * T + f.w * 8 - camX, f.y * T - camY, f.kind === 'fireplace' ? 44 : 34, 'rgba(255,150,60,0.16)');
    c.restore();
  }
  // Viñeta.
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  if (lightning > 0 && !dark) { c.fillStyle = `rgba(200,210,255,${lightning * 0.5})`; c.fillRect(0, 0, W, H); }
  if (g.flash > 0) { c.fillStyle = g.flags.has('portal_cerrado') && g.flash > 0.5 ? `rgba(255,255,255,${g.flash * 0.6})` : `rgba(160,0,0,${g.flash * 0.5})`; c.fillRect(0, 0, W, H); }
  if (p.hp < 30 && g.phase === 'play') { const a = 0.18 + Math.sin(g.time * 6) * 0.1; const v2 = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); v2.addColorStop(0, 'rgba(120,0,0,0)'); v2.addColorStop(1, `rgba(120,0,0,${a})`); c.fillStyle = v2; c.fillRect(0, 0, W, H); }

  return { camX, camY };
}

// El cartelito de lo que se puede hacer al lado (hablar, abrir). Se dibuja en el lienzo grande, con letra
// nítida: k = píxeles de pantalla por píxel del juego; s = píxeles de pantalla por píxel de la página.
export function drawPrompt(c: C2, g: Game, cam: { camX: number; camY: number }, k: number, s: number, W: number) {
  const near = g.phase === 'play' ? nearThing(g) : null;
  if (!near) return;
  let label: string, tx: number, ty: number;
  if (near.kind === 'npc') { label = `Hablar con ${NPCS[near.npc.id].name}`; tx = near.npc.x; ty = near.npc.y - 1.6; }
  else if (near.kind === 'caja') { label = 'Caja fuerte'; tx = g.safe[0] + 0.5; ty = g.safe[1] - 0.8; }
  else if (near.kind === 'portal') { label = 'La puerta roja'; tx = g.portal[0]; ty = g.portal[1] - 3.2; }
  else { label = near.gate.kind === 'salida' ? 'Puerta principal' : near.gate.kind === 'reloj' ? 'Reloj de pie' : 'Puerta cerrada'; tx = near.gate.tiles[0][0] + 1; ty = near.gate.tiles[0][1] - 1.4; }
  const fs = Math.round(10 * s), pad = Math.round(5 * s);
  c.font = `${fs}px "Press Start 2P", monospace`; c.textBaseline = 'middle';
  const keyW = fs + pad, tw = c.measureText(label).width, w = keyW + tw + pad * 3, h = fs + pad * 2;
  const x = Math.max(4, Math.min(W * k - w - 4, Math.round((tx * T - cam.camX) * k - w / 2))), y = Math.round((ty * T - cam.camY) * k - h);
  c.fillStyle = 'rgba(10,6,14,0.9)'; c.fillRect(x, y, w, h);
  c.fillStyle = '#d8b048'; c.fillRect(x, y, w, Math.max(1, Math.round(s * 2))); c.fillRect(x, y + h - Math.max(1, Math.round(s * 2)), w, Math.max(1, Math.round(s * 2)));
  c.fillStyle = '#ece4d2'; c.fillRect(x + pad, y + pad - 2, keyW, fs + 4);
  c.fillStyle = '#120a16'; c.fillText('E', x + pad + (keyW - c.measureText('E').width) / 2, y + h / 2 + 1);
  c.fillStyle = '#ece4d2'; c.fillText(label, x + pad * 2 + keyW, y + h / 2 + 1);
}

function drawPortal(c: C2, g: Game) {
  const x = g.portal[0] * T, y = g.portal[1] * T - 20, t = g.time;
  c.save(); c.globalCompositeOperation = 'lighter';
  glow(c, x, y, 70, 'rgba(255,40,20,0.35)');
  c.restore();
  // El óvalo de fuego.
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    const rr = 1 + Math.sin(a * 6 + t * 5) * 0.08;
    const px = Math.round(x + Math.cos(a) * 16 * rr), py = Math.round(y + Math.sin(a) * 24 * rr);
    R(c, Math.sin(a * 9 - t * 8) > 0 ? '#ff6a1a' : '#ffd84a', px, py, 2, 2);
  }
  for (let k = 0; k < 40; k++) { const a = hash(k, 3) * Math.PI * 2, r = hash(k, 7); R(c, k % 3 ? '#5a0606' : '#ff2a1a', Math.round(x + Math.cos(a + t) * 14 * r), Math.round(y + Math.sin(a + t) * 21 * r), 2, 2); }
  R(c, '#2a0000', x - 6, y - 10, 12, 20);
  // Elena encadenada delante de la puerta (hasta que se rompe la cadena).
  if (!g.flags.has('leyo_reves')) {
    const img = sprite(GIRL, {}, 'npc-girl');
    blit(c, img, x - 8, y + 2 + Math.round(Math.sin(t * 2) * 1), false, 0.85);
    for (let k = 0; k < 8; k++) { const cx = Math.round(x - 14 + k * 2 + Math.sin(t * 3 + k) * 0.5), cy = Math.round(y + 12 - k * 3); R(c, k % 2 ? '#ff6a1a' : '#ffd84a', cx, cy, 2, 2); R(c, k % 2 ? '#ff6a1a' : '#ffd84a', 2 * x - cx, cy, 2, 2); }
  }
}

// ── El mapa chiquito del menú de la derecha.
export const MINI_CELL = 10;
export function drawMinimap(c: C2, g: Game) {
  const cw = MINI_CELL, ch = 8, W = GW * (cw + 1) + 1, H = GH * (ch + 1) + 1;
  c.imageSmoothingEnabled = false;
  R(c, '#0a060c', 0, 0, W, H);
  const tint: Record<Zone, string> = { V: '#7a3a44', B: '#3a6a4a', C: '#8a6a34', G: '#4a4a8a', K: '#7a7a8a', I: '#3a8a6a', S: '#8a1a1a' };
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
    const k = cy * GW + cx, x = 1 + cx * (cw + 1), y = 1 + cy * (ch + 1);
    if (!g.explored[k]) { R(c, '#1a141e', x, y, cw, ch); continue; }
    R(c, tint[zoneAt(cx, cy)], x, y, cw, ch);
    // Pasillos a los cuartos vecinos.
    for (const [dx, dy] of [[1, 0], [0, 1]] as [number, number][]) {
      const nx = cx + dx, ny = cy + dy; if (nx >= GW || ny >= GH) continue;
      const kk = `${[cx, cy]}|${[nx, ny]}`;
      if (!g.doorEdges.has(kk)) continue;
      const gate = g.gates.find(gt => (gt.a[0] === cx && gt.a[1] === cy && gt.b[0] === nx && gt.b[1] === ny) || (gt.b[0] === cx && gt.b[1] === cy && gt.a[0] === nx && gt.a[1] === ny));
      const col = gate && !gate.open ? '#ff3a2a' : tint[zoneAt(cx, cy)];
      if (dx) R(c, col, x + cw, y + 3, 1, 2); else R(c, col, x + 4, y + ch, 2, 1);
    }
  }
  // La puerta principal.
  R(c, g.exitGate.open ? '#ffd84a' : '#ff3a2a', 1 + 5 * (cw + 1) + 4, H - 1, 2, 1);
  // Dónde está el jugador.
  const r = roomOf(g.p.x, g.p.y), fx = (g.p.x - r.cx * ROOM_W) / ROOM_W, fy = (g.p.y - r.cy * ROOM_H) / ROOM_H;
  if (Math.floor(g.time * 3) % 2 === 0) R(c, '#ffffff', 1 + r.cx * (cw + 1) + Math.round(fx * (cw - 2)), 1 + r.cy * (ch + 1) + Math.round(fy * (ch - 2)), 2, 2);
}
export const MINI_W = GW * (MINI_CELL + 1) + 1, MINI_H = GH * 9 + 1;
void FLOOR; void GATE;
