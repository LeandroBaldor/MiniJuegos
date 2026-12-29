import { describe, expect, it } from 'vitest';
import { G, blast, newWorld, reaches, shove, solid, square, stepWorld, topAt, type Solid, type World } from './landFightersBoxes';

const DT = 1 / 120, floor = solid(1, [[-9, -1], [9, -1], [9, 1], [-9, 1]], 0, -1);
const world = (...solids: Solid[]): World => ({ ...newWorld(), solids });
const run = (w: World, s: number, each?: () => void) => { for (let t = 0; t < s; t += DT) { stepWorld(w, DT, [floor]); each?.(); } };
const square90 = (a: number) => { const q = Math.PI / 2, r = ((a % q) + q) % q; return Math.min(r, q - r); };

describe('Land of Fighters: la física de las cajas', () => {
  it('caen con gravedad: cada vez más rápido', () => { const b = square(10, 0.8, 0, 8), w = world(b); run(w, 0.5); expect(b.vy).toBeCloseTo(-G * 0.5, 0); expect(8 - b.y).toBeCloseTo(G * 0.125, 0); });
  it('al apoyarse se queda quieta, sin hundirse ni temblar', () => { const b = square(10, 0.8, 0, 2), w = world(b); run(w, 4); expect(b.y).toBeGreaterThan(0.39); expect(b.y).toBeLessThan(0.402); let move = 0; run(w, 2, () => { move = Math.max(move, Math.hypot(b.vx, b.vy) + Math.abs(b.w)); }); expect(move).toBeLessThan(0.03); });
  it('una caja que cae de esquina rota hasta apoyar una cara', () => { for (const a of [0.3, 0.7, 1.1, 2]) { const b = square(10, 0.8, 0, 3); b.a = a; const w = world(b); run(w, 5); expect(square90(b.a), `${a}`).toBeLessThan(0.03); expect(b.y).toBeCloseTo(0.4, 1); expect(Math.abs(b.w)).toBeLessThan(0.05); } });
  it('una pila derecha de cinco se sostiene sola', () => { const all = [0, 1, 2, 3, 4].map(i => square(10 + i, 0.8, 0.02 * (i % 2), 0.4 + i * 0.801)), w = world(...all); run(w, 8); all.forEach((b, i) => { expect(b.y, `${i}`).toBeCloseTo(0.4 + i * 0.8, 1); expect(Math.abs(b.x)).toBeLessThan(0.08); }); });
  it('si asoma más de la mitad, se cae girando', () => { const a = square(10, 0.8, 0, 0.4), b = square(11, 0.8, 0.5, 1.21), w = world(a, b); run(w, 3); expect(b.y).toBeLessThan(0.75); expect(b.x).toBeGreaterThan(0.6); expect(Math.abs(b.a)).toBeGreaterThan(0.2); });
  it('un golpe de costado la corre y la fricción la frena', () => { const b = square(10, 0.8, 0, 0.4), w = world(b); run(w, 0.3); shove(b, 3 / b.ix, 0, b.x, b.y); run(w, 3); expect(b.x).toBeGreaterThan(0.3); expect(b.x).toBeLessThan(2.5); expect(Math.abs(b.vx)).toBeLessThan(0.02); });
  it('chocan entre ellas y se pasan el impulso', () => { const a = square(10, 0.8, -1.5, 0.4), b = square(11, 0.8, 0, 0.4), w = world(a, b); run(w, 0.2); shove(a, 8 / a.ix, 0, a.x, a.y); run(w, 2); expect(b.x).toBeGreaterThan(0.1); expect(b.x - a.x).toBeGreaterThan(0.78); });
  it('la onda expansiva las tira para afuera, más a las de cerca, y las hace girar', () => {
    const near = square(10, 0.8, 0.9, 0.4), far = square(11, 0.8, 2.2, 0.4), left = square(12, 0.8, -0.9, 0.4), out = square(13, 0.8, 6, 0.4); blast([near, far, left, out], 0, 0.3, 5, 2.4);
    expect(near.vx).toBeGreaterThan(2); expect(near.vx).toBeGreaterThan(far.vx * 1.5); expect(far.vx).toBeGreaterThan(0); expect(left.vx).toBeLessThan(-2); expect(near.vy).toBeGreaterThan(0.5); expect(Math.abs(near.w)).toBeGreaterThan(0.5); expect(out.vx).toBe(0);
  });
  it('sabe si un punto la toca y la altura de su cara de arriba, aunque esté girada', () => { const b = square(10, 0.8, 0, 1); expect(topAt(b, 0.2)).toBeCloseTo(1.4); expect(topAt(b, 2)).toBe(-Infinity); expect(reaches(b, 0.4, 0.45, 1, 0.1)).toBe(true); b.a = Math.PI / 4; expect(topAt(b, 0)).toBeCloseTo(1 + 0.4 * Math.SQRT2); expect(reaches(b, 0.4, 0.38, 1.38, 0.05)).toBe(false); });
});
