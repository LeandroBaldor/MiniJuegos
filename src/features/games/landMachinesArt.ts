// Land of Machines: el dibujo. Los bloques se ven con la misma inclinación que los diseños de las máquinas (de
// costado, un poco desde arriba y desde adelante): la cara de adelante, la de arriba y la de la derecha.
import { BALLISTIC, MACHINES, STRAIGHT, type MachineDef } from './landMachinesData';
import { B, CHUNK, CHUNK_COLS, CHUNK_ROWS, COLS, G, M, MATS, ROWS, WORLD_H, WORLD_W, idx, laserBeam, laserState, type Falling, type World } from './landMachinesWorld';
import { STAGES, type StageSkin, type StageTheme, type TopCap } from './landMachinesStages';
import { activeMachine, auraColor, aimDir, boxOf, landingPoint, originOf, poseOf, secPoint, styleColors, weaponOf, worldPoint, type Game, type Machine, type Proj } from './landMachinesSim';

// ------------------------------------------------------------- Imágenes de las máquinas
const images = new Map<string, HTMLImageElement>();
const tinted = new Map<string, HTMLCanvasElement>();
export function machineImage(src: string): HTMLImageElement | null {
  let im = images.get(src);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; images.set(src, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
export function preloadMachineImages() { for (const d of Object.values(MACHINES)) for (const s of d.img) machineImage(s); }
function redOf(src: string, im: HTMLImageElement) {
  let c = tinted.get(src);
  if (!c) {
    c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d')!; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#ff1a1a'; x.fillRect(0, 0, c.width, c.height);
    tinted.set(src, c);
  }
  return c;
}

// ------------------------------------------------------------- Texturas de los bloques
const T = 80; // tamaño de las texturas (2 px por unidad del mundo)
const DX = 7, DY = 9; // profundidad: la cara de arriba y la derecha se ven hacia arriba y a la derecha
type Tex = { front: HTMLCanvasElement[]; top: string; side: string };
const textures = new Map<number, Tex>();
let crackTex: HTMLCanvasElement[][] | null = null;
// La piel del escenario (corrección 10): cada uno tiñe la piedra, el ladrillo, el metal, las cajas, los barriles y la
// tierra con sus colores, y algunos cambian el dibujo (ladrillo en bloques grandes de piedra, cajas de metal, chapa).
let skin: StageSkin | undefined, skinStage = 0;
function applySkin(stage: number) { skinStage = stage; skin = (STAGES[stage] ?? STAGES[0]).skin; }
function skinTint(mat: number): string | undefined {
  if (!skin) return undefined;
  if (mat === M.Concrete || mat === M.Rubble) return skin.stone;
  if (mat === M.Brick) return skin.brick;
  if (mat === M.Metal) return skin.metal;
  if (mat === M.Crate) return skin.crate;
  if (mat === M.Barrel) return skin.barrel;
  if (mat === M.Dirt) return skin.dirt;
  return undefined;
}
function rng(seed: number) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function noise(x: CanvasRenderingContext2D, r: () => number, n: number, colors: string[], size: [number, number]) {
  for (let k = 0; k < n; k++) { x.fillStyle = colors[Math.floor(r() * colors.length)]; const s = size[0] + r() * (size[1] - size[0]); x.fillRect(r() * T, r() * T, s, s); }
}
function paintFront(mat: number, v: number): HTMLCanvasElement {
  const c = canvas(T, T), x = c.getContext('2d')!, r = rng(mat * 31 + v * 7 + 3), base = MATS[mat].color;
  const grad = (top: string, bottom: string) => { const gr = x.createLinearGradient(0, 0, 0, T); gr.addColorStop(0, top); gr.addColorStop(1, bottom); return gr; };
  if (mat === M.Brick && skin?.blocks) {
    // bloques grandes de piedra tallada (templos, pirámides, hielo)
    x.fillStyle = '#2e2a24'; x.fillRect(0, 0, T, T);
    for (let row = 0; row < 2; row++) for (let col = -1; col < 2; col++) {
      const bx = col * 56 + (row % 2 ? 28 : 6) + 2, by = row * 40 + 2;
      x.fillStyle = shade(base, (r() - 0.5) * 0.25); x.fillRect(bx, by, 52, 36);
      x.fillStyle = 'rgba(255,240,210,.14)'; x.fillRect(bx, by, 52, 4); x.fillRect(bx, by, 3, 36);
      x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(bx, by + 32, 52, 4); x.fillRect(bx + 49, by, 3, 36);
    }
    noise(x, r, 120, ['rgba(0,0,0,.16)', 'rgba(255,240,200,.08)'], [1, 3]);
    if (v === 1) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.beginPath(); x.arc(40, 22, 9, 0, 7); x.moveTo(31, 22); x.lineTo(49, 22); x.stroke(); } // un símbolo tallado
  } else if (mat === M.Crate && skin?.tech) {
    // caja de metal con franjas (escenarios de tecnología y ciencia ficción)
    x.fillStyle = grad('#9aa3ab', '#4a5258'); x.fillRect(0, 0, T, T);
    x.fillStyle = '#2a3036'; x.fillRect(0, 0, T, 8); x.fillRect(0, T - 8, T, 8); x.fillRect(0, 0, 8, T); x.fillRect(T - 8, 0, 8, T);
    for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(14 + k * 14, 12, 6, T - 24); }
    x.fillStyle = v === 2 ? '#f5c518' : 'rgba(255,255,255,.55)'; x.fillRect(16, 34, T - 32, 12);
    x.fillStyle = '#c5ced6'; for (const [a, b] of [[4, 4], [T - 4, 4], [4, T - 4], [T - 4, T - 4]]) { x.beginPath(); x.arc(a, b, 2.5, 0, 7); x.fill(); }
  } else if (mat === M.Brick) {
    x.fillStyle = '#4a2a20'; x.fillRect(0, 0, T, T);
    for (let row = 0; row < 4; row++) for (let col = -1; col < 3; col++) {
      const bx = col * 40 + (row % 2 ? 20 : 0) + 2, by = row * 20 + 2;
      x.fillStyle = shade(base, (r() - 0.5) * 0.3); x.fillRect(bx, by, 36, 16);
      x.fillStyle = 'rgba(255,220,190,.12)'; x.fillRect(bx, by, 36, 3);
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(bx, by + 13, 36, 3);
    }
    noise(x, r, 60, ['rgba(0,0,0,.18)', 'rgba(255,200,160,.08)'], [1, 3]);
  } else if (mat === M.Concrete || mat === M.Rubble) {
    x.fillStyle = grad(shade(base, 0.12), shade(base, -0.18)); x.fillRect(0, 0, T, T);
    noise(x, r, 220, ['rgba(0,0,0,.16)', 'rgba(255,255,255,.1)', 'rgba(60,50,40,.18)'], [1, 3]);
    if (mat === M.Concrete) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.strokeRect(1, 1, T - 2, T - 2); x.fillStyle = 'rgba(0,0,0,.3)'; for (const [a, b] of [[12, 12], [68, 12], [12, 68], [68, 68]]) { x.beginPath(); x.arc(a, b, 2.5, 0, 7); x.fill(); } }
    else { for (let k = 0; k < 7; k++) { x.fillStyle = shade(base, (r() - 0.5) * 0.5); x.beginPath(); const cx = r() * T, cy = r() * T, s = 8 + r() * 14; x.moveTo(cx, cy - s); x.lineTo(cx + s, cy - s * 0.2); x.lineTo(cx + s * 0.5, cy + s); x.lineTo(cx - s * 0.8, cy + s * 0.5); x.closePath(); x.fill(); x.strokeStyle = 'rgba(0,0,0,.4)'; x.stroke(); } }
  } else if (mat === M.Metal) {
    x.fillStyle = grad('#7d8b96', '#3c454d'); x.fillRect(0, 0, T, T);
    const g2 = x.createLinearGradient(0, 0, T, T); g2.addColorStop(0.3, 'rgba(255,255,255,0)'); g2.addColorStop(0.45, 'rgba(255,255,255,.18)'); g2.addColorStop(0.6, 'rgba(255,255,255,0)'); x.fillStyle = g2; x.fillRect(0, 0, T, T);
    noise(x, r, 90, ['rgba(120,60,20,.25)', 'rgba(0,0,0,.2)'], [1, 4]);
    x.strokeStyle = '#22292f'; x.lineWidth = 3; x.strokeRect(2, 2, T - 4, T - 4);
    x.fillStyle = '#c5ced6'; for (const [a, b] of [[9, 9], [71, 9], [9, 71], [71, 71], [40, 9], [40, 71]]) { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); x.fillStyle = '#2a3036'; x.beginPath(); x.arc(a + 1, b + 1, 1.5, 0, 7); x.fill(); x.fillStyle = '#c5ced6'; }
    if (v === 2) { x.save(); x.beginPath(); x.rect(4, 56, T - 8, 14); x.clip(); for (let k = -2; k < 10; k++) { x.fillStyle = k % 2 ? '#111' : '#f5c518'; x.beginPath(); x.moveTo(k * 12, 56); x.lineTo(k * 12 + 12, 56); x.lineTo(k * 12, 70); x.lineTo(k * 12 - 12, 70); x.fill(); } x.restore(); }
  } else if (mat === M.Dirt) {
    x.fillStyle = grad('#6f4e33', '#3e2a1b'); x.fillRect(0, 0, T, T);
    noise(x, r, 160, ['rgba(0,0,0,.2)', 'rgba(255,220,170,.1)', '#5a3e28'], [2, 5]);
    for (let k = 0; k < 5; k++) { x.fillStyle = shade('#7b7065', (r() - 0.5) * 0.4); x.beginPath(); x.ellipse(r() * T, r() * T, 4 + r() * 6, 3 + r() * 4, r() * 3, 0, 7); x.fill(); }
  } else if (mat === M.Bedrock) {
    x.fillStyle = grad('#3a332d', '#1d1915'); x.fillRect(0, 0, T, T);
    for (let k = 0; k < 9; k++) { x.fillStyle = shade('#3b342d', (r() - 0.5) * 0.4); x.beginPath(); x.ellipse(r() * T, r() * T, 8 + r() * 14, 6 + r() * 9, r() * 3, 0, 7); x.fill(); }
    noise(x, r, 80, ['rgba(0,0,0,.3)'], [1, 3]);
  } else if (mat === M.Crate) {
    x.fillStyle = '#7a4b22'; x.fillRect(0, 0, T, T);
    for (let k = 0; k < 4; k++) { x.fillStyle = shade('#a06a33', (r() - 0.5) * 0.25); x.fillRect(4, 4 + k * 18, T - 8, 16); x.fillStyle = 'rgba(0,0,0,.18)'; for (let j = 0; j < 4; j++) x.fillRect(8 + r() * (T - 16), 6 + k * 18 + r() * 10, 10 + r() * 14, 1.5); }
    x.strokeStyle = '#5b3416'; x.lineWidth = 7; x.strokeRect(4, 4, T - 8, T - 8);
    x.beginPath(); x.moveTo(8, 8); x.lineTo(T - 8, T - 8); x.moveTo(T - 8, 8); x.lineTo(8, T - 8); x.stroke();
    x.strokeStyle = '#b07a42'; x.lineWidth = 2; x.beginPath(); x.moveTo(9, 6); x.lineTo(T - 6, T - 9); x.stroke();
  } else if (mat === M.Barrel) {
    const gr = x.createLinearGradient(10, 0, 70, 0); gr.addColorStop(0, '#5c0d0d'); gr.addColorStop(0.35, '#e23b2e'); gr.addColorStop(0.55, '#ff6a55'); gr.addColorStop(1, '#5c0d0d');
    x.fillStyle = gr; x.beginPath(); x.roundRect(12, 6, 56, 72, 8); x.fill();
    x.fillStyle = '#2b0a0a'; for (const y of [18, 46, 66]) x.fillRect(12, y, 56, 4);
    x.fillStyle = '#f5c518'; x.beginPath(); x.moveTo(40, 26); x.lineTo(50, 42); x.lineTo(30, 42); x.closePath(); x.fill(); x.fillStyle = '#111'; x.fillRect(39, 31, 2.5, 6); x.fillRect(39, 38.5, 2.5, 2);
  } else if (mat === M.Spikes) {
    x.fillStyle = grad('#4b5563', '#1f2937'); x.fillRect(0, 44, T, 36);
    x.fillStyle = '#9ca3af'; x.fillRect(0, 44, T, 4);
    for (let k = 0; k < 5; k++) { const sx = 4 + k * 16; const gr = x.createLinearGradient(sx, 0, sx + 12, 0); gr.addColorStop(0, '#6b7280'); gr.addColorStop(0.5, '#f3f4f6'); gr.addColorStop(1, '#4b5563'); x.fillStyle = gr; x.beginPath(); x.moveTo(sx, 46); x.lineTo(sx + 6, 6 + (k % 2) * 8); x.lineTo(sx + 12, 46); x.closePath(); x.fill(); x.fillStyle = '#7f1d1d'; x.beginPath(); x.moveTo(sx + 4, 14 + (k % 2) * 8); x.lineTo(sx + 6, 6 + (k % 2) * 8); x.lineTo(sx + 8, 14 + (k % 2) * 8); x.fill(); }
  } else if (mat === M.SpikesDown) {
    x.fillStyle = grad('#1f2937', '#4b5563'); x.fillRect(0, 0, T, 34);
    x.fillStyle = '#9ca3af'; x.fillRect(0, 30, T, 4);
    for (let k = 0; k < 5; k++) { const sx = 4 + k * 16; const gr = x.createLinearGradient(sx, 0, sx + 12, 0); gr.addColorStop(0, '#6b7280'); gr.addColorStop(0.5, '#f3f4f6'); gr.addColorStop(1, '#4b5563'); x.fillStyle = gr; x.beginPath(); x.moveTo(sx, 32); x.lineTo(sx + 6, 74 - (k % 2) * 8); x.lineTo(sx + 12, 32); x.closePath(); x.fill(); x.fillStyle = '#7f1d1d'; x.beginPath(); x.moveTo(sx + 4, 66 - (k % 2) * 8); x.lineTo(sx + 6, 74 - (k % 2) * 8); x.lineTo(sx + 8, 66 - (k % 2) * 8); x.fill(); }
  } else if (mat === M.Laser) {
    x.fillStyle = grad('#475569', '#0f172a'); x.fillRect(0, 0, T, T);
    x.strokeStyle = '#f59e0b'; x.lineWidth = 3; x.strokeRect(3, 3, T - 6, T - 6);
    x.fillStyle = '#111827'; x.beginPath(); x.arc(40, 40, 18, 0, 7); x.fill();
  } else if (mat === M.Anchor) {
    x.fillStyle = grad('#334155', '#0b1220'); x.fillRect(0, 0, T, T);
    x.strokeStyle = '#38bdf8'; x.lineWidth = 2; for (const rr of [26, 18]) { x.beginPath(); x.arc(40, 40, rr, 0, 7); x.stroke(); }
    x.fillStyle = '#7dd3fc'; x.beginPath(); x.arc(40, 40, 9, 0, 7); x.fill();
  }
  if (mat === M.Metal && skin?.plate) {
    // chapa antideslizante: rombos en relieve
    x.fillStyle = 'rgba(255,255,255,.16)';
    for (let yy = 8; yy < T - 6; yy += 12) for (let xx = 8 + ((yy / 12) % 2) * 6; xx < T - 6; xx += 12) { x.save(); x.translate(xx, yy); x.rotate(0.6); x.fillRect(-4, -1.2, 8, 2.4); x.restore(); }
  }
  const tint = skinTint(mat);
  if (tint) {
    // se tiñe una copia (color + algo de luz o sombra según lo claro del tono) y se recorta con la forma original
    const t2 = canvas(T, T), y = t2.getContext('2d')!, lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };
    y.drawImage(c, 0, 0);
    y.globalCompositeOperation = 'color'; y.globalAlpha = 0.85; y.fillStyle = tint; y.fillRect(0, 0, T, T);
    const d = lum(tint) - lum(mat === M.Metal ? '#5f6b75' : mat === M.Crate ? '#8a5a2a' : base);
    if (Math.abs(d) > 0.05) { y.globalCompositeOperation = d > 0 ? 'screen' : 'multiply'; y.globalAlpha = Math.min(0.6, Math.abs(d) * 1.4); y.fillStyle = tint; y.fillRect(0, 0, T, T); }
    y.globalCompositeOperation = 'destination-in'; y.globalAlpha = 1; y.drawImage(c, 0, 0);
    x.clearRect(0, 0, T, T); x.drawImage(t2, 0, 0);
  }
  return c;
}
function tex(mat: number): Tex {
  const key = skinStage * 64 + mat;
  let t = textures.get(key);
  if (!t) {
    const tint = skinTint(mat);
    const base = tint ?? (mat === M.Metal ? '#6b7884' : mat === M.Crate ? (skin?.tech ? '#8a949c' : '#a87440') : mat === M.Dirt ? '#5d7a2e' : mat === M.Spikes || mat === M.SpikesDown ? '#4b5563' : MATS[mat].color);
    t = { front: [0, 1, 2].map(v => paintFront(mat, v)), top: shade(base, mat === M.Dirt && !tint ? 0 : 0.28), side: shade(base, -0.38) };
    textures.set(key, t);
  }
  return t;
}
function cracks(): HTMLCanvasElement[][] {
  if (crackTex) return crackTex;
  crackTex = [1, 2].map(level => [0, 1, 2].map(v => {
    const c = canvas(T, T), x = c.getContext('2d')!, r = rng(level * 13 + v * 5 + 1);
    x.strokeStyle = 'rgba(10,8,6,.85)'; x.lineCap = 'round';
    for (let k = 0; k < level * 3; k++) {
      let px = 20 + r() * 40, py = 20 + r() * 40; x.lineWidth = 1.5 + r() * 1.5; x.beginPath(); x.moveTo(px, py);
      for (let j = 0; j < 4; j++) { px += (r() - 0.5) * 34; py += (r() - 0.5) * 34; x.lineTo(px, py); }
      x.stroke();
    }
    if (level === 2) { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, T, T); }
    return c;
  }));
  return crackTex;
}
// Un bloque: cara de adelante (con su textura), y si están libres, la de arriba y la de la derecha.
function drawCell(x: CanvasRenderingContext2D, mat: number, px: number, py: number, seed: number, hpFrac: number, topFree: boolean, rightFree: boolean, burn: number) {
  const t = tex(mat), full = mat !== M.Barrel && mat !== M.Spikes && mat !== M.SpikesDown;
  if (full) {
    if (topFree) { x.fillStyle = t.top; x.beginPath(); x.moveTo(px, py); x.lineTo(px + DX, py - DY); x.lineTo(px + B + DX, py - DY); x.lineTo(px + B, py); x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.stroke(); }
    if (rightFree) { x.fillStyle = t.side; x.beginPath(); x.moveTo(px + B, py); x.lineTo(px + B + DX, py - DY); x.lineTo(px + B + DX, py + B - DY); x.lineTo(px + B, py + B); x.closePath(); x.fill(); }
  } else if (mat === M.Barrel && topFree) { x.fillStyle = '#7f1d1d'; x.beginPath(); x.ellipse(px + B / 2 + DX / 2, py + 3 - DY / 2, 14, 5, 0, 0, 7); x.fill(); }
  x.drawImage(t.front[seed % 3], px, py, B, B);
  if (topFree && full && cap !== 'none' && mat !== M.Anchor) drawCap(x, px, py, seed, mat === M.Crate);
  if (hpFrac < 0.67 && mat !== M.Bedrock) x.drawImage(cracks()[hpFrac < 0.34 ? 1 : 0][seed % 3], px, py, B, B);
  if (burn > 0) { x.fillStyle = `rgba(20,8,0,${Math.min(0.55, 0.15 + (10 - Math.min(10, burn)) * 0.05)})`; x.fillRect(px, py, B, B); }
}

// Lo de arriba de los bloques según el escenario (corrección 8): nieve, musgo, arena, neón, baba tóxica o mojado.
let cap: TopCap = 'none';
function drawCap(x: CanvasRenderingContext2D, px: number, py: number, seed: number, crate: boolean) {
  const top = (color: string, thick: number) => { x.fillStyle = color; x.beginPath(); x.moveTo(px - 1, py + thick); x.lineTo(px - 1, py); x.lineTo(px + DX, py - DY - 1); x.lineTo(px + B + DX + 1, py - DY - 1); x.lineTo(px + B + 1, py); x.lineTo(px + B + 1, py + thick); x.closePath(); x.fill(); };
  if (cap === 'snow') {
    top('#f4f8ff', crate ? 5 : 7);
    x.fillStyle = '#c9dcf2'; x.fillRect(px - 1, py + (crate ? 4 : 6), B + 2, 2);
    x.fillStyle = 'rgba(220,236,255,.95)';
    for (let k = 0; k < 3; k++) { const ix = px + 5 + ((seed * (k + 3)) % (B - 10)), il = 5 + ((seed >> k) % 9); x.beginPath(); x.moveTo(ix - 3, py + 7); x.lineTo(ix + 3, py + 7); x.lineTo(ix, py + 7 + il); x.closePath(); x.fill(); }
  } else if (cap === 'moss') {
    top('#3f7a2a', 4);
    x.fillStyle = '#5ea63a'; for (let k = 0; k < 6; k++) { const ix = px + ((seed * (k + 5)) % B), il = 3 + ((seed >> (k % 5)) % 8); x.fillRect(ix, py + 2, 3, il); }
  } else if (cap === 'sand') {
    top('#e3b56a', 4); x.fillStyle = 'rgba(160,110,50,.5)'; x.fillRect(px, py + 3, B, 2);
  } else if (cap === 'neon') {
    x.fillStyle = 'rgba(80,220,255,.35)'; x.fillRect(px, py, B, 4); x.fillStyle = 'rgba(160,240,255,.9)'; x.fillRect(px, py, B, 1.5);
  } else if (cap === 'toxic') {
    top('#3fbf5a', 3);
    x.fillStyle = 'rgba(110,255,120,.9)'; for (let k = 0; k < 2; k++) { const ix = px + 6 + ((seed * (k + 7)) % (B - 12)), il = 6 + ((seed >> k) % 12); x.fillRect(ix, py + 2, 3, il); x.beginPath(); x.arc(ix + 1.5, py + 2 + il, 2.5, 0, 7); x.fill(); }
  } else if (cap === 'wet') {
    x.fillStyle = 'rgba(170,210,255,.28)'; x.fillRect(px, py, B, 3);
  }
}

// ------------------------------------------------------------- La capa del escenario, por pedazos (se rehace el que cambia)
interface Chunk { c: HTMLCanvasElement; ver: number; res: number }
const chunkMaps = new WeakMap<World, Chunk[]>();
const MARGIN = 12; // lugar para las caras de arriba y derecha que sobresalen del pedazo
function chunkCanvas(w: World, ci: number, res: number) {
  let list = chunkMaps.get(w);
  if (!list) { list = []; chunkMaps.set(w, list); }
  let ch = list[ci];
  const size = CHUNK * B + MARGIN;
  if (!ch || ch.res !== res) { ch = { c: canvas(Math.ceil(size * res), Math.ceil(size * res)), ver: -1, res }; list[ci] = ch; }
  if (ch.ver !== w.chunkVer[ci]) {
    cap = (STAGES[w.stage] ?? STAGES[0]).top; applySkin(w.stage);
    const x = ch.c.getContext('2d')!, cx0 = (ci % CHUNK_COLS) * CHUNK, cy0 = Math.floor(ci / CHUNK_COLS) * CHUNK;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, ch.c.width, ch.c.height);
    x.setTransform(res, 0, 0, res, 0, MARGIN * res);
    const solid = (a: number, b: number) => a >= 0 && b >= 0 && a < COLS && b < ROWS && MATS[w.mat[idx(a, b)]].solid && w.mat[idx(a, b)] !== M.Barrel && w.mat[idx(a, b)] !== M.Spikes && w.mat[idx(a, b)] !== M.SpikesDown;
    for (let cy = Math.min(ROWS, cy0 + CHUNK) - 1; cy >= cy0; cy--) for (let cx = cx0; cx < Math.min(COLS, cx0 + CHUNK); cx++) {
      const i = idx(cx, cy), m = w.mat[i];
      if (!m) continue;
      drawCell(x, m, (cx - cx0) * B, (cy - cy0) * B, w.seed[i], w.hp[i] / MATS[m].hp, !solid(cx, cy - 1), !solid(cx + 1, cy), w.burn[i]);
    }
    ch.ver = w.chunkVer[ci];
  }
  return ch.c;
}
function drawScene(x: CanvasRenderingContext2D, w: World, res: number, vx0: number, vy0: number, vx1: number, vy1: number) {
  const size = CHUNK * B;
  applySkin(w.stage); cap = (STAGES[w.stage] ?? STAGES[0]).top; // (lo que se cae se dibuja después con la misma piel)
  for (let r = CHUNK_ROWS - 1; r >= 0; r--) for (let c = 0; c < CHUNK_COLS; c++) {
    const x0 = c * size, y0 = r * size;
    if (x0 > vx1 || x0 + size + MARGIN < vx0 || y0 > vy1 || y0 + size < vy0 - MARGIN) continue;
    x.drawImage(chunkCanvas(w, r * CHUNK_COLS + c, res), x0, y0 - MARGIN, size + MARGIN, size + MARGIN);
  }
}

// ------------------------------------------------------------- Fondo: la refinería en ruinas al atardecer
let bg: { c: HTMLCanvasElement; w: number; h: number; stage: number } | null = null;
function backdrop(w: number, h: number, horizon: number, k: number, stage: number) {
  if (bg && bg.w === w && bg.h === h && bg.stage === stage) return bg.c;
  if (stage > 0) { const c = themedBackdrop(w, h, horizon, k, STAGES[stage] ?? STAGES[0], stage); bg = { c, w, h, stage }; return c; }
  const c = canvas(w, h), x = c.getContext('2d')!, r = rng(77);
  const sky = x.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0d0a1f'); sky.addColorStop(0.35, '#2a1033'); sky.addColorStop(0.62, '#7a1f24'); sky.addColorStop(0.8, '#d4542a'); sky.addColorStop(1, '#3a1608');
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  // sol enorme detrás del humo
  const sun = x.createRadialGradient(w * 0.62, horizon - 60 * k, 10, w * 0.62, horizon - 60 * k, 260 * k);
  sun.addColorStop(0, 'rgba(255,214,140,.95)'); sun.addColorStop(0.25, 'rgba(255,140,60,.55)'); sun.addColorStop(1, 'rgba(255,90,40,0)');
  x.fillStyle = sun; x.fillRect(0, 0, w, h);
  // estrellas arriba
  for (let k2 = 0; k2 < 90; k2++) { x.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; x.fillRect(r() * w, r() * h * 0.3, 1.2, 1.2); }
  // siluetas: lejos (violeta), medio (casi negro) con chimeneas, tanques y grúas
  const layer = (color: string, base: number, hmin: number, hmax: number, seed: number, lights: boolean) => {
    const rr = rng(seed); x.fillStyle = color; x.beginPath(); x.moveTo(0, h);
    let px = 0;
    const windows: [number, number][] = [];
    while (px < w) {
      const bw = (30 + rr() * 90) * k, bh = (hmin + rr() * (hmax - hmin)) * k, type = rr();
      x.lineTo(px, base - bh);
      if (type < 0.25) { x.lineTo(px + bw * 0.3, base - bh); x.lineTo(px + bw * 0.3, base - bh - 90 * k); x.lineTo(px + bw * 0.42, base - bh - 90 * k); x.lineTo(px + bw * 0.42, base - bh); }
      else if (type < 0.4) { x.arc(px + bw / 2, base - bh, bw / 2, Math.PI, 0); }
      x.lineTo(px + bw, base - bh);
      if (lights) for (let j = 0; j < 4; j++) if (rr() < 0.5) windows.push([px + rr() * bw, base - rr() * bh]);
      px += bw;
    }
    x.lineTo(w, h); x.closePath(); x.fill();
    for (const [wx, wy] of windows) { x.fillStyle = rr() < 0.5 ? 'rgba(255,170,60,.8)' : 'rgba(255,90,40,.6)'; x.fillRect(wx, wy, 3 * k, 2.5 * k); }
  };
  layer('#2c1530', horizon + 10 * k, 60, 200, 5, false);
  // humo de los incendios lejanos
  for (let k2 = 0; k2 < 6; k2++) {
    const sx = r() * w, sy = horizon - 80 * k;
    for (let j = 0; j < 14; j++) { const g2 = x.createRadialGradient(sx + j * 12 * k, sy - j * 26 * k, 0, sx + j * 12 * k, sy - j * 26 * k, (30 + j * 8) * k); g2.addColorStop(0, 'rgba(25,15,20,.35)'); g2.addColorStop(1, 'rgba(25,15,20,0)'); x.fillStyle = g2; x.fillRect(0, 0, w, h); }
  }
  layer('#150b12', horizon + 30 * k, 40, 150, 9, true);
  // grúa
  x.strokeStyle = '#0c070b'; x.lineWidth = 5 * k;
  x.beginPath(); x.moveTo(w * 0.18, horizon + 20 * k); x.lineTo(w * 0.18, horizon - 230 * k); x.lineTo(w * 0.34, horizon - 230 * k); x.moveTo(w * 0.18, horizon - 200 * k); x.lineTo(w * 0.1, horizon - 230 * k); x.stroke();
  x.lineWidth = 1.5 * k; x.beginPath(); x.moveTo(w * 0.31, horizon - 230 * k); x.lineTo(w * 0.31, horizon - 120 * k); x.stroke();
  // niebla baja
  const fog = x.createLinearGradient(0, horizon - 40 * k, 0, h);
  fog.addColorStop(0, 'rgba(120,40,30,0)'); fog.addColorStop(1, 'rgba(40,14,10,.85)'); x.fillStyle = fog; x.fillRect(0, 0, w, h);
  bg = { c, w, h, stage: 0 };
  return c;
}

// Los fondos de los escenarios nuevos (corrección 8): cielo, estrellas, aurora, sol/luna/planeta y siluetas según el tema.
function themedBackdrop(w: number, h: number, horizon: number, k: number, th: StageTheme, stage: number): HTMLCanvasElement {
  const c = canvas(w, h), x = c.getContext('2d')!, r = rng(100 + stage * 7);
  const sky = x.createLinearGradient(0, 0, 0, h);
  th.sky.forEach((col, i) => sky.addColorStop(i / (th.sky.length - 1), col));
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  for (let i = 0; i < th.stars; i++) { const a = 0.25 + r() * 0.6, s = r() < 0.1 ? 2 : 1.2; x.fillStyle = `rgba(255,255,255,${a})`; x.fillRect(r() * w, r() * horizon * 0.95, s, s); }
  if (th.skyline === 'space') for (let i = 0; i < 4; i++) { const nx = r() * w, ny = r() * horizon * 0.7, nr = (120 + r() * 200) * k, g = x.createRadialGradient(nx, ny, 0, nx, ny, nr); g.addColorStop(0, i % 2 ? 'rgba(170,80,255,.22)' : 'rgba(80,120,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  if (th.aurora) {
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const y0 = horizon * (0.12 + b * 0.09), col = th.aurora[b % 2];
      for (let j = 0; j < 22; j++) {
        x.strokeStyle = col.replace(/[\d.]+\)$/, `${0.05 + 0.02 * (j % 3)})`); x.lineWidth = (18 - j * 0.6) * k; x.beginPath();
        for (let px = -20; px <= w + 20; px += 20) { const py = y0 + Math.sin(px / (160 * k) + b * 1.7) * 40 * k + Math.sin(px / (60 * k) + b) * 10 * k + j * 3 * k; if (px === -20) x.moveTo(px, py); else x.lineTo(px, py); }
        x.stroke();
      }
    }
    x.restore();
  }
  const bd = th.body;
  if (bd) {
    const bx = w * bd.x, by = horizon - bd.y * k, br = bd.r * k;
    if (bd.kind === 'sun') {
      const g = x.createRadialGradient(bx, by, 4, bx, by, br); g.addColorStop(0, bd.color); g.addColorStop(0.3, bd.color.replace(/[\d.]+\)$/, '.45)')); g.addColorStop(1, bd.glow); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = bd.color; x.globalAlpha = 0.9; x.beginPath(); x.arc(bx, by, br * 0.22, 0, 7); x.fill(); x.globalAlpha = 1;
    } else {
      const g = x.createRadialGradient(bx, by, br * 0.8, bx, by, br * 2.6); g.addColorStop(0, bd.glow); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      const d = x.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br); d.addColorStop(0, shade(bd.color, 0.25)); d.addColorStop(1, shade(bd.color, -0.45));
      x.fillStyle = d; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill();
      if (bd.kind === 'moon') { x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(bx + (r() - 0.5) * br * 1.2, by + (r() - 0.5) * br * 1.2, br * (0.08 + r() * 0.14), 0, 7); x.fill(); } }
      else { x.save(); x.beginPath(); x.arc(bx, by, br, 0, 7); x.clip(); for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,220,200'},${0.06 + r() * 0.08})`; x.fillRect(bx - br, by - br + i * br * 0.24 + r() * 10, br * 2, br * (0.06 + r() * 0.1)); } x.restore(); }
      if (bd.kind === 'ringed') { x.strokeStyle = 'rgba(220,200,255,.55)'; x.lineWidth = 6 * k; x.beginPath(); x.ellipse(bx, by, br * 1.9, br * 0.42, -0.25, 0, 7); x.stroke(); x.strokeStyle = 'rgba(160,140,220,.35)'; x.lineWidth = 3 * k; x.beginPath(); x.ellipse(bx, by, br * 2.2, br * 0.5, -0.25, 0, 7); x.stroke(); }
    }
  }
  // siluetas: rectángulos con ventanas (genérico) para las ciudades y fábricas
  const blocks = (color: string, base: number, hmin: number, hmax: number, wmin: number, wmax: number, seed: number, lights: number, spire = 0) => {
    const rr = rng(seed); x.fillStyle = color; const win: [number, number, string][] = [];
    for (let px = -10; px < w + 10;) {
      const bw = (wmin + rr() * (wmax - wmin)) * k, bh = (hmin + rr() * (hmax - hmin)) * k;
      x.fillRect(px, base - bh, bw + 1, h - base + bh);
      if (spire && rr() < spire) { x.beginPath(); x.moveTo(px + bw * 0.3, base - bh); x.lineTo(px + bw * 0.5, base - bh - bh * 0.4); x.lineTo(px + bw * 0.7, base - bh); x.fill(); }
      if (rr() < 0.3) { x.fillRect(px + bw * 0.45, base - bh - 40 * k, 2 * k, 40 * k); win.push([px + bw * 0.45, base - bh - 42 * k, 'rgba(255,60,60,.9)']); }
      for (let j = 0; j < lights * (bw / (40 * k)); j++) win.push([px + 4 * k + rr() * (bw - 8 * k), base - bh + 6 * k + rr() * (bh - 10 * k), th.lights[Math.floor(rr() * th.lights.length)]]);
      px += bw + rr() * 6 * k;
    }
    for (const [wx, wy, col] of win) { x.fillStyle = col; x.fillRect(wx, wy, 3 * k, 2.5 * k); }
    x.fillStyle = color;
  };
  const peaks = (color: string, base: number, hmin: number, hmax: number, seed: number, snow?: string, flat = false) => {
    const rr = rng(seed); x.fillStyle = color; x.beginPath(); x.moveTo(-20, h); x.lineTo(-20, base);
    const tops: [number, number, number][] = [];
    for (let px = -20; px < w + 200;) {
      const bw = (120 + rr() * 220) * k, bh = (hmin + rr() * (hmax - hmin)) * k;
      if (flat) { x.lineTo(px + bw * 0.15, base - bh); x.lineTo(px + bw * 0.85, base - bh); x.lineTo(px + bw, base); }
      else { x.lineTo(px + bw / 2, base - bh); x.lineTo(px + bw, base); tops.push([px + bw / 2, base - bh, bw]); }
      px += bw * (flat ? 1.05 : 0.7);
    }
    x.lineTo(w + 20, h); x.closePath(); x.fill();
    if (snow) for (const [tx, ty, bw] of tops) { x.fillStyle = snow; x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx - bw * 0.14, ty + bw * 0.16); x.lineTo(tx - bw * 0.04, ty + bw * 0.12); x.lineTo(tx + bw * 0.04, ty + bw * 0.17); x.lineTo(tx + bw * 0.14, ty + bw * 0.15); x.closePath(); x.fill(); }
  };
  const smoke = (n: number, col: string) => { for (let i = 0; i < n; i++) { const sx = r() * w, sy = horizon - (40 + r() * 80) * k; for (let j = 0; j < 12; j++) { const g = x.createRadialGradient(sx + j * 10 * k, sy - j * 24 * k, 0, sx + j * 10 * k, sy - j * 24 * k, (26 + j * 7) * k); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); } } };
  const sk = th.skyline;
  if (sk === 'factory') {
    blocks(th.far, horizon + 10 * k, 60, 200, 40, 110, 11 + stage, 1.2, 0.2); smoke(4, 'rgba(10,8,12,.35)');
    blocks(th.near, horizon + 40 * k, 40, 150, 30, 90, 17 + stage, 2);
    x.strokeStyle = th.near; x.lineWidth = 5 * k; x.beginPath(); x.moveTo(w * 0.8, horizon + 30 * k); x.lineTo(w * 0.8, horizon - 240 * k); x.lineTo(w * 0.62, horizon - 240 * k); x.moveTo(w * 0.8, horizon - 210 * k); x.lineTo(w * 0.9, horizon - 240 * k); x.stroke();
    x.lineWidth = 1.5 * k; x.beginPath(); x.moveTo(w * 0.66, horizon - 240 * k); x.lineTo(w * 0.66, horizon - 140 * k); x.stroke();
  } else if (sk === 'city') {
    blocks(th.far, horizon + 20 * k, 140, 380, 30, 70, 23, 3, 0.35);
    for (let i = 0; i < 9; i++) { const nx = r() * w, ny = horizon - (60 + r() * 220) * k; x.fillStyle = th.lights[i % th.lights.length]; x.globalAlpha = 0.8; x.fillRect(nx, ny, 5 * k, (30 + r() * 60) * k); x.globalAlpha = 1; }
    blocks(th.near, horizon + 50 * k, 60, 200, 40, 90, 29, 2);
    x.strokeStyle = th.lights[1] ?? th.lights[0]; x.lineWidth = 2 * k; x.globalAlpha = 0.7; x.beginPath(); x.moveTo(0, horizon + 30 * k); x.lineTo(w, horizon + 30 * k); x.stroke(); x.globalAlpha = 1;
  } else if (sk === 'temple') {
    peaks(th.far, horizon + 10 * k, 80, 200, 31 + stage);
    // ziggurat y la cabeza de piedra
    const zx = w * 0.5, zb = horizon + 20 * k; x.fillStyle = shade(th.far, -0.15);
    for (let i = 0; i < 6; i++) x.fillRect(zx - (170 - i * 26) * k, zb - (i + 1) * 34 * k, (340 - i * 52) * k, 34 * k);
    x.fillRect(zx - 34 * k, zb - 270 * k, 68 * k, 70 * k); x.fillStyle = th.lights[0]; x.fillRect(zx - 22 * k, zb - 248 * k, 12 * k, 6 * k); x.fillRect(zx + 10 * k, zb - 248 * k, 12 * k, 6 * k);
    for (const fx of [0.18, 0.34, 0.66, 0.82]) { const g = x.createLinearGradient(0, horizon - 220 * k, 0, horizon); g.addColorStop(0, 'rgba(200,240,255,.25)'); g.addColorStop(1, 'rgba(200,240,255,0)'); x.fillStyle = g; x.fillRect(w * fx, horizon - 220 * k, 14 * k, 220 * k); }
    // copas de árboles a los costados
    // copas de árboles colgando en las esquinas de arriba, con lianas
    for (const side of [0, 1]) {
      for (let i = 0; i < 70; i++) {
        const u = r(), tx = side ? w - u * w * 0.3 : u * w * 0.3, ty = (1 - u) * (1 - u) * h * 0.32 + r() * 40 * k, rr2 = (14 + r() * 26) * k;
        x.fillStyle = `rgb(${10 + Math.floor(r() * 25)},${38 + Math.floor(r() * 50)},${16 + Math.floor(r() * 22)})`; x.beginPath(); x.ellipse(tx, ty, rr2 * 1.3, rr2, r() * 3, 0, 7); x.fill();
      }
      x.strokeStyle = '#1f4a1c'; x.lineWidth = 2 * k;
      for (let i = 0; i < 9; i++) { const vx = side ? w - r() * w * 0.26 : r() * w * 0.26, vl = (60 + r() * 160) * k; x.beginPath(); x.moveTo(vx, 0); x.quadraticCurveTo(vx + 14 * k, vl * 0.5, vx - 4 * k, vl); x.stroke(); }
    }
    blocks(th.near, horizon + 60 * k, 20, 70, 50, 120, 37 + stage, 0.3);
  } else if (sk === 'pyramids') {
    for (const [px, ph, col] of [[0.85, 340, th.far], [0.62, 220, shade(th.far, -0.1)], [0.2, 180, shade(th.far, -0.05)]] as [number, number, string][]) {
      const bx = w * px, b = horizon + 10 * k; x.fillStyle = col; x.beginPath(); x.moveTo(bx - ph * 1.2 * k, b); x.lineTo(bx, b - ph * k); x.lineTo(bx + ph * 1.2 * k, b); x.fill();
      x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.moveTo(bx, b - ph * k); x.lineTo(bx + ph * 1.2 * k, b); x.lineTo(bx + ph * 0.2 * k, b); x.fill();
      x.strokeStyle = th.lights[0]; x.globalAlpha = 0.6; x.lineWidth = 2 * k; x.beginPath(); x.moveTo(bx, b - ph * k); x.lineTo(bx, b - ph * k - 60 * k); x.stroke(); x.globalAlpha = 1;
    }
    peaks(th.near, horizon + 40 * k, 20, 60, 41, undefined, true);
    x.fillStyle = th.near; for (const px of [0.1, 0.4, 0.55, 0.75, 0.93]) { const bx = w * px, b = horizon + 30 * k; x.fillRect(bx - 2 * k, b - 90 * k, 4 * k, 90 * k); for (let j = 0; j < 6; j++) { x.beginPath(); x.ellipse(bx + Math.cos(j) * 22 * k, b - 90 * k + Math.sin(j) * 6 * k, 26 * k, 7 * k, Math.cos(j) * 0.6, 0, 7); x.fill(); } }
  } else if (sk === 'space') {
    // la estación con forma de anillo y domos en el horizonte
    const sx = w * 0.68, sy = horizon - 300 * k; x.strokeStyle = shade(th.far, 0.4); x.lineWidth = 14 * k; x.beginPath(); x.ellipse(sx, sy, 150 * k, 40 * k, 0.08, 0, 7); x.stroke();
    x.fillStyle = shade(th.far, 0.3); x.fillRect(sx - 12 * k, sy - 90 * k, 24 * k, 180 * k);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillStyle = th.lights[i % 2]; x.fillRect(sx + Math.cos(a) * 150 * k, sy + Math.sin(a) * 40 * k, 6 * k, 3 * k); }
    blocks(th.far, horizon + 20 * k, 40, 140, 50, 120, 43, 1.5, 0.3);
    for (const px of [0.1, 0.45, 0.85]) { const dx = w * px, b = horizon + 30 * k; x.fillStyle = 'rgba(60,140,255,.35)'; x.beginPath(); x.arc(dx, b, 70 * k, Math.PI, 0); x.fill(); x.strokeStyle = 'rgba(120,200,255,.6)'; x.lineWidth = 1.5 * k; x.stroke(); }
    blocks(th.near, horizon + 60 * k, 20, 80, 60, 140, 47, 1);
  } else if (sk === 'colony') {
    blocks(th.far, horizon + 20 * k, 100, 320, 30, 80, 53, 1.5, 0.4); smoke(3, 'rgba(20,6,12,.35)');
    x.fillStyle = shade(th.far, -0.2); x.fillRect(w * 0.55 - 30 * k, horizon - 360 * k, 60 * k, 380 * k); x.beginPath(); x.ellipse(w * 0.55, horizon - 330 * k, 110 * k, 26 * k, 0, 0, 7); x.fill();
    for (const [sx, sy] of [[0.25, 380], [0.75, 340]]) { x.fillStyle = th.near; x.beginPath(); x.moveTo(w * sx - 40 * k, horizon - sy * k); x.lineTo(w * sx + 40 * k, horizon - sy * k - 6 * k); x.lineTo(w * sx + 20 * k, horizon - sy * k + 8 * k); x.closePath(); x.fill(); x.fillStyle = th.lights[0]; x.fillRect(w * sx + 36 * k, horizon - sy * k - 5 * k, 10 * k, 2 * k); }
    blocks(th.near, horizon + 50 * k, 40, 160, 40, 100, 59, 2);
  } else if (sk === 'arctic') {
    peaks(shade(th.far, 0.15), horizon - 10 * k, 160, 320, 61 + stage, '#f4f8ff');
    peaks(th.far, horizon + 30 * k, 60, 150, 67 + stage, '#e8f0ff');
    x.fillStyle = 'rgba(200,230,255,.35)'; for (let i = 0; i < 6; i++) { const ix = r() * w; x.fillRect(ix, horizon - (60 + r() * 60) * k, (60 + r() * 120) * k, 140 * k); }
    const g = x.createLinearGradient(0, horizon + 30 * k, 0, h); g.addColorStop(0, 'rgba(170,210,240,.6)'); g.addColorStop(1, 'rgba(60,100,150,.2)'); x.fillStyle = g; x.fillRect(0, horizon + 30 * k, w, h);
  } else if (sk === 'canyon') {
    peaks(shade(th.far, 0.12), horizon - 20 * k, 120, 260, 71, undefined, true);
    peaks(th.far, horizon + 20 * k, 70, 170, 73, undefined, true);
    peaks(th.near, horizon + 60 * k, 20, 60, 79, undefined, true);
  } else if (sk === 'toxic') {
    blocks(th.far, horizon + 20 * k, 120, 300, 26, 60, 83, 1.5, 0.9);
    const tx = w * 0.55; x.fillStyle = shade(th.far, -0.2); x.beginPath(); x.moveTo(tx - 50 * k, horizon + 20 * k); x.lineTo(tx - 20 * k, horizon - 380 * k); x.lineTo(tx, horizon - 470 * k); x.lineTo(tx + 20 * k, horizon - 380 * k); x.lineTo(tx + 50 * k, horizon + 20 * k); x.fill();
    const g = x.createLinearGradient(tx - 6 * k, 0, tx + 6 * k, 0); g.addColorStop(0, 'rgba(80,255,140,0)'); g.addColorStop(0.5, 'rgba(120,255,160,.6)'); g.addColorStop(1, 'rgba(80,255,140,0)'); x.fillStyle = g; x.fillRect(tx - 6 * k, horizon - 470 * k, 12 * k, 470 * k);
    blocks(th.near, horizon + 50 * k, 50, 180, 24, 60, 89, 1.5, 0.8);
  } else if (sk === 'hangar') {
    // adentro del hangar: paredes oscuras, una ventana grande con naves afuera y vigas con luces en el techo
    x.fillStyle = '#081326'; x.fillRect(0, 0, w, h);
    const wx0 = w * 0.25, wx1 = w * 0.75, wy0 = horizon - 360 * k, wy1 = horizon - 20 * k;
    const g = x.createLinearGradient(0, wy0, 0, wy1); g.addColorStop(0, '#0b1d3a'); g.addColorStop(1, '#1d3b66'); x.fillStyle = g; x.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    x.fillStyle = '#0a1426'; x.beginPath(); x.ellipse(w * 0.58, wy0 + 120 * k, 130 * k, 22 * k, 0, 0, 7); x.fill(); x.fillRect(w * 0.52, wy0 + 96 * k, 70 * k, 20 * k);
    x.fillStyle = 'rgba(255,190,90,.8)'; for (let i = 0; i < 8; i++) x.fillRect(w * 0.5 + i * 14 * k, wy0 + 120 * k, 4 * k, 2 * k);
    x.fillStyle = '#0d1a30'; x.fillRect(wx0, wy1 - 70 * k, wx1 - wx0, 70 * k); x.fillRect(wx0 + 60 * k, wy1 - 130 * k, 30 * k, 60 * k);
    x.strokeStyle = '#13233d'; x.lineWidth = 10 * k; x.strokeRect(wx0, wy0, wx1 - wx0, wy1 - wy0); x.lineWidth = 6 * k;
    for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(wx0 + (wx1 - wx0) * i / 4, wy0); x.lineTo(wx0 + (wx1 - wx0) * i / 4, wy1); x.stroke(); }
    x.beginPath(); x.moveTo(wx0, (wy0 + wy1) / 2); x.lineTo(wx1, (wy0 + wy1) / 2); x.stroke();
    x.fillStyle = '#060d1a'; x.fillRect(0, 0, w, 60 * k); for (let i = 0; i < 9; i++) { x.fillStyle = th.lights[i % 2]; x.fillRect(w * (0.05 + i * 0.11), 50 * k, 70 * k, 5 * k); }
    for (const bx of [0.18, 0.82]) { x.fillStyle = '#5a1a2a'; x.beginPath(); x.moveTo(w * bx - 26 * k, 60 * k); x.lineTo(w * bx + 26 * k, 60 * k); x.lineTo(w * bx + 26 * k, 210 * k); x.lineTo(w * bx, 180 * k); x.lineTo(w * bx - 26 * k, 210 * k); x.fill(); }
  } else if (sk === 'sea') {
    const sea = x.createLinearGradient(0, horizon, 0, h); sea.addColorStop(0, '#0c2340'); sea.addColorStop(1, '#030a16'); x.fillStyle = sea; x.fillRect(0, horizon, w, h - horizon);
    if (bd) { x.fillStyle = 'rgba(200,220,255,.35)'; for (let i = 0; i < 14; i++) x.fillRect(w * bd.x - (20 + i * 3) * k + (r() - 0.5) * 20 * k, horizon + i * 12 * k, (40 + i * 6) * k, 2 * k); }
    peaks(th.far, horizon + 6 * k, 60, 200, 97);
    // la calavera de piedra a la derecha y el faro a la izquierda
    const cx = w * 0.88, cy = horizon - 120 * k; x.fillStyle = th.near; x.beginPath(); x.arc(cx, cy, 90 * k, 0, 7); x.fill(); x.fillRect(cx - 60 * k, cy, 120 * k, 130 * k);
    x.fillStyle = 'rgba(255,150,40,.85)'; x.beginPath(); x.arc(cx - 32 * k, cy - 4 * k, 16 * k, 0, 7); x.arc(cx + 32 * k, cy - 4 * k, 16 * k, 0, 7); x.fill();
    x.fillStyle = th.near; x.fillRect(w * 0.08, horizon - 240 * k, 26 * k, 250 * k); x.fillRect(w * 0.08 - 14 * k, horizon - 262 * k, 54 * k, 24 * k); x.fillStyle = th.lights[0]; x.fillRect(w * 0.08 + 4 * k, horizon - 256 * k, 18 * k, 12 * k);
  }
  const fog = x.createLinearGradient(0, horizon - 60 * k, 0, h);
  fog.addColorStop(0, th.fog[0]); fog.addColorStop(1, th.fog[1]); x.fillStyle = fog; x.fillRect(0, 0, w, h);
  return c;
}
// Los fondos pintados de los escenarios nuevos (corrección 9, imágenes del usuario en assets/land-machines/fondos).
// Mientras no cargan, se ve el fondo dibujado con código.
const PHOTO_URLS = import.meta.glob('./assets/land-machines/fondos/fondo-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const photos = new Map<number, HTMLImageElement>();
export function stagePhotoUrl(stage: number): string | undefined { return PHOTO_URLS[`./assets/land-machines/fondos/fondo-${String(stage).padStart(2, '0')}.webp`]; }
export function preloadStagePhoto(stage: number) {
  const url = stagePhotoUrl(stage);
  if (!url || photos.has(stage) || typeof Image === 'undefined') return;
  const img = new Image(); img.decoding = 'async'; img.src = url; photos.set(stage, img);
}
function stagePhoto(stage: number): HTMLImageElement | null {
  preloadStagePhoto(stage);
  const img = photos.get(stage);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// La imagen cubre la pantalla: su piso (a 78% de la altura) va en la línea del horizonte, se corre un poco con la cámara
// de costado y, si abajo sobra lugar, se pinta oscuro. Un poco oscurecida para que se vean bien los bloques.
export const PHOTO_FLOOR = 0.78;
function drawPhoto(x: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, horizon: number, cam: Cam) {
  const iw = img.naturalWidth, ih = img.naturalHeight, aspect = iw / ih;
  const H = Math.max((w / aspect) * 1.08, horizon / PHOTO_FLOOR), W = H * aspect;
  const X = (w - W) * Math.max(0, Math.min(1, cam.x / WORLD_W)), Y = horizon - H * PHOTO_FLOOR;
  x.drawImage(img, X, Y, W, H);
  if (Y + H < h) { x.fillStyle = '#05070c'; x.fillRect(0, Y + H - 1, w, h - (Y + H) + 1); }
  const dim = x.createLinearGradient(0, 0, 0, h); dim.addColorStop(0, 'rgba(0,0,0,.08)'); dim.addColorStop(1, 'rgba(0,0,0,.32)');
  x.fillStyle = dim; x.fillRect(0, 0, w, h);
}

// Clima de cada escenario (en la pantalla, delante del fondo): lluvia, nieve, ceniza, esporas, brasas y relámpagos.
function drawWeather(x: CanvasRenderingContext2D, th: StageTheme, t: number, w: number, h: number, front: boolean) {
  const kind = th.weather;
  if (!front && th.lightning) {
    const per = 7.3, n = Math.floor(t / per), ph = t - n * per;
    if (ph < 0.35) {
      const a = (0.35 - ph) * 1.4; x.fillStyle = `rgba(200,220,255,${a * 0.35})`; x.fillRect(0, 0, w, h);
      const rr = rng(n + 5); let lx = w * (0.15 + rr() * 0.7), ly = 0; x.strokeStyle = `rgba(230,240,255,${Math.min(1, a * 1.6)})`; x.lineWidth = 2.5; x.beginPath(); x.moveTo(lx, ly);
      while (ly < h * 0.55) { lx += (rr() - 0.5) * 50; ly += 20 + rr() * 30; x.lineTo(lx, ly); }
      x.stroke();
    }
  }
  x.save();
  if (kind === 'rain' && front) {
    x.strokeStyle = 'rgba(180,210,255,.35)'; x.lineWidth = 1.2; x.beginPath();
    for (let q = 0; q < 140; q++) { const sp = 900 + (q % 7) * 60, px = ((q * 137.7 + t * 120) % (w + 100)) - 50, py = ((q * 71.3 + t * sp) % (h + 40)) - 20; x.moveTo(px, py); x.lineTo(px - 6, py + 18); }
    x.stroke();
  } else if (kind === 'snow' && front) {
    x.fillStyle = 'rgba(255,255,255,.85)';
    for (let q = 0; q < 120; q++) { const px = ((q * 97.1 + Math.sin(t * 0.8 + q) * 30 + t * 18) % (w + 40)) - 20, py = ((q * 53.7 + t * (40 + (q % 5) * 14)) % (h + 20)) - 10, s = 1.2 + (q % 3); x.fillRect(px, py, s, s); }
  } else if (kind === 'ash' && !front) {
    x.fillStyle = 'rgba(230,200,170,.35)';
    for (let q = 0; q < 60; q++) { const px = ((q * 113.3 + t * (20 + (q % 4) * 8)) % (w + 40)) - 20, py = ((q * 61.9 + t * (12 + (q % 3) * 6)) % (h + 20)) - 10; x.fillRect(px, py, 2, 2); }
  } else if (kind === 'spores' && !front) {
    x.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 40; q++) { const ph = (t * (0.04 + (q % 6) * 0.01) + q * 0.173) % 1, px = ((q * 89.3) % w) + Math.sin(t * 0.7 + q) * 30, py = h - ph * h * 1.1; x.fillStyle = `rgba(140,255,150,${0.55 * (1 - ph)})`; x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill(); }
  } else if (kind === 'embers' && !front) {
    x.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 40; q++) { const ph = (t * (0.05 + (q % 7) * 0.012) + q * 0.137) % 1, ex = ((q * 97.3) % w) + Math.sin(t + q) * 20, ey = h - ph * h * 1.1; x.fillStyle = `rgba(255,${120 + (q % 5) * 20},40,${0.5 * (1 - ph)})`; x.fillRect(ex, ey, 2, 2); }
  } else if (kind === 'stars' && !front) {
    for (let q = 0; q < 30; q++) { const a = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.5 + (q % 5) * 0.3) + q)); x.fillStyle = `rgba(200,230,255,${a * 0.8})`; x.fillRect((q * 211.7) % w, (q * 97.3) % (h * 0.5), 2, 2); }
  }
  x.restore();
}

// ------------------------------------------------------------- Cámara
// cam: el punto del mundo en el centro de la pantalla y el zoom (k: píxeles por unidad del mundo).
export interface Cam { x: number; y: number; k: number }
export const baseZoom = (w: number, h: number) => Math.max(0.45, Math.min(1.3, Math.min(w / 1300, h / 660)));
// El zoom posible (corrección 15): no se puede alejar más que la cámara de arranque (no se ve todo el escenario);
// desde ahí solo acercar, hasta 3,8 píxeles por unidad (bien cerca de las máquinas).
export const MAX_K = 3.8;
export const clampK = (k: number, w: number, h: number) => Math.max(baseZoom(w, h), Math.min(MAX_K, k));
export function clampCam(c: Cam, w: number, h: number): Cam {
  const k = clampK(c.k, w, h), hw = w / 2 / k, hh = h / 2 / k;
  const x = WORLD_W > hw * 2 ? Math.max(hw, Math.min(WORLD_W - hw, c.x)) : WORLD_W / 2;
  const top = -280, y = WORLD_H - top > hh * 2 ? Math.max(top + hh, Math.min(WORLD_H - hh + 20, c.y)) : (WORLD_H + top) / 2;
  return { x, y, k };
}
export const screenToWorld = (c: Cam, w: number, h: number, sx: number, sy: number): [number, number] => [(sx - w / 2) / c.k + c.x, (sy - h / 2) / c.k + c.y];

// ------------------------------------------------------------- Fuego, láseres y anclas
function flame(x: CanvasRenderingContext2D, cx: number, by: number, wd: number, ht: number, t: number, seed: number) {
  const tongues = 3;
  for (let k = 0; k < tongues; k++) {
    const ph = t * (7 + k) + seed * 1.7 + k * 2.1, ox = (k - 1) * wd * 0.28 + Math.sin(ph) * 3, hh = ht * (0.7 + 0.3 * Math.sin(ph * 1.3));
    const gr = x.createLinearGradient(0, by, 0, by - hh);
    gr.addColorStop(0, 'rgba(255,240,170,.95)'); gr.addColorStop(0.35, 'rgba(255,150,30,.9)'); gr.addColorStop(0.8, 'rgba(220,40,10,.5)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
    x.fillStyle = gr; x.beginPath();
    x.moveTo(cx + ox - wd * 0.3, by);
    x.quadraticCurveTo(cx + ox - wd * 0.35, by - hh * 0.5, cx + ox + Math.sin(ph * 2) * 5, by - hh);
    x.quadraticCurveTo(cx + ox + wd * 0.35, by - hh * 0.5, cx + ox + wd * 0.3, by);
    x.closePath(); x.fill();
  }
}
function drawFires(x: CanvasRenderingContext2D, w: World, t: number) {
  x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < w.burn.length; i++) {
    if (w.burn[i] <= 0) continue;
    const cx = (i % COLS) * B + B / 2, cy = ((i / COLS) | 0) * B;
    const glow = x.createRadialGradient(cx, cy + B / 2, 4, cx, cy + B / 2, B * 2); glow.addColorStop(0, 'rgba(255,120,30,.45)'); glow.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = glow; x.fillRect(cx - B * 2, cy - B * 1.5, B * 4, B * 4);
    flame(x, cx, cy + B * 0.85, B * 1.15, B * 1.8, t, w.seed[i]); // (corrección 6: llamas más grandes)
  }
  for (const p of w.patches) {
    const a = Math.min(1, (p.life - p.t) / 1.2, p.t * 4);
    x.globalAlpha = a;
    for (let k = -2; k <= 2; k++) flame(x, p.x + k * 12, p.y + 2, 22, 34 + 12 * Math.sin(t * 5 + k + p.x) - Math.abs(k) * 6, t, p.x + k);
    x.globalAlpha = 1;
  }
  x.restore();
  // humo de lo que se quema
  x.save();
  for (let i = 0; i < w.burn.length; i++) {
    if (w.burn[i] <= 0) continue;
    const cx = (i % COLS) * B + B / 2, cy = ((i / COLS) | 0) * B;
    for (let k = 0; k < 3; k++) { const ph = (t * 0.45 + k / 3 + (w.seed[i] % 10) / 10) % 1, r = 10 + ph * 34; x.fillStyle = `rgba(30,24,22,${0.32 * (1 - ph)})`; x.beginPath(); x.arc(cx + Math.sin(ph * 6 + i) * 10 + ph * 18, cy - ph * 140, r, 0, 7); x.fill(); }
  }
  x.restore();
}
function drawTraps(x: CanvasRenderingContext2D, w: World, t: number) {
  for (const l of w.lasers) {
    const st = laserState(l, t), cx = (l.cell % COLS) * B + B / 2, cy = ((l.cell / COLS) | 0) * B + B / 2;
    const r = laserBeam(w, l);
    const blink = st === 1 ? (Math.sin(t * 30) > 0 ? 1 : 0.3) : st === 2 ? 1 : 0.25;
    x.save(); x.globalCompositeOperation = 'lighter';
    const lens = x.createRadialGradient(cx, cy, 1, cx, cy, 22); lens.addColorStop(0, `rgba(255,80,100,${blink})`); lens.addColorStop(1, 'rgba(255,0,40,0)');
    x.fillStyle = lens; x.beginPath(); x.arc(cx, cy, 22, 0, 7); x.fill();
    if (st === 1) { x.setLineDash([6, 8]); x.strokeStyle = `rgba(255,60,80,${0.35 + 0.3 * blink})`; x.lineWidth = 2; x.beginPath(); x.moveTo(r.x0, r.y0); x.lineTo(r.x1, r.y1); x.stroke(); x.setLineDash([]); }
    if (st === 2) {
      const fl = 0.8 + 0.2 * Math.sin(t * 60);
      for (const [wd, col] of [[16, 'rgba(255,0,40,.25)'], [8, 'rgba(255,40,70,.6)'], [3, 'rgba(255,230,235,.95)']] as [number, string][]) { x.strokeStyle = col; x.lineWidth = wd * fl; x.lineCap = 'round'; x.beginPath(); x.moveTo(r.x0, r.y0); x.lineTo(r.x1, r.y1); x.stroke(); }
      const hit = x.createRadialGradient(r.x1, r.y1, 1, r.x1, r.y1, 18); hit.addColorStop(0, 'rgba(255,220,220,.9)'); hit.addColorStop(1, 'rgba(255,0,40,0)'); x.fillStyle = hit; x.beginPath(); x.arc(r.x1, r.y1, 18, 0, 7); x.fill();
    }
    x.restore();
  }
  // generadores antigravedad: brillo celeste abajo
  x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < w.mat.length; i++) {
    if (w.mat[i] !== M.Anchor) continue;
    const cx = (i % COLS) * B + B / 2, cy = ((i / COLS) | 0) * B + B;
    const pulse = 0.6 + 0.4 * Math.sin(t * 4 + i);
    const gr = x.createLinearGradient(0, cy, 0, cy + 70); gr.addColorStop(0, `rgba(56,189,248,${0.45 * pulse})`); gr.addColorStop(1, 'rgba(56,189,248,0)');
    x.fillStyle = gr; x.beginPath(); x.moveTo(cx - 14, cy); x.lineTo(cx + 14, cy); x.lineTo(cx + 34, cy + 70); x.lineTo(cx - 34, cy + 70); x.closePath(); x.fill();
    for (let k = 0; k < 4; k++) { const ph = (t * 0.8 + k / 4) % 1; x.fillStyle = `rgba(165,243,252,${1 - ph})`; x.fillRect(cx - 20 + ((k * 13 + i) % 40), cy + 60 - ph * 60, 2, 2); }
    const core = x.createRadialGradient(cx, cy - B / 2, 2, cx, cy - B / 2, 24); core.addColorStop(0, `rgba(186,230,253,${pulse})`); core.addColorStop(1, 'rgba(56,189,248,0)'); x.fillStyle = core; x.beginPath(); x.arc(cx, cy - B / 2, 24, 0, 7); x.fill();
  }
  x.restore();
}
function drawFalling(x: CanvasRenderingContext2D, f: Falling, w: World) {
  // gira alrededor de su centro (lo que se vuelca o sale volando)
  // (o sobre el borde donde se vuelca, corrección 14)
  let mx = 0, my = 0; for (const c of f.cells) { mx = Math.max(mx, c.dx + 1); my = Math.max(my, c.dy + 1); }
  const cx = f.piv ? f.piv.px : f.x + (mx * B) / 2, cy = f.piv ? f.piv.py : f.y + (my * B) / 2;
  x.save(); x.translate(cx, cy); x.rotate(f.piv ? f.piv.ang * f.piv.dir : f.rot); x.translate(-cx, -cy);
  for (const c of f.cells) {
    const has = (dx: number, dy: number) => f.cells.some(o => o.dx === dx && o.dy === dy);
    drawCell(x, c.mat, f.x + c.dx * B, f.y + c.dy * B, (c.dx * 7 + c.dy * 3 + f.id) & 255, c.hp / MATS[c.mat].hp, !has(c.dx, c.dy - 1), !has(c.dx + 1, c.dy), c.burn);
  }
  x.restore();
  void w;
}
function drawFragments(x: CanvasRenderingContext2D, w: World) {
  for (const f of w.fragments) {
    const a = Math.min(1, f.life / 0.8);
    x.save(); x.translate(f.x, f.y); x.rotate(f.r); x.globalAlpha = a;
    x.fillStyle = f.mat === M.Crate ? '#9a6531' : f.mat === M.Barrel ? '#b91c1c' : f.mat === M.Dirt ? '#5e4129' : MATS[f.mat].color;
    x.beginPath(); for (let k = 0; k < f.pts.length; k += 2) (k ? x.lineTo : x.moveTo).call(x, f.pts[k], f.pts[k + 1]); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1; x.stroke();
    if (f.hot > 0) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,120,30,${f.hot * 0.6})`; x.fill(); }
    x.restore();
  }
}

// ------------------------------------------------------------- Máquinas
function drawFlameJet(x: CanvasRenderingContext2D, px: number, py: number, ang: number, len: number, wd: number, aura: string, t: number) {
  const col = auraColor(aura), fire = aura === 'fire' || aura === 'none';
  x.save(); x.translate(px, py); x.rotate(ang); x.globalCompositeOperation = 'lighter';
  const l = len * (0.85 + 0.15 * Math.sin(t * 50 + px));
  const gr = x.createLinearGradient(0, 0, l, 0);
  if (fire) { gr.addColorStop(0, 'rgba(255,255,220,.95)'); gr.addColorStop(0.25, 'rgba(255,190,60,.9)'); gr.addColorStop(0.6, 'rgba(255,80,20,.6)'); gr.addColorStop(1, 'rgba(160,20,0,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
  x.fillStyle = gr; x.beginPath(); x.moveTo(0, -wd / 2); x.quadraticCurveTo(l * 0.6, -wd * 0.6, l, 0); x.quadraticCurveTo(l * 0.6, wd * 0.6, 0, wd / 2); x.closePath(); x.fill();
  const halo = x.createRadialGradient(0, 0, 1, 0, 0, wd * 1.6); halo.addColorStop(0, fire ? 'rgba(255,200,120,.6)' : col); halo.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = fire ? 1 : 0.55; x.fillStyle = halo; x.beginPath(); x.arc(0, 0, wd * 1.6, 0, 7); x.fill();
  x.restore();
}
function drawLauncher(x: CanvasRenderingContext2D, m: Machine) {
  // al BlueTank le falta de dónde salen las granadas: un lanzagranadas chico arriba de la torreta
  const [sx, sy] = secPoint(m);
  x.save(); x.translate(sx, sy + 3); x.scale(m.face * 0.55, 0.55);
  x.fillStyle = '#1e3a8a'; x.strokeStyle = '#0b1640'; x.lineWidth = 1.5;
  x.beginPath(); x.roundRect(-12, -6, 22, 10, 2); x.fill(); x.stroke();
  x.save(); x.rotate(-0.6); x.fillStyle = '#334155'; x.fillRect(2, -4, 14, 6); x.fillStyle = '#4ade80'; x.fillRect(14, -3, 2.5, 4); x.restore();
  x.fillStyle = '#f5c518'; x.fillRect(-10, 0, 8, 2);
  x.restore();
}
export function drawMachine(x: CanvasRenderingContext2D, m: Machine, t: number, ghost = false) {
  const d = m.def, v = poseOf(m), src = d.img[v], im = machineImage(src);
  if (!im || m.dead) return;
  const [w, h, fx] = d.size[v];
  let bob = 0;
  if (d.mobility === 'hover') bob = Math.sin(t * 3 + m.i) * 2;
  else if (m.ground && m.moving && d.mobility !== 'wheels') bob = -Math.abs(Math.sin(m.walkT / 14)) * 2;
  else if (m.ground && m.moving) bob = Math.sin(t * 40) * 0.7;
  const sz = d.scale / 0.17, kickX = -m.face * m.kick * 4, tilt = -m.kick * 0.05; // sz: las llamas, del tamaño de la máquina
  // propulsores de abajo (detrás de la máquina)
  if (d.mobility !== 'wheels') {
    const on = m.thrusting, hover = d.mobility === 'hover';
    if (on || hover) for (const tp of d.thrusters) { const [px, py] = worldPoint(m, 0, tp); drawFlameJet(x, px + kickX, py + bob - 1, Math.PI / 2, (on ? 34 : hover ? 14 : 0) * sz, (on ? 13 : 10) * sz, d.aura === 'none' ? 'fire' : d.aura, t); }
    if (d.back && (Math.abs(m.vx) > 40 || m.thrusting)) { const [px, py] = worldPoint(m, 0, d.back); drawFlameJet(x, px + kickX, py + bob, m.face > 0 ? Math.PI : 0, Math.min(30, 12 + Math.abs(m.vx) / 8) * sz, 11 * sz, d.aura === 'none' ? 'fire' : d.aura, t); }
  }
  x.save();
  x.translate(m.x + kickX, m.y + bob - 3);
  x.rotate(tilt * m.face);
  x.scale(m.face * d.scale, d.scale);
  x.translate(-fx, -h);
  if (ghost) x.globalAlpha = 0.4;
  x.drawImage(im, 0, 0, w, h);
  if (m.hitT > 0) { x.globalAlpha = Math.min(1, m.hitT / 0.25) * 0.62; x.drawImage(redOf(src, im), 0, 0, w, h); }
  x.restore();
  if (d.launcher) drawLauncher(x, m);
  if (m.burning > 0) { x.save(); x.globalCompositeOperation = 'lighter'; const b = boxOf(m); for (let k = 0; k < 3; k++) flame(x, b.x0 + (b.x1 - b.x0) * (0.25 + k * 0.25), b.y1 - 3, 14, 22, t, k + m.i * 3); x.restore(); }
}
export const TEAM_COLORS = ['#3b82f6', '#ef4444'] as const;
// Arriba de cada máquina: su vida en el color de su equipo; arriba de la que juega, una flecha dorada.
function drawLabel(x: CanvasRenderingContext2D, g: Game, m: Machine, t: number) {
  if (m.dead) return;
  const b = boxOf(m), cx = (b.x0 + b.x1) / 2, top = b.y0 - 10, act = g.active === m.i && (g.phase === 'turn' || g.phase === 'shot');
  const text = `${Math.ceil(m.hp)}%`;
  x.save(); x.font = '800 11px "Land Orbitron", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const tw = x.measureText(text).width + 10;
  x.fillStyle = 'rgba(5,10,20,.8)'; x.strokeStyle = TEAM_COLORS[m.team]; x.lineWidth = 1.5;
  x.beginPath(); x.roundRect(cx - tw / 2, top - 8, tw, 15, 4); x.fill(); x.stroke();
  x.fillStyle = m.hp < 25 ? '#fca5a5' : '#fff'; x.fillText(text, cx, top);
  if (act) {
    const y = top - 18 - Math.abs(Math.sin(t * 5)) * 6;
    x.fillStyle = '#f5d68a'; x.strokeStyle = '#3b2a08'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx - 9, y - 9); x.lineTo(cx + 9, y - 9); x.lineTo(cx, y + 3); x.closePath(); x.fill(); x.stroke();
  }
  x.restore();
}
// La mira (solo para las personas): por dónde va a ir el disparo según el arma elegida.
export function drawAimGuide(x: CanvasRenderingContext2D, g: Game, m: Machine) {
  if (m.dead) return;
  const w = weaponOf(m), [ox, oy] = originOf(m, w), [dx, dy] = aimDir(m), pts: number[] = [];
  let end: [number, number] | null = null;
  if (BALLISTIC.includes(w.kind) || w.kind === 'airstrike') {
    // con la fuerza que da el mouse: la curva completa, hasta donde cae (corrección 4)
    const gs = w.kind === 'bouncer' ? 2 : 1, v = w.speed * m.power;
    let px = ox, py = oy, vy = dy * v;
    const vx = dx * v;
    for (let s = 0; s < 240; s++) {
      vy += (G * gs) / 60; px += vx / 60; py += vy / 60;
      if (px < 0 || px > WORLD_W || py > WORLD_H) break;
      const cx = Math.floor(px / B), cy = Math.floor(py / B);
      if (cy >= 0 && cx >= 0 && cx < COLS && cy < ROWS && MATS[g.world.mat[idx(cx, cy)]].solid) break;
      pts.push(px, py);
    }
    if (w.kind === 'airstrike') end = landingPoint(g, ox, oy, vx, dy * v);
  } else if (STRAIGHT.includes(w.kind) || w.kind === 'mini' || w.kind === 'homing') {
    const len = w.kind === 'homing' || w.kind === 'mini' ? 110 : 340;
    pts.push(ox, oy, ox + dx * len, oy + dy * len);
  } else if (w.kind === 'drop') {
    pts.push(ox, oy + 6, ox, oy + 260);
  }
  x.save();
  x.lineCap = 'round'; x.setLineDash([6, 8]); x.lineDashOffset = -g.t * 40;
  for (const [wd, col] of [[4.5, 'rgba(0,0,0,.4)'], [2.2, 'rgba(255,255,255,.88)']] as [number, string][]) {
    x.strokeStyle = col; x.lineWidth = wd; x.beginPath();
    for (let k = 0; k < pts.length; k += 2) (k ? x.lineTo : x.moveTo).call(x, pts[k], pts[k + 1]);
    x.stroke();
  }
  x.setLineDash([]);
  if (w.kind === 'quake') { x.strokeStyle = 'rgba(245,214,138,.75)'; x.lineWidth = 2; x.setLineDash([5, 6]); x.beginPath(); x.arc(centerOfBox(m)[0], m.y, w.radius, Math.PI, 0); x.stroke(); x.setLineDash([]); }
  if (end) { x.strokeStyle = w.glow; x.lineWidth = 2; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(end[0], end[1]); x.lineTo(end[0], end[1] - 600); x.stroke(); x.beginPath(); x.arc(end[0], end[1] - 4, 9, 0, 7); x.stroke(); x.globalAlpha = 1; }
  if (pts.length > 2 && !end) { const ex = pts[pts.length - 2], ey = pts[pts.length - 1]; x.strokeStyle = 'rgba(245,214,138,.95)'; x.lineWidth = 2; x.beginPath(); x.arc(ex, ey, 6, 0, 7); x.stroke(); }
  x.restore();
}
const centerOfBox = (m: Machine): [number, number] => { const b = boxOf(m); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };

// ------------------------------------------------------------- Proyectiles, rayos, explosiones y partículas
function glowDot(x: CanvasRenderingContext2D, px: number, py: number, r: number, inner: string, outer: string) {
  const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
}
function drawMissileBody(x: CanvasRenderingContext2D, p: Proj, t: number) {
  const ang = Math.atan2(p.vy, p.vx), [c, glow] = styleColors(p.style), s = p.size;
  // estela de luz
  if (p.trail.length > 4) {
    x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (let k = 2; k < p.trail.length; k += 2) { x.strokeStyle = glow; x.globalAlpha = (k / p.trail.length) * 0.35; x.lineWidth = s * (k / p.trail.length) * 1.2; x.beginPath(); x.moveTo(p.trail[k - 2], p.trail[k - 1]); x.lineTo(p.trail[k], p.trail[k + 1]); x.stroke(); }
    x.restore();
  }
  const aura = p.style === 'cyan-aura' || p.style === 'red-aura' || p.style === 'cyan-violet' || p.style === 'green-aura' || p.style === 'fire' || p.style === 'gold' || p.style === 'green-volt' || p.style === 'violet';
  x.save(); x.globalCompositeOperation = 'lighter';
  if (aura) glowDot(x, p.x, p.y, s * 4.2 * (0.9 + 0.1 * Math.sin(t * 30)), p.style === 'cyan-violet' ? 'rgba(220,180,255,.9)' : 'rgba(255,255,255,.7)', glow);
  // llama del motor
  drawFlameJet(x, p.x - Math.cos(ang) * s * 1.6, p.y - Math.sin(ang) * s * 1.6, ang + Math.PI, s * 3.4, s * 1.3, p.style === 'cyan-aura' ? 'cyan' : 'fire', t);
  x.restore();
  x.save(); x.translate(p.x, p.y); x.rotate(ang);
  const body = p.style === 'metal' || p.style === 'green-aura' ? '#cfd6dc' : p.style === 'gold' ? '#facc15' : p.style === 'red' || p.style === 'red-aura' ? '#d61f1f' : p.style === 'violet' ? '#a855f7' : p.style === 'cyan-violet' ? '#67e8f9' : c;
  x.fillStyle = body; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1;
  x.beginPath(); x.moveTo(s * 2.2, 0); x.quadraticCurveTo(s * 1.4, -s * 0.75, 0, -s * 0.62); x.lineTo(-s * 1.6, -s * 0.62); x.lineTo(-s * 1.6, s * 0.62); x.lineTo(0, s * 0.62); x.quadraticCurveTo(s * 1.4, s * 0.75, s * 2.2, 0); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(-s * 1.2, -s * 0.5, s * 2, s * 0.25);
  x.fillStyle = p.style === 'metal' ? '#d61f1f' : '#222'; x.beginPath(); x.moveTo(-s * 1.6, -s * 0.62); x.lineTo(-s * 2.2, -s * 1.2); x.lineTo(-s * 1.1, -s * 0.62); x.fill(); x.beginPath(); x.moveTo(-s * 1.6, s * 0.62); x.lineTo(-s * 2.2, s * 1.2); x.lineTo(-s * 1.1, s * 0.62); x.fill();
  x.restore();
}
function drawProj(x: CanvasRenderingContext2D, p: Proj, t: number) {
  if (p.t < 0) return;
  if (p.kind === 'missile' || p.kind === 'mini') { drawMissileBody(x, p, t); return; }
  if (p.kind === 'bomb' || p.kind === 'drill') {
    const ang = Math.atan2(p.vy, p.vx), s2 = p.size;
    x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, p.x, p.y, s2 * 3, 'rgba(255,255,255,.6)', p.glow); x.restore();
    x.save(); x.translate(p.x, p.y); x.rotate(ang);
    if (p.kind === 'bomb') {
      x.fillStyle = '#1f2937'; x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.ellipse(0, 0, s2 * 1.5, s2, 0, 0, 7); x.fill(); x.stroke();
      x.fillStyle = p.glow; x.fillRect(-s2 * 2.2, -s2 * 0.9, s2 * 0.8, s2 * 1.8); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(-s2 * 0.6, -s2 * 0.6, s2 * 1.2, s2 * 0.3);
    } else {
      x.fillStyle = '#cbd5e1'; x.beginPath(); x.moveTo(s2 * 2.6, 0); x.lineTo(0, -s2); x.lineTo(-s2 * 1.6, -s2); x.lineTo(-s2 * 1.6, s2); x.lineTo(0, s2); x.closePath(); x.fill();
      x.strokeStyle = '#475569'; x.lineWidth = 1; for (let k = 0; k < 4; k++) { const ox2 = s2 * 2.4 - k * s2 * 0.7 - ((t * 40) % (s2 * 0.7)); x.beginPath(); x.moveTo(ox2, -s2 * (0.2 + k * 0.22)); x.lineTo(ox2 - s2 * 0.4, s2 * (0.2 + k * 0.22)); x.stroke(); }
      x.fillStyle = p.glow; x.fillRect(-s2 * 1.9, -s2 * 0.7, s2 * 0.4, s2 * 1.4);
    }
    x.restore();
    return;
  }
  x.save(); x.globalCompositeOperation = 'lighter';
  if (p.kind === 'bolt') {
    const len = 0.022;
    x.strokeStyle = p.glow; x.lineCap = 'round'; x.lineWidth = p.size * 2.4; x.globalAlpha = 0.45; x.beginPath(); x.moveTo(p.x - p.vx * len, p.y - p.vy * len); x.lineTo(p.x, p.y); x.stroke();
    x.strokeStyle = p.color; x.lineWidth = p.size; x.globalAlpha = 1; x.beginPath(); x.moveTo(p.x - p.vx * len * 0.7, p.y - p.vy * len * 0.7); x.lineTo(p.x, p.y); x.stroke();
  } else if (p.kind === 'bullet' || p.kind === 'shard' || p.kind === 'homing') {
    if (p.trail.length > 2) { x.strokeStyle = p.glow; x.lineCap = 'round'; for (let k = 2; k < p.trail.length; k += 2) { x.globalAlpha = (k / p.trail.length) * 0.6; x.lineWidth = p.size * (k / p.trail.length) * 1.6; x.beginPath(); x.moveTo(p.trail[k - 2], p.trail[k - 1]); x.lineTo(p.trail[k], p.trail[k + 1]); x.stroke(); } x.globalAlpha = 1; }
    glowDot(x, p.x, p.y, p.size * (p.kind === 'homing' ? 4 : 3), p.color, p.glow);
    if (p.kind === 'homing') { x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, p.size * 0.6, 0, 7); x.fill(); }
  } else if (p.kind === 'fireball') {
    glowDot(x, p.x, p.y, p.size * 3.2, 'rgba(255,230,160,.9)', p.glow);
    for (let k = 0; k < 6; k++) { const a = t * 9 + k, rr = p.size * (0.6 + 0.3 * Math.sin(a * 2)); glowDot(x, p.x + Math.cos(a) * p.size * 0.5 - p.vx * 0.012 * k, p.y + Math.sin(a) * p.size * 0.5 - p.vy * 0.012 * k, rr * 1.4, 'rgba(255,200,80,.8)', 'rgba(255,60,0,.6)'); }
    x.fillStyle = '#fff6d6'; x.beginPath(); x.arc(p.x, p.y, p.size * 0.5, 0, 7); x.fill();
  } else if (p.kind === 'bouncer') {
    const pulse = 0.8 + 0.2 * Math.sin(t * 40);
    if (p.trail.length > 2) { x.strokeStyle = p.glow; x.lineCap = 'round'; for (let k = 2; k < p.trail.length; k += 2) { x.globalAlpha = (k / p.trail.length) * 0.5; x.lineWidth = p.size * 1.2 * (k / p.trail.length); x.beginPath(); x.moveTo(p.trail[k - 2], p.trail[k - 1]); x.lineTo(p.trail[k], p.trail[k + 1]); x.stroke(); } x.globalAlpha = 1; }
    glowDot(x, p.x, p.y, p.size * 3 * pulse, 'rgba(255,200,200,.95)', p.glow);
    x.fillStyle = '#ffe4e4'; x.beginPath(); x.arc(p.x, p.y, p.size * 0.55, 0, 7); x.fill();
  }
  x.restore();
  if (p.kind === 'grenade') {
    x.save(); x.translate(p.x, p.y); x.rotate(p.x / 9);
    x.fillStyle = p.color; x.strokeStyle = '#0a0a0a'; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, p.size, 0, 7); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(-2, -2, p.size * 0.45, 0, 7); x.fill();
    x.fillStyle = '#222'; x.fillRect(-p.size, -1.5, p.size * 2, 3);
    x.restore();
    const blink = Math.sin(t * (p.fuse < 1.5 ? 40 : 14)) > 0;
    if (blink) { x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, p.x, p.y - p.size, 9, '#fff', p.glow); x.restore(); }
    if (p.fuse <= 5) { x.save(); x.font = '900 13px system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = p.fuse < 1.5 ? '#ff4d4d' : '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; const n = String(Math.ceil(p.fuse)); x.strokeText(n, p.x, p.y - p.size - 8); x.fillText(n, p.x, p.y - p.size - 8); x.restore(); }
  }
}
function lightning(x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, jag: number, segs: number) {
  x.beginPath(); x.moveTo(x0, y0);
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let k = 1; k < segs; k++) { const f = k / segs, o = (Math.random() - 0.5) * jag; x.lineTo(x0 + dx * f + nx * o, y0 + dy * f + ny * o); }
  x.lineTo(x1, y1); x.stroke();
}
function drawBeams(x: CanvasRenderingContext2D, g: Game, t: number) {
  for (const b of g.beams) {
    const a = Math.min(1, b.t * 8, (b.dur - b.t) * 6);
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.lineCap = 'round'; x.lineJoin = 'round';
    if (b.volt) {
      for (const [wd, col, jag] of [[12, 'rgba(168,85,247,.35)', 26], [5, b.glow, 18], [2, b.color, 14]] as [number, string, number][]) { x.strokeStyle = col; x.lineWidth = wd; lightning(x, b.x0, b.y0, b.x1, b.y1, jag, Math.max(6, Math.round(Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 28))); }
      x.strokeStyle = 'rgba(216,180,254,.6)'; x.lineWidth = 1.5; lightning(x, b.x0, b.y0, b.x1, b.y1, 40, 9);
    } else {
      const fl = 0.85 + 0.15 * Math.sin(t * 70);
      for (const [wd, col] of [[22, 'rgba(56,189,248,.22)'], [11, b.glow], [4, b.color]] as [number, string][]) { x.strokeStyle = col; x.lineWidth = wd * fl; x.beginPath(); x.moveTo(b.x0, b.y0); x.lineTo(b.x1, b.y1); x.stroke(); }
    }
    glowDot(x, b.x1, b.y1, 26, 'rgba(255,255,255,.9)', b.glow);
    glowDot(x, b.x0, b.y0, 14, 'rgba(255,255,255,.9)', b.glow);
    x.restore();
  }
}
function drawBooms(x: CanvasRenderingContext2D, g: Game) {
  x.save(); x.globalCompositeOperation = 'lighter';
  for (const b of g.booms) {
    const f = b.t / b.life, r = b.r * (0.35 + f * 0.9), a = 1 - f;
    if (b.kind === 'marker') { x.globalAlpha = Math.min(1, (b.life - b.t) * 2) * (0.5 + 0.5 * Math.sin(b.t * 30)); const gr2 = x.createLinearGradient(b.x - 10, 0, b.x + 10, 0); gr2.addColorStop(0, 'rgba(0,0,0,0)'); gr2.addColorStop(0.5, b.color); gr2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr2; x.fillRect(b.x - 10, -300, 20, WORLD_H + 300); continue; }
    if (b.kind === 'quake') { x.globalAlpha = a; for (let k = 0; k < 3; k++) { x.strokeStyle = b.color; x.lineWidth = 6 * a; x.beginPath(); x.ellipse(b.x, b.y, b.r * (0.2 + f * 1.1) * (1 - k * 0.2), b.r * 0.18 * (1 - k * 0.2), 0, Math.PI, 0); x.stroke(); } continue; }
    if (b.kind === 'wave') { // la onda expansiva: anillo que se abre rápido y se desvanece
      const e = 1 - (1 - f) * (1 - f), rr = b.r * (0.15 + e * 0.85);
      x.globalAlpha = (1 - f) * 0.85; x.strokeStyle = 'rgba(255,240,215,1)'; x.lineWidth = 3 + 14 * (1 - f); x.beginPath(); x.arc(b.x, b.y, rr, 0, 7); x.stroke();
      x.globalAlpha = (1 - f) * 0.35; x.lineWidth = 26 * (1 - f) + 4; x.strokeStyle = 'rgba(255,170,90,1)'; x.beginPath(); x.arc(b.x, b.y, rr * 0.92, 0, 7); x.stroke();
      x.globalAlpha = 1; continue;
    }
    if (b.kind === 'shock') { x.strokeStyle = b.color; x.globalAlpha = a; x.lineWidth = 8 * a + 2; x.beginPath(); x.arc(b.x, b.y, b.r * (0.3 + f * 1.9), 0, 7); x.stroke(); x.globalAlpha = 1; }
    const core = b.kind === 'volt-yellow' ? 'rgba(255,250,200,' : b.kind === 'volt-green' || b.kind === 'shock' ? 'rgba(220,255,210,' : b.kind === 'energy' ? 'rgba(255,210,210,' : 'rgba(255,240,190,';
    const gr = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    gr.addColorStop(0, core + a + ')'); gr.addColorStop(0.3, b.color); gr.addColorStop(0.7, b.kind === 'fire' || b.kind === 'big' ? 'rgba(200,40,10,.5)' : 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = a; x.fillStyle = gr; x.beginPath(); x.arc(b.x, b.y, r, 0, 7); x.fill();
    if (f < 0.4) { x.strokeStyle = `rgba(255,255,255,${0.5 - f})`; x.lineWidth = 3; x.beginPath(); x.arc(b.x, b.y, b.r * (0.4 + f * 2), 0, 7); x.stroke(); }
    if (b.kind === 'volt-yellow' || b.kind === 'volt-green') { x.strokeStyle = b.kind === 'volt-yellow' ? '#fff48a' : '#a3ff8f'; x.lineWidth = 2; for (let k = 0; k < 4; k++) { const an = Math.random() * 7, l = b.r * (0.8 + Math.random()); lightning(x, b.x, b.y, b.x + Math.cos(an) * l, b.y + Math.sin(an) * l, 18, 5); } }
  }
  x.restore();
}
function drawParts(x: CanvasRenderingContext2D, g: Game) {
  for (const p of g.parts) {
    const f = p.t / p.life, a = 1 - f;
    if (p.kind === 'smoke' || p.kind === 'dust') {
      x.fillStyle = p.color; x.globalAlpha = a * 0.55; x.beginPath(); x.arc(p.x, p.y, p.size * (0.6 + f * 1.4), 0, 7); x.fill();
    }
  }
  x.globalAlpha = 1;
  x.save(); x.globalCompositeOperation = 'lighter';
  for (const p of g.parts) {
    const f = p.t / p.life, a = 1 - f;
    if (p.kind === 'spark' || p.kind === 'ember') { x.strokeStyle = p.color; x.globalAlpha = a; x.lineWidth = p.size; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); x.stroke(); }
    else if (p.kind === 'flame') { x.globalAlpha = a * 0.9; glowDot(x, p.x, p.y, p.size * (1.2 - f * 0.6), 'rgba(255,240,180,.9)', p.color); }
    else if (p.kind === 'bolt' && p.x2 !== undefined) { x.globalAlpha = a; x.strokeStyle = p.color; x.lineWidth = p.size; lightning(x, p.x, p.y, p.x2, p.y2!, 12, 5); }
  }
  x.restore();
}
function drawPieces(x: CanvasRenderingContext2D, g: Game) {
  for (const pc of g.pieces) {
    const m = g.ms[pc.machine], d: MachineDef = m.def, v = 1, im = machineImage(d.img[v]);
    if (!im) continue;
    const [w, h, fx] = d.size[v];
    x.save(); x.translate(pc.x, pc.y); x.rotate(pc.rot); x.scale(m.face * d.scale, d.scale); x.translate(-fx, -h);
    x.beginPath(); pc.poly.forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.clip();
    x.drawImage(im, 0, 0, w, h);
    x.fillStyle = `rgba(20,10,5,${Math.min(0.6, pc.t * 0.25)})`; x.fillRect(0, 0, w, h);
    x.restore();
  }
}

// ------------------------------------------------------------- Todo junto
export function drawGame(x: CanvasRenderingContext2D, g: Game, w: number, h: number, dpr: number, cam: Cam, guide: boolean) {
  if (w < 4 || h < 4) return;
  const t = g.t, k = cam.k;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  // fondo: se mueve un poco con la cámara (paralaje)
  const horizon = h / 2 + (27 * B - cam.y) * k * 0.35;
  const th = STAGES[g.world.stage] ?? STAGES[0], photo = stagePhoto(g.world.stage);
  if (photo) drawPhoto(x, photo, w, h, horizon, cam);
  else x.drawImage(backdrop(Math.ceil(w), Math.ceil(h * 1.6), h * 0.8, Math.max(0.6, k), g.world.stage), 0, Math.min(0, Math.max(h - h * 1.6, horizon - h * 0.8)), w, h * 1.6);
  drawWeather(x, th, t, w, h, false);
  const sx = (Math.random() - 0.5) * g.shake, sy = (Math.random() - 0.5) * g.shake;
  x.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - cam.x * k + sx), dpr * (h / 2 - cam.y * k + sy));
  const vx0 = cam.x - w / 2 / k, vx1 = cam.x + w / 2 / k, vy0 = cam.y - h / 2 / k, vy1 = cam.y + h / 2 / k;
  const res = dpr * k > 1.3 ? 2 : dpr * k > 0.8 ? 1.25 : 0.9;
  drawScene(x, g.world, res, vx0, vy0, vx1, vy1);
  for (const f of g.world.falling) drawFalling(x, f, g.world);
  drawTraps(x, g.world, t);
  drawFires(x, g.world, t);
  drawFragments(x, g.world);
  for (const m of g.ms) drawMachine(x, m, t);
  const act = activeMachine(g);
  if (guide && act && g.phase === 'turn') drawAimGuide(x, g, act);
  for (const p of g.projs) drawProj(x, p, t);
  drawBeams(x, g, t);
  drawPieces(x, g);
  drawParts(x, g);
  drawBooms(x, g);
  for (const m of g.ms) drawLabel(x, g, m, t);
  x.setTransform(dpr, 0, 0, dpr, 0, 0); drawWeather(x, th, t, w, h, true);
  if (g.flash > 0) { x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = `rgba(255,240,210,${g.flash * 0.6})`; x.fillRect(0, 0, w, h); }
}
export { WORLD_W, WORLD_H };
