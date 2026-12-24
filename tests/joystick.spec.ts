import { expect, test, type Page } from '@playwright/test';

// Un joystick de mentira: `__pads` es lo que el navegador le entrega a la página.
const plug = (page: Page, count = 1) => page.addInitScript(n => {
  const pads = Array.from({ length: n }, (_, index) => ({ id: `Joystick ${index}`, index, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }));
  (window as unknown as { __pads: typeof pads }).__pads = pads;
  navigator.getGamepads = () => pads as unknown as Gamepad[];
}, count);
type W = { __pads: { axes: number[]; buttons: { pressed: boolean; value: number }[] }[] };
const set = (page: Page, button: number, on: boolean, pad = 0) => page.evaluate(([b, v, p]) => { const x = (window as unknown as W).__pads[p as number].buttons[b as number]; x.pressed = !!v; x.value = v ? 1 : 0; }, [button, on, pad] as const);
const frames = (page: Page) => page.evaluate(() => new Promise<void>(r => { let n = 4; const f = () => { if (--n) requestAnimationFrame(f); else r(); }; f(); }));
const press = async (page: Page, button: number, pad = 0) => { await set(page, button, true, pad); await frames(page); await set(page, button, false, pad); await frames(page); };
const A = 0, B = 1, SELECT = 8, START = 9, RIGHT = 15;

test.beforeEach(({ isMobile }) => { test.skip(isMobile, 'el joystick se prueba en la computadora'); });

test('Joystick: elige un juego de la lista, lo empieza, lo pausa, sigue y vuelve a la lista', async ({ page }) => {
  await plug(page);
  await page.goto('/MiniJuegos/#/juegos');
  await expect(page.locator('.joy-hint')).toContainText('Joystick conectado');
  await press(page, RIGHT);
  await expect(page.locator('.game-card').first()).toBeFocused();
  await press(page, RIGHT);
  await expect(page.locator('.game-card').nth(1)).toBeFocused();
  await press(page, A);
  await expect(page).toHaveURL(/trepaluna/);
  await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
  await press(page, A);
  await expect(page.locator('.runner-overlay')).toHaveCount(0);
  await expect(page.locator('.joy-hint')).toContainText('saltar');
  await press(page, START);
  await expect(page.getByRole('button', { name: 'Seguir' }).last()).toBeVisible();
  await press(page, START);
  await expect(page.locator('.runner-overlay')).toHaveCount(0);
  await press(page, START);
  await press(page, SELECT);
  await expect(page.locator('.games-list')).toBeVisible();
});

test('Joystick: las teclas llegan apretadas y se sueltan', async ({ page }) => {
  await plug(page);
  await page.goto('/MiniJuegos/#/juegos/bloques');
  await page.getByRole('button', { name: 'Jugar' }).click();
  await page.evaluate(() => { const log: string[] = []; (window as unknown as { __log: string[] }).__log = log; for (const t of ['keydown', 'keyup']) window.addEventListener(t, e => log.push(`${t} ${(e as KeyboardEvent).code}`)); });
  const log = () => page.evaluate(() => (window as unknown as { __log: string[] }).__log);
  await page.evaluate(() => { (window as unknown as W).__pads[0].axes[0] = 1; });
  await frames(page);
  expect(await log()).toEqual(['keydown ArrowRight']);
  await page.evaluate(() => { (window as unknown as W).__pads[0].axes[0] = 0; });
  await frames(page);
  expect(await log()).toEqual(['keydown ArrowRight', 'keyup ArrowRight']);
});

test('Joystick: se pueden configurar los botones y queda guardado', async ({ page }) => {
  await plug(page);
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('button', { name: /Configurar/ }).click();
  await press(page, B); // el de abajo es, en este control, el botón 1
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'No lo tiene' }).click();
  await expect(page.locator('.joy-setup')).toHaveCount(0);
  await press(page, RIGHT);
  await press(page, B);
  await expect(page).toHaveURL(/bloques/);
});
