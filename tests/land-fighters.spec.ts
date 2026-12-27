import { expect, test, type Page } from '@playwright/test';

const BASE = '/MiniJuegos/';
interface F { id: string; x: number; duck: boolean; guard: boolean; move: string | null; hurt: string | null; count: { punch: number; kick: number; jump: number } }
type Dev = { __lof: { match: { f: [F, F]; hp: [number, number]; phase: string; round: number; clock: number; golden: boolean; safe: [number, number] }; manual: () => void; step: (s: number) => void; hold: (a: string, on: boolean, side?: number) => void } };
const NAMES = { red: 'Red Destroyer', f11: 'F11-800', tony: 'Tony', champ: 'Champ', mantis: 'Mantis', karate: 'Karate Man', inferno: 'Inferno', duro: 'El Duro', ninja: 'Black Ninja', cyborg: 'Cyborg Heart', dracula: 'Drácula', verde: 'Green Ninja', shark: 'Evil Shark', mutante: 'Mutante X', ranger: 'Ranger', spider: 'Spider' };

const match = (page: Page) => page.evaluate(() => { const m = (window as unknown as Dev).__lof.match; return { x: m.f[0].x, duck: m.f[0].duck, guard: m.f[0].guard, move: m.f[0].move, ...m.f[0].count, foe: m.f[1].count, hp: m.hp, phase: m.phase, round: m.round, clock: m.clock, ids: m.f.map(f => f.id) }; });
// Espera a que empiece la pelea nueva.
async function fighting(page: Page) {
  await expect(page.getByTestId('lof-canvas')).toBeVisible(); await expect(page.getByRole('button', { name: 'Pausa' }).first()).toBeVisible({ timeout: 60000 });
  await page.waitForFunction(() => { const l = (window as unknown as Partial<Dev>).__lof; return !!l && l.match.round === 1 && l.match.phase !== 'over'; }, null, { timeout: 60000 });
}
// Adelanta la pelea y la define de un golpe del jugador de la izquierda.
const knock = (page: Page) => page.evaluate(() => {
  const l = (window as unknown as Dev).__lof, m = l.match; l.manual(); l.step(2.4); m.hp[1] = 10;
  for (let i = 0; i < 400 && m.phase !== 'over'; i++) { m.clock = 50; m.hp[0] = 80; m.f[0].x = -0.4; m.f[1].x = 0.4; m.safe[1] = 0; l.hold('punch', true); l.step(1 / 60); l.hold('punch', false); l.step(0.25); }
  l.step(6);
});

test('Land of Fighters: el menú, la elección de los dos luchadores y la pelea contra la máquina', async ({ page }, info) => {
  test.setTimeout(180000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos`);
  const card = page.getByRole('link', { name: /Land of Fighters/ }); await expect(card.locator('.game-card-wip')).toHaveText('En construcción'); await card.click();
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
  await page.keyboard.press('ArrowDown'); await expect(page.getByTestId('lof-pick-1')).toHaveText('Inferno');
  await page.keyboard.press('Enter'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Elegí al rival'); await expect(page.getByTestId('lof-card-inferno')).toBeDisabled();
  await page.getByTestId('lof-card-dracula').click(); await expect(page.getByTestId('lof-pick-2')).toHaveText('Drácula'); await expect(page.locator('.lof-big canvas[data-ready]').last()).toBeAttached({ timeout: 60000 });
  await page.getByTestId('lof-choose').click();
  await expect(page.getByTestId('lof-vs-1')).toHaveText('Inferno'); await expect(page.getByTestId('lof-vs-2')).toHaveText('Drácula');
  await page.getByRole('button', { name: 'Hangar' }).click(); await expect(page.getByRole('button', { name: 'Hangar' })).toHaveAttribute('aria-pressed', 'true'); await page.getByRole('button', { name: 'Fácil' }).click();
  await page.getByTestId('lof-fight').click(); await fighting(page);
  await expect(page.getByRole('img', { name: 'Inferno contra Drácula en el hangar' })).toBeVisible(); await expect(page.getByTestId('lof-life-0')).toHaveText('100%'); await expect(page.getByTestId('lof-life-1')).toHaveText('100%'); await expect(page.getByTestId('lof-round')).toHaveText('ROUND 1');
  await expect.poll(async () => (await match(page)).phase, { timeout: 30000 }).toBe('fight'); await expect.poll(async () => (await match(page)).clock, { timeout: 30000 }).toBeLessThan(60);
  // Los botones del jugador.
  await expect.poll(async () => { await page.keyboard.press('z'); return (await match(page)).punch; }, { timeout: 30000 }).toBeGreaterThan(0);
  await expect.poll(async () => { await page.keyboard.press('x'); return (await match(page)).kick; }, { timeout: 30000 }).toBeGreaterThan(0);
  await expect.poll(async () => { await page.keyboard.down('Space'); await page.waitForTimeout(150); return (await match(page)).guard; }, { timeout: 30000 }).toBe(true); await page.keyboard.up('Space'); await expect.poll(async () => (await match(page)).guard, { timeout: 30000 }).toBe(false);
  if (info.project.name === 'mobile') { const was = (await match(page)).punch; await expect.poll(async () => { await page.getByRole('button', { name: 'Piña' }).tap(); return (await match(page)).punch; }, { timeout: 30000 }).toBeGreaterThan(was); await expect(page.getByRole('button', { name: 'Bloquear' })).toBeVisible(); }
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible(); const t = (await match(page)).clock; await page.waitForTimeout(500); expect((await match(page)).clock).toBe(t);
  await page.keyboard.press('p'); await expect(page.getByRole('heading', { name: 'Pausa' })).toBeHidden();
  await knock(page);
  await expect(page.getByTestId('lof-result-title')).toHaveText('¡Ganaste!'); await expect(page.getByTestId('lof-result-line')).toContainText('Inferno noqueó a Drácula');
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

test('Land of Fighters: la sección Test, con el esqueleto y el noqueado', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto(`${BASE}#/juegos/fighters`); await page.getByTestId('lof-mode-test').click(); await expect(page.getByTestId('lof-test')).toBeVisible({ timeout: 60000 });
  const bones = page.getByRole('button', { name: 'Esqueleto' }); await expect(bones).toHaveAttribute('aria-pressed', 'false'); await bones.click(); await expect(bones).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('lof-test-me').selectOption('spider'); await expect.poll(async () => (await match(page)).ids[0], { timeout: 60000 }).toBe('spider'); await expect(bones).toHaveAttribute('aria-pressed', 'true'); // (el esqueleto sigue puesto)
  for (const name of ['Música', 'Público']) { const b = page.getByRole('button', { name }); await expect(b).toHaveAttribute('aria-pressed', 'true'); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'false'); }
  const hurt = () => page.evaluate(() => (window as unknown as Dev).__lof.match.f.map(f => f.hurt));
  await page.getByRole('button', { name: 'Noquear al rival' }).click(); await expect.poll(hurt).toEqual([null, 'ko']);
  await page.waitForTimeout(1500); expect((await match(page)).phase).toBe('fight'); expect((await match(page)).clock).toBeGreaterThan(59.9); // (no termina ni corre el reloj)
  await page.getByRole('button', { name: 'Levantar' }).click(); await expect.poll(hurt).toEqual([null, null]);
  await page.getByRole('button', { name: 'Salir al menú' }).click(); await expect(page.getByTestId('lof-mode-cpu')).toBeVisible();
});

test('Land of Fighters: el ataque especial con la tecla C y su recarga', async ({ page }) => {
  test.setTimeout(120000); const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BASE}#/juegos/fighters`); await page.getByTestId('lof-mode-test').click(); await expect(page.getByTestId('lof-test')).toBeVisible({ timeout: 60000 });
  for (const id of Object.keys(NAMES)) {
    if (id !== 'red') { await page.getByTestId('lof-test-me').selectOption(id); await expect.poll(async () => (await match(page)).ids[0], { timeout: 60000 }).toBe(id); }
    const used = await page.evaluate(() => { const l = (window as unknown as Dev).__lof, m = l.match as unknown as { f: { move: string | null; x: number }[]; shots: unknown[] }; l.manual(); m.f[0].x = -1; m.f[1].x = 1; l.hold('power', true); l.step(0.1); l.hold('power', false); const move = m.f[0].move; l.step(4.5); return { move, left: m.shots.length }; });
    expect(used.move).not.toBeNull(); expect(used.left).toBe(0);
  }
  await page.getByRole('button', { name: 'Salir al menú' }).click(); await page.getByTestId('lof-mode-cpu').click(); await page.getByTestId('lof-card-tony').click(); await page.getByTestId('lof-choose').click(); await page.getByTestId('lof-card-karate').click(); await page.getByTestId('lof-choose').click(); await page.getByTestId('lof-fight').click(); await fighting(page);
  const bar = page.getByRole('meter', { name: 'Ataque especial de Tony' }); await expect(bar).toHaveAttribute('aria-valuenow', '100');
  await expect.poll(async () => (await match(page)).phase, { timeout: 30000 }).toBe('fight');
  await expect(async () => { await page.keyboard.press('c'); expect(Number(await bar.getAttribute('aria-valuenow'))).toBeLessThan(100); }).toPass({ timeout: 20000 });
  expect(errors).toEqual([]);
});
