import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
// Playwright no corta la red del service worker: se apaga el servidor de verdad
const TIPO: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
function servidor(puerto = 0): Promise<Server> {
  const s = createServer(async (q, r) => { let f = decodeURI(q.url!.split('?')[0]!); if (f.endsWith('/')) f += 'index.html'; try { const d = await readFile('dist' + f); r.writeHead(200, { 'Content-Type': TIPO[f.split('.').pop()!] ?? 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
  return new Promise((ok) => s.listen(puerto, 'localhost', () => ok(s)));
}
test('sin conexión: turnos guardados con aviso y fecha', async ({ page }) => {
  let s = await servidor(); const puerto = (s.address() as AddressInfo).port, u = `http://localhost:${puerto}`;
  await page.goto(u + '/'); await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true); await expect(page.locator('#sin-red')).toBeHidden();
  s.closeAllConnections(); await new Promise((ok) => s.close(ok));
  await page.goto(u + '/gran-canaria/');
  await expect(page.locator('#sin-red')).toContainText('Sin conexión. Ves los turnos guardados, consultados el'); await expect(page.locator('#dias')).toBeVisible();
  await page.goto(u + '/tenerife/adeje-y-arona/'); await expect(page).toHaveURL(u + '/'); // página no guardada: portada
  await page.selectOption('#isla', 'La Palma'); await expect(page.locator('#sin-red')).toBeVisible(); await expect(page.locator('#isla')).toHaveValue('La Palma');
  s = await servidor(puerto); await page.evaluate(() => dispatchEvent(new Event('online')));
  await expect(page.locator('#sin-red')).toBeHidden(); await expect(page.locator('#isla')).toHaveValue('La Palma');
  s.closeAllConnections(); s.close();
});
test('se puede instalar', async ({ page, request }) => {
  await page.goto('/'); const m = await (await request.get((await page.locator('link[rel=manifest]').getAttribute('href'))!)).json();
  expect(m.display).toBe('standalone'); for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
});
