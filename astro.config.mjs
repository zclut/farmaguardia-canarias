import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import pwa from './scripts/pwa.mjs';

// SITE_URL y BASE_PATH permiten desplegar en GitHub Pages (/repositorio) o en Vercel (/) sin tocar código.
const base = '/' + (process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '');
export default defineConfig({
  site: process.env.SITE_URL ?? 'http://localhost:4321',
  base,
  output: 'static',
  trailingSlash: 'always',
  i18n: { defaultLocale: 'es', locales: ['es'] }, // inglés y alemán se añadirán aquí
  integrations: [pwa()],
  vite: { plugins: [tailwindcss()] },
});
