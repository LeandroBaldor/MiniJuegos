// Cómo se ve Kombat Tenis: desde atrás del jugador de la izquierda (la persona), con la cancha vertical y el rival a
// lo lejos, en perspectiva, como la cámara de Kombat Basket (pedido del usuario). Atrás el fondo pintado del estadio
// con el piso en el horizonte; encima la cancha de tenis transparente, la red, los luchadores con sus raquetas
// grandes, la pelota de tenis (la foto que pasó el usuario) y la barra de fuerza de cada uno.
import { SIZE, type StageId } from './kombat';
import { BR, L, NET_H, NET_X, P_SCALE, W, chargeOf, type TMatch, type TPlayer } from './kombatTenis';
import { LOCAL, drawFlying, drawGore, fitCamera, horizonY, line, polyPath, project, type Cam, type CamPose } from './kombatBasketArt';
import { type V3 } from './kombatBasket';
import { drawPenDeath } from './kombatPenDeathsArt';
import { drawPenProfileSkeleton, drawPenScreenBlood } from './kombatPenGoreArt';
import { drawPenUfo } from './kombatPenUfo';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { LOOKS, drawFighterLit, drawFighterShape } from './kombatFighters';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import tennisBallUrl from './assets/tenis/pelota-tenis.webp';

const TAU = Math.PI * 2;
// Del mundo del tenis (x de fondo a fondo, y arriba, z a lo ancho) al de la cámara de Kombat Basket: la cámara mira
// hacia x+ y z+ queda a la derecha de la pantalla.
const V = (x: number, y: number, z: number): V3 => [W / 2 - z, y, x];
export type TView = Cam;
// La cámara: atrás y arriba del fondo del de la izquierda, mirando hacia el rival; entra toda la cancha con un poco
// de afuera (los luchadores de cada fondo enteros) y arriba queda lugar para el marcador.
const POSE: CamPose = { pos: V(-6.6, 4.1, W / 2), target: V(L * 0.85, 0, W / 2) };
const camCache = new Map<string, Cam>();
export function tenisView(w: number, h: number): TView {
  const key = `${w}x${h}`; let c = camCache.get(key);
  if (!c) {
    const pts: V3[] = [];
    for (const x of [-1.4, L + 1.4]) for (const z of [-0.9, W + 0.9]) pts.push(V(x, 0, z));
    pts.push(V(L + 1.4, 3.0, W / 2), V(-1.4, 2.6, -0.5), V(-1.4, 2.6, W + 0.5));
    c = fitCamera(POSE, w, h, { top: h * 0.13, bottom: h * 0.02, left: w * 0.03, right: w * 0.03 }, pts);
    if (camCache.size > 12) camCache.clear(); camCache.set(key, c);
  }
  return c;
}
const pr = (v: TView, x: number, y: number, z: number) => project(v, V(x, y, z));
const quad = (x0: number, x1: number, z0: number, z1: number): V3[] => [V(x0, 0, z0), V(x1, 0, z0), V(x1, 0, z1), V(x0, 0, z1)];

// ---------------------------------------------------------------- El fondo y la cancha (en su propia capa)
const ALLEY = 0.85, SERVICE = 3.8;
let layerCanvas: HTMLCanvasElement | null = null;
function layer(w: number, h: number) { layerCanvas ??= document.createElement('canvas'); if (layerCanvas.width !== w || layerCanvas.height !== h) { layerCanvas.width = w; layerCanvas.height = h; } return layerCanvas; }
function paintTenisScene(g: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  const v = tenisView(w, h), C = PITCH[stage], im = backdropImage(stage), hy = horizonY(v);
  // el fondo pintado, con su piso en el horizonte de la cámara (como Kombat Basket)
  if (im) {
    const fy = backdropFloor(stage), k = Math.max(w / im.naturalWidth, h / Math.max(1, fy) * 0.62, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    const oy = Math.min(0, Math.max(h - ih, hy - fy * k));
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, (w - iw) / 2, oy, iw, ih);
  } else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, THEMES[stage].sky[0]); gr.addColorStop(1, THEMES[stage].sky[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  if (typeof document === 'undefined') return;
  // el piso en otra capa que se funde con el fondo en el horizonte
  const fc = layer(w, h), f = fc.getContext('2d'); if (!f) return;
  f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'source-over'; f.globalAlpha = 1; f.clearRect(0, 0, w, h);
  const top = Math.max(0, hy);
  f.fillStyle = C.surround; f.fillRect(0, top, w, h - top);
  if (im) { const fy = backdropFloor(stage); f.globalAlpha = 0.6; f.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, top, w, h - top); f.globalAlpha = 1; }
  // franjas paralelas a la red, transparentes
  f.globalAlpha = 0.3;
  for (let i = -8; i < 20; i++) { f.fillStyle = i % 2 ? C.a : lighten(C.b, 0.1); if (polyPath(f, v, quad(i * 1.4, (i + 1) * 1.4, -30, 30))) f.fill(); }
  f.globalAlpha = 1;
  const m = f.createLinearGradient(0, top, 0, top + h * 0.12); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = m; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.94; g.drawImage(fc, 0, 0); g.globalAlpha = 1;
  drawCourt(g, stage, v);
}
// La cancha de tenis, bien transparente (se ve el piso del estadio): las líneas de dobles, singles y saque.
function drawCourt(ctx: CanvasRenderingContext2D, stage: StageId, v: TView) {
  const C = PITCH[stage];
  ctx.fillStyle = alpha(lighten(C.surround, 0.12), 0.25); if (polyPath(ctx, v, quad(-1.7, L + 1.7, -1.0, W + 1.0))) ctx.fill();
  ctx.fillStyle = alpha(lighten(C.a, 0.2), 0.42); if (polyPath(ctx, v, quad(0, L, 0, W))) ctx.fill();
  ctx.fillStyle = alpha(lighten(C.b, 0.3), 0.22); if (polyPath(ctx, v, quad(NET_X - SERVICE, NET_X + SERVICE, ALLEY, W - ALLEY))) ctx.fill();
  const near = pr(v, 0, 0, W / 2), lw = Math.max(1.2, (near?.s ?? 60) * 0.06);
  ctx.strokeStyle = 'rgba(250,250,250,0.94)'; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (polyPath(ctx, v, quad(0, L, 0, W))) ctx.stroke(); // los dobles
  for (const z of [ALLEY, W - ALLEY]) line(ctx, v, [V(0, 0, z), V(L, 0, z)]); // los singles
  for (const x of [NET_X - SERVICE, NET_X + SERVICE]) line(ctx, v, [V(x, 0, ALLEY), V(x, 0, W - ALLEY)]); // las de saque
  line(ctx, v, [V(NET_X - SERVICE, 0, W / 2), V(NET_X + SERVICE, 0, W / 2)]); // la del medio
  line(ctx, v, [V(0, 0, W / 2), V(0.3, 0, W / 2)]); line(ctx, v, [V(L, 0, W / 2), V(L - 0.3, 0, W / 2)]); // las marcas del fondo
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(C.glow, 0.1); ctx.lineWidth = lw * 3; if (polyPath(ctx, v, quad(0, L, 0, W))) ctx.stroke(); ctx.restore();
  // la sombra de la red
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; if (polyPath(ctx, v, [V(NET_X, 0, -0.45), V(NET_X - 0.5, 0, -0.45), V(NET_X - 0.5, 0, W + 0.45), V(NET_X, 0, W + 0.45)])) ctx.fill();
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
// Miniatura del estadio (para elegirlo).
export function drawTenisThumb(ctx: CanvasRenderingContext2D, stage: StageId, w: number, h: number) {
  paintTenisScene(ctx, stage, w, h);
  drawNet(ctx, tenisView(w, h), -9, W / 2);
}

// ---------------------------------------------------------------- La red
function drawNet(ctx: CanvasRenderingContext2D, v: TView, age: number, hitZ: number) {
  const z0 = -0.45, z1 = W + 0.45, n = 28, wob = (z: number) => age >= 0 && age < 0.8 ? Math.sin(age * 30) * (0.8 - age) * 0.35 * Math.exp(-((z - hitZ) ** 2) / 3) : 0;
  const top = (z: number): V3 => V(NET_X + wob(z), NET_H - Math.abs(z - W / 2) * 0.012 + 0.04, z), bot = (z: number): V3 => V(NET_X + wob(z) * 0.4, 0, z);
  const zs = Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * i / n);
  ctx.fillStyle = 'rgba(10,10,14,0.28)'; if (polyPath(ctx, v, [...zs.map(top), ...zs.slice().reverse().map(bot)])) ctx.fill();
  const mid = pr(v, NET_X, 0, W / 2), s = mid?.s ?? 40;
  ctx.strokeStyle = 'rgba(230,230,235,0.42)'; ctx.lineWidth = Math.max(0.5, s * 0.012);
  for (let i = 0; i <= n * 2; i++) { const z = z0 + (z1 - z0) * i / (n * 2); line(ctx, v, [top(z), bot(z)]); }
  for (let j = 1; j < 7; j++) { const k = j / 7; line(ctx, v, zs.map(z => { const a = top(z), b = bot(z); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] as V3; })); }
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(2, s * 0.075); ctx.lineCap = 'round'; line(ctx, v, zs.map(top)); // la faja blanca
  for (const z of [z0, z1]) { // los postes
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = Math.max(3, s * 0.11); line(ctx, v, [V(NET_X, 0, z), V(NET_X, NET_H + 0.1, z)]);
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = Math.max(1.5, s * 0.05); line(ctx, v, [V(NET_X, 0, z), V(NET_X, NET_H + 0.1, z)]);
  }
}

// ---------------------------------------------------------------- Los luchadores
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
const racketColor = (p: TPlayer) => { const L0 = LOOKS[p.char]; return L0.trim === '#17140c' ? '#e0a812' : L0.trim; };
function drawPlayer(ctx: CanvasRenderingContext2D, v: TView, m: TMatch, p: TPlayer, rim: string) {
  const q = pr(v, p.x, 0, p.z); if (!q) return;
  const { x, y } = q, sc = q.s * P_SCALE, h = 2.3 * SIZE[p.char] * sc;
  const d = m.finale?.loser === p.team ? m.dm.death : null;
  if (d) { // el que perdió, mientras lo fusila el ovni: la muerte de Kombat Penales en su marco local
    const k = sc / LOCAL;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    const body = (c: CanvasRenderingContext2D, headScale = 1, silhouette = false) => { const fx = { ...NOFX, headScale }; if (silhouette) drawFighterShape(c, p, d.clock, fx, 0, 0, LOCAL); else drawFighterLit(c, p, d.clock, fx, 0, 0, LOCAL, rim, true); };
    drawPenDeath(ctx, d, 0, 0, 2.3 * SIZE[p.char] * LOCAL, body, c => drawPenProfileSkeleton(c, p, d.clock, 0, 0, LOCAL));
    ctx.restore(); return;
  }
  if (p.action === 'swing' && p.actionT < 0.8) { // el golpe: una estela del color de la raqueta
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
  const top = pr(v, p.x, 2.3 * SIZE[p.char] * P_SCALE * 1.02 + 0.25, p.z); if (!top) return;
  const k = p.level === null ? chargeOf(p.holdT) : p.charge, s = top.s;
  const bw = Math.max(56, s * (big ? 1.7 : 1.3)), bh = Math.max(8, s * (big ? 0.2 : 0.15)), bx = top.x - bw / 2, by = top.y - bh;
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
  const b = m.ball, q = pr(v, b.x, 0, b.z); if (!q) return;
  const k = Math.max(0.35, 1 - b.y * 0.08);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.45 - b.y * 0.05)})`; ctx.beginPath(); ctx.ellipse(q.x, q.y, BR * q.s * 1.15 * k, BR * q.s * 0.45 * k, 0, 0, TAU); ctx.fill();
}
function drawTheBall(ctx: CanvasRenderingContext2D, v: TView, m: TMatch) {
  const b = m.ball, q = pr(v, b.x, b.y, b.z); if (!q) return;
  const r = BR * q.s, sp = Math.hypot(b.vx, b.vz);
  // la estela: la rápida deja fuego (cuanto más fuerte, más larga y más roja); la lenta, nada
  if (b.trail.length > 1 && sp > 11) {
    const hot = Math.min(1, (sp - 11) / 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 1; i < b.trail.length; i++) {
      const a = pr(v, b.trail[i - 1].x, b.trail[i - 1].y, b.trail[i - 1].z), c = pr(v, b.trail[i].x, b.trail[i].y, b.trail[i].z), k = i / b.trail.length;
      if (!a || !c) continue;
      const rr = BR * c.s;
      for (const [col, wk] of [[`rgba(239,68,68,${0.35 * k * hot})`, 1.7], [`rgba(251,146,60,${0.5 * k})`, 1.1], [`rgba(254,240,138,${0.6 * k * hot})`, 0.5]] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = rr * wk * k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      }
    }
    const gl = ctx.createRadialGradient(q.x, q.y, r * 0.5, q.x, q.y, r * (1.8 + hot));
    gl.addColorStop(0, `rgba(255,170,60,${0.45 * hot})`); gl.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(q.x, q.y, r * (1.8 + hot), 0, TAU); ctx.fill();
    ctx.restore();
  }
  drawTennisBall(ctx, q.x, q.y, r, b.spin);
}

// ---------------------------------------------------------------- Todo junto
export function drawTenis(ctx: CanvasRenderingContext2D, m: TMatch, w: number, h: number, opts: { backdrop?: boolean } = {}) {
  const v = tenisView(w, h), rim = THEMES[m.stage].light, b = m.ball;
  ctx.save();
  const sh = Math.max(m.shake, m.dm.shake);
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh * 18, (Math.random() - 0.5) * sh * 18);
  if (opts.backdrop) drawTenisBackdrop(ctx, m.stage, w, h);
  drawBallShadow(ctx, v, m);
  const fl = m.finale, lp = fl ? m.players[fl.loser] : null;
  const local = (draw: () => void) => { if (!lp) return; const q = pr(v, lp.x, 0, lp.z); if (!q) return; const k = q.s * P_SCALE / LOCAL; ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k); draw(); ctx.restore(); };
  if (m.dm.death) local(() => drawGore(ctx, m.dm));
  // de lejos a cerca: lo que está del otro lado de la red, la red y lo que está de este lado
  type Item = { d: number; draw: () => void };
  const far: Item[] = [], near: Item[] = [];
  const dist = (x: number, y: number, z: number) => pr(v, x, y, z)?.z ?? 0;
  for (const p of m.players) (p.x > NET_X ? far : near).push({ d: dist(p.x, 0, p.z), draw: () => drawPlayer(ctx, v, m, p, rim) });
  (b.x > NET_X ? far : near).push({ d: dist(b.x, 0, b.z) - 0.001, draw: () => drawTheBall(ctx, v, m) });
  far.sort((a, c) => c.d - a.d).forEach(i => i.draw());
  drawNet(ctx, v, m.time - m.netHit, m.netZ);
  near.sort((a, c) => c.d - a.d).forEach(i => i.draw());
  for (const p of m.players) drawCharge(ctx, v, p, p.level === null);
  if (fl && lp) local(() => { if (m.dm.death) drawFlying(ctx, m.dm); drawPenUfo(ctx, fl.t, { x: 0, y: 0, h: 2.3 * SIZE[lp.char] * LOCAL }); });
  // chispas
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const pt of m.particles) { const q = pr(v, pt.x, pt.y, pt.z); if (!q) continue; const k = 1 - pt.life / pt.max, sz = Math.max(1.5, pt.size * q.s); ctx.fillStyle = alpha(pt.color, k * 0.6); ctx.beginPath(); ctx.arc(q.x, q.y, sz / 2, 0, TAU); ctx.fill(); }
  ctx.restore();
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.5, w / 2, h * 0.55, Math.max(w, h) * 0.85); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  if (m.dm.death) drawPenScreenBlood(ctx, m.dm.screenBlood, w, h);
  if (m.dm.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${m.dm.flash * 0.45})`; ctx.fillRect(0, 0, w, h); }
}
