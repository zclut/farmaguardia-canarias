// Actualiza data/osm.json con las farmacias de OpenStreetMap: posición, teléfono y nombres. Se lanza a mano: pnpm update-osm
import { writeFile } from 'node:fs/promises';
const q = '[out:json][timeout:60];nwr[amenity=pharmacy](27.5,-18.3,29.5,-13.3);out center tags;';
const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'farmacias-guardia-web/1.0' }, body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(90_000) });
if (!r.ok) throw new Error(`Overpass HTTP ${r.status}`);
const farmacias = (await r.json()).elements.map(({ lat, lon, center, tags: t }) => {
  const tel = (t.phone ?? t['contact:phone'] ?? '').replace(/\D/g, '').replace(/^(00)?34(?=\d{9})/, '').slice(0, 9), n = [t.name, t.operator].filter(Boolean);
  return [+(lat ?? center.lat).toFixed(6), +(lon ?? center.lon).toFixed(6), ...(tel || n.length ? [tel] : []), ...n];
}).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
if (farmacias.length < 500) throw new Error(`Solo ${farmacias.length} farmacias: no se guarda`);
await writeFile('data/osm.json', `{"fuente":"© colaboradores de OpenStreetMap, ODbL","fecha":"${new Date().toISOString().slice(0, 10)}","farmacias":[\n${farmacias.map((f) => JSON.stringify(f)).join(',\n')}\n]}\n`);
console.log(`${farmacias.length} farmacias`);
