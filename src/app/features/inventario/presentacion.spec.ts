import { Periodo } from './filtro-periodo';
import { porSalida } from './orden-lotes';
import { chipGuia, Documento, numeroGuia, resumenDocumento, tituloDocumento } from './presentacion';

const movimiento = (producto: string, cantidadBase: string, almacen = 'a', tipo = 'AJUSTE') => ({
  tipo,
  producto: { id: producto, nombre: `P-${producto}` },
  establecimiento: { id: almacen },
  cantidadBase,
});
const documento = (tipo: string, movimientos: object[] = [], extra: object = {}) =>
  ({
    tipo,
    establecimiento: { id: 'a', nombre: 'Central' },
    establecimientoDestino: null,
    motivoCodigo: null,
    referencia: null,
    movimientos,
    ...extra,
  }) as unknown as Documento;

it.each<[string, object, string]>([
  ['VENTA', { referencia: { numero: 'F001-1' } }, 'Salida · venta F001-1'],
  ['VENTA', {}, 'Salida · venta'],
  ['COMPRA', {}, 'Ingreso · compra'],
  ['REVERSION', {}, 'Ingreso · venta anulada'],
  [
    'REVERSION',
    { movimientos: [movimiento('1', '-1', 'a', 'REVERSION_COMPRA')] },
    'Salida · reversión de compra',
  ],
  ['RETIRO', { motivoCodigo: 'MERMA' }, 'Salida · merma'],
  ['INGRESO_LIBRE', { motivoCodigo: 'DEVOLUCION' }, 'Ingreso · devolución'],
  ['AJUSTE', { motivoCodigo: 'CONTEO' }, 'Ajuste · conteo'],
  ['INICIAL', {}, 'Saldo inicial'],
])('%s %o', (tipo, extra, titulo) => {
  expect(tituloDocumento(documento(tipo, [], extra), 'a')).toBe(titulo);
});

it('una transferencia se lee desde cada lado y cuenta solo los movimientos de ese lado', () => {
  const d = documento('TRANSFERENCIA', [movimiento('1', '-3'), movimiento('1', '3', 'b')], {
    establecimientoDestino: { id: 'b', nombre: 'Tienda' },
  });
  expect(tituloDocumento(d, 'a')).toBe('Salida · transferencia a Tienda');
  expect(resumenDocumento(d, 'a')).toBe('P-1 · −3 und.');
  expect(tituloDocumento(d, 'b')).toBe('Ingreso · transferencia de Central');
  expect(resumenDocumento(d, 'b')).toBe('P-1 · +3 und.');
});

it('el total de unidades solo se muestra si todas van en el mismo sentido', () => {
  const resumen = (...movimientos: object[]) =>
    resumenDocumento(documento('AJUSTE', movimientos), 'a');
  expect(resumen(movimiento('1', '-1.5'), movimiento('2', '-2'))).toBe(
    '2 productos · 3.5 unidades',
  );
  expect(resumen(movimiento('1', '-1'), movimiento('2', '2'))).toBe('2 productos');
  expect(resumen(movimiento('1', '-1', 'a', 'FALTANTE_VENTA'))).toBe('Sin diferencias');
});

it('la guía: estado y número como en el documento', () => {
  expect(chipGuia(null).texto).toBe('Sin guía');
  expect(numeroGuia({ estado: 'PENDIENTE', serie: null, numero: null } as never)).toBe('');
  expect(numeroGuia({ estado: 'ACEPTADA', serie: 'T001', numero: '12' } as never)).toBe(
    'T001-00000012',
  );
});

it('el periodo admite un año, inclusive', () => {
  const periodo = new Periodo();
  expect(periodo.error()).toBe('');
  periodo.desde.set('2026-01-01');
  periodo.hasta.set('2027-01-01');
  expect(periodo.error()).toBe('');
  periodo.hasta.set('2027-01-02');
  expect(periodo.error()).toContain('un año');
  periodo.hasta.set('2025-12-31');
  expect(periodo.error()).toContain('posterior');
  periodo.desde.set('');
  expect(periodo.error()).toContain('dos fechas');
});

it('los lotes salen por orden manual, luego por vencimiento y los que no vencen al final', () => {
  const lotes = [
    { id: '1', orden: 1, fechaVencimiento: null },
    { id: '2', orden: 1, fechaVencimiento: '2027-05-01' },
    { id: '3', orden: 2, fechaVencimiento: '2026-01-01' },
    { id: '4', orden: 1, fechaVencimiento: '2027-01-01' },
  ] as never[];
  expect([...lotes].sort(porSalida).map(({ id }) => id)).toEqual(['4', '2', '1', '3']);
});
