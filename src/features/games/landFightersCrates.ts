// Land of Fighters: el dibujo de las cajas del entrenamiento (madera con esquineros de metal) y el "+1" de cada una que se rompe.
import crateUrl from './assets/fighters/caja.png';
import type { Crate } from './landFightersTraining';

type Ctx = CanvasRenderingContext2D;
let art: HTMLCanvasElement | undefined;

export async function prepareCrate() {
  if (art) return;
  const image = new Image();
  image.src = crateUrl;
  await image.decode();
  const tile = document.createElement('canvas');
  tile.width = tile.height = 384;
  const ctx = tile.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  // La imagen original tiene un margen transparente debajo del marco.
  ctx.drawImage(image, 0, 0, image.naturalWidth, 1152, 0, 0, tile.width, tile.height);
  art = tile;
}
export function drawCrates(ctx: Ctx, crates: readonly Crate[]) {
  if (!art) return; ctx.save();
  for (const c of crates) { const h = c.y - c.side / 2; if (h > 0.5 && c.vy > -2) continue; const k = Math.max(0.2, 1 - Math.max(0, h) / 6.5), wide = c.side * (Math.abs(Math.cos(c.a)) + Math.abs(Math.sin(c.a))) * 0.62; ctx.fillStyle = `rgba(0,0,0,${0.5 * k * k})`; ctx.beginPath(); ctx.ellipse(c.x, -0.02, wide * k, 0.09 * k, 0, 0, 7); ctx.fill(); } // la sombra en el piso
  for (const c of crates) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.scale(c.look % 2 ? -1 : 1, -1); ctx.drawImage(art, -c.side / 2, -c.side / 2, c.side, c.side); ctx.restore(); }
  ctx.restore();
}
export interface Pop { x: number; y: number; t: number }
export function drawPops(ctx: Ctx, pops: Pop[]) {
  ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.font = '900 40px system-ui, sans-serif';
  for (const p of pops) { const k = p.t / 0.8; ctx.save(); ctx.translate(p.x, p.y + 0.35 + 0.7 * k); ctx.scale(0.01, -0.01); ctx.globalAlpha = Math.min(1, (1 - k) * 2.5); ctx.strokeStyle = '#1a0d02'; ctx.lineWidth = 9; ctx.strokeText('+1', 0, 0); ctx.fillStyle = '#ffe27a'; ctx.fillText('+1', 0, 0); ctx.restore(); }
  ctx.restore();
}
