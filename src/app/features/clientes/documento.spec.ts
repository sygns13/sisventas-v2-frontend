import { errorDeDocumento, normalizarDocumento, TipoDocumento } from './documento';

// Mismos casos que libs-go/peru/documento_test.go
const tipo = (codigo: string, longitudMax: number | null): TipoDocumento => ({
  codigo,
  abreviatura: codigo,
  descripcion: codigo,
  longitudMin: null,
  longitudMax,
  soloDigitos: false,
});
const TIPOS = [tipo('4', 12), tipo('7', 12), tipo('C', null)];

it.each([
  ['1', '12345678'],
  ['6', '20131312955'],
  ['6', '20100047218'],
  ['6', '20100053455'],
  ['4', 'CE0123456789'],
  ['7', 'AB1234567'],
  ['C', '12-3456789'],
  ['C', '7'],
  ['C', '9'.repeat(15)],
])('tipo %s acepta %s', (codigo, numero) => {
  expect(errorDeDocumento(codigo, numero, TIPOS)).toBeNull();
});

it.each([
  ['1', '1234567', '8 dígitos'],
  ['1', '1234567A', '8 dígitos'],
  ['6', '2013131295', '11 dígitos'],
  ['6', '11131312955', 'no es válido'],
  ['6', '20131312954', 'no es válido'],
  ['4', 'CE01234567890', 'Máximo 12'],
  ['7', 'Ñ1234567', 'solo letras'],
  ['4', 'CE-123456', 'solo letras'],
  ['C', '-123456', 'interior'],
  ['C', '123456-', 'interior'],
  ['C', '9'.repeat(16), 'Máximo 15'],
])('tipo %s rechaza %s', (codigo, numero, mensaje) => {
  expect(errorDeDocumento(codigo, numero, TIPOS)).toContain(mensaje);
});

it('normaliza como el servicio: sin espacios y en mayúsculas', () => {
  expect(normalizarDocumento(' ab 123\u00a045 ')).toBe('AB12345');
});
