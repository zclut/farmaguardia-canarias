import { test, expect } from '@playwright/test';
test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
test.beforeEach(async ({ page }) => { await page.route('**/www.ign.es/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z')); });
test('móvil: el mapa se abre con un botón, sin buscarlo', async ({ page }) => {
  await page.goto('/gran-canaria/'); await expect(page.locator('#vista')).toBeInViewport(); await expect(page.locator('#mapa')).toBeHidden();
  await page.tap('#vista'); await expect(page.locator('#mapa')).toBeInViewport({ ratio: 0.95 }); await expect(page.locator('#lista .tarjeta:visible')).toHaveCount(0);
  const pin = page.locator('.pin').first(); await pin.waitFor(); await pin.dispatchEvent('click');
  await expect(page.locator('#lista .tarjeta:visible')).toHaveCount(1); await expect(page.locator('#lista .tarjeta:visible .acciones')).toBeInViewport({ ratio: 1 });
  await page.tap('#vista'); await expect(page.locator('#mapa')).toBeHidden(); expect(await page.locator('#lista .tarjeta:visible').count()).toBeGreaterThan(3);
});
test('la última actualización está arriba y cambia con la isla', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('.cabecera #actualizado')).toBeInViewport();
  const d = await (await page.request.get('/data/lanzarote.json')).json(); await page.selectOption('#isla', 'Lanzarote');
  const hora = new Intl.DateTimeFormat('es', { timeZone: 'Atlantic/Canary', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(d.obtenidoEn);
  await expect(page.locator('#actualizado')).toContainText(hora.replace(/^0/, ''));
});
test('aviso de instalación en Android: instala, se cierra y no insiste', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('#instalar')).toBeHidden();
  const lanzar = () => page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); Object.assign(e, { prompt: async () => { (window as unknown as { hecho: boolean }).hecho = true; } }); dispatchEvent(e); });
  await lanzar(); await expect(page.locator('#instalar')).toBeInViewport(); await page.tap('#instalar-si');
  expect(await page.evaluate(() => (window as unknown as { hecho: boolean }).hecho)).toBe(true); await expect(page.locator('#instalar')).toBeHidden();
  await page.reload(); await lanzar(); await expect(page.locator('#instalar')).toBeHidden();
});
test.describe('iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  test('explica cómo añadirla', async ({ page }) => {
    await page.goto('/'); await expect(page.locator('#instalar')).toContainText('pulsa Compartir'); await expect(page.locator('#instalar-si')).toBeHidden(); await expect(page.locator('#vista')).toBeInViewport();
    const a = (await page.locator('#instalar').boundingBox())!, v = (await page.locator('#vista').boundingBox())!; expect(v.y + v.height).toBeLessThanOrEqual(a.y);
    await page.tap('#instalar-no'); await expect(page.locator('#instalar')).toBeHidden();
  });
});
