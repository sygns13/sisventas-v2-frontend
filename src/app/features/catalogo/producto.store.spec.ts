import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { of, throwError } from 'rxjs';
import { ProductosService } from '@api/catalogo/productos/productos.service';
import { ItemsService } from '@api/precios/items/items.service';
import { Apollo } from 'apollo-angular';
import { ErrorApi } from '../../core/http/errores';
import { Permisos } from '../../core/sesion/permisos';
import { elegirBase, filaUnidad, leerDatos, leerUnidades } from './producto.formulario';
import { ProductoStore } from './producto.store';

const UND = { id: 'und', nombre: 'Unidad' };
const CAJA = { id: 'cja', nombre: 'Caja' };
const LISTA = { id: 'l1', nombre: 'General', incluyeImpuesto: false, predeterminada: true };

const detalle = () => ({
  id: 'p1',
  codigo: 'A1',
  nombre: 'Papel',
  descripcion: null,
  categoria: { id: 'c1', nombre: 'Papelería' },
  marca: null,
  presentacion: null,
  afectacionIgv: { codigo: '10' },
  codigoTasa: null,
  icbper: false,
  isc: null,
  codigoProductoSunat: null,
  controlaLotes: false,
  stockMinimo: null,
  ubicacion: null,
  activo: true,
  version: 4,
  unidades: [
    { id: 'u2', factor: '12', esBase: false, codigoBarras: null, unidadMedida: CAJA },
    { id: 'u1', factor: '1', esBase: true, codigoBarras: '775', unidadMedida: UND },
  ],
});
const precio = (valorUnitario: string, derivado = false) => ({
  valorUnitario,
  precioConImpuesto: '11.8',
  derivado,
});

const permisos = signal<readonly string[]>([]);
const productos = {
  crearProducto: vi.fn(),
  modificarProducto: vi.fn(),
  reemplazarUnidadesProducto: vi.fn(),
  activarProducto: vi.fn(),
  desactivarProducto: vi.fn(),
};
const items = { guardarItems: vi.fn() };
const consulta = vi.fn();

const guardado = (version: number) => ({
  id: 'p1',
  version,
  unidades: [
    { id: 'u1', unidadMedidaId: 'und' },
    { id: 'u2', unidadMedidaId: 'cja' },
  ],
});
const respuestas = (documento: { definitions: readonly { name?: { value: string } }[] }) => {
  switch (documento.definitions[0]?.name?.value) {
    case 'Producto_Opciones':
      return { afectacionesIgv: [], tasasImpuesto: [], listasPrecios: [LISTA] };
    case 'Producto_Detalle':
      return { producto: detalle() };
    default:
      return {
        producto: {
          id: 'p1',
          unidades: [
            { id: 'u1', precio: precio('10') },
            { id: 'u2', precio: precio('120', true) },
          ],
        },
      };
  }
};

const asentar = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((listo) => setTimeout(listo));
    TestBed.tick();
  }
};

async function crear(id?: string): Promise<ProductoStore> {
  TestBed.configureTestingModule({
    providers: [
      ProductoStore,
      { provide: ProductosService, useValue: productos },
      { provide: ItemsService, useValue: items },
      { provide: Apollo, useValue: { query: consulta } },
      { provide: Location, useValue: { replaceState: vi.fn() } },
      { provide: Permisos, useValue: { puede: (p: string) => permisos().includes(p) } },
    ],
  });
  const store = TestBed.inject(ProductoStore);
  if (id) store.id.set(id);
  await asentar();
  return store;
}

beforeEach(() => {
  vi.resetAllMocks();
  permisos.set(['catalogo:editar', 'precios:editar']);
  consulta.mockImplementation(({ query }: { query: Parameters<typeof respuestas>[0] }) =>
    of({ data: respuestas(query) }),
  );
  productos.crearProducto.mockReturnValue(of(guardado(1)));
  productos.modificarProducto.mockReturnValue(of(guardado(5)));
  productos.reemplazarUnidadesProducto.mockReturnValue(of(guardado(6)));
  items.guardarItems.mockReturnValue(of(null));
});

function llenarNuevo({ formulario }: ProductoStore) {
  formulario.controls.unidades.push(filaUnidad());
  formulario.patchValue({
    codigo: ' A1 ',
    nombre: 'Papel',
    categoriaId: { id: 'c1', nombre: 'Papelería' },
    unidades: [
      { unidadMedidaId: UND, valor: '10' },
      { unidadMedidaId: CAJA, factor: '12', valor: '100' },
    ],
  });
}

const errorApi = (status: number, errors?: Record<string, string[]>) =>
  throwError(() => new ErrorApi({ title: 'x', status, errors }));

it('crea el producto con sus unidades y luego sus precios', async () => {
  const store = await crear();
  llenarNuevo(store);
  expect(await store.guardar()).toBe(true);
  const [cuerpo] = productos.crearProducto.mock.calls[0] as [Record<string, unknown>];
  expect(cuerpo).toMatchObject({
    codigo: 'A1',
    categoriaId: 'c1',
    isc: null,
    unidades: [
      { unidadMedidaId: 'und', factor: '1', esBase: true },
      { unidadMedidaId: 'cja', factor: '12', esBase: false },
    ],
  });
  expect(items.guardarItems).toHaveBeenCalledWith('l1', {
    items: [
      { productoId: 'p1', productoUnidadId: 'u1', valor: '10' },
      { productoId: 'p1', productoUnidadId: 'u2', valor: '100' },
    ],
  });
  expect(store.guardado()).toBe(true);
});

it('si fallan los precios, avisa, los conserva y al reintentar no crea otro producto', async () => {
  const store = await crear();
  llenarNuevo(store);
  store.formulario.controls.unidades.at(0).controls.valor.setValue('');
  items.guardarItems.mockReturnValueOnce(errorApi(422, { 'items[0].valor': ['Muy alto'] }));
  expect(await store.guardar()).toBe(false);
  expect(store.sinPrecio()).toBe(true);
  // items[0] era el precio de la segunda unidad
  const { valor } = store.formulario.controls.unidades.at(1).controls;
  expect(valor.errors).toEqual({ servidor: ['Muy alto'] });
  await asentar();
  expect(valor.value).toBe('100');

  valor.setValue('90');
  expect(await store.guardar()).toBe(true);
  expect(productos.crearProducto).toHaveBeenCalledTimes(1);
  expect(productos.modificarProducto).not.toHaveBeenCalled();
  expect(items.guardarItems).toHaveBeenLastCalledWith('l1', {
    items: [{ productoId: 'p1', productoUnidadId: 'u2', valor: '90' }],
  });
  expect(store.sinPrecio()).toBe(false);
});

it('al editar envía solo lo que cambió, con la versión que devuelve cada paso', async () => {
  const store = await crear('p1');
  const { unidades } = store.formulario.controls;
  expect(unidades.at(0).controls.esBase.value).toBe(true); // la base va primero
  expect(unidades.at(0).controls.valor.value).toBe('10');
  expect(unidades.at(1).controls.valor.value).toBe(''); // el derivado no es suyo

  expect(await store.guardar()).toBe(true);
  expect(productos.modificarProducto).not.toHaveBeenCalled();
  expect(items.guardarItems).not.toHaveBeenCalled();

  store.formulario.controls.nombre.setValue('Papel A4');
  unidades.at(1).controls.factor.setValue('24');
  expect(await store.guardar()).toBe(true);
  const [, , opciones] = productos.modificarProducto.mock.calls[0] as [unknown, unknown, object];
  expect(JSON.stringify(opciones)).toContain('4');
  const [, , segundas] = productos.reemplazarUnidadesProducto.mock.calls[0] as [
    unknown,
    unknown,
    object,
  ];
  expect(JSON.stringify(segundas)).toContain('5');
});

it('un precio vaciado no se da por guardado', async () => {
  const store = await crear('p1');
  const { valor } = store.formulario.controls.unidades.at(0).controls;
  valor.setValue('');
  expect(await store.guardar()).toBe(false);
  expect(valor.hasError('servidor')).toBe(true);
  expect(items.guardarItems).not.toHaveBeenCalled();
});

it('un 412 vuelve a leer el producto', async () => {
  const store = await crear('p1');
  store.formulario.controls.nombre.setValue('Otro');
  productos.modificarProducto.mockReturnValueOnce(errorApi(412));
  expect(await store.guardar()).toBe(false);
  await asentar();
  expect(store.formulario.controls.nombre.value).toBe('Papel');
  expect(store.comando.rechazo()?.problema.status).toBe(412);
});

it('sin permiso de precios no los envía; sin el de catálogo, todo es de solo lectura', async () => {
  permisos.set(['catalogo:editar']);
  let store = await crear('p1');
  expect(store.formulario.controls.unidades.at(0).controls.valor.disabled).toBe(true);
  expect(store.formulario.controls.nombre.enabled).toBe(true);

  TestBed.resetTestingModule();
  permisos.set([]);
  store = await crear('p1');
  expect(store.formulario.disabled).toBe(true);
});

it('activa o desactiva según su estado', async () => {
  productos.desactivarProducto.mockReturnValue(of(null));
  const store = await crear('p1');
  await store.alternarActivo();
  expect(productos.desactivarProducto).toHaveBeenCalledWith('p1');
});

describe('formulario', () => {
  it.each([
    ['', null],
    ['01', { sistema: '01', tasa: '10' }],
    ['02', { sistema: '02', monto: '0.5' }],
    ['03', { sistema: '03', tasa: '10', precioSugerido: '8' }],
  ])('ISC %s envía solo sus datos', async (sistema, esperado) => {
    const store = await crear();
    const { isc } = store.formulario.controls;
    isc.patchValue({ sistema, tasa: '10', monto: '0.5', precioSugerido: '8' });
    store.ajustarImpuestos();
    expect(leerDatos(store.formulario).isc).toEqual(esperado);
  });

  it('solo un producto gravado lleva tasa propia', async () => {
    const store = await crear();
    const { afectacionIgv, codigoTasa } = store.formulario.controls;
    codigoTasa.setValue('IGV');
    expect(leerDatos(store.formulario).codigoTasa).toBe('IGV');
    afectacionIgv.setValue('20');
    store.ajustarImpuestos();
    expect(codigoTasa.disabled).toBe(true);
    expect(leerDatos(store.formulario).codigoTasa).toBeNull();
  });

  it('elegir otra base deja una sola, con factor 1', async () => {
    const store = await crear();
    llenarNuevo(store);
    elegirBase(store.formulario, 1);
    expect(leerUnidades(store.formulario).map(({ esBase, factor }) => [esBase, factor])).toEqual([
      [false, '1'],
      [true, '1'],
    ]);
  });
});
