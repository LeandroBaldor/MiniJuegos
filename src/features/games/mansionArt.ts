// Otros Mundos 1: La Mansión Embrujada — el dibujo. Pixel art de verdad: todo se dibuja en un lienzo chico (casilleros de 16
// píxeles) que después se agranda sin suavizar. Cada piso se dibuja una vez entero (pisos, paredes, muebles);
// en cada cuadro se copia el pedazo que se ve y encima van las puertas, las escaleras, los personajes, los
// efectos y la oscuridad, que tapa todo salvo lo que alumbran las luces (y las luces no atraviesan paredes).
import { CELL, DOOR, FLOOR, VOID, WALL, lightPolygon, type Door, type Floor, type Furn, type Room, type Stair, type Thing } from './mansionWorld';
import { SALIDA_OPEN, STAIR_FX, STAIR_FX_HOLD, itemReady, curFloor, faceAngle, lightRadius, nearThing, npcVisible, playerLit, type Game } from './mansion';
import { ITEMS, NPCS, type NpcLook } from './mansionStory';
import { LIGHTS, isLit } from './mansionLight';
import type { ThreatKind } from './mansionThreats';
import { GHOST_ART, THREAT_ART, artImg, type View } from './mansionImages';
import { PORTRAIT_WALL, portraitCanvas } from './mansionPortraits';
import {
  ALTO, BUTLER, BUTLER_SEWN, CONSUMIDO, CORNUDO, ESTATUA, GHOST_CULTIST, GHOST_GIRL, GHOST_LADY, GHOST_MAN, GHOST_MUSICIAN, GHOST_NURSE, GHOST_PAL,
  GHOST_PRIEST, IMITADOR, MAN, REPTANTE, SINROSTRO, VELADO, WOMAN, iconFor, playerRows, sprite,
} from './mansionSprites';

export const T = 16;
type C2 = CanvasRenderingContext2D;
const R = (c: C2, color: string, x: number, y: number, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const hash = (x: number, y: number, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ── Pisos y paredes según el tipo de cuarto.
type FloorStyle = 'rug' | 'woodmosaic' | 'wood' | 'oldwood' | 'marble' | 'carpet' | 'parquet' | 'tiles' | 'checker' | 'stone' | 'rough' | 'grass' | 'greentile' | 'plank';
type WallStyle = 'paper' | 'panel' | 'stone' | 'glass' | 'brick' | 'velvet' | 'tile' | 'plaster' | 'gold';
const GUEST_COLORS = ['#3a2a4a', '#2a3a2e', '#4a2a2a', '#2a3a4a', '#4a3a24', '#3a2a3a', '#24343a', '#40302a'];
function styleOf(r: Room | undefined): { floor: FloorStyle; wall: WallStyle; a: string; b: string } {
  if (!r) return { floor: 'stone', wall: 'stone', a: '#2a2228', b: '#3a3036' };
  const n = r.n ?? 0;
  switch (r.kind) {
    case 'guest': return { floor: 'woodmosaic', wall: 'paper', a: GUEST_COLORS[n % 8], b: n % 2 ? '#6a2a2a' : '#2a2a5a' };
    case 'bath': return { floor: 'tiles', wall: 'tile', a: n % 2 ? '#3a5048' : '#4a4a5a', b: '#d8d4c8' };
    case 'corridor': return { floor: r.floor === 'cat' ? 'rough' : 'rug', wall: r.floor === 'sot' || r.floor === 'cat' ? 'stone' : 'paper', a: r.floor === 'p2' ? '#2a2234' : '#3a1c22', b: '#6a2a2a' };
    case 'hall': case 'landing': return { floor: 'marble', wall: 'gold', a: '#4a1a24', b: '#a08040' };
    case 'gallery': return { floor: 'carpet', wall: 'velvet', a: '#3a0e18', b: '#a07a34' };
    case 'ballroom': return { floor: 'parquet', wall: 'gold', a: '#4a3e2e', b: '#b8954a' };
    case 'music': return { floor: 'parquet', wall: 'paper', a: '#2a2a3e', b: '#7a6a3a' };
    case 'dining': return { floor: 'parquet', wall: 'panel', a: '#3a2414', b: '#6a2a2a' };
    case 'kitchen': return { floor: 'checker', wall: 'tile', a: '#3a3a30', b: '#cfc8b4' };
    case 'library': case 'office': case 'archive': return { floor: r.kind === 'office' ? 'carpet' : 'wood', wall: 'panel', a: '#2e1c10', b: '#5a1a1a' };
    case 'games': return { floor: 'wood', wall: 'panel', a: '#1e2a1e', b: '#3a5a2a' };
    case 'garden': return { floor: 'grass', wall: 'brick', a: '#3a2a22', b: '#3a4a2a' };
    case 'chapel': return { floor: 'stone', wall: 'stone', a: '#3c3c46', b: '#5a5a66' };
    case 'greenhouse': return { floor: 'greentile', wall: 'glass', a: '#1c3434', b: '#2a4a4a' };
    case 'service': case 'storage': return { floor: r.kind === 'service' ? 'woodmosaic' : 'plank', wall: 'plaster', a: '#4a4038', b: '#5a5048' };
    case 'master': return { floor: 'woodmosaic', wall: 'paper', a: '#3a0e2a', b: '#8a6a2a' };
    case 'lab': return { floor: 'tiles', wall: 'tile', a: '#4a5050', b: '#b8c0bc' };
    case 'attic': return { floor: 'plank', wall: 'plaster', a: '#3a3028', b: '#4a4036' };
    case 'stair': return { floor: r.floor === 'cat' || r.floor === 'sot' || r.floor === 'rit' ? 'rough' : 'oldwood', wall: r.floor === 'cat' || r.floor === 'sot' || r.floor === 'rit' ? 'stone' : 'plaster', a: '#3a3030', b: '#4a4040' };
    default: return { floor: 'rough', wall: 'stone', a: '#2c2228', b: '#3a2a30' };
  }
}
function drawFloorTile(c: C2, st: ReturnType<typeof styleOf>, kind: string, tx: number, ty: number) {
  const x = tx * T, y = ty * T, h = hash(tx, ty);
  switch (st.floor) {
    case 'rug': {
      // Alfombra de los pasillos (diseño propio): rombos escalonados encadenados en bordó, óxido y negro.
      const RUG = ['#2a070d', '#8a3a16', '#0c0406', '#5a0f1a', '#b08a3a'];
      for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
        const d = Math.abs(px - 7.5) + Math.abs(py - 7.5), cd = Math.min(px + py, 15 - px + py, px + 15 - py, 30 - px - py);
        let col = 0;
        if (cd <= 2) col = 2; else if (cd === 3) col = 1;
        else if (d >= 6 && d < 7.2) col = 1; else if (d >= 4.4 && d < 5.6) col = 2; else if (d < 2.2) col = 4; else if (d < 4.4) col = 3;
        R(c, RUG[col], x + px, y + py);
      }
      if (h < 0.1) R(c, 'rgba(0,0,0,0.22)', x + 3, y + 5, 9, 6); // gastada
      break;
    }
    case 'woodmosaic': {
      // Mosaicos de madera: cuadrados de 8 × 8 con listones que cambian de dirección (como un parquet de cesta).
      const tones = [['#6a4426', '#5a381e', '#4e301a'], ['#5e3c22', '#704a2a', '#523420']];
      for (let q = 0; q < 4; q++) {
        const qx = x + (q & 1) * 8, qy = y + (q >> 1) * 8, horiz = ((q & 1) + (q >> 1) + tx + ty) & 1, tn = tones[horiz];
        for (let k = 0; k < 4; k++) {
          const col = tn[Math.floor(hash(tx * 2 + (q & 1), ty * 2 + (q >> 1), k) * 3)];
          if (horiz) { R(c, col, qx, qy + k * 2, 8, 2); R(c, 'rgba(30,16,6,0.55)', qx, qy + k * 2 + 1, 8, 1); }
          else { R(c, col, qx + k * 2, qy, 2, 8); R(c, 'rgba(30,16,6,0.55)', qx + k * 2 + 1, qy, 1, 8); }
        }
        R(c, '#24140a', qx, qy + 7, 8, 1); R(c, '#24140a', qx + 7, qy, 1, 8);
        R(c, 'rgba(255,220,170,0.07)', qx, qy, 7, 1);
      }
      if (h < 0.07) R(c, 'rgba(0,0,0,0.25)', x + 4, y + 3, 7, 5);
      break;
    }
    case 'wood': case 'oldwood': {
      const base = st.floor === 'wood' ? '#5a3a22' : '#4e3420';
      R(c, base, x, y, T, T);
      for (let k = 0; k < 4; k++) {
        const tone = hash(tx, ty, k);
        R(c, tone < 0.33 ? '#56381f' : tone < 0.66 ? '#4a301c' : '#5e3e24', x, y + k * 4, T, 3);
        R(c, '#2a180c', x, y + k * 4 + 3, T, 1);
        const sx = Math.floor(hash(tx, ty, k + 5) * 14) + 1; R(c, '#2a180c', x + sx, y + k * 4, 1, 3);
        if (hash(tx, ty, k + 9) < 0.15) R(c, '#1e1008', x + (sx + 4) % 16, y + k * 4 + 1, 1, 1);
      }
      if (st.floor === 'oldwood' && h < 0.12) { R(c, '#22140a', x + 3, y + 6, 6, 1); R(c, '#22140a', x + 8, y + 7, 3, 1); }
      if (st.floor === 'oldwood' && h > 0.92) R(c, 'rgba(0,0,0,0.25)', x + 2, y + 2, 10, 10);
      break;
    }
    case 'plank': { R(c, '#5a4a3a', x, y, T, T); for (let k = 0; k < 16; k += 5) R(c, '#3a2e24', x + k, y, 1, T); if (h < 0.3) R(c, '#4a3c30', x + 6, y + 4, 3, 7); break; }
    case 'marble': {
      R(c, (tx + ty) & 1 ? '#5a5260' : '#2a2430', x, y, T, T);
      if (h < 0.6) { R(c, (tx + ty) & 1 ? '#6e6676' : '#3a3442', x + Math.floor(h * 10), y + 3, 5, 1); R(c, (tx + ty) & 1 ? '#6e6676' : '#3a3442', x + Math.floor(h * 10) + 4, y + 4, 4, 1); }
      R(c, 'rgba(0,0,0,0.3)', x, y + 15, 16, 1); R(c, 'rgba(0,0,0,0.3)', x + 15, y, 1, 16);
      break;
    }
    case 'carpet': {
      R(c, st.a, x, y, T, T);
      R(c, 'rgba(255,255,255,0.05)', x + 1, y + 1, 14, 14);
      for (let k = 0; k < 4; k++) { R(c, st.b + '66', x + 7 - k, y + 3 + k, 2 + k * 2, 1); R(c, st.b + '66', x + 7 - k, y + 12 - k, 2 + k * 2, 1); }
      R(c, st.b + 'aa', x + 7, y + 7, 2, 2);
      if (h < 0.08) R(c, 'rgba(0,0,0,0.3)', x + 3, y + 9, 7, 4);
      break;
    }
    case 'parquet': {
      R(c, '#5a3a20', x, y, T, T);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) { const o = (k + j + tx + ty) & 1; R(c, o ? '#6a4626' : '#4e3018', x + j * 8, y + k * 4, 8, 4); R(c, '#2e1c0e', x + j * 8, y + k * 4 + 3, 8, 1); }
      R(c, 'rgba(255,220,160,0.05)', x, y, 16, 2);
      break;
    }
    case 'tiles': { R(c, st.b, x, y, T, T); for (let k = 0; k < 16; k += 4) { R(c, '#8a8478', x + k, y, 1, T); R(c, '#8a8478', x, y + k, T, 1); } if (h < 0.15) R(c, '#5a3a2a88', x + 5, y + 6, 4, 3); break; }
    case 'checker': { for (let q = 0; q < 4; q++) { const qx = x + (q & 1) * 8, qy = y + (q >> 1) * 8; R(c, ((q & 1) + (q >> 1) + tx + ty) & 1 ? '#d4ccb8' : '#2a2620', qx, qy, 8, 8); } if (h < 0.15) R(c, '#5a3a2a88', x + 4, y + 9, 5, 2); break; }
    case 'stone': {
      R(c, '#46464e', x, y, T, T); const off = (ty & 1) * 8;
      R(c, '#2a2a32', x, y + 7, 16, 1); R(c, '#2a2a32', x, y + 15, 16, 1); R(c, '#2a2a32', x + ((off + 3) % 16), y, 1, 7); R(c, '#2a2a32', x + ((off + 11) % 16), y + 8, 1, 7);
      if (h < 0.3) R(c, '#3a3a42', x + 2 + Math.floor(h * 30), y + 10, 3, 2);
      break;
    }
    case 'rough': {
      R(c, '#231a20', x, y, T, T);
      R(c, '#2e2228', x + 1, y + 1, 6, 5); R(c, '#2e2228', x + 9, y + 2, 6, 6); R(c, '#2e2228', x + 2, y + 9, 7, 6); R(c, '#2e2228', x + 11, y + 10, 4, 5);
      if (h < 0.4) { R(c, '#3a2a30', x + 4, y + 7, 1, 3); R(c, '#3a2a30', x + 5, y + 9, 3, 1); }
      if (h > 0.88) R(c, '#3a1014', x + 6, y + 4, 3, 2);
      break;
    }
    case 'grass': {
      R(c, '#2a2a1c', x, y, T, T);
      for (let k = 0; k < 7; k++) R(c, hash(tx, ty, k) < 0.5 ? '#3a3a22' : '#32301a', x + Math.floor(hash(tx, ty, k + 3) * 15), y + Math.floor(hash(tx, ty, k + 7) * 14), 1, 2);
      if (h < 0.2) R(c, '#3a2a1a', x + 3, y + 3, 8, 6);
      break;
    }
    case 'greentile': { R(c, (tx + ty) & 1 ? '#2e4632' : '#263c2a', x, y, T, T); R(c, '#1c2c1e', x, y + 15, 16, 1); R(c, '#1c2c1e', x + 15, y, 1, 16); if (h < 0.3) R(c, '#3a3020', x + 3, y + 4, 6, 4); break; }
  }
  void kind;
}
function drawWallTile(c: C2, f: Floor, tx: number, ty: number) {
  const x = tx * T, y = ty * T;
  const below = ty + 1 < f.h && f.tiles[(ty + 1) * f.w + tx] !== WALL && f.tiles[(ty + 1) * f.w + tx] !== VOID;
  const rBelow = below ? roomOfTile(f, tx, ty + 1) : undefined;
  const st = styleOf(rBelow ?? roomNear(f, tx, ty));
  if (below) {
    const h = hash(tx, ty);
    switch (st.wall) {
      case 'stone': R(c, '#3e3e4a', x, y, T, T); for (const [yy, off] of [[3, 0], [8, 6], [13, 2]] as [number, number][]) { R(c, '#26262e', x, y + yy, 16, 1); R(c, '#26262e', x + off + 4, y + yy - 4, 1, 4); R(c, '#26262e', x + ((off + 12) % 16), y + yy - 4, 1, 4); } if (h < 0.25) R(c, '#4a1018', x + 5, y + 8, 1, 6); if (h > 0.8) R(c, '#2a3a2a', x + 2, y + 10, 4, 4); break;
      case 'glass': R(c, '#14222a', x, y, T, 11); R(c, '#24404a', x + 1, y + 1, 6, 9); R(c, '#24404a', x + 9, y + 1, 6, 9); R(c, '#3a6a72', x + 2, y + 2, 1, 3); if (h < 0.3) R(c, '#0a1418', x + 10, y + 3, 4, 5); R(c, '#2a2a2a', x, y + 11, T, 5); break;
      case 'brick': R(c, '#4a2a22', x, y, T, T); for (let k = 0; k < 16; k += 4) { R(c, '#2a1612', x, y + k + 3, 16, 1); R(c, '#2a1612', x + ((k / 4) % 2 ? 4 : 12), y + k, 1, 3); } if (h < 0.6) { R(c, '#2a4a24', x + Math.floor(h * 12), y + 2, 3, 9); R(c, '#3a5a2a', x + Math.floor(h * 12) + 1, y + 4, 2, 4); } break;
      case 'tile': R(c, st.b, x, y, T, 11); for (let k = 0; k < 16; k += 4) { R(c, '#8a8478', x + k, y, 1, 11); R(c, '#8a8478', x, y + k, T, 1); } if (h < 0.3) R(c, '#5a4a2a66', x + 3, y + 5, 2, 6); R(c, st.a, x, y + 11, T, 4); R(c, '#120a0a', x, y + 15, T, 1); break;
      case 'panel': R(c, '#3a2414', x, y, T, T); R(c, '#4a2e18', x + 2, y + 3, 5, 7); R(c, '#4a2e18', x + 9, y + 3, 5, 7); R(c, '#2a180c', x, y + 10, T, 1); R(c, '#4a2e18', x + 1, y + 11, 14, 4); R(c, '#120a0a', x, y + 15, T, 1); break;
      case 'plaster': R(c, '#5a5048', x, y, T, T); if (h < 0.4) { R(c, '#3a322c', x + 4, y + 3, 1, 5); R(c, '#3a322c', x + 5, y + 7, 2, 1); } if (h > 0.75) R(c, '#4a4038', x + 8, y + 2, 5, 4); R(c, '#3a3028', x, y + 13, T, 2); R(c, '#120a0a', x, y + 15, T, 1); break;
      case 'velvet': R(c, st.a, x, y, T, T); for (let k = 0; k < 16; k += 3) R(c, '#2a0810', x + k, y + 2, 1, 9); R(c, st.b, x, y + 10, T, 1); R(c, '#2a1410', x, y + 11, T, 4); R(c, '#120a0a', x, y + 15, T, 1); break;
      case 'gold': R(c, st.a, x, y, T, T); for (let k = 0; k < 16; k += 4) R(c, '#5a2430', x + k + 1, y + 2, 2, 8); if (tx % 4 === 0) R(c, st.b, x, y + 2, 2, 9); R(c, st.b, x, y + 10, T, 1); R(c, '#d8d0c0', x, y + 11, T, 4); R(c, '#a8a090', x, y + 13, T, 1); R(c, '#120a0a', x, y + 15, T, 1); break;
      default: { // empapelado (con partes despegadas, manchas de humedad)
        R(c, st.a, x, y, T, T);
        for (let k = 0; k < 16; k += 4) R(c, 'rgba(255,255,255,0.06)', x + k + 1, y + 2, 1, 8);
        for (let k = 2; k < 14; k += 4) R(c, 'rgba(0,0,0,0.18)', x + k, y + 5, 2, 2);
        if (h < 0.22) { R(c, '#7a6a58', x + 3 + Math.floor(h * 20), y + 3, 3, 5); R(c, '#5a4a3a', x + 3 + Math.floor(h * 20), y + 8, 2, 2); }
        if (h > 0.82) R(c, 'rgba(30,40,20,0.35)', x + 1, y + 6, 10, 5);
        R(c, '#8a6a2a', x, y + 10, T, 1); R(c, '#3a2418', x, y + 11, T, 4); R(c, '#2a180e', x + 2, y + 12, 5, 2); R(c, '#2a180e', x + 9, y + 12, 5, 2); R(c, '#120a0a', x, y + 15, T, 1);
      }
    }
    R(c, '#0e0a10', x, y, T, 2); R(c, 'rgba(0,0,0,0.4)', x, y + 2, T, 1);
  } else {
    R(c, '#120e16', x, y, T, T);
    if (hash(tx, ty) < 0.5) R(c, '#1a141e', x + 3, y + 5, 5, 1);
    const fl = (xx: number, yy: number) => xx >= 0 && yy >= 0 && xx < f.w && yy < f.h && f.tiles[yy * f.w + xx] !== WALL && f.tiles[yy * f.w + xx] !== VOID;
    if (fl(tx - 1, ty)) R(c, '#000000', x, y, 2, T);
    if (fl(tx + 1, ty)) R(c, '#000000', x + 14, y, 2, T);
    if (fl(tx, ty - 1)) R(c, '#241c2a', x, y, T, 2);
  }
}
const roomOfTile = (f: Floor, x: number, y: number) => { const i = f.room[y * f.w + x]; return i >= 0 ? f.rooms.find(r => r.idx === i) : undefined; };
function roomNear(f: Floor, x: number, y: number) { for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const r = roomOfTile(f, Math.max(0, Math.min(f.w - 1, x + dx)), Math.max(0, Math.min(f.h - 1, y + dy))); if (r) return r; } return undefined; }

// ── Muebles. Los viejos (del primer juego) más los nuevos.
const K = '#120a10', wood = '#5a3620', wood2 = '#3e2414', woodL = '#7a4a2c';
function drawFurnBase(c: C2, f: Furn, z: string) {
  const x = f.x * T, y = f.y * T, w = f.w * T, h = f.h * T;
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
}

const DYNAMIC = new Set(['chair', 'curtain', 'clock']);
function drawFurn(c: C2, f: Furn, t = 0, env?: { eyes?: boolean; mirror?: boolean; sway?: number; tick?: boolean }) {
  const x = f.x * T, y = f.y * T, w = f.w * T, h = f.h * T;
  switch (f.kind) {
    case 'bed': case 'bigbed': case 'cot': {
      const cl = ['#5a1a2a', '#2a3a5a', '#4a2a4a', '#2a4a3a', '#5a4a2a', '#3a2a2a', '#2a2a4a', '#4a3a3a'][f.v % 8];
      R(c, K, x, y - 6, w, h + 6); R(c, f.kind === 'cot' ? '#4a4038' : wood, x + 1, y - 5, w - 2, 7); R(c, woodL, x + 1, y - 5, w - 2, 1);
      if (f.kind === 'bigbed') { R(c, wood2, x + 2, y - 10, 3, 6); R(c, wood2, x + w - 5, y - 10, 3, 6); R(c, '#5a1a2a', x + 1, y - 12, w - 2, 3); }
      R(c, '#e0d8c4', x + 3, y + 2, w / 2 - 4, 5); R(c, '#e0d8c4', x + w / 2 + 1, y + 2, w / 2 - 4, 5);
      R(c, cl, x + 1, y + 8, w - 2, h - 10); R(c, 'rgba(255,255,255,0.12)', x + 1, y + 8, w - 2, 1); for (let k = 4; k < w - 4; k += 6) R(c, 'rgba(0,0,0,0.2)', x + k, y + 10, 1, h - 13);
      R(c, '#0a0608', x + 1, y + h - 3, w - 2, 3);
      break;
    }
    case 'dresser': case 'vanity': case 'nightstand': case 'desk': case 'console': case 'cabinet': case 'shelfst': case 'washstand': {
      const top = f.kind === 'shelfst' || f.kind === 'cabinet' ? 10 : 2;
      R(c, K, x, y - top, w, h + top); R(c, f.kind === 'cabinet' ? '#3a3a40' : wood, x + 1, y - top + 1, w - 2, h + top - 2); R(c, woodL, x + 1, y - top + 1, w - 2, 1);
      if (f.kind === 'shelfst' || f.kind === 'cabinet') for (let k = 0; k < 3; k++) { R(c, wood2, x + 1, y - top + 5 + k * 6, w - 2, 1); for (let j = 3; j < w - 3; j += 4) if (hash(f.x + j, k) < 0.6) R(c, ['#6a6a5a', '#5a3a2a', '#3a4a5a', '#8a7a5a'][(j + k) % 4], x + j, y - top + 2 + k * 6, 3, 3); }
      else { for (let k = 0; k < (f.kind === 'nightstand' || f.kind === 'washstand' ? 1 : 2); k++) { R(c, wood2, x + 2, y + 4 + k * 5, w - 4, 4); R(c, '#c9a040', x + w / 2 - 1, y + 5 + k * 5, 2, 1); } }
      if (f.kind === 'vanity') { R(c, '#c9a040', x + w / 2 - 5, y - 14, 10, 12); R(c, '#4a5a6a', x + w / 2 - 4, y - 13, 8, 10); R(c, '#8aa0b4', x + w / 2 - 3, y - 12, 2, 4); }
      if (f.kind === 'nightstand' || f.kind === 'desk' || f.kind === 'console') { R(c, '#e8e0d0', x + 6, y - 5, 2, 4); R(c, '#c9a040', x + 5, y - 1, 4, 1); }
      if (f.kind === 'washstand') { R(c, '#d8d4c8', x + 3, y - 3, 10, 3); R(c, '#9ab0c0', x + 5, y - 3, 6, 1); }
      if (f.kind === 'desk') { R(c, '#e8e0d0', x + 9, y - 2, 4, 2); }
      break;
    }
    case 'biombo': { R(c, K, x + 1, y - 12, 14, 26); for (let k = 0; k < 3; k++) { R(c, wood, x + 2 + k * 4, y - 11, 4, 24); R(c, ['#6a3a3a', '#3a4a3a', '#3a3a5a'][k], x + 3 + k * 4, y - 9, 2, 18); } break; }
    case 'bathtub': { R(c, K, x, y - 2, w, h + 2); R(c, '#e8e4d8', x + 1, y - 1, w - 2, h - 2); R(c, '#9ab4c0', x + 3, y + 1, w - 6, h - 7); R(c, '#5a4a3a', x + 3, y + 1, w - 6, 2); R(c, '#c9a040', x + w - 6, y - 3, 2, 4); R(c, K, x + 2, y + h - 2, 3, 2); R(c, K, x + w - 5, y + h - 2, 3, 2); break; }
    case 'sink': case 'sinkk': { R(c, K, x + 2, y - 2, w - 4, 10); R(c, '#e8e4d8', x + 3, y - 1, w - 6, 8); R(c, '#6a7a80', x + 5, y + 1, w - 10, 3); R(c, '#c9a040', x + w / 2 - 1, y - 4, 2, 3); R(c, '#e8e4d8', x + w / 2 - 1, y + 7, 2, 7); break; }
    case 'toilet': { R(c, K, x + 3, y - 4, 10, 18); R(c, '#e8e4d8', x + 4, y - 3, 8, 5); R(c, '#e8e4d8', x + 4, y + 3, 8, 8); R(c, '#6a7a80', x + 6, y + 5, 4, 4); break; }
    case 'towel': { R(c, '#c9a040', x + 3, y - 6, 10, 1); R(c, ['#8a2a2a', '#2a4a6a', '#e8e0d0'][f.v % 3], x + 4, y - 5, 8, 12); break; }
    case 'harp': { R(c, '#c9a040', x + 4, y - 12, 2, 24); R(c, '#c9a040', x + 4, y - 12, 9, 2); R(c, '#c9a040', x + 11, y - 10, 2, 22); for (let k = 0; k < 6; k++) R(c, '#e8e0c0', x + 6 + k, y - 10 + k, 1, 20 - k); R(c, wood, x + 3, y + 10, 11, 3); break; }
    case 'stand': { R(c, '#2a2a30', x + 7, y - 2, 2, 14); R(c, '#2a2a30', x + 3, y - 8, 10, 7); R(c, '#e8e0d0', x + 4, y - 7, 8, 5); R(c, K, x + 5, y - 6, 6, 1); R(c, K, x + 5, y - 4, 4, 1); break; }
    case 'curtain': {
      const sway = env?.sway ? Math.round(Math.sin(t * 6) * 2) : 0;
      R(c, '#c9a040', x, y - 14, 16, 2); R(c, '#5a0e1a', x + 1 + sway, y - 12, 14, 26); for (let k = 2; k < 14; k += 3) R(c, '#3a0810', x + k + sway, y - 12, 1, 26); R(c, '#7a1a2a', x + 2 + sway, y - 12, 1, 26);
      break;
    }
    case 'ktable': case 'table': case 'cardtable': case 'desk2': case 'optable': {
      const top = f.kind === 'optable' ? '#c0c8c4' : f.kind === 'cardtable' ? '#1a4a2a' : f.kind === 'ktable' ? '#7a5a3a' : wood;
      R(c, K, x, y - 2, w, h + 2); R(c, top, x + 1, y - 1, w - 2, h - 4); R(c, 'rgba(255,255,255,0.15)', x + 1, y - 1, w - 2, 1);
      R(c, wood2, x + 2, y + h - 4, 2, 4); R(c, wood2, x + w - 4, y + h - 4, 2, 4);
      if (f.kind === 'cardtable') { R(c, '#e8e0d0', x + 6, y + 4, 4, 5); R(c, '#e8e0d0', x + 14, y + 6, 4, 5); R(c, '#a01818', x + 7, y + 5, 2, 2); }
      if (f.kind === 'desk2') { R(c, '#e8e0d0', x + 6, y + 3, 8, 6); R(c, K, x + 7, y + 4, 6, 1); R(c, K, x + 7, y + 6, 5, 1); R(c, '#2a2a40', x + 20, y + 2, 3, 5); R(c, '#c9a040', x + 30, y, 2, 8); R(c, '#ffd84a', x + 30, y - 2, 2, 2); }
      if (f.kind === 'optable') { R(c, '#5a1a1a', x + 8, y + 6, 14, 6); R(c, '#8a8a94', x + 2, y + 2, 4, 2); R(c, '#8a8a94', x + w - 8, y + 3, 5, 1); }
      if (f.kind === 'ktable') { R(c, '#d8d0c0', x + 6, y + 3, 6, 4); R(c, '#8a2a1a', x + 18, y + 4, 8, 5); R(c, '#c0c0cc', x + 40, y + 2, 2, 8); }
      break;
    }
    case 'billiard': { R(c, K, x, y - 2, w, h + 2); R(c, '#4a2a14', x + 1, y - 1, w - 2, h - 2); R(c, '#1a5a2a', x + 4, y + 2, w - 8, h - 9); for (const [px, py] of [[4, 2], [w / 2 - 1, 2], [w - 6, 2], [4, h - 9], [w / 2 - 1, h - 9], [w - 6, h - 9]]) R(c, K, x + px, y + py, 2, 2); R(c, '#e8e0d0', x + 20, y + 14, 2, 2); R(c, '#a01818', x + 40, y + 18, 2, 2); R(c, '#c9a040', x + 46, y + 14, 2, 2); R(c, '#e8d0a0', x + 10, y + 26, 40, 1); break; }
    case 'cuerack': { R(c, wood, x + 2, y - 12, 12, 26); for (let k = 0; k < 4; k++) R(c, '#c8a878', x + 4 + k * 2, y - 14, 1, 24); break; }
    case 'confessional': { R(c, K, x, y - 14, w, h + 14); R(c, wood2, x + 1, y - 13, w - 2, h + 12); R(c, wood, x + 2, y - 11, w - 4, 8); R(c, '#2a0a10', x + 3, y - 2, w - 6, h - 4); for (let k = 0; k < 3; k++) R(c, '#3a2010', x + 3, y + k * 6, w - 6, 1); R(c, '#c9a040', x + w / 2 - 1, y - 16, 2, 4); break; }
    case 'planter': { R(c, K, x, y - 2, w, h + 2); R(c, '#6a6a74', x + 1, y - 1, w - 2, h); R(c, '#3a2a1a', x + 2, y, w - 4, 6); for (let k = 3; k < w - 3; k += 5) { R(c, '#2a3a1a', x + k, y - 8, 4, 8); R(c, '#4a2a1a', x + k + 1, y - 9, 2, 2); } break; }
    case 'deadplant': case 'pot': { R(c, K, x + 4, y + 7, 8, 8); R(c, '#7a4a2a', x + 5, y + 8, 6, 6); for (let k = 0; k < 5; k++) R(c, '#4a3a24', x + 4 + k * 2, y - 2 + (k % 2) * 3, 1, 10 - (k % 2) * 3); R(c, '#2a2216', x + 3, y + 1, 3, 1); break; }
    case 'hedge': { R(c, K, x, y - 6, w, h + 6); R(c, '#1e2a16', x + 1, y - 5, w - 2, h + 4); for (let k = 0; k < 6; k++) R(c, '#2a3a1e', x + 2 + Math.floor(hash(f.x, k) * 11), y - 4 + Math.floor(hash(f.y, k) * 14), 3, 3); R(c, '#3a2a1a', x + 6, y + 4, 2, 2); break; }
    case 'trunk': case 'covered': {
      if (f.kind === 'covered') { R(c, K, x, y - 6, w, h + 6); R(c, '#bcb4a6', x + 1, y - 5, w - 2, h + 4); for (let k = 4; k < w; k += 7) R(c, '#9a9284', x + k, y - 4, 1, h + 3); R(c, '#d8d0c0', x + 2, y - 5, w - 4, 2); }
      else { R(c, K, x, y - 2, w, h + 2); R(c, '#5a3a20', x + 1, y - 1, w - 2, h); R(c, '#3a2412', x + 1, y + 4, w - 2, 1); R(c, '#9a9aa4', x + 3, y - 1, 2, h); R(c, '#9a9aa4', x + w - 5, y - 1, 2, h); R(c, '#c9a040', x + w / 2 - 1, y + 3, 2, 3); }
      break;
    }
    case 'doll': { R(c, '#e8d0b0', x + 6, y + 2, 4, 4); R(c, '#a01818', x + 5, y + 6, 6, 6); R(c, K, x + 6, y + 3, 1, 1); R(c, '#e8d080', x + 5, y + 1, 6, 2); R(c, K, x + 8, y + 3, 1, 1); break; }
    case 'rockinghorse': { R(c, '#c8a070', x + 3, y + 2, 10, 5); R(c, '#c8a070', x + 11, y - 2, 3, 6); R(c, K, x + 12, y - 1, 1, 1); R(c, '#5a3a20', x + 2, y + 10, 12, 2); R(c, '#c8a070', x + 4, y + 7, 1, 4); R(c, '#c8a070', x + 11, y + 7, 1, 4); break; }
    case 'jars': { R(c, K, x, y - 10, w, h + 10); R(c, wood2, x + 1, y - 9, w - 2, h + 8); for (let k = 0; k < Math.floor(w / 5); k++) { R(c, '#9ab4a0', x + 2 + k * 5, y - 8, 4, 6); R(c, ['#8a3a2a', '#4a6a3a', '#d8c8a0'][k % 3], x + 3 + k * 5, y - 6, 2, 3); R(c, '#9ab4a0', x + 2 + k * 5, y, 4, 6); } break; }
    case 'gurney': { R(c, K, x + 1, y - 2, 14, h + 2); R(c, '#c0c8c4', x + 2, y - 1, 12, h - 4); R(c, '#e8e8e8', x + 3, y, 10, 6); R(c, '#5a1a1a', x + 6, y + 10, 4, 6); R(c, K, x + 3, y + h - 3, 2, 3); R(c, K, x + 11, y + h - 3, 2, 3); break; }
    case 'winerack': { R(c, K, x, y - 10, w, h + 10); R(c, '#3a2412', x + 1, y - 9, w - 2, h + 8); for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < Math.floor(w / 5); xx++) { R(c, '#1a0a0a', x + 2 + xx * 5, y - 8 + yy * 5, 4, 4); if (hash(f.x + xx, yy) < 0.7) R(c, ['#3a0a14', '#1a2a1a'][(xx + yy) % 2], x + 3 + xx * 5, y - 7 + yy * 5, 2, 2); } break; }
    case 'barrels': { for (let k = 0; k < f.w; k++) drawFurnBase(c, { ...f, kind: 'barrel', x: f.x + k, w: 1, h: 1 }, ''); for (let k = 0; k < f.w; k++) drawFurnBase(c, { ...f, kind: 'barrel', x: f.x + k, y: f.y + 1, w: 1, h: 1 }, ''); break; }
    case 'boiler': { R(c, K, x, y - 12, w, h + 12); R(c, '#3a3a40', x + 1, y - 11, w - 2, h + 10); R(c, '#4a4a52', x + 4, y - 9, w - 8, h + 4); R(c, '#14141a', x + w / 2 - 6, y - 2, 12, 9); R(c, '#ff6a1a', x + w / 2 - 4, y + 3, 8, 3); R(c, '#c9a040', x + 8, y - 6, 6, 6); R(c, K, x + 10, y - 4, 2, 1); break; }
    case 'pipes': { R(c, '#5a5a62', x, y - 12, 3, 26); R(c, '#5a5a62', x + 7, y - 12, 3, 26); R(c, '#5a5a62', x, y - 2, w, 3); R(c, '#7a4a2a', x + 2, y + 6, 3, 2); break; }
    case 'coal': { R(c, '#1a1a1e', x + 2, y + 4, 12, 10); for (let k = 0; k < 6; k++) R(c, '#2a2a30', x + 3 + (k * 3) % 10, y + 5 + Math.floor(k / 3) * 4, 2, 2); break; }
    case 'tombstone': { R(c, K, x, y - 4, w, h + 4); R(c, '#6a6a74', x + 1, y - 3, w - 2, h + 2); R(c, '#7e7e88', x + 2, y - 2, w - 4, 3); R(c, '#5a5a64', x + w / 2 - 1, y + 2, 2, 12); R(c, '#5a5a64', x + w / 2 - 5, y + 6, 10, 2); break; }
    case 'bonepile': { for (let k = 0; k < 8; k++) R(c, hash(f.x, k) < 0.5 ? '#d8d0b8' : '#b8b098', x + 1 + Math.floor(hash(f.x, k + 3) * (w - 6)), y + 2 + Math.floor(hash(f.y, k) * (h - 4)), 5, 2); R(c, '#e8e0c8', x + w / 2 - 3, y - 2, 6, 5); R(c, K, x + w / 2 - 2, y, 1, 1); R(c, K, x + w / 2 + 1, y, 1, 1); break; }
    case 'sculpture': { R(c, K, x + 3, y + 6, 10, 9); R(c, '#5a5a64', x + 4, y + 7, 8, 7); R(c, '#9a9aa4', x + 5, y - 10, 6, 17); R(c, '#b0b0ba', x + 6, y - 13, 4, 4); R(c, '#7a7a84', x + 4, y - 4, 2, 6); R(c, '#7a7a84', x + 10, y - 6, 2, 8); R(c, '#3a3a44', x + 7, y - 12, 1, 1); R(c, '#3a3a44', x + 9, y - 12, 1, 1); break; }
    case 'bench': { R(c, K, x + 1, y + 2, 14, 10); R(c, wood, x + 2, y + 3, 12, 5); R(c, wood2, x + 2, y + 8, 2, 4); R(c, wood2, x + 12, y + 8, 2, 4); break; }
    case 'runner': { R(c, '#2a0a12', x + 2, y + 2, w - 4, h - 4); R(c, '#7a5a24', x + 3, y + 3, w - 6, 1); R(c, '#7a5a24', x + 3, y + h - 4, w - 6, 1); for (let k = 8; k < w - 8; k += 12) R(c, '#5a1a22', x + k, y + h / 2 - 2, 6, 4); break; }
    case 'parquet': { R(c, 'rgba(255,220,160,0.06)', x, y, w, h); break; }
    case 'path': { for (let k = 0; k < f.w; k++) { R(c, '#4a4038', x + k * T + 1, y + 4, 14, h - 8); R(c, '#3a322c', x + k * T + 1, y + 4, 14, 1); } break; }
    case 'clock': {
      R(c, K, x + 2, y - 12, 12, 28); R(c, '#4a2614', x + 3, y - 11, 10, 26); R(c, '#e8e0c8', x + 4, y - 9, 8, 8);
      const a = env?.tick ? t * 2 : 0.9; R(c, K, x + 7, y - 7, 1, 3); R(c, K, Math.round(x + 7.5 + Math.cos(a) * 2), Math.round(y - 5 + Math.sin(a) * 2), 1, 1);
      const sw = env?.tick ? Math.round(Math.sin(t * 4) * 2) : 0; R(c, '#c9a040', x + 7 + sw, y + 3, 2, 6); R(c, '#c9a040', x + 6 + sw, y + 8, 4, 3);
      break;
    }
    case 'papers': { for (let k = 0; k < 3; k++) R(c, k % 2 ? '#d8d0bc' : '#bcb4a0', x + 2 + Math.floor(hash(f.x, f.y, k) * 9), y + 3 + Math.floor(hash(f.x, f.y, k + 4) * 9), 4, 3); break; }
    case 'glass': { for (let k = 0; k < 4; k++) R(c, '#9ab0c0', x + 3 + Math.floor(hash(f.x, f.y, k) * 10), y + 4 + Math.floor(hash(f.x, f.y, k + 4) * 8), 1, 1); R(c, '#c8d8e8', x + 7, y + 8, 2, 1); break; }
    case 'dust': { R(c, 'rgba(0,0,0,0.22)', x + 2, y + 4, 11, 8); R(c, 'rgba(0,0,0,0.15)', x + 5, y + 2, 7, 12); break; }
    case 'stub': { R(c, '#d8d0bc', x + 7, y + 8, 2, 3); R(c, '#3a2a1a', x + 6, y + 11, 4, 1); R(c, '#2a1a10', x + 7, y + 7, 1, 1); break; }
    case 'leaves': { for (let k = 0; k < 4; k++) R(c, ['#5a3a1a', '#4a2a14', '#6a4a20'][k % 3], x + 2 + Math.floor(hash(f.x, f.y, k) * 11), y + 2 + Math.floor(hash(f.x, f.y, k + 4) * 11), 2, 1); break; }
    // Lo que va colgado en la pared.
    case 'portrait': case 'painting': {
      const portrait = f.kind === 'portrait';
      R(c, K, x + 2, y + 0, 12, 11); R(c, '#9a7434', x + 3, y + 1, 10, 9); R(c, portrait ? '#1a1214' : ['#2a1a1a', '#1a2a1a', '#1a1a2a', '#2a2418'][f.v % 4], x + 4, y + 2, 8, 7);
      if (portrait || f.v % 2 === 0) {
        R(c, '#b89878', x + 6, y + 3, 4, 4); R(c, '#2a1a14', x + 5, y + 7, 6, 2); R(c, '#3a2a20', x + 6, y + 2, 4, 1);
        if (env?.eyes) { R(c, '#ffffff', x + 6, y + 4, 1, 1); R(c, '#ffffff', x + 9, y + 4, 1, 1); } // los ojos siguen al jugador (se pintan al dibujar)
        else { R(c, K, x + 6, y + 4, 1, 1); R(c, K, x + 9, y + 4, 1, 1); }
        if (f.v % 3 === 0) R(c, '#6a0a0a', x + 7, y + 6, 2, 1); // una sonrisa rara
      } else { R(c, '#3a4a2a', x + 4, y + 6, 8, 3); R(c, '#5a5a6a', x + 9, y + 3, 2, 2); }
      break;
    }
    case 'pans': { for (let k = 0; k < 3; k++) { R(c, '#3a3a40', x + 2 + k * 4, y + 3, 1, 3); R(c, '#5a5a62', x + 1 + k * 4, y + 6, 4, 4); } break; }
    case 'antlers': { R(c, wood, x + 6, y + 3, 4, 5); R(c, '#d8c8a0', x + 3, y + 1, 1, 5); R(c, '#d8c8a0', x + 12, y + 1, 1, 5); R(c, '#d8c8a0', x + 4, y + 2, 3, 1); R(c, '#d8c8a0', x + 9, y + 2, 3, 1); break; }
    case 'cross': { R(c, wood2, x + 7, y + 1, 2, 9); R(c, wood2, x + 5, y + 3, 6, 2); break; }
    case 'chart': { R(c, '#d8d0b8', x + 3, y + 1, 10, 9); R(c, '#8a2a2a', x + 7, y + 2, 2, 6); R(c, K, x + 5, y + 3, 1, 5); R(c, K, x + 10, y + 3, 1, 5); break; }
    case 'niche': { R(c, '#0a0608', x + 2, y + 2, 12, 9); R(c, '#d8d0b8', x + 4, y + 6, 8, 3); R(c, '#e8e0c8', x + 3, y + 5, 3, 3); break; }
    case 'skulls': { for (let k = 0; k < 3; k++) { R(c, '#e0d8c0', x + 1 + k * 5, y + 3, 4, 4); R(c, K, x + 2 + k * 5, y + 4, 1, 1); R(c, K, x + 3 + k * 5, y + 4, 1, 1); } for (let k = 0; k < 3; k++) { R(c, '#c8c0a8', x + 3 + k * 5, y + 7, 4, 3); } break; }
    case 'plaque': { R(c, '#3a3a44', x + 2, y + 2, 12, 8); R(c, '#5a5a66', x + 3, y + 3, 10, 6); for (let k = 0; k < 3; k++) R(c, '#2a2a32', x + 4, y + 4 + k * 2, 8, 1); break; }
    case 'sigil': { R(c, '#5a0a10', x + 4, y + 2, 8, 1); R(c, '#5a0a10', x + 4, y + 9, 8, 1); R(c, '#5a0a10', x + 7, y + 2, 2, 8); R(c, '#7a1018', x + 5, y + 5, 6, 2); break; }
    case 'sconce': { R(c, '#c9a040', x + 7, y + 6, 2, 5); R(c, '#e8e0d0', x + 7, y + 3, 2, 3); break; }
    default: drawFurnBase(c, f, '');
  }
  void DYNAMIC;
}

// ── Cosas para usar.
function drawThing(c: C2, th: Thing, g: Game) {
  const x = th.x * T, y = th.y * T;
  switch (th.kind) {
    case 'carving': { R(c, '#5a0a10', x + 3, y - 6, 10, 1); R(c, '#5a0a10', x + 4, y - 5, 8, 6); R(c, '#2a0408', x + 7, y - 4, 2, 2); R(c, '#e8e0d0', x + 7, y - 3, 2, 1); break; }
    case 'portraits': { // los cuatro retratos de la familia, cada uno con su placa de bronce con el año
      PORTRAIT_WALL.forEach((id, k) => { const px = (th.x + (k - 2) * 2) * T + 1, py = (th.y - 1) * T - 5; c.drawImage(portraitCanvas(id), px, py); R(c, K, px + 3, py + 17, 8, 3); R(c, '#c9a040', px + 4, py + 18, 6, 1); });
      break;
    }
    case 'phonograph': { R(c, K, x + 2, y - 2, 12, 14); R(c, wood, x + 3, y - 1, 10, 8); R(c, '#1a1a1e', x + 4, y - 2, 8, 2); R(c, '#c9a040', x + 6, y - 14, 2, 12); R(c, '#c9a040', x + 3, y - 18, 10, 6); R(c, '#8a6a20', x + 5, y - 16, 6, 3); break; }
    case 'shelf': { drawFurnBase(c, { kind: 'shelf', x: th.x - 1, y: th.y, w: 3, h: 1, solid: true, v: 0, room: th.room }, ''); R(c, '#c02020', x + 4, y - 4, 2, 6); break; }
    case 'piano': { // un piano de cola, con teclas que se mueven solas a veces
      const px = x - 16, py = y - 8;
      R(c, K, px, py, 48, 30); R(c, '#14101a', px + 1, py + 1, 46, 28); R(c, '#2a2432', px + 3, py + 3, 40, 14); R(c, '#3a3244', px + 6, py + 5, 30, 2);
      R(c, '#e8e8e8', px + 3, py + 19, 42, 6);
      for (let k = 0; k < 42; k += 3) { const pressed = !g.flags.has('piano_ok') && Math.floor(g.time * 4 + k) % 23 === 0; R(c, pressed ? '#9a9aa4' : '#e8e8e8', px + 3 + k, py + 19, 2, 6); if (k % 6 === 0) R(c, K, px + 5 + k, py + 19, 1, 3); }
      R(c, '#14101a', px + 4, py + 29, 3, 4); R(c, '#14101a', px + 40, py + 29, 3, 4);
      break;
    }
    case 'chess': { R(c, K, x - 4, y - 2, 24, 14); R(c, wood, x - 3, y - 1, 22, 12); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) R(c, (i + j) & 1 ? '#2a2018' : '#d8c8a0', x - 1 + i * 4, y + j * 2, 4, 2); R(c, '#e8e0d0', x + 3, y - 3, 2, 3); R(c, K, x + 9, y - 3, 2, 3); R(c, K, x + 13, y - 1, 2, 3); if (g.flags.has('ajedrez_ok')) R(c, K, x + 15, y + 1, 3, 1); break; }
    case 'statues': { // la fuente con las cuatro estatuas
      R(c, K, x - 16, y - 12, 48, 32); R(c, '#6a6a74', x - 15, y - 11, 46, 30); R(c, g.flags.has('estatuas_ok') ? '#3a3a30' : '#1a2a3a', x - 12, y - 8, 40, 24); R(c, '#2a4a5a', x - 4, y - 2, 8, 2);
      R(c, '#9a9aa4', x + 6, y - 6, 4, 14); R(c, '#b0b0ba', x + 5, y - 8, 6, 3);
      const sym: [number, number, string][] = [[-24, -20, '☾'], [36, -20, 'o'], [-24, 22, 'k'], [36, 22, 'v']];
      for (const [dx, dy, s] of sym) { R(c, K, x + dx, y + dy - 14, 12, 26); R(c, '#8a8a94', x + dx + 1, y + dy - 13, 10, 24); R(c, '#a4a4ae', x + dx + 3, y + dy - 18, 6, 6); R(c, '#5a5a64', x + dx + 2, y + dy + 4, 8, 6); R(c, '#2a2a32', x + dx + 4, y + dy + 6, 4, 2); void s; }
      break;
    }
    case 'body': { if (g.flags.has('cuerpo_hallado')) { R(c, '#3a3a44', x + 2, y + 2, 12, 8); R(c, '#c8b8a0', x + 10, y - 2, 4, 4); } else { R(c, '#4a4a54', x + 2, y + 1, 12, 9); R(c, '#c8b8a0', x + 10, y - 3, 5, 5); R(c, K, x + 11, y - 2, 1, 1); R(c, '#e8e0d0', x + 3, y + 6, 4, 3); } break; }
    case 'riddle': { R(c, K, x - 6, y - 14, 28, 16); R(c, '#4a4a54', x - 5, y - 13, 26, 14); for (let k = 0; k < 4; k++) R(c, '#2a2a32', x - 3, y - 11 + k * 3, 22, 1); break; }
    case 'tomb': { R(c, K, x - 8, y - 6, 32, 24); R(c, '#5a5a64', x - 7, y - 5, 30, 22); R(c, '#6e6e78', x - 5, y - 3, 26, 6); R(c, g.flags.has('tumba_vista') ? '#0a0608' : '#4a4a54', x - 4, y + 4, 24, 10); R(c, '#c9a040', x + 6, y - 2, 4, 2); break; }
    case 'covered': { R(c, K, x + 1, y - 18, 14, 18); if (g.flags.has('rec_retrato')) { R(c, '#9a7434', x + 2, y - 17, 12, 16); R(c, '#2a1a14', x + 3, y - 16, 10, 14); R(c, '#e3ac84', x + 6, y - 14, 4, 4); R(c, '#5a3420', x + 5, y - 15, 6, 2); R(c, '#5a5a64', x + 4, y - 9, 8, 7); } else { R(c, '#1a1a1e', x + 2, y - 17, 12, 16); R(c, '#2a2a30', x + 4, y - 15, 2, 12); } R(c, '#c9a040', x + 5, y, 6, 2); break; }
    case 'circle': { for (let a = 0; a < 8; a++) { const cx = x + 8 + Math.cos(a / 8 * Math.PI * 2) * 22, cy = y + 8 + Math.sin(a / 8 * Math.PI * 2) * 16; R(c, '#e8e0d0', Math.round(cx), Math.round(cy) - 4, 2, 4); if (g.flags.has('rec_vision') ? false : Math.floor(g.time * 3 + a) % 5 === 0) R(c, '#ffd84a', Math.round(cx), Math.round(cy) - 6, 2, 2); } break; }
    case 'portal': drawPortal(c, x + 8, y - 4, g); break;
  }
}
// La puerta de SALIDA que aparece donde estaba el portal: se materializa, y después se abre sola hacia la luz.
const MINI: Record<string, string[]> = {
  S: ['111', '100', '111', '001', '111'], A: ['010', '101', '111', '101', '101'], L: ['100', '100', '100', '100', '111'],
  I: ['111', '010', '010', '010', '111'], D: ['110', '101', '101', '101', '110'],
};
function miniText(c: C2, text: string, x: number, y: number, col: string) {
  [...text].forEach((ch, i) => (MINI[ch] ?? []).forEach((row, ry) => [...row].forEach((b, rx) => { if (b === '1') R(c, col, x + i * 4 + rx, y + ry); })));
}
function drawExitDoor(c: C2, x: number, y: number, g: Game) {
  const t = g.salidaT, appear = Math.min(1, t / 1.2), open = Math.max(0, Math.min(1, (t - 1.2) / (SALIDA_OPEN - 1.2))) ** 2;
  const L = Math.round(x - 10), top = Math.round(y - 20), W = 20, H = 32;
  c.save(); c.globalAlpha = appear;
  if (open > 0) { c.globalCompositeOperation = 'lighter'; glow(c, x, y - 2, 40 + open * 20, `rgba(255,240,200,${0.35 * open})`); c.globalCompositeOperation = 'source-over'; }
  R(c, K, L - 3, top - 9, W + 6, H + 10); R(c, '#5a3a20', L - 2, top - 8, W + 4, H + 8); R(c, '#3a2414', L - 1, top - 1, W + 2, H + 1); // marco
  R(c, '#1a120a', L - 1, top - 8, W + 2, 7); miniText(c, 'SALIDA', L - 1 + Math.round((W + 2 - 23) / 2), top - 7, '#e8d8a0'); // cartel
  R(c, `rgb(${Math.round(255 * open)},${Math.round(240 * open)},${Math.round(200 * open)})`, L, top, W, H); // el hueco (luz cuando se abre)
  const leaf = Math.round(W * (1 - open * 0.85));
  R(c, '#6a4426', L, top, leaf, H); for (let k = 3; k < H; k += 8) R(c, '#4e301a', L + 1, top + k, Math.max(0, leaf - 2), 1);
  R(c, K, L + leaf - 1, top, 1, H); if (leaf > 6) R(c, '#d8b048', L + leaf - 4, top + 16, 2, 2); // picaporte
  c.restore();
}
function drawPortal(c: C2, x: number, y: number, g: Game) {
  if (g.flags.has('portal_cerrado')) { drawExitDoor(c, x, y, g); return; }
  const t = g.time;
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, 70, 'rgba(120,40,160,0.35)'); c.restore();
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    const rr = 1 + Math.sin(a * 6 + t * 3) * 0.08;
    R(c, Math.sin(a * 9 - t * 6) > 0 ? '#5a2a8a' : '#e8d8ff', Math.round(x + Math.cos(a) * 18 * rr), Math.round(y + Math.sin(a) * 26 * rr), 2, 2);
  }
  for (let k = 0; k < 50; k++) { const a = hash(k, 3) * Math.PI * 2, r = hash(k, 7); R(c, k % 3 ? '#0a0414' : '#3a1a5a', Math.round(x + Math.cos(a + t * 0.6) * 16 * r), Math.round(y + Math.sin(a + t * 0.6) * 24 * r), 2, 2); }
  // Figuras del otro lado.
  for (let k = 0; k < 3; k++) { const fx = x - 8 + k * 7, fy = y - 6 + Math.round(Math.sin(t * 1.5 + k) * 2); c.globalAlpha = 0.35; R(c, '#c8d0e0', fx, fy, 3, 8); R(c, '#e8eef6', fx, fy - 3, 3, 3); c.globalAlpha = 1; }
}

// ── Puertas y escaleras.
const LOCK_COL = (d: Door) => !d.lock ? null : 'key' in d.lock ? (d.lock.key.startsWith('llave_') && /\d$/.test(d.lock.key) ? '#c08a40' : '#d8b048') : 'secret' in d.lock ? null : '#a02020';
function drawDoor(c: C2, d: Door, g: Game) {
  const xs = d.tiles.map(p => p[0]), ys = d.tiles.map(p => p[1]);
  const x = Math.min(...xs) * T, y = Math.min(...ys) * T, w = (Math.max(...xs) - Math.min(...xs) + 1) * T, h = (Math.max(...ys) - Math.min(...ys) + 1) * T;
  const secret = d.lock && 'secret' in d.lock && !d.open;
  if (secret) { drawFurnBase(c, { kind: 'shelf', x: Math.min(...xs), y: Math.min(...ys), w: d.horiz ? 2 : 1, h: d.horiz ? 1 : 2, solid: true, v: 0, room: d.a }, ''); return; }
  const leaf = d.exit ? '#2a1418' : '#4a2a18', leaf2 = d.exit ? '#3a1c20' : '#5a3620';
  if (d.horiz) {
    if (d.open) { R(c, K, x - 1, y - 6, 3, h + 6); R(c, K, x + w - 2, y - 6, 3, h + 6); R(c, leaf, x - 2, y - 4, 3, 14); R(c, leaf, x + w - 1, y - 4, 3, 14); return; }
    R(c, K, x - 1, y - 7, w + 2, h + 7); R(c, leaf, x, y - 6, w, h + 5); R(c, K, x + w / 2 - 1, y - 6, 2, h + 5);
    for (const px of [x + 3, x + w / 2 + 3]) { R(c, leaf2, px, y - 4, w / 2 - 6, 6); R(c, leaf2, px, y + 4, w / 2 - 6, 6); }
    const lc = LOCK_COL(d); R(c, lc && !g.flags.has(`abierta_${d.idx}`) ? lc : '#9a8a5a', x + w / 2 - 4, y + 2, 2, 3); R(c, '#9a8a5a', x + w / 2 + 2, y + 2, 2, 3);
    if (d.exit && !d.open) { const a = g.opts.reduce ? 0.6 : 0.45 + Math.sin(g.time * 3) * 0.3; c.fillStyle = `rgba(140,60,200,${a})`; c.fillRect(x + w / 2 - 6, y - 3, 12, 2); c.fillRect(x + w / 2 - 1, y - 7, 2, 12); }
    // El número de la habitación.
    const r = [g.world.rooms[d.a], g.world.rooms[d.b]].find(rr => rr?.kind === 'guest');
    if (r) { R(c, '#c9a040', x + w / 2 - 3, y - 5, 6, 4); R(c, K, x + w / 2 - 2, y - 4, 4, 2); }
  } else {
    if (d.open) { R(c, K, x + 2, y - 5, 12, 2); R(c, K, x + 2, y + h - 1, 12, 2); R(c, leaf, x + 12, y - 4, 3, h); return; }
    R(c, K, x + 3, y - 5, 10, h + 5); R(c, leaf, x + 4, y - 4, 8, h + 3); R(c, leaf2, x + 5, y - 1, 6, h - 5);
    const lc = LOCK_COL(d); R(c, lc && !g.flags.has(`abierta_${d.idx}`) ? lc : '#9a8a5a', x + 5, y + h / 2 - 3, 6, 6); R(c, K, x + 7, y + h / 2 - 1, 2, 2);
    for (let k = 4; k < h; k += 8) R(c, '#3a2010', x + 4, y + k, 8, 1);
  }
}
function drawStair(c: C2, s: Stair, g: Game) {
  const x = s.x * T, y = s.y * T;
  if (s.kind === 'ladder') {
    if (s.up) { R(c, '#5a3a20', x + 3, y - 14, 2, 28); R(c, '#5a3a20', x + 11, y - 14, 2, 28); for (let k = -12; k < 14; k += 4) R(c, '#7a4a2c', x + 3, y + k, 10, 1); }
    else if (g.flags.has('archivo_encontrado')) { R(c, K, x + 1, y + 1, 14, 14); R(c, '#3a2412', x + 2, y + 2, 12, 12); R(c, '#9a9aa4', x + 6, y + 6, 4, 2); }
    return;
  }
  const grand = s.kind === 'grand', stone = s.kind === 'stone';
  const w = grand ? 48 : 24, sx = x + 8 - w / 2;
  const top = stone ? '#5a5a62' : grand ? '#6a1a24' : '#5a3a22', edge = stone ? '#2a2a30' : grand ? '#c9a040' : '#2e1c0e';
  R(c, K, sx - 1, y - 14, w + 2, 30);
  // Perspectiva: la que sube tiene los escalones cada vez más angostos y bajos hacia arriba (se alejan) y más claros;
  // la que baja, cada vez más angostos y oscuros hacia abajo, hasta perderse en lo negro.
  const HS = s.up ? [3, 3, 4, 4, 4, 5, 5] : [5, 5, 4, 4, 4, 3, 3];
  let yy = y - 13;
  for (let k = 0; k < 7; k++) {
    const far = s.up ? 6 - k : k; // 0 = el escalón más cercano
    const ww = Math.round(w * (1 - far * 0.07)), xx = sx + Math.round((w - ww) / 2), h = HS[k];
    R(c, top, xx, yy, ww, h); R(c, edge, xx, yy + h - 1, ww, 1);
    const dark = s.up ? far * 0.05 : 0.08 + far * 0.12;
    R(c, `rgba(0,0,0,${dark})`, xx, yy, ww, h);
    if (s.up && far > 3) R(c, 'rgba(255,230,170,0.06)', xx, yy, ww, h);
    yy += h;
  }
  if (grand) { R(c, '#3a1c10', sx - 3, y - 16, 3, 32); R(c, '#3a1c10', sx + w, y - 16, 3, 32); R(c, '#c9a040', sx - 3, y - 17, 3, 2); R(c, '#c9a040', sx + w, y - 17, 3, 2); }
  // Flecha que indica si sube o baja.
  const ay = s.up ? y - 19 : y + 19; c.fillStyle = 'rgba(216,176,72,0.85)';
  for (let k = 0; k < 4; k++) c.fillRect(x + 8 - k - 1, ay + (s.up ? k : -k) - (s.up ? 1 : -1), 2 * k + 2, 1); // triángulo ▲ / ▼
}

// ── Personajes.
const FRAMES = [1, 2, 3, 4];
function shadow(c: C2, x: number, y: number, w = 10) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(Math.round(x - w / 2), Math.round(y - 1), w, 2); c.fillRect(Math.round(x - w / 2 + 2), Math.round(y - 2), w - 4, 4); }
function blit(c: C2, img: HTMLCanvasElement, x: number, y: number, flip = false, alpha = 1, scale = 1) {
  c.save(); c.globalAlpha = alpha;
  const w = img.width * scale, h = img.height * scale;
  if (scale < 1) {
    c.imageSmoothingEnabled = true;
    c.translate(x + (flip ? w : 0), y);
    if (flip) c.scale(-1, 1);
    c.drawImage(img, 0, 0, w, h);
  } else if (flip) { c.translate(Math.round(x) + w, Math.round(y)); c.scale(-1, 1); c.drawImage(img, 0, 0, w, h); }
  else c.drawImage(img, Math.round(x), Math.round(y), w, h);
  c.restore();
}
const LOOK_ROWS: Record<NpcLook, string[]> = {
  butler: BUTLER, woman: WOMAN, man: MAN, oldwoman: WOMAN, ghost_girl: GHOST_GIRL, ghost_lady: GHOST_LADY, ghost_musician: GHOST_MUSICIAN,
  ghost_priest: GHOST_PRIEST, ghost_nurse: GHOST_NURSE, ghost_cultist: GHOST_CULTIST, ghost_guest: GHOST_MAN,
};
const NPC_SWAP: Record<string, Record<string, string>> = {
  ambrosio: { H: '#e8e8f0', h: '#c8c8d8', s: '#d0c4b8', S: '#a09488' },
  bartolome: { H: '#b8a898', h: '#b8a898', s: '#d8b498', S: '#a8846c' },
  cornelio: { H: '#1a1a22', h: '#2a2a34', s: '#d8c8c0', S: '#a89890' },
  teodoro: { H: '#6a6a74', h: '#8a8a94', s: '#c8b8a8', S: '#988878' },
  ines: { c: '#2a4a3a', C: '#1a3028', h: '#3a2418', H: '#5a3a24', w: '#d8d0c0' },
  funes: { z: '#4a4a52', Z: '#6a6a74', H: '#6a6a74', h: '#8a8a94', W: '#c0c8d0' },
  matilde: { c: '#4a2a4a', C: '#2a1a2a', h: '#9a9aa4', H: '#c0c0c8', w: '#8a6a8a', s: '#d8b8a0' },
};
export function npcSprite(id: string) {
  const look = NPCS[id as keyof typeof NPCS].look, rows = id === 'teodoro' ? BUTLER_SEWN : LOOK_ROWS[look];
  return sprite(rows, look.startsWith('ghost') ? GHOST_PAL : NPC_SWAP[id] ?? {}, `npc-${id}`);
}
export const ghostArt = (look: string, view: View = 'down') => artImg(GHOST_ART[look], view);
function hover(time: number, phase: number) {
  return -5 + 2.2 * Math.sin(time * 1.9 + phase) + 0.65 * Math.sin(time * 3.1 + phase * 2);
}
export const lookSprite = (look: string) => sprite(LOOK_ROWS[look as NpcLook] ?? GHOST_LADY, GHOST_PAL, `look-${look}`);
function threatSprite(kind: ThreatKind, view: View): { img: HTMLCanvasElement; ox: number; oy: number; scale: number } {
  const art = artImg(THREAT_ART[kind], view);
  if (art) return art;
  switch (kind) {
    case 'gargola': return { img: sprite(CORNUDO, {}, 'cornudo'), ox: 8, oy: 19, scale: 1 };
    case 'fantasma': return { img: lookSprite('ghost_lady'), ox: 8, oy: 15, scale: 1 };
    case 'ojo': return { img: sprite(SINROSTRO, { d: '#06040a' }, 'sinrostro'), ox: 8, oy: 19, scale: 1 };
    case 'alto': return { img: sprite(ALTO, {}, 'alto'), ox: 8, oy: 31, scale: 1 };
    case 'reptante': return { img: sprite(REPTANTE, { i: '#c8c0b8', I: '#8a8078', d: '#141014' }, 'reptante'), ox: 12, oy: 11, scale: 1 };
    case 'cornudo': return { img: sprite(CORNUDO, {}, 'cornudo'), ox: 8, oy: 19, scale: 1 };
    case 'imitador': return { img: sprite(IMITADOR, { c: '#2a3a3a', C: '#1a2828', s: '#c8b8a8', S: '#988878', h: '#2a1a14', H: '#3a2418' }, 'imitador'), ox: 8, oy: 15, scale: 1 };
    case 'sinrostro': case 'presencia': return { img: sprite(SINROSTRO, { d: '#06040a' }, 'sinrostro'), ox: 8, oy: 19, scale: kind === 'presencia' ? 1.25 : 1 };
    case 'estatua': return { img: sprite(ESTATUA, {}, 'estatua'), ox: 8, oy: 23, scale: 1 };
    case 'consumido': return { img: sprite(CONSUMIDO, { T: '#8a8278', t: '#a8a094' }, 'consumido'), ox: 8, oy: 17, scale: 1 };
    case 'espectro': return { img: sprite(GHOST_CULTIST, { ...GHOST_PAL, e: '#ff3a2a', i: '#c8d0dc' }, 'espectro'), ox: 8, oy: 15, scale: 1 };
    case 'velado': return { img: sprite(VELADO, { d: '#08060c', i: '#d8dce4', I: '#5a6070' }, 'velado'), ox: 16, oy: 31, scale: 2 };
  }
}
function drawPlayer(c: C2, g: Game, sx: number, sy: number) {
  const p = g.p;
  if (p.hidden) return;
  if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) return;
  const f = p.moving ? FRAMES[Math.floor(p.walk) % 4] : 0, holding = !!g.light.type, face = p.face === 'down' || p.face === 'up' ? p.face : 'side';
  const img = sprite(playerRows(face, f, holding), {}, `pl-${face}-${f}-${holding ? 1 : 0}`);
  const bob = p.moving && (f === 2 || f === 4) ? -1 : 0; // al pasar una pierna junto a la otra el cuerpo sube
  shadow(c, sx, sy, 10);
  const hand = p.face === 'down' ? [4, -9] : p.face === 'up' ? [-5, -9] : p.face === 'right' ? [3, -9] : [-4, -9];
  const L = g.light, lit = isLit(L);
  const held = () => {
    if (!L.type) return;
    const hx = Math.round(sx + hand[0]), hy = Math.round(sy + hand[1] + bob), fl = Math.floor(g.time * 12) % 2;
    if (L.type === 'linterna') { R(c, '#70707e', hx - 1, hy - 2, 4, 3); if (lit) R(c, '#ffffe0', hx + (p.face === 'left' ? -2 : 3), hy - 1, 1, 1); return; }
    if (L.type === 'lampara') { R(c, '#d8b048', hx - 1, hy - 5, 4, 1); R(c, lit ? '#ffd890' : '#5a5040', hx - 1, hy - 4, 4, 4); R(c, '#d8b048', hx - 1, hy, 4, 1); return; }
    if (L.type === 'fosforo') { R(c, '#c8a878', hx, hy - 3, 1, 3); if (lit) R(c, '#ffb040', hx, hy - 5 - fl, 1, 2); return; }
    R(c, '#e8e0d0', hx, hy - (L.type === 'vela_grande' ? 6 : 4), 2, L.type === 'vela_grande' ? 6 : 4); R(c, K, hx - 1, hy, 4, 1);
    if (lit) { R(c, '#ff9a2a', hx, hy - (L.type === 'vela_grande' ? 8 : 6) - fl, 2, 2); R(c, '#ffe27a', hx, hy - (L.type === 'vela_grande' ? 7 : 5), 1 + fl, 1); }
  };
  if (p.face === 'up') held();
  blit(c, img, sx - 8, sy - 19 + bob, p.face === 'left');
  if (p.face !== 'up') held();
  if (p.cross > 6.6) { const k = (7 - p.cross) / 0.4; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k; glow(c, sx, sy - 8, 30 + k * 20, 'rgba(255,230,150,0.6)'); c.restore(); R(c, '#ffe27a', Math.round(sx) - 1, Math.round(sy) - 22, 2, 8); R(c, '#ffe27a', Math.round(sx) - 3, Math.round(sy) - 20, 6, 2); }
}
function glow(c: C2, x: number, y: number, r: number, color: string) {
  const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
}

// El piso entero, una vez (pisos, paredes y muebles que no se mueven).
const layers = new Map<string, HTMLCanvasElement>();
function floorLayer(g: Game, f: Floor) {
  const key = `${f.id}`;
  const hit = layers.get(key); if (hit && (hit as HTMLCanvasElement & { _w?: unknown })._w === g.world) return hit;
  const c = document.createElement('canvas') as HTMLCanvasElement & { _w?: unknown }; c.width = f.w * T; c.height = f.h * T; c._w = g.world;
  const ctx = c.getContext('2d')!;
  R(ctx, '#000000', 0, 0, c.width, c.height);
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const t = f.tiles[ty * f.w + tx];
    if (t === VOID) continue;
    if (t === WALL) drawWallTile(ctx, f, tx, ty);
    else {
      const r = roomOfTile(f, tx, ty) ?? roomNear(f, tx, ty), st = styleOf(r); drawFloorTile(ctx, st, r?.kind ?? '', tx, ty);
      if (st.floor === 'rug') { // la alfombra termina con un borde negro y dorado contra las paredes
        const wl = (dx: number, dy: number) => f.tiles[(ty + dy) * f.w + tx + dx] === WALL, X = tx * T, Y = ty * T;
        if (wl(0, -1)) { R(ctx, '#0c0406', X, Y, T, 2); R(ctx, '#b08a3a', X, Y + 2, T, 1); }
        if (wl(0, 1)) { R(ctx, '#0c0406', X, Y + 14, T, 2); R(ctx, '#b08a3a', X, Y + 13, T, 1); }
        if (wl(-1, 0)) { R(ctx, '#0c0406', X, Y, 2, T); R(ctx, '#b08a3a', X + 2, Y, 1, T); }
        if (wl(1, 0)) { R(ctx, '#0c0406', X + 14, Y, 2, T); R(ctx, '#b08a3a', X + 13, Y, 1, T); }
      }
    }
  }
  for (let ty = 1; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) { const t = f.tiles[ty * f.w + tx]; if ((t === FLOOR || t === DOOR || t === 2) && f.tiles[(ty - 1) * f.w + tx] === WALL) { R(ctx, 'rgba(0,0,0,0.38)', tx * T, ty * T, T, 3); R(ctx, 'rgba(0,0,0,0.18)', tx * T, ty * T + 3, T, 2); } }
  for (const fu of f.furn) if (!DYNAMIC.has(fu.kind)) drawFurn(ctx, fu);
  layers.set(key, c);
  return c;
}
let darkCanvas: HTMLCanvasElement | null = null;
let lightning = 0, boltDur = 0.3;
// Relámpago: por un instante se ilumina toda la pantalla (no con «reducir parpadeos y destellos»).
export function flashLightning(g: Game, dur = 0.3) { if (!g.opts.reduce) { lightning = dur; boltDur = dur; } }

// ── Un cuadro completo. W × H en píxeles del juego.
export function drawGame(c: C2, g: Game, W: number, H: number, dt: number) {
  lightning = Math.max(0, lightning - dt);
  c.imageSmoothingEnabled = false;
  const p = g.p, f = curFloor(g);
  let camX = Math.round(p.x * T - W / 2), camY = Math.round(p.y * T - 8 - H / 2);
  camX = Math.max(-T * 2, Math.min(f.w * T - W + T * 2, camX)); camY = Math.max(-T * 2, Math.min(f.h * T - H + T * 2, camY));
  if (g.shake > 0 && !g.opts.reduce) { camX += Math.round((Math.random() - 0.5) * 6 * g.shake); camY += Math.round((Math.random() - 0.5) * 6 * g.shake); }
  R(c, '#000000', 0, 0, W, H);
  c.drawImage(floorLayer(g, f), camX, camY, W, H, 0, 0, W, H);
  c.save(); c.translate(-camX, -camY);
  const inView = (x: number, y: number, m = 3) => x * T > camX - m * T && x * T < camX + W + m * T && y * T > camY - m * T && y * T < camY + H + m * T;
  const envOf = (i: number) => g.env.find(e => e.furn === i && e.floor === g.floor);
  // Muebles que se mueven o cambian (sillas, cortinas, relojes) y cuadros con ojos que siguen.
  f.furn.forEach((fu, i) => {
    if (!inView(fu.x, fu.y)) return;
    const e = envOf(i);
    if (DYNAMIC.has(fu.kind)) drawFurn(c, fu, g.time, { sway: e?.kind === 'curtain' ? 1 : 0, tick: e?.kind === 'clock' });
    else if (e?.kind === 'eyes') { const x = fu.x * T, y = fu.y * T; const dx = Math.sign(p.x - fu.x - 0.5), dy = p.y > fu.y + 2 ? 1 : 0; R(c, '#ffffff', x + 6, y + 4, 1, 1); R(c, '#ffffff', x + 9, y + 4, 1, 1); R(c, '#000000', x + 6 + (dx > 0 ? 0 : 0), y + 4 + dy, 1, 1); R(c, '#6a0000', x + 6 + Math.max(0, dx), y + 4, 1, 1); R(c, '#6a0000', x + 9 + Math.min(0, dx), y + 4, 1, 1); }
    else if (e?.kind === 'mirror') { const x = fu.x * T, y = fu.y * T, a = 1 - e.t / e.dur; c.globalAlpha = a; R(c, '#e8eef6', x + 6, y + 3, 4, 4); R(c, '#000000', x + 6, y + 4, 1, 1); R(c, '#000000', x + 9, y + 4, 1, 1); R(c, '#c8d0dc', x + 5, y + 7, 6, 3); c.globalAlpha = 1; }
  });
  if (lightning > 0) for (const fu of f.furn) if ((fu.kind === 'window' || fu.kind === 'stainedglass') && inView(fu.x, fu.y)) { c.fillStyle = `rgba(220,230,255,${lightning * 2})`; c.fillRect(fu.x * T + 4, fu.y * T + 2, 8, 8); }
  for (const d of f.doors) if (inView(d.tiles[0][0], d.tiles[0][1])) drawDoor(c, d, g);
  for (const s of f.stairs) if (inView(s.x, s.y)) drawStair(c, s, g);
  for (const th of f.things) if (inView(th.x, th.y, 5)) drawThing(c, th, g);
  for (const [x, y] of f.candles) if (inView(x, y)) { const lit = g.candles.some(cc => cc.floor === g.floor && cc.x === x && cc.y === y); drawFurnBase(c, { kind: 'candelabra', x, y, w: 1, h: 1, solid: false, v: 0, room: 0 }, ''); if (!lit) { R(c, '#3a3a3a', x * T + 3, y * T - 7, 2, 2); R(c, '#3a3a3a', x * T + 7, y * T - 7, 2, 2); R(c, '#3a3a3a', x * T + 11, y * T - 7, 2, 2); } }
  // Objetos en el piso.
  for (const it of g.items) {
    if (it.taken || it.floor !== g.floor || !itemReady(g, it) || !inView(it.x, it.y)) continue;
    const icon = it.doc ? 'doc' : ITEMS[it.item!].icon, bob = Math.round(Math.sin(g.time * 3 + it.i) * 1.5);
    shadow(c, it.x * T, it.y * T + 4, 8);
    c.drawImage(iconFor(icon), Math.round(it.x * T - 8), Math.round(it.y * T - 12 + bob));
    if (Math.floor(g.time * 2 + it.i) % 3 === 0) R(c, '#ffffff', Math.round(it.x * T + 4), Math.round(it.y * T - 12 + bob), 1, 1);
  }
  // Personajes, ordenados por altura.
  type Dr = { y: number; draw: () => void };
  const list: Dr[] = [];
  for (const n of g.npcs) if (!n.gone && n.floor === g.floor && npcVisible(g, n) && inView(n.x, n.y)) {
    const ghost = !!NPCS[n.id].ghost, img = npcSprite(n.id);
    list.push({ y: n.y, draw: () => {
      const bob = ghost ? hover(g.time, n.x) : 0;
      if (!ghost) shadow(c, n.x * T, n.y * T, 9);
      if (ghost) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, n.x * T, n.y * T - 8, 14, 'rgba(160,190,230,0.12)'); c.restore(); }
      const ga = ghost ? ghostArt(NPCS[n.id].look) : null;
      if (ga) blit(c, ga.img, n.x * T - ga.ox * ga.scale, n.y * T - ga.oy * ga.scale + bob, false, 1, ga.scale);
      else blit(c, img, n.x * T - 8, n.y * T - 15 + bob, false, 1); // nada transparente: fantasmas y mayordomos se ven sólidos
    } });
  }
  for (const a of g.apparitions) if (a.floor === g.floor) list.push({ y: a.y, draw: () => {
    const ga = ghostArt(a.look, 'side'), y = a.y * T + hover(g.time, a.y);
    const alpha = Math.max(0, 1 - a.fade); // sólida (solo se desvanece al irse)
    if (ga) blit(c, ga.img, a.x * T - ga.ox * ga.scale, y - ga.oy * ga.scale, a.dir < 0, alpha, ga.scale);
    else blit(c, lookSprite(a.look), a.x * T - 8, y - 15, a.dir < 0, alpha);
  } });
  for (const t of g.threats) if (!t.gone && t.floor === g.floor && inView(t.x, t.y, 4)) list.push({ y: t.y, draw: () => {
    const view: View = Math.abs(t.vx) > Math.abs(t.vy) ? 'side' : t.vy < 0 ? 'up' : 'down';
    const flip = view === 'side' && t.vx < 0;
    const ga = t.kind === 'fantasma' ? ghostArt(t.id % 2 ? 'ghost_musician' : 'ghost_lady', view) : null;
    const s = ga ?? threatSprite(t.kind, view);
    const lift = t.kind === 'estatua' && t.state === 'frozen' ? 0 : hover(g.time, t.id * 2.4);
    const y = t.y * T - s.oy * s.scale + lift;
    const ghostly = t.ghostly;
    if (!ghostly) shadow(c, t.x * T, t.y * T, t.kind === 'velado' ? 40 : t.kind === 'reptante' || t.kind === 'alto' || t.kind === 'consumido' || t.kind === 'cornudo' ? 18 : 12);
    const alpha = t.alpha; // sólidos: la transparencia solo al aparecer o al desvanecerse
    blit(c, s.img, t.x * T - s.ox * s.scale, y, flip, alpha, s.scale);
    if (t.hurt > 0) { c.save(); c.globalCompositeOperation = 'lighter'; blit(c, s.img, t.x * T - s.ox * s.scale, y, flip, 0.6, s.scale); c.restore(); }
  } });
  list.push({ y: p.y, draw: () => drawPlayer(c, g, p.x * T, p.y * T) });
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();
  for (const e of g.env) if (e.kind === 'shadow' && e.floor === g.floor) { const x = (e.x + (e.vx ?? 0) * e.t) * T, y = e.y * T; c.globalAlpha = Math.sin(Math.PI * e.t / e.dur) * 0.8; blit(c, sprite(SINROSTRO, { d: '#000000' }, 'sombra'), x - 8, y - 19, (e.vx ?? 0) < 0, c.globalAlpha); c.globalAlpha = 1; }
  for (const pr of g.projs) {
    if (pr.floor !== g.floor) continue;
    const x = Math.round(pr.x * T), y = Math.round(pr.y * T);
    if (pr.kind === 'water') { R(c, K, x - 2, y - 3, 5, 6); R(c, '#7ad0ff', x - 1, y - 2, 3, 4); R(c, '#ffffff', x - 1, y - 2, 1, 1); }
    else { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, 10, 'rgba(150,60,220,0.6)'); c.restore(); R(c, '#2a0a3a', x - 3, y - 3, 6, 6); R(c, '#c89aff', x - 1, y - 1, 2, 2); }
  }
  for (const fx of g.puffs) { const a = 1 - fx.t / fx.life, col = { splash: '#7ad0ff', spark: '#ffe27a', soul: '#c8d8ff', smoke: '#3a3440', ember: '#ff8a2a' }[fx.kind]; c.globalAlpha = Math.max(0, a); R(c, col, Math.round(fx.x * T), Math.round(fx.y * T), fx.kind === 'soul' || fx.kind === 'smoke' ? 2 : 1, fx.kind === 'soul' || fx.kind === 'smoke' ? 2 : 1); c.globalAlpha = 1; }
  c.restore();

  // ── La oscuridad: todo negro salvo lo que alumbran las luces (que no atraviesan paredes).
  if (!darkCanvas) darkCanvas = document.createElement('canvas');
  if (darkCanvas.width !== W || darkCanvas.height !== H) { darkCanvas.width = W; darkCanvas.height = H; }
  const d = darkCanvas.getContext('2d')!;
  d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
  const bolt = lightning > 0 ? Math.min(1, (lightning / boltDur) * 1.6) * 0.85 : 0;
  d.fillStyle = g.flags.has('portal_cerrado') ? 'rgba(0,0,0,0.55)' : `rgba(1,0,3,${(0.988 * (1 - bolt)).toFixed(3)})`; d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  const light = (lx: number, ly: number, r: number, strength: number, dir?: number, half?: number) => {
    if (r <= 0) return;
    const sx = (lx * T) - camX, sy = (ly * T) - camY;
    if (sx < -r * T - 20 || sy < -r * T - 20 || sx > W + r * T + 20 || sy > H + r * T + 20) return;
    const poly = lightPolygon(f, lx, ly, r, r > 5 ? 200 : 140, dir, half);
    d.save(); d.beginPath(); poly.forEach(([px, py], k) => { const X = px * T - camX, Y = py * T - camY; if (k) d.lineTo(X, Y); else d.moveTo(X, Y); }); d.closePath(); d.clip();
    const gr = d.createRadialGradient(sx, sy, 0, sx, sy, r * T);
    gr.addColorStop(0, `rgba(0,0,0,${strength})`); gr.addColorStop(0.5, `rgba(0,0,0,${strength})`); gr.addColorStop(0.75, `rgba(0,0,0,${strength * 0.6})`); gr.addColorStop(0.9, `rgba(0,0,0,${strength * 0.25})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = gr; d.fillRect(sx - r * T, sy - r * T, r * T * 2, r * T * 2); d.restore();
  };
  const pr = lightRadius(g), L = g.light, ly = p.y - 0.5;
  if (p.hidden) light(p.x, ly, 1.4, 0.55);
  else if (L.type === 'linterna' && isLit(L)) { light(p.x, ly, pr, 1, faceAngle(g), LIGHTS.linterna.cone); light(p.x, ly, 1.3, 0.85); }
  else light(p.x, ly, pr, isLit(L) ? 1 : 0.7);
  for (const cd of g.candles) if (cd.floor === g.floor) light(cd.x + 0.5, cd.y + 0.2, 3.8 * Math.min(1, cd.t / 15 + 0.4), 0.95);
  for (const th of f.things) if (th.kind === 'portal') { if (!g.flags.has('portal_cerrado')) light(th.x + 0.5, th.y - 0.2, 5.5, 0.85); else light(th.x + 0.5, th.y - 0.2, 2 + Math.min(1, Math.max(0, (g.salidaT - 1.2) / (SALIDA_OPEN - 1.2))) * 4, 0.95); }
  for (const n of g.npcs) if (!n.gone && n.floor === g.floor && NPCS[n.id].ghost && npcVisible(g, n)) light(n.x, n.y - 1, 1.9, 0.6);
  for (const pj of g.projs) if (pj.kind === 'orb') light(pj.x, pj.y, 1.5, 0.7);
  for (const fu of f.furn) if (fu.kind === 'window' && Math.abs(fu.x - p.x) < 14 && Math.abs(fu.y - p.y) < 10) light(fu.x + 0.5, fu.y + 1.5, 1.6 + (lightning > 0 ? 4 : 0), lightning > 0 ? 0.8 : 0.22); // la luna (y los relámpagos) por las ventanas
  c.drawImage(darkCanvas, 0, 0);
  if (bolt > 0) { c.fillStyle = `rgba(200,215,255,${(0.16 * bolt).toFixed(3)})`; c.fillRect(0, 0, W, H); }
  // Sin ojos que brillen en la oscuridad: lo que acecha solo se ve con tu luz, con un relámpago, o se oye.

  // Calor de la llama.
  if (isLit(L) && !p.hidden && L.type !== 'linterna') { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, p.x * T - camX, ly * T - camY, pr * T * 0.9, `rgba(${LIGHTS[L.type!].color},0.11)`); c.restore(); }
  // Escondido: se ve por una rendija.
  if (p.hidden) {
    R(c, 'rgba(0,0,0,0.75)', 0, 0, W, H);
    const kind = p.hidden.hide;
    if (kind === 'armario' || kind === 'confesionario' || kind === 'baul') for (let k = 0; k < 4; k++) R(c, 'rgba(0,0,0,0.9)', 0, Math.round(H / 2 - 30 + k * 16), W, 10);
    else if (kind === 'cama') { R(c, 'rgba(0,0,0,0.95)', 0, 0, W, Math.round(H / 2 - 10)); R(c, '#1a0e0a', 0, Math.round(H / 2 - 12), W, 3); }
    else { for (let k = 0; k < W; k += 7) R(c, 'rgba(60,8,16,0.55)', k, 0, 4, H); }
  }
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  if (g.flash > 0 && !g.opts.reduce) { c.fillStyle = g.flags.has('portal_cerrado') ? `rgba(255,255,255,${g.flash * 0.5})` : `rgba(140,0,0,${g.flash * 0.45})`; c.fillRect(0, 0, W, H); }
  if (g.flash > 0 && g.opts.reduce) { c.fillStyle = `rgba(90,0,0,${Math.min(0.2, g.flash * 0.2)})`; c.fillRect(0, 0, W, H); }
  if (p.hp < 35 && g.phase === 'play') { const a = 0.15 + (g.opts.reduce ? 0 : Math.sin(g.time * 5) * 0.08); const v2 = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7); v2.addColorStop(0, 'rgba(120,0,0,0)'); v2.addColorStop(1, `rgba(120,0,0,${a})`); c.fillStyle = v2; c.fillRect(0, 0, W, H); }
  if (g.stairFx) drawStairFx(c, g.stairFx, W, H, g.opts.reduce);
  return { camX, camY };
}

// Cambio de piso por la escalera: se ven los escalones pasar. Al subir, empiezan cortos y se van alargando
// (y aclarando) a medida que llegás arriba; al bajar, al revés: se acortan y se oscurecen. Flechas ▲ / ▼ en el medio.
function drawStairFx(c: C2, fx: { up: boolean; t: number }, W: number, H: number, reduce: boolean) {
  const k = Math.min(1, fx.t / STAIR_FX_HOLD);
  const a = fx.t < STAIR_FX_HOLD ? 1 : Math.max(0, 1 - (fx.t - STAIR_FX_HOLD) / (STAIR_FX - STAIR_FX_HOLD));
  if (a <= 0) return;
  c.save(); c.globalAlpha = a;
  R(c, '#050302', 0, 0, W, H);
  const grow = fx.up ? k : 1 - k;            // 0 → escalones cortos, 1 → largos
  const base = Math.round(H * (0.05 + 0.11 * grow));
  const scroll = reduce ? 0 : (fx.up ? 1 : -1) * fx.t * base * 4.2; // subiendo, los escalones bajan por la pantalla
  const light = fx.up ? 0.35 + 0.65 * k : 1 - 0.8 * k;
  // Desde el borde de abajo (cerca) hacia arriba (lejos), cada escalón más chico.
  let y = H + ((scroll % base) + base) % base, h = base, i = 0;
  while (y > H * 0.08 && i < 40) {
    const depth = 1 - (H - y) / H;               // 1 cerca, 0 lejos
    const ww = W * (0.38 + 0.5 * depth), x = (W - ww) / 2;
    const shade = Math.max(0, Math.min(1, light * (0.35 + 0.65 * depth)));
    const col = (r: number, g2: number, b: number) => `rgb(${Math.round(r * shade)},${Math.round(g2 * shade)},${Math.round(b * shade)})`;
    R(c, col(120, 40, 46), x, y - h, ww, h);                      // huella (alfombra bordó)
    R(c, col(60, 22, 18), x, y - Math.max(2, h * 0.28), ww, Math.max(2, h * 0.28)); // contrahuella
    R(c, col(200, 160, 70), x, y - h, ww, 1);                     // borde dorado
    R(c, col(70, 40, 22), x - 4, y - h, 4, h); R(c, col(70, 40, 22), x + ww, y - h, 4, h); // baranda
    y -= h; h = Math.max(3, h * 0.86); i++;
  }
  // Oscuridad: arriba se pierde (subir) o abajo es un pozo (bajar).
  const gr = c.createLinearGradient(0, 0, 0, H);
  if (fx.up) { gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); }
  else { gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.2)'); gr.addColorStop(1, `rgba(0,0,0,${0.3 + 0.6 * k})`); }
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  // Flechas grandes que se mueven hacia donde vas.
  const cx = Math.round(W / 2), off = reduce ? 0 : Math.round(((fx.t * 40) % 12)) * (fx.up ? -1 : 1);
  c.fillStyle = 'rgba(232,196,96,0.9)';
  for (let n = 0; n < 3; n++) {
    const cy = Math.round(H / 2 + (n - 1) * 14 * (fx.up ? 1 : -1) + off);
    for (let r = 0; r < 6; r++) { const yy = fx.up ? cy + r : cy - r; c.fillRect(cx - r - 1, yy, 2 * r + 2, 1); }
  }
  c.restore();
}

// El cartelito de lo que se puede hacer al lado (hablar, abrir, esconderse). Se dibuja en el lienzo grande.
export function drawPrompt(c: C2, g: Game, cam: { camX: number; camY: number }, k: number, s: number, W: number) {
  const near = g.phase === 'play' ? nearThing(g) : null;
  if (!near) return;
  let label: string, tx: number, ty: number;
  const p = g.p;
  if (near.kind === 'npc') { label = `Hablar con ${NPCS[near.npc.id].name}`; tx = near.npc.x; ty = near.npc.y - 1.6; }
  else if (near.kind === 'thing') { label = ({ carving: 'Mirar el símbolo', portraits: 'Los retratos', phonograph: 'El fonógrafo', shelf: 'El estante', piano: 'Tocar el piano', chess: 'La partida de ajedrez', statues: 'Las estatuas', body: 'Revisar', riddle: 'Leer el acertijo', tomb: 'La tumba', portal: g.flags.has('portal_cerrado') ? 'Salir por la puerta' : 'El portal', covered: 'El retrato cubierto', circle: 'El círculo de velas' } as Record<string, string>)[near.thing.kind] ?? 'Mirar'; tx = near.thing.x + 0.5; ty = near.thing.y - 1.3; }
  else if (near.kind === 'door') { label = near.door.exit ? 'Puerta principal' : near.door.lock && 'secret' in near.door.lock ? 'El estante' : 'Abrir la puerta'; tx = near.door.tiles[0][0] + 1; ty = near.door.tiles[0][1] - 1.4; }
  else if (near.kind === 'hide') { label = ({ armario: 'Esconderse en el armario', cama: 'Esconderse debajo de la cama', cortina: 'Esconderse detrás de la cortina', confesionario: 'Esconderse en el confesionario', baul: 'Esconderse en el baúl', biombo: 'Esconderse detrás del biombo', escritorio: 'Esconderse debajo del escritorio' } as Record<string, string>)[near.furn.hide!]; tx = near.furn.x + near.furn.w / 2; ty = near.furn.y - 1.2; }
  else if (near.kind === 'candle') { label = g.inv.fosforo ? 'Prender el candelabro' : 'Candelabro apagado'; tx = near.x + 0.5; ty = near.y - 1.4; }
  else { label = 'Salir del escondite'; tx = p.x; ty = p.y - 1.8; }
  const fs = Math.round(10 * s), pad = Math.round(5 * s);
  c.font = `${fs}px "Press Start 2P", monospace`; c.textBaseline = 'middle';
  const keyW = fs + pad, tw = c.measureText(label).width, w = keyW + tw + pad * 3, h = fs + pad * 2;
  const x = Math.max(4, Math.min(W * k - w - 4, Math.round((tx * T - cam.camX) * k - w / 2))), y = Math.max(4, Math.round((ty * T - cam.camY) * k - h));
  c.fillStyle = 'rgba(10,6,14,0.9)'; c.fillRect(x, y, w, h);
  const b = Math.max(1, Math.round(s * 2));
  c.fillStyle = '#b89a5a'; c.fillRect(x, y, w, b); c.fillRect(x, y + h - b, w, b);
  c.fillStyle = '#ece4d2'; c.fillRect(x + pad, y + pad - 2, keyW, fs + 4);
  c.fillStyle = '#120a16'; c.fillText('E', x + pad + (keyW - c.measureText('E').width) / 2, y + h / 2 + 1);
  c.fillStyle = '#ece4d2'; c.fillText(label, x + pad * 2 + keyW, y + h / 2 + 1);
}

// ── El mapa del menú (se completa a medida que se recorren los cuartos).
export const MINI_SCALE = 1;
export function minimapSize(g: Game, floor = g.floor) { const f = g.world.floors[floor]; return { w: f.cols * 8 + 2, h: f.rows * 8 + 2 }; }
export function drawMinimap(c: C2, g: Game, floor = g.floor) {
  const f = g.world.floors[floor], s = 8;
  c.imageSmoothingEnabled = false;
  R(c, '#08050a', 0, 0, f.cols * s + 2, f.rows * s + 2);
  const tint = (r: Room) => ({ guest: '#5a4a6a', bath: '#4a6a6a', corridor: '#4a3a32', hall: '#8a5a3a', landing: '#8a5a3a', stair: '#6a6a3a', gallery: '#7a2a3a', garden: '#3a5a2a', chapel: '#6a6a7a', crypt: '#5a5a6a', catacomb: '#4a3a3a', portal: '#6a2a8a', ritual: '#6a1a2a' } as Record<string, string>)[r.kind] ?? '#5a4a3a';
  for (const r of f.rooms) {
    if (!g.explored.has(r.idx)) continue;
    for (const [cx, cy] of r.cells) {
      R(c, tint(r), 1 + cx * s, 1 + cy * s, s, s);
      // bordes con cuartos distintos
      const same = (dx: number, dy: number) => r.cells.some(([x, y]) => x === cx + dx && y === cy + dy);
      if (!same(1, 0)) R(c, '#0a060c', 1 + cx * s + s - 1, 1 + cy * s, 1, s);
      if (!same(0, 1)) R(c, '#0a060c', 1 + cx * s, 1 + cy * s + s - 1, s, 1);
    }
  }
  for (const d of f.doors) {
    if (!g.explored.has(d.a) && !g.explored.has(d.b)) continue;
    const [x, y] = d.tiles[0], X = 1 + Math.round(x / CELL * s), Y = 1 + Math.round(y / CELL * s);
    const lockedNow = d.lock && !g.flags.has(`abierta_${d.idx}`) && !('secret' in d.lock && !g.flags.has(d.lock.secret));
    if (d.lock && 'secret' in d.lock && !g.flags.has(d.lock.secret)) continue;
    R(c, lockedNow ? '#ff3a2a' : d.open ? '#c8b088' : '#8a6a4a', X - 1, Y - 1, 2, 2);
  }
  for (const st of f.stairs) { const r = f.rooms.find(rr => rr.idx === f.room[st.y * f.w + st.x]); if (r && g.explored.has(r.idx)) R(c, '#ffd84a', 1 + Math.round(st.x / CELL * s) - 1, 1 + Math.round(st.y / CELL * s) - 1, 2, 2); }
  if (floor === g.floor && Math.floor(g.time * 3) % 2 === 0) R(c, '#ffffff', 1 + Math.round(g.p.x / CELL * s) - 1, 1 + Math.round(g.p.y / CELL * s) - 1, 3, 3);
}
export { playerLit };
