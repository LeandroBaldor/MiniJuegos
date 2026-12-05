// Cómo se ve Kombat Basket. La cancha es 3D (en metros, ver kombatBasket.ts) y se proyecta con una cámara que se
// acomoda a cada uno de los seis lugares: de costado y un poco desde atrás del que tira (en tres cuartos, como el arco
// de Kombat Penales), así se ve al luchador lanzando hacia el aro desde ese sector. El tablero y el aro son 3D: desde
// la derecha se ven del otro lado, sin espejar nada. Atrás va el fondo pintado del mismo escenario de Kombat Penales
// y encima la cancha de básquet con los colores de ese escenario. Los luchadores, el árbitro, las muertes, la sangre
// y el ovni son los de Kombat Penales (se dibujan con sus mismas funciones, en un marco local de 160 px por metro).
import { CHARS, SIZE, type CharId, type StageId } from './kombat';
import { BALL_R, BOARD, CORNER_X, HOOP, SPOTS, THREE_R, hoopDir, type Spot, type SpotId, type V3 } from './kombatBasket';
import { type PenMatch } from './kombatPenalties';
import { REF_ART } from './kombatPenaltiesArt';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { BODY_SCALE, SHOOT_RELEASE, drawFighterLit, drawFighterShape, fighterDeathPose, idleFighter } from './kombatFighters';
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
// Los puntos que tienen que entrar en la pantalla para un lugar (el que tira, el aro con el tablero y el árbitro).
export function framePoints(spot: { x: number; z: number }, char: CharId, ref: V3): V3[] {
  const tall = 2.3 * SIZE[char] * 1.4 + 0.5, mid: V3 = [(spot.x + HOOP.x) / 2, 4.5, (spot.z + HOOP.z) / 2];
  const around = (x: number, z: number, h: number, r: number): V3[] => [[x - r, 0, z - r], [x + r, 0, z + r], [x - r, h, z + r], [x + r, h, z - r], [x + r, 0, z - r], [x - r, 0, z + r]]; // (el ancho del cuerpo también)
  return [...around(spot.x, spot.z, tall, 0.75), [HOOP.x - BOARD.half, BOARD.top + 0.25, BOARD.z], [HOOP.x + BOARD.half, BOARD.top + 0.25, BOARD.z], [HOOP.x, 0, HOOP.z + 0.9], mid, ...around(ref[0], ref[2], 3.1, 0.7)];
}
// Dónde se para el árbitro: al costado del aro, del lado contrario al que tira (así no tapa el tiro).
export const refSpot = (spot: { side: number }): V3 => [spot.side === 0 ? 2.6 : -2.6, 0, 0.75];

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
  // la cancha: tablones a lo largo, la pintura, las líneas
  f.save();
  if (polyPath(f, cam, [[-7.5, 0, 0], [7.5, 0, 0], [7.5, 0, 14], [-7.5, 0, 14]])) {
    f.globalAlpha = 0.72; f.fillStyle = P.a; f.fill(); f.clip();
    f.globalAlpha = 0.32; for (let i = -15; i < 15; i++) { if (i % 2) continue; f.fillStyle = lighten(P.b, 0.12); polyPath(f, cam, [[i * 0.5, 0, 0], [(i + 1) * 0.5, 0, 0], [(i + 1) * 0.5, 0, 14], [i * 0.5, 0, 14]]); f.fill(); }
    f.globalAlpha = 0.28; f.fillStyle = P.glow; polyPath(f, cam, [[-2.45, 0, 0], [2.45, 0, 0], [2.45, 0, 5.8], [-2.45, 0, 5.8]]); f.fill(); // la pintura
    f.globalAlpha = 0.1; f.fillStyle = P.glow; polyPath(f, cam, threeLine()); f.fill(); // adentro de la línea de triples
  }
  f.restore();
  f.globalAlpha = 1; f.lineJoin = 'round'; f.lineCap = 'round';
  const lw = Math.max(1.5, cam.f * 0.05 / Math.max(1, toCam(cam, [0, 0, 5])[2]));
  f.strokeStyle = alpha(P.line, 0.92); f.lineWidth = lw;
  line(f, cam, [[-7.5, 0, 0], [7.5, 0, 0], [7.5, 0, 14], [-7.5, 0, 14], [-7.5, 0, 0]]);
  line(f, cam, [[-2.45, 0, 0], [-2.45, 0, 5.8], [2.45, 0, 5.8], [2.45, 0, 0]]);
  line(f, cam, floorArc(0, 5.8, 1.8, -Math.PI / 2, Math.PI / 2));
  line(f, cam, threeLine());
  line(f, cam, floorArc(HOOP.x, HOOP.z, 1.25, -Math.PI / 2, Math.PI / 2, 24));
  line(f, cam, floorArc(0, 14, 1.8, Math.PI / 2, Math.PI * 1.5));
  f.globalCompositeOperation = 'lighter'; f.strokeStyle = alpha(P.glow, 0.18); f.lineWidth = lw * 3; line(f, cam, threeLine()); f.globalCompositeOperation = 'source-over';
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
    if (c && !off) { f.fillStyle = on ? '#fff' : alpha(P.line, 0.85); f.font = `900 ${Math.max(10, c.s * 0.34)}px system-ui, sans-serif`; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText(String(s.value), c.x, c.y); } // (lo que vale ese lugar: 1, 2, 3 o 4)
  }
  // la sombra del tablero y el pie del aro
  f.fillStyle = 'rgba(0,0,0,0.28)'; polyPath(f, cam, [[-1.0, 0, 1.25], [1.0, 0, 1.25], [1.2, 0, 0.4], [-1.2, 0, 0.4]]); f.fill();
  f.fillStyle = 'rgba(0,0,0,0.45)'; polyPath(f, cam, [[-STAND.base.x - 0.12, 0, STAND.base.z0 - 0.1], [STAND.base.x + 0.12, 0, STAND.base.z0 - 0.1], [STAND.base.x + 0.12, 0, STAND.base.z1 + 0.12], [-STAND.base.x - 0.12, 0, STAND.base.z1 + 0.12]]); f.fill();
  // se funde arriba (en el horizonte) con el fondo pintado
  const g = f.createLinearGradient(0, hy, 0, hy + h * 0.16); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = g; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.96; ctx.drawImage(fc, 0, 0); ctx.globalAlpha = 1;
}
// La línea de triples: rectas en las esquinas y el arco.
function threeLine(): V3[] {
  const zc = HOOP.z + Math.sqrt(THREE_R * THREE_R - CORNER_X * CORNER_X), a = Math.asin(CORNER_X / THREE_R);
  return [[-CORNER_X, 0, 0], [-CORNER_X, 0, zc], ...floorArc(HOOP.x, HOOP.z, THREE_R, -a, a, 60), [CORNER_X, 0, zc], [CORNER_X, 0, 0]];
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

// ---------------------------------------------------------------- El aro, la red y el tablero
// Como la referencia del usuario (un aro de pie): tablero de vidrio con marco negro y los soportes negros que se ven a
// través del vidrio, el cuadrado blanco con borde negro, aro naranja-rojo, red de rombos blanca, azul y roja, y el pie:
// un poste negro con articulaciones, un brazo en diagonal y una base negra en el piso con ruedas rojas.
const RIM_N = 32, NET_N = 16, NET_RINGS = 4;
const NET_R = [1, 0.88, 0.76, 0.66], NET_Y = [0, 0.19, 0.38, 0.58];
const NET_COLORS = ['#f8fafc', '#2563eb', '#dc2626']; // de arriba a abajo (blanca, azul, roja)
export const STAND = { z: 0.62, base: { x: 0.62, z0: -0.05, z1: 0.95, h: 0.3 } }; // el poste y la base (detrás del tablero)
interface NetState { t: number; power: number } // desde cuándo se mueve la red y cuánto (1: entró limpia)
function netPoint(i: number, ring: number, net: NetState | null, rimShake: number, time: number): V3 {
  const a = ((i + (ring % 2) * 0.5) / NET_N) * TAU, w = ring / (NET_RINGS - 1), rr = HOOP.r * NET_R[ring], yy = HOOP.y - NET_Y[ring];
  let dy = 0, dr = 0, dx = 0;
  if (net && net.t >= 0 && net.t < 2.5) { const e = Math.exp(-net.t * 3.2), wv = Math.sin(net.t * 15) * e; dy = -net.power * 0.3 * w * (net.t < 0.15 ? net.t / 0.15 : 1) * Math.exp(-net.t * 2.4) + wv * 0.06 * w; dr = -0.06 * w * net.power * e; dx = wv * 0.04 * w; }
  const sway = Math.sin(time * 1.3 + i) * 0.008 * w + Math.sin(rimShake * 30) * Math.exp(-rimShake * 5) * 0.04 * w;
  return [HOOP.x + Math.sin(a) * (rr + dr) + dx + sway, yy + dy, HOOP.z + Math.cos(a) * (rr + dr)];
}
// front: la mitad de adelante (más cerca de la cámara) o la de atrás.
function drawHoop(ctx: CanvasRenderingContext2D, cam: Cam, stage: StageId, front: boolean, net: NetState | null, rimShake: number, time: number) {
  const c = project(cam, [HOOP.x, HOOP.y, HOOP.z]); if (!c) return;
  const camC = toCam(cam, [HOOP.x, HOOP.y, HOOP.z])[2], isFront = (p: V3) => toCam(cam, p)[2] < camC;
  const shake = Math.sin(rimShake * 38) * Math.exp(-rimShake * 6) * 0.012;
  // la red: hilos en rombos, cada franja de su color (con un borde oscuro finito para que se lea sobre cualquier fondo)
  ctx.lineCap = 'round';
  const seg = (a: V3, b: V3, col: string) => { const pa = project(cam, a), pb = project(cam, b); if (!pa || !pb) return; const wd = Math.max(1, c.s * 0.016);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = wd * 1.8; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke(); };
  for (let ring = 0; ring < NET_RINGS - 1; ring++) for (let i = 0; i < NET_N; i++) for (const di of [0, 1]) {
    const a = netPoint(i, ring, net, rimShake, time), b = netPoint((i + di - (ring % 2 ? 0 : 1) + NET_N) % NET_N, ring + 1, net, rimShake, time);
    if (isFront([(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]) !== front) continue;
    seg(a, b, NET_COLORS[ring]);
  }
  // el aro: tubo naranja-rojo con sombra abajo y brillo arriba
  const rimPts: (Proj | null)[] = []; for (let i = 0; i <= RIM_N; i++) { const a = (i / RIM_N) * TAU; rimPts.push(project(cam, [HOOP.x + Math.sin(a) * HOOP.r, HOOP.y + shake * Math.sin(a * 2), HOOP.z + Math.cos(a) * HOOP.r])); }
  for (const [wd, col, dy] of [[0.06, '#5a1405', 0.012], [0.042, '#e8380f', 0], [0.022, '#ff6a2b', -0.006], [0.008, '#ffd0b0', -0.012]] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, c.s * wd); ctx.beginPath(); let pen = false;
    for (let i = 0; i < RIM_N; i++) {
      const a = ((i + 0.5) / RIM_N) * TAU, mid: V3 = [HOOP.x + Math.sin(a) * HOOP.r, HOOP.y, HOOP.z + Math.cos(a) * HOOP.r];
      const p0 = rimPts[i], p1 = rimPts[i + 1]; if (!p0 || !p1 || isFront(mid) !== front) { pen = false; continue; }
      const o = dy * c.s; if (!pen) ctx.moveTo(p0.x, p0.y + o); ctx.lineTo(p1.x, p1.y + o); pen = true;
    }
    ctx.stroke();
  }
  // los ganchitos de la red, abajo del aro (de adelante)
  if (front) for (let i = 0; i < NET_N; i += 2) { const a = (i / NET_N) * TAU, p = project(cam, [HOOP.x + Math.sin(a) * HOOP.r, HOOP.y - 0.03, HOOP.z + Math.cos(a) * HOOP.r]); if (p && isFront([HOOP.x + Math.sin(a) * HOOP.r, HOOP.y, HOOP.z + Math.cos(a) * HOOP.r])) { ctx.fillStyle = '#9a2a0a'; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, c.s * 0.018), 0, TAU); ctx.fill(); } }
  void stage;
}
function drawBoard(ctx: CanvasRenderingContext2D, cam: Cam, stage: StageId, boardHit: number) {
  const P = PITCH[stage], c = project(cam, [HOOP.x, (BOARD.bottom + BOARD.top) / 2, BOARD.z]); if (!c) return;
  const x0 = HOOP.x - BOARD.half, x1 = HOOP.x + BOARD.half, y0 = BOARD.bottom, y1 = BOARD.top, z = BOARD.z, zb = z - 0.05;
  const tube = (a: V3, b: V3, wd: number, col: string, hi = true) => { const pa = project(cam, a), pb = project(cam, b); if (!pa || !pb) return; const w = Math.max(2, ((pa.s + pb.s) / 2) * wd);
    ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    if (hi) { ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = Math.max(1, w * 0.25); ctx.beginPath(); ctx.moveTo(pa.x - w * 0.2, pa.y); ctx.lineTo(pb.x - w * 0.2, pb.y); ctx.stroke(); } };
  const knob = (p: V3, r: number) => { const q = project(cam, p); if (!q) return; ctx.fillStyle = '#26282d'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(2, q.s * r), 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(q.x - q.s * r * 0.3, q.y - q.s * r * 0.3, Math.max(1, q.s * r * 0.35), 0, TAU); ctx.fill(); };
  // la base: caja negra redondeada en el piso, con ruedas rojas adelante
  const B = STAND.base, top = B.h;
  const face = (pts: V3[], col: string) => { if (polyPath(ctx, cam, pts)) { ctx.fillStyle = col; ctx.fill(); } };
  face([[-B.x, 0, B.z0], [B.x, 0, B.z0], [B.x, top, B.z0], [-B.x, top, B.z0]], '#141518');
  face([[-B.x, 0, B.z0], [-B.x, 0, B.z1], [-B.x, top * 0.8, B.z1], [-B.x, top, B.z0]], '#1b1d21');
  face([[B.x, 0, B.z0], [B.x, 0, B.z1], [B.x, top * 0.8, B.z1], [B.x, top, B.z0]], '#1b1d21');
  face([[-B.x, top, B.z0], [B.x, top, B.z0], [B.x, top * 0.8, B.z1], [-B.x, top * 0.8, B.z1]], '#2a2d33');
  face([[-B.x, 0, B.z1], [B.x, 0, B.z1], [B.x, top * 0.8, B.z1], [-B.x, top * 0.8, B.z1]], '#0e0f11');
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = Math.max(1, c.s * 0.012); line(ctx, cam, [[-B.x, top * 0.8, B.z1], [B.x, top * 0.8, B.z1]]);
  for (const sx of [-1, 1]) { // las ruedas rojas
    const w = project(cam, [sx * (B.x - 0.02), 0.12, B.z1 - 0.12]); if (!w) continue; const r = w.s * 0.12;
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(w.x, w.y, r * 0.75, r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d61f1f'; ctx.beginPath(); ctx.ellipse(w.x, w.y, r * 0.55, r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff7a7a'; ctx.beginPath(); ctx.ellipse(w.x - r * 0.15, w.y - r * 0.25, r * 0.15, r * 0.25, 0, 0, TAU); ctx.fill();
  }
  // el poste con sus articulaciones, el brazo en diagonal y la pieza que sostiene el tablero
  const pz = STAND.z;
  tube([0, top * 0.6, B.z0 + 0.12], [0, 1.25, pz], 0.06, '#1d1f24');
  tube([0, top * 0.9, pz], [0, y0 + 0.3, pz], 0.1, '#1a1c20');
  knob([0, 1.25, pz], 0.06); knob([0, 2.0, pz], 0.055);
  tube([0, y0 + 0.25, pz], [0, y0 + 0.25, zb], 0.08, '#1a1c20');
  tube([0, y0 + 0.75, pz], [0, y0 + 0.75, zb], 0.07, '#1a1c20');
  // detrás del vidrio: los soportes negros (dos barras y la V), que se ven a través
  const sq = { x: 0.43, y0: HOOP.y + 0.16, y1: HOOP.y + 0.72 };
  tube([-0.3, y1 - 0.06, zb], [-0.3, sq.y1, zb], 0.07, '#121316', false); tube([0.3, y1 - 0.06, zb], [0.3, sq.y1, zb], 0.07, '#121316', false);
  // el vidrio, con reflejos
  const flash = Math.max(0, 1 - boardHit * 4);
  face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], `rgba(214,228,240,${0.2 + flash * 0.25})`);
  ctx.save(); if (polyPath(ctx, cam, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]])) { ctx.clip(); const g = ctx.createLinearGradient(c.x - c.s, c.y - c.s * 0.7, c.x + c.s, c.y + c.s * 0.7); g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.14)'); g.addColorStop(0.58, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, cam.w, cam.h); } ctx.restore();
  // el cuadrado: blanco ancho con borde negro, y adentro la V negra del soporte
  ctx.lineJoin = 'miter';
  const sqPts: V3[] = [[-sq.x, sq.y0, z], [sq.x, sq.y0, z], [sq.x, sq.y1, z], [-sq.x, sq.y1, z]];
  ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = Math.max(3, c.s * 0.11); polyPath(ctx, cam, sqPts); ctx.stroke();
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = Math.max(2, c.s * 0.07); polyPath(ctx, cam, sqPts); ctx.stroke();
  ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = Math.max(2, c.s * 0.07);
  polyPath(ctx, cam, [[-sq.x + 0.08, sq.y1 - 0.08, zb + 0.02], [sq.x - 0.08, sq.y1 - 0.08, zb + 0.02], [0.12, sq.y0 + 0.07, zb + 0.02], [-0.12, sq.y0 + 0.07, zb + 0.02]]); ctx.stroke();
  // el marco negro del tablero (grueso, con un brillo arriba y un filo del color del escenario)
  const fw = 0.075, outer: V3[] = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], inner: V3[] = [[x0 + fw, y0 + fw, z], [x1 - fw, y0 + fw, z], [x1 - fw, y1 - fw, z], [x0 + fw, y1 - fw, z]];
  const o = clipPoly(cam, outer), i2 = clipPoly(cam, inner);
  if (o.length > 2 && i2.length > 2) {
    ctx.beginPath(); o.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); i2.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    const g = ctx.createLinearGradient(0, o[2][1], 0, o[0][1]); g.addColorStop(0, '#3a3d44'); g.addColorStop(0.12, '#121316'); g.addColorStop(1, '#08090a');
    ctx.fillStyle = g; ctx.fill('evenodd');
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(P.glow, 0.22 + flash * 0.5); ctx.lineWidth = Math.max(1, c.s * 0.02); polyPath(ctx, cam, outer); ctx.stroke(); ctx.restore();
  // la pieza que une el aro con el tablero
  const pl = (a: V3[]) => face(a, '#1b1c20');
  pl([[HOOP.x - 0.13, HOOP.y - 0.1, z + 0.01], [HOOP.x + 0.13, HOOP.y - 0.1, z + 0.01], [HOOP.x + 0.13, HOOP.y + 0.04, z + 0.01], [HOOP.x - 0.13, HOOP.y + 0.04, z + 0.01]]);
  tube([HOOP.x, HOOP.y - 0.02, z + 0.01], [HOOP.x, HOOP.y - 0.02, HOOP.z - HOOP.r], 0.05, '#c2300b', false);
  tube([HOOP.x, HOOP.y - 0.1, z + 0.01], [HOOP.x, HOOP.y - 0.02, HOOP.z - HOOP.r * 0.85], 0.03, '#8f2408', false);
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
}
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
// Cuánto salta cada uno (los grandotes, menos) en el momento k del lanzamiento.
export const jumpOf = (char: CharId, k: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.36) / 0.56))) * 0.42 / Math.pow(SIZE[char], 0.6);
function facingOf(cam: Cam, v: ShooterView): 1 | -1 {
  if (v.facing) return v.facing;
  const a = project(cam, [v.x, 1, v.z]), b = project(cam, [HOOP.x, HOOP.y, HOOP.z]);
  return a && b && b.x < a.x ? -1 : 1;
}
function fighterOf(cam: Cam, v: ShooterView) {
  const f = idleFighter(v.char); f.facing = facingOf(cam, v); f.action = v.action === 'idle' ? 'idle' : v.action; f.actionT = v.actionT;
  return f;
}
// Dónde están las manos (la pelota va entre las dos) en la pantalla.
const HELD_R = 0.25; // (en unidades del cuerpo del luchador: medio ancho de los brazos)
function handsAt(cam: Cam, v: ShooterView, t: number): { x: number; y: number; s: number; r: number } | null {
  const feet = project(cam, [v.x, 0, v.z]); if (!feet) return null;
  const f = fighterOf(cam, v), pose = fighterDeathPose(f, t), S = feet.s * BODY_SCALE * SIZE[v.char];
  const hx = (pose.arms[0][2][0] + pose.arms[1][2][0]) / 2, hy = (pose.arms[0][2][1] + pose.arms[1][2][1]) / 2;
  const jump = v.action === 'shoot' ? jumpOf(v.char, v.actionT) : 0;
  const r = HELD_R * S; // el radio de la pelota en las manos: el ancho de los brazos de ese luchador
  return { x: feet.x + (hx + HELD_R * 0.2) * S * f.facing, y: feet.y + (hy - HELD_R * 0.1) * S - jump * feet.s, s: feet.s, r };
}
function drawShooter(ctx: CanvasRenderingContext2D, cam: Cam, v: ShooterView, t: number, rim: string, death: PenMatch | null) {
  const feet = project(cam, [v.x, 0, v.z]); if (!feet) return;
  const k = feet.s / LOCAL, f = fighterOf(cam, v), jump = v.action === 'shoot' ? jumpOf(v.char, v.actionT) : 0, h = 2.3 * SIZE[v.char] * LOCAL;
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
export function drawGore(ctx: CanvasRenderingContext2D, m: PenMatch) {
  for (const st of m.gore.stains) {
    const a = 0.85, r = st.r * Math.min(1, st.t * 8 + 0.3);
    const g = ctx.createRadialGradient(st.x - r * 0.15, st.y - r * 0.1, 0, st.x, st.y, r * 1.2); g.addColorStop(0, `rgba(112,12,25,${a})`); g.addColorStop(0.55, `rgba(66,3,12,${a})`); g.addColorStop(1, `rgba(30,1,7,${a * 0.85})`);
    ctx.fillStyle = g; ctx.beginPath();
    for (let k = 0; k < 25; k++) { const ang = (k / 25) * TAU, rr = r * (0.8 + Math.sin(st.seed * 7 + k * 3.1) * 0.17); ctx.lineTo(st.x + Math.cos(ang) * rr, st.y + Math.sin(ang) * rr * 0.4); }
    ctx.closePath(); ctx.fill();
  }
}
export function drawFlying(ctx: CanvasRenderingContext2D, m: PenMatch) {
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

// Todo lo que va en el lienzo principal: el árbitro, el tablero, el aro, la pelota, el luchador y las muertes, de atrás
// para adelante (según la profundidad en la cámara).
export function drawBasket(ctx: CanvasRenderingContext2D, sc: BasketScene, refLayer = false) {
  const cam = sc.cam, rim = THEMES[sc.stage].light, t = sc.time;
  ctx.save();
  if (sc.shake > 0) ctx.translate((Math.random() - 0.5) * sc.shake * 14, (Math.random() - 0.5) * sc.shake * 14);
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  const depth = (p: V3) => toCam(cam, p)[2];
  const hoopZ = depth([HOOP.x, HOOP.y, HOOP.z]);
  items.push({ z: depth([HOOP.x, 2.2, BOARD.z - 0.5]), draw: () => drawBoard(ctx, cam, sc.stage, sc.boardHit) });
  items.push({ z: hoopZ + 0.05, draw: () => drawHoop(ctx, cam, sc.stage, false, sc.net, sc.rimShake, t) });
  items.push({ z: hoopZ - 0.05, draw: () => drawHoop(ctx, cam, sc.stage, true, sc.net, sc.rimShake, t) });
  // el árbitro
  const rp = project(cam, [sc.ref.x, 0, sc.ref.z]);
  let muzzle: P2 | null = null, victim: P2 | null = null;
  const sh = sc.shooter, shFeet = sh ? project(cam, [sh.x, 0, sh.z]) : null;
  if (shFeet && sh) victim = [shFeet.x, shFeet.y - 2.3 * SIZE[sh.char] * shFeet.s * 0.55];
  // (con refLayer, el árbitro va en su propia capa de alta resolución, detrás: acá solo se calcula la punta del arma)
  if (rp) items.push({ z: rp.z, draw: () => { muzzle = drawReferee(ctx, rp.x, rp.y, rp.s, { to: sc.ref.aim ? victim : null, k: sc.ref.aim?.k ?? 0 }, victim ? victim[0] : rp.x + 1, !refLayer); } });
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
    const hands = handsAt(cam, sh, t);
    let bx = 0, by = 0, br = 0, bz = shFeet ? shFeet.z - 0.02 : 0, spin = 0, ground: Proj | null = null;
    if (b.mode === 'held' && hands) { bx = hands.x; by = hands.y; br = hands.r; }
    else if (b.mode === 'free') {
      const p = project(cam, b.p); ground = project(cam, [b.p[0], 0, b.p[2]]);
      if (p) {
        bx = p.x; by = p.y; br = BALL_R * p.s; bz = p.z; spin = b.spin;
        if (hands && b.blend < 1) { bx = lerp(hands.x, p.x, b.blend); by = lerp(hands.y, p.y, b.blend); bz = Math.min(bz, shFeet ? shFeet.z - 0.02 : bz); }
        if (hands && b.size < 1) br = lerp(hands.r, br, b.size); // de la medida de las manos a la de la cancha, de a poco
      }
    }
    if (br > 0) {
      if (ground && b.mode === 'free') { const hgt = Math.max(0, b.p[1] - BALL_R); items.push({ z: ground.z + 0.3, draw: () => { ctx.fillStyle = `rgba(0,0,0,${0.35 / (1 + hgt)})`; ctx.beginPath(); ctx.ellipse(ground!.x, ground!.y, BALL_R * ground!.s * (1.2 + hgt * 0.15), BALL_R * ground!.s * 0.4, 0, 0, TAU); ctx.fill(); } }); }
      items.push({ z: bz, draw: () => drawBasketball(ctx, bx, by, br, spin) });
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
