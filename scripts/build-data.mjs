// Une y valida los datos descargados.
// Escribe data/shifts.json, que se sobrescribe cada vez: solo contiene los turnos vigentes.
import { appendFile, readFile, readdir, writeFile, mkdir, stat } from 'node:fs/promises';
import { ZONAS, islaLasPalmas } from './zones.mjs';
import { leerPdf } from './parse-pdf.mjs';
import { ubicar } from './geo.mjs';

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Atlantic/Canary', timeZoneName: 'longOffset' });
// Hora local canaria -> instante real, con cambio de hora incluido
export function instante(fecha, horas) {
  const [a, m, d] = fecha.split('-').map(Number), utc = Date.UTC(a, m - 1, d, 0, Math.round(horas * 60));
  const desfase = (t) => { const x = fmt.format(t).match(/GMT(?:([+-])(\d\d):(\d\d))?/); return x[1] ? (x[1] === '-' ? -1 : 1) * (x[2] * 60 + +x[3]) * 60000 : 0; };
  return utc - desfase(utc - desfase(utc));
}
const nombre = (s) => 'Farmacia de ' + s.replace(/\bLcd[oa]s?\b\.?:?/g, '').replace(/(^|[\s-])(D[ªº]\.?|Dña\.?|D\.)(?=\s|$)/g, '$1').replace(/\s*\([^)]*\)/g, '').replace(/\s+-\s*/g, ' y ').replace(/\s+/g, ' ').replace(/[\s.]+$/, '').trim();
const farmacias = new Map(), turnos = [], informe = [];
const consultado = {}; // por fuente, la descarga más antigua de las que se usan
const anotar = (fuente, t) => { consultado[fuente] = Math.min(consultado[fuente] ?? Infinity, t); };
const SALIDA = 'data/shifts.json', GEO = 'data/geo.json';
const PERMISO = { coftf: process.env.PERMISO_COFTF === 'si', coflp: process.env.PERMISO_COFLP === 'si' };
if (!PERMISO.coftf && !PERMISO.coflp) { console.error('Define PERMISO_COFTF=si o PERMISO_COFLP=si'); process.exit(1); }
const usa = (f) => PERMISO[f];
const AHORA = Date.now(), dia = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary' }).format(t);
const desdeMes = dia(AHORA - 9 * 36e5).slice(0, 7), desdeDia = dia(AHORA - 2 * 864e5); // hasta las 9:00 del día 1 sigue valiendo el mes anterior

for (const mes of usa('coftf') ? await readdir('downloads/pdf').catch(() => []) : []) {
  if (!/^\d{4}-\d\d$/.test(mes) || mes < desdeMes) continue;
  const [a, m] = mes.split('-').map(Number), fechas = JSON.parse(await readFile(`downloads/pdf/${mes}/descargado.json`, 'utf8').catch(() => '{}'));
  await Promise.all((await readdir(`downloads/pdf/${mes}`)).filter((f) => f.endsWith('.pdf')).map(async (f) => {
    const zona = f.slice(0, -4), z = ZONAS[zona];
    if (!z) return informe.push(`${mes} ${zona}: zona desconocida, no se publica`);
    let r;
    try { r = await leerPdf(await readFile(`downloads/pdf/${mes}/${f}`), zona, a, m); } catch (e) { return informe.push(`${mes} ${zona}: ${e.message}`); }
    anotar('coftf', Date.parse(fechas[f]) || (await stat(`downloads/pdf/${mes}/${f}`)).mtimeMs);
    r.avisos.forEach((x) => informe.push(`${mes} ${zona}: ${x}`));
    for (const g of r.guardias) {
      const clave = `tf|${zona}|${g.tel}|${g.direccion}`;
      if (!farmacias.has(clave)) farmacias.set(clave, { clave, fuente: 'coftf', n: nombre(g.titular), dir: g.direccion, zona: z[1], isla: z[0], tel: g.tel, municipios: z[2] });
      const fecha = `${mes}-${String(g.dia).padStart(2, '0')}`;
      for (const t of g.tramos) turnos.push({ clave, i: instante(fecha, t.desde), e: instante(fecha, t.hasta), m: t.modalidad, t: t.modalidad === 'localizada' ? g.tel2 : undefined, nota: g.nota });
    }
  }));
}
const vistos = new Set();
for (const f of usa('coflp') ? await readdir('downloads/laspalmas').catch(() => []) : []) {
  if (f.slice(0, 10) < desdeDia) continue;
  const d = JSON.parse(await readFile(`downloads/laspalmas/${f}`, 'utf8'));
  if (f.slice(0, 10) >= dia(AHORA - 9 * 36e5)) anotar('coflp', Date.parse(d.obtenidoEn)); // los días pasados ya no se vuelven a consultar
  for (const x of d.farmacias) {
    const clave = `lp|${x.uuid}`, [ap, no] = x.nombre.split(/,\s*/);
    const tel = x.telefono?.replace(/\D/g, '').slice(0, 9);
    const isla = islaLasPalmas(x.municipio, x.coordenadas ?? []), zona = isla === 'La Graciosa' ? isla : x.municipio.replace(/\s*\(.*\)$/, '');
    farmacias.set(clave, { clave, fuente: 'coflp', n: 'Farmacia de ' + (no ? `${no} ${ap}` : ap), dir: [x.direccion, x.nota_localizacion].filter(Boolean).join('. '), zona, isla, tel, lat: x.coordenadas?.[0], lon: x.coordenadas?.[1] });
    for (const g of x.guardias) {
      if (!['presencial', 'localizada'].includes(g.tipo_guardia)) { informe.push(`Las Palmas ${f}: tipo de guardia desconocido (${g.tipo_guardia})`); continue; }
      const h = (s) => { const [dia, hora] = s.split(' '), [hh, mm] = hora.split(':'); return instante(dia, +hh + mm / 60); };
      const i = h(g.guardia_horario_fecha_inicio), e = h(g.guardia_horario_fecha_fin), k = [clave, i, e, g.tipo_guardia].join();
      if (!(e > i)) { informe.push(`Las Palmas ${f}: horario imposible en ${x.municipio}`); continue; }
      if (vistos.has(k)) continue; vistos.add(k);
      const tg = x.guardias_telefono?.replace(/[\s.-]/g, '').match(/\d{9}/)?.[0];
      turnos.push({ clave, i, e, m: g.tipo_guardia, t: g.tipo_guardia === 'localizada' ? tg : undefined, nota: x.guardias_telefono && /[a-z]{4}/i.test(x.guardias_telefono) ? x.guardias_telefono.replace(/\s+/g, ' ') : undefined });
    }
  }
}
const geo = await ubicar([...farmacias.values()].filter((f) => f.municipios), GEO);
const CAJA = { 'El Hierro': [27.6, 27.87, -18.2, -17.85], 'La Palma': [28.43, 28.88, -18.03, -17.7], 'La Gomera': [28, 28.23, -17.36, -17.08], Tenerife: [27.98, 28.6, -16.95, -16.1], 'Gran Canaria': [27.72, 28.2, -15.85, -15.34], Fuerteventura: [28.03, 28.77, -14.53, -13.8], Lanzarote: [28.83, 29.26, -13.9, -13.4], 'La Graciosa': [29.21, 29.3, -13.57, -13.44] };
const F = [...farmacias.values()].map(({ municipios, ...f }) => {
  const g = geo[f.clave]; if (municipios && g) [f.lat, f.lon, f.conf] = [...g.p, g.confianza];
  const c = CAJA[f.isla];
  if (f.lat && !(f.lat >= c[0] && f.lat <= c[1] && f.lon >= c[2] && f.lon <= c[3])) { informe.push(`coordenada fuera de ${f.isla}: ${f.dir}`); delete f.lat; delete f.lon; }
  return f;
});
// Si una zona pierde de golpe los turnos que ya tenía, se conservan los últimos válidos, solo para sus fechas.
const previo = JSON.parse(await readFile(SALIDA, 'utf8').catch(() => 'null'));
if (previo) {
  const clavesZona = (fs) => new Map(fs.map((f) => [f.clave, `${f.fuente}|${f.isla}|${f.zona}`]));
  const futuros = (ts, z) => { const m = new Map(); for (const t of ts) if (t.e > AHORA) { const k = z.get(t.clave); m.set(k, (m.get(k) ?? new Set()).add(dia(t.i - 6 * 36e5))); } return m; };
  const viejos = previo.turnos.map(({ f, ...t }) => ({ ...t, clave: previo.farmacias[f].clave })), zv = clavesZona(previo.farmacias), zn = clavesZona(F);
  const antes = futuros(viejos, zv), ahora = futuros(turnos, zn);
  for (const [z, dias] of antes) {
    if (!usa(z.split('|')[0])) continue;
    const quedan = [...dias].filter((d) => ahora.get(z)?.has(d)).length;
    if (quedan >= dias.size * 0.8) continue;
    informe.push(`${z.replaceAll('|', ' / ')}: antes había turnos para ${dias.size} días y ahora solo para ${quedan}. Se conservan los anteriores`);
    for (let k = turnos.length; k--;) if (zn.get(turnos[k].clave) === z) turnos.splice(k, 1);
    for (const t of viejos) if (zv.get(t.clave) === z && t.e > AHORA) { turnos.push(t); if (!F.some((f) => f.clave === t.clave)) F.push(previo.farmacias.find((f) => f.clave === t.clave)); }
    { const f = z.split('|')[0]; anotar(f, Date.parse(previo.obtenidoEn[f])); }
  }
}
if (!turnos.length) { console.error('No hay datos. Ejecuta antes: pnpm download'); process.exit(1); }
const usadas = new Set(turnos.map((t) => t.clave)), G = F.filter((f) => usadas.has(f.clave)).sort((a, b) => (a.clave < b.clave ? -1 : 1));
const idx = new Map(G.map((f, i) => [f.clave, i]));
turnos.sort((a, b) => a.i - b.i || (a.clave < b.clave ? -1 : 1) || a.e - b.e);
const lineas = (l) => l.map((x) => JSON.stringify(x)).join(',\n');
const cuerpo = `"farmacias":[\n${lineas(G)}\n],\n"turnos":[\n${lineas(turnos.map(({ clave, ...t }) => ({ f: idx.get(clave), ...t })))}\n]}\n`;
const cambia = !(await readFile(SALIDA, 'utf8').catch(() => '')).endsWith(cuerpo);
await mkdir('local', { recursive: true });
await writeFile(SALIDA, `{"obtenidoEn":${JSON.stringify(Object.fromEntries(Object.entries(consultado).sort().map(([f, t]) => [f, new Date(t).toISOString()])))},\n${cuerpo}`);
await writeFile('local/report.txt', informe.sort().map((x) => x + '\n').join(''));
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `cambia=${cambia}\n`);
console.log(`${G.length} farmacias (${G.filter((f) => f.lat).length} con punto en el mapa), ${turnos.length} turnos, ${informe.length} avisos en local/report.txt${cambia ? '' : '. Sin cambios'}`);
