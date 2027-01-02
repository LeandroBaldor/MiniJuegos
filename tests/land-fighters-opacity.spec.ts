import { test, expect } from '@playwright/test';

test('Land of Fighters mantiene opacas las uniones al caminar y atacar', async ({ page }) => {
  test.setTimeout(200000);
  await page.goto('/MiniJuegos/');
  const holes = await page.evaluate(async () => {
    const root = '/MiniJuegos/src/features/games/landFighters';
    const { newFighter, stepFighter, noFighterInput } = await import(root + '.ts');
    const { loadPuppet } = await import(root + 'View.ts');
    const { DRAWN, advanceGait, robotPose } = await import(root + 'Robot.ts');
    const { newArms, stepArms, poseArms } = await import(root + 'Arms.ts');
    const { blend, solve, unflat, newBlender, newSkeleton } = await import(root + 'Rig.ts');
    const c = document.createElement('canvas');
    c.width = c.height = 720;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const missing: Record<string, number> = {};
    for (const id of Object.keys(DRAWN)) {
      const f = newFighter(id), art = await loadPuppet(id), b = newBlender(), arms = newArms(), sk = newSkeleton(), R = DRAWN[id];
      let gait = 0;
      const dt = 1 / 60;
      for (let frame = 0; frame < 210; frame++) {
        stepFighter(f, { ...noFighterInput(), right: frame < 50, left: frame >= 50 && frame < 95,
          kick: frame === 100, punch: frame === 160 || frame === 177 }, dt);
        const pose = blend(b, f, frame * dt, dt), p = unflat(pose);
        solve(pose, sk);
        ctx.resetTransform();
        ctx.clearRect(0, 0, 720, 720);
        ctx.setTransform(150, 0, 0, -150, 360, 640);
        art.draw(ctx, f, frame * dt, dt);
        const sample = (name: string, x: number, y: number) => {
          const alpha = ctx.getImageData(360 + x * f.face * 150 / (R.px ?? 1), 640 - y * 150 / (R.px ?? 1), 1, 1).data[3];
          const key = id + '/' + name;
          if (alpha < 250) missing[key] = (missing[key] || 0) + 1;
        };
        const walk = advanceGait(gait, f, dt); gait = walk.weight;
        const m = robotPose(R, sk, f.face, { L: 1 - p.freeL[0], R: 1 - p.freeR[0] }, walk.wide, 0, walk);
        stepArms(arms, f, f.move === 'slam' ? 'slam' : null, dt); // (el brazo que baja después del gancho tiene su propio arco)
        poseArms(m, R, f.face, arms);
        for (const side of ['L', 'R']) {
          for (const joint of ['shoulder', 'elbow', 'knee', 'ankle', 'hip']) {
            const [x, y] = m[joint][side];
            sample(joint, x, y);
          }
          sample('waist', ...m.waist);
          if (frame < 95) {
            for (const [a, b] of [['hip', 'knee'], ['knee', 'ankle'], ['shoulder', 'elbow'], ['elbow', 'fist']]) {
              const [x, y] = m[a][side], [u, v] = m[b][side];
              for (const t of [0.15, 0.35, 0.5, 0.65, 0.85]) sample(a + '-' + b, x + (u - x) * t, y + (v - y) * t);
            }
          }
          if (R.soft) sample('belt', (m.hip[side][0] + m.waist[0]) / 2, (m.hip[side][1] + m.waist[1]) / 2);
          if (R.soft) for (let i = 1; i < 8; i++) {
            const t = i / 8;
            const [x, y] = m.shoulder[side], [u, v] = m.elbow[side];
            sample('arm', x + (u - x) * t, y + (v - y) * t);
          }
        }
      }
    }
    return missing;
  });
  expect(holes).toEqual({});
});
