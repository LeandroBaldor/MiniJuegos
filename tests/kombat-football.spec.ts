import { expect, test, type Page } from '@playwright/test';

// Kombat Football (clon de Kombat Basket, con un arco en vez del aro): los modos y los controles principales (en desarrollo existe window.__kbFlow para mirar el partido).
const BASE = '/MiniJuegos/';
type W = Window & { __kbFlow: () => any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const flow = (page: Page, f: string) => page.evaluate(`(() => { const f = window.__kbFlow(); return ${f}; })()`);

// Espera a que la pelotita pase por el centro y aprieta en ese instante.
async function shootAtCenter(page: Page, how: 'key' | 'button') {
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f && f.phase === 'choose' && f.moveT >= 1 && f.game.players[f.game.turn % f.game.players.length].human; });
  // (el navegador de las pruebas puede tardar en entregar la tecla: se deja la pelotita casi quieta en el centro)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.bar = { t0: f.time, p0: -0.01, dir: 1, speed: 0.005 }; });
  if (how === 'key') await page.keyboard.press('Space'); else await page.getByTestId('kb-shoot').dispatchEvent('pointerdown');
}
async function friendly(page: Page) {
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.getByRole('button', { name: 'Amistoso' }).click();
  await page.getByTestId('kb-choose').click();
  await page.getByTestId('kb-choose').click();
  await page.getByRole('button', { name: 'Elegir la cancha ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: 'Difícil' }).click();
  await page.getByTestId('kb-stage-next').click();
  await page.getByTestId('kb-start').click();
  await expect(page.getByTestId('kb-bar')).toBeVisible();
}
// Deja a todos con 9 lanzamientos hechos (para llegar rápido al final).
const nineEach = (page: Page) => page.evaluate(() => {
  const f = (window as unknown as W).__kbFlow(), g = f.game;
  // (dos tiros como mucho por lugar: queda libre el del medio del área; 0-4: área grande, 5-11: afuera)
  const spots = [5, 5, 6, 6, 7, 7, 0, 0, 1];
  g.players.forEach((p: { shots: unknown[]; human: boolean }, i: number) => { p.shots = spots.map((sp, k) => ({ points: sp >= 5 ? 3 : 2, spot: sp, error: 0.5, grade: k < 3 + i ? 'clean' : 'miss', made: k < 3 + i, tie: false })); });
  g.turn = g.players.length * 9; f.opts = { ...f.opts, fast: true, quickDeaths: true, replay: false };
});

test('Kombat Football aparece en MiniJuegos y abre su menú', async ({ page }) => {
  await page.goto(`${BASE}#/juegos`);
  const card = page.locator('.games-list a[href="#/juegos/kombat"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByRole('heading', { name: /KOMBAT\s*FOOTBALL/ })).toBeVisible();
  for (const m of ['Amistoso', 'Mundial', 'Multiplayer', 'Opciones']) await expect(page.getByRole('button', { name: m })).toBeVisible();
});

test('Kombat Football · Amistoso: elegir tipo y lugar mueve al luchador, el centro es gol y el marcador suma', async ({ page }) => {
  test.setTimeout(90_000);
  await friendly(page);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  // doce lugares: 5 en el área grande (2 puntos, 0-4) y 7 afuera (3 puntos, 5-11), con botones y con teclado
  await expect(page.getByTestId('kb-controls').getByRole('group', { name: 'Posición' }).getByRole('button')).toHaveCount(5);
  await page.getByTestId('kb-type-3').click();
  await expect(page.getByTestId('kb-controls').getByRole('group', { name: 'Posición' }).getByRole('button')).toHaveCount(7);
  await page.getByTestId('kb-side-0').click();
  expect(await flow(page, 'f.camTo.id')).toBe(5);
  await page.keyboard.press('ArrowRight'); expect(await flow(page, 'f.camTo.id')).toBe(6);
  await page.keyboard.press('ArrowRight'); expect(await flow(page, 'f.camTo.id')).toBe(7);
  await page.keyboard.press('ArrowUp'); expect(await flow(page, 'f.camTo.id')).toBe(1); // ↑: adentro del área (2 puntos), el de enfrente
  await page.keyboard.press('ArrowDown'); expect(await flow(page, 'f.camTo.id')).toBe(7); // ↓: afuera (3 puntos)
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('2'); await page.keyboard.press('ArrowLeft');
  expect(await flow(page, 'f.camTo.id')).toBe(0);
  // la pelotita se mueve
  const a = await flow(page, 'f.bar && f.time'); await page.waitForTimeout(250);
  expect(await flow(page, 'f.time')).toBeGreaterThan(a as number);
  await shootAtCenter(page, 'key');
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot);
  expect(await flow(page, 'f.shot.points')).toBe(2);
  await expect(page.getByTestId('kb-points-0')).toHaveText('2', { timeout: 15_000 });
  await expect(page.getByTestId('kb-shots-0')).toHaveText('1/10');
  // después tira la máquina
  await expect(page.getByTestId('kb-turn')).toBeVisible({ timeout: 15_000 });
});

test('Kombat Football · Amistoso: un tiro muy lejos del centro se va afuera (sin árbitro ni muertes) y al final hay estadísticas y revancha', async ({ page }) => {
  test.setTimeout(120_000);
  await friendly(page);
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose'; });
  await nineEach(page);
  // aprieta enseguida (la pelotita arranca en una punta)
  await page.getByTestId('kb-shoot').dispatchEvent('pointerdown');
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot);
  expect(await flow(page, 'f.shot.outcome')).toBe('out');
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase !== 'shot'; }, null, { timeout: 15_000 });
  expect(await flow(page, 'f.phase === "punish" || !!f.dm.death')).toBe(false);
  await expect(page.getByTestId('kb-stats')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('kb-stats').locator('tbody tr')).toHaveCount(2);
  await page.getByTestId('kb-rematch').click();
  await expect(page.getByTestId('kb-bar')).toBeVisible();
  await expect(page.getByTestId('kb-shots-0')).toHaveText('0/10');
});

test('Kombat Football · Multiplayer local: 3 jugadores con luchadores distintos, turnos alternados y clasificación', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.getByRole('button', { name: 'Multiplayer' }).click();
  await page.getByTestId('kb-count-3').click();
  await page.getByTestId('kb-choose').click(); // J1
  await expect(page.getByRole('heading', { name: /JUGADOR 2 DE 3/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'COMETA' })).toBeDisabled(); // ya lo eligió el J1
  await page.getByTestId('kb-choose').click(); // J2
  await page.getByTestId('kb-choose').click(); // J3
  await page.getByTestId('kb-stage-next').click();
  await page.getByTestId('kb-start').click();
  await expect(page.getByTestId('kb-players').locator('.kb-player')).toHaveCount(3);
  const chars = await flow(page, 'f.game.players.map(p => p.char)') as string[];
  expect(new Set(chars).size).toBe(3);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  expect(await flow(page, 'f.game.turn % 3')).toBe(0);
  await nineEach(page);
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose' || f.phase === 'execution' || f.phase === 'end' || f.game.phase !== 'regulation'; }, null, { timeout: 30_000 });
    if (await flow(page, 'f.game.phase') !== 'regulation') break;
    expect(await flow(page, 'f.game.turn % 3')).toBe(i);
    await shootAtCenter(page, 'button');
    await page.waitForFunction((n) => (window as unknown as W).__kbFlow().game.turn > n, 27 + i, { timeout: 30_000 });
  }
  // todos tiraron sus 10 (y si empataron arriba, desempatan)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.game.players.forEach((p: { human: boolean }) => { p.human = false; }); }); // (que la máquina termine los desempates)
  await expect(page.getByTestId('kb-stats')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('kb-stats').locator('tbody tr')).toHaveCount(3);
  for (const n of await flow(page, 'f.game.players.map(p => p.shots.filter(s => !s.tie).length)') as number[]) expect(n).toBe(10);
});

test('Kombat Football · Mundial: cuadro de 16, partido, se guarda y se puede continuar', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:kombat-football-arco-mundial'));
  await page.reload();
  await page.getByRole('button', { name: 'Mundial', exact: true }).click();
  await page.getByTestId('kb-toggle-player').click();
  await page.getByTestId('kb-start-cup').click();
  await expect(page.getByTestId('kb-bracket')).toBeVisible();
  await expect(page.locator('[data-testid^="kb-slot-0-"]')).toHaveCount(16);
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: 'Fácil' }).click();
  await page.getByTestId('kb-cup-play').click();
  await page.getByTestId('kb-start').click();
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  expect(await flow(page, 'f.opts.difficulty')).toBe(0);
  await nineEach(page);
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.game.players[0].human = false; }); // (la máquina tira por la persona, para terminar rápido)
  await expect(page.getByTestId('kb-see-cup')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('kb-see-cup').click();
  await expect(page.getByTestId('kb-bracket')).toBeVisible();
  // se puede volver al menú y seguir después (si no quedó afuera)
  const out = await page.getByText(/Quedaste afuera/).count();
  if (!out) {
    await page.getByRole('button', { name: 'Salir (se guarda)' }).click();
    await page.reload();
    await page.getByTestId('kb-continue-cup').click();
    await expect(page.getByTestId('kb-ladder-next')).toContainText('Cuartos de final');
  }
});

test('Kombat Football · Opciones: sin muertes; modo rápido y volúmenes se guardan', async ({ page }) => {
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.getByRole('button', { name: 'Opciones' }).click();
  await expect(page.getByRole('group', { name: 'Muertes' })).toHaveCount(0);
  await page.getByLabel(/Modo rápido/).check();
  await page.getByLabel('Volumen de la música').fill('0.3');
  await page.getByRole('button', { name: 'Listo' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-juegos:kombat-football-arco-opciones') ?? '{}'));
  expect(saved).toMatchObject({ fast: true, music: 0.3 });
});

test('Kombat Football · Mundial con 4 jugadores: hasta 4 personas, no se cruzan en octavos y cada una juega su partido', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.evaluate(() => localStorage.removeItem('escritorio-personal-juegos:kombat-football-arco-mundial'));
  await page.reload();
  await page.getByRole('button', { name: 'Mundial', exact: true }).click();
  await expect(page.getByRole('heading', { name: /HASTA 4/ })).toBeVisible();
  for (const name of ['INFERNO', 'FROST', 'THUNDER', 'SHADOW']) {
    await page.getByRole('button', { name, exact: true }).click(); // (marca; el botón de abajo agrega)
    await page.getByTestId('kb-toggle-player').click();
  }
  for (let j = 1; j <= 4; j++) await expect(page.getByTestId(`kb-player-tag-${j}`)).toBeVisible();
  // el quinto ya no entra
  await page.getByRole('button', { name: 'ORBOT', exact: true }).click();
  await expect(page.getByTestId('kb-toggle-player')).toBeDisabled();
  await page.getByTestId('kb-start-cup').click();
  await expect(page.getByTestId('kb-bracket')).toBeVisible();
  // cada persona en un partido distinto de octavos (siempre contra la máquina)
  const cup = await page.evaluate(() => JSON.parse(localStorage.getItem('escritorio-personal-juegos:kombat-football-arco-mundial') ?? 'null'));
  expect(cup.players).toHaveLength(4);
  const humansPerMatch = cup.cup.rounds[0].map((m: { a: string; b: string }) => [m.a, m.b].filter(c => cup.players.includes(c)).length);
  expect(humansPerMatch.filter((n: number) => n === 1)).toHaveLength(4);
  expect(humansPerMatch.some((n: number) => n > 1)).toBe(false);
  // juega el primer partido de una persona (la máquina tira por ella, para terminar rápido) y después le toca a otra
  const firstLine = await page.getByTestId('kb-ladder-next').textContent();
  expect(firstLine).toMatch(/JUGADOR \d/);
  await page.getByTestId('kb-cup-play').click();
  await page.getByTestId('kb-start').click();
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  await nineEach(page);
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.game.players[0].human = false; });
  await expect(page.getByTestId('kb-world-line')).toContainText(/JUGADOR \d/, { timeout: 60_000 });
  await page.getByTestId('kb-see-cup').click();
  await expect(page.getByTestId('kb-ladder-next')).toContainText('Octavos de final');
  const secondLine = await page.getByTestId('kb-ladder-next').textContent();
  expect(secondLine).toMatch(/JUGADOR \d/);
  expect(secondLine).not.toBe(firstLine);
});

test('Kombat Football · Dos tiros por lugar: el lugar usado dos veces queda bloqueado (rojo para la persona, violeta para la máquina)', async ({ page }) => {
  test.setTimeout(90_000);
  await friendly(page);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  await page.evaluate(() => {
    const f = (window as unknown as W).__kbFlow(), mk = (sp: number) => ({ points: sp >= 5 ? 3 : 2, spot: sp, error: 0.5, grade: 'miss', made: false, tie: false });
    f.game.players[0].shots = [1, 1, 3, 3].map(mk); f.game.players[1].shots = [2, 2, 8, 8].map(mk); f.game.turn = 8;
  });
  await expect(page.getByTestId('kb-side-1')).toBeDisabled();
  await expect(page.getByTestId('kb-side-3')).toBeDisabled();
  await expect(page.getByTestId('kb-side-1')).toHaveCSS('--kb-block', '#ef4444');
  await expect(page.getByTestId('kb-side-2')).toBeEnabled();
  // con el teclado se saltea el lugar bloqueado (del medio del área va al de la punta izquierda)
  await page.keyboard.press('ArrowLeft');
  expect(await flow(page, 'f.camTo.id')).toBe(0);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().moveT >= 1); // (que llegue al lugar)
  // la máquina tira y nunca usa sus lugares bloqueados
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.bar = { t0: f.time, p0: 0.95, dir: 1, speed: 0.005 }; });
  await page.keyboard.press('Space');
  // mientras tira la persona, sus lugares bloqueados siguen en rojo
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'shot');
  await expect(page.getByTestId('kb-side-1')).toHaveCSS('--kb-block', '#ef4444');
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose' && f.game.turn % 2 === 1; }, null, { timeout: 30_000 });
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot, null, { timeout: 30_000 });
  expect([2, 8]).not.toContain(await flow(page, 'f.shot.spot.id'));
  // y mientras tira la máquina, los suyos siguen en violeta (con los de 2 puntos elegidos se ve el del medio)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.sel = { ...f.sel, points: 2 }; });
  await expect(page.getByTestId('kb-side-2')).toHaveCSS('--kb-block', '#a855f7');
  expect(await flow(page, 'f.phase')).not.toBe('choose');
});
