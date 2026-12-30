import { of, throwError } from 'rxjs';
import { ClientesService } from '@api/clientes/clientes/clientes.service';
import { CondicionSunatService } from '@api/clientes/condicion-sunat/condicion-sunat.service';
import { CreditoService } from '@api/clientes/credito/credito.service';
import { ErrorApi } from '../../core/http/errores';
import { abrirPantalla } from '../../pruebas/pantalla-falsa';
import { AltaCliente } from './alta-cliente';
import { Clientes } from './clientes';
import { contribuyente, estadoCredito, notaCredito, porcentajeUsado } from './presentacion';

const RUC = '20131312955';
const credito = {
  linea: '1000',
  usado: '250',
  disponible: '750',
  bloqueado: false,
  bloqueoManual: false,
  motivoBloqueo: null,
};
const andina = {
  id: 'c1',
  tipoDocumento: { codigo: '6', abreviatura: 'RUC' },
  numeroDocumento: RUC,
  nombre: 'Comercial Andina',
  nombreComercial: 'Andina',
  direccion: 'Av. Grau 123',
  ubigeo: '150101',
  correos: ['a@x.test', 'b@x.test'],
  telefono: null,
  esClientesVarios: false,
  condicionSunat: 'HABIDO',
  estadoContribuyente: 'ACTIVO',
  condicionConsultadaEn: '2026-12-22T15:04:05Z',
  credito,
  activo: true,
  version: 7,
};
const varios = {
  ...andina,
  id: 'c0',
  nombre: 'Clientes varios',
  tipoDocumento: { codigo: '0', abreviatura: 'X' },
  numeroDocumento: '-',
  esClientesVarios: true,
  condicionSunat: 'NO_APLICA',
};
const api = {
  crearCliente: vi.fn(),
  modificarCliente: vi.fn(),
  activarCliente: vi.fn(),
  desactivarCliente: vi.fn(),
  asignarCredito: vi.fn(),
  registrarCondicionSunat: vi.fn(),
  actualizarCondicionSunat: vi.fn(),
  consultarContribuyente: vi.fn(),
};
const servicios = [ClientesService, CreditoService, CondicionSunatService].map((provide) => ({
  provide,
  useValue: api,
}));
const datos = {
  Clientes_Listado: { clientes: { total: 2, items: [andina, varios] } },
  Clientes_Detalle: ({ id }: Record<string, unknown>) => ({
    cliente: [andina, varios].find((c) => c.id === id) ?? { ...andina, id },
  }),
  Clientes_TiposDocumento: {
    tiposDocumentoIdentidad: ['0', '1', '6'].map((codigo) => ({
      codigo,
      abreviatura: { 0: 'NO DOM.', 1: 'DNI', 6: 'RUC' }[codigo],
      longitudMin: null,
      longitudMax: null,
      soloDigitos: false,
    })),
  },
};
const abrir = (permisos?: string[]) =>
  abrirPantalla(Clientes, { datos, servicios, ...(permisos && { permisos }) });
const rechazo = (problema: object) => throwError(() => new ErrorApi(problema));
const alerta = () => document.querySelector('[role=alert]')?.textContent ?? '';

beforeEach(() => {
  vi.resetAllMocks();
  for (const comando of Object.values(api)) comando.mockReturnValue(of({}));
  for (const comando of [api.modificarCliente, api.asignarCredito, api.registrarCondicionSunat]) {
    comando.mockReturnValue(of({ id: 'c1', version: 8, nombreComercial: 'Andina' }));
  }
  api.crearCliente.mockReturnValue(of({ id: 'c9', version: 1, nombreComercial: null }));
});
afterEach(() => vi.useRealTimers());

it('al editar envía solo lo que cambió, y conserva lo que el diálogo no muestra', async () => {
  const p = await abrir();
  await p.pulsar('Editar datos');
  await p.escribir('Teléfono', '999');
  await p.pulsar('Quitar correo 2');
  await p.pulsar('Guardar');
  expect(api.modificarCliente).toHaveBeenCalledExactlyOnceWith(
    'c1',
    {
      tipoDocumento: '6',
      numeroDocumento: RUC,
      nombre: 'Comercial Andina',
      nombreComercial: 'Andina',
      direccion: 'Av. Grau 123',
      ubigeo: '150101',
      correos: ['a@x.test'],
      telefono: '999',
    },
    { headers: { 'If-Match': '"7"' } },
  );
  expect(api.asignarCredito).not.toHaveBeenCalled();
  expect(api.registrarCondicionSunat).not.toHaveBeenCalled();
});

it('datos, crédito y condición van encadenados por versión; al reintentar no repite lo guardado', async () => {
  const p = await abrir();
  await p.pulsar('Editar datos');
  await p.escribir('Nombre', 'Andina S.A.');
  await p.escribir('Línea de crédito', '1500');
  await p.escribir('Registrar a mano', 'NO_HABIDO');
  api.asignarCredito.mockReturnValueOnce(rechazo({ title: 'Falló', status: 500 }));
  await p.pulsar('Guardar');
  expect(alerta()).toContain('Ya se guardó: los datos.');
  expect(api.registrarCondicionSunat).not.toHaveBeenCalled();

  await p.pulsar('Guardar');
  expect(api.modificarCliente).toHaveBeenCalledTimes(1);
  const version8 = { headers: { 'If-Match': '"8"' } };
  expect(api.asignarCredito).toHaveBeenLastCalledWith(
    'c1',
    { lineaCredito: '1500', creditoBloqueado: false },
    version8,
  );
  expect(api.registrarCondicionSunat).toHaveBeenCalledExactlyOnceWith(
    'c1',
    { condicionSunat: 'NO_HABIDO', estadoContribuyente: 'ACTIVO' },
    version8,
  );
});

it('si otro usuario lo cambió, cierra el diálogo, avisa y relee', async () => {
  const p = await abrir();
  await p.pulsar('Editar datos');
  await p.escribir('Teléfono', '999');
  api.modificarCliente.mockReturnValueOnce(rechazo({ title: 'x', status: 412 }));
  const lecturas = p.consultas.mock.calls.length;
  await p.pulsar('Guardar');
  expect(p.raiz.querySelector('[role=alert]')?.textContent).toContain('Otro usuario');
  expect(p.consultas.mock.calls.length).toBe(lecturas + 2);
});

it('Consultar SUNAT reemplaza los datos; con un RUC inválido no consulta', async () => {
  const p = await abrir();
  await p.pulsar('Nuevo cliente');
  await p.escribir('Número', '20131312954');
  await p.pulsar('Consultar SUNAT');
  expect(api.consultarContribuyente).not.toHaveBeenCalled();
  api.consultarContribuyente.mockReturnValue(
    of({
      razonSocial: 'LOS ANDES',
      direccion: 'AV. UNO ',
      ubigeo: '150102',
      condicionSunat: 'HABIDO',
      estadoContribuyente: 'ACTIVO',
    }),
  );
  await p.escribir('Número', '20131312955');
  await p.escribir('Nombre', 'Otro');
  await p.pulsar('Consultar SUNAT');
  expect(document.body.textContent).toContain('En SUNAT: Activo · Habido');
  await p.pulsar('Guardar');
  expect(api.crearCliente.mock.calls[0]?.[0]).toMatchObject({
    nombre: 'LOS ANDES',
    direccion: 'AV. UNO',
    ubigeo: '150102',
    correos: [],
  });
});

it('sin proveedor de consulta, invita a escribir los datos', async () => {
  const p = await abrir();
  await p.pulsar('Nuevo cliente');
  await p.escribir('Número', RUC);
  api.consultarContribuyente.mockReturnValue(rechazo({ title: 'x', status: 503 }));
  await p.pulsar('Consultar SUNAT');
  expect(alerta()).toContain('Escribe los datos a mano');
});

it('un documento repetido ofrece ver el cliente que ya lo tiene', async () => {
  const p = await abrir();
  await p.pulsar('Nuevo cliente');
  await p.escribir('Tipo de documento', '1');
  await p.escribir('Número', '12345678');
  await p.escribir('Nombre', 'Ana');
  api.crearCliente.mockReturnValueOnce(
    rechazo({ status: 422, errors: { numeroDocumento: ['Ya existe'] }, clienteId: 'c5' }),
  );
  await p.pulsar('Guardar');
  await p.pulsar('Ver el cliente existente');
  expect(p.consultas.mock.lastCall?.[0].variables).toEqual({ id: 'c5' });
});

it('actualizar la condición: relee mientras la consulta no llega', async () => {
  const p = await abrir();
  vi.useFakeTimers();
  const pulsado = p.pulsar('Actualizar condición');
  await vi.advanceTimersByTimeAsync(100);
  await pulsado;
  expect(p.raiz.textContent).toContain('Consulta enviada a SUNAT');
  const lecturas = p.consultas.mock.calls.length;
  await vi.advanceTimersByTimeAsync(2100);
  expect(p.consultas.mock.calls.length).toBe(lecturas + 2);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(p.consultas.mock.calls.length).toBe(lecturas + 12); // no relee sin fin
});

it('desactivar: muestra el rechazo del servicio y sigue en el mismo cliente', async () => {
  const p = await abrir();
  await p.pulsar('Desactivar');
  expect(api.desactivarCliente).toHaveBeenCalledWith('c1');
  api.actualizarCondicionSunat.mockReturnValueOnce(rechazo({ status: 503 }));
  await p.pulsar('Actualizar condición');
  expect(alerta()).toContain('registra la condición a mano');
});

it('"Clientes varios" no se edita, y sin permiso solo se consulta', async () => {
  const p = await abrir([]);
  await expect(p.pulsar('Nuevo cliente')).rejects.toThrow();
  await expect(p.pulsar('Editar datos')).rejects.toThrow();
  await p.pulsar('Clientes varios');
  expect(p.raiz.querySelector('aside')?.textContent).toContain('Sin documento');
});

it('alta rápida: devuelve el id del cliente registrado', async () => {
  const p = await abrirPantalla(AltaCliente, { datos, servicios });
  const elegido = vi.fn();
  p.vista.componentInstance.elegido.subscribe(elegido);
  p.vista.componentInstance.abrir();
  await p.asentar();
  await p.pulsar('Registrar');
  expect(api.crearCliente).not.toHaveBeenCalled(); // sin documento ni nombre
  await p.escribir('Tipo de documento', '1');
  await p.escribir('Número', ' 1234 5678');
  await p.escribir('Nombre', 'Ana');
  await p.pulsar('Registrar');
  expect(api.crearCliente.mock.calls[0]?.[0]).toMatchObject({ numeroDocumento: '12345678' });
  expect(elegido).toHaveBeenCalledExactlyOnceWith('c9');
});

it('presenta el crédito y la condición', () => {
  const c = (cambios: object) => ({ ...credito, ...cambios }) as Parameters<typeof notaCredito>[0];
  expect(estadoCredito(c({ linea: '0.00', motivoBloqueo: 'NO_HABIDO' }))).toBe('contado');
  expect(notaCredito(c({ linea: '0', usado: '0' }))).toContain('solo ventas al contado');
  expect(notaCredito(c({ motivoBloqueo: 'NO_HABIDO' }))).toContain('no habido en SUNAT. Usado:');
  expect(notaCredito(c({ motivoBloqueo: 'BLOQUEO_MANUAL', usado: '0' }))).toMatch(
    /por un usuario\.$/,
  );
  expect(porcentajeUsado(c({}))).toBe(25);
  expect(porcentajeUsado(c({ usado: '5000' }))).toBe(100);
  expect(contribuyente('NO_HABIDO', 'BAJA DE OFICIO')).toBe('Baja de oficio · No habido');
});
