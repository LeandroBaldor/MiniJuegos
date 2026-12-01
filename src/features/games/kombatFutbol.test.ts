import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, ballAt, gradeOf, planShot, segAt, type Points } from './kombatBasket';
import { CORNER_X } from './kombatBasket';
import { ARC_R, BIG, FOOT_AHEAD, FOOT_SIDE, GOAL, PEN_SPOT, POST_X, SMALL, ballAtFeet, buildFutbolShot, footRelease, futbolOutcome, insideMouth, keeperAt, KEEPER_REACH, F_SPOTS, CENTER_SIDE, SIDES, START_ROW, fSpotOf, closestSide, pickMates, pickDefense, passTarget, laneCover } from './kombatFutbol';

// Recorre la trayectoria y anota cada vez que cruza la boca del arco (z = GOAL.z, de la cancha hacia la red).
function crossings(path: ReturnType<typeof buildFutbolShot>['path']) {
  const out: { x: number; y: number; inside: boolean }[] = []; let prev: number[] | null = null;
  for (const s of path.segs) for (let i = 0; i <= 60; i++) {
    const p = segAt(s, (s.T * i) / 60);
    if (prev && prev[2] > GOAL.z && p[2] <= GOAL.z) out.push({ x: p[0], y: p[1], inside: insideMouth(p[0], p[1]) });
    prev = p;
  }
  return out;
}
describe('Kombat Football: el arco en vez del aro', () => {
  it('el arco está en la línea de fondo, centrado, más alto que los luchadores agachados y con la red atrás', () => {
    expect(GOAL.w).toBeGreaterThan(4); expect(GOAL.h).toBeGreaterThan(2); expect(POST_X).toBeCloseTo(GOAL.w / 2);
    expect(GOAL.z - GOAL.depth).toBeLessThan(0);
  });
  it('las líneas de fútbol: el área chica abarca el arco, el área grande abarca el área chica y entra en la cancha; el penal adentro y la medialuna afuera', () => {
    expect(SMALL.hw).toBeGreaterThan(POST_X); expect(BIG.hw).toBeGreaterThan(SMALL.hw); expect(BIG.d).toBeGreaterThan(SMALL.d);
    expect(BIG.hw).toBeLessThan(CORNER_X); expect(GOAL.z + BIG.d).toBeLessThan(14);
    expect(PEN_SPOT).toBeGreaterThan(SMALL.d); expect(PEN_SPOT).toBeLessThan(BIG.d); expect(PEN_SPOT + ARC_R).toBeGreaterThan(BIG.d);
  });
  it('22 lugares en 4 filas: 5 adentro del área grande, 7 alrededor (un poco más lejos de su línea) y dos filas de 5 hasta la mitad de cancha', () => {
    expect(F_SPOTS.map(s => s.id)).toEqual([...Array(22).keys()]);
    expect([0, 1, 2, 3].map(r => F_SPOTS.filter(s => s.row === r).length)).toEqual([5, 7, 5, 5]); expect(SIDES).toEqual([5, 7, 5, 5]);
    const inBig = F_SPOTS.filter(s => s.row === 0), out = F_SPOTS.filter(s => s.row === 1);
    for (const s of inBig) { expect(s.points).toBe(2); expect(Math.abs(s.x)).toBeLessThan(BIG.hw - 0.5); expect(s.z).toBeLessThan(GOAL.z + BIG.d - 0.5); expect(Math.abs(s.x) > SMALL.hw || s.z > GOAL.z + SMALL.d).toBe(true); }
    const gap = (s: { x: number; z: number }) => { const dx = Math.max(0, Math.abs(s.x) - BIG.hw), dz = Math.max(0, s.z - GOAL.z - BIG.d); return Math.hypot(dx, dz); };
    for (const s of out) { expect(s.points).toBe(3); expect(gap(s)).toBeGreaterThan(0.8); expect(Math.abs(s.x)).toBeLessThan(7.5); }
    // las dos filas nuevas: más lejos que la de alrededor y antes de la mitad de cancha (z 14); la última es la de la mitad
    const r2 = F_SPOTS.filter(s => s.row === 2), r3 = F_SPOTS.filter(s => s.row === 3);
    expect(Math.min(...r2.map(s => s.z))).toBeGreaterThan(Math.max(...out.map(s => s.z)) + 1.5); expect(Math.min(...r3.map(s => s.z))).toBeGreaterThan(Math.max(...r2.map(s => s.z)) + 1.5);
    expect(Math.max(...r3.map(s => s.z))).toBeLessThan(14); expect(START_ROW).toBe(3); expect(fSpotOf(START_ROW, CENTER_SIDE[START_ROW]).x).toBe(0);
    for (let r = 0; r < 4; r++) { const row = F_SPOTS.filter(s => s.row === r); for (let i = 1; i < row.length; i++) expect(row[i].x).toBeGreaterThan(row[i - 1].x); expect(row[CENTER_SIDE[r]].x).toBe(0); }
    expect(fSpotOf(1, 3).id).toBe(8); expect(closestSide(1, fSpotOf(0, 0).x)).toBe(2); expect(closestSide(0, fSpotOf(1, 6).x)).toBe(4); expect(closestSide(2, fSpotOf(3, 4).x)).toBe(4);
  });
  it('4 contra 4: compañeros repartidos, defensores tapando la línea del que patea, y el pase según la flecha', () => {
    const rnd = (() => { let x = 7; return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; }; })();
    for (let shooter = 0; shooter < 22; shooter++) {
      const mates = pickMates(shooter, rnd), defs = pickDefense(shooter, mates, rnd, 1);
      expect(new Set([shooter, ...mates, ...defs]).size).toBe(7);
      // el primer defensor es el que mejor tapa la línea del que patea (entre los círculos libres)
      const best = Math.max(...F_SPOTS.filter(sp => ![shooter, ...mates].includes(sp.id)).map(sp => laneCover(F_SPOTS[shooter], sp)));
      expect(laneCover(F_SPOTS[shooter], F_SPOTS[defs[0]])).toBeGreaterThan(best - 0.35);
    }
    const from = { x: 0, z: 7 }, m = [{ x: -4, z: 7 }, { x: 4, z: 7.5 }, { x: 0, z: 3 }];
    expect(passTarget(from, m, 'left')).toBe(0); expect(passTarget(from, m, 'right')).toBe(1); expect(passTarget(from, m, 'up')).toBe(2); expect(passTarget(from, m, 'down')).toBe(-1);
    expect(laneCover({ x: 0, z: 8 }, { x: 0, z: 4 })).toBeCloseTo(1); expect(laneCover({ x: 0, z: 8 }, { x: 5, z: 4 })).toBe(0);
  });
  it('los remates hacen mucha curva: a mitad de camino la pelota se abre de costado más de medio metro (y vuelve)', () => {
    for (const id of [8, 19, 2]) {
      const spot = F_SPOTS[id], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(spot.points, 0, 1), 9);
      const s0 = shot.path.segs[0], last = shot.path.segs.find(x => x.end === 'net')!, end = [last.p0[0] + last.v0[0] * last.T, last.p0[2] + last.v0[2] * last.T];
      let dev = 0;
      for (const sg of shot.path.segs) { if (sg.end === 'floor') break; for (let i = 0; i <= 4; i++) { const p = segAt(sg, (sg.T * i) / 4), u = (p[2] - rel[2]) / (end[1] - rel[2]); dev = Math.max(dev, Math.abs(p[0] - (rel[0] + (end[0] - rel[0]) * u))); } }
      expect(dev).toBeGreaterThan(0.5); expect(s0.p0[0]).toBeCloseTo(rel[0]);
    }
  });
  it('la pelota va en los pies: en el piso, adelante del luchador, hacia el arco; el remate sale de ahí', () => {
    for (const spot of SPOTS) {
      const p = ballAtFeet(spot.x, spot.z), r = footRelease(spot);
      expect(p[1]).toBeCloseTo(BALL_R); expect(Math.hypot(p[0] - spot.x, p[2] - spot.z)).toBeCloseTo(Math.hypot(FOOT_AHEAD, FOOT_SIDE));
      expect(Math.hypot(p[0], p[2] - GOAL.z)).toBeLessThan(Math.hypot(spot.x, spot.z - GOAL.z)); // (adelante: más cerca del arco)
      expect(r[1]).toBeLessThan(BALL_R + 0.05);
    }
  });
  it('el resultado sale de la franja de la barra: negra afuera, naranja la tapa el arquero, amarilla 50 % y verde gol seguro', () => {
    expect(futbolOutcome('miss', 0.1)).toBe('out'); expect(futbolOutcome('miss', 0.9)).toBe('out');
    expect(futbolOutcome('hard', 0.1)).toBe('save'); expect(futbolOutcome('hard', 0.9)).toBe('save');
    expect(futbolOutcome('soft', 0.2)).toBe('goal'); expect(futbolOutcome('soft', 0.7)).toBe('save');
    expect(futbolOutcome('clean', 0.1)).toBe('goal'); expect(futbolOutcome('clean', 0.99)).toBe('goal');
    let goals = 0; for (let i = 0; i < 1000; i++) if (futbolOutcome('soft', (i + 0.5) / 1000) === 'goal') goals++;
    expect(goals).toBe(500);
  });
  it('desde los 22 lugares (con mucha curva): los goles entran por la boca del arco; las atajadas y los de afuera nunca entran; el arquero llega donde la tapa', () => {
    const kinds = new Set<string>();
    for (const spot of F_SPOTS) for (let k = 0; k <= 40; k += 2) for (const roll of [0.2, 0.8]) {
      const signed = -1 + k / 20, points = spot.points as Points, grade = gradeOf(points, Math.abs(signed)), outcome = futbolOutcome(grade, roll);
      const shot = buildFutbolShot(footRelease(spot), spot, grade, outcome, planShot(points, signed, k + spot.id), k * 7 + spot.id), path = shot.path, cs = crossings(path);
      kinds.add(`${grade}-${outcome}-${shot.keeper.dive}`);
      expect(path.made).toBe(outcome === 'goal');
      if (outcome === 'goal') { expect(cs.length).toBeGreaterThan(0); expect(cs[0].inside).toBe(true); expect(path.enterNet).not.toBeNull(); expect(shot.keeper.save).toBe(false); }
      else expect(cs.some(c => c.inside)).toBe(false);
      if (outcome === 'save') { // la pelota llega a las manos del arquero justo cuando él llega ahí
        const hit = path.events.find(e => e.type === 'board')!; expect(hit).toBeTruthy();
        const b = ballAt(path, hit.t), kp = keeperAt(shot.keeper, hit.t);
        const hands = shot.keeper.x + (shot.keeper.dive === 'strong' ? shot.keeper.side * KEEPER_REACH : 0); expect(Math.abs(b[0] - hands)).toBeLessThan(0.05); expect(Math.abs(kp.x - shot.keeper.x)).toBeLessThan(0.25);
        expect(shot.keeper.dive).toBe(grade === 'soft' ? 'strong' : 'step');
      }
      if (outcome === 'goal' && grade === 'soft') expect(shot.keeper.dive).toBe('strong'); // (en la amarilla se tira fuerte aunque sea gol)
      if (outcome === 'goal' && grade === 'clean') expect(path.segs[0].T).toBeLessThan(0.75); // (el verde es un remate fuerte)
      for (const sg of path.segs) for (let i = 0; i <= 20; i++) expect(segAt(sg, (sg.T * i) / 20)[1]).toBeGreaterThanOrEqual(BALL_R - 1e-6);
      expect(path.resolveAt).toBeGreaterThan(0); expect(path.resolveAt).toBeLessThanOrEqual(path.duration + 1e-9);
    }
    for (const k of ['clean-goal-late', 'soft-goal-strong', 'soft-save-strong', 'hard-save-step', 'miss-out-step']) expect(kinds.has(k)).toBe(true);
  }, 20_000);
});
