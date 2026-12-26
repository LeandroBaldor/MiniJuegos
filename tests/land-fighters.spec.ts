import { expect, test } from '@playwright/test';

const BASE = '/MiniJuegos/';
type Dev = { __lof: { fighter: () => { id: string; x: number; count: { punch: number; kick: number; jump: number }; phase: string } } };

test('Land of Fighters: en construcción en la lista; se elige entre nueve personajes y dos escenarios, camina, salta y tira piña y patada', async ({ page }, info) => {
  test.setTimeout(120000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos`);
  const card = page.getByRole('link', { name: /Land of Fighters/ });
  await expect(card.locator('.game-card-wip')).toHaveText('En construcción');
  await card.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Land of Fighters');
  // La selección: con las flechas se marca y con ENTER se elige.
  await page.mouse.move(2, 2); // (el mouse quedó donde estaba la tarjeta de la lista)
  await expect(page.getByTestId('lof-card-modelo')).toHaveClass(/lof-card--on/);
  await expect(page.locator('.lof-card canvas[data-ready]')).toHaveCount(9, { timeout: 60000 });
  await page.keyboard.press('ArrowDown'); await expect(page.getByTestId(info.project.name === 'mobile' ? 'lof-card-tony' : 'lof-card-mantis')).toHaveClass(/lof-card--on/); await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight'); await expect(page.getByTestId('lof-card-red')).toHaveClass(/lof-card--on/); await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: 'Red Destroyer en el octágono' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Esqueleto' })).toBeVisible({ timeout: 60000 });
  expect(await page.evaluate(() => (window as unknown as Dev).__lof.fighter().id)).toBe('red');
  const state = () => page.evaluate(() => { const f = (window as unknown as Dev).__lof.fighter(); return { x: f.x, phase: f.phase, ...f.count }; });
  await page.keyboard.down('ArrowRight'); await expect.poll(async () => (await state()).x, { timeout: 20000 }).toBeGreaterThan(0.3); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('z'); await expect.poll(async () => (await state()).punch).toBe(1);
  await page.waitForTimeout(1200); await page.keyboard.press('x'); await expect.poll(async () => (await state()).kick).toBe(1);
  await expect.poll(async () => { await page.keyboard.press('ArrowUp'); return (await state()).jump; }, { timeout: 20000 }).toBeGreaterThan(0);
  if (info.project.name === 'mobile') { const was = (await state()).punch; await expect.poll(async () => { await page.getByRole('button', { name: 'Piña' }).tap(); return (await state()).punch; }, { timeout: 20000 }).toBeGreaterThan(was); }
  await page.getByRole('button', { name: 'Esqueleto' }).click(); await expect(page.getByRole('button', { name: 'Esqueleto' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeHidden();
  for (const [id, name] of [['f11', 'F11-800'], ['tony', 'Tony'], ['champ', 'Champ'], ['mantis', 'Mantis'], ['karate', 'Karate Man'], ['inferno', 'Inferno'], ['duro', 'El Duro'], ['modelo', 'Modelo']]) {
    await page.getByRole('button', { name: 'Personajes' }).click(); if (id === 'modelo') await page.getByRole('button', { name: 'Hangar' }).click(); await page.getByTestId(`lof-card-${id}`).click();
    await expect(page.getByRole('img', { name: `${name} en el ${id === 'modelo' ? 'hangar' : 'octágono'}` })).toBeVisible(); await expect(page.getByRole('button', { name: 'Pausa' }).first()).toBeVisible({ timeout: 60000 });
    const before = await state(); await page.keyboard.press('z'); await expect.poll(async () => (await state()).punch).toBeGreaterThan(before.punch);
  }
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.locator('.games-list')).toBeVisible(); expect(errors).toEqual([]);
});
