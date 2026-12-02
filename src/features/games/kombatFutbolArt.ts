// Cómo se ve Kombat Football (copia adaptada de kombatBasketArt.ts). La cancha es 3D (en metros) y se proyecta con
// una cámara que se acomoda a cada uno de los 12 lugares: de costado y un poco desde atrás del que patea, mirando al
// arco (al medio, casi de frente). Atrás va el fondo pintado del escenario y encima la cancha con solo las líneas de
// fútbol. El arco de fútbol con su red (drawGoal), el arquero (drawKeeper, el mismo luchador que el rival), la pelota
// en los pies y la patada. Sin árbitro, sin muertes y sin el ovni. Los luchadores se dibujan con las funciones de
// Kombat Penales, en un marco local de 160 px por metro.
import { CHARS, SIZE, type CharId, type StageId } from './kombat';
import { BALL_R, HOOP, hoopDir, type Spot, type V3 } from './kombatBasket';
import { ARC_R, BIG, CENTER_R, FIELD_HW, FIELD_LEN, FULL, F_SPOTS, FIG, GOAL, KEEPER_Z, PEN_SPOT, POST_X, SMALL, ballAtFeet, keeperAt, loftHeight, type Dir, type KeeperPlan } from './kombatFutbol';
// Una z del marco del arco de arriba llevada a la punta end (0 arriba, 1 abajo).
const wz = (z: number, end: Dir) => (end ? FULL - z : z);
const mirrorPose = (p: CamPose, d: Dir): CamPose => (d ? { pos: [p.pos[0], p.pos[1], FULL - p.pos[2]], target: [p.target[0], p.target[1], FULL - p.target[2]] } : p);
import { drawBall as drawSoccerBall } from './kombatPenaltiesArt';
import { type PenMatch } from './kombatPenalties';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { SHOOT_RELEASE, drawFighterLit, drawFighterShape, idleFighter } from './kombatFighters';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import { drawPenDeath, drawPenDeathAtmosphere } from './kombatPenDeathsArt';
import { drawPenBlood, drawPenGib, drawPenProfileSkeleton, drawPenScreenBlood } from './kombatPenGoreArt';
import { drawPenStomp } from './kombatPenStomp';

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
// La cámara para un lugar: de costado (del lado de la cancha) y un poco desde atrás del que tiene la pelota. Con efecto
// de lejanía bien exagerado: lejos del arco va baja y pegada al jugador (el arco se ve chiquito, allá al fondo) y a
// medida que se acerca se levanta y se aleja del jugador (el arco crece).
export const farOf = (spot: { x: number; z: number }) => Math.max(0, Math.min(1, (Math.hypot(spot.x, spot.z - GOAL.z) - 7.5) / 12.5));
// defend: cuando la persona defiende, la cámara va más alta y más atrás (para ver a sus defensores).
// dir: hacia qué arco mira (se arma como para el de arriba y se da vuelta).
export function camPoseFor(spot0: { x: number; z: number; side?: number }, defend = false, dir: Dir = 0): CamPose {
  const spot = { x: spot0.x, z: wz(spot0.z, dir) };
  return mirrorPose(camPoseUp(spot, defend), dir);
}
function camPoseUp(spot: { x: number; z: number }, defend: boolean): CamPose {
  const [dx, dz] = hoopDir(spot), center = Math.abs(spot.x) < 0.5, far = defend ? Math.min(0.25, farOf(spot)) : farOf(spot); // (de frente al arco)
  let nx = -dz, nz = dx; if (nz < 0 || (Math.abs(nz) < 1e-6 && nx > 0)) { nx = -nx; nz = -nz; } // hacia la cancha (al centro, a la izquierda)
  if (center) { nx = -1; nz = 0; }
  const back = lerp(center ? 4.8 : 3.6, 1.7, far), side = lerp(center ? 3.0 : 4.8, 0.9, far), hgt = lerp(2.5, 1.25, far), dist = Math.hypot(HOOP.x - spot.x, HOOP.z - spot.z);
  const pos: V3 = [spot.x - dx * back + nx * side, hgt, spot.z - dz * back + nz * side];
  const target: V3 = [spot.x + dx * dist * lerp(0.5, 0.8, far), lerp(2.0, 1.05, far), spot.z + dz * dist * lerp(0.5, 0.8, far)];
  return { pos, target };
}
// El saque del medio: desde atrás y arriba del que saca, para que se vean la línea del medio, el círculo y los equipos.
export function kickoffPose(dir: Dir = 0): CamPose {
  return mirrorPose({ pos: [-4.5, 5.2, FIELD_LEN + 6.5], target: [0.5, 0.4, FIELD_LEN - 7] }, dir);
}
// Defendiendo: desde atrás y arriba del defensor que maneja la persona (mirando hacia donde ataca ella: los rivales
// vienen de frente). Cerca de su arco, la cámara se queda detrás del arco para que se vea. También sirve para seguir
// la pelota en un pase (view: hacia qué arco se mira).
export function defendPose(d: { x: number; z: number }, view: Dir = 0): CamPose {
  const z = wz(d.z, view), camZ = Math.min(FULL + 6, z + 9); // (en el marco de quien mira hacia el arco de arriba)
  return mirrorPose({ pos: [d.x * 0.55 - 2.4, 6.2, camZ], target: [d.x * 0.85, 0.4, z - 5.5] }, view);
}
// Lo que tiene que entrar en esa cámara: una buena parte de la cancha alrededor (12 m de ancho, de 11 m adelante a 2
// atrás) y, cerca del arco propio, el arco.
export function defendPoints(d: { x: number; z: number }, view: Dir = 0, extra: { x: number; z: number }[] = []): V3[] {
  const z = wz(d.z, view), pts: V3[] = [[d.x - 6, 0, z - 11], [d.x + 6, 0, z - 11], [d.x - 4, 0, z + 2], [d.x + 4, 0, z + 2], [d.x, 2.2, z]];
  for (const e of extra) { const ez = wz(e.z, view); pts.push([e.x - 0.6, 0, ez], [e.x + 0.6, 2, ez]); }
  if (z > FULL - 14) pts.push([-POST_X - 0.4, GOAL.h + 0.3, FULL - GOAL.z], [POST_X + 0.4, GOAL.h + 0.3, FULL - GOAL.z], [0, 0, FULL - KEEPER_Z]); // (su arco, abajo)
  if (z < 17) pts.push([-POST_X - 0.4, GOAL.h + 0.3, GOAL.z], [POST_X + 0.4, GOAL.h + 0.3, GOAL.z], [0, 0, KEEPER_Z]); // (el arco que ataca, arriba: cerca, que se vea)
  return pts.map(p => [p[0], p[1], wz(p[2], view)] as V3);
}
// La vista horizontal (de costado, como en la tele): la cámara al costado de la cancha, alta, mirando a lo ancho. La
// cancha queda acostada: el arco de arriba (z = 0, adonde ataca la persona) a la derecha y el de abajo (el suyo) a la
// izquierda. Sigue a la pelota a lo largo y siempre encuadra un tramo fijo de cancha (SIDE_WIN metros para cada lado):
// los jugadores no se achican. Cerca de una punta se ve ese arco entero.
export const SIDE_WIN = 10;
const sideZ = (z: number) => Math.max(SIDE_WIN - 2.6, Math.min(FULL - SIDE_WIN + 2.6, z));
export function sidePose(z: number): CamPose { const c = sideZ(z); return { pos: [FIELD_HW + 26, 18, c], target: [-1, 0, c] }; }
export function sidePoints(z: number): V3[] { const c = sideZ(z); return [[-FIELD_HW, 0, c - SIDE_WIN], [-FIELD_HW, 0, c + SIDE_WIN], [FIELD_HW + 0.6, 0, c - SIDE_WIN], [FIELD_HW + 0.6, 0, c + SIDE_WIN], [-FIELD_HW, 2.6, c]]; }
// El remate de la máquina hacia el arco de la persona: desde atrás de ese arco.
export function goalPose(ball: { x: number; z: number }, end: Dir): CamPose {
  const z = wz(ball.z, end);
  return mirrorPose({ pos: [ball.x * 0.3 - 1.5, 4.2, -6.5], target: [ball.x * 0.6, 0.9, Math.max(4, z - 2)] }, end);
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
  if (!Number.isFinite(x0 + x1 + y0 + y1)) { x0 = -1; x1 = 1; y0 = -1; y1 = 1; } // (ningún punto adelante de la cámara: un cuadro neutro, nunca valores inválidos)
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
// Los puntos que tienen que entrar en la pantalla para un lugar (el que tira, el arco y el arquero; ya no hay árbitro).
export function framePoints(spot0: { x: number; z: number }, char: CharId, dir: Dir = 0): V3[] {
  const spot = { x: spot0.x, z: wz(spot0.z, dir) };
  return framePointsUp(spot, char).map(p => [p[0], p[1], wz(p[2], dir)] as V3);
}
function framePointsUp(spot: { x: number; z: number }, char: CharId): V3[] {
  const tall = 2.3 * SIZE[char] * FIG * 1.2 + 0.3, far = farOf(spot), mid: V3 = [spot.x / 2, GOAL.h + 1.6 * (1 - far), (spot.z + GOAL.z) / 2];
  const around = (x: number, z: number, h: number, r: number): V3[] => [[x - r, 0, z - r], [x + r, 0, z + r], [x - r, h, z + r], [x + r, h, z - r], [x + r, 0, z - r], [x - r, 0, z + r]]; // (el ancho del cuerpo también)
  return [...around(spot.x, spot.z, tall, 0.6), [-POST_X - 0.2, GOAL.h + 0.3, GOAL.z], [POST_X + 0.2, GOAL.h + 0.3, GOAL.z], [0, 0, GOAL.z + 0.9], ...(far < 0.5 ? [mid] : []), ...around(0, KEEPER_Z, 2.0, 0.7)];
}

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
export function drawBasketBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, cam: Cam, selected: number | null, showSpots = true, blocked: { ids: number[]; color: string } | null = null) {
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
  const W = FIELD_HW, END = FULL; // (la cancha entera: los dos campos)
  if (polyPath(f, cam, [[-W, 0, 0], [W, 0, 0], [W, 0, END], [-W, 0, END]])) {
    f.globalAlpha = 0.72; f.fillStyle = P.a; f.fill(); f.clip();
    f.globalAlpha = 0.32; for (let i = -Math.ceil(W * 2); i < Math.ceil(W * 2); i++) { if (i % 2) continue; f.fillStyle = lighten(P.b, 0.12); polyPath(f, cam, [[i * 0.5, 0, 0], [(i + 1) * 0.5, 0, 0], [(i + 1) * 0.5, 0, END], [i * 0.5, 0, END]]); f.fill(); }
  }
  f.restore();
  f.globalAlpha = 1; f.lineJoin = 'round'; f.lineCap = 'round';
  const lw = Math.max(1.5, cam.f * 0.05 / Math.max(1, toCam(cam, [0, 0, 5])[2]));
  // las líneas de fútbol (blancas): el borde de la cancha, la línea del arco, el área chica, el área grande, el punto del
  // penal, la medialuna y el círculo de la mitad de cancha (sin las de básquet: ni la pintura, ni los triples, ni el semicírculo)
  const Z = GOAL.z;
  f.strokeStyle = 'rgba(255,255,255,0.95)'; f.lineWidth = lw * 1.15;
  line(f, cam, [[-W, 0, END], [-W, 0, 0], [W, 0, 0], [W, 0, END], [-W, 0, END]]);
  line(f, cam, [[-W, 0, FIELD_LEN], [W, 0, FIELD_LEN]]); // la línea del medio
  line(f, cam, floorArc(0, FIELD_LEN, CENTER_R, 0, TAU, 64)); // el círculo central
  f.fillStyle = 'rgba(255,255,255,0.95)'; if (polyPath(f, cam, floorArc(0, FIELD_LEN, 0.13, 0, TAU, 14))) f.fill(); // el punto del medio
  for (const e of [0, 1] as Dir[]) { // las dos áreas (la de arriba y la de abajo, espejadas)
    const M = (pts: V3[]) => pts.map(p => [p[0], p[1], wz(p[2], e)] as V3);
    f.strokeStyle = 'rgba(255,255,255,0.95)'; f.lineWidth = lw * 1.15;
    line(f, cam, M([[-SMALL.hw, 0, Z], [-SMALL.hw, 0, Z + SMALL.d], [SMALL.hw, 0, Z + SMALL.d], [SMALL.hw, 0, Z]]));
    line(f, cam, M([[-BIG.hw, 0, Z], [-BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z]]));
    line(f, cam, M([[-W, 0, Z], [W, 0, Z]]));
    line(f, cam, M(floorArc(0, Z + PEN_SPOT, ARC_R, -Math.PI / 2, Math.PI / 2, 40).filter(p => p[2] >= Z + BIG.d - 1e-6)));
    f.fillStyle = 'rgba(255,255,255,0.95)'; if (polyPath(f, cam, M(floorArc(0, Z + PEN_SPOT, 0.11, 0, Math.PI * 2, 14)))) f.fill();
    f.globalCompositeOperation = 'lighter'; f.strokeStyle = alpha(P.glow, 0.18); f.lineWidth = lw * 3; line(f, cam, M([[-BIG.hw, 0, Z], [-BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z + BIG.d], [BIG.hw, 0, Z]])); f.globalCompositeOperation = 'source-over';
    f.fillStyle = 'rgba(0,0,0,0.3)'; polyPath(f, cam, M([[-POST_X, 0, GOAL.z], [POST_X, 0, GOAL.z], [POST_X + 0.2, 0, GOAL.z - GOAL.depth], [-POST_X - 0.2, 0, GOAL.z - GOAL.depth]])); f.fill(); // la sombra del arco
  }
  // los lugares de las dos mitades (el elegido brilla)
  if (showSpots) for (const s of F_SPOTS) {
    const on = s.id === selected, off = !!blocked && blocked.ids.includes(s.id), ring = floorArc(s.x, s.z, on ? 0.5 : off ? 0.44 : 0.36, 0, TAU, 28);
    f.fillStyle = off ? alpha(blocked!.color, 0.6) : on ? alpha(P.glow, 0.45) : alpha(P.line, 0.16); polyPath(f, cam, ring); f.fill();
    f.strokeStyle = off ? lighten(blocked!.color, 0.25) : on ? lighten(P.glow, 0.4) : alpha(P.line, 0.6); f.lineWidth = lw * (on || off ? 1.6 : 0.9); line(f, cam, ring);
    if (off) { // una cruz en el piso: ese lugar ya tiene sus dos tiros
      f.strokeStyle = '#fff'; f.lineWidth = lw * 1.4; const k = 0.24;
      line(f, cam, [[s.x - k, 0, s.z - k], [s.x + k, 0, s.z + k]]); line(f, cam, [[s.x - k, 0, s.z + k], [s.x + k, 0, s.z - k]]);
    }
  }
  // se funde arriba (en el horizonte) con el fondo pintado
  const g = f.createLinearGradient(0, hy, 0, hy + h * 0.16); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = g; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.96; ctx.drawImage(fc, 0, 0); ctx.globalAlpha = 1;
}
let layerCanvas: HTMLCanvasElement | null = null;
function layer(w: number, h: number) { layerCanvas ??= document.createElement('canvas'); if (layerCanvas.width !== w || layerCanvas.height !== h) { layerCanvas.width = w; layerCanvas.height = h; } return layerCanvas; }

// ---------------------------------------------------------------- (Sin árbitro ni muertes: no hay imágenes que cargar.)
const artListeners = new Set<() => void>();
export function preloadBasketArt() { /* (nada: el árbitro y el ovni ya no están) */ }
export function onBasketArtLoad(f: () => void) { artListeners.add(f); return () => { artListeners.delete(f); }; }

// ---------------------------------------------------------------- El arco (en vez del aro, la red de básquet y el tablero)
// Los palos y el travesaño blancos (con un filo del color del escenario) y la red atrás: hilos en cuadrícula que se inflan
// cuando entra la pelota (net) y los palos que vibran cuando pega (rimShake).
interface NetState { t: number; power: number } // desde cuándo se mueve la red y cuánto (1: entró limpia)
const NET_COLS = 14, NET_ROWS = 7;
// Un punto de la red de atrás (x a lo ancho, y en altura), con el bulto donde entró la pelota.
function netBack(x: number, y: number, net: NetState | null, hit: { x: number; y: number } | null, time: number, end: Dir = 0): V3 {
  const H = GOAL.h, D = GOAL.depth;
  let z = GOAL.z - D * (0.55 + 0.45 * (1 - y / H)); // (arriba la red va menos hacia atrás, como un arco de verdad)
  if (net && net.t >= 0 && net.t < 2.5) { const near = hit ? Math.exp(-(((x - hit.x) ** 2) + ((y - hit.y) ** 2)) / 1.6) : 0.6; z -= Math.sin(Math.min(1, net.t * 3.5) * Math.PI) * Math.exp(-net.t * 1.6) * 0.75 * net.power * near; }
  return [x + Math.sin(time * 1.1 + y * 3) * 0.006, y, wz(z, end)];
}
// back: la red (se dibuja detrás de lo que está adentro del arco); si no, los palos y el travesaño (adelante).
function drawGoal(ctx: CanvasRenderingContext2D, cam: Cam, stage: StageId, back: boolean, net: NetState | null, hit: { x: number; y: number } | null, rimShake: number, time: number, end: Dir = 0) {
  const hw = POST_X, H = GOAL.h, Z = wz(GOAL.z, end), c = project(cam, [0, H * 0.6, Z]); if (!c) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (back) {
    const P = (x: number, y: number) => netBack(x, y, net, hit, time, end);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1.2, c.s * 0.02);
    const pass = (col: string, wd: number) => {
      ctx.strokeStyle = col; ctx.lineWidth = wd;
      for (let i = 0; i <= NET_COLS; i++) { const x = -hw + (2 * hw * i) / NET_COLS; line(ctx, cam, Array.from({ length: NET_ROWS + 1 }, (_, k) => P(x, (H * k) / NET_ROWS))); }
      for (let k = 0; k <= NET_ROWS; k++) { const y = (H * k) / NET_ROWS; line(ctx, cam, Array.from({ length: NET_COLS + 1 }, (_, i) => P(-hw + (2 * hw * i) / NET_COLS, y))); }
      for (const x of [-hw, hw]) for (let k = 0; k <= NET_ROWS; k++) { const y = (H * k) / NET_ROWS; line(ctx, cam, [[x, y, Z], P(x, y)]); } // los costados
      for (let i = 0; i <= NET_COLS; i++) { const x = -hw + (2 * hw * i) / NET_COLS; line(ctx, cam, [[x, H, Z], P(x, H)]); } // el techo
      for (let k = 1; k <= 3; k++) { const d = k / 4; line(ctx, cam, [[-hw, H, Z + (P(-hw, H)[2] - Z) * d], [hw, H, Z + (P(hw, H)[2] - Z) * d]]); }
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
  char: CharId; x: number; z: number; action: 'idle' | 'run' | 'shoot' | 'celebrate' | 'sad' | 'keeper' | 'save'; actionT: number;
  facing?: 1 | -1; // si no viene, mira hacia el aro
  lift?: number; // salta (metros: el defensor que salta a bloquear)
  mark?: string; // una flechita arriba de la cabeza, de ese color (el defensor que maneja la persona)
  call?: boolean; // levanta la mano: está solo y pide la pelota
  dir?: Dir; // hacia qué arco ataca (para la pelota en los pies)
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
  mates?: ShooterView[]; defenders?: ShooterView[]; // los compañeros del que tiene la pelota y los defensores del rival
  keeper2?: KeeperView | null; // el otro arquero (en el otro arco)
  passLines?: { a: V3; b: V3 }[]; // los pases posibles a los que están solos (una línea de puntos verdes que sube y cae)
  goalEnd?: Dir; // el arco donde se patea (el de la red que se mueve)
}
// El arquero: t = segundos desde la patada (negativo: todavía no pateó); plan: lo que hace en este remate (null: esperando).
export interface KeeperView { char: CharId; x0: number; plan: KeeperPlan | null; t: number; mood: 'ready' | 'celebrate' | 'sad'; end?: Dir }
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
  const lift = v.action === 'run' ? Math.abs(Math.sin(t * 13)) * 0.12 : 0, p = ballAtFeet(v.x, v.z, lift, v.dir ?? 0);
  const pr = project(cam, p); if (!pr) return null;
  return { x: pr.x, y: pr.y, s: pr.s, r: BALL_R * pr.s, z: pr.z, ground: project(cam, [p[0], 0, p[2]]) };
}
function drawShooter(ctx: CanvasRenderingContext2D, cam: Cam, v: ShooterView, t: number, rim: string, death: PenMatch | null) {
  const feet = project(cam, [v.x, 0, v.z]); if (!feet) return;
  const k = (feet.s / LOCAL) * FIG, f = fighterOf(cam, v), jump = (v.lift ?? 0) / FIG, h = 2.3 * SIZE[v.char] * LOCAL; // (FIG: más chicos; salta solo el defensor que bloquea)
  if (v.lift) { f.action = 'save'; f.actionT = 0; } // (salta con los brazos arriba)
  ctx.save(); ctx.translate(feet.x, feet.y); ctx.scale(k, k);
  { const sh = Math.max(0.12, 0.42 - jump * 0.25); ctx.fillStyle = `rgba(0,0,0,${sh})`; ctx.beginPath(); ctx.ellipse(0, 0, 0.5 * h * 0.45, 0.12 * h * 0.45, 0, 0, TAU); ctx.fill(); } // (la sombra en el piso: da volumen)
  const d = death?.death;
  const body = (c: CanvasRenderingContext2D, headScale = 1, silhouette = false) => { const fx = { ...NOFX, headScale }, tt = d ? d.clock : t; if (silhouette) drawFighterShape(c, f, tt, fx, 0, -jump * LOCAL, LOCAL); else drawFighterLit(c, f, tt, fx, 0, -jump * LOCAL, LOCAL, rim, !!d || jump > 0); };
  if (d && death) {
    if (!(d.finished && d.type !== 'acid')) drawPenDeath(ctx, d, 0, 0, h, body, c => drawPenProfileSkeleton(c, f, d.clock, 0, 0, LOCAL));
  } else body(ctx);
  if (v.call) { // levanta la mano: pide la pelota (el brazo arriba, con un brillo que late)
    const fc = f.facing, sx = fc * h * 0.1, sy = -jump * LOCAL - h * 0.7, hx = fc * h * 0.2, hy = -jump * LOCAL - h * 1.1 - Math.sin(t * 9) * h * 0.02;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000'; ctx.lineWidth = h * 0.085; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = CHARS[v.char].color; ctx.lineWidth = h * 0.06; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    const glow = 0.5 + 0.5 * Math.sin(t * 8);
    ctx.fillStyle = `rgba(253,224,71,${0.25 + glow * 0.3})`; ctx.beginPath(); ctx.arc(hx, hy, h * (0.11 + glow * 0.03), 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = h * 0.015; ctx.beginPath(); ctx.arc(hx, hy, h * 0.05, 0, TAU); ctx.fill(); ctx.stroke();
    // un globito con «!» arriba de la cabeza (nunca más chico que unos 20 px: se ve aunque esté lejos)
    const r = Math.max(h * 0.1, 11 / k), by = -jump * LOCAL - h * 1.05 - r * 1.6 - Math.abs(Math.sin(t * 7)) * r * 0.35;
    ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#000'; ctx.lineWidth = r * 0.22;
    ctx.beginPath(); ctx.arc(0, by, r, 0, TAU); ctx.moveTo(-r * 0.35, by + r * 0.85); ctx.lineTo(0, by + r * 1.55); ctx.lineTo(r * 0.35, by + r * 0.85); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = `900 ${r * 1.5}px Impact, "Arial Black", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, by + r * 0.08);
  }
  if (v.mark) { // la flechita del defensor elegido (rebota un poco)
    const w = Math.max(34, 11 / k), y = -jump * LOCAL - h * 1.08 - Math.abs(Math.sin(t * 6)) * w * 0.5; // (nunca más chiquita que unos pocos px)
    ctx.fillStyle = v.mark; ctx.strokeStyle = '#000'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-w, y - w * 1.3); ctx.lineTo(w, y - w * 1.3); ctx.lineTo(0, y); ctx.closePath(); ctx.stroke(); ctx.fill();
  }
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
  const KZ = wz(KEEPER_Z, kv.end ?? 0), feet = project(cam, [st.x, 0, KZ]); if (!feet) return;
  const f = idleFighter(kv.char), k = (feet.s / LOCAL) * FIG, h = 2.3 * SIZE[kv.char] * LOCAL;
  f.facing = shooterX !== null && shooterX < feet.x ? -1 : 1;
  let tilt = 0;
  if (kv.mood !== 'ready' && (st.phase === 'down' || st.phase === 'step' || st.phase === 'ready')) { f.action = kv.mood; f.actionT = 0; } // (después: festeja si la tapó, o se lamenta)
  else if (st.phase === 'dive' || st.phase === 'down') {
    f.action = 'dive'; f.actionT = 1;
    // hacia qué lado de la pantalla se tira
    const to = kv.plan ? project(cam, [kv.plan.x, 0, KZ]) : null, from = kv.plan ? project(cam, [kv.plan.x0, 0, KZ]) : null;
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
export function drawBasket(ctx: CanvasRenderingContext2D, sc: BasketScene) {
  const cam = sc.cam, rim = THEMES[sc.stage].light, t = sc.time;
  ctx.save();
  if (sc.shake > 0) ctx.translate((Math.random() - 0.5) * sc.shake * 14, (Math.random() - 0.5) * sc.shake * 14);
  type Item = { z: number; draw: () => void };
  const items: Item[] = [];
  const depth = (p: V3) => toCam(cam, p)[2];
  // el arco: la red atrás y los palos adelante (lo que entra queda entre los dos)
  const hit = sc.ball && sc.ball.mode === 'free' ? { x: sc.ball.p[0], y: sc.ball.p[1] } : null;
  for (const e of [0, 1] as Dir[]) { // los dos arcos (la red que se mueve es la del arco donde se patea)
    const live = e === (sc.goalEnd ?? 0), net = live ? sc.net : null, rs = live ? sc.rimShake : 99;
    const back = depth([0, GOAL.h * 0.5, wz(GOAL.z - GOAL.depth * 0.8, e)]), front = depth([0, GOAL.h * 0.5, wz(GOAL.z, e)]);
    if (back > 0.3 || front > 0.3) {
      items.push({ z: back, draw: () => drawGoal(ctx, cam, sc.stage, true, net, live ? hit : null, rs, t, e) });
      items.push({ z: front - 0.05 * Math.sign(back - front || 1), draw: () => drawGoal(ctx, cam, sc.stage, false, net, null, rs, t, e) });
    }
  }
  // (sin árbitro)
  const sh = sc.shooter, shFeet = sh ? project(cam, [sh.x, 0, sh.z]) : null;
  // el arquero
  for (const kv of [sc.keeper, sc.keeper2]) { if (!kv) continue; const kp = project(cam, [kv.plan ? keeperAt(kv.plan, kv.t).x : kv.x0, 0, wz(KEEPER_Z, kv.end ?? 0)]); if (kp && kp.z > 1) items.push({ z: kp.z, draw: () => drawKeeper(ctx, cam, kv, shFeet ? shFeet.x : null, t, rim) }); }
  // los pases posibles: puntos verdes que suben y caen en los pies del compañero solo (debajo de todos)
  for (const pl of sc.passLines ?? []) {
    const d = Math.hypot(pl.b[0] - pl.a[0], pl.b[2] - pl.a[2]), H = loftHeight(d), n = Math.max(8, Math.round(d * 1.6));
    for (let i = 1; i < n; i++) {
      const k = i / n, q = project(cam, [pl.a[0] + (pl.b[0] - pl.a[0]) * k, BALL_R + Math.sin(Math.PI * k) * H, pl.a[2] + (pl.b[2] - pl.a[2]) * k]); if (!q) continue;
      const r = Math.max(2, 0.07 * q.s), pulse = 0.6 + 0.4 * Math.sin(t * 6 - k * 9);
      items.push({ z: q.z + 50, draw: () => { ctx.fillStyle = `rgba(74,222,128,${0.55 + pulse * 0.4})`; ctx.strokeStyle = 'rgba(5,46,22,0.85)'; ctx.lineWidth = Math.max(1, r * 0.35); ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill(); ctx.stroke(); } });
    }
  }
  // los compañeros y los defensores (cada uno en su círculo)
  const NEAR = 1.6; // (los que quedan pegados a la cámara, cuando sigue a la pelota, no se dibujan: taparían todo)
  for (const o of [...(sc.mates ?? []), ...(sc.defenders ?? [])]) { const p = project(cam, [o.x, 0, o.z]); if (p && p.z > NEAR) items.push({ z: p.z, draw: () => drawShooter(ctx, cam, o, t, rim, null) }); }
  // los que esperan su turno, al costado
  for (const o of sc.others) { const p = project(cam, [o.x, 0, o.z]); if (p) items.push({ z: p.z, draw: () => drawShooter(ctx, cam, o, t, rim, null) }); }
  // el que tira (y su muerte)
  if (sh && shFeet && (shFeet.z > NEAR || !sc.ball || sc.ball.mode === 'held')) items.push({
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
    if (b.mode === 'held' && foot) { bx = foot.x; by = foot.y; br = foot.r; bz = shFeet ? Math.min(foot.z, shFeet.z) - 0.06 : foot.z; ground = foot.ground; // (siempre por delante de los pies)
      spin = sh.action === 'run' ? t * 9 : 0; } // en los pies
    else if (b.mode === 'free') { // patada: sale del pie por su trayectoria
      const p = project(cam, b.p); ground = project(cam, [b.p[0], 0, b.p[2]]); hgt = Math.max(0, b.p[1] - BALL_R);
      if (p) { bx = p.x; by = p.y; br = BALL_R * p.s; bz = p.z; spin = b.spin; if (shFeet && b.blend < 1) bz = Math.min(bz, shFeet.z) - 0.06; } // (recién pateada: todavía por delante)
      if (p && p.z < 0.6) br = 0; // (pegada a la cámara: no se dibuja)
    }
    if (br > 0) {
      if (ground) { items.push({ z: b.mode === 'held' ? bz + 0.02 : ground.z + 0.3, draw: () => { ctx.fillStyle = `rgba(0,0,0,${0.35 / (1 + hgt)})`; ctx.beginPath(); ctx.ellipse(ground!.x, ground!.y, BALL_R * ground!.s * (1.2 + hgt * 0.15), BALL_R * ground!.s * 0.4, 0, 0, TAU); ctx.fill(); } }); }
      items.push({ z: bz - 0.01, draw: () => drawSoccerBall(ctx, bx, by, br, spin) }); // (la pelota de fútbol de Kombat Penales)
    }
  }
  // el final: el ganador festeja y el último se lamenta (sin el ovni)
  if (sc.finale) {
    const fl = sc.finale, lp = project(cam, [fl.loser.x, 0, fl.loser.z]), wp = project(cam, [fl.winner.x, 0, fl.winner.z]);
    if (wp) items.push({ z: wp.z, draw: () => drawShooter(ctx, cam, fl.winner, t, rim, null) });
    if (lp) items.push({ z: lp.z, draw: () => {
      if (sc.death) { ctx.save(); ctx.translate(lp.x, lp.y); ctx.scale(lp.s / LOCAL, lp.s / LOCAL); drawGore(ctx, sc.death); ctx.restore(); }
      drawShooter(ctx, cam, fl.loser, t, rim, sc.death);
      if (sc.death) { ctx.save(); ctx.translate(lp.x, lp.y); ctx.scale(lp.s / LOCAL, lp.s / LOCAL); drawFlying(ctx, sc.death); ctx.restore(); }
    } });
  }
  items.sort((a, c) => c.z - a.z);
  for (const it of items) it.draw();
  ctx.restore();
  // efecto 3D: una bruma suave hacia el horizonte (lo lejano se aclara y se pierde) y la parte de abajo un poco más
  // oscura (lo cercano, más fuerte), como una cámara con profundidad
  { const hy = horizonY(cam); if (hy > -cam.h && hy < cam.h * 1.2) { const g = ctx.createLinearGradient(0, hy - cam.h * 0.04, 0, hy + cam.h * 0.3); g.addColorStop(0, 'rgba(190,210,255,0.16)'); g.addColorStop(1, 'rgba(190,210,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, hy - cam.h * 0.04), cam.w, cam.h * 0.34); }
    const gb = ctx.createLinearGradient(0, cam.h * 0.72, 0, cam.h); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.28)'); ctx.fillStyle = gb; ctx.fillRect(0, cam.h * 0.72, cam.w, cam.h * 0.28); }
  // sangre en la pantalla, destello y viñeta
  if (sc.death) drawPenScreenBlood(ctx, sc.death.screenBlood, cam.w, cam.h);
  if (sc.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${sc.flash * 0.45})`; ctx.fillRect(0, 0, cam.w, cam.h); }
  const vg = ctx.createRadialGradient(cam.w / 2, cam.h * 0.55, Math.min(cam.w, cam.h) * 0.45, cam.w / 2, cam.h * 0.55, Math.max(cam.w, cam.h) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, cam.w, cam.h);
}
// La pelota sale de las manos en este momento del lanzamiento.
export const RELEASE_K = SHOOT_RELEASE;
export const charColor = (c: CharId) => CHARS[c].color;
export { type Spot };
// ¿Tocó a un compañero en la pantalla? Devuelve cuál (−1: ninguno). (Para pasarle la pelota tocándolo.)
export function mateAt(cam: Cam, mates: { char: CharId; x: number; z: number }[], x: number, y: number): number {
  let best = -1, bd = Infinity;
  mates.forEach((m, i) => {
    const p = project(cam, [m.x, 0, m.z]); if (!p) return;
    const h = 2.3 * SIZE[m.char] * FIG * p.s, w = h * 0.32;
    if (Math.abs(x - p.x) < w && y < p.y + h * 0.08 && y > p.y - h) { const d = Math.abs(x - p.x) + Math.abs(y - (p.y - h / 2)) * 0.5; if (d < bd) { bd = d; best = i; } }
  });
  return best;
}
