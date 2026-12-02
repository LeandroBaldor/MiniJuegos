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
// Se mueve un círculo (con la tecla o el botón de la flecha), cuando ya llegó al anterior.
async function step(page: Page, how: string) {
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().moveT >= 1);
  if (how.startsWith('Arrow')) await page.keyboard.press(how); else await page.getByTestId(how).click();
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
  await page.getByTestId('kb-start').click(); await page.getByTestId('kf-play').click(); // (después de los controles, la formación)
  await expect(page.getByTestId('kb-bar')).toBeVisible();
}
// Deja a todos con 9 lanzamientos hechos (para llegar rápido al final).
const nineEach = (page: Page) => page.evaluate(() => {
  const f = (window as unknown as W).__kbFlow(), g = f.game;
  // (0-13: las dos filas de cerca, 2 puntos; 14-28: las de lejos, 3 puntos)
  const spots = [18, 18, 19, 19, 20, 20, 0, 0, 1];
  g.players.forEach((p: { shots: unknown[]; human: boolean }, i: number) => { p.shots = spots.map((sp, k) => ({ points: sp >= 18 ? 3 : 2, spot: sp, error: 0.5, grade: k < 3 + i ? 'clean' : 'miss', made: k < 3 + i, tie: false })); });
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

test('Kombat Football · Amistoso: avanza de a un círculo con las flechas, hay reloj, el centro es gol y el marcador suma', async ({ page }) => {
  test.setTimeout(90_000);
  await friendly(page);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  // saque del medio (fila 5, al medio: el 42); 6 filas: cerca (0-8), afuera (9-17), lejos (18-24), muy lejos (25-31), lejísimos (32-38), mitad (39-45)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.mates = []; f.defs = []; }); // (que no haya nadie en los círculos de esta prueba)
  expect(await flow(page, 'f.camTo.id')).toBe(42);
  await expect(page.getByTestId('kb-clock')).toBeVisible(); await expect(page.getByTestId('kb-clock')).toContainText('30'); await expect(page.getByTestId('kb-where')).toContainText('MITAD');
  await step(page, 'kb-move-up'); expect(await flow(page, 'f.camTo.id')).toBe(35); // ▲: la fila de adelante (el de enfrente)
  await step(page, 'ArrowUp'); expect(await flow(page, 'f.camTo.id')).toBe(28);
  await step(page, 'ArrowLeft'); expect(await flow(page, 'f.camTo.id')).toBe(27);
  await step(page, 'ArrowDown'); expect(await flow(page, 'f.camTo.id')).toBe(34); // ▼: una más lejos
  await step(page, 'ArrowUp'); await step(page, 'ArrowUp'); expect(await flow(page, 'f.camTo.id')).toBe(20);
  await step(page, 'ArrowUp'); expect(await flow(page, 'f.camTo.id')).toBe(11);
  await step(page, 'kb-move-up'); expect(await flow(page, 'f.camTo.id')).toBe(2);
  await expect(page.getByTestId('kb-where')).toContainText('CERCA');
  // la pelotita se mueve y el reloj corre
  const a = await flow(page, 'f.clock'); await page.waitForTimeout(400);
  expect(await flow(page, 'f.clock')).toBeLessThan(a as number);
  await shootAtCenter(page, 'key');
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot);
  expect(await flow(page, 'f.shot.points')).toBe(2);
  await expect(page.getByTestId('kb-points-0')).toHaveText('2', { timeout: 15_000 });
  await expect(page.getByTestId('kb-shots-0')).toHaveText('1/10');
  // después ataca la máquina (y defendés)
  await expect(page.getByTestId('kb-turn')).toBeVisible({ timeout: 15_000 });
});

test('Kombat Football · defensa: cuando ataca la máquina, ESPACIO cambia de defensor, las flechas lo mueven y doble ESPACIO salta', async ({ page }) => {
  test.setTimeout(90_000);
  await friendly(page);
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.defs = []; });
  await shootAtCenter(page, 'button');
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose' && f.ctl >= 0; }, null, { timeout: 20_000 });
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.ai = { decideAt: 1e9, pressAt: null }; }); // (la máquina espera)
  await expect(page.getByTestId('kb-where')).toHaveText('DEFENDÉS'); await expect(page.getByTestId('kb-jump')).toBeVisible(); await expect(page.getByTestId('kb-switch')).toBeVisible();
  expect(await flow(page, 'f.ctl')).toBe(0);
  await page.keyboard.press('Space'); expect(await flow(page, 'f.ctl')).toBe(1);
  await page.waitForTimeout(450);
  await page.getByTestId('kb-switch').click(); expect(await flow(page, 'f.ctl')).toBe(2);
  // mover al defensor elegido: alguna de las flechas lo lleva a un círculo libre de al lado
  const before = await flow(page, 'f.defs[f.ctl].spot');
  for (const d of ['left', 'right', 'up', 'down']) { await page.getByTestId(`kb-move-${d}`).click(); if (await flow(page, 'f.defs[f.ctl].spot') !== before) break; }
  expect(await flow(page, 'f.defs[f.ctl].spot')).not.toBe(before);
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.defs[f.ctl].k >= 1; });
  // doble ESPACIO: salta el que estaba elegido
  await page.waitForTimeout(450);
  await page.keyboard.press('Space'); await page.keyboard.press('Space');
  expect(await flow(page, 'f.ctl')).toBe(2); expect(await flow(page, 'f.defs[2].jumpAt !== null')).toBe(true);
  await page.waitForTimeout(1200); expect(await flow(page, 'f.defs[f.ctl].jumpAt')).toBeNull(); // (ya cayó)
  await page.getByTestId('kb-jump').dispatchEvent('pointerdown'); expect(await flow(page, 'f.defs[f.ctl].jumpAt !== null')).toBe(true);
});

test('Kombat Football · Amistoso: un tiro muy lejos del centro se va afuera (sin árbitro ni muertes) y al final hay estadísticas y revancha', async ({ page }) => {
  test.setTimeout(240_000);
  await friendly(page);
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose'; });
  await nineEach(page);
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.defs = []; }); // (sin defensores que la bloqueen)
  // aprieta con la pelotita en una punta (se la deja casi quieta ahí: el navegador de las pruebas puede tardar en tocar)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.bar = { t0: f.time, p0: -0.98, dir: 1, speed: 0.0001 }; });
  await page.getByTestId('kb-shoot').dispatchEvent('pointerdown');
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot);
  expect(await flow(page, 'f.shot.outcome')).toBe('out');
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase !== 'shot'; }, null, { timeout: 15_000 });
  expect(await flow(page, 'f.phase === "punish" || !!f.dm.death')).toBe(false);
  await expect(page.getByTestId('kb-stats')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId('kb-stats').locator('tbody tr')).toHaveCount(2);
  await page.getByTestId('kb-rematch').click();
  await expect(page.getByTestId('kb-bar')).toBeVisible();
  await expect(page.getByTestId('kb-shots-0')).toHaveText('0/10');
});

test('Kombat Football · Multiplayer local: 3 jugadores con luchadores distintos, turnos alternados y clasificación', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.getByRole('button', { name: 'Multiplayer' }).click();
  await page.getByTestId('kb-count-3').click();
  await page.getByTestId('kb-choose').click(); // J1
  await expect(page.getByRole('heading', { name: /JUGADOR 2 DE 3/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'COMETA' })).toBeDisabled(); // ya lo eligió el J1
  await page.getByTestId('kb-choose').click(); // J2
  await page.getByTestId('kb-choose').click(); // J3
  await page.getByTestId('kb-stage-next').click();
  await page.getByTestId('kb-start').click(); await page.getByTestId('kf-play').click(); // (después de los controles, la formación)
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
  await expect(page.getByTestId('kb-stats')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId('kb-stats').locator('tbody tr')).toHaveCount(3);
  for (const n of await flow(page, 'f.game.players.map(p => p.shots.filter(s => !s.tie).length)') as number[]) expect(n).toBe(10);
});

test('Kombat Football · Mundial: cuadro de 16, partido, se guarda y se puede continuar', async ({ page }) => {
  test.setTimeout(240_000);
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
  await page.getByTestId('kb-start').click(); await page.getByTestId('kf-play').click(); // (después de los controles, la formación)
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  expect(await flow(page, 'f.opts.difficulty')).toBe(0);
  await nineEach(page);
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.game.players[0].human = false; }); // (la máquina tira por la persona, para terminar rápido)
  await expect(page.getByTestId('kb-see-cup')).toBeVisible({ timeout: 120_000 });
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
  test.setTimeout(240_000);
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
  await page.getByTestId('kb-start').click(); await page.getByTestId('kf-play').click(); // (después de los controles, la formación)
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose');
  await nineEach(page);
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); f.game.players[0].human = false; });
  await expect(page.getByTestId('kb-world-line')).toContainText(/JUGADOR \d/, { timeout: 120_000 });
  await page.getByTestId('kb-see-cup').click();
  await expect(page.getByTestId('kb-ladder-next')).toContainText('Octavos de final');
  const secondLine = await page.getByTestId('kb-ladder-next').textContent();
  expect(secondLine).toMatch(/JUGADOR \d/);
  expect(secondLine).not.toBe(firstLine);
});

test('Kombat Football · 5 contra 5: el defensor marca adelante (no se pasa), X + flecha pasa la pelota y el que recibe patea', async ({ page }) => {
  test.setTimeout(90_000);
  await friendly(page);
  await page.waitForFunction(() => { const f = (window as unknown as W).__kbFlow(); return f.phase === 'choose' && f.mates.length === 4 && f.defs.length === 5; });
  const spots = await flow(page, '[42, ...f.mates.map(m => m.spot), ...f.defs.map(d => d.spot)]') as number[];
  expect(new Set(spots).size).toBe(10); // (5 contra 5: cada uno en su círculo)
  // un defensor parado en el círculo de adelante: ▲ no pasa
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); const d = f.defs[0]; d.spot = 35; d.x = d.fx = 0; d.z = d.fz = 21; d.k = 1; d.wait = 0; });
  await step(page, 'kb-move-up'); await page.waitForTimeout(150);
  expect(await flow(page, 'f.camTo.id')).toBe(42);
  // el pase: X + flecha (prueba las cuatro direcciones hasta que haya un compañero de ese lado)
  await page.evaluate(() => { const f = (window as unknown as W).__kbFlow(); for (const d of f.defs) { d.x = 50; d.z = 50; d.k = 1; } }); // (que nadie lo robe)
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().mates.every((m: { k: number }) => m.k >= 1), null, { timeout: 10_000 }); // (que terminen de correr)
  const before = await flow(page, 'f.sel.row * 100 + f.sel.side') as number;
  for (const d of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.down('KeyX'); await page.keyboard.press(d); await page.keyboard.up('KeyX');
    if (await flow(page, '!!f.pass')) break;
  }
  expect(await flow(page, '!!f.pass')).toBe(true);
  await page.waitForFunction(() => !(window as unknown as W).__kbFlow().pass, null, { timeout: 5_000 });
  expect(await flow(page, 'f.sel.row * 100 + f.sel.side')).not.toBe(before);
  // patea el que recibió
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().moveT >= 1);
  await shootAtCenter(page, 'key');
  await page.waitForFunction(() => !!(window as unknown as W).__kbFlow().shot, null, { timeout: 10_000 });
  expect(['goal', 'block']).toContain(await flow(page, 'f.shot.outcome'));
});

test('Kombat Football · formación y modo antes del partido; saque del medio con pitido y los compañeros corren al campo rival', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(`${BASE}#/juegos/kombat`);
  await page.getByRole('button', { name: 'Amistoso' }).click();
  await page.getByTestId('kb-choose').click(); await page.getByTestId('kb-choose').click();
  await page.getByRole('button', { name: 'Elegir la cancha ▶' }).click();
  await page.getByTestId('kb-stage-next').click(); await page.getByTestId('kb-start').click();
  // la pantalla de la formación: 4-1, 3-2, 2-3, 1-4 y defensivo, tenencia, ofensivo
  await expect(page.getByTestId('kf-tactics-0')).toBeVisible();
  for (const id of ['4-1', '3-2', '2-3', '1-4']) await expect(page.getByTestId(`kf-form-0-${id}`)).toBeVisible();
  for (const id of ['def', 'pos', 'off']) await expect(page.getByTestId(`kf-style-0-${id}`)).toBeVisible();
  await page.getByTestId('kf-form-0-1-4').click(); await page.getByTestId('kf-style-0-off').click();
  await expect(page.getByTestId('kf-form-0-1-4')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByTestId('kf-mini-0')).toHaveAttribute('aria-label', /1-4, Ofensivo/);
  await page.getByTestId('kf-play').click();
  // el saque del medio: en el punto del medio, todos quietos y sin barra hasta el pitido
  await page.waitForFunction(() => (window as unknown as W).__kbFlow()?.phase === 'kickoff');
  expect(await flow(page, 'f.tacs[0]')).toEqual({ formation: '1-4', style: 'off' });
  expect(await flow(page, 'f.camTo.id')).toBe(42); expect(await flow(page, 'f.bar')).toBeNull();
  expect(await flow(page, 'f.mates.map(m => m.z)')).toEqual([24.2, 24.2, 24.2, 24.2]); // (sobre la línea del medio)
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().phase === 'choose', null, { timeout: 10_000 });
  await page.waitForTimeout(300);
  expect(await flow(page, 'f.mates.every(m => m.spot !== undefined && m.fz === 24.2 && m.k < 1)')).toBe(true); // (corren desde la línea)
  await page.waitForFunction(() => (window as unknown as W).__kbFlow().mates.every((m: { z: number; k: number }) => m.k >= 1), null, { timeout: 10_000 });
  expect(await flow(page, 'Math.max(...f.mates.map(m => m.z))')).toBeLessThan(24.2); // (ya están en el campo rival)
  // la próxima vez se acuerda de la formación elegida
  await page.reload();
  await page.getByRole('button', { name: 'Amistoso' }).click();
  await page.getByTestId('kb-choose').click(); await page.getByTestId('kb-choose').click();
  await page.getByRole('button', { name: 'Elegir la cancha ▶' }).click();
  await page.getByTestId('kb-stage-next').click(); await page.getByTestId('kb-start').click();
  await expect(page.getByTestId('kf-form-0-1-4')).toHaveAttribute('aria-pressed', 'true'); await expect(page.getByTestId('kf-style-0-off')).toHaveAttribute('aria-pressed', 'true');
});

