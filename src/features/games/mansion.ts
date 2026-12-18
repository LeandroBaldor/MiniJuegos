// Otros Mundos 1: La Mansión Embrujada — la lógica central: el jugador, las puertas, las escaleras, los escondites, los objetos,
// los diálogos, los capítulos y la partida guardada. La luz está en mansionLight.ts, la arquitectura en
// mansionWorld.ts, las amenazas y el director de terror en mansionThreats.ts.
import { type FloorId, type Lock } from './mansionData';
import { GATE,
  CHAPTERS, DIALOG, DOCS, ENDINGS, EVIDENCE, ITEMS, MEMORIES, PUZZLES, SOULS, check, currentChapter, entryNode, NPCS,
  type DlgNode, type Effect, type Ending, type NpcId, type Option, type View,
} from './mansionStory';
import { DOOR, FLOOR, FURN, WALL, buildWorld, lineOfSight, refreshOpaque, type Door, type Floor, type Furn, type Stair, type Thing, type World } from './mansionWorld';
import { CANDELABRA_TIME, LIGHTS, REFILL, available, equip, isLit, lightFrac, newLight, radiusOf, type LightState, type LightType } from './mansionLight';
import { NPC_PLACES, PLACES } from './mansionData';
import { newDirector, placeStatues, updateDirector, updateThreats, spawnThreat, type Apparition, type Director, type EnvFx, type Threat } from './mansionThreats';

export type Mode = 'normal' | 'tranquilo';
export type Phase = 'play' | 'dialog' | 'doc' | 'dead' | 'end';
export interface Input { up: boolean; down: boolean; left: boolean; right: boolean; run: boolean }
export interface Npc { id: NpcId; floor: FloorId; x: number; y: number; gone: boolean }
export interface ItemSpot { i: number; floor: FloorId; x: number; y: number; item?: string; doc?: string; n: number; taken: boolean }
export interface Proj { kind: 'water' | 'orb'; floor: FloorId; x: number; y: number; vx: number; vy: number; t: number; life: number }
export interface Puff { kind: 'splash' | 'spark' | 'soul' | 'smoke' | 'ember'; x: number; y: number; vx: number; vy: number; t: number; life: number }
export interface Noise { floor: FloorId; x: number; y: number; r: number; t: number }
export type Ev =
  | { type: 'step'; mat: string; run: boolean } | { type: 'select' } | { type: 'pickup'; item: string } | { type: 'doc' } | { type: 'door'; x: number; y: number; slam?: boolean }
  | { type: 'locked' } | { type: 'unlock' } | { type: 'hurt' } | { type: 'swing' } | { type: 'repel' } | { type: 'throw' } | { type: 'splash' }
  | { type: 'talk' } | { type: 'stairs' } | { type: 'floor' } | { type: 'hide' } | { type: 'unhide' } | { type: 'light'; on: boolean } | { type: 'lightout' }
  | { type: 'match' } | { type: 'save' } | { type: 'chapter' } | { type: 'evidence' } | { type: 'dead' } | { type: 'end' } | { type: 'boss' } | { type: 'note'; note: string }
  | { type: 'sfx'; name: string; x: number; y: number } | { type: 'spotted' } | { type: 'lost' } | { type: 'thunder' } | { type: 'wrong' };

export interface Game {
  world: World; mode: Mode; floor: FloorId; opts: { reduce: boolean };
  p: { x: number; y: number; face: 'down' | 'up' | 'left' | 'right'; moving: boolean; running: boolean; walk: number; hp: number; inv: number; cd: number; cross: number; kx: number; ky: number; step: number; hidden: Furn | null; hideAt: [number, number] | null; hideT: number };
  inv: Record<string, number>; docs: Set<string>; flags: Set<string>; evidence: string[]; journal: { at: string; text: string }[];
  light: LightState; candles: { floor: FloorId; x: number; y: number; t: number }[];
  items: ItemSpot[]; npcs: Npc[]; threats: Threat[]; projs: Proj[]; puffs: Puff[]; noise: Noise[]; apparitions: Apparition[]; env: EnvFx[];
  time: number; clock: number; phase: Phase; dialog: string | null; dialogWho: string | null; reading: string | null; ending: Ending | null;
  checkpoint: { floor: FloorId; x: number; y: number }; explored: Set<number>; room: number; seq: Record<string, string[]>;
  msg: { text: string; t: number } | null; events: Ev[]; nextId: number; stairCd: number; stairFx: { up: boolean; t: number } | null; flash: number; shake: number; deaths: number;
  dir: Director; chapter: number; lowT: number; endT: number; salidaT: number;
}

export const SPEED = 3.4, RUN_SPEED = 5.6, MAX_HP = 100;
export const SALIDA_OPEN = 10; // segundos que tarda en abrirse la puerta de SALIDA (con los demonios encima)
export const CLOCK_RATE = 1 / 60; // tiempo real: un minuto del reloj por cada minuto de verdad (4 h 33 min en total)
export const ECLIPSE = 273; // de 23:00 a 3:33
export const CLOCK_START = 23; // el reloj arranca a las 23 h
export const DEATH_MINUTES = 15;
// Con segundero: 23:00:00 … 03:33:00.
export const clockText = (m: number) => { const s = Math.floor((CLOCK_START * 60 + Math.min(m, ECLIPSE)) * 60), two = (n: number) => String(n).padStart(2, '0'); return `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
export const FLOOR_ORDER: FloorId[] = ['p2', 'p1', 'pb', 'sot', 'cat', 'rit'];

let cachedWorld: World | null = null;
// Cada partida arranca de un mundo nuevo (las puertas se abren durante el juego), armado siempre igual.
function freshWorld() { const w = buildWorld(); cachedWorld = w; return w; }
export const worldForArt = () => cachedWorld;

export function view(g: Game): View {
  return {
    flags: g.flags, inv: g.inv, docs: g.docs, seq: g.seq,
    souls: SOULS.filter(f => g.flags.has(f)).length, memories: MEMORIES.filter(f => g.flags.has(f)).length,
    seals: ['sello_1', 'sello_2', 'sello_3'].filter(s => (g.inv[s] ?? 0) > 0 || g.flags.has(`usado_${s}`)).length,
  };
}
export const curFloor = (g: Game): Floor => g.world.floors[g.floor];

export function newGame(mode: Mode = 'normal', reduce = false): Game {
  const world = freshWorld();
  const items: ItemSpot[] = [];
  const spot = (room: string, fx: number, fy: number, used: Set<number>) => {
    const r = world.roomById[room], f = world.floors[r.floor];
    const tx = Math.round(r.x0 + (r.x1 - r.x0) * fx), ty = Math.round(r.y0 + (r.y1 - r.y0) * fy);
    let best: [number, number] = [tx, ty], bd = Infinity;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      const i = y * f.w + x; if (f.tiles[i] !== FLOOR || f.room[i] !== r.idx || used.has(i)) continue;
      const d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd) { bd = d; best = [x, y]; }
    }
    used.add(best[1] * f.w + best[0]);
    return { floor: r.floor, x: best[0] + 0.5, y: best[1] + 0.5 };
  };
  const used = new Set<number>();
  for (const p of PLACES) { const s = spot(p.room, p.at[0], p.at[1], used); items.push({ i: items.length, ...s, item: p.item, doc: p.doc, n: p.n ?? 1, taken: false }); }
  const npcs: Npc[] = Object.entries(NPC_PLACES).map(([id, p]) => ({ id: id as NpcId, ...spot(p.room, p.at[0], p.at[1], used), gone: false }));
  const g: Game = {
    world, mode, floor: world.start.floor, opts: { reduce },
    p: { x: world.start.x, y: world.start.y, face: 'down', moving: false, running: false, walk: 0, hp: MAX_HP, inv: 0, cd: 0, cross: 0, kx: 0, ky: 0, step: 0, hidden: null, hideAt: null, hideT: 0 },
    inv: {}, docs: new Set(), flags: new Set(), evidence: [], journal: [],
    light: newLight(), candles: [], items, npcs, threats: [], projs: [], puffs: [], noise: [], apparitions: [], env: [],
    time: 0, clock: 0, phase: 'play', dialog: null, dialogWho: null, reading: null, ending: null,
    checkpoint: { floor: world.start.floor, x: world.start.x, y: world.start.y }, explored: new Set(), room: -1, seq: {},
    msg: null, events: [], nextId: 1, stairCd: 0, stairFx: null, flash: 0, shake: 0, deaths: 0, dir: newDirector(), chapter: 0, lowT: 0, endT: 0, salidaT: 0,
  };
  placeStatues(g);
  enterRoom(g);
  note(g, 'Me desperté en el piso de una habitación. No sé quién soy.');
  return g;
}

// Duración del efecto de la escalera (segundos) y cuánto dura tapando la pantalla antes de mostrar el piso nuevo.
export const STAIR_FX = 1.6, STAIR_FX_HOLD = 0.95;
export function say(g: Game, text: string, t = 3.8) { g.msg = { text, t }; }
export function note(g: Game, text: string) { if (g.journal.some(j => j.text === text)) return; // sin repetir lo que ya está anotado
  g.journal.unshift({ at: g.mode === 'normal' ? clockText(g.clock).slice(0, 5) : `${Math.floor(g.time / 60)} min`, text }); if (g.journal.length > 80) g.journal.pop(); }
export function makeNoise(g: Game, x: number, y: number, r: number) { g.noise.push({ floor: g.floor, x, y, r, t: 0.35 }); }
const idx = (f: Floor, x: number, y: number) => y * f.w + x;
export const solidAt = (f: Floor, x: number, y: number) => { const tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h) return true; return f.tiles[ty * f.w + tx] !== FLOOR; };
export const roomAt = (f: Floor, x: number, y: number) => { const tx = Math.floor(x), ty = Math.floor(y); return tx < 0 || ty < 0 || tx >= f.w || ty >= f.h ? -1 : f.room[ty * f.w + tx]; };

export function moveBody(f: Floor, o: { x: number; y: number }, dx: number, dy: number, r: number) {
  const hit = (x: number, y: number) => solidAt(f, x - r, y - r * 0.5) || solidAt(f, x + r, y - r * 0.5) || solidAt(f, x - r, y + r * 0.7) || solidAt(f, x + r, y + r * 0.7);
  let bx = false, by = false;
  if (dx) { if (!hit(o.x + dx, o.y)) o.x += dx; else bx = true; }
  if (dy) { if (!hit(o.x, o.y + dy)) o.y += dy; else by = true; }
  return bx || by;
}

// ── Puertas.
export function doorAt(g: Game, f: Floor, x: number, y: number): Door | null {
  const tx = Math.floor(x), ty = Math.floor(y);
  return f.doors.find(d => d.tiles.some(([a, b]) => a === tx && b === ty)) ?? null;
}
export function setDoor(g: Game, d: Door, open: boolean) {
  const f = g.world.floors[d.floor];
  d.open = open;
  for (const [x, y] of d.tiles) f.tiles[idx(f, x, y)] = open ? FLOOR : DOOR;
  refreshOpaque(f);
}
const lockText = (lock: Lock) => 'key' in lock ? `Cerrada con llave. Hace falta: ${ITEMS[lock.key]?.name ?? lock.key}.` : lock.text;
export function lockOk(g: Game, lock: Lock | undefined, fromRoom?: string) {
  if (!lock) return true;
  if ('key' in lock) return (g.inv[lock.key] ?? 0) > 0;
  if ('flag' in lock) return g.flags.has(lock.flag);
  if ('secret' in lock) return g.flags.has(lock.secret);
  return fromRoom === lock.oneway;
}
export function tryDoor(g: Game, d: Door) {
  if (d.open) return;
  const f = curFloor(g), here = g.world.rooms[roomAt(f, g.p.x, g.p.y)]?.id;
  if (d.lock && !g.flags.has(`abierta_${d.idx}`)) {
    if ('oneway' in d.lock && d.lock.oneway === 'p1:c' && !g.flags.has('ines_abre') && here !== 'p1:c') { startDialog(g, 'ines_puerta'); return; }
    if (!lockOk(g, d.lock, here)) {
      if (!g.msg || g.msg.text !== lockText(d.lock)) { say(g, lockText(d.lock)); g.events.push({ type: 'locked' }); }
      return;
    }
    g.flags.add(`abierta_${d.idx}`);
    if ('key' in d.lock) { say(g, `Abriste con: ${ITEMS[d.lock.key].name}.`, 2.5); g.events.push({ type: 'unlock' }); }
  }
  setDoor(g, d, true);
  const [x, y] = d.tiles[0];
  g.events.push({ type: 'door', x: x + 0.5, y: y + 0.5 });
  makeNoise(g, x + 0.5, y + 0.5, 5);
  if (d.floor === 'p1' && (g.world.rooms[d.b]?.id === 'p1:g' || g.world.rooms[d.a]?.id === 'p1:g')) g.flags.add('salio_7');
  updateProgress(g);
  g.events.push({ type: 'save' });
}

// ── Diálogos.
export function startDialog(g: Game, who: string, node?: string) {
  g.dialogWho = who;
  enterNode(g, node ?? entryNode(view(g), who));
  g.events.push({ type: 'talk' });
}
export const dialogNode = (g: Game): DlgNode | null => (g.dialog ? DIALOG[g.dialog] : null);
export function dialogText(g: Game) { const n = dialogNode(g); return n ? (typeof n.text === 'function' ? n.text(view(g)) : n.text) : ''; }
export function dialogOptions(g: Game): Option[] { const n = dialogNode(g); return n ? n.options.filter(o => check(view(g), o.if)) : []; }
function enterNode(g: Game, node: string) {
  if (!DIALOG[node]) throw new Error(`Diálogo ${node}`);
  g.dialog = node; g.phase = 'dialog';
  const n = DIALOG[node];
  if (n.do) apply(g, n.do);
}
export function choose(g: Game, i: number) {
  const o = dialogOptions(g)[i];
  if (!o || g.phase !== 'dialog') return;
  g.events.push({ type: 'select' });
  let next = o.next;
  if (o.do) {
    if (o.do.seq) next = seqStep(g, o.do.seq[0], o.do.seq[1]) ?? next;
    apply(g, { ...o.do, seq: undefined });
  }
  if (g.phase !== 'dialog') return;
  if (next) { enterNode(g, next); g.events.push({ type: 'talk' }); } else closeDialog(g);
}
function seqStep(g: Game, id: string, value: string): string | null {
  const pz = PUZZLES[id], s = (g.seq[id] = [...(g.seq[id] ?? []), value]);
  if (id === 'piano') g.events.push({ type: 'note', note: value });
  if (s.length < pz.answer.length) return null;
  g.seq[id] = [];
  return s.every((v, k) => v === pz.answer[k]) ? pz.ok : pz.fail;
}
export function closeDialog(g: Game) {
  if (g.phase === 'dialog') g.phase = g.reading ? 'doc' : 'play';
  g.dialog = null; g.dialogWho = null;
}
export function closeDoc(g: Game) { if (g.phase === 'doc') g.phase = g.dialog ? 'dialog' : 'play'; g.reading = null; }
function giveItem(g: Game, it: string, n = 1) {
  if (it === 'aceite' && g.inv.lampara) { addTank(g, 'lampara', REFILL.aceite); return; }
  if (it === 'pilas' && g.inv.linterna) { addTank(g, 'linterna', REFILL.pilas); return; }
  g.inv[it] = (g.inv[it] ?? 0) + n;
  if (it === 'lampara') { g.light.tank.lampara += LIGHTS.lampara.dur + (g.inv.aceite ?? 0) * REFILL.aceite; delete g.inv.aceite; }
  if (it === 'linterna') { g.light.tank.linterna += LIGHTS.linterna.dur + (g.inv.pilas ?? 0) * REFILL.pilas; delete g.inv.pilas; }
  if (!g.light.type || g.light.left <= 0) autoLight(g, true);
}
function addTank(g: Game, t: 'lampara' | 'linterna', s: number) {
  if (g.light.type === t) g.light.left = Math.min(LIGHTS[t].dur * 1.5, g.light.left + s); else g.light.tank[t] = Math.min(LIGHTS[t].dur * 1.5, g.light.tank[t] + s);
  say(g, t === 'lampara' ? 'Le pusiste aceite a la lámpara.' : 'Le pusiste pilas a la linterna.', 2.2);
}
export function addDoc(g: Game, d: string, open = true) {
  if (g.docs.has(d)) return;
  g.docs.add(d); g.events.push({ type: 'doc' });
  if (open) { g.reading = d; if (g.phase === 'play') g.phase = 'doc'; }
  note(g, `Encontré un documento: ${DOCS[d].title}.`);
  if (d === 'manuscrito_copia') addEvidence(g, 'error_manuscrito');
}
export function addEvidence(g: Game, e: string) {
  if (g.evidence.includes(e)) return;
  g.evidence.unshift(e); g.events.push({ type: 'evidence' });
  say(g, `Nueva evidencia: ${EVIDENCE[e]}`, 4.5);
}
function apply(g: Game, e: Effect) {
  for (const [it, n] of e.give ?? []) { giveItem(g, it, n); g.events.push({ type: 'pickup', item: it }); }
  for (const it of e.take ?? []) delete g.inv[it];
  for (const f of e.flags ?? []) g.flags.add(f);
  if (e.heal) g.p.hp = Math.min(MAX_HP, g.p.hp + e.heal);
  if (e.hurt) { g.p.hp = Math.max(1, g.p.hp - e.hurt); g.flash = 0.5; g.events.push({ type: 'hurt' }); }
  if (e.minutes && g.mode === 'normal') g.clock += e.minutes;
  if (e.journal) note(g, e.journal);
  if (e.evidence) addEvidence(g, e.evidence);
  if (e.doc) addDoc(g, e.doc, false);
  if (e.seqReset) g.seq[e.seqReset] = [];
  if (e.checkpoint) { g.checkpoint = { floor: g.floor, x: g.p.x, y: g.p.y }; g.events.push({ type: 'save' }); }
  const sp = e.special;
  if (sp === 'tutorial') { closeDialog(g); spawnThreat(g, 'presencia', null, true); }
  else if (sp === 'open_ines') { g.flags.add('ines_abre'); const d = g.world.doors.find(x => g.world.rooms[x.b]?.id === 'p1:c'); if (d) { g.flags.add(`abierta_${d.idx}`); setDoor(g, d, true); g.events.push({ type: 'door', x: d.tiles[0][0], y: d.tiles[0][1] }); } closeDialog(g); }
  else if (sp === 'open_secret') { const d = g.world.doors.find(x => x.lock && 'secret' in x.lock); if (d) { g.flags.add(`abierta_${d.idx}`); setDoor(g, d, true); g.shake = 0.5; g.events.push({ type: 'door', x: d.tiles[0][0], y: d.tiles[0][1], slam: true }); } }
  else if (sp === 'puzzle_wrong') { g.events.push({ type: 'wrong' }); g.dir.tension += 25; }
  else if (sp === 'close_portal') { // el portal se cierra y aparece la puerta de SALIDA, que se abre sola
    g.flags.add('portal_cerrado'); g.flags.add('final'); g.salidaT = 0; g.flash = 1; g.shake = 1.4; g.dir.hunt = false;
    const th = curFloor(g).things.find(x => x.kind === 'portal');
    for (const t of g.threats) if (t.kind === 'velado') { t.gone = true; for (let k = 0; k < 30; k++) g.puffs.push({ kind: 'smoke', x: t.x, y: t.y - 1, vx: ((th?.x ?? t.x) - t.x) * 2 + (Math.random() - 0.5) * 3, vy: ((th?.y ?? t.y) - t.y) * 2 + (Math.random() - 0.5) * 3, t: 0, life: 1.2 }); }
    if (th) for (let k = 0; k < 40; k++) g.puffs.push({ kind: 'soul', x: th.x + 0.5, y: th.y, vx: (Math.random() - 0.5) * 5, vy: -1 - Math.random() * 4, t: 0, life: 1.6 });
    // Los demonios no se fueron con él: vienen todos mientras la puerta de SALIDA se abre.
    { const t = spawnThreat(g, 'cornudo', null); if (t) { t.state = 'chase'; t.lastSeen = [g.p.x, g.p.y]; } } // de a uno: El Destructor
    g.events.push({ type: 'boss' }, { type: 'save' });
  }
  else if (sp === 'velado_ataca') { closeDialog(g); for (const t of g.threats) if (t.kind === 'velado') { t.state = 'chase'; t.shot = 2.5; } g.shake = 0.8; g.events.push({ type: 'boss' }); }
  else if (sp === 'boss') { closeDialog(g); g.flags.add('jefe'); for (const s of ['sello_1', 'sello_2', 'sello_3']) g.flags.add(`usado_${s}`); spawnThreat(g, 'velado', [g.p.x, g.p.y - 3.5]); g.events.push({ type: 'boss' }); g.shake = 1; }
  else if (sp?.startsWith('end:')) { finish(g, sp.slice(4) as Ending); }
  updateProgress(g);
}
export function finish(g: Game, ending: Ending) {
  g.flags.add('final'); if (ending === 'salida') g.flags.add('salio'); g.phase = 'end'; g.ending = ending; g.dialog = null; g.events.push({ type: 'end' });
}

// Lo que se arma solo: la fotografía, los capítulos.
function updateProgress(g: Game) {
  if (g.inv.foto_1 && g.inv.foto_2 && g.inv.foto_3) {
    delete g.inv.foto_1; delete g.inv.foto_2; delete g.inv.foto_3;
    g.inv.fotografia = 1; g.flags.add('rec_foto'); addEvidence(g, 'fotografia'); addDoc(g, 'fotografia', g.phase === 'play');
    note(g, 'Reconstruí la fotografía del ritual. El que lee el manuscrito soy yo.');
  }
  if (['sello_1', 'sello_2', 'sello_3'].every(x => g.inv[x])) addEvidence(g, 'palabras');
  const v = view(g), c = currentChapter(v), i = c ? CHAPTERS.indexOf(c) : CHAPTERS.length;
  if (i > g.chapter) {
    for (let k = g.chapter; k < i; k++) g.flags.add(`cap${k + 1}`);
    g.chapter = i; g.events.push({ type: 'chapter' }, { type: 'save' });
    if (c) { say(g, c.title, 5); note(g, `Empieza el ${c.title}.`); }
  }
}

// ── Acciones.
const FACE: Record<Game['p']['face'], [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
export const faceAngle = (g: Game) => Math.atan2(FACE[g.p.face][1], FACE[g.p.face][0]);
export type Near =
  | { kind: 'npc'; npc: Npc } | { kind: 'thing'; thing: Thing } | { kind: 'door'; door: Door } | { kind: 'hide'; furn: Furn }
  | { kind: 'candle'; x: number; y: number } | { kind: 'unhide' } | null;
export function nearThing(g: Game): Near {
  const p = g.p, f = curFloor(g);
  if (p.hidden) return { kind: 'unhide' };
  let best: Near = null, bd = 1.7;
  for (const n of g.npcs) { if (n.gone || n.floor !== g.floor || !npcVisible(g, n)) continue; const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; best = { kind: 'npc', npc: n }; } }
  if (best) return best;
  bd = 1.6;
  for (const t of f.things) { if (t.kind === 'exitdoor' || !thingReady(g, t.id)) continue; const d = Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y); if (d < bd) { bd = d; best = { kind: 'thing', thing: t }; } }
  if (best) return best;
  const [fx, fy] = FACE[p.face];
  const d = doorAt(g, f, p.x + fx * 0.9, p.y + fy * 0.9 - 0.1);
  if (d && !d.open) return { kind: 'door', door: d };
  bd = 1.25;
  for (const fu of f.furn) {
    if (!fu.hide || !fu.solid) continue;
    const cx = Math.max(fu.x, Math.min(fu.x + fu.w, p.x)), cy = Math.max(fu.y, Math.min(fu.y + fu.h, p.y)), dd = Math.hypot(cx - p.x, cy - p.y);
    if (dd < bd) { bd = dd; best = { kind: 'hide', furn: fu }; }
  }
  if (best) return best;
  for (const [x, y] of f.candles) if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 1.5 && !g.candles.some(c => c.floor === g.floor && c.x === x && c.y === y)) return { kind: 'candle', x, y };
  return null;
}
export const npcVisible = (g: Game, n: Npc) => { const s = NPCS[n.id].showIf; return (!s || g.flags.has(s)) && g.chapter >= (GATE.npcs[n.id] ?? 0); };
// ¿Ya se habilitó en este capítulo?
export const itemReady = (g: Game, it: ItemSpot) => g.chapter >= ((it.item ? GATE.items[it.item] : it.doc ? GATE.docs[it.doc] : 0) ?? 0);
export const thingReady = (g: Game, id: string) => g.chapter >= (GATE.things[id] ?? 0);
export function interact(g: Game) {
  if (g.phase !== 'play') return;
  const n = nearThing(g);
  if (!n) return;
  if (n.kind === 'unhide') { unhide(g); return; }
  if (n.kind === 'npc') startDialog(g, n.npc.id);
  else if (n.kind === 'thing') {
    const t = n.thing;
    if (t.kind === 'carving' && !g.flags.has(`visto_${t.id}`)) { g.flags.add(`visto_${t.id}`); addEvidence(g, t.id); }
    if (t.kind === 'portal') g.flags.add('vio_portal');
    startDialog(g, t.dialog);
  } else if (n.kind === 'door') tryDoor(g, n.door);
  else if (n.kind === 'hide') hide(g, n.furn);
  else if (n.kind === 'candle') {
    if (!g.inv.fosforo) { say(g, 'Un candelabro apagado. Con un fósforo se podría prender.', 2.5); return; }
    g.inv.fosforo--; if (!g.inv.fosforo) delete g.inv.fosforo;
    g.candles.push({ floor: g.floor, x: n.x, y: n.y, t: CANDELABRA_TIME }); g.events.push({ type: 'match' }); say(g, 'Prendiste el candelabro con un fósforo.', 2);
  }
}
const HIDE_TEXT: Record<string, string> = { armario: 'Te metiste en el armario.', cama: 'Te metiste debajo de la cama.', cortina: 'Te escondiste detrás de la cortina.', confesionario: 'Te escondiste en el confesionario.', baul: 'Te metiste en el baúl.', biombo: 'Te escondiste detrás del biombo.', escritorio: 'Te metiste debajo del escritorio.' };
export function hide(g: Game, fu: Furn) {
  g.p.hidden = fu; g.p.hideAt = [g.p.x, g.p.y]; g.p.hideT = 0;
  g.p.x = fu.x + fu.w / 2; g.p.y = fu.y + fu.h / 2 + 0.2;
  g.events.push({ type: 'hide' }); makeNoise(g, g.p.x, g.p.y, 1.5);
  say(g, `${HIDE_TEXT[fu.hide!]} Apretá la tecla E para salir.`, 2.5);
  for (const t of g.threats) if (t.state === 'chase' && t.floor === g.floor && Math.hypot(t.x - g.p.x, t.y - g.p.y) < 5 && (t.ghostly || lineOfSight(curFloor(g), t.x, t.y, g.p.hideAt![0], g.p.hideAt![1]))) t.sawHide = true;
}
export function unhide(g: Game) {
  if (!g.p.hidden || !g.p.hideAt) return;
  [g.p.x, g.p.y] = g.p.hideAt; g.p.hidden = null; g.p.hideAt = null;
  g.events.push({ type: 'unhide' }); makeNoise(g, g.p.x, g.p.y, 2);
}
export function attack(g: Game) {
  const p = g.p;
  if (g.phase !== 'play' || p.hidden) return;
  if (!g.inv.crucifijo) { say(g, 'No tenés nada con qué defenderte.', 2); return; }
  if (p.cross > 0) { say(g, `El crucifijo todavía está frío (${Math.ceil(p.cross)} s).`, 1.5); return; }
  p.cross = 7; p.cd = 0.4; g.events.push({ type: 'swing' }); makeNoise(g, p.x, p.y, 3);
  let any = false;
  for (const t of g.threats) {
    if (t.floor !== g.floor || t.gone) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < (t.kind === 'velado' ? 3.2 : 2.6)) { any = true; repel(g, t, 1); }
  }
  if (any) g.events.push({ type: 'repel' });
}
export function repel(g: Game, t: Threat, dmg: number) {
  if (t.kind === 'velado') { t.hp = (t.hp ?? 0) - dmg; t.hurt = 0.25; if ((t.hp ?? 0) <= 0) { t.hp = t.max; t.stun = 3; say(g, 'El Velado retrocede... pero no se va. ¡Al portal!', 3); } return; }
  if (t.kind === 'presencia') return;
  t.stun = 1.4; t.state = 'retreat'; t.stateT = 0; t.path = []; t.hurt = 0.25;
  for (let k = 0; k < 8; k++) g.puffs.push({ kind: 'spark', x: t.x, y: t.y - 0.6, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.8) * 4, t: 0, life: 0.5 });
}
export function throwWater(g: Game) {
  const p = g.p;
  if (g.phase !== 'play' || p.cd > 0 || p.hidden) return;
  if (!g.inv.agua) { say(g, 'No te queda agua bendita.', 2); return; }
  g.inv.agua--; if (!g.inv.agua) delete g.inv.agua;
  p.cd = 0.4;
  const [fx, fy] = FACE[p.face];
  g.projs.push({ kind: 'water', floor: g.floor, x: p.x + fx * 0.4, y: p.y - 0.3 + fy * 0.4, vx: fx * 9, vy: fy * 9, t: 0, life: 0.75 });
  g.events.push({ type: 'throw' }); makeNoise(g, p.x, p.y, 4);
}
export function drinkTea(g: Game) {
  if (g.phase !== 'play' || !g.inv.te) return;
  if (g.p.hp >= MAX_HP) { say(g, 'Ya estás tranquilo: guardá el té para después.', 2); return; }
  g.inv.te--; if (!g.inv.te) delete g.inv.te;
  g.p.hp = Math.min(MAX_HP, g.p.hp + 35); g.events.push({ type: 'pickup', item: 'te' }); say(g, 'Tomaste un té de tilo: +35 de vida.', 2);
}
// La luz: F prende y apaga; L cambia de fuente.
export function toggleLight(g: Game) {
  const L = g.light;
  if (!L.type || L.left <= 0) { if (!autoLight(g, false)) say(g, 'No tenés con qué alumbrar.', 2); return; }
  L.on = !L.on; g.events.push({ type: 'light', on: L.on });
  say(g, L.on ? `Prendiste: ${LIGHTS[L.type].name}.` : 'Apagaste la luz. Ahora casi no te ven... ni ves.', 2);
}
export function cycleLight(g: Game, to?: LightType) {
  const list = available(g.inv, g.light);
  if (!list.length) { say(g, 'No tenés otra fuente de luz.', 2); return; }
  const cur = g.light.type ? list.indexOf(g.light.type) : -1;
  const next = to ?? list[(cur + 1) % list.length];
  if (equip(g.inv, g.light, next)) { g.events.push({ type: 'light', on: true }); say(g, `Ahora alumbrás con: ${LIGHTS[next].name}.`, 2); }
}
function autoLight(g: Game, quiet: boolean) {
  const list = available(g.inv, g.light).filter(t => t !== 'fosforo');
  const t = list[0] ?? (available(g.inv, g.light).includes('fosforo') ? 'fosforo' : null);
  if (!t) return false;
  equip(g.inv, g.light, t);
  if (!quiet) { g.events.push({ type: 'light', on: true }); say(g, `Prendiste: ${LIGHTS[t].name}.`, 2); }
  return true;
}
export const lightRadius = (g: Game) => (g.p.hidden ? 0.6 : radiusOf(g.light, g.time, g.opts.reduce));
export const playerLit = (g: Game) => isLit(g.light) && !g.p.hidden;

function enterRoom(g: Game) {
  const f = curFloor(g), ri = roomAt(f, g.p.x, g.p.y);
  if (ri < 0 || ri === g.room) return;
  g.room = ri;
  const r = g.world.rooms[ri];
  if (!g.explored.has(ri)) { g.explored.add(ri); }
  g.flags.add(`en_${r.id}`); g.flags.add(`en_${r.floor}`);
  // La cámara del ritual: al entrar, el círculo te muestra aquella noche (la visión ya no se puede saltear).
  if (r.id === 'rit:T' && !g.flags.has('rec_vision') && g.phase === 'play') { g.checkpoint = { floor: g.floor, x: g.p.x, y: g.p.y }; startDialog(g, 'vision_ritual', 'vision_forzada'); }
  // La cámara del portal: aparece el Velado (Edmundo). La primera vez habla; si volvés, ataca directo.
  if (r.id === 'rit:P' && !g.flags.has('portal_cerrado') && g.phase === 'play' && !g.threats.some(t => t.kind === 'velado' && !t.gone)) {
    const th = f.things.find(x => x.kind === 'portal'), at: [number, number] = th ? [th.x + 0.5, th.y + 1.2] : [g.p.x, g.p.y - 4];
    const v = spawnThreat(g, 'velado', at, true);
    if (v) { if (!g.flags.has('velado_hablo')) { v.state = 'frozen'; g.flags.add('velado_hablo'); startDialog(g, 'velado'); } else { v.state = 'chase'; v.shot = 2; } }
  }
  if (r.id === 'pb:A' && !g.flags.has('archivo_encontrado')) { g.flags.add('archivo_encontrado'); note(g, 'Entré al archivo secreto de la Orden.'); }
  updateProgress(g);
}

// ── Un paso del juego.
export function step(g: Game, input: Input, dt: number) {
  if (g.msg) { g.msg.t -= dt; if (g.msg.t <= 0) g.msg = null; }
  // Las tareas se tildan solas: se revisa el avance siempre (no solo al juntar algo o cerrar un diálogo).
  if (g.phase === 'play') updateProgress(g);
  g.shake = Math.max(0, g.shake - dt); g.flash = Math.max(0, g.flash - dt);
  for (const f of g.puffs) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.kind === 'soul' || f.kind === 'ember' ? -1 : 5) * dt; }
  g.puffs = g.puffs.filter(f => f.t < f.life);
  if (g.phase !== 'play') return;
  if (g.endT > 0) { g.endT -= dt; if (g.endT <= 0) { finish(g, 'salida'); return; } }
  // La puerta de SALIDA: aparece donde estaba el portal y se abre sola; al cruzarla, Demian sale y termina el juego.
  if (g.flags.has('portal_cerrado')) {
    const was = g.salidaT; g.salidaT += dt;
    if (was < 0.5 && g.salidaT >= 0.5) say(g, '¡La puerta SALIDA se está abriendo! Aguantá... ¡viene El Destructor!', 6);
    if (was < SALIDA_OPEN && g.salidaT >= SALIDA_OPEN) { g.flags.add('salida_lista'); const th = curFloor(g).things.find(x => x.kind === 'portal'); if (th) g.events.push({ type: 'door', x: th.x + 0.5, y: th.y + 0.5 }); say(g, '¡La puerta se abrió! ¡Corré!', 5); }
    const th = g.floor === 'rit' ? curFloor(g).things.find(x => x.kind === 'portal') : undefined;
    if (th && g.salidaT >= SALIDA_OPEN && Math.hypot(th.x + 0.5 - g.p.x, th.y + 0.3 - g.p.y) < 0.75 && !g.p.hidden) { finish(g, 'salida'); return; }
  }
  g.time += dt;
  if (g.mode === 'normal' && !g.flags.has('final')) {
    g.clock += dt * CLOCK_RATE;
    if (g.clock >= ECLIPSE) { finish(g, 'eclipse'); return; }
  }
  const p = g.p, f = curFloor(g);
  p.inv = Math.max(0, p.inv - dt); p.cd = Math.max(0, p.cd - dt); p.cross = Math.max(0, p.cross - dt); g.stairCd = Math.max(0, g.stairCd - dt);
  // Efecto de subir o bajar la escalera: un momento sin moverse mientras se ven los escalones.
  if (g.stairFx) { g.stairFx.t += dt; if (g.stairFx.t >= STAIR_FX) g.stairFx = null; }
  const climbing = !!g.stairFx && g.stairFx.t < STAIR_FX_HOLD;
  // La luz se gasta.
  const L = g.light;
  L.gutter = Math.max(0, L.gutter - dt);
  if (L.type && L.on && L.left > 0) {
    L.left -= dt;
    if (L.left <= 0) {
      L.left = 0;
      if (L.type === 'lampara' || L.type === 'linterna') L.tank[L.type] = 0;
      const was = LIGHTS[L.type].name; L.type = null;
      if (autoLight(g, true)) say(g, `Se terminó: ${was}. Prendiste: ${LIGHTS[g.light.type!].name}.`, 3);
      else { say(g, `Se terminó: ${was}. Estás a oscuras.`, 4); g.events.push({ type: 'lightout' }); }
    }
  }
  if (available(g.inv, L).length === 0 && !(L.type && L.left > 0)) g.flags.add('sin_luz'); else g.flags.delete('sin_luz');
  for (const c of g.candles) c.t -= dt;
  g.candles = g.candles.filter(c => c.t > 0);
  const frac = isLit(L) ? lightFrac(L) : 0;
  g.lowT = frac < 0.15 ? g.lowT + dt : 0;
  // Escondido: no se mueve.
  if (p.hidden) { p.hideT += dt; p.moving = false; }
  else if (climbing) { p.moving = false; p.walk = 0; }
  else {
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0), my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const m = Math.hypot(mx, my);
    p.moving = m > 0; p.running = p.moving && input.run;
    if (m) {
      mx /= m; my /= m;
      if (Math.abs(mx) > Math.abs(my) + 0.01) p.face = mx > 0 ? 'right' : 'left'; else p.face = my > 0 ? 'down' : 'up';
      const sp = p.running ? RUN_SPEED : SPEED;
      const blocked = moveBody(f, p, mx * sp * dt, my * sp * dt, 0.28);
      p.walk += dt * (p.running ? 12 : 8);
      p.step -= dt;
      if (p.step <= 0) {
        p.step = p.running ? 0.24 : 0.36;
        g.events.push({ type: 'step', mat: floorMat(g), run: p.running });
        makeNoise(g, p.x, p.y, p.running ? 8 : 2.6);
      }
      if (blocked) { const d = doorAt(g, f, p.x + mx * 0.6, p.y + my * 0.6 - 0.05); if (d && !d.open) tryDoor(g, d); }
    } else p.walk = 0;
    if (p.kx || p.ky) { moveBody(f, p, p.kx * dt, p.ky * dt, 0.28); p.kx *= Math.pow(0.002, dt); p.ky *= Math.pow(0.002, dt); if (Math.abs(p.kx) + Math.abs(p.ky) < 0.1) p.kx = p.ky = 0; }
  }
  // Salir por la puerta principal.
  const ex = g.world.doors.find(d => d.exit)!;
  if (g.floor === 'pb' && ex.open && p.y > ex.tiles[0][1] + 0.3) { finish(g, 'salida'); return; }
  // Escaleras.
  if (!p.hidden && g.stairCd <= 0) for (const s of f.stairs) if (Math.hypot(s.x + 0.5 - p.x, s.y + 0.5 - p.y) < 0.75) { takeStairs(g, s); break; }
  // Juntar cosas.
  for (const it of g.items) {
    if (it.taken || it.floor !== g.floor || p.hidden || !itemReady(g, it) || Math.hypot(it.x - p.x, it.y - p.y) > 0.75) continue;
    it.taken = true;
    if (it.doc) addDoc(g, it.doc);
    else if (it.item) { giveItem(g, it.item, it.n); say(g, `Encontraste: ${ITEMS[it.item].name}${it.n > 1 ? ` ×${it.n}` : ''}`, 2.6); g.events.push({ type: 'pickup', item: it.item }); }
    g.events.push({ type: 'save' });
    updateProgress(g);
  }
  enterRoom(g);
  updateThreats(g, dt);
  updateDirector(g, dt);
  updateProjs(g, dt);
  for (const n of g.noise) n.t -= dt;
  g.noise = g.noise.filter(n => n.t > 0);
}
function takeStairs(g: Game, s: Stair) {
  const here = g.world.rooms[roomAt(curFloor(g), g.p.x, g.p.y)]?.id;
  if (s.lock && !lockOk(g, s.lock, here)) { if (!g.msg || g.msg.text !== lockText(s.lock)) { say(g, lockText(s.lock)); g.events.push({ type: 'locked' }); } g.stairCd = 1.2; return; }
  const to = g.world.floors[s.to.floor];
  g.floor = s.to.floor; g.stairCd = 1.3 + STAIR_FX_HOLD;
  g.stairFx = s.kind === 'ladder' ? null : { up: s.up, t: 0 };
  // Llegar al lado de la escalera, no encima.
  let best: [number, number] = [s.to.x + 0.5, s.to.y + 0.5];
  for (const [dx, dy] of [[0, -1.3], [0, 1.3], [1.3, 0], [-1.3, 0], [0, -2], [0, 2]] as [number, number][]) { const x = s.to.x + 0.5 + dx, y = s.to.y + 0.5 + dy; if (!solidAt(to, x, y) && !solidAt(to, x - 0.3, y) && !solidAt(to, x + 0.3, y)) { best = [x, y]; break; } }
  [g.p.x, g.p.y] = best;
  g.room = -1; g.projs = []; g.apparitions = [];
  for (const t of g.threats) if (!t.scripted && t.kind !== 'estatua' && t.kind !== 'velado') t.gone = true; // no te siguen por la escalera
  g.events.push({ type: 'stairs' }, { type: 'floor' });
  say(g, to.name, 2.5);
  enterRoom(g);
}
export function floorMat(g: Game) {
  const r = g.world.rooms[g.room];
  if (!r) return 'wood';
  if (['hall', 'gallery', 'landing', 'ballroom'].includes(r.kind)) return 'marble';
  if (['chapel', 'cellar', 'boiler', 'crypt', 'catacomb', 'ossuary', 'riddle', 'ritual', 'portal'].includes(r.kind) || r.floor === 'sot' || r.floor === 'cat') return 'stone';
  if (['bath', 'kitchen', 'greenhouse'].includes(r.kind)) return 'tile';
  if (r.kind === 'garden') return 'grass';
  if (['master', 'office'].includes(r.kind)) return 'carpet';
  return 'wood';
}
function updateProjs(g: Game, dt: number) {
  const f = curFloor(g);
  for (const pr of g.projs) {
    pr.t += dt;
    const nx = pr.x + pr.vx * dt, ny = pr.y + pr.vy * dt;
    let boom = pr.t >= pr.life || solidAt(f, nx, ny + 0.3);
    if (pr.kind === 'water') {
      for (const t of g.threats) if (!t.gone && t.floor === g.floor && Math.hypot(t.x - nx, t.y - (t.kind === 'velado' ? 1.4 : 0.5) - ny) < (t.kind === 'velado' ? 1.6 : 0.8)) boom = true;
      if (boom) {
        for (const t of g.threats) {
          if (t.gone || t.floor !== g.floor) continue;
          const d = Math.hypot(t.x - nx, t.y - (t.kind === 'velado' ? 1.4 : 0.5) - ny);
          if (d < (t.kind === 'velado' ? 2.3 : 1.6)) { if (t.kind === 'velado') repel(g, t, 3); else if (t.kind !== 'presencia') banish(g, t); }
        }
        for (let k = 0; k < 12; k++) g.puffs.push({ kind: 'splash', x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, t: 0, life: 0.45 });
        g.events.push({ type: 'splash' });
      }
    } else if (!g.p.hidden && Math.hypot(g.p.x - nx, g.p.y - 0.4 - ny) < 0.6 && g.p.inv <= 0) { boom = true; hurtPlayer(g, 14, pr.vx / 5, pr.vy / 5); }
    if (boom) pr.life = -1; else { pr.x = nx; pr.y = ny; }
  }
  g.projs = g.projs.filter(p => p.life > 0);
}
export function banish(g: Game, t: Threat) {
  if (t.kind === 'estatua') { t.stun = 25; t.state = 'frozen'; t.hurt = 0.3; return; }
  t.gone = true;
  for (let k = 0; k < 16; k++) g.puffs.push({ kind: 'smoke', x: t.x, y: t.y - 0.6, vx: (Math.random() - 0.5) * 3, vy: -0.5 - Math.random() * 2, t: 0, life: 1 + Math.random() });
}
// La única forma de estar a salvo es esconderse (debajo de una cama, en un armario, detrás de una cortina,
// bajo un escritorio...): escondido, ni fantasmas ni demonios te ven ni te lastiman. A oscuras y quieto, sí.
export function hurtPlayer(g: Game, n: number, dx: number, dy: number) {
  const p = g.p;
  if (p.hidden) return;
  p.hp = Math.max(0, p.hp - n); p.inv = 2; p.kx = dx * 6; p.ky = dy * 6; g.flash = 0.6; g.shake = Math.max(g.shake, 0.45);
  g.events.push({ type: 'hurt' });
  if (p.hp <= 0) { g.phase = 'dead'; g.deaths++; g.events.push({ type: 'dead' }); }
}

// Volver al último lugar seguro.
export function respawn(g: Game) {
  const p = g.p;
  if (p.hidden) unhide(g);
  g.floor = g.checkpoint.floor; p.x = g.checkpoint.x; p.y = g.checkpoint.y; p.hp = MAX_HP; p.inv = 2; p.kx = p.ky = 0;
  if (g.mode === 'normal' && !g.flags.has('final')) g.clock = Math.min(ECLIPSE - 5, g.clock + DEATH_MINUTES);
  for (const t of g.threats) if (t.kind !== 'estatua') { t.gone = true; t.bye = true; }
  g.threats = g.threats.filter(t => !t.gone);
  if (g.flags.has('jefe') && !g.flags.has('portal_cerrado')) { g.flags.delete('jefe'); for (const s of ['sello_1', 'sello_2', 'sello_3']) g.flags.delete(`usado_${s}`); }
  if (!(g.light.type && g.light.left > 0) && !available(g.inv, g.light).length) { g.inv.vela_peq = 1; autoLight(g, true); }
  g.projs = []; g.room = -1; g.phase = 'play'; g.dir.tension = 0; g.dir.nextT = g.time + 40;
  say(g, g.mode === 'normal' && !g.flags.has('final') ? `Te despertaste en un lugar seguro. Pasaron ${DEATH_MINUTES} minutos...` : 'Te despertaste en un lugar seguro.', 4);
  enterRoom(g);
}

export const takeEvents = (g: Game) => g.events.splice(0, g.events.length);
export const DOC_TOTAL = Object.keys(DOCS).length;
export { ENDINGS, FURN, WALL };

// ── Guardar y seguir otro día.
export const SAVE_KEY = 'escritorio-personal-juegos:mansion-partida-2';
export const OLD_SAVE_KEY = 'escritorio-personal-juegos:mansion-partida';
export interface Save {
  v: 2; mode: Mode; floor: FloorId; flags: string[]; docs: string[]; inv: Record<string, number>; taken: number[]; doors: number[];
  cp: { floor: FloorId; x: number; y: number }; clock: number; cb?: number; time: number; hp: number; light: LightState; candles: Game['candles'];
  explored: number[]; evidence: string[]; journal: Game['journal']; deaths: number; chapter: number; npcGone: string[];
  pos?: { floor: FloorId; x: number; y: number; face: Game['p']['face'] };
}
export function toSave(g: Game): Save {
  return {
    v: 2, pos: { floor: g.floor, x: g.p.hideAt?.[0] ?? g.p.x, y: g.p.hideAt?.[1] ?? g.p.y, face: g.p.face }, mode: g.mode, floor: g.checkpoint.floor, flags: [...g.flags], docs: [...g.docs], inv: { ...g.inv }, taken: g.items.filter(i => i.taken).map(i => i.i),
    doors: g.world.doors.filter(d => d.open).map(d => d.idx), cp: g.checkpoint, clock: g.clock, cb: CLOCK_START, time: g.time, hp: g.p.hp,
    light: JSON.parse(JSON.stringify(g.light)), candles: g.candles, explored: [...g.explored], evidence: g.evidence, journal: g.journal.slice(0, 60),
    deaths: g.deaths, chapter: g.chapter, npcGone: g.npcs.filter(n => n.gone).map(n => n.id),
  };
}
export function fromSave(s: Save, reduce = false): Game {
  const g = newGame(s.mode, reduce);
  g.flags = new Set(s.flags); g.docs = new Set(s.docs); g.inv = { ...s.inv }; g.evidence = s.evidence ?? []; g.journal = s.journal ?? [];
  for (const i of s.taken) if (g.items[i]) g.items[i].taken = true;
  for (const d of g.world.doors) if (s.doors.includes(d.idx) !== d.open) setDoor(g, d, s.doors.includes(d.idx));
  g.floor = s.cp.floor; g.p.x = s.cp.x; g.p.y = s.cp.y; g.checkpoint = s.cp; g.clock = Math.max(0, s.clock + ((s.cb ?? 23) - CLOCK_START) * 60); g.time = s.time; // misma hora del reloj aunque cambie la hora de inicio g.p.hp = Math.max(40, s.hp);
  g.light = { ...s.light, gutter: 0 }; g.candles = s.candles ?? [];
  g.explored = new Set(s.explored); g.deaths = s.deaths; g.chapter = s.chapter;
  for (const id of s.npcGone ?? []) { const n = g.npcs.find(c => c.id === id); if (n) n.gone = true; }
  if (g.flags.has('jefe') && !g.flags.has('portal_cerrado')) { g.flags.delete('jefe'); for (const x of ['sello_1', 'sello_2', 'sello_3']) g.flags.delete(`usado_${x}`); }
  // Se retoma justo donde se guardó (salvo en medio de la pelea final: ahí, desde el último lugar seguro).
  if (s.pos && !s.flags.includes('jefe') && g.world.floors[s.pos.floor]) { g.floor = s.pos.floor; g.p.x = s.pos.x; g.p.y = s.pos.y; g.p.face = s.pos.face ?? 'down'; }
  g.threats = []; placeStatues(g); g.salidaT = 99; if (g.flags.has('portal_cerrado')) g.flags.add('salida_lista');
  g.events = []; g.room = -1; g.phase = 'play'; enterRoom(g); g.events = [];
  return g;
}
