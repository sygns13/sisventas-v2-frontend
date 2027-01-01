import { formatearCantidad } from './cantidad.pipe';
import { sumarDecimales } from './decimal';
import { fechaHora } from './fechas';

it.each<[string | null, boolean, string]>([
  ['1234.500000', false, '1,234.5'],
  ['-5', false, '−5'],
  ['5', true, '+5'],
  ['0.000000', true, '0'],
  [null, false, '—'],
])('%s con signo %s → %s', (valor, signo, texto) => {
  expect(formatearCantidad(valor, signo)).toBe(texto);
});

it('suma sin perder decimales, también negativos', () => {
  expect(Number(sumarDecimales(['0.1', '0.2', '-1']))).toBe(-0.7);
  expect(Number(sumarDecimales([]))).toBe(0);
});

it('fecha y hora de Lima', () => {
  expect(fechaHora('2026-12-22T19:12:00Z')).toBe('22/12/2026 14:12');
});
