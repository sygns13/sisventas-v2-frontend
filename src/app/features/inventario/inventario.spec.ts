import { TestBed } from '@angular/core/testing';
import { CombinedGraphQLErrors } from '@apollo/client';
import { of, throwError } from 'rxjs';
import { ConteoInicialService } from '@api/inventario/conteo-inicial/conteo-inicial.service';
import { LotesService } from '@api/inventario/lotes/lotes.service';
import { MovimientosService } from '@api/inventario/movimientos/movimientos.service';
import { ErrorApi } from '../../core/http/errores';
import { abrirPantalla, Datos } from '../../pruebas/pantalla-falsa';
import { Almacenes } from './almacenes';
import { ConteoInicial } from './conteo-inicial';
import { Inventario } from './inventario';
import { Kardex } from './kardex';
import { Lotes } from './lotes';
import { Transferencias } from './transferencias';

const MIO = { id: 'e1', nombre: 'Central' };
const OTRO = { id: 'e2', nombre: 'Tienda' };
const PRODUCTO = { id: 'p1', nombre: 'Tóner', codigo: 'TON' };
const PERMISOS = ['inventario:leer', 'inventario:movimientos', 'inventario:costos'];
const pagina = (items: object[] = []) => ({ items, total: items.length, pagina: 0, tamano: 20 });
const lote = (id: string, extra: object = {}) => ({
  id,
  codigo: `L-${id}`,
  producto: PRODUCTO,
  establecimiento: MIO,
  fechaIngreso: '2026-10-05',
  fechaVencimiento: null,
  situacion: 'VIGENTE',
  fisicoBase: '5',
  reservadoBase: '0',
  orden: 1,
  activo: true,
  version: 3,
  ...extra,
});

const DATOS: Datos = {
  Inventario_Contexto: {
    estadoInventario: 'INICIALIZANDO',
    establecimientos: [
      { ...MIO, activo: true },
      { ...OTRO, activo: true },
      { id: 'e3', nombre: 'Depósito', activo: false },
    ],
    categorias: [],
    marcas: [],
  },
  Inventario_Listado: {
    inventario: pagina([
      {
        producto: PRODUCTO,
        fisicoBase: '5',
        reservadoBase: '0',
        disponibleBase: '5',
        minimo: '10',
        estado: 'BAJO',
      },
    ]),
    conteosPorEstado: { todos: 1, bajo: 1, agotado: 0 },
  },
  Inventario_Hoy: { movimientosHoy: pagina() },
  Inventario_Lotes: { lotes: pagina([lote('1'), lote('2')]) },
  Inventario_Kardex: { movimientos: pagina() },
  Inventario_Transferencias: { transferencias: pagina() },
  Inventario_Producto: {
    producto: {
      id: 'p1',
      controlaLotes: false,
      unidades: [
        { id: 'u1', esBase: true, unidadMedida: { nombre: 'Unidad', abreviatura: 'und' } },
      ],
      existencias: { fisicoBase: '5', disponibleBase: '4' },
    },
    activos: pagina(),
    inactivos: pagina(),
  },
  Inventario_Conteo: {
    conteoInicial: {
      establecimientos: [
        {
          establecimiento: MIO,
          cerrado: false,
          cerradoEn: null,
          contados: 0,
          porContar: 1,
          totalAvisos: 1,
          avisos: [{ producto: PRODUCTO, motivo: 'SIN_CONTAR' }],
        },
        {
          establecimiento: OTRO,
          cerrado: false,
          cerradoEn: null,
          contados: 0,
          porContar: 1,
          totalAvisos: 0,
          avisos: [],
        },
      ],
    },
  },
};

const abrir = (
  componente: Parameters<typeof abrirPantalla>[0],
  servicios: readonly { provide: unknown; useValue: unknown }[] = [],
  opciones: object = {},
) =>
  abrirPantalla(componente, {
    datos: DATOS,
    servicios: [Almacenes, ...servicios],
    permisos: PERMISOS,
    establecimientos: [MIO],
    ...opciones,
  });
const lecturas = ({ consultas }: Awaited<ReturnType<typeof abrir>>, nombre: string) =>
  consultas.mock.calls.filter(([c]) => c.query.definitions[0]?.name?.value === nombre);

it('el stock es el del establecimiento en uso y se relee una vez por grupo de avisos', async () => {
  const pantalla = await abrir(Inventario);
  expect(pantalla.raiz.textContent).toContain('Stock bajo');
  const antes = lecturas(pantalla, 'Inventario_Listado');
  expect(antes.at(-1)?.[0].variables).toMatchObject({ establecimientoId: 'e1' });
  for (let i = 0; i < 3; i++) pantalla.avisos.next({});
  await vi.waitFor(() => {
    expect(lecturas(pantalla, 'Inventario_Listado')).toHaveLength(antes.length + 1);
  });
});

it('sin establecimientos asignados, solo Reportes los ve todos, para leer', async () => {
  const { raiz } = await abrir(Inventario, [], { establecimientos: [], leeTodos: true });
  const almacenes = [
    ...(raiz.querySelector('sv-selector-almacen')?.querySelectorAll('option') ?? []),
  ];
  expect(almacenes.map((o) => o.textContent.trim())).toEqual(['Central', 'Tienda']);
  expect(raiz.textContent).not.toContain('Registrar movimiento');
});

it('sin establecimientos asignados, los demás roles ven un aviso y no se consulta nada', async () => {
  const pantalla = await abrir(Inventario, [], { establecimientos: [] });
  const { raiz } = pantalla;
  expect(raiz.querySelector('sv-selector-almacen')?.textContent).toContain(
    'Sin establecimiento asignado',
  );
  expect(raiz.querySelector('sv-selector-almacen option')).toBeNull();
  expect(raiz.textContent).not.toContain('Registrar movimiento');
  expect(lecturas(pantalla, 'Inventario_Listado')).toHaveLength(0);
  expect(lecturas(pantalla, 'Inventario_Hoy')).toHaveLength(0);
});

it('si el servicio no permite el almacén, se ve su mensaje en la pantalla y en la línea', async () => {
  const message = 'No tiene asignado ese establecimiento.';
  const prohibido = new CombinedGraphQLErrors({
    data: null,
    errors: [{ message, extensions: { code: 'FORBIDDEN' } }],
  });
  const quitado = await abrir(Inventario, [], {
    datos: { ...DATOS, Inventario_Listado: prohibido },
  });
  expect(quitado.raiz.querySelector('sv-fallo-carga')?.textContent).toContain(message);

  TestBed.resetTestingModule();
  const { pulsar } = await abrir(ConteoInicial, [], {
    datos: { ...DATOS, Inventario_Producto: prohibido },
  });
  await pulsar('Contar estos productos');
  expect(document.querySelector('sv-linea-movimiento sv-fallo-carga')?.textContent).toContain(
    message,
  );
});

it('un conteo se reintenta con la misma clave y un rechazo del servidor va a su línea', async () => {
  const registrarAjuste = vi
    .fn()
    .mockReturnValueOnce(throwError(() => new ErrorApi({ title: 'Sin servicio', status: 503 })))
    .mockReturnValueOnce(
      throwError(
        () =>
          new ErrorApi({
            title: 'Revisa',
            status: 422,
            errors: { 'lineas[0].cantidadContada': ['No admite decimales.'] },
          }),
      ),
    )
    .mockReturnValue(of({}));
  const { pulsar, escribir } = await abrir(ConteoInicial, [
    { provide: MovimientosService, useValue: { registrarAjuste } },
  ]);
  await pulsar('Contar estos productos');
  expect(document.body.textContent).toContain('En el sistema: 5 und');
  await pulsar('Registrar');
  expect(registrarAjuste).not.toHaveBeenCalled();

  await escribir('Cantidad contada', '0');
  await pulsar('Registrar');
  await pulsar('Registrar');
  const [primero, segundo] = registrarAjuste.mock.calls as [object, object][];
  expect(primero?.[0]).toEqual({
    establecimientoId: 'e1',
    inicial: true,
    motivoCodigo: 'CONTEO',
    motivo: null,
    lineas: [{ productoId: 'p1', productoUnidadId: 'u1', loteId: null, cantidadContada: '0' }],
  });
  expect(segundo?.[1]).toEqual(primero?.[1]);
  expect(document.body.textContent).toContain('No admite decimales.');
  await escribir('Cantidad contada', '4');
  await pulsar('Registrar');
  expect(registrarAjuste).toHaveBeenCalledTimes(3);
});

it('finalizar con avisos pide confirmar; solo en los establecimientos propios', async () => {
  const cerrarConteoInicial = vi
    .fn()
    .mockReturnValueOnce(
      throwError(() => new ErrorApi({ title: 'Conteo por revisar', status: 409, totalAvisos: 7 })),
    )
    .mockReturnValue(of({}));
  const { raiz, pulsar } = await abrir(ConteoInicial, [
    { provide: ConteoInicialService, useValue: { cerrarConteoInicial } },
  ]);
  expect(raiz.querySelector('[aria-label="Finalizar conteo de Tienda"]')).toBeNull();
  await pulsar('Finalizar conteo de Central');
  expect(document.body.textContent).toContain('Quedan 7 por contar');
  await pulsar('Finalizar de todos modos');
  expect(cerrarConteoInicial.mock.calls).toEqual([
    ['e1', { aceptarAvisos: false }],
    ['e1', { aceptarAvisos: true }],
  ]);
});

it('un avance que no se pudo leer no se confunde con un conteo terminado', async () => {
  const { raiz } = await abrir(ConteoInicial, [], {
    datos: { ...DATOS, Inventario_Conteo: { conteoInicial: null } },
  });
  expect(raiz.textContent).not.toContain('No hay un conteo inicial en curso');
  expect(raiz.querySelector('sv-fallo-carga')).not.toBeNull();
});

it('un lote se edita con su versión; si cambió, se relee y se avisa', async () => {
  const modificarLote = vi
    .fn()
    .mockReturnValue(throwError(() => new ErrorApi({ title: 'Otra versión', status: 412 })));
  const pantalla = await abrir(Lotes, [{ provide: LotesService, useValue: { modificarLote } }]);
  await pantalla.pulsar('Editar L-1');
  await pantalla.escribir('Código', ' L-9 ');
  const antes = lecturas(pantalla, 'Inventario_Lotes').length;
  await pantalla.pulsar('Guardar');
  expect(modificarLote).toHaveBeenCalledWith(
    '1',
    { codigo: 'L-9', fechaVencimiento: null },
    { headers: { 'If-Match': '"3"' } },
  );
  expect(pantalla.raiz.textContent).toContain('Otro usuario modificó este registro');
  expect(lecturas(pantalla, 'Inventario_Lotes')).toHaveLength(antes + 1);
});

it('ordenar envía todos los lotes activos; desactivar, el elegido', async () => {
  const ordenarLotes = vi.fn(() => of({}));
  const desactivarLote = vi.fn(() => of({}));
  const { pulsar } = await abrir(Lotes, [
    { provide: LotesService, useValue: { ordenarLotes, desactivarLote } },
  ]);
  await pulsar('Ordenar los lotes');
  await pulsar('Bajar L-1');
  await pulsar('Guardar');
  expect(ordenarLotes).toHaveBeenCalledWith({
    productoId: 'p1',
    establecimientoId: 'e1',
    loteIds: ['2', '1'],
  });
  await pulsar('Desactivar L-2');
  expect(desactivarLote).toHaveBeenCalledWith('2');
});

it('kardex y transferencias: sin costos si no hay permiso; sin consultar un rango inválido', async () => {
  const kardex = await abrir(Kardex, [], { permisos: ['inventario:leer'] });
  expect(kardex.raiz.textContent).not.toContain('Costo unitario');
  const antes = lecturas(kardex, 'Inventario_Kardex').length;
  const [desde] = kardex.raiz.querySelectorAll<HTMLInputElement>('input[type=date]');
  if (!desde) throw new Error('sin fecha');
  desde.value = '2020-01-01';
  desde.dispatchEvent(new Event('change'));
  await kardex.asentar();
  expect(kardex.raiz.textContent).toContain('El rango máximo es de un año.');
  expect(lecturas(kardex, 'Inventario_Kardex')).toHaveLength(antes);
});

it('una transferencia nueva sale del almacén elegido hacia cualquier otro, también inactivo', async () => {
  const { pulsar } = await abrir(Transferencias);
  await pulsar('Nueva transferencia');
  const destino = [...document.querySelectorAll('select')].find((s) =>
    s.textContent.includes('Elige el destino'),
  );
  expect([...(destino?.options ?? [])].map((o) => o.textContent.trim())).toEqual([
    'Elige el destino',
    'Tienda',
    'Depósito (Inactivo)',
  ]);
});
