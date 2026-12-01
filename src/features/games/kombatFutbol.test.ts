import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, planShot, releasePoint, segAt, type Points, type ShotAnim } from './kombatBasket';
import { CHAR_IDS } from './kombat';
import { CORNER_X } from './kombatBasket';
import { ARC_R, BIG, GOAL, PEN_SPOT, POST_X, SMALL, buildShotPath, insideMouth } from './kombatFutbol';

// Recorre la trayectoria y anota cada vez que cruza la boca del arco (z = GOAL.z, de la cancha hacia la red).
function crossings(path: ReturnType<typeof buildShotPath>) {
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
  it('desde los seis lugares: los que entran cruzan la boca entre los palos y debajo del travesaño; los que fallan nunca entran', () => {
    const anims = new Set<ShotAnim>();
    for (const spot of SPOTS) for (const char of CHAR_IDS.slice(0, 4)) for (let k = 0; k <= 40; k++) {
      const signed = -1 + k / 20, points = spot.points as Points, plan = planShot(points, signed, k + spot.id);
      anims.add(plan.anim);
      const path = buildShotPath(releasePoint(spot, char), plan), cs = crossings(path);
      if (path.made) { expect(cs.length).toBeGreaterThan(0); expect(cs[0].inside).toBe(true); expect(path.enterNet).not.toBeNull(); }
      else expect(cs.some(c => c.inside)).toBe(false);
      for (const s of path.segs) for (let i = 0; i <= 20; i++) expect(segAt(s, (s.T * i) / 20)[1]).toBeGreaterThanOrEqual(BALL_R - 1e-6); // (nunca atraviesa el piso)
      expect(path.resolveAt).toBeGreaterThan(0); expect(path.resolveAt).toBeLessThanOrEqual(path.duration + 1e-9);
    }
    expect(anims.size).toBeGreaterThan(8);
  });
});
