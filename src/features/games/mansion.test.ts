import { describe, expect, it } from 'vitest';
import {
  FLOOR, GATE, GH, GW, MAP_H, MAP_W, ROOM_H, ROOM_W, buildWorld, choose, closeDialog, closeDoc, dialogOptions, fromSave, newGame, openGate,
  startDialog, step, toSave, use, zoneAt, type Game,
} from './mansion';
import { DIALOG, DOCS, ENTRY, MISSIONS, currentMission } from './mansionStory';

const idle = { up: false, down: false, left: false, right: false };
// Elige la opción del diálogo que empieza con ese texto.
function pick(g: Game, label: string) {
  const i = dialogOptions(g).findIndex(o => o.label.startsWith(label));
  expect(i, `opción «${label}» en ${g.dialog}`).toBeGreaterThanOrEqual(0);
  choose(g, i);
}
function talk(g: Game, who: Parameters<typeof startDialog>[1]) { startDialog(g, who); }
function reachable(g: Game) {
  const seen = new Uint8Array(MAP_W * MAP_H), q: [number, number][] = [[Math.floor(g.p.x), Math.floor(g.p.y)]];
  seen[q[0][1] * MAP_W + q[0][0]] = 1;
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, i = ny * MAP_W + nx;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || seen[i] || g.tiles[i] !== FLOOR) continue;
      seen[i] = 1; q.push([nx, ny]);
    }
  }
  return seen;
}
const zonesReached = (g: Game) => {
  const seen = reachable(g), zones = new Set<string>();
  for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) if (seen[(cy * ROOM_H + 5) * MAP_W + cx * ROOM_W + 6] || seen[(cy * ROOM_H + 2) * MAP_W + cx * ROOM_W + 2]) zones.add(zoneAt(cx, cy));
  return zones;
};

describe('Mansión Umbral', () => {
  it('el mapa es gigante y siempre el mismo', () => {
    const a = buildWorld(), b = buildWorld();
    expect(MAP_W * MAP_H).toBeGreaterThan(14000);
    expect([...a.tiles].join('')).toBe([...b.tiles].join(''));
    expect(a.furn.length).toBeGreaterThan(400);
  });

  it('se llega a todos los cuartos con las puertas abiertas, y cada ala solo por su puerta', () => {
    const g = newGame();
    expect([...zonesReached(g)].sort()).toEqual(['V']);
    for (const gate of g.gates) openGate(g, gate);
    const seen = reachable(g);
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
      let any = false;
      for (let y = cy * ROOM_H + 1; y < cy * ROOM_H + ROOM_H && !any; y++) for (let x = cx * ROOM_W + 1; x < cx * ROOM_W + ROOM_W; x++) if (seen[y * MAP_W + x]) { any = true; break; }
      expect(any, `cuarto ${cx},${cy}`).toBe(true);
    }
    for (const it of g.items) expect(seen[Math.floor(it.y) * MAP_W + Math.floor(it.x)], JSON.stringify(it.what)).toBe(1);
    for (const n of g.npcs) expect(seen[Math.floor(n.y) * MAP_W + Math.floor(n.x)], n.id).toBe(1);
  });

  it('todos los diálogos llevan a nodos que existen', () => {
    for (const [id, n] of Object.entries(DIALOG)) for (const o of n.options) if (o.next) expect(DIALOG[o.next], `${id} → ${o.next}`).toBeTruthy();
    for (const list of Object.values(ENTRY)) for (const e of list) expect(DIALOG[e.node]).toBeTruthy();
    expect(Object.keys(DOCS)).toHaveLength(12);
  });

  it('la historia completa se puede jugar de principio a fin', () => {
    const g = newGame('tranquilo');
    const grab = (id: string) => { const it = g.items.find(i => ('item' in i.what && i.what.item === id) || ('doc' in i.what && i.what.doc === id))!; g.p.x = it.x; g.p.y = it.y; step(g, idle, 0.016); if (g.phase === 'doc') closeDoc(g); };
    talk(g, 'ambrosio'); pick(g, 'Quiero irme'); pick(g, '¿Qué es el umbral'); pick(g, 'Voy a buscarlos');
    expect(g.phase).toBe('play');
    grab('vela'); grab('fosforos');
    talk(g, 'ambrosio'); expect(g.dialog).toBe('amb_listo'); closeDialog(g);
    expect(g.inv.crucifijo).toBe(1); expect(g.inv.llave_hierro).toBe(1);
    expect(currentMission({ flags: g.flags, inv: g.inv, docs: g.docs })?.id).toBe('m2');
    talk(g, 'bartolome'); pick(g, 'Tengo que salir'); pick(g, '¿Cuál es'); pick(g, 'Gracias');
    grab('diario1'); grab('diario2'); grab('diario3');
    talk(g, 'caja'); pick(g, 'Probar 1889'); pick(g, 'Llevarse'); if (g.phase === 'doc') closeDoc(g);
    expect(g.inv.llave_plata).toBe(1); expect(g.docs.has('recorte')).toBe(true);
    talk(g, 'cornelio'); pick(g, 'No, gracias'); pick(g, 'Necesito tu ayuda'); pick(g, 'Necesito la llave'); pick(g, 'Lo voy'); pick(g, 'Nada');
    expect(g.inv.llave_invernadero).toBe(1);
    grab('pendulo');
    talk(g, 'elena'); pick(g, 'Los voy'); grab('muneca'); grab('relicario');
    talk(g, 'elena'); pick(g, '¿Cómo te ayudo'); pick(g, 'Te lo prometo');
    expect(g.inv.llave_dorada).toBe(1); expect(g.inv.lagrima).toBe(1);
    talk(g, 'ignacio'); pick(g, '¿Cómo se cierra'); closeDialog(g);
    grab('codice'); grab('llave_sotano');
    for (const gate of g.gates) openGate(g, gate);
    g.flags.add('sotano_abierto'); g.flags.add('invernadero_abierto'); g.flags.add('reloj_ok');
    g.p.x = g.portal[0]; g.p.y = g.portal[1] + 1; step(g, idle, 0.016);
    talk(g, 'portal'); pick(g, 'Leer el conjuro al revés'); pick(g, '¡Pelear');
    expect(g.bossOn).toBe(true);
    const boss = g.enemies.find(e => e.kind === 'boss')!;
    boss.hp = 1; g.p.x = boss.x; g.p.y = boss.y + 1.2; g.p.face = 'up'; g.p.inv = 5;
    use(g); // (no hay nada que usar)
    g.inv.agua = 3; g.projs.push({ kind: 'water', x: boss.x, y: boss.y - 0.4, vx: 0, vy: -1, t: 0, life: 0.5 }); step(g, idle, 0.016);
    expect(g.flags.has('portal_cerrado')).toBe(true);
    expect(g.exitGate.open).toBe(true);
    g.p.x = g.exitGate.tiles[0][0] + 0.5; g.p.y = MAP_H - 2;
    for (let k = 0; k < 40 && g.phase === 'play'; k++) step(g, { ...idle, down: true }, 0.05);
    expect(g.phase).toBe('won');
    expect(currentMission({ flags: g.flags, inv: g.inv, docs: g.docs })).toBeNull();
    expect(MISSIONS).toHaveLength(7);
  });

  it('leer el conjuro al derecho (lo que aconseja Cornelio) es el final malo', () => {
    const g = newGame(); g.inv.codice = 1;
    talk(g, 'portal'); pick(g, 'Leer el conjuro al derecho'); pick(g, '...');
    expect(g.phase).toBe('lost'); expect(g.ending).toBe('forward');
  });

  it('la combinación equivocada no abre la caja y aparece un fantasma', () => {
    const g = newGame(), n = g.enemies.length;
    talk(g, 'caja'); pick(g, 'Probar 1891');
    expect(g.inv.llave_plata).toBeUndefined(); expect(g.enemies.length).toBe(n + 1);
  });

  it('las puertas cerradas no se abren sin la llave', () => {
    const g = newGame(), gate = g.gates.find(x => x.kind === 'hierro')!;
    const [x, y] = gate.tiles[0];
    g.p.x = x + 1.5; g.p.y = y + 0.5;
    for (let k = 0; k < 10; k++) step(g, { ...idle, left: true }, 0.05);
    expect(gate.open).toBe(false); expect(g.tiles[y * MAP_W + x]).toBe(GATE);
    g.inv.llave_hierro = 1;
    for (let k = 0; k < 10; k++) step(g, { ...idle, left: true }, 0.05);
    expect(gate.open).toBe(true);
  });

  it('el corte de luz llega después de juntar la vela, y en la oscuridad la vela gasta cera', () => {
    const g = newGame();
    for (let k = 0; k < 200; k++) step(g, idle, 0.05);
    expect(g.lights).toBe('on');
    const it = g.items.find(i => 'item' in i.what && i.what.item === 'vela')!; g.p.x = it.x; g.p.y = it.y; step(g, idle, 0.016);
    g.inv.fosforos = 1; g.p.x = g.checkpoint[0]; g.p.y = g.checkpoint[1];
    for (let k = 0; k < 120 && g.lights !== 'off'; k++) step(g, idle, 0.05);
    expect(g.lights).toBe('off');
    const wax = g.p.wax; for (let k = 0; k < 40; k++) step(g, idle, 0.05);
    expect(g.p.wax).toBeLessThan(wax);
  });

  it('guarda y retoma la partida', () => {
    const g = newGame();
    g.inv.vela = 1; g.flags.add('hablo_ambrosio'); g.docs.add('diario2'); openGate(g, g.gates[0]); g.checkpoint = [70.5, 95.5]; g.clock = 42;
    g.items[0].taken = true;
    const h = fromSave(JSON.parse(JSON.stringify(toSave(g))));
    expect(h.inv.vela).toBe(1); expect(h.flags.has('hablo_ambrosio')).toBe(true); expect(h.docs.has('diario2')).toBe(true);
    expect(h.gates[0].open).toBe(true); expect(h.p.x).toBe(70.5); expect(h.clock).toBe(42); expect(h.items[0].taken).toBe(true);
  });

  it('el reloj del eclipse termina la partida a las 3:33 (en modo normal)', () => {
    const g = newGame('normal'); g.clock = 272.99;
    for (let k = 0; k < 20 && g.phase === 'play'; k++) step(g, idle, 0.1);
    expect(g.phase).toBe('lost'); expect(g.ending).toBe('eclipse');
    const t = newGame('tranquilo'); t.clock = 272.99; for (let k = 0; k < 20; k++) step(t, idle, 0.1);
    expect(t.phase).toBe('play');
  });
});
