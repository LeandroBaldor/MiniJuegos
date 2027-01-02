// Land of Fighters: el dibujo de los ataques especiales (la tecla C): los proyectiles, el fuego, el humo, las explosiones, la
// electricidad y el aura. Todo en metros, con la Y para arriba. La lógica está en landFightersPowers.ts.
import boomUrl from './assets/invasion/efectos/bazooka.webp'; // la explosión de la bazooka de Invasión: 10 cuadros de 200 px
import { growOf, isBuff, isTiny, type Fighter } from './landFighters';
import { lyingX } from './landFightersFinish';
import { drawFreshShot, loadFreshArt, ROCKET_LONG, rocketTint } from './landFightersFx2';
import { FLAME, FUSE, LASER, HOMING, dockOf, frontOf, type PowerEvent, type Shot, type ShotKind } from './landFightersPowers';

export type Spot = 'foot' | 'lead' | 'rear' | 'mouth' | 'chest' | 'back';
export type XY = [x: number, y: number];
// Lo que el efecto necesita saber del dibujo del personaje: dónde tiene la mano, la boca… y sus huesos, en el mundo.
export interface Body { f: Fighter; spot: (s: Spot) => XY; bones: () => [XY, XY][]; arm: (ctx: Ctx, i: number, x: number, y: number, angle: number) => void }

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2, rnd = (a: number, b: number) => a + Math.random() * (b - a);
// Un resplandor redondo de cada color, hecho una sola vez (dibujarlo así es mucho más liviano que un degradé por partícula).
const glows = new Map<string, HTMLCanvasElement>();
function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color); g.addColorStop(0.35, `${color}b0`); g.addColorStop(1, `${color}00`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); glows.set(color, c); return c;
}
const puff = (ctx: Ctx, color: string, x: number, y: number, r: number, a: number) => { if (a <= 0 || r <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(glow(color), x - r, y - r, 2 * r, 2 * r); };
const GOLD = ['#ffe26a', '#ffcc22', '#ffa80a', '#c26e00'], LAVA = ['#fff6c4', '#ffb02e', '#ff5a10', '#8a1604'];
const FIRE = ['#fff6c4', '#ffc33d', '#ff7a14', '#c92a08'], ACID = ['#f2ffb0', '#b6f02a', '#62c40c', '#2d6b08'];

type Look = 'gold' | 'lava' | 'dark' | 'fire' | 'acid' | 'smoke' | 'dust' | 'spark' | 'mote';
interface Bit { look: Look; x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; r: number; grow: number; color: string }
interface Ring { x: number; y: number; t: number; life: number; r: number; flat: number; color: string }
interface Track { ox: number; oy: number; t: number; path: XY[]; spin: number }
interface Crack { x: number; t: number; lines: XY[][] }
interface Boom { x: number; y: number; size: number; t: number; turn: number }
// Un rayo: vive un instante, entre dos puntos, con sus ramas.
interface Arc { a: XY; b: XY; bow: number; t: number; life: number; w: number; seed: number }
const BOOM_T = 0.85;
let boomArt: HTMLImageElement | null = null;
interface Puddle { x: number; r: number; t: number }

export interface Fx { event: (e: PowerEvent, dir: number) => void; step: (dt: number, shots: Shot[], bodies: [Body, Body]) => void; under: (ctx: Ctx, time: number, bodies: [Body, Body]) => void; over: (ctx: Ctx, time: number, bodies: [Body, Body], shots: Shot[]) => void; clean: () => void }
// En qué hueso queda pegada cada granada: [-1 = el tronco; si no, desde el hombro cercano: 1 brazo, 2 antebrazo, 4 muslo, 5 canilla] y a qué altura del hueso.
const STICK: [bone: number, u: number][] = [[-1, 0.8], [4, 0.45], [1, 0.45], [-1, 0.25], [5, 0.5]];
const FROM: Record<ShotKind, (i: number) => Spot> = {
  missile: () => 'back', bullet: i => (i % 2 ? 'rear' : 'lead'), fire: i => (i % 2 ? 'rear' : 'lead'), star: i => (i % 2 || i === 4 ? 'rear' : 'lead'), thorn: () => 'mouth', bigFire: () => 'mouth', dragon: () => 'lead', fist: i => (i ? 'rear' : 'lead'), acid: () => 'mouth', bat: () => 'chest', sting: () => 'chest', grenade: i => (i % 2 ? 'rear' : 'lead'),
  orb: i => (i % 2 ? 'rear' : 'lead'), rocket: () => 'back', fish: () => 'mouth', moon: () => 'lead', cross: () => 'lead', dragonet: () => 'foot', bomb: () => 'back', spit: () => 'mouth', // (las bombas caen del cielo: no usan el lugar)
};

export function createFx(): Fx {
  let bits: Bit[] = [], rings: Ring[] = [], cracks: Crack[] = [], puddles: Puddle[] = []; let clock = 0; const tracks = new Map<number, Track>(), buffWas = [0, 0];
  const add = (look: Look, x: number, y: number, vx: number, vy: number, r: number, life: number, color = '', g = 0, grow = 1) => { if (bits.length < 760) bits.push({ look, x, y, vx, vy, r, life, color, g, grow, t: 0 }); };
  if (!boomArt) { boomArt = new Image(); boomArt.src = boomUrl; } loadFreshArt();
  let booms: Boom[] = [], strikes: Arc[] = []; const arcs: [Arc[], Arc[]] = [[], []];
  // La explosión es la de Invasión: la secuencia de la bazooka, con el destello, la onda y las brasas que saltan.
  const blast = (x: number, y: number, size: number, look: 'fire' | 'acid') => {
    if (look === 'acid') { for (let i = 0; i < 16 + 22 * size; i++) { const a = rnd(0, TAU), v = rnd(0.4, 3.4) * size; add(look, x + Math.cos(a) * 0.06, y + Math.sin(a) * 0.06, Math.cos(a) * v, Math.sin(a) * v, rnd(0.1, 0.26) * size, rnd(0.2, 0.5), '', -7, 1.5); } rings.push({ x, y, t: 0, life: 0.28, r: 0.75 * size, flat: 1, color: '#d2ff6a' }); return; }
    // Solo la explosión de Invasión, sin aro ni chispas (pedido del usuario).
    booms.push({ x, y, size, t: 0, turn: rnd(-0.5, 0.5) });
  };
  // Lo que no explota: un estallido de luz de su color, con chispas.
  const flare = (x: number, y: number, size: number, colors: string[]) => {
    for (let i = 0; i < 10 + 16 * size; i++) { const a = rnd(0, TAU), v = rnd(0.5, 4) * size; add('mote', x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.05, 0.16) * size, rnd(0.18, 0.5), colors[i % colors.length], 0, 0.3); }
    for (let i = 0; i < 14 * size + 6; i++) { const a = rnd(0, TAU), v = rnd(2, 7) * size; add('spark', x, y, Math.cos(a) * v, Math.sin(a) * v + 1, 0.011, rnd(0.2, 0.5), colors[i % colors.length], -8); }
  };
  const poof = (x: number, y: number, look: 'dark' | 'red') => {
    for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), v = rnd(0.2, 1.9); add('dark', x + rnd(-0.28, 0.28), y + rnd(-0.85, 0.75), Math.cos(a) * v, Math.sin(a) * v + 0.3, rnd(0.16, 0.34), rnd(0.35, 0.8), look === 'dark' ? '#0b0a10' : '#2a0604', 0.3, 1.9); }
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), v = rnd(0.6, 3); if (look === 'red') add('fire', x + rnd(-0.3, 0.3), y + rnd(-0.9, 0.7), Math.cos(a) * v * 0.6, rnd(0.5, 2.6), rnd(0.1, 0.2), rnd(0.25, 0.55), '', 1.5, 0.5); else add('mote', x + rnd(-0.3, 0.3), y + rnd(-0.8, 0.7), Math.cos(a) * v, Math.sin(a) * v, rnd(0.02, 0.04), rnd(0.3, 0.6), '#7dff3a', 0, 0.4); }
  };
  const quake = (x: number) => {
    for (let i = 0; i < 60; i++) { const d = Math.random() < 0.5 ? -1 : 1, v = rnd(0.6, 5.5); add('dust', x + d * rnd(0, 0.3), rnd(0, 0.08), d * v, rnd(0.2, 1.7), rnd(0.08, 0.2), rnd(0.35, 0.9), '#aab0bd', -1.5, 2.2); }
    for (let i = 0; i < 26; i++) add('spark', x + rnd(-0.3, 0.3), 0.03, rnd(-3.4, 3.4), rnd(2, 6), rnd(0.012, 0.03), rnd(0.5, 0.95), i % 3 ? '#4b5160' : '#8a92a3', -13);
    for (const [life, r] of [[0.5, 5], [0.7, 7.5]]) rings.push({ x, y: 0.02, t: 0, life, r, flat: 0.12, color: '#e8edf7' });
    cracks.push({ x, t: 0, lines: Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + rnd(-0.25, 0.25), long = rnd(0.7, 1.7), out: XY[] = [[0, 0]]; for (let k = 1; k <= 6; k++) out.push([Math.cos(a + rnd(-0.3, 0.3)) * long * k / 6, Math.sin(a + rnd(-0.3, 0.3)) * long * k / 6 * 0.13]); return out; }) });
  };
  // Lo que le queda encima al rival durante cinco segundos: el fuego dorado, el humo negro o la lluvia de lava.
  const hex = (f: Fighter, b: Body, dt: number) => {
    const c = f.curse!, all = b.bones(), fade = Math.min(1, c.t / 0.4), on = (): XY => { if (f.hurt === 'ko') return [lyingX(f) + rnd(-0.95, 0.95) * growOf(f.id), f.y + rnd(0.05, 0.4)]; if (!all.length) return [f.x + rnd(-0.35, 0.35), f.y + rnd(0.1, 1.5)]; const [p, q] = all[Math.floor(Math.random() * all.length)], u = Math.random(); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }, many = (rate: number, go: () => void) => { let n = dt * rate * fade; while (n > 0) { if (n >= 1 || Math.random() < n) go(); n--; } };
    if (c.kind === 'gold') { many(230, () => { const [x, y] = on(); add('gold', x + rnd(-0.1, 0.1), y + rnd(-0.06, 0.06), rnd(-0.3, 0.3), rnd(0.7, 2.4), rnd(0.09, 0.19), rnd(0.25, 0.55), '', 1.6, 0.45); }); many(14, () => { const [x, y] = on(); add('spark', x, y, rnd(-1, 1), rnd(1.5, 3.5), 0.008, rnd(0.3, 0.7), '#fff2a6', 0); }); }
    else if (c.kind === 'smoke') { many(95, () => { const [x, y] = on(); add('dark', x + rnd(-0.16, 0.16), y + rnd(-0.1, 0.1), rnd(-0.35, 0.35), rnd(0.1, 0.8), rnd(0.13, 0.25), rnd(0.45, 0.95), Math.random() < 0.25 ? '#2a2436' : '#050507', 0.25, 1.9); }); }
    else {
      const x0 = f.hurt === 'ko' ? lyingX(f) : f.x; many(62, () => add('lava', x0 + rnd(-0.75, 0.75), f.y + rnd(4.6, 6.2), rnd(-0.25, 0.25), rnd(-7.5, -5), rnd(0.03, 0.065), 1.6, '', -7));
      for (const l of bits) if (l.look === 'lava' && l.t < l.life && (l.y < 0.06 || (Math.abs(l.x - x0) < 0.36 * growOf(f.id) && l.y < f.y + 1.75 * growOf(f.id) && Math.random() < dt * 22))) { l.t = l.life; for (let i = 0; i < 3; i++) add('fire', l.x, Math.max(0.05, l.y), rnd(-1.4, 1.4), rnd(0.5, 2), rnd(0.04, 0.1), rnd(0.2, 0.45), '', -3, 0.5); add('spark', l.x, Math.max(0.05, l.y), rnd(-2, 2), rnd(1, 3), 0.01, rnd(0.25, 0.5), '#ffb02e', -9); }
      many(26, () => { const [x, y] = on(); add('fire', x, y, rnd(-0.3, 0.3), rnd(0.5, 1.6), rnd(0.07, 0.13), rnd(0.2, 0.45), '', 1.4, 0.5); });
    }
  };
  const buffed = (n: 0 | 1, b: Body) => { // recién se cargó
    const blue = b.f.move === 'electric', ring = '#9fe8ff'; for (const [p, q] of b.bones()) for (let i = 0; i < 5; i++) { const u = Math.random(), a = rnd(0, TAU), v = rnd(1, 4); add('spark', p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, Math.cos(a) * v, Math.sin(a) * v, 0.012, rnd(0.2, 0.45), blue ? '#bfe3ff' : '#8ff0ff'); }
    rings.push({ x: b.f.x, y: b.f.y + 1, t: 0, life: 0.4, r: 1.5, flat: 1, color: ring }, { x: b.f.x, y: 0.03, t: 0, life: 0.55, r: 2, flat: 0.13, color: ring }); buffWas[n] = b.f.buff;
  };
  return {
    clean() { booms = []; strikes = []; arcs[0] = []; arcs[1] = []; bits = []; rings = []; cracks = []; puddles = []; tracks.clear(); },
    event(e, dir) {
      if (e.type === 'poof') poof(e.x, e.y, e.look);
      else if (e.type === 'curse') { const ring = e.kind === 'gold' ? '#ffd44a' : e.kind === 'lava' ? '#ff7a1e' : '#4a4458'; rings.push({ x: e.x, y: e.y, t: 0, life: 0.45, r: 1.2, flat: 1, color: ring }, { x: e.x, y: 0.03, t: 0, life: 0.55, r: 1.6, flat: 0.13, color: ring }); if (e.kind === 'gold') flare(e.x, e.y, 1, ['#ffd44a', '#fff2a6']); }
      else if (e.type === 'boom' && e.kind === 'orb') flare(e.x, e.y, 0.85, ['#2b8cff', '#a8e6ff', '#ffffff']);
      else if (e.type === 'boom' && e.kind === 'moon') { flare(e.x, e.y, 1.6, ['#ff2a18', '#ff8a6e', '#8a0808']); rings.push({ x: e.x, y: e.y, t: 0, life: 0.4, r: 1.3, flat: 1, color: '#ff4a34' }); }
      else if (e.type === 'boom' && e.kind === 'cross') { flare(e.x, e.y, 1.6, ['#ffcf2a', '#fff6c8', '#ffffff']); rings.push({ x: e.x, y: e.y, t: 0, life: 0.45, r: 1.5, flat: 1, color: '#ffe28a' }); }
      else if (e.type === 'boom' && (e.kind === 'rocket' || e.kind === 'bomb' || e.kind === 'dragonet')) blast(e.x, e.y, e.size, 'fire');
      else if (e.type === 'boom' && e.kind === 'spit') blast(e.x, e.y, e.size, 'acid');
      else if (e.type === 'boom') { if (e.kind === 'acid') { blast(e.x, e.y, e.size, 'acid'); if (e.y < 0.2) puddles.push({ x: e.x, r: rnd(0.14, 0.26), t: 0 }); } else if (e.kind === 'missile' || e.kind === 'fire' || e.kind === 'bigFire' || e.kind === 'dragon' || e.kind === 'grenade' || e.kind === 'fist') blast(e.x, e.y, e.kind === 'bigFire' || e.kind === 'dragon' ? 0.95 : e.size, 'fire'); else for (let i = 0; i < 6; i++) add('spark', e.x, e.y, rnd(-2, 2), rnd(0.5, 3), 0.009, 0.3, '#fff1c2', -9); }
      else if (e.type === 'quake') quake(e.x);
      else if (e.type === 'bolt') { // el rayo cae del techo; `seed` termina en 5 o más para que siempre vaya por delante
        for (const [w, dx] of [[4.6, 0], [2, rnd(-0.5, 0.5)]]) strikes.push({ a: [e.x + rnd(-0.7, 0.7) + dx, 8.5], b: [e.x + dx * 0.3, e.y], bow: rnd(-0.06, 0.06), t: 0, life: 0.34, w, seed: Math.floor(rnd(0, 90)) * 10 + rnd(5, 9.5) });
        for (let i = 0; i < 26; i++) add('spark', e.x, e.y, rnd(-4, 4), rnd(-1, 4.5), rnd(0.007, 0.012), rnd(0.2, 0.5), i % 3 ? '#bfe0ff' : '#ffffff', -9);
        rings.push({ x: e.x, y: 0.03, t: 0, life: 0.45, r: 1.7, flat: 0.13, color: '#9cc8ff' });
      }
      else if (e.type === 'dock') for (let i = 0; i < 12; i++) add('spark', e.x - dir * 0.6, e.y, rnd(-3, 3), rnd(-1, 3), 0.009, rnd(0.15, 0.35), i % 2 ? '#d9ff9a' : '#fff1c2', -9); // (el brazo se engancha)
      else if (e.type === 'shot' && e.kind === 'fist') for (let i = 0; i < 16; i++) add(i % 2 ? 'smoke' : 'fire', e.x - dir * rnd(0.7, 1), e.y + rnd(-0.1, 0.1), -dir * rnd(0.5, 3), rnd(-0.6, 0.9), rnd(0.08, 0.17), rnd(0.25, 0.7), '#8d8b8b', 0.3, 1.8);
      else if (e.type === 'shot' && (e.kind === 'bullet' || e.kind === 'grenade')) for (let i = 0; i < 2; i++) add('spark', e.x, e.y, dir * rnd(2, 6), rnd(-1.5, 1.5), 0.009, 0.14, '#ffe9a0');
    },
    step(dt, shots, bodies) {
      if (dt <= 0) return; clock += dt;
      for (const b of bits) { b.t += dt; b.vy += b.g * dt; if (b.look !== 'spark' && b.look !== 'lava') { b.vx *= 1 - 2.2 * dt; b.vy *= 1 - 1.4 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < 0.02 && b.g < 0) { b.y = 0.02; b.vy *= -0.3; b.vx *= 0.6; } }
      bits = bits.filter(b => b.t < b.life); for (const b of booms) { b.t += dt; b.y += 0.35 * dt; } booms = booms.filter(b => b.t < BOOM_T); for (const l of strikes) l.t += dt; strikes = strikes.filter(l => l.t < l.life); for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < r.life); for (const c of cracks) c.t += dt; cracks = cracks.filter(c => c.t < 6); for (const p of puddles) p.t += dt; puddles = puddles.filter(p => p.t < 7);
      const alive = new Set<number>();
      for (const s of shots) {
        alive.add(s.n); let k = tracks.get(s.n); // sale justo de la mano, la boca o la espalda del dibujo y enseguida toma su trayectoria
        if (!k) { const [x, y] = bodies[s.side].spot(FROM[s.kind](s.i)); k = s.kind === 'bomb' ? { ox: 0, oy: 0, t: 0, path: [], spin: 0 } : { ox: x - s.x, oy: y - s.y, t: 0, path: [], spin: rnd(0, TAU) }; tracks.set(s.n, k); if (s.kind === 'missile' || s.kind === 'rocket') for (let i = 0; i < 8; i++) add('smoke', x, y, -s.dir * rnd(0.2, 1.4), rnd(-0.6, 0.8), rnd(0.08, 0.16), rnd(0.4, 0.8), '#9b9a9a', 0.3, 2.2); }
        if (s.kind === 'grenade' && s.stuck && !s.floor) { // pegada: acompaña la parte del cuerpo que le tocó
          const seg = bodies[s.side ? 0 : 1].bones(), near = bodies[s.side ? 0 : 1].f.face > 0 ? 7 : 1, spot = STICK[s.i], g = seg[spot[0] < 0 ? 0 : near + spot[0]];
          if (g) { const u = Math.min(1, s.stuck.t / 0.09), [p, q] = g, tx = p[0] + (q[0] - p[0]) * spot[1], ty = p[1] + (q[1] - p[1]) * spot[1], last = k.path[k.path.length - 1]; k.path = [[last[0] + (tx - last[0]) * u, last[1] + (ty - last[1]) * u]]; continue; }
        }
        if (s.kind === 'fist') { // el brazo: sale de su lugar y al volver se acomoda justo donde estaba
          k.t += dt; const b = bodies[s.side], dock = dockOf(b.f), spot = b.spot(s.i ? 'rear' : 'lead'), e = s.back ? Math.max(0, 1 - Math.hypot(s.x - dock[0], s.y - dock[1]) / 1.4) : Math.exp(-k.t * 7), x = s.x + (spot[0] - dock[0]) * e, y = s.y + (spot[1] - dock[1]) * e, long = 0.78 * growOf(b.f.id), tx = x - s.dir * long, a = s.back ? 0.35 : 1;
          k.path.push([x, y]); if (k.path.length > 7) k.path.shift(); for (let i = 0; i < 2; i++) add('fire', tx - s.dir * rnd(0, 0.12), y + rnd(-0.06, 0.06), -s.dir * rnd(1, 3), rnd(-0.4, 0.5), rnd(0.07, 0.13) * (0.5 + 0.5 * a), rnd(0.12, 0.24), '', 0, 0.5); if (Math.random() < 0.7 * a) add('smoke', tx - s.dir * 0.15, y, rnd(-0.3, 0.3), rnd(0, 0.4), rnd(0.07, 0.12), rnd(0.4, 0.8), '#8d8b8b', 0.2, 2.2); continue;
        }
        k.t += dt; k.spin += dt * (s.kind === 'star' ? 26 : 7); const e = Math.exp(-k.t * (s.kind === 'bullet' ? 14 : 7)), x = s.x + k.ox * e, y = s.y + k.oy * e; k.path.push([x, y]); if (k.path.length > (HOMING[s.kind] ? 12 : 7)) k.path.shift();
        if (s.kind === 'rocket') { const v = Math.hypot(s.vx, s.vy) || 1, tx = x - s.vx / v * ROCKET_LONG * 0.5, ty = y - s.vy / v * ROCKET_LONG * 0.5, [flame, lit] = rocketTint(s); for (let i = 0; i < 2; i++) add('mote', tx + rnd(-0.02, 0.02), ty + rnd(-0.02, 0.02), -s.vx * 0.2, -s.vy * 0.2, rnd(0.04, 0.075), rnd(0.14, 0.28), i ? lit : flame, 0, 0.3); if (Math.random() < 0.8) add('smoke', tx, ty, rnd(-0.2, 0.2), rnd(-0.1, 0.3), rnd(0.05, 0.085), rnd(0.4, 0.8), '#8d8b8b', 0.2, 2.2); }
        else if (s.kind === 'orb') add('mote', x - s.dir * rnd(0, 0.2), y + rnd(-0.1, 0.1), s.vx * 0.2, rnd(-0.5, 0.5), rnd(0.03, 0.06), rnd(0.15, 0.3), '#5ab8ff', 0, 0.4);
        else if (s.kind === 'moon') { add('mote', x - s.dir * rnd(0.1, 0.5), y + rnd(-0.35, 0.35), s.vx * 0.25, rnd(-0.3, 0.3), rnd(0.04, 0.1), rnd(0.25, 0.5), '#ff3a24', 0, 0.3); if (Math.random() < 0.4) add('dark', x - s.dir * 0.3, y + rnd(-0.3, 0.3), s.vx * 0.15, 0.2, 0.14, 0.5, '#3a0506', 0, 1.6); }
        else if (s.kind === 'cross') for (let i = 0; i < 2; i++) add('mote', x - s.dir * rnd(0, 0.4), y + rnd(-0.45, 0.5), s.vx * 0.15, rnd(-0.4, 0.4), rnd(0.02, 0.05), rnd(0.3, 0.6), i ? '#fff6c8' : '#ffcf2a', -0.6, 0.3);
        else if (s.kind === 'dragonet') add('fire', x - s.dir * rnd(0.1, 0.7), y + rnd(-0.05, 0.1), s.vx * 0.2, rnd(0.5, 1.4), rnd(0.04, 0.08), rnd(0.18, 0.35), '', 1.6, 0.5);
        else if (s.kind === 'fish') { if (Math.random() < 0.35) add('mote', x - s.dir * 0.2, y + rnd(-0.06, 0.06), rnd(-0.2, 0.2), rnd(0.2, 0.7), rnd(0.012, 0.025), rnd(0.25, 0.5), '#9fdcff', 0.5, 0.8); }
        else if (s.kind === 'spit') add('acid', x, y, s.vx * 0.3, rnd(-0.4, 0.4), rnd(0.02, 0.04), 0.2, '', -6, 0.6);
        else if (s.kind === 'missile' || s.kind === 'bomb') { const v = Math.hypot(s.vx, s.vy) || 1, tx = x - s.vx / v * 0.2, ty = y - s.vy / v * 0.2; add('fire', tx, ty, -s.vx * 0.15, -s.vy * 0.15, 0.06, 0.13, '', 0, 0.5); if (Math.random() < 0.7) add('smoke', tx, ty, rnd(-0.2, 0.2), rnd(-0.1, 0.3), rnd(0.05, 0.09), rnd(0.4, 0.75), '#8d8b8b', 0.2, 2.2); }
        else if (s.kind === 'fire' || s.kind === 'bigFire') { const big = s.kind === 'bigFire' ? 1 : 0; for (let i = 0; i < 1 + 2 * big; i++) add('fire', x - s.dir * rnd(0, 0.2 + 0.2 * big), y + rnd(-0.12, 0.12) * (1 + big), s.vx * 0.25 + rnd(-0.6, 0.6), rnd(-0.2, 1.1), rnd(0.08, 0.15) * (1 + 0.9 * big), rnd(0.18, 0.4), '', 1.5, 0.6); if (big && Math.random() < 0.4) add('smoke', x - s.dir * 0.4, y + 0.1, s.vx * 0.1, rnd(0.3, 0.9), 0.16, 0.7, '#3a3331', 0.3, 2); }
        else if (s.kind === 'dragon') for (let i = 0; i < 4; i++) { const d = 0.45 + Math.random() * Math.max(0, Math.min(DRAGON, s.t * Math.hypot(s.vx, s.vy)) - 0.5), [px, py] = coil(s, x, y, d, clock); add('fire', px, py + rnd(0, 0.18), s.vx * 0.2 + rnd(-0.6, 0.6), rnd(0.8, 2.2), rnd(0.06, 0.12), rnd(0.22, 0.45), '', 1.6, 0.5); }
        else if (s.kind === 'acid') add('acid', x, y, s.vx * 0.3 + rnd(-0.3, 0.3), s.vy * 0.3, rnd(0.03, 0.06), 0.28, '', -6, 0.7);
      }
      for (const n of tracks.keys()) if (!alive.has(n)) tracks.delete(n);
      for (const [n, b] of bodies.entries()) {
        const { f } = b;
        if (f.move === 'flame' && f.moveT > FLAME.from && f.moveT < FLAME.to) { const [x, y] = b.spot('lead'), o = bodies[n ? 0 : 1].f, down = o.hurt === 'ko', gap = ((down ? lyingX(o) : o.x) - x) * f.face; // el chorro llega hasta el rival, por lejos que esté
          const L = Math.min(frontOf(f.moveT - FLAME.from), gap > 0.2 ? gap * 1.14 + 0.35 : 3), T = 0.3 + 0.045 * L, v = L * 2.2 / (1 - Math.exp(-2.2 * T)), up = ((down ? 0.3 : isTiny(o.id) ? o.y + 1.15 * growOf(o.id) : f.y + 1.2 * growOf(f.id)) - y) / L, many = Math.max(1, Math.round(dt * 34 * L / T));
          for (let i = 0; i < many; i++) { const u = rnd(0, 1) * dt, k = rnd(0.8, 1.06), a = (rnd(-0.1, 0.1) + Math.sin(f.moveT * 9) * 0.03) * Math.min(1, 3.2 / L) + up; add('fire', x + f.face * (rnd(0.05, 0.2) + v * u), y + rnd(-0.03, 0.03), f.face * v * k, a * v * k, rnd(0.06, 0.11) * (1 + 0.06 * L), T * rnd(0.85, 1), '', 0.5, 2.6 / T * 0.6); }
          if (Math.random() < dt * 22) add('smoke', x + f.face * rnd(0.4, 0.9) * L, y + 0.2, f.face * 1.2, rnd(0.5, 1.2), 0.18, 0.8, '#37302d', 0.4, 2); }
        if (f.curse && !f.hidden) hex(f, b, dt);
        // Se junta la energía en la mano antes de salir.
        const hue = f.move === 'goldFire' ? '#ffcf2a' : f.move === 'goldCross' ? '#ffe28a' : f.move === 'redMoon' ? '#ff3a24' : null; if (hue && f.moveT > 0.18 && f.moveT < 0.66) { const [x, y] = b.spot('lead'), a = rnd(0, TAU), d = rnd(0.25, 0.55); add('mote', x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 4, -Math.sin(a) * d * 4, 0.035, 0.24, hue, 0, 0.5); }
        if (f.move === 'mimic' && f.moveT > 0.15) for (let i = 0; i < 2; i++) add(i ? 'fire' : 'dark', f.x + rnd(-0.45, 0.45), f.y + rnd(0, 0.5), rnd(-0.4, 0.4), rnd(1.5, 3.4), rnd(0.1, 0.2), rnd(0.3, 0.6), '#2a0604', 0.5, 0.8);
        if (f.move === 'shadowCombo' && f.moveT < 0.42) for (let i = 0; i < 2; i++) add('dark', f.x + rnd(-0.45, 0.45), f.y + rnd(0, 1.2), rnd(-0.4, 0.4), rnd(0.3, 1.2), rnd(0.12, 0.22), rnd(0.3, 0.6), '#0b0a10', 0, 1.7);
        if ((f.move === 'blackSmoke' || f.move === 'lavaRain') && f.moveT > 0.3 && f.moveT < 1.2) for (const h of ['lead', 'rear'] as const) { const [x, y] = b.spot(h); if (f.move === 'lavaRain') add('fire', x + rnd(-0.06, 0.06), y, rnd(-0.3, 0.3), rnd(0.6, 1.8), rnd(0.05, 0.1), rnd(0.2, 0.4), '', 1, 0.5); else add('dark', x + rnd(-0.08, 0.08), y, rnd(-0.3, 0.3), rnd(0.4, 1.2), rnd(0.07, 0.14), rnd(0.35, 0.6), '#08080c', 0, 1.8); }
        if (f.move === 'bigFire' && f.moveT > 0.2 && f.moveT < 0.76) { const [x, y] = b.spot('mouth'), a = rnd(0, TAU), d = rnd(0.25, 0.55); add('fire', x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 4, -Math.sin(a) * d * 4, 0.05, 0.24, '', 0, 0.5); }
        if (f.move === 'acid' && f.moveT > 0.35 && f.moveT < 1.1) { const [x, y] = b.spot('mouth'); if (Math.random() < 0.5) add('acid', x, y, f.face * rnd(0, 0.8), rnd(-0.4, 0.2), 0.035, 0.45, '', -8, 0.8); }
        if (isBuff(f.move) && f.moveT < 0.62 && Math.random() < 0.8) { const a = rnd(0, TAU), d = rnd(0.8, 1.3); add('mote', f.x + Math.cos(a) * d * 0.7, f.y + 1 + Math.sin(a) * d, -Math.cos(a) * d * 2, -Math.sin(a) * d * 2.4, 0.03, 0.34, '#a8ecff', 0, 0.5); }
        if (f.move === 'fireDragon' && f.moveT > 0.2 && f.moveT < 0.66) { const [x, y] = b.spot('lead'), a = rnd(0, TAU), d = rnd(0.25, 0.5); add('fire', x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 4, -Math.sin(a) * d * 4, 0.05, 0.24, '', 0, 0.5); }
        if (f.move === 'laser') { const [x, y] = b.spot('mouth'); if (f.moveT > 0.2 && f.moveT < LASER.from) { const a = rnd(0, TAU), d = rnd(0.3, 0.6); add('mote', x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 4, -Math.sin(a) * d * 4, 0.022, 0.24, '#ff4a38', 0, 0.5); } else if (f.moveT >= LASER.from && f.moveT < LASER.to) { const e = beamEnd(b, bodies[n ? 0 : 1].f); if (e.hit) for (let i = 0; i < 3; i++) add('spark', e.at[0], e.at[1], -f.face * rnd(0.5, 5), rnd(-2.5, 3.5), rnd(0.006, 0.011), rnd(0.15, 0.4), i ? '#ff8a6a' : '#fff0dc', -8); } }
        if (f.buff > buffWas[n] + 1) buffed(n as 0 | 1, b); buffWas[n] = f.buff;
        if (f.buff > 0 && f.id !== 'karate' && Math.random() < dt * 34) { const a = rnd(0, TAU); add('mote', f.x + Math.cos(a) * rnd(0.5, 0.75), f.y + 0.9 + Math.sin(a) * rnd(0.7, 1), rnd(-0.12, 0.12), rnd(0.5, 1.3), rnd(0.014, 0.03), rnd(0.4, 0.7), '#a5f3ff', 0, 0.4); }
        charge(arcs[n], b, dt, add);
      }
    },
    // Por debajo de los personajes: las grietas, los charcos y el aura.
    under(ctx, time, bodies) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const c of cracks) { const a = Math.min(1, (6 - c.t) / 1.5), k = Math.min(1, c.t / 0.12); for (const [w, color] of [[0.035, '#05060a'], [0.012, '#7f8798']] as const) { ctx.globalAlpha = a * 0.85; ctx.strokeStyle = color; for (const l of c.lines) { ctx.lineWidth = w; ctx.beginPath(); l.forEach(([x, y], i) => { ctx[i ? 'lineTo' : 'moveTo'](c.x + x * k, 0.01 + y * k + (color === '#05060a' ? 0 : -0.012)); }); ctx.stroke(); } } }
      for (const p of puddles) { const a = Math.min(1, (7 - p.t) / 1.5), r = p.r * Math.min(1, 0.4 + p.t * 4); ctx.globalAlpha = 0.85 * a; ctx.fillStyle = ACID[3]; ctx.beginPath(); ctx.ellipse(p.x, 0, r, r * 0.16, 0, 0, TAU); ctx.fill(); ctx.fillStyle = ACID[1]; ctx.beginPath(); ctx.ellipse(p.x, 0.004, r * 0.8, r * 0.11, 0, 0, TAU); ctx.fill(); const b = (time * 1.7 + p.x * 7) % 1; ctx.globalAlpha = a * (1 - b); ctx.fillStyle = ACID[0]; ctx.beginPath(); ctx.arc(p.x + Math.sin(p.x * 91) * r * 0.5, 0.02 + b * 0.05, 0.012 + b * 0.012, 0, TAU); ctx.fill(); }
      for (const b of bodies) if (b.f.buff > 0 && b.f.hurt !== 'ko' && b.f.id !== 'karate') orbs(ctx, b, time, false);
      for (const l of arcs) bolts(ctx, l, true);
      ctx.restore();
    },
    over(ctx, time, bodies, shots) {
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const l of arcs) bolts(ctx, l, false);
      for (const l of strikes) puff(ctx, '#5b8cff', l.b[0], l.b[1], 1.5 * Math.min(1.2, l.w / 3), 0.4 * (1 - l.t / l.life)); bolts(ctx, strikes, false);
      for (const b of bodies) if (b.f.buff > 0 && b.f.hurt !== 'ko' && b.f.id !== 'karate') orbs(ctx, b, time, true);
      for (const b of bits) if (b.look === 'dark') { const k = b.t / b.life; puff(ctx, b.color, b.x, b.y, b.r * (1 + (b.grow - 1) * k), 0.72 * (1 - k * k) * Math.min(1, k * 9)); } else if (b.look === 'smoke' || b.look === 'dust') { const k = b.t / b.life; puff(ctx, b.color, b.x, b.y, b.r * (1 + (b.grow - 1) * k), (b.look === 'smoke' ? 0.42 : 0.4) * (1 - k) * Math.min(1, k * 8)); }
      for (const s of shots) { const k = tracks.get(s.n); if (!k) continue; if (s.kind === 'fist') { const [x, y] = k.path[k.path.length - 1]; ctx.globalAlpha = 1; bodies[s.side].arm(ctx, s.i, x, y, s.back ? 0 : Math.atan2(s.vy, Math.abs(s.vx)) * Math.min(1, k.t * 6)); } else drawShot(ctx, s, k, time); }
      for (const b of booms) drawBoom(ctx, b);
      ctx.globalCompositeOperation = 'lighter';
      for (const b of bits) {
        const k = b.t / b.life; if (b.look === 'smoke' || b.look === 'dust' || b.look === 'dark') continue;
        if (b.look === 'lava') { // gota: cabeza redonda y cola en punta, sin sumar luz (si no, todo termina blanco)
          const way = Math.atan2(b.vy, b.vx), was: GlobalCompositeOperation = ctx.globalCompositeOperation;
          for (const [w, c, a, over] of [[1.9, LAVA[2], 0.3, 'lighter'], [1.15, LAVA[2], 1, 'source-over'], [0.75, LAVA[1], 1, 'source-over'], [0.34, LAVA[0], 1, 'source-over']] as const) { const r = b.r * w; ctx.globalCompositeOperation = over; ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(b.x, b.y, r, way - Math.PI / 2, way + Math.PI / 2); ctx.lineTo(b.x - Math.cos(way) * r * 6.5, b.y - Math.sin(way) * r * 6.5); ctx.closePath(); ctx.fill(); }
          ctx.globalCompositeOperation = was; continue;
        }
        if (b.look === 'spark') { ctx.globalAlpha = 1 - k; ctx.strokeStyle = b.color; ctx.lineWidth = b.r * 2 * (1 - 0.5 * k); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022); ctx.stroke(); }
        else if (b.look === 'mote') puff(ctx, b.color, b.x, b.y, b.r * (1 + (b.grow - 1) * k) * 1.6, 0.8 * (1 - k));
        else { const ramp = b.look === 'fire' ? FIRE : b.look === 'gold' ? GOLD : ACID, r = b.r * (1 + (b.grow - 1) * k), c = ramp[k < 0.16 ? 0 : k < 0.42 ? 1 : k < 0.74 ? 2 : 3]; if (b.look === 'gold') { flame(ctx, b, c, 1 - k * k); continue; } puff(ctx, c, b.x, b.y, r * 1.5, (b.look === 'acid' ? 0.55 : 0.62) * (1 - k * k)); }
      }
      for (const b of bodies) muzzle(ctx, b);
      for (const [n, b] of bodies.entries()) beam(ctx, b, bodies[n ? 0 : 1].f, time);
      for (const r of rings) { const k = r.t / r.life, out = 1 - (1 - k) ** 2.4; ctx.globalAlpha = 0.75 * (1 - k); ctx.strokeStyle = r.color; ctx.lineWidth = 0.06 * (1 - k) * (r.flat < 1 ? 0.8 : 1) + 0.004; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * out, r.r * out * r.flat, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    },
  };
}
// Una lengua del fuego dorado: redonda abajo y en punta hacia donde sube. Sin sumar luz: si no, quedaba blanca y no dorada.
function flame(ctx: Ctx, b: { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number }, color: string, a: number) {
  const way = Math.atan2(b.vy, b.vx), r = 0.78 * b.r * (1 - 0.55 * (b.t / b.life)), was = ctx.globalCompositeOperation;
  puff(ctx, '#ff9d00', b.x, b.y, r * 2, 0.14 * a); ctx.globalCompositeOperation = 'source-over';
  for (const [w, c, k] of [[0.72, color, 0.8], [0.34, '#fff3b0', 0.75]] as const) { const q = r * w, tx = b.x + Math.cos(way) * q * 4.2, ty = b.y + Math.sin(way) * q * 4.2, sx = Math.sin(way) * q, sy = -Math.cos(way) * q; ctx.globalAlpha = a * k; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(b.x, b.y, q, way + Math.PI / 2, way - Math.PI / 2); ctx.quadraticCurveTo(b.x + sx * 0.9 + Math.cos(way) * q * 2, b.y + sy * 0.9 + Math.sin(way) * q * 2, tx, ty); ctx.quadraticCurveTo(b.x - sx * 0.9 + Math.cos(way) * q * 2, b.y - sy * 0.9 + Math.sin(way) * q * 2, b.x - sx, b.y - sy); ctx.fill(); }
  ctx.globalCompositeOperation = was;
}
// El fogonazo en la boca de los brazos que disparan y el brillo del fuego que se junta en la boca.
function muzzle(ctx: Ctx, b: Body) {
  const { f } = b;
  if (f.move === 'barrage' && f.moveT > 0.5 && f.moveT < 3.5) { const u = ((f.moveT - 0.5) % 0.1) / 0.1, i = Math.floor((f.moveT - 0.5) / 0.1), [x, y] = b.spot(i % 2 ? 'rear' : 'lead'); if (u < 0.6) { const k = 1 - u / 0.6; puff(ctx, '#fff3b8', x + f.face * 0.12, y, 0.3 * k + 0.08, 0.95 * k); ctx.globalAlpha = k; ctx.fillStyle = '#fffbe0'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU, r = (j % 2 ? 0.05 : 0.14 + 0.1 * Math.abs(Math.cos(a))) * k; ctx[j ? 'lineTo' : 'moveTo'](x + f.face * 0.14 + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); } }
  if (f.move === 'bigFire' && f.moveT > 0.2 && f.moveT < 0.86) { const k = Math.min(1, (f.moveT - 0.2) / 0.5), [x, y] = b.spot('mouth'); puff(ctx, '#ff8a1e', x, y, 0.34 * k, 0.8 * k); puff(ctx, '#fff0b0', x, y, 0.16 * k, k); }
  if (f.move === 'fireDragon' && f.moveT > 0.2 && f.moveT < 0.9) { const k = Math.min(1, (f.moveT - 0.2) / 0.4) * Math.min(1, (0.9 - f.moveT) / 0.2), [x, y] = b.spot('lead'); puff(ctx, '#ff8a1e', x, y, 0.4 * k, 0.8 * k); puff(ctx, '#fff0b0', x, y, 0.19 * k, k); }
  if ((f.move === 'firePunches') && f.moveT < 1.48) for (const s of ['lead', 'rear'] as const) { const [x, y] = b.spot(s); puff(ctx, '#ff8a1e', x, y, 0.24, 0.55 * Math.min(1, f.moveT * 6)); puff(ctx, '#ffe08a', x, y, 0.11, 0.6 * Math.min(1, f.moveT * 6)); }
  if (f.move === 'energyPunches' && f.moveT < 1.48) for (const s of ['lead', 'rear'] as const) { const [x, y] = b.spot(s), k = Math.min(1, f.moveT * 6); puff(ctx, '#1f6bff', x, y, 0.26, 0.65 * k); puff(ctx, '#bfe9ff', x, y, 0.12, 0.7 * k); }
  const hand = f.move === 'redMoon' ? ['#ff2a18', '#ffb29a'] : f.move === 'goldCross' ? ['#ffb400', '#fff6c8'] : null; if (hand && f.moveT > 0.2 && f.moveT < 0.9) { const k = Math.min(1, (f.moveT - 0.2) / 0.4) * Math.min(1, (0.9 - f.moveT) / 0.2), [x, y] = b.spot('lead'); puff(ctx, hand[0], x, y, 0.42 * k, 0.8 * k); puff(ctx, hand[1], x, y, 0.19 * k, k); }
  if (f.move === 'goldFire' && f.moveT > 0.2 && f.moveT < 1.3) { const k = Math.min(1, (f.moveT - 0.2) / 0.34) * Math.min(1, (1.3 - f.moveT) / 0.2), [x, y] = b.spot('lead'); puff(ctx, '#ffb400', x, y, 0.4 * k, 0.85 * k); puff(ctx, '#fff6c8', x, y, 0.18 * k, k); }
  if (f.move === 'dragonKicks' && f.moveT > 0.15 && f.moveT < 1.62) { const [x, y] = b.spot('foot'); puff(ctx, '#ff8a1e', x, y, 0.26, 0.6); puff(ctx, '#ffe08a', x, y, 0.12, 0.6); }
  if (f.move === 'flame' && f.moveT > 0.35 && f.moveT < FLAME.to) { const [x, y] = b.spot('lead'); puff(ctx, '#8fd0ff', x + f.face * 0.08, y, 0.1, 0.9); }
}
// El láser de Black Destroyer: hasta el rival, o derecho si lo esquivó saltando.
function beamEnd(b: Body, foe: Fighter): { at: XY; hit: boolean } {
  if (foe.hurt === 'ko') return { at: [lyingX(foe), 0.28], hit: true }; // (el remate)
  const { f } = b, gap = (foe.x - f.x) * f.face, hit = gap > 0 && foe.y < 1.2; if (!hit) return { at: [f.x + f.face * 13, 1.1], hit };
  return { at: [foe.x - f.face * 0.12, foe.y + (foe.duck ? 0.72 : 1.15) * growOf(foe.id)], hit };
}
function beam(ctx: Ctx, b: Body, foe: Fighter, time: number) {
  const { f } = b; if (f.move !== 'laser' || f.moveT < 0.2 || f.moveT > LASER.to + 0.12) return; const [x, y] = b.spot('mouth');
  if (f.moveT < LASER.from) { const k = (f.moveT - 0.2) / (LASER.from - 0.2); puff(ctx, '#ff2414', x, y, 0.42 * k, 0.9 * k); puff(ctx, '#ffd9cf', x, y, 0.16 * k, k); return; }
  const k = Math.min(1, (f.moveT - LASER.from) / 0.05) * Math.min(1, (LASER.to + 0.12 - f.moveT) / 0.12), w = k * (0.9 + 0.1 * Math.sin(time * 90) + 0.07 * Math.sin(time * 53)), { at: [tx, ty], hit } = beamEnd(b, foe);
  for (const [r, a, c] of [[0.44, 0.13, '#ff1408'], [0.26, 0.26, '#ff1a0c'], [0.15, 0.7, '#ff2a18'], [0.085, 0.8, '#ff8a70'], [0.042, 1, '#ffffff']] as const) { ctx.globalAlpha = a * k; ctx.strokeStyle = c; ctx.lineWidth = r * w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { const u = (time * 3.4 + i / 6) % 1; puff(ctx, '#ff5a40', x + (tx - x) * u, y + (ty - y) * u, 0.16 * w, 0.5 * k); } // (pulsos que corren por el rayo)
  puff(ctx, '#ff2414', x, y, 0.32 * w, 0.8 * k); puff(ctx, '#ffffff', x, y, 0.1 * w, k); if (hit) { puff(ctx, '#ff3a1e', tx, ty, 0.7 * w, 0.9 * k); puff(ctx, '#fff2e6', tx, ty, 0.24 * w, k); }
}
// El dragón de fuego: el cuerpo es una onda que sigue a la cabeza. `coil`: el punto a `d` metros de la cabeza.
const DRAGON = 2.7;
function coil(s: Shot, x: number, y: number, d: number, time: number): XY {
  const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v, off = 0.2 * Math.min(1, d * 1.6) * Math.sin(d * 4.4 - time * 13); return [x - ux * d - uy * off * s.dir, y - uy * d + off];
}
function drawDragon(ctx: Ctx, s: Shot, x: number, y: number, time: number) {
  const long = Math.min(DRAGON, 0.15 + s.t * Math.hypot(s.vx, s.vy)), n = Math.max(3, Math.ceil(long / 0.06)), thick = (d: number) => 0.19 * Math.max(0.06, 1 - (d / DRAGON) ** 1.4) * (d < 0.35 ? 0.72 + 0.8 * d : 1), pts = Array.from({ length: n + 1 }, (_, i) => { const d = long * i / n; return { d, p: coil(s, x, y, d, time) }; });
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i <= n; i += 3) puff(ctx, '#ff5a0c', pts[i].p[0], pts[i].p[1], thick(pts[i].d) * 3.1, 0.3); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const side = (k: number, up: number): XY[] => pts.map(({ d, p }, i) => { const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n, i + 1)].p, nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1, w = thick(d) * k * up * -s.dir; return [p[0] + nx / l * w, p[1] + ny / l * w]; });
  const band = (a: XY[], b: XY[], color: string | CanvasGradient) => { ctx.fillStyle = color; ctx.beginPath(); a.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); [...b].reverse().forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.fill(); };
  // La cresta de llamas del lomo, las patitas y el cuerpo en capas: rojo, naranja y la panza amarilla con sus escamas.
  const back = side(0.9, 1), tip = side(2.1, 1); for (let i = 2; i < n - 1; i += 2) { const f = 0.75 + 0.35 * Math.sin(time * 27 + i * 1.7); ctx.fillStyle = i % 4 ? '#ffb02e' : '#ff6a12'; ctx.beginPath(); ctx.moveTo(...back[i - 1]); ctx.lineTo(back[i][0] + (tip[i][0] - back[i][0]) * f - s.dir * 0.1, back[i][1] + (tip[i][1] - back[i][1]) * f); ctx.lineTo(...back[i + 1]); ctx.closePath(); ctx.fill(); }
  for (const at of [0.62, 1.55]) if (long > at + 0.1) { const i = Math.round(at / long * n), [px, py] = pts[i].p, sw = Math.sin(time * 13 + at * 5) * 0.05; ctx.strokeStyle = '#d8330a'; ctx.lineWidth = 0.075; ctx.beginPath(); ctx.moveTo(px, py - 0.08); ctx.lineTo(px + s.dir * (0.04 + sw), py - 0.25); ctx.lineTo(px + s.dir * (0.17 + sw), py - 0.31); ctx.stroke(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 0.022; for (const c of [-0.05, 0, 0.05]) { ctx.beginPath(); ctx.moveTo(px + s.dir * (0.16 + sw), py - 0.31); ctx.lineTo(px + s.dir * (0.26 + sw), py - 0.33 + c); ctx.stroke(); } }
  band(side(1.06, 1), side(1.06, -1), '#a81c05cc'); band(side(0.92, 1), side(0.92, -1), '#f0480c'); band(side(0.5, 1), side(0.9, -1), '#ff8a1c'); band(side(-0.25, 1), side(0.86, -1), '#ffd45a');
  const mid = side(-0.25, 1), low = side(0.86, -1), top = side(0.86, 1), half = side(0.1, 1); ctx.lineWidth = 0.011; for (let i = 3; i < n; i += 2) { ctx.strokeStyle = '#d8620acc'; ctx.beginPath(); ctx.moveTo(...mid[i]); ctx.lineTo(...low[i]); ctx.stroke(); ctx.strokeStyle = '#a81c05aa'; ctx.beginPath(); ctx.moveTo(...top[i]); ctx.quadraticCurveTo(half[i][0] - s.dir * 0.07, (top[i][1] + half[i][1]) / 2, ...half[i]); ctx.stroke(); }
  // El fuego que lo recorre por dentro.
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i <= n; i += 2) { const { d, p } = pts[i], q = 0.5 + 0.5 * Math.sin(time * 31 + i * 2.3), r = thick(d); puff(ctx, '#ff5a0c', p[0], p[1] + r * 0.5, r * (1.5 + 0.5 * q), 0.4); puff(ctx, '#ffc33d', p[0] + rnd(-0.03, 0.03), p[1] + r * (0.2 + 0.7 * q), r * (0.7 + 0.5 * q), 0.42); } ctx.restore(); ctx.globalAlpha = 1;
  // La cabeza, de perfil y con la boca abierta: mira hacia +x y la Y va para arriba.
  const path = (p: number[][], c: string, line = '') => { ctx.fillStyle = c; ctx.beginPath(); p.forEach((q, i) => (q.length > 2 ? ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]) : ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]))); ctx.closePath(); ctx.fill(); if (line) { ctx.strokeStyle = line; ctx.lineWidth = 0.016; ctx.stroke(); } };
  const jaw = 0.32 + 0.1 * Math.sin(time * 17), wave = (i: number) => Math.sin(time * 23 + i * 1.6) * 0.05;
  ctx.save(); ctx.translate(x, y); ctx.scale(s.dir * 1.5, 1.5); ctx.rotate(Math.atan2(s.vy, Math.abs(s.vx)) * 0.7);
  for (let i = 0; i < 7; i++) { const a = 2.05 + i * 0.36, r = 0.36 + wave(i); path([[Math.cos(a - 0.24) * 0.13 - 0.02, Math.sin(a - 0.24) * 0.13], [Math.cos(a) * r - 0.06, Math.sin(a) * r + 0.02], [Math.cos(a + 0.24) * 0.13 - 0.02, Math.sin(a + 0.24) * 0.13]], i % 2 ? '#ffb02e' : '#ff5a10'); } // la melena
  for (const [dx, c] of [[0.05, '#b8860b'], [0, '#ffe28a']] as const) path([[-0.03 + dx, 0.1], [-0.1 + dx, 0.28, -0.3 + dx, 0.33], [-0.18 + dx, 0.22, -0.11 + dx, 0.08]], c, '#7a2a06'); // los cuernos
  ctx.save(); ctx.translate(-0.02, -0.04); ctx.rotate(-jaw); path([[-0.05, 0.02], [0.12, 0.0, 0.27, 0.035], [0.31, 0.01, 0.27, -0.03], [0.12, -0.08, -0.06, -0.07]], '#e23f0a', '#7a1604'); for (const tx of [0.13, 0.19, 0.25]) path([[tx - 0.014, 0.018], [tx, 0.07], [tx + 0.014, 0.024]], '#fff8dc'); path([[-0.02, -0.06], [-0.1, -0.2 + wave(2)], [0.06, -0.07]], '#ff9a20'); path([[0.05, -0.065], [0, -0.17 + wave(4)], [0.12, -0.06]], '#ffb02e'); ctx.restore();
  path([[0, -0.02], [0.13, -0.05], [0.27, 0.0], [0.12, 0.045]], '#fff0b0');
  path([[-0.13, -0.06], [-0.15, 0.1, -0.02, 0.135], [0.08, 0.145, 0.13, 0.085], [0.21, 0.07, 0.27, 0.105], [0.35, 0.1, 0.345, 0.045], [0.33, 0.015, 0.28, 0.01], [0.1, 0.02, 0.01, -0.03]], '#f2520d', '#7a1604'); path([[-0.08, 0.07], [0, 0.12, 0.08, 0.1], [0.02, 0.07, -0.08, 0.07]], '#ffa52a');
  for (const tx of [0.12, 0.18, 0.24, 0.3]) path([[tx - 0.015, 0.016], [tx + 0.002, tx > 0.29 ? -0.055 : -0.03], [tx + 0.015, 0.014]], '#fff8dc');
  path([[0.03, 0.07], [0.09, 0.105], [0.12, 0.065]], '#2a0500'); ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(0.083, 0.078, 0.014, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a0800'; ctx.beginPath(); ctx.arc(0.3, 0.072, 0.012, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 0.014; for (const [k, l] of [[1, 0.4], [-0.5, 0.32]]) { ctx.beginPath(); ctx.moveTo(0.3, 0.06); ctx.bezierCurveTo(0.42, 0.12 * k + wave(1), 0.3, 0.26 * k + wave(3), 0.3 - l, 0.2 * k + wave(5) * 1.6); ctx.stroke(); } // los bigotes
  ctx.restore(); ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ff9b2f', x + s.dir * 0.2, y - 0.02, 0.34, 0.5); puff(ctx, '#ff5a0c', x, y + 0.1, 0.5, 0.4);
}
// Un cuadro de la secuencia y el siguiente fundidos, para que no salte.
function drawBoom(ctx: Ctx, b: Boom) {
  const f = b.t / BOOM_T * 10, i = Math.min(9, Math.floor(f)), u = f - i, R = b.size * 1.18;
  if (b.t < 0.16) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k = 1 - b.t / 0.16; puff(ctx, '#ffb347', b.x, b.y, R * 1.9, 0.32 * k); puff(ctx, '#fff4d6', b.x, b.y, R * 0.9, 0.6 * k); ctx.restore(); }
  if (!boomArt?.complete || !boomArt.naturalWidth) return;
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.turn); ctx.scale(1, -1); // (la imagen tiene la Y para abajo)
  ctx.globalAlpha = 1; ctx.drawImage(boomArt, i * 200 + 1, 0, 198, 200, -R, -R, 2 * R, 2 * R); if (i < 9) { ctx.globalAlpha = u; ctx.drawImage(boomArt, i * 200 + 201, 0, 198, 200, -R, -R, 2 * R, 2 * R); } ctx.restore();
}
const alive = (b: Body, time: number) => Math.min(1, b.f.buff / 0.5) * (b.f.buff < 1 ? 0.6 + 0.4 * Math.sin(time * 24) : 1);
// Las bolitas de energía de El Duro: giran a su alrededor a distintas alturas; la mitad del camino pasan por detrás.
function orbs(ctx: Ctx, b: Body, time: number, front: boolean) {
  const k = alive(b, time), { f } = b, tall = f.duck ? 0.66 : 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const speed = (i % 2 ? 1 : -1) * (1.9 + (i % 4) * 0.55), wide = 0.56 + 0.2 * ((i * 7) % 5) / 5, tilt = 0.1 * Math.sin(i * 2.3), y0 = f.y + (0.18 + 1.62 * ((i * 0.618) % 1)) * tall + 0.07 * Math.sin(time * 2.1 + i * 1.7);
    const at = (t: number): [number, number, number] => { const a = t * speed + i * 1.13; return [f.x + Math.cos(a) * wide, y0 + Math.sin(a) * 0.12 + Math.cos(a) * tilt, Math.sin(a)]; }, [x, y, z] = at(time); if (z > 0 === front) continue; // (z > 0: atrás)
    const r = (0.026 + 0.017 * ((i * 5) % 3) / 2) * (front ? 1 : 0.8) * (0.9 + 0.12 * Math.sin(time * 19 + i));
    for (let j = 1; j <= 6; j++) { const [p, q] = at(time - j * 0.022), [p2, q2] = at(time - (j - 1) * 0.022); ctx.globalAlpha = 0.5 * k * (1 - j / 7); ctx.strokeStyle = '#4fd8ff'; ctx.lineWidth = r * 1.5 * (1 - j / 8); ctx.beginPath(); ctx.moveTo(p, q); ctx.lineTo(p2, q2); ctx.stroke(); }
    puff(ctx, '#18a8ff', x, y, r * 4.2, 0.75 * k); puff(ctx, '#7fe9ff', x, y, r * 2.1, k); ctx.globalAlpha = k; ctx.fillStyle = '#f3feff'; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
// La electricidad de Karate Man (la misma en Thor mientras llama a los rayos y en el que queda electrocutado): arcos que nacen en el cuerpo, saltan a otra parte (o al piso) y se apagan en un instante.
const HOT = [0, 2, 3, 5, 6, 8, 9, 11, 12]; // los huesos de donde salen: el tronco, los brazos y las piernas
function charge(list: Arc[], b: Body, dt: number, add: (look: Look, x: number, y: number, vx: number, vy: number, r: number, life: number, color?: string, g?: number, grow?: number) => void) {
  for (const a of list) a.t += dt; for (let i = list.length - 1; i >= 0; i--) if (list[i].t > list[i].life) list.splice(i, 1);
  const { f } = b, on = f.hurt === 'ko' ? 0 : f.shock > 0 ? (f.shock < 0.4 ? 0.5 : 1) : f.move === 'thunder' && f.moveT > 0.25 && f.moveT < 1.3 ? 0.55 : f.id === 'karate' && f.buff > 0 ? (f.buff < 0.8 ? 0.45 : 1) : f.move === 'electric' && f.moveT > 0.2 ? Math.min(0.9, (f.moveT - 0.2) * 2) : 0; if (!on) return;
  const bones = b.bones(); if (!bones.length) return; const on1 = (i: number): XY => { const [p, q] = bones[HOT[i % HOT.length]], u = Math.random(); return [p[0] + (q[0] - p[0]) * u + rnd(-0.07, 0.07), p[1] + (q[1] - p[1]) * u + rnd(-0.05, 0.05)]; };
  const n = Math.random() < (dt * 60 * on) % 1 ? 1 : Math.floor(dt * 60 * on);
  for (let k = 0; k < n; k++) {
    const a = on1(Math.floor(Math.random() * 9)), kind = Math.random(); let to: XY = on1(Math.floor(Math.random() * 9)), w = rnd(0.5, 1), bow = rnd(-0.32, 0.32), life = rnd(0.05, 0.13);
    if (kind < 0.13 && f.y < 0.4) { to = [a[0] + rnd(-0.75, 0.75), 0.01]; w = 1.25; life = rnd(0.08, 0.16); bow = rnd(-0.2, 0.2); for (let i = 0; i < 5; i++) add('spark', to[0], 0.03, rnd(-2, 2), rnd(0.8, 2.6), 0.006, rnd(0.15, 0.35), '#cfe6ff', -9); } // al piso
    else if (kind < 0.3) { const c = [f.x, f.y + 1], d = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, r = rnd(0.3, 0.6); to = [a[0] + (a[0] - c[0]) / d * r + rnd(-0.15, 0.15), a[1] + (a[1] - c[1]) / d * r + rnd(-0.1, 0.2)]; w = 0.7; } // al aire
    list.push({ a, b: to, bow, t: 0, life, w, seed: Math.random() * 1000 }); if (list.length > 22) list.shift();
  }
}
// El recorrido: se parte por la mitad una y otra vez y cada punto se corre un poco, como un rayo de verdad.
function zigzag(a: XY, b: XY, bow: number, seed: number): XY[] {
  let pts: XY[] = [a, b], n = 0; const d = Math.hypot(b[0] - a[0], b[1] - a[1]), noise = () => { const v = Math.sin(seed * 12.9 + ++n * 78.233) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
  for (let level = 0; level < 5; level++) { const out: XY[] = [pts[0]], amp = d * 0.21 * 0.54 ** level; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1, s = level ? noise() * amp : d * bow + noise() * amp * 0.5; out.push([(p[0] + q[0]) / 2 - y / l * s, (p[1] + q[1]) / 2 + x / l * s], q); } pts = out; }
  return pts;
}
function bolts(ctx: Ctx, list: Arc[], behind: boolean) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  list.forEach(l => {
    if ((l.seed % 10 < 3) !== behind) return; const u = l.t / l.life, tick = Math.floor(l.t / 0.032), power = (u < 0.25 ? 1 : 1 - (u - 0.25) / 0.75) * (0.65 + 0.35 * Math.abs(Math.sin(l.seed + tick * 2.4))) * Math.min(1, l.w + 0.2);
    const main = zigzag(l.a, l.b, l.bow, l.seed + tick * 0.37), forks: XY[][] = [];
    for (let i = 0; i < 2 + (l.seed % 2 | 0); i++) { const at = 6 + Math.floor((l.seed * (i + 3)) % 20), p = main[at], q = main[Math.min(32, at + 3)], turn = ((l.seed * (i + 7)) % 2 < 1 ? 1 : -1) * (0.45 + (l.seed * (i + 1)) % 0.5), a = Math.atan2(q[1] - p[1], q[0] - p[0]) + turn, len = (0.1 + (l.seed * (i + 5)) % 0.2) * l.w; forks.push(zigzag(p, [p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len], 0, l.seed + i * 9 + tick)); }
    const line = (pts: XY[], w: number, a: number, color: string) => { ctx.globalAlpha = a * power; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); };
    for (const [pts, k] of [[main, l.w], ...forks.map(f => [f, l.w * 0.55])] as [XY[], number][]) { line(pts, 0.095 * k, 0.13, '#3b49ff'); line(pts, 0.04 * k, 0.32, '#4d8dff'); line(pts, 0.015 * k + 0.003, 0.85, '#a9d2ff'); line(pts, 0.006 * k + 0.002, 1, '#ffffff'); }
    for (const p of [l.a, l.b]) { puff(ctx, '#5b86ff', p[0], p[1], 0.17 * l.w, 0.4 * power); puff(ctx, '#e8f4ff', p[0], p[1], 0.045 * l.w, 0.9 * power); }
  });
  ctx.restore();
}
function drawShot(ctx: Ctx, s: Shot, k: Track, time: number) {
  const [x, y] = k.path[k.path.length - 1], a = Math.atan2(s.vy, s.vx), trail = (color: string, w: number, alpha: number) => { for (let i = 1; i < k.path.length; i++) { const u = i / k.path.length; ctx.globalAlpha = alpha * u * u; ctx.strokeStyle = color; ctx.lineWidth = w * u; ctx.beginPath(); ctx.moveTo(...k.path[i - 1]); ctx.lineTo(...k.path[i]); ctx.stroke(); } };
  ctx.save(); ctx.globalAlpha = 1;
  if (drawFreshShot(ctx, s, x, y, a, time, puff, trail)) { ctx.restore(); return; }
  if (s.kind === 'dragonet') { ctx.translate(x, y); ctx.scale(0.5, 0.5); drawDragon(ctx, s, 0, 0, time + s.i * 0.37); }
  else if (s.kind === 'missile' || s.kind === 'bomb') {
    trail('#ffcf8a', 0.07, 0.35); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#15171d'; ctx.beginPath(); ctx.moveTo(-0.16, 0.085); ctx.lineTo(-0.07, 0.035); ctx.lineTo(-0.07, -0.035); ctx.lineTo(-0.16, -0.085); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa1ad'; ctx.beginPath(); ctx.roundRect(-0.15, -0.042, 0.24, 0.084, 0.012); ctx.fill(); ctx.fillStyle = '#e9edf3'; ctx.fillRect(-0.14, 0.008, 0.22, 0.02); ctx.fillStyle = '#5b616d'; ctx.fillRect(-0.15, -0.042, 0.24, 0.022); ctx.fillStyle = '#f7c600'; ctx.fillRect(-0.02, -0.042, 0.03, 0.084);
    ctx.fillStyle = '#c81414'; ctx.beginPath(); ctx.moveTo(0.09, 0.042); ctx.quadraticCurveTo(0.17, 0.03, 0.19, 0); ctx.quadraticCurveTo(0.17, -0.03, 0.09, -0.042); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7d6b'; ctx.beginPath(); ctx.ellipse(0.12, 0.018, 0.028, 0.007, -0.25, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; const j = 0.8 + 0.4 * Math.sin(time * 90 + s.i); puff(ctx, '#ff9b2f', -0.24, 0, 0.15 * j, 0.95); puff(ctx, '#fff6c4', -0.19, 0, 0.07 * j, 1);
  } else if (s.kind === 'bullet') {
    ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(a); for (const [w, l, c, al] of [[0.07, 0.5, '#8cff3a', 0.35], [0.032, 0.42, '#d8ff8a', 0.9], [0.014, 0.34, '#ffffff', 1]] as const) { ctx.globalAlpha = al; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, 0); ctx.stroke(); }
  } else if (s.kind === 'fire' || s.kind === 'bigFire') {
    const r = s.kind === 'bigFire' ? 0.42 * Math.min(1, 0.45 + s.t * 3) : 0.2; ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ff5a0c', x, y, r * 2.5, 0.55); ctx.globalCompositeOperation = 'source-over'; ctx.translate(x, y); ctx.rotate(a);
    for (const [q, c] of [[1, '#d8330a'], [0.8, '#ff7a14'], [0.58, '#ffc33d'], [0.34, '#fff6c4']] as const) { ctx.fillStyle = c; ctx.globalAlpha = 0.94; ctx.beginPath(); const n = 26; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, back = Math.max(0, -Math.cos(t)), w = 1 + 0.08 * Math.sin(t * 5 + time * 23 + s.i) + back ** 3 * (0.95 + 0.4 * Math.sin(time * 31 + i * 1.9 + s.i)); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r * q * w + r * (1 - q) * 0.28, Math.sin(t) * r * q * (1 + 0.07 * Math.sin(t * 7 - time * 19))); } ctx.closePath(); ctx.fill(); }
  } else if (s.kind === 'dragon') drawDragon(ctx, s, x, y, time);
  else if (s.kind === 'thorn' || s.kind === 'sting') {
    const [dark, mid, lit] = s.kind === 'thorn' ? ['#1c4a0e', '#58b51f', '#dcff9a'] : ['#2a1206', '#a8520f', '#ffc27a']; trail(lit, 0.05, 0.45); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(0.26, 0); ctx.quadraticCurveTo(0, 0.05, -0.2, 0.045); ctx.lineTo(-0.15, 0); ctx.lineTo(-0.2, -0.045); ctx.quadraticCurveTo(0, -0.05, 0.26, 0); ctx.fill(); ctx.fillStyle = mid; ctx.beginPath(); ctx.moveTo(0.24, 0); ctx.quadraticCurveTo(0, 0.036, -0.17, 0.03); ctx.lineTo(-0.13, 0); ctx.quadraticCurveTo(0, -0.012, 0.24, 0); ctx.fill(); ctx.strokeStyle = lit; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(0.22, 0.002); ctx.quadraticCurveTo(0, 0.022, -0.13, 0.018); ctx.stroke();
  } else if (s.kind === 'star') {
    trail('#dbe7ff', 0.08, 0.5); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.scale(1.4, 1.2); ctx.rotate(-k.spin * s.dir); for (const [r, c] of [[0.135, '#0b0d12'], [0.118, '#c9d2de']] as const) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU, q = i % 2 ? r * 0.36 : r; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); } ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#6d7686'; for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(t) * 0.112, Math.sin(t) * 0.112); ctx.lineTo(Math.cos(t + 0.785) * 0.042, Math.sin(t + 0.785) * 0.042); ctx.closePath(); ctx.fill(); } ctx.fillStyle = '#12151c'; ctx.beginPath(); ctx.arc(0, 0, 0.022, 0, TAU); ctx.fill();
  } else if (s.kind === 'bat') { // de tamaño real: el cuerpo peludo, las alas de piel con sus dedos y el aleteo desparejo
    const beat = time * 27 + s.i * 1.9, w = Math.sin(beat), fold = 0.8 + 0.2 * Math.cos(beat), dx = Math.sin(time * 6.3 + s.i * 2.7) * 0.05, dy = Math.sin(time * 9 + s.i * 2.1) * 0.1 - w * 0.02;
    ctx.translate(x + dx, y + dy); ctx.scale(0.92, 0.92); ctx.rotate((s.vx < 0 ? 1 : -1) * 0.22 + Math.sin(time * 5 + s.i) * 0.12);
    for (const d of [-1, 1]) {
      const p = (x0: number, y0: number): XY => { const out = x0 / 0.32; return [d * x0 * fold, y0 + x0 * (w * 0.72 - 0.35 * out * Math.cos(beat))]; }; // (la punta del ala va atrasada)
      ctx.beginPath(); ctx.moveTo(0, 0.035); ctx.lineTo(...p(0.07, 0.055)); ctx.lineTo(...p(0.13, 0.1)); ctx.quadraticCurveTo(...p(0.24, 0.085), ...p(0.32, 0)); ctx.quadraticCurveTo(...p(0.265, 0.015), ...p(0.225, -0.05)); ctx.quadraticCurveTo(...p(0.18, 0), ...p(0.135, -0.065)); ctx.quadraticCurveTo(...p(0.08, -0.01), 0, -0.05); ctx.closePath();
      ctx.fillStyle = d < 0 === s.vx > 0 ? '#4a3738' : '#614a4a'; ctx.fill(); ctx.strokeStyle = '#c9aba0'; ctx.lineWidth = 0.008; ctx.stroke();
      ctx.strokeStyle = '#1d1417'; ctx.lineWidth = 0.007; ctx.beginPath(); for (const e of [[0.32, 0], [0.225, -0.05], [0.135, -0.065]]) { ctx.moveTo(...p(0.13, 0.095)); ctx.lineTo(...p(e[0], e[1])); } ctx.moveTo(0, 0.03); ctx.lineTo(...p(0.13, 0.095)); ctx.stroke();
    }
    ctx.fillStyle = '#2e2122'; ctx.strokeStyle = '#a98d84'; ctx.lineWidth = 0.005; ctx.beginPath(); ctx.ellipse(0, -0.012, 0.036, 0.062, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#6b5350'; ctx.beginPath(); ctx.ellipse(-0.006, 0, 0.02, 0.04, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a3738'; ctx.beginPath(); ctx.arc(0, 0.055, 0.03, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-0.029, 0.06); ctx.lineTo(-0.03, 0.112); ctx.lineTo(-0.005, 0.08); ctx.lineTo(0.005, 0.08); ctx.lineTo(0.03, 0.112); ctx.lineTo(0.029, 0.06); ctx.fill();
    ctx.fillStyle = '#d9b48a'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(d * 0.012, 0.06, 0.005, 0, TAU); ctx.fill(); }
  } else if (s.kind === 'acid') {
    trail(ACID[2], 0.13, 0.7); ctx.globalAlpha = 1; ctx.translate(x, y); ctx.rotate(a); const w = 1 + 0.15 * Math.sin(time * 20 + s.i * 3), r = 0.075 + (s.i % 3) * 0.018; for (const [q, c] of [[1.18, ACID[3]], [1, ACID[2]], [0.74, ACID[1]]] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, r * q * 1.4 * w, r * q / w, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#fbffe0'; ctx.beginPath(); ctx.ellipse(r * 0.3, r * 0.3, r * 0.28, r * 0.13, 0.3, 0, TAU); ctx.fill();
  } else {
    // La granada: una esfera negra de metal con su junta y un botón rojo que titila cada vez más rápido.
    const R = 0.074, t = s.stuck?.t ?? s.t, left = FUSE - (s.stuck?.t ?? 0), on = s.stuck ? Math.sin(t * t * 10 + t * 9) > 0 || left < 0.18 : Math.sin(s.t * 40) > 0;
    ctx.translate(x, y); if (s.stuck) { ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0.012, -0.016, R * 1.08, R * 1.05, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    const body = ctx.createRadialGradient(-R * 0.38, R * 0.42, R * 0.04, 0, 0, R); body.addColorStop(0, '#8d929c'); body.addColorStop(0.16, '#474b53'); body.addColorStop(0.5, '#1a1c21'); body.addColorStop(0.86, '#07080a'); body.addColorStop(1, '#3a3e47'); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 0.005; ctx.stroke();
    ctx.save(); ctx.rotate(s.stuck ? s.i * 0.9 - 0.6 : -k.spin * s.dir); ctx.strokeStyle = '#000'; ctx.lineWidth = 0.008; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.97, R * 0.3, 0, Math.PI, TAU); ctx.stroke(); ctx.strokeStyle = '#5c616b'; ctx.lineWidth = 0.0025; ctx.beginPath(); ctx.ellipse(0, 0.005, R * 0.97, R * 0.3, 0, Math.PI, TAU); ctx.stroke(); for (const a of [3.5, 4.1, 5.3, 5.9]) { ctx.fillStyle = '#666c77'; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.27 - 0.011, 0.0035, 0, TAU); ctx.fill(); } ctx.restore();
    const b = s.stuck ? 0.012 : 0.018; ctx.fillStyle = '#0a0a0c'; ctx.beginPath(); ctx.arc(b, 0.008, 0.029, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7b808b'; ctx.lineWidth = 0.004; ctx.stroke(); const red = ctx.createRadialGradient(b - 0.007, 0.016, 0.001, b, 0.008, 0.022); red.addColorStop(0, on ? '#ffe1d8' : '#a33a34'); red.addColorStop(0.4, on ? '#ff2a1c' : '#5a0d0b'); red.addColorStop(1, on ? '#c20600' : '#2c0504'); ctx.fillStyle = red; ctx.beginPath(); ctx.arc(b, 0.008, 0.022, 0, TAU); ctx.fill();
    if (on) { ctx.globalCompositeOperation = 'lighter'; puff(ctx, '#ff1a10', b, 0.008, 0.15, 0.75); puff(ctx, '#ff8a70', b, 0.008, 0.045, 0.7); }
  }
  ctx.restore();
}
