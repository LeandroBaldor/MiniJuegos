import { describe, expect, it } from 'vitest';
import {
  CLOCK, HALF_T, KICKOFF, RELEASE_AT, atkDir, ballOf, canShoot, defMove, defSpace, humanDefends, isHumanTurn, mateCalls, moveDir, moving, newFlow, passBallOf, passDir, passTo, restartBallOf, shoot, SLOW, PASS_KICK, skipReplay, spotNow, stepFlow, takeFlowEvents,
  type Flow, type FlowEvent,
} from './kombatFutbolFlow';
import { ballAt, nextCenterCrossing, pointsOf, type Difficulty } from './kombatBasket';
import { F_SPOTS, FIELD_LEN, FULL, GOAL, JUMP_LEN, KEEPER_Z, KICKOFF_MATES, START_SPOT, insideMouth, mover, passTarget, rowFor, spotAt, stepSpot } from './kombatFutbol';
import { CHAR_IDS } from './kombat';

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const OPTS = { difficulty: 1 as Difficulty, fast: true, quickDeaths: true, replay: false };
const versus = (seed = 1, opts = OPTS, humanFirst = true) => newFlow('ice', humanFirst ? [{ char: 'cometa', human: true }, { char: 'bruto', human: false }] : [{ char: 'bruto', human: false }, { char: 'cometa', human: true }], opts, seeded(seed));
const until = (f: Flow, ok: () => boolean, max = 60 * 60, ev?: FlowEvent[]) => { for (let i = 0; i < max && !ok(); i++) { stepFlow(f, 1 / 60); const e = takeFlowEvents(f); ev?.push(...e); } };
const toChoose = (f: Flow) => until(f, () => f.phase === 'choose');
// Pone al que tiene la pelota en un círculo (para las pruebas).
const place = (f: Flow, id: number) => { const s = F_SPOTS[id]; f.carrier = id; f.pos = { x: s.x, z: s.z }; f.from = { ...f.pos }; f.camTo = s; f.moveT = 1; };
function run(players: number, humans = 0, seed = 1, opts = { ...OPTS, replay: true }) {
  const f = newFlow('industrial', CHAR_IDS.slice(0, players).map((c, i) => ({ char: c, human: i < humans })), opts, seeded(seed));
  const events: FlowEvent[] = [];
  for (let i = 0; i < 60 * 60 * 20 && f.phase !== 'end'; i++) {
    if (isHumanTurn(f) && canShoot(f)) shoot(f); // (la persona patea apenas puede)
    if (f.phase === 'replay') skipReplay(f);
    stepFlow(f, 1 / 60); events.push(...takeFlowEvents(f));
  }
  return { f, events };
}
describe('Kombat Football: partido continuo en la cancha entera, dos tiempos de 3 minutos', () => {
  it('máquina contra máquina: los dos tiempos, el entretiempo, ataques hacia los dos arcos y el final', () => {
    const { f, events } = run(2, 0, 3);
    expect(f.phase).toBe('end');
    expect(events.filter(e => e.type === 'half').length).toBe(1);
    expect(f.time).toBeGreaterThan(HALF_T * 2);
    const turns = events.filter(e => e.type === 'turn') as Extract<FlowEvent, { type: 'turn' }>[];
    expect(turns.some(t => t.kind === 'kickoff') && turns.some(t => t.kind === 'goalkick')).toBe(true);
    // la posesión siempre cambia de equipo (salvo al empezar cada tiempo)
    for (const p of f.game.players) expect(p.shots.length).toBeGreaterThan(5);
    expect(Math.abs(f.game.players[0].shots.length - f.game.players[1].shots.length)).toBeLessThanOrEqual(2);
    expect(events.some(e => e.type === 'pass' && e.loft)).toBe(true); // (pases por arriba)
    const w = f.game.winner!; expect(pointsOf(f.game.players[w])).toBe(Math.max(...f.game.players.map(pointsOf)));
    expect(events.filter(e => e.type === 'finale').length).toBe(1);
  }, 30_000);
  it('persona contra la máquina (la persona patea apenas puede): el partido termina por tiempo', () => {
    const { f, events } = run(2, 1, 5);
    expect(f.phase).toBe('end'); expect(f.game.players[0].shots.length).toBeGreaterThan(3);
    expect(events.some(e => e.type === 'score' && e.shooter === 1)).toBe(true); // (la máquina también ataca)
  }, 30_000);
  it('la persona ataca el arco de arriba y la máquina el de abajo (el de la persona, detrás de la cámara)', () => {
    const f = versus(2); toChoose(f);
    expect(f.att).toBe(0); expect(atkDir(f)).toBe(0); expect(f.home).toBe(0);
    const g = versus(2, OPTS, false); toChoose(g);
    expect(g.home).toBe(1); expect(g.att).toBe(1); expect(atkDir(g)).toBe(0); // (en el mundial la persona puede ser la segunda)
    // la máquina patea hacia el arco de abajo: el remate entra por la boca de ese arco
    f.att = 1; f.game.turn = 1; f.ai = null; f.defs = []; place(f, F_SPOTS.find(s => s.half === 1 && s.lrow === 1 && s.x === 0)!.id); f.bar = { ...f.bar!, t0: f.time };
    expect(atkDir(f)).toBe(1);
    const tc = nextCenterCrossing(f.bar, f.time + 0.01); until(f, () => f.time >= tc, 600);
    expect(shoot(f, tc)).toBe(true); expect(f.shot!.outcome).toBe('goal'); expect(f.shot!.dir).toBe(1);
    let crossed = false, prev: number[] | null = null;
    until(f, () => f.phase !== 'shot', 600, undefined);
    for (let t = RELEASE_AT; t < RELEASE_AT + f.shot!.path.duration; t += 0.01) { const b = ballOf(f, t)!; if (prev && prev[2] < FULL - GOAL.z && b[2] >= FULL - GOAL.z && insideMouth(b[0], b[1])) crossed = true; prev = b; }
    expect(crossed).toBe(true); expect(pointsOf(f.game.players[1])).toBe(2);
  });
  it('el saque del medio: todos quietos hasta el pitido; después los compañeros corren al campo rival', () => {
    const f = versus(12, { ...OPTS, fast: false }); const ev: FlowEvent[] = [];
    until(f, () => f.phase === 'kickoff', 600, ev);
    expect(f.carrier).toBe(START_SPOT); expect(f.mates.map(m => m.spot)).toEqual(KICKOFF_MATES); expect(f.bar).toBeNull(); expect(canShoot(f)).toBe(false); expect(moveDir(f, 'left')).toBe(false);
    expect(f.defs).toHaveLength(5); expect(f.mates).toHaveLength(4);
    expect(f.defs.every(d => F_SPOTS[d.spot].z < FIELD_LEN)).toBe(true); // (los rivales defienden el arco de arriba, en su campo)
    for (let i = 0; i < 60 * KICKOFF(f.opts) + 2; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(ev.some(e => e.type === 'whistle')).toBe(true); expect(f.phase).toBe('choose'); expect(f.clock).toBeGreaterThan(29.5); expect(CLOCK()).toBe(30);
    expect(f.mates.every(m => F_SPOTS[m.spot].z < FIELD_LEN)).toBe(true);
  });
  it('parar justo en el centro es gol (2 puntos de cerca); después saca del medio el rival', () => {
    const f = versus(3); toChoose(f); f.defs = []; f.mates = []; f.think = [];
    place(f, F_SPOTS.find(s => s.half === 0 && s.lrow === 1 && s.x === -6)!.id);
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01); until(f, () => f.time >= tc, 600);
    expect(shoot(f, tc)).toBe(true); expect(f.shot!.grade).toBe('clean'); expect(f.shot!.points).toBe(2);
    let crossed = false, prev = null as null | number[];
    while (f.phase === 'shot') { stepFlow(f, 1 / 120); const b = ballOf(f); if (b && prev && prev[2] > GOAL.z && b[2] <= GOAL.z && insideMouth(b[0], b[1])) crossed = true; if (b) prev = b; }
    expect(crossed).toBe(true); expect(pointsOf(f.game.players[0])).toBe(2);
    const ev: FlowEvent[] = []; until(f, () => f.phase === 'kickoff', 600, ev);
    expect(f.att).toBe(1); expect(ev.some(e => e.type === 'turn' && e.kind === 'kickoff' && e.shooter === 1)).toBe(true);
  });
  it('si se la atajan o se va afuera, el rival saca del arco (adelante de su área) y ataca hacia el otro arco', () => {
    const f = versus(4); toChoose(f); for (const d of f.defs) { d.x = 50; d.z = 50; } // (que nadie la bloquee)
    expect(shoot(f, f.bar!.t0)).toBe(true); expect(f.shot!.grade).toBe('miss');
    const ev: FlowEvent[] = []; until(f, () => f.phase === 'restart', 60 * 15, ev);
    // el arquero del rival (en su arco, el de arriba) le pasa la pelota por arriba a un compañero
    expect(f.restartPass!.from).toEqual({ x: 0, z: KEEPER_Z }); expect(f.att).toBe(1);
    let top = 0; for (let i = 0; i < 400 && f.phase === 'restart'; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); const b = restartBallOf(f); if (b) top = Math.max(top, b[1]); }
    expect(top).toBeGreaterThan(2); expect(f.phase).toBe('choose');
    expect(ev.some(e => e.type === 'turn' && e.kind === 'goalkick')).toBe(true);
    expect(atkDir(f)).toBe(1); expect(rowFor(spotNow(f), 1)).toBeGreaterThan(5); // (desde su propio campo)
    expect(F_SPOTS[spotAt(0, 0)].z).toBeLessThan(FIELD_LEN);
  });
  it('si le roban la pelota, el que la robó ataca enseguida desde ahí hacia el otro arco (y la persona defiende)', () => {
    const f = versus(7); toChoose(f);
    const me = F_SPOTS[START_SPOT], m = F_SPOTS[stepSpot(stepSpot(START_SPOT, 'up'), 'up')];
    place(f, START_SPOT); f.mates = [m.id, 0, 1, 2].map(mover); f.think = [1e9, 1e9, 1e9, 1e9]; f.defs = [3, 4, 5, 6, 7].map(mover);
    const ev: FlowEvent[] = [];
    expect(passTo(f, 0)).toBe(true); expect(f.pass!.loft).toBe(true); // (todos los pases van por arriba)
    const p = f.pass!, k = 0.15, d0 = f.defs[0]; d0.x = me.x + (m.x - me.x) * k; d0.z = me.z + (m.z - me.z) * k; d0.jumpAt = f.time + (0.22 + k * p.dur) * 1.5 - JUMP_LEN / 2; // (salta justo cuando pasa la pelota)
    until(f, () => f.phase === 'lost', 120, ev);
    expect(ev.some(e => e.type === 'lost' && e.reason === 'steal')).toBe(true);
    until(f, () => f.phase === 'choose', 60 * 5, ev);
    expect(f.att).toBe(1); expect(atkDir(f)).toBe(1); expect(humanDefends(f)).toBe(true); expect(f.ctl).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(spotNow(f).x - d0.x, spotNow(f).z - d0.z)).toBeLessThan(2.5);
    expect(ev.some(e => e.type === 'turn' && e.kind === 'turnover')).toBe(true);
  });
  it('al compañero solo, el pase va por arriba (sube y cae); un defensor que salta en el camino lo corta', () => {
    const f = versus(9); toChoose(f);
    const far = F_SPOTS[stepSpot(stepSpot(stepSpot(START_SPOT, 'up'), 'up'), 'up')];
    place(f, START_SPOT); f.mates = [far.id, 0, 1, 2].map(mover); f.think = [1e9, 1e9, 1e9, 1e9]; f.defs = [3, 4, 5, 6, 7].map(mover);
    expect(mateCalls(f)[0]).toBe(true);
    expect(passTo(f, 0)).toBe(true); expect(f.pass!.loft).toBe(true);
    let top = 0; for (let i = 0; i < 200 && f.pass; i++) { stepFlow(f, 1 / 60); const b = passBallOf(f); if (b) top = Math.max(top, b[1]); }
    expect(top).toBeGreaterThan(1.5); expect(spotNow(f).id).toBe(far.id);
    // ahora uno salta justo donde baja la pelota: la corta
    const g = versus(9); toChoose(g); place(g, START_SPOT); g.mates = [far.id, 0, 1, 2].map(mover); g.think = [1e9, 1e9, 1e9, 1e9]; g.defs = [3, 4, 5, 6, 7].map(mover);
    expect(passTo(g, 0)).toBe(true);
    const p = g.pass!, k = 0.85, d = g.defs[0]; d.x = p.from.x + (far.x - p.from.x) * k; d.z = p.from.z + (far.z - p.from.z) * k;
    d.jumpAt = g.time + 0.22 + k * p.dur - JUMP_LEN / 2;
    const ev: FlowEvent[] = []; until(g, () => g.phase !== 'choose', 200, ev);
    expect(ev.some(e => e.type === 'passBlock')).toBe(true); expect(g.phase).toBe('lost');
  });
  it('el reloj de la jugada: a los 30 segundos pierde la pelota y ataca el otro', () => {
    const f = versus(6, { ...OPTS, fast: false }); toChoose(f);
    const ev: FlowEvent[] = []; until(f, () => f.phase !== 'choose', 60 * 31, ev);
    expect(f.phase).toBe('lost'); expect(ev.some(e => e.type === 'lost' && e.reason === 'time')).toBe(true);
    expect(f.game.players[0].shots).toHaveLength(1);
    until(f, () => f.phase === 'choose', 60 * 5); expect(f.att).toBe(1);
  });
  it('el entretiempo a los 3 minutos (saca el otro) y el gol de oro si terminan empatados', () => {
    const f = versus(8); toChoose(f);
    f.halfT = 0.05; const ev: FlowEvent[] = [];
    until(f, () => f.phase === 'halftime', 120, ev); expect(ev.some(e => e.type === 'half')).toBe(true);
    until(f, () => f.phase === 'kickoff', 60 * 5); expect(f.half).toBe(2); expect(f.halfT).toBe(HALF_T); expect(f.att).toBe(1);
    toChoose(f); f.halfT = 0.05; ev.length = 0;
    until(f, () => f.golden, 120, ev); expect(ev.some(e => e.type === 'golden')).toBe(true); expect(f.game.phase).not.toBe('done'); // (0 a 0: gol de oro)
    // el próximo gol gana
    until(f, () => f.phase === 'choose', 60 * 5);
    f.ai = null; f.defs = []; const tc = nextCenterCrossing(f.bar!, f.time + 0.01); until(f, () => f.time >= tc, 600); shoot(f, tc);
    until(f, () => f.phase === 'end', 60 * 20);
    expect(f.phase).toBe('end'); expect(f.game.winner).toBe(f.shot ? f.shot.shooter : f.game.winner);
  });
  it('de a un círculo: si el de adelante está marcado no pasa (choca), de costado sí', () => {
    const f = versus(2, { ...OPTS, difficulty: 2 }); toChoose(f);
    const front = stepSpot(START_SPOT, 'up'); f.mates = [0, 1, 2].map(mover); f.think = [1e9, 1e9, 1e9]; f.defs = [front, 4, 5].map(mover);
    takeFlowEvents(f);
    expect(moveDir(f, 'up')).toBe(false); expect(takeFlowEvents(f).some(e => e.type === 'bump')).toBe(true);
    expect(moveDir(f, 'left')).toBe(true); expect(moveDir(f, 'left')).toBe(false);
    until(f, () => !moving(f), 120);
    expect(spotNow(f).id).toBe(stepSpot(START_SPOT, 'left'));
  });
  it('defiende la persona: ESPACIO cambia de defensor, las flechas lo mueven y doble ESPACIO salta y bloquea el remate', () => {
    const f = versus(11, OPTS, false); toChoose(f); // (empieza la persona; después ataca la máquina)
    f.ai = null; expect(isHumanTurn(f)).toBe(true);
    f.clock = 0.02; until(f, () => f.phase === 'choose' && f.att === 0, 60 * 6);
    expect(humanDefends(f)).toBe(true); const c0 = f.ctl; expect(c0).toBeGreaterThanOrEqual(0); f.ai = null;
    stepFlow(f, 1 / 60); f.ai = null;
    defSpace(f); expect(f.ctl).toBe((c0 + 1) % 5);
    for (let i = 0; i < 30; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    const before = f.ctl; defSpace(f); stepFlow(f, 0.1); f.ai = null;
    const ev0: FlowEvent[] = []; defSpace(f); ev0.push(...takeFlowEvents(f));
    expect(f.ctl).toBe(before); // (el doble: vuelve al que estaba y salta) expect(ev0.some(e => e.type === 'defJump')).toBe(true);
    for (let i = 0; i < 70; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    const d = f.defs[f.ctl], dirs = (['left', 'right', 'up', 'down'] as const).filter(x => { const id = stepSpot(d.spot, x); return id >= 0 && ![f.carrier, ...f.mates.map(m => m.spot), ...f.defs.map(q => q.spot)].includes(id); });
    until(f, () => { f.ai = null; return d.k >= 1; }, 240);
    const was = d.spot, ok = dirs.find(x => defMove(f, x)); expect(ok).toBeDefined(); expect(d.spot).toBe(stepSpot(was, ok!));
    for (let i = 0; i < 60; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    for (const q of f.defs) { q.x = 50; q.z = 50; }
    place(f, F_SPOTS.find(s => s.half === 1 && s.lrow === 1 && s.x === 0)!.id); // (la máquina, cerca del arco de la persona)
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01); until(f, () => { f.ai = null; return f.time >= tc; }, 600);
    expect(shoot(f, tc)).toBe(true); expect(f.shot!.outcome).toBe('goal');
    const tHit = 0.14, p = ballAt(f.shot!.path, tHit), dd = f.defs[f.ctl]; dd.x = p[0]; dd.z = p[2];
    dd.jumpAt = f.time + (RELEASE_AT + tHit - f.shot!.t) - JUMP_LEN / 2;
    const ev: FlowEvent[] = []; until(f, () => f.shot!.recorded, 240, ev);
    expect(f.shot!.outcome).toBe('block'); expect(ev.some(e => e.type === 'score' && e.outcome === 'block')).toBe(true);
  });
  it('los compañeros se mueven solos buscando la pelota y los que quedan solos la piden', () => {
    let calls = 0, moves = 0;
    for (const seed of [1, 2, 3]) {
      const f = versus(seed, { ...OPTS, fast: false }); toChoose(f);
      for (let i = 0; i < 60 * 3; i++) stepFlow(f, 1 / 60);
      const before = f.mates.map(m => m.spot);
      for (let i = 0; i < 60 * 8 && f.phase === 'choose'; i++) { if (i % 90 === 0) moveDir(f, i % 180 ? 'left' : 'right'); stepFlow(f, 1 / 60); if (mateCalls(f).some(Boolean)) calls++; }
      moves += f.mates.filter((m, i) => m.spot !== before[i]).length;
    }
    expect(moves).toBeGreaterThan(0); expect(calls).toBeGreaterThan(0);
  });
  it('cada persona juega con su formación; la máquina elige una', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true, tac: { formation: '1-4', style: 'off' } }, { char: 'bruto', human: false }], OPTS, seeded(3));
    expect(f.tacs[0]).toEqual({ formation: '1-4', style: 'off' }); expect(['4-1', '3-2', '2-3', '1-4']).toContain(f.tacs[1].formation);
    until(f, () => f.phase === 'kickoff', 600);
    expect(f.roles).toEqual(['fwd', 'fwd', 'fwd', 'back']);
  });
  it('X + flecha pasa al compañero de ese lado y el que recibe pasa a tener la pelota', () => {
    const f = versus(9); toChoose(f);
    for (let i = 0; i < 180; i++) stepFlow(f, 1 / 60); f.think = f.think.map(() => 1e9);
    for (const d of f.defs) { d.x = 50; d.z = 50; }
    const dir = (['right', 'left', 'up', 'down'] as const).find(d => passTarget(f.pos, f.mates, d) >= 0)!;
    const to = passTarget(f.pos, f.mates, dir), target = f.mates[to].spot, from = f.carrier;
    expect(passDir(f, dir)).toBe(true); expect(shoot(f)).toBe(false);
    until(f, () => !f.pass, 200);
    expect(spotNow(f).id).toBe(target); expect(f.mates.map(m => m.spot)).toContain(from);
  });
  it('todo va un 50 % más lento: el pase tarda una vez y media lo que dura su vuelo', () => {
    expect(SLOW).toBe(1.5);
    const f = versus(9); toChoose(f); for (const d of f.defs) { d.x = 50; d.z = 50; }
    const t0 = f.time; expect(passTo(f, 0)).toBe(true); const dur = f.pass!.dur;
    until(f, () => !f.pass, 600);
    expect(f.time - t0).toBeGreaterThan((PASS_KICK + dur) * 1.5 - 0.05);
  });
});
