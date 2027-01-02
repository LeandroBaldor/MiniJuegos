// Land of Fighters: el dibujo de los proyectiles de los 19 personajes del 1/1/2027: las bolas de energía, el misil de color, las
// pirañas, la luna roja, la cruz dorada y los escupitajos. Las maldiciones (fuego dorado, humo y lava) están en landFightersFx.ts.
// Todo en metros, con la Y para arriba y el origen en el proyectil.
import type { CharacterId } from './landFighters';
import type { Shot } from './landFightersPowers';
import rocketUrl from './assets/fighters/misiles-cyber.webp';
import fishUrl from './assets/fighters/pez.webp';

type Ctx = CanvasRenderingContext2D;
type Puff = (ctx: Ctx, color: string, x: number, y: number, r: number, a: number) => void;
const TAU = Math.PI * 2;
// El color del humo brillante que deja cada misil: [llama, brillo].
export const ROCKET: Partial<Record<CharacterId, [string, string]>> = { armor: ['#1f8bff', '#c9efff'], redman: ['#ff2a1a', '#ffd9cf'], reptile: ['#4fe01a', '#eaffc4'] };
export const rocketTint = (s: Shot) => ROCKET[s.who ?? 'armor'] ?? ROCKET.armor!;

const path = (ctx: Ctx, p: number[][], fill: string, line = '', w = 0.008) => { ctx.fillStyle = fill; ctx.beginPath(); p.forEach((q, i) => (q.length > 2 ? ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]) : ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]))); ctx.closePath(); ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = w; ctx.stroke(); } };

function orb(ctx: Ctx, s: Shot, time: number, puff: Puff) {
  const r = 0.17 * Math.min(1, 0.5 + s.t * 5) * (1 + 0.06 * Math.sin(time * 31 + s.i)); ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#1f6bff', 0, 0, r * 3, 0.6); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#a8e6ff'); g.addColorStop(0.72, '#2b8cff'); g.addColorStop(1, '#0a2fb8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#d6f4ff'; ctx.lineWidth = 0.011; for (let k = 0; k < 4; k++) { const a0 = time * (k % 2 ? 9 : -7) + k * 1.7; ctx.globalAlpha = 0.85; ctx.beginPath(); for (let j = 0; j <= 5; j++) { const a = a0 + j * 0.34, q = r * (1.05 + 0.28 * Math.abs(Math.sin(j * 12.9 + Math.floor(time * 30) * 3.1 + k))); ctx[j ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } ctx.stroke(); }
}
// Los dibujos del usuario (2/1/2027): los tres misiles, uno por renglón, y la piraña.
let rocketArt: HTMLImageElement | null = null, fishArt: HTMLImageElement | null = null;
export function loadFreshArt() { if (rocketArt) return; rocketArt = new Image(); rocketArt.src = rocketUrl; fishArt = new Image(); fishArt.src = fishUrl; }
const ready = (i: HTMLImageElement | null): i is HTMLImageElement => !!i?.complete && i.naturalWidth > 0;
export const ROCKET_LONG = 0.62; // metros, con la llama
const ROW: Partial<Record<CharacterId, number>> = { armor: 0, redman: 1, reptile: 2 };
function rocket(ctx: Ctx, s: Shot, angle: number, time: number, puff: Puff) {
  const [flame] = rocketTint(s), L = ROCKET_LONG, k = L / 360, top = (ROW[s.who ?? 'armor'] ?? 0) * 62, j = 0.85 + 0.3 * Math.abs(Math.sin(time * 47 + Math.sin(time * 90))); ctx.rotate(angle); ctx.scale(1, s.vx < 0 ? 1 : -1); // (la Y va para arriba; hacia la izquierda ya quedó dado vuelta)
  ctx.globalCompositeOperation = 'lighter'; puff(ctx, flame, -L * 0.34, 0, L * 0.3 * j, 0.7); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; if (!ready(rocketArt)) return;
  ctx.drawImage(rocketArt, 0, top, 74, 62, (74 - 180) * k - 74 * k * j, -31 * k, 74 * k * j, 62 * k); // la llama, que tiembla
  ctx.drawImage(rocketArt, 73, top, 287, 62, (73 - 180) * k, -31 * k, 287 * k, 62 * k);
}
function fish(ctx: Ctx, s: Shot, time: number) { // de perfil, nadando: el cuerpo ondula cada vez más hacia la cola
  if (!ready(fishArt)) return; const t = time * 21 + s.i * 1.7, L = 0.46, H = L * 117 / 240, N = 12, w = 240 / N; ctx.translate(Math.sin(time * 6 + s.i * 2) * 0.03, Math.sin(time * 9 + s.i * 2.1) * 0.06);
  ctx.scale(s.vx < 0 ? -1 : 1, 1); ctx.rotate(Math.atan2(s.vy, Math.abs(s.vx)) * 0.8 + Math.sin(t) * 0.05); ctx.scale(1, -1);
  for (let i = 0; i < N; i++) { const u = 1 - i / (N - 1), over = i < N - 1 ? 1 : 0; ctx.drawImage(fishArt, i * w, 0, w + over, 117, -L / 2 + i * L / N, -H / 2 + Math.sin(t + u * 2.6) * 0.035 * u * u, (w + over) * L / 240, H); }
}
const CRATERS = [[-0.14, 0.1, 0.085], [0.12, 0.16, 0.055], [0.06, -0.08, 0.1], [-0.17, -0.13, 0.06], [0.2, -0.02, 0.045], [-0.02, 0.24, 0.04], [0.14, -0.23, 0.05], [-0.04, -0.25, 0.035], [-0.27, 0.02, 0.035]];
function moon(ctx: Ctx, s: Shot, time: number, puff: Puff) {
  const k = Math.min(1, 0.35 + s.t * 3), R = 0.42 * k; ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ff1a0c', 0, 0, R * 2.7, 0.5 + 0.06 * Math.sin(time * 13)); puff(ctx, '#ff5a3a', 0, 0, R * 1.6, 0.45); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(-R * 0.35, R * 0.35, R * 0.1, 0, 0, R); g.addColorStop(0, '#ffb29a'); g.addColorStop(0.4, '#e8321f'); g.addColorStop(0.8, '#9c0f0c'); g.addColorStop(1, '#5a0507'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.save(); ctx.clip(); ctx.rotate(-time * 1.6 * s.dir); ctx.scale(k, k); for (const [x, y, r] of CRATERS) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#6b0809'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ff8a6e'; ctx.lineWidth = 0.011; ctx.beginPath(); ctx.arc(x, y, r, 3.5, 5.9); ctx.stroke(); } ctx.restore();
  ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ff9c84'; ctx.lineWidth = 0.014; ctx.beginPath(); ctx.arc(0, 0, R * 0.985, 0, TAU); ctx.stroke();
}
function cross(ctx: Ctx, s: Shot, time: number, puff: Puff) {
  const k = Math.min(1, 0.35 + s.t * 3.2), glow = 0.9 + 0.1 * Math.sin(time * 17); ctx.scale(k * s.dir, k); ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ffb400', 0, 0, 1.25 * glow, 0.5); puff(ctx, '#fff0b0', 0, 0.08, 0.55 * glow, 0.6);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + time * 0.9, l = (i % 2 ? 0.95 : 0.7) * glow; ctx.globalAlpha = 0.22; ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.moveTo(0, 0.08); ctx.lineTo(Math.cos(a - 0.05) * l, 0.08 + Math.sin(a - 0.05) * l); ctx.lineTo(Math.cos(a + 0.05) * l, 0.08 + Math.sin(a + 0.05) * l); ctx.closePath(); ctx.fill(); } // (los rayos de luz)
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; const arm = (w: number): number[][] => { const a = 0.055 + w, f = 0.09 + w, e = 0.03 + w * 0.6, c = 0.13; return [[-a, c + a], [-0.25, c + a], [-0.3 - e, c + f], [-0.33 - e, c], [-0.3 - e, c - f], [-0.25, c - a], [-a, c - a], [-a, -0.4], [-f, -0.46 - e], [0, -0.5 - e], [f, -0.46 - e], [a, -0.4], [a, c - a], [0.25, c - a], [0.3 + e, c - f], [0.33 + e, c], [0.3 + e, c + f], [0.25, c + a], [a, c + a], [a, 0.38], [f, 0.43 + e], [0, 0.47 + e], [-f, 0.43 + e], [-a, 0.38]]; };
  path(ctx, arm(0.018), '#7a4a00'); const g = ctx.createLinearGradient(-0.3, 0.5, 0.3, -0.5); g.addColorStop(0, '#fff6c8'); g.addColorStop(0.35, '#ffd23e'); g.addColorStop(0.7, '#e09a06'); g.addColorStop(1, '#ffe07a'); ctx.fillStyle = g; ctx.beginPath(); arm(0).forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fffbe2'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(0, 0.4); ctx.lineTo(0, -0.42); ctx.moveTo(-0.27, 0.13); ctx.lineTo(0.27, 0.13); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0.13, 0.05, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c98a00'; ctx.lineWidth = 0.01; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ffffff', 0, 0.13, 0.2 * glow, 0.9);
}
function spit(ctx: Ctx, s: Shot, angle: number, time: number, puff: Puff) {
  ctx.rotate(angle); const r = 0.06 + (s.i % 3) * 0.012, w = 1 + 0.15 * Math.sin(time * 27 + s.i * 3); ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#39ff14', 0, 0, r * 3.4, 0.5); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  for (const [q, c] of [[1.2, '#14610a'], [1, '#3fd818'], [0.72, '#a6ff5a']] as const) path(ctx, [[r * 1.3 * q, 0], [r * 1.1 * q, r * q / w, 0, r * 0.95 * q], [-r * 1.6 * q, r * 0.7 * q, -r * 3.6 * q * w, 0], [-r * 1.6 * q, -r * 0.7 * q, 0, -r * 0.95 * q], [r * 1.1 * q, -r * q / w, r * 1.3 * q, 0]], c);
  ctx.fillStyle = '#f6ffe6'; ctx.beginPath(); ctx.ellipse(r * 0.4, r * 0.35, r * 0.34, r * 0.16, 0.3, 0, TAU); ctx.fill();
}
// Dibuja uno de los nuevos; devuelve si era de estos. `ctx` ya viene guardado.
export function drawFreshShot(ctx: Ctx, s: Shot, x: number, y: number, angle: number, time: number, puff: Puff, trail: (color: string, w: number, alpha: number) => void): boolean {
  const go = (draw: () => void) => { ctx.globalAlpha = 1; ctx.translate(x, y); draw(); return true; };
  if (s.kind === 'orb') { trail('#4aa8ff', 0.24, 0.5); return go(() => orb(ctx, s, time, puff)); }
  if (s.kind === 'rocket') { trail(rocketTint(s)[0], 0.09, 0.45); return go(() => rocket(ctx, s, angle, time, puff)); }
  if (s.kind === 'fish') return go(() => fish(ctx, s, time));
  if (s.kind === 'moon') return go(() => moon(ctx, s, time, puff));
  if (s.kind === 'cross') return go(() => cross(ctx, s, time, puff));
  if (s.kind === 'spit') { trail('#5cff2a', 0.09, 0.55); return go(() => spit(ctx, s, angle, time, puff)); }
  return false;
}
