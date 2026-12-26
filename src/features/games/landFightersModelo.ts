// Land of Fighters: el Modelo (humano) en 2D. Cada parte del cuerpo está dibujada desde 24 ángulos en `modelo.webp`
// (ver scripts/land-fighters); acá se elige el dibujo que toca y se lo pone sobre su hueso. Los brazos y las piernas se
// doblan en rodajitas alrededor del codo y la rodilla, así la piel se curva sin cortes.
import { Quaternion, Vector3 } from 'three';
import atlasUrl from './assets/fighters/modelo.webp';
import atlas from './assets/fighters/modelo.json';
import { LEN, REST, SIDES, type BoneName, type Side, type Skeleton } from './landFightersRig';

export const PX = 560; // píxeles del dibujo por metro
type Part = keyof typeof atlas;
type Vec = [x: number, y: number];
export interface Sheets { lit: CanvasImageSource; far: CanvasImageSource } // la hoja de dibujos y la misma oscurecida (lo que queda atrás)
export { atlasUrl as modeloUrl };

const Y = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), FRONT = new Vector3(0, 0, 1), BACK = new Vector3(0, 0, -1), SIDE = new Vector3(1, 0, 0);
const foreRest = Object.fromEntries(SIDES.map(s => { const v = REST.wrist.clone().sub(REST.elbow).normalize(); if (s === 'R') v.x *= -1; return [s, v]; })) as Record<Side, Vector3>;

export interface Modelo { draw: (ctx: CanvasRenderingContext2D, sk: Skeleton, yaw: number) => void }
// `ctx` llega con el origen en el piso, en metros y con la Y para arriba.
export function createModelo(sheets: Sheets): Modelo {
  const last = new Map<string, number>(), front = new Map<string, boolean>(), root = new Quaternion();
  return { draw(ctx, sk, yaw) {
    root.setFromAxisAngle(Y, yaw);
    const at = (b: BoneName) => sk[b].pos.clone().applyQuaternion(root), dir = (b: BoneName, v: Vector3) => v.clone().applyQuaternion(sk[b].rot).applyQuaternion(root);
    // Qué dibujo toca: desde qué lado se ve la parte. Para no titilar entre dos, cambia recién pasada la mitad.
    const view = (key: string, part: Part, d: Vector3, f: Vector3, right: boolean): { i: number; flip: boolean } => {
      const flat = Math.hypot(d.x, d.y) || 1e-6, e2 = [-d.y / flat, d.x / flat, 0], dl = d.length(), n = [d.x / dl, d.y / dl, d.z / dl]; // e2: el costado; e3: hacia la cámara
      const e3 = [-(n[1] * e2[2] - n[2] * e2[1]), -(n[2] * e2[0] - n[0] * e2[2]), -(n[0] * e2[1] - n[1] * e2[0])], s = e3[2] < 0 ? -1 : 1;
      let phi = Math.atan2(f.x * e2[0] + f.y * e2[1], s * (f.x * e3[0] + f.y * e3[1] + f.z * e3[2])); if (right) phi = -phi;
      const a = atlas[part], half = a.at.length < a.views, u = phi / (Math.PI * 2) * a.views, old = last.get(key);
      let i = Math.round(u); if (old !== undefined && Math.abs(((u - old) % a.views + a.views * 1.5) % a.views - a.views / 2) < 0.66) i = old; last.set(key, i);
      i = ((i % a.views) + a.views) % a.views; let flip = right;
      if (half && i > a.views / 2) { i = a.views - i; flip = !flip; }
      return { i, flip };
    };
    // Una parte entera sobre su articulación.
    const angleOf = (d: Vector3) => Math.atan2(d.x, -d.y);
    const put = (part: Part, far: boolean, p: Vec, angle: number, v: { i: number; flip: boolean }, long = 1, y0 = 0, y1 = Infinity, spread = 0) => {
      const a = atlas[part], [sx, sy] = a.at[v.i], from = Math.max(0, y0), to = Math.min(a.h, y1), h = to - from; if (h <= 0) return;
      ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(angle); ctx.scale((v.flip ? -1 : 1) / PX, -1 / PX);
      ctx.drawImage(far ? sheets.far : sheets.lit, sx, sy + from, a.w, h, -a.x, (from - a.y) * long - spread, a.w, h * long + spread * 2); ctx.restore();
    };
    // Un brazo o una pierna: derecho hasta la articulación, la curva en rodajas y derecho otra vez.
    const strip = (part: 'arm' | 'leg', key: string, far: boolean, A: Vector3, J: Vector3, B: Vector3, L1: number, L2: number, v1: { i: number; flip: boolean }, v2: { i: number; flip: boolean }) => {
      const a = atlas[part], u: Vec = [J.x - A.x, J.y - A.y], w: Vec = [B.x - J.x, B.y - J.y], k1 = Math.max(0.35, Math.hypot(...u) / L1), k2 = Math.max(0.35, Math.hypot(...w) / L2);
      const a1 = Math.atan2(u[0], -u[1]), a2 = Math.atan2(w[0], -w[1]), b = part === 'arm' ? 0.05 : 0.075, thick = part === 'arm' ? 0.05 : 0.07;
      const turn = Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)), n = Math.max(1, Math.ceil(Math.abs(turn) / 0.09)), Jy = a.y + L1 * PX, bp = b * PX;
      const P0: Vec = [J.x - u[0] / L1 * b, J.y - u[1] / L1 * b], P2: Vec = [J.x + w[0] / L2 * b, J.y + w[1] / L2 * b];
      // (la mitad de abajo primero; cada tramo se dibuja desde su punta, en su propio ángulo)
      const seg = (p: Vec, ang: number, v: { i: number; flip: boolean }, mid: number, half: number, long: number, extra: number) => {
        const [sx, sy] = a.at[v.i], s0 = Math.max(0, mid - half - extra), s1 = Math.min(a.h, mid + half + extra);
        const place = (s: number) => (s < mid - half ? -half * long - (mid - half - s) : s > mid + half ? half * long + (s - mid - half) : (s - mid) * long);
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang); ctx.scale((v.flip ? -1 : 1) / PX, -1 / PX);
        ctx.drawImage(far ? sheets.far : sheets.lit, sx, sy + s0, a.w, s1 - s0, -a.x, place(s0), a.w, place(s1) - place(s0)); ctx.restore();
      };
      const low0 = Jy + bp, low1 = a.h, up0 = 0, up1 = Jy - bp;
      const mL = (low0 + low1) / 2, mU = (up0 + up1) / 2, dL = (mL - low0) / PX * k2, dU = (up1 - mU) / PX * k1;
      seg([P2[0] + Math.sin(a2) * dL, P2[1] - Math.cos(a2) * dL], a2, v2, mL, (low1 - low0) / 2, k2, 1.5);
      seg([P0[0] - Math.sin(a1) * dU, P0[1] + Math.cos(a1) * dU], a1, v1, mU, (up1 - up0) / 2, k1, 1.5);
      // Seguir la tangente de la curva también en escorzo. Solapar las
      // franjas según el giro local para cerrar el borde exterior del codo.
      const tangent = (t: number) => Math.atan2(
        (1 - t) * (J.x - P0[0]) + t * (P2[0] - J.x),
        (1 - t) * (P0[1] - J.y) + t * (J.y - P2[1]),
      );
      for (let q = 0; q < n; q++) {
        const i = n - 1 - q, t = (i + 0.5) / n, x = (1 - t) ** 2 * P0[0] + 2 * t * (1 - t) * J.x + t * t * P2[0], y = (1 - t) ** 2 * P0[1] + 2 * t * (1 - t) * J.y + t * t * P2[1];
        const vx = 2 * (1 - t) * (J.x - P0[0]) + 2 * t * (P2[0] - J.x), vy = 2 * (1 - t) * (J.y - P0[1]) + 2 * t * (P2[1] - J.y);
        const delta = tangent((i + 1) / n) - tangent(i / n);
        const extra = 1.5 + thick * PX * Math.min(0.24, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
        seg([x, y], tangent(t), t < 0.5 ? v1 : v2, Jy - bp + 2 * bp * t, bp / n, Math.hypot(vx, vy) / (2 * b), extra);
      }
    };
    const ahead = (key: string, z: number) => { const was = front.get(key) ?? z > 0, now = z > (was ? -0.02 : 0.02); front.set(key, now); return now; };

    const pelvis = at('pelvis'), neck = at('neck'), chestF = dir('chest', FRONT).multiplyScalar(0.7).add(dir('pelvis', FRONT).multiplyScalar(0.3));
    const limb = (s: Side) => {
      const right = s === 'R', sh = at(`arm${s}`), el = at(`fore${s}`), wr = at(`hand${s}`), hip = at(`leg${s}`), kn = at(`shin${s}`), an = at(`foot${s}`);
      const armFront = ahead(`arm${s}`, (el.z + wr.z) / 2 - neck.z + 0.03), legFront = ahead(`leg${s}`, (hip.z * 2 + kn.z) / 3 - pelvis.z);
      const arm = () => {
        const far = !armFront, u = el.clone().sub(sh), w = wr.clone().sub(el), hd = dir(`hand${s}`, foreRest[s]);
        const fist = () => put('fist', far, [wr.x, wr.y], angleOf(hd), view(`fist${s}`, 'fist', hd, dir(`hand${s}`, FRONT), right));
        if (hd.z < 0) fist();
        strip('arm', s, far, sh, el, wr, LEN.arm, LEN.fore, view(`arm${s}`, 'arm', u, dir(`arm${s}`, BACK), right), view(`fore${s}`, 'arm', w, dir(`foreU${s}`, BACK), right));
        if (hd.z >= 0) fist();
      };
      const leg = () => {
        const far = !legFront, d = dir(`foot${s}`, DOWN);
        put('foot', far, [an.x, an.y], angleOf(d), view(`foot${s}`, 'foot', d, dir(`foot${s}`, FRONT), right));
        strip('leg', s, far, hip, kn, an, LEN.thigh, LEN.shin, view(`leg${s}`, 'leg', kn.clone().sub(hip), dir(`leg${s}`, FRONT), right), view(`shin${s}`, 'leg', an.clone().sub(kn), dir(`shin${s}`, FRONT), right));
      };
      return { arm, leg, armFront, legFront, legZ: hip.z + kn.z };
    };
    const limbs = SIDES.map(limb), byDepth = [...limbs].sort((a, b) => a.legZ - b.legZ);
    for (const l of limbs) if (!l.armFront) l.arm();
    for (const l of byDepth) if (!l.legFront) l.leg();
    // El cuello: un trazo entre el pecho y la cabeza (así acompaña aunque el cuerpo se incline y la cabeza no). Con sombra adelante.
    const skull = at('head'), nk: Vec = [skull.x - neck.x, skull.y - neck.y], nl = Math.hypot(...nk) || 1e-6, look = Math.sign(dir('head', FRONT).x) || 1;
    const throat = (color: string, w: number, low: boolean, side = 0) => {
      const u: Vec = [nk[0] / nl, nk[1] / nl], o: Vec = [u[1] * side * look, -u[0] * side * look], a = low ? 0.012 : 0.05; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.beginPath();
      ctx.moveTo(neck.x - u[0] * a + o[0], neck.y - u[1] * a + o[1]); ctx.lineTo(skull.x + u[0] * 0.035 + o[0], skull.y + u[1] * 0.035 + o[1]); ctx.stroke();
    };
    throat('#100b0e', 0.12, false);
    const spine = pelvis.clone().sub(neck), trunkLong = Math.hypot(spine.x, spine.y) / (REST.neck.y - REST.pelvis.y);
    // (el giro que mejor hace coincidir la columna y la línea de los hombros con el dibujo)
    const wide = dir('chest', SIDE), down = dir('chest', DOWN), open = wide.x * down.y < 0 || Math.abs(wide.x) > 0.3 ? Math.hypot(wide.x, wide.y) * Math.sign(wide.x * -down.y + wide.y * down.x || 1) : 0;
    const lean = angleOf(spine), turn = Math.atan2(down.x + 0.7 * open * wide.y, -down.y + 0.7 * open * wide.x);
    put('trunk', false, [neck.x, neck.y], lean + Math.atan2(Math.sin(turn - lean), Math.cos(turn - lean)) * (0.1 + 0.8 * Math.min(1, Math.abs(open))), view('trunk', 'trunk', spine, chestF, false), Math.min(1.05, trunkLong));
    const pd = dir('pelvis', DOWN); put('pelvis', false, [pelvis.x, pelvis.y], angleOf(pd), view('pelvis', 'pelvis', pd, dir('pelvis', FRONT), false));
    for (const l of byDepth) if (l.legFront) l.leg();
    throat('#d28d60', 0.108, true); throat('#8a5240', 0.036, true, 0.036);
    const head = at('head'), hd = dir('head', DOWN); put('head', false, [head.x, head.y], angleOf(hd), view('head', 'head', hd, dir('head', FRONT), false));
    for (const l of limbs) if (l.armFront) l.arm();
  } };
}
