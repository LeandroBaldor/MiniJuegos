import { expect, test } from '@playwright/test';

const BASE = '/MiniJuegos/';
type Dev = { __lof: { fighter: () => { id: string; x: number; count: { punch: number; kick: number; jump: number }; phase: string } } };

test('Land of Fighters: en construcción en la lista; se elige personaje (Modelo o Mecha Rojo), camina, salta y tira piña y patada', async ({ page }, info) => {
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
  await expect(page.locator('.lof-card canvas[data-ready]')).toHaveCount(2, { timeout: 60000 });
  await page.keyboard.press('ArrowRight'); await expect(page.getByTestId('lof-card-mecha')).toHaveClass(/lof-card--on/); await page.keyboard.press('Enter');
  await expect(page.getByRole('img', { name: 'Mecha Rojo en el hangar' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Esqueleto' })).toBeVisible({ timeout: 60000 });
  expect(await page.evaluate(() => (window as unknown as Dev).__lof.fighter().id)).toBe('mecha');
  const state = () => page.evaluate(() => { const f = (window as unknown as Dev).__lof.fighter(); return { x: f.x, phase: f.phase, ...f.count }; });
  await page.keyboard.down('ArrowRight'); await expect.poll(async () => (await state()).x, { timeout: 20000 }).toBeGreaterThan(0.3); await page.keyboard.up('ArrowRight');
  await page.keyboard.press('z'); await expect.poll(async () => (await state()).punch).toBe(1);
  await page.waitForTimeout(1200); await page.keyboard.press('x'); await expect.poll(async () => (await state()).kick).toBe(1);
  await expect.poll(async () => { await page.keyboard.press('ArrowUp'); return (await state()).jump; }, { timeout: 20000 }).toBeGreaterThan(0);
  if (info.project.name === 'mobile') { const was = (await state()).punch; await expect.poll(async () => { await page.getByRole('button', { name: 'Piña' }).tap(); return (await state()).punch; }, { timeout: 20000 }).toBeGreaterThan(was); }
  await page.getByRole('button', { name: 'Esqueleto' }).click(); await expect(page.getByRole('button', { name: 'Esqueleto' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeHidden();
  await page.getByRole('button', { name: 'Personajes' }).click(); await page.getByTestId('lof-card-modelo').click();
  await expect(page.getByRole('img', { name: 'Modelo en el hangar' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Pausa' }).first()).toBeVisible({ timeout: 60000 });
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.locator('.games-list')).toBeVisible(); expect(errors).toEqual([]);
});
