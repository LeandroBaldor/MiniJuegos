import { expect, test, type Page } from '@playwright/test';

const BASE = '/MiniJuegos/';
interface F { id: string; x: number; duck: boolean; guard: boolean; move: string | null; hurt: string | null; count: { punch: number; kick: number; jump: number } }
type Dev = { __lof: { match: { f: [F, F]; hp: [number, number]; phase: string; round: number; clock: number; golden: boolean; safe: [number, number] }; manual: () => void; step: (s: number, every?: number) => void; hold: (a: string, on: boolean, side?: number) => void } };
const NAMES = { red: 'Red Destroyer', f11: 'F11-800', tony: 'Tony', champ: 'Champ', mantis: 'Mantis', karate: 'Karate Man', inferno: 'Inferno', duro: 'El Duro', ninja: 'Black Ninja', cyborg: 'Cyborg Heart', dracula: 'Drácula', verde: 'Green Ninja', shark: 'Evil Shark', mutante: 'Mutante X', ranger: 'Ranger', spider: 'Spider', destroyer: 'Black Destroyer', dragon: 'Dragón Dorado', frank: 'Frankenstein', thor: 'Thor', pupo: 'Pupo Man', anubis: 'Anubis', cazador: 'Cazador', armor: 'Cyber Armor', redman: 'Cyber RedMan', reptile: 'Cyber Reptile', darkfight: 'Dark Fight', diabliator: 'Diabliator', piranha: 'Evil Piranha', tiger: 'Evil Tiger', wolf: 'Evil Wolf', imhotep: 'Imhotep', orco: 'King Orco', lava: 'Lava Titan', leonidas: 'Leonidas', minotauro: 'Minotauro', ronin: 'Ronin', scott: 'Scott', helsing: 'Van Helsing', xeno: 'Xenomorph' };

const match = (page: Page) => page.evaluate(() => { const m = (window as unknown as Dev).__lof.match; return { x: m.f[0].x, duck: m.f[0].duck, guard: m.f[0].guard, move: m.f[0].move, ...m.f[0].count, foe: m.f[1].count, hp: m.hp, phase: m.phase, round: m.round, clock: m.clock, ids: m.f.map(f => f.id) }; });
// Espera a que empiece la pelea nueva.
async function fighting(page: Page) {
  await expect(page.getByTestId('lof-canvas')).toBeVisible(); await expect(page.getByRole('button', { name: 'Pausa' }).first()).toBeVisible({ timeout: 60000 });
  await page.waitForFunction(() => { const l = (window as unknown as Partial<Dev>).__lof; return !!l?.match && l.match.round === 1 && l.match.phase !== 'over'; }, null, { timeout: 60000 });
}
// Adelanta la pelea y la define de un golpe del jugador de la izquierda.
const knock = (page: Page) => page.evaluate(() => {
  const l = (window as unknown as Dev).__lof, m = l.match; l.manual(); l.step(2.4, 4); m.hp[1] = 10;
  for (let i = 0; i < 400 && m.phase !== 'over'; i++) { m.clock = 50; m.hp[0] = 80; m.f[0].x = -0.4; m.f[1].x = 0.4; m.safe[1] = 0; l.hold('punch', true); l.step(1 / 60); l.hold('punch', false); l.step(0.25, 5); }
  l.step(17, 6); // (el K.O., el remate con el especial y los pedazos que caen)
});

test('Land of Fighters: el menú, la elección de los dos luchadores y la pelea contra la máquina', async ({ page }, info) => {
  test.setTimeout(180000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos`);
  const card = page.getByRole('link', { name: /Land of Fighters/ }); await expect(card).toBeVisible(); await expect(card.locator('.game-card-wip')).toHaveCount(0); await card.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Land of Fighters');
  // Las tres opciones, una abajo de la otra.
  const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  expect(await y('lof-mode-cpu')).toBeLessThan(await y('lof-mode-two')); expect(await y('lof-mode-two')).toBeLessThan(await y('lof-mode-cup'));
  await page.getByRole('button', { name: 'Controles' }).click(); await expect(page.getByRole('heading', { name: 'Controles' })).toBeVisible(); await page.getByRole('button', { name: 'Volver' }).click();
  await page.getByTestId('lof-mode-cpu').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elegí tu luchador');
  for (const [id, name] of Object.entries(NAMES)) await expect(page.getByTestId(`lof-card-${id}`)).toHaveAccessibleName(`Elegir ${name}`);
  // Con las flechas se marca y con ENTER se elige; el rival, a la derecha.
  await page.keyboard.press('ArrowRight'); await expect(page.getByTestId('lof-pick-1')).toHaveText('F11-800'); await page.keyboard.press('ArrowLeft'); await expect(page.getByTestId('lof-pick-1')).toHaveText('Red Destroyer');
  await page.keyboard.press('ArrowDown'); await expect(page.getByTestId('lof-pick-1')).toHaveText(/^(Cyborg Heart|El Duro)$/); await page.keyboard.press('ArrowLeft'); await expect(page.getByTestId('lof-pick-1')).toHaveText(/^(Black Ninja|Inferno)$/);
  await page.getByTestId('lof-card-duro').click(); await expect(page.getByTestId('lof-pick-1')).toHaveText('El Duro'); // (arriba: 9 por fila; 7 en el celular)
  await page.keyboard.press('Enter'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elegí al rival'); await expect(page.getByTestId('lof-card-duro')).toBeDisabled();
  await page.getByTestId('lof-card-dracula').click(); await expect(page.getByTestId('lof-pick-2')).toHaveText('Drácula'); await expect(page.locator('.lof-big canvas[data-ready]').last()).toBeAttached({ timeout: 60000 });
  await page.getByTestId('lof-choose').click();
  await expect(page.getByTestId('lof-vs-1')).toHaveText('El Duro'); await expect(page.getByTestId('lof-vs-2')).toHaveText('Drácula');
  await expect(page.getByRole('button', { name: 'Hangar' })).toHaveCount(0); await page.getByRole('button', { name: 'Fácil' }).click();
  await page.getByTestId('lof-fight').click(); await fighting(page);
  await expect(page.getByRole('img', { name: 'El Duro contra Drácula en el octágono' })).toBeVisible(); await expect(page.getByTestId('lof-life-0')).toHaveText('100%'); await expect(page.getByTestId('lof-life-1')).toHaveText('100%'); await expect(page.getByTestId('lof-round')).toHaveText('ROUND 1');
  await expect.poll(async () => (await match(page)).phase, { timeout: 30000 }).toBe('fight'); await expect.poll(async () => (await match(page)).clock, { timeout: 30000 }).toBeLessThan(60);
  // Los botones del jugador.
  await expect.poll(async () => { await page.keyboard.press('z'); return (await match(page)).punch; }, { timeout: 30000 }).toBeGreaterThan(0);
  await expect.poll(async () => { await page.keyboard.press('x'); return (await match(page)).kick; }, { timeout: 30000 }).toBeGreaterThan(0);
  await expect.poll(async () => { await page.keyboard.down('Space'); await page.waitForTimeout(150); return (await match(page)).guard; }, { timeout: 30000 }).toBe(true); await page.keyboard.up('Space'); await expect.poll(async () => (await match(page)).guard, { timeout: 30000 }).toBe(false);
  if (info.project.name === 'mobile') { const was = (await match(page)).punch; await expect.poll(async () => { await page.getByRole('button', { name: 'Piña' }).tap(); return (await match(page)).punch; }, { timeout: 30000 }).toBeGreaterThan(was); await expect(page.getByRole('button', { name: 'Bloquear' })).toBeVisible(); }
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible(); const t = (await match(page)).clock; await page.waitForTimeout(500); expect((await match(page)).clock).toBe(t);
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeHidden();
  await knock(page);
  await expect(page.getByTestId('lof-result-title')).toHaveText('¡Ganaste!'); await expect(page.getByTestId('lof-result-line')).toContainText('El Duro noqueó a Drácula');
  await page.getByTestId('lof-rematch').click(); await fighting(page); await expect(page.getByTestId('lof-life-1')).toHaveText('100%');
  await page.getByRole('button', { name: 'Salir al menú' }).click(); await expect(page.getByTestId('lof-mode-cpu')).toBeVisible();
  await page.getByRole('link', { name: '‹ Juegos' }).click(); await expect(page.locator('.games-list')).toBeVisible(); expect(errors).toEqual([]);
});

test('Land of Fighters: de a dos, cada uno con sus teclas', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(`${BASE}#/juegos/fighters`); await page.getByTestId('lof-mode-two').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jugador 1: elegí tu luchador'); await page.getByTestId('lof-card-tony').click(); await page.getByTestId('lof-choose').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jugador 2: elegí tu luchador'); await page.getByTestId('lof-card-spider').click(); await page.getByTestId('lof-choose').click();
  await expect(page.getByRole('group', { name: 'Dificultad' })).toHaveCount(0); await page.getByTestId('lof-fight').click(); await fighting(page);
  await expect.poll(async () => (await match(page)).phase, { timeout: 30000 }).toBe('fight');
  await expect.poll(async () => { await page.keyboard.press('f'); return (await match(page)).punch; }, { timeout: 30000 }).toBeGreaterThan(0); expect((await match(page)).foe.punch).toBe(0);
  await expect.poll(async () => { await page.keyboard.press('Enter'); return (await match(page)).foe.punch; }, { timeout: 30000 }).toBeGreaterThan(0);
  await expect.poll(async () => { await page.keyboard.press('l'); return (await match(page)).foe.kick; }, { timeout: 30000 }).toBeGreaterThan(0); expect((await match(page)).kick).toBe(0);
  await knock(page); await expect(page.getByTestId('lof-result-title')).toHaveText('¡Ganó Tony!');
});

test('Land of Fighters: el Mundial de 16 con dos personas', async ({ page }) => {
  test.setTimeout(150000);
  await page.goto(`${BASE}#/juegos/fighters`); await page.getByTestId('lof-mode-cup').click();
  for (const id of ['champ', 'mutante']) { await page.getByTestId(`lof-card-${id}`).click(); await page.getByTestId('lof-toggle-player').click(); }
  await expect(page.getByTestId('lof-cup-players').getByRole('listitem')).toHaveCount(2); await expect(page.getByTestId('lof-player-2')).toHaveText('J2');
  await page.getByTestId('lof-start-cup').click(); await expect(page.getByTestId('lof-bracket')).toBeVisible(); await expect(page.locator('[data-testid^="lof-slot-0-"]')).toHaveCount(16); await expect(page.getByTestId('lof-cup-line')).toContainText('Octavos de final');
  for (let i = 0; i < 2; i++) { await page.getByTestId('lof-cup-go').click(); await fighting(page); await knock(page); await expect(page.getByTestId('lof-result-title')).toContainText('¡Ganó'); await page.getByTestId('lof-see-cup').click(); await expect(page.getByTestId('lof-bracket')).toBeVisible(); }
  await expect(page.getByTestId('lof-cup-line')).toContainText('Cuartos de final');
});

type Train = { __lof: { training: { f: { x: number; move: string | null; charge: number }; phase: string; phaseT: number; round: number; clock: number; score: number; crates: unknown[]; shots: unknown[] }; manual: () => void; step: (s: number, every?: number) => void; hold: (a: string, on: boolean) => void } };
const trainingOn = (page: Page) => page.waitForFunction(() => { const t = (window as unknown as Partial<Train>).__lof?.training; return !!t && t.round === 1 && t.phase === 'intro'; }, null, { timeout: 60000 });

test('Land of Fighters: el Entrenamiento, con un solo luchador, cajas que explotan y tres rounds', async ({ page }) => {
  test.setTimeout(150000); const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos/fighters`); await expect(page.getByTestId('lof-mode-test')).toHaveText(/Entrenamiento/); await page.getByTestId('lof-mode-test').click();
  await trainingOn(page); await expect(page.getByTestId('lof-select')).toHaveCount(0); await page.getByTestId('lof-test-me').selectOption('karate');
  await expect(page.getByRole('img', { name: 'Entrenamiento de Karate Man en el octágono' })).toBeVisible(); await expect(page.getByTestId('lof-score')).toHaveText('0');
  await expect(page.getByTestId('lof-banner')).toHaveText('3', { timeout: 20000 }); await expect(page.getByTestId('lof-banner')).toHaveText('FIGHT!', { timeout: 20000 });
  await page.waitForFunction(() => (window as unknown as Train).__lof.training.phase === 'fight', null, { timeout: 20000 });
  const menu = page.getByTestId('lof-test'), music = menu.getByRole('button', { name: 'Música' }); await expect(music).toHaveAttribute('aria-pressed', 'true'); await music.click(); await expect(music).toHaveAttribute('aria-pressed', 'false');
  const rain = menu.getByRole('button', { name: 'Caída de cajas' }); await rain.click(); await expect(rain).toHaveAttribute('aria-pressed', 'false'); await rain.click();
  const limit = menu.getByRole('button', { name: 'Límite de tiempo' }); await limit.click(); await expect(page.getByTestId('lof-clock')).toHaveText('∞'); await limit.click(); await expect(page.getByTestId('lof-clock')).not.toHaveText('∞');
  const foe = () => page.evaluate(() => (window as unknown as { __lof: { training: { foe: { id: string } | null } } }).__lof.training.foe?.id ?? null); await page.getByTestId('lof-test-foe').selectOption('champ'); await expect.poll(foe, { timeout: 30000 }).toBe('champ'); await page.getByTestId('lof-test-foe').selectOption(''); await expect.poll(foe).toBeNull();
  for (const name of ['Público', 'Cámara lenta', 'Noquearme', 'Levantar']) await expect(menu.getByRole('button', { name })).toBeVisible(); await menu.getByRole('button', { name: 'Noquearme' }).click();
  await page.waitForFunction(() => (window as unknown as { __lof: { training: { f: { hurt: string | null } } } }).__lof.training.f.hurt === 'ko'); await menu.getByRole('button', { name: 'Levantar' }).click();
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible(); await page.keyboard.press('p');
  await expect(async () => { await page.keyboard.down('ArrowRight'); await page.waitForTimeout(200); await page.keyboard.up('ArrowRight'); await page.keyboard.press('z'); await page.waitForTimeout(400); expect(Number(await page.getByTestId('lof-score').textContent())).toBeGreaterThan(0); }).toPass({ timeout: 40000 }); // (camina y rompe)
  await page.evaluate(() => (window as unknown as Train).__lof.manual());
  const snapshot = () => page.evaluate(() => {
    const t = (window as unknown as Train).__lof.training;
    return [t.round, t.clock, t.score, t.crates.length, t.f.x, t.f.charge];
  });
  for (const [i, id] of ['tony', 'red', 'mantis'].entries()) {
    const before = await snapshot();
    expect(before[0]).toBe(i + 1);
    await page.getByTestId('lof-test-me').selectOption(id);
    await expect(page.getByRole('img', { name: 'Entrenamiento de ' + NAMES[id as keyof typeof NAMES] + ' en el octágono' })).toBeVisible();
    expect(await snapshot()).toEqual(before);
    await page.evaluate(() => { const l = (window as unknown as Train).__lof; l.training.clock = 0.05; l.step(l.training.round < 3 ? 9 : 3.5); });
  }
  const total = (await snapshot())[2];
  await expect(page.getByTestId('lof-final')).toHaveText(String(total)); await page.getByTestId('lof-train-again').click(); await trainingOn(page); await expect(page.getByTestId('lof-score')).toHaveText('0'); await expect(page.getByText(`Récord ${total}`)).toHaveCount(0); // (se usó sin límite de tiempo: no vale para el récord)
  await page.getByTestId('lof-test-me').selectOption('tony'); await expect(page.getByRole('img', { name: 'Entrenamiento de Tony en el octágono' })).toBeVisible(); await trainingOn(page);
  await page.getByRole('button', { name: 'Salir al menú' }).click(); await expect(page.getByTestId('lof-mode-cpu')).toBeVisible(); expect(errors).toEqual([]);
});

test('Land of Fighters: el ataque especial con la tecla C y su recarga', async ({ page }) => {
  test.setTimeout(480000); const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos/fighters`);
  for (const id of Object.keys(NAMES)) { // los 40, en el entrenamiento
    await page.getByTestId('lof-mode-test').click(); await trainingOn(page); await page.getByTestId('lof-test-me').selectOption(id); await expect(page.getByRole('img', { name: `Entrenamiento de ${NAMES[id as keyof typeof NAMES]} en el octágono` })).toBeVisible();
    const used = await page.evaluate(() => { const l = (window as unknown as Train).__lof, t = l.training; l.manual(); t.phaseT = 4.79; l.step(1.5, 6); l.hold('power', true); l.step(0.1); l.hold('power', false); const move = t.f.move; l.step(4.5, 4); return { move, left: t.shots.length }; });
    expect(used.move, id).not.toBeNull(); expect(used.left, id).toBe(0); await page.getByRole('button', { name: 'Salir al menú' }).click();
  }
  await page.getByTestId('lof-mode-cpu').click(); await page.getByTestId('lof-card-tony').click(); await page.getByTestId('lof-choose').click(); await page.getByTestId('lof-card-karate').click(); await page.getByTestId('lof-choose').click(); await page.getByTestId('lof-fight').click(); await fighting(page);
  const bar = page.getByRole('meter', { name: 'Ataque especial de Tony' }); await expect(bar).toHaveAttribute('aria-valuenow', '100');
  await expect.poll(async () => (await match(page)).phase, { timeout: 30000 }).toBe('fight');
  await expect(async () => { await page.keyboard.press('c'); expect(Number(await bar.getAttribute('aria-valuenow'))).toBeLessThan(100); }).toPass({ timeout: 20000 });
  expect(errors).toEqual([]);
});
