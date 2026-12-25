import { expect, test } from '@playwright/test';

const HOME = '/MiniJuegos/#/', CLOCK = '/MiniJuegos/#/reloj';

test('Reloj: se abre tocando el reloj, ocupa toda la pantalla, muestra día, fecha y hora, y vuelve', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 25, 8, 6, 58));
  await page.goto(HOME);
  await page.getByRole('link', { name: 'Abrir el reloj' }).click();
  await expect(page).toHaveURL(/#\/reloj$/);
  const ck = page.locator('.ck');
  expect(await ck.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  await expect(ck.getByRole('heading', { level: 1 })).toHaveText('VIERNES 25/12/2026');
  await expect(ck.locator('.ck-hour')).toHaveText('08:06');
  // Nada se sale de la pantalla.
  const { width, height } = page.viewportSize()!;
  for (const part of ['.ck-date', '.ck-lcd', '.ck-hour', '.ck-side', '.ck-tools']) {
    const b = (await page.locator(part).boundingBox())!;
    expect(b.x, part).toBeGreaterThanOrEqual(0); expect(b.x + b.width, part).toBeLessThanOrEqual(width); expect(b.y + b.height, part).toBeLessThanOrEqual(height);
  }
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(ck).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Abrir el reloj' })).toBeVisible();
});

test('Reloj: la alarma suena en otra sección, se pospone y se apaga', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 25, 7, 29, 50));
  await page.goto(CLOCK);
  await page.getByLabel('Hora de la alarma').fill('07:30');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await expect(page.getByRole('switch', { name: 'Alarma de las 07:30' })).toHaveAttribute('aria-checked', 'true');
  await page.goto(HOME);
  const ring = page.getByRole('alertdialog');
  await expect(ring).toHaveCount(0);
  await page.clock.setFixedTime(new Date(2026, 11, 25, 7, 30, 1));
  await expect(ring).toContainText('07:30');
  await ring.getByRole('button', { name: 'Posponer 5 minutos' }).click();
  await expect(ring).toHaveCount(0);
  await page.clock.setFixedTime(new Date(2026, 11, 25, 7, 35, 2));
  await expect(ring).toBeVisible();
  await ring.getByRole('button', { name: 'Apagar' }).click();
  await expect(ring).toHaveCount(0);
});

test('Reloj: el temporizador avisa al terminar y el cronómetro cuenta y marca vueltas', async ({ page }) => {
  await page.goto(CLOCK);
  const open = async (name: string) => { const tab = page.locator('.ck-tabs').getByRole('button', { name }); if (await tab.isVisible()) await tab.click(); return page.getByRole('region', { name }); };
  const timer = await open('Temporizador');
  await timer.getByLabel('Minutos', { exact: true }).fill('0');
  await timer.getByLabel('Segundos').fill('2');
  await timer.getByRole('button', { name: 'Iniciar', exact: true }).click();
  const ring = page.getByRole('alertdialog');
  await expect(ring).toContainText('Terminó el temporizador', { timeout: 10000 });
  await ring.getByRole('button', { name: 'Apagar' }).click();
  const watch = await open('Cronómetro');
  await watch.getByRole('button', { name: 'Iniciar', exact: true }).click();
  await watch.getByRole('button', { name: 'Vuelta' }).click();
  await expect(watch.getByText('Vuelta 1')).toBeVisible();
  await watch.getByRole('button', { name: 'Pausar' }).click();
  await watch.getByRole('button', { name: 'Reiniciar' }).click();
  await expect(watch.getByRole('timer')).toHaveText('00:00.00');
});

test('Reloj: la alarma hace sonar el archivo en bucle y se corta al apagarla', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    Object.assign(window, { log });
    HTMLMediaElement.prototype.play = function () { log.push(`play ${this.loop} ${this.src}`); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () { log.push('pause'); };
  });
  const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log);
  await page.goto(CLOCK);
  await page.evaluate(() => localStorage.setItem('escritorio-personal:reloj', JSON.stringify({ ring: { kind: 'alarma', label: '07:30', at: Date.now() } })));
  await page.reload();
  await expect.poll(async () => (await log()).at(-1)).toMatch(/^play true .*alarma.*mp3/);
  await page.getByRole('button', { name: 'Apagar' }).click();
  await expect.poll(async () => (await log()).at(-1)).toBe('pause');
});
