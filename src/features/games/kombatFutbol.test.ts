import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, planShot, releasePoint, segAt, type Points, type ShotAnim } from './kombatBasket';
import { CHAR_IDS } from './kombat';
import { GOAL, POST_X, buildShotPath, insideMouth } from './kombatFutbol';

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
