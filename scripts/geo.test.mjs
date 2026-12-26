import test from 'node:test';
import assert from 'node:assert/strict';
import { mismoTitular, porTitular } from './geo.mjs';
test('mismo titular: tolera títulos y nombres incompletos, no confunde hermanos', () => {
  assert.ok(mismoTitular('Farmacia de Milagros Rodríguez Casais', 'Lcda. María Milagros Rodríguez Casais'));
  assert.ok(mismoTitular('Farmacia de Raquel Mota Domínguez', 'Raquel Mota'));
  assert.ok(!mismoTitular('Farmacia de Angeles Belén Rodríguez Casais', 'Lcda. María Milagros Rodríguez Casais'));
  assert.ok(!mismoTitular('Farmacia de Dorotea Isabel Fernández Bencomo', 'Lcda. Lali Fernandez Bencomo'));
  assert.ok(!mismoTitular('Farmacia de Ana Pérez Gil', 'Farmacia Pérez'));
});
test('titular ambiguo, de otra isla o con dos direcciones: sin posición', () => {
  const f = (clave, n, isla = 'Tenerife', dir = 'Calle Falsa, 1') => ({ clave, n, isla, dir }), o = (n, p = [28.2, -16.5]) => ({ p, nombres: [n] });
  assert.equal(porTitular([f('a', 'Ana Pérez Gil')], [o('Ana Pérez Gil')]).size, 1);
  assert.equal(porTitular([f('a', 'Ana Pérez Gil')], [o('Ana Pérez Gil'), o('Ana Pérez', [28.3, -16.4])]).size, 0);
  assert.equal(porTitular([f('a', 'Ana Pérez Gil', 'La Palma')], [o('Ana Pérez Gil')]).size, 0);
  assert.equal(porTitular([f('a', 'Ana Pérez Gil'), f('b', 'Ana Pérez Gil', 'Tenerife', 'Avenida Mayor, 8')], [o('Ana Pérez Gil')]).size, 0);
});
