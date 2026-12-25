// Genera prototype/index.html con farmacias FICTICIAS (la versión que se puede enseñar).
import { readFile, writeFile } from 'node:fs/promises';
const Z = [['La Orotava', 28.3908, -16.5231, 1, ['Drago', 'Tajinaste', 'Violeta']], ['Puerto de la Cruz', 28.414, -16.5449, 0, ['Marea', 'Charco']], ['Icod de los Vinos', 28.3724, -16.7119, 0, ['Malvasía', 'Helecho']], ['La Laguna', 28.4874, -16.3141, 1, ['Laurel', 'Niebla', 'Tejo']], ['Santa Cruz de Tenerife', 28.4698, -16.2549, 1, ['Puerto', 'Flamboyán', 'Rambla']], ['Güímar', 28.3113, -16.413, 0, ['Volcán', 'Cardón']], ['Granadilla de Abona', 28.1188, -16.576, 1, ['Viento', 'Tabaiba']], ['Adeje', 28.1227, -16.726, 1, ['Barranco', 'Sabina']]];
const farmacias = [], turnos = [], h = (d, x) => Date.UTC(2026, 11, d, x);
for (const [zona, lat, lon, todo, n] of Z) {
  const b = farmacias.length;
  n.forEach((x) => farmacias.push({ n: `Farmacia ${x}`, dir: 'Calle de Ejemplo, 12', zona, isla: 'Tenerife', lat, lon }));
  for (let d = 24; d <= 31; d++) {
    const f = b + (d % n.length);
    if (todo) turnos.push({ f, i: h(d, 9), e: h(d, 33), m: '24h' });
    else turnos.push({ f, i: h(d, 9), e: h(d, 24), m: 'presencial' }, { f, i: h(d, 24), e: h(d, 33), m: 'localizada' });
  }
}
const costa = JSON.parse(await readFile(new URL('tenerife-coast.json', import.meta.url), 'utf8'));
const horas = [[h(25, 22.5), 'vie 25, 22:30'], [h(26, .5), 'sáb 26, 00:30'], [h(26, 9) - 60000, 'sáb 26, 8:59'], [h(26, 9), 'sáb 26, 9:00']].map(([v, n], i) => [i < 2 ? v + 1800000 * (v % 3600000 === 0) : v, n]);
const t = await readFile(new URL('template.html', import.meta.url), 'utf8');
await writeFile(new URL('index.html', import.meta.url), t.replace('@@DATOS@@', () => JSON.stringify({ demo: true, horas, farmacias, turnos, costa })));
