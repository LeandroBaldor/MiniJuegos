// Cómo se ve Kombat Football: un clon de Kombat Basket (este archivo es una copia de kombatBasketArt.ts). Lo único
// distinto es que en vez del aro, la red de básquet, el tablero y su pie hay un arco de fútbol con su red (ver
// drawGoal, más abajo); todo lo demás se dibuja exactamente igual que en Kombat Basket.
//
// (Lo de Kombat Basket:) La cancha es 3D (en metros, ver kombatBasket.ts) y se proyecta con una cámara que se
// acomoda a cada uno de los seis lugares: de costado y un poco desde atrás del que tira (en tres cuartos, como el arco
// de Kombat Penales), así se ve al luchador lanzando hacia el aro desde ese sector. El tablero y el aro son 3D: desde
// la derecha se ven del otro lado, sin espejar nada. Atrás va el fondo pintado del mismo escenario de Kombat Penales
// y encima la cancha de básquet con los colores de ese escenario. Los luchadores, el árbitro, las muertes, la sangre
// y el ovni son los de Kombat Penales (se dibujan con sus mismas funciones, en un marco local de 160 px por metro).
import { CHARS, SIZE, type CharId, type StageId } from './kombat';
import { BALL_R, HOOP, SPOTS, hoopDir, type Spot, type SpotId, type V3 } from './kombatBasket';
import { ARC_R, BIG, GOAL, KEEPER_Z, PEN_SPOT, POST_X, SMALL, ballAtFeet, keeperAt, type KeeperPlan } from './kombatFutbol';
import { drawBall as drawSoccerBall } from './kombatPenaltiesArt';
import { type PenMatch } from './kombatPenalties';
import { REF_ART } from './kombatPenaltiesArt';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { SHOOT_RELEASE, drawFighterLit, drawFighterShape, idleFighter } from './kombatFighters';
import { alpha, bloom, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import { drawPenDeath, drawPenDeathAtmosphere } from './kombatPenDeathsArt';
import { drawPenBlood, drawPenGib, drawPenProfileSkeleton, drawPenScreenBlood } from './kombatPenGoreArt';
import { drawPenUfo, preloadPenUfo } from './kombatPenUfo';
import { drawPenStomp, preloadPenStomp } from './kombatPenStomp';
import ref1Url from './assets/penales/arbitro-nuevo-1.png';

const TAU = Math.PI * 2;
export const LOCAL = 160; // px por metro del marco local (el mismo de Kombat Penales: así sirven sus muertes y su sangre)
type P2 = [number, number];

// ---------------------------------------------------------------- La cámara
export interface CamPose { pos: V3; target: V3 }
export interface Cam { pos: V3; fwd: V3; right: V3; up: V3; f: number; cx: number; cy: number; w: number; h: number }
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const lerpPose = (a: CamPose, b: CamPose, k: number): CamPose => ({ pos: lerp3(a.pos, b.pos, k), target: lerp3(a.target, b.target, k) });
// La cámara para un lugar: de costado (del lado de la cancha) y un poco desde atrás del que tira. Al centro, casi de frente.
export function camPoseFor(spot: { x: number; z: number; side: number }): CamPose {
  const [dx, dz] = hoopDir(spot), center = spot.side === 1;
  let nx = -dz, nz = dx; if (nz < 0 || (Math.abs(nz) < 1e-6 && nx > 0)) { nx = -nx; nz = -nz; } // hacia la cancha (al centro, a la izquierda)
  if (center) { nx = -1; nz = 0; }
  const back = center ? 5.2 : 3.6, side = center ? 3.4 : 5.4, dist = Math.hypot(HOOP.x - spot.x, HOOP.z - spot.z);
  const pos: V3 = [spot.x - dx * back + nx * side, 2.5, spot.z - dz * back + nz * side];
  const target: V3 = [spot.x + dx * dist * 0.5, 2.0, spot.z + dz * dist * 0.5];
  return { pos, target };
}
function basis(p: CamPose) {
  const fwd = norm(sub(p.target, p.pos)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  return { fwd, right, up };
}
// En coordenadas de la cámara (x a la derecha, y arriba, z adelante).
const toCam = (c: { pos: V3; fwd: V3; right: V3; up: V3 }, p: V3): V3 => { const r = sub(p, c.pos); return [dot(r, c.right), dot(r, c.up), dot(r, c.fwd)]; };
export interface Safe { top: number; bottom: number; left: number; right: number }
// Arma la cámara para que entren todos esos puntos en la zona libre de la pantalla (sin los carteles de arriba y abajo).
export function fitCamera(pose: CamPose, w: number, h: number, safe: Safe, pts: V3[]): Cam {
  const b = basis(pose), c = { pos: pose.pos, ...b };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { const q = toCam(c, p); if (q[2] < 0.3) continue; const x = q[0] / q[2], y = q[1] / q[2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const sw = Math.max(50, w - safe.left - safe.right), sh = Math.max(50, h - safe.top - safe.bottom);
  const f = Math.min(sw / Math.max(0.05, x1 - x0), sh / Math.max(0.05, y1 - y0));
  return { ...c, f, cx: safe.left + sw / 2 - (f * (x0 + x1)) / 2, cy: safe.top + sh / 2 + (f * (y0 + y1)) / 2, w, h };
}
// Un punto a la pantalla: x, y, profundidad y cuántos px mide un metro ahí.
export interface Proj { x: number; y: number; z: number; s: number }
export function project(cam: Cam, p: V3): Proj | null {
  const q = toCam(cam, p); if (q[2] < 0.15) return null;
  return { x: cam.cx + (cam.f * q[0]) / q[2], y: cam.cy - (cam.f * q[1]) / q[2], z: q[2], s: cam.f / q[2] };
}
// Los puntos que tienen que entrar en la pantalla para un lugar (el que tira, el arco y el árbitro).
export function framePoints(spot: { x: number; z: number }, char: CharId, ref: V3): V3[] {
  const tall = 2.3 * SIZE[char] * 1.4 + 0.5, mid: V3 = [spot.x / 2, GOAL.h + 1.6, (spot.z + GOAL.z) / 2];
  const around = (x: number, z: number, h: number, r: number): V3[] => [[x - r, 0, z - r], [x + r, 0, z + r], [x - r, h, z + r], [x + r, h, z - r], [x + r, 0, z - r], [x - r, 0, z + r]]; // (el ancho del cuerpo también)
  return [...around(spot.x, spot.z, tall, 0.75), [-POST_X - 0.2, GOAL.h + 0.3, GOAL.z], [POST_X + 0.2, GOAL.h + 0.3, GOAL.z], [0, 0, GOAL.z + 0.9], mid, ...around(ref[0], ref[2], 3.1, 0.7)];
}
// Dónde se para el árbitro: al costado del arco (afuera del palo), del lado contrario al que tira (así no tapa el tiro).
export const refSpot = (spot: { side: number }): V3 => [spot.side === 0 ? POST_X + 0.9 : -POST_X - 0.9, 0, GOAL.z + 0.3];

// ---------------------------------------------------------------- Polígonos en el piso (recortados delante de la cámara)
export function clipPoly(cam: Cam, pts: V3[], near = 0.2): P2[] {
  const cp = pts.map(p => toCam(cam, p)), out: V3[] = [];
  for (let i = 0; i < cp.length; i++) {
    const a = cp[i], b = cp[(i + 1) % cp.length], ain = a[2] >= near, bin = b[2] >= near;
    if (ain) out.push(a);
    if (ain !== bin) { const k = (near - a[2]) / (b[2] - a[2]); out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k), near]); }
  }
  return out.map(q => [cam.cx + (cam.f * q[0]) / q[2], cam.cy - (cam.f * q[1]) / q[2]]);
}
export function polyPath(ctx: CanvasRenderingContext2D, cam: Cam, pts: V3[], close = true) {
  const s = clipPoly(cam, pts); ctx.beginPath(); s.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (close) ctx.closePath(); return s.length > 1;
}
export function line(ctx: CanvasRenderingContext2D, cam: Cam, pts: V3[]) {
  ctx.beginPath(); let pen = false;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = toCam(cam, pts[i]), b = toCam(cam, pts[i + 1]); if (a[2] < 0.2 && b[2] < 0.2) { pen = false; continue; }
    let aa = a, bb = b;
    if (aa[2] < 0.2) { const k = (0.2 - aa[2]) / (bb[2] - aa[2]); aa = [lerp(aa[0], bb[0], k), lerp(aa[1], bb[1], k), 0.2]; pen = false; }
    if (bb[2] < 0.2) { const k = (0.2 - aa[2]) / (bb[2] - aa[2]); bb = [lerp(aa[0], bb[0], k), lerp(aa[1], bb[1], k), 0.2]; }
    const A: P2 = [cam.cx + (cam.f * aa[0]) / aa[2], cam.cy - (cam.f * aa[1]) / aa[2]], B: P2 = [cam.cx + (cam.f * bb[0]) / bb[2], cam.cy - (cam.f * bb[1]) / bb[2]];
    if (!pen) ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); pen = b[2] >= 0.2;
  }
  ctx.stroke();
}
export const floorArc = (cx: number, cz: number, r: number, a0: number, a1: number, n = 48): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.sin(a) * r, 0, cz + Math.cos(a) * r] as V3; });

// ---------------------------------------------------------------- El fondo y la cancha (en su capa, se repinta solo si se mueve la cámara)
export function horizonY(cam: Cam) { const d = norm([cam.fwd[0], 0, cam.fwd[2]]), q: V3 = [dot(d, cam.right), dot(d, cam.up), dot(d, cam.fwd)]; return cam.cy - (cam.f * q[1]) / Math.max(0.05, q[2]); }
// blocked: los lugares que el que tira ya usó dos veces (en rojo o violeta, con una cruz).
export function drawBasketBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, cam: Cam, selected: SpotId | null, showSpots = true, blocked: { ids: SpotId[]; color: string } | null = null) {
  const { w, h } = cam, P = PITCH[stage], im = backdropImage(stage), hy = horizonY(cam);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
  // el fondo pintado: el piso del dibujo queda en el horizonte de la cámara y se corre un poco al girar (paralaje)
  const yaw = Math.atan2(cam.fwd[0], -cam.fwd[2]);
  if (im) {
    const fy = backdropFloor(stage), k = Math.max((w * 1.35) / im.naturalWidth, h / Math.max(1, fy) * 0.62, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    let oy = hy - fy * k; oy = Math.min(0, Math.max(h - ih, oy));
    const ox = Math.min(0, Math.max(w - iw, (w - iw) / 2 - yaw * w * 0.22));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, ox, oy, iw, ih);
  } else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, THEMES[stage].sky[0]); g.addColorStop(1, THEMES[stage].sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  // la cancha en otra capa, que se funde con el fondo en el horizonte
  const fc = layer(w, h), f = fc.getContext('2d'); if (!f) return;
  f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, w, h);
  // el piso del mismo fondo (su textura) estirado debajo del horizonte
  f.fillStyle = P.surround; f.fillRect(0, Math.max(0, hy), w, h);
  if (im) { const fy = backdropFloor(stage); f.globalAlpha = 0.55; f.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, Math.max(0, hy), w, h - Math.max(0, hy)); f.globalAlpha = 1; }
  // la cancha: tablones a lo largo (sin la pintura ni la zona de triples de básquet) y solo las líneas de fútbol
  f.save();
  if (polyPath(f, cam, [[-7.5, 0, 0], [7.5, 0, 0], [7.5, 0, 14], [-7.5, 0, 14]])) {
    f.globalAlpha = 0.72; f.fillStyle = P.a; f.fill(); f.clip();
    f.globalAlpha = 0.32; for (let i = -15; i < 15; i++) { if (i % 2) continue; f.fillStyle = lighten(P.b, 0.12); polyPath(f, cam, [[i * 0.5, 0, 0], [(i + 1) * 0.5, 0, 0], [(i + 1) * 0.5, 0, 14], [i * 0.5, 0, 14]]); f.fill(); }
  }
  f.restore();
  f.globalAlpha = 1; f.lineJoin = 'round'; f.lineCap = 'round';
  const lw = Math.max(1.5, cam.f * 0.05 / Math.max(1, toCam(cam, [0, 0, 5])[2]));
  // las líneas de fútbol (blancas): el borde de la cancha, la línea del arco, el área chica, el área grande, el punto del
  // penal, la medialuna y el círculo de la mitad de cancha (sin las de básquet: ni la pintura, ni los triples, ni el semicírculo)
  const Z = GOAL.z;
  f.strokeStyle = 'rgba(255,255,255,0.95)'; f.lineWidth = lw * 1.15;
  line(f, cam, [[-7.5, 0, 0], [7.5, 0, 0], [7.5, 0, 14], [-7.5, 0, 14], [-7.5, 0, 0]]);
  line(f, cam, floorArc(0, 14, 1.8, Math.PI / 2, Math.PI * 1.5));
  line(f, cam, [[-BIG.hw, 0, Z], [BIG.hw, 0, Z]]);
  line(f, cam, [[-SMALL.hw, 0, Z], [-SMALL.hw, 0, Z + SMALL.d], [SMALL.hw, 0, Z + SMALL.d], [SMALL.hw, 0, Z]]);
  line(f, cam, [[-BIG.hw, 0, Z], [-BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z]]);
  line(f, cam, floorArc(0, Z + PEN_SPOT, ARC_R, -Math.PI / 2, Math.PI / 2, 40).filter(p => p[2] >= Z + BIG.d - 1e-6));
  f.fillStyle = 'rgba(255,255,255,0.95)'; if (polyPath(f, cam, floorArc(0, Z + PEN_SPOT, 0.11, 0, Math.PI * 2, 14))) f.fill();
  f.globalCompositeOperation = 'lighter'; f.strokeStyle = alpha(P.glow, 0.18); f.lineWidth = lw * 3; line(f, cam, [[-BIG.hw, 0, Z], [-BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z]]); f.globalCompositeOperation = 'source-over'; // (el brillo que tenía la línea de triples)
  // los seis lugares (el elegido brilla)
  if (showSpots) for (const s of SPOTS) {
    const on = s.id === selected, off = !!blocked && blocked.ids.includes(s.id), ring = floorArc(s.x, s.z, on ? 0.5 : off ? 0.44 : 0.36, 0, TAU, 28);
    f.fillStyle = off ? alpha(blocked!.color, 0.6) : on ? alpha(P.glow, 0.45) : alpha(P.line, 0.16); polyPath(f, cam, ring); f.fill();
    f.strokeStyle = off ? lighten(blocked!.color, 0.25) : on ? lighten(P.glow, 0.4) : alpha(P.line, 0.6); f.lineWidth = lw * (on || off ? 1.6 : 0.9); line(f, cam, ring);
    if (off) { // una cruz en el piso: ese lugar ya tiene sus dos tiros
      f.strokeStyle = '#fff'; f.lineWidth = lw * 1.4; const k = 0.24;
      line(f, cam, [[s.x - k, 0, s.z - k], [s.x + k, 0, s.z + k]]); line(f, cam, [[s.x - k, 0, s.z + k], [s.x + k, 0, s.z - k]]);
    }
    const c = project(cam, [s.x, 0, s.z]);
    if (c && !off) { f.fillStyle = on ? '#fff' : alpha(P.line, 0.85); f.font = `900 ${Math.max(10, c.s * 0.34)}px system-ui, sans-serif`; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText(String(s.points), c.x, c.y); }
  }
  // la sombra del arco en el piso (en vez de la del tablero y el pie del aro)
  f.fillStyle = 'rgba(0,0,0,0.3)'; polyPath(f, cam, [[-POST_X, 0, GOAL.z], [POST_X, 0, GOAL.z], [POST_X + 0.2, 0, GOAL.z - GOAL.depth], [-POST_X - 0.2, 0, GOAL.z - GOAL.depth]]); f.fill();
  // se funde arriba (en el horizonte) con el fondo pintado
  const g = f.createLinearGradient(0, hy, 0, hy + h * 0.16); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = g; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.96; ctx.drawImage(fc, 0, 0); ctx.globalAlpha = 1;
}
let layerCanvas: HTMLCanvasElement | null = null;
function layer(w: number, h: number) { layerCanvas ??= document.createElement('canvas'); if (layerCanvas.width !== w || layerCanvas.height !== h) { layerCanvas.width = w; layerCanvas.height = h; } return layerCanvas; }

// ---------------------------------------------------------------- El árbitro (el de Kombat Penales)
let refImg: HTMLImageElement | null = null;
const artListeners = new Set<() => void>();
function refImage() {
  if (typeof Image === 'undefined') return null;
  if (!refImg) { refImg = new Image(); refImg.decoding = 'async'; refImg.onload = () => artListeners.forEach(f => f()); refImg.src = ref1Url; }
  return refImg.complete && refImg.naturalWidth > 0 ? refImg : null;
}
// La imagen del árbitro achicada de a mitades (con buena calidad en cada paso): al dibujarla nunca se achica más de
// la mitad de una vez, así queda nítida y sin dientes de sierra.
let refLevels: (HTMLImageElement | HTMLCanvasElement)[] = [];
function refBitmap(targetH: number): HTMLImageElement | HTMLCanvasElement | null {
  const im = refImage(); if (!im) return null;
  if (!refLevels.length || refLevels[0] !== im) refLevels = [im];
  for (;;) {
    const last = refLevels[refLevels.length - 1], lh = last instanceof HTMLImageElement ? last.naturalHeight : last.height;
    if (lh / 2 < targetH || lh < 64 || typeof document === 'undefined') break;
    const lw = last instanceof HTMLImageElement ? last.naturalWidth : last.width, c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(lw / 2)); c.height = Math.max(1, Math.round(lh / 2));
    const g = c.getContext('2d'); if (!g) break;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(last, 0, 0, c.width, c.height);
    refLevels.push(c);
  }
  let best = refLevels[0];
  for (const l of refLevels) { const lh = l instanceof HTMLImageElement ? l.naturalHeight : l.height; if (lh >= targetH) best = l; }
  return best;
}
export function preloadBasketArt() { refImage(); preloadPenUfo(); preloadPenStomp(); }
export function onBasketArtLoad(f: () => void) { artListeners.add(f); return () => { artListeners.delete(f); }; }
const REF_IW = 1199, REF_IH = 1312, REF_HM = 2.9; // alto del árbitro en metros
export interface RefAim { to: P2 | null; k: number } // a quién apunta (pantalla) y cuánto (0..1)
// Dibuja al árbitro con los pies en (x, y) de la pantalla y s px por metro; si apunta, se inclina desde la cintura hacia
// la víctima (igual que en Kombat Penales). Devuelve dónde está la punta del arma.
function drawReferee(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, aim: RefAim, victimX: number, paint = true): P2 {
  const art = REF_ART.ref1, H = REF_HM * s, S = H / REF_IH, flip = victimX < x, tr = ctx.getTransform();
  const im = paint ? refBitmap(H * Math.hypot(tr.a, tr.b)) : null;
  const pivot: P2 = [art.hip, art.waist];
  const toScreen = (q: P2, rot: number): P2 => {
    const c = Math.cos(rot), sn = Math.sin(rot), dx = q[0] - pivot[0], dy = q[1] - pivot[1];
    const rx = pivot[0] + dx * c - dy * sn, ry = pivot[1] + dx * sn + dy * c, lx = (rx - art.body) * S;
    return [x + (flip ? -lx : lx), y - H + ry * S];
  };
  let rot = 0;
  if (aim.to) {
    const o = toScreen(pivot, 0), dx = (aim.to[0] - o[0]) * (flip ? -1 : 1), dy = aim.to[1] - o[1];
    rot = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, dx) - art.gun)) * aim.k;
  }
  if (paint) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, H * 0.32, H * 0.06, 0, 0, TAU); ctx.fill(); }
  if (im) {
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.translate(x, y - H); ctx.scale(flip ? -S : S, S); ctx.translate(-art.body, 0);
    const W = REF_IW, Hh = REF_IH, wy = art.waist, gy = art.muzzle[1] + 135, gx = art.front + 35, px = pivot[0], fill = wy - 200;
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, wy); ctx.lineTo(gx, wy); ctx.lineTo(gx, gy); ctx.lineTo(W, gy); ctx.lineTo(W, Hh); ctx.lineTo(0, Hh); ctx.closePath();
    if (rot > 0) ctx.rect(0, fill, px, wy - fill); else if (rot < 0) ctx.rect(px, fill, gx - px, wy - fill);
    ctx.clip(); ctx.drawImage(im, 0, 0, W, Hh); ctx.restore();
    ctx.save(); ctx.translate(px, pivot[1]); ctx.rotate(rot); ctx.translate(-px, -pivot[1]);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, gy); ctx.lineTo(gx, gy); ctx.lineTo(gx, wy + 14); ctx.lineTo(0, wy + 14); ctx.closePath(); ctx.clip();
    ctx.drawImage(im, 0, 0, W, Hh); ctx.restore();
    ctx.restore();
  }
  return toScreen(art.muzzle, rot);
}
// El disparo de plasma verde del árbitro (el mismo dibujo que en Kombat Penales). k: 0 sale, 1 llega.
function drawPlasma(ctx: CanvasRenderingContext2D, from: P2, to: P2, k0: number, z: number, t: number) {
  if (k0 < 0 || k0 > 1) return;
  const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const k = Math.max(0, k0), hx = from[0] + dx * k, hy = from[1] + dy * k, L = Math.min(350 * z, len * k + 40 * z);
  const pts: P2[] = []; for (let i = 0; i <= 14; i++) { const f = i / 14, wv = Math.sin(f * 9 - t * 40) * 7 * z * f * (1 - f * 0.4); pts.push([hx - ux * L * f + nx * wv, hy - uy * L * f + ny * wv]); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [wd, c0, c1] of [[112, 'rgba(63,255,12,0.32)', 'rgba(40,255,0,0)'], [70, 'rgba(112,255,18,0.85)', 'rgba(70,255,0,0)'], [34, 'rgba(190,255,90,1)', 'rgba(90,255,10,0)'], [14, 'rgba(248,255,213,1)', 'rgba(180,255,90,0)']] as const) {
    const g = ctx.createLinearGradient(hx, hy, hx - ux * L, hy - uy * L); g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.strokeStyle = g; ctx.lineWidth = wd * z; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
  const pulse = 1 + Math.sin(t * 60) * 0.12;
  bloom(ctx, hx, hy, 240 * pulse * z, '#55ff0a', 0.85); bloom(ctx, hx, hy, 115 * pulse * z, '#adff27', 0.95);
  const orb = ctx.createRadialGradient(hx - 18 * z, hy - 20 * z, 3 * z, hx, hy, 64 * pulse * z);
  orb.addColorStop(0, '#ffffff'); orb.addColorStop(0.22, '#f1ffc1'); orb.addColorStop(0.6, '#b3ff24'); orb.addColorStop(0.88, '#42e600'); orb.addColorStop(1, 'rgba(38,189,0,0.1)');
  ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(hx, hy, 64 * pulse * z, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- El arco (en vez del aro, la red de básquet y el tablero)
// Los palos y el travesaño blancos (con un filo del color del escenario) y la red atrás: hilos en cuadrícula que se inflan
// cuando entra la pelota (net) y los palos que vibran cuando pega (rimShake).
interface NetState { t: number; power: number } // desde cuándo se mueve la red y cuánto (1: entró limpia)
const NET_COLS = 14, NET_ROWS = 7;
// Un punto de la red de atrás (x a lo ancho, y en altura), con el bulto donde entró la pelota.
function netBack(x: number, y: number, net: NetState | null, hit: { x: number; y: number } | null, time: number): V3 {
  const H = GOAL.h, D = GOAL.depth;
  let z = GOAL.z - D * (0.55 + 0.45 * (1 - y / H)); // (arriba la red va menos hacia atrás, como un arco de verdad)
  if (net && net.t >= 0 && net.t < 2.5) { const near = hit ? Math.exp(-(((x - hit.x) ** 2) + ((y - hit.y) ** 2)) / 1.6) : 0.6; z -= Math.sin(Math.min(1, net.t * 3.5) * Math.PI) * Math.exp(-net.t * 1.6) * 0.75 * net.power * near; }
  return [x + Math.sin(time * 1.1 + y * 3) * 0.006, y, z];
}
// back: la red (se dibuja detrás de lo que está adentro del arco); si no, los palos y el travesaño (adelante).
function drawGoal(ctx: CanvasRenderingContext2D, cam: Cam, stage: StageId, back: boolean, net: NetState | null, hit: { x: number; y: number } | null, rimShake: number, time: number) {
  const hw = POST_X, H = GOAL.h, Z = GOAL.z, c = project(cam, [0, H * 0.6, Z]); if (!c) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (back) {
    const P = (x: number, y: number) => netBack(x, y, net, hit, time);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1.2, c.s * 0.02);
    const pass = (col: string, wd: number) => {
      ctx.strokeStyle = col; ctx.lineWidth = wd;
      for (let i = 0; i <= NET_COLS; i++) { const x = -hw + (2 * hw * i) / NET_COLS; line(ctx, cam, Array.from({ length: NET_ROWS + 1 }, (_, k) => P(x, (H * k) / NET_ROWS))); }
      for (let k = 0; k <= NET_ROWS; k++) { const y = (H * k) / NET_ROWS; line(ctx, cam, Array.from({ length: NET_COLS + 1 }, (_, i) => P(-hw + (2 * hw * i) / NET_COLS, y))); }
      for (const x of [-hw, hw]) for (let k = 0; k <= NET_ROWS; k++) { const y = (H * k) / NET_ROWS; line(ctx, cam, [[x, y, Z], P(x, y)]); } // los costados
      for (let i = 0; i <= NET_COLS; i++) { const x = -hw + (2 * hw * i) / NET_COLS; line(ctx, cam, [[x, H, Z], P(x, H)]); } // el techo
      for (let k = 1; k <= 3; k++) { const d = k / 4; line(ctx, cam, [[-hw, H, Z - (Z - P(-hw, H)[2]) * d], [hw, H, Z - (Z - P(hw, H)[2]) * d]]); }
    };
    pass('rgba(0,0,0,0.3)', Math.max(1.6, c.s * 0.024)); pass('rgba(244,248,255,0.62)', Math.max(1, c.s * 0.012));
  } else {
    const shake = Math.sin(rimShake * 38) * Math.exp(-rimShake * 6) * 0.03;
    const frame: V3[] = [[-hw, 0, Z], [-hw, H, Z], [0, H + shake, Z], [hw, H, Z], [hw, 0, Z]];
    const thick = Math.max(3, c.s * GOAL.post * 1.5);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = thick * 1.45; line(ctx, cam, frame);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = thick; line(ctx, cam, frame);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, thick * 0.3); line(ctx, cam, frame.map(p => [p[0] - 0.02, p[1] + 0.02, p[2]] as V3));
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(PITCH[stage].glow, 0.3); ctx.lineWidth = thick * 2.3; line(ctx, cam, frame);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- La pelota de básquet
export function drawBasketball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#ffb066'); g.addColorStop(0.55, '#e8641c'); g.addColorStop(1, '#8a2f08');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); ctx.rotate(spin);
  ctx.strokeStyle = 'rgba(25,10,4,0.9)'; ctx.lineWidth = Math.max(0.8, r * 0.09);
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-r * 0.95, 0, r * 0.55, r * 1.05, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r * 0.95, 0, r * 0.55, r * 1.05, 0, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
  const h = ctx.createRadialGradient(-r * 0.4, -r * 0.45, 0, -r * 0.4, -r * 0.45, r * 0.7); h.addColorStop(0, 'rgba(255,255,255,0.45)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = h; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- La escena
export interface ShooterView {
  char: CharId; x: number; z: number; action: 'idle' | 'run' | 'shoot' | 'celebrate' | 'sad'; actionT: number;
  facing?: 1 | -1; // si no viene, mira hacia el aro
}
export interface BasketScene {
  stage: StageId; time: number; cam: Cam;
  shooter: ShooterView | null; others: ShooterView[];
  ball: { mode: 'held' } | { mode: 'free'; p: V3; spin: number; blend: number; size: number } | null; // blend: 0 todavía en las manos → 1 en su trayectoria
  net: NetState | null; rimShake: number; boardHit: number;
  ref: { x: number; z: number; aim: { k: number; shot: number } | null }; // shot: 0..1 el disparo viaja (fuera de rango: no se ve)
  death: PenMatch | null; deathFull: boolean; // la muerte del que tiró (en su lugar)
  finale: { t: number; loser: ShooterView; winner: ShooterView } | null;
  shake: number; flash: number; human: boolean;
  keeper?: KeeperView | null; // el arquero (el mismo luchador que el rival)
}
// El arquero: t = segundos desde la patada (negativo: todavía no pateó); plan: lo que hace en este remate (null: esperando).
export interface KeeperView { char: CharId; x0: number; plan: KeeperPlan | null; t: number; mood: 'ready' | 'celebrate' | 'sad' }
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
// Cuánto salta cada uno (los grandotes, menos) en el momento k del lanzamiento.
export const jumpOf = (char: CharId, k: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.36) / 0.56))) * 0.42 / Math.pow(SIZE[char], 0.6);
function facingOf(cam: Cam, v: ShooterView): 1 | -1 {
  if (v.facing) return v.facing;
  const a = project(cam, [v.x, 1, v.z]), b = project(cam, [HOOP.x, HOOP.y, HOOP.z]);
  return a && b && b.x < a.x ? -1 : 1;
}
// El remate es una patada (no un lanzamiento con salto): de 0 a KICK_FROM se prepara (carga la pierna, como en Kombat
// Football viejo) y de ahí patea (la patada de los luchadores); el pie le pega a la pelota en SHOOT_RELEASE.
const KICK_FROM = 0.42;
function fighterOf(cam: Cam, v: ShooterView) {
  const f = idleFighter(v.char); f.facing = facingOf(cam, v); f.action = v.action === 'idle' ? 'idle' : v.action; f.actionT = v.actionT;
  if (v.action === 'shoot') {
    if (v.actionT < KICK_FROM) { f.action = 'charge'; f.charge = Math.min(0.85, v.actionT / KICK_FROM); }
    else { const k = Math.min(1, (v.actionT - KICK_FROM) / (1 - KICK_FROM)); f.action = 'kick'; f.kickT = 0.3 * (1 - k); f.kickKind = 'normal'; }
  }
  return f;
}
// Dónde está la pelota cuando la tiene en los pies (adelante, hacia el arco; caminando, va picando un poquito).
function footBallAt(cam: Cam, v: ShooterView, t: number): { x: number; y: number; s: number; r: number; z: number; ground: Proj | null } | null {
  const lift = v.action === 'run' ? Math.abs(Math.sin(t * 13)) * 0.12 : 0, p = ballAtFeet(v.x, v.z, lift);
  const pr = project(cam, p); if (!pr) return null;
  return { x: pr.x, y: pr.y, s: pr.s, r: BALL_R * pr.s, z: pr.z, ground: project(cam, [p[0], 0, p[2]]) };
}
function drawShooter(ctx: CanvasRenderingContext2D, cam: Cam, v: ShooterView, t: number, rim: string, death: PenMatch | null) {
  const feet = project(cam, [v.x, 0, v.z]); if (!feet) return;
  const k = feet.s / LOCAL, f = fighterOf(cam, v), jump = 0, h = 2.3 * SIZE[v.char] * LOCAL; // (patea: no salta)
  ctx.save(); ctx.translate(feet.x, feet.y); ctx.scale(k, k);
  if (jump > 0) { ctx.fillStyle = `rgba(0,0,0,${0.4 - jump * 0.4})`; ctx.beginPath(); ctx.ellipse(0, 0, 0.55 * h * 0.45, 0.1 * h * 0.45, 0, 0, TAU); ctx.fill(); }
  const d = death?.death;
  const body = (c: CanvasRenderingContext2D, headScale = 1, silhouette = false) => { const fx = { ...NOFX, headScale }, tt = d ? d.clock : t; if (silhouette) drawFighterShape(c, f, tt, fx, 0, -jump * LOCAL, LOCAL); else drawFighterLit(c, f, tt, fx, 0, -jump * LOCAL, LOCAL, rim, !!d || jump > 0); };
  if (d && death) {
    if (!(d.finished && d.type !== 'acid')) drawPenDeath(ctx, d, 0, 0, h, body, c => drawPenProfileSkeleton(c, f, d.clock, 0, 0, LOCAL));
  } else body(ctx);
  ctx.restore();
}
// La sangre, los huesos y las chispas de una muerte (como en Kombat Penales), en el marco local del que murió.
function drawGore(ctx: CanvasRenderingContext2D, m: PenMatch) {
  for (const st of m.gore.stains) {
    const a = 0.85, r = st.r * Math.min(1, st.t * 8 + 0.3);
    const g = ctx.createRadialGradient(st.x - r * 0.15, st.y - r * 0.1, 0, st.x, st.y, r * 1.2); g.addColorStop(0, `rgba(112,12,25,${a})`); g.addColorStop(0.55, `rgba(66,3,12,${a})`); g.addColorStop(1, `rgba(30,1,7,${a * 0.85})`);
    ctx.fillStyle = g; ctx.beginPath();
    for (let k = 0; k < 25; k++) { const ang = (k / 25) * TAU, rr = r * (0.8 + Math.sin(st.seed * 7 + k * 3.1) * 0.17); ctx.lineTo(st.x + Math.cos(ang) * rr, st.y + Math.sin(ang) * rr * 0.4); }
    ctx.closePath(); ctx.fill();
  }
}
function drawFlying(ctx: CanvasRenderingContext2D, m: PenMatch) {
  const U = LOCAL * 1.6 * 0.82;
  if (m.death?.type === 'stomp') drawPenStomp(ctx, m.death); // la pierna gigante (la de Kombat Penales)
  if (m.death) drawPenDeathAtmosphere(ctx, m.death);
  for (const d of m.gore.drops) drawPenBlood(ctx, d.x, d.y - d.z, d.r, Math.atan2(d.vy - d.vz, d.vx), Math.hypot(d.vx, d.vy - d.vz));
  for (const g of m.gore.gibs) { ctx.fillStyle = `rgba(0,0,0,${0.25 / (1 + g.z / 300)})`; ctx.beginPath(); ctx.ellipse(g.x, g.y, 22 * (g.scale ?? 1), 7 * (g.scale ?? 1), 0, 0, TAU); ctx.fill(); }
  for (const skulls of [false, true]) for (const g of m.gore.gibs) { if ((g.kind === 'skull') !== skulls) continue; ctx.save(); ctx.translate(g.x, g.y - g.z - 8); ctx.scale(U * (g.scale ?? 1), U * (g.scale ?? 1)); ctx.rotate(g.a); drawPenGib(ctx, g.kind, g.c, g.va, g.profile); ctx.restore(); }
  for (const f of m.fragments) {
    ctx.save(); ctx.globalAlpha = Math.min(1, (f.life - f.t) / 0.35); ctx.translate(f.x, f.y); ctx.rotate(f.a);
    if (f.kind === 'ice') {
      const r = f.size, g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, 'rgba(240,252,255,0.95)'); g.addColorStop(0.5, 'rgba(140,210,250,0.85)'); g.addColorStop(1, 'rgba(50,120,200,0.9)'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-r * 0.65, -r * 0.55); ctx.lineTo(r * 0.45, -r * 0.5); ctx.lineTo(r * 0.6, r * 0.5); ctx.lineTo(-r * 0.55, r * 0.65); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, r * 0.045); ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.5); ctx.lineTo(r * 0.35, -r * 0.45); ctx.lineTo(r * 0.5, r * 0.4); ctx.stroke();
    } else { ctx.fillStyle = f.size > 6 ? '#514a43' : '#b8b0a2'; ctx.beginPath(); ctx.moveTo(-f.size * 0.5, 0); ctx.lineTo(-f.size * 0.15, -f.size * 0.4); ctx.lineTo(f.size * 0.5, f.size * 0.1); ctx.lineTo(0, f.size * 0.3); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const s of m.sparks) { const k = 1 - s.life / s.max; ctx.strokeStyle = alpha(s.color, k); ctx.lineWidth = Math.max(0.7, s.size * k * 0.4); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x, s.y - s.z); ctx.lineTo(s.x - s.vx * 0.018, s.y - s.z - (s.vy - s.vz) * 0.018); ctx.stroke(); }
  ctx.restore();
}

// El arquero: parado esperando (agachado, los brazos adelante), da un paso y la agarra, o se tira de costado volando
// hacia la pelota y cae al piso. Mira al que patea.
function drawKeeper(ctx: CanvasRenderingContext2D, cam: Cam, kv: KeeperView, shooterX: number | null, t: number, rim: string) {
  const st = kv.plan ? keeperAt(kv.plan, kv.t) : { x: kv.x0, lift: 0, tilt: 0, phase: 'ready' as const };
  const feet = project(cam, [st.x, 0, KEEPER_Z]); if (!feet) return;
  const f = idleFighter(kv.char), k = feet.s / LOCAL, h = 2.3 * SIZE[kv.char] * LOCAL;
  f.facing = shooterX !== null && shooterX < feet.x ? -1 : 1;
  let tilt = 0;
  if (kv.mood !== 'ready' && (st.phase === 'down' || st.phase === 'step' || st.phase === 'ready')) { f.action = kv.mood; f.actionT = 0; } // (después: festeja si la tapó, o se lamenta)
  else if (st.phase === 'dive' || st.phase === 'down') {
    f.action = 'dive'; f.actionT = 1;
    // hacia qué lado de la pantalla se tira
    const to = kv.plan ? project(cam, [kv.plan.x, 0, KEEPER_Z]) : null, from = kv.plan ? project(cam, [kv.plan.x0, 0, KEEPER_Z]) : null;
    const dir = to && from ? (to.x >= from.x ? 1 : -1) : 1;
    tilt = dir * Math.abs(st.tilt); f.facing = dir as 1 | -1;
  } else if (st.phase === 'step') { f.action = 'save'; f.actionT = 0; }
  else f.action = 'keeper';
  ctx.save(); ctx.translate(feet.x, feet.y);
  ctx.fillStyle = `rgba(0,0,0,${0.35 / (1 + st.lift)})`; ctx.beginPath(); ctx.ellipse(0, 0, 0.5 * h * 0.45 * k * (1 + Math.abs(tilt) * 0.6), 0.1 * h * 0.45 * k, 0, 0, TAU); ctx.fill();
  ctx.scale(k, k); ctx.translate(0, -st.lift * LOCAL - h * 0.45); ctx.rotate(tilt); ctx.translate(0, h * 0.45); // (gira desde la cadera: tirado de costado)
  drawFighterLit(ctx, f, t, NOFX, 0, 0, LOCAL, rim, true);
  ctx.restore();
}
// Todo lo que va en el lienzo principal: el árbitro, el tablero, el aro, la pelota, el luchador y las muertes, de atrás
// para adelante (según la profundidad en la cámara).
export function drawBasket(ctx: CanvasRenderingContext2D, sc: BasketScene, refLayer = false) {
  const cam = sc.cam, rim = THEMES[sc.stage].light, t = sc.time;
  ctx.save();
  if (sc.shake > 0) ctx.translate((Math.random() - 0.5) * sc.shake * 14, (Math.random() - 0.5) * sc.shake * 14);
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  const depth = (p: V3) => toCam(cam, p)[2];
  // el arco: la red atrás y los palos adelante (lo que entra queda entre los dos)
  const hit = sc.ball && sc.ball.mode === 'free' ? { x: sc.ball.p[0], y: sc.ball.p[1] } : null;
  items.push({ z: depth([0, GOAL.h * 0.5, GOAL.z - GOAL.depth * 0.8]), draw: () => drawGoal(ctx, cam, sc.stage, true, sc.net, hit, sc.rimShake, t) });
  items.push({ z: depth([0, GOAL.h * 0.5, GOAL.z]) - 0.05, draw: () => drawGoal(ctx, cam, sc.stage, false, sc.net, hit, sc.rimShake, t) });
  // el árbitro
  const rp = project(cam, [sc.ref.x, 0, sc.ref.z]);
  let muzzle: P2 | null = null, victim: P2 | null = null;
  const sh = sc.shooter, shFeet = sh ? project(cam, [sh.x, 0, sh.z]) : null;
  if (shFeet && sh) victim = [shFeet.x, shFeet.y - 2.3 * SIZE[sh.char] * shFeet.s * 0.55];
  // (con refLayer, el árbitro va en su propia capa de alta resolución, detrás: acá solo se calcula la punta del arma)
  if (rp) items.push({ z: rp.z, draw: () => { muzzle = drawReferee(ctx, rp.x, rp.y, rp.s, { to: sc.ref.aim ? victim : null, k: sc.ref.aim?.k ?? 0 }, victim ? victim[0] : rp.x + 1, !refLayer); } });
  // el arquero
  if (sc.keeper) { const kv = sc.keeper, kp = project(cam, [kv.plan ? keeperAt(kv.plan, kv.t).x : kv.x0, 0, KEEPER_Z]); if (kp) items.push({ z: kp.z, draw: () => drawKeeper(ctx, cam, kv, shFeet ? shFeet.x : null, t, rim) }); }
  // los que esperan su turno, al costado
  for (const o of sc.others) { const p = project(cam, [o.x, 0, o.z]); if (p) items.push({ z: p.z, draw: () => drawShooter(ctx, cam, o, t, rim, null) }); }
  // el que tira (y su muerte)
  if (sh && shFeet) items.push({
    z: shFeet.z, draw: () => {
      if (sc.death) { ctx.save(); ctx.translate(shFeet.x, shFeet.y); ctx.scale(shFeet.s / LOCAL, shFeet.s / LOCAL); drawGore(ctx, sc.death); ctx.restore(); }
      drawShooter(ctx, cam, sh, t, rim, sc.death);
      if (sc.death) { ctx.save(); ctx.translate(shFeet.x, shFeet.y); ctx.scale(shFeet.s / LOCAL, shFeet.s / LOCAL); drawFlying(ctx, sc.death); ctx.restore(); }
    },
  });
  // la pelota (y su sombra en el piso)
  const b = sc.ball;
  if (b && sh) {
    const foot = footBallAt(cam, sh, t);
    let bx = 0, by = 0, br = 0, bz = shFeet ? shFeet.z - 0.02 : 0, spin = 0, ground: Proj | null = null, hgt = 0;
    if (b.mode === 'held' && foot) { bx = foot.x; by = foot.y; br = foot.r; bz = foot.z; ground = foot.ground; spin = sh.action === 'run' ? t * 9 : 0; } // en los pies
    else if (b.mode === 'free') { // patada: sale del pie por su trayectoria
      const p = project(cam, b.p); ground = project(cam, [b.p[0], 0, b.p[2]]); hgt = Math.max(0, b.p[1] - BALL_R);
      if (p) { bx = p.x; by = p.y; br = BALL_R * p.s; bz = p.z; spin = b.spin; }
    }
    if (br > 0) {
      if (ground) { items.push({ z: ground.z + 0.3, draw: () => { ctx.fillStyle = `rgba(0,0,0,${0.35 / (1 + hgt)})`; ctx.beginPath(); ctx.ellipse(ground!.x, ground!.y, BALL_R * ground!.s * (1.2 + hgt * 0.15), BALL_R * ground!.s * 0.4, 0, 0, TAU); ctx.fill(); } }); }
      items.push({ z: bz - 0.01, draw: () => drawSoccerBall(ctx, bx, by, br, spin) }); // (la pelota de fútbol de Kombat Penales)
    }
  }
  // el final: el ganador festeja y el ovni fusila al último
  if (sc.finale) {
    const fl = sc.finale, lp = project(cam, [fl.loser.x, 0, fl.loser.z]), wp = project(cam, [fl.winner.x, 0, fl.winner.z]);
    if (wp) items.push({ z: wp.z, draw: () => drawShooter(ctx, cam, fl.winner, t, rim, null) });
    if (lp) items.push({ z: lp.z, draw: () => {
      if (sc.death) { ctx.save(); ctx.translate(lp.x, lp.y); ctx.scale(lp.s / LOCAL, lp.s / LOCAL); drawGore(ctx, sc.death); ctx.restore(); }
      drawShooter(ctx, cam, fl.loser, t, rim, sc.death);
      ctx.save(); ctx.translate(lp.x, lp.y); ctx.scale(lp.s / LOCAL, lp.s / LOCAL);
      if (sc.death) drawFlying(ctx, sc.death);
      drawPenUfo(ctx, fl.t, { x: 0, y: 0, h: 2.3 * SIZE[fl.loser.char] * LOCAL });
      ctx.restore();
    } });
  }
  items.sort((a, c) => c.z - a.z);
  for (const it of items) it.draw();
  // el disparo del árbitro
  if (sc.ref.aim && muzzle && victim && rp) drawPlasma(ctx, muzzle, victim, sc.ref.aim.shot, rp.s / LOCAL, t);
  ctx.restore();
  // sangre en la pantalla, destello y viñeta
  if (sc.death) drawPenScreenBlood(ctx, sc.death.screenBlood, cam.w, cam.h);
  if (sc.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${sc.flash * 0.45})`; ctx.fillRect(0, 0, cam.w, cam.h); }
  const vg = ctx.createRadialGradient(cam.w / 2, cam.h * 0.55, Math.min(cam.w, cam.h) * 0.45, cam.w / 2, cam.h * 0.55, Math.max(cam.w, cam.h) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, cam.w, cam.h);
}
// El árbitro solo, en su capa (que va detrás del lienzo principal), con toda la resolución de la pantalla.
// scale: cuántos px de esta capa hay por cada px del lienzo principal (las coordenadas de la cámara son las de ese lienzo).
export function drawBasketRefereeLayer(ctx: CanvasRenderingContext2D, sc: BasketScene, scale: number) {
  const cam = sc.cam;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const rp = project(cam, [sc.ref.x, 0, sc.ref.z]); if (!rp) return;
  const sh = sc.shooter, f = sh ? project(cam, [sh.x, 0, sh.z]) : null, victim: P2 | null = f && sh ? [f.x, f.y - 2.3 * SIZE[sh.char] * f.s * 0.55] : null;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (sc.shake > 0) ctx.translate((Math.random() - 0.5) * sc.shake * 14, (Math.random() - 0.5) * sc.shake * 14);
  drawReferee(ctx, rp.x, rp.y, rp.s, { to: sc.ref.aim ? victim : null, k: sc.ref.aim?.k ?? 0 }, victim ? victim[0] : rp.x + 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// La pelota sale de las manos en este momento del lanzamiento.
export const RELEASE_K = SHOOT_RELEASE;
export const charColor = (c: CharId) => CHARS[c].color;
export { type Spot };
