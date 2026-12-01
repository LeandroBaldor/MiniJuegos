// Cómo se ve Kombat Football: un calco de Kombat Basket. La misma cámara 3D (una pose por lugar, de costado y un poco
// desde atrás del que ataca, mirando al arco; pasa de una a otra con suavidad, con ese efecto 3D), el mismo fondo pintado
// de cada escenario con la misma cancha de Kombat Basket en el piso (los tablones, los colores y las líneas), pero con el
// arco, el área chica y el área grande en vez del aro; los 13 círculos donde se para el luchador (como los lugares de
// Kombat Basket), los luchadores del mismo tamaño que en Kombat Basket y la pelota de Kombat Penales con su sombra.
import { SIZE, type StageId } from './kombat';
import { THEMES } from './kombatArt';
import { PITCH } from './kombatSoccerArt';
import { LOCAL, fitCamera, floorArc, horizonY, lerpPose, line, polyPath, project, type Cam, type CamPose, type Safe } from './kombatBasketArt';
import { drawBall as drawPenBall } from './kombatPenaltiesArt';
import { drawFighterLit, idleFighter } from './kombatFighters';
import { alpha, lighten } from './gravityMonsters';
import { backdropFloor, backdropImage } from './kombatScenery';
import { BALL_R, BIG, FIELD, GOAL, PEN_SPOT, SMALL, SPOTS, ZONE_X, ZONE_Y, ctrlOf, occupant, type FInput, type FMatch, type FPlayer } from './kombatFutbol';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const NOFX = { power: 0, frozen: false, poison: false, burn: false, zap: false, shield: false, speed: false, aura: null };
// Los colores de los círculos (el tuyo brilla como el lugar elegido de Kombat Basket; el del rival, en rojo).
export const RING = { free: '#f8fafc', me: '#22c55e', mate: '#38bdf8', dest: '#facc15', foe: '#ef4444' };

// ---------------------------------------------------------------- La cámara (la de Kombat Basket)
// La pose para un lugar: de costado (del lado de la cancha) y un poco desde atrás del que ataca, mirando al arco. Al medio,
// casi de frente. (Los mismos números que Kombat Basket, con el arco en vez del aro.)
const AIM: V3 = [0, 1.2, 0.2]; // adonde mira: el medio del arco
export function camPoseFor(x: number, z: number): CamPose {
  const l = Math.hypot(AIM[0] - x, AIM[2] - z) || 1, dx = (AIM[0] - x) / l, dz = (AIM[2] - z) / l, center = Math.abs(x) < 1;
  let nx = -dz, nz = dx; if (nz < 0 || (Math.abs(nz) < 1e-6 && nx > 0)) { nx = -nx; nz = -nz; } // hacia la cancha (al centro, a la izquierda)
  if (center) { nx = -1; nz = 0; }
  const back = center ? 5.2 : 3.6, side = center ? 3.4 : 5.4;
  return { pos: [x - dx * back + nx * side, 2.5, z - dz * back + nz * side], target: [x + dx * l * 0.5, 1.6, z + dz * l * 0.5] };
}
interface CamState { pose: CamPose | null; t: number; facing: Map<number, 1 | -1>; cam: Cam | null }
const STATE = new WeakMap<FMatch, CamState>();
const stateOf = (m: FMatch): CamState => { let s = STATE.get(m); if (!s) { s = { pose: null, t: m.time, facing: new Map(), cam: null }; STATE.set(m, s); } return s; };
// A quién sigue la cámara: al que ataca (como en Kombat Basket, al que tira), vaya donde vaya.
export const focusOf = (m: FMatch): FPlayer => m.players[m.attack * 2];
const around = (x: number, z: number, h: number, r: number): V3[] => [[x - r, 0, z - r], [x + r, 0, z + r], [x - r, h, z + r], [x + r, h, z - r], [x + r, 0, z - r], [x - r, 0, z + r]];
export function futbolCam(m: FMatch, w: number, h: number, safe: Safe): Cam {
  const st = stateOf(m), dt = Math.max(0, Math.min(0.1, m.time - st.t)); st.t = m.time;
  const f = focusOf(m), target = camPoseFor(f.tx, f.tz); // (como Kombat Basket: la pose del lugar al que va)
  st.pose = st.pose ? lerpPose(st.pose, target, 1 - Math.exp(-dt * 7)) : target;
  // lo que tiene que entrar: el que ataca, el arco, el medio del camino al arco y los dos que defienden (como el árbitro de Kombat Basket)
  const tall = 2.3 * SIZE[f.char] * 1.4 + 0.5, mid: V3 = [f.x / 2, GOAL.h + 0.9, f.z / 2];
  const pts: V3[] = [...around(f.x, f.z, tall, 0.75), [-GOAL.w / 2 - 0.3, GOAL.h + 0.35, 0], [GOAL.w / 2 + 0.3, GOAL.h + 0.35, 0], [0, 0, 0.9], mid];
  for (const p of m.players) if (p !== f && p.role !== 'off') pts.push(...around(p.x, p.z, 2.3 * SIZE[p.char] * 1.25 + 0.3, 0.6));
  const cam = fitCamera(st.pose, w, h, safe, pts);
  st.cam = cam;
  return cam;
}
export const lastCam = (m: FMatch) => STATE.get(m)?.cam ?? null;
const depthOf = (cam: Cam, p: V3) => { const r = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]]; return r[0] * cam.fwd[0] + r[1] * cam.fwd[1] + r[2] * cam.fwd[2]; };

// ---------------------------------------------------------------- El fondo y la cancha (los de Kombat Basket)
let layerCanvas: HTMLCanvasElement | null = null;
function layer(w: number, h: number) { layerCanvas ??= document.createElement('canvas'); if (layerCanvas.width !== w || layerCanvas.height !== h) { layerCanvas.width = w; layerCanvas.height = h; } return layerCanvas; }
export interface SpotLook { id: number; kind: 'me' | 'foe' | 'mate' }
export function drawFutbolBackdrop(ctx: CanvasRenderingContext2D, stage: StageId, cam: Cam, looks: SpotLook[] = [], showSpots = true) {
  const { w, h } = cam, P = PITCH[stage], im = backdropImage(stage), hy = horizonY(cam);
  // el fondo pintado: el piso del dibujo queda en el horizonte de la cámara y se corre un poco al girar (paralaje)
  const yaw = Math.atan2(cam.fwd[0], -cam.fwd[2]);
  if (im) {
    const fy = backdropFloor(stage), k = Math.max((w * 1.35) / im.naturalWidth, h / Math.max(1, fy) * 0.62, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    let oy = hy - fy * k; oy = Math.min(0, Math.max(h - ih, oy));
    const ox = Math.min(0, Math.max(w - iw, (w - iw) / 2 - yaw * w * 0.22));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, ox, oy, iw, ih);
  } else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, THEMES[stage].sky[0]); g.addColorStop(1, THEMES[stage].sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  if (typeof document === 'undefined') return;
  // la cancha en otra capa, que se funde con el fondo en el horizonte
  const fc = layer(w, h), f = fc.getContext('2d'); if (!f) return;
  f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, w, h);
  f.fillStyle = P.surround; f.fillRect(0, Math.max(0, hy), w, h);
  if (im) { const fy = backdropFloor(stage); f.globalAlpha = 0.55; f.drawImage(im, 0, fy + 8, im.naturalWidth, im.naturalHeight - fy - 8, 0, Math.max(0, hy), w, h - Math.max(0, hy)); f.globalAlpha = 1; }
  const HW = FIELD.hw, L = FIELD.len;
  // la cancha: tablones a lo largo, las áreas pintadas, las líneas
  f.save();
  if (polyPath(f, cam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L], [-HW, 0, L]])) {
    f.globalAlpha = 0.72; f.fillStyle = P.a; f.fill(); f.clip();
    f.globalAlpha = 0.32; for (let i = -15; i < 15; i++) { if (i % 2) continue; f.fillStyle = lighten(P.b, 0.12); polyPath(f, cam, [[i * 0.5, 0, 0], [(i + 1) * 0.5, 0, 0], [(i + 1) * 0.5, 0, L], [i * 0.5, 0, L]]); f.fill(); }
    f.globalAlpha = 0.28; f.fillStyle = P.glow; polyPath(f, cam, [[-SMALL.hw, 0, 0], [SMALL.hw, 0, 0], [SMALL.hw, 0, SMALL.d], [-SMALL.hw, 0, SMALL.d]]); f.fill(); // el área chica (como la pintura)
    f.globalAlpha = 0.1; f.fillStyle = P.glow; polyPath(f, cam, [[-BIG.hw, 0, 0], [BIG.hw, 0, 0], [BIG.hw, 0, BIG.d], [-BIG.hw, 0, BIG.d]]); f.fill(); // el área grande (como adentro de la línea de triples)
  }
  f.restore();
  f.globalAlpha = 1; f.lineJoin = 'round'; f.lineCap = 'round';
  const c5 = project(cam, [0, 0, 5]), lw = Math.max(1.5, (c5?.s ?? 30) * 0.05);
  f.strokeStyle = alpha(P.line, 0.92); f.lineWidth = lw;
  line(f, cam, [[-HW, 0, 0], [HW, 0, 0], [HW, 0, L], [-HW, 0, L], [-HW, 0, 0]]);
  line(f, cam, [[-SMALL.hw, 0, 0], [-SMALL.hw, 0, SMALL.d], [SMALL.hw, 0, SMALL.d], [SMALL.hw, 0, 0]]);
  line(f, cam, [[-BIG.hw, 0, 0], [-BIG.hw, 0, BIG.d], [BIG.hw, 0, BIG.d], [BIG.hw, 0, 0]]);
  line(f, cam, floorArc(0, PEN_SPOT, 2.4, -Math.PI / 2, Math.PI / 2, 40).filter(p => p[2] >= BIG.d)); // la medialuna
  line(f, cam, floorArc(0, L, 1.8, Math.PI / 2, Math.PI * 1.5)); // la mitad de cancha
  for (const cx of [-HW, HW]) line(f, cam, floorArc(cx, 0, 0.6, 0, TAU, 24).filter(p => Math.abs(p[0]) <= HW && p[2] >= 0)); // los córners
  f.fillStyle = alpha(P.line, 0.95); if (polyPath(f, cam, floorArc(0, PEN_SPOT, 0.12, 0, TAU, 12))) f.fill(); // el punto del penal
  f.globalCompositeOperation = 'lighter'; f.strokeStyle = alpha(P.glow, 0.18); f.lineWidth = lw * 3; line(f, cam, [[-BIG.hw, 0, 0], [-BIG.hw, 0, BIG.d], [BIG.hw, 0, BIG.d], [BIG.hw, 0, 0]]); f.globalCompositeOperation = 'source-over';
  // los 13 lugares (como los de Kombat Basket: el tuyo brilla, el del rival en rojo)
  if (showSpots) for (const s of SPOTS) {
    const look = looks.find(q => q.id === s.id)?.kind, on = look === 'me', foe = look === 'foe', mate = look === 'mate';
    const ring = floorArc(s.x, s.z, on ? 0.5 : foe || mate ? 0.44 : 0.36, 0, TAU, 28);
    f.fillStyle = foe ? alpha(RING.foe, 0.4) : mate ? alpha(RING.mate, 0.35) : on ? alpha(P.glow, 0.45) : alpha(P.line, 0.16); polyPath(f, cam, ring); f.fill();
    f.strokeStyle = foe ? lighten(RING.foe, 0.25) : mate ? lighten(RING.mate, 0.25) : on ? lighten(P.glow, 0.4) : alpha(P.line, 0.6); f.lineWidth = lw * (on || foe || mate ? 1.6 : 0.9); line(f, cam, ring);
  }
  // la sombra del arco en el piso
  f.fillStyle = 'rgba(0,0,0,0.28)'; polyPath(f, cam, [[-GOAL.w / 2, 0, 0], [GOAL.w / 2, 0, 0], [GOAL.w / 2 + 0.3, 0, -GOAL.depth], [-GOAL.w / 2 - 0.3, 0, -GOAL.depth]]); f.fill();
  // se funde arriba (en el horizonte) con el fondo pintado
  const g = f.createLinearGradient(0, hy, 0, hy + h * 0.16); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  f.globalCompositeOperation = 'destination-in'; f.fillStyle = g; f.fillRect(0, 0, w, h); f.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.96; ctx.drawImage(fc, 0, 0); ctx.globalAlpha = 1;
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

// ---------------------------------------------------------------- Los luchadores
function facingOf(st: CamState, cam: Cam, p: FPlayer): 1 | -1 {
  const a = project(cam, [p.x, 0, p.z]), b = project(cam, [p.x + p.hx * 0.3, 0, p.z + p.hz * 0.3]);
  const prev = st.facing.get(p.id) ?? 1;
  if (!a || !b || Math.abs(b.x - a.x) < 1.5) return prev;
  const f: 1 | -1 = b.x < a.x ? -1 : 1; st.facing.set(p.id, f); return f;
}
function drawPlayer(ctx: CanvasRenderingContext2D, cam: Cam, m: FMatch, st: CamState, p: FPlayer, rim: string, label: string | null, ghost = false) {
  const feet = project(cam, [p.x, 0, p.z]); if (!feet) return;
  const f = idleFighter(p.char), k = feet.s / LOCAL, t = m.time + p.id * 0.37;
  f.facing = facingOf(st, cam, p); f.action = p.action; f.actionT = p.actionT;
  if (p.action === 'kick') f.kickT = p.kickT;
  let rot = 0;
  if (p.action === 'dive' && p.dive) { const a = project(cam, [p.dive.x0, 0, p.z]), b = project(cam, [p.dive.tx, 0, p.z]); const side = a && b && b.x < a.x ? -1 : 1; f.facing = side as 1 | -1; rot = side * Math.min(1.25, p.actionT * 2.2) * (p.dive.ty < 1.4 ? 1 : 0.6); f.actionT = Math.min(1, p.actionT * 1.6); }
  const h = 2.3 * SIZE[p.char] * LOCAL; // (en el marco local; k ya lo achica)
  ctx.save();
  const near = feet.y - cam.h * 0.88; if (near > 0 && !label) ctx.globalAlpha = Math.max(0.3, 1 - near / (cam.h * 0.12)); // (los que pasan pegados a la cámara no tapan)
  if (ghost) ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.5); // (tapa a otro que está detrás: se ve a través)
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
  const friendly = (team: 0 | 1) => (o.humans.length ? o.humans.includes(team) : team === m.attack);
  const me = o.humans.length ? ctrlOf(m, o.humans.includes(m.attack) ? m.attack : o.humans[0]) : null;
  const looks: SpotLook[] = [];
  for (const p of m.players) if (p.spot !== null && p.role !== 'off') looks.push({ id: p.spot, kind: p === me ? 'me' : friendly(p.team) ? (o.humans.length ? 'mate' : 'me') : 'foe' });
  drawFutbolBackdrop(ctx, m.stage, cam, looks, m.phase !== 'end');
  const att = o.humans.includes(m.attack) ? m.attack : null, inp = att !== null ? o.inputs[att] : null;
  const items: { z: number; draw: () => void }[] = [];
  items.push({ z: depthOf(cam, [0, 1, -0.6]), draw: () => drawGoal(ctx, cam, m) });
  for (const p of m.players) {
    if (p.role === 'off') continue;
    const lab = o.humans.includes(p.team) && ctrlOf(m, p.team) === p && m.phase !== 'end' && m.phase !== 'rps' ? o.labels[p.team] ?? null : null;
    // ¿tapa a alguien que está detrás? (con la cámara cerca, el de adelante puede esconder al defensor o al arquero)
    const pf = project(cam, [p.x, 0, p.z]), ph = pf ? 2.3 * SIZE[p.char] * pf.s : 0;
    const ghost = !!pf && m.players.some(q => {
      if (q === p || q.role === 'off' || (q.role === 'gk' && p.role !== 'fwd')) return false; // (el defensor delante de su arquero no)
      const qf = project(cam, [q.x, 0, q.z]); if (!qf || qf.z <= pf.z) return false;
      const qh = 2.3 * SIZE[q.char] * qf.s, qy = qf.y - qh * 0.55;
      return Math.abs(qf.x - pf.x) < ph * 0.22 + qh * 0.15 && qy > pf.y - ph && qy < pf.y;
    });
    items.push({ z: depthOf(cam, [p.x, 0, p.z]), draw: () => drawPlayer(ctx, cam, m, st, p, rim, lab, ghost) });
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
  const vg = ctx.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.45, w / 2, h * 0.55, Math.max(w, h) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- Tocar la pantalla: ¿qué círculo?
export function hitTest(m: FMatch, x: number, y: number): number | null {
  const cam = lastCam(m); if (!cam) return null;
  let best: number | null = null, bd = 1e9;
  for (const s of SPOTS) {
    const c = project(cam, [s.x, 0, s.z]); if (!c) continue;
    const d = Math.hypot((x - c.x) / (c.s * 1.6), (y - c.y) / (c.s * 1.1));
    const o = occupant(m, s.id), feet = o ? project(cam, [o.x, 0, o.z]) : null, hh = o && feet ? 2.3 * SIZE[o.char] * feet.s : 0; // (también vale tocar al que está parado ahí)
    const onBody = !!feet && x > feet.x - hh * 0.3 && x < feet.x + hh * 0.3 && y > feet.y - hh && y < feet.y;
    const score = onBody ? 0.5 : d;
    if (score < 1 && score < bd) { bd = score; best = s.id; }
  }
  return best;
}
