// Cómo se ve Kombat Football: un calco de Kombat Basket. La cámara 3D de Kombat Basket (una pose por lugar, de costado y
// un poco desde atrás del que juega, mirando al arco; pasa de una a otra con suavidad, como en una especie de 3D), el
// fondo pintado de cada escenario con media cancha de fútbol en el piso (área grande, área chica, punto del penal), los
// 13 círculos donde se paran los luchadores (y nada más en el piso), el arco 3D con la red, los luchadores de la saga
// (los mismos dibujos, más chicos cuanto más lejos) y la pelota de Kombat Penales con su sombra.
import { SIZE, type StageId } from './kombat';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { LOCAL, fitCamera, floorArc, horizonY, lerpPose, line, polyPath, project, type Cam, type CamPose, type Safe } from './kombatBasketArt';
import { drawBall as drawPenBall } from './kombatPenaltiesArt';
import { drawFighterLit, idleFighter } from './kombatFighters';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import { BALL_R, BIG, FIELD, GOAL, PEN_SPOT, SMALL, SPOTS, ZONE_X, ZONE_Y, carrier, ctrlOf, occupant, preview, type FInput, type FMatch, type FPlayer } from './kombatFutbol';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
// Los colores de los círculos.
export const RING = { free: '#f8fafc', me: '#22c55e', mate: '#38bdf8', dest: '#facc15', foe: '#ef4444' };
const SPOT_R = 0.9;

// ---------------------------------------------------------------- La cámara (la de Kombat Basket, más alta y más lejos)
// Se ve toda la media cancha: la cámara gira alrededor del arco y se pone del lado del que tiene la pelota (desde atrás de
// él, mirando al arco), lo bastante alta y lejos para que entren los 13 círculos, el arco y todos los jugadores.
export const FIG = 0.74; // los luchadores, un poco más chicos que en tamaño real (así se ve todo el equipo)
const CAM_CENTER: V3 = [0, 0.8, 8];
export function camPoseFor(x: number, z: number, tall = 0): CamPose { // tall: 0 pantalla ancha … 1 celular vertical (más desde arriba)
  const a = Math.max(-0.62, Math.min(0.62, Math.atan2(x, z + 7) * 1.25)) * (1 - tall * 0.5), R = 27 - tall * 9, H = 13 + tall * 15;
  return { pos: [CAM_CENTER[0] + Math.sin(a) * R, H, CAM_CENTER[2] + Math.cos(a) * R], target: CAM_CENTER };
}
interface CamState { pose: CamPose | null; t: number; facing: Map<number, 1 | -1>; cam: Cam | null }
const STATE = new WeakMap<FMatch, CamState>();
const stateOf = (m: FMatch): CamState => { let s = STATE.get(m); if (!s) { s = { pose: null, t: m.time, facing: new Map(), cam: null }; STATE.set(m, s); } return s; };
// A quién sigue la cámara: al que tiene la pelota (ataque o defensa, juegue quien juegue); con la pelota en el aire, a la pelota.
export function focusOf(m: FMatch): { x: number; z: number } {
  const c = carrier(m); if (c) return c;
  const b = m.ball; return Number.isFinite(b.x) && Number.isFinite(b.z) ? { x: Math.max(-FIELD.hw, Math.min(FIELD.hw, b.x)), z: Math.max(0, Math.min(FIELD.len, b.z)) } : { x: 0, z: 14 };
}
export function futbolCam(m: FMatch, w: number, h: number, safe: Safe): Cam {
  const st = stateOf(m), dt = Math.max(0, Math.min(0.1, m.time - st.t)); st.t = m.time;
  const f = focusOf(m), target = camPoseFor(f.x, Math.max(1.5, f.z), Math.max(0, Math.min(1, (h / Math.max(1, w) - 0.9) * 1.6)));
  st.pose = st.pose ? lerpPose(st.pose, target, 1 - Math.exp(-dt * 2.2)) : target; // (gira despacio: no marea)
  const around = (x: number, z: number, hh: number, r: number): V3[] => [[x - r, 0, z - r], [x + r, 0, z + r], [x - r, hh, z + r], [x + r, hh, z - r], [x + r, 0, z - r], [x - r, 0, z + r]];
  const pts: V3[] = [[-GOAL.w / 2 - 0.6, GOAL.h + 0.5, 0], [GOAL.w / 2 + 0.6, GOAL.h + 0.5, 0], [0, 0, -GOAL.depth]];
  for (const s of SPOTS) pts.push(...around(s.x, s.z, 2.3 * 1.15 * FIG + 0.3, SPOT_R + 0.2)); // (los 13 círculos, con alguien parado encima)
  for (const p of m.players) pts.push(...around(p.x, p.z, 2.3 * SIZE[p.char] * FIG + 0.4, 0.6)); // (y todos los jugadores, estén donde estén)
  const cam = fitCamera(st.pose, w, h, safe, pts);
  st.cam = cam;
  return cam;
}
export const lastCam = (m: FMatch) => STATE.get(m)?.cam ?? null;
const depthOf = (cam: Cam, p: V3) => { const r = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]]; return r[0] * cam.fwd[0] + r[1] * cam.fwd[1] + r[2] * cam.fwd[2]; };

// ---------------------------------------------------------------- El fondo y la media cancha
const ring = (x: number, z: number, r: number, n = 28) => floorArc(x, z, r, 0, TAU, n);
export function drawFutbolBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, cam: Cam) {
  const { w, h } = cam, P = PITCH[stage], im = backdropImage(stage), hy = horizonY(cam);
  if (im) { // el fondo pintado: su piso queda en el horizonte de la cámara (como en Kombat Basket)
    const fy = backdropFloor(stage), k = Math.max((w * 1.25) / im.naturalWidth, h / Math.max(1, fy) * 0.6, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    let oy = hy - fy * k; oy = Math.min(0, Math.max(h - ih, oy));
    const yaw = Math.atan2(cam.fwd[0], -cam.fwd[2]);
    const ox = Math.min(0, Math.max(w - iw, (w - iw) / 2 - yaw * w * 0.35));
    ctx.imageSmoothingEnabled = true; ctx.drawImage(im, ox, oy, iw, ih);
  } else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, THEMES[stage].sky[0]); g.addColorStop(1, THEMES[stage].sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  ctx.fillStyle = P.surround; ctx.fillRect(0, Math.max(0, hy), w, h);
  if (im) { const fy = backdropFloor(stage); ctx.globalAlpha = 0.5; ctx.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, Math.max(0, hy), w, h - Math.max(0, hy)); ctx.globalAlpha = 1; }
  const HW = FIELD.hw, L = FIELD.len;
  ctx.save();
  if (polyPath(ctx, cam, [[-HW - 3, 0, -4], [HW + 3, 0, -4], [HW + 3, 0, L + 6], [-HW - 3, 0, L + 6]])) { ctx.globalAlpha = 0.55; ctx.fillStyle = P.b; ctx.fill(); }
  if (polyPath(ctx, cam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L + 6], [-HW, 0, L + 6]])) {
    ctx.globalAlpha = 0.85; ctx.fillStyle = P.a; ctx.fill(); ctx.clip();
    ctx.globalAlpha = 0.33; ctx.fillStyle = lighten(P.b, 0.14); // franjas (el pasto cortado)
    for (let i = 0; i < 8; i += 2) { polyPath(ctx, cam, [[-HW, 0, i * 4], [HW, 0, i * 4], [HW, 0, (i + 1) * 4], [-HW, 0, (i + 1) * 4]]); ctx.fill(); }
    ctx.globalAlpha = 0.12; ctx.fillStyle = P.glow; polyPath(ctx, cam, [[-BIG.hw, 0, 0], [BIG.hw, 0, 0], [BIG.hw, 0, BIG.d], [-BIG.hw, 0, BIG.d]]); ctx.fill(); // el área, un poco más clara
  }
  ctx.restore();
  const c0 = project(cam, [0, 0, 8]), lw = Math.max(1.5, (c0?.s ?? 30) * 0.08);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = alpha(P.line, 0.9); ctx.lineWidth = lw;
  line(ctx, cam, [[-HW, 0, L + 6], [-HW, 0, 0], [HW, 0, 0], [HW, 0, L + 6]]);
  line(ctx, cam, [[-HW, 0, L], [HW, 0, L]]); line(ctx, cam, floorArc(0, L, 6, 0, Math.PI, 30)); // la mitad de cancha
  line(ctx, cam, [[-BIG.hw, 0, 0], [-BIG.hw, 0, BIG.d], [BIG.hw, 0, BIG.d], [BIG.hw, 0, 0]]);
  line(ctx, cam, [[-SMALL.hw, 0, 0], [-SMALL.hw, 0, SMALL.d], [SMALL.hw, 0, SMALL.d], [SMALL.hw, 0, 0]]);
  line(ctx, cam, floorArc(0, PEN_SPOT, 5, 0.2, Math.PI - 0.2, 30).filter(p => p[2] > BIG.d)); // la medialuna
  for (const cx of [-HW, HW]) line(ctx, cam, floorArc(cx, 0, 1, 0, TAU, 24).filter(p => Math.abs(p[0]) <= HW && p[2] >= 0));
  ctx.fillStyle = alpha(P.line, 0.95); if (polyPath(ctx, cam, ring(0, PEN_SPOT, 0.2, 12))) ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(P.glow, 0.16); ctx.lineWidth = lw * 3; line(ctx, cam, [[-BIG.hw, 0, BIG.d], [BIG.hw, 0, BIG.d]]); ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- El arco (3D, con la red que se sacude)
function drawGoal(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch) {
  const hw = GOAL.w / 2, H = GOAL.h, D = GOAL.depth, net = m.net;
  const bulge = net ? Math.sin(Math.min(1, net.t * 3) * Math.PI) * Math.exp(-net.t * 1.5) * 0.9 : 0;
  const back = (x: number, y: number): V3 => { const near = net ? Math.exp(-(((x - net.x) ** 2) + ((y - net.y) ** 2)) / 3) : 0; return [x, y, -(D * (0.55 + 0.45 * (1 - y / H)) + bulge * near)]; };
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(240,248,255,0.34)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { const x = -hw + (2 * hw * i) / 12; line(ctx, cam, Array.from({ length: 7 }, (_, k) => back(x, (H * k) / 6))); }
  for (let k = 0; k <= 6; k++) { const y = (H * k) / 6; line(ctx, cam, Array.from({ length: 13 }, (_, i) => back(-hw + (2 * hw * i) / 12, y))); }
  for (const x of [-hw, hw]) for (let k = 0; k <= 6; k++) { const y = (H * k) / 6; line(ctx, cam, [[x, y, 0], back(x, y)]); }
  for (let i = 0; i <= 12; i++) { const x = -hw + (2 * hw * i) / 12; line(ctx, cam, [[x, H, 0], back(x, H)]); }
  const p = project(cam, [0, H, 0]), thick = Math.max(2.5, (p?.s ?? 20) * GOAL.post * 1.6);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = thick; line(ctx, cam, [[-hw, 0, 0], [-hw, H, 0], [hw, H, 0], [hw, 0, 0]]);
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(PITCH[m.stage].glow, 0.35); ctx.lineWidth = thick * 2.2; line(ctx, cam, [[-hw, 0, 0], [-hw, H, 0], [hw, H, 0], [hw, 0, 0]]);
  ctx.restore();
}
// Las seis zonas del arco (las de Kombat Penales), suaves, mientras la persona tiene la pelota; la que apunta brilla.
function drawZones(ctx: CanvasRenderingContext2D, cam: Cam, col: -1 | 0 | 1 | null, row: 0 | 1) {
  ctx.save();
  for (const c of [-1, 0, 1] as const) for (const r of [0, 1] as const) {
    const x = ZONE_X(c), y = ZONE_Y(r), on = c === col && r === row, hw = 0.85, hh = 0.6;
    if (!polyPath(ctx, cam, [[x - hw, y - hh, 0.02], [x + hw, y - hh, 0.02], [x + hw, y + hh, 0.02], [x - hw, y + hh, 0.02]])) continue;
    ctx.fillStyle = on ? 'rgba(239,68,68,0.42)' : 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = on ? '#fecaca' : 'rgba(255,255,255,0.28)'; ctx.lineWidth = on ? 2.5 : 1; ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Los círculos (solo los lugares, como en Kombat Basket)
function drawSpots(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, humans: (0 | 1)[], target: FPlayer | null) {
  const me = humans.length ? ctrlOf(m, humans.includes(m.attack) ? m.attack : humans[0]) : null, t = m.time;
  const friendly = (team: 0 | 1) => (humans.length ? humans.includes(team) : team === m.attack);
  for (const s of SPOTS) {
    const o = occupant(m, s.id), arrived = o ? Math.hypot(o.x - o.tx, o.z - o.tz) < 1.2 : false;
    let color = RING.free, fill = 0.1, width = 1;
    if (o) { color = me === o ? (arrived ? RING.me : RING.dest) : friendly(o.team) ? RING.mate : RING.foe; fill = me === o ? 0.3 : 0.18; width = me === o ? 1.7 : 1.2; }
    if (target && o === target) { fill = 0.42; width = 1.8; }
    const pts = ring(s.x, s.z, me === o ? SPOT_R + Math.sin(t * 6) * 0.04 : SPOT_R, 32);
    if (!polyPath(ctx, cam, pts)) continue;
    ctx.fillStyle = alpha(color, fill); ctx.fill();
    const c = project(cam, [s.x, 0, s.z]); ctx.strokeStyle = alpha(color, 0.95); ctx.lineWidth = Math.max(1.3, (c?.s ?? 20) * 0.06 * width); ctx.stroke();
  }
}

// ---------------------------------------------------------------- Los luchadores
function facingOf(st: CamState, cam: Cam, p: FPlayer): 1 | -1 {
  const a = project(cam, [p.x, 0, p.z]), b = project(cam, [p.x + p.hx * 0.3, 0, p.z + p.hz * 0.3]);
  const prev = st.facing.get(p.id) ?? 1;
  if (!a || !b || Math.abs(b.x - a.x) < 1.5) return prev;
  const f: 1 | -1 = b.x < a.x ? -1 : 1; st.facing.set(p.id, f); return f;
}
function drawPlayer(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, st: CamState, p: FPlayer, rim: string, label: string | null) {
  const feet = project(cam, [p.x, 0, p.z]); if (!feet) return;
  const f = idleFighter(p.char), k = (feet.s / LOCAL) * FIG, t = m.time + p.id * 0.37;
  f.facing = facingOf(st, cam, p); f.action = p.action; f.actionT = p.actionT;
  if (p.action === 'kick') f.kickT = p.kickT;
  let rot = 0;
  if (p.action === 'dive' && p.dive) { const a = project(cam, [p.dive.x0, 0, p.z]), b = project(cam, [p.dive.tx, 0, p.z]); const side = a && b && b.x < a.x ? -1 : 1; f.facing = side as 1 | -1; rot = side * Math.min(1.25, p.actionT * 2.2) * (p.dive.ty < 1.4 ? 1 : 0.6); f.actionT = Math.min(1, p.actionT * 1.6); }
  const h = 2.3 * SIZE[p.char] * LOCAL; // (en el marco local; k ya lo achica)
  ctx.save();
  const near = feet.y - cam.h * 0.88; if (near > 0 && !label) ctx.globalAlpha = Math.max(0.3, 1 - near / (cam.h * 0.12)); // (los que pasan pegados a la cámara no tapan)
  ctx.translate(feet.x, feet.y); ctx.scale(k, k);
  if (p.lift > 0) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, h * 0.22, h * 0.05, 0, 0, TAU); ctx.fill(); }
  if (rot) { ctx.translate(0, -h * 0.42 - p.lift * LOCAL); ctx.rotate(rot); ctx.translate(0, h * 0.42 + p.lift * LOCAL); }
  drawFighterLit(ctx, f, t, NOFX, 0, -p.lift * LOCAL, LOCAL, rim, p.lift > 0 || rot !== 0);
  ctx.restore();
  if (label) {
    const y = feet.y - h * k - 10;
    ctx.save(); ctx.fillStyle = RING.me; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.font = `900 ${Math.max(11, Math.min(18, feet.s * 0.45))}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.beginPath(); ctx.moveTo(feet.x - 7, y - 4); ctx.lineTo(feet.x + 7, y - 4); ctx.lineTo(feet.x, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeText(label, feet.x, y - 9); ctx.fillText(label, feet.x, y - 9); ctx.restore();
  }
}

// ---------------------------------------------------------------- Todo el cuadro
export interface FutbolDrawOpts { humans: (0 | 1)[]; labels: string[]; safe: Safe; inputs: [FInput, FInput] }
export function drawFutbol(ctx: CanvasRenderingContext2D, m: FMatch, w: number, h: number, o: FutbolDrawOpts) {
  const cam = futbolCam(m, w, h, o.safe), st = stateOf(m), rim = THEMES[m.stage].light;
  drawFutbolBackdrop(ctx, m.stage, cam);
  const att = o.humans.includes(m.attack) ? m.attack : null, inp = att !== null ? o.inputs[att] : null;
  const pv = att !== null && inp ? preview(m, att, inp) : null;
  drawSpots(ctx, cam, m, o.humans, pv?.target ?? null);
  if (pv?.target) { // la línea del pase (discreta; naranja si la pueden cortar)
    const a = project(cam, [m.ball.x, 0.05, m.ball.z]), b = project(cam, [pv.target.tx, 0.05, pv.target.tz]);
    if (a && b) { ctx.save(); ctx.setLineDash([8, 7]); ctx.lineDashOffset = -m.time * 40; ctx.strokeStyle = pv.risk > 0.45 ? 'rgba(251,146,60,0.85)' : 'rgba(125,211,252,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); }
  }
  const items: { z: number; draw: () => void }[] = [];
  items.push({ z: depthOf(cam, [0, 1, -0.6]), draw: () => drawGoal(ctx, cam, m) });
  for (const p of m.players) {
    const lab = o.humans.includes(p.team) && ctrlOf(m, p.team) === p && m.phase !== 'end' && m.phase !== 'rps' && p.role !== 'gk' ? o.labels[p.team] ?? null : null;
    items.push({ z: depthOf(cam, [p.x, 0, p.z]), draw: () => drawPlayer(ctx, cam, m, st, p, rim, lab) });
  }
  const b = m.ball, bp = project(cam, [b.x, b.y, b.z]), gp = project(cam, [b.x, 0, b.z]);
  if (bp && gp && !(m.phase === 'after' && b.outcome === 'clear')) {
    const hgt = Math.max(0, b.y - BALL_R);
    items.push({ z: depthOf(cam, [b.x, 0, b.z]) + 0.02, draw: () => { ctx.fillStyle = `rgba(0,0,0,${0.38 / (1 + hgt * 0.6)})`; ctx.beginPath(); ctx.ellipse(gp.x, gp.y, BALL_R * gp.s * (1.15 + hgt * 0.1), BALL_R * gp.s * 0.42, 0, 0, TAU); ctx.fill(); } });
    items.push({ z: depthOf(cam, [b.x, b.y, b.z]) - 0.05, draw: () => { if (Number.isFinite(bp.s)) drawPenBall(ctx, bp.x, bp.y, Math.max(2.5, BALL_R * bp.s), b.spin); } });
  }
  items.sort((a, c) => c.z - a.z);
  for (const it of items) it.draw();
  if (att !== null && inp && m.ball.owner === ctrlOf(m, att).id && m.phase === 'play') { const col = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) as -1 | 0 | 1; drawZones(ctx, cam, inp.left || inp.right || inp.up ? col : null, inp.up ? 1 : 0); }
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.45, w / 2, h * 0.55, Math.max(w, h) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- Tocar la pantalla: ¿qué círculo?
export function hitTest(m: FMatch, x: number, y: number): number | null {
  const cam = lastCam(m); if (!cam) return null;
  let best: number | null = null, bd = 1e9;
  for (const s of SPOTS) {
    const c = project(cam, [s.x, 0, s.z]); if (!c) continue;
    const d = Math.hypot((x - c.x) / (c.s * 1.6), (y - c.y) / (c.s * 1.1));
    const o = occupant(m, s.id), feet = o ? project(cam, [o.x, 0, o.z]) : null, hh = o && feet ? 2.3 * SIZE[o.char] * FIG * feet.s : 0; // (también vale tocar al que está parado ahí)
    const onBody = !!feet && x > feet.x - hh * 0.3 && x < feet.x + hh * 0.3 && y > feet.y - hh && y < feet.y;
    const score = onBody ? 0.5 : d;
    if (score < 1 && score < bd) { bd = score; best = s.id; }
  }
  return best;
}
