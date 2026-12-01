import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, ballAt, gradeOf, planShot, segAt, type Points } from './kombatBasket';
import { CORNER_X } from './kombatBasket';
import { ARC_R, BIG, FOOT_AHEAD, FOOT_SIDE, GOAL, PEN_SPOT, POST_X, SMALL, ballAtFeet, buildFutbolShot, footRelease, futbolOutcome, insideMouth, keeperAt, KEEPER_REACH, F_SPOTS, CENTER_SIDE, SIDES, START_ROW, START_SPOT, FIELD_LEN, fSpotOf, closestSide, pickMates, pickDefense, passTarget, laneCover, stepSpot, blockAt, blockAlong, jumpLift, JUMP_LEN } from './kombatFutbol';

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
    expect(BIG.hw).toBeLessThan(CORNER_X); expect(GOAL.z + BIG.d).toBeLessThan(FIELD_LEN);
    expect(PEN_SPOT).toBeGreaterThan(SMALL.d); expect(PEN_SPOT).toBeLessThan(BIG.d); expect(PEN_SPOT + ARC_R).toBeGreaterThan(BIG.d);
  });
  it('29 lugares en 5 filas: los más cercanos bien lejos del arco (afuera del área grande) y la última en la mitad de cancha', () => {
    expect(F_SPOTS.map(s => s.id)).toEqual([...Array(29).keys()]);
    expect([0, 1, 2, 3, 4].map(r => F_SPOTS.filter(s => s.row === r).length)).toEqual([7, 7, 5, 5, 5]); expect(SIDES).toEqual([7, 7, 5, 5, 5]);
    const near = F_SPOTS.filter(s => s.row === 0);
    for (const s of near) { expect(s.points).toBe(2); expect(s.z - GOAL.z).toBeGreaterThan(7); expect(s.z).toBeGreaterThan(GOAL.z + BIG.d + 2); expect(Math.abs(s.x)).toBeLessThan(7.5); }
    for (let r = 1; r < 5; r++) {
      const a = F_SPOTS.filter(s => s.row === r - 1), b = F_SPOTS.filter(s => s.row === r);
      expect(Math.min(...b.map(s => s.z))).toBeGreaterThan(Math.max(...a.map(s => s.z)) + 2.2);
      const row = F_SPOTS.filter(s => s.row === r); for (let i = 1; i < row.length; i++) expect(row[i].x).toBeGreaterThan(row[i - 1].x); expect(row[CENTER_SIDE[r]].x).toBe(0);
    }
    expect(F_SPOTS.filter(s => s.row >= 2).every(s => s.points === 3)).toBe(true);
    expect(Math.max(...F_SPOTS.map(s => s.z))).toBeLessThan(FIELD_LEN); expect(START_ROW).toBe(4); expect(START_SPOT).toBe(26); expect(fSpotOf(START_ROW, CENTER_SIDE[START_ROW]).x).toBe(0);
  });
  it('se mueve de a un círculo: ← → en la fila, ↑ a la fila de adelante (el de enfrente), ↓ a la de atrás', () => {
    expect(stepSpot(26, 'up')).toBe(21); expect(stepSpot(26, 'down')).toBe(-1); expect(stepSpot(26, 'left')).toBe(25); expect(stepSpot(24, 'left')).toBe(-1); expect(stepSpot(28, 'right')).toBe(-1);
    expect(stepSpot(14, 'up')).toBe(fSpotOf(1, closestSide(1, F_SPOTS[14].x)).id); expect(stepSpot(3, 'up')).toBe(-1); expect(stepSpot(10, 'up')).toBe(3);
    for (const s of F_SPOTS) for (const d of ['up', 'down'] as const) { const n = stepSpot(s.id, d); if (n >= 0) expect(Math.abs(F_SPOTS[n].row - s.row)).toBe(1); }
  });
  it('4 contra 4: compañeros repartidos, defensores tapando la línea del que patea, y el pase según la flecha', () => {
    const rnd = (() => { let x = 7; return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; }; })();
    for (let shooter = 0; shooter < 29; shooter++) {
      const mates = pickMates(shooter, rnd), defs = pickDefense(shooter, mates, rnd, 1);
      expect(new Set([shooter, ...mates, ...defs]).size).toBe(7);
      expect(mates.every(m => F_SPOTS[m].row > 0)).toBe(true); // (nadie solo adelante de todo desde el arranque)
      // el primer defensor marca: se para en el círculo de adelante del que tiene la pelota (si está libre)
      const front = stepSpot(shooter, 'up');
      if (front >= 0 && !mates.includes(front)) expect(defs[0]).toBe(front);
    }
    expect(pickDefense(26, [0, 1, 2], rnd, 1, [21], 2)).not.toContain(21); // (no usa los círculos excluidos)
    const from = { x: 0, z: 7 }, m = [{ x: -4, z: 7 }, { x: 4, z: 7.5 }, { x: 0, z: 3 }];
    expect(passTarget(from, m, 'left')).toBe(0); expect(passTarget(from, m, 'right')).toBe(1); expect(passTarget(from, m, 'up')).toBe(2); expect(passTarget(from, m, 'down')).toBe(-1);
    expect(laneCover({ x: 0, z: 8 }, { x: 0, z: 4 })).toBeCloseTo(1); expect(laneCover({ x: 0, z: 8 }, { x: 5, z: 4 })).toBe(0);
  });
  it('los remates hacen curva natural: se abren de costado (más en los largos, sin pasarse de metro y medio) y vuelven', () => {
    const devOf = (id: number) => {
      const spot = F_SPOTS[id], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(spot.points, 0, 1), 9);
      const s0 = shot.path.segs[0], last = shot.path.segs.find(x => x.end === 'net')!, end = [last.p0[0] + last.v0[0] * last.T, last.p0[2] + last.v0[2] * last.T];
      let dev = 0;
      for (const sg of shot.path.segs) { if (sg.end === 'floor') break; for (let i = 0; i <= 4; i++) { const p = segAt(sg, (sg.T * i) / 4), u = (p[2] - rel[2]) / (end[1] - rel[2]); dev = Math.max(dev, Math.abs(p[0] - (rel[0] + (end[0] - rel[0]) * u))); } }
      expect(s0.p0[0]).toBeCloseTo(rel[0]); return dev;
    };
    const near = devOf(3), far = devOf(26);
    expect(near).toBeGreaterThan(0.35); expect(far).toBeGreaterThan(near); expect(far).toBeLessThan(1.6);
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
    // desde muy lejos, la amarilla la ataja siempre (hay que clavarla en la verde)
    expect(futbolOutcome('soft', 0.01, true)).toBe('save'); expect(futbolOutcome('clean', 0.5, true)).toBe('goal');
  });
  it('desde los 29 lugares (con curva): los goles entran por la boca del arco; las atajadas y los de afuera nunca entran; el arquero llega donde la tapa', () => {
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
  }, 30_000);
  it('el bloqueo: la pelota sigue su camino hasta el defensor (sin saltar) y sale rebotada afuera de la cancha', () => {
    const spot = F_SPOTS[26], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(3, 0, 1), 9);
    const mid = ballAt(shot.path, 0.4), hit = blockAlong(shot.path, [{ x: mid[0], z: mid[2], h: 3 }])!;
    expect(hit).toBeTruthy();
    const b = blockAt(shot, hit.t, 5);
    expect(b.outcome).toBe('block'); expect(b.path.made).toBe(false); expect(b.path.enterNet).toBeNull();
    for (const t of [0.1, 0.2, hit.t - 0.01]) { const p = ballAt(b.path, t), q = ballAt(shot.path, t); expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThan(1e-6); }
    const end = ballAt(b.path, b.path.duration); expect(Math.abs(end[0])).toBeGreaterThan(7.5); expect(crossings(b.path).some(c => c.inside)).toBe(false);
    expect(jumpLift({ jumpAt: 1 }, 1 + JUMP_LEN / 2)).toBeGreaterThan(0.6); expect(jumpLift({ jumpAt: 1 }, 1 + JUMP_LEN + 0.1)).toBe(0); expect(jumpLift({ jumpAt: null }, 5)).toBe(0);
  });
});
