import { formatearDecimal, formatearImporte, leerDecimal, restarDecimales } from './decimal';

describe('leerDecimal', () => {
  it.each([
    ['', ''],
    [' 12.34 ', '12.34'],
    ['1,234.50', '1234.50'],
    ['1,234', '1234'],
    ['1234567,', undefined],
    ['007', '7'],
    ['0.50', '0.50'],
    ['12.', '12'],
    ['92.000000', '92.00'],
    ['999999999999.99', '999999999999.99'],
  ])('%j → %j', (texto, valor) => {
    expect(leerDecimal(texto, 2).valor).toBe(valor);
  });

  it.each([
    ['12.345', 'Máximo 2 decimales'], // N2
    ['12a', 'solo números'], // N2, N5
    ['1,50', 'punto para los decimales'], // N3: nunca 150
    ['12,34.5', 'punto para los decimales'],
    ['-5', 'negativo'], // N4
    ['1e3', 'solo números'],
    ['1.2.3', 'punto para los decimales'],
    ['1234567890123', '12 dígitos'],
  ])('rechaza %j', (texto, mensaje) => {
    expect(leerDecimal(texto, 2).error).toContain(mensaje);
  });

  it('sin decimales', () => {
    expect(leerDecimal('1.5', 0).error).toBe('No admite decimales.');
    expect(leerDecimal('3.0', 0).valor).toBe('3');
  });
});

it('formatearDecimal agrupa miles y completa decimales', () => {
  expect(formatearDecimal('1234567.5', 2)).toBe('1,234,567.50');
  expect(formatearDecimal('-1234')).toBe('-1,234');
  expect(formatearDecimal('0.123456')).toBe('0.123456');
  expect(formatearDecimal('12a', 2)).toBe('12a');
});

it('formatearImporte nunca muestra NaN', () => {
  expect(formatearImporte('2416.88')).toBe('S/\u00a02,416.88');
  expect(formatearImporte('-118')).toBe('−\u00a0S/\u00a0118.00');
  for (const invalido of [null, undefined, '', '12a']) expect(formatearImporte(invalido)).toBe('—');
});

it('restarDecimales es exacto', () => {
  expect(restarDecimales('0.3', '0.1')).toBe('0.2');
  expect(restarDecimales('2500', '2416.88')).toBe('83.12');
  expect(restarDecimales('1', '1.000001')).toBe('-0.000001');
  expect(restarDecimales('5', '5')).toBe('0');
  expect(restarDecimales('99999999999999.99', '0.01')).toBe('99999999999999.98');
  for (const invalido of ['', '25a', '1.2345678']) {
    expect(restarDecimales(invalido, '1')).toBeNull();
    expect(restarDecimales('1', invalido)).toBeNull();
  }
});
