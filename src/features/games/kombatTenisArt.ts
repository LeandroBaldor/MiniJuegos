// Cómo se ve Kombat Tenis: la cancha horizontal (un luchador a la izquierda, el otro a la derecha y la red en el
// medio), vista un poco desde arriba. Atrás el fondo pintado del estadio (los mismos 16) con el
// piso estirado y franjas del color de cada uno, como en Kombat Penales; encima la cancha de tenis, la red, los
// luchadores con sus raquetas grandes, la pelota (la de Kombat Penales, grande) y la barra de fuerza de cada uno.
import { SIZE, type StageId } from './kombat';
import { BR, L, NET_H, NET_X, P_SCALE, W, chargeOf, type TMatch, type TPlayer } from './kombatTenis';
import { LOCAL, drawFlying, drawGore } from './kombatBasketArt';
import { drawPenDeath } from './kombatPenDeathsArt';
import { drawPenProfileSkeleton, drawPenScreenBlood } from './kombatPenGoreArt';
import { drawPenUfo } from './kombatPenUfo';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { LOOKS, drawFighterLit, drawFighterShape } from './kombatFighters';
import tennisBallUrl from './assets/tenis/pelota-tenis.webp';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';

const TAU = Math.PI * 2;
type P2 = [number, number];
// La cancha horizontal (pedido del usuario): x (de fondo a fondo) va derecho hacia la derecha; z (a lo ancho) baja
// hacia la pantalla, apenas inclinado para que se vea la profundidad; la altura, derecho para arriba.
const DX: P2 = [1, 0], DZ: P2 = [0.14, 0.46];
const raw = (x: number, y: number, z: number): P2 => [x * DX[0] + z * DZ[0], x * DX[1] + z * DZ[1] - y];
export interface TView { w: number; h: number; s: number; ox: number; oy: number }
// La cámara fija: entra la cancha con un poco de afuera; arriba queda lugar para el marcador.
export function tenisView(w: number, h: number): TView {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const x of [-1.3, L + 1.3]) for (const z of [-0.8, W + 0.8]) for (const y of [0, 3.2]) { const [a, b] = raw(x, y, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  const top = h * 0.13, avail = h * 0.85, s = Math.min(w / (x1 - x0), avail / (y1 - y0));
  return { w, h, s, ox: (w - (x1 - x0) * s) / 2 - x0 * s, oy: top + (avail - (y1 - y0) * s) / 2 - y0 * s };
}
export const P = (v: TView, x: number, y: number, z: number): P2 => { const [a, b] = raw(x, y, z); return [v.ox + a * v.s, v.oy + b * v.s]; };

// ---------------------------------------------------------------- El fondo y la cancha (en su propia capa)
function path(ctx: CanvasRenderingContext2D, pts: P2[], closed = true) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (closed) ctx.closePath(); }
const quad = (v: TView, x0: number, x1: number, z0: number, z1: number): P2[] => [P(v, x0, 0, z0), P(v, x1, 0, z0), P(v, x1, 0, z1), P(v, x0, 0, z1)];
function horizonOf(v: TView) { return Math.max(0, P(v, L + 6, 0, -4)[1]); }
function drawGround(ctx: CanvasRenderingContext2D, stage: StageId, v: TView) {
  const C = PITCH[stage], im = backdropImage(stage), fy = backdropFloor(stage), hz = horizonOf(v), w = v.w, h = v.h;
  ctx.save(); ctx.beginPath(); ctx.rect(0, hz, w, h - hz); ctx.clip();
  ctx.fillStyle = C.surround; ctx.fillRect(0, hz, w, h - hz);
  // el piso del mismo fondo pintado, estirado (como en Kombat Penales)
  if (im) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, hz, w, h - hz); }
  // franjas paralelas a la red, transparentes
  ctx.globalAlpha = 0.38;
  const sb = lighten(C.b, 0.1);
  for (let i = -12; i < 14; i++) { ctx.fillStyle = i % 2 ? C.a : sb; path(ctx, quad(v, i * 1.4, (i + 1) * 1.4, -40, 40)); ctx.fill(); }
  ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(0, hz, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(0.35, 'rgba(0,0,0,0.06)'); g.addColorStop(0.7, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g; ctx.fillRect(0, hz, w, h - hz);
  ctx.restore();
}
// La cancha de tenis: el piso del color del estadio, las líneas (dobles, singles, saque) y la sombra de la red.
const ALLEY = 0.85, SERVICE = 3.8;
function drawCourt(ctx: CanvasRenderingContext2D, stage: StageId, v: TView) {
  const C = PITCH[stage];
  // el piso un poco más allá de las líneas y la cancha en dos tonos
  ctx.fillStyle = alpha(lighten(C.surround, 0.12), 0.25); path(ctx, quad(v, -1.7, L + 1.7, -1.0, W + 1.0)); ctx.fill();
  ctx.fillStyle = alpha(lighten(C.a, 0.2), 0.42); path(ctx, quad(v, 0, L, 0, W)); ctx.fill(); // (bien transparente: se ve el piso del estadio)
  ctx.fillStyle = alpha(lighten(C.b, 0.3), 0.22); path(ctx, quad(v, NET_X - SERVICE, NET_X + SERVICE, ALLEY, W - ALLEY)); ctx.fill();
  const lw = Math.max(1.2, v.s * 0.07);
  ctx.strokeStyle = 'rgba(250,250,250,0.94)'; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  path(ctx, quad(v, 0, L, 0, W)); ctx.stroke(); // los dobles
  for (const z of [ALLEY, W - ALLEY]) { path(ctx, [P(v, 0, 0, z), P(v, L, 0, z)], false); ctx.stroke(); } // los singles
  for (const x of [NET_X - SERVICE, NET_X + SERVICE]) { path(ctx, [P(v, x, 0, ALLEY), P(v, x, 0, W - ALLEY)], false); ctx.stroke(); } // las de saque
  path(ctx, [P(v, NET_X - SERVICE, 0, W / 2), P(v, NET_X + SERVICE, 0, W / 2)], false); ctx.stroke(); // la del medio
  for (const x of [0, L]) { const d = x === 0 ? 0.3 : -0.3; path(ctx, [P(v, x, 0, W / 2), P(v, x + d, 0, W / 2)], false); ctx.stroke(); } // las marcas del medio en el fondo
  // un brillo del color del estadio en las líneas
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(C.glow, 0.1); ctx.lineWidth = lw * 3; path(ctx, quad(v, 0, L, 0, W)); ctx.stroke(); ctx.restore();
  // la sombra de la red en el piso
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; path(ctx, [P(v, NET_X, 0, -0.45), P(v, NET_X - 0.55, 0, -0.45), P(v, NET_X - 0.55, 0, W + 0.45), P(v, NET_X, 0, W + 0.45)]); ctx.fill();
}
const bgCache = new Map<string, HTMLCanvasElement>();
export function drawTenisBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  const key = `${stage}:${w}x${h}`;
  let c = bgCache.get(key);
  if (!c && typeof document !== 'undefined') {
    const cc = document.createElement('canvas'); cc.width = Math.max(1, w); cc.height = Math.max(1, h);
    const g = cc.getContext('2d'); if (!g) return;
    paintTenisScene(g, stage, w, h);
    if (backdropImage(stage)) { if (bgCache.size > 6) bgCache.clear(); bgCache.set(key, cc); }
    c = cc;
  }
  ctx.clearRect(0, 0, w, h);
  if (c) ctx.drawImage(c, 0, 0);
}
function paintTenisScene(g: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  const im = backdropImage(stage), v = tenisView(w, h);
  // el fondo pintado completo, sin agrandarlo de más (como en Kombat Penales)
  if (im) { const kk = Math.max(w / im.naturalWidth, h / im.naturalHeight); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, (w - im.naturalWidth * kk) / 2, (h - im.naturalHeight * kk) / 2, im.naturalWidth * kk, im.naturalHeight * kk); }
  else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, THEMES[stage].sky[0]); gr.addColorStop(1, THEMES[stage].sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  if (typeof document === 'undefined') return;
  // el piso en otra capa, que se funde con el fondo arriba
  const fc = document.createElement('canvas'); fc.width = Math.max(1, w); fc.height = Math.max(1, h);
  const f = fc.getContext('2d');
  if (f) {
    drawGround(f, stage, v);
    const y0 = horizonOf(v), y1 = y0 + h * 0.2;
    const m = f.createLinearGradient(0, y0, 0, y1); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    f.globalCompositeOperation = 'destination-in'; f.fillStyle = m; f.fillRect(0, 0, w, h);
    g.globalAlpha = 0.94; g.drawImage(fc, 0, 0); g.globalAlpha = 1;
  }
  drawCourt(g, stage, v);
}
// Miniatura del estadio (para elegirlo).
export function drawTenisThumb(ctx: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  paintTenisScene(ctx, stage, w, h);
  drawNet(ctx, tenisView(w, h), -9, W / 2);
}

// ---------------------------------------------------------------- La red
// Los dos postes, la red de malla y la faja blanca de arriba; si la pelota pegó, se sacude cerca de donde pegó.
function drawNet(ctx: CanvasRenderingContext2D, v: TView, age: number, hitZ: number) {
  const z0 = -0.45, z1 = W + 0.45, n = 28, wob = (z: number) => age >= 0 && age < 0.8 ? Math.sin(age * 30) * (0.8 - age) * 0.35 * Math.exp(-((z - hitZ) ** 2) / 3) : 0;
  const top = (z: number) => P(v, NET_X + wob(z), NET_H - Math.abs(z - W / 2) * 0.012 + 0.04, z), bot = (z: number) => P(v, NET_X + wob(z) * 0.4, 0, z);
  const lw = Math.max(0.5, v.s * 0.012);
  // la malla
  ctx.fillStyle = 'rgba(10,10,14,0.28)'; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const [x, y] = top(z0 + (z1 - z0) * i / n); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  for (let i = n; i >= 0; i--) { const [x, y] = bot(z0 + (z1 - z0) * i / n); ctx.lineTo(x, y); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(230,230,235,0.42)'; ctx.lineWidth = lw; ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) { const z = z0 + (z1 - z0) * i / (n * 2), a = top(z), b = bot(z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  for (let j = 1; j < 7; j++) { const k = j / 7; ctx.moveTo(...lerp(top(z0), bot(z0), k)); for (let i = 1; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; ctx.lineTo(...lerp(top(z), bot(z), k)); } }
  ctx.stroke();
  // la faja blanca de arriba
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(2, v.s * 0.075); ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const [x, y] = top(z0 + (z1 - z0) * i / n); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.stroke();
  // los postes
  for (const z of [z0, z1]) {
    const a = P(v, NET_X, 0, z), b = P(v, NET_X, NET_H + 0.1, z);
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = Math.max(3, v.s * 0.11); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = Math.max(1.5, v.s * 0.05); ctx.beginPath(); ctx.moveTo(a[0] - 1, a[1]); ctx.lineTo(b[0] - 1, b[1]); ctx.stroke();
  }
}
const lerp = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// ---------------------------------------------------------------- Los luchadores
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
const racketColor = (p: TPlayer) => { const L0 = LOOKS[p.char]; return L0.trim === '#17140c' ? '#e0a812' : L0.trim; };
function drawPlayer(ctx: CanvasRenderingContext2D, v: TView, m: TMatch, p: TPlayer, rim: string) {
  const [x, y] = P(v, p.x, 0, p.z), sc = v.s * P_SCALE, h = 2.3 * SIZE[p.char] * sc;
  const d = m.finale?.loser === p.team ? m.dm.death : null;
  if (d) { // el que perdió, mientras lo fusila el ovni: la muerte de Kombat Penales en su marco local
    const k = sc / LOCAL;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    const body = (c: CanvasRenderingContext2D, headScale = 1, silhouette = false) => { const fx = { ...NOFX, headScale }; if (silhouette) drawFighterShape(c, p, d.clock, fx, 0, 0, LOCAL); else drawFighterLit(c, p, d.clock, fx, 0, 0, LOCAL, rim, true); };
    drawPenDeath(ctx, d, 0, 0, 2.3 * SIZE[p.char] * LOCAL, body, c => drawPenProfileSkeleton(c, p, d.clock, 0, 0, LOCAL));
    ctx.restore(); return;
  }
  // el golpe: una estela del color de la raqueta
  if (p.action === 'swing' && p.actionT < 0.8) {
    const k = p.actionT, cy = y - h * 0.5, f = p.facing, a0 = Math.PI / 2 + f * (Math.PI * 0.95), a1 = a0 - f * Math.PI * 1.25 * Math.min(1, k * 1.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = alpha(i === 2 ? '#ffffff' : racketColor(p), (0.42 - i * 0.1) * (1 - k)); ctx.lineWidth = Math.max(2, h * (0.12 - i * 0.035));
      ctx.beginPath(); ctx.arc(x, cy, h * (0.62 - i * 0.03), Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
    }
    ctx.restore();
  }
  drawFighterLit(ctx, p, m.time + p.team * 0.4, { ...NOFX, racket: racketColor(p) }, x, y, sc, rim);
}
// La barra de fuerza arriba de la cabeza: se llena de verde (lenta) a rojo (fuerte) y vuelve a empezar.
export const chargeColor = (k: number) => `hsl(${Math.round(120 * (1 - Math.min(1, Math.max(0, k))))}, 92%, ${48 + k * 6}%)`;
function drawCharge(ctx: CanvasRenderingContext2D, v: TView, p: TPlayer, big: boolean) {
  if (!p.charging) return;
  const k = p.level === null ? chargeOf(p.holdT) : p.charge, [x, y] = P(v, p.x, 0, p.z), h = 2.3 * SIZE[p.char] * v.s * P_SCALE;
  const bw = Math.max(46, v.s * (big ? 1.7 : 1.3)), bh = Math.max(7, v.s * (big ? 0.2 : 0.15)), bx = x - bw / 2, by = y - h - bh * 3.2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.beginPath(); ctx.roundRect(bx - 3, by - 3, bw + 6, bh + 6, bh * 0.6); ctx.fill();
  const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, 'rgba(34,197,94,0.25)'); gr.addColorStop(0.5, 'rgba(250,204,21,0.25)'); gr.addColorStop(1, 'rgba(239,68,68,0.25)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, bh * 0.5); ctx.fill();
  ctx.fillStyle = chargeColor(k); ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * k), bh, bh * 0.5); ctx.fill();
  if (k > 0.85) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,80,60,${0.25 + 0.2 * Math.sin(performance.now() / 40)})`; ctx.beginPath(); ctx.roundRect(bx - 4, by - 4, bw + 8, bh + 8, bh); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- La pelota
// La pelota de tenis (la foto que pasó el usuario, recortada en círculo), girando según la velocidad.
let ballImg: HTMLImageElement | null = null;
export function preloadTenisArt() { if (!ballImg && typeof Image !== 'undefined') { ballImg = new Image(); ballImg.decoding = 'async'; ballImg.src = tennisBallUrl; } }
function drawTennisBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number) {
  preloadTenisArt();
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  if (ballImg && ballImg.complete && ballImg.naturalWidth > 0) ctx.drawImage(ballImg, -r, -r, r * 2, r * 2);
  else { ctx.fillStyle = '#d9f02b'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f5f5f4'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(-r * 0.9, 0, r * 0.75, -1, 1); ctx.stroke(); }
  ctx.rotate(-spin); const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawBallShadow(ctx: CanvasRenderingContext2D, v: TView, m: TMatch) {
  const b = m.ball, [sx, sy] = P(v, b.x, 0, b.z), k = Math.max(0.35, 1 - b.y * 0.08);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.45 - b.y * 0.05)})`; ctx.beginPath(); ctx.ellipse(sx, sy, BR * v.s * 1.15 * k, BR * v.s * 0.42 * k, -0.3, 0, TAU); ctx.fill();
}
function drawTheBall(ctx: CanvasRenderingContext2D, v: TView, m: TMatch) {
  const b = m.ball, r = BR * v.s, sp = Math.hypot(b.vx, b.vz);
  // la estela: la rápida deja fuego (cuanto más fuerte, más largo y más rojo); la lenta, nada
  if (b.trail.length > 1 && sp > 11) {
    const hot = Math.min(1, (sp - 11) / 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 1; i < b.trail.length; i++) {
      const a = P(v, b.trail[i - 1].x, b.trail[i - 1].y, b.trail[i - 1].z), c = P(v, b.trail[i].x, b.trail[i].y, b.trail[i].z), k = i / b.trail.length;
      for (const [col, wk] of [[`rgba(239,68,68,${0.35 * k * hot})`, 1.7], [`rgba(251,146,60,${0.5 * k})`, 1.1], [`rgba(254,240,138,${0.6 * k * hot})`, 0.5]] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = r * wk * k; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...c); ctx.stroke();
      }
    }
    const [bx, by] = P(v, b.x, b.y, b.z), gl = ctx.createRadialGradient(bx, by, r * 0.5, bx, by, r * (1.8 + hot));
    gl.addColorStop(0, `rgba(255,170,60,${0.45 * hot})`); gl.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(bx, by, r * (1.8 + hot), 0, TAU); ctx.fill();
    ctx.restore();
  }
  const [bx, by] = P(v, b.x, b.y, b.z);
  drawTennisBall(ctx, bx, by, r, b.spin);
}

// ---------------------------------------------------------------- Todo junto
const depth = (x: number, z: number) => x * DX[1] + z * DZ[1]; // (cuanto más chico, más lejos)
export function drawTenis(ctx: CanvasRenderingContext2D, m: TMatch, w: number, h: number, opts: { backdrop?: boolean } = {}) {
  const v = tenisView(w, h), rim = THEMES[m.stage].light, b = m.ball;
  ctx.save();
  const sh = Math.max(m.shake, m.dm.shake);
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh * v.s * 0.4, (Math.random() - 0.5) * sh * v.s * 0.4);
  if (opts.backdrop) drawTenisBackdrop(ctx, m.stage, w, h);
  drawBallShadow(ctx, v, m);
  const fl = m.finale, lp = fl ? m.players[fl.loser] : null, k = v.s * P_SCALE / LOCAL;
  const local = (draw: () => void) => { if (!lp) return; const [lx, ly] = P(v, lp.x, 0, lp.z); ctx.save(); ctx.translate(lx, ly); ctx.scale(k, k); draw(); ctx.restore(); };
  if (m.dm.death) local(() => drawGore(ctx, m.dm));
  // de atrás para adelante: lo que está del lado de la derecha, la red y lo que está del lado de la izquierda
  type Item = { d: number; draw: () => void };
  const far: Item[] = [], near: Item[] = [];
  for (const p of m.players) (p.x > NET_X ? far : near).push({ d: depth(p.x, p.z), draw: () => drawPlayer(ctx, v, m, p, rim) });
  (b.x > NET_X ? far : near).push({ d: depth(b.x, b.z) + 0.001, draw: () => drawTheBall(ctx, v, m) });
  far.sort((a, c) => a.d - c.d).forEach(i => i.draw());
  drawNet(ctx, v, m.time - m.netHit, m.netZ);
  near.sort((a, c) => a.d - c.d).forEach(i => i.draw());
  for (const p of m.players) drawCharge(ctx, v, p, p.level === null);
  if (fl && lp) local(() => { if (m.dm.death) drawFlying(ctx, m.dm); drawPenUfo(ctx, fl.t, { x: 0, y: 0, h: 2.3 * SIZE[lp.char] * LOCAL }); });
  // chispas
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const pt of m.particles) { const q = 1 - pt.life / pt.max, sz = Math.max(1.5, pt.size * v.s), [px, py] = P(v, pt.x, pt.y, pt.z); ctx.fillStyle = alpha(pt.color, q * 0.6); ctx.beginPath(); ctx.arc(px, py, sz / 2, 0, TAU); ctx.fill(); }
  ctx.restore();
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.5, w / 2, h * 0.55, Math.max(w, h) * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  if (m.dm.death) drawPenScreenBlood(ctx, m.dm.screenBlood, w, h);
  if (m.dm.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${m.dm.flash * 0.45})`; ctx.fillRect(0, 0, w, h); }
}
