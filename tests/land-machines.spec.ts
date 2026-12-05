import { expect, test, type Page } from '@playwright/test';

// Land of Machines: menú, elección de máquina, partida, torneo y multijugador (en desarrollo existe window.__lom).
const BASE = '/MiniJuegos/';
type W = Window & { __lom: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const lom = (page: Page, f: string) => page.evaluate(`(() => { const g = window.__lom; return ${f}; })()`);
const toFight = (page: Page) => page.waitForFunction(() => { const g = (window as unknown as W).__lom; return g && g.phase === 'fight'; }, null, { timeout: 20_000 });

test('Land of Machines aparece en MiniJuegos y abre su menú', async ({ page }) => {
  await page.goto(BASE + '#/juegos');
  await page.getByRole('link', { name: /Land of Machines/ }).click();
  await expect(page.getByRole('heading', { name: 'Land of Machines', level: 1 })).toBeVisible();
  for (const m of ['Batalla', 'Multijugador', 'Torneo']) await expect(page.getByRole('button', { name: new RegExp(m) })).toBeVisible();
  await page.getByRole('button', { name: 'Controles' }).click();
  await expect(page.getByRole('dialog', { name: 'Controles' })).toBeVisible();
});

test('Batalla: grilla de 16 máquinas, se elige una y el rival, y se pelea con la vida en porcentaje', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-battle').click();
  await expect(page.locator('.lom-cell')).toHaveCount(16);
  await page.getByTestId('lom-cell-mechatiger').click();
  await page.getByTestId('lom-pick-rival').click();
  await page.getByTestId('lom-cell-bluetank').click();
  await page.getByTestId('lom-confirm').click();
  await expect(page.locator('.lom-vs')).toBeVisible();
  await toFight(page);
  await expect(page.getByTestId('lom-life-0')).toHaveText('100%');
  await expect(page.getByTestId('lom-life-1')).toHaveText('100%');
  expect(await lom(page, 'g.ms.map(m => m.id).join()')).toBe('mechatiger,bluetank');
  // moverse, apuntar y disparar: el misil sale y la máquina usa la imagen con el cañón levantado
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('KeyW'); await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight'); await page.keyboard.up('KeyW');
  expect(await lom(page, 'g.ms[0].aim')).toBeGreaterThan(22);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as W).__lom.ms[0].shots > 0);
  // daño: baja el porcentaje de arriba
  await page.evaluate(() => { const g = (window as unknown as W).__lom; g.ms[1].hp = 37; });
  await expect(page.getByTestId('lom-life-1')).toHaveText('37%');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
  const t = await lom(page, 'g.t'); await page.waitForTimeout(300);
  expect(await lom(page, 'g.t')).toBe(t);
  await page.getByRole('button', { name: /Seguir/ }).click();
  // K.O.: resultado y revancha
  await page.evaluate(() => { const g = (window as unknown as W).__lom; const m = g.ms[0]; m.human = false; m.ai = { think: 0.1, goal: null, fireWhenAimed: false, moveDir: 0, moveT: 0, upT: 0, secT: 0, stuck: 0, lastX: m.x }; g.ms[1].hp = 1; });
  await expect(page.getByRole('dialog', { name: 'Resultado' })).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('lom-rematch').click();
  await toFight(page);
  expect(await lom(page, 'g.ms.map(m => m.hp).join()')).toBe('100,100');
});

test('Torneo: 8 rivales, se arranca abajo y al ganar se sube al siguiente', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-tower').click();
  await page.getByTestId('lom-cell-tank').click();
  await page.getByTestId('lom-confirm').click();
  await expect(page.locator('.lom-rung')).toHaveCount(8);
  await expect(page.getByTestId('lom-rung-0')).toHaveClass(/lom-rung--now/);
  await page.getByTestId('lom-ladder-go').click();
  await toFight(page);
  await page.evaluate(() => { const g = (window as unknown as W).__lom; g.ms[1].hp = 0.01; g.ms[1].human = true; const m = g.ms[0]; m.human = false; m.ai = { think: 0.1, goal: null, fireWhenAimed: false, moveDir: 0, moveT: 0, upT: 0, secT: 0, stuck: 0, lastX: m.x }; });
  await page.getByTestId('lom-next').click({ timeout: 60_000 });
  await expect(page.getByTestId('lom-rung-1')).toHaveClass(/lom-rung--now/);
  await expect(page.getByTestId('lom-rung-0')).toHaveClass(/lom-rung--done/);
});

test('Multijugador: cada jugador elige su máquina y usa sus teclas', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-multi').click();
  await page.getByTestId('lom-cell-redbot').click();
  await page.getByTestId('lom-cell-killership').click();
  await page.getByTestId('lom-confirm').click();
  await toFight(page);
  expect(await lom(page, 'g.ms.map(m => m.human).join()')).toBe('true,true');
  const x = await lom(page, 'g.ms.map(m => m.x)') as number[];
  await page.keyboard.down('KeyD'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500);
  await page.keyboard.up('KeyD'); await page.keyboard.up('ArrowLeft');
  const y = await lom(page, 'g.ms.map(m => m.x)') as number[];
  expect(y[0]).toBeGreaterThan(x[0]); expect(y[1]).toBeLessThan(x[1]);
  await page.keyboard.press('KeyF'); await page.keyboard.press('KeyL');
  await page.waitForFunction(() => (window as unknown as W).__lom.ms.every((m: { shots: number }) => m.shots > 0));
});
