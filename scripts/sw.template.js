// Con conexión, siempre manda la red: un turno viejo puede ser peligroso. La copia guardada es solo el respaldo.
const BASE = "@@BASE@@", CACHE = `guardias:${BASE}:` + "@@VERSION@@", LISTA = "@@LISTA@@";
const url = (f) => `${BASE}/${f}`;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(LISTA.map((f) => new Request(url(f), { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith(`guardias:${BASE}:`) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));

async function redPrimero(req) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(req, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
    if (r.status >= 500) throw new Error(String(r.status));
    if (r.ok) await c.put(req, r.clone()).catch(() => {});
    return r;
  } catch (e) {
    const g = await c.match(req, { ignoreSearch: true });
    if (g) { const h = new Headers(g.headers); h.set('x-guardado', '1'); return new Response(g.body, { status: g.status, headers: h }); }
    if (req.mode === 'navigate') return Response.redirect(url(''), 302);
    throw e;
  }
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(`${BASE}/`)) return; // el mapa no se guarda
  if (u.pathname.startsWith(url('_astro/'))) e.respondWith(caches.match(e.request).then((g) => g ?? fetch(e.request)));
  else if (e.request.mode === 'navigate' || u.pathname.startsWith(url('data/'))) e.respondWith(redPrimero(e.request));
});
