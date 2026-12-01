import { expect, test } from '@playwright/test';

test('Juegos: las tarjetas van justo debajo del encabezado y el meme ocupa el lugar libre sin tapar nada', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  const meme = (await page.locator('.games-art img').boundingBox())!;
  const cards = (await page.locator('.games-list').boundingBox())!;
  // El encabezado es el recuadro negro con el título, la bajada y la firma.
  const title = (await page.locator('.games-heading').boundingBox())!;
  expect(meme.width).toBeGreaterThan(80);
  expect(meme.y + meme.height).toBeLessThanOrEqual(cards.y);
  if (page.viewportSize()!.width > 800) {
    expect(meme.x).toBeGreaterThanOrEqual(title.x + title.width);
    expect(cards.y - (title.y + title.height)).toBeLessThan(60);
  }
  // El reloj va a la derecha, del mismo tamaño que el meme, y el calendario entre los dos, con el mismo alto.
  const clock = (await page.locator('.games-clock').boundingBox())!;
  const calendar = (await page.locator('.games-calendar').boundingBox())!;
  expect(Math.abs(clock.width - meme.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(clock.height - meme.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(calendar.height - meme.height)).toBeLessThanOrEqual(2);
  expect(calendar.x).toBeGreaterThanOrEqual(meme.x + meme.width);
  expect(clock.x).toBeGreaterThanOrEqual(calendar.x + calendar.width);
  expect(clock.y + clock.height).toBeLessThanOrEqual(cards.y);
  expect(calendar.y + calendar.height).toBeLessThanOrEqual(cards.y);
  await expect(page.locator('.games-clock')).toHaveAttribute('aria-label', /^Son las \d\d:\d\d$/);
});

test('Juegos: el encabezado (cartel, meme, calendario y hora) queda fijo arriba al bajar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'en celulares el encabezado no queda fijo (ver la prueba de abajo)');
  await page.goto('/MiniJuegos/#/juegos');
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const header = (await page.locator('.games-title').boundingBox())!;
  expect(Math.abs(header.y)).toBeLessThanOrEqual(1);
  // Va de borde a borde de la ventana.
  expect(Math.abs(header.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(header.width - page.viewportSize()!.width)).toBeLessThanOrEqual(1);
  for (const part of ['.games-heading', '.games-art img', '.games-calendar', '.games-clock']) {
    const box = (await page.locator(part).boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(header.y + header.height);
  }
});

test('Juegos: en celulares el encabezado se queda arriba y al bajar se ven solo los juegos', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'solo en celulares');
  await page.goto('/MiniJuegos/#/juegos');
  await page.evaluate(() => window.scrollTo(0, 1400));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const header = (await page.locator('.games-title').boundingBox())!;
  expect(header.y + header.height).toBeLessThanOrEqual(0);
});

test('Juegos: en pantallas más anchas que el contenido el encabezado igual llega de borde a borde', async ({ page }) => {
  await page.setViewportSize({ width: 2600, height: 900 });
  await page.goto('/MiniJuegos/#/juegos');
  const header = (await page.locator('.games-title').boundingBox())!;
  expect(Math.abs(header.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(header.width - 2600)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(2600);
});

test('Juegos: en pantallas anchas el meme queda centrado arriba de la tarjeta del medio, en el medio de la pantalla', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('/MiniJuegos/#/juegos');
  const meme = (await page.locator('.games-art img').boundingBox())!;
  const tiki = (await page.locator('.games-list > li').nth(2).boundingBox())!;
  expect(Math.abs(meme.x + meme.width / 2 - (tiki.x + tiki.width / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs(meme.x + meme.width / 2 - 960)).toBeLessThanOrEqual(1);
  expect(meme.y + meme.height).toBeLessThanOrEqual(tiki.y);
  const calendar = (await page.locator('.games-calendar').boundingBox())!;
  const clock = (await page.locator('.games-clock').boundingBox())!;
  expect(calendar.x).toBeGreaterThanOrEqual(meme.x + meme.width);
  expect(clock.x).toBeGreaterThanOrEqual(calendar.x + calendar.width);
});

test('¡El piso es de lava!: se abre desde Juegos, corre el tiempo, la lava avisa a cuánto está y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await expect(page.getByText('La ciudad se inunda de lava', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /El piso es de lava/ }).click();
  await expect(page.getByRole('heading', { name: '¡El piso es de lava!', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('lava-meters')).toHaveText('0 m');
  await expect(page.getByTestId('lava-time')).not.toHaveText('0:00.0');
  await expect(page.getByTestId('lava-distance')).not.toHaveText('0 m');
  await expect(page.getByTestId('lava-heli')).toHaveText(/^(¡Ya!|en) \d+ s$/);
  await expect(page.locator('.runner-pad button[aria-label="Subir"]')).toHaveCount(1);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('lava-time').textContent();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('lava-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Gravity Swap: se abre desde Juegos, el escenario avanza, muestra las vidas y se pausa con Esc', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Gravity Swap/ }).click();
  await expect(page.getByRole('heading', { name: 'Gravity Swap', level: 1 })).toBeVisible();
  // Al principio solo está el primer escenario; los demás se desbloquean al pasarlos.
  await expect(page.getByRole('button', { name: /Ciudad Futurista/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /La Luna/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('grav-level')).toHaveText('1/10');
  await expect(page.getByLabel('Vidas: 10')).toBeVisible();
  await expect(page.getByTestId('grav-progress')).not.toHaveText('0%', { timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('grav-progress').textContent();
  await page.waitForTimeout(800);
  await expect(page.getByTestId('grav-progress')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Invasión: se abre desde Juegos, corre el tiempo, se dispara, se recarga y se pausa', async ({ page }) => {
  test.setTimeout(60000); // (en GitHub la compu es lenta: solo esperar que corra el reloj lleva hasta 15 s)
  await page.goto('/MiniJuegos/#/juegos');
  await expect(page.getByText('Los aliens se mezclan con la gente de la ciudad', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /Invasión/ }).click();
  await expect(page.getByRole('heading', { name: 'Invasión', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('inv-time')).toHaveText(/^(10:00|9:5\d)$/);
  await expect(page.getByTestId('inv-time')).toHaveText(/^9:5\d$/, { timeout: 15000 });
  await expect(page.getByTestId('inv-humans')).toHaveText(/^[1-9]\d*$/);
  await expect(page.getByTestId('inv-aliens')).toHaveText('50');
  await expect(page.getByTestId('inv-score')).toHaveText('0');
  await expect(page.getByTestId('inv-ammo')).toHaveText('10 / 10');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await page.keyboard.press('Space');
  const armory = page.getByRole('dialog', { name: 'Seleccioná un arma' });
  await expect(armory).toBeVisible();
  const weapons = armory.locator('.inv-weapon-card strong');
  await expect(weapons).toHaveText(['Rifle de francotirador', 'Ametralladora', 'Bazooka']);
  await expect.poll(() => armory.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await armory.getByRole('button', { name: /Ametralladora/ }).click();
  await expect(page.getByTestId('inv-ammo')).toHaveText('48 / 48');
  await page.getByRole('button', { name: /Arsenal/ }).click();
  await expect(armory).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByTestId('inv-ammo')).toHaveText('2 / 2');
  await page.keyboard.press('1');
  await expect(page.getByTestId('inv-ammo')).toHaveText('9 / 10');
  await expect(page.locator('button[aria-label="Mover la vista a la derecha"]')).toHaveCount(1); // en la compu está oculto: se usan las flechas
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('inv-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('inv-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.keyboard.press('Escape'); // jugando, el mouse queda atrapado en el juego: Escape lo suelta (y pausa)
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Ciudad Tiburón: se abre desde Juegos, corre el tiempo para atrás, cuenta rescatados y tiburones y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await expect(page.getByText('convirtió las calles en canales llenos de tiburones', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: /Ciudad Tiburón/ }).click();
  await expect(page.getByRole('heading', { name: 'Ciudad Tiburón', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('tib-time')).toHaveText(/^9:5\d$/);
  await expect(page.getByTestId('tib-saved')).toHaveText('0 / 20');
  await expect(page.getByTestId('tib-sharks')).toHaveText(/^\d+ 🦈$/);
  await expect(page.locator('.runner-pad button[aria-label="Saltar"]')).toHaveCount(1);
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('tib-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('tib-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('SkynetBall: se abre desde Juegos, se juega por cuartos, se tira arrastrando el mouse, corre el tiempo y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /SkynetBall/ }).click();
  await expect(page.getByRole('heading', { name: 'SkynetBall', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('bol-points')).toHaveText('0');
  await expect(page.getByTestId('bol-fan')).toHaveText('Apagado');
  await expect(page.getByTestId('bol-quarter')).toHaveText('1/4°');
  const stage = (await page.locator('.runner-stage').boundingBox())!;
  const cx = stage.x + stage.width / 2, cy = stage.y + stage.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 80, cy + 60, { steps: 4 }); await page.mouse.up();
  await expect(page.getByTestId('bol-time')).not.toHaveText('2:00');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('bol-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('bol-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('la sección Juegos abre ¡Cuidado, bloques! y el juego suma puntos', async ({ page }) => {
  await page.goto('/MiniJuegos/');
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Cuidado, bloques/ }).click();
  await page.getByRole('button', { name: 'Jugar' }).click();
  // Se pausa enseguida (antes de que una pieza pueda aplastar al personaje) y después sigue sumando puntos.
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByTestId('runner-points')).not.toHaveText('0');
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Trepaluna: se abre desde Juegos, corre el tiempo, muestra la altura y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await expect(page.locator('.games-list > li')).toHaveCount(15);
  await page.getByRole('link', { name: /Trepaluna/ }).click();
  await expect(page.getByRole('heading', { name: 'Trepaluna', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByTestId('trepa-meters')).toHaveText('0');
  await expect(page.getByTestId('trepa-time')).not.toHaveText('0:00.0');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('trepa-time').textContent();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('trepa-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

// Diseño adaptable: en celulares y tablets (en vertical y en horizontal) ninguna sección se sale de la pantalla
// y los memes se ven enteros, sin deformarse.

test('Kombat Football: se abre desde Juegos, se eligen los luchadores como en un juego de pelea, el escenario, y se juega', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Kombat Football/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Football', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /contra la máquina/i }).click();
  const mine = page.getByRole('group', { name: 'Tu luchador' }).getByRole('button', { name: 'FROST' });
  await mine.click();
  await expect(page.getByTestId('kf-pick-1')).toHaveText('FROST');
  await mine.click();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); await rival.click();
  await expect(page.getByTestId('kf-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kf-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Seleccionar escenario ▶' }).click();
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  // el equipo: cuatro del mismo luchador, y la dificultad
  await expect(page.getByRole('heading', { name: 'TU EQUIPO' })).toBeVisible();
  await expect(page.getByTestId('kf-mini-0')).toHaveAttribute('aria-label', /13 círculos/);
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: /^Fácil/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await expect(page.getByText('un toque = pase', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kf-score')).toHaveText('0 - 0');
  await expect(page.getByTestId('kf-side-0')).toContainText('FROST');
  await expect(page.getByTestId('kf-side-1')).toContainText('THUNDER');
  // piedra, papel o tijera: el que gana elige atacar o defender primero
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 10000 });
  for (const end = Date.now() + 40000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500);
  }
  await expect(page.getByTestId('kp-rps')).toHaveCount(0);
  await expect(page.getByTestId('kf-poss')).toContainText('ATACA', { timeout: 8000 }); // la cuenta de 30 segundos
  await expect(page.getByTestId('kf-clock')).toContainText('1T');
  await expect(page.getByTestId('kf-clock')).not.toHaveText('1T3:00', { timeout: 8000 });
  // ESPACIO: atacando, un toque = pase; defendiendo, un toque = cambiar de jugador
  type KM = { attack: number; phase: string; players: { id: number; spot: number | null; team: number }[]; teams: { ctrl: number; stats: { passes: number } }[]; ball: { owner: number | null } };
  const km = () => page.evaluate(() => { const m = (window as unknown as { __kfMatch: () => KM }).__kfMatch(); return { attack: m.attack, phase: m.phase, ctrl: m.teams[0].ctrl, passes: m.teams[0].stats.passes, owner: m.ball.owner, spot: m.players[m.teams[0].ctrl].spot, spots: m.players.map(p => p.spot) }; });
  await expect.poll(async () => (await km()).phase, { timeout: 10000 }).toBe('play');
  const s0 = await km();
  await page.keyboard.press('Space');
  // (atacando: hay un pase; defendiendo: cambia el jugador que maneja; si justo terminó el ataque, también vale)
  await expect.poll(async () => { const k = await km(); return k.passes > 0 || k.ctrl !== s0.ctrl || k.phase !== 'play'; }).toBe(true);
  // con el mouse: tocar un círculo libre y el luchador va hacia ahí
  await expect.poll(async () => (await km()).phase, { timeout: 15000 }).toBe('play');
  const pick = await page.evaluate(() => {
    const w = window as unknown as { __kfMatch: () => KM; __kfNodeAt: (i: number) => { x: number; y: number } | null };
    const m = w.__kfMatch(), taken = new Set(m.players.map(p => p.spot));
    for (let i = 0; i < 13; i++) { if (taken.has(i)) continue; const pt = w.__kfNodeAt(i); if (!pt) continue; const el = document.elementFromPoint(pt.x, pt.y) as HTMLElement | null; if (el?.dataset.testid === 'kf-canvas') return { i, pt }; }
    return null;
  });
  if (pick) { // (va de círculo en círculo: con que salte al primero ya está)
    const before = (await km()).spot;
    await page.mouse.click(pick.pt.x, pick.pt.y);
    await expect.poll(async () => { const k = await km(); return k.spot === pick.i || k.spot !== before || k.phase !== 'play'; }).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('kf-clock').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('kf-clock')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Kombat Football mundial: el cuadro de octavos, la táctica y, si empatan, penales como en Kombat Penales', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Kombat Football/ }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  await expect(page.getByRole('heading', { name: /MUNDIAL: ELEGÍ LOS JUGADORES/ })).toBeVisible();
  const mine = page.getByRole('group', { name: 'Jugadores del mundial' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  await expect(page.getByTestId('kf-player-1')).toBeVisible();
  await page.getByTestId('kf-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT FOOTBALL' })).toBeVisible();
  await expect(page.getByTestId('kf-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kf-bracket')).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'TU EQUIPO' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Dificultad' })).toHaveCount(0); // (en el mundial la dificultad sube con cada fase)
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kf-round')).toHaveText('Octavos de final');
  // piedra, papel o tijera para ver quién ataca primero (como en Kombat Penales)
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 10000 });
  for (const end = Date.now() + 40000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500);
  }
  await expect(page.getByTestId('kf-clock')).toContainText('3:'); // (cada tiempo dura 3:00)
  // termina empatado: penales (la tanda de Kombat Penales)
  await page.evaluate(() => { const m = (window as unknown as { __kfMatch: () => { half: number; clock: number; teams: { goals: number }[] } }).__kfMatch(); m.half = 2; m.clock = 0.1; m.teams[0].goals = 1; m.teams[1].goals = 1; });
  await expect(page.getByTestId('kf-shootout')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 15000 });
  for (const end = Date.now() + 50000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(700);
  }
  await expect(page.getByTestId('kf-pen-aim')).toContainText('ya eligió', { timeout: 10000 }); // la máquina ya eligió apenas sonó el silbato
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.kp-dots[aria-label$="en 1 penales"]')).toHaveCount(1, { timeout: 10000 });
  // la tanda termina (gana el de la izquierda): resultado con los penales y se anota en el cuadro
  await page.evaluate(() => { const m = (window as unknown as { __kfPens: () => { phase: string; phaseT: number; winner: number; kicks: boolean[][]; kick: unknown; death: unknown } }).__kfPens(); m.kicks = [[true, true, true], [false, false, false]]; m.kick = null; m.death = null; m.winner = 0; m.phase = 'end'; m.phaseT = 3; });
  await expect(page.getByTestId('kf-final')).toContainText('1 - 1', { timeout: 10000 });
  await expect(page.getByTestId('kf-final-pens')).toContainText('3 - 0');
  await page.getByRole('button', { name: 'Ver el cuadro ▶' }).click();
  await expect(page.getByTestId('kf-ladder-next')).toContainText('Cuartos de final');
});

test('Kombat Voley: amistoso con rival y estadio elegidos, se saca y se pausa; el mundial con octavos', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Kombat Voley/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Voley', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Amistoso' }).click();
  const mine = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); await rival.click();
  await expect(page.getByTestId('kv-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kv-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
  await page.getByRole('button', { name: '¡A jugar!' }).click();
  await expect(page.getByTestId('kv-score')).toHaveText('0 - 0');
  await expect(page.getByTestId('kf-side-0')).toContainText('FROST');
  await expect(page.getByTestId('kf-side-1')).toContainText('THUNDER');
  await expect(page.getByText('Meteorito').first()).toBeVisible();
  await page.waitForTimeout(3000); await page.keyboard.press('v');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  // el mundial: se pueden elegir varios jugadores (hasta 4); los cruces se sortean y no se cruzan en octavos
  const cupGrid = page.getByRole('group', { name: 'Jugadores del mundial' });
  await cupGrid.getByRole('button', { name: 'FROST' }).click(); // (ya estaba marcado: un toque lo agrega)
  const second = cupGrid.getByRole('button', { name: 'THUNDER' }); await second.click(); await second.click();
  await expect(page.getByTestId('kv-player-1')).toBeVisible();
  await expect(page.getByTestId('kv-player-2')).toBeVisible();
  await expect(page.getByTestId('kv-cup-players')).toContainText('THUNDER');
  await page.getByTestId('kv-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT VOLEY' })).toBeVisible();
  await expect(page.getByTestId('kv-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kv-ladder-next')).toHaveText(/JUGADOR (1 · FROST|2 · THUNDER) vs/); // (primero el partido de más arriba del cuadro)
  await expect(page.getByTestId('kv-ladder-next')).toContainText('(CPU)');
  await page.getByRole('button', { name: '¡A jugar! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
});

test('Kombat Penales: amistoso (rival elegido, piedra papel o tijera), 2 jugadores (primero el que patea) y el mundial', async ({ page }) => {
  test.setTimeout(90000); // (el piedra, papel o tijera puede empatar varias veces)
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Kombat Penales/ }).click();
  await expect(page.getByRole('heading', { name: 'Kombat Penales', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Amistoso' }).click();
  const mine = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'FROST' });
  await mine.click(); await mine.click();
  // contra la máquina, el usuario elige al rival
  await expect(page.getByRole('heading', { name: 'ELEGÍ AL RIVAL' })).toBeVisible();
  const rival = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'THUNDER' });
  await rival.click(); if (await rival.isVisible()) await rival.click();
  await expect(page.getByTestId('kp-vs-1')).toHaveText('FROST');
  await expect(page.getByTestId('kp-vs-2')).toHaveText('THUNDER');
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await expect(page.getByRole('group', { name: 'Estadio' }).getByRole('button')).toHaveCount(16);
  await page.getByRole('button', { name: /Planeta Volcánico/ }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: '¡A patear!' }).click();
  await expect(page.getByTestId('kp-score')).toHaveText('0 : 0');
  // piedra, papel o tijera hasta que alguien gane; si gano yo, pateo primero
  await expect(page.getByTestId('kp-rps')).toBeVisible({ timeout: 15000 });
  for (const end = Date.now() + 60000; Date.now() < end && await page.getByTestId('kp-rps').isVisible();) {
    if (await page.getByTestId('kp-hand-piedra').isVisible()) await page.keyboard.press('ArrowLeft');
    else if (await page.getByTestId('kp-order-first').isVisible()) await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(700);
  }
  await expect(page.getByTestId('kp-rps')).toHaveCount(0, { timeout: 15000 });
  await expect(page.getByTestId('kp-aim')).toHaveCount(0); // sin el cartel de elegir
  await expect(page.getByTestId('kp-aim-title')).toContainText('ya eligió', { timeout: 8000 });
  await expect(page.getByTestId('kp-fx')).toContainText('Fuego');
  await page.keyboard.press('ArrowUp'); // ↑ = arriba al medio
  await expect(page.locator('.kp-dots[aria-label$="en 1 penales"]')).toHaveCount(1, { timeout: 10000 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: '2 Jugadores' }).click();
  const a = page.getByRole('group', { name: 'Tu jugador' }).getByRole('button', { name: 'TOXIC' }); await a.click(); await a.click();
  const b = page.getByRole('group', { name: 'Rival' }).getByRole('button', { name: 'CYBER' }); await b.click();
  if (await b.isVisible()) await b.click(); // (si CYBER ya estaba marcado, el primer toque ya lo eligió)
  await page.getByRole('button', { name: 'Elegir el estadio ▶' }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: '¡A patear!' }).click();
  // piedra, papel o tijera: primero uno y después el otro; papel le gana a piedra
  await expect(page.getByTestId('kp-rps-title')).toContainText('JUGADOR 1 · TOXIC', { timeout: 15000 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('kp-rps-title')).toContainText('JUGADOR 2 · CYBER');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('kp-rps-title')).toContainText('¡Ganó JUGADOR 2', { timeout: 6000 });
  await page.getByTestId('kp-order-first').click();
  // en cada penal elige primero el que patea y después el arquero
  await expect(page.getByTestId('kp-aim-title')).toContainText('JUGADOR 2 · CYBER: ⚽', { timeout: 8000 });
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('kp-aim-title')).toContainText('JUGADOR 1 · TOXIC: 🧤');
  await page.keyboard.press('ArrowDown'); // mismo lugar: ataja
  await expect(page.getByTestId('kp-dots-1')).toHaveAttribute('aria-label', '0 goles en 1 penales', { timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Abandonar' }).click();
  await page.getByRole('button', { name: 'Mundial' }).click();
  // el mundial: se pueden elegir varios jugadores (hasta 4); los cruces se sortean y no se cruzan en octavos
  const cupGrid = page.getByRole('group', { name: 'Jugadores del mundial' });
  const me = cupGrid.getByRole('button', { name: 'FROST' });
  await me.click(); if (!(await page.getByTestId('kp-player-1').count())) await me.click();
  const second = cupGrid.getByRole('button', { name: 'CYBER' }); await second.click(); await second.click();
  await expect(page.getByTestId('kp-player-2')).toBeVisible();
  await page.getByTestId('kp-start-cup').click();
  await expect(page.getByRole('heading', { name: 'MUNDIAL DE KOMBAT PENALES' })).toBeVisible();
  await expect(page.getByTestId('kp-ladder-next')).toContainText('Octavos de final');
  await expect(page.getByTestId('kp-ladder-next')).toHaveText(/JUGADOR (1 · FROST|2 · CYBER) vs .*\(CPU\)/); // (primero el partido de más arriba del cuadro)
  await page.getByRole('button', { name: '¡A patear! ▶' }).click();
  await expect(page.getByRole('heading', { name: 'CONTROLES' })).toBeVisible();
});

test('Vampyrium (el viejo, fuera de la lista pero guardado): se abre por su dirección, corre el tiempo, ataca, abre el cartel de armas y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos/vampyrium');
  await expect(page.getByRole('heading', { name: 'Vampyrium', level: 1 })).toBeVisible();
  // Los 10 niveles: solo se abren los que ya se ganaron (al principio, solo el 1)
  const levels = page.getByRole('group', { name: 'Elegir nivel' }).getByRole('button');
  await expect(levels).toHaveCount(10);
  const testMode = await page.locator('[data-vamp-test]').count() > 0; // (en modo test están todos abiertos)
  if (!testMode) await expect(levels.nth(1)).toBeDisabled();
  await page.evaluate(() => localStorage.setItem('escritorio-personal-juegos:vampyrium-nivel', '3')); // (como si hubiera ganado el 1 y el 2)
  await page.reload();
  if (!testMode) await expect(levels.nth(3)).toBeDisabled();
  await levels.nth(2).click();
  await expect(page.getByRole('button', { name: 'Jugar · Nivel 3' })).toBeVisible();
  await levels.nth(1).click();
  // Todo está en el menú: la historia, la meta, los rivales con su vida y las armas (en el nivel 2 aparece la ballesta)
  await expect(page.getByText('Las cloacas', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Juntá 20 estrellas doradas', { exact: false })).toBeVisible(); // la meta del nivel 2
  await expect(page.getByRole('region', { name: 'Rivales' })).toContainText('Vampiro gigante');
  await expect(page.getByRole('region', { name: 'Armas disponibles' })).toContainText('Nueva');
  await page.getByRole('button', { name: 'Jugar · Nivel 2' }).click();
  // después, el cartel con los vampiros del nivel (con su vida) y las armas (la ballesta es nueva)
  await expect(page.getByRole('list', { name: 'Vampiros del nivel' })).toContainText('Vampiro gigante');
  await expect(page.getByRole('list', { name: 'Vampiros del nivel' })).toContainText('de vida');
  await expect(page.getByRole('list', { name: 'Armas del nivel' })).toContainText('Ballesta');
  await page.getByRole('button', { name: /A cazar/ }).click();
  await expect(page.getByTestId('vamp-total')).toContainText('/20');
  await expect(page.getByTestId('vamp-time')).not.toHaveText('0:00', { timeout: 5000 });
  // la barra de vida de arriba: 100 puntos
  await expect(page.getByTestId('vamp-hp')).toHaveText(/^\d+\/100$/);
  await expect(page.getByTestId('vamp-ammo')).toHaveText('20'); // flechas de la ballesta
  // Manteniendo espacio 2 segundos: el cartel con las armas (el juego en pausa); se elige la ballesta y se dispara una flecha.
  await page.keyboard.down(' '); await page.waitForTimeout(2600); await page.keyboard.up(' ');
  await expect(page.getByRole('dialog', { name: 'Armas' })).toBeVisible();
  await expect(page.getByText('Juego en pausa')).toBeVisible();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press(' ');
  await expect(page.getByRole('dialog', { name: 'Armas' })).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('vamp-ammo')).toHaveText('19');
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Volver al Menú' })).toBeVisible();
  const paused = await page.getByTestId('vamp-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('vamp-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', level: 1 })).toBeVisible();
});

test('Land of Warriors: se elige civilización en la imagen, se ve su lámina, se inicia, se juega y se pausa', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Land of Warriors/ }).click();
  await expect(page.getByRole('heading', { name: 'Land of Warriors', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: /Iniciar/ }).click(); // el póster
  await expect(page.getByLabel('Las 10 civilizaciones')).toBeVisible();
  await page.getByRole('group', { name: 'Dificultad' }).getByRole('button', { name: 'Fácil', exact: true }).click();
  await page.getByRole('button', { name: 'Clanes Enanos' }).click();
  await page.getByRole('button', { name: '¡VER!', exact: true }).click();
  await expect(page.getByRole('region', { name: /Clanes Enanos: unidades/ })).toBeVisible(); // la lámina a pantalla completa
  await page.getByRole('button', { name: 'Resumen', exact: true }).click();
  await expect(page.getByText('Muralla de Hierro', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: /Elegir escenario/ }).click();
  await page.getByRole('group', { name: 'Elegir escenario' }).getByRole('button').first().click();
  await page.getByRole('button', { name: /Iniciar/ }).click();
  await expect(page.getByTestId('land-stone')).toHaveText('500', { timeout: 15000 });
  await expect(page.getByRole('img', { name: /Partida en La Grieta Corrupta/ })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Elegir todo el ejército' }).click();
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Seguir' }).click();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toHaveCount(0);
});

test('Tiro al Blanco 2.050: dos jugadores eligen personaje y arma, corre la ronda, se dispara, se recarga, se pausa y gana el que más puntos hace', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/MiniJuegos/#/juegos/tiro'); // ya no está en la lista (lo reemplazó Tiro al Blanco 2050), pero la dirección sigue
  await expect(page.getByRole('heading', { name: /TIRO AL BLANCO/, level: 1 })).toBeVisible();
  await page.getByRole('button', { name: '2 jugadores' }).click();
  await page.getByRole('button', { name: 'Estación Mag-Lev Línea 9' }).click();
  await page.getByRole('button', { name: 'Siguiente ▶' }).click();
  await page.getByRole('button', { name: /Kira Vex/ }).click();
  await page.getByRole('button', { name: /^Rifle/ }).click();
  await expect(page.getByRole('button', { name: /Kira Vex/ })).toBeDisabled(); // el jugador 2 elige otro personaje
  await page.getByRole('button', { name: /Nova Kimura/ }).click();
  await page.getByRole('button', { name: /^Escopeta/ }).click();
  await expect(page.getByRole('heading', { name: 'TURNO DE JUGADOR 1' })).toBeVisible();
  await page.getByRole('button', { name: '¡Listo! ▶' }).click();
  await expect(page.getByTestId('tiro-time')).toHaveText('3:00');
  await expect(page.getByTestId('tiro-time')).not.toHaveText('3:00', { timeout: 10000 }); // después del 3, 2, 1
  await expect(page.getByTestId('tiro-ammo')).toHaveText('10 / 30');
  await page.locator('.tiro-stage canvas').click({ position: { x: 40, y: 40 } });
  await expect(page.getByTestId('tiro-ammo')).toHaveText('9 / 30');
  await page.keyboard.press('r');
  await expect(page.getByTestId('tiro-ammo')).toHaveText('10 / 29', { timeout: 6000 });
  await page.keyboard.press('p');
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  const paused = await page.getByTestId('tiro-time').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('tiro-time')).toHaveText(paused ?? '');
  await page.getByRole('button', { name: 'Seguir' }).first().click();
  // Termina la ronda de cada jugador
  await page.evaluate(() => { const g = (window as unknown as { __tiro: () => { time: number; score: number } }).__tiro(); g.time = 179.9; g.score = 500; });
  await expect(page.getByTestId('tiro-final')).toContainText('puntos');
  await page.getByRole('button', { name: 'Turno de JUGADOR 2 ▶' }).click();
  await page.getByRole('button', { name: '¡Listo! ▶' }).click();
  await expect(page.getByTestId('tiro-time')).toBeVisible();
  await page.evaluate(() => { const g = (window as unknown as { __tiro: () => { time: number; score: number } }).__tiro(); g.time = 179.9; g.score = 900; });
  await page.getByRole('button', { name: 'Ver resultados ▶' }).click();
  await expect(page.getByRole('heading', { name: /GANÓ JUGADOR 2/ })).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click();
  await expect(page.getByRole('heading', { name: 'MiniJuegos', exact: true })).toBeVisible();
});

test('Tiro al Blanco 2050 (el de Codex) abre desde la lista de juegos', async ({ page }) => {
  await page.goto('/MiniJuegos/#/juegos');
  await page.getByRole('link', { name: /Tiro al Blanco 2050/ }).click();
  await expect(page.getByRole('heading', { name: /Tiro al Blanco/, level: 1 })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Soldados' })).toBeVisible();
});

test('Tiro al Blanco 2050: soldado y armas, instructivo, las tres pruebas con su informe y el resultado final', async ({ page }) => {
  test.setTimeout(60000);
  const finish = () => page.evaluate(() => (window as unknown as { __tiro2050Finish: () => void }).__tiro2050Finish());
  const nextPass = () => page.evaluate(() => (window as unknown as { __tiro2050Pass: () => void }).__tiro2050Pass());
  await page.goto('/MiniJuegos/#/juegos/tiro-al-blanco-2050');
  await expect(page.getByRole('heading', { name: 'Elegí tu soldado y sus armas' })).toBeVisible();
  await page.getByRole('button', { name: /Nova/ }).click();
  await page.getByLabel('Arma principal').selectOption({ label: 'Escopeta' });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'La competencia' })).toBeVisible();
  await expect(page.getByText('Primera prueba')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Primera prueba: Aliens' })).toBeVisible();
  await page.getByRole('button', { name: 'Puente de mando' }).click();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await expect(page.getByLabel('Tiempo restante')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByText('Apretá P para seguir')).toBeVisible();
  const pausedClock = await page.getByLabel('Tiempo restante').textContent();
  await page.waitForTimeout(1300);
  await expect(page.getByLabel('Tiempo restante')).toHaveText(pausedClock ?? '');
  await page.keyboard.press('p');
  await expect(page.getByText('Apretá P para seguir')).toBeHidden();
  await finish();
  await expect(page.getByRole('heading', { name: 'Aliens' })).toBeVisible();
  await expect(page.getByText('Rehenes y civiles heridos')).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Segunda prueba: Platos' })).toBeVisible();
  await page.getByRole('button', { name: 'Estadio de fútbol' }).click();
  await expect(page.getByRole('button', { name: 'Estadio de fútbol' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Azul' }).click();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await finish();
  await expect(page.getByText('Platos destruidos')).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente prueba' }).click();
  await expect(page.getByRole('heading', { name: 'Tercera prueba: Target' })).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar' }).click();
  await expect(page.getByLabel('Distancia del blanco')).toHaveText('1/10');
  await expect(page.getByLabel('Tiempo restante')).toHaveText(/^(3:00|2:59)$/);
  // Target dura 3 minutos: las pasadas siguen solas (ida y vuelta) hasta que se termina el tiempo.
  for (const [round, distance] of [['Pasada 2', '10/10'], ['Pasada 3', '1/10'], ['Pasada 4', '10/10'], ['Pasada 5', '1/10'], ['Pasada 6', '10/10']]) {
    await nextPass();
    await expect(page.getByText(round)).toBeVisible();
    await expect(page.getByLabel('Distancia del blanco')).toHaveText(distance);
  }
  await finish();
  await page.getByRole('button', { name: 'Resultado Final' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado Final' })).toBeVisible();
  await expect(page.getByTestId('tiro2050-rating')).toContainText('Muy malo');
  await page.getByRole('button', { name: 'Nueva partida' }).click();
  await expect(page.getByRole('heading', { name: 'Elegí tu soldado y sus armas' })).toBeVisible();
});
