// Otros Mundos 1: La Mansión Embrujada — las amenazas y el director de terror. Las amenazas no aparecen todo el tiempo: un
// "director" mide la tensión y decide cuándo toca un ruido detrás de una puerta, una aparición que se esfuma,
// un evento raro (un cuadro que mira, una silla que se movió, una puerta que se cierra sola) o, cada tanto, un
// demonio que patrulla, sospecha, busca, persigue y se retira. Nunca aparecen encima del jugador ni en su
// escondite, ni a la vista.
import { DOOR, FLOOR, findPath, lineOfSight, type Floor } from './mansionWorld';
import { isLit, lightFrac } from './mansionLight';
import { curFloor, darkStill, doorAt, hurtPlayer, lightRadius, note, playerLit, say, setDoor, type Game } from './mansion';
import { DEMON_LORE } from './mansionStory';
import type { FloorId } from './mansionData';

export type ThreatKind = 'presencia' | 'alto' | 'reptante' | 'cornudo' | 'imitador' | 'sinrostro' | 'estatua' | 'consumido' | 'espectro' | 'velado' | 'gargola' | 'ojo' | 'fantasma';
export type ThreatState = 'patrol' | 'suspicious' | 'search' | 'chase' | 'retreat' | 'frozen';
export interface Threat {
  id: number; kind: ThreatKind; floor: FloorId; x: number; y: number; hx: number; hy: number; state: ThreatState; stateT: number; t: number; life: number;
  path: [number, number][]; pathT: number; target: [number, number]; lastSeen: [number, number] | null; seenT: number; stun: number; face: number;
  ghostly: boolean; scripted?: boolean; sawHide?: boolean; gone?: boolean; hp?: number; max?: number; hurt: number; shot: number; voiceT: number; vx: number; vy: number; alpha: number;
 safe?: number; age?: number; darkT?: number; leaving?: number; bye?: boolean; pickT?: number }
export interface Apparition { floor: FloorId; x: number; y: number; look: string; t: number; fade: number; dir: number }
export interface EnvFx { kind: 'eyes' | 'mirror' | 'curtain' | 'shadow' | 'clock'; floor: FloorId; x: number; y: number; t: number; dur: number; vx?: number; furn?: number }
export interface Director { tension: number; nextT: number; envT: number; lastEnv: string; envCount: Record<string, number>; appT: number; ghostT: number; hunt: boolean; consumidoT: number; spawned: number; pending?: { kind: ThreatKind; at: number; pos: [number, number] | null } | null; presT?: number; lastKind?: ThreatKind; busy?: boolean }
// Cuánto dura un fantasma de la cacería (segundos): un minuto y desaparece.
export const FANTASMA_TIME = 60;
// Segundos quieto y a oscuras para que se vayan antes.
export const LEAVE_DARK = 5;
export const newDirector = (): Director => ({ tension: 0, nextT: 35, envT: 25, lastEnv: '', envCount: {}, appT: 18, ghostT: 150, hunt: false, consumidoT: 0, spawned: 0 });

// Cómo es cada amenaza: velocidad patrullando y persiguiendo, cuánto ve con tu luz prendida y apagada,
// cuánto oye, si atraviesa paredes y cuánto lastima.
export const STATS: Record<ThreatKind, { name: string; walk: number; run: number; sight: number; dark: number; hear: number; ghostly: boolean; dmg: number; life: number }> = {
  presencia: { name: 'La Presencia', walk: 1.1, run: 1.4, sight: 7, dark: 3, hear: 1, ghostly: true, dmg: 0, life: 70 },
  alto: { name: 'El Verdugo', walk: 1.1, run: 2.6, sight: 10, dark: 3, hear: 0.8, ghostly: false, dmg: 34, life: 95 },
  reptante: { name: 'El Sabueso', walk: 1.5, run: 3.9, sight: 0, dark: 0, hear: 1.7, ghostly: false, dmg: 25, life: 85 },
  cornudo: { name: 'El Destructor', walk: 1.4, run: 3.3, sight: 8, dark: 3, hear: 1, ghostly: false, dmg: 30, life: 90 },
  imitador: { name: 'El Brujo', walk: 1.2, run: 3, sight: 7, dark: 2.5, hear: 1, ghostly: false, dmg: 25, life: 100 },
  sinrostro: { name: 'Sin Rostro', walk: 1.1, run: 2.2, sight: 6, dark: 3.5, hear: 1, ghostly: true, dmg: 20, life: 80 },
  estatua: { name: 'La Estatua', walk: 0, run: 3.1, sight: 9, dark: 9, hear: 0, ghostly: false, dmg: 40, life: Infinity },
  consumido: { name: 'El Consumido', walk: 1.6, run: 3.1, sight: 9, dark: 9, hear: 1.2, ghostly: false, dmg: 30, life: 60 },
  espectro: { name: 'La Alada', walk: 0.9, run: 2, sight: 6, dark: 3, hear: 0.8, ghostly: true, dmg: 15, life: 70 },
  gargola: { name: 'La Gárgola', walk: 1.3, run: 3.5, sight: 9, dark: 3, hear: 1, ghostly: false, dmg: 22, life: 75 },
  fantasma: { name: 'Un fantasma', walk: 1.5, run: 2.7, sight: 8, dark: 3, hear: 1, ghostly: true, dmg: 14, life: 999 },
  ojo: { name: 'El Ojo', walk: 0.7, run: 1.6, sight: 12, dark: 5, hear: 0.6, ghostly: true, dmg: 18, life: 80 },
  velado: { name: 'El Velado', walk: 1.3, run: 1.6, sight: 40, dark: 40, hear: 1, ghostly: false, dmg: 16, life: Infinity },
};
// Qué amenazas viven en cada piso (y desde qué capítulo: 0 = I).
const BY_FLOOR: Record<FloorId, [ThreatKind, number][]> = {
  p1: [['sinrostro', 1], ['alto', 2], ['imitador', 3]],
  pb: [['cornudo', 2], ['reptante', 2], ['imitador', 3], ['espectro', 3], ['gargola', 4]],
  p2: [['alto', 2], ['reptante', 3], ['sinrostro', 2], ['gargola', 2]],
  sot: [['reptante', 2], ['cornudo', 2], ['sinrostro', 2], ['ojo', 3]],
  cat: [['reptante', 2], ['espectro', 2], ['cornudo', 3], ['alto', 3], ['ojo', 2]],
  rit: [['sinrostro', 2]],
};
// Estatuas fijas: galerías, jardín y catacumbas.
const STATUES: [string, number, number][] = [['p1:F', 0.85, 0.75], ['p2:Q', 0.15, 0.7], ['pb:G', 0.1, 0.15], ['cat:c', 0.55, 0.9]];

function rand(a: number, b: number) { return a + Math.random() * (b - a); }
export function makeThreat(g: Game, kind: ThreatKind, floor: FloorId, x: number, y: number): Threat {
  const s = STATS[kind];
  return {
    id: g.nextId++, kind, floor, x, y, hx: x, hy: y, state: kind === 'estatua' ? 'frozen' : 'patrol', stateT: 0, t: kind === 'fantasma' ? 0 : Math.random() * 9, life: s.life,
    path: [], pathT: 0, target: [x, y], lastSeen: null, seenT: 0, stun: 0, face: 1, ghostly: s.ghostly, hurt: 0, shot: 3, voiceT: rand(6, 14), vx: 0, vy: 0, alpha: kind === 'estatua' ? 1 : 0,
  };
}
export function placeStatues(g: Game) {
  for (const [room, fx, fy] of STATUES) {
    const r = g.world.roomById[room], f = g.world.floors[r.floor];
    let x = Math.round(r.x0 + (r.x1 - r.x0) * fx), y = Math.round(r.y0 + (r.y1 - r.y0) * fy);
    for (let k = 0; k < 40 && f.tiles[y * f.w + x] !== FLOOR; k++) { x += k % 2 ? 1 : -1; y += k % 3 === 0 ? 1 : 0; }
    g.threats.push(makeThreat(g, 'estatua', r.floor, x + 0.5, y + 0.5));
  }
}

// Lugar para que aparezca algo: un casillero lejos (por camino), fuera de la vista y de tu cuarto.
function spawnSpot(g: Game, minD: number, maxD: number): [number, number] | null {
  const f = curFloor(g), p = g.p, here = f.room[Math.floor(p.y) * f.w + Math.floor(p.x)];
  const doors = f.doors.filter(d => !d.exit);
  const cands: [number, number][] = [];
  for (const d of doors) for (const [x, y] of d.tiles) cands.push([x, y]);
  for (let k = 0; k < 60; k++) { const x = Math.floor(rand(1, f.w - 1)), y = Math.floor(rand(1, f.h - 1)); if (f.tiles[y * f.w + x] === FLOOR) cands.push([x, y]); }
  cands.sort(() => Math.random() - 0.5);
  for (const [x, y] of cands) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < minD || d > maxD) continue;
    if (f.room[y * f.w + x] === here) continue;
    if (lineOfSight(f, p.x, p.y, x + 0.5, y + 0.5)) continue;
    // Al lado de la puerta, del lado de adentro de un cuarto.
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const xx = x + dx, yy = y + dy; if (f.tiles[yy * f.w + xx] === FLOOR && f.room[yy * f.w + xx] !== here) return [xx + 0.5, yy + 0.5]; }
  }
  return null;
}
export const PRIMER_AVISO = 'Si apagás la luz y te quedás quieto, no te verá';
export function spawnThreat(g: Game, kind: ThreatKind, at: [number, number] | null, scripted = false) {
  const pos = at ?? spawnSpot(g, kind === 'presencia' ? 9 : 12, kind === 'presencia' ? 20 : 30);
  if (!pos) return null;
  const t = makeThreat(g, kind, g.floor, pos[0], pos[1]);
  t.scripted = scripted;
  if (kind === 'velado') { t.hp = 30; t.max = 30; t.state = 'chase'; }
  if (kind === 'presencia') { t.state = 'suspicious'; t.target = [g.p.x, g.p.y]; }
  g.threats.push(t);
  g.dir.spawned++;
  // La primera vez que aparece un fantasma (o un demonio), la regla para sobrevivir.
  if (kind !== 'presencia' && kind !== 'estatua' && kind !== 'velado' && !g.flags.has('aviso_primer_fantasma')) {
    g.flags.add('aviso_primer_fantasma');
    say(g, PRIMER_AVISO, 7);
  }
  // Antes: una puerta que se abre sola cerca de donde aparece.
  g.events.push({ type: 'sfx', name: kind === 'reptante' ? 'scrape' : 'doorcreak', x: pos[0], y: pos[1] });
  return t;
}

const doorsOk = (g: Game, f: Floor) => (x: number, y: number) => { const d = doorAt(g, f, x, y); return !!d && (!d.lock || g.flags.has(`abierta_${d.idx}`)); };
function goTo(g: Game, t: Threat, tx: number, ty: number) {
  const f = g.world.floors[t.floor];
  t.target = [tx, ty];
  if (t.ghostly) { t.path = []; return; }
  t.path = findPath(f, Math.floor(t.x), Math.floor(t.y), Math.floor(tx), Math.floor(ty), doorsOk(g, f), 6000) ?? [];
}
// Camina por el camino (o derecho si atraviesa paredes). Las puertas cerradas sin llave las abre.
function walk(g: Game, t: Threat, speed: number, dt: number) {
  const f = g.world.floors[t.floor];
  let tx: number, ty: number;
  if (t.ghostly || !t.path.length) { [tx, ty] = t.target; }
  else {
    const [px, py] = t.path[0]; tx = px + 0.5; ty = py + 0.5;
    if (Math.hypot(tx - t.x, ty - t.y) < 0.25) { t.path.shift(); }
    if (f.tiles[py * f.w + px] === DOOR) { const d = doorAt(g, f, px, py); if (d && !d.open) { setDoor(g, d, true); g.events.push({ type: 'sfx', name: 'doorcreak', x: px, y: py }); } }
  }
  const dx = tx - t.x, dy = ty - t.y, d = Math.hypot(dx, dy);
  if (d < 0.05) { t.vx = t.vy = 0; return true; }
  const s = Math.min(d, speed * dt);
  t.vx = dx / d * speed; t.vy = dy / d * speed;
  if (Math.abs(dx) > 0.15 && Math.abs(dx) > Math.abs(dy) * 0.35) t.face = dx > 0 ? 1 : -1; // sin dar vuelta por movimientos mínimos
  if (t.ghostly) { t.x += dx / d * s; t.y += dy / d * s; }
  else {
    const nx = t.x + dx / d * s, ny = t.y + dy / d * s;
    if (f.tiles[Math.floor(ny) * f.w + Math.floor(nx)] === FLOOR) { t.x = nx; t.y = ny; } else { t.x += dx / d * s * 0.5; t.y += dy / d * s * 0.5; t.pathT = 0; }
  }
  return !t.ghostly && !t.path.length && d < 0.4;
}

// ¿Te ve? Luz, distancia, paredes y escondites.
function sees(g: Game, t: Threat) {
  const p = g.p;
  if (p.hidden || g.phase !== 'play' || t.floor !== g.floor) return false;
  const s = STATS[t.kind], d = Math.hypot(p.x - t.x, p.y - t.y);
  // Los fantasmas cazan por el movimiento: si caminás te encuentran (aunque haya paredes); si apagás la luz y te
  // quedás quieto no te ven ni de cerca. Escondido, tampoco.
  if (!p.moving && !playerLit(g)) return false; // luz apagada y quieto: nadie te ve (ni fantasmas ni demonios)
  if (t.ghostly) {
    if (p.moving && d < (p.running ? 13 : 10)) return true;
  }
  let range = playerLit(g) ? s.sight : s.dark;
  if (t.kind === 'consumido') range = isLit(g.light) && lightFrac(g.light) > 0.15 ? 2 : 9;
  if (d > range) return false;
  if (t.ghostly && d < 4) return true;
  return lineOfSight(g.world.floors[t.floor], t.x, t.y - 0.3, p.x, p.y - 0.3);
}

export function updateThreats(g: Game, dt: number) {
  const p = g.p, f = curFloor(g);
  for (const t of g.threats) {
    if (t.gone) continue;
    t.t += dt; t.stateT += dt; t.hurt = Math.max(0, t.hurt - dt); t.pickT = Math.max(0, (t.pickT ?? 0) - dt);
    if (t.kind !== 'estatua') { t.alpha = Math.min(1, t.alpha + dt * 1.5); t.life -= dt; }
    if (t.floor !== g.floor) { if (t.kind !== 'estatua') t.gone = true; continue; }
    const s = STATS[t.kind], d = Math.hypot(p.x - t.x, p.y - t.y);
    if (t.stun > 0) { t.stun -= dt; if (t.kind === 'estatua') continue; }
    // ── La estatua: solo se mueve si no la estás mirando con luz.
    if (t.kind === 'estatua') {
      if (g.chapter < 2 || p.hidden) { t.state = 'frozen'; continue; }
      const watched = isLit(g.light) && d < lightRadius(g) + 0.6 && facingTo(g, t.x, t.y) && lineOfSight(f, p.x, p.y, t.x, t.y);
      if (watched || d > 11 || t.stun > 0) { t.state = 'frozen'; t.vx = t.vy = 0; continue; }
      if (t.state === 'frozen') { t.state = 'chase'; g.events.push({ type: 'sfx', name: 'stone', x: t.x, y: t.y }); }
      t.pathT -= dt; if (t.pathT <= 0) { goTo(g, t, p.x, p.y); t.pathT = 0.4; }
      walk(g, t, s.run, dt);
      if (d < 0.8 && p.inv <= 0) { hurtPlayer(g, s.dmg, (p.x - t.x) / (d || 1), (p.y - t.y) / (d || 1)); t.stun = 25; say(g, 'La estatua... se movió.', 2.5); }
      continue;
    }
    if (t.kind === 'velado') { if (t.state !== 'frozen') boss(g, t, dt, d); continue; }
    // ── Sin Rostro se come la luz si está cerca.
    if (t.kind === 'sinrostro' && d < 5 && g.light.type && g.light.on) { g.light.left = Math.max(0, g.light.left - dt * 2.5); if (Math.random() < dt * 0.8) g.light.gutter = 0.25; }
    // ── El Imitador llama con voces de otros.
    if (t.kind === 'imitador') { t.voiceT -= dt; if (t.voiceT <= 0 && d < 16 && t.state !== 'chase') { t.voiceT = rand(9, 16); g.events.push({ type: 'sfx', name: 'mimic', x: t.x, y: t.y }); if (d > 6) say(g, ['¿Hay alguien ahí? Soy Inés...', 'Señor... por aquí, señor...', 'Demian... vení...', '¡Ayuda! ¡Estoy atrapada!'][Math.floor(Math.random() * 4)], 3); } }
    // ── Oír ruidos.
    for (const n of g.noise) {
      if (n.floor !== t.floor || s.hear <= 0) continue;
      const dn = Math.hypot(n.x - t.x, n.y - t.y), los = t.ghostly || lineOfSight(f, t.x, t.y, n.x, n.y);
      if (dn < n.r * s.hear * (los ? 1 : 0.6) && (t.state === 'patrol' || t.state === 'search' || t.state === 'suspicious')) { t.state = 'suspicious'; t.stateT = 0; goTo(g, t, n.x, n.y); if (t.kind === 'reptante' && dn < 4) { t.state = 'chase'; t.stateT = 0; } }
    }
    // ── Ver.
    const seen = sees(g, t);
    if (seen) { t.lastSeen = [p.x, p.y]; t.seenT = 0; if (t.state !== 'chase' && t.state !== 'retreat') { t.state = 'chase'; t.stateT = 0; if (!t.scripted) g.events.push({ type: 'spotted' }); if (!g.flags.has(`visto_${t.kind}`) && DEMON_LORE[t.kind]) { g.flags.add(`visto_${t.kind}`); if (g.msg?.text !== PRIMER_AVISO) say(g, DEMON_LORE[t.kind], 6); note(g, DEMON_LORE[t.kind]); } } } else t.seenT += dt;
    if (t.life <= 0 && t.state !== 'chase' && t.state !== 'retreat') { t.state = 'retreat'; t.stateT = 0; t.path = []; }
    // ── Estados.
    switch (t.state) {
      case 'patrol': {
        if (t.pickT <= 0 && !t.path.length && (t.ghostly ? Math.hypot(t.target[0] - t.x, t.target[1] - t.y) < 0.3 : true)) {
          t.pickT = 0.8; // no elegir un destino nuevo en cada cuadro (temblaba de un lado al otro)
          // Patrulla cerca de donde estás (el director lo mandó a buscarte).
          const ang = Math.random() * Math.PI * 2, r = rand(2, 9);
          let tx = p.x + Math.cos(ang) * r, ty = p.y + Math.sin(ang) * r;
          if (f.tiles[Math.floor(ty) * f.w + Math.floor(tx)] !== FLOOR) { tx = p.x; ty = p.y; }
          goTo(g, t, tx, ty);
        }
        walk(g, t, s.walk, dt);
        break;
      }
      case 'suspicious': {
        if (walk(g, t, s.walk * 1.4, dt) || t.stateT > 12 || (t.ghostly && Math.hypot(t.target[0] - t.x, t.target[1] - t.y) < 0.4)) { t.state = 'search'; t.stateT = 0; t.path = []; }
        break;
      }
      case 'search': {
        // Elige un lugar nuevo cuando llegó (o cada 2,5 s), nunca en cada cuadro: los fantasmas no usan camino
        // y antes cambiaban de destino todo el tiempo, temblando de derecha a izquierda.
        const there = t.ghostly ? Math.hypot(t.target[0] - t.x, t.target[1] - t.y) < 0.4 : !t.path.length;
        if (t.pickT <= 0 && (there || t.stateT % 2.5 < dt)) { t.pickT = 0.8; const [cx, cy] = t.lastSeen ?? t.target; const a = Math.random() * Math.PI * 2; const tx = cx + Math.cos(a) * 3, ty = cy + Math.sin(a) * 3; if (f.tiles[Math.floor(ty) * f.w + Math.floor(tx)] === FLOOR) goTo(g, t, tx, ty); }
        walk(g, t, s.walk, dt);
        if (t.stateT > 8) { t.state = t.scripted || t.life <= 0 ? 'retreat' : 'patrol'; t.stateT = 0; t.path = []; }
        break;
      }
      case 'chase': {
        if (p.hidden) {
          if (t.sawHide && p.hidden) { goTo(g, t, p.x, p.y + 0.6); if (walk(g, t, s.run, dt) || Math.hypot(p.x - t.x, p.y - t.y) < 1.2) { catchPlayer(g, t, true); } break; }
          t.state = 'search'; t.stateT = 0; t.path = [];
          if (t.kind === 'presencia') { t.state = 'search'; }
          break;
        }
        t.pathT -= dt;
        if (t.pathT <= 0) { const [tx, ty] = seen ? [p.x, p.y] : (t.lastSeen ?? [p.x, p.y]); goTo(g, t, tx, ty); t.pathT = 0.35; }
        walk(g, t, s.run, dt);
        if (t.seenT > (t.ghostly ? 1.2 : 3.5)) { t.state = 'search'; t.stateT = 0; }
        if (d < 0.8 && p.inv <= 0) catchPlayer(g, t, false);
        break;
      }
      case 'retreat': {
        if (!t.path.length && !t.ghostly) goTo(g, t, t.hx, t.hy);
        if (t.ghostly) t.target = [t.hx, t.hy];
        const arrived = walk(g, t, s.walk * 1.6, dt);
        if (arrived || t.stateT > 9 || (t.ghostly && Math.hypot(t.hx - t.x, t.hy - t.y) < 0.5)) t.gone = true;
        t.alpha = Math.max(0, 1 - Math.max(0, t.stateT - 6) / 3);
        break;
      }
      default: break;
    }
    // El fantasma de la cacería: te busca y te persigue un minuto, y después se desvanece.
    // Fantasmas y demonios rondan un minuto y se van. Y si te quedás quieto con la luz apagada unos segundos,
    // se cansan de buscarte y se van antes. (No la estatua, el Velado del final ni la Presencia del tutorial.)
    if (t.kind !== 'presencia') {
      t.age = (t.age ?? 0) + dt;
      t.darkT = darkStill(g) && t.floor === g.floor ? (t.darkT ?? 0) + dt : 0;
      if (!t.leaving && (t.age > FANTASMA_TIME || t.darkT > LEAVE_DARK)) t.leaving = 0.001;
      if (t.leaving) {
        if (t.state !== 'retreat') { t.state = 'retreat'; t.stateT = 0; t.path = []; }
        t.leaving += dt; t.stun = 9; t.vx = t.vy = 0; t.alpha = Math.max(0, 1 - t.leaving / 1.5);
        if (t.alpha <= 0) t.gone = true;
        continue;
      }
    }
    // La Presencia del principio: si te escondés, o apagás la luz y te quedás quieto unos segundos, pasa de largo y se va.
    if (t.kind === 'presencia') {
      const safe = p.hidden || (!playerLit(g) && !p.moving);
      t.safe = safe && d > 1.2 && t.t > 1.5 ? (t.safe ?? 0) + dt : 0;
      if (t.safe > 2.5 && !g.flags.has('escondido')) { g.flags.add('escondido'); t.state = 'retreat'; t.stateT = 0; say(g, 'La Presencia no te encontró: pasa de largo... y se va. Volvé con Ambrosio.', 5); g.events.push({ type: 'save' }); }
      if (t.stateT > 60 && t.state !== 'retreat') { t.state = 'suspicious'; t.stateT = 0; goTo(g, t, p.x, p.y); }
    }
  }
  // Si la Presencia del tutorial se va mientras estás escondido o quieto a oscuras, cuenta igual.
  for (const t of g.threats) if (t.gone && t.kind === 'presencia' && !g.flags.has('escondido') && (p.hidden || darkStill(g))) { g.flags.add('escondido'); say(g, 'La Presencia no te encontró: pasa de largo... y se va. Volvé con Ambrosio.', 5); g.events.push({ type: 'save' }); }
  // Cada vez que uno se va, un cartel lo dice.
  for (const t of g.threats) if (t.gone && !t.bye) { t.bye = true; farewell(g, t); }
  g.threats = g.threats.filter(t => !t.gone);
}
function facingTo(g: Game, x: number, y: number) {
  const f = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[g.p.face], dx = x - g.p.x, dy = y - g.p.y, d = Math.hypot(dx, dy) || 1;
  return (dx * f[0] + dy * f[1]) / d > 0.2;
}
function catchPlayer(g: Game, t: Threat, fromHide: boolean) {
  const p = g.p, s = STATS[t.kind];
  // A oscuras y quieto no te puede tocar: pasa de largo y te sigue buscando por ahí.
  if (darkStill(g)) { t.state = 'search'; t.stateT = 0; t.path = []; t.stun = 1.5; t.sawHide = false; return; }
  if (t.kind === 'presencia') {
    if (g.flags.has('escondido')) return;
    hurtPlayer(g, 12, (p.x - t.x) / (Math.hypot(p.x - t.x, p.y - t.y) || 1), (p.y - t.y) / (Math.hypot(p.x - t.x, p.y - t.y) || 1));
    p.inv = 3; g.flash = 0.4; g.shake = 0.5; say(g, '¡Te atacó! Escondete (con la tecla E junto a un armario, una cama o una cortina) o apagá la luz con la tecla F y quedate quieto.', 5);
    t.state = 'retreat'; t.stateT = 0;
    setTimeoutLike(g, t);
    return;
  }
  if (fromHide && p.hidden) { p.x = p.hideAt![0]; p.y = p.hideAt![1]; p.hidden = null; p.hideAt = null; say(g, '¡Te sacó del escondite!', 3); }
  hurtPlayer(g, s.dmg, (p.x - t.x) / (Math.hypot(p.x - t.x, p.y - t.y) || 1), (p.y - t.y) / (Math.hypot(p.x - t.x, p.y - t.y) || 1));
  // El fantasma de la cacería no se va al lastimarte: sigue buscándote hasta que se cumple su minuto.
  if (t.kind === 'fantasma') { t.state = 'search'; t.stateT = 0; t.lastSeen = [p.x, p.y]; t.path = []; t.sawHide = false; t.stun = 2; return; }
  t.state = 'retreat'; t.stateT = 0; t.path = []; t.sawHide = false;
  g.dir.tension = 0; g.dir.nextT = g.time + rand(40, 70);
}
// La Presencia vuelve a buscarte si no te escondiste.
function setTimeoutLike(g: Game, t: Threat) { t.life = 999; t.hx = t.x; t.hy = t.y; t.state = 'search'; t.stateT = 0; t.lastSeen = [g.p.x, g.p.y]; }

// El Velado (la pelea final de la redención): tira esferas oscuras y llama sombras.
function boss(g: Game, t: Threat, dt: number, d: number) {
  const p = g.p;
  t.shot -= dt;
  if (t.shot <= 0 && !p.hidden) {
    const half = (t.hp ?? 0) < (t.max ?? 1) / 2;
    t.shot = half ? 1.5 : 2.2;
    const base = Math.atan2(p.y - (t.y - 1.4), p.x - t.x);
    for (const off of half ? [-0.45, -0.2, 0, 0.2, 0.45] : [-0.25, 0, 0.25]) g.projs.push({ kind: 'orb', floor: t.floor, x: t.x, y: t.y - 1.4, vx: Math.cos(base + off) * 5, vy: Math.sin(base + off) * 5, t: 0, life: 3 });
    g.events.push({ type: 'sfx', name: 'orb', x: t.x, y: t.y });
  }
  t.pathT -= dt; if (t.pathT <= 0) { goTo(g, t, p.x, p.y); t.pathT = 0.5; }
  if (d > 2.2) walk(g, t, STATS.velado.walk * ((t.hp ?? 0) < (t.max ?? 1) / 2 ? 1.3 : 1), dt);
  if (d < 1.6 && p.inv <= 0 && !p.hidden) hurtPlayer(g, STATS.velado.dmg, (p.x - t.x) / (d || 1), (p.y - t.y) / (d || 1));
}

// ── El director de terror.
const ENV_KINDS = ['eyes', 'mirror', 'chair', 'doorslam', 'shadow', 'clock', 'curtain', 'piano', 'voices', 'gutter', 'whisper', 'knock', 'steps'] as const;
export function updateDirector(g: Game, dt: number) {
  const D = g.dir, p = g.p;
  const deep = g.floor === 'sot' || g.floor === 'cat' || g.floor === 'rit';
  const lit = isLit(g.light);
  D.tension += dt * (0.45 + g.chapter * 0.2 + (lit ? 0 : 0.6) + (deep ? 0.5 : 0) + (p.hidden ? -0.6 : 0));
  D.tension = Math.max(0, Math.min(100, D.tension));
  // Apariciones: fantasmas que miran desde el fondo de un pasillo y se esfuman.
  for (const a of g.apparitions) { a.t += dt; const dd = Math.hypot(a.x - p.x, a.y - p.y); if (dd < 4.5 || a.t > 7) a.fade = Math.min(1, a.fade + dt * 2); }
  g.apparitions = g.apparitions.filter(a => a.fade < 1 && a.floor === g.floor);
  for (const e of g.env) e.t += dt;
  g.env = g.env.filter(e => e.t < e.dur);
  if (g.phase !== 'play') return;
  // De a uno: nunca dos fantasmas o demonios a la vez. Antes de cada uno salta un aviso (lo que se siente, se oye o
  // se huele) y unos segundos después aparece y viene a buscarte. Entre uno y otro, un respiro.
  const active = g.threats.filter(t => !t.gone && t.kind !== 'estatua').length;
  if (active > 0) D.busy = true;
  else if (D.busy) { D.busy = false; D.nextT = Math.max(D.nextT, g.time + rand(45, 90)); }
  if (D.pending && g.time >= D.pending.at) {
    const pd = D.pending; D.pending = null;
    if (active === 0 && !g.flags.has('portal_cerrado')) {
      const t = spawnThreat(g, pd.kind, pd.pos && Math.hypot(pd.pos[0] - p.x, pd.pos[1] - p.y) > 5 ? pd.pos : spawnSpot(g, 6, 20));
      if (t) { t.state = 'search'; t.stateT = 0; t.lastSeen = [p.x, p.y]; t.path = []; D.lastKind = pd.kind; }
      else if (pd.kind === 'fantasma') D.ghostT = 3; // no hubo lugar: se reintenta enseguida
    }
  }
  // Tutorial: si la Presencia se fue (te alcanzó, te desmayaste, cambiaste de piso...) sin que te escondieras,
  // vuelve a buscarte, así la misión siempre se puede completar.
  if (g.flags.has('tutorial_on') && !g.flags.has('escondido') && !g.threats.some(t => !t.gone && t.kind === 'presencia')) {
    D.presT = (D.presT ?? 6) - dt;
    if (D.presT <= 0) {
      D.presT = 6;
      if (spawnThreat(g, 'presencia', null, true)) say(g, 'La Presencia vuelve a buscarte... Escondete con la tecla E o apagá la luz con la tecla F y quedate quieto.', 7);
    }
  } else D.presT = 6;
  D.ghostT -= dt;
  if (active === 0 && !D.pending && !g.flags.has('portal_cerrado') && g.chapter >= 1 && g.time >= D.nextT) {
    let kind: ThreatKind | null = null;
    if (g.chapter >= 2 && g.lowT > 14 && D.consumidoT < g.time) { kind = 'consumido'; D.consumidoT = g.time + 120; } // se te acaba la luz
    else if (D.ghostT <= 0) { kind = 'fantasma'; D.ghostT = rand(270, 330); } // la cacería de fantasmas, cada ~5 minutos
    else if (D.tension > 70) {
      const pool = BY_FLOOR[g.floor].filter(([, from]) => g.chapter >= from).map(([k]) => k as ThreatKind).filter(k => k !== D.lastKind);
      if (pool.length) kind = pool[Math.floor(Math.random() * pool.length)];
    }
    if (kind) { announce(g, kind); D.tension = 10; return; }
  }
  // Eventos raros del ambiente (no siempre los mismos).
  D.envT -= dt;
  if (D.envT <= 0 && !p.hidden) { D.envT = rand(28, 55); envEvent(g); }
  if (g.time < D.nextT || active > 0 || D.pending) return;
  const r = Math.random();
  if (D.tension > 35 || r < 0.3) { apparition(g); D.tension -= 12; D.nextT = g.time + rand(22, 45); return; }
  omen(g); D.tension -= 4; D.nextT = g.time + rand(16, 34);
}
// El cartel cuando se va: siempre, para saber que por ahora pasó el peligro.
const FAREWELLS: Partial<Record<ThreatKind, string[]>> = {
  fantasma: ['El frío se retira de golpe. El fantasma se deshace en el aire como humo de vela... por ahora.', 'Un último susurro, cada vez más lejos. El fantasma se fue a buscar a otro.'],
  alto: ['El arrastre del hacha se aleja por los pasillos hasta perderse. El Verdugo se fue.', 'Los pasos de armadura se apagan en la oscuridad. Por ahora, el Verdugo no te busca.'],
  reptante: ['El olfateo se aleja, rasguñando el piso. El Sabueso perdió tu rastro.', 'Un gruñido lejano y después nada. El Sabueso se fue.'],
  cornudo: ['El piso deja de temblar. El Destructor se aleja rompiendo puertas en otro lado.', 'Un último bramido, lejos. El Destructor se perdió en la oscuridad.'],
  imitador: ['La voz que te llamaba se calla de golpe. El olor a azufre se va con el Brujo.', 'La llama sin vela se apaga. El Brujo se fue.'],
  sinrostro: ['Tu luz vuelve a quedarse quieta. Sin Rostro se fue a otra parte.', 'La oscuridad deja de tirar de tu llama. Sin Rostro se alejó.'],
  consumido: ['Las cadenas se arrastran lejos hasta que no se oyen más. El Consumido se fue.', 'El olor a carne podrida se disuelve. El Consumido volvió a la oscuridad.'],
  espectro: ['Un aleteo enorme se aleja por adentro de las paredes. La Alada se fue.', 'La risa de mujer se pierde lejos. La Alada se fue.'],
  gargola: ['La piedra vuelve a crujir, arriba, y se queda quieta. La Gárgola volvió a su lugar.', 'Un chillido lejano. La Gárgola se fue volando.'],
  ojo: ['Dejás de sentir que te miran. El Ojo se cerró en la oscuridad.', 'El zumbido de dientes se apaga. El Ojo se fue.'],
};
function farewell(g: Game, t: Threat) {
  const list = FAREWELLS[t.kind]; if (!list || g.phase === 'end') return;
  say(g, list[Math.floor(Math.random() * list.length)], 6);
}
// El aviso antes de que aparezca cada uno: qué se siente, qué se oye o qué se huele.
const OMENS: Partial<Record<ThreatKind, string[]>> = {
  fantasma: ['Un susurro helado te roza la nuca... y se te pone la piel de gallina. Un fantasma viene a buscarte.', 'Se te empaña el aliento de golpe: el aire se volvió frío como en una tumba. Un fantasma anda cerca.'],
  alto: ['Se oye un metal que se arrastra por el piso... y pasos pesados de armadura. El Verdugo viene con su hacha.', 'Un golpe seco contra la madera, y otro, y otro: alguien prueba el filo de un hacha. El Verdugo está cerca.'],
  reptante: ['Un olfateo húmedo, muy cerca. Algo que no ve te busca por el ruido: el Sabueso.', 'Uñas que rasguñan el piso, rápido, de un cuarto a otro. El Sabueso olió algo.'],
  cornudo: ['El piso tiembla y un bramido sacude las paredes. Algo enorme viene rompiendo todo: El Destructor.', 'Se oye madera que estalla y un resoplido de animal. El Destructor anda suelto.'],
  imitador: ['Huele a azufre y a cera quemada... y una voz conocida te llama desde otro cuarto. Es el Brujo.', 'Ves el resplandor de una llama donde no hay ninguna vela. El Brujo está cerca.'],
  sinrostro: ['La llama de tu luz se inclina hacia un lado, como si algo la aspirara. Sin Rostro viene a comerse tu luz.', 'Tu luz parpadea y se achica sin motivo. Sin Rostro anda cerca.'],
  consumido: ['Te estás quedando sin luz... y algo respira justo donde no llega. Huele a carne podrida: el Consumido.', 'En la penumbra se oyen cadenas que se arrastran y un gemido. El Consumido viene a la oscuridad.'],
  espectro: ['Un aleteo enorme pasa por encima del techo. Algo atraviesa las paredes: la Alada.', 'Una risa de mujer, aguda, que viene de adentro de la pared. La Alada te encontró.'],
  gargola: ['Arriba cruje piedra contra piedra. Unas alas de piedra se abren en la oscuridad: la Gárgola.', 'Cae polvo del techo y se oye un chillido. La Gárgola baja a cazar.'],
  ojo: ['Sentís que te miran desde todas partes. Un ojo enorme se abre en algún lugar de la oscuridad.', 'Un zumbido grave, como de muchos dientes que se frotan. El Ojo anda flotando cerca.'],
};
function announce(g: Game, kind: ThreatKind) {
  const pos = spawnSpot(g, 9, 18), list = OMENS[kind] ?? ['Algo se mueve en la oscuridad.'];
  g.dir.pending = { kind, at: g.time + 5, pos }; // el aviso sale unos 5 segundos antes
  say(g, `${list[Math.floor(Math.random() * list.length)]} Apagá la luz con la tecla F y quedate quieto, o escondete con la tecla E.`, 8);
  const [x, y] = pos ?? [g.p.x + 6, g.p.y];
  g.events.push({ type: 'sfx', name: kind === 'fantasma' ? (Math.random() < 0.5 ? 'ghost:m' : 'ghost:f') : 'demon', x, y });
}
// Un ruido: detrás de una puerta, pasos, un susurro, una puerta que se abre sola.
function omen(g: Game) {
  const f = curFloor(g), p = g.p;
  const doors = f.doors.filter(d => { const [x, y] = d.tiles[0]; const dd = Math.hypot(x - p.x, y - p.y); return dd > 5 && dd < 16; });
  const d = doors[Math.floor(Math.random() * doors.length)];
  if (!d) return;
  const [x, y] = d.tiles[0];
  const kind = ['knock', 'steps', 'whisper', 'doorcreak', 'scrape', 'breath'][Math.floor(Math.random() * 6)];
  if (kind === 'doorcreak' && !d.open && !d.lock) setDoor(g, d, true);
  g.events.push({ type: 'sfx', name: kind, x: x + 0.5, y: y + 0.5 });
}
const LOOKS = ['ghost_girl', 'ghost_lady', 'ghost_guest', 'ghost_cultist', 'ghost_nurse', 'ghost_musician'];
function apparition(g: Game) {
  const f = curFloor(g), p = g.p;
  const dir = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[p.face];
  for (let k = 9; k >= 6; k--) {
    const x = p.x + dir[0] * k, y = p.y + dir[1] * k;
    if (f.tiles[Math.floor(y) * f.w + Math.floor(x)] === FLOOR && lineOfSight(f, p.x, p.y, x, y)) {
      g.apparitions.push({ floor: g.floor, x, y, look: LOOKS[Math.floor(Math.random() * LOOKS.length)], t: 0, fade: 0, dir: -dir[0] || 1 });
      g.events.push({ type: 'sfx', name: 'whisper', x, y });
      return;
    }
  }
  omen(g);
}
function envEvent(g: Game) {
  const f = curFloor(g), p = g.p, D = g.dir;
  const near = (k: string, r: number) => f.furn.map((fu, i) => ({ fu, i })).filter(({ fu }) => fu.kind === k && Math.hypot(fu.x + 0.5 - p.x, fu.y + 0.5 - p.y) < r);
  const options = ENV_KINDS.filter(k => k !== D.lastEnv && (D.envCount[k] ?? 0) < 4);
  for (let tries = 0; tries < 6; tries++) {
    const k = options[Math.floor(Math.random() * options.length)];
    let ok = false;
    if (k === 'eyes') { const l = [...near('portrait', 9), ...near('painting', 9)]; if (l.length) { const c = l[Math.floor(Math.random() * l.length)]; g.env.push({ kind: 'eyes', floor: g.floor, x: c.fu.x, y: c.fu.y, t: 0, dur: 14, furn: c.i }); ok = true; } }
    else if (k === 'mirror') { const l = near('mirror', 8); if (l.length) { const c = l[0]; g.env.push({ kind: 'mirror', floor: g.floor, x: c.fu.x, y: c.fu.y, t: 0, dur: 1.4, furn: c.i }); g.events.push({ type: 'sfx', name: 'sting', x: c.fu.x, y: c.fu.y }); ok = true; } }
    else if (k === 'chair') {
      const l = near('chair', 10).filter(({ fu }) => Math.hypot(fu.x - p.x, fu.y - p.y) > 3.5);
      for (const { fu } of l) { const nx = fu.x + (Math.random() < 0.5 ? 1 : -1); if (f.tiles[fu.y * f.w + nx] === FLOOR) { f.tiles[fu.y * f.w + fu.x] = FLOOR; fu.x = nx; f.tiles[fu.y * f.w + fu.x] = 2; g.events.push({ type: 'sfx', name: 'scrape', x: fu.x, y: fu.y }); ok = true; break; } }
    }
    else if (k === 'doorslam') {
      const d = f.doors.find(d => d.open && !d.exit && !d.lock && Math.hypot(d.tiles[0][0] - p.x, d.tiles[0][1] - p.y) > 2.5 && Math.hypot(d.tiles[0][0] - p.x, d.tiles[0][1] - p.y) < 9);
      if (d) { setDoor(g, d, false); g.events.push({ type: 'sfx', name: 'slam', x: d.tiles[0][0], y: d.tiles[0][1] }); g.shake = g.opts.reduce ? 0 : 0.25; ok = true; }
    }
    else if (k === 'shadow') { const dir = Math.random() < 0.5 ? 1 : -1; g.env.push({ kind: 'shadow', floor: g.floor, x: p.x - dir * 6, y: p.y - rand(2, 4), t: 0, dur: 2.2, vx: dir * 6 }); g.events.push({ type: 'sfx', name: 'whoosh', x: p.x, y: p.y - 3 }); ok = true; }
    else if (k === 'clock') { const l = near('clock', 12); if (l.length) { const c = l[0]; g.env.push({ kind: 'clock', floor: g.floor, x: c.fu.x, y: c.fu.y, t: 0, dur: 9, furn: c.i }); g.events.push({ type: 'sfx', name: 'clock', x: c.fu.x, y: c.fu.y }); ok = true; } }
    else if (k === 'curtain') { const l = near('curtain', 10); if (l.length) { const c = l[0]; g.env.push({ kind: 'curtain', floor: g.floor, x: c.fu.x, y: c.fu.y, t: 0, dur: 5, furn: c.i }); g.events.push({ type: 'sfx', name: 'cloth', x: c.fu.x, y: c.fu.y }); ok = true; } }
    else if (k === 'piano') { if (g.floor === 'pb' && !g.flags.has('piano_ok')) { const r = g.world.roomById['pb:M']; g.events.push({ type: 'sfx', name: 'piano', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 }); ok = true; } }
    else if (k === 'voices' || k === 'whisper' || k === 'knock' || k === 'steps') { omen(g); ok = true; }
    else if (k === 'gutter') { if (isLit(g.light)) { g.light.gutter = g.opts.reduce ? 0.6 : 1.6; g.events.push({ type: 'sfx', name: 'gutter', x: p.x, y: p.y }); ok = true; } }
    if (ok) { D.lastEnv = k; D.envCount[k] = (D.envCount[k] ?? 0) + 1; if (Object.values(D.envCount).reduce((a, b) => a + b, 0) > 30) D.envCount = {}; return; }
  }
}
