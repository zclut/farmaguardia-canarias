// Conservación de turnos y permisos, con datos inventados y en una carpeta temporal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
const G = path.resolve(import.meta.dirname, 'build-data.mjs');
const D = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const farm = (dias, m, n) => ({ uuid: `u-${m}`, nombre: 'Ejemplo Uno, Ana', coordenadas: [28.1, -15.4], telefono: '900000001', direccion: 'Calle Inventada, 1', municipio: m, guardias: dias.map((d) => ({ tipo_guardia: 'presencial', guardia_horario_fecha_inicio: `${d} 09:00:00`, guardia_horario_fecha_fin: `${d} 22:00:00` })), n });
async function carpeta() { const c = await mkdtemp(path.join(tmpdir(), 'guardias-')); await mkdir(`${c}/downloads/laspalmas`, { recursive: true }); await mkdir(`${c}/data`); await writeFile(`${c}/data/osm.json`, '{"farmacias":[]}'); return c; }
const correr = (c, env) => new Promise((ok) => execFile(process.execPath, [G], { cwd: c, env: { PATH: process.env.PATH, ...env } }, (e, so, se) => ok({ cod: e?.code ?? 0, so, se })));
const pon = (c, n, l) => writeFile(`${c}/downloads/laspalmas/${D(n)}.json`, JSON.stringify({ obtenidoEn: new Date().toISOString(), farmacias: l }));
const P = { PERMISO_COFLP: 'si' }, lee = async (c) => JSON.parse(await readFile(`${c}/data/shifts.json`, 'utf8'));

test('sin permiso no genera datos públicos', async () => { const c = await carpeta(); await pon(c, 1, [farm([D(1)], 'Telde')]); assert.equal((await correr(c, {})).cod, 1); await assert.rejects(lee(c)); await rm(c, { recursive: true }); });
test('una zona que se vacía conserva sus turnos; las demás se actualizan', async () => {
  const c = await carpeta();
  for (const n of [1, 2, 3, 4]) await pon(c, n, [farm([D(n)], 'Telde'), farm([D(n)], 'Moya')]);
  await correr(c, P); assert.equal((await lee(c)).turnos.length, 8);
  assert.match((await correr(c, P)).so, /Sin cambios/);
  for (const n of [1, 2, 3, 4, 5]) await pon(c, n, [farm([D(n)], 'Moya')]);
  await correr(c, P); const d = await lee(c), de = (z) => d.turnos.filter((t) => d.farmacias[t.f].zona === z).length;
  assert.equal(de('Telde'), 4); assert.equal(de('Moya'), 5);
  assert.match(await readFile(`${c}/local/report.txt`, 'utf8'), /Telde: antes había turnos para 4 días y ahora solo para 0/);
  await rm(`${c}/downloads`, { recursive: true }); assert.equal((await correr(c, P)).cod, 0); assert.equal((await lee(c)).turnos.length, 9); // fallo total de la fuente
  await rm(c, { recursive: true });
});

test('una zona sin datos nuevos solo atrasa la fecha de su isla', async () => {
  const c = await carpeta();
  for (const n of [1, 2]) await pon(c, n, [farm([D(n)], 'Telde')]);
  await correr(c, P); const d = await lee(c), vieja = '2026-01-01T00:00:00.000Z';
  assert.deepEqual(Object.keys(d.obtenidoEn), ['Fuerteventura', 'Gran Canaria', 'La Graciosa', 'Lanzarote']);
  d.obtenidoEn['Gran Canaria'] = d.obtenidoEn.Lanzarote = vieja; await writeFile(`${c}/data/shifts.json`, JSON.stringify(d));
  for (const n of [1, 2]) await pon(c, n, [farm([D(n)], 'Arrecife')]);
  await correr(c, P); const r = (await lee(c)).obtenidoEn; assert.equal(r['Gran Canaria'], vieja); assert.notEqual(r.Lanzarote, vieja);
  await rm(c, { recursive: true });
});
