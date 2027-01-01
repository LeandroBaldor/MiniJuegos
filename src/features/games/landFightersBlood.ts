// Land of Fighters: la sangre. Cada golpe salpica gotas, chorros y una nube para el lado al que sale despedido el que lo
// recibe; las gotas caen con su peso y dejan manchas en el piso hasta que termina la pelea. Todo en metros, con la Y para arriba.
import type { Blood } from './landFighters';

// [oscuro, medio, brillo]
export const BLOOD: Record<Blood, [string, string, string]> = {
  red: ['#6b0208', '#c40a14', '#ff4a4a'],
  yellow: ['#a86c00', '#f7c600', '#fff59a'],
  green: ['#1b6410', '#46d420', '#c4ff8f'],
  black: ['#000000', '#0d0b12', '#6d6880'],
  lava: ['#7a1a02', '#ff6a13', '#ffe08a'],
  violet: ['#48098a', '#9d2bff', '#e2b6ff'],
};
const G = 11, MAX_DROPS = 900, MAX_STAINS = 320;
interface Drop { x: number; y: number; vx: number; vy: number; r: number; tone: 0 | 1 | 2; blood: Blood; ground: number; drip: number; long: number }
interface Puff { x: number; y: number; vx: number; vy: number; r: number; t: number; life: number; blood: Blood }
interface Stain { x: number; y: number; rx: number; ry: number; a: number; blood: Blood; tone: 0 | 1; shine: boolean }
// Un chorro: una tira de sangre que se estira en el aire y al rato se corta en gotas.
interface Jet { nodes: { x: number; y: number; vx: number; vy: number; r: number }[]; t: number; life: number; blood: Blood; tone: 0 | 1 }
export interface BloodFx { drops: Drop[]; jets: Jet[]; puffs: Puff[]; stains: Stain[] }
export const newBlood = (): BloodFx => ({ drops: [], jets: [], puffs: [], stains: [] });

// `dir`: hacia dónde sale (el lado al que retrocede el golpeado). `force`: 1 = una piña fuerte.
export function splash(b: BloodFx, x: number, y: number, dir: number, blood: Blood, force: number, rand: () => number = Math.random) {
  const n = Math.round(80 + 100 * force);
  for (let i = 0; i < n && b.drops.length < MAX_DROPS; i++) {
    // la mayoría en un abanico hacia atrás; algunas caen casi derecho
    const straight = rand() < 0.82, a = straight ? (rand() - 0.32) * 1.35 : (rand() - 0.2) * 2.4, v = (straight ? 2.2 + 6.3 * rand() ** 1.3 : 0.6 + 2.4 * rand()) * (0.75 + 0.35 * force), big = rand() ** 3;
    b.drops.push({ x: x + (rand() - 0.5) * 0.08, y: y + (rand() - 0.5) * 0.12, vx: dir * Math.cos(a) * v, vy: Math.sin(a) * v + 0.9, r: 0.005 + 0.027 * big * (0.7 + 0.4 * force), tone: rand() < 0.07 ? 2 : rand() < 0.62 ? 1 : 0, blood, ground: -0.17 + rand() * 0.24, drip: big > 0.35 ? 0.02 + rand() * 0.03 : 0, long: 0.009 + rand() * 0.014 });
  }
  for (let i = 0; i < 3 + 4 * force; i++) {
    const a0 = (rand() - 0.3) * 1.25, bend = (rand() - 0.5) * 0.5, v = (3.2 + 4.2 * rand()) * (0.75 + 0.3 * force), k = 7 + Math.floor(rand() * 5), w = 0.011 + 0.02 * rand() * force, slow = 0.35 + rand() * 0.3;
    b.jets.push({ t: 0, life: 0.2 + rand() * 0.22, blood, tone: rand() < 0.7 ? 1 : 0, nodes: Array.from({ length: k }, (_, j) => { const u = j / (k - 1), a = a0 + bend * u, s = v * (slow + (1 - slow) * u); return { x: x + dir * u * 0.05, y: y + (rand() - 0.5) * 0.02, vx: dir * Math.cos(a) * s, vy: Math.sin(a) * s + 0.9, r: w * (0.35 + 1.1 * Math.sin(Math.PI * (0.15 + 0.8 * u)) * (0.6 + 0.7 * rand())) }; }) });
  }
  for (let i = 0; i < 5 + 5 * force; i++) b.puffs.push({ x: x + dir * rand() * 0.1, y: y + (rand() - 0.5) * 0.12, vx: dir * (0.6 + 2.6 * rand()), vy: (rand() - 0.3) * 1.2, r: 0.05 + rand() * 0.09, t: 0, life: 0.22 + rand() * 0.25, blood });
}
export function stepBlood(b: BloodFx, dt: number, wall: number, rand: () => number = Math.random) {
  const add: Drop[] = [];
  b.jets = b.jets.filter(j => {
    j.t += dt; for (const n of j.nodes) { n.vy -= G * dt; n.x += n.vx * dt; n.y += n.vy * dt; if (Math.abs(n.x) > wall) { n.x = Math.sign(n.x) * wall; n.vx = 0; } }
    if (j.t < j.life && j.nodes.every(n => n.y > -0.1)) return true;
    for (const n of j.nodes) add.push({ x: n.x, y: n.y, vx: n.vx, vy: n.vy, r: n.r, tone: j.tone, blood: j.blood, ground: -0.17 + rand() * 0.24, drip: 0, long: 0.012 });
    return false;
  });
  b.drops = b.drops.filter(d => {
    d.vy -= G * dt; d.vx *= 1 - 0.9 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    const edge = wall + d.ground * 3.2; if (Math.abs(d.x) > edge) { d.x = Math.sign(d.x) * edge; d.vx *= -0.08; } // (la jaula: las gotas de más atrás, un poco más lejos)
    if (d.drip && (d.drip -= dt) <= 0) { d.drip = 0.03 + rand() * 0.03; if (b.drops.length + add.length < MAX_DROPS) add.push({ ...d, vx: d.vx * 0.6, vy: d.vy * 0.6, r: d.r * 0.45, drip: 0 }); }
    if (d.y > d.ground || d.vy > 0) return true;
    const speed = Math.abs(d.vx); b.stains.push({ x: d.x, y: d.ground, rx: d.r * (1.5 + speed * 0.35) + 0.006, ry: d.r * 0.55 + 0.003, a: 0.95, blood: d.blood, tone: d.tone === 2 ? 1 : (d.tone as 0 | 1), shine: d.r > 0.016 });
    return false;
  });
  b.drops.push(...add);
  if (b.stains.length > MAX_STAINS) b.stains.splice(0, b.stains.length - MAX_STAINS);
  b.puffs = b.puffs.filter(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy -= 1.2 * dt; return p.t < p.life; });
}
// Una gota suelta: la que van dejando los pedazos del que explotó.
export function drip(b: BloodFx, x: number, y: number, vx: number, vy: number, blood: Blood, r: number, ground: number, rand: () => number = Math.random) {
  if (b.drops.length < MAX_DROPS) b.drops.push({ x, y, vx, vy, r, tone: rand() < 0.65 ? 1 : 0, blood, ground, drip: 0, long: 0.014 });
}
// Un charco que crece debajo del noqueado.
export function pool(b: BloodFx, x: number, blood: Blood, size: number) {
  let s = b.stains.find(o => o.a === 2); if (!s) b.stains.push(s = { x, y: -0.03, rx: 0, ry: 0, a: 2, blood, tone: 0, shine: true });
  s.x = x; s.rx = size; s.ry = size * 0.13;
}
export function drawStains(ctx: CanvasRenderingContext2D, b: BloodFx) {
  for (const s of b.stains) {
    const c = BLOOD[s.blood]; ctx.globalAlpha = Math.min(1, s.a) * 0.9; ctx.fillStyle = c[s.tone]; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 7); ctx.fill();
    if (s.shine) { ctx.globalAlpha = 0.35; ctx.fillStyle = c[2]; ctx.beginPath(); ctx.ellipse(s.x - s.rx * 0.2, s.y + s.ry * 0.3, s.rx * 0.45, s.ry * 0.22, 0, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
export function drawBlood(ctx: CanvasRenderingContext2D, b: BloodFx) {
  for (const p of b.puffs) {
    const k = p.t / p.life, r = p.r * (0.6 + 1.6 * k), g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r), c = BLOOD[p.blood][1];
    g.addColorStop(0, c); g.addColorStop(1, `${c}00`); ctx.globalAlpha = 0.55 * (1 - k); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const rim = '#5d5770'; // (un borde claro para que lo negro se vea sobre lo oscuro)
  for (const j of b.jets) {
    const c = BLOOD[j.blood], line = (color: string, k: number, up: number) => { ctx.strokeStyle = color; for (let i = 1; i < j.nodes.length; i++) { const p = j.nodes[i - 1], q = j.nodes[i]; ctx.lineWidth = Math.max(0.003, (p.r + q.r) * k); ctx.beginPath(); ctx.moveTo(p.x, p.y + p.r * up); ctx.lineTo(q.x, q.y + q.r * up); ctx.stroke(); } };
    if (j.blood === 'black') line(rim, 1.35, 0); line(c[j.tone], 1, 0); ctx.globalAlpha = 0.55; line(c[2], 0.2, 0.4); ctx.globalAlpha = 1;
  }
  // Cada gota: redonda adelante y con la cola para donde venía.
  for (const d of b.drops) {
    const c = BLOOD[d.blood], v = Math.hypot(d.vx, d.vy) || 1, ux = d.vx / v, uy = d.vy / v, tail = Math.max(d.r * 1.2, Math.min(d.r * 7, v * d.long)), a = Math.atan2(uy, ux);
    const shape = (r: number) => { ctx.beginPath(); ctx.arc(d.x, d.y, r, a - 1.75, a + 1.75); ctx.lineTo(d.x - ux * tail, d.y - uy * tail); ctx.closePath(); ctx.fill(); };
    if (d.blood === 'black' && d.r > 0.008) { ctx.fillStyle = rim; shape(d.r + 0.0035); }
    ctx.fillStyle = c[d.tone]; shape(d.r);
    if (d.r > 0.014) { ctx.fillStyle = c[2]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(d.x - d.r * 0.25, d.y + d.r * 0.35, d.r * 0.26, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  }
}

// ------------------------------------------------------------------ La sangre sobre el cuerpo del noqueado
export type GorePart = 'torso' | 'head' | 'upN' | 'foreN' | 'upF' | 'foreF' | 'thighN' | 'shinN' | 'thighF' | 'shinF';
// Una salpicadura: en qué parte del cuerpo, a qué altura del hueso (`u`) y corrida hacia el costado (`v`, en metros). `blobs`: manchas
// desparejas; `runs`: chorreados; `dots`: gotitas alrededor.
export interface Splat { part: GorePart; u: number; v: number; at: number; dark: boolean; turn: number; blobs: { x: number; y: number; rx: number; ry: number; a: number }[]; runs: { x: number; y: number; long: number; w: number; bend: number }[]; dots: { x: number; y: number; r: number }[] }
const GORE: [part: GorePart, n: number, wide: number, reach: number][] = [['torso', 17, 0.25, 1], ['torso', 18, 0.6, 1], ['head', 6, 0.14, 1.1], ['upN', 5, 0.09, 1], ['foreN', 6, 0.09, 1.2], ['upF', 5, 0.09, 1], ['foreF', 6, 0.09, 1.2], ['thighN', 7, 0.14, 1], ['shinN', 9, 0.12, 1.35], ['thighF', 6, 0.14, 1], ['shinF', 9, 0.12, 1.35]];
export function goreOf(id: string): Splat[] { // (siempre las mismas para cada luchador)
  let seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7); const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed >>> 8) / 16777216; };
  return GORE.flatMap(([part, n, wide, reach]) => Array.from({ length: n }, (_, i) => {
    const r = 0.011 + 0.034 * rand() ** 2.2, many = (k: number) => Array.from({ length: k });
    return { part, u: (i + 0.1 + 0.8 * rand()) / n * reach, v: (rand() - 0.5) * 2 * wide, at: rand() * 0.6, dark: rand() < 0.45, turn: rand() * 6.2832,
      blobs: many(5).map((__, j) => { const a = rand() * 6.2832, d = j ? r * (0.5 + 0.9 * rand()) : 0, q = r * (j ? 0.25 + 0.45 * rand() : 0.8); return { x: Math.cos(a) * d * 1.5, y: Math.sin(a) * d, rx: q * (1 + 0.9 * rand()), ry: q * (0.5 + 0.4 * rand()), a: a }; }),
      runs: many(rand() < 0.55 ? 2 : 1).map(() => ({ x: (rand() - 0.5) * r * 1.4, y: (rand() - 0.5) * r, long: r * (1.6 + 3.4 * rand()), w: 0.0025 + r * 0.16 * rand(), bend: (rand() - 0.5) * r })),
      dots: many(16).map(() => { const a = rand() * 6.2832, d = r + 0.09 * rand() ** 1.5; return { x: Math.cos(a) * d * 1.5, y: Math.sin(a) * d, r: 0.0018 + 0.0075 * rand() ** 3 }; }) };
  }));
}
// Se dibuja con el eje X a lo largo del hueso, para el lado de los pies o las manos: los chorreados corren para ahí.
export function drawSplat(ctx: CanvasRenderingContext2D, s: Splat, blood: Blood, amount: number) {
  const k = Math.max(0, Math.min(1, (amount - s.at) / 0.4)); if (!k) return; const c = BLOOD[blood], base = ctx.globalAlpha;
  const shape = (grow: number, color: string) => {
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
    ctx.save(); ctx.rotate(s.turn); ctx.beginPath();
    for (const b of s.blobs) { const x = b.x * k, y = b.y * k, rx = b.rx * k + grow; ctx.moveTo(x + rx * Math.cos(b.a), y + rx * Math.sin(b.a)); ctx.ellipse(x, y, rx, b.ry * k + grow, b.a, 0, 7); }
    for (const d of s.dots) { const q = d.r * k + grow * 0.5; ctx.moveTo(d.x + q, d.y); ctx.arc(d.x, d.y, q, 0, 7); }
    ctx.fill(); ctx.restore();
    for (const r of s.runs) { ctx.lineWidth = 2 * (r.w + grow * 0.7); ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.quadraticCurveTo(r.x + r.long * 0.5 * k, r.y + r.bend, r.x + r.long * k, r.y + r.bend * 0.6); ctx.stroke(); }
  };
  ctx.globalAlpha = base * 0.92; shape(0.0028, blood === 'black' ? '#4a4560' : c[0]); // (un borde, para que se note sobre cualquier color)
  ctx.globalAlpha = base * (s.dark ? 0.45 : 0.9); shape(0, c[1]);
  if (!s.dark) { const b = s.blobs[0]; ctx.globalAlpha = base * 0.55; ctx.fillStyle = c[2]; ctx.beginPath(); ctx.ellipse(-b.rx * 0.2, b.ry * 0.3, b.rx * 0.35 * k, b.ry * 0.16 * k, 0.3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = base;
}
