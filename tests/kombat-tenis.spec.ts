import { expect, test, type Page } from '@playwright/test';

// Kombat Tenis: los modos, la barra de fuerza y un partido (en desarrollo existe window.__kteMatch para mirar el partido).
const BASE = '/MiniJuegos/';
type W = Window & { __kteMatch: () => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const match = (page: Page, f: string) => page.evaluate(`(() => { const m = window.__kteMatch(); return ${f}; })()`);
// Espera el saque (después del VS).
const serving = (page: Page) => page.waitForFunction(() => (window as unknown as W).__kteMatch()?.phase === 'serve', undefined, { timeout: 15000 });
// Termina el partido al instante: el de la izquierda gana el punto que le da el tercer game.
const finish = (page: Page) => match(page, `(m.games = [2, 1], m.points = [3, 0], m.phase = 'rally', m.ball.held = false, m.ball.last = 0, m.ball.bounces = 1, m.ball.serve = false, m.players[1].x = 15.5, m.players[1].z = 6.8, m.players[1].charging = false, m.ball.x = 8.6, m.ball.z = 0.4, m.ball.y = 0.47, m.ball.vy = -3, m.ball.vx = 1, m.ball.vz = 0, m.ball.g = 9.8, true)`);

async function toHowto(page: Page, mode: 'Amistoso' | '2 Jugadores') {
  await page.goto(`${BASE}#/juegos/tenis`);
  await page.getByRole('button', { name: mode }).click();
  await page.getByRole('button', { name: /^Elegir / }).click();
  await page.getByRole('button', { name: /^Elegir / }).click();
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
}

test('Kombat Tenis aparece en MiniJuegos y abre su menú (el de Kombat Penales)', async ({ page }) => {
  await page.goto(`${BASE}#/juegos`);
  const card = page.locator('.games-list a[href="#/juegos/tenis"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByRole('heading', { name: /KOMBAT\s*TENIS/ })).toBeVisible();
  for (const name of ['Amistoso', 'Mundial', '2 Jugadores']) await expect(page.getByRole('button', { name })).toBeVisible();
});

test('Kombat Tenis: amistoso, flechas, barra de fuerza que se recarga, saque y revancha', async ({ page }) => {
  test.setTimeout(60000);
  await toHowto(page, 'Amistoso');
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kte-games')).toHaveText('0 : 0');
  await expect(page.getByTestId('kte-points')).toContainText('0 · 0');
  await serving(page);
  // el que saca no se mueve; la barra espaciadora carga la fuerza y si se sigue apretando vuelve a empezar
  await page.keyboard.down('Space');
  await page.waitForTimeout(500);
  const c1 = await match(page, 'm.players[0].charging && m.players[0].holdT') as number;
  expect(c1).toBeGreaterThan(0.3);
  await page.waitForFunction(() => (window as unknown as W).__kteMatch().players[0].holdT > 1.2, undefined, { timeout: 4000 });
  expect(await match(page, 'm.players[0].charge') as number).toBeLessThan(0.5); // (se llenó y volvió a empezar)
  // suelta cuando la pelota baja: le pega y la pelota va para la cancha de la derecha
  await page.waitForFunction(() => { const b = (window as unknown as W).__kteMatch().ball; return b.tossed && b.vy < 0 && b.y < 2.9; }, undefined, { timeout: 6000 });
  await page.keyboard.up('Space');
  await page.waitForFunction(() => (window as unknown as W).__kteMatch().ball.last === 0, undefined, { timeout: 3000 });
  // las flechas mueven en la cancha
  await page.waitForFunction(() => (window as unknown as W).__kteMatch().phase !== 'serve' || (window as unknown as W).__kteMatch().server !== 0, undefined, { timeout: 5000 });
  await match(page, `(m.phase = 'rally', true)`);
  // (la cámara está detrás del jugador: → hacia la derecha, ↑ hacia la red)
  const z0 = await match(page, 'm.players[0].z') as number;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.up('ArrowRight');
  expect(await match(page, 'm.players[0].z') as number).toBeGreaterThan(z0 + 0.5);
  const x0 = await match(page, 'm.players[0].x') as number;
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.up('ArrowUp');
  expect(await match(page, 'm.players[0].x') as number).toBeGreaterThan(x0 + 0.5);
  // un punto y el final
  await finish(page);
  await expect(page.getByTestId('kte-games')).toHaveText('3 : 1', { timeout: 5000 });
  await expect(page.getByTestId('kte-final')).toContainText('3 - 1', { timeout: 25000 });
  await page.getByRole('button', { name: 'Revancha' }).click();
  await expect(page.getByTestId('kte-games')).toHaveText('0 : 0');
});

test('Kombat Tenis: 2 jugadores, cada uno con sus teclas', async ({ page }) => {
  test.setTimeout(45000);
  await toHowto(page, '2 Jugadores');
  await expect(page.getByText('ENTER')).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await serving(page);
  await match(page, `(m.phase = 'rally', true)`);
  const a = await match(page, '[m.players[0].z, m.players[1].z]') as number[];
  await page.keyboard.down('KeyD'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(300); await page.keyboard.up('KeyD'); await page.keyboard.up('ArrowLeft');
  const b = await match(page, '[m.players[0].z, m.players[1].z]') as number[];
  expect(b[0]).toBeGreaterThan(a[0] + 0.5);
  expect(b[1]).toBeLessThan(a[1] - 0.5);
  await page.keyboard.down('Enter'); await page.waitForTimeout(250);
  expect(await match(page, 'm.players[1].charging') as boolean).toBe(true);
  await page.keyboard.up('Enter');
});

test('Kombat Tenis: mundial con el cuadro de 16', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto(`${BASE}#/juegos/tenis`);
  await page.getByRole('button', { name: 'Mundial' }).click();
  await page.getByTestId('kte-toggle-player').click();
  await page.getByTestId('kte-start-cup').click();
  await expect(page.getByTestId('kte-bracket')).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kte-round')).toHaveText('Octavos de final');
  await serving(page);
  await finish(page);
  await expect(page.getByRole('button', { name: 'Ver el cuadro ▶' })).toBeVisible({ timeout: 25000 });
  await page.getByRole('button', { name: 'Ver el cuadro ▶' }).click();
  await expect(page.getByTestId('kte-ladder-next')).toContainText('Cuartos');
});
