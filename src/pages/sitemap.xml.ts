// Solo páginas indexables. lastmod es la fecha de los datos, no la de compilación.
import type { APIRoute } from 'astro';
import { COMPILADO, DATOS, ISLAS, conDatos, ruta } from '../lib/data';
export const GET: APIRoute = ({ site }) => {
  const mod = Object.keys(DATOS.obtenidoEn).length ? new Date(Math.max(...Object.values(DATOS.obtenidoEn))).toISOString() : null;
  const vivas = new Set(DATOS.turnos.filter((t) => t.e > COMPILADO).map((t) => t.f));
  const conMod = [...ISLAS.filter((i) => i.zonas.some(conDatos)).flatMap((i) => [`/${i.slug}/`, ...i.zonas.filter(conDatos).map((z) => `/${i.slug}/${z.slug}/`)]), ...DATOS.farmacias.filter((f) => vivas.has(f.id)).map((f) => `/farmacia/${f.id}/`)];
  const url = (p: string, m: string | null) => `<url><loc>${new URL(ruta(p), site).href}</loc>${m ? `<lastmod>${m}</lastmod>` : ''}</url>`;
  const lista = [url('/', mod), url('/fuentes/', null), ...conMod.map((p) => url(p, mod))];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lista.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
