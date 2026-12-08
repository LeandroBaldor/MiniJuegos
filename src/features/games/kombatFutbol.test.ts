import { describe, expect, it } from 'vitest';
import { BR, DROP_Y, FIELD, FINALE_DELAY, GOAL_D, GOAL_H, HALF_T, KICK_T, SPIN_T, clockText, dirOf, futbolScore, newFutbol, noFInput, stepFutbol, takeFutbolEvents, type FEvent, type FMatch } from './kombatFutbol';

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const play = (m: FMatch) => { m.phase = 'play'; m.phaseT = 0; };
const run = (m: FMatch, secs: number, ins = [noFInput(), noFInput()] as const, events: FEvent[] = []) => {
  for (let t = 0; t < secs; t += 1 / 60) { stepFutbol(m, [ins[0], ins[1]], 1 / 60); events.push(...takeFutbolEvents(m)); }
  return events;
};

describe('Kombat Futbol', () => {
  it('arranca con la pelota arriba en el medio y los dos en su mitad', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, 0.6]);
    expect(m.ball.x).toBe(FIELD / 2); expect(m.ball.y).toBe(DROP_Y);
    expect(m.players[0].x).toBeLessThan(FIELD / 2); expect(m.players[1].x).toBeGreaterThan(FIELD / 2);
    expect(m.clock).toBe(HALF_T); expect(HALF_T).toBe(90); expect(m.half).toBe(1);
  });
  it('la pelota del medio cae muy rápido y en el primer pique sale para un lado al azar (después flota y pica mucho)', () => {
    const lados = new Set<number>();
    for (let k = 1; k <= 12; k++) {
      const m = newFutbol('moon', ['cometa', 'inferno'], [null, null], seeded(k * 104729 + 7));
      play(m); m.players[0].x = 2.5; m.players[1].x = FIELD - 2.5;
      expect(m.ball.vx).toBe(0); expect(m.ball.vy).toBeLessThan(-10); // baja derecho y rápido
      let t = 0; while (m.ball.vy < 0 && t < 3) { stepFutbol(m, [noFInput(), noFInput()], 1 / 60); t += 1 / 60; }
      expect(t).toBeLessThan(0.6); // (ya picó)
      expect(Math.abs(m.ball.vx)).toBeGreaterThan(2); lados.add(Math.sign(m.ball.vx));
      let top = 0; for (let q = 0; q < 90; q++) { stepFutbol(m, [noFInput(), noFInput()], 1 / 60); top = Math.max(top, m.ball.y); }
      expect(top).toBeGreaterThan(3); // y vuelve a subir alto
    }
    expect(lados.size).toBe(2); // (a veces para un lado y a veces para el otro)
  });
  it('el salto es de astronauta: alto, largo y con la pose de flotar', () => {
    const m = newFutbol('industrial', ['frost', 'inferno'], [null, null]);
    play(m); m.ball.x = FIELD / 2; m.ball.y = 9;
    const up = { ...noFInput(), up: true };
    stepFutbol(m, [up, noFInput()], 1 / 60);
    let air = 0, top = 0;
    while (!m.players[0].ground || air < 0.05) { stepFutbol(m, [noFInput(), noFInput()], 1 / 60); air += 1 / 60; top = Math.max(top, m.players[0].y); if (air > 0.4 && !m.players[0].ground) expect(m.players[0].action).toBe('float'); if (air > 4) break; }
    expect(air).toBeGreaterThan(1.3); expect(top).toBeGreaterThan(2.2);
  });
  it('la patada manda la pelota hacia el arco rival', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); const p = m.players[0]; p.x = 8; m.players[1].x = 18;
    m.ball.x = 8.75; m.ball.y = BR; m.ball.vx = 0; m.ball.vy = 0;
    const ev = run(m, 0.05, [{ ...noFInput(), kick: true }, noFInput()]);
    run(m, KICK_T, [noFInput(), noFInput()], ev);
    expect(ev.some(e => e.type === 'kick' && e.side === 0)).toBe(true);
    expect(m.ball.vx).toBeGreaterThan(6); expect(m.ball.vy).toBeGreaterThan(2);
  });
  it('gol: la pelota entra debajo del travesaño (y suma el rival del arco)', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); m.players[0].x = 10; m.players[1].x = 12;
    m.ball.x = FIELD - GOAL_D - 0.5; m.ball.y = 1.2; m.ball.vx = 6; m.ball.vy = 0;
    const ev = run(m, 0.6);
    expect(ev.some(e => e.type === 'goal' && e.side === 0)).toBe(true);
    expect(m.score).toEqual([1, 0]); expect(m.phase).toBe('goal');
    run(m, 3); expect(m.phase === 'kickoff' || m.phase === 'play').toBe(true); expect(m.ball.x).toBeCloseTo(FIELD / 2, 0);
  });
  it('el travesaño la hace rebotar (y suena como el palo)', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); m.players[0].x = 8; m.players[1].x = 12;
    m.ball.x = 0.8; m.ball.y = GOAL_H + 2; m.ball.vx = 0; m.ball.vy = -6;
    const ev = run(m, 0.5);
    expect(ev.some(e => e.type === 'post')).toBe(true);
    expect(m.score).toEqual([0, 0]);
  });
  it('dos tiempos de 1 minuto y medio; si empatan, gol de oro', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); m.clock = 0.01; m.ball.x = FIELD / 2; m.ball.y = 9;
    const ev1 = run(m, 0.1); expect(ev1.length).toBeGreaterThan(0); expect(m.phase).toBe('half'); expect(m.half).toBe(2); expect(m.clock).toBe(HALF_T);
    let ev = run(m, 4.5); expect(ev.some(e => e.type === 'voice' && e.half === 2)).toBe(true);
    play(m); m.clock = 0.01; ev = run(m, 0.1);
    expect(m.half).toBe(3); expect(ev.some(e => e.type === 'golden')).toBe(true);
    run(m, 4.5); play(m);
    m.ball.x = GOAL_D + 0.2; m.ball.y = 1; m.ball.vx = -6; m.ball.vy = 0; m.players[0].x = 8; m.players[1].x = 12;
    run(m, 0.6); expect(m.winner).toBe(0); // (en el gol de oro siguen cambiados de lado: el de la izquierda ataca el arco izquierdo)
    run(m, 3); expect(m.phase).toBe('end');
  });
  it('si no empatan, termina al final del segundo tiempo', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    m.half = 2; m.score = [2, 1]; play(m); m.clock = 0.01; m.ball.y = 9;
    const ev = run(m, 0.1);
    expect(m.phase).toBe('end'); expect(m.winner).toBe(0); expect(ev.some(e => e.type === 'end')).toBe(true);
  });
  it('la máquina juega: en un partido entero se hacen goles y siempre termina', () => {
    let goals = 0;
    for (let s = 1; s <= 4; s++) {
      const m = newFutbol('industrial', ['cometa', 'bruto'], [0.6, 0.9], seeded(s * 77));
      let t = 0; while (m.phase !== 'end' && t < 900) { stepFutbol(m, [noFInput(), noFInput()], 1 / 60); takeFutbolEvents(m); t += 1 / 60; }
      expect(m.phase).toBe('end'); expect(m.winner).not.toBeNull(); goals += m.score[0] + m.score[1];
    }
    expect(goals).toBeGreaterThan(4);
  });
  it('el resultado simulado del mundial nunca es empate y el reloj se lee bien', () => {
    const r = seeded(9);
    for (let k = 0; k < 200; k++) { const [w, l] = futbolScore(r); expect(w).toBeGreaterThan(l); }
    expect(clockText(180)).toBe('3:00'); expect(clockText(65.2)).toBe('1:06'); expect(clockText(0)).toBe('0:00');
  });
  it('en el segundo tiempo cambian de lado (y el gol cuenta para el que ataca ese arco)', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    expect(dirOf(m, 0)).toBe(1);
    play(m); m.clock = 0.01; m.ball.y = 9; run(m, 0.1); run(m, 4.5);
    expect(m.half).toBe(2); expect(dirOf(m, 0)).toBe(-1); expect(dirOf(m, 1)).toBe(1);
    expect(m.players[0].x).toBeGreaterThan(FIELD / 2); expect(m.players[1].x).toBeLessThan(FIELD / 2);
    expect(m.players[0].facing).toBe(-1);
    play(m); m.players[0].x = 12; m.players[1].x = 8;
    m.ball.x = GOAL_D + 0.3; m.ball.y = 1.2; m.ball.vx = -6; m.ball.vy = 0;
    run(m, 0.6); expect(m.score).toEqual([1, 0]);
  });
  it('cada luchador mira para donde corre', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); m.ball.y = 9;
    run(m, 0.3, [{ ...noFInput(), left: true }, { ...noFInput(), right: true }]);
    expect(m.players[0].facing).toBe(-1); expect(m.players[1].facing).toBe(1);
    run(m, 0.3, [{ ...noFInput(), right: true }, { ...noFInput(), left: true }]);
    expect(m.players[0].facing).toBe(1); expect(m.players[1].facing).toBe(-1);
    run(m, 0.3); expect(m.players[0].facing).toBe(1); // (quieto, sigue mirando para el último lado)
  });
  it('al final, el ovni le dispara al que perdió y explota (como en Kombat Penales)', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, 0.6]);
    m.half = 2; m.score = [0, 2]; play(m); m.clock = 0.01; m.ball.y = 9;
    const ev = run(m, FINALE_DELAY + 8);
    expect(m.winner).toBe(1); expect(m.finale?.loser).toBe(0);
    expect(ev.some(e => e.type === 'finale' && e.loser === 0)).toBe(true);
    expect(ev.some(e => e.type === 'deathStart')).toBe(true);
    expect(ev.some(e => e.type === 'boom')).toBe(true);
    expect(ev.some(e => e.type === 'done')).toBe(true); expect(m.done).toBe(true);
  });
  it('los goles en contra no valen: cae otra pelota del medio', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); m.players[0].x = 8; m.players[1].x = 12;
    m.ball.x = GOAL_D + 0.3; m.ball.y = 1.2; m.ball.vx = -6; m.ball.vy = 0; m.ball.shot = 0; m.ball.last = 0; // (la pateó el dueño del arco)
    const ev = run(m, 0.75);
    expect(ev.some(e => e.type === 'ownGoal' && e.side === 0)).toBe(true);
    expect(ev.some(e => e.type === 'goal')).toBe(false);
    expect(m.score).toEqual([0, 0]); expect(m.phase).toBe('play');
    expect(ev.some(e => e.type === 'bounce')).toBe(true); // (la nueva cayó del medio y ya picó)
    // si el último que la pateó fue el rival (aunque el arquero la toque con el cuerpo), el gol vale
    m.ball.x = GOAL_D + 0.3; m.ball.y = 1.2; m.ball.vx = -6; m.ball.vy = 0; m.ball.shot = 1; m.ball.last = 0;
    run(m, 0.4); expect(m.score).toEqual([0, 1]);
  });
  it('saltando, la barra espaciadora hace el giro: la clava para abajo y adelante, fuerte y con rebote', () => {
    const m = newFutbol('industrial', ['cometa', 'inferno'], [null, null]);
    play(m); const p = m.players[0]; p.x = 8; m.players[1].x = 15;
    m.ball.x = 13; m.ball.y = 9.5; m.ball.vy = 0; m.ball.drop = false; // (lejos, mientras salta)
    run(m, 1 / 60, [{ ...noFInput(), up: true }, noFInput()]);
    run(m, 0.35);
    expect(p.ground).toBe(false);
    p.facing = -1; // (aunque mire para atrás, gira hacia el arco rival)
    m.ball.x = p.x + 0.9; m.ball.y = p.y + 1.2; m.ball.vx = 0; m.ball.vy = 0;
    const ev = run(m, 0.2, [{ ...noFInput(), kick: true }, noFInput()]);
    expect(ev.some(e => e.type === 'spin')).toBe(true);
    expect(ev.some(e => e.type === 'spike' && e.side === 0)).toBe(true);
    expect(p.facing).toBe(1); expect(p.spinT).toBeGreaterThan(0);
    expect(m.ball.vx).toBeGreaterThan(9); expect(m.ball.vy).toBeLessThan(-3); expect(m.ball.spike).toBe(true);
    let down = 0; while (m.ball.vy <= 0 && down < 2) { stepFutbol(m, [noFInput(), noFInput()], 1 / 120); down += 1 / 120; }
    expect(m.ball.vy).toBeGreaterThan(5); // (picó sin perder fuerza)
    run(m, SPIN_T); expect(p.spinT).toBe(0);
  });
});
