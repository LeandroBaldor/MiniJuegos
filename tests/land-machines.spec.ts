import { expect, test, type Page } from '@playwright/test';

// Land of Machines: menú, equipos, piedra-papel-tijera, partida por turnos, torneo y multijugador (en desarrollo existe window.__lom).
const BASE = '/MiniJuegos/';
type W = Window & { __lom: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const lom = (page: Page, f: string) => page.evaluate(`(() => { const g = window.__lom; return ${f}; })()`);

// juega el piedra, papel o tijera hasta que arranca la partida
async function playRps(page: Page, multi = false) {
  for (let k = 0; k < 8; k++) {
    const hand = page.getByTestId('kp-hand-piedra');
    if (await hand.isVisible().catch(() => false)) { await hand.click(); if (multi) await page.getByTestId('kp-hand-tijera').click(); }
    const started = await page.waitForFunction(() => { const g = (window as unknown as W).__lom; return g && g.phase === 'turn'; }, null, { timeout: 6_000 }).then(() => true, () => false);
    if (started) return;
  }
  throw new Error('no arrancó la partida');
}
// espera el turno de un equipo (si es el otro, se le termina el tiempo)
async function waitTurn(page: Page, team: number) {
  await page.waitForFunction((t) => {
    const g = (window as unknown as W).__lom;
    if (g.phase === 'turn' && g.ms[g.active].team !== t) g.turnLeft = Math.min(g.turnLeft, 0.05);
    return g.phase === 'turn' && g.ms[g.active].team === t;
  }, team, { timeout: 40_000, polling: 100 });
}

test('Land of Machines aparece en MiniJuegos y abre su menú', async ({ page }) => {
  await page.goto(BASE + '#/juegos');
  await page.getByRole('link', { name: /Land of Machines/ }).click();
  await expect(page.getByRole('heading', { name: 'Land of Machines', level: 1 })).toBeVisible();
  for (const m of ['Batalla', 'Multijugador', 'Torneo']) await expect(page.getByRole('button', { name: new RegExp(m) })).toBeVisible();
  await page.getByRole('button', { name: 'Controles' }).click();
  await expect(page.getByRole('dialog', { name: 'Controles' })).toBeVisible();
});

test('Batalla: se elige cuántas máquinas por lado, piedra-papel-tijera y partida por turnos con armas y equipos', async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-battle').click();
  await expect(page.locator('.lom-cell')).toHaveCount(16);
  await page.getByTestId('lom-count-0-2').click();
  await page.getByTestId('lom-count-1-3').click();
  await page.getByTestId('lom-cell-mechatiger').click();
  await page.getByTestId('lom-cell-tank').click();
  await expect(page.getByTestId('lom-slot-0-1')).toBeVisible();
  // con su equipo completo, pasa sola a elegir las máquinas de la computadora (cantidad y cuáles)
  await expect(page.getByRole('heading', { name: 'Elegí las máquinas de la computadora' })).toBeVisible();
  await page.getByTestId('lom-cell-bluetank').click();
  await expect(page.getByTestId('lom-slot-1-0')).toBeVisible();
  // tiempo de turno: 60, 30, 15 o 0 (sin límite) segundos (corrección 23); se elige 15
  await expect(page.getByTestId('lom-turn-time-30')).toHaveAttribute('aria-pressed', 'true');
  for (const t of [60, 30, 15, 0]) await expect(page.getByTestId(`lom-turn-time-${t}`)).toBeVisible();
  await page.getByTestId('lom-turn-time-15').click();
  await expect(page.getByTestId('lom-turn-time-15')).toHaveAttribute('aria-pressed', 'true');
    // después de las máquinas, la pantalla de escenarios: 15 nuevos, el clásico y al azar, con su miniatura
  await page.getByTestId('lom-confirm').click();
  await expect(page.locator('.lom-stage-card')).toHaveCount(16); // los 15 y al azar (corrección 12: sin la Refinería en llamas)
  await expect(page.locator('.lom-stage-card img')).toHaveCount(15);
  await page.getByTestId('lom-stage-4').click();
  await expect(page.getByTestId('lom-stage-4')).toHaveAttribute('aria-selected', 'true');
  // abajo, la vista grande del escenario elegido (corrección 11)
  await expect(page.getByTestId('lom-stage-preview')).toContainText('Kepler');
  await expect(page.getByTestId('lom-stage-preview').locator('img')).toHaveAttribute('src', /vista-04/);
  await page.getByTestId('lom-battle-go').click();
  await expect(page.getByTestId('kp-rps')).toBeVisible();
  await playRps(page);
  expect(await lom(page, 'g.world.stage')).toBe(4);
  await expect(page.getByTestId('lom-stage-name')).toHaveText('Estación Orbital Kepler');
  // el nombre de cada equipo es el de su primera máquina (corrección 13)
  await expect(page.locator('.lom-hud-team--1 b')).toHaveText('MECHATIGER');
  await expect(page.locator('.lom-hud-team--2 b')).toHaveText('BLUETANK');
  // arrancan pegadas a su límite del escenario
  const xs = await lom(page, 'g.ms.map(m => [m.team, m.x])') as [number, number][];
  for (const [t, x] of xs) expect(t === 0 ? x < 23 * 40 : x > 3600 - 23 * 40).toBe(true);
  // el rival que faltaba se completa al azar: 2 contra 3
  expect(await lom(page, 'g.ms.map(m => m.team).join()')).toBe('0,0,1,1,1');
  expect(await lom(page, 'g.ms.slice(0, 3).map(m => m.id).join()')).toBe('mechatiger,tank,bluetank');
  await expect(page.locator('[data-testid^="lom-sq-0-"]')).toHaveCount(2);
  await expect(page.locator('[data-testid^="lom-sq-1-"]')).toHaveCount(3);
  await expect(page.getByTestId('lom-life-0')).toHaveText('100%');
  await waitTurn(page, 0);
  await expect(page.getByTestId('lom-timer')).toBeVisible();
  // la ayuda de arriba de la máquina (corrección 17): solo "1/3" unos 3 segundos y se va; el turno dura lo elegido (15 s)
  await expect(page.getByTestId('lom-steps')).toHaveText('1/3');
  expect(await lom(page, 'g.turnT')).toBe(15);
  expect(await lom(page, 'g.turnLeft')).toBeLessThanOrEqual(15);
  await page.evaluate(() => { const g = (window as unknown as W).__lom; g.turnT = 30; g.turnLeft = 30; }); // (más tiempo para el resto de la prueba)
  // para atacar con otra máquina: clic en su cuadrado del menú de la derecha (las flechas no la cambian, la mueven)
  const first = await lom(page, 'g.active') as number;
  await page.getByTestId(`lom-sq-0-${1 - first}`).click();
  await expect.poll(() => lom(page, 'g.active')).toBe(1 - first);
  await page.getByTestId(`lom-sq-0-${first}`).click();
  await expect.poll(() => lom(page, 'g.active')).toBe(first);
  // los botones de ayudas y música del menú de la derecha
  await page.getByTestId('lom-helps').click();
  await expect(page.getByTestId('lom-steps')).toHaveCount(0);
  await page.getByTestId('lom-helps').click();
  await page.getByTestId('lom-music').click();
  await expect(page.getByTestId('lom-music')).toContainText('No');
  await page.getByTestId('lom-music').click();
  // un movimiento usa una acción; después se puede seguir con otra máquina (corrección 24)
  const x0 = await lom(page, 'g.ms[g.active].x') as number;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
  expect(await lom(page, 'g.ms[g.active].x')).not.toBe(x0);
  await expect.poll(() => lom(page, 'g.acts[0]')).toBe('move');
  await expect(page.getByTestId('lom-steps')).toHaveText('2/3');
  const moved = await lom(page, 'g.active') as number;
  await page.getByTestId(`lom-sq-0-${1 - moved}`).click();
  await expect.poll(() => lom(page, 'g.active')).toBe(1 - moved);
  expect(await lom(page, 'g.actions')).toBe(1);
  // la mira (corrección 26): la altura del mouse da el ángulo (0,22° por píxel, siempre igual) y la distancia de costado
  // da la fuerza (subir o bajar no la cambia; alejarse de costado cierra la curva)
  if (!isMobile) {
    const box = (await page.getByTestId('lom-canvas').boundingBox())!;
    const ax = box.x + box.width * 0.7, ay = box.y + box.height * 0.55;
    await page.waitForTimeout(2500); // (que la cámara termine de acomodarse)
    await page.mouse.move(ax, ay - 50); await page.waitForTimeout(900);
    const a0 = await lom(page, 'g.ms[g.active].aim') as number, p0 = await lom(page, 'g.ms[g.active].power') as number;
    await page.mouse.move(ax, ay - 100, { steps: 4 }); await page.waitForTimeout(900);
    const a1 = await lom(page, 'g.ms[g.active].aim') as number;
    if (a0 > -14 && a1 < 87) expect(a1 - a0).toBeCloseTo(11, 0);
    expect(await lom(page, 'g.ms[g.active].power') as number).toBeCloseTo(p0, 2);
    await page.mouse.move(ax + 150, ay - 100, { steps: 4 }); await page.waitForTimeout(900);
    const p1 = await lom(page, 'g.ms[g.active].power') as number;
    if (p0 > 0.36) expect(p1).toBeLessThan(p0); else expect(p1).toBeCloseTo(0.35, 2);
  }
  await page.waitForTimeout(3300);
  await expect(page.getByTestId('lom-steps')).toHaveCount(0);
  // la alarma de los últimos 5 segundos
  await page.evaluate(() => { (window as unknown as W).__lom.turnLeft = 4.5; });
  await expect(page.locator('.lom-stage--alarm')).toBeVisible();
  await page.evaluate(() => { (window as unknown as W).__lom.turnLeft = 25; });
  // la rueda del mouse solo acerca desde la cámara de arranque (corrección 15: no se puede alejar para ver todo el escenario)
  const cv = (await page.getByTestId('lom-canvas').boundingBox())!;
  await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2);
  const camK = () => page.evaluate(() => (window as unknown as { __lomCam: { current: { k: number } } }).__lomCam.current.k);
  await page.getByRole('button', { name: 'Centrar' }).click();
  await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2);
  await expect.poll(camK).toBeGreaterThan(0.4);
  const k0 = await camK();
  for (let k = 0; k < 6; k++) await page.mouse.wheel(0, 240);
  await page.waitForTimeout(300);
  expect(await camK()).toBeGreaterThan(k0 * 0.97); // alejar no pasa de la de arranque
  for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -240);
  await expect.poll(camK).toBeGreaterThan(k0 * 1.4); // acercar sí, bastante
  await page.mouse.move(cv.x + 2, cv.y + 2);
  // armas: 4 con su explicación; se cambia con los números o tocándolas
  await expect(page.locator('[data-testid^="lom-weapon-"]')).toHaveCount(4);
  await page.getByTestId('lom-weapon-2').click();
  await expect.poll(() => lom(page, 'g.ms[g.active].weapon')).toBe(2);
  await page.keyboard.press('Digit1');
  await expect.poll(() => lom(page, 'g.ms[g.active].weapon')).toBe(0);
  // apuntar y disparar: termina el turno
  await page.keyboard.down('KeyW'); await page.waitForTimeout(300); await page.keyboard.up('KeyW');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as W).__lom.ms.some((m: { shots: number }) => m.shots > 0));
  await expect.poll(() => lom(page, 'g.acts[1]')).toBe('shot');
  // el porcentaje de arriba es el promedio del equipo
  await page.evaluate(() => { const g = (window as unknown as W).__lom; g.ms[0].hp = 40; });
  await expect(page.getByTestId('lom-life-0')).toHaveText('70%');
  await expect(page.getByTestId('lom-sq-0-0')).toContainText('40%');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
  const t = await lom(page, 'g.t'); await page.waitForTimeout(300);
  expect(await lom(page, 'g.t')).toBe(t);
  // en pausa el escenario no queda temblando (corrección 21)
  await page.evaluate(() => { (window as unknown as W).__lom.shake = 20; });
  await expect.poll(() => lom(page, 'g.shake')).toBe(0);
  await page.getByRole('button', { name: /Seguir/ }).click();
  // K.O.: el rival se queda sin máquinas
  await page.evaluate(() => { const g = (window as unknown as W).__lom; for (const m of g.ms) if (m.team === 1) { m.hp = 0; m.dead = true; } });
  await expect(page.getByRole('dialog', { name: 'Resultado' })).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('lom-rematch').click();
  await playRps(page);
  expect(await lom(page, 'g.ms.map(m => m.hp).join()')).toBe('100,100,100,100,100');
});

test('Mundial: se elige una máquina (equipo de 3 iguales), cuadro de octavos a la final, escenario al azar; al ganar pasa de fase', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-tower').click();
  await page.getByTestId('lom-cell-tank').click();
  await expect(page.getByTestId('lom-cup-player-1')).toContainText('Tank');
  await expect(page.getByTestId('lom-cup-player-1').locator('img')).toHaveCount(3);
  await page.getByTestId('lom-confirm').click();
  // el cuadro: 16 equipos en octavos, la copa en el medio
  await expect(page.getByTestId('lom-cup-bracket')).toBeVisible();
  await expect(page.locator('[data-testid^="lom-cup-slot-0-"]')).toHaveCount(16);
  await expect(page.getByTestId('lom-cup-slot-0-tank')).toHaveClass(/lom-cup-slot--you/);
  await expect(page.getByTestId('lom-cup-info')).toContainText('Octavos');
  await page.getByTestId('lom-cup-go').click();
  await playRps(page);
  // pelean 3 contra 3: tres tanques contra tres máquinas iguales del rival
  const ids = await lom(page, 'g.ms.map(m => [m.team, m.def.id])') as [number, string][];
  expect(ids.filter(([t]) => t === 0).map(([, id]) => id)).toEqual(['tank', 'tank', 'tank']);
  expect(new Set(ids.filter(([t]) => t === 1).map(([, id]) => id)).size).toBe(1);
  expect(ids.filter(([t]) => t === 1)).toHaveLength(3);
  await page.evaluate(() => { const g = (window as unknown as W).__lom; for (const m of g.ms) if (m.team === 1) { m.hp = 0; m.dead = true; } g.turnLeft = 0.05; });
  await page.getByTestId('lom-next').click({ timeout: 60_000 });
  // ganó: pasa a cuartos
  await expect(page.getByTestId('lom-cup-slot-1-tank')).toBeVisible();
  await expect(page.getByTestId('lom-cup-info')).toContainText('Cuartos');
});

test('Multijugador: cada jugador arma su equipo y juegan por turnos con las mismas teclas', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(BASE + '#/juegos/maquinas');
  await page.getByTestId('lom-multi').click();
  await page.getByTestId('lom-count-0-1').click(); await page.getByTestId('lom-count-1-1').click();
  await page.getByTestId('lom-cell-redbot').click();
  await page.getByTestId('lom-cell-killership').click();
  await page.getByTestId('lom-confirm').click();
  await page.getByTestId('lom-battle-go').click();
  await playRps(page, true);
  expect(await lom(page, 'g.humans.join()')).toBe('true,true');
  expect(await lom(page, 'g.ms.map(m => m.id).join()')).toBe('redbot,killership');
  for (const team of [0, 1]) {
    await page.waitForFunction((t) => { const g = (window as unknown as W).__lom; return g.phase === 'turn' && g.ms[g.active].team === t; }, team, { timeout: 40_000 });
    await page.waitForTimeout(400);
    const i = await lom(page, 'g.active') as number, x = await lom(page, 'g.ms[g.active].x') as number;
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
    expect(await lom(page, `g.ms[${i}].x`)).not.toBe(x);
    await page.keyboard.press('Space');
    await page.waitForFunction((k) => (window as unknown as W).__lom.ms[k].shots > 0, i);
    if (team === 0) {
      // le queda una acción: dispara otra vez y pasa el turno
      await page.waitForFunction((k) => { const g = (window as unknown as W).__lom; return g.phase === 'turn' && g.active === k; }, i, { timeout: 30_000 });
      await page.keyboard.press('Space');
      await page.waitForFunction((k) => (window as unknown as W).__lom.ms[k].shots > 1, i);
    }
  }
  // el botón del menú de la derecha vuelve al menú principal
  await page.getByTestId('lom-home').click();
  await expect(page.getByTestId('lom-battle')).toBeVisible();
});
