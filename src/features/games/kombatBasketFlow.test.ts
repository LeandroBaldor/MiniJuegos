import { describe, expect, it } from 'vitest';
import { canShoot, newFlow, select, shoot, stepFlow, takeFlowEvents, isHumanTurn, ballOf, skipReplay, type FlowEvent } from './kombatBasketFlow';
import { barPosition, nextCenterCrossing, pointsOf, regularShots, HOOP, type Difficulty } from './kombatBasket';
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
describe('Kombat Basket: partidos completos', () => {
  for (const n of [2, 3, 4]) it(`${n} participantes: 10 lanzamientos cada uno, castigo en cada error y ejecución final`, () => {
    const { f, events } = run(n, undefined, n * 11);
    expect(f.phase).toBe('end');
    for (const p of f.game.players) expect(regularShots(p)).toBe(10);
    const scores = events.filter(e => e.type === 'score'), misses = scores.filter(e => e.type === 'score' && !e.made);
    expect(scores.length).toBe(f.game.players.reduce((s, p) => s + p.shots.length, 0));
    // cada fallo: el árbitro dispara y empieza una muerte (más la del final)
    expect(events.filter(e => e.type === 'fire').length).toBe(misses.length);
    expect(events.filter(e => e.type === 'deathStart').length).toBe(misses.length + 1);
    expect(events.filter(e => e.type === 'finale').length).toBe(1);
    expect(f.game.winner).not.toBeNull();
    // nadie tiró más de dos veces desde el mismo lugar en los reglamentarios
    for (const p of f.game.players) for (let sp = 0; sp < 6; sp++) expect(p.shots.filter(s => !s.tie && s.spot === sp).length).toBeLessThanOrEqual(2);
    const top = Math.max(...f.game.players.map(pointsOf));
    expect(pointsOf(f.game.players[f.game.winner!])).toBe(top);
    // muertes sin repetir dos veces seguidas
    const deaths = events.filter(e => e.type === 'deathStart').slice(0, -1).map(e => (e as { death: string }).death);
    for (let i = 1; i < deaths.length; i++) expect(deaths[i]).not.toBe(deaths[i - 1]);
  });
  it('los partidos se juegan rápido (modo rápido y muertes rápidas)', () => {
    const { f } = run(2, undefined, 5);
    expect(f.time).toBeLessThan(150);
  });
});
describe('Kombat Basket: los controles de la persona', () => {
  it('parar justo en el centro es canasta limpia; no se puede tirar mientras va al otro lugar', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(3));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    select(f, 3, 0); // a la esquina izquierda
    expect(canShoot(f)).toBe(false); expect(shoot(f)).toBe(false);
    for (let i = 0; i < 40; i++) stepFlow(f, 1 / 60);
    expect(canShoot(f)).toBe(true);
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01);
    while (f.time < tc) stepFlow(f, 1 / 60);
    expect(shoot(f, tc)).toBe(true); // el instante exacto de la pulsación, aunque el cuadro llegue tarde
    expect(f.shot!.grade).toBe('clean'); expect(f.shot!.points).toBe(3); expect(f.shot!.spot.id).toBe(0);
    expect(Math.abs(barPosition(f.bar!, tc))).toBeLessThan(1e-9);
    // la pelota sale de las manos, vuela y entra
    let crossed = false, prev = null as null | number[];
    while ((f.phase as string) === 'shot') { stepFlow(f, 1 / 120); const b = ballOf(f); if (b && prev && prev[1] > HOOP.y && b[1] <= HOOP.y && Math.hypot(b[0] - HOOP.x, b[2] - HOOP.z) < HOOP.r) crossed = true; if (b) prev = b; }
    expect(crossed).toBe(true);
    expect(pointsOf(f.game.players[0])).toBe(4); // triple de la esquina: vale 4
  });
  it('parar lejos del centro falla y el árbitro castiga', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(4));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    const ev: FlowEvent[] = [];
    expect(shoot(f, f.bar!.t0)).toBe(true); // en la punta
    expect(f.shot!.grade).toBe('miss');
    for (let i = 0; i < 60 * 12 && f.phase !== 'choose'; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    expect(ev.some(e => e.type === 'fire')).toBe(true);
    expect(ev.some(e => e.type === 'deathStart')).toBe(true);
    expect(f.phase).toBe('choose'); expect(pointsOf(f.game.players[0])).toBe(0);
  });
  it('primero salta (zapatillas), después suelta la pelota (vuela) y la red suena solo si entra', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(8));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    takeFlowEvents(f);
    const tc = nextCenterCrossing(f.bar!, f.time + 0.01); while (f.time < tc) stepFlow(f, 1 / 60);
    shoot(f, tc);
    const ev: FlowEvent[] = []; for (let i = 0; i < 240; i++) { stepFlow(f, 1 / 60); ev.push(...takeFlowEvents(f)); }
    const at = (t: string) => ev.findIndex(e => e.type === t || (e.type === 'contact' && e.contact === t));
    expect(at('jump')).toBeGreaterThanOrEqual(0);
    expect(at('jump')).toBeLessThan(at('release'));
    expect(at('release')).toBeLessThan(at('net'));
  });
  it('la persona no puede elegir un lugar que ya usó dos veces (y si lo tenía elegido, pasa al libre más cercano)', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }, { char: 'bruto', human: false }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(9));
    const p = f.game.players[0];
    p.shots = [4, 4, 0, 0].map(sp => ({ points: (sp < 3 ? 3 : 2) as 2 | 3, spot: sp as 0, error: 0.5, grade: 'miss' as const, made: false, tie: false }));
    f.game.players[1].shots = [...p.shots]; f.game.turn = 8;
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(f.sel).toEqual({ points: 2, side: 0 }); // estaba en el centro (bloqueado): pasó al doble izquierdo
    select(f, 3, 0); expect(f.sel).toEqual({ points: 2, side: 0 }); // el triple izquierdo está bloqueado: no se mueve
    select(f, 3, null); expect(f.sel).toEqual({ points: 3, side: 1 }); // cambiar a triple desde la izquierda: al triple libre más cercano
    select(f, 2, 1); expect(f.sel).not.toEqual({ points: 2, side: 1 }); // el doble del centro está bloqueado
    for (let i = 0; i < 60; i++) stepFlow(f, 1 / 60);
    expect(shoot(f)).toBe(true);
  });
  it('la barra va a la velocidad de cada lugar y cambia sin saltar al elegir otro', () => {
    const f = newFlow('ice', [{ char: 'cometa', human: true }], { difficulty: 1, fast: true, quickDeaths: true, replay: false }, seeded(12));
    while (f.phase !== 'choose') stepFlow(f, 1 / 60);
    expect(f.bar!.speed).toBe(0.7); // empieza en el doble de frente (más lento)
    for (const [pt, sd, sp] of [[2, 0, 1], [3, 0, 1.95], [3, 1, 1.65], [2, 2, 1]] as const) {
      const before = barPosition(f.bar!, f.time);
      select(f, pt, sd);
      expect(f.bar!.speed).toBe(sp);
      expect(barPosition(f.bar!, f.time)).toBeCloseTo(before, 9);
      for (let i = 0; i < 30; i++) stepFlow(f, 1 / 60);
    }
  });
});

