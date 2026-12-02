import { describe, expect, it } from 'vitest';
import { canShoot, newFlow, passBallOf, passDir, passTo, select, shoot, spotNow, stepFlow, takeFlowEvents, isHumanTurn, ballOf, skipReplay, moveDir, moving, defSpace, defMove, humanDefends, mateCalls, CLOCK, KICKOFF, RELEASE_AT, type FlowEvent } from './kombatFutbolFlow';
import { ballAt, barPosition, nextCenterCrossing, pointsOf, regularShots, type Difficulty } from './kombatBasket';
import { F_SPOTS, FIELD_LEN, GOAL, JUMP_LEN, KICKOFF_MATES, START_SPOT, fSpotOf, insideMouth, mover, passTarget, stepSpot } from './kombatFutbol';
import { CHAR_IDS } from './kombat';

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
function run(players: number, opts = { difficulty: 1 as Difficulty, fast: true, quickDeaths: true, replay: true }, seed = 1, humans = 0) {
  const f = newFlow('industrial', CHAR_IDS.slice(0, players).map((c, i) => ({ char: c, human: i < humans })), opts, seeded(seed));
  const events: FlowEvent[] = [];
  for (let i = 0; i < 60 * 60 * 30 && f.phase !== 'end'; i++) {
    if (isHumanTurn(f) && canShoot(f)) shoot(f); // (la persona tira apenas puede)
    if (f.phase === 'replay') skipReplay(f);
    stepFlow(f, 1 / 60); events.push(...takeFlowEvents(f));
  }
  return { f, events };
}
describe('Kombat Football (clon de Kombat Basket): partidos completos', () => {
  for (const n of [2, 3, 4]) it(`${n} participantes: 10 remates cada uno, sin árbitro ni muertes, y el final`, () => {
    const { f, events } = run(n, undefined, n * 11);
    expect(f.phase).toBe('end');
    for (const p of f.game.players) expect(regularShots(p)).toBe(10);
    const scores = events.filter(e => e.type === 'score'), misses = scores.filter(e => e.type === 'score' && !e.made), lost = events.filter(e => e.type === 'lost');
    expect(scores.length + lost.length).toBe(f.game.players.reduce((s, p) => s + p.shots.length, 0)); // (o patea, o pierde la pelota)
    // sin árbitro ni muertes: nadie dispara y nadie muere (ni en el final)
    expect(misses.length).toBeGreaterThan(0);
    expect(events.filter(e => e.type === 'fire' || e.type === 'aim' || e.type === 'deathStart').length).toBe(0);
    expect(events.filter(e => e.type === 'finale').length).toBe(1);
    expect(f.game.winner).not.toBeNull();
    // 5 contra 5: la máquina a veces pasa; cada jugada arranca con el saque del medio y el pitido
    expect(events.some(e => e.type === 'pass')).toBe(true); expect(events.filter(e => e.type === 'whistle').length).toBe(events.filter(e => e.type === 'turn').length);
    const top = Math.max(...f.game.players.map(pointsOf));
    expect(pointsOf(f.game.players[f.game.winner!])).toBe(top);
    // la máquina avanza de a un círculo y patea más cerca del arco que la mitad de cancha
    expect(events.filter(e => e.type === 'move').length).toBeGreaterThan(10);
    // los lugares que se usaron son los de Kombat Football
    for (const p of f.game.players) for (const sh of p.shots) expect(F_SPOTS[sh.spot].points).toBe(sh.points);
  });
  it('los partidos se juegan rápido (modo rápido)', () => {
    const { f } = run(2, undefined, 5);
    expect(f.time).toBeLessThan(1000);
  });
});
describe('Kombat Football (clon de Kombat Basket): los controles de la persona', () => {
  it('parar justo en el centro es gol; no se puede tirar mientras va al otro lugar', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(3));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    f.mates = []; f.defs = []; // (sin nadie en los círculos)
    select(f, 1, 0); // al costado izquierdo, afuera del área
    expect(canShoot(f)).toBe(false); expect(shoot(f)).toBe(false);
    for (let i = 0; i < 40; i++) stepFlow(f, 1 / 60);
    expect(canShoot(f)).toBe(true);
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01);
    while (f.time < tc) stepFlow(f, 1 / 60);
    expect(shoot(f, tc)).toBe(true); // el instante exacto de la pulsación, aunque el cuadro llegue tarde
    expect(f.shot!.grade).toBe('clean'); expect(f.shot!.points).toBe(2); expect(f.shot!.spot.id).toBe(fSpotOf(1, 0).id);
    expect(Math.abs(barPosition(f.bar!, tc))).toBeLessThan(1e-9);
    // la pelota sale de las manos, vuela y entra al arco (cruza la boca entre los palos y debajo del travesaño)
    let crossed = false, prev = null as null | number[];
    while ((f.phase as string) === 'shot') { stepFlow(f, 1 / 120); const b = ballOf(f); if (b && prev && prev[2] > GOAL.z && b[2] <= GOAL.z && insideMouth(b[0], b[1])) crossed = true; if (b) prev = b; }
    expect(crossed).toBe(true);
    expect(pointsOf(f.game.players[0])).toBe(2);
  });
  it('parar lejos del centro: afuera, y sigue el próximo sin árbitro ni muerte', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(4));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    const ev: FlowEvent[] = [];
    expect(shoot(f, f.bar!.t0)).toBe(true); // en la punta
    expect(f.shot!.grade).toBe('miss');
    for (let i = 0; i < 60 * 12 && f.phase !== 'choose'; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(ev.some(e => e.type === 'score' && e.outcome === 'out')).toBe(true);
    expect(ev.some(e => e.type === 'fire' || e.type === 'deathStart')).toBe(false);
    expect(f.phase).toBe('choose'); expect(pointsOf(f.game.players[0])).toBe(0);
  });
  it('primero salta (zapatillas), después suelta la pelota (vuela) y la red suena solo si entra', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(8));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    takeFlowEvents(f); f.defs = []; // (sin defensores que la bloqueen)
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01); while (f.time < tc) stepFlow(f, 1 / 60);
    shoot(f, tc);
    const ev: FlowEvent[] = []; for (let i = 0; i < 400; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    const at = (t: string) => ev.findIndex(e => e.type === t || (e.type === 'contact' && e.contact === t));
    expect(at('jump')).toBeGreaterThanOrEqual(0);
    expect(at('jump')).toBeLessThan(at('release'));
    expect(at('release')).toBeLessThan(at('net'));
  });
  it('5 contra 5: compañeros y defensores en círculos; no se puede ir a un círculo ocupado; X + flecha pasa al compañero (rodando)', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(9));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(f.mates).toHaveLength(4); expect(f.defs).toHaveLength(5);
    const all = [spotNow(f).id, ...f.mates.map(m => m.spot), ...f.defs.map(d => d.spot)];
    expect(new Set(all).size).toBe(10); // (cada uno en su círculo)
    for (let i = 0; i < 180; i++) stepFlow(f, 1 / 60); f.think = f.think.map(() => 1e9); // (que lleguen y se queden quietos)
    // un círculo ocupado no se puede elegir
    const occ = F_SPOTS[f.mates[0].spot], before = { ...f.sel };
    select(f, occ.row, occ.side); expect(f.sel).toEqual(before);
    // el pase: al compañero de la derecha (si hay), con la pelota rodando; mientras va, no se puede patear
    for (const d of f.defs) { d.x = 50; d.z = 50; } // (que nadie le robe el pase)
    const dir = (['right', 'left', 'up', 'down'] as const).find(d => passTarget(f.pos, f.mates, d) >= 0)!;
    const to = passTarget(f.pos, f.mates, dir), target = f.mates[to].spot, from = spotNow(f).id;
    expect(passDir(f, dir)).toBe(true);
    expect(shoot(f)).toBe(false);
    let rolled = false; for (let i = 0; i < 120 && f.pass; i++) { stepFlow(f, 1 / 60); const b = passBallOf(f); if (b) { rolled = true; expect(b[1]).toBeLessThan(0.25); } } // (por el piso: a la altura del radio de la pelota)
    expect(rolled).toBe(true); expect(f.pass).toBeNull();
    expect(spotNow(f).id).toBe(target); // el que recibe pasa a patear
    expect(f.mates.map(m => m.spot)).toContain(from); // el que pasó se queda en su círculo
    for (let i = 0; i < 60; i++) stepFlow(f, 1 / 60);
    expect(shoot(f)).toBe(true);
  });
  it('los defensores solo bloquean: un remate que entraba, si le pega a un defensor en la línea, es bloqueado (no es gol)', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(5));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    // el mismo remate dos veces (mismo partido, misma semilla): sin defensores en el camino es gol; con uno parado en
    // medio del camino de la pelota, bloqueado
    const setup = (g: typeof f, def: { x: number; z: number } | null) => {
      const me = fSpotOf(1, 3); g.sel = { row: 1, side: 3 }; g.pos = { x: me.x, z: me.z }; g.from = { ...g.pos }; g.camTo = me;
      g.mates = [0, 4, 6].map(mover); g.defs = [2, 1, 3].map(mover);
      for (const d of g.defs) { d.x = 50; d.z = 50; }
      if (def) { g.defs[0].x = def.x; g.defs[0].z = def.z; }
      const tc = nextCenterCrossing(g.bar!, g.time + 0.01); while (g.time < tc) stepFlow(g, 1 / 60);
      expect(shoot(g, tc)).toBe(true);
    };
    const g0 = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(5));
    while (g0.phase !== 'choose') stepFlow(g0, 1 / 60);
    setup(g0, null);
    expect(g0.shot!.grade).toBe('clean'); expect(g0.shot!.outcome).toBe('goal');
    const mid = ballAt(g0.shot!.path, g0.shot!.path.resolveAt * 0.4);
    setup(f, { x: mid[0], z: mid[2] });
    expect(f.shot!.grade).toBe('clean'); expect(f.shot!.outcome).toBe('block');
    const ev: FlowEvent[] = []; for (let i = 0; i < 240 && !f.shot!.recorded; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(ev.some(e => e.type === 'block')).toBe(true);
    expect(ev.some(e => e.type === 'score' && !e.made && e.outcome === 'block')).toBe(true);
    expect(pointsOf(f.game.players[0])).toBe(0);
  });
  it('de a un círculo: si el de adelante está marcado no pasa (choca), de costado sí', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 2, fast: true, quickDeaths: true, replay: false }, seeded(2));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(spotNow(f).id).toBe(START_SPOT);
    const front = stepSpot(START_SPOT, 'up'); f.mates = [0, 1, 2].map(mover); f.think = [1e9, 1e9, 1e9]; f.defs = [front, 4, 5].map(mover);
    takeFlowEvents(f);
    expect(moveDir(f, 'up')).toBe(false); expect(takeFlowEvents(f).some(e => e.type === 'bump')).toBe(true);
    expect(moveDir(f, 'down')).toBe(false); // (detrás de la mitad de cancha no hay más)
    expect(moveDir(f, 'left')).toBe(true); expect(moveDir(f, 'left')).toBe(false); // (mientras va, no)
    for (let i = 0; i < 60; i++) stepFlow(f, 1 / 60);
    expect(spotNow(f).id).toBe(stepSpot(START_SPOT, 'left'));
    expect(f.defs[0].spot).toBe(stepSpot(spotNow(f).id, 'up')); // (el que marca se corre adelante del nuevo círculo)
  });
  it('el reloj: si no patea en 30 segundos pierde la pelota (cuenta como errado) y sigue el otro', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: false, quickDeaths: true, replay: false }, seeded(6));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(f.clock).toBe(CLOCK()); expect(CLOCK()).toBe(30);
    const ev: FlowEvent[] = []; for (let i = 0; i < 60 * 31 && f.phase === 'choose'; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(f.phase).toBe('lost'); expect(ev.some(e => e.type === 'lost' && e.reason === 'time')).toBe(true);
    expect(f.game.players[0].shots).toHaveLength(1); expect(f.game.players[0].shots[0].made).toBe(false);
    for (let i = 0; i < 60 * 4 && f.phase !== 'choose'; i++) stepFlow(f, 1 / 60);
    expect(f.phase).toBe('choose'); expect(isHumanTurn(f)).toBe(false);
  });
  it('un defensor parado en la línea del pase se lo roba', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(7));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    const me = F_SPOTS[START_SPOT], m = F_SPOTS[14]; f.mates = [14, 0, 1].map(mover); f.think = [1e9, 1e9, 1e9]; f.defs = [3, 4, 5].map(mover);
    f.defs[0].x = (me.x + m.x) / 2; f.defs[0].z = (me.z + m.z) / 2; f.rand = () => 0;
    const ev: FlowEvent[] = [];
    expect(passTo(f, 0)).toBe(true);
    for (let i = 0; i < 120 && f.phase === 'choose'; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(f.phase).toBe('lost'); expect(ev.some(e => e.type === 'lost' && e.reason === 'steal')).toBe(true); expect(f.lost?.at).not.toBeNull();
  });
  it('defiende la persona: ESPACIO cambia de defensor, las flechas lo mueven y doble ESPACIO salta y bloquea el remate', () => {
    const f = newFlow('ice', [{ char: 'bruto', human: false }, { char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(11));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(humanDefends(f)).toBe(true); expect(f.ctl).toBe(0); f.ai = null;
    stepFlow(f, 1 / 60); f.ai = null;
    defSpace(f); expect(f.ctl).toBe(1);
    for (let i = 0; i < 30; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    defSpace(f); expect(f.ctl).toBe(2); stepFlow(f, 0.1); f.ai = null;
    const ev0: FlowEvent[] = []; defSpace(f); ev0.push(...takeFlowEvents(f));
    expect(f.ctl).toBe(1); expect(ev0.some(e => e.type === 'defJump')).toBe(true); // (el doble: vuelve al que estaba y salta)
    for (let i = 0; i < 70; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    // mover al defensor: a un círculo libre de al lado
    const d = f.defs[f.ctl], dirs = (['left', 'right', 'up', 'down'] as const).filter(x => { const id = stepSpot(d.spot, x); return id >= 0 && ![spotNow(f).id, ...f.mates.map(m => m.spot), ...f.defs.map(q => q.spot)].includes(id); });
    const was = d.spot; expect(defMove(f, dirs[0])).toBe(true); expect(d.spot).toBe(stepSpot(was, dirs[0]));
    for (let i = 0; i < 60; i++) { stepFlow(f, 1 / 60); f.ai = null; }
    // la máquina patea un remate que era gol; el defensor está donde pasa la pelota y salta a tiempo: bloqueado
    for (const q of f.defs) { q.x = 50; q.z = 50; }
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01); while (f.time < tc) { stepFlow(f, 1 / 60); f.ai = null; }
    expect(shoot(f, tc)).toBe(true); expect(f.shot!.outcome).toBe('goal');
    const tHit = 0.14, p = ballAt(f.shot!.path, tHit), dd = f.defs[f.ctl]; dd.x = p[0]; dd.z = p[2];
    dd.jumpAt = f.time + (RELEASE_AT + tHit - f.shot!.t) - JUMP_LEN / 2;
    const ev: FlowEvent[] = []; for (let i = 0; i < 240 && !f.shot!.recorded; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(f.shot!.outcome).toBe('block'); expect(ev.some(e => e.type === 'score' && e.outcome === 'block')).toBe(true);
    expect(pointsOf(f.game.players[0])).toBe(0);
  });
  it('el saque del medio: todos quietos en su lugar hasta el pitido; después los compañeros corren al campo rival y arranca el reloj', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: false, quickDeaths: true, replay: false }, seeded(12));
    const ev: FlowEvent[] = [];
    while (f.phase !== 'kickoff') { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(spotNow(f).id).toBe(START_SPOT); expect(f.pos).toEqual({ x: 0, z: FIELD_LEN });
    expect(f.mates.map(m => m.spot)).toEqual(KICKOFF_MATES); expect(f.bar).toBeNull(); expect(canShoot(f)).toBe(false); expect(moveDir(f, 'left')).toBe(false);
    expect(f.defs.every(d => F_SPOTS[d.spot].z < FIELD_LEN)).toBe(true); // (los defensores, en su campo)
    for (let i = 0; i < 60 * KICKOFF(f.opts) + 2; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(ev.some(e => e.type === 'whistle')).toBe(true); expect(f.phase).toBe('choose'); expect(f.clock).toBeGreaterThan(29.5);
    expect(f.mates.every(m => F_SPOTS[m.spot].z < FIELD_LEN)).toBe(true); // (corren hacia el arco rival)
    for (let i = 0; i < 60; i++) stepFlow(f, 1 / 60);
    expect(f.mates.some(m => m.k < 1 && m.wait <= 0)).toBe(true);
  });
  it('los compañeros se mueven solos buscando la pelota y los que quedan solos la piden (levantan la mano)', () => {
    let calls = 0, moves = 0;
    for (const seed of [1, 2, 3]) {
      const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: false, quickDeaths: true, replay: false }, seeded(seed));
      while (f.phase !== 'choose') stepFlow(f, 1 / 60);
      for (let i = 0; i < 60 * 3; i++) stepFlow(f, 1 / 60);
      const before = f.mates.map(m => m.spot);
      for (let i = 0; i < 60 * 8; i++) { if (i % 90 === 0) moveDir(f, i % 180 ? 'left' : 'right'); stepFlow(f, 1 / 60); if (mateCalls(f).some(Boolean)) calls++; }
      moves += f.mates.filter((m, i) => m.spot !== before[i]).length;
      expect(new Set([spotNow(f).id, ...f.mates.map(m => m.spot), ...f.defs.map(d => d.spot)]).size).toBe(10);
    }
    expect(moves).toBeGreaterThan(0); expect(calls).toBeGreaterThan(0);
  });
  it('cada persona juega con su formación; la máquina elige una', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true, tac: { formation: '1-4', style: 'off' } }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(3));
    expect(f.tacs[0]).toEqual({ formation: '1-4', style: 'off' }); expect(['4-1', '3-2', '2-3', '1-4']).toContain(f.tacs[1].formation);
    while (f.phase !== 'kickoff') stepFlow(f, 1 / 60);
    expect(f.roles).toEqual(['fwd', 'fwd', 'fwd', 'back']);
  });
  it('se le puede pasar a un compañero mientras corre: la pelota va adonde está y él termina de llegar con ella', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: false, quickDeaths: true, replay: false }, seeded(4));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    for (let i = 0; i < 20; i++) stepFlow(f, 1 / 60);
    for (const d of f.defs) { d.x = 50; d.z = 50; }
    const i = f.mates.findIndex(m => m.k < 1 && m.k > 0.05); expect(i).toBeGreaterThanOrEqual(0);
    const dest = f.mates[i].spot;
    expect(passTo(f, i)).toBe(true);
    for (let n = 0; n < 240 && (f.pass || moving(f)); n++) stepFlow(f, 1 / 60);
    expect(f.pass).toBeNull(); expect(spotNow(f).id).toBe(dest); expect(f.pos).toEqual({ x: F_SPOTS[dest].x, z: F_SPOTS[dest].z });
  });
});
