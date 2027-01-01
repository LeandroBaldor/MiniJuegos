// Land of Fighters: el dibujo de los proyectiles de los 19 personajes del 1/1/2027: las bolas de energía, el misil de color, las
// pirañas, la luna roja, la cruz dorada y los escupitajos. Las maldiciones (fuego dorado, humo y lava) están en landFightersFx.ts.
// Todo en metros, con la Y para arriba y el origen en el proyectil.
import type { CharacterId } from './landFighters';
import type { Shot } from './landFightersPowers';

type Ctx = CanvasRenderingContext2D;
type Puff = (ctx: Ctx, color: string, x: number, y: number, r: number, a: number) => void;
const TAU = Math.PI * 2;
// El color de cada misil: [llama, brillo, casco].
export const ROCKET: Partial<Record<CharacterId, [string, string, string]>> = { armor: ['#1f8bff', '#c9efff', '#1668c9'], redman: ['#ff2a1a', '#ffd9cf', '#c01717'], reptile: ['#4fe01a', '#eaffc4', '#3f9a12'] };
export const rocketTint = (s: Shot) => ROCKET[s.who ?? 'armor'] ?? ROCKET.armor!;

const path = (ctx: Ctx, p: number[][], fill: string, line = '', w = 0.008) => { ctx.fillStyle = fill; ctx.beginPath(); p.forEach((q, i) => (q.length > 2 ? ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]) : ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]))); ctx.closePath(); ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = w; ctx.stroke(); } };

function orb(ctx: Ctx, s: Shot, time: number, puff: Puff) {
  const r = 0.17 * Math.min(1, 0.5 + s.t * 5) * (1 + 0.06 * Math.sin(time * 31 + s.i)); ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#1f6bff', 0, 0, r * 3, 0.6); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#a8e6ff'); g.addColorStop(0.72, '#2b8cff'); g.addColorStop(1, '#0a2fb8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#d6f4ff'; ctx.lineWidth = 0.011; for (let k = 0; k < 4; k++) { const a0 = time * (k % 2 ? 9 : -7) + k * 1.7; ctx.globalAlpha = 0.85; ctx.beginPath(); for (let j = 0; j <= 5; j++) { const a = a0 + j * 0.34, q = r * (1.05 + 0.28 * Math.abs(Math.sin(j * 12.9 + Math.floor(time * 30) * 3.1 + k))); ctx[j ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } ctx.stroke(); }
}
function rocket(ctx: Ctx, s: Shot, angle: number, time: number, puff: Puff) {
  const [flame, lit, hull] = rocketTint(s); ctx.rotate(angle); ctx.scale(2.1, 2.1);
  path(ctx, [[-0.17, 0.095], [-0.07, 0.04], [-0.07, -0.04], [-0.17, -0.095], [-0.14, 0]], '#14161c'); ctx.fillStyle = '#8c94a2'; ctx.beginPath(); ctx.roundRect(-0.16, -0.046, 0.26, 0.092, 0.014); ctx.fill();
  ctx.fillStyle = '#e6ebf2'; ctx.fillRect(-0.15, 0.01, 0.24, 0.02); ctx.fillStyle = '#4c525e'; ctx.fillRect(-0.16, -0.046, 0.26, 0.024); ctx.fillStyle = hull; ctx.fillRect(-0.045, -0.046, 0.05, 0.092); ctx.fillRect(-0.13, -0.046, 0.022, 0.092); ctx.fillStyle = lit; ctx.fillRect(-0.045, 0.012, 0.05, 0.016);
  path(ctx, [[0.1, 0.046], [0.19, 0.032, 0.215, 0], [0.19, -0.032, 0.1, -0.046]], hull, '#0c0e13', 0.005); ctx.fillStyle = lit; ctx.beginPath(); ctx.ellipse(0.135, 0.02, 0.032, 0.007, -0.25, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; const j = 0.8 + 0.35 * Math.sin(time * 90); puff(ctx, flame, -0.3, 0, 0.24 * j, 0.95); puff(ctx, flame, 0.02, 0, 0.22, 0.28); puff(ctx, lit, -0.21, 0, 0.095 * j, 1);
}
function fish(ctx: Ctx, s: Shot, time: number) { // de perfil, nadando: la cola y el mordisco
  const face = s.vx < 0 ? -1 : 1, t = time * 21 + s.i * 1.7, wag = Math.sin(t), bite = 0.14 + 0.2 * Math.max(0, Math.sin(t * 0.72)); ctx.translate(Math.sin(time * 6 + s.i * 2) * 0.03, Math.sin(time * 9 + s.i * 2.1) * 0.06);
  ctx.scale(face * 1.3, 1.3); ctx.rotate(Math.atan2(s.vy, Math.abs(s.vx)) * 0.8 + wag * 0.05);
  path(ctx, [[-0.13, 0], [-0.27, 0.11 + wag * 0.03], [-0.23, 0.01 + wag * 0.03], [-0.28, -0.1 + wag * 0.03]], '#e2401b', '#4a0d06', 0.007); // la cola
  path(ctx, [[-0.06, 0.07], [-0.11, 0.17], [0, 0.155, 0.06, 0.085]], '#f4511e', '#4a0d06', 0.007); path(ctx, [[-0.04, -0.07], [-0.1, -0.15], [0.03, -0.08]], '#e2401b', '#4a0d06', 0.007); // las aletas
  ctx.save(); ctx.translate(0.05, -0.025); ctx.rotate(-bite); path(ctx, [[-0.03, 0], [0.13, 0.005], [0.12, -0.055, 0, -0.07], [-0.06, -0.05]], '#8d8580', '#171412', 0.008); for (let i = 0; i < 4; i++) path(ctx, [[0.03 + i * 0.027, 0.002], [0.043 + i * 0.027, 0.036], [0.054 + i * 0.027, 0.003]], '#fff4d6'); ctx.restore(); // la mandíbula
  path(ctx, [[-0.16, 0.005], [-0.09, 0.1, 0.03, 0.095], [0.13, 0.085, 0.175, 0.005], [0.1, -0.012, 0.05, -0.02], [0.02, -0.085, -0.05, -0.08], [-0.12, -0.055, -0.16, 0.005]], '#2c3036', '#0b0c0e', 0.008);
  path(ctx, [[-0.12, -0.02], [-0.04, 0.01, 0.05, -0.02], [0.02, -0.08, -0.05, -0.075], [-0.1, -0.05, -0.12, -0.02]], '#a79d93'); path(ctx, [[0.02, 0.05], [-0.01, 0, 0.03, -0.03], [0.05, 0, 0.045, 0.05]], '#b3200f');
  for (let i = 0; i < 4; i++) path(ctx, [[0.064 + i * 0.027, -0.01], [0.077 + i * 0.026, -0.046], [0.09 + i * 0.025, -0.004]], '#fff4d6');
  ctx.fillStyle = '#ff2a12'; ctx.beginPath(); ctx.arc(0.085, 0.045, 0.019, 0, TAU); ctx.fill(); ctx.fillStyle = '#140302'; ctx.beginPath(); ctx.arc(0.089, 0.045, 0.008, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0b0c0e'; ctx.lineWidth = 0.013; ctx.beginPath(); ctx.moveTo(0.05, 0.078); ctx.lineTo(0.115, 0.058); ctx.stroke();
  ctx.strokeStyle = '#59616b'; ctx.lineWidth = 0.005; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-0.1 + i * 0.045, 0.03, 0.024, -1.1, 1.1); ctx.stroke(); }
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
  if (s.kind === 'rocket') { trail(rocketTint(s)[0], 0.16, 0.5); return go(() => rocket(ctx, s, angle, time, puff)); }
  if (s.kind === 'fish') return go(() => fish(ctx, s, time));
  if (s.kind === 'moon') return go(() => moon(ctx, s, time, puff));
  if (s.kind === 'cross') return go(() => cross(ctx, s, time, puff));
  if (s.kind === 'spit') { trail('#5cff2a', 0.09, 0.55); return go(() => spit(ctx, s, angle, time, puff)); }
  return false;
}
