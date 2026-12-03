import { expect, test, type Page } from '@playwright/test';

// Kombat Futbol: los modos y los controles principales (en desarrollo existe window.__kfuMatch para mirar el partido).
const BASE = '/MiniJuegos/';
type W = Window & { __kfuMatch: () => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const match = (page: Page, f: string) => page.evaluate(`(() => { const m = window.__kfuMatch(); return ${f}; })()`);
// Espera a que la pelota esté en juego (después del VS y del saque).
const inPlay = (page: Page) => page.waitForFunction(() => (window as unknown as W).__kfuMatch()?.phase === 'play', undefined, { timeout: 15000 });
// Termina el partido al instante (segundo tiempo, 2 a 1 para el de la izquierda).
const finish = (page: Page, score = '[2, 1]') => match(page, `(m.half = 2, m.score = ${score}, m.clock = 0.01, m.ball.y = 9, m.ball.x = 9, true)`);

async function toHowto(page: Page, mode: 'Amistoso' | '2 Jugadores') {
  await page.goto(`${BASE}#/juegos/futbol`);
  await page.getByRole('button', { name: mode }).click();
  await page.getByRole('button', { name: /^Elegir / }).click();
  await page.getByRole('button', { name: /^Elegir / }).click();
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
}

test('Kombat Futbol aparece en MiniJuegos y abre su menú (el de Kombat Penales)', async ({ page }) => {
  await page.goto(`${BASE}#/juegos`);
  const card = page.locator('.games-list a[href="#/juegos/futbol"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByRole('heading', { name: /KOMBAT\s*FUTBOL/ })).toBeVisible();
  for (const name of ['Amistoso', 'Mundial', '2 Jugadores']) await expect(page.getByRole('button', { name })).toBeVisible();
});

test('Kombat Futbol: amistoso contra la máquina, con gol y revancha', async ({ page }) => {
  test.setTimeout(60000);
  await toHowto(page, 'Amistoso');
  await expect(page.getByRole('group', { name: 'Dificultad' })).toHaveCount(0); // (la dificultad está en el estadio)
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kfu-clock')).toHaveText(/1T · 3:00/);
  await inPlay(page);
  // la pelota cayó del medio; el de la izquierda se mueve con las flechas y salta flotando
  const x0 = await match(page, 'm.players[0].x') as number;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  expect(await match(page, 'm.players[0].x') as number).toBeGreaterThan(x0 + 0.5);
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(350);
  expect(await match(page, 'm.players[0].action')).toBe('float');
  // la barra espaciadora patea
  await page.waitForFunction(() => (window as unknown as W).__kfuMatch().players[0].ground);
  await page.evaluate(() => { const w = window as unknown as W & { __kicked: boolean }; w.__kicked = false; const look = () => { if (w.__kfuMatch().players[0].kickT > 0) w.__kicked = true; else requestAnimationFrame(look); }; look(); });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as { __kicked: boolean }).__kicked, undefined, { timeout: 3000 });
  // gol en el arco de la derecha
  await match(page, '(m.players[1].x = 9, m.ball.x = 15.9, m.ball.y = 1.2, m.ball.vx = 6, m.ball.vy = 0, m.ball.shot = 0, m.ball.last = 0, true)');
  await expect(page.getByTestId('kfu-score')).toHaveText('1 : 0');
  await expect(page.getByText(/GOOOL DE/)).toBeVisible();
  await inPlay(page);
  await finish(page);
  await expect(page.getByTestId('kfu-final')).toContainText('2 - 1', { timeout: 25000 });
  await page.getByRole('button', { name: 'Revancha' }).click();
  await expect(page.getByTestId('kfu-score')).toHaveText('0 : 0');
});

test('Kombat Futbol: dos jugadores en la misma compu (A/D y flechas)', async ({ page }) => {
  test.setTimeout(60000);
  await toHowto(page, '2 Jugadores');
  await expect(page.locator('.kf-howto-card')).toHaveCount(2);
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await inPlay(page);
  const [a, b] = await match(page, '[m.players[0].x, m.players[1].x]') as [number, number];
  await page.keyboard.down('KeyD'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(400); await page.keyboard.up('KeyD'); await page.keyboard.up('ArrowLeft');
  const [a2, b2] = await match(page, '[m.players[0].x, m.players[1].x]') as [number, number];
  expect(a2).toBeGreaterThan(a + 0.5); expect(b2).toBeLessThan(b - 0.5);
  // empatados al final: gol de oro (ya cambiados de lado: el de la izquierda ataca el arco izquierdo)
  await match(page, '(m.half = 2, m.score = [1, 1], m.clock = 0.01, m.ball.y = 9, m.ball.x = 9, true)');
  await expect(page.getByTestId('kfu-clock')).toHaveText('GOL DE ORO', { timeout: 5000 });
  await inPlay(page);
  await match(page, '(m.players[0].x = 9, m.players[1].x = 12, m.ball.x = 2.1, m.ball.y = 1, m.ball.vx = -6, m.ball.vy = 0, m.ball.shot = 0, m.ball.last = 0, true)');
  await expect(page.getByTestId('kfu-final')).toContainText('2 - 1', { timeout: 25000 });
  await expect(page.getByText('gol de oro')).toBeVisible();
});

test('Kombat Futbol: mundial (cuadro, partido y vuelta al cuadro)', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto(`${BASE}#/juegos/futbol`);
  await page.getByRole('button', { name: 'Mundial' }).click();
  await page.getByTestId('kfu-toggle-player').click();
  await expect(page.getByTestId('kfu-player-1')).toBeVisible();
  await page.getByTestId('kfu-start-cup').click();
  await expect(page.getByTestId('kfu-bracket')).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kfu-round')).toHaveText('Octavos de final');
  await inPlay(page);
  await finish(page, '[3, 0]');
  await expect(page.getByTestId('kfu-final')).toContainText('3 - 0', { timeout: 25000 });
  await page.getByRole('button', { name: 'Ver el cuadro ▶' }).click();
  await expect(page.getByTestId('kfu-bracket')).toBeVisible();
  await expect(page.getByTestId('kfu-ladder-next')).toContainText('Cuartos de final');
});
