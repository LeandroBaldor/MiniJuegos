import { expect, test, type Page } from '@playwright/test';

// Mansión Umbral: tarjeta, inicio, la carta, el mayordomo, juntar la vela, el corte de luz y el menú de la derecha
// (en desarrollo existe window.__mn, que devuelve el juego).
const BASE = '/MiniJuegos/';
const mn = (page: Page, f: string) => page.evaluate(`(() => { const g = window.__mn(); return ${f}; })()`);

test('Mansión Umbral: se abre desde Juegos, empieza con la carta y se habla con Ambrosio', async ({ page }) => {
  await page.goto(BASE + '#/juegos');
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:mansion-partida'));
  await page.getByRole('link', { name: /Mansión Umbral/ }).click();
  await expect(page.getByRole('heading', { name: 'Mansión Umbral', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  // Arranca leyendo la carta de E. Valdemar.
  await expect(page.getByTestId('mn-doc')).toContainText('3:33');
  await page.getByRole('button', { name: /Cerrar/ }).click();
  await expect(page.getByTestId('mn-doc')).toHaveCount(0);
  await expect(page.getByTestId('mn-mission-title')).toHaveText('Una luz en la oscuridad');
  await expect(page.getByTestId('mn-story')).toHaveText('1/12');
  await expect(page.getByTestId('mn-room')).toHaveText('Entrada principal');
  // Al lado de Ambrosio, E abre el diálogo; las opciones se eligen con los números.
  await mn(page, `(() => { const a = g.npcs.find(n => n.id === 'ambrosio'); g.p.x = a.x; g.p.y = a.y + 1; })()`);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mn-dialog')).toContainText('Ambrosio');
  await page.keyboard.press('2');
  await page.keyboard.press('1');
  await expect(page.getByTestId('mn-dialog')).toContainText('vela');
  await page.getByRole('button', { name: /Voy a buscarlos/ }).click();
  await expect(page.getByTestId('mn-dialog')).toHaveCount(0);
  await expect(page.locator('.mn-objectives li').first()).toHaveClass(/mn-done/);
  // La vela: aparece en el inventario y al rato se corta la luz.
  await mn(page, `(() => { const it = g.items.find(i => i.what.item === 'vela'); g.p.x = it.x; g.p.y = it.y; })()`);
  await expect(page.getByTestId('mn-inv').getByRole('button', { name: 'Vela' })).toBeVisible();
  await expect(page.getByText('Se cortó la luz')).toBeVisible({ timeout: 10_000 });
  expect(await mn(page, 'g.lights')).toBe('off');
});

test('Mansión Umbral: la partida se guarda y se puede continuar', async ({ page }) => {
  await page.goto(BASE + '#/juegos/mansion');
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:mansion-partida'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await page.getByRole('button', { name: /Cerrar/ }).click();
  await mn(page, `(() => { const it = g.items.find(i => i.what.item === 'fosforos'); g.p.x = it.x; g.p.y = it.y; })()`);
  await expect(page.getByTestId('mn-inv').getByRole('button', { name: 'Fósforos' })).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await page.getByRole('link', { name: /Mansión Umbral/ }).click();
  await page.getByRole('button', { name: 'Continuar partida' }).click();
  await expect(page.getByTestId('mn-inv').getByRole('button', { name: 'Fósforos' })).toBeVisible();
});
