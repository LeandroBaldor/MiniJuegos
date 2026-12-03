// Cómo se ve Kombat Futbol: de costado, como Head Ball 2. Atrás el fondo pintado del estadio (el mismo de Kombat
// Voley); adelante la cancha de fútbol con un poco de perspectiva (franjas de césped del color del estadio, líneas
// blancas, círculo central, áreas y tierra gastada frente a los arcos), un arco a cada lado con sus redes, los dos
// luchadores (flotando como astronautas cuando saltan) y la pelota de Kombat Penales.
import { type StageId } from './kombat';
import { BAR_T, BR, FIELD, GOAL_D, GOAL_H, P_SCALE, SPIN_T, hOf, type FMatch, type FPlayer } from './kombatFutbol';
import { SIZE } from './kombat';
import { LOCAL, drawFlying, drawGore } from './kombatBasketArt';
import { drawPenDeath } from './kombatPenDeathsArt';
import { drawPenProfileSkeleton, drawPenScreenBlood } from './kombatPenGoreArt';
import { drawPenUfo } from './kombatPenUfo';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { drawFighterLit, drawFighterShape } from './kombatFighters';
import { drawBall } from './kombatPenaltiesArt';
import { alpha, darken, lighten } from './gravityMonsters';
import { gradeScenery, paintBackdrop, paintScenery } from './kombatScenery';

const TAU = Math.PI * 2;
export interface FView { w: number; h: number; s: number; cx: number; gy: number; far: number; near: number }
// La cámara fija: entra toda la cancha. gy = la línea donde pisan los luchadores (el medio de la cancha a lo
// ancho); far / near = cuánto sube la línea de atrás y cuánto baja la de adelante.
export function futbolView(w: number, h: number): FView {
  const s = Math.min(w / (FIELD + 1.2), h / 9.4);
  const near = Math.min(0.85 * s, h * 0.1), gy = h - near - Math.max(4, s * 0.25);
  return { w, h, s, cx: w / 2, gy, far: 1.25 * s, near };
}
// Un punto de la cancha: x a lo largo, y para arriba, z a lo ancho (−1 la línea de atrás, 0 donde juegan, +1 adelante).
const P = (v: FView, x: number, y: number, z = 0): [number, number] => {
  const k = 1 + z * 0.035, yz = v.gy + (z > 0 ? z * v.near : z * v.far);
  return [v.cx + (x - FIELD / 2) * v.s * k, yz - y * v.s * k];
};
export const toScreen = (v: FView, x: number, y: number) => P(v, x, y, 0);

// ---------------------------------------------------------------- El fondo (en su propia capa, con la cancha)
const bgCache = new Map<string, HTMLCanvasElement | null>();
export function drawFutbolBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  const v = futbolView(w, h), key = `${stage}:${w}x${h}`;
  let c = bgCache.get(key);
  if (!c && typeof document !== 'undefined') {
    c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h);
    const g = c.getContext('2d');
    let ready = true;
    if (g && !paintBackdrop(g, stage, w, h, v.gy - v.far * 0.9)) {
      try { paintScenery(g, stage, w, h, v.gy - v.far, v.s); gradeScenery(c, stage); } catch { g.fillStyle = THEMES[stage].sky[1]; g.fillRect(0, 0, w, h); }
      ready = false; // (mientras carga la imagen, no se guarda: se vuelve a pintar)
    }
    if (g) { drawPitch(g, v, stage); for (const left of [true, false]) drawGoal(g, v, left, 'back', -9); }
    if (ready) { if (bgCache.size > 8) bgCache.clear(); bgCache.set(key, c); }
    else { ctx.clearRect(0, 0, w, h); ctx.drawImage(c, 0, 0); return; }
  }
  ctx.clearRect(0, 0, w, h);
  if (c) ctx.drawImage(c, 0, 0);
}

// ---------------------------------------------------------------- La cancha
function poly(ctx: CanvasRenderingContext2D, pts: [number, number][]) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
// El piso (césped, borde y tierra) va en una capa aparte que se pega semitransparente sobre el fondo, para que se vea
// un poco el piso del estadio a través (pedido del usuario); las líneas y los arcos quedan opacos encima.
export const FLOOR_ALPHA = 0.82;
function drawPitch(out: CanvasRenderingContext2D, v: FView, stage: StageId) {
  const layer = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (layer) { layer.width = Math.max(1, Math.ceil(v.w)); layer.height = Math.max(1, Math.ceil(v.h)); }
  const ctx = layer?.getContext('2d') ?? out;
  const C = PITCH[stage], ga = lighten(C.a, 0.16), gb = lighten(C.b, 0.24);
  const x0 = -0.6, x1 = FIELD + 0.6;
  // el borde de afuera (más oscuro) y el frente de la plataforma con su sombra
  const [ax, ay] = P(v, x0 - 2, 0, -1.08), [bx] = P(v, x1 + 2, 0, -1.08), [, ny] = P(v, 0, 0, 1.08);
  ctx.fillStyle = darken(C.surround, 0.05); ctx.fillRect(Math.min(ax, 0), ay, Math.max(bx, v.w) - Math.min(ax, 0), ny - ay);
  ctx.fillStyle = darken(C.surround, 0.4); ctx.fillRect(0, ny, v.w, Math.max(3, v.s * 0.14));
  const gs = ctx.createLinearGradient(0, ny + v.s * 0.14, 0, ny + v.s * 0.6); gs.addColorStop(0, 'rgba(0,0,0,0.5)'); gs.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gs; ctx.fillRect(0, ny + v.s * 0.14, v.w, v.s * 0.46);
  // el césped en franjas, del color del estadio
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n;
    ctx.fillStyle = i % 2 ? ga : gb; poly(ctx, [P(v, a, 0, -1.04), P(v, b + 0.02, 0, -1.04), P(v, b + 0.02, 0, 1.04), P(v, a, 0, 1.04)]); ctx.fill();
  }
  // luz: más oscuro atrás y un brillo en el medio
  const [, fy] = P(v, 0, 0, -1.04), gl = ctx.createLinearGradient(0, fy, 0, ny);
  gl.addColorStop(0, 'rgba(0,0,0,0.32)'); gl.addColorStop(0.55, 'rgba(255,255,255,0.05)'); gl.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = gl; poly(ctx, [P(v, x0, 0, -1.04), P(v, x1, 0, -1.04), P(v, x1, 0, 1.04), P(v, x0, 0, 1.04)]); ctx.fill();
  // la tierra gastada frente a los arcos y en el medio
  const dirt = alpha(lighten(C.surround, 0.25), 0.55);
  for (const [x, rx, rz] of [[GOAL_D + 0.9, 1.6, 0.75], [FIELD - GOAL_D - 0.9, 1.6, 0.75], [FIELD / 2, 1.1, 0.35]] as const) {
    const [ex, ey] = P(v, x, 0, 0.1), [rxp] = [rx * v.s];
    ctx.fillStyle = dirt; ctx.beginPath(); ctx.ellipse(ex, ey, rxp, rz * (v.far + v.near) / 2, 0, 0, TAU); ctx.fill();
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + x; ctx.beginPath(); ctx.ellipse(ex + Math.cos(a) * rxp * 0.8, ey + Math.sin(a * 1.7) * rz * v.far * 0.5, rxp * 0.3, rz * v.far * 0.22, 0, 0, TAU); ctx.fill(); }
  }
  if (ctx !== out && layer) { out.save(); out.globalAlpha = FLOOR_ALPHA; out.drawImage(layer, 0, 0); out.restore(); }
  pitchLines(out, v);
}
function pitchLines(ctx: CanvasRenderingContext2D, v: FView) {
  // las líneas (blancas)
  ctx.strokeStyle = 'rgba(250,250,250,0.92)'; ctx.lineWidth = Math.max(0.8, v.s * 0.07); ctx.lineJoin = 'round';
  const L = GOAL_D, R = FIELD - GOAL_D, zf = -0.92, zn = 0.92;
  poly(ctx, [P(v, L, 0, zf), P(v, R, 0, zf), P(v, R, 0, zn), P(v, L, 0, zn)]); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...P(v, FIELD / 2, 0, zf)); ctx.lineTo(...P(v, FIELD / 2, 0, zn)); ctx.stroke();
  // el círculo central y el punto
  ctx.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * TAU, [px, py] = P(v, FIELD / 2 + Math.cos(a) * 2.6, 0, Math.sin(a) * 0.62); if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  const [mx, my] = P(v, FIELD / 2, 0, 0); ctx.fillStyle = 'rgba(250,250,250,0.92)'; ctx.beginPath(); ctx.ellipse(mx, my, v.s * 0.1, v.s * 0.05, 0, 0, TAU); ctx.fill();
  // las áreas
  for (const left of [true, false]) {
    const g0 = left ? L : R, g1 = left ? L + 3.4 : R - 3.4, s0 = left ? L : R, s1 = left ? L + 1.3 : R - 1.3;
    ctx.beginPath(); ctx.moveTo(...P(v, g0, 0, -0.62)); ctx.lineTo(...P(v, g1, 0, -0.62)); ctx.lineTo(...P(v, g1, 0, 0.72)); ctx.lineTo(...P(v, g0, 0, 0.72)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...P(v, s0, 0, -0.4)); ctx.lineTo(...P(v, s1, 0, -0.4)); ctx.lineTo(...P(v, s1, 0, 0.5)); ctx.lineTo(...P(v, s0, 0, 0.5)); ctx.stroke();
  }
}

// ---------------------------------------------------------------- Los arcos
// Mirando desde la cancha: la boca (dos palos y el travesaño) en x = GOAL_D, la red que se va para atrás hasta el fondo.
// part 'back': lo que queda detrás de los luchadores (la red de atrás, la del costado de lejos, el techo y el palo de
// lejos); 'front': el costado de adelante, el palo de adelante y el travesaño (encima de la pelota si entra).
const ZF = -0.6, ZN = 0.66;
function goalPts(v: FView, left: boolean, wob: number) {
  const mx = left ? GOAL_D : FIELD - GOAL_D, bx = left ? 0.05 : FIELD - 0.05, tx = left ? 0.4 : FIELD - 0.4, top = GOAL_H, btop = GOAL_H * 0.86, sgn = left ? -1 : 1;
  const w = wob * sgn;
  return {
    mfB: P(v, mx, 0, ZF), mfT: P(v, mx, top, ZF), mnB: P(v, mx, 0, ZN), mnT: P(v, mx, top, ZN),
    bfB: P(v, bx + w, 0, ZF), bfT: P(v, tx + w, btop, ZF), bnB: P(v, bx + w, 0, ZN), bnT: P(v, tx + w, btop, ZN),
  };
}
function net(ctx: CanvasRenderingContext2D, a: [number, number], b: [number, number], c: [number, number], d: [number, number], nu: number, nv: number, k = 1, lw = 1) {
  ctx.fillStyle = `rgba(255,255,255,${0.07 * k})`; poly(ctx, [a, b, c, d]); ctx.fill();
  ctx.strokeStyle = `rgba(245,245,245,${0.5 * k})`; ctx.lineWidth = lw; ctx.beginPath();
  const L = (p: [number, number], q: [number, number], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let i = 0; i <= nu; i++) { const t = i / nu, p = L(a, b, t), q = L(d, c, t); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  for (let j = 0; j <= nv; j++) { const t = j / nv, p = L(a, d, t), q = L(b, c, t); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.stroke();
}
function post(ctx: CanvasRenderingContext2D, v: FView, a: [number, number], b: [number, number], k = 1) {
  const w = Math.max(1.2, BAR_T * v.s * 1.15 * k);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b7280'; ctx.lineWidth = w + 2; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, w * 0.3); ctx.beginPath(); ctx.moveTo(a[0] - w * 0.2, a[1] - w * 0.15); ctx.lineTo(b[0] - w * 0.2, b[1] - w * 0.15); ctx.stroke();
}
function drawGoal(ctx: CanvasRenderingContext2D, v: FView, left: boolean, part: 'back' | 'front', netAge: number) {
  const wob = netAge >= 0 && netAge < 0.7 ? Math.sin(netAge * 28) * (0.7 - netAge) * 0.5 : 0;
  const g = goalPts(v, left, wob), lw = Math.max(0.5, Math.min(1.2, v.s * 0.022));
  if (part === 'back') {
    // sombra del arco en el piso
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; poly(ctx, [g.mfB, g.mnB, g.bnB, g.bfB]); ctx.fill();
    net(ctx, g.bfB, g.bnB, g.bnT, g.bfT, 8, 7, 1, lw); // la de atrás
    net(ctx, g.mfB, g.bfB, g.bfT, g.mfT, 4, 7, 1, lw); // el costado de lejos
    net(ctx, g.mfT, g.bfT, g.bnT, g.mnT, 4, 8, 1, lw); // el techo
    post(ctx, v, g.bfB, g.bfT, 0.6); post(ctx, v, g.bfT, g.bnT, 0.6); post(ctx, v, g.mfT, g.bfT, 0.6); post(ctx, v, g.bfB, g.bnB, 0.6);
    post(ctx, v, g.mfB, g.mfT, 0.9); // el palo de lejos
    return;
  }
  net(ctx, g.mnB, g.bnB, g.bnT, g.mnT, 4, 7, 1.1, lw); // el costado de adelante
  post(ctx, v, g.bnB, g.bnT, 0.65); post(ctx, v, g.mnT, g.bnT, 0.65); post(ctx, v, g.mnB, g.bnB, 0.6);
  post(ctx, v, g.mnB, g.mnT); post(ctx, v, g.mfT, g.mnT); // el palo de adelante y el travesaño
}

// ---------------------------------------------------------------- Todo junto
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
function drawPlayer(ctx: CanvasRenderingContext2D, v: FView, m: FMatch, p: FPlayer, rim: string) {
  const [x, y] = toScreen(v, p.x, p.y), h = hOf(p) * v.s;
  const d = m.finale?.loser === p.team ? m.dm.death : null;
  if (d) { // el que perdió, mientras lo fusila el ovni: la muerte de Kombat Penales en su marco local
    const k = v.s * P_SCALE / LOCAL;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    const body = (c: CanvasRenderingContext2D, headScale = 1, silhouette = false) => { const fx = { ...NOFX, headScale }; if (silhouette) drawFighterShape(c, p, d.clock, fx, 0, 0, LOCAL); else drawFighterLit(c, p, d.clock, fx, 0, 0, LOCAL, rim, true); };
    drawPenDeath(ctx, d, 0, 0, 2.3 * SIZE[p.char] * LOCAL, body, c => drawPenProfileSkeleton(c, p, d.clock, 0, 0, LOCAL));
    ctx.restore(); return;
  }
  ctx.save();
  if (p.spinT > 0) { // el giro de 360° hacia el arco rival, con una estela alrededor del cuerpo
    const k = 1 - p.spinT / SPIN_T, ang = k * Math.PI * 2 * p.facing, cy = y - h / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,${230 - i * 50},${150 - i * 50},${(0.5 - i * 0.14) * (1 - k * 0.5)})`; ctx.lineWidth = Math.max(2, h * (0.09 - i * 0.025));
      ctx.beginPath(); const a0 = ang - Math.PI / 2 - p.facing * (0.4 + i * 0.5); ctx.arc(x, cy, h * (0.55 - i * 0.04), Math.min(a0, ang - Math.PI / 2), Math.max(a0, ang - Math.PI / 2)); ctx.stroke();
    }
    ctx.restore();
    ctx.translate(x, cy); ctx.rotate(ang); ctx.translate(-x, -cy);
  } else if (p.action === 'float') { // flota: el cuerpo se balancea despacio, como en el espacio
    const tilt = Math.sin(p.actionT * 2.2) * 0.12 - p.vy * 0.012 * p.facing;
    ctx.translate(x, y - h / 2); ctx.rotate(tilt * p.facing); ctx.translate(-x, -(y - h / 2));
  }
  drawFighterLit(ctx, p, m.time + p.team * 0.4, NOFX, x, y, v.s * P_SCALE, rim, !p.ground);
  ctx.restore();
}
export function drawFutbol(ctx: CanvasRenderingContext2D, m: FMatch, w: number, h: number, opts: { backdrop?: boolean } = {}) {
  const v = futbolView(w, h), rim = THEMES[m.stage].light, b = m.ball;
  ctx.save();
  const sh = Math.max(m.shake, m.dm.shake);
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh * v.s * 0.4, (Math.random() - 0.5) * sh * v.s * 0.4);
  if (opts.backdrop) drawFutbolBackdrop(ctx, m.stage, w, h);
  // si la red de atrás se mueve (gol o pelotazo), se redibuja encima de la del fondo
  for (const [i, left] of [[0, true], [1, false]] as const) { const age = m.time - m.netHit[i]; if (age >= 0 && age < 0.7) drawGoal(ctx, v, left, 'back', age); }
  // sombras en el piso
  const [bsx, bsy] = toScreen(v, b.x, 0);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.1, 0.42 - b.y * 0.04)})`; ctx.beginPath(); ctx.ellipse(bsx, bsy, BR * v.s * (1.2 - Math.min(0.5, b.y * 0.05)), BR * v.s * 0.32, 0, 0, TAU); ctx.fill();
  for (const p of m.players) {
    if (p.ground) continue; // (el que está parado ya tiene su sombra)
    const [sx, sy] = toScreen(v, p.x, 0); ctx.fillStyle = `rgba(0,0,0,${Math.max(0.1, 0.35 - p.y * 0.06)})`; ctx.beginPath(); ctx.ellipse(sx, sy, v.s * 0.5, v.s * 0.13, 0, 0, TAU); ctx.fill();
  }
  // los luchadores y la pelota (la pelota adelante); al final, la sangre del que perdió va debajo
  const fl = m.finale, lp = fl ? m.players[fl.loser] : null, k = v.s * P_SCALE / LOCAL;
  const local = (draw: () => void) => { if (!lp) return; const [lx, ly] = toScreen(v, lp.x, lp.y); ctx.save(); ctx.translate(lx, ly); ctx.scale(k, k); draw(); ctx.restore(); };
  if (m.dm.death) local(() => drawGore(ctx, m.dm));
  for (const p of m.players) drawPlayer(ctx, v, m, p, rim);
  const [bx, by] = toScreen(v, b.x, b.y);
  drawBall(ctx, bx, by, BR * v.s, b.spin);
  // los arcos de adelante (la pelota que entra queda detrás de la red del costado)
  for (const [i, left] of [[0, true], [1, false]] as const) drawGoal(ctx, v, left, 'front', m.time - m.netHit[i]);
  // el ovni de Kombat Penales con su rayo, y lo que vuela de la explosión
  if (fl && lp) local(() => { if (m.dm.death) drawFlying(ctx, m.dm); drawPenUfo(ctx, fl.t, { x: 0, y: 0, h: 2.3 * SIZE[lp.char] * LOCAL }); });
  // chispas y polvo
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const pt of m.particles) { const k = 1 - pt.life / pt.max, sz = Math.max(1.5, pt.size * v.s), [px, py] = toScreen(v, pt.x, pt.y); ctx.fillStyle = alpha(pt.color, k * 0.55); ctx.beginPath(); ctx.arc(px, py, sz / 2, 0, TAU); ctx.fill(); }
  ctx.restore();
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.5, w / 2, h * 0.55, Math.max(w, h) * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  // la pantalla salpicada (si explotó el de una persona) y el destello de la explosión
  if (m.dm.death) drawPenScreenBlood(ctx, m.dm.screenBlood, w, h);
  if (m.dm.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${m.dm.flash * 0.45})`; ctx.fillRect(0, 0, w, h); }
}
// Miniatura del estadio (para elegirlo): el fondo, la cancha y los arcos.
export function drawFutbolThumb(ctx: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  const v = futbolView(w, h);
  if (!paintBackdrop(ctx, stage, w, h, v.gy - v.far * 0.9)) { ctx.fillStyle = THEMES[stage].sky[1]; ctx.fillRect(0, 0, w, h); }
  drawPitch(ctx, v, stage);
  for (const left of [true, false]) { drawGoal(ctx, v, left, 'back', -9); drawGoal(ctx, v, left, 'front', -9); }
}
