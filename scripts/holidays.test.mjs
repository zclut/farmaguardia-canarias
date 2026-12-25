import test from 'node:test';
import assert from 'node:assert/strict';
import { esFestivo } from './parse-pdf.mjs';
test('festivos fijos y Semana Santa', () => {
  for (const f of ['2026-12-25', '2027-01-06', '2027-05-30', '2026-04-03', '2027-03-25', '2027-03-26', '2028-04-14']) assert.ok(esFestivo(f), f);
  for (const f of ['2026-12-26', '2027-03-24', '2027-03-29']) assert.ok(!esFestivo(f), f);
});
