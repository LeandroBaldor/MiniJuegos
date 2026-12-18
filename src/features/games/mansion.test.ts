import { describe, expect, it } from 'vitest';
import { FLOORS, PLACES, DOORS, type FloorId } from './mansionData';
import { DOOR, FLOOR, buildWorld } from './mansionWorld';
import { CHAPTERS, DIALOG, DOCS, ENTRY, EVIDENCE, ITEMS, currentChapter } from './mansionStory';
import {
  choose, nearThing, npcVisible, closeDialog, closeDoc, dialogOptions, fromSave, hide, interact, lockOk, newGame, respawn, startDialog, step, toSave, tryDoor, view, finish,
  SPEED, type Game,
} from './mansion';
import { LIGHTS } from './mansionLight';
import { PRIMER_AVISO, STATS, makeThreat, spawnThreat, updateDirector, updateThreats } from './mansionThreats';

const idle = { up: false, down: false, left: false, right: false, run: false };

// ¿A qué casilleros se puede llegar caminando desde donde está el jugador, con las llaves que tiene?
function reachable(g: Game) {
  const seen = new Set<string>(), q: [FloorId, number, number][] = [[g.floor, Math.floor(g.p.x), Math.floor(g.p.y)]];
  const key = (f: string, x: number, y: number) => `${f}:${x},${y}`;
  seen.add(key(...q[0]));
  while (q.length) {
    const [fl, x, y] = q.pop()!, f = g.world.floors[fl];
    const here = g.world.rooms[f.room[y * f.w + x]]?.id;
    const go = (nf: FloorId, nx: number, ny: number) => { const k = key(nf, nx, ny); if (!seen.has(k)) { seen.add(k); q.push([nf, nx, ny]); } };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, t = f.tiles[ny * f.w + nx];
      if (t === FLOOR) go(fl, nx, ny);
      else if (t === DOOR) {
        const d = f.doors.find(dd => dd.tiles.some(([a, b]) => a === nx && b === ny))!;
        const ok = !d.lock || g.flags.has(`abierta_${d.idx}`) || ('oneway' in d.lock ? here === d.lock.oneway || (d.lock.oneway === 'p1:c' && g.flags.has('ines_abre')) : lockOk(g, d.lock, here));
        if (ok && !d.exit) go(fl, nx, ny);
      }
    }
    for (const s of f.stairs) if (s.x === x && s.y === y && lockOk(g, s.lock, here)) go(s.to.floor, s.to.x, s.to.y);
  }
  return (fl: FloorId, x: number, y: number) => seen.has(key(fl, Math.floor(x), Math.floor(y)));
}
function goTo(g: Game, fl: FloorId, x: number, y: number, what: string) {
  expect(reachable(g)(fl, x, y), `no se llega a ${what}`).toBe(true);
  g.p.hidden = null; g.p.hideAt = null;
  g.floor = fl; g.p.x = Math.floor(x) + 0.5; g.p.y = Math.floor(y) + 0.5; g.room = -1;
  step(g, idle, 0.016); if (g.phase === 'doc') closeDoc(g);
}
function goRoom(g: Game, id: string) {
  const r = g.world.roomById[id], can = reachable(g);
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (can(r.floor, x, y)) { goTo(g, r.floor, x, y, id); return; }
  throw new Error(`no se llega a ${id}`);
}
function grab(g: Game, id: string) {
  const it = g.items.find(i => (i.item === id || i.doc === id) && !i.taken)!;
  expect(it, id).toBeTruthy();
  step(g, idle, 0.016); // que el juego registre el capítulo actual
  goTo(g, it.floor, it.x, it.y, id);
  expect(it.taken, id).toBe(true);
}
function talk(g: Game, who: string, ...labels: string[]) {
  const n = g.npcs.find(c => c.id === who)!;
  goTo(g, n.floor, n.x, n.y + 1, who);
  g.p.x = n.x; g.p.y = n.y + 1;
  startDialog(g, who);
  for (const l of labels) pick(g, l);
  if (g.phase === 'dialog') closeDialog(g);
  if (g.phase === 'doc') closeDoc(g);
}
function pick(g: Game, label: string) {
  const i = dialogOptions(g).findIndex(o => o.label.startsWith(label));
  expect(i, `opción ${label} en ${g.dialog}`).toBeGreaterThanOrEqual(0);
  choose(g, i);
  if (g.phase === 'doc') closeDoc(g);
}
function useThing(g: Game, id: string, ...labels: string[]) {
  const f = Object.values(g.world.floors).find(fl => fl.things.some(t => t.id === id))!, t = f.things.find(x => x.id === id)!;
  goTo(g, f.id, t.x, t.y, id);
  interact(g);
  for (const l of labels) pick(g, l);
  if (g.phase === 'dialog') closeDialog(g);
  if (g.phase === 'doc') closeDoc(g);
}
function open(g: Game, a: string, b: string) {
  const d = g.world.doors.find(x => (g.world.rooms[x.a].id === a && g.world.rooms[x.b].id === b) || (g.world.rooms[x.a].id === b && g.world.rooms[x.b].id === a))!;
  const f = g.world.floors[d.floor], r = g.world.roomById[a];
  // Pararse al lado de la puerta, del lado del cuarto a.
  for (const [x, y] of d.tiles) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (f.room[(y + dy) * f.w + x + dx] === r.idx && f.tiles[(y + dy) * f.w + x + dx] === FLOOR) { goTo(g, d.floor, x + dx, y + dy, `${a}→${b}`); tryDoor(g, d); if (g.phase !== 'play') return d; expect(d.open, `puerta ${a}-${b}`).toBe(true); return d; }
  throw new Error(`sin lugar al lado de ${a}-${b}`);
}

describe('Otros Mundos 1: La Mansión Embrujada', () => {
  it('la mansión tiene 6 pisos y todos los lugares pedidos', () => {
    const w = buildWorld();
    expect(Object.keys(w.floors)).toEqual(['pb', 'p1', 'p2', 'sot', 'cat', 'rit']);
    const kinds = (k: string) => w.rooms.filter(r => r.kind === k).length;
    expect(kinds('guest')).toBe(18); expect(kinds('bath')).toBe(18); expect(kinds('gallery')).toBe(2); expect(kinds('service')).toBe(3);
    for (const k of ['music', 'garden', 'games', 'library', 'dining', 'kitchen', 'ballroom', 'office', 'master', 'chapel', 'greenhouse', 'cellar', 'archive', 'lab', 'crypt', 'ritual', 'portal']) expect(kinds(k), k).toBe(1);
    expect(w.rooms.find(r => r.kind === 'hall')!.name).toBe('Vestíbulo principal');
    // Cada baño se abre desde su habitación.
    for (const b of w.rooms.filter(r => r.kind === 'bath')) expect(w.doors.some(d => (d.a === b.idx || d.b === b.idx) && [w.rooms[d.a], w.rooms[d.b]].some(r => r.kind === 'guest' && r.n === b.n)), b.name).toBe(true);
    // Un solo piano, en el salón de música; billar y ajedrez solo en el salón de juegos.
    const things = Object.values(w.floors).flatMap(f => f.things);
    expect(things.filter(t => t.kind === 'piano').map(t => w.rooms[t.room].kind)).toEqual(['music']);
    expect(Object.values(w.floors).flatMap(f => f.furn).filter(fu => fu.kind === 'billiard').map(fu => w.rooms[fu.room].kind)).toEqual(['games']);
    // Las galerías: solo pinturas, esculturas y decoración.
    for (const fu of Object.values(w.floors).flatMap(f => f.furn).filter(fu => w.rooms[fu.room].kind === 'gallery')) expect(['painting', 'portrait', 'sculpture', 'candelabra', 'bench', 'runner', 'cobweb', 'blood', 'dust']).toContain(fu.kind);
    expect(DOORS.length).toBeGreaterThan(90);
  });

  it('con todas las puertas abiertas se llega a todos los cuartos de todos los pisos', () => {
    const g = newGame('tranquilo');
    for (const d of g.world.doors) g.flags.add(`abierta_${d.idx}`);
    g.flags.add('acertijo_resuelto'); g.flags.add('archivo_encontrado'); g.inv.llave_sotano = 1;
    const can = reachable(g);
    for (const r of g.world.rooms) {
      let ok = false;
      for (let y = r.y0; y <= r.y1 && !ok; y++) for (let x = r.x0; x <= r.x1 && !ok; x++) ok = can(r.floor, x, y);
      expect(ok, r.id).toBe(true);
    }
  });

  it('ninguna llave está adentro del cuarto que abre (salvo la de la habitación donde despertás)', () => {
    const w = buildWorld();
    for (const d of DOORS) if (d.lock && 'key' in d.lock) {
      const k = d.lock.key; if (k === 'llave_7') continue;
      for (const p of PLACES.filter(pl => pl.item === k)) expect([d.a, d.b].filter(r => w.roomById[r].kind !== 'corridor')).not.toContain(p.room);
    }
    for (const id of Object.keys(ITEMS)) if (id.startsWith('llave_') && !['llave_ala_este', 'llave_ala_oeste', 'llave_servicio', 'llave_jardin', 'llave_laboratorio', 'llave_3'].includes(id)) expect(PLACES.some(p => p.item === id), id).toBe(true);
  });

  it('los diálogos y documentos están bien armados', () => {
    for (const [id, n] of Object.entries(DIALOG)) for (const o of n.options) if (o.next) expect(DIALOG[o.next], `${id} → ${o.next}`).toBeTruthy();
    for (const list of Object.values(ENTRY)) for (const e of list) expect(DIALOG[e.node], e.node).toBeTruthy();
    for (const p of PLACES) if (p.doc) expect(DOCS[p.doc], p.doc).toBeTruthy(); else expect(ITEMS[p.item!], p.item).toBeTruthy();
  });

  it('la historia completa se puede jugar caminando de verdad, capítulo por capítulo (hasta salir por la puerta)', () => {
    const g = newGame('tranquilo');
    // Capítulo I.
    grab(g, 'vela_peq'); grab(g, 'llave_7'); grab(g, 'nota_inicial');
    expect(g.light.type).toBe('vela_peq');
    open(g, 'p1:g', 'p1:x');
    talk(g, 'ambrosio', '¿Desde cuándo?', '¿Qué hago?', 'Voy.');
    expect(g.threats.some(t => t.kind === 'presencia')).toBe(true);
    const wardrobe = g.world.floors.p1.furn.find(f => f.hide && g.world.rooms[f.room].id === 'p1:g')!;
    const can = reachable(g); let spotH: [number, number] | null = null;
    for (let y = wardrobe.y - 1; y <= wardrobe.y + wardrobe.h && !spotH; y++) for (let x = wardrobe.x - 1; x <= wardrobe.x + wardrobe.w; x++) if (can('p1', x, y)) { spotH = [x, y]; break; }
    goTo(g, 'p1', spotH![0], spotH![1], 'armario'); hide(g, wardrobe);
    for (let k = 0; k < 120 && !g.flags.has('escondido'); k++) step(g, idle, 0.05);
    expect(g.flags.has('escondido')).toBe(true);
    talk(g, 'ambrosio');
    expect(g.inv.llave_ala_oeste).toBe(1); expect(g.inv.crucifijo).toBe(1);
    expect(currentChapter(view(g))?.id).toBe('c2');
    // Capítulo II.
    grab(g, 'llave_6'); open(g, 'p1:x', 'p1:f'); grab(g, 'llave_8'); open(g, 'p1:x', 'p1:h'); grab(g, 'llave_9'); open(g, 'p1:x', 'p1:i');
    useThing(g, 'simbolo_1', 'Anotarlo'); grab(g, 'llave_10'); open(g, 'p1:x', 'p1:j'); grab(g, 'llave_1');
    open(g, 'p1:n', 'p1:w');
    const ines = open(g, 'p1:w', 'p1:c'); expect(g.dialog).toBe('ines_puerta'); pick(g, 'Me desperté'); pick(g, 'Entrar'); expect(ines.open).toBe(true);
    talk(g, 'ines'); expect(g.inv.llave_ala_este).toBe(1);
    talk(g, 'funes', 'Nos vemos'); talk(g, 'matilde', '¿Qué canción');
    open(g, 'p1:w', 'p1:a'); useThing(g, 'simbolo_2', 'Anotarlo'); grab(g, 'llave_4'); open(g, 'p1:w', 'p1:d'); useThing(g, 'simbolo_3', 'Anotarlo');
    expect(currentChapter(view(g))?.id).toBe('c3');
    // Capítulo III.
    grab(g, 'llave_biblioteca'); open(g, 'pb:w', 'pb:L'); talk(g, 'bartolome', '¿Qué hay'); expect(g.inv.llave_servicio).toBe(1);
    open(g, 'p1:s', 'p1:S'); grab(g, 'partitura'); talk(g, 'lieder');
    useThing(g, 'piano', 'MI', 'SOL', 'LA', 'SOL', 'MI', 'RE', 'Tomarla'); expect(g.inv.llave_jardin).toBe(1);
    grab(g, 'dibujo_elena'); open(g, 'pb:p', 'pb:G'); useThing(g, 'estatuas', 'La de la luna', 'La del ojo', 'La de la llave', 'La del velo', 'Tomarlo'); expect(g.inv.sello_1).toBe(1);
    expect(currentChapter(view(g))?.id).toBe('c4');
    // Capítulo IV.
    useThing(g, 'estante', 'La Divina Comedia: Infierno', 'Bien'); grab(g, 'registro_orden'); grab(g, 'manuscrito_copia');
    useThing(g, 'retratos', 'Edmundo', 'Leonor', 'Elena', 'La familia', 'Tomarlo'); expect(g.inv.foto_1).toBe(1);
    talk(g, 'funes', 'Usted está en el registro'); expect(g.inv.llave_laboratorio).toBe(1);
    grab(g, 'bestiario'); useThing(g, 'ajedrez', 'Torre a e8', 'Tomarlo'); expect(g.inv.sello_2).toBe(1);
    expect(currentChapter(view(g))?.id).toBe('c5');
    // Capítulo V.
    open(g, 'pb:s', 'pb:3'); grab(g, 'llave_11'); open(g, 'p2:w', 'p2:a'); grab(g, 'llave_12'); open(g, 'p2:w', 'p2:b'); grab(g, 'llave_13'); open(g, 'p2:w', 'p2:c'); grab(g, 'foto_2');
    open(g, 'p2:n', 'p2:X'); grab(g, 'foto_3');
    expect(g.flags.has('rec_foto')).toBe(true); expect(g.inv.fotografia).toBe(1);
    grab(g, 'llave_despacho'); open(g, 'p1:n', 'p1:O'); grab(g, 'arbol_genealogico');
    useThing(g, 'fonografo', 'Darle cuerda', '...');
    expect(currentChapter(view(g))?.id).toBe('c6');
    // Capítulo VI: el Libro del Velo, en la tumba vacía de Edmundo.
    grab(g, 'llave_capilla'); open(g, 'pb:p', 'pb:C'); talk(g, 'ignacio', '¿Y las almas'); grab(g, 'llave_sotano');
    grab(g, 'llave_cripta');
    goRoom(g, 'sot:S');
    const cripta = g.world.roomById['cat:Y']; goTo(g, 'cat', (cripta.x0 + cripta.x1) / 2, (cripta.y0 + cripta.y1) / 2, 'catacumbas');
    open(g, 'cat:c', 'cat:R'); useThing(g, 'tumba', 'Mirar adentro', 'Abrir el libro', 'Guardarlo');
    expect(g.inv.libro).toBe(1); expect(g.docs.has('libro_velo')).toBe(true);
    grab(g, 'llave_ceremonial');
    expect(currentChapter(view(g))?.id).toBe('c7');
    // Capítulo VII: las tres palabras (agua, juego, piedra).
    grab(g, 'anillo'); talk(g, 'leonor', 'Acá está tu anillo');
    goTo(g, 'cat', (cripta.x0 + cripta.x1) / 2, (cripta.y0 + cripta.y1) / 2, 'catacumbas');
    useThing(g, 'acertijo', 'La memoria', 'Bien');
    expect(view(g).seals).toBe(3);
    expect(currentChapter(view(g))?.id).toBe('c8');
    // Capítulo VIII: la cámara del portal, las palabras en orden y la puerta de SALIDA.
    const rit = g.world.roomById['rit:E']; goTo(g, 'rit', (rit.x0 + rit.x1) / 2, rit.y0, 'nivel del ritual');
    goRoom(g, 'rit:T'); expect(g.dialog).toBe('vision_forzada'); pick(g, 'Cerrar los ojos'); pick(g, '...'); expect(g.flags.has('rec_vision')).toBe(true);
    open(g, 'rit:T', 'rit:P');
    goRoom(g, 'rit:P'); expect(g.dialog).toBe('velado_habla'); pick(g, 'Ella no va a volver'); pick(g, '¡Correr');
    expect(g.threats.some(t => t.kind === 'velado' && t.state === 'chase')).toBe(true);
    g.p.inv = 999; // en la prueba no lo lastiman
    useThing(g, 'portal', 'Decir VELO', 'Decir MEMORIA', 'Decir SILENCIO', '...');
    expect(g.flags.has('portal_cerrado')).toBe(true); expect(g.phase).toBe('play');
    expect(g.threats.some(t => t.kind === 'velado' && !t.gone)).toBe(false);
    expect(g.threats.filter(t => !t.gone && t.kind !== 'estatua').length).toBe(1); // de a uno: El Destructor
    for (let k = 0; k < 220; k++) { step(g, idle, 0.05); g.p.inv = 999; } // la puerta se abre sola
    const door = g.world.floors.rit.things.find(t => t.kind === 'portal')!;
    goTo(g, 'rit', door.x + 0.5, door.y + 0.3, 'la puerta de salida');
    g.p.x = door.x + 0.5; g.p.y = door.y + 0.3; step(g, idle, 0.05);
    expect(g.phase).toBe('end'); expect(g.ending).toBe('salida');
    expect(CHAPTERS.every(c => c.objectives.length > 0)).toBe(true);
  });

  it('nada dice que Demian es la Voz antes de la visión del final (y después sí)', () => {
    const SPOIL = /Arce|eras vos|sos vos|fuiste vos|Fuiste vos|tu cara|tu propia cara|Era usted|Lo vi a usted|D\. A\./;
    const AFTER = new Set(['vision', 'velado_habla', 'velado_furia', 'cierre_ok']);
    const g = newGame('tranquilo');
    // Todo lo que se puede saber antes de la visión: todas las notas, todos los objetos y banderas, menos el recuerdo final.
    for (const d of Object.keys(DOCS)) if (d !== 'vision') g.docs.add(d);
    for (const f of ['rec_grabacion', 'rec_foto', 'rec_retrato', 'funes_confeso', 'piano_ok', 'estatuas_ok', 'pasaje_biblioteca', 'cuerpo_hallado', 'mentira_cornelio', 'tumba_vista']) g.flags.add(f);
    g.inv.libro = 1;
    const v = view(g), text = (n: { text: unknown }) => typeof n.text === 'function' ? n.text(v) : String(n.text);
    for (const [id, n] of Object.entries(DIALOG)) if (!AFTER.has(id)) expect(text(n), id).not.toMatch(SPOIL);
    for (const [id, d] of Object.entries(DOCS)) if (id !== 'vision') expect(d.text, id).not.toMatch(SPOIL);
    for (const [id, t] of Object.entries(EVIDENCE)) if (id !== 'vision') expect(t, id).not.toMatch(SPOIL);
    // Después de recordar, las personas lo dicen.
    g.flags.add('rec_vision'); const v2 = view(g);
    expect((DIALOG.amb_quien.text as (x: typeof v2) => string)(v2)).toMatch(/Arce/);
    expect((DIALOG.aurora_voz.text as (x: typeof v2) => string)(v2)).toMatch(/fuiste vos/);
  });

  it('cada persona tiene 3 preguntas para hacer, y se puede volver a las otras', () => {
    for (const hub of ['amb_menu', 'ines_hola', 'ines_despues', 'funes_hola', 'funes_menu', 'matilde_hola', 'matilde_despues', 'cor_menu', 'bar_hola', 'bar_despues', 'teo_hola', 'teo_despues', 'elena_hola', 'elena_menu', 'leonor_hola', 'leonor_otra', 'lieder_hola', 'lieder_otra', 'ignacio_hola', 'ignacio_otra', 'ofelia_hola', 'ofelia_otra', 'aurora_hola', 'aurora_menu', 'rawson_hola', 'rawson_menu']) {
      const g = newGame('tranquilo'); g.phase = 'dialog'; g.dialog = hub;
      const qs = dialogOptions(g).filter(o => o.next && !/^(Acá está|Leí el informe|Descanse|Me quedé sin luz)/.test(o.label));
      expect(qs.length, hub).toBe(3);
      for (const q of qs) expect(DIALOG[q.next!].options.some(o => o.next === hub || o.label === 'Irse.' || o.next?.endsWith('_menu')), `${hub} → ${q.next}`).toBe(true);
    }
  });

  it('el portal pide el libro, las tres palabras y el orden correcto', () => {
    const g = newGame('tranquilo');
    const node = () => { startDialog(g, 'portal'); const n = g.dialog; return n; };
    expect(node()).toBe('portal_sinlibro'); closeDialog(g);
    g.inv.libro = 1; g.inv.sello_1 = 1; expect(node()).toBe('portal_faltan'); closeDialog(g);
    g.inv.sello_2 = 1; g.inv.sello_3 = 1; expect(node()).toBe('portal');
    pick(g, 'Decir SILENCIO'); pick(g, 'Decir VELO'); pick(g, 'Decir MEMORIA');
    expect(g.dialog).toBe('cierre_mal'); expect(g.flags.has('portal_cerrado')).toBe(false); closeDialog(g);
    const hp = g.p.hp; startDialog(g, 'portal'); pick(g, 'Leer el libro tal como está escrito'); expect(g.p.hp).toBeLessThan(hp); closeDialog(g);
    startDialog(g, 'portal'); pick(g, 'Decir VELO'); pick(g, 'Decir MEMORIA'); pick(g, 'Decir SILENCIO'); pick(g, '...');
    expect(g.flags.has('portal_cerrado')).toBe(true);
    startDialog(g, 'portal'); expect(g.dialog).toBe('puerta_abriendose'); closeDialog(g);
    for (let k = 0; k < 220; k++) { step(g, idle, 0.05); g.p.inv = 999; }
    startDialog(g, 'portal'); expect(g.dialog).toBe('puerta_salida'); pick(g, '¡Salir');
    expect(g.phase).toBe('end'); expect(g.ending).toBe('salida');
    const h = newGame('tranquilo'); finish(h, 'eclipse'); expect(h.ending).toBe('eclipse');
  });

  it('la luz se gasta, se apaga de a poco y se cambia sola a la próxima fuente', () => {
    const g = newGame('tranquilo');
    grab(g, 'vela_peq'); g.inv.fosforo = 2;
    expect(g.light.type).toBe('vela_peq');
    for (let k = 0; k < Math.ceil(LIGHTS.vela_peq.dur / 0.5) + 2; k++) step(g, idle, 0.5);
    expect(g.light.type).toBe('fosforo');
  });

  it('guarda y retoma la partida (y la partida vieja de Mansión Umbral no se mezcla)', () => {
    const g = newGame('normal');
    grab(g, 'vela_peq'); grab(g, 'llave_7'); open(g, 'p1:g', 'p1:x'); g.flags.add('hablo_ambrosio'); g.checkpoint = { floor: 'p1', x: g.p.x, y: g.p.y };
    const h = fromSave(JSON.parse(JSON.stringify(toSave(g))));
    expect(h.inv.llave_7).toBe(1); expect(h.flags.has('hablo_ambrosio')).toBe(true); expect(h.world.doors.find(d => g.world.rooms[d.b].id === 'p1:g')!.open).toBe(true);
    expect(h.items.find(i => i.item === 'vela_peq')!.taken).toBe(true); expect(h.light.type).toBe('vela_peq');
    expect(toSave(h).v).toBe(2);
    // Se retoma en el mismo lugar donde se guardó (no en el último lugar seguro).
    const r = g.world.roomById['p1:x']; g.p.x = (r.x0 + r.x1) / 2; g.p.y = (r.y0 + r.y1) / 2;
    const k = fromSave(JSON.parse(JSON.stringify(toSave(g))));
    expect([k.floor, k.p.x, k.p.y]).toEqual(['p1', g.p.x, g.p.y]);
  });

  it('nada de un capítulo posterior se puede hacer antes', () => {
    const g = newGame('tranquilo'); g.phase = 'play';
    const spot = (id: string) => g.items.find(i => i.item === id || i.doc === id)!;
    const it = spot('llave_capilla'); g.floor = it.floor; g.p.x = it.x; g.p.y = it.y; step(g, idle, 0.05);
    expect(g.inv.llave_capilla ?? 0).toBe(0); // capítulo I: no aparece
    const th = g.world.floors.pb.things.find(t => t.id === 'piano')!; g.floor = 'pb'; g.p.x = th.x + 0.5; g.p.y = th.y + 1.2;
    expect(nearThing(g)?.kind === 'thing' && nearThing(g)?.kind === 'thing' ? (nearThing(g) as { thing: { id: string } }).thing.id : null).not.toBe('piano');
    expect(npcVisible(g, g.npcs.find(n => n.id === 'ines')!)).toBe(false);
    g.chapter = 5; g.floor = it.floor; g.p.x = it.x; g.p.y = it.y; step(g, idle, 0.05);
    expect(g.inv.llave_capilla).toBe(1);
  });

  it('aparecen de a uno, con aviso antes, y van variando', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 4;
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.dir.envT = 1e9; g.p.inv = 1e9; const kinds: string[] = []; let maxActive = 0, warned = 0;
    for (let k = 0; k < 30 * 60 * 4; k++) {
      g.dir.tension = 90; g.time += 0.25; const before = g.dir.pending; updateDirector(g, 0.25); updateThreats(g, 0.25);
      if (!before && g.dir.pending) { warned++; expect(g.msg?.text.length).toBeGreaterThan(30); }
      const act = g.threats.filter(t => !t.gone && t.kind !== 'estatua');
      maxActive = Math.max(maxActive, act.length);
      for (const t of act) if (!kinds.length || kinds[kinds.length - 1] !== `${t.id}`) { if (!kinds.includes(`${t.id}`)) kinds.push(`${t.id}`, t.kind); }
      g.p.hp = 100; if (g.phase !== 'play') g.phase = 'play';
    }
    const ks = kinds.filter((_, i) => i % 2 === 1);
    expect(maxActive).toBe(1); // nunca dos a la vez
    expect(ks.length).toBeLessThanOrEqual(warned); expect(ks.length).toBeGreaterThanOrEqual(warned - 2); // cada uno con su aviso (el último puede no haber llegado)
    expect(ks.length).toBeGreaterThan(5);
    for (let i = 1; i < ks.length; i++) if (ks[i] !== 'fantasma' && ks[i] !== 'consumido') expect(ks[i]).not.toBe(ks[i - 1]); // no se repite el mismo seguido
    expect(new Set(ks).size).toBeGreaterThan(2);
  });

  it('el aviso sale 5 segundos antes y siempre hay un cartel cuando se va', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 3;
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.dir.envT = 1e9; g.dir.nextT = 0; g.dir.ghostT = 0; g.p.inv = 1e9;
    let t0 = -1, spawnAt = -1;
    for (let k = 0; k < 20 * 4 && spawnAt < 0; k++) {
      g.time += 0.25; updateDirector(g, 0.25);
      if (t0 < 0 && g.dir.pending) t0 = g.time;
      if (g.threats.some(t => t.kind === 'fantasma')) spawnAt = g.time;
    }
    expect(spawnAt - t0).toBeGreaterThanOrEqual(5);
    g.p.hidden = g.world.floors.p1.furn.find(f => f.hide)!; g.p.hideAt = [g.p.x, g.p.y]; // escondido unos segundos: se va
    for (let k = 0; k < 10 * 20 && g.threats.some(t => t.kind === 'fantasma'); k++) { g.time += 0.05; updateThreats(g, 0.05); }
    expect(g.threats.some(t => t.kind === 'fantasma')).toBe(false);
    expect(g.msg?.text).toMatch(/fantasma/i); // el cartel de que se fue
  });

  it('los fantasmas que buscan no tiemblan: no cambian de destino en cada cuadro ni se dan vuelta todo el tiempo', () => {
    const g = newGame('tranquilo'); g.phase = 'play';
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 4.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    const t = makeThreat(g, 'fantasma', 'p1', g.p.x + 2, g.p.y); g.threats = [t];
    t.state = 'search'; t.stateT = 0.3; t.lastSeen = [g.p.x, g.p.y]; t.target = [t.x, t.y];
    let changes = 0, flips = 0, lastT = t.target.join(), lastF = t.face;
    for (let k = 0; k < 60; k++) { g.time += 1 / 60; updateThreats(g, 1 / 60); if (t.target.join() !== lastT) changes++; if (t.face !== lastF) flips++; lastT = t.target.join(); lastF = t.face; }
    expect(changes).toBeLessThanOrEqual(2);
    expect(flips).toBeLessThanOrEqual(2);
  });

  it('el primer fantasma muestra la regla, y la escalera tiene su efecto de subir o bajar', () => {
    const g = newGame('tranquilo'); g.phase = 'play';
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    expect(spawnThreat(g, 'fantasma', [g.p.x + 6, g.p.y])).toBeTruthy();
    expect(g.msg?.text).toBe(PRIMER_AVISO);
    expect(PRIMER_AVISO).toMatch(/^Escondete/);
    g.msg = null; spawnThreat(g, 'alto', [g.p.x + 6, g.p.y]);
    expect((g.msg as { text: string } | null)?.text ?? '').not.toBe(PRIMER_AVISO); // solo la primera vez
    // Subir la gran escalera: aparece el efecto, y por un momento no se puede caminar.
    const s = g.world.floors.pb.stairs.find(x => x.id === 'gran:a')!;
    g.threats = []; g.floor = 'pb'; g.p.x = s.x + 0.5; g.p.y = s.y + 0.6;
    step(g, idle, 0.016);
    expect(g.floor).toBe('p1'); expect(g.stairFx?.up).toBe(true);
    const [x0, y0] = [g.p.x, g.p.y];
    for (let k = 0; k < 20; k++) step(g, { ...idle, down: true }, 0.016);
    expect([g.p.x, g.p.y]).toEqual([x0, y0]);
    for (let k = 0; k < 120; k++) step(g, idle, 0.016);
    expect(g.stairFx).toBeNull();
  });

  it('la misión de la Presencia siempre se puede completar (vuelve si se fue sin que te escondieras)', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.flags.add('tutorial_on');
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.dir.envT = 1e9; g.threats = g.threats.filter(t => t.kind === 'estatua'); // se fue (por ejemplo, después de desmayarte)
    for (let k = 0; k < 8 * 4; k++) { g.time += 0.25; updateDirector(g, 0.25); }
    const pr = g.threats.find(t => t.kind === 'presencia' && !t.gone);
    expect(pr).toBeTruthy(); // volvió
    g.p.hidden = g.world.floors.p1.furn.find(f => f.hide)!; g.p.hideAt = [g.p.x, g.p.y];
    for (let k = 0; k < 6 * 20 && !g.flags.has('escondido'); k++) { g.time += 0.05; updateThreats(g, 0.05); }
    expect(g.flags.has('escondido')).toBe(true);
  });

  it('cada ~5 minutos un fantasma sale a buscarte (no en el tutorial)', () => {
    const g = newGame('tranquilo'); g.phase = 'play';
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.dir.nextT = 1e9; g.dir.envT = 1e9;
    for (let k = 0; k < 400 * 4; k++) { g.time += 0.25; updateDirector(g, 0.25); }
    expect(g.threats.some(t => t.kind === 'fantasma')).toBe(false); // capítulo I: todavía no
    g.chapter = 2; g.dir.ghostT = 150; g.dir.nextT = 0; g.lowT = 0; g.dir.consumidoT = 1e9; let first = -1, second = -1;
    for (let k = 0; k < 700 * 4; k++) {
      g.time += 0.25; g.dir.tension = 0; updateDirector(g, 0.25);
      if (g.threats.some(t => t.kind === 'fantasma' && !t.gone)) { if (first < 0) first = k / 4; else if (second < 0 && k / 4 - first > 60) second = k / 4; g.threats = []; }
    }
    expect(first).toBeGreaterThan(140); expect(first).toBeLessThan(200);
    expect(second - first).toBeGreaterThan(250); expect(second - first).toBeLessThan(370);
  });

  it('al desmayarse se conserva lo que juntaste y la pista se actualiza', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 2;
    const it = g.items.find(i => i.item === 'llave_biblioteca')!; g.floor = it.floor; g.p.x = it.x; g.p.y = it.y; step(g, idle, 0.05);
    expect(g.inv.llave_biblioteca).toBe(1);
    g.p.hp = 0; g.phase = 'dead'; respawn(g);
    expect(g.inv.llave_biblioteca).toBe(1); expect(it.taken).toBe(true);
    const ob = CHAPTERS[2].objectives[0]; expect(typeof ob.hint === 'function' ? ob.hint(view(g)) : ob.hint).toContain('Ya tenés la llave');
  });

  it('los demonios también rondan un minuto y se van', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 3;
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    const far = g.world.roomById['p1:j'], t = makeThreat(g, 'cornudo', 'p1', (far.x0 + far.x1) / 2, (far.y0 + far.y1) / 2); t.life = 999; g.threats = [t];
    g.phase = 'dialog'; // mientras leés no te ve: solo cuenta el tiempo
    for (let k = 0; k < 58 * 20; k++) updateThreats(g, 0.05);
    expect(g.threats.includes(t)).toBe(true);
    for (let k = 0; k < 4 * 20; k++) updateThreats(g, 0.05);
    expect(g.threats.includes(t)).toBe(false);
  });

  it('el fantasma de la cacería persigue un minuto y desaparece', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 2;
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    const t = makeThreat(g, 'fantasma', 'p1', g.p.x + 5, g.p.y); g.threats = [t];
    for (let k = 0; k < 58 * 20; k++) { g.p.moving = true; g.p.hp = 100; g.p.inv = k % 60 === 0 ? 0 : g.p.inv; updateThreats(g, 0.05); }
    expect(g.threats.includes(t)).toBe(true); // a los 58 s todavía te persigue (aunque te haya alcanzado)
    for (let k = 0; k < 8 * 20; k++) updateThreats(g, 0.05);
    expect(g.threats.includes(t)).toBe(false); // al minuto, se fue
  });

  it('a oscuras y quieto igual te lastiman: lo único que sirve es esconderse', () => {
    const g = newGame('tranquilo'); g.phase = 'play'; g.chapter = 3;
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.inv.vela_grande = 1; g.light.type = 'vela_grande'; g.light.left = 300; g.light.on = false; g.p.moving = false;
    const mk = () => (['cornudo', 'fantasma'] as const).map((k, i) => { const t = makeThreat(g, k, 'p1', g.p.x + 0.6 + i * 0.3, g.p.y); t.alpha = 1; t.state = 'chase'; t.lastSeen = [g.p.x, g.p.y]; return t; });
    g.threats = mk();
    for (let k = 0; k < 6 * 20 && g.p.hp === 100; k++) { g.p.moving = false; updateThreats(g, 0.05); }
    expect(g.p.hp).toBeLessThan(100); // a oscuras y quieto, te lastiman igual
    g.p.hp = 100; g.p.inv = 0; g.threats = mk();
    g.p.hidden = g.world.floors.p1.furn.find(f => f.hide)!; g.p.hideAt = [g.p.x, g.p.y];
    for (let k = 0; k < 4 * 20; k++) updateThreats(g, 0.05);
    expect(g.p.hp).toBe(100); expect(g.threats.length).toBe(2); // escondido no te tocan...
    for (let k = 0; k < 4 * 20; k++) updateThreats(g, 0.05);
    expect(g.p.hp).toBe(100); expect(g.threats.length).toBe(0); // ...y al rato se cansan y se van
  });

  it('a oscuras y quieto los fantasmas te encuentran igual; escondido no', () => {
    const g = newGame('tranquilo'); g.phase = 'play';
    const r = g.world.roomById['p1:n']; g.floor = 'p1'; g.p.x = r.x0 + 2.5; g.p.y = Math.floor((r.y0 + r.y1) / 2) + 0.5;
    g.inv.vela_grande = 1; g.light.type = 'vela_grande'; g.light.left = 300; g.light.on = false; g.p.moving = false;
    const t = makeThreat(g, 'espectro', 'p1', g.p.x + 3, g.p.y); t.alpha = 1; g.threats = [t];
    for (let k = 0; k < 10; k++) updateThreats(g, 0.05);
    expect(t.state).toBe('chase');
    g.p.hidden = g.world.floors.p1.furn.find(f => f.hide)!; g.p.hideAt = [g.p.x, g.p.y];
    updateThreats(g, 0.05);
    expect(t.state).not.toBe('chase');
  });

  it('fantasmas y demonios son más lentos que vos (para que llegues a esconderte)', () => {
    for (const [k, s] of Object.entries(STATS)) if (k !== 'velado') { expect(s.run, k).toBeLessThan(SPEED); expect(s.walk, k).toBeLessThan(SPEED / 2); }
  });

  it('las amenazas no aparecen al principio y el director las va soltando de a poco', () => {
    const g = newGame('tranquilo');
    for (let k = 0; k < 400; k++) step(g, idle, 0.1);
    expect(g.threats.filter(t => t.kind !== 'estatua')).toHaveLength(0);
    expect(FLOORS).toHaveLength(6);
  });
});
