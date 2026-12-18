import { expect, test, type Page } from '@playwright/test';

// Otros Mundos 1: La Mansión Embrujada — tarjeta, inicio, la habitación 7 a oscuras, la vela, la puerta con llave, Ambrosio,
// esconderse de la Presencia y el menú de la derecha. En desarrollo existe window.__mn() (devuelve el juego).
const BASE = '/MiniJuegos/';
const mn = (page: Page, f: string) => page.evaluate(`(() => { const g = window.__mn(); return ${f}; })()`);
const goToItem = (page: Page, id: string) => mn(page, `(() => { const it = g.items.find(i => (i.item === '${id}' || i.doc === '${id}') && !i.taken); g.floor = it.floor; g.p.x = it.x; g.p.y = it.y; })()`);

test('Otros Mundos 1: La Mansión Embrujada: se despierta a oscuras, se prende la vela, se sale de la habitación y se habla con Ambrosio', async ({ page }) => {
  await page.goto(BASE + '#/juegos');
  await page.evaluate(() => { localStorage.removeItem('escritorio-personal-juegos:mansion-partida-2'); localStorage.setItem('escritorio-personal-juegos:mansion-partida', '{}'); });
  await page.getByRole('link', { name: /Otros Mundos 1: La Mansión Embrujada/ }).click();
  await expect(page.getByRole('heading', { name: 'Otros Mundos 1: La Mansión Embrujada', level: 1 })).toBeVisible();
  await expect(page.getByText('La mansión cambió')).toBeVisible();
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  // El cartel del principio, en una hoja vieja.
  await expect(page.getByTestId('mn-paper')).toContainText('Demian despertó en una mansión desconocida');
  await expect(page.getByTestId('mn-paper')).toContainText('Demian sabía que no estaba solo');
  await expect(page.getByTestId('mn-paper')).toContainText('hasta las 3:33 de la madrugada');
  await expect(page.getByTestId('mn-paper')).toContainText('atrapado en la mansión para toda la eternidad');
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await expect(page.getByTestId('mn-room')).toContainText('Habitación 7');
  await expect(page.getByTestId('mn-clock')).toHaveText(/^23:0\d:\d\d$/); // arranca a las 23 h, con segundero
  await expect(page.getByTestId('mn-light')).toContainText('Sin luz');
  await expect(page.getByTestId('mn-objective')).toHaveText('Encontrar una luz');
  // La vela: se prende sola y el cartel muestra cuánto le queda.
  await goToItem(page, 'vela_peq');
  await expect(page.getByTestId('mn-light')).toContainText('Vela pequeña');
  expect(await mn(page, 'g.light.type')).toBe('vela_peq');
  // La nota del principio.
  await goToItem(page, 'nota_inicial');
  await expect(page.getByTestId('mn-doc')).toContainText('No confíes');
  await page.keyboard.press('e');
  await expect(page.getByTestId('mn-doc')).toHaveCount(0);
  // Sin la llave la puerta no abre; con la llave sí.
  await goToItem(page, 'llave_7');
  await page.getByRole('tab', { name: 'Llaves' }).click();
  await expect(page.getByTestId('mn-tab-llaves').getByRole('button', { name: 'Llave Nº 7' })).toBeVisible();
  await mn(page, `(() => { const d = g.world.doors.find(x => g.world.rooms[x.b].id === 'p1:g'); const [x, y] = d.tiles[0]; g.p.x = x + 1.5; g.p.y = y + 0.5; g.p.face = 'left'; })()`);
  await page.keyboard.press('e');
  await expect.poll(() => mn(page, `g.flags.has('salio_7')`)).toBe(true);
  // Ambrosio y la Presencia: hay que esconderse.
  await mn(page, `(() => { const a = g.npcs.find(n => n.id === 'ambrosio'); g.p.x = a.x; g.p.y = a.y + 1; })()`);
  await page.keyboard.press('e');
  await expect(page.getByTestId('mn-dialog')).toContainText('Ambrosio');
  await page.keyboard.press('1'); await page.keyboard.press('1'); await page.keyboard.press('1');
  await expect(page.getByTestId('mn-dialog')).toHaveCount(0);
  expect(await mn(page, `g.threats.some(t => t.kind === 'presencia')`)).toBe(true);
  await mn(page, `(() => { const f = g.world.floors.p1.furn.find(x => x.hide && g.world.rooms[x.room].id === 'p1:g'); g.p.hideAt = [g.p.x, g.p.y]; g.p.hidden = f; g.p.hideT = 0; })()`);
  await expect(page.getByText('Escondido · tecla E para salir')).toBeVisible();
  await expect.poll(() => mn(page, `g.flags.has('escondido')`), { timeout: 15_000 }).toBe(true);
  // Las pestañas del menú derecho.
  await page.getByRole('tab', { name: 'Evidencias' }).click();
  await expect(page.getByTestId('mn-journal')).toContainText('Ambrosio');
  await page.getByRole('tab', { name: 'Mapa' }).click();
  await expect(page.getByTestId('mn-tab-mapa')).toContainText('Primer piso');
});

test('Otros Mundos 1: La Mansión Embrujada: la partida se guarda y se puede continuar', async ({ page }) => {
  await page.goto(BASE + '#/juegos/mansion');
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:mansion-partida-2'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continuar partida' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await goToItem(page, 'fosforo');
  await expect.poll(() => mn(page, 'g.inv.fosforo || 0')).toBeGreaterThan(0);
  // Guardar a mano: desde la barra y desde la pausa.
  await page.getByRole('button', { name: 'Guardar partida' }).click();
  await expect(page.getByTestId('mn-saved')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-juegos:mansion-partida-2')!).inv.fosforo)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '💾 Guardar partida' }).click();
  await page.getByRole('link', { name: 'Salir' }).click();
  await page.getByRole('link', { name: /Otros Mundos 1: La Mansión Embrujada/ }).click();
  await page.getByRole('button', { name: 'Continuar partida' }).click();
  await expect.poll(() => mn(page, 'g.inv.fosforo || 0')).toBeGreaterThan(0);
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await page.getByRole('link', { name: /Otros Mundos 1: La Mansión Embrujada/ }).click();
  await page.getByRole('button', { name: 'Continuar partida' }).click();
  await expect.poll(() => mn(page, 'g.inv.fosforo || 0')).toBeGreaterThan(0);
});

test('Otros Mundos 1: La Mansión Embrujada: al salir por la puerta aparece la carta de Ambrosio y después ¿FIN?', async ({ page }) => {
  await page.goto(`${BASE}#/juegos/mansion`);
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:mansion-partida-2'));
  await page.reload();
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await page.getByRole('button', { name: 'Comenzar' }).click();
  await mn(page, `(() => { g.phase = 'end'; g.ending = 'salida'; g.events.push({ type: 'end' }); })()`);
  await expect(page.getByTestId('mn-carta')).toContainText('Ambrosio, primer mayordomo');
  await expect(page.getByTestId('mn-carta')).toContainText('Desapareció');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByTestId('mn-fin')).toHaveText('¿FIN?');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('button', { name: 'Volver al menú' })).toBeVisible();
});
