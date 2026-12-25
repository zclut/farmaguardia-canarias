// Pruebas con datos inventados: no necesitan los PDF de los colegios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { leerPdf } from './parse-pdf.mjs';

function pdf(lineas) { // PDF mínimo de una página, con texto en coordenadas
  const cod = (s) => [...s].map((c) => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0')).join('');
  const cont = lineas.map(([x, y, s]) => `BT /F 8 Tf 1 0 0 1 ${x} ${y} Tm (${cod(s)}) Tj ET`).join('\n');
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 4 0 R>>>>/Contents 5 0 R>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', `<</Length ${cont.length}>>stream\n${cont}\nendstream`];
  let s = '%PDF-1.4\n'; const p = o.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj${x}endobj\n`; return n; }), xr = s.length;
  return Buffer.from(s + `xref\n0 6\n0000000000 65535 f \n${p.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`, 'latin1');
}
const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function zona({ cab = 'GUARDIA DE 24 HORAS', mes = 'DICIEMBRE 2026', dias = 31, hor = () => '09:00h a 23:59h', dow = (d) => DOW[(d + 1) % 7], par } = {}) {
  const L = [[248, 813, mes], [170, 795, `ZONA FICTICIA - ${cab}`], [20, 780, 'Decretos 57/2009']];
  for (let d = 1; d <= dias; d++) { const y = 770 - d * 23; L.push([20, y, `${d} ${dow(d)}`], [52, y, hor(d)], [136, y, 'Lcda. Dª. Ejemplo Uno'], [508, y, '(900-00-00-01)'], [136, y - 10, 'C/ Inventada, 1']); if (par) L.push([20, y - 9, `${d + 1} ${dow(d + 1)}`], [52, y - 9, par]); }
  return pdf(L);
}
test('24 horas: todos los días, miércoles incluidos', async () => {
  const r = await leerPdf(zona({ par: '00:00h a 09:00h' }), 'zona-ficticia', 2026, 12);
  assert.deepEqual(r.avisos, []); assert.equal(r.guardias.length, 31);
  assert.deepEqual(r.guardias[1].tramos, [{ desde: 9, hasta: 33, modalidad: '24h' }]);
});
test('localizada a partir de las 22 y de medianoche', async () => {
  for (const [c, h] of [['LAS 22 HORAS', 22], ['LAS 12 DE LA NOCHE', 24]]) {
    const r = await leerPdf(zona({ cab: `GUARDIA LOCALIZADA A PARTIR DE ${c}` }), 'zona-ficticia', 2026, 12);
    assert.deepEqual(r.guardias[0].tramos.map((t) => [t.desde, t.hasta, t.modalidad]), [[9, h, 'presencial'], [h, 33, 'localizada']]);
  }
});
test('domingos y festivos cierran antes', async () => {
  const r = await leerPdf(zona({ cab: 'TURNO', hor: () => 'L-S HASTA 22:00', par: 'D-F HASTA 17:00' }), 'zona-ficticia', 2026, 12);
  const fin = (d) => r.guardias.find((g) => g.dia === d).tramos[0].hasta;
  assert.deepEqual([fin(24), fin(25), fin(26), fin(27)], [22, 17, 22, 17]);
});
test('otro mes, día de la semana incoherente y día que falta: no se publican', async () => {
  assert.equal((await leerPdf(zona({ mes: 'NOVIEMBRE 2026' }), 'zona-ficticia', 2026, 12)).guardias.length, 0);
  assert.equal((await leerPdf(zona({ dow: () => 'lun' }), 'zona-ficticia', 2026, 12)).guardias.length, 4);
  assert.match((await leerPdf(zona({ dias: 30 }), 'zona-ficticia', 2026, 12)).avisos.join(), /días sin turno: 31/);
});
test('PDF de otra zona: descartado', async () => { const r = await leerPdf(zona(), 'taco', 2026, 12); assert.equal(r.guardias.length, 0); assert.match(r.avisos.join(), /otra zona/); });
test('PDF corrupto: error, no datos', async () => { await assert.rejects(leerPdf(Buffer.from('%PDF-roto'), 'zona-ficticia', 2026, 12)); });
test('PDF reales descargados: el número de turnos coincide con el texto', async (t) => {
  const dir = 'downloads/pdf/2026-12', fs = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.pdf'));
  if (!fs.length) return t.skip('sin PDF descargados');
  for (const f of fs) { const r = await leerPdf(await readFile(`${dir}/${f}`), f.slice(0, -4), 2026, 12); const malos = r.avisos.filter((a) => !/no lleva fecha/.test(a)); if (f !== 'la-frontera.pdf') assert.deepEqual(malos, [], f); assert.ok(r.guardias.length >= 30, f); }
});
