import type { APIRoute } from 'astro';
import { ruta } from '../lib/data';
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(ruta('/sitemap.xml'), site).href}\n`);
