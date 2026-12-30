import { of, throwError } from 'rxjs';
import { ItemsService } from '@api/precios/items/items.service';
import { ListasService } from '@api/precios/listas/listas.service';
import { PoliticaDescuentoService } from '@api/precios/politica-descuento/politica-descuento.service';
import { PromocionesService } from '@api/precios/promociones/promociones.service';
import { ErrorApi } from '../../core/http/errores';
import { abrirPantalla } from '../../pruebas/pantalla-falsa';
import { ItemsLista } from './items-lista';
import { Listas } from './listas';
import { PoliticaDescuento } from './politica-descuento';
import { Promociones } from './promociones';

const lista = {
  id: 'l1',
  nombre: 'General',
  moneda: 'PEN',
  incluyeImpuesto: false,
  predeterminada: true,
  derivarPorFactor: false,
  redondeoDerivado: 'HALF_UP_2',
  vigenteDesde: '2026-01-01',
  vigenteHasta: null,
  establecimientoIds: ['e1'],
  activo: true,
  version: 3,
};
const establecimientos = [
  { id: 'e1', nombre: 'Tienda Centro', activo: true },
  { id: 'e2', nombre: 'Cerrada', activo: false },
];
const api = {
  crearLista: vi.fn(),
  modificarLista: vi.fn(),
  activarLista: vi.fn(),
  desactivarLista: vi.fn(),
  predeterminarLista: vi.fn(),
  guardarItems: vi.fn(),
  quitarItem: vi.fn(),
  guardarPoliticaDescuento: vi.fn(),
  crearPromocion: vi.fn(),
  modificarPromocion: vi.fn(),
  pausarPromocion: vi.fn(),
  reanudarPromocion: vi.fn(),
};
const servicios = [ListasService, ItemsService, PoliticaDescuentoService, PromocionesService].map(
  (provide) => ({ provide, useValue: api }),
);
const rechazo = (status: number, errors?: Record<string, string[]>) =>
  throwError(() => new ErrorApi({ title: 'Rechazado', status, errors }));

beforeEach(() => {
  vi.resetAllMocks();
  for (const comando of Object.values(api)) comando.mockReturnValue(of(null));
});

describe('listas', () => {
  const segunda = { ...lista, id: 'l2', nombre: 'Mayorista', predeterminada: false };
  const abrir = () =>
    abrirPantalla(Listas, {
      datos: { Precios_Listas: { listasPrecios: [lista, segunda], establecimientos } },
      servicios,
    });

  it('edita conservando lo que no se tocó', async () => {
    const p = await abrir();
    expect(p.raiz.textContent).toContain('Tienda Centro');
    await p.pulsar('Editar General');
    await p.escribir('Hasta', '2026-12-31');
    await p.pulsar('Guardar');
    const [id, datos] = api.modificarLista.mock.calls[0] as [string, object];
    expect(id).toBe('l1');
    expect(datos).toEqual({
      nombre: 'General',
      incluyeImpuesto: false,
      derivarPorFactor: false,
      redondeoDerivado: 'HALF_UP_2',
      vigenteDesde: '2026-01-01',
      vigenteHasta: '2026-12-31',
      establecimientoIds: ['e1'],
    });
  });

  it('predetermina y desactiva; la predeterminada no ofrece ninguna de las dos', async () => {
    const p = await abrir();
    await p.pulsar('Predeterminar Mayorista');
    expect(api.predeterminarLista).toHaveBeenCalledWith('l2');
    await p.pulsar('Desactivar Mayorista');
    expect(api.desactivarLista).toHaveBeenCalledWith('l2');
    await expect(p.pulsar('Desactivar General')).rejects.toThrow();
  });
});

describe('precios de una lista', () => {
  const item = (n: number, valor: string) => ({
    id: `i${n}`,
    valor,
    valorUnitario: valor,
    precioConImpuesto: '11.8',
    producto: { id: `p${n}`, codigo: `C${n}`, nombre: `Producto ${n}` },
    productoUnidad: { id: `u${n}`, unidadMedida: { id: 'm', nombre: 'Unidad' } },
  });
  let items = [item(1, '10'), item(2, '20')];
  const abrir = () =>
    abrirPantalla(ItemsLista, {
      datos: {
        Precios_Items: () => ({
          listasPrecios: [lista],
          itemsLista: { total: 2, items },
          categorias: { items: [] },
        }),
      },
      servicios,
      entradas: { id: 'l1' },
    });
  const valor = (n: number) =>
    [...document.querySelectorAll<HTMLInputElement>('td sv-campo-numerico input')][n - 1]?.value;

  beforeEach(() => {
    items = [item(1, '10'), item(2, '20')];
  });

  it('guarda solo los precios cambiados y luego muestra los del servidor', async () => {
    const p = await abrir();
    await p.escribir('Precio de Producto 2', '25.5');
    expect(p.raiz.textContent).toContain('Sin guardar: 1');
    items = [item(1, '10'), item(2, '25.5')];
    await p.pulsar('Guardar cambios');
    expect(api.guardarItems).toHaveBeenCalledWith('l1', {
      items: [{ productoId: 'p2', productoUnidadId: 'u2', valor: '25.5' }],
    });
    expect(p.raiz.textContent).not.toContain('Sin guardar');
    expect(valor(2)).toBe('25.50');

    // Otra lectura trae el precio que puso otro usuario
    items = [item(1, '11'), item(2, '30')];
    await p.pulsar('Quitar el precio de Producto 1');
    expect(api.quitarItem).toHaveBeenCalledWith('l1', 'i1');
    expect([valor(1), valor(2)]).toEqual(['11.00', '30.00']);
  });

  it('un 422 marca la celda y no pierde lo escrito', async () => {
    const p = await abrir();
    await p.escribir('Precio de Producto 2', '0');
    api.guardarItems.mockReturnValueOnce(rechazo(422, { 'items[0].valor': ['Muy bajo'] }));
    await p.pulsar('Guardar cambios');
    expect(p.raiz.querySelector('td sv-campo .error:not(:empty)')?.textContent).toBe('Muy bajo');
    expect(p.raiz.textContent).toContain('con errores: 1');
    expect(valor(2)).toMatch(/^0/);
  });

  it('un precio mal escrito no se envía', async () => {
    const p = await abrir();
    await p.escribir('Precio de Producto 1', '1,5');
    await p.pulsar('Guardar cambios');
    expect(api.guardarItems).not.toHaveBeenCalled();
  });
});

it('descuento manual: envía los seis roles aunque solo se editen los que venden', async () => {
  const politicaDescuento = [
    { rol: 'empresa-owner', topePorcentaje: null },
    { rol: 'vendedor', topePorcentaje: '10' },
    { rol: 'almacenero', topePorcentaje: '3' },
  ];
  const p = await abrirPantalla(PoliticaDescuento, {
    datos: { Precios_Politica: { politicaDescuento } },
    servicios,
  });
  expect(p.raiz.textContent).not.toContain('almacenero');
  await p.escribir('Vendedor', '120');
  await p.pulsar('Guardar');
  expect(api.guardarPoliticaDescuento).not.toHaveBeenCalled();
  await p.escribir('Vendedor', '12.5');
  await p.pulsar('Guardar');
  expect(api.guardarPoliticaDescuento).toHaveBeenCalledWith({
    topes: [
      { rol: 'empresa-owner', topePorcentaje: null },
      { rol: 'vendedor', topePorcentaje: '12.5' },
      { rol: 'almacenero', topePorcentaje: '3' },
    ],
  });
});

describe('promociones', () => {
  const promocion = {
    id: 'pr1',
    nombre: 'Volumen',
    tipo: 'VOLUMEN',
    aplicaA: 'Papel',
    regla: { productoId: 'p1', cantidadMinimaBase: '10' },
    beneficio: { tipo: 'PORCENTAJE', valor: '5' },
    vigenteDesde: '2026-11-01T05:00:00Z',
    vigenteHasta: '2027-01-01T05:00:00Z',
    todosEstablecimientos: true,
    establecimientoIds: [],
    estado: 'ACTIVA',
    version: 2,
  };
  const simulacion = {
    incluyeImpuesto: false,
    precioLista: '92',
    cantidad: '10',
    promocion,
    descuento: '46',
    subtotal: '874',
    isc: '0',
    tasaIgv: '18',
    igv: '157.32',
    icbper: '0',
    total: '1031.32',
  };
  const abrir = (permisos?: string[]) =>
    abrirPantalla(Promociones, {
      datos: {
        Promociones_Listado: { promociones: [promocion], establecimientos },
        Productos_Elegido: ({ id }: { id: string }) => ({
          producto: {
            id,
            codigo: 'A',
            nombre: 'Papel',
            unidades: [{ id: 'u1', factor: '1', esBase: true, unidadMedida: { nombre: 'Caja' } }],
            promocionVigente: promocion,
          },
        }),
        Promociones_Simular: { simular: simulacion },
      },
      servicios,
      ...(permisos && { permisos }),
    });

  it('al guardar, el simulador muestra el caso que cumple la promoción', async () => {
    const p = await abrir();
    await p.pulsar('Volumen');
    await p.pulsar('Guardar');
    expect(api.modificarPromocion).toHaveBeenCalledTimes(1);
    await new Promise((listo) => setTimeout(listo, 300)); // espera de la cantidad
    await p.asentar();
    const simulado = p.consultas.mock.calls.at(-1)?.[0].variables;
    expect(simulado).toMatchObject({
      datos: { productoId: 'p1', productoUnidadId: 'u1', cantidad: '10' },
    });
    expect(p.raiz.querySelector('aside')?.textContent).toMatch(/Cumple: 10 o más.*1,031\.32/s);
  });

  it('pausa desde el diálogo', async () => {
    const p = await abrir();
    await p.pulsar('Volumen');
    await p.pulsar('Pausar');
    expect(api.pausarPromocion).toHaveBeenCalledWith('pr1');
  });

  it('un 412 cierra el diálogo y avisa en la página', async () => {
    const p = await abrir();
    await p.pulsar('Volumen');
    api.modificarPromocion.mockReturnValueOnce(rechazo(412));
    await p.pulsar('Guardar');
    expect(p.raiz.querySelector('sv-resumen-problema')?.textContent).toContain('Otro usuario');
  });

  it('sin permiso no se crea ni se edita', async () => {
    const p = await abrir([]);
    await expect(p.pulsar('Nueva promoción')).rejects.toThrow();
    await expect(p.pulsar('Volumen')).rejects.toThrow();
  });
});
