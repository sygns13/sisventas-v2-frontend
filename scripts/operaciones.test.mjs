import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { parse } from 'graphql';
import { manifiesto } from './operaciones.mjs';

test('hash sha256 del documento con __typename', () => {
  const m = manifiesto([parse('query Shell_Empresa { empresaActual { id } }')]);
  const [[hash, cuerpo]] = Object.entries(m);
  assert.match(cuerpo, /__typename/);
  assert.equal(hash, createHash('sha256').update(cuerpo).digest('hex'));
});

test('omite los documentos que solo tienen fragmentos', () => {
  assert.deepEqual(manifiesto([parse('fragment F on Empresa { id }')]), {});
});

for (const [caso, documentos, error] of [
  ['sin nombre', ['{ a }'], /Pantalla_Accion/],
  ['nombre sin pantalla', ['query empresa { a }'], /Pantalla_Accion/],
  ['mutación', ['mutation Ventas_Emitir { a }'], /REST/],
  ['nombre repetido', ['query A_B { a }', 'query A_B { b }'], /repetida/],
  ['dos operaciones', ['query A_B { a } query A_C { b }'], /una sola/],
]) {
  test(`rechaza: ${caso}`, () => {
    assert.throws(() => manifiesto(documentos.map((d) => parse(d))), error);
  });
}
