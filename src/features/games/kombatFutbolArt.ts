// Cómo se ve Kombat Football 2.5D: la cámara 3D de Kombat Basket (fitCamera / project) detrás del equipo 0, que sigue
// a la pelota con suavidad; el fondo pintado de cada escenario con la cancha de fútbol en el piso (con los colores de
// ese escenario), los círculos de la grilla apoyados en el piso (en perspectiva, no flotan), los arcos 3D con la red,
// los luchadores de la saga (los mismos dibujos, del tamaño de cada uno, más chicos cuanto más lejos) y la pelota de
// Kombat Penales con su sombra.
import { CHARS, SIZE, type StageId } from './kombat';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { fitCamera, floorArc, horizonY, line, polyPath, project, type Cam, type CamPose, type Safe } from './kombatBasketArt';
import { drawBall as drawPenBall } from './kombatPenaltiesArt';
import { LOCAL } from './kombatBasketArt';
import { drawFighterLit, idleFighter } from './kombatFighters';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import { BALL_R, FIELD, GOAL, ZONE_X, ZONE_Y, barPower, camDir, ctrlOf, isHuman, preview, type FMatch, type FPlayer } from './kombatFutbol';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
// Los colores de los círculos (pedido del usuario).
export const RING = { free: '#f8fafc', me: '#22c55e', mate: '#38bdf8', dest: '#facc15', foe: '#ef4444', threat: '#fb923c' };

// ---------------------------------------------------------------- La cámara (la de Kombat Basket, siguiendo a la pelota)
interface CamState { x: number; z: number; t: number; dir: number; facing: Map<number, 1 | -1>; cam: Cam | null }
const STATE = new WeakMap<FMatch, CamState>();
function stateOf(m: FMatch): CamState {
  let s = STATE.get(m);
  if (!s) { s = { x: m.ball.x, z: m.ball.z, t: m.time, dir: camDir(m), facing: new Map(), cam: null }; STATE.set(m, s); }
  return s;
}
export function futbolCam(m: FMatch, w: number, h: number, safe: Safe): Cam {
  const st = stateOf(m), dt = Math.max(0, Math.min(0.1, m.time - st.t)); st.t = m.time;
  if (st.dir !== camDir(m)) { st.dir = camDir(m); st.x = m.ball.x; st.z = m.ball.z; } // (cambio de lado)
  // mira sobre todo a la pelota (y un poco al que maneja la persona); con suavidad, sin saltos
  const human = isHuman(m, 0) ? ctrlOf(m, 0) : isHuman(m, 1) ? ctrlOf(m, 1) : null;
  const fx = human ? m.ball.x * 0.8 + human.x * 0.2 : m.ball.x, fz = human ? m.ball.z * 0.8 + human.z * 0.2 : m.ball.z;
  const k = 1 - Math.exp(-3.2 * dt); st.x += (fx - st.x) * k; st.z += (Math.min(FIELD.len + 2, Math.max(-2, fz)) - st.z) * k;
  const cd = st.dir, cx = st.x * 0.5, z = st.z;
  const pose: CamPose = { pos: [cx, 7.8, z - cd * 13], target: [cx, 1.2, z + cd * 9] };
  const W = FIELD.hw - 1.5; // (los costados de la cancha pueden quedar un poco afuera: los luchadores se ven más grandes)
  const pts: V3[] = [[cx - W, 0, z - cd * 2], [cx + W, 0, z - cd * 2], [cx, 0, z + cd * 16], [cx, 3.5, z + cd * 16]];
  const cam = fitCamera(pose, w, h, safe, pts);
  st.cam = cam;
  return cam;
}
export const lastCam = (m: FMatch) => STATE.get(m)?.cam ?? null;
const depthOf = (cam: Cam, p: V3) => { const r = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]]; return r[0] * cam.fwd[0] + r[1] * cam.fwd[1] + r[2] * cam.fwd[2]; };

// ---------------------------------------------------------------- El fondo y la cancha
const ring = (x: number, z: number, r: number, n = 28) => floorArc(x, z, r, 0, TAU, n);
export function drawFutbolBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, cam: Cam) {
  const { w, h } = cam, P = PITCH[stage], im = backdropImage(stage), hy = horizonY(cam);
  // el fondo pintado: su piso queda en el horizonte de la cámara (como en Kombat Basket) y se corre un poco al moverse
  if (im) {
    const fy = backdropFloor(stage), k = Math.max((w * 1.3) / im.naturalWidth, h / Math.max(1, fy) * 0.62, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    let oy = hy - fy * k; oy = Math.min(0, Math.max(h - ih, oy));
    const ox = Math.min(0, Math.max(w - iw, (w - iw) / 2 - cam.pos[0] * w * 0.012));
    ctx.imageSmoothingEnabled = true; ctx.drawImage(im, ox, oy, iw, ih);
  } else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, THEMES[stage].sky[0]); g.addColorStop(1, THEMES[stage].sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  // el piso alrededor de la cancha
  ctx.fillStyle = P.surround; ctx.fillRect(0, Math.max(0, hy), w, h);
  if (im) { const fy = backdropFloor(stage); ctx.globalAlpha = 0.5; ctx.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, Math.max(0, hy), w, h - Math.max(0, hy)); ctx.globalAlpha = 1; }
  const HW = FIELD.hw, L = FIELD.len;
  ctx.save();
  if (polyPath(ctx, cam, [[-HW - 2, 0, -3], [HW + 2, 0, -3], [HW + 2, 0, L + 3], [-HW - 2, 0, L + 3]])) { ctx.globalAlpha = 0.55; ctx.fillStyle = P.b; ctx.fill(); }
  if (polyPath(ctx, cam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L], [-HW, 0, L]])) {
    ctx.globalAlpha = 0.85; ctx.fillStyle = P.a; ctx.fill(); ctx.clip();
    // franjas a lo ancho (como el pasto cortado)
    ctx.globalAlpha = 0.35; ctx.fillStyle = lighten(P.b, 0.14);
    for (let i = 0; i < 12; i += 2) { polyPath(ctx, cam, [[-HW, 0, (i * L) / 12], [HW, 0, (i * L) / 12], [HW, 0, ((i + 1) * L) / 12], [-HW, 0, ((i + 1) * L) / 12]]); ctx.fill(); }
    ctx.globalAlpha = 0.12; ctx.fillStyle = P.glow; // las áreas, un poco más claras
    for (const gz of [0, L]) { const s = gz ? -1 : 1; polyPath(ctx, cam, [[-8, 0, gz], [8, 0, gz], [8, 0, gz + s * 8.5], [-8, 0, gz + s * 8.5]]); ctx.fill(); }
  }
  ctx.restore();
  // las líneas
  const lw = Math.max(1.4, cam.f * 0.07 / Math.max(1, depthOf(cam, [0, 0, cam.pos[2] + 14 * Math.sign(cam.fwd[2] || 1)])));
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = alpha(P.line, 0.9); ctx.lineWidth = lw;
  line(ctx, cam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L], [-HW, 0, L], [-HW, 0, 0]]);
  line(ctx, cam, [[-HW, 0, L / 2], [HW, 0, L / 2]]);
  line(ctx, cam, ring(0, L / 2, 4.6, 48));
  for (const gz of [0, L]) {
    const s = gz ? -1 : 1;
    line(ctx, cam, [[-8, 0, gz], [-8, 0, gz + s * 8.5], [8, 0, gz + s * 8.5], [8, 0, gz]]);
    line(ctx, cam, [[-4.6, 0, gz], [-4.6, 0, gz + s * 3], [4.6, 0, gz + s * 3], [4.6, 0, gz]]);
    line(ctx, cam, floorArc(0, gz + s * 6.5, 3.4, s > 0 ? -0.9 : Math.PI - 0.9, s > 0 ? 0.9 : Math.PI + 0.9, 20).filter(p => (p[2] - gz) * s > 8.5));
  }
  for (const [cx, cz] of [[-HW, 0], [HW, 0], [-HW, L], [HW, L]]) line(ctx, cam, floorArc(cx, cz, 1, 0, TAU, 24).filter(p => Math.abs(p[0]) <= HW && p[2] >= 0 && p[2] <= L));
  ctx.fillStyle = alpha(P.line, 0.9);
  for (const z of [L / 2, 6.5, L - 6.5]) { if (!polyPath(ctx, cam, ring(0, z, 0.18, 12))) continue; ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(P.glow, 0.15); ctx.lineWidth = lw * 3; line(ctx, cam, [[-HW, 0, L / 2], [HW, 0, L / 2]]); ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- Los arcos (3D, con la red que se sacude)
function drawGoal(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, gi: 0 | 1, stage: StageId) {
  const gz = gi ? FIELD.len : 0, s = gi ? 1 : -1, hw = GOAL.w / 2, H = GOAL.h, D = GOAL.depth;
  const net = m.net && m.net.goal === gi ? m.net : null, bulge = net ? Math.sin(Math.min(1, net.t * 3) * Math.PI) * Math.exp(-net.t * 1.5) * 0.9 : 0;
  const back = (x: number, y: number): V3 => { const near = net ? Math.exp(-(((x - net.x) ** 2) + ((y - net.y) ** 2)) / 3) : 0; return [x, y, gz + s * (D * (0.55 + 0.45 * (1 - y / H)) + bulge * near)]; };
  ctx.save(); ctx.lineCap = 'round';
  // la red: la pared de atrás, los costados y el techo
  ctx.strokeStyle = 'rgba(240,248,255,0.32)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { const x = -hw + (2 * hw * i) / 12; line(ctx, cam, Array.from({ length: 7 }, (_, k) => back(x, (H * k) / 6))); }
  for (let k = 0; k <= 6; k++) { const y = (H * k) / 6; line(ctx, cam, Array.from({ length: 13 }, (_, i) => back(-hw + (2 * hw * i) / 12, y))); }
  for (const x of [-hw, hw]) for (let k = 0; k <= 6; k++) { const y = (H * k) / 6; line(ctx, cam, [[x, y, gz], back(x, y)]); }
  for (let i = 0; i <= 12; i++) { const x = -hw + (2 * hw * i) / 12; line(ctx, cam, [[x, H, gz], back(x, H)]); }
  // los palos y el travesaño (blancos, con el brillo del escenario)
  const p = project(cam, [0, H, gz]), thick = Math.max(2, (p?.s ?? 20) * GOAL.post * 1.6);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = thick; line(ctx, cam, [[-hw, 0, gz], [-hw, H, gz], [hw, H, gz], [hw, 0, gz]]);
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = alpha(PITCH[stage].glow, 0.35); ctx.lineWidth = thick * 2.2; line(ctx, cam, [[-hw, 0, gz], [-hw, H, gz], [hw, H, gz], [hw, 0, gz]]);
  ctx.restore();
}
// Las seis zonas del arco (las de Kombat Penales) mientras se carga un remate; la elegida brilla.
function drawZones(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, team: 0 | 1, col: -1 | 0 | 1 | null, row: 0 | 1 | null) {
  const gz = (team === 0) === (camDir(m) > 0) ? FIELD.len : 0, cd = camDir(m) * (team === 0 ? 1 : -1);
  const wcol = col === null ? null : (-col * camDir(m)) as -1 | 0 | 1;
  ctx.save();
  for (const c of [-1, 0, 1] as const) for (const r of [0, 1] as const) {
    const x = ZONE_X(c), y = ZONE_Y(r), on = c === wcol && (row === null || r === row), hwz = 0.85, hz = 0.6, zz = gz - cd * 0.05;
    if (!polyPath(ctx, cam, [[x - hwz, y - hz, zz], [x + hwz, y - hz, zz], [x + hwz, y + hz, zz], [x - hwz, y + hz, zz]])) continue;
    ctx.fillStyle = on ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.16)'; ctx.fill();
    ctx.strokeStyle = on ? '#fecaca' : 'rgba(254,202,202,0.7)'; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Los círculos del piso
function floorRing(ctx: CanvasRenderingContext2D, cam: Cam, x: number, z: number, r: number, color: string, fill: number, width: number) {
  const pts = ring(x, z, r, 30);
  if (!polyPath(ctx, cam, pts)) return;
  if (fill > 0) { ctx.fillStyle = alpha(color, fill); ctx.fill(); }
  const c = project(cam, [x, 0, z]); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, (c?.s ?? 20) * 0.06 * width); ctx.stroke();
}
function drawNodes(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, side: 0 | 1) {
  const me = ctrlOf(m, side), dest = me.node, t = m.time;
  for (const n of m.grid) {
    const d = Math.hypot(n.x - me.x, n.z - me.z), isDest = n.i === dest;
    if (!isDest && d > 12.5) continue; // (solo los de cerca: no se llena la pantalla)
    if (!isDest && d < 1.2) continue; // (el de abajo de sus pies ya tiene el suyo)
    let foe = 1e9; for (const o of m.players) if (o.team !== side) foe = Math.min(foe, Math.hypot(o.x - n.x, o.z - n.z));
    const color = isDest ? RING.dest : foe < 1.6 ? RING.foe : foe < 4.2 ? RING.threat : RING.free;
    const fade = isDest ? 1 : Math.max(0.25, 1 - d / 13);
    ctx.globalAlpha = fade;
    floorRing(ctx, cam, n.x, n.z, isDest ? 0.95 + Math.sin(t * 6) * 0.06 : 0.8, color, isDest ? 0.3 : 0.1, isDest ? 1.6 : 0.9);
  }
  ctx.globalAlpha = 1;
}
function drawFootRings(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, humans: (0 | 1)[]) {
  const pv = humans.map(s => preview(m, s));
  const target = new Set(pv.map(p => p?.target?.id).filter((v): v is number => v !== undefined));
  for (const p of m.players) {
    if (m.phase === 'end') continue;
    const r = 0.5 + 0.22 * SIZE[p.char], mine = humans.includes(p.team) && ctrlOf(m, p.team) === p;
    const friendly = humans.length ? humans.includes(p.team) : p.team === 0;
    // (con dos personas, cada equipo es "de alguien": el 0 celeste y el 1 rojo)
    const base = humans.length === 2 ? (p.team === 0 ? RING.mate : RING.foe) : friendly ? RING.mate : RING.foe;
    const color = mine ? RING.me : base;
    floorRing(ctx, cam, p.x, p.z, r, color, mine ? 0.28 : target.has(p.id) ? 0.4 : 0.12, mine ? 1.6 : target.has(p.id) ? 1.5 : 0.8);
    if (m.ball.owner === p.id) floorRing(ctx, cam, p.x, p.z, r + 0.28 + Math.sin(m.time * 7) * 0.05, '#fde047', 0, 1.1); // el que tiene la pelota
  }
  // la línea del pase (discreta; cambia de color si un rival puede cortarlo: no garantiza nada)
  for (let i = 0; i < humans.length; i++) {
    const v = pv[i]; if (!v || v.kind !== 'pass') continue;
    const to = v.target ? [v.target.x, v.target.z] : v.spot; if (!to) continue;
    const a = project(cam, [m.ball.x, 0.05, m.ball.z]), b = project(cam, [to[0], 0.05, to[1]]); if (!a || !b) continue;
    if (!v.target) floorRing(ctx, cam, to[0], to[1], 0.7, RING.dest, 0.25, 1.2); // (nadie: a un lugar libre)
    ctx.save(); ctx.setLineDash([8, 7]); ctx.lineDashOffset = -m.time * 40; ctx.strokeStyle = v.risk > 0.5 ? 'rgba(251,146,60,0.9)' : 'rgba(125,211,252,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  }
}

// ---------------------------------------------------------------- Los luchadores
function facingOf(st: CamState, cam: Cam, m: FMatch, p: FPlayer): 1 | -1 {
  const a = project(cam, [p.x, 0, p.z]);
  const sp = Math.hypot(p.vx, p.vz);
  const [dx, dz] = sp > 0.5 ? [p.vx, p.vz] : [m.ball.x - p.x, m.ball.z - p.z];
  const b = project(cam, [p.x + dx * 0.3, 0, p.z + dz * 0.3]);
  const prev = st.facing.get(p.id) ?? 1;
  if (!a || !b || Math.abs(b.x - a.x) < 2) return prev; // (si va derecho para arriba o abajo, sigue mirando para el mismo lado)
  const f: 1 | -1 = b.x < a.x ? -1 : 1; st.facing.set(p.id, f); return f;
}
function drawPlayer(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, st: CamState, p: FPlayer, rim: string, label: string | null) {
  const feet = project(cam, [p.x, 0, p.z]); if (!feet) return;
  const f = idleFighter(p.char), k = feet.s / LOCAL, t = m.time + p.id * 0.37;
  f.facing = facingOf(st, cam, m, p);
  f.action = p.action === 'idle' ? 'idle' : p.action; f.actionT = p.actionT;
  if (p.action === 'charge') f.charge = barPower(m, p);
  if (p.action === 'kick') f.kickT = p.kickT;
  let rot = 0;
  if (p.action === 'dive' && p.dive) { const a = project(cam, [p.dive.x0, 0, p.z]), b = project(cam, [p.dive.tx, 0, p.z]); const side = a && b && b.x < a.x ? -1 : 1; f.facing = side as 1 | -1; rot = side * Math.min(1.25, p.actionT * 2.2) * (p.dive.ty < 1.4 ? 1 : 0.6); f.actionT = Math.min(1, p.actionT * 1.6); }
  const h = 2.3 * SIZE[p.char] * LOCAL;
  ctx.save();
  const near = feet.y - cam.h * 0.86; if (near > 0 && !label) ctx.globalAlpha = Math.max(0.28, 1 - near / (cam.h * 0.14)); // (los que pasan pegados a la cámara, transparentes: no tapan la jugada)
  ctx.translate(feet.x, feet.y); ctx.scale(k, k);
  if (p.lift > 0) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, h * 0.22, h * 0.05, 0, 0, TAU); ctx.fill(); }
  if (rot) { ctx.translate(0, -h * 0.42 - p.lift * LOCAL); ctx.rotate(rot); ctx.translate(0, h * 0.42 + p.lift * LOCAL); }
  drawFighterLit(ctx, f, t, NOFX, 0, -p.lift * LOCAL, LOCAL, rim, p.lift > 0 || rot !== 0);
  ctx.restore();
  if (label) { // la marca del que maneja la persona
    const y = feet.y - h * k - 10;
    ctx.save(); ctx.fillStyle = RING.me; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.font = `900 ${Math.max(11, Math.min(18, feet.s * 0.5))}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.beginPath(); ctx.moveTo(feet.x - 7, y - 4); ctx.lineTo(feet.x + 7, y - 4); ctx.lineTo(feet.x, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeText(label, feet.x, y - 9); ctx.fillText(label, feet.x, y - 9); ctx.restore();
  }
}

// ---------------------------------------------------------------- Todo el cuadro
export interface FutbolDrawOpts { humans: (0 | 1)[]; labels: string[]; safe: Safe; nodes: boolean }
export function drawFutbol(ctx: CanvasRenderingContext2D, m: FMatch, w: number, h: number, o: FutbolDrawOpts) {
  const cam = futbolCam(m, w, h, o.safe), st = stateOf(m), rim = THEMES[m.stage].light;
  drawFutbolBackdrop(ctx, m.stage, cam);
  // en el piso: los círculos de la grilla, los de los pies y la línea del pase
  if (o.nodes && m.phase === 'play') for (const s of o.humans) drawNodes(ctx, cam, m, s);
  drawFootRings(ctx, cam, m, o.humans);
  // lo que tiene altura, de atrás para adelante
  const items: { z: number; draw: () => void }[] = [];
  for (const gi of [0, 1] as const) { const gz = gi ? FIELD.len : 0; items.push({ z: depthOf(cam, [0, 1, gz + (gi ? 1 : -1) * 0.6]), draw: () => drawGoal(ctx, cam, m, gi, m.stage) }); }
  for (const p of m.players) {
    const lab = o.humans.includes(p.team) && ctrlOf(m, p.team) === p && m.phase !== 'end' ? o.labels[p.team] ?? null : null;
    items.push({ z: depthOf(cam, [p.x, 0, p.z]), draw: () => drawPlayer(ctx, cam, m, st, p, rim, lab) });
  }
  const b = m.ball, bp = project(cam, [b.x, b.y, b.z]), gp = project(cam, [b.x, 0, b.z]);
  if (bp && gp) {
    const hgt = Math.max(0, b.y - BALL_R);
    items.push({ z: depthOf(cam, [b.x, 0, b.z]) + 0.02, draw: () => { ctx.fillStyle = `rgba(0,0,0,${0.38 / (1 + hgt * 0.6)})`; ctx.beginPath(); ctx.ellipse(gp.x, gp.y, BALL_R * gp.s * (1.15 + hgt * 0.12), BALL_R * gp.s * 0.42, 0, 0, TAU); ctx.fill(); } });
    items.push({ z: depthOf(cam, [b.x, b.y, b.z]) - 0.05, draw: () => drawPenBall(ctx, bp.x, bp.y, Math.max(2.5, BALL_R * bp.s), b.spin) });
  }
  items.sort((a, c) => c.z - a.z);
  for (const it of items) it.draw();
  // las zonas del arco mientras se carga un remate
  for (const s of o.humans) { const v = preview(m, s); if (v && v.kind === 'shot') drawZones(ctx, cam, m, s, v.col, v.row); }
  // viñeta
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.45, w / 2, h * 0.55, Math.max(w, h) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- Tocar la pantalla: ¿un luchador o un círculo?
export function hitTest(m: FMatch, x: number, y: number): { player?: number; node?: number } | null {
  const cam = lastCam(m); if (!cam) return null;
  let best: { player?: number; node?: number } | null = null, bd = 1e9;
  for (const p of m.players) {
    const feet = project(cam, [p.x, 0, p.z]); if (!feet) continue;
    const hh = 2.3 * SIZE[p.char] * feet.s, hw = hh * 0.32;
    if (x > feet.x - hw && x < feet.x + hw && y > feet.y - hh && y < feet.y + hw * 0.4) { const d = Math.abs(y - (feet.y - hh / 2)) + Math.abs(x - feet.x); if (d < bd) { bd = d; best = { player: p.id }; } }
  }
  if (best) return best;
  for (const n of m.grid) {
    const c = project(cam, [n.x, 0, n.z]); if (!c) continue;
    const rx = c.s * 1.5, ry = c.s * 0.9, d = Math.hypot((x - c.x) / rx, (y - c.y) / ry);
    if (d < 1 && d < bd) { bd = d; best = { node: n.i }; }
  }
  return best;
}
export const teamColor = (m: FMatch, t: 0 | 1) => CHARS[m.chars[t]].color;
