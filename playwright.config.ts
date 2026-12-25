import { defineConfig, devices } from '@playwright/test';
// Usa el Chrome instalado y la web compilada en dist/. Si «pnpm start» está abierto, usa ese servidor.
const url = `http://localhost:${process.env.PUERTO ?? 4321}`;
export default defineConfig({
  testDir: 'tests', workers: 4, timeout: 20000,
  use: { ...devices['Pixel 7'], channel: 'chrome', baseURL: url, locale: 'es-ES', timezoneId: 'Europe/Madrid' },
  webServer: { command: `pnpm exec astro preview --port ${new URL(url).port}`, url: url + '/', reuseExistingServer: true },
});
