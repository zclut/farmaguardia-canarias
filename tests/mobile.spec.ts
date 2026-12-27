import { test, expect } from '@playwright/test';
test.use({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
test.beforeEach(async ({ page }) => { await page.route('**/www.ign.es/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' })); await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z')); });
test('móvil: el mapa se ve de primeras y la farmacia elegida sale debajo', async ({ page }) => {
  await page.goto('/'); await page.locator('.pin').first().waitFor(); await expect(page.locator('#mapa')).toBeInViewport({ ratio: 0.8 });
  await page.goto('/gran-canaria/'); await page.locator('.pin').first().waitFor(); await expect(page.locator('#mapa')).toBeInViewport({ ratio: 1 });
  const total = await page.locator('#lista .tarjeta').count(); await page.locator('.pin').nth(3).dispatchEvent('click');
  await expect(page.locator('#lista .tarjeta').first()).toHaveClass(/elegida/); await expect(page.locator('.elegida .acciones')).toBeInViewport({ ratio: 1 }); await expect(page.locator('#lista .tarjeta')).toHaveCount(total);
  await page.locator('#lista .tarjeta').nth(5).locator('.estado').click(); await expect(page.locator('#mapa')).toBeInViewport({ ratio: 0.95 }); await expect(page.locator('.pin.sel')).toHaveCount(1);
});
test('se ve qué está abierto y cuándo hay que llamar', async ({ page }) => {
  await page.goto('/gran-canaria/'); await page.locator('#dias').waitFor();
  const n = async (s: string) => page.locator(`#lista ${s}`).count(), abiertas = await n('.estado:not(.loc)'), llamando = await n('.estado.loc');
  expect(llamando).toBeGreaterThan(0); await expect(page.locator('#resumen')).toHaveText(`${abiertas} abiertas${llamando} solo llamando`);
  await page.click('[data-dia="0"]'); await expect(page.locator('#resumen')).toBeHidden(); await expect(page.locator('#lista .horas').first()).toContainText(/\d+:00 a \d+:00.*(Abierta|Solo llamando)/);
  await page.clock.setFixedTime(new Date('2026-12-28T07:00:00Z')); await page.reload(); await page.locator('#dias').waitFor(); await page.click('[data-dia="0"]'); await expect(page.locator('#lista .estado').first()).toHaveText('Empieza a las 9:00');
});
test('la última actualización está arriba y cambia con la isla', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('.cabecera #actualizado')).toBeInViewport();
  const d = await (await page.request.get('/data/lanzarote.json')).json(); await page.selectOption('#isla', 'Lanzarote');
  await expect(page.locator('#actualizado')).toHaveAttribute('datetime', new Date(d.obtenidoEn).toISOString());
  for (const [ms, texto] of [[40e3, 'hace 40 segundos'], [5 * 6e4, 'hace 5 minutos'], [3.9 * 36e5, 'hace 3 horas'], [3 * 864e5, 'hace 3 días']] as const) {
    await page.clock.setFixedTime(d.obtenidoEn + ms); await page.reload(); await page.selectOption('#isla', 'Lanzarote'); await expect(page.locator('#actualizado')).toHaveText(texto);
  }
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
    await page.goto('/'); await expect(page.locator('#instalar')).toContainText('pulsa Compartir'); await expect(page.locator('#instalar-si')).toBeHidden(); 
    await page.tap('#instalar-no'); await expect(page.locator('#instalar')).toBeHidden();
  });
});
for (const instalada of [true, false]) test(`pellizcar la página ${instalada ? 'no la amplía en la app instalada, el mapa sí' : 'la amplía en el navegador'}`, async ({ page }) => {
  if (instalada) await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.goto('/gran-canaria/'); const pin = page.locator('.pin').first(); await pin.waitFor();
  const cdp = await page.context().newCDPSession(page), escala = () => page.evaluate(() => visualViewport!.scale);
  const pellizcar = (x: number, y: number) => cdp.send('Input.synthesizePinchGesture', { x, y, scaleFactor: 2, gestureSourceType: 'touch' });
  if (instalada) {
    const m = (await page.locator('#mapa').boundingBox())!, antes = await pin.getAttribute('style');
    await pellizcar(m.x + m.width / 2, m.y + m.height / 2); await expect.poll(() => pin.getAttribute('style')).not.toBe(antes); expect(await escala()).toBe(1);
  }
  await pellizcar(195, 120);
  if (instalada) expect(await escala()).toBe(1); else expect(await escala()).toBeGreaterThan(1.3);
});
test('la lista solo se filtra por el mapa si se pide, y se puede volver', async ({ page }) => {
  await page.goto('/tenerife/'); await page.locator('.pin').first().waitFor(); const lista = page.locator('#lista .tarjeta'), aqui = page.locator('#buscar-aqui'), total = await lista.count();
  await expect(aqui).toBeHidden(); await page.setViewportSize({ width: 390, height: 740 }); await page.waitForTimeout(400); await expect(aqui).toBeHidden(); // girar o encoger la pantalla no cuenta
  await page.click('.leaflet-control-zoom-in'); await expect(aqui).toBeVisible(); await page.waitForTimeout(400); await page.click('.leaflet-control-zoom-in'); await page.waitForTimeout(400); expect(await lista.count()).toBe(total);
  const caja = (await page.locator('#mapa').boundingBox())!, centros = await page.locator('.pin').evaluateAll((p) => p.map((x) => { const r = x.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  const visibles = centros.filter(([x, y]) => x! > caja.x && x! < caja.x + caja.width && y! > caja.y && y! < caja.y + caja.height).length;
  await aqui.click(); await expect(aqui).toBeHidden(); await expect(lista).toHaveCount(visibles); expect(visibles).toBeLessThan(total);
  await expect(page.locator('#filtro-mapa')).toContainText(`${visibles} de ${total} en esta zona`);
  await page.click('[data-todas]'); await expect(lista).toHaveCount(total); await expect(page.locator('#filtro-mapa')).toBeEmpty(); await expect(aqui).toBeHidden();
  await page.locator('.pin').first().dispatchEvent('click'); await lista.first().locator('.estado').click(); await expect(aqui).toBeHidden(); // centrar una farmacia no es mover el mapa
});
test('buscar en una zona sin farmacias no parece que falten datos', async ({ page }) => {
  await page.goto('/gran-canaria/'); await page.locator('.pin').first().waitFor(); const c = (await page.locator('#mapa').boundingBox())!;
  for (let i = 0; i < 2; i++) { await page.mouse.move(c.x + 30, c.y + 150); await page.mouse.down(); await page.mouse.move(c.x + 330, c.y + 150, { steps: 5 }); await page.waitForTimeout(150); await page.mouse.up(); }
  await page.click('#buscar-aqui'); await expect(page.locator('#lista .vacio')).toContainText('Ninguna farmacia de guardia situada en esta zona'); await page.click('[data-dia="1"]'); await expect(page.locator('#filtro-mapa')).toBeEmpty(); await expect(page.locator('#lista .tarjeta').first()).toBeVisible();
});
test('si ninguna tiene posición, el mapa y la tarjeta lo dicen', async ({ page }) => {
  const d = await (await page.request.get('/data/tenerife.json')).json(); // se quitan las posiciones para no depender de los datos del día
  const suyas = d.farmacias.filter((f: { zona: string }) => f.zona === 'Arico y Fasnia'), t = d.turnos.findLast((x: { f: string }) => suyas.some((f: { id: string; lat?: number }) => f.id === x.f && f.lat));
  for (const f of suyas) { delete f.lat; delete f.lon; }
  await page.clock.setFixedTime(t.i + 36e5); await page.route('**/data/tenerife.json', (r) => r.fulfill({ json: d }));
  await page.goto('/tenerife/arico-y-fasnia/'); await page.locator('#dias').waitFor(); await expect(page.locator('#lista .tarjeta')).toHaveCount(1);
  await expect(page.locator('#mapa-vacio')).toBeVisible(); await expect(page.locator('.sin-pos')).toContainText('No sale en el mapa');
  await page.unroute('**/data/tenerife.json'); await page.reload(); await page.locator('.pin').waitFor(); await expect(page.locator('#mapa-vacio')).toBeHidden(); await expect(page.locator('.sin-pos')).toHaveCount(0);
});
