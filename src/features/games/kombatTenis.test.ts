import { describe, expect, it } from 'vitest';
import { CHARGE_T, L, NET_X, chargeOf, newTenis, noTInput, pointsText, speedOfPower, stepTenis, takeTenisEvents, tenisScore, type TEvent, type TMatch } from './kombatTenis';

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
function play(m: TMatch, secs: number, input = noTInput) {
  const ev: TEvent[] = [];
  for (let t = 0; t < secs && !m.done; t += 1 / 60) { stepTenis(m, [input(), noTInput()], 1 / 60); ev.push(...takeTenisEvents(m)); }
  return ev;
}

describe('Kombat Tenis', () => {
  it('la barra de fuerza se llena y, si se sigue apretando, vuelve a empezar desde cero', () => {
    expect(chargeOf(0)).toBe(0);
    expect(chargeOf(CHARGE_T * 0.5)).toBeCloseTo(0.5);
    expect(chargeOf(CHARGE_T * 0.99)).toBeGreaterThan(0.95);
    expect(chargeOf(CHARGE_T * 1.1)).toBeCloseTo(0.1);
  });
  it('mucha diferencia entre la pelota lenta y la rápida', () => {
    expect(speedOfPower(1) / speedOfPower(0)).toBeGreaterThan(4.5);
  });
  it('los puntos de tenis: 15, 30, 40, iguales y ventaja', () => {
    expect(pointsText([0, 0])).toEqual(['0', '0']);
    expect(pointsText([2, 1])).toEqual(['30', '15']);
    expect(pointsText([3, 3])).toEqual(['40', '40']);
    expect(pointsText([4, 3])).toEqual(['AD', '40']);
    expect(pointsText([5, 6])).toEqual(['40', 'AD']);
  });
  it('dos máquinas juegan un partido completo hasta 3 games, con peloteos', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const m = newTenis('industrial', ['cometa', 'inferno'], [0.6, 0.6], seeded(seed));
      const ev = play(m, 900);
      expect(m.done).toBe(true);
      expect(Math.max(...m.games)).toBe(3);
      const hits = ev.filter(e => e.type === 'hit').length, points = ev.filter(e => e.type === 'point').length;
      expect(points).toBeGreaterThan(11);
      expect(hits / points).toBeGreaterThan(2.2); // (hay peloteo, no solo saques)
    }
  });
  it('la difícil le gana casi siempre a la fácil', () => {
    let wins = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const m = newTenis('industrial', ['cometa', 'inferno'], [0.9, 0.3], seeded(seed * 7));
      play(m, 900);
      if (m.winner === 0) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(7);
  });
  it('la persona saca: carga con la barra espaciadora, suelta cuando baja la pelota y la pelota pasa la red', () => {
    const m = newTenis('industrial', ['cometa', 'inferno'], [null, 0.6], seeded(3));
    play(m, 2.5); // el VS
    expect(m.phase).toBe('serve');
    let hold = true;
    const ev: TEvent[] = [];
    for (let t = 0; t < 4 && m.phase === 'serve'; t += 1 / 60) {
      const b = m.ball;
      if (b.tossed && b.vy < 0 && b.y < 2.9) hold = false;
      stepTenis(m, [{ ...noTInput(), hit: hold }, noTInput()], 1 / 60); ev.push(...takeTenisEvents(m));
    }
    expect(ev.some(e => e.type === 'hit' && e.side === 0)).toBe(true);
    for (let t = 0; t < 1.5 && m.ball.x < NET_X + 0.5 && m.phase === 'rally'; t += 1 / 60) stepTenis(m, [noTInput(), noTInput()], 1 / 60);
    expect(m.ball.x).toBeGreaterThan(NET_X);
    expect(m.ball.x).toBeLessThan(L + 9);
  });
  it('resultado simulado del mundial', () => {
    const [a, b] = tenisScore(seeded(2));
    expect(a).toBe(3); expect(b).toBeLessThan(3);
  });
});
