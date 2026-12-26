// Land of Fighters: la pantalla en 2D. Dibuja el fondo, la sombra y al personaje elegido en un canvas común.
import hangarUrl from './assets/land-machines/fondos/fondo-13.webp';
import octagonoUrl from './assets/fighters/octagono.webp';
import { ARENA, STAGES, characterOf, type CharacterId, type Fighter, type StageId } from './landFighters';
import { DRAWN, createRobot, robotPose, type Robot, type RobotPose } from './landFightersRobot';
import { createModelo, modeloUrl, type Sheets } from './landFightersModelo';
import { SIDES, blend, newBlender, newSkeleton, solve, unflat, type BoneName, type Side } from './landFightersRig';
import { drawBlood, drawStains, newBlood, pool, splash, stepBlood } from './landFightersBlood';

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
const cameras = [[111, 390], [855, 388], [1159, 401], [1943, 409]] as const;
const shots = [[0.85, 1], [2.1, 3], [2.86, 2], [4.45, 0], [5.72, 2], [6.59, 1], [8.1, 3], [9.22, 0]] as const;

function ringsideFlash(ctx: CanvasRenderingContext2D, time: number, left: number, top: number, scale: number) {
  const phase = time % 10.5;
  for (const [start, index] of shots) {
    const age = phase - start;
    if (age < 0 || age >= 0.23) continue;
    const [x, y] = cameras[index];
    const cx = left + x * scale;
    if (cx < -90 * scale || cx > ctx.canvas.width + 90 * scale) continue;
    ctx.save();
    ctx.translate(cx, top + y * scale);
    ctx.scale(scale, scale);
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
    ctx.translate(0, 183);
    ctx.scale(1.4, 0.26);
    ctx.globalAlpha *= 0.21;
    ctx.fillStyle = glow;
    ctx.fillRect(-98, -98, 196, 196);
    ctx.restore();
  }
}

// Un golpe para mostrar: dónde pegó, para qué lado, de quién es la sangre y la fuerza (1 = una piña fuerte).
export interface Impact { x: number; y: number; dir: number; victim: CharacterId; force: number }
export interface FighterView { hit: (i: Impact) => void; clean: () => void; render: (f: Fighter, foe: Fighter, time: number, dt: number) => void; resize: (w: number, h: number, ratio: number) => void; setBones: (on: boolean) => void }
export async function createFighterView(canvas: HTMLCanvasElement, id: CharacterId, rival: CharacterId, stage: StageId): Promise<FighterView> {
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('canvas');
  const [backdrop, puppet, other] = await Promise.all([load(stage === 'hangar' ? hangarUrl : octagonoUrl), loadPuppet(id), loadPuppet(rival)]);
  const octagon = stage === 'octagono';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dim = STAGES.find(s => s.id === stage)!.dim; let W = 1, H = 1, camX = 0, camY = 0, span = 0, bones = false, shake = 0;
  const blood = newBlood(); let sparks: (Impact & { t: number })[] = [];
  // El noqueado cae de espaldas: gira sobre los talones hasta quedar acostado, con un rebote chico.
  const fallen = (o: Fighter) => { if (o.hurt !== 'ko') return; const t = o.hurtT, k = Math.min(1, Math.max(0, (t - 0.06) / 0.5)), a = k * k * (3 - 2 * k), bounce = t > 0.56 && t < 0.86 ? Math.sin((t - 0.56) / 0.3 * Math.PI) * 0.07 : 0; ctx.translate(o.face * 0.32 * a, (0.17 + (characterOf(o.id).body - 0.43) * 1.3) * a + bounce); ctx.rotate(o.face * (1.5 * a - bounce)); };
  return {
    hit(i) { splash(blood, i.x, i.y, i.dir, characterOf(i.victim).blood, i.force); sparks.push({ ...i, t: 0 }); shake = Math.max(shake, 0.4 * i.force); },
    clean() { blood.drops = []; blood.jets = []; blood.puffs = []; blood.stains = []; sparks = []; },
    render(f, foe, time, dt) {
      // Metros a píxeles: entran los robots con sus lanzamisiles y el salto. El piso va pegado al fondo, así nadie patina.
      // Si los dos se separan, la cámara se aleja para que entren.
      // Al noqueado se lo ve entero, acostado.
      const ends = [f, foe].flatMap(o => (o.hurt === 'ko' ? [o.x, o.x - o.face * 1.5 * Math.min(1, o.hurtT / 0.5)] : [o.x])), low = Math.min(...ends), high = Math.max(...ends);
      const apart = high - low + 1.9; span = span ? span + (apart - span) * Math.min(1, dt * 5) : apart;
      const wide = W > H, m = Math.min(H / 3.2, W / Math.max(2.5, span)), floor = H * (wide ? 0.87 : 0.68);
      const bh = Math.max(H * (octagon ? (wide ? 1.18 : 1.29) : 1.25), W / (backdrop.naturalWidth / backdrop.naturalHeight) * 1.05), bw = bh * backdrop.naturalWidth / backdrop.naturalHeight, slack = Math.max(0, (bw - W) / 2) / m;
      const follow = Math.min(1, dt * 5), want = Math.max(-slack, Math.min(slack, Math.max(-ARENA, Math.min(ARENA, (low + high) / 2)))); camX += (want - camX) * follow;
      camY += (Math.max(0, f.y - 0.1) * 0.85 - camY) * Math.min(1, dt * 10);
      const ground = octagon && !wide ? 0.75 : 0.84;
      const lift = Math.min(camY * m, bh * 0.15, bh * ground - floor);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high';
      const left = (W - bw) / 2 - camX * m;
      const top = floor - bh * ground + lift;
      ctx.drawImage(backdrop, left, top, bw, bh);
      ctx.fillStyle = `rgba(5,8,20,${dim})`; ctx.fillRect(0, 0, W, H); // (más apagado que los personajes)
      const under = top + bh; if (under < H) { ctx.fillStyle = '#0a0d14'; ctx.fillRect(0, under - 1, W, H - under + 1); }
      if (top > 0) { ctx.fillStyle = '#05070c'; ctx.fillRect(0, 0, W, top + 1); }
      if (octagon && !reducedMotion.matches) ringsideFlash(ctx, time, left, top, bh / backdrop.naturalHeight);
      stepBlood(blood, dt, ARENA + 0.75); shake = Math.max(0, shake - dt * 2.6); const jolt = reducedMotion.matches ? 0 : shake * shake * 0.12 * m, jx = Math.sin(time * 91) * jolt, jy = Math.cos(time * 77) * jolt * 0.6;
      const at = (o: { x: number }, draw: () => void) => { ctx.save(); ctx.translate(W / 2 + (o.x - camX) * m + jx, floor + lift + jy); ctx.scale(m, -m); draw(); ctx.restore(); };
      for (const o of [f, foe]) if (o.hurt === 'ko' && o.hurtT > 0.5) pool(blood, o.x - o.face * 0.95, characterOf(o.id).blood, 0.55 * Math.min(1, (o.hurtT - 0.5) / 2.2));
      at({ x: 0 }, () => drawStains(ctx, blood));
      at(foe, () => drawShadow(ctx, rival, foe.y)); at(f, () => drawShadow(ctx, id, f.y));
      const one = () => at(f, () => { ctx.translate(0, f.y); fallen(f); puppet.draw(ctx, f, time, dt, bones); }), two = () => at(foe, () => { ctx.translate(0, foe.y); fallen(foe); other.draw(ctx, foe, time + 0.4, dt); });
      if (f.hurt && !foe.hurt) { one(); two(); } else { two(); one(); } // (el que pega va adelante)
      at({ x: 0 }, () => {
        drawBlood(ctx, blood);
        sparks = sparks.filter(s => { // el destello del golpe
          s.t += dt; const k = s.t / 0.16; if (k >= 1) return false;
          ctx.globalAlpha = (1 - k) * 0.85; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 0.018 * (1 - k);
          for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + s.x * 9, r0 = 0.06 + 0.2 * k * s.force, r1 = r0 + 0.13 * s.force * (i % 2 ? 1 : 0.6); ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0); ctx.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1); ctx.stroke(); }
          ctx.globalAlpha = 1; return true;
        });
      });
    },
    resize(w, h, ratio) { W = canvas.width = Math.max(1, Math.round(w * ratio)); H = canvas.height = Math.max(1, Math.round(h * ratio)); },
    setBones(on) { bones = on; },
  };
}
