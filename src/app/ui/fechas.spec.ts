import { redondearDecimal } from './decimal';
import { fechaEnLima, fechaLarga, periodo, sumarDias } from './fechas';

it('el día cambia a medianoche de Lima, no de UTC', () => {
  expect(fechaEnLima('2026-12-31T04:59:59Z')).toBe('2026-12-30');
  expect(fechaEnLima('2026-12-31T05:00:00Z')).toBe('2026-12-31');
});

it('suma días entre meses y años', () => {
  expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
});

it('el periodo lleva el año solo si no es cercano', () => {
  expect(periodo('2026-11-01', '2027-01-31', '2026-12-01')).toBe('01/11\u00a0–\u00a031/01');
  expect(periodo('2024-11-01', '2026-01-31', '2026-12-01')).toContain('01/11/2024');
  expect(fechaLarga(null)).toBe('');
});

it('redondea HALF_UP para mostrar', () => {
  expect(redondearDecimal('84.745763', 2)).toBe('84.75');
  expect(redondearDecimal('0.005', 2)).toBe('0.01');
  expect(redondearDecimal('-0.005', 2)).toBe('-0.01');
  expect(redondearDecimal('x', 2)).toBe('x');
});
