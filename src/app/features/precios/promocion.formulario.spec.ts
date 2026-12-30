import type { Opciones } from '../opciones';
import { ajustar, crearFormulario, leer, llenar } from './promocion.formulario';
import { condicion, Promocion, textoBeneficio, TipoPromocion } from './reglas';

const opciones = {
  nombrar: (_: string, ids: readonly string[]) =>
    Promise.resolve(ids.map((id) => ({ id, nombre: `N-${id}` }))),
} as unknown as Opciones;

const promocion = (
  tipo: TipoPromocion,
  regla: object,
  extra: Partial<Promocion> = {},
): Promocion => ({
  id: 'x',
  nombre: 'Promo',
  tipo,
  aplicaA: 'algo',
  regla,
  beneficio: { tipo: 'PORCENTAJE', valor: '5' },
  vigenteDesde: '2026-11-01T05:00:00Z',
  vigenteHasta: '2027-01-01T05:00:00Z',
  todosEstablecimientos: true,
  establecimientoIds: [],
  estado: 'ACTIVA',
  version: 2,
  ...extra,
});

it.each<[TipoPromocion, object]>([
  ['VOLUMEN', { productoId: 'a', cantidadMinimaBase: '10' }],
  ['COMBO', { productoBeneficiadoId: 'a', requiereProductos: ['b', 'c'], requiereTodos: false }],
  ['CATEGORIA', { categoriaIds: ['a', 'b'] }],
  ['MARCA', { marcaIds: ['a'] }],
  ['PRODUCTO', { productoIds: ['a', 'b'] }],
])('%s: abrir y guardar sin cambios envía lo mismo', async (tipo, regla) => {
  const previa = promocion(tipo, regla);
  const formulario = crearFormulario();
  await llenar(formulario, previa, opciones);
  expect(formulario.valid).toBe(true);
  const datos = leer(formulario, previa);
  expect(datos.regla).toEqual(regla);
  expect(datos).toMatchObject({ vigenteDesde: previa.vigenteDesde, establecimientoIds: [] });
  expect(datos.vigenteHasta).toBe(previa.vigenteHasta);
});

it('el último día se incluye: la API recibe el siguiente a medianoche de Lima', async () => {
  const formulario = crearFormulario();
  await llenar(formulario, promocion('MARCA', { marcaIds: ['a'] }), opciones);
  expect(formulario.controls.vigenteHasta.value).toBe('2026-12-31');
  formulario.patchValue({ vigenteDesde: '2026-12-01', vigenteHasta: '2026-12-24' });
  const { vigenteDesde, vigenteHasta } = leer(formulario, null);
  expect(new Date(vigenteDesde).toISOString()).toBe('2026-12-01T05:00:00.000Z');
  expect(new Date(vigenteHasta).toISOString()).toBe('2026-12-25T05:00:00.000Z');
  formulario.patchValue({ vigenteHasta: '2026-11-30' });
  expect(formulario.hasError('periodo')).toBe(true);
});

it('solo se validan los campos del tipo elegido y los establecimientos, si no son todos', () => {
  const formulario = crearFormulario();
  const { tipo, regla, todosEstablecimientos, establecimientoIds } = formulario.controls;
  tipo.setValue('MARCA');
  ajustar(formulario);
  expect(regla.controls.productoId.disabled).toBe(true);
  expect(regla.controls.marcaIds.enabled).toBe(true);
  expect(establecimientoIds.disabled).toBe(true);
  todosEstablecimientos.setValue(false);
  ajustar(formulario);
  expect(establecimientoIds.invalid).toBe(true);
});

it.each<[TipoPromocion, object, string]>([
  ['VOLUMEN', { cantidadMinimaBase: '10.000' }, '10 o más en el mismo pedido'],
  ['COMBO', { requiereProductos: ['a'] }, 'el pedido incluye el otro producto del combo'],
  [
    'COMBO',
    { requiereProductos: ['a', 'b'], requiereTodos: true },
    'el pedido incluye todos los otros productos del combo',
  ],
  ['MARCA', {}, 'sin cantidad mínima'],
])('condición de %s', (tipo, regla, texto) => {
  expect(condicion({ tipo, regla })).toBe(texto);
});

it('beneficio en porcentaje o en soles', () => {
  expect(textoBeneficio({ tipo: 'PORCENTAJE', valor: '5.00' })).toBe('−5 %');
  expect(textoBeneficio({ tipo: 'MONTO_UNITARIO', valor: '2' })).toContain('2.00 por unidad base');
});
