// Land of Fighters: el dibujo de las cajas del entrenamiento (madera con esquineros de metal) y el "+1" de cada una que se rompe.
import { CRATE, type Crate } from './landFightersTraining';

type Ctx = CanvasRenderingContext2D;
const SIZE = 256, TONES = [['#b07a3f', '#8f5d2b'], ['#a36d36', '#815226'], ['#ba8448', '#976332'], ['#9c6a3a', '#7a4d26']] as const;
let art: HTMLCanvasElement[] | null = null;
// Cuatro cajas distintas, dibujadas una sola vez: tablas con vetas, marco, travesaño cruzado, esquineros y clavos.
function crateArt() {
  if (art) return art; let seed = 11; const rnd = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const wood = (c: Ctx, w: number, h: number, light: string, dark: string) => { // una tabla acostada, desde (0, 0)
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, light); g.addColorStop(0.75, dark); g.addColorStop(1, '#4a2d13'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    for (let i = 0; i < h / 2.2; i++) { const y = rnd(0, h), k = rnd(-3, 3); c.strokeStyle = rnd(0, 1) < 0.6 ? `rgba(52,28,8,${rnd(0.1, 0.32)})` : `rgba(255,220,165,${rnd(0.06, 0.18)})`; c.lineWidth = rnd(0.5, 1.6); c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + k, w * 0.65, y - k, w, y + k * 0.6); c.stroke(); }
    if (rnd(0, 1) < 0.55) { const x = rnd(w * 0.15, w * 0.85), y = h * rnd(0.35, 0.65); for (let i = 3; i > 0; i--) { c.fillStyle = `rgba(50,26,8,${0.22 + 0.12 * (3 - i)})`; c.beginPath(); c.ellipse(x, y, i * 3.6, i * 1.9, 0, 0, 7); c.fill(); } }
    c.restore(); c.fillStyle = 'rgba(255,226,175,.35)'; c.fillRect(0, 0, w, 1.6); c.fillStyle = 'rgba(20,9,2,.7)'; c.fillRect(0, h - 2.4, w, 2.4);
  };
  art = TONES.map(([light, dark], n) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d')!; c.fillStyle = '#1c0f05'; c.fillRect(0, 0, SIZE, SIZE);
    const at = (x: number, y: number, a: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate(a); draw(); c.restore(); };
    for (let i = 0; i < 5; i++) at(6, 8 + i * 48, 0, () => wood(c, SIZE - 12, 46, light, dark)); // el fondo, un poco más oscuro
    c.fillStyle = 'rgba(18,8,2,.36)'; c.fillRect(0, 0, SIZE, SIZE);
    const long = SIZE * 1.12, cross = (a: number) => at(SIZE / 2, SIZE / 2, a, () => { c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 9; c.shadowOffsetY = 4; c.translate(-long / 2, -17); wood(c, long, 34, light, dark); });
    cross(n % 2 ? -Math.PI / 4 : Math.PI / 4); if (n > 1) cross(n % 2 ? Math.PI / 4 : -Math.PI / 4);
    c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 8;
    at(0, 0, 0, () => wood(c, SIZE, 36, light, dark)); at(0, SIZE - 36, 0, () => wood(c, SIZE, 36, light, dark)); at(36, 34, Math.PI / 2, () => wood(c, SIZE - 68, 36, light, dark)); at(SIZE, 34, Math.PI / 2, () => wood(c, SIZE - 68, 36, light, dark));
    c.shadowBlur = 5; for (const [x, y, sx, sy] of [[0, 0, 1, 1], [SIZE, 0, -1, 1], [0, SIZE, 1, -1], [SIZE, SIZE, -1, -1]]) { // los esquineros
      c.save(); c.translate(x, y); c.scale(sx, sy); const g = c.createLinearGradient(0, 0, 60, 60); g.addColorStop(0, '#9aa3ad'); g.addColorStop(0.5, '#59626d'); g.addColorStop(1, '#343b44'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(62, 0); c.lineTo(62, 18); c.lineTo(36, 36); c.lineTo(18, 62); c.lineTo(0, 62); c.closePath(); c.fill(); c.shadowBlur = 0; c.strokeStyle = 'rgba(12,15,19,.8)'; c.lineWidth = 2; c.stroke();
      for (const [p, q] of [[12, 12], [48, 10], [10, 48]]) { c.fillStyle = '#1d2228'; c.beginPath(); c.arc(p, q, 5, 0, 7); c.fill(); c.fillStyle = '#d5dbe2'; c.beginPath(); c.arc(p - 1, q - 1.2, 2.6, 0, 7); c.fill(); } c.restore();
    }
    c.shadowBlur = 0; const shade = c.createLinearGradient(0, 0, SIZE, SIZE); shade.addColorStop(0, 'rgba(255,236,200,.13)'); shade.addColorStop(0.5, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.36)'); c.fillStyle = shade; c.fillRect(0, 0, SIZE, SIZE); c.strokeStyle = 'rgba(10,5,1,.85)'; c.lineWidth = 4; c.strokeRect(2, 2, SIZE - 4, SIZE - 4);
    return cv;
  });
  return art;
}
export function drawCrates(ctx: Ctx, crates: readonly Crate[]) {
  const pics = crateArt(); ctx.save();
  for (const c of crates) { // la sombra en el piso: se achica mientras cae
    const low = Math.min(...crates.filter(o => Math.abs(o.x - c.x) < 0.3).map(o => o.y)); if (c.y > low + 0.01) continue; const k = Math.max(0.25, 1 - c.y / 7); ctx.fillStyle = `rgba(0,0,0,${0.5 * k})`; ctx.beginPath(); ctx.ellipse(c.x, -0.02, 0.66 * k, 0.09 * k, 0, 0, 7); ctx.fill();
  }
  for (const c of crates) { const q = c.shook < 0.16 ? Math.sin(c.shook / 0.16 * Math.PI) * 0.05 : 0; ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1 + q, -(1 - q)); ctx.drawImage(pics[c.look], -CRATE / 2, -CRATE, CRATE, CRATE); ctx.restore(); } // (al apoyarse se aplasta apenas)
  ctx.restore();
}
export interface Pop { x: number; y: number; t: number }
export function drawPops(ctx: Ctx, pops: Pop[]) {
  ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.font = '900 40px system-ui, sans-serif';
  for (const p of pops) { const k = p.t / 0.8; ctx.save(); ctx.translate(p.x, p.y + 0.35 + 0.7 * k); ctx.scale(0.01, -0.01); ctx.globalAlpha = Math.min(1, (1 - k) * 2.5); ctx.strokeStyle = '#1a0d02'; ctx.lineWidth = 9; ctx.strokeText('+1', 0, 0); ctx.fillStyle = '#ffe27a'; ctx.fillText('+1', 0, 0); ctx.restore(); }
  ctx.restore();
}
