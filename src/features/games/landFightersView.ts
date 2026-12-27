// Land of Fighters: la pantalla en 2D. Dibuja el fondo, la sombra y al personaje elegido en un canvas común.
import hangarUrl from './assets/land-machines/fondos/fondo-13.webp';
import octagonoUrl from './assets/fighters/octagono.webp';
import { ARENA, STAGES, type CharacterId, type Fighter, type StageId } from './landFighters';
import { DRAWN, createRobot, robotPose, type Robot, type RobotPose } from './landFightersRobot';
import { createModelo, modeloUrl, type Sheets } from './landFightersModelo';
import { SIDES, blend, newBlender, newSkeleton, solve, unflat, type BoneName, type Side } from './landFightersRig';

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
export interface Puppet { draw: (ctx: CanvasRenderingContext2D, f: Fighter, time: number, dt: number, bones?: boolean) => void }
const LINKS: [BoneName, BoneName][] = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ...SIDES.flatMap(s => [['neck', `arm${s}`], [`arm${s}`, `fore${s}`], [`fore${s}`, `hand${s}`], ['pelvis', `leg${s}`], [`leg${s}`, `shin${s}`], [`shin${s}`, `foot${s}`], [`foot${s}`, `toes${s}`]] as [BoneName, BoneName][])];
function drawBones(ctx: CanvasRenderingContext2D, links: [number, number, number, number][]) {
  ctx.lineCap = 'round'; for (const [w, c] of [[0.03, '#0b1220'], [0.016, '#7dd3fc']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; for (const l of links) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); } }
  for (const l of links) for (const [x, y] of [[l[0], l[1]], [l[2], l[3]]]) { ctx.beginPath(); ctx.arc(x, y, 0.026, 0, 7); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 0.008; ctx.stroke(); }
}
export async function loadPuppet(id: CharacterId): Promise<Puppet> {
  const blender = newBlender(), sk = newSkeleton();
  if (id === 'modelo') {
    const art = createModelo(await sheets(modeloUrl));
    return { draw(ctx, f, time, dt, bones) {
      solve(blend(blender, f, time, dt), sk); ctx.globalAlpha = bones ? 0.45 : 1; art.draw(ctx, sk, blender.yaw); ctx.globalAlpha = 1;
      if (bones) { const c = Math.cos(blender.yaw), s = Math.sin(blender.yaw), p = (b: BoneName) => [sk[b].pos.x * c + sk[b].pos.z * s, sk[b].pos.y] as const; drawBones(ctx, LINKS.map(([a, b]) => [...p(a), ...p(b)])); }
    } };
  }
  const R = DRAWN[id], art = createRobot(R, await sheets(R.url, R)); let wide = R.wide, free: Record<Side, number> = { L: 0, R: 0 };
  return { draw(ctx, f, time, dt, bones) {
    const pose = blend(blender, f, time, dt), p = unflat(pose); solve(pose, sk);
    wide += ((f.phase === 'ground' && !f.move && !f.duck && Math.abs(f.vx) > 0.25 ? 0.95 : R.wide) - wide) * Math.min(1, dt * 7); free = { L: 1 - p.freeL[0], R: 1 - p.freeR[0] };
    const m = robotPose(R, sk, f.face, free, wide);
    ctx.save(); ctx.scale(f.face, 1); ctx.globalAlpha = bones ? 0.45 : 1; art.draw(ctx, m, f.face, dt); ctx.globalAlpha = 1; if (bones) drawBones(ctx, robotLinks(R, m)); ctx.restore();
  } };
}
function robotLinks(R: Robot, m: RobotPose): [number, number, number, number][] {
  const k = 1 / R.px, up = R.at.waist[1] - R.at.neck[1], l = (a: number[], b: number[]): [number, number, number, number] => [a[0] * k, a[1] * k, b[0] * k, b[1] * k], neck = [m.waist[0] - Math.sin(m.torso) * up, m.waist[1] + Math.cos(m.torso) * up];
  return [l(m.waist, neck), ...SIDES.flatMap(s => [l(neck, m.shoulder[s]), l(m.shoulder[s], m.elbow[s]), l(m.elbow[s], m.fist[s]), l(m.waist, m.hip[s]), l(m.hip[s], m.knee[s]), l(m.knee[s], m.ankle[s])])];
}
// El ancho de la sombra de cada uno, en metros.
const shadowOf = (id: CharacterId) => (id === 'modelo' ? 0.52 : DRAWN[id].shadow);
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

function ringsideFlash(ctx: CanvasRenderingContext2D, time: number, left: number, top: number, scale: number) {
  const phase = time % 13.2;
  for (const [start, index] of shots) {
    const age = phase - start;
    if (age < 0 || age >= 0.23) continue;
    const [x, y] = cameras[index];
    const cx = left + x * scale;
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
  roof.height = 240;
  const c = roof.getContext('2d')!;
  const base = c.createLinearGradient(0, 0, 0, roof.height);
  base.addColorStop(0, '#070910'); base.addColorStop(1, '#08090d');
  c.fillStyle = base; c.fillRect(0, 0, roof.width, roof.height);
  for (const [x, color] of [[175, '#039dcb'], [961, '#b6a68b'], [1747, '#b12616']] as const) {
    const beam = c.createRadialGradient(x, 256, 0, x, 256, 245);
    beam.addColorStop(0, color + '80'); beam.addColorStop(1, color + '00');
    c.fillStyle = beam; c.fillRect(x - 245, 0, 490, 240);
  }
  for (const y of [78, 169]) {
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

export interface FighterView { render: (f: Fighter, foe: Fighter, time: number, dt: number) => void; resize: (w: number, h: number, ratio: number) => void; setBones: (on: boolean) => void }
export async function createFighterView(canvas: HTMLCanvasElement, id: CharacterId, rival: CharacterId, stage: StageId): Promise<FighterView> {
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('canvas');
  const [backdrop, puppet, other] = await Promise.all([load(stage === 'hangar' ? hangarUrl : octagonoUrl), loadPuppet(id), loadPuppet(rival)]);
  const octagon = stage === 'octagono';
  const roof = octagon ? arenaRoof() : null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dim = STAGES.find(s => s.id === stage)!.dim; let W = 1, H = 1, camX = 0, camY = 0, span = 0, bones = false;
  return {
    render(f, foe, time, dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      let m: number, floor: number, lift = 0;
      if (octagon) {
        // El travesaño está en y=163 y el centro de la lona en y=553.
        // Con 210 px/m, la reja equivale a 1,86 m en el plano del combate.
        const apart = Math.abs(f.x - foe.x);
        const follow = 1 - Math.exp(-dt * 6);
        span = span ? span + (apart - span) * follow : apart;
        const jump = Math.min(1, Math.max(f.y, foe.y, 0) / 1.1);
        const focus = Math.max(0, Math.min(1, (span - 2) / 4.5));
        const frameWidth = Math.max(1120, Math.min(1530, W / H * 740));
        const visible = frameWidth + (backdrop.naturalWidth - frameWidth) * focus;
        const scale = Math.min(W / visible, H / (661 + 207 * jump));
        const bw = backdrop.naturalWidth * scale, bh = backdrop.naturalHeight * scale;
        m = 210 * scale;
        const slack = Math.max(0, (bw - W) / (2 * m));
        const center = (f.x + foe.x) / 2;
        camX += (center - camX) * follow;
        camX = Math.max(-slack, Math.min(slack, camX));
        const left = (W - bw) / 2 - camX * m;
        const top = (H - bh) / 2 + (36 + 162 * jump) * scale;
        floor = top + 553 * scale;
        ctx.fillStyle = '#070910';
        ctx.fillRect(0, 0, W, H);
        if (roof && top > 0) ctx.drawImage(roof, left, top - roof.height * scale, bw, roof.height * scale + 1);
        ctx.drawImage(backdrop, left, top, bw, bh);
        ctx.fillStyle = `rgba(5,8,20,${dim})`;
        ctx.fillRect(left, top, bw, bh);
        if (!reducedMotion.matches) ringsideFlash(ctx, time, left, top, scale);
      } else {
        // Metros a píxeles: entran los robots con sus lanzamisiles y el salto. El piso va pegado al fondo, así nadie patina.
        // Si los dos se separan, la cámara se aleja para que entren.
        const apart = Math.abs(f.x - foe.x) + 1.9; span = span ? span + (apart - span) * Math.min(1, dt * 5) : apart;
        const wide = W > H; m = Math.min(H / 3.2, W / Math.max(2.5, span)); floor = H * (wide ? 0.87 : 0.68);
        const bh = Math.max(H * 1.25, W / (backdrop.naturalWidth / backdrop.naturalHeight) * 1.05), bw = bh * backdrop.naturalWidth / backdrop.naturalHeight, slack = Math.max(0, (bw - W) / 2) / m;
        const follow = Math.min(1, dt * 5), want = Math.max(-slack, Math.min(slack, Math.max(-ARENA, Math.min(ARENA, (f.x + foe.x) / 2)))); camX += (want - camX) * follow;
        camY += (Math.max(0, f.y - 0.1) * 0.85 - camY) * Math.min(1, dt * 10);
        const ground = 0.84;
        lift = Math.min(camY * m, bh * 0.15);
        const left = (W - bw) / 2 - camX * m;
        const top = floor - bh * ground + lift;
        ctx.drawImage(backdrop, left, top, bw, bh);
        ctx.fillStyle = `rgba(5,8,20,${dim})`; ctx.fillRect(0, 0, W, H); // (más apagado que los personajes)
        const under = top + bh; if (under < H) { ctx.fillStyle = '#0a0d14'; ctx.fillRect(0, under - 1, W, H - under + 1); }
        if (top > 0) { ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, W, top + 1); }
      }
      const at = (o: Fighter, draw: () => void) => { ctx.save(); ctx.translate(W / 2 + (o.x - camX) * m, floor + lift); ctx.scale(m, -m); draw(); ctx.restore(); };
      at(foe, () => drawShadow(ctx, rival, foe.y)); at(f, () => drawShadow(ctx, id, f.y));
      at(foe, () => { ctx.translate(0, foe.y); other.draw(ctx, foe, time + 0.4, dt); }); at(f, () => { ctx.translate(0, f.y); puppet.draw(ctx, f, time, dt, bones); });
    },
    resize(w, h, ratio) { W = canvas.width = Math.max(1, Math.round(w * ratio)); H = canvas.height = Math.max(1, Math.round(h * ratio)); },
    setBones(on) { bones = on; },
  };
}
