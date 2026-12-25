// Coordenadas: CartoCiudad (portal exacto en el municipio) contrastado con farmacias de OpenStreetMap.
import { readFile, writeFile } from 'node:fs/promises';
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VACIAS = new Set('calle avda avenida ctra carretera plaza paseo camino gral general del los las san santa edf edif edificio local nro num urb urbanizacion esq esquina junto frente'.split(' '));
const tokens = (s) => llano(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !VACIAS.has(t) && !/^\d/.test(t));
export const metros = (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * Math.cos(a[0] * Math.PI / 180));

export async function ubicar(farmacias, CACHE) {
  const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
  const osm = JSON.parse(await readFile('data/osm.json', 'utf8')).farmacias.map(([lat, lon, tel = '']) => ({ p: [lat, lon], tel }));
  const cola = farmacias.filter((f) => !(f.clave in cache));
  const una = async (f) => {
    const porTel = osm.filter((o) => o.tel && o.tel === f.tel);
    if (porTel.length === 1) return { p: porTel[0].p, confianza: 'alta', origen: 'osm-telefono' };
    const m = f.dir.replace(/\(.*?\)/g, ' ').match(/^(.*?)(?:,|\bn[º°o]\.?|\bnúm\.?|\s)\s*(?:n[º°]\s*)?(\d{1,4})\b/i);
    if (!m) return null;
    const via = m[1].replace(/^(C\/|c\/)\s*/, 'Calle ').replace(/^Avda?\.?\s*(de )?/i, 'Avenida ').replace(/^(Ctra|Carretera)\.?\s*(Gral|General)?\.?/i, 'Carretera General').trim(), T = tokens(via);
    if (!T.length) return null;
    const dichos = f.municipios.filter((x) => llano(f.dir).includes(llano(x).replace(/ (de|del) .*/, '')));
    const hallados = [];
    for (const mun of dichos.length ? dichos : f.municipios) {
      const r = await fetch(`https://www.cartociudad.es/geocoder/api/geocoder/candidatesJsonp?limit=10&q=${encodeURIComponent(`${via} ${m[2]}, ${mun}`)}`, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`CartoCiudad HTTP ${r.status}`);
      for (const c of JSON.parse((await r.text()).replace(/^callback\(|\)$/g, '')))
        if (c.type === 'portal' && c.lat && +c.portalNumber === +m[2] && llano(c.muni) === llano(mun)) {
          const A = tokens(c.address.split(',')[0]);
          if (T.filter((t) => A.includes(t)).length / T.length >= 0.7) hallados.push([c.lat, c.lng]);
        }
    }
    if (!hallados.length) return null;
    const cerca = hallados.map((h) => osm.map((o) => [metros(h, o.p), o.p]).sort((a, b) => a[0] - b[0])[0]).sort((a, b) => a[0] - b[0])[0];
    if (cerca[0] < 80) return { p: cerca[1], confianza: 'alta', origen: 'cartociudad+osm' };
    if (hallados.some((h) => metros(h, hallados[0]) > 250)) return null; // calles homónimas: ambiguo
    return { p: hallados[0], confianza: 'media', origen: 'cartociudad' };
  };
  let fallos = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let f; (f = cola.shift());) try { cache[f.clave] = await una(f); } catch (e) { fallos++; if (fallos < 4) console.error(`✗ ${f.dir}: ${e.message}`); }
  }));
  await writeFile(CACHE, JSON.stringify(cache, null, 1));
  if (fallos) console.error(`✗ ${fallos} direcciones sin consultar; se reintentarán la próxima vez`);
  return cache;
}
