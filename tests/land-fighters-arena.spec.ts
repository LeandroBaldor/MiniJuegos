import { test, expect } from '@playwright/test';

test('Land of Fighters cubre los dos bordes al desplazarse, saltar y caer', async ({ page }) => {
  await page.goto('/MiniJuegos/');
  const gaps = await page.evaluate(async () => {
    const root = '/MiniJuegos/src/features/games/landFighters';
    const { ARENA, newFighter } = await import(root + '.ts');
    const { createFighterView } = await import(root + 'View.ts');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const missing: string[] = [];
    for (const stage of ['octagono', 'hangar']) {
      const view = await createFighterView(canvas, 'tony', 'champ', stage);
      for (const [w, h] of [[1024, 576], [1260, 390], [360, 640]]) {
        view.resize(w, h, 1);
        for (const [x, other, y] of [[-ARENA, -ARENA + 1, 0], [-ARENA, ARENA, 0], [ARENA, ARENA - 1, 1.8], [0, 1, 0], [ARENA - 2, ARENA, 0]]) {
          const f = { ...newFighter('tony'), x, y }, r = { ...newFighter('champ'), x: other, face: -1 };
          if (other === ARENA && x > 0) { r.hurt = 'ko'; r.hurtT = 1; }
          ctx.clearRect(0, 0, w, h);
          view.render(f, r, 1, 0.25);
          for (const column of [0, w - 1]) {
            const pixels = ctx.getImageData(column, 0, 1, h).data;
            let lit = 0;
            for (let j = 0; j < pixels.length; j += 4) {
              if (pixels[j + 3] !== 255) missing.push(stage + '/' + w + '/alpha');
              if (pixels[j] + pixels[j + 1] + pixels[j + 2] > 90) lit++;
            }
            if (lit < h * 0.05) missing.push([stage, w, column, x, y, lit].join('/'));
          }
        }
      }
    }
    return [...new Set(missing)];
  });
  expect(gaps).toEqual([]);
});
