import { test, expect } from '@playwright/test';
const T = (s: string) => new Date(s); // horas canarias: en invierno coinciden con UTC
test.beforeEach(async ({ page }) => { await page.route('**/www.ign.es/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); });

test('el turno cambia a las 9:00 canarias aunque el móvil esté en hora peninsular', async ({ page }) => {
  const primera = () => page.locator('#lista .tarjeta h3').first().textContent();
  await page.clock.setFixedTime(T('2026-12-28T08:59:00Z')); await page.goto('/tenerife/adeje-y-arona/');
  await expect(page.locator('#titulo-lista')).toHaveText('De guardia ahora'); await expect(page.locator('#lista .estado')).toHaveText('Abierta ahora'); await expect(page.locator('#lista .hasta').first()).toHaveText('Hasta las 9:00 · queda 1 min'); const antes = await primera();
  await page.clock.setFixedTime(T('2026-12-28T09:00:00Z')); await page.reload();
  await expect(page.locator('#lista .hasta').first()).toHaveText('Hasta mañana a las 9:00 · quedan 24 h'); expect(await primera()).not.toBe(antes);
});
test('localizada tras la medianoche: avisa de llamar', async ({ page }) => {
  await page.clock.setFixedTime(T('2026-12-28T23:59:00Z')); await page.goto('/tenerife/buenavista-los-silos/');
  await expect(page.locator('#lista .estado')).toHaveText('Abierta ahora'); await expect(page.locator('#lista .hasta').first()).toContainText('Hasta medianoche'); await expect(page.locator('#lista .hasta').nth(1)).toContainText('Después, solo llamando');
  await page.clock.setFixedTime(T('2026-12-29T00:00:00Z')); await page.reload();
  await expect(page.locator('#lista .estado')).toHaveText('Solo llamando'); await expect(page.locator('#lista .llama')).toContainText('llama antes de ir');
});
test('datos caducados: no enseña turnos falsos', async ({ page }) => {
  await page.clock.setFixedTime(T('2027-02-10T12:00:00Z')); await page.goto('/tenerife/adeje-y-arona/');
  await expect(page.locator('#lista .vacio')).toContainText('No tenemos turnos confirmados'); await expect(page.locator('#lista .tarjeta')).toHaveCount(0);
});
test('ubicación aceptada: elige isla y ordena por distancia', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 28.1, longitude: -15.43 });
  await page.clock.setFixedTime(T('2026-12-28T12:00:00Z')); await page.goto('/'); await page.click('#ubicar');
  await expect(page.locator('#isla')).toHaveValue('Gran Canaria'); await expect(page.locator('#mensaje')).toContainText('Estás en Gran Canaria');
  const d = (await page.locator('.km').allTextContents()).map((x) => parseFloat(x.replace(/[^\d,]/g, '').replace(',', '.')));
  expect(d.length).toBeGreaterThan(5); expect(d[0]!).toBeLessThan(5);
});
test('ubicación denegada: el selector sigue funcionando', async ({ page }) => {
  await page.addInitScript(() => { navigator.geolocation.getCurrentPosition = (_o, e) => e!({ code: 1 } as GeolocationPositionError); });
  await page.clock.setFixedTime(T('2026-12-28T12:00:00Z')); await page.goto('/'); await page.click('#ubicar');
  await expect(page.locator('#mensaje')).toContainText('No hemos podido usar tu ubicación');
  await page.selectOption('#isla', 'Lanzarote'); await expect(page.locator('#lista .tarjeta').first()).toBeVisible();
});
test('Cómo llegar: enlaces y última elección', async ({ page, context }) => {
  await context.route(/google|waze/, (r) => r.fulfill({ body: 'ok' }));
  await page.clock.setFixedTime(T('2026-12-28T12:00:00Z')); await page.goto('/lanzarote/arrecife/'); await page.locator('#dias').waitFor();
  await page.locator('[data-ir]').first().click();
  await expect(page.locator('[data-n="Google Maps"]')).toHaveAttribute('href', /destination=28\.\d+%2C-13\.\d+/); await expect(page.locator('[data-n="Waze"]')).toHaveAttribute('href', /ll=28\..*navigate=yes/);
  await page.click('[data-n="Waze"]'); await page.locator('[data-ir]').first().click(); await expect(page.locator('#ir-opciones a').first()).toContainText('Waze (última usada)');
});
test('el mapa amplía y se mueve', async ({ page }) => {
  await page.clock.install({ time: T('2026-12-28T12:00:00Z') }); await page.goto('/tenerife/');
  const pin = page.locator('.pin').first(); await pin.waitFor(); const a = await pin.getAttribute('style');
  const z = (await page.locator('.leaflet-control-zoom-in').boundingBox())!; expect(Math.min(z.width, z.height)).toBeGreaterThanOrEqual(44);
  await page.click('.leaflet-control-zoom-in'); await expect.poll(() => pin.getAttribute('style')).not.toBe(a);
  await page.waitForTimeout(500); const b = await page.locator('.leaflet-map-pane').getAttribute('style'), c = (await page.locator('#mapa').boundingBox())!;
  await page.mouse.move(c.x + 60, c.y + 200); await page.mouse.down(); await page.mouse.move(c.x + 200, c.y + 260, { steps: 6 }); await page.mouse.up();
  await expect.poll(() => page.locator('.leaflet-map-pane').getAttribute('style')).not.toBe(b);
});
test('sin JavaScript hay turnos con fecha', async ({ browser, baseURL }) => {
  const p = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage(); await p.goto('/tenerife/adeje-y-arona/');
  await expect(p.locator('#titulo-lista')).toContainText('Guardias del'); expect(await p.locator('.tarjeta').count()).toBeGreaterThan(0); expect(await p.locator('tr[data-fecha]').count()).toBe(31);
  await p.goto('/lanzarote/arrecife/'); await expect(p.locator('main')).toContainText('Hay guardia también por la noche'); // turno de 9:00 a 9:00
});
test('ninguna página se desborda a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const u of ['/', '/tenerife/', '/tenerife/la-matanza-la-victoria-santa-ursula-tacoronte-y-el-sauzal/', '/fuentes/', '/privacidad/']) { await page.goto(u); expect(await page.evaluate(() => document.documentElement.scrollWidth), u).toBeLessThanOrEqual(360); }
});

test('solo se pueden elegir días con turnos', async ({ page }) => {
  await page.clock.setFixedTime(T('2026-12-28T12:00:00Z')); await page.goto('/gran-canaria/'); await page.locator('#dias').waitFor();
  const f = page.locator('#fecha'), max = (await f.getAttribute('max'))!; expect(max).toMatch(/^202\d-\d\d-\d\d$/);
  await f.fill(max); await expect(page.locator('#titulo-lista')).toContainText('Guardias del'); await expect(page.locator('#lista .tarjeta').first()).toBeVisible();
  const fuera = new Date(Date.parse(max + 'T12:00Z') + 864e5).toISOString().slice(0, 10); await f.fill(fuera);
  await expect(page.locator('#aviso')).toContainText('Aún no hay turnos publicados'); await expect(f).toHaveValue(max);
  await page.clock.setFixedTime(T(`${max}T12:00:00Z`)); await page.reload(); await expect(page.locator('[data-dia="1"]')).toBeDisabled(); await expect(page.locator('[data-dia="0"]')).toBeEnabled();
});
