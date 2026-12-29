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
  await expect(ck.getByRole('timer', { name: 'Son las 08:06' })).toBeVisible();
  // Nada se sale de la pantalla.
  const { width, height } = page.viewportSize()!;
  for (const part of ['.ck-date', '.ck-lcd', '.ck-hour', '.ck-side', '.ck-tools']) {
    const b = (await page.locator(part).boundingBox())!;
    expect(b.x, part).toBeGreaterThanOrEqual(0); expect(b.x + b.width, part).toBeLessThanOrEqual(width); expect(b.y + b.height, part).toBeLessThanOrEqual(height);
  }
  // La hora, los segundos y el formato entran con aire en el recuadro, también maximizado y con cualquier proporción.
  for (const [w, h] of [[width, height], [1920, 1080], [1920, 950], [1536, 864], [1366, 768], [1366, 650], [1280, 1024], [2560, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    // (todo se mide en el mismo instante: en las tablets la página cambia de escala un momento después de girar)
    await expect.poll(() => page.evaluate(() => {
      const box = document.querySelector('.ck-lcd')!.getBoundingClientRect();
      return Math.min(...['.ck-hour', '.ck-side .ck-digits'].map(part => { const b = document.querySelector(part)!.getBoundingClientRect(); return Math.min(b.left - box.left, box.right - b.right) / box.width; }));
    }), { message: `${w}x${h}` }).toBeGreaterThan(.025);
  }
  // El segundero termina a la misma altura que los números grandes.
  const bottom = async (part: string) => { const b = (await page.locator(part).boundingBox())!; return b.y + b.height; };
  expect(Math.abs(await bottom('.ck-side .ck-digits') - await bottom('.ck-hour .ck-digits'))).toBeLessThan(1);
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(ck).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Abrir el reloj' })).toBeVisible();
});

test('Reloj: la alarma suena en otra sección, se pospone y se apaga', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 25, 7, 29, 50));
  await page.goto(CLOCK);
  // La hora va de 00:00 a 23:59, sin AM ni PM, y se escribe de corrido.
  const hour = page.getByLabel('Hora de la alarma', { exact: true }), minutes = page.getByLabel('Minutos de la alarma');
  const write = async (digits: string) => { await hour.click(); await page.keyboard.type(digits); };
  await write('2359'); await expect(hour).toHaveValue('23'); await expect(minutes).toHaveValue('59');
  await minutes.press('ArrowUp'); await expect(minutes).toHaveValue('00');
  await write('0005'); await expect(hour).toHaveValue('00'); await expect(minutes).toHaveValue('05');
  await write('2975'); await expect(hour).toHaveValue('23'); await expect(minutes).toHaveValue('59');
  await write('0730'); await expect(hour).toHaveValue('07'); await expect(minutes).toHaveValue('30');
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
  // Los botones entran enteros en su recuadro.
  const view = page.viewportSize()!;
  for (const [w, h] of [[1366, 650], [1280, 720], [1024, 700], [1850, 850], [1920, 950], [view.width, view.height]]) {
    await page.setViewportSize({ width: w, height: h });
    await open('Temporizador');
    await expect.poll(() => timer.evaluate(el => el.getBoundingClientRect().bottom - el.querySelector('.ck-actions')!.getBoundingClientRect().bottom), { message: `${w}x${h}` }).toBeGreaterThanOrEqual(8);
  }
  // Cualquier número: 90 minutos se acomodan en 1 hora y 30.
  const minutes = timer.getByLabel('Minutos', { exact: true });
  await minutes.click(); await page.keyboard.type('90'); await expect(minutes).toHaveValue('90');
  await minutes.blur();
  await expect(timer.getByLabel('Horas')).toHaveValue('01'); await expect(minutes).toHaveValue('30');
  await timer.getByLabel('Horas').fill('0');
  await minutes.fill('0');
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

test('Reloj: da la señal una sola vez en cada hora en punto, en cualquier sección', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    Object.assign(window, { log });
    HTMLMediaElement.prototype.play = function () { log.push(`${this.loop} ${this.src}`); return Promise.resolve(); };
  });
  const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log.filter(l => l.includes('hora')));
  await page.clock.setFixedTime(new Date(2026, 11, 26, 7, 59, 59));
  await page.goto(HOME);
  await expect(page.getByRole('link', { name: 'Abrir el reloj' })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await log()).toHaveLength(0);
  await page.clock.setFixedTime(new Date(2026, 11, 26, 8, 0, 0));
  await expect.poll(async () => (await log()).length).toBe(1);
  expect((await log())[0]).toMatch(/^false .*hora.*mp3/);
  await page.clock.setFixedTime(new Date(2026, 11, 26, 8, 0, 2));
  await page.waitForTimeout(800);
  expect(await log()).toHaveLength(1);
  await page.clock.setFixedTime(new Date(2026, 11, 26, 9, 0, 0));
  await expect.poll(async () => (await log()).length).toBe(2);
});
