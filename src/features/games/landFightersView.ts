// Land of Fighters: la pantalla en 2D. Dibuja el fondo, la sombra y al personaje elegido en un canvas común.
import octagonoUrl from './assets/fighters/octagono.webp';
import { ARENA, characterOf, growOf, isTiny, smallOf, isPower, isSpecial, isTriple, kindOf, type CharacterId, type Fighter, type Triple } from './landFighters';
import { DRAWN, createRobot, robotPose, settleLimbs, type Sheets, type Robot, type RobotPose } from './landFightersRobot';
import { SIDES, blend, newBlender, newSkeleton, solve, spinOf, unflat, type Side } from './landFightersRig';
import { createFx, type Body, type Spot, type XY } from './landFightersFx';
import { newArms, poseArms, stepArms, swings } from './landFightersArms';
import { fallOffset, lyingX } from './landFightersFinish';
import { GIB_PARTS, newGibs, stepGibs, type GibPart, type Gibs, type Limb } from './landFightersGibs';
import { darkOf, type PowerEvent, type Shot } from './landFightersPowers';
import { drawCrates, drawPops, type Pop } from './landFightersCrates';
import type { Crate } from './landFightersTraining';
import { drawBlood, drawSplat, drawStains, drip, BLOOD, goreOf, newBlood, type GorePart, pool, splash, stepBlood } from './landFightersBlood';

const images = new Map<string, Promise<HTMLImageElement>>();
function load(url: string) {
  let p = images.get(url); if (!p) images.set(url, p = new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { images.delete(url); bad(new Error(url)); }; i.src = url; }));
  return p;
}
const sheetsOf = new Map<string, Promise<Sheets>>();
// Endurecer el difuminado de los cortes una sola vez al cargar la hoja.
// Conservar el antialiasing del contorno, sin velos sobre las capas de atrás.
function prepareSheet(image: HTMLImageElement, robot?: Robot) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  for (let i = 3; i < data.length; i += 4) {
    data[i] = (data[i] - 96) * 4;
  }
  // Redondear únicamente el extremo cortado. Los contornos exteriores,
  // vendas y detalles del resto de la pieza se mantienen intactos.
  if (robot === DRAWN.tony || robot === DRAWN.duro) {
    const cap = (name: string, pin: number[], radius: number, sign: number) => {
      const [x, y, w, h, left, top, width, height] = robot.atlas[name];
      for (let row = 0; row < h; row++) {
        const dy = (top + (row + 0.5) * height / h - pin[1]) * sign;
        if (dy < -25) continue;
        for (let col = 0; col < w; col++) {
          const dx = left + (col + 0.5) * width / w - pin[0];
          const i = ((y + row) * canvas.width + x + col) * 4 + 3;
          const edge = radius + Math.max(0, -dy) * 0.7 - Math.hypot(dx, Math.max(0, dy));
          data[i] = Math.min(data[i], 128 + edge * 127);
        }
      }
    };
    cap('shin', robot.at.shin[1], 45, 1);
    cap('upF', robot.at.shF, 52, -1);
  }
  if (robot === DRAWN.champ) {
    // El pectoral que quedaba detrás de la guardia tiene volumen pero no
    // textura. Transferir el relieve del hombro, conservando la luz del torso.
    const [tx, ty] = robot.atlas.torso, [ax, ay] = robot.atlas.upN;
    const stride = canvas.width * 4;
    for (let y = 82; y < 235; y++) for (let x = 98; x < 288; x++) {
      const u = (x - 193) / 95, v = (y - 158) / 77;
      const weight = Math.min(1, Math.max(0, (1 - u * u - v * v) * 3));
      if (!weight) continue;
      const src = (ay + Math.round(74 + 45 * v)) * stride + (ax + Math.round(134 + 67 * u)) * 4;
      const dst = (ty + y) * stride + (tx + x) * 4;
      if (data[src + 3] !== 255 || !data[dst + 3]) continue;
      const grain = data[src + 1] - (data[src - 7] + data[src + 9] + data[src - 2 * stride + 1] + data[src + 2 * stride + 1]) / 4;
      const relief = (data[src + 1] - 110) * 0.56 + grain * 0.45;
      for (let c = 0; c < 3; c++) data[dst + c] += weight * relief;
    }
  }
  if (robot === DRAWN.champ || robot === DRAWN.duro || robot === DRAWN.tony) {
    // Fundir la costura inferior con la tela opaca de respaldo. El borde
    // exterior y el elástico permanecen sólidos.
    const [x, y, w, h] = robot.atlas.pelvis;
    for (let row = Math.floor(h * 0.59); row < h; row++) {
      const t = Math.min(1, (h - row) / (h * 0.41));
      for (let col = 0; col < w; col++) {
        const i = ((y + row) * canvas.width + x + col) * 4 + 3;
        data[i] *= t * t * (3 - 2 * t);
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (robot === DRAWN.champ) {
    // La pose original oculta parte del bíceps detrás del guante. Reconstruir
    // esa zona por debajo del dibujo, con fibras del mismo brazo.
    ctx.globalCompositeOperation = 'destination-over';
    for (const [name, cx, cy, rx, ry] of [['upN', 99, 158, 65, 72], ['upF', 95, 180, 42, 53]] as const) {
      const [x, y] = robot.atlas[name];
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x + cx, y + cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, x + 48, y + 66, 71, 65, x + cx - rx, y + cy - ry, rx * 2, ry * 2);
      ctx.fillStyle = '#743923';
      ctx.fill();
      ctx.restore();
    }
  }
  return canvas;
}
function sheets(url: string, robot?: Robot): Promise<Sheets> {
  let p = sheetsOf.get(url); if (p) return p;
  sheetsOf.set(url, p = load(url).then(image => {
    const lit = prepareSheet(image, robot); // la copia oscura para el brazo y la pierna de atrás
    const far = document.createElement('canvas'); far.width = lit.width; far.height = lit.height; const c = far.getContext('2d')!;
    c.drawImage(lit, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(16,14,34,.34)'; c.fillRect(0, 0, far.width, far.height); return { lit, far };
  }).catch(e => { sheetsOf.delete(url); throw e; }));
  return p;
}

// Un personaje listo para dibujar. `ctx` con el origen en el piso, bajo el personaje, en metros y la Y para arriba.
// `gore`: las salpicaduras de su propia sangre, pegadas a cada parte del cuerpo (después de `draw`, recortadas a la silueta).
// `spot` y `bones`: dónde tiene la mano, la boca, el pecho… y sus huesos, en el mundo (para los ataques especiales).
// `limbs`: de dónde a dónde va cada pedazo (en metros, desde sus pies y ya espejado); `gib`: dibuja uno solo, con el corte ensangrentado.
// `arm`: un brazo suelto y estirado (0 = el de adelante), con el puño en x, y (los de Frankenstein cuando vuelan).
export interface Puppet { arm: (ctx: CanvasRenderingContext2D, f: Fighter, i: number, x: number, y: number, angle: number) => void; limbs: (f: Fighter) => Limb[]; gib: (ctx: CanvasRenderingContext2D, f: Fighter, part: GibPart, gore: boolean) => void; spot: (s: Spot, f: Fighter) => XY; bones: (f: Fighter) => [XY, XY][]; gore: (ctx: CanvasRenderingContext2D, f: Fighter, amount: number) => void; draw: (ctx: CanvasRenderingContext2D, f: Fighter, time: number, dt: number, bones?: boolean) => void }
function drawBones(ctx: CanvasRenderingContext2D, links: [number, number, number, number][]) {
  ctx.lineCap = 'round'; for (const [w, c] of [[0.03, '#0b1220'], [0.016, '#7dd3fc']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; for (const l of links) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); } }
  for (const l of links) for (const [x, y] of [[l[0], l[1]], [l[2], l[3]]]) { ctx.beginPath(); ctx.arc(x, y, 0.026, 0, 7); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 0.008; ctx.stroke(); }
}
// La estela de los golpes de tres teclas: [desde, hasta, con qué].
const TRAILS: Record<Triple, readonly [number, number, 'punch' | 'kick']> = { frontKick: [0.2, 0.56, 'kick'], rush: [0.86, 1.06, 'punch'], tripleKick: [0.7, 0.9, 'kick'], launcher: [0.4, 0.64, 'punch'], diagKick: [0.16, 0.42, 'kick'], smash: [0.44, 0.7, 'punch'] };
// La boca de los que escupen, en metros desde la base del cuello: [adelante, arriba].
const MOUTH: Partial<Record<CharacterId, XY>> = { mutante: [0.4, -0.2], destroyer: [0.2, 0.05], piranha: [0.34, 0.05], xeno: [0.31, 0.02] }; // (la de Black Destroyer es el visor)
export async function loadPuppet(id: CharacterId): Promise<Puppet> {
  const blender = newBlender(), sk = newSkeleton();
  const R = DRAWN[id], art = createRobot(R, await sheets(R.url, R)); let wide = R.wide, block = 0, free: Record<Side, number> = { L: 0, R: 0 }, last: RobotPose | null = null;
  const splats = goreOf(id), arms = newArms();
  const world = (p: number[], f: Fighter): XY => { const m = last!, k = 1 / R.px, x = (p[0] - m.waist[0]) * k, y = (p[1] - m.waist[1]) * k, c = Math.cos(spin), s = Math.sin(spin); return [f.x + f.face * (m.waist[0] * k + x * c - y * s), f.y + m.waist[1] * k + x * s + y * c]; };
  let spin = 0, trail: { x: number; y: number; t: number }[] = []; // cuánto está girado el cuerpo entero y la estela del golpe especial
  return { spot(s, f) {
    const m = last; if (!m) return [f.x + f.face * 0.4, f.y + 1.3];
    const lead: Side = f.face > 0 ? 'L' : 'R', rear: Side = lead === 'L' ? 'R' : 'L'; if (s === 'foot') return world(m.ankle[lead], f); if (s === 'lead') return world(m.fist[lead], f); if (s === 'rear') return world(m.fist[rear], f);
    const up = R.at.waist[1] - R.at.neck[1], neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up], c = Math.cos(m.torso), n = Math.sin(m.torso), hc = Math.cos(m.head), hn = Math.sin(m.head), g = growOf(id), [mx, my] = (MOUTH[id] ?? [0.17, 0.07]).map(v => v * g);
    if (s === 'mouth') return world([neck[0] + (mx * hc - my * hn) * R.px, neck[1] + (mx * hn + my * hc) * R.px], f);
    const [dx, dy] = (s === 'chest' ? [0.16, -0.14] : [-0.5, 0.42]).map(v => v * g); return world([neck[0] + (dx * c - dy * n) * R.px, neck[1] + (dx * n + dy * c) * R.px], f);
  }, bones(f) { const m = last; return m ? robotLinks(R, m).map(([a, b, c, d]): [XY, XY] => [world([a * R.px, b * R.px], f), world([c * R.px, d * R.px], f)]) : []; },
  gore(ctx, f, amount) {
    const m = last; if (!m) return; const size = 800 / R.px, k = 1 / R.px, up = R.at.waist[1] - R.at.neck[1], neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up], crown = [neck[0] - Math.sin(m.head) * up * 0.6, neck[1] + Math.cos(m.head) * up * 0.6];
    const near: Side = f.face > 0 ? 'R' : 'L', far: Side = near === 'R' ? 'L' : 'R';
    const bones: Record<GorePart, [number[], number[]]> = { torso: [m.waist, neck], head: [neck, crown], upN: [m.shoulder[near], m.elbow[near]], foreN: [m.elbow[near], m.fist[near]], upF: [m.shoulder[far], m.elbow[far]], foreF: [m.elbow[far], m.fist[far]], thighN: [m.hip[near], m.knee[near]], shinN: [m.knee[near], m.ankle[near]], thighF: [m.hip[far], m.knee[far]], shinF: [m.knee[far], m.ankle[far]] };
    ctx.save(); ctx.scale(f.face, 1); if (spin) { ctx.translate(m.waist[0] * k, m.waist[1] * k); ctx.rotate(spin); ctx.translate(-m.waist[0] * k, -m.waist[1] * k); }
    for (const s of splats) { const [a, b] = bones[s.part], dx = (b[0] - a[0]) * k, dy = (b[1] - a[1]) * k; ctx.save(); ctx.translate(a[0] * k + dx * s.u, a[1] * k + dy * s.u); ctx.rotate(Math.atan2(dy, dx)); ctx.scale(size, size); ctx.translate(0, s.v); drawSplat(ctx, s, characterOf(id).blood, amount); ctx.restore(); }
    ctx.restore();
  }, arm(ctx, f, i, x, y, angle) {
    const m = last; if (!m) return; const lead: Side = f.face > 0 ? 'L' : 'R', s: Side = i ? (lead === 'L' ? 'R' : 'L') : lead, l = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]), up = l(m.shoulder[s], m.elbow[s]), all = up + l(m.elbow[s], m.fist[s]);
    const at = (v: [number, number]) => ({ ...{ L: v, R: v } }), pose: RobotPose = { ...m, torso: 0, shoulder: at([-all, 0]), elbow: at([up - all, 0]), fist: at([0, 0]) };
    ctx.save(); ctx.translate(x, y); ctx.scale(f.face, 1); ctx.rotate(angle); art.draw(ctx, pose, f.face, 0, i ? 'armN' : 'armF'); ctx.restore();
  }, limbs(f) {
    const m = last; if (!m) return []; const k = 1 / R.px, near: Side = f.face > 0 ? 'R' : 'L', far: Side = near === 'R' ? 'L' : 'R', w = characterOf(id).body, g = growOf(id), p = (v: number[]): XY => [f.face * v[0] * k, v[1] * k], up = R.at.waist[1] - R.at.neck[1];
    const neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up], crown = [neck[0] - Math.sin(m.head) * up * 0.6, neck[1] + Math.cos(m.head) * up * 0.6], crotch = [m.waist[0], m.waist[1] - up * 0.42];
    const at: Record<GibPart, [number[], number[], number]> = { head: [neck, crown, 0.15 * g], torso: [crotch, neck, w * 0.46], armN: [m.shoulder[near], m.fist[near], 0.085 * g], armF: [m.shoulder[far], m.fist[far], 0.085 * g], legN: [m.hip[near], m.ankle[near], 0.11 * g], legF: [m.hip[far], m.ankle[far], 0.11 * g] };
    return GIB_PARTS.map(part => ({ part, a: p(at[part][0]), b: p(at[part][1]), thick: at[part][2] }));
  }, gib(ctx, f, part, gore) {
    const m = last; if (!m) return; ctx.save(); ctx.scale(f.face, 1); if (!gore) { art.draw(ctx, m, f.face, 0, part); ctx.restore(); return; }
    // El corte: carne oscura con el borde brillante, pegada a la punta de la pieza (con 'source-atop', solo sobre el dibujo).
    const k = 1 / R.px, near: Side = f.face > 0 ? 'R' : 'L', far: Side = near === 'R' ? 'L' : 'R', up = R.at.waist[1] - R.at.neck[1], neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up], c = BLOOD[characterOf(id).blood], g = growOf(id);
    const cuts: number[][] = part === 'head' ? [neck] : part === 'torso' ? [neck, m.shoulder[near], m.shoulder[far], m.hip[near], m.hip[far]] : [part === 'armN' ? m.shoulder[near] : part === 'armF' ? m.shoulder[far] : part === 'legN' ? m.hip[near] : m.hip[far]];
    for (const [n, [x, y]] of cuts.entries()) for (const [r, color, a] of [[0.125, c[1], 0.85], [0.085, c[0], 0.9], [0.035, c[1], 0.9]] as const) {
      ctx.globalAlpha = a; ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i < 22; i++) { const q = i / 22 * 6.2832, s = n * 2 + part.length, l = r * g * (part === 'torso' && n ? 0.75 : 1) * (0.85 + 0.5 * Math.abs(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453 % 1)); ctx[i ? 'lineTo' : 'moveTo'](x * k + Math.cos(q) * l, y * k + Math.sin(q) * l); } ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.restore();
  }, draw(ctx, f, time, dt, bones) {
    const pose = blend(blender, f, time, dt), p = unflat(pose); solve(pose, sk);
    wide += ((f.phase === 'ground' && !f.move && !f.duck && Math.abs(f.vx) > 0.25 ? 0.95 : R.wide) - wide) * Math.min(1, dt * 7); free = { L: 1 - p.freeL[0], R: 1 - p.freeR[0] };
    block += ((f.guard ? 1 : 0) - block) * Math.min(1, dt * 22); const m = robotPose(R, sk, f.face, free, wide, block);
    if (f.hurt !== 'ko') { stepArms(arms, f, isPower(f.move) || swings(f.move) ? f.move : null, dt); poseArms(m, R, f.face, arms); }
    if (f.hurt === 'ko') settleLimbs(m, R, f.face, f.hurtT);
    m.down = f.hurt === 'ko' ? Math.min(1, f.hurtT / 0.5) : 0; last = m;
    // La vuelta en el aire. Si lo cortan a la mitad, termina de enderezarse solo; el que sale volando va tirado para atrás.
    if (f.move === 'flipKick' || f.move === 'dropKick' || f.move === 'diagKick' || f.move === 'frontKick' || f.move === 'torpedo' || f.move === 'missileKick') spin = spinOf(f.move, f.moveT);
    else { spin = Math.atan2(Math.sin(spin), Math.cos(spin)); const lean = f.hurt && f.hurt !== 'ko' && f.flung && f.phase === 'air' ? 0.8 : 0; spin += (lean - spin) * (1 - Math.exp(-dt * 13)); if (Math.abs(spin) < 0.002) spin = 0; }
    const pivot = [m.waist[0] / R.px, m.waist[1] / R.px], near: Side = f.face > 0 ? 'R' : 'L';
    const mark = (tip: number[]) => { const x = tip[0] / R.px - pivot[0], y = tip[1] / R.px - pivot[1], c = Math.cos(spin), s = Math.sin(spin); trail.push({ x: f.x + f.face * (pivot[0] + x * c - y * s), y: f.y + pivot[1] + x * s + y * c, t: 0 }); };
    if (dt > 0) {
      trail = trail.filter(p => (p.t += dt) < 0.2);
      const [from, to, limb] = isTriple(f.move) ? TRAILS[f.move] : [9, 9, 'kick'] as const; if (f.move && f.moveT > from && f.moveT < to) mark(limb === 'punch' ? m.fist[near === 'R' ? 'L' : 'R'] : m.ankle[near === 'R' ? 'L' : 'R']);
      if (f.move && isSpecial(f.move) && f.moveT > (f.move === 'slam' ? 0.27 : 0.09) && f.moveT < (f.move === 'slam' ? 0.66 : 0.44)) { const tip = f.move === 'slam' ? m.fist[near === 'R' ? 'L' : 'R'] : m.ankle[near]; mark(tip); }
    }
    if (trail.length > 1) {
      ctx.save(); ctx.translate(-f.x, -f.y); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i], k = 1 - b.t / 0.2; ctx.strokeStyle = `rgba(255,244,214,${0.5 * k * k})`; ctx.lineWidth = (0.02 + 0.2 * k) * Math.min(1, growOf(id) * 1.3); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.scale(f.face, 1); if (spin) { ctx.translate(pivot[0], pivot[1]); ctx.rotate(spin); ctx.translate(-pivot[0], -pivot[1]); } ctx.globalAlpha = bones ? 0.45 : 1; art.draw(ctx, m, f.face, dt, undefined, f.flown); ctx.globalAlpha = 1; if (bones) drawBones(ctx, robotLinks(R, m)); ctx.restore();
  } };
}
function robotLinks(R: Robot, m: RobotPose): [number, number, number, number][] {
  const k = 1 / R.px, up = R.at.waist[1] - R.at.neck[1], l = (a: number[], b: number[]): [number, number, number, number] => [a[0] * k, a[1] * k, b[0] * k, b[1] * k], neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up];
  return [l(m.waist, neck), ...SIDES.flatMap(s => [l(neck, m.shoulder[s]), l(m.shoulder[s], m.elbow[s]), l(m.elbow[s], m.fist[s]), l(m.waist, m.hip[s]), l(m.hip[s], m.knee[s]), l(m.knee[s], m.ankle[s])])];
}
// El ancho de la sombra de cada uno, en metros.
const shadowOf = (id: CharacterId) => DRAWN[id].shadow;
export function drawShadow(ctx: CanvasRenderingContext2D, id: CharacterId, height: number) {
  const k = 1 / (1 + height * 0.7), w = shadowOf(id) * (0.75 + 0.25 * k); ctx.save(); ctx.scale(w, 0.075); const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
  g.addColorStop(0, `rgba(2,4,10,${0.72 * k})`); g.addColorStop(0.6, `rgba(2,4,10,${0.45 * k})`); g.addColorStop(1, 'rgba(2,4,10,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
}

// Coordenadas de las unidades de flash en la ilustración del octágono.
// La secuencia usa el reloj del combate para respetar pausa y cámara lenta.
const cameras = [
  [136, 452], [341, 382], [487, 368], [627, 357],
  [840, 352], [970, 346], [1112, 351],
  [1319, 355], [1464, 368], [1611, 385], [1800, 453],
] as const;
const shots = [
  [0.85, 5], [1.63, 2], [2.54, 7], [3.12, 4], [4.29, 10],
  [5.05, 0], [5.92, 6], [6.74, 3], [7.98, 5], [8.71, 9],
  [9.45, 1], [10.37, 8], [11.21, 4], [12.18, 6],
] as const;

function ringsideFlash(ctx: CanvasRenderingContext2D, time: number, left: number, top: number, scale: number, scaleX: number) {
  const phase = time % 13.2;
  for (const [start, index] of shots) {
    const age = phase - start;
    if (age < 0 || age >= 0.23) continue;
    const [x, y] = cameras[index];
    const cx = left + x * scaleX;
    if (cx < -90 * scale || cx > ctx.canvas.width + 90 * scale) continue;
    ctx.save();
    ctx.translate(cx, top + y * scale);
    ctx.scale(scale * 0.68, scale * 0.68);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, age / 0.024) * Math.exp(-Math.max(0, age - 0.048) * 23);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 98);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.1, '#effcff');
    glow.addColorStop(0.26, 'rgba(181,225,255,.72)');
    glow.addColorStop(1, 'rgba(101,166,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-98, -98, 196, 196);
    ctx.fillStyle = '#f6fdff';
    ctx.beginPath();
    ctx.moveTo(-62, 0); ctx.lineTo(-6, -3); ctx.lineTo(0, -37); ctx.lineTo(6, -3);
    ctx.lineTo(62, 0); ctx.lineTo(6, 3); ctx.lineTo(0, 37); ctx.lineTo(-6, 3);
    ctx.closePath(); ctx.fill();
    // Reflejo difuso sobre la lona debajo de la cámara.
    ctx.translate(0, 155);
    ctx.scale(1.4, 0.26);
    ctx.globalAlpha *= 0.21;
    ctx.fillStyle = glow;
    ctx.fillRect(-98, -98, 196, 196);
    ctx.restore();
  }
}

// Continuación del techo por encima de la ilustración durante los saltos.
function arenaRoof() {
  const roof = document.createElement('canvas');
  roof.width = 1922;
  roof.height = 410;
  const c = roof.getContext('2d')!;
  const base = c.createLinearGradient(0, 0, 0, roof.height);
  base.addColorStop(0, '#070910'); base.addColorStop(1, '#08090d');
  c.fillStyle = base; c.fillRect(0, 0, roof.width, roof.height);
  for (const [x, color] of [[175, '#039dcb'], [961, '#b6a68b'], [1747, '#b12616']] as const) {
    const beam = c.createRadialGradient(x, 426, 0, x, 426, 245);
    beam.addColorStop(0, color + '80'); beam.addColorStop(1, color + '00');
    c.fillStyle = beam; c.fillRect(x - 245, 0, 490, roof.height);
  }
  for (const y of [78, 169, 260, 351]) {
    c.strokeStyle = '#242530';
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x < roof.width; x += 56) {
      c.moveTo(x, y); c.lineTo(x + 28, y + 25); c.lineTo(x + 56, y);
    }
    c.stroke();
    c.fillStyle = '#040508';
    for (const dy of [0, 25]) c.fillRect(0, y + dy - 3, roof.width, 7);
  }
  return roof;
}

// Un golpe para mostrar: dónde pegó, para qué lado, de quién es la sangre y la fuerza (1 = una piña fuerte).
export interface Impact { x: number; y: number; dir: number; victim: CharacterId; force: number; side?: 0 | 1 } // (side: cuál de los dos; hace falta si son el mismo personaje)
// Con `crates` (el entrenamiento) el segundo luchador se dibuja solo si se lo sumó con `setRival`. `point`: el "+1" de una caja rota.
// `setMimic`: el dibujo del rival, para cuando Diabliator se convierte en él.
export interface FighterView { setMimic: (side: 0 | 1, model: Puppet | null) => void; setPlayer: (next: CharacterId, model: Puppet) => void; setRival: (model: Puppet | null) => void; power: (e: PowerEvent, dir: number) => void; hit: (i: Impact) => void; spark: () => void; clean: () => void; render: (f: Fighter, foe: Fighter, time: number, dt: number, shots?: Shot[], crates?: readonly Crate[]) => void; point: (x: number, y: number) => void; resize: (w: number, h: number, ratio: number) => void; setBones: (on: boolean) => void; burst: (side: 0 | 1, dir: number) => void; onLand: ((force: number) => void) | null }
export async function createFighterView(canvas: HTMLCanvasElement, id: CharacterId, rival: CharacterId): Promise<FighterView> {
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('canvas');
  const [backdrop, initial, second] = await Promise.all([load(octagonoUrl), loadPuppet(id), loadPuppet(rival)]);
  let own = initial, dummy: Puppet | null = null, rivalArt = second, puppet = own, other = rivalArt; const masks: (Puppet | null)[] = [null, null];
  const roof = arenaRoof();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dim = 0.06; let W = 1, H = 1, camX = 0, span = 0, bones = false, shake = 0, quake = 0, tall = 0, punch = 0, roomy = 0, pops: Pop[] = [];
  const fx = createFx(), blood = newBlood(); let dust: { x: number; y: number; vx: number; vy: number; r: number; t: number }[] = [];
  const halo = document.createElement('canvas'), haloCtx = halo.getContext('2d')!, glowed = document.createElement('canvas'), glowedCtx = glowed.getContext('2d')!;
  const flash = [0, 0], lastX = [NaN, NaN], hot = document.createElement('canvas'), hotCtx = hot.getContext('2d')!;
  // El noqueado cae de espaldas: gira sobre los talones hasta quedar acostado, con un rebote chico.
  const lift0 = (o: Fighter) => (isTiny(o.id) ? 0.16 * growOf(o.id) : 0.14 + (characterOf(o.id).body - 0.43) * 0.85); // (a qué altura queda el que está acostado)
  let gone: 0 | 1 | null = null, pieces: Gibs | null = null, kick = 0; // el que explotó y sus pedazos
  const fallen = (o: Fighter) => {
    if (o.hurt !== 'ko') return;
    const t = o.hurtT, k = Math.min(1, Math.max(0, (t - 0.06) / 0.5));
    const a = k * k * (3 - 2 * k);
    const bounce = t > 0.56 && t < 0.86 ? Math.sin((t - 0.56) / 0.3 * Math.PI) * 0.06 * smallOf(o.id) : 0;
    ctx.translate(o.face * fallOffset(o) * a, lift0(o) * a + bounce);
    ctx.rotate(o.face * (Math.PI / 2 * a - bounce));
  };
  const view: FighterView = {
    onLand: null,
    burst(side, dir) { gone = side; pieces = null; kick = dir; shake = 1.2; quake = Math.max(quake, 0.8); punch = 1; },
    setMimic(side, model) { masks[side] = model; },
    setPlayer(next, model) { id = next; own = model; },
    setRival(model) { dummy = model; if (model) rivalArt = model; lastX[1] = NaN; },
    power(e, dir) { fx.event(e, dir); if (e.type === 'quake') { shake = 1.1; punch = 0.6; quake = 1.25; } else if (e.type === 'boom') shake = Math.max(shake, 0.5 * e.size); else if (e.type === 'buff') shake = Math.max(shake, 0.6); else if (e.type === 'bolt') { shake = Math.max(shake, 0.9); punch = Math.max(punch, 0.45); } else if (e.type === 'poof') shake = Math.max(shake, 0.35); else if (e.type === 'laser') shake = Math.max(shake, 0.45); else if (e.type === 'shot' && e.kind === 'bullet') shake = Math.max(shake, 0.2); },
    hit(i) { if (i.force < 0.4) { splash(blood, i.x, i.y, i.dir, characterOf(i.victim).blood, -0.45); return; } splash(blood, i.x, i.y, i.dir, characterOf(i.victim).blood, i.force * (isTiny(i.victim) ? 0.75 : 1)); shake = Math.max(shake, 0.5 * i.force); punch = Math.max(punch, Math.min(1, 0.55 * i.force)); flash[i.side ?? (i.victim === id ? 0 : 1)] = 0.11; },
    spark() { shake = Math.max(shake, 0.15); }, // (bloqueó: sin sangre)
    clean() { blood.drops = []; blood.jets = []; blood.puffs = []; blood.stains = []; dust = []; pops = []; gone = null; pieces = null; fx.clean(); },
    point(x, y) { pops.push({ x, y, t: 0 }); },
    render(f, foe, time, dt, shots = [], crates) {
      puppet = f.mask ? masks[0] ?? own : own; other = foe.mask ? masks[1] ?? rivalArt : rivalArt; // (Diabliator, convertido en su rival)
      const solo = !!crates, alone = solo && !dummy;
      // Metros a píxeles: entran los robots con sus lanzamisiles y el salto. El piso va pegado al fondo, así nadie patina.
      // Si los dos se separan, la cámara se aleja para que entren.
      // Al noqueado se lo ve entero, acostado.
      const ends = solo ? [f.x - 2.2, f.x + 2.2, ...(alone ? [] : [foe.x - 0.6, foe.x + 0.6])] : [f, foe].flatMap((o, n) => (n === gone && pieces ? pieces.gibs.map(p => p.s.x) : o.hurt === 'ko' ? [o.x, o.x + o.face * fallOffset(o), o.x + o.face * (fallOffset(o) - 2.65 * smallOf(o.id))] : [o.x])), low = Math.min(...ends), high = Math.max(...ends);
      const apart = high - low + 1.9; span = span ? span + (apart - span) * Math.min(1, dt * 5) : apart;
      punch = Math.max(0, punch - dt * 5.5); const top0 = solo ? f.y : Math.max(f.y, foe.y); tall += (Math.max(0, top0 - 0.7) - tall) * Math.min(1, dt * 9); // (en los saltos altos se aleja un poco, así se lo ve entero; en cada golpe se acerca un instante)
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high';
      let m: number, floor: number;
      {
        const zoom = reducedMotion.matches || solo ? 1 : 1 + 0.045 * punch * punch;
        const frame = Math.max(1120, Math.min(1530, W / H * 740));
        // La escala abarca toda la simulación: cuerpos, distancias, sombras y golpes.
        m = Math.min(0.7 * 210 * Math.min(W * zoom / frame, H / 661), W / Math.max(span, apart), H * 0.88 / (solo ? 1 : top0 + 2.53));
        // En el entrenamiento entra la pila de cajas entera; si se sube arriba de todo, se aleja de a poco.
        const need = Math.max(4.35, top0 + 2.5), base = H * (W > H ? 0.76 : 0.58); roomy = roomy ? roomy + (need - roomy) * Math.min(1, dt * 7) : need; if (solo) m = Math.min(m, H * (W > H ? 0.76 : 0.7) / roomy);
        camX += ((low + high) / 2 - camX) * Math.min(1, dt * 6);
        const margin = W / (2 * m) - 0.95;
        camX = Math.min(low + margin, Math.max(high - margin, camX));
        // Mantener los extremos en coordenadas del mundo, aun cuando se separan.
        const bw = Math.max(W / 0.96, (2 * ARENA + 3.2) * m);
        const slack = (bw - W) / 2;
        const limit = Math.max(0, slack - bw * 0.02) / m;
        camX = Math.max(-limit, Math.min(limit, camX));
        const left = -slack - camX * m;
        const bh = Math.min(bw * 0.55, Math.max(H, m * 818 / 147));
        const scale = bh / backdrop.naturalHeight;
        const rise = Math.max(0, (solo ? roomy : top0 + 2.53) * m - base);
        floor = base + rise;
        const top = floor - 553 * scale;
        if (top > 0) {
          const rh = Math.max(top, bw * roof.height / roof.width);
          ctx.drawImage(roof, left, top - rh, bw, rh + 1);
        }
        ctx.drawImage(backdrop, left, top, bw, bh);
        ctx.fillStyle = `rgba(5,8,20,${dim})`; ctx.fillRect(left, top, bw, bh);
        // En vertical continuar sólo la textura limpia del borde de la lona.
        const edge = top + bh;
        if (edge < H) {
          ctx.save();
          ctx.translate(left, edge);
          const strip = 96 * bw / backdrop.naturalWidth;
          for (let row = 0; row * strip < H - edge; row++) {
            ctx.save();
            ctx.translate(0, row * strip);
            if (row % 2 === 0) { ctx.translate(0, strip); ctx.scale(1, -1); }
            ctx.drawImage(backdrop, 0, backdrop.naturalHeight - 96, backdrop.naturalWidth, 96, 0, -1, bw, strip + 2);
            ctx.restore();
          }
          ctx.restore();
          const shade = ctx.createLinearGradient(0, edge, 0, H);
          shade.addColorStop(0, 'rgba(5,8,20,.06)');
          shade.addColorStop(1, '#161a26');
          ctx.fillStyle = shade; ctx.fillRect(0, edge, W, H - edge);
        }
        if (!reducedMotion.matches) ringsideFlash(ctx, time, left, top, scale, bw / backdrop.naturalWidth);
      }
      stepBlood(blood, dt, ARENA + 0.75); shake = Math.max(0, shake - dt * 2.6); const jolt = reducedMotion.matches ? 0 : shake * shake * 0.12 * m, jx = Math.sin(time * 91) * jolt, jy = Math.cos(time * 77) * jolt * 0.6;
      const at = (o: { x: number }, draw: () => void) => { ctx.save(); ctx.translate(W / 2 + (o.x - camX) * m + jx, floor + jy); ctx.scale(m, -m); draw(); ctx.restore(); };
      const all = (alone ? [f] : [foe, f]).filter(o => !o.hidden && (gone === null || o !== (gone ? foe : f))); for (const o of all) if (o.hurt === 'ko' && o.hurtT > 0.5) pool(blood, o.x + o.face * (fallOffset(o) - 1.52 * smallOf(o.id)), characterOf(o.id).blood, 0.55 * smallOf(o.id) ** 0.5 * Math.min(1, (o.hurtT - 0.5) / 2.2));
      at({ x: 0 }, () => drawStains(ctx, blood));
      for (const o of all) at(o, () => {
        if (o.hurt === 'ko') {
          const k = Math.min(1, o.hurtT / 0.6);
          ctx.translate(o.face * (fallOffset(o) - 1.15 * smallOf(o.id)) * k, 0);
          ctx.scale(1 + 1.7 * k, 1 + k);
        }
        drawShadow(ctx, o.id, o.y);
      });
      // Tierra que levantan los pies cuando lo empujan o cae.
      for (const [n, o] of [[0, f], [1, foe]] as const) {
        if ((n && alone) || o.hidden) continue;
        const v = dt > 0 && !Number.isNaN(lastX[n]) ? (o.x - lastX[n]) / dt : 0; lastX[n] = o.x;
        if (o.phase !== 'air' && Math.abs(v) > 2 && dt > 0 && dust.length < 70) dust.push({ x: o.x + (Math.random() - 0.5) * 0.5, y: 0.03, vx: v * 0.15, vy: 0.25 + Math.random() * 0.5, r: 0.06 + Math.random() * 0.08, t: 0 });
      }
      at({ x: 0 }, () => { dust = dust.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.t / 0.45; if (k >= 1) return false; ctx.fillStyle = `rgba(190,196,210,${0.2 * (1 - k)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + 2 * k), 0, 7); ctx.fill(); return true; }); });
      // El golpeado: el cuerpo entero se va para atrás con el golpe y por un instante se pone blanco.
      const reel = (o: Fighter) => { if (o.hurt !== 'high' && o.hurt !== 'low') return; const u = Math.min(1, o.hurtT / o.stun), k = u < 0.18 ? u / 0.18 : Math.max(0, 1 - (u - 0.18) / 0.82); ctx.rotate(o.face * (o.hurt === 'high' ? 0.2 : -0.07) * k * k); };
      const body = (n: 0 | 1, o: Fighter, p: Puppet, t: number) => {
        const place = () => { ctx.translate(0, o.y); fallen(o); reel(o); };
        if (o.hurt === 'ko' && !bones) { // el noqueado: el cuerpo entero salpicado con su sangre
          if (hot.width !== W || hot.height !== H) { hot.width = W; hot.height = H; }
          hotCtx.setTransform(1, 0, 0, 1, 0, 0); hotCtx.globalCompositeOperation = 'source-over'; hotCtx.clearRect(0, 0, W, H); hotCtx.imageSmoothingQuality = 'high';
          at(o, () => { place(); hotCtx.setTransform(ctx.getTransform()); p.draw(hotCtx, o, t, dt); hotCtx.globalCompositeOperation = 'source-atop'; p.gore(hotCtx, o, Math.min(1, o.hurtT / 0.55)); });
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(hot, 0, 0); ctx.restore();
        } else at(o, () => { place(); p.draw(ctx, o, t, dt, bones); });
        if (flash[n] <= 0) return;
        flash[n] -= dt; if (hot.width !== W || hot.height !== H) { hot.width = W; hot.height = H; }
        hotCtx.setTransform(1, 0, 0, 1, 0, 0); hotCtx.globalCompositeOperation = 'source-over'; hotCtx.clearRect(0, 0, W, H);
        at(o, () => { place(); hotCtx.setTransform(ctx.getTransform()); hotCtx.imageSmoothingQuality = 'low'; p.draw(hotCtx, o, t, 0); });
        hotCtx.setTransform(1, 0, 0, 1, 0, 0); hotCtx.globalCompositeOperation = 'source-in'; hotCtx.fillStyle = '#fff3e0'; hotCtx.fillRect(0, 0, W, H);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.max(0, Math.min(1, flash[n] / 0.11)) * 0.85; ctx.drawImage(hot, 0, 0); ctx.restore();
      };
      const one = () => { if (gone !== 0 && !f.hidden) body(0, f, puppet, time); }, two = () => { if (gone !== 1 && !foe.hidden) body(1, foe, other, time + 0.4); };
      for (const o of all) if (isTiny(o.id) && o.hurt !== 'ko') at(o, () => { const s = growOf(o.id) / 0.3, y = o.y + 0.27 * s, r = 0.42 + 0.2 * s, g = ctx.createRadialGradient(0, y, 0.05, 0, y, r); g.addColorStop(0, 'rgba(214,226,255,.34)'); g.addColorStop(0.5, 'rgba(190,208,255,.17)'); g.addColorStop(1, 'rgba(190,208,255,0)'); ctx.fillStyle = g; ctx.fillRect(-r, y - r, 2 * r, 2 * r); }); // (una luz suave atrás del chiquito, para que no se pierda contra el fondo)
      if (gone !== null) scatter(gone ? foe : f, gone ? other : puppet, dt);
      const bodies: [Body, Body] = [{ f, spot: s => puppet.spot(s, f), bones: () => puppet.bones(f), arm: (c, i, x, y, a) => puppet.arm(c, f, i, x, y, a) }, { f: foe, spot: s => other.spot(s, foe), bones: () => other.bones(foe), arm: (c, i, x, y, a) => other.arm(c, foe, i, x, y, a) }];
      // El doble de daño: un resplandor pegado al contorno de la figura, por detrás (celeste El Duro; azul y a los saltos Karate Man y el que Thor electrocuta).
      const Q = 0.3, glowing = (o: Fighter, p: Puppet, t: number) => {
        const left = o.shock > 0 ? o.shock : o.buff; if (left <= 0 || o.hurt === 'ko') return; const hw = Math.ceil(W * Q), hh = Math.ceil(H * Q); if (halo.width !== hw || halo.height !== hh) { halo.width = hw; halo.height = hh; }
        haloCtx.setTransform(1, 0, 0, 1, 0, 0); haloCtx.globalCompositeOperation = 'source-over'; haloCtx.clearRect(0, 0, hw, hh);
        at(o, () => { ctx.translate(0, o.y); reel(o); const T = ctx.getTransform(); haloCtx.setTransform(T.a * Q, T.b * Q, T.c * Q, T.d * Q, T.e * Q, T.f * Q); p.draw(haloCtx, o, t, 0); });
        const el = o.id === 'karate' || o.shock > 0, beat = Math.floor(time * 16), fade = Math.min(1, left / 0.5) * (left < 1 ? 0.6 + 0.4 * Math.sin(time * 24) : 1), k = fade * (el ? 0.35 + 0.65 * Math.abs(Math.sin(beat * 12.9898) * 43758.5 % 1) : 0.9 + 0.1 * Math.sin(time * 9));
        haloCtx.setTransform(1, 0, 0, 1, 0, 0); haloCtx.globalCompositeOperation = 'source-in'; haloCtx.fillStyle = el ? '#3f6bff' : '#22bfff'; haloCtx.fillRect(0, 0, hw, hh);
        // Las copias corridas se suman en chico y al final se agranda una sola vez (así no traba los celulares).
        if (glowed.width !== hw || glowed.height !== hh) { glowed.width = hw; glowed.height = hh; } glowedCtx.globalCompositeOperation = 'source-over'; glowedCtx.clearRect(0, 0, hw, hh); glowedCtx.globalCompositeOperation = 'lighter';
        const x0 = Math.max(0, Math.floor((W / 2 + (o.x - camX) * m - 1.8 * m) * Q)), x1 = Math.min(hw, Math.ceil(x0 + 3.6 * m * Q)); if (x1 <= x0) return;
        for (const [r, a, n] of (el ? [[0.03, 0.12, 8], [0.075, 0.05, 10]] : [[0.035, 0.15, 8], [0.085, 0.085, 12], [0.15, 0.045, 14]]) as [number, number, number][]) for (let i = 0; i < n; i++) { const q = i / n * 6.2832, d = r * m * Q * (1 + 0.22 * Math.sin(time * 11 + i * 2.1)); glowedCtx.globalAlpha = a * k; glowedCtx.drawImage(halo, x0, 0, x1 - x0, hh, x0 + Math.cos(q) * d, Math.sin(q) * d - (el ? 0 : r * m * Q * 0.45), x1 - x0, hh); }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; 
        ctx.drawImage(glowed, x0, 0, x1 - x0, hh, x0 / Q, 0, (x1 - x0) / Q, hh / Q);
        ctx.restore();
      };
      if (crates) at({ x: 0 }, () => drawCrates(ctx, crates));
      if (!alone) glowing(foe, other, time + 0.4); glowing(f, puppet, time);
      at({ x: 0 }, () => fx.under(ctx, time, bodies)); if (gone !== null) parts(gone ? foe : f, gone ? other : puppet, at, false);
      if (alone) one(); else if (f.hurt && !foe.hurt) { one(); two(); } else { two(); one(); } // (el que pega va adelante)
      if (gone !== null) parts(gone ? foe : f, gone ? other : puppet, at, true);
      fx.step(dt, shots, bodies); at({ x: 0 }, () => fx.over(ctx, time, bodies, shots));
      at({ x: 0 }, () => { drawBlood(ctx, blood); });
      if (pops.length) { for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 0.8); at({ x: 0 }, () => drawPops(ctx, pops)); }
      // El pisotón: tiembla la cámara entera (el fondo, el piso y los dos), primero fuerte y después se va calmando.
      quake = Math.max(0, quake - dt); if (quake > 0 && !reducedMotion.matches) {
        const q = quake / 1.25, a = H * 0.034 * q * q, dx = a * (Math.sin(time * 71) + 0.5 * Math.sin(time * 113 + 1)) * 0.75, dy = a * (Math.sin(time * 83 + 2) + 0.5 * Math.cos(time * 127)), turn = 0.011 * q * q * Math.sin(time * 59), pad = 1 + 2.4 * (a * 1.6 + Math.abs(turn) * W * 0.5) / H;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.translate(W / 2 + dx, H / 2 + dy); ctx.rotate(turn); ctx.scale(pad, pad); ctx.drawImage(canvas, -W / 2, -H / 2); ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      const dark = Math.max(darkOf(f), alone ? 0 : darkOf(foe)); if (dark > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = dark; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } // (Pupo Man apagó la luz)
    },
    resize(w, h, ratio) { W = canvas.width = Math.max(1, Math.round(w * ratio)); H = canvas.height = Math.max(1, Math.round(h * ratio)); },
    setBones(on) { bones = on; },
  };
  // Los pedazos: el primer cuadro después de la explosión se arman con la pose que tenía tirado, y después vuelan solos.
  function scatter(o: Fighter, p: Puppet, dt: number) {
    const blood1 = characterOf(o.id).blood;
    if (!pieces) {
      const x = o.x + o.face * fallOffset(o), y = lift0(o), to = ([lx, ly]: [number, number]): [number, number] => [x - o.face * ly, y + o.face * lx], mid = lyingX(o);
      pieces = newGibs(p.limbs(o).map(l => ({ ...l, a: to(l.a), b: to(l.b) })), mid, kick, ARENA + 0.2);
      fx.event({ type: 'boom', kind: 'bigFire', x: mid, y: 0.55, size: 1.9 }, kick || 1);
      for (const [dx, dir, force] of [[0.3, 1, 2], [-0.3, -1, 2], [0.6, 1, 1.4], [-0.6, -1, 1.4]] as const) splash(blood, mid + dx, 0.45, dir, blood1, force);
      for (let i = 0; i < 110; i++) { const a = Math.random() * Math.PI, v = 3 + Math.random() * 6.5; drip(blood, mid + (Math.random() - 0.5), 0.35, Math.cos(a) * v, Math.sin(a) * v, blood1, 0.01 + 0.026 * Math.random() ** 2, -0.2 + Math.random() * 0.28); }
    }
    if (dt > 0) stepGibs(pieces, dt * 1.15, (x, depth, speed, first) => {
      for (let i = 0; i < Math.min(16, speed * 3); i++) drip(blood, x + (Math.random() - 0.5) * 0.2, 0.05, (Math.random() - 0.5) * speed * 0.9, Math.random() * speed * 0.42, blood1, 0.008 + 0.016 * Math.random(), depth + (Math.random() - 0.5) * 0.08);
      if (first) { blood.stains.push({ x, y: depth, rx: 0.16 + 0.03 * speed, ry: 0.035, a: 0.95, blood: blood1, tone: 0, shine: true }); view.onLand?.(Math.min(1, speed / 9)); }
    }, (x, y, vx, vy, depth) => { if (Math.random() < dt * 70) drip(blood, x, y + depth, vx * (0.2 + 0.5 * Math.random()) + Math.random() - 0.5, vy * (0.2 + 0.5 * Math.random()), blood1, 0.007 + 0.013 * Math.random(), depth); });
  }
  function parts(o: Fighter, p: Puppet, at: (o: { x: number }, draw: () => void) => void, front: boolean) {
    const ctx = canvas.getContext('2d')!; if (!pieces) return; const kind = kindOf(o.id), metal = kind === 'robot' || kind === 'cyborg', c = BLOOD[characterOf(o.id).blood], list = pieces.gibs.filter(g => g.depth < -0.06 === front).sort((a, b) => b.depth - a.depth);
    at({ x: 0 }, () => { for (const g of list) { const k = 1 / (1 + Math.max(0, g.s.y) * 1.2), w = (g.cut * Math.abs(Math.cos(g.s.a)) + 0.12) * 1.15; ctx.fillStyle = `rgba(2,4,10,${0.5 * k})`; ctx.beginPath(); ctx.ellipse(g.s.x, g.depth, w, 0.05, 0, 0, 7); ctx.fill(); } });
    if (hot.width !== W || hot.height !== H) { hot.width = W; hot.height = H; }
    for (const g of list) {
      // Cada pedazo se dibuja aparte en la zona que ocupa, para que la sangre quede solo sobre él.
      let box = [0, 0, 0, 0]; at({ x: 0 }, () => {
        const T = ctx.getTransform(), r = (g.cut + 1.1 * growOf(o.id)) * T.a, cx = T.e + g.s.x * T.a, cy = T.f - (g.s.y + g.depth) * T.a; box = [Math.max(0, Math.floor(cx - r)), Math.max(0, Math.floor(cy - r)), Math.min(W, Math.ceil(cx + r)), Math.min(H, Math.ceil(cy + r))];
        ctx.translate(g.s.x, g.s.y + g.depth); ctx.rotate(g.s.a - g.a0); ctx.translate(-g.x0, -g.y0); ctx.translate(o.x + o.face * fallOffset(o), lift0(o)); ctx.rotate(o.face * Math.PI / 2);
        const [x0, y0, x1, y1] = box; if (x1 <= x0 || y1 <= y0) return; hotCtx.setTransform(1, 0, 0, 1, 0, 0); hotCtx.globalCompositeOperation = 'source-over'; hotCtx.globalAlpha = 1; hotCtx.clearRect(x0, y0, x1 - x0, y1 - y0); hotCtx.setTransform(ctx.getTransform()); hotCtx.imageSmoothingQuality = 'high';
        p.gib(hotCtx, o, g.part, false); hotCtx.globalCompositeOperation = 'source-atop'; p.gore(hotCtx, o, 0.42); p.gib(hotCtx, o, g.part, true); hotCtx.globalCompositeOperation = 'source-over';
      });
      const [x0, y0, x1, y1] = box; if (x1 <= x0 || y1 <= y0) continue; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(hot, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); ctx.restore();
    }
    at({ x: 0 }, () => { for (const k of pieces!.chunks) if (k.depth < -0.06 === front) { ctx.save(); ctx.translate(k.x, k.y + k.depth); ctx.rotate(k.a); ctx.beginPath(); const n = 5 + k.shape % 3; for (let i = 0; i < n; i++) { const q = i / n * 6.2832, l = k.r * (0.65 + 0.5 * Math.abs(Math.sin(k.shape + i * 2.3))); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * l * 1.3, Math.sin(q) * l); } ctx.closePath(); ctx.fillStyle = metal ? ['#2b2f38', '#565d6b', '#8d96a6'][k.shape % 3] : c[k.shape % 2]; ctx.fill(); ctx.strokeStyle = metal ? '#0b0d12' : c[0]; ctx.lineWidth = 0.008; ctx.stroke(); ctx.fillStyle = metal ? '#d5dbe6' : c[2]; ctx.globalAlpha = 0.6; ctx.fillRect(-k.r * 0.4, k.r * 0.12, k.r * 0.6, k.r * 0.14); ctx.restore(); } });
  }
  return view;
}
