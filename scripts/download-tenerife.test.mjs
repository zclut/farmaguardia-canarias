// Descarga contra un colegio simulado que a veces entrega el PDF de otra zona.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const GUION = path.resolve(import.meta.dirname, 'download-tenerife.mjs');
const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function pdf(zona) { // diciembre de 2026, con datos inventados
  const L = [[248, 813, 'DICIEMBRE 2026'], [170, 795, `${zona} - GUARDIA LOCALIZADA A PARTIR DE LAS 22 HORAS`], [20, 780, 'Decretos 57/2009']];
  for (let d = 1; d <= 31; d++) { const y = 770 - d * 23; L.push([20, y, `${d} ${DOW[(d + 1) % 7]}`], [52, y, '09:00h a 23:59h'], [136, y, 'Lcda. Dª. Ejemplo Uno'], [508, y, '(900-00-00-01)'], [136, y - 10, 'C/ Inventada, 1']); }
  const cod = (s) => [...s].map((c) => '\\' + c.charCodeAt(0).toString(8).padStart(3, '0')).join(''), cont = L.map(([x, y, s]) => `BT /F 8 Tf 1 0 0 1 ${x} ${y} Tm (${cod(s)}) Tj ET`).join('\n');
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 4 0 R>>>>/Contents 5 0 R>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', `<</Length ${cont.length}>>stream\n${cont}\nendstream`];
  let s = '%PDF-1.4\n'; const p = o.map((x, i) => { const n = s.length; s += `${i + 1} 0 obj${x}endobj\n`; return n; }), xr = s.length;
  return Buffer.from(s + `xref\n0 6\n0000000000 65535 f \n${p.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`, 'latin1');
}
test('PDF de otra zona: se reintenta, no pisa el bueno y uno malo guardado se vuelve a pedir', async (t) => {
  let pedidos = 0, malos = 0;
  const s = http.createServer((q, r) => {
    if (q.url.includes('getguardias')) return r.end(JSON.stringify({ MesResponse: '12', Anio: '2026', data: [{ zona: 'ALAJERÓ' }] }));
    if (q.url.includes('getPdf')) return r.end("location.href='/v/x.html?file=a.pdf'");
    pedidos++; r.end(pdf(malos-- > 0 ? 'TACO' : 'ALAJERO'));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const dir = await mkdtemp(path.join(tmpdir(), 'descarga-')), f = `${dir}/2026-12/alajero.pdf`;
  t.after(async () => { s.close(); await rm(dir, { recursive: true }); });
  const correr = async (n, ...args) => { pedidos = 0; malos = n; const cod = await new Promise((ok) => execFile(process.execPath, [GUION, '2026-12', ...args], { env: { PATH: process.env.PATH, PERMISO_COFTF: 'si', BASE_URL: `http://127.0.0.1:${s.address().port}`, PAUSA_MS: '1', DESTINO: dir } }, (e) => ok(e?.code ?? 0))); return [cod, pedidos]; };
  const bueno = pdf('ALAJERO');
  assert.deepEqual(await correr(1, '--horas=14'), [0, 2]); assert.deepEqual(await readFile(f), bueno);
  assert.deepEqual(await correr(0, '--horas=14'), [0, 0]); // reciente y correcto
  assert.deepEqual(await correr(9, '--forzar'), [1, 3]); assert.deepEqual(await readFile(f), bueno);
  await writeFile(f, pdf('TACO')); assert.deepEqual(await correr(0, '--horas=14'), [0, 1]); assert.deepEqual(await readFile(f), bueno);
});
