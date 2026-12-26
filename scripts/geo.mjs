// Coordenadas: titular o teléfono en OpenStreetMap; si no, CartoCiudad (portal exacto en el municipio) contrastado con OpenStreetMap.
import { readFile, writeFile } from 'node:fs/promises';
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VACIAS = new Set('calle avda avenida ctra carretera plaza paseo camino gral general del los las san santa edf edif edificio local nro num urb urbanizacion esq esquina junto frente'.split(' '));
const tokens = (s) => llano(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !VACIAS.has(t) && !/^\d/.test(t));
const metros = (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 111000 * Math.cos(a[0] * Math.PI / 180));

const TITULOS = new Set('farmacia framacia lcdo lcda lcdos lcdas ldo lda licenciado licenciada licendiado licda licdo doctor doctora dra don dona del los las'.split(' '));
const nombres = (s) => llano(s).split(/[^a-z]+/).filter((t) => t.length > 2 && !TITULOS.has(t));
/** ¿Es el mismo titular? Todo el nombre de OSM (2 palabras o más), o dos apellidos seguidos y además el nombre de pila: hay hermanos con farmacia. */
export function mismoTitular(oficial, osm) {
  const A = nombres(oficial), B = nombres(osm), comunes = new Set(B.filter((t) => A.includes(t))).size;
  if (comunes < 2) return false;
  return B.every((t) => A.includes(t)) || (comunes >= 3 && B.some((t, i) => i + 1 < B.length && A.some((a, j) => a === t && A[j + 1] === B[i + 1])));
}
const CAJAS = { 'El Hierro': [27.6, 27.87, -18.2, -17.85], 'La Palma': [28.43, 28.88, -18.03, -17.7], 'La Gomera': [28, 28.23, -17.36, -17.08], Tenerife: [27.98, 28.6, -16.95, -16.1] };
const enIsla = ([lat, lon], isla) => { const c = CAJAS[isla]; return !!c && lat >= c[0] && lat <= c[1] && lon >= c[2] && lon <= c[3]; };
/** Parejas farmacia-OSM del mismo titular en la misma isla, solo si no hay otra candidata por ninguno de los dos lados. */
export function porTitular(farmacias, osm) {
  const id = (f) => `${f.isla}|${f.n}`, P = [];
  for (const f of new Map(farmacias.map((f) => [id(f), f])).values()) for (const o of osm) if (enIsla(o.p, f.isla) && o.nombres.some((n) => mismoTitular(f.n, n))) P.push([id(f), o]);
  const unicas = new Map(P.filter(([f, o]) => P.filter((x) => x[0] === f).length === 1 && P.filter((x) => x[1] === o).length === 1));
  // Un titular con dos direcciones distintas puede tener la farmacia trasladada: no se sabe cuál es
  const dirs = new Map(); for (const f of farmacias) dirs.set(id(f), (dirs.get(id(f)) ?? new Set()).add(tokens(f.dir).slice(0, 2).join(' ')));
  return new Map(farmacias.filter((f) => unicas.has(id(f)) && dirs.get(id(f)).size === 1).map((f) => [f.clave, unicas.get(id(f)).p]));
}

export async function ubicar(farmacias, CACHE) {
  const cache = JSON.parse(await readFile(CACHE, 'utf8').catch(() => '{}'));
  const osm = JSON.parse(await readFile('data/osm.json', 'utf8')).farmacias.map(([lat, lon, tel = '', ...nombres]) => ({ p: [lat, lon], tel, nombres }));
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
  // Se recalcula siempre, sin red: el titular pesa más que un portal sin contrastar
  for (const [clave, p] of porTitular(farmacias, osm)) if (cache[clave]?.confianza !== 'alta') cache[clave] = { p, confianza: 'alta', origen: 'osm-titular' };
  await writeFile(CACHE, JSON.stringify(cache, null, 1));
  if (fallos) console.error(`✗ ${fallos} direcciones sin consultar; se reintentarán la próxima vez`);
  return cache;
}
