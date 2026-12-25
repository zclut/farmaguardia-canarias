import { ruta } from '../lib/data';
const icono = (n: string, t: string, purpose: string) => ({ src: ruta(`/${n}`), sizes: t, type: 'image/png', purpose });
export const GET = () => new Response(JSON.stringify({
  name: 'Farmacias de guardia en Canarias', short_name: 'Guardias', lang: 'es', description: 'La farmacia de guardia más cercana en las 8 islas y cómo llegar.',
  id: ruta('/'), start_url: ruta('/'), scope: ruta('/'), display: 'standalone', background_color: '#ffffff', theme_color: '#075fa6',
  icons: [icono('icon-192.png', '192x192', 'any'), icono('icon-512.png', '512x512', 'any'), icono('icon-maskable.png', '512x512', 'maskable')],
}), { headers: { 'Content-Type': 'application/manifest+json' } });
