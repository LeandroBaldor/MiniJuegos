import side from './mansionCriaturasPerfil.png';
import up from './mansionCriaturasEspalda.png';
import down from './mansionCriaturas.png';
import type { ThreatKind } from './mansionThreats';

// Columna, fila y altura en p?xeles del mundo.
type Cell = [number, number, number];
export const THREAT_ART: Partial<Record<ThreatKind, Cell>> = {
  cornudo: [0, 0, 36], imitador: [1, 0, 34], alto: [2, 0, 40], reptante: [3, 0, 29],
  presencia: [0, 1, 38], espectro: [1, 1, 36], consumido: [2, 1, 32], sinrostro: [3, 1, 35],
  gargola: [0, 2, 32], ojo: [1, 2, 29], velado: [2, 2, 64], estatua: [3, 2, 34],
};
export const GHOST_ART: Record<string, Cell> = {
  ghost_girl: [0, 3, 25], ghost_lady: [1, 3, 34], ghost_nurse: [2, 3, 34], ghost_cultist: [3, 3, 34],
  ghost_musician: [0, 4, 35], ghost_priest: [1, 4, 35], ghost_guest: [2, 4, 35], ghost_man: [3, 4, 35],
};
export const FEMALE_LOOKS = new Set(['ghost_girl', 'ghost_lady', 'ghost_nurse', 'ghost_cultist']);
const sheets = { down, side, up };
export type View = keyof typeof sheets;
const cache = new Map<Cell, Partial<Record<View, HTMLCanvasElement>>>();
const loading = new Set<View>();
export function preloadArt() {
  if (typeof Image === 'undefined') return;
  for (const view of Object.keys(sheets) as View[]) loadView(view);
}

function loadView(view: View) {
  if (loading.has(view)) return;
  loading.add(view);
  const image = new Image();
  image.onload = () => {
    const w = image.width / 4;
    // Separaciones entre filas de cada l?mina, medidas en la imagen original.
    const rows = {
      down: [0, 281, 555, 828, 1090, 1402],
      side: [0, 277, 545, 826, 1097, 1402],
      up: [0, 278, 550, 814, 1092, 1402],
    }[view].map(y => y * image.height / 1402);
    for (const cell of [...Object.values(THREAT_ART), ...Object.values(GHOST_ART)]) {
      const [col, row, size] = cell;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size * 4;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, col * w + 2, rows[row] + 2, w - 4, rows[row + 1] - rows[row] - 4, 0, 0, canvas.width, canvas.height);
      // Desvanecer la neblina antes de los bordes de cada aparici?n.
      if (row >= 3) {
        const r = canvas.width / 2;
        const mask = ctx.createRadialGradient(r, r, r * 0.74, r, r, r * 1.02);
        mask.addColorStop(0, '#fff');
        mask.addColorStop(1, 'transparent');
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = mask;
        ctx.fillRect(0, 0, r * 2, r * 2);
      }
      cache.set(cell, { ...cache.get(cell), [view]: canvas });
    }
  };
  image.onerror = () => { loading.delete(view); };
  image.src = sheets[view];
}

export function artImg(cell?: Cell, view: View = 'down') {
  const frames = cell && cache.get(cell);
  const img = frames?.[view] ?? frames?.down;
  return img ? { img, ox: img.width / 2, oy: img.height, scale: 0.25 } : null;
}
